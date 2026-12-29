// 건물이 해를 가리는 높이. 한 점에서 방위 1도마다 건물 꼭대기를 올려다보는 각도를 구한다.
// buildings: [[높이, x1, z1, x2, z2, ...], ...]  x=동, z=남 (m)
const R = Math.PI / 180;
export function horizon(buildings, x0 = 0, z0 = 0, eye = 1.5) {
  const out = new Float32Array(360);
  for (const b of buildings) {
    const up = b[0] - eye, n = (b.length - 1) / 2;
    if (up <= 0) continue;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = b[1 + 2 * i] - x0, ay = -(b[2 + 2 * i] - z0), bx = b[1 + 2 * j] - x0, by = -(b[2 + 2 * j] - z0);
      const a1 = Math.atan2(ax, ay) / R, turn = ((Math.atan2(bx, by) / R - a1 + 540) % 360) - 180;
      const from = Math.min(a1, a1 + turn), to = Math.max(a1, a1 + turn);
      for (let d = Math.ceil(from); d <= Math.floor(to); d++) {
        const dx = Math.sin(d * R), dy = Math.cos(d * R), ex = bx - ax, ey = by - ay, det = dx * ey - dy * ex;
        if (Math.abs(det) < 1e-9) continue;
        const dist = (ax * ey - ay * ex) / det;
        if (dist > 0.1) { const k = ((d % 360) + 360) % 360; out[k] = Math.max(out[k], Math.atan2(up, dist) / R); }
      }
    }
  }
  return out;
}
export const shaded = (h, az, alt) => alt > 0 && alt < h[Math.round(az) % 360];
// 격자 땅의 높이. 삼각형 나누는 방향은 화면의 땅과 같다.
export function gridAt(g, x, z) {
  const st = (2 * g.r) / (g.n - 1), u = Math.max(0, Math.min(g.n - 1.001, (x + g.r) / st)), v = Math.max(0, Math.min(g.n - 1.001, (z + g.r) / st));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = (p, q) => g.h[q * g.n + p];
  return a + b <= 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * a + (h(i, j + 1) - h(i, j)) * b
    : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - a) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - b);
}
// 명소 자료의 건물과 산을 함께 본 하늘선
export function skyline(map, eye = 1.5) {
  const out = horizon(map.near ? map.buildings.map((b) => [b[1] + b[2], ...b.slice(3)]) : map.buildings, 0, 0, eye);
  if (map.near) for (let a = 0; a < 360; a++) for (let d = 45; d < map.far.r; d *= 1.02) {
    const x = Math.sin(a * R) * d, z = -Math.cos(a * R) * d, g = Math.max(Math.abs(x), Math.abs(z)) < map.near.r ? map.near : map.far;
    out[a] = Math.max(out[a], Math.atan2(gridAt(g, x, z) - eye, d) / R);
  }
  return out;
}
