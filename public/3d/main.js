import { clock, summarize } from '../light.js';
import { lightOf, dayOf, sumOf, nextBright, topBright } from '../day.js';
import { SAY, dateKo, spotLine, whenText, fixText, yearOf, yearTable, orderHead, orderList, planText, ics, hasAlarm, plateText, rankNote, pickLine, weekStrip, soonList, planCell } from '../views.js';
const $ = (id) => document.getElementById(id), R = Math.PI / 180;
// 기다리는 동안과 실패했을 때의 안내. retry를 주면 다시 불러오는 단추가 함께 나온다
let slow = [];
function wait(t, retry = () => location.reload()) { note(t); slow = [setTimeout(() => note(list ? '조금 더 걸리고 있어요. 아래 시각은 이미 나와 있으니 먼저 보셔도 돼요.' : '조금 더 걸리고 있어요.'), 5000), setTimeout(() => note('인터넷이 느려서 아직 받지 못했어요.', retry), 15000)]; }
function note(t, retry) { $('load').hidden = false; $('load').firstElementChild.textContent = t; $('again').hidden = !retry; $('again').onclick = retry || null; }
const ready = () => { slow.forEach(clearTimeout); $('load').hidden = true; };
const fail = (t, retry) => { slow.forEach(clearTimeout); note(t, retry); };
let T, OrbitControls, people, world3, atlas, air, kit, sets, backs, list;
wait('AI가 추천한 명소에서 몇 시에 서야 얼굴이 밝게 찍히는지 보여 드려요. 빛을 불러오는 중이에요');

// ── 주소에서 명소, 날짜, 시각을 읽는다
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), qs = new URLSearchParams(location.search), DATA = document.body.dataset;
const okDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d));
const st = { ymd: okDate(qs.get('d')) ? qs.get('d') : today, min: null, play: null, own: false }; // own: 사용자가 시각을 직접 골랐는지
const parts = Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('./people.js'), import('./world.js'), import('./atlas.js'), import('./sky.js'), import('./kit.js'), import('./sets.js'), import('./backs.js')]);
parts.catch(() => {});
try { const r = await fetch('spots.json', { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw 0; list = await r.json(); }
catch { document.body.classList.add('off'); fail(`명소 자료를 불러오지 못했어요. 아래에는 ${dateKo(DATA.built)} 시각이 적혀 있어요.`, () => location.reload()); throw new Error('spots load'); }
const ROOT = new URL('../', document.baseURI), HERE = DATA.home ? topBright(list.spots, today).id : DATA.place; // 첫 주소는 오늘 얼굴이 밝은 곳 가운데 AI 추천 순위가 가장 높은 명소로 연다
const inUrl = () => new URLSearchParams(location.search).get('p') || location.pathname.match(/\/places\/([\w-]+)/)?.[1] || HERE;
const find = (id) => list.spots.find((s) => s.id === id) || list.spots.find((s) => s.id === HERE);
// 3D보다 먼저, 고른 명소와 날짜의 답을 글로 적는다. 3D가 늦거나 끝내 안 떠도 이 답은 맞다
function tell(s) {
  target = s;
  const q = sumOf(s, st.ymd), t = st.own ? st.min : Number(qs.get('t')) || null, min = Math.max(q.sunrise, Math.min(q.sunset, t ?? q.best.min));
  $('title').textContent = s.name; $('spot').textContent = spotLine(s); $('plate').href = s.url; $('plate').innerHTML = plateText(s); $('rank').innerHTML = rankNote(s, list.src, today); $('pick').innerHTML = pickLine(list.spots, s, st.ymd, ROOT.pathname);
  $('src').textContent = t === null ? whenText(q, st.ymd) : `${dateKo(st.ymd)}, 직접 고른 시각`; $('clock').textContent = clock(Math.round(min / 5) * 5); $('verdict').textContent = SAY[lightOf(s, st.ymd, min).kind]; $('where').textContent = '';
  $('rise').textContent = `해 뜸 ${clock(q.sunrise)}`; $('set').textContent = `해 짐 ${clock(q.sunset)}`; $('fix').firstChild.data = fixText(q); $('later').hidden = true;
}
let locked = true, target; const busy = (on) => { locked = on; for (const q of ['.act', '.day', '.tools', '.views']) document.querySelector(q).inert = on; }; // 자리를 세우는 동안에는 이전 명소에 맞춰진 단추를 잠근다
busy(true); tell(find(inUrl()));
try { [T, { OrbitControls }, people, world3, atlas, air, kit, sets, backs] = await parts; }
catch { document.body.classList.add('off'); fail('3D 자료를 불러오지 못했어요. 아래 시각은 그대로 보셔도 돼요.', () => location.reload()); throw new Error('3D load'); }

const canvas = $('view'), stage = $('stage'), photo = $('photo'), photo2d = photo.getContext('2d');
let gl;
try { gl = new T.WebGLRenderer({ canvas, antialias: true }); }
catch { document.body.classList.add('off'); fail('이 기기에서는 3D를 그릴 수 없어요. 아래에 적힌 시각은 그대로 쓸 수 있어요.'); throw new Error('no webgl'); }
gl.setPixelRatio(Math.min(devicePixelRatio, 2));
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.22; gl.autoClear = false;

// 무대 좌표: 배경이 있는 쪽이 늘 -z다. 실제 방위(az)는 명소의 배경 방위 CAM만큼 돌려서 쓴다
const dir = (deg, alt = 0) => new T.Vector3(Math.sin(deg * R) * Math.cos(alt * R), Math.sin(alt * R), -Math.cos(deg * R) * Math.cos(alt * R));
let spot = null, CAM = 0, place = null, map = null, seq = 0;
const world = new T.Scene(); world.fog = new T.Fog('#dfe8e8', 260, 5200); world.add(air.sky);

// ── 두 사람과 햇빛
const pair = new T.Group(); world.add(pair);
const GAP = 2.3, plain = people.model(), dressed = people.hanbok(), shooter = people.photographer(); pair.add(plain, dressed, shooter);
const contact = (() => { // 발밑에 옅게 깔리는 그늘
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.5, 'rgba(0,0,0,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); return (r) => { const o = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), m); o.position.y = 0.035; return o; };
})(); plain.add(contact(0.5)); dressed.add(contact(0.72)); shooter.add(contact(0.42));
const lights = [new T.DirectionalLight('#fff', 3), new T.DirectionalLight('#fff', 0)], sun = lights[0]; // 0번은 사람 둘레, 1번은 먼 곳의 그림자만 맡는다
lights.forEach((l, i) => { l.castShadow = true; l.shadow.mapSize.setScalar(i && innerWidth < 700 ? 1024 : 2048); l.shadow.radius = i ? 1.6 : 3; world.add(l, l.target); });
const veil = new T.Mesh(new T.CircleGeometry(16, 40), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide })); veil.castShadow = true; world.add(veil); // 건물이나 산에 가려지는 시각에 두 사람 둘레를 그늘로 덮는다
const amb = new T.HemisphereLight('#cfe6f5', '#b9a98a', 1); world.add(amb);

