// Painéis e cenas: chicote de cabos, grade de redes, cabine, estrelas,
// ciranda de pixel e hastes sobre a malha. Tudo sai da tabela.
import { shade, wait } from './layouts.js';
import { tell } from './art.js';
import { TAU, clamp, mix, luck, wave, turn, sheet, list, quad } from './signal.js';

const hex = (L, i) => L.colors?.[((Math.round(i) % L.colors.length) + L.colors.length) % L.colors.length] ?? Math.abs(Math.round(i)) % L.n;

// ---- chicote de cabos: cada fio sai da linha e volta na coluna; a barriga é o valor -----------------------------------------
export function cableloops(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const N = clamp(Math.round(L.o.rills), 6, 160);
  const w = 2.6 * L.u * L.o.weight;
  const x0 = P.x + P.w * 0.24;
  // a placa de onde os fios saem
  const G = 16;
  for (let j = 0; j < G * 2; j++) for (let i = 0; i < 9; i++) {
    const v = D.at((i + 0.5) / 9, (j + 0.5) / G / 2) ?? 0;
    const [cw, ch] = [(x0 - P.x) / 9, P.h / G / 2];
    const big = luck(i, j) < 0.2;
    L.push({ k: 'rect', x: P.x + i * cw, y: P.y + j * ch, w: cw * (big ? 1.7 : 0.7), h: ch * (big ? 0.72 : 0.36), c: hex(L, Math.floor(luck(j, i) * L.n)), solid: true, see: clamp(0.12 + 0.9 * v, 0.1, 1), from: 'c', o: 0.2 * luck(i, j), tip: tell(L, D, ...D.near((i + 0.5) / 9, (j + 0.5) / G / 2)) });
  }
  for (let i = 0; i < 5; i++) { const y = P.y + ((i + 0.5) / 5) * P.h; const r = P.h * 0.1; L.push({ k: 'arc', x: x0, y, r0: r * 0.86, r1: r * 0.9, a0: -TAU / 4, a1: TAU / 4, c: 'fg', solid: true, see: 0.35 }); }
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const v = D.at(luck(i, 5), u, true) ?? 0;
    const g = Math.floor(luck(i, 2) * L.n);
    const a = [x0, P.y + P.h * (0.06 + 0.5 * luck(i, 1))];
    const b = [x0, P.y + P.h * (0.5 + 0.46 * luck(i, 8))];
    const far = P.w * (0.1 + 0.62 * v) * L.o.bend * (1 + 0.03 * wave(L, luck(i, 4)));
    const p = Array.from({ length: 41 }, (_, t) => { const e = t / 40; const k = 3 * e * (1 - e); return [(1 - e) ** 3 * a[0] + k * (1 - e) * (a[0] + far * 1.35) + k * e * (b[0] + far * 1.35) + e ** 3 * b[0], (1 - e) ** 3 * a[1] + k * (1 - e) * (a[1] - P.h * 0.05) + k * e * (b[1] + P.h * 0.05) + e ** 3 * b[1]]; });
    const tip = tell(L, D, ...D.near(luck(i, 5), u));
    if (L.o.glow > 0) L.push({ k: 'line', p, w: w * 5, c: hex(L, g), see: 0.09 * L.o.glow, from: 'l', o: u * 0.5 });
    L.push({ k: 'line', p, w: w * (0.5 + luck(i, 6)), c: hex(L, g), solid: true, see: 0.92, from: 'l', o: u * 0.5, tip });
    for (const [x, y] of [a, b]) L.push({ k: 'dot', x, y, r: w * 1.2, c: hex(L, g), solid: true, from: 'c', o: u * 0.5 });
  }
}

