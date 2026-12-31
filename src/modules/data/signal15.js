// Cartazes de dado, oitava parte: montanha em degradê, código de barras de luz, sol de
// raios, censo em bolinha, anéis de canto, estrela de pixel, painéis azuis e quadros de pixel.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { hex, tint, lump } from './signal7.js';
import { blend } from './mix.js';
import { page } from './signal8.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
const pen = (L, w0 = 1) => {
  const w = L.u * L.o.weight * w0;
  return {
    line: (p, c, z = 1, more) => L.push({ k: 'line', p, c, w: z * w, flat: true, ...more }),
    dot: (x, y, r, c, more) => L.push({ k: 'dot', x, y, r, c, ...solid, ...more }),
    rect: (x, y, ww, h, c, more) => L.push({ k: 'rect', x, y, w: ww, h, c, ...solid, ...more }),
    w,
  };
};
const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');

// ---- montanha em camadas: cada linha é uma encosta; a crista é o valor e o degradê desce dela ------------------------------------------
export function softridge(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P } = S;
  const R = clamp(Math.round(L.o.levels), 1, 12);
  const { line } = pen(L, 0.9);
  const N = 240;
  const tops = Array.from({ length: R }, (_, r) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    const f = R > 1 ? r / (R - 1) : 1;
    const v = D.at(t, (r + 0.5) / R, true) ?? 0;
    const rough = lump(t * 5 + r * 3.1, r * 1.7, 5) * 0.6 + lump(t * 17 + r, r * 2.3, 9) * 0.28 + lump(t * 46, r * 5.1, 3) * 0.12;
    const climb = (0.12 + 0.88 * t ** 1.3) * L.o.bend;
    return clamp(0.86 - 0.12 * (1 - f) - (0.34 * climb * (1.25 - f) + 0.2 * v * (0.5 + t) + 0.24 * (rough - 0.4) * (0.4 + t)) * L.o.tall - 0.1 * (1 - f) + 0.08 * f + 0.006 * wave(L, t + r * 0.2), 0.02, 0.995);
  }));
  const cols = Array.from({ length: R }, (_, r) => [hex(L, r), hex(L, r + 1)].map(rgb));
  const fade = clamp(0.3 * L.o.soft, 0.02, 3);
  const bg = rgb(ground(L));
  const fill = (d, W, H) => {
    for (let x = 0; x < W; x++) {
      const q = (x / (W - 1)) * N;
      const i = Math.min(N - 1, Math.floor(q));
      const ys = tops.map((t) => mix(t[i], t[i + 1], q - i));
      for (let y = 0; y < H; y++) {
        const v = y / H;
        let c = null;
        for (let r = 0; r < R; r++) if (v >= ys[r]) { const a = clamp((v - ys[r]) / fade, 0, 1); const aa = Math.min(1, (v - ys[r]) * H + 0.0); const now = [0, 1, 2].map((e) => mix(cols[r][0][e], cols[r][1][e] * 0.72, r === R - 1 ? a * 0.25 : a)); c = aa < 1 && c ? now.map((z, e) => mix(c[e], z, aa)) : now; }
        const j = (y * W + x) * 4;
        for (let e = 0; e < 3; e++) d[j + e] = c ? c[e] : bg[e];
        d[j + 3] = 255;
      }
    }
  };
  L.push({ k: 'field', ...P, px: 1000, fill, ramp: L.colors, ...solid, c: 0 });
  // linha fina correndo dentro da encosta, sempre paralela à crista
  const M = clamp(Math.round(L.o.pieces), 0, 8);
  tops.forEach((t, r) => { for (let m = 0; m <= M; m++) line(t.filter((_, i) => i % 2 === 0).map((y, i) => [P.x + ((i * 2) / N) * P.w, P.y + Math.min(0.998, y + m * 0.045 * (1 + 0.5 * lump(i * 0.02, m + r, 3))) * P.h]), tint(hex(L, r), '#000000', 0.6), m ? 0.6 : 1, { see: m ? 0.5 : 0.7, ...tell(L, D, ...D.near(0.6, (r + 0.5) / R)) }); });
}

