// Cartazes de dado: montanha gravada em linhas, cidade isométrica, colagem
// impressa, arcos de escama e totem em retícula. Tudo sai da tabela.
import { blend } from './mix.js';
import { wait } from './layouts.js';
import { TAU, clamp, mix, luck, wave, list, quad } from './signal.js';
import { fiveCells } from '../../core/blockLetters.js';

export const hex = (L, i) => L.colors?.[((Math.round(i) % L.colors.length) + L.colors.length) % L.colors.length] ?? Math.abs(Math.round(i)) % L.n;
/** A paleta inteira, até a cor parecida com o fundo: aqui o fundo é pintado por cima. Sem cor pra todos, sai um tom da mesma. */
export const full = (L, i) => { const p = L.palette?.length ? L.palette : L.colors; if (!p?.length) return i % L.n; const t = Math.floor(i / p.length); return t ? tint(p[i % p.length], t % 2 ? '#ffffff' : '#000000', 0.45) : p[i]; };
export const tint = (c, to, t) => (typeof c === 'string' ? blend(c, to, clamp(t, 0, 1)) : c);
export const ease = (t) => t * t * (3 - 2 * t);
export const lump = (x, y, s = 0) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [ease(x - i), ease(y - j)];
  const at = (a, b) => luck(a * 7 + b * 131 + 1000, s + b);
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
};
export const rough = (x, y, s) => lump(x, y, s) * 0.55 + lump(x * 2.1, y * 2.1, s + 3) * 0.28 + lump(x * 4.3, y * 4.3, s + 7) * 0.17;
/** Cor numa escada que passa por todas as cores, da primeira à última. */
export function scale(L, t) {
  const n = L.colors?.length || 1;
  if (n < 2) return 0;
  const q = clamp(t, 0, 0.9999) * (n - 1);
  const i = Math.floor(q);
  return blend(L.colors[i], L.colors[i + 1], Math.round((q - i) * 8) / 8);
}
/** Só o pedaço da reta que cabe na área. */
export function cutLine(P, a, b) {
  let [t0, t1] = [0, 1];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-dx, a[0] - P.x], [dx, P.x + P.w - a[0]], [-dy, a[1] - P.y], [dy, P.y + P.h - a[1]]]) {
    if (!p) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
  }
  return t0 < t1 ? [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]] : null;
}
/** A lista ocupando a folha toda, com ou sem nomes: estes gráficos põem o texto dentro. */
export function whole(L, top, sort) { const was = L.o.top; L.o.top = was || top; const S = list(L, top, sort); L.o.top = was; if (S) { if (L.bleed) S.P = { ...L.bleed }; else if (S.P.y < L.H * 0.09 && S.P.y + S.P.h > L.H * 0.91) S.P = { x: 0, y: 0, w: L.W, h: L.H }; } return S; }
/** Do maior no meio pros menores nas pontas. */
const fromMiddle = (n) => { const out = []; for (let i = 0; i < n; i++) out.push(Math.round((n - 1) / 2) + (i % 2 ? 1 : -1) * Math.ceil(i / 2)); const lo = Math.min(...out); return out.map((v) => v - lo); };

