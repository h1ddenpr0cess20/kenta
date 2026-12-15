/**
 * What the places are made of, all of it from the engine's library: its buildings (the Tokyo pack's
 * machiya, izakaya, konbini, pagoda and neon towers, the coast's lighthouse and fishery), its trees and
 * boulders, its painted floors and walls, its woods, its stalls, vending machines, drums and boats, its
 * sea and sky, and its kit of plain shapes for what the library doesn't have (a torii, a stone lantern,
 * a makiwara post, a dojo's shrine shelf).
 *
 * The engine's buildings and trees are drawn at the size of a strategy map (a doorway the height of a
 * hand); a person here is a real 1.76 m, so they are stamped `BUILDING_SCALE` times larger. Everything a
 * place stamps is merged into one mesh per material, so a whole harbor draws in a few calls.
 *
 * Okinawa's trees are the engine's grove (the Ryukyu pine, fukugi, the cherry in bloom, the banyan, itajii), each
 * grown whole, a few of each kind, and drawn as copies: a place's pines are a few pines turned and sized.
 */
import { house, HOUSE_TYPES } from './houses.js';
import { shopfront } from './shopfront.js';
import { createBuildings } from 'madness-engine/buildings';
import { Batch, Mesher } from 'madness-engine/mesher';
import { createKit } from 'madness-engine/kit';
import { FLOORS, tiled, stucco, ashlar, rubble, cliff, timber, clapboard, hedge, shoji, corrugated } from 'madness-engine/textures/painters';
import { woodTexture } from 'madness-engine/textures/wood';
import { prepareTrees, treeGeometry, treeMaterials } from 'madness-engine/flora/grove';
import { boulder } from 'madness-engine/flora';
import { PROPS } from 'madness-engine/scenery/gear/decor';
import { RIDES } from 'madness-engine/scenery/gear/rides';

/** The grove's kinds, and how many different trees of each are grown (a tree's `seed` picks one). */
const GROVE = new Set(['pine', 'fukugi', 'cherry', 'banyan', 'itajii']);
const VARIETY = 3;

/**
 * The grove's textures, painted in workers from the moment the game loads: wait on it before the first place is
 * built, and no tree's material stops the game to paint.
 */
export const treesReady = typeof document !== 'undefined' ? prepareTrees() : Promise.resolve();

/** How much larger than the library draws them the buildings stand. */
export const BUILDING_SCALE = 4.2;

const library = createBuildings();
const once = new Map();
const cached = (key, make) => { if (!once.has(key)) once.set(key, make()); return once.get(key); };
/** A painter's maps, made once and tiled `rx` by `ry` (nulls under node, where there is nothing to paint on). */
const painting = typeof document !== 'undefined';
const maps = (GFX, name, painter, rx = 1, ry = rx) => {
  const t = painting ? cached(`paint:${name}`, () => painter(GFX)) : null;
  return t ? { map: tiled(GFX, t.map, rx, ry), bump: tiled(GFX, t.bump, rx, ry) } : { map: null, bump: null };
};

/**
 * The materials, by the names the engine's buildings and trees use (and a few of our own). Their
 * vertex colors carry each part's own color; the painted maps give it its grain.
 */
