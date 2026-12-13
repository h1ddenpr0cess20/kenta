// Builds every place headless (no painting, no ocean): how long each takes, how many meshes and vertices.
//   node tools/places.mjs
import * as GFX from 'madness-engine/gfx';
import { PLACES, TOWN, buildPlace } from '../src/places.js';

const stage = { scene: new GFX.Scene(), fixtureLights: [], film: { set() {} }, keyFrom: new GFX.Vector3(), setMood() {} };
for (const def of [...PLACES, TOWN]) {
  const t0 = performance.now();
  const p = buildPlace(GFX, stage, def);
  let meshes = 0, verts = 0;
  p.group.traverse((o) => { if (o.isMesh) { meshes++; verts += o.geometry.attributes.position?.count ?? 0; } });
  console.log(def.id.padEnd(8), `${(performance.now() - t0).toFixed(0).padStart(5)} ms`, `${String(meshes).padStart(4)} meshes`, `${(verts / 1000).toFixed(0).padStart(5)}k vertices`);
}
