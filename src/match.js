/**
 * A match: two fighters, rounds to win, and the clock. It runs the fight in phases:
 *
 *   intro (the first round only: a bow in the dojo, a yell in the street) → ready ("Round 2",
 *   "Fight!") → fight → ko or time → (the deciding knockout) finish → cut → over; (any other)
 *   round → ready …
 *
 * The deciding blow puts the loser on their knees instead of the floor, and the winner chooses how
 * it ends: Heavy (or the Ki Art button) for the knife-hand, Guard for a bow that lets them up. A
 * sparring match (`finish: false`) has no such moment: the knockout ends it. An `objective`
 * (`{ hits }`: land that many; `{ survive }`: be standing after that many seconds) ends it when met.
 * Everything that happens is told to `emit(name, data)`, for the sound, the screen and the camera.
 * Nothing here draws or plays; it runs as well in node (tools/sim.mjs, the tests).
 */
import { stepFighter, separate } from './fighter.js';
import { resolveStrike } from './combat.js';
import { cutFor } from './moves.js';

/** How long each phase lasts, in seconds of game time. */
export const PHASES = Object.freeze({ intro: 2.1, ready: 1.5, fightBanner: 0.7, ko: 2.4, time: 2.2, finish: 3.6, roundEnd: 2.6, over: 2.0 });
/** The slow motion of a knockout: how slow, for how long (real seconds). */
export const SLOW = Object.freeze({ scale: 0.3, time: 1.1 });

/** How the computer ends a fight it wins: those who would cut you down, and those who let you up. */
export const CPU_CUTS = Object.freeze({
  masa: 'chop', tetsu17: 'chop', okabe: 'chop', sakuma: 'chop', saeki: 'chop', hokama: 'chop', tetsu: 'chop', kudo: 'chop', sora: 'chop', 'saeki-old': 'chop',
  haru: 'bow', yui16: 'bow', ren17: 'chop', ren19: 'chop', shinji: 'bow', kaori: 'bow', shiroma: 'bow', rin: 'bow',
});
/** How far from the middle the fighters may go, if the place doesn't say. */
export const RING = 5;

const none = () => ({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });

/**
 * @param fighters  [a, b] (fighter.js)
 * @param options   `rounds` to win, `time` a round (seconds; 0 for no clock), `cuts`: [a's, b's] Final
 *                  Cut ids, `cpu`: [bool, bool] (a computer side decides on its own cut)
 */
