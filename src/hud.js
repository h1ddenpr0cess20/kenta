/**
 * The fight's screen: both fighters' health (with the white of what was just lost draining after
 * it), guard, rounds won and Ki, the clock, the big words ("Round 2", "Hajime!", "K.O."), the
 * prompts (the tips, the aim of a spar, how to end it), and the little words that pop off a hit.
 */
const $ = (sel, root = document) => root.querySelector(sel);

export function createHud(root = document.getElementById('hud')) {
  const sides = ['.side.p1', '.side.p2'].map((s) => {
    const el = $(s, root);
    return { el, name: $('[data-name]', el), title: $('[data-title]', el), life: $('.life', el), now: $('.now', el), lag: $('.lag', el), guard: $('.guard', el), guardFill: $('.guard i', el), pips: $('.pips', el), lagValue: 1, shown: -1 };
  });
  const edges = ['.edge.p1', '.edge.p2'].map((s) => { const el = $(s, root); return { el, fill: $('.bar i', el), label: $('span', el) }; });
  const clock = $('#clock', root), round = $('#round', root), banner = $('#banner', root), prompt = $('#prompt', root);
  let bannerFor = 0, rounds = 2;

  const hud = {
    /** Shows the fight's screen; `bare`, only its words (the training has no health to show). */
    show(on, bare = false) { root.classList.toggle('on', on); root.classList.toggle('bare', on && bare); },

    /** A new match: the names (or `names`, as the story calls them), and `need` rounds to win. */
    setup(fighters, need, labels = ['', ''], names = null) {
      rounds = need;
      fighters.forEach((f, i) => {
        const s = sides[i];
        s.name.textContent = names?.[i] ?? f.def.name;
        s.title.textContent = labels[i] || f.def.title;
        s.lagValue = 1;
        s.pips.innerHTML = '<b></b>'.repeat(need);
        s.el.style.setProperty('--hue', f.def.hue);
      });
      hud.banner(null);
      hud.prompt(null);
    },

    /** Once a frame, from the match. */
    update(m, dt) {
      m.fighters.forEach((f, i) => {
        const s = sides[i];
        const v = Math.max(0, f.health / f.maxHealth);
        // The white catches up after a moment, the way it does.
        if (v > s.lagValue) s.lagValue = v;
        else if (f.lastHurt > 0.45) s.lagValue = Math.max(v, s.lagValue - dt * 0.6);
        s.now.style.width = `${(v * 100).toFixed(2)}%`;
        s.lag.style.width = `${(s.lagValue * 100).toFixed(2)}%`;
        s.life.classList.toggle('low', v < 0.25);
        s.guardFill.style.width = `${Math.max(0, f.guard).toFixed(1)}%`;
        s.guard.classList.toggle('broken', f.guard < 30);
        if (s.shown !== m.wins[i]) {
          s.shown = m.wins[i];
          [...s.pips.children].forEach((p, k) => p.classList.toggle('won', k < m.wins[i]));
        }
        const e = edges[i];
        e.fill.style.width = `${f.edge.toFixed(1)}%`;
        e.el.classList.toggle('full', f.edge >= 100);
      });
      clock.textContent = m.clock > 0 && Number.isFinite(m.clock) && m.clock < 1e6 ? String(Math.ceil(m.clock)) : '∞';
      clock.classList.toggle('low', m.clock > 0 && m.clock <= 10 && m.phase === 'fight');
      round.textContent = rounds > 1 ? `Round ${m.round}` : '';
      if (bannerFor > 0) { bannerFor -= dt; if (bannerFor <= 0) banner.classList.remove('show'); }
    },

    /** The big words, for `time` seconds (or until changed); null clears them. */
    banner(text, { sub = '', tone = '', time = 1.4 } = {}) {
      if (!text) { banner.classList.remove('show'); bannerFor = 0; return; }
      banner.className = tone;
      banner.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
      void banner.offsetWidth;
      banner.classList.add('show');
      bannerFor = time;
    },

    /** The prompt under the fight (HTML), or null. */
    prompt(html) {
      if (!html) { prompt.classList.remove('show'); return; }
      prompt.innerHTML = html;
      prompt.classList.add('show');
    },

    /** Little words off a hit, at screen point (x, y). */
    pop(text, x, y, color = '#fff') {
      const el = document.createElement('div');
      el.className = 'pop shade';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.color = color;
      root.appendChild(el);
      setTimeout(() => el.remove(), 950);
    },
  };
  return hud;
}
