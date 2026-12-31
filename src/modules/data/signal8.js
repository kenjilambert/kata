// Cartazes de dado, segunda parte: grade de faixas, linhas cruzadas, camadas
// comprimidas, ilhas em curva de nível, horizonte, campo medido, estrelas em
// retícula e o tampo com colunas de pixel. Tudo sai da tabela.
import { contour } from './layouts.js';
import { tell } from './art.js';
import { TAU, clamp, mix, luck, wave, sheet, quad } from './signal.js';
import { hex, full, tint, ease, rough, scale, cutLine, whole } from './signal7.js';

const solid = { solid: true };
/** A tabela em malha, ocupando a folha toda quando não tem título. */
export function page(L, more = {}) {
  const S = sheet(L, { left: false, foot: false, ...more });
  if (!S) return null;
  if (L.bleed) S.P = { ...L.bleed };
  else if (L.P.y < L.H * 0.09 && L.P.y + L.P.h > L.H * 0.91) S.P = { x: 0, y: 0, w: L.W, h: L.H };
  return S;
}
const bright = (L) => [...(L.colors || [])];
/** Matriz de 4×4 pra misturar duas cores em pontinho. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// ---- grade de faixas: linhas e colunas da tabela viram faixas; a grossura é o valor -------------------------------------------------
export function plaidgrid(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const R = clamp(Math.round(L.o.levels), 1, 20);
  const C = clamp(Math.round(L.o.rills), 1, 30);
  const [gw, gh] = [P.w / C, P.h / R];
  const g = Math.min(gw, gh);
  const val = (c, r) => D.at((c + 0.5) / C, (r + 0.5) / R) ?? 0;
  const N = L.palette?.length || L.n;
  const mean = (n, f) => { let s = 0; for (let i = 0; i < n; i++) s += f(i); return s / n; };
  const ys = Array.from({ length: R }, (_, r) => ({ at: P.y + (r + 0.42 + 0.26 * (luck(r, 3) - 0.5) * L.o.bend) * gh, t: g * L.o.weight * (0.1 + 0.2 * mean(C, (c) => val(c, r))) }));
  const xs = Array.from({ length: C }, (_, c) => ({ at: P.x + (c + 0.42 + 0.26 * (luck(c, 9) - 0.5) * L.o.bend) * gw, t: g * L.o.weight * (0.1 + 0.2 * mean(R, (r) => val(c, r))) }));
  const ink = (a, b, s) => { const v = Math.floor((luck(a * 3 + s, b * 5 + s) * 0.5 + val(clamp(a, 0, C - 1), clamp(b, 0, R - 1)) * 0.5) * N * 1.999); return v >= N ? tint(full(L, v % N), '#ffffff', 0.5) : full(L, v % N); };
  const tip = (c, r) => tell(L, D, ...D.near((clamp(c, 0, C - 1) + 0.5) / C, (clamp(r, 0, R - 1) + 0.5) / R));
  // trecho por trecho: a cor troca em cada cruzamento
  ys.forEach((y, r) => { for (let c = 0; c <= C; c++) { const a = c ? xs[c - 1].at : P.x; const b = c < C ? xs[c].at : P.x + P.w; if (b > a) L.push({ k: 'rect', x: a, y: y.at - y.t / 2, w: b - a, h: y.t, c: ink(c, r, 1), ...solid, from: 'l', o: (c / C) * 0.6, tip: tip(c, r) }); } });
  xs.forEach((x, c) => { for (let r = 0; r <= R; r++) { const a = r ? ys[r - 1].at : P.y; const b = r < R ? ys[r].at : P.y + P.h; if (b > a) L.push({ k: 'rect', x: x.at - x.t / 2, y: a, w: x.t, h: b - a, c: ink(c, r, 2), ...solid, from: 't', o: (r / R) * 0.6, tip: tip(c, r) }); } });
  ys.forEach((y, r) => xs.forEach((x, c) => L.push({ k: 'rect', x: x.at - x.t / 2, y: y.at - y.t / 2, w: x.t, h: y.t, c: ink(c, r, 4), ...solid, from: 'c', o: 0.6, tip: tip(c, r) })));
  if (L.o.axis) ys.forEach((y, r) => { const T = Math.min(k.T, y.t * 0.8); const [rr] = D.near(0.5, (r + 0.5) / R); if (D.rows[rr]) k.text(P.x + T * 0.5, y.at - y.t / 2 - T * 0.4, k.fit(D.rows[rr], gw * 2, T, 700), { s: T, w: 700, c: 'fg' }); });
}

// ---- linhas cruzadas: cada item tem dois traços; um engrossa com o valor e o outro afina -------------------------------------------
export function crosslines(L) {
  const S = whole(L, clamp(Math.round(L.o.pieces), 3, 200), 'up');
  if (!S) return;
  const { P, k, n, names, v } = S;
  const [low, top] = [Math.min(...v), Math.max(...v)];
  const q = v.map((x) => (x - low) / (top - low || 1));
  const [a, b] = [hex(L, 0), hex(L, 1)];
  const both = tint(tint(a, b, 0.5), '#ffffff', 0.62);
  const m = L.o.bend;
  const box = { x: P.x + P.w * m, y: P.y + P.h * m * 1.7, w: P.w * (1 - 2 * m), h: P.h * (1 - 3.4 * m) };
  const step = box.w / n;
  const lap = clamp(L.o.tall, 0, 1);
  const [y1, y2] = [box.y + box.h * (1 - lap) / 2, box.y + box.h * (1 + lap) / 2];
  q.forEach((d, i) => {
    const e = clamp(d + 0.02 * wave(L, i / n), 0, 1);
    const [wa, wb] = [step * 0.66 * L.o.weight * (0.03 + 0.97 * e), step * 0.66 * L.o.weight * (0.03 + 0.97 * (1 - e))];
    const x = box.x + (i + 0.5) * step;
    const more = { ...solid, o: (i / n) * 0.7, tip: S.tip(i) };
    L.push({ k: 'rect', x: x - wa / 2, y: box.y, w: wa, h: y2 - box.y, c: a, from: 't', ...more });
    L.push({ k: 'rect', x: x - wb / 2, y: y1, w: wb, h: box.y + box.h - y1, c: b, from: 'b', ...more });
    const w = Math.min(wa, wb);
    if (lap > 0) L.push({ k: 'rect', x: x - w / 2, y: y1, w, h: y2 - y1, c: both, from: 'c', ...more });
  });
  if (L.o.axis) { const T = k.T * 1.1; k.text(P.x + P.w / 2, box.y - T * 1.6, k.fit(S.f.series[0].name, box.w, T, 500), { s: T, w: 500, al: 'c', c: 'fg' }); k.text(box.x, box.y + box.h + T * 1.6, k.fit(names[0] + ' ' + L.fmt(v[0]), box.w * 0.48, T * 0.8, 500), { s: T * 0.8, w: 500, c: 'fg' }); k.text(box.x + box.w, box.y + box.h + T * 1.6, k.fit(names[n - 1] + ' ' + L.fmt(v[n - 1]), box.w * 0.48, T * 0.8, 500), { s: T * 0.8, w: 500, al: 'r', c: 'fg' }); }
}

// ---- camadas comprimidas: cada coluna é uma pilha de vidro; valor alto abre a camada, baixo aperta ---------------------------------------
const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');
/** As mesmas camadas, só que a luz atravessa as colunas e some no fundo nas pontas. */
function squeezeLight(L, S, { C, M, side, cw, at }) {
  const { D, P, k } = S;
  const [mixIn, fall] = [L.o.density, L.o.tall];
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
  const bg = rgb(ground(L));
  const cols = Array.from({ length: C }, (_, c) => {
    const waist = 0.4 + 0.14 * luck(c, 3);
    const h = Array.from({ length: M }, (_, j) => { const t = (j + 0.5) / M; const v = D.at((c + 0.5) / C, t) ?? 0; return (0.16 + 5 * Math.abs(t - waist) ** (1 + 0.8 * L.o.sheer)) * (0.35 + 1.3 * v) * (1 + 0.1 * wave(L, t + c * 0.3)); });
    const sum = h.reduce((a, b) => a + b, 0);
    let y = -0.06 * luck(c, 5);
    const cut = h.map((z) => { const a = y; y += (z / sum) * 1.12; return [a, y]; });
    const ramp = Array.from({ length: 129 }, (_, i) => rgb(at(c, i / 128)));
    return { cut, ramp, mid: mix(waist, 0.5, 0.6) + 0.12 * (luck(c, 9) - 0.5), span: 0.5 + 0.12 * luck(c, 4) };
  });
  const colour = (c, t, o) => { const q = clamp(t, 0, 1) * 128; const i = Math.min(127, Math.floor(q)); const [a, b] = [cols[c].ramp[i], cols[c].ramp[i + 1]]; for (let e = 0; e < 3; e++) o[e] = a[e] + (b[e] - a[e]) * (q - i); return o; };
  const lit = (c, t) => { const z = cols[c]; const d = Math.abs(t - z.mid) / z.span; return clamp(1.34 - fall * 1.02 * d ** 2.5, 0, 1.12); };
  L.push({ k: 'field', x: P.x, y: P.y, w: P.w, h: P.h, px: 900, solid: true, c: at(0, 0.3), fill: (data, w, h) => {
    const [a, b, z] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const line = (1.3 * L.o.weight * L.u) / P.h;
    for (let j = 0; j < h; j++) {
      const t = (j + 0.5) / h;
      const rowsAt = cols.map((q) => { const i = q.cut.findIndex(([p, r]) => t >= p && t < r); return i < 0 ? [t, t + 0.01] : q.cut[i]; });
      const glow = Array.from({ length: C }, (_, c) => lit(c, t));
      const leak = Array.from({ length: C + 1 }, (_, c) => 0.45 + 0.55 * Math.sin(t * 7.3 + c * 2.1) * Math.sin(t * 3.1 + c));
      for (let i = 0; i < w; i++) {
        const u = (((i + 0.5) / w) * P.w - side) / cw;
        const c = clamp(Math.floor(u), 0, C - 1);
        const inside = u >= 0 && u < C;
        const [y0, y1] = rowsAt[c];
        const f = inside ? clamp((t - y0) / (y1 - y0), 0, 1) : 0.5;
        // cada camada puxa a cor do seu meio, pra a troca aparecer na emenda
        colour(c, mix(t, (y0 + y1) / 2, inside ? 0.45 : 0), a);
        let g = glow[c];
        const x = inside ? u - c : u < 0 ? 0 : 1;
        // a cor da coluna do lado entra pela beira
        const nb = x < 0.5 ? c - 1 : c + 1; const near = x < 0.5 ? x : 1 - x;
        if (inside && nb >= 0 && nb < C) { const m = clamp(mixIn * leak[x < 0.5 ? c : c + 1], 0, 1.5) * 0.74 * Math.exp(-near * near * 9); colour(nb, t, b); for (let e = 0; e < 3; e++) a[e] += (b[e] - a[e]) * m; g += (glow[nb] - g) * m; }
        if (inside && (nb < 0 || nb >= C)) g *= 1 - 0.55 * Math.exp(-near * 9) * (0.4 + 0.6 * leak[nb < 0 ? 0 : C]);
        // luz da camada: clara em cima, funda embaixo
        const top = inside ? Math.exp(-f * 5) * 0.42 : 0; const low = inside ? (1 - f) ** 2 : 1; const shade = inside ? 1 - 0.32 * (1 - low) * f ** 1.6 : 1;
        const out = inside ? 0 : (u < 0 ? -u : u - C); const fade = inside ? 1 : 0.62 * Math.exp(-out * 5.2) * L.o.glow * (0.5 + 0.5 * leak[u < 0 ? 0 : C]);
        const edge = inside && t - y0 < line ? 0.62 : 0;
        const vv = g * shade * fade;
        for (let e = 0; e < 3; e++) { z[e] = a[e] + (255 - a[e]) * (top * 0.7 + edge) * g; z[e] = bg[e] + (z[e] - bg[e]) * clamp(vv, 0, 1); }
        const n = (j * w + i) * 4;
        data[n] = z[0]; data[n + 1] = z[1]; data[n + 2] = z[2]; data[n + 3] = 255;
      }
    }
  } });
  cols.forEach((q, c) => q.cut.forEach(([p, r], j) => { const [y0, y1] = [clamp(p, 0, 1), clamp(r, 0, 1)]; if (y1 - y0 > 0.004) L.push({ k: 'rect', x: P.x + side + c * cw, y: P.y + y0 * P.h, w: cw, h: (y1 - y0) * P.h, c: at(c, (y0 + y1) / 2), ...solid, a: 0.004, see: 0.004, tip: tell(L, D, ...D.near((c + 0.5) / C, (j + 0.5) / M)) }); }));
  if (L.o.axis) for (let c = 0; c < C; c++) for (const s of [0.3, 0.62]) { const [, cc] = D.near((c + 0.5) / C, s); const nm = D.cols[cc] || ''; const T = k.T * 0.62; const y = mix(s, cols[c].mid, 0.3) + 0.12 * (luck(c, s * 10) - 0.5); if (nm && luck(c, 40 + s * 10) > 0.3) k.text(P.x + side + (c + 0.5) * cw, P.y + P.h * y, k.fit(String(nm), cw * 0.8, T, 500), { s: T, w: 500, al: 'c', c: '#ffffff' }); }
}
export function squeeze(L) {
  const S = page(L, { most: 24 });
  if (!S) return;
  const { D, P, k } = S;
  const C = clamp(Math.round(L.o.levels), 1, 16);
  const M = clamp(Math.round(L.o.rills), 3, 60);
  const side = P.w * 0.09 * L.o.bend;
  const cw = (P.w - side * 2) / C;
  const n = L.colors?.length || 1;
  const at = (c, t) => { const s = (c * 0.77 + t * (n - 0.4)) % n; const i = Math.floor(s); return n < 2 ? 0 : tint(L.colors[i], L.colors[(i + 1) % n], ease(s - i)); };
  if (L.o.density > 0) return squeezeLight(L, S, { C, M, side, cw, at });
  // a luz que vaza de cada coluna pra fora
  for (let c = 0; c < C; c++) for (let j = 0; j < 7; j++) { const t = (j + 0.5) / 7; L.push({ k: 'soft', x: P.x + side + (c + 0.5) * cw + (c === 0 ? -1 : c === C - 1 ? 1 : 0) * cw * 0.4, y: P.y + t * P.h, r: cw * 1.15, c: at(c, t), see: 0.55 * L.o.glow, ...solid }); }
  for (let c = 0; c < C; c++) {
    const waist = 0.36 + 0.24 * luck(c, 3);
    const h = Array.from({ length: M }, (_, j) => { const t = (j + 0.5) / M; const v = D.at((c + 0.5) / C, t) ?? 0; return (0.12 + 5 * Math.abs(t - waist) ** (1 + 0.8 * L.o.sheer)) * (0.35 + 1.3 * v) * (1 + 0.1 * wave(L, t + c * 0.3)); });
    const sum = h.reduce((a, b) => a + b, 0);
    const x = P.x + side + c * cw;
    let y = P.y - P.h * 0.04 * luck(c, 5);
    const tall = P.h * 1.08;
    h.forEach((z, j) => {
      const hh = (z / sum) * tall;
      const t = (y - P.y + hh / 2) / P.h;
      const [y0, y1] = [clamp(y, P.y, P.y + P.h), clamp(y + hh, P.y, P.y + P.h)];
      y += hh;
      if (y1 - y0 < 0.3) return;
      const steps = clamp(Math.round((y1 - y0) / (3 * L.u)), 3, 26);
      const tip = tell(L, D, ...D.near((c + 0.5) / C, (j + 0.5) / M));
      for (let e = 0; e < steps; e++) { const f = (e + 0.5) / steps; const base = at(c, clamp(t + (f - 0.5) * (hh / P.h), 0, 1)); L.push({ k: 'rect', x, y: y0 + (e / steps) * (y1 - y0), w: cw, h: (y1 - y0) / steps + 0.6 * L.u, c: f < 0.45 ? tint(base, '#ffffff', 0.34 * (1 - f / 0.45) ** 2) : tint(base, '#000000', 0.3 * ((f - 0.45) / 0.55) ** 2), ...solid, o: (c / C) * 0.4 + t * 0.4, tip }); }
      L.push({ k: 'rect', x, y: y0, w: cw, h: Math.min(1.6 * L.u * L.o.weight, (y1 - y0) * 0.4), c: tint(at(c, t), '#ffffff', 0.72), ...solid, o: t * 0.6 });
    });
    if (L.o.axis) { const [, cc] = D.near((c + 0.5) / C, 0.3); const T = k.T * 0.8; const nm = D.cols[cc] || ''; if (nm) k.text(x + cw / 2, P.y + P.h * (0.2 + 0.4 * luck(c, 8)), k.fit(String(nm), cw * 0.8, T, 500), { s: T, w: 500, al: 'c', c: '#ffffff' }); }
  }
  // borrado macio entre as colunas e nas beiradas
  for (let c = 0; c <= C; c++) for (let j = 0; j < 9; j++) { const t = (j + 0.5) / 9; if (L.o.glow > 0 && luck(c, j) < 0.55) L.push({ k: 'soft', x: P.x + side + c * cw, y: P.y + t * P.h, r: cw * 0.34, c: at(Math.min(C - 1, c), t), see: 0.4 * L.o.glow, ...solid }); }
}

