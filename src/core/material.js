// A arte vira material pra 3D: cor, relevo, altura, aspereza, metal e sombra
// dos vãos. Só conta, sem tela: roda no worker (heavy.js) e nos testes.
// As medidas são fração da largura, então a prévia pequena e o arquivo grande
// saem com o mesmo relevo.

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const MATERIAL = { from: 'light', inks: [], amt: 100, soft: 14, crisp: 0, detail: 100, invert: false, wrap: true, rough: 55, roughBy: 0, metal: 'none', metalCut: 50, ao: 60, flip: false };

/** As cores que mandam na arte: [{ color, share, h }], da mais escura pra mais clara. flat: a arte é toda de cor chapada. */
export function mainInks({ data, w, h }, max = 6) {
  const bins = new Map();
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 60000)));
  let all = 0;
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
      const b = bins.get(k) || [0, 0, 0, 0];
      b[0]++;
      for (let c = 0; c < 3; c++) b[c + 1] += data[i + c];
      bins.set(k, b);
      all++;
    }
  const inks = [];
  let seen = 0;
  for (const [n, r, g, b] of [...bins.values()].sort((a, z) => z[0] - a[0])) {
    const c = [r / n, g / n, b / n];
    const near = inks.find((o) => Math.hypot(o.c[0] - c[0], o.c[1] - c[1], o.c[2] - c[2]) < 48);
    if (near) ((near.share += n / all), (seen += n));
    else if (inks.length < max && n / all > 0.008) (inks.push({ c, share: n / all }), (seen += n));
  }
  const lum = (o) => o.c[0] * 0.2126 + o.c[1] * 0.7152 + o.c[2] * 0.0722;
  inks.sort((a, z) => lum(a) - lum(z));
  return {
    flat: inks.length > 1 && seen / all > 0.86,
    inks: inks.map((o, i) => ({ color: '#' + o.c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''), share: o.share, h: inks.length > 1 ? Math.round((i / (inks.length - 1)) * 100) : 50 })),
  };
}

// média numa linha, com raio quebrado: a prévia e o arquivo combinam
function smear(src, out, start, step, n, r, wrap) {
  const k = Math.floor(r);
  const f = r - k;
  const total = 2 * r + 1;
  const at = wrap ? (i) => src[start + (((i % n) + n) % n) * step] : (i) => src[start + (i < 0 ? 0 : i >= n ? n - 1 : i) * step];
  let sum = 0;
  for (let i = -k; i <= k; i++) sum += at(i);
  for (let i = 0; i < n; i++) {
    out[start + i * step] = (sum + f * (at(i - k - 1) + at(i + k + 1))) / total;
    sum += at(i + k + 1) - at(i - k);
  }
}
export function blurred(z, w, h, r, wrap = true, times = 2) {
  if (r < 0.02) return z;
  let a = z;
  for (let t = 0; t < times; t++) {
    const b = new Float32Array(z.length);
    for (let y = 0; y < h; y++) smear(a, b, y * w, 1, w, Math.min(r, w / 2 - 1), wrap);
    const c = new Float32Array(z.length);
    for (let x = 0; x < w; x++) smear(b, c, x, w, h, Math.min(r, h / 2 - 1), wrap);
    a = c;
  }
  return a;
}

