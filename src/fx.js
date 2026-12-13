/**
 * What flies when blades meet: sparks off a guard (the engine's effects.js bursts), a flash and a
 * ring on the floor for a hit, and a trail behind each blade while it swings: a ribbon through the
 * last few places the edge has been, bright at the blade and fading behind it.
 */
import { createEffects } from 'madness-engine/effects';

export function createFx(GFX, scene) {
  const effects = createEffects(GFX, scene, { gravity: 9.8, ground: { heightAt: () => 0 } });
  const sparkGeo = new GFX.BoxGeometry(0.018, 0.018, 0.09);
  const chipGeo = new GFX.BoxGeometry(0.035, 0.035, 0.035);
  const mats = new Map();
  const glow = (color) => {
    if (!mats.has(color)) mats.set(color, new GFX.MeshBasicMaterial({ name: 'spark', color: new GFX.Color(color), toneMapped: false, blending: GFX.AdditiveBlending, transparent: true, depthWrite: false }));
    return mats.get(color);
  };
  const flat = (color) => {
    const k = `flat ${color}`;
    if (!mats.has(k)) mats.set(k, new GFX.MeshStandardMaterial({ name: 'chip', color: new GFX.Color(color), roughness: 0.6 }));
    return mats.get(k);
  };
  const SPARKS = ['#fff4c8', '#ffd27a', '#ffb040', '#ffffff'];

  const fx = {
    effects,
    /** Steel on steel at `at`. */
    sparks(at, count = 18, speed = 3.2) {
      effects.burst({ at: [at.x, at.y, at.z], count, mesh: (i) => new GFX.Mesh(sparkGeo, glow(SPARKS[i % SPARKS.length])), speed, up: 2.2, life: 0.3, lifeSpread: 0.35, scale: [0.6, 1.4] });
    },
    /** A blade landing on a body at `at` (`robot`: bits of shell come off, and sparks). */
    hit(at, { heavy = false, robot = false, color = '#d8d0c0' } = {}) {
      if (robot) fx.sparks(at, heavy ? 22 : 12, 2.6);
      effects.burst({ at: [at.x, at.y, at.z], count: heavy ? 10 : 6, mesh: () => new GFX.Mesh(chipGeo, robot ? flat(color) : glow('#ffe8d8')), speed: heavy ? 2.4 : 1.6, up: 2, life: robot ? 0.8 : 0.22, lifeSpread: 0.2, scale: [0.4, 1] });
    },
    /** A ring going out across the floor under someone (a knockdown, a guard broken). */
    ring(x, z, color = '#ffffff', reach = 1.6) { effects.ring(x, 0.02, z, { color, reach, life: 0.55 }); },
    update(dt) { effects.update(dt); },
    weather(dt, x, z) { effects.weather(dt, x, 0, z); },
    setWeather(w) { effects.setWeather(w); },
    clear() { effects.clear(); },
  };
  return fx;
}

/** How many places along the swing the trail keeps, and for how long (seconds). */
const POINTS = 12;
const KEEP = 0.12;
/** How far down the blade the trail reaches, from the point (0..1 of its length). */
const DEPTH = 0.6;

/**
 * A blade's trail: `push(base, tip, dt)` once a frame while it swings, `fade(dt)` when it does not.
 * It keeps the last KEEP seconds of where the edge has been (however few frames that is), so a slow
 * frame never stretches it across the screen.
 */
export function createTrail(GFX, scene, color = '#cfe4ff') {
  const segs = POINTS - 1;
  const positions = new Float32Array(segs * 6 * 3);
  const colors = new Float32Array(segs * 6 * 3);
  const geometry = new GFX.BufferGeometry();
  const pos = new GFX.BufferAttribute(positions, 3);
  const col = new GFX.BufferAttribute(colors, 3);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', col);
  const material = new GFX.MeshBasicMaterial({ name: 'trail', vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: GFX.AdditiveBlending, side: GFX.DoubleSide });
  const mesh = new GFX.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  const tint = new GFX.Color(color).lerp(new GFX.Color('#ffffff'), 0.45);
  /** Each: { inner, tip, age }. Newest first. */
  const points = [];
  let level = 0;

  function age(dt) {
    for (const p of points) p.age += dt;
    while (points.length && (points[points.length - 1].age > KEEP || points.length > POINTS)) points.pop();
  }

  function build() {
    let k = 0;
    for (let i = 0; i < segs; i++) {
      const a = points[i], b = points[i + 1];
      if (!a || !b) { positions.fill(0, k, k + 18); colors.fill(0, k, k + 18); k += 18; continue; }
      // Brightest at the newest and at the point; nothing at the oldest or down at the inner edge.
      const fa = (1 - a.age / KEEP) * level, fb = (1 - b.age / KEEP) * level;
      const quad = [[a.tip, fa], [a.inner, 0], [b.tip, fb], [b.tip, fb], [a.inner, 0], [b.inner, 0]];
      for (const [p, f] of quad) {
        positions[k] = p.x; positions[k + 1] = p.y; positions[k + 2] = p.z;
        const e = 0.32 * Math.max(0, f);
        colors[k] = tint.r * e; colors[k + 1] = tint.g * e; colors[k + 2] = tint.b * e;
        k += 3;
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  return {
    mesh,
    /** The edge this frame ([base, tip] in the world), `dt` seconds after the last. */
    push(base, tip, dt, strength = 1) {
      age(dt);
      const inner = base.clone().lerp(tip, 1 - DEPTH);
      points.unshift({ inner, tip: tip.clone(), age: 0 });
      level = strength;
      build();
    },
    /** Not swinging: the trail drains away. */
    fade(dt) {
      if (!points.length) return;
      age(dt);
      build();
    },
    setColor(c) { tint.set(c); },
    dispose() { scene.remove(mesh); geometry.dispose?.(); },
  };
}
