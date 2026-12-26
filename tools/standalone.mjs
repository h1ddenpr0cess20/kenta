// Package the built game in a single HTML file. Run after npm run build.
// All media is embedded. Only the selected dialogue clip is decoded per line.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const read = path => readFileSync('dist/' + path);
const data = (path, type) => 'data:' + type + ';base64,' + read(path).toString('base64');
const files = readdirSync('dist/assets');
const asset = (prefix, ext) => 'assets/' + files.find(f => f.startsWith(prefix + '-') && f.endsWith(ext));
let html = read('index.html').toString();
const worker = asset('worker', '.js');
const entry = asset('index', '.js');
const css = read(asset('index', '.css')).toString()
  .replaceAll(/url\(\.\.\/(fonts\/[^)]+)\)/g, (_, f) => 'url(' + data(f, 'font/woff2') + ')')
  .replaceAll('url(../harbor.webp)', 'var(--harbor)');
const result = await build({
  entryPoints: ['dist/' + entry], bundle: true, format: 'esm', target: 'es2022',
  minify: true, write: false, legalComments: 'inline',
  plugins: [{
    name: 'inline-worker',
    setup(b) {
      b.onLoad({ filter: /madness-.*\.js$/ }, ({ path }) => {
        const code = readFileSync(path, 'utf8');
        const url = 'new URL("' + worker.slice(7) + '",import.meta.url).href';
        if (!code.includes(url)) throw Error('Unexpected tree worker URL in build');
        return { contents: code.replace(url, () => 'URL.createObjectURL(new Blob([' +
          JSON.stringify(read(worker).toString()) + '],{type:"text/javascript"}))') };
      });
    },
  }],
});
let code = result.outputFiles[0].text;
for (const file of ['cotton.webp', 'sashiko.webp', 'cotton-detail.webp']) {
  if (!code.includes('"./' + file + '"')) throw Error('Missing texture ' + file);
  code = code.replace('"./' + file + '"', () => JSON.stringify(data(file, 'image/webp')));
}
const clips = {};
for (const group of ['voice', 'dub']) {
  for (const file of readdirSync('dist/' + group)) {
    const path = group + '/' + file;
    clips['./' + path] = data(path, 'audio/mpeg');
  }
}
// Module-local binding. Leave window.fetch and the user's browser alone.
const audio = 'const bank = ' + JSON.stringify(clips) + ';\n' +
  'const fetch = (url, options) => globalThis.fetch(bank[url] ?? url, options);\n';
html = html
  .replace(/<link rel="(modulepreload|preload)"[^>]+>/g, '')
  .replace('./float.svg', data('float.svg', 'image/svg+xml'))
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>:root{--harbor:url(' +
    data('harbor.webp', 'image/webp') + ')}' + css + '</style>')
  .replace(/<script type="module"[^>]+><\/script>/, () =>
    '<script type="module">' + audio + code.replaceAll(/<\/script/gi, '<\\/script') + '</script>');
if (html.includes('src="./assets/') || html.includes('href="./assets/')) throw Error('Unresolved asset');
const path = resolve(process.argv[2] ?? 'dist/Kenta.html');
writeFileSync(path, html);
console.log('Saved', path, Object.keys(clips).length, 'clips');
