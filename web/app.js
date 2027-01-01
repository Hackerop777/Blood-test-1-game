// Skyforge Clash v3 — Thin JS Host
// Pure Blood Wasm v3 (1v1..5v5 Teams & 3-10P Solo FFA + Titan Colosseum + Binary Wire Codec)
// Single-PeerConnection WebRTC, 2-Snap Interpolation, Dirty-Checked HUD, Cached Touch Rects,
// Alt Skins for Duplicates, Fullscreen + Landscape Prompt, Ephemeral RAM-Only Names.
(function () {
  "use strict";

  const BTN_JUMP = 1, BTN_LIGHT = 2, BTN_HEAVY = 4, BTN_DEFEND = 8, BTN_SUPER = 16, BTN_DOWN = 32;
  const MODE_TITLE = 0, MODE_PLAY = 1, MODE_PAUSED = 2, MODE_OVER = 3;
  const MAP_DUEL = 0, MAP_CITADEL = 1, MAP_COLOSSEUM = 2;
  const RULESET_TEAM = 0, RULESET_FFA = 1;
  const MAX_FIGHTERS = 10;
  const PROJ_COUNT = 32;

  const F_BASE = 72, F_STRIDE = 44;
  const PROJ_BASE = 592, PROJ_STRIDE = 8;
  const DIFF_LABELS = ["EASY", "NORMAL", "HARD"];
  const CHAR_NAMES = ["IGNIS", "VOLT", "GLACIA", "PYRELASH", "BOOMBOX", "CRAGFIST"];
  const STEP_DT = 1 / 60;
  const INTERP_DELAY_MS = 55;
  const MAX_EXTRAP_MS = 50;

  // DOM refs
  const canvas = document.getElementById("game-canvas");
  const statusBanner = document.getElementById("status-banner");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayLobby = document.getElementById("overlay-lobby");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayOver = document.getElementById("overlay-over");
  const overCard = document.getElementById("over-card");
  const overPodium = document.getElementById("over-podium");

  const hudDiffEl = document.getElementById("hud-diff");
  const hudPingEl = document.getElementById("hud-ping");
  const hudTimerEl = document.getElementById("hud-timer");
  const overKickerEl = document.getElementById("over-kicker");
  const overTitleEl = document.getElementById("over-title");
  const overKosEl = document.getElementById("over-kos");
  const overTimeEl = document.getElementById("over-time");
  const pauseDiffGroup = document.getElementById("pause-diff-group");

  const teamSum0 = document.getElementById("team-sum-0");
  const teamSum1 = document.getElementById("team-sum-1");
  const teamStocks0 = document.getElementById("team-stocks-0");
  const teamStocks1 = document.getElementById("team-stocks-1");
  const teamAlive0 = document.getElementById("team-alive-0");
  const teamAlive1 = document.getElementById("team-alive-1");
  const ffaAlivePill = document.getElementById("ffa-alive-pill");
  const ffaAliveVal = document.getElementById("ffa-alive-val");

  const inputPlayerName = document.getElementById("input-player-name");
  const charCards = Array.from(document.querySelectorAll(".char-card"));
  const modeTabs = Array.from(document.querySelectorAll(".mode-tab"));
  const paneCpu = document.getElementById("pane-cpu");
  const paneOnline = document.getElementById("pane-online");
  const paneLocal = document.getElementById("pane-local");
  const teamSizeGroup = document.getElementById("team-size-group");
  const ffaSizeGroup = document.getElementById("ffa-size-group");
  const teamSizeBtns = Array.from(document.querySelectorAll("#team-size-group .pill-btn"));
  const ffaSizeBtns = Array.from(document.querySelectorAll("#ffa-size-group .pill-btn"));
  const onlinePresetBtns = Array.from(document.querySelectorAll("#room-size-group .pill-btn"));

  const btnPlay = document.getElementById("btn-play");
  const btnPlayLabel = document.getElementById("btn-play-label");
  const btnPlayLocal = document.getElementById("btn-play-local");
  const btnCreateRoom = document.getElementById("btn-create-room");
  const formJoinRoom = document.getElementById("form-join-room");
  const inputRoomCode = document.getElementById("input-room-code");
  const onlineInlineErr = document.getElementById("online-inline-err");

  const lobbyRoleBadge = document.getElementById("lobby-role-badge");
  const lobbyTitle = document.getElementById("lobby-title");
  const roomCodeBox = document.getElementById("room-code-box");
  const lobbyRoomCode = document.getElementById("lobby-room-code");
  const lobbyRoster = document.getElementById("lobby-roster");
  const lobbySpinner = document.getElementById("lobby-spinner");
  const lobbyStatusText = document.getElementById("lobby-status-text");
  const lobbyErr = document.getElementById("lobby-err");
  const btnCopyCode = document.getElementById("btn-copy-code");
  const btnCopyLink = document.getElementById("btn-copy-link");
  const btnHostStart = document.getElementById("btn-host-start");
  const btnCancelRoom = document.getElementById("btn-cancel-room");

  const btnPause = document.getElementById("btn-pause");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const btnResume = document.getElementById("btn-resume");
  const btnRestart = document.getElementById("btn-restart");
  const btnTitle = document.getElementById("btn-title");
  const btnRematch = document.getElementById("btn-rematch");
  const btnOverTitle = document.getElementById("btn-over-title");
  const btnMute = document.getElementById("btn-mute");
  const btnTouchToggle = document.getElementById("btn-touch-toggle");
  const diffButtons = Array.from(document.querySelectorAll(".diff-btn[data-diff]"));
  const kbdLegend = document.getElementById("kbd-legend");

  const overlayRotate = document.getElementById("overlay-rotate");
  const btnRotateGo = document.getElementById("btn-rotate-go");
  const btnRotateSkip = document.getElementById("btn-rotate-skip");
  const fsChip = document.getElementById("fs-chip");

  const touchControls = document.getElementById("touch-controls");
  const joyZone = document.getElementById("joystick-zone");
  const joyBase = document.getElementById("joystick-base");
  const joyKnob = document.getElementById("joystick-knob");
  const touchActionBtns = Array.from(document.querySelectorAll(".tbtn"));
  const tbtnSuper = document.getElementById("tbtn-super");
  const tbtnSuperRing = document.getElementById("tbtn-super-ring");
  const tbtnSuperPct = document.getElementById("tbtn-super-pct");

  const slotEls = [0, 1, 2, 3].map((k) => ({
    card: document.getElementById(`card-${k}`),
    name: document.getElementById(`name-${k}`),
    dmg: document.getElementById(`dmg-${k}`),
    sup: document.getElementById(`sup-${k}`),
    sh: document.getElementById(`sh-${k}`),
    pips: Array.from(document.querySelectorAll(`#stocks-${k} .stock-pip`)),
  }));

  const renderer = new window.SkyforgeRenderer(canvas);
  const audio = new window.SkyforgeAudio();

  const motionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  renderer.reducedMotion = motionMQ.matches;
  motionMQ.addEventListener?.("change", (ev) => { renderer.reducedMotion = ev.matches; });

  const coarseMQ = window.matchMedia("(pointer: coarse)");
  let touchEnabled = coarseMQ.matches || ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  function applyTouchUI() {
    document.body.classList.toggle("touch-on", touchEnabled);
    btnTouchToggle.setAttribute("aria-pressed", String(touchEnabled));
    renderer.setMobile(touchEnabled);
  }
  applyTouchUI();

  // Fullscreen & orientation state
  const fsSupported = Boolean(
    document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
  );
  let allowPortrait = false;
  let autoPausedForRotate = false;

  // Ephemeral in-memory state (zero localStorage / cookies / DB!)
  let myChar = 0;
  let offlineTeamCount = 2;
  let offlineFfaCount = 6;
  let onlinePreset = { ruleset: "team", maxPlayers: 2 };
  let difficulty = 1;
  let playKind = "cpu"; // "cpu" | "team_cpu" | "ffa_cpu" | "local" | "online"
  let selectedTab = "cpu";
  let lastMode = -1;
  let lastHudFrame = -1;
  let statusTimeout = null;
  let activeLabels = Array.from({ length: MAX_FIGHTERS }, () => "");
  let activeCount = 2;
  let activeRuleset = RULESET_TEAM;
  let slotSkins = new Uint8Array(MAX_FIGHTERS);

  // Cached dirty-check state for zero-thrash HUD updates
  const hudCache = {
    timer: "",
    superPct: -1,
    superReady: false,
    ts0: -1, ts1: -1, ta0: "", ta1: "",
    ffaAlive: "",
    slots: Array.from({ length: 4 }, () => ({
      show: null, name: "", dmg: -1, dmgCol: "", sup: -1, supReady: false, sh: -1, st: -1,
    })),
  };

  function myName() {
    return window.SkyforgeNet.sanitizeName(inputPlayerName.value, CHAR_NAMES[myChar]);
  }
  function mapForCount(count) {
    if (count <= 2) return MAP_DUEL;
    if (count <= 4) return MAP_CITADEL;
    return MAP_COLOSSEUM;
  }

  // Wasm state & DISJOINT snapshot packet buffer
  let wasm = null, statePtr = 0, stateSize = 0, pktPtr = 0, snapMaxBytes = 0, lastBuf = null;
  let i32 = null, f32 = null, u8 = null, pktView = null;

  // Guest 2-snapshot interpolation ring (smooth 60 FPS visuals from 20-30 Hz updates!)
  const interp = {
    hasPrev: false,
    hasCurr: false,
    prevMs: 0,
    currMs: 0,
    prevFX: new Float32Array(MAX_FIGHTERS),
    prevFY: new Float32Array(MAX_FIGHTERS),
    currFX: new Float32Array(MAX_FIGHTERS),
    currFY: new Float32Array(MAX_FIGHTERS),
    outF: Array.from({ length: MAX_FIGHTERS }, () => ({ x: 0, y: 0 })),
    prevPX: new Float32Array(PROJ_COUNT),
    prevPY: new Float32Array(PROJ_COUNT),
    currPX: new Float32Array(PROJ_COUNT),
    currPY: new Float32Array(PROJ_COUNT),
    prevPK: new Uint8Array(PROJ_COUNT),
    currPK: new Uint8Array(PROJ_COUNT),
    outP: Array.from({ length: PROJ_COUNT }, () => ({ x: 0, y: 0 })),
    prevCam: { x: 640, y: 400, zoom: 1 },
    currCam: { x: 640, y: 400, zoom: 1 },
    outCam: { x: 640, y: 400, zoom: 1 },
  };
  function resetInterp() { interp.hasPrev = false; interp.hasCurr = false; }
  function pushInterpSnapshot(nowMs) {
    if (interp.hasCurr) {
      interp.prevMs = interp.currMs;
      interp.prevFX.set(interp.currFX);
      interp.prevFY.set(interp.currFY);
      interp.prevPX.set(interp.currPX);
      interp.prevPY.set(interp.currPY);
      interp.prevPK.set(interp.currPK);
      interp.prevCam.x = interp.currCam.x;
      interp.prevCam.y = interp.currCam.y;
      interp.prevCam.zoom = interp.currCam.zoom;
      interp.hasPrev = true;
    }
    interp.currMs = nowMs;
    for (let k = 0; k < MAX_FIGHTERS; k++) {
      const fb = F_BASE + k * F_STRIDE;
      interp.currFX[k] = f32[fb];
      interp.currFY[k] = f32[fb + 1];
    }
    for (let i = 0; i < PROJ_COUNT; i++) {
      const pb = PROJ_BASE + i * PROJ_STRIDE;
      interp.currPK[i] = i32[pb];
      interp.currPX[i] = f32[pb + 2];
      interp.currPY[i] = f32[pb + 3];
    }
    interp.currCam.x = f32[15];
    interp.currCam.y = f32[16];
    interp.currCam.zoom = f32[17] || 1;
    interp.hasCurr = true;
  }
  function computeInterp(nowMs) {
    if (!interp.hasCurr) return null;
    if (!interp.hasPrev) {
      for (let k = 0; k < MAX_FIGHTERS; k++) { interp.outF[k].x = interp.currFX[k]; interp.outF[k].y = interp.currFY[k]; }
      for (let i = 0; i < PROJ_COUNT; i++) { interp.outP[i].x = interp.currPX[i]; interp.outP[i].y = interp.currPY[i]; }
      interp.outCam.x = interp.currCam.x; interp.outCam.y = interp.currCam.y; interp.outCam.zoom = interp.currCam.zoom;
      return interp;
    }
    const span = Math.max(16, interp.currMs - interp.prevMs);
    const renderT = nowMs - INTERP_DELAY_MS;
    const rawAlpha = (renderT - interp.prevMs) / span;
    const maxAlpha = 1 + (MAX_EXTRAP_MS / span);
    const a = Math.max(0, Math.min(maxAlpha, rawAlpha));
    for (let k = 0; k < MAX_FIGHTERS; k++) {
      const dx = interp.currFX[k] - interp.prevFX[k];
      const dy = interp.currFY[k] - interp.prevFY[k];
      // Snap instantly on respawns / large teleports instead of streaking across the map!
      if (Math.abs(dx) > 220 || Math.abs(dy) > 220) {
        interp.outF[k].x = interp.currFX[k]; interp.outF[k].y = interp.currFY[k];
      } else {
        interp.outF[k].x = interp.prevFX[k] + dx * a;
        interp.outF[k].y = interp.prevFY[k] + dy * a;
      }
    }
    for (let i = 0; i < PROJ_COUNT; i++) {
      if (interp.prevPK[i] !== interp.currPK[i] || Math.abs(interp.currPX[i] - interp.prevPX[i]) > 200) {
        interp.outP[i].x = interp.currPX[i]; interp.outP[i].y = interp.currPY[i];
      } else {
        interp.outP[i].x = interp.prevPX[i] + (interp.currPX[i] - interp.prevPX[i]) * a;
        interp.outP[i].y = interp.prevPY[i] + (interp.currPY[i] - interp.prevPY[i]) * a;
      }
    }
    interp.outCam.x = interp.prevCam.x + (interp.currCam.x - interp.prevCam.x) * a;
    interp.outCam.y = interp.prevCam.y + (interp.currCam.y - interp.prevCam.y) * a;
    interp.outCam.zoom = interp.prevCam.zoom + (interp.currCam.zoom - interp.prevCam.zoom) * a;
    return interp;
  }

  // Input state (reused static objects = 0 GC/frame)
  const keys = new Set();
  let activeTouchBtns = new Map();
  let touchMoveX = 0, touchMoveY = 0, joyTouchId = null;
  let mouseJoyActive = false, mouseBtnBit = 0;
  const _inP1 = { mx: 0, my: 0, btn: 0 };
  const _inP2 = { mx: 0, my: 0, btn: 0 };
  let _joyRect = null, _joyBaseRect = null;
  const _btnRects = touchActionBtns.map((btn) => ({ btn, bit: Number(btn.dataset.btn), rect: null }));

  function cacheTouchRects() {
    _joyRect = joyZone.getBoundingClientRect();
    _joyBaseRect = joyBase.getBoundingClientRect();
    for (let i = 0; i < _btnRects.length; i++) {
      _btnRects[i].rect = _btnRects[i].btn.getBoundingClientRect();
    }
  }

  function renderLobbyRoster(players, maxP, ruleset) {
    lobbyRoster.innerHTML = "";
    const isFfa = ruleset === "ffa";
    const ffaCols = window.SkyforgeFFAColors || [];
    for (let slot = 0; slot < maxP; slot++) {
      const p = players.find((x) => x.slot === slot);
      const team = isFfa ? slot : (slot % 2 === 0 ? 0 : 1);
      const div = document.createElement("div");
      div.className = `roster-slot ${isFfa ? "" : (team === 0 ? "t0" : "t1")}`;

      const dot = document.createElement("span");
      dot.className = "roster-dot";
      dot.style.background = isFfa ? (ffaCols[slot % ffaCols.length] || "#ffd166") : (team === 0 ? "#ff6b2b" : "#22d3ee");

      const info = document.createElement("div");
      info.className = "roster-info";
      const mainLine = document.createElement("div");
      mainLine.textContent = p ? p.name : `Open Slot P${slot + 1}`;
      const sub = document.createElement("small");
      const roleLbl = isFfa ? `FFA • P${slot + 1}` : (team === 0 ? "SOLAR" : "STORM");
      sub.textContent = p ? `${roleLbl} • ${CHAR_NAMES[p.charId] || "IGNIS"}` : `${roleLbl} • AI Bot if started`;
      info.appendChild(mainLine);
      info.appendChild(sub);

      div.appendChild(dot);
      div.appendChild(info);
      lobbyRoster.appendChild(div);
    }
  }

  function launchOnlineMatch() {
    if (!net.isHost()) return;
    if (touchEnabled) enterFullscreenAndLandscape();
    const isFfa = net.ruleset === "ffa";
    const players = net.getRoomPlayers({ name: myName(), charId: myChar });
    // In FFA: 1-2 humans + AI bots = 3+ is OK! Fill up to max(3, players.length) or room cap
    const count = isFfa ? Math.max(3, net.maxPlayers) : net.maxPlayers;
    const mapId = mapForCount(count);
    const rulesetNum = isFfa ? RULESET_FFA : RULESET_TEAM;
    const slots = [];
    for (let s = 0; s < count; s++) {
      const human = players.find((p) => p.slot === s);
      const team = isFfa ? s : (s % 2 === 0 ? 0 : 1);
      const fallbackChar = s % CHAR_NAMES.length;
      slots.push({
        slot: s,
        team,
        charId: human ? human.charId : fallbackChar,
        isAi: !human,
        name: human ? human.name : `BOT ${CHAR_NAMES[fallbackChar]}`,
        colorIdx: 0,
      });
    }
    window.SkyforgeNet.assignSkins(slots);
    playKind = "online";
    activeCount = count;
    activeRuleset = rulesetNum;
    activeLabels = Array.from({ length: MAX_FIGHTERS }, (_, i) => (slots[i] ? slots[i].name : ""));
    slotSkins = new Uint8Array(MAX_FIGHTERS);
    for (const s of slots) slotSkins[s.slot] = s.colorIdx;
    overlayLobby.hidden = true;
    startConfiguredMatch(MODE_PLAY, mapId, rulesetNum, slots);
    net.broadcastMatchStart({ mapId, ruleset: net.ruleset, activeCount, labels: activeLabels, slots });
    pushHostSnapshot(true, 0);
  }

  // ---- PeerJS v3 Single-PeerConnection Networking ----
  const net = new window.SkyforgeNet({
    onStatus(text, kind) {
      lobbyStatusText.textContent = text;
      lobbySpinner.hidden = kind === "connected";
    },
    onRoomReady(code, maxP, ruleset) {
      roomCodeBox.hidden = false;
      lobbyRoomCode.textContent = code;
      lobbyTitle.textContent = ruleset === "ffa" ? `SOLO FFA (${maxP}P)` : `${maxP / 2}v${maxP / 2} ROOM`;
      lobbyRoleBadge.textContent = `HOST • ${CHAR_NAMES[myChar]}`;
      // Allow starting FFA with 1-2 humans + AI bots (=3+) immediately!
      btnHostStart.hidden = false;
      lobbyErr.hidden = true;
      renderLobbyRoster(net.getRoomPlayers({ name: myName(), charId: myChar }), maxP, ruleset);
    },
    onRosterChange(count, maxP, ruleset) {
      renderLobbyRoster(net.getRoomPlayers({ name: myName(), charId: myChar }), maxP, ruleset);
      btnHostStart.hidden = !net.isHost();
      lobbyStatusText.textContent = count >= maxP ? "Room full! Starting…" : `Waiting for players (${count}/${maxP})…`;
    },
    onRoomFull() {
      if (net.isHost()) launchOnlineMatch();
    },
    onJoined(slot, team, maxP, ruleset, code) {
      lobbyRoleBadge.textContent = ruleset === "ffa" ? `P${slot + 1} • FFA` : `P${slot + 1} • ${team === 0 ? "SOLAR" : "STORM"}`;
      lobbyTitle.textContent = `ROOM ${code}`;
      btnHostStart.hidden = true;
    },
    onLobbyUpdate(msg) {
      renderLobbyRoster(msg.players || [], msg.maxPlayers || 2, msg.ruleset || "team");
    },
    onMatchStart(msg) {
      playKind = "online";
      activeCount = msg.activeCount || 2;
      activeRuleset = msg.ruleset === "ffa" ? RULESET_FFA : RULESET_TEAM;
      activeLabels = msg.labels || Array.from({ length: MAX_FIGHTERS }, (_, i) => `P${i + 1}`);
      overlayLobby.hidden = true;
      resetInterp();
      audio.stopVictory();
      updateLegend();
      syncViews();
      updateOverlays(MODE_PLAY);
      showToast(`Connected as ${activeLabels[net.mySlot] || "Player"}!`, 2000);
    },
    onBinarySnapshot(rawBytes) {
      if (!wasm || !pktView || !rawBytes || rawBytes.byteLength === 0) return;
      syncViews();
      if (rawBytes.byteLength > snapMaxBytes) return;
      pktView.set(rawBytes);
      const ok = wasm.sf_unpack_snap(statePtr, stateSize, pktPtr, rawBytes.byteLength);
      if (ok !== 1) return;
      syncViews();
      pushInterpSnapshot(performance.now());
      const mode = i32[0];
      if (mode !== lastMode) updateOverlays(mode);
      updateHUD(false);
    },
    onCriticalEvent(evBits, winChar) {
      audio.handleEvents(evBits, winChar || i32[23]);
    },
    onHostBg(isHidden) {
      if (isHidden) showToast("Host tabbed away — waiting for host to return…", 0, true);
      else hideStatus();
    },
    onGuestLeave(slot, name, reason) {
      if (wasm && i32) {
        syncViews();
        const fb = F_BASE + slot * F_STRIDE;
        wasm.sf_config_slot(statePtr, stateSize, slot, i32[fb + 32], i32[fb + 33], i32[fb + 34], 1);
        activeLabels[slot] = `BOT ${CHAR_NAMES[i32[fb + 34] || 0]}`;
        showToast(`${name} ${reason} — AI bot took over!`, 3000);
      }
    },
    onPing(ms) {
      hudPingEl.textContent = `${ms} ms`;
      hudPingEl.hidden = false;
      hudPingEl.style.color = ms < 70 ? "#4ade80" : ms < 140 ? "#fde047" : "#fb7185";
    },
    onRemotePause(p) { if (net.isHost()) togglePause(p, true); },
    onRemoteRematch() { if (net.isHost()) launchOnlineMatch(); },
    onDisconnect(reason) {
      hudPingEl.hidden = true;
      playKind = "cpu";
      startTitleDemo();
      showToast(reason || "Opponent disconnected.", 4000, true);
    },
    onError(msg) {
      if (!overlayLobby.hidden) {
        lobbyErr.textContent = msg;
        lobbyErr.hidden = false;
        lobbySpinner.hidden = true;
        lobbyStatusText.textContent = "Unable to connect.";
      } else {
        onlineInlineErr.textContent = msg;
        onlineInlineErr.hidden = false;
      }
    },
  });

  function syncViews() {
    if (!wasm) return;
    if (wasm.memory.buffer !== lastBuf) {
      lastBuf = wasm.memory.buffer;
      i32 = new Int32Array(lastBuf, statePtr, stateSize / 4);
      f32 = new Float32Array(lastBuf, statePtr, stateSize / 4);
      u8 = new Uint8Array(lastBuf, statePtr, stateSize);
      pktView = new Uint8Array(lastBuf, pktPtr, snapMaxBytes);
    }
  }

  function pushHostSnapshot(force, evBits) {
    if (!net.isHost() || net.guestCount() === 0 || !wasm) return;
    syncViews();
    const len = wasm.sf_pack_snap(statePtr, stateSize, pktPtr, snapMaxBytes) >>> 0;
    syncViews();
    net.queueSnapshot(pktView, len, evBits, i32[3], i32[23], force);
  }

  function showToast(msg, ms = 0, isErr = false) {
    if (statusTimeout) { clearTimeout(statusTimeout); statusTimeout = null; }
    statusBanner.textContent = msg;
    statusBanner.classList.toggle("error", isErr);
    statusBanner.classList.remove("hidden");
    if (ms > 0) statusTimeout = setTimeout(() => { statusBanner.classList.add("hidden"); statusTimeout = null; }, ms);
  }
  function hideStatus() {
    if (statusTimeout) clearTimeout(statusTimeout);
    statusBanner.classList.add("hidden");
  }

  function updatePlayButtonText() {
    if (selectedTab === "ffa_cpu") btnPlayLabel.textContent = `PLAY ${offlineFfaCount}P FFA`;
    else btnPlayLabel.textContent = `PLAY ${offlineTeamCount / 2}v${offlineTeamCount / 2}`;
  }

  function selectTab(tab) {
    selectedTab = tab;
    for (const b of modeTabs) {
      const a = b.dataset.playmode === tab;
      b.classList.toggle("active", a);
      b.setAttribute("aria-selected", String(a));
    }
    const isCpuLike = tab === "cpu" || tab === "ffa_cpu";
    paneCpu.hidden = !isCpuLike;
    teamSizeGroup.hidden = tab !== "cpu";
    ffaSizeGroup.hidden = tab !== "ffa_cpu";
    paneOnline.hidden = tab !== "online";
    paneLocal.hidden = tab !== "local";
    updatePlayButtonText();
    onlineInlineErr.hidden = true;
  }

  function syncDifficultyUI(d) {
    difficulty = Math.max(0, Math.min(2, d | 0));
    if (playKind === "cpu") hudDiffEl.textContent = `${offlineTeamCount / 2}v${offlineTeamCount / 2} • ${DIFF_LABELS[difficulty]}`;
    else if (playKind === "ffa_cpu") hudDiffEl.textContent = `${offlineFfaCount}P FFA`;
    else if (playKind === "local") hudDiffEl.textContent = "LOCAL 2P";
    else hudDiffEl.textContent = net.roomCode ? `ROOM ${net.roomCode}` : "ONLINE";
    for (const b of diffButtons) {
      const a = Number(b.dataset.diff) === difficulty;
      b.classList.toggle("active", a);
      b.setAttribute("aria-pressed", String(a));
    }
  }
  function setDifficulty(d) {
    syncDifficultyUI(d);
    if (wasm && !net.isGuest()) wasm.sf_set_difficulty(statePtr, stateSize, difficulty);
  }

  function updateLegend() {
    if (playKind === "local") {
      kbdLegend.innerHTML =
        '<span><strong class="tag-p1">P1</strong> <kbd>WASD</kbd> <kbd>J</kbd>/<kbd>K</kbd>/<kbd>L</kbd>/<kbd>U</kbd></span>' +
        '<span><strong class="tag-p2">P2</strong> <kbd>←↑↓→</kbd> <kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd>/<kbd>0</kbd></span>' +
        '<span><kbd>P</kbd> Pause</span>';
    } else {
      kbdLegend.innerHTML =
        '<span><kbd>A</kbd><kbd>D</kbd> Move</span><span><kbd>W</kbd>/<kbd>Space</kbd> Jump ×2</span>' +
        '<span><kbd>S</kbd> Drop/Fast</span><span><kbd>J</kbd>/<kbd>Z</kbd> Light</span>' +
        '<span><kbd>K</kbd>/<kbd>X</kbd> Heavy</span><span><kbd>L</kbd>/<kbd>C</kbd> Shield/Dodge</span>' +
        '<span><kbd>U</kbd>/<kbd>Shift</kbd> Super</span>';
    }
  }

  function clearInputs() {
    keys.clear();
    activeTouchBtns.clear();
    mouseBtnBit = 0;
    for (const b of touchActionBtns) b.classList.remove("pressed");
    resetJoystick();
  }

  function isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function isPortraitViewport() {
    return window.innerHeight > window.innerWidth && window.innerWidth <= 900;
  }

  function syncFullscreenUI() {
    const active = isFullscreen();
    if (btnFullscreen) {
      btnFullscreen.hidden = !fsSupported;
      btnFullscreen.setAttribute("aria-pressed", String(active));
      btnFullscreen.title = active ? "Exit Fullscreen" : "Enter Fullscreen";
    }
    document.body.classList.toggle("is-fs", active);
    document.body.classList.toggle("not-fs", !active);
    if (fsChip) {
      const showChip = touchEnabled && i32 && i32[0] === MODE_PLAY && fsSupported && !active && overlayRotate.hidden;
      fsChip.hidden = !showChip;
    }
  }

  async function enterFullscreenAndLandscape() {
    const el = document.documentElement;
    if (fsSupported && !isFullscreen()) {
      try {
        if (el.requestFullscreen) {
          try { await el.requestFullscreen({ navigationUI: "hide" }); }
          catch (_) { await el.requestFullscreen(); }
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
      } catch (_) {}
    }
    try {
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape");
    } catch (_) {}
    renderer.resize(activeCount);
    cacheTouchRects();
    syncFullscreenUI();
    updateOrientationPrompt();
    setTimeout(() => { renderer.resize(activeCount); cacheTouchRects(); syncFullscreenUI(); updateOrientationPrompt(); }, 180);
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      try {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (_) {}
      try { screen.orientation?.unlock?.(); } catch (_) {}
      setTimeout(() => { renderer.resize(activeCount); cacheTouchRects(); syncFullscreenUI(); }, 120);
    } else {
      enterFullscreenAndLandscape();
    }
  }

  function updateOrientationPrompt() {
    const inActiveMatch = Boolean(i32 && (i32[0] === MODE_PLAY || autoPausedForRotate));
    const portrait = isPortraitViewport();
    if (!portrait) allowPortrait = false;
    const shouldShow = inActiveMatch && touchEnabled && portrait && !allowPortrait;

    if (shouldShow) {
      if (overlayRotate.hidden) {
        clearInputs();
        overlayRotate.hidden = false;
        if (wasm && i32[0] === MODE_PLAY && playKind !== "online") {
          wasm.sf_set_paused(statePtr, stateSize, 1);
          autoPausedForRotate = true;
          syncViews();
        }
      }
      if (!overlayPause.hidden && autoPausedForRotate) overlayPause.hidden = true;
    } else if (!overlayRotate.hidden) {
      overlayRotate.hidden = true;
      if (autoPausedForRotate) {
        autoPausedForRotate = false;
        if (wasm && i32 && i32[0] === MODE_PAUSED) {
          wasm.sf_set_paused(statePtr, stateSize, 0);
          syncViews();
          updateOverlays(i32[0]);
        }
      }
      renderer.resize(activeCount);
      cacheTouchRects();
    }
    syncFullscreenUI();
  }

  function startConfiguredMatch(mode, mapId, ruleset, slots) {
    if (!wasm) return;
    audio.unlock();
    audio.stopVictory();
    autoPausedForRotate = false;
    resetInterp();
    clearInputs();
    const seed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
    window.SkyforgeNet.assignSkins(slots);
    wasm.sf_setup_match_v3(statePtr, stateSize, difficulty, mode === MODE_PLAY ? 1 : 0, mapId, ruleset, slots.length, seed);
    for (const s of slots) {
      wasm.sf_config_slot(statePtr, stateSize, s.slot, 1, s.team, s.charId, s.isAi ? 1 : 0);
      wasm.sf_set_skin(statePtr, stateSize, s.slot, s.colorIdx || 0);
    }
    syncViews();
    renderer.resize(slots.length);
    cacheTouchRects();
    updateLegend();
    syncDifficultyUI(i32[2]);
    updateOverlays(i32[0]);
    updateHUD(true);
  }

  function startTitleDemo() {
    net.close(true);
    hudPingEl.hidden = true;
    autoPausedForRotate = false;
    allowPortrait = false;
    overlayRotate.hidden = true;
    playKind = "cpu";
    activeCount = 2;
    activeRuleset = RULESET_TEAM;
    activeLabels = Array.from({ length: MAX_FIGHTERS }, () => "");
    startConfiguredMatch(MODE_TITLE, MAP_DUEL, RULESET_TEAM, [
      { slot: 0, team: 0, charId: myChar, isAi: true },
      { slot: 1, team: 1, charId: (myChar + 1) % 6, isAi: true },
    ]);
  }

  function startPlayFromTab() {
    if (touchEnabled) enterFullscreenAndLandscape();
    const isFfa = selectedTab === "ffa_cpu";
    const count = isFfa ? offlineFfaCount : offlineTeamCount;
    const ruleset = isFfa ? RULESET_FFA : RULESET_TEAM;
    playKind = isFfa ? "ffa_cpu" : "cpu";
    activeCount = count;
    activeRuleset = ruleset;
    const mapId = mapForCount(count);
    const my = myName();
    const slots = [{ slot: 0, team: 0, charId: myChar, isAi: false, name: my }];
    const pool = [0, 1, 2, 3, 4, 5];
    for (let s = 1; s < count; s++) {
      const ch = pool[(myChar + s) % pool.length];
      slots.push({ slot: s, team: isFfa ? s : (s % 2), charId: ch, isAi: true, name: `P${s + 1} ${CHAR_NAMES[ch]}` });
    }
    activeLabels = Array.from({ length: MAX_FIGHTERS }, (_, i) => (slots[i] ? slots[i].name : ""));
    startConfiguredMatch(MODE_PLAY, mapId, ruleset, slots);
  }

  function startLocal2P() {
    if (touchEnabled) enterFullscreenAndLandscape();
    playKind = "local";
    activeCount = 2;
    activeRuleset = RULESET_TEAM;
    const c2 = (myChar + 1) % 6;
    activeLabels = Array.from({ length: MAX_FIGHTERS }, (_, i) =>
      i === 0 ? `${myName()} (P1)` : (i === 1 ? `${CHAR_NAMES[c2]} (P2)` : "")
    );
    startConfiguredMatch(MODE_PLAY, MAP_DUEL, RULESET_TEAM, [
      { slot: 0, team: 0, charId: myChar, isAi: false },
      { slot: 1, team: 1, charId: c2, isAi: false },
    ]);
  }

  function togglePause(force, fromRemote = false) {
    if (!wasm) return;
    syncViews();
    const mode = i32[0];
    if (mode !== MODE_PLAY && mode !== MODE_PAUSED) return;
    const nextPause = typeof force === "boolean" ? force : mode === MODE_PLAY;
    if (net.isGuest() && !fromRemote) { net.sendPause(nextPause); return; }
    autoPausedForRotate = false;
    wasm.sf_set_paused(statePtr, stateSize, nextPause ? 1 : 0);
    if (nextPause) clearInputs();
    syncViews();
    updateOverlays(i32[0]);
    pushHostSnapshot(true, 0);
  }

  function updateOverlays(mode) {
    document.body.classList.toggle("mode-title", mode === MODE_TITLE);
    document.body.classList.toggle("mode-play", mode === MODE_PLAY);
    document.body.classList.toggle("mode-paused", mode === MODE_PAUSED);
    document.body.classList.toggle("mode-over", mode === MODE_OVER);

    if (i32) syncDifficultyUI(i32[2]);
    pauseDiffGroup.hidden = playKind !== "cpu" && playKind !== "ffa_cpu";
    btnRestart.hidden = net.isGuest();
    hudPingEl.hidden = !net.isGuest();

    overlayTitle.hidden = mode !== MODE_TITLE || !overlayLobby.hidden;
    overlayPause.hidden = mode !== MODE_PAUSED || autoPausedForRotate;
    overlayOver.hidden = mode !== MODE_OVER;
    updateOrientationPrompt();

    if (mode === MODE_OVER && lastMode !== MODE_OVER) {
      const winner = i32[1];
      const ruleset = i32[25] || 0;
      const winChar = i32[23] || 0;
      const ac = i32[19] || 2;
      const mySlot = net.isGuest() ? net.mySlot : 0;
      const myTeam = playKind === "online" ? (net.myTeam + 1) : 1;

      if (ruleset === RULESET_FFA) {
        overCard.classList.toggle("p2-won", false);
        const wSlot = winner - 1;
        overKickerEl.textContent = (wSlot === mySlot ? "VICTORY • " : "MATCH OVER • ") + CHAR_NAMES[winChar];
        overTitleEl.textContent = winner === 0 ? "DRAW!" : `${activeLabels[wSlot] || `P${winner}`} WINS!`;
        overKosEl.textContent = String(winner > 0 ? i32[F_BASE + wSlot * F_STRIDE + 31] : 0);

        // Build top-3 FFA podium cleanly via DOM nodes
        const ranks = [];
        for (let k = 0; k < ac; k++) {
          const fb = F_BASE + k * F_STRIDE;
          ranks.push({ slot: k, place: i32[fb + 39] || ac, kos: i32[fb + 31] || 0, name: activeLabels[k] || `P${k + 1}` });
        }
        ranks.sort((a, b) => a.place - b.place || b.kos - a.kos);
        overPodium.innerHTML = "";
        const medals = ["1st", "2nd", "3rd"];
        for (let r = 0; r < Math.min(3, ranks.length); r++) {
          const chip = document.createElement("span");
          chip.className = `podium-chip p${r + 1}`;
          chip.textContent = `${medals[r]}: ${ranks[r].name} (${ranks[r].kos} KO)`;
          overPodium.appendChild(chip);
        }
        overPodium.hidden = false;
      } else {
        overPodium.hidden = true;
        overCard.classList.toggle("p2-won", winner === 2);
        if (playKind === "local") {
          overKickerEl.textContent = `${CHAR_NAMES[winChar]} EMOTE`;
          overTitleEl.textContent = winner === 1 ? "P1 WINS!" : (winner === 2 ? "P2 WINS!" : "DRAW!");
        } else {
          overKickerEl.textContent = (winner === myTeam ? "VICTORY • " : "DEFEAT • ") + CHAR_NAMES[winChar];
          overTitleEl.textContent = winner === 0
            ? "DRAW!"
            : (ac >= 4
              ? (winner === 1 ? "TEAM SOLAR WINS!" : "TEAM STORM WINS!")
              : `${activeLabels[winner - 1] || CHAR_NAMES[winChar]} WINS!`);
        }
        // Sum KOs across all members of the winning team!
        let sumKos = 0;
        const wt = winner - 1;
        if (wt >= 0) {
          for (let k = 0; k < ac; k++) {
            const fb = F_BASE + k * F_STRIDE;
            if (i32[fb + 33] === wt) sumKos += i32[fb + 31];
          }
        }
        overKosEl.textContent = String(sumKos);
      }
      overTimeEl.textContent = formatTime(i32[13]);

      // Guest fallback victory song in case reliable event message was delayed
      if (net.isGuest() && !audio.activeVictory) {
        audio.playVictory(winChar);
      }
    }
    lastMode = mode;
  }

  function formatTime(frames) {
    const secs = Math.max(0, Math.floor(frames / 60));
    return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  }
  function dmgColor(pct) {
    if (pct >= 140) return "#ff4d6d";
    if (pct >= 90) return "#fb923c";
    if (pct >= 45) return "#fde047";
    return "#f8fafc";
  }

  // Dirty-checked HUD updates (zero redundant DOM writes or layout-thrashing width transitions!)
  function updateHUD(force = false) {
    if (!i32 || !f32) return;
    const frame = i32[3];
    if (!force && frame === lastHudFrame) return;
    lastHudFrame = frame;

    const ac = i32[19] || 2;
    const ruleset = i32[25] || 0;
    const mySlot = net.isGuest() ? net.mySlot : 0;
    const bigTeam = ruleset === RULESET_TEAM && ac >= 5;
    const isFfa = ruleset === RULESET_FFA;

    // Classic 2P/4P cards (or personal card on left for 6-10P / FFA)
    for (let k = 0; k < 4; k++) {
      const el = slotEls[k];
      const c = hudCache.slots[k];
      const srcSlot = (k === 0 && (bigTeam || isFfa)) ? mySlot : k;
      const fb = F_BASE + srcSlot * F_STRIDE;
      const show = (k === 0)
        || (k === 1 && !bigTeam && !isFfa)
        || ((k === 2 || k === 3) && !bigTeam && !isFfa && ac >= 3 && i32[fb + 32] !== 0);
      if (force || c.show !== show) { el.card.hidden = !show; c.show = show; }
      if (!show) continue;

      const nm = activeLabels[srcSlot] || CHAR_NAMES[i32[fb + 34] || 0];
      if (force || c.name !== nm) { el.name.textContent = nm; c.name = nm; }
      const d = Math.round(f32[fb + 7]);
      if (force || c.dmg !== d) {
        el.dmg.textContent = `${d}%`;
        c.dmg = d;
        const dc = dmgColor(d);
        if (force || c.dmgCol !== dc) { el.dmg.style.color = dc; c.dmgCol = dc; }
      }
      if (el.sup) {
        const sp = Math.max(0, Math.min(100, f32[fb + 10])) / 100;
        const spQ = Math.round(sp * 100);
        if (force || c.sup !== spQ) {
          el.sup.style.transform = `scaleX(${sp.toFixed(2)})`;
          c.sup = spQ;
          const rdy = spQ >= 100;
          if (force || c.supReady !== rdy) { el.sup.parentElement.classList.toggle("ready", rdy); c.supReady = rdy; }
        }
      }
      if (el.sh) {
        const shQ = Math.round(Math.max(0, Math.min(100, f32[fb + 9])));
        if (force || c.sh !== shQ) { el.sh.style.transform = `scaleX(${(shQ / 100).toFixed(2)})`; c.sh = shQ; }
      }
      const st = i32[fb + 8];
      if (force || c.st !== st) {
        for (let p = 0; p < 3; p++) el.pips[p].classList.toggle("alive", p < st);
        c.st = st;
      }
    }

    // 6-10P Team Solar/Storm aggregate stock pills
    teamSum0.hidden = !bigTeam;
    teamSum1.hidden = !bigTeam;
    if (bigTeam) {
      let s0 = 0, s1 = 0, a0 = 0, a1 = 0, n0 = 0, n1 = 0;
      for (let k = 0; k < ac; k++) {
        const fb = F_BASE + k * F_STRIDE;
        const stk = i32[fb + 8];
        if (i32[fb + 33] === 0) { n0 += 1; s0 += stk; if (stk > 0) a0 += 1; }
        else { n1 += 1; s1 += stk; if (stk > 0) a1 += 1; }
      }
      const t0s = `${a0}/${n0}`, t1s = `${a1}/${n1}`;
      if (force || hudCache.ts0 !== s0) { teamStocks0.textContent = String(s0); hudCache.ts0 = s0; }
      if (force || hudCache.ts1 !== s1) { teamStocks1.textContent = String(s1); hudCache.ts1 = s1; }
      if (force || hudCache.ta0 !== t0s) { teamAlive0.textContent = t0s; hudCache.ta0 = t0s; }
      if (force || hudCache.ta1 !== t1s) { teamAlive1.textContent = t1s; hudCache.ta1 = t1s; }
    }

    // FFA ALIVE counter pill
    ffaAlivePill.hidden = !isFfa;
    if (isFfa) {
      const alStr = `${i32[26] || 0}/${ac}`;
      if (force || hudCache.ffaAlive !== alStr) { ffaAliveVal.textContent = alStr; hudCache.ffaAlive = alStr; }
    }

    // Super touch button (only updates DOM when integer % changes!)
    const mySupInt = Math.floor(Math.max(0, Math.min(100, f32[F_BASE + mySlot * F_STRIDE + 10])));
    if (force || hudCache.superPct !== mySupInt) {
      tbtnSuperRing.style.setProperty("--pct", `${mySupInt}%`);
      tbtnSuperPct.textContent = mySupInt >= 100 ? "MAX!" : `${mySupInt}%`;
      hudCache.superPct = mySupInt;
      const rdy = mySupInt >= 100;
      if (force || hudCache.superReady !== rdy) { tbtnSuper.classList.toggle("ready", rdy); hudCache.superReady = rdy; }
    }

    // Timer text (changes only 1x/sec!)
    const tStr = formatTime(i32[13]);
    if (force || hudCache.timer !== tStr) { hudTimerEl.textContent = tStr; hudCache.timer = tStr; }
  }

  // ---- Input & Multi-Touch (Cached Rects — Zero Layout Thrash!) ----
  const GAME_KEYS = new Set([
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space",
    "KeyA", "KeyD", "KeyW", "KeyS", "KeyJ", "KeyK", "KeyL", "KeyU", "KeyI",
    "KeyZ", "KeyX", "KeyC", "ShiftLeft", "ShiftRight",
    "Digit1", "Digit2", "Digit3", "Digit0", "Numpad1", "Numpad2", "Numpad3", "Numpad0",
  ]);
  const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

  window.addEventListener("keydown", (e) => {
    if (isTyping(e.target)) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    audio.unlock();
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!overlayLobby.hidden) { cancelLobby(); return; }
      togglePause(); return;
    }
    if (e.code === "KeyR" && !net.isGuest() && i32 && i32[0] !== MODE_TITLE) { handleRematch(); return; }
    keys.add(e.code);
  }, { passive: false });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => clearInputs());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInputs();
    if (net.isHost() && net.matchActive) net.broadcastHostBg(document.hidden);
  });

  function updateJoystickFromXY(clientX, clientY) {
    const rect = _joyBaseRect || joyBase.getBoundingClientRect();
    const maxR = Math.max(18, rect.width * 0.36);
    let dx = clientX - (rect.left + rect.width * 0.5);
    let dy = clientY - (rect.top + rect.height * 0.5);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    touchMoveX = Math.round((dx / maxR) * 100);
    touchMoveY = Math.round((dy / maxR) * 100);
  }
  function resetJoystick() {
    joyTouchId = null; mouseJoyActive = false;
    touchMoveX = 0; touchMoveY = 0;
    joyZone.classList.remove("active");
    joyKnob.style.transform = "translate(-50%, -50%)";
  }
  function syncTouchBtnClasses() {
    let mask = mouseBtnBit;
    for (const entry of activeTouchBtns.values()) mask |= entry.bit;
    for (let i = 0; i < _btnRects.length; i++) {
      _btnRects[i].btn.classList.toggle("pressed", (mask & _btnRects[i].bit) !== 0);
    }
  }
  function findActionBtnCached(x, y, prevEntry) {
    for (let i = 0; i < _btnRects.length; i++) {
      const br = _btnRects[i];
      if (!br.rect || br.rect.width === 0) continue;
      const cx = br.rect.left + br.rect.width * 0.5;
      const cy = br.rect.top + br.rect.height * 0.5;
      if (Math.hypot(x - cx, y - cy) <= br.rect.width * 0.54) return br;
    }
    if (prevEntry && prevEntry.rect) {
      const cx = prevEntry.rect.left + prevEntry.rect.width * 0.5;
      const cy = prevEntry.rect.top + prevEntry.rect.height * 0.5;
      if (Math.hypot(x - cx, y - cy) <= prevEntry.rect.width * 0.5 + 16) return prevEntry;
    }
    return null;
  }

  function syncTouches(ev, isStart) {
    if (isStart) cacheTouchRects();
    const touches = ev.touches;
    const jr = _joyRect || joyZone.getBoundingClientRect();
    let joyFound = false;
    const nextBtnMap = new Map();

    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      if (joyTouchId !== null && t.identifier === joyTouchId) {
        joyFound = true;
        updateJoystickFromXY(t.clientX, t.clientY);
        continue;
      }
      if (
        joyTouchId === null && isStart &&
        t.clientX >= jr.left - 18 && t.clientX <= jr.right + 18 &&
        t.clientY >= jr.top - 18 && t.clientY <= jr.bottom + 18
      ) {
        joyTouchId = t.identifier;
        joyFound = true;
        joyZone.classList.add("active");
        updateJoystickFromXY(t.clientX, t.clientY);
        continue;
      }
      const prev = activeTouchBtns.get(t.identifier) || null;
      const hit = findActionBtnCached(t.clientX, t.clientY, prev);
      if (hit) nextBtnMap.set(t.identifier, hit);
    }

    if (joyTouchId !== null && !joyFound) resetJoystick();
    activeTouchBtns = nextBtnMap;
    syncTouchBtnClasses();
  }

  const onTouchEvent = (e) => {
    e.preventDefault();
    const isStart = e.type === "touchstart";
    if (isStart) audio.unlock();
    syncTouches(e, isStart);
  };
  touchControls.addEventListener("touchstart", onTouchEvent, { passive: false });
  touchControls.addEventListener("touchmove", onTouchEvent, { passive: false });
  touchControls.addEventListener("touchend", onTouchEvent, { passive: false });
  touchControls.addEventListener("touchcancel", onTouchEvent, { passive: false });
  touchControls.addEventListener("contextmenu", (e) => e.preventDefault());

  // Mouse-only fallback when desktop user enables Touch Controls
  joyZone.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    e.preventDefault(); audio.unlock(); cacheTouchRects();
    mouseJoyActive = true; joyZone.classList.add("active");
    try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
    updateJoystickFromXY(e.clientX, e.clientY);
  });
  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !mouseJoyActive) return;
    e.preventDefault(); updateJoystickFromXY(e.clientX, e.clientY);
  });
  const endMouseJoy = (e) => { if (e.pointerType === "mouse" && mouseJoyActive) resetJoystick(); };
  joyZone.addEventListener("pointerup", endMouseJoy);
  joyZone.addEventListener("pointercancel", endMouseJoy);
  for (const btn of touchActionBtns) {
    const bit = Number(btn.dataset.btn);
    btn.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      e.preventDefault(); audio.unlock();
      mouseBtnBit |= bit; syncTouchBtnClasses();
    });
    const relMouse = (e) => {
      if (e.pointerType !== "mouse") return;
      mouseBtnBit &= ~bit; syncTouchBtnClasses();
    };
    btn.addEventListener("pointerup", relMouse);
    btn.addEventListener("pointercancel", relMouse);
    btn.addEventListener("pointerleave", relMouse);
  }

  function cancelLobby() {
    net.close(true);
    overlayLobby.hidden = true;
    btnHostStart.hidden = true;
    if (i32 && i32[0] === MODE_TITLE) overlayTitle.hidden = false;
  }

  function handleRematch() {
    audio.stopVictory();
    if (touchEnabled) enterFullscreenAndLandscape();
    if (playKind === "online" && net.isGuest()) {
      net.sendRematch();
      showToast("Rematch requested…", 1800);
      return;
    }
    if (playKind === "online" && net.isHost()) launchOnlineMatch();
    else if (playKind === "local") startLocal2P();
    else startPlayFromTab();
  }

  function copyText(str, btn, okLabel) {
    const done = () => { const prev = btn.textContent; btn.textContent = okLabel; setTimeout(() => { btn.textContent = prev; }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(str).then(done).catch(done);
    else {
      const ta = document.createElement("textarea"); ta.value = str; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (_) {} document.body.removeChild(ta); done();
    }
  }

  // ---- UI Wiring ----
  for (const card of charCards) {
    card.addEventListener("click", () => {
      audio.unlock();
      myChar = Number(card.dataset.char);
      for (const c of charCards) c.classList.toggle("active", c === card);
      if (i32 && i32[0] === MODE_TITLE) startTitleDemo();
    });
  }
  for (const tab of modeTabs) tab.addEventListener("click", () => { audio.unlock(); selectTab(tab.dataset.playmode); });
  for (const b of teamSizeBtns) {
    b.addEventListener("click", () => {
      offlineTeamCount = Number(b.dataset.count) || 2;
      for (const x of teamSizeBtns) x.classList.toggle("active", x === b);
      updatePlayButtonText();
    });
  }
  for (const b of ffaSizeBtns) {
    b.addEventListener("click", () => {
      offlineFfaCount = Number(b.dataset.count) || 6;
      for (const x of ffaSizeBtns) x.classList.toggle("active", x === b);
      updatePlayButtonText();
    });
  }
  for (const b of onlinePresetBtns) {
    b.addEventListener("click", () => {
      const [rs, cnt] = String(b.dataset.preset || "team:2").split(":");
      onlinePreset = { ruleset: rs === "ffa" ? "ffa" : "team", maxPlayers: Number(cnt) || 2 };
      for (const x of onlinePresetBtns) x.classList.toggle("active", x === b);
    });
  }

  btnPlay.addEventListener("click", startPlayFromTab);
  btnPlayLocal.addEventListener("click", startLocal2P);
  btnHostStart.addEventListener("click", launchOnlineMatch);
  btnCreateRoom.addEventListener("click", () => {
    audio.unlock();
    onlineInlineErr.hidden = true;
    overlayTitle.hidden = true; overlayLobby.hidden = false;
    roomCodeBox.hidden = true; lobbyErr.hidden = true; lobbySpinner.hidden = false; btnHostStart.hidden = true;
    lobbyRoleBadge.textContent = `HOST • ${CHAR_NAMES[myChar]}`;
    lobbyTitle.textContent = "CREATING ROOM…";
    net.createRoom(onlinePreset.maxPlayers, onlinePreset.ruleset, { name: myName(), charId: myChar });
  });
  formJoinRoom.addEventListener("submit", (e) => {
    e.preventDefault(); audio.unlock();
    const code = window.SkyforgeNet.sanitizeCode(inputRoomCode.value);
    inputRoomCode.value = code;
    if (code.length < 4) { onlineInlineErr.textContent = "Enter the 6-character room code."; onlineInlineErr.hidden = false; return; }
    overlayTitle.hidden = true; overlayLobby.hidden = false;
    roomCodeBox.hidden = true; lobbyErr.hidden = true; lobbySpinner.hidden = false; btnHostStart.hidden = true;
    lobbyRoleBadge.textContent = "JOINING…"; lobbyTitle.textContent = `ROOM ${code}`;
    net.joinRoom(code, { name: myName(), charId: myChar });
  });
  inputRoomCode.addEventListener("input", () => { inputRoomCode.value = window.SkyforgeNet.sanitizeCode(inputRoomCode.value); onlineInlineErr.hidden = true; });
  btnCopyCode.addEventListener("click", () => { if (net.roomCode) copyText(net.roomCode, btnCopyCode, "COPIED!"); });
  btnCopyLink.addEventListener("click", () => {
    if (!net.roomCode) return;
    const url = new URL(window.location.href); url.searchParams.set("room", net.roomCode);
    copyText(url.toString(), btnCopyLink, "LINK COPIED!");
  });
  btnCancelRoom.addEventListener("click", cancelLobby);

  btnRestart.addEventListener("click", handleRematch);
  btnRematch.addEventListener("click", handleRematch);
  btnResume.addEventListener("click", () => togglePause(false));
  btnPause.addEventListener("click", () => togglePause());
  btnTitle.addEventListener("click", startTitleDemo);
  btnOverTitle.addEventListener("click", startTitleDemo);

  btnMute.addEventListener("click", () => {
    audio.unlock();
    const next = !audio.muted;
    audio.setMuted(next);
    btnMute.setAttribute("aria-pressed", String(next));
  });
  btnFullscreen.addEventListener("click", () => { audio.unlock(); toggleFullscreen(); });
  fsChip.addEventListener("click", () => { audio.unlock(); enterFullscreenAndLandscape(); });
  btnRotateGo.addEventListener("click", async () => {
    audio.unlock();
    await enterFullscreenAndLandscape();
    if (isPortraitViewport()) showToast("Turn your phone sideways to play in landscape!", 2600);
  });
  btnRotateSkip.addEventListener("click", () => { allowPortrait = true; updateOrientationPrompt(); });
  btnTouchToggle.addEventListener("click", () => {
    touchEnabled = !touchEnabled;
    if (!touchEnabled) { activeTouchBtns.clear(); mouseBtnBit = 0; resetJoystick(); }
    applyTouchUI();
    cacheTouchRects();
    updateOrientationPrompt();
  });
  for (const b of diffButtons) b.addEventListener("click", () => { audio.unlock(); setDifficulty(Number(b.dataset.diff)); });

  const onViewportChange = () => {
    renderer.resize(activeCount);
    cacheTouchRects();
    updateOrientationPrompt();
  };
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("orientationchange", () => setTimeout(onViewportChange, 120));
  window.visualViewport?.addEventListener("resize", onViewportChange);
  screen.orientation?.addEventListener?.("change", () => setTimeout(onViewportChange, 60));
  document.addEventListener("fullscreenchange", onViewportChange);
  document.addEventListener("webkitfullscreenchange", onViewportChange);

  // ---- Input Samplers (reused static objects) ----
  function sampleSingle(includeArrows = true) {
    let mx = 0, my = 0, btn = mouseBtnBit;
    if (keys.has("KeyA") || (includeArrows && keys.has("ArrowLeft"))) mx -= 100;
    if (keys.has("KeyD") || (includeArrows && keys.has("ArrowRight"))) mx += 100;
    if (keys.has("KeyS") || (includeArrows && keys.has("ArrowDown"))) { my = 100; btn |= BTN_DOWN; }
    if (keys.has("KeyW") || keys.has("Space") || (includeArrows && keys.has("ArrowUp"))) btn |= BTN_JUMP;
    if (keys.has("KeyJ") || keys.has("KeyZ")) btn |= BTN_LIGHT;
    if (keys.has("KeyK") || keys.has("KeyX")) btn |= BTN_HEAVY;
    if (keys.has("KeyL") || keys.has("KeyC")) btn |= BTN_DEFEND;
    if (keys.has("KeyU") || keys.has("KeyI") || keys.has("ShiftLeft") || keys.has("ShiftRight")) btn |= BTN_SUPER;
    if (Math.abs(touchMoveX) > Math.abs(mx)) mx = touchMoveX;
    if (Math.abs(touchMoveY) > Math.abs(my)) my = touchMoveY;
    if (touchMoveY > 58) btn |= BTN_DOWN;
    for (const entry of activeTouchBtns.values()) btn |= entry.bit;
    _inP1.mx = mx < -100 ? -100 : (mx > 100 ? 100 : mx);
    _inP1.my = my < -100 ? -100 : (my > 100 ? 100 : my);
    _inP1.btn = btn >>> 0;
    return _inP1;
  }

  function sampleLocalP2() {
    let mx = 0, my = 0, btn = 0;
    if (keys.has("ArrowLeft")) mx -= 100;
    if (keys.has("ArrowRight")) mx += 100;
    if (keys.has("ArrowDown")) { my = 100; btn |= BTN_DOWN; }
    if (keys.has("ArrowUp")) btn |= BTN_JUMP;
    if (keys.has("Digit1") || keys.has("Numpad1")) btn |= BTN_LIGHT;
    if (keys.has("Digit2") || keys.has("Numpad2")) btn |= BTN_HEAVY;
    if (keys.has("Digit3") || keys.has("Numpad3")) btn |= BTN_DEFEND;
    if (keys.has("Digit0") || keys.has("Numpad0")) btn |= BTN_SUPER;
    _inP2.mx = mx; _inP2.my = my; _inP2.btn = btn >>> 0;
    return _inP2;
  }

  // ---- Main 60 Hz Fixed-Timestep Loop ----
  let prevTime = 0, acc = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    if (!wasm) return;
    const dt = prevTime ? Math.min(0.05, Math.max(0, (now - prevTime) / 1000)) : STEP_DT;
    prevTime = now;
    acc += dt;

    if (net.isGuest()) {
      const inp = sampleSingle(true);
      net.sendInput(inp.mx, inp.my, inp.btn);
      let steps = 0;
      while (acc >= STEP_DT && steps < 3) {
        wasm.sf_tick_vfx_only(statePtr, stateSize);
        syncViews();
        acc -= STEP_DT;
        steps++;
      }
      const itp = computeInterp(now);
      renderer.render(i32, f32, {
        touchOn: touchEnabled,
        labels: activeLabels,
        mySlot: net.mySlot,
        nowMs: now,
        interpFighters: itp ? itp.outF : null,
        interpProjs: itp ? itp.outP : null,
        interpCam: itp ? itp.outCam : null,
      });
      return;
    }

    let evAccum = 0, steps = 0;
    while (acc >= STEP_DT && steps < 4) {
      if (playKind === "local") {
        const p0 = sampleSingle(false), p1 = sampleLocalP2();
        wasm.sf_set_input(statePtr, stateSize, 0, p0.mx, p0.my, p0.btn);
        wasm.sf_set_input(statePtr, stateSize, 1, p1.mx, p1.my, p1.btn);
      } else if (playKind === "online" && net.isHost()) {
        const p0 = sampleSingle(true);
        wasm.sf_set_input(statePtr, stateSize, 0, p0.mx, p0.my, p0.btn);
        for (let s = 1; s < activeCount; s++) {
          const gi = net.getGuestInput(s);
          if (gi) wasm.sf_set_input(statePtr, stateSize, s, gi.mx, gi.my, gi.btn);
        }
      } else {
        const p0 = sampleSingle(true);
        wasm.sf_set_input(statePtr, stateSize, 0, p0.mx, p0.my, p0.btn);
      }
      wasm.sf_step_all(statePtr, stateSize);
      syncViews();
      const ev = i32[11] >>> 0;
      evAccum |= ev;
      if (net.isHost() && net.guestCount() > 0) {
        pushHostSnapshot(false, ev);
      }
      acc -= STEP_DT;
      steps++;
    }
    if (evAccum) audio.handleEvents(evAccum, i32[23]);
    const mode = i32[0];
    if (mode !== lastMode) updateOverlays(mode);
    updateHUD(false);
    renderer.render(i32, f32, {
      touchOn: touchEnabled,
      labels: activeLabels,
      mySlot: 0,
      nowMs: now,
    });
  }

  async function boot() {
    try {
      let instance;
      if (typeof WebAssembly.instantiateStreaming === "function") {
        try {
          const res = await WebAssembly.instantiateStreaming(fetch("skyforge.wasm", { cache: "no-store" }), {});
          instance = res.instance;
        } catch (_) {
          const resp = await fetch("skyforge.wasm", { cache: "no-store" });
          if (!resp.ok) throw new Error(`HTTP ${resp.status} loading skyforge.wasm`);
          const res = await WebAssembly.instantiate(await resp.arrayBuffer(), {});
          instance = res.instance;
        }
      } else {
        const resp = await fetch("skyforge.wasm", { cache: "no-store" });
        if (!resp.ok) throw new Error(`HTTP ${resp.status} loading skyforge.wasm`);
        const res = await WebAssembly.instantiate(await resp.arrayBuffer(), {});
        instance = res.instance;
      }

      wasm = instance.exports;
      if (typeof wasm.__wasm_call_ctors === "function") wasm.__wasm_call_ctors();
      stateSize = wasm.sf_state_size() >>> 0;
      snapMaxBytes = wasm.sf_snap_max_bytes() >>> 0;
      statePtr = wasm.blood_alloc(stateSize, 16) >>> 0;
      pktPtr = wasm.blood_alloc(snapMaxBytes, 16) >>> 0; // Disjoint buffer!
      if (!statePtr || !pktPtr) throw new Error("Wasm memory allocation failed");

      startTitleDemo();
      hideStatus();

      const params = new URLSearchParams(window.location.search);
      const roomParam = window.SkyforgeNet.sanitizeCode(params.get("room"));
      if (roomParam.length >= 4) {
        selectTab("online");
        inputRoomCode.value = roomParam;
      }
      requestAnimationFrame(tick);
    } catch (err) {
      console.error("Skyforge v3 boot failed:", err);
      showToast(`Failed to load engine: ${err.message}`, 0, true);
    }
  }

  boot();
})();
