// As contas do Pontilhar que não rodam na placa: a ordem das cores, o ruído
// azul ("Areia"), os padrões que espalham o erro e o Ordenar pixels. Sem DOM,
// pra dar pra testar.

export const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

// do escuro pro claro, com o fundo junto e sem repetir
export function toneRamp(colors, bg, max = 8) {
  const seen = new Set();
  const all = [bg, ...colors].map((c) => c.toLowerCase()).filter((c) => !seen.has(c) && seen.add(c));
  return all.slice(0, max).sort((a, b) => lum(hexToRgb(a)) - lum(hexToRgb(b)));
}

// "Trocadas": a cor não segue a luz. A mais escura costuma segurar as sombras,
// o resto troca de lugar: é o que dá cara de pôster. O número escolhe a ordem.
export function swapRamp(ramp, seed) {
  const n = ramp.length;
  // zero: a ordem da própria luz, do escuro ao claro
  if (seed === 0) return [...ramp];
  // fundo e uma cor só: a primeira ordem é a da luz, senão a foto vira negativo
  if (n < 3) return seed % 2 ? [...ramp] : [...ramp].reverse();
  const keep = seed % 4 !== 0; // uma em quatro mexe até na sombra
  const pool = keep ? ramp.slice(1) : [...ramp];
  const out = keep ? [ramp[0]] : [];
  let s = seed * 2654435761;
  while (pool.length) {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    out.push(pool.splice(s % pool.length, 1)[0]);
  }
  // caiu na ordem normal: vira ao contrário, senão "trocar" não troca nada
  if (out.every((c, i) => c === ramp[i])) return keep ? [out[0], ...out.slice(1).reverse()] : out.reverse();
  return out;
}

// ruído azul: cada ponto entra no maior vazio que sobrou. Vira uma ordem de
// 0 a 255 sem grumo e sem desenho repetido que dê pra ver.
export function blueNoise(n = 64, seed = 7) {
  const N = n * n;
  const R = 9;
  const kernel = [];
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) kernel.push([x, y, Math.exp(-(x * x + y * y) / (2 * 1.9 * 1.9))]);
  const e = new Float32Array(N);
  let s = seed;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < N; i++) e[i] = rnd() * 1e-3;
  const used = new Uint8Array(N);
  const out = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    let best = -1;
    let bv = Infinity;
    for (let i = 0; i < N; i++) if (!used[i] && e[i] < bv) ((bv = e[i]), (best = i));
    used[best] = 1;
    out[best] = Math.floor((k * 256) / N);
    const bx = best % n;
    const by = (best / n) | 0;
    for (const [x, y, w] of kernel) e[((by + y + n) % n) * n + ((bx + x + n) % n)] += w;
  }
  return out;
}

// [dx, dy, peso]: quanto do erro de um ponto vai pra cada vizinho
export const SPREAD = {
  floyd: [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
  // o Atkinson joga fora um quarto do erro: claros e escuros ficam limpos
  atkinson: [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]],
  jarvis: [[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]].map(([x, y, w]) => [x, y, w / 48]),
  stucki: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]].map(([x, y, w]) => [x, y, w / 42]),
  burkes: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]].map(([x, y, w]) => [x, y, w / 32]),
  sierra: [[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]].map(([x, y, w]) => [x, y, w / 32]),
  falsefloyd: [[1, 0, 3 / 8], [0, 1, 3 / 8], [1, 1, 2 / 8]],
  fan: [[1, 0, 7 / 16], [-2, 1, 1 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16]],
  shiau: [[1, 0, 4 / 8], [-2, 1, 1 / 8], [-1, 1, 1 / 8], [0, 1, 2 / 8]],
  shiau2: [[1, 0, 8 / 16], [-3, 1, 1 / 16], [-2, 1, 1 / 16], [-1, 1, 2 / 16], [0, 1, 4 / 16]],
  sierra2: [[1, 0, 4], [2, 0, 3], [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1]].map(([x, y, w]) => [x, y, w / 16]),
  sierralite: [[1, 0, 2 / 4], [-1, 1, 1 / 4], [0, 1, 1 / 4]],
  stevenson: [[2, 0, 32], [-3, 1, 12], [-1, 1, 26], [1, 1, 30], [3, 1, 16], [-2, 2, 12], [0, 2, 26], [2, 2, 12], [-3, 3, 5], [-1, 3, 12], [1, 3, 12], [3, 3, 5]].map(([x, y, w]) => [x, y, w / 200]),
  // os do Kata: o erro vai pra onde não devia e o defeito vira desenho
  drip: [[0, 1, 0.5], [0, 2, 0.28], [0, 4, 0.12], [1, 0, 0.06]],
  sweep: [[1, 0, 0.62], [2, 0, 0.2], [4, 0, 0.1], [0, 1, 0.06]],
  stairs: [[1, 1, 0.7], [1, 0, 0.12], [2, 2, 0.14]],
  comb: [[4, 0, 0.3], [0, 4, 0.36], [4, 4, 0.12], [-4, 4, 0.16]],
  skip: [[2, 0, 0.44], [0, 2, 0.3], [-2, 2, 0.2], [3, 1, 0.04]],
  // Fios: o erro quase todo desce e vira risquinhos em pé
  threads: [[0, 1, 0.72], [1, 0, 0.1], [0, 2, 0.16]],
};

