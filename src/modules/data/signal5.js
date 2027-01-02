// Geométrico: emblemas, corrente, fitas de sol, rosácea, quadro de retalhos,
// túnel de tijolos e recortes. A forma conta o valor: fatia, elo, raio, dente.
import { shade, wait } from './layouts.js';
import { tell } from './art.js';
import { TAU, RAD, clamp, mix, luck, wave, turn, sheet, list, cycle, quad } from './signal.js';

const hex = (L, i) => L.colors?.[((i % L.colors.length) + L.colors.length) % L.colors.length] ?? i % L.n;
const pie = (cx, cy, r, a, b, n = 40) => [[cx, cy], ...Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; })];
const oval = (cx, cy, rx, ry, a = 0, b = TAU, n = 48) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
/** Tintas de uma peça: quatro cores que nunca repetem lado a lado. */
const inks = (L, i) => { const n = L.colors?.length || L.n; return [0, 1, 2, 3].map((k) => (k === 3 ? 'bg' : hex(L, i + k * (n > 3 ? 1 + (i % 2) : 1)))); };

// ---- emblemas: um por item; a parte acesa do desenho é o valor --------------------------------------------------
export function emblems(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const C = clamp(Math.round(L.o.levels), 1, 12);
  const m = Math.min(n, C * Math.max(1, Math.round((C * P.h) / P.w)));
  const R = Math.ceil(m / C);
  const [w, h] = [P.w / C, P.h / R];
  const go = turn(L) * TAU;
  for (let i = 0; i < m; i++) {
    const [x, y] = [P.x + (i % C) * w, P.y + Math.floor(i / C) * h];
    const [cx, cy, r] = [x + w / 2, y + h / 2, Math.min(w, h) / 2];
    const [a, b, c, d] = inks(L, i);
    const o = wait(i, m);
    const put = (p, col, more) => quad(L, p, col, { solid: true, o, tip: S.tip(i), ...more });
    const box = (x0, y0, x1, y1, col) => L.push({ k: 'rect', x: x0, y: y0, w: x1 - x0, h: y1 - y0, c: col, solid: true, from: 'c', o, tip: S.tip(i) });
    const disc = (X, Y, z, col) => L.push({ k: 'dot', x: X, y: Y, r: z, c: col, solid: true, from: 'c', o, tip: S.tip(i) });
    const f = clamp(q[i], 0.04, 1);
    box(x, y, x + w + 0.4 * L.u, y + h + 0.4 * L.u, a);
    const kind = Math.floor(luck(i, 11) * 1000 + i * 7) % 9;
    const lines = (col, N = 8) => { for (let t = 1; t < N; t++) { L.push({ k: 'line', p: [[x + (t / N) * w, y], [x + (t / N) * w, y + h]], w: 1.1 * L.u, c: col, see: 0.7, o }); L.push({ k: 'line', p: [[x, y + (t / N) * h], [x + w, y + (t / N) * h]], w: 1.1 * L.u, c: col, see: 0.7, o }); } };
    if (kind === 0) { put([[x, y], [x + w, y], [cx, cy]], b); put([[x, y + h], [x + w, y + h], [cx, cy]], d); lines(c); disc(cx, cy, r * 0.74, c); put(pie(cx, cy, r * 0.74, -TAU / 4, -TAU / 4 + TAU * f), b); disc(cx, cy, r * 0.42, d); put(pie(cx, cy, r * 0.42, -TAU / 4, -TAU / 4 + TAU * f), a); }
    else if (kind === 1) { box(x, y, cx, y + h, b); lines(d); const N = 1 + Math.round(f * 4); const t = (r * 1.4) / (N + 0.8); for (let j = N - 1; j >= 0; j--) { const Y = cy + r * 0.62 - (N - 1 - j) * t; const rx = r * 0.74; put([...oval(cx + (j % 2 ? -1 : 1) * r * 0.05, Y, rx, r * 0.24, 0, Math.PI, 24), ...oval(cx + (j % 2 ? -1 : 1) * r * 0.05, Y - t * 0.86, rx, r * 0.24, Math.PI, 0, 24)], j % 2 ? d : c); put(oval(cx + (j % 2 ? -1 : 1) * r * 0.05, Y - t * 0.86, rx, r * 0.24), j % 2 ? a : b === c ? d : b); } }
    else if (kind === 2) { const N = 6; for (let j = 0; j < N; j++) { const p = []; for (let t = 0; t <= 20; t++) { const e = t / 20; const g = (j / N) * TAU + e * (0.6 + 1.6 * f) + go; p.push([cx + Math.cos(g) * r * 0.98 * e, cy + Math.sin(g) * r * 0.98 * e]); } for (let t = 20; t >= 0; t--) { const e = t / 20; const g = ((j + 1) / N) * TAU + e * (0.6 + 1.6 * f) + go; p.push([cx + Math.cos(g) * r * 0.98 * e, cy + Math.sin(g) * r * 0.98 * e]); } put(p, [b, c, d][j % 3]); } }
    else if (kind === 3) { const N = 6 + Math.round(f * 14); for (let j = 0; j < N; j++) { const g = (j / N) * TAU + go; const e = TAU / N / 2; const z = r * 1.42; const lim = ([X, Y]) => [clamp(X, x, x + w), clamp(Y, y, y + h)]; put([[cx, cy], lim([cx + Math.cos(g) * z, cy + Math.sin(g) * z]), lim([cx + Math.cos(g + e) * z, cy + Math.sin(g + e) * z])], j % 2 ? b : d); } disc(cx, cy, r * 0.3, c); disc(cx, cy, r * 0.15, d); }
    else if (kind === 4) { const N = 2 + Math.round(f * 5); for (let j = 0; j < N; j++) disc(cx, cy, r * 0.94 * (1 - j / N), [c, d, b, a][j % 4]); put(pie(cx, cy, r * 0.94 / N, 0, Math.PI), c); }
    else if (kind === 5) { box(cx - w * 0.1, y, cx + w * 0.1, y + h, d); const z = r * (0.3 + 0.22 * f); for (const [Y, e] of [[cy - z * 0.72, 0], [cy + z * 0.72, 1]]) { L.push({ k: 'arc', x: cx, y: Y, r0: z * 0.52, r1: z, a0: 0, a1: TAU, c: e ? b : c, solid: true, o, tip: S.tip(i) }); L.push({ k: 'arc', x: cx, y: Y, r0: z * 0.68, r1: z * 0.82, a0: 0, a1: TAU, c: d, solid: true, o }); } L.push({ k: 'arc', x: cx, y: cy - z * 0.72, r0: z * 0.52, r1: z, a0: 0.1, a1: 1.1, c, solid: true, o }); }
    else if (kind === 6) { put([[x, y + h], [x + w, y], [x + w, y + h]], b); const N = 2 + Math.round(f * 3); for (let j = 0; j < N; j++) { const z = r * (0.92 - j * (0.62 / N)); disc(x + w - r * 0.98 + (r - z) * 0.72 - 0 + (w / 2 - r), y + h - r * 0.98 + (r - z) * 0.72 + (h / 2 - r), z, [d, c, a, b][j % 4]); } }
    else if (kind === 7) { for (const [X, Y] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) put(pie(X, Y, r * 0.62, Math.atan2(cy - Y, cx - X) - Math.PI / 4, Math.atan2(cy - Y, cx - X) + Math.PI / 4, 20), d); const z = r * (0.42 + 0.5 * f); put([[cx, cy - z], [cx + z, cy], [cx, cy + z], [cx - z, cy]], c); put([[cx, cy - z], [cx + z, cy], [cx, cy]], b); put([[cx, cy + z], [cx - z, cy], [cx, cy]], b); const e = z * 0.4; put([[cx, cy - e], [cx + e, cy], [cx, cy + e], [cx - e, cy]], d); }
    else { const N = 3 + Math.round(f * 6); for (let j = 0; j < N; j++) { const Y = y + (j / N) * h; put([...Array.from({ length: 21 }, (_, t) => [x + (t / 20) * w, clamp(Y + Math.sin((t / 20) * TAU + go) * h * 0.07, y, y + h)]), ...Array.from({ length: 21 }, (_, t) => [x + ((20 - t) / 20) * w, clamp(Y + (h / N) * 0.55 + Math.sin(((20 - t) / 20) * TAU + go) * h * 0.07, y, y + h)])], j % 2 ? b : d); } disc(cx, cy, r * 0.52, c); put(pie(cx, cy, r * 0.52, Math.PI * 0.75, Math.PI * 1.75, 30), a); }
    if (L.o.axis) { const T = Math.min(k.T * 0.72, w * 0.09); L.push({ k: 'rect', x, y: y + h - T * 1.7, w, h: T * 1.7, c: 'bg', solid: true, o }); k.text(x + T * 0.5, y + h - T * 0.5, k.fit(names[i], w * 0.6, T, 600), { s: T, w: 600 }); k.text(x + w - T * 0.5, y + h - T * 0.5, L.fmt(v[i]), { s: T, w: 600, al: 'r' }); }
  }
  const g = L.o.gap * Math.min(w, h) * 0.3;
  if (g > 0.3) { for (let i = 0; i <= C; i++) L.push({ k: 'rect', x: P.x + i * w - g / 2, y: P.y, w: g, h: R * h, c: 'bg', solid: true }); for (let i = 0; i <= R; i++) L.push({ k: 'rect', x: P.x, y: P.y + i * h - g / 2, w: P.w, h: g, c: 'bg', solid: true }); }
}

