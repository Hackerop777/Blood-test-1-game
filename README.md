<div align="center">

<img src="./assets/banner.svg" alt="Skyforge Clash v2 — Animated Blood to WebAssembly Title Banner" width="100%" />

<p>
  <img src="https://img.shields.io/badge/Language-Blood%200.0.28-ff6b2b?style=for-the-badge" alt="Language: Blood 0.0.28" />
  <img src="https://img.shields.io/badge/Target-WebAssembly%2064KB-654ff0?style=for-the-badge&logo=webassembly&logoColor=white" alt="WebAssembly 64KB" />
  <img src="https://img.shields.io/badge/Mode-4P%202v2%20Teams-22d3ee?style=for-the-badge" alt="4P 2v2 Teams" />
  <img src="https://img.shields.io/badge/Roster-6%20Fighters-a855f7?style=for-the-badge" alt="6 Fighters" />
  <img src="https://img.shields.io/badge/Tests-6%2F6%20Passing-4ade80?style=for-the-badge" alt="6/6 Blood Tests Passing" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20Ready-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel Ready" />
</p>

<img src="./assets/hero-art.jpg" alt="Skyforge Clash Key Art" width="100%" />

<br />

<img src="./assets/stats-bar.svg" alt="Verified v2 Metrics: 64 KB Wasm, 6 Heroes, 2v2/4P Room Codes, 6/6 Blood Tests, 8,192 B State, 9 CC0 Sounds" width="100%" />

<p>
  <strong>Skyforge Clash v2 — a 2D Brawlhalla-inspired platform fighter written entirely in <a href="https://github.com/anomalyco/blood">Blood</a> and compiled to a zero-dependency 64 KB WebAssembly module.</strong><br />
  Play <strong>1v1 CPU</strong>, <strong>4-Player 2v2 Teams (Sky Citadel big map)</strong>, <strong>Online Room Codes</strong> (serverless WebRTC P2P on Vercel), or <strong>Local 2-Player</strong> with <strong>6 unique fighters, victory emotes, 9 bundled CC0/free meme-style sounds, and unsaved ephemeral names</strong>.
</p>

</div>

<img src="./assets/divider.svg" alt="" width="100%" />

## 📸 Real Gameplay Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/citadel-2v2.png" alt="4-player 2v2 Sky Citadel big arena gameplay" width="100%" />
      <br /><sub><b>4-Player 2v2 Sky Citadel (<code>1280×720</code>)</b><br /><code>BOOMBOX + VOLT</code> vs <code>IGNIS + GLACIA</code> · 5 soft platforms · <code>+24</code> super popup</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/online-match.png" alt="Live 2-tab WebRTC online match with room code" width="100%" />
      <br /><sub><b>Live Online P2P Room Match</b><br />6-character code, synced snapshots &amp; live RTT ping readout</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-v2-roster.png" alt="Mobile portrait v2 title with 6-character picker and unsaved name input" height="440" />
      <br /><sub><b>Mobile v2 Roster &amp; Ephemeral Name (<code>390×844</code>)</b><br />6 fighters, unsaved name field, 4 modes — zero horizontal clipping</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/screenshots/mobile-ko.png" alt="Portrait mobile KO banner and respawn halo" height="440" />
      <br /><sub><b>Ring-Out K.O. &amp; Void Scream (<code>390×844</code>)</b><br />Bottom-void falls trigger the iconic Wilhelm Scream!</sub>
    </td>
  </tr>
</table>

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚔️ 6 Playable Fighters, Supers &amp; Victory Emotes

| Fighter | Weapon | Superpower (100%) | Unique Victory Emote | Bundled Victory Sound |
| :--- | :--- | :--- | :--- | :--- |
| 🔥 **IGNIS** | Solar Greatsword | **Solar Meteor** (arcing fireball) | Flame sword bounce &amp; 🔥 burst | `victory-0.wav` (CC0 Win Sting) |
| ⚡ **VOLT** | Thunder Spear | **Tempest Bolt** (fast lightning lance) | Sky-spear leap &amp; ⚡ sparks | `victory-1.ogg` (PD Cowbell) |
| ❄️ **GLACIA** | Ice Sword | **Glacier Shard** (chills/slows enemy!) | Crown twirl &amp; ❄ snowfall | `victory-2.wav` (CC BY 4.0 Sad Trombone) |
| ⛓️ **PYRELASH** | Flaming Chains | **Inferno Lash** (wide chain wave + long reach) | Twin chain windmill spin | `victory-3.ogg` (CC0 Fanfare) |
| 📻 **BOOMBOX** | High-Sound Radio Box | **Sonic Drop** (expanding bass ring!) | Speaker dance &amp; ♪ ♫ notes | `victory-4.wav` (CC0 Retro Drum Loop) |
| 🪨 **CRAGFIST** | Stone Brawling Gloves | **Boulder Slam** (giant rolling magma rock) | Heavy chest-pound flex 💪 | `victory-5.mp3` (CC0 Cartoon Boing) |

