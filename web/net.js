// Serverless WebRTC Peer-to-Peer room code manager (PeerJS DataChannel)
// Zero backend required — works 100% statically on Vercel, GitHub Pages, etc.
(function () {
  "use strict";

  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const PEER_PREFIX = "skyforge-clash-v1-";
  const SNAP_WORDS = 1136; // Words 0..1135 cover header, fighters, hitboxes, projectiles, afterimages, particles, popups
  const SNAP_BYTES = SNAP_WORDS * 4; // 4,544 bytes

  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ];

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

  class SkyforgeNet {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.conn = null;
      this.role = "none"; // "none" | "host" | "guest"
      this.roomCode = "";
      this.connected = false;
      this.pingMs = null;
      this.remoteInput = { mx: 0, my: 0, btn: 0 };
      this._lastSentKey = "";
      this._lastInputSend = 0;
      this._pingTimer = null;
      this._evAccum = 0;
      this._snapTick = 0;
      this._closedByMe = false;
      this._retriesLeft = 0;
    }

    isOnline() {
      return this.connected && (this.role === "host" || this.role === "guest");
    }

    isHost() {
      return this.connected && this.role === "host";
    }

    isGuest() {
      return this.connected && this.role === "guest";
    }

    _ensurePeerJS() {
      if (typeof window.Peer !== "function") {
        this._emitError("WebRTC library failed to load. Refresh the page and try again.");
        return false;
      }
      return true;
    }

    _emitStatus(text, kind = "info") {
      this.cb.onStatus?.(text, kind);
    }

    _emitError(text) {
      this.cb.onError?.(text);
    }

    createRoom() {
      if (!this._ensurePeerJS()) return;
      this.close(false);
      this._closedByMe = false;
      this.role = "host";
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
        this._emitStatus(`Waiting for opponent to join…`, "waiting");
        this.cb.onRoomReady?.(code);
      });

      peer.on("connection", (conn) => {
        if (this.peer !== peer) return;
        if (this.conn && this.conn.open) {
          // Room is already full (2 fighters max)
          conn.on("open", () => {
            try { conn.send({ t: "full" }); } catch (_) {}
            setTimeout(() => conn.close(), 120);
          });
          return;
        }
        this._attachConnection(conn);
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

    joinRoom(rawCode) {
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
        conn.once("open", () => clearTimeout(connectTimeout));
        conn.once("close", () => clearTimeout(connectTimeout));
        this._attachConnection(conn);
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

    _attachConnection(conn) {
      this.conn = conn;

      conn.on("open", () => {
        if (this.conn !== conn) return;
        this.connected = true;
        this.remoteInput = { mx: 0, my: 0, btn: 0 };
        this._lastSentKey = "";
        this._evAccum = 0;
        this._snapTick = 0;
        this._startPingLoop();
        this._emitStatus("Connected!", "connected");
        this.cb.onConnected?.(this.role, this.roomCode);
      });

      conn.on("data", (msg) => {
        if (!msg || typeof msg !== "object") return;
        if (msg.t === "full") {
          this._emitError("That room is already full (2/2 players).");
          this.close(false);
          return;
        }
        if (msg.t === "bye") {
          this.close(false);
          this.cb.onDisconnect?.("Opponent left the room.");
          return;
        }
        if (msg.t === "ping" && this.role === "host") {
          this._safeSend({ t: "pong", ts: msg.ts });
          return;
        }
        if (msg.t === "pong" && this.role === "guest") {
          const rtt = Math.max(0, Math.round(performance.now() - Number(msg.ts || 0)));
          this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.65 + rtt * 0.35);
          this.cb.onPing?.(this.pingMs);
          return;
        }
        if (this.role === "host") {
          if (msg.t === "in") {
            this.remoteInput = {
              mx: Math.max(-100, Math.min(100, msg.mx | 0)),
              my: Math.max(-100, Math.min(100, msg.my | 0)),
              btn: msg.btn >>> 0,
            };
          } else if (msg.t === "pause") {
            this.cb.onRemotePause?.(Boolean(msg.v));
          } else if (msg.t === "rematch") {
            this.cb.onRemoteRematch?.();
          }
        } else if (this.role === "guest") {
          if (msg.t === "snap" && msg.buf) {
            this.cb.onSnapshot?.(msg.buf, msg.ev >>> 0);
          }
        }
      });

      conn.on("close", () => {
        if (this.conn !== conn) return;
        const wasConnected = this.connected;
        this._cleanupTimers();
        this.connected = false;
        this.conn = null;
        if (!this._closedByMe && wasConnected) {
          this.cb.onDisconnect?.("Opponent disconnected.");
        }
      });

      conn.on("error", () => {
        if (this.conn !== conn) return;
        if (!this._closedByMe) {
          this._emitError("Connection lost. Strict NAT or firewall may have blocked WebRTC.");
        }
      });
    }

    _startPingLoop() {
      this._cleanupTimers();
      if (this.role !== "guest") return;
      this._safeSend({ t: "ping", ts: performance.now() });
      this._pingTimer = setInterval(() => {
        if (this.connected) {
          this._safeSend({ t: "ping", ts: performance.now() });
        }
      }, 1500);
    }

    _cleanupTimers() {
      if (this._pingTimer) {
        clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
    }

    _safeSend(payload) {
      if (!this.conn || !this.conn.open) return;
      try {
        this.conn.send(payload);
      } catch (_) {}
    }

    // Guest sends input immediately on change + heartbeat every 60ms
    sendInput(mx, my, btn) {
      if (!this.isGuest()) return;
      const key = `${mx},${my},${btn}`;
      const now = performance.now();
      if (key !== this._lastSentKey || now - this._lastInputSend >= 60) {
        this._lastSentKey = key;
        this._lastInputSend = now;
        this._safeSend({ t: "in", mx, my, btn });
      }
    }

    // Host sends zero-copy sliced snapshot of words 0..1135 at ~30 Hz (or forced immediately)
    queueSnapshot(buffer, byteOffset, evBits, force = false) {
      if (!this.isHost()) return;
      this._evAccum |= (evBits >>> 0);
      this._snapTick += 1;
      if (!force && this._snapTick < 2) return;
      this._snapTick = 0;
      const copy = buffer.slice(byteOffset, byteOffset + SNAP_BYTES);
      const ev = this._evAccum >>> 0;
      this._evAccum = 0;
      this._safeSend({ t: "snap", buf: copy, ev });
    }

    sendPause(paused) {
      if (this.isGuest()) this._safeSend({ t: "pause", v: Boolean(paused) });
    }

    sendRematch() {
      if (this.isGuest()) this._safeSend({ t: "rematch" });
    }

    close(sendBye = true) {
      this._closedByMe = true;
      this._cleanupTimers();
      if (sendBye && this.conn && this.conn.open) {
        this._safeSend({ t: "bye" });
      }
      const c = this.conn;
      const p = this.peer;
      this.conn = null;
      this.peer = null;
      this.connected = false;
      this.role = "none";
      this.roomCode = "";
      this.pingMs = null;
      this.remoteInput = { mx: 0, my: 0, btn: 0 };
      if (c) { try { c.close(); } catch (_) {} }
      if (p) { try { p.destroy(); } catch (_) {} }
    }
  }

  SkyforgeNet.sanitizeCode = sanitizeCode;
  SkyforgeNet.SNAP_BYTES = SNAP_BYTES;
  window.SkyforgeNet = SkyforgeNet;
})();
