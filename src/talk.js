/**
 * What the story puts on the screen: the line being said (whose, in their color, typed out as it is
 * spoken), the choices when there are some, a chapter's title card, and the fade to black between
 * scenes. Each returns a promise the director waits on; `press(name)` and `nav(dir)` are the player's
 * buttons, fed in once a frame by the game.
 */
import { speak } from './speech.js';
import { esc } from './ui.js';

/** How fast lines are typed out (letters a second), by the setting. */
export const SPEEDS = Object.freeze({ slow: 28, normal: 46, fast: 90 });

export function createTalk({ root = document.getElementById('talk'), cardRoot = document.getElementById('card'), fadeRoot = document.getElementById('fade'), sound = null } = {}) {
  const who = root.querySelector('.who'), line = root.querySelector('.line'), more = root.querySelector('.more'), choices = root.querySelector('.choices');
  let current = null; // { text, shown, done, resolve, kind: 'line' | 'choice' | 'card' }
  let skipping = false, voices = true, remastered = true;
  let cps = SPEEDS.normal;
  let since = 0;

  const close = () => { current?.speech?.stop(); root.classList.remove('on', 'choosing', 'narration', 'yell'); current = null; };

  function finish() {
    const c = current;
    if (!c) return;
    if (c.kind === 'line' && c.shown < c.text.length) { c.shown = c.text.length; draw(); return; }
    if (c.kind === 'choice') return;
    if (c.kind === 'card') { cardRoot.classList.remove('on'); current = null; c.resolve(); return; }
    close();
    c.resolve();
  }

  function draw() {
    const c = current;
    if (c?.kind !== 'line') return;
    line.textContent = c.text.slice(0, Math.floor(c.shown));
    more.classList.toggle('on', c.shown >= c.text.length);
  }

  root.addEventListener('pointerdown', (e) => { if (current?.kind === 'line') { e.preventDefault(); finish(); } });
  cardRoot.addEventListener('pointerdown', () => { if (current?.kind === 'card' && since > 0.8) finish(); });

  return {
    voices(on, useDub = true) { voices = on; remastered = useDub; },
    get level() { return current?.speech?.level; },
    pause(on) { current?.speech?.pause(on); },
    get busy() { return !!current; },
    get skipping() { return skipping; },
    /** The typing speed: 'slow', 'normal' or 'fast'. */
    speed(name) { cps = SPEEDS[name] ?? SPEEDS.normal; },
    /** Lines go by on their own, till the next choice, fight or training (the pause menu's Skip). */
    skip(on = true) { skipping = on; if (on && current?.kind === 'line') { current.shown = current.text.length; finish(); } },

    /** A line: `name` (null for narration) in `hue`, `text` typed out. Resolves once read and pressed past. */
    say({ role, name, hue, text, yell = false }) {
      return new Promise((resolve) => {
        if (skipping) { resolve(); return; }
        const c = current = { kind: 'line', text, shown: 0, resolve };
        if (voices && role && sound?.audio) {
          c.speech = speak(sound.audio, role, text, () => { c.speech = null; }, { remastered, duck: sound.duck });
        }
        root.classList.add('on');
        root.classList.toggle('narration', !name);
        root.classList.toggle('yell', yell);
        root.classList.remove('choosing');
        who.textContent = name ?? '';
        who.style.color = hue ?? '';
        root.style.setProperty('--hue', hue ?? '#e8701a');
        choices.innerHTML = '';
        since = 0;
        draw();
      });
    },

    /** The player chooses one of `options` (strings). Resolves with its index. */
    choose(options, prompt = '') {
      skipping = false;
      return new Promise((resolve) => {
        current = { kind: 'choice', options, at: 0, resolve };
        root.classList.add('on', 'choosing');
        root.classList.remove('narration', 'yell');
        who.textContent = prompt || 'You';
        who.style.color = '';
        line.textContent = '';
        more.classList.remove('on');
        choices.innerHTML = options.map((o, i) => `<button class="choice${i === 0 ? ' at' : ''}" data-i="${i}">${esc(o)}</button>`).join('');
        for (const b of choices.querySelectorAll('button')) {
          b.addEventListener('pointerenter', () => { current.at = Number(b.dataset.i); mark(); });
          b.addEventListener('click', (e) => { e.stopPropagation(); current.at = Number(b.dataset.i); pick(); });
        }
      });
    },

    /** A chapter's title card over black: `title`, `sub`, `year`. Resolves after a while, or a press. */
    card({ title, sub, year }) {
      skipping = false;
      return new Promise((resolve) => {
        cardRoot.innerHTML = `<div class="year">${esc(year ?? '')}</div><h1>${esc(title ?? '')}</h1><h2>${esc(sub ?? '')}</h2>`;
        cardRoot.classList.add('on');
        current = { kind: 'card', resolve, until: 4.2 };
        since = 0;
      });
    },

    /** To black ('out') or back from it ('in'), over `seconds`. */
    fade(way, seconds = 0.9) {
      fadeRoot.style.transitionDuration = `${seconds}s`;
      fadeRoot.classList.toggle('on', way === 'out');
      return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    },
    /** Straight to black, or straight back. */
    black(on) { fadeRoot.style.transitionDuration = '0s'; fadeRoot.classList.toggle('on', on); },

    /** Once a frame: the typing, and the card's time. */
    update(dt) {
      since += dt;
      const c = current;
      if (!c) return;
      if (c.kind === 'line' && c.shown < c.text.length) {
        const was = Math.floor(c.shown);
        c.shown = Math.min(c.text.length, c.shown + dt * cps);
        // A little voice: a blip every few letters, in the speaker's own pitch.
        if (!c.speech && sound && Math.floor(c.shown / 3) > Math.floor(was / 3) && /\S/.test(c.text[Math.floor(c.shown) - 1] ?? '')) sound.voice?.(who.textContent);
        draw();
      }
      if (c.kind === 'card' && since >= c.until) finish();
    },

    press(name) {
      const c = current;
      if (!c) return false;
      if (c.kind === 'choice') {
        if (name === 'start' || name === 'light') { pick(); return true; }
        return false;
      }
      if (['start', 'light', 'heavy', 'dodge'].includes(name)) { if (c.kind !== 'card' || since > 0.8) finish(); return true; }
      return false;
    },
    nav(dir) {
      const c = current;
      if (c?.kind !== 'choice') return;
      if (dir === 'up' || dir === 'left') c.at = (c.at + c.options.length - 1) % c.options.length;
      if (dir === 'down' || dir === 'right') c.at = (c.at + 1) % c.options.length;
      sound?.move();
      mark();
    },
    /** Takes everything off the screen (the story stopped). */
    clear() {
      if (current?.kind === 'card') cardRoot.classList.remove('on');
      close();
      skipping = false;
    },
  };

  function mark() {
    choices.querySelectorAll('button').forEach((b, i) => b.classList.toggle('at', i === current.at));
  }
  function pick() {
    const c = current;
    if (c?.kind !== 'choice') return;
    sound?.select();
    close();
    c.resolve(c.at);
  }
}
