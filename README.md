<div align="center">

<img src="./assets/banner.svg" alt="Skyforge Clash v2 — Animated Blood to WebAssembly Title Banner" width="100%" />

<p>
  <img src="https://img.shields.io/badge/Language-Blood%200.0.28-ff6b2b?style=for-the-badge" alt="Language: Blood 0.0.28" />
  <img src="https://img.shields.io/badge/Target-WebAssembly%2076KB-654ff0?style=for-the-badge&logo=webassembly&logoColor=white" alt="WebAssembly 76KB" />
  <img src="https://img.shields.io/badge/Mode-5v5%20%26%2010P%20FFA-22d3ee?style=for-the-badge" alt="5v5 and 10P FFA" />
  <img src="https://img.shields.io/badge/Roster-6%20Heroes%20x%204%20Skins-a855f7?style=for-the-badge" alt="6 Heroes x 4 Skins" />
  <img src="https://img.shields.io/badge/Tests-6%2F6%20Passing-4ade80?style=for-the-badge" alt="6/6 Blood Tests Passing" />
  <img src="https://img.shields.io/badge/Deploy-Vercel%20Ready-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel Ready" />
</p>

<img src="./assets/hero-art.jpg" alt="Skyforge Clash Key Art" width="100%" />

<br />

<img src="./assets/stats-bar.svg" alt="Verified Metrics" width="100%" />

<p>
  <strong>Skyforge Clash v3 — a 2D Brawlhalla-inspired platform fighter written entirely in <a href="https://github.com/anomalyco/blood">Blood</a> and compiled to a zero-import 76 KB WebAssembly module (<code>4.92 µs</code> per 10-player tick!).</strong><br />
  Play <strong>1v1 · 2v2 · 3v3 · 4v4 · 5v5 Teams</strong>, <strong>3–10P Solo Free-for-All</strong> (1–2 humans + AI bots = 3+ OK!), <strong>Online Room Codes</strong> (single-PC WebRTC with <strong>~289–319 B</strong> compact binary snapshots), or <strong>Local 2P</strong> with <strong>6 unique heroes × 4 alternate skins, 3 arenas (up to 1,920 px Titan Colosseum), victory emotes, 9 meme MP3s, and unsaved ephemeral names</strong>.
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
      <br /><sub><b>Ring-Out K.O. &amp; Void Scream (<code>390×844</code>)</b><br />Bottom-void falls trigger <code>nuagghhhh-scream_H3TDo14.mp3</code>!</sub>
    </td>
  </tr>
</table>

<img src="./assets/divider.svg" alt="" width="100%" />

## ⚔️ 6 Playable Fighters, Supers &amp; Victory Emotes

| Fighter | Weapon | Superpower (100%) | Unique Victory Emote | Victory Meme Song |
| :--- | :--- | :--- | :--- | :--- |
| 🔥 **IGNIS** | Solar Greatsword | **Solar Meteor** (arcing fireball) | Flame sword bounce &amp; 🔥 burst | `gopgopgop.mp3` (`5.09s`) |
| ⚡ **VOLT** | Thunder Spear | **Tempest Bolt** (fast lightning lance) | Sky-spear leap &amp; ⚡ sparks | `dexter-meme.mp3` (`10.71s`, fade `9.0s`) |
| ❄️ **GLACIA** | Ice Sword | **Glacier Shard** (chills/slows enemy!) | Crown twirl &amp; ❄ snowfall | `romanceeeeeeeeeeeeee.mp3` (`5.88s`) |
| ⛓️ **PYRELASH** | Flaming Chains | **Inferno Lash** (wide chain wave + long reach) | Twin chain windmill spin | `fahhhhhhhhhhhhhh.mp3` (`1.99s`) |
| 📻 **BOOMBOX** | High-Sound Radio Box | **Sonic Drop** (expanding bass ring!) | Speaker dance &amp; ♪ ♫ notes | `huss-huss-huss-phonk.mp3` (`17.93s`, fade `10.5s`) |
| 🪨 **CRAGFIST** | Stone Brawling Gloves | **Boulder Slam** (giant rolling magma rock) | Heavy chest-pound flex 💪 | `faaah.mp3` (`1.99s`) |

### In-Match Meme Sound Triggers (All 9 MP3s + Bonus `boing.mp3`!)
- **Bottom-Void Fall Shout (`EV_VOID_FALL`):** `nuagghhhh-scream_H3TDo14.mp3` (`3.60s`, fade `3.0s`)
- **Side / Top Ring-Out K.O. (`EV_KO`):** `faaah.mp3` (`1.99s`)
- **Super Cast (Fire / Heavy) + Super Hit + Guard Break:** `vine-boom.mp3` (`1.33s` — pitched `0.88×` on hit, `1.12×` on break!)
- **Super Cast (Storm / Ice / Sonic):** `anime-ahh.mp3` (`0.89s`)
- **Bonus Shield Break Bounce:** `boing.mp3` (CC0 OpenGameArt `bung_01.mp3`)

> All audio is **100% `.mp3` (`784 KB` total)** for fast mobile loading and universal Desktop / Android / iPhone / iPad Safari compatibility, with smooth gain fade-outs, anti-stacking cooldowns, and built-in Web Audio synth fallbacks. See [`web/sounds/CREDITS.md`](./web/sounds/CREDITS.md).

<img src="./assets/divider.svg" alt="" width="100%" />

## 🌐 1v1–5v5 Teams, 3–10P Solo FFA &amp; Zero-Storage Names

- **Three Arenas:** **Sunstone Spire** (`2P`, `800 px` + `3` plats), **Sky Citadel** (`3–4P`, `1,440 px` + `5` plats), and **Titan Colosseum** (`5–10P`, **`1,920 px` + `7` soft platforms in 3 tiers**).
- **Team Modes (`1v1`..`5v5`, Friendly Fire OFF):** **Team Solar** (`even` slots) vs **Team Storm** (`odd` slots). Melee swings use a **10-bit cleave mask**, per-fighter hitstop keeps 10P clashes smooth, and matches end only when an entire team loses all stocks.
- **Solo Free-for-All (`3–10P`):** Everyone damages everyone with 5s KO-credit decay, 2-pass mutual-KO tiebreaks, **top-3 podium**, and **1–2 humans + AI bots = 3+ allowed**.
- **Alternate Skins:** Each of the 6 heroes has **4 distinct color palettes**, automatically assigned whenever duplicate fighters appear in the same match.
- **Zero-Backend Binary WebRTC:** Single `RTCPeerConnection` per guest with a direct negotiated unreliable/unordered `RTCDataChannel` (`id: 1`) carrying Blood-packed binary snapshots (**`~289–319 B`** typical 10P vs `6,656 B` in v2!) + reliable control channel for critical one-shot meme/KO events + 2-snapshot client interpolation.
- **Zero Storage Names:** Names live strictly in RAM and over the live WebRTC handshake — reload or close the tab and everything vanishes.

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

> **Mobile Fullscreen & Multi-Touch:** Touch controls use direct `TouchEvent` tracking (`e.touches`) with independent joystick + multi-button holds and thumb slide-to-press, paired with move-while-attacking physics in Blood so moving and attacking stay fluid simultaneously. Starting a match on phones requests **fullscreen + landscape lock** (with a rotating-phone prompt and `"Play vertically anyway"` fallback for browsers like iOS Safari).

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

See [`web/sounds/CREDITS.md`](./web/sounds/CREDITS.md) for the full sound map and bonus CC0 `boing.mp3` attribution.

<div align="center">
  <img src="./assets/banner.svg" alt="" width="240" />
</div>
