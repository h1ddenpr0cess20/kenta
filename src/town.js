import { prop, plane, floorMaterial, boat, torii, stoneLantern, paperLantern, makiwara, crates, floats } from './world.js';
import { houses, trees, street } from './island.js';

export function town({ GFX, kit, flat, stamps, add, lamp, live }) {
  function ground(type, color, w, d, x, z, y, repeat) {
    add(plane(GFX, floorMaterial(GFX, type, { color, repeat }), w, d, { x, z, y }));
  }
  ground('grass', '#819858', 100, 44, 0, -20, -0.04, 24);
  ground('concrete', '#cbbeb0', 88, 34, 0, 14.5, -0.03, 20);
  ground('asphalt', '#726e70', 87, 7, 0, 4, 0, 20);
  ground('dirt', '#d6ba8a', 82, 9, 0, -15, 0, 18);
  for (const x of [-28, -16, 0, 17, 29]) {
    ground('concrete', '#c2b5a2', x === 0 ? 8 : 2, 34, x, 4, 0.006, 10);
  }
  ground('planks', '#b98a63', 12, 8, -24, -15, 0.02, 5);
  ground('sand', '#dfc599', 12, 9, 30, -16, 0.02, 4);
  // The outer rows stand on the same headland as the playable streets.
  kit.slab(-51, -2, -62, 51, -0.07, 30.8, '#777d56');
  for (let x = -41; x < 42; x += 4) flat.slab(x, 0.012, 4, x + 2, 0.018, 4.1, '#eee0be');
  for (let x = -3; x <= 3; x++) flat.slab(x, 0.012, 1, x + 0.63, 0.02, 7, '#efdfbc');
  for (const [i, [x, z, type]] of houses.entries()) {
    stamps.building(type, x, z, { variant: type === 'machiya' ? i % 4 : 0 });
    if (z === -5) {
      floats(kit, x - 3, x + 3, 2.9, z + 4.6, { count: 7, color: i % 2 ? '#b73e22' : '#efb970' });
      paperLantern(kit, x, 2.35, z + 4.6, { size: 1.35 });
      lamp([x, 2, z + 5], '#ffac59', { power: 4, reach: 5 });
    }
  }
  for (const [i, [x, z]] of trees.entries())
    stamps.tree(i % 3 ? 'cherry' : 'pine', x, z, { size: 6 + (i % 3), seed: i % 2 });
  for (let i = -7; i <= 7; i++) {
    stamps.tree('pine', i * 6, -34 - Math.cos(i) * 2, { size: 9 + Math.sin(i * 13) * 3, seed: (i % 2) + 1 });
    for (const side of [-1, 1]) stamps.tree('fukugi', side * 46, i * 4, { size: 7 + Math.cos(i), seed: i + side, yaw: i * 2.3 + side });
  }
  for (const [kind, x, z] of street) {
    if (kind !== 'stall') add(prop(GFX, kind, x, z).group);
  }
  for (const x of [-6, -12, 17, 26]) {
    const z = x < 0 ? (x === -6 ? 18 : 19) : 1;
    const cloth = x === -6 || x === 26 ? '#213857' : '#954336';
    kit.box([x, 0.46, z], [3, 0.92, 1.35], '#71513f');
    kit.box([x, 0.94, z], [3.2, 0.09, 1.48], '#ddbc8e');
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) kit.cyl([x + side * 1.41, 1.26, z + end * 0.59], 0.049, 2.52, '#573426');
      paperLantern(kit, x + side * 1.28, 2.02, z + 0.85, { size: 0.8 });
      kit.beam([x + side * 1.41, 2.4, z - 0.65], [x + side * 1.41, 2.4, z + 0.95], 0.05, '#573426');
    }
    for (let j = -4; j <= 4; j++) {
      kit.box([x + j * 0.39, 2.54, z], [0.39, 0.065, 2.02], j % 2 ? cloth : '#f0d7aa', { rot: [0.14, 0, 0] });
      kit.box([x + j * 0.39, 2.3, z + 1], [0.38, 0.27, 0.04], cloth);
    }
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
    kit.sphere([x + 0.26, 1.04, 25], 0.13, '#db5a22');
  }
  for (const x of [-36, -29]) kit.cyl([x, 1.46, 18], 0.05, 2.92, '#70472f');
  floats(kit, -36, -29, 2.7, 18);
  kit.slab(-44, -2, 30.8, 44, 0, 31.5, '#685f59');
  flat.slab(-44, 0, 30.4, 44, 0.015, 30.75, '#d09b36');
  for (const x of [-31, -12, 8, 32]) {
    const b = boat(GFX, x === 32 ? 'ferry' : 'skiff', x, x === 32 ? 39 : 34, { yaw: 1.57, y: -1.4 });
    add(b.group);
    live.push((dt, t) => b.live(t + x));
  }
  stamps.building('lighthouse', -51, 44, { scale: 7, y: -1.4 });
  for (let i = 0; i < 7; i++) stamps.building('danchi', -40 + i * 13, -52, { scale: 4 + (i % 3) });
}
