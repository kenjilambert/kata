// Impresso e fio: faixas com nervura, mapas em camadas, planta sobreposta, texto
// com marca-texto, confete com barras, cachoeira, árvore e cones de fio.
import { shade, wait } from './layouts.js';
import { tell } from './art.js';
import { blend } from './mix.js';
import { TAU, RAD, clamp, mix, luck, wave, turn, sheet, list, cycle, fadeBar, quad } from './signal.js';

const hex = (L, i) => L.colors?.[((i % L.colors.length) + L.colors.length) % L.colors.length] ?? i % L.n;
const down = (L, c, t) => (typeof c === 'string' ? blend(c, L.bg || '#000000', clamp(t, 0, 1)) : c);
const up = (c, t) => (typeof c === 'string' ? blend(c, '#ffffff', clamp(t, 0, 1)) : c);
const haze = (x, y, s = 0) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const e = (t) => t * t * (3 - 2 * t);
  const g = (p, q) => luck(p * 1.7 + q * 57.3, s);
  return mix(mix(g(i, j), g(i + 1, j), e(x - i)), mix(g(i, j + 1), g(i + 1, j + 1), e(x - i)), e(y - j));
};

// ---- faixas com nervura: onde começa e onde termina cada barra é o valor ---------------------------------------
export function ribbars(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const C = clamp(Math.round(L.o.levels), 1, 8);
  const per = Math.ceil(n / C);
  const cw = P.w / C;
  for (let c = 0; c < C; c++) {
    const x0 = P.x + c * cw;
    const own = q.slice(c * per, (c + 1) * per);
    if (!own.length) continue;
    const rail = cw * 0.17;
    L.push({ k: 'rect', x: x0, y: P.y, w: rail, h: P.h, c: down(L, cycle(L, c * 0.21), 0.35 * (c % 2)), solid: true, from: 't' });
    const h = P.h / own.length;
    own.forEach((d, j) => {
      const i = c * per + j;
      const free = cw - rail;
      const w = free * (0.24 + 0.72 * d);
      const go = L.o.mirror ? (free - w) / 2 : (free - w) * clamp(0.5 + 0.5 * Math.sin(j * 0.9 + c * 2 + turn(L) * TAU), 0, 1);
      const x = x0 + rail + go;
      const M = clamp(Math.round(L.o.rills * (0.3 + 0.7 * d)), 2, 60);
      const base = L.o.colorBy === 'value' ? shade(L, clamp(d, 0, 0.999)) : cycle(L, 0.12 + d * 0.5 * L.o.bend + c * 0.09);
      const a = down(L, base, 0.62);
      const b = up(base, 0.72 * L.o.shine);
      L.push({ k: 'rect', x: x0 + rail, y: P.y + j * h, w: go, h: h + 0.3 * L.u, c: down(L, cycle(L, 0.05 + j * 0.02), 0.45), solid: true, see: 0.6 });
      fadeBar(L, x, P.y + j * h, w, h * (1 - L.o.gap * 0.3), [a, base, b, b, up(base, 0.45 * L.o.shine)], true, { from: 'l', o: wait(i, n), tip: S.tip(i) });
      for (let m = 1; m < M; m++) L.push({ k: 'rect', x: x + (m / M) * w - 0.5 * L.u, y: P.y + j * h, w: 1 * L.u, h: h * (1 - L.o.gap * 0.3), c: 'bg', solid: true, see: 0.34, from: 'l', o: wait(i, n) });
      const T = Math.min(k.T * 0.8, h * 0.4);
      if (L.o.axis && T > 5 * L.u) k.text(x + T * 0.5, P.y + j * h + h * 0.5 + T * 0.36, k.fit(names[i] + '  ' + L.fmt(v[i]), w - T, T, 600), { s: T, w: 600, c: typeof base === 'string' ? '#ffffff' : 'fg' });
    });
  }
}

