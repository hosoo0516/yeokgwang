// 공유 그림(1200x630)을 설치된 Chrome이나 Edge로 찍어 public/og에 저장한다. npm start로 켜 둔 화면을 쓴다.
// 장면을 바꿨을 때만 다시 실행한다. `node scripts/og.mjs home naksan`처럼 이름을 주면 그것만 찍는다.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { places } from '../src/places.js';
import { sumOf, nextBright } from '../src/day.js';
const run = promisify(execFile), SITE = process.env.SITE || 'http://localhost:4173/';
const cands = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].filter(Boolean);
let bin; for (const c of cands) if (!bin && await access(c).then(() => 1, () => 0)) bin = c;
if (!bin) throw new Error('Chrome이나 Edge를 찾지 못했습니다. BROWSER_PATH로 알려 주세요.');
const { spots } = await (await fetch(`${SITE}3d/spots.json`)).json();
// 얼굴이 밝게 나오는 봄날을 골라 찍는다
const shot = (name, id) => { const s = spots.find((x) => x.id === id), d = nextBright(s, '2027-04-20'); return [name, `${SITE}places/${id}/?og=1&d=${d}&t=${sumOf(s, d).best.min}`]; };
const want = process.argv.slice(2), jobs = [shot('home', 'gwangan-bridge'), ...places.map((p) => shot(p.id, p.id))].filter(([n]) => !want.length || want.includes(n));
const tmp = await mkdtemp(join(tmpdir(), 'yk-og-'));
await Promise.all([0, 1, 2].map(async (w) => {
  for (let i = w; i < jobs.length; i += 3) {
    const [name, url] = jobs[i];
    await run(bin, ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(tmp, `p${w}`)}`, '--window-size=1200,630', '--virtual-time-budget=20000', `--screenshot=${fileURLToPath(new URL(`../public/og/${name}.jpg`, import.meta.url))}`, url], { timeout: 55000 });
  }
}));
await rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
console.log(`공유 그림 ${jobs.length}장을 만들었습니다.`);
