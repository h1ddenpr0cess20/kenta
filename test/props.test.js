import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesher } from 'madness-engine/mesher';
import * as props from '../src/props.js';
import { zfights } from '../tools/zfight.mjs';

// Each prop is drawn once into a template by stamps.mesh; this stand-in keeps the drawing.
function templates(place) {
  const drawn = {};
  place({ mesh(key, draw) { drawn[key] = draw; } });
  return Object.entries(drawn);
}

const every = (stamps) => {
  props.torii(stamps, 0, 0);
  props.stoneLantern(stamps, 0, 0);
  props.paperLantern(stamps, 0, 2, 0);
  props.streetLamp(stamps, 0, 0);
  props.utilityPole(stamps, 0, 0);
  props.makiwara(stamps, 0, 0);
  props.floats(stamps, -2, 2, 1.5, 0);
  for (const count of [1, 2, 3, 4, 5]) props.crates(stamps, 0, 0, { count });
  props.bollard(stamps, 0, 0);
  props.netPile(stamps, 0, 0);
  props.kiln(stamps, 0, 0);
  for (let seed = 0; seed < 6; seed++) props.hibiscus(stamps, 0, 0, seed);
  props.stall(stamps, 0, 0);
  props.bunting(stamps, 0, 0);
  for (const open of [true, false]) props.shisa(stamps, 0, 0, 0, { open });
  props.gatepost(stamps, 0, 0);
  props.coralWall(stamps, 0, 0, 6, 2);
  props.rail(stamps, 0, -4, 4, 3);
};

const where = (h) => `${h.A.mat}/${h.B.mat} in the plane n=(${h.A.n.map((x) => x.toFixed(2))}) at (${h.A.v[0].map((x) => x.toFixed(2))})`;

test('no two faces of a prop lie in one plane and flicker through each other', () => {
  const all = templates(every);
  assert.ok(all.length > 20);
  for (const [key, draw] of all) {
    const m = new Mesher();
    draw(m);
    const fights = zfights(m.finish()).filter((h) => !h.same);
    assert.deepEqual(fights.map(where), [], key);
  }
});
