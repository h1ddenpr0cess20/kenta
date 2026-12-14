/**
 * Kenta: The Open Hand — the game: the stage, the places, the story (the director playing its beats,
 * the lines and the choices), the fights and the training it hands off, Free Fight, and the menus.
 *
 *     npm install && npm run dev
 *
 * `?renderer=webgl` forces WebGL 2; `?lowres` draws at one pixel per CSS pixel; `?chapter=<id>` starts the
 * story there, past the menus (for a look at one chapter); `?speed=<n>` runs the game n times as fast (for
 * playing the story through in a test).
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { padLabel } from 'madness-engine/gamepad';

import { FIGHT_VIEW, createFightCamera } from './camera.js';
import { explore, townPeople } from './explore.js';
import './presentation.css';
import { activities } from './journey.js';
import { TOWN, placeById, buildPlace } from './places.js';
import { treesReady } from './world.js';
import { personById, kentaById } from './cast.js';
import { createBrain } from './ai.js';
import { createMatch, CPU_CUTS, SLOW } from './match.js';
import { DIFFICULTIES, GRAPHICS, loadSave, writeSave } from './save.js';
import { createPlayerOne, livePads, PAD_BUTTONS } from './controls.js';
import { createSound, MENU_MUSIC } from './sound.js';
import { createFx, createTrail } from './fx.js';
import { createHud } from './hud.js';
import { createRoster } from './roster.js';
import { createTalk } from './talk.js';
import { createDirector, actOf, ACTS } from './director.js';
import { createBoardBreak } from './training.js';
import { CHAPTERS, chapterById, storyFights } from './story.js';
import { esc } from './ui.js';
import * as S from './screens.js';

const params = new URLSearchParams(location.search);
const host = document.getElementById('game');
const loading = document.getElementById('loading');
const menuRoot = document.getElementById('menu');
const forging = document.getElementById('forging');
const meter = document.getElementById('meter');
const touch = matchMedia?.('(pointer: coarse)').matches ?? false;
const SPEED = Math.min(8, Math.max(0.25, Number(params.get('speed')) || 1));

const save = loadSave(CHAPTERS);
let stage;
try {
  stage = await createStage(host, { view: FIGHT_VIEW.createView(), fixtures: 4, label: 'kenta', pixelRatio: params.has('lowres') ? 1 : GRAPHICS[save.settings.graphics].pixelRatio });
} catch (err) {
  loading.classList.add('error');
  loading.querySelector('span').textContent = `This browser can't draw the game (it needs WebGPU or WebGL 2): ${err.message}`;
  throw err;
}
const cam = createFightCamera(stage);
const fx = createFx(GFX, stage.scene);
const sound = createSound(save.settings);
const hud = createHud();
const roster = createRoster(GFX, { detail: save.settings.detail });
const talk = createTalk({ sound });
const v3 = new GFX.Vector3();

// Sound can start only on a click or a key.
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.wake());
addEventListener('keydown', (e) => { if (e.code === 'Tab') e.preventDefault(); });

// ———————————————————————————————————————————————— the player

function toScreen(x, y, z) {
  v3.set(x, y, z).project(stage.camera);
  return { x: (v3.x * 0.5 + 0.5) * host.clientWidth, y: (-v3.y * 0.5 + 0.5) * host.clientHeight, behind: v3.z > 1 };
}
const p1 = createPlayerOne(host, {
  // On a touch screen, a finger held on the fight pushes Kenta toward it.
  anchor: () => (touch && roaming ? toScreen(roaming.hero.x,1,roaming.hero.z) : touch && fight ? toScreen(fight.fighters[0].x, 1, fight.fighters[0].z) : null),
});
for (const b of document.querySelectorAll('#touch [data-press]')) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.wake(); p1.press(b.dataset.press); });
}
for (const b of document.querySelectorAll('#touch [data-hold]')) {
  const on = (v) => (e) => { e.preventDefault(); e.stopPropagation(); p1.hold(b.dataset.hold, v); b.classList.toggle('held', v); };
  b.addEventListener('pointerdown', on(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, on(false));
}
// A click (or a tap) on the picture moves a line on, as the button does.
host.addEventListener('pointerdown', (e) => { if (e.button === 0 && story && !fight && !screen && talk.busy) talk.press('start'); });

// ———————————————————————————————————————————————— places

/** The ocean is one, shared by the places by the sea. */
const shared = {};
const places = new Map();
let place = null;
const builtPlace = (id) => {
  const def = id === 'town' ? TOWN : placeById(id);
  if (!places.has(def.id)) { sound.cover(HELD); places.set(def.id, buildPlace(GFX, stage, def, shared)); }
  return places.get(def.id);
};
/**
 * How long (seconds) a place or a body being made can hold the page up: the music puts that much on ahead first
 * (sound.cover), so it plays on through it.
 */
const HELD = 7;
/** A body for `def` from the roster, the music covered first if it is one to be made. */
function bodyFor(def, ...rest) {
  if (!roster.has(def)) sound.cover(HELD);
  return roster.fighter(def, ...rest);
}
function usePlace(id) {
  const next = builtPlace(id);
  if (place === next) return place;
  place?.leave();
  place = next;
  place.enter();
  fx.setWeather(place.def.weather ?? null);
  return place;
}

