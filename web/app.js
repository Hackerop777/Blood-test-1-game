// Skyforge Clash — Thin JS host connecting Blood Wasm simulation, WebRTC Room Codes, Canvas, Audio & Multi-Touch
(function () {
  "use strict";

  const BTN_JUMP = 1;
  const BTN_LIGHT = 2;
  const BTN_HEAVY = 4;
  const BTN_DEFEND = 8;
  const BTN_SUPER = 16;
  const BTN_DOWN = 32;

  const MODE_TITLE = 0;
  const MODE_PLAY = 1;
  const MODE_PAUSED = 2;
  const MODE_OVER = 3;

  const DIFF_LABELS = ["EASY", "NORMAL", "HARD"];
  const STEP_DT = 1 / 60;

  // DOM references
  const canvas = document.getElementById("game-canvas");
  const statusBanner = document.getElementById("status-banner");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayLobby = document.getElementById("overlay-lobby");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayOver = document.getElementById("overlay-over");
  const overCard = overlayOver.querySelector(".over-card");

  const p1DmgEl = document.getElementById("p1-dmg");
  const p2DmgEl = document.getElementById("p2-dmg");
  const p1SuperEl = document.getElementById("p1-super-fill");
  const p2SuperEl = document.getElementById("p2-super-fill");
  const p1SuperTrack = p1SuperEl.parentElement;
  const p2SuperTrack = p2SuperEl.parentElement;
  const p1ShieldEl = document.getElementById("p1-shield-fill");
  const p2ShieldEl = document.getElementById("p2-shield-fill");
  const p1StockPips = Array.from(document.querySelectorAll("#p1-stocks .stock-pip"));
  const p2StockPips = Array.from(document.querySelectorAll("#p2-stocks .stock-pip"));
  const hudDiffEl = document.getElementById("hud-diff");
  const hudPingEl = document.getElementById("hud-ping");
  const p1RoleEl = document.getElementById("p1-role");
  const p2RoleEl = document.getElementById("p2-role");
  const hudTimerEl = document.getElementById("hud-timer");
  const overKickerEl = document.getElementById("over-kicker");
  const overTitleEl = document.getElementById("over-title");
  const overKosEl = document.getElementById("over-kos");
  const overTimeEl = document.getElementById("over-time");
  const overStocksEl = document.getElementById("over-stocks");
  const pauseDiffGroup = document.getElementById("pause-diff-group");
  const overDiffGroup = document.getElementById("over-diff-group");

  const modeTabs = Array.from(document.querySelectorAll(".mode-tab"));
  const paneCpu = document.getElementById("pane-cpu");
  const paneOnline = document.getElementById("pane-online");
  const paneLocal = document.getElementById("pane-local");

  const btnPlay = document.getElementById("btn-play");
  const btnPlayLocal = document.getElementById("btn-play-local");
  const btnCreateRoom = document.getElementById("btn-create-room");
  const formJoinRoom = document.getElementById("form-join-room");
  const inputRoomCode = document.getElementById("input-room-code");
  const onlineInlineErr = document.getElementById("online-inline-err");

  const lobbyRoleBadge = document.getElementById("lobby-role-badge");
  const lobbyTitle = document.getElementById("lobby-title");
  const roomCodeBox = document.getElementById("room-code-box");
  const lobbyRoomCode = document.getElementById("lobby-room-code");
  const lobbySpinner = document.getElementById("lobby-spinner");
  const lobbyStatusText = document.getElementById("lobby-status-text");
  const lobbyErr = document.getElementById("lobby-err");
  const btnCopyCode = document.getElementById("btn-copy-code");
  const btnCopyLink = document.getElementById("btn-copy-link");
  const btnCancelRoom = document.getElementById("btn-cancel-room");

  const btnPause = document.getElementById("btn-pause");
  const btnResume = document.getElementById("btn-resume");
  const btnRestart = document.getElementById("btn-restart");
  const btnTitle = document.getElementById("btn-title");
  const btnRematch = document.getElementById("btn-rematch");
  const btnOverTitle = document.getElementById("btn-over-title");
  const btnMute = document.getElementById("btn-mute");
  const btnTouchToggle = document.getElementById("btn-touch-toggle");
  const diffButtons = Array.from(document.querySelectorAll(".diff-btn"));
  const kbdLegend = document.getElementById("kbd-legend");

  const joyZone = document.getElementById("joystick-zone");
  const joyBase = document.getElementById("joystick-base");
  const joyKnob = document.getElementById("joystick-knob");
  const touchActionBtns = Array.from(document.querySelectorAll(".tbtn"));
  const tbtnSuper = document.getElementById("tbtn-super");
  const tbtnSuperRing = document.getElementById("tbtn-super-ring");
  const tbtnSuperPct = document.getElementById("tbtn-super-pct");

  const renderer = new window.SkyforgeRenderer(canvas);
  const audio = new window.SkyforgeAudio();

  // Motion preference
  const motionMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  renderer.reducedMotion = motionMQ.matches;
  motionMQ.addEventListener?.("change", (ev) => {
    renderer.reducedMotion = ev.matches;
  });

  // Detect touch-capable device automatically, allow manual toggle anytime
  const coarseMQ = window.matchMedia("(pointer: coarse)");
  let touchEnabled = coarseMQ.matches || ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  function applyTouchUI() {
    document.body.classList.toggle("touch-on", touchEnabled);
    btnTouchToggle.setAttribute("aria-pressed", String(touchEnabled));
  }
  applyTouchUI();

  // Wasm state
  let wasm = null;
  let statePtr = 0;
  let stateSize = 0;
  let lastBuf = null;
  let i32 = null;
  let f32 = null;
  let u8 = null;

  // Game session state
  let difficulty = 1;
  let playKind = "cpu"; // "cpu" | "local" | "online"
  let selectedTab = "cpu"; // "cpu" | "online" | "local"
  let lastMode = -1;
  let lastHudFrame = -1;
  let statusTimeout = null;

  // Input state
  const keys = new Set();
  const activeTouchBtns = new Map();
  let touchMoveX = 0;
  let touchMoveY = 0;
  let joyPointerId = null;

  // ---- WebRTC Room Code Networking ----
  const net = new window.SkyforgeNet({
    onStatus(text, kind) {
      lobbyStatusText.textContent = text;
      lobbySpinner.hidden = kind === "connected";
      if (kind === "waiting") lobbyTitle.textContent = "ROOM READY";
      else if (kind === "wait") lobbyTitle.textContent = "CONNECTING…";
    },
    onRoomReady(code) {
      roomCodeBox.hidden = false;
      lobbyRoomCode.textContent = code;
      lobbyRoleBadge.textContent = "HOST • IGNIS";
      lobbyErr.hidden = true;
    },
    onConnected(role, code) {
      playKind = "online";
      overlayLobby.hidden = true;
      showToast(`Joined room ${code} as ${role === "host" ? "Ignis (P1)" : "Volt (P2)"}`, 2200);
      if (role === "host") {
        startMatch(MODE_PLAY, true);
        net.queueSnapshot(wasm.memory.buffer, statePtr, 0, true);
      } else {
        updateLegend();
        updateOverlays(i32 ? i32[0] : MODE_PLAY);
      }
    },
    onSnapshot(rawBuf, evBits) {
      if (!wasm || !u8) return;
      syncViews();
      const bytes = rawBuf instanceof ArrayBuffer
        ? new Uint8Array(rawBuf)
        : (ArrayBuffer.isView(rawBuf) ? new Uint8Array(rawBuf.buffer, rawBuf.byteOffset, rawBuf.byteLength) : null);
      if (!bytes) return;
      const len = Math.min(bytes.byteLength, stateSize);
      u8.set(bytes.subarray(0, len), 0);
      if (evBits) audio.handleEvents(evBits);
      const mode = i32[0];
      if (mode !== lastMode) updateOverlays(mode);
      updateHUD(true);
    },
    onPing(ms) {
      hudPingEl.textContent = `${ms} ms`;
      hudPingEl.hidden = false;
      hudPingEl.style.color = ms < 70 ? "#4ade80" : ms < 140 ? "#fde047" : "#fb7185";
    },
    onRemotePause(paused) {
      if (!net.isHost()) return;
      togglePause(paused, true);
    },
    onRemoteRematch() {
      if (!net.isHost()) return;
      startMatch(MODE_PLAY, true);
      net.queueSnapshot(wasm.memory.buffer, statePtr, 0, true);
    },
    onDisconnect(reason) {
      hudPingEl.hidden = true;
      playKind = "cpu";
      startMatch(MODE_TITLE, false);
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
    if (statusTimeout) {
      clearTimeout(statusTimeout);
      statusTimeout = null;
    }
    statusBanner.textContent = msg;
    statusBanner.classList.toggle("error", isErr);
    statusBanner.classList.remove("hidden");
    if (ms > 0) {
      statusTimeout = setTimeout(() => {
        statusBanner.classList.add("hidden");
        statusTimeout = null;
      }, ms);
    }
  }

  function hideStatus() {
    if (statusTimeout) clearTimeout(statusTimeout);
    statusBanner.classList.add("hidden");
  }

  function selectTab(tab) {
    selectedTab = tab;
    for (const btn of modeTabs) {
      const active = btn.dataset.playmode === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    }
    paneCpu.hidden = tab !== "cpu";
    paneOnline.hidden = tab !== "online";
    paneLocal.hidden = tab !== "local";
    onlineInlineErr.hidden = true;
  }

  function syncDifficultyUI(d) {
    difficulty = Math.max(0, Math.min(2, d | 0));
    if (playKind === "cpu") {
      hudDiffEl.textContent = DIFF_LABELS[difficulty];
    } else if (playKind === "local") {
      hudDiffEl.textContent = "LOCAL 2P";
    } else {
      hudDiffEl.textContent = net.roomCode ? `ROOM ${net.roomCode}` : "ONLINE";
    }
    for (const btn of diffButtons) {
      const active = Number(btn.dataset.diff) === difficulty;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    }
  }

  function setDifficulty(d) {
    syncDifficultyUI(d);
    if (wasm && !net.isGuest()) {
      wasm.sf_set_difficulty(statePtr, stateSize, difficulty);
    }
  }

  function updateLegend() {
    if (playKind === "local") {
      kbdLegend.innerHTML =
        '<span><strong class="tag-p1">P1</strong> <kbd>WASD</kbd> <kbd>J</kbd>/<kbd>K</kbd>/<kbd>L</kbd>/<kbd>U</kbd></span>' +
        '<span><strong class="tag-p2">P2</strong> <kbd>←↑↓→</kbd> <kbd>1</kbd>/<kbd>2</kbd>/<kbd>3</kbd>/<kbd>0</kbd></span>' +
        '<span><kbd>P</kbd> Pause</span>';
    } else {
      kbdLegend.innerHTML =
        '<span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Move</span>' +
        '<span><kbd>W</kbd>/<kbd>Space</kbd> Jump ×2</span>' +
        '<span><kbd>S</kbd> Drop/Fast</span>' +
        '<span><kbd>J</kbd>/<kbd>Z</kbd> Light</span>' +
        '<span><kbd>K</kbd>/<kbd>X</kbd> Heavy</span>' +
        '<span><kbd>L</kbd>/<kbd>C</kbd> Shield/Dodge</span>' +
        '<span><kbd>U</kbd>/<kbd>Shift</kbd> Super</span>';
    }
  }

  function getRoleLabels(mode) {
    if (mode === MODE_TITLE) return ["AI", "AI"];
    if (playKind === "local") return ["P1", "P2"];
    if (playKind === "online") {
      return net.role === "guest" ? ["P1", "YOU"] : ["YOU", "P2"];
    }
    return ["YOU", "CPU"];
  }

  function clearInputs() {
    keys.clear();
    activeTouchBtns.clear();
    for (const b of touchActionBtns) b.classList.remove("pressed");
    resetJoystick();
  }

  function startMatch(mode = MODE_PLAY, isPvp = false) {
    if (!wasm) return;
    audio.unlock();
    clearInputs();
    if (mode === MODE_TITLE) {
      if (net.isOnline()) {
        net.close(true);
        hudPingEl.hidden = true;
      }
      playKind = "cpu";
    }
    const seed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
    wasm.sf_init(statePtr, stateSize, difficulty, mode === MODE_PLAY ? 1 : 0, seed);
    wasm.sf_set_pvp(statePtr, stateSize, isPvp ? 1 : 0);
    syncViews();
    updateLegend();
    syncDifficultyUI(i32[2]);
    updateOverlays(i32[0]);
    updateHUD(true);
    if (net.isHost()) {
      net.queueSnapshot(wasm.memory.buffer, statePtr, 0, true);
    }
  }

  function togglePause(force, fromRemote = false) {
    if (!wasm) return;
    syncViews();
    const mode = i32[0];
    if (mode !== MODE_PLAY && mode !== MODE_PAUSED) return;
    const nextPause = typeof force === "boolean" ? force : mode === MODE_PLAY;

    if (net.isGuest() && !fromRemote) {
      net.sendPause(nextPause);
      return;
    }

    wasm.sf_set_paused(statePtr, stateSize, nextPause ? 1 : 0);
    if (nextPause) clearInputs();
    syncViews();
    updateOverlays(i32[0]);
    if (net.isHost()) {
      net.queueSnapshot(wasm.memory.buffer, statePtr, 0, true);
    }
  }

  function updateOverlays(mode) {
    document.body.classList.toggle("mode-title", mode === MODE_TITLE);
    document.body.classList.toggle("mode-play", mode === MODE_PLAY);
    document.body.classList.toggle("mode-paused", mode === MODE_PAUSED);
    document.body.classList.toggle("mode-over", mode === MODE_OVER);

    const [r1, r2] = getRoleLabels(mode);
    p1RoleEl.textContent = r1;
    p2RoleEl.textContent = r2;
    if (i32) syncDifficultyUI(i32[2]);

    const showDiff = playKind === "cpu";
    pauseDiffGroup.hidden = !showDiff;
    overDiffGroup.hidden = !showDiff;
    btnRestart.hidden = net.isGuest();
    hudPingEl.hidden = !net.isGuest();

    overlayTitle.hidden = mode !== MODE_TITLE || !overlayLobby.hidden;
    overlayPause.hidden = mode !== MODE_PAUSED;
    overlayOver.hidden = mode !== MODE_OVER;

    if (mode === MODE_OVER && lastMode !== MODE_OVER) {
      const winner = i32[1];
      const iAmP2 = playKind === "online" && net.role === "guest";
      const iWon = iAmP2 ? winner === 2 : winner === 1;
      overCard.classList.toggle("p2-won", winner === 2);

      if (playKind === "local") {
        overKickerEl.textContent = "MATCH COMPLETE";
        overTitleEl.textContent = winner === 1 ? "P1 IGNIS WINS!" : "P2 VOLT WINS!";
      } else {
        overKickerEl.textContent = iWon ? "VICTORY" : "DEFEAT";
        overTitleEl.textContent = winner === 1 ? "IGNIS WINS!" : "VOLT WINS!";
      }
      const myBase = iAmP2 ? 64 : 32;
      overKosEl.textContent = String(i32[myBase + 31]);
      overStocksEl.textContent = String(i32[myBase + 8]);
      overTimeEl.textContent = formatTime(i32[13]);
    }
    lastMode = mode;
  }

  function formatTime(frames) {
    const secs = Math.max(0, Math.floor(frames / 60));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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

    const d1 = Math.round(f32[32 + 7]);
    const d2 = Math.round(f32[64 + 7]);
    p1DmgEl.textContent = `${d1}%`;
    p1DmgEl.style.color = dmgColor(d1);
    p2DmgEl.textContent = `${d2}%`;
    p2DmgEl.style.color = dmgColor(d2);

    const sup1 = Math.max(0, Math.min(100, f32[32 + 10]));
    const sup2 = Math.max(0, Math.min(100, f32[64 + 10]));
    p1SuperEl.style.width = `${sup1.toFixed(1)}%`;
    p2SuperEl.style.width = `${sup2.toFixed(1)}%`;
    p1SuperTrack.classList.toggle("ready", sup1 >= 100);
    p2SuperTrack.classList.toggle("ready", sup2 >= 100);

    // Touch super button shows YOUR fighter's super meter (Volt if Guest!)
    const mySup = net.isGuest() ? sup2 : sup1;
    const mySupInt = Math.floor(mySup);
    tbtnSuperRing.style.setProperty("--pct", `${mySupInt}%`);
    tbtnSuperPct.textContent = mySup >= 100 ? "MAX!" : `${mySupInt}%`;
    tbtnSuper.classList.toggle("ready", mySup >= 100);

    p1ShieldEl.style.width = `${Math.max(0, Math.min(100, f32[32 + 9])).toFixed(1)}%`;
    p2ShieldEl.style.width = `${Math.max(0, Math.min(100, f32[64 + 9])).toFixed(1)}%`;

    const st1 = i32[32 + 8];
    const st2 = i32[64 + 8];
    for (let i = 0; i < 3; i++) {
      p1StockPips[i].classList.toggle("alive", i < st1);
      p2StockPips[i].classList.toggle("alive", i < st2);
    }

    hudTimerEl.textContent = formatTime(i32[13]);
  }

  // ---- Desktop Keyboard ----
  const GAME_KEYS = new Set([
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space",
    "KeyA", "KeyD", "KeyW", "KeyS", "KeyJ", "KeyK", "KeyL", "KeyU", "KeyI",
    "KeyZ", "KeyX", "KeyC", "ShiftLeft", "ShiftRight",
    "Digit1", "Digit2", "Digit3", "Digit0", "Numpad1", "Numpad2", "Numpad3", "Numpad0",
  ]);

  function isTypingTarget(el) {
    return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  }

  window.addEventListener("keydown", (e) => {
    if (isTypingTarget(e.target)) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    audio.unlock();

    if (e.code === "Escape" || e.code === "KeyP") {
      if (!overlayLobby.hidden) {
        cancelLobby();
        return;
      }
      togglePause();
      return;
    }
    if (e.code === "KeyR" && !net.isGuest() && i32 && (i32[0] === MODE_PLAY || i32[0] === MODE_PAUSED || i32[0] === MODE_OVER)) {
      startMatch(MODE_PLAY, playKind === "local" || playKind === "online");
      return;
    }
    if (e.code === "Enter" && i32 && i32[0] === MODE_OVER) {
      handleRematch();
      return;
    }
    keys.add(e.code);
  }, { passive: false });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playKind !== "online" && i32 && i32[0] === MODE_PLAY) {
      togglePause(true);
    }
  });

  // ---- Multi-touch Virtual Joystick (Pointer Capture) ----
  function updateJoystickFromEvent(e) {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    touchMoveX = Math.round((dx / maxR) * 100);
    touchMoveY = Math.round((dy / maxR) * 100);
  }

  function resetJoystick() {
    joyPointerId = null;
    touchMoveX = 0;
    touchMoveY = 0;
    joyZone.classList.remove("active");
    joyKnob.style.transform = "translate(-50%, -50%)";
  }

  joyZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    joyZone.classList.add("active");
    try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
    updateJoystickFromEvent(e);
  });
  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoystickFromEvent(e);
  });
  const endJoy = (e) => { if (e.pointerId === joyPointerId) resetJoystick(); };
  joyZone.addEventListener("pointerup", endJoy);
  joyZone.addEventListener("pointercancel", endJoy);
  joyZone.addEventListener("lostpointercapture", endJoy);

  // ---- Multi-touch Action Buttons ----
  for (const btn of touchActionBtns) {
    const bit = Number(btn.dataset.btn);
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      activeTouchBtns.set(e.pointerId, bit);
      btn.classList.add("pressed");
      if (navigator.vibrate) {
        try { navigator.vibrate(bit === BTN_SUPER ? 26 : 9); } catch (_) {}
      }
    });
    const release = (e) => {
      if (activeTouchBtns.has(e.pointerId)) activeTouchBtns.delete(e.pointerId);
      let stillHeld = false;
      for (const val of activeTouchBtns.values()) {
        if (val === bit) { stillHeld = true; break; }
      }
      if (!stillHeld) btn.classList.remove("pressed");
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("lostpointercapture", release);
  }
  document.getElementById("touch-controls").addEventListener("contextmenu", (e) => e.preventDefault());

  // ---- Lobby Helpers ----
  function openLobby(roleText, titleText) {
    overlayTitle.hidden = true;
    overlayLobby.hidden = false;
    lobbyRoleBadge.textContent = roleText;
    lobbyTitle.textContent = titleText;
    roomCodeBox.hidden = true;
    lobbyErr.hidden = true;
    lobbySpinner.hidden = false;
  }

  function cancelLobby() {
    net.close(true);
    overlayLobby.hidden = true;
    if (i32 && i32[0] === MODE_TITLE) overlayTitle.hidden = false;
  }

  function copyText(str, btn, okLabel) {
    const done = () => {
      const prev = btn.textContent;
      btn.textContent = okLabel;
      setTimeout(() => { btn.textContent = prev; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(done).catch(done);
    } else {
      const ta = document.createElement("textarea");
      ta.value = str;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (_) {}
      document.body.removeChild(ta);
      done();
    }
  }

  function handleRematch() {
    if (playKind === "online" && net.isGuest()) {
      net.sendRematch();
      showToast("Rematch requested…", 1800);
      return;
    }
    startMatch(MODE_PLAY, playKind === "local" || playKind === "online");
  }

  // ---- UI Button Wiring ----
  for (const tab of modeTabs) {
    tab.addEventListener("click", () => {
      audio.unlock();
      selectTab(tab.dataset.playmode);
    });
  }

  btnPlay.addEventListener("click", () => {
    playKind = "cpu";
    startMatch(MODE_PLAY, false);
  });

  btnPlayLocal.addEventListener("click", () => {
    playKind = "local";
    startMatch(MODE_PLAY, true);
  });

  btnCreateRoom.addEventListener("click", () => {
    audio.unlock();
    onlineInlineErr.hidden = true;
    openLobby("HOST • IGNIS", "CREATING ROOM…");
    net.createRoom();
  });

  formJoinRoom.addEventListener("submit", (e) => {
    e.preventDefault();
    audio.unlock();
    const code = window.SkyforgeNet.sanitizeCode(inputRoomCode.value);
    inputRoomCode.value = code;
    if (code.length < 4) {
      onlineInlineErr.textContent = "Enter the 6-character room code.";
      onlineInlineErr.hidden = false;
      return;
    }
    onlineInlineErr.hidden = true;
    openLobby("GUEST • VOLT", `JOINING ${code}…`);
    net.joinRoom(code);
  });

  inputRoomCode.addEventListener("input", () => {
    inputRoomCode.value = window.SkyforgeNet.sanitizeCode(inputRoomCode.value);
    onlineInlineErr.hidden = true;
  });

  btnCopyCode.addEventListener("click", () => {
    if (net.roomCode) copyText(net.roomCode, btnCopyCode, "COPIED!");
  });

  btnCopyLink.addEventListener("click", () => {
    if (!net.roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set("room", net.roomCode);
    copyText(url.toString(), btnCopyLink, "LINK COPIED!");
  });

  btnCancelRoom.addEventListener("click", cancelLobby);

  btnRestart.addEventListener("click", () => startMatch(MODE_PLAY, playKind === "local" || playKind === "online"));
  btnRematch.addEventListener("click", handleRematch);
  btnResume.addEventListener("click", () => togglePause(false));
  btnPause.addEventListener("click", () => togglePause());
  btnTitle.addEventListener("click", () => startMatch(MODE_TITLE, false));
  btnOverTitle.addEventListener("click", () => startMatch(MODE_TITLE, false));

  btnMute.addEventListener("click", () => {
    audio.unlock();
    const next = !audio.muted;
    audio.setMuted(next);
    btnMute.setAttribute("aria-pressed", String(next));
    btnMute.setAttribute("aria-label", next ? "Unmute audio" : "Mute audio");
  });

  btnTouchToggle.addEventListener("click", () => {
    touchEnabled = !touchEnabled;
    if (!touchEnabled) {
      activeTouchBtns.clear();
      resetJoystick();
    }
    applyTouchUI();
  });

  for (const btn of diffButtons) {
    btn.addEventListener("click", () => {
      audio.unlock();
      setDifficulty(Number(btn.dataset.diff));
    });
  }

  window.addEventListener("resize", () => renderer.resize());

  // ---- Input Samplers ----
  function sampleSinglePlayerInput(includeArrows = true) {
    let mx = 0;
    let my = 0;
    let btn = 0;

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
    for (const bit of activeTouchBtns.values()) btn |= bit;

    if (navigator.getGamepads) {
      const gp = navigator.getGamepads()[0];
      if (gp) {
        if (Math.abs(gp.axes[0]) > 0.16 && Math.abs(gp.axes[0] * 100) > Math.abs(mx)) mx = Math.round(gp.axes[0] * 100);
        if (gp.axes[1] > 0.58) { my = 100; btn |= BTN_DOWN; }
        if (gp.buttons[14]?.pressed) mx = -100;
        if (gp.buttons[15]?.pressed) mx = 100;
        if (gp.buttons[13]?.pressed) { my = 100; btn |= BTN_DOWN; }
        if (gp.buttons[0]?.pressed || gp.buttons[3]?.pressed) btn |= BTN_JUMP;
        if (gp.buttons[2]?.pressed) btn |= BTN_LIGHT;
        if (gp.buttons[1]?.pressed) btn |= BTN_HEAVY;
        if (gp.buttons[4]?.pressed || gp.buttons[5]?.pressed) btn |= BTN_DEFEND;
        if (gp.buttons[6]?.pressed || gp.buttons[7]?.pressed) btn |= BTN_SUPER;
      }
    }

    return { mx: Math.max(-100, Math.min(100, mx)), my: Math.max(-100, Math.min(100, my)), btn: btn >>> 0 };
  }

  function sampleLocalP2Input() {
    let mx = 0;
    let my = 0;
    let btn = 0;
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
  let prevTime = 0;
  let acc = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    if (!wasm) return;

    const dt = prevTime ? Math.min(0.05, Math.max(0, (now - prevTime) / 1000)) : STEP_DT;
    prevTime = now;
    acc += dt;

    if (net.isGuest()) {
      // Guest streams local controls to Host and renders authoritative snapshots
      const inp = sampleSinglePlayerInput(true);
      net.sendInput(inp.mx, inp.my, inp.btn);
      acc = 0;
      renderer.render(i32, f32, { touchOn: touchEnabled, labels: getRoleLabels(i32[0]) });
      return;
    }

    let evAccum = 0;
    let steps = 0;
    while (acc >= STEP_DT && steps < 4) {
      if (playKind === "local") {
        const p1 = sampleSinglePlayerInput(false);
        const p2 = sampleLocalP2Input();
        wasm.sf_step_2p(statePtr, stateSize, p1.mx, p1.my, p1.btn, p2.mx, p2.my, p2.btn);
      } else if (net.isHost()) {
        const p1 = sampleSinglePlayerInput(true);
        const p2 = net.remoteInput;
        wasm.sf_step_2p(statePtr, stateSize, p1.mx, p1.my, p1.btn, p2.mx, p2.my, p2.btn);
      } else {
        const p1 = sampleSinglePlayerInput(true);
        wasm.sf_step(statePtr, stateSize, p1.mx, p1.my, p1.btn);
      }
      syncViews();
      const ev = i32[11] >>> 0;
      evAccum |= ev;
      if (net.isHost()) {
        net.queueSnapshot(wasm.memory.buffer, statePtr, ev, false);
      }
      acc -= STEP_DT;
      steps++;
    }

    if (evAccum) audio.handleEvents(evAccum);
    const mode = i32[0];
    if (mode !== lastMode) updateOverlays(mode);
    updateHUD(false);
    renderer.render(i32, f32, { touchOn: touchEnabled, labels: getRoleLabels(mode) });
  }

  // ---- Boot Blood WebAssembly Module ----
  async function boot() {
    try {
      const resp = await fetch("skyforge.wasm", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading skyforge.wasm`);
      const bytes = await resp.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      wasm = instance.exports;
      if (typeof wasm.__wasm_call_ctors === "function") {
        wasm.__wasm_call_ctors();
      }
      stateSize = wasm.sf_state_size() >>> 0;
      statePtr = wasm.blood_alloc(stateSize, 16) >>> 0;
      if (!statePtr) throw new Error("Wasm state allocation failed");

      const seed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 42;
      wasm.sf_init(statePtr, stateSize, difficulty, 0, seed);
      syncViews();
      setDifficulty(difficulty);
      updateLegend();
      updateOverlays(i32[0]);
      updateHUD(true);
      hideStatus();

      // Auto-select Online tab and prefill code when opened via ?room=XXXXXX share link
      const params = new URLSearchParams(window.location.search);
      const roomParam = window.SkyforgeNet.sanitizeCode(params.get("room"));
      if (roomParam.length >= 4) {
        selectTab("online");
        inputRoomCode.value = roomParam;
      }

      requestAnimationFrame(tick);
    } catch (err) {
      console.error("Skyforge boot failed:", err);
      showToast(`Failed to load engine: ${err.message}`, 0, true);
    }
  }

  boot();
})();
