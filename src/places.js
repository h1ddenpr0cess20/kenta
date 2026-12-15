import { town } from './town.js';
/**
 * Where Kenta's life happens: seven places, each built from the engine's library (world.js) and lit
 * in a mood of its own. The fighters are kept within `ring` meters of the middle of each; whatever
 * stands round that is scenery, and the camera may look at it from any side.
 *
 *  - harbor:  Hamasaki Harbor at dusk, 1985. The quay, his father's float shop, the boats, the sea.
 *  - dojo:    Kinjo Dojo, an old wooden hall in the town, its shoji lit by the afternoon.
 *  - hall:    The prefectural budokan in Naha, the All-Okinawa Championship, the stands full.
 *  - alley:   A back alley in Shinjuku, 1994: neon, rain, vending machines, wires overhead.
 *  - rooftop: The roof of Kuroda's club, the city all round below and the rain coming in sideways.
 *  - forest:  The Yanbaru, the forest of the north: a clearing by a waterfall, a torii, a hermit's hut.
 *  - home:    The Oshiro Dojo on the bluff over the sea, coral walls and shisa on the gate, at sunset.
 *
 * `buildPlace` makes one for a stage: `{ def, group, enter(), leave(), update(dt, time, focus) }`.
 */
import { createOcean, SEAS, SKIES, mixSky } from 'madness-engine/ocean';
import { KEY } from 'madness-engine/stage';
import { paintSky } from 'madness-engine/textures/skies/skyline';
import { paintRoom } from 'madness-engine/textures/rooms/venue';
import { WEATHER } from 'madness-engine/effects';
import { createCrowd } from './crowd.js';
import {
  createKit, createStamps, prop, boat, floorMaterial, wallMaterial, woodMaterial, plane, room,
  torii, stoneLantern, paperLantern, makiwara, floats, crates,
} from './world.js';

const ORANGE = '#e8701a';
const browser = typeof document !== 'undefined';

/** A little generator of numbers, the same every time for the same seed, so a place is always the same place. */
function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Brush lettering on paper (or neon on black): `lines` of text, across or down (`vertical`), painted on a
 * canvas. Null under node, where nothing is painted.
 */
function lettering(GFX, lines, { w = 256, h = 512, paper = '#efe6d0', ink = '#1a1410', font = '"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif', size = 0.8, vertical = true, glow = null, border = null } = {}) {
  if (!browser) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = paper;
  g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(4, w * 0.03); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (glow) { g.shadowColor = glow; g.shadowBlur = w * 0.06; }
  const list = Array.isArray(lines) ? lines : [lines];
  if (vertical) {
    // One column per line, right to left, the characters going down it.
    const cols = list.length, colW = w / cols;
    list.forEach((line, ci) => {
      const chars = [...line], px = Math.min(colW * size, (h * 0.86) / chars.length);
      g.font = `${Math.floor(px)}px ${font}`;
      const x = w - colW * (ci + 0.5), top = (h - px * chars.length) / 2 + px / 2;
      chars.forEach((ch, i) => g.fillText(ch, x, top + i * px));
    });
  } else {
    const rowH = h / list.length;
    list.forEach((line, ri) => {
      let px = rowH * size;
      g.font = `${Math.floor(px)}px ${font}`;
      const m = g.measureText(line).width;
      if (m > w * 0.92) { px *= (w * 0.92) / m; g.font = `${Math.floor(px)}px ${font}`; }
      g.fillText(line, w / 2, rowH * (ri + 0.5));
    });
  }
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

/** A flat sign, a scroll or a banner: lettering on a plane, upright, facing +z turned by yaw. */
function sign(GFX, lines, wide, high, at, { yaw = 0, glow = false, ...o } = {}) {
  const map = lettering(GFX, lines, o);
  const material = glow
    ? new GFX.MeshBasicMaterial({ name: 'neon sign', map, color: new GFX.Color(map ? '#ffffff' : o.ink ?? '#ff3a8a') })
    : new GFX.MeshStandardMaterial({ name: 'sign', map, color: new GFX.Color(map ? '#ffffff' : o.paper ?? '#efe6d0'), roughness: 0.9, side: GFX.DoubleSide });
  return plane(GFX, material, wide, high, { x: at[0], y: at[1], z: at[2], yaw, upright: true });
}

/** A falling sheet of water: a canvas of white streaks that runs down the plane. */
function fallingWater(GFX) {
  let map = null;
  if (browser) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(200,225,235,0.55)';
    g.fillRect(0, 0, 128, 256);
    const r = rng(7);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
      g.fillRect(r() * 128, r() * 256, 1 + r() * 3, 20 + r() * 70);
    }
    map = new GFX.CanvasTexture(c);
    map.wrapS = map.wrapT = GFX.RepeatWrapping;
    map.repeat.set(2, 3);
    map.colorSpace = GFX.SRGBColorSpace;
  }
  return new GFX.MeshBasicMaterial({ name: 'waterfall', map, color: new GFX.Color('#e8f4f8'), transparent: true, opacity: 0.82, depthWrite: false, side: GFX.DoubleSide });
}

/** A mood of our own, made like the engine's: the light, a sky painted once, what shiny things reflect, the film. */
function mood({ hemi, key, sky = null, room: reflect = null, film = null }) {
  const m = {
    light: { hemisphere: { sky: hemi[0], ground: hemi[1], intensity: hemi[2] }, key: { color: key[0], intensity: key[1] }, lantern: null },
    sky, room: reflect, film,
  };
  let skyCanvas = null, roomCanvas = null;
  if (sky) m.paintSky = () => (skyCanvas ??= paintSky(sky));
  if (reflect) m.paintRoom = () => (roomCanvas ??= paintRoom(reflect));
  return m;
}

/** The films: the eighties warm and grainy, as remembered; Tokyo cold neon; the forest green; now, clean. */
const FILMS = {
  memory: { grade: 'memory', filter: 'sepia(0.22) saturate(1.12) contrast(1.04) brightness(1.03)', grain: 0.08, vignette: 'radial-gradient(ellipse at center, transparent 52%, rgba(20,8,0,0.55) 100%)', ui: null },
  neon: { grade: 'neon', filter: 'saturate(1.35) contrast(1.1) hue-rotate(-6deg)', grain: 0.05, vignette: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,10,0.6) 100%)', ui: null },
  green: { grade: 'green', filter: 'saturate(1.08) contrast(1.05) brightness(1.02)', grain: 0.04, vignette: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,14,4,0.45) 100%)', ui: null },
  clean: { grade: 'clean', filter: 'saturate(1.1) contrast(1.04)', grain: 0, vignette: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.4) 100%)', ui: null },
  hall: { grade: 'hall', filter: 'sepia(0.12) saturate(1.15) contrast(1.06)', grain: 0.06, vignette: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)', ui: null },
};

// ———————————————————————————————————————————————— the places

