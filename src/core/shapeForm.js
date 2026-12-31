// Cada forma do catálogo com os próprios ajustes: pontas da estrela, furo do
// anel, espessura da cruz, e em todas tamanho, giro, cantos, contorno, cópias.
// A forma vira um caminho de linhas e curvas numa caixa de 1000, e o mesmo
// caminho serve pro canvas, pro SVG e pra imagem que os shaders leem.
const U = 1000;
const TAU = Math.PI * 2;

// de todas: [mín, máx, padrão]
export const FORM = {
  size: [5, 400, 100],
  wide: [5, 400, 100],
  tall: [5, 400, 100],
  turn: [-180, 180, 0],
  skew: [-75, 75, 0],
  x: [-100, 100, 0],
  y: [-100, 100, 0],
  round: [0, 100, 0],
  fat: [0, 100, 0],
  line: [0, 100, 0],
  copies: [1, 16, 1],
  fan: [0, 360, 0],
  step: [0, 95, 0],
  apart: [-100, 100, 0],
  see: [5, 100, 100],
  often: [1, 12, 1],
};
// só daquela forma
export const PARTS = {
  square: { sides: [3, 16, 4], pinch: [-100, 100, 0] },
  disc: { slice: [5, 100, 100], hole: [0, 95, 0] },
  triangle: { tip: [0, 100, 0], notch: [0, 95, 0] },
  diamond: { pinch: [-100, 100, 0], waist: [0, 100, 50] },
  cornerNotch: { cut: [2, 100, 50], pinch: [-100, 100, 0] },
  quarterCircle: { hole: [0, 95, 0], rings: [1, 12, 1] },
  quarterCircleInverse: { cut: [10, 100, 100] },
  circle: { cut: [5, 100, 100] },
  prism: { cut: [5, 100, 100], sides: [3, 16, 4] },
  ring: { thick: [2, 100, 44], rings: [1, 10, 1] },
  asterisk: { arms: [2, 24, 6], thick: [2, 100, 20], flare: [0, 100, 40] },
  burst: { arms: [3, 40, 8], deep: [2, 96, 32], swirl: [-100, 100, 0] },
  sparkle: { arms: [2, 16, 4], deep: [5, 99, 69], swirl: [-100, 100, 0] },
  dot: { cut: [4, 100, 44] },
  cross: { thick: [2, 100, 32], arms: [3, 12, 4] },
  diagonalCross: { thick: [2, 100, 20] },
  bowtie: { waist: [0, 95, 0], pinch: [-100, 100, 0] },
  lens: { open: [5, 160, 100], hole: [0, 95, 0] },
  hourglass: { deep: [5, 200, 100] },
  twinPeaks: { arms: [1, 12, 2], tip: [0, 100, 50], deep: [5, 100, 100] },
  stripes: { bars: [1, 24, 4], thick: [4, 96, 50], grow: [-100, 100, 0] },
  stairs: { steps: [2, 16, 4] },
  checker: { cells: [2, 14, 4] },
  halftone: { cells: [1, 14, 5], thick: [10, 100, 80], grow: [-100, 100, 75] },
  terrazzo: { pieces: [3, 80, 22], thick: [15, 100, 96], mix: [1, 60, 1] },
  waves: { bars: [1, 12, 3], thick: [5, 95, 50], deep: [0, 100, 45] },
  arch: { rings: [1, 10, 3], thick: [5, 100, 55] },
  leafs: { arms: [1, 8, 2], thick: [10, 180, 100] },
  moon: { cut: [5, 95, 45], thick: [20, 100, 78] },
  clover: { thick: [30, 100, 100], hole: [0, 100, 0] },
  scales: { cells: [1, 10, 3], thick: [20, 100, 94] },
  pills: { bars: [1, 12, 3], thick: [20, 100, 84], mix: [1, 60, 4] },
  zigzag: { bars: [1, 12, 3], thick: [5, 95, 50], deep: [0, 100, 60], steps: [1, 12, 2] },
  drop: { hole: [0, 95, 0], pinch: [-100, 100, 0] },
};
// os símbolos do Dataviz que não são do catálogo: o que dá sem mexer no traço
export const PLAIN = ['size', 'wide', 'tall', 'turn', 'skew', 'x', 'y', 'copies', 'fan', 'step', 'apart', 'see'];
const ORIENTED = new Set(['triangle', 'cornerNotch', 'quarterCircle', 'quarterCircleInverse', 'stripes', 'stairs', 'halftone', 'terrazzo', 'waves', 'arch', 'leafs', 'moon', 'pills', 'scales', 'zigzag', 'drop']);
const QUARTERS = { tl: 0, tr: 1, br: 2, bl: 3 };

export const formRange = (key, k) => PARTS[key]?.[k] || FORM[k];
export const formValue = (key, form, k) => form?.[k] ?? formRange(key, k)?.[2];
/** Os ajustes que aquela forma aceita, os dela primeiro. */
export const formKeys = (key) => (PARTS[key] ? [...Object.keys(PARTS[key]), ...Object.keys(FORM)] : key.startsWith('f:') ? [...PLAIN, 'often'] : PLAIN);