/**
 * Espalha o erro numa imagem pequena (um pixel = um ponto).
 * @param {Uint8Array} px   RGBA; a primeira linha é a de baixo (readPixels)
 * @param {object} o        { kernel, ramp: [[r,g,b]] 0..1, mode, flat, hard }
 *   mode 0/1/3 = pelo tom na rampa; 2 = cor mais próxima; 4 = níveis por canal
 */
export function spreadError(px, w, h, { kernel, ramp, mode = 0, flat = 0, hard = 1, shift = null }) {
  const K = SPREAD[kernel] || SPREAD.floyd;
  const out = new Uint8Array(w * h * 4);
  const n = ramp.length;
  const byTone = mode !== 2 && mode !== 4;
  const C = byTone ? 1 : 3;
  const buf = new Float32Array(w * h * C);
  const labs = mode === 2 ? ramp.map((c) => oklab(...c)) : null;
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4] / 255;
    const g = px[i * 4 + 1] / 255;
    const b = px[i * 4 + 2] / 255;
    if (byTone) {
      const x = (0.299 * r + 0.587 * g + 0.114 * b) * (n - 1);
      const k = Math.min(n - 2, Math.floor(x));
      buf[i] = n < 2 ? 0 : k + Math.min(1, Math.max(0, (x - k - 0.5) / Math.max(0.02, 1 - flat) + 0.5));
    } else {
      buf[i * 3] = r;
      buf[i * 3 + 1] = g;
      buf[i * 3 + 2] = b;
    }
  }
  const err = [0, 0, 0];
  if (shift) for (let i = 0; i < w * h; i++) for (let k = 0; k < C; k++) buf[i * C + k] += shift[i] * (C === 1 ? 0.4 : 0.2);
  // escolhe a cor do ponto i e deixa em err o que faltou
  const pick = (i) => {
      let col;
      const mv = shift ? shift[i] * 0.5 : 0; // a modulação empurra a escolha, não o erro
      if (byTone) {
        const v = buf[i];
        const q = Math.min(n - 1, Math.max(0, Math.round(v + mv)));
        err[0] = v - q;
        col = ramp[q];
      } else if (mode === 4) {
        col = [0, 1, 2].map((k) => Math.min(1, Math.max(0, Math.round((buf[i * 3 + k] + mv * 0.5) * 2) / 2)));
        for (let k = 0; k < 3; k++) err[k] = buf[i * 3 + k] - col[k];
      } else {
        let bd = Infinity;
        const me = oklab(buf[i * 3] + mv * 0.5, buf[i * 3 + 1] + mv * 0.5, buf[i * 3 + 2] + mv * 0.5);
        labs.forEach((p, k) => {
          const dd = (me[0] - p[0]) ** 2 + 1.6 * ((me[1] - p[1]) ** 2 + (me[2] - p[2]) ** 2);
          if (dd < bd) ((bd = dd), (col = ramp[k]));
        });
        for (let k = 0; k < 3; k++) err[k] = Math.max(-1, Math.min(1, buf[i * 3 + k] - col[k]));
      }
      out[i * 4] = Math.round(col[0] * 255);
      out[i * 4 + 1] = Math.round(col[1] * 255);
      out[i * 4 + 2] = Math.round(col[2] * 255);
      out[i * 4 + 3] = 255;
  };
  if (kernel === 'knuth') return (knuth(w, h, buf, C, err, pick, hard), out);
  if (kernel === 'curl') return (curl(w, h, buf, C, err, pick, hard), out);
  // de cima pra baixo na tela, indo e voltando: não deixa rastro pra um lado
  for (let row = 0; row < h; row++) {
    const y = h - 1 - row;
    const dir = row & 1 ? -1 : 1;
    for (let c = 0; c < w; c++) {
      const x = dir > 0 ? c : w - 1 - c;
      pick(y * w + x);
      for (const [dx, dy, wt] of K) {
        const xx = x + dx * dir;
        const yy = y - dy;
        if (xx < 0 || xx >= w || yy < 0) continue;
        for (let k = 0; k < C; k++) buf[(yy * w + xx) * C + k] += err[k] * wt * hard;
      }
    }
  }
  return out;
}

