// OpenStreetMap(Overpass)과 공개 지형 타일(Terrarium)을 명소별 3D 자료로 줄인다. 단위 m, x=동, z=남, y=0은 서는 자리의 땅.
// 사용: node scripts/map3d.mjs <받아 둔 폴더> [명소 id]   폴더 안: osm/<id>.json, osm/<id>.rel, dem/<z>_<x>_<y>.png
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { SPOTS } from '../src/spots.js';
import { bearing } from '../src/sun.js';
const [, , DIR, only] = process.argv;
const J = (f) => JSON.parse(readFileSync(f, 'utf8')).elements;
function png(f) {
  const b = readFileSync(f); let p = 8, w, h, ch, parts = [];
  while (p < b.length) { const n = b.readUInt32BE(p), t = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; if (d[8] !== 8 || (d[9] !== 2 && d[9] !== 6)) throw Error('png'); } if (t === 'IDAT') parts.push(d); p += 12 + n; }
  const r = inflateSync(Buffer.concat(parts)), s = w * ch, o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) { const ft = r[y * (s + 1)]; for (let x = 0; x < s; x++) { const a = x >= ch ? o[y * s + x - ch] : 0, u = y ? o[(y - 1) * s + x] : 0, c = x >= ch && y ? o[(y - 1) * s + x - ch] : 0; let q = 0; if (ft === 1) q = a; else if (ft === 2) q = u; else if (ft === 3) q = (a + u) >> 1; else if (ft === 4) { const e = a + u - c, pa = Math.abs(e - a), pb = Math.abs(e - u), pc = Math.abs(e - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } o[y * s + x] = (r[y * (s + 1) + 1 + x] + q) & 255; } }
  return (x, y) => { const i = (y * w + x) * ch; return o[i] * 256 + o[i + 1] + o[i + 2] / 256 - 32768; };
}
const tiles = {};
function dem(lat, lon, z) {
  const n = 2 ** z * 256, X = ((lon + 180) / 360) * n - 0.5, Y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n - 0.5;
  const at = (x, y) => { const k = `${z}_${x >> 8}_${y >> 8}`, f = `${DIR}/dem/${k}.png`; const t = (tiles[k] ??= existsSync(f) ? png(f) : null); return t ? t(x & 255, y & 255) : null; };
  const x = Math.floor(X), y = Math.floor(Y), u = X - x, v = Y - y, q = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)];
  return q.includes(null) ? 0 : (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[2] * (1 - u) + q[3] * u) * v;
}
const simp = (p, tol) => {
  if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, m = -1;
  p.forEach((q, i) => { const d = L > 0.01 ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L : Math.hypot(q[0] - a[0], q[1] - a[1]); if (d > m) { m = d; k = i; } });
  return m < tol ? [a, b] : [...simp(p.slice(0, k + 1), tol).slice(0, -1), ...simp(p.slice(k), tol)];
};
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const inside = (p, x, z) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
const clip = (p, r) => { for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = r - s * a[ax], db = r - s * b[ax]; if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } p = o; if (!p.length) break; } return p; };
const join = (ws) => { ws = ws.map((w) => [...w]); const out = []; const eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.6; while (ws.length) { let c = ws.shift(), go = true; while (go && !eq(c[0], c.at(-1))) { go = false; for (let i = 0; i < ws.length; i++) { const w = ws[i]; const n = eq(c.at(-1), w[0]) ? w : eq(c.at(-1), w.at(-1)) ? [...w].reverse() : null; if (n) { c = [...c, ...n.slice(1)]; ws.splice(i, 1); go = true; break; } } } out.push(c); } return out; };
const r1 = (v) => Math.round(v * 10) / 10, flatten = (p) => p.flatMap((q) => q.map(r1));

