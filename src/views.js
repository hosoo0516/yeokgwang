// 빌드와 브라우저가 함께 쓰는 문구와 화면 조각
import { clock, kst } from './light.js';
import { sumOf, darkSpans, nextTurn, weekendOf, brightSpots } from './day.js';
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const dateKo = (ymd) => { const [, m, d] = ymd.split('-').map(Number); return `${m}월 ${d}일`; };
export const weekKo = (w) => (w ? `${dateKo(w)} 주 측정` : '');
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c % 28 ? a : b); };
export const SAY = { good: '얼굴이 밝아요', edge: '얼굴 반쪽이 어두워요', back: '역광이라 얼굴이 어두워요', top: '눈 밑에 그늘이 져요', shade: '그늘에 들어가요', low: '해가 낮아 빛이 약해요', night: '해가 없는 시간이에요' };
export const spotLine = (s) => `${s.where}에서 ${s.back} 배경으로`;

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
  if (!rows.length) return '<li class="empty">AI 답변에 나온 곳 가운데 3D로 볼 수 있는 명소가 아직 없어요.</li>';
  const at = (r) => (r.sum.windows.length ? r.sum.best.min : 9999);
  return rows.sort((a, b) => at(a) - at(b)).map(({ s, sum, pick }) => {
    const src = pick ? `<a href="${ask.url}">AI 답변 ${pick.of}개 중 ${pick.n}개가 언급</a>` : s.rank ? `<a href="${s.url}">AI 추천 ${s.rank}위</a>` : '';
    return `<li${sum.windows.length ? '' : ' class="none"'}><b>${sum.windows.length ? clock(sum.best.min) : '밝은 시간 없음'}</b><a href="${root}places/${s.id}/?d=${ymd}">${s.name}</a><small>${src}</small></li>`;
  }).join('');
}

