// 모델과 찍는 사람. 단위 m, 얼굴은 +z를 본다.
import * as T from 'three';
const mat = (c, rough = 0.88) => new T.MeshStandardMaterial({ color: c, roughness: rough });
const V = (x, y, z) => new T.Vector3(x, y, z);
const BALL = new T.SphereGeometry(1, 40, 32);
function add(g, geo, m, pos, scale) {
  const o = new T.Mesh(geo, m); o.position.copy(pos); if (scale) o.scale.copy(scale);
  o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function limb(g, a, b, r, m, r2 = r) { // 두 점을 잇는 둥근 막대. r2로 끝을 가늘게
  const d = b.clone().sub(a), o = add(g, new T.CylinderGeometry(r2, r, d.length(), 18), m, a.clone().add(b).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); add(g, BALL, m, a, V(r, r, r)); add(g, BALL, m, b, V(r2, r2, r2)); return o;
}
// 점들을 부드럽게 이어 돌린 몸통과 치마. wave: 주름 깊이
function lathe(pts, wave = 0, n = 14) {
  const c = new T.SplineCurve(pts.map(([r, y]) => new T.Vector2(r, y))).getPoints(48).map((p) => new T.Vector2(Math.max(0, p.x), p.y)), g = new T.LatheGeometry(c, 96);
  if (wave) { const p = g.attributes.position, y0 = c[0].y, y1 = c.at(-1).y; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = Math.max(0, 1 - (p.getY(i) - y0) / (y1 - y0)), f = 1 + wave * k * Math.sin(Math.atan2(z, x) * n); p.setXYZ(i, x * f, p.getY(i), z * f); } g.computeVertexNormals(); }
  return g;
}

function head(g, y, skin, hair, style) {
  const H = new T.Group(); H.position.set(0, y, 0); g.add(H);
  const s = mat(skin, 0.62), h = mat(hair, 0.72), ink = mat('#3a2a25', 0.35), lipM = mat('#c9786c', 0.45);
  limb(g, V(0, y - 0.21, -0.018), V(0, y - 0.08, -0.004), 0.043, s, 0.04);
  add(H, BALL, s, V(0, 0.004, 0), V(0.088, 0.116, 0.098)); add(H, BALL, s, V(0, -0.052, 0.022), V(0.06, 0.066, 0.066));
  for (const k of [-1, 1]) {
    add(H, BALL, s, V(k * 0.089, -0.006, -0.002), V(0.012, 0.026, 0.018));
    const eye = add(H, BALL, ink, V(k * 0.034, -0.002, 0.0925), V(0.0115, 0.0068, 0.004)); eye.rotation.z = k * 0.1;
    const brow = add(H, new T.CapsuleGeometry(0.0022, 0.02, 3, 8), h, V(k * 0.036, 0.027, 0.0945)); brow.rotation.z = Math.PI / 2 - k * 0.08;
  }
  add(H, BALL, s, V(0, -0.024, 0.098), V(0.0085, 0.019, 0.012));
  add(H, BALL, lipM, V(0, -0.0575, 0.0862), V(0.0165, 0.0058, 0.005)); add(H, BALL, lipM, V(0, -0.0635, 0.0855), V(0.012, 0.005, 0.005));
  // 머리카락: 이마를 드러낸 가르마 두 쪽
  add(H, BALL, h, V(0, 0.03, -0.028), V(0.104, 0.112, 0.106));
  for (const k of [-1, 1]) { const f = add(H, BALL, h, style === 'short' ? V(k * 0.044, 0.085, 0.036) : V(k * 0.052, 0.082, 0.05), style === 'short' ? V(0.06, 0.03, 0.052) : V(0.058, 0.032, 0.05)); f.rotation.z = -k * 0.62; }
  if (style === 'long') {
    add(H, BALL, h, V(0, -0.1, -0.06), V(0.102, 0.19, 0.058)); add(H, BALL, h, V(0, -0.21, -0.075), V(0.092, 0.13, 0.045));
    for (const k of [-1, 1]) limb(H, V(k * 0.094, 0.035, 0.012), V(k * 0.1, -0.19, 0.012), 0.021, h, 0.012);
  }
  if (style === 'bun') { add(H, BALL, h, V(0, -0.045, -0.085), V(0.06, 0.05, 0.046)); limb(H, V(-0.09, -0.05, -0.1), V(0.09, -0.04, -0.1), 0.005, mat('#c9a25e', 0.35)); }
  if (style === 'short') add(H, BALL, h, V(0, -0.012, -0.05), V(0.092, 0.092, 0.07));
  return H;
}

