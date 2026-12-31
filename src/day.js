// 한 명소의 하루 빛. 화면, 순위 지도, 빌드가 모두 이 계산 하나를 쓴다.
// s: { stand: [위도, 경도], cam: 배경 방위, sky: 방위 1도마다 건물과 산이 하늘을 가리는 높이 }
import { sunPosition } from './sun.js';
import { faceLight, dayLight, summarize, kst } from './light.js';
import { shaded } from './shade.js';

// 얼굴 방향, 하늘선, 너무 낮은 해를 함께 본다
export function lightOf(s, ymd, min) {
  const p = sunPosition(kst(ymd, min), ...s.stand), l = faceLight(p, s.cam), dark = shaded(s.sky, p.az, p.alt);
  const kind = l.kind === 'night' || l.kind === 'back' ? l.kind : dark ? 'shade' : l.kind === 'good' && p.alt < 3 ? 'low' : l.kind;
  return { ...l, kind, dark, az: p.az };
}
export const dayOf = (s, ymd) => dayLight(ymd, ...s.stand, s.cam).map((r) => {
  const { kind } = lightOf(s, ymd, r.min);
  return { ...r, kind, score: r.score - (kind === 'shade' ? 2 : 0) };
});
export const sumOf = (s, ymd) => summarize(dayOf(s, ymd));

export const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
const bright = (s, ymd) => sumOf(s, ymd).windows.length > 0;
// 이날 다음으로 얼굴이 밝은 시간이 있는 날
export function nextBright(s, ymd) {
  for (let i = 1; i <= 366; i++) { const d = addDays(ymd, i); if (bright(s, d)) return d; }
  return null;
}
// 앞으로 며칠 안에 밝은 시간이 생기거나 사라지는 첫날
export function nextTurn(s, ymd, days = 21) {
  const now = bright(s, ymd);
  for (let i = 1; i <= days; i++) { const d = addDays(ymd, i); if (bright(s, d) !== now) return { ymd: d, on: !now }; }
  return null;
}
// 이날 얼굴이 밝은 곳을 AI 추천 순위대로
export const brightSpots = (spots, ymd) => spots.filter((s) => s.rank && bright(s, ymd)).sort((a, b) => a.rank - b.rank);
// 이날 얼굴이 밝은 곳 가운데 AI 추천 순위가 가장 높은 곳. 첫 화면이 이 명소로 열린다
export const topBright = (spots, ymd) => brightSpots(spots, ymd)[0] || spots[0];
// 이번 주말의 첫날. 일요일이면 그날이다
export const weekendOf = (ymd) => { const w = new Date(Date.parse(ymd)).getUTCDay(); return w === 0 ? ymd : addDays(ymd, 6 - w); };
// 한 해 가운데 얼굴이 밝은 시간이 하루도 없는 기간 [[첫날, 끝날], ...]
export function darkSpans(s, year) {
  const out = [];
  for (let d = `${year}-01-01`; d.startsWith(year); d = addDays(d, 1)) {
    if (bright(s, d)) continue;
    const last = out.at(-1);
    if (last && addDays(last[1], 1) === d) last[1] = d; else out.push([d, d]);
  }
  return out;
}
