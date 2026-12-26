// The first pass includes the introduction. Each track ends on the same
// beat as loopStart, with the room tail blended into the preceding beat.
export const PIECES = Object.freeze({
  title:  { title: 'The Open Hand',       loopStart: 1.50 },
  home:   { title: 'Forty Years Later',   loopStart: 2.62 },
  harbor: { title: 'Hamasaki, 1985',      loopStart: 11.10 },
  dojo:   { title: 'Before Sunrise',      loopStart: 11.26 },
  night:  { title: 'The Night Boats',     loopStart: 3.66 },
  hall:   { title: 'Naha Budokan',        loopStart: 2.46 },
  neon:   { title: 'Above Kabukicho',     loopStart: 11.98 },
  forest: { title: 'The Yanbaru Trail',   loopStart: 9.34 },
  sorrow: { title: 'An Empty House',      loopStart: 12.38 },
  fight:  { title: 'Bare Knuckles',       loopStart: 9.42 },
  duel:   { title: 'Steel on the Beach',  loopStart: 7.74 },
});

export const PIECE_FOR = Object.freeze({
  menu: 'title', title: 'title', home: 'home', harbor: 'harbor', dojo: 'dojo', night: 'night', hall: 'hall',
  alley: 'neon', rooftop: 'neon', neon: 'neon', duel: 'duel', sorrow: 'sorrow', forest: 'forest', fight: 'fight',
});

export function createScore(ctx, out) {
  let current = null, pending = null, heat = 0;
  const gain = ctx.createGain();
  gain.connect(out);
  // Retain just the last cue for the return from a fight. A decoded
  // stereo minute can occupy 22 MiB, even with a compressed download.
  let previous = null;

  function fade(track) {
    if (!track) return;
    const now = ctx.currentTime, volume = track.level.gain;
    const value = volume.value;
    volume.cancelScheduledValues(now);
    volume.setValueAtTime(value, now);
    volume.linearRampToValueAtTime(0, now + .65);
    track.source.stop(now + .68);
    previous = { id: track.id, buffer: track.source.buffer };
  }

  async function start(id) {
    if (pending?.id === id) return;
    pending?.request.abort();
    pending = null;
    if (current?.id === id || !Object.hasOwn(PIECES, id)) return;
    const request = new AbortController();
    pending = { id, request };
    try {
      let buffer = previous?.id === id ? previous.buffer : null;
      if (!buffer) {
        const url = (import.meta.env?.BASE_URL ?? './') + 'score/' + id + '.mp3';
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const bytes = await response.arrayBuffer();
        if (request.signal.aborted) return;
        buffer = await ctx.decodeAudioData(bytes);
      }
      if (request.signal.aborted) return;
      const source = ctx.createBufferSource(), level = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = PIECES[id].loopStart;
      source.loopEnd = buffer.duration;
      source.connect(level);
      level.connect(gain);
      source.onended = () => { source.disconnect(); level.disconnect(); };
      const now = ctx.currentTime;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(1, now + (current ? .65 : .06));
      source.start(now);
      fade(current);
      current = { id, source, level };
    } catch (error) {
      if (!request.signal.aborted) {
        console.warn('Could not play ' + id, error);
        fade(current);
        current = null;
      }
    } finally {
      if (pending?.request === request) pending = null;
    }
  }

  return {
    start,
    stop() {
      pending?.request.abort();
      pending = null;
      fade(current);
      current = previous = null;
    },
    intensity(v) {
      const next = Math.round(Math.max(0, Math.min(1, v)) * 32) / 32;
      if (next === heat) return;
      heat = next;
      gain.gain.setTargetAtTime(1 + heat * .24, ctx.currentTime, .24);
    },
    get playing() { return pending?.id ?? current?.id ?? null; },
  };
}
