<div align="center">

<img src="./assets/banner.svg" alt="Skyforge Clash — Animated Blood to WebAssembly Title Banner" width="100%" />

<p>
  <img src="https://img.shields.io/badge/Language-Blood%200.0.28-ff6b2b?style=for-the-badge" alt="Language: Blood 0.0.28" />
  <img src="https://img.shields.io/badge/Target-WebAssembly%2057KB-654ff0?style=for-the-badge&logo=webassembly&logoColor=white" alt="WebAssembly 57KB" />
  <img src="https://img.shields.io/badge/Multiplayer-WebRTC%20Room%20Codes-22d3ee?style=for-the-badge" alt="WebRTC Room Codes" />
  <img src="https://img.shields.io/badge/Tests-12%2F12%20Passing-4ade80?style=for-the-badge" alt="12/12 Blood Tests Passing" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20Ready-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel Ready" />
</p>

<img src="./assets/hero-art.jpg" alt="Skyforge Clash Key Art — Ignis vs Volt on Sunstone Spire" width="100%" />

<br />

<img src="./assets/stats-bar.svg" alt="Verified Metrics: 57 KB Wasm, 0 Imports, 60 Hz Fixed Step, 12/12 Blood Tests, 5,120 B Zero-Copy State, 3x QA Pass" width="100%" />

<p>
  <strong>A fast, Brawlhalla-inspired 2D platform fighter whose entire simulation engine is written in the <a href="https://github.com/anomalyco/blood">Blood</a> programming language and compiled to a zero-dependency 57 KB WebAssembly module.</strong><br />
  Play <strong>VS CPU</strong>, <strong>Online with 6-character Room Codes</strong> (serverless WebRTC P2P — 100% static on Vercel), or <strong>Local 2-Player</strong> on desktop, tablet, and mobile.
</p>

<p>
  <a href="#-online-multiplayer--local-2p">Multiplayer</a> •
  <a href="#-live-arena-preview">Preview</a> •
  <a href="#-real-gameplay-screenshots">Screenshots</a> •
  <a href="#-fighters--superpowers">Fighters</a> •
  <a href="#-controls">Controls</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-deploy-to-vercel">Deploy</a>
</p>

</div>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🌐 Online Multiplayer &amp; Local 2P

No backend server required — **Skyforge Clash** connects players peer-to-peer over **WebRTC DataChannels** (via vendored `PeerJS`) while staying 100% static on Vercel:

- **Create Room** — Host gets a crisp 6-character code (e.g. `QU4M2A`) plus **Copy Code** and **Copy Link** (`?room=QU4M2A`) buttons.
- **Join with Code** — Friend enters the code (or clicks the invite link, which auto-selects **ONLINE** and prefills the code) and connects straight into live combat.
- **Host-Authoritative Sync** — Host runs `sf_step_2p` inside Blood/Wasm at `60 Hz`, Guest streams tiny input packets, and Host broadcasts compact binary state snapshots (`4,544` bytes) with accumulated `H_EVENTS` SFX bits and live **RTT ping (`ms`)** — zero desyncs!
- **Synced Rematch, Pause &amp; Disconnect Handling** — Perspective-aware `VICTORY` / `DEFEAT` screens (`IGNIS YOU` on Host, `YOU VOLT` on Guest). Mobile/tablet touch controls automatically control Volt when playing as Guest.
- **Local 2-Player Mode** — Share one keyboard (`P1: WASD + J/K/L/U`, `P2: Arrows + 1/2/3/0`).

<img src="./assets/divider.svg" alt="" width="100%" />

## ✨ Highlights