// ---- montanha gravada: cada item é um pico, na altura do valor -------------------------------------------------------------
export function engraved(L) {
  const S = whole(L, 14, L.o.sized ? 'down' : 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const seat = L.o.sized ? fromMiddle(n) : q.map((_, i) => i);
  const spots = q.map((d, i) => [0.06 + 0.86 * ((seat[i] + 0.5) / n), d]);
  const N = clamp(Math.round(L.o.rills), 30, 160);
  const M = 170;
  const high = P.h * 0.5 * L.o.tall;
  const reach = 0.3 + 0.24 / Math.sqrt(n);
  const peak = (x) => { let h = 0; for (const [a, d] of spots) h = Math.max(h, d - (Math.abs(x - a) / (reach * (x > a ? 1.25 : 0.9))) * (0.55 + 0.45 * d)); return Math.max(0, h); };
  const sway = 0.012 * wave(L);
  // o céu também é gravado: riscos finos e quase apagados
  for (let i = -40; i < 90; i++) { const c = cutLine(P, [P.x, P.y + i * P.h * 0.0135], [P.x + P.w, P.y + i * P.h * 0.0135 + P.w * 0.14]); if (c) L.push({ k: 'line', p: c, w: 0.7 * L.u * L.o.weight, c: tint(hex(L, L.n - 1), '#8a9a98', 0.7), solid: true, see: 0.26 }); }
  const sky = Array(M + 1).fill(1e9);
  for (let j = 0; j < N; j++) {
    const d = j / (N - 1);
    const base = P.y + P.h * (0.55 + 0.45 * d ** 1.1);
    const m = d < 0.22 ? ease(d / 0.22) : Math.max(0, 1 - (d - 0.22) / 0.62) ** 1.5;
    const pts = [];
    const tone = [];
    let was = null;
    for (let i = 0; i <= M; i++) {
      const x = i / M;
      const rib = Math.abs(rough(x * 9 + d * 1.6 + sway, d * 5, 3) - 0.5) * 2;
      const e = peak(x + 0.05 * (rough(x * 5, d * 6, 9) - 0.5));
      const h = high * (m * e * (1.02 - 0.5 * rib * (1 - 0.35 * e)) + 0.045 * rough(x * 12, d * 14, 5) * (0.35 + m));
      const y = Math.max(P.y, base - h);
      sky[i] = Math.min(sky[i], y);
      const fall = was == null ? 0 : was - h; // desce pra direita: lado da sombra
      was = h;
      pts.push([P.x + x * P.w, y]);
      tone.push(clamp(0.94 * (h / high) ** 0.8 + (fall > 0 ? 0.2 : -0.02) * Math.min(1, (h / high) * 2.4) + 0.16 * (rough(x * 22, d * 22, 2) - 0.5), 0, 1));
    }
    L.push({ k: 'poly', p: [...pts, [P.x + P.w, P.y + P.h], [P.x, P.y + P.h]], c: 'bg', solid: true });
    // um traço por trecho de mesma cor
    let a = 0;
    const step = (t) => Math.round(t * 14);
    for (let i = 1; i <= M; i++) if (i === M || step(tone[i]) !== step(tone[a])) {
      const t = step(tone[a]) / 14;
      const thick = 0.55 + 1.1 * lump(a * 0.31, j * 0.37, 6);
      L.push({ k: 'line', flat: true, p: pts.slice(a, i + 1), w: (P.h * 0.45 / N) * 0.8 * L.o.weight * thick, c: scale(L, t), solid: true, see: 0.62 + 0.38 * Math.min(1, t * 1.6), from: 'l', o: d * 0.6 });
      a = i;
    }
  }
  if (!L.o.axis) return;
  // etiquetas: uma no pico e outra no vale, ligadas
  const T = k.T * 0.62;
  const ink = 'fg';
  let last = null;
  spots.forEach(([x], i) => {
    if (i > 23) return;
    const y = sky[Math.round(x * M)];
    const X = P.x + x * P.w;
    const s = P.w * (0.018 + 0.02 * luck(i, 3));
    const low = [P.x + P.w * clamp(x + 0.12 * (luck(i, 6) - 0.5), 0.03, 0.94), P.y + P.h * (0.74 + 0.23 * luck(i, 8))];
    const box = (a, b, z) => L.push({ k: 'line', p: [[a - z, b - z], [a + z, b - z], [a + z, b + z], [a - z, b + z], [a - z, b - z]], w: 0.8 * L.u, c: ink, solid: true, see: 0.7, o: 0.6 });
    box(X, y + s * 0.3, s);
    L.push({ k: 'dot', x: X, y, r: 1.6 * L.u, c: ink, solid: true, o: 0.6, tip: S.tip(i) });
    k.text(X + s * 1.25, y + T * 0.2, k.fit(names[i], P.w * 0.11, T, 500), { s: T, w: 500, c: ink });
    k.text(X + s * 1.25, y + T * 1.3, L.fmt(v[i]), { s: T, w: 500, c: ink });
    box(low[0], low[1], s * 0.55);
    L.push({ k: 'dot', x: low[0], y: low[1], r: 1.4 * L.u, c: ink, solid: true, o: 0.7 });
    if (last) L.push({ k: 'line', p: [last, low], w: 0.7 * L.u, c: ink, solid: true, see: 0.5, from: 'l', o: 0.7 });
    last = i % 4 === 3 ? null : low;
  });
}

// ---- cidade isométrica: um bairro por item; altura, tamanho e quantidade de blocos são o valor ------------------------------------
export function isocity(L) {
  const S = whole(L, 26, 'down');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const U = (Math.min(P.w, P.h * 1.1) / 13) * L.o.bend;
  const [cx, cy] = [P.x + P.w * 0.46, P.y + P.h * 0.5];
  const at = (x, y, z = 0) => [cx + (x - y) * U * 0.87, cy + (x + y) * U * 0.44 - z * U];
  const night = '#0b0a12';
  const inks = [...(L.colors || [])];
  const pick = (a) => (inks.length ? inks[Math.floor(a * 0.9999 * inks.length)] : 0);
  const boxes = [];
  const spots = q.map((d, i) => {
    if (!i) return [-0.6, -0.9];
    const a = i * 2.399 + 0.6;
    const r = 2 + 1.25 * Math.sqrt(i) * (1 + 0.25 * luck(i, 2));
    return [Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05];
  });
  // rastros de luz nas duas direções da malha
  spots.forEach(([x, y], i) => {
    const many = Math.round((9 + 40 * q[i]) * L.o.sheer);
    for (let j = 0; j < many; j++) {
      const lie = luck(i, 4) < 0.5 ? 0 : 1;
      const way = luck(i, 5) < 0.5 ? -1 : 1;
      const side = (j / many - 0.5) * (0.6 + 2.2 * q[i]) + 0.05 * luck(j, i);
      const far = (3 + 10 * luck(j, i + 3)) * way;
      const [a, b] = lie ? [at(x + side, y), at(x + side, y + far)] : [at(x, y + side), at(x + far, y + side)];
      const c = cutLine(P, a, b);
      if (!c) continue;
      const w = L.u * (0.6 + 5 * luck(j, i + 9) ** 3) * L.o.weight;
      const ink = luck(j, i + 1) < 0.42 ? '#ffffff' : pick(luck(j, i + 2));
      L.push({ k: 'line', flat: true, p: c, w, c: ink, c2: ink, solid: true, see: 0.35 + 0.5 * luck(j, 7), see1: 0, from: 'l', o: 0.5 * luck(i, j) });
    }
  });
  spots.forEach(([x, y], i) => {
    const s = i ? 0.34 + 1.25 * q[i] * (i < 9 ? 1 : 0.7) : 2.3;
    const h = (0.25 + 1.5 * q[i]) * L.o.tall * (1 + 0.04 * wave(L, luck(i, 3)));
    boxes.push({ x: x - s / 2, y: y - s / 2, z: 0, a: s, b: s * (0.7 + 0.5 * luck(i, 6)), h, c: i % 3 ? tint(pick(luck(i, 8)), night, 0.35) : night, i });
    // o que cresce em volta
    const M = Math.round(L.o.rills * (0.55 + 1.6 * q[i]));
    for (let j = 0; j < M; j++) {
      const a = luck(j, i + 11) * TAU;
      const r = s * 0.4 + (1 + 2.6 * q[i]) * luck(j, i + 13) ** 1.3;
      const z = (0.045 + 0.3 * luck(j, i + 17) ** 4) * (1 - 0.35 * (r / 3));
      const cross = luck(j, i + 23) < 0.4 ? [Math.sign(Math.cos(a)) * r * 1.25, Math.sin(a) * (0.12 + r * 0.16)] : luck(j, i + 23) < 0.7 ? [Math.cos(a) * (0.12 + r * 0.16), Math.sign(Math.sin(a)) * r * 1.25] : [Math.cos(a) * r, Math.sin(a) * r];
      const g = luck(j, i + 19);
      boxes.push({ x: x + cross[0], y: y + cross[1], z: luck(j, 29) * 0.5 * h * Math.max(0, 1 - r / (s + 0.6)), a: z, b: z * (0.5 + luck(j, 31)), h: z * (0.4 + 2.2 * luck(j, 37)), c: g < 0.2 ? night : g < 0.34 ? '#ffffff' : pick(luck(j, i + 41)), i });
    }
  });
  boxes.sort((a, b) => a.x + a.y + (a.a + a.b) / 2 + a.z * 0.3 - (b.x + b.y + (b.a + b.b) / 2 + b.z * 0.3));
  for (const b of boxes) {
    const g = (dx, dy, dz) => at(b.x + dx * b.a, b.y + dy * b.b, b.z + dz * b.h);
    const c = g(0.5, 0.5, 0.5);
    if (c[0] < P.x + 2 || c[0] > P.x + P.w - 2 || c[1] < P.y + 2 || c[1] > P.y + P.h - 2) continue;
    const more = { solid: true, o: wait(b.i, n) * 0.7, tip: S.tip(b.i) };
    quad(L, [g(0, 1, 0), g(1, 1, 0), g(1, 1, 1), g(0, 1, 1)], tint(b.c, '#000000', b.a > 0.9 ? 0.22 : 0.05), more);
    quad(L, [g(1, 0, 0), g(1, 1, 0), g(1, 1, 1), g(1, 0, 1)], tint(b.c, b.a > 0.9 ? '#000000' : '#201048', b.a > 0.9 ? 0.5 : 0.36), more);
    quad(L, [g(0, 0, 1), g(1, 0, 1), g(1, 1, 1), g(0, 1, 1)], tint(b.c, '#ffffff', b.c === night ? 0.14 : 0.12), more);
    // o prédio grande acende em janelas
    if (b.a > 0.9) for (let w = 0; w < 26; w++) { const [u, z] = [0.06 + 0.84 * luck(w, b.i + 3), 0.05 + 0.8 * luck(w, b.i + 5)]; const side = w % 2; const t = 0.05 + 0.08 * luck(w, 9); quad(L, side ? [g(u, 1, z), g(u + t, 1, z), g(u + t, 1, z + 0.07), g(u, 1, z + 0.07)] : [g(1, u, z), g(1, u + t, z), g(1, u + t, z + 0.07), g(1, u, z + 0.07)], pick(luck(w, b.i)), { ...more, see: 0.5 + 0.5 * luck(w, 2) }); }
  }
  // o maior solta um facho até o topo
  if (L.o.glow > 0) {
    const b = boxes.find((x) => x.i === 0 && x.a > 0.4 && x.z === 0);
    const top = at(b.x + b.a * 0.4, b.y + b.b * 0.4, b.h);
    const wide = U * 0.95;
    for (let j = 0; j < 54; j++) { const x = top[0] + (luck(j, 51) - 0.5) * wide * 1.9; const ink = luck(j, 53) < 0.4 ? '#ffffff' : pick(luck(j, 55)); L.push({ k: 'line', flat: true, p: [[x, top[1] + U * 0.2 * (1 - Math.abs(x - top[0]) / wide)], [x, P.y]], w: L.u * (0.8 + 5 * luck(j, 57) ** 2), c: ink, c2: ink, solid: true, see: clamp((0.2 + 0.5 * luck(j, 59)) * L.o.glow, 0, 1), see1: 0.55, from: 'l', o: 0.6 }); }
  }
  if (L.o.axis) spots.forEach(([x, y], i) => { if (i > 11) return; const p = at(x, y, (0.3 + 2 * q[i]) * L.o.tall + 0.5); if (p[0] < P.x + U || p[0] > P.x + P.w - U * 1.6 || p[1] < P.y + U * 0.4) return; const T = k.T * 0.72; k.text(p[0] + 4 * L.u, p[1] - T * 0.3, k.fit(names[i], P.w * 0.16, T, 600), { s: T, w: 600, c: 'fg' }); k.text(p[0] + 4 * L.u, p[1] + T * 0.8, L.fmt(v[i]), { s: T, w: 500, c: 'fg' }); });
}

// ---- colagem impressa: esfera listrada, letra recortada, coluna de cor e a fila de medidas -----------------------------------------
export function overprint(L) {
  const S = whole(L, 24, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const X = (a) => P.x + a * P.w;
  const Y = (a) => P.y + a * P.h;
  const s = Math.min(P.w, P.h);
  const [blue, green, pink, warm] = [hex(L, 0), hex(L, 1), hex(L, 2), hex(L, 3)];
  const u = L.u;
  // coluna: em cima o perfil dos valores, embaixo a trama de fios
  const [c0, c1, y0, y1] = [0.74, 0.955, 0.065, 0.615];
  const crown = 0.1;
  L.push({ k: 'rect', x: X(c0), y: Y(y0), w: X(c1) - X(c0), h: Y(y0 + crown + 0.01) - Y(y0), c: tint(green, '#000000', 0.45), solid: true });
  const area = (lift, c) => L.push({ k: 'poly', p: [[X(c0), Y(y0 + crown + 0.012)], ...Array.from({ length: 61 }, (_, i) => { const t = i / 60; const d = q[Math.min(n - 1, Math.floor(t * n))]; return [X(mix(c0, c1, t)), Y(y0 + crown - (0.02 + 0.05 * d + lift + 0.022 * rough(t * 14, 2, 4)))]; }), [X(c1), Y(y0 + crown + 0.012)]], c, solid: true });
  area(0.012, '#ffffff');
  area(-0.004, warm);
  const F = 46;
  for (let i = 0; i < F; i++) { const w = (X(c1) - X(c0)) / F; const d = q[Math.floor((i / F) * n)]; const a = luck(i, 3); L.push({ k: 'rect', x: X(c0) + i * w, y: Y(y0 + crown), w: w * (0.55 + 0.5 * d), h: Y(y1) - Y(y0 + crown), c: a < 0.62 ? blue : a < 0.84 ? green : tint(blue, '#000000', 0.45), solid: true, from: 't', o: i / F, tip: S.tip(Math.floor((i / F) * n)) }); }
  // esfera: cada fileira é um item, e a mancha cresce com o valor
  const [ex, ey, R] = [X(0.275), Y(0.49), s * 0.245];
  const rows = clamp(Math.round(L.o.rills), 16, 70);
  const lh = (R * 2) / rows;
  const cell = lh * 1.15;
  for (let r = 0; r < rows; r++) {
    const y = ey - R + (r + 0.5) * lh;
    const half = Math.sqrt(Math.max(0, R * R - (y - ey) ** 2));
    const d = q[Math.floor((r / rows) * n)];
    const kind = (x) => (rough((x - ex) / R * 2.3 + 5, ((y - ey) / R) * 2.3 + 0.12 * wave(L), 8) > 0.66 - 0.16 * d ? 2 : (x - ex) / R > -0.22 + 0.2 * luck(r, 2) ? 1 : 0);
    let a = ex - half;
    let was = kind(a);
    for (let x = a + cell; x <= ex + half + cell; x += cell) {
      const now = x > ex + half ? -1 : kind(x);
      if (now === was) continue;
      const b = Math.min(x, ex + half);
      if (b - a > 0.6 * u) L.push({ k: 'line', p: [[a, y], [b, y]], w: was === 2 ? lh * 1.06 : lh * 0.42 * L.o.weight, c: was === 2 ? blue : was ? pink : green, solid: true, from: 'l', o: r / rows, tip: S.tip(Math.floor((r / rows) * n)) });
      [a, was] = [x, now];
    }
  }
  // bolinhas soltas: tantas quanto o valor
  const balls = [];
  q.forEach((d, i) => { const m = Math.round((1 + 5 * d) * L.o.bend * Math.min(1, 9 / n)); let [bx, by] = i % 3 === 2 ? [0.62 + 0.34 * luck(i, 21), 0.42 + 0.2 * luck(i, 22)] : [0.06 + 0.42 * luck(i, 21), 0.66 + 0.2 * luck(i, 22)]; for (let j = 0; j < m; j++) { balls.push([bx, by, i]); const a = Math.floor(luck(i, j + 31) * 8) * (TAU / 8); bx = clamp(bx + Math.cos(a) * 0.034, 0.05, 0.95); by = clamp(by + Math.sin(a) * 0.034, 0.4, 0.9); } });
  for (const [bx, by, i] of balls) L.push({ k: 'dot', x: X(bx), y: Y(by), r: s * 0.0265, c: green, solid: true, from: 'c', o: wait(i, n), tip: S.tip(i) });
  // letra recortada: contorno de escama em volta do vazio
  const word = fiveCells([...names[0]].find((c) => fiveCells(c).w) || '');
  if (word.w) {
    const z = (P.h * 0.36) / 5;
    const [lx, ly] = [X(0.45) - (word.w * z) / 2 - z * 0.3, Y(0.235)];
    const t = z / 3;
    const dots = [];
    for (const [i, j] of word.cells) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) dots.push([lx + i * z + (a + 0.5) * t + (5 - j - b / 3) * z * 0.12, ly + j * z + (b + 0.5) * t]);
    for (const p of dots) L.push({ k: 'dot', x: p[0], y: p[1], r: t * 0.74 + 0.9 * u, c: pink, solid: true, o: 0.5 });
    for (const p of dots) L.push({ k: 'dot', x: p[0], y: p[1], r: t * 0.74 - 0.5 * u, c: 'bg', solid: true, o: 0.5 });
  }
  // fios ondulados
  const curl = (x0, x1, y, amp, len) => L.push({ k: 'line', p: Array.from({ length: 121 }, (_, i) => [X(mix(x0, x1, i / 120)), Y(y) + Math.sin((i / 120) * TAU * len) * amp * s]), w: 0.9 * u * L.o.weight, c: pink, solid: true, from: 'l', o: 0.4 });
  for (let r = 0; r < 4; r++) { const y = 0.475 + r * 0.1; curl(0.49 + r * 0.012, 0.75 + r * 0.03, y, 0.008, 6); if (r < 3) for (let i = 0; i < 6; i++) { const [a, b, z] = [X(0.52 + i * 0.045 + r * 0.02), Y(y + 0.045), s * 0.013]; const turn = (i + r) % 2 ? Math.PI : 0; const p = Array.from({ length: 25 }, (_, e) => { const w = (e / 24) * TAU; const m = z * (1 + 0.22 * Math.cos(3 * w + turn)); return [a + Math.cos(w - TAU / 4) * m, b + Math.sin(w - TAU / 4) * m]; }); L.push({ k: 'line', p, w: 0.9 * u * L.o.weight, c: pink, solid: true, o: 0.5 }); } }
  // escada de tracinhos descendo da coluna
  for (let i = 0; i < 40; i++) { const t = i / 39; const w = s * (0.008 + 0.014 * luck(i, 71)); L.push({ k: 'rect', x: X(0.75 - 0.2 * t * luck(i, 73) - 0.05 * Math.floor(t * 5) / 5), y: Y(0.16 + 0.42 * t), w, h: s * 0.0042, c: pink, solid: true, o: t }); }
  // a fila de medidas: o furo de cada quadrado é o valor
  const many = Math.min(n, clamp(Math.round(L.o.levels), 2, 12));
  const step = 0.6 / many;
  const side = Math.min(s * 0.056, step * P.w * 0.62);
  for (let i = 0; i < many; i++) { const [x, y] = [X(0.29 + i * step), Y(0.565)]; L.push({ k: 'rect', x, y, w: side, h: side, c: pink, solid: true, from: 'c', o: wait(i, many), tip: S.tip(i) }); L.push({ k: 'dot', x: x + side / 2, y: y + side / 2, r: side * 0.47 * Math.sqrt(q[i]), c: i % 3 === 2 ? blue : 'bg', solid: true, from: 'c', o: wait(i, many), tip: S.tip(i) }); if (L.o.axis) k.text(x, y + side + k.T * 0.75, L.fmt(v[i]), { s: k.T * 0.6, w: 600, c: pink }); }
  for (let i = 0; i < 6; i++) { const d = q[i % n]; L.push({ k: 'rect', x: X(0.44 + 0.03 * luck(i, 81)), y: Y(0.655 + i * 0.0115), w: s * (0.03 + 0.13 * d), h: s * 0.0055, c: pink, solid: true, from: 'l', o: 0.6, tip: S.tip(i % n) }); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < Math.round(4 + 9 * q[r % n]); i++) L.push({ k: 'dot', x: X(0.61) + i * s * 0.0165, y: Y(0.738 + r * 0.017), r: s * 0.0062, c: pink, solid: true, o: 0.6 });
  L.push({ k: 'rect', x: X(0.61) + s * 0.0165 * 11, y: Y(0.728), w: s * 0.095, h: s * 0.036, c: pink, solid: true, o: 0.6 });
  if (L.o.axis) [[0.13, 0.17], [0.32, 0.205], [0.085, 0.255], [0.85, 0.64], [0.85, 0.775], [0.77, 0.94], [0.1, 0.94]].forEach(([a, b], i) => i < n && k.text(X(a), Y(b), k.fit(names[i], P.w * 0.15, k.T * 0.78, 600), { s: k.T * 0.78, w: 600, c: pink }));
}

// ---- arcos de escama: cada item é um arco, na altura do valor ------------------------------------------------------------------
export function scalearch(L) {
  const S = whole(L, 8, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [navy, coral, teal, cream, rose] = [0, 1, 2, 3, 4].map((i) => full(L, i));
  const C = Math.min(n, clamp(Math.round(L.o.levels), 1, 8));
  const R = Math.ceil(n / C);
  const T = clamp(Math.round(L.o.rills), 4, 20);
  const foot = P.h * 0.14;
  const [w, h] = [P.w / C, (P.h - foot) / R];
  const solid = { solid: true };
  L.push({ k: 'rect', x: P.x, y: P.y, w: P.w, h: P.h, c: navy, ...solid });
  // meia-lua empilhada: a borda sai em degraus redondos
  const cap = (x, y, r, z, c, more) => L.push({ k: 'poly', p: Array.from({ length: 17 }, (_, i) => { const a = Math.PI + (i / 16) * Math.PI; return [clamp(x + Math.cos(a) * r, P.x, P.x + P.w), Math.max(P.y, y + Math.sin(a) * z)]; }), c, ...solid, ...more });
  // fundo: pilhas de escama
  const side = w / 3;
  const drop = h / T;
  for (let i = 0; i <= Math.round(P.w / side); i++) for (let r = 0; r < R; r++) for (let j = 0; j < T; j++) cap(P.x + i * side, P.y + (r + (j + 1) / T) * h, side * (0.2 + 0.34 * (j / T)), drop * 0.86, coral, { o: 0.2 * luck(i, j) });
  // perfil: arco cheio em T fileiras com a beirada solta
  const stack = (x, y, a, b, c, more, loose = 0.1) => { for (let j = 0; j < T; j++) { const [t0, t1] = [j / T, (j + 1) / T]; const wide = (t) => a * Math.sqrt(Math.max(0, 1 - t ** 2.4)); const [g0, g1] = [wide(t0) * (1 + loose), wide(t1)]; const [ya, yb] = [y - t0 * b, y - t1 * b]; const bow = (s) => Array.from({ length: 6 }, (_, i) => { const e = i / 5; const p = s < 0 ? e : 1 - e; return [x + s * mix(g0, g1, 1 - Math.sqrt(1 - p * p)), mix(ya, yb, p)]; }); L.push({ k: 'poly', p: [...bow(-1), ...bow(1)].map(([X, Y]) => [clamp(X, P.x, P.x + P.w), clamp(Y, P.y, P.y + P.h)]), c, ...solid, ...more }); } };
  const smooth = (x, y, a, b, c, more) => L.push({ k: 'poly', p: Array.from({ length: 41 }, (_, i) => { const e = Math.PI + (i / 40) * Math.PI; return [clamp(x + Math.cos(e) * a, P.x, P.x + P.w), clamp(y + Math.sin(e) * b, P.y, P.y + P.h)]; }), c, ...solid, ...more });
  for (let i = 0; i < n; i++) {
    const [r, c] = [Math.floor(i / C), i % C];
    const x = P.x + (c + 0.5) * w;
    const y = P.y + (r + 1) * h;
    const tall = h * (0.22 + 0.76 * q[i]) * (1 + 0.02 * wave(L, luck(i, 2)));
    const more = { from: 'b', o: wait(i, n), tip: S.tip(i) };
    stack(x, y, w * 0.47, tall, coral, more, 0.09);
    smooth(x, y, w * 0.39, tall * 0.88, teal, more);
    for (const s of [-1, 1]) stack(x + s * w * 0.165, y - tall * 0.05, w * 0.125, tall * 0.68, cream, more, 0.22);
    // laços: dois triângulos ponta com ponta
    const knots = tall > h * 0.45 ? [0.22, 0.52] : [0.3];
    for (const t of knots) { const [a, b] = [x + w * 0.02 * (t > 0.4 ? -1 : 1), y - tall * t]; const [m, z] = [w * 0.17 * L.o.bend, h * 0.045 * L.o.bend]; quad(L, [[a, b], [a - m, b + z * 1.5], [a - m * 0.8, b - z * 0.6]], rose, { ...solid, ...more }); quad(L, [[a, b], [a + m, b - z * 1.5], [a + m * 0.8, b + z * 0.6]], rose, { ...solid, ...more }); }
  }
  // rodapé
  L.push({ k: 'rect', x: P.x, y: P.y + P.h - foot, w: P.w, h: foot, c: rose, ...solid });
  for (let i = 0; i < C; i++) { const x = P.x + (i + 0.5) * w; L.push({ k: 'poly', p: Array.from({ length: 33 }, (_, j) => { const e = (j / 32) * Math.PI; return [x + Math.cos(e) * w * 0.42, P.y + P.h - foot * 0.86 + Math.sin(e) * foot * 0.62]; }), c: cream, ...solid }); L.push({ k: 'poly', p: Array.from({ length: 33 }, (_, j) => { const e = (j / 32) * Math.PI; return [x + Math.cos(e) * w * 0.36, P.y + P.h - foot * 0.86 + Math.sin(e) * foot * 0.36]; }), c: rose, ...solid }); }
  // a malha por cima
  if (L.o.weight > 0) { const line = (p) => L.push({ k: 'line', p, w: 0.9 * L.u * L.o.weight, c: tint(navy, '#000000', 0.35), ...solid, see: 0.75 }); for (let i = 1; i < C * 4; i++) line([[P.x + (i * w) / 4, P.y], [P.x + (i * w) / 4, P.y + P.h]]); for (let j = 1; j < R * 6; j++) line([[P.x, P.y + (j * (P.h - foot)) / (R * 6)], [P.x + P.w, P.y + (j * (P.h - foot)) / (R * 6)]]); }
  if (L.o.axis) for (let i = 0; i < n; i++) { const T2 = Math.min(k.T * 0.85, w * 0.12); const [r, c] = [Math.floor(i / C), i % C]; const [x, y] = [P.x + c * w + w * 0.06, P.y + r * h + T2 * 1.5]; k.text(x, y, k.fit(names[i], w * 0.86, T2, 600), { s: T2, w: 600, c: cream }); k.text(x, y + T2 * 1.15, L.fmt(v[i]), { s: T2, w: 600, c: cream }); }
}

// ---- totem: os maiores itens empilhados em retícula, com os nomes em pontos dos lados ------------------------------------------------
export function totem(L) {
  const S = whole(L, clamp(Math.round(L.o.levels), 2, 9), 'down');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [ink, spot] = [hex(L, 0), hex(L, 1)];
  const s = Math.min(P.w, P.h * 0.72);
  // fundo de pontos
  const D = s / 26;
  for (let j = 0; j * D * 0.5 < P.h; j++) for (let i = 0; i * D < P.w; i++) { const [x, y] = [P.x + (i + (j % 2 ? 0.75 : 0.25)) * D, P.y + (j + 0.5) * D * 0.5]; if (x < P.x + P.w && y < P.y + P.h) L.push({ k: 'dot', x, y, r: D * 0.085, c: spot, solid: true, see: 0.85 }); }
  // nomes em letra de pontos, dos dois lados
  const words = names.map((w) => w.split(/\s+/).find((x) => fiveCells(x).w > 2) || '').filter(Boolean);
  if (words.length && L.o.axis !== false) {
    const rows = clamp(Math.round(P.h / (s * 0.115)), 4, 16);
    const rh = P.h / rows;
    for (let r = 0; r < rows; r++) for (const side of [0, 1]) {
      const { cells } = fiveCells(words[r % words.length].slice(0, 5));
      const z = Math.min((rh * 0.78) / 5, (P.w * 0.32) / 17);
      const x0 = side ? P.x + P.w * 0.655 : P.x + P.w * 0.045;
      const y0 = P.y + r * rh + rh * 0.12;
      const has = new Set(cells.map((c) => c.join()));
      for (const [i, j] of cells) { const [x, y] = [x0 + i * z, y0 + j * z]; L.push({ k: 'dot', x: x + z / 2, y: y + z / 2, r: z * 0.3, c: spot, solid: true, o: r / rows });
        const e = 0.7 * L.u; const b = z * 0.02;
        for (const [dx, dy, p] of [[0, -1, [[x - b, y], [x + z + b, y]]], [0, 1, [[x - b, y + z], [x + z + b, y + z]]], [-1, 0, [[x, y - b], [x, y + z + b]]], [1, 0, [[x + z, y - b], [x + z, y + z + b]]]]) if (!has.has(`${i + dx},${j + dy}`)) L.push({ k: 'line', p, w: e * 1.5, c: ink, solid: true, o: r / rows }); }
    }
  }
  // manchas soltas
  const bits = Math.round(12 * L.o.bend);
  for (let i = 0; i < bits; i++) { const [x, y] = [P.x + P.w * (0.08 + 0.84 * luck(i, 3)), P.y + P.h * (0.06 + 0.88 * luck(i, 4))]; const z = s * (0.012 + 0.03 * luck(i, 5)); if (i % 3 === 1) { const m = 5; for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) if (a * a + b * b < m * m + 2) L.push({ k: 'dot', x: x + a * z * 0.36, y: y + (b + (a % 2 ? 0.5 : 0)) * z * 0.36, r: z * 0.21, c: spot, solid: true }); } else L.push({ k: 'rect', x: x - z, y: y - z, w: z * 2, h: z * 2, c: spot, solid: true }); }
  // o totem: esfera, haste, estrela, haste, explosão... o tamanho é o valor
  const all = q.reduce((a, b) => a + 0.35 + b, 0);
  const cx = P.x + P.w * 0.5;
  const shapes = [];
  let y = P.y + P.h * 0.05;
  const H = P.h * 0.9;
  const most = P.w * 0.3 * L.o.tall;
  q.forEach((d, i) => { const h = ((0.35 + d) / all) * H; shapes.push({ i, x: cx, y: y + h / 2, r: Math.min(h * 0.62, most) * (0.55 + 0.5 * Math.sqrt(d)), kind: i % 3, h }); y += h; });
  const field = (x, z) => {
    let best = 0; let who = 0;
    for (const g of shapes) {
      const [dx, dy] = [x - g.x, z - g.y];
      const a = Math.atan2(dy, dx);
      const r = Math.hypot(dx, dy) / g.r;
      const spin = 0.12 * wave(L, g.i * 0.3);
      const edge = g.kind === 0 ? 0.82 : g.kind === 1 ? 0.42 + 0.72 * Math.abs(((((a + spin) / TAU) * 5 + 10.25) % 1) * 2 - 1) ** 1.7 : 0.55 + 0.42 * luck(Math.floor(((a + spin + Math.PI) / TAU) * 34), g.i + 5);
      const f = clamp((edge - r) * 2.6 + (g.kind === 0 ? 0.25 * (dy / g.r) + 0.2 : 0.35), 0, 1) * (r < edge ? 1 : 0);
      if (f > best) (best = f), (who = g.i);
    }
    const stem = Math.abs(x - cx) / (s * 0.034);
    if (stem < 1 && z > shapes[0].y && z < shapes.at(-1).y) { const f = 0.75 - 0.4 * stem; if (f > best) best = f; }
    return [best, who];
  };
  const step = s / clamp(Math.round(L.o.rills), 40, 160);
  const slope = 0.42;
  const top = shapes[0].y - shapes[0].r - s * 0.02;
  for (let r = 0; top + r * step < P.y + P.h + P.w * slope; r++) {
    let a = null; let w = 0; let who = 0;
    const flush = (b) => { if (a) L.push({ k: 'line', flat: true, p: [a, b], w: step * clamp(w, 0.18, 1.04) * L.o.weight, c: ink, solid: true, see: 0.94, from: 'l', o: 0.3 + 0.6 * (r * step / P.h), tip: S.tip(who) }); a = null; };
    for (let x = cx - most * 1.3; x <= cx + most * 1.3; x += step * 1.1) {
      const z = top + r * step - (x - cx) * slope;
      const [f, i] = z < P.y || z > P.y + P.h ? [0, 0] : field(x, z);
      const level = f > 0.04 ? Math.ceil(f * 5) / 5 : 0;
      if (a && (Math.abs(level - w) > 0.05 || !level)) flush([x, z]);
      if (!a && level) ((a = [x, z]), (w = level), (who = i));
    }
    flush([cx + most * 1.3, top + r * step - most * 1.3 * slope]);
  }
  if (L.o.axis) shapes.forEach((g) => { const T = k.T * 0.8; k.text(cx + s * 0.02, g.y + g.h * 0.5, L.fmt(v[g.i]), { s: T, w: 700, c: spot }); });
}

// ---- painel de instrumento: uma fileira de cápsulas por item, acesa até o valor ------------------------------------------------------
export function hudbars(L) {
  const S = whole(L, clamp(Math.round(L.o.levels), 1, 10), 'none');
  if (!S) return;
  const { P, k, q, n, names, v, hi } = S;
  const u = L.u;
  const red = hex(L, L.n - 1);
  const ramp = { ...L, colors: L.colors?.slice(0, -1), n: Math.max(1, L.n - 1) };
  const m = Math.min(P.w, P.h) * 0.045;
  const X0 = P.x + m;
  const W = P.w - m * 2;
  const head = L.o.axis ? P.h * 0.15 : 0;
  // texto de monitor: miolo claro com um halo em volta
  const say = (x, y, t, s, more = {}) => k.text(x, y, t, { s, w: 800, c: red, ...more });
  if (head) {
    const f = S.f.series[0];
    const big = Math.min(head * 0.62, P.w * 0.075);
    const s1 = Math.max(big * 0.4, Math.min(big, (big * W * 0.6) / Math.max(1, L.measure(f.name, big, 800))));
    say(X0, P.y + m + big * 0.86, k.fit(f.name, W * 0.6, s1, 800), s1);
    const sum = v.reduce((a, b) => a + b, 0);
    const top = v.indexOf(Math.max(...v));
    say(P.x + P.w - m, P.y + m + big * 0.36, k.fit(names[top] + ' ' + L.fmt(v[top]), W * 0.36, big * 0.4, 800), big * 0.4, { al: 'r' });
    say(P.x + P.w - m, P.y + m + big * 0.86, 'Σ ' + L.fmt(sum), big * 0.4, { al: 'r' });
    L.push({ k: 'rect', x: P.x, y: P.y + head + m * 0.55, w: P.w, h: 2.4 * u, c: red, solid: true });
  }
  const y0 = P.y + head + (head ? m : m * 0.8);
  const rh = (P.y + P.h - m * 0.6 - y0) / n;
  const label = L.o.axis ? Math.min(W * 0.2, rh * 1.5) : 0;
  const x1 = X0 + label;
  const w = P.x + P.w - m - x1;
  const N = clamp(Math.round(L.o.rills), 6, 80);
  const step = w / N;
  const cap = step * 0.74 * L.o.weight;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * rh;
    const more = { o: wait(i, n), tip: S.tip(i) };
    const t = Math.min(rh * 0.13, P.w * 0.024);
    const top = L.o.axis ? rh * 0.24 : rh * 0.1;
    const h = rh - top - rh * 0.1;
    if (L.o.axis) {
      const mid = y + top + h / 2;
      const num = String(i).padStart(2, '0');
      const s = Math.min(h * 0.52, label * 0.6);
      say(X0, mid - s * 0.52, k.fit(names[i], label * 0.92, t, 800), t);
      say(X0, mid + s * 0.36, num, s);
      say(X0, mid + s * 0.36 + t * 1.25, k.fit(L.fmt(v[i]), label * 0.92, t, 800), t);
      // marcas de escala: começo, três quartos e nove décimos do maior
      for (const [a, b] of [[0.72, 0.86], [0.89, 1]]) { const [p, z] = [x1 + a * w, x1 + b * w]; const yy = y + top * 0.78; for (const [e, d] of [[p, 1], [z, -1]]) L.push({ k: 'line', flat: true, p: [[e + d * t * 0.35, yy - t * 0.8], [e, yy - t * 0.8], [e, yy + t * 0.12], [e + d * t * 0.35, yy + t * 0.12]], w: 1.6 * u, c: red, solid: true }); say((p + z) / 2, yy, k.fit(L.fmt(hi * a), (z - p) * 0.8, t * 0.86, 800), t * 0.86, { al: 'c' }); }
      L.push({ k: 'line', flat: true, p: [[x1 + cap / 2, y + top * 0.4], [x1 + cap / 2, y + top * 0.9]], w: 1.8 * u, c: red, solid: true });
      if (!i) say(x1, y + top * 0.3, '0', t * 0.86);
    }
    const lit = q[i] * N * (1 + 0.03 * wave(L, i * 0.21));
    for (let j = 0; j < N; j++) {
      const on = clamp(lit - j, 0, 1);
      const x = x1 + j * step;
      const c = scale(ramp, j / (N - 1));
      const ph = clamp(h, cap * 1.02, 1e9);
      if (on < 0.05) { if (L.o.sheer > 0) L.push({ k: 'line', p: [[x + cap / 2, y + top + cap / 2], [x + cap / 2, y + top + ph - cap / 2]], w: cap, c, solid: true, see: 0.1 * L.o.sheer }); continue; }
      const bar = (z, see, ink) => L.push({ k: 'line', p: [[x + cap / 2, y + top + cap / 2], [x + cap / 2, y + top + ph - cap / 2]], w: cap * z, c: ink, solid: true, see: see * (0.35 + 0.65 * on), from: 't', ...more });
      if (L.o.glow > 0) bar(1.7, 0.16 * L.o.glow, c);
      bar(1, 1, tint(c, '#000000', 0.12));
      bar(0.52, 1, tint(c, '#ffffff', 0.2));
    }
  }
}