export const PLACES = Object.freeze([
  {
    id: 'harbor', name: 'Hamasaki Harbor', blurb: 'The quay at dusk. Fish crates, the boats in, the floats his father paints.',
    ring: 5, music: 'harbor', film: FILMS.memory, weather: null, fog: ['#c88a68', 0.006],
    sea: { sea: 'calm', sky: 'dusk', y: -1.4 },
    make: harbor,
  },
  {
    id: 'dojo', name: 'Kinjo Dojo', blurb: 'Seventy years of bare feet on the same boards.',
    ring: 4.2, music: 'dojo', film: FILMS.memory, weather: null, fog: null,
    // On and off through its doors (DOJO_DOOR).
    marks: { 'enter-left': [-8.3, 0.9], 'enter-right': [8.3, 0.9], 'enter-front': [-1.75, 7.4] },
    mood: mood({ hemi: ['#ffe8cc', '#5a4030', 1.25], key: ['#fff0d8', 1.5], sky: { sky: ['#5a8ac8', '#8ab0d8', '#c8d8e0', '#f0d8b0', '#f8c890'], horizon: 'hills' }, room: { colors: ['#f0d8a8', '#c89860', '#fff0d0'], ceiling: '#3a2818' } }),
    sun: [0.75, 0.62, 0.22],
    make: dojo,
  },
  {
    id: 'hall', name: 'Naha Budokan', blurb: 'The All-Okinawa Championship. Two thousand people and one mat.',
    ring: 4.6, music: 'hall', film: FILMS.hall, weather: null, fog: null,
    // On and off through the aisles in the stands.
    marks: { 'enter-left': [-13.6, 0.6], 'enter-right': [13.6, 0.6] },
    mood: mood({ hemi: ['#d8e0ff', '#3a3a48', 1.05], key: ['#ffffff', 1.9], sky: { sky: ['#0a0a12', '#121220', '#1a1a2a', '#222234', '#2a2a3a'] }, room: { colors: ['#ffffff', '#c83a3a', '#3a64b0'], ceiling: '#101018' } }),
    sun: [0.18, 1, 0.32],
    make: hall,
  },
  {
    id: 'alley', name: 'Kabukicho, Back Alley', blurb: 'Shinjuku, 1994. The rain never quite stops, and neither does the neon.',
    ring: 4.6, music: 'alley', film: FILMS.neon, weather: { ...WEATHER.rain, color: '#c8d0f0', opacity: 0.38 }, fog: ['#1a1028', 0.028],
    mood: mood({ hemi: ['#8a7ab8', '#1a1420', 0.75], key: ['#c8d0ff', 0.55], sky: { sky: ['#04040e', '#0a0a1e', '#1a1036', '#3a1a4a', '#5a2a5a'], stars: false, skyline: '#06040c', horizon: 'city', cloudy: true }, room: { colors: ['#ff3a8a', '#3ad8ff', '#ff3a3a', '#ffd23a', '#9a5aff'], ceiling: '#0a0814' } }),
    sun: [-0.2, 1, 0.3],
    make: alley,
  },
  {
    id: 'rooftop', name: 'The Roof of Club Kuroda', blurb: 'Twelve floors up. The city, the rain, and nowhere to step back to.',
    ring: 5, music: 'rooftop', film: FILMS.neon, weather: { ...WEATHER.rain, color: '#c8d0f0', opacity: 0.42, velocity: [4.5, -15, 1.2] }, fog: ['#1c1628', 0.018],
    mood: mood({ hemi: ['#7a7ab0', '#18141e', 0.8], key: ['#d0d8ff', 0.6], sky: { sky: ['#06060e', '#0c0c1e', '#1e1438', '#4a2048', '#7a3050'], stars: false, skyline: '#08060c', horizon: 'city', cloudy: true }, room: { colors: ['#ff3a8a', '#3ad8ff', '#ffd23a'], ceiling: '#0a0814' } }),
    sun: [0.3, 1, -0.4],
    make: rooftop,
  },
  {
    id: 'forest', name: 'The Yanbaru', blurb: 'The forest of the north. A clearing, a waterfall, and an old man who does not want visitors.',
    ring: 5, music: 'forest', film: FILMS.green, weather: null, fog: ['#a8b8a0', 0.028],
    mood: mood({ hemi: ['#d8f0d0', '#3a4a30', 1.15], key: ['#fff0d0', 1.7], sky: { sky: ['#6a98c0', '#98b8c8', '#c8d8c8', '#e0e4c8', '#f0e8c0'], horizon: 'peaks', cloudy: true }, room: { colors: ['#4a7a3a', '#a8c890', '#e8f0d0'], ceiling: '#2a3a20' } }),
    sun: [0.45, 0.85, -0.35],
    make: forest,
  },
  {
    id: 'home', name: 'Oshiro Dojo', blurb: 'His own. Coral walls, shisa on the gate, the sea below, and the floats in his father\'s orange.',
    ring: 5, music: 'home', film: FILMS.clean, weather: { ...WEATHER.petals, size: 0.014, flakes: 100 }, fog: ['#e0a080', 0.005],
    sea: { sea: 'glass', sky: mixSky(SKIES.dawn, SKIES.noon, .24), y: -2.6 },
    // The edge of the veranda, to sit on.
    marks: { 'porch-left': [-0.8, -6.72], 'porch-right': [0.8, -6.72] },
    make: home,
  },
]);

// A low afternoon sun from the water catches the joinery under the eaves.
const afternoon = {
  ...SKIES.noon,
  sun: { at:[34,107], color:'#ffdda4', strength:2.75 },
  zenith:'#245698', horizon:'#feddbf',
  cloud:{color:'#fff0d3',cover:.43},
  light:{ hemisphere:{sky:'#d7e6ff',ground:'#76574a',intensity:.98}, key:{color:'#fff1d1',intensity:2.35} },
};
export const TOWN = {
  ...PLACES[0], id: 'town', name: 'Hamasaki', make: town,
  sea: { sea: 'calm', sky: afternoon, y: -1.4 }, fog: ['#a9b6be', .006],
  film: { ...FILMS.clean, filter:'saturate(1.14) contrast(1.08)', grain:.018 },
};
export const placeById = (id) => PLACES.find((p) => p.id === id) ?? PLACES[0];

// ———————————————————————————————————————————————— building them

/**
 * The engine's sea state `name`, its wind turned to blow onshore. Every place by the sea has the water on
 * its +z side, so the waves (and the swell under them) run in toward -z, their crests along the quay and
 * the sea wall, a little off square as a sea comes in. The engine's own seas blow toward +x and +z, which
 * here would carry the waves out from the shore on a slant.
 */
export const ONSHORE = -Math.PI / 2 + 0.12;
const onshore = (name) => {
  const sea = SEAS[name];
  return Object.freeze({ ...sea, wind: ONSHORE, swell: sea.swell ? [-0.08, sea.swell[1]] : null });
};

/** Street lamps, lanterns, neon: each a spot a fixture light can be hung at. */
const lampAt = (lamps, at, color, { power = 3, reach = 12, flicker = 0.1 } = {}) => {
  lamps.push({ x: at.x ?? at[0], y: at.y ?? at[1], z: at.z ?? at[2], color, power, reach, flicker, phase: lamps.length * 1.7 });
};

/**
 * Builds place `def` for `stage`. `shared` holds what places share (the one ocean). Returns
 * `{ def, group, enter(), leave(), update(dt, time, focus) }`.
 */
export function buildPlace(GFX, stage, def, shared = {}) {
  const group = new GFX.Group();
  group.name = `place ${def.id}`;
  const kit = createKit(GFX), flat = createKit(GFX), stamps = createStamps(GFX);
  const lamps = [], live = [];
  const ctx = { GFX, sign, kit, flat, stamps, group, lamps, live, lamp: (at, color, o) => lampAt(lamps, at, color, o), add: (o) => { group.add(o); return o; } };
  const details = def.make(ctx);
  if (!kit.empty) group.add(kit.build({ name: `${def.id} kit` }));
  if (!flat.empty) group.add(flat.build({ name: `${def.id} flat`, castShadow: false }));
  group.add(stamps.build({ focus: def.id === 'town' ? live : null, name: `${def.id} stamps` }));

  const slots = stage.fixtureLights ?? [];
  const fog = def.fog ? new GFX.FogExp2(def.fog[0], def.fog[1]) : null;
  const sun = new GFX.Vector3(...(def.sun ?? [KEY.x, KEY.y, KEY.z])).normalize();
  let ocean = null;

  return {
    def, group, ...details,
    /** Puts it on the stage, in its light. */
    enter() {
      stage.scene.add(group);
      stage.scene.fog = fog;
      if (def.sea) {
        const sea = onshore(def.sea.sea);
        ocean = shared.ocean ??= createOcean(GFX, { sea, sky: def.sea.sky, rings: 140, segments: 192 });
        ocean.group.position.y = def.sea.y;
        ocean.setSea(sea, 0.001);
        ocean.setSky(def.sea.sky, 0.001);
        ocean.update(0.01);
        stage.scene.add(ocean.group);
        ocean.dress(stage);
        stage.film.set(def.film);
      } else {
        stage.setMood(def.mood);
        stage.film.set(def.film);
        stage.keyFrom.copy(sun);
      }
    },
    leave() {
      stage.scene.remove(group);
      if (ocean) stage.scene.remove(ocean.group);
      ocean = null;
      stage.scene.fog = null;
      stage.keyFrom.copy(KEY);
      slots.forEach((L) => { L.intensity = 0; });
    },
    /** Once a frame: the sea, the boats, the water, and the nearest lamps lit for real round `focus`. */
    update(dt, time, focus) {
      ocean?.update(dt);
      for (const f of live) f(dt, time, focus);
      const near = lamps.map((l) => [(l.x - focus.x) ** 2 + (l.z - focus.z) ** 2, l]).sort((p, q) => p[0] - q[0]);
      slots.forEach((L, i) => {
        const l = near[i]?.[1];
        if (!l) { L.intensity = 0; return; }
        L.position.set(l.x, l.y, l.z);
        L.color.set(l.color);
        L.distance = l.reach;
        L.decay = 1.2;
        L.intensity = l.power * (1 - l.flicker + l.flicker * Math.sin(time * 7 + l.phase) * Math.sin(time * 4.3 + l.phase));
      });
    },
  };
}