// ── GenRank.com 순위와 출처. 자바스크립트가 돌기 전에도 읽히도록 빌드가 HTML에 그대로 적는다
// src: { url: 전체 순위 주소, week: '2026-12-27', total }
export const weekNote = (week, today) => (!week ? '' : Date.parse(today) - Date.parse(week) > 9 * 864e5 ? `새 측정을 아직 받지 못해 ${dateKo(week)} 주 순위를 보여 드려요` : weekKo(week));
export const sourceLine = (src, today) => `출처: <a href="${src.url}">GenRank.com 관광 명소 순위</a>${src.week ? `, ${weekNote(src.week, today)}` : ''}`;
export const plateText = (s) => `${s.rank ? `AI 추천 관광 명소 <b>${s.rank}위</b>` : '이번 주 AI 추천 순위에는 없어요'}<small>출처: GenRank.com</small>`;
export function rankNote(s, src, today) {
  const move = !s.prev || !s.rank ? '' : s.prev > s.rank ? `지난주 ${s.prev}위에서 올랐어요. ` : s.prev < s.rank ? `지난주 ${s.prev}위에서 내려왔어요. ` : '지난주와 같은 순위예요. ';
  const pick = s.pick ? `<a href="${s.pick.url}">“${esc(s.pick.q)}”에서 최근 4주 답변 ${s.pick.of}개 중 ${s.pick.n}개가 ${esc(s.pick.name)} 언급</a><br>` : '';
  return `${s.rank ? `<a href="${s.url}">AI 추천 ${s.rank}위 ${s.name}</a>. ` : ''}${move}${pick}${sourceLine(src, today)}`;
}
// 첫 화면의 결론: GenRank 순위와 이날의 빛을 함께 보면 어디가 먼저인지
export function pickLine(spots, s, ymd, root) {
  const ok = brightSpots(spots, ymd), top = ok[0], at = ok.findIndex((x) => x.id === s.id), above = spots.filter((x) => x.rank && x.rank < s.rank);
  const rank = (x) => `<a href="${x.url}">AI 추천 ${x.rank}위</a>`, go = (x) => `<a data-id="${x.id}" data-day="${ymd}" href="${root}places/${x.id}/?d=${ymd}">${x.name}</a>`;
  if (!top) return '이날은 살펴본 명소 모두 얼굴이 밝은 시간이 없어요.';
  const first = (name) => `<b>밝은 곳 중에는 ${top.rank}위 ${name}${josa(top.name, '이', '가').slice(top.name.length)} 먼저예요.</b>`;
  if (at === 0) {
    if (s.rank === 1) return `${rank(s)} ${s.name}, <b>이날은 얼굴도 밝게 찍혀요.</b>`;
    if (!above.length) return `${rank(s)}. <b>이날 얼굴이 밝은 곳 중 순위가 가장 높아요.</b>`;
    return `${above.length === 1 ? `${rank(above[0])} ${josa(above[0].name, '은', '는')}` : `순위가 더 높은 ${above.length}곳은`} 이날 밝은 시간이 없어요. ${first(s.name)}`;
  }
  if (at > 0) return `<b>${rank(s)}, 이날 밝은 ${ok.length}곳 중에는 ${at + 1}번째예요.</b> 첫 번째는 ${top.rank}위 ${go(top)}${josa(top.name, '이에요', '예요').slice(top.name.length)}.`;
  return `${s.rank ? `${rank(s)}지만 이날은 밝은 시간이 없어요.` : '이번 주 AI 추천 순위에는 없는 곳이에요.'} ${first(go(top))}`;
}
// 순위 지도의 목록. 3D가 있는 곳은 누를 수 있는 큰 줄, 없는 곳은 이유를 적은 흐린 줄. 번호가 끊기지 않게 한 목록에 섞는다
export const rankRows = (spots, others) => [...spots, ...others].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map((s) => {
  const no = s.rank ? `<a class="no" href="${s.url}" aria-label="${esc(s.name)} ${s.rank}위, GenRank.com에서 보기">${s.rank}<small>위</small></a>` : '<span class="no"></span>';
  return s.why ? `<li class="no3d">${no}<span>${esc(s.name)}</span><i>${s.why}</i></li>` : `<li data-id="${s.id}">${no}<button data-id="${s.id}"><strong>${s.name}</strong><i></i><em></em></button></li>`;
}).join('');
export const rankSource = (src, questions, today) => `AI에게 물은 질문 ${questions.length}개: ${questions.map((q) => `<a href="${q.url}">“${esc(q.text)}”</a>`).join(', ')}<br>${sourceLine(src, today)}. 모두 ${src.total}곳이에요.`;

