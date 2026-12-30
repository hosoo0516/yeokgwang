// data/genrank.json과 명소 좌표로 dist/에 정적 페이지를 만든다.
import { mkdir, readFile, writeFile, rm, cp, access } from 'node:fs/promises';
import { places, DIRS } from '../src/places.js';
import { dayLight, summarize, clock } from '../src/light.js';
import { scene, strip, sceneLabel, VERDICT } from '../src/scene.js';
import { byId, esc, lightOrder, backlitText, bestText, windowText, dateKo, weekKo, josa, hm } from '../src/views.js';
import { link, usable } from '../src/genrank.js';
import { plain, whySkipped } from '../src/skip.js';
import { SPOTS } from '../src/spots.js';
import { skyline } from '../src/shade.js';
import { bearing } from '../src/sun.js';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
const sampleRun = process.argv.includes('--sample');
const BASE = (process.env.BASE_PATH || '').replace(/\/$/, '');
const ORIGIN = (process.env.SITE_ORIGIN || 'http://localhost:4173').replace(/\/$/, '');
const file = new URL(sampleRun ? 'test/fixtures/sample.json' : 'data/genrank.json', root);
const data = await readFile(file, 'utf8').then(JSON.parse).catch(() => {
  console.error('data/genrank.json이 없습니다. npm run data로 먼저 받거나, 화면만 볼 때는 npm run build -- --sample을 쓰세요.'); process.exit(1);
});
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const q = data.questions, pages = q.filter(usable);
const rankOf = (id) => data.rankings.find((r) => r.place === id);

function source(id) {
  if (data.sample) return '<p class="src">GenRank 데이터 연결 전 견본 화면이에요. 출처: GenRank.com</p>';
  const r = id && rankOf(id), out = [];
  if (r) out.push(`<a href="${link.entity(r.slug)}">${josa(r.name, '은', '는')} AI 추천 관광 명소 ${data.total}곳 중 ${r.rank}위</a>`);
  for (const x of id ? q : []) {
    const k = x.picks.find((y) => y.place === id);
    if (k) out.push(`<a href="${link.question(x.slug)}">“${esc(x.text)}”에서 최근 4주 답변 ${k.trials}개 중 ${k.mentions}개가 ${esc(josa(k.name, '을', '를'))} 언급</a>`);
  }
  if (!out.length) out.push(`<a href="${link.category}">AI 추천 관광 명소 순위</a>`);
  return `<ul class="src">${out.map((x) => `<li>${x}</li>`).join('')}</ul><p class="src">출처: GenRank.com, ${weekKo(data.week)}</p>`;
}
function answersFact(list) {
  const n = list.reduce((a, x) => a + (x.answers || 0), 0), t = list.reduce((a, x) => a + (x.withTime || 0), 0), w = list.reduce((a, x) => a + (x.withLight || 0), 0);
  if (!n) return '';
  return `<p class="ai">명소를 추천한 AI 답변 ${n}개 가운데 갈 시각이나 시간대를 적은 답은 <b>${t}개</b>, 역광이나 햇빛 방향을 적은 답은 <b>${w}개</b>였어요. <a href="${list.length === 1 ? link.question(list[0].slug) : link.category}">답변 원문 보기</a> <span>${weekKo(list[0].week)}, 사진을 콕 집어 물은 질문은 아니에요. 답변에서 낱말을 찾아 셌어요</span></p>`;
}
function months(p) {
  const y = Number(today.slice(0, 4)) + (today.slice(5) > '06-30' ? 1 : 0);
  return `<section class="year"><h2>${p.name}, 달마다 얼굴이 밝은 시간</h2><table><thead><tr><th>${y}년</th><th>가장 밝은 때</th><th>밝은 시간</th></tr></thead><tbody>${Array.from({ length: 12 }, (_, i) => {
    const s = summarize(dayLight(`${y}-${String(i + 1).padStart(2, '0')}-15`, p.lat, p.lon, p.cam));
    return `<tr class="${s.status}"><th>${i + 1}월</th><td>${s.status === 'good' ? hm(s.best.min) : bestText(s)}</td><td>${windowText(s)}</td></tr>`;
  }).join('')}</tbody></table><p class="note">매달 15일 기준. ${p.stand}에서 ${josa(p.back, '을', '를')} 볼 때(방위 ${p.cam}도)를 지도 좌표로 계산했어요.</p></section>`;
}

