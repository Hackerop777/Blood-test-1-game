<div align="center">

<img src="./assets/banner.svg" alt="Skyforge Clash — Animated Blood to WebAssembly Title Banner" width="100%" />

<p>
  <img src="https://img.shields.io/badge/Language-Blood%200.0.28-ff6b2b?style=for-the-badge" alt="Language: Blood 0.0.28" />
  <img src="https://img.shields.io/badge/Target-WebAssembly%2058KB-654ff0?style=for-the-badge&logo=webassembly&logoColor=white" alt="WebAssembly 58KB" />
  <img src="https://img.shields.io/badge/Imports-Zero-22d3ee?style=for-the-badge" alt="Zero Imports" />
  <img src="https://img.shields.io/badge/Tests-10%2F10%20Passing-4ade80?style=for-the-badge" alt="10/10 Blood Tests Passing" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20Ready-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel Ready" />
</p>

<img src="./assets/hero-art.jpg" alt="Skyforge Clash Key Art — Ignis vs Volt on Sunstone Spire" width="100%" />

<br />

<img src="./assets/stats-bar.svg" alt="Verified Metrics: 58 KB Wasm, 0 Imports, 60 Hz Fixed Step, 10/10 Blood Tests, 5,120 B Zero-Copy State, 3x QA Pass" width="100%" />

<p>
  <strong>A fast, Brawlhalla-inspired 2D platform fighter whose entire simulation engine is written in the <a href="https://github.com/anomalyco/blood">Blood</a> programming language and compiled to a zero-dependency 58 KB WebAssembly module.</strong><br />
  Built for <strong>desktop keyboards</strong>, <strong>tablets</strong>, <strong>landscape phones</strong>, <strong>portrait phones</strong>, and optional <strong>gamepads</strong>.
</p>

<p>
  <a href="#-live-arena-preview">Preview</a> •
  <a href="#-real-gameplay-screenshots">Screenshots</a> •
  <a href="#-fighters--superpowers">Fighters</a> •
  <a href="#-controls">Controls</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-deploy-to-vercel">Deploy</a> •
  <a href="#-build-from-source">Build</a>
</p>

</div>

<img src="./assets/divider.svg" alt="" width="100%" />

## ✨ Highlights

- **100% Pure Blood Simulation (`caps: []`)** — Zero `unsafe`, zero external Wasm imports, zero mutable globals. Physics, hitboxes, knockback scaling, hitstop, dodge i-frames, shield/guard break, projectiles, VFX particles, and 3-difficulty FSM AI all run inside Blood.
- **Zero-Copy 60 Hz Bridge** — The entire world state lives in a single flat `5,120`-byte (`1,280 × 32-bit`) little-endian buffer shared between Blood/Wasm and JavaScript via `Int32Array` / `Float32Array` views.
- **Mobile & Tablet First Touch UI** — True multi-touch analog **virtual joystick** (Pointer Capture) + ergonomic **5-button combat pad** (`JMP`, `ATK`, `HVY`, `DEF`, `SUP`) with a live radial super-charge ring, safe-area inset support, and dynamic viewport camera framing.
- **Procedural Visuals & Sound** — Custom Canvas 2D twilight-forge arena, articulated fighters with billowing capes/scarves, weapon swing arcs, KO blast pillars, and Web Audio SFX synthesized from Blood's `H_EVENTS` bitmask.
- **3-Round Independent QA Verified** — Playtested end-to-end across `1280×720`, `1024×768`, `667×375`, and `390×844` with zero console errors, zero clipping, and zero overlapping controls.

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚡ Live Arena Preview

<div align="center">
  <img src="./assets/live-duel.svg" alt="Animated SVG Preview of Ignis and Volt Fighting on Sunstone Spire" width="100%" />
  <sub><em>Vector simulation preview of the Sunstone Spire loop — live AI-vs-AI battle runs directly behind the title screen in the real Wasm app.</em></sub>
</div>

<img src="./assets/divider.svg" alt="" width="100%" />

## 📸 Real Gameplay Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/landscape-combat.png" alt="Compact landscape phone gameplay with touch controls" width="100%" />
      <br /><sub><b>Compact Landscape Phone (667×375)</b><br />Single-row HUD, full stage visible, corner joystick &amp; live <code>SUP 63%</code> ring</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/match-over.png" alt="Match over defeat modal" width="100%" />
      <br /><sub><b>Match Over Overlay</b><br />Stats summary, persistent difficulty selector &amp; instant rematch</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-hit.png" alt="Portrait mobile active hit with damage popup" height="440" />
      <br /><sub><b>Portrait Mobile Combat (390×844)</b><br /><code>+15</code> hit popup, rising damage %, unobstructed upper-arena framing</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-ko.png" alt="Portrait mobile KO banner and respawn halo" height="440" />
      <br /><sub><b>Ring-Out K.O. &amp; Respawn (390×844)</b><br />KO blast beam, stock pip drop, respawn invulnerability halo</sub>
    </td>
  </tr>
