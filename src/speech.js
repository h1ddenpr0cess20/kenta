import clips from './voice.json' with { type: 'json' };

/** One spoken line. The story owns its lifetime, even while it's loading. */
export function speak(audio, role, text, fallback) {
  const id = clips[role + '|' + text];
  if (!id || !audio.ctx) return null;

  const { ctx } = audio;
  const request = new AbortController();
  let buffer, source, started, paused = false, offset = 0;

  function play() {
    if (!buffer || paused || request.signal.aborted || offset >= buffer.duration) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.sfx);
    started = ctx.currentTime;
    source.start(0, offset);
  }

  async function load() {
    try {
      const url = (import.meta.env?.BASE_URL ?? './') + 'voice/' + id + '.mp3';
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error('Missing voice clip');
      buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      play();
    } catch {
      if (!request.signal.aborted) fallback();
    }
  }
  load();

  return {
    pause(on) {
      if (paused === on) return;
      paused = on;
      if (on && source) {
        offset += ctx.currentTime - started;
        source.stop();
        source = null;
      }
      if (!on) play();
    },
    stop() {
      request.abort();
      source?.stop();
    },
  };
}
