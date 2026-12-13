import { KENTA, personById } from './cast.js';
import { move, houses, cameraRange } from './island.js';
import { memories, letters, activities, resolveBout, bonus } from './journey.js';
import './explore.css';

const colors = { story: '#ffbb58', rival: '#ee827b', mail: '#9bdbf7', train: '#87e3bc' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (a, b, x) => Math.min(b, Math.max(a, x));

/** Who the dockhand is who walks the quay at `index` (an age): Sakuma, then Okabe. */
const walkerAt = (index) => (index < 4 ? 'sakuma' : 'okabe');

/** Everyone the town has out at the journey's `state`: Kenta as he is, the people at the markers, the dockhand. */
export function townPeople(state) {
  const index = Math.min(state.age, memories.length - 1);
  const people = [KENTA[index], ...activities(state).filter((t) => t.person).map((t) => personById(t.person)), personById(walkerAt(index))];
  return [...new Set(people)];
}

export function explore({ stage, roster, input, game, menu, fight, stop, project }) {
  const state = game.save.journey;
  const index = Math.min(state.age, memories.length - 1);
  const def = KENTA[index],
    chapter = memories[index];
  const tasks = activities(state);
  const hud = document.createElement('section');
  hud.id = 'island';
  document.body.append(hud);
  hud.innerHTML = `
    <header><small>HAMASAKI　 /　${def.year}　 ·　 AGE ${def.age}</small>
    <h2>${tasks.find((t) => t.kind === 'story')?.label ?? 'The open hand'}</h2>
    <div id="destination"></div></header>
    <aside><canvas width="360" height="270"></canvas>
    <div>◆ Story　<span>● Drill</span>　<b>● Match</b>　<i>● Post</i></div></aside>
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
  const ctx = get('canvas').getContext('2d');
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
  // The dockhand follows a clear path between the moorings.
  let walker,
    elapsed = 0;

  const view = stage.view;
  const target = tasks[0];
  const bearing = Math.atan2(state.x - target.x, state.z - target.z);
  const yaw = dist(state, target) > 3 ? bearing : 0;
  Object.assign(view.aim, { yaw, pitch: 0.19, zoom: 0.53 });
  hero.yaw = yaw + Math.PI;
  view.step(0, true);
  function journal() {
    const notes = tasks
      .map((t) => `<span style="color:${colors[t.kind]}">◆</span> ${t.label} · ${t.name} · ${Math.round(dist(state, t))} m`)
      .join('<br>');
    menu('Field journal', `${notes}<br>Training ${state.training}/3　·　Power +${Math.round(bonus(state) * 100)}%`, [
      { label: 'Resume', pick: () => game.open(null) },
      { label: 'Save and exit', pick: () => game.mainMenu() },
    ]);
  }
  function interact(task) {
    const { kind, person } = task;
    if (kind === 'train') {
      hero.yaw = Math.atan2(task.x - state.x, task.z - state.z);
      drill = { time: 0, hits: 0, tries: 0 };
      get('#rhythm').hidden = false;
      return;
    }
    if (kind === 'mail') {
      const line = letters[Math.floor(state.mail / 2)][2 + (state.mail % 2)];
      state.mail++;
      game.persist();
      stop();
      menu(state.mail % 2 ? 'In your care' : 'Delivered', line + (state.mail % 2 ? '' : '<br>Power +2%'), [
        { label: 'Back to town', pick: game.explore },
      ]);
      return;
    }
    const foe = personById(person);
    const main = kind === 'story';
    menu(
      main ? chapter.title : foe.name,
      main ? chapter.before : 'One round on the boards. Your first win at each age adds 1% power for life.',
      [
        {
          label: main ? 'Face ' + foe.name : 'Spar',
          pick: () => {
            if (!game.save.met.includes(person)) game.save.met.push(person);
            stop();
            fight({
              mode: 'journey',
              you: def,
              foe,
              place: main ? chapter.place : 'dojo',
              rounds: 1,
              time: 90,
              finish: false,
              intro: 'rei',
              hint: index === 0 ? 'tutorial' : null,
              power: 1 + bonus(state),
              done(won) {
                resolveBout(state, kind, won);
                game.persist();
                const ending = state.age === memories.length;
                const text = !won
                  ? 'The invitation stands. Come back after training or try again.'
                  : main
                    ? chapter.after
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
  function map() {
    ctx.setTransform(4, 0, 0, 4, 180, 133);
    ctx.fillStyle = '#14212b';
    ctx.fillRect(-45, -34, 90, 68);
    ctx.fillStyle = '#304956';
    ctx.fillRect(-45, 30, 90, 5);
    ctx.fillStyle = '#3a4244';
    for (const [x, z] of houses) ctx.fillRect(x - 4, z - 4, 8, 8);
    ctx.fillStyle = '#666656';
    ctx.fillRect(-43, 3, 86, 0.6);
    ctx.fillRect(-0.3, -28, 0.6, 58);
    for (const t of tasks) {
      ctx.fillStyle = colors[t.kind];
      ctx.beginPath();
      ctx.arc(t.x, t.z, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(state.x, state.z);
    ctx.rotate(-view.yaw);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(2, 2);
    ctx.lineTo(0, 1);
    ctx.lineTo(-2, 2);
    ctx.fill();
  }
  function update(dt) {
    const press = input.has('start') || input.has('light');
    if (input.has('home')) {
      view.aim.yaw = hero.yaw - Math.PI;
      view.aim.pitch = 0.19;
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
      if (!tasks.some((t) => t.person && dist(t, next) < 0.8 && dist(t, next) < dist(t, state))) {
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
      const phase = (elapsed - 2) % 48;
      walker.x = 6 - 1.35 * (phase < 24 ? phase : 48 - phase);
      walker.yaw = phase < 24 ? -Math.PI / 2 : Math.PI / 2;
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
      if (t.person && !t.actor && d < 14) {
        t.actor = spawn(personById(t.person), t.x, t.z, 0);
        t.actor.pose(0);
      }
      if (t.actor) t.actor.yaw = Math.atan2(state.x - t.x, state.z - t.z);
      const pt = project(t.x, t.person ? 2.15 : 1.45, t.z);
      t.pin.hidden = pt.behind || d > 24 || !!drill || d < 2.6;
      t.pin.style.left = pt.x + 'px';
      t.pin.style.top = pt.y + 'px';
      t.pin.textContent = '◆ ' + t.label + ' · ' + Math.round(d) + ' m';
      if (d < 2.6 && (!near || d < dist(near, state))) near = t;
    }

    get('#destination').textContent =
      state.age === memories.length ? 'Explore freely' : target.name + '   ·   ' + Math.round(dist(target, state)) + ' m';
    const button = get('#interact');
    button.hidden = !near && !drill;
    button.textContent = (game.touch ? '' : game.label('start') + '   /   ') + (drill ? 'Strike' : (near?.label ?? ''));
    map();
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
      game.persist();
      hud.remove();
      for (const f of cast) {
        stage.scene.remove(f.root);
        roster.release(f);
      }
    },
  };
}
