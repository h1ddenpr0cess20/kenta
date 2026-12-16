/**
 * The town's houses, drawn at their own size: meters, a door two meters high, the front toward +z, standing on
 * y = 0 with the middle of the lot at the origin (about 8 m across and 8 m deep, the lot the strategy-map houses
 * they replace stood on). All of it in the engine's Mesher, in the materials the rest of the place uses, so a
 * street of them is still a few draw calls.
 *
 * What an Okinawan fishing town of the eighties is built of: old houses of timber under red clay tile roofs, the
 * tiles laid in ribs and their joints and hips bedded in white mortar, a shisa on the ridge; post-war houses of
 * painted concrete block, flat-roofed for the typhoons, a water tank on the roof, jalousie windows and screens of
 * hollow flower block; shops with roll shutters, awnings and boards; a tin fish shed on the quay.
 *
 * `house(m, type, variant)` draws one: type 'machiya' (variant 0 a two-story shop-house, 1 an old one-story house
 * with its veranda, 2 a concrete-block house, 3 a shop-house in block below and timber above), 'izakaya',
 * 'konbini' or 'fishery'.
 */

const TAU = Math.PI * 2;

// ———————————————————————————————————————————— palettes

const TILE = '#b5492c', TILE_DARK = '#8d3420', MORTAR = '#ece6da';
const TIMBER = '#5a3c28', TIMBER_DARK = '#3d281c', TIMBER_PALE = '#8a6446';
const STONE = '#a49882', CORAL = '#cbbd9c', CONCRETE = '#b9b4aa';
const GLASS = '#33434c', PAPER = '#efe3c4';
const PAINT = ['#e9dfc8', '#d9e4dc', '#efd9b8', '#dfe2e8', '#f1e7d2', '#e4cfc0'];
const DYE = ['#20576a', '#a63724', '#2a3959', '#46665a'];

// ———————————————————————————————————————————— helpers

/** A box between two corners given in any order. */
const bx = (m, mat, x0, y0, z0, x1, y1, z1, col, o) =>
  m.box(mat, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col, o);

/**
 * Draws `fn` on one face of the box x0..x1, z0..z1: 'front' (+z), 'back', 'left' (−x) or 'right' (+x). In `fn`
 * the face is the plane z = 0 with its middle at u = 0 (local x, left to right seen from outside) and out is +z;
 * `fn` gets the face's width.
 */
function face(m, box, which, fn) {
  const { x0, x1, z0, z1 } = box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const at = {
    front: [cx, z1, 0, x1 - x0],
    back: [cx, z0, Math.PI, x1 - x0],
    right: [x1, cz, Math.PI / 2, z1 - z0],
    left: [x0, cz, -Math.PI / 2, z1 - z0],
  }[which];
  const [x, z, yaw, width] = at;
  m.at(x, 0, z, () => fn(width), yaw);
}

/**
 * A window (or a glazed door) in a face, at u, its middle at height y, w by h. `kind`: 'sash' (a frame with
 * glazing bars), 'koshi' (a close timber lattice before it), 'jalousie' (glass louvers), 'shoji' (paper behind a
 * lattice), 'shutter' (closed board shutters). `frame` is the frame's color.
 */
function windowIn(m, u, y, w, h, o = {}) {
  // The walls are solid: a window is set on the face, not into it.
  m.push().translate(0, 0, 0.055);
  windowBody(m, u, y, w, h, o);
  m.pop();
}
function windowBody(m, u, y, w, h, { kind = 'sash', frame = TIMBER, sill = true, cols = 2, rows = 2 } = {}) {
  const x0 = u - w / 2, x1 = u + w / 2, y0 = y - h / 2, y1 = y + h / 2, t = 0.07;
  // The opening's reveal, dark, then the frame round it.
  bx(m, 'trim', x0, y0, -0.05, x1, y1, -0.04, '#1d1a18', { skip: ['bottom', 'back'] });
  bx(m, 'trim', x0 - t, y1, -0.02, x1 + t, y1 + t, 0.05, frame);
  bx(m, 'trim', x0 - t, y0 - t, -0.02, x1 + t, y0, 0.05, frame);
  bx(m, 'trim', x0 - t, y0, -0.02, x0, y1, 0.05, frame, { skip: ['bottom', 'top'] });
  bx(m, 'trim', x1, y0, -0.02, x1 + t, y1, 0.05, frame, { skip: ['bottom', 'top'] });
  if (sill) bx(m, 'stone', x0 - t - 0.04, y0 - t - 0.05, -0.02, x1 + t + 0.04, y0 - t, 0.1, '#d8d2c4');
  if (kind === 'shoji') {
    bx(m, 'cloth', x0, y0, -0.02, x1, y1, -0.01, PAPER);
    for (let i = 1; i < 4 * cols; i++) bx(m, 'trim', x0 + (w * i) / (4 * cols) - 0.008, y0, -0.01, x0 + (w * i) / (4 * cols) + 0.008, y1, 0.0, frame);
    for (let j = 1; j < 3 * rows; j++) bx(m, 'trim', x0, y0 + (h * j) / (3 * rows) - 0.008, -0.01, x1, y0 + (h * j) / (3 * rows) + 0.008, 0.0, frame);
    return;
  }
  if (kind === 'shutter') {
    const n = Math.max(2, Math.round(w / 0.45));
    for (let i = 0; i < n; i++) {
      const a = x0 + (w * i) / n, b = x0 + (w * (i + 1)) / n;
      bx(m, 'wood', a + 0.006, y0, -0.03, b - 0.006, y1, 0.0, i % 2 ? '#6e5038' : '#765640');
    }
    bx(m, 'trim', x0, (y0 + y1) / 2 - 0.02, 0, x1, (y0 + y1) / 2 + 0.02, 0.02, frame);
    return;
  }
  // The pane alone, no edges: they would lie in the faces of the bars and the mullion.
  bx(m, 'glass', x0, y0, -0.035, x1, y1, -0.025, GLASS, { skip: ['bottom', 'top', 'left', 'right'] });
  if (kind === 'jalousie') {
    for (let yy = y0 + 0.06; yy < y1 - 0.02; yy += 0.1) {
      m.quad('glass', [x0, yy - 0.035, 0.02], [x1, yy - 0.035, 0.02], [x1, yy + 0.035, -0.02], [x0, yy + 0.035, -0.02], '#5d7078');
    }
    bx(m, 'metal', u - 0.012, y0, -0.03, u + 0.012, y1, 0.025, '#c9ccc8');
    return;
  }
  // Glazing bars.
  for (let i = 1; i < cols; i++) bx(m, 'trim', x0 + (w * i) / cols - 0.02, y0, -0.03, x0 + (w * i) / cols + 0.02, y1, 0.0, frame);
  for (let j = 1; j < rows; j++) bx(m, 'trim', x0, y0 + (h * j) / rows - 0.018, -0.03, x1, y0 + (h * j) / rows + 0.018, 0.0, frame);
  if (kind === 'koshi') {
    // A close lattice of square battens in front, the old townhouse's street face.
    const n = Math.round(w / 0.07);
    for (let i = 0; i <= n; i++) {
      const xx = x0 + (w * i) / n;
      bx(m, 'timber', xx - 0.017, y0, 0.04, xx + 0.017, y1, 0.08, TIMBER_DARK);
    }
    bx(m, 'timber', x0 - 0.02, y0 + h * 0.66 - 0.02, 0.03, x1 + 0.02, y0 + h * 0.66 + 0.02, 0.09, TIMBER_DARK);
  }
}

