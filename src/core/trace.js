// Imagem virando vetor. As cores são reduzidas, empilhadas da mais escura pra
// mais clara, e cada uma vira uma mancha que passa por baixo das de cima: assim
// nunca abre fresta entre duas cores vizinhas.
const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** As n cores que mais explicam a imagem. */
export function mainColors(data, n) {
  const box = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const k = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const b = box.get(k);
    if (b) {
      b[0] += data[i];
      b[1] += data[i + 1];
      b[2] += data[i + 2];
      b[3]++;
    } else box.set(k, [data[i], data[i + 1], data[i + 2], 1]);
  }
  const list = [...box.values()].map(([r, g, b, q]) => [r / q, g / q, b / q, q]).sort((a, b) => b[3] - a[3]);
  // a primeira é a mais comum; as outras, as mais longe das que já entraram
  const pick = [list[0].slice(0, 3)];
  const far = list.map((c) => dist(c, pick[0]));
  while (pick.length < n) {
    let best = -1;
    let most = 0;
    list.forEach((c, i) => {
      const v = far[i] * Math.sqrt(c[3]);
      if (far[i] > 60 && v > most) {
        most = v;
        best = i;
      }
    });
    if (best < 0) break;
    const c = list[best].slice(0, 3);
    pick.push(c);
    list.forEach((x, i) => (far[i] = Math.min(far[i], dist(x, c))));
  }
  for (let it = 0; it < 8; it++) {
    const sum = pick.map(() => [0, 0, 0, 0]);
    for (const c of list) {
      const s = sum[nearest(pick, c)];
      for (let j = 0; j < 3; j++) s[j] += c[j] * c[3];
      s[3] += c[3];
    }
    sum.forEach((s, i) => s[3] && (pick[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]));
  }
  return pick;
}
function nearest(colors, c) {
  let k = 0;
  let b = Infinity;
  for (let i = 0; i < colors.length; i++) {
    const d = dist(c, colors[i]);
    if (d < b) {
      b = d;
      k = i;
    }
  }
  return k;
}

function blur(src, w, h, r) {
  const n = r * 2 + 1;
  const pass = (a, b, len, count, step, jump) => {
    for (let j = 0; j < count; j++) {
      const o = j * jump;
      let s = a[o] * (r + 1);
      for (let i = 1; i <= r; i++) s += a[o + Math.min(len - 1, i) * step];
      for (let i = 0; i < len; i++) {
        b[o + i * step] = s / n;
        s += a[o + Math.min(len - 1, i + r + 1) * step] - a[o + Math.max(0, i - r) * step];
      }
    }
  };
  const t = new Float32Array(src.length);
  pass(src, t, w, h, 1, w);
  pass(t, src, h, w, w, 1);
}

// tira os pontos que não desviam mais que e da reta entre os que ficam
function thin(p, e) {
  const n = p.length / 2;
  if (n < 5) return p;
  const keep = new Uint8Array(n);
  let far = 1;
  let fd = -1;
  for (let i = 1; i < n; i++) {
    const d = (p[i * 2] - p[0]) ** 2 + (p[i * 2 + 1] - p[1]) ** 2;
    if (d > fd) {
      fd = d;
      far = i;
    }
  }
  keep[0] = keep[far] = 1;
  const todo = [[0, far], [far, n]];
  while (todo.length) {
    const [a, b] = todo.pop();
    const ax = p[a * 2];
    const ay = p[a * 2 + 1];
    const dx = p[(b % n) * 2] - ax;
    const dy = p[(b % n) * 2 + 1] - ay;
    const len = Math.hypot(dx, dy) || 1e-9;
    let best = e;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / len;
      if (d > best) {
        best = d;
        at = i;
      }
    }
    if (at > 0) {
      keep[at] = 1;
      todo.push([a, at], [at, b]);
    }
  }
  return p.filter((_, i) => keep[i >> 1]);
}

const areaOf = (p) => {
  let s = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1];
  return s / 2;
};

/** Os contornos onde o campo passa de meio. f tem uma beirada de zeros em volta. */
export function contours(f, w, h) {
  // cada célula de 4 pontos liga dois lados; os lados são numerados e seguidos
  const next = new Map();
  const go = (a, b) => next.set(a, b);
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const o = y * w + x;
      const c = (f[o] > 0.5 ? 1 : 0) | (f[o + 1] > 0.5 ? 2 : 0) | (f[o + w + 1] > 0.5 ? 4 : 0) | (f[o + w] > 0.5 ? 8 : 0);
      if (!c || c === 15) continue;
      const T = o * 2;
      const L = o * 2 + 1;
      const R = (o + 1) * 2 + 1;
      const B = (o + w) * 2;
      const full = f[o] + f[o + 1] + f[o + w] + f[o + w + 1] > 2;
      // o cheio fica sempre do mesmo lado de quem anda
      if (c === 1) go(T, L);
      else if (c === 2) go(R, T);
      else if (c === 3) go(R, L);
      else if (c === 4) go(B, R);
      else if (c === 6) go(B, T);
      else if (c === 7) go(B, L);
      else if (c === 8) go(L, B);
      else if (c === 9) go(T, B);
      else if (c === 11) go(R, B);
      else if (c === 12) go(L, R);
      else if (c === 13) go(T, R);
      else if (c === 14) go(L, T);
      else if (c === 5) {
        go(T, full ? R : L);
        go(B, full ? L : R);
      } else {
        go(L, full ? T : B);
        go(R, full ? B : T);
      }
    }
  }
  const loops = [];
  while (next.size) {
    let e = next.keys().next().value;
    const p = [];
    while (next.has(e)) {
      const o = e >> 1;
      const x = o % w;
      const y = (o - x) / w;
      const a = f[o];
      const k = (0.5 - a) / (f[e & 1 ? o + w : o + 1] - a);
      // a beirada de zeros ocupa um ponto, e o ponto mora no meio do pixel
      if (e & 1) p.push(x - 0.5, y - 0.5 + k);
      else p.push(x - 0.5 + k, y - 0.5);
      const n = next.get(e);
      next.delete(e);
      e = n;
    }
    if (p.length > 5) loops.push(p);
  }
  return loops;
}