function page({ path, title, desc, h1, place, question, extra = '', og }) {
  const p = byId[place], rows = dayLight(today, p.lat, p.lon, p.cam), s = summarize(rows), l = s.best;
  const url = `${ORIGIN}${BASE}${path}`;
  const opts = places.map((x) => `<option value="${x.id}"${x.id === place ? ' selected' : ''}>${x.name}</option>`).join('');
  const cfg = { place, question, base: BASE, data: { rankings: data.rankings, questions: q } };
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${data.sample ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="역광 주의">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ORIGIN}${BASE}/og/${og}.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffc21a"><link rel="icon" href="${BASE}/icon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;600;800;900&display=swap"><link rel="stylesheet" href="${BASE}/style.css"></head>
<body>${data.sample ? '<p class="sample">견본 화면: GenRank 데이터를 아직 연결하지 않았어요</p>' : ''}
<main><div class="shoot"><div class="frame"><svg id="scene" viewBox="0 0 390 440" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${sceneLabel(p.name, clock(l.min), l)}">${scene(p.art, l, l.az, p.cam)}</svg></div>
<div class="panel"><h1>${h1}</h1>
<div class="pick"><label>어디서<select id="place">${opts}</select></label><label>언제<input id="date" type="date" value="${today}"></label>${p.fixed ? '' : `<label>배경 방향<select id="dir">${DIRS.map((d, i) => `<option value="${i * 45}">${d}쪽</option>`).join('')}</select></label>`}</div>
<p class="now"><span id="clock">${clock(l.min)}</span><strong id="verdict">${VERDICT[l.kind]}</strong></p>
<div class="slide"><input id="time" type="range" step="10" min="${rows[0].min}" max="${rows.at(-1).min}" value="${l.min}" aria-label="찍을 시각" style="background:${strip(rows)}"><div class="ends"><span id="rise">해 뜸 ${clock(s.sunrise)}</span><span id="set">해 짐 ${clock(s.sunset)}</span></div></div>
<p id="where">${p.fixed ? `${p.stand}에서 ${p.back} 쪽을 보고 찍을 때` : '북쪽 배경으로 찍을 때'}</p><p id="fix">밝은 시간: ${windowText(s)}</p><p id="sky"></p>
<div class="act"><button id="best" class="line" hidden></button><button id="save">캘린더에 담기</button><button id="send" class="line">같이 갈 사람에게 보내기</button><button id="live" class="line">지금 이 자리에서 재기</button><label id="selfiebox" hidden><input id="selfie" type="checkbox"> 셀카로 찍어요</label></div>
<p id="msg" role="status"></p>${source(place)}</div></div>
<noscript><p class="note">자바스크립트를 켜면 시간을 옮겨 볼 수 있어요.</p></noscript>
<section id="today"><h2>${question ? esc(q.find((x) => x.slug === question).text) : 'AI가 추천한 명소'}, <span id="orderdate">${dateKo(today)}</span> 빛 순서</h2>
<p id="fact">${backlitText(data, today, l.min, question)}</p><ol id="order">${lightOrder(data, today, BASE, question)}</ol>${answersFact(question ? q.filter((x) => x.slug === question) : q)}
<nav aria-label="질문별 명소"><a href="${BASE}/"${question ? '' : ' aria-current="page"'}>전체</a>${pages.map((x) => `<a href="${BASE}/questions/${x.slug}/"${x.slug === question ? ' aria-current="page"' : ''}>${esc(x.text)}</a>`).join('')}</nav></section>
${extra}</main>
<footer><p><a href="${BASE}/">역광 주의</a></p><p>데이터 출처: <a href="${link.category}">GenRank.com</a>${data.week ? `, ${weekKo(data.week)}` : ''}. AI가 추천한 정도이며 명소의 품질 순위가 아니에요.</p><p>해의 방향만 계산해요. 건물이나 산 그늘은 넣지 않았고, 배경 방향은 지도 좌표로 잡아 현장과 조금 다를 수 있어요.</p><p>좌표 © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. 구름 예보 <a href="https://open-meteo.com/">Open-Meteo</a>.</p></footer>
<script type="application/json" id="cfg">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script type="module" src="${BASE}/app.js"></script></body></html>`;
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('public/', root), dist, { recursive: true });
for (const f of ['app', 'sun', 'light', 'scene', 'places', 'views', 'genrank', 'shade']) await cp(new URL(`src/${f}.js`, root), new URL(`${f}.js`, dist));
const all = [];
const put = async (path, html) => { const d = new URL(`.${path}`, dist); await mkdir(d, { recursive: true }); await writeFile(new URL('index.html', d), html); all.push(path); };
const lead = data.rankings.map((r) => byId[r.place]).find((p) => p.fixed && p.id === 'gwangan-bridge') || data.rankings.map((r) => byId[r.place]).find((p) => p.fixed);
// 첫 화면은 3D 화면이다. 같은 파일을 /3d/에도 두어 먼저 보낸 링크가 계속 열린다.
{
  const title = '역광 주의 | 명소마다 얼굴이 밝게 나오는 시각', desc = 'AI가 추천한 명소에서 몇 시에 서야 얼굴이 밝게 찍히는지, 해와 그늘을 3D로 보여 드려요.', url = `${ORIGIN}${BASE}/`;
  const html = (await readFile(new URL('public/3d/index.html', root), 'utf8')).replace('<!--답변-->', answersFact(q));
  const meta = `<title>${title}</title><meta name="description" content="${desc}">${data.sample ? '<meta name="robots" content="noindex">' : ''}<link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="역광 주의"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:image" content="${url}og/home.png"><meta name="twitter:card" content="summary_large_image">`;
  const head = /<title>.*?<\/title><meta name="robots" content="noindex">/;
  if (!head.test(html)) throw new Error('public/3d/index.html의 제목 줄을 찾지 못했습니다.');
  await put('/', html.replace('<head>', '<head><base href="3d/">').replace(head, () => meta));
  await writeFile(new URL('3d/index.html', dist), html.replace(head, (m) => `${m}<link rel="canonical" href="${url}">`));
}
for (const p of places) await put(`/places/${p.id}/`, page({ path: `/places/${p.id}/`, place: p.id, og: p.id,
  title: `${p.name} 사진, 몇 시에 찍어야 얼굴이 밝을까 | 역광 주의`,
  desc: p.fixed ? `${p.area} ${p.name}, ${p.stand}에서 ${josa(p.back, '을', '를')} 배경으로 찍을 때 역광을 피하는 시각을 달마다 알려 드려요.` : `${p.area} ${p.name}에서 찍고 싶은 방향을 고르면 얼굴이 밝은 시각을 알려 드려요.`,
  h1: `${p.name},<br>몇 시에 찍을까요?`, extra: p.fixed ? months(p) : '' }));
