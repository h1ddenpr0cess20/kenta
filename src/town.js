import {
  createKit,
  prop,
  plane,
  floorMaterial,
  boat,
  torii,
  stoneLantern,
  paperLantern,
  makiwara,
  crates,
  floats,
} from './world.js';
import { bridges, inlet, houses, kilns, landmarks, trees, street, planters } from './island.js';

export function town({ GFX, kit, flat, stamps, add, lamp, live, sign }) {
  function ground(type, color, w, d, x, z, y, repeat) {
    add(
      plane(
        GFX,
        floorMaterial(GFX, type, { color, repeat: [(repeat * w) / Math.max(w, d), (repeat * d) / Math.max(w, d)] }),
        w,
        d,
        { x, z, y },
      ),
    );
  }
  // Two banks, split by a sea inlet. Keep the texel scale even on the long streets.
  kit.slab(-95, -3, -39, 95, -0.075, 30.8, '#766f61');
  kit.slab(-95, -3, -96, 95, -0.075, -47, '#888063');
  ground('grass', '#99b570', 190, 49, 0, -71.5, -0.04, 34);
  ground('grass', '#96ab65', 190, 41, 0, -18.5, -0.04, 34);
  ground('concrete', '#d8cbb6', 190, 32, 0, 15, -0.03, 35);
  ground('sand', '#efd099', 42, 14, 74, 24, -0.01, 10);
  ground('asphalt', '#847e7a', 190, 7, 0, 4, 0, 36);
  ground('dirt', '#e4c38d', 186, 9, 0, -15, 0, 30);
  ground('dirt', '#e5c393', 165, 5, 0, -65, 0, 24);
  ground('cobble', '#d7c5ac', 184, 4, 0, -32, 0, 30);
  for (const x of [-74, -54, -28, -16, 0, 17, 29, 54, 73]) {
    ground('concrete', '#d1bfaa', x === 0 ? 8 : 3, 34, x, 4, 0.006, 7);
  }
  // Paths meet the deck at the bank edges. Fit the boards to that exact span
  // so neither a paving overlay nor slivers of the dark support show through.
  const { north, south } = inlet;
  const boardCount = 28;
  const pitch = (south - north) / boardCount;
  const northPath = -78, southPath = -13;
  for (const x of bridges) {
    const width = x === 0 ? 5 : 4;
    ground('cobble', '#dbc5a5', width, southPath - south, x, (south + southPath) / 2, 0.01, 6);
    ground('cobble', '#dfcbb6', width, north - northPath, x, (north + northPath) / 2, 0.01, 6);
    // The support stops just short of the boards' ends, or its ends would lie in theirs.
    kit.box([x, -0.29, (north + south) / 2], [6.8, 0.54, south - north - 0.02], '#673520');
    for (let i = 0; i < boardCount; i++)
      kit.box([x, -0.04, north + (i + 0.5) * pitch], [6.75, 0.1, pitch], i % 2 ? '#b77148' : '#ab663f');
    rail(kit, x, north, south, 3.25);
  }
  // Leave an opening in the seawall for the lighthouse walk. The top of
  // the wall and the planks would otherwise occupy the same plane.
  const west = -78, east = -70, start = 31, end = 69;
  const walkX = (west + east) / 2;
  const width = east - west, length = end - start;
  kit.slab(-95, -2, 30.8, west, 0, 31.5, '#685f59');
  kit.slab(east, -2, 30.8, 95, 0, 31.5, '#685f59');
  kit.slab(west, -3, 30, east, -0.125, end, '#675e53');
  const planks = floorMaterial(GFX, 'planks', { color: '#c8915d', repeat: [(9 * width) / length, 9] });
  const deck = new GFX.Mesh(new GFX.BoxGeometry(width, 0.125, length), planks);
  deck.position.set(walkX, -0.0625, (start + end) / 2);
  deck.receiveShadow = true;
  add(deck);
  rail(kit, walkX, start, end, 3.55);
  for (let i = 0; i < 22; i++)
    for (const side of [-1, 1]) {
      stamps.tree('boulder', walkX + side * (4.6 + 0.5 * Math.cos(i)), start + i * 1.82, {
        size: 1.6 + (i % 3) * 0.22,
        y: -1.35,
        seed: i % 3,
        yaw: i,
      });
    }
  ground('planks', '#bd916a', 12, 8, -24, -15, 0.02, 5);
  ground('sand', '#dfc599', 12, 9, 30, -16, 0.02, 4);
  ground('planks', '#bb875e', 16, 9, -66, -65, 0.017, 6);
  ground('terracotta', '#d99776', 17, 10, 66, -65, 0.017, 6);
  ground('dirt', '#ca8b62', 18, 12, 74, -23, 0.012, 4);
  for (let x = -93; x < 93; x += 4) {
    if (x + 2 <= -3 || x >= 4) flat.slab(x, 0.012, 4, x + 2, 0.018, 4.1, '#eee0be');
  }
  for (let x = -3; x <= 3; x++) flat.slab(x, 0.012, 1, x + 0.63, 0.02, 7, '#efdfbc');
  for (const [i, [x, z, type]] of houses.entries()) {
    stamps.building(type, x, z, { variant: type === 'machiya' ? i % 4 : 0 });
    if (z === -5) {
      floats(kit, x - 3, x + 3, 2.9, z + 4.6, { count: 7, color: i % 2 ? '#b73e22' : '#efb970' });
      paperLantern(kit, x, 2.35, z + 4.6, { size: 1.35 });
      lamp([x, 2, z + 5], '#ffac59', { power: 4, reach: 5 });
    }
  }
  for (const [x, z, type, scale] of landmarks) stamps.building(type, x, z, { scale });
  for (const [i, [x, z, kind]] of trees.entries()) {
    stamps.tree(kind ?? (i % 3 ? 'cherry' : 'pine'), x, z, {
      size: kind === 'banyan' ? 11 : 6 + (i % 4),
      seed: i,
      yaw: i * 2.31,
    });
  }
  for (let i = -10; i <= 10; i++) {
    stamps.tree('pine', i * 9, -96, { size: 9 + Math.cos(i * 13) * 3, seed: i, yaw: i });
    stamps.tree('boulder', i * 10, -106, { size: 13 + 5 * Math.sin(i * 5), seed: i % 4, y: -4, yaw: i });
  }
  for (const z of [-56, -72]) torii(kit, 0, z);
  for (const z of [-32, -50, -60, -66, -75])
    for (const x of [-3.5, 3.5]) lamp(stoneLantern(kit, x, z), '#ffaa50', { power: 2.2, reach: 6 });
  for (const [x, z] of kilns) kiln(kit, x, z);
  // Hand-painted shop boards and market pennants.
  for (const [x, z, title, cloth] of [
    [-19, 13, 'OSHIRO  •  FLOATS', '#19516a'],
    [-9, 13, 'HAMASAKI  SOBA', '#953425'],
    [-23, -25, 'KINJO  DOJO', '#56372c'],
    [30, -25, 'OSHIRO  DOJO', '#ad5727'],
    [73, -6, 'RED  CLAY', '#963d26'],
    [60, -77, 'TEA  HOUSE', '#396556'],
    [-52, 12, 'BOATWORKS', '#215164'],
  ]) {
    const pub = [-9, 73, 60, -52].includes(x),
      y = pub ? 3.48 : 2.57;
    kit.box([x, y, z + 3.52], [3.36, 0.69, 0.18], '#442a23');
    add(
      sign(GFX, title, 3.22, 0.57, [x, y, z + 3.63], {
        w: 640,
        h: 112,
        vertical: false,
        paper: cloth,
        ink: '#ffe8b3',
        font: 'bold Georgia,serif',
      }),
    );
  }
  for (const x of [-74, -54, 0, 54, 73]) {
    for (const side of [-1, 1]) kit.cyl([x + side * 3.5, 2, 7.8], 0.065, 4, '#452f25');
    for (let n = -5; n <= 5; n++) {
      const y = 3.66 + 0.012 * n * n;
      kit.beam([x + 0.62 * n - 0.31, y, 7.8], [x + 0.62 * n + 0.31, y + 0.024 * n, 7.8], 0.018, '#3d2c26');
      kit.box([x + 0.62 * n, y - 0.23, 7.8], [0.44, 0.47, 0.03], ['#dc552a', '#fff0bf', '#266577'][(n + 6) % 3]);
    }
  }
  for (const [i, [x, z]] of planters.entries()) hibiscus(kit, x, z, i);
  for (const [kind, x, z] of street) {
    if (kind !== 'stall') add(prop(GFX, kind, x, z).group);
  }
  for (const x of [-6, -12, 17, 26]) {
    const z = x < 0 ? (x === -6 ? 18 : 19) : 1;
    const cloth = x === -6 || x === 26 ? '#213857' : '#954336';
    kit.box([x, 0.46, z], [3, 0.92, 1.35], '#71513f');
    // Vertical slats, a painted valance and paper price cards on the fruit trays.
    for (let j = -8; j <= 8; j++)
      kit.box([x + j * 0.172, 0.43, z + 0.684], [0.16, 0.83, 0.035], j % 3 ? '#a87149' : '#c08a5f');
    kit.box([x, 0.74, z + 0.716], [3.01, 0.32, 0.055], cloth);
    for (let j = -1; j <= 1; j++) {
      kit.box([x + j * 0.92, 0.74, z + 0.75], [0.53, 0.22, 0.025], '#f6dfa6');
      for (let k = -1; k <= 1; k++) kit.box([x + j * 0.92 + k * 0.113, 0.74, z + 0.77], [0.048, 0.11, 0.015], cloth);
    }
    kit.box([x, 0.94, z], [3.2, 0.09, 1.48], '#ddbc8e');
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) kit.cyl([x + side * 1.41, 1.26, z + end * 0.59], 0.049, 2.52, '#573426');
      kit.beam([x + side * 1.42, 2.34, z + 0.85], [x + side * 1.69, 2.34, z + 1.28], 0.025, '#4c3728');
      paperLantern(kit, x + side * 1.69, 2.01, z + 1.28, { size: 0.91, color: side > 0 ? '#ffb642' : '#ed492b' });
      kit.beam([x + side * 1.41, 2.4, z - 0.65], [x + side * 1.41, 2.4, z + 0.95], 0.05, '#573426');
    }
    for (let j = -4; j <= 4; j++) {
      kit.box([x + j * 0.39, 2.54, z], [0.39, 0.065, 2.02], j % 2 ? cloth : '#f0d7aa', { rot: [0.14, 0, 0] });
      kit.box([x + j * 0.39, 2.3, z + 1], [0.38, 0.27, 0.04], cloth);
    }
    for (let j = -4; j <= 4; j++) kit.box([x + j * 0.39, 2.22, z + 1.023], [0.38, 0.045, 0.01], '#e7bd80');
    for (let j = -3; j <= 3; j++)
      for (let k = 0; k < 3; k++)
        kit.sphere([x + j * 0.32, 1.12, z + 0.34 - k * 0.32], 0.15, k === 1 ? '#e7902a' : '#849636', { segments: 8 });
  }
  for (const x of [-3.6, 3.6]) {
    kit.cyl([x, 2, 19], 0.075, 4, '#543929');
    kit.cyl([x, 0.24, 19], 0.18, 0.48, '#77716b');
    paperLantern(kit, x, 3.38, 19, { size: 1.6 });
  }
  kit.box([0, 3.9, 19], [7.3, 0.075, 0.08], '#573727');
  floats(kit, -3.6, 3.6, 3.76, 19, { count: 13 });
  torii(kit, 0, -16);
  for (const x of [-4, 4]) stoneLantern(kit, x, -19);
  makiwara(kit, -21, -15);
  crates(kit, 32, 23);
  crates(kit, -33, 24);
  for (const x of [-38, -26, -16, -6, 4, 14, 24, 38]) {
    kit.cyl([x, 0.25, 30.65], 0.17, 0.5, '#29373d');
    kit.cyl([x, 0.52, 30.65], 0.23, 0.09, '#384954');
    kit.torus([x, -0.64, 31.54], 0.34, 0.11, '#181f24');
  }
  for (const x of [-18, -7, 14]) {
    crates(kit, x, 25, { count: 5, color: '#2c7284' });
    kit.sphere([x - 0.26, 1.04, 25], 0.13, '#db5a22');
  }
  for (const x of [-36, -29]) kit.cyl([x, 1.46, 18], 0.05, 2.92, '#70472f');
  floats(kit, -36, -29, 2.7, 18);
  flat.slab(east, 0, 30.4, 94, 0.015, 30.75, '#d09b36');
  // Drain covers, painted safety line and hawsers at the working edge.
  for (let x = -93; x < 54; x += 6) {
    flat.box([x, 0.008, 21.8], [0.88, 0.02, 0.31], '#635d54');
    for (let n = -4; n <= 4; n++) flat.box([x + n * 0.09, 0.021, 21.8], [0.035, 0.012, 0.25], '#2d383d');
  }
  const moored = new Map([
    [-26, -29],
    [-16, -14],
    [4, 6],
    [14, 10],
    [24, 28],
    [38, 36],
  ]);
  for (const x of [-38, -26, -16, -6, 4, 14, 24, 38]) {
    kit.torus([x, 0.12, 30.65], 0.24, 0.055, '#caa978', { rot: [Math.PI / 2, 0, 0] });
    if (moored.has(x)) kit.beam([x, 0.35, 30.65], [moored.get(x), -0.68, x > 20 ? 38 : 34], 0.032, '#ab8967');
  }
  for (const x of [-86, -63, -51, -31, -12, 8, 32, 69]) {
    const b = boat(GFX, x === 32 ? 'ferry' : 'skiff', x, x === 32 ? 39 : 34, { yaw: 1.57, y: -1.4 });
    add(b.group);
    live.push((dt, t) => b.live(t + x));
  }
  // Each ending is built once. Restoring a save or restarting toggles the same scenery.
  const garlands = {};
  for (const [name, z] of [
    ['quay', 27],
    ['bridge', -43],
  ]) {
    const frame = createKit(GFX);
    for (const side of [-1, 1]) frame.cyl([side * 3.25, 1.98, z], 0.067, 4, '#533523');
    for (let i = 0; i < 6; i++) {
      const x = i - 2.5,
        y = 3.14 + 0.066 * x * x;
      frame.beam([x - 0.5, y + 0.38 - 0.066 * x, z], [x + 0.5, y + 0.38 + 0.066 * x, z], 0.025, '#342920');
      paperLantern(frame, x, y, z, { size: 1.12, color: i % 2 ? '#ffb839' : '#ff5228' });
    }
    garlands[name] = add(frame.build({ name: 'Night boats • ' + name }));
    garlands[name].visible = false;
  }
  const marker = createKit(GFX);
  paperLantern(marker, 0, 0.8, 0, { color: '#e6aeff', size: 0.86 });
  marker.cyl([0, 0.27, 0], 0.045, 0.54, '#553728');
  marker.cyl([0, 0.055, 0], 0.22, 0.11, '#816950');
  const clue = add(marker.build({ name: 'Night boats • clue' }));
  return {
    dressTown(ending, task) {
      clue.visible = !!task && !task.person;
      if (clue.visible) clue.position.set(task.x, 0, task.z);
      for (const [id, frame] of Object.entries(garlands)) frame.visible = ending === id;
    },
  };
}