// ---- corrente: cada elo é um item, a altura do elo é o valor ----------------------------------------------------------
export function chainlinks(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const C = clamp(Math.round(L.o.levels), 1, 14);
  const w = P.w / C;
  const per = Math.max(2, Math.min(clamp(Math.round(L.o.pieces) || 4, 2, 14), Math.ceil(n / Math.min(C, n))));
  for (let c = 0; c < C; c++) {
    const [x, cx] = [P.x + c * w, P.x + (c + 0.5) * w];
    // o trilho listrado atrás
    [0.5, 0.41, 0.3, 0.2, 0.1].forEach((z, i) => L.push({ k: 'rect', x: cx - w * z, y: P.y, w: w * z * 2 + (i ? 0 : 0.4 * L.u), h: P.h, c: i === 0 ? 'bg' : hex(L, [0, 1, 3, 2, 0][i]), solid: true }));
    const own = Array.from({ length: per }, (_, i) => (c * per + i) % n);
    const sum = own.reduce((a, i) => a + 0.7 + q[i], 0);
    let y = P.y;
    const t = w * 0.085 * L.o.weight;
    const link = (Y, h, z, i, half) => {
      const r = Math.min(w * z, h / 2);
      const ring = (rr, wide, col) => {
        const line = [...Array.from({ length: 25 }, (_, a) => [cx - Math.cos((a / 24) * Math.PI) * rr, Y + r - Math.sin((a / 24) * Math.PI) * rr]), ...Array.from({ length: 25 }, (_, a) => [cx + Math.cos((a / 24) * Math.PI) * rr, Y + h - r + Math.sin((a / 24) * Math.PI) * rr])];
        if (half) L.push({ k: 'line', flat: true, p: line.slice(0, 25), w: wide, c: col, o: wait(i, n), tip: S.tip(i) });
        else L.push({ k: 'line', flat: true, sharp: true, p: [...line, line[0], line[1]], w: wide, c: col, o: wait(i, n), tip: S.tip(i) });
      };
      ring(r - t * 0.7, t * 1.5, 'bg');
      ring(r - t * 0.7, t, hex(L, i % 2 ? 1 : 0));
      ring(r - t * 1.9, t * 0.8, hex(L, 2));
    };
    own.forEach((i, j) => {
      const h = ((0.7 + q[i]) / sum) * P.h;
      const over = Math.min(h * 0.24, w * 0.3);
      link(y + (j ? -over * 0.5 : 0), h + (j < per - 1 ? over : 0) * 0.9, 0.36, i, false);
      const r = w * 0.17 * (0.7 + 0.5 * q[i]);
      const my = y + h / 2;
      for (const [z, col] of [[r, hex(L, 3)], [r * 0.64, hex(L, 0)], [r * 0.32, 'bg']]) quad(L, oval(cx, my - r * 0.4, z, z, 0, Math.PI, 24), col, { solid: true, o: wait(i, n), tip: S.tip(i) });
      y += h;
    });
    // por cima, a frente de cada emenda
    y = P.y;
    own.slice(0, -1).forEach((i) => { y += ((0.7 + q[i]) / sum) * P.h; const r = w * 0.36; const a = Array.from({ length: 13 }, (_, g) => { const e = mix(0.62, 0.38, g / 12) * Math.PI + 0; return [cx + Math.cos(e) * (r - t * 0.7), y + w * 0.12 - r + Math.sin(e) * (r - t * 0.7)]; }); L.push({ k: 'line', flat: true, p: a, w: t * 1.5, c: 'bg' }); L.push({ k: 'line', flat: true, p: a, w: t, c: hex(L, i % 2 ? 1 : 0) }); });
  }
}