const frames = (n) => new Promise((resolve) => { const step = () => (n-- <= 0 ? resolve() : requestAnimationFrame(step)); step(); });

/**
 * Draws fighter `f` once, too small to see, where the camera is looking, and takes it away again: its textures
 * are sent and its shaders compiled now, not on the frame it first steps out.
 */
function upload(f) {
  f.reset(false);
  f.place(stage.target.x, stage.target.z, 0);
  f.root.scale.setScalar(1e-3);
  stage.scene.add(f.root);
  f.pose(0);
  stage.look();
  stage.render();
  f.root.scale.setScalar(1);
  stage.scene.remove(f.root);
}

/**
 * Builds the body of each of `defs` that has none yet, a frame between each, and draws it once (`upload`). A
 * first body takes the engine anything from a fifth of a second to a few seconds to make, the whole page held
 * up meanwhile, so it is made here, behind black and the sign, and never in the middle of a scene, a walk or a
 * menu. Stops early once `alive()` is false (what wanted them was left).
 */
async function ready(defs, alive = () => true, progress = null) {
  for (const [index, def] of [...new Set(defs)].entries()) {
    if (!alive()) return;
    if (!def || roster.built(def)) continue;
    progress?.(index + 1);
    const f = bodyFor(def);
    upload(f);
    roster.release(f);
    await frames(1);
  }
}

// ———————————————————————————————————————————————— what stands behind the menus

/**
 * Kenta at fifty-five in the yard of his dojo, under the title; whoever the cursor is on, in the place they
 * would fight; or a place, empty. A body the roster has not built yet (or a place not made yet) is built a
 * moment after the cursor rests on it, behind the sign, so running along the cards builds none of those it passes.
 */
const preview = (() => {
  let shown = null, pending = null, clock = 0, kind = 'title', strikeIn = 4;

  function clear() {
    if (shown?.fighter) { stage.scene.remove(shown.fighter.root); roster.release(shown.fighter); }
    shown = null;
  }
  function want(key, def, how) {
    kind = how;
    if (shown?.key === key || pending?.key === key) return;
    if (!def) { pending = null; clear(); return; }
    pending = { key, def, wait: roster.has(def) ? 0 : 0.3, slow: !roster.has(def), sign: false };
  }
  function make(def) {
    const f = bodyFor(def);
    f.reset(false);
    f.perform(def.talks ? ACTS.idle : ACTS.stance);
    stage.scene.add(f.root);
    return f;
  }

  return {
    title() {
      usePlace('home');
      want('title:oshiro', kentaById('oshiro'), 'title');
    },
    person(def) {
      if (kind === 'title' || !place) usePlace('home');
      want(def ? `person:${def.id}` : 'none', def, 'person');
    },
    place(id) {
      if (places.has(id)) { usePlace(id); want('none', null, 'place'); return; }
      // A place not made yet is made as a body is: a moment after the cursor rests on it, behind the sign.
      kind = 'place';
      if (pending?.key === `place:${id}`) return;
      clear();
      pending = { key: `place:${id}`, place: id, wait: 0.3, slow: true, sign: false };
    },
    clear() { pending = null; clear(); forging.classList.remove('on'); },

    update(dt) {
      clock += dt;
      if (pending) {
        pending.wait -= dt;
        if (pending.wait <= 0 && pending.slow && !pending.sign) { pending.sign = true; forging.classList.add('on'); }
        else if (pending.wait <= 0) {
          const p = pending;
          pending = null;
          clear();
          if (p.place) usePlace(p.place);
          else shown = { key: p.key, fighter: make(p.def) };
          forging.classList.remove('on');
          dt = 0;
        }
      }
      const view = stage.view;
      const f = shown?.fighter;
      if (kind === 'title') {
        // On the porch steps, the dojo behind him; now and then a strike at the evening.
        if (f) {
          f.place(0.2, -5.4, 0.25);
          strikeIn -= dt;
          if (strikeIn <= 0) { f.perform(actOf(Math.random() < 0.5 ? 'strike:shotei' : 'strike:knife-hand')); strikeIn = 6 + Math.random() * 4; }
          else if (f.acting?.clip === 'attack' && f.since > f.acting.dur) f.perform(ACTS.stance);
        }
        // (Looked at from a little to his left, so he stands to the right of the title.)
        const yaw = 0.3 + Math.sin(clock * 0.08) * 0.22;
        const offset = Math.min(1.5, Math.max(0, (innerWidth / innerHeight - .68) * 2));
        view.aim.yaw = yaw;
        view.aim.pitch = 0.1;
        view.aim.zoom = 0.57;
        stage.target.set(0.2 - Math.cos(yaw) * offset, 1.3, -5.4 + Math.sin(yaw) * offset);
      } else if (kind === 'person' && f) {
        f.place(0, 0, 0.45);
        // Whole, and to the right of the cards and the panel beside them.
        const yaw = 0.45 + Math.sin(clock * 0.25) * 0.22, off = -1.45;
        view.aim.yaw = yaw;
        view.aim.pitch = 0.08;
        view.aim.zoom = 0.46;
        stage.target.set(Math.cos(yaw) * off, 0.95, -Math.sin(yaw) * off);
      } else {
        view.aim.yaw = clock * 0.05;
        view.aim.pitch = 0.22;
        view.aim.zoom = 1.3;
        stage.target.set(0, 1, 0);
      }
      if (f) { f.since += dt; f.pose(dt); }
      view.step(dt);
    },
  };
})();

