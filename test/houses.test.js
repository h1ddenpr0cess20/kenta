import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesher } from 'madness-engine/mesher';
import { createBuildings } from 'madness-classics/buildings';
import { house } from '../src/houses.js';
import { shopfront } from '../src/shopfront.js';
import { HOUSES, zfights } from '../tools/zfight.mjs';

const where = (h) => `${h.A.mat}/${h.B.mat} in the plane n=(${h.A.n.map((x) => x.toFixed(2))}) at (${h.A.v[0].map((x) => x.toFixed(2))})`;

test('no two faces of a house lie in one plane and flicker through each other', () => {
  for (const [type, variant] of HOUSES) {
    const m = new Mesher();
    house(m, type, variant);
    const fights = zfights(m.finish()).filter((h) => !h.same);
    assert.deepEqual(fights.map(where), [], `${type} ${variant}`);
  }
});

test("the Tokyo shopfronts' joinery lies in no face of the building it is on", () => {
  const library = createBuildings();
  for (const type of ['machiya', 'izakaya']) for (let variant = 0; variant < 4; variant++) {
    const m = new Mesher();
    shopfront(m, type, variant);
    const both = {};
    for (const [tag, parts] of [['building', library.modelFor(type, { variant }).parts], ['shopfront', m.finish()]]) {
      for (const [mat, part] of Object.entries(parts)) both[`${tag} ${mat}`] = part;
    }
    const fights = zfights(both, { minArea: 1e-5 }).filter((h) => !h.same && h.A.mat.split(' ')[0] !== h.B.mat.split(' ')[0]);
    assert.deepEqual(fights.map(where), [], `${type} ${variant}`);
  }
});