// ---- fitas de sol: meia-lua por item, o raio é o valor --------------------------------------------------------------------
export function suntapes(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const R = clamp(Math.round(L.o.levels), 1, 10);
  const gap = (P.h / R) * L.o.gap;
  const h = P.h / R - gap;
  const per = Math.max(1, Math.ceil(n / R));
  for (let r = 0; r < R; r++) {
    const y = P.y + r * (h + gap) + gap / 2;
    const B = { x0: P.x, x1: P.x + P.w, y0: y, y1: y + h };
    const lim = ([a, b]) => [clamp(a, B.x0, B.x1), clamp(b, B.y0, B.y1)];
    L.push({ k: 'rect', x: P.x, y, w: P.w, h, c: hex(L, r * 2), solid: true, from: 'l' });
    const own = Array.from({ length: per }, (_, i) => (r * per + i) % n);
    const sum = own.reduce((a, i) => a + 0.3 + q[i], 0);
    let x = P.x - P.w * 0.06 * (r % 2);
    own.forEach((i, j) => {
      const w = ((0.3 + q[i]) / sum) * P.w * 1.1;
      const top = (i + r) % 2 === 1;
      const cx = x + w / 2;
      const cy = top ? y : y + h;
      const s = top ? 1 : -1;
      const z = Math.max(h * 0.8, w * 0.56);
      const N = clamp(Math.round(L.o.rills * (0.6 + 0.8 * q[i])), 5, 60);
      const c = (g) => hex(L, r * 2 + i + g + 1);
      const at = (rr, a) => lim([cx + Math.cos(a) * rr * (w / 2 / z) * 1.12, cy + s * Math.sin(a) * rr]);
      const arc = (rr) => Array.from({ length: 41 }, (_, t) => at(rr, (t / 40) * Math.PI));
      quad(L, [...arc(z), lim([cx, cy])], c(0), { solid: true, o: wait(i, n), tip: S.tip(i) });
      // raios em cunha
      for (let t = 0; t < N; t++) { const a = ((t + 0.5) / N) * Math.PI + (L.t == null ? 0 : Math.sin(turn(L) * TAU) * 0.04); const e = (Math.PI / N) * 0.34; quad(L, [at(z * 0.5, a - e * 0.6), at(z * 0.97, a - e), at(z * 0.97, a + e), at(z * 0.5, a + e * 0.6)], c(t % 2 ? 1 : 2), { solid: true, o: wait(i, n), tip: S.tip(i) }); }
      quad(L, [...arc(z * 0.5), lim([cx, cy])], c(3), { solid: true, o: wait(i, n) });
      // dentes por dentro
      for (let t = 0; t < N; t++) { const a = (t / N) * Math.PI; const e = Math.PI / N; quad(L, [at(z * 0.34, a), at(z * 0.48, a + e / 2), at(z * 0.34, a + e)], c(1), { solid: true, o: wait(i, n) }); }
      quad(L, [...arc(z * 0.32), lim([cx, cy])], c(2), { solid: true, o: wait(i, n) });
      quad(L, [...arc(z * 0.18), lim([cx, cy])], 'bg', { solid: true, o: wait(i, n), tip: S.tip(i) });
      x += w;
    });
  }
}

