// 명소 하나의 땅, 물, 건물, 나무를 세운다. y=0은 서는 자리의 땅.
import * as T from 'three';
import { gridAt } from '../shade.js';
import { LANDMARKS, mat, box } from './landmarks.js';
import { water as waterMat, earthy } from './sky.js';
const R = Math.PI / 180;
const std = (c, o = {}) => mat(c, { roughness: 0.95, ...o });
const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 });
const shapeOf = (f, i = 0) => { const s = new T.Shape(); for (let k = i; k < f.length; k += 2) s[k === i ? 'moveTo' : 'lineTo'](f[k], -f[k + 1]); return s; };
const flat = (g, f, y, m, i = 0) => { const o = new T.Mesh(new T.ShapeGeometry(shapeOf(f, i)), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; g.add(o); return o; };
const inside = (f, x, z, s = 0) => { let k = false; for (let i = s, j = f.length - 2; i < f.length; j = i, i += 2) if ((f[i + 1] > z) !== (f[j + 1] > z) && x < ((f[j] - f[i]) * (z - f[i + 1])) / (f[j + 1] - f[i + 1]) + f[i]) k = !k; return k; };
function geo(pos, nor, col) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
const put = (g, ge, m) => { const o = new T.Mesh(ge, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
const rgb = (c) => new T.Color(c).toArray();

function roads(g, list, y) {
  const pos = [], nor = [];
  for (const [w, ...f] of list) for (let i = 0; i + 3 < f.length; i += 2) {
    const [ax, az, bx, bz] = f.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.ceil(L / 14)), nx = (-(bz - az) / L) * w / 2, nz = ((bx - ax) / L) * w / 2;
    for (let k = 0; k < n; k++) {
      const p = (t) => [ax + (bx - ax) * t, az + (bz - az) * t], [x0, z0] = p(k / n), [x1, z1] = p((k + 1) / n), q = (x, z) => [x, y(x, z), z];
      pos.push(...q(x0 + nx, z0 + nz), ...q(x1 + nx, z1 + nz), ...q(x0 - nx, z0 - nz), ...q(x1 + nx, z1 + nz), ...q(x1 - nx, z1 - nz), ...q(x0 - nx, z0 - nz));
      for (let c = 0; c < 6; c++) nor.push(0, 1, 0);
    }
  }
  const o = new T.Mesh(geo(pos, nor), earthy(std('#e0d7c6', { side: T.DoubleSide, ...over(3) }))); o.receiveShadow = true; g.add(o);
}
function ground(g, grid, color, r0 = 0) {
  const pos = [], col = [], idx = [], n = grid.n, st = (2 * grid.r) / (n - 1);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -grid.r + i * st, z = -grid.r + j * st, h = grid.h[j * n + i]; pos.push(x, h, z); col.push(...color(x, z, h)); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const x = -grid.r + i * st, z = -grid.r + j * st; if (r0 && Math.max(Math.abs(x), Math.abs(x + st), Math.abs(z), Math.abs(z + st)) < r0) continue;
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, d, b, c);
  }
  const ge = geo(pos, null, col); ge.setIndex(idx); ge.computeVertexNormals(); const o = put(g, ge, earthy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))); return o;
}
// 가장 작은 직사각형으로 감싸 한옥 지붕을 얹는다
function hanokRoof(p, y, pos) {
  let best = null; const A = Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0)) / 2;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], L = a.distanceTo(b); if (L < 1) return; const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of p) { const u = q.x * ux + q.y * uy, v = -q.x * uy + q.y * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const s = (u1 - u0) * (v1 - v0); if (!best || s < best.s) best = { s, ux, uy, u0, u1, v0, v1 };
  });
  if (!best) return;
  const tri = (...q) => { for (const [x, h, yy] of q) pos.push(x, h, -yy); };
  if (A / best.s > 0.6) {
    let { ux, uy, u0, u1, v0, v1 } = best; if (u1 - u0 < v1 - v0) [ux, uy, u0, u1, v0, v1] = [-uy, ux, v0, v1, -u1, -u0];
    const o = 0.8; u0 -= o; u1 += o; v0 -= o; v1 += o; const d = v1 - v0, h = Math.min(d * 0.36, 6.5), k = Math.min(d * 0.32, (u1 - u0) / 3), vm = (v0 + v1) / 2, um = (u0 + u1) / 2, lift = Math.min(0.5, d * 0.05);
    const P = (u, v, e) => [u * ux - v * uy, y + e, u * uy + v * ux], a = P(u0, v0, lift), b = P(u1, v0, lift), c = P(u1, v1, lift), e = P(u0, v1, lift), m0 = P(um, v0, 0), m1 = P(um, v1, 0), r0 = P(u0 + k, vm, h), r1 = P(u1 - k, vm, h);
    tri(a, m0, r0, m0, r1, r0, m0, b, r1, c, m1, r1, m1, r0, r1, m1, e, r0, b, c, r1, e, a, r0);
  } else {
    const per = p.reduce((s, a, i) => s + a.distanceTo(p[(i + 1) % p.length]), 0), t = Math.min(1.8, (A / per) * 0.9), n = p.length;
    const off = (w) => p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], n1 = new T.Vector2(q.y - a.y, a.x - q.x).normalize(), n2 = new T.Vector2(b.y - q.y, q.x - b.x).normalize(), m = n1.add(n2); const l = m.length(); m.multiplyScalar(l > 0.3 ? (2 * w) / (l * l) : 0); if (m.length() > Math.abs(w) * 2) m.setLength(Math.abs(w) * 2); return [q.x + m.x, q.y + m.y]; });
    const O = off(0.7), I = off(-t); for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri([O[i][0], y, O[i][1]], [O[j][0], y, O[j][1]], [I[j][0], y + 1.5, I[j][1]], [O[i][0], y, O[i][1]], [I[j][0], y + 1.5, I[j][1]], [I[i][0], y + 1.5, I[i][1]]); }
    const c = I.map((q) => new T.Vector2(...q)); for (const f of T.ShapeUtils.triangulateShape(c, [])) tri(...f.map((i) => [c[i].x, y + 1.5, c[i].y]));
  }
}
const PASTEL = ['#ece0cb', '#dfb79c', '#a9c0c2', '#e3cb94', '#b9c4a2', '#d3a097', '#d9d8d0', '#a9b5c4', '#f0e6d3'];
function buildings(g, list) {
  const pos = [], nor = [], col = [], roof = [];
  list.forEach(([kind, h, base, ...f], id) => {
    const p = []; for (let i = 0; i < f.length; i += 2) p.push(new T.Vector2(f[i], -f[i + 1])); if (T.ShapeUtils.isClockWise(p)) p.reverse();
    const top = base + h, c = rgb(kind === 1 ? '#e6dac2' : kind === 2 ? PASTEL[(id * 7) % PASTEL.length] : ['#e8dfd0', '#ded4c4', '#ede6da', '#d6cec1'][id % 4]), cap = kind === 2 ? rgb(['#6f8a80', '#b3aa9a', '#a9705a', '#c4b8a5'][id % 4]) : c;
    if (kind === 1) hanokRoof(p, top - 0.1, roof);
    else for (const t of T.ShapeUtils.triangulateShape(p, [])) for (const i of t) { pos.push(p[i].x, top, -p[i].y); nor.push(0, 1, 0); col.push(...cap); }
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], L = a.distanceTo(b) || 1, nx = (b.y - a.y) / L, nz = (b.x - a.x) / L, lo = base - 3;
      pos.push(a.x, lo, -a.y, b.x, lo, -b.y, b.x, top, -b.y, a.x, lo, -a.y, b.x, top, -b.y, a.x, top, -a.y); for (let k = 0; k < 6; k++) { nor.push(nx, 0, nz); col.push(...c); }
    });
  });
  if (pos.length) put(g, geo(pos, nor, col), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  if (roof.length) put(g, geo(roof), std('#4d5863', { side: T.DoubleSide, flatShading: true }));
}
function trees(g, list) {
  if (!list.length) return; const m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), top = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), std('#fff'), list.length * 2), tr = new T.InstancedMesh(new T.CylinderGeometry(0.13, 0.2, 1, 7), std('#7a6250'), list.length);
  list.forEach(([x, y, z, k], i) => {
    const h = 7.5 * k; m.compose(new T.Vector3(x, y + h * 0.24, z), q, new T.Vector3(k, h * 0.5, k)); tr.setMatrixAt(i, m);
    m.compose(new T.Vector3(x, y + h * 0.56, z), q, new T.Vector3(2.3 * k, h * 0.27, 2.3 * k)); top.setMatrixAt(i * 2, m); m.compose(new T.Vector3(x + 0.35 * k * ((i % 3) - 1), y + h * 0.8, z + 0.3 * k * ((i % 2) * 2 - 1)), q, new T.Vector3(1.6 * k, h * 0.21, 1.6 * k)); top.setMatrixAt(i * 2 + 1, m);
    c.set(['#7f8c58', '#6c7f52', '#939a62', '#778753', '#a39c61'][i % 5]); top.setColorAt(i * 2, c); top.setColorAt(i * 2 + 1, c);
  });
  for (const o of [top, tr]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); }
}