function rail(kit, x, start, end, width) {
  for (const side of [-1, 1]) {
    const X = x + width * side;
    for (let z = start; z <= end; z += 2) {
      kit.box([X, 0.49, z], [0.17, 1.1, 0.17], '#a6351d');
      kit.box([X, 1.06, z], [0.22, 0.1, 0.22], '#332726');
      if (z === start || z === end) paperLantern(kit, X, 1.42, z, { size: 0.92, color: '#ffad52' });
    }
    for (const y of [0.34, 0.88]) kit.beam([X, y, start], [X, y, end], 0.065, '#b44127');
  }
}

function kiln(kit, x, z) {
  kit.sphere([x, 0, z], 2, '#a4502f', { scale: [1, 1.3, 1], segments: 16 });
  kit.cyl([x, 2.9, z], [0.46, 0.72], 2, '#8b442e');
  for (let i = 0; i < 5; i++) kit.cyl([x, 2.6 + i * 0.32, z], 0.67 - i * 0.04, 0.07, '#d08751');
  kit.box([x, 0.42, z + 1.87], [1.38, 0.85, 0.3], '#352223');
  kit.box([x, 0.29, z + 2.04], [1.08, 0.48, 0.04], '#ff9737', { finish: 'glow' });
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.34;
    kit.box([x + 0.77 * Math.sin(a), 0.74 + 0.77 * Math.cos(a), z + 1.85], [0.24, 0.34, 0.42], '#dea26b', {
      rot: [0, 0, -a],
    });
  }
}