// ---- ilhas: o que passa do nível do mar acende em pontos; embaixo só curva de nível ---------------------------------------------------
export function islands(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const G = clamp(Math.round(Math.sqrt(L.o.pieces)), 30, 130);
  const turn = 0.62 + L.o.bend + 0.03 * wave(L);
  const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
  const size = Math.max(P.w, P.h) * 0.98;
  const [cx, cy] = [P.x + P.w * 0.5, P.y + P.h * 0.4];
  const see = (u, v, z) => { const [a, b] = [u - 0.5, v - 0.5]; const [x, y] = [a * cs - b * sn, a * sn + b * cs]; const deep = 1 / (1.16 - y * 0.72); return [cx + x * size * deep, cy + y * size * 0.74 * deep - z * size * 0.13 * L.o.tall * deep, deep]; };
  const inside = (p) => p[0] >= P.x && p[0] <= P.x + P.w && p[1] >= P.y && p[1] <= P.y + P.h;
  const h = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const [u, v] = [i / (G - 1), j / (G - 1)]; h[j * G + i] = clamp((D.at(u, v, true) ?? 0) * 0.5 + rough(u * 4.6 + 3, v * 4.6 + 7, 5) * 1.3 + rough(u * 17, v * 17, 8) * 0.22 - 0.5, 0, 1); }
  const sea = clamp(L.o.sheer, 0, 0.95);
  // chão quadriculado do cenário
  for (let i = -6; i <= 14; i++) for (const p of [[see(i / 7, -1, -0.25), see(i / 7, 1.6, -0.25)], [see(-1, i / 7, -0.25), see(1.8, i / 7, -0.25)]]) { const c = cutLine(P, p[0], p[1]); if (c) L.push({ k: 'line', flat: true, p: c, w: 0.9 * L.u, c: tint(hex(L, 0), '#ffffff', 0.4), ...solid, see: 0.4 }); }
  // a beirada em camadas
  const edge = (f) => { for (let e = 0; e < 7; e++) { const run = []; for (let i = 0; i <= 80; i++) { const p = f(i / 80); run.push(see(p[0], p[1], p[2] - e * 0.075)); } const low = run.map(([x, y, d]) => [x, y + size * 0.0155 * L.o.tall * d]); const p = [...run, ...low.reverse()].map(([x, y]) => [clamp(x, P.x, P.x + P.w), clamp(y, P.y, P.y + P.h)]); L.push({ k: 'poly', p, c: tint(scale(L, 0.26 - e * 0.04), L.ground, 0.12 + e * 0.1), ...solid, see: 0.95 }); } };
  const top = (i, j) => h[clamp(Math.round(j * (G - 1)), 0, G - 1) * G + clamp(Math.round(i * (G - 1)), 0, G - 1)];
  // mar: curvas de nível
  const lines = clamp(Math.round(L.o.levels), 2, 40);
  for (let i = 1; i < lines; i++) { const t = (i / lines) ** 0.9; for (const loop of contour(h, G, G, t)) { let run = []; const put = () => { if (run.length > 1) L.push({ k: 'line', p: run, w: 1.9 * L.u * L.o.weight, c: scale(L, t < sea ? 0.05 + 0.3 * t : t * 0.7), ...solid, see: t < sea ? 0.9 : 0.5, from: 'l', o: t }); run = []; }; for (const [x, y] of loop) { if (x <= 0.01 || y <= 0.01 || x >= G - 1.01 || y >= G - 1.01) { put(); continue; } const p = see(x / (G - 1), y / (G - 1), t); if (inside(p)) run.push(p); else put(); } put(); } }
  // terra: um ponto por casa, na cor da altura
  const cell = size / G;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const z = h[j * G + i];
    const jag = z + 0.12 * (luck(i, j) - 0.5);
    if (jag < sea) continue;
    const [u, v] = [i / (G - 1), j / (G - 1)];
    const p = see(u, v, z);
    if (!inside(p)) continue;
    const s = cell * p[2] * (0.74 + 0.34 * luck(j, i)) * L.o.weight;
    const t = clamp((z - sea) / (1.02 - sea), 0, 1);
    L.push({ k: 'rect', x: p[0] - s / 2, y: p[1] - s * 0.35, w: s, h: s * 0.72, c: scale(L, 0.1 + 0.9 * clamp(t * 1.3 + 0.75 * (rough(u * 14, v * 14, 9) - 0.5), 0, 1)), ...solid, o: v * 0.7, tip: tell(L, D, ...D.near(u, v)) });
  }
  edge((t) => [t, 1, top(t, 1)]);
  edge((t) => [1, 1 - t, top(1, 1 - t)]);
  // hastes: os maiores valores da tabela
  const all = [];
  for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) if (D.val[r]?.[c] != null) all.push([D.val[r][c], r, c]);
  all.sort((a, b) => b[0] - a[0]);
  all.slice(0, 60).forEach(([q, r, c], i) => { const [u, v] = [(c + 0.5) / D.C, (r + 0.5) / D.R]; const z = top(u, v); const [a, b] = [see(u, v, z), see(u, v, z + 0.12 + 0.3 * q)]; if (!inside(a) || !inside(b)) return; L.push({ k: 'line', flat: true, p: [a, b], w: 3 * L.u * L.o.weight, c: hex(L, L.n - 2), ...solid, from: 'l', o: 0.7, tip: tell(L, D, r, c) }); if (L.o.axis && i < 3) { const T = k.T * 0.7; k.text(b[0] + 4 * L.u, b[1], k.fit(`${D.rows[r] || ''} ${D.cols[c] || ''}`.trim(), P.w * 0.2, T, 600), { s: T, w: 600, c: 'fg' }); } });
}

