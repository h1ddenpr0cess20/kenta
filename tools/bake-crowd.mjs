// Bakes the tournament crowd: a few people made with the engine's own human (people/human.js), seated, and each
// brought down to a couple of thousand triangles, written to src/crowd.data.js for src/crowd.js to stand in the stands.
//
//   node tools/bake-crowd.mjs
//
// Run it again after the engine pin in package.json moves (test/crowd.test.js says when): the crowd is the human
// as that engine draws it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as GFX from 'madness-engine/gfx';
import { createHuman } from 'madness-engine/people/human';

// (The crowd's own module reads what this writes: an empty one to start from, the first time.)
const DATA = new URL('../src/crowd.data.js', import.meta.url);
if (!existsSync(DATA)) writeFileSync(DATA, 'export const CROWD_ENGINE = null;\nexport const CROWD = [];\n');
const { FIGURES, SLOTS, slotOf, TARGET } = await import('../src/crowd.js');
const { simplify } = await import('./simplify.mjs');

const pin = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).dependencies['madness-engine'].split('#')[1];

/** The most a collapse may cost (squared meters over the planes a point has gathered): a few millimeters out. */
const LIMIT = 5e-3;

/** How near a root of the hair the skin is to be under the cap, how far over the skin the cap is, and how dark. */
const CAP_REACH = 0.02, CAP_LIFT = 0.005, CAP_SHADE = 0.5;
/** How many triangles the cap is brought down to. */
const CAP_TARGET = 110;
/** How far each part is let out over what is under it. */
const LET_OUT = { top: 0.008, bottom: 0.003 };

const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** What is not baked: what is in the mouth, the lashes, glasses, and what is worn under the clothes, which a crowd
 * never shows (and which, brought down, would come through them). */
const DROP = new Set(['human teeth', 'human gums', 'human tongue', 'human lashes', 'human lenses', 'human frame', 'human briefs']);

/**
 * Every triangle the figure draws, posed, in its own frame, by part (`SLOTS`) and material: an indexed mesh a
 * part, its corners as the human has them (place, normal, UV, shade), each triangle with its material's name.
 */
function parts(human) {
  human.group.updateMatrixWorld(true);
  const out = Object.fromEntries(SLOTS.map((s) => [s, { position: [], normal: [], uv: [], shade: [], index: [], material: [], names: [] }]));
  // Where the hair grows from: its cards' roots (the foot of a card's texture), on the scalp.
  out.roots = [];
  human.group.traverse((o) => {
    // (A card's soft edges are the same cards again.)
    if (!o.isMesh || !o.visible || o.name.endsWith('edges')) return;
    const slot = slotOf(o.name);
    if (!slot) return;
    const part = out[slot], base = part.position.length / 3;
    const g = o.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, C = g.attributes.color?.array, idx = g.index.array;
    const e = o.matrixWorld.elements, mats = [].concat(o.material);
    for (let v = 0; v < P.length / 3; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
      part.position.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const wx = e[0] * nx + e[4] * ny + e[8] * nz, wy = e[1] * nx + e[5] * ny + e[9] * nz, wz = e[2] * nx + e[6] * ny + e[10] * nz, l = Math.hypot(wx, wy, wz) || 1;
      part.normal.push(wx / l, wy / l, wz / l);
      part.uv.push(U[v * 2], U[v * 2 + 1]);
      if (o.name === 'human hair' && U[v * 2 + 1] < 0.01) out.roots.push(part.position.slice(-3));
      part.shade.push(C ? (C[v * 3] + C[v * 3 + 1] + C[v * 3 + 2]) / 3 : 1);
    }
    const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
    for (const { start, count, materialIndex } of groups) {
      const name = mats[materialIndex]?.name ?? '';
      if (DROP.has(name)) continue;
      let k = part.names.indexOf(name);
      if (k < 0) k = part.names.push(name) - 1;
      for (let t = start; t < start + count; t += 3) {
        part.index.push(base + idx[t], base + idx[t + 1], base + idx[t + 2]);
        part.material.push(k);
      }
    }
  });
  return out;
}

/**
 * Hair is cards, every edge of them open, which no collapse can bring down: instead a share of the cards is kept,
 * spread evenly through them, each made wider (not longer, which would stand it up off the head) to cover for those
 * that went.
 */