// Knuth: cada ponto tem uma vez de 0 a 63 e só dá erro pra quem ainda vem
const TURN8 = [34, 48, 40, 32, 29, 15, 23, 31, 42, 58, 56, 53, 21, 5, 7, 10, 50, 62, 61, 45, 13, 1, 2, 18, 38, 46, 54, 37, 25, 17, 9, 26, 28, 14, 22, 30, 35, 49, 41, 33, 20, 4, 6, 11, 43, 59, 57, 52, 12, 0, 3, 19, 51, 63, 60, 44, 24, 16, 8, 27, 39, 47, 55, 36];
function knuth(w, h, buf, C, err, pick, hard) {
  const at = [];
  TURN8.forEach((t, i) => (at[t] = [i % 8, i >> 3]));
  for (let t = 0; t < 64; t++) {
    for (let y = at[t][1]; y < h; y += 8) {
      for (let x = at[t][0]; x < w; x += 8) {
        pick(y * w + x);
        let sum = 0;
        for (let pass = 0; pass < 2; pass++) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const X = x + dx;
              const Y = y + dy;
              if ((!dx && !dy) || X < 0 || Y < 0 || X >= w || Y >= h || TURN8[(Y % 8) * 8 + (X % 8)] <= t) continue;
              const k = dx && dy ? 1 : 2;
              if (!pass) sum += k;
              else for (let c = 0; c < C; c++) buf[(Y * w + X) * C + c] += (err[c] * hard * k) / sum;
            }
          }
          if (!sum) break;
        }
      }
    }
  }
}

