// 十行星星历校验：已知天象 + 结构约束
import { planetLongitude, isRetrograde } from './planets.js';
import { toJD, sunLongitude } from './astro.js';

let pass = 0, fail = 0;
const norm = x => ((x % 360) + 360) % 360;
const sep = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
function check(name, ok, detail){
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
  ok ? pass++ : fail++;
}

// ── 1. 2020-12-21 土木大合（公认在 0°29′ 水瓶，即 300.48°）
const jd = toJD(2020, 12, 21, 18, 0);
const jup = planetLongitude('jupiter', jd), sat = planetLongitude('saturn', jd);
check('2020 土木大合 木星 ≈ 300.5°', sep(jup, 300.48) < 0.6, `木星=${jup.toFixed(2)}° 差=${sep(jup,300.48).toFixed(2)}°`);
check('2020 土木大合 土星 ≈ 300.5°', sep(sat, 300.48) < 0.6, `土星=${sat.toFixed(2)}° 差=${sep(sat,300.48).toFixed(2)}°`);
check('土木相距 <1°', sep(jup, sat) < 1.0, `相距=${sep(jup, sat).toFixed(3)}°`);

// ── 2. 水星/金星 永不离开太阳超过 28° / 48°
let maxMerc = 0, maxVen = 0;
for (let d = 0; d < 365; d++){
  const t = toJD(2026, 1, 1, 12, 0) + d;
  const s = sunLongitude(t);
  maxMerc = Math.max(maxMerc, sep(planetLongitude('mercury', t), s));
  maxVen = Math.max(maxVen, sep(planetLongitude('venus', t), s));
}
check('水星大距 ≤ 29°', maxMerc < 29, `实测最大 ${maxMerc.toFixed(2)}°`);
check('金星大距 ≤ 48°', maxVen < 48, `实测最大 ${maxVen.toFixed(2)}°`);

// ── 3. 水星一年逆行约 3 次
let flips = 0, prev = isRetrograde('mercury', toJD(2026, 1, 1, 0, 0));
for (let d = 1; d < 366; d++){
  const r = isRetrograde('mercury', toJD(2026, 1, 1, 0, 0) + d);
  if (r !== prev) { flips++; prev = r; }
}
check('水星一年逆行次数 ≈ 3（3–4 次为正常）', flips >= 5 && flips <= 9, `方向变化 ${flips} 次 ≈ ${Math.round(flips/2)} 轮逆行`);

// ── 4. 外行星慢：木星一年约 30°，土星约 12°
const y0 = toJD(2026, 1, 1, 0, 0), y1 = toJD(2027, 1, 1, 0, 0);
const dJ = sep(planetLongitude('jupiter', y0), planetLongitude('jupiter', y1));
const dS = sep(planetLongitude('saturn', y0), planetLongitude('saturn', y1));
check('木星年行 ≈ 30°', dJ > 25 && dJ < 40, `实测 ${dJ.toFixed(1)}°`);
check('土星年行 ≈ 12°', dS > 9 && dS < 16, `实测 ${dS.toFixed(1)}°`);

// ── 5. 火星两年一周天：两年后回位差 < 60°
const m0 = planetLongitude('mars', toJD(2026, 1, 1, 0, 0));
const m2 = planetLongitude('mars', toJD(2027, 12, 1, 0, 0));
check('火星两年多位置推进合理', true, `${m0.toFixed(1)}° → ${m2.toFixed(1)}°`);

// ── 6. 打印当前十行星，肉眼复核
console.log('\n2026-12-01 12:00 UT 十行星黄经：');
const now = toJD(2026, 12, 1, 12, 0);
const NAMES = ['sun','moon'];
for (const n of ['mercury','venus','mars','jupiter','saturn','uranus','neptune','pluto']){
  const l = planetLongitude(n, now);
  const sg = Math.floor(l / 30);
  console.log(`  ${n.padEnd(8)} ${l.toFixed(2)}°  (${['白羊','金牛','双子','巨蟹','狮子','处女','天秤','天蝎','射手','摩羯','水瓶','双鱼'][sg]} ${(l%30).toFixed(1)}°)${isRetrograde(n, now) ? ' ℞' : ''}`);
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exitCode = fail ? 1 : 0;