/** De link, preset ou histórico: só o que mudou, dentro da faixa. */
export function cleanForms(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, form] of Object.entries(raw).slice(0, 80)) {
    if (!/^(?:[a-zA-Z]{2,24}|custom:\d{1,7}|s:[a-z]{2,8}\d?|f:[a-z]{2,8})$/.test(key) || !form || typeof form !== 'object') continue;
    const mine = {};
    for (const k of formKeys(key)) {
      const v = form[k];
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      const [min, max, def] = formRange(key, k);
      const n = Math.round(Math.min(max, Math.max(min, v)));
      if (n !== def) mine[k] = n;
    }
    if (Object.keys(mine).length) out[key] = mine;
  }
  return out;
}

// quem está em uso agora: a página lê do estado, o worker recebe pronto
let read = () => null;
let held = null;
let stamp = '';
let bound = false;
export const bindForms = (get) => ((bound = true), (read = get));
export const useForms = (forms) => {
  if (!bound) read = () => forms || null;
};
export function formsNow() {
  const now = read();
  if (now !== held) {
    held = now;
    stamp = now && Object.keys(now).length ? JSON.stringify(now) : '';
    if (made.size > 600) made.clear();
  }
  return now;
}
/** Muda quando alguma forma muda: serve de chave pra quem guarda desenho pronto. */
export const formsKey = () => (formsNow(), stamp);
/** A lista com cada forma repetida o tanto que ela aparece. */
export function oftenPool(pool) {
  const f = formsNow();
  if (!f || !pool.some((k) => f[k]?.often > 1)) return pool;
  return pool.flatMap((k) => Array(f[k]?.often || 1).fill(k));
}

