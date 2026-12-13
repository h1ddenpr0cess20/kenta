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
];
export const bounds = [42, 30];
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
export const blocks = [
  ...[-18, -7, 14].map((x) => [x, 25, 0.68, 0.3]),
  ...[-36, -29].map((x) => [x, 18, 0.12, 0.12]),
  ...street.map(([, x, z, w, d]) => [x, z, w, d]),
  ...houses.map(([x, z, type]) => [x, z, type === 'fishery' ? 6 : 4.45, 4.6]),
  ...trees.map(([x, z]) => [x, z, 0.6, 0.6]),
  ...posts.map(([x, z]) => [x, z, 0.45, 0.45]),
];
export function clear(x, z, margin = 0.36) {
  return (
    Math.abs(x) <= bounds[0] &&
    Math.abs(z) <= bounds[1] &&
    !blocks.some(([a, b, w, d]) => Math.abs(x - a) < w + margin && Math.abs(z - b) < d + margin)
  );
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
    if (
      houses.some(
        ([a, b, type]) => Math.abs(p.x + x * d - a) < (type === 'fishery' ? 6 : 4.45) && Math.abs(p.z + z * d - b) < 4.6,
      )
    )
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
};
