// Every chapter plays through to its end, however its fights leave the two who fought: the director walks
// everyone to their marks afterwards and nobody stands waiting for someone else forever (the story froze when
// Tetsu walked up after the fight on the quay).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../src/director.js';
import { CHAPTERS } from '../src/story.js';
import { placeById } from '../src/places.js';
import { personById } from '../src/cast.js';

const DT = 1 / 30;
/** Simulated seconds the story may go without anything happening (a line, a fight, a card) before it is stuck. */
const STUCK = 40;

function random(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}

function body() {
  return {
    x: 0, z: 0, yaw: 0, since: 0, root: { visible: true }, body: { height: 1.7 },
    place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; },
    perform() {}, pose() {}, reset() {},
  };
}

async function playChapter(chapter, seed) {
  const rand = random(seed);
  let place = null, clock = 0, last = 0, lastWhat = 'start';
  const waits = [];
  const happened = (what) => { last = clock; lastWhat = what; };
  const director = createDirector({
    stage: { scene: { add() {}, remove() {} }, view: { aim: {}, yaw: 0, pitch: 0, zoom: 1, step() {} }, target: { x: 0, y: 0, z: 0 } },
    place: (id) => { place = placeById(id); },
    placeDef: () => place,
    body,
    release() {},
    person: (id) => personById(id),
    flags: (() => { const f = {}; return () => f; })(),
    say: ({ text }) => { happened(`line "${text?.slice(0, 40)}"`); return Promise.resolve(); },
    choose: (options) => { happened('choice'); return Promise.resolve(Math.floor(rand() * options.length)); },
    fight: (o) => {
      happened(`fight ${o.id}`);
      // The two end up anywhere in the ring, standing, knelt or down.
      const ring = o.ring ?? place?.ring ?? 3;
      const side = () => {
        const r = Math.sqrt(rand()) * ring, a = rand() * Math.PI * 2;
        return { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: rand() * Math.PI * 2, state: ['idle', 'ko', 'kneel', 'idle'][Math.floor(rand() * 4)] };
      };
      const won = o.mustWin || rand() < 0.5;
      return Promise.resolve({ won, mercy: won ? rand() < 0.5 : null, by: 'ko', gaveUp: false, sides: [side(), side()] });
    },
    train: () => { happened('training'); return Promise.resolve({ passed: true, score: 3 }); },
    card: () => { happened('card'); return Promise.resolve(); },
    fade: () => Promise.resolve(),
    music() {},
    tally: () => 'tally',
    wait: (s) => new Promise((r) => waits.push({ t: s, r })),
    ringOf: (id) => placeById(id).ring ?? 5,
  });
  let done = false;
  director.play(chapter.beats).then(() => { done = true; });
  while (!done) {
    await new Promise((r) => setImmediate(r));
    director.update(DT);
    clock += DT;
    for (const w of [...waits]) if ((w.t -= DT) <= 0) { waits.splice(waits.indexOf(w), 1); w.r(); }
    if (clock - last > STUCK) {
      const walking = [...director.cast.values()].filter((a) => a.walk)
        .map((a) => `${a.role} at ${a.f.x.toFixed(2)},${a.f.z.toFixed(2)} → ${a.walk.to?.map((v) => v.toFixed(2))}`);
      director.stop();
      assert.fail(`${chapter.id} (seed ${seed}) stuck after ${lastWhat}; still walking: ${walking.join('; ') || 'nobody'}`);
    }
  }
}

test('every chapter plays to its end, wherever its fights leave everyone', async () => {
  for (const chapter of CHAPTERS) {
    for (let seed = 1; seed <= 25; seed++) await playChapter(chapter, seed);
  }
});
