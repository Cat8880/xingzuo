// 天文计算校验：Meeus 算例 + 内部一致性
import { toJD, sunLongitude, moonLongitude, ascendant, sunAltitude, signOfLongitude } from './astro.js';

let pass = 0, fail = 0;
function check(name, got, want, tol) {
  const ok = Math.abs(got - want) <= tol;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  got=${got.toFixed(4)}  want=${want}  tol=${tol}`);
  ok ? pass++ : fail++;
}

// ── 1. Meeus 例 25.b：1992-10-13 0h TD，太阳视黄经 199.90895°
check('太阳黄经 1992-10-13', sunLongitude(toJD(1992, 10, 13, 0, 0)), 199.90895, 0.02);

// ── 2. Meeus 例 47.a：1992-04-12 0h TD，月亮视黄经 133.162655°
check('月亮黄经 1992-04-12', moonLongitude(toJD(1992, 4, 12, 0, 0)), 133.162655, 0.35);

// ── 3. 木星…跳过；春分点：太阳应 ≈ 0°
check('春分 2026-03-20 14:46UT', sunLongitude(toJD(2026, 3, 20, 14, 46)), 0, 0.05);

// ── 4. 上升点自检：找到「上升点 = 太阳黄经」的时刻，此时太阳应在地平线（高度≈0）
function wrap180(x) { return ((x + 540) % 360) - 180; }
function sunriseConsistency(date, lat, lon) {
  const jd0 = toJD(date[0], date[1], date[2], 0, 0);
  const f = t => wrap180(ascendant(t, lat, lon) - sunLongitude(t));
  // 粗扫 5 分钟，找符号变化点
  let prevT = jd0, prevF = f(jd0), lo = null, hi = null;
  for (let k = 1; k <= 288; k++) {
    const t = jd0 + k * (5 / 1440), v = f(t);
    if ((prevF < 0) !== (v < 0) && Math.abs(prevF) < 170 && Math.abs(v) < 170) { lo = prevT; hi = t; break; } // 跳过日落处 ±180 的跳变
    prevT = t; prevF = v;
  }
  if (lo === null) return { diff: NaN, alt: NaN };
  // 二分到秒级
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if ((f(lo) < 0) !== (f(mid) < 0)) hi = mid; else lo = mid;
  }
  const t = (lo + hi) / 2;
  return { diff: Math.abs(f(t)), alt: sunAltitude(t, lat, lon) };
}
for (const [label, date, lat, lon] of [
  ['北京 2026-06-21', [2026, 6, 21], 39.90, 116.41],
  ['石狮 2026-12-01', [2026, 12, 1], 24.73, 118.65],
  ['悉尼 2026-09-15', [2026, 9, 15], -33.87, 151.21],
  ['赤道 2026-03-01', [2026, 3, 1], 0, 100],
]) {
  const r = sunriseConsistency(date, lat, lon);
  const ok = r.diff < 0.01 && Math.abs(r.alt) < 0.05;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  上升点-太阳黄经差=${r.diff.toFixed(4)}°  该时刻太阳高度=${r.alt.toFixed(3)}°`);
  ok ? pass++ : fail++;
}

// ── 5. 星座归属：太阳在已知日期的星座
const cases = [
  [[2026, 11, 28], 'sagittarius'], [[2026, 12, 1], 'sagittarius'],
  [[2026, 3, 21], 'aries'], [[2026, 6, 22], 'cancer'], [[2026, 1, 20], 'aquarius'],
];
for (const [d, want] of cases) {
  const s = signOfLongitude(sunLongitude(toJD(d[0], d[1], d[2], 12, 0)));
  const ok = s.key === want;
  console.log(`${ok ? 'PASS' : 'FAIL'}  太阳星座 ${d.join('-')} 12:00UT → ${s.name}（期望 ${want}）`);
  ok ? pass++ : fail++;
}

// ── 6. 月亮一天走约 13.2°
const d1 = toJD(2026, 11, 28, 12, 0), d2 = toJD(2026, 11, 29, 12, 0);
const drift = ((moonLongitude(d2) - moonLongitude(d1) + 540) % 360) - 180;
console.log(`INFO  月亮日行 ${drift.toFixed(2)}°（应 11–15°）`);
drift > 11 && drift < 15 ? pass++ : fail++;

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exitCode = fail ? 1 : 0;
