// Desenhos que se mexem sozinhos: células, veios, curvas de nível, espelho em
// gomos, tinta escorrendo, falha e blocos que se partem. Cada um devolve o tom
// (0 a 1) de um ponto; x e y contam do centro, em lados menores da imagem.
// Só conta, sem `document`: roda na página, no worker e no SVG.

/** [chave, mín, máx, padrão, unidade, valor ao ligar]. Sem o último, não desliga. */
export const LIVE_KNOBS = {
  cells: [
    ['vCells', 2, 60, 8, ''],
    ['vCellGap', 0, 100, 30, '%', 30],
    ['vCellFlat', 0, 100, 0, '%', 100],
    ['vCellWalk', 0, 135, 100, '%', 100],
  ],
  veins: [
    ['vVeins', 1, 40, 4, ''],
    ['vVeinThin', 1, 100, 45, '%'],
    ['vVeinLong', 0, 100, 40, '%', 40],
  ],
  level: [
    ['vLvSize', 1, 40, 3, ''],
    ['vLvLines', 1, 60, 7, ''],
    ['vLvThin', 0, 100, 0, '%', 50],
  ],
  mirror: [
    ['vMirSides', 2, 40, 8, ''],
    ['vMirMany', 1, 40, 5, ''],
    ['vMirHard', 0, 100, 100, '%', 100],
    ['vMirSpin', -100, 100, 30, '%', 30],
  ],
  drip: [
    ['vDripCols', 3, 240, 44, ''],
    ['vDripMany', 1, 20, 2, ''],
    ['vDripLong', 0, 300, 110, '%', 110],
    ['vDripSoft', 0, 100, 0, '%', 60],
  ],
  glitch: [
    ['vGlMany', 1, 40, 3, ''],
    ['vGlRows', 2, 200, 44, ''],
    ['vGlShift', 0, 300, 90, '%', 90],
    ['vGlHits', 0, 100, 45, '%', 45],
    ['vGlRate', 1, 24, 5, '/s'],
  ],
  split: [
    ['vSpBig', 1, 16, 3, ''],
    ['vSpDeep', 0, 7, 4, '', 4],
    ['vSpHow', 0, 100, 55, '%', 55],
    ['vSpLoose', 0, 100, 55, '%', 55],
  ],
};
export const LIVE = Object.keys(LIVE_KNOBS);

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const step = (a, b, v) => ease(clamp((v - a) / (b - a)));
function hash(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 0x2c1b3c6d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function noise(x, y, z, s) {
  const [a, b, c] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [ease(x - a), ease(y - b), ease(z - c)];
  const flat = (k) => lerp(lerp(hash(a, b, k), hash(a + 1, b, k), u), lerp(hash(a, b + 1, k), hash(a + 1, b + 1, k), u), v);
  return lerp(flat(c * 31 + s), flat((c + 1) * 31 + s), w);
}
// duas ou três camadas bastam: aqui o desenho é limpo, não granulado
function fbm(x, y, z, s, n = 3) {
  let [sum, all, amp] = [0, 0, 1];
  for (let i = 0; i < n; i++) {
    sum += amp * noise(x, y, z, s + i * 17);
    all += amp;
    amp *= 0.5;
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 3.7;
  }
  return sum / all;
}
/** O ponto mais perto e o segundo: [distância, distância até a divisa, sorteio dele]. */
function nearest(x, y, t, s, walk) {
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  let [d1, d2, who] = [9, 9, 0];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const [a, b] = [hash(cx + i, cy + j, s), hash(cx + i, cy + j, s + 5)];
    const px = cx + i + 0.5 + (a - 0.5) * 0.55 + Math.sin(t * (0.5 + b) + a * TAU) * 0.22 * walk;
    const py = cy + j + 0.5 + (b - 0.5) * 0.55 + Math.cos(t * (0.5 + a) + b * TAU) * 0.22 * walk;
    const d = Math.hypot(px - x, py - y);
    if (d < d1) (d2 = d1), (d1 = d), (who = hash(cx + i, cy + j, s + 9));
    else if (d < d2) d2 = d;
  }
  return [d1, d2 - d1, who];
}

