// 순위 지도: 핀 숫자는 GenRank 순위, 고른 시각에 얼굴이 밝은 곳만 불이 켜진다
import { KOREA, HAN, onKorea, onSeoul } from './korea.js';
const $ = (id) => document.getElementById(id);
const SAY = { good: '얼굴 밝음', edge: '반쪽 어둠', back: '역광', top: '눈 밑 그늘', shade: '그늘', low: '해 낮음', night: '해 없음' };
// 이름표가 겹치지 않도록 핀을 옮겨 놓는 자리. 앞은 핀 x·y, 뒤는 이름 방향
const SEOUL = [316, 14], PIN = {
  bukchon: [400, 42, 1], gyeongbokgung: [350, 62, 0], naksan: [528, 104, 0], 'n-seoul-tower': [384, 150, 0], 'seoul-forest': [494, 204, 0], banpo: [414, 220, 0],
  'jeonju-hanok': [80, 340, 1], donggung: [396, 340, 1], cheomseongdae: [396, 384, 1], bulguksa: [396, 428, 1], 'gwangan-bridge': [396, 478, 1], gamcheon: [356, 528, 1], seongsan: [150, 556, 1],
};
let list, api, now = { ymd: '', min: 0 }, on = '', open = false;
const dotOf = (s) => (PIN[s.id][1] < 290 && s.area.startsWith('서울') ? onSeoul(...s.stand).map((v, i) => v + SEOUL[i]) : onKorea(...s.stand).map((v, i) => v + [4, 10][i]));

