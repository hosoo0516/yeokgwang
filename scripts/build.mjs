// data/genrank.json, 명소 좌표, 지도 자료로 dist/에 정적 페이지를 만든다. 모든 주소가 같은 3D 화면(public/3d/index.html)을 쓴다.
import { mkdir, readFile, writeFile, rm, cp, access } from 'node:fs/promises';
import { places } from '../src/places.js';
import { clock } from '../src/light.js';
import { SAY, esc, weekKo, josa, spotLine, whenText, fixText, yearOf, yearTable, darkText, orderHead, orderList, plateText, rankNote, pickLine, rankRows, rankSource, sourceLine, weekStrip, soonList } from '../src/views.js';
import { sumOf, topBright } from '../src/day.js';
import { link, usable } from '../src/genrank.js';
import { plain, whySkipped } from '../src/skip.js';
import { SPOTS } from '../src/spots.js';
import { skyline } from '../src/shade.js';
import { bearing } from '../src/sun.js';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
const sampleRun = process.argv.includes('--sample');
const BASE = (process.env.BASE_PATH || '').replace(/\/$/, '');
const ORIGIN = (process.env.SITE_ORIGIN || 'http://localhost:4173').replace(/\/$/, '');
const data = await readFile(new URL(sampleRun ? 'test/fixtures/sample.json' : 'data/genrank.json', root), 'utf8').then(JSON.parse).catch(() => {
  console.error('data/genrank.json이 없습니다. npm run data로 먼저 받거나, 화면만 볼 때는 npm run build -- --sample을 쓰세요.'); process.exit(1);
});
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// ── 명소 목록: GenRank 순위 + 미리 계산한 하늘선(건물과 산이 해를 가리는 높이)
const spots = [];
for (const [id, s] of Object.entries(SPOTS)) {
  const map = JSON.parse(await readFile(new URL(`public/3d/map/${id}.json`, root), 'utf8')), r = data.rankings.find((x) => x.place === id), p = places.find((x) => x.id === id);
  const pick = data.questions.map((x) => ({ x, k: x.picks.find((y) => y.place === id) })).filter((y) => y.k?.mentions).sort((a, c) => c.k.mentions - a.k.mentions)[0];
  spots.push({ id, name: p.name, area: p.area, rank: r?.rank ?? null, prev: r?.prev ?? null, url: r ? link.entity(r.slug) : link.category, stand: s.stand,
    cam: Math.round(bearing({ lat: s.stand[0], lon: s.stand[1] }, { lat: s.look[0], lon: s.look[1] }) * 10 - (s.aside || 0) * 10) / 10, where: s.where, back: s.back, side: s.side, fov: s.fov || 34, tilt: s.tilt || 0, ahead: s.ahead || 230, haze: s.haze || 5200, wear: s.wear || '',
    pick: pick ? { q: pick.x.text, name: pick.k.name, n: pick.k.mentions, of: pick.k.trials, url: link.question(pick.x.slug) } : null, sky: [...skyline(map)].map((v) => Math.round(v * 10) / 10) });
}
spots.sort((a, c) => (a.rank ?? 999) - (c.rank ?? 999));
const byId = Object.fromEntries(spots.map((s) => [s.id, s]));
// 따로 페이지를 두는 질문: 낮에 찾아갈 곳을 물은 것만
const asks = data.questions.filter(usable).map((x) => ({ slug: x.slug, text: x.text, url: link.question(x.slug), picks: x.picks.map((k) => ({ id: k.place, n: k.mentions, of: k.trials })) }));

const src = { url: link.category, week: data.sample ? '' : data.week, total: data.total };
const others = (data.others || []).map((o) => ({ rank: o.rank, name: plain(o.name), url: link.entity(o.slug), why: whySkipped(o.name) }));

