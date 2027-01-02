// Cenas de linha em três dimensões: o terreno com placas, o relevo na redoma, os
// dois morros na bandeja, o cubo com fluxo, a torre no canto, a mina de camadas, a
// caixa de medição e a massa com etiquetas. A altura e a cor saem da tabela.
import { tell as say } from './art.js';
import { contour } from './layouts.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { hex, tint, ease, lump } from './signal7.js';
import { page } from './signal8.js';
import { onLight } from './signal11.js';
import { fiveCells } from '../../core/blockLetters.js';

const RAD = Math.PI / 180;
/** A etiqueta que aparece ao passar o mouse: linha, coluna e valor. */
const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const bright = (L) => [...(L.colors || [])];
/** A câmera: gira na mesa e olha de cima. Tudo em -1 a 1, a altura pra cima. */
function view(L, P, { s = 0.36, cx = 0.5, cy = 0.5, spin = 45, lean = 27, deep = 0 } = {}) {
  const a = (spin + (L.o.spin || 0) + wave(L) * 5) * RAD;
  // de -90 a 90 cabe inteiro entre quase deitada e vista de cima, sem parar no meio
  const to = clamp((L.o.lean || 0) / 90, -1, 1);
  const e = (lean + to * (to > 0 ? 88 - lean : lean - 4)) * RAD;
  const [ca, sa, ce, se] = [Math.cos(a), Math.sin(a), Math.cos(e), Math.sin(e)];
  const S = Math.min(P.w, P.h * 1.2) * s;
  const go = (x, y, z = 0) => {
    const X = x * ca - y * sa;
    const Y = x * sa + y * ca;
    const q = deep ? 1 / (1 - deep * (Y * ce + z * se)) : 1;
    return [P.x + P.w * cx + X * S * q, P.y + P.h * cy + (Y * se - z * ce) * S * q];
  };
  const W = L.u * L.o.weight;
  const line = (pts, c, w = 1.4, more) => L.push({ k: 'line', p: pts.map((p) => go(...p)), c, w: w * W, flat: true, ...more });
  const ring = (pts, c, w, more) => line([...pts, pts[0]], c, w, more);
  const box = (x0, y0, z0, x1, y1, z1, c, w, more) => {
    ring([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c, w, more);
    ring([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, w, more);
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) line([[x, y, z0], [x, y, z1]], c, w, more);
  };
  const disc = (r, z, c, w, n = 90, more, x = 0, y = 0) => ring(Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU), z]), c, w, more);
  return { go, line, ring, box, disc, S, W };
}
/** Placa em pé num mastro: moldura e o valor em bloquinhos, no plano da mesa. */
function sign(L, V, x, y, z0, z1, text, c, c2, more = {}) {
  const F = fiveCells(text);
  const h = more.h || 0.13;
  const q = h / 7.4;
  const w = (F.w + 2.4) * q;
  V.line([[x, y, z0], [x, y, z1]], c2, 3.4, more);
  const at = (i, j) => [x - q * 1.4 + i * q, y, z1 + h - j * q];
  L.push({ k: 'poly', p: [at(0, 0), at(F.w + 7.4, 0), at(F.w + 7.4, 7.4), at(0, 7.4)].map((p) => V.go(...p)), c: tint(c, L.ground, 0.8), solid: true, ...more });
  V.ring([at(0, 0), at(F.w + 7.4, 0), at(F.w + 7.4, 7.4), at(0, 7.4)], c, 2.6, more);
  L.push({ k: 'poly', p: [at(1.2, 1.2), at(5.2, 1.2), at(5.2, 6.2), at(1.2, 6.2)].map((p) => V.go(...p)), c, solid: true, ...more });
  L.push({ k: 'poly', p: [at(2.5, 2.7), at(3.9, 2.7), at(3.9, 4.7), at(2.5, 4.7)].map((p) => V.go(...p)), c: tint(c, L.ground, 0.75), solid: true, ...more });
  for (const [i, j] of F.cells) L.push({ k: 'poly', p: [[0, 0], [1.02, 0], [1.02, 1.02], [0, 1.02]].map(([a, b]) => V.go(...at(6.2 + i + a, 1.2 + j + b))), c: c2, solid: true, ...more });
  return w;
}
/** As linhas mais altas da tabela, com o lugar e o valor de cada uma. */
function peaks(D, n) {
  const all = [];
  D.rows.forEach((_, r) => { let b = [-1, 0]; for (let c = 0; c < D.cols.length; c++) { const v = D.at((c + 0.5) / D.cols.length, (r + 0.5) / D.rows.length) ?? 0; if (v > b[0]) b = [v, c]; } all.push({ r, c: b[1], v: b[0] }); });
  return all.sort((a, b) => b.v - a.v).slice(0, n);
}
const raw = (L, D, r, c) => L.fmt(D.raw[r]?.[c] ?? 0);
const digits = (L, D, p) => (String(raw(L, D, p.r, p.c)).match(/[\d]+/g)?.join('') || String(Math.round(p.v * 999))).slice(0, 4).padStart(4, '0');

// ---- terreno com placas: malha onde o valor passa do corte, placas nas maiores linhas ------------------------------------------------
export function wiresite(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const V = view(L, P, { s: 0.29, cy: 0.54, cx: 0.44, lean: 27 });
  const G = clamp(Math.round(L.o.rills), 10, 80);
  const cut = L.o.ground ? 0 : clamp(0.5 - 0.2 * (L.o.zoom - 1), 0.05, 0.9);
  const base = hex(L, 0), sun = hex(L, 1), hot = hex(L, 2), cold = hex(L, 3);
  const dim = tint(base, L.ground, 0.78);
  const H = (i, j) => { const [u, v] = [i / G, j / G]; const e = Math.min(u, v, 1 - u, 1 - v); const far = clamp((Math.hypot(u - 0.84, v - 0.2) - 0.2) * 2.4, 0, 1); return ((D.at(u, v, true) ?? 0) * 0.42 + 0.5 * lump(u * 3.1 + 2, v * 3.1, 5) + 0.3 * (lump(u * 8 + 1, v * 8, 15) - 0.5) + 0.16 * (v - u) + 0.17) * (0.25 + 0.75 * far) * (0.86 + 0.14 * ease(clamp(e * 9, 0, 1))) + (L.o.ground ? 0.12 : 0); };
  const h = Array.from({ length: (G + 1) ** 2 }, (_, i) => H(i % (G + 1), Math.floor(i / (G + 1))));
  const z = (i, j) => Math.max(0, h[j * (G + 1) + i] - (L.o.ground ? 0.36 : cut)) * 0.95 * L.o.tall * ease(clamp((Math.min(i, j, G - i, G - j) / G) * 5, 0, 1));
  const on = (i, j) => i >= 0 && j >= 0 && i <= G && j <= G && (L.o.ground || h[j * (G + 1) + i] > cut);
  const at = (i, j) => [(i / G) * 2 - 1, (j / G) * 2 - 1, z(i, j)];
  // chão apagado, com a mesma malha
  for (let i = 0; i <= G; i += 2) { V.line([[at(i, 0)[0], -1, 0], [at(i, 0)[0], 1, 0]], dim, 0.5); V.line([[-1, at(0, i)[1], 0], [1, at(0, i)[1], 0]], dim, 0.5); }
  const cells = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (on(i, j) && on(i + 1, j) && on(i, j + 1) && on(i + 1, j + 1)) cells.push([i, j]);
  cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  for (const [i, j] of cells) {
    const p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map((q) => V.go(...q));
    const t = tell(L, D, ...D.near((i + 0.5) / G, (j + 0.5) / G));
    const c = tint(base, L.ground, 0.32 * (1 - clamp(z(i, j) * 3, 0, 1)));
    const mid = [0, 1].map((e) => (p[0][e] + p[1][e] + p[2][e] + p[3][e]) / 4);
    const inset = (g) => p.map(([x, y]) => [mix(mid[0], x, g), mix(mid[1], y, g)]);
    L.push({ k: 'poly', p, c: tint(L.o.ground ? cold : base, L.ground, 0.9), solid: true, ...t });
    const zz = z(i, j) + z(i + 1, j + 1);
    if (L.o.ground) {
      const high = zz > 0.3 * L.o.tall;
      if (high) L.push({ k: 'line', p: [...p, p[0]], c: hot, w: 1.5 * V.W, flat: true });
      L.push({ k: 'poly', p: inset(0.8), c: high ? tint(hot, base, 0.42) : tint(cold, L.ground, 0.62 * (1 - clamp(zz * 4 + 0.25, 0, 1))), solid: true, ...t });
      continue;
    }
    const q = inset(0.84);
    const w = 1.75 * V.W;
    L.push({ k: 'line', p: [...q, q[0]], c, w });
    L.push({ k: 'line', p: (i * 7 + j * 3) % 5 < 3 ? [q[0], q[2]] : [q[1], q[3]], c, w: w * 0.8 });
    if ((i + j) % 3 === 0) { const e = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]; L.push({ k: 'line', p: [e, mid], c, w: w * 0.7 }); }
  }
  // moldura dupla, com degrau nos lados
  const rim = L.o.ground ? base : hot;
  V.ring([[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], rim, L.o.ground ? 6 : 2.8);
  if (!L.o.ground) V.ring([[-1.05, -1.05, 0], [1.05, -1.05, 0], [1.05, 1.05, 0], [-1.05, 1.05, 0]], hot, 2.2);
  for (const s of [-1, 1]) {
    const o = [[-0.55, 1.1], [-0.42, 1.2], [0.1, 1.2], [0.18, 1.14], [0.62, 1.14], [0.72, 1.22], [1.02, 1.22]];
    V.line(o.map(([a, b]) => (s < 0 ? [-b, a, 0] : [a, b, 0])), rim, 2.2);
    V.line(o.map(([a, b]) => (s < 0 ? [-b - 0.05, a + 0.03, 0] : [a + 0.03, b + 0.05, 0])), rim, 1.6);
    for (let i = 0; i < 9; i++) { const y = -0.34 + i * 0.07; const a = s < 0 ? [y, -1.18, 0] : [1.1, y, 0]; const b = s < 0 ? [y, -1.09, 0] : [1.2, y, 0]; V.line([a, b], L.o.ground ? hot : sun, 5); }
  }
  // cúpula na coluna que mais soma, com as ondas em volta
  const sum = D.cols.map((_, c) => { let q = 0; for (let r = 0; r < D.rows.length; r++) q += D.at((c + 0.5) / D.cols.length, (r + 0.5) / D.rows.length) ?? 0; return q; });
  const best = sum.indexOf(Math.max(...sum));
  const [dx, dy] = [0.62, -0.52 + 0.12 * (best / Math.max(1, sum.length - 1))];
  const R = 0.2;
  const T = tell(L, D, 0, best);
  const orange = tint(hot, sun, 0.45);
  sum.map((v) => v / Math.max(...sum)).sort((a, b) => a - b).slice(-5).forEach((v, i) => V.disc(0.28 + i * 0.155 * (0.6 + 0.4 * v) + wave(L, i * 0.12) * 0.012, 0, tint(orange, L.o.ground ? hot : sun, i / 5), 2.4, 18, T, dx, dy));
  if (L.o.ground) { const [x, y] = V.go(dx, dy, R * 0.7); const r = V.S * R * 0.95; L.push({ k: 'dot', x, y, r, c: hot, solid: true, ...T }); for (let i = 0; i < 70; i++) { const [a, b] = [luck(i, 41) * TAU, Math.sqrt(luck(i, 42)) * r * 0.62]; L.push({ k: 'rect', x: x + Math.cos(a) * b, y: y + Math.sin(a) * b, w: r * 0.09, h: r * (0.03 + 0.05 * luck(i, 43)), c: tint(hot, '#000000', 0.8), solid: true }); } }
  else for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; V.line(Array.from({ length: 9 }, (_, q) => { const b = (q / 8) * (TAU / 4); return [dx + R * Math.cos(b) * Math.cos(a), dy + R * Math.cos(b) * Math.sin(a), R * 1.1 * Math.sin(b)]; }), hot, 2.3, T); }
  if (!L.o.ground) for (let q = 0; q < 6; q++) { const b = (q / 6) * (TAU / 4); V.disc(R * Math.cos(b), R * 1.1 * Math.sin(b), tint(hot, sun, q / 6), 2.3, 22, T, dx, dy); }
  // losangos soltos
  for (let i = 0; i < 22; i++) { const [x, y] = [luck(i, 3) * 1.7 - 0.85, luck(i, 4) * 1.7 - 0.85]; const q = 0.022 + 0.03 * (D.at(luck(i, 5), luck(i, 6)) ?? 0); const zz = 0.01 + 0.06 * luck(i, 8); V.ring([[x - q, y, zz], [x, y - q, zz + q * 0.7], [x + q, y, zz], [x, y + q, zz - q * 0.5]], sun, 2.6); }
  // placas: o valor de cada linha maior
  const spots = [[-0.72, 0.5], [-0.2, -0.72], [-0.05, 0.72], [0.66, -0.9], [0.4, -0.2], [0.72, 0.36], [-0.8, -0.3], [0.2, 0.3]];
  peaks(D, clamp(Math.round(L.o.levels), 0, 8)).forEach((p, i) => { const [x, y] = spots[i]; sign(L, V, x, y, 0, 0.3 + 0.3 * p.v, digits(L, D, p), hot, sun, { h: 0.15 + 0.03 * luck(i, 2), ...tell(L, D, p.r, p.c) }); });
}