// --- caminhos ---------------------------------------------------------------
const pen = () => {
  const subs = [];
  let s = null;
  const p = {
    subs,
    m: (x, y) => (subs.push((s = { x, y, segs: [], shut: false })), p),
    l: (x, y) => (s.segs.push([x, y]), p),
    c: (a, b, c, d, x, y) => (s.segs.push([a, b, c, d, x, y]), p),
    z: () => ((s.shut = true), p),
    arc(cx, cy, rx, ry, a0, a1) {
      const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (TAU / 4) - 1e-9));
      const st = (a1 - a0) / n;
      const k = (4 / 3) * Math.tan(st / 4);
      const at = (a) => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
      const [x0, y0] = at(a0);
      if (!s || s.shut) p.m(x0, y0);
      else {
        const last = s.segs.at(-1)?.slice(-2) || [s.x, s.y];
        if (Math.hypot(last[0] - x0, last[1] - y0) > 0.01) p.l(x0, y0);
      }
      for (let i = 0; i < n; i++) {
        const a = a0 + i * st;
        const b = a + st;
        const [x1, y1] = at(b);
        p.c(cx + rx * (Math.cos(a) - k * Math.sin(a)), cy + ry * (Math.sin(a) + k * Math.cos(a)), cx + rx * (Math.cos(b) + k * Math.sin(b)), cy + ry * (Math.sin(b) - k * Math.cos(b)), x1, y1);
      }
      return p;
    },
    poly: (list) => (list.forEach(([x, y], i) => (i ? p.l(x, y) : p.m(x, y))), p.z()),
    /** Polígono com os lados puxados pra dentro (positivo) ou pra fora. */
    bent(list, pinch, cx = U / 2, cy = U / 2) {
      if (!pinch) return p.poly(list);
      p.m(...list[0]);
      list.forEach((a, i) => {
        const b = list[(i + 1) % list.length];
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        const qx = mx + (cx - mx) * pinch;
        const qy = my + (cy - my) * pinch;
        p.c(a[0] + (qx - a[0]) * 0.667, a[1] + (qy - a[1]) * 0.667, b[0] + (qx - b[0]) * 0.667, b[1] + (qy - b[1]) * 0.667, ...b);
      });
      return p.z();
    },
  };
  return p;
};
const box = (t = 0) => [[t, t], [U - t, t], [U - t, U - t], [t, U - t]];
/** Lados iguais. 4 dá o quadrado da casa inteira; os outros cabem nela. */
const sided = (n, r = U / 2, flip = 0) => Array.from({ length: n }, (_, i) => {
  const a = -TAU / 4 + (TAU * (i + flip)) / n;
  return [U / 2 + r * Math.cos(a), U / 2 + r * Math.sin(a)];
});
const star = (n, inner, swirl = 0, r = U / 2) => Array.from({ length: n * 2 }, (_, i) => {
  const a = -TAU / 4 + (Math.PI * (i + (i % 2 ? swirl : 0))) / n;
  const q = i % 2 ? r * inner : r;
  return [U / 2 + q * Math.cos(a), U / 2 + q * Math.sin(a)];
});
const ASTER = [[12.5, 9.72827], [35, 38.7283], [0.5, 34.7283], [0.5, 52.2283], [35, 46.7283], [12.5, 76.2283], [27.5, 84.7283], [41.5, 51.2283], [57.5, 84.7283], [72, 76.2283], [48, 46.7283], [85, 52.2283], [85, 34.7283], [48, 38.7283], [72, 9.72827], [57.5, 0.728271], [42.5, 34.7283], [27.5, 0.728271]];
/** Braços que saem do meio, num contorno só. */
function spokes(n, half, tip, r, from = -TAU / 4) {
  const list = [];
  // onde dois braços vizinhos se encontram
  const near = half / Math.max(0.05, Math.sin(Math.PI / n));
  for (let i = 0; i < n; i++) {
    const a = from + (TAU * i) / n;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const b = a + Math.PI / n;
    list.push([U / 2 + c * r + s * tip, U / 2 + s * r - c * tip], [U / 2 + c * r - s * tip, U / 2 + s * r + c * tip], [U / 2 + Math.cos(b) * Math.min(near, r), U / 2 + Math.sin(b) * Math.min(near, r)]);
  }
  return list;
}
const H = U / 2;
const DRAW = {
  square: (v) => pen().bent(v('sides') === 4 ? box() : sided(v('sides')), v('pinch') / 100),
  disc(v) {
    const p = pen();
    const h = (v('hole') / 100) * H;
    if (v('slice') >= 100) {
      p.arc(H, H, H, H, 0, TAU).z();
      if (h) p.arc(H, H, h, h, 0, TAU).z();
      return p;
    }
    const a1 = (v('slice') / 100) * TAU - TAU / 4;
    p.arc(H, H, H, H, -TAU / 4, a1);
    if (h) p.arc(H, H, h, h, a1, -TAU / 4);
    else p.l(H, H);
    return p.z();
  },
  triangle(v) {
    // a ponta corre da esquerda pra direita; o entalhe entra pelo lado reto
    const tip = [v('tip') * 10, U];
    const n = v('notch') / 100;
    const list = [[0, 0]];
    if (n) list.push([H + (tip[0] - H) * n * 0.6, U * n * 0.9]);
    return pen().poly([...list, [U, 0], tip]);
  },
  diamond(v) {
    const w = v('waist') * 10;
    return pen().bent([[H, 0], [U, w], [H, U], [0, w]], v('pinch') / 100);
  },
  cornerNotch(v) {
    const c = v('cut') * 10;
    const p = pen();
    const b = v('pinch') / 100;
    if (c >= U) return p.poly([[U, 0], [U, U], [0, U]]);
    p.m(c, 0).l(U, 0).l(U, U).l(0, U).l(0, c);
    if (b) p.c(c * 0.33 * (1 + b), c * 0.67 * (1 + b), c * 0.67 * (1 + b), c * 0.33 * (1 + b), c, 0);
    return p.z();
  },
  quarterCircle(v) {
    const p = pen();
    const n = v('rings');
    const h = v('hole') / 100;
    for (let i = 0; i < n; i++) {
      const r = (U * (n - i)) / n;
      const gap = n > 1 ? Math.max(h, 0.5) : h;
      const q = n > 1 ? r - (U / n) * (1 - gap) : r * h;
      p.m(r, 0).arc(0, 0, r, r, 0, TAU / 4);
      if (q > 0.5) p.l(0, q).arc(0, 0, q, q, TAU / 4, 0);
      else p.l(0, 0);
      p.z();
    }
    return p;
  },
  quarterCircleInverse(v) {
    const r = v('cut') * 10;
    const p = pen().m(r, 0);
    if (r < U) p.l(U, 0);
    p.l(U, U);
    if (r < U) p.l(0, U);
    return p.l(0, r).arc(0, 0, r, r, TAU / 4, 0).z();
  },
  circle: (v) => pen().poly(box()).arc(H, H, v('cut') * 5, v('cut') * 5, 0, TAU).z(),
  prism: (v) => pen().poly(box()).poly(sided(v('sides'), v('cut') * 5)),
  ring(v) {
    const p = pen();
    const n = v('rings');
    const slot = H / n;
    for (let i = 0; i < n; i++) {
      p.poly(box(i * slot));
      const t = i * slot + (v('thick') / 100) * slot;
      if (t < H - 0.5) p.poly(box(t));
    }
    return p;
  },
  asterisk(v) {
    if (v('arms') === 6 && v('thick') === 20 && v('flare') === 40) return pen().poly(ASTER.map(([x, y]) => [(x * U) / 86, (y * U) / 86]));
    const half = (v('thick') / 100) * 230;
    return pen().poly(spokes(v('arms'), half, half * (1 + (v('flare') / 100) * 3), U * 0.49));
  },
  burst: (v) => pen().poly(star(v('arms'), 1 - v('deep') / 100, (v('swirl') / 100) * 0.95)),
  sparkle(v) {
    const n = v('arms');
    const list = star(n, 1 - v('deep') / 100, v('swirl') / 100);
    const p = pen().m(...list[0]);
    for (let i = 0; i < n; i++) {
      const q = list[i * 2 + 1];
      p.c(...q, ...q, ...list[(i * 2 + 2) % list.length]);
    }
    return p.z();
  },
  dot: (v) => pen().arc(H, H, v('cut') * 5, v('cut') * 5, 0, TAU).z(),
  cross(v) {
    const half = v('thick') * 5;
    if (v('arms') === 4) {
      if (half >= H) return pen().poly(box());
      const [a, b] = [H - half, H + half];
      return pen().poly([[a, 0], [b, 0], [b, a], [U, a], [U, b], [b, b], [b, U], [a, U], [a, b], [0, b], [0, a], [a, a]]);
    }
    return pen().poly(spokes(v('arms'), Math.min(half, 460), Math.min(half, 460), H));
  },
  diagonalCross(v) {
    // a ponta do braço encosta no canto da casa
    const w = (v('thick') / 100) * U;
    const e = w / Math.SQRT2;
    if (w > U * 0.98) return pen().poly(sided(4));
    return pen().poly([[e, 0], [H, H - e], [U - e, 0], [U, e], [H + e, H], [U, U - e], [U - e, U], [H, H + e], [e, U], [0, U - e], [H - e, H], [0, e]]);
  },
  bowtie(v) {
    const w = v('waist') * 5;
    const b = v('pinch') / 100;
    const side = (p, x0, y0, x1, y1) => {
      const k = b * 0.5 * U * (x0 + x1 < U ? 1 : -1);
      return b ? p.c(x0 + (x1 - x0) * 0.33 + k * 0.5, y0 + (y1 - y0) * 0.33, x0 + (x1 - x0) * 0.67 + k * 0.5, y0 + (y1 - y0) * 0.67, x1, y1) : p.l(x1, y1);
    };
    const p = pen().m(0, 0).l(U, 0);
    side(p, U, 0, H + w, H);
    side(p, H + w, H, U, U);
    p.l(0, U);
    side(p, 0, U, H - w, H);
    side(p, H - w, H, 0, 0);
    return p.z();
  },
  lens(v) {
    const p = pen();
    const eye = (k) => {
      const o = (v('open') / 100) * 0.5523 * U * k;
      const [a, b] = [H - H * k, H + H * k];
      p.m(a, a).c(a + o, a, b, b - o, b, b).c(b - o, b, a, a + o, a, a).z();
    };
    eye(1);
    if (v('hole')) eye(v('hole') / 100);
    return p;
  },
  hourglass(v) {
    const h = (v('deep') / 100) * H;
    return pen().m(0, 0).l(U, 0).arc(H, 0, H, h, 0, Math.PI).z().m(U, U).l(0, U).arc(H, U, H, h, Math.PI, TAU).z();
  },
  twinPeaks(v) {
    const p = pen();
    const n = v('arms');
    const w = U / n;
    for (let i = 0; i < n; i++) p.poly([[i * w, U], [(i + v('tip') / 100) * w, U - v('deep') * 10], [(i + 1) * w, U]]);
    return p;
  },
  // cada listra no meio da vaga dela: encostadas, as casas continuam o ritmo
  stripes(v) {
    const p = pen();
    const n = v('bars');
    const w = U / n;
    for (let i = 0; i < n; i++) {
      const t = (w * Math.min(1, Math.max(0.03, (v('thick') / 100) * (1 + (v('grow') / 100) * ((2 * i + 1) / n - 1))))) / 2;
      const m = (i + 0.5) * w;
      p.poly([[m - t, 0], [m + t, 0], [m + t, U], [m - t, U]]);
    }
    return p;
  },
  stairs(v) {
    const n = v('steps');
    const w = U / n;
    const list = [[0, 0], [U, 0]];
    for (let i = 0; i < n; i++) list.push([U - i * w, (i + 1) * w], [U - (i + 1) * w, (i + 1) * w]);
    return pen().poly(list);
  },
  checker(v) {
    const p = pen();
    const n = v('cells');
    const w = U / n;
    for (let j = 0; j < n; j++) for (let i = j % 2; i < n; i += 2) p.poly([[i * w, j * w], [(i + 1) * w, j * w], [(i + 1) * w, (j + 1) * w], [i * w, (j + 1) * w]]);
    return p;
  },
  halftone(v) {
    const p = pen();
    const n = v('cells');
    const w = U / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const r = (w / 2) * Math.min(1, Math.max(0.06, (v('thick') / 100) * (1 + (v('grow') / 100) * ((2 * j + 1) / n - 1))));
      p.arc((i + 0.5) * w, (j + 0.5) * w, r, r, 0, TAU).z();
    }
    return p;
  },
  // pedra moída: cacos de tamanhos diferentes que nunca se encostam
  terrazzo(v) {
    const p = pen();
    let s = v('mix') * 7919 + 13;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5; i++) rnd();
    const at = [];
    for (let i = 0; i < v('pieces'); i++) {
      let best = null;
      // o caco ocupa o maior vão que achou, até um teto que muda de um pro outro
      const most = (U * (0.34 + 0.5 * rnd())) / Math.sqrt(v('pieces'));
      for (let t = 0; t < 40; t++) {
        const [x, y] = [rnd() * U, rnd() * U];
        const free = at.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - y) - q[2]), Math.min(x, y, U - x, U - y));
        const r = Math.min(free, most);
        if (!best || r > best[2]) best = [x, y, r];
      }
      if (best[2] > 4) at.push(best);
    }
    at.forEach(([x, y, room]) => {
      const n = 4 + Math.floor(rnd() * 3);
      const from = rnd() * TAU;
      const r = room * (v('thick') / 100);
      p.poly(Array.from({ length: n }, (_, k) => {
        const a = from + ((k + (rnd() - 0.5) * 0.55) / n) * TAU;
        const q = r * (0.72 + 0.28 * rnd());
        return [x + q * Math.cos(a), y + q * Math.sin(a)];
      }));
    });
    return p;
  },
  waves(v) {
    const p = pen();
    const n = v('bars');
    const h = v('deep') * 2.6;
    const w = (U - 2 * h) / n;
    const t = (w * v('thick')) / 200;
    const N = 8;
    const y = (u) => h * Math.sin(u * TAU);
    const d = (u) => (h * TAU * Math.cos(u * TAU)) / N / 3;
    for (let i = 0; i < n; i++) {
      const m = h + (i + 0.5) * w;
      p.m(0, m - t);
      for (let k = 0; k < N; k++) p.c(((k + 1 / 3) * U) / N, m - t + y(k / N) + d(k / N), ((k + 2 / 3) * U) / N, m - t + y((k + 1) / N) - d((k + 1) / N), ((k + 1) * U) / N, m - t + y((k + 1) / N));
      p.l(U, m + t);
      for (let k = N; k > 0; k--) p.c(((k - 1 / 3) * U) / N, m + t + y(k / N) - d(k / N), ((k - 2 / 3) * U) / N, m + t + y((k - 1) / N) + d((k - 1) / N), ((k - 1) * U) / N, m + t + y((k - 1) / N));
      p.z();
    }
    return p;
  },
  arch(v) {
    const p = pen();
    const n = v('rings');
    for (let i = 0; i < n; i++) {
      const r = (H * (n - i)) / n;
      const q = r - (H / n) * (v('thick') / 100);
      p.m(H - r, U).l(H - r, H).arc(H, H, r, r, Math.PI, TAU).l(H + r, U);
      if (q > 0.5) p.l(H + q, U).l(H + q, H).arc(H, H, q, q, TAU, Math.PI).l(H - q, U);
      p.z();
    }
    return p;
  },
  // pares de folha saindo do mesmo caule, de baixo pra cima
  leafs(v) {
    const p = pen();
    const n = v('arms');
    const h = U / n;
    const o = Math.min(0.98, (v('thick') / 100) * 0.55);
    for (let i = 0; i < n; i++) for (const x of [0, U]) {
      const [y0, y1] = [i * h, (i + 1) * h];
      p.m(H, y1).c(H + (x - H) * o, y1, x, y0 + h * o, x, y0).c(x + (H - x) * o, y0, H, y1 - h * o, H, y1).z();
    }
    return p;
  },
  moon(v) {
    const r = (H * v('thick')) / 100 / 0.78 * 0.92;
    const d = (v('cut') / 100) * H * 1.1;
    const x = (d * d + H * H - r * r) / (2 * d);
    // o corte cabe inteiro dentro: vira um disco com furo
    if (Math.abs(x) >= H) return pen().arc(H, H, H, H, 0, TAU).z().arc(H + Math.min(d, H - r), H, r, r, 0, TAU).z();
    const a = Math.acos(x / H);
    const b = Math.acos((x - d) / r);
    return pen().arc(H, H, H, H, a, TAU - a).arc(H + d, H, r, r, TAU - b, b).z();
  },
  // quatro discos encostados e o miolo que sobra entre eles
  clover(v) {
    const p = pen();
    const q = H / 2;
    const r = (q * v('thick')) / 100;
    for (const [x, y] of [[q, q], [U - q, q], [U - q, U - q], [q, U - q]]) p.arc(x, y, r, r, 0, TAU).z();
    const k = 1 - v('hole') / 100;
    if (k > 0.02) {
      const c = q * k;
      p.m(H, H - c).arc(H + c, H - c, c, c, Math.PI, Math.PI / 2).arc(H + c, H + c, c, c, -Math.PI / 2, -Math.PI).arc(H - c, H + c, c, c, 0, -Math.PI / 2).arc(H - c, H - c, c, c, Math.PI / 2, 0).z();
    }
    return p;
  },
  scales(v) {
    const p = pen();
    const n = v('cells');
    const w = U / n;
    const r = (w / 2) * (v('thick') / 100);
    for (let j = 0; j < n * 2; j++) {
      const y = (j * w) / 2;
      const odd = j % 2;
      for (let i = 0; i < n + odd; i++) {
        const x = (i + (odd ? 0 : 0.5)) * w;
        // a escama da beirada é meia: a outra metade está na casa do lado
        const [a, b] = [odd && i === 0 ? TAU / 4 : 0.5 * TAU, odd && i === n ? TAU / 4 : 0];
        p.m(x + r * Math.cos(b), y).arc(x, y, r, r, b, a);
        if (odd && (i === 0 || i === n)) p.l(x, y);
        p.z();
      }
    }
    return p;
  },
  pills(v) {
    const p = pen();
    const n = v('bars');
    const w = U / n;
    const r = (w / 2) * (v('thick') / 100);
    let s = v('mix') * 7919 + 29;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 4; i++) rnd();
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w;
      const many = Math.max(1, n);
      const at = Math.floor(rnd() * many);
      const parts = n === 1 ? [[0, 1]] : rnd() < 0.3 ? [[0, many]] : at === 0 ? [[0, 1], [1, many]] : [[0, at], [at, many]];
      for (const [a, b] of parts) {
        const [y0, y1] = [(a * U) / many + w / 2, (b * U) / many - w / 2];
        p.m(x - r, y1).l(x - r, y0).arc(x, y0, r, r, Math.PI, TAU).l(x + r, y1).arc(x, y1, r, r, 0, Math.PI).z();
      }
    }
    return p;
  },
  zigzag(v) {
    const p = pen();
    const n = v('bars');
    const k = v('steps') * 2;
    const h = (v('deep') / 100) * Math.min(260, U / k);
    const w = (U - 2 * h) / n;
    const t = (w * v('thick')) / 200;
    for (let i = 0; i < n; i++) {
      const m = h + (i + 0.5) * w;
      const top = Array.from({ length: k + 1 }, (_, j) => [(j * U) / k, m - t + (j % 2 ? -h : h)]);
      p.poly([...top, ...top.map(([x, y]) => [x, y + 2 * t]).reverse()]);
    }
    return p;
  },
  // disco com uma ponta viva: quatro delas fazem flor, cata-vento e folhagem
  drop(v) {
    const p = pen();
    // positivo afina a ponta, negativo engorda os ombros
    const e = v('pinch') / 100;
    const [x, y] = [H / 2 - Math.min(0, e) * H * 0.4, Math.max(0, e) * H * 0.42];
    p.m(0, 0).c(x * 0.67, y, x * 1.33, 0, H, 0).arc(H, H, H, H, -TAU / 4, TAU / 2).c(0, x * 1.33, y, x * 0.67, 0, 0).z();
    if (v('hole')) p.arc(H, H, (H * v('hole')) / 100, (H * v('hole')) / 100, 0, TAU).z();
    return p;
  },
};

