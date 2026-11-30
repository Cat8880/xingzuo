// 简化天文计算：太阳黄经 / 月亮黄经 / 上升点
// 依据 Meeus《Astronomical Algorithms》低精度公式
// 精度：太阳 ~0.01°，月亮 ~0.3°（够判星座；换座边界日可能差 1 小时）
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
const norm360 = x => ((x % 360) + 360) % 360;

// 公历 UTC → 儒略日
export function toJD(y, mo, d, h = 0, mi = 0) {
  let Y = y, M = mo;
  if (M <= 2) { Y -= 1; M += 12; }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + d + B - 1524.5 + (h + mi / 60) / 24;
}

// 太阳视黄经
export function sunLongitude(jd) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * D2R;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
    + 0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * D2R;
  return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
}

// 月亮黄经（Meeus 47.A 主要项）
export function moonLongitude(jd) {
  const T = (jd - 2451545.0) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T ** 3 / 538841 - T ** 4 / 65194000;
  const D = (297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T ** 3 / 545868 - T ** 4 / 113065000) * D2R;
  const M = (357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T ** 3 / 24490000) * D2R;
  const Mp = (134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T ** 3 / 69699 - T ** 4 / 14712000) * D2R;
  const F = (93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T ** 3 / 3526000 + T ** 4 / 863310000) * D2R;
  let s = 0;
  s += 6.288774 * Math.sin(Mp);
  s += 1.274027 * Math.sin(2 * D - Mp);
  s += 0.658314 * Math.sin(2 * D);
  s += 0.213618 * Math.sin(2 * Mp);
  s += -0.185116 * Math.sin(M);
  s += -0.114332 * Math.sin(2 * F);
  s += 0.058793 * Math.sin(2 * D - 2 * Mp);
  s += 0.057066 * Math.sin(2 * D - M - Mp);
  s += 0.053322 * Math.sin(2 * D + Mp);
  s += 0.045758 * Math.sin(2 * D - M);
  s += -0.040923 * Math.sin(M - Mp);
  s += -0.034720 * Math.sin(D);
  s += -0.030383 * Math.sin(M + Mp);
  s += 0.015327 * Math.sin(2 * D - 2 * F);
  s += -0.012528 * Math.sin(Mp + 2 * F);
  s += 0.010980 * Math.sin(Mp - 2 * F);
  return norm360(Lp + s);
}

// 黄赤交角
export function obliquity(jd) {
  const T = (jd - 2451545.0) / 36525;
  return (23.4392911 - 0.0130042 * T - 1.64e-7 * T * T) * D2R;
}

// 格林尼治平恒星时（度）
export function gmst(jd) {
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
}

// 上升点黄经：φ 纬度、λ0 东经（正）
export function ascendant(jd, latDeg, lonDeg) {
  const eps = obliquity(jd);
  const lst = norm360(gmst(jd) + lonDeg) * D2R;
  const phi = latDeg * D2R;
  const y = Math.cos(lst);
  const x = -(Math.sin(lst) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  return norm360(Math.atan2(y, x) * R2D);
}

// 太阳高度角（用于自检：日出的瞬间，上升点应等于太阳黄经）
export function sunAltitude(jd, latDeg, lonDeg) {
  const eps = obliquity(jd);
  const lam = sunLongitude(jd) * D2R;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam)) * R2D;
  const dec = Math.asin(Math.sin(lam) * Math.sin(eps)) * R2D;
  const H = (norm360(gmst(jd) + lonDeg) - ra) * D2R;
  const phi = latDeg * D2R, d = dec * D2R;
  return Math.asin(Math.sin(phi) * Math.sin(d) + Math.cos(phi) * Math.cos(d) * Math.cos(H)) * R2D;
}

// 黄经 → 星座序号（0=白羊）与度数
export const SIGNS_KEYS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
export const SIGN_NAMES = ['白羊座','金牛座','双子座','巨蟹座','狮子座','处女座','天秤座','天蝎座','射手座','摩羯座','水瓶座','双鱼座'];
export function signOfLongitude(lon) {
  const l = norm360(lon);
  const idx = Math.floor(l / 30) % 12;
  const deg = l - idx * 30;
  return { idx, key: SIGNS_KEYS[idx], name: SIGN_NAMES[idx], deg, degInt: Math.floor(deg), min: Math.floor((deg % 1) * 60) };
}