// ———————————————————————————————————————————————— screens

let roaming = null;
/** Counts the ways into town and out of it: a way in that is overtaken while it gets ready goes no further. */
let townTurn = 0;
function stopExploring() {
  townTurn++;
  roaming?.dispose();
  roaming = null;
}
function journeyMenu(title, sub, options, closable = false, atlas = null) {
  const panel = S.resultsScreen(game, { title, tone:'gold', sub, options });
  panel.el.classList.add('journal-page');
  if (atlas) panel.el.append(atlas);
  const press = panel.press;
  panel.press = name => {
    if (closable && ['back','pause','moves'].includes(name)) {
      open(null);
      return true;
    }
    return press(name);
  };
  open(panel);
}
/** Into town: the town and everyone out in it made first, behind black and the sign, then a fade up on Kenta. */
async function enterTown() {
  game.home({ music: false });
  preview.clear();
  open(null);
  const turn = townTurn, alive = () => townTurn === turn;
  const people = townPeople(save.journey);
  const making = !places.has('town') || people.some((d) => !roster.built(d));
  if (making) {
    talk.black(true);
    // Uploading each new character renders the entire stage. Detach the
    // previous scene while covered, keeping the cached place for later.
    place?.leave();
    place = null;
    forging.classList.add('on');
    await frames(2);
    if (!places.has('town') && alive()) {
      forging.textContent = 'Opening the harbor…';
      await frames(1);
      if (!alive()) return;
      builtPlace('town');
      await frames(1);
    }
    await ready(people, alive, n => { forging.textContent = `Gathering the cast  ·  ${n} / ${people.length}`; });
    forging.textContent = 'Getting ready…';
    forging.classList.remove('on');
    if (!alive()) return;
  }
  usePlace('town').dressTown(save.journey.ending, activities(save.journey).find(t=>t.kind==='crossing'));
  sound.music('harbor');
  roaming = explore({ stage, roster, input:p1, game, menu:journeyMenu, fight:startFight, stop:stopExploring, project:toScreen });
  if (making) talk.fade('in', 0.5);
}
let screen = null;
function open(s) {
  screen = s;
  menuRoot.innerHTML = '';
  if (s) {
    menuRoot.append(s.el);
    menuRoot.className = `on${s.dim ? ' dim' : ''}`;
  } else menuRoot.className = '';
}

/** The game, as the screens see it. */
const game = {
  save, sound, touch, preview, explore: enterTown,
  lastMain: 0,
  open,
  persist: () => writeSave(save),
  label: (action) => p1.label(action),
  padLabel(action) { return padLabel(PAD_BUTTONS[action] ?? action, p1.pad?.family ?? 'generic'); },
  applySettings() {
    const s = save.settings;
    sound.setVolume('music', s.music);
    sound.setVolume('sfx', s.sfx);
    talk.speed(s.text);
    talk.voices(s.voices);
    if (roster.detail !== s.detail) { preview.clear(); roster.clear(); roster.detail = s.detail; }
    const ratio = params.has('lowres') ? 1 : Math.min(globalThis.devicePixelRatio || 1, GRAPHICS[s.graphics].pixelRatio);
    if (stage.renderer.getPixelRatio() !== ratio) stage.renderer.setPixelRatio(ratio);
  },
  resetCamera() { cam.reset(); },
  /**
   * Back to the menus from anywhere: the story stopped, the fight left. With `music` false the music is left as
   * it is (for a way on that puts on its own, so a piece already playing plays on).
   */
  home({ music = true } = {}) {
    stopExploring();
    stopStory();
    leaveFight();
    talk.black(false);
    paused = false;
    sound.intensity(0);
    if (music) sound.music(MENU_MUSIC);
  },
  title() { game.home(); preview.title(); open(S.titleScreen(game)); },
  mainMenu() { game.home(); preview.title(); open(S.mainMenu(game)); },
  chapters() { preview.title(); open(S.chaptersScreen(game, { onBack: () => game.mainMenu() })); },
  options() { preview.title(); open(S.optionsScreen(game, { onBack: () => game.mainMenu() })); },
  howTo() { preview.title(); open(S.howToScreen(game, { onBack: () => game.mainMenu() })); },
  freeFight() {
    S.freeFightFlow(game, {
      onBack: () => game.mainMenu(),
      onFight: ({ you, foe, place: at }) => startFight(freeConfig(you, foe, at)),
    });
  },
  story(id, opts) { playStory(id, opts); },
};

const freeConfig = (you, foe, at) => ({ mode: 'free', you, foe, place: at, rounds: 2, time: 60, finish: true, intro: 'salute', names: [`Kenta, ${you.age}`, foe.name] });

// ———————————————————————————————————————————————— the story

/** The story being played: its chapter, the waits it is in, a training going on, the music it asked for. */
let story = null;

