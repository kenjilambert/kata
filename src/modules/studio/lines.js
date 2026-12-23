// SVG dos efeitos de linha: a mesma conta do shader, feita aqui, com cada linha
// saindo como traço de verdade (pra plotter e serigrafia).
export const LINE_FX = ['ridge', 'squig', 'stipple', 'paths', 'stitch'];
const buf = new DataView(new ArrayBuffer(4));
const bits = (v) => (buf.setFloat32(0, v), buf.getUint32(0));
/** A mesma conta de hash(vec2) do shader. */
export function hash(x, y) {
  let h = (Math.imul(bits(Math.fround(x + 17.25)), 1664525) + Math.imul(bits(Math.fround(y + 31.5)), 1013904223)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h >>> 8) / 16777216;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));
const hex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const f1 = (v) => String(Math.round(v * 10) / 10);

/** Média da cor em volta de um ponto, por tabela somada. px: RGBA, y pra baixo. */
function averager(px, w, h) {
  const t = [0, 1, 2].map(() => new Float64Array((w + 1) * (h + 1)));
  for (let y = 0; y < h; y++)
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let x = 0; x < w; x++) {
        s += px[(y * w + x) * 4 + c];
        t[c][(y + 1) * (w + 1) + x + 1] = t[c][y * (w + 1) + x + 1] + s;
      }
    }
  return (x, y, size) => {
    const r = Math.max(0.5, size / 2);
    const [a, b] = [clamp(Math.floor(x - r), 0, w - 1), clamp(Math.floor(y - r), 0, h - 1)];
    const [c, d] = [clamp(Math.ceil(x + r), a + 1, w), clamp(Math.ceil(y + r), b + 1, h)];
    const n = (c - a) * (d - b) * 255;
    return t.map((T) => (T[d * (w + 1) + c] - T[b * (w + 1) + c] - T[d * (w + 1) + a] + T[b * (w + 1) + a]) / n);
  };
}
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

