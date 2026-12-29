// 서버(정적 생성)와 브라우저가 함께 쓰는 화면 조각
import { dayLight, summarize, clock } from './light.js';
import { places } from './places.js';
import { link } from './genrank.js';
export const byId = Object.fromEntries(places.map((p) => [p.id, p]));
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const dateKo = (ymd) => { const [, m, d] = ymd.split('-').map(Number); return `${m}월 ${d}일`; };
export const weekKo = (w) => (w ? `${dateKo(w)} 주 측정` : '');
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };

export function bestText(s) {
  if (s.status === 'never') return '이날은 종일 역광';
  if (s.status === 'weak') return '이날은 옆빛만 들어요';
  return clock(s.best.min);
}
export const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
export function windowText(s) {
  if (!s.windows.length) return s.status === 'never' ? '해가 계속 등 뒤에 있어요' : '얼굴 반쪽이 어두워요';
  return s.windows.map((w) => (w.from === w.to ? `${hm(w.from)} 무렵` : `${hm(w.from)}~${hm(w.to)}`)).join(', ');
}

// 추천 명소를 이날 얼굴이 가장 밝은 시각 순서로 늘어놓는다
export function lightOrder(data, ymd, base, slug) {
  const q = slug && data.questions.find((x) => x.slug === slug);
  const rows = data.rankings
    .map((r) => ({ r, p: byId[r.place], pick: q?.picks.find((x) => x.place === r.place) }))
    .concat(q ? q.picks.filter((x) => !data.rankings.some((r) => r.place === x.place)).map((x) => ({ r: null, p: byId[x.place], pick: x })) : [])
    .filter((x) => x.p && x.p.fixed && (!q || x.pick))
    .map((x) => ({ ...x, s: summarize(dayLight(ymd, x.p.lat, x.p.lon, x.p.cam)) }))
    .sort((a, b) => (a.s.status === 'good' ? a.s.best.min : 9999) - (b.s.status === 'good' ? b.s.best.min : 9999));
  return rows.map(({ r, p, pick, s }) => {
    const src = pick && pick.mentions
      ? `<a href="${link.question(q.slug)}" rel="noopener">AI 답변 ${pick.trials}개 중 ${pick.mentions}개가 언급</a>`
      : r?.rank ? `<a href="${link.entity(r.slug)}" rel="noopener">관광 명소 ${r.rank}위</a>` : '<span>순위 연결 전</span>';
    return `<li class="${s.status}"><a class="go" href="${base}/places/${p.id}/?d=${ymd}"><b>${bestText(s)}</b><strong>${p.name}</strong><em>${p.stand}에서 ${josa(p.back, '을', '를')} 배경으로</em></a><small>${src}</small></li>`;
  }).join('');
}

// 고른 시각에 역광인 추천 명소
export function backlitAt(data, ymd, min, slug) {
  const list = (slug && data.questions.find((x) => x.slug === slug)?.picks) || data.rankings;
  const all = list.map((r) => byId[r.place]).filter((p) => p?.fixed);
  const bad = all.filter((p) => dayLight(ymd, p.lat, p.lon, p.cam).find((x) => x.min === min)?.kind === 'back');
  return { all: all.length, bad };
}
export function backlitText(data, ymd, min, slug) {
  const { all, bad } = backlitAt(data, ymd, min, slug);
  const head = `${dateKo(ymd)} ${clock(min)}, AI 추천 명소 ${all}곳 가운데 `;
  return bad.length ? `${head}<b>${bad.length}곳은 역광</b>이에요. ${bad.map((p) => p.name).join(', ')}.` : `${head}역광인 곳은 없어요.`;
}