export function buildSpot(id, map) {
  const g = new T.Group(), at = (x, z) => gridAt(Math.max(Math.abs(x), Math.abs(z)) < map.near.r ? map.near : map.far, x, z);
  const woods = map.green.filter((f) => f[0] === 1), sand = map.green.filter((f) => f[0] === 2), C = { land: rgb('#c9c9bd'), wood: rgb('#99a672'), sand: rgb('#efddb6'), hill: rgb('#97a47c') };
  const shore = map.sea ?? null;
  ground(g, map.near, (x, z, h) => (sand.some((f) => inside(f, x, z, 1)) || (shore !== null && h < 1 && Math.hypot(x, z) < 260) ? C.sand : woods.some((f) => inside(f, x, z, 1)) || (shore !== null && h > 14) ? C.wood : C.land));
  const st = (2 * map.near.r) / (map.near.n - 1); ground(g, map.far, (x, z, h) => (h > 22 ? C.hill : C.land), map.near.r - st * 0.2);
  const water = waterMat(over(2));
  if (shore !== null) { const s = new T.Mesh(new T.CircleGeometry(9000, 48), waterMat()); s.rotation.x = -Math.PI / 2; s.position.y = shore + 0.4; g.add(s); }
  for (const f of map.water) flat(g, f, at(f[0], f[1]) + 0.12, water);
  for (const f of map.green) if (f[0] !== 2 && Math.abs(at(f[1], f[2])) < 0.05 && Math.abs(at(f[Math.floor(f.length / 4) * 2 + 1] ?? f[1], f[Math.floor(f.length / 4) * 2 + 2] ?? f[2])) < 0.05) flat(g, f, 0.03, earthy(std(f[0] ? '#9dab72' : '#b5be87', over(1))), 1);
  roads(g, map.roads, (x, z) => at(x, z) + 0.015);
  buildings(g, map.buildings); trees(g, map.trees);
  for (const f of map.walls) for (let i = 0; i + 3 < f.length; i += 2) { // 성곽
    const a = new T.Vector3(f[i], 0, f[i + 1]), b = new T.Vector3(f[i + 2], 0, f[i + 3]), n = Math.max(1, Math.round(a.distanceTo(b) / 8));
    for (let k = 0; k < n; k++) { const p = a.clone().lerp(b, k / n), q = a.clone().lerp(b, (k + 1) / n), L = p.distanceTo(q); if (Math.hypot(p.x, p.z) < 6) continue; const w = new T.Group(); box(w, 1.4, 4.4, L + 0.1, '#cbc4b2', 0, -1.4, 0); box(w, 1.7, 0.4, L + 0.1, '#8d8a80', 0, 3, 0); w.position.copy(p).lerp(q, 0.5); w.position.y = at(w.position.x, w.position.z); w.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); g.add(w); }
  }
  const make = LANDMARKS[id === 'naksan' ? 'n-seoul-tower' : id];
  if (make) { const m = new T.Group(); make(m); m.position.set(map.look[0], map.lookY, map.look[1]); m.rotation.y = id === 'cheomseongdae' ? 0 : Math.atan2(-map.look[0], -map.look[1]); g.add(m); }
  return g;
}