/** Who the beats put on the stage (recursively, through choices and fights), for building ahead. */
function peopleIn(beats, out = new Set()) {
  for (const b of beats) {
    for (const who of Object.values(b.cast ?? {})) out.add(typeof who === 'string' ? who : who.id);
    for (const k of ['then', 'else']) if (b[k]) peopleIn(b[k], out);
    if (b.choice) for (const o of b.choice) if (o.then) peopleIn(o.then, out);
    if (b.fight) for (const k of ['win', 'lose']) if (b.fight[k]) peopleIn(b.fight[k], out);
  }
  return out;
}
function placesIn(beats, out = new Set()) {
  for (const b of beats) {
    if (b.scene) out.add(b.scene);
    for (const k of ['then', 'else']) if (b[k]) placesIn(b[k], out);
    if (b.choice) for (const o of b.choice) if (o.then) placesIn(o.then, out);
  }
  return out;
}
/**
 * Builds what a chapter needs before it starts, over black with the sign up: its places, and its people (each
 * drawn once, `ready`), a frame between each. Nothing is made once the chapter is playing.
 */
async function prepare(ch, my) {
  const alive = () => story === my;
  const ids = [...placesIn(ch.beats)].filter((id) => !places.has(id));
  const people = [...peopleIn(ch.beats)].map(personById);
  if (!ids.length && people.every((d) => roster.built(d))) return;
  forging.classList.add('on');
  await frames(2);
  for (const id of ids) { if (!alive()) break; builtPlace(id); await frames(1); }
  await ready(people, alive);
  forging.classList.remove('on');
}

/** Of the story's fights that end on the knees, how many he won, and of those how many he let up (this telling). */
function endings() {
  const flags = save.flags;
  const ended = storyFights().filter((f) => f.fight.finish && f.id && flags[`${f.id}Won`]);
  const spared = ended.filter((f) => flags[`${f.id}Mercy`]).length;
  return { ended: ended.length, spared, cut: ended.length - spared };
}

/** How it all came out, for the epilogue: how many he let up, and how many he put down. */
function tally() {
  const { ended, spared, cut } = endings();
  if (!ended) return 'He had won nothing worth telling. He told it anyway.';
  const knelt = `Over forty years, ${ended} ${ended === 1 ? 'fighter' : 'fighters'} knelt in front of him at the end of a fight.`;
  if (!cut) return `${knelt} He let every one of them up.`;
  if (!spared) return `${knelt} He put every one of them down. He keeps their names.`;
  return `${knelt} He let ${spared} up with a bow, and put ${cut} down with the knife-hand. He keeps the names of the ${cut}.`;
}

const director = createDirector({
  stage,
  place: (id) => usePlace(id),
  placeDef: () => place?.def,
  body: (def) => bodyFor(def),
  release: (f) => roster.release(f),
  person(id) {
    const def = personById(id);
    if (!def.talks && !def.kenta && !save.met.includes(def.id)) { save.met.push(def.id); writeSave(save); }
    return def;
  },
  flags: () => save.flags,
  saveFlags: () => writeSave(save),
  say: (line) => talk.say(line),
  choose: (texts, prompt) => talk.choose(texts, prompt),
  card: (info) => talk.card(info),
  fade: (way) => talk.fade(way),
  wait: (s) => new Promise((r) => { if (story) story.waits.push({ t: s, r }); else r(); }),
  music: (id) => { if (story) story.music = id; sound.music(id); },
  ringOf: (id) => placeById(id).ring ?? 5,
  mercy(spared) { save[spared ? 'mercy' : 'cuts']++; writeSave(save); },
  tally,
  fight: (o) => new Promise((done) => {
    talk.skip(false);
    startFight({
      mode: 'story', you: o.you, foe: o.foe, place: o.place, names: o.names,
      rounds: o.rounds ?? 2, time: o.time ?? 60, finish: o.finish ?? true, objective: o.objective ?? null, intro: o.intro ?? 'salute',
      hint: o.hint ?? null, mustWin: !!o.mustWin, done,
    });
  }),
  train(o, actor) {
    talk.skip(false);
    // He faces the boards, which are put in front of him, until it is done (not the others, as he would in a scene).
    const was = actor.face;
    actor.face = actor.f.yaw;
    const session = createBoardBreak(GFX, stage, actor, o, { meter, hud, sound, fx, shake });
    story.train = session;
    hud.show(true, true);
    return session.done.then((r) => { if (story) story.train = null; actor.face = was; hud.show(false); return r; });
  },
});

function stopStory() {
  if (!story) return;
  story.train?.cancel();
  story = null;
  director.stop();
  talk.clear();
  meter.classList.remove('on');
  hud.show(false);
}