// ---- barras de luz: cada coluna quebra em trechos; dentro do trecho a cor escorre pra próxima -------------------------------------------
export function gradbars(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { rect, line } = pen(L, 0.7);
  // larga no começo, cada vez mais fina: divide a sobra pela metade
  const N = clamp(Math.round(L.o.rills), 2, 80);
  const wide = Array.from({ length: N }, (_, i) => (0.35 + 1.1 * luck(i, 3)) * Math.exp(-(i / N) * 1.7 * L.o.bend));
  const sum = wide.reduce((a, b) => a + b, 0);
  const own = L.colors || [];
  const inks = [own[0], ...own, own[0], tint(ground(L), '#000000', 0.25), tint(own.at(-1) || '#ffffff', '#ffffff', 0.72), blend(own[0] || '#888888', own[1] || own[0] || '#888888', 0.4)].filter(Boolean);
  const parts = clamp(Math.round(L.o.levels), 1, 12);
  let x = P.x;
  for (let i = 0; i < N; i++) {
    const w = (wide[i] / sum) * P.w;
    const r = Math.floor((i / N) * D.R);
    const cuts = Array.from({ length: Math.max(0, Math.round(parts * (0.3 + luck(i, 5)))) }, (_, c) => { const v = D.get(r, (c * 3 + i) % D.C) ?? 0; return clamp(0.12 + 0.8 * (0.6 * v + 0.4 * luck(i, 11 + c)), 0.04, 0.96); }).sort((a, b) => a - b);
    const ys = [0, ...cuts, 1];
    for (let c = 0; c + 1 < ys.length; c++) {
      const v = D.get(r, (c * 3 + i) % D.C) ?? 0;
      const a = inks[Math.floor((luck(i, 21 + c) * 0.6 + v * 0.4) * inks.length * 0.999)];
      const flow = luck(i, 31 + c) < 0.72 * L.o.sheer;
      const b = flow ? inks[Math.floor(luck(i, 41 + c) * inks.length * 0.999)] : a;
      const [y0, h] = [P.y + ys[c] * P.h, (ys[c + 1] - ys[c]) * P.h];
      const E = flow ? 48 : 1;
      for (let e = 0; e < E; e++) rect(x, y0 + (e / E) * h, w + 0.6 * L.u, h / E + 0.6 * L.u, E > 1 ? blend(a, b, (e + 0.5) / E) : a, tell(L, D, r, (c * 3 + i) % D.C));
    }
    // régua miúda encostada na barra, e o valor deitado nas largas
    if (L.o.values !== false && i % 3 === 1) { const m = 3 + Math.floor(luck(i, 8) * 7); const y0 = P.y + P.h * (0.15 + 0.6 * luck(i, 6)); for (let q = 0; q < m; q++) line([[x, y0 + q * P.h * 0.008], [x + w * 0.9, y0 + q * P.h * 0.008]], '#000000', 0.8, { see: 0.5 }); }
    if (L.o.axis && w > P.w * 0.07) { const s = Math.min(w * 0.62, k.T * 4); k.text(x + w / 2, P.y + P.h * (0.2 + 0.65 * luck(i, 9)), L.fmt(D.raw[r]?.[i % D.C] ?? 0), { s, w: 400, al: 'c', b: 'm', rot: -Math.PI / 2, c: tint(ground(L), '#000000', 0.2) }); }
    x += w;
  }
}

