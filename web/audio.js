// Skyforge Clash v2 — Hybrid Audio Engine
// Plays real bundled CC0/meme clips (auto-prefers custom .mp3 overrides if uploaded to web/sounds/)
// AND includes hilarious procedural Web Audio meme-beat / SFX fallbacks for every character & void fall!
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

  // 9 bundled copyright-free sound clips (replace files in web/sounds/ to swap)
  const SOUND_SOURCES = {
    "void-fall": ["sounds/void-fall.ogg"],
    "super-1": ["sounds/super-1.mp3"],
    "super-2": ["sounds/super-2.mp3"],
    "victory-0": ["sounds/victory-0.wav"],
    "victory-1": ["sounds/victory-1.ogg"],
    "victory-2": ["sounds/victory-2.wav"],
    "victory-3": ["sounds/victory-3.ogg"],
    "victory-4": ["sounds/victory-4.wav"],
    "victory-5": ["sounds/victory-5.mp3"],
  };

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
      this.buffers = new Map();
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
      const entries = Object.entries(SOUND_SOURCES);
      await Promise.all(entries.map(async ([key, urls]) => {
        for (const url of urls) {
          try {
            const resp = await fetch(url);
            if (!resp.ok) continue;
            const arr = await resp.arrayBuffer();
            const decoded = await this.ctx.decodeAudioData(arr.slice(0));
            this.buffers.set(key, decoded);
            return;
          } catch (_) {
            // Try fallback format or synth fallback silently
          }
        }
      }));
    }

    playClip(key, vol = 0.72, rate = 1.0, maxDur = 0) {
      if (!this.ctx || this.muted || this.ctx.state !== "running") return false;
      const buf = this.buffers.get(key);
      if (!buf) return false;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start(0);
        if (maxDur > 0 && buf.duration > maxDur) {
          src.stop(this.ctx.currentTime + maxDur);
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

    // Plays the winning fighter's unique meme sound/track (+ funny synth backup!)
    playVictory(charId) {
      this.stopVictory();
      const id = Math.max(0, Math.min(5, charId | 0));
      const clip = this.playClip(`victory-${id}`, 0.78, 1.0, 5.5);
      if (clip) {
        this.activeVictory = clip;
        return;
      }
      // Fallback: 6 unique funny synthesized meme-style victory jingles
      if (id === 0) {
        // Ignis: bouncy "gop gop gop" brass stomp
        [0, 0.16, 0.32, 0.56].forEach((d, i) => this.tone("sawtooth", i === 3 ? 392 : 220, i === 3 ? 523 : 110, 0.14, 0.14, d));
      } else if (id === 1) {
        // Volt: phonk cowbell "hus hus" riff
        [540, 540, 640, 540, 720, 540].forEach((f, i) => this.tone("square", f, f * 0.96, 0.09, 0.11, i * 0.11));
      } else if (id === 2) {
        // Glacia: dramatic "faaaa" descending horn
        this.tone("sawtooth", 392, 349, 0.25, 0.14, 0.0);
        this.tone("sawtooth", 349, 311, 0.25, 0.14, 0.28);
        this.tone("sawtooth", 294, 165, 0.65, 0.16, 0.58);
      } else if (id === 3) {
        // Pyrelash: blazing fanfare
        [330, 440, 554, 659].forEach((f, i) => this.tone("triangle", f, f, 0.22, 0.14, i * 0.1));
      } else if (id === 4) {
        // Boombox: turbo bass drop + chirp
        [0, 0.18, 0.36, 0.54].forEach((d) => this.tone("sine", 140, 42, 0.16, 0.22, d));
        this.tone("square", 660, 880, 0.12, 0.08, 0.18);
      } else {
        // Cragfist: comedic giant stomp + boing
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
        this.noise(0.28, 1500, 0.5, 0.2);
        this.tone("sawtooth", 520, 95, 0.34, 0.16);
      }
      if (ev & EV_DODGE) this.noise(0.11, 2200, 1.8, 0.09);
      if (ev & EV_SUPER_CAST) {
        if (!this.playClip("super-1", 0.75, 1.0, 1.6)) {
          this.tone("sawtooth", 220, 660, 0.26, 0.13);
        }
        this.noise(0.22, 1100, 0.9, 0.11);
      }
      if (ev & EV_SUPER_ALT) {
        if (!this.playClip("super-2", 0.75, 1.0, 1.6)) {
          this.tone("square", 340, 980, 0.26, 0.13);
        }
        this.tone("sine", 180, 55, 0.28, 0.15);
      }
      if (ev & EV_SUPER_HIT) {
        this.tone("sawtooth", 140, 38, 0.35, 0.22);
        this.noise(0.32, 600, 0.6, 0.24, "lowpass");
      }
      if (ev & EV_VOID_FALL) {
        // Hilarious void-fall shouting scream (Wilhelm Scream CC0 or cartoon whistle fallback!)
        if (!this.playClip("void-fall", 0.85, 1.0, 2.2)) {
          this.tone("sawtooth", 920, 140, 0.62, 0.16);
          this.tone("triangle", 640, 180, 0.55, 0.10, 0.05);
        }
      } else if (ev & EV_KO) {
        this.tone("sawtooth", 420, 55, 0.55, 0.2);
        this.noise(0.42, 480, 0.5, 0.22, "lowpass");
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