// ---- grade de redes: um mapa de ligações por item; mais valor, mais nós e mais linhas ----------------------------------------------
export function netgrid(L) {
  const S = list(L, 60, 'none');
  if (!S) return;
  const { P, k, q, names, v, n } = S;
  const C = clamp(Math.round(L.o.levels), 1, 8);
  const m = Math.min(n, clamp(Math.round(L.o.pieces) || n, 1, 60));
  const R = Math.ceil(m / C);
  const [w, h] = [P.w / C, P.h / R];
  const g = Math.min(w, h) * L.o.gap * 0.3;
  const t = L.o.axis ? Math.min(k.T * 0.8, h * 0.12) : 0;
  for (let i = 0; i < m; i++) {
    const B = { x: P.x + (i % C) * w + g / 2, y: P.y + Math.floor(i / C) * h + g / 2, w: w - g, h: h - g - t * 1.8 };
    const o = wait(i, m);
    const tip = S.tip(i);
    const full = luck(i, 7) < 0.14;
    const a = hex(L, i);
    const b = hex(L, i + 1);
    L.push({ k: 'rect', ...B, c: full ? a : 'fg', solid: true, see: full ? 1 : 0.1, o, tip });
    const ink = full ? 'bg' : a;
    const N = Math.round(mix(8, L.o.rills, q[i]));
    const kind = Math.floor(luck(i, 3) * 4);
    const [cx, cy] = [B.x + B.w / 2, B.y + B.h / 2];
    const pts = Array.from({ length: N }, (_, j) => {
      if (kind === 0) { const e = j * 2.39996; const r = Math.sqrt((j + 0.5) / N); return [cx + Math.cos(e) * B.w * 0.46 * r, cy + Math.sin(e) * B.h * 0.46 * r]; }
      if (kind === 1) return [B.x + B.w * (0.04 + 0.92 * luck(j, i)), B.y + B.h * (0.05 + 0.9 * luck(j, i + 9))];
      if (kind === 2) { const e = luck(j, i) * TAU; const r = luck(j, i + 9) ** 1.8; return [cx + Math.cos(e) * B.w * 0.48 * r, cy + Math.sin(e) * B.h * 0.48 * r]; }
      const s = Math.max(2, Math.round(Math.sqrt((N * B.w) / B.h))); return [B.x + B.w * clamp((((j % s) + 0.5 + 0.5 * (luck(j, i) - 0.5)) / s), 0.03, 0.97), B.y + B.h * clamp((Math.floor(j / s) + 0.5 + 0.5 * (luck(j, i + 9) - 0.5)) / Math.ceil(N / s), 0.04, 0.96)];
    });
    const z = 1.1 * L.u * L.o.weight;
    pts.forEach((p, j) => {
      const near = pts.map((s, e) => [Math.hypot(s[0] - p[0], s[1] - p[1]), e]).filter(([, e]) => e > j).sort((s, e) => s[0] - e[0]).slice(0, kind === 2 ? 2 : 3);
      for (const [, e] of near) L.push({ k: 'line', p: [p, pts[e]], w: z, c: e % 5 ? ink : full ? 'bg' : b, see: 0.35 + 0.5 * luck(j, e), o });
      if (kind === 2 && j % 3 === 0) L.push({ k: 'line', p: [p, [cx, cy]], w: z * 0.7, c: ink, see: 0.35, o });
    });
    pts.forEach((p, j) => { const big = luck(j, i + 2) < 0.12 ? 3 : 1.3; L.push({ k: 'dot', x: p[0], y: p[1], r: z * big * (1 + 0.3 * wave(L, luck(j, i))), c: j % 7 ? ink : full ? 'bg' : b, solid: true, from: 'c', o, tip }); });
    if (t) { k.text(B.x, B.y + B.h + t * 1.25, k.fit(names[i], B.w * 0.66, t, 500), { s: t, w: 500 }); k.text(B.x + B.w, B.y + B.h + t * 1.25, L.fmt(v[i]), { s: t, w: 500, al: 'r', c: a }); }
  }
}

