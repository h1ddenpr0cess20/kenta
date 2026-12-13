// One story fight, fought headless computer against computer like tools/sim.mjs, with a tally of what landed:
// hits and damage by move for each side, blocks and parries. Where sim.mjs says a fight is lopsided, this says why.
//   node tools/tally.mjs <fight id> [matches]
import * as GFX from 'madness-engine/gfx';
import { personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch, CPU_CUTS } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';
import { storyFights } from '../src/story.js';
import { placeById } from '../src/places.js';
const [id, n = '3'] = process.argv.slice(2);
const f = storyFights().find((x) => x.id === id);
if (!f) { console.log(`No story fight "${id}". Fights: ${storyFights().map((x) => x.id).join(', ')}`); process.exit(1); }
const mk = (pid) => { const p = personById(pid); return createFighter(GFX, p, buildBody(GFX, p, { detail: 0.4 }), buildWeapon(GFX, p.weapon ?? 'fists', p.finish)); };
const A = mk(f.you), B = mk(f.foe);
const tally = [{}, {}];
const add = (side, key, v = 1) => { tally[side][key] = (tally[side][key] ?? 0) + v; };
let wins = 0;
for (let i = 0; i < Number(n); i++) {
  const o = f.fight;
  const m = createMatch([A, B], { rounds: o.rounds ?? 2, time: o.time ?? 60, finish: o.finish ?? true, intro: o.intro, ring: placeById(f.place).ring, cuts: ['bow', CPU_CUTS[f.foe] ?? 'bow'], cpu: [true, true],
    emit: (name, d) => {
      if (!d?.a) return;
      const side = d.a === A ? 0 : 1, mv = d.a.move?.id ?? '?';
      if (name === 'hit') { add(side, `hit ${mv}`); add(side, `dmg ${mv}`, d.damage); add(side, 'DMG', d.damage); }
      else if (['block', 'parry', 'break'].includes(name)) add(side, `${name} ${mv}`);
    } });
  const ba = createBrain(A, DIFFICULTIES.normal), bb = createBrain(B, DIFFICULTIES.normal);
  m.start(); let t = 0;
  while (m.phase !== 'done' && t < 900) { t += 1 / 60; m.update(1 / 60, [ba(1 / 60, B), bb(1 / 60, A)]); }
  if (m.winner === 0) wins++;
  console.log(`match ${i}: winner ${m.winner} at ${t.toFixed(0)}s, results ${JSON.stringify(m.results.map((r) => r.by + r.winner))}`);
}
console.log('wins', wins, '/', n);
for (const s of [0, 1]) console.log(s ? f.foe : f.you, Object.entries(tally[s]).sort().map(([k, v]) => `${k}=${Math.round(v)}`).join('  '));
console.log('A', A.def.health, A.def.speed, A.def.power, 'B', B.def.health, B.def.speed, B.def.power);
