// Sinal e pixel: peças feitas de barra, quadrado, tubo e trilho. Tudo em vetor:
// o valor vira largura, altura, quantidade ou degrau de cor, e dá pra ler um por um.
import { kit, shade, wait } from './layouts.js';
import { clothOf, framed, oneOf, scaled, tell } from './art.js';
import { blend } from './mix.js';

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const luck = (i, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const wave = (L, k = 0) => (L.t == null ? 0 : Math.sin(TAU * (L.t + k)));
export const turn = (L) => (L.t == null ? 0 : L.t);
/** A área: com os nomes do lado, ou a folha toda quando a pessoa tira os nomes. */
export function sheet(L, more = {}) {
  const D = clothOf(L, more);
  if (!D) return L.no('num'), null;
  const k = kit(L);
  const P = L.bleed && !L.o.axis ? { ...L.bleed } : framed(L, D, k, more);
  return { D, k, P };
}
export function list(L, top = 60, sort) {
  const f = oneOf(L, { top, ...(sort ? { sort } : {}) });
  const v = f.series[0].vals.map((x) => x ?? 0);
  if (!v.length) return L.no('num'), null;
  const hi = Math.max(...v.map(Math.abs)) || 1;
  const lo = Math.min(...v);
  return { f, k: kit(L), P: L.bleed && !L.o.axis ? { ...L.bleed } : { ...L.P }, names: f.names, v, q: v.map((x) => Math.abs(x) / hi), hi, lo, n: v.length, tip: (i) => [f.names[i], f.series[0].name, L.fmt(f.series[0].vals[i])] };
}
/** As cores do tema numa volta sem emenda: 0 e 1 são a mesma cor. */
export function cycle(L, q) {
  const n = L.colors?.length || 1;
  if (n < 2) return 0;
  q = (((q % 1) + 1) % 1) * n;
  const z = Math.round(q * 12) / 12;
  L.loops ||= new Map();
  if (!L.loops.has(z)) L.loops.set(z, blend(L.colors[Math.floor(z) % n], L.colors[(Math.floor(z) + 1) % n], z % 1));
  return L.loops.get(z);
}
/** Faixa em degradê: cada trecho cobre um fio do anterior, pra não abrir linha entre eles. */
export function fadeBar(L, x, y, w, h, stops, across, more = {}) {
  const n = stops.length - 1;
  const lap = 0.6 * L.u;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    const p = across ? [[x + w * a - (i ? lap : 0), y + h / 2], [x + w * b, y + h / 2]] : [[x + w / 2, y + h * a - (i ? lap : 0)], [x + w / 2, y + h * b]];
    L.push({ k: 'line', flat: true, p, w: across ? h : w, c: stops[i], c2: stops[i + 1], ...more });
  }
}
export const quad = (L, p, c, more) => L.push({ k: 'poly', p, c, ...more });

// ---- prismas: a largura é o valor ------------------------------------------------------------
export function prisms(L) {
  const S = sheet(L, { most: 16 });
  if (!S) return;
  const { D, P } = S;
  const N = Math.max(4, Math.round(L.o.rills) * 2);
  const rh = P.h / D.R;
  for (let r = 0; r < D.R; r++) {
    const q = Array.from({ length: N }, (_, i) => {
      const x = (i + 0.5) / N;
      const s = L.t == null ? x : (x + L.t) % 1;
      const v = D.at(s, (r + 0.5) / D.R, L.t != null) ?? 0;
      return 0.04 + (i % 2 ? 1 - v : v) ** 1.4;
    });
    const gap = (P.w / N) * L.o.gap;
    const k = (P.w - gap * N) / q.reduce((a, b) => a + b, 0);
    let x = P.x + gap / 2;
    const [y0, y1] = [P.y + r * rh + rh * 0.04, P.y + (r + 1) * rh - rh * 0.04];
    q.forEach((v, i) => {
      const w = v * k;
      const tip = Math.min(w * 0.3 * L.o.bend, (y1 - y0) * 0.45);
      quad(L, [[x + w / 2, y0], [x + w, y0 + tip], [x + w, y1 - tip], [x + w / 2, y1], [x, y1 - tip], [x, y0 + tip]], (r + (i % 2 ? 2 + (r % 3) : 0)) % L.n, { o: wait(i, N) * 0.7, tip: tell(L, D, ...D.near((i + 0.5) / N, (r + 0.5) / D.R)) });
      x += w + gap;
    });
  }
}

