// Each of a fighter's moves, thrown at a foe standing still at each distance: does it land, and when (its t)?
//   node tools/reach.mjs k15 tetsu17 [moves,...]       WIDE=1 opens every window to see where a move truly lands.
import * as GFX from 'madness-engine/gfx';
import { personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter, stepFighter } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';
import { MOVES } from '../src/moves.js';

const [ida = 'oshiro', idb = 'tetsu17', list] = process.argv.slice(2);
if (process.env.WIDE) for (const m of Object.values(MOVES)) m.active = [0.08, 0.9];
const make = (id) => { const c = personById(id); return createFighter(GFX, c, buildBody(GFX, c, { detail: 0.5 }), buildWeapon(GFX, c.weapon ?? 'fists', c.finish)); };
const A = make(ida), B = make(idb);
const moves = list ? list.split(',') : [...new Set([...A.def.chain, A.def.heavy, A.def.kick, ...A.def.art])];
const none = { mx: 0, mz: 0 };
for (const id of moves) {
  const row = [];
  for (let D = 0.8; D <= 2.01; D += 0.1) {
    A.reset(); B.reset(); A.place(0, 0, 0); B.place(0, D, Math.PI);
    for (let i = 0; i < 3; i++) { A.pose(1 / 60); B.pose(1 / 60); }
    A.attack(id, { foe: B });
    let got = '  . ';
    for (let i = 0; i < 120 && A.state === 'attack'; i++) {
      stepFighter(A, 1 / 60, none, B); A.pose(1 / 60); B.pose(1 / 60);
      const r = resolveStrike(A, B);
      if (r) { got = A.move ? A.move.t.toFixed(2).slice(1).padStart(4) : ' hit'; break; }
    }
    row.push(got);
  }
  console.log(id.padEnd(12), row.join(''));
}
console.log(' '.repeat(12), [...Array(13)].map((_, i) => (0.8 + i * 0.1).toFixed(1).padStart(4)).join(''));
