import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import { lines } from '../tools/lines.mjs';
import clips from '../src/voice.json' with { type: 'json' };
import takes from '../src/dub.json' with { type: 'json' };
import { speak } from '../src/speech.js';

test('each spoken story line has a unique recording, including branches', () => {
  assert.equal(new Set(Object.values(clips)).size, lines.size);
  for (const [key, { id }] of lines) {
    assert.equal(clips[key], id, key);
    assert.ok(statSync(new URL('../public/voice/' + id + '.mp3', import.meta.url)).size > 500, key);
  }
});

function fixture(t) {
  const events = [];
  const audio = { sfx: {}, ctx: {
    currentTime: 1,
    decodeAudioData: async () => ({ duration: 3 }),
    createBufferSource: () => ({
      connect(bus) { assert.equal(bus, audio.sfx); },
      start(at, offset) { events.push(offset); },
      stop() { events.push('stop'); },
    }),
  } };
  t.mock.method(globalThis, 'fetch', async () => new Response('clip'));
  const begin = () => speak(audio, 'kenta', 'Depends what they say.', () => events.push('fallback'));
  return { begin, audio, events };
}

test('pause resumes at the saved position and cannot revive a stopped line', async t => {
  const { begin, audio, events } = fixture(t);
  const line = begin();
  line.pause(true);
  await tick();
  assert.deepEqual(events, []);
  line.pause(false);
  audio.ctx.currentTime += 0.75;
  line.pause(true);
  line.pause(false);
  line.stop();
  assert.deepEqual(events, [0, 'stop', 0.75, 'stop']);
});

test('a skipped line stays silent even if decoding finishes late', async t => {
  const { begin, events } = fixture(t);
  begin().stop();
  await tick();
  assert.deepEqual(events, []);
});

test('missing or invalid audio restores blips', async t => {
  const { begin, audio, events } = fixture(t);
  globalThis.fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 404 }));
  begin();
  await tick();
  audio.ctx.decodeAudioData = async () => { throw Error('codec'); };
  begin();
  await tick();
  assert.deepEqual(events, ['fallback', 'fallback']);
  assert.equal(speak(audio, 'sora', '...', null), null);
});


test('the remastered track contains unique takes for existing subtitle keys', () => {
  const keys = new Set(Object.values(clips));
  assert.equal(takes.length, new Set(takes).size);
  for (const id of takes) {
    assert.ok(keys.has(id), id);
    assert.ok(statSync(new URL('../public/dub/' + id + '.mp3', import.meta.url)).size > 500, id);
  }
});

test('an unavailable remaster falls back to the same line on the original track', async t => {
  const { audio, events } = fixture(t);
  const urls = [];
  globalThis.fetch.mock.mockImplementation(async url => {
    urls.push(url);
    return new Response('clip', { status: url.includes('/dub/') ? 404 : 200 });
  });
  const line = speak(audio, 'kenta', 'Depends what they say.', () => events.push('fallback'), { remastered: true });
  await tick();
  assert.deepEqual(urls, ['./dub/e07fd094afb1.mp3', './voice/e07fd094afb1.mp3']);
  assert.deepEqual(events, [0]);
  line.stop();
  urls.length = 0;
  speak(audio, 'sora', 'Are you Oshiro? The one they talk about in Kagoshima?', null, { remastered: true });
  await tick();
  assert.deepEqual(urls, ['./voice/b53db6d31236.mp3']);
});

test('jaw and music follow playback, including a pause and natural completion', async t => {
  const { audio, events } = fixture(t);
  const nodes = [], dips = [];
  const create = audio.ctx.createBufferSource;
  audio.ctx.createBufferSource = () => {
    const node = create();
    nodes.push(node);
    return node;
  };
  const wave = new Float32Array(3000).fill(.14, 500, 710);
  audio.ctx.decodeAudioData = async () => ({ duration: 3, sampleRate: 1000, getChannelData: () => wave });
  const line = speak(audio, 'kenta', 'Depends what they say.', null, { remastered: true, duck: v => dips.push(v) });
  await tick();
  assert.equal(line.level, 0);
  audio.ctx.currentTime += .6;
  assert.ok(line.level > .9);
  const stale = nodes[0].onended;
  line.pause(true);
  assert.equal(line.level, 0);
  line.pause(false);
  stale();
  assert.ok(line.level > .9);
  nodes[1].onended();
  assert.equal(line.level, 0);
  line.stop();
  assert.deepEqual(dips, [true, false, true, false]);
  assert.equal(events.filter(v => v === 'stop').length, 1);
});
