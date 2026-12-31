import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lightOf, sumOf, nextBright, darkSpans, addDays } from '../src/day.js';
import { darkText, orderList, ics, planText, yearOf, orderHead } from '../src/views.js';
import { SPOTS } from '../src/spots.js';
import { places } from '../src/places.js';
import { skyline } from '../src/shade.js';
import { bearing } from '../src/sun.js';
const open = Array(360).fill(0);
const spot = (o) => ({ id: 'x', name: '첨성대', where: '남쪽', back: '첨성대', stand: [37.5665, 126.978], cam: 0, sky: open, ...o });
const real = async (id) => { const s = SPOTS[id], map = JSON.parse(await readFile(new URL(`../public/3d/map/${id}.json`, import.meta.url), 'utf8')); return spot({ id, name: places.find((p) => p.id === id).name, where: s.where, back: s.back, stand: s.stand, cam: bearing({ lat: s.stand[0], lon: s.stand[1] }, { lat: s.look[0], lon: s.look[1] }) - (s.aside || 0), sky: skyline(map) }); };

test('건물이 해를 가리면 그늘이고, 역광은 그대로 역광이다', () => {
  const wall = Array(360).fill(80);
  assert.equal(lightOf(spot(), '2027-01-09', 750).kind, 'good');
  assert.equal(lightOf(spot({ sky: wall }), '2027-01-09', 750).kind, 'shade');
  assert.equal(lightOf(spot({ sky: wall, cam: 180 }), '2027-01-09', 750).kind, 'back');
});
test('13곳 모두 가장 밝은 때는 밝은 시간 안에 있다', async () => {
  for (const id of Object.keys(SPOTS)) {
    const s = await real(id);
    for (let m = 1; m <= 12; m++) { const x = sumOf(s, `2027-${String(m).padStart(2, '0')}-15`); assert.equal(x.windows.length > 0, x.windows.some((w) => x.best.min >= w.from && x.best.min <= w.to), `${id} ${m}월`); }
  }
});
test('밝은 시간이 없는 기간과 다음 밝은 날이 맞물린다', async () => {
  const s = await real('n-seoul-tower'), spans = darkSpans(s, '2027');
  assert.ok(spans.length > 0); assert.equal(sumOf(s, spans[0][0]).windows.length, 0);
  assert.equal(nextBright(s, spans[0][0]), addDays(spans[0][1], 1));
  assert.match(darkText(s, '2027'), /2027년에는 <b>\d+일<\/b>/); assert.match(darkText(await real('seongsan'), '2027'), /날마다/);
});
test('목록은 이른 시각부터, 밝은 시간이 없는 곳은 맨 뒤', () => {
  const html = orderList([spot({ id: 'none', cam: 180 }), spot({ id: 'noon' }), spot({ id: 'west', cam: 270 })], '2027-01-09', '/');
  const order = [...html.matchAll(/places\/(\w+)\//g)].map((m) => m[1]);
  assert.deepEqual(order, ['west', 'noon', 'none']); assert.match(html, /밝은 시간 없음/);
});
test('캘린더 파일: 한국 시각을 UTC로 바꾸고 긴 줄을 접는다', () => {
  const t = ics(spot(), '2027-01-09', 750, 'good', 'https://example.com/places/x/?d=2027-01-09&t=750', new Date('2026-12-30T00:00:00Z'));
  assert.match(t, /DTSTART:20270109T033000Z\r\n/); assert.match(t, /DTEND:20270109T040000Z\r\n/);
  for (const l of t.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.match(t.replace(/\r\n /g, ''), /URL:https:\/\/example\.com\/places\/x\/\?d=2027-01-09&t=750\r\n/);
  assert.equal(planText(spot(), '2027-01-09', 750, 'good'), '첨성대 남쪽, 1월 9일 오후 12시 30분에 만나요. 얼굴이 밝아요.');
  assert.match(planText(spot({ where: '첨성대 남쪽' }), '2027-01-09', 750, 'good'), /^첨성대 남쪽, /);
  assert.equal(orderHead('2027-01-09'), '1월 9일, 얼굴이 가장 밝은 시각 순서');
  assert.match(orderHead('2027-01-09', { text: '어디가 좋아?' }), /^“어디가 좋아\?”에 AI가 답한 명소, 1월 9일/);
  assert.equal(yearOf('2026-12-30'), '2027');
});
