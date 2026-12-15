// Each place as built, every mesh in world space, checked for z-fighting (tools/zfight.mjs): faces in one plane,
// facing the same way and overlapping, in different materials or colors.
//   node tools/zfight-world.mjs [place ids...]     ATS=5 also lists where the first few of each kind are
import * as GFX from 'madness-engine/gfx';
import { PLACES, TOWN, buildPlace } from '../src/places.js';
import { zfights } from './zfight.mjs';

const stage = { scene: new GFX.Scene(), fixtureLights: [], film: { set() {} }, keyFrom: new GFX.Vector3(), setMood() {} };
const want = process.argv.slice(2);
const ats = Number(process.env.ATS ?? 0);

/** The place's meshes (not instanced: those are its trees) in world space, as one template keyed by mesh and material. */
function world(group) {
  group.updateMatrixWorld(true);
  const out = {}, v = new GFX.Vector3();
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    const { position: pos, color } = o.geometry.attributes, index = o.geometry.index;
    const count = index ? index.count : pos.count;
    const key = `${o.name || o.parent?.name || '?'} ${(Array.isArray(o.material) ? o.material[0] : o.material)?.name || '?'}`;
    const t = (out[key] ??= { pos: [], col: [], count: 0 });
    for (let i = 0; i < count; i++) {
      const id = index ? index.getX(i) : i;
      t.pos.push(...v.fromBufferAttribute(pos, id).applyMatrix4(o.matrixWorld).toArray());
      t.col.push(...(color ? [color.getX(id), color.getY(id), color.getZ(id)] : [1, 1, 1]));
      t.count++;
    }
  });
  return out;
}

for (const def of [...PLACES, TOWN]) {
  if (want.length && !want.includes(def.id)) continue;
  const template = world(buildPlace(GFX, stage, def).group);
  // Undersides at or below the ground are never seen.
  const hits = zfights(template, { minArea: 1e-3 }).filter((h) => !h.same && !(h.A.n[1] < -0.99 && h.A.v[0][1] < 0.01));
  console.log(`== ${def.id}: ${hits.length} fights`);
  const groups = new Map();
  for (const h of hits) {
    const k = [h.A.mat, h.B.mat].sort().join('  vs  ');
    const g = groups.get(k) ?? { n: 0, area: 0, at: [] };
    g.n++;
    g.area += h.area;
    if (g.at.length < ats) g.at.push(`(${h.A.v[0].map((x) => x.toFixed(2))}) n=(${h.A.n.map((x) => x.toFixed(2))})`);
    groups.set(k, g);
  }
  for (const [k, g] of [...groups].sort((a, b) => b[1].area - a[1].area)) {
    console.log(`  ${g.n}x area=${g.area.toFixed(2)} ${k}`);
    for (const a of g.at) console.log(`      ${a}`);
  }
}