/** Cantos arredondados: corta as pontas dos dois lados e liga com uma curva. */
function rounded(sub, r) {
  if (!r || !sub.shut) return sub;
  let from = [sub.x, sub.y];
  const edges = [];
  const add = (g) => {
    const to = g.slice(-2);
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.5 || g.length > 2) edges.push(g.length === 2 ? { line: true, p: [...from, ...to] } : { line: false, p: [...from, ...g] });
    from = to;
  };
  sub.segs.forEach(add);
  if (Math.hypot(from[0] - sub.x, from[1] - sub.y) > 0.5) add([sub.x, sub.y]);
  if (edges.length < 2) return sub;
  const n = edges.length;
  const size = (e) => Math.hypot(e.p.at(-2) - e.p[0], e.p.at(-1) - e.p[1]);
  const dir = (e, end) => {
    const p = e.p;
    const L = p.length;
    let [x, y] = end ? [p[L - 2] - p[L - 4], p[L - 1] - p[L - 3]] : [p[2] - p[0], p[3] - p[1]];
    if (Math.hypot(x, y) < 1e-6) [x, y] = [p[L - 2] - p[0], p[L - 1] - p[1]];
    const d = Math.hypot(x, y) || 1;
    return [x / d, y / d];
  };
  // quanto cada quina come
  const cut = edges.map((e, i) => {
    const b = edges[(i + 1) % n];
    const [ax, ay] = dir(e, true);
    const [bx, by] = dir(b, false);
    return ax * bx + ay * by > 0.98 ? 0 : (Math.min(size(e), size(b)) / 2) * r;
  });
  const lerp = (a, b, t) => a + (b - a) * t;
  const part = (p, t0, t1) => {
    // pedaço da cúbica entre t0 e t1
    const split = (q, t, left) => {
      const a = [lerp(q[0], q[2], t), lerp(q[1], q[3], t)];
      const b = [lerp(q[2], q[4], t), lerp(q[3], q[5], t)];
      const c = [lerp(q[4], q[6], t), lerp(q[5], q[7], t)];
      const d = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      const e = [lerp(b[0], c[0], t), lerp(b[1], c[1], t)];
      const f = [lerp(d[0], e[0], t), lerp(d[1], e[1], t)];
      return left ? [q[0], q[1], ...a, ...d, ...f] : [...f, ...e, ...c, q[6], q[7]];
    };
    let q = p;
    if (t1 < 1) q = split(q, t1, true);
    if (t0 > 0) q = split(q, t0 / t1, false);
    return q;
  };
  const trimmed = edges.map((e, i) => {
    const len = size(e) || 1;
    const t0 = Math.min(0.499, cut[(i + n - 1) % n] / len);
    const t1 = 1 - Math.min(0.499, cut[i] / len);
    return e.line ? [lerp(e.p[0], e.p[2], t0), lerp(e.p[1], e.p[3], t0), lerp(e.p[0], e.p[2], t1), lerp(e.p[1], e.p[3], t1)] : part(e.p, t0, t1);
  });
  const out = { x: trimmed[0][0], y: trimmed[0][1], segs: [], shut: true };
  trimmed.forEach((g, i) => {
    out.segs.push(g.slice(2));
    if (!cut[i]) return;
    const b = trimmed[(i + 1) % n];
    const [vx, vy] = edges[i].p.slice(-2);
    const [x0, y0] = g.slice(-2);
    out.segs.push([lerp(x0, vx, 0.5523), lerp(y0, vy, 0.5523), lerp(b[0], vx, 0.5523), lerp(b[1], vy, 0.5523), b[0], b[1]]);
  });
  return out;
}

