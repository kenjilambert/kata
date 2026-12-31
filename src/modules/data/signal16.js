// Cartazes de dado, nona parte: tiras de luz, ficha impressa em camadas, fileiras de sinais,
// tela de laboratório e painéis com bolinhas.
import { tell as say } from './art.js';
import { TAU, clamp, mix, luck, wave } from './signal.js';
import { hex, full, tint, lump } from './signal7.js';
import { blend } from './mix.js';
import { page } from './signal8.js';
import { fiveCells } from '../../core/blockLetters.js';

const tell = (L, D, r, c) => ({ tip: say(L, D, r, c) });
const solid = { solid: true };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const ground = (L) => (typeof L.ground === 'string' ? L.ground : typeof L.bg === 'string' ? L.bg : '#101010');
// tinta que soma precisa de papel: com fundo escuro entra a cor mais clara da paleta, quase branca
const lit = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; };
const sheet = (L) => (lit(ground(L)) > 120 ? ground(L) : tint([...L.colors].sort((a, b) => lit(b) - lit(a))[0], '#ffffff', 0.55));
const pen = (L, w0 = 1) => {
  const w = L.u * L.o.weight * w0;
  return {
    line: (p, c, z = 1, more) => L.push({ k: 'line', p, c, w: z * w, flat: true, sharp: true, ...more }),
    dot: (x, y, r, c, more) => L.push({ k: 'dot', x, y, r, c, ...solid, ...more }),
    rect: (x, y, ww, h, c, more) => L.push({ k: 'rect', x, y, w: ww, h, c, ...solid, ...more }),
    w,
  };
};
const pixelText = (rect, t, x, y, z, c, al = 'l') => { let w = 0; const parts = String(t).split(' ').map((p) => { const f = fiveCells(p); const at = w; w += f.w + 3; return [f.cells, at]; }); w -= 3; const x0 = al === 'r' ? x - w * z : al === 'c' ? x - (w * z) / 2 : x; for (const [cells, at] of parts) for (const [i, j] of cells) rect(x0 + (at + i) * z, y + j * z, z * 0.94, z * 0.94, c); return w * z; };

