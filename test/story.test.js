// The story's data holds together: every place, person, mark, act, move and piece of music a beat names is
// real; whoever speaks is in the scene; every flag a condition reads is set somewhere; every fight is fightable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, PLAYABLE, chapterById, storyFights } from '../src/story.js';
import { PLACES } from '../src/places.js';
import { hasPerson, personById } from '../src/cast.js';
import { MARKS, ACTS, holds } from '../src/director.js';
import { MOVES } from '../src/moves.js';
import { PIECE_FOR, PIECES } from '../src/music.js';

const placeIds = new Set(PLACES.map((p) => p.id));
const idOf = (who) => (typeof who === 'string' ? who : who?.id);

/** Every beat, with the chapter, the place and the roles on the stage when it plays. */
function walk(fn) {
  for (const ch of CHAPTERS) {
    const visit = (beats, at) => {
      for (const b of beats) {
        if (b.scene) { at.place = b.scene; at.roles = { ...b.cast }; }
        if (b.cast && !b.scene) at.roles = { ...at.roles, ...b.cast };
        fn(b, ch, at);
        if (b.leave) for (const r of [].concat(b.leave)) delete at.roles[r];
        for (const k of ['then', 'else']) if (b[k]) visit(b[k], { ...at, roles: { ...at.roles } });
        if (b.choice) for (const o of b.choice) if (o.then) visit(o.then, { ...at, roles: { ...at.roles } });
        if (b.fight) for (const k of ['win', 'lose']) if (b.fight[k]) visit(b.fight[k], { ...at, roles: { ...at.roles } });
      }
    };
    visit(ch.beats, { place: ch.place, roles: {} });
  }
}

test('chapters: unique ids, in order, each with a place, a year and its Kenta', () => {
  const ids = CHAPTERS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  CHAPTERS.forEach((c, i) => {
    assert.equal(c.n, i, `${c.id} is number ${i}`);
    assert.ok(placeIds.has(c.place), `${c.id}: place ${c.place}`);
    assert.ok(personById(c.kenta).kenta, `${c.id}: ${c.kenta} is a Kenta`);
    assert.ok(c.year >= 1985 && c.year <= 2025);
    assert.equal(chapterById(c.id), c);
  });
  assert.equal(PLAYABLE.length, 8);
  // Forty years, in order.
  for (let i = 1; i < CHAPTERS.length - 1; i++) assert.ok(CHAPTERS[i + 1].year >= CHAPTERS[i].year, `${CHAPTERS[i + 1].id} comes after ${CHAPTERS[i].id}`);
});

test('every scene is a place, every person real', () => {
  walk((b, ch) => {
    if (b.scene) assert.ok(placeIds.has(b.scene), `${ch.id}: scene ${b.scene}`);
    for (const who of Object.values(b.cast ?? {})) assert.ok(hasPerson(idOf(who)), `${ch.id}: person ${idOf(who)}`);
  });
});

test('whoever speaks, acts, walks or is faced is in the scene', () => {
  walk((b, ch, at) => {
    const has = (role, what) => assert.ok(role in at.roles, `${ch.id}: ${what} ${role}, not in the scene (${Object.keys(at.roles)})`);
    if (b.say) has(b.say, 'says');
    for (const r of Object.keys(b.act ?? {})) has(r, 'acts');
    for (const r of Object.keys(b.walk ?? {})) has(r, 'walks');
    for (const r of Object.keys(b.enter ?? {})) has(r, 'enters');
    for (const [r, to] of Object.entries(b.face ?? {})) { has(r, 'turns'); if (typeof to === 'string' && !(to in MARKS)) has(to, 'is faced'); }
    if (b.choice && b.who) has(b.who, 'chooses');
    if (b.fight) { has(b.fight.you ?? 'kenta', 'fights'); has(b.fight.foe, 'is fought'); }
  });
});

