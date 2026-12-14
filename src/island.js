import { TOWN_SOLIDS } from './collision.data.js';

// Metres from the crossroads. North is -z. The same footprints drive the map,
// movement, camera clearance and building placement.
export const houses = [
  [-34, 13, 'fishery'],
  [-19, 13, 'machiya'],
  [-9, 13, 'izakaya'],
  [11, 13, 'konbini'],
  [23, 13, 'machiya'],
  [35, 13, 'machiya'],
  [-34, -5, 'machiya'],
  [-22, -5, 'machiya'],
  [-10, -5, 'machiya'],
  [11, -5, 'machiya'],
  [23, -5, 'izakaya'],
  [35, -5, 'machiya'],
  [-34, -25, 'machiya'],
  [-23, -25, 'machiya'],
  [30, -25, 'machiya'],
  [-84, 12, 'fishery'],
  [-65, 12, 'fishery'],
  [-52, 12, 'izakaya'],
  [-84, -6, 'machiya'],
  [-65, -6, 'machiya'],
  [-45, -6, 'konbini'],
  [-78, -25, 'machiya'],
  [-65, -25, 'izakaya'],
  [-46, -25, 'machiya'],
  [49, 13, 'izakaya'],
  [63, 13, 'machiya'],
  [80, 13, 'machiya'],
  [49, -6, 'machiya'],
  [61, -6, 'machiya'],
  [73, -6, 'izakaya'],
  [85, -6, 'machiya'],
  [61, -26, 'machiya'],
  [84, -26, 'machiya'],
  [-72, -77, 'machiya'],
  [-60, -77, 'machiya'],
  [60, -77, 'izakaya'],
  [72, -77, 'machiya'],
];
// Each bank, the three bridges and the breakwater share their edges with the chart.
export const bridges = [-54, 0, 54];
export const inlet = { north: -48, south: -38 };
export const land = [
  [-94, inlet.south, 94, 30],
  [-94, -94, 94, inlet.north],
  ...bridges.map((x) => [x - 3, inlet.north, x + 3, inlet.south]),
  [-77, 30, -71, 68],
];
export const landmarks = [
  [0, -85, 'pagoda', 8],
  [-74, 75, 'lighthouse', 9],
  [-39, -83, 'pagoda', 5],
];
export const kilns = [
  [72, -24],
  [77, -28],
];
export const trees = [
  [-39, 1],
  [-28, -19],
  [-15, -25],
  [15, -26],
  [22, -21],
  [37, -19],
  [-4, -24],
  [4, -24],
  [-46, 19, 'pine'],
  [-25, 16, 'cherry'],
  [17, 17, 'cherry'],
  [41, 20, 'pine'],
  [-90, 22, 'pine'],
  [-56, 22, 'pine'],
  [56, 22, 'pine'],
  [88, 22, 'pine'],
  [-89, -16, 'banyan'],
  [-60, -16, 'cherry'],
  [44, -15, 'cherry'],
  [90, -17, 'banyan'],
  ...[-89, -69, -43, -28, -13, 13, 28, 43, 69, 89].flatMap((x, i) => [
    [x, -35 + (i % 2), 'pine'],
    [x, -52, 'cherry'],
    [x, -89 + (i % 3), 'itajii'],
  ]),
  ...[-1, 1].flatMap((side) => [
    ...[56, 62, 68, 74, 80].map((z) => [side * 7, -z, 'cherry']),
    ...[19, 26, 35, 46, 62, 77, 87].flatMap((x, i) => [
      [side * x, -57 - ((i * 7) % 5), i % 2 ? 'pine' : 'itajii'],
      [side * x, -71 - (i % 3), 'fukugi'],
    ]),
    [side * 29, -79, 'banyan'],
    [side * 84, -82, 'banyan'],
  ]),
];
export const posts = [
  [-1.6, -16],
  [1.6, -16],
  [-4, -19],
  [4, -19],
  [-21, -15],
  [32, 23],
  [-33, 24],
  [-3.6, 19],
  [3.6, 19],
  ...[-74, -54, 0, 54, 73].flatMap((x) => [
    [x - 3.5, 7.8],
    [x + 3.5, 7.8],
  ]),
  ...[-1, 1].flatMap((side) => [
    [side * 1.6, -56],
    [side * 1.6, -72],
    ...[32, 50, 60, 66, 75].map((z) => [side * 3.5, -z]),
  ]),
];