function thinCards(part, target) {
  const tris = part.index.length / 3;
  if (tris <= target) return part;
  // The cards: triangles joined by their corners.
  const root = Array.from({ length: part.position.length / 3 }, (_, i) => i);
  const find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
  for (let t = 0; t < tris; t++) { const [a, b, c] = part.index.slice(t * 3, t * 3 + 3).map(find); root[b] = a; root[c] = a; }
  const cards = new Map();
  for (let t = 0; t < tris; t++) { const r = find(part.index[t * 3]); if (!cards.has(r)) cards.set(r, []); cards.get(r).push(t); }
  const keep = target / tris, grow = Math.min(2, 1 / Math.sqrt(keep));
  const index = [], material = [];
  let acc = 0;
  for (const list of cards.values()) {
    acc += keep;
    if (acc < 1) continue;
    acc -= 1;
    // Its corners in pairs across it, one pair at each step along it (the same height in its texture).
    const rows = new Map();
    for (const v of new Set(list.flatMap((t) => part.index.slice(t * 3, t * 3 + 3)))) {
      const k = Math.round(part.uv[v * 2 + 1] * 1e4);
      if (!rows.has(k)) rows.set(k, []);
      rows.get(k).push(v);
    }
    for (const row of rows.values()) {
      const mid = [0, 1, 2].map((a) => row.reduce((s, v) => s + part.position[v * 3 + a], 0) / row.length);
      for (const v of row) for (let a = 0; a < 3; a++) part.position[v * 3 + a] = mid[a] + (part.position[v * 3 + a] - mid[a]) * grow;
    }
    for (const t of list) { index.push(...part.index.slice(t * 3, t * 3 + 3)); material.push(part.material[t]); }
  }
  return { ...part, index, material };
}

/** A part brought down to about `target` triangles, its corners renumbered, its triangles in runs by material. */
function reduce(part, target, { cards = false, loose = false } = {}) {
  let { index, material } = part;
  if (cards) ({ index, material } = thinCards(part, target));
  else ({ triangles: index, material } = simplify(Float32Array.from(part.position), Uint32Array.from(index), { target, material: Int32Array.from(material), limit: LIMIT, loose }));
  const order = material.map((k, t) => t).sort((a, b) => material[a] - material[b]);
  const used = new Map(), tri = [], groups = [];
  for (const t of order) {
    const k = material[t], last = groups.at(-1);
    if (!last || last[0] !== part.names[k]) groups.push([part.names[k], tri.length, 0]);
    groups.at(-1)[2] += 3;
    for (let c = 0; c < 3; c++) { const v = index[t * 3 + c]; if (!used.has(v)) used.set(v, used.size); tri.push(used.get(v)); }
  }
  const pick = (list, k) => { const o = new Float32Array(used.size * k); for (const [v, i] of used) for (let a = 0; a < k; a++) o[i * k + a] = list[v * k + a]; return o; };
  return { position: pick(part.position, 3), normal: pick(part.normal, 3), uv: pick(part.uv, 2), shade: pick(part.shade, 1), index: tri, groups };
}

/**
 * The hair's cap: where the hair grows, the skin again just over the skin, in the hair's color. Thinned out, the
 * cards would show the scalp between them; this is what a crowd's hair is from the stands, a cap of it, the cards
 * left breaking up its outline. Cut from the skin as made (so its edge is the hairline, not a simplified
 * triangle's), its corners at one place made one, and brought down on its own.
 */