// ———————————————————————————————————————————————— shared pieces

/** A street lamp: a pole, an arm out over the street, a lamp at its end. Returns where its light is. */
function streetLamp(kit, x, z, { yaw = 0, height = 4.6, color = '#ffd8a0' } = {}) {
  const ax = Math.sin(yaw) * 0.9, az = Math.cos(yaw) * 0.9;
  kit.cyl([x, height / 2, z], [0.06, 0.09], height, '#3a3a3e', { segments: 8 });
  kit.beam([x, height - 0.1, z], [x + ax, height + 0.05, z + az], 0.04, '#3a3a3e');
  kit.box([x + ax, height - 0.05, z + az], [0.36, 0.12, 0.22], '#2a2a2e', { rot: [0, yaw, 0] });
  kit.box([x + ax, height - 0.13, z + az], [0.3, 0.04, 0.18], color, { finish: 'glow', rot: [0, yaw, 0] });
  return { x: x + ax, y: height - 0.3, z: z + az };
}

/** A utility pole, with its crossarm and a transformer. Returns the ends of its crossarm, for the wires. */
function utilityPole(kit, x, z, { height = 8.5, yaw = 0 } = {}) {
  kit.cyl([x, height / 2, z], [0.12, 0.16], height, '#8a8a84', { segments: 10 });
  const c = Math.cos(yaw), s = Math.sin(yaw);
  kit.box([x, height - 0.6, z], [1.8, 0.1, 0.1], '#4a4a4a', { rot: [0, yaw, 0] });
  kit.box([x, height - 1.2, z], [1.4, 0.08, 0.08], '#4a4a4a', { rot: [0, yaw, 0] });
  kit.cyl([x + s * 0.32, height - 2.1, z + c * 0.32], 0.24, 0.7, '#6a6e72', { segments: 10 });
  return [[x - c * 0.85, height - 0.55, z + s * 0.85], [x + c * 0.85, height - 0.55, z - s * 0.85], [x - c * 0.6, height - 1.15, z + s * 0.6], [x + c * 0.6, height - 1.15, z - s * 0.6]];
}

/** A wire hung from a to b, sagging. */
function wire(kit, a, b, sag = 0.5, color = '#141414') {
  const n = 6;
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t];
    kit.beam(prev, p, 0.012, color);
    prev = p;
  }
}

/** A shisa: the lion-dog of Okinawa, in terracotta, sat on a gatepost; `mouth` open (he wards off) or shut (she keeps in). */
function shisa(kit, x, y, z, { yaw = 0, open = true, size = 0.7, color = '#b8643a' } = {}) {
  const S = size, c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, ly, lz) => [x + (lx * c + lz * s) * S, y + ly * S, z + (-lx * s + lz * c) * S];
  kit.box(at(0, 0.28, -0.08), [0.5 * S, 0.5 * S, 0.62 * S], color, { rot: [0, yaw, 0] });
  for (const lx of [-0.16, 0.16]) kit.box(at(lx, 0.12, 0.2), [0.14 * S, 0.24 * S, 0.16 * S], color, { rot: [0, yaw, 0] });
  kit.sphere(at(0, 0.78, 0.12), 0.32 * S, color, { scale: [1.1, 1, 1] });
  kit.sphere(at(0, 0.98, -0.02), 0.3 * S, '#8a4428', { scale: [1.3, 0.8, 1] });
  for (const lx of [-0.13, 0.13]) kit.sphere(at(lx, 0.86, 0.4), 0.075 * S, '#f0e8d8');
  for (const lx of [-0.13, 0.13]) kit.sphere(at(lx, 0.86, 0.45), 0.035 * S, '#141210');
  kit.box(at(0, open ? 0.62 : 0.66, 0.38), [0.34 * S, open ? 0.12 * S : 0.05 * S, 0.12 * S], open ? '#5a1a10' : '#8a4428', { rot: [0, yaw, 0] });
  kit.sphere(at(0, 0.5, -0.42), 0.14 * S, '#8a4428');
}

/** A coral-stone wall (ishigaki), from (x0, z0) to (x1, z1): rough blocks in courses. */
function coralWall(kit, x0, z0, x1, z1, { height = 1.5, seed = 3 } = {}) {
  const r = rng(seed);
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, yaw = Math.atan2(ux, uz) - Math.PI / 2;
  const courses = Math.round(height / 0.38);
  for (let row = 0; row < courses; row++) {
    let d = (row % 2) * 0.35;
    while (d < len) {
      const w = Math.min(0.55 + r() * 0.6, len - d);
      const h = 0.34 + r() * 0.08, shade = 180 + Math.floor(r() * 40);
      const col = `rgb(${shade + 10},${shade},${Math.floor(shade * 0.82)})`;
      const m = d + w / 2;
      kit.box([x0 + ux * m, row * 0.38 + h / 2, z0 + uz * m], [w - 0.04, h, 0.55 + r() * 0.08], col, { rot: [0, yaw, 0] });
      d += w;
    }
  }
  kit.box([(x0 + x1) / 2, courses * 0.38 + 0.06, (z0 + z1) / 2], [len, 0.12, 0.66], '#c8bca0', { rot: [0, yaw, 0] });
}

/** A pile of fishing net, a heap with a float or two in it. */
function netPile(kit, x, z, { color = '#3a6a4a' } = {}) {
  kit.sphere([x, 0.18, z], 0.7, color, { scale: [1, 0.32, 0.8] });
  kit.sphere([x + 0.3, 0.32, z - 0.1], 0.4, '#2a5a3a', { scale: [1, 0.5, 1] });
  kit.sphere([x - 0.35, 0.38, z + 0.2], 0.12, ORANGE, { finish: 'shiny' });
}

// ———————————————————————————————————————————————— 1. the harbor

