import clips from './voice.json' with { type: 'json' };
import takes from './dub.json' with { type: 'json' };

const dubbed = new Set(takes);

/** One spoken line. The story owns its lifetime, even while it's loading. */
export function speak(audio, role, text, fallback, { remastered = false, duck } = {}) {
  const id = clips[role + '|' + text];
  if (!id || !audio.ctx) return null;

  const { ctx } = audio;
  const request = new AbortController();
  let buffer, samples, source, started, paused = false, offset = 0;
  const cursor = () => offset + (source ? ctx.currentTime - started : 0);

  function silence() {
    if (!source) return;
    const old = source;
    source = null;
    old.onended = null;
    old.stop();
    duck?.(false);
  }

  function play() {
    if (!buffer || paused || request.signal.aborted || offset >= buffer.duration) return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(audio.sfx);
    node.onended = () => {
      if (source !== node) return;
      offset = buffer.duration;
      source = null;
      duck?.(false);
    };
    started = ctx.currentTime;
    node.start(0, offset);
    source = node;
    duck?.(true);
  }

  async function load() {
    const folders = remastered && dubbed.has(id) ? ['dub', 'voice'] : ['voice'];
    for (const folder of folders) {
      if (request.signal.aborted) return;
      try {
        const url = (import.meta.env?.BASE_URL ?? './') + folder + '/' + id + '.mp3';
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok) continue;
        buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        if (request.signal.aborted) return;
        samples = buffer.getChannelData?.(0);
        play();
        return;
      } catch {
        // A damaged or unavailable take can still have a working original.
        buffer = null;
      }
    }
    if (!request.signal.aborted) fallback();
  }
  load();

  return {
    // A short window follows the recording through pauses and changes of pace.
    // Keep the rig's own syllable shapes, closing the jaw in actual silence.
    get level() {
      if (!source || !samples) return 0;
      const at = Math.floor(cursor() * buffer.sampleRate);
      const start = Math.max(0, at - Math.round(buffer.sampleRate * .035));
      const end = Math.min(samples.length, at + Math.round(buffer.sampleRate * .045));
      if (end <= start) return 0;
      let energy = 0;
      for (let i = start; i < end; i += 4) energy += samples[i] ** 2;
      return Math.min(1, 8 * Math.sqrt(4 * energy / (end - start)));
    },
    pause(on) {
      if (paused === on) return;
      paused = on;
      if (on && source) {
        offset = cursor();
        silence();
      }
      if (!on) play();
    },
    stop() {
      request.abort();
      silence();
    },
  };
}
