import test from 'node:test';
import assert from 'node:assert/strict';
import { sunPosition, bearing, turn } from '../src/sun.js';
import { faceLight, dayLight, summarize, turnToLight, clock, kst } from '../src/light.js';
const S = { lat: 37.5665, lon: 126.978 };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('춘분에 해는 정동에서 떠서 정서로 진다', () => {
  const r = dayLight('2027-03-21', S.lat, S.lon, 0);
  near(r[0].az, 90, 3, '일출 방위'); near(r.at(-1).az, 270, 3, '일몰 방위');
});
test('정오 고도 = 90 - 위도 + 적위', () => {
  for (const [d, dec] of [['2026-12-22', -23.44], ['2027-06-21', 23.44]]) {
    const top = Math.max(...dayLight(d, S.lat, S.lon, 0).map((x) => x.alt));
    near(top, 90 - S.lat + dec, 0.4, d);
  }
});
test('서울 1월 1일 일출 7시 47분, 일몰 17시 24분 근처', () => {
  const alt = (m) => sunPosition(kst('2027-01-01', m), S.lat, S.lon).alt;
  const cross = (a, b) => { while (b - a > 0.1) { const m = (a + b) / 2; (alt(m) > -0.27) === (alt(b) > -0.27) ? (b = m) : (a = m); } return a; };
  near(cross(400, 600), 7 * 60 + 47, 3, '일출'); near(cross(900, 1100), 17 * 60 + 24, 3, '일몰');
});
test('방위와 회전', () => {
  near(bearing({ lat: 37, lon: 127 }, { lat: 38, lon: 127 }), 0, 0.01, '북');
  near(bearing({ lat: 37, lon: 127 }, { lat: 37, lon: 128 }), 90, 0.5, '동');
  assert.equal(turn(350, 10), 20); assert.equal(turn(10, 350), -20);
});
test('해를 등지고 찍으면 얼굴이 밝고, 해를 보고 찍으면 역광', () => {
  const sun = { az: 180, alt: 30 };
  assert.equal(faceLight(sun, 0).kind, 'good');
  assert.equal(faceLight(sun, 180).kind, 'back');
  assert.equal(faceLight({ az: 180, alt: -1 }, 0).kind, 'night');
});
test('북쪽을 보고 찍을 때 해가 서쪽이면 사진 왼쪽 볼이 밝다', () => {
  assert.ok(faceLight({ az: 260, alt: 20 }, 0).side < 0);
  assert.ok(faceLight({ az: 100, alt: 20 }, 0).side > 0);
});
test('겨울에 남쪽을 보고 찍으면 종일 얼굴이 밝지 않다', () => {
  assert.notEqual(summarize(dayLight('2027-01-02', S.lat, S.lon, 190)).status, 'good');
  assert.equal(summarize(dayLight('2027-01-02', S.lat, S.lon, 0)).status, 'good');
});
test('역광이면 돌아설 각도를 준다', () => {
  const sun = { az: 180, alt: 30 }, d = turnToLight(sun, 180);
  assert.ok(Math.abs(d) >= 90 && Math.abs(d) <= 130);
  assert.ok(faceLight(sun, 180 + d).front >= 0.35);
  assert.equal(turnToLight(sun, 0), 0);
});
test('시각 표기', () => { assert.equal(clock(750), '오후 12시 30분'); assert.equal(clock(540), '오전 9시'); });
test('밝은 시간이 있으면 가장 밝은 때도 그 안에 있다', async () => {
  const { places } = await import('../src/places.js');
  for (const p of places) for (let m = 1; m <= 12; m++) {
    const s = summarize(dayLight(`2027-${String(m).padStart(2, '0')}-15`, p.lat, p.lon, p.cam));
    assert.equal(s.windows.length > 0, s.status === 'good', `${p.name} ${m}월`);
    if (s.windows.length) assert.ok(s.windows.some((w) => s.best.min >= w.from && s.best.min <= w.to), `${p.name} ${m}월`);
  }
});
