// Only the two inshore hulls, a small outboard and one propeller are needed
// at the quay. Static imports keep the other boats out of the offline build.
import { PARTS as cedar, INFO as drift } from 'madness-engine/vehicles/boats/drift';
import { PARTS as alloy, INFO as jon } from 'madness-engine/vehicles/boats/jon';
import { SMALL, PROP3 } from 'madness-engine/vehicles/boats/motors';
import { unpack, BOAT_SURFACES, MOTOR_SURFACES, lettersOn, otherSide } from 'madness-engine/vehicles/boats/finish';
import { createKit } from 'madness-engine/kit';

const geometry = new WeakMap();
function surface(G, part) {
  if (geometry.has(part)) return geometry.get(part);
  const geo = unpack(G, part);
  // The jon boat flares out toward the gunwale. Follow that slope with
  // the bench supports so their square bottom corners stay inside the hull.
  if (alloy.includes(part) && (part.name === 'benches' || part.name === 'bow deck')) {
    const pos = geo.attributes.position.array;
    const bow = part.name === 'bow deck';
    for (let i = 0; i < pos.length; i += 3) {
      const h = pos[i+1], z = pos[i+2];
      if (part.material === 'liner') {
        pos[i] *= 1 - (bow ? .165 : .133) * Math.max(0, (.29 - h) / .36);
      } else {
        pos[i] *= bow ? .966 - .038 * Math.max(0, z - 1.4) : .986;
      }
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  geometry.set(part, geo);
  return geo;
}

// Shoei paints the net floats orange. The same color shows up on the
// gunwale of his boat, and, decades later, on Kenta's gi.
const fleet = {
  shoei: { hull: '#1a4951', accent: '#e8701a', liner: '#94a29a', carpet: '#7b7466', name: 'Second Chance', paint: 'band', engine: '#404547' },
  launch: { hull: '#e6dfc5', accent: '#1b5c73', liner: '#aab7ae', carpet: '#666864', paint: 'sweep', engine: '#7e332c' },
  dinghy: { hull: '#884832', accent: '#f5d99f', bottom: '#514036', wood: '#a57145', seat: '#705441', paint: 'band' },
  tender: { hull: '#2e625c', accent: '#b7bb90', bottom: '#473e33', wood: '#be946d', seat: '#977752' },
};

export function fishingBoat(G, id, timber) {
  const design = fleet[id];
  const motor = Boolean(design.engine);
  const parts = motor ? alloy : cedar;
  const group = new G.Group();
  group.name = design.name ?? id;
  const materials = new Map();
  function mount(parent, part, engine = false) {
    const key = part.material;
    const finish = (engine ? 'outboard ' : 'skiff ') + key;
    if (!materials.has(finish)) {
      const [base, roughness, metalness] = (engine ? MOTOR_SURFACES : BOAT_SURFACES)[key];
      const color = engine ? (key === 'cowl' ? design.engine : base) : design[key] ?? base;
      const painted = ['hull', 'accent', 'liner', 'bottom', 'cowl'].includes(key);
      const mat = key.startsWith('wood') ? timber(color) : new G.MeshPhysicalMaterial({
        color: new G.Color(color), roughness: painted ? .45 : roughness,
        metalness: painted ? 0 : metalness, clearcoat: painted ? .22 : 0, clearcoatRoughness: .36,
      });
      mat.name = finish;
      materials.set(finish, mat);
    }
    const mesh = new G.Mesh(surface(G, part), materials.get(finish));
    mesh.name = part.name;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
  for (const part of parts) {
    if (part.name.endsWith(' seat')) continue;
    if (part.name.startsWith('paint ') && part.name !== 'paint ' + design.paint) continue;
    mount(group, part);
  }

  if (motor) {
    const engine = new G.Group(), prop = new G.Group();
    engine.position.set(0, jon.transom[1], jon.transom[2] - .012);
    for (const part of SMALL.parts) mount(engine, part, true);
    prop.position.set(...SMALL.info.prop);
    prop.scale.setScalar(SMALL.info.size);
    for (const part of PROP3.parts) mount(prop, part, true);
    engine.add(prop);
    group.add(engine);
  }
  if (design.name) {
    const { letter } = motor ? jon : drift;
    const text = lettersOn(G, [letter, otherSide(letter)], design.name, { face: 'brush' });
    const name = new G.Mesh(text, new G.MeshStandardMaterial({
      color: new G.Color('#f6e6bc'), roughness: .53, side: G.DoubleSide,
    }));
    name.name = 'Signwriting';
    group.add(name);
  }
  const cargo = createKit(G);
  if (id === 'shoei') {
    // A stack of cork floats and the coiled rope by the forward hatch.
    for (let i = 0; i < 5; i++) {
      const r = .085 + .016 * i;
      cargo.torus([.25, .305 + i * .009, 1.36], r, .009, '#b69a71', { rot: [Math.PI/2, .018*i, .035], segments: 38 });
    }
    for (const [x, h, z, color] of [[-.25,.38,1.02,'#df6025'],[-.26,.38,1.24,'#fb842c'],[-.25,.5,1.13,'#e66e25']]) {
      cargo.sphere([x,h,z], .087, color, { scale:[1.38,1,1], segments:24 });
      cargo.torus([x,h,z], .085, .005, '#e8dbc1', { rot:[0,Math.PI/2,0] });
      cargo.cyl([x,h,z], .024, .266, '#584533', { rot:[0,0,Math.PI/2] });
    }
  } else if (!motor) {
    // Stow the oars along the thwarts.
    for (const side of [-1, 1]) {
      const x = side * .36;
      cargo.cyl([x,.49,0], [.021,.028], 2.3, '#91592e', { rot:[Math.PI/2,0,0] });
      cargo.sphere([x,.49,-1.15], .092, '#97572a', { scale:[1,.21,3.9] });
      cargo.cyl([x,.49,1.04], .024, .22, '#cc9d6c', { rot:[Math.PI/2,0,0] });
    }
  }
  if (!cargo.empty) group.add(cargo.build({ name: 'Fishing gear' }));
  return {
    group,
    live(time) {
      group.position.y = .039 * Math.sin(time * .94) + .017 * Math.sin(time * 1.71);
      group.rotation.x = .014 * Math.sin(time * .98 + 1.2);
      group.rotation.z = .026 * Math.sin(time * 1.24) + .011 * Math.cos(time * .82);
    },
  };
}