// ---- relevo na redoma: curvas de nível empilhadas num disco, parede curva e relógio em volta ------------------------------------------
export function ringrelief(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const V = view(L, P, { s: 0.345, cx: 0.53, cy: 0.6, lean: 33, spin: 0 });
  const low = hex(L, 0), top = hex(L, 1), wall = hex(L, 2);
  const N = clamp(Math.round(L.o.levels), 3, 40);
  const Z = 0.46 * L.o.tall;
  const R = 0.76;
  const G = 30;
  const R0 = 0.62;
  const F = Array.from({ length: G * G }, (_, i) => { const [x, y] = [((i % G) / (G - 1)) * 2 - 1, (Math.floor(i / G) / (G - 1)) * 2 - 1]; const r = Math.hypot(x, y); if (r > 0.985) return -1; const v = 0.55 * (D.at((x + 1) / 2, (y + 1) / 2, true) ?? 0) + 0.45 * lump(x * 1.9 + 4, y * 1.9 + 2, 3); return clamp(Math.max(0.62 + 1.9 * (v - 0.4) + 0.55 * (lump(x * 3.1 + 7, y * 3.1 + 1, 9) - 0.42), (0.7 + 0.3 * lump(x * 2 + 3, y * 2, 12)) * ease(clamp((r - R0) * 3.2, 0, 1))), 0.02, 0.99); });
  // piso quadriculado do fundo
  for (let i = -9; i <= 9; i++) { const q = i / 10; const h = Math.sqrt(Math.max(0, 0.95 ** 2 - q * q)); V.line([[q * R * 1.12, -h * R * 1.1, 0], [q * R * 1.12, h * R * 1.1, 0]], low, 1, { see: 0.6 }); V.line([[-h * R * 1.1, q * R * 1.12, 0], [h * R * 1.1, q * R * 1.12, 0]], low, 1, { see: 0.6 }); }
  // parede curva: cada coluna da tabela uma fatia, a altura é o total
  const arc = [-104 * RAD, 26 * RAD];
  const C = clamp(Math.round(L.o.rills), 4, 60);
  const wz = 1.08;
  const wp = (u, zz) => [0.94 * Math.cos(mix(arc[0], arc[1], u)), 0.94 * Math.sin(mix(arc[0], arc[1], u)), zz];
  for (let i = 0; i <= C; i++) V.line([wp(i / C, 0), wp(i / C, wz)], wall, i % C ? 1.5 : 2.6, tell(L, D, 0, Math.min(D.cols.length - 1, Math.floor((i / C) * D.cols.length))));
  for (let q = 0; q <= 9; q++) V.line(Array.from({ length: 41 }, (_, i) => wp(i / 40, (q / 9) * wz)), wall, q % 9 ? 1.5 : 2.6);
  // relevo de baixo pra cima, cada camada tapando a de trás
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const loops = contour(F, G, G, 0.001 + t * 0.86).filter((l) => l.length > 5).map((l) => l.map(([x, y]) => V.go(((x / (G - 1)) * 2 - 1) * R, ((y / (G - 1)) * 2 - 1) * R, 0.02 + t * Z)));
    if (!loops.length) continue;
    if (i === 0 || t > 0.3) L.push({ k: 'loops', p: loops, c: tint(low, L.ground, 0.95), solid: true, see: i ? 0.55 : 1 });
    if (i === 0) for (let g = -9; g <= 9; g++) { const q = g / 10; const h = Math.sqrt(1 - q * q) * R; V.line([[q * R, -h, 0.02], [q * R, h, 0.02]], low, 0.9, { see: 0.5 }); V.line([[-h, q * R, 0.02], [h, q * R, 0.02]], low, 0.9, { see: 0.5 }); }
    const c = tint(low, top, ease(clamp((t - 0.38) * 1.7, 0, 1)));
    for (const l of loops) L.push({ k: 'line', p: [...l, l[0]], c, w: (t > 0.7 ? 3.4 : 2.3) * V.W, sharp: true });
  }
  V.disc(R * 1.05, 0, wall, 1.8, 90, { dashed: true });
  V.disc(1.16, 0, low, 2.2, 120);
  V.disc(1.3, 0, low, 2.2, 120);
  const n = Math.max(12, Math.min(72, D.cols.length * D.rows.length));
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const v = D.at((i + 0.5) / n, 0.5) ?? 0; V.line([[1.37 * Math.cos(a), 1.37 * Math.sin(a), 0], [1.37 * Math.cos(a), 1.37 * Math.sin(a), 0.03 + 0.1 * v]], low, 3, tell(L, D, ...D.near((i + 0.5) / n, 0.5))); }
  // régua inclinada: uma linha pra cada fileira, e duas pedras
  const m = Math.min(24, Math.max(16, D.rows.length));
  for (let i = 0; i < m; i++) { const v = D.at(0.5, (i + 0.5) / m) ?? 0; const zz = 1.05 - (i / m) * 1.0; const x = -0.86 + 0.05 * (i / m); const t = tell(L, D, ...D.near(0.5, (i + 0.5) / m)); V.line([[x, -0.1, zz], [x + 0.05 + 0.18 * v, -0.02, zz - 0.02]], wall, 2, t); V.line([[x - 0.07, -0.1, zz + 0.01], [x - 0.03, -0.1, zz]], top, 2.6, t); }
  for (const [x, zz, r] of [[-1.16, 0.95, 0.19], [-1.12, 0.5, 0.11]]) { const pt = (e, k) => { const a = (k / 6) * TAU + 0.35 + wave(L) * 0.2; return [x + e * r * 0.35 + r * 0.8 * Math.cos(a), -0.1 + e * r * 0.4, zz + r * Math.sin(a)]; }; for (const e of [-1, 1]) V.ring([0, 1, 2, 3, 4, 5].map((k) => pt(e, k)), low, 2.4); for (let k = 0; k < 6; k++) V.line([pt(-1, k), pt(1, k)], low, 1.6); }
}

// ---- bandeja: fatias de linha viram morros numa mesa quadriculada ---------------------------------------------------------------------
function tray(V, c, cells = 10) {
  for (let i = 0; i <= cells; i++) { const q = (i / cells) * 2 - 1; V.line([[q, -1, 0], [q, 1, 0]], c, 0.8, { see: 0.75 }); V.line([[-1, q, 0], [1, q, 0]], c, 0.8, { see: 0.75 }); }
  for (const [r, z] of [[1, 0], [1.05, 0.05], [1.12, 0.05], [1.12, -0.05]]) V.ring([[-r, -r, z], [r, -r, z], [r, r, z], [-r, r, z]], c, 1.1);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) V.line([[x * 1.12, y * 1.12, 0.05], [x * 1.12, y * 1.12, -0.05]], c, 1.1);
}
export function twinhills(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const V = view(L, P, { s: 0.29, cy: 0.58, lean: 32 });
  const ink = hex(L, 2);
  tray(V, ink, clamp(Math.round(L.o.levels), 3, 24));
  const N = clamp(Math.round(L.o.rills), 6, 120);
  const cut = 0.3;
  const h = (u, v) => { const g = (a, b, w, k) => Math.exp(-(((u - a) / w) ** 2 + ((v - b) / k) ** 2)); const m = 1.05 * g(0.2, 0.62, 0.12, 0.2) + 0.52 * g(0.2, 0.3, 0.05, 0.14) + 0.4 * g(0.3, 0.16, 0.12, 0.05) + (u > 0.96 ? 0 : 1.35 * g(0.92, 0.3, 0.16, 0.12) + 0.8 * g(0.95, 0.56, 0.14, 0.2) + 0.72 * g(0.66, 0.6, 0.13, 0.12) + 0.42 * g(0.8, 0.52, 0.14, 0.1)); return m * (0.78 + 0.44 * (D.at(u, v, true) ?? 0)); };
  const G = 72;
  const F = Array.from({ length: G * G }, (_, i) => h(((i % G) + 0.5) / G, (Math.floor(i / G) + 0.5) / G));
  const top = Math.max(...F, cut + 0.01);
  for (let i = 0; i < N; i++) {
    const t = i / Math.max(1, N - 1);
    const loops = contour(F, G, G, cut + (top - cut) * t * 0.985).filter((l) => l.length > 4).map((l) => l.map(([x, y]) => [((x + 0.5) / G) * 2 - 1, ((y + 0.5) / G) * 2 - 1]));
    for (const l of loops) {
      const p = l.map(([x, y]) => V.go(x, y, t * (top - cut) * 1.05 * L.o.tall));
      const tip = tell(L, D, ...D.near((l[0][0] + 1) / 2, (l[0][1] + 1) / 2));
      L.push({ k: 'poly', p, c: tint(hex(L, 0), L.ground, 0.86), solid: true, ...tip });
      L.push({ k: 'line', p: [...p, p[0]], c: tint(hex(L, 0), hex(L, 1), ease(t)), w: 2.1 * V.W, ...tip });
    }
  }
  // a caixinha do canto e os nomes das colunas como cubos soltos
  V.box(0.82, 0.82, 0, 1, 1, 0.16, ink, 1.4);
  V.line([[0.82, 1, 0.02], [1, 1, 0.14]], ink, 1.4);
  V.line([[1, 1, 0.02], [0.82, 1, 0.14]], ink, 1.4);
  const n = Math.min(12, D.cols.length);
  for (let i = 0; i < n; i++) { const y = 1 - (i / Math.max(1, n - 1)) * 1.9; const r = 0.014 + 0.03 * (D.at((i + 0.5) / n, 0.5) ?? 0); V.box(1.24 - r, y - r, 0, 1.24 + r, y + r, r * 2, ink, 0.9, tell(L, D, 0, Math.floor(((i + 0.5) / n) * D.cols.length))); }
}

