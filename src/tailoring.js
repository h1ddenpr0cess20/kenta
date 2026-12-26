import { skinDual } from 'madness-engine/models/rig';
import male from './male-gi.json' with { type: 'json' };
import female from './female-gi.json' with { type: 'json' };

// A compact cut of the two Blender wardrobes. The game keeps its own heads,
// skeletons, IK and hit volumes. Only the render surfaces are exchanged.
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const decode = (s, type, scale) => Float32Array.from(new type(bytes(s).buffer), v => v / scale);
const cuts = new WeakMap();
function pattern(pack) {
  if (!cuts.has(pack)) cuts.set(pack, pack.pieces.map(p => ({
    ...p, position: decode(p.p, Int16Array, 10000), normal: decode(p.n, Int8Array, 127),
    uv: decode(p.uv, Uint16Array, 65535), index: new Uint16Array(bytes(p.index).buffer),
    joints: bytes(p.bones), skinWeight: decode(p.weights, Uint8Array, 255),
  })));
  return cuts.get(pack);
}

const cloth = new WeakMap();
export function fabric(G) {
  if (typeof Image === 'undefined') return {};
  if (!cloth.has(G)) {
    function tile(url, repeat, color = false) {
      // A first draw can happen before the WebP has arrived. A zero-size
      // image would give log2(0) mip levels in both renderer backends.
      const img = new Image();
      const pixel = color ? [255, 255, 255, 255] : [128, 128, 255, 255];
      const t = new G.Texture({ width: 1, height: 1, data: new Uint8Array(pixel) });
      if (color) t.colorSpace = G.SRGBColorSpace;
      t.wrapS = t.wrapT = G.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.updateMatrix();
      t.anisotropy = 8;
      img.onload = () => {
        if (!(img.naturalWidth > 0 && img.naturalHeight > 0)) return;
        t.image = img;
        t.needsUpdate = true;
      };
      img.src = url;
      return t;
    }
    const base = import.meta.env?.BASE_URL ?? './';
    cloth.set(G, {
      map: tile(base + 'cotton.webp', 1, true),
      detailMap: tile(base + 'cotton-detail.webp', 1),
      bumpMap: tile(base + 'sashiko.webp', 7),
    });
  }
  return cloth.get(G);
}

// Transfer the rest shape by the four contributing joints, preserving
// offsets within each bone's frame. All panels share the same warp so
// the stitched edges stay together on different builds.
function tailor(p, skeleton, rig, joints, fit) {
  const position = p.position.slice();
  const jacket = p.name === 'Gi jacket';
  const neckline = rig.find(([name]) => name === 'neck')[2][1];
  const shin = skeleton.pivots[skeleton.index.get('shinL')];
  const skinIndex = Uint8Array.from(p.joints, i => joints[i]);
  for (let i = 0, v = 0; i < position.length; i += 3, v += 4) {
    let x = 0, y = 0, z = 0, sum = 0;
    for (let j = v; j < v + 4 && p.skinWeight[j]; ++j) {
      const a = rig[p.joints[j]][2], b = skeleton.pivots[skinIndex[j]], w = p.skinWeight[j];
      x += w * (b[0] + (position[i] - a[0]) * fit.width);
      y += w * (b[1] + (position[i+1] - a[1]) * fit.length);
      z += w * (b[2] + (position[i+2] - a[2]) * fit.depth);
      sum += w;
    }
    x /= sum; y /= sum; z /= sum;
    if (p.swatch === 'Pants') {
      // Keep the original ankle-length cut, with some break at the instep.
      y -= Math.max(0, 1 - y / 0.45) * 0.105;
    }
    if (jacket) {
      // The jacket shell is open along a UV seam at centre front. Separate
      // the duplicate edges under the two quilted lapels for the original V.
      const point = i / 3;
      const rise = Math.max(0, (p.position[i + 1] / neckline - .862) / .13);
      if (p.finish === 'canvas' && point < 75 * 85) {
        const col = point % 85;
        const side = col < 42 ? 1 : -1;
        const falloff = Math.max(0, 1 - Math.min(col, 84 - col) / 12);
        x += side * .059 * rise * falloff ** 2 * fit.width;
      } else {
        // Six raised rows of stitching and their bound facing move as one.
        const lapel = p.finish === 'canvas' ? (point < 9015 ? -1 : 1)
          : point >= 2712 && point < 3934 ? (point < 3323 ? -1 : 1) : 0;
        if (lapel) {
          const spread = Math.max(0, Math.min(1, rise * 3.3));
          x += lapel * spread * .016 * fit.width;
          // Roll the top of each lapel into the collar. Both the piping and
          // facing use the same curve from the inner to the outer edge.
          const collar = Math.min(1, Math.max(0, (rise - .66) / .36));
          const outside = Math.min(1, Math.max(0, (Math.abs(p.position[i]) / neckline - .023) / .033));
          x -= lapel * collar * .006;
          y += collar * (.018 - .021 * outside);
          z -= collar * (.015 - .006 * outside);
          z -= spread * .003;
        }
      }
    }
    // Taper cuffs around the forearm centreline and draw the waist
    // in under the obi. The displacement falls away at the shoulder.
    const h = y / fit.length * (1.648591 / neckline);
    if (p.name.endsWith('sleeves')) {
      const cuff = Math.max(0, Math.min(1, (1.49 - h) / .39));
      const centre = skeleton.pivots[skeleton.index.get(x < 0 ? 'foreR' : 'foreL')];
      x -= (x - centre[0]) * cuff * .21;
      z -= (z - centre[2]) * cuff * .19;
    } else {
      const waist = Math.exp(-(((h - 1.115) / .23) ** 2));
      const hip = Math.exp(-(((h - .85) / .14) ** 2));
      x *= 1 - .103 * waist - .066 * hip;
      if (p.swatch === 'Pants') {
        const taper = Math.max(0, Math.min(1, (.97 - h) / .56));
        x -= (x - Math.sign(x) * shin[0]) * taper * .27;
        z -= (z - shin[2]) * taper * .22;
      }
      z *= 1 - .055 * waist;
      // Keep a small stand-off over the chest, reducing excess loft.
      if (jacket && z > .045) z -= (z - .045) * .075 * Math.exp(-(((h - 1.41) / .225) ** 2));
    }
    position[i] = x;
    position[i+1] = y;
    position[i+2] = z;
  }
  return { position, skinIndex, skinWeight:p.skinWeight, normal:p.normal };
}