export function worldMaterials(GFX) {
  return cached('materials', () => {
    const std = (name, t, o = {}) => new GFX.MeshStandardMaterial({
      name, vertexColors: true, roughness: 0.9, ...(t?.map ? { map: t.map, bumpMap: t.bump, bumpScale: o.bumpScale ?? 0.8 } : {}), ...o,
    });
    return {
      plaster: std('plaster', maps(GFX, 'stucco', stucco), { roughness: 0.95 }),
      stone: std('stone', maps(GFX, 'ashlar', ashlar)),
      rubble: std('rubble', maps(GFX, 'rubble', rubble), { roughness: 0.95 }),
      rock: std('rock', maps(GFX, 'cliff', cliff), { roughness: 1 }),
      timber: std('timber', maps(GFX, 'timber', timber), { roughness: 0.85 }),
      wood: std('wood', maps(GFX, 'planks', FLOORS.planks), { roughness: 0.82 }),
      siding: std('siding', maps(GFX, 'clapboard', clapboard), { roughness: 0.85 }),
      hedge: std('hedge', maps(GFX, 'hedge', hedge), { roughness: 0.95 }),
      tile: std('tile', null, { roughness: 0.6 }),
      slate: std('slate', null, { roughness: 0.55 }),
      thatch: std('thatch', null, { roughness: 1 }),
      bark: std('bark', null, { roughness: 1 }),
      metal: std('metal', null, { roughness: 0.45, metalness: 0.7 }),
      cloth: std('cloth', null, { roughness: 1, side: GFX.DoubleSide }),
      plain: std('plain', null),
      trim: std('trim', null, { roughness: 0.85 }),
      glass: std('glass', null, { roughness: 0.12, metalness: 0.3 }),
      glow: new GFX.MeshBasicMaterial({ name: 'glow', vertexColors: true }),
      flame: new GFX.MeshBasicMaterial({ name: 'flame', vertexColors: true }),
      leafA: std('leafA', null, { roughness: 0.85 }), leafB: std('leafB', null, { roughness: 0.85 }), leafC: std('leafC', null, { roughness: 0.85 }),
      needle: std('needle', null, { roughness: 0.85 }),
    };
  });
}

/**
 * A batch of things stamped into a place, drawn as one mesh per material. Add buildings, trees and
 * rocks to it (each at x, z, turned by yaw, scaled), then `build()` it into a group.
 */
export function createStamps(GFX) {
  const batch = new Batch();
  const templates = new Map();
  /** The grove's trees by kind and which of its kind: where each stands. */
  const groves = new Map();
  const template = (key, draw) => {
    if (!templates.has(key)) { const m = new Mesher(); draw(m); templates.set(key, m.finish()); }
    return templates.get(key);
  };
  // What the grove does not grow: the engine's boulders, drawn in its Mesher.
  const TREES = {
    boulder: (m, o) => boulder(m, { hi: true, seed: o.seed }),
  };
  return {
    /** One of the library's buildings (`type`, `variant`), its front toward +z turned by `yaw`, standing at (x, y, z). */
    building(type, x, z, { yaw = 0, variant = 0, scale = BUILDING_SCALE, tint = null, y = 0, skip = [], library: fromLibrary = false } = {}) {
      // Okinawa's houses are drawn at full size (houses.js): `scale` is still given in the library's terms, so a
      // house asked for larger than the rest is as much larger. (`library` asks for the engine's own, the Tokyo
      // pack's, where the place is not Okinawa.)
      if (HOUSE_TYPES.has(type) && !fromLibrary) {
        batch.stamp(template(`house:${type}:${variant}`, (m) => house(m, type, variant)), x, y, z, yaw, scale / BUILDING_SCALE, tint);
        return;
      }
      const parts = { ...library.modelFor(type, { variant }).parts };
      for (const s of skip) delete parts[s];
      batch.stamp(parts, x, y, z, yaw, scale, tint);
      if (type === 'machiya' || type === 'izakaya') {
        const trim = template(`shop:${type}:${variant}`, m => shopfront(m, type, variant));
        batch.stamp(trim, x, y, z, yaw, scale, tint);
      }
    },
    /**
     * A tree or a boulder, about `size` meters tall: one of the grove's (pine, fukugi, cherry, banyan, itajii;
     * `seed` picks one of the few of its kind, which is turned and sized and drawn as a copy), or a boulder (each
     * seed drawn once and stamped wherever it stands).
     */
    tree(kind, x, z, { yaw = 0, seed = 0, size = 6, tint = null, y = 0, ...o } = {}) {
      if (GROVE.has(kind)) {
        const key = `${kind}:${((seed % VARIETY) + VARIETY) % VARIETY}`;
        if (!groves.has(key)) groves.set(key, []);
        groves.get(key).push([x, y, z, yaw, size, tint]);
        return;
      }
      const t = template(`${kind}:${seed}:${o.form ?? ''}:${o.season ?? ''}:${o.hi ?? ''}`, (m) => TREES[kind](m, { seed, ...o }));
      batch.stamp(t, x, y, z, yaw, size, tint);
    },
    /** Anything drawn with the engine's Mesher (`draw(m)`), stamped as it is. */
    mesh(key, draw, x = 0, z = 0, { yaw = 0, scale = 1, tint = null, y = 0 } = {}) {
      batch.stamp(template(key, draw), x, y, z, yaw, scale, tint);
    },
    build({ name = 'stamps', shadows = true, focus = null } = {}) {
      const materials = worldMaterials(GFX);
      const group = new GFX.Group();
      group.name = name;
      for (const [mat, acc] of batch.accs) {
        const geometry = acc.geometry(GFX);
        if (!geometry) continue;
        const mesh = new GFX.Mesh(geometry, materials[mat] ?? materials.plain);
        const lit = !['glow', 'flame'].includes(mat);
        mesh.castShadow = shadows && lit && mat !== 'glass';
        mesh.receiveShadow = lit;
        mesh.name = `${name}:${mat}`;
        group.add(mesh);
      }
      // Outside the inlet's mist only keep the nearby instances in the draw list.
      const refresh = [];
      if (focus) {
        let lastX = Infinity, lastZ = Infinity;
        focus.push((dt, t, p) => {
          if (Math.hypot(p.x-lastX, p.z-lastZ) < 4) return;
          lastX=p.x; lastZ=p.z;
          for (const update of refresh) update(p);
        });
      }
      for (const [key, standing] of groves) {
        const [kind, which] = key.split(':');
        const tree = cached(`grove:${key}`, () => treeGeometry(GFX, kind, Number(which) + 1));
        // (Under node there is nothing to paint the textures on: plain bark and leaves.)
        const m = painting ? treeMaterials(GFX, kind) : { bark: materials.bark, leaves: materials.plain };
        for (const [part, geometry, material] of [['bark', tree.bark, m.bark], ['leaves', tree.leaves, m.leaves]]) {
          const mesh = new GFX.InstancedMesh(geometry, material, standing.length);
          for (const [x, y, z, yaw, size, tint] of standing) mesh.add(x, y, z, yaw, size / tree.height, tint);
          mesh.update();
          if (focus) refresh.push(p => {
            mesh.count = 0;
            for (const [x,y,z,yaw,size,tint] of standing) {
              if ((x-p.x)**2 + (z-p.z)**2 < 78**2) mesh.add(x,y,z,yaw,size/tree.height,tint);
            }
            mesh.visible = mesh.count > 0;
            if (mesh.visible) mesh.update();
          });
          mesh.castShadow = shadows;
          mesh.receiveShadow = true;
          mesh.name = `${name}:${kind}:${part}`;
          group.add(mesh);
        }
      }
      return group;
    },
  };
}