/**
 * A slope of red clay tile: the plane a (left eave), b (right eave), c, d (the top, over b and a), counter-clockwise
 * seen from above, laid with ribs of round cover tiles from the eave up, each bedded in white mortar, and the tile
 * ends along the eave. `clip(s)` gives how far up the slope (0..1) the rib at s (0..1 along the eave) may run (a
 * hip cuts the ribs short at the corners).
 */
function tileSlope(m, a, b, c, d, { rib = null, pitch = 0.27, thick = 0.09 } = {}) {
  m.slab('tile', a, b, c, d, TILE_DARK, thick, [0]);
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const eave = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(2, Math.round(eave / pitch));
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    const [lo, hi] = rib ? rib(s) : [lerp(a, b, s), lerp(d, c, s)];
    if (Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 0.1) continue;
    const up = [0, 0.045, 0];
    const p0 = [lo[0] + up[0], lo[1] + up[1], lo[2] + up[2]], p1 = [hi[0], hi[1] + 0.045, hi[2]];
    m.beam('tile', p0, p1, 0.085, i % 5 === 2 ? '#c4583a' : TILE);
    // Mortar along the rib's foot on each side, the white lines an Okinawan roof is drawn in.
    m.beam('plaster', [p0[0], p0[1] - 0.025, p0[2]], [p1[0], p1[1] - 0.025, p1[2]], 0.11, MORTAR, { shade: 0.95 });
    // The rib's end at the eave, a round tile face.
    m.cylinder('tile', p0[0], p0[1] - 0.05, p0[2], 0.052, 0.052, 0.1, 8, '#9a3b24', { smooth: true });
  }
}

/**
 * A hipped roof of red tile over x0..x1, z0..z1, overhanging by `over`, its eaves at yEave and its ridge at yRidge,
 * the hips and the ridge bedded in white mortar; with a shisa on the ridge facing the street if `shisa`.
 */
function tileHip(m, x0, z0, x1, z1, yEave, yRidge, { over = 0.6, shisa = true, rafters = true } = {}) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const half = Math.min(w, d) / 2, rise = (yRidge - yEave) / half;
  const X0 = x0 - over, X1 = x1 + over, Z0 = z0 - over, Z1 = z1 + over;
  const yo = yEave - rise * over;
  const H = half + over;
  const wide = w >= d, along = Math.max(w, d) / 2 - half;
  const Ra = wide ? [cx - along, yRidge, cz] : [cx, yRidge, cz - along];
  const Rb = wide ? [cx + along, yRidge, cz] : [cx, yRidge, cz + along];
  // Each slope: its eave from a to b (seen from outside, left to right), and its top edge.
  const slopes = [
    [[X0, yo, Z1], [X1, yo, Z1], wide ? Rb : Rb, wide ? Ra : Rb, X1 - X0],
    [[X1, yo, Z0], [X0, yo, Z0], wide ? Ra : Ra, wide ? Rb : Ra, X1 - X0],
    [[X1, yo, Z1], [X1, yo, Z0], wide ? Rb : Ra, wide ? Rb : Rb, Z1 - Z0],
    [[X0, yo, Z0], [X0, yo, Z1], wide ? Ra : Rb, wide ? Ra : Ra, Z1 - Z0],
  ];
  for (const [a, b, c, dd, L] of slopes) {
    // A rib at s along the eave runs straight up the slope until it meets a hip (as far in as it is from the nearer
    // corner, the hips running at 45 degrees) or the ridge.
    const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
    const ex = (b[0] - a[0]) / L, ez = (b[2] - a[2]) / L;
    let nx = -ez, nz = ex;
    if (nx * (cx - mx) + nz * (cz - mz) < 0) { nx = -nx; nz = -nz; }
    tileSlope(m, a, b, c, dd, {
      rib: (s) => {
        const lo = [a[0] + (b[0] - a[0]) * s, yo, a[2] + (b[2] - a[2]) * s];
        const up = Math.min(Math.min(s, 1 - s) * L, H) * 0.97;
        return [lo, [lo[0] + nx * up, yo + rise * up, lo[2] + nz * up]];
      },
    });
  }
  // Hips and ridge: a thick roll of mortar capped with tile.
  const cap = (p, q) => {
    m.beam('plaster', [p[0], p[1] + 0.06, p[2]], [q[0], q[1] + 0.06, q[2]], 0.2, MORTAR);
    // The tile stops just short of the mortar's ends, or its end faces would lie in the mortar's.
    const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), k = Math.min(0.02, L / 4) / L;
    const P = [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * k), Q = [0, 1, 2].map((i) => q[i] - (q[i] - p[i]) * k);
    m.beam('tile', [P[0], P[1] + 0.15, P[2]], [Q[0], Q[1] + 0.15, Q[2]], 0.1, '#c0573a');
  };
  cap([X0, yo, Z1], wide ? Ra : Rb);
  cap([X1, yo, Z1], Rb);
  cap([X0, yo, Z0], Ra);
  cap([X1, yo, Z0], wide ? Rb : Ra);
  if (Math.hypot(Rb[0] - Ra[0], Rb[2] - Ra[2]) > 0.01) cap(Ra, Rb);
  // Rafter ends and a fascia under the eaves.
  if (rafters) {
    const fy = yo - 0.12;
    bx(m, 'timber', X0 + 0.05, fy - 0.1, Z1 - 0.08, X1 - 0.05, fy, Z1 - 0.02, TIMBER_DARK);
    bx(m, 'timber', X0 + 0.05, fy - 0.1, Z0 + 0.02, X1 - 0.05, fy, Z0 + 0.08, TIMBER_DARK);
    bx(m, 'timber', X1 - 0.08, fy - 0.1, Z0 + 0.05, X1 - 0.02, fy, Z1 - 0.05, TIMBER_DARK);
    bx(m, 'timber', X0 + 0.02, fy - 0.1, Z0 + 0.05, X0 + 0.08, fy, Z1 - 0.05, TIMBER_DARK);
    // The eave's soffit, so the roof reads solid from below.
    m.quad('wood', [X0, fy, Z1 - 0.02], [X0, fy, z1], [X1, fy, z1], [X1, fy, Z1 - 0.02], TIMBER_PALE, { shade: 0.7 });
    m.quad('wood', [X1, fy, Z0 + 0.02], [X1, fy, z0], [X0, fy, z0], [X0, fy, Z0 + 0.02], TIMBER_PALE, { shade: 0.7 });
    m.quad('wood', [X1 - 0.02, fy, Z1], [x1, fy, Z1], [x1, fy, Z0], [X1 - 0.02, fy, Z0], TIMBER_PALE, { shade: 0.7 });
    m.quad('wood', [X0 + 0.02, fy, Z0], [x0, fy, Z0], [x0, fy, Z1], [X0 + 0.02, fy, Z1], TIMBER_PALE, { shade: 0.7 });
  }
  if (shisa) {
    const at = wide ? [cx, yRidge + 0.2, cz] : [cx, yRidge + 0.2, Rb[2]];
    shisaAt(m, at[0], at[1], at[2], 0.9);
  }
}

