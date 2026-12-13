/**
 * What a fighter can do, as the engine's human performs it. Each move names the engine's attack
 * (a swing from people/human/motion.js or a fighting move from people/human/martial.js) and says
 * how it plays in a fight:
 *
 * - `time`: seconds the whole move takes at speed 1 (the clip's t runs 0..1 over it).
 * - `active`: the part of t in which the blade (or the foot) can land. When in it it does land is
 *   up to where the blade actually is (combat.js): they were read off each move's real path
 *   (tools/probe.mjs), so a step to the side can make a cut miss.
 * - `reach`: how far apart (middle to middle, meters) the move lands best; `step`: how far the
 *   fighter may close in over the wind-up to get there (and `back`, give ground).
 * - `damage`, `guard` (what it takes off a block's guard meter), `stun` (seconds the one hit
 *   reels), `push` (meters they are driven back), `down` (it knocks them off their feet).
 * - `cancel`: from when in t the next move of a chain may follow.
 * - `kind`: 'light', 'heavy', 'kick' (cannot be blocked: it breaks a guard) or 'art'.
 *
 * The bare-handed moves (`fist`) strike with a forearm, elbow to knuckles: `hand` says which. A
 * `leg` move strikes with the leg as a kick does, but is a heavy, and a guard takes it.
 */