// ---- rosácea: anel por item, os dentes contam o valor; moldura de vitral em volta ---------------------------------------------
export function rosewindow(L) {
  const S = list(L, 16, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const w = 1.5 * L.u * L.o.weight;
  const N = Math.round(L.o.levels) > 1 ? clamp(Math.round(L.o.levels), 1, n) : n;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const G = 14;
  const c = (i) => (i % (L.n + 1) === L.n ? 'bg' : hex(L, i % (L.n + 1)));
  const line = (p) => L.push({ k: 'line', p, w, c: 'bg', o: 0.6 });
  // moldura: faixa de blocos
  const f = Math.min(P.w, P.h) * 0.045;
  for (let side = 0; side < 4; side++) for (let i = 0; i < G; i++) {
    const [a, b] = [i / G, (i + 1) / G];
    const m = Math.min(i, G - 1 - i);
    const r = side < 2 ? [P.x + a * P.w, side ? P.y + P.h - f : P.y, P.w / G, f] : [side === 2 ? P.x : P.x + P.w - f, P.y + a * P.h, f, P.h / G];
    L.push({ k: 'rect', x: r[0], y: r[1], w: r[2] + 0.4 * L.u, h: r[3] + 0.4 * L.u, c: c(m * 2 + (side >> 1)), solid: true, o: 0.1 });
  }
  const I = { x: P.x + f * 1.25, y: P.y + f * 1.25, w: P.w - f * 2.5, h: P.h - f * 2.5 };
  const lim = ([x, y]) => [clamp(x, I.x, I.x + I.w), clamp(y, I.y, I.y + I.h)];
  // fundo: leques espelhados que saem do centro
  const F = clamp(Math.round(L.o.rills), 4, 40) * 2;
  const far = Math.hypot(I.w, I.h);
  const edge = (a) => { const [dx, dy] = [Math.cos(a), Math.sin(a)]; const t = Math.min(Math.abs(I.w / 2 / (dx || 1e-6)), Math.abs(I.h / 2 / (dy || 1e-6))); return [cx + dx * t, cy + dy * t]; };
  for (let i = 0; i < F * 2; i++) { const [a, b] = [(i / (F * 2)) * TAU, ((i + 1) / (F * 2)) * TAU]; const m = Math.min(i % F, F - 1 - (i % F)); const p = [[cx, cy], edge(a)]; const [A, B] = [Math.atan2(I.h, I.w), Math.PI - Math.atan2(I.h, I.w)]; for (const z of [A, B, A + Math.PI, B + Math.PI]) if (z > a && z < b) p.push(edge(z)); p.push(edge(b)); quad(L, p, c(m % 2 ? m + 1 : m + 3), { solid: true, o: 0.15 }); }
  // círculos cruzados: par e ímpar trocam de cor
  const big = Math.min(I.w, I.h) / 2;
  for (const [x, y, r, k0] of [[0, -0.42, 0.62, 1], [0, 0.42, 0.62, 1], [-0.42, 0, 0.62, 2], [0.42, 0, 0.62, 2]]) { const [X, Y] = [cx + x * I.w * 0.5 * 1.1, cy + y * I.h * 0.5 * 1.1]; const out = oval(X, Y, big * r, big * r, 0, TAU, 72).map(lim); const M = 24; for (let j = 0; j < M; j++) { const [a, b] = [(j / M) * TAU, ((j + 1) / M) * TAU]; quad(L, [...oval(X, Y, big * r, big * r, a, b, 6), ...oval(X, Y, big * (r - 0.13), big * (r - 0.13), b, a, 6)].map(lim), c(k0 + (j % 2 ? 0 : 2)), { solid: true, o: 0.25 }); } line(out); }
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [X, Y] = [cx + x * (I.w / 2 - big * 0.2), cy + y * (I.h / 2 - big * 0.2)]; for (const [r, k0] of [[0.17, 0], [0.11, 3], [0.055, 1]]) L.push({ k: 'dot', x: X, y: Y, r: big * r, c: c(k0), solid: true, from: 'c', o: 0.3 }); }
  // anéis: de fora pra dentro, com dentes redondos
  const R = big * 0.92;
  for (let i = 0; i < N; i++) {
    const r1 = R * (1 - i / (N + 0.6));
    const r0 = R * (1 - (i + 1) / (N + 0.6));
    const teeth = Math.max(3, Math.round((6 + q[i] * 26) * L.o.bend));
    const deep = (r1 - r0) * 0.3 * (i % 3 === 1 ? 1 : 0);
    const go = turn(L) * TAU * (i % 2 ? 1 : -1) * (1 / teeth);
    const p = Array.from({ length: 241 }, (_, t) => { const a = (t / 240) * TAU; const z = r1 - deep + deep * Math.abs(Math.cos((a * teeth) / 2 + go * teeth / 2)); return [cx + Math.cos(a) * z, cy + Math.sin(a) * z]; });
    quad(L, p, c(i * 2 + 1), { solid: true, o: wait(i, N), tip: S.tip(i) });
    line(p);
    if (deep) for (let j = 0; j < teeth; j++) if (j % 2) L.push({ k: 'arc', x: cx, y: cy, r0, r1: mix(r0, r1, 0.42), a0: (j / teeth) * TAU, a1: ((j + 1) / teeth) * TAU, c: c(i * 2 + 3), solid: true, o: wait(i, N), tip: S.tip(i) });
    // o valor em arco: de cima pros dois lados, espelhado; o resto fica na outra dupla de cores
    if (i % 3 !== 1) { const half = Math.PI * clamp(q[i], 0.06, 1); const seg = clamp(Math.round(5 + luck(i, 4) * 9), 4, 16); for (const m of [-1, 1]) for (let j = 0; j < seg; j++) { const [e0, e1] = [(j / seg) * Math.PI, ((j + 1) / seg) * Math.PI]; const on = e0 < half; L.push({ k: 'arc', x: cx, y: cy, r0, r1, a0: m > 0 ? e0 : -e1, a1: m > 0 ? e1 : -e0, c: on ? (j % 2 ? c(i * 2 + 2) : c(i * 2 + 3)) : j % 2 ? 'bg' : c(i * 2 + 1), solid: true, o: wait(i, N), tip: S.tip(i) }); } }
    line(oval(cx, cy, r0, r0, 0, TAU, 80));
  }
  L.push({ k: 'dot', x: cx, y: cy, r: R * 0.05, c: c(1), solid: true });
}