// ---- degraus: a listra afina conforme o valor cai -------------------------------------------------------------------
export function finesteps(L) {
  const S = list(L, 40, L.o.sized ? 'down' : 'none');
  if (!S) return;
  const { P, k, q, n, names } = S;
  const w = P.w / n;
  q.forEach((d, i) => {
    const x = P.x + i * w;
    let y = P.y;
    const full = P.h * clamp(0.16 + 0.62 * d * L.o.bend, 0.06, 0.94);
    const t = i / Math.max(1, n - 1);
    fadeBar(L, x, y, w + 0.4 * L.u, full, [cycle(L, 0.02 + t * 0.3 + turn(L)), cycle(L, 0.2 + t * 0.3 + turn(L)), up(cycle(L, 0.4 + t * 0.2 + turn(L)), 0.35)], false, { from: 't', o: wait(i, n), tip: S.tip(i) });
    y += full;
    // embaixo: listras em dente, cada vez mais finas
    const M = clamp(Math.round(L.o.rills * (0.35 + 0.9 * t)), 2, 60);
    let z = ((P.y + P.h - y) / M) * 1.9;
    let j = 0;
    while (y < P.y + P.h - 0.5 && j < 90) {
      const h = Math.min(P.y + P.h - y, Math.max(2.4 * L.u, z));
      const c = cycle(L, 0.05 + j * 0.13 + t * 0.4 + turn(L));
      fadeBar(L, x, y, w + 0.4 * L.u, h * 0.62, [c, up(c, 0.25)], true, { o: wait(i, n), tip: S.tip(i) });
      L.push({ k: 'rect', x, y: y + h * 0.6, w: w + 0.4 * L.u, h: h * 0.42, c: 'bg', solid: true, see: 0.92, o: wait(i, n) });
      y += h;
      z *= 0.93;
      j++;
    }
    if (L.o.axis && w > k.T * 1.4) k.text(x + w * 0.08, P.y + k.T * 1.1, k.fit(names[i], w * 0.86, k.T * 0.7, 600), { s: k.T * 0.7, w: 600, c: 'bg' });
  });
}

