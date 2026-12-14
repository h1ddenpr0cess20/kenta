import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { TOWN, buildPlace } from '../src/places.js';
import { bridges, sites } from '../src/island.js';
import { activities, journey } from '../src/journey.js';

test('the cached town can switch endings and reset the clue without rebuilding', () => {
  const place = buildPlace(GFX, {}, TOWN);
  const lit = () => place.group.children.filter(o => o.visible && o.name.startsWith('Night boats')).map(o => o.name);
  for (const ending of ['quay', 'bridge']) {
    place.dressTown(ending);
    assert.deepEqual(lit(), ['Night boats • ' + ending]);
  }
  for (const [x, z] of Object.values(sites)) place.update(0.016, 0, { x, z });
  const clue = activities(journey()).find(t => t.kind === 'crossing');
  place.dressTown('', clue);
  assert.deepEqual(lit(), ['Night boats • clue']);
  const marker = place.group.children.find(o => o.name === lit()[0]);
  assert.equal(marker.position.x, clue.x);
  assert.equal(marker.position.z, clue.z);
  place.dressTown('', { person: 'kaori' });
  assert.deepEqual(lit(), []);
});

test('bridge decks have a single surface at the approaches and between boards', () => {
  const { group } = buildPlace(GFX, {}, TOWN);
  group.updateMatrixWorld(true);
  const surfaces = group.children.filter(o =>
    o.material?.name.startsWith('floor ') || o.name === 'town kit' || o.name === 'town flat');
  // Only inspect the walking surface, above the supports and below the handrail.
  const ray = new GFX.Raycaster(new GFX.Vector3(), new GFX.Vector3(0, -1, 0), 0, 0.105);
  function check(x, z) {
    ray.ray.origin.set(x, 0.1, z);
    const hits = ray.intersectObjects(surfaces, true);
    assert.equal(hits.length, 1, `deck at (${x}, ${z})`);
  }
  for (const x of [-76.75, -74.1, -71.25]) {
    for (const z of [31.02, 31.3, 31.55, 50, 68.8]) check(x, z);
  }
  for (const x of bridges) {
    for (const z of [-48.02, -47.98, -47.69, -38.12, -38.02, -37.98]) check(x + 0.23, z);
    // A ray exactly on a shared edge can hit both triangles.
    for (let i = 1; i < 28; i++) check(x - 1.27, -48 + (10 * i) / 28 + 0.001);
  }
});
