// Onde um ponto do quadro cai dentro da camada, e a volta. É a mesma conta do
// shader LAYER: pincel, máscara e seleção usam pra acertar o lugar.
//
// Ponto do quadro: fração com y pra baixo. Ponto da camada: 0 a 1, y pra cima.
import { turn } from './handles.js';

export const WARPS = ['kx', 'ky', 'px', 'py', 'bd'];
/** Os números que o shader usa pra inclinar, dar perspectiva e curvar. */
export const warpOf = (l) => [(l.kx || 0) / 100, (l.ky || 0) / 100, (l.px || 0) / 110, (l.py || 0) / 110, (l.bd || 0) / 200];

const boxed = (l, ratio, aspect) => {
  const h = Math.max(ratio / aspect, 1) * (l.zoom / 100);
  return [(h * aspect * l.sx) / 100, (h * l.sy) / 100];
};
export function toLayer(l, [x, y], ratio, aspect) {
  const [w, h] = boxed(l, ratio, aspect);
  const p = turn([(x - 0.5 - l.x / 100) * ratio, y - 0.5 - l.y / 100], -l.rot);
  let a = p[0] / w;
  let b = -p[1] / h;
  const [kx, ky, px, py, bd] = warpOf(l);
  a -= (kx * b * h) / w;
  b -= ky * a;
  const k = Math.max(0.05, 1 + px * a + py * b);
  a /= k;
  b /= k;
  b -= bd * (1 - 4 * a * a);
  return [a * (l.flip ? -1 : 1) + 0.5, b * (l.flipV ? -1 : 1) + 0.5];
}
export function toFrame(l, [u, v], ratio, aspect) {
  const [w, h] = boxed(l, ratio, aspect);
  let a = (u - 0.5) * (l.flip ? -1 : 1);
  let b = (v - 0.5) * (l.flipV ? -1 : 1);
  const [kx, ky, px, py, bd] = warpOf(l);
  b += bd * (1 - 4 * a * a);
  const k = Math.max(0.05, 1 - px * a - py * b);
  a /= k;
  b /= k;
  b += ky * a;
  a += (kx * b * h) / w;
  const p = turn([a * w, -b * h], l.rot);
  return [0.5 + l.x / 100 + p[0] / ratio, 0.5 + l.y / 100 + p[1]];
}

// ---- máscaras: 256 x 256 de liga/desliga, em texto ----
export const MASK = 256;
export function packMask(map) {
  let s = '';
  for (let i = 0; i < map.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) if (map[i + k] > 127) b |= 1 << k;
    s += String.fromCharCode(b);
  }
  return btoa(s);
}
/** O texto de volta em pontos. As antigas tinham 128 de lado: dobram. */
export function openMask(text, out = new Uint8Array(MASK * MASK)) {
  out.fill(0);
  let s = '';
  try {
    s = text ? atob(text) : '';
  } catch {}
  const side = Math.sqrt(s.length * 8);
  if (side !== MASK && side !== MASK / 2) return out;
  const k = MASK / side;
  for (let j = 0; j < MASK; j++)
    for (let i = 0; i < MASK; i++) {
      const o = Math.floor(j / k) * side + Math.floor(i / k);
      out[j * MASK + i] = (s.charCodeAt(o >> 3) >> (o & 7)) & 1 ? 255 : 0;
    }
  return out;
}
/** Suaviza a escada da borda. */
export function softMask(map) {
  const out = new Uint8Array(map.length);
  const at = (i, j) => map[Math.min(MASK - 1, Math.max(0, j)) * MASK + Math.min(MASK - 1, Math.max(0, i))];
  for (let j = 0; j < MASK; j++)
    for (let i = 0; i < MASK; i++) {
      let s = 0;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) s += at(i + a, j + b);
      out[j * MASK + i] = s / 9;
    }
  return out;
}
/** A máscara do quadro vista de dentro da camada. keep: fica o de dentro. */
export function maskForLayer(map, l, ratio, aspect, keep = true) {
  const old = l.mk ? openMask(l.mk) : null;
  const out = new Uint8Array(MASK * MASK);
  for (let j = 0; j < MASK; j++)
    for (let i = 0; i < MASK; i++) {
      const [x, y] = toFrame(l, [(i + 0.5) / MASK, (j + 0.5) / MASK], ratio, aspect);
      const a = Math.floor(x * MASK);
      const b = Math.floor((1 - y) * MASK);
      const inIt = a >= 0 && b >= 0 && a < MASK && b < MASK && map[b * MASK + a] > 127;
      const o = j * MASK + i;
      out[o] = inIt === keep && (!old || old[o]) ? 255 : 0;
    }
  return packMask(out);
}
/** Varinha: o que parece com o ponto tocado. px: RGBA, de cima pra baixo. */
export function wand(px, x, y, tol, near = true) {
  const at = (i, j) => (j * MASK + i) * 4;
  const X = Math.min(MASK - 1, Math.max(0, Math.floor(x * MASK)));
  const Y = Math.min(MASK - 1, Math.max(0, Math.floor(y * MASK)));
  const s = at(X, Y);
  const lim = (tol / 100) * 441;
  const like = (o) => Math.hypot(px[o] - px[s], px[o + 1] - px[s + 1], px[o + 2] - px[s + 2]) <= lim;
  const out = new Uint8Array(MASK * MASK);
  const put = (i, j) => (out[(MASK - 1 - j) * MASK + i] = 255);
  if (!near) {
    for (let j = 0; j < MASK; j++) for (let i = 0; i < MASK; i++) if (like(at(i, j))) put(i, j);
    return out;
  }
  const seen = new Uint8Array(MASK * MASK);
  const go = [[X, Y]];
  seen[Y * MASK + X] = 1;
  while (go.length) {
    const [i, j] = go.pop();
    if (!like(at(i, j))) continue;
    put(i, j);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]])
      if (a >= 0 && b >= 0 && a < MASK && b < MASK && !seen[b * MASK + a]) (seen[b * MASK + a] = 1), go.push([a, b]);
  }
  return out;
}
/** O contorno da seleção em segmentos, pra um path de 0 a MASK (y pra baixo). */
export function maskEdges(map) {
  const on = (i, j) => i >= 0 && j >= 0 && i < MASK && j < MASK && map[(MASK - 1 - j) * MASK + i] > 127;
  let d = '';
  for (let j = 0; j <= MASK; j++)
    for (let i = 0; i < MASK; i++) {
      if (on(i, j) === on(i, j - 1)) continue;
      const a = i;
      while (i + 1 < MASK && on(i + 1, j) !== on(i + 1, j - 1)) i++;
      d += `M${a} ${j}H${i + 1}`;
    }
  for (let i = 0; i <= MASK; i++)
    for (let j = 0; j < MASK; j++) {
      if (on(i, j) === on(i - 1, j)) continue;
      const a = j;
      while (j + 1 < MASK && on(i, j + 1) !== on(i - 1, j + 1)) j++;
      d += `M${i} ${a}V${j + 1}`;
    }
  return d;
}