### Extra 3 Meme Sound Slots (9 total!)
- **Falling into Bottom Void (`EV_VOID_FALL`):** `void-fall.ogg` (*Wilhelm Scream* — CC0 / Public Domain)
- **Super Cast — Fire/Heavy (`IGNIS`, `PYRELASH`, `CRAGFIST`):** `super-1.mp3` (*Silly `uah.mp3`* — CC0)
- **Super Cast — Storm/Ice/Sonic (`VOLT`, `GLACIA`, `BOOMBOX`):** `super-2.mp3` (*Silly `booleh.mp3`* — CC0)

> Want to swap in your own 9 `.mp3` meme clips? Just drop them into [`web/sounds/`](./web/sounds/CREDITS.md) via GitHub's web uploader (**Add file → Upload files**) and update `SOUND_SOURCES` in `web/audio.js`! Built-in Web Audio meme synth fallbacks also play automatically if any browser (e.g. older iOS Safari) can't decode `.ogg`.

<img src="./assets/divider.svg" alt="" width="100%" />

## 🌐 4-Player 2v2 Teams &amp; Ephemeral Names

- **Two Arenas:** **Sunstone Spire** (`1v1`, `800 px` deck + `3` soft platforms) and the larger **Sky Citadel** (`2v2` 4-player, **`1,440 px` wide deck + `5` soft platforms**).
- **Friendly Fire OFF:** Teammates on **Team Solar** (slots `0`, `2`) and **Team Storm** (slots `1`, `3`) never damage each other; a team wins only when **both** enemies lose all 3 stocks!
- **4-Slot WebRTC Rooms (Zero Backend):** Create a `1v1` or `2v2 (4P Big Map)` room, share the **6-character code** or `?room=CODE` link, and click **`START MATCH (FILL BOTS)`** anytime to fill open slots with AI bots.
- **Zero Storage Names:** Enter any custom name (`max 14 chars`). It lives strictly in RAM and over the live WebRTC handshake — **no `localStorage`, no cookies, no database**. Reload or close the tab and everything vanishes instantly.

<img src="./assets/divider.svg" alt="" width="100%" />

## 🏗️ Architecture

<div align="center">
  <img src="./assets/pipeline.svg" alt="Animated Blood to WebAssembly v2 Pipeline" width="100%" />
</div>

<img src="./assets/divider.svg" alt="" width="100%" />

## 🎮 Controls

| Action | Mobile / Tablet (Touch) | Desktop (1v1 / 2v2 / Online) | Local 2P — P2 |
| :--- | :--- | :--- | :--- |
| **Move** | Left **analog joystick** | `A`/`D` or `←`/`→` | `←`/`→` |
| **Drop / Fast-Fall** | Pull joystick **down** | `S` or `↓` | `↓` |
| **Jump ×2** | **`JMP`** | `W`, `↑`, `Space` | `↑` |
| **Light / Heavy** | **`ATK`** / **`HVY`** | `J`/`Z` · `K`/`X` | `1` · `2` |
| **Shield / Dodge** | **`DEF`** *(hold=shield, tap+move=dodge)* | `L`/`C` | `3` |
| **Superpower** | **`SUP`** *(live radial charge ring)* | `U`/`I`/`Shift` | `0` |
| **Pause / Rematch** | Top-bar pause icon | `P`/`Esc` · `R` | `P`/`Esc` |

<img src="./assets/divider.svg" alt="" width="100%" />

## 🚀 Deploy to Vercel

Zero build step and zero backend required:
1. Import **`Hackerop777/Blood-test-1-game`** in **Vercel**.
2. Set **Framework Preset:** `Other`, **Root Directory:** `web`, leave **Build Command** and **Output Directory** empty.
3. Click **Deploy**. ([`web/vercel.json`](./web/vercel.json) sets explicit `application/wasm` MIME headers.)

## 🛠️ Build &amp; Test from Source

```bash
blood check && blood lint && blood test
blood build skyforge --release --emit cdylib \
  --target wasm32-unknown-unknown -o web/skyforge.wasm
python3 -m http.server 8765 --directory web
```

See [`web/sounds/CREDITS.md`](./web/sounds/CREDITS.md) for full audio license attributions (CC0 / Public Domain / CC BY 4.0 `Sad Trombone`).

<div align="center">
  <img src="./assets/banner.svg" alt="" width="240" />
</div>