// ---- quadrados soltos que viram faixa: o comprimento é o valor -------------------------------
export function sift(L) {
  const S = list(L, 30, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const s = P.h / n;
  const cols = Math.ceil(P.w / s);
  const ink = (i) => i % L.n;
  for (let r = 0; r < n; r++) {
    const y = P.y + r * s;
    const long = P.w * (0.08 + 0.7 * q[r]);
    const x0 = P.x + P.w - Math.round(long / s) * s;
    const c = ink(r * 3 + 1);
    for (let i = 0; i < cols; i++) {
      const x = P.x + P.w - (i + 1) * s;
      if (x >= x0 - 0.01 || x < P.x - s * 0.5) continue;
      const near = clamp((x - P.x) / Math.max(s, x0 - P.x), 0, 1);
      const go = L.t == null ? 0 : 0.5 + 0.5 * Math.sin(TAU * (L.t + luck(i, r + 40)));
      if (luck(i * 7 + r * 31, 3) + (go - 0.5) * 0.12 > (0.1 + 0.8 * near ** 1.8) * L.o.density) continue;
      const shape = luck(i, r + 9) < 0.12 && near < 0.75;
      const at = { x, y, w: s + 0.3 * L.u, h: s + 0.3 * L.u, c: ink(Math.floor(luck(i, r) * 97)), o: near * 0.5, tip: S.tip(r) };
      L.push(shape ? { k: 'glyph', kind: ['star0', 'star1', 'disc', 'plus', 'diamond', 'star2', 'quarter', 'ring'][Math.floor(luck(r, i) * 8)], ...at } : { k: 'rect', solid: true, from: 'c', ...at });
    }
    L.push({ k: 'rect', x: x0, y, w: P.x + P.w - x0, h: s + 0.3 * L.u, c, from: 'r', o: 0.4 + wait(r, n) * 0.4, tip: S.tip(r) });
    if (L.o.shine > 0) for (let j = 0; j < 2; j++) {
      const at = x0 + ((luck(r, j + 5) + turn(L) * (1 + (r % 2))) % 1) * (P.x + P.w - x0);
      L.push({ k: 'soft', x: at, y: y + s / 2, r: s * 0.5 * L.o.shine, c: '#ffffff', see: 0.9 }, );
      L.push({ k: 'dot', x: at, y: y + s / 2, r: s * 0.17, c: '#ffffff', solid: true });
    }
    if (L.o.axis && names[r] && s > k.T * 0.55) k.text(P.x + P.w - s * 0.35, y + s / 2, k.fit(names[r], long * 0.8, Math.min(k.T, s * 0.62), 600), { al: 'r', b: 'm', s: Math.min(k.T, s * 0.62), w: 600, on: c });
  }
}

// ---- código de barras: a grossura de cada risco é o valor --------------------------------------
export function barcode(L) {
  const S = sheet(L, { most: 30 });
  if (!S) return;
  const { D, P } = S;
  const N = Math.max(6, Math.round(L.o.rills) * 2);
  const rh = P.h / D.R;
  const cw = P.w / N;
  if (L.o.mirror) {
    // duas séries que se cruzam: uma engrossa onde a outra afina, e o encontro vira outra cor
    const R = Math.max(1, Math.ceil(D.R / 2));
    const H = P.h / R;
    for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N;
      const go = L.t == null ? 0 : 0.16 * Math.sin(TAU * (L.t + x));
      const wide = (row) => cw * clamp((0.05 + 0.85 * (D.at(x, (row + 0.5) / D.R) ?? 0) + go) * L.o.weight, 0.03, 0.96);
      const b = Math.min(D.R - 1, r * 2 + 1);
      const [w1, w2] = [wide(r * 2), D.R > 1 ? wide(b) : cw * 0.96 - wide(0)];
      const [mid, y] = [P.x + (i + 0.5) * cw, P.y + r * H];
      const [h, lap] = [H * (1 - L.o.gap), 0.24];
      const one = (w, y0, y1, c, row, from) => L.push({ k: 'rect', x: mid - w / 2, y: y + h * y0, w, h: h * (y1 - y0), c, solid: true, from, o: x * 0.6, tip: tell(L, D, ...D.near(x, (row + 0.5) / D.R)) });
      one(w1, 0, 1 - lap, (r * 2) % L.n, r * 2, 't');
      one(w2, lap, 1, (r * 2 + 1) % L.n, b, 'b');
      if (L.n > 2) one(Math.min(w1, w2), lap, 1 - lap, (r * 2 + 2) % L.n, r * 2, 'c');
    }
    return;
  }
  for (let r = 0; r < D.R; r++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) / N;
    const v = D.at(x, (r + 0.5) / D.R);
    if (v == null) continue;
    const w = cw * clamp((0.06 + 0.9 * v + (L.t == null ? 0 : 0.22 * Math.sin(TAU * (L.t + x * 2 + r * 0.17)))) * L.o.weight, 0.03, 1);
    L.push({ k: 'rect', x: P.x + (i + 0.5) * cw - w / 2, y: P.y + r * rh, w, h: rh * (1 - L.o.gap), c: L.o.colorBy === 'value' ? shade(L, v) : r % L.n, solid: true, from: r % 2 ? 't' : 'b', o: x * 0.6, tip: tell(L, D, ...D.near(x, (r + 0.5) / D.R)) });
  }
}