// ---- quadro de retalhos: moldura de cata-ventos e xadrez, o miolo traz os números ------------------------------------------------
export function patchframe(L) {
  const S = list(L, 200, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const C = clamp(Math.round(L.o.levels), 5, 21) | 1;
  const s = P.w / C;
  const R = Math.max(5, Math.floor(P.h / s)) | 0;
  const y0 = P.y + (P.h - R * s) / 2;
  // quantas voltas de quadro: no meio do caminho são as duas de fora, e dali abre ou fecha
  const deep = Math.ceil(Math.min(C, R) / 2) - 1;
  const open = L.o.hole < 0.02 ? Infinity : Math.max(1, Math.min(deep, Math.round(2 + (0.5 - L.o.hole) * 2 * Math.max(1, deep - 2))));
  let at = 0;
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const [mi, mj] = [Math.min(i, C - 1 - i), Math.min(j, R - 1 - j)];
    const ring = Math.min(mi, mj);
    const [x, y] = [P.x + i * s, y0 + j * s];
    const [cx, cy] = [x + s / 2, y + s / 2];
    // espelhado: o mesmo item nos quatro cantos
    const id = (mi * 7 + mj * 3) % n;
    const d = q[id];
    const o = wait(ring, 6);
    const tip = S.tip(id);
    const a = hex(L, mi + mj);
    const b = hex(L, mi + mj + 1);
    const cell = (c) => L.push({ k: 'rect', x, y, w: s + 0.4 * L.u, h: s + 0.4 * L.u, c, solid: true, o, tip });
    if (ring >= open) {
      cell(hex(L, L.n - 1));
      const e = Math.max(0.1, d) * 0.4;
      const m = (i + j) % 2;
      if (m) { quad(L, [[cx, cy - s * e], [cx + s * e, cy], [cx, cy + s * e], [cx - s * e, cy]], 'bg', { solid: true, o, tip }); quad(L, [[cx, cy - s * e * 0.45], [cx + s * e * 0.45, cy], [cx, cy + s * e * 0.45], [cx - s * e * 0.45, cy]], a, { solid: true, o, tip }); }
      continue;
    }
    const kind = (mi + mj * 2 + (ring ? 1 : 0)) % 4;
    if (kind === 0) { cell('bg'); const N = 6 + Math.round(d * 12); for (let t = 0; t < N; t++) { const g = (t / N) * TAU + turn(L) * TAU / N; quad(L, pie(cx, cy, s * 0.48, g, g + TAU / N / 2, 4), a, { solid: true, o, tip }); } L.push({ k: 'dot', x: cx, y: cy, r: s * 0.09, c: b, solid: true, o }); }
    else if (kind === 1) { cell('bg'); const N = 2 + Math.round(d * 4); for (let u = 0; u < N; u++) for (let t = 0; t < N; t++) if ((u + t) % 2 === 0) L.push({ k: 'rect', x: x + (u / N) * s, y: y + (t / N) * s, w: s / N + 0.3 * L.u, h: s / N + 0.3 * L.u, c: a, solid: true, o, tip }); }
    else if (kind === 2) { cell(b); const N = 3 + Math.round(d * 5); for (let t = 0; t < N; t++) L.push({ k: 'rect', ...((mi + mj) % 2 ? { x: x + (t / N) * s, y, w: (s / N) * 0.5, h: s + 0.3 * L.u } : { x, y: y + (t / N) * s, w: s + 0.3 * L.u, h: (s / N) * 0.5 }), c: 'bg', solid: true, o, tip }); }
    else { cell(a); const N = 1 + Math.round(d * 3); for (let t = 0; t < N; t++) { const z = s / N; for (let g = 0; g < N; g++) quad(L, [[x + g * z, y + t * z], [x + (g + 1) * z, y + t * z], [x + g * z, y + (t + 1) * z]], 'bg', { solid: true, o, tip }); } }
    at++;
  }
}