function harbor({ GFX, kit, flat, stamps, add, lamp, live }) {
  // The quay: concrete, its face dropping to the water on the sea side (+z) and the breakwater side (+x).
  add(plane(GFX, floorMaterial(GFX, 'concrete', { repeat: 16, color: '#b8b2a6' }), 60, 52, { x: -14, z: -17 }));
  kit.slab(-44, -3.2, 8.4, 16, -0.02, 9, '#7a766c');
  kit.slab(15.4, -3.2, -43, 16, -0.02, 9, '#7a766c');
  flat.slab(-44, 0, 8.45, 16, 0.015, 8.8, '#d8b020');
  for (const x of [-12, -5, 2, 9, 14.6]) { kit.cyl([x, 0.3, 7.9], 0.17, 0.6, '#2a2a2c', { segments: 10 }); kit.sphere([x, 0.6, 7.9], 0.2, '#2a2a2c', { segments: 10 }); }
  for (const x of [-9, -2, 5, 12]) kit.torus([x, -0.55, 9.18], 0.36, 0.12, '#141414');

  // The boats in, tied up along the quay; a ferry out on the water.
  const boats = [boat(GFX, 'skiff', -6, 11.6, { yaw: Math.PI / 2, y: -1.4 }), boat(GFX, 'skiff', 5.5, 12.2, { yaw: Math.PI / 2 + 0.12, y: -1.4 }), boat(GFX, 'skiff', 18.5, 2, { yaw: 0.1, y: -1.4 })];
  boats.push(boat(GFX, 'ferry', -34, 74, { yaw: 1.2, y: -1.4, w: 7, d: 26 }));
  for (const b of boats) add(b.group);
  live.push((dt, time) => boats.forEach((b, i) => b.live(time + i * 1.3)));
  wire(kit, [-5, 0.55, 7.9], [-6.2, -0.6, 10.8], 0.2, '#c8b890');
  wire(kit, [9, 0.55, 7.9], [6, -0.6, 11.2], 0.2, '#c8b890');

  // The town along the quay, fronts to the water; the row behind it; the fishery at the end.
  const row = [['machiya', 2], ['machiya', 0], ['izakaya', 0], ['machiya', 1], ['konbini', 0]];
  row.forEach(([type, variant], i) => stamps.building(type, -36 + i * 9, -15, { variant }));
  [['danchi', 0, -24], ['machiya', 3, -10], ['machiya', 1, 0], ['danchi', 1, 12]].forEach(([type, variant, x]) => stamps.building(type, x, -28, { variant }));
  stamps.building('fishery', 11, -17, { variant: 0 });
  // The breakwater out to the lighthouse.
  kit.slab(24, -3.2, -20, 28, 0.3, 58, '#8a867c');
  const r = rng(11);
  for (let z = -18; z < 58; z += 1.6) for (const side of [-1, 1]) kit.box([26 + side * 2.4, -0.2 + r() * 0.3, z + r()], [1.2, 1, 1.2], '#9a968a', { rot: [r() * 0.8, r() * 3, r() * 0.8] });
  stamps.building('lighthouse', 26, 62, { yaw: Math.PI, scale: 6, y: 0.3 });

  // His father's shop: the floats hung across the front, orange, the second house along.
  floats(kit, -31, -24, 2.6, -10.6, { count: 9 });
  floats(kit, -30, -25, 1.9, -10.6, { count: 6, color: '#2a8ac8' });
  kit.box([-27, 0.45, -9.8], [2.2, 0.9, 0.8], '#6a4a2a');
  for (let i = 0; i < 6; i++) kit.sphere([-27.8 + i * 0.32, 1.02, -9.8], 0.13, i % 2 ? ORANGE : '#f0e8d8', { finish: 'shiny' });
  add(sign(GFX, ['大城浮玉店'], 0.6, 2.2, [-23.6, 2.4, -10.9], { paper: '#f0e6d0', ink: '#2a1a10' }));

  // The izakaya's lanterns, the street lamps, the vending machine, a yatai, the crates and the nets.
  for (const dx of [-2.2, 2.2]) lamp(paperLantern(kit, -18 + dx, 2.7, -10.7), '#ff7040', { power: 2.2, reach: 7, flicker: 0.15 });
  for (const x of [-32, -20, -8, 4]) lamp(streetLamp(kit, x, -9.2, { yaw: 0 }), '#ffc080', { power: 3.2, reach: 13 });
  lamp(streetLamp(kit, 14.6, 6.5, { yaw: -Math.PI / 2 }), '#ffc080', { power: 3, reach: 13 });
  add(prop(GFX, 'vending', -4.6, -10.4, {}).group);
  lamp([-4.6, 1.2, -9.6], '#e8f4ff', { power: 1.4, reach: 5, flicker: 0.03 });
  add(prop(GFX, 'stall', 8.5, -6.5, { yaw: -0.5 }).group);
  crates(kit, -8.5, 5.6, { count: 5 });
  crates(kit, 10.5, 3.2, { yaw: 0.5, count: 3 });
  crates(kit, -15.5, 6.6, { yaw: -0.2, count: 4, color: '#c84a3a' });
  netPile(kit, 12.5, 6.2);
  netPile(kit, -20, 6.8, { color: '#4a5a8a' });
  add(prop(GFX, 'bench', -12.5, -8.6, { yaw: 0 }).group);
  // The trees behind the town, and the hills (the ocean's sky has the rest).
  for (const [x, z, s, kind] of [[-42, -8, 8, 'pine'], [-36, -36, 9, 'fukugi'], [-16, -38, 10, 'banyan'], [4, -38, 9, 'fukugi'], [20, -34, 8, 'pine'], [18, -8, 7, 'pine']]) stamps.tree(kind, x, z, { size: s, seed: x, yaw: x });
}

// ———————————————————————————————————————————————— 2. the dojo

/** Where along the dojo's side walls its doors are. */
/**
 * The dojo's doors: in the side walls at `z` (between a post and the makiwara), and in the front at `x` (between two
 * posts). (A wall's door is placed along it as seen from inside: the left wall runs toward -z, the front toward -x.)
 */
const DOJO_DOOR = Object.freeze({ z: 0.9, x: -1.75 });

