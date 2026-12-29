// 해의 방위와 높이 (NOAA 근사식). 방위는 북=0, 동=90, 남=180, 서=270.
const R = Math.PI / 180;
const wrap = (d) => ((d % 360) + 360) % 360;

export function sunPosition(date, lat, lon) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const L = wrap(280.46646 + t * (36000.76983 + t * 0.0003032));
  const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C =
    Math.sin(M * R) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * M * R) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * M * R) * 0.000289;
  const om = 125.04 - 1934.136 * t;
  const lambda = L + C - 0.00569 - 0.00478 * Math.sin(om * R);
  const eps =
    23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
    0.00256 * Math.cos(om * R);
  const decl = Math.asin(Math.sin(eps * R) * Math.sin(lambda * R)) / R;
  const y = Math.tan((eps / 2) * R) ** 2;
  const eqTime =
    (4 / R) *
    (y * Math.sin(2 * L * R) - 2 * e * Math.sin(M * R) +
      4 * e * y * Math.sin(M * R) * Math.cos(2 * L * R) -
      0.5 * y * y * Math.sin(4 * L * R) - 1.25 * e * e * Math.sin(2 * M * R));
  const utcMin = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60;
  const ha = wrap((utcMin + eqTime + 4 * lon) / 4 - 180 + 180) - 180;
  const sinAlt =
    Math.sin(lat * R) * Math.sin(decl * R) +
    Math.cos(lat * R) * Math.cos(decl * R) * Math.cos(ha * R);
  const alt = Math.asin(sinAlt) / R;
  const az = wrap(
    Math.atan2(
      Math.sin(ha * R),
      Math.cos(ha * R) * Math.sin(lat * R) - Math.tan(decl * R) * Math.cos(lat * R),
    ) / R + 180,
  );
  // 지평선 근처의 대기 굴절
  const refr = alt > -1 ? 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * R) / 60 : 0;
  return { az, alt: alt + refr };
}

export function bearing(from, to) {
  const f1 = from.lat * R, f2 = to.lat * R, dl = (to.lon - from.lon) * R;
  return wrap(
    Math.atan2(
      Math.sin(dl) * Math.cos(f2),
      Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl),
    ) / R,
  );
}

// a에서 b로 가는 가장 짧은 회전 (-180~180, +는 시계 방향)
export const turn = (a, b) => wrap(b - a + 180) - 180;
export { wrap };
