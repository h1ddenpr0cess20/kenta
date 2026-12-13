// A fight, headless, with real bodies: the computer fights the computer for a while, blows land, health goes
// down by real amounts (never NaN), and the difficulty's damage scale does what it says.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as GFX from 'madness-engine/gfx';
import { personById, buildBody } from '../src/cast.js';
import { buildWeapon } from '../src/blades.js';
import { createFighter } from '../src/fighter.js';
import { createBrain } from '../src/ai.js';
import { createMatch } from '../src/match.js';
import { DIFFICULTIES } from '../src/save.js';

const make = (id) => { const p = personById(id); return createFighter(GFX, p, buildBody(GFX, p, { detail: 0.3 }), buildWeapon(GFX, p.weapon ?? 'fists', p.finish)); };

test('blows land and health stays a number', () => {
  const A = make('k15'), B = make('masa');
  const hits = [0, 0];
  const m = createMatch([A, B], { rounds: 1, time: 40, finish: false, cpu: [true, true], emit: (name, d) => { if (name === 'hit') hits[d.a === A ? 0 : 1]++; } });
  const ba = createBrain(A, DIFFICULTIES.hard, () => 0.4), bb = createBrain(B, DIFFICULTIES.hard, () => 0.6);
  m.start();
  for (let t = 0; t < 50 && m.phase !== 'done'; t += 1 / 60) m.update(1 / 60, [ba(1 / 60, B), bb(1 / 60, A)]);
  assert.ok(hits[0] + hits[1] > 0, 'someone landed something');
  for (const f of [A, B]) {
    assert.ok(Number.isFinite(f.health), `${f.def.id}'s health is ${f.health}`);
    assert.equal(typeof f.hurt, 'function', 'the fighter still has its hurt capsules');
  }
  assert.ok(A.health < A.maxHealth || B.health < B.maxHealth);
});

test('the difficulty scales the computer\'s blows', () => {
  const A = make('k19'), B = make('shinji');
  const blow = (scale) => {
    const m = createMatch([A, B], { rounds: 1, time: 0, finish: false, cpu: [true, true] });
    m.start();
    A.dealt = scale;
    // Straight to the fight, then a reverse punch from close enough to land.
    for (let i = 0; i < 400 && m.phase !== 'fight'; i++) m.update(1 / 60, [{}, {}].map(() => ({ mx: 0, mz: 0 })));
    A.place(0, 0, 0); B.place(0, 1.1, Math.PI);
    const before = B.health;
    const press = { mx: 0, mz: 0, light: true };
    for (let i = 0; i < 90 && B.health === before; i++) m.update(1 / 60, [i === 0 ? press : { mx: 0, mz: 0 }, { mx: 0, mz: 0 }]);
    return before - B.health;
  };
  const soft = blow(0.5), hard = blow(1.5);
  assert.ok(soft > 0 && hard > 0, `both land (${soft}, ${hard})`);
  assert.ok(hard > soft * 2, `1.5× hits harder than 0.5× (${hard} vs ${soft})`);
});

test('a hit objective keeps its target and ends the spar on the requested hit',()=>{
  const A=make('k19'), B=make('shinji');
  const m=createMatch([A,B],{rounds:1,time:35,finish:false,objective:{hits:1}});
  const idle={mx:0,mz:0};
  m.start();
  for(let i=0;i<400 && m.phase!=='fight';i++) m.update(1/60,[idle,idle]);
  A.place(0,0,0);
  B.place(0,1.1,Math.PI);
  for(let i=0;i<90 && !m.goal.met;i++) m.update(1/60,[i===0?{...idle,light:true}:idle,idle]);
  assert.equal(m.goal.hits,1);
  assert.equal(m.goal.landed,1);
  assert.equal(m.goal.met,true);
  assert.equal(m.winner,0);
});
