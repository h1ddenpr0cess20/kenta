import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await b.newPage();
p.on('pageerror', e => console.log('err', e.message));
await p.goto('http://localhost:5173/tools/sizzle/score.html'); await p.waitForFunction(() => window.ready);
mkdirSync('music', { recursive: true });
const jobs = JSON.parse(process.argv[2]);
for (const [name, id, secs, heatSrc] of jobs) {
  const r = await p.evaluate(async ([id, secs, heatSrc]) => window.renderPiece(id, secs, eval(heatSrc)), [id, secs, heatSrc]);
  writeFileSync(`music/${name}.raw`, Buffer.from(r.b64, 'base64'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', `music/${name}.raw`, `music/${name}.wav`]);
  console.log(name, 'peak', r.peak.toFixed(3));
}
await b.close();
