// Skyforge Clash v3 — Single-PeerConnection WebRTC Room Manager
// 1 control channel (PeerJS serialization:"raw", reliable ordered) for lobby & critical one-shot events
// + 1 direct negotiated unreliable/unordered RTCDataChannel (id:1, binaryType:"arraybuffer") for
// zero-copy binary snapshots (~333 B typical 10P) & 6 B guest inputs!
// Zero backend, zero DB, zero persistent storage — names vanish on exit/reload.
(function () {
  "use strict";

  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const PEER_PREFIX = "skyforge-clash-v3-";
  const STATE_BUF_LIMIT = 12288; // 12 KB backpressure guard (beats PeerJS's 8 MB stall)
  const MAX_MTU_PAYLOAD = 1100;  // Safe below ~1200 B WebRTC SCTP MTU
  const EV_CRITICAL_MASK = 128 | 512 | 1024 | 2048 | 4096 | 8192 | 16384 | 65536 | 131072;

  const DEFAULT_ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ];

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function getIceServers() {
    if (Array.isArray(window.SKYFORGE_ICE_SERVERS) && window.SKYFORGE_ICE_SERVERS.length > 0) {
      return window.SKYFORGE_ICE_SERVERS;
    }
    return DEFAULT_ICE_SERVERS;
  }

  function randomCode(len = 6) {
    let out = "";
    const arr = new Uint32Array(len);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < len; i++) out += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    } else {
      for (let i = 0; i < len; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return out;
  }

  function sanitizeCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/^SF[-_ ]?/, "")
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);
  }

  function sanitizeName(raw, fallback = "Player") {
    const clean = String(raw || "").replace(/[^\w \-'.!]/g, "").trim().slice(0, 14);
    return clean || fallback;
  }

  // Auto-assign distinct alternate skin indices (0..3) whenever duplicate heroes appear
  function assignSkins(slots) {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const cid = Math.max(0, Math.min(5, s.charId | 0));
      s.colorIdx = counts[cid] % 4;
      counts[cid] += 1;
    }
    return slots;
  }

  function encodeCtrl(obj) {
    return enc.encode(JSON.stringify(obj));
  }

  function decodeCtrl(raw) {
    if (!raw) return null;
    if (typeof raw === "string") {
      try { return JSON.parse(raw); } catch (_) { return null; }
    }
    if (raw instanceof ArrayBuffer || ArrayBuffer.isView(raw)) {
      const view = raw instanceof ArrayBuffer
        ? new Uint8Array(raw)
        : new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
      try { return JSON.parse(dec.decode(view)); } catch (_) { return null; }
    }
    if (typeof raw === "object") return raw;
    return null;
  }

  function seqNewer(seq, lastSeq) {
    return (((seq - lastSeq) << 16) >> 16) > 0;
  }

  class SkyforgeNet {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.hostConn = null;
      this.hostStateDc = null;
      this.guests = new Map(); // slot (1..9) -> { conn, stateDc, name, charId, team, input, lastSeq }
      this.role = "none";      // "none" | "host" | "guest"
      this.mySlot = 0;
      this.myTeam = 0;
      this.roomCode = "";
      this.ruleset = "team";   // "team" | "ffa"
      this.maxPlayers = 2;     // 2, 4, 6, 8, 10 (team) or 3..10 (ffa)
      this.matchActive = false;
      this.connected = false;
      this.pingMs = null;

      // Zero-alloc reusable input packet (6 B: mx:i8, my:i8, btn:u16, seq:u16)
      this._inBuf = new ArrayBuffer(6);
      this._inView = new DataView(this._inBuf);
      this._inSeq = 0;
      this._lastInKey = -1;
      this._inRedundancy = 0;
      this._lastInputSend = 0;

      this._pingTimer = null;
      this._autoStartTimer = null;
      this._critEvAccum = 0;
      this._lastCritFrame = -1;
      this._snapTick = 0;
      this._closedByMe = false;
      this._retriesLeft = 0;
      this._localProfile = { name: "Ignis", charId: 0 };
    }

    isOnline() { return this.connected && (this.role === "host" || this.role === "guest"); }
    isHost() { return this.role === "host" && this.peer !== null; }
    isGuest() { return this.connected && this.role === "guest"; }
    guestCount() { return this.guests.size; }

    getGuestInput(slot) {
      const g = this.guests.get(slot);
      return g ? g.input : null;
    }

    getRoomPlayers(hostProfile) {
      const list = [{
        slot: 0,
        team: 0,
        name: hostProfile.name,
        charId: hostProfile.charId,
        isHuman: true,
      }];
      for (const [slot, g] of this.guests.entries()) {
        list.push({
          slot,
          team: this.ruleset === "ffa" ? slot : (slot % 2 === 0 ? 0 : 1),
          name: g.name,
          charId: g.charId,
          isHuman: true,
        });
      }
      return list.sort((a, b) => a.slot - b.slot);
    }

    _ensurePeerJS() {
      if (typeof window.Peer !== "function") {
        this._emitError("WebRTC library failed to load. Refresh the page and try again.");
        return false;
      }
      return true;
    }

    _emitStatus(text, kind = "info") { this.cb.onStatus?.(text, kind); }
    _emitError(text) { this.cb.onError?.(text); }

    _cancelAutoStart() {
      if (this._autoStartTimer) {
        clearTimeout(this._autoStartTimer);
        this._autoStartTimer = null;
      }
    }

    _sendCtrl(conn, obj) {
      if (!conn || !conn.open) return;
      try { conn.send(encodeCtrl(obj)); } catch (_) {}
    }

    _broadcastCtrl(obj) {
      const payload = encodeCtrl(obj);
      for (const g of this.guests.values()) {
        if (g.conn && g.conn.open) {
          try { g.conn.send(payload); } catch (_) {}
        }
      }
    }

    _createNegotiatedStateChannel(pc, onOpen, onMsg) {
      if (!pc || typeof pc.createDataChannel !== "function") return null;
      try {
        const dc = pc.createDataChannel("state", {
          ordered: false,
          maxRetransmits: 0,
          negotiated: true,
          id: 1,
        });
        dc.binaryType = "arraybuffer";
        dc.onopen = () => onOpen?.(dc);
        dc.onmessage = (ev) => onMsg?.(ev.data);
        return dc;
      } catch (_) {
        return null;
      }
    }

    createRoom(maxPlayers, ruleset, profile) {
      if (!this._ensurePeerJS()) return;
      this.close(false);
      this._closedByMe = false;
      this.role = "host";
      this.mySlot = 0;
      this.myTeam = 0;
      this.ruleset = ruleset === "ffa" ? "ffa" : "team";
      if (this.ruleset === "ffa") {
        this.maxPlayers = Math.max(3, Math.min(10, maxPlayers | 0));
      } else {
        const allowed = [2, 4, 6, 8, 10];
        this.maxPlayers = allowed.includes(maxPlayers | 0) ? (maxPlayers | 0) : 4;
      }
      this.matchActive = false;
      this._localProfile = { name: sanitizeName(profile.name, "Host"), charId: profile.charId | 0 };
      this._retriesLeft = 3;
      this._openHostWithCode(randomCode(6));
    }

    _openHostWithCode(code) {
      this.roomCode = code;
      this._emitStatus("Creating room…", "wait");
      const peer = new window.Peer(PEER_PREFIX + code, {
        debug: 0,
        config: { iceServers: getIceServers() },
      });
      this.peer = peer;

      peer.on("open", () => {
        if (this.peer !== peer) return;
        this._emitStatus(`Waiting for players (1/${this.maxPlayers})…`, "waiting");
        this.cb.onRoomReady?.(code, this.maxPlayers, this.ruleset);
      });

      peer.on("connection", (conn) => {
        if (this.peer !== peer) return;
        if (this.matchActive) {
          conn.on("open", () => {
            this._sendCtrl(conn, { t: "in-progress" });
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 120);
          });
          return;
        }
        let freeSlot = -1;
        for (let s = 1; s < this.maxPlayers; s++) {
          if (!this.guests.has(s)) { freeSlot = s; break; }
        }
        if (freeSlot < 0) {
          conn.on("open", () => {
            this._sendCtrl(conn, { t: "full" });
            setTimeout(() => { try { conn.close(); } catch (_) {} }, 120);
          });
          return;
        }
        this._attachHostGuest(conn, freeSlot);
      });

      peer.on("error", (err) => {
        if (this.peer !== peer) return;
        if (err && err.type === "unavailable-id" && this._retriesLeft > 0) {
          this._retriesLeft -= 1;
          try { peer.destroy(); } catch (_) {}
          this._openHostWithCode(randomCode(6));
          return;
        }
        const msg = err && err.type === "network"
          ? "Signaling server unreachable — check your internet connection."
          : `Connection error: ${(err && (err.message || err.type)) || "unknown"}`;
        this._emitError(msg);
      });

      peer.on("disconnected", () => {
        if (this.peer !== peer || this._closedByMe) return;
        try { peer.reconnect(); } catch (_) {}
      });
    }

    _attachHostGuest(conn, slot) {
      const team = this.ruleset === "ffa" ? slot : (slot % 2 === 0 ? 0 : 1);
      const entry = {
        conn,
        stateDc: null,
        slot,
        team,
        name: `P${slot + 1}`,
        charId: slot % 6,
        input: { mx: 0, my: 0, btn: 0 },
        lastSeq: 0,
        hasSeq: false,
      };
      this.guests.set(slot, entry);

      const handleInputBytes = (raw) => {
        if (!(raw instanceof ArrayBuffer) && !ArrayBuffer.isView(raw)) return;
        const dv = raw instanceof ArrayBuffer
          ? new DataView(raw)
          : new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
        if (dv.byteLength < 6) return;
        const mx = dv.getInt8(0);
        const my = dv.getInt8(1);
        const btn = dv.getUint16(2, true);
        const seq = dv.getUint16(4, true);
        if (!entry.hasSeq || seqNewer(seq, entry.lastSeq)) {
          entry.hasSeq = true;
          entry.lastSeq = seq;
          entry.input.mx = mx < -100 ? -100 : (mx > 100 ? 100 : mx);
          entry.input.my = my < -100 ? -100 : (my > 100 ? 100 : my);
          entry.input.btn = btn;
        }
      };

      const ensureDc = () => {
        if (!entry.stateDc && conn.peerConnection) {
          entry.stateDc = this._createNegotiatedStateChannel(conn.peerConnection, null, handleInputBytes);
        }
      };
      ensureDc();

      conn.on("open", () => {
        if (this.guests.get(slot) !== entry) return;
        ensureDc();
        this.connected = true;
        this._sendCtrl(conn, {
          t: "welcome",
          slot,
          team,
          ruleset: this.ruleset,
          maxPlayers: this.maxPlayers,
          code: this.roomCode,
        });
        const count = 1 + this.guests.size;
        this._emitStatus(`Waiting for players (${count}/${this.maxPlayers})…`, "waiting");
        this.cb.onRosterChange?.(count, this.maxPlayers, this.ruleset);
      });

      conn.on("data", (raw) => {
        const msg = decodeCtrl(raw);
        if (!msg) return;
        if (msg.t === "hello") {
          entry.name = sanitizeName(msg.name, `P${slot + 1}`);
          entry.charId = Math.max(0, Math.min(5, msg.charId | 0));
          const count = 1 + this.guests.size;
          this.cb.onRosterChange?.(count, this.maxPlayers, this.ruleset);
          this.broadcastLobbyState();
          if (count === this.maxPlayers) {
            this._cancelAutoStart();
            this._autoStartTimer = setTimeout(() => {
              this._autoStartTimer = null;
              if (this.isHost() && !this.matchActive && (1 + this.guests.size) === this.maxPlayers) {
                this.cb.onRoomFull?.();
              }
            }, 350);
          }
          return;
        }
        if (msg.t === "ping") {
          this._sendCtrl(conn, { t: "pong", ts: msg.ts });
          return;
        }
        if (msg.t === "pause") {
          this.cb.onRemotePause?.(Boolean(msg.v));
          return;
        }
        if (msg.t === "rematch") {
          this.cb.onRemoteRematch?.();
          return;
        }
        if (msg.t === "bye") {
          this._dropGuest(slot, "left the room");
        }
      });

      conn.on("close", () => {
        if (this.guests.get(slot) === entry) {
          this._dropGuest(slot, "disconnected");
        }
      });
    }

    _dropGuest(slot, reason) {
      const entry = this.guests.get(slot);
      if (!entry) return;
      this.guests.delete(slot);
      this._cancelAutoStart();
      try { entry.stateDc?.close(); } catch (_) {}
      try { entry.conn?.close(); } catch (_) {}
      const count = 1 + this.guests.size;
      if (this.matchActive) {
        // Keep the rest of the room alive — host converts slot to AI bot!
        this.cb.onGuestLeave?.(slot, entry.name, reason);
      } else {
        this.connected = this.guests.size > 0;
        this.cb.onRosterChange?.(count, this.maxPlayers, this.ruleset);
        this.broadcastLobbyState();
      }
    }

    joinRoom(rawCode, profile) {
      if (!this._ensurePeerJS()) return;
      const code = sanitizeCode(rawCode);
      if (code.length < 4) {
        this._emitError("Enter a valid 6-character room code.");
        return;
      }
      this.close(false);
      this._closedByMe = false;
      this.role = "guest";
      this.roomCode = code;
      this._localProfile = { name: sanitizeName(profile.name, "Guest"), charId: profile.charId | 0 };
      this._emitStatus(`Connecting to room ${code}…`, "wait");

      const peer = new window.Peer(undefined, {
        debug: 0,
        config: { iceServers: getIceServers() },
      });
      this.peer = peer;

      const connectTimeout = setTimeout(() => {
        if (this.peer === peer && !this.connected) {
          this._emitError(`Could not reach room ${code}. Confirm the host is still waiting.`);
          this.close(false);
        }
      }, 15000);

      peer.on("open", () => {
        if (this.peer !== peer) return;
        const conn = peer.connect(PEER_PREFIX + code, {
          reliable: true,
          serialization: "raw",
        });
        this.hostConn = conn;

        const ensureDc = () => {
          if (!this.hostStateDc && conn.peerConnection) {
            this.hostStateDc = this._createNegotiatedStateChannel(conn.peerConnection, null, (raw) => {
              if (raw instanceof ArrayBuffer) {
                this.cb.onBinarySnapshot?.(new Uint8Array(raw));
              } else if (ArrayBuffer.isView(raw)) {
                this.cb.onBinarySnapshot?.(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
              }
            });
          }
        };
        ensureDc();

        conn.once("open", () => clearTimeout(connectTimeout));
        conn.once("close", () => clearTimeout(connectTimeout));

        conn.on("open", () => {
          ensureDc();
          this.connected = true;
          this._lastInKey = -1;
          this._inRedundancy = 0;
          this._lastCritFrame = -1;
          this._startPingLoop();
          this._sendCtrl(conn, {
            t: "hello",
            name: this._localProfile.name,
            charId: this._localProfile.charId,
          });
        });

        conn.on("data", (raw) => {
          const msg = decodeCtrl(raw);
          if (!msg) return;
          if (msg.t === "full") {
            this._emitError("That room is already full.");
            this.close(false);
            return;
          }
          if (msg.t === "in-progress") {
            this._emitError("That match is already in progress.");
            this.close(false);
            return;
          }
          if (msg.t === "welcome") {
            this.mySlot = msg.slot | 0;
            this.myTeam = msg.team | 0;
            this.ruleset = msg.ruleset === "ffa" ? "ffa" : "team";
            this.maxPlayers = msg.maxPlayers | 0;
            const roleTxt = this.ruleset === "ffa"
              ? `SOLO FFA`
              : (this.myTeam === 0 ? "SOLAR" : "STORM");
            this._emitStatus(`Joined room ${msg.code} as P${this.mySlot + 1} (${roleTxt})`, "waiting");
            this.cb.onJoined?.(this.mySlot, this.myTeam, this.maxPlayers, this.ruleset, msg.code);
            return;
          }
          if (msg.t === "lobby") {
            this.ruleset = msg.ruleset === "ffa" ? "ffa" : "team";
            this.cb.onLobbyUpdate?.(msg);
            return;
          }
          if (msg.t === "start") {
            this.matchActive = true;
            this._lastCritFrame = -1;
            this.cb.onMatchStart?.(msg);
            return;
          }
          if (msg.t === "ev") {
            const fr = msg.frame | 0;
            if (fr !== this._lastCritFrame) {
              this._lastCritFrame = fr;
              this.cb.onCriticalEvent?.(msg.ev >>> 0, msg.winChar | 0);
            }
            return;
          }
          if (msg.t === "host-bg") {
            this.cb.onHostBg?.(Boolean(msg.v));
            return;
          }
          if (msg.t === "pong") {
            const rtt = Math.max(0, Math.round(performance.now() - Number(msg.ts || 0)));
            this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.65 + rtt * 0.35);
            this.cb.onPing?.(this.pingMs);
            return;
          }
          if (msg.t === "bye") {
            this.close(false);
            this.cb.onDisconnect?.("Host closed the room.");
          }
        });

        conn.on("close", () => {
          if (this.hostConn !== conn) return;
          const wasConn = this.connected;
          this._cleanupTimers();
          this.connected = false;
          this.hostConn = null;
          this.hostStateDc = null;
          if (!this._closedByMe && wasConn) {
            this.cb.onDisconnect?.("Disconnected from host.");
          }
        });
      });

      peer.on("error", (err) => {
        clearTimeout(connectTimeout);
        if (this.peer !== peer) return;
        let msg = `Could not connect: ${(err && (err.message || err.type)) || "unknown"}`;
        if (err && err.type === "peer-unavailable") {
          msg = `Room ${code} not found. Check the code and make sure the host has it open.`;
        } else if (err && err.type === "network") {
          msg = "Signaling server unreachable — check your internet connection.";
        }
        this._emitError(msg);
      });
    }

    broadcastLobbyState() {
      if (!this.isHost()) return;
      const players = this.getRoomPlayers(this._localProfile);
      this._broadcastCtrl({ t: "lobby", maxPlayers: this.maxPlayers, ruleset: this.ruleset, players });
    }

    broadcastMatchStart(meta) {
      if (!this.isHost()) return;
      this._cancelAutoStart();
      this.matchActive = true;
      this._broadcastCtrl({ t: "start", ...meta });
    }

    broadcastHostBg(isHidden) {
      if (!this.isHost()) return;
      this._broadcastCtrl({ t: "host-bg", v: Boolean(isHidden) });
    }

    _startPingLoop() {
      this._cleanupTimers();
      if (this.role !== "guest") return;
      const send = () => {
        this._sendCtrl(this.hostConn, { t: "ping", ts: performance.now() });
      };
      send();
      this._pingTimer = setInterval(send, 1500);
    }

    _cleanupTimers() {
      if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
      this._cancelAutoStart();
    }

    // Zero-alloc 6 B guest input packet with 3-frame change redundancy for maxRetransmits:0
    sendInput(mx, my, btn) {
      if (!this.isGuest()) return;
      const dc = this.hostStateDc;
      if (!dc || dc.readyState !== "open") return;
      const cmx = mx < -100 ? -100 : (mx > 100 ? 100 : (mx | 0));
      const cmy = my < -100 ? -100 : (my > 100 ? 100 : (my | 0));
      const cbtn = btn & 0xffff;
      const key = ((cmx + 128) << 24) | ((cmy + 128) << 16) | cbtn;
      const now = performance.now();

      if (key !== this._lastInKey) {
        this._lastInKey = key;
        this._inRedundancy = 3;
      }
      if (this._inRedundancy > 0 || now - this._lastInputSend >= 60) {
        if (this._inRedundancy > 0) this._inRedundancy -= 1;
        this._lastInputSend = now;
        this._inSeq = (this._inSeq + 1) & 0xffff;
        this._inView.setInt8(0, cmx);
        this._inView.setInt8(1, cmy);
        this._inView.setUint16(2, cbtn, true);
        this._inView.setUint16(4, this._inSeq, true);
        try { dc.send(this._inBuf); } catch (_) {}
      }
    }

    // Zero-copy fan-out using a single cached Uint8Array view over Wasm pktPtr!
    queueSnapshot(pktView, snapLen, evBits, frame, winChar = 0, force = false) {
      if (!this.isHost() || this.guests.size === 0) return;
      const crit = (evBits >>> 0) & EV_CRITICAL_MASK;
      this._critEvAccum |= crit;
      if (this._critEvAccum !== 0) {
        this._broadcastCtrl({ t: "ev", ev: this._critEvAccum >>> 0, frame: frame | 0, winChar: winChar | 0 });
        this._critEvAccum = 0;
      }

      // Auto-adapt 30 Hz -> 20 Hz when hosting 6+ guests or when multiple peers backpressure
      let congested = 0;
      for (const g of this.guests.values()) {
        if (g.stateDc && g.stateDc.bufferedAmount > STATE_BUF_LIMIT) congested += 1;
      }
      const interval = (this.guests.size >= 5 || congested >= 2) ? 3 : 2;
      this._snapTick += 1;
      if (!force && this._snapTick < interval) return;
      this._snapTick = 0;

      if (snapLen <= 0 || snapLen > MAX_MTU_PAYLOAD) return;
      const slice = pktView.subarray(0, snapLen);
      for (const g of this.guests.values()) {
        const dc = g.stateDc;
        if (dc && dc.readyState === "open" && dc.bufferedAmount <= STATE_BUF_LIMIT) {
          try { dc.send(slice); } catch (_) {}
        }
      }
    }

    sendPause(paused) {
      this._sendCtrl(this.hostConn, { t: "pause", v: Boolean(paused) });
    }

    sendRematch() {
      this._sendCtrl(this.hostConn, { t: "rematch" });
    }

    close(sendBye = true) {
      this._closedByMe = true;
      this._cleanupTimers();
      if (sendBye) {
        if (this.hostConn && this.hostConn.open) this._sendCtrl(this.hostConn, { t: "bye" });
        this._broadcastCtrl({ t: "bye" });
      }
      for (const g of this.guests.values()) {
        try { g.stateDc?.close(); } catch (_) {}
        try { g.conn?.close(); } catch (_) {}
      }
      this.guests.clear();
      try { this.hostStateDc?.close(); } catch (_) {}
      this.hostStateDc = null;
      try { this.hostConn?.close(); } catch (_) {}
      this.hostConn = null;
      try { this.peer?.destroy(); } catch (_) {}
      this.peer = null;
      this.connected = false;
      this.matchActive = false;
      this.role = "none";
      this.mySlot = 0;
      this.myTeam = 0;
      this.roomCode = "";
      this.pingMs = null;
    }
  }

  SkyforgeNet.sanitizeCode = sanitizeCode;
  SkyforgeNet.sanitizeName = sanitizeName;
  SkyforgeNet.assignSkins = assignSkins;
  window.SkyforgeNet = SkyforgeNet;
})();
