import { clear, houses, land, trees, landmarks, bridges } from './island.js';

export const colors = { story: '#ffc15d', crossing: '#dcadff', rival: '#ff837b', mail: '#91daff', train: '#79e2b4' };

// One reverse flood per destination. Looking up a route as Kenta walks only
// follows the arrows back, even on the far side of a building or the inlet.
const width = 201,
  size = width * 180;
const cell = (x, z) => Math.round(x) + 100 + (Math.round(z) + 100) * width;
const point = (i) => [(i % width) - 100, Math.floor(i / width) - 100];
let walkable;
export function directions(target) {
  walkable ??= Uint8Array.from({ length: size }, (_, i) => Number(clear(...point(i))));
  const end = cell(target.x, target.z),
    next = new Int32Array(size);
  const queue = [end];
  next[end] = end;
  for (const i of queue) {
    for (const step of [width, 1, -width, -1]) {
      const n = i + step;
      if (walkable[n] && !next[n]) {
        next[n] = i;
        queue.push(n);
      }
    }
  }
  return ({ x, z }) => {
    const start = cell(x, z);
    // At the very edge of a wall the nearest whole metre may be inside it.
    let i = start,
      best = Infinity;
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const n = start + dx + dz * width,
          [a, b] = point(n),
          d = (x - a) ** 2 + (z - b) ** 2;
        if (next[n] && d < best) {
          best = d;
          i = n;
        }
      }
    const path = [];
    while (next[i]) {
      path.push(point(i));
      if (i === end) break;
      i = next[i];
    }
    return path;
  };
}

export function chart(canvas, tasks, detailed = false) {
  const ctx = canvas.getContext('2d');
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const g = base.getContext('2d');
  g.fillStyle = '#173848';
  g.fillRect(0, 0, base.width, base.height);
  const k = canvas.width / 204;
  const origin = [k, 0, 0, k, 102 * k, 101 * k];
  g.setTransform(...origin);
  g.lineWidth = 0.45;
  g.strokeStyle = '#2a4c5a';
  for (let i = -110; i < 110; i += 8)
    for (let j = -100; j < 84; j += 5) {
      g.beginPath();
      g.arc(i + (j % 2) * 4, j, 5, Math.PI * 0.21, Math.PI * 0.79);
      g.stroke();
    }
  g.fillStyle = '#506656';
  for (const [l, n, r, s] of land) g.fillRect(l, n, r - l, s - n);
  g.fillStyle = '#79715e';
  g.fillRect(-94, -10, 188, 40);
  g.fillStyle = '#b1a17b';
  g.fillRect(-94, 2, 188, 4);
  g.fillRect(-94, -17, 188, 4);
  g.fillRect(-94, -33, 188, 2);
  g.fillRect(-82, -66, 164, 3);
  for (const x of bridges) g.fillRect(x - 1.6, -65, 3.2, 88);
  g.fillRect(-75.6, 3, 3.2, 65);
  g.fillRect(54, 18, 40, 12);
  g.fillStyle = '#314f43';
  for (const [x, z, kind] of trees) {
    g.fillStyle = kind === 'cherry' ? '#be8771' : '#314f43';
    g.beginPath();
    g.arc(x, z, 1.8, 0, 2 * Math.PI);
    g.fill();
  }
  g.fillStyle = '#353e3b';
  for (const [x, z, , w = 4] of [...houses, ...landmarks]) g.fillRect(x - w, z - w, 2 * w, 2 * w);
  g.fillStyle = '#cbddd5';
  g.font = 'bold 9px system-ui';
  g.fillText('N ↑', 69, 48);
  g.font = 'italic 9px Georgia';
  g.fillText('Hamasaki Bay', -36, 54);
  if (detailed) {
    g.font = '6px Barlow,sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#fff1cd';
    g.lineJoin = 'round';
    g.lineWidth = 1.5;
    g.strokeStyle = '#263b37';
    for (const [x, z, label] of [
      [-66, -83, 'PINE COURTYARD'],
      [0, -84, 'HILL TEMPLE'],
      [66, -83, 'TEA GARDEN'],
      [-74, 79, 'WEST LIGHT'],
      [-67, 13, 'BOATWORKS'],
      [74, -24, 'RED KILNS'],
      [0, -22, 'SHRINE STEPS'],
      [0, 14, 'HAMASAKI'],
      [76, 37, 'SHELL BEACH'],
    ]) {
      g.strokeText(label, x, z);
      g.fillText(label, x, z);
    }
  }
  return (state, yaw, target, path) => {
    ctx.resetTransform();
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(...origin);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(state.x, state.z);
    for (const [x, z] of path) ctx.lineTo(x, z);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#172029';
    ctx.stroke();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = colors[target.kind];
    ctx.stroke();
    for (const t of tasks) {
      ctx.fillStyle = colors[t.kind];
      ctx.beginPath();
      ctx.arc(t.x, t.z, detailed ? (t === target ? 3 : 2) : t === target ? 5 : 3.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = t === target ? 'white' : '#19272b';
      ctx.stroke();
    }
    ctx.translate(state.x, state.z);
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.strokeStyle = '#0d1c21';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = 'white';
    ctx.fill();
  };
}
