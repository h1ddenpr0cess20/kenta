import { createKit, createStamps, prop, plane, floorMaterial, boat } from './world.js';
import { torii, stoneLantern, paperLantern, makiwara, crates, floats, kiln, hibiscus, stall, bollard, rail, bunting } from './props.js';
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
    rail(stamps, x, north, south, 3.25);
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
  rail(stamps, walkX, start, end, 3.55);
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
      floats(stamps, x - 3, x + 3, 2.9, z + 4.6, { count: 7, color: i % 2 ? '#b73e22' : '#efb970' });
      paperLantern(stamps, x, 2.35, z + 4.6, { size: 1.35 });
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
  for (const z of [-56, -72]) torii(stamps, 0, z);
  for (const z of [-32, -50, -60, -66, -75])
    for (const x of [-3.5, 3.5]) lamp(stoneLantern(stamps, x, z), '#ffaa50', { power: 2.2, reach: 6 });
  for (const [x, z] of kilns) kiln(stamps, x, z);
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
  for (const x of [-74, -54, 0, 54, 73]) bunting(stamps, x, 7.8);
  for (const [i, [x, z]] of planters.entries()) hibiscus(stamps, x, z, i);
  for (const [kind, x, z] of street) {
    if (kind !== 'stall') add(prop(GFX, kind, x, z).group);
  }
  for (const x of [-6, -12, 17, 26]) {
    const z = x < 0 ? (x === -6 ? 18 : 19) : 1;
    stall(stamps, x, z, { cloth: x === -6 || x === 26 ? '#213857' : '#954336' });
    for (const side of [-1, 1]) paperLantern(stamps, x + side * 1.69, 2.01, z + 1.28, { size: 0.91, color: side > 0 ? '#ffb642' : '#ed492b' });
  }
  // The lantern gate onto the waterfront: two posts on stone footings, a beam across, a big lantern on each.
  stamps.mesh('lantern gate', (m) => {
    for (const x of [-3.6, 3.6]) {
      m.cylinder('timber', x, 0.4, 0, 0.068, 0.08, 3.56, 12, '#543929');
      m.cylinder('stone', x, 0, 0, 0.15, 0.2, 0.48, 14, '#77716b');
      m.cylinder('stone', x, 0.48, 0, 0.11, 0.15, 0.06, 14, '#6c6660');
      m.beam('trim', [x, 3.86, 0], [x, 3.95, 0], 0.012, '#2a2420');
    }
    m.box('timber', -3.65, 3.86, -0.045, 3.65, 3.95, 0.045, '#573727', { skip: [] });
  }, 0, 19);
  for (const x of [-3.6, 3.6]) paperLantern(stamps, x, 3.38, 19, { size: 1.6 });
  floats(stamps, -3.6, 3.6, 3.76, 19, { count: 13 });
  torii(stamps, 0, -16);
  for (const x of [-4, 4]) stoneLantern(stamps, x, -19);
  makiwara(stamps, -21, -15);
  crates(stamps, 32, 23);
  crates(stamps, -33, 24);
  for (const x of [-38, -26, -16, -6, 4, 14, 24, 38]) {
    bollard(stamps, x, 30.65);
    kit.torus([x, -0.64, 31.54], 0.34, 0.11, '#181f24');
  }
  for (const x of [-18, -7, 14]) {
    crates(stamps, x, 25, { count: 5, color: '#2c7284' });
  }
  stamps.mesh('float poles', (m) => { for (const x of [-36, -29]) m.cylinder('timber', x, 0, 0, 0.045, 0.055, 2.92, 10, '#70472f'); }, 0, 18);
  floats(stamps, -36, -29, 2.7, 18);
  flat.slab(east, 0, 30.4, 94, 0.015, 30.75, '#d09b36');
  // Drain covers, painted safety line and hawsers at the working edge.
  for (let x = -93; x < 54; x += 6) {
    flat.box([x, 0.008, 21.8], [0.88, 0.02, 0.31], '#635d54');
    for (let n = -4; n <= 4; n++) flat.box([x + n * 0.09, 0.021, 21.8], [0.035, 0.012, 0.25], '#2d383d');
  }
  const moored = new Map([
    [-26, -29.15],
    [-16, -13.8],
    [4, 6.15],
    [14, 9.85],
    [24, 28],
    [38, 36],
  ]);
  for (const x of [-38, -26, -16, -6, 4, 14, 24, 38]) {
    if (!moored.has(x)) continue;
    const anchor = x > 20 ? [moored.get(x), -.68, 38] : [moored.get(x), x === -16 ? -.88 : -.99, 34];
    kit.beam([x, .35, 30.65], anchor, .032, '#ab8967');
  }
  const fleet = [
    [-86, 'launch', 1.51], [-63, 'tender', -1.57], [-51, 'dinghy', 1.65],
    [-31, 'shoei', 1.57], [-12, 'tender', -1.42], [8, 'launch', 1.52],
    [32, 'ferry', 1.57], [69, 'dinghy', -1.63],
  ];
  for (const [x, kind, yaw] of fleet) {
    const b = boat(GFX, kind, x, x === 32 ? 39 : 34, { yaw, y: -1.4, w: 3.6, d: 10 });
    add(b.group);
    live.push((dt, t) => b.live(t + x));
  }
  // Each ending is built once. Restoring a save or restarting toggles the same scenery.
  const garlands = {};
  for (const [name, z] of [
    ['quay', 27],
    ['bridge', -43],
  ]) {
    const frame = createStamps(GFX);
    frame.mesh(`garland:${z}`, (m) => {
      for (const side of [-1, 1]) m.cylinder('timber', side * 3.25, -0.02, z, 0.06, 0.075, 4, 10, '#533523');
      for (let i = 0; i < 6; i++) {
        const x = i - 2.5, y = 3.14 + 0.066 * x * x;
        m.beam('trim', [x - 0.5, y + 0.38 - 0.066 * x, z], [x + 0.5, y + 0.38 + 0.066 * x, z], 0.025, '#342920');
        m.beam('trim', [x, y + 0.38, z], [x, y + 0.41, z], 0.006, '#342920');
      }
    });
    for (let i = 0; i < 6; i++) {
      const x = i - 2.5;
      paperLantern(frame, x, 3.14 + 0.066 * x * x, z, { size: 1.12, color: i % 2 ? '#ffb839' : '#ff5228' });
    }
    garlands[name] = add(frame.build({ name: 'Night boats • ' + name }));
    garlands[name].visible = false;
  }
  const marker = createStamps(GFX);
  paperLantern(marker, 0, 0.8, 0, { color: '#e6aeff', size: 0.86 });
  marker.mesh('clue post', (m) => {
    m.cylinder('timber', 0, 0.1, 0, 0.04, 0.05, 0.38, 10, '#553728');
    m.cylinder('stone', 0, 0, 0, 0.19, 0.22, 0.11, 14, '#816950');
  });
  const clue = add(marker.build({ name: 'Night boats • clue' }));
  return {
    dressTown(ending, task) {
      clue.visible = !!task && !task.person;
      if (clue.visible) clue.position.set(task.x, 0, task.z);
      for (const [id, frame] of Object.entries(garlands)) frame.visible = ending === id;
    },
  };
}