/** One of the engine's scene props (`PROPS`: a vending machine, a yatai, a taiko drum, a bench), placed. */
export function prop(GFX, kind, x, z, { yaw = 0, w = 1, d = 1, rise = 1, seed = 1, scale = 1, y = 0, venue = { look: { country: 'Japan' } } } = {}) {
  const p = PROPS[kind](GFX, { w, d, rise, seed, venue });
  p.group.position.set(x, y, z);
  p.group.rotation.y = yaw;
  p.group.scale.setScalar(scale);
  p.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return p;
}

/** One of the engine's boats (`RIDES`: a skiff, a ferry), afloat at (x, y, z). Its `live(time)` bobs it. */
export function boat(GFX, kind, x, z, { yaw = 0, w = 2, d = 5, y = 0, scale = 1 } = {}) {
  const b = RIDES[kind](GFX, { w, d });
  const holder = new GFX.Group();
  holder.add(b.group);
  holder.position.set(x, y, z);
  holder.rotation.y = yaw;
  holder.scale.setScalar(scale);
  b.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: holder, live: b.live ?? (() => {}) };
}

// ———————————————————————————————————————————————— surfaces

/** A material from a painted floor (`FLOORS`: tatami, planks, asphalt, cobble, grass, dirt…), `repeat` times over. */
export function floorMaterial(GFX, name, { repeat = 8, color = '#ffffff', roughness = 0.85, bumpScale = 0.6, ...o } = {}) {
  const t = maps(GFX, name, FLOORS[name] ?? FLOORS.concrete, ...(Array.isArray(repeat) ? repeat : [repeat]));
  return new GFX.MeshStandardMaterial({ name: `floor ${name}`, color: new GFX.Color(color), roughness, ...(t.map ? { map: t.map, bumpMap: t.bump, bumpScale } : {}), ...o });
}

