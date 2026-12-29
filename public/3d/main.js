import { sunPosition } from '../sun.js';
import { faceLight, dayLight, kst, clock, summarize } from '../light.js';
import { shaded } from '../shade.js';
const $ = (id) => document.getElementById(id), R = Math.PI / 180;
const fail = (t) => { $('load').hidden = false; $('load').textContent = t; };
let T, OrbitControls, people, world3, atlas, air, list;
try {
  [T, { OrbitControls }, people, world3, atlas, air, list] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('./people.js'), import('./world.js'), import('./atlas.js'), import('./sky.js'),
    fetch('spots.json').then((r) => { if (!r.ok) throw 0; return r.json(); })]);
} catch { fail('3D 자료를 불러오지 못했어요. 인터넷 연결을 확인하고 새로 고쳐 주세요.'); throw new Error('3D load'); }

const canvas = $('view'), stage = $('stage'), photo = $('photo'), photo2d = photo.getContext('2d');
let gl;
try { gl = new T.WebGLRenderer({ canvas, antialias: true }); }
catch { fail('이 기기에서는 3D를 그릴 수 없어요.'); throw new Error('no webgl'); }
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.22; gl.autoClear = false;

const dir = (az, alt = 0) => new T.Vector3(Math.sin(az * R) * Math.cos(alt * R), Math.sin(alt * R), -Math.cos(az * R) * Math.cos(alt * R));
let spot = null, CAM = 0, toCam = dir(180), place = null, seq = 0;
const world = new T.Scene(); world.fog = new T.Fog('#dfe8e8', 260, 5200); world.add(air.sky);

// ── 두 사람과 햇빛
const pair = new T.Group(); world.add(pair);
const GAP = 2.1, plain = people.model(), dressed = people.hanbok(), shooter = people.photographer(); pair.add(plain, dressed, shooter);
const guide = new T.Group(); pair.add(guide);
const HEART = new T.Vector3(0, 1.45, 0), ARC = 2.35;
// 해는 번지는 빛 하나, 햇살은 얼굴까지 닿는 옅은 빛줄기 하나로만 보여 준다
const sunBall = new T.Sprite(new T.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, toneMapped: false, fog: false })); sunBall.scale.setScalar(1.15); guide.add(sunBall);
const fade = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#888'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); })();
const beams = [0.05, 0.11, 0.19].map((w) => { const m = new T.Mesh(new T.CylinderGeometry(0.03, w * 1.7, 1, 32, 1, true), new T.MeshBasicMaterial({ color: '#ffe3b0', alphaMap: fade, transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false, fog: false, side: T.DoubleSide })); guide.add(m); return m; });
let path = null;
function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fffdf6'); g.addColorStop(0.17, '#fff6df'); g.addColorStop(0.23, 'rgba(255,226,170,.62)'); g.addColorStop(0.5, 'rgba(255,214,150,.18)'); g.addColorStop(1, 'rgba(255,214,150,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02; sun.shadow.radius = 3.5; world.add(sun, sun.target);
const amb = new T.HemisphereLight('#cfe6f5', '#b9a98a', 1); world.add(amb);