// ---- tiras de luz: cada coluna é uma fatia; as faixas sobem e descem com o valor e brilham em risco fino ----------------------------------
export function lightstrips(L) {
  const S = page(L, { most: 40 });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.pieces), 4, 120);
  const B = clamp(Math.round(L.o.levels), 1, 8);
  const cols = (L.colors || ['#ffffff']).map(rgb);
  const bg = rgb(ground(L));
  const lines = clamp(L.o.rills, 20, 400);
  const strips = Array.from({ length: C }, (_, c) => {
    const t = (c + 0.5) / C;
    const out = [];
    for (let b = 0; b < B; b++) {
      const v = D.at(t, (b + 0.5) / B, true) ?? 0;
      const turn = b % 2 ? -1 : 1;
      const mid = (b + 0.5) / B + ((0.5 - v) * 0.18 + turn * 0.13 * Math.sin(t * TAU * 1.05 + b * 2.4 + (L.t || 0) * TAU)) * L.o.bend * (3 / B);
      const half = (0.05 + 0.055 * (0.5 + 0.5 * Math.sin(t * TAU * 0.8 + b * 1.7)) + 0.05 * v) * L.o.tall * (3 / B) * (0.75 + 0.5 * luck(c, b + 3));
      if (luck(c, b * 7 + 1) < 0.05) continue;
      const n = 3 + Math.floor(luck(c, b + 20) * 5);
      let y = mid - half;
      for (let i = 0; i < n; i++) { const h = ((2 * half) / n) * (0.4 + 1.2 * luck(c * 3 + i, b + 30)); out.push({ y0: y, y1: y + h * 0.95, s: 0.4 + 0.55 * luck(c + i * 5, b + 40), id: c * 17 + i * 5 + b, hue: Math.floor(luck(c + i, b + 50) * cols.length) }); y += h; }
      if (luck(c, b + 60) < 0.3) { const h = half * 0.24; out.push({ y0: mid - half * 1.55, y1: mid - half * 1.55 + h, s: 0.85, id: c * 11 + b, hue: Math.floor(luck(c, b + 61) * cols.length) }); }
    }
    return out;
  });
  const fill = (d, W, H) => {
    for (let i = 0; i < d.length; i += 4) { d[i] = bg[0]; d[i + 1] = bg[1]; d[i + 2] = bg[2]; d[i + 3] = 255; }
    const gap = Math.max(1, (W / C) * 0.035 * L.o.gap * 10);
    strips.forEach((list, c) => {
      const x0 = Math.round((c / C) * W + gap / 2); const x1 = Math.round(((c + 1) / C) * W - gap / 2);
      for (const s of list) for (let y = Math.max(0, Math.floor(s.y0 * H)); y < Math.min(H, s.y1 * H); y++) {
        const q = clamp((y / H - s.y0) / (s.y1 - s.y0), 0, 1);
        const ln = Math.floor((y / H) * lines);
        // risco a risco: um claro, um escuro; na borda de cima e de baixo a cor se separa
        const a = 0.56 + 0.7 * (luck(ln, s.id) - 0.5) * L.o.sheer + 0.22 * lump(q * 5, s.id * 0.7, 3);
        const beat = 0.72 + 0.28 * Math.cos((y / H) * lines * TAU);
        const edge = Math.max(0, 1 - q * 7) + Math.max(0, 1 - (1 - q) * 7);
        const hue = cols[(s.hue + (luck(ln, s.id + 9) < 0.18 ? 1 : 0)) % cols.length];
        const paint = clamp(0.16 + 0.34 * edge + (luck(ln, s.id + 5) < 0.16 ? 0.5 : 0), 0, 1) * L.o.tint;
        const side = 1 - 0.9 * edge * 0.28;
        for (let x = x0; x < x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          const spark = luck(x, y) > 0.985 ? 0.5 : 0;
          const k = clamp((a + spark) * beat * side * s.s * 1.95 * (0.9 + 0.16 * Math.sin(u * 3.1)), 0, 1);
          const j = (y * W + x) * 4;
          for (let e = 0; e < 3; e++) d[j + e] = clamp(k * mix([226, 234, 255][e], hue[e] * 1.25, clamp(paint, 0, 1)), 0, 255);
        }
      }
    });
  };
  L.push({ k: 'field', ...P, px: 1200, fill, ramp: L.colors });
  strips.forEach((list, c) => list.forEach((s) => L.push({ k: 'rect', x: P.x + (c / C) * P.w, y: P.y + s.y0 * P.h, w: P.w / C, h: (s.y1 - s.y0) * P.h, c: hex(L, s.hue), ...solid, see: 0.001, ...tell(L, D, ...D.near((c + 0.5) / C, clamp((s.y0 + s.y1) / 2, 0, 0.99))) })));
}