/** A tiled pent roof along a face (in the face's frame): from the wall at height y out `out`, dropping `drop`, u0..u1. */
function pent(m, u0, u1, y, out, drop) {
  tileSlope(m, [u0, y - drop, out], [u1, y - drop, out], [u1, y, 0.02], [u0, y, 0.02], { thick: 0.07 });
  m.beam('plaster', [u0, y + 0.05, 0.05], [u1, y + 0.05, 0.05], 0.16, MORTAR);
  // Brackets under it.
  const n = Math.max(2, Math.round((u1 - u0) / 1.8));
  for (let i = 0; i <= n; i++) {
    const u = u0 + 0.3 + ((u1 - u0 - 0.6) * i) / n;
    m.beam('timber', [u, y - 0.6, 0.02], [u, y - drop - 0.08, out * 0.8], 0.08, TIMBER_DARK);
  }
}

/** A shisa, the guardian lion of Okinawan roofs and gates, sitting at (x, y, z) facing +z, `s` its height. */
function shisaAt(m, x, y, z, s = 0.8, yaw = 0) {
  const clay = '#c26d46', dark = '#8f4428';
  m.at(x, y, z, () => {
    m.scale(s / 0.8);
    bx(m, 'tile', -0.2, -0.05, -0.2, 0.2, 0.05, 0.2, MORTAR);
    m.sphere('tile', 0, 0.26, -0.03, 0.16, 0.22, 0.2, clay, { detail: 1 });
    for (const sx of [-1, 1]) {
      m.beam('tile', [sx * 0.09, 0.05, 0.1], [sx * 0.09, 0.32, 0.08], 0.07, clay);
      m.sphere('tile', sx * 0.09, 0.07, 0.14, 0.05, 0.04, 0.06, dark, { detail: 0 });
    }
    // The head, the mane round it, the open mouth, the eyes, the curled tail.
    m.sphere('tile', 0, 0.6, 0.06, 0.15, 0.14, 0.14, clay, { detail: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI;
      m.sphere('tile', Math.cos(a) * 0.17, 0.6 + Math.sin(a) * 0.15, 0.0, 0.06, 0.06, 0.05, dark, { detail: 0 });
    }
    m.box('tile', -0.08, 0.5, 0.16, 0.08, 0.58, 0.22, '#5a1c10');
    m.box('tile', -0.09, 0.47, 0.13, 0.09, 0.51, 0.225, clay);
    for (const sx of [-1, 1]) m.sphere('tile', sx * 0.055, 0.66, 0.18, 0.035, 0.035, 0.03, '#f2e5c8', { detail: 0 });
    m.beam('tile', [0, 0.18, -0.2], [0, 0.42, -0.28], 0.06, dark);
    m.sphere('tile', 0, 0.46, -0.28, 0.07, 0.06, 0.06, dark, { detail: 0 });
  }, yaw);
}

/** A screen of hollow concrete flower blocks in a face's frame, u0..u1 by y0..y1, `z` out from the wall. */
function flowerBlock(m, u0, u1, y0, y1, z, col = '#e7e1d4') {
  const s = 0.3, nu = Math.max(1, Math.round((u1 - u0) / s)), nv = Math.max(1, Math.round((y1 - y0) / s));
  const du = (u1 - u0) / nu, dv = (y1 - y0) / nv, t = 0.035;
  for (let i = 0; i <= nu; i++) bx(m, 'plain', u0 + i * du - t, y0, z - 0.06, u0 + i * du + t, y1, z + 0.06, col);
  for (let j = 0; j <= nv; j++) bx(m, 'plain', u0, y0 + j * dv - t, z - 0.06, u1, y0 + j * dv + t, z + 0.06, col);
  // The block's pattern: a ring in each opening.
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const cu = u0 + (i + 0.5) * du, cv = y0 + (j + 0.5) * dv, r = Math.min(du, dv) * 0.3;
    for (let k = 0; k < 4; k++) {
      const a0 = (k / 4) * TAU + TAU / 8, a1 = ((k + 1) / 4) * TAU + TAU / 8;
      // (Plain, like the block: in plaster each segment's grain would flicker through its neighbor's where they meet.)
      m.beam('plain', [cu + Math.cos(a0) * r, cv + Math.sin(a0) * r, z], [cu + Math.cos(a1) * r, cv + Math.sin(a1) * r, z], 0.03, col);
    }
  }
}

/** A roll shutter (in a face's frame) over u0..u1 from y0 to y1, rolled up `open` of the way, with its box above. */
function rollShutter(m, u0, u1, y0, y1, open = 0, col = '#9ea3a3') {
  bx(m, 'metal', u0 - 0.05, y1, -0.02, u1 + 0.05, y1 + 0.32, 0.22, '#8c9191');
  const bottom = y0 + (y1 - y0) * open;
  if (bottom < y1 - 0.02) {
    // The slats stand just out from the wall (in its face they would flicker through it), in the guides' channel.
    for (let y = bottom; y < y1 - 0.01; y += 0.075) bx(m, 'metal', u0, y, 0.01, u1, Math.min(y1, y + 0.07), 0.035, col);
    bx(m, 'metal', u0 + 0.01, bottom - 0.02, 0.0, u1 - 0.01, bottom + 0.03, 0.05, '#6e7272');
  }
  for (const u of [u0, u1]) bx(m, 'metal', u - 0.04, y0, -0.03, u + 0.04, y1 + 0.02, 0.06, '#7d8282');
}

/** A cloth awning (in a face's frame) over u0..u1, from the wall at y out `out`, striped. */
function awning(m, u0, u1, y, out, cols) {
  const n = Math.max(2, Math.round((u1 - u0) / 0.45));
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, col = cols[i % cols.length];
    m.quad('cloth', [a, y - 0.7, out], [b, y - 0.7, out], [b, y, 0.02], [a, y, 0.02], col);
    m.quad('cloth', [a, y - 0.95, out], [b, y - 0.95, out], [b, y - 0.7, out], [a, y - 0.7, out], col, { shade: 0.9 });
  }
  for (const u of [u0, u1]) m.beam('metal', [u, y, 0.02], [u, y - 0.72, out], 0.03, '#606463');
}

/** A shop's signboard (in a face's frame) centered at u, y: a painted board in a frame. */
function signboard(m, u, y, w, h, col, z = 0.06) {
  bx(m, 'wood', u - w / 2 - 0.06, y - h / 2 - 0.06, z - 0.03, u + w / 2 + 0.06, y + h / 2 + 0.06, z + 0.03, TIMBER_DARK);
  bx(m, 'plain', u - w / 2, y - h / 2, z + 0.03, u + w / 2, y + h / 2, z + 0.04, col);
}