// ---- cabine: a mesa de instrumentos inteira, cada mostrador lê uma célula --------------------------------------------------------------
export function cockpit(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const w = 1.5 * L.u * L.o.weight;
  const C = clamp(Math.round(L.o.pieces) || 9, 3, 18);
  const s = P.w / C;
  const R = Math.max(3, Math.floor(P.h / s));
  const y0 = P.y + (P.h - R * s) / 2;
  const used = new Set();
  const go = turn(L) * TAU;
  let id = 0;
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    if (used.has(i + ',' + j)) continue;
    // o recorte do painel: largo no meio, estreito em cima e embaixo
    const mid = Math.abs((i + 0.5) / C - 0.5) * 2;
    const y = (j + 0.5) / R;
    if (mid > mix(1, 0.32 + 0.75 * Math.sin(Math.PI * clamp(y * 1.05, 0, 1)), L.o.hole)) continue;
    let z = 1;
    const roll = luck(i, j + 3);
    if (roll < 0.34 && i + 1 < C && j + 1 < R && !used.has(i + 1 + ',' + j) && (mid < 0.9 || L.o.hole < 0.2)) z = 2;
    for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) used.add(i + a + ',' + (j + b));
    const v = D.at((i + z / 2) / C, clamp((j + z / 2) / R, 0, 1)) ?? 0;
    const tip = tell(L, D, ...D.near((i + z / 2) / C, clamp((j + z / 2) / R, 0, 1)));
    const c = hex(L, Math.floor(luck(j, i) * L.n));
    const e = hex(L, Math.floor(luck(j, i + 4) * L.n));
    const o = wait(id++, 40);
    const B = { x: P.x + i * s + s * 0.07, y: y0 + j * s + s * 0.07, w: z * s - s * 0.14, h: z * s - s * 0.14 };
    const [cx, cy, r] = [B.x + B.w / 2, B.y + B.h / 2, B.w / 2];
    const ln = (p, col = c, k = 1, see) => L.push({ k: 'line', p, w: w * k, c: col, see, o, tip });
    const box = (q = B, col = c, k = 1) => ln([[q.x, q.y], [q.x + q.w, q.y], [q.x + q.w, q.y + q.h], [q.x, q.y + q.h], [q.x, q.y]], col, k);
    const ring = (rr, col = c, k = 1, a0 = 0, a1 = TAU) => L.push({ k: 'arc', x: cx, y: cy, r0: rr - (w * k) / 2, r1: rr + (w * k) / 2, a0, a1, c: col, solid: true, o, tip });
    const kind = z === 2 ? Math.floor(luck(i, j) * 4) : 4 + Math.floor(luck(i, j) * 6);
    const a = -TAU * 0.375 + v * TAU * 0.75 + 0.06 * Math.sin(go + i);
    if (kind === 0) { L.push({ k: 'rect', ...B, c, solid: true, from: 'c', o, tip }); for (let t = 1; t < 4; t++) L.push({ k: 'arc', x: cx, y: cy, r0: (r * 0.86 * t) / 3 - w / 2, r1: (r * 0.86 * t) / 3 + w / 2, a0: 0, a1: TAU, c: 'bg', solid: true, o }); ln([[cx, cy], [cx + Math.cos(go + v * TAU) * r * 0.86, cy + Math.sin(go + v * TAU) * r * 0.86]], 'bg', 2); L.push({ k: 'dot', x: cx + Math.cos(v * 9) * r * 0.5, y: cy + Math.sin(v * 9) * r * 0.5, r: r * 0.06, c: 'bg', solid: true, o }); }
    else if (kind === 1) { box(); for (let t = 1; t < 8; t++) { ln([[B.x + (t / 8) * B.w, B.y], [B.x + (t / 8) * B.w, B.y + B.h]], c, 0.6, 0.6); ln([[B.x, B.y + (t / 8) * B.h], [B.x + B.w, B.y + (t / 8) * B.h]], c, 0.6, 0.6); } ln(Array.from({ length: 13 }, (_, t) => [B.x + (t / 12) * B.w, B.y + B.h * (0.92 - 0.84 * (D.at(t / 12, y) ?? 0))]), e, 2.4); }
    else if (kind === 2) { ring(r * 0.94); for (let t = -4; t <= 4; t++) { const k = Math.cos((t / 5) * (Math.PI / 2)); ln(Array.from({ length: 25 }, (_, u) => [cx + Math.sin((t / 4.5) * (Math.PI / 2)) * r * 0.94 * Math.cos((u / 24 - 0.5) * Math.PI), cy + Math.sin((u / 24 - 0.5) * Math.PI) * r * 0.94]), c, 0.7); ln([[cx - k * r * 0.94, cy + Math.sin((t / 5) * (Math.PI / 2)) * r * 0.94], [cx + k * r * 0.94, cy + Math.sin((t / 5) * (Math.PI / 2)) * r * 0.94]], c, 0.7); } L.push({ k: 'dot', x: cx + (v - 0.5) * r, y: cy - (v - 0.5) * r * 0.7, r: r * 0.1, c: e, solid: true, from: 'c', o, tip }); }
    else if (kind === 3) { const tilt = (v - 0.5) * 1.1; const f = [Math.cos(tilt), Math.sin(tilt)]; const p = Array.from({ length: 31 }, (_, t) => { const u = tilt + (t / 30) * Math.PI; return [cx + Math.cos(u) * r * 0.9, cy + Math.sin(u) * r * 0.9]; }); quad(L, p, c, { solid: true, o, tip }); ring(r * 0.94, c); for (let t = 1; t < 4; t++) ln([[cx - f[0] * r * 0.2 + f[1] * r * 0.2 * t, cy - f[1] * r * 0.2 - f[0] * r * 0.2 * t], [cx + f[0] * r * 0.2 + f[1] * r * 0.2 * t, cy + f[1] * r * 0.2 - f[0] * r * 0.2 * t]], e, 1); }
    else if (kind === 4 || kind === 5) { ring(r * 0.9); for (let t = 0; t <= 10; t++) { const u = -TAU * 0.375 + (t / 10) * TAU * 0.75 - TAU / 4 + TAU / 4; ln([[cx + Math.sin(u) * r * 0.7, cy - Math.cos(u) * r * 0.7], [cx + Math.sin(u) * r * 0.86, cy - Math.cos(u) * r * 0.86]], c, 0.8); } ln([[cx, cy], [cx + Math.sin(a) * r * 0.74, cy - Math.cos(a) * r * 0.74]], e, 2); L.push({ k: 'dot', x: cx, y: cy, r: r * 0.09, c: e, solid: true, o }); }
    else if (kind === 6) { const N = 4; for (let t = 0; t < N; t++) { const d = D.at((i + t / N) / C, y) ?? 0; const q = { x: B.x + (t / N) * B.w, w: (B.w / N) * 0.62 }; L.push({ k: 'rect', x: q.x, y: B.y, w: q.w, h: B.h, c: 'soft', solid: true, o }); L.push({ k: 'rect', x: q.x, y: B.y + B.h * (1 - d), w: q.w, h: B.h * d, c: d > 0.8 ? e : c, solid: true, from: 'b', o, tip }); } }
    else if (kind === 7) { for (let q = 0; q < 3; q++) for (let t = 0; t < 3; t++) { const on = (q * 3 + t) / 9 < v; const [X, Y] = [B.x + ((t + 0.5) / 3) * B.w, B.y + ((q + 0.5) / 3) * B.h]; if (on) L.push({ k: 'dot', x: X, y: Y, r: r * 0.2, c, solid: true, from: 'c', o, tip }); else L.push({ k: 'arc', x: X, y: Y, r0: r * 0.2 - w, r1: r * 0.2, a0: 0, a1: TAU, c, solid: true, o, tip }); } }
    else if (kind === 8) { for (let q = 0; q < 5; q++) { const d = D.at((i + 0.5) / C, clamp((j + q / 5) / R, 0, 1)) ?? 0; L.push({ k: 'rect', x: B.x, y: B.y + (q / 5) * B.h, w: Math.max(w, B.w * d), h: (B.h / 5) * 0.56, c: q === 2 ? e : c, solid: true, from: 'l', o, tip }); } }
    else { box(); const N = Math.max(1, Math.round(v * 7)); for (let t = 0; t < N; t++) quad(L, [[B.x + ((t + 0.1) / 7) * B.w, B.y + B.h * 0.8], [B.x + ((t + 0.5) / 7) * B.w, B.y + B.h * 0.2], [B.x + ((t + 0.9) / 7) * B.w, B.y + B.h * 0.2], [B.x + ((t + 0.5) / 7) * B.w, B.y + B.h * 0.8]], t > 4 ? e : c, { solid: true, o, tip }); }
  }
}