// ---- cubo com fluxo: cada linha da tabela é um feixe que gira entre dois discos -------------------------------------------------------
export function cubeflow(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const V = view(L, P, { s: 0.255, cy: 0.54, lean: 26 });
  const [edge, core, glow, disc] = [0, 1, 2, 3].map((i) => hex(L, i));
  const Z = 0.92 * L.o.tall;
  const at = (z) => (z - 0.5) * 2 * Z;
  for (const r of [0.86, 0.92]) V.box(-r, -r, -Z - (r - 0.86), r, r, Z + (r - 0.86), edge, 2.4);
  V.ring([[-0.95, -0.95, -Z - 0.14], [0.95, -0.95, -Z - 0.14], [0.95, 0.95, -Z - 0.14], [-0.95, 0.95, -Z - 0.14]], core, 2.4);
  V.ring([[-0.95, -0.95, -Z - 0.2], [0.95, -0.95, -Z - 0.2], [0.95, 0.95, -Z - 0.2], [-0.95, 0.95, -Z - 0.2]], core, 1.8);
  for (let q = 0; q < 9; q++) for (let i = 0; i < 9; i++) { V.line([[-0.86, -0.7 + q * 0.2, at((i + 0.5) / 9)], [-0.86, -0.62 + q * 0.2, at((i + 0.5) / 9)]], disc, 1.1, { see: 0.7 }); V.line([[-0.8 + q * 0.2, -0.86, at((i + 0.5) / 9)], [-0.72 + q * 0.2, -0.86, at((i + 0.5) / 9)]], disc, 1.1, { see: 0.7 }); }
  for (let i = 0; i < 12; i++) V.line([[-0.86, 0.9, at(i / 11)], [-0.72, 0.9, at(i / 11)]], edge, 1.4);
  for (const [r, z] of [[0.52, at(0.99)], [0.46, at(0.99)], [0.52, at(0.04)], [0.44, at(0.04)]]) V.disc(r, z, disc, 2.4, 10);
  const N = clamp(Math.round(L.o.rills), 6, 400);
  const K = 17;
  for (let i = 0; i < N; i++) {
    const r = Math.floor((i / N) * D.rows.length);
    const tuft = i % K;
    const v = D.at((tuft + 0.5) / K, (r + 0.5) / D.rows.length) ?? 0;
    const wide = 0.06 + 0.2 * luck(tuft, 3);
    let [x, y, z] = [0.5 * (luck(tuft, 1) - 0.5) + wide * (luck(i, 1) - 0.5), 0.5 * (luck(tuft, 2) - 0.5) + wide * (luck(i, 2) - 0.5), 1.25 * (luck(tuft, 5) - 0.5) * Z + wide * (luck(i, 4) - 0.5)];
    const pts = [[x, y, z]];
    const steps = Math.round(26 + 50 * v);
    for (let e = 0; e < steps; e++) {
      const a = TAU * 2.6 * lump(x * 2.6 + 5, z * 2.6 + y * 2, 4) + wave(L, tuft / K) * 0.35;
      const b = TAU * 2.4 * lump(y * 2.7 + 9, z * 2.1 + x * 2, 8);
      const g = 0.03;
      const R = Math.hypot(x, y) + 0.05;
      const spin = L.o.bend * 0.5 * Math.exp(-R * 1.6);
      x += g * (Math.cos(a) * 0.9 - (y / R) * spin * 1.4 - x * 0.5);
      y += g * (Math.sin(a) * 0.9 + (x / R) * spin * 1.4 - y * 0.5);
      z += g * (Math.sin(b) * 1.15 - (z / Z) * 0.3);
      pts.push([x, y, z]);
    }
    const deep = clamp(1.25 - Math.hypot(pts[0][0] - 0.18, pts[0][1] + 0.18) * 2.4, 0, 1);
    const c = tint(tint(glow, edge, 0.75 * luck(i, 9) ** 2), tint(core, edge, 0.5), deep * luck(i, 11));
    V.line(pts, c, 1.1 + 0.9 * luck(i, 5), { see: 0.9, ...tell(L, D, r, Math.min(D.cols.length - 1, Math.floor(((tuft + 0.5) / K) * D.cols.length))) });
  }
  V.box(-0.6, -0.6, -Z * 0.72, 0.6, 0.6, Z * 0.78, core, 3.6);
  for (let i = 0; i < 11; i++) { const [a, b] = [-0.86 + 0.5 * (1 - (D.at((i + 0.5) / 11, 0.5) ?? 0)), at(0.36 + i * 0.035)]; V.ring([[0.98, a, b], [0.98, 0.2, b], [0.98, 0.2, b + 0.045], [0.98, a, b + 0.045]], disc, 1.3); }
  V.disc(0.1, at(1), hex(L, 4), 5, 24);
  peaks(D, 2).forEach((p, i) => sign(L, V, i ? -0.5 : 0.05, i ? 0.3 : 0, at(1), at(1) + (i ? 0.1 : 0.3), digits(L, D, p), core, core, { h: i ? 0.12 : 0.2, ...tell(L, D, p.r, p.c) }));
}

// ---- torre no canto: cada linha vira um andar de pontas, três paredes com régua -------------------------------------------------------
export function cornerspire(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P } = S;
  const V = view(L, P, { s: 0.285, cy: 0.62, lean: 33 });
  const [wall, loop, point] = [0, 1, 2].map((i) => hex(L, i));
  const Z = 1.45;
  const planes = [(a, b) => [a, -1, b], (a, b) => [-1, a, b], (a, b) => [a, b * 2 / Z - 1, 0]];
  planes.forEach((pl, q) => {
    for (const e of [0, 0.06]) V.ring([pl(-1 + e, e), pl(1 - e, e), pl(1 - e, Z - e), pl(-1 + e, Z - e)], wall, e ? 1.6 : 2.6);
    for (let i = 1; i < 14; i++) { const u = (i / 14) * 2 - 1; const z = (i / 14) * Z; V.line([pl(u, 0), pl(u, 0.06)], wall, 1.4); V.line([pl(u, Z - 0.06), pl(u, Z)], wall, 1.4); V.line([pl(-1, z), pl(-0.94, z)], wall, 1.4); V.line([pl(0.94, z), pl(1, z)], wall, 1.4); if (i % 2 === 0) V.line(q === 1 ? [pl(u, 0.1), pl(u, Z - 0.1)] : [pl(-0.9, z), pl(0.9, z)], wall, 0.7, { see: 0.5 }); }
  });
  V.disc(0.62, 0.01, wall, 1, 40, { see: 0.8 }, 0.05, 0.05);
  const N = clamp(Math.round(L.o.levels), 2, 40);
  const top = 1.12 * L.o.tall;
  for (let i = 0; i < N; i++) {
    const t = i / Math.max(1, N - 1);
    const r = Math.min(D.rows.length - 1, Math.floor(t * D.rows.length));
    const z = 0.04 + t * top;
    const R = mix(0.6, 0.36, t) * (0.45 + 0.95 * luck(i, 3));
    const m = Math.max(3, Math.min(11, D.cols.length + 3));
    const tip = tell(L, D, r, D.cols.length >> 1);
    for (let c = 0; c < m; c++) { const v = D.at((c + 0.5) / m, (r + 0.5) / D.rows.length) ?? 0; const a = (c / m) * TAU + t * 2.4 * L.o.bend + wave(L) * 0.1; const q = R * (0.35 + 0.75 * v); const p = (k, e, zz) => [0.05 + k * Math.cos(a + e), 0.05 + k * Math.sin(a + e), zz]; const [A, B, C2, D2] = [p(0.05, 0, z), p(q, -0.12, z + 0.1), p(q * 1.04, 0.16, z + 0.13), p(0.06, 0.5, z + 0.03)]; V.ring([A, B, C2, D2], wall, 1.7, tip); V.line([A, C2], wall, 1.3, tip); for (let e = 1; e < 4; e++) V.line([[mix(A[0], B[0], e / 4), mix(A[1], B[1], e / 4), mix(A[2], B[2], e / 4)], [mix(D2[0], C2[0], e / 4), mix(D2[1], C2[1], e / 4), mix(D2[2], C2[2], e / 4)]], wall, 0.9, tip); if (v > 0.9 && (i + c) % 3 === 0) { V.line([[0.05, 0.05, z], p(q * 1.25, 0, z + 0.16)], point, 1.6, tip); L.push({ k: 'dot', x: V.go(...p(q * 1.25, 0, z + 0.16))[0], y: V.go(...p(q * 1.25, 0, z + 0.16))[1], r: 2.4 * V.W, c: point, ...tip }); } }
  }
  // anéis soltos: um por coluna, abertos onde o valor acaba
  const K = clamp(Math.round(L.o.turns), 0, 16);
  for (let i = 0; i < K; i++) { const v = D.at((i + 0.5) / K, 0.3) ?? 0; const a0 = luck(i, 2) * TAU + wave(L, i * 0.1) * 0.4; const z = 0.12 + (i / K) * top * 0.95; const R = 0.66 + 0.1 * luck(i, 5); const pts = Array.from({ length: 60 }, (_, e) => { const a = a0 + (e / 59) * TAU * (0.35 + 0.5 * v); return [0.05 + R * Math.cos(a), 0.05 + R * Math.sin(a), z + 0.05 * (e / 59)]; }); const tip = tell(L, D, 0, Math.min(D.cols.length - 1, Math.floor(((i + 0.5) / K) * D.cols.length))); V.line(pts, loop, 3, tip); for (const q of [pts[0], pts[40], pts[59]]) { const [x, y] = V.go(...q); L.push({ k: 'dot', x, y, r: 2.6 * V.W, c: loop, ...tip }); } }
}

