/**
 * Every menu screen. Each is built from the game (main.js), shown with `game.open(screen)`, and
 * steered by `nav(dir)` and `press(name)`. What stands in 3D behind it (Kenta in the yard of his
 * dojo, or the fighter under the cursor) it asks of `game.preview`.
 */
import { h, list, cycle, esc } from './ui.js';
import { KENTA, PEOPLE, personById } from './cast.js';
import { PLACES, placeById } from './places.js';
import { CHAPTERS, PLAYABLE } from './story.js';
import { DIFFICULTIES, GRAPHICS, freshSave, restartStory } from './save.js';

/** What each move is called on the screen. */
export const MOVE_NAMES = Object.freeze({
  jab: 'Jab', cross: 'Cross', hook: 'Hook', uppercut: 'Uppercut', elbow: 'Elbow', palm: 'Palm Strike', haymaker: 'Haymaker',
  'palm-heel': 'Palm Heel Drive', 'elbow-smash': 'Elbow Smash', 'knife-hand': 'Knife Hand', 'oi-zuki': 'Lunge Punch', 'gyaku-zuki': 'Reverse Punch',
  shotei: 'Palm Heel', seiken: 'One Blow', 'mae-geri': 'Front Kick', 'front-kick': 'Front Kick', 'side-kick': 'Side Kick', roundhouse: 'Roundhouse',
  knee: 'Knee', 'spin-kick': 'Spinning Back Kick', 'back-kick': 'Back Kick',
  slash: 'Slash', thrust: 'Thrust', sweep: 'Sweep', rising: 'Rising Cut', men: 'Head Cut', chop: 'Cleave', smite: 'Smite', lunge: 'Lunge', whirl: 'Whirlwind',
  bunt: 'Short Swing', swing: 'Swing', homer: 'Home Run',
});
const STANCES = {
  boxing: 'Hands up', karate: 'Zenkutsu-dachi (front stance)', taekwondo: 'Taekwondo guard', batter: 'At the plate', fencing: 'En garde',
  kendo: 'Chudan (middle guard)', hasso: 'Hasso (shoulder guard)', jodan: 'Jodan (high guard)', iai: 'Iai (blade sheathed)',
};
const WEAPON_NAMES = { fists: 'Empty hands', knife: 'Knife', bat: 'Baseball bat', katana: 'Katana', greatsword: 'Greatsword' };

const kbd = (s) => `<kbd>${esc(s)}</kbd>`;
const meter = (v, most = 1.6, least = 0.6) => `<div class="meter"><i style="width:${Math.round(100 * Math.min(1, Math.max(0.05, (v - least) / (most - least))))}%"></i></div>`;

// ———————————————————————————————————————————————— how far the story has got

/** The furthest chapter number reached (finished, or the one being played). */
export function reachedN(save) {
  const at = CHAPTERS.find((c) => c.id === save.chapter)?.n ?? 0;
  return Math.max(at, ...save.finished.map((id) => CHAPTERS.find((c) => c.id === id)?.n ?? 0));
}
/** Which chapter each of Kenta's stages first appears in. */
const STAGE_CHAPTER = { k15: 1, k15g: 2, k17: 3, k19: 4, k24: 5, k31: 6, k42: 7, oshiro: 8 };
const freeProgress = save => Math.max(reachedN(save), Math.min(KENTA.length, (save.journey?.age ?? 0) + 1));
export const stageOpen = (save, id) => freeProgress(save) >= (STAGE_CHAPTER[id] ?? 9) || (id === 'oshiro' && save.finished.includes('open'));
export const placeOpen = (save, id) => PLAYABLE.some((c) => c.n <= freeProgress(save) && (c.place === id || JSON.stringify(c.beats).includes(`"scene":"${id}"`)));
const foes = (save) => PEOPLE.filter((p) => !p.talks && !p.kenta && save.met.includes(p.id));

// ———————————————————————————————————————————————— title and main menu

/** The press-start screen. */
export function titleScreen(game) {
  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'mast', html: '<span>Okinawa</span><i></i>1985 — 2025' }),
    h('h1', { class: 'logo', html: 'Kenta<em>The Open Hand</em>' }),
    h('button', { class: 'press' }, game.touch ? 'Tap to begin' : 'Press ' + game.label('start')),
    h('div', { class: 'edition' }, 'Remastered edition'),
  );
  el.addEventListener('click', () => game.mainMenu());
  return { el, poster:true, nav() {}, press(name) { if (name === 'start' || name === 'tap') { game.sound.select(); game.mainMenu(); return true; } return false; } };
}

