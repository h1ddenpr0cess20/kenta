// Probes each move's blade path: where the blade goes, when, and at what distance it would catch a body.
// node tools/probe.mjs [weapon factory, or 'fists'] [moves,...] [stance]   (fists: either forearm, elbow to knuckles)
// HEAD=0.3 strikes with the last 0.3 m of it (a bat's barrel, a club's head) instead of along its blade, as a `head` weapon does.
import * as GFX from 'madness-engine/gfx';
import { createHuman } from 'madness-engine/people';
import * as Props from 'madness-classics/props';
import * as W from 'madness-engine/weapons';

const man = createHuman(GFX, { detail: 0.5, glasses: null });
const factory = process.argv[2] ?? 'createRegularSword';
const fists = factory === 'fists';
const sword = fists ? null : (W[factory] ?? Props[factory])(GFX);
const box = fists ? null : new GFX.Box3().setFromObject(sword.group);
const head = Number(process.env.HEAD ?? 0);
const base = fists ? 0 : head ? box.max.y - head : sword.gripBounds.top + 0.04, tip = fists ? 0 : box.max.y - 0.01;
if (!fists) man.hold(sword);
const pv = (n) => man.skeleton.pivots[man.skeleton.index.get(n)];
const arm = (S) => [new GFX.Vector3(...man.point(`fore${S}`, pv(`fore${S}`))), new GFX.Vector3(...man.point(`hand${S}`, pv(`middle1${S}`)))];
const P = (o, y) => new GFX.Vector3(0, y, 0).applyMatrix4(o.matrixWorld);

function segDist(p1, q1, p2, q2) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
  s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}

const moves = process.argv[3] ? process.argv[3].split(',') : ['slash', 'chop', 'thrust', 'smite', 'men', 'rising', 'sweep', 'lunge', 'riposte', 'whirl', 'nukitsuke', 'front-kick', 'roundhouse', 'side-kick'];
const stance = process.argv[4] ?? 'kendo';
for (const attack of moves) {
  man.setStyle({ stance, attack });
  const path = [];
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    man.pose({ clip: 'attack', t, time: 0 });
    man.group.updateMatrixWorld(true);
    const kick = /kick|knee/.test(attack);
    let a, b;
    if (kick) {
      const sk = man.skeleton;
      const foot = (S) => new GFX.Vector3(...man.point(`foot${S}`, sk.pivots[sk.index.get(`foot${S}`)]));
      const fl = foot('L'), fr = foot('R');
      const S = fl.y > fr.y ? 'L' : 'R';
      a = new GFX.Vector3(...man.point(`shin${S}`, sk.pivots[sk.index.get(`shin${S}`)])); b = fl.y > fr.y ? fl : fr;
    } else if (fists) {
      // Both arms: whichever is further out strikes.
      const [l, r] = [arm('L'), arm('R')];
      [a, b] = l[1].z > r[1].z ? l : r;
    } else { a = P(sword.group, base); b = P(sword.group, tip); }
    path.push({ t, a, b });
  }
  // For each distance, the first t at which the body (a capsule from 0.85 to 1.6 m, 0.2 m round) is caught.
  const res = [];
  for (let D = 0.6; D <= 2.3; D += 0.1) {
    let first = null;
    for (let i = 1; i < path.length && first === null; i++) {
      if (path[i].t < 0.12) continue;
      for (let k = 0; k <= 3; k++) {
        const f = k / 3, a = path[i - 1].a.clone().lerp(path[i].a, f), b = path[i - 1].b.clone().lerp(path[i].b, f);
        if (segDist(a, b, new GFX.Vector3(0, 0.5, D), new GFX.Vector3(0, 1.62, D)) < 0.2 + Number(process.env.PAD ?? 0)) { first = path[i].t; break; }
      }
    }
    res.push(first === null ? '  . ' : first.toFixed(2).slice(1).padStart(4));
  }
  const reach = Math.max(...path.map((p) => p.b.z));
  const speed = path.map((p, i) => (i ? p.b.distanceTo(path[i - 1].b) * 50 : 0));
  const top = Math.max(...speed), fast = path.filter((p, i) => speed[i] > top * 0.45).map((p) => p.t);
  const win = `${Math.min(...fast).toFixed(2)}-${Math.max(...fast).toFixed(2)} @${top.toFixed(1)}m/s`;
  console.log(attack.padEnd(12), 'reach', reach.toFixed(2), win.padEnd(20), '|', res.join(''));
}
console.log(' '.repeat(47), [...Array(18)].map((_, i) => (0.6 + i * 0.1).toFixed(1).padStart(4)).join(''));
