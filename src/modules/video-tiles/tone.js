// O que o Espelho faz com a imagem antes dela virar formas: luz, contraste,
// contorno, movimento e o acabamento. Puro, sem canvas, pra dar pra testar.
export const SEES = ['light', 'edges', 'motion'];
export const TONE = { sees: 'light', gain: 1, bright: 0, contrast: 1, cut: 0, levels: 0, vivid: 1, sharp: 0, minSize: 0, jitter: 0, empty: 0, zoom: 1, panX: 0.5, panY: 0.5 };

export const dice = (i, salt) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const lum = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Mudou alguma coisa em relação ao padrão? Se não, a imagem passa direto. */
export const isPlain = (o) => ['sees', 'bright', 'contrast', 'cut', 'levels', 'vivid', 'sharp'].every((k) => (o[k] ?? TONE[k]) === TONE[k]);

/** Quanto cada casa mudou desde a amostra anterior, guardado na própria amostra. */
export function markMotion(data, before) {
  const n = data.length / 4;
  const move = new Float32Array(n);
  const old = before?.length === data.length ? before : null;
  for (let k = 0, i = 0; k < n; k++, i += 4) {
    const diff = old ? (Math.abs(data[i] - old[i]) + Math.abs(data[i + 1] - old[i + 1]) + Math.abs(data[i + 2] - old[i + 2])) / 255 : 0;
    // some aos poucos, senão pisca
    move[k] = Math.max(diff, (old?.move?.[k] || 0) * 0.86);
  }
  data.move = move;
}

/** Devolve a imagem tratada (RGBA) no mesmo tamanho. */
export function treat(data, cols, rows, options) {
  const o = { ...TONE, ...options };
  if (isPlain(o)) return data;
  const out = new Uint8ClampedArray(data.length);
  const at = (r, c) => (clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)) * 4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = at(r, c);
      const old = lum(data, i);
      let v = old;
      if (o.sharp) v += (old - (lum(data, at(r - 1, c)) + lum(data, at(r + 1, c)) + lum(data, at(r, c - 1)) + lum(data, at(r, c + 1))) / 4) * o.sharp;
      if (o.sees === 'edges') {
        const gx = lum(data, at(r, c + 1)) - lum(data, at(r, c - 1));
        const gy = lum(data, at(r + 1, c)) - lum(data, at(r - 1, c));
        v = Math.hypot(gx, gy) * 1.3 * o.gain;
      } else if (o.sees === 'motion') v = (data.move?.[i / 4] || 0) * 1.6 * o.gain;
      v = clamp((v - 0.5) * o.contrast + 0.5 + o.bright, 0, 1);
      if (v < o.cut) v = 0;
      if (o.levels > 1) v = Math.round(v * (o.levels - 1)) / (o.levels - 1);
      // leva a cor pra luz nova sem perder o tom
      const k = v / Math.max(old, 0.04);
      for (let ch = 0; ch < 3; ch++) {
        const tint = old * 255 + (data[i + ch] - old * 255) * o.vivid;
        out[i + ch] = old < 0.04 ? v * 255 : tint * k;
      }
      out[i + 3] = 255;
    }
  }
  return out;
}