// ── 카메라
const cam = new T.PerspectiveCamera(34, 1, 0.3, 9000), shot = new T.PerspectiveCamera(34, 0.75, 0.3, 9000);
const ctl = new OrbitControls(cam, canvas); ctl.enablePan = false; ctl.maxPolarAngle = Math.PI * 0.495; ctl.addEventListener('change', () => { dirty = true; });
let mode = 'near', dirty = true, tween = null;
function pose(m) { // 세로 화면에서는 두 사람을 위쪽에 두고 아래를 글자리로 비운다
  const tall = cam.aspect < 0.9;
  if (m === 'near' && spot.tilt) { const t = toCam.clone().multiplyScalar(GAP * 0.42).setY(tall ? 0.72 : 1.22); return { t, p: t.clone().addScaledVector(dir(CAM + 180 + spot.side), tall ? 5.4 : 4.7).setY(0.75), s: 1, f: 60 }; } // 높은 탑은 낮은 자리에서 넓게 올려다본다
  if (m === 'near') { const D = tall ? 8.2 : 6.3, t = toCam.clone().multiplyScalar(GAP * 0.42).setY((tall ? 0.6 : 0.86)); return { t, p: t.clone().addScaledVector(dir(CAM + 180 + spot.side), D).setY(1.62), s: 1, f: 34 }; }
  const t = dir(CAM).multiplyScalar(spot.ahead).setY(tall ? -40 : 0), up = Math.max(0, spot.rise || 0); return { t, p: dir(CAM + 180 + 14).multiplyScalar(tall ? 620 : 470).setY((tall ? 330 : 235) + up), s: 22, f: 42 };
}
function look(m, now) {
  mode = m; $('near').setAttribute('aria-pressed', m === 'near'); $('far').setAttribute('aria-pressed', m === 'far');
  const e = pose(m); ctl.maxPolarAngle = Math.PI * (m === 'near' && spot.tilt ? 0.6 : 0.495); ctl.minDistance = m === 'near' ? 3.2 : 150; ctl.maxDistance = m === 'near' ? (spot.tilt ? 6.5 : 16) : 1100;
  if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.copy(e.p); ctl.target.copy(e.t); pair.scale.setScalar(e.s); cam.fov = e.f; cam.updateProjectionMatrix(); ctl.update(); shadowBox(); dirty = true; return; }
  tween = { k: 0, p0: cam.position.clone(), t0: ctl.target.clone(), s0: pair.scale.x, f0: cam.fov, ...e }; ctl.enabled = false;
}
function shadowBox() {
  const r = mode === 'near' && !tween ? 7 : 380, c = sun.shadow.camera;
  c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2400; c.updateProjectionMatrix();
  sun.shadow.normalBias = r > 100 ? 0.6 : 0.012; sun.shadow.bias = r > 100 ? -0.0004 : -0.00012;
}

// ── 시각
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), qs = new URLSearchParams(location.search);
if (qs.has('og')) document.documentElement.classList.add('og'); // 공유 그림을 찍을 때 조작 단추를 숨긴다
const okDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d));
const st = { ymd: okDate(qs.get('d')) ? qs.get('d') : today, min: null, play: null };
let rows, sum;
const SAY = { good: '얼굴이 밝아요', edge: '얼굴 반쪽이 어두워요', back: '역광이라 얼굴이 어두워요', top: '눈 밑에 그늘이 져요', shade: '그늘에 들어가요', low: '해가 낮아 빛이 약해요', night: '해가 없는 시간이에요' };
const TRACK = { good: '#ffdc9c', edge: 'rgba(255,255,255,.5)' };
// 한 명소의 빛: 얼굴 방향, 하늘선(건물과 산), 너무 낮은 해를 함께 본다
function lightOf(s, ymd, min) {
  const p = sunPosition(kst(ymd, min), ...s.stand), l = faceLight(p, s.cam), dark = shaded(s.sky, p.az, p.alt);
  const kind = l.kind === 'night' || l.kind === 'back' ? l.kind : dark ? 'shade' : l.kind === 'good' && p.alt < 3 ? 'low' : l.kind;
  return { ...l, kind, dark, az: p.az };
}
const dayOf = (s, ymd) => dayLight(ymd, ...s.stand, s.cam).map((r) => { const { kind } = lightOf(s, ymd, r.min); return { ...r, kind, score: r.score - (kind === 'shade' ? 2 : 0) }; });
const lightAt = (min) => lightOf(spot, st.ymd, min);

