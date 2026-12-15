// Finds z-fighting in a Mesher template: faces that lie in one plane, face the same way and overlap, in different
// materials or colors (the depth buffer can't tell them apart, so they flicker through each other).
//   node tools/zfight.mjs            every house type, the fights grouped by the lines of houses.js that drew them
//   SAME=1 node tools/zfight.mjs     also faces of one material and color (which only show if it is textured)
//   EPS=0.01 node tools/zfight.mjs   faces up to 1 cm apart, not only in the same plane
import { Mesher } from 'madness-engine/mesher';
import { house } from '../src/houses.js';

const EPS = Number(process.env.EPS ?? 0.004), MIN_AREA = Number(process.env.AREA ?? 1e-4);

/** Every triangle of a template (`Mesher.finish()`), with its plane, color and index in its material. */
function triangles(template) {
  const out = [];
  for (const [mat, p] of Object.entries(template)) {
    for (let i = 0; i < p.count; i += 3) {
      const v = [0, 1, 2].map((k) => [p.pos[(i + k) * 3], p.pos[(i + k) * 3 + 1], p.pos[(i + k) * 3 + 2]]);
      const e1 = v[1].map((x, j) => x - v[0][j]), e2 = v[2].map((x, j) => x - v[0][j]);
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const l = Math.hypot(...n);
      if (l < 1e-9) continue;
      const nn = n.map((x) => x / l);
      const bb = [0, 1, 2].map((j) => [Math.min(v[0][j], v[1][j], v[2][j]), Math.max(v[0][j], v[1][j], v[2][j])]);
      out.push({ mat, v, n: nn, d: nn[0] * v[0][0] + nn[1] * v[0][1] + nn[2] * v[0][2], col: [p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2]], idx: i / 3, bb });
    }
  }
  return out;
}

const area2 = (poly) => {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
};
/** Sutherland–Hodgman: `subject` clipped to the convex, counter-clockwise `clipper`. */
function clip(subject, clipper) {
  let out = subject;
  for (let i = 0; i < clipper.length && out.length; i++) {
    const a = clipper[i], b = clipper[(i + 1) % clipper.length];
    const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      const cut = () => { const t = sp / (sp - sq); return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]; };
      if (sq > 1e-9) { if (sp <= 1e-9) out.push(cut()); out.push(q); } else if (sp > 1e-9) out.push(cut());
    }
  }
  return out;
}
/** The area two triangles in (nearly) one plane share. */
function overlap(A, B) {
  const n = A.n, ax = Math.abs(n[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = [n[1] * ax[2] - n[2] * ax[1], n[2] * ax[0] - n[0] * ax[2], n[0] * ax[1] - n[1] * ax[0]];
  const ul = Math.hypot(...u);
  for (let i = 0; i < 3; i++) u[i] /= ul;
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const flat = (p) => [p[0] * u[0] + p[1] * u[1] + p[2] * u[2], p[0] * w[0] + p[1] * w[1] + p[2] * w[2]];
  const a = A.v.map(flat), b = B.v.map(flat);
  if (area2(a) < 0) a.reverse();
  if (area2(b) < 0) b.reverse();
  const c = clip(a, b);
  return c.length >= 3 ? Math.abs(area2(c)) : 0;
}

/**
 * The pairs of triangles in `template` that fight: { A, B, area, gap, same }, `same` where they are of one material
 * and color (and so only show where the material is textured).
 */
export function zfights(template, { eps = EPS, minArea = MIN_AREA } = {}) {
  const T = triangles(template), hits = [];
  // By plane, so only triangles that could share one are compared.
  const buckets = new Map();
  const key = (t, dd) => `${Math.round(t.n[0] * 50)},${Math.round(t.n[1] * 50)},${Math.round(t.n[2] * 50)},${Math.round(t.d / eps) + dd}`;
  T.forEach((t) => { const k = key(t, 0); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(t); });
  for (const [k, list] of buckets) {
    const [a, b, c, dq] = k.split(',').map(Number);
    const next = buckets.get(`${a},${b},${c},${dq + 1}`) ?? [];
    for (let x = 0; x < list.length; x++) {
      const A = list[x];
      for (const [others, from] of [[list, x + 1], [next, 0]]) {
        for (let y = from; y < others.length; y++) {
          const B = others[y];
          if (Math.abs(A.d - B.d) > eps || A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2] < 0.9995) continue;
          if (A.bb.some(([lo, hi], j) => hi < B.bb[j][0] - 1e-6 || lo > B.bb[j][1] + 1e-6)) continue;
          const area = overlap(A, B);
          if (area < minArea) continue;
          const same = A.mat === B.mat && A.col.every((q, j) => Math.abs(q - B.col[j]) < 1e-3);
          hits.push({ A, B, area, gap: Math.abs(A.d - B.d), same });
        }
      }
    }
  }
  return hits;
}

/** The house types and variants the town draws. */
export const HOUSES = [['machiya', 0], ['machiya', 1], ['machiya', 2], ['machiya', 3], ['izakaya', 0], ['izakaya', 1], ['konbini', 0], ['fishery', 0]];

if (import.meta.url === `file://${process.argv[1]}`) {
  /** A Mesher that remembers which lines of houses.js drew each triangle. */
  class Traced extends Mesher {
    constructor() { super(); this.where = {}; }
    tri(mat, a, b, c, col, o) {
      const before = this.parts[mat]?.pos.length ?? 0;
      super.tri(mat, a, b, c, col, o);
      if ((this.parts[mat]?.pos.length ?? 0) > before) {
        const lines = new Error().stack.split('\n').map((l) => l.match(/houses\.js:(\d+)/)?.[1]).filter(Boolean);
        (this.where[mat] ??= [])[before / 9] = lines.slice(0, 3).join('<');
      }
      return this;
    }
  }
  const fmt = (p) => `(${p.map((x) => x.toFixed(2)).join(',')})`;
  for (const [type, v] of HOUSES) {
    const m = new Traced();
    house(m, type, v);
    const hits = zfights(m.finish()).filter((h) => process.env.SAME === '1' || !h.same);
    console.log(`== ${type}:${v}  ${hits.length} fights`);
    const groups = new Map();
    for (const h of hits) {
      const k = [h.A, h.B].map((t) => `${t.mat}@${m.where[t.mat][t.idx]}`).sort().join('  vs  ');
      const g = groups.get(k) ?? { n: 0, area: 0, h };
      g.n++;
      g.area += h.area;
      groups.set(k, g);
    }
    for (const [k, g] of [...groups].sort((a, b) => b[1].area - a[1].area)) {
      console.log(`  ${g.n}x area=${g.area.toFixed(3)} gap=${g.h.gap.toFixed(4)} n=${fmt(g.h.A.n)} ${k}`);
    }
  }
}