// ---- mina de camadas: colunas de tracinhos, malha rasgada, alfinetes, cubos ligados e a lista -----------------------------------------
export function strata3d(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const V = view(L, P, { s: 0.31, cx: 0.46, cy: 0.54, lean: 27 });
  const [cold, ice, hot, pin] = [0, 1, 2, 3].map((i) => hex(L, i));
  const light = onLight(L) ? '#000000' : '#ffffff';
  const G = clamp(Math.round(L.o.rills), 12, 70);
  const val = (u, v) => 0.55 * (D.at(u, v, true) ?? 0) + 0.45 * lump(u * 3.4 + 1, v * 3.4 + 6, 7);
  // malha de baixo, rasgada onde o valor é pouco
  const M = Math.round(G * 0.9);
  const mz = (u, v) => -0.36 + 0.6 * lump(u * 3.2 + 9, v * 3.2, 2) * L.o.tall;
  const has = (i, j) => { const [u, v] = [i / M, j / M]; return i >= 0 && j >= 0 && i <= M && j <= M && lump(u * 6 + 3, v * 6 + 8, 11) + 0.75 * Math.max(0, 0.62 - Math.hypot(u - 0.12, v - 0.95)) > 0.5; };
  const mesh = (front) => { for (let j = 0; j <= M; j++) for (const way of [0, 1]) { let run = []; const done = () => { if (run.length > 1) V.line(run, tint(hot, pin, 0.35 * luck(j, way)), 2.1); run = []; }; for (let i = 0; i <= M; i++) { const [a, b] = way ? [j, i] : [i, j]; const [u, v] = [a / M, b / M]; if (has(a, b) && (u + v > 0.95) === front) run.push([u * 2 - 1, v * 2 - 1, mz(u, v)]); else done(); } done(); } };
  mesh(false);
  // cada casa é uma coluna de tracinhos: a altura é o valor
  const list = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) list.push([i, j]);
  list.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  for (const [i, j] of list) {
    const [u, v] = [(i + 0.5) / G, (j + 0.5) / G];
    const d = Math.hypot((u - 0.56) * 1.15, (v - 0.56) * 1.15);
    const q = val(u, v);
    const h = (q > 0.66 || d < 0.3 ? 1 : 0.16) * Math.max(0, (q - 0.24) * 1.15) * L.o.tall * (1.15 - d);
    if (h < 0.02 || lump(u * 7, v * 7, 21) < 0.3) continue;
    const [x, y] = [u * 2 - 1, v * 2 - 1];
    const c = tint(tint(cold, ice, clamp(h * 1.6, 0, 1)), hot, d < 0.22 ? 0.12 * luck(i, j) : 0);
    V.line([[x, y, -h * 0.75], [x, y, h * 0.9]], c, 2.6, { dashed: h < 0.5 || luck(i, j) > 0.55, see: 0.95, ...tell(L, D, ...D.near(u, v)) });
  }
  mesh(true);
  // alfinetes nas maiores linhas
  const K = clamp(Math.round(L.o.levels), 0, 30);
  for (let i = 0; i < K; i++) {
    const r = i % D.rows.length;
    const v = D.at(luck(i, 3), (r + 0.5) / D.rows.length) ?? 0;
    const [x, y] = [-0.95 + 1.0 * luck(i, 1), -0.2 + 0.9 * luck(i, 2) - 0.6 * (i / K)];
    const z = 0.5 + 0.55 * v;
    const t = tell(L, D, r, Math.floor(luck(i, 3) * D.cols.length));
    V.line([[x, y, -0.05], [x, y, z]], tint(light, L.ground, 0.45), 1.5, { dashed: true, ...t });
    const [a, b] = V.go(x, y, z);
    const R = 13 * V.W;
    for (let e = -4; e <= 4; e++) { const w = Math.sqrt(1 - (e / 4.6) ** 2) * R; L.push({ k: 'rect', x: a - w * 0.78, y: b + (e / 4.6) * R - R * 0.085, w: w * 1.56, h: R * 0.17, c: tint(pin, hot, 0.3 * (e + 4) / 8), solid: true, ...t }); }
  }
  // cubos ligados: o caminho das colunas
  const m = Math.min(16, Math.max(3, D.cols.length));
  let last = null;
  for (let i = 0; i < m; i++) {
    const v = D.at((i + 0.5) / m, 0.5) ?? 0;
    const x = 0.2 + 0.95 * (Math.floor(i / 3) / Math.max(1, Math.ceil(m / 3) - 1));
    const p = [x, -0.92 + 0.5 * (x - 0.2), 0.95 - 0.3 * (i % 3) + 0.24 * v - 0.25 * (x - 0.2)];
    const t = tell(L, D, 0, Math.min(D.cols.length - 1, Math.floor(((i + 0.5) / m) * D.cols.length)));
    if (last) V.line([last, p], tint(pin, light, 0.7), 1.3, t);
    const q = 0.03;
    V.box(p[0] - q, p[1] - q, p[2] - q, p[0] + q, p[1] + q, p[2] + q, hot, 2.6, t);
    V.line([[p[0] - q, p[1], p[2]], [p[0] + q, p[1], p[2]]], hot, 3, t);
    last = p;
  }
  for (const [x, y, z, q] of [[0.1, 0.1, 0.28, 0.075], [0.3, 0.3, 0.1, 0.05], [0.55, 0.5, -0.05, 0.03], [0.95, 0.9, -0.2, 0.016]]) V.box(x - q, y - q, z - q, x + q, y + q, z + q, light, 1.6);
  // lista de números com a cor fora de registro
  if (L.o.axis === false) return;
  const s = P.h * 0.0172 * L.o.zoom;
  const n = Math.min(9, D.rows.length);
  for (let i = 0; i < n; i++) {
    const y = P.y + P.h * 0.72 + i * s * 1.42;
    const t = tell(L, D, i, D.cols.length - 1);
    for (const [o, c, see] of [[-0.12, tint(hot, L.ground, 0.1), 0.9], [0.12, ice, 0.7], [0, light, 0.95]]) { k.text(P.x + P.w * 0.1 + o * s, y, k.fit(D.rows[i] || '', P.w * 0.095, s), { s, al: 'l', b: 'm', c, see, ...t }); k.text(P.x + P.w * 0.215 + o * s, y, String(raw(L, D, i, D.cols.length - 1)), { s, al: 'l', b: 'm', c: o ? c : tint(pin, light, 0.3), see, ...t }); }
  }
}