/** Altura de 0 a 1 em cada ponto. */
export function heightOf({ data, w, h }, o) {
  o = { ...MATERIAL, ...o };
  let z = new Float32Array(w * h);
  if (o.from === 'ink' && o.inks.length) {
    const ink = o.inks.map((i) => [1, 3, 5].map((k) => parseInt(i.color.slice(k, k + 2), 16)));
    const up = o.inks.map((i) => i.h / 100);
    for (let p = 0, i = 0; p < z.length; p++, i += 4) {
      let a = 1e9, b = 1e9, ka = 0, kb = 0;
      for (let k = 0; k < ink.length; k++) {
        const c = ink[k];
        const d = (data[i] - c[0]) ** 2 + (data[i + 1] - c[1]) ** 2 + (data[i + 2] - c[2]) ** 2;
        if (d < a) ((b = a), (kb = ka), (a = d), (ka = k));
        else if (d < b) ((b = d), (kb = k));
      }
      // na beirada entre duas cores a altura passa de uma pra outra
      const t = ink.length > 1 ? Math.sqrt(a) / (Math.sqrt(a) + Math.sqrt(b) || 1) : 0;
      z[p] = up[ka] + (up[kb] - up[ka]) * t;
    }
  } else {
    let lo = 1, hi = 0;
    for (let p = 0, i = 0; p < z.length; p++, i += 4) {
      const v = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
      z[p] = v;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const span = hi - lo || 1;
    for (let p = 0; p < z.length; p++) z[p] = (z[p] - lo) / span;
  }
  z = blurred(z, w, h, w * 0.03 * (o.soft / 100) ** 2, o.wrap);
  if (o.detail !== 100) {
    const low = blurred(z, w, h, w * 0.008, o.wrap);
    for (let p = 0; p < z.length; p++) z[p] = low[p] + ((z[p] - low[p]) * o.detail) / 100;
  }
  const gain = 1 + (o.crisp / 100) ** 2 * 14;
  for (let p = 0; p < z.length; p++) {
    const v = clamp((z[p] - 0.5) * gain + 0.5);
    z[p] = o.invert ? 1 - v : v;
  }
  return z;
}

/** Todos os mapas: { w, h, height (0 a 1), normal (RGBA), orm (RGBA: vãos, aspereza, metal) }. */
export function materialOf(img, o) {
  o = { ...MATERIAL, ...o };
  const { w, h } = img;
  const z = heightOf(img, o);
  const normal = new Uint8ClampedArray(w * h * 4);
  const orm = new Uint8ClampedArray(w * h * 4);
  // 100% = altura de 2% da largura da imagem
  const rise = (w * 0.02 * o.amt) / 100 / 8;
  const deep = o.ao > 0 ? [0.006, 0.02].map((r) => blurred(z, w, h, w * r, o.wrap)) : null;
  const green = o.flip ? -1 : 1;
  const cut = o.metalCut / 100;
  for (let y = 0; y < h; y++) {
    const up = (y ? y - 1 : o.wrap ? h - 1 : 0) * w;
    const dn = (y < h - 1 ? y + 1 : o.wrap ? 0 : y) * w;
    const md = y * w;
    for (let x = 0; x < w; x++) {
      const l = x ? x - 1 : o.wrap ? w - 1 : 0;
      const r = x < w - 1 ? x + 1 : o.wrap ? 0 : x;
      const gx = (z[up + r] + 2 * z[md + r] + z[dn + r] - z[up + l] - 2 * z[md + l] - z[dn + l]) * rise;
      const gy = (z[dn + l] + 2 * z[dn + x] + z[dn + r] - z[up + l] - 2 * z[up + x] - z[up + r]) * rise;
      const k = 127.5 / Math.sqrt(gx * gx + gy * gy + 1);
      const p = md + x;
      const i = p * 4;
      normal[i] = 127.5 - gx * k;
      normal[i + 1] = 127.5 + gy * k * green; // a imagem desce, o verde sobe
      normal[i + 2] = 127.5 + k;
      normal[i + 3] = 255;
      const v = z[p];
      orm[i] = deep ? 255 * (1 - clamp((Math.max(0, deep[0][p] - v) + Math.max(0, deep[1][p] - v)) * 1.1) * (o.ao / 100)) : 255;
      orm[i + 1] = 255 * Math.min(1, Math.max(0.03, o.rough / 100 + ((v - 0.5) * o.roughBy) / 100));
      orm[i + 2] = o.metal === 'all' || (o.metal === 'high' && v >= cut) || (o.metal === 'low' && v < cut) ? 255 : 0;
      orm[i + 3] = 255;
    }
  }
  return { w, h, height: z, normal, orm };
}
