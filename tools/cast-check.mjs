// Builds every person (every stage of Kenta, and the cast) with their weapon, and says how long each took.
import * as GFX from 'madness-engine/gfx';
import { PEOPLE, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter } from '../src/fighter.js';

for (const c of PEOPLE) {
  const t0 = performance.now();
  const body = buildBody(GFX, c, { detail: 0.7 });
  const f = createFighter(GFX, c, body, buildWeapon(GFX, c.weapon ?? 'fists', c.finish));
  f.reset(); f.pose(1 / 60);
  console.log(c.id.padEnd(10), `${body.height.toFixed(2)} m`.padEnd(8), `${(performance.now() - t0).toFixed(0)} ms`, c.outfit.join(' '));
}