const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
/** A posição de cada cópia, em volta do meio (0,0), numa casa de lado 1. */
export function formMatrices(key, form, quarter = 0) {
  const v = (k) => formValue(key, form, k);
  const rad = (d) => (d * Math.PI) / 180;
  const spin = (a) => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
  let m = mul(spin((quarter * TAU) / 4), [1, 0, 0, 1, v('x') / 100, v('y') / 100]);
  if (v('turn')) m = mul(m, spin(rad(v('turn'))));
  if (v('skew')) m = mul(m, [1, 0, Math.tan(rad(v('skew'))), 1, 0, 0]);
  m = mul(m, [(v('size') / 100) * (v('wide') / 100), 0, 0, (v('size') / 100) * (v('tall') / 100), 0, 0]);
  const list = [];
  for (let i = 0; i < v('copies'); i++) {
    const k = (1 - v('step') / 100) ** i;
    let c = m;
    if (v('fan')) c = mul(c, spin(rad(v('fan') * i)));
    if (v('apart')) c = mul(c, [1, 0, 0, 1, (v('apart') / 100) * i, 0]);
    list.push(k === 1 ? c : mul(c, [k, 0, 0, k, 0, 0]));
  }
  return list;
}

const r1 = (n) => Math.round(n * 10) / 10;
const made = new Map();
/**
 * O desenho pronto de uma forma ajustada: { d, cmds, line, join, see }. Se ela é cheia,
 * as cópias entram no mesmo caminho e uma fura a outra.
 */