export const planters = [
  [-15, 19],
  [-3, 18],
  [4, 18],
  [14, 19],
  [21, 19],
  [38, 18],
  [-61, 18],
  [-81, 18],
  [53, 17],
  [77, 17],
  [-37, 0],
  [-19, 0],
  [8, 0],
  [32, 0],
  [66, 0],
  [77, 0],
  [-74, -69],
  [-58, -69],
  [58, -69],
  [74, -69],
];
export const street = [
  ['stall', -6, 18, 1.8, 0.95],
  ['stall', -12, 19, 1.8, 0.95],
  ['vending', 6, 18, 0.8, 0.65],
  ['bench', 10, 21, 1.35, 0.65],
  ['bench', -23, 20, 1.35, 0.65],
  ['stall', 17, 1, 1.8, 0.95],
  ['stall', 26, 1, 1.8, 0.95],
  ['vending', -8, 1, 0.8, 0.65],
  ['taiko', 27, -19, 1, 0.9],
  ['taiko', -27, -18, 1, 0.9],
  ['bench', 6, -16, 1.35, 0.65],
];
const tall = [
  ...landmarks.map(([x, z, , scale]) => [x, z, scale, scale]),
  ...kilns.map(([x, z]) => [x, z, 2, 2]),
  ...houses.map(([x, z, type]) => [x, z, type === 'fishery' ? 6 : 4.45, 4.6]),
];
export const blocks = [
  ...tall,
  ...planters.map(([x, z]) => [x, z, 0.34, 0.34]),
  ...[-18, -7, 14].map((x) => [x, 25, 0.68, 0.3]),
  ...[-36, -29].map((x) => [x, 18, 0.12, 0.12]),
  ...street.map(([, x, z, w, d]) => [x, z, w, d]),
  ...trees.map(([x, z]) => [x, z, 0.6, 0.6]),
  ...posts.map(([x, z]) => [x, z, 0.45, 0.45]),
];
/** Whether (x, z) is on land and clear of the listed footprints (houses, stalls, trunks, posts), by `margin`. */
export function clearOfListed(x, z, margin = 0.36) {
  return (
    land.some(([l, n, r, s]) => x >= l && x <= r && z >= n && z <= s) &&
    !blocks.some(([a, b, w, d]) => Math.abs(x - a) < w + margin && Math.abs(z - b) < d + margin)
  );
}
/**
 * Whether Kenta can stand at (x, z): on land, clear of the listed footprints, and clear of everything else the
 * town really builds at body height there (a tree's low branches, a bridge's rail: src/collision.data.js).
 */
export function clear(x, z, margin = 0.36) {
  return clearOfListed(x, z, margin) && !TOWN_SOLIDS.some(([a, b, w, d]) => Math.abs(x - a) < w + margin && Math.abs(z - b) < d + margin);
}

// Short steps prevent tunnelling at low frame rates. Slide along blocked axes.
export function move(p, dx, dz) {
  const n = Math.ceil(Math.hypot(dx, dz) / 0.22);
  for (let i = 0; i < n; i++) {
    if (clear(p.x + dx / n, p.z)) p.x += dx / n;
    if (clear(p.x, p.z + dz / n)) p.z += dz / n;
  }
}
export function cameraRange(p, yaw, pitch, range) {
  const x = Math.sin(yaw) * Math.cos(pitch),
    z = Math.cos(yaw) * Math.cos(pitch);
  for (let d = 0.25; d < range; d += 0.15) {
    if (tall.some(([a, b, w, h]) => Math.abs(p.x + x * d - a) < w && Math.abs(p.z + z * d - b) < h))
      return Math.max(0.75, d - 0.2);
  }
  return range;
}

export const sites = {
  quay: [-8, 23, 'Fish landing'],
  yard: [-24, -15, 'Kinjo Dojo'],
  gate: [0, -21, 'Shrine steps'],
  market: [22, 3, 'Lantern market'],
  pier: [31, 26, 'Ferry pier'],
  school: [30, -16, 'Oshiro yard'],
  shop: [-31, 20, 'Float shop'],
  lane: [-15, 3, 'Pottery lane'],
  square: [0, 4, 'Crossroads'],
  light: [-74, 62, 'West light'],
  slip: [-74, 18, 'Boatworks'],
  clay: [73, -16, 'Red kilns'],
  tea: [66, -65, 'Tea garden'],
  grove: [-66, -65, 'Pine courtyard'],
  shrine: [0, -74, 'Hill temple'],
  sand: [78, 24, 'Shell beach'],
};
