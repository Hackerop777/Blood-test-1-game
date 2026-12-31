// Procedural Canvas 2D renderer v2 — 2 Arenas (Duel & 4P Sky Citadel), 6 Characters, Unique Victory Emotes & 6 Super VFX
(function () {
  "use strict";

  const MAP_CITADEL = 1;

  const DUEL_PLATFORMS = [
    { l: 290, r: 490, y: 375, c: "#fdba74", g: "rgba(251,146,60,0.42)" },
    { l: 790, r: 990, y: 375, c: "#67e8f9", g: "rgba(34,211,238,0.42)" },
    { l: 530, r: 750, y: 262, c: "#fef08a", g: "rgba(253,224,71,0.42)" },
  ];

  const BIG_PLATFORMS = [
    { l: 140, r: 360, y: 395, c: "#fdba74", g: "rgba(251,146,60,0.38)" },
    { l: 1240, r: 1460, y: 395, c: "#67e8f9", g: "rgba(34,211,238,0.38)" },
    { l: 430, r: 650, y: 328, c: "#fda4af", g: "rgba(251,113,133,0.36)" },
    { l: 950, r: 1170, y: 328, c: "#93c5fd", g: "rgba(96,165,250,0.36)" },
    { l: 670, r: 930, y: 220, c: "#fef08a", g: "rgba(253,224,71,0.42)" },
  ];

  // v2 Flat buffer word offsets
  const F_BASE = 32;
  const F_STRIDE = 40;
  const HB_BASE = 192;
  const HB_STRIDE = 8;
  const PROJ_BASE = 224;
  const PROJ_STRIDE = 8;
  const AFT_BASE = 352;
  const AFT_STRIDE = 6;
  const PART_BASE = 496;
  const PART_STRIDE = 8;
  const POP_BASE = 1520;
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

  // Color palettes for all 6 playable characters
  const CHAR_THEME = [
    { name: "IGNIS", primary: "#ff6b2b", accent: "#ffd166", dark: "#7c2d12", cape0: "#dc2626", cape1: "#fb923c" },
    { name: "VOLT", primary: "#22d3ee", accent: "#bae6fd", dark: "#0e4d64", cape0: "#0284c7", cape1: "#67e8f9" },
    { name: "GLACIA", primary: "#7dd3fc", accent: "#e0f2fe", dark: "#1e3a8a", cape0: "#38bdf8", cape1: "#e0f2fe" },
    { name: "PYRELASH", primary: "#f43f5e", accent: "#fde047", dark: "#881337", cape0: "#be123c", cape1: "#fb923c" },
    { name: "BOOMBOX", primary: "#a855f7", accent: "#4ade80", dark: "#3b0764", cape0: "#7e22ce", cape1: "#22d3ee" },
    { name: "CRAGFIST", primary: "#d97706", accent: "#fef08a", dark: "#44403c", cape0: "#78350f", cape1: "#f59e0b" },
  ];

  const STARS = Array.from({ length: 84 }, (_, i) => {
    const f = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const f2 = Math.sin(i * 78.233 + 1.91) * 19283.321;
    return { x: f - Math.floor(f), y: (f2 - Math.floor(f2)) * 0.68, r: 0.7 + (i % 4) * 0.48, tw: i * 1.7 };
  });

  const MOTES = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 173) % 1000 / 1000,
    y: (i * 317) % 1000 / 1000,
    sp: 0.00018 + (i % 5) * 0.00005,
    r: 1.4 + (i % 3) * 0.9,
    warm: i % 2 === 0,
  }));

  class SkyforgeRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { alpha: false });
      this.w = 1280;
      this.h = 720;
      this.dpr = 1;
      this.reducedMotion = false;
      this.capes = Array.from({ length: 4 }, (_, idx) =>
        Array.from({ length: 6 }, () => ({ x: 440 + idx * 140, y: 460 }))
      );
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.w = Math.max(300, Math.round(rect.width || window.innerWidth));
      this.h = Math.max(240, Math.round(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
    }

    render(i32, f32, options) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const touchOn = Boolean(options && options.touchOn);
      const labels = (options && options.labels) || ["P1", "CPU", "P3", "P4"];
      const mode = i32[0];
      const winner = i32[1];
      const frame = i32[3];
      const mapId = i32[18];
      const isBig = mapId === MAP_CITADEL;
      const stageL = f32[20] || (isBig ? 80 : 240);
      const stageR = f32[21] || (isBig ? 1520 : 1040);
      const stageT = f32[22] || (isBig ? 520 : 500);
      const emoteT = i32[24] || 0;
      const t = frame / 60;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      const camX = f32[15] || (stageL + stageR) * 0.5;
      const camY = f32[16] || stageT - 105;
      const camZoom = f32[17] || 1.0;
      const shake = this.reducedMotion ? 0 : (f32[5] || 0);
      const sx = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;

      this.drawBackground(ctx, w, h, camX - (stageL + stageR) * 0.5, t, isBig);

      // Safe unobstructed play rectangle
      const isPortrait = h > w * 1.05;
      const isCompactLand = !isPortrait && h <= 520;
      let padTop = 82;
      let padBot = 56;
      let padSide = 20;
      if (isCompactLand) {
        padTop = 60;
        padBot = touchOn && mode === 1 ? 148 : 42;
        padSide = 14;
      } else if (isPortrait) {
        padTop = 84;
        padBot = touchOn && mode === 1 ? 214 : 44;
        padSide = 8;
      } else if (touchOn && mode === 1) {
        padTop = 88;
        padBot = 178;
        padSide = 18;
      }

      const availW = Math.max(180, w - padSide * 2);
      const availH = Math.max(140, h - padTop - padBot);
      const availCx = w * 0.5;
      const availCy = padTop + availH * 0.5;

      const safeL = stageL - (isBig ? 50 : 45);
      const safeR = stageR + (isBig ? 50 : 45);
      const safeT = isCompactLand ? (isBig ? 175 : 205) : (isBig ? 145 : 180);
      const safeB = isCompactLand ? stageT + 65 : stageT + 184;

      const maxFitScale = Math.min(availW / (safeR - safeL), availH / (safeB - safeT));
      const scale = Math.min(maxFitScale, maxFitScale * (0.94 + Math.min(camZoom, 1.06) * 0.06));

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

      this.drawStage(ctx, t, stageL, stageR, stageT, isBig);

      // Afterimages
      for (let i = 0; i < 24; i++) {
        const b = AFT_BASE + i * AFT_STRIDE;
        if (i32[b] !== 0) {
          this.drawAfterimage(ctx, i32[b + 1], f32[b + 2], f32[b + 3], f32[b + 4], i32[b + 5]);
        }
      }

      // Active fighters (0..3)
      for (let k = 0; k < 4; k++) {
        const fb = F_BASE + k * F_STRIDE;
        if (i32[fb + 32] === 0) continue;
        if (i32[fb + 8] <= 0) continue;
        const isWinner = mode === 3 && winner > 0 && i32[fb + 33] === (winner - 1);
        this.drawFighter(ctx, k, i32, f32, fb, t, labels[k] || `P${k + 1}`, isWinner, emoteT, stageT, stageL, stageR);
      }

      // Active hitbox swing arcs
      for (let k = 0; k < 4; k++) {
        this.drawHitboxArc(ctx, i32, f32, HB_BASE + k * HB_STRIDE, F_BASE + k * F_STRIDE);
      }

      // Projectiles (16)
      for (let i = 0; i < 16; i++) {
        const b = PROJ_BASE + i * PROJ_STRIDE;
        const kind = i32[b];
        if (kind !== 0) {
          this.drawProjectile(ctx, kind, f32[b + 2], f32[b + 3], f32[b + 4], f32[b + 5], f32[b + 6], t);
        }
      }

      this.drawParticles(ctx, i32, f32);
      this.drawPopups(ctx, i32, f32);

      ctx.restore();

      this.drawOffscreenIndicators(ctx, i32, f32, w, h, scale, effCamX, effCamY, availCx, availCy, labels);

      const koFlash = f32[6];
      if (koFlash > 0.01) {
        this.drawKOFlash(ctx, koFlash, i32[7], f32[8], f32[9], i32[10], i32, w, h, scale, effCamX, effCamY, availCx, availCy);
      }

      const cd = i32[14];
      if (mode === 1 && cd > 0) {
        this.drawCountdown(ctx, cd, availCx, availCy);
      }

      ctx.restore();
    }

    drawBackground(ctx, w, h, camOff, t, isBig) {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (isBig) {
        sky.addColorStop(0, "#050918");
        sky.addColorStop(0.38, "#102145");
        sky.addColorStop(0.72, "#241d4e");
        sky.addColorStop(1, "#3b1b3a");
      } else {
        sky.addColorStop(0, "#070c1b");
        sky.addColorStop(0.38, "#131d3d");
        sky.addColorStop(0.72, "#24244a");
        sky.addColorStop(1, "#331e3a");
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const sunX = w * 0.5 - camOff * 0.06;
      const sunY = h * 0.36;
      const sunR = Math.min(w, h) * (isBig ? 0.24 : 0.22);
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, sunR * 2.1);
      halo.addColorStop(0, "rgba(255, 198, 110, 0.30)");
      halo.addColorStop(0.45, "rgba(255, 107, 43, 0.14)");
      halo.addColorStop(0.75, "rgba(56, 189, 248, 0.07)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.42, 0, Math.PI * 2);
      const disc = ctx.createLinearGradient(sunX, sunY - sunR * 0.42, sunX, sunY + sunR * 0.42);
      disc.addColorStop(0, "rgba(255, 224, 150, 0.48)");
      disc.addColorStop(1, "rgba(255, 95, 65, 0.18)");
      ctx.fillStyle = disc;
      ctx.fill();

      ctx.fillStyle = "#dbeafe";
      for (let i = 0; i < STARS.length; i++) {
        const st = STARS[i];
        ctx.globalAlpha = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.tw));
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Drifting aurora
      ctx.save();
      ctx.globalAlpha = 0.13;
      const wave = (yBase, color, phase, amp) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) {
          ctx.lineTo(x, yBase + Math.sin(x * 0.004 + t * 0.5 + phase) * amp);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        const ag = ctx.createLinearGradient(0, yBase - amp, 0, yBase + 160);
        ag.addColorStop(0, color);
        ag.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ag;
        ctx.fill();
      };
      wave(h * 0.28, "#38bdf8", 0.0, 26);
      wave(h * 0.34, isBig ? "#a855f7" : "#fb7185", 2.1, 22);
      ctx.restore();

      const px = camOff * 0.12;
      const monoliths = [
        { x: 0.10, y: 0.52, bw: 44, bh: 150 },
        { x: 0.22, y: 0.44, bw: 26, bh: 92 },
        { x: 0.78, y: 0.45, bw: 30, bh: 108 },
        { x: 0.90, y: 0.55, bw: 48, bh: 160 },
      ];
      for (let i = 0; i < monoliths.length; i++) {
        const m = monoliths[i];
        const mx = m.x * w - px + Math.sin(t * 0.4 + i) * 3;
        const my = m.y * h + Math.cos(t * 0.55 + i * 1.4) * 6;
        ctx.fillStyle = "rgba(17, 25, 48, 0.72)";
        ctx.beginPath();
        ctx.moveTo(mx - m.bw * 0.5, my);
        ctx.lineTo(mx + m.bw * 0.5, my);
        ctx.lineTo(mx + m.bw * 0.32, my + m.bh * 0.7);
        ctx.lineTo(mx, my + m.bh);
        ctx.lineTo(mx - m.bw * 0.32, my + m.bh * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = i < 2 ? "rgba(255, 130, 56, 0.28)" : "rgba(56, 217, 255, 0.28)";
        ctx.fillRect(mx - 2, my + 18, 4, m.bh * 0.36);
      }

      for (let i = 0; i < MOTES.length; i++) {
        const mo = MOTES[i];
        const y = ((mo.y - t * mo.sp * 60) % 1 + 1) % 1;
        const x = mo.x + Math.sin(t * 0.7 + i) * 0.015;
        ctx.fillStyle = mo.warm ? "rgba(255, 160, 75, 0.40)" : "rgba(96, 224, 255, 0.36)";
        ctx.beginPath();
        ctx.arc(x * w, y * h, mo.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawStage(ctx, t, l, r, top, isBig) {
      const w = r - l;
      const cx = (l + r) * 0.5;
      const thick = isBig ? 56 : 46;

      // Circular smooth glow under floating island
      const underR = w * 0.52;
      const underCy = top + 125;
      const under = ctx.createRadialGradient(cx, top + 85, 30, cx, underCy, underR);
      under.addColorStop(0, isBig ? "rgba(168, 85, 247, 0.22)" : "rgba(255, 120, 45, 0.22)");
      under.addColorStop(0.55, "rgba(56, 189, 248, 0.09)");
      under.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = under;
      ctx.beginPath();
      ctx.arc(cx, underCy, underR, 0, Math.PI * 2);
      ctx.fill();

      // Underside jagged basalt hull
      ctx.beginPath();
      ctx.moveTo(l + 8, top + 20);
      ctx.lineTo(r - 8, top + 20);
      ctx.lineTo(r - 28, top + 72);
      ctx.lineTo(r - 120, top + 118);
      ctx.lineTo(cx + w * 0.2, top + 138);
      ctx.lineTo(cx + w * 0.08, top + 172);
      ctx.lineTo(cx, top + 152);
      ctx.lineTo(cx - w * 0.09, top + 176);
      ctx.lineTo(cx - w * 0.22, top + 130);
      ctx.lineTo(l + 116, top + 116);
      ctx.lineTo(l + 28, top + 68);
      ctx.closePath();

      const rock = ctx.createLinearGradient(0, top, 0, top + 180);
      rock.addColorStop(0, "#334155");
      rock.addColorStop(0.35, "#1e293b");
      rock.addColorStop(1, "#0f172a");
      ctx.fillStyle = rock;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.stroke();

      // Etched glowing rune veins
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 2.4);
      ctx.strokeStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.26, top + 60);
      ctx.lineTo(cx - w * 0.14, top + 96);
      ctx.lineTo(cx - w * 0.10, top + 142);
      ctx.stroke();
      ctx.strokeStyle = "#22d3ee";
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.26, top + 60);
      ctx.lineTo(cx + w * 0.14, top + 96);
      ctx.lineTo(cx + w * 0.10, top + 142);
      ctx.stroke();
      ctx.strokeStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(cx, top + 48);
      ctx.lineTo(cx, top + 128);
      ctx.stroke();
      ctx.restore();

      // Deck slab
      const slab = ctx.createLinearGradient(0, top, 0, top + thick);
      slab.addColorStop(0, "#64748b");
      slab.addColorStop(0.24, "#475569");
      slab.addColorStop(1, "#1e293b");
      ctx.fillStyle = slab;
      this.roundRect(ctx, l, top, w, thick, 10);
      ctx.fill();

      const rim = ctx.createLinearGradient(l, top, r, top);
      rim.addColorStop(0, "#fb923c");
      rim.addColorStop(0.25, "#fde68a");
      rim.addColorStop(0.5, "#e2e8f0");
      rim.addColorStop(0.75, "#7dd3fc");
      rim.addColorStop(1, "#22d3ee");
      ctx.fillStyle = rim;
      this.roundRect(ctx, l - 2, top - 2, w + 4, 9, 5);
      ctx.fill();

      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      for (let x = l + 60; x < r - 40; x += 80) {
        ctx.fillRect(x, top + 12, 3, thick - 24);
      }

      // Ledge glow beacons
      ctx.fillStyle = "rgba(255, 130, 56, 0.8)";
      ctx.beginPath();
      ctx.arc(l + 16, top + 26, 5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(56, 217, 255, 0.8)";
      ctx.beginPath();
      ctx.arc(r - 16, top + 26, 5 + Math.cos(t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Soft platforms
      const plats = isBig ? BIG_PLATFORMS : DUEL_PLATFORMS;
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        const pw = p.r - p.l;
        const pg = ctx.createLinearGradient(0, p.y, 0, p.y + 34);
        pg.addColorStop(0, p.g);
        pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg;
        ctx.fillRect(p.l + 8, p.y + 8, pw - 16, 28);
        ctx.fillStyle = "rgba(30, 41, 59, 0.90)";
        this.roundRect(ctx, p.l, p.y, pw, 14, 7);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.stroke();
        ctx.fillStyle = p.c;
        this.roundRect(ctx, p.l + 2, p.y - 1, pw - 4, 5, 3);
        ctx.fill();
      }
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
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha * 0.55);
      ctx.translate(x, y);
      ctx.scale(face || 1, 1);
      ctx.fillStyle = th.primary;
      this.roundRect(ctx, -16, -68, 32, 66, 12);
      ctx.fill();
      ctx.restore();
    }

    drawFighter(ctx, idx, i32, f32, b, t, tag, isWinner, emoteT, stageT, stageL, stageR) {
      const x = f32[b];
      const y = f32[b + 1];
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
      const team = i32[b + 33];
      const charId = i32[b + 34] || 0;
      const chill = i32[b + 37] || 0;
      const th = CHAR_THEME[charId] || CHAR_THEME[0];

      // Victory emote vertical bounce & extra flair!
      let emoteY = 0;
      let emoteRot = 0;
      if (isWinner) {
        const et = emoteT / 60;
        if (charId === 0) emoteY = -Math.abs(Math.sin(et * 8)) * 18;
        else if (charId === 1) emoteY = -Math.abs(Math.sin(et * 10)) * 22;
        else if (charId === 2) emoteRot = Math.sin(et * 9) * 0.25;
        else if (charId === 3) emoteY = -Math.abs(Math.sin(et * 7)) * 12;
        else if (charId === 4) { emoteY = -Math.abs(Math.sin(et * 12)) * 16; emoteRot = Math.sin(et * 6) * 0.18; }
        else { emoteY = -Math.abs(Math.sin(et * 6)) * 10; }
      }

      const drawY = y + emoteY;
      this.updateCape(idx, x, drawY, face, vx, vy, t);

      // Contact shadow
      if (x > stageL && x < stageR && y <= stageT + 2) {
        const dist = Math.max(0, stageT - drawY);
        ctx.fillStyle = `rgba(0,0,0,${Math.max(0, 0.42 - dist * 0.0014).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x, stageT + 2, Math.max(10, 26 - dist * 0.04), 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Billowing cape / scarf
      const pts = this.capes[idx];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - 3);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - (1 + i * 0.7));
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + (3 + i * 1.4));
      ctx.closePath();
      const cg = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
      cg.addColorStop(0, th.cape0);
      cg.addColorStop(1, th.cape1);
      ctx.fillStyle = cg;
      ctx.globalAlpha = inv > 0 && (Math.floor(t * 20) % 2 === 0) ? 0.45 : 0.92;
      ctx.fill();
      ctx.restore();

      // Super-ready aura
      if (sup >= 100 && st !== ST_RESPAWN) {
        ctx.save();
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 14);
        ctx.beginPath();
        ctx.ellipse(x, drawY - 36, 30 + Math.sin(t * 12) * 3, 44 + Math.cos(t * 10) * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Respawn halo
      if (st === ST_RESPAWN) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 240, 180, 0.25)";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, drawY + 4, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(x, drawY);
      if (inv > 0 && st !== ST_DODGE && (Math.floor(t * 22) % 2 === 0)) ctx.globalAlpha = 0.58;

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

      // Torso (Cragfist is bulkier!)
      const tw = charId === 5 ? 34 : 28;
      ctx.fillStyle = trimCol;
      this.roundRect(ctx, -tw * 0.5, -50, tw, 30, 8);
      ctx.fill();
      ctx.fillStyle = armorCol;
      this.roundRect(ctx, -tw * 0.5 + 2, -49, tw - 4, 22, 7);
      ctx.fill();
      ctx.fillStyle = whiteFlash ? "#ffffff" : th.accent;
      ctx.beginPath();
      ctx.arc(3, -38, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Weapon arm & unique signature weapon for all 6 characters!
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
      this.roundRect(ctx, -4, -4, 18, 9, 4);
      ctx.fill();

      if (charId === 0) {
        // Ignis: Solar Greatsword
        ctx.fillStyle = "#475569";
        ctx.fillRect(11, -7, 5, 14);
        const blade = ctx.createLinearGradient(16, 0, 52, 0);
        blade.addColorStop(0, "#fef08a"); blade.addColorStop(0.5, "#ff7a18"); blade.addColorStop(1, "#e11d48");
        ctx.fillStyle = whiteFlash ? "#fff" : blade;
        ctx.beginPath(); ctx.moveTo(16, -4.5); ctx.lineTo(48, -2.5); ctx.lineTo(54, 0); ctx.lineTo(48, 2.5); ctx.lineTo(16, 4.5); ctx.closePath(); ctx.fill();
      } else if (charId === 1) {
        // Volt: Thunder Spear
        ctx.fillStyle = "#334155";
        ctx.fillRect(-10, -2.5, 52, 5);
        const tip = ctx.createLinearGradient(36, 0, 62, 0);
        tip.addColorStop(0, "#e0f2fe"); tip.addColorStop(1, "#06b6d4");
        ctx.fillStyle = whiteFlash ? "#fff" : tip;
        ctx.beginPath(); ctx.moveTo(38, -6); ctx.lineTo(62, 0); ctx.lineTo(38, 6); ctx.lineTo(43, 0); ctx.closePath(); ctx.fill();
      } else if (charId === 2) {
        // Glacia: Crystalline Ice Sword
        ctx.fillStyle = "#1e3a8a";
        ctx.fillRect(10, -8, 6, 16);
        const iceB = ctx.createLinearGradient(16, 0, 54, 0);
        iceB.addColorStop(0, "#ffffff"); iceB.addColorStop(0.5, "#bae6fd"); iceB.addColorStop(1, "#0ea5e9");
        ctx.fillStyle = whiteFlash ? "#fff" : iceB;
        ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(46, -4); ctx.lineTo(56, 0); ctx.lineTo(46, 4); ctx.lineTo(16, 5); ctx.closePath(); ctx.fill();
      } else if (charId === 3) {
        // Pyrelash: Flaming Chains!
        const links = isWinner ? 6 : 5;
        for (let k = 0; k < links; k++) {
          const lx = 14 + k * 9.5;
          const ly = Math.sin(t * 16 + k * 1.1) * (st === ST_LIGHT || st === ST_HEAVY || isWinner ? 8 : 3);
          ctx.strokeStyle = k % 2 === 0 ? "#fde047" : "#f43f5e";
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(lx, ly, 5.5, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = "#ff7a18";
        ctx.beginPath(); ctx.arc(14 + links * 9.5, 0, 7, 0, Math.PI * 2); ctx.fill();
      } else if (charId === 4) {
        // Boombox: High-Sound Radio Box!
        const pulse = 1 + Math.abs(Math.sin(t * 12)) * 0.14;
        ctx.save();
        ctx.translate(22, 0);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = "#1e1b4b";
        this.roundRect(ctx, -15, -11, 30, 22, 4);
        ctx.fill();
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 2; ctx.stroke();
        // Dual woofers
        ctx.fillStyle = "#a855f7";
        ctx.beginPath(); ctx.arc(-6, 0, 5.5, 0, Math.PI * 2); ctx.arc(6, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#22d3ee";
        ctx.beginPath(); ctx.arc(-6, 0, 2.5, 0, Math.PI * 2); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Cragfist: Massive Stone Brawling Gloves!
        ctx.fillStyle = "#78716c";
        this.roundRect(ctx, 8, -11, 22, 22, 6);
        ctx.fill();
        ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(14, -7, 4, 14);
      }
      ctx.restore();

      // Head & distinctive character crest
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
        // Glacia ice crown
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath(); ctx.moveTo(-8, -71); ctx.lineTo(-5, -83); ctx.lineTo(0, -74); ctx.lineTo(5, -85); ctx.lineTo(10, -71); ctx.closePath(); ctx.fill();
      } else if (charId === 3) {
        // Pyrelash twin ember plumes
        ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.moveTo(-4, -72); ctx.lineTo(-14, -84); ctx.lineTo(-2, -75); ctx.lineTo(8, -84); ctx.lineTo(6, -70); ctx.closePath(); ctx.fill();
      } else if (charId === 4) {
        // Boombox DJ headphones
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -61, 15.5, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(-16, -65, 5, 11); ctx.fillRect(11, -65, 5, 11);
      } else {
        // Cragfist rocky brow horn
        ctx.fillStyle = "#d6d3d1";
        ctx.fillRect(-11, -76, 22, 7);
      }

      // Glowing visor eyes
      ctx.fillStyle = "#0f172a";
      this.roundRect(ctx, -1, -64, 14, 7, 3); ctx.fill();
      ctx.fillStyle = whiteFlash ? "#fff" : th.accent;
      this.roundRect(ctx, 4, -62.5, 7.5, 4, 2); ctx.fill();

      ctx.restore();

      // Victory Emote special floating VFX!
      if (isWinner) {
        ctx.save();
        ctx.font = "900 18px system-ui, sans-serif";
        ctx.textAlign = "center";
        if (charId === 4) {
          ctx.fillStyle = "#4ade80";
          ctx.fillText("♪", x - 22 + Math.sin(t * 7) * 6, drawY - 82 - (Math.sin(t * 5) * 8));
          ctx.fillStyle = "#22d3ee";
          ctx.fillText("♫", x + 22 + Math.cos(t * 6) * 6, drawY - 94 + (Math.cos(t * 5) * 8));
        } else if (charId === 2) {
          ctx.fillStyle = "#e0f2fe";
          ctx.fillText("❄", x + Math.sin(t * 4) * 26, drawY - 86 - (emoteT % 40) * 0.5);
        } else if (charId === 1) {
          ctx.fillStyle = "#7dd3fc";
          ctx.fillText("⚡", x, drawY - 98 - Math.abs(Math.sin(t * 8)) * 10);
        } else if (charId === 0 || charId === 3) {
          ctx.fillStyle = "#ffd166";
          ctx.fillText("🔥", x + Math.sin(t * 6) * 14, drawY - 94);
        } else {
          ctx.fillStyle = "#fde047";
          ctx.fillText("💪", x, drawY - 96 - Math.abs(Math.sin(t * 6)) * 8);
        }
        ctx.restore();
      }

      // Custom player name / team-colored overhead tag
      ctx.save();
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(7, 11, 24, 0.85)";
      const labelText = tag || th.name;
      ctx.strokeText(labelText, x, drawY - 92);
      ctx.fillStyle = team === 0 ? "#ffd166" : "#7dd3fc";
      ctx.fillText(labelText, x, drawY - 92);
      ctx.restore();

      // Active Shield Bubble
      if (st === ST_SHIELD && shield > 0) {
        const sr = 24 + (shield / 100) * 26;
        ctx.save();
        const sg = ctx.createRadialGradient(x, drawY - 36, sr * 0.2, x, drawY - 36, sr);
        sg.addColorStop(0, "rgba(255,255,255,0.06)");
        sg.addColorStop(0.75, team === 0 ? "rgba(255,160,75,0.26)" : "rgba(56,217,255,0.26)");
        sg.addColorStop(1, team === 0 ? "rgba(255,215,102,0.8)" : "rgba(186,230,253,0.85)");
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(x, drawY - 36, sr, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = team === 0 ? "#ffd166" : "#7dd3fc";
        ctx.stroke();
        ctx.restore();
      }

      // Guard-break stars
      if (st === ST_GUARD_BREAK) {
        ctx.save();
        ctx.fillStyle = "#fde047";
        for (let k = 0; k < 3; k++) {
          const ang = t * 7 + k * (Math.PI * 2 / 3);
          ctx.beginPath(); ctx.arc(x + Math.cos(ang) * 20, drawY - 82 + Math.sin(ang) * 6, 4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    drawLimb(ctx, x1, y1, x2, y2, color, width) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    drawHitboxArc(ctx, i32, f32, hb, fb) {
      if (i32[hb] === 0) return;
      const hx = f32[hb + 1], hy = f32[hb + 2], hw = f32[hb + 3];
      const kind = i32[hb + 5], age = f32[hb + 6], charId = i32[hb + 7] || 0;
      const face = i32[fb + 4] || 1;
      const th = CHAR_THEME[charId] || CHAR_THEME[0];

      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(face, 1);
      const alpha = Math.max(0.15, 1 - age * 0.72);
      ctx.globalAlpha = alpha;
      const outerR = hw * (kind === 2 ? 1.24 : 1.06);
      const span = kind === 2 ? Math.PI * 1.15 : Math.PI * 0.85;
      const start = -span * 0.55 + age * 0.35;

      ctx.beginPath(); ctx.arc(-hw * 0.25, 0, outerR, start, start + span);
      ctx.strokeStyle = th.accent; ctx.lineWidth = kind === 2 ? 13 : 8; ctx.lineCap = "round"; ctx.stroke();
      ctx.beginPath(); ctx.arc(-hw * 0.25, 0, outerR - 4, start + 0.08, start + span - 0.08);
      ctx.strokeStyle = th.primary; ctx.lineWidth = kind === 2 ? 22 : 13; ctx.globalAlpha = alpha * 0.45; ctx.stroke();
      ctx.restore();
    }

    drawProjectile(ctx, kind, x, y, vx, vy, rad, t) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(vy, vx));

      if (kind === 1 || kind === 4) {
        // Ignis Solar Meteor / Pyrelash Inferno Chain Wave
        const g = ctx.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad * 1.9);
        g.addColorStop(0, "rgba(255,252,200,0.98)");
        g.addColorStop(0.4, kind === 4 ? "rgba(244,63,94,0.88)" : "rgba(255,130,35,0.88)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, rad * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff7c2";
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 2) {
        // Volt Tempest Bolt
        ctx.strokeStyle = "#f0f9ff"; ctx.lineWidth = 6; ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-rad * 2.4, Math.sin(t * 50) * 5);
        ctx.lineTo(-rad * 1.1, -9); ctx.lineTo(-rad * 0.3, 8); ctx.lineTo(rad * 1.1, 0);
        ctx.stroke();
        ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 10; ctx.globalAlpha = 0.45; ctx.stroke();
      } else if (kind === 3) {
        // Glacia Glacier Shard
        const g = ctx.createLinearGradient(-rad * 1.5, 0, rad * 1.4, 0);
        g.addColorStop(0, "#0284c7"); g.addColorStop(0.6, "#bae6fd"); g.addColorStop(1, "#ffffff");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(rad * 1.4, 0); ctx.lineTo(-rad * 0.4, -rad * 0.6); ctx.lineTo(-rad * 1.6, 0); ctx.lineTo(-rad * 0.4, rad * 0.6); ctx.closePath(); ctx.fill();
      } else if (kind === 5) {
        // Boombox Sonic Bass Drop Ring!
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.9, -Math.PI * 0.65, Math.PI * 0.65); ctx.stroke();
        ctx.strokeStyle = "#a855f7"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(-10, 0, rad * 0.6, -Math.PI * 0.6, Math.PI * 0.6); ctx.stroke();
        ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(-20, 0, rad * 0.35, -Math.PI * 0.55, Math.PI * 0.55); ctx.stroke();
      } else {
        // Cragfist Rolling Magma Boulder
        ctx.rotate(t * 14);
        ctx.fillStyle = "#57534e";
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.95, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath(); ctx.arc(-8, -6, 6, 0, Math.PI * 2); ctx.arc(9, 7, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    drawParticles(ctx, i32, f32) {
      for (let i = 0; i < 128; i++) {
        const b = PART_BASE + i * PART_STRIDE;
        if (i32[b] === 0) continue;
        const kind = i32[b + 1], x = f32[b + 2], y = f32[b + 3], sz = f32[b + 6], lf = Math.max(0, f32[b + 7]);
        ctx.save();
        ctx.globalAlpha = lf;
        if (kind === PK_RING) {
          ctx.strokeStyle = "#fff7ed"; ctx.lineWidth = 4 * lf;
          ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.stroke();
        } else if (kind === PK_FIRE) {
          ctx.fillStyle = lf > 0.5 ? "#fde047" : "#f97316";
          ctx.beginPath(); ctx.arc(x, y, sz * (0.4 + lf * 0.6), 0, Math.PI * 2); ctx.fill();
        } else if (kind === PK_BOLT) {
          ctx.fillStyle = lf > 0.5 ? "#f0f9ff" : "#22d3ee";
          ctx.beginPath(); ctx.arc(x, y, sz * (0.4 + lf * 0.6), 0, Math.PI * 2); ctx.fill();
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
          ctx.fillStyle = "rgba(226,232,240,0.75)";
          ctx.beginPath(); ctx.arc(x, y, sz * (0.5 + (1 - lf) * 0.5), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }

    drawPopups(ctx, i32, f32) {
      ctx.save();
      ctx.textAlign = "center";
      for (let i = 0; i < 24; i++) {
        const b = POP_BASE + i * POP_STRIDE;
        if (i32[b] === 0) continue;
        const x = f32[b + 1], y = f32[b + 2], val = i32[b + 3], team = i32[b + 4], lf = Math.max(0, f32[b + 5]);
        ctx.globalAlpha = lf;
        ctx.font = `900 ${val >= 20 ? 28 : 21}px system-ui, sans-serif`;
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,15,31,0.9)";
        ctx.strokeText(`+${val}`, x, y);
        ctx.fillStyle = team === 1 ? "#ffd166" : "#7dd3fc";
        ctx.fillText(`+${val}`, x, y);
      }
      ctx.restore();
    }

    drawOffscreenIndicators(ctx, i32, f32, w, h, scale, camX, camY, availCx, availCy, labels) {
      for (let idx = 0; idx < 4; idx++) {
        const b = F_BASE + idx * F_STRIDE;
        if (i32[b + 32] === 0 || i32[b + 8] <= 0 || i32[b + 5] === ST_RESPAWN) continue;
        const sx = (f32[b] - camX) * scale + availCx;
        const sy = (f32[b + 1] - 36 - camY) * scale + availCy;
        if (sx >= 18 && sx <= w - 18 && sy >= 56 && sy <= h - 18) continue;
        const ix = Math.max(30, Math.min(w - 30, sx));
        const iy = Math.max(82, Math.min(h - 34, sy));
        const team = i32[b + 33];
        ctx.save();
        ctx.fillStyle = team === 0 ? "rgba(255,107,43,0.9)" : "rgba(34,211,238,0.9)";
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ix, iy, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = "900 9px system-ui, sans-serif"; ctx.fillStyle = "#fff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText((labels[idx] || `P${idx + 1}`).slice(0, 4), ix, iy);
        ctx.restore();
      }
    }

    drawKOFlash(ctx, flash, side, kx, ky, who, i32, w, h, scale, camX, camY, availCx, availCy) {
      const px = (kx - camX) * scale + availCx;
      const py = (ky - camY) * scale + availCy;
      const idx = Math.max(0, Math.min(3, (who || 1) - 1));
      const team = i32[F_BASE + idx * F_STRIDE + 33];
      const col = team === 0 ? "255,107,43" : "34,211,238";

      ctx.save();
      ctx.fillStyle = `rgba(${col},${(flash * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      const beamW = Math.max(60, flash * 220);
      const beam = ctx.createRadialGradient(px, py, 10, px, py, beamW * 1.4);
      beam.addColorStop(0, `rgba(255,255,255,${flash.toFixed(3)})`);
      beam.addColorStop(0.4, `rgba(${col},${(flash * 0.85).toFixed(3)})`);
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
  window.SkyforgeRenderer = SkyforgeRenderer;
})();
