import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from 'madness-engine/gfx';
import { buildBody, personById } from '../src/cast.js';

function check(geo) {
  const { position, normal, uv } = geo.attributes;
  assert.equal(position.count, normal.count);
  assert.equal(position.count, uv.count);
  for (const attr of [position, normal, uv]) assert.ok(attr.array.every(Number.isFinite));
  assert.ok(geo.index.array.every(i => i < position.count));
  assert.equal(geo.index.count % 3, 0);
  assert.ok(position.array.every(v => Math.abs(v) < 3));
}

for (const id of ['oshiro', 'rin']) {
  test(id + ' wears a complete gi that moves with the original skeleton', () => {
    const person = personById(id);
    const body = buildBody(G, person, { detail: .7 });
    assert.equal(body.garment('giTop').visible, false);
    const panels = body.group.children.filter(m => m.name.startsWith('Gi '));
    assert.equal(panels.length, 9);
    // Each edge at the lapel-to-collar join should occur twice with
    // opposing winding, including on the female cut.
    const binding = panels.find(m => m.name === 'Gi jacket / binding').geometry.index.array;
    const edges = new Map();
    for (let i = 0; i < binding.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = binding[i+j], b = binding[i+(j+1)%3];
        const key = a + '/' + b;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    for (const [start, step, count] of [[3310,1,12], [3921,1,12], [3934,49,7], [3982,49,7]]) {
      for (let i = 0; i < count; i++) {
        const a = start + i * step, b = a + step;
        assert.equal(edges.get(a + '/' + b), 1);
        assert.equal(edges.get(b + '/' + a), 1);
      }
    }
    const sleeve = panels.find(m => m.name === 'Gi jacket sleeves / canvas');
    const obi = panels.find(m => m.name === 'Gi jacket / obi');
    assert.deepEqual(obi.material.color, new G.Color(person.look.belt));
    assert.deepEqual(sleeve.material.color, new G.Color(person.look.gi));
    const rest = sleeve.geometry.attributes.position.array.slice();
    for (const move of [
      { clip: 'attack', attack: 'roundhouse', stance: 'karate' },
      { clip: 'stance', stance: 'seiza' },
      { clip: 'stance', stance: person.stance },
    ]) {
      body.pose({ ...move, time: .25, t: .44 });
      assert.ok(sleeve.geometry.attributes.position.array.some((v,i) => Math.abs(v-rest[i]) > .01), JSON.stringify(move));
      for (const m of panels) check(m.geometry);
      check(body.body.geometry);
    }
  });
}

test('street clothes retain their material groups and follow a punch', () => {
  const body = buildBody(G, personById('k15'), { detail: .7 });
  const shirt = body.garment('tshirt').geometry;
  const rest = shirt.attributes.position.array.slice();
  body.pose({ clip: 'attack', attack: 'jab', t: .42, stance: 'boxing', time: .3 });
  assert.ok(shirt.attributes.position.array.some((v, i) => Math.abs(v - rest[i]) > .02));
  for (const garment of ['tshirt', 'shorts']) {
    const geo = body.garment(garment).geometry;
    check(geo);
    assert.equal(geo.groups.reduce((n, g) => n + g.count, 0), geo.index.count);
    assert.equal(geo.attributes.color.count, geo.attributes.position.count);
  }
});
