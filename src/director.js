/**
 * The director: plays the story's beats (story.js) on the stage. It keeps the cast of the scene
 * (each a fighter body from the roster, doing what it is told: `fighter.perform`), walks them to
 * their marks, points the camera (a wide shot, or close on whoever is talking, keeping to one side
 * of the line between them), and hands the fights and the training to the game (`env`), picking
 * the scene up again where the fight left everyone.
 *
 * A beat is one of:
 *   { scene: placeId, cast: { role: personId | { id, name } }, at: { role: mark | { mark, act, face } } }
 *   { say: role, text, act?, to?, yell? }      a line (the speaker talks; the camera goes to them)
 *   { narrate: text }                          a line with no one saying it (a wide shot)
 *   { act: { role: act }, wait? }              an act from ACTS, or 'strike:<move>'; `wait` for it
 *   { walk: { role: mark }, run? }             walk (or run) them there; waits until all arrive
 *   { face: { role: role | mark | yaw } }      turn them
 *   { enter: { role: [from, to] } }            put them at one mark and walk them to another
 *   { leave: [role, ...] }                     walk them off and out of the scene
 *   { shot: 'wide' | role }                    where the camera is (until the next line moves it)
 *   { wait: seconds }
 *   { choice: [{ text, set?, then? }], who? }  the player chooses; `set` flags; `then` beats follow
 *   { when: condition, then: [beats], else: [beats] }
 *   { set: { flag: value } }
 *   { fight: { you, foe, ...options, win: [beats], lose: [beats] } }
 *   { train: { kind, ... } }
 *   { card: { title, sub, year } }   { music: id }   { fade: 'out' | 'in' }   { end: true }
 * and any beat may carry `if: condition`, to be played only when it holds. A condition is a flag's
 * name (`'!name'` for not), or `{ flag: value }`, or a list of those (all of them).
 */
import { angleTo } from './fighter.js';
import { MOVES } from './moves.js';
import { LENS } from 'madness-engine/stage';
import { APART, route, spot } from './paths.js';

/** Where people stand, by name: [x, z] meters from the middle; the camera's wide shot looks toward −z. */
export const MARKS = Object.freeze({
  center: [0, 0], left: [-1.3, 0], right: [1.3, 0],
  'far-left': [-2.8, 0.4], 'far-right': [2.8, 0.4],
  back: [0, -2.2], 'back-left': [-1.7, -2], 'back-right': [1.7, -2],
  front: [0, 1.8], 'front-left': [-1.6, 1.6], 'front-right': [1.6, 1.6],
  'enter-left': [-9, 0.6], 'enter-right': [9, 0.6], 'enter-back': [0, -8], 'enter-front': [0, 9],
});

/** What people do in a scene: the engine's clips, as `fighter.perform` takes them. */
export const ACTS = Object.freeze({
  idle: { clip: 'idle' },
  stance: { clip: 'stance' },
  seiza: { clip: 'stance', stance: 'seiza' },
  bow: { clip: 'bow', bow: 'rei', dur: 2.0 },
  'deep-bow': { clip: 'bow', bow: 'deep', dur: 2.6 },
  salute: { clip: 'bow', bow: 'salute', dur: 1.8 },
  zarei: { clip: 'bow', bow: 'zarei', dur: 2.8, stance: 'seiza' },
  wave: { clip: 'wave', dur: 2.2 },
  yell: { clip: 'yell', speaking: true, yell: true },
  kneel: { clip: 'ko', dur: 0.6, to: 0.3 },
  fall: { clip: 'ko', dur: 1.3 },
  lie: { clip: 'ko', t: 1 },
  sit: { clip: 'sit', dur: 1, to: 1 },
  win: { clip: 'win', dur: 1.6 },
  dance: { clip: 'dance' },
  think: { clip: 'talk', talk: 0, think: 1 },
  listen: { clip: 'talk', talk: 0, listen: 1 },
  hurt: { clip: 'hit', dur: 0.5 },
});

/** What `name` is as an act: one of ACTS, or 'strike:<move>' (the move, thrown at nobody). */
export function actOf(name) {
  if (typeof name === 'object') return name;
  if (name?.startsWith('strike:')) {
    const m = MOVES[name.slice(7)];
    return m ? { clip: 'attack', attack: m.attack, dur: m.time * 1.15 } : ACTS.idle;
  }
  return ACTS[name] ?? ACTS.idle;
}