export const MOVES = {
  slash: { attack: 'slash', time: 0.62, active: [0.27, 0.42], reach: 1.4, step: 0.35, damage: 7, guard: 12, stun: 0.34, push: 0.18, cancel: 0.5 },
  thrust: { attack: 'thrust', time: 0.56, active: [0.25, 0.38], reach: 1.45, step: 0.4, damage: 6, guard: 10, stun: 0.3, push: 0.22, cancel: 0.46 },
  sweep: { attack: 'sweep', time: 0.68, active: [0.25, 0.4], reach: 1.4, step: 0.35, damage: 8, guard: 13, stun: 0.36, push: 0.2, cancel: 0.52 },
  rising: { attack: 'rising', time: 0.66, active: [0.24, 0.4], reach: 1.2, step: 0.4, damage: 8, guard: 12, stun: 0.38, push: 0.18, cancel: 0.52 },
  men: { attack: 'men', time: 0.72, active: [0.24, 0.38], reach: 1.2, step: 0.45, damage: 9, guard: 14, stun: 0.38, push: 0.2, cancel: 0.54 },
  chop: { attack: 'chop', time: 0.92, active: [0.33, 0.5], reach: 1.15, step: 0.45, damage: 14, guard: 30, stun: 0.55, push: 0.4, cancel: 0.7, heavy: true },
  smite: { attack: 'smite', time: 0.96, active: [0.3, 0.45], reach: 1.25, step: 0.45, damage: 15, guard: 32, stun: 0.55, push: 0.45, cancel: 0.72, heavy: true },
  lunge: { attack: 'lunge', time: 1.0, active: [0.28, 0.66], reach: 1.6, step: 0.3, damage: 13, guard: 26, stun: 0.5, push: 0.5, cancel: 0.75, heavy: true },
  riposte: { attack: 'riposte', time: 1.1, active: [0.4, 0.76], reach: 1.6, step: 0.3, damage: 13, guard: 26, stun: 0.5, push: 0.5, cancel: 0.8, heavy: true },
  whirl: { attack: 'whirl', time: 1.15, active: [0.34, 0.68], reach: 1.3, step: 0.4, damage: 14, guard: 30, stun: 0.5, push: 0.5, cancel: 0.8, heavy: true },
  'front-kick': { attack: 'front-kick', time: 0.7, active: [0.22, 0.55], reach: 0.8, step: 0.7, damage: 5, guard: 0, stun: 0.6, push: 0.55, cancel: 0.7, kick: true },
  'side-kick': { attack: 'side-kick', time: 0.75, active: [0.22, 0.6], reach: 0.8, step: 0.7, damage: 6, guard: 0, stun: 0.6, push: 0.65, cancel: 0.72, kick: true },
  'back-kick': { attack: 'back-kick', time: 0.85, active: [0.3, 0.7], reach: 0.95, step: 0.6, damage: 7, guard: 0, stun: 0.65, push: 0.7, cancel: 0.78, kick: true },
  // A bat's, from the batter's stance (windows read off the barrel's real path: HEAD=0.3 tools/probe.mjs createBaseballBat). `aim`: the swing goes
  // through the plate, off to the side of the line he faces down, so he is turned into it over the wind-up, as for a kick.
  bunt: { attack: 'bunt', time: 0.52, active: [0.4, 0.56], reach: 1.0, step: 0.4, damage: 6, guard: 10, stun: 0.3, push: 0.15, cancel: 0.5, aim: true },
  swing: { attack: 'swing', time: 0.78, active: [0.38, 0.54], reach: 1.1, step: 0.4, damage: 10, guard: 16, stun: 0.4, push: 0.3, cancel: 0.62, aim: true },
  homer: { attack: 'swing', time: 1.06, active: [0.38, 0.54], reach: 1.1, step: 0.45, damage: 17, guard: 34, stun: 0.6, push: 0.8, cancel: 0.76, heavy: true, aim: true },
  // Bare hands (windows read off the real fighters: tools/windows.mjs). `fist` strikes with a forearm, elbow to
  // knuckles, the hand named; `leg` is a heavy thrown with the leg, as a kick is, that a guard still takes.
  jab: { attack: 'jab', time: 0.42, active: [0.14, 0.34], reach: 1.0, step: 0.5, damage: 6, guard: 9, stun: 0.3, push: 0.12, cancel: 0.4, fist: true, hand: 'L' },
  cross: { attack: 'cross', time: 0.5, active: [0.2, 0.42], reach: 0.8, step: 0.55, damage: 8, guard: 12, stun: 0.34, push: 0.2, cancel: 0.5, fist: true, hand: 'R' },
  hook: { attack: 'hook', time: 0.55, active: [0.12, 0.34], reach: 0.85, step: 0.5, damage: 9, guard: 14, stun: 0.38, push: 0.24, cancel: 0.55, fist: true, hand: 'L' },
  uppercut: { attack: 'uppercut', time: 0.56, active: [0.22, 0.44], aimAt: 0.3, reach: 0.5, step: 0.9, damage: 10, guard: 15, stun: 0.42, push: 0.22, cancel: 0.56, fist: true, hand: 'R' },
  elbow: { attack: 'elbow', time: 0.52, active: [0.2, 0.44], aimAt: 0.28, reach: 0.5, step: 0.85, damage: 10, guard: 16, stun: 0.4, push: 0.26, cancel: 0.54, fist: true, hand: 'R' },
  palm: { attack: 'palm', time: 0.5, active: [0.22, 0.44], reach: 0.85, step: 0.55, damage: 8, guard: 13, stun: 0.36, push: 0.3, cancel: 0.5, fist: true, hand: 'R' },
  // Karate's own, from the front stance: its punches and kick are shorter than a boxer's, so each is a lunge in,
  // the back foot driving (oi-zuki the lead hand, gyaku-zuki the rear, shotei the palm-heel, mae-geri the front kick).
  'oi-zuki': { attack: 'jab', time: 0.5, active: [0.16, 0.38], reach: 0.6, step: 0.85, damage: 7, guard: 10, stun: 0.32, push: 0.16, cancel: 0.46, fist: true, hand: 'L' },
  'gyaku-zuki': { attack: 'cross', time: 0.52, active: [0.2, 0.42], reach: 0.72, step: 0.7, damage: 8, guard: 12, stun: 0.34, push: 0.2, cancel: 0.5, fist: true, hand: 'R' },
  shotei: { attack: 'palm', time: 0.5, active: [0.22, 0.44], reach: 0.72, step: 0.7, damage: 8, guard: 13, stun: 0.36, push: 0.3, cancel: 0.5, fist: true, hand: 'R' },
  // and its heavy: the reverse punch with everything behind it, the hip turned through (the dojo's ichigeki, one blow).
  seiken: { attack: 'cross', time: 0.82, active: [0.2, 0.44], reach: 0.72, step: 0.95, damage: 15, guard: 30, stun: 0.55, push: 0.55, cancel: 0.72, heavy: true, fist: true, hand: 'R' },
  'mae-geri': { attack: 'front-kick', time: 0.72, active: [0.24, 0.56], reach: 0.55, step: 0.9, damage: 6, guard: 0, stun: 0.6, push: 0.55, cancel: 0.7, kick: true },
  // A street fighter's big swing: the hook, thrown from the heels and slow to come back.
  haymaker: { attack: 'hook', time: 0.86, active: [0.14, 0.36], reach: 0.6, step: 0.9, damage: 14, guard: 26, stun: 0.5, push: 0.4, cancel: 0.74, heavy: true, fist: true, hand: 'L' },
  // The heavies with the hands: the palm-heel driven through, the elbow turned through with the whole body, the knife-hand.
  'palm-heel': { attack: 'palm', time: 0.84, active: [0.22, 0.46], reach: 0.85, step: 0.55, damage: 15, guard: 30, stun: 0.55, push: 0.6, cancel: 0.74, heavy: true, fist: true, hand: 'R' },
  'elbow-smash': { attack: 'elbow', time: 0.82, active: [0.2, 0.46], aimAt: 0.28, reach: 0.5, step: 0.85, damage: 16, guard: 32, stun: 0.55, push: 0.45, cancel: 0.72, heavy: true, fist: true, hand: 'R' },
  'knife-hand': { attack: 'shuto', time: 0.9, active: [0.26, 0.5], reach: 0.75, step: 0.6, damage: 16, guard: 32, stun: 0.56, push: 0.45, cancel: 0.76, heavy: true, fist: true, hand: 'R' },
  // The kicks a guard can't stop.
  roundhouse: { attack: 'roundhouse', time: 0.78, active: [0.26, 0.58], reach: 0.8, step: 0.65, damage: 7, guard: 0, stun: 0.62, push: 0.6, cancel: 0.74, kick: true },
  knee: { attack: 'knee', time: 0.62, active: [0.22, 0.52], reach: 0.4, step: 0.95, damage: 6, guard: 0, stun: 0.55, push: 0.45, cancel: 0.62, kick: true },
  // The spinning back kick, as a heavy.
  'spin-kick': { attack: 'back-kick', time: 1.0, active: [0.4, 0.68], reach: 1.1, step: 0.45, damage: 17, guard: 34, stun: 0.6, push: 0.7, cancel: 0.8, heavy: true, leg: true },
};

