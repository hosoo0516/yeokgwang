// 명소의 상징 건물. 단위 m, 앞면은 +z. 크기는 알려진 치수를 바탕으로 단순하게 만들었다.
import * as T from 'three';
const C = { tile: '#454c50', ridge: '#dcdcd4', red: '#96412f', green: '#3f7a66', wall: '#e9e1cd', stone: '#cfcabd', stone2: '#b9b3a4', wood: '#6d4a34', steel: '#eef1f1' };
export const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.92, ...o });
const mats = {}; const M = (c) => (mats[c] ||= mat(c));
const mesh = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, typeof m === 'string' ? M(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const box = (g, w, h, d, m, x = 0, y = 0, z = 0) => mesh(g, new T.BoxGeometry(w, h, d), m, x, y + h / 2, z);
const cyl = (g, r0, r1, h, m, x = 0, y = 0, z = 0, n = 24) => mesh(g, new T.CylinderGeometry(r1, r0, h, n), m, x, y + h / 2, z);

// 처마 끝이 들린 한옥 지붕. w, d는 처마까지의 크기
export function roofGeo(w, d, h, lift = 0.6, ridge = Math.max(0.2, w - d * 0.85)) {
  const pos = [], idx = [], N = 14, K = 8;
  const face = (hw, hd, rw, turn) => {
    const s0 = pos.length / 3;
    for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) {
      const s = k / K, u = (i / N) * 2 - 1, half = hw + (rw - hw) * s, zz = hd * (1 - s);
      const y = h * (0.5 * s + 0.5 * s * s) + lift * Math.abs(u) ** 3 * (1 - s) ** 2, x = u * half;
      const [X, Z] = turn === 0 ? [x, zz] : turn === 1 ? [zz, -x] : turn === 2 ? [-x, -zz] : [-zz, x];
      pos.push(X, y, Z);
    }
    for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const a = s0 + k * (N + 1) + i, b = a + 1, c = a + N + 1, e = c + 1; idx.push(a, b, e, a, e, c); }
  };
  // 옆면은 용마루 끝까지만 올라간다
  face(w / 2, d / 2, ridge / 2, 0); face(w / 2, d / 2, ridge / 2, 2);
  for (const turn of [1, 3]) {
    const s0 = pos.length / 3;
    for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) {
      const s = k / K, u = (i / N) * 2 - 1, half = (d / 2) * (1 - s), out = w / 2 + (ridge / 2 - w / 2) * s, y = h * (0.5 * s + 0.5 * s * s) + lift * Math.abs(u) ** 3 * (1 - s) ** 2;
      pos.push(turn === 1 ? out : -out, y, turn === 1 ? -u * half : u * half);
    }
    for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const a = s0 + k * (N + 1) + i, b = a + 1, c = a + N + 1, e = c + 1; idx.push(a, b, e, a, e, c); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function roof(g, w, d, h, y, lift, z = 0) {
  const r = Math.max(0.2, w - d * 0.85), o = mesh(g, roofGeo(w, d, h, lift, r), new T.MeshStandardMaterial({ color: C.tile, roughness: 0.9, side: T.DoubleSide }), 0, y, z);
  box(g, r + 0.4, h * 0.09, 0.5, C.ridge, 0, y + h - 0.02, z);
  for (const k of [-1, 1]) box(g, 0.5, h * 0.17, 0.6, C.ridge, k * (r / 2 + 0.2), y + h, z);
  return o;
}
// 기둥과 벽이 있는 전각. bays: 앞면 칸 수
function hall(g, w, d, y, h, bays, open = false, z = 0) {
  if (!open) { box(g, w - 0.8, h * 0.72, d - 0.8, C.red, 0, y, z); for (let i = 0; i < bays; i++) box(g, (w / bays) * 0.72, h * 0.5, 0.12, C.green, -w / 2 + (w / bays) * (i + 0.5), y + h * 0.12, z + d / 2 - 0.36); }
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) cyl(g, 0.34, 0.31, h, C.red, -w / 2 + (w / bays) * i, y, z + s * (d / 2 - 0.1), 14);
  box(g, w + 0.8, h * 0.16, d + 0.8, C.green, 0, y + h * 0.84, z);
}
function stairs(g, w, h, run, z, y = 0, m = C.stone) { const n = Math.max(3, Math.round(h / 0.3)); for (let i = 0; i < n; i++) box(g, w, h * (1 - i / n), run / n, m, 0, y, z + (run / n) * (i + 0.5)); }
function fence(g, w, d, y) {
  for (const s of [-1, 1]) {
    box(g, w, 0.18, 0.2, C.ridge, 0, y + 0.8, (s * d) / 2); box(g, 0.2, 0.18, d, C.ridge, (s * w) / 2, y + 0.8, 0);
    for (let x = -w / 2; x <= w / 2 + 0.1; x += 3) if (s < 0 || Math.abs(x) > 3) box(g, 0.3, 1.05, 0.3, C.ridge, x, y, (s * d) / 2);
    for (let z = -d / 2; z <= d / 2; z += 3) box(g, 0.3, 1.05, 0.3, C.ridge, (s * w) / 2, y, z);
  }
}
function pavilion(g, w, d, bays, x, z, rot = 0) {
  const p = new T.Group(); p.position.set(x, 0, z); p.rotation.y = rot; g.add(p);
  box(p, w + 2, 2.2, d + 2, C.stone2, 0, -1.4, 0); hall(p, w, d, 0.8, 3.4, bays, true); roof(p, w + 3.4, d + 3.4, 3.6, 4.1, 0.8); return p;
}

