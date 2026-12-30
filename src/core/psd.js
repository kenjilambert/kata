// PSD com camadas, escrito aqui mesmo: abre no Photoshop, no Photopea, no
// Affinity e no Procreate. Cada camada entra já comprimida, então dá pra juntar
// muitas sem guardar todas abertas na memória.
import { srgbProfile } from './icc.js';
const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);

class Out {
  constructor() {
    this.parts = [];
    this.size = 0;
  }
  add(b) {
    this.parts.push(b);
    this.size += b.length;
    return this;
  }
  num(v, bytes) {
    const b = new Uint8Array(bytes);
    let n = v < 0 ? v + 2 ** (bytes * 8) : v;
    for (let i = bytes - 1; i >= 0; i--) ((b[i] = n % 256), (n = Math.floor(n / 256)));
    return this.add(b);
  }
  text(s) {
    return this.add(latin(s));
  }
  // um bloco com o tamanho na frente
  block(other, pad = 1) {
    const extra = (pad - (other.size % pad)) % pad;
    this.num(other.size + extra, 4);
    other.parts.forEach((p) => this.add(p));
    if (extra) this.add(new Uint8Array(extra));
    return this;
  }
}

/** Uma linha em PackBits, a compressão do formato. */
export function packBits(src, from, n, out, at) {
  const end = from + n;
  let i = from;
  while (i < end) {
    let run = 1;
    while (run < 128 && i + run < end && src[i + run] === src[i]) run++;
    if (run > 2) {
      out[at++] = 257 - run;
      out[at++] = src[i];
      i += run;
      continue;
    }
    const start = i;
    while (i < end && i - start < 128 && !(i + 2 < end && src[i] === src[i + 1] && src[i] === src[i + 2])) i++;
    out[at++] = i - start - 1;
    out.set(src.subarray(start, i), at);
    at += i - start;
  }
  return at;
}

// um canal de RGBA, só o retângulo pedido
function channel(data, W, k, [x0, y0, x1, y1]) {
  const w = x1 - x0;
  const h = y1 - y0;
  const line = new Uint8Array(w);
  const out = new Uint8Array(h * (w + Math.ceil(w / 128) + 2));
  const rows = new Uint8Array(h * 2);
  let at = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0, o = ((y + y0) * W + x0) * 4 + k; x < w; x++, o += 4) line[x] = data[o];
    const end = packBits(line, 0, w, out, at);
    rows[y * 2] = (end - at) >> 8;
    rows[y * 2 + 1] = (end - at) & 255;
    at = end;
  }
  return { rows, body: out.slice(0, at) };
}

/** O menor retângulo com alguma coisa dentro. */
export function boundsOf(data, w, h) {
  const px = new Uint32Array(data.buffer, data.byteOffset, w * h);
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[y * w + x] >>> 24 === 0) continue;
      if (x < x0) x0 = x;
      if (x >= x1) x1 = x + 1;
      if (y < y0) y0 = y;
      y1 = y + 1;
    }
  }
  return x1 > x0 ? [x0, y0, x1, y1] : [0, 0, 1, 1];
}

export function createPsd(w, h, dpi = 72) {
  const layers = [];
  // pasta: uma camada vazia fecha por baixo e outra, com o nome, abre por cima
  const mark = (name, sect) => layers.push({ name, blend: 'norm', opacity: 100, clip: false, hidden: false, sect, box: [0, 0, 0, 0], ch: [0, 1, 2, 3].map(() => ({ rows: new Uint8Array(0), body: new Uint8Array(0) })) });
  let inside = '';
  let title = '';
  const folder = (id, name = '') => {
    if (id === inside) return;
    if (inside) mark(title, 1);
    if (id) mark('</Layer group>', 3);
    inside = id;
    title = name;
  };
  return {
    /** As próximas camadas entram na pasta id. Vazio fecha a que está aberta. */
    folder,
    /** De baixo pra cima. blend: a chave de 4 letras do formato. */
    add({ name, data, blend = 'norm', opacity = 100, clip = false, hidden = false }) {
      const box = boundsOf(data, w, h);
      layers.push({ name, blend, opacity, clip, hidden, box, ch: [3, 0, 1, 2].map((k) => channel(data, w, k, box)) });
    },
    /** flat: a arte pronta, que programas sem camada mostram. */
    finish(flat) {
      folder('');
      const file = new Out().text('8BPS').num(1, 2).add(new Uint8Array(6)).num(3, 2).num(h, 4).num(w, 4).num(8, 2).num(3, 2).num(0, 4);
      const res = new Out().text('8BIM').num(1005, 2).num(0, 2).num(16, 4);
      for (let i = 0; i < 2; i++) res.num(Math.round(dpi * 65536), 4).num(1, 2).num(1, 2);
      const icc = srgbProfile();
      res.text('8BIM').num(1039, 2).num(0, 2).num(icc.length, 4).add(icc);
      file.block(res);

      const info = new Out().num(layers.length, 2);
      for (const l of layers) {
        const [x0, y0, x1, y1] = l.box;
        info.num(y0, 4).num(x0, 4).num(y1, 4).num(x1, 4).num(4, 2);
        l.ch.forEach((c, i) => info.num(i - 1, 2).num(2 + c.rows.length + c.body.length, 4));
        info.text('8BIM').text(l.blend).num(Math.round(l.opacity * 2.55), 1).num(l.clip ? 1 : 0, 1).num(l.hidden ? 10 : 8, 1).num(0, 1);
        const extra = new Out().num(0, 4).num(0, 4);
        const short = latin(l.name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 31) || 'Kata');
        extra.num(short.length, 1).add(short).add(new Uint8Array((4 - ((short.length + 1) % 4)) % 4));
        // o nome inteiro, com acento
        const uni = new Out().num(l.name.length, 4);
        for (const c of l.name.split('')) uni.num(c.charCodeAt(0), 2);
        extra.text('8BIM').text('luni').block(uni, 4);
        if (l.sect) extra.text('8BIM').text('lsct').num(12, 4).num(l.sect, 4).text('8BIM').text('pass');
        info.block(extra);
      }
      for (const l of layers) for (const c of l.ch) info.num(1, 2).add(c.rows).add(c.body);
      file.block(new Out().block(info, 4).num(0, 4));

      const all = [0, 1, 2].map((k) => channel(flat, w, k, [0, 0, w, h]));
      file.num(1, 2);
      all.forEach((c) => file.add(c.rows));
      all.forEach((c) => file.add(c.body));
      return new Blob(file.parts, { type: 'image/vnd.adobe.photoshop' });
    },
  };
}

/** Cor e transparência de volta, a partir da camada sobre preto e sobre branco. */
export function unmatte(black, white, color = null) {
  const out = new Uint8ClampedArray(black.length);
  for (let i = 0; i < out.length; i += 4) {
    const a = 255 - Math.max(0, Math.min(255, Math.round((white[i] - black[i] + white[i + 1] - black[i + 1] + white[i + 2] - black[i + 2]) / 3)));
    if (!a) continue;
    for (let k = 0; k < 3; k++) out[i + k] = color ? color[i + k] : (black[i + k] * 255) / a;
    out[i + 3] = a;
  }
  return out;
}