// ---- campo medido: a tabela enrolada em volta do centro, com a cor mudando em pontinhos ------------------------------------------------
export function fieldpattern(L) {
  const S = page(L, { most: 60 });
  if (!S) return;
  const { D, P, k } = S;
  const [cx, cy] = [P.x + P.w * (L.o.axis ? 0.54 : 0.5), P.y + P.h * 0.53];
  const R = Math.min(P.w * 0.36, P.h * 0.4) * L.o.tall;
  const inks = bright(L);
  const n = inks.length || 1;
  const rim = hex(L, Math.floor((n - 1) / 2));
  const grid = hex(L, 0);
  const A = clamp(Math.round(L.o.rills), 12, 160);
  const Q = clamp(Math.round(L.o.levels), 2, 14);
  // raios e contorno de fora
  const spokes = 32;
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; L.push({ k: 'line', p: [[cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5], [cx + Math.cos(a) * R * 1.14, cy + Math.sin(a) * R * 1.14]], w: 1.5 * L.u * L.o.weight, c: grid, ...solid, o: 0.3 }); }
  L.push({ k: 'line', p: Array.from({ length: 121 }, (_, i) => { const a = (i / 120) * TAU; return [cx + Math.cos(a) * R * 1.14, cy + Math.sin(a) * R * 1.14]; }), w: 2.2 * L.u * L.o.weight, c: rim, ...solid });
  // cada anel é uma faixa da tabela, com o deslocamento próprio: por isso os degraus
  const fine = 6;
  for (let r = 0; r < Q; r++) for (let e = 0; e < fine; e++) {
    const r0 = R * ((r + e / fine) / Q);
    const r1 = R * ((r + (e + 1) / fine) / Q);
    let from = 0; let was = -1;
    const cellAt = (i) => { const t = i / A; const m = t < 0.5 ? t * 2 : 2 - t * 2; const v = D.at(m, (r + 0.5) / Q, true) ?? 0; const w = Math.abs(Math.cos(Math.PI * (1.25 * Math.cos(m * Math.PI) * (0.55 + (0.75 * r) / Q) + 0.18 * (r % 2) + 0.03 * wave(L, r / Q)))); const e2 = 0.78 * w + 0.42 * v - 0.1 - 0.75 * Math.max(0, m - 0.72 + 0.1 * (r / Q)) * (r / Q) * 4; if (e2 < 0.03) return -1; const z = clamp(e2, 0, 0.9999) * (n - 1); const base = Math.floor(z); return base + (z - base > BAYER[(i % 4) + (((r * fine + e) % 4) * 4)] ? 1 : 0); };
    for (let i = 0; i <= A; i++) { const now = i < A ? cellAt(i) : -2; if (now === was) continue; if (was >= 0) { const [a0, a1] = [(from / A) * TAU, (i / A) * TAU]; L.push({ k: 'arc', x: cx, y: cy, r0, r1: r1 + 0.5 * L.u, a0, a1: a1 + 0.002, c: inks[was] ?? 0, ...solid, o: r / Q, tip: tell(L, D, ...D.near(from / A < 0.5 ? (from / A) * 2 : 2 - (from / A) * 2, (r + 0.5) / Q)) }); } from = i; was = now; }
  }
  if (!L.o.axis) return;
  const T = k.T * 0.86;
  const lo = D.lo ?? 0; const hi = D.hi ?? 1;
  for (let i = 0; i < n; i++) { const y = P.y + P.h * 0.27 + i * T * 2.2; L.push({ k: 'rect', x: P.x + P.w * 0.05, y, w: T, h: T, c: inks[n - 1 - i], ...solid }); k.text(P.x + P.w * 0.05 + T * 1.5, y + T * 0.86, L.fmt(mix(lo, hi, 1 - i / Math.max(1, n - 1))), { s: T, w: 600, c: 'fg' }); }
  for (let i = 0; i < 6; i++) { const a = -TAU / 4 + (i / 6) * TAU; k.text(cx + Math.cos(a) * R * 1.24, cy + Math.sin(a) * R * 1.24 + T * 0.35, `${Math.round((i / 6) * 360)}°`, { s: T, w: 600, al: 'c', c: rim }); }
  for (let i = 1; i < Q; i += Math.ceil(Q / 6)) k.text(cx, cy + (R * (i + 0.5)) / Q + T * 0.35, String(D.rows[D.near(0.5, (i + 0.5) / Q)[0]] || i).slice(0, 8), { s: T * 0.8, w: 600, al: 'c', c: '#ffffff' });
}