/** Plays the story from chapter `id` on, a chapter at a time, until the end or the menu. */
async function playStory(id) {
  stopExploring();
  stopStory();
  leaveFight();
  paused = false;
  sound.intensity(0);
  open(null);
  preview.clear();
  talk.black(true);
  let ch = chapterById(id) ?? CHAPTERS[0];
  const my = story = { chapter: ch, waits: [], train: null, music: null };
  while (ch) {
    my.chapter = ch;
    save.chapter = ch.id;
    writeSave(save);
    await prepare(ch, my);
    if (story !== my) return;
    let done;
    try { done = await director.play(ch.beats); } catch (err) {
      // (A beat that breaks: said, and back to the menu, not a story stuck on black.)
      console.error(`The story broke in ${ch.id}:`, err);
      if (story === my) game.mainMenu();
      return;
    }
    if (story !== my || !done) return;
    if (!save.finished.includes(ch.id)) save.finished.push(ch.id);
    const next = CHAPTERS[CHAPTERS.indexOf(ch) + 1] ?? null;
    if (next) save.chapter = next.id;
    writeSave(save);
    // The prologue runs straight into the first chapter; between the others, a breath, and the choice to go on.
    if (ch.n > 0 && !(await between(ch, next, my))) return;
    ch = next;
  }
}

function between(ch, next, my) {
  return new Promise((resolve) => {
    talk.black(true);
    const options = next
      ? [{ label: `Go On: ${next.title}`, value: () => esc(next.name), pick: () => { open(null); resolve(story === my); } },
        { label: 'Main Menu', pick: () => { resolve(false); game.mainMenu(); } }]
      : [{ label: 'Main Menu', pick: () => { resolve(false); game.mainMenu(); } }];
    const sub = next
      ? `${esc(ch.title)} · ${esc(ch.name)}<br><small>Next: ${esc(next.name)}, ${next.year}</small>`
      : `Let up: ${endings().spared} · Put down: ${endings().cut}`;
    open(S.resultsScreen(game, { title: next ? 'Chapter Done' : 'The End', tone: 'gold', sub, options }));
  });
}

function pauseStory() {
  if (!story || paused) return;
  paused = true;
  talk.pause(true);
  open(S.pauseScreen(game, {
    scene: true,
    onResume: () => { paused = false; talk.pause(false); open(null); },
    onSkip: () => { paused = false; open(null); talk.skip(true); },
    onRestart: () => { paused = false; playStory(story.chapter.id); },
    onQuit: () => game.mainMenu(),
  }));
}

// ———————————————————————————————————————————————— the fight

let fight = null;
let paused = false;

function leaveFight() {
  if (!fight) return;
  for (const f of fight.fighters) { stage.scene.remove(f.root); roster.release(f); }
  for (const t of fight.trails) t?.dispose();
  fx.clear();
  hud.show(false);
  hud.banner(null);
  hud.prompt(null);
  fight = null;
  paused = false;
  stage.shake = 0;
}

const kbd = (action) => `<kbd>${esc(game.label(action))}</kbd>`;
/** The tips of the first fight, one after another, a few seconds each. */
const TUTORIAL = () => [
  `Strike ${kbd('light')} · again as it lands, to chain`,
  `Heavy ${kbd('heavy')} · Kick ${kbd('kick')} goes through a guard`,
  `Guard: hold ${kbd('block')} · Dodge ${kbd('dodge')}`,
  `Ki full? ${kbd('art')} lets it go · Kiai ${kbd('taunt')}`,
];

/** Builds the fighters (behind the sign, if any is new) and starts the match. */
async function startFight(cfg) {
  open(null);
  preview.clear();
  leaveFight();
  const needsBuild = !places.has(cfg.place) || !roster.has(cfg.you) || !roster.has(cfg.foe) || cfg.you.id === cfg.foe.id;
  hud.show(true);
  if (needsBuild) { forging.classList.add('on'); await frames(3); }
  const p = usePlace(cfg.place);
  const fighters = [bodyFor(cfg.you), bodyFor(cfg.foe)];
  forging.classList.remove('on');
  for (const f of fighters) stage.scene.add(f.root);
  const level = DIFFICULTIES[save.settings.difficulty];
  fighters[0].dealt = cfg.power ?? 1;
  // (How hard the computer hits, by the difficulty.)
  fighters[1].dealt = level.hurt;
  const brain = createBrain(fighters[1], level);
  const trails = fighters.map((f) => (f.weapon.fists ? null : createTrail(GFX, stage.scene, f.def.hue)));
  const tips = cfg.hint === 'tutorial' ? TUTORIAL() : cfg.hint && cfg.hint !== 'finish' ? [esc(cfg.hint)] : [];
  fight = { cfg, fighters, brain, trails, hitstop: 0, closeness: 0, over: false, tips, tipAt: 0, shownPrompt: null };
  fight.match = createMatch(fighters, {
    rounds: cfg.rounds, time: cfg.time, finish: cfg.finish, objective: cfg.objective, intro: cfg.intro, ring: p.def.ring,
    cuts: ['bow', CPU_CUTS[cfg.foe.id] ?? 'bow'], cpu: [false, true], emit: onEvent,
  });
  const titles = [cfg.you.title, cfg.foe.title];
  hud.setup(fighters, cfg.rounds, titles, cfg.names ?? null);
  // A sword in it: the duel's music. Otherwise the place's own, or the scene's.
  sound.music(!cfg.foe.weapon || cfg.foe.weapon === 'fists' ? (cfg.mode === 'story' && story?.music) || p.def.music : 'duel');
  fight.match.start();
  cam.reset();
  cam.close = 0;
  cam.focus = null;
  for (let i = 0; i < 2; i++) for (const f of fighters) f.pose(0);
  cam.frame(fighters[0], fighters[1], 0, true);
}