/** Act `name` as it is once done (a bow bowed, a kneel knelt): held at its end, not played again. */
const rest = (name) => { const a = actOf(name); return a.dur ? { ...a, dur: 0, t: a.to ?? 1 } : a; };

/** Whether condition `c` holds for `flags`. */
export function holds(c, flags) {
  if (c === undefined || c === null) return true;
  if (Array.isArray(c)) return c.every((x) => holds(x, flags));
  if (typeof c === 'string') return c.startsWith('!') ? !flags[c.slice(1)] : !!flags[c];
  return Object.entries(c).every(([k, v]) => (flags[k] ?? null) === v);
}

const ABORT = Symbol('abort');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const WALK = 1.35, RUN = 3.6;
/** Seconds a walker waits on someone in the way before brushing past them (better that than nobody ever moving). */
const PATIENCE = 5;

/**
 * @param env  what the game lends it:
 *   stage; place(id) (on the stage, returns its def); body(personId) → a fighter from the roster, and
 *   release(fighter); person(id) → its def; flags (kept in the save); say({ name, hue, text }) →
 *   Promise; choose([text]) → Promise<index>; fight(options) → Promise<result>; train(options, actor)
 *   → Promise<result>; card(info) → Promise; music(id); fade('out' | 'in') → Promise; ringOf(placeId).
 */
