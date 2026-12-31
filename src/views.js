// 빌드와 브라우저가 함께 쓰는 문구와 화면 조각
import { clock, kst } from './light.js';
import { sumOf, darkSpans } from './day.js';
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const dateKo = (ymd) => { const [, m, d] = ymd.split('-').map(Number); return `${m}월 ${d}일`; };
export const weekKo = (w) => (w ? `${dateKo(w)} 주 측정` : '');
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };
export const SAY = { good: '얼굴이 밝아요', edge: '얼굴 반쪽이 어두워요', back: '역광이라 얼굴이 어두워요', top: '눈 밑에 그늘이 져요', shade: '그늘에 들어가요', low: '해가 낮아 빛이 약해요', night: '해가 없는 시간이에요' };
export const spotLine = (s) => `${s.where}에서 ${s.back} 배경으로, 몇 시에 찍을까요?`;

const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const span = (w) => (w.from === w.to ? `${hm(w.from)} 무렵` : `${hm(w.from)}~${hm(w.to)}`);
export const windowsText = (sum) => sum.windows.map((w) => `${clock(w.from)}${w.to > w.from ? `~${clock(w.to)}` : ''}`).join(', ');
// 달력에서 볼 해: 하반기에는 다음 해를 보여 준다
export const yearOf = (ymd) => String(Number(ymd.slice(0, 4)) + (ymd.slice(5) > '06-30' ? 1 : 0));

export function darkText(s, year) {
  const spans = darkSpans(s, year), days = spans.reduce((n, [a, b]) => n + (Date.parse(b) - Date.parse(a)) / 864e5 + 1, 0);
  if (!days) return `${year}년에는 얼굴이 밝은 시간이 날마다 있어요.`;
  return `${year}년에는 <b>${days}일</b> 동안 얼굴이 밝은 시간이 없어요. ${spans.map(([a, b]) => (a === b ? dateKo(a) : `${dateKo(a)}~${dateKo(b)}`)).join(', ')}이에요.`;
}
export function yearTable(s, year) {
  const rows = Array.from({ length: 12 }, (_, i) => {
    const x = sumOf(s, `${year}-${String(i + 1).padStart(2, '0')}-15`), ok = x.windows.length > 0;
    return `<tr${ok ? '' : ' class="none"'}><th scope="row">${i + 1}월</th><td>${ok ? clock(x.best.min) : '없음'}</td><td>${ok ? x.windows.map(span).join(', ') : ''}</td></tr>`;
  });
  return `<h2>${s.name}, 달마다 얼굴이 밝은 시간</h2><p>${darkText(s, year)}</p>
<table><thead><tr><th scope="col">${year}년</th><th scope="col">가장 밝은 때</th><th scope="col">밝은 시간</th></tr></thead><tbody>${rows.join('')}</tbody></table><p class="small">매달 15일 기준</p>`;
}
export const orderHead = (ymd, ask) => (ask ? `“${ask.text}”에 AI가 답한 명소, ${dateKo(ymd)} 밝은 시각 순서` : `${dateKo(ymd)}, 얼굴이 가장 밝은 시각 순서`);
// 명소를 이날 얼굴이 가장 밝은 시각 순서로 늘어놓는다. ask가 있으면 그 질문의 답변에 나온 곳만 본다
export function orderList(spots, ymd, root, ask) {
  const rows = spots.map((s) => ({ s, sum: sumOf(s, ymd), pick: ask?.picks.find((p) => p.id === s.id) })).filter((r) => !ask || r.pick);
  const at = (r) => (r.sum.windows.length ? r.sum.best.min : 9999);
  return rows.sort((a, b) => at(a) - at(b)).map(({ s, sum, pick }) => {
    const src = pick ? `<a href="${ask.url}">AI 답변 ${pick.of}개 중 ${pick.n}개가 언급</a>` : s.rank ? `<a href="${s.url}">AI 추천 ${s.rank}위</a>` : '';
    return `<li${sum.windows.length ? '' : ' class="none"'}><b>${sum.windows.length ? clock(sum.best.min) : '밝은 시간 없음'}</b><a href="${root}places/${s.id}/?d=${ymd}">${s.name}</a><small>${src}</small></li>`;
  }).join('');
}

const placeText = (s) => (s.where.startsWith(s.name) ? s.where : `${s.name} ${s.where}`);
export const planText = (s, ymd, min, kind) => `${placeText(s)}, ${dateKo(ymd)} ${clock(min)}에 만나요. ${SAY[kind]}.`;
// 캘린더 파일(iCalendar). 긴 줄은 규격대로 접는다
export function ics(s, ymd, min, kind, url, now = new Date()) {
  const f = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ''), t = (x) => x.replace(/[\\;,]/g, '\\$&'), start = kst(ymd, min);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//yeokgwang//KO', 'BEGIN:VEVENT', `UID:${s.id}-${ymd}-${min}@yeokgwang`, `DTSTAMP:${f(now)}`,
    `DTSTART:${f(start)}`, `DTEND:${f(new Date(start.getTime() + 30 * 6e4))}`, `SUMMARY:${t(`${s.name}에서 사진 찍기`)}`, `LOCATION:${t(placeText(s))}`,
    `DESCRIPTION:${t(`${s.back} 배경으로. ${SAY[kind]}.`)}\\n${t(url)}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR']
    .map((l) => l.replace(/(.{24})(?=.)/gu, '$1\r\n ')).join('\r\n') + '\r\n';
}