/** A material from a painted wall (shoji, timber, corrugated, stucco, cliff…). */
export function wallMaterial(GFX, name, { repeat = [4, 1], color = '#ffffff', roughness = 0.85, side = GFX.FrontSide, ...o } = {}) {
  const painter = { shoji, timber, corrugated, stucco, cliff, clapboard, rubble, ashlar }[name] ?? stucco;
  const t = maps(GFX, `wall ${name}`, painter, repeat[0], repeat[1]);
  return new GFX.MeshStandardMaterial({ name: `wall ${name}`, color: new GFX.Color(color), roughness, side, ...(t.map ? { map: t.map, bumpMap: t.bump, bumpScale: 0.5 } : {}), ...o });
}

/** A material of the engine's wood (walnut, oak, pine, cherry, teak…), sanded, raw or lacquered. */
export function woodMaterial(GFX, species = 'oak', finish = 'lacquered', { repeat = 6, color = '#ffffff' } = {}) {
  const t = painting ? cached(`wood:${species}:${finish}`, () => woodTexture(GFX, species, finish)) : null;
  const map = t?.map ? tiled(GFX, t.map, repeat, repeat) : null, bump = t?.bump ? tiled(GFX, t.bump, repeat, repeat) : null;
  const lacquer = finish === 'lacquered';
  return new GFX.MeshPhysicalMaterial({ name: `${finish} ${species}`, color: new GFX.Color(color), roughness: lacquer ? 0.34 : 0.6, clearcoat: lacquer ? 0.7 : 0, clearcoatRoughness: 0.12, ...(map ? { map, bumpMap: bump, bumpScale: 0.02 } : {}) });
}

/** A flat rectangle of `material`, w by d, lying on the ground at height y (or standing, `upright`, facing +z). */
export function plane(GFX, material, w, d, { x = 0, y = 0, z = 0, yaw = 0, upright = false, receive = true } = {}) {
  const mesh = new GFX.Mesh(new GFX.PlaneGeometry(w, d), material);
  if (!upright) mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.order = 'YXZ';
  mesh.rotation.y = yaw;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * A room's walls, seen from inside only: each faces in, so a camera that backs out through one sees
 * straight through it. `w` by `d`, `h` tall, centered on the origin; `materials` for the walls
 * [back (−z), right (+x), front (+z), left (−x)], and `ceiling`.
 */
/**
 * A room `w` by `d`, `h` high: four walls (back, right, front, left: `materials` in that order), a ceiling if given.
 * `doors`: { back | right | front | left: [{ at, width, height }] }, openings in that wall (`at` along it from its
 * middle, to the right as you face it from inside), each with a frame round it and a dark way out behind it.
 */
export function room(GFX, { w, d, h, materials, ceiling = null, doors = {} }) {
  const group = new GFX.Group();
  group.name = 'room';
  const walls = [
    { name: 'back', at: [0, h / 2, -d / 2], yaw: 0, len: w },
    { name: 'right', at: [w / 2, h / 2, 0], yaw: -Math.PI / 2, len: d },
    { name: 'front', at: [0, h / 2, d / 2], yaw: Math.PI, len: w },
    { name: 'left', at: [-w / 2, h / 2, 0], yaw: Math.PI / 2, len: d },
  ];
  const frame = new GFX.MeshStandardMaterial({ name: 'door frame', color: new GFX.Color('#4a3020'), roughness: 0.8 });
  const dark = new GFX.MeshBasicMaterial({ name: 'doorway', color: new GFX.Color('#0b0906') });
  walls.forEach((wl, i) => {
    const holes = (doors[wl.name] ?? []).map((o) => ({ x0: o.at - o.width / 2, x1: o.at + o.width / 2, top: o.height ?? 2.2 })).sort((a, b) => a.x0 - b.x0);
    // The wall in pieces round its doors, each piece's texture where it would be on the whole wall.
    const piece = (x0, x1, y0, y1) => {
      if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
      const g = new GFX.PlaneGeometry(x1 - x0, y1 - y0), uv = g.attributes.uv.array, pos = g.attributes.position.array;
      for (let k = 0; k < uv.length / 2; k++) {
        uv[2 * k] = (pos[3 * k] + (x0 + x1) / 2 + wl.len / 2) / wl.len;
        uv[2 * k + 1] = (pos[3 * k + 1] + (y0 + y1) / 2) / h;
      }
      const mesh = new GFX.Mesh(g, materials[i]);
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2 - h / 2, 0);
      mesh.receiveShadow = true;
      return mesh;
    };
    const wall = new GFX.Group();
    wall.position.set(...wl.at);
    wall.rotation.y = wl.yaw;
    let x = -wl.len / 2;
    for (const o of holes) {
      for (const m of [piece(x, o.x0, 0, h), piece(o.x0, o.x1, o.top, h)]) if (m) wall.add(m);
      // The frame (two posts and a lintel, standing proud of the wall) and the dark passage beyond.
      for (const [bx, by, bw, bh] of [[o.x0 - 0.06, o.top / 2, 0.12, o.top], [o.x1 + 0.06, o.top / 2, 0.12, o.top], [(o.x0 + o.x1) / 2, o.top + 0.06, o.x1 - o.x0 + 0.24, 0.12]]) {
        const post = new GFX.Mesh(new GFX.BoxGeometry(bw, bh, 0.16), frame);
        post.position.set(bx, by - h / 2, 0);
        post.castShadow = post.receiveShadow = true;
        wall.add(post);
      }
      const back = new GFX.Mesh(new GFX.PlaneGeometry(o.x1 - o.x0, o.top), dark);
      back.position.set((o.x0 + o.x1) / 2, o.top / 2 - h / 2, -2.5);
      wall.add(back);
      // Its sides start behind the frame: within it, they would lie in the posts' inner faces and flicker through them.
      for (const side of [o.x0, o.x1]) {
        const cheek = new GFX.Mesh(new GFX.PlaneGeometry(2.42, o.top), dark);
        cheek.position.set(side, o.top / 2 - h / 2, -1.29);
        cheek.rotation.y = side === o.x0 ? Math.PI / 2 : -Math.PI / 2;
        wall.add(cheek);
      }
      x = o.x1;
    }
    const rest = piece(x, wl.len / 2, 0, h);
    if (rest) wall.add(rest);
    group.add(wall);
  });
  if (ceiling) {
    const top = new GFX.Mesh(new GFX.PlaneGeometry(w, d), ceiling);
    top.rotation.x = Math.PI / 2;
    top.position.y = h;
    group.add(top);
  }
  return group;
}

