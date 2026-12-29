import { dayLight, summarize, faceLight, turnToLight, clock, kst } from './light.js';
import { sunPosition, wrap, turn } from './sun.js';
import { scene, strip, sceneLabel, VERDICT } from './scene.js';
import { places, dirName } from './places.js';
import { lightOrder, backlitText, bestText, windowText, dateKo, byId } from './views.js';
const $ = (id) => document.getElementById(id);
const cfg = JSON.parse($('cfg').textContent);
const qs = new URLSearchParams(location.search);
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const okDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d));
const st = { p: byId[cfg.place], ymd: okDate(qs.get('d')) ? qs.get('d') : today, min: null, cam: null, live: null };
let rows, sum, weather = { key: '', state: 'none' };

function load(keepTime) {
  const { p } = st;
  if (st.cam === null) st.cam = p.fixed ? p.cam : Number(qs.get('c')) || 0;
  rows = dayLight(st.ymd, p.lat, p.lon, st.cam);
  sum = summarize(rows);
  const want = keepTime ? st.min : Number(qs.get('t')) || sum.best.min;
  st.min = Math.max(rows[0].min, Math.min(rows.at(-1).min, want));
  st.min = rows.reduce((a, b) => (Math.abs(b.min - st.min) < Math.abs(a.min - st.min) ? b : a)).min;
  const r = $('time');
  r.min = rows[0].min; r.max = rows.at(-1).min; r.value = st.min;
  r.style.background = strip(rows);
  $('rise').textContent = `해 뜸 ${clock(rows[0].min)}`; $('set').textContent = `해 짐 ${clock(rows.at(-1).min)}`;
  $('order').innerHTML = lightOrder(cfg.data, st.ymd, cfg.base, cfg.question);
  $('orderdate').textContent = dateKo(st.ymd);
  loadWeather(); draw();
}

function draw() {
  const { p } = st;
  const l = st.live || rows.find((x) => x.min === st.min);
  const cam = st.live ? st.live.cam : st.cam;
  const time = st.live ? '지금' : clock(st.min);
  $('scene').innerHTML = scene(p.art, l, l.az, cam);
  $('scene').setAttribute('aria-label', sceneLabel(p.name, time, l));
  $('clock').textContent = time;
  $('verdict').textContent = VERDICT[l.kind];
  $('time').setAttribute('aria-valuetext', `${time}, ${VERDICT[l.kind]}`);
  $('where').textContent = st.live ? `지금 카메라가 ${dirName(cam)}쪽을 보고 있어요` : p.fixed ? `${p.stand}에서 ${p.back} 쪽(${dirName(cam)})을 보고 찍을 때` : `${dirName(cam)}쪽 배경으로 찍을 때`;
  const t = turnToLight({ az: l.az, alt: l.alt }, cam);
  $('fix').textContent = l.kind === 'good' ? `밝은 시간: ${windowText(sum)}`
    : l.kind === 'night' ? '해가 뜬 뒤에 다시 재 보세요.'
    : l.kind === 'top' ? `해가 낮을 때가 나아요. 가장 좋은 때는 ${bestText(sum)}.`
    : t ? `이 시각에 꼭 찍는다면 배경을 ${t > 0 ? '오른쪽' : '왼쪽'}으로 ${Math.abs(t)}도 돌려 잡으세요.` : '';
  const atBest = !st.live && st.min === sum.best.min;
  $('best').hidden = atBest || sum.status === 'never' || !!st.live;
  $('best').textContent = `가장 밝은 ${clock(sum.best.min)} 보기`;
  $('save').textContent = `${dateKo(st.ymd)} ${clock(st.min)} 캘린더에 담기`;
  $('fact').innerHTML = backlitText(cfg.data, st.ymd, st.min, cfg.question);
  drawWeather();
}