// ── 페이지
function answersFact(list) {
  const n = list.reduce((a, x) => a + (x.answers || 0), 0), t = list.reduce((a, x) => a + (x.withTime || 0), 0), w = list.reduce((a, x) => a + (x.withLight || 0), 0);
  if (!n) return '';
  return `<p class="ai">명소를 추천한 AI 답변 ${n}개 가운데 갈 시각이나 시간대를 적은 답은 <b>${t}개</b>, 역광이나 햇빛 방향을 적은 답은 <b>${w}개</b>였어요. <a href="${list.length === 1 ? link.question(list[0].slug) : link.category}">답변 원문 보기</a> <span>${weekKo(list[0].week)}, 사진을 콕 집어 물은 질문은 아니에요. 답변에서 낱말을 찾아 셌어요</span></p>`;
}
const shell = await readFile(new URL('public/3d/index.html', root), 'utf8');
const swap = (html, from, to) => { if (!html.includes(from)) throw new Error(`public/3d/index.html에서 찾지 못했습니다: ${from}`); return html.replace(from, () => to); };
const fill = (html, id, text) => swap(html, html.match(new RegExp(`id="${id}"[^>]*>[^<]*`))?.[0] ?? `id="${id}"`, `${html.match(new RegExp(`id="${id}"[^>]*>`))?.[0]}${text}`);
const all = [];
// path: 주소, id: 처음 보여 줄 명소, ask: 질문 페이지일 때 그 질문
async function put({ path, title, desc, og, id, ask, named }) {
  const root = `${BASE}/`;
  const s = byId[id], sum = sumOf(s, today), url = `${ORIGIN}${BASE}${path}`, up = '../'.repeat(path.split('/').length - 2);
  const meta = `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${data.sample ? '<meta name="robots" content="noindex">' : ''}<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="역광 주의"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ORIGIN}${BASE}/og/${og}.jpg"><meta name="twitter:card" content="summary_large_image">`;
  let html = swap(shell, shell.match(/<title>.*?<\/title><meta name="robots" content="noindex">/)?.[0] ?? '<title>', meta);
  html = swap(html, '<head>', `<head><base href="${up}3d/">`);
  html = swap(html, 'data-place="" data-ask=""', `data-place="${id}" data-ask="${ask?.slug || ''}" data-built="${today}"${path === '/' ? ' data-home="1"' : ''}`);
  // 출처와 순위도 HTML에 바로 적는다. 숫자마다 그 값이 나온 GenRank.com 페이지로 링크를 단다
  html = swap(html, '<a id="plate" hidden></a>', `<a id="plate" href="${s.url}">${plateText(s)}</a>`);
  html = swap(html, '<!--순위 결론-->', pickLine(spots, s, today, root));
  html = swap(html, '<!--이번 주말-->', weekStrip(spots, today, root, src));
  html = swap(html, '<!--순위 목록-->', rankRows(spots, others));
  html = swap(html, '<!--순위 출처-->', rankSource(src, data.questions.map((x) => ({ text: x.text, url: link.question(x.slug) })), today));
  html = swap(html, '<!--목록 출처-->', `순위를 누르면 GenRank.com의 그 페이지가 열려요. ${sourceLine(src, today)}`);
  html = swap(html, '<!--달라지는 것-->', soonList(spots, today, root, src));
  html = swap(html, '<!--이 명소 순위-->', rankNote(s, src, today));
  // 자바스크립트가 돌기 전에도, 검색엔진도 답을 읽을 수 있게 오늘의 결과를 미리 적는다
  if (named) html = fill(html, 'title', s.name);
  for (const [k, v] of Object.entries({ spot: spotLine(s), src: whenText(sum, today), clock: clock(sum.best.min), verdict: SAY[sum.best.kind], rise: `해 뜸 ${clock(sum.sunrise)}`, set: `해 짐 ${clock(sum.sunset)}`, fix: fixText(sum) })) html = fill(html, k, v);
  html = swap(html, '<!--목록 제목-->', esc(orderHead(today, ask)));
  html = swap(html, '<!--목록-->', orderList(spots, today, `${BASE}/`, ask));
  html = swap(html, '<!--질문-->', `<a href="${BASE}/"${ask ? '' : ' aria-current="page"'}>전체</a>${asks.map((x) => `<a href="${BASE}/questions/${x.slug}/"${x === ask ? ' aria-current="page"' : ''}>“${esc(x.text)}”</a>`).join('')}`);
  html = swap(html, '<!--달마다-->', yearTable(s, yearOf(today)));
  html = swap(html, '<!--답변-->', `${first}${answersFact(ask ? data.questions.filter((x) => x.slug === ask.slug) : data.questions)}`);
  const dir = new URL(`.${path}`, dist); await mkdir(dir, { recursive: true }); await writeFile(new URL('index.html', dir), html); all.push(path);
}