// ———————————————————————————————————————————————— what the library hasn't got, from the kit

/** A torii: two posts, the two lintels across them (the top one swept up at the ends), vermilion and black. */
export function torii(kit, x, z, { yaw = 0, size = 1, color = '#c8321e' } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, y, lz = 0) => [x + (lx * c + lz * s) * size, y * size, z + (-lx * s + lz * c) * size];
  for (const lx of [-1.6, 1.6]) {
    kit.cyl(at(lx, 1.9), 0.16 * size, 3.8 * size, color, { segments: 14 });
    kit.cyl(at(lx, 0.15), 0.21 * size, 0.3 * size, '#141210', { segments: 14 });
  }
  kit.box(at(0, 3.05), [3.9 * size, 0.24 * size, 0.24 * size], color, { rot: [0, yaw, 0] });
  kit.box(at(0, 3.95), [4.9 * size, 0.3 * size, 0.36 * size], color, { rot: [0, yaw, 0] });
  kit.box(at(0, 4.15), [5.3 * size, 0.14 * size, 0.42 * size], '#141210', { rot: [0, yaw, 0] });
  for (const lx of [-2.55, 2.55]) kit.box(at(lx, 4.2), [0.5 * size, 0.12 * size, 0.42 * size], '#141210', { rot: [0, yaw, lx > 0 ? 0.25 : -0.25] });
  kit.box(at(0, 3.5), [0.32 * size, 0.7 * size, 0.18 * size], color, { rot: [0, yaw, 0] });
}

