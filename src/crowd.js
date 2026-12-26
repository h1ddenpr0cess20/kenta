/**
 * The crowd at the Budokan. Each of them is one of a few people made with the engine's own human (people/human.js)
 * and seated, baked ahead of time by tools/bake-crowd.mjs (src/crowd.data.js): their surfaces simplified edge by
 * edge to a few thousand triangles, every corner kept with its own UV, so they wear the human's own painted skin,
 * hair and cloth. The textures are taken from two plain humans made here (a man and a woman, dressed in white), drawn
 * through cheaper materials than the human's own.
 *
 * They are drawn as instanced copies, a draw for each material of each baked person in each bank of the stands (so a
 * bank out of the picture is not drawn at all), and each copy has its own skin, hair and clothes (a tint over the
 * white), its own size, and turns a little its own way.
 */
import { createHuman } from 'madness-engine/people/human';
import { rgb } from 'madness-engine/mesher';
import { CROWD } from './crowd.data.js';

/** The parts a person is baked in, each tinted on its own. */
export const SLOTS = Object.freeze(['skin', 'hair', 'top', 'bottom', 'shoes']);
/** How many triangles each part is brought down to (tools/bake-crowd.mjs): about two and a half thousand a person, a few hundred more where a shirt's collar and buttons will not come down further. */
export const TARGET = Object.freeze({ skin: 750, hair: 300, top: 350, bottom: 300, shoes: 100 });

const TOPS = new Set(['tshirt', 'dressShirt', 'sweater', 'hoodie', 'tank', 'jacket', 'jacketZipped', 'denimJacket', 'denimJacketButtoned', 'blazer', 'blazerButtoned', 'giTop', 'bra', 'tie']);
const SHOES = new Set(['sneakers', 'dressShoes', 'boots', 'socks']);

/** Which part a mesh of the human (by its name, `human <what>`) is baked into: null for what isn't kept. */
export function slotOf(name) {
  const what = name.replace(/^human /, '');
  if (what === 'body') return 'skin';
  if (['hair', 'brows', 'beard'].includes(what)) return 'hair';
  if (what === 'sunglasses') return null;
  if (TOPS.has(what)) return 'top';
  if (SHOES.has(what)) return 'shoes';
  return 'bottom';
}

const face = (o = {}) => ({ eyeShape: 'monolid', ...o });
/**
 * Who is baked: Naha in 1989, come to see the karate. `look` is the seated clip's time, which turns the head as it
 * runs; `palette` names the colors each part is drawn from, where they are not the usual (jeans are blue already).
 */
export const FIGURES = Object.freeze([
  { name: 'salaryman', sex: 'male', outfit: ['briefs', 'dressShirt', 'trousers', 'dressBelt', 'dressShoes'], hair: 'sidePart', features: face({ face: 'oval' }), look: 4.2, palette: { shoes: 'leather' } },
  { name: 'student', sex: 'male', outfit: ['briefs', 'tshirt', 'jeans', 'sneakers'], hair: 'crew', features: face({ face: 'square', build: 'slim' }), look: 12.7, palette: { bottom: 'denim' } },
  { name: 'uncle', sex: 'male', outfit: ['briefs', 'tank', 'trousers', 'sneakers'], hair: 'balding', features: face({ face: 'round', weight: 0.4, age: 0.6 }), look: 0.5 },
  { name: 'mother', sex: 'female', outfit: ['briefs', 'bra', 'sweater', 'trousers', 'dressShoes'], hair: 'bob', features: face({ face: 'oval' }), look: 12.7, palette: { shoes: 'leather' } },
  { name: 'girl', sex: 'female', outfit: ['briefs', 'bra', 'tshirt', 'jeans', 'sneakers'], hair: 'ponytail', features: face({ face: 'heart', build: 'slim' }), look: 4.2, palette: { bottom: 'denim' } },
]);

/** The skin the plain humans are painted in: each person's own is a tint over it. */
const BASE_SKIN = '#ecc8a6';
/** What they are colored, by palette: Okinawan skin (as tints over `BASE_SKIN`) and hair, and what was worn to the Budokan. */
const PALETTES = {
  skin: [[1, 1, 1], [0.96, 0.92, 0.88], [0.92, 0.86, 0.8], [0.88, 0.8, 0.72], [1.02, 1, 0.97], [0.84, 0.75, 0.66], [0.94, 0.88, 0.82]],
  hair: ['#141210', '#141210', '#1e1612', '#2a1a10', '#141210', '#3a3632', '#8a8682'],
  top: ['#f2f0ea', '#e8e0d0', '#c83a3a', '#2e4a7a', '#3a5a9a', '#2a2a2a', '#d8a030', '#4a8a5a', '#8a5aa8', '#e87a3a', '#f4f4f4', '#5a6a7a', '#a8c8e0', '#f0d8d0'],
  bottom: ['#1e2438', '#2a2a2e', '#3a3a40', '#4a5a7a', '#5a6a8a', '#8a7a5a', '#6a6a6a', '#2e3a5a'],
  // (Over denim that is blue already: its own, faded, darker, black.)
  denim: ['#ffffff', '#e8eef8', '#b8c0d0', '#8a90a0', '#3a3a40'],
  shoes: ['#f0f0ee', '#1a1816', '#4a3020', '#e8e4dc', '#2a2a30'],
  leather: ['#1a1410', '#2a1a10', '#141414', '#4a3020'],
};
const TINTS = Object.fromEntries(Object.entries(PALETTES).map(([k, list]) => [k, list.map((c) => (typeof c === 'string' ? rgb(c) : c))]));