// ---- faixas acesas: cada degrau brilha conforme o valor --------------------------------------------
export function lanes(L) {
  const S = sheet(L, { most: 200, left: false });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.levels), 1, 40);
  const N = Math.max(6, Math.round(L.o.rills) * 2);
  const cw = P.w / C;
  const w = cw * (1 - L.o.gap);
  const h = P.h / N;
  for (let c = 0; c < C; c++) {
    for (let i = 0; i < N; i++) {
      const [x, y] = [(c + 0.5) / C, (i + 0.5) / N];
      const hue = L.o.bend > 0.02 ? cycle(L, c * 0.37 + y * 0.9 * L.o.bend) : L.ramp[c % L.n];
      let v = D.at(x, L.t == null ? y : (y + L.t * (c % 2 ? 1 : -1) + 2) % 1, true) ?? 0;
      v = clamp(v * (0.75 + 0.5 * luck(i, c)), 0, 1) ** (1.6 / Math.max(0.2, L.o.shine));
      const at = { x: P.x + c * cw + (cw - w) / 2, y: P.y + i * h, w, h: h * (1 - 0.26 * Math.min(1, L.o.gap * 5)) };
      L.push({ k: 'rect', ...at, c: hue, solid: true, see: 0.1 + 0.9 * Math.min(1, v * 1.5), from: 'c', o: y * 0.5, tip: tell(L, D, ...D.near(x, y)) });
      if (v > 0.5) {
        L.push({ k: 'rect', ...at, x: at.x + w * 0.06, w: w * 0.88, c: '#ffffff', solid: true, see: (v - 0.5) * 1.7, from: 'c', o: y * 0.5 });
        if (L.o.glow > 0) L.push({ k: 'soft', x: at.x + w / 2, y: at.y + h / 2, r: w * 1.1, c: hue, see: (v - 0.5) * 0.7 * L.o.glow });
      }
    }
  }
}

