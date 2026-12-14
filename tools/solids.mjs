// Where a place is solid at body height: every triangle of what it builds between the knee and the head,
// drawn into a grid on the floor. What it is for: checking that nobody stands or walks inside a thing.
import * as GFX from 'madness-engine/gfx';
import { buildPlace } from '../src/places.js';

/** The band of heights a person runs into (a floor, a rug, a step under it, the leaves over it are not). */
export const BAND = [0.25, 1.6];
/** The grid's cell, in meters. */
export const CELL = 0.1;
/** The heights a floor can be at to be stood on (a quay, a deck, a step), and the coarser grid it is kept in. */
export const FLOOR = [-0.2, 0.7];
const FLOOR_CELL = 0.25;

const stage = () => ({ scene: new GFX.Scene(), fixtureLights: [], film: { set() {} }, keyFrom: new GFX.Vector3(), setMood() {} });

/**
 * Builds place `def` headless and returns its solid grid: `solid(x, z)` (inside something at body height) and
 * `hit(x, z, r)` (a person of radius `r` there touches something).
 */
export function solids(def, { skip = () => false } = {}) {
  const st = stage();
  const place = buildPlace(GFX, st, def);
  place.group.updateMatrixWorld(true);
  const cells = new Map();
  const floor = new Set();
  let current = '';
  const key = (i, j) => i * 100003 + j;
  const v = new GFX.Vector3();
  const tri = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  /** A face turned up at a height a person stands at: every floor cell whose middle it covers. */
  function ground(a, b, c) {
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]);
    if (lo < FLOOR[0] || hi > FLOOR[1]) return;
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
    const area = ux * vz - uz * vx;
    if (Math.abs(area) < 1e-6) return;
    // (Up: its normal's height over its length, from the face's own sides.)
    const uy = b[1] - a[1], vy = c[1] - a[1];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (Math.abs(ny) < 0.7 * Math.hypot(nx, ny, nz)) return;
    const i0 = Math.floor(Math.min(a[0], b[0], c[0]) / FLOOR_CELL), i1 = Math.floor(Math.max(a[0], b[0], c[0]) / FLOOR_CELL);
    const j0 = Math.floor(Math.min(a[2], b[2], c[2]) / FLOOR_CELL), j1 = Math.floor(Math.max(a[2], b[2], c[2]) / FLOOR_CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const px = (i + 0.5) * FLOOR_CELL - a[0], pz = (j + 0.5) * FLOOR_CELL - a[2];
      const w1 = (px * vz - pz * vx) / area, w2 = (ux * pz - uz * px) / area;
      if (w1 >= -1e-6 && w2 >= -1e-6 && w1 + w2 <= 1 + 1e-6) floor.add(key(i, j));
    }
  }
  function mark(a, b, c) {
    ground(a, b, c);
    // Only the part of the triangle inside the band: if it reaches into it at all, its whole footprint, cut to the band.
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]);
    if (hi < BAND[0] || lo > BAND[1]) return;
    // Sample the triangle densely; keep the samples in the band.
    const span = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2], a[1] - b[1]), Math.hypot(b[0] - c[0], b[2] - c[2], b[1] - c[1]), Math.hypot(c[0] - a[0], c[2] - a[2], c[1] - a[1]));
    const n = Math.min(400, Math.max(1, Math.ceil(span / (CELL * 0.7))));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, w = j / n, t = 1 - u - w;
      const y = a[1] * u + b[1] * w + c[1] * t;
      if (y < BAND[0] || y > BAND[1]) continue;
      const x = a[0] * u + b[0] * w + c[0] * t, z = a[2] * u + b[2] * w + c[2] * t;
      const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
      if (!cells.has(k)) cells.set(k, current);
    }
  }
  place.group.traverse((o) => {
    if (!o.isMesh || !o.visible || skip(o)) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    current = `${o.name || ''}:${o.material?.name ?? ''}`;
    const g = o.geometry, pos = g.attributes.position;
    if (!pos) return;
    const idx = g.index?.array;
    const copies = o.type === 'InstancedMesh' ? o.count : 1;
    for (let k = 0; k < copies; k++) {
      let place4 = null, scale = 1;
      if (copies > 1 || o.type === 'InstancedMesh') {
        place4 = o.instancePlace.array.subarray(4 * k, 4 * k + 4);
        scale = o.instanceLook.array[4 * k];
      }
      const at = (i, out) => {
        let x = pos.array[3 * i], y = pos.array[3 * i + 1], z = pos.array[3 * i + 2];
        if (place4) {
          const c = Math.cos(place4[3]), s = Math.sin(place4[3]);
          [x, z] = [x * c + z * s, -x * s + z * c];
          x = x * scale + place4[0]; y = y * scale + place4[1]; z = z * scale + place4[2];
        }
        v.set(x, y, z).applyMatrix4(o.matrixWorld);
        out[0] = v.x; out[1] = v.y; out[2] = v.z;
      };
      const count = idx ? idx.length : pos.count;
      for (let t = 0; t + 2 < count; t += 3) {
        for (let q = 0; q < 3; q++) at(idx ? idx[t + q] : t + q, tri[q]);
        mark(tri[0], tri[1], tri[2]);
      }
    }
  });
  /** Whether there is a floor to stand on at (x, z) (not the sea, not a drop off the quay). */
  const onFloor = (x, z) => floor.has(key(Math.floor(x / FLOOR_CELL), Math.floor(z / FLOOR_CELL)));
  const solid = (x, z) => cells.has(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  /** What is solid at (x, z): the mesh's name and material, or null. */
  const what = (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? null;
  return {
    place, cells: cells.size, solid, what, onFloor,
    /** Whether a person (radius `r`) standing at (x, z) touches anything solid. */
    hit(x, z, r = 0.25) {
      for (let dx = -r; dx <= r + 1e-9; dx += CELL / 2)
        for (let dz = -r; dz <= r + 1e-9; dz += CELL / 2)
          if (dx * dx + dz * dz <= r * r && solid(x + dx, z + dz)) return what(x + dx, z + dz);
      return false;
    },
  };
}