/** The plain humans' looks: everything worn in white, so a tint is the color it is drawn. */
const WHITE = Object.fromEntries(['hair', 'shirt', 'denim', 'shoe', 'sole', 'socks', 'jacket', 'rib', 'wool', 'poplin', 'tie', 'tank', 'knit', 'hoodie', 'gi', 'canvas', 'dress', 'belt', 'beltLeather', 'dressShoe', 'boot'].map((k) => [k, '#ffffff']));

const made = new Map();
/** For `GFX`, made once: each baked person's parts as geometries, and the materials by name, a set for each figure. */
function kitFor(GFX) {
  if (made.has(GFX)) return made.get(GFX);
  // The materials: those of a plain man and a plain woman, their textures drawn through standard materials.
  const materials = {};
  for (const sex of ['male', 'female']) {
    const human = createHuman(GFX, { sex, detail: 0.3, outfit: ['briefs'], hair: null, brows: null, ...(sex === 'male' ? { beard: null } : {}), glasses: null, look: WHITE, features: face({ skin: BASE_SKIN }) });
    const set = {};
    for (const m of Object.values(human.materials)) {
      if (!m?.name || set[m.name]) continue;
      set[m.name] = new GFX.MeshStandardMaterial({
        name: `crowd ${m.name.replace(/^human /, '')}`, vertexColors: true, color: m.color?.clone?.() ?? new GFX.Color('#ffffff'), map: m.map ?? null,
        roughness: m.roughness ?? 0.8, metalness: m.metalness ?? 0, alphaTest: m.alphaTest ?? 0, side: m.side ?? GFX.FrontSide,
      });
    }
    human.group.traverse((o) => o.geometry?.dispose?.());
    materials[sex] = set;
  }
  const plain = new GFX.MeshStandardMaterial({ name: 'crowd plain', vertexColors: true, roughness: 0.85 });

  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const people = CROWD.map((b) => Object.entries(b.slots).map(([slot, d]) => {
    const p = new Int16Array(bytes(d.p)), n = new Int8Array(bytes(d.n)), u = new Int16Array(bytes(d.u)), s = new Uint8Array(bytes(d.s)), i = new Uint16Array(bytes(d.i));
    const count = s.length, position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), color = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) {
      const nx = n[v * 3], ny = n[v * 3 + 1], nz = n[v * 3 + 2], l = Math.hypot(nx, ny, nz) || 1;
      for (let a = 0; a < 3; a++) position[v * 3 + a] = p[v * 3 + a] / 1000;
      normal[v * 3] = nx / l; normal[v * 3 + 1] = ny / l; normal[v * 3 + 2] = nz / l;
      uv[v * 2] = u[v * 2] * d.us; uv[v * 2 + 1] = u[v * 2 + 1] * d.us;
      color[v * 3] = color[v * 3 + 1] = color[v * 3 + 2] = s[v] / 255;
    }
    const g = new GFX.BufferGeometry();
    g.setAttribute('position', new GFX.BufferAttribute(position, 3));
    g.setAttribute('normal', new GFX.BufferAttribute(normal, 3));
    g.setAttribute('uv', new GFX.BufferAttribute(uv, 2));
    g.setAttribute('color', new GFX.BufferAttribute(color, 3));
    g.setIndex(new GFX.BufferAttribute(Uint32Array.from(i), 1));
    d.groups.forEach(([, start, n2], k) => g.addGroup(start, n2, k));
    g.computeBoundingSphere();
    return { slot, geometry: g, materials: d.groups.map(([name]) => materials[b.sex][name] ?? plain) };
  }));
  const kit = { people };
  made.set(GFX, kit);
  return kit;
}

/**
 * The crowd, sat on `seats`: each { x, y, z, yaw, bank }, the point their weight is on (the front of a bench, a
 * step of the stands), the way they face, and which bank of seats they are in (each bank is drawn on its own, and
 * left out when it is out of the picture). `seed` picks who sits where and what they wear, the same every time.
 */
export function createCrowd(GFX, seats, { seed = 1 } = {}) {
  const group = new GFX.Group();
  group.name = 'crowd';
  if (!CROWD.length) return group;
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (list) => list[Math.floor(r() * list.length)];
  const { people } = kitFor(GFX);
  const banks = new Map();
  const meshesOf = (bank, b) => {
    if (!banks.has(bank)) banks.set(bank, new Map());
    const of = banks.get(bank);
    if (!of.has(b)) {
      of.set(b, people[b].map(({ slot, geometry, materials }) => {
        const m = new GFX.InstancedMesh(geometry, materials, 16);
        m.name = `crowd ${bank} ${CROWD[b].figure} ${slot}`;
        m.castShadow = false;
        m.receiveShadow = true;
        group.add(m);
        return { slot, m };
      }));
    }
    return of.get(b);
  };
  for (const seat of seats) {
    const b = Math.floor(r() * CROWD.length), [sy, sz] = CROWD[b].seat, palette = FIGURES.find((f) => f.name === CROWD[b].figure)?.palette ?? {};
    const scale = 0.95 + r() * 0.1, yaw = seat.yaw + (r() - 0.5) * 0.3;
    // Their own seat point (under the hips, in their frame) put on the seat.
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const x = seat.x - sz * scale * sn, y = seat.y - sy * scale, z = seat.z - sz * scale * c;
    const tint = Object.fromEntries(SLOTS.map((slot) => [slot, pick(TINTS[palette[slot] ?? slot])]));
    for (const { slot, m } of meshesOf(seat.bank ?? 0, b)) m.add(x, y, z, yaw, scale, tint[slot]);
  }
  group.traverse((m) => { if (m.isInstancedMesh) m.update(); });
  return group;
}