const steel = (f) => !f.weapon.fists;
const shake = (amount) => { if (save.settings.shake) stage.shake = Math.max(stage.shake, amount); };
function popAt(f, text, color) {
  const at = toScreen(f.x, 2.05, f.z);
  if (!at.behind) hud.pop(text, at.x, at.y, color);
}
const rumble = (f, strong, weak, duration) => { if (fight?.fighters[0] === f) p1.rumble({ strong, weak, duration }); };
const names = () => fight.cfg.names ?? fight.fighters.map((f) => f.def.name);
/** A bow before it (a dojo, a tournament): the referee's words. On the street, no one's. */
const formal = () => ['rei', 'deep', 'zarei'].includes(fight.cfg.intro);

function onEvent(name, d) {
  if (!fight) return;
  const m = fight.match;
  switch (name) {
    case 'intro': {
      const hint = fight.cfg.hint === 'finish' ? 'Win it, and how it ends is yours' : fight.cfg.objective ? esc(fight.cfg.hint ?? '') : '';
      hud.banner(`${esc(names()[0])}<small>versus ${esc(names()[1])}${hint ? `<br>${hint}` : ''}</small>`, { time: 2 });
      break;
    }
    case 'ready':
      if (fight.cfg.rounds > 1) hud.banner(d.last ? 'Final Round' : `Round ${d.round}`, { time: 1.4 });
      if (d.round > 1) cam.frame(fight.fighters[0], fight.fighters[1], 0, true);
      break;
    case 'fight': hud.banner(formal() ? 'Hajime!' : 'Fight!', { tone: 'gold', time: 0.8 }); sound.bell(); fight.tipAt = 0; break;
    case 'swing': sound.swing(d.move?.def.heavy, d.blade?.speed ?? 1); break;
    case 'kick': sound.kick(); break;
    case 'dodge': sound.step(); break;
    case 'taunt': sound.taunt(); break;
    case 'art': sound.art(); popAt(d, 'Ki Art', '#ffd27a'); shake(0.05); break;
    case 'edgeReady': sound.ready(); if (d === fight.fighters[0]) popAt(d, 'Ki ready', '#ffd27a'); break;
    case 'hit':
      sound.hit(d.heavy || d.art);
      fx.hit(d.at, { heavy: d.heavy, color: d.b.def.accent ?? '#d8d0c0' });
      fight.hitstop = d.heavy || d.art ? 0.09 : 0.05;
      shake(d.heavy ? 0.08 : 0.04);
      if (d.counter) popAt(d.b, 'Counter', '#ffb04a');
      rumble(d.b, d.heavy ? 0.8 : 0.4, 0.6, d.heavy ? 220 : 120);
      rumble(d.a, 0.1, 0.3, 80);
      break;
    case 'block':
      if (steel(d.a) && steel(d.b)) { sound.clang(d.heavy); fx.sparks(d.at, d.heavy ? 20 : 10); } else sound.thud();
      fight.hitstop = 0.035;
      rumble(d.b, 0.15, 0.4, 70);
      break;
    case 'parry':
      if (steel(d.a) && steel(d.b)) { sound.parry(); fx.sparks(d.at, 30, 4.2); } else { sound.step(); sound.ready(); }
      fight.hitstop = 0.12;
      shake(0.05);
      popAt(d.b, 'Parry', '#fff4c8');
      rumble(d.b, 0.2, 0.7, 120);
      break;
    case 'break':
      sound.thud();
      fx.ring(d.b.x, d.b.z, '#ff8a6a', 1.2);
      fight.hitstop = 0.06;
      shake(0.06);
      popAt(d.b, 'Guard break', '#ff8a6a');
      rumble(d.b, 0.6, 0.6, 180);
      break;
    case 'down':
      sound.hit(true);
      setTimeout(() => sound.fall(), 450);
      fx.hit(d.at, { heavy: true, color: d.b.def.accent ?? '#d8d0c0' });
      fx.ring(d.b.x, d.b.z, '#ffffff', 1.8);
      fight.hitstop = 0.1;
      shake(0.1);
      popAt(d.b, d.art ? 'Ki Art' : 'Down', '#ffffff');
      rumble(d.b, 1, 0.8, 300);
      break;
    case 'ko':
      sound.ko();
      setTimeout(() => sound.fall(), 700);
      fx.hit(d.at, { heavy: true, color: d.b.def.accent ?? '#d8d0c0' });
      fx.ring(d.b.x, d.b.z, '#ffd27a', 2.4);
      fight.hitstop = 0.14;
      shake(0.14);
      rumble(d.b, 1, 1, 450);
      break;
    case 'roundKo': hud.banner(formal() && !fight.cfg.finish ? 'Ippon' : 'K.O.', { tone: 'red', sub: d.perfect ? 'Perfect' : '', time: 2 }); break;
    case 'time': hud.banner('Time', { sub: d.winner === null ? 'A draw' : `${esc(names()[d.winner])} takes it`, time: 2 }); break;
    case 'stopped': if (d.by === 'objective') { hud.banner('Yame!', { tone: 'gold', sub: 'That will do.', time: 2 }); sound.bell(); } break;
    case 'finish': hud.banner('K.O.', { tone: 'red', sub: d.perfect ? 'Perfect' : '', time: 1.4 }); break;
    case 'cut': hud.banner(d.cut.name, { tone: 'gold', time: 1.6 }); break;
    case 'cutStrike':
      sound.finalCut();
      m.slow = SLOW.time * 1.3;
      fx.sparks(d.b.root.position.clone().setY(1.2), 16, 2.5);
      shake(0.08);
      break;
    case 'cutFall': sound.fall(); fx.ring(d.b.x, d.b.z, '#ffffff', 2.2); break;
    case 'over': fight.over = true; setTimeout(() => ended(d.winner), 200); break;
    default: break;
  }
}

