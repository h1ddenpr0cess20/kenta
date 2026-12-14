import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as GFX from 'madness-engine/gfx';
import { BUILDS, customizationFor } from 'madness-engine/people';
import { KENTA, PEOPLE, buildBody, personById } from '../src/cast.js';

test('cast adjustments stay within slider ranges after adding the build preset', () => {
  for (const { id, features, sex } of PEOPLE) {
    const slots = customizationFor(sex).flatMap((group) => group.slots);
    for (const [key, preset] of Object.entries(BUILDS[features.build])) {
      const { min, max } = slots.find((slot) => slot.key === key);
      const value = preset + (features[key] ?? 0);
      assert.ok(value >= min && value <= max, id + ' ' + key);
    }
  }
});

test('changing into the first gi preserves Kenta’s proportions and adult stature stays consistent', () => {
  assert.deepEqual(personById('k15').features, personById('k15g').features);
  const heights = KENTA.map((person) => buildBody(GFX, { ...person, outfit: [] }, { detail: 0.5 }).height);
  assert.equal(heights[0], heights[1]);
  assert.ok(heights[2] > heights[1] && heights[3] > heights[2]);
  const adult = heights.slice(4);
  assert.ok(Math.max(...adult) - Math.min(...adult) < 0.02);
});