// ---- mapas em camadas: uma placa por série, traço por valor ------------------------------------------------------------
export function mapstack(L) {
  const S = sheet(L, { most: 40, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.levels), 1, 12);
  const lean = L.o.lean || 30;
  const step = P.h / (N + 0.55);
  const s = Math.min(P.w / 1.5, (step * 1.55) / (1.42 * Math.sin(lean * RAD)));
  const w = 1.3 * L.u * L.o.weight;
  const G = clamp(Math.round(L.o.rills), 6, 40);
  for (let l = N - 1; l >= 0; l--) {
    const cy = P.y + step * (l + 0.78);
    const cx = P.x + P.w / 2 + (l % 2 ? 1 : -1) * P.w * 0.03 * L.o.bend;
    const [c, n] = [Math.cos(38 * RAD), Math.sin(38 * RAD)];
    const ky = Math.sin(lean * RAD);
    const to = (x, y) => [cx + (x * c - y * n) * s * 1.05, cy + (x * n + y * c) * s * ky];
    const hue = hex(L, l);
    const o = 1 - l / N;
    quad(L, [to(-0.5, -0.5), to(0.5, -0.5), to(0.5, 0.5), to(-0.5, 0.5)], 'bg', { solid: true, see: 0.82, o: o * 0.4 });
    L.push({ k: 'line', sharp: true, p: [to(-0.5, -0.5), to(0.5, -0.5), to(0.5, 0.5), to(-0.5, 0.5), to(-0.5, -0.5)], w, c: hue, see: 0.75, o: o * 0.4 });
    const tip = (x, y) => tell(L, D, ...D.near(clamp(x, 0, 0.999), clamp((l + y) / N, 0, 0.999)));
    const at = (x, y) => D.at(clamp(x, 0.001, 0.999), clamp((l + y) / N, 0.001, 0.999)) ?? 0;
    const kind = l % 4;
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
      const [x, y] = [(i + 0.5) / G, (j + 0.5) / G];
      const v = at(x, y);
      const r = luck(i + l * 31, j);
      const [px, py] = [x - 0.5, y - 0.5];
      const e = 0.5 / G;
      const q = clamp(v * 0.75 + 0.35 * haze(x * 4 + l, y * 4, l), 0, 1);
      if (kind === 0) { if (r < q) L.push({ k: 'line', p: r < q * 0.5 ? [to(px - e, py), to(px + e * (r < q * 0.25 ? 5 : 1), py)] : [to(px, py - e), to(px, py + e * (r < q * 0.75 ? 5 : 1))], w: w * (r < q * 0.12 ? 3 : 1), c: r < q * 0.12 ? hex(L, l + 1) : hue, o, tip: tip(x, y) }); }
      else if (kind === 1) { if (r < q * 0.95) quad(L, [to(px - e * 0.8, py - e * 0.8), to(px + e * 0.8, py - e * 0.8), to(px + e * 0.8, py + e * 0.8), to(px - e * 0.8, py + e * 0.8)], r < q * 0.4 ? hue : hex(L, l + 2), { solid: true, see: 0.35 + 0.65 * v, o, tip: tip(x, y) }); }
      else if (kind === 2) { const a = haze(x * 3, y * 3, l + 3) * TAU * 1.4; if (r < 0.25 + q) L.push({ k: 'line', p: [to(px, py), to(px + Math.cos(a) * e * 2.6, py + Math.sin(a) * e * 2.6)], w: w * (0.7 + 1.4 * v), c: hex(L, l + (r < 0.3 ? 1 : 0)), o, tip: tip(x, y) }); }
      else if (r < q * 0.9) { const [a, b] = to(px, py); L.push({ k: 'dot', x: a, y: b, r: (s / G) * (0.1 + 0.36 * v), c: r < q * 0.2 ? hex(L, l + 1) : hue, solid: true, o, tip: tip(x, y) }); }
    }
    if (l < N - 1) for (const [x, y] of [[-0.5, 0.5], [0.5, -0.5]]) { const a = to(x, y); L.push({ k: 'line', p: [a, [a[0], a[1] + step]], w: w * 0.6, c: 'fg', see: 0.4, dashed: true }); }
  }
}