/** What the HUD's prompt says this frame: how to end it, the aim of a spar, or a tip. */
function promptNow(m, dt) {
  if (m.phase === 'finish') {
    const w = m.results[m.results.length - 1]?.winner;
    return w === 0 && m.t > 0.6 ? `Knife Hand ${kbd('heavy')} &nbsp;·&nbsp; Bow ${kbd('block')}` : null;
  }
  if (m.phase !== 'fight') return null;
  if (fight.tips.length) {
    fight.tipAt += dt;
    const i = Math.floor(fight.tipAt / 4);
    if (i < fight.tips.length) return fight.tips[i];
  }
  const g = m.goal;
  if (g?.hits) return `Hits ${Math.min(g.hits, g.landed ?? 0)} / ${g.hits}`;
  if (g?.survive) return `Stand ${Math.floor(Math.min(g.survive, g.stood))} / ${g.survive} s`;
  return null;
}

/** The fight is over: in the story, back to it (or try again); in Free Fight, what next. */
async function ended(winner) {
  if (!fight) return;
  const { cfg, match: m, fighters } = fight;
  const last = m.results[m.results.length - 1];
  const won = cfg.objective ? !!m.goal?.met || (winner === 0 && last?.by === 'ko') : winner === 0;
  save.record[won ? 'wins' : 'losses']++;
  writeSave(save);
  if (cfg.mode === 'journey') {
    leaveFight();
    sound.intensity(0);
    cfg.done(won);
    return;
  }
  if (cfg.mode !== 'story') { freeResults(won); return; }
  const result = { won, mercy: won ? m.mercy : null, by: last?.by ?? null, gaveUp: false, sides: fighters.map((f) => ({ x: f.x, z: f.z, yaw: f.yaw, state: f.state })) };
  const back = async (r) => {
    open(null);
    await talk.fade('out', 0.4);
    leaveFight();
    if (story?.music) sound.music(story.music);
    sound.intensity(0);
    cfg.done(r);
    talk.fade('in', 0.5);
  };
  if (won) { back(result); return; }
  // Lost. A fight the story needs won is tried again (or given up); one it doesn't, the story goes on from.
  const options = [{ label: 'Try Again', pick: () => startFight(cfg) }];
  const levels = Object.keys(DIFFICULTIES), at = levels.indexOf(save.settings.difficulty);
  if (at > 0) options.push({ label: 'Try Again, Easier', value: () => `<b>${DIFFICULTIES[levels[at - 1]].name}</b>`, pick: () => { save.settings.difficulty = levels[at - 1]; writeSave(save); startFight(cfg); } });
  if (!cfg.mustWin) options.unshift({ label: 'Go On', value: () => 'The story goes on from here', pick: () => back(result) });
  else options.push({ label: 'Give Up', value: () => 'Back to the menu', pick: () => { cfg.done({ ...result, gaveUp: true }); game.mainMenu(); } });
  hud.show(false);
  open(S.resultsScreen(game, { title: 'Down', tone: 'blood', sub: cfg.mustWin ? 'This one has to be won.' : '', options }));
}

function freeResults(won) {
  const { cfg } = fight;
  hud.show(false);
  open(S.resultsScreen(game, {
    title: won ? 'You Win' : 'You Lose', tone: won ? 'gold' : 'blood',
    sub: won && fight.match.cutDone ? esc(fight.match.mercy ? 'You let them up.' : 'You put them down.') : '',
    options: [
      { label: 'Rematch', pick: () => startFight(cfg) },
      { label: 'Change Fighters', pick: () => { leaveFight(); game.freeFight(); } },
      { label: 'Main Menu', pick: () => game.mainMenu() },
    ],
  }));
}

function pauseFight() {
  if (!fight || fight.over || paused) return;
  paused = true;
  open(S.pauseScreen(game, {
    def: fight.cfg.you,
    onResume: () => { paused = false; open(null); },
    onRestart: () => { paused = false; startFight(fight.cfg); },
    onQuit: () => game.mainMenu(),
  }));
}
function pause() { if (fight) pauseFight(); else if (story) pauseStory(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && (fight || (story && !screen))) pause(); });
document.querySelector('#touch [data-press="pause"]')?.addEventListener('click', () => pause());

// ———————————————————————————————————————————————— the loop