export function start(l, a) {
  list = l; api = a;
  const [sx, sy] = onKorea(37.56, 127).map((v, i) => v + [4, 10][i]);
  $('chart').innerHTML = `<defs><radialGradient id="lamp"><stop offset="0" stop-color="#ffd993" stop-opacity=".95"/><stop offset=".45" stop-color="#ffc872" stop-opacity=".36"/><stop offset="1" stop-color="#ffc872" stop-opacity="0"/></radialGradient></defs>
<path d="${KOREA}" transform="translate(4 10)" fill="rgba(255,255,255,.13)" stroke="rgba(255,255,255,.3)" stroke-width=".8"/>
<path d="M${sx} ${sy}L${SEOUL[0]} 24M${sx} ${sy}L${SEOUL[0]} 294" stroke="rgba(255,255,255,.35)" fill="none"/><circle cx="${sx}" cy="${sy}" r="3.4" fill="#fff"/>
<svg x="${SEOUL[0]}" y="${SEOUL[1]}" width="276" height="290"><rect width="276" height="290" rx="10" fill="rgba(255,255,255,.09)"/><path d="${HAN}" fill="none" stroke="rgba(150,196,220,.3)" stroke-width="24" stroke-linejoin="round"/></svg>
<text x="${SEOUL[0] + 14}" y="${SEOUL[1] + 274}" opacity=".75">서울</text>
${list.spots.map((s) => { const [x, y] = PIN[s.id], [a0, b0] = dotOf(s); return `<path d="M${a0} ${b0}L${x} ${y}" stroke="rgba(255,255,255,.6)"/><circle cx="${a0}" cy="${b0}" r="3.4" fill="#fff"/>`; }).join('')}
${list.spots.map((s) => { const [x, y, r] = PIN[s.id]; return `<g class="pin" data-id="${s.id}" role="button" tabindex="0"><circle class="halo" cx="${x}" cy="${y}" r="46"/><rect x="${x - 24}" y="${y - 24}" width="${s.name.length * 16 + 60}" height="48" fill="transparent"/><circle class="dot" cx="${x}" cy="${y}" r="18"/><text x="${x}" y="${y + 6}" text-anchor="middle" class="no">${s.rank ?? ''}</text><text class="name" x="${r ? x + 27 : x}" y="${r ? y + 6 : y + 38}" ${r ? '' : 'text-anchor="middle"'}>${s.name}</text></g>`; }).join('')}`;
  $('mini').querySelector('svg').innerHTML = `<path d="${KOREA}" fill="#e6dfd2" stroke="#a89f91" stroke-width="3"/>${list.spots.map((s) => { const [x, y] = onKorea(...s.stand); return `<circle data-id="${s.id}" cx="${x}" cy="${y}" r="12"/>`; }).join('')}`;
  // 3D가 있는 곳은 누를 수 있는 큰 줄, 없는 곳은 이유를 적은 흐린 줄. 번호가 끊기지 않게 한 목록에 섞는다
  $('ranks').innerHTML = [...list.spots, ...list.others].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map((s) => s.why ? `<li class="no3d"><b>${s.rank}<small>위</small></b><span>${s.name}</span><i>${s.why}</i></li>` : `<li data-id="${s.id}"><button data-id="${s.id}"><b>${s.rank ? `${s.rank}<small>위</small>` : ''}</b><span><strong>${s.name}</strong></span><i></i><em></em></button></li>`).join('');
  $('atlas-src').innerHTML = list.week ? `AI에게 물은 질문 ${list.asked.length}개: “${list.asked.join('”, “')}”<br>출처: GenRank.com, ${list.week}. <a href="${list.url}">${list.total}곳 전체 순위 보기</a>` : '출처: GenRank.com';
  $('atlas-head').innerHTML = `<b>AI가 많이 추천한 명소</b>AI에게 명소를 물었을 때 자주 나온 순서예요. “꼭 봐야 할 랜드마크”처럼 나라를 정하지 않은 질문도 있어서 해외 명소가 섞여 있어요.<span>밝은 글씨 ${list.spots.length}곳을 누르면 3D로 볼 수 있어요.</span>`;
  $('atlas-ticks').innerHTML = [8, 10, 12, 14, 16, 18].map((h) => `<span style="left:${((h * 60 - 420) / 750) * 100}%">${h < 12 ? '오전' : '오후'} ${h > 12 ? h - 12 : h}시</span>`).join('');
  $('atlas-date').addEventListener('change', (e) => api.day(e.target.value)); $('atlas-now').addEventListener('click', () => api.now());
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
  for (const c of $('mini').querySelectorAll('circle')) { const lit = kind[c.dataset.id] === 'good', me = c.dataset.id === on; c.setAttribute('fill', lit ? '#eba93c' : '#857c70'); c.setAttribute('stroke', me ? '#3b352e' : 'none'); c.setAttribute('stroke-width', 6); c.setAttribute('r', me ? 19 : 12); }
  if (!open) return;
  const good = list.spots.filter((s) => kind[s.id] === 'good').length, top = list.spots[0], [, m, d] = ymd.split('-').map(Number);
  $('atlas-say').innerHTML = `${good ? `${list.spots.length}곳 중 ${good}곳에서 얼굴이 밝아요` : '얼굴이 밝은 곳이 없어요'}${top.rank === 1 && kind[top.id] !== 'good' ? `.<br>1위 ${top.name}${/[가-힣]$/.test(top.name) && (top.name.charCodeAt(top.name.length - 1) - 0xac00) % 28 ? '은' : '는'} ${{ back: '역광이에요', edge: '반쪽이 어두워요', shade: '그늘이에요', top: '해가 너무 높아요', low: '해가 너무 낮아요', night: '해가 없어요' }[kind[top.id]]}` : ''}`;
  $('atlas-clock').textContent = `${m}월 ${d}일 ${api.clock(min)}에 찍으면`; $('atlas-range').value = min; $('atlas-date').value = ymd;
  $('atlas-tip').textContent = api.clock(min); $('atlas-tip').style.left = `${Math.max(0, Math.min(1, (min - 420) / 750)) * 100}%`; $('atlas-why').textContent = `${api.why()}막대를 밀거나 날짜를 바꾸면 그때 얼굴이 밝은 곳이 켜져요.`;
  const flag = (e, k) => { e.classList.toggle('good', k === 'good'); e.classList.toggle('edge', k === 'edge'); };
  for (const g of $('chart').querySelectorAll('.pin')) { const k = kind[g.dataset.id], s = list.spots.find((x) => x.id === g.dataset.id); flag(g, k); g.setAttribute('aria-label', `${s.rank ? `${s.rank}위 ` : ''}${s.name}, ${SAY[k]}`); }
  for (const li of $('ranks').querySelectorAll('li[data-id]')) { const k = kind[li.dataset.id]; flag(li, k); li.querySelector('i').textContent = SAY[k]; }
  if (bestDay !== ymd) { bestDay = ymd; for (const li of $('ranks').querySelectorAll('li[data-id]')) { const t = api.best(list.spots.find((s) => s.id === li.dataset.id), ymd); li.querySelector('em').textContent = t ? `가장 밝은 때 ${t}` : '이날은 밝은 시간이 없어요'; } }
}
