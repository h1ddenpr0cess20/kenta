// Does every move each fighter owns land? Their chain, heavy, kick and art, thrown at a standing foe at a few
// distances (the move's own window), against a tall foe and a short one. A move that lands at none is flagged.
//   node tools/landing.mjs [ids,...]
import * as GFX from 'madness-engine/gfx';
import { PEOPLE, personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter, stepFighter } from '../src/fighter.js';
import { resolveStrike } from '../src/combat.js';

const ids = process.argv[2] ? process.argv[2].split(',') : PEOPLE.filter((p) => !p.talks).map((p) => p.id);
const DS = [0.85, 1.05, 1.25, 1.45, 1.65];
const none = { mx: 0, mz: 0 };
const foes = ['k19', 'haru'].map((id) => { const p = personById(id); return createFighter(GFX, p, buildBody(GFX, p, { detail: 0.5 }), buildWeapon(GFX, 'fists')); });
let bad = 0;
for (const id of ids) {
  const c = personById(id);
  const A = createFighter(GFX, c, buildBody(GFX, c, { detail: 0.5 }), buildWeapon(GFX, c.weapon ?? 'fists', c.finish));
  const moves = [...new Set([...c.chain, c.heavy, c.kick, ...c.art])];
  const out = [];
  for (const move of moves) {
    let row = '';
    for (const B of foes) {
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
      row += '|';
    }
    if (!row.includes('x')) bad++;
    out.push(`${move}:${row.slice(0, -1)}${row.includes('x') ? '' : ' <-- never'}`);
  }
  console.log(`${id.padEnd(9)} ${out.join(' ')}`);
}
console.log(`distances ${DS.join(' ')} | vs k19, vs haru. ${bad} moves never land.`);
process.exit(bad ? 1 : 0);