const none = () => ({ mx: 0, mz: 0, light: false, heavy: false, kick: false, art: false, dodge: false, taunt: false, block: false });
let time = 0;
const perf = { ms: 0, dt: 0 };
function frame(dt) {
  const t0 = performance.now();
  step(dt);
  perf.ms += (performance.now() - t0 - perf.ms) * 0.05;
  perf.dt += (dt - perf.dt) * 0.05;
}

function step(dt) {
  time += dt;
  p1.poll(dt, stage.view.yaw);
  livePads();
  if (p1.has('mute')) sound.toggleMute();

  let menuTook = false;
  if (screen) {
    menuTook = true;
    const shown = screen, still = () => screen === shown;
    for (const d of p1.nav) if (still()) screen.nav(d);
    for (const p of p1.presses) if (!still() || screen.press(p)) break;
  }

  if (fight) updateFight(dt, menuTook);
  else if (roaming) { if (!menuTook && !screen) roaming.update(dt); }
  else if (story) updateStory(dt, menuTook);
  else if (!screen?.el.classList.contains('journal-page')) { preview.update(dt); fx.update(dt); }
  place?.update(dt, time, stage.target);
  fx.weather(dt, stage.target.x, stage.target.z);
  stage.shake *= Math.exp(-dt * 14);
}

function updateStory(dt, menuTook) {
  if (!menuTook && !paused && ['pause', 'moves'].some((k) => p1.has(k))) { pauseStory(); return; }
  if (paused || screen) return;
  for (const w of [...story.waits]) {
    w.t -= dt;
    if (w.t <= 0) { story.waits.splice(story.waits.indexOf(w), 1); w.r(); }
  }
  if (!menuTook) {
    if (story.train) story.train.update(dt, p1.presses);
    else {
      for (const d of p1.nav) talk.nav(d);
      for (const p of p1.presses) if (talk.press(p)) break;
    }
  }
  talk.update(dt);
  director.update(dt);
  fx.update(dt);
}

function updateFight(dt, menuTook) {
  const { match, fighters, trails } = fight;
  if (!menuTook && !paused && !screen && ['pause', 'moves'].some((k) => p1.has(k))) pauseFight();
  if (p1.has('home')) cam.reset();

  if (!paused) {
    let scale = 1;
    if (fight.hitstop > 0) { fight.hitstop -= dt; scale = 0.04; }
    const gdtGuess = dt * scale * match.scale;
    const intents = [fight.over ? none() : p1.intent(), fight.over ? none() : fight.brain(gdtGuess, fighters[0])];
    const gdt = match.update(dt * scale, intents);
    fx.update(gdt);
    fighters.forEach((f, i) => {
      if (trails[i] && (f.state === 'attack' || f.state === 'cut') && f.strikeNow && !f.move?.def.kick) trails[i].push(f.strikeNow[0], f.strikeNow[1], gdt, f.state === 'cut' ? 1 : 0.85);
      else trails[i]?.fade(dt);
    });
    // Those watching from round the ring.
    if (story) director.update(gdt, { camera: false });
  }

  cam.steer(p1.view(dt));
  const close = ['finish', 'cut'].includes(match.phase) || (match.phase === 'over' && match.cutDone) ? 1 : 0;
  fight.closeness += (close - fight.closeness) * (1 - Math.exp(-dt * 2.5));
  cam.close = fight.closeness;
  const low = Math.min(...fighters.map((f) => f.health / f.maxHealth));
  const deciding = match.wins.some((w) => w >= fight.cfg.rounds - 1);
  sound.intensity(['finish', 'cut', 'over'].includes(match.phase) ? 1 : 0.35 + 0.45 * (1 - low) + (deciding ? 0.25 : 0));
  cam.frame(fighters[0], fighters[1], dt);
  hud.update(match, dt);
  const prompt = paused ? null : promptNow(match, dt);
  if (prompt !== fight.shownPrompt) { fight.shownPrompt = prompt; hud.prompt(prompt); }
}

// ———————————————————————————————————————————————— go

game.applySettings();
{
  // Warm the title scene only when needed. Draw the dojo and its keeper once so their
  // shaders are compiled and their textures sent before the title wants them.
  const label = loading.querySelector('span');
  label.textContent = 'Planting the trees…';
  await treesReady;
  label.textContent = 'Sweeping the yard…';
  await frames(1);
  if (!params.has('town')) {
    usePlace('home');
    label.textContent = 'Lighting the lanterns…';
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
    const f = roster.fighter(kentaById('oshiro'));
    upload(f);
    roster.release(f);
  }
}

if (params.has('town')) enterTown();
else if (params.has('chapter')) playStory(params.get('chapter'));
else { preview.title(); open(S.titleScreen(game)); sound.music(MENU_MUSIC); }
{
  let last = null, due = 0;
  stage.renderer.setAnimationLoop((now) => {
    if (now < due - 1) return;
    due = Math.max(due + 1000 / 60, now - 1000 / 60);
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(dt * SPEED);
    stage.look();
    stage.render();
  });
}
loading.classList.add('hidden');

// For tests and the curious.
globalThis.kenta = {
  game, stage, director, talk, save, perf, roster, usePlace, startFight, playStory, freeConfig,
  get roaming() { return roaming; }, get fight() { return fight; }, get story() { return story; }, get place() { return place; }, get screen() { return screen; },
};