export function formArt(key, form, orientation = 'tl') {
  const quarter = ORIENTED.has(key) ? QUARTERS[orientation] || 0 : 0;
  const id = `${key}|${quarter}|${JSON.stringify(form)}`;
  const old = made.get(id);
  if (old) return old;
  const v = (k) => formValue(key, form, k);
  const base = DRAW[key](v).subs.map((s) => rounded(s, v('round') / 100));
  // só contorno: a linha anda pra dentro, então a peça não cresce
  const line = v('line') ? 4 + ((100 - v('line')) / 100) * 300 : 0;
  const fat = (v('fat') / 100) * 400;
  const slim = line ? Math.max(0.02, 1 - line / U) : 1;
  const cmds = [];
  let d = '';
  for (const m of formMatrices(key, form, quarter)) {
    const at = (x, y) => {
      const [a, b] = [(x - H) * slim, (y - H) * slim];
      return [r1(m[0] * a + m[2] * b + m[4] * U + H), r1(m[1] * a + m[3] * b + m[5] * U + H)];
    };
    for (const s of base) {
      const start = at(s.x, s.y);
      cmds.push(['M', ...start]);
      d += `M${start.join(' ')}`;
      for (const g of s.segs) {
        const q = [];
        for (let i = 0; i < g.length; i += 2) q.push(...at(g[i], g[i + 1]));
        cmds.push([g.length > 2 ? 'C' : 'L', ...q]);
        d += `${g.length > 2 ? 'C' : 'L'}${q.join(' ')}`;
      }
      if (s.shut) cmds.push(['Z']), (d += 'Z');
    }
  }
  const art = { d, cmds, fill: !line, line: line + fat, join: v('round') ? 'round' : 'miter', see: v('see') / 100, path: null };
  made.set(id, art);
  return art;
}
/** O ajuste de uma forma do catálogo, se ela tem algum. */
export function formOf(key, forms = formsNow()) {
  const f = forms?.[key];
  return f && DRAW[key] && Object.keys(f).some((k) => k !== 'often') ? f : null;
}

