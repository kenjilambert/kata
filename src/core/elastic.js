// Grid elástico: linhas e colunas que crescem e encolhem juntas, e figuras que
// se refazem no tamanho que sobrar pra elas. Serve em qualquer aba que desenhe
// numa grade: aqui só há conta e traço, nada de tela nem de estado.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const luck = (i, s) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const glide = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/** Como a grade se mexe: sempre, ou de parada em parada. */
export const ELASTIC_MOVES = ['breathe', 'steps', 'wave', 'focus'];

/**
 * Onde fica cada divisa, de 0 a 1 (n + 1 números). Volta ao começo quando t dá a volta.
 * @param {number} n quantas faixas
 * @param {number|null} t 0 a 1 do loop, ou null parado
 * @param {{ force?: number, move?: string, seed?: number, weights?: number[], least?: number, at?: number }} o
 *   force 0 = grade reta; weights = tamanho de base de cada faixa; at = faixa que abre (move: focus)
 */
export function elasticCuts(n, t, { force = 1, move = 'breathe', seed = 1, weights = null, least = 0.12, beats = 4 } = {}) {
  const pose = (i, q) => {
    if (move === 'wave') return 1.25 * Math.cos(TAU * (q - (i + 0.5) / n));
    if (move === 'focus') {
      // uma faixa por vez se abre e as outras cedem lugar
      const d = Math.abs((((q * n - i) % n) + n) % n);
      return 2.1 * Math.exp(-(Math.min(d, n - d) ** 2) * 1.4) - 0.5;
    }
    return Math.sin(TAU * (q + luck(i, seed))) * 0.75 + Math.sin(TAU * (2 * q + luck(i, seed + 7))) * 0.45 + (luck(i, seed + 3) - 0.5) * 0.9;
  };
  let q = t ?? 0;
  if (t != null && (move === 'steps' || move === 'focus')) {
    // fica parado, desliza, fica parado
    const k = (move === 'focus' ? n : beats) * 1;
    const z = (((t % 1) + 1) % 1) * k;
    const f = z - Math.floor(z);
    q = (Math.floor(z) + glide(clamp((f - 0.3) / 0.7, 0, 1))) / k;
  }
  const size = Array.from({ length: n }, (_, i) => Math.max(1e-4, weights?.[i] ?? 1) * Math.exp(force * pose(i, q)));
  // ninguém some: cada faixa guarda um mínimo
  const total = size.reduce((a, b) => a + b, 0);
  const low = least / n;
  const fit = size.map((v) => low + (v / total) * (1 - least));
  const out = [0];
  for (const v of fit) out.push(out.at(-1) + v);
  out[n] = 1;
  return out;
}

/** Pra quem já tem a grade pronta: leva um ponto da grade reta pro lugar dele na elástica. */
export function elasticMap(cuts) {
  const n = cuts.length - 1;
  return (v) => {
    const z = clamp(v, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(z));
    return cuts[i] + (cuts[i + 1] - cuts[i]) * (z - i);
  };
}

export const FIGURES = ['oval', 'ring', 'eggs', 'tunnel', 'stairs', 'blinds', 'comb', 'dots', 'arch', 'lens', 'eye', 'pill', 'checker', 'sheaf', 'cross', 'fold', 'target', 'moon'];

/**
 * @param {CanvasRenderingContext2D} ctx canvas ou createSvgContext
 * @param {string} kind uma de FIGURES
 * @param {{ v?: number, t?: number|null, n?: number, ink: string, ink2: string, ground?: string|null, lap?: number }} o
 *   v (0 a 1) é o valor: manda em quantas partes, quão grossas ou quão cheias
 */