// ---- túnel de tijolos: anel por linha, o tijolo cresce com o valor, cada anel sai um pouco do centro --------------------------------------
export function bricktunnel(L) {
  const S = sheet(L, { most: 40, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.levels), 2, 24);
  const slip = L.o.bend;
  const R = Math.sqrt(P.w * P.h) * 0.5 * L.o.weight;
  const far = [P.x + P.w * (0.5 - 0.06 * slip), P.y + P.h * (0.5 + 0.13 * slip)];
  const near = [P.x + P.w * 0.5, P.y + P.h * 0.5];
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const e = (1 - t) ** 1.9;
    const r1 = Math.max(R * 0.02, R * e);
    const r0 = Math.max(R * 0.008, R * (1 - (i + 0.86 - 0.3 * L.o.gap) / N) ** 1.9);
    const f = 1 - e;
    const [cx, cy] = [mix(near[0], far[0], f), mix(near[1], far[1], f)];
    const M = clamp(Math.round(L.o.rills * (1.1 + 0.4 * luck(i, 2))), 8, 160);
    const c1 = hex(L, i * 2 + (i >> 1));
    const c2 = hex(L, i * 2 + (i >> 1) + 1 + (i % 2));
    const go = turn(L) * TAU * (i % 2 ? 1 : -1) / 1;
    for (let j = 0; j < M; j++) {
      const v = D.at((j + 0.5) / M, (i + 0.5) / N) ?? 0;
      const a = (j / M) * TAU + go;
      const w = TAU / M;
      const m = mix(0.18, 0.82, clamp(v * 0.7 + 0.3 * luck(j, i), 0, 1));
      const tip = tell(L, D, ...D.near((j + 0.5) / M, (i + 0.5) / N));
      const cut = mix(r0, r1, m);
      const swap = j % 2 === 0;
      L.push({ k: 'arc', x: cx, y: cy, r0: cut, r1, a0: a, a1: a + w + 0.003, c: swap ? c1 : c2, solid: true, o: t * 0.7, tip });
      L.push({ k: 'arc', x: cx, y: cy, r0, r1: cut + 0.3 * L.u, a0: a, a1: a + w + 0.003, c: swap ? c2 : c1, solid: true, o: t * 0.7, tip });
      if (luck(j * 3, i) < 0.16) L.push({ k: 'arc', x: cx, y: cy, r0: mix(r0, r1, 0.3), r1: mix(r0, r1, 0.7), a0: a + w * 0.3, a1: a + w * 0.7, c: hex(L, i * 2 + 3), solid: true, o: t * 0.7, tip });
    }
  }
}

