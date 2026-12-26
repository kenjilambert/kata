// Faz uma imagem repetir sem emenda. A sobra de um lado entra por baixo do
// outro, e o corte passa por onde os dois já são mais parecidos: o pontilhado
// continua nítido, sem a faixa borrada de quando só se mistura.

/** A linha de menor diferença de cima a baixo. closed: começa e termina junto. */
export function bestCut(cost, w, h, closed) {
  const run = (start) => {
    const sum = new Float64Array(w * h).fill(Infinity);
    for (let x = 0; x < w; x++) if (start < 0 || x === start) sum[x] = cost[x];
    for (let y = 1; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let b = sum[(y - 1) * w + x];
        if (x) b = Math.min(b, sum[(y - 1) * w + x - 1]);
        if (x < w - 1) b = Math.min(b, sum[(y - 1) * w + x + 1]);
        sum[y * w + x] = b + cost[y * w + x];
      }
    }
    let x = Math.max(0, start);
    const last = (h - 1) * w;
    for (let i = 0; i < w; i++) if ((start < 0 || Math.abs(i - start) < 2) && sum[last + i] < sum[last + x]) x = i;
    const path = new Int32Array(h);
    path[h - 1] = x;
    for (let y = h - 2; y >= 0; y--) {
      let to = x;
      for (const n of [x - 1, x + 1]) if (n >= 0 && n < w && sum[y * w + n] < sum[y * w + to]) to = n;
      path[y] = x = to;
    }
    return path;
  };
  const free = run(-1);
  return closed && Math.abs(free[0] - free[h - 1]) > 1 ? run(free[h >> 1]) : free;
}

// costura os lados; pra costurar em cima e embaixo, a imagem entra deitada
function sew({ data, w, h }, over, soft, closed) {
  const m = Math.max(2, Math.min(w >> 1, Math.round(over)));
  const W = w - m;
  const cost = new Float32Array(m * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < m; x++) {
      const a = (y * w + x) * 4;
      const b = a + W * 4;
      cost[y * m + x] = (data[a] - data[b]) ** 2 + (data[a + 1] - data[b + 1]) ** 2 + (data[a + 2] - data[b + 2]) ** 2 + 4;
    }
  }
  const cut = bestCut(cost, m, h, closed);
  const out = new Uint8ClampedArray(W * h * 4);
  const s = Math.max(0, soft * m * 0.5);
  for (let y = 0; y < h; y++) {
    out.set(data.subarray(y * w * 4, (y * w + W) * 4), y * W * 4);
    // a maciez nunca passa da sobra: na beirada tem que ser só um lado
    const r = Math.min(s, cut[y], m - 1 - cut[y]);
    for (let x = 0; x < m; x++) {
      const k = r > 0.5 ? Math.max(0, Math.min(1, (x - cut[y] + r) / (2 * r))) : x >= cut[y] ? 1 : 0;
      const a = (y * w + x) * 4;
      const o = (y * W + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = data[a + c] * k + data[a + W * 4 + c] * (1 - k);
    }
  }
  return { data: out, w: W, h };
}

// deita a imagem: linha vira coluna
const lay = ({ data, w, h }) => {
  const from = new Uint32Array(data.buffer, data.byteOffset, w * h);
  const to = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) to[x * h + y] = from[y * w + x];
  return { data: new Uint8ClampedArray(to.buffer), w: h, h: w };
};

/** img: { data, w, h }. over e soft de 0 a 1. */
export function seamless(img, { mode = 'cut', over = 0.2, soft = 0 } = {}) {
  if (mode === 'mirror') {
    const { data, w, h } = img;
    const from = new Uint32Array(data.buffer, data.byteOffset, w * h);
    const to = new Uint32Array(w * h * 4);
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) to[y * w * 2 + x] = from[(y < h ? y : 2 * h - 1 - y) * w + (x < w ? x : 2 * w - 1 - x)];
    return { data: new Uint8ClampedArray(to.buffer), w: w * 2, h: h * 2 };
  }
  const sides = sew(img, img.w * over, soft, false);
  return lay(sew(lay(sides), img.h * over, soft, true));
}
