// 十行星黄经：Meeus《Astronomical Algorithms》第 31 章轨道根数 + 开普勒方程 + 日心→地心
// 精度：水金火木土天海 ~1′；冥王星 ~0.1°（Meeus 第 37 章根数）
export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const norm = x => ((x % 360) + 360) % 360;

// a, e, I, L, ϖ(近日点黄经), Ω(升交点黄经) 及各自每儒略世纪变化率
const EL = {
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593,
            0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus:   [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255,
            0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  earth:   [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
            0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  mars:    [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
            0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
            -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn:  [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
            -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  uranus:  [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503,
            -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
            0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  pluto:   [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684,
            -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482]
};

function elements(name, T){
  const e = EL[name];
  return {
    a: e[0] + e[6] * T,
    e: e[1] + e[7] * T,
    I: e[2] + e[8] * T,
    L: e[3] + e[9] * T,
    peri: e[4] + e[10] * T,
    node: e[5] + e[11] * T
  };
}

// 开普勒方程：M = E - e sin E
function kepler(M, ecc){
  let E = M + ecc * Math.sin(M);
  for (let i = 0; i < 12; i++){
    const dE = (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }
  return E;
}

// 日心黄道坐标（J2000 黄道面）
export function helio(name, T){
  const el = elements(name, T);
  const M = norm(el.L - el.peri) * D2R;
  const E = kepler(M, el.e);
  const xp = el.a * (Math.cos(E) - el.e);
  const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const w = (el.peri - el.node) * D2R;
  const I = el.I * D2R;
  const O = el.node * D2R;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O);
  const cI = Math.cos(I), sI = Math.sin(I);
  return {
    x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    z: (sw * sI) * xp + (cw * sI) * yp
  };
}

// 岁差：J2000 黄道 → 当日黄道（黄经增量）
function precession(T){
  return (5029.0966 * T + 1.11113 * T * T) / 3600;
}

// 地心视黄经（度，当日春分点）
export function planetLongitude(name, jd){
  const T = (jd - 2451545) / 36525;
  const E = helio('earth', T);
  const P = helio(name, T);
  const x = P.x - E.x, y = P.y - E.y, z = P.z - E.z;
  const lon = Math.atan2(y, x) * R2D;
  return norm(lon + precession(T));
}

// 是否逆行：前后 0.5 天比较
export function isRetrograde(name, jd){
  const d = 0.5;
  const a = planetLongitude(name, jd - d);
  const b = planetLongitude(name, jd + d);
  return norm(b - a) > 180;
}
