import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from 'madness-engine/gfx';
import { boat } from '../src/world.js';

test('the fishing fleet and ferry float at the quay with finite transforms', () => {
  for (const id of ['shoei', 'tender', 'dinghy', 'launch', 'ferry']) {
    const { group, live } = boat(G, id, -6, 11.6, { yaw: Math.PI / 2, y: -1.4 });
    if (id === 'shoei') {
      assert.ok(group.getObjectByName('Second Chance'));
      assert.ok(group.getObjectByName('Signwriting').geometry.index.count > 0);
      assert.ok(group.getObjectByName('Fishing gear'));
    }
    for (const time of [0, 2.1, 6.7]) {
      live(time);
      const bounds = new G.Box3().setFromObject(group);
      assert.ok(bounds.min.y < -1.4 && bounds.max.y > -1.4, id);
      assert.ok(bounds.min.z > 9 && bounds.max.z < 14, id);
    }
  }
});