// ---- cruzamentos: onde duas faixas se encontram nasce outra cor ---------------------------------------
export function crossings(L) {
  const S = sheet(L, { most: 14 });
  if (!S) return;
  const { D, P } = S;
  const C = Math.min(D.C, 16);
  const [w, h] = [P.w / C, P.h / D.R];
  const th = Math.min(w, h) * 0.27 * L.o.weight;
  const lap = 0.4 * L.u;
  const at = (r, c) => Math.floor((D.get(r, Math.floor((c * D.C) / C)) ?? 0) * 0.999 * L.n);
  const slow = turn(L) * L.n;
  const pick = (a, r, c) => L.ramp[(Math.floor(a + slow + luck(r, c)) + L.n * 9) % L.n];
  const thick = (r, c) => (L.o.sized ? th * (0.35 + 1.3 * (D.get(r, Math.floor((c * D.C) / C)) ?? 0)) : th);
  for (let r = 0; r < D.R; r++) for (let c = 0; c < C; c++) {
    const [x, y] = [P.x + (c + 0.5) * w, P.y + (r + 0.5) * h];
    const a = at(r, c);
    const t = thick(r, c);
    const tip = tell(L, D, r, Math.floor((c * D.C) / C));
    L.push({ k: 'rect', x: x - t / 2, y: y - h / 2 - lap, w: t, h: h + lap * 2, c: pick(a, r, c), solid: true, from: 't', o: wait(r, D.R) * 0.6, tip });
    L.push({ k: 'rect', x: x - w / 2 - lap, y: y - t / 2, w: w + lap * 2, h: t, c: pick(a + 2 + (c % 2), c, r), solid: true, from: 'l', o: wait(c, C) * 0.6, tip });
    L.push({ k: 'rect', x: x - t / 2, y: y - t / 2, w: t, h: t, c: pick(a + 1 + ((r + c) % 3), r + 5, c), solid: true, from: 'c', o: 0.8, tip });
  }
  scaled(L, D);
}

// ---- disco de células: dither entre um nível e o outro --------------------------------------------------
export function wafer(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P, k } = S;
  const N = clamp(Math.round(L.o.rills), 6, 60);
  const size = Math.min(P.w, P.h) * 0.98;
  const s = size / N;
  const [x0, y0] = [P.x + (P.w - size) / 2, P.y + (P.h - size) / 2];
  const T = Math.min(k.T, s * 0.44);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, y] = [(i + 0.5) / N, (j + 0.5) / N];
    const inside = Math.hypot(x - 0.5, y - 0.5) < 0.5;
    const v = D.at(x, y);
    if (v == null) continue;
    const q = clamp((inside ? v : 0) + (luck(i, j) - 0.5) * 0.34 * L.o.bend + 0.06 * wave(L, luck(j, i)), 0, 0.999) * (L.n - 1);
    const [a, f] = [Math.floor(q), q % 1];
    const at = { x: x0 + i * s, y: y0 + j * s, w: s * (1 - L.o.gap), h: s * (1 - L.o.gap) };
    const tip = tell(L, D, ...D.near(x, y));
    const bare = Math.round(L.o.plan) === 1 && s > 9 * L.u;
    const see = bare ? 0.08 : inside ? 1 : 0.42;
    L.push({ k: 'rect', ...at, c: L.ramp[f > 0.66 ? a + 1 : a], solid: true, see, from: 'c', o: Math.hypot(x - 0.5, y - 0.5), tip });
    if (!bare && f > 0.33 && f <= 0.66 && s > 7 * L.u) {
      const m = 4;
      const z = at.w / m;
      for (let b = 0; b < m; b++) for (let c = b % 2; c < m; c += 2) L.push({ k: 'rect', x: at.x + c * z, y: at.y + b * z, w: z, h: z, c: L.ramp[a + 1], solid: true, see, from: 'c', o: 0.6, tip });
    }
    if (bare) k.text(at.x + at.w / 2, at.y + at.h / 2, String(Math.round(v * 99)), { al: 'c', b: 'm', s: s * 0.5, w: 700, c: L.ramp[f > 0.66 ? a + 1 : a] });
    else if (L.o.values && s > 15 * L.u) k.text(at.x + at.w / 2, at.y + at.h / 2, String(Math.round(v * 99)), { al: 'c', b: 'm', s: T, w: 700, on: L.ramp[f > 0.66 ? a + 1 : a] });
  }
  L.push({ k: 'arc', x: x0 + size / 2, y: y0 + size / 2, r0: size / 2 - L.u * 1.2 * L.o.weight, r1: size / 2 + L.u * 1.2 * L.o.weight, a0: 0, a1: TAU, c: 'fg', solid: true, o: 0.8 });
  scaled(L, D);
}

