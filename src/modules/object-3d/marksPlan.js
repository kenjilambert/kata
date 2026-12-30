// Símbolos em camadas: onde cada um fica, como a grade se divide e do que cada
// desenho é feito. Sem desenhar nada: dá pra testar sozinho.
import { createRng } from '../../core/seed.js';
import { FAM } from './ink.js';

export const NEVER = 99;

const SETS = {
  flower: [['flower', 'rays', 'dots', 'disc', 'ring'], ['dots', 'flower', 'arcs', 'rays', 'disc'], ['flower', 'dots', 'flower', 'disc', 'rays'], ['rays', 'dots', 'ring', 'flower', 'disc']],
  star: [['star', 'star', 'rays', 'disc', 'squares'], ['squares', 'star', 'ring', 'rays', 'disc'], ['star', 'rays', 'dots', 'star', 'disc'], ['star', 'arcs', 'star', 'disc', 'rays']],
  cross: [['cross', 'squares', 'ring', 'disc', 'diamonds'], ['diamonds', 'cross', 'dots', 'ring', 'disc'], ['cross', 'arcs', 'diamonds', 'disc', 'squares'], ['squares', 'cross', 'ring', 'diamonds', 'disc']],
  drops: [['drops', 'drops', 'disc', 'drops', 'dots']],
  icon: [['icon', 'icon', 'icon', 'icon', 'icon']],
};
const REACH = [0.96, 0.8, 0.56, 0.36, 0.68];

/** os desenhos: cada um é uma lista de traços [família, repetições, raio, grossura, cor, giro, pra que lado roda] */
export function markRecipes({ seed, kinds, layers, draw, fill, icons = 1, colors }) {
  const rng = createRng((seed * 131 + 17) | 0);
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const out = [];
  for (let k = 0; k < kinds; k++) {
    const type = draw === 'mix' ? ['flower', 'star', 'cross'][k % 3] : draw;
    const set = type === 'flower' || type === 'star' || type === 'cross' ? SETS[type][(k + Math.floor(rng() * 4)) % 4] : SETS[type][0];
    const n = type === 'cross' ? 4 : type === 'drops' ? [1, 2, 3, 6][k % 4] : pick(type === 'star' ? [4, 8, 12, 16, 6] : [4, 6, 8, 5, 12]);
    const c0 = Math.floor(rng() * colors);
    const list = [];
    for (let i = 0; i < layers; i++) {
      const name = set[i % set.length];
      const thick = 0.055 + 0.075 * rng();
      const can = ['flower', 'star', 'ring', 'drops'].includes(name);
      const full = can && (fill === 'solid' || (fill === 'mix' && (name === 'drops' ? i !== 1 : rng() < 0.34 && i < 2)));
      const m = type === 'drops' ? [1, 2, 3, 6][(k + i) % 4] : ['star', 'rays'].includes(name) && n < 12 && rng() < 0.3 ? n * 2 : n;
      list.push({
        fam: FAM[name], n: name === 'icon' ? Math.floor(rng() * icons) : m,
        r: name === 'disc' ? 0.12 + 0.1 * rng() : REACH[i % REACH.length] * (name === 'icon' ? 1 : 0.94 + 0.06 * rng()),
        w: full ? -thick : thick, c: (c0 + i) % colors,
        turn: type === 'cross' && name === 'cross' ? pick([0, 0.125]) : (pick([0, 0.5]) / m), spin: i % 2 ? -1 : 1,
      });
    }
    out.push(list);
  }
  return out;
}

/** a grade: cada casa com lugar, tamanho e a hora em que nasce e em que se divide */
export function markCells({ seed, layout, n, depth, uneven, ratio, limit = 40000 }) {
  const rng = createRng((seed * 77 + 5) | 0);
  const hx = Math.min(1, ratio);
  const hy = Math.min(1, 1 / ratio);
  const cells = [];
  const add = (x, y, px, py, w, h, born, die, block) => cells.push({ x, y, px, py, size: Math.min(w, h) / 2, born, die, r: rng(), block });
  const split = (x, y, w, h, level, born, px, py, block, must) => {
    // quem para antes fica maior que os vizinhos
    const stop = level >= depth || (!must && rng() < uneven * 0.55) || cells.length > limit;
    const die = stop ? NEVER : level + rng() * 0.68;
    add(x, y, px, py, w, h, born, die, block);
    if (stop) return;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) split(x + (i - 0.5) * w * 0.5, y + (j - 0.5) * h * 0.5, w / 2, h / 2, level + 1, die, x, y, block, false);
  };
  if (layout === 'split') {
    // um só no meio, que se abre na grade do formato
    const a = ratio >= 1 ? Math.max(2, Math.round(ratio * 2)) : 2;
    const b = ratio >= 1 ? 2 : Math.max(2, Math.round(2 / ratio));
    const die = depth < 1 ? NEVER : 0;
    add(0, 0, 0, 0, 2 * hx, 2 * hy, -1, die, 0.5);
    if (depth >= 1) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) split(((i + 0.5) / a - 0.5) * 2 * hx, ((j + 0.5) / b - 0.5) * 2 * hy, (2 * hx) / a, (2 * hy) / b, 1, 0, 0, 0, rng(), true);
    return { cells, hx, hy };
  }
  const long = Math.max(1, Math.round(n));
  const cols = ratio >= 1 ? long : Math.max(1, Math.round(long * ratio));
  const rows = ratio >= 1 ? Math.max(1, Math.round(long / ratio)) : long;
  const [w, h] = [(2 * hx) / cols, (2 * hy) / rows];
  const used = new Uint8Array(cols * rows);
  const blocks = new Map();
  const blockOf = (i, j) => {
    const k = `${Math.floor(i / 3)},${Math.floor(j / 4)}`;
    if (!blocks.has(k)) blocks.set(k, rng());
    return blocks.get(k);
  };
  // tamanhos misturados: junta 4x4, 3x3 e 2x2 casas numa só
  if (uneven > 0)
    for (const s of [4, 3, 2]) {
      const tries = Math.round((cols * rows * uneven * 0.5) / (s * s));
      for (let t = 0; t < tries; t++) {
        const i = Math.floor(rng() * (cols - s + 1));
        const j = Math.floor(rng() * (rows - s + 1));
        if (cols < s || rows < s) break;
        let free = true;
        for (let y = 0; y < s && free; y++) for (let x = 0; x < s; x++) if (used[(j + y) * cols + i + x]) free = false;
        if (!free) continue;
        for (let y = 0; y < s; y++) used.fill(1, (j + y) * cols + i, (j + y) * cols + i + s);
        const [cx, cy] = [(i + s / 2) * w - hx, (j + s / 2) * h - hy];
        add(cx, cy, cx, cy, w * s, h * s, -1, NEVER, blockOf(i, j));
      }
    }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++)
      if (!used[j * cols + i]) {
        const [cx, cy] = [(i + 0.5) * w - hx, (j + 0.5) * h - hy];
        add(cx, cy, cx, cy, w, h, -1, NEVER, blockOf(i, j));
      }
  return { cells, hx, hy };
}

/** até onde a grade já se dividiu: um só, tudo dividido, um só (ph 0..1) */
export function splitLevel(ph, depth) {
  const top = depth + 0.02;
  const go = (x) => Math.max(0, Math.min(1, x));
  if (ph < 0.06) return -0.3;
  if (ph < 0.48) return -0.3 + (top + 0.3) * go((ph - 0.06) / 0.42);
  if (ph < 0.6) return top;
  return top - (top + 0.3) * go((ph - 0.6) / 0.38);
}
