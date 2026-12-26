// Coordinates are on the shared MakeHuman UV atlas at 2048. The face runs
// sideways, brow to chin along +u. Each line is a short, tapered brush stroke.
const marks = {
  eye: [[1614, 955, 1636, 960, 1651, 969, 1694, 976], [1731, 973, 1740, 977, 1756, 980, 1767, 984]],
  cheek: [[1748, 1181, 1760, 1164, 1782, 1154, 1796, 1131]],
  brow: [[1646, 1134, 1662, 1132, 1676, 1125, 1693, 1126]],
  lip: [[1813, 1016, 1823, 1014, 1828, 1019, 1839, 1018]],
};
const creases = [
  [1620, 973, 1613, 1051, 1629, 1040, 1618, 1132],
  [1637, 992, 1624, 1034, 1646, 1078, 1630, 1121],
  [1649, 1047, 1656, 1041, 1664, 1050, 1678, 1043],
  [1657, 1065, 1662, 1071, 1670, 1064, 1676, 1069],
  [1704, 954, 1702, 946, 1692, 945, 1690, 926],
  [1711, 955, 1717, 936, 1713, 941, 1719, 919],
  [1722, 959, 1724, 949, 1733, 942, 1738, 932],
  [1710, 1161, 1703, 1170, 1707, 1173, 1691, 1190],
  [1712, 1165, 1715, 1178, 1711, 1178, 1710, 1188],
  [1721, 1158, 1724, 1171, 1732, 1174, 1737, 1181],
  [1734, 964, 1751, 986, 1755, 1004, 1742, 1026],
  [1732, 1155, 1752, 1139, 1753, 1119, 1744, 1094],
];

// Feather the painted base under the short beard cards. Work on the
// jaw island only, in atlas coordinates, including at Standard detail.
function stubble(ctx, scale, age) {
  const w = Math.round(368 * scale), h = Math.round(544 * scale);
  const x0 = Math.round(1632 * scale), y0 = Math.round(786 * scale);
  const area = ctx.getImageData(x0, y0, w, h), pixels = area.data;
  const src = pixels.slice();
  // Deterministic follicle placement keeps the same portrait in every shot.
  let seed = 8397;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let y = 0; y < h; y++) {
    const cheek = Math.abs(y / scale - 272);
    for (let x = 0; x < w; x++) {
      const u = x / scale, i = 4 * (x + w*y);
      if (u < 124 - .42 * cheek || u > 344 - .23 * cheek) continue;
      // Keep the lip and its corners sharp. The change in density is
      // strongest on the upper cheeks and fades toward the sideburns.
      if (((u-226)/39)**2 + (cheek/42)**2 < 1) continue;
      const band = Math.min(1, (u - 124 + .42*cheek)/23, (344 - .23*cheek - u)/25, (272 - cheek)/26);
      const radius = scale * (cheek < 55 ? 4 : 11);
      let r = 0, g = 0, b = 0;
      for (let j = 0; j < 14; j++) {
        const dx = Math.round((random()+random()-1)*radius);
        const dy = Math.round((random()+random()-1)*radius);
        const k = 4 * (x + dx + w*Math.max(0, Math.min(h-1, y+dy)));
        r += src[k]; g += src[k+1]; b += src[k+2];
      }
      const shade = Math.max(0, Math.min(1, (177-r/14)/68));
      const grain = (random()-.52)*29 + (random() < .07*age ? 50 : 0);
      const light = shade * (grain + 6);
      const mix = band * (.81 + .12 * random());
      pixels[i]   += mix * (r/14 - src[i] + light);
      pixels[i+1] += mix * (g/14 - src[i+1] + light*.88);
      pixels[i+2] += mix * (b/14 - src[i+2] + light*.78);
    }
  }
  ctx.putImageData(area, x0, y0);
}

const cache = new WeakMap();
function finish(G, texture, age, scar, relief, shortBeard = false) {
  if (!texture?.image) return texture;
  if (!cache.has(texture)) cache.set(texture, new Map());
  const versions = cache.get(texture), key = age + '/' + scar + '/' + shortBeard;
  if (versions.has(key)) return versions.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = texture.image.width;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(texture.image, 0, 0);
  if (shortBeard) stubble(ctx, canvas.width / 2048, age);
  ctx.scale(canvas.width / 2048, canvas.height / 2048);
  function line([x, y, ...curve], width, color, amount, offset = 0) {
    ctx.save();
    ctx.translate(offset, 0);
    const brush = ctx.createLinearGradient(x, y, curve[4], curve[5]);
    brush.addColorStop(0, color + '00');
    brush.addColorStop(.3, color);
    brush.addColorStop(.62, color);
    brush.addColorStop(1, color + '00');
    ctx.globalAlpha = amount;
    ctx.strokeStyle = brush;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(...curve);
    ctx.stroke();
    ctx.restore();
  }
  for (const path of creases) {
    line(path, 3, relief ? '#a580bc' : '#ffe2c4', age * .35, 1.8);
    line(path, 1.8, relief ? '#2488bc' : '#572615', age * .6);
  }
  for (const path of marks[scar] ?? []) {
    line(path, 8, relief ? '#9a737e' : '#a25034', .46);
    line(path, 4, relief ? '#216466' : '#702619', .78);
    line(path, 1.8, relief ? '#e26a3a' : '#ffd8b0', .72, 1.4);
  }
  const out = new G.CanvasTexture(canvas);
  out.colorSpace = texture.colorSpace;
  out.anisotropy = texture.anisotropy;
  versions.set(key, out);
  return out;
}

export function portrait(G, body, def) {
  const { skin, eye } = body.materials;
  const { scars, age = 0 } = def.features;
  skin.clearcoat = .045;
  skin.roughness = .56;
  skin.detailScale = .001 + age * .0005;
  eye.clearcoatRoughness = .11;
  const shortBeard = def.beard === 'stubble';
  if (age || marks[scars] || shortBeard) {
    skin.map = finish(G, skin.map, age, scars, false, shortBeard);
    skin.detailMap = finish(G, skin.detailMap, age, scars, true);
  }
}