// ---- hora a hora: o tamanho e a cor são o valor, e o que foge do normal ganha um anel --------------------------------
export function hours(L) {
  const S = sheet(L, { most: 40 });
  if (!S) return;
  const { D, P } = S;
  const [w, h] = [P.w / D.C, P.h / D.R];
  const s = Math.min(w, h);
  const all = D.val.flat().filter((v) => v != null);
  const m = all.reduce((a, b) => a + b, 0) / all.length;
  const sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length) || 1;
  for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) {
    const v = D.val[r][c];
    if (v == null) continue;
    const [x, y] = [P.x + (c + 0.5) * w, P.y + (r + 0.5) * h];
    const q = clamp(v + 0.08 * wave(L, c / D.C + r * 0.07), 0, 1);
    const z = s * Math.max(0.05, 0.62 + (0.6 * Math.sqrt(q) - 0.4) * (L.o.tall ?? 1)) * Math.min(1.2, L.o.weight);
    L.push({ k: 'rect', x: x - z / 2, y: y - z / 2, w: z, h: z, c: shade(L, D.tone[r][c]), solid: true, from: 'c', o: wait(c, D.C) * 0.7, tip: tell(L, D, r, c) });
    if (L.o.ground !== false && Math.abs(v - m) > sd * 1.75) L.push({ k: 'arc', x, y, r0: s * 0.72, r1: s * 0.72 + 1.6 * L.u, a0: 0, a1: TAU, c: 'soft', solid: true, o: 0.9 });
  }
  scaled(L, D);
}

// ---- bolinhas que se juntam: a quantidade é o valor --------------------------------------------------
export function clumps(L) {
  const S = sheet(L, { most: 400, left: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.rills), 5, 40);
  const s = P.h / N;
  const C = Math.max(3, Math.round(P.w / s));
  const w = P.w / C;
  const r = (Math.min(s, w) / 2) * 0.97;
  const n = L.ramp.length;
  if (L.o.ground !== false) fadeBar(L, P.x, P.y, P.w, P.h, [L.ramp[0], L.ramp[Math.floor(n / 2)], L.ramp[Math.floor(n / 2)], L.ramp[(Math.floor(n / 2) + 1) % n]], false, { see0: 1, see1: 1 });
  const top = L.ramp[n - 1];
  const on = Array.from({ length: C }, (_, c) => {
    const v = clamp((D.at((c + 0.5) / C, 0.5) ?? 0) + 0.1 * wave(L, c / C), 0, 1);
    const count = Math.round(mix(1, N * 0.72, v));
    const order = Array.from({ length: N }, (_, j) => [N - j + luck(j, c) * N * 0.55, j]).sort((a, b) => a[0] - b[0]);
    const row = new Set(order.slice(0, count).map(([, j]) => j));
    return row;
  });
  for (let c = 0; c < C; c++) for (const j of on[c]) {
    const [x, y] = [P.x + (c + 0.5) * w, P.y + (j + 0.5) * s];
    const tip = tell(L, D, ...D.near((c + 0.5) / C, 0.5));
    const o = 0.2 + (1 - j / N) * 0.6;
    if (on[c].has(j + 1)) L.push({ k: 'rect', x: x - r * 0.5, y, w: r, h: s, c: top, solid: true, from: 'c', o });
    if (on[c + 1]?.has(j)) L.push({ k: 'rect', x, y: y - r * 0.5, w, h: r, c: top, solid: true, from: 'c', o });
    L.push({ k: 'dot', x, y, r, c: top, solid: true, o, tip });
  }
  for (let c = 1; c < C; c++) L.push({ k: 'line', flat: true, p: [[P.x + c * w, P.y], [P.x + c * w, P.y + P.h]], w: 1 * L.u, c: 'bg', see: 0.5 });
}