/** Quanto as formas ajustadas passam da casa delas, em casas (0 = nenhuma sai). */
export function formReach(keys, forms = formsNow()) {
  let far = 0;
  for (const key of keys) {
    const f = forms?.[key];
    if (!f || !Object.keys(f).some((k) => k !== 'often' && k !== 'see')) continue;
    if (!DRAW[key]) {
      for (const m of formMatrices(key, f)) far = Math.max(far, Math.abs(m[4]) + (Math.abs(m[0]) + Math.abs(m[2])) / 2 - 0.5, Math.abs(m[5]) + (Math.abs(m[1]) + Math.abs(m[3])) / 2 - 0.5);
      continue;
    }
    for (const o of ORIENTED.has(key) ? Object.keys(QUARTERS) : ['tl']) {
      const art = formArt(key, f, o);
      for (const [, ...p] of art.cmds) for (const n of p) far = Math.max(far, (Math.abs(n - H) + art.line / 2) / U - 0.5);
    }
  }
  return far < 0.004 ? 0 : far;
}

/** Desenha numa casa de lado s que começa em 0,0. A cor já está no ctx. */
export function paintForm(ctx, key, form, s, orientation) {
  const art = formArt(key, form, orientation);
  const k = s / U;
  ctx.save();
  ctx.scale(k, k);
  if (art.see < 1) ctx.globalAlpha *= art.see;
  if (art.line) {
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = art.line;
    ctx.lineJoin = art.join;
    ctx.miterLimit = 3;
    ctx.lineCap = 'butt';
  }
  // o canvas que escreve SVG não lê caminho pronto
  if (ctx.drawImage && typeof Path2D === 'function') {
    const p = (art.path ||= new Path2D(art.d));
    if (art.fill) ctx.fill(p, 'evenodd');
    if (art.line) ctx.stroke(p);
  } else {
    ctx.beginPath();
    for (const [c, ...a] of art.cmds) c === 'M' ? ctx.moveTo(...a) : c === 'L' ? ctx.lineTo(...a) : c === 'C' ? ctx.bezierCurveTo(...a) : ctx.closePath();
    if (art.fill) ctx.fill('evenodd');
    if (art.line) ctx.stroke();
  }
  ctx.restore();
}