// ---- recortes: um painel por item, o recorte de tesoura abre com o valor -------------------------------------------------------------------------
export function cutouts(L) {
  const S = list(L, 24, 'none');
  if (!S) return;
  const { P, q } = S;
  const m = clamp(Math.round(L.o.pieces) || 9, 1, S.n);
  const mood = Math.round(L.o.plan);
  const seen = new Set();
  // a folha cortada em painéis: área pelo valor
  const rooms = [];
  const split = (x, y, w, h, ids) => {
    if (ids.length === 1) return rooms.push([x, y, w, h, ids[0]]);
    const all = ids.reduce((a, i) => a + 0.25 + q[i], 0);
    let half = 0, at = 0;
    while (at < ids.length - 1 && half + 0.25 + q[ids[at]] < all * (0.56 + 0.24 * (luck(ids[0], mood) - 0.5) * (mood ? 1 : 0))) half += 0.25 + q[ids[at++]];
    if (!at) (at = 1), (half = 0.25 + q[ids[0]]);
    const t = clamp(half / all, 0.2, 0.8);
    if (w > h * 0.9) split(x, y, w * t, h, ids.slice(0, at)), split(x + w * t, y, w * (1 - t), h, ids.slice(at));
    else split(x, y, w, h * t, ids.slice(0, at)), split(x, y + h * t, w, h * (1 - t), ids.slice(at));
  };
  split(P.x, P.y, P.w, P.h, Array.from({ length: m }, (_, i) => i));
  const g = L.o.gap * Math.min(P.w, P.h) * 0.06;
  const step = L.o.smooth ? 0 : Math.max(1, Math.min(P.w, P.h) / clamp(Math.round(L.o.rills) * 3, 24, 180));
  const snap = ([x, y]) => (step ? [Math.round(x / step) * step, Math.round(y / step) * step] : [x, y]);
  const steps = (p) => (step ? p.flatMap((a, i) => { const [x, y] = snap(a); const b = snap(p[(i + 1) % p.length]); return [[x, y], [b[0], y]]; }) : p);
  rooms.forEach(([x, y, w, h, i]) => {
    const B = { x: x + g / 2, y: y + g / 2, w: w - g, h: h - g };
    const [a, b, c] = inks(L, i + mood);
    const o = wait(i, m);
    const tip = S.tip(i);
    const lim = ([X, Y]) => [clamp(X, B.x, B.x + B.w), clamp(Y, B.y, B.y + B.h)];
    L.push({ k: 'rect', ...B, c: i % 4 === 3 ? 'bg' : a, solid: true, o, tip });
    const put = (p, col) => quad(L, steps(p).map(lim), col, { solid: true, o, tip });
    const [cx, cy] = [B.x + B.w / 2, B.y + B.h / 2];
    const kind = (i * 5 + mood * 3 + Math.floor(luck(i, 3) * 3)) % 11;
    const f = 0.35 + 0.65 * q[i];
    const sway = 0.03 * wave(L, luck(i, 9));
    if (kind === 0) for (const s of [-1, 1]) for (let t = 0; t < 4; t++) { const Y = B.y + ((t + 0.5) / 4) * B.h; put(Array.from({ length: 25 }, (_, j) => { const e = (j / 24) * TAU; const z = 1 + 0.5 * Math.sin(e * 3 + t); return [cx + s * B.w * (0.23 + 0.17 * f * Math.cos(e) * z), Y + B.h * 0.13 * Math.sin(e + s * 0.7) * z]; }), t % 2 ? c : b); }
    else if (kind === 1) { const N = 5 + Math.round(f * 4); put(Array.from({ length: N * 8 + 1 }, (_, j) => { const e = (j / (N * 8)) * TAU; const z = 0.3 + 0.7 * Math.abs(Math.cos((e * N) / 2)) ** 0.7; return [cx + Math.cos(e + sway) * B.w * 0.46 * f * z, cy + Math.sin(e + sway) * B.h * 0.46 * f * z]; }), b); put(oval(cx, cy, Math.min(B.w, B.h) * 0.1, Math.min(B.w, B.h) * 0.1), c); }
    else if (kind === 2) { const N = 3 + Math.round(f * 6); for (let r = 0; r < N; r++) for (let t = 0; t < N * 2; t++) if ((r + t) % 2) L.push({ k: 'rect', x: B.x + (t / (N * 2)) * B.w, y: B.y + (r / N) * B.h, w: B.w / (N * 2) + 0.3 * L.u, h: B.h / N + 0.3 * L.u, c: b, solid: true, o, tip }); }
    else if (kind === 3) { const N = 4 + Math.round(f * 9); for (let t = 0; t < N; t++) L.push({ k: 'line', flat: true, p: [[B.x + B.w * 0.1, B.y + ((t + 0.5) / N) * B.h], [B.x + B.w * (0.5 + 0.4 * luck(t, i)), B.y + ((t + 0.5) / N) * B.h]], w: (B.h / N) * 0.46, c: t % 3 ? b : c, o, tip }); put([[B.x + B.w, B.y], [B.x + B.w, B.y + B.h * f], [B.x + B.w * (1 - 0.5 * f), B.y]], c); }
    else if (kind === 4) { for (let t = 0; t < 5; t++) { const X = B.x + ((t + 0.5) / 5) * B.w; const e = f * (0.6 + 0.6 * luck(t, i)); put([[X, B.y + B.h * (1 - e)], [X + B.w * 0.1, B.y + B.h], [X - B.w * 0.1, B.y + B.h]], t % 2 ? b : c); } put(oval(cx, B.y + B.h * 0.24, B.w * 0.13, B.w * 0.13), b); }
    else if (kind === 5) { put(Array.from({ length: 49 }, (_, j) => { const u = j / 48; const e = u * TAU * 1.6; return [mix(B.x + B.w * 0.12, B.x + B.w * 0.88, u), cy + Math.sin(e + sway * 9) * B.h * 0.3 * f - B.h * 0.09]; }).concat(Array.from({ length: 49 }, (_, j) => { const u = 1 - j / 48; const e = u * TAU * 1.6; return [mix(B.x + B.w * 0.12, B.x + B.w * 0.88, u), cy + Math.sin(e + sway * 9) * B.h * 0.3 * f + B.h * 0.09]; })), b); for (let t = 0; t < 4; t++) put(oval(B.x + B.w * (0.2 + 0.2 * t), B.y + B.h * (t % 2 ? 0.16 : 0.84), B.w * 0.06, B.h * 0.06), c); }
    else if (kind === 7) { const N = 5 + Math.round(f * 8); for (let j = 0; j < N; j++) for (let e = 0; e < 3; e++) { const X = B.x + ((e + 0.5) / 3) * B.w; const z = (0.3 + 0.7 * (j / N)) * (B.w / 6); const Y = B.y + (j / N) * B.h; put(Array.from({ length: 13 }, (_, g) => [X + Math.cos((g / 12) * Math.PI) * z, Y + B.h / N - Math.sin((g / 12) * Math.PI) * (B.h / N) * 0.9]), (e + j) % 5 ? b : c); } }
    else if (kind === 8) { const N = 7 + Math.round(f * 9); const wide = ((B.w + B.h) / N) * 0.42; const up = (s) => (s < B.w ? [B.x + s, B.y] : [B.x + B.w, B.y + s - B.w]); const dn = (s) => (s < B.h ? [B.x, B.y + s] : [B.x + s - B.h, B.y + B.h]); for (let j = 0; j < N; j++) { const s = (j / N) * (B.w + B.h); const e = Math.min(B.w + B.h, s + wide); quad(L, [up(s), ...(s < B.w && e > B.w ? [[B.x + B.w, B.y]] : []), up(e), dn(e), ...(s < B.h && e > B.h ? [[B.x, B.y + B.h]] : []), dn(s)], j % 4 ? b : c, { solid: true, o, tip }); } }
    else if (kind === 9) { const N = 34; const M = Math.max(6, Math.round((N * B.h) / B.w)); for (let r = 0; r < M; r++) for (let e = 0; e < N; e++) { const g = Math.sin(e * 0.31 + i * 3 + Math.sin(r * 0.42) * 1.9) + Math.sin(r * 0.37 + e * 0.13 + i); if (g > 1.25 - 1.3 * f) L.push({ k: 'rect', x: B.x + (e / N) * B.w, y: B.y + (r / M) * B.h, w: B.w / N + 0.3 * L.u, h: B.h / M + 0.3 * L.u, c: g > 1.9 - 1.3 * f ? b : c, solid: true, o, tip }); } }
    else if (kind === 10) { const N = 6 + Math.round(f * 12); for (let j = 0; j < N; j++) { const r = Math.min(B.w, B.h) * (0.05 + 0.07 * luck(j, i)); put(oval(B.x + B.w * (0.12 + 0.76 * luck(j, i + 4)), B.y + B.h * (0.3 + 0.6 * luck(j, i + 8) ** 0.6), r, r), j % 6 ? b : c); } }
    else for (let s = 0; s < 3; s++) put(Array.from({ length: 31 }, (_, j) => { const e = (j / 30) * TAU; const z = (1 - s * 0.3) * f; return [cx + Math.cos(e) * B.w * 0.46 * z * (1 + 0.24 * Math.sin(e * 2 + i)), cy + Math.sin(e) * B.h * 0.46 * z * (1 + 0.2 * Math.cos(e * 3 + i))]; }), [b, c, a][s]);
  });
  const big = Math.round(L.o.levels);
  for (let b = 0; b < big; b++) {
    const c = hex(L, b * 2 + mood);
    const wide = Math.min(P.w, P.h) * (0.1 - 0.016 * b) * (0.8 + 0.4 * q[b % m]);
    const y = P.y + P.h * mix(0.36, 0.72, big > 1 ? b / (big - 1) : 0.4);
    const N = 200;
    const line = Array.from({ length: N }, (_, j) => { const u = j / (N - 1); const e = u * TAU * (3.5 + b) + mood + b * 2; return [P.x + P.w * (0.14 + 0.72 * u) + Math.sin(e * 1.02 + 0.6) * P.w * 0.07, y + Math.cos(e) * P.h * 0.2 * (0.5 + 0.5 * q[Math.floor(u * (m - 1))]) - (u - 0.5) * P.h * 0.12]; });
    if (step) for (const [x0, y0] of line) { const r = wide / 2; for (let X = -r; X < r; X += step) for (let Y = -r; Y < r; Y += step) if (Math.hypot(X, Y) < r && (Math.round((x0 + X) / step) + Math.round((y0 + Y) / step)) % 2 === (b % 2 ? 0 : (Math.round((x0 + X) / step) + Math.round((y0 + Y) / step)) % 2)) { const g = snap([x0 + X, y0 + Y]); const id = g.join(); if (seen.has(id + b)) continue; seen.add(id + b); L.push({ k: 'rect', x: g[0], y: g[1], w: step + 0.3 * L.u, h: step + 0.3 * L.u, c, solid: true, o: 0.6 }); } }
    else L.push({ k: 'line', round: true, p: line, w: wide, c, o: 0.6, from: 'l' });
  }
}