// ---- ficha impressa: tintas transparentes que se multiplicam por cima de uma malha registrada torta ----------------------------------------
export function inkcard(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P, k } = S;
  const { line } = pen(L, 0.6);
  const paper = rgb(sheet(L)).map((v) => v / 255);
  const ink = (i) => rgb(full(L, i)).map((v) => v / 255);
  const C = clamp(Math.round(L.o.rills), 4, 60);
  const [gx, gy, gw] = [0.17, 0.1, 0.64];
  const step = (gw * P.w) / C;
  const R = Math.max(2, Math.round((0.83 * P.h) / step));
  const gh = (R * step) / P.h;
  const v = (i) => D.get(i % D.R, (i * 3) % D.C) ?? 0;
  const at = (a) => gx + (a / C) * gw; const down = (b) => gy + (b / R) * gh;
  // posição: presa na malha. tamanho: o valor. cor: a do tema
  const blocks = [
    [0.085, down(0), at(Math.round(C * 0.1)), down(Math.round(R * (0.3 + 0.12 * v(0)))), 0, 0.96], [0.05, down(Math.round(R * 0.62)), at(Math.round(C * 0.16)), down(R) + 0.04, 0, 0.96],
    [at(Math.round(C * 1.03)), down(0) - 0.01, 0.965, down(Math.round(R * (0.34 + 0.1 * v(1)))), 2, 0.86], [at(Math.round(C * 0.95)), down(Math.round(R * 0.62)), 0.91, down(R) + 0.035, 3, 0.9],
    [at(0), down(0), at(Math.round(C * 0.28)), down(Math.round(R * (0.32 + 0.1 * v(2)))), 1, 0.66], [at(Math.round(C * 0.26)), down(Math.round(R * 0.12)), at(Math.round(C * 0.46)), down(Math.round(R * 0.32)), 3, 0.96],
    [at(Math.round(C * 0.22)), down(Math.round(R * 0.74)), at(Math.round(C * 0.38)), down(Math.round(R * 0.93)), 2, 0.9], [at(Math.round(C * 0.58)), down(Math.round(R * 0.74)), at(Math.round(C * 0.78)), down(Math.round(R * 0.93)), 4, 0.97],
    [at(0), down(Math.round(R * 0.72)), at(Math.round(C * 0.2)), down(Math.round(R * 0.95)), 1, 0.4], [at(0), down(R * 0.975), at(C), down(R) + 0.05, 2, 0.4],
  ].slice(0, clamp(Math.round(L.o.pieces), 0, 10)).map((b) => ({ x0: b[0], y0: b[1], x1: b[2], y1: b[3], c: ink(b[4]), a: b[5] * clamp(L.o.sheer, 0, 1.1) }));
  const net = ink(2); const hot = ink(5); const warm = ink(0);
  const off = 0.08 * L.o.bend;
  const fill = (d, W, H) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, w] = [(x + 0.5) / W, (y + 0.5) / H];
      const c = [...paper];
      const g = 1 - 0.05 * lump(u * 70, w * 90, 2) - 0.035 * luck(x, y);
      const ply = (q, a) => { for (let e = 0; e < 3; e++) c[e] *= 1 - a + a * q[e]; };
      const wear = 0.9 + 0.16 * lump(u * 34, w * 46, 7);
      if (u > at(0) - 0.01 && u < at(C) + 0.012 && w > down(0) - 0.008 && w < down(R) + 0.01) {
        const [a, b] = [((u - gx) / gw) * C, ((w - gy) / gh) * R];
        const [fx, fy] = [a - Math.floor(a), b - Math.floor(b)];
        const [r, cc] = [Math.floor(b) % D.R, Math.floor(a) % D.C];
        const val = D.get(Math.max(0, r), Math.max(0, cc)) ?? 0;
        // a malha azul deixa a janela; a laranja vem depois, fora de registro, e sobra amarelo dos lados
        const m = 0.2; const win = fx > m && fx < 1 - m && fy > m && fy < 1 - m;
        if (!win) ply(net, 0.62 * wear);
        const z = 0.12 + 0.16 * val; const hit = fx > m + off && fx < m + off + 0.24 + z && fy > m - 0.07 && fy < 1 - m + 0.05;
        if (win) ply(warm, 0.5);
        if (hit && win) ply(hot, 0.92 * wear); else if (hit) ply(hot, 0.34);
      }
      for (const b of blocks) if (u > b.x0 && u < b.x1 && w > b.y0 && w < b.y1) ply(b.c, b.a * wear);
      const j = (y * W + x) * 4;
      for (let e = 0; e < 3; e++) d[j + e] = clamp(c[e] * g * 255, 0, 255);
      d[j + 3] = 255;
    }
  };
  L.push({ k: 'field', ...P, px: 1200, fill, ramp: L.colors });
  const X = (u) => P.x + u * P.w; const Y = (w) => P.y + w * P.h;
  const dark = '#2c2820';
  // riscos de lápis e furos da ficha
  [[0.04, 0.02, 0.9, 0.02], [0.02, 0.52, 0.93, 0.52], [0.02, 0.96, 0.9, 0.96], [0.04, 0.02, 0.04, 0.5], [at(C) + 0.03, 0.03, at(C) + 0.03, 0.94], [at(C) + 0.05, 0.03, at(C) + 0.05, 0.94]].forEach((q) => line([[X(q[0]), Y(q[1])], [X(q[2]), Y(q[3])]], dark, 1, { see: 0.5 }));
  for (let i = 0; i <= 12; i++) line([[X(at((i / 12) * C)), Y(0.03)], [X(at((i / 12) * C)), Y(0.095)]], dark, 0.8, { see: 0.45 });
  line([[X(0.03), Y(0.02)], [X(0.2), Y(0.12)]], hex(L, 1), 1, { see: 0.7 }); line([[X(at(C * 0.4)), Y(0.24)], [X(at(C * 0.66)), Y(0.34)]], dark, 0.9, { see: 0.5 });
  [[at(C * 0.86), 0.15], [0.9, 0.15], [0.9, 0.38], [at(C * 0.99), 0.66], [0.89, 0.66], [0.89, 0.9], [0.14, 0.9]].forEach((q) => L.push({ k: 'dot', x: X(q[0]), y: Y(q[1]), r: P.w * 0.012, c: sheet(L), ...solid }));
  if (L.o.axis) {
    const s = P.w * 0.024; const T = (t, u, w, z = 1, more = {}) => k.text(X(u), Y(w), String(t), { s: s * z, w: 500, al: 'l', b: 'm', c: dark, ...more });
    D.rows.slice(0, 6).forEach((t, i) => { const q = L.fmt(D.raw[i]?.[0] ?? 0); T(q, 0.055, [0.33, 0.6, 0.69, 0.78, 0.86, 0.92][i], 1.05); T(k.fit(t, P.w * 0.1, s * 0.6, 500), 0.055, [0.35, 0.62, 0.71, 0.8, 0.88, 0.94][i], 0.6); });
    T(k.fit(D.rows[0], P.w * 0.4, s * 1.2, 700), 0.17, 0.975, 1.2, { w: 700, c: hex(L, 2) }); T(k.fit(D.rows[1] || '', P.w * 0.3, s, 500), at(C * 0.12), 0.055, 0.9);
    T(k.fit(D.rows[2] || '', P.h * 0.2, s, 500), 0.93, 0.3, 1, { rot: -Math.PI / 2 }); T(k.fit(D.rows[3] || '', P.h * 0.2, s * 1.2, 500), 0.15, 0.86, 1.2, { rot: -Math.PI / 2 });
  }
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) L.push({ k: 'rect', x: X(at(c)), y: Y(down(r)), w: step, h: step, c: hex(L, 5), ...solid, see: 0.001, ...tell(L, D, r % D.R, c % D.C) });
}