export const LANDMARKS = {
  // 근정전: 두 겹 월대 위의 2층 지붕 전각
  gyeongbokgung(g) {
    box(g, 62, 1.5, 48, C.stone, 0, 0, 0); fence(g, 62, 48, 1.5); box(g, 50, 1.4, 38, C.stone, 0, 1.5, 0); fence(g, 50, 38, 2.9);
    stairs(g, 7, 1.5, 3.2, 24); stairs(g, 7, 1.4, 3, 19, 1.5);
    hall(g, 30, 21, 2.9, 7.2, 5); roof(g, 39, 30, 5.6, 9.9, 1.6);
    hall(g, 22, 13.5, 14, 3.6, 5); roof(g, 30, 21.5, 7.4, 17.2, 1.5);
    const court = mesh(g, new T.PlaneGeometry(92, 80), new T.MeshStandardMaterial({ color: '#d6d0c0', roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 0, 0.02, 64); court.rotation.x = -Math.PI / 2; court.castShadow = false;
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) box(g, 0.35, 0.9, 0.3, C.stone2, s * 7, 0, 30 + i * 4.2);
  },
  // N서울타워: 철탑까지 약 237m
  'n-seoul-tower'(g) {
    cyl(g, 17, 17, 9, C.steel, 0, 0, 0, 40); cyl(g, 6.2, 4.6, 104, '#e4e6e4', 0, 6, 0, 32);
    for (const [r0, r1, h, y, c] of [[5, 13, 7, 104, C.steel], [13.5, 13.5, 4, 111, '#53707c'], [14.5, 14.5, 1.6, 115, C.steel], [12.8, 12.8, 4.4, 116.6, '#53707c'], [13.6, 13.6, 1.6, 121, C.steel], [11, 11, 4, 122.6, '#53707c'], [11.6, 7, 5, 126.6, C.steel], [6, 6, 5, 131.6, '#d9dcda']]) cyl(g, r0, r1, h, c, 0, y, 0, 40);
    cyl(g, 3.2, 2.6, 34, C.steel, 0, 136, 0); for (let i = 0; i < 5; i++) cyl(g, 1.7 - i * 0.22, 1.6 - i * 0.22, 13.4, i % 2 ? C.steel : '#c9412d', 0, 170 + i * 13.4, 0, 12);
    for (const y of [143, 152, 161]) cyl(g, 5, 5, 1.2, C.steel, 0, y, 0);
  },
  // 자하문과 청운교·백운교
  bulguksa(g) {
    box(g, 84, 5.6, 14, C.stone, 0, 0, -7); for (let i = -13; i <= 13; i++) if (Math.abs(i) > 1) box(g, 0.6, 5.7, 0.5, C.stone2, i * 3.1, 0, 0.1);
    box(g, 84, 0.5, 14.6, C.ridge, 0, 5.4, -7);
    stairs(g, 5.2, 2.9, 4.6, 0.2, 2.7); box(g, 6, 2.7, 6.4, C.stone, 0, 0, 3.2); stairs(g, 5.2, 2.7, 5.2, 6.4);
    for (const s of [-1, 1]) { box(g, 0.5, 6, 0.6, C.ridge, s * 2.9, 0, 1); box(g, 0.5, 3.4, 0.6, C.ridge, s * 2.9, 0, 6.4); }
    const at = (x, z, w, d, b, h, f) => { const p = new T.Group(); p.position.set(x, 5.8, z); g.add(p); f(p, w, d, b, h); };
    const std = (p, w, d, b, h) => { hall(p, w, d, 0.3, h, b); roof(p, w + 4.2, d + 4.2, 3.6, h + 0.2, 0.9); };
    at(0, -6, 10, 6, 3, 4.4, std);
    for (const s of [-1, 1]) at(s * 21, -6.5, 30, 4.4, 9, 3, (p, w, d, b, h) => { hall(p, w, d, 0.2, h, b, true); box(p, w, h * 0.7, 0.3, C.red, 0, 0.2, -d / 2 + 0.4); roof(p, w + 1.6, d + 3, 2.2, h + 0.1, 0.3); });
    at(-40, -4, 5, 5, 1, 4.6, (p, w, d, b, h) => { hall(p, w, d, 0, h, b, true); roof(p, w + 4, d + 4, 3.2, h, 1); });
    at(0, -40, 18, 15, 5, 5.4, std);
  },
  // 첨성대: 높이 약 9.1m, 27단 원통에 정자석 두 단
  cheomseongdae(g) {
    box(g, 5.4, 0.4, 5.4, C.stone2, 0, 0, 0); box(g, 5.1, 0.35, 5.1, C.stone, 0, 0.4, 0);
    const R = (t) => 2.47 - 1.02 * t ** 0.8 + 0.12 * Math.sin(t * Math.PI) - (t > 0.8 ? 0.02 : 0);
    for (let i = 0; i < 27; i++) { const h = 8 / 27, o = cyl(g, R(i / 27), R((i + 1) / 27) + 0.03, h - 0.018, i % 2 ? '#c3bba6' : '#cdc6b3', 0, 0.75 + i * h, 0, 40); o.rotation.y = i; }
    for (const y of [8.75, 9.05]) for (const s of [-1, 1]) { box(g, 3.1, 0.29, 0.34, C.stone, 0, y, s * 1.1); box(g, 0.34, 0.29, 3.1, C.stone, s * 1.1, y, 0); }
    box(g, 0.95, 0.95, 0.5, '#2b2a27', 0, 4.35, 1.83); for (const s of [-1, 1]) box(g, 0.16, 1.1, 0.3, C.stone, s * 0.56, 4.28, 2);
  },
  // 동궁과 월지: 못가의 전각
  donggung(g) { pavilion(g, 15, 10, 5, 0, 0); },
  // 반포: 세빛섬과 반포대교
  banpo(g) {
    const A = new T.Vector3(282, 0, 100), B = new T.Vector3(-56, 0, -799), dir = B.clone().sub(A), L = dir.length(), br = new T.Group(); br.position.copy(A).lerp(B, 0.5); br.rotation.y = Math.atan2(dir.x, dir.z); g.add(br);
    box(br, 25, 2.4, L, C.steel, 0, 20, 0); box(br, 18, 1.6, L, '#cfd6d6', 0, 5, 0); for (let z = -L / 2 + 20; z < L / 2; z += 48) for (const s of [-1, 1]) box(br, 3, 21, 3, C.steel, s * 8, -1, z);
    for (const [x, z, r, h, k] of [[0, 0, 40, 21, 1.25], [-78, 12, 30, 17, 1.1], [66, 22, 22, 13, 1.1]]) {
      const p = new T.Group(); p.position.set(x, 0.6, z); p.scale.x = k; g.add(p); cyl(p, r * 0.98, r, 2, '#dfe5e6', 0, -1, 0, 48);
      const glass = mat('#8fb4c4', { roughness: 0.35 }), shell = mat('#f3f6f6', { side: T.DoubleSide });
      const o = mesh(p, new T.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 1, 0); o.scale.set(r * 0.72, h * 0.86, r * 0.72);
      for (let i = 0; i < 5; i++) { const s = mesh(p, new T.SphereGeometry(1, 24, 14, (i / 5) * Math.PI * 2, 0.85, 0.12, Math.PI / 2 - 0.12), shell, 0, 1, 0); s.scale.set(r * 0.8, h, r * 0.8); }
    }
  },
};