// 광안대교: 현수교 구간 900m, 주탑 간격 500m
export function buildBridge(map) {
  const world = bridgeOf(map);
  const sea = new T.Mesh(new T.CircleGeometry(9000, 48), waterMat()); sea.rotation.x = -Math.PI / 2; sea.position.y = -2.5; world.add(sea);
  for (const l of map.land) flat(world, l, -0.9, earthy(std('#c9c9bd')));
  for (const b of map.beach) flat(world, b, 0, earthy(std('#f0dfbb')));
  roads(world, map.roads, () => -0.5); buildings(world, map.buildings.map(([h, ...f]) => [0, h, 0, ...f]));
  return world;
}
export function bridgeOf(map) {
  const world = new T.Group(), [E1, E2] = map.bridge.ends, steel = std('#eee9df'), cableM = std('#dcd9d0');
  const a = new T.Vector3(E1[0], 0, E1[1]), b = new T.Vector3(E2[0], 0, E2[1]), L = a.distanceTo(b), u = b.clone().sub(a).normalize(), n = new T.Vector3(-u.z, 0, u.x);
  const at = (d, y, s = 0) => a.clone().addScaledVector(u, d).addScaledVector(n, s).setY(y);
  const beam = (p, q, w, h, m = steel) => { const o = new T.Mesh(new T.BoxGeometry(w, h, p.distanceTo(q)), m); o.position.copy(p).add(q).multiplyScalar(0.5); o.lookAt(q); world.add(o); };
  const t1 = (L - 500) / 2, t2 = t1 + 500, DECK = 40, TOP = 116;
  beam(at(0, DECK), at(L, DECK), 20, 3); beam(at(0, DECK - 9), at(L, DECK - 9), 20, 2);
  for (const t of [t1, t2]) { for (const s of [-12, 12]) beam(at(t, -3, s), at(t, TOP, s), 6, 7); for (const y of [DECK - 14, 78, TOP - 5]) beam(at(t, y, -12), at(t, y, 12), 5, 6); }
  for (const d of [0, L]) for (const s of [-9, 9]) beam(at(d, -3, s), at(d, DECK, s), 14, 14);
  const cable = (d) => d < t1 ? DECK + 2 + (TOP - DECK - 2) * (d / t1) ** 1.35 : d > t2 ? DECK + 2 + (TOP - DECK - 2) * ((L - d) / t1) ** 1.35 : DECK + 5 + (TOP - DECK - 5) * ((d - L / 2) / 250) ** 2;
  for (const s of [-11, 11]) {
    const pts = []; for (let d = 0; d <= L; d += 12) pts.push(at(d, cable(d), s)); world.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, 1.1, 6), cableM));
    for (let d = 15; d < L; d += 15) if (cable(d) - DECK > 4) beam(at(d, DECK, s), at(d, cable(d), s), 0.5, 0.5, cableM);
  }
  for (const f of map.bridge.approach) for (let i = 0; i + 3 < f.length; i += 2) {
    const p = new T.Vector3(f[i], DECK - 4, f[i + 1]), q = new T.Vector3(f[i + 2], DECK - 4, f[i + 3]); beam(p, q, 20, 8);
    for (let k = 0, c = Math.max(1, Math.round(p.distanceTo(q) / 90)); k < c; k++) { const m = p.clone().lerp(q, k / c); beam(m.clone().setY(-3), m.clone().setY(DECK - 6), 8, 8); }
  }
  return world;
}
export function dispose(g) { g.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); }
export const heightAt = (map, x, z) => gridAt(Math.max(Math.abs(x), Math.abs(z)) < map.near.r ? map.near : map.far, x, z);
