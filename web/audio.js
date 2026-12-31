// Procedural zero-dependency Web Audio synthesizer driven by Blood H_EVENTS bitmask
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

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuf = null;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
        return;
      }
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

    setMuted(m) {
      this.muted = Boolean(m);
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

    handleEvents(ev) {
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
        this.tone("sawtooth", 220, 660, 0.26, 0.13);
        this.tone("sine", 440, 990, 0.3, 0.1, 0.04);
        this.noise(0.22, 1100, 0.9, 0.12);
      }
      if (ev & EV_SUPER_HIT) {
        this.tone("sawtooth", 140, 38, 0.35, 0.22);
        this.noise(0.32, 600, 0.6, 0.24, "lowpass");
      }
      if (ev & EV_KO) {
        this.tone("sawtooth", 420, 55, 0.55, 0.2);
        this.noise(0.42, 480, 0.5, 0.22, "lowpass");
      }
      if (ev & EV_COUNTDOWN) this.tone("sine", 520, 520, 0.12, 0.12);
      if (ev & EV_FIGHT) {
        this.tone("triangle", 523, 523, 0.14, 0.14);
        this.tone("triangle", 784, 784, 0.24, 0.14, 0.05);
      }
      if (ev & EV_WIN) {
        this.tone("triangle", 523.25, 523.25, 0.18, 0.14, 0.0);
        this.tone("triangle", 659.25, 659.25, 0.18, 0.14, 0.11);
        this.tone("triangle", 783.99, 783.99, 0.24, 0.14, 0.22);
        this.tone("triangle", 1046.5, 1046.5, 0.48, 0.16, 0.34);
      }
    }
  }

  window.SkyforgeAudio = SoundEngine;
})();