function capOf(skin, roots) {
  // (Roots in a grid of cells, to find the nearest.)
  const CELL = 0.03, grid = new Map(), cell = (p) => p.map((x) => Math.floor(x / CELL));
  for (const r of roots) { const k = cell(r).join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r); }
  const near = (p) => {
    const [i, j, k] = cell(p);
    let best = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const r of grid.get([i + a, j + b, k + c].join()) ?? []) best = Math.min(best, Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]));
    }
    return best;
  };
  const P = skin.position, N = skin.normal;
  const at = new Map(), point = [], position = [], normal = [], index = [];
  const pointOf = (v) => {
    if (point[v] !== undefined) return point[v];
    const key = [0, 1, 2].map((a) => Math.round(P[v * 3 + a] * 1e5)).join();
    if (!at.has(key)) {
      at.set(key, position.length / 3);
      position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      normal.push(0, 0, 0);
    }
    const w = at.get(key);
    for (let a = 0; a < 3; a++) normal[w * 3 + a] += N[v * 3 + a];
    return (point[v] = w);
  };
  const under = new Map();
  const isUnder = (v) => { if (!under.has(v)) under.set(v, near([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]) < CAP_REACH); return under.get(v); };
  for (let t = 0; t < skin.index.length; t += 3) {
    const c = [0, 1, 2].map((k) => skin.index[t + k]);
    if (P[c[0] * 3 + 1] < 1 || !c.every(isUnder)) continue;
    index.push(...c.map(pointOf));
  }
  for (let w = 0; w < position.length / 3; w++) {
    const l = Math.hypot(normal[w * 3], normal[w * 3 + 1], normal[w * 3 + 2]) || 1;
    for (let a = 0; a < 3; a++) { normal[w * 3 + a] /= l; position[w * 3 + a] += normal[w * 3 + a] * CAP_LIFT; }
  }
  if (!index.length) return { position: [], normal: [], uv: [], shade: [], index: [] };
  const { triangles } = simplify(Float32Array.from(position), Uint32Array.from(index), { target: CAP_TARGET, limit: LIMIT });
  // (Its corners renumbered, those left.)
  const used = new Map(), out = { position: [], normal: [], uv: [], shade: [], index: [] };
  for (const v of triangles) {
    if (!used.has(v)) {
      used.set(v, used.size);
      out.position.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2]);
      out.normal.push(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]);
      out.uv.push(0, 0);
      out.shade.push(CAP_SHADE);
    }
    out.index.push(used.get(v));
  }
  return out;
}

/** A part with another put after it, as the material `name`. */
function join(part, more, name) {
  if (!more.index.length) return part;
  const base = part.position.length / 3, start = part.index.length;
  return {
    position: Float32Array.from([...part.position, ...more.position]),
    normal: Float32Array.from([...part.normal, ...more.normal]),
    uv: Float32Array.from([...part.uv, ...more.uv]),
    shade: Float32Array.from([...part.shade, ...more.shade]),
    index: [...part.index, ...more.index.map((v) => v + base)],
    groups: [...part.groups, [name, start, more.index.length]],
  };
}

/**
 * `skin` without its triangles that lie under `cover` (a part over it): those every corner of which is under one of
 * its triangles, within `reach`. Brought down, the cloth and the skin under it no longer keep apart everywhere,
 * and the skin would show through.
 */
