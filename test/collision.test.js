// Nobody stands or walks inside anyone or anything: every scene of the story as the director stages it (marks, walks
// on and off, round each other, the onlookers at a fight), every fight ring, every street of the town, every
// villager and the dockhand's round, all against what the places really build (tools/overlap.mjs). If a place's
// scenery changes and this fails, run `node tools/collision.mjs` to make its maps again, then see what is left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { audit } from '../tools/overlap.mjs';
import { route, spot, free } from '../src/paths.js';

test('nobody walks through anybody or anything, anywhere', () => {
  const problems = [...new Set(audit({ log: () => {} }))];
  assert.deepEqual(problems, []);
});

test('people come into the dojo through its doors, and round whoever stands in the way', () => {
  const way = route('dojo', [-8.6, 0.9], [2, 0]);
  assert.ok(way.length >= 1);
  // Round someone stood in the middle, never through them.
  const round = route('dojo', [-3, 0], [3, 0], [[0, 0]]);
  let a = [-3, 0];
  for (const q of round) {
    for (let s = 0; s <= 20; s++) {
      const p = [a[0] + ((q[0] - a[0]) * s) / 20, a[1] + ((q[1] - a[1]) * s) / 20];
      assert.ok(Math.hypot(p[0], p[1]) > 0.45, `walked through them at ${p}`);
      assert.ok(free('dojo', ...p), `walked into something at ${p}`);
    }
    a = q;
  }
  // Two sent to the same mark do not stand in each other.
  const [x, z] = spot('dojo', 0, 0, [[0, 0]]);
  assert.ok(Math.hypot(x, z) >= 0.5);
});