export function mainMenu(game) {
  const s = game.save;
  const at = CHAPTERS.find((c) => c.id === s.chapter);
  const begun = s.finished.length > 0 || s.chapter !== 'prologue' || Object.keys(s.flags).length > 0;
  const done = s.finished.includes('open');
  const items = [
    { label: 'Explore Hamasaki', value: () => 'Open world · '+KENTA[Math.min(s.journey.age,7)].year, pick: game.explore },
    {
      label: begun && !done ? 'Continue chapters' : done ? 'Replay chapters' : 'Classic story',
      value: () => (done ? 'Told to the end · play it again' : begun ? `${esc(at.title)}: <b>${esc(at.name)}</b>` : 'Begin at the beginning'),
      pick: () => (done ? game.chapters() : game.story(s.chapter)),
    },
    { label: 'Chapters', value: () => `<b>${Math.max(0, reachedN(s))}</b> of ${PLAYABLE.length} reached`, pick: () => game.chapters() },
    { label: 'Free Fight', value: () => (foes(s).length ? `${foes(s).length} met` : 'Meet someone in the story first'), pick: () => (foes(s).length ? game.freeFight() : game.sound.nope()) },
    { label: 'Options', pick: () => game.options() },
    { label: 'How to Play', pick: () => game.howTo() },
  ];
  const menu = list(items, { sound: game.sound, start: game.lastMain ?? 0, onFocus: (_, i) => { game.lastMain = i; } });
  const el = h('div', { class: 'screen main-menu' },
    h('div', { class: 'head' }, h('div', { class: 'logo shade small', html: 'Kenta<em>The Open Hand</em>' })),
    menu.el,
    h('div', { class: 'foot shade', html: `${kbd(game.label('start'))} choose · ${kbd(game.label('back'))} back${s.mercy + s.cuts ? ` · Let up ${s.mercy} · Put down ${s.cuts}` : ''}` }),
  );
  return { el, poster:true, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); game.title(); return true; } return menu.press(name); }, refresh: menu.refresh };
}

// ———————————————————————————————————————————————— chapters

export function chaptersScreen(game, { onBack }) {
  const s = game.save;
  const reached = reachedN(s);
  const info = h('div', { class: 'card side-panel' });
  const open = (c) => c.n <= Math.max(1, reached) || s.finished.includes(c.id);
  const focus = (c) => {
    const k = personById(c.kenta);
    info.innerHTML = open(c)
      ? `<h2>${esc(c.name)}</h2><h3>${esc(c.title)} · ${esc(placeById(c.place).name)} · ${c.year}</h3><p>${esc(c.blurb)}</p>
        <div class="stats"><span>Kenta</span><div>${esc(k.title)}, ${k.age}</div><span>Stance</span><div>${esc(STANCES[k.stance] ?? k.stance)}</div>
        <span>Done</span><div>${s.finished.includes(c.id) ? 'Yes' : 'Not yet'}</div></div>`
      : `<h2>${esc(c.title)}</h2><h3>Not yet</h3><p>Play the story on to reach it.</p>`;
    game.preview.person(open(c) ? k : null);
  };
  const menu = list(PLAYABLE.map((c) => ({
    label: () => `${c.n}. ${open(c) ? esc(c.name) : '···'}`,
    value: () => (s.finished.includes(c.id) ? '<b>✓</b>' : c.id === s.chapter ? 'here' : ''),
    pick: () => (open(c) ? game.story(c.id, { replay: s.finished.includes(c.id) }) : game.sound.nope()),
  })), { sound: game.sound, start: Math.max(0, PLAYABLE.findIndex((c) => c.id === s.chapter)), onFocus: (_, i) => focus(PLAYABLE[i]) });
  focus(PLAYABLE[menu.index]);
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'shade' }, 'Chapters')),
    h('div', { class: 'cols' }, menu.el, info),
    h('div', { class: 'foot shade', html: `${kbd(game.label('start'))} play · ${kbd(game.label('back'))} back · A chapter played again picks up the choices made before it` }),
  );
  return { el, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); onBack(); return true; } return menu.press(name); } };
}

// ———————————————————————————————————————————————— free fight