export function createMatch([a, b], { rounds = 2, time = 60, cuts = ['bow', 'bow'], cpu = [false, true], emit = () => {}, ring = RING, finish = true, objective = null, intro = 'salute' } = {}) {
  const fighters = [a, b];
  for (const f of fighters) f.introAct = intro;
  const m = {
    fighters,
    wins: [0, 0],
    round: 0,
    phase: 'intro',
    /** Seconds into the phase (game time). */
    t: 0,
    clock: time,
    /** How fast the game runs now (slow motion after a knockout). */
    scale: 1,
    slow: 0,
    /** Who won the round just finished, and the match when it is over: 0, 1, or null. */
    roundWinner: null,
    winner: null,
    /** The round results: { winner, perfect, by: 'ko' | 'time' | 'cut' }. */
    results: [],
    cutDone: null,
    /** Whether the one who won let the one on their knees up (a bow), once it is over. */
    mercy: null,
    /** How the objective is going: hits landed, seconds stood; `met` once it is. */
    goal: objective ? { ...objective, landed: 0, stood: 0, met: false } : null,
    /** Whether the deciding Final Cut is waiting on the winner. */
    get finishing() { return m.phase === 'finish'; },
  };

  function place() {
    a.place(-1.55, 0, Math.PI / 2);
    b.place(1.55, 0, -Math.PI / 2);
  }

  function startRound() {
    m.round++;
    for (const f of fighters) f.reset(m.round > 1);
    place();
    m.clock = time;
    m.roundWinner = null;
    m.t = 0;
    if (m.round === 1) {
      m.phase = 'intro';
      for (const f of fighters) f.to('intro');
      emit('intro', { round: m.round });
    } else {
      m.phase = 'ready';
      emit('ready', { round: m.round, last: m.wins[0] === rounds - 1 && m.wins[1] === rounds - 1 });
    }
  }

  function to(phase) { m.phase = phase; m.t = 0; }

  function endRound(winner, by) {
    m.roundWinner = winner;
    const perfect = winner !== null && fighters[winner].health >= fighters[winner].maxHealth;
    m.results.push({ winner, perfect, by });
    if (winner !== null) m.wins[winner]++;
    return perfect;
  }

  const decides = (winner) => m.wins[winner] + 1 >= rounds;

  /** Ends it now, `winner` taking it (an objective met, or the story calling it). */
  function stop(winner, by) {
    if (['over', 'done'].includes(m.phase)) return;
    endRound(winner, by);
    m.winner = winner;
    for (const f of fighters) if (!f.down) f.to(fighters.indexOf(f) === winner ? 'win' : 'idle');
    to('over');
    emit('stopped', { winner, by });
  }
  m.stop = stop;

  function events(name, data) {
    emit(name, data);
    if (name === 'hit' && m.phase === 'fight' && m.goal?.hits && data.a === a) {
      m.goal.landed = (m.goal.landed ?? 0) + 1;
      emit('goal', { goal: m.goal });
      if (m.goal.landed >= m.goal.hits && !m.goal.met) { m.goal.met = true; stop(0, 'objective'); return; }
    }
    if (name === 'ko' && m.phase === 'fight') {
      const loser = fighters.indexOf(data.b), winner = 1 - loser;
      // Sparring: a knockout is the end of it, no one on their knees.
      const deciding = decides(winner) && finish;
      if (decides(winner) && !finish) {
        endRound(winner, 'ko');
        m.slow = SLOW.time;
        m.winner = winner;
        to('ko');
        m.ending = true;
        emit('roundKo', { winner, loser, perfect: false, last: true });
        return;
      }
      const perfect = endRound(winner, 'ko');
      m.slow = SLOW.time;
      if (deciding) {
        // On their knees: the Final Cut is the winner's to give.
        data.b.to('kneel');
        to('finish');
        emit('finish', { winner, loser, perfect, cut: cuts[winner] });
      } else {
        to('ko');
        emit('roundKo', { winner, loser, perfect });
      }
    }
  }

  /** The winner begins their Final Cut on the one kneeling. */
  function beginCut(w) {
    const f = fighters[w], v = fighters[1 - w];
    const def = cutFor(f, cuts[w]);
    f.cut = { def, steps: def.steps, i: 0, t: 0, struck: false, fell: false, since: 0, from: { x: f.x, z: f.z } };
    f.move = null; f.art = null; f.queued = null;
    f.to('cut');
    v.victim = true;
    to('cut');
    m.results[m.results.length - 1].by = 'cut';
    m.cutDone = def.id;
    m.mercy = !!def.spare;
    emit('cut', { winner: w, cut: def });
  }

  function stepCut(f, v, dt) {
    const c = f.cut;
    const step = c.steps[c.i];
    c.t += dt / step.time;
    c.since += dt;
    // Into reach over the start of it, facing them.
    const want = step.bow ? 1.6 : c.def.near ?? 1.25;
    const dx = v.x - f.x, dz = v.z - f.z, d = Math.hypot(dx, dz) || 1;
    if (c.i === 0 && c.t < 0.35) {
      const k = Math.min(1, dt * 6);
      f.x += (dx / d) * (d - want) * k; f.z += (dz / d) * (d - want) * k;
    }
    f.yaw = Math.atan2(dx, dz);
    const strike = c.def.strike;
    if (strike && !c.struck && c.i === strike[0] && c.t >= strike[1]) {
      c.struck = true;
      c.strikeAt = c.since;
      emit('cutStrike', { a: f, b: v, cut: c.def });
    }
    if (c.struck && !c.fell && c.since >= c.strikeAt + (c.def.late ?? 0)) {
      c.fell = true;
      v.health = 0;
      v.to('fallen');
      emit('cutFall', { a: f, b: v, cut: c.def });
    }
    if (c.t >= 1) {
      c.i++;
      c.t = 0;
      if (c.i >= c.steps.length) {
        c.i = c.steps.length - 1; c.t = 1;
        if (!strike || c.fell) return true;
      }
    }
    return false;
  }

  m.start = startRound;

  /**
   * Runs the match `dt` real seconds on, with each side's `intents` ([a's, b's]). Returns the game
   * time that passed (slower in slow motion), for the effects to keep in step.
   */
  m.update = (dt, intents) => {
    if (m.slow > 0) { m.slow -= dt; m.scale = SLOW.scale + (1 - SLOW.scale) * Math.max(0, 1 - m.slow / SLOW.time) ** 4; } else m.scale = 1;
    const gdt = dt * m.scale;
    m.t += gdt;
    const fighting = m.phase === 'fight';
    const [ia, ib] = fighting ? intents : [none(), none()];

    // The deciding blow: the winner's choice (Heavy, the knife-hand; Guard, a bow), or the computer's.
    if (m.phase === 'finish') {
      const w = m.results[m.results.length - 1].winner;
      const it = intents[w];
      const choice = cpu[w] ? (m.t > 0.9 ? cuts[w] : null) : it.heavy || it.art ? 'chop' : it.block || it.light ? 'bow' : null;
      if (m.t > 0.5 && choice && fighters[w].state !== 'cut') { cuts[w] = choice; beginCut(w); }
      else if (m.t > PHASES.finish + (cpu[w] ? 0 : 3)) {
        // Let go by: they fall all the same.
        fighters[1 - w].to('ko');
        fighters[w].to('win');
        emit('noCut', { winner: w });
        to('over');
        m.winner = w;
      }
    }

    for (const [f, foe, intent] of [[a, b, ia], [b, a, ib]]) {
      const edge = f.edge;
      if (f.state === 'cut') continue;
      stepFighter(f, gdt, intent, foe, events);
      if (edge < 100 && f.edge >= 100) emit('edgeReady', f);
    }
    if (m.phase === 'cut') {
      const w = m.results[m.results.length - 1].winner;
      if (stepCut(fighters[w], fighters[1 - w], gdt)) {
        fighters[w].cut = null;
        fighters[w].to('win');
        m.winner = w;
        to('over');
        emit('cutDone', { winner: w });
      }
    }
    if (m.phase !== 'cut') separate(a, b, ring);
    a.pose(gdt); b.pose(gdt);
    if (fighting) { resolveStrike(a, b, events); resolveStrike(b, a, events); }
    // Standing it out: the objective met once that long has gone with them still up.
    if (fighting && m.goal?.survive && !m.goal.met) {
      m.goal.stood += gdt;
      if (m.goal.stood >= m.goal.survive && !a.down) { m.goal.met = true; stop(0, 'objective'); }
    }

    switch (m.phase) {
      case 'intro':
        if (m.t >= PHASES.intro) { for (const f of fighters) f.to('idle'); to('ready'); emit('ready', { round: m.round, last: false }); }
        break;
      case 'ready':
        if (m.t >= PHASES.ready) { to('fight'); emit('fight', { round: m.round }); }
        break;
      case 'fight':
        if (time > 0) {
          m.clock = Math.max(0, m.clock - gdt);
          if (m.clock <= 0) {
            const share = fighters.map((f) => f.health / f.maxHealth);
            const winner = Math.abs(share[0] - share[1]) < 1e-3 ? null : share[0] > share[1] ? 0 : 1;
            if (winner !== null && decides(winner) && !finish) {
              endRound(winner, 'time');
              m.winner = winner;
              m.ending = true;
              to('time');
              emit('time', { winner });
            } else if (winner !== null && decides(winner)) {
              endRound(winner, 'time');
              fighters[1 - winner].to('kneel');
              to('finish');
              emit('time', { winner });
              emit('finish', { winner, loser: 1 - winner, perfect: false, cut: cuts[winner] });
            } else {
              endRound(winner, 'time');
              to('time');
              emit('time', { winner });
            }
          }
        }
        break;
      case 'ko':
        if (m.t >= 1.2 && m.roundWinner !== null && fighters[m.roundWinner].state === 'idle') fighters[m.roundWinner].to('win');
        if (m.t >= PHASES.ko) { if (m.ending) to('over'); else to('roundEnd'); }
        break;
      case 'time':
        if (m.t >= 0.6 && m.roundWinner !== null && fighters[m.roundWinner].state === 'idle') fighters[m.roundWinner].to('win');
        if (m.t >= PHASES.time) { if (m.ending) to('over'); else to('roundEnd'); }
        break;
      case 'roundEnd':
        if (m.t >= 0.4) {
          // A draw too many: whoever has more wins, or more health, takes it.
          if (m.round >= rounds * 2 + 3) {
            const w = m.wins[0] === m.wins[1] ? (a.health >= b.health ? 0 : 1) : m.wins[0] > m.wins[1] ? 0 : 1;
            m.winner = w; to('done'); emit('over', { winner: w });
          } else startRound();
        }
        break;
      case 'over':
        if (m.t >= PHASES.over) { to('done'); emit('over', { winner: m.winner }); }
        break;
      default: break;
    }
    return gdt;
  };

  return m;
}
