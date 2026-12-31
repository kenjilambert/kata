// Telas de medida: globo de tracinhos dentro de um mostrador, e malha de percursos
// com placar embaixo. Tudo que aparece vem da tabela.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck } from './signal.js';
import { full as hex, tint, rough } from './signal7.js';
import { page } from './signal8.js';
import { table, lum, ground } from './signal20.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const flat = { flat: true, sharp: true };
const solid = { solid: true };
const ringOf = (cx, cy, r, a0 = 0, a1 = TAU, n = 120) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/** Risco inclinado dentro de uma caixa: serve de barra cheia. */
function hatch(L, x, y, w, h, c, step, lw, lean = 1, more = {}) {
  const p = [];
  for (let d = -h; d < w; d += step) {
    const a = Math.max(0, d); const b = Math.min(w, d + h);
    if (b - a < 0.5) continue;
    const at = (u) => (lean > 0 ? [x + u, y + h - (u - d)] : [x + u, y + (u - d)]);
    p.push([at(a), at(b)]);
  }
  p.forEach((q) => L.push({ k: 'line', p: q, c, w: lw, ...flat, ...more }));
}

// ---- globo medido: cada fatia do globo é um item; a densidade de tracinhos é o valor ------------------------------------------------
export function globescan(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const [W, H] = [P.w, P.h];
  const s = Math.min(W, H);
  const tallPage = H > W * 1.05;
  const w = L.u * L.o.weight;
  const [cold, warm, spark] = [hex(L, 0), hex(L, 1), hex(L, 2)];
  const z = L.o.zoom;
  const R = s * 0.232 * z;
  const [cx, cy] = tallPage ? [P.x + W * 0.5, P.y + H * 0.36] : [P.x + W * (L.o.axis ? 0.36 : 0.5), P.y + H * (L.o.axis ? 0.415 : 0.5)];
  const turn = (L.t || 0) * TAU;
  const text = (x, y, t, more) => k.text(x, y, t, { s: s * 0.021, w: 500, b: 'm', c: cold, ...more });

  // mostrador e régua que gira: um número por coluna da tabela
  for (const g of [1, 1.012]) L.push({ k: 'line', p: ringOf(cx, cy, R * g), c: cold, w: w * 2.2, ...flat });
  const every = D.raw.flatMap((row, r) => row.map((v, c) => [v, r, c])).filter((x) => x[0] != null);
  const m = Math.min(10, Math.max(D.C, every.length));
  for (let i = 0; i < m; i++) {
    const a = -Math.PI / 2 + (i / m) * TAU + turn / 6;
    const [v0, r0, c0] = every[Math.floor((i / m) * every.length)] || [0, 0, 0];
    k.text(cx + Math.cos(a) * R * 1.15, cy + Math.sin(a) * R * 1.15, L.fmt(v0), { s: R * 0.1, w: 500, al: 'c', b: 'm', c: cold, rot: a + Math.PI / 2, tip: say(L, D, r0, c0) });
    for (let j = 1; j < 6; j++) {
      const b = a + (j / 6) * (TAU / m);
      const [ca, sa] = [Math.cos(b), Math.sin(b)];
      for (let q = 0; q < 3; q++) { const e = (q - 1) * 0.014; L.push({ k: 'line', p: [[cx + (ca - sa * e) * R * 1.045, cy + (sa + ca * e) * R * 1.045], [cx + (ca - sa * e) * R * 1.07, cy + (sa + ca * e) * R * 1.07]], c: cold, w: w * 0.8, ...flat, see: 0.75 }); }
    }
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.02; L.push({ k: 'line', p: [[cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.62], [cx + Math.cos(a) * R, cy + Math.sin(a) * R]], c: cold, w: w * 0.9, ...flat, dashed: true, see: 0.7 }); }

  // globo: riscos na superfície, mais juntos onde o valor é maior
  const [gx, gy, G] = [cx + R * 0.2, cy, R * 0.78];
  const lean = (L.o.lean / 180) * Math.PI;
  const spin = turn / 2;
  const place = (lat, lon) => {
    const [x, y, zz] = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
    // o polo aponta pro lado, um pouco virado pra quem olha
    const [x1, y1] = [y, -x];
    const [ca, sa] = [Math.cos(lean), Math.sin(lean)];
    return [gx + (x1 * ca + zz * sa) * G * 0.94, gy + y1 * G * 0.94, zz * ca - x1 * sa];
  };
  // os tracinhos de cada item e cor viram uma forma só: leve de desenhar e o nome aparece ao passar o mouse
  const heaps = new Map();
  const N = clamp(Math.round(L.o.rills), 0, 9000);
  for (let i = 0; i < N; i++) {
    const lat = Math.asin(1 - 2 * ((i + 0.5) / N));
    const lon = i * 2.39996 + spin;
    const [x, y, d] = place(lat, lon);
    if (d < -0.1) continue;
    const r = Math.floor(clamp((lat / Math.PI + 0.5) * D.R, 0, D.R - 1));
    const c = Math.floor((((lon % TAU) + TAU) % TAU) / TAU * D.C) % D.C;
    const v = clamp(D.get(r, c) ?? 0, 0, 1);
    const land = rough(lat * 2.2 + 5, Math.cos(lon - spin) * 2.2 + 3, 4) * 0.6 + rough(Math.sin(lon - spin) * 2.6, lat * 2.6, 9) * 0.4;
    const rim = 1 - clamp(d, 0, 1);
    if (land * 0.95 + v * 0.3 + rim ** 2 * 0.24 + luck(i, 11) * 0.16 < 0.69 / clamp(L.o.density, 0.2, 3)) continue;
    const a = Math.atan2(y - gy, x - gx) * 0.5 + land * 14 + luck(i, 12) * 1.2;
    const len = G * 0.014 * L.o.thick * (0.7 + luck(i, 3) * 1.6);
    const [dx, dy] = [Math.cos(a) * len, Math.sin(a) * len * 0.45];
    const long = Math.hypot(dx, dy) || 1; const [ox, oy] = [(-dy / long) * w * 0.65, (dx / long) * w * 0.65];
    const key = `${r},${luck(i, 5) > 0.55 ? 1 : 0},${rim > 0.5 ? 1 : 0}`;
    if (!heaps.has(key)) heaps.set(key, { r, c, p: [] });
    heaps.get(key).p.push([[x - dx + ox, y - dy + oy], [x + dx + ox, y + dy + oy], [x + dx - ox, y + dy - oy], [x - dx - ox, y - dy - oy]]);
  }
  for (const [key, m] of heaps) { const [, a, b] = key.split(',').map(Number); L.push({ k: 'loops', p: m.p, c: a ? spark : warm, ...solid, see: b ? 0.95 : 0.65, ...tell(L, D, m.r, m.c) }); }
  // paralelos em ponto, e os dois arcos cheios que andam com o tempo
  const pole = [gx + G * 0.6, gy];
  L.push({ k: 'line', p: ringOf(gx - G * 0.02, gy, G * 1.0), c: warm, w: w * 1.2, ...flat, dashed: true });
  const B = clamp(Math.round(L.o.levels), 0, 12);
  for (let i = 1; i <= B; i++) { const f = i / (B + 0.4); const r = G * f; L.push({ k: 'line', p: ringOf(mix(pole[0], gx, f), pole[1], r * 0.98), c: warm, w: w * 0.9, ...flat, dashed: true, see: 0.75 }); }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.5 + i / 8); const e = [gx + Math.cos(a) * G * 0.96, gy + Math.sin(a) * G * 0.96]; L.push({ k: 'line', p: [pole, [mix(pole[0], e[0], 0.5), mix(pole[1], e[1], 0.5) - Math.sin(a) * G * -0.06], e], c: warm, w: w * 0.8, ...flat, dashed: true, see: 0.6 }); }
  const best = Math.max(...D.raw.flat().filter((v) => v != null), 1);
  [[0.3, 0], [0.64, 1]].forEach(([f, r]) => {
    const row = D.raw[r % D.R] || []; const v = clamp(Math.max(0, ...row.filter((x) => x != null)) / best, 0.08, 1);
    const a0 = -Math.PI * 0.35 - turn; L.push({ k: 'line', p: ringOf(mix(pole[0], gx, f), pole[1], G * f, a0 - v * Math.PI * 1.75, a0), c: warm, w: w * 4.5 * L.o.bend, ...tell(L, D, r % D.R, 0) });
  });
  if (!L.o.axis) return;

  // moldura, faixa de cima, lista ao lado, quadro riscado e faixa de baixo
  const [X, Y] = [(u) => P.x + u * W, (v) => P.y + v * H];
  const frame = (pts, c = cold, more) => L.push({ k: 'line', p: pts.map(([u, v]) => [X(u), Y(v)]), c, w: w * 1.3, ...flat, ...more });
  const [l, r, t, b] = [0.06, 0.94, 0.125, 0.93];
  frame([[l + 0.06, t], [l, t], [l, b], [l + 0.16, b]]);
  frame([[r - 0.06, t], [r, t], [r, b], [r - 0.16, b]]);
  frame([[l, 0.04], [r, 0.04], [r, 0.085], [l, 0.085], [l, 0.04]], warm);
  const val = (r0, c0) => D.raw[r0 % D.R]?.[c0 % D.C];
  const strip = (y, c, x0, x1, off) => {
    const many = 4; const cell = (x1 - x0) / many; const T = s * 0.024;
    for (let i = 0; i < many; i++) {
      const r0 = (i + off) % D.R; const v = val(r0, D.C - 1); const x = X(x0 + i * cell);
      const name = k.fit(D.rows[r0] || String(r0 + 1), cell * W * 0.5, T, 500);
      text(x, Y(y), name, { s: T, c });
      const from = x + k.wide(name, T, 500) + T * 0.5; const room = X(x0 + (i + 1) * cell) - T * 0.9 - from;
      if (room > T) hatch(L, from, Y(y) - T * 0.45, room * clamp((v ?? 0) / best, 0.08, 1), T * 0.9, c === warm ? spark : c, w * 2.6, w * 1.1, 1, tell(L, D, r0, D.C - 1));
    }
  };
  strip(0.0625, warm, 0.075, 0.93, 0);
  strip(0.885, cold, 0.09, 0.72, 4);
  hatch(L, X(0.72), Y(0.868), W * 0.19, H * 0.034, cold, w * 6.5, w * 2);
  for (let i = 0; i < 3; i++) frame([[0.72, 0.785 + i * 0.011], [0.91, 0.785 + i * 0.011]]);
  if (tallPage) { for (let i = 0; i < Math.min(D.R, 6); i++) { const y = 0.6 + i * 0.026; text(X(0.12), Y(y), k.fit(D.rows[i] || String(i + 1), W * 0.3, s * 0.026, 500), { s: s * 0.026 }); text(X(0.46), Y(y), L.fmt(val(i, 0) ?? 0), { s: s * 0.026, c: warm }); } }
  else {
    const T = s * 0.021; const x = X(0.735);
    for (let i = 0; i < Math.min(D.R, 6); i++) { text(x + (i % 3 ? 0 : T * 1.4), Y(0.265 + i * 0.026), k.fit(`${D.rows[i] || i + 1} ${L.fmt(val(i, 0) ?? 0)}`, W * 0.19, T, 500), { s: T, ...tell(L, D, i, 0) }); }
    for (let i = 0; i < Math.min(D.C, 3); i++) { text(x, Y(0.45 + i * 0.026), k.fit(D.cols[i] || String(i + 1), W * 0.1, T, 500), { s: T, c: warm }); text(x + W * 0.105, Y(0.45 + i * 0.026), L.fmt(val(0, i) ?? 0), { s: T, c: warm }); }
  }
  const [bx, by, bw, bh] = tallPage ? [0.62, 0.59, 0.27, 0.06] : [0.72, 0.555, 0.195, 0.062];
  frame([[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh], [bx, by]], warm);
  [[D.R - 1, 0], [D.R - 1, D.C - 1]].forEach(([r0, c0], i) => { const T = s * 0.02; text(X(bx + 0.012), Y(by + bh * (0.3 + 0.42 * i)), k.fit(D.cols[c0] || D.rows[r0] || '', bw * W * 0.55, T, 500), { s: T, c: warm }); text(X(bx + bw - 0.012), Y(by + bh * (0.3 + 0.42 * i)), L.fmt(val(r0, c0) ?? 0), { s: T, c: warm, al: 'r' }); });
  frame([[bx, by + bh + 0.02], [bx + bw, by + bh + 0.02], [bx + bw, by + bh + 0.085], [bx, by + bh + 0.085], [bx, by + bh + 0.02]], warm);
  hatch(L, X(bx), Y(by + bh + 0.02), bw * W, H * 0.065, warm, w * 13, w * 4, -1);
  hatch(L, X(bx), Y(by + bh + 0.093), bw * W, H * 0.014, warm, w * 13, w * 4, 1);
  text(X(0.12), Y(0.785), k.fit(`${D.cols[D.C - 1] || ''} ${L.fmt(val(0, D.C - 1) ?? 0)}`, W * 0.26, s * 0.024, 500), { s: s * 0.024 });
  text(X(0.44), Y(0.785), k.fit(`${D.cols[0] || ''} ${L.fmt(val(0, 0) ?? 0)}`, W * 0.26, s * 0.024, 500), { s: s * 0.024 });
}