// ---- estrelas em retícula: tamanho, pontas e camadas pelo valor, tudo desenhado em pontos -------------------------------------------------
export function dotstars(L) {
  const S = whole(L, clamp(Math.round(L.o.pieces), 3, 80), 'down');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const inks = bright(L);
  const N = inks.length || 1;
  const s = Math.min(P.w, P.h);
  const many = clamp(Math.round(L.o.pieces), 3, 80);
  const stars = [];
  for (let i = 0; i < many; i++) { const d = q[i % n] * (i < n ? 1 : 0.55); const a = i * 2.399; const f = 0.06 + 0.92 * Math.sqrt((i + 0.4) / many); stars.push({ i: i % n, x: P.x + P.w * (0.5 + 0.44 * f * Math.cos(a)), y: P.y + P.h * (0.5 + 0.44 * f * Math.sin(a)), r: s * (0.085 + 0.13 * Math.sqrt(d)) * L.o.weight * (0.8 + 0.5 * luck(i, 2)), tips: 4 + Math.round(5 * luck(i, 3) ** 1.3), sharp: 0.3 + 0.3 * luck(i, 4), turn: luck(i, 5) * TAU + 0.06 * wave(L, luck(i, 6)), c: i, deep: 1 + Math.floor(luck(i, 7) * L.o.levels) }); }
  const flares = Array.from({ length: Math.round(L.o.bend) }, (_, i) => ({ x: P.x + P.w * (0.12 + 0.8 * luck(i, 11)), y: P.y + P.h * (0.12 + 0.76 * luck(i, 12)), r: s * (0.1 + 0.16 * luck(i, 13)) }));
  const G = clamp(Math.round(L.o.rills), 40, 150);
  const step = Math.max(P.w, P.h) / G;
  const edge = (g, a) => { const t = (((a + g.turn) / TAU) * g.tips + 100) % 1; return g.sharp + (1 - g.sharp) * Math.abs(t * 2 - 1) ** 1.35; };
  for (let j = 0; j * step < P.h; j++) for (let i = 0; i * step < P.w; i++) {
    const [x, y] = [P.x + (i + 0.5) * step, P.y + (j + 0.5) * step];
    let c = null; let r = 0; let tip; let o = 0;
    for (const f of flares) { const [a, b] = [Math.abs(x - f.x) / f.r, Math.abs(y - f.y) / f.r]; if ((a < 0.05 && b < 1) || (b < 0.05 && a < 1) || a + b < 0.2) { c = '#ffffff'; r = 0.62 * (1 - 0.6 * Math.max(a, b)); } }
    if (!c) for (let m = 0; m < stars.length; m++) {
      const g = stars[stars.length - 1 - m];
      const [dx, dy] = [x - g.x, y - g.y];
      const l = Math.hypot(dx, dy) / g.r;
      if (l > 1) continue;
      const e = edge(g, Math.atan2(dy, dx));
      if (l > e) continue;
      const f = l / e;
      const lay = Math.min(g.deep, Math.floor((1 - f) * (g.deep + 0.6)));
      c = lay ? inks[(g.c + lay * 2) % N] : tint(inks[g.c % N], L.ground, 0.1);
      r = lay % 2 ? 0.44 : f > 0.86 ? 0.4 : 0.58;
      tip = S.tip(g.i); o = g.i / n;
      break;
    }
    if (!c) { const far = Math.hypot((x - P.x) / P.w - 0.5, (y - P.y) / P.h - 0.5); r = clamp(0.36 - Math.abs(far - 0.46) * 1.2, 0, 0.26) * (1.7 * rough(i * 0.05, j * 0.05, 4)); if (r < 0.09 || (i + j) % 2) continue; c = y > P.y + P.h * 0.62 ? tint(inks[0] ?? '#ffffff', '#ffffff', 0.55) : inks[0]; }
    const z = step * Math.min(1, r * 1.72);
    L.push(z > step * 0.9 ? { k: 'rect', x: x - step / 2, y: y - step / 2, w: step + 0.4 * L.u, h: step + 0.4 * L.u, c, ...solid, o, tip } : { k: 'rect', x: x - z / 2, y: y - z / 2, w: z, h: z, c, ...solid, o, tip });
  }
  if (L.o.axis) stars.slice(0, 6).forEach((g) => { const T = k.T * 0.8; k.text(g.x, g.y + T * 0.35, k.fit(`${names[g.i]} ${L.fmt(v[g.i])}`, g.r * 2.4, T, 700), { s: T, w: 700, al: 'c', c: '#ffffff', plate: true }); });
}