const num = (v) => String(Math.round(v * 10) / 10);
// curva passando pelos meios; canto fechado continua canto
function smoothPath(p, round) {
  const n = p.length / 2;
  const P = (i) => [p[((i + n) % n) * 2], p[((i + n) % n) * 2 + 1]];
  if (!round) return 'M' + Array.from({ length: n }, (_, i) => P(i).map(num).join(' ')).join('L') + 'Z';
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sharp = (a, b, c) => {
    const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
    const [lu, lv] = [Math.hypot(ux, uy), Math.hypot(vx, vy)];
    return (ux * vx + uy * vy) / (lu * lv || 1) < 0.35 && Math.min(lu, lv) > 2.5;
  };
  let d = 'M' + mid(P(-1), P(0)).map(num).join(' ');
  for (let i = 0; i < n; i++) {
    const m = mid(P(i), P(i + 1)).map(num).join(' ');
    const c = P(i).map(num).join(' ');
    d += sharp(P(i - 1), P(i), P(i + 1)) ? `L${c}L${m}` : `Q${c} ${m}`;
  }
  return d + 'Z';
}

/**
 * O contorno do que está pintado (pela transparência), com canto vivo e curva
 * lisa. k: quantas vezes a imagem é maior que o desenho final.
 */
export function outlinePath({ data, w, h }, k = 1) {
  const W = w + 2;
  const f = new Float32Array(W * (h + 2));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(y + 1) * W + x + 1] = data[(y * w + x) * 4 + 3] / 255;
  const n2 = (v) => String(Math.round((v / k) * 100) / 100);
  let d = '';
  for (const loop of contours(f, W, h + 2)) {
    if (Math.abs(areaOf(loop)) < 2) continue;
    const p = thin(loop, 0.25);
    const n = p.length / 2;
    const P = (i) => [p[((i + n) % n) * 2], p[((i + n) % n) * 2 + 1]];
    let at = 'M';
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [P(i - 1), P(i), P(i + 1)];
      const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
      const [lu, lv] = [Math.hypot(ux, uy) || 1, Math.hypot(vx, vy) || 1];
      if ((ux * vx + uy * vy) / (lu * lv) < 0.88) d += `${at}${n2(b[0])} ${n2(b[1])}`;
      else {
        // a curva só come um pedaço igual dos dois lados: a reta comprida fica reta
        const r = Math.min(lu, lv) / 2;
        d += `${at}${n2(b[0] - (ux / lu) * r)} ${n2(b[1] - (uy / lu) * r)}Q${n2(b[0])} ${n2(b[1])} ${n2(b[0] + (vx / lv) * r)} ${n2(b[1] + (vy / lv) * r)}`;
      }
      at = 'L';
    }
    d += 'Z';
  }
  return d;
}

/**
 * img: { data, w, h }. n: quantas cores. smooth: 0 (pixel certinho) a 10.
 * dirt: manchas menores que isso (em pixels) somem. Devolve { svg, colors, points }.
 */
export function traceSvg({ data, w, h }, { n = 8, smooth = 3, dirt = 4, max = 900000 } = {}) {
  const colors = mainColors(data, n).sort((a, b) => lum(a) - lum(b));
  const idx = new Uint8Array(w * h);
  const memo = new Map();
  for (let i = 0; i < idx.length; i++) {
    const key = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2];
    let k = memo.get(key);
    if (k === undefined) memo.set(key, (k = nearest(colors, [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]])));
    idx[i] = k;
  }
  let points = 0;
  let body = `<rect width="${w}" height="${h}" fill="${hex(colors[0])}"/>`;
  const W = w + 2;
  const H = h + 2;
  for (let k = 1; k < colors.length; k++) {
    const f = new Float32Array(w * h);
    for (let i = 0; i < f.length; i++) f[i] = idx[i] >= k ? 1 : 0;
    if (smooth) blur(f, w, h, Math.max(1, Math.round(smooth / 3)));
    if (smooth > 5) blur(f, w, h, Math.max(1, Math.round(smooth / 3)));
    const g = new Float32Array(W * H);
    for (let y = 0; y < h; y++) g.set(f.subarray(y * w, (y + 1) * w), (y + 1) * W + 1);
    let d = '';
    for (const loop of contours(g, W, H)) {
      if (Math.abs(areaOf(loop)) < dirt) continue;
      const p = thin(loop, smooth ? 0.18 + smooth * 0.05 : 0.01);
      points += p.length / 2;
      if (points > max) return { why: 'many' };
      d += smoothPath(p, smooth > 0);
    }
    if (d) body += `<path fill="${hex(colors[k])}" fill-rule="evenodd" d="${d}"/>`;
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`, colors: colors.map(hex), points };
}
