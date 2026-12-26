import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from 'madness-engine/gfx';
import { fabric } from '../src/tailoring.js';

test('fabric has uploadable texels before load and on failure, then makes the full mip chain', t => {
  const pending = [];
  const previous = globalThis.Image;
  t.after(() => { if (previous) globalThis.Image = previous; else delete globalThis.Image; });
  globalThis.Image = class {
    constructor() {
      this.width = this.height = this.naturalWidth = this.naturalHeight = 0;
      pending.push(this);
    }
  };
  const maps = fabric(G);
  const textures = [maps.map, maps.detailMap, maps.bumpMap];
  assert.equal(pending.length, textures.length);
  const mips = t => Math.floor(Math.log2(Math.max(t.image.width, t.image.height))) + 1;
  for (const tex of textures) {
    assert.equal(mips(tex), 1);
    assert.equal(tex.image.data.length, 4);
  }
  pending[1].onload();
  assert.equal(mips(maps.detailMap), 1);
  assert.equal(maps.detailMap.version, 0);
  for (const [index, size] of [[0, 2048], [2, 1024]]) {
    const img = pending[index];
    img.width = img.height = img.naturalWidth = img.naturalHeight = size;
    img.onload();
    assert.equal(textures[index].image, img);
    assert.equal(mips(textures[index]), Math.log2(size) + 1);
    assert.equal(textures[index].version, 1);
  }
  assert.equal(fabric(G), maps);
});
