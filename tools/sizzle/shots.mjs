import { openGame, pump, record } from './rec.mjs';
import { readFileSync, existsSync } from 'node:fs';
const W = Number(process.env.W ?? 1600), H = Number(process.env.H ?? 900);
const PI = Math.PI;

// Fast pumping: draw tiny while we skip ahead.
async function skip(page, n) {
  await page.evaluate(() => kenta.stage.renderer.setPixelRatio(0.08));
  await pump(page, n);
  await page.evaluate(() => kenta.stage.renderer.setPixelRatio(1));
}
async function fight(page, you, foe, place, extra = {}) {
  await page.evaluate(([y, f, p, e]) => { S.reset(); S.fight(y, f, p, e); return 1; }, [you, foe, place, extra]);
  for (let i = 0; i < 400; i++) { await skip(page, 2); if (await page.evaluate(() => !!kenta.fight?.match)) break; }
}
const camFight = (page, zoom, pitch) => page.evaluate(([z, p]) => { kenta.cam.zoom = z; kenta.cam.pitch = p; }, [zoom, pitch]);

const SHOTS = {
  // Dusk on the quay: the boy, the lighthouse, the sea.
  async harbor(page) {
    await page.evaluate(() => {
      S.reset(); S.place('harbor');
      S.add('k15', 0, 2, Math.PI, 'idle');
      S.cam((t) => ({ yaw: Math.PI + 0.3 - t * 0.035, pitch: 0.07, zoom: 0.62 - t * 0.025, x: 0.25, y: 1.45, z: 1.4 }));
    });
    await skip(page, 3);
    return 165;
  },
  async harborfight(page) {
    await fight(page, 'k15', 'masa', 'harbor', { intro: 'yell' });
    await skip(page, 105); await camFight(page, 0.72, 0.14);
    return 180;
  },
  // The first lesson: the old woman kneels at the kamiza, the boy bows to her.
  async dojobow(page) {
    await page.evaluate(() => {
      S.reset(); S.place('dojo');
      S.add('haru', 0, -1.6, 0, 'seiza');
      S.add('k15g', 0, 0.2, Math.PI, 'seiza');
      S.at(0.8, 1, 'zarei');
      S.at(1.2, 0, 'zarei');
      S.cam((t) => ({ yaw: -Math.PI / 2 - 0.25 + t * 0.04, pitch: 0.16, zoom: 0.62 - t * 0.02, x: 0, y: 0.7, z: -0.7 }));
    });
    await skip(page, 3);
    return 170;
  },
  async dojofight(page) {
    await fight(page, 'k17', 'ren17', 'dojo');
    await skip(page, 105); await camFight(page, 0.7, 0.13);
    return 180;
  },
  // The Budokan: the bow at the start, from high in the stands, then the fight close.
  async hallwide(page) {
    await fight(page, 'k19', 'ren19', 'hall');
    await page.evaluate(() => S.cam((t) => {
      const [a, b] = kenta.fight.fighters;
      return { yaw: 0.9 - t * 0.09, pitch: 0.42 - t * 0.02, zoom: 1.5 - t * 0.06, x: (a.x + b.x) / 2, y: 1, z: (a.z + b.z) / 2 };
    }));
    return 150;
  },
  async hallfight(page) {
    await fight(page, 'k19', 'ren19', 'hall');
    await skip(page, 105); await camFight(page, 0.68, 0.12);
    return 200;
  },
  async alley(page) {
    await fight(page, 'k24', 'sakuma', 'alley', { intro: 'yell' });
    await skip(page, 105); await camFight(page, 0.7, 0.1);
    return 180;
  },
  async rooftop(page) {
    await fight(page, 'k24', 'saeki', 'rooftop', { intro: 'salute' });
    await skip(page, 105); await camFight(page, 0.75, 0.08);
    return 180;
  },
  // The Yanbaru: the hermit watches; the student strikes at the morning, the waterfall behind.
  async forest(page) {
    await page.evaluate(() => {
      S.reset(); S.place('forest');
      S.add('k31', 0.3, 0.6, 0.15, 'stance');
      S.add('shiroma', -1.7, -0.2, 1.2, 'idle');
      S.at(0.6, 0, 'strike:shotei'); S.at(2.0, 0, 'strike:spin-kick'); S.at(3.6, 0, 'strike:knife-hand'); S.at(5.0, 0, 'strike:roundhouse');
      S.cam((t) => ({ yaw: 0.35 - t * 0.06, pitch: 0.12, zoom: 0.85 - t * 0.03, x: -0.3, y: 1.15, z: 0 }));
    });
    await skip(page, 3);
    return 200;
  },
  // The last fight: the master and the old swordsman, to the knees and the bow.
  async finale(page) {
    await fight(page, 'oshiro', 'saeki-old', 'home', { intro: 'salute', power: 2.2 });
    await skip(page, 105); await camFight(page, 0.7, 0.12);
    return 420;
  },
  // The ending again, on a camera of our own: both of them whole, side on, pushing in slowly.
  async finale2(page) {
    await fight(page, 'oshiro', 'saeki-old', 'home', { intro: 'salute', power: 2.4 });
    for (let i = 0; i < 300; i++) { await skip(page, 5); if (await page.evaluate(() => kenta.fight.match.phase === 'finish')) break; }
    await page.evaluate(() => {
      const [a, b] = kenta.fight.fighters;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, line = Math.atan2(b.x - a.x, b.z - a.z);
      const yaw = kenta.stage.view.yaw, opts = [line + Math.PI / 2, line - Math.PI / 2];
      const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
      const side = Math.abs(wrap(opts[0] - yaw)) < Math.abs(wrap(opts[1] - yaw)) ? opts[0] : opts[1];
      S.t = 0;
      S.cam((t) => ({ yaw: side + 0.25 - t * 0.02, pitch: 0.09, zoom: 0.5 - t * 0.012, x: mx, y: 1.0, z: mz }));
    });
    return 180;
  },
  // Home: the master on his porch steps under the petals.
  async hometitle(page) {
    await page.evaluate(() => {
      S.reset(); S.place('home');
      S.add('oshiro', 0.2, -5.4, 0.25, 'stance');
      S.at(1.5, 0, 'strike:knife-hand');
      S.cam((t) => { const yaw = 0.3 + t * 0.03; return { yaw, pitch: 0.1, zoom: 0.62 - t * 0.012, x: 0.2 - Math.cos(yaw) * 1.4, y: 1.3, z: -5.4 + Math.sin(yaw) * 1.4 }; });
    });
    await skip(page, 3);
    return 200;
  },
};

const names = process.argv.slice(2);
const { browser, page } = await openGame({ w: W, h: H });
await page.addStyleTag({ content: '#menu,#hud,#forging,#talk,#card{display:none!important}' });
await page.evaluate(readFileSync(new URL('helpers.js', import.meta.url), 'utf8'));
for (const name of names) {
  const t0 = Date.now();
  const n = Math.min(Number(process.env.N ?? 1e9), await SHOTS[name](page));
  await record(page, n, `raw/${name}`);
  console.log(name, n, 'frames', Math.round((Date.now() - t0) / 1000), 's', await page.evaluate(() => kenta.fight ? `${kenta.fight.match.phase} hp ${kenta.fight.fighters.map(f => Math.round(f.health))}` : ''));
}
await browser.close();
