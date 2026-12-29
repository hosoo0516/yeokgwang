// 순위 지도: 핀 숫자는 GenRank 순위, 핀 색은 고른 시각에 얼굴에 닿는 빛
import { KOREA, HAN, onKorea, onSeoul } from './korea.js';
const $ = (id) => document.getElementById(id);
const SAY = { good: '얼굴 밝음', edge: '반쪽 어둠', back: '역광', top: '눈 밑 그늘', shade: '그늘', low: '해 낮음', night: '해 없음' };
const INK = { good: '#13262c', edge: '#13262c', top: '#13262c', shade: '#13262c', back: '#fff', low: '#13262c', night: '#fff' };
// 이름표가 겹치지 않도록 핀을 옮겨 놓는 자리. 앞은 핀 x·y, 뒤는 이름 방향
const SEOUL = [316, 14], PIN = {
  bukchon: [400, 44, 1], gyeongbokgung: [372, 92, 0], naksan: [468, 98, 1], 'n-seoul-tower': [424, 156, 0], 'seoul-forest': [536, 178, 0], banpo: [432, 268, 1],
  'jeonju-hanok': [104, 300, 1], donggung: [396, 340, 1], cheomseongdae: [396, 384, 1], bulguksa: [396, 428, 1], 'gwangan-bridge': [396, 478, 1], gamcheon: [356, 528, 1], seongsan: [150, 548, 1],
};
let list, api, now = { ymd: '', min: 0 }, on = '', open = false;
const dotOf = (s) => (PIN[s.id][1] < 290 && s.area.startsWith('서울') ? onSeoul(...s.stand).map((v, i) => v + SEOUL[i]) : onKorea(...s.stand).map((v, i) => v + [4, 10][i]));