/** A grid of people, the one under the cursor shown big. `onPick(def)`; `onBack()`. */
export function pickScreen(game, { title, people, isOpen = () => true, locked = 'Not yet', startId, onPick, onBack, note = '' }) {
  let index = Math.max(0, people.findIndex((c) => c.id === startId));
  const cards = people.map((c, i) => {
    const card = h('div', { class: 'who-card', style: `--hue:${c.hue}` },
      h('b', {}, isOpen(c) ? (c.kenta ? `Kenta, ${c.age}` : c.name) : '???'), h('small', {}, isOpen(c) ? c.title : locked));
    card.addEventListener('pointerenter', () => { index = i; draw(); });
    card.addEventListener('click', () => { index = i; draw(); pick(); });
    return card;
  });
  const info = h('div', { class: 'card side-panel' });
  function draw() {
    cards.forEach((c, i) => { c.classList.toggle('focus', i === index); c.classList.toggle('locked', !isOpen(people[i])); });
    const c = people[index];
    if (!isOpen(c)) { info.innerHTML = `<h2>???</h2><h3>${esc(locked)}</h3>`; game.preview.person(null); return; }
    info.innerHTML = `<h2>${esc(c.name)}</h2><h3>${esc(c.title)}${c.year ? ` · ${c.year}` : ''}</h3><p>${esc(c.blurb ?? '')}</p>
      <div class="stats">
        <span>Health</span>${meter(c.health, 200, 60)}
        <span>Speed</span>${meter(c.speed, 1.2, 0.75)}
        <span>Power</span>${meter(c.power, 1.4, 0.35)}
        <span>Stance</span><div>${esc(STANCES[c.stance] ?? c.stance)}</div>
        <span>Chain</span><div>${c.chain.map((m) => MOVE_NAMES[m] ?? m).join(' → ')}</div>
        <span>Heavy</span><div>${MOVE_NAMES[c.heavy] ?? c.heavy}</div>
        <span>Kick</span><div>${MOVE_NAMES[c.kick] ?? c.kick}</div>
        <span>With</span><div>${WEAPON_NAMES[c.weapon ?? 'fists']}</div>
      </div>`;
    game.preview.person(c);
  }
  function pick() {
    const c = people[index];
    if (!isOpen(c)) { game.sound.nope(); return; }
    game.sound.select();
    onPick(c);
  }
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'shade' }, title)),
    h('div', { class: 'cols' }, h('div', { class: 'grid' }, cards), info),
    h('div', { class: 'foot shade', html: `${note}${kbd(game.label('start'))} pick · ${kbd(game.label('back'))} back` }),
  );
  draw();
  return {
    el,
    nav(dir) {
      const cols = getComputedStyle(cards[0].parentElement).gridTemplateColumns.split(' ').length || 4, n = people.length;
      if (dir === 'left') index = (index + n - 1) % n;
      if (dir === 'right') index = (index + 1) % n;
      if (dir === 'up') index = (index + n - cols) % n;
      if (dir === 'down') index = (index + cols) % n;
      game.sound.move();
      draw();
    },
    press(name) {
      if (name === 'start') { pick(); return true; }
      if (name === 'back') { game.sound.back(); onBack(); return true; }
      return false;
    },
  };
}

/** Free Fight: which Kenta, against whom (anyone met in the story), and where. */
export function freeFightFlow(game, { onFight, onBack }) {
  const s = game.save;
  const pickYou = () => game.open(pickScreen(game, {
    title: 'Free Fight · Which Kenta', people: KENTA, isOpen: (c) => stageOpen(s, c.id), locked: 'Further on in the story',
    startId: game.lastYou ?? 'k15', onBack,
    onPick: (you) => { game.lastYou = you.id; pickFoe(you); },
  }));
  const pickFoe = (you) => game.open(pickScreen(game, {
    title: 'Free Fight · Against', people: PEOPLE.filter((p) => !p.talks && !p.kenta), isOpen: (c) => s.met.includes(c.id), locked: 'Not met yet',
    startId: game.lastFoe, onBack: pickYou,
    onPick: (foe) => { game.lastFoe = foe.id; pickPlace(you, foe); },
  }));
  const pickPlace = (you, foe) => {
    const open = PLACES.filter((p) => placeOpen(s, p.id));
    const info = h('div', { class: 'card side-panel' });
    const focus = (p) => { info.innerHTML = `<h2>${esc(p.name)}</h2><p>${esc(p.blurb)}</p>`; game.preview.place(p.id); };
    const menu = list(open.map((p) => ({ label: p.name, pick: () => onFight({ you, foe, place: p.id }) })),
      { sound: game.sound, start: Math.max(0, open.findIndex((p) => p.id === game.lastPlace)), onFocus: (_, i) => { game.lastPlace = open[i].id; focus(open[i]); } });
    focus(open[menu.index]);
    const el = h('div', { class: 'screen' },
      h('div', { class: 'head' }, h('h1', { class: 'shade' }, 'Free Fight · Where')),
      h('div', { class: 'cols' }, menu.el, info),
      h('div', { class: 'foot shade', html: `${kbd(game.label('start'))} fight · ${kbd(game.label('back'))} back` }),
    );
    game.open({ el, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); pickFoe(you); return true; } return menu.press(name); } });
  };
  pickYou();
}

