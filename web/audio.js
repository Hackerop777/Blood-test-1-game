// Skyforge Clash v2 — Meme Audio Engine
// Loads all 9 user-provided meme MP3s (+ tiny CC0 boing.mp3) with smooth fade-outs,
// anti-stacking cooldowns, and Web Audio synth fallbacks (100% MP3 = works on iOS/Safari/Android/Desktop).
(function () {
  "use strict";

  const EV_JUMP = 1;
  const EV_DJUMP = 2;
  const EV_SWING_L = 4;
  const EV_SWING_H = 8;
  const EV_HIT_L = 16;
  const EV_HIT_H = 32;
  const EV_BLOCK = 64;
  const EV_GBREAK = 128;
  const EV_DODGE = 256;
  const EV_SUPER_CAST = 512;
  const EV_SUPER_HIT = 1024;
  const EV_KO = 2048;
  const EV_WIN = 4096;
  const EV_COUNTDOWN = 8192;
  const EV_FIGHT = 16384;
  const EV_LAND = 32768;
  const EV_VOID_FALL = 65536;
  const EV_SUPER_ALT = 131072;
  const EV_CHILL = 262144;

  // All 9 user-provided meme MP3s + bonus CC0 boing.mp3 (760 KB total, universal MP3)
  const SOUND_SOURCES = {
    "victory-0": "sounds/gopgopgop.mp3",                  // IGNIS (Solar Sword)
    "victory-1": "sounds/dexter-meme.mp3",                // VOLT (Thunder Spear)
    "victory-2": "sounds/romanceeeeeeeeeeeeee.mp3",       // GLACIA (Ice Sword)
    "victory-3": "sounds/fahhhhhhhhhhhhhh.mp3",           // PYRELASH (Flaming Chains)
    "victory-4": "sounds/huss-huss-huss-phonk.mp3",       // BOOMBOX (High-Sound Radio Box)
    "victory-5": "sounds/faaah.mp3",                      // CRAGFIST (Stone Gloves)
    "void-fall": "sounds/nuagghhhh-scream_H3TDo14.mp3",   // Bottom-void falling shout
    "super-1": "sounds/vine-boom.mp3",                    // Fire/Heavy super + super hit + guard break
    "super-2": "sounds/anime-ahh.mp3",                    // Storm/Ice/Sonic super
    "ko-side": "sounds/faaah.mp3",                        // Side/top ring-out KO burst
    "boing": "sounds/boing.mp3",                          // Bonus CC0 shield-break cartoon boing
  };

  // Max playback durations (seconds) with smooth fade-out for longer tracks
  const VICTORY_MAX_DUR = {
    0: 5.2,   // gopgopgop.mp3 (5.09s)
    1: 9.0,   // dexter-meme.mp3 (10.71s)
    2: 6.0,   // romanceeeeeeeeeeeeee.mp3 (5.88s)
    3: 2.2,   // fahhhhhhhhhhhhhh.mp3 (1.99s)
    4: 10.5,  // huss-huss-huss-phonk.mp3 (17.93s)
    5: 2.2,   // faaah.mp3 (1.99s)
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.buffers = new Map();
      this.lastPlayed = new Map();
      this.activeVictory = null;
      this.preloadStarted = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      } else {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
          this.ctx = new AC();
          const len = Math.floor(this.ctx.sampleRate * 0.45);
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const data = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        } catch (_) {
          this.ctx = null;
        }
      }
      if (this.ctx && !this.preloadStarted) {
        this.preloadStarted = true;
        this.preloadAll();
      }
    }

    async preloadAll() {
      // Deduplicate URLs so faaah.mp3 is fetched and decoded only once
      const urlCache = new Map();
      const entries = Object.entries(SOUND_SOURCES);
      await Promise.all(entries.map(async ([key, url]) => {
        try {
          let promise = urlCache.get(url);
          if (!promise) {
            promise = (async () => {
              const resp = await fetch(url);
              if (!resp.ok) return null;
              const arr = await resp.arrayBuffer();
              return await this.ctx.decodeAudioData(arr.slice(0));
            })();
            urlCache.set(url, promise);
          }
          const decoded = await promise;
          if (decoded) this.buffers.set(key, decoded);
        } catch (_) {
          // Graceful fallback to procedural Web Audio synth if decode fails
        }
      }));
    }

    playClip(key, vol = 0.78, rate = 1.0, maxDur = 0, cooldownMs = 120) {
      if (!this.ctx || this.muted || this.ctx.state !== "running") return false;
      const buf = this.buffers.get(key);
      if (!buf) return false;

      const nowMs = performance.now();
      const prev = this.lastPlayed.get(key) || 0;
      if (cooldownMs > 0 && nowMs - prev < cooldownMs) return true;
      this.lastPlayed.set(key, nowMs);

      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const g = this.ctx.createGain();
        const t = this.ctx.currentTime;
        g.gain.setValueAtTime(vol, t);
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start(t);

        const playDur = maxDur > 0 ? Math.min(buf.duration / rate, maxDur) : 0;
        if (playDur > 0 && playDur < buf.duration / rate - 0.05) {
          const fadeStart = t + Math.max(0.1, playDur - 0.28);
          g.gain.setValueAtTime(vol, fadeStart);
          g.gain.linearRampToValueAtTime(0.0001, t + playDur);
          src.stop(t + playDur + 0.02);
        }
        return src;
      } catch (_) {
        return false;
      }
    }

    stopVictory() {
      if (this.activeVictory) {
        try { this.activeVictory.stop(); } catch (_) {}
        this.activeVictory = null;
      }
    }

    setMuted(m) {
      this.muted = Boolean(m);
      if (this.muted) this.stopVictory();
    }

    tone(type, f0, f1, dur, vol, delay = 0) {
      if (!this.ctx || this.muted || this.ctx.state !== "running") return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noise(dur, freq, q, vol, type = "bandpass") {
      if (!this.ctx || !this.noiseBuf || this.muted || this.ctx.state !== "running") return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.setValueAtTime(freq, t);
      filt.Q.setValueAtTime(q, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt);
      filt.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    // Plays the winning fighter's unique meme song (with smooth fade-out & synth backup)
    playVictory(charId) {
      this.stopVictory();
      const id = Math.max(0, Math.min(5, charId | 0));
      const maxDur = VICTORY_MAX_DUR[id] || 6.0;
      const clip = this.playClip(`victory-${id}`, 0.85, 1.0, maxDur, 0);
      if (clip && typeof clip === "object") {
        this.activeVictory = clip;
        return;
      }
      // Fallback synthesized jingles if audio buffer isn't decoded yet
      if (id === 0) {
        [0, 0.16, 0.32, 0.56].forEach((d, i) => this.tone("sawtooth", i === 3 ? 392 : 220, i === 3 ? 523 : 110, 0.14, 0.14, d));
      } else if (id === 1) {
        [540, 540, 640, 540, 720, 540].forEach((f, i) => this.tone("square", f, f * 0.96, 0.09, 0.11, i * 0.11));
      } else if (id === 2) {
        this.tone("sawtooth", 392, 349, 0.25, 0.14, 0.0);
        this.tone("sawtooth", 349, 311, 0.25, 0.14, 0.28);
        this.tone("sawtooth", 294, 165, 0.65, 0.16, 0.58);
      } else if (id === 3) {
        [330, 440, 554, 659].forEach((f, i) => this.tone("triangle", f, f, 0.22, 0.14, i * 0.1));
      } else if (id === 4) {
        [0, 0.18, 0.36, 0.54].forEach((d) => this.tone("sine", 140, 42, 0.16, 0.22, d));
        this.tone("square", 660, 880, 0.12, 0.08, 0.18);
      } else {
        this.tone("sine", 120, 32, 0.32, 0.24, 0.0);
        this.tone("triangle", 190, 560, 0.28, 0.15, 0.22);
      }
    }

    handleEvents(ev, winChar = 0) {
      if (!ev || this.muted || !this.ctx || this.ctx.state !== "running") return;
      if (ev & EV_JUMP) this.tone("triangle", 210, 420, 0.11, 0.11);
      if (ev & EV_DJUMP) this.tone("sine", 320, 680, 0.13, 0.12);
      if (ev & EV_LAND) this.noise(0.06, 260, 0.8, 0.07, "lowpass");
      if (ev & EV_SWING_L) this.noise(0.08, 1200, 1.4, 0.09);
      if (ev & EV_SWING_H) {
        this.noise(0.15, 700, 1.1, 0.14);
        this.tone("sawtooth", 180, 90, 0.12, 0.07);
      }
      if (ev & EV_HIT_L) {
        this.tone("square", 260, 88, 0.09, 0.12);
        this.noise(0.08, 1800, 1.0, 0.12);
      }
      if (ev & EV_HIT_H) {
        this.tone("sawtooth", 170, 52, 0.18, 0.18);
        this.noise(0.16, 950, 0.7, 0.19);
      }
      if (ev & EV_CHILL) {
        this.tone("sine", 1320, 740, 0.16, 0.09);
      }
      if (ev & EV_BLOCK) {
        this.tone("triangle", 640, 420, 0.08, 0.11);
        this.tone("sine", 1180, 920, 0.06, 0.06);
      }
      if (ev & EV_GBREAK) {
        this.noise(0.28, 1500, 0.5, 0.18);
        if (!this.playClip("boing", 0.65, 1.0, 1.0, 300)) {
          this.tone("sawtooth", 520, 95, 0.34, 0.16);
        }
        this.playClip("super-1", 0.48, 1.12, 1.1, 450);
      }
      if (ev & EV_DODGE) this.noise(0.11, 2200, 1.8, 0.09);
      if (ev & EV_SUPER_CAST) {
        // Ignis, Pyrelash, Cragfist: Vine Boom!
        if (!this.playClip("super-1", 0.85, 1.0, 1.4, 300)) {
          this.tone("sawtooth", 220, 660, 0.26, 0.13);
        }
        this.noise(0.18, 1100, 0.9, 0.09);
      }
      if (ev & EV_SUPER_ALT) {
        // Volt, Glacia, Boombox: Anime Ahh!
        if (!this.playClip("super-2", 0.85, 1.0, 1.0, 300)) {
          this.tone("square", 340, 980, 0.26, 0.13);
        }
        this.tone("sine", 180, 55, 0.24, 0.14);
      }
      if (ev & EV_SUPER_HIT) {
        // Deep punchy Vine Boom bass drop on super impact
        if (!this.playClip("super-1", 0.72, 0.88, 1.2, 420)) {
          this.tone("sawtooth", 140, 38, 0.35, 0.22);
        }
        this.noise(0.28, 600, 0.6, 0.19, "lowpass");
      }
      if (ev & EV_VOID_FALL) {
        // User's nuagghhhh falling shout when someone drops into the void!
        if (!this.playClip("void-fall", 0.90, 1.0, 3.0, 400)) {
          this.tone("sawtooth", 920, 140, 0.62, 0.16);
        }
      } else if (ev & EV_KO) {
        // Dramatic faaah.mp3 sting on side/top ring-out KOs!
        if (!this.playClip("ko-side", 0.72, 1.0, 1.6, 450)) {
          this.tone("sawtooth", 420, 55, 0.55, 0.2);
        }
        this.noise(0.32, 480, 0.5, 0.16, "lowpass");
      }
      if (ev & EV_COUNTDOWN) this.tone("sine", 520, 520, 0.12, 0.12);
      if (ev & EV_FIGHT) {
        this.tone("triangle", 523, 523, 0.14, 0.14);
        this.tone("triangle", 784, 784, 0.24, 0.14, 0.05);
      }
      if (ev & EV_WIN) {
        this.playVictory(winChar);
      }
    }
  }

  window.SkyforgeAudio = SoundEngine;
})();