// ---- caixa de medição: a nuvem de riscos dentro de uma caixa, com a régua de cor ------------------------------------------------------
export function flowbox(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const light = onLight(L) ? '#111111' : '#ffffff';
  const V = view(L, P, { s: 0.265, cx: 0.55, cy: 0.5, lean: 17, spin: -34, deep: 0.2 });
  const cols = bright(L).filter((c) => typeof c === 'string');
  const N = cols.length;
  const rgb = cols.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const pick = (t) => { const q = clamp(t, 0, 0.999) * (N - 1); const i = Math.floor(q); const f = q - i; return [0, 1, 2].map((e) => rgb[i][e] * (1 - f) + rgb[Math.min(N - 1, i + 1)][e] * f); };
  const bg = [1, 3, 5].map((i) => parseInt(String(L.ground).slice(i, i + 2), 16));
  const Z = 1.12 * L.o.tall;
  const count = clamp(Math.round(L.o.pieces), 200, 9000) * 9;
  const spots = peaks(D, 3);
  const px = 900;
  const move = L.t == null ? 0 : L.t;
  const fill = (d, w, h) => {
    for (let i = 0; i < d.length; i += 4) { d[i] = bg[0]; d[i + 1] = bg[1]; d[i + 2] = bg[2]; d[i + 3] = 255; }
    const q = w / P.w;
    const put = (x, y, z, t, len, big) => {
      const [a, b] = V.go(x, y, z);
      const [c, e] = V.go(x + len, y, z);
      const n = Math.max(1, Math.ceil(Math.abs(c - a) * q));
      const col = pick(t);
      for (let i = 0; i <= n; i++) { const X = Math.round((mix(a, c, i / n) - P.x) * q); const Y = Math.round((mix(b, e, i / n) - P.y) * q); for (let g = 0; g < big; g++) { if (X < 0 || Y + g < 0 || X >= w || Y + g >= h) continue; const j = ((Y + g) * w + X) * 4; d[j] = col[0]; d[j + 1] = col[1]; d[j + 2] = col[2]; } }
    };
    for (let i = 0; i < count; i++) {
      const [a, b, c, e] = [luck(i, 1), luck(i, 2), luck(i, 3), luck(i, 4)];
      const u = (a + move * (0.2 + 0.3 * e)) % 1;
      const v = D.at(u, b, true) ?? 0;
      if (i % 9 < 5) { // piso curvo: a folha dobra pra cima no fundo
        const y = b * 2 - 1; const z = -0.5 + 0.62 * Math.abs(y * 0.96 - 0.12) ** 2.1 * (y > 0.12 ? 1.15 : 1.35) + (c - 0.5) ** 3 * 0.5; if (0.45 * lump(u * 2 + 3, b * 60, 6) + 0.55 * lump(u * 2.4, b * 3, 2) < 0.12 + 0.18 * u + 0.62 * luck(i, 8)) continue;
        const near = ease(clamp(1 - u * 2.6, 0, 1)) * Math.exp(-(((y - 0.2) / 0.42) ** 2));
        put(u * 2 - 1, y, z * Z, 0.02 + 0.3 * e * e * (0.3 + v) + 0.5 * near * (0.45 + 0.55 * c) + (luck(i, 5) > 0.985 ? 0.4 : 0) + 0.32 * Math.exp(-(((y + 0.35) / 0.06) ** 2)) * e, 0.012 + 0.11 * e * e, 1);
      } else if (i % 9 < 8) { // poeira do volume
        if (e > 0.1 + 0.5 * v || lump(u * 4, c * 6 + b * 2, 8) < 0.44) continue;
        put(u * 2 - 1, b * 2 - 1, (c * 1.5 - 0.8) * Z, 0.02 + 0.26 * e * v + (e < 0.03 ? 0.5 : 0), 0.008 + 0.03 * e, 1);
      } else { // jatos: as maiores linhas sobem em cor quente
        const s = spots[i % spots.length]; const k0 = i % spots.length; const g = c ** 1.3; const wob = 0.09 * Math.sin(g * 9 + k0 * 2 + move * TAU);
        if (k0 && lump(g * 14, a * 5, k0) < 0.55) continue;
        const thick = (0.05 + 0.13 * lump(g * 5, 2, k0 + 3)) * (k0 ? 0.6 : 1);
        put(-0.78 + 0.2 * k0 + wob + (a - 0.5) * thick, 0.45 - 0.42 * k0 + (b - 0.5) * 0.1, (-0.5 + g * (0.6 + 0.5 * s.v) * (k0 ? 0.7 : 1)) * Z, 0.38 + 0.8 * (1 - Math.abs(a - 0.5) * 2) * (k0 ? 0.8 : 1.2) * (0.6 + 0.5 * e), 0.008, k0 ? 1 : 2);
      }
    }
  };
  L.push({ k: 'field', x: P.x, y: P.y, w: P.w, h: P.h, px, fill, ramp: cols });
  // arestas: as de trás pontilhadas
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const back = (i, j, zz) => V.line([[...c[i], zz * Z], [...c[j], zz * Z]], light, 1.5, { dashed: true, see: 0.85 });
  const hard = (i, j, zz) => V.line([[...c[i], zz * Z], [...c[j], zz * Z]], light, 2.6);
  for (const zz of [-1, 1]) { hard(2, 3, zz); hard(3, 0, zz); back(0, 1, zz); back(1, 2, zz); }
  for (let i = 0; i < 4; i++) V.line([[...c[i], -Z], [...c[i], Z]], light, i !== 1 ? 2.6 : 1.5, i !== 1 ? {} : { dashed: true });
  // régua de cor com os valores
  if (L.o.axis === false) return;
  const n = 22; const [x, y, w, hh] = [P.x + P.w * 0.018, P.y + P.h * 0.02, P.w * 0.028, (P.h * 0.48) / n];
  const all = []; for (let r = 0; r < D.rows.length; r++) for (let q = 0; q < D.cols.length; q++) { const v = Number(String(raw(L, D, r, q)).replace(/[^\d.-]/g, '')); if (Number.isFinite(v)) all.push(v); }
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  for (let i = 0; i < n; i++) { const t = 1 - i / (n - 1); const [a, b, e] = pick(t).map((v) => Math.round(v).toString(16).padStart(2, '0')); L.push({ k: 'rect', x, y: y + i * hh, w, h: hh + 0.5, c: `#${a}${b}${e}`, solid: true }); k.text(x + w * 1.3, y + (i + 0.5) * hh, L.fmt(lo + (hi - lo) * t), { s: hh * 0.62, al: 'l', b: 'm', c: light }); }
  // eixos no canto
  const o = [P.x + P.w * 0.08, P.y + P.h * 0.93]; const q = P.w * 0.055;
  [[0, -1.3, cols[N >> 1]], [1.15, -0.16, cols[0]]].forEach(([a, b, col]) => { const e = [o[0] + a * q, o[1] + b * q]; L.push({ k: 'line', p: [o, e], c: light, w: 1.6 * V.W, flat: true }); const l = Math.hypot(a, b); const [ux, uy] = [a / l, b / l]; const g = q * 0.26; L.push({ k: 'poly', p: [[e[0] + ux * g, e[1] + uy * g], [e[0] - uy * g * 0.42, e[1] + ux * g * 0.42], [e[0] + uy * g * 0.42, e[1] - ux * g * 0.42]], c: col, solid: true }); });
  L.push({ k: 'dot', x: o[0] - q * 0.18, y: o[1] - q * 0.2, r: q * 0.15, c: cols[N - 1], solid: true });
}

// ---- massa com etiquetas: cada linha da tabela é um pedaço da mancha, a área é o valor -------------------------------------------------
export function tagmass(L) {
  const S = page(L, { most: 24 });
  if (!S) return;
  const { D, P, k } = S;
  const cols = bright(L).filter((c) => typeof c === 'string');
  const rgb = cols.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const bg = [1, 3, 5].map((i) => parseInt(String(L.ground).slice(i, i + 2), 16));
  const line = tint(onLight(L) ? '#000000' : '#ffffff', L.ground, 0.62);
  const R = clamp(Math.round(L.o.levels), 6, 90);
  const w = P.w * 0.84; const h = Math.min(P.h * 0.86, w * 0.5 * L.o.tall);
  const [x0, y0] = [P.x + (P.w - w) / 2, P.y + (P.h - h) * 0.5];
  // linhas da folha: passam pelas bordas da mancha
  for (const y of [y0 - h * 0.62, y0 - h * 0.4, y0, y0 + h * 0.5, y0 + h, y0 + h * 1.38, y0 + h * 1.72]) if (y > P.y && y < P.y + P.h) L.push({ k: 'rect', x: P.x, y, w: P.w, h: L.u * L.o.weight, c: line, solid: true });
  for (const x of [x0, x0 + w]) L.push({ k: 'rect', x, y: P.y, w: L.u * L.o.weight, h: P.h, c: line, solid: true });
  const n = Math.min(9, D.rows.length);
  const sum = D.rows.slice(0, n).map((_, r) => { let q = 0; for (let c = 0; c < D.cols.length; c++) q += D.at((c + 0.5) / D.cols.length, (r + 0.5) / D.rows.length) ?? 0; return q / D.cols.length; });
  const big = Math.max(...sum, 1e-6);
  const spot = [[0.24, 0.42], [0.62, 0.2], [0.46, 0.62], [0.74, 0.66], [0.64, 0.5], [0.5, 0.95], [0.36, 0.06], [0.1, 0.86], [0.03, 0.4]];
  const site = spot.slice(0, n).map(([a, b], i) => ({ x: a + 0.05 * (luck(i, 2) - 0.5), y: b, w: 0.05 * (sum[i] / big), kind: [0, 1, 2, 2, 1, 1, 1, 1, 0][i], r: i }));
  const C = R * 2;
  const own = new Int16Array(R * C).fill(-1);
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const [u, v] = [(i + 0.5) / C, (j + 0.5) / R];
    const wob = 0.06 * (luck(j, 7) - 0.5) * L.o.bend;
    if (((u - 0.5 + wob * 0.4) / 0.5) ** 2 + ((v - 0.5) / 0.5) ** 2 > 1) continue;
    let b = 1e9;
    site.forEach((s, q) => { let g = ((u - s.x + wob) * 1.1) ** 2 + ((v - s.y) * 0.82) ** 2 - s.w; if (q === 3) { const a = Math.atan2(v - 0.42, u - 0.55 + wob); const d = Math.abs(Math.hypot((u - 0.55 + wob * 0.6) * 0.92, (v - 0.42) * 0.86) - 0.37); g = a > -0.35 && a < 2.7 ? d * d * 1.5 - 0.012 - s.w * 0.5 : 9; } if (g < b) (b = g), (own[j * C + i] = q); });
  }
  const mv = L.t == null ? 0 : L.t;
  const fill = (d, W, H) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const j = (y * W + x) * 4; const [i, r] = [Math.floor((x / W) * C), Math.floor((y / H) * R)]; const q = own[r * C + i];
      let c = bg;
      if (q >= 0) {
        const s = site[q]; const u = x / W; const A = rgb[q % rgb.length]; const B = rgb[(q + 1) % rgb.length]; const E = rgb[(q + 3) % rgb.length];
        const v = D.at(clamp((u - s.x) * 1.6 + 0.5, 0, 0.999), (s.r + 0.5) / D.rows.length, true) ?? 0;
        if (s.kind === 0) { const t = ease(clamp((u - s.x + 0.16) * 2.4 + (v - 0.5) * 0.5, 0, 1)); c = [0, 1, 2].map((e) => mix(A[e], B[e], t)); }
        else if (s.kind === 1) { // riscos: cada fileira com o próprio degradê
          const a = luck(r, 3) * 6 + mv * TAU; const t = 0.5 + 0.5 * Math.sin(u * (7 + 6 * luck(r, 5)) + a); const g = 0.5 + 0.5 * Math.sin(u * 11 + a * 1.7 + v * 3); c = [0, 1, 2].map((e) => mix(mix(A[e], B[e], t), mix(E[e], 255, 0.35), g * g * 0.7)); }
        else c = [0, 1, 2].map((e) => A[e] * 0.94 + B[e] * 0.06);
      }
      d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
    }
  };
  L.push({ k: 'field', x: x0, y: y0, w, h, px: Math.max(640, C * 6), fill, ramp: cols });
  // placas com o nome e quadradinhos no ponto
  const s = P.w * 0.0185 * L.o.zoom;
  site.forEach((q, i) => {
    const t = tell(L, D, i, 0);
    const [cx, cy] = [x0 + q.x * w, y0 + q.y * h];
    const b = s * 1.15;
    for (const [ox, oy] of [[-0.06, 0.13], [0.09, -0.12]]) L.push({ k: 'line', p: [[0, 0], [b * 0.8, 0], [b * 0.8, b * 1.1], [0, b * 1.1], [0, 0]].map(([a, e]) => [cx + ox * w + a, cy + oy * h + e]), c: '#ffffff', w: 1.3 * L.u * L.o.weight, sharp: true, ...t });
    if (L.o.axis === false) return;
    const name = k.fit(D.rows[i] || '', w * 0.26, s);
    const wide = L.measure(name, s, 500);
    L.push({ k: 'rect', x: cx - wide / 2 - s * 0.7, y: cy - s * 0.95, w: wide + s * 1.4, h: s * 1.9, c: '#000000', solid: true, ...t });
    k.text(cx, cy, name, { s, al: 'c', b: 'm', c: '#ffffff', ...t });
  });
}

