// Extra joinery for the engine's Tokyo pack, in the same local units (+z is the street).
// Merge it with the buildings so all the windows and roof tiles share draw calls.
export function shopfront(m, type, variant) {
  const pub = type === 'izakaya';
  const front = pub ? 0.7 : 0.8,
    back = pub ? -0.8 : -1;
  const floor = pub ? 0.8 : 0.5,
    roof = pub ? 1.45 : 1;
  const ink = '#38241e',
    beam = '#69402b',
    ivory = '#f2d6a0';
  const dye = ['#20576a', '#a63724', '#2a3959', '#46665a'][variant % 4];
  const timber = (x, y, z, w, h, d, color = ink) =>
    m.box('trim', x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, color);
  // Foundation, cedar uprights, and a belt of clay tile under the upstairs windows.
  m.box('stone', -0.82, 0, back - 0.02, 0.82, 0.08, front + 0.05, '#978573');
  for (const x of [-0.79, -0.26, 0.26, 0.79]) {
    // Just clear of the frame's face, which would flicker through it.
    timber(x, roof / 2, front + 0.032, 0.045, roof, 0.06);
    timber(x, roof / 2, back - 0.01, 0.045, roof, 0.04);
  }
  for (const y of [floor, roof - 0.055]) timber(0, y, (front + back) / 2, 1.65, 0.05, front - back + 0.08, beam);
  const eave = pub ? 0.71 : 0.56;
  m.slab(
    'tile',
    [-0.87, eave - 0.085, front + 0.29],
    [0.87, eave - 0.085, front + 0.29],
    [0.87, eave, front],
    [-0.87, eave, front],
    '#93472c',
    0.026,
    [0],
  );
  for (let i = -14; i <= 14; i++) {
    const x = i * 0.06;
    m.beam('tile', [x, eave - 0.08, front + 0.29], [x, eave + 0.006, front], 0.018, i % 3 ? '#c76a42' : '#df884f');
  }
  timber(0, eave - 0.109, front + 0.28, 1.76, 0.025, 0.04);
  for (const side of [-1, 1]) {
    const x = side * 0.51;
    // Glazed lower panels and paper screens above, with a narrow projecting balcony.
    for (const [y, h, z] of [
      [floor * 0.47, floor * 0.58, front + 0.04],
      [(floor + roof) / 2 + 0.02, 0.27, front + 0.012],
      [(floor + roof) / 2, 0.25, back - 0.012],
    ]) {
      const dir = Math.sign(z);
      timber(x, y, z, 0.43, h + 0.045, 0.03);
      timber(x, y, z + dir * 0.017, 0.385, h, 0.01, y < floor ? '#30505a' : ivory);
      for (let i = -2; i <= 2; i++) timber(x + i * 0.064, y, z + dir * 0.026, 0.009, h, 0.012, beam);
      timber(x, y, z + dir * 0.038, 0.41, 0.012, 0.012, beam);
    }
    timber(x, floor + 0.115, front + 0.075, 0.54, 0.022, 0.16);
    timber(x, floor + 0.24, front + 0.15, 0.54, 0.018, 0.02);
    for (let i = -3; i <= 3; i++) timber(x + i * 0.078, floor + 0.18, front + 0.15, 0.014, 0.12, 0.014, beam);
    for (const z of [back + 0.25, front - 0.25]) {
      timber(side * 0.808, (floor + roof) / 2, z, 0.03, 0.27, 0.31);
      timber(side * 0.825, (floor + roof) / 2, z, 0.012, 0.23, 0.26, '#63706c');
      for (let i = -1; i <= 1; i++) timber(side * 0.84, (floor + roof) / 2, z + 0.08 * i, 0.016, 0.23, 0.012);
    }
  }
  // Split noren with a resist-dyed border and a white crest.
  timber(0, 0.235, front + 0.06, 0.45, 0.47, 0.04);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.154,
      z = front + 0.196,
      y = eave - 0.105;
    m.box('cloth', x - 0.075, y - 0.195, z, x + 0.075, y, z + 0.006, dye);
    timber(x, y - 0.173, z + 0.008, 0.15, 0.008, 0.004, ivory);
    // Five lobes around an undyed centre. Draw flush with the fabric.
    const petal = (j, inner) => {
      const angle = j * Math.PI / 30;
      const r = inner ? 0.009 : 0.035 + 0.012 * Math.sin(5 * angle);
      return [x + r * Math.cos(angle), y - 0.09 + r * Math.sin(angle), z + 0.008];
    };
    for (let j = 0; j < 60; j++) {
      m.quad('cloth', petal(j, true), petal(j, false), petal(j + 1, false), petal(j + 1, true), ivory);
    }
  }
  // Mortared hips and ridge caps.
  const r = pub ? 0.95 : 0.96,
    rise = pub ? 0.3 : 0.35,
    cz = (front + back) / 2;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      m.beam(
        'tile',
        [a * r, roof - 0.008, cz + b * (r + (pub ? -0.05 : 0.1))],
        [0, roof + rise + 0.02, cz + b * (pub ? 0 : 0.1)],
        0.045,
        '#edba87',
      );
    }
  timber(0, roof + rise + 0.024, cz, 0.07, 0.055, 0.32, '#b35031');
}