// ---- grade que vira fio: pontos acesos à esquerda, feixes que afinam até a linha do total --------------------------------------------------------------
export function gridfunnel(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.pieces) || 22, 6, 60);
  const s = (P.w * 0.46) / C;
  const R = Math.max(6, Math.floor((P.h * 0.86) / s));
  const O = clamp(Math.round(L.o.levels), 1, 12);
  const y0 = P.y + (P.h - R * s) / 2;
  const w = 1.4 * L.u * L.o.weight;
  const outY = (i) => P.y + P.h * mix(0.3, 0.74, O > 1 ? i / (O - 1) : 0.5);
  const sum = Array.from({ length: O }, () => [0, 0]);
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const [u, y] = [(i + 0.5) / C, (j + 0.5) / R];
    const v = D.at(u, y) ?? 0;
    const keep = luck(i, j) < 0.3 + 0.6 * v;
    const b = Math.min(O - 1, Math.floor(y * O));
    sum[b][0] += v; sum[b][1]++;
    if (!keep) continue;
    const c = hex(L, b + (luck(i, j + 9) < 0.25 ? 1 : 0));
    const q = clamp(0.2 + 0.9 * v * (0.6 + 0.6 * luck(i, j + 3)) + 0.12 * wave(L, luck(j, i)), 0.1, 1);
    if (L.o.glow > 0 && q > 0.7) L.push({ k: 'soft', x: P.x + (i + 0.5) * s, y: y0 + (j + 0.5) * s, r: s * 1.3, c, see: 0.45 * L.o.glow });
    const wide = luck(i, j + 5) < 0.3 ? 1.5 : 0.62;
    L.push({ k: 'rect', x: P.x + (i + 0.5 - wide / 2) * s, y: y0 + (j + 0.22) * s, w: wide * s, h: s * 0.56, c, solid: true, see: q, from: 'c', o: u * 0.4, tip: tell(L, D, ...D.near(u, y)) });
  }
  const F = clamp(Math.round(L.o.rills) * 2, 8, 160);
  for (let i = 0; i < F; i++) {
    const y = (i + 0.5) / F;
    const b = Math.min(O - 1, Math.floor(y * O));
    const a = [P.x + P.w * 0.47, y0 + y * R * s];
    const z = [P.x + P.w * 0.74, outY(b) + (y * O - b - 0.5) * s * 0.7];
    const p = Array.from({ length: 21 }, (_, t) => { const e = t / 20; const g = e * e * (3 - 2 * e); return [mix(a[0], z[0], e), mix(a[1], z[1], g)]; });
    L.push({ k: 'line', p, w, c: hex(L, b), see: 0.35 + 0.65 * luck(i, 3), from: 'l', o: 0.4 });
  }
  for (let b = 0; b < O; b++) {
    const d = sum[b][1] ? sum[b][0] / sum[b][1] : 0;
    const M = 26;
    for (let i = 0; i < M; i++) { const on = i / M < 0.25 + 0.75 * d; const q = on ? 1 - 0.75 * (i / M) : 0.14; const x = P.x + P.w * (0.745 + (0.25 * i) / M); L.push({ k: 'rect', x, y: outY(b) - s * 0.3, w: ((P.w * 0.25) / M) * 0.66, h: s * 0.6, c: hex(L, b), solid: true, see: q, from: 'c', o: 0.6 + 0.4 * (i / M) }); }
    if (L.o.glow > 0) L.push({ k: 'soft', x: P.x + P.w * 0.76, y: outY(b), r: s * 3, c: hex(L, b), see: 0.4 * L.o.glow });
  }
}
