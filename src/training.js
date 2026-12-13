/**
 * Tameshiwari: breaking boards. A stand in front of Kenta holds the boards at the height his strike
 * lands (one board, then more); a marker swings across a bar, and Heavy, pressed while it is in the
 * gold, puts the strike through them. Too early or too late, and the boards win. `tries` is how many
 * boards each attempt is; `need` how many attempts must break for it to be passed.
 *
 *     const session = createBoardBreak(GFX, stage, actor, options, { meter, hud, sound, fx, shake });
 *     // every frame: session.update(dt, presses)
 *     const { passed, score } = await session.done;
 */
import { MOVES } from './moves.js';
import { woodMaterial } from './world.js';

const BOARD = { w: 0.32, h: 0.32, t: 0.025, gap: 0.012 };

export function createBoardBreak(GFX, stage, actor, { move = 'seiken', tries = [1, 1, 2], need = 2, zone = 0.16, speed = 1, intro = '' } = {}, { meter, hud, sound, fx, shake }) {
  const f = actor.f;
  const m = MOVES[move] ?? MOVES.seiken;
  const kick = !!(m.kick || m.leg);
  // The stand: two posts, the boards between them at the height the strike lands, as far off as it reaches.
  const dist = Math.max(0.7, (m.reach ?? 0.8) + 0.25);
  const height = kick ? 1.0 : 1.2;
  const ahead = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const at = [f.x + ahead[0] * dist, f.z + ahead[1] * dist];
  const group = new GFX.Group();
  group.name = 'board stand';
  group.position.set(at[0], 0, at[1]);
  group.rotation.y = f.yaw;
  const wood = woodMaterial(GFX, 'pine', 'raw', { repeat: 1 });
  const post = new GFX.MeshStandardMaterial({ name: 'stand', color: new GFX.Color('#4a3a2a'), roughness: 0.8 });
  for (const x of [-0.28, 0.28]) {
    const p = new GFX.Mesh(new GFX.BoxGeometry(0.07, height + 0.25, 0.07), post);
    p.position.set(x, (height + 0.25) / 2, 0.05);
    p.castShadow = true;
    group.add(p);
  }
  const foot = new GFX.Mesh(new GFX.BoxGeometry(0.7, 0.05, 0.4), post);
  foot.position.set(0, 0.025, 0.05);
  group.add(foot);
  stage.scene.add(group);

  let boards = [];
  let flying = [];
  const boardGeo = new GFX.BoxGeometry(BOARD.w, BOARD.h, BOARD.t);
  const halfGeo = new GFX.BoxGeometry(BOARD.w, BOARD.h / 2, BOARD.t);
  function setBoards(n) {
    for (const b of boards) group.remove(b);
    boards = [];
    for (let i = 0; i < n; i++) {
      const b = new GFX.Mesh(boardGeo, wood);
      b.position.set(0, height, -0.02 + i * (BOARD.t + BOARD.gap));
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);
      boards.push(b);
    }
  }

  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const s = { i: 0, phase: 'aim', t: 0, mark: 0, score: 0, struck: false, hit: false };
  setBoards(tries[0]);
  meter.classList.add('on');
  meter.style.setProperty('--zone', `${zone * 100}%`);
  const label = () => hud.prompt(`${intro ? `${intro}<br>` : ''}Try ${s.i + 1} of ${tries.length} · ${tries[s.i]} board${tries[s.i] > 1 ? 's' : ''} · broken ${s.score} (need ${need})`);
  label();
  f.perform({ clip: 'stance' });

  /** Where the marker is, −1..1 across the bar, swinging faster with every board. */
  const markAt = (t) => Math.sin(t * Math.PI * speed * (0.9 + 0.18 * tries[s.i]));

  function breakBoards() {
    const fwd = new GFX.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    const side = new GFX.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    for (const b of boards) {
      const world = new GFX.Vector3();
      b.getWorldPosition(world);
      for (const up of [1, -1]) {
        const h = new GFX.Mesh(halfGeo, wood);
        h.position.copy(world).add(new GFX.Vector3(0, up * BOARD.h / 4, 0));
        h.rotation.y = f.yaw;
        h.castShadow = true;
        stage.scene.add(h);
        flying.push({ mesh: h, v: fwd.clone().multiplyScalar(1.6 + Math.random()).add(side.clone().multiplyScalar((Math.random() - 0.5) * 1.2)).add(new GFX.Vector3(0, up * 1.4 + 1.2, 0)), spin: new GFX.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, up * (4 + Math.random() * 6)), life: 2.4 });
      }
      group.remove(b);
    }
    fx?.sparks?.(new GFX.Vector3(at[0], height, at[1]), 12, 2.2);
    boards = [];
  }

  function end() {
    meter.classList.remove('on');
    hud.prompt(null);
    stage.scene.remove(group);
    for (const p of flying) stage.scene.remove(p.mesh);
    flying = [];
    f.perform({ clip: 'idle' });
    resolve({ passed: s.score >= need, score: s.score });
  }

  return {
    done,
    /** Once a frame, with the presses the player made. */
    update(dt, presses) {
      s.t += dt;
      for (const p of flying) {
        p.v.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.v, dt);
        p.mesh.rotation.x += p.spin.x * dt; p.mesh.rotation.z += p.spin.z * dt;
        if (p.mesh.position.y < 0.02) { p.mesh.position.y = 0.02; p.v.multiplyScalar(0.3); p.v.y = Math.abs(p.v.y) * 0.3; p.spin.multiplyScalar(0.4); }
        p.life -= dt;
      }
      flying = flying.filter((p) => { if (p.life > 0) return true; stage.scene.remove(p.mesh); return false; });
      if (s.phase === 'aim') {
        s.mark = markAt(s.t);
        meter.style.setProperty('--mark', `${(s.mark * 0.5 + 0.5) * 100}%`);
        if (presses.includes('heavy') || presses.includes('light') || presses.includes('kick')) {
          s.hit = Math.abs(s.mark) * 0.5 <= zone / 2;
          s.phase = 'strike';
          s.t = 0;
          s.struck = false;
          f.perform({ clip: 'attack', attack: m.attack, dur: m.time * 1.2 });
          sound.swing(true);
        }
      } else if (s.phase === 'strike') {
        const when = (m.active?.[0] ?? 0.3) + 0.08;
        if (!s.struck && s.t >= when * m.time * 1.2) {
          s.struck = true;
          if (s.hit) {
            s.score++;
            breakBoards();
            sound.crack();
            shake?.(0.06 + 0.02 * tries[s.i]);
            hud.banner('Break!', { tone: 'gold', time: 1 });
          } else {
            sound.thud();
            shake?.(0.03);
            hud.banner('Miss', { tone: 'red', sub: 'Too early. Too late. Too angry.', time: 1.4 });
            f.perform({ clip: 'hit', dur: 0.5 });
          }
        }
        if (s.t >= m.time * 1.2 + 0.9) {
          s.i++;
          if (s.i >= tries.length || (tries.length - s.i) + s.score < need) { end(); return; }
          setBoards(tries[s.i]);
          s.phase = 'aim';
          s.t = 0;
          f.perform({ clip: 'stance' });
          label();
        }
      }
    },
    /** Stopped part way (the story stopped). */
    cancel() { if (s.phase !== 'over') { s.phase = 'over'; end(); } },
  };
}
