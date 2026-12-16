/**
 * The props of Okinawa that the engine's library hasn't got, drawn at their own size in its Mesher as the houses are
 * (houses.js), in the materials the rest of the place uses: a torii and the stone lanterns of a shrine's approach,
 * paper lanterns, the makiwara of a dojo, the glass floats and fish crates of the quay and its mooring bitts, the
 * potters' kilns, a market stall, a hibiscus in its glazed pot, street lamps and utility poles, a shisa, a coral-stone
 * wall, a heap of net, a bridge's railing.
 *
 * Each is drawn once and stamped wherever it stands (`stamps`, from world.js's createStamps), so a street of them is
 * still a few draw calls. Each takes the place's stamps where it used to take its kit, and is placed as it was.
 */

const TAU = Math.PI * 2;

// ———————————————————————————————————————————— geometry helpers

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const along = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];

/** A small, steady random from a seed. */
function rng(seed = 1) {
  let s = (Math.abs(Math.floor(seed * 9973)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** A color made `k` times as bright, as a hex string. */
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`;
}

/** A box between two corners given in any order. */
const bx = (m, mat, x0, y0, z0, x1, y1, z1, col, o) =>
  m.box(mat, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col, o);

/** A flat convex polygon, wound so that it faces `out`. */
function poly(m, mat, pts, out, col, o) {
  const n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  const p = dot(n, out) < 0 ? [...pts].reverse() : pts;
  for (let i = 1; i < p.length - 1; i++) m.tri(mat, p[0], p[i], p[i + 1], col, o);
}

/**
 * A surface turned on a lathe about the upright through (cx, cz): `prof` is its outline, [radius, height] from the
 * bottom up (an outline drawn from the top down faces inward). Shaded round, and smooth up the outline but where it
 * turns more sharply than `crease`. `colors(i)` gives the color at the outline's i-th point.
 */
function lathe(m, mat, cx, cz, prof, sides, col, { colors = null, crease = 0.6, rot = 0, ...o } = {}) {
  const seg = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], l = Math.hypot(r1 - r0, y1 - y0);
    seg.push(l < 1e-7 ? null : [(y1 - y0) / l, -(r1 - r0) / l]);
  }
  const at = (p, s) => {
    const own = seg[s], other = seg[p === s ? s - 1 : s + 1];
    if (!other || own[0] * other[0] + own[1] * other[1] < Math.cos(crease)) return own;
    const a = own[0] + other[0], b = own[1] + other[1], l = Math.hypot(a, b);
    return [a / l, b / l];
  };
  for (let s = 0; s < seg.length; s++) {
    if (!seg[s]) continue;
    const [r0, y0] = prof[s], [r1, y1] = prof[s + 1], n0 = at(s, s), n1 = at(s + 1, s);
    const c0 = colors ? colors(s) : col, c1 = colors ? colors(s + 1) : col;
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i / sides) * TAU, a1 = rot + ((i + 1) / sides) * TAU;
      const P = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
      const N = (a, n) => [Math.cos(a) * n[0], n[1], Math.sin(a) * n[0]];
      m.quad(mat, P(a1, r0, y0), P(a0, r0, y0), P(a0, r1, y1), P(a1, r1, y1), col, {
        ...o, normals: [N(a1, n0), N(a0, n0), N(a0, n1), N(a1, n1)], colors: [c0, c0, c1, c1],
      });
    }
  }
}

/** A round tube of radius `r` along the points `pts` (closed into a ring if `closed`), its ends capped if not. */
function tube(m, mat, pts, r, sides, col, { closed = false, o = {} } = {}) {
  const n = pts.length;
  const idx = (i) => (closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)));
  const tan = pts.map((_, i) => norm(sub(pts[idx(i + 1)], pts[idx(i - 1)])));
  let u = norm(cross(tan[0], Math.abs(tan[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const rings = [];
  for (let i = 0; i < n; i++) {
    const t = tan[i], d = dot(u, t);
    u = norm([u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d]);
    const v = cross(t, u);
    rings.push(Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
      const nn = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
      return { p: along(pts[i], nn, r), n: nn };
    }));
  }
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const A = rings[i], B = rings[(i + 1) % n];
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides;
      m.quad(mat, A[k].p, A[k1].p, B[k1].p, B[k].p, col, { ...o, normals: [A[k].n, A[k1].n, B[k1].n, B[k].n] });
    }
  }
  if (!closed) {
    for (const [ring, p, out] of [[rings[0], pts[0], tan[0].map((x) => -x)], [rings[n - 1], pts[n - 1], tan[n - 1]]]) {
      for (let k = 0; k < sides; k++) poly(m, mat, [p, ring[k].p, ring[(k + 1) % sides].p], out, col, o);
    }
  }
}

/** A box with its edges and corners chamfered by `e`, as dressed stone is. */
function bevel(m, mat, x0, y0, z0, x1, y1, z1, e, col, o) {
  const lo = [x0, y0, z0], hi = [x1, y1, z1], mid = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  // A corner (sx, sy, sz each 0 or 1) and the point on its face across axis a.
  const pt = (s, a) => [0, 1, 2].map((j) => { const c = s[j] ? hi[j] : lo[j]; return j === a ? c : c + (s[j] ? -e : e); });
  const axisOut = (a, s) => [0, 1, 2].map((j) => (j === a ? (s ? 1 : -1) : 0));
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const s of [0, 1]) {
      const corner = (sb, sc) => { const k = [0, 0, 0]; k[a] = s; k[b] = sb; k[c] = sc; return pt(k, a); };
      poly(m, mat, [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)], axisOut(a, s), col, o);
      // The chamfer along the edge where this face meets the face across b.
      for (const sb of [0, 1]) {
        const k0 = [0, 0, 0], k1 = [0, 0, 0];
        k0[a] = k1[a] = s; k0[b] = k1[b] = sb; k0[c] = 0; k1[c] = 1;
        const out = norm(axisOut(a, s).map((v, j) => v + axisOut(b, sb)[j]));
        poly(m, mat, [pt(k0, a), pt(k1, a), pt(k1, b), pt(k0, b)], out, col, { ...o, shade: (o?.shade ?? 1) * 0.92 });
      }
    }
  }
  for (const sx of [0, 1]) for (const sy of [0, 1]) for (const sz of [0, 1]) {
    const k = [sx, sy, sz];
    poly(m, mat, [pt(k, 0), pt(k, 1), pt(k, 2)], sub(pt(k, 0), mid), col, { ...o, shade: (o?.shade ?? 1) * 0.88 });
  }
}

/**
 * A beam lofted along x through the sections `secs`: each [x, yBottom, yTop, zBack, zFront] (the x of its top and
 * its bottom may differ, for an end cut on the slant: [[xBottom, xTop], ...]). Closed at both ends.
 */
function loft(m, mat, secs, col, o) {
  const ring = ([x, y0, y1, z0, z1]) => {
    const [xb, xt] = Array.isArray(x) ? x : [x, x];
    return [[xb, y0, z0], [xb, y0, z1], [xt, y1, z1], [xt, y1, z0]];
  };
  const R = secs.map(ring), outs = [[0, -1, 0], [0, 0, 1], [0, 1, 0], [0, 0, -1]];
  for (let i = 0; i < R.length - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const a = R[i][k], b = R[i][(k + 1) % 4], c = R[i + 1][(k + 1) % 4], d = R[i + 1][k];
      // Faces bend with the beam: point each the way its own section turns.
      const nn = norm(cross(sub(d, a), sub(b, a)));
      poly(m, mat, [a, b, c, d], dot(nn, outs[k]) < 0 ? nn.map((v) => -v) : nn, col, o);
    }
  }
  poly(m, mat, R[0], [-1, 0, 0], col, o);
  poly(m, mat, R[R.length - 1], [1, 0, 0], col, o);
}

// ———————————————————————————————————————————— the torii and the stone lantern

/** A myojin torii: posts leaning in on black sleeves, the tie beam wedged through them, the swept lintel above. */
function drawTorii(m, color) {
  const black = '#16130f';
  for (const s of [-1, 1]) {
    m.push().translate(s * 1.6, 0, 0).rotateZ(s * 0.02);
    lathe(m, 'plain', 0, 0, [[0.17, 0.3], [0.152, 3.86]], 18, color, { colors: (i) => (i ? color : shade(color, 0.85)) });
    lathe(m, 'trim', 0, 0, [[0.235, 0], [0.235, 0.05], [0.21, 0.1], [0.19, 0.33], [0.169, 0.36]], 18, black);
    // A copper band at the top of the sleeve.
    lathe(m, 'metal', 0, 0, [[0.2, 0.25], [0.198, 0.3], [0.195, 0.3]], 18, '#7c5a32');
    m.pop();
  }
  // The tie beam (nuki), through the posts and out past them, and the wedges that hold it.
  bx(m, 'plain', -2.08, 2.92, -0.1, 2.08, 3.16, 0.1, color);
  for (const s of [-1, 1]) bx(m, 'plain', s * 1.81 - 0.035, 2.89, -0.125, s * 1.81 + 0.035, 3.19, 0.125, shade(color, 0.9));
  // The strut in the middle, and the plaque on it.
  bx(m, 'plain', -0.12, 3.16, -0.075, 0.12, 3.8, 0.075, color);
  bx(m, 'metal', -0.25, 3.22, -0.115, 0.25, 3.7, 0.115, '#b08a3a');
  bx(m, 'trim', -0.21, 3.26, -0.13, 0.21, 3.66, 0.13, black);
  // The lower lintel (shimaki) and the black lintel over it (kasagi), both swept up toward their ends.
  const sweep = (x, w) => 0.15 * (Math.abs(x) / w) ** 2.4;
  const N = 14, secs = (w, y0, y1, z, slant = 0) => Array.from({ length: N + 1 }, (_, i) => {
    const x = -w + (2 * w * i) / N, end = i === 0 ? -1 : i === N ? 1 : 0;
    return [end ? [x - end * slant * 0.3, x + end * slant] : x, y0 + sweep(x, w), y1 + sweep(x, w), -z, z];
  });
  loft(m, 'plain', secs(2.5, 3.8, 4.06, 0.17), color);
  loft(m, 'trim', secs(2.66, 4.06, 4.24, 0.23, 0.1), black);
}

export function torii(stamps, x, z, { yaw = 0, size = 1, color = '#c8321e' } = {}) {
  stamps.mesh(`torii:${color}`, (m) => drawTorii(m, color), x, z, { yaw, scale: size });
}

/** A hexagonal stone lantern of a shrine's approach (kasuga-doro): base, post, platform, firebox, roof and jewel. */
function drawStoneLantern(m, stone, lit) {
  const dark = shade(stone, 0.72), worn = (i, n) => shade(stone, 0.8 + 0.25 * (i / n));
  // (Its corners at 0, 60, 120 degrees..., so a flat side faces the front and the back.)
  const hex = (prof, col = stone) => lathe(m, 'stone', 0, 0, prof, 6, col, { crease: 0.3 });
  // The base, a hexagonal footing in two steps.
  hex([[0.37, 0], [0.37, 0.16], [0.33, 0.2], [0.3, 0.2], [0.3, 0.27], [0.24, 0.3], [0.14, 0.3]], dark);
  // The post, with its knot (fushi) halfway up.
  const post = [[0.15, 0.3], [0.12, 0.36], [0.112, 0.56], [0.13, 0.6], [0.13, 0.64], [0.112, 0.68], [0.118, 0.94], [0.15, 0.99]];
  lathe(m, 'stone', 0, 0, post, 14, stone, { colors: (i) => worn(i, post.length) });
  // The platform, petal-carved beneath.
  hex([[0.15, 0.99], [0.27, 1.04], [0.31, 1.06], [0.31, 1.12], [0.24, 1.14]]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    m.sphere('stone', Math.cos(a) * 0.22, 1.035, Math.sin(a) * 0.22, 0.055, 0.03, 0.055, shade(stone, 0.92), { detail: 0 });
  }
  // The firebox: six posts, open front and back, the sun and the moon cut through two of its sides, lit within.
  const R = 0.21, y0 = 1.14, y1 = 1.47;
  hex([[0.24, y0], [0.24, y0 + 0.02], [0, y0 + 0.02]]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    bx(m, 'stone', Math.cos(a) * R - 0.035, y0 + 0.02, Math.sin(a) * R - 0.035, Math.cos(a) * R + 0.035, y1, Math.sin(a) * R + 0.035, stone);
  }
  for (let k = 0; k < 6; k++) {
    const phi = (k / 6) * TAU + TAU / 12, open = k === 1 || k === 4;
    if (open) continue;
    const apo = R * Math.cos(Math.PI / 6);
    m.at(0, 0, 0, () => {
      bx(m, 'stone', -0.09, y0 + 0.02, apo - 0.03, 0.09, y1, apo, stone);
      if (k === 0 || k === 3) {
        // The sun (a round opening) on one side, the moon (a crescent) on the other, glowing.
        m.push().translate(0, (y0 + y1) / 2 + 0.02, apo + 0.003).rotateX(Math.PI / 2);
        m.cylinder(lit ? 'glow' : 'trim', 0, 0, 0, 0.05, 0.05, 0.004, 14, lit ?? '#1d1a16');
        if (k === 3) m.cylinder('stone', 0.022, 0.004, 0, 0.045, 0.045, 0.008, 14, stone);
        m.pop();
      }
    }, Math.PI / 2 - phi);
  }
  if (lit) lathe(m, 'glow', 0, 0, [[0, y0 + 0.03], [0.16, y0 + 0.03], [0.16, y1 - 0.03], [0, y1 - 0.03]], 6, lit, {
    crease: 0.3, colors: (i) => shade(lit, i === 0 || i === 3 ? 0.8 : 1),
  });
  else hex([[0, y0 + 0.03], [0.16, y0 + 0.03], [0.16, y1 - 0.03], [0, y1 - 0.03]], '#1d1a16');
  // The roof, hexagonal and sweeping down to curled corners (warabite), then the lotus and the jewel (hoju).
  hex([[0, y1], [0.4, y1 + 0.03], [0.41, y1 + 0.07], [0.33, y1 + 0.1], [0.2, y1 + 0.17], [0.08, y1 + 0.23]]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    m.sphere('stone', Math.cos(a) * 0.43, y1 + 0.085, Math.sin(a) * 0.43, 0.04, 0.05, 0.04, stone, { detail: 0 });
  }
  lathe(m, 'stone', 0, 0, [[0.08, y1 + 0.23], [0.11, y1 + 0.27], [0.09, y1 + 0.3], [0.06, y1 + 0.31], [0.085, y1 + 0.36], [0.06, y1 + 0.43], [0.02, y1 + 0.48], [0, y1 + 0.5]], 12, stone);
}

/** A stone lantern standing at (x, z), `lit` (a color) within or dark. Returns where its light is. */
export function stoneLantern(stamps, x, z, { size = 1, stone = '#8a867c', lit = '#ffb060', yaw = 0 } = {}) {
  stamps.mesh(`toro:${stone}:${lit}`, (m) => drawStoneLantern(m, stone, lit), x, z, { yaw, scale: size });
  return { x, y: 1.3 * size, z };
}

// ———————————————————————————————————————————— lanterns, lamps and poles

/** A paper lantern (chochin): bamboo-ribbed paper lit from within, black lacquer caps, a hanger and a tassel. */
function drawPaperLantern(m, color) {
  const H = 0.3, Rm = 0.25, ribs = 14, prof = [];
  for (let i = 0; i <= ribs * 2; i++) {
    const y = -H + (2 * H * i) / (ribs * 2), groove = i % 2 === 0;
    prof.push([Rm * Math.sqrt(1 - (y / 0.345) ** 2) * (groove ? 0.975 : 1), y, groove]);
  }
  // Brightest round its middle, dimmer toward the caps, a line darker at each rib.
  lathe(m, 'glow', 0, 0, prof.map(([r, y]) => [r, y]), 20, color, {
    crease: 1.2, colors: (i) => shade(color, (prof[i][2] ? 0.72 : 1) * (0.62 + 0.42 * (1 - (prof[i][1] / 0.345) ** 2))),
  });
  for (const s of [-1, 1]) {
    const p = [[0.128, 0.27], [0.14, 0.29], [0.14, 0.335], [0.115, 0.355], [0.05, 0.36], [0, 0.36]].map(([r, y]) => [r, s * y]);
    lathe(m, 'trim', 0, 0, s > 0 ? p : [...p].reverse(), 16, '#141210');
  }
  // The hanger, a black ring over the top cap; the tassel from the bottom.
  tube(m, 'metal', Array.from({ length: 10 }, (_, i) => [0, 0.405 + Math.cos((i / 10) * TAU) * 0.035, Math.sin((i / 10) * TAU) * 0.035]), 0.007, 4, '#26221e', { closed: true });
  lathe(m, 'trim', 0, 0, [[0.012, -0.5], [0.03, -0.44], [0.02, -0.39], [0.008, -0.36]], 8, shade(color, 0.55));
}

/** A paper lantern hung at (x, y, z). Returns where its light is. */
export function paperLantern(stamps, x, y, z, { color = '#ff5a3a', size = 1 } = {}) {
  stamps.mesh(`chochin:${color}`, (m) => drawPaperLantern(m, color), x, z, { y, scale: size });
  return { x, y, z };
}

/** A street lamp: a cast footing, a tapered pole, an arm curving out over the street to a hooded lamp. */
function drawStreetLamp(m, height, color) {
  const iron = '#3a3a3e', h = height;
  lathe(m, 'metal', 0, 0, [[0.15, 0], [0.15, 0.06], [0.12, 0.1], [0.105, 0.45], [0.12, 0.5], [0.08, 0.58], [0.06, h - 0.3], [0.05, h - 0.2], [0, h - 0.16]], 12, iron);
  // The arm: up off the pole, round and out, level at its end.
  const arm = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    arm.push([0, h - 0.45 + Math.sin(a) * 0.4, (1 - Math.cos(a)) * 0.4]);
  }
  arm.push([0, h - 0.05, 0.9]);
  tube(m, 'metal', arm, 0.03, 8, iron);
  // A scroll under the arm, the old kind.
  tube(m, 'metal', Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 1.4; return [0, h - 0.62 + Math.sin(a) * 0.14, 0.06 + (1 - Math.cos(a)) * 0.14]; }), 0.012, 5, iron);
  // The hood, its lens below it, lit.
  const y = h - 0.05;
  // (Outside drawn from the rim up, the inside from the top down, so each faces its own way.)
  lathe(m, 'metal', 0, 0.9, [[0.255, y - 0.135], [0.24, y - 0.1], [0.09, y + 0.02], [0.05, y + 0.07], [0, y + 0.08]], 16, '#2a2a2e');
  lathe(m, 'metal', 0, 0.9, [[0, y + 0.04], [0.08, y + 0.01], [0.23, y - 0.1], [0.245, y - 0.135]], 16, '#55524c');
  lathe(m, 'glow', 0, 0.9, [[0, y - 0.19], [0.12, y - 0.17], [0.19, y - 0.11]], 14, color);
}

/** A street lamp at (x, z), its arm out toward `yaw`. Returns where its light is. */
export function streetLamp(stamps, x, z, { yaw = 0, height = 4.6, color = '#ffd8a0' } = {}) {
  stamps.mesh(`streetLamp:${height}:${color}`, (m) => drawStreetLamp(m, height, color), x, z, { yaw });
  return { x: x + Math.sin(yaw) * 0.9, y: height - 0.3, z: z + Math.cos(yaw) * 0.9 };
}

/** A small porcelain insulator on a pin, from y up. */
function insulator(m, x, y, z) {
  m.beam('metal', [x, y - 0.02, z], [x, y + 0.03, z], 0.02, '#4a4a4a');
  lathe(m, 'tile', x, z, [[0.022, y + 0.02], [0.05, y + 0.045], [0.034, y + 0.06], [0.045, y + 0.085], [0.024, y + 0.1], [0, y + 0.11]], 10, '#e9e6de');
}

/** A concrete utility pole: steps up it, two crossarms on braces with their insulators, a transformer, its plate. */
function drawUtilityPole(m, h) {
  lathe(m, 'plaster', 0, 0, [[0.165, 0], [0.12, h], [0.06, h + 0.04], [0, h + 0.05]], 14, '#8e8d86', {
    crease: 0.4, colors: (i) => (i === 0 ? '#6f6d66' : '#8e8d86'),
  });
  // The steps, bolts through it from shoulder height, turn and turn about.
  for (let y = 1.9, i = 0; y < h - 1.4; y += 0.45, i++) {
    const r = 0.165 - (0.045 * y) / h, a = i % 2 ? Math.PI / 2 : -Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    m.beam('metal', [c * (r - 0.02), y, s * (r - 0.02)], [c * (r + 0.17), y, s * (r + 0.17)], 0.025, '#4c4c4c');
  }
  for (const [y, w, t] of [[h - 0.6, 0.9, 0.1], [h - 1.2, 0.68, 0.08]]) {
    bx(m, 'metal', -w, y - t / 2, -0.06, w, y + t / 2, 0.06, '#4a4a4a');
    for (const s of [-1, 1]) m.beam('metal', [s * w * 0.6, y - 0.03, 0.065], [0, y - 0.45, 0.135], 0.035, '#555');
    for (const u of [-0.85, -0.6, 0.6, 0.85]) if (Math.abs(u) <= w - 0.04) insulator(m, u, y + t / 2, 0);
  }
  // The transformer on its hanger, its bushings on top and the cooling fins round it.
  const ty = h - 2.45, tz = 0.4;
  for (const y of [ty + 0.15, ty + 0.55]) m.beam('metal', [0, y, 0.1], [0, y, tz - 0.22], 0.05, '#555');
  lathe(m, 'metal', 0, tz, [[0.24, ty], [0.25, ty + 0.03], [0.25, ty + 0.66], [0.23, ty + 0.7], [0.12, ty + 0.74], [0, ty + 0.75]], 16, '#6a6e72');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    m.beam('metal', [Math.cos(a) * 0.255, ty + 0.08, tz + Math.sin(a) * 0.255], [Math.cos(a) * 0.255, ty + 0.58, tz + Math.sin(a) * 0.255], 0.03, '#5d6165');
  }
  for (const u of [-0.08, 0.08]) insulator(m, u, ty + 0.73, tz);
  // Its number, on a plate at eye height.
  bx(m, 'plain', -0.08, 1.45, 0.155, 0.08, 1.75, 0.17, '#eceae2');
  bx(m, 'plain', -0.08, 1.67, 0.17, 0.08, 1.71, 0.173, '#c0392b');
}

/** A utility pole at (x, z), its crossarms along `yaw`. Returns the insulators the wires run from. */
export function utilityPole(stamps, x, z, { height = 8.5, yaw = 0 } = {}) {
  stamps.mesh(`pole:${height}`, (m) => drawUtilityPole(m, height), x, z, { yaw });
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, y) => [x + c * u, y, z - s * u];
  return [at(-0.85, height - 0.45), at(0.85, height - 0.45), at(-0.6, height - 1.05), at(0.6, height - 1.05)];
}

// ———————————————————————————————————————————— the dojo

/** A makiwara: a tapered post of springy wood set in the ground, the straw pad bound to its face with rope. */
function drawMakiwara(m) {
  const wood = '#8a6840';
  // (Thick at the foot and thin at the top, so it gives under a punch: lofted up its height.)
  const sec = (y, d) => [[-0.05, y, -d / 2], [0.05, y, -d / 2], [0.05, y, d / 2], [-0.05, y, d / 2]];
  const bot = sec(0, 0.09), top = sec(1.3, 0.035);
  for (let k = 0; k < 4; k++) {
    const a = bot[k], b = bot[(k + 1) % 4], c = top[(k + 1) % 4], d = top[k];
    poly(m, 'wood', [a, b, c, d], [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][k], wood);
  }
  bevel(m, 'wood', -0.052, 1.3, -0.019, 0.052, 1.32, 0.019, 0.008, shade(wood, 0.9));
  // The chocks it is wedged with at the ground.
  for (const s of [-1, 1]) bevel(m, 'wood', -0.07, 0, s * 0.045, 0.07, 0.11, s * 0.13, 0.012, '#5c4630');
  // The pad: straw bundled on the face, two bands of rope round it and the post.
  const zf = (y) => 0.045 - (0.0275 * y) / 1.3;
  const z0 = zf(1.22);
  bevel(m, 'thatch', -0.065, 1.0, z0 - 0.002, 0.065, 1.24, z0 + 0.055, 0.015, '#c8b070');
  for (let i = 0; i < 6; i++) {
    const u = -0.05 + i * 0.02;
    m.beam('thatch', [u, 1.005, z0 + 0.057], [u + 0.003, 1.235, z0 + 0.057], 0.006, i % 2 ? '#a88f52' : '#d7c084');
  }
  for (const y of [1.06, 1.18]) {
    const zb = -(0.09 - (0.055 * y) / 1.3) / 2 - 0.006;
    tube(m, 'cloth', [[-0.072, y, zb], [0.072, y, zb], [0.072, y, z0 + 0.062], [-0.072, y, z0 + 0.062]], 0.007, 4, '#4a3a24', { closed: true });
  }
}

/** A makiwara at (x, z), its pad toward `yaw`. */
export function makiwara(stamps, x, z, { yaw = 0 } = {}) {
  stamps.mesh('makiwara', drawMakiwara, x, z, { yaw });
}

// ———————————————————————————————————————————— the quay

/** A glass float in its rope net, about (x, y, z): cords spiralling both ways from pole to pole, crossing in diamonds. */
function glassFloat(m, x, y, z, color, r = 0.13) {
  m.sphere('glass', x, y, z, r, r, r, color, { detail: 1 });
  const R = r + 0.003, rope = '#3a3228';
  for (const dir of [-1, 1]) for (let k = 0; k < 3; k++) {
    const pts = Array.from({ length: 11 }, (_, i) => {
      const t = 0.12 + (0.76 * i) / 10, lat = Math.PI * (t - 0.5), lon = (k / 3) * TAU + dir * t * Math.PI;
      return [x + Math.cos(lat) * Math.cos(lon) * R, y + Math.sin(lat) * R, z + Math.cos(lat) * Math.sin(lon) * R];
    });
    tube(m, 'cloth', pts, 0.0045, 3, rope);
  }
  // The cord gathered at the top, round a knot.
  lathe(m, 'cloth', x, z, [[0.035, y + R * 0.92], [0.025, y + R + 0.012], [0, y + R + 0.02]], 6, rope);
}

/** Glass floats hung in a row along a line from (x0, y, z) to (x1, y, z), each on its cord. */
function drawFloats(m, x0, x1, y, z, count, color) {
  const line = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [x0 + (x1 - x0) * t, y + 0.18 - Math.sin(Math.PI * t) * 0.05, z];
  });
  tube(m, 'cloth', line, 0.011, 5, '#3a3228');
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, x = x0 + (x1 - x0) * t, sag = Math.sin(Math.PI * t) * 0.18;
    // The glass a little different from float to float, as blown glass is.
    const k = 0.85 + 0.3 * ((i * 7919) % 11) / 11;
    glassFloat(m, x, y - sag, z, shade(color, k));
    tube(m, 'cloth', [[x, y - sag + 0.135, z], [x, y + 0.18 - Math.sin(Math.PI * t) * 0.05, z]], 0.006, 3, '#3a3228');
  }
}

/** The fishing floats Kenta's father painted, hung in a row from (x0..x1, y, z). */
export function floats(stamps, x0, x1, y, z, { count = 7, color = '#e8701a' } = {}) {
  stamps.mesh(`floats:${x0}:${x1}:${y}:${z}:${count}:${color}`, (m) => drawFloats(m, x0, x1, y, z, count, color), 0, 0);
}

/** A plastic fish crate: walls ribbed outside, hand holes in its ends, its rim pale; with ice and fish if `full`. */
function fishCrate(m, color, full) {
  const W = 0.285, D = 0.2, H = 0.3, t = 0.018, y0 = -0.15;
  bx(m, 'plain', -W + 0.005, y0, -D + 0.005, W - 0.005, y0 + 0.02, D - 0.005, shade(color, 0.8));
  for (const [x0, z0, x1, z1] of [[-W, -D, W, -D + t], [-W, D - t, W, D], [-W, -D + t, -W + t, D - t], [W - t, -D + t, W, D - t]]) {
    bx(m, 'plain', x0, y0, z0, x1, y0 + H - 0.03, z1, color);
  }
  // The rim, and the ribs down the outside.
  const e = 0.016, yr = y0 + H - 0.03;
  for (const [x0, z0, x1, z1] of [[-W - e, -D - e, W + e, -D + t], [-W - e, D - t, W + e, D + e], [-W - e, -D + t, -W + t, D - t], [W - t, -D + t, W + e, D - t]]) {
    bx(m, 'plain', x0, yr, z0, x1, y0 + H, z1, '#efd29c', { skip: [] });
  }
  for (const u of [-0.18, -0.06, 0.06, 0.18]) for (const s of [-1, 1]) bx(m, 'plain', u - 0.012, y0 + 0.02, s * D, u + 0.012, y0 + H - 0.03, s * (D + 0.01), shade(color, 0.9));
  // Hand holes in the ends.
  for (const s of [-1, 1]) bx(m, 'trim', s * W, y0 + H - 0.1, -0.07, s * (W + 0.006), y0 + H - 0.06, 0.07, '#1c1d22');
  if (!full) return;
  // Crushed ice heaped in it, and the catch laid on the ice.
  m.crown('glass', 0, y0 + H - 0.07, 0, W - t, 0.05, D - t, '#d9e6ea', { seed: 3, lump: 0.25, detail: 2 });
  for (let i = 0; i < 4; i++) {
    const zz = -0.12 + i * 0.08, xx = (i % 2 ? 0.03 : -0.03), y = y0 + H - 0.02;
    m.sphere('metal', xx, y, zz, 0.15, 0.028, 0.035, i % 2 ? '#8ea4ae' : '#6f8790', { detail: 1 });
    poly(m, 'metal', [[xx + 0.145, y, zz], [xx + 0.21, y + 0.03, zz], [xx + 0.21, y - 0.03, zz]], [0, 0, 1], '#5d7178');
    poly(m, 'metal', [[xx + 0.145, y, zz], [xx + 0.21, y - 0.03, zz], [xx + 0.21, y + 0.03, zz]], [0, 0, -1], '#5d7178');
    m.sphere('trim', xx - 0.12, y + 0.012, zz + 0.022, 0.01, 0.01, 0.006, '#101214', { detail: 0 });
  }
}

/** A stack of `count` fish crates, two side by side to a layer, the top ones full. */
function drawCrates(m, count, color) {
  for (let i = 0; i < count; i++) {
    const level = Math.floor(i / 2), side = i % 2, paint = i % 3 === 2 ? '#cd9d2b' : color;
    m.at((side - 0.5) * 0.62, 0.16 + level * 0.32, 0, () => fishCrate(m, paint, i + 2 >= count), side * 0.08);
  }
}

/** A stack of fish crates on the quay at (x, z). */
export function crates(stamps, x, z, { yaw = 0, count = 3, color = '#3a6aa8' } = {}) {
  stamps.mesh(`crates:${count}:${color}`, (m) => drawCrates(m, count, color), x, z, { yaw });
}

/** A mooring bitt of cast iron on its plate, a hawser's loop round its neck. */
function drawBollard(m) {
  const iron = '#29373d';
  bevel(m, 'metal', -0.27, 0, -0.27, 0.27, 0.04, 0.27, 0.015, '#232c30');
  lathe(m, 'metal', 0, 0, [[0.22, 0.04], [0.2, 0.07], [0.16, 0.1], [0.145, 0.3], [0.155, 0.4], [0.2, 0.45], [0.235, 0.49], [0.235, 0.53], [0.2, 0.565], [0.08, 0.58], [0, 0.585]], 18, iron, {
    colors: (i) => shade(iron, 0.85 + i * 0.03),
  });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + TAU / 8;
    m.sphere('metal', Math.cos(a) * 0.21, 0.04, Math.sin(a) * 0.21, 0.025, 0.018, 0.025, '#3c4448', { detail: 0 });
  }
  const loop = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return [Math.cos(a) * 0.2, 0.13 + 0.02 * Math.sin(a * 2), Math.sin(a) * 0.2]; });
  tube(m, 'cloth', loop, 0.045, 7, '#caa978', { closed: true });
}

/** A mooring bitt on the quay's edge at (x, z). */
export function bollard(stamps, x, z) {
  stamps.mesh('bollard', drawBollard, x, z);
}

/** A heap of fishing net, folded on itself, a line of cork floats over it, two glass floats in it and a coil beside. */
function drawNetPile(m, color) {
  const r = rng(4);
  m.crown('cloth', 0, 0.08, 0, 0.7, 0.18, 0.56, shade(color, 0.75), { seed: 2, lump: 0.3, detail: 2 });
  // The folds, each lying across the heap a different way.
  const folds = [];
  for (let i = 0; i < 11; i++) {
    const a = r() * TAU, d = 0.15 + r() * 0.35, yaw = r() * Math.PI, len = 0.3 + r() * 0.2;
    const fx = Math.cos(a) * d * 1.1, fz = Math.sin(a) * d * 0.85, fy = 0.16 + (0.5 - d) * 0.4;
    folds.push([fx, fy, fz]);
    m.push().translate(fx, fy, fz).rotateY(yaw);
    m.crown('cloth', 0, 0, 0, len, 0.08 + r() * 0.05, 0.12 + r() * 0.05, shade(color, 0.8 + r() * 0.4), { seed: 10 + i, lump: 0.3, detail: 1 });
    m.pop();
  }
  // The cork line over the top, a float every so often.
  const line = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, x = -0.75 + 1.5 * t, z = 0.25 * Math.sin(t * 5);
    return [x, 0.12 + 0.24 * Math.sin(Math.PI * t), z];
  });
  tube(m, 'cloth', line, 0.01, 4, '#d8c79a');
  for (let i = 1; i < line.length - 1; i += 1) {
    const [px, py, pz] = line[i];
    m.push().translate(px, py + 0.02, pz).rotateZ(Math.PI / 2);
    m.cylinder('wood', 0, -0.05, 0, 0.035, 0.035, 0.1, 8, i % 2 ? '#c96a2a' : '#e9dfc4');
    m.pop();
  }
  glassFloat(m, -0.35, 0.36, 0.22, '#e8701a', 0.12);
  glassFloat(m, 0.42, 0.32, -0.2, '#2a8ac8', 0.1);
  const coil = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU * 3, rr = 0.16 + 0.012 * Math.floor(i / 14);
    coil.push([1.05 + Math.cos(a) * rr, 0.025 + 0.02 * Math.floor(i / 14), 0.05 + Math.sin(a) * rr]);
  }
  tube(m, 'cloth', coil, 0.012, 4, '#d8c79a');
  tube(m, 'cloth', [[0.75, 0.12, 0.2], [0.9, 0.05, 0.25], [1.05, 0.06, 0.2]], 0.012, 4, '#d8c79a');
}

/** A pile of fishing net on the quay at (x, z). */
export function netPile(stamps, x, z, { color = '#3a6a4a', yaw = 0 } = {}) {
  stamps.mesh(`netPile:${color}`, (m) => drawNetPile(m, color), x, z, { yaw });
}

// ———————————————————————————————————————————— the potters' kilns

/**
 * A potter's kiln of the Tsuboya kind: a dome of clay-plastered brick on a footing of stone, a brick chimney bound
 * with iron, and at its front a brick porch, its arched firemouth glowing over a bed of embers.
 */
function drawKiln(m) {
  const clay = '#a4502f', brick = '#8b442e', fire = '#dea26b';
  lathe(m, 'stone', 0, 0, [[2.1, 0], [2.1, 0.22], [2.02, 0.28]], 28, '#8f8574');
  // The dome, up to where the chimney rises out of it.
  const dome = [];
  for (let i = 0; i <= 12; i++) {
    const t = (0.938 * i) / 12;
    dome.push([2.02 * Math.sqrt(1 - t * t), 0.28 + 2.32 * t]);
  }
  dome.push([0.55, dome[12][1]]);
  lathe(m, 'plaster', 0, 0, dome, 28, clay, { crease: 1, colors: (i) => shade(clay, 0.78 + 0.03 * Math.min(i, 12) - (i > 9 ? 0.12 : 0)) });
  // The chimney, its iron hoops, its rim; dark inside.
  const chim = (y) => 0.68 - (0.2 * (y - 2.4)) / 1.5;
  lathe(m, 'stone', 0, 0, [[0.68, 2.4], [0.48, 3.9], [0.55, 3.93], [0.55, 4.03], [0.42, 4.03], [0.42, 3.8]], 18, brick, { crease: 0.4 });
  for (const y of [2.85, 3.25, 3.65]) lathe(m, 'metal', 0, 0, [[chim(y) + 0.018, y], [chim(y + 0.07) + 0.018, y + 0.07]], 18, '#3a2e28');
  m.disc('trim', 0, 3.81, 0, 0.42, 18, '#140e0b');
  // The porch, its front face round the arched firemouth.
  // (Standing out from the dome far enough that the dome is nowhere in the firemouth.)
  const W = 0.95, H = 1.62, zb = 1.6, zf = 2.45, R = 0.55, yc = 0.8;
  bx(m, 'stone', -W, 0, zb, W, H, zf, brick, { skip: ['bottom', 'front', 'back'] });
  const arc = Array.from({ length: 13 }, (_, i) => { const a = Math.PI - (i / 12) * Math.PI; return [Math.cos(a) * R, yc + Math.sin(a) * R]; });
  const F = ([u, v]) => [u, v, zf];
  poly(m, 'stone', [F([-W, 0]), F([-R, 0]), F([-R, yc]), F([-W, yc])], [0, 0, 1], brick);
  poly(m, 'stone', [F([R, 0]), F([W, 0]), F([W, yc]), F([R, yc])], [0, 0, 1], brick);
  for (let i = 0; i < 12; i++) {
    const corner = i < 6 ? [-W, H] : [W, H];
    poly(m, 'stone', [F(corner), F(arc[i]), F(arc[i + 1])], [0, 0, 1], brick);
  }
  poly(m, 'stone', [F([-W, yc]), F([-R, yc]), F([-W, H])], [0, 0, 1], brick);
  poly(m, 'stone', [F([W, yc]), F([W, H]), F([R, yc])], [0, 0, 1], brick);
  poly(m, 'stone', [F([0, yc + R]), F([-W, H]), F([W, H])], [0, 0, 1], brick);
  // The firemouth's sides and arch, sooted, and its back dark.
  const soot = '#3a2620', zi = zf - 0.4;
  for (const s of [-1, 1]) poly(m, 'stone', [[s * R, 0, zi], [s * R, 0, zf], [s * R, yc, zf], [s * R, yc, zi]], [-s, 0, 0], soot);
  for (let i = 0; i < 12; i++) {
    const [u0, v0] = arc[i], [u1, v1] = arc[i + 1];
    const mid = [-(u0 + u1) / 2, yc - (v0 + v1) / 2, 0];
    poly(m, 'stone', [[u0, v0, zi], [u0, v0, zf], [u1, v1, zf], [u1, v1, zi]], mid, soot);
  }
  poly(m, 'trim', [[-R, 0, zi], [R, 0, zi], [R, yc, zi], [-R, yc, zi]], [0, 0, 1], '#120b08');
  poly(m, 'trim', arc.map(([u, v]) => [u, v, zi]), [0, 0, 1], '#120b08');
  // The embers, and the wood burning on them.
  m.crown('glow', 0, 0.02, zi + 0.18, R * 0.85, 0.1, 0.15, '#ff8a2a', { seed: 4, lump: 0.35, detail: 1 });
  for (const [a, b] of [[[-0.4, 0.1, zi + 0.1], [0.35, 0.16, zi + 0.35]], [[0.42, 0.1, zi + 0.12], [-0.3, 0.17, zi + 0.36]]]) tube(m, 'bark', [a, b], 0.055, 6, '#2b1a12');
  // The firebrick arch over it, a ring of voussoirs standing proud.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI - ((i + 0.5) / 9) * Math.PI;
    m.push().translate(Math.cos(a) * (R + 0.1), yc + Math.sin(a) * (R + 0.1), zf).rotateZ(a - Math.PI / 2);
    bevel(m, 'stone', -0.085, -0.1, 0, 0.085, 0.1, 0.07, 0.015, i % 2 ? fire : shade(fire, 0.9));
    m.pop();
  }
  for (const s of [-1, 1]) bevel(m, 'stone', s * (R + 0.01), 0, zf, s * (R + 0.2), yc, zf + 0.07, 0.015, shade(fire, 0.85));
  // A clay pot or two set out to dry by the door.
  for (const [x, z, k] of [[-1.3, 2.3, 1], [1.35, 2.25, 0.8]]) {
    lathe(m, 'tile', x, z, [[0.1, 0], [0.16, 0.08], [0.19, 0.2], [0.15, 0.33], [0.09, 0.38], [0.1, 0.42], [0.08, 0.42]].map(([r, y]) => [r * k, y * k]), 14, '#b9764f');
  }
}

/** A kiln at (x, z), its firemouth toward +z. */
export function kiln(stamps, x, z) {
  stamps.mesh('kiln', drawKiln, x, z);
}

// ———————————————————————————————————————————— the street

/** A hibiscus in a glazed pot: the pot, its soil, the bush in leaf and its flowers open. */
function drawHibiscus(m, seed) {
  const glaze = seed % 2 ? '#1b6971' : '#b1502e', flower = seed % 3 ? '#f94a35' : '#ffa128';
  const pot = [[0.2, 0], [0.23, 0.025], [0.3, 0.3], [0.34, 0.41], [0.37, 0.43], [0.375, 0.47], [0.35, 0.49], [0.325, 0.475], [0.315, 0.45]];
  lathe(m, 'tile', 0, 0, pot, 18, glaze, { colors: (i) => (i < 2 ? '#6e5a48' : i < 4 ? shade(glaze, 0.85) : shade(glaze, 1.15)) });
  m.disc('plain', 0, 0.45, 0, 0.318, 18, '#3c3222');
  const r = rng(seed + 1), greens = ['#356143', '#4c7a45', '#2c5236'];
  // The shrub: clumps of leaf round a dark heart, higher in the middle.
  m.crown('leafA', 0, 0.8, 0, 0.3, 0.26, 0.3, shade(greens[2], 0.7), { seed, lump: 0.3, detail: 2 });
  const clumps = [[0, 1.0, 0, 0.22]];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + seed, d = 0.22 + r() * 0.06;
    clumps.push([Math.cos(a) * d, 0.78 + r() * 0.12, Math.sin(a) * d, 0.17 + r() * 0.05]);
  }
  clumps.forEach(([cx, cy, cz, cr], i) => m.crown('leafA', cx, cy, cz, cr, cr * 0.85, cr, greens[i % 3], { seed: seed * 7 + i, lump: 0.28, detail: 2 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + seed;
    tube(m, 'bark', [[Math.cos(a) * 0.04, 0.45, Math.sin(a) * 0.04], [Math.cos(a) * 0.14, 0.66, Math.sin(a) * 0.14]], 0.012, 4, '#5a4632');
  }
  // A point on a clump's surface, and the way out from it.
  const onClump = (up = -0.4) => {
    const [cx, cy, cz, cr] = clumps[Math.floor(r() * clumps.length)];
    const a = r() * TAU, y = up + r() * (0.95 - up), s = Math.sqrt(1 - y * y), d = [Math.cos(a) * s, y, Math.sin(a) * s];
    if (Math.hypot(cx + d[0] * cr, cz + d[2] * cr) < Math.hypot(cx, cz) - 0.02) d[0] = -d[0], d[2] = -d[2];
    return [[cx + d[0] * cr * 0.85, cy + d[1] * cr * 0.85, cz + d[2] * cr * 0.85], d];
  };
  // Leaves standing out of the clumps: broad, pointed, toothed a little, drooping at the tip.
  for (let i = 0; i < 90; i++) {
    const [base, d] = onClump(), side = norm(cross(d, [0, 1, 0])), L = 0.09 + r() * 0.05, w = 0.035 + r() * 0.012;
    const tip = along(along(base, d, L), [0, -1, 0], 0.025), mid = along(base, d, L * 0.45);
    poly(m, 'cloth', [base, along(mid, side, w), along(along(base, d, L * 0.8), side, w * 0.45), tip, along(along(base, d, L * 0.8), side, -w * 0.45), along(mid, side, -w)], d, shade(greens[i % 3], 0.9 + r() * 0.25));
  }
  // The flowers: five broad petals cupped round a dark eye, the long stamen out of it.
  for (let i = 0; i < 7; i++) {
    const [c0, d] = onClump(0.1), c = along(c0, d, 0.06), u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(d, u);
    const P = (a, rr, lift) => along(along(along(c, u, Math.cos(a) * rr), v, Math.sin(a) * rr), d, lift);
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * TAU + i, a1 = ((k + 0.5) / 5) * TAU + i, a2 = ((k + 1) / 5) * TAU + i;
      poly(m, 'cloth', [P(a0, 0.02, 0.005), P(a0 + 0.15, 0.08, 0.035), P(a1, 0.115, 0.05), P(a2 - 0.15, 0.08, 0.035), P(a2, 0.02, 0.005)], d, k % 2 ? flower : shade(flower, 0.9));
      poly(m, 'cloth', [c, P(a0, 0.02, 0.005), P(a2, 0.02, 0.005)], d, shade(flower, 0.45));
    }
    m.beam('plain', c, along(c, d, 0.1), 0.008, '#fff1c4');
    m.sphere('plain', ...along(c, d, 0.105), 0.016, 0.016, 0.016, '#ffd467', { detail: 0 });
  }
}

/** A hibiscus in its pot at (x, z). */
export function hibiscus(stamps, x, z, seed) {
  stamps.mesh(`hibiscus:${seed % 6}`, (m) => drawHibiscus(m, seed % 6), x, z, { yaw: seed * 1.7 });
}

/** A heap of produce in a shallow bamboo basket at (x, y, z). */
function basket(m, x, y, z, kind, seed) {
  lathe(m, 'thatch', x, z, [[0.13, y], [0.2, y + 0.04], [0.25, y + 0.09], [0.26, y + 0.1], [0.24, y + 0.1], [0.19, y + 0.06], [0.12, y + 0.03]], 16, '#c9a86a', {
    colors: (i) => (i % 2 ? '#c9a86a' : '#a8884c'),
  });
  const r = rng(seed);
  const items = kind === 'goya' ? 5 : 9;
  for (let i = 0; i < items; i++) {
    const a = r() * TAU, rr = i === 0 ? 0 : 0.07 + r() * 0.09, h = y + 0.08 + (i === 0 ? 0.08 : 0.02 + (0.16 - rr) * 0.4);
    const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
    if (kind === 'goya') {
      m.push().translate(px, h, pz).rotateY(a).rotateZ(0.15);
      m.crown('plain', 0, 0, 0, 0.14, 0.04, 0.04, i % 2 ? '#5f8f35' : '#4f7d2c', { seed: seed + i, lump: 0.25, detail: 1 });
      m.pop();
    } else if (kind === 'imo') {
      m.push().translate(px, h, pz).rotateY(a);
      m.sphere('plain', 0, 0, 0, 0.08, 0.045, 0.05, i % 2 ? '#6a3a6e' : '#7b4778', { detail: 1 });
      m.pop();
    } else {
      m.sphere('plain', px, h, pz, 0.055, 0.052, 0.055, i % 3 ? '#e7902a' : '#d8a23a', { detail: 1 });
      m.sphere('plain', px, h + 0.05, pz, 0.008, 0.006, 0.008, '#4d6a2a', { detail: 0 });
    }
  }
}

/**
 * A market stall: a counter of boards with its painted valance and price cards, baskets of fruit and vegetables on
 * it, four posts and a striped awning with a scalloped edge, and arms out at the front for its lanterns.
 */
function drawStall(m, cloth) {
  const wood = '#71513f', post = '#573426';
  bx(m, 'wood', -1.5, 0, -0.675, 1.5, 0.92, 0.66, wood);
  for (let j = -8; j <= 8; j++) bx(m, 'wood', j * 0.172 - 0.08, 0.02, 0.665, j * 0.172 + 0.08, 0.84, 0.7, j % 3 ? '#a87149' : '#c08a5f');
  bx(m, 'cloth', -1.505, 0.58, 0.7, 1.505, 0.9, 0.74, cloth);
  for (let j = -1; j <= 1; j++) {
    bx(m, 'plain', j * 0.92 - 0.265, 0.63, 0.74, j * 0.92 + 0.265, 0.85, 0.765, '#f6dfa6');
    for (let k = -1; k <= 1; k++) bx(m, 'plain', j * 0.92 + k * 0.113 - 0.024, 0.685, 0.765, j * 0.92 + k * 0.113 + 0.024, 0.795, 0.775, cloth);
  }
  bevel(m, 'wood', -1.6, 0.92, -0.74, 1.6, 1.0, 0.74, 0.02, '#ddbc8e');
  // The produce.
  basket(m, -0.95, 1.0, 0.15, 'fruit', 3);
  basket(m, -0.32, 1.0, -0.2, 'goya', 5);
  basket(m, 0.32, 1.0, 0.18, 'imo', 7);
  basket(m, 0.95, 1.0, -0.15, 'fruit', 9);
  // The posts, the beams along the top and the arms for the lanterns.
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) bevel(m, 'timber', s * 1.41 - 0.05, 0, e * 0.59 - 0.05, s * 1.41 + 0.05, e > 0 ? 2.46 : 2.6, e * 0.59 + 0.05, 0.012, post);
    m.beam('timber', [s * 1.41, 2.4, -0.7], [s * 1.41, 2.4, 0.95], 0.06, post);
    m.beam('timber', [s * 1.42, 2.3, 0.6], [s * 1.69, 2.34, 1.28], 0.03, '#4c3728');
  }
  m.beam('timber', [-1.55, 2.6, -0.6], [1.55, 2.6, -0.6], 0.07, post);
  m.beam('timber', [-1.55, 2.33, 0.95], [1.55, 2.33, 0.95], 0.06, post);
  // The awning: striped cloth sagging a little between the rafters, down to the front, its edge scalloped.
  const nx = 18, nz = 6, y = (x, z) => 2.72 - (z + 0.7) * 0.18 - 0.03 * Math.sin((Math.PI * (x + 1.6)) / 0.4) ** 2;
  const X = (i) => -1.6 + (3.2 * i) / nx, Z = (k) => -0.75 + (1.75 * k) / nz;
  for (let i = 0; i < nx; i++) {
    const col = Math.floor(i / 2) % 2 ? cloth : '#f0d7aa';
    for (let k = 0; k < nz; k++) {
      const p = (a, b) => [X(a), y(X(a), Z(b)), Z(b)];
      poly(m, 'cloth', [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)], [0, 1, 0], col);
    }
    // The valance hanging from the front edge, a scallop at the foot of each stripe.
    const ze = Z(nz), ya = y(X(i), ze), yb = y(X(i + 1), ze);
    const foot = (x) => [x, Math.min(ya, yb) - 0.27, ze];
    const mid = (X(i) + X(i + 1)) / 2;
    poly(m, 'cloth', [[X(i), ya, ze], foot(X(i)), foot(X(i + 1)), [X(i + 1), yb, ze]], [0, 0, 1], col);
    const arcPts = Array.from({ length: 6 }, (_, k) => { const a = Math.PI - (k / 5) * Math.PI; return [mid + Math.cos(a) * (X(i + 1) - X(i)) / 2, foot(0)[1] - Math.sin(a) * 0.06, ze]; });
    poly(m, 'cloth', arcPts, [0, 0, 1], col);
  }
}

/** A market stall at (x, z), its counter toward +z, its awning `cloth`. Hang its lanterns with `stallLanterns`. */
export function stall(stamps, x, z, { cloth = '#954336' } = {}) {
  stamps.mesh(`stall:${cloth}`, (m) => drawStall(m, cloth), x, z);
}

/**
 * A line of festival pennants between two poles 7 m apart (at x = ±3.5), each pennant swallow-tailed and stirring
 * a little on the line, in turn red, cream and blue.
 */
function drawBunting(m) {
  for (const s of [-1, 1]) {
    lathe(m, 'timber', s * 3.5, 0, [[0.075, 0], [0.065, 3.95], [0.04, 4.0], [0, 4.02]], 10, '#452f25');
    lathe(m, 'stone', s * 3.5, 0, [[0.2, 0], [0.2, 0.12], [0.13, 0.18], [0.07, 0.18]], 12, '#77716b');
  }
  const y = (x) => 3.78 - 0.17 * (1 - (x / 3.5) ** 2);
  tube(m, 'cloth', Array.from({ length: 15 }, (_, i) => { const x = -3.5 + i * 0.5; return [x, y(x), 0]; }), 0.01, 4, '#3d2c26');
  const colors = ['#dc552a', '#fff0bf', '#266577'];
  for (let n = -5; n <= 5; n++) {
    const x0 = n * 0.62 - 0.22, x1 = n * 0.62 + 0.22, lean = 0.05 * Math.sin(n * 1.7);
    const top0 = [x0, y(x0) - 0.01, 0], top1 = [x1, y(x1) - 0.01, 0];
    const tail = (u, d) => [n * 0.62 + u, y(n * 0.62) - d, lean];
    poly(m, 'cloth', [top0, tail(-0.22, 0.44), tail(0, 0.33), tail(0.22, 0.44), top1], [0, 0, 1], colors[(n + 6) % 3]);
  }
}

/** A line of pennants across the street at (x, z). */
export function bunting(stamps, x, z) {
  stamps.mesh('bunting', drawBunting, x, z);
}

// ———————————————————————————————————————————— walls, shisa, the bridge's railing

/** A shisa, the lion-dog of Okinawa, sitting on its plinth facing +z; his mouth `open` to ward off, hers shut to keep in. */
function drawShisa(m, open, clay) {
  const dark = shade(clay, 0.7), pale = '#f0e8d8';
  bevel(m, 'stone', -0.28, 0, -0.38, 0.28, 0.08, 0.32, 0.02, '#8d8473');
  // Haunches and body, sat upright, the chest out.
  m.sphere('tile', 0, 0.3, -0.12, 0.25, 0.24, 0.27, clay, { detail: 2 });
  for (const s of [-1, 1]) {
    m.sphere('tile', s * 0.17, 0.2, -0.14, 0.11, 0.13, 0.17, clay, { detail: 1 });
    m.sphere('tile', s * 0.17, 0.11, 0.07, 0.07, 0.04, 0.1, clay, { detail: 1 });
    tube(m, 'tile', [[s * 0.13, 0.45, 0.06], [s * 0.15, 0.25, 0.14], [s * 0.15, 0.1, 0.17]], 0.055, 8, clay);
    m.sphere('tile', s * 0.15, 0.1, 0.21, 0.07, 0.05, 0.08, clay, { detail: 1 });
    for (const t of [-0.03, 0, 0.03]) m.sphere('tile', s * 0.15 + t, 0.08, 0.28, 0.018, 0.018, 0.018, dark, { detail: 0 });
  }
  m.sphere('tile', 0, 0.52, 0.0, 0.2, 0.2, 0.2, clay, { detail: 2 });
  // The head: broad, the brows heavy, the eyes round and staring, the nose flat and wide.
  const hy = 0.82, hz = 0.1;
  m.sphere('tile', 0, hy, hz, 0.24, 0.21, 0.21, clay, { detail: 2 });
  for (const s of [-1, 1]) {
    m.sphere('tile', s * 0.09, hy + 0.08, hz + 0.16, 0.08, 0.045, 0.06, dark, { detail: 1 });
    m.sphere('plain', s * 0.085, hy + 0.035, hz + 0.18, 0.05, 0.05, 0.035, pale, { detail: 1 });
    m.sphere('trim', s * 0.085, hy + 0.035, hz + 0.21, 0.022, 0.022, 0.012, '#141210', { detail: 0 });
    m.sphere('tile', s * 0.19, hy + 0.12, hz - 0.02, 0.06, 0.07, 0.04, dark, { detail: 1 });
  }
  m.sphere('tile', 0, hy - 0.04, hz + 0.21, 0.09, 0.06, 0.06, dark, { detail: 1 });
  if (open) {
    bevel(m, 'tile', -0.12, hy - 0.2, hz + 0.08, 0.12, hy - 0.08, hz + 0.21, 0.02, '#5a1a10');
    for (const s of [-1, 1]) for (const y of [hy - 0.095, hy - 0.185]) m.sphere('plain', s * 0.085, y, hz + 0.2, 0.018, 0.03, 0.018, pale, { detail: 0 });
    m.sphere('tile', 0, hy - 0.22, hz + 0.13, 0.13, 0.05, 0.1, clay, { detail: 1 });
  } else {
    bevel(m, 'tile', -0.13, hy - 0.15, hz + 0.12, 0.13, hy - 0.1, hz + 0.215, 0.02, dark);
  }
  // The mane, curl on curl round the face, and the tail curled up the back like a flame.
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (-0.1 + (1.2 * i) / 12);
    m.sphere('tile', Math.cos(a) * 0.25, hy + Math.sin(a) * 0.2 - 0.04, hz - 0.06, 0.07, 0.07, 0.06, i % 2 ? dark : shade(clay, 0.85), { detail: 1 });
  }
  for (let i = 0; i < 5; i++) m.sphere('tile', -0.08 + i * 0.04, hy - 0.26 + (i % 2) * 0.01, hz + 0.08, 0.04, 0.05, 0.04, dark, { detail: 0 });
  const tail = Array.from({ length: 10 }, (_, i) => { const t = i / 9; return [Math.sin(t * 5) * 0.08, 0.2 + t * 0.5, -0.36 - Math.sin(t * Math.PI) * 0.1]; });
  tube(m, 'tile', tail, 0.045, 7, dark);
  for (const t of [0.4, 0.7, 1]) m.sphere('tile', ...tail[Math.round(t * 9)], 0.06, 0.07, 0.05, dark, { detail: 1 });
}

/** A shisa sat at (x, y, z), facing `yaw`. */
export function shisa(stamps, x, y, z, { yaw = 0, open = true, size = 0.7, color = '#b8643a' } = {}) {
  stamps.mesh(`shisa:${open}:${color}`, (m) => drawShisa(m, open, color), x, z, { y, yaw, scale: size });
}

/** A wall of coral limestone (ishigaki) along x from 0 to `len`: dressed blocks laid dry in courses, capped. */
function drawCoralWall(m, len, height, seed) {
  const r = rng(seed), courses = Math.round(height / 0.38);
  // The hearting behind the faces, dark where the joints show it.
  bx(m, 'rubble', 0.02, 0, -0.2, len - 0.02, courses * 0.38, 0.2, '#6f6656');
  for (let row = 0; row < courses; row++) {
    let d = (row % 2) * 0.35;
    if (d > 0) {
      const col = shade('#d7ccb0', 0.85 + r() * 0.2);
      bevel(m, 'rubble', 0, row * 0.38, -0.29, d - 0.02, row * 0.38 + 0.36, 0.29, 0.04, col);
    }
    while (d < len - 0.05) {
      const w = Math.min(0.55 + r() * 0.6, len - d), h = 0.34 + r() * 0.035;
      const k = 0.82 + r() * 0.28, col = shade(r() < 0.15 ? '#c2b89a' : '#d7ccb0', k);
      const out0 = 0.27 + r() * 0.035, out1 = 0.27 + r() * 0.035;
      bevel(m, 'rubble', d, row * 0.38, -out0, d + w - 0.03, row * 0.38 + h, out1, 0.035 + r() * 0.02, col);
      d += w;
    }
  }
  // The coping: rounded capstones along the top.
  let d = 0;
  while (d < len - 0.02) {
    const w = Math.min(0.7 + r() * 0.4, len - d), y = courses * 0.38;
    bevel(m, 'rubble', d, y - 0.02, -0.33, d + w - 0.02, y + 0.15, 0.33, 0.06, shade('#c8bca0', 0.9 + r() * 0.15));
    d += w;
  }
}

/** A gatepost of coral stone, 0.8 m square and 1.8 m high, three dressed blocks and a capstone. */
function drawGatepost(m) {
  for (const [y0, y1, k] of [[0, 0.62, 0.9], [0.62, 1.2, 1], [1.2, 1.72, 0.95]]) bevel(m, 'rubble', -0.39, y0, -0.39, 0.39, y1 - 0.01, 0.39, 0.04, shade('#d2c6a8', k));
  bevel(m, 'rubble', -0.42, 1.71, -0.42, 0.42, 1.8, 0.42, 0.03, '#c8bca0');
}

/** A coral-stone gatepost at (x, z). */
export function gatepost(stamps, x, z) {
  stamps.mesh('gatepost', drawGatepost, x, z);
}

/** A coral-stone wall from (x0, z0) to (x1, z1). */
export function coralWall(stamps, x0, z0, x1, z1, { height = 1.5, seed = 3 } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0) / len, (x1 - x0) / len);
  stamps.mesh(`coralWall:${len}:${height}:${seed}`, (m) => drawCoralWall(m, len, height, seed), x0, z0, { yaw });
}

/**
 * A bridge's railing along z from `start` to `end` on each side of x at `width`: vermilion posts every two meters,
 * bronze onion-domed finials (giboshi) on them, a round handrail and a flat rail below; the end posts capped black
 * for a lantern. Returns where those lanterns hang.
 */
function drawRail(m, x, start, end, width) {
  const red = '#a6351d', bronze = '#6f6a48';
  for (const side of [-1, 1]) {
    const X = x + width * side;
    for (let z = start; z <= end + 1e-9; z += 2) {
      bevel(m, 'plain', X - 0.085, -0.06, z - 0.085, X + 0.085, 1.04, z + 0.085, 0.015, red);
      if (z === start || z === end) {
        bevel(m, 'trim', X - 0.11, 1.04, z - 0.11, X + 0.11, 1.12, z + 0.11, 0.02, '#332726');
      } else {
        lathe(m, 'metal', X, z, [[0.095, 1.04], [0.095, 1.12], [0.075, 1.14], [0.07, 1.16], [0.1, 1.22], [0.105, 1.27], [0.08, 1.33], [0.035, 1.38], [0.02, 1.42], [0.028, 1.45], [0, 1.47]], 14, bronze, {
          colors: (i) => shade(bronze, 0.8 + 0.04 * i),
        });
      }
    }
    tube(m, 'plain', [[X, 0.9, start], [X, 0.9, end]], 0.045, 10, '#b44127');
    bx(m, 'plain', X - 0.04, 0.3, start, X + 0.04, 0.38, end, '#b44127');
  }
}

/** A bridge's railings; lanterns on the end posts. */
export function rail(stamps, x, start, end, width) {
  stamps.mesh(`rail:${x}:${start}:${end}:${width}`, (m) => drawRail(m, x, start, end, width), 0, 0);
  for (const side of [-1, 1]) for (const z of [start, end]) paperLantern(stamps, x + width * side, 1.47, z, { size: 0.92, color: '#ffad52' });
}