function loadDay() {
  rows = dayOf(spot, st.ymd);
  sum = summarize(rows);
  const a = rows[0].min, b = rows.at(-1).min, t = $('time'); t.min = a; t.max = b;
  st.min = Math.max(a, Math.min(b, st.min ?? (Number(qs.get('t')) || sum.best.min))); t.value = st.min;
  t.style.setProperty('--day', `linear-gradient(90deg,${rows.map((r, i) => { const c = TRACK[r.kind] || 'rgba(255,255,255,.22)'; return `${c} ${(i / rows.length) * 100}% ${((i + 1) / rows.length) * 100}%`; }).join(',')})`);
  $('rise').textContent = `해 뜸 ${clock(a)}`; $('set').textContent = `해 짐 ${clock(b)}`;
  if (path) { guide.remove(path); path.geometry.dispose(); }
  path = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rows.filter((_, i) => i % 3 === 0 || i === rows.length - 1).map((r) => dir(r.az, r.alt).multiplyScalar(ARC).add(HEART))), 90, 0.0042, 6), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.5, toneMapped: false, fog: false }));
  guide.add(path); draw();
}
function draw() {
  const l = lightAt(st.min), d = dir(l.az, Math.max(l.alt, 0.3)), up = Math.max(0, Math.min(1, l.alt / 12)), tone = air.tones(l.alt);
  sun.position.copy(d).multiplyScalar(1100); sun.color.copy(tone.light); sun.intensity = l.alt <= 0 ? 0 : 2.6 + 0.9 * up - Math.max(0, l.alt - 14) * 0.014;
  amb.intensity = 1.75 + 0.1 * up; amb.color.copy(tone.zenith).lerp(tone.horizon, 0.55); amb.groundColor.copy(tone.horizon).multiplyScalar(0.8);
  world.fog.color.copy(tone.horizon); air.setSky(tone, d, l.dark || l.alt <= 0 ? 0.35 : 1);
  const c = d.clone().multiplyScalar(ARC).add(HEART), lit = !l.dark && l.alt > 0; sunBall.position.copy(c); sunBall.material.opacity = lit ? 1 : 0.35;
  const len = ARC - 0.1;
  for (const b of beams) { b.visible = lit; b.scale.y = len; b.position.copy(c).addScaledVector(d, -len / 2); b.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); }
  const m = Math.round(st.min / 5) * 5;
  $('clock').textContent = clock(m); $('cap').textContent = `${st.ymd.slice(2).replaceAll('-', '.')}  ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; $('verdict').textContent = SAY[l.kind]; $('time').setAttribute('aria-valuetext', `${clock(m)}, ${SAY[l.kind]}`);
  $('where').textContent = { good: '해가 얼굴 앞쪽에서 비춰요.', edge: '해가 옆에서 비춰요.', back: l.dark ? '해가 모델 등 뒤에 가려져 있어요.' : '해가 모델 등 뒤에 있어요.', top: '해가 머리 위에 있어요.', shade: '', low: '해가 땅에 거의 닿아 있어요.', night: '' }[l.kind];
  if (l.kind === 'shade') $('where').textContent = `${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(l.az / 45) % 8]}쪽 건물이나 언덕이 해를 가려요.`;
  $('fix').textContent = sum.windows.length ? `얼굴이 밝은 시간 ${sum.windows.map((w) => `${clock(w.from)}${w.to > w.from ? `~${clock(w.to)}` : ''}`).join(', ')}` : '이날은 얼굴이 환하게 밝은 시간이 없어요.';
  dirty = true; atlas.paint(st.ymd, m);
}

$('date').value = st.ymd;
$('date').addEventListener('change', (e) => { if (okDate(e.target.value)) { stop(); st.ymd = e.target.value; loadDay(); } });
$('time').addEventListener('input', (e) => { stop(); st.min = Number(e.target.value); draw(); });
$('best').addEventListener('click', () => { stop(); st.min = sum.best.min; $('time').value = st.min; draw(); });
$('near').addEventListener('click', () => look('near')); $('far').addEventListener('click', () => look('far'));
function stop() { st.play = null; $('play').textContent = '하루 흘려 보기'; }
$('play').addEventListener('click', () => {
  if (st.play) return stop();
  const a = rows[0].min, b = rows.at(-1).min; st.min = a;
  st.play = { t: performance.now(), from: st.min, b, rate: (b - a) / 14000 }; $('play').textContent = '멈추기';
});

function size() {
  const w = stage.clientWidth, h = stage.clientHeight; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true;
}
new ResizeObserver(size).observe(stage);
function render() {
  const w = stage.clientWidth, h = stage.clientHeight, r = gl.getPixelRatio(), s = pair.scale.x;
  gl.shadowMap.autoUpdate = false;
  // 찍힌 사진: 실제 크기의 모델을 휴대폰 자리에서 먼저 그려 작은 캔버스로 옮긴다
  const pw = Math.min(photo.clientWidth, w), ph = Math.round(pw * 4 / 3), m0 = mode, tw = tween;
  pair.scale.setScalar(1); guide.visible = shooter.visible = false; mode = 'near'; tween = null; shadowBox(); gl.shadowMap.needsUpdate = true;
  gl.setScissorTest(true); gl.setScissor(0, 0, pw, ph); gl.setViewport(0, 0, pw, ph); gl.clear();
  const a0 = amb.intensity; amb.intensity *= 0.4; gl.render(world, shot); amb.intensity = a0;   // 휴대폰은 밝은 하늘에 노출을 맞춰 그늘진 얼굴이 더 어둡다
  if (photo.width !== Math.round(pw * r)) { photo.width = Math.round(pw * r); photo.height = Math.round(ph * r); }
  photo2d.drawImage(canvas, 0, canvas.height - photo.height, photo.width, photo.height, 0, 0, photo.width, photo.height);
  mode = m0; tween = tw; shadowBox(); pair.scale.setScalar(s); guide.visible = shooter.visible = true;
  const lift = Math.round(h * 0.15 * Math.min(1, (s - 1) / 21)); if (lift) cam.setViewOffset(w, h, 0, lift, w, h); else cam.clearViewOffset(); // 동네 보기에서는 두 사람을 글자 위로 올린다
  gl.setScissorTest(false); gl.setViewport(0, 0, w, h); gl.clear(); gl.shadowMap.needsUpdate = true; gl.render(world, cam);
}
let frames = 0;
function tick(now) {
  if (st.play) {
    st.min = st.play.from + (now - st.play.t) * st.play.rate;
    if (st.min >= st.play.b) { st.min = st.play.b; stop(); }
    $('time').value = st.min; draw();
  }
  if (tween) {
    tween.k = Math.min(1, tween.k + 0.022); const k = 1 - (1 - tween.k) ** 3, q = tween;
    cam.position.lerpVectors(q.p0, q.p, k); ctl.target.lerpVectors(q.t0, q.t, k); pair.scale.setScalar(q.s0 + (q.s - q.s0) * k); cam.fov = q.f0 + (q.f - q.f0) * k; cam.updateProjectionMatrix(); cam.lookAt(ctl.target); dirty = true;
    if (q.k === 1) { tween = null; ctl.enabled = true; ctl.update(); shadowBox(); }
  }
  if (dirty && place) { dirty = false; render(); frames++; }
  requestAnimationFrame(tick);
}

// ── 명소 바꾸기
async function show(id, first) {
  const next = list.spots.find((s) => s.id === id) || list.spots.find((s) => s.id === 'gwangan-bridge'), mine = ++seq;
  stop(); $('load').textContent = `${next.name} 자리를 세우는 중이에요`; $('load').hidden = false;
  let map; try { const r = await fetch(`map/${next.id}.json`); if (!r.ok) throw 0; map = await r.json(); } catch { if (mine === seq) fail('이 명소의 3D 자료를 불러오지 못했어요. 다시 골라 주세요.'); return; }
  if (mine !== seq) return;
  await new Promise((r) => setTimeout(r, 30));
  if (place) { world.remove(place); world3.dispose(place); }
  spot = next; CAM = spot.cam; toCam = dir(CAM + 180);
  place = map.bridge ? world3.buildBridge(map) : world3.buildSpot(spot.id, map); world.add(place);
  const c = pose('far').p; spot.rise = map.near ? Math.max(...[[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]].map(([x, z]) => world3.heightAt(map, c.x + x, c.z + z))) : 0;
  who = spot.wear === 'hanbok' ? dressed : plain; plain.visible = who === plain; dressed.visible = who === dressed;
  who.rotation.y = Math.PI - (CAM + 180) * R; shooter.rotation.y = Math.PI - CAM * R; shooter.position.copy(toCam).multiplyScalar(GAP);
  shot.position.copy(toCam).multiplyScalar(GAP - 0.42).setY(1.52); shot.lookAt(0, 1.44, 0); shot.rotateX(spot.tilt * R); shot.fov = spot.fov; shot.updateProjectionMatrix(); world.fog.far = spot.haze;
  const i = list.spots.indexOf(spot), rank = (s) => (s.rank ? `${s.rank}위 ` : '') + s.name;
  document.title = `${spot.name} 사진, 몇 시에 찍을까 | 역광 주의`; $('title').innerHTML = spot.name;
  canvas.setAttribute('aria-label', `${spot.where}에서 ${spot.back} 배경으로 사진을 찍는 두 사람. 끌어서 돌려 볼 수 있어요.`);
  $('spot').textContent = `${spot.where}에서 ${spot.back} 배경으로, 몇 시에 찍을까요?`;
  $('plate').hidden = !spot.rank; if (spot.rank) { $('plate').href = spot.url; $('plate').innerHTML = `AI 추천 관광 명소 <b>${spot.rank}위</b><small>출처 GenRank.com</small>`; }
  const move = spot.prev && spot.rank ? (spot.prev > spot.rank ? `지난주 ${spot.prev}위에서 올랐어요. ` : spot.prev < spot.rank ? `지난주 ${spot.prev}위에서 내려왔어요. ` : '지난주와 같은 순위예요. ') : '';
  $('rank').innerHTML = `${move}${spot.pick ? `<a href="${spot.pick.url}">“${spot.pick.q}”에서 최근 4주 답변 ${spot.pick.of}개 중 ${spot.pick.n}개가 ${spot.pick.name} 언급</a>` : ''}<br>출처: GenRank.com${list.week ? `, ${list.week}` : ''}`;
  for (const [b, s, t] of [['prev', list.spots[i - 1], '앞 순위'], ['next', list.spots[i + 1], '다음 순위']]) { $(b).hidden = !s; if (s) { $(b).innerHTML = b === 'prev' ? '←' : '→'; $(b).setAttribute('aria-label', `${t}: ${rank(s)}`); $(b).title = rank(s); $(b).onclick = () => go(s.id); } }
  atlas.pick(spot.id); size(); loadDay(); look(first && qs.get('v') === 'far' ? 'far' : 'near', true); $('load').hidden = true;
}
function go(id, keep) { // 지도에서 고르면 보던 시각을 그대로 쓴다
  atlas.close(); const u = new URL(location.href); u.search = `?p=${id}&d=${st.ymd}`; history.pushState({ id }, '', u); qs.delete('t'); if (!keep) st.min = null; show(id); }
addEventListener('popstate', () => show(new URLSearchParams(location.search).get('p')));
let who = plain;
atlas.start(list, { go, light: (s, ymd, min) => lightOf(s, ymd, min).kind,
  best: (s, ymd) => { const q = summarize(dayOf(s, ymd)); return q.best.kind === 'good' ? clock(q.best.min) : ''; },
  time: (v) => { stop(); st.min = Math.max(rows[0].min, Math.min(rows.at(-1).min, v)); $('time').value = st.min; draw(); }, clock });
await show(qs.get('p') || 'gwangan-bridge', true); requestAnimationFrame(tick);
window.__three = { gl, st, frames: () => frames, render, spots: list.spots };
