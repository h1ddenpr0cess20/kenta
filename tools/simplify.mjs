// Simplifies a triangle mesh by collapsing its edges, cheapest first (Garland and Heckbert's quadric error), each
// collapse moving one point onto another, so every corner left keeps its own UV, normal and shade.
//
// The surface is taken whole: corners at one place (a seam in the UVs, either side of it) are one point. Its lines,
// an open edge, an edge between two materials, or a UV seam, are kept as lines: a point on one slides only along it,
// onto the next point of the same line (a seam's two sides going together), and planes standing up from the line
// along it hold its outline. A point where lines meet, or on an edge three triangles share, is not moved. A collapse
// that would fold a triangle over, or pinch the surface, is not made; nor is one that costs more than `limit`, so a
// part that cannot come down to `target` without losing its shape stops short of it.
//
// With `loose`, only the lines between materials are kept: open edges and seams are surface like any other (for a
// small part whose texture is near enough the same all over, where a frayed rim or a smeared seam does not show).
//
//   const { triangles, material } = simplify(position, triangles, { target, material, limit, loose });

/** A binary heap of [cost, from, to, stamp], cheapest on top. */
class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(e) {
    const a = this.a;
    a.push(e);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);

/** How much more a line's outline counts than the surface. */
const BORDER = 4;

/**
 * `position` (xyz a corner) and `triangles` (three corners each); `material`, one a triangle, if it has more than
 * one. Brings it down toward `target` triangles, no collapse costing more than `limit` (a squared distance, summed
 * over the planes a point has gathered). Returns the triangles left (three of the old corners each) and which
 * material each is.
 */