function dojo({ GFX, kit, flat, stamps, add, lamp }) {
  const W = 14, D = 12, H = 4.4;
  add(plane(GFX, floorMaterial(GFX, 'planks', { repeat: 7, color: '#d8b888', roughness: 0.55 }), W, D));
  const timberWall = wallMaterial(GFX, 'timber', { repeat: [4, 1], color: '#c8a880' });
  const shojiWall = wallMaterial(GFX, 'shoji', { repeat: [7, 1], color: '#fff4e0', emissive: new GFX.Color('#ffe0b0'), emissiveIntensity: 0.32 });
  // Doors in the side walls (between the makiwara on the left) and the front: where the story's people come and go.
  add(room(GFX, { w: W, d: D, h: H, materials: [timberWall, shojiWall, shojiWall, timberWall], ceiling: floorMaterial(GFX, 'planks', { repeat: 5, color: '#6a4a30' }),
    doors: { left: [{ at: -DOJO_DOOR.z, width: 1.1, height: 2.2 }], right: [{ at: DOJO_DOOR.z, width: 1.1, height: 2.2 }], front: [{ at: -DOJO_DOOR.x, width: 1.3, height: 2.2 }] } }));
  // Outside each door, the veranda boards it opens on: whoever comes in or goes out walks on them, not on nothing.
  for (const [x0, z0, x1, z1] of [
    // (The left wall's doors are measured along it the other way: its door is at +z, where 'enter-left' is.)
    [-W / 2 - 2.4, DOJO_DOOR.z - 1.3, -W / 2, DOJO_DOOR.z + 1.3],
    [W / 2, DOJO_DOOR.z - 1.3, W / 2 + 2.4, DOJO_DOOR.z + 1.3],
    [DOJO_DOOR.x - 1.4, D / 2, DOJO_DOOR.x + 1.4, D / 2 + 2.4],
  ]) {
    kit.slab(x0, -0.6, z0, x1, -0.005, z1, '#9a7650');
    for (const [x, z] of [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x0 + 0.1, z1 - 0.1], [x1 - 0.1, z1 - 0.1]]) kit.box([x, -0.9, z], [0.16, 0.8, 0.16], '#5a3a22');
  }
  // The ceiling's beams and the posts along the walls.
  for (let z = -D / 2 + 1; z < D / 2; z += 2) flat.box([0, H - 0.18, z], [W, 0.26, 0.2], '#4a3220');
  for (const x of [-W / 2 + 0.12, W / 2 - 0.12]) for (let z = -D / 2 + 0.12; z <= D / 2; z += D / 3 - 0.08) kit.box([x, H / 2, z], [0.22, H, 0.22], '#5a3a22');
  for (const z of [-D / 2 + 0.12, D / 2 - 0.12]) for (const x of [-W / 4, 0, W / 4]) kit.box([x, H / 2, z], [0.22, H, 0.22], '#5a3a22');

  // The kamiza, the place of honor on the back wall: the shelf and its little shrine, the scroll, the founder's portrait.
  const back = -D / 2 + 0.05;
  kit.box([0, 2.55, back + 0.22], [2.4, 0.08, 0.44], '#4a2e18');
  kit.box([0, 2.85, back + 0.22], [0.72, 0.52, 0.32], '#d8b880');
  kit.cone([0, 3.24, back + 0.22], 0.56, 0.32, '#3a2a1a', { segments: 4, rot: [0, Math.PI / 4, 0] });
  for (const dx of [-0.75, 0.75]) kit.cyl([dx, 2.75, back + 0.2], 0.08, 0.32, '#3a6a3a', { segments: 8 });
  add(sign(GFX, ['空手道'], 0.7, 1.9, [-2.4, 1.85, back + 0.02], { paper: '#f0e8d4', ink: '#141010' }));
  add(sign(GFX, ['一撃必殺'], 0.6, 1.9, [2.4, 1.85, back + 0.02], { paper: '#f0e8d4', ink: '#141010' }));
  kit.box([-2.4, 2.86, back + 0.04], [0.82, 0.05, 0.05], '#3a2a1a');
  kit.box([2.4, 2.86, back + 0.04], [0.72, 0.05, 0.05], '#3a2a1a');
  kit.box([1.2, 2.0, back + 0.03], [0.5, 0.62, 0.04], '#2a1a10');
  kit.box([1.2, 2.0, back + 0.05], [0.4, 0.5, 0.02], '#8a8070');
  // The name plaques, every student who ever trained here, along the back wall.
  const r = rng(4);
  for (let i = 0; i < 16; i++) {
    const x = 3.6 + (i % 8) * 0.34, y = 2.55 - Math.floor(i / 8) * 0.52;
    kit.box([x, y, back + 0.03], [0.26, 0.46, 0.03], '#e8d8b0');
    for (let k = 0; k < 3; k++) kit.box([x, y + 0.14 - k * 0.12, back + 0.05], [0.06, 0.08 * (0.6 + r() * 0.5), 0.01], '#1a1410');
  }
  for (let i = 0; i < 8; i++) kit.box([-6.2 + i * 0.34, 2.55, back + 0.03], [0.26, 0.46, 0.03], '#e8d8b0');

  // The makiwara along the left wall, the weights and jars for hojo undo, the drum in the corner.
  for (const z of [-3, 0, 3]) makiwara(kit, -6.35, z, { yaw: Math.PI / 2 });
  for (const [z, s] of [[4.3, 1], [4.85, 0.9], [5.35, 1.05]]) {
    kit.cyl([-6.4, 0.24 * s, z], [0.13 * s, 0.17 * s], 0.48 * s, '#8a5a38', { segments: 12 });
    kit.cyl([-6.4, 0.5 * s, z], 0.1 * s, 0.06, '#6a4228', { segments: 12 });
  }
  for (const z of [-5.2, -4.7]) { kit.cyl([-6.2, 0.08, z], 0.13, 0.16, '#7a7a74', { segments: 12 }); kit.cyl([-6.2, 0.36, z], 0.025, 0.55, '#8a6a40', { segments: 6 }); }
  add(prop(GFX, 'taiko', 5.6, -4.6, { yaw: -0.6 }).group);
  // A bench by the door, a row of folded gis.
  kit.box([4, 0.22, 5.3], [3, 0.08, 0.5], '#6a4a2a');
  for (const x of [3, 3.6, 4.2]) kit.box([x, 0.33, 5.3], [0.42, 0.14, 0.34], '#efece3');
  kit.box([4.8, 0.33, 5.3], [0.42, 0.14, 0.34], '#efece3');
  kit.box([4.8, 0.41, 5.3], [0.44, 0.03, 0.06], '#141210');

  // The lamps hung from the beams: paper, warm.
  for (const x of [-3.4, 3.4]) for (const z of [-2.6, 2.6]) {
    flat.beam([x, H - 0.3, z], [x, 3.35, z], 0.01, '#141210');
    lamp(paperLantern(flat, x, 3.1, z, { color: '#fff0d0', size: 0.9 }), '#ffe0b0', { power: 2.2, reach: 9, flicker: 0.04 });
  }
}

// ———————————————————————————————————————————————— 3. the tournament hall

/** The aisle through the hall's left and right stands: about z, and half as wide. */
const HALL_AISLE = Object.freeze({ z: 0.6, half: 0.9 });

