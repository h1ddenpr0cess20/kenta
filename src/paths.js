/**
 * How people get about a place of the story without walking through it or each other: its map of where it is
 * solid at body height (made from what it really builds, src/collision.data.js), a way round what is in the way
 * (`route`), and the nearest place free to stand (`spot`).
 */
import { PLACE_MAPS } from './collision.data.js';

/** About how wide a person is, round the middle; how close two may stand. */
export const BODY = 0.24, APART = 0.55;

const decoded = new Map();
/** Place `id`'s map: n by n cells of `cell` meters from (-reach, -reach), each 1 where solid. Null if it has none. */
function mapOf(id) {
  if (decoded.has(id)) return decoded.get(id);
  const m = PLACE_MAPS[id];
  let out = null;
  if (m) {
    const bytes = typeof atob === 'function' ? Uint8Array.from(atob(m.bits), (c) => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(m.bits, 'base64'));
    const solid = new Uint8Array(m.n * m.n);
    for (let k = 0; k < solid.length; k++) solid[k] = (bytes[k >> 3] >> (k & 7)) & 1;
    // Grown by a body's width: a cell is shut if anything solid is within BODY of its middle.
    const grow = Math.ceil(BODY / m.cell), shut = new Uint8Array(solid.length);
    for (let j = 0; j < m.n; j++) for (let i = 0; i < m.n; i++) {
      if (!solid[j * m.n + i]) continue;
      for (let b = -grow; b <= grow; b++) for (let a = -grow; a <= grow; a++) {
        if ((a * a + b * b) * m.cell * m.cell > (BODY + m.cell * 0.5) ** 2) continue;
        const I = i + a, J = j + b;
        if (I >= 0 && J >= 0 && I < m.n && J < m.n) shut[J * m.n + I] = 1;
      }
    }
    out = { ...m, solid, shut };
  }
  decoded.set(id, out);
  return out;
}

const cellOf = (m, x, z) => [Math.floor((x + m.reach) / m.cell), Math.floor((z + m.reach) / m.cell)];
const middle = (m, i, j) => [-m.reach + (i + 0.5) * m.cell, -m.reach + (j + 0.5) * m.cell];
const inside = (m, i, j) => i >= 0 && j >= 0 && i < m.n && j < m.n;

/** Whether a person can stand at (x, z) in place `id` without being in anything (off the map is open floor). */
export function free(id, x, z) {
  const m = mapOf(id);
  if (!m) return true;
  const [i, j] = cellOf(m, x, z);
  return !inside(m, i, j) || !m.shut[j * m.n + i];
}

/** Whether nobody in `others` ([x, z] each) stands within APART of (x, z). */
const roomy = (x, z, others, apart = APART) => others.every(([a, b]) => Math.hypot(a - x, b - z) >= apart);

/**
 * The nearest place to (x, z) in place `id` where a person can stand: clear of the place and of `others` (where
 * others stand). (x, z) itself if it is.
 */
export function spot(id, x, z, others = []) {
  if (free(id, x, z) && roomy(x, z, others)) return [x, z];
  for (let r = 0.1; r < 4; r += 0.1) {
    const steps = Math.max(8, Math.round((2 * Math.PI * r) / 0.1));
    let best = null;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2, p = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      if (free(id, ...p) && roomy(...p, others)) { best = p; break; }
    }
    if (best) return best;
  }
  return [x, z];
}

/**
 * The way from `from` to `to` ([x, z] each) in place `id`, round whatever is solid and whoever stands in `others`:
 * the points to walk through, `to` the last. A straight line where the place has no map or there is no way round.
 */
export function route(id, from, to, others = []) {
  const m = mapOf(id);
  if (!m) return [to];
  const blocked = new Uint8Array(m.shut);
  const near = (p, q, d) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;
  for (const o of others) {
    // (Someone stood where this walk starts or ends is walked up to, not round.)
    if (near(o, from, APART) || near(o, to, APART)) continue;
    const [ci, cj] = cellOf(m, o[0], o[1]), g = Math.ceil(APART / m.cell);
    for (let b = -g; b <= g; b++) for (let a = -g; a <= g; a++) {
      const I = ci + a, J = cj + b;
      if (inside(m, I, J) && Math.hypot(...middle(m, I, J).map((v, k) => v - o[k])) < APART) blocked[J * m.n + I] = 1;
    }
  }
  const open = (i, j) => !inside(m, i, j) || !blocked[j * m.n + i];
  // From inside something (an entrance behind a curtain, the wings), out to the nearest open cell first.
  const nearestOpen = ([x, z]) => {
    const [i, j] = cellOf(m, x, z);
    if (open(i, j)) return [i, j];
    for (let r = 1; r < 40; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++)
      if ((Math.abs(a) === r || Math.abs(b) === r) && inside(m, i + a, j + b) && open(i + a, j + b)) return [i + a, j + b];
    return [i, j];
  };
  const [si, sj] = nearestOpen(from), [gi, gj] = nearestOpen(to);
  // Off the map at either end: straight there (the map covers everywhere anyone is seen).
  if (!inside(m, si, sj) || !inside(m, gi, gj)) return [to];
  const key = (i, j) => j * m.n + i;
  const cost = new Float64Array(m.n * m.n).fill(Infinity), back = new Int32Array(m.n * m.n).fill(-1), done = new Uint8Array(m.n * m.n);
  const heap = [];
  const push = (f, k) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let s = c; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === c) break; [heap[s], heap[c]] = [heap[c], heap[s]]; c = s; } } return top; };
  const h = (i, j) => Math.hypot(i - gi, j - gj);
  cost[key(si, sj)] = 0;
  push(h(si, sj), key(si, sj));
  let found = false;
  while (heap.length) {
    const [, k] = pop(), i = k % m.n, j = (k - i) / m.n;
    if (done[k]) continue;
    done[k] = 1;
    if (i === gi && j === gj) { found = true; break; }
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const I = i + a, J = j + b;
      if (!inside(m, I, J) || !open(I, J) || (a && b && (!open(i + a, j) || !open(i, j + b)))) continue;
      const c = cost[k] + (a && b ? Math.SQRT2 : 1), K = key(I, J);
      if (c < cost[K]) { cost[K] = c; back[K] = k; push(c + h(I, J), K); }
    }
  }
  if (!found) return [to];
  const cells = [];
  for (let k = key(gi, gj); k !== -1; k = back[k]) cells.push(middle(m, k % m.n, (k - (k % m.n)) / m.n));
  cells.reverse();
  // Pulled straight: from each point, on to the furthest one it can see.
  const sees = (p, q) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(d / (m.cell * 0.5));
    for (let s = 1; s < n; s++) {
      const [i, j] = cellOf(m, p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n);
      if (!open(i, j)) return false;
    }
    return true;
  };
  const points = [];
  let at = from;
  for (let k = 0; k < cells.length;) {
    let far = k;
    for (let l = cells.length - 1; l > k; l--) if (sees(at, cells[l])) { far = l; break; }
    if (far === cells.length - 1 && sees(at, to)) break;
    points.push(cells[far]);
    at = cells[far];
    k = far + 1;
  }
  points.push(to);
  return points;
}