await rm(dist, { recursive: true, force: true });
await cp(new URL('public/', root), dist, { recursive: true });
for (const f of ['sun', 'light', 'shade', 'day', 'views']) await cp(new URL(`src/${f}.js`, root), new URL(`${f}.js`, dist));
const top = spots[0], first = top.rank ? `<p class="ai">AI 추천 ${top.rank}위 ${josa(top.name, '은', '는')} ${darkText(top, yearOf(today))} <a href="${top.url}">순위 보기</a></p>` : '';
await put({ path: '/', id: topBright(spots, today).id, og: 'home', title: '역광 주의 | 명소마다 얼굴이 밝게 나오는 시각', desc: 'AI가 추천한 명소에서 몇 시에 서야 얼굴이 밝게 찍히는지, 해와 그늘을 3D로 보여 드려요.' });
for (const s of spots) await put({ path: `/places/${s.id}/`, id: s.id, og: s.id, named: true, title: `${s.name} 사진, 몇 시에 찍어야 얼굴이 밝을까 | 역광 주의`,
  desc: `${s.area} ${s.name}, ${s.where}에서 ${josa(s.back, '을', '를')} 배경으로 찍을 때 역광과 그늘을 피하는 시각을 날마다 알려 드려요.` });
for (const x of asks) await put({ path: `/questions/${x.slug}/`, id: x.picks[0].id, ask: x, og: x.picks[0].id, named: true,
  title: `${x.text} 얼굴이 밝은 시각 순서로 | 역광 주의`, desc: `“${x.text}”에 AI가 답한 명소를 얼굴이 밝게 찍히는 시각 순서로 늘어놓았어요.` });
// 먼저 보낸 /3d/ 링크는 첫 주소로 넘긴다
await writeFile(new URL('3d/index.html', dist), `<!doctype html><html lang="ko"><meta charset="utf-8"><title>역광 주의</title><meta name="robots" content="noindex"><link rel="canonical" href="${ORIGIN}${BASE}/"><script>location.replace('../' + location.search)</script><p><a href="../">역광 주의 열기</a></p></html>`);

await writeFile(new URL('3d/spots.json', dist), JSON.stringify({ src, questions: asks, spots }));
// 없는 주소로 들어오면 갈 수 있는 명소를 알려 준다
await writeFile(new URL('404.html', dist), `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>없는 주소예요 | 역광 주의</title><meta name="robots" content="noindex"><link rel="stylesheet" href="${BASE}/3d/3d.css"></head><body><main class="more lost"><div><h1>이 주소에는 명소가 없어요</h1><p>아래에서 골라 주세요. 오늘 얼굴이 밝은 시각 순서예요.</p><ol id="order">${orderList(spots, today, `${BASE}/`)}</ol><p class="small">${sourceLine(src, today)}</p><p><a href="${BASE}/">첫 화면으로</a></p></div></main></body></html>`);
await writeFile(new URL('robots.txt', dist), data.sample ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}${BASE}/sitemap.xml\n`);
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map((u) => `<url><loc>${ORIGIN}${BASE}${u}</loc><lastmod>${today}</lastmod></url>`).join('')}</urlset>`);
await writeFile(new URL('.nojekyll', dist), '');
for (const n of ['home', ...spots.map((s) => s.id)]) await access(new URL(`og/${n}.jpg`, dist)).catch(() => console.warn(`공유 그림이 없습니다: og/${n}.jpg (node scripts/og.mjs)`));
console.log(`${data.sample ? '견본' : data.week} 페이지 ${all.length}개를 만들었습니다.`);