</table>

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚔️ Fighters &amp; Superpowers

| | 🔥 **IGNIS** (`P1 / YOU`) | ⚡ **VOLT** (`P2 / CPU`) |
| :--- | :--- | :--- |
| **Archetype** | Solar Ember Knight | Storm Striker |
| **Signature Weapon** | Blazing Solar Greatsword | Crackling Tempest Spear |
| **Superpower (at 100%)** | **Solar Meteor** — arcing fireball (`kind 1`, heavy explosion knockback) | **Tempest Bolt** — laser-fast lightning lance (`kind 2`, straight high-speed strike) |
| **Visual Flair** | Horned solar helm, crimson-ember cape | Swept lightning visor fin, electric-cyan scarf |
| **AI Modes** | Live demo fighter on Title screen | **Easy** / **Normal** / **Hard** FSM AI (recovery, shield/dodge, spacing, combos) |

### Core Move Frame Data (60 Hz)

| Move | Startup | Active | End / Total | Effect |
| :--- | :---: | :---: | :---: | :--- |
| **Light Attack (`ATK`)** | `3f` | `6f` | `17f` | Fast combo jab (`7.5%` dmg, builds super) |
| **Heavy Attack (`HVY`)** | `9f` | `8f` | `30f` | High-knockback KO swing (`15%` dmg) |
| **Superpower (`SUP`)** | `10f` | Projectile | `30f` | Fires Solar Meteor or Tempest Bolt (`24%` dmg, brief cast i-frames) |
| **Dash Dodge (`DEF` + Move)** | `0f` | `14f` i-frames | `24f` cd | Burst dodge with afterimage trail |
| **Shield (`DEF` Hold)** | `0f` | Held | Drain / Regen | Blocks melee &amp; projectiles; shatters into `66f` Guard Break at `0%` |

<img src="./assets/divider.svg" alt="" width="100%" />

## 🎮 Controls

| Action | Mobile / Tablet (Touch) | Desktop (Keyboard) | Gamepad |
| :--- | :--- | :--- | :--- |
| **Move / Aim** | Drag **left analog joystick** | `A` / `D` or `←` / `→` | Left Stick / D-Pad |
| **Drop Through / Fast-Fall** | Pull joystick **down** | `S` or `↓` | Down |
| **Jump / Double Jump** | **`JMP`** | `W`, `↑`, or `Space` | `A` / `Y` |
| **Light Attack** | **`ATK`** | `J` or `Z` | `X` |
| **Heavy Attack** | **`HVY`** | `K` or `X` | `B` |
| **Shield / Dodge** | **`DEF`** *(hold = shield, tap + move = dodge)* | `L` or `C` | `LB` / `RB` |
| **Superpower (100%)** | **`SUP`** *(live radial charge ring)* | `U`, `I`, or `Shift` | `LT` / `RT` |
| **Pause / Restart** | Top-bar pause icon | `P` / `Esc` · `R` restart | — |

> Touch controls auto-enable on touch devices and can also be toggled manually from the controller icon in the top HUD bar.

<img src="./assets/divider.svg" alt="" width="100%" />

## 🏗️ Architecture

<div align="center">
  <img src="./assets/pipeline.svg" alt="Animated Blood to WebAssembly Zero-Copy Pipeline" width="100%" />
</div>

```mermaid
flowchart LR
    A["Input Layer\n(Touch Joystick / Keys / Gamepad)"] --> B["app.js\n(60 Hz Fixed Accumulator)"]
    B -->|"sf_step(ptr, 5120, mx, my, btn)"| C["skyforge.wasm\n(Pure Blood Engine — 58 KB)"]
    C -->|"Writes LE 32-bit words"| D["Shared Buffer\n(5,120 B / 1,280 Words)"]
    D -->|"Zero-copy Float32 / Int32 view"| E["render.js\n(Canvas 2D + Safe Camera)"]
    D -->|"H_EVENTS bitmask"| F["audio.js\n(Procedural Web Audio SFX)"]
    D -->|"HUD snapshot"| G["index.html / styles.css\n(Responsive Touch UI)"]
```

<details>
<summary><strong>📦 Repository Layout</strong></summary>

