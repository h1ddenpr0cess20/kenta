import test from 'node:test';
import assert from 'node:assert/strict';
import { directions } from '../src/chart.js';
import { clear, move, cameraRange, sites } from '../src/island.js';
import { activities, advanceCrossing, bonus, crossing, endings, journey, memories, resolveBout, returnTrips, walkerAt } from '../src/journey.js';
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

test('every return trip lands on clear ground, survives reload and allows walking away', () => {
  for (let step = 0; step <= crossing.length; step++) {
    const state = journey({ crossing: step, ending: step === crossing.length ? 'bridge' : '' });
    const stops = returnTrips(state);
    assert.equal(stops.length, step + 1);
    for (const { x, z, name } of stops) {
      const landed = { ...state, x, z };
      assert.ok(clear(x, z), name);
      assert.deepEqual(checkSave({ journey: landed }).journey, landed, name);
      const position = { x, z };
      move(position, 0.2, 0);
      assert.ok(position.x > x, name);
    }
  }
});

test('villagers only appear once when errands, drills and rival matches coincide', () => {
  for (let age = 0; age <= memories.length; age++) {
    for (let step = 0; step <= crossing.length; step++) {
      for (let mail = 0; mail <= 6; mail++) {
        const people = activities({ age, crossing: step, mail }).map(t => t.person).filter(Boolean);
        people.push(walkerAt(age));
        assert.equal(new Set(people).size, people.length, 'memory ' + age + ' with ' + people);
      }
    }
  }
});

test('each tracked route is walkable, including simultaneous errands, trials and postgame', () => {
  const targets = new Map();
  for (let age = 0; age <= 8; age++)
    for (let step = 0; step <= crossing.length; step++)
      for (let mail = 0; mail <= 6; mail++) {
        const tasks = activities({ age, crossing: step, mail });
        for (const t of tasks) {
          assert.ok(clear(t.x, t.z), t.label + ' ' + t.x + ',' + t.z);
          assert.equal(tasks.filter((o) => o.x === t.x && o.z === t.z).length, 1);
          targets.set([t.x, t.z].join(), t);
        }
      }
  for (const t of targets.values()) {
    const guide = directions(t);
    for (const [x, z] of Object.values(sites)) {
      const route = guide({ x, z });
      assert.deepEqual(route[0], [x, z]);
      assert.deepEqual(route.at(-1), [t.x, t.z]);
      for (let i = 1; i < route.length; i++) {
        const [a, b] = route[i - 1],
          [c, d] = route[i];
        assert.equal(Math.abs(a - c) + Math.abs(b - d), 1);
        assert.ok(clear((a + c) / 2, (b + d) / 2), t.label + ' ' + [a, b, c, d]);
      }
    }
  }
});
test('the canal and sea stop movement except on bridges and the breakwater', () => {
  for (const x of [-54, 0, 54, 27]) {
    const p = { x, z: -36 };
    move(p, 0, -16);
    assert.equal(p.z < -48, x !== 27);
  }
  const p = { x: -74, z: 29 };
  move(p, 0, 80);
  assert.ok(p.z >= 65 && p.z < 69);
  move(p, 55, 0);
  assert.ok(p.x <= -71);
});
test('the night boats can be completed after the main story, once, with either ending', () => {
  for (const ending of Object.keys(endings)) {
    let s = journey({ age: 8, training: 2, mail: 6, rivals: 3, track: 'crossing' });
    const initial = bonus(s);
    for (const [i, step] of crossing.entries()) {
      assert.equal(s.crossing, i);
      assert.equal(activities(s).find((t) => t.kind === 'crossing').label, step.title);
      if (step.person) {
        assert.ok(hasPerson(step.person) && !PEOPLE.find((p) => p.id === step.person).talks);
        assert.ok(PLACES.some((p) => p.id === step.place));
        resolveBout(s, 'crossing', false);
        assert.equal(s.crossing, i);
        resolveBout(s, 'crossing', true);
      } else {
        if (i === crossing.length - 1) {
          advanceCrossing(s, 'invalid');
          assert.equal(s.crossing, i);
        }
        advanceCrossing(s, ending);
      }
      assert.deepEqual(checkSave({ journey: s }).journey, s);
    }
    assert.equal(s.ending, ending);
    assert.ok(!activities(s).some((t) => t.kind === 'crossing'));
    advanceCrossing(s, ending);
    assert.equal(Math.round((bonus(s) - initial) * 100), 5);
    assert.equal(s.crossing, crossing.length);
  }
});
