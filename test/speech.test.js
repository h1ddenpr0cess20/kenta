import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import { lines } from '../tools/lines.mjs';
import clips from '../src/voice.json' with { type: 'json' };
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
