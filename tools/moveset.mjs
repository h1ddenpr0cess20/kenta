// Which bare-hand moves land for whom: each fighter's every bare-hand move, thrown at a standing foe at a few
// distances, with the move's own window. A row of hits ('x') or misses ('.') per move, by distance.
//   node tools/moveset.mjs [ids,...]
import * as GFX from 'madness-engine/gfx';
import { PEOPLE, personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter, stepFighter } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';
import { MOVES } from '../src/moves.js';

const ids = process.argv[2] ? process.argv[2].split(',') : PEOPLE.filter((p) => (p.weapon ?? 'fists') === 'fists' && !p.talks).map((p) => p.id);
const BARE = Object.keys(MOVES).filter((k) => MOVES[k].fist || MOVES[k].kick || MOVES[k].leg).filter((k) => !['side-kick', 'back-kick'].includes(k));
const target = personById('k19');
const B = createFighter(GFX, target, buildBody(GFX, target, { detail: 0.5 }), buildWeapon(GFX, 'fists'));
const none = { mx: 0, mz: 0 };
const DS = [0.85, 1.05, 1.25, 1.45];
for (const id of ids) {
  const c = personById(id);
  const def = { ...c, chain: BARE, heavy: BARE[0], kick: BARE[0], art: [] };
  const A = createFighter(GFX, def, buildBody(GFX, c, { detail: 0.5 }), buildWeapon(GFX, 'fists'));
  const out = [];
  for (const move of BARE) {
    let row = '';
    for (const D of DS) {
      A.reset(); B.reset(); A.place(0, 0, 0); B.place(0, D, Math.PI);
      for (let i = 0; i < 2; i++) { A.pose(1 / 60); B.pose(1 / 60); }
      A.attack(move, { foe: B });
      let got = '.';
      for (let i = 0; i < 90 && A.state === 'attack'; i++) {
        stepFighter(A, 1 / 60, none, B); A.pose(1 / 60); B.pose(1 / 60);
        if (resolveStrike(A, B)) { got = 'x'; break; }
      }
      row += got;
    }
    out.push(`${move}:${row}`);
  }
  console.log(`${id.padEnd(8)} ${c.stance.padEnd(9)} ${out.join(' ')}`);
}
console.log('distances', DS.join(' '));
