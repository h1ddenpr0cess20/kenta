import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as GFX from 'madness-engine/gfx';
import { CROWD, CROWD_ENGINE } from '../src/crowd.data.js';
import { FIGURES, SLOTS, createCrowd } from '../src/crowd.js';

const pin = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).dependencies['madness-engine'].split('#')[1];

test('the crowd was baked from the engine the game is pinned to (else run node tools/bake-crowd.mjs)', () => {
  assert.equal(CROWD_ENGINE, pin);
  assert.deepEqual(CROWD.map((b) => b.figure), FIGURES.map((f) => f.name));
});

test('every baked person stays light enough to fill the stands', () => {
  for (const b of CROWD) {
    const triangles = Object.values(b.slots).reduce((n, d) => n + d.groups.reduce((k, [, , count]) => k + count / 3, 0), 0);
    assert.ok(triangles < 4000, `${b.figure}: ${triangles} triangles`);
    assert.ok(Object.keys(b.slots).every((slot) => SLOTS.includes(slot)), b.figure);
  }
});

test('the crowd sits a copy on every seat, one draw a part a person a bank', () => {
  const seats = Array.from({ length: 40 }, (_, i) => ({ x: i * 0.6, y: 0.5, z: 0, yaw: Math.PI, bank: i % 2 }));
  const crowd = createCrowd(GFX, seats, { seed: 3 });
  let skins = 0;
  crowd.traverse((m) => {
    if (!m.isInstancedMesh) return;
    assert.ok(m.count > 0, m.name);
    if (m.name.endsWith(' skin')) skins += m.count;
  });
  assert.equal(skins, seats.length);
});