// ---- sol de raios: cada valor é um raio; a cor vai do centro pra ponta -------------------------------------------------------------------
export function sunrays(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, dot, w } = pen(L, 1);
  const N = clamp(Math.round(L.o.pieces), 8, 400);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h * 0.62];
  const R0 = Math.min(P.w, P.h) * 0.13 * L.o.hole * 2;
  const far = Math.min(P.w, P.h) * 0.62 * L.o.tall;
  const thick = Math.min((TAU * R0) / N * 0.6, P.w * 0.02) * 1.5 * L.o.thick;
  const ink = tint(hex(L, 0), '#000000', 0.7);
  const cols = L.colors || [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU - Math.PI / 2 + TAU * 0.02;
    const [r, c] = [Math.floor((i / N) * D.R), Math.floor(((i / N) * D.R % 1) * D.C)];
    const v = D.get(r, c) ?? 0;
    const long = far * (0.4 + 0.5 * (0.7 * v + 0.3 * luck(i, 4))) * (1 + 0.03 * wave(L, i / N));
    const E = 14;
    const at = (d) => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    for (let e = 0; e < E; e++) { const q = ((e + 0.5) / E) * (cols.length - 1); const j = Math.min(cols.length - 2, Math.floor(q)); L.push({ k: 'line', p: [at(R0 + (e / E) * long), at(R0 + ((e + 1.06) / E) * long)], c: cols.length > 1 ? blend(cols[j], cols[j + 1], q - j) : hex(L, 0), w: thick * (0.62 + 0.6 * (e / E)), flat: true, sharp: true, ...tell(L, D, r, c) }); }
    if (L.o.values !== false && luck(i, 7) < 14 / N) { const p = at(R0 + long * (0.5 + 0.4 * luck(i, 8))); const q = [p[0] + P.w * 0.05 * (luck(i, 9) > 0.5 ? 1 : -1), p[1] + P.w * 0.05]; line([p, q], ink, 0.8); dot(p[0], p[1], P.w * 0.0065, ink); dot(p[0], p[1], P.w * 0.0045, ground(L)); if (L.o.axis) k.text(q[0], q[1] + k.T * 0.5, L.fmt(D.raw[r]?.[c] ?? 0), { s: k.T * 0.7, w: 500, al: 'c', b: 'm', c: ink }); }
  }
  const ring = (r, a0 = 0, a1 = TAU) => line(Array.from({ length: 61 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 60; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }), ink, 0.9);
  ring(R0 * 0.88, Math.PI / 2, Math.PI * 1.5);
  [0.5, 0.38, 0.2].forEach((r, i) => ring(R0 * r * 1.4, -Math.PI / 2, Math.PI * (0.5 - 0.4 * i)));
  line([[cx, cy - R0 * 1.05], [cx, cy + R0 * 1.05]], ink, 0.9); line([[cx, cy], [cx + R0 * 0.95, cy]], ink, 0.9);
  if (L.o.axis) k.text(cx + R0 * 0.08, cy - R0 * 0.62, L.fmt(D.raw[0]?.[0] ?? 0), { s: Math.min(k.T, R0 * 0.2), w: 500, al: 'l', b: 'm', c: ink });
}

