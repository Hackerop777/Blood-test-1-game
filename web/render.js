// Skyforge Clash v3 — Cached Canvas 2D Renderer
// - 3 Arenas: Sunstone Spire (2P), Sky Citadel (3-4P), Titan Colosseum (5-10P, 1920px, 7 plats)
// - 6 Heroes x 4 Alternate Skin Palettes (duplicate fighters look distinct!)
// - Offscreen static caches (bgCache + stageCache) + batched particles + 2-pass popup fonts
// - True dynamic camera zoom-in + crisp screen-space overhead tags + adaptive DPR/VFX scaler
(function () {
  "use strict";

  const MAP_DUEL = 0;
  const MAP_CITADEL = 1;
  const MAP_COLOSSEUM = 2;
  const RULESET_FFA = 1;

  const MAX_FIGHTERS = 10;
  const PROJ_COUNT = 32;
  const AFT_COUNT = 40;
  const PART_COUNT = 192;
  const POP_COUNT = 40;

  // v3 flat buffer word offsets (matches layout.blood)
  const F_BASE = 72;
  const F_STRIDE = 44;
  const HB_BASE = 512;
  const HB_STRIDE = 8;
  const PROJ_BASE = 592;
  const PROJ_STRIDE = 8;
  const AFT_BASE = 848;
  const AFT_STRIDE = 6;
  const PART_BASE = 1088;
  const PART_STRIDE = 8;
  const POP_BASE = 2624;
  const POP_STRIDE = 6;

  const ST_RUN = 1;
  const ST_AIR = 2;
  const ST_LIGHT = 3;
  const ST_HEAVY = 4;
  const ST_SUPER = 5;
  const ST_DODGE = 6;
  const ST_SHIELD = 7;
  const ST_HITSTUN = 8;
  const ST_GUARD_BREAK = 9;
  const ST_RESPAWN = 10;

  const PK_SPARK = 0;
  const PK_FIRE = 1;
  const PK_BOLT = 2;
  const PK_RING = 4;
  const PK_KO = 5;
  const PK_SHIELD = 6;
  const PK_ICE = 7;
  const PK_SONIC = 8;
  const PK_STONE = 9;

  const ARENAS = [
    {
      l: 240, r: 1040, t: 500, thick: 46, underGlow: "rgba(255,120,45,0.22)",
      sky: ["#070c1b", "#131d3d", "#24244a", "#331e3a"],
      plats: [
        { l: 290, r: 490, y: 375, c: "#fdba74", g: "rgba(251,146,60,0.38)" },
        { l: 790, r: 990, y: 375, c: "#67e8f9", g: "rgba(34,211,238,0.38)" },
        { l: 530, r: 750, y: 262, c: "#fef08a", g: "rgba(253,224,71,0.38)" },
      ],
    },
    {
      l: 80, r: 1520, t: 520, thick: 56, underGlow: "rgba(168,85,247,0.22)",
      sky: ["#050918", "#102145", "#241d4e", "#3b1b3a"],
      plats: [
        { l: 140, r: 360, y: 395, c: "#fdba74", g: "rgba(251,146,60,0.36)" },
        { l: 1240, r: 1460, y: 395, c: "#67e8f9", g: "rgba(34,211,238,0.36)" },
        { l: 430, r: 650, y: 328, c: "#fda4af", g: "rgba(251,113,133,0.34)" },
        { l: 950, r: 1170, y: 328, c: "#93c5fd", g: "rgba(96,165,250,0.34)" },
        { l: 670, r: 930, y: 220, c: "#fef08a", g: "rgba(253,224,71,0.40)" },
      ],
    },
    {
      l: 0, r: 1920, t: 540, thick: 64, underGlow: "rgba(250,204,21,0.20)",
      sky: ["#040712", "#111b3d", "#291845", "#3f1c2e"],
      plats: [
        { l: 90, r: 330, y: 418, c: "#fdba74", g: "rgba(251,146,60,0.34)" },
        { l: 1590, r: 1830, y: 418, c: "#67e8f9", g: "rgba(34,211,238,0.34)" },
        { l: 410, r: 650, y: 356, c: "#fda4af", g: "rgba(251,113,133,0.32)" },
        { l: 1270, r: 1510, y: 356, c: "#93c5fd", g: "rgba(96,165,250,0.32)" },
        { l: 820, r: 1100, y: 310, c: "#4ade80", g: "rgba(74,222,128,0.32)" },
        { l: 520, r: 760, y: 212, c: "#fef08a", g: "rgba(253,224,71,0.36)" },
        { l: 1160, r: 1400, y: 212, c: "#c084fc", g: "rgba(192,132,252,0.36)" },
      ],
    },
  ];

  // 4 distinct alternate skin palettes per character for duplicate fighters!
  const CHAR_SKINS = [
    // 0: IGNIS
    [
      { name: "IGNIS", primary: "#ff6b2b", accent: "#ffd166", dark: "#7c2d12", cape0: "#dc2626", cape1: "#fb923c" },
      { name: "IGNIS", primary: "#3b82f6", accent: "#e0f2fe", dark: "#1e3a8a", cape0: "#1d4ed8", cape1: "#60a5fa" },
      { name: "IGNIS", primary: "#10b981", accent: "#fef08a", dark: "#064e3b", cape0: "#059669", cape1: "#6ee7b7" },
      { name: "IGNIS", primary: "#ec4899", accent: "#fde68a", dark: "#831843", cape0: "#db2777", cape1: "#f9a8d4" },
    ],
    // 1: VOLT
    [
      { name: "VOLT", primary: "#22d3ee", accent: "#bae6fd", dark: "#0e4d64", cape0: "#0284c7", cape1: "#67e8f9" },
      { name: "VOLT", primary: "#facc15", accent: "#fef9c3", dark: "#713f12", cape0: "#ca8a04", cape1: "#fde047" },
      { name: "VOLT", primary: "#f43f5e", accent: "#fecdd3", dark: "#881337", cape0: "#e11d48", cape1: "#fb7185" },
      { name: "VOLT", primary: "#84cc16", accent: "#ecfccb", dark: "#365314", cape0: "#65a30d", cape1: "#bef264" },
    ],
    // 2: GLACIA
    [
      { name: "GLACIA", primary: "#7dd3fc", accent: "#e0f2fe", dark: "#1e3a8a", cape0: "#38bdf8", cape1: "#e0f2fe" },
      { name: "GLACIA", primary: "#e879f9", accent: "#fae8ff", dark: "#581c87", cape0: "#c026d3", cape1: "#f0abfc" },
      { name: "GLACIA", primary: "#34d399", accent: "#d1fae5", dark: "#065f46", cape0: "#10b981", cape1: "#a7f3d0" },
      { name: "GLACIA", primary: "#fb923c", accent: "#ffedd5", dark: "#7c2d12", cape0: "#ea580c", cape1: "#fdba74" },
    ],
    // 3: PYRELASH
    [
      { name: "PYRELASH", primary: "#f43f5e", accent: "#fde047", dark: "#881337", cape0: "#be123c", cape1: "#fb923c" },
      { name: "PYRELASH", primary: "#8b5cf6", accent: "#ddd6fe", dark: "#4c1d95", cape0: "#7c3aed", cape1: "#c4b5fd" },
      { name: "PYRELASH", primary: "#06b6d4", accent: "#cffafe", dark: "#155e75", cape0: "#0891b2", cape1: "#67e8f9" },
      { name: "PYRELASH", primary: "#f59e0b", accent: "#fef3c7", dark: "#78350f", cape0: "#d97706", cape1: "#fcd34d" },
    ],
    // 4: BOOMBOX
    [
      { name: "BOOMBOX", primary: "#a855f7", accent: "#4ade80", dark: "#3b0764", cape0: "#7e22ce", cape1: "#22d3ee" },
      { name: "BOOMBOX", primary: "#ef4444", accent: "#fde047", dark: "#7f1d1d", cape0: "#dc2626", cape1: "#fb923c" },
      { name: "BOOMBOX", primary: "#14b8a6", accent: "#f472b6", dark: "#115e59", cape0: "#0d9488", cape1: "#5eead4" },
      { name: "BOOMBOX", primary: "#facc15", accent: "#38bdf8", dark: "#713f12", cape0: "#eab308", cape1: "#fde047" },
    ],
    // 5: CRAGFIST
    [
      { name: "CRAGFIST", primary: "#d97706", accent: "#fef08a", dark: "#44403c", cape0: "#78350f", cape1: "#f59e0b" },
      { name: "CRAGFIST", primary: "#64748b", accent: "#38bdf8", dark: "#1e293b", cape0: "#475569", cape1: "#94a3b8" },
      { name: "CRAGFIST", primary: "#16a34a", accent: "#fde047", dark: "#14532d", cape0: "#15803d", cape1: "#86efac" },
      { name: "CRAGFIST", primary: "#9333ea", accent: "#f9a8d4", dark: "#3b0764", cape0: "#7e22ce", cape1: "#d8b4fe" },
    ],
  ];

  // 10 vivid distinct accent colors for Solo FFA rings, badges & KO blasts
  const FFA_COLORS = [
    "#ff6b2b", "#22d3ee", "#facc15", "#4ade80", "#f43f5e",
    "#c084fc", "#38bdf8", "#fb923c", "#a3e635", "#e879f9",
  ];

  const CHAR_THEME = CHAR_SKINS.map((skins) => skins[0]);

  const STARS = Array.from({ length: 78 }, (_, i) => {
    const f = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const f2 = Math.sin(i * 78.233 + 1.91) * 19283.321;
    return { x: f - Math.floor(f), y: (f2 - Math.floor(f2)) * 0.68, r: 0.7 + (i % 4) * 0.45 };
  });

  const MOTES = Array.from({ length: 18 }, (_, i) => ({
    x: ((i * 173) % 1000) / 1000,
    y: ((i * 317) % 1000) / 1000,
    sp: 0.00018 + (i % 5) * 0.00005,
    r: 1.4 + (i % 3) * 0.8,
    warm: i % 2 === 0,
  }));

  function slotColor(ruleset, team, idx) {
    if (ruleset === RULESET_FFA) return FFA_COLORS[idx % FFA_COLORS.length];
    return team === 0 ? "#ffd166" : "#67e8f9";
  }

  function hexToRgbStr(hex) {
    const v = parseInt(hex.slice(1), 16);
    return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`;
  }

  class SkyforgeRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.reducedMotion = false;
      this.isMobile = false;
      this.lowQuality = false;
      this._frameTimes = new Float32Array(30);
      this._ftIdx = 0;
      this._ftSum = 0;
      this._ftFilled = 0;

      this.capes = Array.from({ length: MAX_FIGHTERS }, (_, idx) =>
        Array.from({ length: 5 }, () => ({ x: 440 + idx * 80, y: 460 }))
      );

      // Offscreen static caches (eliminates ~15+ gradients & 78 star arcs/frame!)
      this._bgCache = null;
      this._bgKey = "";
      this._stageCaches = [null, null, null];

      // Preallocated screen-space tag array (zero per-frame GC!)
      this._tagBuf = Array.from({ length: MAX_FIGHTERS }, () => ({
        sx: 0, sy: 0, idx: 0, dmg: 0, stocks: 0, color: "#fff", text: "", isMe: false, active: false,
      }));

      this.resize();
    }

    setMobile(flag) {
      if (this.isMobile !== Boolean(flag)) {
        this.isMobile = Boolean(flag);
        this.resize();
      }
    }

    resize(activeCount = 2) {
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(300, Math.round(rect.width || window.innerWidth));
      this.h = Math.max(240, Math.round(rect.height || window.innerHeight));
      const rawDpr = window.devicePixelRatio || 1;
      const cap = this.lowQuality ? 1.0 : (this.isMobile ? (activeCount >= 6 ? 1.25 : 1.5) : 2.0);
      this.dpr = Math.min(rawDpr, cap);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
      this._bgKey = "";
    }

    _ensureBgCache(mapId) {
      const key = `${this.w}x${this.h}@${this.dpr.toFixed(2)}:${mapId}`;
      if (this._bgCache && this._bgKey === key) return this._bgCache;
      const ar = ARENAS[mapId] || ARENAS[0];
      const off = document.createElement("canvas");
      off.width = Math.round(this.w * this.dpr);
      off.height = Math.round(this.h * this.dpr);
      const c = off.getContext("2d", { alpha: false });
      c.scale(this.dpr, this.dpr);

      const sky = c.createLinearGradient(0, 0, 0, this.h);
      sky.addColorStop(0, ar.sky[0]);
      sky.addColorStop(0.38, ar.sky[1]);
      sky.addColorStop(0.72, ar.sky[2]);
      sky.addColorStop(1, ar.sky[3]);
      c.fillStyle = sky;
      c.fillRect(0, 0, this.w, this.h);

      const sunX = this.w * 0.5;
      const sunY = this.h * 0.36;
      const sunR = Math.min(this.w, this.h) * (mapId === 2 ? 0.25 : 0.22);
      const halo = c.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, sunR * 2.1);
      halo.addColorStop(0, "rgba(255, 198, 110, 0.28)");
      halo.addColorStop(0.45, "rgba(255, 107, 43, 0.13)");
      halo.addColorStop(0.75, "rgba(56, 189, 248, 0.06)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      c.fillStyle = halo;
      c.fillRect(0, 0, this.w, this.h);

      c.beginPath();
      c.arc(sunX, sunY, sunR * 0.42, 0, Math.PI * 2);
      const disc = c.createLinearGradient(sunX, sunY - sunR * 0.42, sunX, sunY + sunR * 0.42);
      disc.addColorStop(0, "rgba(255, 224, 150, 0.44)");
      disc.addColorStop(1, "rgba(255, 95, 65, 0.16)");
      c.fillStyle = disc;
      c.fill();

      // Static stars batched into single fillStyle pass
      c.fillStyle = "rgba(219, 234, 254, 0.65)";
      c.beginPath();
      for (let i = 0; i < STARS.length; i++) {
        const st = STARS[i];
        const sx = st.x * this.w;
        const sy = st.y * this.h;
        c.moveTo(sx + st.r, sy);
        c.arc(sx, sy, st.r, 0, Math.PI * 2);
      }
      c.fill();

      // Distant colosseum / skyline pillars
      const pillars = mapId === 2 ? 8 : 4;
      for (let i = 0; i < pillars; i++) {
        const fx = (i + 0.5) / pillars;
        const px = fx * this.w;
        const ph = 90 + (i % 3) * 44;
        const pw = mapId === 2 ? 32 : 40;
        const py = this.h * 0.42 + (i % 2) * 32;
        c.fillStyle = "rgba(17, 25, 48, 0.68)";
        c.beginPath();
        c.moveTo(px - pw * 0.5, py);
        c.lineTo(px + pw * 0.5, py);
        c.lineTo(px + pw * 0.34, py + ph * 0.72);
        c.lineTo(px, py + ph);
        c.lineTo(px - pw * 0.34, py + ph * 0.72);
        c.closePath();
        c.fill();
        c.fillStyle = i % 2 === 0 ? "rgba(255, 130, 56, 0.24)" : "rgba(56, 217, 255, 0.24)";
        c.fillRect(px - 2, py + 18, 4, ph * 0.36);
      }

      this._bgCache = off;
      this._bgKey = key;
      return off;
    }

    _ensureStageCache(mapId) {
      if (this._stageCaches[mapId]) return this._stageCaches[mapId];
      const ar = ARENAS[mapId] || ARENAS[0];
      const padX = 180;
      const padTop = 380;
      const padBot = 340;
      const cw = (ar.r - ar.l) + padX * 2;
      const ch = padTop + padBot;
      const ox = padX - ar.l;
      const oy = padTop - ar.t;

      const off = document.createElement("canvas");
      off.width = Math.ceil(cw);
      off.height = Math.ceil(ch);
      const c = off.getContext("2d");
      c.translate(ox, oy);

      const l = ar.l, r = ar.r, top = ar.t, w = r - l, cx = (l + r) * 0.5, thick = ar.thick;

      // Smooth under-island aura contained strictly inside offscreen canvas bounds
      const underCy = top + 115;
      const underR = Math.min(w * 0.42, padBot - 125);
      const under = c.createRadialGradient(cx, top + 85, 24, cx, underCy, underR);
      under.addColorStop(0, ar.underGlow);
      under.addColorStop(0.55, "rgba(56, 189, 248, 0.08)");
      under.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = under;
      c.beginPath();
      c.arc(cx, underCy, underR, 0, Math.PI * 2);
      c.fill();

      // Basalt island hull
      c.beginPath();
      c.moveTo(l + 8, top + 20);
      c.lineTo(r - 8, top + 20);
      c.lineTo(r - 28, top + 72);
      c.lineTo(r - 120, top + 118);
      c.lineTo(cx + w * 0.2, top + 138);
      c.lineTo(cx + w * 0.08, top + 174);
      c.lineTo(cx, top + 152);
      c.lineTo(cx - w * 0.09, top + 178);
      c.lineTo(cx - w * 0.22, top + 132);
      c.lineTo(l + 116, top + 116);
      c.lineTo(l + 28, top + 68);
      c.closePath();
      const rock = c.createLinearGradient(0, top, 0, top + 180);
      rock.addColorStop(0, "#334155");
      rock.addColorStop(0.35, "#1e293b");
      rock.addColorStop(1, "#0f172a");
      c.fillStyle = rock;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = "rgba(148, 163, 184, 0.28)";
      c.stroke();

      // Rune veins
      c.lineWidth = 2.5;
      c.globalAlpha = 0.62;
      c.strokeStyle = "#f97316";
      c.beginPath();
      c.moveTo(cx - w * 0.26, top + 60); c.lineTo(cx - w * 0.14, top + 96); c.lineTo(cx - w * 0.10, top + 142); c.stroke();
      c.strokeStyle = "#22d3ee";
      c.beginPath();
      c.moveTo(cx + w * 0.26, top + 60); c.lineTo(cx + w * 0.14, top + 96); c.lineTo(cx + w * 0.10, top + 142); c.stroke();
      c.strokeStyle = "#ffd166";
      c.beginPath();
      c.moveTo(cx, top + 48); c.lineTo(cx, top + 128); c.stroke();
      c.globalAlpha = 1;

      // Deck slab
      const slab = c.createLinearGradient(0, top, 0, top + thick);
      slab.addColorStop(0, "#64748b");
      slab.addColorStop(0.24, "#475569");
      slab.addColorStop(1, "#1e293b");
      c.fillStyle = slab;
      this.roundRect(c, l, top, w, thick, 10);
      c.fill();

      const rim = c.createLinearGradient(l, top, r, top);
      rim.addColorStop(0, "#fb923c");
      rim.addColorStop(0.25, "#fde68a");
      rim.addColorStop(0.5, "#e2e8f0");
      rim.addColorStop(0.75, "#7dd3fc");
      rim.addColorStop(1, "#22d3ee");
      c.fillStyle = rim;
      this.roundRect(c, l - 2, top - 2, w + 4, 9, 5);
      c.fill();

      c.fillStyle = "rgba(15, 23, 42, 0.35)";
      for (let x = l + 60; x < r - 40; x += 80) {
        c.fillRect(x, top + 12, 3, thick - 24);
      }

      // Titan Colosseum decorative banners
      if (mapId === 2) {
        c.fillStyle = "rgba(255, 209, 102, 0.18)";
        for (let bx = l + 240; bx <= r - 240; bx += 480) {
          c.fillRect(bx - 4, top + 10, 8, thick - 20);
        }
      }

      // Soft platforms (cached!)
      for (let i = 0; i < ar.plats.length; i++) {
        const p = ar.plats[i];
        const pw = p.r - p.l;
        const pg = c.createLinearGradient(0, p.y, 0, p.y + 34);
        pg.addColorStop(0, p.g);
        pg.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = pg;
        c.fillRect(p.l + 8, p.y + 8, pw - 16, 28);
        c.fillStyle = "rgba(30, 41, 59, 0.92)";
        this.roundRect(c, p.l, p.y, pw, 14, 7);
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = "rgba(255,255,255,0.22)";
        c.stroke();
        c.fillStyle = p.c;
        this.roundRect(c, p.l + 2, p.y - 1, pw - 4, 5, 3);
        c.fill();
      }

      const cached = { canvas: off, ox, oy };
      this._stageCaches[mapId] = cached;
      return cached;
    }

    _recordFrameTime(ms, activeCount) {
      if (this._ftFilled < 30) this._ftFilled += 1;
      else this._ftSum -= this._frameTimes[this._ftIdx];
      this._frameTimes[this._ftIdx] = ms;
      this._ftSum += ms;
      this._ftIdx = (this._ftIdx + 1) % 30;
      if (this._ftFilled === 30 && !this.lowQuality && (this._ftSum / 30) > 19.0) {
        this.lowQuality = true;
        this.resize(activeCount);
      }
    }

    render(i32, f32, options) {
      const startMs = performance.now();
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const touchOn = Boolean(options && options.touchOn);
      const labels = (options && options.labels) || [];
      const mySlot = (options && typeof options.mySlot === "number") ? options.mySlot : 0;
      const interpF = options && options.interpFighters;
      const interpP = options && options.interpProjs;
      const interpCam = options && options.interpCam;
      const t = (options && options.nowMs ? options.nowMs : startMs) * 0.001;

      const mode = i32[0];
      const winner = i32[1];
      const mapId = Math.max(0, Math.min(2, i32[18] || 0));
      const ac = Math.max(2, Math.min(MAX_FIGHTERS, i32[19] || 2));
      const ruleset = i32[25] || 0;
      const ar = ARENAS[mapId] || ARENAS[0];
      const stageL = ar.l, stageR = ar.r, stageT = ar.t;
      const emoteT = i32[24] || 0;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Cached sky/sun/stars background
      const bg = this._ensureBgCache(mapId);
      ctx.drawImage(bg, 0, 0, w, h);

      // Subtle live ambient motes (skipped in lowQuality)
      if (!this.lowQuality && !this.reducedMotion) {
        const count = this.isMobile ? 10 : MOTES.length;
        for (let i = 0; i < count; i++) {
          const mo = MOTES[i];
          const my = ((mo.y - t * mo.sp * 60) % 1 + 1) % 1;
          const mx = mo.x + Math.sin(t * 0.7 + i) * 0.015;
          ctx.fillStyle = mo.warm ? "rgba(255,160,75,0.34)" : "rgba(96,224,255,0.30)";
          ctx.beginPath();
          ctx.arc(mx * w, my * h, mo.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const camX = interpCam ? interpCam.x : (f32[15] || (stageL + stageR) * 0.5);
      const camY = interpCam ? interpCam.y : (f32[16] || stageT - 105);
      const camZoom = interpCam ? interpCam.zoom : (f32[17] || 1.0);
      const shake = this.reducedMotion ? 0 : (f32[5] || 0);
      const sx = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;

      // Safe unobstructed play rectangle
      const isPortrait = h > w * 1.05;
      const isCompactLand = !isPortrait && h <= 520;
      let padTop = 78, padBot = 50, padSide = 18;
      if (isCompactLand) {
        padTop = 52;
        padBot = touchOn && mode === 1 ? 112 : 38;
        padSide = 12;
      } else if (isPortrait) {
        padTop = 84;
        padBot = touchOn && mode === 1 ? 214 : 44;
        padSide = 8;
      } else if (touchOn && mode === 1) {
        padTop = 86;
        padBot = 176;
        padSide = 18;
      }

      const availW = Math.max(180, w - padSide * 2);
      const availH = Math.max(140, h - padTop - padBot);
      const availCx = w * 0.5;
      const availCy = padTop + availH * 0.5;

      const safeL = stageL - 48;
      const safeR = stageR + 48;
      const safeT = isCompactLand ? (mapId === 2 ? 150 : mapId === 1 ? 172 : 204) : (mapId === 2 ? 120 : mapId === 1 ? 145 : 180);
      const safeB = isCompactLand ? stageT + 56 : stageT + 170;

      // TRUE dynamic zoom-in up to 1.8x when alive fighters cluster on wide stages!
      const fitScale = Math.min(availW / (safeR - safeL), availH / (safeB - safeT));
      const maxZoomCap = mapId === 2 ? 1.8 : mapId === 1 ? 1.45 : 1.15;
      const scale = Math.max(fitScale * 0.94, Math.min(fitScale * maxZoomCap, fitScale * camZoom));

      const halfVisW = (availW * 0.5) / scale;
      const halfVisH = (availH * 0.5) / scale;
      const minCamX = safeR - halfVisW;
      const maxCamX = safeL + halfVisW;
      const effCamX = minCamX <= maxCamX ? Math.max(minCamX, Math.min(maxCamX, camX)) : (safeL + safeR) * 0.5;
      const minCamY = safeB - halfVisH;
      const maxCamY = safeT + halfVisH;
      const effCamY = minCamY <= maxCamY ? Math.max(minCamY, Math.min(maxCamY, camY)) : (safeT + safeB) * 0.5;

      ctx.save();
      ctx.translate(availCx + sx, availCy + sy);
      ctx.scale(scale, scale);
      ctx.translate(-effCamX, -effCamY);

      // 2. Cached stage hull + deck + platforms + subtle animated edge beacons
      const stCache = this._ensureStageCache(mapId);
      ctx.drawImage(stCache.canvas, -stCache.ox, -stCache.oy);
      const br = 5 + Math.sin(t * 4) * 1.2;
      ctx.fillStyle = "rgba(255,130,56,0.8)";
      ctx.beginPath(); ctx.arc(stageL + 16, stageT + 26, br, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(56,217,255,0.8)";
      ctx.beginPath(); ctx.arc(stageR - 16, stageT + 26, br, 0, Math.PI * 2); ctx.fill();

      // 3. Afterimages (skipped on lowQuality for thermal headroom)
      if (!this.lowQuality) {
        const aftCap = this.isMobile && ac >= 6 ? 20 : AFT_COUNT;
        for (let i = 0; i < aftCap; i++) {
          const b = AFT_BASE + i * AFT_STRIDE;
          if (i32[b] !== 0) {
            this.drawAfterimage(ctx, i32[b + 1], f32[b + 2], f32[b + 3], f32[b + 4], i32[b + 5]);
          }
        }
      }

      // 4. Fighters (0..9) + populate screen-space tag buffer
      const showTags = mode === 1 || mode === 3;
      for (let k = 0; k < MAX_FIGHTERS; k++) {
        this._tagBuf[k].active = false;
        const fb = F_BASE + k * F_STRIDE;
        if (i32[fb + 32] === 0 || i32[fb + 8] <= 0) continue;
        const team = i32[fb + 33];
        const isWinner = mode === 3 && winner > 0 && (
          ruleset === RULESET_FFA ? (k === winner - 1) : (team === winner - 1)
        );
        const fx = interpF && interpF[k] ? interpF[k].x : f32[fb];
        const fy = interpF && interpF[k] ? interpF[k].y : f32[fb + 1];
        const col = slotColor(ruleset, team, k);
        this.drawFighter(ctx, k, i32, f32, fb, fx, fy, t, col, isWinner, emoteT, stageT, stageL, stageR, ruleset);

        if (showTags && i32[fb + 5] !== ST_RESPAWN) {
          const tb = this._tagBuf[k];
          tb.active = true;
          tb.idx = k;
          tb.sx = (fx - effCamX) * scale + availCx;
          tb.sy = (fy - 86 - effCamY) * scale + availCy;
          tb.dmg = Math.round(f32[fb + 7]);
          tb.stocks = i32[fb + 8];
          tb.color = col;
          tb.isMe = k === mySlot && mode === 1;
          const charId = i32[fb + 34] || 0;
          tb.text = labels[k] || (CHAR_THEME[charId] ? CHAR_THEME[charId].name : `P${k + 1}`);
        }
      }

      // 5. Active hitbox arcs (10)
      for (let k = 0; k < MAX_FIGHTERS; k++) {
        this.drawHitboxArc(ctx, i32, f32, HB_BASE + k * HB_STRIDE, F_BASE + k * F_STRIDE);
      }

      // 6. Active projectiles (32)
      for (let i = 0; i < PROJ_COUNT; i++) {
        const b = PROJ_BASE + i * PROJ_STRIDE;
        const kind = i32[b];
        if (kind !== 0) {
          const px = interpP && interpP[i] ? interpP[i].x : f32[b + 2];
          const py = interpP && interpP[i] ? interpP[i].y : f32[b + 3];
          this.drawProjectile(ctx, kind, px, py, f32[b + 4], f32[b + 5], f32[b + 6], t);
        }
      }

      // 7. Batched particles & 2-pass popups
      const pCap = this.lowQuality ? 64 : (this.isMobile && ac >= 6 ? 88 : PART_COUNT);
      this.drawParticles(ctx, i32, f32, pCap);
      this.drawPopups(ctx, i32, f32, ruleset);

      ctx.restore(); // exit world-space transform!

      // 8. Crisp screen-space overhead tags (never unreadable tiny 3px text on phones!)
      if (showTags) {
        this.drawScreenTags(ctx, w, h, ac, ruleset);
      }

      this.drawOffscreenIndicators(ctx, i32, f32, w, h, scale, effCamX, effCamY, availCx, availCy, labels, ruleset);

      const koFlash = f32[6];
      if (koFlash > 0.01) {
        this.drawKOFlash(ctx, koFlash, i32[7], f32[8], f32[9], i32[10], i32, w, h, scale, effCamX, effCamY, availCx, availCy, ruleset);
      }

      const cd = i32[14];
      if (mode === 1 && cd > 0) {
        this.drawCountdown(ctx, cd, availCx, availCy);
      }

      ctx.restore();
      this._recordFrameTime(performance.now() - startMs, ac);
    }

    updateCape(idx, x, y, facing, vx, vy, t) {
      const pts = this.capes[idx];
      pts[0].x = x - facing * 10;
      pts[0].y = y - 48;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const tx = prev.x - facing * (6.5 + Math.abs(vx) * 0.45) - vx * 0.25;
        const ty = prev.y + 5.2 + Math.sin(t * 9 + i * 0.9 + idx * 2) * (1.8 + Math.abs(vx) * 0.12) - vy * 0.15;
        cur.x += (tx - cur.x) * 0.42;
        cur.y += (ty - cur.y) * 0.42;
      }
    }

    drawAfterimage(ctx, charId, x, y, alpha, face) {
      const th = CHAR_THEME[charId] || CHAR_THEME[0];
      ctx.globalAlpha = Math.max(0, alpha * 0.5);
      ctx.fillStyle = th.primary;
      ctx.fillRect(x - 14, y - 64, 28, 60);
      ctx.globalAlpha = 1;
    }

    drawFighter(ctx, idx, i32, f32, b, x, y, t, accentCol, isWinner, emoteT, stageT, stageL, stageR, ruleset) {
      const vx = f32[b + 2];
      const vy = f32[b + 3];
      const face = i32[b + 4] || 1;
      const st = i32[b + 5];
      const sf = i32[b + 6];
      const shield = f32[b + 9];
      const sup = f32[b + 10];
      const inv = i32[b + 16];
      const hflash = i32[b + 18];
      const sqx = f32[b + 25] || 1;
      const sqy = f32[b + 26] || 1;
      const charId = Math.max(0, Math.min(5, i32[b + 34] || 0));
      const chill = i32[b + 37] || 0;
      const skinIdx = Math.max(0, Math.min(3, i32[b + 40] || 0));
      const th = CHAR_SKINS[charId][skinIdx];
      const useFlat = this.lowQuality || this.isMobile;

      let emoteY = 0, emoteRot = 0;
      if (isWinner) {
        const et = emoteT / 60;
        if (charId === 0) emoteY = -Math.abs(Math.sin(et * 8)) * 18;
        else if (charId === 1) emoteY = -Math.abs(Math.sin(et * 10)) * 22;
        else if (charId === 2) emoteRot = Math.sin(et * 9) * 0.25;
        else if (charId === 3) emoteY = -Math.abs(Math.sin(et * 7)) * 12;
        else if (charId === 4) { emoteY = -Math.abs(Math.sin(et * 12)) * 16; emoteRot = Math.sin(et * 6) * 0.18; }
        else emoteY = -Math.abs(Math.sin(et * 6)) * 10;
      }

      const drawY = y + emoteY;
      this.updateCape(idx, x, drawY, face, vx, vy, t);

      // Contact shadow (avoid toFixed string concat!)
      if (x > stageL && x < stageR && y <= stageT + 2) {
        const dist = Math.max(0, stageT - drawY);
        ctx.globalAlpha = Math.max(0, 0.42 - dist * 0.0014);
        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.ellipse(x, stageT + 2, Math.max(10, 26 - dist * 0.04), 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Billowing cape (flat color on mobile/lowQuality saves 10 gradients/frame)
      const pts = this.capes[idx];
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - 3);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - (1 + i * 0.7));
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + (3 + i * 1.4));
      ctx.closePath();
      if (useFlat) {
        ctx.fillStyle = th.cape0;
      } else {
        const cg = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
        cg.addColorStop(0, th.cape0);
        cg.addColorStop(1, th.cape1);
        ctx.fillStyle = cg;
      }
      ctx.globalAlpha = inv > 0 && (Math.floor(t * 20) % 2 === 0) ? 0.42 : 0.90;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Distinct team / FFA accent ring beneath fighter feet in larger matches
      if (ruleset === RULESET_FFA || skinIdx > 0) {
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(x, drawY + 1, 22, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Super-ready aura
      if (sup >= 100 && st !== ST_RESPAWN) {
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 14);
        ctx.beginPath();
        ctx.ellipse(x, drawY - 36, 30, 44, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (st === ST_RESPAWN) {
        ctx.fillStyle = "rgba(255,240,180,0.25)";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, drawY + 4, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }

      ctx.save();
      ctx.translate(x, drawY);
      if (inv > 0 && st !== ST_DODGE && (Math.floor(t * 22) % 2 === 0)) ctx.globalAlpha = 0.56;

      let lean = vx * 0.028 * face + emoteRot;
      if (st === ST_HITSTUN) lean = -0.35;
      if (st === ST_GUARD_BREAK) lean = Math.sin(t * 18) * 0.14;
      ctx.scale(face * sqx, sqy);
      ctx.rotate(lean);

      const whiteFlash = hflash > 0 && (hflash % 2 === 1);
      const bodyCol = whiteFlash ? "#ffffff" : (chill > 0 ? "#bae6fd" : "#f8fafc");
      const armorCol = whiteFlash ? "#ffffff" : (chill > 0 ? "#38bdf8" : th.primary);
      const trimCol = whiteFlash ? "#ffffff" : th.dark;

      const runPhase = st === ST_RUN ? Math.sin(sf * 0.52) : (isWinner ? Math.sin(emoteT * 0.35) * 0.45 : 0);
      const legA = st === ST_AIR ? 0.35 : runPhase * 0.65;
      const legB = st === ST_AIR ? -0.42 : -runPhase * 0.65;

      this.drawLimb(ctx, -4, -22, Math.sin(legB) * 14 - 4, -2, trimCol, charId === 5 ? 11 : 9);
      this.drawLimb(ctx, 5, -22, Math.sin(legA) * 14 + 5, -2, armorCol, charId === 5 ? 11 : 9);

      const tw = charId === 5 ? 34 : 28;
      ctx.fillStyle = trimCol;
      this.roundRect(ctx, -tw * 0.5, -50, tw, 30, 8); ctx.fill();
      ctx.fillStyle = armorCol;
      this.roundRect(ctx, -tw * 0.5 + 2, -49, tw - 4, 22, 7); ctx.fill();
      ctx.fillStyle = whiteFlash ? "#ffffff" : th.accent;
      ctx.beginPath(); ctx.arc(3, -38, 4.5, 0, Math.PI * 2); ctx.fill();

      // Weapon arm
      let armAngle = 0.2;
      if (isWinner) armAngle = -0.85 + Math.sin(emoteT * 0.3) * 0.55;
      else if (st === ST_LIGHT) armAngle = sf < 4 ? -1.1 : 1.0;
      else if (st === ST_HEAVY) armAngle = sf < 9 ? -1.7 : 0.75;
      else if (st === ST_SUPER) armAngle = -0.2;
      else if (st === ST_SHIELD) armAngle = -0.5;
      else if (st === ST_RUN) armAngle = -runPhase * 0.45;

      ctx.save();
      ctx.translate(8, -42);
      ctx.rotate(armAngle);
      ctx.fillStyle = bodyCol;
      this.roundRect(ctx, -4, -4, 18, 9, 4); ctx.fill();

      if (charId === 0) {
        ctx.fillStyle = "#475569"; ctx.fillRect(11, -7, 5, 14);
        ctx.fillStyle = whiteFlash ? "#fff" : th.accent;
        ctx.beginPath(); ctx.moveTo(16, -4.5); ctx.lineTo(48, -2.5); ctx.lineTo(54, 0); ctx.lineTo(48, 2.5); ctx.lineTo(16, 4.5); ctx.closePath(); ctx.fill();
      } else if (charId === 1) {
        ctx.fillStyle = "#334155"; ctx.fillRect(-10, -2.5, 52, 5);
        ctx.fillStyle = whiteFlash ? "#fff" : th.accent;
        ctx.beginPath(); ctx.moveTo(38, -6); ctx.lineTo(62, 0); ctx.lineTo(38, 6); ctx.lineTo(43, 0); ctx.closePath(); ctx.fill();
      } else if (charId === 2) {
        ctx.fillStyle = "#1e3a8a"; ctx.fillRect(10, -8, 6, 16);
        ctx.fillStyle = whiteFlash ? "#fff" : th.accent;
        ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(46, -4); ctx.lineTo(56, 0); ctx.lineTo(46, 4); ctx.lineTo(16, 5); ctx.closePath(); ctx.fill();
      } else if (charId === 3) {
        const links = isWinner ? 5 : 4;
        ctx.lineWidth = 3;
        for (let k = 0; k < links; k++) {
          const lx = 14 + k * 10;
          const ly = Math.sin(t * 16 + k * 1.1) * (st === ST_LIGHT || st === ST_HEAVY || isWinner ? 8 : 3);
          ctx.strokeStyle = k % 2 === 0 ? th.accent : th.primary;
          ctx.beginPath(); ctx.ellipse(lx, ly, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = th.primary;
        ctx.beginPath(); ctx.arc(14 + links * 10, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else if (charId === 4) {
        ctx.fillStyle = "#1e1b4b";
        this.roundRect(ctx, 7, -11, 30, 22, 4); ctx.fill();
        ctx.strokeStyle = th.accent; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = th.primary;
        ctx.beginPath(); ctx.arc(16, 0, 5.2, 0, Math.PI * 2); ctx.arc(28, 0, 5.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#78716c";
        this.roundRect(ctx, 8, -11, 22, 22, 6); ctx.fill();
        ctx.strokeStyle = th.primary; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = th.accent;
        ctx.fillRect(14, -7, 4, 14);
      }
      ctx.restore();

      // Head & crest
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(1, -60, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = armorCol;
      ctx.beginPath(); ctx.arc(0, -61, 14.5, Math.PI * 0.92, Math.PI * 2.08); ctx.closePath(); ctx.fill();

      if (charId === 0) {
        ctx.fillStyle = th.accent;
        ctx.beginPath(); ctx.moveTo(4, -71); ctx.lineTo(12, -83); ctx.lineTo(11, -67); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-6, -71); ctx.lineTo(-14, -81); ctx.lineTo(-10, -66); ctx.closePath(); ctx.fill();
      } else if (charId === 1) {
        ctx.fillStyle = th.accent;
        ctx.beginPath(); ctx.moveTo(-2, -73); ctx.lineTo(-20, -82); ctx.lineTo(-11, -68); ctx.lineTo(-19, -70); ctx.lineTo(-5, -63); ctx.closePath(); ctx.fill();
      } else if (charId === 2) {
        ctx.fillStyle = th.accent;
        ctx.beginPath(); ctx.moveTo(-8, -71); ctx.lineTo(-5, -83); ctx.lineTo(0, -74); ctx.lineTo(5, -85); ctx.lineTo(10, -71); ctx.closePath(); ctx.fill();
      } else if (charId === 3) {
        ctx.fillStyle = th.accent;
        ctx.beginPath(); ctx.moveTo(-4, -72); ctx.lineTo(-14, -84); ctx.lineTo(-2, -75); ctx.lineTo(8, -84); ctx.lineTo(6, -70); ctx.closePath(); ctx.fill();
      } else if (charId === 4) {
        ctx.strokeStyle = th.accent; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -61, 15.5, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = th.accent;
        ctx.fillRect(-16, -65, 5, 11); ctx.fillRect(11, -65, 5, 11);
      } else {
        ctx.fillStyle = "#d6d3d1";
        ctx.fillRect(-11, -76, 22, 7);
      }

      // Visor
      ctx.fillStyle = "#0f172a";
      this.roundRect(ctx, -1, -64, 14, 7, 3); ctx.fill();
      ctx.fillStyle = whiteFlash ? "#fff" : th.accent;
      this.roundRect(ctx, 4, -62.5, 7.5, 4, 2); ctx.fill();
      ctx.restore();

      // Victory Emote floating glyph
      if (isWinner) {
        ctx.font = "900 18px system-ui, sans-serif";
        ctx.textAlign = "center";
        if (charId === 4) {
          ctx.fillStyle = "#4ade80"; ctx.fillText("♪", x - 20 + Math.sin(t * 7) * 6, drawY - 82 - Math.sin(t * 5) * 8);
          ctx.fillStyle = "#22d3ee"; ctx.fillText("♫", x + 20 + Math.cos(t * 6) * 6, drawY - 94 + Math.cos(t * 5) * 8);
        } else if (charId === 2) {
          ctx.fillStyle = "#e0f2fe"; ctx.fillText("❄", x + Math.sin(t * 4) * 24, drawY - 86 - (emoteT % 40) * 0.5);
        } else if (charId === 1) {
          ctx.fillStyle = "#7dd3fc"; ctx.fillText("⚡", x, drawY - 98 - Math.abs(Math.sin(t * 8)) * 10);
        } else if (charId === 0 || charId === 3) {
          ctx.fillStyle = "#ffd166"; ctx.fillText("🔥", x + Math.sin(t * 6) * 14, drawY - 94);
        } else {
          ctx.fillStyle = "#fde047"; ctx.fillText("💪", x, drawY - 96 - Math.abs(Math.sin(t * 6)) * 8);
        }
      }

      // Shield bubble (flat translucent on mobile/lowQuality)
      if (st === ST_SHIELD && shield > 0) {
        const sr = 24 + (shield / 100) * 26;
        ctx.fillStyle = `rgba(${hexToRgbStr(accentCol)},0.22)`;
        ctx.strokeStyle = accentCol;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, drawY - 36, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      if (st === ST_GUARD_BREAK) {
        ctx.fillStyle = "#fde047";
        for (let k = 0; k < 3; k++) {
          const ang = t * 7 + k * (Math.PI * 2 / 3);
          ctx.beginPath(); ctx.arc(x + Math.cos(ang) * 20, drawY - 82 + Math.sin(ang) * 6, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    drawLimb(ctx, x1, y1, x2, y2, color, width) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    drawHitboxArc(ctx, i32, f32, hb, fb) {
      if (i32[hb] === 0) return;
      const hx = f32[hb + 1], hy = f32[hb + 2], hw = f32[hb + 3], hh = f32[hb + 4];
      const kind = i32[hb + 5], age = f32[hb + 6], ch = i32[hb + 7] || 0;
      const face = i32[fb + 4] || 1;
      const th = CHAR_THEME[ch] || CHAR_THEME[0];
      const alpha = Math.max(0.12, 1 - age * 0.72);
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = kind === 2 ? 12 : 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (face > 0) ctx.arc(hx - hw * 0.35, hy, hw * 0.85, -1.05, 0.95);
      else ctx.arc(hx + hw * 0.35, hy, hw * 0.85, Math.PI - 0.95, Math.PI + 1.05);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    drawProjectile(ctx, kind, x, y, vx, vy, rad, t) {
      const col = kind === 1 || kind === 4 ? "#ff7a18"
        : kind === 2 ? "#22d3ee"
        : kind === 3 ? "#7dd3fc"
        : kind === 5 ? "#a855f7"
        : "#d97706";
      const core = kind === 5 ? "#4ade80" : "#ffffff";

      if (kind === 5) {
        ctx.strokeStyle = core; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, rad * 0.75, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, rad * 0.98, 0, Math.PI * 2); ctx.stroke();
      } else if (kind === 2) {
        const dir = vx >= 0 ? 1 : -1;
        ctx.fillStyle = col;
        ctx.fillRect(x - dir * 24, y - 7, dir * 48, 14);
        ctx.fillStyle = core;
        ctx.fillRect(x - dir * 18, y - 3, dir * 36, 6);
      } else {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, rad * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(x + Math.sin(t * 20) * 2, y, rad * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Batched particles: 1 save/restore outside loop (was 192 pairs/frame!)
    drawParticles(ctx, i32, f32, pCap) {
      ctx.save();
      for (let i = 0; i < pCap; i++) {
        const b = PART_BASE + i * PART_STRIDE;
        if (i32[b] === 0) continue;
        const kind = i32[b + 1];
        const x = f32[b + 2], y = f32[b + 3], sz = f32[b + 6], lf = Math.max(0, f32[b + 7]);
        ctx.globalAlpha = lf;
        if (kind === PK_RING) {
          ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 3 * lf;
          ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.stroke();
        } else if (kind === PK_FIRE) {
          ctx.fillStyle = lf > 0.5 ? "#fde047" : "#f97316";
          ctx.beginPath(); ctx.arc(x, y, sz * lf, 0, Math.PI * 2); ctx.fill();
        } else if (kind === PK_BOLT) {
          ctx.fillStyle = lf > 0.5 ? "#ffffff" : "#22d3ee";
          ctx.fillRect(x - sz * 0.5, y - sz * 0.5, sz, sz);
        } else if (kind === PK_ICE) {
          ctx.fillStyle = lf > 0.5 ? "#ffffff" : "#7dd3fc";
          ctx.fillRect(x - sz * 0.4, y - sz * 0.4, sz * 0.8, sz * 0.8);
        } else if (kind === PK_SONIC) {
          ctx.strokeStyle = lf > 0.5 ? "#4ade80" : "#a855f7"; ctx.lineWidth = 2.5 * lf;
          ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.stroke();
        } else if (kind === PK_STONE) {
          ctx.fillStyle = lf > 0.5 ? "#f59e0b" : "#78716c";
          ctx.fillRect(x - sz * 0.45, y - sz * 0.45, sz * 0.9, sz * 0.9);
        } else if (kind === PK_KO) {
          ctx.fillStyle = lf > 0.5 ? "#fef08a" : "#fb7185";
          ctx.beginPath(); ctx.arc(x, y, sz * (0.3 + lf * 0.9), 0, Math.PI * 2); ctx.fill();
        } else if (kind === PK_SHIELD) {
          ctx.fillStyle = "#bae6fd";
          ctx.beginPath(); ctx.arc(x, y, sz * 0.7, 0, Math.PI * 2); ctx.fill();
        } else if (kind === PK_SPARK) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(x, y, sz * 0.65, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = "rgba(226,232,240,0.72)";
          ctx.beginPath(); ctx.arc(x, y, sz * (0.5 + (1 - lf) * 0.5), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2-pass font draw (avoids reassigning ctx.font 40 times per frame!)
    drawPopups(ctx, i32, f32, ruleset) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(10,15,31,0.9)";

      ctx.font = "900 21px system-ui, sans-serif";
      for (let i = 0; i < POP_COUNT; i++) {
        const b = POP_BASE + i * POP_STRIDE;
        if (i32[b] === 0 || i32[b + 3] >= 20) continue;
        const x = f32[b + 1], y = f32[b + 2], val = i32[b + 3], tag = i32[b + 4];
        ctx.globalAlpha = Math.max(0, f32[b + 5]);
        const s = `+${val}`;
        ctx.strokeText(s, x, y);
        ctx.fillStyle = tag >= 10 ? FFA_COLORS[(tag - 10) % FFA_COLORS.length] : (tag === 1 ? "#ffd166" : "#7dd3fc");
        ctx.fillText(s, x, y);
      }

      ctx.font = "900 28px system-ui, sans-serif";
      for (let i = 0; i < POP_COUNT; i++) {
        const b = POP_BASE + i * POP_STRIDE;
        if (i32[b] === 0 || i32[b + 3] < 20) continue;
        const x = f32[b + 1], y = f32[b + 2], val = i32[b + 3], tag = i32[b + 4];
        ctx.globalAlpha = Math.max(0, f32[b + 5]);
        const s = `+${val}`;
        ctx.strokeText(s, x, y);
        ctx.fillStyle = tag >= 10 ? FFA_COLORS[(tag - 10) % FFA_COLORS.length] : (tag === 1 ? "#ffd166" : "#7dd3fc");
        ctx.fillText(s, x, y);
      }
      ctx.restore();
    }

    // Crisp screen-space overhead tags with anti-overlap nudge & local-player chevron!
    drawScreenTags(ctx, w, h, ac, ruleset) {
      const compact = ac >= 5 || this.isMobile;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = compact ? "800 10px system-ui, sans-serif" : "800 11px system-ui, sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(7, 11, 24, 0.9)";

      // Slight vertical nudge if two tags overlap horizontally & vertically
      const placed = [];
      for (let k = 0; k < MAX_FIGHTERS; k++) {
        const t = this._tagBuf[k];
        if (!t.active) continue;
        if (t.sx < -40 || t.sx > w + 40 || t.sy < 28 || t.sy > h + 20) continue;
        let ty = Math.max(58, Math.min(h - 14, t.sy));
        for (let p = 0; p < placed.length; p++) {
          const o = placed[p];
          if (Math.abs(t.sx - o.x) < 42 && Math.abs(ty - o.y) < 15) {
            ty = o.y - 16;
          }
        }
        placed.push({ x: t.sx, y: ty });

        const label = ac >= 5 ? `P${t.idx + 1} ${t.dmg}%` : (t.text.slice(0, 9));
        ctx.strokeText(label, t.sx, ty);
        ctx.fillStyle = t.color;
        ctx.fillText(label, t.sx, ty);

        // Mini stock pips under tag for 5-10P / FFA modes
        if (ac >= 5 || ruleset === RULESET_FFA) {
          for (let d = 0; d < 3; d++) {
            const dx = t.sx + (d - 1) * 7;
            ctx.fillStyle = d < t.stocks ? t.color : "rgba(255,255,255,0.22)";
            ctx.beginPath();
            ctx.arc(dx, ty + 3, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Bright downward pointer chevron above *your* controlled fighter
        if (t.isMe) {
          const cy = ty - (compact ? 14 : 16);
          ctx.fillStyle = "#ffe066";
          ctx.beginPath();
          ctx.moveTo(t.sx - 5, cy - 6);
          ctx.lineTo(t.sx + 5, cy - 6);
          ctx.lineTo(t.sx, cy + 1);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawOffscreenIndicators(ctx, i32, f32, w, h, scale, camX, camY, availCx, availCy, labels, ruleset) {
      for (let idx = 0; idx < MAX_FIGHTERS; idx++) {
        const b = F_BASE + idx * F_STRIDE;
        if (i32[b + 32] === 0 || i32[b + 8] <= 0 || i32[b + 5] === ST_RESPAWN) continue;
        const sx = (f32[b] - camX) * scale + availCx;
        const sy = (f32[b + 1] - 36 - camY) * scale + availCy;
        if (sx >= 18 && sx <= w - 18 && sy >= 56 && sy <= h - 18) continue;
        const ix = Math.max(26, Math.min(w - 26, sx));
        const iy = Math.max(76, Math.min(h - 30, sy));
        const col = slotColor(ruleset, i32[b + 33], idx);
        ctx.fillStyle = `rgba(${hexToRgbStr(col)},0.88)`;
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ix, iy, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = "900 9px system-ui, sans-serif"; ctx.fillStyle = "#0b1021";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(`P${idx + 1}`, ix, iy);
      }
    }

    drawKOFlash(ctx, flash, side, kx, ky, who, i32, w, h, scale, camX, camY, availCx, availCy, ruleset) {
      const px = (kx - camX) * scale + availCx;
      const py = (ky - camY) * scale + availCy;
      const idx = Math.max(0, Math.min(MAX_FIGHTERS - 1, (who || 1) - 1));
      const colHex = slotColor(ruleset, i32[F_BASE + idx * F_STRIDE + 33], idx);
      const col = hexToRgbStr(colHex);

      ctx.save();
      ctx.fillStyle = `rgba(${col},${flash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
      const beamW = Math.max(60, flash * 220);
      const beam = ctx.createRadialGradient(px, py, 10, px, py, beamW * 1.4);
      beam.addColorStop(0, `rgba(255,255,255,${flash})`);
      beam.addColorStop(0.4, `rgba(${col},${flash * 0.85})`);
      beam.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = beam;
      if (side === 1 || side === 2) ctx.fillRect(0, py - beamW, w, beamW * 2);
      else ctx.fillRect(px - beamW, 0, beamW * 2, h);

      if (flash > 0.35) {
        ctx.font = `900 ${Math.round(Math.min(72, Math.max(36, w * 0.08)))}px system-ui, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.globalAlpha = Math.min(1, (flash - 0.3) * 1.8);
        ctx.lineWidth = 8; ctx.strokeStyle = "#0b1021";
        ctx.strokeText(side === 4 ? "VOID!" : "K.O.!", availCx, availCy - 20);
        ctx.fillStyle = "#ffe066";
        ctx.fillText(side === 4 ? "VOID!" : "K.O.!", availCx, availCy - 20);
      }
      ctx.restore();
    }

    drawCountdown(ctx, cd, availCx, availCy) {
      const label = cd > 90 ? "3" : cd > 45 ? "2" : "1";
      const pop = 1 + ((cd % 45) / 45) * 0.45;
      ctx.save();
      ctx.translate(availCx, availCy - 18); ctx.scale(pop, pop);
      ctx.font = `950 ${Math.round(Math.min(110, Math.max(54, this.w * 0.12)))}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 10; ctx.strokeStyle = "rgba(10,15,31,0.9)";
      ctx.strokeText(label, 0, 0);
      const cg = ctx.createLinearGradient(0, -40, 0, 40);
      cg.addColorStop(0, "#ffffff"); cg.addColorStop(1, "#ffd166");
      ctx.fillStyle = cg; ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath(); ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
    }
  }

  window.SkyforgeChars = CHAR_THEME;
  window.SkyforgeSkins = CHAR_SKINS;
  window.SkyforgeFFAColors = FFA_COLORS;
  window.SkyforgeRenderer = SkyforgeRenderer;
})();