export function start(l, a) {
  list = l; api = a;
  const [sx, sy] = onKorea(37.56, 127).map((v, i) => v + [4, 10][i]);
  $('chart').innerHTML = `<path d="${KOREA}" transform="translate(4 10)" fill="#fff" stroke="#8fa6ae" stroke-width="1.2"/>
<path d="M${sx} ${sy}L${SEOUL[0]} 22M${sx} ${sy}L${SEOUL[0]} 296" stroke="#8fa6ae" stroke-width="1.5" fill="none"/><circle cx="${sx}" cy="${sy}" r="6" fill="#13262c"/>
<svg x="${SEOUL[0]}" y="${SEOUL[1]}" width="276" height="290"><rect width="276" height="290" fill="#fff"/><path d="${HAN}" fill="none" stroke="#a9d3e2" stroke-width="26" stroke-linejoin="round"/></svg>
<rect x="${SEOUL[0]}" y="${SEOUL[1]}" width="276" height="290" fill="none" stroke="#8fa6ae" stroke-width="1.5"/><text x="${SEOUL[0] + 12}" y="${SEOUL[1] + 278}" style="font-weight:900">서울</text>
${list.spots.map((s) => { const [x, y, r] = PIN[s.id], [a0, b0] = dotOf(s); return `<path d="M${a0} ${b0}L${x} ${y}" stroke="#13262c" stroke-width="1.5"/><circle cx="${a0}" cy="${b0}" r="4" fill="#13262c"/>`; }).join('')}
${list.spots.map((s) => { const [x, y, r] = PIN[s.id]; return `<g class="pin" data-id="${s.id}" role="button" tabindex="0"><rect x="${r ? x - 24 : x - 24}" y="${y - 24}" width="${s.name.length * 17 + 60}" height="48" fill="transparent"/><circle cx="${x}" cy="${y}" r="20"/><text x="${x}" y="${y + 7}" text-anchor="middle" class="no">${s.rank ?? ''}</text><text class="name" x="${r ? x + 27 : x}" y="${r ? y + 7 : y + 42}" ${r ? '' : 'text-anchor="middle"'}>${s.name}</text></g>`; }).join('')}`;
  $('mini').querySelector('svg').innerHTML = `<path d="${KOREA}" fill="#dbe7eb" stroke="#13262c" stroke-width="5"/>${list.spots.map((s) => { const [x, y] = onKorea(...s.stand); return `<circle data-id="${s.id}" cx="${x}" cy="${y}" r="13" stroke="#13262c" stroke-width="4"/>`; }).join('')}`;
  $('ranks').innerHTML = list.spots.map((s) => `<li data-id="${s.id}"><button data-id="${s.id}"><b>${s.rank ? `${s.rank}위` : ''}</b><span><strong>${s.name}</strong></span><i></i><small></small></button></li>`).join('');
  $('atlas-src').innerHTML = list.week ? `AI 추천 관광 명소 ${list.total}곳 가운데 여기서 볼 수 있는 ${list.spots.length}곳이에요. 빠진 순위는 실내이거나 해외이거나 아직 3D로 세우지 않은 곳이에요. <a href="${list.url}">전체 순위 보기</a><br>출처: GenRank.com, ${list.week}` : '출처: GenRank.com';
  const pickOf = (e) => e.target.closest('[data-id]')?.dataset.id;
  $('chart').addEventListener('click', (e) => { const id = pickOf(e); if (id) api.go(id, true); });
  $('chart').addEventListener('keydown', (e) => { const id = pickOf(e); if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); api.go(id, true); } });
  $('ranks').addEventListener('click', (e) => { const id = pickOf(e); if (id) api.go(id, true); });
  $('mini').addEventListener('click', () => { open = true; $('atlas').hidden = false; $('mini').setAttribute('aria-expanded', 'true'); paint(now.ymd, now.min, true); $('shut').focus(); });
  $('shut').addEventListener('click', () => { close(); $('mini').focus(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { close(); $('mini').focus(); } });
  $('atlas-range').addEventListener('input', (e) => api.time(Number(e.target.value)));
}
export function close() { open = false; $('atlas').hidden = true; $('mini').setAttribute('aria-expanded', 'false'); }
export function pick(id) { on = id; for (const e of document.querySelectorAll('#chart .pin,#ranks li')) e.classList.toggle('on', e.dataset.id === id); }
let bestDay = '';
export function paint(ymd, min) {
  now = { ymd, min }; if (!list) return;
  const kind = Object.fromEntries(list.spots.map((s) => [s.id, api.light(s, ymd, min)]));
  for (const c of $('mini').querySelectorAll('circle')) { c.setAttribute('fill', api.HUE[kind[c.dataset.id]]); c.setAttribute('r', c.dataset.id === on ? 22 : 13); }
  if (!open) return;
  const good = list.spots.filter((s) => kind[s.id] === 'good').length, top = list.spots[0], [, m, d] = ymd.split('-').map(Number);
  $('atlas-say').innerHTML = `${good ? `${list.spots.length}곳 중 ${good}곳에서 얼굴이 밝아요` : '지금은 얼굴이 밝은 곳이 없어요'}${top.rank === 1 && kind[top.id] !== 'good' ? `.<br>1위 ${top.name}${/[가-힣]$/.test(top.name) && (top.name.charCodeAt(top.name.length - 1) - 0xac00) % 28 ? '은' : '는'} ${{ back: '역광이에요', edge: '반쪽이 어두워요', shade: '그늘이에요', top: '해가 너무 높아요', low: '해가 너무 낮아요', night: '해가 없어요' }[kind[top.id]]}` : ''}`;
  $('atlas-key').innerHTML = `숫자는 AI 추천 순위, 색은 그 시각의 빛 ${Object.keys(SAY).filter((k) => Object.values(kind).includes(k)).map((k) => `<span><i style="background:${api.HUE[k]}"></i>${SAY[k]}</span>`).join('')}`;
  $('atlas-clock').textContent = `${m}월 ${d}일 ${api.clock(min)}`; $('atlas-range').value = min;
  for (const g of $('chart').querySelectorAll('.pin')) { const k = kind[g.dataset.id], s = list.spots.find((x) => x.id === g.dataset.id); g.querySelector('circle').setAttribute('fill', api.HUE[k]); g.querySelector('.no').style.fill = INK[k]; g.setAttribute('aria-label', `${s.rank ? `${s.rank}위 ` : ''}${s.name}, ${SAY[k]}`); }
  for (const li of $('ranks').children) { const k = kind[li.dataset.id], i = li.querySelector('i'); i.textContent = SAY[k]; i.style.background = api.HUE[k]; i.style.color = INK[k]; }
  if (bestDay !== ymd) { bestDay = ymd; for (const li of $('ranks').children) { const t = api.best(list.spots.find((s) => s.id === li.dataset.id), ymd); li.querySelector('small').textContent = t ? `가장 밝은 때 ${t}` : '이날은 밝은 시간이 없어요'; } }
}
