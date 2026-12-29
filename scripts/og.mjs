// 첫 화면 그림은 npm start로 켜 둔 3D 화면을 찍는다. `node scripts/og.mjs home`이면 그것만 다시 찍는다.
// 공유 그림(1200x630)을 설치된 Edge/Chrome으로 그려 public/og에 저장한다. 명소를 바꿨을 때만 다시 실행한다.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { places } from '../src/places.js';
import { faceLight } from '../src/light.js';
import { scene } from '../src/scene.js';
const run = promisify(execFile);
const cands = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].filter(Boolean);
let bin; for (const c of cands) if (!bin && await access(c).then(() => 1, () => 0)) bin = c;
if (!bin) throw new Error('Edge나 Chrome을 찾지 못했습니다. BROWSER_PATH로 알려 주세요.');
const tmp = await mkdtemp(join(tmpdir(), 'yk-og-'));
const half = (art, az, side) => { const l = faceLight({ az, alt: 24 }, 0); return `<div style="${side}"><svg viewBox="40 60 300 380" preserveAspectRatio="xMidYMax slice">${scene(art, l, az, 0).replace(/(id="|url\(#)(sky|sk|hr|tp)/g, `$1${side[0]}$2`)}</svg></div>`; };
const html = (title, art) => `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:grid;grid-template-columns:300px 300px 600px;font-family:'Malgun Gothic',sans-serif;background:#ffc21a;color:#13262c;overflow:hidden}svg{display:block;width:300px;height:630px}section{padding:64px 48px;display:flex;flex-direction:column;justify-content:space-between}h1{margin:0;font-size:66px;line-height:1.2;letter-spacing:-.05em;font-weight:700;word-break:keep-all}p{margin:0;font-size:30px;font-weight:700}</style>${half(art, 15, 'left:0')}${half(art, 170, 'right:0')}<section><h1>${title}</h1><p>역광 주의</p></section>`;
await run(bin, ['--headless=new', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--user-data-dir=${join(tmp, 'home')}`, '--window-size=1200,630', '--virtual-time-budget=20000', `--screenshot=${fileURLToPath(new URL('../public/og/home.png', import.meta.url))}`, 'http://localhost:4173/?og=1&p=gwangan-bridge&d=2026-12-30&t=990'], { timeout: 55000 });
const jobs = process.argv[2] === 'home' ? [] : places.map((p) => [p.id, `${p.name},<br>몇 시에 찍을까요?`, p.art]);
await Promise.all([0, 1, 2].map(async (w) => {
  for (let i = w; i < jobs.length; i += 3) {
    const [id, title, art] = jobs[i], f = join(tmp, `${id}.html`);
    await writeFile(f, html(title, art));
    await run(bin, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(tmp, `p${w}`)}`, '--window-size=1200,630', `--screenshot=${fileURLToPath(new URL(`../public/og/${id}.png`, import.meta.url))}`, pathToFileURL(f).href], { timeout: 30000 });
  }
}));
await rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
console.log(`공유 그림 ${jobs.length + 1}장을 만들었습니다.`);