// ---- planta: retângulos translúcidos sobre a trama, a área é o valor ------------------------------------------------------
export function overplan(L) {
  const S = list(L, 24, 'down');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const G = clamp(Math.round(L.o.levels), 6, 60);
  const s = P.w / G;
  const M = Math.floor(P.h / s);
  const w = 1.3 * L.u * L.o.weight;
  const B = { x: P.x + s * 2, y: P.y + s, w: s * (G - 4), h: s * (M - 2) };
  q.forEach((d, i) => {
    const area = (0.03 + 0.2 * d) * B.w * B.h * L.o.bend;
    const slim = 0.45 + 1.5 * luck(i, 2);
    const gw = clamp(Math.round(Math.sqrt(area * slim) / s), 2, G - 5);
    const gh = clamp(Math.round(Math.sqrt(area / slim) / s), 2, M - 3);
    const x = B.x + Math.round((luck(i, 4) * (B.w + s * 2 - gw * s)) / s - 1) * s;
    const y = B.y + Math.round((luck(i, 6) * (B.h - gh * s)) / s) * s;
    L.push({ k: 'rect', x, y, w: gw * s, h: gh * s, c: hex(L, i), solid: true, see: clamp(0.62 * L.o.sheer, 0.1, 1), from: ['l', 't', 'r', 'b'][i % 4], o: wait(i, n), tip: S.tip(i) });
    const T = Math.min(k.T * 0.72, gw * s * 0.18);
    if (L.o.axis && i < 12) { k.text(x + T * 0.4, y + T * 1.15, k.fit(names[i], gw * s - T, T, 600), { s: T, w: 600 }); k.text(x + T * 0.4, y + T * 2.2, L.fmt(v[i]), { s: T, w: 500 }); }
  });
  for (let i = 0; i <= G - 4; i++) L.push({ k: 'line', p: [[B.x + i * s, B.y - s * 0.5], [B.x + i * s, B.y + B.h + s * 0.5]], w: w * (i % 5 ? 0.6 : 1.3), c: 'fg', see: i % 5 ? 0.45 : 0.8 });
  for (let j = 0; j <= M - 2; j++) L.push({ k: 'line', p: [[B.x - s * 0.5, B.y + j * s], [B.x + B.w + s * 0.5, B.y + j * s]], w: w * (j % 5 ? 0.6 : 1.3), c: 'fg', see: j % 5 ? 0.45 : 0.8 });
  for (let i = 0; i < G - 4; i++) for (let j = 0; j < M - 2; j++) if ((i + j) % 2 === 0) L.push({ k: 'rect', x: B.x + (i + 0.22) * s, y: B.y + (j + 0.36) * s, w: s * 0.56, h: s * 0.28, c: hex(L, Math.floor(i / 5) + Math.floor(j / 6)), solid: true, see: 0.8, o: 0.3 });
  for (let i = 0; i <= G - 4; i += 5) L.push({ k: 'dot', x: B.x + i * s, y: B.y - s * 0.5, r: s * 0.16, c: 'fg', solid: true }), L.push({ k: 'dot', x: B.x + i * s, y: B.y + B.h + s * 0.5, r: s * 0.16, c: 'fg', solid: true });
}

