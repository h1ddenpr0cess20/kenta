// Writes src/collision.data.js from what the places really build (tools/solids.mjs): for the town, a box round
// every solid thing the walkable streets reach (a tree's low branches, a bridge's rail, a stall's awning post),
// and for each place of the story, a map of where it is solid at body height, for the director to walk people
// round. Run it again whenever a place's scenery changes (test/collision.test.js says when it is out of date).
//   node tools/collision.mjs
import { writeFileSync } from 'node:fs';
import { PLACES, TOWN } from '../src/places.js';
import { land, clearOfListed } from '../src/island.js';
import { solids, CELL } from './solids.mjs';

/** How far round its middle a story place's map reaches, in meters, and the size of its cells. */
export const REACH = 15, MAP_CELL = 0.2;
/** How close to the streets a solid thing has to come to be boxed. */
const NEAR = 0.45;

export function townBoxes(g) {
  // Every solid cell within NEAR of somewhere Kenta may walk (by the listed blocks), joined into things.
  const hits = new Set();
  for (const [l, n, r, s] of land) for (let x = l; x <= r; x += CELL) for (let z = n; z <= s; z += CELL) {
    if (!clearOfListed(x, z)) continue;
    for (let dx = -NEAR; dx <= NEAR + 1e-9; dx += CELL / 2) for (let dz = -NEAR; dz <= NEAR + 1e-9; dz += CELL / 2)
      if (dx * dx + dz * dz <= NEAR * NEAR && g.solid(x + dx, z + dz)) hits.add(`${Math.floor((x + dx) / CELL)},${Math.floor((z + dz) / CELL)}`);
  }
  const seen = new Set(), boxes = [];
  for (const h of hits) {
    if (seen.has(h)) continue;
    const queue = [h];
    seen.add(h);
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    while (queue.length) {
      const [i, j] = queue.pop().split(',').map(Number);
      i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
        const n = `${i + a},${j + b}`;
        if (hits.has(n) && !seen.has(n)) { seen.add(n); queue.push(n); }
      }
    }
    // A long thin thing (a rail) stays thin; the box is the cells' own extent.
    const x0 = i0 * CELL, x1 = (i1 + 1) * CELL, z0 = j0 * CELL, z1 = (j1 + 1) * CELL;
    boxes.push([(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2].map((v) => Math.round(v * 100) / 100));
  }
  return boxes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export function placeMap(g) {
  const n = Math.round((2 * REACH) / MAP_CELL), bits = new Uint8Array(Math.ceil((n * n) / 8));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -REACH + i * MAP_CELL, z = -REACH + j * MAP_CELL;
    let solid = false;
    for (let a = 0; a < MAP_CELL - 1e-9 && !solid; a += CELL) for (let b = 0; b < MAP_CELL - 1e-9 && !solid; b += CELL) solid = g.solid(x + a + CELL / 2, z + b + CELL / 2);
    if (solid) bits[(j * n + i) >> 3] |= 1 << ((j * n + i) & 7);
  }
  return { reach: REACH, cell: MAP_CELL, n, bits: Buffer.from(bits).toString('base64') };
}

export function generate() {
  // (The night boats' clue and garlands are shown and hidden as the story goes: never walked into, never boxed.)
  const town = townBoxes(solids(TOWN, { skip: (o) => /Night boats/.test(o.name ?? '') || /Night boats/.test(o.parent?.name ?? '') }));
  const places = {};
  for (const def of PLACES) places[def.id] = placeMap(solids(def));
  return { town, places };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { town, places } = generate();
  const text = `// Made by tools/collision.mjs from what the places build: do not edit by hand, run it again.
// town: [x, z, half width, half depth] round each solid thing the streets reach.
// places: where each place of the story is solid at body height, a bit a cell, row by row from (-reach, -reach).
export const TOWN_SOLIDS = ${JSON.stringify(town)};
export const PLACE_MAPS = ${JSON.stringify(places, null, 1)};
`;
  writeFileSync(new URL('../src/collision.data.js', import.meta.url), text);
  console.log(`${town.length} town boxes, ${Object.keys(places).length} place maps, ${(text.length / 1024).toFixed(1)} KB`);
}