/** A paper lantern hung at (x, y, z) in a face's frame. */
function lantern(m, x, y, z, col = '#d8382a') {
  m.beam('trim', [x, y + 0.5, z], [x, y + 0.3, z], 0.02, '#222');
  m.cylinder('trim', x, y + 0.24, z, 0.11, 0.11, 0.06, 10, '#1a1614');
  m.sphere('glow', x, y, z, 0.22, 0.27, 0.22, col, { detail: 1 });
  m.cylinder('trim', x, y - 0.3, z, 0.11, 0.11, 0.06, 10, '#1a1614');
}

/** Split noren cloth (in a face's frame) over a door centered at u, hung from y. */
function noren(m, u, y, w, col) {
  const n = 3;
  bx(m, 'wood', u - w / 2 - 0.05, y - 0.04, 0.12, u + w / 2 + 0.05, y + 0.02, 0.17, TIMBER_DARK);
  for (let i = 0; i < n; i++) {
    const a = u - w / 2 + (w * i) / n + 0.02, b = u - w / 2 + (w * (i + 1)) / n - 0.02;
    m.box('cloth', a, y - 0.75, 0.14, b, y - 0.04, 0.15, col, { skip: ['bottom', 'top'] });
    bx(m, 'cloth', a + 0.06, y - 0.45, 0.151, b - 0.06, y - 0.2, 0.153, PAPER);
  }
}

/** A plinth of dressed coral stone under the walls. */
function plinth(m, x0, z0, x1, z1, h = 0.3, col = CORAL) {
  bx(m, 'stone', x0 - 0.08, 0, z0 - 0.08, x1 + 0.08, h, z1 + 0.08, col);
}

/**
 * Walls round x0..x1, z0..z1 from y0 to y1 (a face may be left `open`). Lime plaster and paint over block are
 * drawn as an even coat ('plain'): the painted stucco map bands across a wall this size.
 */
function walls(m, mat, x0, z0, x1, z1, y0, y1, col, open = []) {
  const t = 0.18;
  if (!open.includes('front')) bx(m, mat, x0, y0, z1 - t, x1, y1, z1, col);
  if (!open.includes('back')) bx(m, mat, x0, y0, z0, x1, y1, z0 + t, col);
  if (!open.includes('left')) bx(m, mat, x0, y0, z0, x0 + t, y1, z1, col);
  if (!open.includes('right')) bx(m, mat, x1 - t, y0, z0, x1, y1, z1, col);
}

/**
 * A corner post (in timber) at the corners of x0..x1, z0..z1 from y0 to just under y1 (its top in the walls' top
 * would flicker through it).
 */
function posts(m, x0, z0, x1, z1, y0, y1, col = TIMBER) {
  for (const x of new Set([x0, x1])) for (const z of new Set([z0, z1])) bx(m, 'timber', x - 0.1, y0, z - 0.1, x + 0.1, y1 - 0.01, z + 0.1, col);
}

/** A rooftop water tank on legs, the kind every concrete house in Okinawa carries. */
function waterTank(m, x, y, z) {
  for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) bx(m, 'metal', x + dx - 0.04, y, z + dz - 0.04, x + dx + 0.04, y + 0.7, z + dz + 0.04, '#7b7f7c');
  bx(m, 'metal', x - 0.55, y + 0.65, z - 0.55, x + 0.55, y + 0.72, z + 0.55, '#7b7f7c');
  m.cylinder('metal', x, y + 0.72, z, 0.6, 0.6, 1.1, 16, '#d9dcd6', { smooth: true });
  m.cylinder('metal', x, y + 1.82, z, 0.25, 0.6, 0.18, 16, '#cfd2cc', { smooth: true });
  m.beam('metal', [x + 0.55, y + 0.9, z], [x + 0.55, y - 0.02, z + 0.7], 0.05, '#555b58');
}

/** Rebar left standing from a flat roof, for the next floor someday. */
function rebar(m, x0, z0, x1, z1, y) {
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z0], [(x0 + x1) / 2, z1]]) {
    for (const [dx, dz] of [[-0.06, -0.06], [0.06, 0.06], [0.06, -0.06]]) m.beam('metal', [x + dx, y, z + dz], [x + dx, y + 0.55, z + dz], 0.018, '#6e4a3a');
  }
}

/** A flat roof with a parapet over x0..x1, z0..z1 at y. */
function flatRoof(m, x0, z0, x1, z1, y, col) {
  bx(m, 'plain', x0 - 0.1, y - 0.25, z0 - 0.1, x1 + 0.1, y, z1 + 0.1, col);
  const t = 0.15, h = 0.45;
  bx(m, 'plain', x0 - 0.1, y, z1 - t + 0.1, x1 + 0.1, y + h, z1 + 0.1, col);
  bx(m, 'plain', x0 - 0.1, y, z0 - 0.1, x1 + 0.1, y + h, z0 + t - 0.1, col);
  bx(m, 'plain', x0 - 0.1, y, z0 - 0.1, x0 + t - 0.1, y + h, z1 + 0.1, col);
  bx(m, 'plain', x1 - t + 0.1, y, z0 - 0.1, x1 + 0.1, y + h, z1 + 0.1, col);
  // The roof's waterproofing, a pale coat.
  m.quad('plain', [x0, y + 0.01, z1], [x1, y + 0.01, z1], [x1, y + 0.01, z0], [x0, y + 0.01, z0], '#c9c5bb');
  // Drip stains down from the parapet, and a downpipe.
  bx(m, 'metal', x1 - 0.25, 0.3, z1 + 0.1, x1 - 0.17, y, z1 + 0.18, '#8d918c');
}

/** Air-conditioner units, outdoors. */
function acUnit(m, x, y, z, yaw = 0) {
  m.at(x, y, z, () => {
    bx(m, 'metal', -0.38, 0, -0.14, 0.38, 0.55, 0.14, '#dedfd9');
    m.cylinder('trim', 0.08, 0.27, 0.141, 0.19, 0.19, 0.01, 14, '#3a3d3c');
    for (let i = -2; i <= 2; i++) bx(m, 'metal', 0.08 + i * 0.07 - 0.008, 0.08, 0.14, 0.08 + i * 0.07 + 0.008, 0.46, 0.155, '#b8bab5');
  }, yaw);
}

// ———————————————————————————————————————————— the houses

