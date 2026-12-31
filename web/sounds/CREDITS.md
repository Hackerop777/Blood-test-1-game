# Sound Effects Credits & Custom Swap Guide

All 9 bundled sound effects in this folder are free / open-licensed (no login or copyright violations):

| File | Used For | Source & License |
| :--- | :--- | :--- |
| `void-fall.ogg` | Falling into the bottom void | [Wilhelm Scream](https://commons.wikimedia.org/wiki/File:Wilhelm_Scream.ogg) — CC0 / Public Domain |
| `victory-0.wav` | **Ignis** Victory Emote | [Win sound effect](https://opengameart.org/content/win-sound-effect) — CC0 |
| `victory-1.ogg` | **Volt** Victory Emote | [Cowbell](https://commons.wikimedia.org/wiki/File:Cowbell.ogg) — Public Domain |
| `victory-2.wav` | **Glacia** Victory Emote | [Sad Trombone](https://commons.wikimedia.org/wiki/File:Sad_Trombone.wav) — CC BY 4.0 |
| `victory-3.ogg` | **Pyrelash** Victory Emote | [Just a random fanfare](https://opengameart.org/content/just-a-random-fanfare) — CC0 |
| `victory-4.wav` | **Boombox** Victory Emote | [Get Equipped (8-bit drum loop)](https://opengameart.org/content/get-equipped-8-bit-drum-loop) — CC0 |
| `victory-5.mp3` | **Cragfist** Victory Emote | [Boings](https://opengameart.org/content/boings) — CC0 |
| `super-1.mp3` | **Ignis / Pyrelash / Cragfist** Super | [Silly Sound Effects (`uah.mp3`)](https://opengameart.org/content/silly-sound-effects) — CC0 |
| `super-2.mp3` | **Volt / Glacia / Boombox** Super | [Silly Sound Effects (`booleh.mp3`)](https://opengameart.org/content/silly-sound-effects) — CC0 |

## Swapping in your own 9 meme `.mp3` clips
If you want to replace any clip with your own `.mp3` (for example directly via GitHub → `web/sounds` → **Add file → Upload files**):
- Drop your `.mp3` files into this folder (`victory-0.mp3` .. `victory-5.mp3`, `void-fall.mp3`, `super-1.mp3`, `super-2.mp3`) and update the matching entry in `SOUND_SOURCES` inside `web/audio.js` (or overwrite the matching bundled filename directly).
- If any file fails to decode (for example `.ogg` on older iOS Safari), the audio engine automatically falls back to built-in Web Audio meme synths!
