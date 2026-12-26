// Extract only the sewn gi from the author's Captain Claude / Lovelace
// Blender wardrobe. Pass a madness-engine checkout at the revision below.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(process.argv[2] ?? '../engine');
const revision = '958513c60ecb6338198329b4152e3549160170b6';
if (execFileSync('git', ['rev-parse','HEAD'], {cwd:root,encoding:'utf8'}).trim() !== revision) throw Error('Expected madness-engine ' + revision);
const { unzip } = await import(root+'/src/people/hero.js');
for (const sex of ['male','female']) {
  const read = async suffix => unzip(await import(root+'/src/people/hero/'+sex+suffix+'.js'));
  const { rig } = await read('');
  const { groups } = await read('-wardrobe');
  const pieces = groups.filter(g => /\/\s+Gi (jacket|pants)/.test(g.name) && g.swatch && g.swatch !== 'Accent')
    .map(({name,material,swatch,shade,p,n,index,uv,bones,weights}) => ({
      name:name.split('/').pop().trim(), finish:material.split('/').pop().trim(),
      swatch,shade,p,n,index,uv,bones,weights,
    }));
  console.log(sex, pieces.map(p=>p.finish),rig.length);
  writeFileSync('src/'+sex+'-gi.json',JSON.stringify({rig,pieces}));
}