// ---- censo: uma bolinha por medida, quadriculada; a cor é do grupo e o buraco é o que falta ----------------------------------------------
export function dotcensus(L) {
  const S = page(L, { most: 200 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, rect } = pen(L, 0.8);
  const C = clamp(Math.round(L.o.rills), 10, 300);
  const [x0, y0] = [P.x + P.w * 0.18, P.y + P.h * 0.17];
  const [w, h] = [P.x + P.w - x0, P.h * 0.83];
  const st = w / C;
  const R = Math.max(1, Math.floor(h / st));
  const G = clamp(Math.round(L.o.levels), 1, 12);
  // grupos de larguras diferentes, com vão entre alguns
  const edges = [0]; for (let g = 0; g < G; g++) edges.push(edges[g] + (g ? 0.35 + 1.3 * luck(g, 2) : 1.7)); const all = edges[G];
  const groupOf = (i) => { const t = ((i + 0.5) / C) * all; let g = 0; while (g < G - 1 && t > edges[g + 1]) g++; return g; };
  for (let i = 0; i < C; i++) {
    const g = groupOf(i);
    const colFull = luck(i, 5) < 0.86 - 0.35 * luck(g, 9);
    for (let j = 0; j < R; j++) {
      const [r, c] = D.near((j + 0.5) / R, (i + 0.5) / C) || [0, 0];
      const v = D.at((j + 0.5) / R, (i + 0.5) / C) ?? 0;
      const rowFull = luck(j, 6) < 0.8;
      const keep = (colFull ? 0.9 : 0.1) * (rowFull ? 1 : 0.35) * L.o.density * (0.7 + 0.5 * v) * (j > R * 0.9 ? 0.25 : 1);
      if (luck(i * 3 + 1, j * 7 + 2) > keep) continue;
      const odd = luck(i, j + 50);
      const col = odd < 0.06 * v * 2 ? hex(L, g + 2) : odd < 0.1 ? hex(L, g + 1) : hex(L, g);
      L.push({ k: 'dot', x: x0 + (i + 0.5) * st, y: y0 + (j + 0.5) * st, r: st * 0.42 * L.o.thick, c: tint(col, '#000000', 0.18 * (1 - v)), ...solid, from: 'c', ...tell(L, D, r, c) });
    }
    // nomes deitados em cima, na inclinação do original de laboratório
    const t = 0.25 + 0.75 * luck(i, 12) * (0.4 + 0.6 * lump(i * 0.08, 2, 3));
    line([[x0 + (i + 0.5) * st, y0 - st], [x0 + (i + 0.5) * st + P.h * 0.13 * t, y0 - st - P.h * 0.13 * t]], tint(ground(L), '#ffffff', 0.52), 1.4, { see: 0.8 });
  }
  // árvore do lado: cada nível parte o de cima
  const lv = [1, 2, 5, 11, 24]; const bw = P.w * 0.026;
  lv.forEach((n, q) => { let y = y0; const ws = Array.from({ length: n }, (_, i) => 0.3 + luck(i, 30 + q)); const s = ws.reduce((a, b) => a + b, 0); ws.forEach((z, i) => { const hh = (z / s) * h; const c = blend(tint(hex(L, G > 2 ? 2 : 0), '#ffffff', 0.55), hex(L, 1), q / 4); if (luck(i, 40 + q) > 0.12) rect(P.x + q * bw * 1.12, y, q > 2 ? bw * (0.4 + 0.6 * luck(i, 3)) : bw, hh - st * 0.35, c, tell(L, D, i % D.R, 0)); if (L.o.axis && hh > bw * 2.4 && q < 3) { const s2 = bw * 0.5; k.text(P.x + q * bw * 1.12 + bw / 2, y + hh / 2, k.fit(D.rows[i % D.R], hh * 0.9, s2, 600), { s: s2, w: 600, al: 'c', b: 'm', rot: -Math.PI / 2, c: ground(L) }); } y += hh; }); });
}

// ---- anéis de canto: arcos de ladrilho saindo do canto; cada anel é uma linha da tabela ---------------------------------------------------
export function cornerrings(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const [cx, cy] = [P.x + P.w * (0.92 + L.o.panX * 0.5), P.y + P.h * (0.06 + L.o.panY * 0.5)];
  const far = Math.hypot(P.w, P.h) * 0.74 * L.o.zoom;
  const G = clamp(Math.round(L.o.levels), 1, 8);
  let r1 = far;
  const spin = L.t == null ? 0 : L.t;
  for (let g = 0; g < G; g++) {
    const lanes = g === 0 ? 5 : 5;
    const wide = far * 0.4 * 0.5 ** g * (g ? 0.86 : 1);
    const each = wide / (lanes + (g ? 0.6 : 0));
    const plain = clamp(Math.round(1 + D.get(g % D.R, 0) * 2), 1, 3);
    const n = Math.max(12, Math.round(clamp(L.o.rills, 12, 400) * (1 + g * 0.6)));
    for (let q = 0; q < lanes; q++) {
      const [ro, ri] = [r1 - q * each, r1 - (q + 1) * each];
      if (ri < far * 0.02) break;
      const base = q === plain && g % 2 === 0 ? 3 : null;
      const dir = (g + q) % 2 ? 1 : -1;
      const turnBy = dir * spin * (TAU / n) * 4;
      for (let i = 0; i < n; i++) {
        const [a0, a1] = [(i / n) * TAU + turnBy + (q % 2) * (TAU / n / 2), ((i + 1) / n) * TAU + turnBy + (q % 2) * (TAU / n / 2)];
        const m = (a0 + a1) / 2;
        const p = [cx + Math.cos(m) * ro, cy + Math.sin(m) * ro];
        if (p[0] < P.x - each * 2 || p[0] > P.x + P.w + each * 2 || p[1] < P.y - each * 2 || p[1] > P.y + P.h + each * 2) continue;
        const [r, c] = [(g + q) % D.R, i % D.C];
        const v = D.get(r, c) ?? 0;
        // miolo cheio de uma cor só, com lascas; os outros anéis alternam ladrilho
        const cut = base != null ? (luck(i, q + g * 9) < 0.12 + 0.2 * v ? 0.45 : 1) : luck(i, q + g * 7) < 0.4 ? 0.55 : 1;
        const col = (z) => (base != null ? hex(L, z ? 2 : base) : hex(L, luck(i, z * 5 + q * 3 + g) < 0.16 + 0.2 * v ? 2 : ((q + z + g) % 2)));
        const pale = luck(i, 70 + q + g) < 0.1 && base == null;
        const tile = (b0, b1, cc) => { const E = Math.max(2, Math.ceil(((b1 - b0) * ro) / (10 * L.u))); const o = []; for (let e = 0; e <= E; e++) o.push([cx + Math.cos(mix(b0, b1, e / E)) * ro, cy + Math.sin(mix(b0, b1, e / E)) * ro]); for (let e = E; e >= 0; e--) o.push([cx + Math.cos(mix(b0, b1, e / E)) * ri, cy + Math.sin(mix(b0, b1, e / E)) * ri]); L.push({ k: 'poly', p: o, c: cc, ...solid, ...tell(L, D, r, c) }); };
        const over = (a1 - a0) * 0.02;
        tile(a0, mix(a0, a1, cut) + over, pale ? tint(hex(L, 0), '#ffd8d8', 0.75) : col(0));
        if (cut < 1) tile(mix(a0, a1, cut), a1 + over, g % 2 && luck(i, 90 + q) < 0.35 ? ground(L) : col(1));
      }
    }
    r1 -= wide + far * 0.055 * L.o.gap * (g ? 0.5 : 1);
  }
  if (L.o.axis) D.rows.slice(0, 5).forEach((t, i) => k.text(P.x + P.w * 0.03, P.y + P.h * (0.66 + i * 0.05), k.fit(`${t} ${L.fmt(D.raw[i][D.C - 1])}`, P.w * 0.3, k.T * 0.9, 600), { s: k.T * 0.9, w: 600, al: 'l', b: 'm', c: 'fg' }));
}

// ---- estrela de pixel: braços em degrau saindo do miolo, e um fio até cada valor ----------------------------------------------------------
export function pixelstar(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, dot } = pen(L, 0.9);
  const px = Math.min(P.w, P.h) * 0.042 * L.o.zoom;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const A = clamp(Math.round(L.o.pieces), 1, 12);
  const cols = L.colors || ['#0c3018'];
  const deep = hex(L, 0);
  const cell = new Map();
  const put = (i, j, v, tip) => { const key = `${i},${j}`; const was = cell.get(key); if (!was || was.v < v) cell.set(key, { i, j, v, tip }); };
  // cada braço anda um degrau por vez na direção dele e afina na ponta
  for (let a = 0; a < A; a++) {
    const ang = -Math.PI / 4 + (a % 4) * (Math.PI / 2) + Math.floor(a / 4) * 0.7 + (luck(a, 2) - 0.5) * 0.22;
    const [r, c] = [a % D.R, D.C - 1];
    const v = D.get(r, c) ?? 0;
    const long = (9 + 9 * v) * L.o.tall;
    for (let s = 0; s < long; s += 0.5) {
      const f = s / long;
      const fat = (s < 2 ? 1.6 : 1.25 + 0.35 * Math.sin(f * 5 + a) - 0.35 * f) * L.o.thick;
      const bend = Math.sin(f * 2.4 + a) * 0.9 * L.o.bend;
      const [x, y] = [Math.cos(ang) * s - Math.sin(ang) * bend, Math.sin(ang) * s + Math.cos(ang) * bend];
      for (let i = Math.floor(x - fat); i <= x + fat; i++) for (let j = Math.floor(y - fat); j <= y + fat; j++) if (Math.max(Math.abs(i + 0.5 - x), Math.abs(j + 0.5 - y)) < fat) put(i, j, clamp(1.08 - f * 0.5 - 0.62 * luck(i, j) * Math.min(1, s / 3) - 0.12 * Math.hypot(i + 0.5 - x, j + 0.5 - y), 0.06, 1), tell(L, D, r, c));
    }
  }
  // halo claro em volta: quadrados soltos, quase da cor do papel
  if (L.o.glow > 0) for (let i = -10; i < 10; i++) for (let j = -8; j < 8; j++) { const d = Math.hypot(i, j); if (!cell.has(`${i},${j}`) && luck(i, j) < 0.5 * L.o.glow * Math.exp(-d / 5)) put(i, j, 0.02, {}); }
  const N = clamp(Math.round(L.o.rills), 0, 400);
  for (let i = 0; i < N; i++) {
    const [r, c] = [Math.floor((i / N) * D.R), i % D.C];
    const v = D.get(r, c) ?? 0;
    // os fios saem em leque, em maços: quatro feixes densos e o resto espalhado
    // maço: linhas paralelas que seguem um braço até sair do quadro
    const arm = Math.floor(i / 12) % A; const inPack = i % 12 < 7;
    const base = -Math.PI / 4 + (arm % 4) * (Math.PI / 2) + Math.floor(arm / 4) * 0.7 + (luck(arm, 2) - 0.5) * 0.22;
    const a = inPack ? base + ((i % 12) - 3) * 0.05 : luck(i, 5) * TAU;
    const runs = inPack || luck(i, 6) < 0.14;
    const long = runs ? Math.hypot(P.w, P.h) : Math.min(P.w, P.h) * (0.24 + 0.34 * v);
    let [ex, ey] = [cx + Math.cos(a) * long, cy + Math.sin(a) * long];
    // as pontas soltas param em fileiras, uma do lado da outra
    if (!runs && luck(i, 8) < 0.5) ey = cy + Math.round((ey - cy) / (px * 3)) * px * 3;
    const s = Math.min(1, ...[[ex, cx, P.x, P.x + P.w], [ey, cy, P.y, P.y + P.h]].map(([e, o, lo, hi]) => (e < lo ? (lo - o) / (e - o) : e > hi ? (hi - o) / (e - o) : 1)));
    const side = inPack ? ((i % 12) - 3) * px * 0.16 : 0;
    line([[cx - Math.sin(a) * side, cy + Math.cos(a) * side], [cx + (ex - cx) * s, cy + (ey - cy) * s]], cols[Math.min(1, cols.length - 1)], 1.7, { see: 0.66, ...tell(L, D, r, c) });
    if (s === 1) { dot(ex, ey, px * 0.11, deep, tell(L, D, r, c)); if (L.o.axis && i % 11 === 0) k.text(ex + (Math.cos(a) > 0 ? 1 : -1) * px * 0.4, ey, k.fit(D.rows[r], P.w * 0.12, k.T * 0.62, 600), { s: k.T * 0.62, w: 600, al: Math.cos(a) > 0 ? 'l' : 'r', b: 'm', c: deep }); }
  }
  for (const { i, j, v, tip } of cell.values()) { const q = (1 - v) * (cols.length - 0.001); const c = v <= 0.03 ? blend(ground(L), cols.at(-1), 0.28) : blend(cols[Math.min(cols.length - 1, Math.floor(q))], cols[Math.min(cols.length - 1, Math.floor(q) + 1)], (q % 1) * 0.5); L.push({ k: 'rect', x: cx + i * px, y: cy + j * px, w: px + 0.5 * L.u, h: px + 0.5 * L.u, c, ...solid, see: v <= 0.03 ? 0.6 : 0.93, ...tip }); }
}

