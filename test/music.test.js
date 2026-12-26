import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { createScore, PIECES } from '../src/music.js';

test('every scene and fight cue has a packaged loop', () => {
  const base = new URL('../public/score/', import.meta.url);
  assert.deepEqual(readdirSync(base).sort(), Object.keys(PIECES).sort().map(id => id + '.mp3'));
  for (const [id, cue] of Object.entries(PIECES)) {
    assert.ok(cue.loopStart > 0 && cue.loopStart < 15);
    assert.ok(statSync(new URL(id + '.mp3', base)).size > 500000, id);
  }
});

function fixture(t) {
  const sources = [], urls = [];
  const ctx = {
    currentTime: 3,
    createGain() {
      return { connect() {}, disconnect() {}, gain: {
        value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {},
      } };
    },
    createBufferSource() {
      const node = {
        connect() {}, disconnect() {},
        start() { sources.push(this); },
        stop(at) { this.stopped = at; },
      };
      return node;
    },
    decodeAudioData: async () => ({ duration: 52 }),
  };
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(url);
    return new Response('clip');
  });
  return { ctx, score: createScore(ctx, {}), sources, urls };
}

test('music loops after the intro and crossfades back to the cached scene after combat', async t => {
  const { score, sources, urls } = fixture(t);
  await score.start('harbor');
  await score.start('harbor');
  assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, true);
  assert.equal(sources[0].loopStart, PIECES.harbor.loopStart);
  assert.equal(sources[0].loopEnd, 52);
  await score.start('fight');
  assert.ok(sources[0].stopped > 3);
  await score.start('harbor');
  assert.equal(sources[0].buffer, sources[2].buffer);
  assert.deepEqual(urls, ['./score/harbor.mp3', './score/fight.mp3']);
  score.stop();
  assert.ok(sources[2].stopped);
  assert.equal(score.playing, null);
});

test('a delayed decode cannot restart the previous scene or undo stop', async t => {
  const { score, ctx, sources } = fixture(t);
  await score.start('home');
  for (const back of [true, false]) {
    const decoding = Promise.withResolvers(), ready = Promise.withResolvers();
    ctx.decodeAudioData = () => { ready.resolve(); return decoding.promise; };
    const pending = score.start('duel');
    await ready.promise;
    if (back) await score.start('home');
    else score.stop();
    decoding.resolve({ duration: 52 });
    await pending;
    assert.equal(sources.length, 1);
    assert.equal(score.playing, back ? 'home' : null);
  }
});
