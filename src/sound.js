/**
 * Synthesized effects, the effects bus shared with recorded speech, and the music: the game's own
 * score (music.js), a piece for each place and mood of the story, that grows as a fight heats up.
 */
import { createAudio } from 'madness-engine/audio';
import { createScore, PIECE_FOR } from './music.js';

const rand = (a, b) => a + Math.random() * (b - a);

/**
 * `lite` (a phone): the audio thread there has little to spare, and with the default, smallest buffer it runs dry
 * under the game's load and the sound breaks up. So the context is asked for a bigger one (`latencyHint:
 * 'playback'`: a few tens of milliseconds later, but whole), and the music plays its lighter mix.
 */
export function createSound(settings, { lite = false } = {}) {
  let wanted = null, score = null, heat = 0;
  const audio = createAudio({
    storageKey: 'kenta.muted',
    glue: true,
    volume: { music: settings.music, sfx: settings.sfx },
    onWake: () => { if (wanted) play(wanted); },
  });
  let playing = null;
  /** Plays the music for `where`: 'menu', or a music id (music.js: PIECE_FOR). */
  function play(where) {
    wanted = where;
    if (!audio.ctx) return;
    score ??= createScore(audio.ctx, audio.music, audio.noise, { lite });
    const id = PIECE_FOR[where] ?? PIECE_FOR.menu;
    if (playing === id && score.playing) return;
    score.start(id);
    score.intensity(heat);
    playing = id;
  }

  const s = {
    audio,
    wake: () => (lite && !audio.ctx ? withBiggerBuffer(() => audio.wake()) : audio.wake()),
    /** Plays the music for 'menu' or a music id, unless it is already playing. */
    music: play,
    /** How hot the fight is, 0..1 (music.js: the parts that wait for it come in). */
    intensity(v) { heat = v; score?.intensity(v); },
    stopMusic() { wanted = null; playing = null; score?.stop(); },
    /** Puts the next `seconds` of the music on now, to play on through a wait that holds the page up. */
    cover(seconds = 4) { score?.cover(seconds); },
    setVolume(which, v) { audio.setVolume(which, v); },
    toggleMute() { audio.setMuted(!audio.muted); return audio.muted; },

    /** A blow (or a blade) through the air: a breathy sweep, lower and longer for a heavy. */
    swing(heavy = false, speed = 1) {
      const f = heavy ? 900 : 1500;
      audio.burst({ length: heavy ? 0.32 : 0.2, type: 'bandpass', freq: f * speed, q: 1.6, gain: heavy ? 0.4 : 0.3, sweep: f * 2.6 * speed });
    },
    /** A kick going out. */
    kick() { audio.burst({ length: 0.16, type: 'bandpass', freq: 500, q: 1.2, gain: 0.25, sweep: 900 }); },
    /** Steel on steel: a bright ring of a few partials, and the scrape. */
    clang(heavy = false) {
      const base = rand(1200, 1500) * (heavy ? 0.8 : 1);
      for (const [r, g] of [[1, 0.2], [2.76, 0.12], [5.4, 0.06]]) audio.tone({ freq: base * r, to: base * r * 0.98, length: heavy ? 0.6 : 0.4, type: 'sine', gain: g });
      audio.burst({ length: 0.08, type: 'highpass', freq: 3200, gain: 0.45 });
    },
    /** A parry: the clang, higher and longer, with a shimmer. */
    parry() {
      s.clang(false);
      audio.jingle([88, 95], { step: 0.05, type: 'triangle', length: 0.5, gain: 0.08 });
    },
    /** A blow landing: a slap of noise and a thump under it. */
    hit(heavy = false, robot = false) {
      if (robot) {
        audio.burst({ length: 0.12, type: 'bandpass', freq: 2400, q: 3, gain: 0.45 });
        audio.tone({ freq: rand(300, 360), to: 120, length: 0.18, type: 'square', gain: 0.12 });
      } else {
        audio.burst({ length: heavy ? 0.2 : 0.12, type: 'lowpass', freq: heavy ? 1400 : 2000, gain: heavy ? 0.6 : 0.45, sweep: 300 });
      }
      audio.tone({ freq: heavy ? 90 : 120, to: 40, length: heavy ? 0.28 : 0.16, type: 'sine', gain: heavy ? 0.55 : 0.35 });
    },
    /** A kick landing, or a guard broken. */
    thud() {
      audio.tone({ freq: 95, to: 38, length: 0.24, type: 'sine', gain: 0.55 });
      audio.burst({ length: 0.08, type: 'lowpass', freq: 900, gain: 0.4 });
    },
    /** Someone hitting the floor. */
    fall() {
      audio.tone({ freq: 70, to: 30, length: 0.4, type: 'sine', gain: 0.5 });
      audio.burst({ at: 0.04, length: 0.25, type: 'lowpass', freq: 500, gain: 0.35 });
    },
    /** A footstep out of a dodge. */
    step() { audio.burst({ length: 0.07, type: 'lowpass', freq: 700, gain: 0.18 }); },
    /** The Ki Art let go. */
    art() {
      audio.jingle([62, 69, 74, 81], { step: 0.05, type: 'sawtooth', length: 0.2, gain: 0.06 });
      audio.burst({ length: 0.5, type: 'bandpass', freq: 600, q: 0.8, gain: 0.3, sweep: 4000 });
    },
    /** The Ki full. */
    ready() { audio.jingle([76, 83], { step: 0.07, type: 'triangle', length: 0.25, gain: 0.08 }); },
    /** The bell for a round. */
    bell() {
      for (const [r, g] of [[1, 0.22], [2.4, 0.12], [3.9, 0.06], [5.2, 0.04]]) audio.tone({ freq: 620 * r, length: 1.6, type: 'sine', gain: g });
    },
    /** A knockout: the bell twice, and the floor. */
    ko() {
      s.bell();
      audio.tone({ at: 0.25, freq: 620, length: 1.4, type: 'sine', gain: 0.2 });
      audio.tone({ freq: 55, to: 28, length: 0.9, type: 'sine', gain: 0.5 });
    },
    /** A Final Cut's strike: the slow, long one. */
    finalCut() {
      audio.burst({ length: 0.55, type: 'bandpass', freq: 600, q: 1.4, gain: 0.5, sweep: 6000 });
      audio.tone({ at: 0.05, freq: 1800, to: 1700, length: 1.6, type: 'sine', gain: 0.1 });
      audio.tone({ freq: 60, to: 30, length: 1.2, type: 'sine', gain: 0.5 });
    },
    /** A kiai: a short shout, the breath out. */
    taunt() {
      audio.tone({ freq: rand(200, 240), to: 150, length: 0.32, type: 'sawtooth', gain: 0.07, vibrato: 5 });
      audio.burst({ length: 0.18, type: 'bandpass', freq: 1400, q: 1, gain: 0.12 });
    },
    /** A boards' crack, breaking. */
    crack() {
      audio.burst({ length: 0.06, type: 'highpass', freq: 2200, gain: 0.55 });
      audio.burst({ at: 0.02, length: 0.22, type: 'bandpass', freq: 700, q: 0.9, gain: 0.4 });
      audio.tone({ freq: 160, to: 70, length: 0.2, type: 'triangle', gain: 0.25 });
    },
    /**
     * A voice's blip as a line is typed out: each speaker their own pitch (from their name), so who is talking
     * can be heard as well as read; none for the narration.
     */
    voice(name) {
      if (!name) return;
      let hash = 0;
      for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
      const base = VOICES[name] ?? 150 + (hash % 220);
      audio.tone({ freq: base * rand(0.94, 1.08), length: 0.05, type: 'triangle', gain: 0.035 });
    },
    // The menus.
    move() { audio.tone({ freq: 880, length: 0.04, type: 'triangle', gain: 0.07 }); },
    select() { audio.jingle([72, 79], { step: 0.06, type: 'triangle', length: 0.12, gain: 0.1 }); },
    back() { audio.jingle([74, 67], { step: 0.06, type: 'triangle', length: 0.12, gain: 0.08 }); },
    buy() { audio.jingle([72, 76, 79, 84], { step: 0.06, type: 'square', length: 0.12, gain: 0.07 }); },
    nope() { audio.tone({ freq: 160, length: 0.2, type: 'square', gain: 0.08 }); },
    win() { audio.jingle([67, 72, 76, 79, 84], { step: 0.12, type: 'square', length: 0.24, gain: 0.08 }); },
    lose() { audio.jingle([67, 63, 60, 55], { step: 0.18, type: 'triangle', length: 0.4, gain: 0.1 }); },
  };
  return s;
}

/**
 * Runs `f` (which makes the audio context: the engine's `wake`) with the context made for playback, not the
 * lowest latency: a bigger buffer, that the audio thread can keep filled. Where the browser has no such option,
 * or any trouble, as it was.
 */
function withBiggerBuffer(f) {
  const g = globalThis, key = g.AudioContext ? 'AudioContext' : 'webkitAudioContext', AC = g[key];
  if (!AC) return f();
  g[key] = function (options) {
    try { return new AC({ latencyHint: 'playback', ...options }); } catch { return new AC(options); }
  };
  try { return f(); } finally { g[key] = AC; }
}

/** The menus' music. */
export const MENU_MUSIC = 'menu';
/** Some voices set by hand (the blip's pitch, Hz); the rest are from their names. */
const VOICES = { Kenta: 170, Obaa: 300, Haru: 300, Yui: 360, Shoei: 130, Sora: 260 };
