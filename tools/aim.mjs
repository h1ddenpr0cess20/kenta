// For one fighter's move: where it lands against a foe standing still, for each `aimAt` (the moment its aim is read at).
//   node tools/aim.mjs k24 elbow tetsu17
import * as GFX from 'madness-engine/gfx';
import { personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter, stepFighter } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';
import { MOVES } from '../src/moves.js';

const [ida, move, idb = 'tetsu17'] = process.argv.slice(2);
const c = personById(ida), foe = personById(idb);
const B = createFighter(GFX, foe, buildBody(GFX, foe, { detail: 0.5 }), buildWeapon(GFX, foe.weapon ?? 'fists', foe.finish));
const body = buildBody(GFX, c, { detail: 0.5 });
const none = { mx: 0, mz: 0 };
for (const aimAt of [null, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6]) {
  const m = MOVES[move];
  const def = { ...m, aimAt: aimAt ?? undefined };
  Object.defineProperty(MOVES, move, { value: def });
  const A = createFighter(GFX, c, body, buildWeapon(GFX, 'fists'));
  const row = [];
  for (let D = 0.8; D <= 2.01; D += 0.1) {
    A.reset(); B.reset(); A.place(0, 0, 0); B.place(0, D, Math.PI);
    for (let i = 0; i < 3; i++) { A.pose(1 / 60); B.pose(1 / 60); }
    A.attack(move, { foe: B });
    let got = '  . ';
    for (let i = 0; i < 120 && A.state === 'attack'; i++) {
      stepFighter(A, 1 / 60, none, B); A.pose(1 / 60); B.pose(1 / 60);
      if (resolveStrike(A, B)) { got = A.move ? A.move.t.toFixed(2).slice(1).padStart(4) : ' hit'; break; }
    }
    row.push(got);
  }
  console.log(String(aimAt ?? 'mid').padEnd(6), `aim ${A.aims[move]?.toFixed(2)}`.padEnd(10), row.join(''));
}