export function drawFigure(ctx, kind, x, y, w, h, { v = 0.5, t = null, n = 0, ink, ink2, ground = null, lap = 0 } = {}) {
  if (w < 0.6 || h < 0.6) return;
  const q = clamp(v ?? 0.5, 0, 1);
  const s = Math.min(w, h);
  const [cx, cy] = [x + w / 2, y + h / 2];
  const at = t ?? 0;
  if (ground) (ctx.fillStyle = ground), ctx.fillRect(x, y, w + lap, h + lap);
  ctx.fillStyle = ink;
  const oval = (a, b, rx, ry) => {
    if (rx < 0.2 || ry < 0.2) return;
    ctx.beginPath();
    ctx.ellipse(a, b, rx, ry, 0, 0, TAU);
    ctx.fill();
  };
  const many = (lo, hi) => Math.max(1, Math.round(n || lo + (hi - lo) * q));
  if (kind === 'oval') oval(cx, cy, w * (0.2 + 0.28 * q), h * (0.2 + 0.28 * q));
  else if (kind === 'ring') {
    oval(cx, cy, w * 0.47, h * 0.47);
    ctx.fillStyle = ground || ink2;
    const k = 0.4 - 0.32 * q;
    oval(cx, cy, w * k, h * k);
  } else if (kind === 'eye') {
    oval(cx, cy, w * 0.47, h * 0.47);
    ctx.fillStyle = ink2;
    const r = 0.16 + 0.16 * q;
    oval(cx + w * 0.12 * Math.sin(TAU * at), cy + h * 0.1 * Math.cos(TAU * at), w * r, h * r);
  } else if (kind === 'eggs') {
    // treliça de ovais: quantas couberem, sempre inteiras
    const g = s / many(1.4, 4.2);
    const [c, r] = [Math.max(1, Math.round(w / g)), Math.max(1, Math.round(h / g))];
    const [a, b] = [w / c, h / r];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) oval(x + (i + 0.5) * a, y + (j + 0.5) * b, a * 0.44, b * 0.44);
  } else if (kind === 'dots') {
    const g = s / many(3, 7);
    const [c, r] = [clamp(Math.round(w / g), 1, 60), clamp(Math.round(h / g), 1, 60)];
    const [a, b] = [w / c, h / r];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
      // retícula: engorda de um lado pro outro
      const k = clamp(0.1 + 0.44 * ((i + 0.5) / c) * (0.6 + 0.8 * q) + 0.12 * Math.sin(TAU * (at + (i + j) / (c + r))), 0.06, 0.5);
      oval(x + (i + 0.5) * a, y + (j + 0.5) * b, a * k, b * k);
    }
  } else if (kind === 'tunnel') {
    // molduras uma dentro da outra, com o fundo andando
    const k = many(3, 8);
    const [px, py] = [cx + w * 0.16 * Math.sin(TAU * at), cy + h * 0.16 * Math.cos(TAU * at)];
    for (let i = 0; i < k * 2; i++) {
      const z = 1 - i / (k * 2);
      ctx.fillStyle = i % 2 ? ink2 : ink;
      const [a, b] = [x + (px - x) * (1 - z), y + (py - y) * (1 - z)];
      ctx.fillRect(a, b, w * z + (i ? 0 : lap), h * z + (i ? 0 : lap));
    }
  } else if (kind === 'target') {
    const k = many(2, 7);
    for (let i = 0; i < k * 2; i++) {
      const z = 1 - (i + (((at * 2) % 1) + 1) % 1 * 0) / (k * 2);
      ctx.fillStyle = i % 2 ? ink2 : ink;
      oval(cx, cy, w * 0.49 * z, h * 0.49 * z);
    }
  } else if (kind === 'stairs') {
    const k = many(3, 9);
    for (let i = 0; i < k; i++) ctx.fillRect(x + (i * w) / k, y + h - ((i + 1) * h) / k, w / k + lap, ((i + 1) * h) / k + lap);
  } else if (kind === 'blinds' || kind === 'comb') {
    const tall = kind === 'comb';
    const k = many(3, 11);
    for (let i = 0; i < k; i++) {
      const f = clamp(0.16 + 0.68 * (i / Math.max(1, k - 1)) + 0.12 * Math.sin(TAU * (at + i / k)), 0.08, 0.94);
      if (tall) ctx.fillRect(x + ((i + 0.5 - f / 2) * w) / k, y, (f * w) / k, h + lap);
      else ctx.fillRect(x, y + ((i + 0.5 - f / 2) * h) / k, w + lap, (f * h) / k);
    }
  } else if (kind === 'pill') {
    const r = Math.min(w, h) * 0.42;
    const long = w > h;
    const [a, b] = long ? [w * 0.46 - r, 0] : [0, h * 0.46 - r];
    ctx.beginPath();
    if (long) ctx.arc(cx - a, cy, r, TAU / 4, (TAU * 3) / 4), ctx.arc(cx + a, cy, r, -TAU / 4, TAU / 4);
    else ctx.arc(cx, cy - b, r, Math.PI, TAU), ctx.arc(cx, cy + b, r, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    // a carga anda por dentro
    ctx.fillStyle = ink2;
    const z = (q * 2 - 1) * 0.94;
    if (long) oval(cx + a * z, cy, r * 0.66, r * 0.66);
    else oval(cx, cy - b * z, r * 0.66, r * 0.66);
  } else if (kind === 'arch') {
    const k = many(2, 6);
    for (let i = 0; i < k * 2; i++) {
      const z = 1 - i / (k * 2);
      ctx.fillStyle = i % 2 ? ink2 : ink;
      const [a, b] = [w * 0.48 * z, h * 0.96 * z];
      const top = Math.min(a, b);
      ctx.beginPath();
      ctx.moveTo(cx - a, y + h);
      ctx.lineTo(cx - a, y + h - b + top);
      ctx.bezierCurveTo(cx - a, y + h - b + top * 0.45, cx - a * 0.55, y + h - b, cx, y + h - b);
      ctx.bezierCurveTo(cx + a * 0.55, y + h - b, cx + a, y + h - b + top * 0.45, cx + a, y + h - b + top);
      ctx.lineTo(cx + a, y + h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'lens') {
    const k = many(1, 5);
    for (let i = 0; i < k; i++) {
      const [a, b] = [x + (i * w) / k, w / k];
      ctx.beginPath();
      ctx.moveTo(a + b / 2, y);
      ctx.bezierCurveTo(a + b * 1.12, y + h * 0.3, a + b * 1.12, y + h * 0.7, a + b / 2, y + h);
      ctx.bezierCurveTo(a - b * 0.12, y + h * 0.7, a - b * 0.12, y + h * 0.3, a + b / 2, y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'checker') {
    const g = s / many(2, 7);
    const [c, r] = [clamp(Math.round(w / g), 1, 60), clamp(Math.round(h / g), 1, 60)];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) if ((i + j) % 2 === 0) ctx.fillRect(x + (i * w) / c, y + (j * h) / r, w / c + lap, h / r + lap);
  } else if (kind === 'sheaf') {
    // feixe: linhas que saem de um ponto da borda
    const k = many(5, 22);
    const a = (((at + luck(Math.round(q * 40), 5)) % 1) + 1) % 1;
    const p = a < 0.5 ? [x + w * a * 2, y] : [x + w * (2 - a * 2), y + h];
    const to = p[1] === y ? y + h : y;
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.6, (w / k) * 0.2);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let i = 0; i <= k; i++) ctx.moveTo(...p), ctx.lineTo(x + (w * i) / k, to);
    ctx.stroke();
  } else if (kind === 'cross') {
    const k = 0.12 + 0.3 * q;
    ctx.fillRect(cx - (w * k) / 2, y, w * k, h + lap);
    ctx.fillRect(x, cy - (h * k) / 2, w + lap, h * k);
  } else if (kind === 'fold') {
    // papel dobrado: quatro triângulos, dois de cada cor
    const [px, py] = [cx + w * 0.22 * Math.sin(TAU * at), cy + h * 0.22 * Math.cos(TAU * at)];
    [[[x, y], [x + w, y]], [[x + w, y], [x + w, y + h]], [[x + w, y + h], [x, y + h]], [[x, y + h], [x, y]]].forEach(([a, b], i) => {
      if (i % 2) return;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fill();
    });
  } else if (kind === 'moon') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.47, h * 0.47, 0, 0, TAU);
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = ground || ink2;
    oval(cx + w * (1 - q) * 0.9 - w * 0.06, cy, w * 0.47, h * 0.47);
    ctx.restore();
  } else ctx.fillRect(x, y, w + lap, h + lap);
}