// ---- cortinas de luz: cada linha da tabela é um facho que desce até as ondas, com o nome pendurado ------------------------------------
export function curtains(L) {
  const S = page(L, { most: 90 });
  if (!S) return;
  const { D, P, k } = S;
  const cols = bright(L).filter((c) => typeof c === 'string');
  const rgb = cols.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const bg = [1, 3, 5].map((i) => parseInt(String(L.ground).slice(i, i + 2), 16));
  const [sky, beam, hot, pale] = [0, 1, 2, 3].map((i) => rgb[i % rgb.length]);
  const N = clamp(Math.round(L.o.rills), 3, 60);
  const T = L.t == null ? 0 : L.t;
  const base = 0.8;
  const list = Array.from({ length: N }, (_, i) => {
    const [r, c] = [Math.floor((i / N) * D.R), i % D.C];
    const v = D.get(r, c) ?? 0;
    const x = 0.02 + 0.97 * clamp((i + 0.9 * luck(i, 3)) / N, 0, 1);
    return { r, c, v, x, y: base - (0.1 + 0.42 * v * (0.55 + 0.45 * Math.sin(Math.PI * clamp((x - 0.1) * 1.05, 0, 1)))) * L.o.tall, w: 0.018 + 0.05 * luck(i, 5) };
  });
  // as ondas: uma por coluna, a altura segue o valor
  const W = clamp(Math.round(L.o.levels), 2, 40);
  const wy = (q, u) => (q % 3 ? base - 0.09 + 0.1 * u + 0.035 * (q / W) * (1 + 1.6 * u) - 0.03 * Math.sin(u * 5 + q * 0.4) : 0.985 - 0.012 * q * u - (0.1 + 0.05 * (q / W)) * Math.sin(Math.PI * clamp(u * 0.92, 0, 1)) ** 0.7) + 0.05 * (0.5 - (D.at(clamp(u, 0, 0.999), (q + 0.5) / W, true) ?? 0)) + 0.006 * Math.sin(u * 19 + q * 2 + T * TAU);
  const fill = (d, w, h) => {
    const buf = new Float32Array(w * h * 3);
    const add = (x, y, c, a) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const j = (y * w + x) * 3; buf[j] += c[0] * a; buf[j + 1] += c[1] * a; buf[j + 2] += c[2] * a; };
    const top = Math.round(0.51 * h);
    // o céu por cima, e uma penumbra com listras de tubo
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 3; const q = y / h;
      const s = 0.62 * (1 - 0.45 * clamp(q * 1.6, 0, 1)) * (1 - ease(clamp((q - 0.49) * 24, 0, 1))) * L.o.sheer;
      const g = 0.9 + 0.1 * luck(x * 3 + y * 977, 1);
      for (let e = 0; e < 3; e++) buf[j + e] = (bg[e] + (sky[e] - bg[e]) * s) * g + (y > top && y % 3 === 0 ? 2.5 : 0);
    }
    for (const b of list) {
      const [x0, x1] = [Math.floor(b.x * w), Math.ceil((b.x + b.w * L.o.weight * 1.6) * w)];
      const y0 = Math.floor(b.y * h);
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / Math.max(1, x1 - x0);
        const end = wy(W * 0.3, x / w) * h;
        for (let y = y0; y < end; y++) { const t = (y - y0) / Math.max(1, end - y0); const a = (1 - u) ** 1.5 * (0.2 + 0.8 * t ** 0.9) * (0.75 + 0.25 * luck(x + 7 * b.r, 3)); add(x, y, beam, a * 0.95); add(x, y, pale, a * t * t * 0.55); }
      }
    }
    for (let q = 0; q < W; q++) {
      const amp = 0.5 + 0.7 * luck(q, 4);
      const fat = (0.004 + 0.012 * luck(q, 6)) * h * L.o.weight;
      const c = q % 5 === 1 ? hot : q % 3 === 0 ? beam : pale;
      for (let x = 0; x < w; x++) { const y = wy(q, x / w) * h; for (let e = -Math.ceil(fat * 3); e <= fat * 3; e++) { const a = Math.exp(-((e / fat) ** 2)); add(x, Math.round(y + e), c, (a * amp * 5.5) / (W + 6)); if (Math.abs(e) <= 1) add(x, Math.round(y + e), hot, 0.42 * amp); } }
    }
    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { const n = (luck(i, 9) - 0.5) * 13; for (let e = 0; e < 3; e++) { const v = buf[j + e]; d[i + e] = clamp(255 * (1 - Math.exp(-v / 190)) * 1.35 + n, 0, 255); } d[i + 3] = 255; }
  };
  L.push({ k: 'field', x: P.x, y: P.y, w: P.w, h: P.h, px: 900, fill, ramp: cols });
  if (L.o.axis === false) return;
  const s = P.h * 0.0165 * L.o.zoom;
  const ink = hex(L, 2);
  const say2 = (x, y, t, tip, z = s) => k.text(x, y, t, { s: z, al: 'l', b: 'm', c: ink, w: 700, ...tip });
  list.forEach((b, i) => {
    const tip = tell(L, D, b.r, b.c);
    const [x, y] = [P.x + b.x * P.w, P.y + b.y * P.h];
    L.push({ k: 'rect', x, y: y - s * 0.12, w: s * 0.6, h: s * 0.2, c: ink, solid: true, ...tip });
    L.push({ k: 'rect', x, y: y - s * 0.12, w: s * 0.2, h: s * 0.6, c: ink, solid: true, ...tip });
    if (i % 2 === 0 || b.v > 0.6) say2(x + s * 0.7, y + s * 0.3, k.fit(D.rows[b.r] || '', P.w * 0.16, s), tip);
    // valores soltos na altura das ondas
    const u = luck(i, 12); const yy = P.y + P.h * (base + 0.01 - 0.2 * luck(i, 13) * (1 - Math.abs(u - 0.4)));
    say2(P.x + u * P.w * 0.95, yy, i % 3 ? L.fmt(D.raw[b.r][b.c] ?? 0) : k.fit(String(D.cols[b.c] ?? ''), P.w * 0.14, s), tip, s * 0.86);
  });
  for (let i = 0; i < Math.min(4, D.R); i++) say2(P.x + P.w * 0.135, P.y + P.h * (0.48 + i * 0.021), `${k.fit(D.rows[i] || '', P.w * 0.14, s)} ${L.fmt(D.raw[i][D.C - 1] ?? 0)}`, tell(L, D, i, D.C - 1), s * 1.05);
}