// ---- fileiras de sinais: tudo preso na mesma malha; a barra cheia é o valor e os riscos continuam por trás --------------------------------
export function signlayers(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P } = S;
  const C = clamp(Math.round(L.o.rills), 16, 200);
  const g = P.w / C;
  const R = Math.ceil(P.h / g);
  const N = clamp(Math.round(L.o.levels), 1, 90);
  const { line, dot, rect } = pen(L, 1);
  const w = (g / L.u) * 0.3;
  const X = (i) => P.x + i * g; const Y = (j) => P.y + j * g;
  const roll = L.t == null ? 0 : L.t;
  const slash = (i, j, s, c, m) => { if (i + s < 0 || i > C) return; line([[X(i), Y(j)], [X(i + s), Y(j + s)]], c, w, m); };
  const KIND = {
    // riscos paralelos, um a cada tantos quadradinhos
    slash: (i0, i1, j, h, c, m, q) => { const gap = [2, 2, 3, 4][q % 4]; for (let i = i0 - (i0 % gap); i < i1; i += gap) slash(i + 0.2, j + 0.2, Math.min(h, 2) - 0.4, c, m); if (h > 3) for (let i = i0 - (i0 % gap); i < i1; i += gap) slash(i + 0.2, j + 2.2, Math.min(h - 2, 2) - 0.4, c, m); },
    long: (i0, i1, j, h, c, m) => { for (let i = i0; i < i1; i += 2) slash(i, j, h, c, m); },
    dots: (i0, i1, j, h, c, m, q) => { const gap = q % 3 ? 1 : 2; for (let i = i0; i < i1; i += gap) for (let u = 0; u < h; u += gap) dot(X(i + 0.5), Y(j + u + 0.5), g * (q % 5 === 0 ? 0.4 : 0.25) * Math.min(1.6, L.o.weight), c, m); },
    cross: (i0, i1, j, h, c, m) => { for (let i = i0 - (i0 % 2); i < i1; i += 2) for (let u = 0; u + 1.2 < h; u += 2) { line([[X(i + 0.3), Y(j + u + 0.3)], [X(i + 1.5), Y(j + u + 1.5)]], c, w, m); line([[X(i + 1.5), Y(j + u + 0.3)], [X(i + 0.3), Y(j + u + 1.5)]], c, w, m); } },
    // trama: riscos dos dois lados, sobra um furinho no meio
    mesh: (i0, i1, j, h, c, m) => { for (let i = i0 - h; i < i1; i++) { const a = Math.max(0, i0 - i); const b = Math.min(h, i1 - i); if (b > a) { line([[X(i + a), Y(j + a)], [X(i + b), Y(j + b)]], c, w * 1.15, m); line([[X(i + a), Y(j + h - a)], [X(i + b), Y(j + h - b)]], c, w * 1.15, m); } } },
    wide: (i0, i1, j, h, c, m) => { for (let i = i0 - h; i < i1; i += 2) { const a = Math.max(0, i0 - i); const b = Math.min(h, i1 - i); if (b > a) { line([[X(i + a), Y(j + a)], [X(i + b), Y(j + b)]], c, w * 1.1, m); line([[X(i + a), Y(j + h - a)], [X(i + b), Y(j + h - b)]], c, w * 1.1, m); } } },
  };
  let j = -1;
  for (let n = 0; j < R; n++) {
    const h = 2 + Math.floor(luck(n, 1) * 3);
    const [r, c0] = [n % D.R, (n * 5) % D.C];
    const v = D.get(r, c0) ?? 0;
    const tip = tell(L, D, r, c0);
    const move = Math.round(roll * C * (n % 2 ? 1 : -1)) || 0;
    const busy = luck(n, 2) < 0.94 / Math.max(0.2, L.o.bend) ;
    if (busy) {
      // fundo: um ou dois trechos de risco solto que somem num lado
      const cut = Math.round(C * (0.15 + 0.8 * luck(n, 4)));
      const [a, b] = luck(n, 5) < 0.5 ? [0, cut] : [cut, C];
      const under = ['slash', 'slash', 'long', 'dots', 'cross', 'slash'][Math.floor(luck(n, 6) * 6)];
      KIND[under](a, b, j, h, hex(L, Math.floor(luck(n, 7) * L.n)), tip, Math.floor(luck(n, 8) * 9));
      if (luck(n, 30) < 0.62) { const a2 = Math.round(luck(n, 31) * C * 0.8); KIND[['slash', 'dots', 'long', 'cross', 'dots'][Math.floor(luck(n, 32) * 5)]](a2, Math.min(C, a2 + Math.round(C * (0.12 + 0.5 * luck(n, 33)))), j, h, full(L, Math.floor(luck(n, 34) * 97)), tip, Math.floor(luck(n, 35) * 9)); }
      if (luck(n, 9) < 0.72) KIND[luck(n, 10) < 0.6 ? 'slash' : 'dots'](luck(n, 5) < 0.5 ? cut : 0, luck(n, 5) < 0.5 ? C : cut, j, h, hex(L, Math.floor(luck(n, 11) * L.n)), tip, 1 + Math.floor(luck(n, 12) * 3));
      // frente: a barra do valor, e às vezes uma segunda colada nela
      if (n % Math.max(1, Math.round(26 / N)) === 0 && luck(n, 13) < 0.8) {
        const long = Math.max(3, Math.round(C * (0.06 + 0.5 * v * luck(n, 14) * 1.5)));
        const at = (Math.round(luck(n, 15) * (C - long * 0.6)) + move + C * 2) % C;
        const col = Math.floor(luck(n, 16) * L.n);
        const top = Math.max(2, h - (luck(n, 17) < 0.4 ? 1 : 0));
        rect(X(at), Y(j), Math.min(long, C - at) * g, top * g, ground(L), tip);
        if (luck(n, 36) < 0.3) rect(X(at), Y(j), Math.min(long, C - at) * g, top * g, full(L, col + 3), tip);
        KIND[luck(n, 18) < 0.8 ? 'mesh' : 'dots'](at, Math.min(C, at + long), j, top, hex(L, col), tip, 5);
        const next = Math.round(long * 0.5 * luck(n, 19)); if (next > 2 && at + long < C) KIND[luck(n, 20) < 0.5 ? 'wide' : 'mesh'](at + long, Math.min(C, at + long + next), j, top, hex(L, col + 1), tip, 4);
      }
    }
    j += h + (luck(n, 21) < 0.25 ? 1 : 0);
  }
}