/** Variant 0 (and 3, in block below): a two-story shop-house, the shop open to the street under a tiled pent roof. */
function shopHouse(m, variant) {
  const block = variant === 3;
  const x0 = -3.6, x1 = 3.6, z0 = -4.0, z1 = 3.0, box = { x0, x1, z0, z1 };
  const wall = PAINT[(variant * 3 + 1) % PAINT.length], dye = DYE[variant % 4];
  const floor2 = 3.3, top = 6.0;
  plinth(m, x0, z0, x1, z1, 0.25, block ? CONCRETE : CORAL);
  // Ground floor: posts and a shop front; block piers if it was rebuilt in block.
  walls(m, 'plain', x0, z0, x1, z1, 0.25, floor2, block ? '#cfc9bc' : wall, ['front']);
  if (block) for (const x of [x0 + 0.25, x1 - 0.25]) bx(m, 'plain', x - 0.25, 0.25, z1 - 0.3, x + 0.25, floor2, z1, '#cfc9bc');
  // (Set a little out of the walls' corners, so no face of theirs lies in a wall's.)
  else posts(m, x0 + 0.07, z1 - 0.07, x1 - 0.07, z1 - 0.07, 0.25, floor2);
  // The floor between, a beam along the front.
  bx(m, 'timber', x0 - 0.05, floor2 - 0.25, z1 - 0.25, x1 + 0.05, floor2 + 0.05, z1 + 0.05, TIMBER_DARK);
  face(m, box, 'front', (w) => {
    bx(m, 'plain', -3.6, 0.25, -0.3, 3.6, floor2 - 0.2, -0.2, block ? '#cfc9bc' : wall);
    if (block) {
      rollShutter(m, -2.9, 0.2, 0.25, 2.75, 0.85);
      rollShutter(m, 0.4, 2.9, 0.25, 2.75, 0.15);
      // Behind the open one, the shop: glass doors.
      bx(m, 'glass', -2.9, 0.25, -0.25, 0.2, 2.4, -0.22, GLASS);
      for (const u of [-2.1, -1.35, -0.6]) bx(m, 'metal', u - 0.03, 0.25, -0.24, u + 0.03, 2.43, -0.18, '#9a9d98');
    } else {
      // Sliding glazed shop doors in timber, and a display window each side.
      for (let i = 0; i < 4; i++) {
        const a = -1.6 + i * 0.8;
        bx(m, 'timber', a, 0.25, -0.14, a + 0.8, 2.45, -0.08, TIMBER);
        bx(m, 'glass', a + 0.07, 0.75, -0.08, a + 0.73, 2.38, -0.07, GLASS, { skip: ['bottom', 'left', 'right'] });
        bx(m, 'wood', a + 0.07, 0.3, -0.08, a + 0.73, 0.7, -0.06, TIMBER_PALE);
        for (const yy of [1.3, 1.85]) bx(m, 'timber', a + 0.07, yy - 0.015, -0.075, a + 0.73, yy + 0.015, -0.05, TIMBER);
      }
      bx(m, 'timber', -1.65, 2.45, -0.18, 1.65, 2.6, 0.0, TIMBER_DARK);
      for (const s of [-1, 1]) windowIn(m, s * 2.6, 1.45, 1.3, 1.5, { kind: 'koshi', sill: false, cols: 2, rows: 1 });
      // A transom over all of it.
      bx(m, 'plain', -3.5, 2.6, -0.18, 3.5, floor2 - 0.25, -0.12, wall);
    }
    pent(m, -3.75, 3.75, floor2 + 0.15, 1.15, 0.45);
    signboard(m, 0, floor2 + 0.75, 2.6, 0.55, dye, 0.045);
  });
  // Upstairs: timber-framed plaster, windows each face.
  walls(m, 'plain', x0, z0, x1, z1, floor2, top - 0.02, wall);
  posts(m, x0, z0, x1, z1, floor2, top);
  bx(m, 'timber', x0 - 0.08, top - 0.22, z0 - 0.08, x1 + 0.08, top, z1 + 0.08, TIMBER_DARK);
  face(m, box, 'front', () => {
    for (const s of [-1, 1]) windowIn(m, s * 1.6, floor2 + 1.35, 1.6, 1.2, { kind: block ? 'koshi' : 'shoji', cols: 2, rows: 1 });
    // A narrow balcony rail before them.
    bx(m, 'timber', -3.2, floor2 + 0.75, 0.25, 3.2, floor2 + 0.82, 0.32, TIMBER_DARK);
    for (let u = -3.1; u <= 3.11; u += 0.2) bx(m, 'timber', u - 0.02, floor2 + 0.25, 0.26, u + 0.02, floor2 + 0.75, 0.3, TIMBER_DARK);
    bx(m, 'timber', -3.25, floor2 + 0.18, 0.0, 3.25, floor2 + 0.26, 0.36, TIMBER);
  });
  for (const which of ['left', 'right']) {
    face(m, box, which, () => {
      windowIn(m, -1.5, floor2 + 1.35, 1.0, 1.0, { kind: 'sash' });
      windowIn(m, 1.6, 1.5, 0.9, 1.0, { kind: block ? 'jalousie' : 'sash' });
    });
  }
  face(m, box, 'back', () => {
    windowIn(m, -1.4, floor2 + 1.35, 1.2, 1.0, { kind: 'sash' });
    windowIn(m, 1.6, 1.5, 0.9, 1.0, { kind: 'jalousie' });
    bx(m, 'wood', -0.4, 0.25, 0.0, 0.4, 2.2, 0.05, TIMBER);
    acUnit(m, 1.5, 0.3, 0.2);
  });
  tileHip(m, x0, z0, x1, z1, top, top + 1.7, { over: 0.65 });
}

/** Variant 1: an old one-story house of timber under a deep hipped roof, a veranda along its front. */
function oldHouse(m, variant) {
  const x0 = -3.7, x1 = 3.7, z0 = -3.9, z1 = 2.3, box = { x0, x1, z0, z1 };
  const floor = 0.55, eave = 3.0;
  plinth(m, x0, z0, x1, z1, floor, CORAL);
  // The veranda: boards on posts, the deep eave's posts at its edge.
  const vz = z1 + 1.2;
  // (From the plinth's edge: over it, the boards' top would lie in the plinth's.)
  bx(m, 'wood', x0, floor - 0.1, z1 + 0.08, x1, floor, vz, TIMBER_PALE);
  for (let x = x0 + 0.1; x < x1; x += 0.9) bx(m, 'timber', x - 0.05, 0, vz - 0.12, x + 0.05, floor - 0.1, vz - 0.02, TIMBER_DARK);
  bx(m, 'stone', -1.0, 0, vz, 1.0, 0.25, vz + 0.45, STONE);
  for (const x of [x0 + 0.08, -1.3, 1.3, x1 - 0.08]) bx(m, 'timber', x - 0.08, floor, vz - 0.2, x + 0.08, eave - 0.01, vz - 0.04, TIMBER);
  bx(m, 'timber', x0 - 0.1, eave - 0.25, vz - 0.22, x1 + 0.1, eave, vz - 0.02, TIMBER_DARK);
  // Walls: board below, plaster above, in a timber frame; the front all sliding doors.
  walls(m, 'plain', x0, z0, x1, z1, floor, eave - 0.02, PAINT[(variant + 2) % PAINT.length], ['front']);
  for (const which of ['left', 'right', 'back']) face(m, box, which, (w) => {
    bx(m, 'siding', -w / 2, floor, 0.0, w / 2, floor + 1.0, 0.04, '#7a5a40');
    bx(m, 'timber', -w / 2, floor + 1.0, 0.0, w / 2, floor + 1.08, 0.06, TIMBER_DARK);
    windowIn(m, which === 'back' ? -1.5 : 0.6, floor + 1.55, 1.4, 0.9, { kind: 'shoji', sill: false, cols: 2, rows: 1 });
  });
  posts(m, x0, z0, x1, z1, floor, eave);
  face(m, box, 'front', () => {
    // Paper screens behind glazed storm doors, one bay pushed back.
    for (let i = 0; i < 8; i++) {
      const a = -3.6 + i * 0.9, open = i === 3 || i === 4;
      bx(m, 'timber', a, floor, -0.15, a + 0.9, eave - 0.3, -0.1, TIMBER);
      if (open) {
        bx(m, 'trim', a + 0.05, floor, -1.5, a + 0.85, eave - 0.35, -1.45, '#2c2420');
        bx(m, 'cloth', a, floor - 0.02, -1.47, a + 0.9, floor + 0.04, -0.16, '#b8b07a');
        bx(m, 'trim', a, floor + 0.04, -1.5, a + 0.9, eave - 0.32, -1.48, '#2c2420', { skip: ['bottom', 'front', 'back'] });
        continue;
      }
      bx(m, 'cloth', a + 0.06, floor + 0.35, -0.1, a + 0.84, eave - 0.36, -0.09, PAPER);
      bx(m, 'wood', a + 0.06, floor + 0.04, -0.1, a + 0.84, floor + 0.35, -0.08, TIMBER_PALE);
      for (let k = 1; k < 4; k++) bx(m, 'trim', a + 0.06 + k * 0.195 - 0.01, floor + 0.35, -0.09, a + 0.06 + k * 0.195 + 0.01, eave - 0.36, -0.08, TIMBER);
      for (let k = 1; k < 5; k++) bx(m, 'trim', a + 0.06, floor + 0.35 + k * 0.4 - 0.01, -0.09, a + 0.84, floor + 0.35 + k * 0.4 + 0.01, -0.08, TIMBER);
    }
    // The lintel, a little past the walls' faces at each end and before them.
    bx(m, 'timber', -3.75, eave - 0.32, -0.2, 3.75, eave, 0.03, TIMBER_DARK);
    // The storm-shutter boxes at each end.
    for (const s of [-1, 1]) bx(m, 'wood', s * 3.7 - 0.25, floor + 0.2, -0.05, s * 3.7 + 0.25, eave - 0.3, 0.3, '#6a4c36');
  });
  // The roof reaches over the veranda.
  tileHip(m, x0, z0, x1, vz - 0.1, eave + 0.2, eave + 2.3, { over: 0.55 });
}

