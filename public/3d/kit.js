// 촬영 자리를 짓는 재료와 부품: 재질(돌, 기와, 나무 …), 지붕, 난간, 나무, 산, 도시. 단위 m, 그림 파일 없이 코드로 그린다.
import * as T from 'three';
export const V = (x, y, z) => new T.Vector3(x, y, z), R = Math.PI / 180;
export const rng = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const mix = (a, b, k) => a + (b - a) * k;

// ── 그림자를 두 겹으로: 사람 둘레는 촘촘한 0번, 먼 곳은 넓은 1번 그림자를 쓴다
{
  const C = T.ShaderChunk, line = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/;
  const m = C.lights_fragment_begin.match(line);
  if (m) {
    const at = (i) => m[1].replaceAll('[ i ]', `[ ${i} ]`).replaceAll('directionalLightShadow.', `directionalLightShadows[ ${i} ].`);
    C.lights_fragment_begin = C.lights_fragment_begin.replace(line, `
#if NUM_DIR_LIGHT_SHADOWS > 1
 { vec2 sc = abs( vDirectionalShadowCoord[ 0 ].xy / vDirectionalShadowCoord[ 0 ].w - .5 );
 directLight.color *= ( directLight.visible && receiveShadow ) ? ( max( sc.x, sc.y ) < .47 ? ${at(0)} : ${at(1)} ) : 1.0; }
#else
 ${m[0]}
#endif`);
  }
}
// 얼굴이 밝다고 계산된 시각에는 장식으로 세운 나무나 처마가 얼굴을 가리지 않도록, 얼굴에서 해까지의 길을 그림자에서 비운다
export const RAY = { uO: { value: V(0, 1.1, 0) }, uD: { value: V(0, 1, 0) }, uR: { value: 1.15 } };
const CARD_V = (s) => s.replace('#include <common>', '#include <common>\nattribute vec3 iN; attribute float iR;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = iN;').replace('#include <begin_vertex>', 'vec3 transformed = vec3(0.);')
  .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); { float c = cos(iR), n = sin(iR); float big = length(instanceMatrix[0].xyz); mvPosition.xy += mat2(c, n, -n, c) * position.xy * big * CLOSE; } gl_Position = projectionMatrix * mvPosition;');
function shade(card) {
  const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, RAY); if (card) s.vertexShader = CARD_V(s.vertexShader).replace('CLOSE', '1.');
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vP;\nvoid main() {').replace(/}\s*$/, `vec4 wp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp = instanceMatrix * wp;\n#endif\nvP = (modelMatrix * wp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vP; uniform vec3 uO, uD; uniform float uR;\nvoid main() { vec3 q = vP - uO; float t = dot(q, uD); float r = vP.z > 3.5 && uR > 0. ? max(uR, 6.) : uR; if (t > 0. && length(q - uD * t) < r) discard;');
  };
  m.customProgramCacheKey = () => `shade${card}`; return m;
}
const SHADE = shade(false), SHADE_CARD = shade(true);