// ---- malha de percursos: um arco por item, a altura é o valor; embaixo o placar ----------------------------------------------------
export function routeboard(L) {
  const S = page(L, { most: 24 });
  if (!S) return;
  const { P, k } = S;
  const D = table(L, 24);
  const w = L.u * L.o.weight;
  const [W, H] = [P.w, P.h];
  const s = Math.min(W, H);
  const [sea, grid, hot, sun, leaf] = [0, 1, 2, 3, 4].map((i) => hex(L, i));
  const lit = L.o.axis;
  const pale = lum(ground(L)) < 0.45 ? tint(sun, '#ffffff', 0.82) : 'fg';
  const B = lit ? { x: P.x + W * 0.055, y: P.y + H * 0.105, w: W * 0.89, h: H * 0.7 } : { x: P.x + W * 0.03, y: P.y + H * 0.03, w: W * 0.94, h: H * 0.94 };
  const X = (u) => B.x + u * B.w; const Y = (v) => B.y + v * B.h;
  const max = Math.max(...D.raw.flat().filter((v) => v != null), 1e-9);
  const top = (r) => { const v = Math.max(...(D.raw[r] || []).map((x) => x ?? -Infinity)); return Number.isFinite(v) ? v : 0; };

  // fundo em pontinhos: terra inventada, sem mapa de verdade
  const cell = B.w / clamp(Math.round(L.o.rills), 20, 220);
  const sx = clamp(L.o.density, 0.2, 2.4);
  for (let j = 0; j * cell < B.h - cell * 0.5; j++) for (let i = 0; i * cell < B.w - cell * 0.5; i++) {
    const [u, v] = [(i * cell) / B.w, (j * cell) / B.w];
    if (rough(u * 4.2 + 1.7, v * 3.4 + 2.2, 12) + Math.abs(u - 0.5) * 0.42 < 0.66 - (sx - 1) * 0.2) continue;
    L.push({ k: 'rect', x: B.x + i * cell, y: B.y + j * cell, w: cell * 0.58, h: cell * 0.58, c: sea, ...solid });
  }
  const G = clamp(Math.round(L.o.levels), 2, 40); const M = Math.max(2, Math.round((G * B.h) / B.w));
  for (let i = 0; i <= G; i++) L.push({ k: 'line', p: [[X(i / G), B.y], [X(i / G), B.y + B.h]], w: w * (i % G ? 1.6 : 2.4), c: grid, ...flat });
  for (let i = 0; i <= M; i++) L.push({ k: 'line', p: [[B.x, Y(i / M)], [B.x + B.w, Y(i / M)]], w: w * (i % M ? 1.6 : 2.4), c: grid, ...flat, dashed: i % 4 === 3 });
  L.push({ k: 'line', p: [[X(0.5), B.y], [X(0.5), B.y + B.h]], w: w * 2, c: hot, ...flat });
  L.push({ k: 'line', p: [[B.x, Y(0.58)], [B.x + B.w, Y(0.58)]], w: w * 2, c: hot, ...flat, dashed: true });

  const n = Math.min(D.R, 24);
  const z = L.o.zoom;
  const ends = [];
  for (let r = 0; r < n; r++) {
    const d = clamp(top(r) / max, 0, 1);
    const a = [0.5 - 0.31 * z + (luck(r, 1) - 0.5) * 0.09, 0.6 + luck(r, 2) * 0.09]; const b = [0.5 + 0.31 * z + (luck(r, 4) - 0.5) * 0.09, 0.58 + luck(r, 3) * 0.09];
    const lift = (0.13 + d * 0.26) * L.o.bend;
    const p = Array.from({ length: 65 }, (_, i) => { const u = i / 64; const e = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); return [X(clamp(mix(a[0], b[0], u), 0, 1)), Y(clamp(mix(a[1], b[1], u) - e * lift, 0, 1))]; });
    if (L.o.glow > 0) L.push({ k: 'line', p, w: w * 7, c: tint(grid, '#ffffff', 0.3), see: clamp(0.2 * L.o.glow, 0, 1) });
    L.push({ k: 'line', p, w: w * 2.6, c: pale, from: 'l', o: (r / n) * 0.5, ...tell(L, D, r, 0) });
    if (L.t != null) { const q = p[Math.round(((L.t + luck(r, 5)) % 1) * 64)]; L.push({ k: 'dot', x: q[0], y: q[1], r: w * 4, c: sun, ...solid }); }
    ends.push([...a, r, 0], [...b, r, 1]);
  }
  // marcas soltas em volta das pontas: uma por número da tabela
  const lots = clamp(Math.round(L.o.pieces), 0, 400);
  for (let i = 0; i < lots; i++) {
    const [u, v, r] = ends[i % ends.length]; const c = i % D.C; const val = D.raw[r]?.[c];
    if (val == null) continue;
    const g = (luck(i, 6) + luck(i, 7) - 1); const f = (luck(i, 8) + luck(i, 9) - 1);
    const [x, y] = [X(clamp(u + g * 0.24, 0.01, 0.99)), Y(clamp(v + f * 0.42 - 0.03, 0.02, 0.98))]; const e = w * (4 + 4.5 * clamp(val / max, 0, 1)); const c1 = [sun, sun, leaf, hot][i % 4];
    L.push({ k: 'line', p: [[x - e, y + e * 0.4], [x - e * 0.4, y - e * 0.7], [x + e, y - e * 0.4], [x + e * 0.4, y + e * 0.7], [x - e, y + e * 0.4]], c: c1, w: w * 2, ...flat, ...tell(L, D, r, c) });
  }
  if (!lit) return;

  // textos em volta e o placar
  const T = s * 0.03;
  const say2 = (x, y, t, more) => k.text(x, y, t, { s: T, w: 600, b: 'm', c: sun, ...more });
  const name = (r, room) => k.fit(D.rows[r % D.R] || String((r % D.R) + 1), room, T, 600);
  const label = Math.min(W * 0.3, Math.max(...[0, 1].map((r) => k.wide(String(D.rows[r % D.R] || ''), T, 600))) + T * 0.2);
  for (let i = 0; i < 3; i++) { say2(B.x, P.y + H * (0.03 + i * 0.026), name(i, W * 0.34)); say2(B.x + B.w, P.y + H * (0.03 + i * 0.026), `${L.fmt(top(i % D.R))}`, { al: 'r' }); }
  k.text(X(0.56), P.y + H * 0.04, L.fmt(max), { s: T * 1.1, w: 600, al: 'c', b: 'm', c: hot });
  const pad = T * 0.7;
  k.text(B.x + pad, B.y + T, k.fit(D.cols[0] || '', B.w * 0.3, T * 0.9, 600), { s: T * 0.9, w: 600, b: 'm', c: leaf });
  k.text(B.x + B.w - pad, B.y + T, k.fit(D.cols[D.C - 1] || '', B.w * 0.3, T * 0.9, 600), { s: T * 0.9, w: 600, b: 'm', al: 'r', c: leaf });
  k.text(B.x + pad, B.y + B.h - T, L.fmt(top(0)), { s: T * 0.9, w: 600, b: 'm', c: leaf });
  k.text(B.x + B.w - pad, B.y + B.h - T, L.fmt(top(n - 1)), { s: T * 0.9, w: 600, b: 'm', al: 'r', c: leaf });
  const y0 = P.y + H * 0.83; const rh = H * 0.031; const slat = Math.max(w * 1.6, rh * 0.18);
  // barra feita de ripas: cheia de ponta a ponta, o comprimento é o valor
  const slats = (x, y, bw, bh, c, more, round) => { for (let q = 0; q * slat * 1.6 < bh; q++) { const f = (q * slat * 1.6) / bh; const cut = round ? bw * 0.22 * f ** 3 : 0; L.push({ k: 'rect', x: x + cut, y: y + q * slat * 1.6, w: Math.max(0.1, bw - cut * 2), h: slat, c, ...solid, ...more }); } };
  const half = B.w * 0.5;
  for (let i = 0; i < 2; i++) { const r = i % D.R; say2(B.x, y0 + rh * (0.4 + i * 1.5), name(r, label)); const x = B.x + label + pad; slats(x, y0 + rh * i * 1.5, Math.max(rh, (half - (x - B.x)) * clamp(top(r) / max, 0, 1)), rh * 0.8, i ? sun : pale, tell(L, D, r, 0)); }
  const pots = Math.min(3, D.R); for (let i = 0; i < pots; i++) { const r = (i + 2) % D.R; const g = half / 3.4; slats(B.x + g * (0.75 + i * 0.9) - g * 0.36, y0 + rh * 3.1, g * 0.72, rh * 1.3 * clamp(0.35 + top(r) / max, 0.35, 1.35), leaf, tell(L, D, r, 0), true); }
  const right = B.x + B.w * 0.58; const many = Math.min(D.R, 8);
  for (let i = 0; i < many; i++) { const r = (i + 5) % D.R; const [q, j] = [Math.floor(i / 4), i % 4]; const bw = B.w * 0.17 * clamp(top(r) / max, 0.06, 1); slats(right + q * B.w * 0.23, y0 + j * rh * 1.35, bw, rh * 0.95, [hot, sun, leaf, pale, hot, grid, sun, leaf][i], tell(L, D, r, 0)); }
}