// ---- marca-texto: a tabela escrita, a tinta arrasta conforme o valor -----------------------------------------------------------
export function marker(L) {
  const S = list(L, 44, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const row = P.h / n;
  const T = Math.min(row * 0.62, P.w * 0.03);
  const m = clamp(Math.round(L.o.levels), 1, Math.min(20, n));
  // uma marca por trecho da lista: a do maior valor dali
  const big = Array.from({ length: m }, (_, r) => { const from = Math.floor((r / m) * n); return from + q.slice(from, Math.max(from + 1, Math.floor(((r + 1) / m) * n))).reduce((t, d, i, o) => (d > o[t] ? i : t), 0); });
  const mid = P.x + P.w * 0.34;
  big.forEach((i, r) => {
    const w = P.w * (0.14 + 0.4 * Math.sqrt(q[i]));
    const h = row * (0.7 + (luck(r, 1) ** 2) * 4.2) * L.o.weight;
    const x = mid + (luck(r, 2) - 0.35) * P.w * 0.16;
    const y = clamp(P.y + (i + 0.5) * row - h / 2, P.y, P.y + P.h - h);
    const c = r % 4 === 3 ? 'fg' : hex(L, r);
    // a tinta seca arrastada: fios curtos nas duas pontas
    const M = Math.max(3, Math.round(h / (2.6 * L.u)));
    for (let j = 0; j < M; j++) { const [a, b] = [luck(j, r * 3) * P.w * 0.1 * L.o.bend, luck(j, r * 3 + 1) * P.w * 0.14 * L.o.bend * (1 + 0.3 * wave(L, r * 0.1))]; const yy = y + ((j + 0.5) / M) * h; L.push({ k: 'line', flat: true, p: [[x - a, yy], [x + w + b, yy]], w: (h / M) * 1.05, c, see: 0.34, from: 'l', o: wait(r, big.length) }); }
    L.push({ k: 'rect', x, y, w, h, c, solid: true, see: r % 4 === 3 ? 0.94 : 0.72, from: 'l', o: wait(r, big.length), tip: S.tip(i) });
  });
  for (let i = 0; i < n; i++) {
    const y = P.y + (i + 0.5) * row + T * 0.34;
    const x = P.x + Math.floor(luck(i, 7) * 5) * P.w * 0.035;
    k.text(x, y, k.fit(names[i] || L.fmt(v[i]), P.w * 0.4, T, 500), { s: T, w: 500, tip: S.tip(i) });
    k.text(mid + P.w * 0.1 + luck(i, 8) * P.w * 0.12, y, L.fmt(v[i]), { s: T, w: 500 });
    let a = mid + P.w * (0.26 + 0.1 * luck(i, 9));
    const to = a + P.w * 0.3 * (0.15 + 0.85 * q[i]);
    for (let j = 0; a < to && j < 14; j++) { const w = T * (0.8 + 3 * luck(i, 20 + j)); L.push({ k: 'rect', x: a, y: y - T * 0.42, w: Math.min(w, to - a), h: T * 0.16, c: 'fg', solid: true, see: 0.8, o: wait(i, n), tip: S.tip(i) }); a += w + T * 0.5; }
  }
}

// ---- confete e barras: colunas de bolinhas ao lado de colunas de listras ---------------------------------------------------------
export function confetti(L) {
  const S = sheet(L, { most: 60, left: false });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.levels), 1, 24);
  const widths = Array.from({ length: C }, (_, c) => 0.45 + 1.4 * luck(c, 5));
  const all = widths.reduce((a, b) => a + b, 0);
  let x = P.x;
  const dots = clamp(Math.round(L.o.pieces) || 1600, 100, 4000);
  widths.forEach((z, c) => {
    const w = (z / all) * P.w;
    const u = (c + 0.5) / C;
    if (c % 2 === 0) {
      const m = Math.round((dots * w) / P.w * 1.6);
      L.push({ k: 'rect', x, y: P.y, w: w + 0.4 * L.u, h: P.h, c: luck(c, 3) < 0.5 ? 'bg' : hex(L, c), solid: true });
      for (let i = 0; i < m; i++) {
        const [a, b] = [luck(i, c + 1), luck(i, c + 40)];
        const v = D.at(clamp((c + a) / C, 0, 0.999), clamp(b, 0, 0.999)) ?? 0;
        if (luck(i, c + 80) > 0.5 + 0.8 * v) continue;
        const r = Math.min(w * 0.2, 5.2 * L.u * L.o.weight * (0.6 + 0.9 * luck(i, c + 60)));
        const px = clamp(x + a * w, x + r, x + w - r);
        const py = clamp(P.y + ((b + (L.t == null ? 0 : L.t * (0.2 + 0.8 * luck(i, 3)) - 0)) % 1) * P.h, P.y + r, P.y + P.h - r);
        L.push({ k: 'dot', x: px, y: py, r, c: luck(i, 9) < 0.12 ? 'fg' : hex(L, Math.floor(luck(i, c + 7) * 1000)), solid: true, o: b * 0.7, tip: tell(L, D, ...D.near(clamp((c + a) / C, 0, 0.999), clamp(b, 0, 0.999))) });
      }
    } else {
      const M = clamp(Math.round(L.o.rills * (w / P.w) * 5), 2, 80);
      let a = x;
      for (let i = 0; i < M && a < x + w - 0.3; i++) {
        const bw = Math.min(x + w - a, (w / M) * (0.25 + 1.9 * luck(i, c + 11) ** 2 * 1.6));
        let y = P.y;
        for (let j = 0; y < P.y + P.h - 0.5 && j < 40; j++) {
          const v = D.at(u, clamp((y - P.y) / P.h, 0, 0.999)) ?? 0;
          const h = Math.min(P.y + P.h - y, P.h * (0.03 + 0.42 * v * luck(i * 3 + j, c + 5)));
          const r = luck(i * 11 + j, c + 2);
          L.push({ k: 'rect', x: a, y, w: bw + 0.3 * L.u, h: h + 0.3 * L.u, c: r < 0.16 ? 'fg' : r < 0.3 ? 'bg' : hex(L, Math.floor(r * 997)), solid: true, from: j % 2 ? 't' : 'b', o: (y - P.y) / P.h * 0.6, tip: tell(L, D, ...D.near(u, clamp((y - P.y) / P.h, 0, 0.999))) });
          y += h;
        }
        a += bw;
      }
    }
    x += w;
  });
}