// ———————————————————————————————————————————————— options, how to play

export function optionsScreen(game, { onBack }) {
  const s = game.save.settings;
  const set = () => { game.persist(); game.applySettings(); };
  const levels = Object.keys(DIFFICULTIES);
  let erase = 0, restart = 0, townReset = false;
  const pct = (v) => `<b>${Math.round(v * 100)}%</b>`;
  const step = (k, by) => { s[k] = Math.round(Math.min(1, Math.max(0, s[k] + by)) * 10) / 10; set(); };
  const texts = ['slow', 'normal', 'fast'];
  const voice = () => !s.voices ? 'Blips' : s.remastered ? 'Remastered' : 'Original';
  const changeVoice = dir => {
    const next = cycle(['Remastered', 'Original', 'Blips'], voice(), dir);
    s.voices = next !== 'Blips';
    s.remastered = next === 'Remastered';
    set();
  };
  const flip = (k) => () => { s[k] = !s[k]; set(); };
  const menu = list([
    { label: 'Difficulty', value: () => `<b>${DIFFICULTIES[s.difficulty].name}</b>`, left: () => { s.difficulty = cycle(levels, s.difficulty, -1); set(); }, right: () => { s.difficulty = cycle(levels, s.difficulty, 1); set(); } },
    { label: 'Text Speed', value: () => `<b>${s.text[0].toUpperCase()}${s.text.slice(1)}</b>`, left: () => { s.text = cycle(texts, s.text, -1); set(); }, right: () => { s.text = cycle(texts, s.text, 1); set(); } },
    { label: 'Music', value: () => pct(s.music), left: () => step('music', -0.1), right: () => step('music', 0.1) },
    { label: 'Effects', value: () => pct(s.sfx), left: () => step('sfx', -0.1), right: () => step('sfx', 0.1) },
    { label: 'Story Voices', value: voice, left: () => changeVoice(-1), right: () => changeVoice(1) },
    { label: 'Screen Shake', value: () => `<b>${s.shake ? 'On' : 'Off'}</b>`, left: flip('shake'), right: flip('shake') },
    { label: 'Graphics', value: () => `<b>${GRAPHICS[s.graphics].name}</b>`, left: () => { s.graphics = cycle(Object.keys(GRAPHICS), s.graphics, -1); set(); }, right: () => { s.graphics = cycle(Object.keys(GRAPHICS), s.graphics, 1); set(); } },
    { label: 'Model Detail', value: () => `<b>${s.detail >= 1 ? 'High' : 'Standard'}</b>`, left: () => { s.detail = s.detail >= 1 ? 0.7 : 1; set(); }, right: () => { s.detail = s.detail >= 1 ? 0.7 : 1; set(); } },
    { label: () => townReset ? 'Reset Hamasaki progress?' : 'Restart open world', value: () => townReset ? 'Press again to reset' : 'Life stages, training and errands', pick: () => {
      if (!townReset) { townReset = true; return; }
      townReset = false;
      game.save.journey = freshSave().journey;
      game.persist();
      game.sound.back();
    } },
    { label: () => (restart ? 'Really start the story over?' : 'Restart classic story'), value: () => (restart ? `<b>${kbd(game.label('start'))} again</b>` : 'Chapters and choices'), pick: () => {
      if (!restart) { restart = 1; return; }
      restart = 0;
      restartStory(game.save);
      game.persist();
      game.sound.back();
    } },
    { label: () => (erase ? 'Really erase everything?' : 'Erase Save'), value: () => (erase ? `<b>${kbd(game.label('start'))} again to erase</b>` : 'The story, who you met, settings'), pick: () => {
      if (!erase) { erase = 1; return; }
      erase = 0;
      Object.assign(game.save, freshSave());
      game.persist(); game.applySettings();
      game.sound.back();
    } },
    { label: 'Back', pick: () => onBack() },
  ], { sound: game.sound, onFocus: () => { erase = 0; restart = 0; townReset = false; } });
  const el = h('div', { class: 'screen' },
    h('div', { class: 'head' }, h('h1', { class: 'shade' }, 'Options')),
    menu.el,
    h('div', { class: 'foot shade', html: `← → change · ${kbd(game.label('back'))} back` }),
  );
  return { el, nav: menu.nav, press(name) { if (name === 'back') { game.sound.back(); onBack(); return true; } return menu.press(name); } };
}