function hall({ GFX, kit, flat, add, lamp }) {
  const W = 38, H = 13;
  add(plane(GFX, woodMaterial(GFX, 'maple', 'lacquered', { repeat: 10 }), W, W));
  add(plane(GFX, floorMaterial(GFX, 'tatami', { repeat: 5, color: '#5a82d0', roughness: 0.8 }), 10, 10, { y: 0.012 }));
  add(plane(GFX, floorMaterial(GFX, 'tatami', { repeat: 6, color: '#d84a4a', roughness: 0.8 }), 11.4, 11.4, { y: 0.008 }));
  for (const x of [-1.2, 1.2]) flat.box([x, 0.016, 0], [0.5, 0.004, 0.08], '#ffffff');
  const walls = wallMaterial(GFX, 'stucco', { repeat: [6, 2], color: '#5a5450' });
  add(room(GFX, { w: W, d: W, h: H, materials: [walls, walls, walls, walls], ceiling: new GFX.MeshStandardMaterial({ name: 'hall ceiling', color: new GFX.Color('#16161c'), roughness: 1 }) }));
  // The roof's trusses.
  for (let x = -W / 2 + 3; x < W / 2; x += 6) flat.box([x, H - 0.5, 0], [0.4, 0.8, W], '#2a2a30');

  // The stands, four banks of five steps, meeting at the corners, the people sat along the front of each step
  // with their feet on the one below, and the barrier round the floor in front of them. Each bank's seats stop
  // short of the corner, where the next bank's begin.
  // The fighters come on from the left and the right through an aisle in the stands, a tunnel under them and a gap
  // in the barrier (the director's 'enter-left' and 'enter-right'), never out of the crowd.
  const r = rng(19), seats = [];
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2, c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (along, out, y) => [along * c + out * s, y, -along * s + out * c];
    // Where along this bank the aisle is (the left and right banks), if it has one.
    const aisle = side % 2 ? (side === 1 ? -HALL_AISLE.z : HALL_AISLE.z) : null;
    const spans = (end) => (aisle === null ? [[-end, end]] : [[-end, aisle - HALL_AISLE.half], [aisle + HALL_AISLE.half, end]]);
    for (let tier = 0; tier < 5; tier++) {
      const out = 9.6 + tier * 0.9, y = tier * 0.5;
      for (const [a, b] of spans(out + 0.45)) kit.box(at((a + b) / 2, out, y / 2 + 0.25), [b - a, y + 0.5, 0.9], tier % 2 ? '#3a3a44' : '#44444e', { rot: [0, yaw, 0] });
      const reach = out - 0.75, n = Math.floor((2 * reach) / 0.64);
      for (let k = 0; k <= n; k++) {
        if (r() < 0.1) continue;
        const along = -reach + (k * 2 * reach) / n + (r() - 0.5) * 0.08;
        if (aisle !== null && Math.abs(along - aisle) < HALL_AISLE.half + 0.3) continue;
        const [x, yy, z] = at(along, out - 0.22, y + 0.5);
        seats.push({ x, y: yy, z, yaw: yaw + Math.PI, bank: side });
      }
    }
    for (const [a, b] of spans(8.66)) flat.box(at((a + b) / 2, 8.6, 0.5), [b - a, 1, 0.12], '#c83a3a', { rot: [0, yaw, 0] });
    if (aisle !== null) {
      // The tunnel's mouth: a lintel over the aisle at the back of the stands, dark inside.
      kit.box(at(aisle, 13.9, 3.1), [2 * HALL_AISLE.half + 0.3, 0.5, 0.4], '#2a2a30', { rot: [0, yaw, 0] });
      kit.box(at(aisle, 14.2, 1.4), [2 * HALL_AISLE.half, 2.8, 0.1], '#0c0c10', { rot: [0, yaw, 0] });
    }
  }
  add(createCrowd(GFX, seats, { seed: 19 }));
  // The banners, the scoreboard, the judges' table with its flags.
  add(sign(GFX, ['全沖縄空手道選手権大会'], 16, 1.8, [0, 9.6, -W / 2 + 0.08], { w: 1600, h: 180, vertical: false, paper: '#f4efe4', ink: '#a81a1a', border: '#a81a1a' }));
  add(sign(GFX, ['ALL-OKINAWA KARATE CHAMPIONSHIP  1989'], 12, 1, [0, 9.6, W / 2 - 0.08], { yaw: Math.PI, w: 1200, h: 100, vertical: false, paper: '#14141c', ink: '#f0d060', font: 'bold "Arial Narrow",Arial,sans-serif' }));
  for (const [x, col] of [[-16, '#c83a3a'], [-10, '#f4efe4'], [10, '#f4efe4'], [16, '#3a64b0']]) {
    flat.box([x, 8.2, -W / 2 + 0.1], [1.6, 6, 0.04], col);
    // The gold hem, a little wider and lower than the banner: flush with it, their bottoms and sides would flicker.
    flat.box([x, 5.28, -W / 2 + 0.12], [1.64, 0.2, 0.04], '#d8b040');
  }
  kit.box([0, 6.2, W / 2 - 0.2], [5, 2.2, 0.3], '#101014');
  flat.box([-1.2, 6.2, W / 2 - 0.37], [2.2, 1.8, 0.02], '#d83a3a', { finish: 'glow' });
  flat.box([1.2, 6.2, W / 2 - 0.37], [2.2, 1.8, 0.02], '#3a6ad8', { finish: 'glow' });
  kit.box([0, 0.38, 7.4], [4.2, 0.76, 0.8], '#e8e4d8');
  kit.box([0, 0.78, 7.4], [4.3, 0.05, 0.9], '#3a2a1a');
  for (const x of [-1.4, 0, 1.4]) {
    kit.box([x, 0.24, 8.1], [0.48, 0.48, 0.48], '#3a3a44');
    kit.beam([x - 0.15, 0.82, 7.25], [x - 0.15, 1.2, 7.25], 0.012, '#8a6a40');
    kit.box([x - 0.15, 1.28, 7.25], [0.02, 0.16, 0.22], '#d83a3a');
    kit.beam([x + 0.15, 0.82, 7.25], [x + 0.15, 1.2, 7.25], 0.012, '#8a6a40');
    kit.box([x + 0.15, 1.28, 7.25], [0.02, 0.16, 0.22], '#f4f4f4');
  }
  // The lights over the mat.
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    flat.cyl([x, H - 1.3, z], 0.7, 0.2, '#fffef0', { finish: 'glow', segments: 20 });
    lamp([x * 0.7, 7.5, z * 0.7], '#fff8e8', { power: 5, reach: 16, flicker: 0 });
  }
}

// ———————————————————————————————————————————————— 4. the Tokyo alley

function alley({ GFX, kit, flat, stamps, add, lamp, live }) {
  add(plane(GFX, floorMaterial(GFX, 'asphalt', { repeat: 22, color: '#5a5a68', roughness: 0.3, metalness: 0.25 }), 96, 44));
  flat.slab(-48, 0, -7.4, 48, 0.012, -6.9, '#3a3a40');
  flat.slab(-48, 0, 6.9, 48, 0.012, 7.4, '#3a3a40');
  const r = rng(23);
  const A = ['izakaya', 'machiya', 'konbini', 'izakaya', 'machiya', 'izakaya', 'machiya', 'konbini', 'izakaya'];
  const B = ['machiya', 'izakaya', 'machiya', 'izakaya', 'konbini', 'machiya', 'izakaya', 'machiya', 'izakaya'];
  const NEON = ['#ff3a8a', '#3ad8ff', '#ffd23a', '#ff4a3a', '#7aff6a', '#c86aff'];
  const blink = createKit(GFX);
  const signs = (x, front, dir, i) => {
    // A tall sign standing out from the front, and a band over the door, in neon.
    const col = NEON[(i * 7 + (dir > 0 ? 0 : 3)) % NEON.length], col2 = NEON[(i * 5 + 1) % NEON.length];
    const k = i % 4 === 1 ? blink : flat;
    k.box([x + 2.6, 3.8, front + dir * 0.55], [0.12, 2.6, 0.7], '#141418');
    k.box([x + 2.6, 3.8, front + dir * 0.55], [0.16, 2.4, 0.6], col, { finish: 'glow' });
    flat.box([x - 0.6, 2.75, front + dir * 0.12], [2.8, 0.42, 0.06], col2, { finish: 'glow' });
    lamp([x + 2.6, 3.4, front + dir * 1.4], col, { power: 1.8, reach: 8, flicker: 0.12 });
    // Air conditioners up the front.
    for (let n = 0; n < 2; n++) kit.box([x - 2.6 + r() * 1.2, 3.6 + n * 1.3 + r() * 0.3, front + dir * 0.22], [0.8, 0.56, 0.3], '#c8c8c4');
  };
  A.forEach((type, i) => { const x = -36 + i * 9; stamps.building(type, x, -11, { variant: i % 4, library: true }); signs(x, -7, 1, i); });
  B.forEach((type, i) => { const x = -36 + i * 9; stamps.building(type, x, 11, { yaw: Math.PI, variant: (i + 2) % 4, library: true }); signs(x, 7, -1, i + 9); });
  // The towers behind, the city going up.
  for (let i = 0; i < 7; i++) {
    stamps.building('neontower', -36 + i * 12 + (r() - 0.5) * 4, -24 - r() * 6, { variant: i % 3 });
    stamps.building('neontower', -30 + i * 12 + (r() - 0.5) * 4, 24 + r() * 6, { yaw: Math.PI, variant: (i + 1) % 3 });
  }
  for (const x of [-24, 0, 24]) { stamps.building('danchi', x, -38, {}); stamps.building('danchi', x + 12, 38, { yaw: Math.PI }); }
  // The poles and the wires strung across, the way Tokyo does it.
  const poles = [];
  for (let x = -40; x <= 40; x += 10) poles.push([utilityPole(kit, x, -6.4), utilityPole(kit, x + 5, 6.4)]);
  for (let i = 0; i < poles.length; i++) {
    const [a, b] = poles[i];
    wire(kit, a[1], b[0], 0.6);
    wire(kit, a[3], b[2], 0.4);
    if (poles[i + 1]) { wire(kit, a[0], poles[i + 1][0][0], 0.5); wire(kit, b[1], poles[i + 1][1][1], 0.5); wire(kit, a[2], poles[i + 1][0][2], 0.4); }
  }
  // The izakaya lanterns, red.
  A.forEach((type, i) => { if (type === 'izakaya') for (const dx of [-2, 2]) lamp(paperLantern(flat, -36 + i * 9 + dx, 2.4, -6.7, { color: '#ff3a2a' }), '#ff5030', { power: 1.8, reach: 7, flicker: 0.15 }); });
  B.forEach((type, i) => { if (type === 'izakaya') for (const dx of [-2, 2]) lamp(paperLantern(flat, -36 + i * 9 + dx, 2.4, 6.7, { color: '#ff3a2a' }), '#ff5030', { power: 1.8, reach: 7, flicker: 0.15 }); });
  // The vending machines, glowing, and a yatai, and what the night leaves out.
  for (const [x, z, yaw] of [[-5.2, -6.3, 0], [-4.2, -6.3, 0], [7.4, 6.3, Math.PI], [-16, 6.3, Math.PI], [19, -6.3, 0]]) {
    add(prop(GFX, 'vending', x, z, { yaw }).group);
    lamp([x, 1.2, z + Math.cos(yaw) * 0.9], '#e0f0ff', { power: 1.6, reach: 6, flicker: 0.02 });
  }
  add(prop(GFX, 'stall', 12, -4.4, { yaw: 0.3 }).group);
  for (const [x, z] of [[-9, -6.2], [-8.4, -6.5], [3, 6.3], [26, -6.4]]) kit.sphere([x, 0.3, z], 0.34, '#141418', { finish: 'shiny', scale: [1, 0.85, 1] });
  for (const [x, z] of [[14.5, 6.2], [-22, -6.2]]) crates(kit, x, z, { count: 3, color: '#d8b020' });
  // Every fourth sign is on the blink, the way a cheap neon tube goes.
  const blinking = add(blink.build({ name: 'alley blink', castShadow: false }));
  live.push((dt, time) => { blinking.visible = Math.sin(time * 9.1) * Math.sin(time * 2.3) > -0.55; });
}