// ---- jardim de dados: cada linha da tabela é uma planta; a altura é o total e as flores são as colunas ----------------------------------
export function wiregarden(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const V = view(L, P, { s: 0.35, cx: 0.46, cy: 0.76, lean: 36, spin: 24, deep: 0.1 });
  const [deep, lila, sun, bud] = [0, 1, 2, 3].map((i) => hex(L, i));
  const hot = L.n > 4 || (L.colors?.length || 0) > 4 ? hex(L, 4) : '#e84820';
  const light = onLight(L) ? '#141414' : '#e8e8e8';
  const G = clamp(Math.round(L.o.levels), 4, 40);
  for (let i = 0; i <= G; i++) { const q = (i / G) * 2 - 1; V.line([[q, -1, 0], [q, 1, 0]], light, 0.8, { see: 0.62 }); V.line([[-1, q, 0], [1, q, 0]], light, 0.8, { see: 0.62 }); }
  const H = 1.55 * L.o.tall;
  // caixas de arame: as maiores colunas, uma dentro da outra
  const boxes = Math.min(5, D.C);
  for (let i = 0; i < 9; i++) V.ring([[-0.5, -0.5, i * 0.035], [-0.12, -0.5, i * 0.035], [-0.12, -0.12, i * 0.035], [-0.5, -0.12, i * 0.035]], light, 0.7, { see: 0.5 });
  for (let i = 0; i < boxes; i++) { const v = D.at((i + 0.5) / boxes, 0.5) ?? 0; const r = 0.44 - i * 0.082; const z = i * 0.25 * H * 0.7; V.box(-r + 0.04, -r - 0.1, z, r + 0.04, r - 0.1, z + (0.16 + 0.3 * v) * H, light, 0.9, { see: 0.6, ...tell(L, D, 0, Math.floor(((i + 0.5) / boxes) * D.C)) }); }
  const dot = (p, r, c, tip) => { const [x, y] = V.go(...p); L.push({ k: 'dot', x, y, r: r * V.W, c, solid: true, ...tip }); };
  // raízes: feixe no chão, uma por casa da tabela
  const R = clamp(Math.round(L.o.rills), 10, 400);
  for (let i = 0; i < R; i++) {
    const [r, c] = [i % D.R, Math.floor(luck(i, 9) * D.C)];
    const v = D.get(r, c) ?? 0; const tip = tell(L, D, r, c);
    let [x, y, z] = [0.1 * (luck(i, 1) - 0.5), 0.1 * (luck(i, 2) - 0.5) - 0.02, 0.06 + 0.42 * luck(i, 3) * luck(i, 4)];
    let a = luck(i, 5) * TAU; const pts = [[x, y, z]]; const n = 8 + Math.round(20 * v);
    for (let e = 0; e < n; e++) { a += (luck(i * 31 + e, 6) - 0.5) * 1.3; x += 0.022 * Math.cos(a); y += 0.022 * Math.sin(a); z = Math.max(0, z + 0.03 * (luck(i * 17 + e, 7) - 0.62)); pts.push([x, y, z]); }
    const warm = luck(i, 8) > 0.93;
    V.line(pts, warm ? hot : tint(deep, lila, luck(i, 10)), warm ? 1.3 : 0.9, { see: 0.85, ...tip });
    if (v > 0.55 && i % 4 === 0) dot(pts.at(-1), 1.5, i % 3 ? bud : hot, tip);
  }
  // plantas
  const sum = D.rows.map((_, r) => { let q = 0; for (let c = 0; c < D.C; c++) q += D.get(r, c) ?? 0; return q / D.C; });
  const big = Math.max(...sum, 1e-6);
  const M = Math.min(clamp(Math.round(L.o.pieces), 1, 24), D.R);
  for (let i = 0; i < M; i++) {
    const r = i; const v = sum[r] / big; const kind = i % 4; const tip0 = tell(L, D, r, D.C - 1);
    const a0 = i * 2.4 + 0.6; const far = i === 0 ? 0.05 : 0.2 + 0.55 * luck(i, 21);
    const [bx, by] = [far * Math.cos(a0) * (i > 4 ? 1.1 : 0.45), far * Math.sin(a0) * (i > 4 ? 1.1 : 0.45)];
    const h = (i > 4 ? 0.22 + 0.2 * v : 0.5 + 0.55 * v) * H * (i === 0 ? 1.12 : 0.85 + 0.2 * luck(i, 22));
    const [lx, ly] = [Math.cos(a0 + 0.4) * 0.4 * (i ? 1 : 0.12), Math.sin(a0 + 0.4) * 0.4 * (i ? 1 : 0.12)];
    const at = (t) => [bx + lx * t ** 1.8 + 0.012 * Math.sin(t * 9 + i) + wave(L, i * 0.13) * 0.03 * t * t, by + ly * t ** 1.8, h * t];
    const c = [hot, lila, sun, tint(lila, sun, 0.3)][kind];
    V.line(Array.from({ length: 30 }, (_, e) => at(e / 29)), c, 1.9, tip0);
    const tip = at(1);
    const C = D.C;
    for (let q = 0; q < Math.max(C, 5); q++) {
      const cc = q % C; const vv = D.get(r, cc) ?? 0; const T = tell(L, D, r, cc); const b = kind === 2 ? a0 + (q % 2 ? 0.9 : -0.9) + luck(q, i) : (q / Math.max(C, 5)) * TAU + i;
      if (kind === 0) { // estrela no topo
        for (let e = 0; e < 5; e++) { const g = b + e * 0.25; const l = 0.05 + 0.1 * vv; V.line([tip, [tip[0] + l * Math.cos(g), tip[1] + l * Math.sin(g), tip[2] + l * (luck(q * 5 + e, 3) - 0.35)]], e % 3 ? hot : sun, 1, T); }
      } else if (kind === 1) { // guarda-chuva de florzinhas
        const l = 0.08 + 0.13 * vv; const end = [tip[0] + l * Math.cos(b), tip[1] + l * Math.sin(b), tip[2] + 0.1]; V.line([tip, [mix(tip[0], end[0], 0.6), mix(tip[1], end[1], 0.6), tip[2] + 0.075], end], c, 1.1, T);
        for (let e = 0; e < 9; e++) { const g = e * 0.7; const f = [end[0] + 0.045 * Math.cos(g), end[1] + 0.045 * Math.sin(g), end[2] + 0.035]; V.line([end, f], c, 0.8, T); dot(f, 1.4, e % 4 ? c : light, T); }
      } else if (kind === 2) { // galho com botões
        const t = 0.45 + 0.55 * (q / Math.max(C, 5)); const s0 = at(t); const l = 0.1 + 0.16 * vv; const end = [s0[0] + l * Math.cos(b), s0[1] + l * Math.sin(b), s0[2] + l * 0.9]; V.line([s0, [mix(s0[0], end[0], 0.5), mix(s0[1], end[1], 0.5), s0[2] + l * 0.3], end], c, 1.2, T);
        for (let e = 0; e < 4; e++) { const f = [end[0] + 0.05 * Math.cos(e * 1.7 + q), end[1] + 0.05 * Math.sin(e * 1.7 + q), end[2] + 0.03 * e]; V.line([end, f], c, 0.8, T); dot(f, 2 + 3.2 * vv, bud, T); }
      } else { // espiga
        for (let e = 0; e < 7; e++) { const t = 0.35 + 0.65 * ((q + e / 7) / Math.max(C, 5)); const s0 = at(Math.min(1, t)); const l = 0.02 + 0.06 * vv * (1.2 - t); V.line([s0, [s0[0] + l * Math.cos(b + e * 2.4), s0[1] + l * Math.sin(b + e * 2.4), s0[2] + l]], c, 1, T); dot([s0[0] + l * Math.cos(b + e * 2.4), s0[1] + l * Math.sin(b + e * 2.4), s0[2] + l], 1.2, light, T); }
      }
    }
  }
  if (L.o.axis === false) return;
  // régua da altura com os valores, e a lista das plantas
  const s = P.w * 0.0145 * L.o.zoom;
  const [x, y0, y1] = [P.x + P.w * 0.8, P.y + P.h * 0.075, P.y + P.h * 0.985];
  L.push({ k: 'rect', x: P.x + P.w * 0.012, y: y0 - s * 1.2, w: P.w * 0.976, h: L.u * 0.8, c: light, solid: true, see: 0.7 });
  L.push({ k: 'rect', x, y: y0, w: L.u * 0.9, h: y1 - y0, c: light, solid: true, see: 0.8 });
  for (let i = 0; i <= 57; i++) { const y = mix(y0, y1, i / 57); const big2 = i % 3 === 0; L.push({ k: 'rect', x: x - (big2 ? s * 0.7 : s * 0.35), y, w: big2 ? s * 0.7 : s * 0.35, h: L.u * 0.8, c: light, solid: true, see: 0.8 }); if (big2) k.text(x - s, y, L.fmt(D.lo + (D.hi - D.lo) * (1 - i / 57)), { s: s * 0.82, al: 'r', b: 'm', c: light, see: 0.85 }); }
  const lx = x + s * 1.1;
  for (let i = 0; i < Math.min(M, 10); i++) { const y = y0 + (i + 0.7) * s * 1.45; const c = [hot, lila, sun, tint(lila, sun, 0.3)][i % 4]; L.push({ k: 'rect', x: lx, y: y - s * 0.3, w: s * 0.6, h: s * 0.6, c, solid: true, ...tell(L, D, i, D.C - 1) }); k.text(lx + s * 1.1, y, k.fit(D.rows[i] || '', P.x + P.w - lx - s * 1.4, s), { s, al: 'l', b: 'm', c: light, ...tell(L, D, i, D.C - 1) }); }
  k.text(P.x + P.w * 0.012, y0 - s * 2.1, k.fit(String(D.cols[D.C - 1] ?? ''), P.w * 0.4, s), { s, al: 'l', b: 'm', c: light });
  k.text(P.x + P.w * 0.988, y0 - s * 2.1, `${D.R} x ${D.C}`, { s, al: 'r', b: 'm', c: light });
}

// ---- malha com número: o chão é a tabela com o valor escrito em cada nó; atrás, as curvas de cada linha projetadas ----------------------
export function digitmesh(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const V = view(L, P, { s: 0.32, cx: 0.5, cy: 0.71, lean: 30, spin: 54 });
  const [net, orb, frame] = [0, 1, 2].map((i) => hex(L, i));
  const light = onLight(L) ? '#101010' : '#ffffff';
  const G = clamp(Math.round(L.o.rills), 6, 40);
  const H = (u, v) => (0.1 * Math.sin(u * 8 + v * 3 + wave(L) * 0.5) + 0.09 * Math.cos(v * 9 - u * 4) + 0.22 * ((D.at(u, v, true) ?? 0) - 0.5)) * L.o.tall;
  const at = (i, j) => { const [u, v] = [i / G, j / G]; return [u * 1.9 - 0.9 + 0.012 * (luck(i * 7 + j, 1) - 0.5), v * 1.9 - 0.95, H(u, v) - 0.08]; };
  // tela atrás: moldura e curvas em pontinho
  const Z = 0.98;
  const wall = (a, b) => [-1.12, 1.02 - a * 2.3, 0.02 + b * Z];
  V.ring([wall(-0.02, 0), wall(1.02, 0), wall(1.02, 1), wall(-0.02, 1)], frame, 1.4, { see: 0.7 });
  V.line([wall(0.5, 0), wall(0.5, 1)], frame, 1.4, { see: 0.7 });
  const K = Math.min(clamp(Math.round(L.o.levels), 1, 12), Math.max(D.R, 2));
  const nodes = [0, 0.27, 0.52, 0.77, 1];
  const curve = (q, u) => { const v = D.at(clamp(u, 0, 0.999), (q + 0.5) / K, true) ?? 0; const e = Math.abs(Math.sin(u * Math.PI * 4)); return 0.5 + (0.13 + 0.26 * v) * e * Math.sin((q / K) * TAU + 0.6) + 0.13 * Math.sin(u * TAU - 0.9); };
  for (let q = 0; q < K; q++) {
    const r = Math.min(D.R - 1, Math.floor(((q + 0.5) / K) * D.R));
    const pts = Array.from({ length: 200 }, (_, e) => { const u = e / 199; return V.go(...wall(u, curve(q, u))); });
    const N = 150;
    for (let e = 0; e < N; e++) { if (luck(e >> 3, q) < 0.2) continue; const [x, y] = pts[Math.floor((e / N) * 199)]; L.push({ k: 'dot', x, y, r: 2.5 * V.W, c: orb, solid: true, ...tell(L, D, r, Math.min(D.C - 1, Math.floor((e / N) * D.C))) }); }
  }
  // cruzes de quadradinhos que seguem as curvas
  nodes.slice(0, -1).forEach((u0, a) => {
    for (const way of [-1, 1]) {
      const rails = [[], []];
      for (let e = 0; e < 11; e++) { const t = e / 10 - 0.5; const c = 0.5 + 0.13 * Math.sin((u0 + 0.13) * TAU - 0.9); for (const o of [0, 1]) { const p = wall(u0 + 0.13 + t * 0.16 * way + (o - 0.5) * 0.028, c + t * 0.62 + (o - 0.5) * -0.05 * way); rails[o].push(p); const [x, y] = V.go(...p); const s = 7.5 * V.W; const v = D.at((a + e / 11) / 4, o / 2 + 0.25) ?? 0; if (v > 0.12 || e % 2) L.push({ k: 'line', p: [[x - s * 0.5, y - s * 0.8], [x + s * 0.5, y - s * 0.4], [x + s * 0.5, y + s * 0.8], [x - s * 0.5, y + s * 0.4], [x - s * 0.5, y - s * 0.8]], c: light, w: 1.9 * V.W, sharp: true, ...tell(L, D, ...D.near((a + e / 11) / 4, o / 2 + 0.25)) }); } }
      for (let e = 0; e < 10; e++) { V.line([rails[0][e], rails[1][e + 1]], net, 1.7); V.line([rails[1][e], rails[0][e + 1]], net, 1.7); }
    }
  });
  // chão: a malha e o número de cada nó, de 0 a 9
  for (let j = 0; j <= G; j++) { V.line(Array.from({ length: G + 1 }, (_, i) => at(i, j)), net, 1.8); V.line(Array.from({ length: G + 1 }, (_, i) => at(j, i)), net, 1.8); }
  const s = V.S * (2 / G) * 0.42 * L.o.zoom;
  if (L.o.axis !== false) for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const [u, v] = [i / G, j / G]; const [x, y] = V.go(...at(i, j)); const d = Math.min(9, Math.floor((D.at(Math.min(u, 0.999), Math.min(v, 0.999)) ?? 0) * 10)); k.text(x, y - s * 0.3, String(d), { s, al: 'c', b: 'm', c: light, w: 700, ...tell(L, D, ...D.near(Math.min(u, 0.999), Math.min(v, 0.999))) }); }
  // figuras soltas: uma por coluna, cada uma com a sua volta
  const n = Math.min(7, D.C);
  for (let i = 0; i < n; i++) {
    const v = D.at((i + 0.5) / n, 0.5) ?? 0; const tip = tell(L, D, 0, Math.floor(((i + 0.5) / n) * D.C));
    const [cx, cy] = [-0.62 + 0.42 * (i >> 1), -1.42 - 0.4 * (i % 2)]; const r = 0.12 + 0.06 * v; const [p, q] = [1 + (i % 3), 2 + ((i * 2) % 3)];
    V.line(Array.from({ length: 140 }, (_, e) => { const a = (e / 139) * TAU; return [cx + r * Math.sin(p * a + v * 2 + wave(L) * 0.4), cy + r * Math.sin(q * a), 0]; }), orb, 2.1, tip);
  }
}