async function loadWeather() {
  const key = `${st.p.id}|${st.ymd}`;
  if (weather.key === key) return;
  const ahead = (Date.parse(st.ymd) - Date.parse(today)) / 864e5;
  weather = { key, state: ahead < 0 || ahead > 14 ? 'far' : 'loading' };
  if (weather.state === 'far') return;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${st.p.lat.toFixed(2)}&longitude=${st.p.lon.toFixed(2)}&hourly=cloud_cover&timezone=Asia%2FSeoul&start_date=${st.ymd}&end_date=${st.ymd}`;
    const res = await fetch(u, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw 0;
    const j = await res.json();
    if (weather.key === key) weather = { key, state: 'ok', cloud: j.hourly.cloud_cover };
  } catch { if (weather.key === key) weather = { key, state: 'error' }; }
  drawWeather();
}
function drawWeather() {
  const c = weather.cloud?.[Math.round(st.min / 60)];
  $('sky').textContent = weather.state === 'loading' ? '구름 예보를 읽는 중이에요.'
    : weather.state === 'far' ? '구름 예보는 오늘부터 14일 뒤까지만 나와요.'
    : weather.state === 'error' || c == null ? '구름 예보를 받지 못했어요. 해 방향 계산은 그대로 쓸 수 있어요.'
    : c >= 80 ? `구름 ${c}% 예보. 해가 가려지면 어느 쪽으로 서도 차이가 작아요.`
    : c >= 40 ? `구름 ${c}% 예보. 해가 나올 때 방향을 지켜 주세요.` : `구름 ${c}% 예보. 해 방향이 사진에 그대로 드러나요.`;
}
const remember = () => {
  const u = new URLSearchParams({ d: st.ymd, t: st.min });
  if (!st.p.fixed) u.set('c', st.cam);
  history.replaceState(null, '', `?${u}`);
};
const say = (m) => { $('msg').textContent = m; };

$('place').addEventListener('change', (e) => { location.href = `${cfg.base}/places/${e.target.value}/?d=${st.ymd}`; });
$('date').value = st.ymd;
$('date').addEventListener('change', (e) => { if (!okDate(e.target.value)) return; st.ymd = e.target.value; stopLive(); qs.delete('t'); load(false); remember(); });
$('time').addEventListener('input', (e) => { stopLive(); const v = Number(e.target.value); st.min = rows.reduce((a, b) => (Math.abs(b.min - v) < Math.abs(a.min - v) ? b : a)).min; draw(); });
$('time').addEventListener('change', remember);
$('best').addEventListener('click', () => { st.min = sum.best.min; $('time').value = st.min; draw(); remember(); });
$('dir')?.addEventListener('change', (e) => { st.cam = Number(e.target.value); stopLive(); qs.delete('t'); load(false); remember(); });
$('save').addEventListener('click', () => {
  const f = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
  const s = kst(st.ymd, st.min), e = new Date(s.getTime() + 30 * 6e4);
  const text = $('where').textContent;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//yeokgwang//KO', 'BEGIN:VEVENT', `UID:${st.p.id}-${st.ymd}-${st.min}@yeokgwang`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(s)}`, `DTEND:${f(e)}`, `SUMMARY:${st.p.name} 사진 찍기`, `LOCATION:${st.p.name}${st.p.stand ? `\\, ${st.p.stand}` : ''}`, `DESCRIPTION:${text}. ${$('verdict').textContent}.\\n${location.href}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${st.p.id}-${st.ymd}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  say('캘린더 파일을 내려받았어요. 열면 일정에 들어가요.');
});
$('send').addEventListener('click', async () => {
  remember();
  const text = `${st.p.name}, ${dateKo(st.ymd)} ${clock(st.min)}. ${$('verdict').textContent}.`;
  try {
    if (navigator.share) await navigator.share({ title: '역광 주의', text, url: location.href });
    else { await navigator.clipboard.writeText(`${text}\n${location.href}`); say('약속 문구와 주소를 복사했어요.'); }
  } catch (e) { if (e.name !== 'AbortError') say('보내지 못했어요. 주소창의 주소를 복사해 주세요.'); }
});

// 휴대폰을 세워 들었을 때 뒷면 카메라가 보는 방위
let evName, got = false;
function onTurn(e) {
  let h;
  if (e.webkitCompassHeading != null) h = e.webkitCompassHeading;
  else if (e.absolute && e.alpha != null) {
    const R = Math.PI / 180, [a, b, g] = [e.alpha * R, e.beta * R, e.gamma * R];
    const x = Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g);
    const y = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);
    h = wrap(Math.atan2(-x, -y) / R);
  } else return;
  got = true;
  const cam = wrap(h + ($('selfie').checked ? 180 : 0));
  const sun = sunPosition(new Date(), st.p.lat, st.p.lon);
  st.live = { ...faceLight(sun, cam), az: sun.az, cam };
  draw();
}
function stopLive() {
  if (evName) removeEventListener(evName, onTurn);
  evName = null; st.live = null; $('live').textContent = '지금 이 자리에서 재기'; $('selfiebox').hidden = true;
}
$('live').addEventListener('click', async () => {
  if (evName) { stopLive(); draw(); return; }
  try {
    if (typeof DeviceOrientationEvent === 'undefined') throw 0;
    if (DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== 'granted') {
      say('방향 센서를 허용해야 잴 수 있어요. 시간 막대는 그대로 쓸 수 있어요.'); return;
    }
    got = false;
    evName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    addEventListener(evName, onTurn);
    $('live').textContent = '그만 재기'; $('selfiebox').hidden = false;
    say('휴대폰을 세워 들고 찍을 쪽으로 천천히 돌려 보세요.');
    setTimeout(() => { if (evName && !got) { stopLive(); draw(); say('이 기기에는 나침반이 없어요. 휴대폰에서 열어 주세요.'); } }, 2500);
  } catch { stopLive(); say('이 기기에는 나침반이 없어요. 휴대폰에서 열어 주세요.'); }
});
load(false);