// ———————————————————————————————————————————————— 5. the rooftop

function rooftop({ GFX, kit, flat, stamps, add, lamp, live }) {
  const S = 9;
  add(plane(GFX, floorMaterial(GFX, 'concrete', { repeat: 6, color: '#8a8a92', roughness: 0.35, metalness: 0.1 }), 2 * S, 2 * S));
  // The parapet and the rail along it.
  for (const [x0, z0, x1, z1] of [[-S, -S, S, -S + 0.3], [-S, S - 0.3, S, S], [-S, -S, -S + 0.3, S], [S - 0.3, -S, S, S]]) kit.slab(x0, 0, z0, x1, 1.0, z1, '#6a6a72');
  for (let a = -S + 0.4; a <= S - 0.4; a += 1.6) for (const [x, z] of [[a, -S + 0.15], [a, S - 0.15], [-S + 0.15, a], [S - 0.15, a]]) kit.cyl([x, 1.25, z], 0.03, 0.5, '#9a9aa4', { segments: 6 });
  for (const [a, b] of [[[-S + 0.15, 1.5, -S + 0.15], [S - 0.15, 1.5, -S + 0.15]], [[-S + 0.15, 1.5, S - 0.15], [S - 0.15, 1.5, S - 0.15]], [[-S + 0.15, 1.5, -S + 0.15], [-S + 0.15, 1.5, S - 0.15]], [[S - 0.15, 1.5, -S + 0.15], [S - 0.15, 1.5, S - 0.15]]]) kit.beam(a, b, 0.035, '#9a9aa4');
  // The stair hut, its door and the club's sign over it.
  kit.slab(-7.6, 0, -7.6, -4.2, 3.0, -4.6, '#7a7a82');
  kit.box([-5.9, 1.05, -4.56], [1.0, 2.1, 0.06], '#2a2420');
  flat.box([-5.9, 2.45, -4.5], [1.9, 0.46, 0.08], '#ff3a8a', { finish: 'glow' });
  add(sign(GFX, ['CLUB KURODA'], 1.8, 0.4, [-5.9, 2.45, -4.45], { w: 512, h: 112, vertical: false, paper: '#ff3a8a', ink: '#fff0f8', font: 'bold italic "Arial Black",Arial,sans-serif', glow: true }));
  lamp([-5.9, 2.6, -3.6], '#ff4a9a', { power: 2.2, reach: 8, flicker: 0.1 });
  kit.box([-5.9, 2.95, -4.4], [0.4, 0.15, 0.3], '#3a3a3e');
  lamp([-5.9, 2.8, -3.9], '#fff4e0', { power: 1.8, reach: 9, flicker: 0.02 });
  // The water tank, the air conditioners, the mast with its light.
  stamps.building('watertower', 6, -6, { scale: 3 });
  for (const [x, z] of [[6.4, 3.6], [7.4, 3.6], [6.4, 5.2], [7.4, 5.2]]) { kit.box([x, 0.5, z], [0.9, 1, 1.4], '#c8c8c8'); flat.cyl([x, 1.01, z], 0.36, 0.02, '#2a2a2c', { segments: 16 }); }
  kit.beam([6.9, 1, 4.4], [6.9, 1, 8.6], 0.08, '#8a8a8a');
  kit.cyl([-7, 4, 6.5], [0.05, 0.12], 8, '#8a8a90', { segments: 8 });
  const mast = createKit(GFX);
  mast.sphere([-7, 8.1, 6.5], 0.12, '#ff2a1a', { finish: 'glow' });
  const mastGroup = add(mast.build({ name: 'mast light', castShadow: false }));
  // The billboard over the back edge, lit.
  for (const x of [-4.5, 4.5]) kit.beam([x, 1, -8.6], [x, 7.6, -8.6], 0.12, '#4a4a52');
  kit.slab(-5.4, 3.4, -8.9, 5.4, 7.8, -8.7, '#2a2a30');
  add(sign(GFX, ['KURODA PROMOTIONS', '黒田興業'], 10.4, 4.0, [0, 5.6, -8.62], { w: 1024, h: 400, vertical: false, paper: '#14081a', ink: '#ff5ab0', font: 'bold "Arial Black",Arial,sans-serif', glow: true }));
  lamp([0, 4.6, -6.6], '#ff5ab0', { power: 3.5, reach: 14, flicker: 0.05 });
  lamp([5, 6, 6], '#3ad8ff', { power: 1.5, reach: 12, flicker: 0.05 });

  // The city below: towers coming up out of the rain, the streets glowing between them.
  const r = rng(31), Y = -30;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.2, d = 22 + r() * 40;
    stamps.building('neontower', Math.sin(a) * d, Math.cos(a) * d, { y: Y + r() * 4, variant: i % 3, yaw: -a + Math.PI });
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = 30 + r() * 50;
    stamps.building(r() < 0.5 ? 'danchi' : 'konbini', Math.sin(a) * d, Math.cos(a) * d, { y: Y + 8 + r() * 6, scale: 6, yaw: r() * 6 });
  }
  add(plane(GFX, new GFX.MeshStandardMaterial({ name: 'city floor', color: new GFX.Color('#14121a'), roughness: 0.6 }), 400, 400, { y: Y }));
  for (let k = -5; k <= 5; k++) {
    flat.box([k * 16, Y + 0.05, 0], [0.6, 0.1, 360], '#ffb040', { finish: 'glow' });
    flat.box([0, Y + 0.05, k * 16], [360, 0.1, 0.6], '#ffb040', { finish: 'glow' });
  }
  live.push((dt, time) => { mastGroup.visible = Math.sin(time * 3) > 0.2; });
}

// ———————————————————————————————————————————————— 6. the forest