// ── 다시 찾아올 때 달라지는 것
// 이번 주말, AI 추천 순위대로 얼굴이 가장 밝은 시각
export function weekStrip(spots, today, root, src) {
  const d = weekendOf(today), day = '일토'[Number(new Date(Date.parse(d)).getUTCDay() === 6)];
  return `<p><b>이번 주말</b><span>${dateKo(d)} ${day}</span></p>${spots.filter((s) => s.rank).map((s) => { const x = sumOf(s, d), ok = x.windows.length > 0; return `<a${ok ? '' : ' class="none"'} data-id="${s.id}" data-day="${d}" href="${root}places/${s.id}/?d=${d}"><b>${s.rank}위 ${s.name}</b><span>${ok ? clock(x.best.min) : '밝은 시간 없음'}</span></a>`; }).join('')}<a class="from" href="${src.url}"><b>순위 출처</b><span>GenRank.com</span></a>`;
}
export function soonList(spots, today, root, src) {
  const turns = spots.map((s) => ({ s, t: nextTurn(s, today) })).filter((x) => x.t).sort((a, b) => (a.t.ymd < b.t.ymd ? -1 : 1)).slice(0, 4);
  const moved = spots.filter((s) => s.rank && s.prev && s.prev !== s.rank).sort((a, b) => a.rank - b.rank).slice(0, 5);
  return `<h2>다음에 오면 달라져요</h2><div><h3>밝은 시간이 바뀌는 날</h3><ul>${turns.map(({ s, t }) => `<li><b>${dateKo(t.ymd)}</b><a href="${root}places/${s.id}/?d=${t.ymd}">${s.name}</a><span>${t.on ? '밝은 시간이 생겨요' : '밝은 시간이 사라져요'}</span></li>`).join('') || '<li class="empty">앞으로 3주 동안은 바뀌는 곳이 없어요.</li>'}</ul></div>
<div><h3>지난주와 달라진 AI 추천 순위</h3><ul>${moved.map((s) => `<li><b>${s.prev}위 → ${s.rank}위</b><a href="${s.url}">${s.name}</a><span>${s.prev > s.rank ? '올랐어요' : '내려왔어요'}</span></li>`).join('') || '<li class="empty">지난주와 순위가 같아요.</li>'}</ul></div>
<p class="small">순위는 매주 새로 측정해요. ${sourceLine(src, today)}</p>`;
}
// 담아 두거나 보낸 약속. 지난 약속은 보여 주지 않는다
export function planCell(plan, spots, today, root) {
  const s = plan && spots.find((x) => x.id === plan.id), left = s ? Math.round((Date.parse(plan.ymd) - Date.parse(today)) / 864e5) : -1;
  if (!(left >= 0)) return '';
  return `<a class="plan" href="${root}places/${s.id}/?d=${plan.ymd}&amp;t=${plan.min}"><b>내 약속 ${left ? `${left}일 전` : '오늘'}</b><span>${s.name}, ${dateKo(plan.ymd)} ${clock(plan.min)}</span></a><button id="unplan">지우기</button>`;
}

// 어느 날의 시각인지 날짜를 함께 적는다. 3D가 늦거나 안 떠도 다른 날의 답으로 읽히지 않는다
export const whenText = (sum, ymd) => `${dateKo(ymd)}, ${sum.windows.length ? '얼굴이 가장 밝은 때' : '그나마 덜 어두운 때'}`;
export const fixText = (sum) => (sum.windows.length ? `얼굴이 밝은 시간 ${windowsText(sum)}` : '이날은 얼굴이 환하게 밝은 시간이 없어요. ');
const placeText = (s) => (s.where.startsWith(s.name) ? s.where : `${s.name} ${s.where}`);
export const planText = (s, ymd, min, kind) => `${placeText(s)}, ${dateKo(ymd)} ${clock(min)}에 만나요. ${SAY[kind]}.`;
// 캘린더 파일(iCalendar). 긴 줄은 규격대로 접는다. 전날 저녁 8시 알림을 넣어 구름 예보를 다시 보게 한다
export const hasAlarm = (ymd, now = new Date()) => kst(ymd, -240) > now;
export function ics(s, ymd, min, kind, url, now = new Date()) {
  const f = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ''), t = (x) => x.replace(/[\\;,]/g, '\\$&'), start = kst(ymd, min);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//yeokgwang//KO', 'BEGIN:VEVENT', `UID:${s.id}-${ymd}-${min}@yeokgwang`, `DTSTAMP:${f(now)}`,
    `DTSTART:${f(start)}`, `DTEND:${f(new Date(start.getTime() + 30 * 6e4))}`, `SUMMARY:${t(`${s.name}에서 사진 찍기`)}`, `LOCATION:${t(placeText(s))}`,
    `DESCRIPTION:${t(`${s.back} 배경으로. ${SAY[kind]}. 전날 아래 주소를 열면 구름 예보를 볼 수 있어요.`)}\\n${t(url)}`, `URL:${url}`,
    ...(hasAlarm(ymd, now) ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-PT${min + 240}M`, `DESCRIPTION:${t(`내일 ${s.name}에서 ${clock(min)}. 구름 예보를 확인하세요`)}`, 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR']
    .map((l) => l.replace(/(.{24})(?=.)/gu, '$1\r\n ')).join('\r\n') + '\r\n';
}