// The Blender facing ends in 13 vertices per lapel. Join the exposed ends
// to the eight rows of the standing collar, sharing the skinned vertices so
// neither edge can pull away when the fighter turns his head.
function bindCollar(index) {
  const sewn = [...index];
  for (const [lapel, neck, reverse] of [[3310,4325,true], [3921,4277,false]]) {
    let a = 0, b = 0;
    while (a < 12 || b < 7) {
      const x = lapel + a, y = neck - 49*b;
      const next = (a+1)*7 <= (b+1)*12 ? lapel + ++a : neck - 49*++b;
      if (reverse) sewn.push(x, y, next);
      else sewn.push(y, x, next);
    }
  }
  return new Uint16Array(sewn);
}

export function dressGi(G, body, def) {
  const { group, skeleton } = body;
  const pack = def.sex === 'female' ? female : male;
  const joints = pack.rig.map(([name]) => skeleton.index.get(name));
  const neck = pack.rig.findIndex(([n]) => n === 'neck');
  const length = skeleton.pivots[joints[neck]][1] / pack.rig[neck][2][1];
  const build = def.features.build;
  const mass = (build === 'slim' ? -0.09 : build === 'stocky' ? 0.105 : 0) + 0.09 * (def.features.weight ?? 0);
  const fit = { length, width:length * (0.94 + mass), depth:length * (0.98 + mass) };
  const dyes = { Tie:def.look.belt, Shirt:def.look.gi, Pants:def.look.wool };
  // The fitted inner garments remain the engine's skin coverage and
  // shoulder-clearance guides. They do not contribute any draw calls.
  for (const id of ['giTop','giPants','bra','briefs']) {
    const layer = body.garment(id);
    if (layer) layer.visible = false;
  }

  // The old short gi pants leave the shins exposed. Cull covered skin
  // against the new hem, preserving neck, hands, forearms and feet.
  const skin = body.body.geometry, index = skin.index.array;
  const points = skin.attributes.position.array;
  const visible = v => {
    const h = points[3*v+1] / body.height;
    const side = Math.abs(points[3*v]) / body.height;
    const collar = h > .752 && side < .006 + (h - .752) * .28 && points[3*v+2] > .04;
    const neck = h > .838 && (side < .065 || h > .875);
    const arm = h > .405 && h < .675 && side > .108;
    return h < .088 || neck || collar || arm;
  };
  const kept = [];
  for (const g of skin.groups) {
    const start = kept.length;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const a = index[i], b = index[i+1], c = index[i+2];
      if (g.materialIndex || visible(a) || visible(b) || visible(c)) kept.push(a,b,c);
    }
    g.start = start;
    g.count = kept.length - start;
  }
  skin.setIndex(kept);

  const panels = pattern(pack).map(p => {
    const rest = tailor(p, skeleton, pack.rig, joints, fit);
    const geo = new G.BufferGeometry();
    const pos = new G.BufferAttribute(rest.position.slice(), 3);
    const normal = new G.BufferAttribute(rest.normal.slice(), 3);
    geo.setAttribute('position', pos);
    geo.setAttribute('normal', normal);
    geo.setAttribute('uv', new G.BufferAttribute(p.uv, 2));
    const binding = p.name === 'Gi jacket' && p.finish === 'binding';
    geo.setIndex(new G.BufferAttribute(binding ? bindCollar(p.index) : p.index, 1));
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 2;
    const dye = new G.Color(dyes[p.swatch]).multiplyScalar(p.shade);
    const belt = p.swatch === 'Tie';
    const material = new G.MeshPhysicalMaterial({
      name:'Cotton / ' + p.finish, color:dye, side:G.DoubleSide, ...fabric(G),
      detailScale:belt ? 0.001 : 0.003, bumpScale:belt ? 0.00032 : 0.0002,
      roughness:belt ? 0.68 : 0.83, sheen:belt ? 0.19 : 0.32,
      sheenColor:dye.clone().lerp(new G.Color('#fff4dc'), 0.38), sheenRoughness:0.64,
    });
    const mesh = new G.Mesh(geo, material);
    mesh.name = p.name + ' / ' + p.finish;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return () => {
      skinDual(rest, skeleton, pos.array, normal.array);
      pos.needsUpdate = normal.needsUpdate = true;
    };
  });
  const pose = body.pose;
  body.pose = state => {
    const result = pose(state);
    for (const move of panels) move();
    return result;
  };
  for (const move of panels) move();
  return body;
}