- **100% Pure Blood Simulation (`caps: []`)** — Zero `unsafe`, zero external Wasm imports, zero mutable globals. Physics, hitboxes, knockback scaling, hitstop, dodge i-frames, shield/guard break, projectiles, VFX particles, 2P human input, and 3-difficulty FSM AI all run inside Blood.
- **Zero-Copy 60 Hz Bridge** — The entire world state lives in a single flat `5,120`-byte (`1,280 × 32-bit`) little-endian buffer shared between Blood/Wasm and JavaScript via `Int32Array` / `Float32Array` views.
- **Mobile &amp; Tablet First Touch UI** — True multi-touch analog **virtual joystick** (Pointer Capture) + ergonomic **5-button combat pad** (`JMP`, `ATK`, `HVY`, `DEF`, `SUP`) with a live radial super-charge ring, safe-area inset support, and dynamic viewport camera framing.
- **Procedural Visuals &amp; Sound** — Custom Canvas 2D twilight-forge arena, articulated fighters with billowing capes/scarves, weapon swing arcs, KO blast pillars, and Web Audio SFX synthesized from Blood's `H_EVENTS` bitmask.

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
      <img src="./assets/screenshots/online-match.png" alt="Live 2-tab WebRTC online match with room code QU4M2A" width="100%" />
      <br /><sub><b>Live Online P2P Match (<code>ROOM QU4M2A</code>)</b><br />Host view (<code>IGNIS YOU</code> vs <code>P2 VOLT</code>), verified at <code>31 ms</code> ping</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/landscape-combat.png" alt="Compact landscape phone gameplay with touch controls" width="100%" />
      <br /><sub><b>Compact Landscape Phone (667×375)</b><br />Single-row HUD, full stage visible, corner joystick &amp; live <code>SUP 63%</code> ring</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-online.png" alt="Mobile portrait Online room code UI" height="440" />
      <br /><sub><b>Mobile Online Lobby (390×844)</b><br />Mode tabs, Create Room &amp; 6-character code join input</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-ko.png" alt="Portrait mobile KO banner and respawn halo" height="440" />
      <br /><sub><b>Ring-Out K.O. &amp; Respawn (390×844)</b><br />KO blast beam, stock pip drop, respawn invulnerability halo</sub>
    </td>
  </tr>
</table>

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚔️ Fighters &amp; Superpowers

| | 🔥 **IGNIS** (`P1 / HOST`) | ⚡ **VOLT** (`P2 / CPU / GUEST`) |
| :--- | :--- | :--- |
| **Archetype** | Solar Ember Knight | Storm Striker |
| **Signature Weapon** | Blazing Solar Greatsword | Crackling Tempest Spear |
| **Superpower (at 100%)** | **Solar Meteor** — arcing fireball (`kind 1`, heavy explosion knockback) | **Tempest Bolt** — laser-fast lightning lance (`kind 2`, straight high-speed strike) |
| **Visual Flair** | Horned solar helm, crimson-ember cape | Swept lightning visor fin, electric-cyan scarf |
| **Control Modes** | Human (Host / P1) or Title Demo AI | Human (Online Guest / Local P2) or **Easy / Normal / Hard** AI |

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

| Action | Mobile / Tablet (Touch) | Desktop (VS CPU / Online) | Local 2P — P2 (Volt) |
| :--- | :--- | :--- | :--- |
| **Move / Aim** | Drag **left analog joystick** | `A` / `D` or `←` / `→` | `←` / `→` |
| **Drop / Fast-Fall** | Pull joystick **down** | `S` or `↓` | `↓` |
| **Jump ×2** | **`JMP`** | `W`, `↑`, or `Space` | `↑` |
| **Light Attack** | **`ATK`** | `J` or `Z` | `1` / Numpad `1` |
| **Heavy Attack** | **`HVY`** | `K` or `X` | `2` / Numpad `2` |
| **Shield / Dodge** | **`DEF`** *(hold = shield, tap + move = dodge)* | `L` or `C` | `3` / Numpad `3` |
| **Superpower (100%)** | **`SUP`** *(live radial charge ring)* | `U`, `I`, or `Shift` | `0` / Numpad `0` |
| **Pause / Restart** | Top-bar pause icon | `P` / `Esc` · `R` restart | `P` / `Esc` |

> Hardware gamepads are also supported automatically. Touch controls auto-enable on touch devices and can be toggled manually from the controller icon in the top HUD bar.

<img src="./assets/divider.svg" alt="" width="100%" />

## 🏗️ Architecture

<div align="center">
  <img src="./assets/pipeline.svg" alt="Animated Blood to WebAssembly Zero-Copy Pipeline" width="100%" />
</div>

