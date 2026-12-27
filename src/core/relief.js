// A arte em relevo: a luz de cada ponto vira altura. Sai um .stl fechado (sem
// furo nem parede solta), pronto pra impressora 3D ou pro Blender.

/** Luz de 0 a 1 por casa, a partir de RGBA. soft: raio do desfoque, em casas. */
export function heightsOf(data, w, h, { soft = 0, dark = false } = {}) {
  let z = new Float32Array(w * h);
  let lo = 1;
  let hi = 0;
  for (let i = 0; i < z.length; i++) {
    const v = (data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722) / 255;
    z[i] = v;
    lo = Math.min(lo, z[i]);
    hi = Math.max(hi, z[i]);
  }
  const span = hi - lo || 1;
  for (let i = 0; i < z.length; i++) z[i] = dark ? (hi - z[i]) / span : (z[i] - lo) / span;
  const r = Math.round(soft);
  if (r < 1) return z;
  // duas passadas de média: fica perto de um desfoque de verdade
  for (let pass = 0; pass < 2; pass++) {
    for (const [n, m, step, jump] of [[w, h, 1, w], [h, w, w, 1]]) {
      const out = new Float32Array(z.length);
      for (let k = 0; k < m; k++) {
        const at = (i) => z[k * jump + Math.min(n - 1, Math.max(0, i)) * step];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < n; i++) {
          out[k * jump + i * step] = sum / (2 * r + 1);
          sum += at(i + r + 1) - at(i - r);
        }
      }
      z = out;
    }
  }
  return z;
}

/** z: altura de 0 a 1 em cada canto da grade w×h; tudo em milímetros. */
export function reliefStl(z, w, h, { width, rise, base }) {
  const step = width / (w - 1);
  const edge = 2 * (w - 1) + 2 * (h - 1);
  const count = 2 * (w - 1) * (h - 1) + edge * 3;
  const buf = new ArrayBuffer(84 + count * 50);
  const v = new DataView(buf);
  [...'Kata'].forEach((c, i) => v.setUint8(i, c.charCodeAt(0)));
  v.setUint32(80, count, true);
  let o = 84;
  // a imagem desce, o mundo sobe: o y vai virado
  const top = (x, y) => [x * step, (h - 1 - y) * step, base + z[y * w + x] * rise];
  const low = ([x, y]) => [x, y, 0];
  const tri = (a, b, c) => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const len = Math.hypot(...n) || 1;
    for (const k of [n[0] / len, n[1] / len, n[2] / len, ...a, ...b, ...c]) (v.setFloat32(o, k, true), (o += 4));
    o += 2;
  };
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const [a, b, c, d] = [top(x, y), top(x + 1, y), top(x + 1, y + 1), top(x, y + 1)];
      // corta o quadrado pela diagonal mais plana: as bordas ficam limpas
      if (Math.abs(a[2] - c[2]) <= Math.abs(b[2] - d[2])) (tri(a, d, c), tri(a, c, b));
      else (tri(a, d, b), tri(b, d, c));
    }
  // a volta, no sentido contrário ao relógio visto de cima
  const ring = [];
  for (let x = 0; x < w - 1; x++) ring.push(top(x, h - 1));
  for (let y = h - 1; y > 0; y--) ring.push(top(w - 1, y));
  for (let x = w - 1; x > 0; x--) ring.push(top(x, 0));
  for (let y = 0; y < h - 1; y++) ring.push(top(0, y));
  const mid = [width / 2, ((h - 1) * step) / 2, 0];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    tri(low(a), low(b), b);
    tri(low(a), b, a);
    tri(low(b), low(a), mid);
  });
  return new Blob([buf], { type: 'model/stl' });
}

/** A arte em letras de bloco. O fundo escuro fica vazio. */
export function blockText(data, w, h) {
  const z = heightsOf(data, w, h);
  const ink = ' ░▒▓█';
  const lines = [];
  for (let y = 0; y < h; y++) {
    let line = '';
    for (let x = 0; x < w; x++) line += ink[Math.min(4, Math.floor(z[y * w + x] * 5))];
    lines.push(line.trimEnd());
  }
  return lines.join('\n');
}