test('marks and acts are known', () => {
  const placeMarks = Object.fromEntries(PLACES.map((p) => [p.id, p.marks ?? {}]));
  const markOk = (spec, place) => Array.isArray(spec) || spec in MARKS || spec in placeMarks[place];
  const actOk = (name) => typeof name === 'object' || name in ACTS || (name.startsWith('strike:') && name.slice(7) in MOVES);
  walk((b, ch, at) => {
    for (const spec of Object.values(b.at ?? {})) {
      const o = typeof spec === 'object' && !Array.isArray(spec) ? spec : { mark: spec };
      if (o.mark !== undefined) assert.ok(markOk(o.mark, at.place), `${ch.id}: mark ${o.mark}`);
      if (o.act) assert.ok(actOk(o.act), `${ch.id}: act ${o.act}`);
    }
    for (const spec of Object.values(b.walk ?? {})) assert.ok(markOk(spec, at.place), `${ch.id}: walks to ${spec}`);
    for (const [from, to] of Object.values(b.enter ?? {})) assert.ok(markOk(from, at.place) && markOk(to, at.place), `${ch.id}: enters ${from} → ${to}`);
    for (const name of Object.values(b.act ?? {})) assert.ok(actOk(name), `${ch.id}: act ${name}`);
    if (b.say && b.act) assert.ok(actOk(b.act), `${ch.id}: says with ${b.act}`);
    if (b.say && b.then) assert.ok(actOk(b.then), `${ch.id}: then ${b.then}`);
  });
});

test('music, training moves, and lines are all there', () => {
  walk((b, ch) => {
    if (b.music) assert.ok(PIECES[PIECE_FOR[b.music]], `${ch.id}: music ${b.music}`);
    if (b.train) assert.ok(MOVES[b.train.move], `${ch.id}: training move ${b.train.move}`);
    if (b.say || b.narrate) assert.ok(typeof (b.text ?? b.narrate) === 'string' && (b.text ?? b.narrate).length > 0, `${ch.id}: an empty line`);
  });
  for (const p of PLACES) assert.ok(PIECES[PIECE_FOR[p.music]], `${p.id}: music ${p.music}`);
});

test('every flag read is set somewhere', () => {
  const set = new Set();
  walk((b) => {
    for (const k of Object.keys(b.set ?? {})) set.add(k);
    for (const o of b.choice ?? []) for (const k of Object.keys(o.set ?? {})) set.add(k);
    if (b.fight?.id) { set.add(`${b.fight.id}Won`); set.add(`${b.fight.id}Mercy`); }
    if (b.train?.id) set.add(`${b.train.id}Score`);
  });
  const read = (c, ch) => {
    if (c === undefined || c === null) return;
    if (Array.isArray(c)) { c.forEach((x) => read(x, ch)); return; }
    const names = typeof c === 'string' ? [c.replace(/^!/, '')] : Object.keys(c);
    for (const name of names) assert.ok(set.has(name), `${ch.id}: reads flag ${name}, never set`);
  };
  walk((b, ch) => {
    read(b.if, ch);
    if (b.when !== undefined) read(b.when, ch);
    for (const o of b.choice ?? []) read(o.if, ch);
  });
  // (The conditions themselves read the way the director reads them.)
  assert.equal(holds('a', { a: true }), true);
  assert.equal(holds('!a', { a: true }), false);
  assert.equal(holds({ a: 2 }, { a: 2 }), true);
  assert.equal(holds(['a', '!b'], { a: 1 }), true);
});

test('every fight is a Kenta against someone who fights, with moves that exist', () => {
  const fights = storyFights();
  assert.ok(fights.length >= 18, `${fights.length} fights`);
  const ids = new Set();
  for (const f of fights) {
    const you = personById(f.you), foe = personById(f.foe);
    assert.ok(you.kenta, `${f.chapter}: ${f.you} is a Kenta`);
    assert.ok(!foe.talks && !foe.kenta, `${f.chapter}: ${f.foe} fights`);
    assert.ok(placeIds.has(f.place), `${f.chapter}: fights at ${f.place}`);
    for (const p of [you, foe]) for (const m of [...p.chain, p.heavy, p.kick, ...p.art]) assert.ok(MOVES[m], `${p.id}: move ${m}`);
    assert.ok(f.id, `${f.chapter}: a fight against ${f.foe} has no id`);
    ids.add(f.id);
    if (f.fight.objective) assert.equal(f.fight.finish, false, `${f.id}: a spar is not ended on the knees`);
  }
  // Kenta grows: the fights' Kentas go up the stages in order.
  const order = ['k15', 'k15g', 'k17', 'k19', 'k24', 'k31', 'k42', 'oshiro'];
  const stages = fights.map((f) => order.indexOf(f.you));
  for (let i = 1; i < stages.length; i++) assert.ok(stages[i] >= stages[i - 1], `${fights[i].id}: Kenta goes back to ${fights[i].you}`);
});
