// Serverless WebRTC Peer-to-Peer 4-Player 2v2 Room Manager (PeerJS Star Topology)
// Zero backend, zero DB, zero persistent storage — names vanish on exit/reload.
(function () {
  "use strict";

  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const PEER_PREFIX = "skyforge-clash-v2-";
  const SNAP_WORDS = 1664; // Words 0..1663 (v2 4P buffer active region)
  const SNAP_BYTES = SNAP_WORDS * 4; // 6,656 bytes

  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ];

  // Team-balanced slot fill order: Host(0,T0) -> G1(1,T1) -> G2(2,T0) -> G3(3,T1)
  const SLOT_ORDER = [1, 2, 3];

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

  class SkyforgeNet {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.hostConn = null;          // Guest -> Host conn
      this.guests = new Map();       // Host: slot (1..3) -> { conn, name, charId, team, input }
      this.role = "none";            // "none" | "host" | "guest"
      this.mySlot = 0;               // 0..3
      this.roomCode = "";
      this.maxPlayers = 2;           // 2 (1v1) or 4 (2v2 Sky Citadel)
      this.connected = false;
      this.pingMs = null;
      this._lastSentKey = "";
      this._lastInputSend = 0;
      this._pingTimer = null;
      this._evAccum = 0;
      this._snapTick = 0;
      this._closedByMe = false;
      this._retriesLeft = 0;
      this._localProfile = { name: "Ignis", charId: 0 };
    }

    isOnline() {
      return this.connected && (this.role === "host" || this.role === "guest");
    }
    isHost() { return this.role === "host" && this.peer !== null; }
    isGuest() { return this.connected && this.role === "guest"; }

    guestCount() { return this.guests.size; }

    getGuestInput(slot) {
      const g = this.guests.get(slot);
      return g ? g.input : { mx: 0, my: 0, btn: 0 };
    }

    getRoomPlayers(hostProfile) {
      const list = [{ slot: 0, team: 0, name: hostProfile.name, charId: hostProfile.charId, isHuman: true }];
      for (const [slot, g] of this.guests.entries()) {
        list.push({ slot, team: slot % 2 === 0 ? 0 : 1, name: g.name, charId: g.charId, isHuman: true });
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

    createRoom(maxPlayers, profile) {
      if (!this._ensurePeerJS()) return;
      this.close(false);
      this._closedByMe = false;
      this.role = "host";
      this.mySlot = 0;
      this.maxPlayers = maxPlayers === 4 ? 4 : 2;
      this._localProfile = { name: sanitizeName(profile.name, "Host"), charId: profile.charId | 0 };
      this._retriesLeft = 3;
      this._openHostWithCode(randomCode(6));
    }

    _openHostWithCode(code) {
      this.roomCode = code;
      this._emitStatus("Creating room…", "wait");
      const peer = new window.Peer(PEER_PREFIX + code, {
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on("open", () => {
        if (this.peer !== peer) return;
        this._emitStatus(`Waiting for players (1/${this.maxPlayers})…`, "waiting");
        this.cb.onRoomReady?.(code, this.maxPlayers);
      });

      peer.on("connection", (conn) => {
        if (this.peer !== peer) return;
        // Pick first open slot up to maxPlayers
        let freeSlot = -1;
        for (const s of SLOT_ORDER) {
          if (this.maxPlayers === 2 && s > 1) break;
          if (!this.guests.has(s)) { freeSlot = s; break; }
        }
        if (freeSlot < 0) {
          conn.on("open", () => {
            try { conn.send({ t: "full" }); } catch (_) {}
            setTimeout(() => conn.close(), 120);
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
      const team = slot % 2 === 0 ? 0 : 1;
      const entry = {
        conn,
        slot,
        team,
        name: `P${slot + 1}`,
        charId: slot === 1 ? 1 : (slot === 2 ? 2 : 4),
        input: { mx: 0, my: 0, btn: 0 },
      };
      this.guests.set(slot, entry);

      conn.on("open", () => {
        if (this.guests.get(slot) !== entry) return;
        this.connected = true;
        try {
          conn.send({ t: "welcome", slot, team, maxPlayers: this.maxPlayers, code: this.roomCode });
        } catch (_) {}
        const count = 1 + this.guests.size;
        this._emitStatus(`Waiting for players (${count}/${this.maxPlayers})…`, "waiting");
        this.cb.onRosterChange?.(count, this.maxPlayers);
      });

      conn.on("data", (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.t === "hello") {
          entry.name = sanitizeName(msg.name, `P${slot + 1}`);
          entry.charId = Math.max(0, Math.min(5, msg.charId | 0));
          this.cb.onRosterChange?.(1 + this.guests.size, this.maxPlayers);
          this.broadcastLobbyState();
          // Auto-start when room hits full capacity (or stay ready for Host manual start in 4P)
          if (this.guests.size === this.maxPlayers - 1) {
            this.cb.onRoomFull?.();
          }
          return;
        }
        if (msg.t === "in") {
          entry.input = {
            mx: Math.max(-100, Math.min(100, msg.mx | 0)),
            my: Math.max(-100, Math.min(100, msg.my | 0)),
            btn: msg.btn >>> 0,
          };
          return;
        }
        if (msg.t === "ping") {
          try { conn.send({ t: "pong", ts: msg.ts }); } catch (_) {}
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
          this.guests.delete(slot);
          if (this.guests.size === 0) this.connected = false;
          this.cb.onRosterChange?.(1 + this.guests.size, this.maxPlayers);
          if (this.guests.size === 0) this.cb.onDisconnect?.("Opponent left the room.");
        }
      });

      conn.on("close", () => {
        if (this.guests.get(slot) !== entry) return;
        this.guests.delete(slot);
        if (this.guests.size === 0) this.connected = false;
        this.cb.onRosterChange?.(1 + this.guests.size, this.maxPlayers);
        if (!this._closedByMe && this.guests.size === 0) {
          this.cb.onDisconnect?.("All opponents disconnected.");
        }
      });
    }

    joinRoom(rawCode, profile) {
      if (!this._ensurePeerJS()) return;
      const code = sanitizeCode(rawCode);
      if (code.length < 4) {
        this._emitError("Enter the 6-character room code shared by the host.");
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
        config: { iceServers: ICE_SERVERS },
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
          serialization: "binary",
        });
        this.hostConn = conn;
        conn.once("open", () => clearTimeout(connectTimeout));
        conn.once("close", () => clearTimeout(connectTimeout));

        conn.on("open", () => {
          this.connected = true;
          this._lastSentKey = "";
          this._startPingLoop();
          try { conn.send({ t: "hello", name: this._localProfile.name, charId: this._localProfile.charId }); } catch (_) {}
        });

        conn.on("data", (msg) => {
          if (!msg || typeof msg !== "object") return;
          if (msg.t === "full") {
            this._emitError("That room is already full.");
            this.close(false);
            return;
          }
          if (msg.t === "welcome") {
            this.mySlot = msg.slot | 0;
            this.maxPlayers = msg.maxPlayers | 0;
            this._emitStatus(`Joined room ${msg.code} as P${this.mySlot + 1} (${this.mySlot % 2 === 0 ? "Solar" : "Storm"})`, "waiting");
            this.cb.onJoined?.(this.mySlot, this.maxPlayers, msg.code);
            return;
          }
          if (msg.t === "lobby") {
            this.cb.onLobbyUpdate?.(msg);
            return;
          }
          if (msg.t === "start") {
            this.cb.onMatchStart?.(msg);
            return;
          }
          if (msg.t === "snap" && msg.buf) {
            this.cb.onSnapshot?.(msg.buf, msg.ev >>> 0, msg.winChar | 0);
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
      this._broadcast({ t: "lobby", maxPlayers: this.maxPlayers, players });
    }

    broadcastMatchStart(meta) {
      if (!this.isHost()) return;
      this._broadcast({ t: "start", ...meta });
    }

    _broadcast(payload) {
      for (const g of this.guests.values()) {
        if (g.conn && g.conn.open) {
          try { g.conn.send(payload); } catch (_) {}
        }
      }
    }

    _startPingLoop() {
      this._cleanupTimers();
      if (this.role !== "guest") return;
      const send = () => {
        if (this.hostConn && this.hostConn.open) {
          try { this.hostConn.send({ t: "ping", ts: performance.now() }); } catch (_) {}
        }
      };
      send();
      this._pingTimer = setInterval(send, 1500);
    }

    _cleanupTimers() {
      if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; }
    }

    sendInput(mx, my, btn) {
      if (!this.isGuest() || !this.hostConn || !this.hostConn.open) return;
      const key = `${mx},${my},${btn}`;
      const now = performance.now();
      if (key !== this._lastSentKey || now - this._lastInputSend >= 60) {
        this._lastSentKey = key;
        this._lastInputSend = now;
        try { this.hostConn.send({ t: "in", mx, my, btn }); } catch (_) {}
      }
    }

    queueSnapshot(buffer, byteOffset, evBits, winChar = 0, force = false) {
      if (!this.isHost() || this.guests.size === 0) return;
      this._evAccum |= (evBits >>> 0);
      this._snapTick += 1;
      if (!force && this._snapTick < 2) return;
      this._snapTick = 0;
      const copy = buffer.slice(byteOffset, byteOffset + SNAP_BYTES);
      const ev = this._evAccum >>> 0;
      this._evAccum = 0;
      this._broadcast({ t: "snap", buf: copy, ev, winChar });
    }

    sendPause(paused) {
      if (this.isGuest() && this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ t: "pause", v: Boolean(paused) }); } catch (_) {}
      }
    }

    sendRematch() {
      if (this.isGuest() && this.hostConn && this.hostConn.open) {
        try { this.hostConn.send({ t: "rematch" }); } catch (_) {}
      }
    }

    close(sendBye = true) {
      this._closedByMe = true;
      this._cleanupTimers();
      if (sendBye) {
        if (this.hostConn && this.hostConn.open) {
          try { this.hostConn.send({ t: "bye" }); } catch (_) {}
        }
        this._broadcast({ t: "bye" });
      }
      for (const g of this.guests.values()) { try { g.conn.close(); } catch (_) {} }
      this.guests.clear();
      if (this.hostConn) { try { this.hostConn.close(); } catch (_) {} this.hostConn = null; }
      if (this.peer) { try { this.peer.destroy(); } catch (_) {} this.peer = null; }
      this.connected = false;
      this.role = "none";
      this.mySlot = 0;
      this.roomCode = "";
      this.pingMs = null;
    }
  }

  SkyforgeNet.sanitizeCode = sanitizeCode;
  SkyforgeNet.sanitizeName = sanitizeName;
  SkyforgeNet.SNAP_BYTES = SNAP_BYTES;
  window.SkyforgeNet = SkyforgeNet;
})();
