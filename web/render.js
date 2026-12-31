// Procedural Canvas 2D renderer for Skyforge Clash (zero external image assets)
(function () {
  "use strict";

  const WORLD_W = 1280;
  const WORLD_H = 720;

  const MAIN_LEFT = 240;
  const MAIN_RIGHT = 1040;
  const MAIN_TOP = 500;
  const MAIN_THICK = 46;

  const PLATFORMS = [
    { l: 290, r: 490, y: 375 },
    { l: 790, r: 990, y: 375 },
    { l: 530, r: 750, y: 262 },
  ];

  const ST_IDLE = 0;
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
  const PK_DUST = 3;
  const PK_RING = 4;
  const PK_KO = 5;
  const PK_SHIELD = 6;

  // Atmospheric starfield & floating ruins generated once deterministically
  const STARS = Array.from({ length: 78 }, (_, i) => {
    const s = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const f = s - Math.floor(s);
    const s2 = Math.sin(i * 78.233 + 1.91) * 19283.321;
    const f2 = s2 - Math.floor(s2);
    return {
      x: f,
      y: f2 * 0.68,
      r: 0.7 + (i % 4) * 0.48,
      tw: i * 1.7,
    };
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
      this.capes = [
        Array.from({ length: 6 }, () => ({ x: 440, y: 460 })),
        Array.from({ length: 6 }, () => ({ x: 840, y: 460 })),
      ];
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
      const mode = i32[0];
      const frame = i32[3];
      const t = frame / 60;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Camera & shake
      const camX = f32[15] || 640;
      const camY = f32[16] || 405;
      const camZoom = f32[17] || 1.0;
      const shake = this.reducedMotion ? 0 : (f32[5] || 0);
      const sx = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() * 2 - 1) * shake : 0;

      // 1. Background sky & aurora (screen space)
      this.drawBackground(ctx, w, h, camX, t);

      // Compute safe screen rectangle unobstructed by HUD, keyboard bar, and touch controls
      const isPortrait = h > w * 1.05;
      const isCompactLand = !isPortrait && h <= 520;
      let padTop = 78;
      let padBot = 56;
      let padSide = 22;

      if (isCompactLand) {
        padTop = 58;
        padBot = touchOn && mode === 1 ? 148 : 42;
        padSide = 16;
      } else if (isPortrait) {
        padTop = 78;
        padBot = touchOn && mode === 1 ? 214 : 44;
        padSide = 10;
      } else if (touchOn && mode === 1) {
        padTop = 86;
        padBot = 178;
        padSide = 20;
      }

      const availW = Math.max(180, w - padSide * 2);
      const availH = Math.max(140, h - padTop - padBot);
      const availCx = w * 0.5;
      const availCy = padTop + availH * 0.5;

      // Logical stage bounds that must always remain fully visible on screen
      const safeL = 195;
      const safeR = 1085;
      const safeT = isCompactLand ? 205 : 180;
      const safeB = isCompactLand ? 580 : 684;
      const stageW = safeR - safeL;
      const stageH = safeB - safeT;

      const maxFitScale = Math.min(availW / stageW, availH / stageH);
      // Allow subtle dynamic zoom without ever cropping the stage edges
      const scale = Math.min(maxFitScale, maxFitScale * (0.94 + Math.min(camZoom, 1.06) * 0.06));

      const halfVisW = (availW * 0.5) / scale;
      const halfVisH = (availH * 0.5) / scale;
      const minCamX = safeR - halfVisW;
      const maxCamX = safeL + halfVisW;
      const effCamX = minCamX <= maxCamX
        ? Math.max(minCamX, Math.min(maxCamX, camX))
        : (safeL + safeR) * 0.5;

      const minCamY = safeB - halfVisH;
      const maxCamY = safeT + halfVisH;
      const effCamY = minCamY <= maxCamY
        ? Math.max(minCamY, Math.min(maxCamY, camY))
        : (safeT + safeB) * 0.5;

      ctx.save();
      ctx.translate(availCx + sx, availCy + sy);
      ctx.scale(scale, scale);
      ctx.translate(-effCamX, -effCamY);

      // 2. Stage & floating soft platforms
      this.drawStage(ctx, t);

      // 3. Afterimages
      for (let i = 0; i < 16; i++) {
        const b = 176 + i * 6;
        if (i32[b] !== 0) {
          this.drawAfterimage(ctx, i32[b + 1], f32[b + 2], f32[b + 3], f32[b + 4], i32[b + 5]);
        }
      }

      const labels = (options && options.labels) || (mode === 0 ? ["AI", "AI"] : ["P1", "CPU"]);

      // 4. Fighters
      this.drawFighter(ctx, 0, i32, f32, 32, t, labels[0]);
      this.drawFighter(ctx, 1, i32, f32, 64, t, labels[1]);

      // 5. Weapon swing arcs from active hitboxes
      this.drawHitboxArc(ctx, 0, i32, f32, 96, 32);
      this.drawHitboxArc(ctx, 1, i32, f32, 104, 64);

      // 6. Superpower projectiles
      for (let i = 0; i < 8; i++) {
        const b = 112 + i * 8;
        const kind = i32[b];
        if (kind !== 0) {
          this.drawProjectile(ctx, kind, f32[b + 2], f32[b + 3], f32[b + 4], f32[b + 5], f32[b + 6], t);
        }
      }

      // 7. Particles
      this.drawParticles(ctx, i32, f32);

      // 8. Floating damage popups
      this.drawPopups(ctx, i32, f32);

      ctx.restore();

      // 9. Off-screen fighter pointer badges (useful at high knockback)
      this.drawOffscreenIndicators(ctx, i32, f32, w, h, scale, effCamX, effCamY, availCx, availCy, labels);

      // 10. KO ring-out blast beam & flash
      const koFlash = f32[6];
      if (koFlash > 0.01) {
        this.drawKOFlash(ctx, koFlash, i32[7], f32[8], f32[9], i32[10], w, h, scale, effCamX, effCamY, availCx, availCy);
      }

      // 11. Countdown / FIGHT! banner
      const cd = i32[14];
      if (mode === 1 && cd > 0) {
        this.drawCountdown(ctx, cd, availCx, availCy);
      }

      ctx.restore();
    }

    drawBackground(ctx, w, h, camX, t) {
      // Rich twilight-indigo to ember horizon gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#070c1b");
      sky.addColorStop(0.38, "#131d3d");
      sky.addColorStop(0.72, "#24244a");
      sky.addColorStop(1, "#331e3a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle glowing eclipse sun behind Sunstone Spire
      const sunX = w * 0.5 - (camX - 640) * 0.08;
      const sunY = h * 0.36;
      const sunR = Math.min(w, h) * 0.22;
      const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, sunR * 2.1);
      halo.addColorStop(0, "rgba(255, 198, 110, 0.30)");
      halo.addColorStop(0.45, "rgba(255, 107, 43, 0.14)");
      halo.addColorStop(0.75, "rgba(56, 189, 248, 0.06)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Eclipse disc
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 0.42, 0, Math.PI * 2);
      const disc = ctx.createLinearGradient(sunX, sunY - sunR * 0.42, sunX, sunY + sunR * 0.42);
      disc.addColorStop(0, "rgba(255, 224, 150, 0.48)");
      disc.addColorStop(1, "rgba(255, 95, 65, 0.18)");
      ctx.fillStyle = disc;
      ctx.fill();

      // Twinkling stars
      ctx.fillStyle = "#dbeafe";
      for (let i = 0; i < STARS.length; i++) {
        const st = STARS[i];
        const a = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.tw));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Drifting aurora ribbon (teal & amber clash motif)
      ctx.save();
      ctx.globalAlpha = 0.13;
      const wave = (yBase, color, phase, amp) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) {
          const y = yBase + Math.sin(x * 0.004 + t * 0.5 + phase) * amp;
          ctx.lineTo(x, y);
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
      wave(h * 0.34, "#fb7185", 2.1, 22);
      ctx.restore();

      // Distant parallax floating monolith silhouettes
      const px = (camX - 640) * 0.14;
      const monoliths = [
        { x: 0.12, y: 0.52, bw: 44, bh: 150 },
        { x: 0.24, y: 0.44, bw: 26, bh: 92 },
        { x: 0.78, y: 0.45, bw: 30, bh: 108 },
        { x: 0.89, y: 0.55, bw: 48, bh: 160 },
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

        // Subtle glowing rune stripe
        ctx.fillStyle = i < 2 ? "rgba(255, 130, 56, 0.28)" : "rgba(56, 217, 255, 0.28)";
        ctx.fillRect(mx - 2, my + 18, 4, m.bh * 0.36);
      }

      // Soft horizon clouds
      const cloudG = ctx.createLinearGradient(0, h * 0.68, 0, h);
      cloudG.addColorStop(0, "rgba(22, 20, 44, 0)");
      cloudG.addColorStop(1, "rgba(18, 12, 32, 0.78)");
      ctx.fillStyle = cloudG;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      // Rising atmospheric embers & static motes
      for (let i = 0; i < MOTES.length; i++) {
        const mo = MOTES[i];
        const y = ((mo.y - t * mo.sp * 60) % 1 + 1) % 1;
        const x = mo.x + Math.sin(t * 0.7 + i) * 0.015;
        ctx.fillStyle = mo.warm ? "rgba(255, 160, 75, 0.42)" : "rgba(96, 224, 255, 0.38)";
        ctx.beginPath();
        ctx.arc(x * w, y * h, mo.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawStage(ctx, t) {
      const l = MAIN_LEFT;
      const r = MAIN_RIGHT;
      const top = MAIN_TOP;
      const w = r - l;
      const cx = (l + r) * 0.5;

      // Ground drop glow below floating island (rect covers full radial falloff)
      const underR = w * 0.56;
      const underCy = top + 125;
      const under = ctx.createRadialGradient(cx, top + 85, 30, cx, underCy, underR);
      under.addColorStop(0, "rgba(255, 120, 45, 0.22)");
      under.addColorStop(0.55, "rgba(56, 189, 248, 0.09)");
      under.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = under;
      ctx.beginPath();
      ctx.arc(cx, underCy, underR, 0, Math.PI * 2);
      ctx.fill();

      // Main underside jagged basalt rock
      ctx.beginPath();
      ctx.moveTo(l + 8, top + 20);
      ctx.lineTo(r - 8, top + 20);
      ctx.lineTo(r - 22, top + 64);
      ctx.lineTo(r - 96, top + 112);
      ctx.lineTo(cx + 150, top + 132);
      ctx.lineTo(cx + 68, top + 174);
      ctx.lineTo(cx - 4, top + 150);
      ctx.lineTo(cx - 88, top + 176);
      ctx.lineTo(cx - 178, top + 124);
      ctx.lineTo(l + 92, top + 108);
      ctx.lineTo(l + 24, top + 60);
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

      // Glowing forged rune veins etched inside rock
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 2.4);
      ctx.strokeStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(cx - 210, top + 58);
      ctx.lineTo(cx - 120, top + 92);
      ctx.lineTo(cx - 88, top + 140);
      ctx.stroke();

      ctx.strokeStyle = "#22d3ee";
      ctx.beginPath();
      ctx.moveTo(cx + 210, top + 58);
      ctx.lineTo(cx + 118, top + 90);
      ctx.lineTo(cx + 76, top + 142);
      ctx.stroke();

      ctx.strokeStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(cx, top + 46);
      ctx.lineTo(cx, top + 124);
      ctx.stroke();
      ctx.restore();

      // Top Sunstone deck slab
      const slab = ctx.createLinearGradient(0, top, 0, top + MAIN_THICK);
      slab.addColorStop(0, "#64748b");
      slab.addColorStop(0.22, "#475569");
      slab.addColorStop(1, "#1e293b");
      ctx.fillStyle = slab;
      this.roundRect(ctx, l, top, w, MAIN_THICK, 10);
      ctx.fill();

      // Burnished gold / bronze top walking rim for crystal-clear ground readability
      const rim = ctx.createLinearGradient(l, top, r, top);
      rim.addColorStop(0, "#fb923c");
      rim.addColorStop(0.22, "#fde68a");
      rim.addColorStop(0.5, "#e2e8f0");
      rim.addColorStop(0.78, "#7dd3fc");
      rim.addColorStop(1, "#22d3ee");
      ctx.fillStyle = rim;
      this.roundRect(ctx, l - 2, top - 2, w + 4, 9, 5);
      ctx.fill();

      // Subtle arena tile markings along the deck
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      for (let x = l + 60; x < r - 40; x += 80) {
        ctx.fillRect(x, top + 12, 3, 22);
      }

      // Ledge glow beacons (left ember, right storm)
      ctx.fillStyle = "rgba(255, 130, 56, 0.7)";
      ctx.beginPath();
      ctx.arc(l + 14, top + 24, 5 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(56, 217, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(r - 14, top + 24, 5 + Math.cos(t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Soft pass-through platforms
      for (let i = 0; i < PLATFORMS.length; i++) {
        const p = PLATFORMS[i];
        const pw = p.r - p.l;
        const glow = i === 0
          ? "rgba(251, 146, 60, 0.42)"
          : i === 1
            ? "rgba(34, 211, 238, 0.42)"
            : "rgba(253, 224, 71, 0.42)";
        const rimC = i === 0 ? "#fdba74" : i === 1 ? "#67e8f9" : "#fef08a";

        // Soft hover light beneath platform
        const pg = ctx.createLinearGradient(0, p.y, 0, p.y + 34);
        pg.addColorStop(0, glow);
        pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg;
        ctx.fillRect(p.l + 8, p.y + 8, pw - 16, 28);

        // Energy stone body
        ctx.fillStyle = "rgba(30, 41, 59, 0.90)";
        this.roundRect(ctx, p.l, p.y, pw, 14, 7);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.stroke();

        // Crisp luminous top edge
        ctx.fillStyle = rimC;
        this.roundRect(ctx, p.l + 2, p.y - 1, pw - 4, 5, 3);
        ctx.fill();
      }
    }

    updateCape(idx, x, y, facing, vx, vy, t) {
      const pts = this.capes[idx];
      const anchorX = x - facing * 10;
      const anchorY = y - 48;
      pts[0].x = anchorX;
      pts[0].y = anchorY;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const targetX = prev.x - facing * (6.5 + Math.abs(vx) * 0.45) - vx * 0.25;
        const targetY = prev.y + 5.2 + Math.sin(t * 9 + i * 0.9 + idx * 2) * (1.8 + Math.abs(vx) * 0.12) - vy * 0.15;
        cur.x += (targetX - cur.x) * 0.42;
        cur.y += (targetY - cur.y) * 0.42;
      }
    }

    drawAfterimage(ctx, owner, x, y, alpha, face) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha * 0.55);
      ctx.translate(x, y);
      ctx.scale(face || 1, 1);
      ctx.fillStyle = owner === 1 ? "#ff6b2b" : "#22d3ee";
      this.roundRect(ctx, -16, -68, 32, 66, 12);
      ctx.fill();
      ctx.restore();
    }

    drawFighter(ctx, idx, i32, f32, b, t, tag) {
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

      const isP1 = idx === 0;
      const primary = isP1 ? "#ff6b2b" : "#22d3ee";
      const accent = isP1 ? "#ffd166" : "#bae6fd";
      const dark = isP1 ? "#7c2d12" : "#0e4d64";

      this.updateCape(idx, x, y, face, vx, vy, t);

      // Ground contact shadow
      const shadowY = y <= MAIN_TOP + 2 ? MAIN_TOP : null;
      if (shadowY !== null && x > MAIN_LEFT && x < MAIN_RIGHT) {
        const dist = Math.max(0, shadowY - y);
        const sa = Math.max(0, 0.42 - dist * 0.0014);
        const sr = Math.max(10, 26 - dist * 0.04);
        ctx.fillStyle = `rgba(0, 0, 0, ${sa.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x, shadowY + 2, sr, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Billowing cape / scarf behind fighter
      const pts = this.capes[idx];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - 3);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - (1 + i * 0.7));
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + (3 + i * 1.4));
      ctx.closePath();
      const cg = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y);
      cg.addColorStop(0, isP1 ? "#dc2626" : "#0284c7");
      cg.addColorStop(1, isP1 ? "#fb923c" : "#67e8f9");
      ctx.fillStyle = cg;
      ctx.globalAlpha = inv > 0 && (Math.floor(t * 20) % 2 === 0) ? 0.45 : 0.92;
      ctx.fill();
      ctx.restore();

      // Super-ready aura flame/electric ring around fighter
      if (sup >= 100 && st !== ST_RESPAWN) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 14);
        ctx.beginPath();
        ctx.ellipse(x, y - 36, 30 + Math.sin(t * 12) * 3, 44 + Math.cos(t * 10) * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Respawn angelic halo ring
      if (st === ST_RESPAWN) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 240, 180, 0.25)";
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, y + 4, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(x, y);

      // Blink slightly during spawn invulnerability
      if (inv > 0 && st !== ST_DODGE && (Math.floor(t * 22) % 2 === 0)) {
        ctx.globalAlpha = 0.58;
      }

      // Lean slightly with velocity or hitstun
      let lean = vx * 0.028 * face;
      if (st === ST_HITSTUN) lean = -0.35;
      if (st === ST_GUARD_BREAK) lean = Math.sin(t * 18) * 0.14;
      ctx.scale(face * sqx, sqy);
      ctx.rotate(lean);

      const whiteFlash = hflash > 0 && (hflash % 2 === 1);
      const bodyCol = whiteFlash ? "#ffffff" : "#f8fafc";
      const armorCol = whiteFlash ? "#ffffff" : primary;
      const trimCol = whiteFlash ? "#ffffff" : dark;

      // Leg stride animation
      const runPhase = st === ST_RUN ? Math.sin(sf * 0.52) : 0;
      const legA = st === ST_AIR ? 0.35 : runPhase * 0.65;
      const legB = st === ST_AIR ? -0.42 : -runPhase * 0.65;

      // Back leg
      this.drawLimb(ctx, -4, -22, Math.sin(legB) * 14 - 4, -2, trimCol, 9);
      // Front leg
      this.drawLimb(ctx, 5, -22, Math.sin(legA) * 14 + 5, -2, armorCol, 9);

      // Torso armor
      ctx.fillStyle = trimCol;
      this.roundRect(ctx, -14, -50, 28, 30, 8);
      ctx.fill();
      ctx.fillStyle = armorCol;
      this.roundRect(ctx, -12, -49, 24, 22, 7);
      ctx.fill();

      // Chest core emblem
      ctx.fillStyle = whiteFlash ? "#ffffff" : accent;
      ctx.beginPath();
      ctx.arc(3, -38, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Weapon arm & signature weapon (Ignis greatsword / Volt storm lance)
      let armAngle = 0.2;
      if (st === ST_LIGHT) armAngle = sf < 4 ? -1.1 : 1.0;
      else if (st === ST_HEAVY) armAngle = sf < 9 ? -1.7 : 0.75;
      else if (st === ST_SUPER) armAngle = -0.2;
      else if (st === ST_SHIELD) armAngle = -0.5;
      else if (st === ST_RUN) armAngle = -runPhase * 0.45;

      ctx.save();
      ctx.translate(8, -42);
      ctx.rotate(armAngle);
      // Gauntlet
      ctx.fillStyle = bodyCol;
      this.roundRect(ctx, -4, -4, 18, 9, 4);
      ctx.fill();

      if (isP1) {
        // Ignis Solar Greatsword
        ctx.fillStyle = "#475569";
        ctx.fillRect(11, -7, 5, 14);
        const blade = ctx.createLinearGradient(16, 0, 52, 0);
        blade.addColorStop(0, "#fef08a");
        blade.addColorStop(0.5, "#ff7a18");
        blade.addColorStop(1, "#e11d48");
        ctx.fillStyle = whiteFlash ? "#ffffff" : blade;
        ctx.beginPath();
        ctx.moveTo(16, -4.5);
        ctx.lineTo(48, -2.5);
        ctx.lineTo(54, 0);
        ctx.lineTo(48, 2.5);
        ctx.lineTo(16, 4.5);
        ctx.closePath();
        ctx.fill();
      } else {
        // Volt Tempest Spear
        ctx.fillStyle = "#334155";
        ctx.fillRect(-10, -2.5, 52, 5);
        const tip = ctx.createLinearGradient(36, 0, 62, 0);
        tip.addColorStop(0, "#e0f2fe");
        tip.addColorStop(1, "#06b6d4");
        ctx.fillStyle = whiteFlash ? "#ffffff" : tip;
        ctx.beginPath();
        ctx.moveTo(38, -6);
        ctx.lineTo(62, 0);
        ctx.lineTo(38, 6);
        ctx.lineTo(43, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Head & distinctive helmet crest
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.arc(1, -60, 14, 0, Math.PI * 2);
      ctx.fill();

      // Helmet shell
      ctx.fillStyle = armorCol;
      ctx.beginPath();
      ctx.arc(0, -61, 14.5, Math.PI * 0.92, Math.PI * 2.08);
      ctx.closePath();
      ctx.fill();

      if (isP1) {
        // Horned solar crest
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(4, -71);
        ctx.lineTo(12, -83);
        ctx.lineTo(11, -67);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-6, -71);
        ctx.lineTo(-14, -81);
        ctx.lineTo(-10, -66);
        ctx.closePath();
        ctx.fill();
      } else {
        // Swept lightning visor fin
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(-2, -73);
        ctx.lineTo(-20, -82);
        ctx.lineTo(-11, -68);
        ctx.lineTo(-19, -70);
        ctx.lineTo(-5, -63);
        ctx.closePath();
        ctx.fill();
      }

      // Expressive glowing eye visor
      ctx.fillStyle = "#0f172a";
      this.roundRect(ctx, -1, -64, 14, 7, 3);
      ctx.fill();
      ctx.fillStyle = whiteFlash ? "#fff" : accent;
      this.roundRect(ctx, 4, -62.5, 7.5, 4, 2);
      ctx.fill();

      ctx.restore();

      // Overhead subtle player tag (P1 / AI / CPU / YOU / P2)
      ctx.save();
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isP1 ? "rgba(255, 209, 102, 0.92)" : "rgba(125, 211, 252, 0.92)";
      ctx.fillText(tag || (isP1 ? "P1" : "CPU"), x, y - 92);
      ctx.restore();

      // Active Shield Bubble
      if (st === ST_SHIELD && shield > 0) {
        const sr = 24 + (shield / 100) * 26;
        ctx.save();
        const sg = ctx.createRadialGradient(x, y - 36, sr * 0.2, x, y - 36, sr);
        sg.addColorStop(0, "rgba(255,255,255,0.06)");
        sg.addColorStop(0.75, isP1 ? "rgba(255, 160, 75, 0.26)" : "rgba(56, 217, 255, 0.26)");
        sg.addColorStop(1, isP1 ? "rgba(255, 215, 102, 0.8)" : "rgba(186, 230, 253, 0.85)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x, y - 36, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isP1 ? "#ffd166" : "#7dd3fc";
        ctx.stroke();
        ctx.restore();
      }

      // Guard-break dizzy stars
      if (st === ST_GUARD_BREAK) {
        ctx.save();
        ctx.fillStyle = "#fde047";
        for (let k = 0; k < 3; k++) {
          const ang = t * 7 + k * (Math.PI * 2 / 3);
          ctx.beginPath();
          ctx.arc(x + Math.cos(ang) * 20, y - 82 + Math.sin(ang) * 6, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawLimb(ctx, x1, y1, x2, y2, color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    drawHitboxArc(ctx, idx, i32, f32, hb, fb) {
      if (i32[hb] === 0) return;
      const hx = f32[hb + 1];
      const hy = f32[hb + 2];
      const hw = f32[hb + 3];
      const kind = i32[hb + 5];
      const age = f32[hb + 6];
      const face = i32[fb + 4] || 1;
      const isP1 = idx === 0;

      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(face, 1);
      const alpha = Math.max(0.15, 1 - age * 0.72);
      ctx.globalAlpha = alpha;

      const outerR = hw * (kind === 2 ? 1.24 : 1.06);
      const span = kind === 2 ? Math.PI * 1.15 : Math.PI * 0.85;
      const start = -span * 0.55 + age * 0.35;

      ctx.beginPath();
      ctx.arc(-hw * 0.25, 0, outerR, start, start + span);
      ctx.strokeStyle = isP1 ? "#fef08a" : "#e0f2fe";
      ctx.lineWidth = kind === 2 ? 13 : 8;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-hw * 0.25, 0, outerR - 4, start + 0.08, start + span - 0.08);
      ctx.strokeStyle = isP1 ? "#ff5d22" : "#06b6d4";
      ctx.lineWidth = kind === 2 ? 22 : 13;
      ctx.globalAlpha = alpha * 0.45;
      ctx.stroke();

      ctx.restore();
    }

    drawProjectile(ctx, kind, x, y, vx, vy, rad, t) {
      ctx.save();
      ctx.translate(x, y);
      const ang = Math.atan2(vy, vx);
      ctx.rotate(ang);

      if (kind === 1) {
        // Ignis Solar Meteor fireball
        const g = ctx.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad * 1.9);
        g.addColorStop(0, "rgba(255, 252, 200, 0.98)");
        g.addColorStop(0.38, "rgba(255, 130, 35, 0.88)");
        g.addColorStop(0.75, "rgba(225, 29, 72, 0.36)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Trailing comet tail
        ctx.fillStyle = "rgba(255, 107, 43, 0.55)";
        ctx.beginPath();
        ctx.moveTo(0, -rad * 0.72);
        ctx.lineTo(-rad * 2.6, Math.sin(t * 40) * 6);
        ctx.lineTo(0, rad * 0.72);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#fff7c2";
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Volt Tempest Bolt lightning lance
        const glow = ctx.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad * 1.8);
        glow.addColorStop(0, "rgba(224, 251, 255, 0.95)");
        glow.addColorStop(0.45, "rgba(34, 211, 238, 0.6)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(-rad * 0.4, 0, rad * 2.4, rad * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Jagged lightning bolt core
        ctx.strokeStyle = "#f0f9ff";
        ctx.lineWidth = 6;
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-rad * 2.4, Math.sin(t * 50) * 5);
        ctx.lineTo(-rad * 1.1, -9);
        ctx.lineTo(-rad * 0.3, 8);
        ctx.lineTo(rad * 1.1, 0);
        ctx.stroke();

        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 10;
        ctx.globalAlpha = 0.45;
        ctx.stroke();
      }

      ctx.restore();
    }

    drawParticles(ctx, i32, f32) {
      for (let i = 0; i < 96; i++) {
        const b = 272 + i * 8;
        if (i32[b] === 0) continue;
        const kind = i32[b + 1];
        const x = f32[b + 2];
        const y = f32[b + 3];
        const sz = f32[b + 6];
        const lf = Math.max(0, f32[b + 7]);

        ctx.save();
        ctx.globalAlpha = lf;
        if (kind === PK_RING) {
          ctx.strokeStyle = "#fff7ed";
          ctx.lineWidth = 4 * lf;
          ctx.beginPath();
          ctx.arc(x, y, sz, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === PK_FIRE) {
          ctx.fillStyle = lf > 0.5 ? "#fde047" : "#f97316";
          ctx.beginPath();
          ctx.arc(x, y, sz * (0.4 + lf * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === PK_BOLT) {
          ctx.fillStyle = lf > 0.5 ? "#f0f9ff" : "#22d3ee";
          ctx.beginPath();
          ctx.arc(x, y, sz * (0.4 + lf * 0.6), 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === PK_KO) {
          ctx.fillStyle = lf > 0.5 ? "#fef08a" : "#fb7185";
          ctx.beginPath();
          ctx.arc(x, y, sz * (0.3 + lf * 0.9), 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === PK_SHIELD) {
          ctx.fillStyle = "#bae6fd";
          ctx.beginPath();
          ctx.arc(x, y, sz * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === PK_SPARK) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(x, y, sz * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "rgba(226, 232, 240, 0.75)";
          ctx.beginPath();
          ctx.arc(x, y, sz * (0.5 + (1 - lf) * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawPopups(ctx, i32, f32) {
      ctx.save();
      ctx.textAlign = "center";
      for (let i = 0; i < 16; i++) {
        const b = 1040 + i * 6;
        if (i32[b] === 0) continue;
        const x = f32[b + 1];
        const y = f32[b + 2];
        const val = i32[b + 3];
        const owner = i32[b + 4];
        const lf = Math.max(0, f32[b + 5]);
        ctx.globalAlpha = lf;
        ctx.font = `900 ${val >= 20 ? 28 : 21}px system-ui, sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(10, 15, 31, 0.9)";
        const label = `+${val}`;
        ctx.strokeText(label, x, y);
        ctx.fillStyle = owner === 1 ? "#ffd166" : "#7dd3fc";
        ctx.fillText(label, x, y);
      }
      ctx.restore();
    }

    drawOffscreenIndicators(ctx, i32, f32, w, h, scale, camX, camY, availCx, availCy, labels) {
      for (let idx = 0; idx < 2; idx++) {
        const b = idx === 0 ? 32 : 64;
        if (i32[b + 5] === ST_RESPAWN) continue;
        const wx = f32[b];
        const wy = f32[b + 1] - 36;
        const sx = (wx - camX) * scale + availCx;
        const sy = (wy - camY) * scale + availCy;
        if (sx >= 18 && sx <= w - 18 && sy >= 56 && sy <= h - 18) continue;

        const ix = Math.max(30, Math.min(w - 30, sx));
        const iy = Math.max(76, Math.min(h - 34, sy));
        ctx.save();
        ctx.fillStyle = idx === 0 ? "rgba(255, 107, 43, 0.9)" : "rgba(34, 211, 238, 0.9)";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ix, iy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText((labels && labels[idx]) || (idx === 0 ? "P1" : "CPU"), ix, iy);
        ctx.restore();
      }
    }

    drawKOFlash(ctx, flash, side, kx, ky, who, w, h, scale, camX, camY, availCx, availCy) {
      const px = (kx - camX) * scale + availCx;
      const py = (ky - camY) * scale + availCy;
      const col = who === 1 ? "255, 107, 43" : "34, 211, 238";

      ctx.save();
      // Brief screen flash tint
      ctx.fillStyle = `rgba(${col}, ${(flash * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);

      // Explosive pillar beam from ring-out side
      const beamW = Math.max(60, flash * 220);
      const beam = ctx.createRadialGradient(px, py, 10, px, py, beamW * 1.4);
      beam.addColorStop(0, `rgba(255, 255, 255, ${flash.toFixed(3)})`);
      beam.addColorStop(0.4, `rgba(${col}, ${(flash * 0.85).toFixed(3)})`);
      beam.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = beam;
      if (side === 1 || side === 2) {
        ctx.fillRect(0, py - beamW, w, beamW * 2);
      } else {
        ctx.fillRect(px - beamW, 0, beamW * 2, h);
      }

      if (flash > 0.35) {
        ctx.font = `900 ${Math.round(Math.min(72, Math.max(36, w * 0.08)))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.globalAlpha = Math.min(1, (flash - 0.3) * 1.8);
        ctx.lineWidth = 8;
        ctx.strokeStyle = "#0b1021";
        ctx.strokeText("K.O.!", availCx, availCy - 20);
        ctx.fillStyle = "#ffe066";
        ctx.fillText("K.O.!", availCx, availCy - 20);
      }
      ctx.restore();
    }

    drawCountdown(ctx, cd, availCx, availCy) {
      const label = cd > 90 ? "3" : cd > 45 ? "2" : "1";
      const sub = cd % 45;
      const pop = 1 + (sub / 45) * 0.45;
      ctx.save();
      ctx.translate(availCx, availCy - 18);
      ctx.scale(pop, pop);
      ctx.font = `950 ${Math.round(Math.min(110, Math.max(54, this.w * 0.12)))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "rgba(10, 15, 31, 0.9)";
      ctx.strokeText(label, 0, 0);
      const cg = ctx.createLinearGradient(0, -40, 0, 40);
      cg.addColorStop(0, "#ffffff");
      cg.addColorStop(1, "#ffd166");
      ctx.fillStyle = cg;
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
  }

  window.SkyforgeRenderer = SkyforgeRenderer;
})();