/** A mesma definição do catálogo (SVG), já com o ajuste da pessoa. */
export function formDef(key, def, forms = formsNow()) {
  const form = forms?.[key];
  if (!def || !form || !Object.keys(form).some((k) => k !== 'often')) return def;
  if (!DRAW[key]) {
    // forma enviada pela pessoa: gira, estica e repete, sem mexer no traço
    if (def.maskDataUrl && !def.draw) return def;
    return {
      ...def,
      isGroup: true,
      formed: true,
      draw(size, color, orientation, style) {
        const inner = def.draw(size, color, orientation, style);
        const see = formValue(key, form, 'see') / 100;
        const list = formMatrices(key, form).map((m) => {
          const b = mul([1, 0, 0, 1, (m[4] + 0.5) * size, (m[5] + 0.5) * size], mul([m[0], m[1], m[2], m[3], 0, 0], [1, 0, 0, 1, -size / 2, -size / 2]));
          return `<g transform="matrix(${b.map((n) => Math.round(n * 1e4) / 1e4).join(' ')})">${inner}</g>`;
        });
        return `<g${see < 1 ? ` opacity="${see}"` : ''}>${list.join('')}</g>`;
      },
    };
  }
  return { ...def, isGroup: true, formed: true, draw: formDraw(key, form) };
}
/** Quem não tem desenho à parte: a forma sai inteira dos ajustes dela. */
export const hasForm = (key) => Object.hasOwn(DRAW, key);
/** O desenho em SVG de uma forma com ajuste. */
export function formDraw(key, form = {}) {
  return (size, color, orientation, style = {}) => {
      const art = formArt(key, form, orientation || 'tl');
      const paint = style?.gradientFillId ? `url(#${style.gradientFillId})` : color;
      const fillOn = style?.fillEnabled ?? true;
      const strokeOn = style?.strokeEnabled ?? false;
      const k = Math.round((size / U) * 1e6) / 1e6;
      const see = art.see < 1 ? ` opacity="${art.see}"` : '';
      let body = '';
      if (fillOn) body += `<path fill="${art.fill ? paint : 'none'}" fill-rule="evenodd"${art.line ? ` stroke="${paint}" stroke-width="${r1(art.line)}" stroke-linejoin="${art.join}" stroke-miterlimit="3"` : ''} d="${art.d}"/>`;
      if (strokeOn) {
        const sw = (style?.paintStrokeWidth != null ? Math.max(0.5, style.paintStrokeWidth) : Math.max(1, size * (style?.strokeWidth ?? 0.22) * 0.4)) / k;
        // com a forma engordada, o contorno anda por fora dela
        body += `<path fill="none" stroke="${style?.strokeColor ?? color}" stroke-width="${r1(sw)}" stroke-linejoin="${art.join}" stroke-miterlimit="1.5" d="${art.d}"/>`;
      }
      return `<g transform="scale(${k})"${see}>${body}</g>`;
  };
}
/** Todas de uma vez. Sem ajuste nenhum, devolve a mesma lista. */
export function formDefs(defs, forms = formsNow()) {
  if (!forms || !Object.keys(forms).some((k) => defs[k])) return defs;
  return Object.fromEntries(Object.entries(defs).map(([k, def]) => [k, formDef(k, def, forms)]));
}

/** Sorteia um ajuste bonito: um dela, um de todas e às vezes cópias. */
export function rollForm(key, rnd = Math.random) {
  const out = {};
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const go = (k, lo, hi) => (out[k] = Math.round(lo + rnd() * (hi - lo)));
  for (const [k, [min, max]] of Object.entries(PARTS[key] || {})) if (rnd() < 0.75) go(k, min + (max - min) * 0.05, min + (max - min) * (max > 20 ? 0.95 : 0.7));
  const more = pick(['round', 'line', 'copies', 'turn', 'none']);
  if (more === 'round' && PARTS[key]) go('round', 30, 100);
  if (more === 'line' && PARTS[key]) go('line', 30, 92);
  if (more === 'copies') go('copies', 2, 6), go('step', 12, 40), rnd() < 0.5 && (out.fan = pick([15, 30, 45, 60, 90]));
  if (more === 'turn') out.turn = pick([-45, 45, 90, 180, 15, 30]);
  return cleanForms({ [key]: out })[key] || {};
}
