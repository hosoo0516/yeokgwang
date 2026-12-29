// 모델과 찍는 사람. 단위 m, 얼굴은 +z를 본다.
import * as T from 'three';
const mat = (c, rough = 0.85) => new T.MeshStandardMaterial({ color: c, roughness: rough });
const V = (x, y, z) => new T.Vector3(x, y, z);
function add(g, geo, m, pos, scale) {
  const o = new T.Mesh(geo, m); o.position.copy(pos); if (scale) o.scale.copy(scale);
  o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function limb(g, a, b, r, m) {
  const d = b.clone().sub(a), o = add(g, new T.CapsuleGeometry(r, d.length(), 6, 14), m, a.clone().add(b).multiplyScalar(0.5));
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o;
}
const lathe = (pts) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 32);

function head(g, y, skin, hair, long) {
  const s = mat(skin, 0.7), h = mat(hair, 0.6), dark = mat('#241c1a', 0.4);
  limb(g, V(0, y - 0.2, -0.01), V(0, y - 0.09, 0), 0.046, s);
  const ball = new T.SphereGeometry(1, 40, 32);
  add(g, ball, s, V(0, y, 0), V(0.092, 0.122, 0.1));
  add(g, ball, s, V(0, y - 0.05, 0.022), V(0.066, 0.074, 0.07));
  add(g, ball, h, V(0, y + 0.026, -0.026), V(0.108, 0.122, 0.112));
  if (long) {
    add(g, ball, h, V(0, y - 0.1, -0.062), V(0.112, 0.2, 0.066));
    for (const k of [-1, 1]) limb(g, V(k * 0.094, y + 0.02, -0.005), V(k * 0.1, y - 0.2, 0.012), 0.024, h);
  }
  for (const k of [-1, 1]) {
    add(g, ball, dark, V(k * 0.036, y + 0.004, 0.0925), V(0.0105, 0.0125, 0.006));
    const brow = add(g, new T.CapsuleGeometry(0.0032, 0.024, 3, 8), h, V(k * 0.037, y + 0.034, 0.093)); brow.rotation.z = Math.PI / 2 - k * 0.12;
  }
  add(g, ball, s, V(0, y - 0.022, 0.1), V(0.011, 0.02, 0.014));
  const lip = add(g, new T.TorusGeometry(0.024, 0.0042, 8, 20, Math.PI * 0.8), mat('#a8433b', 0.5), V(0, y - 0.045, 0.0855)); lip.rotation.z = Math.PI * 1.1;
}

export function model() {
  const g = new T.Group(), skin = '#efc3a0', s = mat(skin, 0.7), red = mat('#dc4d2c'), shoe = mat('#f4f1ea');
  for (const k of [-1, 1]) {
    limb(g, V(k * 0.075, 0.1, 0), V(k * 0.08, 0.6, 0), 0.047, s);
    add(g, new T.SphereGeometry(1, 20, 14), shoe, V(k * 0.076, 0.04, 0.035), V(0.05, 0.045, 0.12));
    limb(g, V(k * 0.175, 1.31, 0), V(k * 0.225, 1.06, 0.01), 0.041, red);
    limb(g, V(k * 0.225, 1.06, 0.01), V(k * 0.215, 0.84, 0.06), 0.032, s);
    add(g, new T.SphereGeometry(1, 16, 12), s, V(k * 0.213, 0.785, 0.075), V(0.032, 0.05, 0.03));
  }
  const dress = add(g, lathe([[0.235, 0.5], [0.2, 0.72], [0.15, 0.92], [0.125, 1.03], [0.15, 1.18], [0.165, 1.28], [0.14, 1.345], [0.07, 1.385], [0, 1.39]]), red, V(0, 0, 0), V(1.12, 1, 0.78));
  dress.material.side = T.DoubleSide;
  head(g, 1.53, skin, '#2c211e', true);
  return g;
}

// 한복을 입은 모델
export function hanbok() {
  const g = new T.Group(), skin = '#efc3a0', s = mat(skin, 0.7), top = mat('#f6efe0'), cuff = mat('#d8482f'), skirt = mat('#d8482f'); skirt.side = T.DoubleSide;
  add(g, lathe([[0.47, 0.03], [0.46, 0.2], [0.41, 0.5], [0.33, 0.8], [0.22, 1.05], [0.14, 1.2], [0.12, 1.26]]), skirt, V(0, 0, 0), V(1, 1, 0.86));
  add(g, lathe([[0.15, 1.13], [0.165, 1.2], [0.165, 1.28], [0.14, 1.345], [0.07, 1.39], [0, 1.395]]), top, V(0, 0, 0), V(1.12, 1, 0.8));
  for (const k of [-1, 1]) {
    limb(g, V(k * 0.17, 1.3, 0), V(k * 0.25, 1.06, 0.02), 0.052, top); limb(g, V(k * 0.25, 1.06, 0.02), V(k * 0.13, 0.98, 0.19), 0.05, top);
    add(g, new T.SphereGeometry(1, 16, 12), cuff, V(k * 0.108, 0.968, 0.215), V(0.05, 0.052, 0.045)); add(g, new T.SphereGeometry(1, 16, 12), s, V(k * 0.05, 0.955, 0.25), V(0.04, 0.034, 0.032));
  }
  limb(g, V(0.015, 1.2, 0.137), V(0.03, 0.86, 0.225), 0.011, cuff); limb(g, V(-0.01, 1.2, 0.137), V(-0.035, 0.92, 0.215), 0.011, cuff);
  head(g, 1.53, skin, '#2c211e', false); add(g, new T.SphereGeometry(1, 20, 16), mat('#2c211e', 0.6), V(0, 1.47, -0.115), V(0.05, 0.05, 0.05));
  return g;
}

export function photographer() {
  const g = new T.Group(), skin = '#dfae88', s = mat(skin, 0.7), top = mat('#2f6f78'), pants = mat('#2b3338'), shoe = mat('#e9e6df');
  for (const k of [-1, 1]) {
    limb(g, V(k * 0.09, 0.12, 0), V(k * 0.085, 0.82, 0), 0.068, pants);
    add(g, new T.SphereGeometry(1, 20, 14), shoe, V(k * 0.09, 0.045, 0.04), V(0.056, 0.05, 0.135));
    limb(g, V(k * 0.2, 1.4, 0), V(k * 0.23, 1.2, 0.17), 0.05, top);
    limb(g, V(k * 0.23, 1.2, 0.17), V(k * 0.07, 1.46, 0.36), 0.036, s);
    add(g, new T.SphereGeometry(1, 16, 12), s, V(k * 0.055, 1.49, 0.385), V(0.032, 0.045, 0.032));
  }
  add(g, lathe([[0, 0.78], [0.15, 0.8], [0.165, 0.95], [0.16, 1.1], [0.185, 1.3], [0.18, 1.4], [0.11, 1.475], [0, 1.49]]), top, V(0, 0, 0), V(1.12, 1, 0.72));
  head(g, 1.64, skin, '#1d1a1a', false);
  add(g, new T.BoxGeometry(0.076, 0.155, 0.009), mat('#15191b', 0.3), V(0, 1.53, 0.4));
  return g;
}