function hibiscus(kit, x, z, seed) {
  const glaze = seed % 2 ? '#1b6971' : '#b1502e';
  kit.cyl([x, 0.24, z], [0.34, 0.22], 0.48, glaze, { segments: 10 });
  kit.cyl([x, 0.44, z], 0.36, 0.068, '#d99555', { segments: 10 });
  kit.cyl([x, 0.48, z], 0.29, 0.025, '#413924', { segments: 10 });
  for (let i = 0; i < 11; i++) {
    const a = seed + i * 2.4,
      h = 0.66 + 0.19 * Math.sin(i * 1.5),
      r = 0.18 + 0.11 * Math.cos(i);
    const X = x + Math.sin(a) * r,
      Z = z + Math.cos(a) * r;
    kit.sphere([X, h, Z], 0.23, ['#356143', '#70903f', '#52814a'][i % 3], {
      segments: 6,
      scale: [0.46, 0.32, 1.3],
      rot: [-0.65, a, 0],
    });
    if (i % 3 === 0) {
      kit.sphere([X, h + 0.14, Z], 0.105, seed % 3 ? '#f94a35' : '#ffa128', { segments: 6 });
      kit.sphere([X, h + 0.22, Z], 0.047, '#ffd467', { segments: 5 });
    }
  }
}
