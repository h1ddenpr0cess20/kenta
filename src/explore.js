import { KENTA, personById } from './cast.js';
import { move, cameraRange } from './island.js';
import { chart, directions, colors } from './chart.js';
import { advanceCrossing, crossing, endings, memories, letters, activities, resolveBout, bonus, returnTrips, walkerAt } from './journey.js';
import './explore.css';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));

/** Everyone the town has out at the journey's `state`: Kenta as he is, the people at the markers, the dockhand. */
export function townPeople(state) {
  const index = Math.min(state.age, memories.length - 1);
  const people = [
    KENTA[index],
    ...activities(state)
      .filter((t) => t.person)
      .map((t) => personById(t.person)),
    personById(walkerAt(index)),
  ];
  return [...new Set(people)];
}

export function explore({ stage, roster, input, game, menu, fight, stop, project }) {
  const state = game.save.journey;
  const index = Math.min(state.age, memories.length - 1);
  const def = KENTA[index],
    chapter = memories[index];
  const tasks = activities(state);
  const side = crossing[state.crossing];
  let target = tasks.find((t) => t.kind === state.track) ?? tasks[0];
  let route = directions(target);
  const hud = document.createElement('section');
  hud.id = 'island';
  document.body.append(hud);
  hud.innerHTML = `
    <header><small>HAMASAKI&emsp; /&emsp;${def.year}&emsp; ·&emsp; AGE ${def.age}</small>
    <h2></h2><span id="direction">↑</span><span id="destination"></span></header>
    <aside><canvas width="408" height="368"></canvas>
    <div>◆ Story&emsp;<span>◆ Night boats</span></div></aside>
    <footer><button id="interact"></button><div id="guide"></div></footer>
    <button id="journal">Journal</button>
    <div id="rhythm" hidden>Strike inside the gold band <div><em></em></div><strong></strong></div>`;
  const get = (s) => hud.querySelector(s);
  get('#guide').textContent = game.touch
    ? 'Drag to move'
    : input.pad
      ? 'Left stick move   ·   Right stick look'
      : 'WASD   Move     /     Shift   Run     /     Q E   Look     /     Tab   Journal';
  get('#journal').onclick = () => input.press('moves');
  get('#interact').onclick = () => input.press('start');
  const map = chart(get('canvas'), tasks);
  const cast = [];
  function spawn(person, x, z, yaw) {
    const f = roster.fighter(person, 'fists');
    f.reset(false);
    f.place(x, z, yaw);
    f.perform({ clip: 'idle' });
    stage.scene.add(f.root);
    cast.push(f);
    return f;
  }
  const hero = spawn(def, state.x, state.z, Math.PI);
  for (const task of tasks) {
    const label = document.createElement('div');
    label.className = 'pin';
    label.style.color = colors[task.kind];
    hud.append(label);
    task.pin = label;
  }
  let drill = null,
    wait = 0,
    range = 5.3,
    first = true;
  // The dockhand follows a clear path between the moorings, and waits for whoever is in his way.
  let walker,
    walkDir = -1,
    elapsed = 0,
    over = false;

  const view = stage.view;

  const bearing = Math.atan2(state.x - target.x, state.z - target.z);
  const unveiling = state.ending && state.x === 0 && (state.z === -34 || state.z === 21);
  const yaw = unveiling
    ? state.ending === 'quay'
      ? Math.PI
      : 0
    : dist(state, target) > 3
      ? bearing + (innerWidth > innerHeight ? 0.18 : 0.07)
      : 0;
  Object.assign(view.aim, { yaw, pitch: 0.135, zoom: 0.53 });
  hero.yaw = yaw + Math.PI;
  view.step(0, true);
  function travel() {
    menu(
      'Return trips',
      'Follow the night boats to open new stops.',
      [
        { label: 'Back to journal', pick: journal },
        ...returnTrips(state).map(({ name, x, z }) => ({
          label: name,
          pick: () => {
            state.x = x;
            state.z = z;
            game.persist();
            game.explore();
          },
        })),
      ],
      true,
    );
  }
  function journal() {
    const progress = `Memories ${state.age}/8&emsp; ·&emsp; Night boats ${state.crossing}/${crossing.length}<br>
      Training ${state.training}/3&emsp; ·&emsp; Power +${Math.round(bonus(state) * 100)}%<small>Select an activity to mark its route.</small>`;
    const atlas = document.createElement('canvas');
    atlas.width = 816;
    atlas.height = 736;
    atlas.className = 'atlas';
    chart(atlas, tasks, true)(state, view.yaw, target, route(state));
    menu(
      'Field journal',
      progress,
      [
        { label: 'Resume', pick: () => game.open(null) },
        ...tasks.map((t) => ({
          label: `<span style="color:${colors[t.kind]}">◆</span> ${t.label}`,
          value: () => t.name + (t === target ? '&emsp;✓' : ''),
          pick: () => {
            state.track = t.kind;
            target = t;
            route = directions(t);
            game.persist();
            game.open(null);
          },
        })),
        { label: 'Return trips', value: () => 'Travel to visited stops', pick: travel },
        { label: 'Save and exit', pick: () => game.mainMenu() },
      ],
      true,
      atlas,
    );
  }
  function readStop() {
    const finish = (ending) => {
      advanceCrossing(state, ending);
      state.track = ending ? 'story' : 'crossing';
      game.persist();
      if (!ending) {
        game.explore();
        return;
      }
      menu('The night boats', endings[ending] + '<br><small>Power +5% for life</small>', [
        {
          label: 'See the lights',
          pick: () => {
            state.x = 0;
            state.z = ending === 'bridge' ? -34 : 21;
            game.explore();
          },
        },
      ]);
    };
    const actions =
      state.crossing === crossing.length - 1
        ? [
            { label: 'Along the quay', pick: () => finish('quay') },
            { label: 'On the bridge', pick: () => finish('bridge') },
          ]
        : [{ label: 'Follow the clue', pick: () => finish() }];
    menu(side.title, side.text, [...actions, { label: 'Leave for later', pick: () => game.open(null) }]);
  }
  function interact(task) {
    const { kind, person } = task;
    if (kind === 'crossing' && !person) return readStop();
    if (kind === 'train') {
      hero.yaw = Math.atan2(task.x - state.x, task.z - state.z);
      drill = { time: 0, hits: 0, tries: 0 };
      get('#rhythm').hidden = false;
      return;
    }
    if (kind === 'mail') {
      const line = letters[Math.floor(state.mail / 2)][2 + (state.mail % 2)];
      state.mail++;
      state.track = state.mail < letters.length * 2 ? 'mail' : 'story';
      game.persist();
      stop();
      menu(state.mail % 2 ? 'In your care' : 'Delivered', line + (state.mail % 2 ? '' : '<br>Power +2%'), [
        { label: 'Back to town', pick: game.explore },
      ]);
      return;
    }
    const foe = personById(person);
    const main = kind === 'story',
      trial = kind === 'crossing';
    const repeat = state.rivals & (1 << index);
    menu(
      main ? chapter.title : trial ? side.title : foe.name,
      main
        ? chapter.before
        : trial
          ? side.text + '<br><small>' + side.hint + '</small>'
          : repeat
            ? 'You’ve earned this stage’s bonus. Another round for practice?'
            : 'One round on the boards. Your first win at each age adds 1% power for life.',
      [
        {
          label: main || trial ? 'Face ' + foe.name : 'Spar',
          pick: () => {
            if (!game.save.met.includes(person)) game.save.met.push(person);
            stop();
            fight({
              mode: 'journey',
              you: def,
              foe,
              place: main ? chapter.place : trial ? side.place : 'dojo',
              rounds: 1,
              time: trial ? 35 : 90,
              objective: trial ? side.objective : null,
              finish: false,
              intro: 'rei',
              hint: trial ? side.hint : index === 0 ? 'tutorial' : null,
              power: 1 + bonus(state),
              done(won) {
                resolveBout(state, kind, won);
                state.track = main && won && state.age === memories.length && !state.ending ? 'crossing' : kind;
                game.persist();
                const ending = state.age === memories.length;
                const text = !won
                  ? 'The invitation stands. Come back after training or try again.'
                  : main
                    ? chapter.after
                    : trial
                      ? side.after
                      : !repeat
                        ? 'Your partner bows. Power +1% for life.'
                        : 'Your partner bows. The yard is yours to practice in.';
                menu(won ? (main && ending ? 'The open hand' : 'Victory') : 'Defeat', text, [
                  {
                    label: main && won && !ending ? 'Continue · ' + KENTA[state.age].year : 'Back to town',
                    pick: game.explore,
                  },
                  { label: 'Main menu', pick: () => game.mainMenu() },
                ]);
              },
            });
          },
        },
        { label: 'Walk away', pick: () => game.open(null) },
      ],
    );
  }
  function practice(dt, press) {
    drill.time += dt;
    const phase = 0.5 - 0.5 * Math.cos(drill.time * (3.4 + state.training * 0.5));
    get('#rhythm em').style.left = phase * 100 + '%';
    get('#rhythm strong').textContent = drill.hits + ' hits  /  ' + (5 - drill.tries) + ' attempts';
    if (!press || drill.time < (drill.next ?? 0)) return;
    drill.next = drill.time + 0.35;
    hero.perform({ clip: 'attack', attack: 'jab', dur: 0.5 });
    if (Math.abs(phase - 0.5) < 0.15) {
      drill.hits++;
      game.sound.select();
    } else game.sound.nope();
    if (++drill.tries === 5) {
      const passed = drill.hits >= 3,
        earned = passed && state.training < 3;
      if (earned) state.training++;
      game.persist();
      drill = null;
      get('#rhythm').hidden = true;
      menu(
        passed ? 'Steady hands' : 'Try a slower breath',
        earned
          ? 'Power +4% until your next life stage.'
          : passed
            ? 'Full strength for this stage.'
            : 'Aim for three hits in five attempts.',
        [{ label: 'Leave the mat', pick: () => game.open(null) }],
      );
    }
  }
  function update(dt) {
    // Once it is over nothing more happens here: no one is spawned into the place that comes after it.
    if (over) return;
    const press = input.has('start') || input.has('light');
    if (input.has('home')) {
      view.aim.yaw = hero.yaw - Math.PI;
      view.aim.pitch = 0.135;
      range = 5.3;
    }
    if (input.has('pause') || input.has('moves') || input.has('back')) {
      if (drill) {
        drill = null;
        get('#rhythm').hidden = true;
      } else journal();
      return;
    }
    const { mx, mz, block } = input.intent(),
      { turn, tilt, zoom } = input.view(dt);
    view.aim.yaw += turn;
    view.aim.pitch = clamp(0.12, 1.05, view.aim.pitch + tilt);
    range = clamp(3, 9, range * zoom);
    const running = block || game.touch;
    const moving = !drill && Math.hypot(mx, mz) > 0.08;
    if (moving) {
      const step = (dt * (running ? 5.3 : 2.55)) / Math.max(1, Math.hypot(mx, mz));
      const next = { x: state.x, z: state.z };
      move(next, mx * step, mz * step);
      // Nobody walks through anybody: not those at the markers, not the dockhand.
      const others = [...tasks.filter((t) => t.person), ...(walker ? [walker] : [])];
      if (!others.some((o) => dist(o, next) < 0.8 && dist(o, next) < dist(o, state))) {
        state.x = next.x;
        state.z = next.z;
      }
      hero.x = state.x;
      hero.z = state.z;
      const turn = Math.atan2(mx, mz) - hero.yaw;
      hero.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-15 * dt));
      wait = 1;
    } else if (wait > 0 && (wait -= dt) <= 0) game.persist();
    const clip = moving ? (running ? 'run' : 'walk') : 'idle';
    if (hero.acting.clip !== clip && (hero.acting.clip !== 'attack' || hero.since > 0.5))
      hero.perform({ clip, speed: running ? 1.25 : 1 });
    elapsed += dt;
    if (elapsed > 2 && !walker && state.z > 15) {
      walker = spawn(personById(walkerAt(index)), 6, 28, -Math.PI / 2);
      walker.perform({ clip: 'walk' });
    }
    if (walker) {
      // Kenta just ahead of him on the quay: he stops, turns to him and waits, and walks on once the way is clear.
      const ahead = (state.x - walker.x) * walkDir, blocked = Math.abs(state.z - walker.z) < 0.9 && ahead > -0.2 && ahead < 1.5;
      if (blocked) {
        if (walker.acting.clip !== 'idle') walker.perform({ clip: 'idle' });
        const face = Math.atan2(state.x - walker.x, state.z - walker.z) - walker.yaw;
        walker.yaw += Math.atan2(Math.sin(face), Math.cos(face)) * (1 - Math.exp(-6 * dt));
      } else {
        if (walker.acting.clip !== 'walk') walker.perform({ clip: 'walk' });
        walker.x += walkDir * 1.35 * dt;
        if (walker.x < -26.4) walkDir = 1;
        if (walker.x > 6) walkDir = -1;
        walker.yaw = walkDir < 0 ? -Math.PI / 2 : Math.PI / 2;
      }
    }
    for (const f of cast) {
      f.since += dt;
      f.root.visible = dist(f, state) < 24;
      if (f.root.visible) f.pose(dt);
    }
    stage.target.set(state.x, 1.12, state.z);
    view.step(dt, first);
    const safe = cameraRange(state, view.yaw, view.pitch, range) / 10;
    view.aim.zoom = safe;
    view.zoom = Math.min(view.zoom, safe);
    stage.look();
    let near;
    for (const t of tasks) {
      const d = dist(t, state);
      if (t.person && !t.actor && d < 20) {
        t.actor = spawn(personById(t.person), t.x, t.z, 0);
        t.actor.pose(0);
      }
      if (t.actor) t.actor.yaw = Math.atan2(state.x - t.x, state.z - t.z);
      const pt = project(t.x, t.person ? 2.15 : 1.45, t.z);
      t.pin.hidden = pt.behind || pt.y < 100 || pt.x < 68 || pt.x > innerWidth - 68 || d > 24 || !!drill || d < 2.6;
      t.pin.style.left = pt.x + 'px';
      t.pin.style.top = pt.y + 'px';
      t.pin.textContent = '◆ ' + t.label + ' · ' + Math.round(d) + ' m';
      if (d < 2.6 && (!near || d < dist(near, state))) near = t;
    }

    const path = route(state);
    get('header').style.borderColor = colors[target.kind];
    get('h2').textContent = target.label;
    const [nx, nz] = path[Math.min(4, path.length - 1)] ?? [target.x, target.z];
    get('#direction').style.transform = 'rotate(' + (view.yaw - Math.atan2(state.x - nx, state.z - nz)) + 'rad)';
    get('#destination').textContent = target.name + '   ·   ' + Math.round(dist(target, state)) + ' m';
    const button = get('#interact');
    button.hidden = !near && !drill;
    button.textContent = (game.touch ? '' : game.label('start') + '   /   ') + (drill ? 'Strike' : (near?.label ?? ''));
    map(state, view.yaw, target, path);
    if (!first) {
      if (drill) practice(dt, press);
      else if (near && press) interact(near);
    }
    first = false;
  }
  update(0);
  return {
    update,
    hero,
    dispose() {
      over = true;
      game.persist();
      hud.remove();
      for (const f of cast) {
        stage.scene.remove(f.root);
        roster.release(f);
      }
    },
  };
}