// ── 카메라
const cam = new T.PerspectiveCamera(34, 1, 0.3, 9000), shot = new T.PerspectiveCamera(34, 0.75, 0.3, 9000);
const ctl = new OrbitControls(cam, canvas); ctl.enablePan = false; ctl.maxPolarAngle = Math.PI * 0.495; ctl.addEventListener('change', () => { if (mode === 'near' && place) orbit(); dirty = true; });
ctl.addEventListener('start', () => { $('turn').classList.add('done'); }); // 한 번 돌려 보면 안내를 지운다
// 가까이 보기를 돌릴 때: 옆이나 뒤에서는 두 사람의 가운데를 보고, 카메라가 땅속으로 들어가지 않게 하고, 카메라를 가리는 담은 치운다
function orbit() {
  const t = ctl.target, side = Math.min(1, 1.6 * Math.sin(ctl.getAzimuthalAngle() / 2) ** 2), z = place.view.t[2] + 1.15 * side - t.z;
  t.z += z; cam.position.z += z;
  const low = place.floor(cam.position.x, cam.position.z) + 0.4; if (cam.position.y < low) cam.position.y = low;
  cam.lookAt(t);
  for (const c of place.cut) c.away = cam.position.x * c.side > 2.45;
}
let mode = 'near', dirty = true, fresh = true;
function look(m) {
  mode = m; fresh = true; $('near').setAttribute('aria-pressed', m === 'near'); $('far').setAttribute('aria-pressed', m === 'far');
  const tall = cam.aspect < 0.9, near = m === 'near';
  if (near) { const { p, t, f } = place.view, s = tall ? 0.94 : 1; cam.position.set(p[0] * (tall ? 0.72 : 1), p[1], p[2] * s); ctl.target.set(t[0] * (tall ? 0.9 : 1), t[1] + (tall ? 0.12 : 0), t[2]); cam.fov = f * (tall ? 1.12 : 1); }
  else { if (!place.far) { place.far = map.bridge ? world3.buildBridge(map) : world3.buildSpot(spot.id, map); place.far.rotation.y = CAM * R; world.add(place.far); } cam.position.copy(dir(180 + 14).multiplyScalar(tall ? 620 : 470)).setY((tall ? 330 : 235) + Math.max(0, spot.rise || 0)); ctl.target.copy(dir(0).multiplyScalar(spot.ahead)).setY(tall ? -40 : 0); cam.fov = 42; }
  Object.assign(ctl, near ? { minDistance: 4, maxDistance: 10, maxPolarAngle: Math.PI * 0.54, minPolarAngle: Math.PI * 0.34 } : { minDistance: 150, maxDistance: 1100, maxPolarAngle: Math.PI * 0.49, minPolarAngle: 0.2 });
  cam.updateProjectionMatrix(); ctl.update(); dirty = true;
}
function shadowBox(near) {
  for (const [i, l] of lights.entries()) { const r = (near ? [6.5, 92] : [380, 1100])[i], c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 2400; c.updateProjectionMatrix(); l.shadow.normalBias = near ? [0.012, 0.09][i] : 0.6; l.shadow.bias = near ? [-0.00012, -0.0003][i] : -0.0004; l.target.position.set(0, 0, near && i ? -26 : 0); l.position.copy(sunAt).multiplyScalar(1100).add(l.target.position); }
}
const sunAt = new T.Vector3(0, 1, 0);