// ---- tela de laboratório: disco de medidas numa malha; cor ou número, e a ficha escrita do lado ----------------------------------------------
export function labwafer(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P } = S;
  const { line, rect } = pen(L, 1);
  const N = clamp(Math.round(L.o.rills), 6, 60);
  const side = Math.min(P.h * 0.68, P.w * 0.56);
  const s = side / N;
  const words = L.o.axis;
  const [x0, y0] = [words ? P.x + P.w * 0.33 : P.x + (P.w - side) / 2, P.y + (P.h - side) * (words ? 0.42 : 0.5)];
  // tela de tubo: a malha entorta de leve
  const bow = 0.02 * L.o.bend;
  const at = (i, j) => { const [u, v] = [(i / N) * 2 - 1, (j / N) * 2 - 1]; return [x0 + (i + bow * N * 0.5 * u * v * v) * s, y0 + (j + bow * N * 0.5 * (v * u * u - 0.6 * u)) * s]; };
  const pal = L.colors || ['#ffffff'];
  const red = hex(L, 3); const mint = tint(hex(L, 5), '#a0f0d8', 0.6);
  const rowsIn = L.o.values;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [u, w] = [(i + 0.5) / N, (j + 0.5) / N];
    const d = Math.hypot(u - 0.5, w - 0.5) * 2;
    const [r, c] = D.near(u, w);
    const v = D.at(u, w) ?? 0;
    // no miolo quase tudo dá certo; perto da borda cai, e fora do disco é zero
    const q = d > 0.99 ? 0 : clamp((1.24 - d * d * 1.22 * L.o.tall) * (0.62 + 0.5 * v) + (luck(i * 3, j * 7) - 0.5) * 0.85 * L.o.sheer, 0, 0.999);
    const n = Math.floor(q * pal.length);
    const tip = tell(L, D, r, c);
    if (rowsIn) { const num = Math.round(q * 13); const [x, y] = at(i + 0.5, j + 0.5); const z = s * 0.085; pixelText((a, b, ww, hh, cc) => rect(a, b, ww, hh, cc, tip), num, x, y - z * 2.5, z, num < 1 ? hex(L, 0) : num < 6 ? red : tint(hex(L, 5), '#ffffff', 0.4), 'c'); continue; }
    const m = 0.055 + 0.5 * L.o.gap; const [a, b, e, f] = [at(i + m, j + m), at(i + 1 - m, j + m), at(i + 1 - m, j + 1 - m), at(i + m, j + 1 - m)];
    L.push({ k: 'poly', p: [a, b, e, f], c: pal[n], ...solid, ...tip });
    // valor no meio do caminho: metade dos pontinhos já é da cor seguinte
    const f1 = (q * pal.length) % 1; if (f1 > 0.45 && n + 1 < pal.length && s > 6 * L.u) { const M = 8; const z = (s * (1 - 2 * m)) / M; for (let y = 0; y < M; y++) for (let x = y % 2; x < M; x += 2) rect(a[0] + x * z, a[1] + y * z, z, z, pal[n + 1], { see: 0.85, ...tip }); }
  }
  const curve = (f, n = 24) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  [curve((t) => at(t * N, 0)), curve((t) => at(N, t * N)), curve((t) => at(t * N, N)), curve((t) => at(0, t * N))].forEach((p) => line(p, red, 1.5));
  line(curve((t) => [x0 + side / 2 + Math.cos(t * TAU) * side * 0.512, y0 + side / 2 + Math.sin(t * TAU) * side * 0.512], 120), mint, 1.6);
  const z = side * 0.0042;
  if (words) {
    for (let i = 0; i < N; i++) { const [a, b] = at(i + 0.5, -0.1); pixelText(rect, i + 1, a, b - z * 6, z * 0.86, red, 'c'); const [c, d] = at(-0.25, i + 0.5); pixelText(rect, i + 1, c, d - z * 2, z * 0.86, red, 'r'); }
    const left = P.x + P.w * 0.035; const right = x0 - s * 1.6; const big = z * 1.75;
    const name = String(L.title || D.rows[0] || '').toUpperCase().split(/\s+/).slice(0, 3); name.forEach((t, i) => { const f = Math.min(big, (right - left) / Math.max(1, fiveCells(t).w)); pixelText(rect, t, right, y0 - s * 0.2 + i * big * 7.4, f, red, 'r'); });
    D.rows.slice(0, 5).forEach((t, i) => { const y = y0 + side * (0.3 + [0, 0.08, 0.22, 0.33, 0.44][i]); const num = L.fmt(D.raw[i]?.[0] ?? 0); const nw = fiveCells(num).w * z * 1.15; const f = Math.min(z * 1.15, (right - left - nw - 8 * z) / Math.max(1, t.length * 4.6)); pixelText(rect, t, left, y, f, red); pixelText(rect, num, right, y, z * 1.15, tint(hex(L, 5), '#ffffff', 0.55), 'r'); });
    const foot = D.cols.filter(Boolean); [0, 0.13, 0.27, 0.5, 0.66, 0.82, 0.96].forEach((t, i) => foot[i] && pixelText(rect, foot[i], P.x + P.w * (0.04 + 0.9 * t), y0 + side + z * 9, z * 1.15, i === 6 ? red : i % 3 === 1 ? tint(hex(L, 5), '#ffffff', 0.4) : i % 2 ? hex(L, 5) : tint(mint, '#40ff90', 0.35)));
  }
}