/** The swings that, with a weapon in each hand, come as a one-two: the right, then the left the same way. */
export const ONE_TWO = new Set(['slash', 'thrust', 'chop', 'smite']);

/**
 * When in its t move `d` can land, and with which hand: `[{ from, to, hand, share }]` (`share`: how much of its
 * damage a hit there does). A one-two (`pair`: a weapon in each hand) lands twice: the engine plays the right's
 * swing over the first two-thirds of the clip and the left's, the same swing mirrored, over the last two-thirds.
 */
export function windowsOf(d, pair = false) {
  const [a, b] = d.active;
  if (!pair || !ONE_TWO.has(d.attack)) return [{ from: a, to: b, hand: d.hand ?? 'R', share: 1 }];
  return [{ from: 0.65 * a, to: 0.65 * b, hand: 'R', share: 0.75 }, { from: 0.35 + 0.65 * a, to: 0.35 + 0.65 * b, hand: 'L', share: 0.75 }];
}

/** How much more an Edge Art's moves hurt, and that no guard stops them. */
export const ART = Object.freeze({ damage: 1.6, speed: 1.1 });

/**
 * The Final Cuts: what the winner does to end it, the one beaten on their knees. Each is a list of
 * steps, `{ attack, time, stance? }` (or `{ bow, time }`), and `strike`: which step and when in it
 * the one on their knees goes down (none for a bow: they are let up).
 */
export const CUTS = Object.freeze([
  { id: 'bow', name: 'The Bow', cost: 0, blurb: 'A bow, and you let them up. Gracious.', steps: [{ bow: 'rei', time: 2.2 }], spare: true },
  { id: 'salute', name: 'The Salute', cost: 250, blurb: 'Fist to palm. Respect, with an edge.', steps: [{ bow: 'salute', time: 1.8 }], spare: true },
  { id: 'men', name: 'Head Cut', cost: 450, blurb: 'Straight down, from as high as it goes.', steps: [{ attack: 'men', time: 1.1, stance: 'jodan' }, { attack: 'chiburi', time: 1.2, stance: 'kendo' }], strike: [0, 0.3] },
  { id: 'whirl', name: 'Whirlwind', cost: 800, blurb: 'One full turn, the blade out level.', steps: [{ attack: 'whirl', time: 1.5, stance: 'hasso' }], strike: [0, 0.6] },
  { id: 'iaido', name: 'Iaido', cost: 1300, blurb: 'Drawn, cut, shaken clean and put away before they fall.', steps: [{ attack: 'nukitsuke', time: 0.9, stance: 'iai' }, { attack: 'chiburi', time: 1.1, stance: 'kendo' }, { attack: 'noto', time: 1.4, stance: 'iai' }], strike: [0, 0.3], late: 1.4 },
  { id: 'riposte', name: 'Last Word', cost: 1700, blurb: 'Parried, then the lunge. A fencer\'s goodbye.', steps: [{ attack: 'riposte', time: 1.6, stance: 'fencing' }], strike: [0, 0.5] },
]);

export const cutById = (id) => CUTS.find((c) => c.id === id) ?? (id === BARE_CUT.id ? BARE_CUT : CUTS[0]);

/** What a Final Cut is with no blade to cut with: a knife-hand, chopped down on the one kneeling (a bow is still a bow). */
export const BARE_CUT = Object.freeze({ id: 'chop', name: 'Knife Hand', steps: [{ attack: 'shuto', time: 1.2, stance: 'karate' }], strike: [0, 0.36], near: 0.8 });

/** The Final Cut fighter `f` makes of `id`. */
export const cutFor = (f, id) => { const c = cutById(id); return f.weapon?.fists && !c.spare ? BARE_CUT : c; };