/** Cor em OKLab: distância entre números parece distância pro olho. */
export function oklab(r, g, b) {
  const l = (v) => (v <= 0.04045 ? Math.max(0, v) / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [l(r), l(g), l(b)];
  const a = Math.cbrt(0.4122215 * R + 0.5363325 * G + 0.051446 * B);
  const m = Math.cbrt(0.2119035 * R + 0.6806995 * G + 0.107397 * B);
  const s = Math.cbrt(0.0883025 * R + 0.2817188 * G + 0.6299787 * B);
  return [0.2104543 * a + 0.7936178 * m - 0.004072 * s, 1.9779985 * a - 2.4285922 * m + 0.4505937 * s, 0.025904 * a + 0.7827718 * m - 0.8086758 * s];
}

// Novelo: anda por uma curva que nunca se cruza (Hilbert) e leva o erro dos
// últimos pontos junto (Riemersma). O desenho não tem direção.
function curl(w, h, buf, C, err, pick, hard) {
  const N = 16;
  const W = Array.from({ length: N }, (_, i) => 16 ** (-i / (N - 1)));
  const past = new Float32Array(N * 3);
  const add = [0, 0, 0];
  let head = 0;
  let side = 1;
  while (side < Math.max(w, h)) side *= 2;
  for (let d = 0; d < side * side; d++) {
    let x = 0;
    let y = 0;
    let t = d;
    for (let s = 1; s < side; s *= 2) {
      const rx = 1 & (t >> 1);
      const ry = 1 & (t ^ rx);
      if (!ry) {
        if (rx) ((x = s - 1 - x), (y = s - 1 - y));
        [x, y] = [y, x];
      }
      x += s * rx;
      y += s * ry;
      t >>= 2;
    }
    if (x >= w || y >= h) continue;
    const i = y * w + x;
    for (let k = 0; k < C; k++) {
      let e = 0;
      for (let j = 0; j < N; j++) e += past[((head - 1 - j + N * 2) % N) * 3 + k] * W[j];
      buf[i * C + k] += add[k] = e * hard;
    }
    pick(i);
    // guarda só o erro deste ponto, sem o que veio dos outros: senão a conta cresce sem fim
    for (let k = 0; k < C; k++) past[head * 3 + k] = err[k] - add[k];
    head = (head + 1) % N;
  }
}

/**
 * A mesma conta de modAt (grain.js), um valor por ponto, pros padrões que se
 * espalham. px: RGBA da imagem pequena, primeira linha embaixo.
 */
export function modField(px, w, h, { kind, amt, size, phase = 0, center = [0.5, 0.5], hide = null }) {
  if (!kind || !amt) return null;
  const out = new Float32Array(w * h);
  const T = Math.PI * 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const px_ = (x + 0.5) / size;
      const py = (h - y - 0.5) / size;
      let m;
      if (kind === 1) m = Math.sin(py * T + 1.6 * Math.sin(px_ * 2.1) + phase);
      else if (kind === 2) {
        const f = (px_ + py) * Math.SQRT1_2 + phase / T;
        m = Math.abs((f - Math.floor(f)) * 2 - 1) * 2 - 1;
      } else if (kind === 3) {
        const a = (x + 0.5 - center[0] * w) / size;
        const b = (y + 0.5 - center[1] * h) / size;
        m = Math.sin(Math.hypot(a, b) * T - Math.atan2(b, a) * 3 - phase);
      } else if (kind === 4) m = Math.sin(((0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255) * size * 0.9 + phase);
      else m = hide ? hide(x / w, y / h) * 2 - 1 : 0;
      out[i] = m * amt;
    }
  return out;
}

/**
 * Ordenar pixels: devolve de quantos pixels de distância cada ponto deve ler.
 * Assim a foto grande é lida com a mesma conta feita na pequena.
 */
export function sortOffsets(px, w, h, { vertical, lo, hi, len, reverse, gap = 0, wide = 1 }) {
  const out = new Float32Array(w * h);
  const N = vertical ? h : w;
  const M = vertical ? w : h;
  const max = Math.max(2, Math.round(N * len));
  const L = new Float32Array(N);
  const at = (m, i) => (vertical ? i * w + m : m * w + i);
  const hop = Math.round(N * gap * 0.5);
  for (let m = 0; m < M; m++) {
    // faixa grossa: as linhas dela andam juntas
    if (m % wide) {
      for (let i = 0; i < N; i++) out[at(m, i)] = out[at(m - 1, i)];
      continue;
    }
    for (let i = 0; i < N; i++) {
      const o = at(m, i) * 4;
      L[i] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
    }
    // cada linha corta num ponto um pouco diferente, senão vira uma parede reta
    const cap = Math.max(2, Math.round(max * (0.55 + 0.45 * Math.abs(Math.sin(m * 12.9898) * 43758.5453 % 1))));
    let a = 0;
    while (a < N) {
      if (L[a] < lo || L[a] > hi) {
        a++;
        continue;
      }
      let b = a;
      let miss = 0;
      while (b < N && b - a < cap && miss <= hop) {
        miss = L[b] >= lo && L[b] <= hi ? 0 : miss + 1;
        b++;
      }
      b -= miss;
      if (b - a > 1) {
        const idx = Array.from({ length: b - a }, (_, k) => a + k).sort((p, q) => (reverse ? L[q] - L[p] : L[p] - L[q]) || p - q);
        for (let k = 0; k < idx.length; k++) out[at(m, a + k)] = idx[k] - (a + k);
      }
      a = b;
    }
  }
  return out;
}

// ---- o assunto da foto e o acerto de luz ----
/** px: RGBA de uma miniatura w×h, primeira linha em cima. */
export function analyze(px, w, h) {
  const N = w * h;
  const L = new Float32Array(N);
  let mr = 0;
  let mg = 0;
  let mb = 0;
  let na = 0;
  for (let i = 0; i < N; i++) {
    const a = px[i * 4 + 3] / 255;
    L[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
    mr += px[i * 4] * a;
    mg += px[i * 4 + 1] * a;
    mb += px[i * 4 + 2] * a;
    na += a;
  }
  na = Math.max(1, na);
  mr /= na;
  mg /= na;
  mb /= na;
  // cor da borda: serve pro Tirar fundo
  const edge = [[], [], []];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x > 1 && y > 1 && x < w - 2 && y < h - 2) continue;
      for (let k = 0; k < 3; k++) edge[k].push(px[(y * w + x) * 4 + k]);
    }
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1] || 0;
  const key = edge.map((e) => med(e) / 255);
  // assunto: o que foge da cor média e da cor da borda, tem detalhe e não
  // está colado no canto
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const o = i * 4;
      const far = Math.hypot(px[o] - mr, px[o + 1] - mg, px[o + 2] - mb) / 255;
      const off = Math.hypot(px[o] / 255 - key[0], px[o + 1] / 255 - key[1], px[o + 2] / 255 - key[2]);
      const g = Math.abs(L[i + 1] - L[i - 1]) + Math.abs(L[i + w] - L[i - w]);
      const cx = x / (w - 1) - 0.5;
      const cy = y / (h - 1) - 0.5;
      const s = ((far * 0.7 + off * 0.8 + g) * (px[o + 3] / 255)) ** 3 * Math.exp(-(cx * cx + cy * cy) * 3);
      sx += x * s;
      sy += y * s;
      sw += s;
    }
  const focus = sw > 1e-6 ? [sx / sw / (w - 1), sy / sw / (h - 1)] : [0.5, 0.5];
  // luz: corta 1% de cada ponta e põe o meio perto do cinza médio
  const sorted = Array.from(L).sort((a, b) => a - b);
  let lo = sorted[Math.floor(N * 0.01)];
  let hi = sorted[Math.floor(N * 0.99)];
  if (hi - lo < 0.15) {
    const m = (hi + lo) / 2;
    lo = Math.max(0, m - 0.2);
    hi = Math.min(1, m + 0.2);
  }
  const mid = Math.min(0.95, Math.max(0.05, (sorted[N >> 1] - lo) / (hi - lo)));
  const gamma = Math.min(1.6, Math.max(0.6, Math.log(0.46) / Math.log(mid)));
  return { focus, key, lo, hi, gamma };
}