export function model() { // 아이보리 니트와 긴 치마, 머리를 넘기는 손
  const g = new T.Group(), skin = '#eec4a4', s = mat(skin, 0.62), knit = mat('#f3e8d6', 0.96), skirt = mat('#b9877c', 0.95), shoe = mat('#e9dcc8'); skirt.side = T.DoubleSide;
  for (const k of [-1, 1]) { limb(g, V(k * 0.07, 0.08, 0), V(k * 0.072, 0.4, 0), 0.032, s, 0.044); add(g, BALL, shoe, V(k * 0.072, 0.035, 0.035), V(0.043, 0.036, 0.11)); }
  add(g, lathe([[0.3, 0.24], [0.265, 0.42], [0.21, 0.68], [0.16, 0.9], [0.128, 1.02], [0.118, 1.06]], 0.055), skirt, V(0, 0, 0), V(1.08, 1, 0.84));
  add(g, lathe([[0.128, 1.0], [0.15, 1.035], [0.142, 1.1], [0.152, 1.2], [0.158, 1.29], [0.128, 1.355], [0.064, 1.392], [0.052, 1.41]]), knit, V(0, 0, 0), V(1.13, 1, 0.78));
  limb(g, V(-0.158, 1.315, 0), V(-0.212, 1.07, -0.008), 0.05, knit, 0.044); limb(g, V(-0.212, 1.07, -0.008), V(-0.185, 0.86, 0.07), 0.044, knit, 0.036); add(g, BALL, s, V(-0.18, 0.812, 0.082), V(0.026, 0.045, 0.024));
  limb(g, V(0.158, 1.315, 0), V(0.262, 1.13, 0.085), 0.05, knit, 0.045); limb(g, V(0.262, 1.13, 0.085), V(0.158, 1.39, 0.075), 0.045, knit, 0.033); const hand = add(g, BALL, s, V(0.128, 1.448, 0.062), V(0.022, 0.044, 0.024)); hand.rotation.z = 0.45;
  head(g, 1.53, skin, '#3b2922', 'long').rotation.set(0.02, 0, -0.07);
  return g;
}
export function hanbok() { // 살구빛 한복
  const g = new T.Group(), skin = '#eec4a4', s = mat(skin, 0.62), top = mat('#f7efe2', 0.8), trim = mat('#b9655c', 0.7), skirt = mat('#e3b3a8', 0.8); skirt.side = T.DoubleSide;
  add(g, lathe([[0.46, 0.03], [0.45, 0.2], [0.4, 0.5], [0.315, 0.8], [0.21, 1.04], [0.145, 1.18], [0.12, 1.25]], 0.035, 22), skirt, V(0, 0, 0), V(1, 1, 0.88));
  add(g, lathe([[0.152, 1.135], [0.162, 1.2], [0.16, 1.28], [0.13, 1.35], [0.066, 1.395], [0.054, 1.41]]), top, V(0, 0, 0), V(1.12, 1, 0.8));
  for (const k of [-1, 1]) {
    limb(g, V(k * 0.158, 1.31, 0), V(k * 0.245, 1.07, 0.03), 0.052, top, 0.066); limb(g, V(k * 0.245, 1.07, 0.03), V(k * 0.12, 0.985, 0.19), 0.066, top, 0.046);
    add(g, BALL, trim, V(k * 0.112, 0.98, 0.2), V(0.044, 0.047, 0.036)); add(g, BALL, s, V(k * 0.045, 0.962, 0.236), V(0.04, 0.03, 0.028));
  }
  limb(g, V(0.012, 1.215, 0.13), V(0.03, 0.8, 0.27), 0.009, trim, 0.013); limb(g, V(-0.012, 1.215, 0.13), V(-0.03, 0.9, 0.235), 0.009, trim, 0.013);
  head(g, 1.53, skin, '#2a201d', 'bun').rotation.set(0.04, 0, -0.05);
  return g;
}
export function photographer() {
  const g = new T.Group(), skin = '#dcae8b', s = mat(skin, 0.62), top = mat('#8394a3', 0.96), pants = mat('#d8cab2', 0.95), shoe = mat('#f1ece2');
  for (const k of [-1, 1]) {
    limb(g, V(k * 0.092, 0.1, k * 0.03), V(k * 0.082, 0.84, 0), 0.064, pants, 0.082); add(g, BALL, shoe, V(k * 0.092, 0.042, 0.035 + k * 0.03), V(0.05, 0.043, 0.128));
    limb(g, V(k * 0.165, 1.395, 0.005), V(k * 0.235, 1.2, 0.16), 0.062, top, 0.05); limb(g, V(k * 0.24, 1.2, 0.16), V(k * 0.085, 1.44, 0.335), 0.05, top, 0.037);
    add(g, BALL, s, V(k * 0.052, 1.49, 0.38), V(0.028, 0.04, 0.028));
  }
  add(g, lathe([[0.158, 0.77], [0.172, 0.83], [0.166, 0.98], [0.172, 1.15], [0.186, 1.32], [0.168, 1.42], [0.084, 1.485], [0.058, 1.505]]), top, V(0, 0, 0), V(1.12, 1, 0.74));
  head(g, 1.64, skin, '#241d1b', 'short');
  add(g, new T.BoxGeometry(0.074, 0.152, 0.009), mat('#22272a', 0.3), V(0, 1.53, 0.4));
  return g;
}
