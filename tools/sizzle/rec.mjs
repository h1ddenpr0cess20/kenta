import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

export const FPS = 30;
const fake = () => {
  let now = 0; let q = []; let id = 0;
  const realNow = performance.now.bind(performance);
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = (i) => { q = q.filter(([j]) => j !== i); };
  window.__advance = (ms) => { now += ms; const run = q; q = []; for (const [, cb] of run) { try { cb(now); } catch (e) { console.error(e); } } };
  localStorage.setItem('kenta.v1', JSON.stringify({
    chapter: 'finale', finished: [], flags: {}, met: [],
    settings: { difficulty: 'normal', music: 0, sfx: 0, voices: false, shake: true, detail: 1, graphics: 'low', text: 'fast' },
  }));
  Math.random = (() => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; })();
};

export async function openGame({ w = 1280, h = 720, query = '' } = {}) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 300)); });
  await page.addInitScript(fake);
  await page.goto(`http://localhost:5173/?renderer=webgl&lowres${query}`);
  // Pump until the game is up.
  for (let i = 0; i < 600; i++) {
    await page.evaluate(() => window.__advance?.(1000 / 30));
    await page.waitForTimeout(30);
    if (await page.evaluate(() => !!globalThis.kenta && document.getElementById('loading').classList.contains('hidden'))) break;
  }
  return { browser, page };
}

export async function pump(page, n = 1) {
  for (let i = 0; i < n; i++) { await page.evaluate(() => window.__advance(1000 / 30)); }
}

export async function record(page, n, dir, from = 0) {
  mkdirSync(dir, { recursive: true });
  const log = [];
  for (let i = 0; i < n; i++) {
    log.push(await page.evaluate(() => { window.__advance(1000 / 30); const f = globalThis.kenta?.fight; return f ? { hp: f.fighters.map((x) => x.health), st: f.fighters.map((x) => x.state), ph: f.match.phase } : null; }));
    await page.screenshot({ path: `${dir}/${String(from + i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 });
  }
  writeFileSync(`${dir}/log.json`, JSON.stringify(log));
}