for (const x of pages) {
  const f = x.picks.map((k) => byId[k.place]).find((p) => p.fixed) || lead;
  await put(`/questions/${x.slug}/`, page({ path: `/questions/${x.slug}/`, place: f.id, question: x.slug, og: 'home',
    title: `${x.text} 얼굴이 밝은 시각 순서로 | 역광 주의`, desc: `“${x.text}”에 AI가 답한 명소를 얼굴이 밝게 찍히는 시각 순서로 늘어놓았어요.`, h1: `${f.name},<br>몇 시에 찍을까요?` }));
}
await writeFile(new URL('robots.txt', dist), data.sample ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}${BASE}/sitemap.xml\n`);
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map((u) => `<url><loc>${ORIGIN}${BASE}${u}</loc><lastmod>${today}</lastmod></url>`).join('')}</urlset>`);
// 3D 화면과 순위 지도에 쓰는 목록: GenRank 순위 + 미리 계산한 하늘선(건물과 산이 해를 가리는 높이)
const spots = [];
for (const [id, s] of Object.entries(SPOTS)) {
  const map = JSON.parse(await readFile(new URL(`public/3d/map/${id}.json`, root), 'utf8')), r = rankOf(id), p = byId[id];
  const pick = q.map((x) => ({ x, k: x.picks.find((y) => y.place === id) })).filter((y) => y.k?.mentions).sort((a, c) => c.k.mentions - a.k.mentions)[0];
  spots.push({ id, name: p.name, area: p.area, rank: r?.rank ?? null, prev: r?.prev ?? null, url: r ? link.entity(r.slug) : link.category, stand: s.stand,
    cam: Math.round(bearing({ lat: s.stand[0], lon: s.stand[1] }, { lat: s.look[0], lon: s.look[1] }) * 10 - (s.aside || 0) * 10) / 10, where: s.where, back: s.back, side: s.side, fov: s.fov || 34, tilt: s.tilt || 0, ahead: s.ahead || 230, haze: s.haze || 5200, wear: s.wear || '',
    pick: pick ? { q: pick.x.text, name: pick.k.name, n: pick.k.mentions, of: pick.k.trials, url: link.question(pick.x.slug) } : null, sky: [...skyline(map)].map((v) => Math.round(v * 10) / 10) });
}
spots.sort((a, c) => (a.rank ?? 999) - (c.rank ?? 999));
await writeFile(new URL('3d/spots.json', dist), JSON.stringify({ week: data.sample ? '' : weekKo(data.week), total: data.total, url: link.category, asked: data.questions.map((x) => x.text), spots,
  others: (data.others || []).map((o) => ({ rank: o.rank, name: plain(o.name), why: whySkipped(o.name) })) }));
await writeFile(new URL('.nojekyll', dist), '');
await access(new URL('og/home.png', dist)).catch(() => console.warn('공유 그림이 없습니다: node scripts/og.mjs'));
console.log(`${data.sample ? '견본' : data.week} 페이지 ${all.length}개를 만들었습니다.`);