// ---- cachoeira: colunas de pontos penduradas na linha do valor --------------------------------------------------------------------------
export function fallsline(L) {
  const S = sheet(L, { most: 40, left: false });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.pieces) || 60, 10, 160);
  const R = clamp(Math.round(L.o.rills), 5, 60);
  const base = P.y + P.h * 0.5;
  const w = 1.7 * L.u * L.o.weight;
  const line = [];
  for (let c = 0; c < C; c++) {
    const u = (c + 0.5) / C;
    const x = P.x + u ** (1 + 0.5 * L.o.bend) * P.w;
    const v = D.at(u, 0.5, true) ?? 0;
    const top = Math.max(P.y + P.h * 0.02, base - (v - 0.2) ** 3 * P.h * 0.9 * L.o.tall * (1 - 0.65 * u) - 0.02 * P.h * wave(L, u));
    line.push([x, top]);
    let last = null;
    for (let r = 0; r <= R; r++) {
      const t = (r / R) ** 1.25;
      const y = mix(top, P.y + P.h, t);
      const d = D.at(u, clamp(t, 0, 0.999)) ?? 0;
      const lean = (1 - t) * (v - 0.4) * P.w * 0.05 * L.o.tall;
      const p = [clamp(x + lean, P.x, P.x + P.w), y];
      const c1 = shade(L, clamp(1 - t * 0.9 + d * 0.2 - 0.1, 0, 0.999));
      if (last && (v > 0.45 || c % 3 === 0)) L.push({ k: 'line', p: [last, p], w: w * 0.7, c: c1, see: 0.8, o: u * 0.6 });
      L.push({ k: 'dot', x: p[0], y, r: w * (0.7 + 1.2 * d), c: c1, solid: true, o: u * 0.6, tip: tell(L, D, ...D.near(u, clamp(t, 0, 0.999))) });
      last = p;
    }
  }
  L.push({ k: 'line', p: line, w: w * 1.5, c: hex(L, L.n - 1), from: 'l' });
  L.push({ k: 'line', sharp: true, p: [[P.x, P.y], [P.x + P.w, P.y], [P.x + P.w, P.y + P.h], [P.x, P.y + P.h], [P.x, P.y]], w: w * 1.3, c: hex(L, L.n - 1) });
  for (let i = 1; i < 20; i++) for (const [x, y, dx, dy] of [[P.x, P.y + (i / 20) * P.h, 1, 0], [P.x + (i / 20) * P.w, P.y + P.h, 0, -1]]) L.push({ k: 'line', p: [[x, y], [x + dx * P.w * (i % 5 ? 0.012 : 0.026), y + dy * P.w * (i % 5 ? 0.012 : 0.026)]], w: w * 1.2, c: hex(L, L.n - 1) });
}