/** What each button does, for the pad and the keys. */
function controlsTable(game) {
  const pad = (a) => kbd(game.padLabel(a));
  const rows = [
    ['Move', 'Left stick', 'WASD / arrows'],
    ['Strike (press again as it lands to chain on)', pad('light'), `${kbd('J')} or ${kbd('Z')}`],
    ['Heavy · at the end: the knife-hand', pad('heavy'), `${kbd('K')} or ${kbd('X')}`],
    ['Kick (breaks a guard)', pad('kick'), `${kbd('L')} or ${kbd('V')}`],
    ['Dodge (with a direction to sidestep)', pad('dodge'), kbd('Space')],
    ['Guard (hold) · at the end: the bow', `${pad('block')} or ${kbd(game.padLabel('rt'))}`, kbd('Shift')],
    ['Ki Art (when the Ki is full)', pad('art'), kbd('U')],
    ['Kiai (a shout: a little Ki)', pad('taunt'), kbd('T')],
    ['Talk on · choose', pad('start'), `${kbd('Enter')} or ${kbd('J')} · click`],
    ['Camera: turn and tilt', 'Right stick', `${kbd('Q')} ${kbd('E')} · right-drag`],
    ['Camera: zoom', 'D-pad up / down', `${kbd('+')} ${kbd('−')} · wheel`],
    ['Camera: back to the fight', 'Right stick press', kbd('C')],
    ['Pause · skip a scene', pad('pause'), kbd('Esc')],
    ['Mute', '', kbd('M')],
  ];
  return `<table><tr><th></th><th>Controller</th><th>Keys</th></tr>${rows.map(([a, p, k]) => `<tr><td>${a}</td><td>${p}</td><td>${k}</td></tr>`).join('')}</table>`;
}

export function howToScreen(game, { onBack }) {
  const body = h('div', { class: 'help card', html: `
    <h2>Explore Hamasaki</h2>
    <p>Walk with WASD or the left stick. Hold Shift or guard to run. Turn with Q and E or the right stick. Approach a marker and press Enter or the south button. Tab or Escape opens the journal. Progress saves automatically.</p>
    <p>Select an activity in the journal to trace a route. Gold marks a turning point in Kenta’s life. Green drills build strength until the next stage. Win a red match once per age and deliver blue parcels for lasting bonuses.</p>
    <p>Follow the purple lanterns from the float shop to uncover the story of the night boats. Each clue opens a shortcut in Return trips. Finish the trail to choose where the town hangs six lights and earn a lasting 5% power boost.</p>
    <h2>Classic story</h2>
    <p>Kenta Oshiro, from fifteen to fifty-five: eight chapters, each a different time of his life, and he fights as he was then. A street kid swinging haymakers, a white belt learning to lunge, a doorman with elbows, a sensei with a spinning kick. What you choose in the talking is remembered, and some of it comes back.</p>
    <p>Some fights you have to win; the story waits for you, and you can try again. Some you may lose, and the story goes on another way. Sparring in the dojo has an aim of its own: land so many, or stand so long.</p>
    <h2>The fight</h2>
    <p>Take their health to nothing to win a round; win enough rounds to win the match. <b>Strike</b> starts your chain; press it again as each blow lands to run the chain on. <b>Heavy</b> is slow and hits hard: it knocks them down if it catches them winding up. A <b>kick</b> goes straight through a guard.</p>
    <p><b>Guard</b> takes blows on your forearms; it wears down, and an empty guard breaks. Put it up just as a blow arrives and it is a <b>parry</b>. <b>Dodge</b> with a direction to sidestep, or with none to hop back.</p>
    <p>Landing, taking and guarding fill your <b>Ki</b>. Full, the Ki Art lets go a run of strikes no guard can stop.</p>
    <h2>The end of a fight</h2>
    <p>The blow that wins a match puts them on their knees. It is yours to end: <b>Heavy</b> for the knife-hand, or <b>Guard</b> for a bow, and you let them up. Kenta remembers which.</p>
    <h2>Controls</h2>
    ${controlsTable(game)}` });
  const el = h('div', { class: 'screen' }, h('div', { class: 'head' }, h('h1', { class: 'shade' }, 'How to Play')), body,
    h('div', { class: 'foot shade', html: `${kbd(game.label('back'))} back` }));
  return {
    el,
    nav(dir) { if (dir === 'up') el.scrollBy(0, -80); if (dir === 'down') el.scrollBy(0, 80); },
    press(name) { if (name === 'back' || name === 'start') { game.sound.back(); onBack(); return true; } return false; },
  };
}

