import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { horizon, shaded, gridAt, skyline } from '../src/shade.js';
import { bearing } from '../src/sun.js';
test('서쪽 건물은 서쪽 낮은 해만 가린다', () => {
  // 서쪽 20m 앞, 눈높이보다 20m 높은 건물 → 꼭대기까지 45도
  const h = horizon([[21.5, -20, -10, -20, 10, -30, 10, -30, -10]]);
  assert.ok(Math.abs(h[270] - 45) < 0.5); assert.equal(h[90], 0); assert.equal(h[0], 0);
  assert.ok(shaded(h, 270, 30)); assert.ok(!shaded(h, 270, 50)); assert.ok(!shaded(h, 180, 5));
});
test('북쪽을 걸치는 건물도 끊기지 않는다', () => {
  const h = horizon([[11.5, -10, -10, 10, -10, 10, -20, -10, -20]]);
  for (const d of [0, 1, 359, 30, 330]) assert.ok(h[d] > 30, String(d));
});
test('광안대교 3D 자료가 촬영 방향과 맞는다', async () => {
  const m = JSON.parse(await readFile(new URL('../public/3d/map/gwangan-bridge.json', import.meta.url), 'utf8'));
  const [a, b] = m.bridge.ends, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  const cam = bearing({ lat: m.stand[0], lon: m.stand[1] }, { lat: 35.1457694, lon: 129.1283669 });
  assert.ok(Math.abs((Math.atan2(x, -z) * 180) / Math.PI - cam) < 2);
  assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - 900) < 40);
});

test('격자 땅은 모서리 값을 그대로 돌려주고 사이는 이어 준다', () => {
  const g = { r: 10, n: 3, h: [0, 0, 0, 0, 4, 0, 0, 0, 0] };
  assert.equal(gridAt(g, 0, 0), 4); assert.equal(gridAt(g, 5, 0), 2); assert.equal(gridAt(g, -10, -10), 0);
});
test('동쪽 산은 동쪽 하늘만 가린다', () => {
  const n = 41, r = 1000, h = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h.push(i >= n - 5 ? 300 : 0);
  const sky = skyline({ near: { r: 100, n: 2, h: [0, 0, 0, 0] }, far: { r, n, h }, buildings: [] });
  assert.ok(sky[90] > 18 && sky[90] < 23, String(sky[90])); assert.ok(sky[270] <= 0);
});