// ---- quedas de cor: a largura é o valor --------------------------------------------------------------
export function chutes(L) {
  const S = list(L, 30, 'none');
  if (!S) return;
  const { P, k, q, n } = S;
  const w = q.map((v) => Math.sqrt(v) + 0.12);
  const all = w.reduce((a, b) => a + b, 0);
  let x = P.x;
  w.forEach((v, i) => {
    const wide = (v / all) * P.w;
    // até o valor de sempre, as faixas vão ganhando corte uma a uma
    const cuts = 1 + (L.o.bend >= 1 ? Math.floor(luck(i, 2) * 2.6 * L.o.bend) : luck(i, 9) < L.o.bend ? Math.floor(luck(i, 2) * 2.6) : 0);
    const ys = [0, ...Array.from({ length: cuts - 1 }, (_, j) => 0.12 + 0.76 * luck(i, j + 4)), 1].sort((a, b) => a - b);
    for (let j = 0; j < ys.length - 1; j++) {
      const c = Math.floor(luck(i, j + 11) * 97);
      const go = turn(L);
      const stops = luck(i, j + 20) < 0.3 ? [c % L.n, c % L.n] : L.t == null ? [c % L.n, (c + 1) % L.n, (c + 1 + (i % 2)) % L.n] : [0, 0.17, 0.34].map((d) => cycle(L, (c % L.n) / L.n + d + go));
      fadeBar(L, x, P.y + ys[j] * P.h, wide + 0.4 * L.u, (ys[j + 1] - ys[j]) * P.h + 0.4 * L.u, stops, false, { from: i % 2 ? 'b' : 't', o: wait(i, n) * 0.6, tip: S.tip(i) });
    }
    const s = Math.min(wide * 0.62, k.T * 3);
    if (L.o.values && s > k.T * 0.5) k.text(x + wide / 2, P.y + P.h * (0.2 + 0.7 * luck(i, 7)), L.fmt(S.v[i]), { s, w: 400, al: 'c', b: 'm', rot: -Math.PI / 2, c: 'bg' });
    x += wide;
  });
}

