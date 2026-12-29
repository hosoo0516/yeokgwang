import { sunPosition, turn, wrap } from './sun.js';
const R = Math.PI / 180;

// 카메라가 cam 방위를 볼 때, 카메라를 바라보는 얼굴에 해가 어떻게 닿는가.
// front: 1이면 정면에서 비추고, 음수면 해가 등 뒤에 있다.
// side: +면 사진에서 오른쪽 볼, -면 왼쪽 볼이 밝다.
export function faceLight(sun, cam) {
  const d = turn(wrap(cam + 180), sun.az);
  const front = Math.cos(sun.alt * R) * Math.cos(d * R);
  const side = -Math.cos(sun.alt * R) * Math.sin(d * R);
  let kind;
  if (sun.alt < 0) kind = 'night';
  else if (front < -0.15) kind = 'back';
  else if (front < 0.3) kind = 'edge';
  else if (sun.alt > 58) kind = 'top';
  else kind = 'good';
  return { front, side, alt: sun.alt, kind };
}

// 고르는 순서를 정하는 점수. 눈부신 정면 빛과 머리 위 해는 조금 깎는다.
export function lightScore(l) {
  if (l.alt < 3) return l.alt < 0 ? -2 : -1;
  const glare = l.front > 0.93 ? 0.12 : 0;
  const high = Math.max(0, l.alt - 40) / 100;
  const low = l.alt < 8 ? 0.25 : 0;
  return l.front - glare - high - low;
}

export const STEP = 10;
// ymd: 'YYYY-MM-DD', 한국 시간 기준 하루를 10분 간격으로 본다.
export const kst = (ymd, min) => new Date(Date.parse(`${ymd}T00:00:00+09:00`) + min * 60000);

export function dayLight(ymd, lat, lon, cam) {
  const rows = [];
  for (let min = 240; min <= 1230; min += STEP) {
    const sun = sunPosition(kst(ymd, min), lat, lon);
    if (sun.alt < 0) continue;
    const l = faceLight(sun, cam);
    rows.push({ min, az: sun.az, ...l, score: lightScore(l) });
  }
  return rows;
}

export function summarize(rows) {
  const windows = [];
  for (const r of rows) {
    if (r.kind !== 'good' || r.alt < 3) continue;
    const w = windows.at(-1);
    if (w && r.min - w.to === STEP) w.to = r.min;
    else windows.push({ from: r.min, to: r.min });
  }
  const bright = rows.filter((r) => r.kind === 'good' && r.alt >= 3);
  const best = (bright.length ? bright : rows).reduce((a, b) => (b.score > a.score ? b : a));
  const status = best.kind === 'good' ? 'good' : best.kind === 'back' ? 'never' : 'weak';
  return { best, windows, status, sunrise: rows[0].min, sunset: rows.at(-1).min };
}

// 지금 해에서 얼굴이 밝아지려면 카메라를 몇 도 돌려야 하나 (작은 쪽)
export function turnToLight(sun, cam) {
  if (sun.alt < 3) return null;
  for (let d = 0; d <= 180; d += 5)
    for (const s of [d, -d])
      if (faceLight(sun, wrap(cam + s)).front >= 0.35) return s;
  return null;
}

export function clock(min) {
  const h = Math.floor(min / 60), m = min % 60;
  const part = h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : '저녁';
  return `${part} ${h > 12 ? h - 12 : h}시${m ? ` ${m}분` : ''}`;
}