export function createDirector(env) {
  const { stage } = env;
  /** The cast of the scene: role → { f, def, name, base, face, walk }. */
  const cast = new Map();
  let scene = null;
  let shot = { kind: 'wide' }, cut = true, token = 0;
  /** How many walks have been set off (the earlier of two walkers who meet goes first). */
  let walks = 0;

  const view = () => env.placeDef?.()?.view ?? 0;
  const markOf = (spec) => (Array.isArray(spec) ? spec : env.placeDef?.()?.marks?.[spec] ?? MARKS[spec] ?? MARKS.center);

  function release(role) {
    const a = cast.get(role);
    if (!a) return;
    stage.scene.remove(a.f.root);
    env.release(a.f);
    cast.delete(role);
  }
  function releaseAll() { for (const role of [...cast.keys()]) release(role); }

  /** Puts `role` (person `who`) on the stage at `spec`. */
  function seat(role, who, spec = 'center') {
    const id = typeof who === 'string' ? who : who.id;
    const def = env.person(id);
    let a = cast.get(role);
    if (a && a.def.id !== def.id) { release(role); a = null; }
    if (!a) {
      const f = env.body(def);
      f.reset(false);
      stage.scene.add(f.root);
      a = { f, def, role };
      cast.set(role, a);
    }
    a.name = (typeof who === 'object' && who.name) || def.name;
    const o = typeof spec === 'object' && !Array.isArray(spec) ? spec : { mark: spec };
    // Waiting in the wings: there, but not seen and not in anyone's way, until they come on.
    a.off = !o.at && inWings(o.mark);
    a.f.root.visible = !a.off;
    // Where they were told, or as near it as is free: not inside a thing, not inside someone already there.
    const [x, z] = o.exact ? (o.at ?? markOf(o.mark ?? 'center')) : clearSpot(o.at ?? markOf(o.mark ?? 'center'), role);
    a.f.place(x, z, o.yaw ?? 0);
    a.face = o.face ?? null;
    a.walk = null;
    a.base = o.act ?? 'idle';
    a.f.perform(actOf(a.base));
    if (o.since) a.f.since = o.since;
    return a;
  }

  /** Where everyone but `role` stands (or is headed). */
  const othersThan = (role) => [...cast.values()].filter((o) => o.role !== role && !o.off).flatMap((o) => (o.walk?.to ? [[o.f.x, o.f.z], o.walk.to] : [[o.f.x, o.f.z]]));
  /** The nearest place to `p` free to stand, for `role`. */
  const clearSpot = (p, role) => (scene ? spot(scene.place, p[0], p[1], othersThan(role)) : p);
  /** Where everyone but `role` stands still now (those walking get out of the way on their own). */
  const standing = (role) => [...cast.values()].filter((o) => o.role !== role && !o.off && (!o.walk || o.walk.waited > 0)).map((o) => [o.f.x, o.f.z]);

  /** Where `a` should face: who or what it was told, or else the middle of everyone else (the camera, alone). */
  function facing(a) {
    const face = a.face;
    if (typeof face === 'number') return face;
    let to = null;
    if (typeof face === 'string' && cast.has(face)) to = [cast.get(face).f.x, cast.get(face).f.z];
    else if (face) to = markOf(face);
    else {
      const others = [...cast.values()].filter((o) => o !== a && !o.off);
      if (!others.length) return view();
      to = [others.reduce((s, o) => s + o.f.x, 0) / others.length, others.reduce((s, o) => s + o.f.z, 0) / others.length];
    }
    return Math.atan2(to[0] - a.f.x, to[1] - a.f.z);
  }

  /**
   * Walks `role` to mark `spec` (or as near it as is free), round whatever and whoever is in the way. `from`: they
   * come on from that mark (out of the wings) once `delay` seconds have gone, the way out found then.
   */
  function goTo(role, spec, run = false, delay = 0, from = null) {
    const a = cast.get(role);
    if (!a) return Promise.resolve();
    return new Promise((done) => {
      a.walk = { points: null, to: null, spec, from, speed: run ? RUN : WALK, done, run, waited: 0, replan: 0, delay, order: ++walks };
      if (!delay) setOff(a);
    });
  }
  /** `a` sets off on its walk: on the stage at its `from` mark if it comes on, and its way found. */
  function setOff(a) {
    const w = a.walk;
    if (w.from) {
      const [x, z] = clearSpot(markOf(w.from), a.role);
      a.f.place(x, z, a.f.yaw);
      a.off = false;
      a.f.root.visible = true;
    }
    w.to = clearSpot(markOf(w.spec), a.role);
    w.points = scene ? route(scene.place, [a.f.x, a.f.z], w.to, standing(a.role)) : [w.to];
    a.f.perform({ clip: w.run ? 'run' : 'walk', speed: w.run ? 1.2 : 1 });
  }
  /** Whether mark `spec` is one of the ways on and off (the wings): whoever waits there is not seen. */
  const inWings = (spec) => typeof spec === 'string' && spec.startsWith('enter-');

  // ———————————————————————————————————————— the camera

  function frame(dt) {
    const actors = [...cast.values()].filter((a) => !a.off);
    if (!actors.length) return;
    let tx, ty, tz, yaw, pitch, dist;
    const wideYaw = () => {
      if (actors.length < 2) return actors[0] ? actors[0].f.yaw + 0.25 : view();
      // Square to the line between the two furthest apart, on the side the place looks best from.
      let best = [actors[0], actors[1]], far = -1;
      for (const p of actors) for (const q of actors) { const d = (p.f.x - q.f.x) ** 2 + (p.f.z - q.f.z) ** 2; if (d > far) { far = d; best = [p, q]; } }
      const line = Math.atan2(best[1].f.x - best[0].f.x, best[1].f.z - best[0].f.z);
      const a1 = line + Math.PI / 2, a2 = line - Math.PI / 2;
      return Math.abs(wrap(a1 - view())) < Math.abs(wrap(a2 - view())) ? a1 : a2;
    };
    const close = shot.kind === 'close' && cast.get(shot.on);
    if (close) {
      const a = close, f = a.f;
      const other = (shot.to && cast.get(shot.to)) || actors.filter((o) => o !== a).sort((p, q) => Math.hypot(p.f.x - f.x, p.f.z - f.z) - Math.hypot(q.f.x - f.x, q.f.z - f.z))[0];
      const seated = ['seiza', 'kneel', 'zarei', 'sit', 'lie'].includes(a.base);
      const head = f.body.height * (seated ? 0.55 : 0.92);
      tx = f.x; ty = head - 0.06; tz = f.z;
      if (other) { tx += (other.f.x - f.x) * 0.16; tz += (other.f.z - f.z) * 0.16; }
      // In front of them, a little to the side the wide shot is on (so the line between them is never crossed).
      const w = wideYaw(), ahead = f.yaw;
      const c1 = ahead + 0.5, c2 = ahead - 0.5;
      yaw = Math.cos(c1 - w) > Math.cos(c2 - w) ? c1 : c2;
      pitch = seated ? 0.16 : 0.05;
      dist = 2.5;
    } else {
      const xs = actors.map((a) => a.f.x), zs = actors.map((a) => a.f.z);
      tx = xs.reduce((s, v) => s + v, 0) / xs.length;
      tz = zs.reduce((s, v) => s + v, 0) / zs.length;
      const spread = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      ty = 1.05;
      yaw = shot.yaw ?? wideYaw();
      pitch = shot.pitch ?? 0.13;
      dist = Math.max(3.8, spread * 1.15 + 2.8) * (shot.far ?? 1);
    }
    const v = stage.view;
    v.aim.yaw = v.yaw + wrap(yaw - v.yaw);
    v.aim.pitch = pitch;
    v.aim.zoom = dist / LENS.distance;
    const k = cut ? 1 : 1 - Math.exp(-3.2 * dt);
    if (cut) { v.yaw = v.aim.yaw; v.pitch = v.aim.pitch; v.zoom = v.aim.zoom; }
    v.step(dt, cut);
    stage.target.x += (tx - stage.target.x) * k;
    stage.target.y += (ty - stage.target.y) * k;
    stage.target.z += (tz - stage.target.z) * k;
    cut = false;
  }
  const shoot = (next, jump = true) => {
    const same = shot.kind === next.kind && shot.on === next.on;
    shot = next;
    if (!same && jump) cut = true;
  };

  // ———————————————————————————————————————— the beats

  async function beat(b, my) {
    const check = (v) => { if (my !== token) throw ABORT; return v; };
    const flags = env.flags();
    if (!holds(b.if, flags)) return;

    if (b.scene) {
      scene = { place: b.scene, cast: b.cast ?? {}, at: b.at ?? {} };
      env.place(b.scene);
      // Whoever is not in this scene goes; whoever is, is put on their mark.
      for (const role of [...cast.keys()]) if (!(role in scene.cast)) release(role);
      for (const [role, who] of Object.entries(scene.cast)) seat(role, who, scene.at[role] ?? 'center');
      shoot({ kind: 'wide', ...(b.shot ? { yaw: b.shot.yaw, far: b.shot.far, pitch: b.shot.pitch } : {}) });
      cut = true;
      return;
    }
    if (b.cast) {
      // Someone joins the scene (at a mark, or walking on from one).
      for (const [role, who] of Object.entries(b.cast)) { scene.cast[role] = who; seat(role, who, b.at?.[role] ?? 'center'); }
      return;
    }
    if (b.say || b.narrate) {
      const a = b.say ? cast.get(b.say) : null;
      if (a) {
        const base = rest(a.base);
        // Talking: standing, with the hands; sat or knelt or in a stance, as they are, the mouth going.
        a.f.perform(b.yell || b.act === 'yell' ? ACTS.yell : b.act ? { ...actOf(b.act), speaking: true } : base.clip === 'idle' ? { clip: 'talk', speaking: true } : { ...base, speaking: true });
        if (b.to) a.face = b.to;
        shoot({ kind: 'close', on: b.say, to: b.to });
      } else if (b.narrate && shot.kind !== 'wide') shoot({ kind: 'wide' });
      await env.say({ role: b.say, name: a ? a.name : null, hue: a?.def.hue ?? null, text: b.say ? b.text : b.narrate, yell: !!b.yell });
      check();
      if (a && cast.get(b.say) === a) {
        if (b.then) a.base = b.then;
        a.f.perform(b.then ? actOf(b.then) : rest(a.base));
      }
      return;
    }
    if (b.act) {
      let longest = 0;
      for (const [role, name] of Object.entries(b.act)) {
        const a = cast.get(role);
        if (!a) continue;
        const act = actOf(name);
        a.f.perform(act);
        a.base = name;
        longest = Math.max(longest, act.dur ?? 0);
      }
      if (b.wait) { await env.wait(typeof b.wait === 'number' ? b.wait : longest); check(); }
      return;
    }
    if (b.walk || b.enter) {
      const moves = [], fromSame = new Map();
      for (const [role, spec] of Object.entries(b.enter ?? {})) {
        const [from, to] = spec;
        // Through the same door one after another, not shoulder to shoulder.
        const k = fromSame.get(String(from)) ?? 0;
        fromSame.set(String(from), k + 1);
        cast.get(role) ?? seat(role, scene.cast[role], from);
        // (Each comes on when they set off, the next a step behind: out of the wings, not inside anyone.)
        moves.push(goTo(role, to, b.run, k * (b.run ? 0.45 : 0.9), from));
      }
      for (const [role, spec] of Object.entries(b.walk ?? {})) moves.push(goTo(role, spec, b.run));
      if (b.camera !== false) shoot({ kind: 'wide' }, false);
      await Promise.all(moves);
      check();
      return;
    }
    if (b.leave) {
      const roles = Array.isArray(b.leave) ? b.leave : [b.leave];
      await Promise.all(roles.map((role) => {
        const a = cast.get(role);
        if (!a) return null;
        const side = a.f.x < 0 ? 'enter-left' : 'enter-right';
        return goTo(role, b.to ?? side, b.run);
      }));
      check();
      for (const role of roles) { release(role); delete scene.cast[role]; }
      return;
    }
    if (b.face) { for (const [role, to] of Object.entries(b.face)) { const a = cast.get(role); if (a) a.face = to; } return; }
    if (b.shot) { shoot(typeof b.shot === 'string' && b.shot !== 'wide' ? { kind: 'close', on: b.shot } : { kind: 'wide', ...(typeof b.shot === 'object' ? b.shot : {}) }); return; }
    if (b.wait) { await env.wait(b.wait); check(); return; }
    if (b.set) { Object.assign(flags, b.set); env.saveFlags?.(); return; }
    if (b.when !== undefined) { await run(holds(b.when, flags) ? b.then ?? [] : b.else ?? [], my); return; }
    if (b.choice) {
      const options = b.choice.filter((o) => holds(o.if, flags));
      if (b.who && cast.get(b.who)) shoot({ kind: 'close', on: b.who });
      const i = check(await env.choose(options.map((o) => o.text), b.prompt));
      const o = options[i];
      if (o.set) { Object.assign(flags, o.set); env.saveFlags?.(); }
      if (o.then) await run(o.then, my);
      return;
    }
    if (b.tally) { await env.say({ name: null, text: env.tally() }); check(); return; }
    if (b.music !== undefined) { env.music(b.music); return; }
    if (b.fade) { await env.fade(b.fade); check(); return; }
    if (b.card) { await env.card(b.card); check(); return; }
    if (b.fight) { await fight(b.fight, my); return; }
    if (b.train) {
      const a = cast.get(b.train.who ?? 'kenta');
      shoot({ kind: 'wide' });
      const result = check(await env.train(b.train, a));
      if (b.train.id) { flags[`${b.train.id}Score`] = result.score; env.saveFlags?.(); }
      await run(result.passed ? b.train.pass ?? [] : b.train.fail ?? [], my);
      return;
    }
  }

  /**
   * A fight in the middle of a scene: the two who fight leave it for the game's fight, the rest stand back to
   * watch from round the ring; after, everyone is put back as the fight left them, and the scene goes on.
   */
  async function fight(o, my) {
    const check = (v) => { if (my !== token) throw ABORT; return v; };
    const flags = env.flags();
    const youRole = o.you ?? 'kenta', foeRole = o.foe;
    const you = cast.get(youRole), foe = cast.get(foeRole);
    const youDef = you?.def ?? env.person(scene.cast[youRole]?.id ?? scene.cast[youRole]);
    const foeDef = foe?.def ?? env.person(scene.cast[foeRole]?.id ?? scene.cast[foeRole]);
    const names = [you?.name ?? youDef.name, foe?.name ?? foeDef.name];
    release(youRole); release(foeRole);
    // Those watching, back to the edge of the ring, facing in.
    const ring = env.ringOf(scene.place);
    for (const a of cast.values()) {
      let ang = Math.atan2(a.f.x, a.f.z);
      if (Math.hypot(a.f.x, a.f.z) < 0.3) ang = Math.PI;
      const r = ring + 1.3;
      a.walk = null;
      const [x, z] = clearSpot([Math.sin(ang) * r, Math.cos(ang) * r], a.role);
      a.f.place(x, z, ang + Math.PI);
      a.face = [0, 0];
      a.walk = null;
      if (!['seiza', 'sit'].includes(a.base)) { a.base = 'idle'; a.f.perform(ACTS.idle); }
    }
    let result;
    for (;;) {
      result = check(await env.fight({ ...o, you: youDef, foe: foeDef, names, place: o.place ?? scene.place }));
      if (result.won || !o.mustWin || result.gaveUp) break;
    }
    if (result.gaveUp) throw ABORT;
    if (o.id) { flags[`${o.id}Won`] = result.won; if (result.won) flags[`${o.id}Mercy`] = !!result.mercy; env.saveFlags?.(); }
    if (result.won && result.mercy !== null) env.mercy?.(result.mercy);
    // Everyone back as they were left: the loser on the floor (or their knees), the winner standing.
    const after = (role, who, s) => {
      const act = ['ko', 'fallen', 'down'].includes(s.state) ? 'lie' : s.state === 'kneel' ? 'kneel' : 'idle';
      const a = seat(role, who, { at: [s.x, s.z], yaw: s.yaw, act, since: 9, exact: true });
      a.f.yaw = s.yaw;
      return a;
    };
    after(youRole, scene.cast[youRole], result.sides[0]);
    after(foeRole, scene.cast[foeRole], result.sides[1]);
    shoot({ kind: 'wide' });
    cut = true;
    await run((result.won ? o.win : o.lose) ?? [], my);
  }

  async function run(beats, my = token) {
    for (const b of beats) {
      if (my !== token) throw ABORT;
      if (b.end) return 'end';
      if ((await beat(b, my)) === 'end') return 'end';
    }
    return null;
  }

  return {
    get cast() { return cast; },
    get scene() { return scene; },
    /** Plays `beats` through. Resolves true when done, false if it was stopped (`stop`). */
    async play(beats) {
      const my = ++token;
      try { await run(beats, my); return true; } catch (e) { if (e === ABORT) return false; throw e; }
    },
    /** Stops whatever is playing, and clears the stage of the cast. */
    stop() { token++; releaseAll(); scene = null; },
    /** Clears the stage of the cast, keeping the place. */
    clear() { releaseAll(); },
    /** Once a frame: the cast walked, turned and posed, and (unless the fight has it) the camera pointed. */
    update(dt, { camera = true } = {}) {
      for (const a of cast.values()) {
        const f = a.f;
        if (a.walk) {
          const w = a.walk;
          if (w.delay > 0) {
            if ((w.delay -= dt) <= 0) setOff(a);
            f.since += dt; f.pose(dt);
            continue;
          }
          const [x, z] = w.points[0], dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz);
          const step = w.speed * dt;
          // Two walking who come close, side by side or head on: the one who set off later waits.
          const crowding = [...cast.values()].find((o) => o !== a && !o.off && o.walk && !(o.walk.delay > 0) && o.walk.waited === 0
            && o.walk.order < w.order && Math.hypot(o.f.x - f.x, o.f.z - f.z) < APART + 0.1
            && (o.f.x - f.x) * dx + (o.f.z - f.z) * dz > -0.3 * Math.hypot(o.f.x - f.x, o.f.z - f.z) * d);
          // Someone in the way, a step ahead (not off to the side: stepping round them is how a walker gets past).
          // Walking on: wait for them to pass. Standing there, or waiting for us (they came after the way was
          // found): walk round them. Held up longer than PATIENCE, a walker brushes past rather than wait forever.
          if (w.waited >= PATIENCE) w.past = 2;
          if (w.past > 0) w.past -= dt;
          const ahead = !(w.past > 0) &&[...cast.values()].find((o) => {
            if (o === a || o.off) return false;
            const ox = o.f.x - f.x, oz = o.f.z - f.z, od = Math.hypot(ox, oz);
            return od < APART - 0.05 && ox * dx + oz * dz > 0.5 * od * d;
          });
          const still = ahead && (!ahead.walk || ahead.walk.waited > 0);
          const hold = () => { if (w.waited === 0) f.perform(actOf('idle')); w.waited += dt; };
          if (crowding && !ahead && w.waited < 3) {
            if (w.waited === 0) f.perform(actOf('idle'));
            w.waited += dt;
          } else if (ahead && Math.hypot(w.to[0] - ahead.f.x, w.to[1] - ahead.f.z) < APART + 0.1) {
            // Someone got to where they were going first: stop a step short of them.
            const done = w.done;
            a.walk = null;
            f.perform(actOf(a.base));
            done();
          } else if (ahead && !still && w.waited < 3) hold();
          else if (ahead) {
            if ((w.replan -= dt) > 0) hold();
            else {
              w.points = route(scene.place, [f.x, f.z], w.to, standing(a.role));
              w.replan = 0.5;
              hold();
            }
          } else if (d <= step && w.points.length > 1) {
            f.x = x; f.z = z;
            w.points.shift();
          } else if (d <= step) {
            f.x = x; f.z = z;
            const done = w.done;
            a.walk = null;
            f.perform(actOf(a.base));
            done();
          } else {
            if (w.waited > 0) { w.waited = 0; f.perform({ clip: w.run ? 'run' : 'walk', speed: w.run ? 1.2 : 1 }); }
            f.x += (dx / d) * step; f.z += (dz / d) * step;
            f.yaw += angleTo(f.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt));
          }
        } else if (!['lie', 'kneel', 'fall'].includes(a.base)) {
          f.yaw += angleTo(f.yaw, facing(a)) * (1 - Math.exp(-6 * dt));
        }
        if (f.acting?.speaking) f.acting.talk = env.speechLevel?.() ?? 1;
        f.since += dt;
        f.pose(dt);
      }
      if (camera) frame(dt);
    },
    /** Cuts the camera straight to the next shot. */
    cut() { cut = true; },
  };
}