for (const [id, s] of Object.entries(SPOTS)) {
  if ((only && only !== id) || id === 'gwangan-bridge') continue;
  const [LAT, LON] = s.stand, KX = 111320 * Math.cos((LAT * Math.PI) / 180), KZ = -110950;
  const xy = (p) => [(p.lon - LON) * KX, (p.lat - LAT) * KZ], ll = (x, z) => [LAT + z / KZ, LON + x / KX];
  const look = xy({ lat: s.look[0], lon: s.look[1] }), cam = bearing({ lat: LAT, lon: LON }, { lat: s.look[0], lon: s.look[1] }), D = Math.hypot(...look);
  const blur = (x, z, zoom, k) => { let t = 0; for (const [i, j] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) t += dem(...ll(x + i, z + j), zoom); return t / 5; };
  const E0 = id === 'seongsan' ? 3 : blur(0, 0, 14, 12) + (s.lift || 0);
  const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FL = s.flat || 0, sea = id === 'seongsan' ? -E0 : null;
  const ground = (x, z, zoom = 14) => {
    const d = Math.hypot(x, z); let e = blur(x, z, zoom, zoom === 14 ? 18 : 60); if (sea !== null && e < 1.2) e = -6;
    e -= E0; if (FL) e = e * step(FL, FL * 1.6, d) - (FL > 800 ? 0 : 0); return e * (s.lift ? step(4, 15, d) : step(9, 40, d)); // 전망 자리는 바로 앞이 낮다
  };
  const nr = s.near || 700, ns = nr / (s.lift ? 72 : nr > 1000 ? 48 : 32), fr = 5200, fs = fr / 40;
  const grid = (r, st, zoom, cut) => { const h = []; for (let z = -r; z <= r + 1; z += st) for (let x = -r; x <= r + 1; x += st) h.push(r1(ground(x, z, zoom) - (Math.max(Math.abs(x), Math.abs(z)) < cut ? 6 : 0))); return { r, n: Math.round((2 * r) / st) + 1, h }; };
  const near = grid(nr, ns, 14, 0), far = grid(fr, fs, 11, nr - fs * 0.6);
  const N = (x, z) => { const u = Math.max(0, Math.min(near.n - 1.001, (x + nr) / ns)), v = Math.max(0, Math.min(near.n - 1.001, (z + nr) / ns)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p, q) => near.h[q * near.n + p]; return a + b <= 1 ? g(i, j) + (g(i + 1, j) - g(i, j)) * a + (g(i, j + 1) - g(i, j)) * b : g(i + 1, j + 1) + (g(i, j + 1) - g(i + 1, j + 1)) * (1 - a) + (g(i + 1, j) - g(i + 1, j + 1)) * (1 - b); };
  const els = J(`${DIR}/osm/${id}.json`), rel = existsSync(`${DIR}/osm/${id}.rel`) ? J(`${DIR}/osm/${id}.rel`) : [];
  const way = (e) => (e.geometry || []).filter(Boolean).map(xy), closed = (p) => p.length > 3 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 0.6;
  const water = [], green = [], roads = [], walls = [], buildings = [], trees = []; let guessed = 0;
  const poly = (p, list, tol, r, min) => { p = clip(simp(p, tol).slice(0, -1), r); if (p.length > 2 && area(p) > min) list.push(p); };
  for (const e of rel) { const g = join(e.members.filter((m) => m.role !== 'inner' && m.geometry).map((m) => way(m)).filter((w) => w.length > 1)); for (const p of g) { if (p.length < 4) continue; const q = closed(p) ? p : [...p, p[0]]; if (e.tags.natural === 'water') poly(q, water, id === 'donggung' ? 0.7 : 4, FL > 2000 ? 2400 : 900, 60); else poly(q, green, 4, nr, 300); } }
  const lake = (x, z) => water.some((w) => inside(w, x, z));
  for (const e of els) {
    const t = e.tags || {}, p = way(e);
    if (t.natural === 'tree') { trees.push(xy(e)); continue; }
    if (p.length < 2) continue;
    if (t.building) {
      if (!closed(p)) continue; const q = simp(p, 0.4).slice(0, -1), A = area(q); if (q.length < 3 || A < 12) continue;
      const cx = q.reduce((a, b) => a + b[0], 0) / q.length, cz = q.reduce((a, b) => a + b[1], 0) / q.length;
      // 직접 만든 상징 건물 자리와 두 사람이 선 자리는 비운다
      const clear = { gyeongbokgung: 22, bulguksa: 26, cheomseongdae: 8, donggung: 16, 'n-seoul-tower': 24 }[id]; if (clear && Math.hypot(cx - look[0], cz - look[1]) < clear) continue;
      const u = [Math.sin((cam * Math.PI) / 180), -Math.cos((cam * Math.PI) / 180)]; if ([-7, -5, -3, -1.5, 0, 1].some((k) => inside(q, u[0] * k, u[1] * k))) continue;
      let h = parseFloat(t.height), kind = 0; const lv = parseFloat(t['building:levels']);
      const palace = s.roofs === 'palace' && Math.abs(cx) < 260 && cz < 190 && cz > -560, old = (s.roofs === 'hanok' && A < 330 && !(lv > 2)) || palace || ['bulguksa', 'donggung'].includes(id) || (id === 'cheomseongdae' && A < 260 && !(lv > 2));
      if (old) { kind = 1; const per = q.reduce((a, b, i) => a + Math.hypot(b[0] - q[(i + 1) % q.length][0], b[1] - q[(i + 1) % q.length][1]), 0); h = Math.min(palace ? 8 : 5.2, 2.6 + (2 * A / per) * 0.4); }
      else if (!(h > 0)) { if (lv > 0) h = lv * 3.2 + 1; else { h = s.roofs === 'color' && A < 150 ? 5 : A < 150 ? 7 : A < 600 ? 12 : 16; guessed++; } if (s.roofs === 'color') kind = 2; }
      let base = Math.min(...q.map((a) => N(...a))); buildings.push([kind, r1(h), r1(base), ...flatten(q)]); continue;
    }
    if (t.natural === 'water') { if (closed(p)) poly(p, water, 0.7, 900, 40); continue; }
    if (t.barrier === 'city_wall') { walls.push(flatten(simp(p, 0.6))); continue; }
    if (t.natural === 'beach') { poly(p, green, 1, 1500, 100); green.at(-1).sand = 1; continue; }
    if (/wood/.test(t.natural) || /forest|grass/.test(t.landuse) || /park|garden/.test(t.leisure)) { if (closed(p)) { poly(p, green, 1.5, nr, 120); if (green.length) green.at(-1).wood = t.natural === 'wood' || t.landuse === 'forest'; } continue; }
    const W = { primary: 22, secondary: 16, tertiary: 11, residential: 6, living_street: 5, pedestrian: 6, footway: 2.4, path: 1.8, steps: 2.4 }[t.highway];
    if (W && !t.bridge && !t.tunnel) roads.push([W, ...flatten(simp(p, 0.8))]);
  }
  // 나무: 숲에 고르게 흩뿌린다. 사람 둘레와 배경을 보는 쪽은 비운다
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), out = [];
  const box = (p) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
  const blds = buildings.map((b) => { const p = []; for (let i = 3; i < b.length; i += 2) p.push([b[i], b[i + 1]]); return { p, b: box(p) }; });
  const ok = (x, z) => {
    const d = Math.hypot(x, z), az = ((Math.atan2(x, -z) * 180) / Math.PI - cam + 540) % 360 - 180; if (d < 11 || (Math.abs(az) < 24 && d < Math.min(D * 1.05, 90)) || (Math.abs(az) < 7 && d < Math.min(D, 260))) return false;
    if (Math.abs(Math.abs(az) - 180) < 60 && d < 16) return false; if (Math.hypot(x - look[0], z - look[1]) < ({ gyeongbokgung: 40, bulguksa: 24, cheomseongdae: 14, donggung: 12 }[id] || 0)) return false;
    return !lake(x, z) && !blds.some((q) => x > q.b[0] - 2 && x < q.b[1] + 2 && z > q.b[2] - 2 && z < q.b[3] + 2 && inside(q.p, x, z));
  };
  for (const t of trees) if (ok(...t)) out.push([...t, 1]);
  if (s.trees || green.some((g) => g.wood)) for (const g of green) {
    if (g.sand || !(g.wood || s.trees === 1)) continue; const b = box(g), n = Math.min(420, (area(g) / (g.wood ? 85 : 240)) * (s.trees || 0.5));
    for (let i = 0, k = 0; i < n && k < n * 6; k++) { const x = b[0] + rnd() * (b[1] - b[0]), z = b[2] + rnd() * (b[3] - b[2]); if (inside(g, x, z) && Math.hypot(x, z) < nr && ok(x, z)) { out.push([x, z, 0.75 + rnd() * 0.6]); i++; } }
  }
  out.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  const o = { stand: s.stand, cam: r1(cam), look: look.map(r1), lookY: r1(D < nr ? N(...look) : ground(...look, 11)), sea, near, far, guessed, water: water.map(flatten), green: green.map((g) => [g.sand ? 2 : g.wood ? 1 : 0, ...flatten(g)]), roads, walls, buildings, trees: out.slice(0, 1100).map(([x, z, k]) => [r1(x), r1(N(x, z)), r1(z), Math.round(k * 100) / 100]) };
  const f = new URL(`../public/3d/map/${id}.json`, import.meta.url); writeFileSync(f, JSON.stringify(o));
  console.log(id.padEnd(14), '방위', o.cam, '거리', Math.round(D), '땅', Math.round(E0), '배경 높이차', o.lookY, '건물', buildings.length, '어림', guessed, '물', water.length, '나무', o.trees.length, '성곽', walls.length, Math.round(JSON.stringify(o).length / 1024) + 'KB');
  if (process.env.SCAN) console.log('  둘레 높이', [0, 45, 90, 135, 180, 225, 270, 315].map((a) => a + '°:' + [40, 120, 250].map((d) => Math.round(N(Math.sin(a * Math.PI / 180) * d, -Math.cos(a * Math.PI / 180) * d))).join('/')).join(' '));
}