/** Variant 2: a two-story house of painted concrete block, flat-roofed, a tank on the roof, a flower-block balcony. */
function blockHouse(m, variant) {
  const x0 = -3.5, x1 = 3.5, z0 = -3.9, z1 = 2.6, box = { x0, x1, z0, z1 };
  const col = PAINT[(variant + 3) % PAINT.length], floor2 = 3.0, top = 5.9;
  plinth(m, x0, z0, x1, z1, 0.2, CONCRETE);
  walls(m, 'plain', x0, z0, x1, z1, 0.2, top - 0.01, col);
  // The slab between floors, showing as a band, and the eave-hood over each window.
  bx(m, 'plain', x0 - 0.12, floor2 - 0.1, z0 - 0.12, x1 + 0.12, floor2 + 0.12, z1 + 0.12, '#d6d0c2');
  face(m, box, 'front', () => {
    rollShutter(m, -3.0, 0.4, 0.2, 2.5, 0.6, '#a9b0ad');
    bx(m, 'glass', -3.0, 0.2, -0.2, 0.4, 2.2, -0.18, GLASS);
    // The house door and its step.
    bx(m, 'wood', 1.2, 0.2, -0.06, 2.2, 2.3, -0.02, '#6f8b8a');
    bx(m, 'metal', 2.05, 1.15, -0.03, 2.1, 1.3, 0.04, '#c8c2a0');
    bx(m, 'stone', 1.0, 0, 0, 2.4, 0.2, 0.5, CONCRETE);
    bx(m, 'plain', 1.0, 2.35, 0, 2.4, 2.45, 0.6, '#d6d0c2');
    awning(m, -3.1, 0.5, 2.75, 1.1, [DYE[variant % 4], '#ece8dc']);
    signboard(m, -1.3, 2.75 + 0.05, 2.4, 0.3, '#f2efe4', 0.035);
    // Upstairs: a balcony behind a flower-block screen, jalousie windows over it.
    bx(m, 'plain', -3.4, floor2, 0, 3.4, floor2 + 0.12, 1.0, '#d6d0c2');
    flowerBlock(m, -3.3, 3.3, floor2 + 0.12, floor2 + 1.05, 0.92, '#ebe5d8');
    for (const s of [-1, 1]) {
      windowIn(m, s * 1.7, floor2 + 1.45, 1.6, 1.2, { kind: 'jalousie', frame: '#9aa09c' });
      bx(m, 'plain', s * 1.7 - 0.95, floor2 + 2.15, 0, s * 1.7 + 0.95, floor2 + 2.22, 0.35, '#d6d0c2');
    }
    acUnit(m, 0.1, floor2 + 0.15, 0.5);
  });
  for (const which of ['left', 'right', 'back']) face(m, box, which, () => {
    for (const [u, y] of [[-1.4, 1.5], [1.4, floor2 + 1.45]]) {
      // (Not downstairs on the right, where the stair stands solid against the wall.)
      if (which === 'right' && y < floor2) continue;
      windowIn(m, u, y, 1.2, 1.0, { kind: 'jalousie', frame: '#9aa09c' });
      bx(m, 'plain', u - 0.75, y + 0.65, 0, u + 0.75, y + 0.72, 0.3, '#d6d0c2');
    }
  });
  // An outside stair up the side to the roof, as many have.
  face(m, box, 'right', () => {
    // Cast in concrete, solid to the ground.
    for (let i = 0; i < 14; i++) {
      const y = 0.2 + i * 0.2, u = 2.6 - i * 0.28;
      bx(m, 'plain', u - 0.28, 0.0, 0.0, u, y + 0.2, 0.85, '#cdc7b9');
    }
    for (let i = 0; i < 14; i += 3) {
      const y = 0.2 + i * 0.2, u = 2.6 - i * 0.28;
      bx(m, 'metal', u - 0.03, y + 0.2, 0.83, u + 0.03, y + 1.1, 0.87, '#565b58');
    }
    m.beam('metal', [2.6, 1.3, 0.85], [-1.04, 3.9, 0.85], 0.04, '#565b58');
  });
  flatRoof(m, x0, z0, x1, z1, top, col);
  waterTank(m, -1.8, top, -1.8);
  rebar(m, x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, top);
  // A shisa on the parapet over the door.
  shisaAt(m, 1.7, top + 0.45, z1 - 0.03, 0.6);
}

