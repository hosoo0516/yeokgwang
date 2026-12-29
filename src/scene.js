// 해의 방향에 따라 하늘, 배경, 얼굴의 밝기가 달라지는 그림 (서버와 브라우저가 함께 쓴다)
import { turn } from './sun.js';
const mix = (a, b, t) => {
  t = Math.max(0, Math.min(1, t));
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const ART = {
  palace: '<path d="M40 262h310v-10l-18-4v-34h-274v34l-18 4z"/><path d="M14 214c40-4 58-18 70-38h222c12 20 30 34 70 38l-6 10H20z"/><path d="M92 176v-20h206v20z"/><path d="M66 156c34-4 50-16 60-34h138c10 18 26 30 60 34l-6 8H72z"/><path d="M122 116h146v8H122z"/>',
  tower: '<path d="M0 262c60-10 110-58 176-66 70-6 130 44 214 54v20H0z"/><path d="M189 40h4v44h-4z"/><path d="M186 82h10l3 34h-16z"/><path d="M168 114h46l5 12-9 16h-38l-9-16z"/><path d="M182 142h18l5 62h-28z"/>',
  bridge: '<path d="M0 236h390v7H0z"/><path d="M98 110h9v152h-9zM283 110h9v152h-9z"/><path d="M0 206Q60 200 102 112Q195 292 287 112Q330 200 390 206" fill="none" stroke="currentColor" stroke-width="3"/><path d="M30 200v38M60 178v60M130 156v82M160 186v52M195 200v38M230 186v52M260 156v82M330 178v60M360 200v38" stroke="currentColor" stroke-width="1.5"/>',
  peak: '<path d="M30 262c22-30 44-78 74-104l16-24 20 8 22-12 26 10 24-9 22 12 20-6 18 26c24 26 44 70 88 99z"/>',
  alley: '<path d="M0 262V150l-4-14c50 2 92 16 128 44l-8 10v72z"/><path d="M390 262V128l4-12c-54 4-98 24-134 58l8 10v78z"/><path d="M118 262v-38c28-4 40-14 50-26h62c8 12 18 22 44 26v38z"/>',
  stone: '<path d="M150 262c8-34 16-74 18-118h54c2 44 10 84 18 118z"/><path d="M160 132h70v12h-70z"/><path d="M166 122h58v10h-58z"/><path d="M0 262c40-34 90-34 130 0zM270 262c34-28 80-30 120-6v6z"/>',
  trees: '<path d="M0 262v-70c14-40 44-52 66-26 14-46 62-50 78-6 10-20 30-22 42-6 20-46 70-44 82 4 20-30 52-18 60 14 22-14 46-4 62 22v68z"/>',
};
export const VERDICT = {
  good: '얼굴이 밝아요', edge: '얼굴 반쪽이 어두워요', back: '역광이라 얼굴이 어두워요',
  top: '눈 밑에 그늘이 져요', night: '해가 없는 시간이에요',
};

export function scene(art, l, az, cam) {
  const day = Math.max(0, Math.min(1, l.alt / 14));
  const against = Math.max(0, -l.front);
  const top = mix(mix('#1b2740', '#f0a868', l.alt / 4), mix('#5fb0e8', '#a9cfe6', against), day);
  const low = mix(mix('#2c3a55', '#ffd9a0', l.alt / 4), mix('#d4ecf7', '#fff3cf', against), day);
  const hill = mix(mix('#3d6b5c', '#22363a', against), '#161f2c', l.alt < 0 ? 1 : 0);
  const base = l.alt < 0 ? 0.04 : 0.3;
  const lit = (s) => (l.alt < 0 ? 0.04 : Math.max(0.06, Math.min(1, base + 0.62 * l.front + 0.42 * s * l.side)));
  const [L, R] = [lit(-1), lit(1)];
  const skin = (t) => mix('#2f4152', '#ffd8b4', t);
  const hair = (t) => mix('#0f1a24', '#4b3730', t);
  const top2 = (t) => mix('#17323a', '#e8502f', t);
  const grad = (id, f) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset=".12" stop-color="${f(L)}"/><stop offset=".5" stop-color="${f((L + R) / 2)}"/><stop offset=".88" stop-color="${f(R)}"/></linearGradient>`;
  const dx = turn(cam, az);
  const seen = l.alt > -1 && Math.abs(dx) < 42 && l.alt < 48;
  const sx = 195 + dx * 4.4, sy = 236 - l.alt * 4.6;
  const sun = seen ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="62" fill="#fff6c8" opacity=".45"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="25" fill="#fffbe6"/>` : '';
  const rim = against > 0.25 && l.alt > 0 ? `<path d="M118 350V262c0-60 28-92 77-92s77 32 77 92v88" fill="none" stroke="#ffe9a3" stroke-width="5" opacity="${(against * 0.9).toFixed(2)}"/>` : '';
  const socket = l.kind === 'top' ? '<path d="M156 268q14-9 28 0v12q-14 7-28 0zM206 268q14-9 28 0v12q-14 7-28 0z" fill="#6b4538" opacity=".45"/>' : '';
  const squint = l.front > 0.93;
  const eyes = squint
    ? '<path d="M160 274q10-7 20 0M210 274q10-7 20 0" fill="none" stroke="#2a1b18" stroke-width="4" stroke-linecap="round"/>'
    : '<circle cx="170" cy="274" r="4.6" fill="#1e1412"/><circle cx="220" cy="274" r="4.6" fill="#1e1412"/>';
  const mouth = l.kind === 'good' ? 'M176 309q19 17 38 0' : l.kind === 'back' || l.kind === 'night' ? 'M181 313h28' : 'M179 311q16 8 32 0';
  return `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".62" stop-color="${low}"/></linearGradient>${grad('sk', skin)}${grad('hr', hair)}${grad('tp', top2)}</defs>
<rect width="390" height="440" fill="url(#sky)"/>${sun}
<g fill="${hill}" color="${hill}">${ART[art] || ART.trees}<path d="M0 258h390v182H0z"/></g>
<path d="M118 440V262c0-60 28-92 77-92s77 32 77 92v178z" fill="url(#hr)"/>${rim}
<path d="M62 440c4-48 44-66 100-72h66c56 6 96 24 100 72z" fill="url(#tp)"/>
<path d="M172 334h46v40q-23 24-46 0z" fill="${skin(((L + R) / 2) * 0.72)}"/>
<path d="M140 262c0-44 22-62 55-62s55 18 55 62c0 50-24 86-55 86s-55-36-55-86z" fill="url(#sk)"/>
<path d="M136 268c-2-50 22-78 60-78 36 0 60 26 58 78-12-14-20-30-24-46-22 14-54 18-72 12-6 14-14 26-22 34z" fill="url(#hr)"/>
${socket}${eyes}<path d="M195 278v14" stroke="#2a1b18" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>
<path d="${mouth}" fill="none" stroke="${mix('#16232e', '#8a342b', (L + R) / 2 + 0.15)}" stroke-width="4.5" stroke-linecap="round"/>`;
}

const CELL = { good: '#ffc21a', top: '#f2dc8c', edge: '#b9ab88', back: '#2b3a42', night: '#2b3a42' };
export function strip(rows) {
  const n = rows.length;
  return `linear-gradient(90deg,${rows.map((r, i) => `${CELL[r.kind]} ${((i / n) * 100).toFixed(2)}% ${(((i + 1) / n) * 100).toFixed(2)}%`).join(',')})`;
}
export function sceneLabel(place, time, l) {
  return `${place}에서 ${time}에 찍은 모습. ${VERDICT[l.kind]}`;
}
