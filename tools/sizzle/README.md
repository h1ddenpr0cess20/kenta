# Sizzle reel tooling

Scripts that made the one-minute ad for Kenta: footage recorded from the game in headless Chromium a frame at a
time, the game's own score rendered offline, a Qwen3-TTS narrator, and an ffmpeg edit. Run every script from an
empty work directory outside the repository (they write `raw/`, `music/`, `vo/`, `cards/`, `sfx/`, `build/` there),
with `npm run dev` serving the game on port 5173.

1. `git apply tools/sizzle/recording-hooks.patch` adds the hooks the recorder drives (`__p1` lets a brain fight as
   Kenta, `__shot` overrides the camera every frame, and more of the game is exposed on `globalThis.kenta`). Keep
   it out of commits.
2. Footage: `node <repo>/tools/sizzle/shots.mjs harbor harborfight dojobow ...` and `town.mjs aerial market ...`
   (`W`/`H` set the size; `N` caps frames for a quick look). Time is faked, so every frame is exact however slowly
   the software renderer draws it; each shot also writes `log.json` with the fighters' health per frame.
3. Music: `node score.mjs '[["title","title",40,"()=>0"],["hall","hall",40,"(t)=>Math.min(1,0.3+t/20)"]]'`.
4. Narration (in the voice venv from the main README): `python narrate.py design` writes candidate reference
   voices to `vo/`; `python narrate.py speak ref1 [n01 ...]` clones one for each line in `lines.json`;
   `python asr.py vo/*.wav` checks each take with faster-whisper.
5. `node cards.mjs`, `python sfx.py`, then `python timeline.py && python edit.py timeline.json out.mp4`. Hits
   are placed from the fight logs; the music ducks under the voices.