// ---- painéis azuis: lombada de texto e, do lado, degraus de luz que clareiam conforme o valor ----------------------------------------------
export function lightpanels(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const { rect, line } = pen(L, 0.6);
  const N = clamp(Math.round(L.o.levels), 1, 8);
  const cols = [ground(L), ...(L.colors || [])];
  const at = (t) => { const q = clamp(t, 0, 1) * (cols.length - 1); const j = Math.min(cols.length - 2, Math.floor(q)); return cols.length > 1 ? blend(cols[j], cols[j + 1], q - j) : hex(L, 0); };
  const spines = N * 2;
  const sw = P.w * 0.085 * L.o.thick;
  const lit = Math.max(P.w * 0.05, (P.w - spines * sw) / 1.5);
  const rows = clamp(Math.round(L.o.pieces), 2, 40);
  const fine = clamp(Math.round(L.o.rills), 0, 240);
  let x = P.x;
  for (let p = 0; p < N && x < P.x + P.w; p++) {
    for (let q = 0; q < 2; q++) {
      const r = (p * 2 + q) % D.R;
      rect(x, P.y, sw + L.u, P.h, at(q ? 0.42 : 0.02), tell(L, D, r, 0));
      if (L.o.axis) { const s = Math.min(sw * 0.36, k.T * 1.4); k.text(x + sw * 0.62, P.y + P.h * 0.97, k.fit(`${D.rows[r]} ${L.fmt(D.raw[r][D.C - 1])}`, P.h * 0.72, s, 400), { s, w: 400, al: 'l', b: 'm', rot: -Math.PI / 2, c: '#e8f4ff' }); k.text(x + sw * 0.62, P.y + P.h * 0.03, String(D.cols[(p + q) % D.C]), { s: s * 0.7, w: 400, al: 'r', b: 'm', rot: -Math.PI / 2, c: '#e8f4ff' }); }
      x += sw;
    }
    const w = Math.min(P.x + P.w - x, lit * (p % 2 ? 0.5 : 1));
    if (w <= 0) break;
    for (let j = 0; j < rows; j++) {
      const v = D.at((p + 0.5) / N, (j + 0.5) / rows, true) ?? 0;
      const [y0, h] = [P.y + (j / rows) * P.h, P.h / rows];
      // em cima a luz encosta à esquerda, embaixo à direita: a escada vira no meio
      const low = j >= rows / 2;
      const reach = clamp(0.3 + 0.66 * v, 0.12, 0.98);
      const step = [1, 0.86, 0.7, 0.56, 0.3, 0.14];
      const steps = step.map((t, i) => [t, clamp(reach + i * i * 0.022 * (1 + luck(j, i)), 0, 1)]);
      rect(x, y0, w, h + L.u, at(0.06), tell(L, D, p % D.R, j % D.C));
      for (let i = steps.length - 1; i >= 0; i--) { const ww = w * steps[i][1]; rect(low ? x + w - ww : x, y0, ww, h + L.u, at(steps[i][0]), tell(L, D, p % D.R, j % D.C)); }
      rect(low ? x + w - w * reach * 0.6 : x, y0, w * reach * 0.6, h + L.u, tint(at(1), '#ffffff', 0.45));
      line([[x, y0], [x + w, y0]], at(0.75), 0.9, { see: 0.5 });
    }
    const m = Math.round(fine * (w / P.w)); for (let i = 1; i < m; i++) line([[x + (w * i) / m, P.y], [x + (w * i) / m, P.y + P.h]], at(0.62), 0.9, { see: 0.42 });
    x += w;
  }
}