// ---- estrelas: uma por item; o tamanho e as pontas vêm do valor ------------------------------------------------------------------------------
export function starbursts(L) {
  const S = list(L, 80, 'none');
  if (!S) return;
  const { P, q, n } = S;
  const m = Math.min(n, 80);
  const N = Math.max(m, clamp(Math.round(L.o.pieces) || 28, 4, 80));
  const rings = clamp(Math.round(L.o.levels), 1, 9);
  const R = Math.min(P.w, P.h);
  const at = Array.from({ length: N }, (_, j) => { const i = j % m; const e = j * 2.39996 + 0.4; const r = Math.sqrt((j + 0.4) / N) * 0.46; return { i, j, r: R * (0.06 + 0.12 * q[i] ** 0.8) * L.o.weight * (j < m ? 1 : 0.6), x: P.x + P.w * (0.5 + r * Math.cos(e) * 0.92), y: P.y + P.h * (0.5 + r * Math.sin(e) * 0.92) }; }).sort((a, b) => b.r - a.r);
  at.forEach((s) => {
    const { i, j } = s;
    const o = wait(j, N);
    const arms = 5 + Math.round(q[i] * 9) + Math.floor(luck(j, 1) * 3);
    const deep = 0.3 + 0.36 * luck(j, 4);
    const spin = turn(L) * TAU * (j % 2 ? 1 : -1) * (1 / arms) + luck(j, 2) * TAU;
    if (L.o.glow > 0) L.push({ k: 'soft', x: s.x, y: s.y, r: s.r * 1.7, c: hex(L, j), see: 0.55 * L.o.glow, o });
    for (let t = 0; t < rings; t++) {
      const z = s.r * (1 - t / (rings + 0.4)) * (1 + 0.05 * wave(L, luck(j, t)));
      const round = t >= rings - 1;
      const p = round ? null : Array.from({ length: arms * 2 }, (_, a) => { const e = (a / arms / 2) * TAU + spin; const g = a % 2 ? z * mix(1 - deep, 1, (t / rings) * 0.8) : z; return [s.x + Math.cos(e) * g, s.y + Math.sin(e) * g]; });
      const c = hex(L, j + t * (1 + (j % 2)));
      if (round) L.push({ k: 'dot', x: s.x, y: s.y, r: z, c: j % 3 ? 'bg' : c, solid: true, from: 'c', o, tip: S.tip(i) });
      else quad(L, p, c, { solid: true, o, from: 'c', tip: S.tip(i) });
    }
    if (L.o.hole > 0 && luck(j, 8) < L.o.hole) { const g = s.r * 1.6; for (const [a, b] of [[1, 0], [0, 1]]) quad(L, [[s.x - a * g, s.y - b * g], [s.x + b * s.r * 0.06, s.y - a * s.r * 0.06], [s.x + a * g, s.y + b * g], [s.x - b * s.r * 0.06, s.y + a * s.r * 0.06]], 'fg', { solid: true, o }); }
  });
}