// ---- painéis e bolinhas: uma faixa é chuva de bolinha, a outra é parede de placas; correntinhas cruzam tudo -----------------------------------
export function dotpanels(L) {
  const S = page(L, { most: 80 });
  if (!S) return;
  const { D, P } = S;
  const { line, dot, rect } = pen(L, 0.55);
  const own = L.colors || [];
  const night = tint(ground(L), '#000000', 0.2); const white = '#f0f4fc';
  const inks = [...own, night, night, white, white, white, own[0]];
  const pick = (a, b, v = 0) => inks[Math.floor((luck(a, b) * 0.75 + v * 0.25) * inks.length * 0.999)];
  const B = clamp(Math.round(L.o.levels), 1, 12);
  // as faixas alternam: bolinha, placas, fios
  const parts = Array.from({ length: B }, (_, i) => ({ w: [0.62, 0.7, 0.2, 0.66, 1.2, 0.34, 0.9][i % 7] * (0.8 + 0.4 * luck(i, 1)), kind: ['dots', 'plates', 'threads', 'dots', 'plates', 'threads', 'plates'][i % 7] }));
  const all = parts.reduce((a, b) => a + b.w, 0);
  const u = Math.min(P.w, P.h);
  let x = P.x;
  const clip = [];
  parts.forEach((p, i) => {
    const w = (p.w / all) * P.w;
    const v0 = D.get(i % D.R, 0) ?? 0;
    if (p.kind === 'dots') {
      let y = P.y; const cuts = 3; const hs = Array.from({ length: cuts }, (_, q) => 0.5 + (D.get(i % D.R, q % D.C) ?? 0) + luck(i, q + 5)); const sum = hs.reduce((a, b) => a + b, 0);
      hs.forEach((h, q) => { const hh = (h / sum) * P.h; const base = [own[0], own[2] || own[0], night][(q + (i > 2 ? 1 : 0)) % 3]; const nx = tint(base, '#ffffff', 0.35); for (let e = 0; e < 20; e++) rect(x + (e / 20) * w, y, w / 20 + 0.6 * L.u, hh + 0.6 * L.u, blend(base, nx, e / 19), tell(L, D, i % D.R, q % D.C)); y += hh; });
      const n = Math.round((clamp(L.o.pieces, 0, 9000) * p.w) / all);
      for (let q = 0; q < n; q++) { const [r, c] = [(i + q) % D.R, (q * 7) % D.C]; const v = D.get(r, c) ?? 0; const rr = Math.min(w * 0.2, u * (0.004 + 0.016 * (0.45 * v + 0.55 * luck(q, i + 30)))) * L.o.thick; clip.push([clamp(x + luck(q, i + 10) * w, x + rr * 0.6, x + w - rr * 0.6), P.y + luck(q, i + 20) * P.h, rr, pick(q, i + 40), r, c]); }
    } else if (p.kind === 'plates') {
      const lanes = Math.max(2, Math.round((clamp(L.o.rills, 2, 120) * p.w) / all));
      let xx = x; const ws = Array.from({ length: lanes }, (_, q) => 0.1 + luck(q, i + 50) ** 3.4 * 4); const sw = ws.reduce((a, b) => a + b, 0);
      ws.forEach((z, q) => { const lw = (z / sw) * w; let y = P.y; let m = 0; while (y < P.y + P.h) { const [r, c] = [(i + m) % D.R, (q + m) % D.C]; const v = D.get(r, c) ?? 0; const hh = P.h * (luck(q * 5 + m, i + 60) < 0.3 ? 0.03 : 0.1 + 0.34 * luck(q + m * 3, i + 61) * (0.5 + v)); const c0 = pick(q * 7 + m, i + 70, v); rect(xx, y, lw + 0.4 * L.u, Math.min(hh, P.y + P.h - y), c0, tell(L, D, r, c)); if (luck(q + m, i + 80) < 0.12 && lw > u * 0.014) { const y1 = Math.min(P.y + P.h, y + hh); L.push({ k: 'poly', p: [[xx, y], [xx + lw / 2, (y + y1) / 2], [xx, y1]], c: pick(m, q + 90), ...solid }); line([[xx, y], [xx + lw, y1]], night, 1.2); line([[xx + lw, y], [xx, y1]], night, 1.2); } line([[xx, y], [xx + lw, y]], night, 1.3); y += hh; m++; } line([[xx, P.y], [xx, P.y + P.h]], night, 1.3); xx += lw; });
    } else {
      rect(x, P.y, w + L.u, P.h, night); const n = Math.round(26 * (w / u) * 8);
      for (let q = 0; q < n; q++) { const v = D.get(q % D.R, i % D.C) ?? 0; const y = P.y + luck(q, i + 95) * P.h * 0.8; rect(x + luck(q, i + 96) * w, y, u * (0.0014 + 0.006 * luck(q, i + 97) ** 3), P.h * (0.08 + 0.4 * v * luck(q, i + 98)), pick(q, i + 99), tell(L, D, q % D.R, i % D.C)); }
    }
    x += w;
  });
  clip.sort((a, b) => b[2] - a[2]).forEach(([a, b, r, c, i, j]) => dot(a, b, r, c, tell(L, D, i, j)));
  // correntinhas: quadradinhos e pontos enfileirados, e uma onda pontilhada
  const M = clamp(Math.round(L.o.bins), 0, 40);
  for (let m = 0; m < M; m++) { const y = P.y + ((m + 0.5) / M) * P.h * 0.98; const a = luck(m, 7) * 0.5; const b = Math.min(1, a + 0.3 + 0.6 * luck(m, 8)); const z = u * 0.0042; for (let t = P.x + a * P.w, q = 0; t < P.x + b * P.w; t += z * (1.5 + luck(q, m) * 1.4), q++) rect(t, y + (luck(q, m + 5) - 0.5) * z * 0.6, z * 0.85, z * 0.85, q % 3 ? pick(q, m + 6) : night); }
  if (M) for (let q = 0; q < 120; q++) { const t = q / 119; dot(P.x + P.w * (0.62 + 0.38 * t), P.y + P.h * (0.05 + 0.034 * Math.sin(t * 26 + (L.t || 0) * TAU)), u * 0.0011 * (1 + (q % 2)), night); }
}
