import { openGame, pump, record } from './rec.mjs';
import { readFileSync } from 'node:fs';
const W = Number(process.env.W ?? 1600), H = Number(process.env.H ?? 900);
const N = Number(process.env.N ?? 1e9);
const { browser, page } = await openGame({ w: W, h: H, query: '&town' });
await page.addStyleTag({ content: '#menu,#hud,#forging,#talk,#card,#guide,#island,#journal,#rhythm,.pin,.atlas{display:none!important}' });
for (let i = 0; i < 600; i++) { await page.evaluate(() => kenta.stage.renderer.setPixelRatio(0.08)); await pump(page, 2); if (await page.evaluate(() => !!kenta.roaming)) break; }
await pump(page, 20);
await page.evaluate(() => kenta.stage.renderer.setPixelRatio(1));
const shots = {
  aerial: [100, `(t) => ({ yaw: 0.5 + t * 0.045, pitch: 0.55 - t * 0.012, zoom: 7.5 - t * 0.25, x: 0, y: 0, z: -15 })`],
  market: [80, `(t) => ({ yaw: 0.9 - t * 0.07, pitch: 0.1, zoom: 0.9, x: 22, y: 1.8, z: 4 })`],
  shrine: [80, `(t) => ({ yaw: 0.15 - t * 0.04, pitch: 0.12 + t * 0.01, zoom: 2.2 - t * 0.12, x: 0, y: 2.5, z: -30 })`],
  kiln: [100, `(t) => ({ yaw: 0.4 + t * 0.06, pitch: 0.16, zoom: 0.75, x: 73, y: 1.4, z: -26 })`],
  tea: [100, `(t) => ({ yaw: 0.6 - t * 0.05, pitch: 0.16, zoom: 1.2, x: 66, y: 1.5, z: -65 })`],
  grove: [100, `(t) => ({ yaw: -0.6 + t * 0.05, pitch: 0.16, zoom: 1.2, x: -66, y: 1.5, z: -65 })`],
  bridge: [80, `(t) => ({ yaw: -0.6 + t * 0.06, pitch: 0.1, zoom: 1.6, x: 54, y: 1.6, z: -43 })`],
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(shots);
for (const name of names) {
  if (!shots[name] || ["tea","kiln","grove"].includes(name)) continue;
  const [n, fn] = shots[name];
  await page.evaluate((src) => {
    let t = 0;
    const cam = eval(src);
    globalThis.__shot = (dt) => { t += dt; const c = cam(t); const v = kenta.stage.view; v.aim.yaw = c.yaw; v.aim.pitch = c.pitch; v.aim.zoom = c.zoom; v.step(0, true); kenta.stage.target.set(c.x, c.y, c.z); };
  }, fn);
  const t0 = Date.now();
  await record(page, Math.min(N, n), `raw/town-${name}`);
  console.log(name, Math.round((Date.now() - t0) / 1000), 's');
}
await browser.close();