// ---- ciranda: uma figura de pixel por item, de mãos dadas; o braço sobe com o valor ---------------------------------------------------------------
export function pixelring(L) {
  const S = list(L, 24, 'none');
  if (!S) return;
  const { P, q, n, k, names } = S;
  const rows = clamp(Math.round(L.o.levels), 1, 5);
  const per = Math.max(1, Math.ceil(n / rows));
  const px = Math.min(P.w / (per * 17 + 4), P.h / (rows * 34));
  // blocos de xadrez e listra em volta
  const z = px * 2;
  const M = Math.round(L.o.pieces);
  for (let b = 0; b < M; b++) {
    const [w, h] = [4 + Math.floor(luck(b, 1) * 6), 3 + Math.floor(luck(b, 2) * 6)];
    const x = P.x + (b % 2 ? P.w - w * z : 0) + (b % 2 ? -1 : 1) * Math.floor(luck(b, 3) * 4) * z;
    const y = P.y + (Math.floor(b / 2) + 0.2) * (P.h / Math.max(1, Math.ceil(M / 2)));
    const c = hex(L, b + 1);
    if (b % 3 === 1) L.push({ k: 'rect', x, y, w: w * z, h: h * z, c: hex(L, b + 2), solid: true });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (b % 3 === 2 ? j % 2 === 0 : (i + j) % 2 === 0) L.push({ k: 'rect', x: x + i * z, y: y + j * z, w: z, h: z, c, solid: true });
  }
  const beat = L.t == null ? 0 : Math.sin(turn(L) * TAU * 2);
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / per);
    const many = Math.min(per, n - r * per);
    const x0 = P.x + P.w / 2 + ((i % per) - many / 2) * 17 * px;
    const y0 = P.y + P.h / 2 + (r - rows / 2) * 34 * px + 4 * px;
    const hop = Math.round((i % 2 ? beat : -beat) * 1.4 + (i % 2 ? 1 : 0));
    const c = L.o.plan ? hex(L, i) : hex(L, 0);
    const put = (x, y, w, h, col = c) => L.push({ k: 'rect', x: x0 + x * px, y: y0 + (y + hop) * px, w: w * px + 0.4 * L.u, h: h * px + 0.4 * L.u, c: col, solid: true, o: wait(i, n), tip: S.tip(i) });
    const kick = Math.round(q[i] * 3);
    // cabeça, tronco, quadril
    put(7, 0, 4, 1); put(6, 1, 6, 3); put(7, 4, 4, 1); put(8, 5, 2, 1); put(6, 6, 6, 5); put(7, 11, 4, 3); put(6, 13, 6, 2);
    // pernas: a passada abre com o valor
    for (let t = 0; t < 10; t++) { put(6 - Math.round((t / 9) * kick), 15 + t, 2, 1); put(10 + Math.round((t / 9) * (3 - kick * 0.4)), 15 + t, 2, 1); }
    put(5 - kick, 25, 3, 1); put(12, 25, 3, 1);
    // braços: até a divisa com a próxima, na altura do meio
    const up = (d) => Math.round(9 - d * 9);
    const mid = (a, b) => up((q[a] + q[b]) / 2) + (i % 2 ? -1 : 1) * 0;
    const left = i % per ? mid(i, i - 1) : up(q[i]);
    const right = i % per < many - 1 ? mid(i, i + 1) : up(q[i]);
    for (let t = 0; t <= 6; t++) { put(6 - t - 1, Math.round(mix(7, left - hop, t / 6)), 1, 2); put(12 + t - 1, Math.round(mix(7, right - hop, t / 6)), 1, 2); }
    if (L.o.axis) k.text(x0 + 9 * px, y0 + 29.4 * px, k.fit(names[i], 15 * px, px * 2.4, 600), { s: px * 2.4, w: 600, al: 'c' });
  }
}

