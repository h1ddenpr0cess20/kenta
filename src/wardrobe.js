// Refine the fitted civilian clothes *after* the engine's cloth/body and
// cloth/cloth clearance passes. The original low-poly surface stays the
// control cage for every pose, including IK, cloth lift and crossfades.
const tops = new Set(['tshirt', 'tank', 'hoodie', 'sweater', 'dressShirt', 'blazer', 'blazerButtoned']);
const bottoms = new Set(['trousers', 'jeans', 'shorts']);

function refine(G, mesh, height, kind, wear) {
  const source = mesh.geometry, { position, normal } = source.attributes;
  const n = position.count;
  const edge = new Map(), pairs = [], faces = [];
  function split(a, b) {
    const key = Math.min(a, b) * n + Math.max(a, b);
    if (!edge.has(key)) {
      edge.set(key, n + pairs.length / 2);
      pairs.push(a, b);
    }
    return edge.get(key);
  }
  const ix = source.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i+1], c = ix[i+2];
    const d = split(a, b), e = split(b, c), f = split(c, a);
    faces.push(a,d,f, d,b,e, f,e,c, d,e,f);
  }
  const edges = Uint32Array.from(pairs);
  const geometry = new G.BufferGeometry();
  geometry.setIndex(faces);
  for (const g of source.groups) geometry.addGroup(4*g.start, 4*g.count, g.materialIndex);
  for (const [name, attr] of Object.entries(source.attributes)) {
    const size = attr.itemSize, data = new Float32Array((n + pairs.length / 2) * size);
    data.set(attr.array);
    // The color is local to this actor. Tone down the dye on high-wear
    // areas, with a little earth on the instep and the trouser break.
    if (name === 'color') {
      const upper = tops.has(kind);
      for (let v = 0; v < n; v++) {
        const i = v * 3, x = position.array[i] / height, h = position.array[i+1] / height;
        const front = position.array[i+2] > 0;
        const crease = upper ? .64 : .278;
        const load = upper ? (Math.abs(x) > .11 && !front) : front;
        const fade = load ? Math.exp(-(((h - crease) / .048) ** 2)) : 0;
        const soil = upper ? 0 : Math.max(0, 1 - h / .09);
        const lift = wear * (.7 + .3 * Math.cos(77*x + 34*h));
        data[i] *= 1 + lift * (.19*fade - .18*soil);
        data[i+1] *= 1 + lift * (.17*fade - .28*soil);
        data[i+2] *= 1 + lift * (.13*fade - .39*soil);
      }
    }
    if (name === 'uv' || name === 'color') {
      for (let j = 0, k = n*size; j < edges.length; j += 2) {
        for (let c = 0; c < size; c++) data[k++] = .5 * (data[edges[j]*size+c] + data[edges[j+1]*size+c]);
      }
    }
    geometry.setAttribute(name, new G.BufferAttribute(data, size));
  }
  geometry.boundingSphere = source.boundingSphere;
  mesh.geometry = geometry;

  // Project the edge midpoint onto the tangent planes at both ends, then
  // blend toward their mean. Leave sharp folds and hardware creases alone.
  const P = position.array, N = normal.array;
  const p = geometry.attributes.position, q = geometry.attributes.normal;
  return () => {
    const Q = q.array, R = p.array;
    R.set(P);
    Q.set(N);
    for (let e = 0, k = n * 3; e < edges.length; e += 2, k += 3) {
      const a = 3*edges[e], b = 3*edges[e+1];
      const x = P[b]-P[a], y = P[b+1]-P[a+1], z = P[b+2]-P[a+2];
      const nx = N[a]+N[b], ny = N[a+1]+N[b+1], nz = N[a+2]+N[b+2];
      const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
      const strength = len > 1.84 ? .12 : 0;
      const u = strength * (x*N[a] + y*N[a+1] + z*N[a+2]);
      const v = strength * (x*N[b] + y*N[b+1] + z*N[b+2]);
      for (let c = 0; c < 3; c++) {
        R[k+c] = .5*(P[a+c] + P[b+c]) - u*N[a+c] + v*N[b+c];
        Q[k+c] = len > .001 ? (N[a+c]+N[b+c])/len : N[a+c];
      }
    }
    p.needsUpdate = q.needsUpdate = true;
  };
}

export function dressCasual(G, body, def, cloth) {
  const layers = [];
  const wear = def.outfit.includes('dressShirt') ? .12 : def.id === 'k31' ? 1 : .67;
  for (const name of body.outfit) {
    if (!tops.has(name) && !bottoms.has(name)) continue;
    const mesh = body.garment(name);
    if (!mesh.geometry.index.count) continue;
    layers.push(refine(G, mesh, body.height, name, wear));
    for (const mat of mesh.material) {
      if (mat.metalness || !mat.detailMap) continue;
      if (!mat.map && cloth.map) mat.map = cloth.map;
      if (cloth.detailMap) mat.detailMap = cloth.detailMap;
      mat.detailScale = name === 'hoodie' ? .0035 : .0018;
      mat.sheenColor = mat.color.clone().lerp(new G.Color('#ffeedb'), .32);
    }
  }
  if (!layers.length) return body;
  const pose = body.pose;
  body.pose = state => {
    const result = pose(state);
    for (const update of layers) update();
    return result;
  };
  for (const update of layers) update();
  return body;
}