/** The izakaya: timber, a deep tiled roof, lattice doors under a noren, red lanterns, its name on a board. */
function izakaya(m, variant) {
  const x0 = -3.7, x1 = 3.7, z0 = -3.8, z1 = 2.9, box = { x0, x1, z0, z1 };
  const eave = 3.5;
  plinth(m, x0, z0, x1, z1, 0.3, STONE);
  walls(m, 'plain', x0, z0, x1, z1, 0.3, eave - 0.02, '#e8dcc0', ['front']);
  posts(m, x0, z0, x1, z1, 0.3, eave, TIMBER_DARK);
  for (const which of ['left', 'right', 'back']) face(m, box, which, (w) => {
    bx(m, 'siding', -w / 2, 0.3, 0, w / 2, 1.4, 0.04, '#54382a');
    windowIn(m, 0.8, 2.1, 1.3, 0.8, { kind: 'koshi', sill: false });
  });
  face(m, box, 'front', () => {
    // A board face, the door in the middle, lattice windows each side.
    bx(m, 'siding', -3.6, 0.3, -0.18, 3.6, eave - 0.25, -0.12, '#5b3d2c');
    bx(m, 'timber', -0.85, 0.3, -0.12, 0.85, 2.3, -0.08, TIMBER_DARK);
    for (const s of [-1, 1]) {
      const a = s * 0.42;
      bx(m, 'glass', a - 0.36, 0.35, -0.08, a + 0.36, 2.25, -0.07, '#3b4a44');
      for (let k = -3; k <= 3; k++) bx(m, 'timber', a + k * 0.1 - 0.015, 0.35, -0.07, a + k * 0.1 + 0.015, 2.25, -0.04, TIMBER_DARK);
    }
    noren(m, 0, 2.3, 1.7, DYE[(variant + 1) % 4]);
    for (const s of [-1, 1]) {
      windowIn(m, s * 2.3, 1.6, 1.6, 1.1, { kind: 'koshi', sill: false, cols: 2, rows: 1 });
      lantern(m, s * 1.25, 2.55, 0.55);
      // A sake barrel or two by the door.
      m.cylinder('wood', s * 1.3, 0.3, 0.5, 0.3, 0.28, 0.6, 12, '#b88a58', { smooth: true });
      for (const y of [0.42, 0.78]) m.cylinder('trim', s * 1.3, y, 0.5, 0.305, 0.305, 0.04, 12, '#3a2a20', { smooth: true });
    }
    // The menu board on its stand.
    bx(m, 'wood', 2.3, 0.3, 0.6, 2.9, 1.3, 0.66, TIMBER_DARK);
    bx(m, 'plain', 2.35, 0.55, 0.66, 2.85, 1.25, 0.67, '#22322a');
    bx(m, 'timber', -3.75, eave - 0.3, -0.2, 3.75, eave, 0.05, TIMBER_DARK);
    // Its name, on a board on the roof's front.
    signboard(m, 0, eave + 0.65, 3.0, 0.7, '#2a1c16', 0.9);
    for (const s of [-1, 1]) bx(m, 'timber', s * 1.3 - 0.05, eave, 0.82, s * 1.3 + 0.05, eave + 0.4, 0.88, TIMBER_DARK);
  });
  tileHip(m, x0, z0, x1, z1, eave + 0.15, eave + 2.0, { over: 0.85 });
}

/** The konbini: a flat white box, glass across the front under a striped fascia, signs and parking out front. */
function konbini(m) {
  const x0 = -3.6, x1 = 3.6, z0 = -3.3, z1 = 3.2, box = { x0, x1, z0, z1 };
  const top = 3.9;
  bx(m, 'stone', x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.15, z1 + 0.1, CONCRETE);
  walls(m, 'plain', x0, z0, x1, z1, 0.15, top - 0.01, '#eeeeea', ['front']);
  face(m, box, 'front', () => {
    bx(m, 'glass', -3.5, 0.15, -0.2, 3.5, 2.9, -0.16, '#41545c');
    for (let u = -3.5; u <= 3.51; u += 1.0) bx(m, 'metal', u - 0.04, 0.15, -0.18, u + 0.04, 2.95, -0.1, '#b8bcbc');
    bx(m, 'metal', -3.55, 2.9, -0.2, 3.55, 3.0, -0.08, '#b8bcbc');
    // The doors: a pair of sliding glass leaves, and a mat.
    bx(m, 'metal', -0.9, 0.15, -0.1, 0.9, 2.3, -0.06, '#9aa0a0');
    bx(m, 'glass', -0.85, 0.2, -0.06, 0.85, 2.25, -0.05, '#4a5d66');
    bx(m, 'cloth', -0.9, 0.15, 0.0, 0.9, 0.17, 1.0, '#3a3e48');
    // Posters and the lit band of the ceiling, on the glass.
    bx(m, 'glow', -3.5, 2.6, -0.16, 3.5, 2.75, -0.15, '#eef2ea');
    for (const [u, c] of [[-2.6, '#e3cf62'], [-1.6, '#5aa0c8'], [1.6, '#d9824a'], [2.6, '#bd4b4b']]) bx(m, 'plain', u - 0.32, 1.3, -0.16, u + 0.32, 2.1, -0.15, c);
    // The fascia: three bands of color all along, and the store's board over the door.
    for (const [y, c] of [[3.0, '#1f5c96'], [3.25, '#f3f1ea'], [3.5, '#1f5c96']]) bx(m, 'plain', -3.72, y, -0.05, 3.72, y + 0.25, 0.12, c);
    bx(m, 'plain', -3.72, 3.22, 0.12, 3.72, 3.28, 0.13, '#5fb2d2');
    bx(m, 'glow', -1.4, 3.05, 0.125, 1.4, 3.7, 0.16, '#fbfaf4');
    // Bollards, a trash station, a payphone.
    for (const u of [-3.0, -1.5, 1.5, 3.0]) m.cylinder('metal', u, 0, 0.95, 0.09, 0.09, 0.8, 10, '#e2c23a', { smooth: true });
    bx(m, 'plain', 2.4, 0.15, 0.1, 3.3, 1.1, 0.6, '#3c6e4b');
    bx(m, 'plain', -3.3, 0.15, 0.1, -2.7, 1.6, 0.5, '#2f6a4a');
    bx(m, 'plain', -3.25, 1.05, 0.5, -2.75, 1.45, 0.53, '#e4e2d8');
  });
  for (const which of ['left', 'right', 'back']) face(m, box, which, () => {
    bx(m, 'plain', -3.0, 3.25, 0, 3.0, 3.5, 0.08, '#1f5c96');
  });
  face(m, box, 'back', () => { acUnit(m, -2.0, 0.15, 0.25); acUnit(m, -1.1, 0.15, 0.25); bx(m, 'metal', 1.0, 0.15, 0.0, 2.0, 2.2, 0.04, '#9aa0a0'); });
  flatRoof(m, x0, z0, x1, z1, top, '#e8e8e2');
  for (const [x, z] of [[-1.6, -1.6], [0, -1.6], [1.6, -1.6]]) bx(m, 'metal', x - 0.45, top, z - 0.35, x + 0.45, top + 0.7, z + 0.35, '#d4d6d2');
}

