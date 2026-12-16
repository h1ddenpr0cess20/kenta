import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
const font = (n) => 'data:font/woff2;base64,' + readFileSync(new URL('../../public/fonts/' + n, import.meta.url)).toString('base64');
const css = `
@font-face { font-family: Barlow; src: url(${font('barlow-condensed.woff2')}); }
@font-face { font-family: Mincho; src: url(${font('shippori-mincho.woff2')}); }
html,body { margin:0; width:1920px; height:1080px; background: transparent; overflow:hidden; }
body { font-family: Barlow, sans-serif; color: #f4ead8; }
.shadow { text-shadow: 0 2px 18px rgba(0,0,0,.75), 0 0 2px rgba(0,0,0,.6); }
.place { position:absolute; left:110px; bottom:104px; font-size:34px; letter-spacing:.32em; font-weight:600; color:#f0c070; }
.place:before { content:''; display:block; width:64px; height:3px; background:#e89a3a; margin-bottom:18px; }
.center { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.big { font-size:96px; letter-spacing:.14em; font-weight:700; line-height:1.08; text-transform:uppercase; }
.mid { font-size:64px; letter-spacing:.16em; font-weight:600; line-height:1.2; text-transform:uppercase; }
.gold { color:#f0b45a; }
.small { font-size:30px; letter-spacing:.4em; color:#e8d8b8; margin-top:30px; text-transform:uppercase; }
.title { font-family: Mincho, serif; font-size:210px; letter-spacing:.16em; font-weight:700; line-height:1; margin-left:.16em; }
.sub { font-size:56px; letter-spacing:.62em; margin-top:26px; color:#f0b45a; font-weight:600; margin-left:.62em; }
.kanji { font-family: Mincho, serif; font-size:64px; color:#e8603a; margin-bottom:24px; letter-spacing:.3em; margin-left:.3em; }
.rule { width:120px; height:3px; background:#e89a3a; margin:34px auto; }
.black { background:#000; }
.url { font-size:44px; letter-spacing:.12em; color:#f4ead8; margin-top:10px; }
.credit { position:absolute; bottom:80px; width:100%; text-align:center; font-size:26px; letter-spacing:.34em; color:#9a8a70; text-transform:uppercase; }
`;
const cards = {
  place_harbor: `<div class="place shadow">HAMASAKI HARBOR &nbsp;·&nbsp; OKINAWA &nbsp;·&nbsp; 1985</div>`,
  place_dojo: `<div class="place shadow">KINJO DOJO &nbsp;·&nbsp; 1985</div>`,
  place_hall: `<div class="place shadow">NAHA BUDOKAN &nbsp;·&nbsp; 1989</div>`,
  place_tokyo: `<div class="place shadow">KABUKICHO, TOKYO &nbsp;·&nbsp; 1994</div>`,
  place_forest: `<div class="place shadow">THE YANBARU &nbsp;·&nbsp; 2001</div>`,
  place_home: `<div class="place shadow">OSHIRO DOJO &nbsp;·&nbsp; 2025</div>`,
  title: `<div class="center shadow"><div class="kanji">開手</div><div class="title">KENTA</div><div class="sub">THE OPEN HAND</div></div>`,
  s_chapters: `<div class="center shadow"><div class="big">8 chapters<span class="gold"> · </span>40 years</div><div class="small">One life</div></div>`,
  s_code: `<div class="center shadow"><div class="mid">No 3D models. No textures.<br>No music files.</div><div class="rule"></div><div class="big gold">All of it generated.</div></div>`,
  s_voices: `<div class="center shadow"><div class="big">357 voiced lines</div><div class="rule"></div><div class="mid gold">An AI voice cast</div></div>`,
  s_dev: `<div class="center shadow"><div class="big">One developer.</div><div class="big gold">Working with AI.</div></div>`,
  s_far: `<div class="center shadow"><div class="mid">This is how far<br>game development has come.</div></div>`,
  end: `<div class="center black"><div class="kanji">開手</div><div class="title">KENTA</div><div class="sub">THE OPEN HAND</div><div class="rule"></div><div class="small" style="margin-top:0">Play it in your browser</div><div class="url">kenta-i.vercel.app</div><div class="credit">Built on the Madness Engine &nbsp;·&nbsp; Made with AI</div></div>`,
};
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, html] of Object.entries(cards)) {
  await p.setContent(`<!doctype html><meta charset=utf-8><style>${css}</style><body>${html}</body>`);
  await p.evaluate(async () => { await document.fonts.load('700 50px Barlow'); await document.fonts.load('700 50px Mincho'); await document.fonts.load('600 50px Barlow'); await document.fonts.ready; });
  await p.waitForTimeout(150);
  await p.screenshot({ path: `cards/${name}.png`, omitBackground: true });
}
await b.close();