// ---- retalhos: papel picado seguindo um traço por item, colunas caneladas na altura do valor ----------------------------------------
export function scraps(L) {
  const S = whole(L, 40, 'none');
  if (!S) return;
  const { P, k, q, n, names, v } = S;
  const [orange, lilac, forest, lemon, ink, navy] = [0, 1, 2, 3, 4, 5].map((i) => full(L, i));
  const X = (a) => P.x + a * P.w;
  const Y = (a) => P.y + a * P.h;
  const s = Math.min(P.w, P.h);
  const solid = { solid: true };
  const at = (t) => q[clamp(Math.floor(t * n), 0, n - 1)];
  const which = (t) => clamp(Math.floor(t * n), 0, n - 1);
  const poly = (p, c, more) => L.push({ k: 'poly', p: p.map(([a, b]) => [X(clamp(a, 0, 1)), Y(clamp(b, 0, 1))]), c, ...solid, ...more });
  // papel picado: quadrados tortos ao longo de um caminho
  const bit = (x, y, w, h, turn, c, more) => { const [a, b] = [Math.cos(turn), Math.sin(turn)]; const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [clamp(x + (i * w * a - j * h * b) / 2, P.x, P.x + P.w), clamp(y + (i * w * b + j * h * a) / 2, P.y, P.y + P.h)]); quad(L, p, c, { ...solid, ...more }); };
  const trail = (path, many, size, c, long = 1, loose = 0.5, seed = 0) => { for (let j = 0; j < many; j++) { const t = (j + 0.5) / many; const [a, b] = path(t); const [a2, b2] = path(Math.min(1, t + 0.01)); const go = Math.atan2(Y(b2) - Y(b), X(a2) - X(a)); const i = which(t); const z = size * (0.7 + 0.6 * at(t)) * (0.85 + 0.3 * luck(j, seed)); bit(X(a) + (luck(j, seed + 1) - 0.5) * z * loose, Y(b) + (luck(j, seed + 2) - 0.5) * z * loose, z * long, z, go + (luck(j, seed + 3) - 0.5) * loose * 1.2 + 0.05 * wave(L, luck(j, 4)), c, { o: 0.3 + 0.6 * t, tip: S.tip(i) }); } };
  const M = Math.max(4, Math.round(L.o.rills));
  const G = s * 0.026 * L.o.weight;
  L.push({ k: 'rect', x: P.x, y: P.y, w: P.w, h: P.h, c: orange, ...solid });
  // recortes pretos do fundo
  poly([[0.3, 0.34], [1, 0.12], [1, 0.34], [0.62, 0.42], [0.4, 0.62]], ink);
  poly([[0, 0.7], [0.62, 0.72], [0.36, 0.92], [0, 1]], ink);
  poly([[0.66, 0.29], [0.86, 0.1], [0.78, 0.31]], orange);
  // colunas caneladas: a altura de cada cano é o valor
  const flute = (x0, x1, base, top, count, lift) => { for (let j = 0; j < count; j++) { const t = (j + 0.5) / count; const x = X(mix(x0, x1, j / count)); const w = (X(x1) - X(x0)) / count; const h = lift * (0.3 + 0.7 * at(t)); const yb = base(t); const y = Math.max(0, yb - h); const parts = 6; const inks = [tint(ink, lemon, 0.55), tint(lemon, '#ffffff', 0.35), lemon, tint(lemon, lilac, 0.55), lilac, tint(lilac, ink, 0.4)]; for (let e = 0; e < parts; e++) L.push({ k: 'rect', x: x + (e / parts) * w, y: Y(y), w: w / parts + 0.4 * L.u, h: Y(Math.min(1, yb)) - Y(y), c: inks[e], ...solid, from: 'b', o: t * 0.6, tip: S.tip(which(t)) }); } };
  const C = clamp(Math.round(L.o.levels), 4, 60);
  flute(0.44, 0.93, (t) => 0.7 - 0.02 * t, 0, C, 0.4 * L.o.tall);
  flute(0.36, 0.9, (t) => 0.3 - 0.24 * t, 0, Math.round(C * 1.1), 0.13 * L.o.tall);
  flute(0.02, 0.2, (t) => 0.2 - 0.09 * t, 0, Math.round(C * 0.4), 0.11 * L.o.tall);
  // tiras compridas atravessando
  trail((t) => [0.44 + 0.62 * t, 0.42 - 0.1 * t - 0.05 * Math.sin(t * 5)], Math.round(M * 0.2), G * 0.8, lemon, 2, 0.12, 11);
  trail((t) => [0.44 + 0.6 * t, 0.555 + 0.035 * Math.sin(t * 7)], Math.round(M * 0.2), G * 0.8, lemon, 2, 0.2, 17);
  // painel da flor: miolo e pétalas de papel, folhas embaixo
  L.push({ k: 'rect', x: P.x, y: Y(0.185), w: X(0.49) - P.x, h: Y(0.7) - Y(0.185), c: lilac, ...solid });
  L.push({ k: 'rect', x: P.x, y: Y(0.57), w: X(0.49) - P.x, h: Y(0.7) - Y(0.57), c: orange, ...solid });
  for (let i = 0; i < 12; i++) L.push({ k: 'rect', x: P.x, y: Y(0.57) + (i / 12) * (Y(0.7) - Y(0.57)), w: X(0.49) - P.x, h: (Y(0.7) - Y(0.57)) / 12 + 0.5 * L.u, c: tint(orange, lemon, (i / 12) * 0.7), ...solid });
  const petals = clamp(n, 3, 9);
  trail((t) => { const a = t * TAU * petals; const g = Math.floor(t * petals); const r = 0.12 + 0.06 * q[g % n]; const c = (g / petals) * TAU + 0.3; return [0.235 + (Math.cos(c) * 0.11 + Math.cos(a) * r * 0.62), 0.335 + (Math.sin(c) * 0.085 + Math.sin(a) * r * 0.42)]; }, Math.round(M * 1.6), G, lemon, 1, 0.9, 23);
  trail((t) => [0.13 + 0.02 * Math.sin(t * 9), 0.41 + 0.3 * t], Math.round(M * 0.3), G * 1.15, forest, 1, 0.9, 31);
  for (const [a, b, z] of [[0.02, 0.5, 6], [0.24, 0.5, 7], [0.36, 0.47, 5]]) trail((t) => [a + 0.12 * t + 0.03 * Math.sin(t * z), b + 0.14 * Math.sin(t * 3)], Math.round(M * 0.2), G * 1.2, forest, 1, 0.9, z * 7);
  // painel do floreio
  L.push({ k: 'rect', x: X(0.3), y: Y(0.64), w: X(0.92) - X(0.3), h: Y(0.88) - Y(0.64), c: forest, ...solid });
  trail((t) => { const a = t * Math.PI * 5; return [0.4 + 0.36 * t + 0.045 * Math.cos(a), 0.76 + 0.085 * Math.sin(a) * (0.55 + 0.45 * at(t))]; }, Math.round(M * 1.15), G, lemon, 1, 0.7, 41);
  // sobras no pé
  trail((t) => [0.02 + 0.9 * t, 0.9 + 0.06 * Math.sin(t * 11)], Math.round(M * 0.3), G * 1.9, navy, 1, 2.2, 53);
  trail((t) => [0.02 + 0.44 * t, 0.86 + 0.12 * t], Math.round(M * 0.16), G * 0.9, lemon, 1.6, 0.3, 61);
  if (L.o.axis) q.slice(0, 10).forEach((_, i) => { const T = k.T * 0.72; const x = X(0.03) + (i % 5) * P.w * 0.19; const y = Y(0.035) + Math.floor(i / 5) * T * 2.7; k.text(x, y, k.fit(names[i], P.w * 0.17, T, 700), { s: T, w: 700, c: ink }); k.text(x, y + T * 1.15, L.fmt(v[i]), { s: T, w: 500, c: ink }); });
}