```text
.
├── package.blood         # Blood package manifest (caps: [], ffi: ["sf_*"])
├── layout.blood          # Stage constants, bitmasks & 5,120-byte buffer schema
├── sim.blood             # 60 Hz platform fighter physics, hitboxes, combat & camera
├── ai.blood              # 3-difficulty FSM AI & live title demo brain
├── vfx.blood             # Particles, dash afterimages & damage popup pools
├── main.blood            # WebAssembly exported ABI (sf_version..sf_set_difficulty)
├── game_tests.blood      # 10 unit + 1,200-tick fuzz tests
├── assets/
│   ├── banner.svg        # Animated README title banner
│   ├── stats-bar.svg     # Animated telemetry strip
│   ├── live-duel.svg     # Animated arena preview loop
│   ├── pipeline.svg      # Animated architecture diagram
│   ├── divider.svg       # Animated beam section divider
│   ├── hero-art.jpg      # Key art illustration (Ignis vs Volt)
│   └── screenshots/      # Real QA-verified gameplay screenshots
└── web/
    ├── index.html        # App shell, HUD, overlays & touch controls DOM
    ├── styles.css        # Responsive layout (desktop / tablet / mobile / safe areas)
    ├── app.js            # Wasm loader, 60 Hz loop, multi-touch, keyboard & gamepad
    ├── render.js         # Procedural Canvas 2D renderer & safe-frame camera
    ├── audio.js          # Web Audio procedural SFX engine
    ├── skyforge.wasm     # Prebuilt release Wasm binary (58 KB, 0 imports)
    └── vercel.json       # Explicit application/wasm MIME & security headers
```

</details>

<details>
<summary><strong>🧠 Shared 5,120-Byte Zero-Copy Memory Map</strong></summary>

| Word Range | Section | Contents |
| :---: | :--- | :--- |
| `0 .. 23` | **Header** | `mode`, `winner`, `diff`, `frame`, `hitstop`, `shake`, `ko_flash`, `ko_side`, `ko_x/y`, `ko_who`, `events`, `rng`, `match_f`, `countdown`, `cam_x/y/zoom`, previous button masks, stage bounds |
| `32 .. 95` | **Fighters (`P1`, `P2`)** | Position, velocity, facing, FSM state & frame, damage `%`, stocks, shield, super, coyote/buffer timers, invulnerability, hitstun, squash/stretch, AI state, KO count |
| `96 .. 111` | **Active Hitboxes** | `2 × 8` words (`active`, `x`, `y`, `hw`, `hh`, `kind`, `age`) |
| `112 .. 175` | **Projectiles** | `8 × 8` words (Solar Meteor / Tempest Bolt) |
| `176 .. 271` | **Afterimages** | `16 × 6` words (dodge trail ghosts) |
| `272 .. 1039` | **Particles** | `96 × 8` words (fire, bolt, dust, ring, KO, shield, spark) |
| `1040 .. 1135` | **Damage Popups** | `16 × 6` words (floating `+dmg` numbers) |

</details>

<details>
<summary><strong>✅ 3-Round Independent QA Verification Summary</strong></summary>

Every round used a fresh browser playtester across `1280×720`, `1024×768`, `667×375`, and `390×844`:

- **Fixed:** Stage horizontal clipping on non-16:9 / portrait viewports via clamped safe-rectangle camera fitting.
- **Fixed:** Compact landscape (`667×375`) crowding via a single-row HUD and corner-hugging touch pad (`44–52px` buttons).
- **Fixed:** Intermittent `Easy → Normal` difficulty UI drift by syncing strictly from authoritative Wasm `H_DIFF`.
- **Fixed:** Title screen demo HUD & overhead tag accurately switching between `AI` (title demo) and `YOU` / `P1` (active play).
- **Fixed:** Desktop `.kbd-legend` wrapped onto 2 lines; locked to a single `29px` pill clear below the island underside rock.
- **Final Sign-Off:** **`PASS`** — Zero console errors, zero overlaps, zero clipping across all 4 viewports.

</details>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🚀 Deploy to Vercel

No build step is needed because [`web/skyforge.wasm`](./web/skyforge.wasm) is prebuilt and committed.

1. Import this repository in **Vercel** (**Add New → Project**).
2. Set:
   - **Framework Preset:** `Other`
   - **Root Directory:** `web`
   - **Build Command:** *(leave empty)*
   - **Output Directory:** *(leave empty or `.`)*
3. Click **Deploy**. [`web/vercel.json`](./web/vercel.json) configures `Content-Type: application/wasm` and `X-Content-Type-Options: nosniff` automatically.

Or via the CLI:
```bash
cd web
npx vercel --prod
```

<img src="./assets/divider.svg" alt="" width="100%" />

## 🛠️ Build &amp; Test from Source

Requires [Blood](https://github.com/anomalyco/blood) (`0.0.28`+) and `lld` (`wasm-ld`) for targeting `wasm32-unknown-unknown`:

```bash
# Type/borrow check, lint & run the 10-test suite
blood check
blood lint
blood test

# Rebuild the release WebAssembly module
blood build skyforge --release --emit cdylib \
  --target wasm32-unknown-unknown -o web/skyforge.wasm

# Serve locally with proper application/wasm MIME type
python3 -m http.server 8765 --directory web
```

<img src="./assets/divider.svg" alt="" width="100%" />

<div align="center">

<p><strong>Built with 🔥 Blood + WebAssembly ⚡</strong><br />
<sub><em>No frameworks. No bundlers. No runtime imports. Just 58 KB of pure platform fighter.</em></sub></p>

<img src="./assets/banner.svg" alt="" width="240" />

</div>