const TONE_OF = {
  cells(x, y, o, t, s) {
    const k = o.vCells;
    const [d, edge, who] = nearest(x * k, y * k, t * 0.7, s, Math.min(1.35, o.vCellWalk / 100) * 1);
    const body = lerp(clamp(1.12 - d * 1.35), 0.22 + who * 0.78, o.vCellFlat / 100);
    const gap = o.vCellGap / 100;
    return gap ? body * step(gap * 0.28, gap * 0.28 + 0.06 + gap * 0.16, edge) : body;
  },
  veins(x, y, o, t, s, along, across) {
    const k = o.vVeins * 0.75;
    const thin = 1 - o.vVeinLong / 118;
    const [u, v] = [along * k * thin, across * k];
    const wx = fbm(u + 3.1, v, t * 0.16, s, 2) - 0.5;
    const n = fbm(u + wx * 2.2, v + wx * 1.6, t * 0.22, s + 3);
    return clamp(1 - Math.abs(n - 0.5) * lerp(2.2, 26, (o.vVeinThin / 100) ** 1.6));
  },
  level(x, y, o, t, s) {
    const k = o.vLvSize * 0.8;
    const n = fbm(x * k, y * k, t * 0.14, s, 2);
    const w = 0.5 + 0.5 * Math.cos(TAU * (n * o.vLvLines * 1.3 - t * 0.12));
    return o.vLvThin ? w ** lerp(1, 14, o.vLvThin / 100) : w;
  },
  mirror(x, y, o, t, s, along, across) {
    const wedge = TAU / o.vMirSides;
    const r = Math.hypot(x, y);
    let th = Math.atan2(across, along) + t * (o.vMirSpin / 100) * 0.35;
    th = Math.abs((((th % wedge) + wedge) % wedge) - wedge / 2);
    const k = o.vMirMany * 1.3;
    const [u, v] = [Math.cos(th) * r * k - t * 0.16, Math.sin(th) * r * k + t * 0.07];
    const hard = o.vMirHard / 100;
    const [, edge, who] = hard ? nearest(u, v, t * 0.4, s, 0.8) : [0, 0, 0];
    const soft = hard < 1 ? 0.5 + 0.5 * Math.cos(TAU * fbm(u * 0.8, v * 0.8, t * 0.12, s, 2) * 2.4) : 0;
    return lerp(soft, (0.2 + who * 0.8) * step(0.03, 0.09, edge), hard);
  },
  drip(x, y, o, t, s, along, across) {
    const c = across * o.vDripCols;
    const i = Math.floor(c);
    const a = hash(i, 3, s);
    // macio: o fio vizinho puxa este
    const len = o.vDripSoft ? lerp(a, lerp(a, hash(i + 1, 3, s), ease(c - i)), o.vDripSoft / 100) : a;
    const wide = noise(across * 3.1, 7.3, 0.5, s + 2) - 0.5;
    const beat = Math.sin(t * (0.3 + a * 0.5) + a * TAU) * 0.06;
    const q = (along + 0.5) * o.vDripMany - (len * len * 0.55 + wide * 0.5 + beat) * (o.vDripLong / 100) * Math.sqrt(o.vDripMany) - t * 0.16;
    const f = q - Math.floor(q);
    // a ponta é cortada, o rastro some pra trás
    return f < 0.97 ? f / 0.97 : 1 - (f - 0.97) / 0.03;
  },
  glitch(x, y, o, t, s, along, across) {
    const tick = Math.floor(t * o.vGlRate);
    const row = Math.floor((across + 2) * o.vGlRows);
    const wide = Math.floor((across + 2) * Math.max(1, o.vGlRows / 7));
    const hit = o.vGlHits / 100;
    // a faixa larga segura o defeito mais tempo que a fina
    const slow = Math.floor(tick / 3);
    let push = 0;
    if (hash(wide, slow, s + 1) < hit) push += hash(wide, slow, s + 2) - 0.5;
    if (hash(row, tick, s + 3) < hit) push += (hash(row, tick, s + 4) - 0.5) * 0.6;
    push *= (o.vGlShift / 100) * 1.1;
    const k = o.vGlMany * 0.8;
    const u = (along + push) * k;
    const n = fbm(u, across * k, t * 0.18, s + 6);
    return clamp(0.5 + (n - 0.5) * 3.1 + (push ? (hash(wide, slow, s + 8) - 0.5) * 0.35 : 0));
  },
  split(x, y, o, t, s) {
    let k = o.vSpBig;
    let [i, j] = [0, 0];
    let deep = 0;
    // o noise quase nunca passa de 0,86 nem desce de 0,05: a barra inteira cai dentro disso
    const how = o.vSpHow / 100;
    const gate = how ? 0.86 - how * 0.75 - Math.max(0, how - 0.8) * 0.6 : 2;
    for (; ; deep++) {
      i = Math.floor((x + 4) * k);
      j = Math.floor((y + 4) * k);
      if (deep >= o.vSpDeep) break;
      const on = noise((i + 0.5) / k * 2.3, (j + 0.5) / k * 2.3, t * 0.3 + deep * 3, s + deep);
      if (on < gate + deep * 0.03 * (1 - how)) break;
      k *= 2;
    }
    const [u, v] = [(i + 0.5) / k, (j + 0.5) / k];
    const flow = clamp(0.5 + (fbm(u * 1.9, v * 1.9, t * 0.2, s + 40, 2) - 0.5) * 2.8);
    return lerp(flow, hash(i, j, s + deep * 7), o.vSpLoose / 100);
  },
};

/** `bend` é a mão que entorta (Turbulência). */
export function liveTone(form, x, y, o, time, bend = 0) {
  const a = (o.direction * Math.PI) / 180;
  const [u, v] = [x + bend, y - bend];
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return TONE_OF[form](u, v, o, time, (o.seed || 0) % 9973, u * c + v * s, v * c - u * s);
}
