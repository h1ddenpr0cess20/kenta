// An old, broken or hand-edited save never breaks the game: what is wrong in it is put right on the way in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSave, freshSave, restartStory, DIFFICULTIES } from '../src/save.js';
import { CHAPTERS } from '../src/story.js';

test('nothing, or nonsense, is a fresh save', () => {
  for (const raw of [null, undefined, 3, 'save']) assert.deepEqual(checkSave(raw, CHAPTERS), freshSave());
});

test('a good save comes through whole', () => {
  const raw = {
    ...freshSave(), chapter: 'neon', finished: ['prologue', 'harbor', 'dojo', 'rival', 'tournament'], flags: { startedIt: true, ren17Won: false, boards1Score: 2 },
    mercy: 3, cuts: 1, met: ['masa', 'haru'], record: { wins: 7, losses: 2 },
    settings: { ...freshSave().settings, difficulty: 'hard', text: 'fast', music: 0.3 },
  };
  assert.deepEqual(checkSave(raw, CHAPTERS), raw);
});

test('what is wrong is put right', () => {
  const s = checkSave({
    chapter: 'the-moon', finished: ['harbor', 'harbor', 'nowhere', 4], flags: { a: { deep: 1 }, b: true }, mercy: -2, cuts: 'many',
    met: ['masa', 'masa', null], record: { wins: 'lots', draws: 9 },
    settings: { difficulty: 'nightmare', music: 7, sfx: -1, graphics: 'ultra', text: 'instant', detail: 0.2, shake: 'yes', volume: 1 },
  }, CHAPTERS);
  assert.equal(s.chapter, 'prologue');
  assert.deepEqual(s.finished, ['harbor']);
  assert.deepEqual(s.flags, { b: true });
  assert.equal(s.mercy, 0);
  assert.equal(s.cuts, 0);
  assert.deepEqual(s.met, ['masa']);
  assert.deepEqual(s.record, { wins: 0, losses: 0 });
  assert.equal(s.settings.difficulty, 'normal');
  assert.equal(s.settings.music, 1);
  assert.equal(s.settings.sfx, 0);
  assert.equal(s.settings.graphics, 'balanced');
  assert.equal(s.settings.text, 'normal');
  assert.equal(s.settings.detail, 0.7);
  assert.equal(s.settings.shake, true);
  assert.ok(!('volume' in s.settings));
  assert.ok(DIFFICULTIES[s.settings.difficulty]);
});

test('starting the story over forgets the story, keeps the rest', () => {
  const s = checkSave({ ...freshSave(), chapter: 'open', finished: ['harbor'], flags: { x: true }, mercy: 4, cuts: 2, met: ['rin'], settings: { ...freshSave().settings, difficulty: 'easy' } }, CHAPTERS);
  restartStory(s);
  assert.equal(s.chapter, 'prologue');
  assert.deepEqual(s.finished, []);
  assert.deepEqual(s.flags, {});
  assert.equal(s.mercy + s.cuts, 0);
  assert.deepEqual(s.met, ['rin']);
  assert.equal(s.settings.difficulty, 'easy');
});
