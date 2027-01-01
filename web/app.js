// Skyforge Clash v2 — Thin JS host (Blood Wasm 4P/6-Char + PeerJS Room Codes + Hybrid Meme Audio + Ephemeral Names)
(function () {
  "use strict";

  const BTN_JUMP = 1, BTN_LIGHT = 2, BTN_HEAVY = 4, BTN_DEFEND = 8, BTN_SUPER = 16, BTN_DOWN = 32;
  const MODE_TITLE = 0, MODE_PLAY = 1, MODE_PAUSED = 2, MODE_OVER = 3;
  const F_BASE = 32, F_STRIDE = 40;
  const DIFF_LABELS = ["EASY", "NORMAL", "HARD"];
  const CHAR_NAMES = ["IGNIS", "VOLT", "GLACIA", "PYRELASH", "BOOMBOX", "CRAGFIST"];
  const STEP_DT = 1 / 60;

  // DOM refs
  const canvas = document.getElementById("game-canvas");
  const statusBanner = document.getElementById("status-banner");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayLobby = document.getElementById("overlay-lobby");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayOver = document.getElementById("overlay-over");
  const overCard = document.getElementById("over-card");

  const hudDiffEl = document.getElementById("hud-diff");
  const hudPingEl = document.getElementById("hud-ping");
  const hudTimerEl = document.getElementById("hud-timer");
  const overKickerEl = document.getElementById("over-kicker");
  const overTitleEl = document.getElementById("over-title");
  const overKosEl = document.getElementById("over-kos");
  const overTimeEl = document.getElementById("over-time");
  const pauseDiffGroup = document.getElementById("pause-diff-group");

  const inputPlayerName = document.getElementById("input-player-name");
  const charCards = Array.from(document.querySelectorAll(".char-card"));
  const modeTabs = Array.from(document.querySelectorAll(".mode-tab"));
  const paneCpu = document.getElementById("pane-cpu");
  const paneOnline = document.getElementById("pane-online");
  const paneLocal = document.getElementById("pane-local");
  const btnPlay = document.getElementById("btn-play");
  const btnPlayLabel = document.getElementById("btn-play-label");
  const btnPlayLocal = document.getElementById("btn-play-local");
  const sizeBtns = Array.from(document.querySelectorAll("#room-size-group .diff-btn"));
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
  }
  applyTouchUI();

  // Fullscreen & orientation state
  const fsSupported = Boolean(
    document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
  );
  let allowPortrait = false;
  let autoPausedForRotate = false;

  // Ephemeral in-memory player state (NEVER saved to localStorage/cookies/DB!)
  let myChar = 0;
  let roomMaxPlayers = 2;
  let difficulty = 1;
  let playKind = "cpu"; // "cpu" | "team_cpu" | "local" | "online"
  let selectedTab = "cpu";
  let lastMode = -1;
  let lastHudFrame = -1;
  let statusTimeout = null;
  let activeLabels = ["AI", "AI", "", ""];
  let activeCount = 2;

  function myName() {
    return window.SkyforgeNet.sanitizeName(inputPlayerName.value, CHAR_NAMES[myChar]);
  }

  // Wasm state
  let wasm = null, statePtr = 0, stateSize = 0, lastBuf = null;
  let i32 = null, f32 = null, u8 = null;

  // Input state
  const keys = new Set();
  let activeTouchBtns = new Map(); // touch.identifier -> { bit, btn }
  let touchMoveX = 0, touchMoveY = 0, joyTouchId = null;
  let mouseJoyActive = false, mouseBtnBit = 0;

  function renderLobbyRoster(players, maxP) {
    lobbyRoster.innerHTML = "";
    for (let slot = 0; slot < maxP; slot++) {
      const p = players.find((x) => x.slot === slot);
      const team = slot % 2 === 0 ? 0 : 1;
      const div = document.createElement("div");
      div.className = `roster-slot t${team}`;
      const tLabel = team === 0 ? "SOLAR" : "STORM";
      if (p) {
        div.innerHTML = `${p.name}<small>${tLabel} • ${CHAR_NAMES[p.charId] || "IGNIS"}</small>`;
      } else {
        div.innerHTML = `Open Slot<small>${tLabel} • AI Bot if started</small>`;
      }
      lobbyRoster.appendChild(div);
    }
  }

  function launchOnlineMatch() {
    if (!net.isHost()) return;
    const is4p = net.maxPlayers === 4;
    const players = net.getRoomPlayers({ name: myName(), charId: myChar });
    const slots = [];
    for (let s = 0; s < (is4p ? 4 : 2); s++) {
      const human = players.find((p) => p.slot === s);
      const team = s % 2 === 0 ? 0 : 1;
      const fallbackChar = [0, 1, 2, 4][s];
      slots.push({
        slot: s,
        team,
        charId: human ? human.charId : fallbackChar,
        isAi: !human,
        name: human ? human.name : `BOT ${CHAR_NAMES[fallbackChar]}`,
      });
    }
    playKind = "online";
    activeCount = slots.length;
    activeLabels = slots.map((x) => x.name);
    overlayLobby.hidden = true;
    startConfiguredMatch(MODE_PLAY, is4p ? 1 : 0, slots);
    net.broadcastMatchStart({ mapId: is4p ? 1 : 0, activeCount, labels: activeLabels, slots });
    net.queueSnapshot(wasm.memory.buffer, statePtr, 0, i32[23], true);
  }

  // ---- PeerJS 4-Player Networking ----
  const net = new window.SkyforgeNet({
    onStatus(text, kind) {
      lobbyStatusText.textContent = text;
      lobbySpinner.hidden = kind === "connected";
    },
    onRoomReady(code, maxP) {
      roomCodeBox.hidden = false;
      lobbyRoomCode.textContent = code;
      lobbyTitle.textContent = maxP === 4 ? "2v2 CITADEL LOBBY" : "1v1 DUEL LOBBY";
      lobbyRoleBadge.textContent = `HOST • ${CHAR_NAMES[myChar]}`;
      btnHostStart.hidden = false;
      lobbyErr.hidden = true;
      renderLobbyRoster(net.getRoomPlayers({ name: myName(), charId: myChar }), maxP);
    },
    onRosterChange(count, maxP) {
      renderLobbyRoster(net.getRoomPlayers({ name: myName(), charId: myChar }), maxP);
      btnHostStart.hidden = !net.isHost() || count < 2;
      lobbyStatusText.textContent = count >= maxP ? "Room full! Starting…" : `Waiting for players (${count}/${maxP})…`;
    },
    onRoomFull() {
      if (net.isHost()) setTimeout(launchOnlineMatch, 350);
    },
    onJoined(slot, maxP, code) {
      lobbyRoleBadge.textContent = `P${slot + 1} • ${slot % 2 === 0 ? "SOLAR" : "STORM"}`;
      lobbyTitle.textContent = `ROOM ${code}`;
      btnHostStart.hidden = true;
    },
    onLobbyUpdate(msg) {
      renderLobbyRoster(msg.players || [], msg.maxPlayers || 2);
    },
    onMatchStart(msg) {
      playKind = "online";
      activeCount = msg.activeCount || 2;
      activeLabels = msg.labels || ["P1", "P2", "P3", "P4"];
      overlayLobby.hidden = true;
      audio.stopVictory();
      updateLegend();
      syncViews();
      updateOverlays(MODE_PLAY);
      showToast(`Connected as ${activeLabels[net.mySlot] || "Player"}!`, 2000);
    },
    onSnapshot(rawBuf, evBits, winChar) {
      if (!wasm || !u8) return;
      syncViews();
      const bytes = rawBuf instanceof ArrayBuffer
        ? new Uint8Array(rawBuf)
        : (ArrayBuffer.isView(rawBuf) ? new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength) : null);
      if (!bytes) return;
      u8.set(bytes.subarray(0, Math.min(bytes.byteLength, stateSize)), 0);
      if (evBits) audio.handleEvents(evBits, winChar || i32[23]);
      const mode = i32[0];
      if (mode !== lastMode) updateOverlays(mode);
      updateHUD(true);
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
    }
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

  function selectTab(tab) {
    selectedTab = tab;
    for (const b of modeTabs) {
      const a = b.dataset.playmode === tab;
      b.classList.toggle("active", a);
      b.setAttribute("aria-selected", String(a));
    }
    const isCpuLike = tab === "cpu" || tab === "team_cpu";
    paneCpu.hidden = !isCpuLike;
    paneOnline.hidden = tab !== "online";
    paneLocal.hidden = tab !== "local";
    btnPlayLabel.textContent = tab === "team_cpu" ? "PLAY 2v2 (BIG MAP)" : "PLAY 1v1";
    onlineInlineErr.hidden = true;
  }

  function syncDifficultyUI(d) {
    difficulty = Math.max(0, Math.min(2, d | 0));
    if (playKind === "cpu") hudDiffEl.textContent = DIFF_LABELS[difficulty];
    else if (playKind === "team_cpu") hudDiffEl.textContent = "2v2 CITADEL";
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
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock("landscape");
      }
    } catch (_) {}
    renderer.resize();
    syncFullscreenUI();
    updateOrientationPrompt();
    setTimeout(() => { renderer.resize(); syncFullscreenUI(); updateOrientationPrompt(); }, 180);
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      try {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (_) {}
      try { screen.orientation?.unlock?.(); } catch (_) {}
      setTimeout(() => { renderer.resize(); syncFullscreenUI(); }, 120);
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
      renderer.resize();
    }
    syncFullscreenUI();
  }

  function startConfiguredMatch(mode, mapId, slots) {
    if (!wasm) return;
    audio.unlock();
    audio.stopVictory();
    autoPausedForRotate = false;
    clearInputs();
    const seed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
    wasm.sf_setup_match(statePtr, stateSize, difficulty, mode === MODE_PLAY ? 1 : 0, mapId, slots.length, seed);
    for (const s of slots) {
      wasm.sf_config_slot(statePtr, stateSize, s.slot, 1, s.team, s.charId, s.isAi ? 1 : 0);
    }
    syncViews();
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
    activeLabels = ["AI", "AI", "", ""];
    startConfiguredMatch(MODE_TITLE, 0, [
      { slot: 0, team: 0, charId: myChar, isAi: true },
      { slot: 1, team: 1, charId: (myChar + 1) % 6, isAi: true },
    ]);
  }

  function startPlayFromTab() {
    if (touchEnabled) enterFullscreenAndLandscape();
    const is4p = selectedTab === "team_cpu";
    playKind = is4p ? "team_cpu" : "cpu";
    activeCount = is4p ? 4 : 2;
    const my = myName();
    const pool = [0, 1, 2, 3, 4, 5].filter((x) => x !== myChar);
    if (is4p) {
      const slots = [
        { slot: 0, team: 0, charId: myChar, isAi: false },
        { slot: 1, team: 1, charId: pool[0], isAi: true },
        { slot: 2, team: 0, charId: pool[1], isAi: true },
        { slot: 3, team: 1, charId: pool[2], isAi: true },
      ];
      activeLabels = [my, CHAR_NAMES[pool[0]], CHAR_NAMES[pool[1]], CHAR_NAMES[pool[2]]];
      startConfiguredMatch(MODE_PLAY, 1, slots);
    } else {
      const opp = pool[0];
      activeLabels = [my, CHAR_NAMES[opp], "", ""];
      startConfiguredMatch(MODE_PLAY, 0, [
        { slot: 0, team: 0, charId: myChar, isAi: false },
        { slot: 1, team: 1, charId: opp, isAi: true },
      ]);
    }
  }

  function startLocal2P() {
    if (touchEnabled) enterFullscreenAndLandscape();
    playKind = "local";
    activeCount = 2;
    const c2 = (myChar + 1) % 6;
    activeLabels = [myName() + " (P1)", `${CHAR_NAMES[c2]} (P2)`, "", ""];
    startConfiguredMatch(MODE_PLAY, 0, [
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
    if (net.isHost()) net.queueSnapshot(wasm.memory.buffer, statePtr, 0, i32[23], true);
  }

  function updateOverlays(mode) {
    document.body.classList.toggle("mode-title", mode === MODE_TITLE);
    document.body.classList.toggle("mode-play", mode === MODE_PLAY);
    document.body.classList.toggle("mode-paused", mode === MODE_PAUSED);
    document.body.classList.toggle("mode-over", mode === MODE_OVER);

    if (i32) syncDifficultyUI(i32[2]);
    pauseDiffGroup.hidden = playKind !== "cpu" && playKind !== "team_cpu";
    btnRestart.hidden = net.isGuest();
    hudPingEl.hidden = !net.isGuest();

    overlayTitle.hidden = mode !== MODE_TITLE || !overlayLobby.hidden;
    overlayPause.hidden = mode !== MODE_PAUSED || autoPausedForRotate;
    overlayOver.hidden = mode !== MODE_OVER;
    updateOrientationPrompt();

    if (mode === MODE_OVER && lastMode !== MODE_OVER) {
      const winner = i32[1]; // 1=Team 0 (Solar), 2=Team 1 (Storm)
      const myTeam = playKind === "online" ? (net.mySlot % 2 === 0 ? 1 : 2) : 1;
      const winChar = i32[23] || 0;
      overCard.classList.toggle("p2-won", winner === 2);
      if (playKind === "local") {
        overKickerEl.textContent = `${CHAR_NAMES[winChar]} EMOTE`;
        overTitleEl.textContent = winner === 1 ? "P1 WINS!" : "P2 WINS!";
      } else {
        overKickerEl.textContent = (winner === myTeam ? "VICTORY • " : "DEFEAT • ") + CHAR_NAMES[winChar];
        overTitleEl.textContent = activeCount === 4
          ? (winner === 1 ? "TEAM SOLAR WINS!" : "TEAM STORM WINS!")
          : `${activeLabels[winner - 1] || CHAR_NAMES[winChar]} WINS!`;
      }
      overKosEl.textContent = String(i32[F_BASE + (winner === 1 ? 0 : 1) * F_STRIDE + 31]);
      overTimeEl.textContent = formatTime(i32[13]);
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

  function updateHUD(force = false) {
    if (!i32 || !f32) return;
    const frame = i32[3];
    if (!force && frame === lastHudFrame) return;
    lastHudFrame = frame;

    const ac = i32[19] || 2;
    for (let k = 0; k < 4; k++) {
      const fb = F_BASE + k * F_STRIDE;
      const el = slotEls[k];
      const show = k < 2 || (ac === 4 && i32[fb + 32] !== 0);
      el.card.hidden = !show;
      if (!show) continue;
      const d = Math.round(f32[fb + 7]);
      el.name.textContent = activeLabels[k] || CHAR_NAMES[i32[fb + 34] || 0];
      el.dmg.textContent = `${d}%`;
      el.dmg.style.color = dmgColor(d);
      if (el.sup) {
        const sp = Math.max(0, Math.min(100, f32[fb + 10]));
        el.sup.style.width = `${sp.toFixed(1)}%`;
        el.sup.parentElement.classList.toggle("ready", sp >= 100);
      }
      if (el.sh) el.sh.style.width = `${Math.max(0, Math.min(100, f32[fb + 9])).toFixed(1)}%`;
      const st = i32[fb + 8];
      for (let p = 0; p < 3; p++) el.pips[p].classList.toggle("alive", p < st);
    }

    const mySlot = net.isGuest() ? net.mySlot : 0;
    const mySup = Math.max(0, Math.min(100, f32[F_BASE + mySlot * F_STRIDE + 10]));
    tbtnSuperRing.style.setProperty("--pct", `${Math.floor(mySup)}%`);
    tbtnSuperPct.textContent = mySup >= 100 ? "MAX!" : `${Math.floor(mySup)}%`;
    tbtnSuper.classList.toggle("ready", mySup >= 100);
    hudTimerEl.textContent = formatTime(i32[13]);
  }

  // ---- Input Handlers ----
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
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearInputs(); });

  function updateJoystickFromXY(clientX, clientY) {
    const rect = joyBase.getBoundingClientRect();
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
    for (const btn of touchActionBtns) {
      const bit = Number(btn.dataset.btn);
      btn.classList.toggle("pressed", (mask & bit) !== 0);
    }
  }
  function isInsideRect(rect, x, y, pad) {
    return x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad;
  }
  function findActionBtnAt(x, y, prevEntry) {
    const el = document.elementFromPoint(x, y);
    const direct = el && el.closest ? el.closest(".tbtn") : null;
    if (direct) return { bit: Number(direct.dataset.btn), btn: direct };
    // Small hysteresis prevents dropping a held button if the thumb rocks slightly past its edge
    if (prevEntry && prevEntry.btn) {
      const r = prevEntry.btn.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      if (Math.hypot(x - cx, y - cy) <= r.width * 0.5 + 16) return prevEntry;
    }
    return null;
  }

  // Authoritative multi-touch handler: derives joystick + ALL held buttons from e.touches every event
  // so steering and tapping/holding/sliding action buttons never disconnect each other on iOS or Android.
  function syncTouches(ev, isStart) {
    const touches = ev.touches;
    const joyRect = joyZone.getBoundingClientRect();
    let joyFound = false;
    const nextBtnMap = new Map();

    for (let i = 0; i < touches.length; i++) {
      const t = touches[i];
      if (joyTouchId !== null && t.identifier === joyTouchId) {
        joyFound = true;
        updateJoystickFromXY(t.clientX, t.clientY);
        continue;
      }
      if (joyTouchId === null && isStart && isInsideRect(joyRect, t.clientX, t.clientY, 18)) {
        joyTouchId = t.identifier;
        joyFound = true;
        joyZone.classList.add("active");
        updateJoystickFromXY(t.clientX, t.clientY);
        continue;
      }
      const prev = activeTouchBtns.get(t.identifier) || null;
      const hit = findActionBtnAt(t.clientX, t.clientY, prev);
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

  // Desktop mouse-only fallback when user manually toggles Touch Controls ON
  joyZone.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    e.preventDefault(); audio.unlock();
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
  for (const b of sizeBtns) {
    b.addEventListener("click", () => {
      roomMaxPlayers = Number(b.dataset.size) === 4 ? 4 : 2;
      for (const x of sizeBtns) { const a = x === b; x.classList.toggle("active", a); x.setAttribute("aria-pressed", String(a)); }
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
    net.createRoom(roomMaxPlayers, { name: myName(), charId: myChar });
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
  btnFullscreen.addEventListener("click", () => {
    audio.unlock();
    toggleFullscreen();
  });
  fsChip.addEventListener("click", () => {
    audio.unlock();
    enterFullscreenAndLandscape();
  });
  btnRotateGo.addEventListener("click", async () => {
    audio.unlock();
    await enterFullscreenAndLandscape();
    if (isPortraitViewport()) {
      showToast("Turn your phone sideways to play in landscape!", 2600);
    }
  });
  btnRotateSkip.addEventListener("click", () => {
    allowPortrait = true;
    updateOrientationPrompt();
  });
  btnTouchToggle.addEventListener("click", () => {
    touchEnabled = !touchEnabled;
    if (!touchEnabled) { activeTouchBtns.clear(); mouseBtnBit = 0; resetJoystick(); }
    applyTouchUI();
    updateOrientationPrompt();
  });
  for (const b of diffButtons) b.addEventListener("click", () => { audio.unlock(); setDifficulty(Number(b.dataset.diff)); });

  const onViewportChange = () => {
    renderer.resize();
    updateOrientationPrompt();
  };
  window.addEventListener("resize", onViewportChange);
  window.addEventListener("orientationchange", () => setTimeout(onViewportChange, 120));
  screen.orientation?.addEventListener?.("change", () => setTimeout(onViewportChange, 60));
  document.addEventListener("fullscreenchange", onViewportChange);
  document.addEventListener("webkitfullscreenchange", onViewportChange);

  // ---- Input Samplers ----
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
    return { mx: Math.max(-100, Math.min(100, mx)), my: Math.max(-100, Math.min(100, my)), btn: btn >>> 0 };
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
    return { mx, my, btn: btn >>> 0 };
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
      acc = 0;
      renderer.render(i32, f32, { touchOn: touchEnabled, labels: activeLabels });
      return;
    }

    let evAccum = 0, steps = 0;
    while (acc >= STEP_DT && steps < 4) {
      if (playKind === "local") {
        const p0 = sampleSingle(false), p1 = sampleLocalP2();
        wasm.sf_step_2p(statePtr, stateSize, p0.mx, p0.my, p0.btn, p1.mx, p1.my, p1.btn);
      } else if (playKind === "online" && net.isHost()) {
        const p0 = sampleSingle(true);
        const p1 = net.getGuestInput(1), p2 = net.getGuestInput(2), p3 = net.getGuestInput(3);
        wasm.sf_step_4p(statePtr, stateSize,
          p0.mx, p0.my, p0.btn, p1.mx, p1.my, p1.btn,
          p2.mx, p2.my, p2.btn, p3.mx, p3.my, p3.btn);
      } else {
        const p0 = sampleSingle(true);
        wasm.sf_step(statePtr, stateSize, p0.mx, p0.my, p0.btn);
      }
      syncViews();
      const ev = i32[11] >>> 0;
      evAccum |= ev;
      if (net.isHost() && net.guestCount() > 0) {
        net.queueSnapshot(wasm.memory.buffer, statePtr, ev, i32[23], false);
      }
      acc -= STEP_DT;
      steps++;
    }
    if (evAccum) audio.handleEvents(evAccum, i32[23]);
    const mode = i32[0];
    if (mode !== lastMode) updateOverlays(mode);
    updateHUD(false);
    renderer.render(i32, f32, { touchOn: touchEnabled, labels: activeLabels });
  }

  async function boot() {
    try {
      const resp = await fetch("skyforge.wasm", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading skyforge.wasm`);
      const { instance } = await WebAssembly.instantiate(await resp.arrayBuffer(), {});
      wasm = instance.exports;
      if (typeof wasm.__wasm_call_ctors === "function") wasm.__wasm_call_ctors();
      stateSize = wasm.sf_state_size() >>> 0;
      statePtr = wasm.blood_alloc(stateSize, 16) >>> 0;
      if (!statePtr) throw new Error("Wasm state allocation failed");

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
      console.error("Skyforge v2 boot failed:", err);
      showToast(`Failed to load engine: ${err.message}`, 0, true);
    }
  }

  boot();
})();