// ---- circuito: chips com vidro em degradê ligados por fios; o tamanho e a cor saem da tabela --------------------------------------------
export function chipboard(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const [cold, hot, pale] = [0, 1, 2].map((i) => hex(L, i));
  const light = onLight(L) ? '#101418' : '#ffffff';
  const u = P.w / 100;
  const [cx, Y] = [P.x + P.w / 2, (q) => P.y + P.h * q];
  const dark = tint('#0a0e14', L.ground, 0.3);
  const w = L.u * L.o.weight;
  const rect = (x, y, a, b, c, more) => L.push({ k: 'rect', x, y, w: a, h: b, c, solid: true, ...more });
  // chuva de letrinha nas bordas: os dígitos da tabela
  const dig = D.raw.flat().filter((v) => v != null).map((v) => L.fmt(v).replace(/\D/g, '')).join('') || '0';
  const cells = Math.floor(P.h / (u * 1.25));
  if (L.o.axis !== false) for (let c = 0; c < 26; c++) { const x = c < 13 ? c * 1.1 + 1 : 99 - (c - 13) * 1.1; for (let r = 0; r < cells; r++) { if (luck(c * 91 + r, 3) < 0.42 + 0.045 * (c % 13)) continue; k.text(P.x + x * u, P.y + (r + 0.5) * u * 1.25, dig[(c * 37 + r * 3) % dig.length], { s: u * 0.95, al: 'c', b: 'm', c: tint(cold, L.ground, 0.25 + 0.6 * luck(r, c)) }); } }
  // colunas de peças: 3 torres, simétricas e com tamanho do valor
  const parts = [];
  const N = clamp(Math.round(L.o.levels), 3, 14);
  for (let i = 0; i < N; i++) {
    const y = 0.07 + 0.86 * (i / N);
    const r = Math.min(D.R - 1, Math.floor((i / N) * D.R));
    const big = 0.7 + 0.6 * (D.at(0.5, (i + 0.5) / N) ?? 0);
    parts.push({ x: 50, y, w: 13, h: (0.7 / N) * big * 1.1, r, c: D.C >> 1, core: true });
    if (i % 4 === 3) continue;
    for (const s of [-1, 1]) { const c = s < 0 ? 0 : D.C - 1; const v = D.get(r, c) ?? 0; const a = 9 + 6 * v; parts.push({ x: 50 + s * (8.6 + a / 2), y: y + 0.012 * s, w: a, h: (0.72 / N) * (0.75 + 0.5 * v), r, c, s }); if (luck(i, 5 + s) > 0.45) { const c2 = Math.floor(D.C * (s < 0 ? 0.25 : 0.7)); const v2 = D.get(r, c2) ?? 0; parts.push({ x: 50 + s * (10.6 + a + 4), y: y + 0.02, w: 6 + 3 * v2, h: (0.6 / N) * (0.8 + 0.6 * v2), r, c: c2, s, out: true }); } }
  }
  // fios que saem dos chips, dão a volta por fora e voltam
  const loops = clamp(Math.round(L.o.rills), 2, 40);
  for (let i = 0; i < loops; i++) {
    const s = i % 2 ? 1 : -1; const q = i >> 1; const v = D.at((i + 0.5) / loops, luck(i, 2)) ?? 0;
    const low = i % 4 > 1 ? 1 : 0; const [ya, yb] = low ? [0.5 - 0.008 * q, 0.8 + 0.011 * q] : [0.075 - 0.006 * q, 0.3 + 0.011 * q];
    const [x0, x1] = [50 + s * (15 + q * 0.95), 50 + s * (Math.min(42, 29 + q * 1.15))];
    const rad = 2.4;
    const pts = [[x0, ya + 0.05], [x0, ya + 0.012], [x0 + s * rad * 0.4, ya], [x1 - s * rad, ya], [x1 - s * 0.6, ya + 0.004], [x1, ya + 0.02], [x1, yb - 0.02], [x1 - s * 0.6, yb - 0.004], [x1 - s * rad, yb], [x0 + s * 4, yb]].map(([a, b]) => [P.x + a * u, Y(b)]);
    L.push({ k: 'line', p: pts, c: (i % 3 === 0 ? hot : i % 3 === 1 ? cold : tint(cold, pale, 0.4)), w: (1 + 1.1 * v) * w, ...tell(L, D, ...D.near((i + 0.5) / loops, luck(i, 2))) });
  }
  // espinha: feixe vertical entre as torres
  for (let i = 0; i < 9; i++) { const x = cx + (i - 4) * u * 0.9; L.push({ k: 'line', p: [[x, Y(0.02)], [x, Y(0.95)]], c: i % 3 === 0 ? hot : i % 3 === 1 ? cold : tint(pale, L.ground, 0.4), w: 0.9 * w, flat: true, see: 0.8 }); }
  // ligações deitadas entre as torres
  for (let i = 0; i < N * 5; i++) { const y = Y(0.05 + 0.9 * luck(i, 31)); const s = i % 2 ? 1 : -1; const a = 4 + 5 * luck(i, 32); const b = 12 + 22 * luck(i, 33); const c = i % 3 === 0 ? hot : i % 3 === 1 ? cold : tint(cold, pale, 0.5); L.push({ k: 'line', p: [[cx + s * a * u, y], [cx + s * b * u, y], [cx + s * (b + 1.2) * u, y + u * 1.2], [cx + s * (b + 1.2) * u, y + u * (3 + 8 * luck(i, 34))]], c, w: 0.9 * w, see: 0.75, ...tell(L, D, ...D.near(luck(i, 33), luck(i, 31))) }); if (i % 4 === 0) rect(cx + s * (a + b) * 0.5 * u, y - u * 0.35, u * 1.8, u * 0.7, tint(c, light, 0.3)); }
  for (const p of parts) {
    const tip = tell(L, D, p.r, p.c); const v = D.get(p.r, p.c) ?? 0;
    const [W, H] = [p.w * u, p.h * P.h]; const [x, y] = [P.x + p.x * u - W / 2, Y(p.y)];
    // perninhas com ponta acesa
    const pin = u * 0.95; const n = Math.max(3, Math.round(W / (u * 1.15))); const m = Math.max(2, Math.round(H / (u * 1.15)));
    for (let i = 0; i < n; i++) { const a = x + ((i + 0.5) / n) * W; for (const [b, d] of [[y, -1], [y + H, 1]]) { rect(a - 0.6 * w, d < 0 ? b - pin : b, 1.2 * w, pin, i % 3 ? tint(cold, pale, 0.3) : hot, { see: 0.85 }); rect(a - 1.7 * w, b + d * pin - 1.7 * w, 3.4 * w, 3.4 * w, i % 4 ? light : tint(hot, light, 0.35)); } }
    for (let i = 0; i < m; i++) { const b = y + ((i + 0.5) / m) * H; for (const [a, d] of [[x, -1], [x + W, 1]]) { rect(d < 0 ? a - pin : a, b - 0.6 * w, pin, 1.2 * w, i % 3 ? tint(cold, pale, 0.3) : hot, { see: 0.85 }); rect(a + d * pin - 1.7 * w, b - 1.7 * w, 3.4 * w, 3.4 * w, i % 4 ? light : tint(hot, light, 0.35)); } }
    rect(x, y, W, H, dark, tip);
    const glass = (gx, gy, gw, gh, a, b, seed) => { const g = 14; for (let e = 0; e < g; e++) rect(gx, gy + (gh * e) / g, gw, gh / g + 0.7, tint(a, b, ease(e / (g - 1))), tip); void seed; };
    if (p.core) { // núcleo: tampa de vidro e a sigla da linha
      const t = 0.18 + 0.55 * v; if (p.r % 2) glass(x, y + H * (1 - t), W, H * t, v > 0.55 ? hot : tint(cold, pale, 0.65), v > 0.55 ? pale : dark, 1);
      if (L.o.axis !== false) { const s = u * 1.5 * L.o.zoom; k.text(x + W / 2, y + H * 0.3, k.fit(D.rows[p.r] || '', W * 0.9, s), { s, al: 'c', b: 'm', c: tint(cold, light, 0.55), w: 500, ...tip }); }
    } else { // vidro partido em quatro, quente onde o valor é alto
      const kx = 0.3 + 0.4 * luck(p.r, 7 + p.s); const ky = 0.35 + 0.3 * v; const q = [[0, 0, kx, ky], [kx, 0, 1 - kx, ky], [0, ky, kx, 1 - ky], [kx, ky, 1 - kx, 1 - ky]];
      q.forEach(([a, b, e, f], i) => { if (luck(p.r * 7 + i, 13 + p.s + p.c) > 0.66) return; const z = clamp(v + 0.55 * (luck(p.r * 5 + i, 9 + p.s) - 0.5), 0, 1); const c = z > 0.55 ? tint(hot, pale, 0.25 * luck(i, p.r)) : z > 0.3 ? tint(pale, light, 0.2) : cold; glass(x + a * W, y + b * H, e * W, f * H, c, tint(z > 0.55 ? pale : tint(cold, dark, 0.55), dark, 0.1 + 0.5 * luck(i + 3, p.r)), i); });
      const gx = Math.max(2, Math.round(W / (u * 2))); const gy = Math.max(2, Math.round(H / (u * 1.6)));
      for (let i = 0; i < gx; i++) for (let j = 0; j < gy; j++) rect(x + ((i + 0.5) / gx) * W - 1.3 * w, y + ((j + 0.5) / gy) * H - 1.3 * w, 2.6 * w, 2.6 * w, (i + j) % 3 ? tint(light, hot, 0.2) : light);
    }
  }
  // gotas de vidro nas torres do meio
  for (const [q, z] of [[0.5, 0.1], [0.93, 0.1]]) { const v = D.at(0.5, q) ?? 0; const R = u * (5 + 2.6 * v); const g = 26; for (let e = 0; e < g; e++) { const t = e / (g - 1); const hw = t < 0.35 ? R : R * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2)); const y = Y(q) - R + e * ((R * 2) / g); rect(cx - hw, y, hw * 2, (R * 2) / g + 0.7, tint(t < 0.5 ? tint(cold, pale, 0.5 + t) : tint(pale, cold, 0.4), dark, 0.25 + 0.35 * t), { see: 0.85, ...tell(L, D, ...D.near(0.5, Math.min(q, 0.99))) }); } rect(cx - w * 1.5, Y(q) - R * 0.8, w * 3, R * 1.6, light); void z; }
}
