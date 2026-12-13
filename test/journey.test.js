import test from 'node:test';
import assert from 'node:assert/strict';
import { clear, move, cameraRange } from '../src/island.js';
import { activities, bonus, journey, memories, resolveBout } from '../src/journey.js';
import { checkSave } from '../src/save.js';
import { PEOPLE, KENTA, hasPerson } from '../src/cast.js';
import { PLACES } from '../src/places.js';

test('every quest location can be reached on foot from the harbor', () => {
  const queue = [[0, 26]],
    seen = new Set(['0,26']);
  for (const [x, z] of queue) {
    for (const next of [
      [x + 1, z],
      [x - 1, z],
      [x, z + 1],
      [x, z - 1],
    ]) {
      if (clear(...next) && !seen.has(next.join())) {
        seen.add(next.join());
        queue.push(next);
      }
    }
  }
  for (let age = 0; age <= 8; age++)
    for (let mail = 0; mail <= 6; mail++) {
      const tasks = activities({ age, mail });
      for (const t of tasks) {
        assert.ok(seen.has([t.x, t.z].join()), t.label);
        if (t.person) assert.ok(hasPerson(t.person));
      }
      assert.equal(tasks.filter((t) => t.kind === 'story').length, age === 8 ? 0 : 1);
    }
});
test('movement slides along walls and cannot tunnel or walk off the quay', () => {
  const p = { x: 11, z: 4 };
  move(p, 2, 25);
  assert.equal(p.x > 12, true);
  assert.ok(p.z < 9 && clear(p.x, p.z));
  assert.ok(cameraRange(p, 0, 0.2, 6) < 2);
  p.x = 0;
  move(p, 0, 100);
  assert.ok(p.z <= 30 && p.z > 29);
});
test('all eight ages, losses, repeat rivals, training reset and postgame', () => {
  const state = journey();
  assert.equal(bonus(state), 0);
  for (const [i, chapter] of memories.entries()) {
    assert.equal(chapter.hero, KENTA[i].id);
    assert.ok(PLACES.some((p) => p.id === chapter.place));
    resolveBout(state, 'rival', true);
    const first = bonus(state);
    resolveBout(state, 'rival', true);
    assert.equal(bonus(state), first);
    state.training = 3;
    resolveBout(state, 'story', false);
    assert.equal(state.age, i);
    assert.equal(state.training, 3);
    resolveBout(state, 'story', true);
    assert.equal(state.age, i + 1);
    assert.equal(state.training, 0);
    assert.deepEqual(checkSave({ journey: state }).journey, state);
  }
  assert.equal(state.rivals, 255);
  assert.equal(state.age, 8);
});
test('old saves and impossible coordinates recover safely', () => {
  assert.deepEqual(checkSave({ chapter: 'dojo' }).journey, journey());
  assert.deepEqual(journey({ x: 11, z: 13, age: -1, mail: NaN, training: 1.2 }), journey());
  assert.deepEqual(journey(null), journey());
});
test('wardrobe rules prevent broken combinations from returning', () => {
  for (const c of PEOPLE) {
    const has = (g) => c.outfit.includes(g);
    assert.ok(!has('giPants') && !has('boots'), c.id);
    if (has('belt')) assert.ok(has('giTop') && has('trousers') && c.look.wool && c.look.gi, c.id);
    if (has('hoodie')) assert.ok(!has('tshirt'), c.id);
  }
});