// ── 시각
if (qs.has('og')) document.documentElement.classList.add('og'); // 공유 그림을 찍을 때 조작 단추를 숨긴다
const FIRST = { path: location.pathname, title: document.title }; // 첫 화면과 질문 페이지는 받은 제목을 그대로 둔다
let rows, sum;
const TRACK = { good: '#eba93c', edge: '#e9d6b2' };
const lightAt = (min) => lightOf(spot, st.ymd, min);

function loadDay() {
  rows = dayOf(spot, st.ymd);
  sum = summarize(rows);
  const a = rows[0].min, b = rows.at(-1).min, t = $('time'); t.min = a; t.max = b;
  if (Number(qs.get('t')) && st.min === null) st.own = true;
  st.min = Math.max(a, Math.min(b, st.min ?? (Number(qs.get('t')) || sum.best.min))); t.value = st.min;
  t.style.setProperty('--day', `linear-gradient(90deg,${rows.map((r, i) => { const c = TRACK[r.kind] || '#d3cdc3'; return `${c} ${(i / rows.length) * 100}% ${((i + 1) / rows.length) * 100}%`; }).join(',')})`);
  $('rise').textContent = `해 뜸 ${clock(a)}`; $('set').textContent = `해 짐 ${clock(b)}`;
  const next = sum.windows.length ? null : nextBright(spot, st.ymd); $('later').hidden = !next; if (next) { $('later').textContent = `${dateKo(next)}부터 있어요`; $('later').onclick = () => { stop(); st.own = false; setDay(next); }; }
  below(); readCloud();
  const now = kit.season(Number(st.ymd.slice(5, 7))); if (place && place.season !== now.id) stage3(now);
  draw(); if (locked && !st.own) st.min = null;
}
function draw() {
  fresh = true; st.dark = false;
  const l = lightAt(st.min), d = dir(l.az - CAM, Math.max(l.alt, 0.3)), up = Math.max(0, Math.min(1, l.alt / 12)), tone = air.tones(l.alt);
  sunAt.copy(d); kit.RAY.uD.value.copy(d); kit.RAY.uR.value = l.dark ? 0 : place.ray; veil.visible = l.dark && l.alt > 0; veil.position.copy(d).multiplyScalar(26).setY(d.y * 26 + 1); veil.lookAt(d.clone().multiplyScalar(60)); sun.color.copy(tone.light); sun.intensity = l.alt <= 0 ? 0 : 2.6 + 0.9 * up - Math.max(0, l.alt - 14) * 0.014;
  amb.intensity = 1.75 + 0.1 * up; amb.color.copy(tone.zenith).lerp(tone.horizon, 0.55); amb.groundColor.copy(tone.horizon).multiplyScalar(0.8);
  world.fog.color.copy(tone.horizon); air.setSky(tone, d, l.dark || l.alt <= 0 ? 0.35 : 1);
  const m = Math.round(st.min / 5) * 5;
  dirty = true; atlas.paint(st.ymd, m); if (locked) { tell(target); return; } // 새 명소를 기다리는 동안 이전 명소의 답을 적지 않는다
  $('clock').textContent = clock(m); $('src').textContent = st.play ? '해 뜰 때부터 질 때까지' : st.own ? `${dateKo(st.ymd)}, 직접 고른 시각` : whenText(sum, st.ymd); $('cap').textContent = `${st.ymd.slice(2).replaceAll('-', '.')}  ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; $('verdict').textContent = SAY[l.kind]; $('time').setAttribute('aria-valuetext', `${clock(m)}, ${SAY[l.kind]}`);
  $('where').textContent = { good: '해가 얼굴 앞쪽에서 비춰요.', edge: '해가 옆에서 비춰요.', back: l.dark ? '해가 모델 등 뒤에 가려져 있어요.' : '해가 모델 등 뒤에 있어요.', top: '해가 머리 위에 있어요.', shade: '', low: '해가 땅에 거의 닿아 있어요.', night: '' }[l.kind];
  if (l.kind === 'shade') $('where').textContent = `${['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(l.az / 45) % 8]}쪽 건물이나 언덕이 해를 가려요.`;
  if (l.kind !== 'night') $('where').textContent += cloudText();
  $('fix').firstChild.data = fixText(sum);
}

// ── 결과를 본 다음 할 일: 캘린더에 담기, 친구에게 보내기
const planUrl = () => new URL(`places/${spot.id}/?d=${st.ymd}&t=${Math.round(st.min / 5) * 5}`, ROOT).href;
let hush; const say = (m) => { $('msg').textContent = m; $('turn').classList.add('done'); clearTimeout(hush); hush = setTimeout(() => { $('msg').textContent = ''; }, 4500); };
$('save').addEventListener('click', () => {
  const min = Math.round(st.min / 5) * 5, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics(spot, st.ymd, min, lightAt(min).kind, planUrl())], { type: 'text/calendar' })); a.download = `${spot.id}-${st.ymd}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000); say(`${dateKo(st.ymd)} ${clock(min)} 일정 파일을 받았어요. ${hasAlarm(st.ymd) ? '전날 저녁 8시 알림도 들어 있어요.' : '열면 캘린더에 들어가요.'}`); keep(min);
});
$('send').addEventListener('click', async () => {
  const min = Math.round(st.min / 5) * 5, text = planText(spot, st.ymd, min, lightAt(min).kind), url = planUrl(), mine = { id: spot.id, ymd: st.ymd };
  try { if (navigator.share) await navigator.share({ title: '역광 주의', text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); say('약속 문구와 주소를 복사했어요. 채팅창에 붙여 넣으세요.'); } keep(min, mine); }
  catch (e) { if (e.name !== 'AbortError') say('보내지 못했어요. 주소창의 주소를 복사해 주세요.'); }
});

// ── 다시 왔을 때: 담아 두거나 보낸 약속을 이 브라우저에만 적어 두고 맨 앞에 보여 준다
const box = { get: () => { try { return JSON.parse(localStorage.getItem('yeokgwang:plan')); } catch { return null; } }, set: (v) => { try { v ? localStorage.setItem('yeokgwang:plan', JSON.stringify(v)) : localStorage.removeItem('yeokgwang:plan'); } catch { /* 저장을 막아 둔 브라우저에서는 약속 칸만 빠진다 */ } } };
const keep = (min, at = { id: spot.id, ymd: st.ymd }) => { box.set({ ...at, min }); week(); };
const strip = weekStrip(list.spots, today, ROOT.pathname, list.src);
function week() { $('week').innerHTML = planCell(box.get(), list.spots, today, ROOT.pathname) + strip; }
$('week').addEventListener('click', (e) => {
  if (e.target.id === 'unplan') { box.set(null); week(); return; }
  jump(e);
});
function jump(e) { const a = e.target.closest('[data-id]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go(a.dataset.id, false, a.dataset.day); }
$('pick').addEventListener('click', jump);
week();
if (DATA.built !== today) $('soon').innerHTML = soonList(list.spots, today, ROOT.pathname, list.src); // 페이지를 만든 날이 지났으면 오늘 기준으로 다시 쓴다

// ── 구름 예보: 앞으로 14일 안의 날짜만 읽는다. 받는 중, 못 받음, 아직 없음을 모두 글로 알린다
let cloud = { key: '' };
async function readCloud() {
  const key = `${spot.id}|${st.ymd}`, ahead = (Date.parse(st.ymd) - Date.parse(today)) / 864e5; if (cloud.key === key) return;
  cloud = { key, say: '' }; if (ahead < 0) return; if (ahead > 14) { cloud.say = ' 구름 예보는 2주 전부터 나와요.'; return; }
  cloud.say = ' 구름 예보를 받는 중이에요.';
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${spot.stand[0].toFixed(2)}&longitude=${spot.stand[1].toFixed(2)}&hourly=cloud_cover&timezone=Asia%2FSeoul&start_date=${st.ymd}&end_date=${st.ymd}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw 0; const j = await r.json(); if (cloud.key !== key) return; cloud.at = j.hourly.cloud_cover;
    if (!cloud.at?.some((v) => v != null)) cloud = { key, say: ' 이날 구름 예보는 아직 없어요.' };
  } catch { if (cloud.key === key) cloud.say = ' 구름 예보는 지금 받지 못했어요.'; } // 예보가 없어도 해와 그늘 계산은 그대로 보여 준다
  if (cloud.key === key && !locked) draw();
}
const cloudText = () => { const c = cloud.at?.[Math.round(st.min / 60)]; return c == null ? cloud.say || '' : c >= 80 ? ` 구름 ${c}% 예보라 흐려요.` : ` 구름 ${c}% 예보예요.`; };

// ── 첫 화면 아래: 이날의 밝은 시각 순서와 이 명소의 달마다 표
const ask = list.questions.find((x) => x.slug === DATA.ask); let yearKey = '';
function below() {
  $('order-head').textContent = orderHead(st.ymd, ask); $('order').innerHTML = orderList(list.spots, st.ymd, ROOT.pathname, ask); if (!locked) $('pick').innerHTML = pickLine(list.spots, spot, st.ymd, ROOT.pathname);
  const y = yearOf(st.ymd); if (yearKey !== spot.id + y) { yearKey = spot.id + y; $('year').innerHTML = yearTable(spot, y); }
}

$('date').value = st.ymd;
$('date').addEventListener('change', (e) => { if (okDate(e.target.value)) { stop(); setDay(e.target.value); } else { e.target.value = st.ymd; say('날짜를 읽지 못해 보던 날로 돌려놓았어요.'); } });
function setDay(d) { st.ymd = d; $('date').value = d; if (!st.own) st.min = null; qs.delete('t'); loadDay(); } // 시각을 직접 고르지 않았으면 그날의 가장 밝은 때로 다시 맞춘다
$('time').addEventListener('input', (e) => { stop(); st.own = true; st.min = Number(e.target.value); draw(); });
$('best').addEventListener('click', () => { stop(); st.own = false; st.min = sum.best.min; $('time').value = st.min; draw(); });
for (const m of ['near', 'far']) $(m).addEventListener('click', () => { if (m === mode && m === 'far') return; canvas.classList.add('dim'); // 가까이를 다시 누르면 처음 자리로 돌아온다
  setTimeout(() => { look(m); setTimeout(() => canvas.classList.remove('dim'), 60); }, 240); });
function stop() { st.play = null; $('play').textContent = '하루 흘려 보기'; }
$('play').addEventListener('click', () => {
  if (st.play) return stop();
  const a = rows[0].min, b = rows.at(-1).min; st.min = a; st.own = true;
  st.play = { t: performance.now(), from: st.min, b, rate: (b - a) / 14000 }; $('play').textContent = '멈추기';
});

function size() {
  const w = stage.clientWidth, h = stage.clientHeight; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = fresh = true;
}
new ResizeObserver(size).observe(stage);
function render() {
  const w = stage.clientWidth, h = stage.clientHeight, r = gl.getPixelRatio();
  gl.shadowMap.autoUpdate = false; if (!fresh) { gl.clear(); view(); return; } fresh = false; // 시점만 돌렸을 때는 사진과 그림자를 다시 그리지 않는다
  // 찍힌 사진: 휴대폰 자리에서 먼저 그려 작은 캔버스로 옮긴다
  const pw = Math.min(photo.clientWidth, w), ph = Math.round(pw * 4 / 3), swap = (near) => { place.near.visible = near; if (place.far) place.far.visible = !near; pair.scale.setScalar(near ? 1 : 22); place.stand(near); shadowBox(near); gl.shadowMap.needsUpdate = true; };
  swap(true); shooter.visible = false; veil.scale.setScalar(1);
  gl.setScissorTest(true); gl.setScissor(0, 0, pw, ph); gl.setViewport(0, 0, pw, ph); gl.clear();
  const a0 = amb.intensity; amb.intensity *= 0.5; gl.render(world, shot); amb.intensity = a0;   // 휴대폰은 밝은 하늘에 노출을 맞춰 그늘진 얼굴이 더 어둡다
  if (photo.width !== Math.round(pw * r)) { photo.width = Math.round(pw * r); photo.height = Math.round(ph * r); }
  photo2d.drawImage(canvas, 0, canvas.height - photo.height, photo.width, photo.height, 0, 0, photo.width, photo.height);
  swap(mode === 'near'); shooter.visible = true; if (mode === 'far') veil.scale.setScalar(5);
  if (mode === 'near' && place.cut.some((c) => c.away)) { gl.setScissor(0, 0, 1, 1); gl.render(world, cam); } // 치운 담도 그림자는 남긴다
  gl.setScissorTest(false); gl.setViewport(0, 0, w, h); gl.clear(); view();
}
function view() { for (const c of place.cut) c.g.visible = !(mode === 'near' && c.away); gl.render(world, cam); for (const c of place.cut) c.g.visible = true; }
let frames = 0;
function tick(now) {
  if (st.play) {
    st.min = st.play.from + (now - st.play.t) * st.play.rate;
    if (st.min >= st.play.b) { st.min = st.play.b; stop(); }
    $('time').value = st.min; draw();
  }
  if (dirty && place) { dirty = false; render(); frames++; }
  requestAnimationFrame(tick);
}

// ── 무대 세우기: 명소의 촬영 자리를 짓고 두 사람을 그 땅 높이에 세운다
function stage3(sea) {
  if (place) for (const g of [place.near, place.far]) if (g) { world.remove(g); world3.dispose(g); }
  const near = new T.Group(), extra = {}; if (map.bridge) { extra.bridge = world3.bridgeOf(map); extra.bridge.rotation.y = CAM * R; }
  const s = sets.SETS[spot.id](near, sea, extra), y = s.floor || (() => 0), sx = s.sx ?? 1.15; backs.BACKS[spot.id](near, sea, y); world.add(near);
  const who = spot.wear === 'hanbok' ? dressed : plain; plain.visible = who === plain; dressed.visible = who === dressed;
  who.position.y = y(0, 0); who.rotation.y = 0.16; shooter.position.set(sx, y(sx, GAP), GAP); shooter.rotation.y = Math.atan2(-sx, -GAP);
  const eye = who.position.y; shot.position.set(0, eye + 1.5, GAP - 0.3); shot.lookAt(0, eye + 1.44, 0); shot.rotateX(spot.tilt * R); shot.fov = spot.fov; shot.updateProjectionMatrix();
  // 동네 보기에서는 사람을 22배로 키우므로, 두 사람 발밑의 실제 땅 높이에 따로 맞춘다
  const c = Math.cos(CAM * R), n = Math.sin(CAM * R), hill = (x, z) => { let h = -Infinity; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const X = x * 22 + a, Z = z * 22 + b; h = Math.max(h, world3.heightAt(map, X * c - Z * n, X * n + Z * c)); } return h / 22; };
  const stand = (isNear) => { who.position.y = isNear ? eye : hill(0, 0); shooter.position.y = isNear ? y(sx, GAP) : hill(sx, GAP); };
  const v = s.view; place = { stand, near, far: null, season: sea.id, floor: y, view: v, ray: s.ray || 1.15, cut: s.cut || [] }; if (cam.position.lengthSq() > 1 && mode === 'far') look('far');
}
// ── 명소 바꾸기
async function show(id, first) {
  const next = find(id), mine = ++seq;
  if (next.id !== id) say('찾는 명소가 없어서 다른 곳을 보여 드려요.');
  stop(); busy(true); tell(next); slow.forEach(clearTimeout); wait(`${next.name} 자리를 세우는 중이에요`, () => show(id, first));
  let m; try { const r = await fetch(`map/${next.id}.json`, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw 0; m = await r.json(); } catch { if (mine === seq) fail(`${next.name}의 3D 자료를 불러오지 못했어요.`, () => show(id, first)); return; }
  if (mine !== seq) return;
  await new Promise((r) => setTimeout(r, 30));
  spot = next; CAM = spot.cam; map = m; world.fog.far = spot.haze; stage3(kit.season(Number(st.ymd.slice(5, 7))));
  const c = dir(180 + 14 + CAM).multiplyScalar(470); spot.rise = map.near ? Math.max(...[[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]].map(([x, z]) => world3.heightAt(map, c.x + x, c.z + z))) : 0;
  const i = list.spots.indexOf(spot), rank = (s) => (s.rank ? `${s.rank}위 ` : '') + s.name;
  document.title = location.pathname === FIRST.path && spot.id === HERE ? FIRST.title : `${spot.name} 사진, 몇 시에 찍어야 얼굴이 밝을까 | 역광 주의`;
  canvas.setAttribute('aria-label', `${spot.where}에서 ${spot.back} 배경으로 사진을 찍는 두 사람. 끌어서 돌려 볼 수 있어요.`);
  for (const [b, s, t] of [['prev', list.spots[i - 1], '앞 순위'], ['next', list.spots[i + 1], '다음 순위']]) { $(b).hidden = !s; if (s) { $(b).innerHTML = b === 'prev' ? '←' : '→'; $(b).setAttribute('aria-label', `${t}: ${rank(s)}`); $(b).title = rank(s); $(b).onclick = () => go(s.id); } }
  atlas.pick(spot.id); size(); look(first && qs.get('v') === 'far' ? 'far' : 'near'); busy(false); loadDay(); ready();
}
function go(id, keep, day = st.ymd) { // 지도에서 고르면 보던 시각을 그대로 쓴다. 떠나는 화면의 날짜와 시각을 적어 두어 뒤로 가면 그대로 돌아온다
  atlas.close(); history.replaceState({ ymd: st.ymd, min: st.own ? st.min : null }, ''); st.ymd = day; $('date').value = day; history.pushState({ id }, '', new URL(`places/${id}/?d=${st.ymd}`, ROOT)); qs.delete('t'); if (!keep || !st.own) { st.min = null; st.own = false; } show(id); }
addEventListener('popstate', (e) => {
  const d = new URLSearchParams(location.search).get('d'); st.ymd = e.state?.ymd || (okDate(d) ? d : today); st.min = e.state?.min ?? null; st.own = st.min !== null;
  qs.delete('t'); $('date').value = st.ymd; atlas.close(); show(inUrl());
});
atlas.start(list, { go, light: (s, ymd, min) => lightOf(s, ymd, min).kind,
  best: (s, ymd) => { const q = sumOf(s, ymd); return q.best.kind === 'good' ? clock(q.best.min) : ''; },
  day: (d) => { if (okDate(d)) { stop(); setDay(d); } }, today, now: () => { const n = new Date(Date.now() + 9 * 3600e3); st.own = true; const m = n.getUTCHours() * 60 + n.getUTCMinutes(); st.min = m; stop(); setDay(today); st.dark = Math.abs(st.min - m) > 10; atlas.paint(st.ymd, Math.round(st.min / 5) * 5); },
  why: () => (st.dark ? '지금은 해가 없어서 가장 가까운 해 뜬 시각으로 맞췄어요. ' : st.own ? '' : `${spot.name}에서 ${sum.windows.length ? '얼굴이 가장 밝은 때' : '그나마 덜 어두운 때'}로 맞춰 뒀어요. `),
  time: (v) => { stop(); st.own = true; st.min = Math.max(rows[0].min, Math.min(rows.at(-1).min, v)); $('time').value = st.min; draw(); }, clock });
await show(inUrl(), true); requestAnimationFrame(tick);
window.__three = { gl, st, cam, ctl, world, place: () => place, touch: () => { dirty = fresh = true; }, cost: () => { const px = new Uint8Array(4), g = gl.getContext(), go = (f) => { const t = performance.now(); fresh = f; render(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return Math.round(performance.now() - t); }; go(true); return [go(true), go(false), go(false)]; }, frames: () => frames, render, spots: list.spots };
