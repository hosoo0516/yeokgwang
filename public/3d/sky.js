// 하늘과 물. 해 높이에 따라 색이 이어진다.
import * as T from 'three';
const STOPS = [ // 해 높이, 하늘 위, 지평선, 햇빛, 해 둘레
  [-1, '#4a6796', '#f0ab95', '#ff8a4a', '#ff9a62'], [3, '#6a93c4', '#ffcaa4', '#ffa05a', '#ffb46e'], [9, '#5f9fd6', '#ffe2c4', '#ffc48a', '#ffd49a'],
  [20, '#4a98dc', '#e3f0f3', '#ffe6c4', '#ffeccb'], [70, '#3f94dc', '#d9edf6', '#fff4e2', '#fff3dc'],
].map(([a, ...c]) => [a, ...c.map((x) => new T.Color(x))]);
export function tones(alt) {
  let i = 0; while (i < STOPS.length - 2 && alt > STOPS[i + 1][0]) i++;
  const p = STOPS[i], q = STOPS[i + 1], k = Math.max(0, Math.min(1, (alt - p[0]) / (q[0] - p[0]))), m = (n) => p[n].clone().lerp(q[n], k);
  return { zenith: m(1), horizon: m(2), light: m(3), glow: m(4) };
}
const U = { zenith: { value: new T.Color() }, horizon: { value: new T.Color() }, glow: { value: new T.Color() }, sun: { value: new T.Vector3(0, 1, 0) }, seen: { value: 1 } };
export const sky = new T.Mesh(new T.SphereGeometry(7800, 48, 32), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: U,
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vD; uniform vec3 zenith, horizon, glow, sun; uniform float seen;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * ns(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, sun), 0.);
 vec3 c = mix(horizon, zenith, 1. - exp(-h * 3.4));
 vec2 p = d.xz / (h + .16) * vec2(.8, 1.9); float w = smoothstep(.5, .86, fb(p + fb(p * .7))) * smoothstep(.03, .22, h);
 c = mix(c, mix(vec3(1.), glow, .35), w * .5);
 c = mix(c, glow, seen * min(1., pow(s, 5.) * .32 + pow(s, 40.) * .38 + smoothstep(.99965, .9999, s)));
 gl_FragColor = vec4(c, 1.);
 #include <colorspace_fragment>
 }`,
})); sky.renderOrder = -1; sky.frustumCulled = false;
export function setSky(t, sun, seen) { U.zenith.value.copy(t.zenith); U.horizon.value.copy(t.horizon); U.glow.value.copy(t.glow); U.sun.value.copy(sun); U.seen.value = seen; }

const NOISE = `varying vec3 vW;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
function weave(m, body, extra = '') {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSky = U.horizon; s.uniforms.uTop = U.zenith; s.uniforms.uSun = U.sun; s.uniforms.uGlow = U.glow; s.uniforms.uSeen = U.seen;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uSky, uTop, uSun, uGlow; uniform float uSeen;\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`).replace('#include <tonemapping_fragment>', `${extra}\n#include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => body + extra; return m;
}
// 땅: 모래와 흙의 고운 결. 멀수록 옅어진다
export const earthy = (m) => weave(m, 'float gd = length(vViewPosition); float gn = (ns(vW.xz * 46.) - .5) * .2 * exp(-gd / 9.) + (ns(vW.xz * 5.) - .5) * .16 * exp(-gd / 40.) + (ns(vW.xz * .45 + 3.) - .5) * .16 * exp(-gd / 400.) + (ns(vW.xz * .02) - .5) * .12; diffuseColor.rgb *= 1. + gn;');
// 물: 잔물결마다 하늘을 비추고, 해 쪽으로 윤슬이 인다
export const water = (o = {}) => weave(new T.MeshStandardMaterial({ color: '#3a7f96', roughness: 0.9, ...o }), '', `{
 vec3 eye = normalize(vW - cameraPosition); float wd = length(vW - cameraPosition), up = abs(eye.y); vec2 q = vW.xz;
 vec2 r = normalize(eye.xz), a = vec2(dot(q, vec2(-r.y, r.x)), dot(q, r));
 float w1 = ns(q * vec2(.55, .8) + ns(q * .3) * 2.), w2 = ns(q * .12 + 9.), fine = mix(w1, .5, smoothstep(60., 500., wd)), wave = fine * .6 + w2 * .4;
 float mirror = clamp(pow(1. - up, 3.) * (.55 + .75 * (wave - .3)), 0., .94);
 vec3 sk = mix(uSky, uTop, .22 + .4 * wave);
 gl_FragColor.rgb = mix(gl_FragColor.rgb * (.86 + .3 * wave), sk * .8, mirror);
 float to = max(dot(r, normalize(uSun.xz + 1e-4)), 0.), spark = smoothstep(.62, .9, ns(q * vec2(1.7, 1.7) / (1. + wd / 90.)) * .6 + w2 * .45);
 gl_FragColor.rgb += uGlow * uSeen * (pow(to, 26.) * .5 * spark + pow(to, 7.) * .1) * smoothstep(.9, .1, uSun.y);
}`);