// ---- tubos que correm pro fundo: a boca é o valor ----------------------------------------------------------
export function tubes(L) {
  const S = sheet(L, { most: 14, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const s0 = Math.min(P.w, P.h) / clamp(Math.round(L.o.rills), 2, 16);
  const [C, R] = [Math.max(1, Math.round(P.w / s0)), Math.max(1, Math.round(P.h / s0))];
  const [w, h] = [P.w / C, P.h / R];
  const s = Math.min(w, h);
  const [cx, cy] = [P.x + P.w * (0.5 + 0.12 * wave(L)), P.y + P.h * (0.5 + 0.12 * wave(L, 0.25))];
  const N = 22;
  const go = turn(L);
  const cells = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cells.push([r, c, Math.hypot((c + 0.5) / C - 0.5, (r + 0.5) / R - 0.5)]);
  cells.sort((a, b) => b[2] - a[2]);
  for (let i = N; i >= 0; i--) {
    const z = i / N;
    const k = 1 - 0.62 * L.o.tall * (z / (1 + z * 0.6 * L.o.tall));
    for (const [r, c] of cells) {
      const [u, v] = [(c + 0.5) / C, (r + 0.5) / R];
      const q = D.at(u, v) ?? 0;
      const rad = (s / 2) * (0.42 + 0.56 * q) * k;
      const x = cx + (P.x + u * P.w - cx) * k;
      const y = cy + (P.y + v * P.h - cy) * k;
      const hue = cycle(L, u * 0.45 + v * 0.55 + q * 0.3 + z * 0.32 + go);
      if (i) L.push({ k: 'dot', x, y, r: rad, c: hue, solid: true, see: 0.16 + 0.5 * (1 - z), o: z * 0.4 });
      else {
        L.push({ k: 'dot', x, y, r: rad, c: hue, solid: true, tip: tell(L, D, ...D.near(u, v)), o: 0.4 });
        L.push({ k: 'dot', x: x + (cx - x) * 0.06, y: y + (cy - y) * 0.06, r: rad * 0.84, c: 'bg', solid: true, see: 0.82, o: 0.5 });
        L.push({ k: 'soft', x: x - (cx - x) * 0.09, y: y - (cy - y) * 0.09 + rad * 0.3, r: rad * 0.62, c: hue, see: 0.6 * L.o.glow, o: 0.5 });
      }
    }
  }
}

// ---- placas de luz saindo do centro: o comprimento é o valor -------------------------------------------------
export function plates(L) {
  const S = sheet(L, { most: 24, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.rills), 4, 30) | 1;
  const s = Math.max(P.w, P.h) / N;
  const [C, R] = [Math.ceil(P.w / s) | 1, Math.ceil(P.h / s) | 1];
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const go = turn(L);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const [dx, dy] = [c - (C - 1) / 2, r - (R - 1) / 2];
    const far = Math.hypot(dx, dy) / Math.hypot(C / 2, R / 2);
    const [u, v] = [(c + 0.5) / C, (r + 0.5) / R];
    const q = D.at(u, v) ?? 0;
    const push = 1 + far * 0.55 * L.o.tall;
    const [x, y] = [cx + dx * s * push * 0.86, cy + dy * s * push * 0.86];
    const long = s * (0.5 + 1.5 * q) * L.o.tall * (0.3 + far * 1.2);
    const a = Math.atan2(dy, dx);
    const [ex, ey] = [Math.cos(a) * long, Math.sin(a) * long];
    const half = s * 0.33 * (0.7 + 0.35 * far);
    // com título na imagem, a placa não passa por cima do texto
    if ((P.y + P.h < L.H * 0.9 && Math.max(y, y + ey) + half > P.y + P.h * 1.02) || (P.y > L.H * 0.1 && Math.min(y, y + ey) - half < P.y - P.h * 0.02)) continue;
    const M = 12;
    for (let i = 0; i < M; i++) {
      const [t0, t1] = [i / M, (i + 1) / M + (i < M - 1 ? 0.04 : 0)];
      const sq = (t) => [[x - half + ex * t, y - half + ey * t], [x + half + ex * t, y - half + ey * t], [x + half + ex * t, y + half + ey * t], [x - half + ex * t, y + half + ey * t]];
      const [A, B] = [sq(t0), sq(t1)];
      const sideX = [[A[ex > 0 ? 0 : 1], A[ex > 0 ? 3 : 2], B[ex > 0 ? 3 : 2], B[ex > 0 ? 0 : 1]], [A[ey > 0 ? 0 : 3], A[ey > 0 ? 1 : 2], B[ey > 0 ? 1 : 2], B[ey > 0 ? 0 : 3]]];
      sideX.forEach((p, j) => quad(L, p, cycle(L, t0 * 0.45 * L.o.bend + Math.atan2(dy, dx) / TAU + q * 0.4 + j * 0.1 - go), { solid: true, see: Math.min(1, 0.12 + 1.1 * Math.sin(Math.PI * (0.12 + 0.8 * t0))) * (j ? 0.7 : 1), o: far * 0.6, tip: tell(L, D, ...D.near(u, v)) }));
    }
  }
}

// ---- discos de luz numa linha: a altura é o valor, e os de fora saem de foco -----------------------------------------
export function discs(L) {
  const S = list(L, 34, 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const y = P.y + P.h * 0.5;
  const step = P.w / n;
  for (const i of q.map((_, i) => i).sort((a, b) => Math.abs(b - n / 2) - Math.abs(a - n / 2))) {
    const x = P.x + (i + 0.5) * step;
    const far = Math.abs(i + 0.5 - n / 2) / (n / 2);
    const tall = P.h * 0.46 * (0.05 + 0.95 * q[i]) * L.o.tall * (1 + 0.14 * wave(L, i / n * 2));
    const wide = Math.min(step * 0.95, P.w * 0.05) * L.o.weight * (0.5 + 0.5 * q[i]);
    const soft = L.o.blur * (0.12 + far * 0.9);
    const N = Math.round(5 + soft * 9);
    for (let j = N; j >= 0; j--) {
      const z = j / N;
      const [a, b] = [wide * (1 + z * soft * 0.9), tall * (1 + z * soft * 0.22)];
      const p = Array.from({ length: 36 }, (_, m) => [x + Math.cos((m / 36) * TAU) * a, y + Math.sin((m / 36) * TAU) * b]);
      quad(L, p, cycle(L, i * 0.13 + z * 0.1), { solid: true, see: j ? 0.11 + 0.05 * (1 - z) : clamp(0.95 - far * 0.65, 0.12, 1), o: far * 0.6, tip: S.tip(i) });
    }
    // a cor troca por dentro, em faixas inclinadas
    const M = 30;
    for (let m = 0; m < M; m++) {
      const [t0, t1] = [-1 + (2 * m) / M, -1 + (2 * (m + 1)) / M + (m < M - 1 ? 0.006 : 0)];
      const pt = [];
      for (let e = 0; e <= 8; e++) { const t = mix(t0, t1, e / 8); pt.push([x - wide * Math.sqrt(Math.max(0, 1 - t * t)), y + tall * t]); }
      for (let e = 8; e >= 0; e--) { const t = mix(t0, t1, e / 8); pt.push([x + wide * Math.sqrt(Math.max(0, 1 - t * t)), y + tall * Math.max(-1, Math.min(1, t))]); }
      quad(L, pt, cycle(L, i * 0.13 + (m / M) * 0.9 * L.o.bend + turn(L)), { solid: true, see: clamp(0.9 - far * 0.75, 0.06, 1), o: far * 0.6, tip: S.tip(i) });
    }
  }
  if (L.o.axis) k.names(names, (i) => P.x + (i + 0.5) * step, P.y + P.h - k.T, step);
}

// ---- tijolos em volta: cada volta é uma linha da tabela -----------------------------------------------------
export function bricks(L) {
  const S = sheet(L, { most: 14, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const plan = Math.round(L.o.plan) % 3; // 0 anéis, 1 espiral, 2 arcos
  const [cx, cy] = [P.x + P.w / 2, plan === 2 ? P.y + P.h : P.y + P.h / 2];
  const out = plan === 2 ? Math.min(P.w / 2, P.h) : Math.min(P.w, P.h) / 2;
  const span = plan === 2 ? Math.PI : TAU;
  const R = Math.max(D.R, 6);
  const r0 = out * L.o.hole;
  const th = (out - r0) / (R + (plan === 1 ? 1 : 0));
  for (let r = 0; r < R; r++) {
    const mid = r0 + (r + 0.5) * th;
    const N = Math.max(5, Math.round((mid * span) / (th * 1.9 * L.o.weight)));
    const go = turn(L) * (r % 2 ? 1 : -1) * Math.max(1, Math.round(N / 6));
    for (let i = 0; i < N; i++) {
      const f = (i + 0.5) / N;
      const v = D.at(f, (r + 0.5) / R, true) ?? 0;
      const a = ((i + (plan === 2 ? 0 : go) + (r % 2) * 0.5) / N) * span + (plan === 2 ? -Math.PI / 2 : 0);
      const lift = plan === 1 ? (i / N) * th : 0;
      const rr = r0 + r * th + lift;
      if (plan === 2 && a + span / N > Math.PI / 2 + 0.01) continue;
      L.push({ k: 'arc', x: cx, y: cy, r0: rr + th * L.o.gap * 0.5, r1: rr + th * (1 - L.o.gap * 0.5), a0: a, a1: a + (span / N) * (1 - L.o.gap * 0.5 * (th / Math.max(mid * (span / N), 1e-6))), c: shade(L, clamp(v, 0, 1)), o: (r / R) * 0.7, tip: tell(L, D, ...D.near(f, (r + 0.5) / R)) });
    }
  }
  scaled(L, D);
}