/** A stone lantern (toro): a base, a post, the firebox (lit, `lit`), a roof and its jewel. Returns where its light is. */
export function stoneLantern(kit, x, z, { size = 1, stone = '#8a867c', lit = '#ffb060' } = {}) {
  const S = size;
  kit.box([x, 0.12 * S, z], [0.62 * S, 0.24 * S, 0.62 * S], stone);
  kit.cyl([x, 0.62 * S, z], [0.11 * S, 0.14 * S], 0.76 * S, stone, { segments: 10 });
  kit.box([x, 1.06 * S, z], [0.5 * S, 0.12 * S, 0.5 * S], stone);
  kit.box([x, 1.3 * S, z], [0.42 * S, 0.36 * S, 0.42 * S], stone);
  if (lit) kit.box([x, 1.3 * S, z], [0.44 * S, 0.16 * S, 0.18 * S], lit, { finish: 'glow' });
  kit.cone([x, 1.66 * S, z], 0.52 * S, 0.32 * S, stone, { segments: 6 });
  kit.sphere([x, 1.88 * S, z], 0.08 * S, stone, { segments: 10 });
  return { x, y: 1.3 * S, z };
}

/** A paper lantern (chochin) hung at (x, y, z): red, black-banded, lit within. Returns where its light is. */
export function paperLantern(kit, x, y, z, { color = '#ff5a3a', size = 1 } = {}) {
  kit.sphere([x, y, z], 0.24 * size, color, { finish: 'glow', scale: [1, 1.35, 1] });
  for (const t of [-.23,-.16,.16,.23]) {
    const r = (.246 * Math.sqrt(1-(t/.334)**2))*size;
    kit.cyl([x,y+t*size,z],r,.014*size,'#98371d',{segments:12,open:true});
  }
  kit.cyl([x, y + 0.33 * size, z], 0.13 * size, 0.06 * size, '#141210');
  kit.cyl([x, y - 0.33 * size, z], 0.13 * size, 0.06 * size, '#141210');
  return { x, y, z };
}

/** A makiwara: the striking post, a straw pad bound on at chest height. */
export function makiwara(kit, x, z, { yaw = 0 } = {}) {
  kit.box([x, 0.65, z], [0.1, 1.3, 0.07], '#8a6840', { rot: [0, yaw, 0] });
  kit.box([x + Math.sin(yaw) * 0.05, 1.12, z + Math.cos(yaw) * 0.05], [0.12, 0.22, 0.05], '#c8b070', { rot: [0, yaw, 0] });
  for (const dy of [1.04, 1.2]) kit.box([x + Math.sin(yaw) * 0.075, dy, z + Math.cos(yaw) * 0.075], [0.13, 0.02, 0.01], '#4a3a24', { rot: [0, yaw, 0] });
}

/** The fishing floats Kenta's father painted: glass balls in orange, netted, hung in a row from (x0..x1, y, z). */
export function floats(kit, x0, x1, y, z, { count = 7, color = '#e8701a' } = {}) {
  kit.beam([x0, y + 0.18, z], [x1, y + 0.18, z], 0.012, '#3a3228');
  for (let i = 0; i < count; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / count, sag = Math.sin(Math.PI * (i + 0.5) / count) * 0.18;
    kit.sphere([x, y - sag, z], 0.13, color, { finish: 'shiny' });
    kit.beam([x, y - sag + 0.13, z], [x, y + 0.18 - sag * 0.4, z], 0.008, '#3a3228');
  }
}

/** A stack of fish crates on a pier. */
export function crates(kit, x, z, { yaw = 0, count = 3, color = '#3a6aa8' } = {}) {
  for (let i = 0; i < count; i++) {
    const level = Math.floor(i / 2), side = i % 2;
    const X=x+(side-.5)*.62*Math.cos(yaw), Z=z-(side-.5)*.62*Math.sin(yaw);
    const y=.16+level*.32, a=yaw+side*.08, rot=[0,a,0], paint=i%3===2?'#cd9d2b':color;
    kit.box([X,y,Z],[.57,.30,.4],paint,{rot});
    kit.box([X,y+.12,Z],[.602,.045,.43],'#efd29c',{rot});
    kit.box([X,y+.154,Z],[.5,.01,.33],'#293841',{rot});
    for(const dir of [-1,1]){
      kit.box([X+dir*.202*Math.sin(a),y+.045,Z+dir*.202*Math.cos(a)],[.17,.045,.01],'#232024',{rot});
      kit.box([X+dir*.18*Math.cos(a),y-.01,Z-dir*.18*Math.sin(a)],[.026,.26,.414],'#b6c0ab',{rot});
    }
  }
}

export { createKit };