/** A fighter's moves, with the buttons for them. */
export function moveList(game, def) {
  const k = (a) => kbd(game.label(a));
  return `<dl class="moves">
    <dt>${k('light')} ${k('light')} ${k('light')}</dt><dd><b>${def.chain.map((m) => MOVE_NAMES[m] ?? m).join(' → ')}</b></dd>
    <dt>${k('heavy')}</dt><dd><b>${MOVE_NAMES[def.heavy] ?? def.heavy}</b> · knocks down on a counter</dd>
    <dt>${k('kick')}</dt><dd><b>${MOVE_NAMES[def.kick] ?? def.kick}</b> · through any guard</dd>
    <dt>${k('art')}</dt><dd><b>Ki Art: ${def.art.map((m) => MOVE_NAMES[m] ?? m).join(' → ')}</b> · when the Ki is full</dd>
    <dt>${k('block')}</dt><dd><b>Guard</b> · just as it lands: <b>Parry</b></dd>
    <dt>${k('dodge')}</dt><dd><b>Dodge</b> · with a direction, sidestep</dd>
    <dt>${k('heavy')} / ${k('block')}</dt><dd>on the deciding knockout: <b>Knife Hand</b>, or <b>Bow</b></dd>
  </dl>`;
}

/** Paused: in a fight (`def` is whoever you are), or in a scene (`scene`: it can be skipped). */
export function pauseScreen(game, { def = null, scene = false, onResume, onQuit, onRestart = null, onSkip = null }) {
  const side = def ? h('div', { class: 'card side-panel', html: `<h2>${esc(def.name)}</h2><h3>${esc(def.title)}</h3>${moveList(game, def)}` }) : null;
  const items = [{ label: 'Resume', pick: onResume }];
  if (scene && onSkip) items.push({ label: 'Skip Scene', value: () => 'To the next choice or fight', pick: onSkip });
  if (onRestart) items.push({ label: def ? 'Restart Fight' : 'Restart Chapter', pick: onRestart });
  if (def) items.push({ label: 'Reset Camera', pick: () => { game.resetCamera(); onResume(); } });
  items.push({ label: 'Quit to Menu', pick: onQuit });
  const menu = list(items, { sound: game.sound });
  const el = h('div', { class: 'screen' }, h('div', { class: 'head' }, h('h1', { class: 'shade' }, 'Paused')), h('div', { class: 'cols' }, menu.el, side));
  return { el, dim: true, nav: menu.nav, press(name) { if (name === 'back' || name === 'pause') { game.sound.back(); onResume(); return true; } return menu.press(name); } };
}

/** After a fight: who won, and where next. */
export function resultsScreen(game, { title, tone = '', sub = '', options }) {
  const menu = list(options.map((o) => ({ label: o.label, value: o.value, pick: o.pick })), { sound: game.sound });
  const el = h('div', { class: 'screen results' },
    h('div', { class: 'big shade', style: tone ? `color:var(--${tone})` : '' }, title),
    sub ? h('div', { class: 'news shade', html: sub }) : null,
    h('div', { style: 'margin-top:16px' }, menu.el),
  );
  return { el, dim: true, nav: menu.nav, press: menu.press };
}