/**
 * Nota de um resultado (0 a 1), pra Sorte mostrar só os bons.
 * out e src: RGBA do mesmo tamanho. Gosta de contraste, de mais de uma cor
 * mandando, e de ainda dar pra reconhecer a foto.
 */
export function scoreResult(out, src, w, h) {
  const B = 6; // blocos grandes: o pontilhado some e sobra o desenho
  const gx = Math.floor(w / B);
  const gy = Math.floor(h / B);
  if (gx < 2 || gy < 2) return 0;
  const a = [];
  const b = [];
  const bins = new Map();
  for (let y = 0; y < gy; y++)
    for (let x = 0; x < gx; x++) {
      let la = 0;
      let lb = 0;
      for (let j = 0; j < B; j++)
        for (let i = 0; i < B; i++) {
          const o = ((y * B + j) * w + x * B + i) * 4;
          la += 0.299 * out[o] + 0.587 * out[o + 1] + 0.114 * out[o + 2];
          lb += 0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2];
          const k = (out[o] >> 6) * 16 + (out[o + 1] >> 6) * 4 + (out[o + 2] >> 6);
          bins.set(k, (bins.get(k) || 0) + 1);
        }
      a.push(la / (B * B * 255));
      b.push(lb / (B * B * 255));
    }
  const mean = (v) => v.reduce((p, c) => p + c, 0) / v.length;
  const ma = mean(a);
  const mb = mean(b);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  const like = Math.abs(ab / Math.sqrt(aa * bb + 1e-9));
  const contrast = Math.min(1, Math.sqrt(aa / a.length) / 0.2);
  const total = gx * gy * B * B;
  const shares = [...bins.values()].map((v) => v / total).filter((v) => v > 0.03);
  const colors = Math.min(1, shares.length / 4) * (1 - Math.max(0, Math.max(...shares, 0) - 0.6) * 2);
  return 0.38 * contrast + 0.32 * Math.max(0, colors) + 0.3 * Math.min(1, like * 1.4);
}

/**
 * Tirar fundo: parte das bordas da foto e apaga tudo que tem a cor delas e
 * está ligado a elas. Um claro no meio do assunto não some junto.
 * px: RGBA w×h. Devolve o alfa (0 a 255), já com a beirada suave.
 */