function hide(skin, cover, reach = 0.01) {
  const C = cover.position, CELL = 0.04, grid = new Map();
  const tris = [];
  for (let t = 0; t < cover.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const v = cover.index[t + k]; return [C[v * 3], C[v * 3 + 1], C[v * 3 + 2]]; });
    const e1 = sub(b, a), e2 = sub(c, a), n = cross(e1, e2), l = Math.hypot(...n);
    if (l < 1e-12) continue;
    const tri = { a, e1, e2, n: n.map((x) => x / l), d11: dot(e1, e1), d12: dot(e1, e2), d22: dot(e2, e2) };
    tri.den = tri.d11 * tri.d22 - tri.d12 * tri.d12;
    const lo = [0, 1, 2].map((k) => Math.floor((Math.min(a[k], b[k], c[k]) - reach) / CELL)), hi = [0, 1, 2].map((k) => Math.floor((Math.max(a[k], b[k], c[k]) + reach) / CELL));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
      const key = `${i},${j},${k}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(tris.length);
    }
    tris.push(tri);
  }
  const P = skin.position;
  const under = (v) => {
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    for (const i of grid.get(p.map((x) => Math.floor(x / CELL)).join()) ?? []) {
      const t = tris[i], w = sub(p, t.a), d = dot(w, t.n);
      if (Math.abs(d) > reach) continue;
      const d1 = dot(w, t.e1), d2 = dot(w, t.e2), u = (t.d22 * d1 - t.d12 * d2) / t.den, q = (t.d11 * d2 - t.d12 * d1) / t.den;
      if (u >= -0.02 && q >= -0.02 && u + q <= 1.02) return true;
    }
    return false;
  };
  const hidden = Array.from({ length: P.length / 3 }, (_, v) => under(v));
  const keep = [], groups = [];
  for (const [name, start, count] of skin.groups) {
    const from = keep.length;
    for (let t = start; t < start + count; t += 3) {
      if ([0, 1, 2].every((k) => hidden[skin.index[t + k]])) continue;
      keep.push(skin.index[t], skin.index[t + 1], skin.index[t + 2]);
    }
    if (keep.length > from) groups.push([name, from, keep.length - from]);
  }
  return { ...skin, index: keep, groups };
}

/** Each part let out along its normals (meters), so what is under it does not show through where it was simplified. */
function letOut(part, by) {
  const position = Float32Array.from(part.position, (x, i) => x + part.normal[i] * by);
  return { ...part, position };
}

/** Where the figure sits: the height of the underside of the thighs and seat, and how far back it is (its own frame). */
function seatOf(part) {
  let y = Infinity, z = 0, k = 0;
  const P = part.position;
  for (let v = 0; v < P.length / 3; v++) {
    const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2];
    if (!(py > 0.25 && py < 0.75 && pz < 0.15 && pz > -0.3 && Math.abs(px) < 0.2)) continue;
    if (py < y - 1e-4) { y = py; z = pz; k = 1; } else if (Math.abs(py - y) < 0.01) { z += pz; k++; }
  }
  return [y, z / Math.max(1, k)];
}

// ———————————————————————————————————————————————— packing

const b64 = (typed) => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64');
/**
 * A part packed small: places to the millimeter, normals and shades to a 127th, UVs to 16 bits over their own
 * range (`us`, what one counts for: a cloth's tiles run past 1), triangles as 16-bit corners.
 */
function pack({ position, normal, uv, shade, index, groups }) {
  if (position.length / 3 > 65535) throw new Error('crowd: too many corners for 16-bit triangles');
  const most = uv.reduce((a, v) => Math.max(a, Math.abs(v)), 1), us = most / 32000;
  return {
    groups, us,
    p: b64(Int16Array.from(position, (v) => Math.round(v * 1000))),
    n: b64(Int8Array.from(normal, (v) => Math.round(v * 127))),
    u: b64(Int16Array.from(uv, (v) => Math.round(v / us))),
    s: b64(Uint8Array.from(shade, (v) => Math.round(Math.min(1, v) * 255))),
    i: b64(Uint16Array.from(index)),
  };
}

// ———————————————————————————————————————————————— go

const baked = [];
let total = 0;
for (const fig of FIGURES) {
  const t0 = performance.now();
  const human = createHuman(GFX, { sex: fig.sex, detail: 0.3, outfit: fig.outfit, hair: fig.hair, beard: fig.beard ?? (fig.sex === 'male' ? null : undefined), glasses: null, features: fig.features });
  human.pose({ clip: 'sit', t: 2, time: fig.look ?? 0 });
  const all = parts(human), done = {}, slots = {}, counts = [];
  for (const slot of SLOTS) {
    const part = all[slot];
    if (!part.index.length) continue;
    const r = reduce(part, TARGET[slot], { cards: slot === 'hair', loose: slot === 'shoes' });
    done[slot] = LET_OUT[slot] ? letOut(r, LET_OUT[slot]) : r;
  }
  // The hair's cap, over the skin; and the skin under the clothes, gone.
  if (done.hair) done.hair = join(done.hair, capOf(all.skin, all.roots), 'human scalp');
  for (const over of ['top', 'bottom']) if (done[over]) done.skin = hide(done.skin, done[over]);
  for (const [slot, r] of Object.entries(done)) {
    slots[slot] = pack(r);
    counts.push(`${slot} ${all[slot].index.length / 3}→${r.index.length / 3}`);
    total += r.index.length / 3;
  }
  const seat = seatOf(all.bottom.index.length ? all.bottom : all.skin).map((v) => Math.round(v * 1000) / 1000);
  baked.push({ figure: fig.name, sex: fig.sex, seat, slots });
  console.log(fig.name.padEnd(10), counts.join(', '), `· seat ${seat.join(', ')} · ${(performance.now() - t0).toFixed(0)} ms`);
}
console.log(`${baked.length} figures, ${Math.round(total / baked.length)} triangles each`);

const body = `// Made by tools/bake-crowd.mjs from the engine's human (madness-engine#${pin}): do not edit, bake again.
export const CROWD_ENGINE = '${pin}';
export const CROWD = ${JSON.stringify(baked)};
`;
writeFileSync(DATA, body);
console.log(`src/crowd.data.js: ${(body.length / 1024).toFixed(0)} KB`);
