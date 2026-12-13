import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { TOWN, buildPlace } from '../src/places.js';
import { sites } from '../src/island.js';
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