// ---- quadros de pixel: guirlanda em degrau, xadrezes, etiquetas e pontos sobre uma malha fina ----------------------------------------------
export function pixelquilt(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P, k } = S;
  const { line, rect, dot } = pen(L, 0.5);
  const z = Math.min(P.w / 74, P.h / 54) * L.o.zoom;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const X = (i) => cx + i * z; const Y = (j) => cy + j * z;
  // malha: fina e quase apagada, mas é ela que segura tudo
  for (let i = -33; i <= 33; i += 3) line([[X(i), P.y], [X(i), P.y + P.h]], hex(L, 0), 1, { see: 0.22 }); for (let j = -24; j <= 24; j += 2) line([[P.x, Y(j)], [P.x + P.w, Y(j)]], hex(L, 0), 1, { see: 0.16 });
  // a guirlanda dá a volta; a grossura em cada ponto é o valor
  const lit = new Map(); const n = D.R * D.C;
  for (let q = 0; q < 900; q++) { const t = q / 900; const a = t * TAU - Math.PI / 2; const i = Math.floor(t * n); const [r, c] = [Math.floor(i / D.C), i % D.C]; const v = D.get(r, c) ?? 0; const beat = Math.sin(a * L.o.levels + (L.t || 0) * TAU); const R = 1 + 0.13 * beat; const [x, y] = [Math.cos(a) * 21 * R, Math.sin(a) * 14 * R]; const fat = (0.55 + 2 * v) * L.o.thick * (0.75 + 0.35 * beat); for (let u = Math.floor(x - fat); u <= x + fat; u++) for (let w = Math.floor(y - fat); w <= y + fat; w++) if (Math.hypot(u + 0.5 - x, w + 0.5 - y) < fat) lit.set(`${u},${w}`, [u, w, r, c]); }
  for (const [u, w, r, c] of lit.values()) rect(X(u), Y(w), z + 0.5 * L.u, z + 0.5 * L.u, hex(L, 0), tell(L, D, r, c));
  // xadrezes: casas deitadas, como o quadradinho da tela
  const M = clamp(Math.round(L.o.pieces), 0, 14); const spots = [[-31, -20, 3, 3], [-33, -11, 3, 10], [22, -4, 3, 7], [22, 4, 3, 3], [22, -20, 3, 3], [-31, 6, 6, 4], [16, 9, 6, 6], [-8, -23, 4, 2], [4, 19, 5, 2], [-20, 17, 3, 4], [30, -12, 2, 6], [-12, 20, 4, 2], [10, -22, 3, 2], [-33, 18, 2, 3]];
  spots.slice(0, M).forEach(([i, j, a, b], m) => { const [r, c] = [m % D.R, (m * 3) % D.C]; const v = D.get(r, c) ?? 0; const [c0, c1] = [hex(L, m + 1), hex(L, m + 2)]; const kind = m === 4 || m === 5 || m === 6 ? 1 : 0; if (kind) { rect(X(i), Y(j), a * z * 2, b * z * 0.9, c0, tell(L, D, r, c)); if (m === 5) rect(X(i + 6), Y(j), a * z, b * z * 0.9, c1); if (L.o.axis && m === 4) [0, 1, 2].forEach((q) => k.text(X(i + 0.4), Y(j + 0.5 + q * 0.8), k.fit(`${D.rows[q % D.R]} ${L.fmt(D.raw[q % D.R][c])}`, a * z * 1.8, z * 0.7, 600), { s: z * 0.7, w: 600, al: 'l', b: 'm', c: ground(L) })); for (let q = 0; q < 5; q++) dot(X(i + 0.6 + luck(m, q) * a * 1.8), Y(j + 0.5 + luck(m, q + 9) * b * 0.7), z * 0.14, ground(L)); return; } for (let u = 0; u < a; u++) for (let w = 0; w < b; w++) { const on = (u + w) % 2 === 0; if (on || m % 2) rect(X(i + u * 2), Y(j + w), z * 2 + 0.4 * L.u, z + 0.4 * L.u, on ? c0 : c1, { see: 0.75 + 0.25 * v, ...tell(L, D, r, c) }); } });
  for (let q = 0; q < 26 * L.o.density; q++) dot(X(-31 + Math.floor(luck(q, 1) * 31) * 2), Y(4 + Math.floor(luck(q, 2) * 9) * 2), z * 0.17, hex(L, 0));
  if (L.o.axis) { const room = z * 40; const s = Math.max(z * 2.4, Math.min(z * 9.5, (z * 9.5 * room) / Math.max(1, k.wide(D.rows[0], z * 9.5, 700)))); k.text(cx, cy - z, k.fit(D.rows[0], room * 1.02, s, 700), { s, w: 700, al: 'c', b: 'm', c: tint(hex(L, 4), '#ffffff', 0.1) }); }
}