export function cutBackground(px, w, h, tol) {
  const N = w * h;
  const out = new Uint8Array(N).fill(255);
  if (tol <= 0) return out;
  const lim = (tol * 1.6 * 255) ** 2;
  const step = (tol * 0.55 * 255) ** 2;
  const stack = [];
  const seen = new Uint8Array(N);
  // cada pedaço da borda é a sua própria referência: fundo com degradê também sai
  const push = (i, r, g, b) => {
    if (seen[i]) return;
    const o = i * 4;
    const d = (px[o] - r) ** 2 + (px[o + 1] - g) ** 2 + (px[o + 2] - b) ** 2;
    if (d > step) return;
    seen[i] = 1;
    stack.push(i);
  };
  const { key } = analyze(px, w, h);
  const K = key.map((v) => v * 255);
  const near = (o) => (px[o] - K[0]) ** 2 + (px[o + 1] - K[1]) ** 2 + (px[o + 2] - K[2]) ** 2 < lim;
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (near((y * w + x) * 4)) push(y * w + x, ...px.subarray((y * w + x) * 4, (y * w + x) * 4 + 3));
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (near((y * w + x) * 4)) push(y * w + x, ...px.subarray((y * w + x) * 4, (y * w + x) * 4 + 3));
  while (stack.length) {
    const i = stack.pop();
    if (!near(i * 4)) continue;
    out[i] = 0;
    const x = i % w;
    const o = i * 4;
    if (x > 0) push(i - 1, px[o], px[o + 1], px[o + 2]);
    if (x < w - 1) push(i + 1, px[o], px[o + 1], px[o + 2]);
    if (i >= w) push(i - w, px[o], px[o + 1], px[o + 2]);
    if (i < N - w) push(i + w, px[o], px[o + 1], px[o + 2]);
  }
  // beirada suave: média 3×3
  const soft = new Uint8Array(N);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) ((s += out[j * w + i]), n++);
      soft[y * w + x] = s / n;
    }
  return soft;
}

// ---- a forma vira ordem de preenchimento ----
// distância ao quadrado até o ponto mais próximo, numa linha (parábolas)
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = f[v[k]] + (q - v[k]) ** 2;
  }
}
function edt(g, n) {
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = g[y * n + x];
    edt1d(f, n, d, v, z);
    for (let y = 0; y < n; y++) g[y * n + x] = d[y];
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) f[x] = g[y * n + x];
    edt1d(f, n, d, v, z);
    for (let x = 0; x < n; x++) g[y * n + x] = Math.sqrt(d[x]);
  }
}
/**
 * alpha: n×n de 0 a 1. Devolve { rank, cover }: rank diz em que tom cada ponto
 * acende (o miolo da forma primeiro, depois ela cresce até encher a casa);
 * cover é o tom em que a forma está do tamanho certo.
 */
export function rankShape(alpha, n) {
  const N = n * n;
  const out = new Float64Array(N);
  const inn = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = alpha[i];
    out[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, 0.5 - a) ** 2;
    inn[i] = a >= 1 ? 1e10 : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
  }
  edt(out, n);
  edt(inn, n);
  const BINS = 8192;
  const count = new Uint32Array(BINS + 1);
  let lo = Infinity;
  let hi = -Infinity;
  const d = out;
  for (let i = 0; i < N; i++) {
    d[i] = Math.min(4 * n, out[i]) - Math.min(4 * n, inn[i]);
    lo = Math.min(lo, d[i]);
    hi = Math.max(hi, d[i]);
  }
  const span = Math.max(1e-6, hi - lo);
  const bin = (x) => ((x - lo) / span) * (BINS - 1);
  for (let i = 0; i < N; i++) count[Math.floor(bin(d[i])) + 1]++;
  for (let i = 1; i <= BINS; i++) count[i] += count[i - 1];
  const at = (x) => {
    const b = Math.min(BINS - 1, Math.max(0, bin(x)));
    const i = Math.floor(b);
    return (count[i] + (count[i + 1] - count[i]) * (b - i)) / N;
  };
  const rank = new Float32Array(N);
  for (let i = 0; i < N; i++) rank[i] = at(d[i]);
  return { rank, cover: Math.min(0.98, Math.max(0.02, at(0))) };
}