/** id: efeito; v: valores; unit: pixels por unidade; ramp: cores da mais escura à mais clara; bg: fundo. */
export function linesSvg(id, v, px, w, h, { unit, ramp, bg }) {
  const avg = averager(px, w, h);
  const top = ramp.length - 1;
  const tone = (t) => (top < 1 ? ramp[0] : ramp[1 + Math.floor(clamp(t, 0, 0.999) * top)]);
  const pickInk = (mode, t, c) => (mode === 1 ? hex(c.map((x) => Math.round(x * 12) / 12)) : mode === 2 ? ramp[top] : tone(t));
  const strokes = new Map(); // cor|grossura → caminho
  let count = 0;
  const add = (color, width, d) => {
    const k = `${color}|${Math.max(0.2, Math.round(width * 5) / 5)}`;
    strokes.set(k, (strokes.get(k) || '') + d);
    count++;
  };
  // corta um traço comprido onde a cor ou a grossura muda, sem deixar buraco
  const run = () => {
    let k = '';
    let pts = [];
    let args = null;
    const flush = () => {
      if (pts.length > 1) add(args[0], args[1], 'M' + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L'));
    };
    return {
      to(x, y, color, width) {
        const wd = Math.round(width * 2.5) / 2.5;
        const q = color + wd;
        if (q !== k) {
          pts.push([x, y]);
          if (k) flush();
          k = q;
          args = [color, wd];
          pts = [];
        }
        pts.push([x, y]);
      },
      cut: () => (flush(), (k = ''), (pts = [])),
    };
  };
  const extra = [];
  if (id === 'ridge') {
    const [n, amt, thick, soft, mode] = v;
    const A = amt * 0.0011;
    const step = Math.max(1, w / 900);
    const cols = Math.ceil(w / step) + 1;
    const line = new Float32Array(cols).fill(-9);
    const S = 2 ** (1 + soft * 0.06);
    for (let j = 0; j < n; j++) {
      const y = (j + 0.5) / n;
      const r = run();
      for (let i = 0; i < cols; i++) {
        const x = Math.min(w, i * step);
        const c = avg(x, (1 - y) * h, S);
        const t = lum(c);
        const g = y - 0.5 / n + t * A;
        if (g > line[i]) {
          line[i] = g;
          r.to(x, (1 - g) * h, pickInk(mode, t * 1.15, avg(x, (1 - y) * h, 14)), ((thick * 0.02) / n) * h);
        } else r.cut();
      }
      r.cut();
    }
  } else if (id === 'squig') {
    const [n, amt, freq, thick, ang, mode] = v;
    const M = Math.max(w, h);
    const a = (ang * Math.PI) / 180;
    const [c0, s0] = [Math.cos(a), Math.sin(a)];
    const W = freq * 0.01 * n * 2.4;
    const R = Math.hypot(w, h) / M;
    const dx = Math.max(0.0008, Math.min(0.004, 0.45 / W));
    // o giro do shader: p = R * q, então q = p * R; y do quadro pra cima
    const back = (x, y) => [(x * c0 + y * s0) * M + w / 2, h / 2 - (-x * s0 + y * c0) * M];
    const turn = (x, y) => back(x, y);
    for (let j = Math.floor(-R * n); j <= R * n; j++) {
      const r = run();
      const ph = hash(j, 3) * 6.28;
      for (let x = -R; x <= R; x += dx) {
        const [u, y] = turn(x, (j + 0.5) / n);
        if (u < -20 || u > w + 20 || y < -20 || y > h + 20) {
          r.cut();
          continue;
        }
        const c = avg(clamp(u, 0, w - 1), clamp(y, 0, h - 1), (M / n) * 0.7);
        const t = lum(c);
        const e = Math.sin(x * W + ph) * smooth(0.05, 0.95, t) * amt * 0.0062;
        const [X, Y] = turn(x, (j + 0.5 + e) / n);
        r.to(X, Y, pickInk(mode, t * 1.2, c), ((thick * 0.01 * (0.45 + 0.9 * t)) / n) * M);
      }
      r.cut();
    }
  } else if (id === 'paths') {
    const [n, lo, hi, shape, mode, , seed] = v;
    const s = w / n;
    const rows = Math.ceil(h / s);
    const parts = n * rows > 5000 ? 1 : 4;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < n; x++) {
        const flip = hash(x + seed * 3.3, y + seed * 3.3) < 0.5;
        const at = (a, b) => [(x + (flip ? 1 - a : a)) * s, h - (y + b) * s];
        for (const far of [0, 1])
          for (let k = 0; k < parts; k++) {
            const p = (q) => {
              if (shape === 1) return far ? at(0.5 + q * 0.5, 1 - q * 0.5) : at(q * 0.5, 0.5 - q * 0.5);
              const g = (q * Math.PI) / 2;
              return far ? at(1 - Math.cos(g) / 2, 1 - Math.sin(g) / 2) : at(Math.cos(g) / 2, Math.sin(g) / 2);
            };
            const [a, b, m] = [p(k / parts), p((k + 1) / parts), p((k + 0.5) / parts)];
            const c = avg(m[0], m[1], s * 0.6);
            const t = lum(c);
            const wd = (lo + (hi - lo) * smooth(0.04, 0.9, t)) * 0.007 * s;
            if (wd < 0.15) continue;
            const d = shape === 1 ? `M${a.map(f1).join(' ')}L${b.map(f1).join(' ')}` : `M${a.map(f1).join(' ')}A${f1(s / 2)} ${f1(s / 2)} 0 0 ${flip ? 1 : 0} ${b.map(f1).join(' ')}`;
            add(pickInk(mode, t * 1.2, c), wd, d);
          }
      }
  } else if (id === 'stipple') {
    const [size, jit, grow, inv, mode, , seed] = v;
    const s = Math.max(2, size * unit);
    const dots = new Map();
    for (let y = -1; y <= Math.ceil(h / s); y++)
      for (let x = -1; x <= Math.ceil(w / s); x++) {
        const cx = (x + 0.5 + (hash(x + seed, y + seed) - 0.5) * jit * 0.0095) * s;
        const cy = h - (y + 0.5 + (hash(x + seed + 71, y + seed + 71) - 0.5) * jit * 0.0095) * s;
        const c = avg(clamp(cx, 0, w - 1), clamp(cy, 0, h - 1), s);
        const t = lum(c);
        const r = Math.sqrt(clamp(inv ? 1 - t * 1.08 : t * 1.08 - 0.03, 0, 1)) * 0.0062 * grow * s;
        if (r < 0.12) continue;
        const k = mode === 1 ? hex(c.map((q) => Math.round(q * 12) / 12)) : mode === 2 ? (inv ? ramp[0] : ramp[top]) : inv ? ramp[Math.floor(clamp(t * 1.2, 0, 0.999) * top)] : tone(t * 1.15);
        dots.set(k, (dots.get(k) || '') + `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${Math.round(r * 100) / 100}"/>`);
        count++;
      }
    dots.forEach((d, k) => extra.push(`<g fill="${k}">${d}</g>`));
    if (inv) bg = ramp[top];
    else bg = ramp[0];
  } else if (id === 'stitch') {
    const [size, thick, mode] = v;
    const s = Math.max(3, size * unit);
    const inks = ramp.map(rgb);
    const base = rgb(bg);
    const back = new Map();
    const under = new Map();
    const over = new Map();
    const put = (m, k, d) => m.set(k, (m.get(k) || '') + d);
    for (let y = 0; y * s < h; y++)
      for (let x = 0; x * s < w; x++) {
        const [cx, cy] = [(x + 0.5) * s, h - (y + 0.5) * s];
        const c = avg(clamp(cx, 0, w - 1), clamp(cy, 0, h - 1), s).map((q) => q + (hash(x, y) - 0.5) * 0.1);
        let k = 0;
        let b = 9;
        inks.forEach((q, i) => {
          const e = Math.hypot(...q.map((z, n) => z - c[n]));
          if (e < b) ((b = e), (k = i));
        });
        const ink = mode === 1 ? c.map((q) => Math.round(q * 12) / 12) : inks[k];
        const g = 0.48 * s;
        put(back, hex(base.map((q, i) => q + (ink[i] - q) * 0.22)), `M${f1(cx - s / 2)} ${f1(cy - s / 2)}h${f1(s)}v${f1(s)}h${f1(-s)}z`);
        // o de cima vai do canto de baixo à esquerda pro de cima à direita
        put(under, hex(ink.map((q) => q * 0.8)), `M${f1(cx - g)} ${f1(cy - g)}L${f1(cx + g)} ${f1(cy + g)}`);
        put(over, hex(ink), `M${f1(cx - g)} ${f1(cy + g)}L${f1(cx + g)} ${f1(cy - g)}`);
        count++;
      }
    back.forEach((d, k) => extra.push(`<path fill="${k}" d="${d}"/>`));
    for (const m of [under, over]) m.forEach((d, k) => extra.push(`<path fill="none" stroke="${k}" stroke-width="${f1(thick * 0.005 * s)}" stroke-linecap="butt" d="${d}"/>`));
  }
  if (['ridge', 'squig', 'paths'].includes(id)) bg = ramp[0];
  const body = [...strokes].map(([k, d]) => {
    const [c, wd] = k.split('|');
    return `<path stroke="${c}" stroke-width="${wd}" d="${d}"/>`;
  }).join('');
  return { count, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${bg}"/>${extra.join('')}${body ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</g>` : ''}</svg>` };
}