function forest({ GFX, kit, flat, stamps, add, lamp, live }) {
  add(plane(GFX, floorMaterial(GFX, 'grass', { repeat: 30, color: '#7a9a5a' }), 120, 120));
  const clearing = new GFX.Mesh(new GFX.CircleGeometry(7.5, 48), floorMaterial(GFX, 'dirt', { repeat: 5, color: '#9a8058' }));
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = 0.01;
  clearing.receiveShadow = true;
  add(clearing);
  const r = rng(41);
  // The trees all round, close, except where the waterfall is: the Yanbaru's itajii, and here and there further
  // back a banyan.
  for (let i = 0; i < 54; i++) {
    const a = r() * Math.PI * 2, d = 10 + r() * 26;
    const toFall = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)));
    const size = 8 + r() * 7, yaw = r() * 6;
    if (toFall < 0.55 && d < 24) continue;
    const kind = i % 6 === 0 && d > 18 ? 'banyan' : 'itajii';
    stamps.tree(kind, Math.sin(a) * d, Math.cos(a) * d, { size: kind === 'banyan' ? Math.min(size, 10) : size, seed: i, yaw });
  }
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = 8.5 + r() * 7;
    stamps.tree('boulder', Math.sin(a) * d, Math.cos(a) * d, { size: 1 + r() * 2, seed: i % 4, yaw: r() * 6 });
  }
  // The cliff and the waterfall coming down it, the pool at its foot.
  const cliff = wallMaterial(GFX, 'cliff', { repeat: [3, 2], color: '#9a9488' });
  for (const [x, y, z, w, h, d, yaw] of [[0, 6.5, -17.5, 20, 13, 4, 0], [-11, 5, -14.5, 8, 10, 4, 0.6], [11, 5.5, -14.5, 8, 11, 4, -0.6], [0, 13.5, -19, 26, 3, 6, 0]]) {
    const m = new GFX.Mesh(new GFX.BoxGeometry(w, h, d), cliff);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.castShadow = true;
    m.receiveShadow = true;
    add(m);
  }
  const water = fallingWater(GFX);
  add(plane(GFX, water, 2.8, 12.4, { x: 0, y: 6.4, z: -15.45, upright: true, receive: false }));
  live.push((dt) => { if (water.map) water.map.offset.y += dt * 0.9; });
  const pool = new GFX.Mesh(new GFX.CircleGeometry(3.4, 40), new GFX.MeshStandardMaterial({ name: 'pool', color: new GFX.Color('#2a5a62'), roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.88 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.03, -12.8);
  add(pool);
  kit.sphere([0, 0.08, -14.6], 1.2, '#f4f8f8', { scale: [1.4, 0.16, 0.6] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    stamps.tree('boulder', Math.sin(a) * 3.6, -12.8 + Math.cos(a) * 3.2, { size: 0.6 + r() * 0.6, seed: i % 4, yaw: a * 3 });
  }
  // The torii where the path comes in, and the lanterns along it.
  torii(kit, 0, 10.5, { size: 1.05 });
  for (const z of [8.4, 12.6]) for (const x of [-2.4, 2.4]) lamp(stoneLantern(kit, x, z, { lit: '#ffb060' }), '#ffb070', { power: 1.3, reach: 6, flicker: 0.2 });
  flat.slab(-1, 0, 8, 1, 0.02, 30, '#a89068');
  // The hermit's hut, raised off the ground, thatched.
  const hx = -10.5, hz = -3.5;
  kit.box([hx, 0.55, hz], [3.2, 0.12, 3.2], '#6a4a2a');
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) kit.cyl([hx + dx, 1.3, hz + dz], 0.09, 2.6, '#4a3420', { segments: 8 });
  kit.box([hx, 1.55, hz - 1.5], [3.0, 1.9, 0.08], '#8a6a40');
  kit.box([hx - 1.5, 1.55, hz], [0.08, 1.9, 3.0], '#8a6a40');
  kit.cone([hx, 3.4, hz], 2.75, 1.9, '#9a8452', { segments: 4, rot: [0, Math.PI / 4, 0] });
  kit.box([hx + 2.2, 0.3, hz + 0.4], [1, 0.12, 0.5], '#6a4a2a');
  makiwara(kit, hx + 3.6, hz + 2.6, { yaw: Math.PI / 2 + 0.5 });
  // The utaki: the sacred stones, an offering bowl.
  for (const [x, z, s] of [[8.8, -5.2, 0.9], [9.4, -4.4, 0.6], [8.2, -4.3, 0.5]]) stamps.tree('boulder', x, z, { size: s, seed: 1, yaw: s * 9 });
  kit.cyl([8.6, 0.08, -3.6], [0.22, 0.16], 0.16, '#d8d0c0', { segments: 12 });
  lamp([0, 2, -11], '#e8f4ff', { power: 0.8, reach: 8, flicker: 0 });
}

// ———————————————————————————————————————————————— 7. home

function home({ GFX, kit, flat, stamps, add, lamp }) {
  add(plane(GFX, floorMaterial(GFX, 'sand', { repeat: 14, color: '#e0d4b8' }), 64, 44, { z: -10 }));
  // The bluff's edge and the sea wall, the sea well below.
  kit.slab(-32, -4, 11.6, 32, 0.6, 12.4, '#c8bca0');
  kit.slab(-32, -4, 12.4, 32, -0.02, 14, '#b0a488');
  // The dojo: a big old house, its veranda along the front, the floats hung from the eave in his father's orange.
  stamps.building('machiya', 0, -13.5, { scale: 5.6, variant: 1 });
  kit.slab(-5.4, 0, -8.4, 5.4, 0.48, -7.0, '#8a6440');
  for (const x of [-5.2, -1.8, 1.8, 5.2]) kit.box([x, 1.8, -7.1], [0.16, 2.8, 0.16], '#5a3a22');
  floats(kit, -5.2, 5.2, 3.0, -7.1, { count: 13 });
  add(sign(GFX, ['大城道場'], 0.5, 1.9, [-6.2, 1.5, -7.6], { paper: '#f4ecd8', ink: '#141010' }));
  kit.box([-6.2, 1.5, -7.66], [0.6, 2.0, 0.08], '#4a2e18');
  add(sign(GFX, ['開手'], 1.4, 0.7, [0, 3.7, -7.42], { w: 512, h: 256, vertical: false, paper: '#f4ecd8', ink: '#1a1410', size: 0.7, border: '#5a3a22' }));
  // The coral walls round the yard, the gate with its shisa, his and hers.
  coralWall(kit, -12.5, -18, -12.5, -1.6, { seed: 3 });
  coralWall(kit, -12.5, 2.6, -12.5, 11.4, { seed: 5 });
  coralWall(kit, 12.5, -18, 12.5, 11.4, { seed: 7 });
  for (const z of [-1.3, 2.3]) kit.box([-12.5, 0.9, z], [0.8, 1.8, 0.8], '#c8bca0');
  shisa(kit, -12.5, 1.8, -1.3, { yaw: -Math.PI / 2, open: true });
  shisa(kit, -12.5, 1.8, 2.3, { yaw: -Math.PI / 2, open: false });
  // The trees: fukugi along the walls, pines over the sea, the cherry in bloom by the veranda.
  for (let z = -16; z <= 8; z += 4) for (const x of [-15.5, 15.5]) stamps.tree('fukugi', x, x < 0 ? z : z + 2, { size: 8 + Math.abs(z % 3), seed: z / 4 + (x > 0 ? 1 : 0), yaw: z + x });
  for (const [x, z, s] of [[-14, 10.4, 7], [14.5, 10.2, 8], [22, 6, 9], [-24, 7, 8]]) stamps.tree('pine', x, z, { size: s, seed: Math.round(x) });
  stamps.tree('cherry', -8.6, -6.2, { size: 6, seed: 5 });
  stamps.tree('cherry', 8.8, -9, { size: 5.4, seed: 9 });
  // The lanterns along the path, the makiwara in the yard, a bench to watch the sea from.
  for (const x of [-3, 3]) lamp(stoneLantern(kit, x, -5.6, { lit: '#ffb060' }), '#ffa860', { power: 1.6, reach: 7, flicker: 0.2 });
  for (const x of [-3.6, 3.6]) lamp(paperLantern(kit, x, 2.9, -7.2, { color: ORANGE }), '#ff9a50', { power: 1.8, reach: 8, flicker: 0.12 });
  makiwara(kit, 8, -3.8, { yaw: -Math.PI / 2 });
  makiwara(kit, 8, -1.8, { yaw: -Math.PI / 2 });
  add(prop(GFX, 'bench', 0, 10.4, { yaw: Math.PI }).group);
  flat.slab(-13, 0, -0.6, -6, 0.015, 1.6, '#c8bca8');
}
