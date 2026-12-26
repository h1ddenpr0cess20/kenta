import { journey } from './journey.js';
/**
 * How far the story has got and what was chosen along the way: the chapter reached, the chapters
 * finished, the flags the choices and fights set (story.js), how many he let up off their knees and
 * how many he didn't; who has been met (for Free Fight), and the settings. Kept in one browser save
 * slot (the engine's storage.js), checked on the way in so an old or broken save never breaks the game.
 */
import { saveSlot } from 'madness-engine/storage';

const slot = saveSlot('kenta.v1');

/** How sharp the picture is drawn: the most device pixels a CSS pixel gets. */
export const GRAPHICS = Object.freeze({
  low: { name: 'Low', pixelRatio: 1 },
  balanced: { name: 'Balanced', pixelRatio: 1.5 },
  high: { name: 'High', pixelRatio: 2 },
});

export const DIFFICULTIES = Object.freeze({
  easy: { name: 'Story', react: 0.5, aggression: 0.55, guard: 0.45, parry: 0.03, hurt: 0.75 },
  normal: { name: 'Normal', react: 0.28, aggression: 0.85, guard: 0.85, parry: 0.14, hurt: 1 },
  hard: { name: 'Hard', react: 0.16, aggression: 1.05, guard: 1.1, parry: 0.32, hurt: 1.15 },
});

export function freshSave() {
  return {
    /** The chapter the story is at (its id), and those finished. */
    journey: journey(),
    chapter: 'prologue',
    finished: [],
    /** What was chosen, and how each fight went (story.js sets them). */
    flags: {},
    /** How many he let up with a bow (`mercy`), and how many he put down with the knife-hand (`cuts`). */
    mercy: 0,
    cuts: 0,
    /** Who has been met, by person id (fightable in Free Fight once met). */
    met: [],
    record: { wins: 0, losses: 0 },
    settings: { difficulty: 'normal', music: 0.6, sfx: 0.9, voices: true, remastered: true, shake: true, detail: 0.7, graphics: 'balanced', text: 'normal' },
  };
}

/** `raw` (whatever was in the slot) made safe: anything missing or of the wrong kind is the fresh save's. */
export function checkSave(raw, chapters = null) {
  const base = freshSave();
  if (!raw || typeof raw !== 'object') return base;
  const ids = chapters?.map((c) => c.id);
  const out = {
    ...base,
    journey: journey(raw.journey),
    chapter: typeof raw.chapter === 'string' && (!ids || ids.includes(raw.chapter)) ? raw.chapter : base.chapter,
    finished: Array.isArray(raw.finished) ? [...new Set(raw.finished.filter((x) => typeof x === 'string' && (!ids || ids.includes(x))))] : [],
    flags: raw.flags && typeof raw.flags === 'object' && !Array.isArray(raw.flags)
      ? Object.fromEntries(Object.entries(raw.flags).filter(([, v]) => ['boolean', 'number', 'string'].includes(typeof v))) : {},
    mercy: Number.isFinite(raw.mercy) && raw.mercy >= 0 ? Math.floor(raw.mercy) : 0,
    cuts: Number.isFinite(raw.cuts) && raw.cuts >= 0 ? Math.floor(raw.cuts) : 0,
    met: Array.isArray(raw.met) ? [...new Set(raw.met.filter((x) => typeof x === 'string'))] : [],
    record: { ...base.record, ...Object.fromEntries(Object.entries(raw.record ?? {}).filter(([k, v]) => k in base.record && Number.isFinite(v))) },
    settings: { ...base.settings, ...Object.fromEntries(Object.entries(raw.settings ?? {}).filter(([k, v]) => k in base.settings && typeof v === typeof base.settings[k])) },
  };
  if (!DIFFICULTIES[out.settings.difficulty]) out.settings.difficulty = 'normal';
  out.settings.detail = out.settings.detail >= 1 ? 1 : 0.7;
  for (const k of ['music', 'sfx']) out.settings[k] = Math.min(1, Math.max(0, out.settings[k]));
  if (!GRAPHICS[out.settings.graphics]) out.settings.graphics = 'balanced';
  if (!['slow', 'normal', 'fast'].includes(out.settings.text)) out.settings.text = 'normal';
  return out;
}

export function loadSave(chapters) {
  return checkSave(slot.read(), chapters);
}

export function writeSave(save) {
  return slot.write(save);
}

/** A story begun again from the start: the chapters and choices forgotten, who was met and the settings kept. */
export function restartStory(save) {
  const fresh = freshSave();
  save.chapter = fresh.chapter;
  save.finished = [];
  save.flags = {};
  save.mercy = 0;
  save.cuts = 0;
  return save;
}
