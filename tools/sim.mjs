// The story's fights, fought headless by two computer fighters (Kenta played by the computer too, at the same
// difficulty): how often Kenta wins each, how long it takes, how it ends. A fight Kenta almost never wins at
// even odds is one a player will find a wall; one he always wins, no fight at all.
//   node tools/sim.mjs [fight ids,...] [matches] [difficulty]
import * as GFX from 'madness-engine/gfx';
import { personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch, CPU_CUTS } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';
import { storyFights } from '../src/story.js';
import { placeById } from '../src/places.js';

const [only, matchesArg = '6', level = 'normal'] = process.argv.slice(2);
const matches = Number(matchesArg);
const fights = storyFights().filter((f) => !only || only === 'all' || only.split(',').includes(f.id));
const bodies = new Map();
const make = (id) => {
  if (!bodies.has(id)) {
    const p = personById(id);
    bodies.set(id, createFighter(GFX, p, buildBody(GFX, p, { detail: 0.4 }), buildWeapon(GFX, p.weapon ?? 'fists', p.finish)));
  }
  return bodies.get(id);
};

console.log(`fight         Kenta  vs         wins  avg s   ends`);
for (const f of fights) {
  const o = f.fight;
  const A = make(f.you), B = f.you === f.foe ? null : make(f.foe);
  let wins = 0, seconds = 0;
  const ends = {};
  for (let n = 0; n < matches; n++) {
    let t = 0;
    const m = createMatch([A, B], {
      rounds: o.rounds ?? 2, time: o.time ?? 60, finish: o.finish ?? true, objective: o.objective ?? null, intro: o.intro,
      ring: placeById(f.place).ring, cuts: ['bow', CPU_CUTS[f.foe] ?? 'bow'], cpu: [true, true],
    });
    const brainA = createBrain(A, DIFFICULTIES[level]), brainB = createBrain(B, DIFFICULTIES[level]);
    m.start();
    const dt = 1 / 60;
    while (m.phase !== 'done' && t < 900) {
      t += dt;
      m.update(dt, [brainA(dt, B), brainB(dt, A)]);
    }
    const last = m.results[m.results.length - 1];
    const won = o.objective ? !!m.goal?.met || (m.winner === 0 && last?.by === 'ko') : m.winner === 0;
    if (won) wins++;
    seconds += t;
    const how = `${won ? 'W' : 'L'}:${last?.by ?? '?'}`;
    ends[how] = (ends[how] ?? 0) + 1;
  }
  const pct = Math.round((100 * wins) / matches);
  const flag = pct < 15 ? '  ← a wall' : pct > 90 && !o.objective ? '  ← a walkover' : '';
  console.log(`${f.id.padEnd(13)} ${f.you.padEnd(6)} ${f.foe.padEnd(10)} ${String(pct).padStart(3)}%  ${(seconds / matches).toFixed(0).padStart(5)}   ${Object.entries(ends).map(([k, v]) => `${k}×${v}`).join(' ')}${flag}`);
}