```mermaid
flowchart LR
    G["Guest Browser\n(Touch / Keys / Pad)"] -.->|"WebRTC DataChannel\n(Input + Ping)"| H["Host app.js\n(60 Hz Fixed Accumulator)"]
    P1["Host Input\n(Ignis)"] --> H
    H -->|"sf_step_2p(ptr, 5120, ...)"| C["skyforge.wasm\n(Pure Blood — 57 KB)"]
    C -->|"LE 32-bit words"| D["Shared Buffer\n(5,120 B / 1,280 Words)"]
    D -->|"Zero-copy snapshot (30 Hz)"| G
    D -->|"Float32 / Int32 view"| E["render.js\n(Canvas 2D + Safe Camera)"]
    D -->|"H_EVENTS bitmask"| F["audio.js\n(Procedural Web Audio SFX)"]
```

<details>
<summary><strong>📦 Repository Layout</strong></summary>

```text
.
├── package.blood         # Blood package manifest (caps: [], ffi: ["sf_*"])
├── layout.blood          # Stage constants, bitmasks & 5,120-byte buffer schema
├── sim.blood             # 60 Hz physics, hitboxes, combat, 2P stepping & camera
├── ai.blood              # 3-difficulty FSM AI & live title demo brain
├── vfx.blood             # Particles, dash afterimages & damage popup pools
├── main.blood            # Wasm exports (sf_version..sf_step_2p, sf_set_pvp)
├── game_tests.blood      # 12 unit + 1,200-tick fuzz tests (incl. 2P tests)
├── assets/               # Animated SVGs, hero key art & real QA screenshots
└── web/
    ├── vendor/
    │   └── peerjs.min.js # Self-contained PeerJS library (zero CDN needed)
    ├── index.html        # App shell, HUD, mode tabs, room lobby & touch DOM
    ├── styles.css        # Responsive desktop / tablet / mobile / safe-area CSS
    ├── net.js            # Serverless WebRTC room code & snapshot sync manager
    ├── app.js            # Wasm loader, 60 Hz loop, multi-touch, keys & P2P
    ├── render.js         # Procedural Canvas 2D renderer & safe-frame camera
    ├── audio.js          # Web Audio procedural SFX engine
    ├── skyforge.wasm     # Prebuilt release Wasm binary (57 KB, 0 imports)
    └── vercel.json       # Explicit application/wasm MIME & security headers
```

</details>

<details>
<summary><strong>🧠 Shared 5,120-Byte Zero-Copy Memory Map</strong></summary>

| Word Range | Section | Contents |
| :---: | :--- | :--- |
| `0 .. 24` | **Header** | `mode`, `winner`, `diff`, `frame`, `hitstop`, `shake`, `ko_flash`, `ko_side`, `ko_x/y`, `ko_who`, `events`, `rng`, `match_f`, `countdown`, `cam_x/y/zoom`, previous button masks, stage bounds, `pvp` flag |
| `32 .. 95` | **Fighters (`P1`, `P2`)** | Position, velocity, facing, FSM state & frame, damage `%`, stocks, shield, super, coyote/buffer timers, invulnerability, hitstun, squash/stretch, AI state, KO count |
| `96 .. 111` | **Active Hitboxes** | `2 × 8` words (`active`, `x`, `y`, `hw`, `hh`, `kind`, `age`) |
| `112 .. 175` | **Projectiles** | `8 × 8` words (Solar Meteor / Tempest Bolt) |
| `176 .. 271` | **Afterimages** | `16 × 6` words (dodge trail ghosts) |
| `272 .. 1039` | **Particles** | `96 × 8` words (fire, bolt, dust, ring, KO, shield, spark) |
| `1040 .. 1135` | **Damage Popups** | `16 × 6` words (floating `+dmg` numbers) |

</details>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🚀 Deploy to Vercel

No build step or backend server is needed — [`web/skyforge.wasm`](./web/skyforge.wasm) and [`web/vendor/peerjs.min.js`](./web/vendor/peerjs.min.js) are prebuilt and committed.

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
# Type/borrow check, lint & run the 12-test suite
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

<p><strong>Built with 🔥 Blood + WebAssembly + WebRTC ⚡</strong><br />
<sub><em>No frameworks. No bundlers. No backend server. Just 57 KB of pure platform fighter.</em></sub></p>

<img src="./assets/banner.svg" alt="" width="240" />

</div>