// ---- hastes: a malha no chão, um caule por célula, a flor no topo é o valor ---------------------------------------------------------------------------
export function stems(L) {
  const S = sheet(L, { most: 14, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const [C, R] = [clamp(Math.round(L.o.levels), 3, 16), clamp(Math.round(L.o.levels), 3, 16)];
  const w = 1.4 * L.u * L.o.weight;
  const spin = (L.o.bend + (L.t == null ? 0 : 0.12 * Math.sin(turn(L) * TAU))) * 0.8;
  const [cs, sn] = [Math.cos(spin), Math.sin(spin)];
  const s = Math.min(P.w * 0.5, P.h * 0.5);
  const at = (u, v, z) => { const [x, y] = [u - 0.5, v - 0.5]; const [a, b] = [x * cs - y * sn, x * sn + y * cs]; return [P.x + P.w / 2 + a * s * 1.5, P.y + P.h * 0.76 + b * s * 0.62 - z * P.h * 0.56]; };
  const G = C * 2;
  for (let i = 0; i <= G; i++) { L.push({ k: 'line', p: [at(i / G, 0, 0), at(i / G, 1, 0)], w: w * 0.7, c: 'fg', see: 0.45 }); L.push({ k: 'line', p: [at(0, i / G, 0), at(1, i / G, 0)], w: w * 0.7, c: 'fg', see: 0.45 }); }
  // a torre de malha no meio
  for (let z = 1; z <= 5; z++) { const e = z * 0.075; const h = z * 0.1; const p = [[e, e], [1 - e, e], [1 - e, 1 - e], [e, 1 - e], [e, e]].map(([u, v]) => at(u, v, h)); if (L.o.plan) { L.push({ k: 'line', p, w: w * 0.7, c: 'fg', see: 0.35 }); for (let i = 1; i < 6; i++) L.push({ k: 'line', p: [at(mix(e, 1 - e, i / 6), e, h), at(mix(e, 1 - e, i / 6), 1 - e, h)], w: w * 0.5, c: 'fg', see: 0.2 }); } }
  const all = [];
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const [u, v] = [(i + 0.2 + 0.6 * luck(i, j)) / C, (j + 0.2 + 0.6 * luck(j, i)) / R]; const [r, c] = D.near((i + 0.5) / C, (j + 0.5) / R); all.push({ u, v, i, j, d: D.at((i + 0.5) / C, (j + 0.5) / R) ?? 0, tip: tell(L, D, r, c), y: at(u, v, 0)[1] }); }
  all.sort((a, b) => a.y - b.y);
  all.forEach((f, e) => {
    const z = 0.04 + 0.9 * f.d ** 1.4;
    const lean = (luck(f.i, f.j + 5) - 0.5) * 0.24 + 0.02 * wave(L, luck(f.j, f.i));
    const p = Array.from({ length: 13 }, (_, t) => { const g = t / 12; const a = at(f.u, f.v, z * g); return [a[0] + lean * g * g * s, a[1]]; });
    const c = hex(L, Math.floor(f.d * 0.999 * L.n));
    const o = wait(e, all.length);
    L.push({ k: 'line', p, w: w * 1.2, c, see: 0.8, from: 'b', o, tip: f.tip });
    const [x, y] = p.at(-1);
    const r = s * (0.018 + 0.05 * f.d) * L.o.weight;
    if (L.o.glow > 0) L.push({ k: 'soft', x, y, r: r * 3.4, c, see: 0.4 * L.o.glow, o });
    const N = 7 + Math.round(f.d * 16);
    for (let t = 0; t < N; t++) { const a = t * 2.39996; const g = r * (0.35 + Math.sqrt(t / N) * 1.25); const q = [x + Math.cos(a) * g, y - Math.abs(Math.sin(a)) * g * 0.9 - r * 0.2]; L.push({ k: 'line', p: [[x, y], q], w: w * 0.8, c, see: 0.75, o }); L.push({ k: 'dot', x: q[0], y: q[1], r: r * 0.17, c: t % 4 ? c : hex(L, t), solid: true, from: 'c', o, tip: f.tip }); }
  });
}

// ---- feixes: cada item sobe em luz do horizonte; os rastros correm por baixo ------------------------------------------------------------------------------
export function lightbeams(L) {
  const S = list(L, 120, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const w = 1.3 * L.u * L.o.weight;
  const N = Math.max(n, clamp(Math.round(L.o.pieces), 6, 160));
  const ground = (u, d = 0) => P.y + P.h * (0.66 + 0.05 * Math.sin(u * 5 + 1) + d * (0.04 + 0.2 * (1 - u)) * L.o.bend);
  for (let j = 0; j < N; j++) {
    const i = Math.min(n - 1, Math.floor((j * n) / N)); // cada item tem o seu trecho
    const first = Math.floor(((i + 0.5) * N) / n) === j; // e o nome vai no feixe do meio dele
    const near = luck(j, 1);
    const u = (j + 0.5 + (luck(j, 2) - 0.5) * 0.9) / N;
    const x = P.x + P.w * u;
    const y = ground(u, (near - 0.4) * 0.4);
    const h = P.h * (0.1 + 0.5 * q[i]) * (0.75 + 0.5 * near) * (1 + 0.05 * wave(L, near));
    const c = hex(L, near < 0.8 ? 0 : 1);
    // um feixe é uma peça só, do forte ao nada: fatia sobre fatia deixava risco na emenda
    L.push({ k: 'line', flat: true, p: [[x, y], [x, y - h]], w: w * (5.2 + near * 2), c, c2: c, see: 0.95, see1: 0, o: u * 0.5, tip: S.tip(i) });
    L.push({ k: 'soft', x, y, r: w * (6 + 7 * q[i]), c: hex(L, L.n - 1), see: 0.8 * L.o.glow });
    L.push({ k: 'dot', x, y, r: w * 1.5, c: 'fg', solid: true, from: 'c', o: u * 0.5, tip: S.tip(i) });
    if (L.o.axis && first && n <= 40) { const T = Math.min(k.T * 0.8, (P.w / n) * 0.7); k.text(x + w * 2, y - h - T * 0.6, k.fit(names[i], (P.w / n) * 0.9, T, 500), { s: T, w: 500, c: hex(L, L.n - 1) }); k.text(x + w * 2, y - h + T * 0.5, L.fmt(v[i]), { s: T, w: 500, c: hex(L, L.n - 1) }); }
  }
  // rastros: linhas longas de exposição, mais juntas no horizonte
  const F = clamp(Math.round(L.o.rills), 2, 90);
  for (let f = 0; f < F; f++) {
    const d = (f / F) ** 1.5 * 1.3;
    const a = luck(f, 5) * 0.4 - 0.1;
    const b = 0.6 + 0.5 * luck(f, 6);
    const p = Array.from({ length: 41 }, (_, t) => { const u = clamp(mix(a, b, t / 40), 0, 1); return [P.x + P.w * u, Math.min(P.y + P.h, ground(u, d) + P.h * 0.012 * Math.sin(u * (6 + 5 * luck(f, 7)) + f + turn(L) * TAU))]; });
    const c = hex(L, 1 + Math.floor(luck(f, 8) * (L.n - 1)));
    if (L.o.glow > 0) L.push({ k: 'line', p, w: w * 5, c, see: 0.12 * L.o.glow, from: 'l', o: 0.3 });
    L.push({ k: 'line', p, w: w * (0.5 + luck(f, 9)), c, see: 0.35 + 0.6 * luck(f, 10), from: 'l', o: 0.3 });
    for (let t = 0; t < 5; t++) if (luck(f, t + 20) < 0.5) { const m = p[Math.floor(luck(t, f) * 40)]; L.push({ k: 'dot', x: m[0], y: m[1], r: w * (0.8 + luck(f, t)), c: 'fg', solid: true, from: 'c', o: 0.5 }); }
  }
}

// ---- cubo varrido: a tabela vira paredes de traços dentro de uma caixa; cor quente é valor alto --------------------------------------------------------------
export function scanbox(L) {
  const S = sheet(L, { most: 60, left: false, foot: false });
  if (!S) return;
  const { D, P } = S;
  const w = 1.25 * L.u * L.o.weight;
  const spin = 0.62 + L.o.bend * 0.6 + (L.t == null ? 0 : 0.1 * Math.sin(turn(L) * TAU));
  const [c0, s0] = [Math.cos(spin), Math.sin(spin)];
  const z = Math.min(P.w * 0.66, P.h * 0.66);
  const at = (x, y, h) => { const [a, b] = [x - 0.5, y - 0.5]; const [X, Y] = [a * c0 - b * s0, a * s0 + b * c0]; const far = 1 / (1.55 - Y * 0.42); return [P.x + P.w / 2 + X * z * 1.62 * far, P.y + P.h * 0.5 + (0.5 - h) * z * 1.62 * far + Y * z * 0.3 * far]; };
  const edge = (a, b, see = 1) => L.push({ k: 'line', p: [at(...a), at(...b)], w: w * 1.3, c: 'fg', see });
  const N = clamp(Math.round(L.o.pieces), 200, 9000);
  const cast = (x, y, h, d, len, tip) => { const a = at(x, y, h); const b = at(clamp(x + len, 0, 1), y, h); L.push({ k: 'line', flat: true, p: [a, b], w: w * (0.8 + d), c: hex(L, Math.min(L.n - 1, Math.floor(d * L.n))), see: 0.6 + 0.4 * d, o: x * 0.6, tip }); };
  for (const [a, b] of [[[0, 0, 0], [1, 0, 0]], [[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [0, 0, 1]]]) edge(a, b, 0.35);
  for (let i = 0; i < N; i++) {
    const [u, v] = [luck(i, 1), luck(i, 2)];
    const d = D.at(u, v, true) ?? 0;
    if (luck(i, 3) > 0.5 + 0.6 * d) continue;
    const tip = tell(L, D, ...D.near(u, v));
    const kind = luck(i, 4);
    const len = (0.004 + 0.05 * luck(i, 5) ** 3) * (1 + d);
    const j = (luck(i, 6) - 0.5) * 0.03;
    // o chão curvo, a parede do fundo e a coluna que sobe onde o valor é alto
    if (kind < 0.62) { const h = clamp(0.04 + 0.16 * (1 - v) ** 3 + 0.06 * (1 - u) ** 4 + j + 0.66 * d * L.o.tall, 0, 0.97); cast(u, v, h, d * 0.62, len, tip); }
    else if (kind < 0.8) cast(u, 0.03 + Math.abs(j), 0.12 + 0.86 * v, d * 0.42, len, tip);
    else { const r = 0.05 * luck(i, 7); const a = luck(i, 8) * TAU; const best = d ** 1.6; cast(clamp(u * 0.25 + 0.05 + Math.cos(a) * r, 0, 1), clamp(0.5 + v * 0.36 + Math.sin(a) * r, 0, 1), 0.12 + 0.55 * luck(i, 9) * best * L.o.tall, clamp(0.45 + 0.6 * best, 0, 1), len * 0.6, tip); }
  }
  for (const [a, b] of [[[1, 0, 0], [1, 1, 0]], [[0, 1, 0], [1, 1, 0]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]], [[0, 0, 1], [1, 0, 1]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 1]]]) edge(a, b);
  // a régua de cor
  const B = { x: P.x, y: P.y + P.h * 0.03, w: P.w * 0.022, h: P.h * 0.5 };
  for (let i = 0; i < 30; i++) L.push({ k: 'rect', x: B.x, y: B.y + (i / 30) * B.h, w: B.w, h: B.h / 30 + 0.4 * L.u, c: hex(L, Math.min(L.n - 1, Math.floor((1 - i / 30) * L.n))), solid: true });
}