// ---- poça de bolinhas: a luz sobe do pé e as bolinhas se juntam onde o valor é maior --------------------------------------------------------
export function dotpool(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { rect, line, dot } = pen(L, 0.7);
  const own = L.colors || [];
  const E = 90;
  const start = clamp(0.36 * L.o.soft, 0, 0.9);
  for (let e = 0; e < E; e++) { const v = clamp(((e + 0.5) / E - start) / (1 - start), 0, 1); const c = v < 0.42 ? blend(ground(L), own[0] || '#4040ff', v / 0.42) : blend(own[0] || '#4040ff', own[1] || own[0] || '#f06040', (v - 0.42) / 0.58); rect(P.x, P.y + (e / E) * P.h, P.w, P.h / E + 0.6 * L.u, c); }
  const C = clamp(Math.round(L.o.levels), 3, 60);
  const st = P.w / C;
  const R = Math.ceil(P.h / st);
  const ink = tint(ground(L), '#000000', 0.45);
  const pale = tint(own.at(-1) || '#f0a040', '#fff8f0', 0.8);
  for (let i = 1; i < C; i++) line([[P.x + i * st, P.y + P.h * (start + 0.1)], [P.x + i * st, P.y + P.h]], ink, 0.8, { see: 0.6 });
  const on = new Map();
  for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
    const [r, c] = D.near((j + 0.5) / R, (i + 0.5) / C);
    const v = D.at((j + 0.5) / R, (i + 0.5) / C) ?? 0;
    const low = 1 - j / Math.max(1, R * 0.56);
    if (luck(i * 3 + 1, j * 5 + 2) < clamp((low * 0.8 + (v - 0.5) * 0.5) * L.o.density + (j ? 0 : 0.3), 0, 1)) on.set(`${i},${j}`, [i, j, r, c]);
  }
  const at = (i, j) => [P.x + (i + 0.5) * st, P.y + P.h - (j + 0.42) * st];
  for (const [i, j, r, c] of on.values()) {
    const [x, y] = at(i, j);
    dot(x, y + st * 0.02 * wave(L, i / C + j * 0.1), st * 0.5 * L.o.thick, pale, tell(L, D, r, c));
    // vizinhas se colam com um pescoço, sem virar retângulo
    if (L.o.sheer > 0) { const nw = st * 0.36 * L.o.sheer; if (on.has(`${i + 1},${j}`)) rect(x, y - nw, st, nw * 2, pale); if (on.has(`${i},${j + 1}`)) rect(x - nw, y - st, nw * 2, st, pale); }
  }
  let q = 0;
  for (const [i, j, r, c] of on.values()) { if (luck(i, j + 9) > 0.16 || q > 7) continue; q++; const [x, y] = at(i, j); line([[x - st * 0.4, y + st * 0.3], [Math.min(P.x + P.w, x + st * 2.6), y + st * 0.3]], ink, 0.9); if (L.o.axis) k.text(x - st * 0.3, y + st * 0.08, L.fmt(D.raw[r]?.[c] ?? 0), { s: st * 0.26, w: 500, al: 'l', b: 'm', c: ink }); }
}
