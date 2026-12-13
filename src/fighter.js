/**
 * One fighter: a body from the cast (the engine's human or robot) with a blade in hand, and what it
 * is doing. Both players and the computer drive a fighter the same way, by an intent each frame:
 *
 *     { mx, mz,               // where to move on the ground, world x and z (length 0..1)
 *       light, heavy, kick, art, dodge, taunt,   // buttons pressed this frame
 *       block }               // the guard held
 *
 * The fighter keeps facing whoever it fights and moves on its feet in its stance (footwork laid
 * over the engine's stance clip). Its moves are the engine's: a swing or a fighting move, played as
 * the `attack` clip over the move's time, crossfaded in and out so nothing snaps. Where its blade
 * (or foot) is, and where its body is to be struck, are read off the posed skeleton every frame
 * (combat.js decides what that means).
 */
import { MOVES, ART, windowsOf } from './moves.js';

/** Seconds of each state that runs on a clock. */
export const TIMES = Object.freeze({
  dodge: 0.38, dodgeSafe: [0.02, 0.28], parry: 0.2, stagger: 1.0, recoil: 0.75,
  fall: 0.75, lie: 0.55, rise: 0.85, taunt: 1.6, guardRegen: 1.0,
});

/** How fast each state is crossfaded into, seconds. */
const FADE = { attack: 0.11, hit: 0.1, block: 0.11, dodge: 0.1, scene: 0.3, default: 0.18 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const angleTo = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/**
 * Footwork, laid over the stance (the engine runs it after the clip, as `style.after`): the feet
 * stepping the way the fighter goes, lifted in turn, the knees bending to it, the hips bobbing; a
 * dodge is a low, leaning hop.
 */
function footwork(k, state) {
  const sh = state.shuffle;
  if (sh && sh.amount > 0.01) {
    const { forward: f, side: s, phase, amount: a } = sh;
    for (const [S, off] of [['L', 0], ['R', Math.PI]]) {
      const c = Math.cos(phase + off), lift = Math.max(0, Math.sin(phase + off)) * a;
      k.turn(`thigh${S}`, -lift * 0.5 - f * c * 0.26 * a, 0, s * c * 0.16 * a);
      k.turn(`shin${S}`, lift * 0.85, 0, 0);
      k.turn(`foot${S}`, -lift * 0.25, 0, 0);
    }
    k.move('hips', 0, -0.018 * a * Math.abs(Math.sin(phase)), 0);
    k.turn('spine', f * 0.04 * a, 0, -s * 0.04 * a);
  }
  const dg = state.dodge;
  if (dg) {
    const u = Math.sin(Math.PI * clamp(dg.u, 0, 1));
    k.move('hips', 0, -0.12 * u, 0);
    k.turn('spine', -dg.forward * 0.25 * u, 0, -dg.side * 0.35 * u);
    k.turn('chest', -dg.forward * 0.12 * u, 0, -dg.side * 0.15 * u);
    for (const S of ['L', 'R']) { k.turn(`thigh${S}`, -0.35 * u, 0, 0); k.turn(`shin${S}`, 0.7 * u, 0, 0); k.turn(`foot${S}`, -0.3 * u, 0, 0); }
  }
}

/**
 * @param GFX     the engine's gfx module
 * @param def     the character (cast.js)
 * @param body    its built body (createHuman or createRobot)
 * @param weapon  its blade (blades.js: buildBlade); a pair (twin knives) carries the left hand's as `offhand`;
 *                bare hands (`fists`) hold nothing, and strike with the forearms
 */
export function createFighter(GFX, def, body, weapon) {
  const root = new GFX.Group();
  root.name = `fighter ${def.id}`;
  root.add(body.group);
  if (!weapon.fists) body.hold(weapon);
  if (weapon.offhand) body.hold(weapon.offhand, { hand: 'L' });
  body.group.traverse((o) => { if (o.isMesh && !/hair|beard|brow/.test(o.name)) { o.castShadow = true; o.receiveShadow = true; } });
  for (const w of [weapon, weapon.offhand]) w?.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  const sk = body.skeleton;
  const pivot = (n) => sk.pivots[sk.index.get(n)];
  const blade = weapon.stats;
  // How far its moves land, against a sword's (a knife's come in close).
  const reach = blade?.reach ?? 1;
  const v = new GFX.Vector3();

  const f = {
    def, body, weapon, root, blade, reach,
    x: 0, z: 0, yaw: 0, vx: 0, vz: 0,
    health: 100, maxHealth: 100, guard: 100, edge: 0,
    state: 'idle', since: 0, clock: Math.random() * 10,
    move: null, queued: null, chain: 0, art: null,
    gait: 0, pace: 0, side: 0, forward: 0,
    blockSince: 9, lastHurt: 9, guardRest: 0,
    dodgeDir: [0, 0], dodgeLocal: [0, 0],
    hits: 0, struck: false, counter: false,
    shown: null, from: null, fade: 1, fadeTime: FADE.default,
    cut: null, victim: false,
    /** Where the blade (or foot) was last frame and is now, in the world: [base, tip] of each (and the left hand's, a pair's). */
    strikeWas: null, strikeNow: null, strikeWasL: null, strikeNowL: null,
    strikePaths: null,

    place(x, z, yaw) { f.x = x; f.z = z; f.yaw = yaw; f.vx = f.vz = 0; },

    /** Back to the start of a round: whole, guard up, Edge kept from the last (as the genre does). */
    reset(keepEdge = true) {
      f.maxHealth = Math.round(140 * (def.health / 100));
      f.health = f.maxHealth;
      f.guard = 100;
      if (!keepEdge) f.edge = 0;
      f.move = f.queued = f.art = f.cut = null;
      f.victim = false;
      f.to('idle');
    },

    to(state) {
      if (f.state !== state || state === 'attack' || state === 'hit') { f.state = state; f.since = 0; }
    },

    /**
     * In a scene: does `act` until given another: `{ clip, dur?, to?, t?, stance?, bow?, attack?, speaking?, yell?,
     * dance?, hand?, speed? }` (a clip of the engine's human; over `dur` seconds its t runs from 0 to `to`).
     */
    perform(act) {
      f.acting = { ...act, n: (f.acting?.n ?? 0) + 1 };
      f.state = 'scene';
      f.since = 0;
    },

    get busy() { return !['idle', 'block'].includes(f.state); },
    get down() { return ['down', 'rise', 'ko', 'kneel', 'fallen'].includes(f.state); },
    get safe() {
      if (f.state === 'dodge') return f.since >= TIMES.dodgeSafe[0] && f.since <= TIMES.dodgeSafe[1];
      return ['down', 'rise', 'ko', 'kneel', 'fallen', 'win', 'cut', 'intro'].includes(f.state);
    },

    /** Starts move `id` (`art`: as part of an Edge Art). */
    attack(id, { art = false, foe = null, chain = 0 } = {}) {
      const m = MOVES[id];
      if (!m) return;
      const speed = (blade?.speed ?? 1) * (art ? ART.speed : 1);
      // A short weapon lands nearer, and darts further in to get there (a kick reaches as far as the leg does).
      const at = m.kick ? m.reach : m.reach * reach, dart = m.kick ? m.step : m.step + (m.reach - at);
      const dist = foe ? Math.hypot(foe.x - f.x, foe.z - f.z) : at;
      // When it can land (twice, a one-two with a weapon in each hand), and so when the next may follow it.
      const windows = windowsOf(m, !!weapon.offhand);
      const cancel = Math.max(m.cancel, windows[windows.length - 1].to + 0.04);
      f.move = { id, def: m, art, time: m.time / speed, t: 0, landed: false, hits: windows.map(() => false), windows, cancel, chain, step: clamp(dist - at, -(m.back ?? 0.25), dart) };
      f.queued = null;
      f.to('attack');
    },

    /** Starts the Edge Art: its moves one after another. */
    startArt(foe) {
      f.edge = 0;
      f.art = { list: def.art.slice(1) };
      f.attack(def.art[0], { art: true, foe });
    },

    /** The world points of the body to be struck: the trunk (hips to the top of the head) and the legs. */
    hurt() {
      const m = body.group.matrixWorld;
      const at = (bone, p) => new GFX.Vector3(...body.point(bone, p)).applyMatrix4(m);
      const hips = at('hips', pivot('hips'));
      const head = pivot('head');
      const top = at('head', [head[0], head[1] + 0.16, head[2]]);
      const kl = at('shinL', pivot('shinL')), kr = at('shinR', pivot('shinR'));
      const knees = kl.clone().add(kr).multiplyScalar(0.5);
      const r = def.kind === 'robot' && def.build === 'heavy' ? 0.24 : 0.2;
      return [{ a: hips, b: top, r }, { a: knees, b: hips, r: r * 0.85 }];
    },

    /**
     * Where it strikes from now: the blade from above the guard to the point (the left hand's, `hand` 'L'),
     * a bare `hand`'s forearm from the elbow to the knuckles, or, kicking, the leg from knee to toes.
     */
    strike(hand = 'R') {
      if (f.move?.def.kick || f.move?.def.leg) {
        const m = body.group.matrixWorld;
        const at = (bone, p) => new GFX.Vector3(...body.point(bone, p)).applyMatrix4(m);
        const fl = at('footL', pivot('footL')), fr = at('footR', pivot('footR'));
        const S = fl.y > fr.y ? 'L' : 'R';
        const toes = pivot(`toes${S}`);
        return [at(`shin${S}`, pivot(`shin${S}`)), at(`toes${S}`, [toes[0], toes[1], toes[2] + 0.06])];
      }
      if (weapon.fists) {
        const m = body.group.matrixWorld;
        return [new GFX.Vector3(...body.point(`fore${hand}`, pivot(`fore${hand}`))).applyMatrix4(m), new GFX.Vector3(...body.point(`hand${hand}`, pivot(`middle1${hand}`))).applyMatrix4(m)];
      }
      const w = hand === 'L' && weapon.offhand ? weapon.offhand : weapon, m = w.group.matrixWorld;
      return [v.set(0, w.strike.base, 0).applyMatrix4(m).clone(), v.set(w.strike.tipX ?? 0, w.strike.tip, 0).applyMatrix4(m).clone()];
    },

    /** Where the point of the blade is, in the world (for sparks and the trail; the right fist, bare-handed). */
    tip() {
      if (weapon.fists) return f.strike('R')[1];
      return v.set(weapon.strike.tipX ?? 0, weapon.strike.tip, 0).applyMatrix4(weapon.group.matrixWorld).clone();
    },
  };

  /** What the state calls for from the engine this frame. */
  function clipState() {
    const T = f.clock, stance = def.stance;
    switch (f.state) {
      case 'attack': return { clip: 'attack', t: clamp(f.move.t, 0, 1), time: T, attack: f.move.def.attack, stance };
      case 'cut': {
        const step = f.cut.steps[f.cut.i];
        if (step.bow) return { clip: 'bow', t: clamp(f.cut.t, 0, 1), time: T, bow: step.bow };
        return { clip: 'attack', t: clamp(f.cut.t, 0, 1), time: T, attack: step.attack, stance: step.stance ?? stance };
      }
      case 'block': case 'blockstun': {
        // The guard: the parry held at its widest (bare-handed, the forearm raised over the head), pressed back a little when a blow is taken on it.
        const give = f.state === 'blockstun' ? Math.sin(Math.PI * clamp(f.since / f.stun, 0, 1)) * 0.06 : 0;
        return weapon.fists ? { clip: 'attack', t: 0.46 - give, time: T, attack: 'high-block', stance } : { clip: 'attack', t: 0.32 - give, time: T, attack: 'parry', stance };
      }
      case 'hit': return { clip: 'hit', t: clamp(f.since / Math.max(0.3, f.stun * 1.3), 0, 1), time: T };
      case 'stagger': return { clip: 'hit', t: clamp(0.08 + 0.25 * (f.since / f.stun), 0, 0.33), time: T };
      case 'down': return { clip: 'ko', t: 0.75 * smooth(f.since / TIMES.fall), time: T };
      case 'rise': return { clip: 'ko', t: 0.75 * (1 - smooth((f.since - TIMES.fall - TIMES.lie) / TIMES.rise)), time: T };
      case 'ko': case 'fallen': return { clip: 'ko', t: clamp(f.state === 'fallen' ? 0.3 + 0.7 * smooth(f.since / 0.9) : f.since / 1.3, 0, 1), time: T };
      case 'kneel': return { clip: 'ko', t: 0.3 * smooth(f.since / 0.6), time: T };
      case 'win': return { clip: 'win', t: clamp(f.since / 1.6, 0, 1), time: T };
      // Squaring up: a bow in the dojo (rei, or the fist-to-palm salute); in the street, a yell.
      case 'intro': return f.introAct === 'yell' ? { clip: 'yell', t: f.since, time: T, speaking: true, yell: true }
        : f.introAct === 'stance' ? { clip: 'stance', time: T, stance }
          : { clip: 'bow', t: clamp(f.since / 1.8, 0, 1), time: T, bow: f.introAct ?? 'salute' };
      // In a scene: whatever the scene has them do (`perform`), `t` run over `dur` seconds (to `to`), or held.
      case 'scene': {
        const a = f.acting ?? { clip: 'idle' };
        const t = a.dur ? (a.to ?? 1) * clamp(f.since / a.dur, 0, 1) : a.t ?? 0;
        return { ...a, t, time: T, stance: a.stance ?? stance, key: a.n };
      }
      case 'taunt': return { clip: 'yell', t: f.since, time: T, speaking: true, yell: true };
      case 'dodge': return { clip: 'stance', time: T, stance, dodge: { u: f.since / TIMES.dodge, forward: f.dodgeLocal[1], side: f.dodgeLocal[0] } };
      default: return { clip: 'stance', time: T, stance, shuffle: { forward: f.forward, side: f.side, phase: f.gait, amount: clamp(f.pace, 0, 1) } };
    }
  }

  const style = { stance: def.stance, attack: 'slash', after: footwork };

  let posedMove = null;
  // The paired slash travels in a tight arc: the chord between rendered frames can miss
  // a contact the animated knife actually makes. Sample the animation, only in its hit windows.
  function sampleSlash(now, old, dt) {
    const move = f.move;
    if (move?.def.attack !== 'slash' || move.windows.length !== 2) return null;
    const start = posedMove === move ? old.t : 0;
    const span = now.t - start;
    if (span <= 0) return null;
    const x = root.position.x, z = root.position.z, yaw = root.rotation.y;
    const turn = angleTo(yaw, f.yaw);
    return move.windows.map((w, index) => {
      if (move.hits[index]) return [];
      const from = Math.max(start, w.from), to = Math.min(now.t, w.to);
      if (from > to) return [];
      const steps = Math.max(1, Math.ceil((to - from) / 0.016));
      return Array.from({ length: steps + 1 }, (_, i) => {
        const t = from + (to - from) * i / steps;
        const mix = (t - start) / span;
        body.pose({ ...now, t, time: now.time - dt * (1 - mix) });
        root.position.set(x + (f.x - x) * mix, 0, z + (f.z - z) * mix);
        root.rotation.y = yaw + turn * mix;
        root.updateMatrixWorld(true);
        return f.strike(w.hand);
      });
    });
  }

  /** Poses the body for this frame, crossfading from the last state's clip into this one's. */
  f.pose = (dt) => {
    f.clock += dt;
    const now = clipState();
    const changed = f.shown && (f.shown.clip !== now.clip || f.shown.attack !== now.attack || f.shown.bow !== now.bow || f.shown.key !== now.key || (now.clip === 'attack' && now.t < f.shown.t - 0.2));
    if (changed) {
      // From the pose as it is on the screen (a human keeps it: freeze), so a move cut in on another never snaps.
      if (body.freeze) body.freeze();
      f.from = body.freeze ? 'frozen' : f.shown;
      f.fade = 0;
      f.fadeTime = FADE[f.state] ?? FADE.default;
      // A weapon in each hand strikes early, the right hand's first: all the way into its swing by then, not still blending in short of it.
      if (f.state === 'attack' && f.move?.windows.length > 1) f.fadeTime = Math.min(f.fadeTime, 0.7 * f.move.windows[0].from * f.move.time);
    }
    body.setStyle(style);
    f.strikePaths = f.state === 'attack' ? sampleSlash(now, f.shown, dt) : null;
    posedMove = f.state === 'attack' ? f.move : null;
    f.shown = now;
    f.fade = Math.min(f.fadeTime, f.fade + dt);
    const mix = smooth(f.fade / f.fadeTime);
    body.pose(mix < 1 && f.from ? { ...now, from: f.from, mix } : now);
    root.position.set(f.x, 0, f.z);
    root.rotation.y = f.yaw;
    root.updateMatrixWorld(true);
    const striking = f.state === 'attack' || f.state === 'cut';
    f.strikeWas = f.strikeNow;
    f.strikeNow = striking ? f.strike() : null;
    if (weapon.offhand || weapon.fists) {
      f.strikeWasL = f.strikeNowL;
      f.strikeNowL = striking && !f.move?.def.kick && !f.move?.def.leg ? f.strike('L') : null;
    }
  };

  /**
   * Aim: a punch or a kick lands where that fist or foot is in the stance, off to one side of the line
   * the fighter faces down, so each is turned into over its wind-up, by as much as it lands off that
   * line (`aims`, radians). Read once, here, by posing each at the middle of where it lands.
   */
  const aims = {};
  for (const id of new Set([...def.chain, def.heavy, def.kick, ...def.art])) {
    const m = MOVES[id];
    if (!m || !(m.kick || m.leg || m.fist || m.aim)) continue;
    const [w] = windowsOf(m);
    f.move = { def: m };
    body.setStyle({ ...style, attack: m.attack });
    // (Read where the strike is at its most, `aimAt`, where the middle of its window would turn him wrong: an elbow swung across.)
    body.pose({ clip: 'attack', t: m.aimAt ?? (w.from + w.to) / 2, time: 0, attack: m.attack, stance: def.stance });
    root.updateMatrixWorld(true);
    const [, tip] = f.strike(w.hand);
    // (A bat's swing is a quarter turn off the line he faces down: it may be turned into as far as that.)
    const most = m.aim ? 1.4 : 0.7;
    aims[id] = Math.max(-most, Math.min(most, -Math.atan2(tip.x, tip.z)));
  }
  f.move = null;
  f.aims = aims;

  return f;
}

/**
 * Runs fighter `f`'s state for `dt` seconds on `intent`, facing `foe`. `events(name, data)` is told
 * what happens (a swing starting, a dodge) for sound and the screen.
 */
export function stepFighter(f, dt, intent, foe, events = () => {}) {
  f.since += dt;
  f.blockSince += dt;
  f.lastHurt += dt;
  const dx = foe.x - f.x, dz = foe.z - f.z, dist = Math.hypot(dx, dz) || 1e-6;
  // (A punch or kick is turned into, quickly, over its wind-up: fighter.aims.)
  const aim = f.state === 'attack' ? f.aims[f.move.id] ?? 0 : 0;
  const facing = Math.atan2(dx, dz) + aim;
  const turnRate = f.state === 'attack' ? (f.move.t < f.move.windows[0].from * 0.8 ? (aim ? 20 : 7) : 0.6) : f.state === 'idle' || f.state === 'block' ? 14 : 3;
  if (!f.down && f.state !== 'cut') f.yaw += angleTo(f.yaw, facing) * (1 - Math.exp(-turnRate * dt));

  // The guard comes back when it is not being leaned on.
  if (f.state !== 'block' && f.state !== 'blockstun') {
    f.guardRest += dt;
    if (f.guardRest > TIMES.guardRegen) f.guard = Math.min(100, f.guard + 22 * dt);
  } else f.guardRest = 0;

  // Being driven back.
  f.x += f.vx * dt; f.z += f.vz * dt;
  const drag = Math.exp(-7 * dt);
  f.vx *= drag; f.vz *= drag;

  let moving = 0;
  const ready = f.state === 'idle' || f.state === 'block';
  if (ready && !foe.down) {
    if (intent.art && f.edge >= 100) { f.startArt(foe); events('art', f); }
    else if (intent.light) { f.chain = 0; f.attack(f.def.chain[0], { foe }); events('swing', f); }
    else if (intent.heavy) { f.attack(f.def.heavy, { foe, chain: 9 }); events('swing', f); }
    else if (intent.kick) { f.attack(f.def.kick, { foe }); events('kick', f); }
    else if (intent.dodge) {
      let [ax, az] = [intent.mx, intent.mz];
      if (Math.hypot(ax, az) < 0.2) { ax = -dx / dist; az = -dz / dist; }
      const l = Math.hypot(ax, az) || 1;
      f.dodgeDir = [ax / l, az / l];
      // In the fighter's own terms: + side is to its left, + forward toward the foe.
      const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      f.dodgeLocal = [f.dodgeDir[0] * c - f.dodgeDir[1] * s, f.dodgeDir[0] * s + f.dodgeDir[1] * c];
      f.to('dodge');
      events('dodge', f);
    } else if (intent.taunt && f.state === 'idle') { f.to('taunt'); events('taunt', f); }
  }

  switch (f.state) {
    case 'idle':
    case 'block': {
      if (intent.block && f.state === 'idle') { f.to('block'); f.blockSince = 0; }
      if (!intent.block && f.state === 'block') f.to('idle');
      const speed = (f.state === 'block' ? 0.45 : 1) * 1.7 * f.def.speed;
      const l = Math.hypot(intent.mx, intent.mz);
      if (l > 0.05) {
        // Toward the foe a little slower than across, and backing off slower still.
        const ux = intent.mx / Math.max(1, l), uz = intent.mz / Math.max(1, l);
        const toward = (ux * dx + uz * dz) / dist;
        const k = toward < 0 ? 0.78 : 1;
        f.x += ux * speed * k * dt; f.z += uz * speed * k * dt;
        moving = Math.min(1, l);
        const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
        const side = ux * c - uz * s, fwd = ux * s + uz * c;
        f.side += (side - f.side) * (1 - Math.exp(-10 * dt));
        f.forward += (fwd - f.forward) * (1 - Math.exp(-10 * dt));
      }
      break;
    }
    case 'attack': {
      const m = f.move;
      const was = m.t;
      m.t += dt / m.time;
      const d = m.def;
      // Closing (or giving) ground over the wind-up (to the first strike, with a weapon in each hand):
      // all of it by then, however few frames that is.
      const open = m.windows[0].from;
      if (was < open) {
        const k = (Math.min(m.t, open) - was) / open;
        f.x += Math.sin(f.yaw) * m.step * k; f.z += Math.cos(f.yaw) * m.step * k;
      }
      // Another button in the recovery chains on; an Edge Art runs its own moves.
      if (m.t > d.active[0]) {
        if (intent.light) f.queued = 'light';
        else if (intent.heavy) f.queued = 'heavy';
        else if (intent.kick) f.queued = 'kick';
      }
      if (m.t >= m.cancel) {
        if (f.art?.list.length) { f.attack(f.art.list.shift(), { art: true, foe }); events('swing', f); break; }
        if (f.art) f.art = null;
        if (f.queued === 'light' && f.chain < f.def.chain.length - 1 && m.chain < 9) { f.chain++; const c = f.chain; f.attack(f.def.chain[c], { foe, chain: c }); events('swing', f); break; }
        if (f.queued === 'heavy' && m.chain < 9) { f.attack(f.def.heavy, { foe, chain: 9 }); events('swing', f); break; }
        if (f.queued === 'kick' && !d.kick) { f.attack(f.def.kick, { foe, chain: 9 }); events('kick', f); break; }
      }
      if (m.t >= 1) { f.move = null; f.art = null; f.to(intent.block ? 'block' : 'idle'); if (f.state === 'block') f.blockSince = 9; }
      break;
    }
    case 'dodge': {
      const u = f.since / TIMES.dodge;
      const speed = 1.35 / TIMES.dodge * 1.6 * (1 - u) * f.def.speed;
      f.x += f.dodgeDir[0] * speed * dt; f.z += f.dodgeDir[1] * speed * dt;
      if (u >= 1) f.to('idle');
      break;
    }
    case 'hit': if (f.since >= f.stun) f.to('idle'); break;
    case 'blockstun': if (f.since >= f.stun) f.to(intent.block ? 'block' : 'idle'); break;
    case 'stagger': if (f.since >= f.stun) f.to('idle'); break;
    case 'down':
      if (f.since >= TIMES.fall) { f.state = 'rise'; }
      break;
    case 'rise': if (f.since >= TIMES.fall + TIMES.lie + TIMES.rise) f.to('idle'); break;
    case 'taunt': if (f.since >= TIMES.taunt) { f.to('idle'); f.edge = Math.min(100, f.edge + 8); } break;
    case 'intro': break;
    default: break;
  }

  // The feet: stepping as fast as it goes.
  f.pace += (moving - f.pace) * (1 - Math.exp(-9 * dt));
  f.gait += dt * (5 + 6 * f.pace) * f.pace;
}

/** Keeps two fighters from standing in each other, and both in the ring (`radius` about the middle). */
export function separate(a, b, radius) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
  const need = a.down || b.down ? 0.55 : 0.72;
  if (d > 1e-4 && d < need) {
    const push = (need - d) / 2 / d;
    a.x -= dx * push; a.z -= dz * push;
    b.x += dx * push; b.z += dz * push;
  }
  for (const f of [a, b]) {
    const r = Math.hypot(f.x, f.z);
    if (r > radius) { f.x *= radius / r; f.z *= radius / r; }
  }
}