export function simplify(position, triangles, { target, material = null, limit = Infinity, loose = false } = {}) {
  const corners = position.length / 3, m = triangles.length / 3;
  // The points: corners at one place are one.
  const W = new Int32Array(corners), at = new Map(), place = [];
  for (let c = 0; c < corners; c++) {
    const key = `${Math.round(position[c * 3] * 1e5)},${Math.round(position[c * 3 + 1] * 1e5)},${Math.round(position[c * 3 + 2] * 1e5)}`;
    if (!at.has(key)) { at.set(key, place.length); place.push([position[c * 3], position[c * 3 + 1], position[c * 3 + 2]]); }
    W[c] = at.get(key);
  }
  const n = place.length;
  const P = (v) => place[v];
  const tris = Array.from({ length: m }, (_, t) => [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]]);
  const pts = (t) => tris[t].map((c) => W[c]);
  const mat = material ?? new Int32Array(m);
  const alive = new Uint8Array(m);
  let live = 0;
  tris.forEach((t, i) => { const [a, b, c] = t.map((x) => W[x]); if (a !== b && b !== c && a !== c) { alive[i] = 1; live++; } });
  const lock = new Uint8Array(n);

  const around = Array.from({ length: n }, () => []);
  tris.forEach((t, i) => { if (alive[i]) for (const v of pts(i)) around[v].push(i); });

  const edges = new Map();
  const ekey = (a, b) => (a < b ? a * n + b : b * n + a);
  tris.forEach((t, i) => {
    if (!alive[i]) return;
    const p = pts(i);
    for (let k = 0; k < 3; k++) {
      const key = ekey(p[k], p[(k + 1) % 3]);
      const e = edges.get(key);
      if (e) e.push(i); else edges.set(key, [i]);
    }
  });
  const cornerOf = (t, v) => tris[t][pts(t).indexOf(v)];

  // The lines, as each point's neighbors along them.
  const along = Array.from({ length: n }, () => new Set());
  const Q = new Float64Array(n * 10);
  const addPlane = (v, [a, b, c], d, w) => {
    const q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let k = 0; k < 10; k++) Q[v * 10 + k] += q[k] * w;
  };
  const faceNormal = (p) => cross(sub(P(p[1]), P(p[0])), sub(P(p[2]), P(p[0])));
  for (const [key, list] of edges) {
    const a = Math.floor(key / n), b = key % n;
    if (list.length > 2) { lock[a] = lock[b] = 1; continue; }
    let line;
    if (list.length === 1) line = !loose;
    else {
      const [s, t] = list;
      const seam = cornerOf(s, a) !== cornerOf(t, a) || cornerOf(s, b) !== cornerOf(t, b);
      line = mat[s] !== mat[t] || (seam && !loose);
    }
    if (!line) continue;
    along[a].add(b); along[b].add(a);
    // A plane standing up from the line along it, to hold its outline.
    for (const t of list) {
      const fn = faceNormal(pts(t)), e = sub(P(b), P(a)), up = cross(e, fn), l = len(up);
      if (l < 1e-12) continue;
      const nn = up.map((x) => x / l), d = -dot(nn, P(a));
      addPlane(a, nn, d, BORDER); addPlane(b, nn, d, BORDER);
    }
  }
  // Where lines meet: not moved.
  for (let v = 0; v < n; v++) if (along[v].size > 2) lock[v] = 1;

  // Each point's quadric: the squared distance to the planes of its triangles, each counting the same, so where the
  // surface was made finer (a face, a hand) moving it costs more, as it should.
  tris.forEach((t, i) => {
    if (!alive[i]) return;
    const p = pts(i), nrm = faceNormal(p), l = len(nrm);
    if (l < 1e-12) return;
    const nn = nrm.map((x) => x / l), d = -dot(nn, P(p[0]));
    for (const v of p) addPlane(v, nn, d, 1);
  });
  const errorAt = (a, b) => {
    const [x, y, z] = P(b);
    let e = 0;
    for (const v of [a, b]) {
      const o = v * 10;
      e += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y
        + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9];
    }
    // (A little for the edge's length, so of two as good the shorter goes first.)
    return Math.max(0, e) + 1e-7 * dot(sub(P(a), P(b)), sub(P(a), P(b)));
  };

  const stamp = new Uint32Array(n);
  const heap = new Heap();
  /** A point on a line slides only along it. */
  const may = (a, b) => !lock[a] && a !== b && (!along[a].size || along[a].has(b));
  const offer = (a, b) => { if (may(a, b)) heap.push([errorAt(a, b), a, b, stamp[a] * 4294967296 + stamp[b]]); };
  for (const key of edges.keys()) { const a = Math.floor(key / n), b = key % n; offer(a, b); offer(b, a); }

  const neighbors = (v) => {
    const s = new Set();
    for (const t of around[v]) if (alive[t]) for (const w of pts(t)) if (w !== v) s.add(w);
    return s;
  };
  /**
   * Which of `b`'s corners each of `a`'s goes to, if `a` is moved onto `b`: the one it shares an edge with, so a
   * seam's sides keep their own UVs. Null if a corner of `a` has none (or two), or the surface would not stay whole:
   * a triangle folded over, or pinched.
   */
  function plan(a, b) {
    const na = neighbors(a), nb = neighbors(b);
    let shared = 0, edgeTris = 0;
    for (const w of na) if (nb.has(w)) shared++;
    const to = new Map();
    for (const t of around[a]) {
      if (!alive[t] || !pts(t).includes(b)) continue;
      edgeTris++;
      const ca = cornerOf(t, a), cb = cornerOf(t, b);
      if (to.has(ca) && to.get(ca) !== cb) { if (!loose) return null; } else to.set(ca, cb);
    }
    if (!edgeTris || shared !== edgeTris) return null;
    const any = to.values().next().value;
    const pb = P(b);
    for (const t of around[a]) {
      if (!alive[t]) continue;
      const ca = cornerOf(t, a);
      if (!to.has(ca)) { if (!loose) return null; to.set(ca, any); }
      const p = pts(t);
      if (p.includes(b)) continue;
      const q = p.map((v) => (v === a ? pb : P(v)));
      const n0 = faceNormal(p), n1 = cross(sub(q[1], q[0]), sub(q[2], q[0]));
      const l0 = len(n0), l1 = len(n1);
      if (l1 < 1e-12 || dot(n0, n1) / (l0 * l1 || 1) < 0.5) return null;
    }
    return to;
  }

  while (live > target && heap.size) {
    const [cost, a, b, s] = heap.pop();
    if (cost > limit) break;
    if (s !== stamp[a] * 4294967296 + stamp[b] || !around[a].length || !may(a, b)) continue;
    const to = plan(a, b);
    if (!to) continue;
    for (const t of around[a]) {
      if (!alive[t]) continue;
      if (pts(t).includes(b)) { alive[t] = 0; live--; continue; }
      tris[t] = tris[t].map((c) => (W[c] === a ? to.get(c) : c));
      around[b].push(t);
    }
    around[a] = [];
    // Its lines, now b's.
    for (const c of along[a]) { along[c].delete(a); if (c !== b) { along[c].add(b); along[b].add(c); } }
    along[a].clear();
    if (along[b].size > 2) lock[b] = 1;
    for (let k = 0; k < 10; k++) Q[b * 10 + k] += Q[a * 10 + k];
    stamp[a]++; stamp[b]++;
    for (const w of neighbors(b)) { offer(b, w); offer(w, b); }
  }

  const out = [], mats = [];
  tris.forEach((t, i) => { if (alive[i]) { out.push(...t); mats.push(mat[i]); } });
  return { triangles: out, material: mats };
}