// ---- árvore de bolas: cada bola é um item, os galhos juntam por cor e viram fio ------------------------------------------------------------
export function threadtree(L) {
  const S = list(L, 160, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const B = clamp(Math.round(L.o.levels), 1, 12);
  const w = 1.3 * L.u * L.o.weight;
  const crown = P.h * 0.34;
  const knot = P.y + P.h * 0.62;
  const xs = Array.from({ length: B }, (_, b) => P.x + ((b + 0.5) / B) * P.w);
  const kx = (b, j = 0) => P.x + P.w / 2 + ((b + 0.5) / B - 0.5) * P.w * 0.52 + j;
  q.forEach((d, i) => {
    const b = i % B;
    const a = luck(i, 1);
    const x = clamp(xs[b] + (a - 0.5) * (P.w / B) * 1.9, P.x + 8 * L.u, P.x + P.w - 8 * L.u);
    const y = P.y + crown * (0.04 + 0.78 * luck(i, 2)) + 3 * L.u * wave(L, a);
    const r = (P.w / Math.sqrt(n)) * 0.19 * (0.35 + Math.sqrt(d)) * L.o.weight ** 0.3;
    const c = luck(i, 3) < 0.45 ? 'fg' : hex(L, b);
    const root = [xs[b], P.y + crown * 1.28];
    const p = Array.from({ length: 15 }, (_, t) => { const u = t / 14; return [mix(x, root[0], u * u * (3 - 2 * u)), mix(y, root[1], u)]; });
    L.push({ k: 'line', p, w: w * 0.8, c: hex(L, b), see: 0.55, from: 'l', o: 0.3 });
    L.push({ k: 'dot', x, y, r, c, solid: true, from: 'c', o: wait(i, n) * 0.5, tip: S.tip(i) });
  });
  for (let b = 0; b < B; b++) {
    const c = hex(L, b);
    L.push({ k: 'line', p: [[xs[b], P.y + crown * 1.28], [xs[b], knot - P.h * 0.06], [kx(b), knot]], w: w * 1.3, c, from: 'l', o: 0.5 });
    for (const y of [P.y + crown * 1.28, knot - P.h * 0.06]) L.push({ k: 'dot', x: xs[b], y, r: 5.5 * L.u, c, solid: true, o: 0.5 });
  }
  // os fios que descem e se trançam
  const F = clamp(Math.round(L.o.rills) * 4, 12, 240);
  for (let i = 0; i < F; i++) {
    const b = i % B;
    const d = q[i % n];
    const x0 = kx(b, (luck(i, 4) - 0.5) * (P.w / B) * 0.42);
    const x1 = P.x + P.w * clamp(0.5 + (luck(i, 5) - 0.5) * (0.5 + 0.9 * d) * L.o.bend + 0.02 * wave(L, luck(i, 6)), 0, 1);
    const p = Array.from({ length: 25 }, (_, t) => { const u = t / 24; const e = u < 0.28 ? 0 : ((u - 0.28) / 0.72) ** 1.6; return [mix(x0, x1, e), mix(knot, P.y + P.h, u)]; });
    L.push({ k: 'line', p, w: w * (0.8 + 0.9 * d), c: up(hex(L, b), 0.25), see: 0.75, from: 'l', o: 0.55 + 0.4 * luck(i, 8), tip: S.tip(i % n) });
  }
}

// ---- cones de fio: feixes saem de um ponto e abrem até a linha do item --------------------------------------------------------------------------
export function threadcones(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const B = clamp(Math.round(L.o.levels), 1, 24);
  const w = 1.2 * L.u * L.o.weight;
  const wall = P.x + P.w * (L.o.axis ? 0.52 : 0.74);
  const row = P.h / n;
  const per = clamp(Math.round(L.o.rills), 2, 60);
  for (let b = 0; b < B; b++) {
    const src = [P.x + P.w * 0.02, P.y + P.h * mix(0.24, 0.76, B > 1 ? b / (B - 1) : 0.5)];
    for (let j = 0; j < per; j++) {
      const i = Math.floor(luck(j, b * 3) * n);
      const to = [wall, P.y + (i + 0.5) * row + (luck(j, b + 50) - 0.5) * row * 0.8];
      const t = 0.42 + 0.1 * wave(L, b * 0.1);
      const p = Array.from({ length: 21 }, (_, z) => { const u = z / 20; const e = u < t ? (u / t) ** 2 * 0.16 : 0.16 + 0.84 * ((u - t) / (1 - t)) ** 1.35; return [mix(src[0], to[0], u), mix(src[1], to[1], e)]; });
      const M = 5;
      for (let z = 0; z < M; z++) L.push({ k: 'line', p: p.slice(z * 4, z * 4 + 5), w: w * (0.7 + 1.5 * q[i]), c: cycle(L, b / B * 0.9 + z * 0.13 * L.o.bend), see: 0.35 + 0.5 * q[i], o: 0.2 + z / M * 0.6, tip: S.tip(i) });
    }
    L.push({ k: 'dot', x: src[0], y: src[1], r: w * 3, c: hex(L, b), solid: true });
  }
  q.forEach((d, i) => {
    const y = P.y + (i + 0.5) * row;
    L.push({ k: 'rect', x: wall, y: y - row * 0.36, w: 5 * L.u, h: row * 0.72, c: hex(L, i), solid: true, o: 0.7, tip: S.tip(i) });
    const T = Math.min(k.T * 0.8, row * 0.66);
    if (L.o.axis) k.text(wall + 12 * L.u, y + T * 0.34, k.fit((names[i] || '') + '  ' + L.fmt(v[i]), P.w * 0.44, T, 500), { s: T, w: 500 });
    else { let x = wall + 12 * L.u; const end = x + (P.x + P.w - x) * (0.12 + 0.88 * d); for (let j = 0; x < end && j < 16; j++) { const z = Math.min(end - x, row * (0.4 + 2.4 * luck(i, j))); L.push({ k: 'rect', x, y: y - row * 0.13, w: z, h: row * 0.26, c: j % 3 ? 'fg' : hex(L, i + j), solid: true, see: 0.8, from: 'l', o: 0.7, tip: S.tip(i) }); x += z + row * 0.34; } }
  });
}

// ---- nuvem de faixas: linhas de pixel que formam um corpo, a cor é o valor ---------------------------------------------------------------------------
export function pixelcloud(L) {
  const S = sheet(L, { most: 60, left: false });
  if (!S) return;
  const { D, P } = S;
  const R = clamp(Math.round(L.o.rills), 6, 90);
  const row = P.h * 0.62 / R;
  const s = row * 1.25;
  const [cx, y0] = [P.x + P.w / 2, P.y + P.h * 0.19];
  for (let j = 0; j < R; j++) {
    const y = (j + 0.5) / R;
    const half = Math.sqrt(Math.max(0, 1 - (y * 2 - 1) ** 2)) ** 0.8 * P.w * 0.46;
    const a = Math.round((cx - half * (0.92 + 0.16 * luck(j, 1))) / s) * s;
    const b = Math.round((cx + half * (0.92 + 0.16 * luck(j, 2))) / s) * s;
    let x = a;
    for (let i = 0; x < b && i < 200; i++) {
      const u = clamp((x - P.x) / P.w, 0.001, 0.999);
      const v = D.at(u, clamp(y, 0, 0.999), true) ?? 0;
      const w = Math.min(b - x, s * Math.max(1, Math.round(1 + 9 * luck(i, j + 3) * haze(u * 3, y * 4, 2) * L.o.bend)));
      const f = haze(u * 2.2 + 0.25 * wave(L, y * 0.4), y * 3.2, 5);
      L.push({ k: 'rect', x, y: y0 + j * row, w: w + 0.3 * L.u, h: row + 0.3 * L.u, c: cycle(L, f * 1.1 + v * 0.5 + turn(L)), solid: true, from: 'l', o: y * 0.6, tip: tell(L, D, ...D.near(u, clamp(y, 0, 0.999))) });
      x += w;
    }
  }
  const w = 1 * L.u;
  const G = clamp(Math.round(L.o.levels), 0, 12);
  for (let i = 0; i <= G && G; i++) for (const p of [[[P.x, P.y + (i / G) * P.h], [P.x + P.w, P.y + (i / G) * P.h]], [[P.x + (i / G) * P.w, P.y], [P.x + (i / G) * P.w, P.y + P.h]]]) L.push({ k: 'line', p, w, c: 'fg', see: 0.3 });
}