/** The fishery: a tin shed on a concrete apron, its gable to the quay, the big door half up, the catch's crates out. */
function fishery(m) {
  const x0 = -3.9, x1 = 3.9, z0 = -4.2, z1 = 3.0, box = { x0, x1, z0, z1 };
  const eave = 4.0, ridge = 5.8;
  bx(m, 'stone', x0 - 0.3, 0, z0 - 0.3, x1 + 0.3, 0.12, z1 + 1.0, CONCRETE);
  // Block below, corrugated sheet above.
  for (const [mat, y0, y1, col] of [['plain', 0.12, 1.2, '#b2ada2'], ['plain', 1.2, eave, '#8fa1a6']]) walls(m, mat, x0, z0, x1, z1, y0, y1, col, ['front']);
  // The tin's corrugations, ribs up each wall.
  for (const which of ['left', 'right', 'back']) face(m, box, which, (w) => {
    for (let u = -w / 2 + 0.15; u < w / 2 - 0.1; u += 0.3) bx(m, 'metal', u - 0.03, 1.2, 0, u + 0.03, eave, 0.035, '#7d8f94');
  });
  face(m, box, 'front', () => {
    bx(m, 'plain', -3.9, 0.12, -0.2, -2.6, 1.2, 0, '#b2ada2');
    bx(m, 'plain', 2.6, 0.12, -0.2, 3.9, 1.2, 0, '#b2ada2');
    bx(m, 'plain', -3.9, 1.2, -0.2, -2.6, eave, 0, '#8fa1a6');
    bx(m, 'plain', 2.6, 1.2, -0.2, 3.9, eave, 0, '#8fa1a6');
    bx(m, 'plain', -2.6, 3.4, -0.2, 2.6, eave, 0, '#8fa1a6');
    for (const [a, b] of [[-3.9, -2.6], [2.6, 3.9]]) for (let u = a + 0.15; u < b; u += 0.3) bx(m, 'metal', u - 0.03, 1.2, 0, u + 0.03, eave, 0.035, '#7d8f94');
    rollShutter(m, -2.6, 2.6, 0.12, 3.4, 0.6, '#a7afaf');
    // Inside, dim: the sorting table and the ice bins.
    bx(m, 'trim', -2.6, 0.12, -6.8, 2.6, 3.4, -6.75, '#2a2d2c');
    bx(m, 'metal', -2.0, 0.12, -3.0, 2.0, 0.95, -1.8, '#9fa6a4');
    bx(m, 'plain', -2.2, 0.12, -5.5, -0.6, 1.0, -4.5, '#3d74a3');
    // Its name painted across the gable.
    signboard(m, 0, 4.4, 3.6, 0.55, '#f1ede0', 0.02);
    // Crates of the catch, stacked, and a hand truck.
    const crate = (x, y, z, c) => { bx(m, 'plain', x - 0.32, y, z - 0.22, x + 0.32, y + 0.3, z + 0.22, c); bx(m, 'plain', x - 0.28, y + 0.27, z - 0.18, x + 0.28, y + 0.29, z + 0.18, '#dfe6e6'); };
    crate(-3.2, 0.12, 0.6, '#2f6fa0'); crate(-3.2, 0.42, 0.6, '#2f6fa0'); crate(-2.5, 0.12, 0.7, '#d9893a'); crate(3.1, 0.12, 0.5, '#2f6fa0'); crate(3.1, 0.42, 0.5, '#d9893a'); crate(3.1, 0.72, 0.5, '#2f6fa0');
    m.cylinder('plain', 2.3, 0.12, 0.8, 0.28, 0.25, 0.7, 12, '#3b6fa8', { smooth: true });
    // A lamp over the door.
    m.beam('metal', [0, 3.6, 0], [0, 3.75, 0.5], 0.04, '#444');
    m.cylinder('metal', 0, 3.55, 0.5, 0.06, 0.22, 0.18, 12, '#4f5a58', { smooth: true });
  });
  for (const which of ['left', 'right']) face(m, box, which, () => {
    for (const u of [-2.4, 0, 2.4]) windowIn(m, u, 2.3, 1.2, 0.8, { kind: 'sash', frame: '#d7d9d4', cols: 3, rows: 1, sill: false });
  });
  // A lean-to on the right for the nets, and the nets hung to dry under it.
  bx(m, 'stone', x1, 0, -3.0, x1 + 1.8, 0.1, 2.0, CONCRETE);
  for (const z of [-2.9, 1.9]) bx(m, 'timber', x1 + 1.6, 0.1, z - 0.07, x1 + 1.74, 2.6, z + 0.07, TIMBER_DARK);
  m.slab('metal', [x1 + 1.9, 2.55, 2.1], [x1 + 1.9, 2.55, -3.1], [x1, 3.2, -3.1], [x1, 3.2, 2.1], '#7f8a88', 0.05, [0, 1, 3]);
  // A pole between the posts, the nets hung over it in folds, and the floats strung along their edges.
  m.beam('timber', [x1 + 1.67, 2.35, -2.9], [x1 + 1.67, 2.35, 1.9], 0.07, TIMBER_DARK);
  for (let i = 0; i < 4; i++) {
    const z = -2.6 + i * 1.15, c = i % 2 ? '#3f6a5c' : '#4f7d63';
    for (const side of [-1, 1]) {
      m.quad('cloth', [x1 + 1.67 + side * 0.05, 2.38, z], [x1 + 1.67 + side * 0.05, 2.38, z + 1.0], [x1 + 1.67 + side * 0.18, 0.6 + 0.15 * i % 0.3, z + 1.0], [x1 + 1.67 + side * 0.18, 0.6, z], c);
    }
    for (let k = 0; k < 4; k++) m.sphere('plain', x1 + 1.85, 0.62, z + 0.12 + k * 0.25, 0.05, 0.05, 0.05, '#e8701a', { detail: 0 });
  }
  // The roof: corrugated, on purlins, ridge along the depth.
  m.gable('metal', x0, z0, x1, z1, eave, ridge, '#7f8a88', { axis: 'z', over: 0.35, thick: 0.08, gable: 'plain', gableColor: '#8fa1a6' });
  // Its corrugations, ridges down the slope.
  const yo = eave - ((ridge - eave) / ((x1 - x0) / 2)) * 0.35;
  for (let z = z0 - 0.3; z <= z1 + 0.31; z += 0.25) {
    m.beam('metal', [x0 - 0.35, yo + 0.075, z], [0, ridge + 0.075, z], 0.03, '#6d7876');
    m.beam('metal', [x1 + 0.35, yo + 0.075, z], [0, ridge + 0.075, z], 0.03, '#6d7876');
  }
  // A vent and a radio mast on the ridge.
  bx(m, 'metal', -0.4, ridge, -1.5, 0.4, ridge + 0.5, -0.7, '#8c9694');
  m.beam('metal', [0.5, ridge, 1.5], [0.5, ridge + 2.5, 1.5], 0.05, '#555');
}

/** One of the town's houses: 'machiya' (variant 0..3), 'izakaya', 'konbini' or 'fishery'. */
export function house(m, type, variant = 0) {
  if (type === 'izakaya') return izakaya(m, variant);
  if (type === 'konbini') return konbini(m);
  if (type === 'fishery') return fishery(m);
  const v = ((variant % 4) + 4) % 4;
  if (v === 1) return oldHouse(m, v);
  if (v === 2) return blockHouse(m, v);
  return shopHouse(m, v);
}

/** The types drawn here. */
export const HOUSE_TYPES = new Set(['machiya', 'izakaya', 'konbini', 'fishery']);