// ── 재질
const cache = {};
function bake(n, col, hgt, power) { // 높이 그림에서 요철(법선) 그림을 만든다
  const src = hgt.getImageData(0, 0, n, n).data, out = hgt.createImageData(n, n), o = out.data, H = (x, y) => src[(((y + n) % n) * n + ((x + n) % n)) * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * power / 255, dy = (H(x, y + 1) - H(x, y - 1)) * power / 255, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    o[i] = (dx * l * 0.5 + 0.5) * 255; o[i + 1] = (dy * l * 0.5 + 0.5) * 255; o[i + 2] = (l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  hgt.putImageData(out, 0, 0);
  const tex = (c, srgb) => { const t = new T.CanvasTexture(c.canvas); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: tex(col, true), normalMap: tex(hgt) };
}
const ctx = (n, m = n) => { const c = document.createElement('canvas'); c.width = n; c.height = m; return c.getContext('2d', { willReadFrequently: true }); };
const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
function specks(c, n, r, count, a, size = 1.6) { for (let i = 0; i < count; i++) { const v = r() > 0.5 ? 255 : 0; c.fillStyle = `rgba(${v},${v},${v},${a * r()})`; const s = size * (0.4 + r()); c.fillRect(r() * n, r() * n, s, s); } }
// 줄을 맞춰 쌓은 돌이나 벽돌. rows: 줄 수, w: 돌 너비 범위, j: 모서리 흐트러짐
const courses = ({ rows, w, j, gap, cols, grout, round = 4, tone = 14, vary = 0.25 }) => (c, h, n, r) => {
  c.fillStyle = grout; c.fillRect(0, 0, n, n); h.fillStyle = grey(40); h.fillRect(0, 0, n, n);
  const hs = Array.from({ length: rows }, () => 1 + (r() - 0.5) * vary), sum = hs.reduce((a, b) => a + b, 0); let y = 0;
  for (const k of hs) {
    const rh = (k / sum) * n, x0 = r() * n; let x = 0;
    while (x < n - 1) {
      let ww = mix(w[0], w[1], r()) * n; if (n - x - ww < w[0] * n * 0.7) ww = n - x;
      const p = [[x + gap, y + gap], [x + ww - gap, y + gap], [x + ww - gap, y + rh - gap], [x + gap, y + rh - gap]].map(([a, b]) => [a + (r() - 0.5) * j, b + (r() - 0.5) * j]);
      const col = new T.Color(cols[(r() * cols.length) | 0]).offsetHSL((r() - 0.5) * 0.012, (r() - 0.5) * 0.04, (r() - 0.5) * tone / 100), g = 165 + r() * 70;
      for (const [cx, f] of [[c, `#${col.getHexString()}`], [h, grey(g)]]) for (const ox of [x0 - n, x0]) for (const oy of [-n, 0, n]) { cx.fillStyle = f; cx.strokeStyle = f; cx.lineWidth = round; cx.lineJoin = 'round'; cx.beginPath(); p.forEach(([a, b], i) => cx[i ? 'lineTo' : 'moveTo'](a + ox, b + oy)); cx.closePath(); cx.fill(); cx.stroke(); }
      x += ww;
    }
    y += rh;
  }
  specks(c, n, r, 9000, 0.09); specks(h, n, r, 9000, 0.16);
};
const grain = (base, a, dots = 26000, size = 1.8, soft = 30) => (c, h, n, r) => {
  c.fillStyle = base; c.fillRect(0, 0, n, n); h.fillStyle = grey(128); h.fillRect(0, 0, n, n);
  for (let i = 0; i < soft; i++) for (const [cx, k] of [[c, 0.05], [h, 0.16]]) { const x = r() * n, y = r() * n, s = 20 + r() * 60, v = r() > 0.5 ? 255 : 0; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { const g = cx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); g.addColorStop(0, `rgba(${v},${v},${v},${k})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); cx.fillStyle = g; cx.fillRect(x + ox - s, y + oy - s, s * 2, s * 2); } }
  specks(c, n, r, dots, a, size); specks(h, n, r, dots, a * 1.6, size);
};
const pixels = (fn) => (c, h, n) => { const a = c.createImageData(n, n), b = h.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, [r, g, bl, z] = fn(x / n, y / n); a.data.set([r, g, bl, 255], i); b.data.set([z, z, z, 255], i); } c.putImageData(a, 0, 0); h.putImageData(b, 0, 0); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const RECIPE = { // 이름: [한 장이 덮는 길이 m, 요철 세기, 그리는 법]
  bakseok: [6, 2.2, courses({ rows: 7, w: [0.1, 0.24], j: 13, gap: 2.4, cols: ['#c9c0ae', '#bdb4a2', '#d3cab8', '#c4bcab'], grout: '#8d8571', tone: 7 })],
  granite: [3, 1.6, courses({ rows: 6, w: [0.28, 0.5], j: 1.5, gap: 1.4, cols: ['#d0c8b8', '#c4bcac', '#d8d0c1'], grout: '#978f80', tone: 6, vary: 0.05 })],
  pave: [2.4, 1.3, courses({ rows: 6, w: [0.2, 0.34], j: 1, gap: 1.4, cols: ['#b9b2a5', '#aea79b', '#c3bcae'], grout: '#8a8376', tone: 5, vary: 0 })],
  sago: [1.3, 2.6, courses({ rows: 6, w: [0.14, 0.2], j: 3, gap: 3.4, cols: ['#b8b2a7', '#a9a399', '#c5bfb4', '#9f9a91'], grout: '#ece6da', round: 7, tone: 8, vary: 0.05 })],
  brick: [0.9, 1.5, courses({ rows: 12, w: [0.2, 0.22], j: 0.6, gap: 1.9, cols: ['#a3553f', '#94493a', '#b0614a'], grout: '#e6dccb', round: 1, tone: 6, vary: 0 })],
  fort: [5, 2.6, courses({ rows: 11, w: [0.09, 0.2], j: 6, gap: 1.8, cols: ['#a49c8c', '#8f887b', '#b3ab9a', '#7f796e', '#bfb6a3'], grout: '#5d574c', tone: 10 })],
  rubble: [4.5, 3, courses({ rows: 6, w: [0.1, 0.27], j: 22, gap: 2, cols: ['#b7a994', '#a69985', '#c6b8a1', '#988c7b'], grout: '#6b6152', round: 14, tone: 9, vary: 0.5 })],
  star: [2.4, 1.8, courses({ rows: 8, w: [0.2, 0.36], j: 3, gap: 1.6, cols: ['#c9b48f', '#b9a582', '#d4c19d', '#a99677'], grout: '#7b6c54', tone: 10, vary: 0 })],
  asphalt: [2.4, 1, grain('#87857f', 0.2, 60000, 1.7)], sand: [3, 0.9, grain('#efe2c4', 0.12, 52000, 1.5, 110)], dark: [3, 1.5, grain('#a38f74', 0.16, 52000, 1.6, 110)],
  soil: [4, 1.5, grain('#cbb896', 0.17, 42000, 2.4, 60)], plaster: [3, 0.5, grain('#f1e9da', 0.05, 9000, 1.6, 20)], lawn: [5, 1.4, grain('#bab592', 0.2, 60000, 2.4, 60)],
  ochre: [3, 0.5, grain('#d9a552', 0.06, 9000, 1.6, 20)], wood: [1.6, 1.4, pixels((x, y) => { const p = Math.floor(x * 8), e = Math.min(x * 8 - p, 1 - (x * 8 - p)), v = 0.9 + 0.16 * hash(p, 1) + 0.09 * Math.sin(y * 40 + 9 * hash(p, 2) + 6 * Math.sin(x * 60)) * hash(p, 3); return [168 * v, 128 * v, 92 * v, e < 0.05 ? 20 : 170 + 20 * hash((x * 300) | 0, 3)]; })],
  deck: [1.12, 2, pixels((x, y) => { const p = Math.floor(y * 8), e = Math.min(y * 8 - p, 1 - (y * 8 - p)), v = (0.88 + 0.2 * hash(p, 1)) * (0.96 + 0.07 * hash((x * 60) | 0, (y * 512) | 0)); return e < 0.05 ? [70, 56, 44, 20] : [166 * v, 136 * v, 106 * v, 190]; })],
  tile: [1.44, 3.4, pixels((x, y) => { // 수키와 네 줄과 암키와
    const u = x * 4 - Math.floor(x * 4), a = Math.abs(u - 0.5) * 2, top = a < 0.44, lap = y * 4 - Math.floor(y * 4), z = top ? 120 + 130 * Math.sqrt(1 - (a / 0.44) ** 2) : 30 + 50 * ((a - 0.44) / 0.56), v = (top ? 0.98 : 0.62) * (0.9 + 0.16 * hash(Math.floor(x * 4), Math.floor(y * 4))) * (lap < 0.07 ? 0.72 : 1); return [101 * v, 106 * v, 110 * v, z - (lap < 0.07 ? 30 : 0)]; })],
  rafter: [1, 2.6, pixels((x, y) => { const u = x * 3 - Math.floor(x * 3), a = Math.abs(u - 0.5) * 2, on = a < 0.52; return on ? (y > 0.8 ? [214, 196, 150, 210] : [86, 122, 98, 120 + 120 * Math.sqrt(1 - (a / 0.52) ** 2)]) : [150, 74, 56, 30]; })],
  timber: [1, 2.6, pixels((x) => { const u = x * 3 - Math.floor(x * 3), a = Math.abs(u - 0.5) * 2; return a < 0.46 ? [150, 108, 76, 120 + 120 * Math.sqrt(1 - (a / 0.46) ** 2)] : [206, 186, 158, 30]; })],
  glass: [6, 0.8, pixels((x, y) => { const d = Math.min(Math.abs(((x + y) * 3) % 1 - 0.5), Math.abs(((x - y + 2) * 3) % 1 - 0.5), Math.abs((y * 3) % 1 - 0.5)), v = 0.8 + 0.4 * hash(Math.floor((x + y) * 3), Math.floor((x - y + 2) * 3)); return d < 0.045 ? [226, 234, 232, 220] : [84 * v, 134 * v, 138 * v, 100]; })],
  flats: [9, 1, pixels((x, y) => { const u = (x * 3) % 1, v = (y * 3) % 1, k = u > 0.16 && u < 0.84 && v > 0.24 && v < 0.74, h = 0.85 + 0.3 * hash(Math.floor(x * 3), Math.floor(y * 3)); return k ? [112 * h, 134 * h, 152 * h, 60] : [236, 230, 220, 170]; })],
  office: [8, 1, pixels((x, y) => { const v = (y * 2) % 1, u = (x * 4) % 1, h = 0.86 + 0.28 * hash(Math.floor(x * 4), Math.floor(y * 2)); return v < 0.2 ? [232, 227, 217, 190] : u < 0.045 ? [196, 199, 198, 170] : [108 * h, 134 * h, 150 * h, 70]; })],
  house: [3.2, 1, pixels((x, y) => { const k = x > 0.24 && x < 0.76 && y > 0.3 && y < 0.7, f = k && (Math.abs(x - 0.5) < 0.02 || x < 0.28 || x > 0.72 || y < 0.35 || y > 0.65); return f ? [250, 247, 240, 210] : k ? [98, 118, 132, 60] : [246, 242, 234, 160]; })],
  door: [1.5, 1.4, (c, h, n) => { // 전각의 초록 띠살문
    c.fillStyle = '#4f7c69'; c.fillRect(0, 0, n, n); h.fillStyle = grey(60); h.fillRect(0, 0, n, n);
    for (let i = 0; i < 2; i++) { const x = (i * n) / 2; for (const [cx, a, b] of [[c, '#e9dcc0', '#3f6a59'], [h, grey(40), grey(180)]]) { cx.fillStyle = a; cx.fillRect(x + n * 0.05, n * 0.06, n * 0.4, n * 0.62); cx.strokeStyle = b; cx.lineWidth = n * 0.011; for (let k = 0; k <= 9; k++) { cx.beginPath(); cx.moveTo(x + n * (0.05 + k * 0.0444), n * 0.06); cx.lineTo(x + n * (0.05 + k * 0.0444), n * 0.68); cx.moveTo(x + n * 0.05, n * (0.06 + k * 0.0689)); cx.lineTo(x + n * 0.45, n * (0.06 + k * 0.0689)); cx.stroke(); } } c.fillStyle = '#a5523c'; c.fillRect(x + n * 0.05, n * 0.74, n * 0.4, n * 0.2); }
  }],
  dan: [1.6, 0.8, (c, h, n) => { // 단청 띠
    c.fillStyle = '#4d8070'; c.fillRect(0, 0, n, n); h.fillStyle = grey(128); h.fillRect(0, 0, n, n);
    for (let i = 0; i < 4; i++) { const x = ((i + 0.5) * n) / 4, s = n / 9; for (const [k, col] of [[1.25, '#e8dcc0'], [1.1, '#b1553f'], [0.75, '#e2b65c'], [0.45, '#3f5f8a']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - s * k, n / 2); c.lineTo(x, n / 2 - s * k * 2.6); c.lineTo(x + s * k, n / 2); c.lineTo(x, n / 2 + s * k * 2.6); c.fill(); } }
    for (const [y, col] of [[0, '#b1553f'], [0.06, '#e8dcc0'], [0.9, '#e8dcc0'], [0.94, '#b1553f']]) { c.fillStyle = col; c.fillRect(0, y * n, n, n * 0.06); }
  }],
  key: [1.1, 1.4, (c, h, n, r) => { // 붉은 벽돌 사이의 흰 회문
    courses({ rows: 14, w: [0.2, 0.22], j: 0.6, gap: 1.6, cols: ['#a3553f', '#94493a', '#b0614a'], grout: '#d8c7b2', round: 1, tone: 6, vary: 0 })(c, h, n, r);
    c.strokeStyle = '#efe7d8'; c.lineWidth = n * 0.055; for (const x of [0, 0.5]) { const p = [[0.06, 0.82], [0.06, 0.18], [0.44, 0.18], [0.44, 0.66], [0.2, 0.66], [0.2, 0.42], [0.31, 0.42]]; c.beginPath(); p.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo']((a + x) * n, b * n)); c.stroke(); }
  }],
};
function sheet(name) {
  if (cache[name]) return cache[name]; const n = 512, c = ctx(n), h = ctx(n), [m, power, paint] = RECIPE[name];
  let s = 11; for (const ch of name) s = s * 31 + ch.charCodeAt(0); paint(c, h, n, rng(s % 99991 + 3)); return (cache[name] = { m, ...bake(n, c, h, power * 2.2) });
}
export function mat(name, o = {}) { // 재질 이름이나 색 이름
  if (!RECIPE[name]) return new T.MeshStandardMaterial({ color: name, roughness: 0.9, ...o });
  const t = sheet(name), m = new T.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.92, ...o }); m.userData.m = t.m; m.userData.fit = ['dan', 'door', 'key'].includes(name); return m;
}

// ── 조립
export function own(o, cast = true) { o.castShadow = cast; o.receiveShadow = true; o.customDepthMaterial = SHADE; return o; }
export function metric(geo, m, off = 0) { // 면마다 실제 길이에 맞춰 무늬를 붙인다
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], [a, b, c] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]; uv[i * 2] = (b > 0.7 ? x : a > c ? z : x) / m + off; uv[i * 2 + 1] = (b > 0.7 ? z : y) / m; }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); return geo;
}
const solid = {}; const M = (m) => (typeof m === 'string' ? (solid[m] ||= mat(m)) : m);
export function mesh(g, geo, m, x = 0, y = 0, z = 0) { const o = own(new T.Mesh(geo, M(m))); o.position.set(x, y, z); g.add(o); return o; }
// 문과 단청 무늬는 위아래를 한 장에 맞춘다
export function box(g, w, h, d, m, x = 0, y = 0, z = 0) { m = M(m); const geo = new T.BoxGeometry(w, h, d); if (m.userData.m) { const v = m.userData.fit && geo.attributes.uv.clone(); metric(geo, m.userData.m, (x * 0.37 + z * 0.21) % 1); if (v) for (let i = 0; i < 24; i++) geo.attributes.uv.setY(i, v.getY(i)); } return mesh(g, geo, m, x, y + h / 2, z); }
export function cyl(g, r0, r1, h, m, x = 0, y = 0, z = 0, n = 24) { m = M(m); const geo = new T.CylinderGeometry(r1, r0, h, n); if (m.userData.m) { const uv = geo.attributes.uv, k = Math.round((Math.PI * 2 * r0) / m.userData.m) || 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, (uv.getY(i) * h) / m.userData.m); } return mesh(g, geo, m, x, y + h / 2, z); }
export function many(g, geo, m, list, cast = true) { // 같은 모양 여럿. 항목: {p, r, s, c}
  if (!list.length) return; const o = own(new T.InstancedMesh(geo, M(m), list.length), cast), q = new T.Quaternion(), e = new T.Euler(), x = new T.Matrix4(), c = new T.Color(), one = V(1, 1, 1);
  list.forEach((a, i) => { if (a.q) q.copy(a.q); else q.setFromEuler(e.set(...(Array.isArray(a.r) ? a.r : [0, a.r || 0, 0]))); o.setMatrixAt(i, x.compose(V(...a.p), q, a.s ? (typeof a.s === 'number' ? V(a.s, a.s, a.s) : V(...a.s)) : one)); if (a.c) o.setColorAt(i, c.set(a.c)); });
  o.computeBoundingSphere(); g.add(o); return o;
}
export const metricBox = (w, h, d, m) => metric(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), m.userData?.m || 1);
export function ground(g, w, d, m, { x = 0, z = 0, y = null, step = 2, cast = false, tint = null } = {}) { // 높낮이가 있는 바닥. y(x, z)
  const geo = new T.PlaneGeometry(w, d, y ? Math.ceil(w / step) : 1, y ? Math.ceil(d / step) : 1).rotateX(-Math.PI / 2).translate(x, 0, z), p = geo.attributes.position; m = M(m);
  if (y) { for (let i = 0; i < p.count; i++) p.setY(i, y(p.getX(i), p.getZ(i))); geo.computeVertexNormals(); }
  const uv = geo.attributes.uv, k = m.userData.m || 1; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / k, p.getZ(i) / k);
  if (tint) { const c = new T.Color(), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(tint(p.getX(i), p.getZ(i), p.getY(i))).toArray(a, i * 3); geo.setAttribute('color', new T.BufferAttribute(a, 3)); m.vertexColors = true; }
  const o = own(new T.Mesh(geo, m), cast); g.add(o); return o;
}
export function tube(g, pts, r, m, seg = 24, sides = 7) { return mesh(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, sides), m); }

// ── 기와지붕. 앞면 +z, w·d는 처마 끝까지. k: 합각이 시작되는 높이 비율(1이면 우진각), lift: 처마 끝이 들린 높이
export function giwa(g, { w, d, h, y = 0, x = 0, z = 0, lift = 0.6, k = 0.5, over = 1.6, lime = '#d8d3c8', under = 'rafter', gable = '#a5523c', ry = 0, tip = false, lite = false }) { // lite: 멀리 여러 채를 찍을 때
  const G = new T.Group(); G.position.set(x, y, z); G.rotation.y = ry; g.add(G);
  const hw = w / 2, hd = d / 2, gw = k >= 1 ? Math.max(0.1, hw - hd) : hw - hd * k, N = Math.max(10, Math.round(w / 1.6)), S = lite ? 5 : 10, line = lite ? [6, 4] : [24, 7], tiles = mat('tile', { side: T.DoubleSide, roughness: 0.72 }), tm = tiles.userData.m;
  const Y = (s, u) => h * (0.52 * s + 0.48 * s * s) + lift * Math.abs(u) ** 3 * (1 - s) ** 2, half = (s) => (s < k ? hw + ((gw - hw) * s) / k : gw);
  const pos = [], uv = [], idx = []; const face = (side, s1, at, along) => { const o = pos.length / 3; for (let j = 0; j <= S; j++) for (let i = 0; i <= N; i++) { const s = (j / S) * s1, u = (i / N) * 2 - 1, p = at(s, u); pos.push(...p); uv.push((u * along(s)) / tm, (s * Math.hypot(side, h)) / tm); } for (let j = 0; j < S; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + 1, c = a + N + 1, e = c + 1; idx.push(a, b, e, a, e, c); } };
  for (const q of [1, -1]) face(hd, 1, (s, u) => [q * u * half(s), Y(s, u), q * hd * (1 - s)], half);
  for (const q of [1, -1]) face(hd, Math.min(k, 1), (s, u) => [q * half(s), Y(s, u), -q * u * hd * (1 - s)], (s) => hd * (1 - s));
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); mesh(G, geo, tiles);
  const r = Math.max(0.1, Math.min(0.34, d * 0.013 + 0.06)), L = mat(lime);
  if (k < 1) for (const q of [-1, 1]) { // 합각 벽
    const a = hd * (1 - k), yk = Y(k, 0), t = new T.BufferGeometry(); t.setAttribute('position', new T.Float32BufferAttribute([q * (gw - 0.35), yk - 0.1, a, q * (gw - 0.35), yk - 0.1, -a, q * (gw - 0.35), h - 0.1, 0], 3)); t.computeVertexNormals(); mesh(G, t, mat(gable, { side: T.DoubleSide }));
    for (const f of [1, -1]) tube(G, [0, 0.25, 0.5, 0.75, 1].map((e) => { const s = mix(1, k, e); return V(q * gw, Y(s, 0) + r * 0.7, f * hd * (1 - s)); }), r * 0.9, L, ...line);
  }
  for (const q of [-1, 1]) for (const f of [1, -1]) tube(G, [0, 0.2, 0.45, 0.7, 1].map((e) => { const s = Math.min(k, 1) * (1 - e); return V(q * half(s), Y(s, 1) + r * 0.6, f * hd * (1 - s)); }), r * 0.85, L, ...line);
  tube(G, [-1, -0.7, 0, 0.7, 1].map((u) => V(u * (gw + r), h + r * 1.1 + 0.35 * Math.min(1, lift) * Math.abs(u) ** 3, 0)), r * 1.5, L, ...line); if (d > 12) for (const q of [-1, 1]) box(G, r * 2, r * 4.6, r * 3.4, L, q * gw, h + r, 0);
  // 처마 밑: 서까래와 처마 끝 막새
  const sp = [], su = [], si = [], ring = (sx, sz, len) => { const o = sp.length / 3; for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, y0 = Y(0, u) - 0.05; for (const [e, yy, v] of [[0, y0, 1], [over, 0.02 + h * 0.12, 0]]) { sp.push(sx ? sx * (hw - e) : -sz * u * (hw - e), yy, sz ? sz * (hd - e) : sx * u * (hd - e)); su.push(u * len, v); } } for (let i = 0; i < N; i++) { const a = o + i * 2; si.push(a, a + 1, a + 3, a, a + 3, a + 2); } };
  ring(0, 1, hw); ring(0, -1, hw); ring(1, 0, hd); ring(-1, 0, hd);
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2)); sg.setIndex(si); sg.computeVertexNormals(); mesh(G, sg, mat(under, { side: T.DoubleSide }));
  for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) tube(G, Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return V(sx ? sx * hw : u * hw, Y(0, u) - 0.02, sz ? sz * hd : u * hd); }), Math.min(0.11, r * 0.6), mat(tip ? '#5d6265' : '#aeb0ac'), lite ? 8 : 40, lite ? 4 : 7);
  if (tip) { const n = Math.round(w / 0.36), T0 = []; for (const f of [1, -1]) for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; T0.push({ p: [u * hw, Y(0, u) + 0.05, f * (hd + 0.01)] }); } many(G, new T.CylinderGeometry(0.085, 0.085, 0.09, 14).rotateX(Math.PI / 2), '#787d80', T0); } // 처마 끝 막새
  return G;
}
// 기둥, 문, 단청 도리, 공포를 갖춘 전각 몸체. style: 벽(문), 열림(정자)
export function hall(g, { w, d, h, y = 0, z = 0, x = 0, bays, sides = 3, open = false, wall = 'door', band = 0.13, posts = '#94452f', r = 0.3, bracket = true }) {
  const at = []; for (let i = 0; i <= bays; i++) for (const f of [-1, 1]) at.push({ p: [x - w / 2 + (w / bays) * i, y + h / 2, z + (f * d) / 2] }); for (let i = 1; i < sides; i++) for (const f of [-1, 1]) at.push({ p: [x + (f * w) / 2, y + h / 2, z - d / 2 + (d / sides) * i] });
  many(g, new T.CylinderGeometry(r * 0.94, r, h, 16), mat(posts, { roughness: 0.7 }), at);
  if (!open) box(g, w - 0.3, h * (1 - band), d - 0.3, mat(wall), x, y, z);
  const dan = mat('dan'); for (const f of [-1, 1]) { box(g, w + 0.5, h * band, 0.42, dan, x, y + h * (1 - band), z + (f * d) / 2); box(g, 0.42, h * band, d + 0.5, dan, x + (f * w) / 2, y + h * (1 - band), z); }
  if (!bracket) return; const bl = [], n = Math.round(w / 1.5), n2 = Math.round(d / 1.5), put = (px, pz, ry) => bl.push({ p: [px, y + h, pz], r: ry }); for (let i = 0; i <= n; i++) { put(x - w / 2 + (w / n) * i, z + d / 2, 0); put(x - w / 2 + (w / n) * i, z - d / 2, Math.PI); } for (let i = 1; i < n2; i++) { put(x + w / 2, z - d / 2 + (d / n2) * i, Math.PI / 2); put(x - w / 2, z - d / 2 + (d / n2) * i, -Math.PI / 2); }
  for (const [a, b, c, yy, zz, col] of [[0.5, 0.16, 0.5, 0.08, 0.1, '#b1553f'], [0.9, 0.16, 0.8, 0.26, 0.24, '#5b8d7b'], [1.2, 0.14, 1.1, 0.43, 0.4, '#dcc58f']]) many(g, new T.BoxGeometry(a, b, c).translate(0, yy, zz), col, bl);
}
export function stairs(g, { w, h, run, x = 0, y = 0, z, m }) { const n = Math.max(3, Math.round(h / 0.2)), s = M(m); for (let i = 0; i < n; i++) box(g, w, h * (1 - i / n), run / n, s, x, y, z + (run / n) * (i + 0.5)); }
export function rail(g, pts, { h = 1.05, gap = 1.6, post = [0.12, 0.12], m = '#6a4c38', bars = 2, bar = 0.07, y = () => 0, cap = 0 } = {}) { // 난간
  const P = [], B = []; for (let i = 0; i + 1 < pts.length; i++) {
    const a = V(pts[i][0], 0, pts[i][1]), b = V(pts[i + 1][0], 0, pts[i + 1][1]), n = Math.max(1, Math.round(a.distanceTo(b) / gap));
    for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, k / n); P.push({ p: [p.x, y(p.x, p.z), p.z] }); if (k < n) { const q = a.clone().lerp(b, (k + 1) / n); for (let j = 0; j < bars; j++) { const e = h * (1 - (j * 0.8) / bars) - 0.06, u = V(p.x, y(p.x, p.z) + e, p.z), v = V(q.x, y(q.x, q.z) + e, q.z); B.push({ p: u.clone().add(v).multiplyScalar(0.5).toArray(), q: new T.Quaternion().setFromUnitVectors(V(0, 0, 1), v.clone().sub(u).normalize()), s: [1, 1, u.distanceTo(v)] }); } } }
  }
  many(g, new T.BoxGeometry(post[0], h, post[1]).translate(0, h / 2, 0), M(m), P); if (cap) many(g, new T.SphereGeometry(cap, 12, 8).translate(0, h, 0), M(m), P); many(g, new T.BoxGeometry(bar, bar * 1.3, 1), M(m), B);
}

// ── 나무와 풀. 철에 따라 빛깔이 바뀐다
export function season(month) {
  if (month === 12 || month <= 2) return { id: 'winter', leaf: ['#a5805a', '#94714f', '#b28c60', '#7f6a4c'], thin: 0.5, grass: ['#c2ad78', '#b39d6a', '#cdbb88'], lawn: '#e2cfa2', flower: null, pine: ['#56704a', '#48633f', '#647c50'], hill: ['#8d8462', '#6f7452'] };
  if (month <= 4) return { id: 'spring', leaf: ['#f3cfd2', '#eec0c6', '#f8dfdf', '#e7b3bc'], thin: 0.15, grass: ['#a8b767', '#98ab5b', '#b8c47a'], lawn: '#c9d488', flower: ['#f2c94c', '#f6dd7a', '#f0b93f'], pine: ['#66834c', '#587642', '#769355'], hill: ['#8fa268', '#7a9058'] };
  if (month <= 9) return { id: 'summer', leaf: ['#7fa052', '#6d9148', '#92b060', '#5f8342'], thin: 0, grass: ['#86a94f', '#769a45', '#9aba5f'], lawn: '#a3c970', flower: ['#e0654f', '#ec8a6d', '#f4e6da'], pine: ['#5a7d47', '#4b6e3c', '#6b8d51'], hill: ['#6f8f52', '#5c7d47'] };
  return { id: 'autumn', leaf: ['#d99441', '#c9743a', '#e6b354', '#b5603a'], thin: 0.08, grass: ['#bcae62', '#aa9c56', '#c9bd74'], lawn: '#d3cb8e', flower: ['#d99ab5', '#e6b5c8', '#c98aa8'], pine: ['#5c7848', '#4d6a3e', '#6a8650'], hill: ['#a58a50', '#86804c'] };
}
function cardTex(pine) {
  const key = pine ? '솔잎' : '잎'; if (cache[key]) return cache[key]; const n = 256, c = ctx(n), r = rng(pine ? 5 : 9);
  if (pine) { c.lineCap = 'round'; for (let k = 0; k < 26; k++) { const e = r() * 6.283, f = Math.sqrt(r()) * n * 0.33, x = n / 2 + Math.cos(e) * f, y = n / 2 + Math.sin(e) * f; for (let i = 0; i < 30; i++) { const a = r() * 6.283, l = n * (0.05 + r() * 0.06), v = 140 + r() * 115; c.strokeStyle = grey(v); c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } } }
  else for (let i = 0; i < 230; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * n * 0.44, v = 150 + r() * 105, s = n * (0.026 + r() * 0.018); c.fillStyle = grey(v); c.beginPath(); c.ellipse(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, s, s * 0.56, r() * 6.283, 0, 6.3); c.fill(); }
  const t = new T.CanvasTexture(c.canvas); t.colorSpace = T.SRGBColorSpace; return (cache[key] = t);
}
export class Grove {
  constructor(g, sea, seed = 5) { Object.assign(this, { g, sea, r: rng(seed), leaf: [], needle: [], limbs: [] }); }
  pick(a) { return a[(this.r() * a.length) | 0]; }
  limb(a, b, r0, col = '#6f5848') { const d = b.clone().sub(a); this.limbs.push({ p: a.clone().add(b).multiplyScalar(0.5).toArray(), q: new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), s: [r0, d.length(), r0], c: col }); }
  puff(into, c, rx, ry, n, size, cols, thin = 0) { // 잎 뭉치: 겉면에 잎 그림을 두르고 바깥을 보는 빛을 받는다
    for (let i = 0; i < n; i++) { if (this.r() < thin) continue; const a = this.r() * 6.283, u = this.r() * 1.7 - 0.7, s = Math.sqrt(1 - u * u), k = 0.72 + this.r() * 0.3, d = V(Math.cos(a) * s, u, Math.sin(a) * s); into.push([c.x + d.x * rx * k, c.y + d.y * ry * k, c.z + d.z * rx * k, size * (0.75 + this.r() * 0.5), d.x, d.y + 0.35, d.z, this.pick(cols)]); }
  }
  broad(x, y, z, h, { n = 6, cards = 34, cols = this.sea.leaf, thin = this.sea.thin, spread = 0.3 } = {}) { // 잎 넓은 나무
    const b = V(x, y, z), top = V(x + (this.r() - 0.5) * h * 0.06, y + h * 0.42, z); this.limb(b, top, h * 0.026); this.limb(top, V(x, y + h * 0.8, z), h * 0.014);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + this.r(), e = i === n - 1 ? 0 : h * spread * (0.6 + this.r() * 0.5), c = V(x + Math.cos(a) * e, y + h * (i === n - 1 ? 0.86 : 0.55 + this.r() * 0.22), z + Math.sin(a) * e); this.limb(top, c, h * 0.008); this.puff(this.leaf, c, h * 0.19, h * 0.15, cards, h * 0.13, cols, thin); }
  }
  tall(x, y, z, h, { cards = 90, cols = this.sea.leaf, thin = this.sea.thin * 0.8 } = {}) { // 곧게 선 가로수(메타세쿼이아, 은행나무)
    this.limb(V(x, y, z), V(x, y + h * 0.96, z), h * 0.013, '#705645'); for (let i = 0; i < cards; i++) { if (this.r() < thin) continue; const t = 0.22 + 0.78 * this.r(), a = this.r() * 6.283, e = h * 0.15 * (1.08 - t) * (0.75 + 0.35 * this.r()) + 0.12; this.leaf.push([x + Math.cos(a) * e, y + h * t, z + Math.sin(a) * e, h * 0.075 * (1.25 - t * 0.5), Math.cos(a), 0.45, Math.sin(a), this.pick(cols)]); if (i % 7 === 0) this.limb(V(x, y + h * (t - 0.03), z), V(x + Math.cos(a) * e, y + h * t, z + Math.sin(a) * e), h * 0.003); }
  }
  pine(x, y, z, h, { lean = 0.12, cards = 26, n = 7 } = {}) { // 소나무
    const a0 = this.r() * 6.283, P = [0, 0.3, 0.6, 0.92].map((t) => V(x + Math.cos(a0) * h * lean * Math.sin(t * 2.4), y + h * t, z + Math.sin(a0) * h * lean * Math.sin(t * 2.4))); for (let i = 0; i < 3; i++) this.limb(P[i], P[i + 1], h * (0.024 - i * 0.006), i ? '#9a6248' : '#7a5442');
    for (let i = 0; i < n; i++) { const t = 0.45 + (i / (n - 1)) * 0.5, b = P[2].clone().lerp(P[3], Math.max(0, (t - 0.6) / 0.32)), a = i * 2.4 + this.r(), e = h * (0.36 - 0.3 * (t - 0.45) * 1.3) * (0.7 + this.r() * 0.4), c = V(b.x + Math.cos(a) * e, y + h * t + 0.02 * h, b.z + Math.sin(a) * e); this.limb(b.setY(y + h * (t - 0.05)), c, h * 0.008, '#9a6248'); this.puff(this.needle, c, h * 0.17, h * 0.055, cards, h * 0.13, this.sea.pine); }
  }
  bush(x, y, z, r, cols = this.sea.pine, n = 26) { this.puff(this.leaf, V(x, y + r * 0.45, z), r, r * 0.75, n, r * 0.75, cols); }
  cards(list, tex) {
    if (!list.length) return; const m = new T.MeshStandardMaterial({ map: tex, alphaTest: 0.4, roughness: 1, side: T.DoubleSide }); m.onBeforeCompile = (s) => { s.vertexShader = CARD_V(s.vertexShader).replace('CLOSE', '(big > .45 ? smoothstep(3.6, 6.2, -mvPosition.z) : 1.)'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; // 물에 비친 쪽에서도 같은 면이 보이게 m.customProgramCacheKey = () => 'card';
    const geo = new T.PlaneGeometry(1.9, 1.9), o = new T.InstancedMesh(geo, m, list.length), x = new T.Matrix4(), c = new T.Color(), N = new Float32Array(list.length * 3), A = new Float32Array(list.length);
    list.forEach((e, i) => { o.setMatrixAt(i, x.makeScale(e[3], e[3], e[3]).setPosition(e[0], e[1], e[2])); N.set(V(e[4], e[5], e[6]).normalize().toArray(), i * 3); A[i] = this.r() * 6.283; o.setColorAt(i, c.set(e[7])); });
    geo.setAttribute('iN', new T.InstancedBufferAttribute(N, 3)); geo.setAttribute('iR', new T.InstancedBufferAttribute(A, 1)); o.castShadow = true; o.customDepthMaterial = SHADE_CARD; o.computeBoundingSphere(); this.g.add(o);
  }
  done() { this.cards(this.leaf, cardTex(false)); this.cards(this.needle, cardTex(true)); many(this.g, new T.CylinderGeometry(0.75, 1, 1, 8), '#ffffff', this.limbs); }
}
export function blades(g, sea, ok, { n = 9000, r = 15, y = () => 0, h = 0.09, cols = sea.grass, seed = 3, cz = 0 } = {}) { // 발밑의 풀
  const a = rng(seed), geo = new T.BufferGeometry(), p = [], nr = [], L = []; for (let i = 0; i < 5; i++) { const t = i * 1.26, x = Math.cos(t) * 0.35, z = Math.sin(t) * 0.35; p.push(x - 0.09, 0, z, x + 0.09, 0, z, x * 1.7, 1 - i * 0.12, z * 1.7); nr.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nr, 3));
  for (let i = 0; i < n; i++) { const d = r * Math.sqrt(a()), t = a() * 6.283, x = Math.cos(t) * d, z = cz + Math.sin(t) * d; if (!ok(x, z)) continue; const s = h * (0.6 + a() * 0.9); L.push({ p: [x, y(x, z) - 0.005, z], r: a() * 6, s: [s * 1.1, s, s * 1.1], c: cols[(a() * cols.length) | 0] }); }
  many(g, geo, mat('#ffffff', { side: T.DoubleSide, roughness: 1 }), L, false);
}
export function flowers(g, sea, ok, { n = 2600, x = [-20, 20], z = [-20, -8], y = 0, h = 0.7, seed = 12 } = {}) { // 꽃밭. 겨울에는 마른 억새 빛
  const a = rng(seed), S = [], F = [], cols = sea.flower || ['#d8c193', '#c9ae7d', '#e3d1a8']; for (let i = 0; i < n; i++) { const px = mix(...x, a()), pz = mix(...z, a()); if (!ok(px, pz)) continue; const s = h * (0.7 + a() * 0.6); S.push({ p: [px, y + s / 2, pz], s: [1, s, 1], r: [(a() - 0.5) * 0.3, 0, (a() - 0.5) * 0.3], c: sea.grass[i % 3] }); F.push({ p: [px, y + s, pz], s: 0.055 + a() * 0.05, c: cols[(a() * cols.length) | 0] }); }
  const up = (geo) => { const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return geo; }; many(g, up(new T.CylinderGeometry(0.008, 0.012, 1, 3, 1, true)), '#ffffff', S, false); many(g, up(new T.IcosahedronGeometry(1, 0)), '#ffffff', F, false); // 위에서 받는 빛으로 칠해 어느 쪽에서 봐도 꽃 빛이 산다
}

// ── 먼 풍경
export function plain(g, m, y = -0.12, z = -120) { return ground(g, 5200, 2600, m, { z: z - 1300 }).position.y = y; } // 무대 뒤에서 산까지 이어지는 땅
export function land(g, m, y = -0.1, z = null) { return ground(g, 13000, z === null ? 13000 : 6500, m, { z: z === null ? 0 : z + 3250 }).position.y = y; } // 지평선까지 이어지는 땅. z를 주면 그 뒤쪽만
export function ridge(g, { r, peaks, cols, base = 0, rough = 0.12, seed = 3, deep = 0.35 }) { // 한 바퀴 둘러선 산줄기. peaks: [각도, 높이 m, 너비(도)]. 0도가 배경 쪽, 180도가 찍는 사람 뒤
  const n = 432, m = 9, P = [], C = [], I = [], up = [], c = new T.Color(), a = new T.Color(cols[0]), b = new T.Color(cols[1]), W = (x) => Math.sin(x * 1.3 + seed) * 0.5 + Math.sin(x * 3.1 + seed * 2) * 0.28 + Math.sin(x * 7.7 + seed) * 0.14 + Math.sin(x * 17 + seed) * 0.08;
  const loop = (f, t) => { const k = Math.max(0, (t - 140) / 40); return k ? mix(f(t), f(t - 360), k * k * (3 - 2 * k)) : f(t); }, gap = (d) => ((d + 540) % 360) - 180; // 180도에서 이음매가 보이지 않게 잇는다
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = (i / n) * 360 - 180, H = Math.max(...peaks.map(([at, h, w]) => h * Math.exp(-((gap(t - at) / w) ** 2)))), k = j / m, hh = H * (1 + rough * loop((x) => W(x * 0.35), t)), rr = r * (1 + deep * k), wob = loop((x) => Math.sin(x * 0.9 + k * 5 + seed), t) * r * 0.02 * (1 - k); up[i] = H; P.push(Math.sin(t * R) * (rr + wob), base + hh * (1 - (1 - k) ** 1.5) * (1 + 0.05 * loop((x) => W(x * 1.7 + j * 2), t)), -Math.cos(t * R) * (rr + wob)); c.copy(a).lerp(b, 0.5 + 0.5 * loop((x) => W(x * 1.1 + j * 1.7), t)); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (Math.max(up[i], up[i + 1]) < 2) continue; const o = j * (n + 1) + i; I.push(o, o + 1, o + n + 2, o, o + n + 2, o + n + 1); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals(); const o = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide })); g.add(o); return o;
}
export function city(g, { r = [500, 1500], from = -40, to = 40, n = 120, seed = 4, y = () => 0, tall = 0.35, cols = ['#ffffff', '#f1e6d8', '#e2e4e6', '#e9d9c8', '#d6dade'], scale = 1 }) { // 멀리 보이는 건물들
  const a = rng(seed), m = mat('flats'), kinds = [[34, 42, 12], [19, 62, 18], [24, 15, 17], [40, 24, 16]], L = kinds.map(() => []);
  for (let i = 0; i < n; i++) { const t = mix(from, to, a()) * R, d = mix(r[0], r[1], Math.sqrt(a())), x = Math.sin(t) * d, z = -Math.cos(t) * d, k = a() < tall ? (a() < 0.5 ? 0 : 1) : a() < 0.6 ? 2 : 3; L[k].push({ p: [x, y(x, z) - 2, z], r: (Math.round(a() * 4) * 90 + (a() - 0.5) * 30) * R, s: scale * (0.7 + a() * 0.6), c: cols[(a() * cols.length) | 0] }); }
  kinds.forEach((k, i) => many(g, metricBox(...k, m), m, L[i], false));
}
export function mirror(g, parts, level = 0) { // 물에 비친 모습: 뒤집은 복제본
  const o = new T.Group(); for (const p of parts) o.add(p.clone()); o.scale.y = -1; o.position.y = level * 2; o.traverse((q) => { q.castShadow = false; }); g.add(o); return o;
}
