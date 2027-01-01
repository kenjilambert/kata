// Peças de papel: leque, dobra, cata-vento, trança, colagem rasgada, canto virado,
// quilling e kirigami. Tudo é forma chapada com sombra: sai igual em SVG.
import { kit, shade, packed, squares } from './layouts.js';
import { clothOf, oneOf, tell, meanOf, meanTip, sway, luck } from './art.js';
import { elasticCuts, FIGURES } from '../../core/elastic.js';
import { figAt } from './figs.js';
import { blend } from './mix.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mean = (l) => ((v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0))(l.filter((x) => x != null));
const opt = (L, k, d) => L.o[k] ?? d;
/** A cor mais funda (k < 0) ou mais clara (k > 0): é o lado do papel que pega menos ou mais luz. */
const lean = (L, c, k) => {
  if (!L.colors) return c;
  const hex = typeof c === 'number' ? L.colors[c % L.colors.length] : c;
  return hex[0] === '#' ? blend(hex, k < 0 ? '#000000' : '#ffffff', clamp(Math.abs(k), 0, 0.95)) : c;
};
/** A cor que faz par com a do valor, longe dela na paleta. */
const pairOf = (L, q, z) => {
  const n = L.ramp.length;
  const i = Math.min(n - 1, Math.floor(clamp(q, 0, 0.9999) * n));
  return L.ramp[(i + Math.max(1, Math.round(n / 2)) + (z % 2)) % n];
};
const area = (L) => (L.o.axis || !L.bleed ? { ...L.P } : { ...L.bleed });
/** Sombra em três folhas finas: macia sem precisar de desfoque. */
function drop(L, p, d, o, see = 0.13) {
  if (d <= 0) return;
  for (const z of [1, 0.62, 0.28]) L.push({ k: 'poly', p: p.map(([x, y]) => [x + d * z * 0.7, y + d * z]), c: '#000000', see, solid: true, o });
}

/** Negativo entra pelo tamanho. A legenda conta, e o número escrito guarda o sinal. */
const unsigned = (L, vals) => {
  if (vals.some((v) => v < 0) && !L.note) L.note = L.lang === 'en' ? 'Size ignores the minus sign' : 'O tamanho ignora o sinal de menos';
};

/**
 * A tabela em quadros que enchem a área. Lista: cada item é um quadro, com nome.
 * Tabela: linhas e colunas; grande demais, cada quadro é a média do pedaço dele.
 */
function cells(L, { size = 1, ratio = 1, even = false } = {}) {
  const k = kit(L);
  const { u } = L;
  const B = area(L);
  const cell = Math.max(L.cell * 3 * size, 26 * u);
  const [most, wide] = [clamp(Math.floor((B.h / cell) * ratio), 2, 40), clamp(Math.floor(B.w / cell), 2, 40)];
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  const how = { move: opt(L, 'stretch', 'breathe'), seed: 2 + opt(L, 'order', 0) };
  const pull = 0.5 * opt(L, 'pull', 0);
  const force = pull * opt(L, 'force', 1);
  const cuts = (n, seed, w, t = L.t) => (pull ? elasticCuts(n, t, { ...how, seed: how.seed + seed, force, weights: w }) : Array.from({ length: n + 1 }, (_, i) => i / n));
  const out = [];
  if (f.series.length < 2 && !f.dated && f.names.length <= most * wide) {
    const o = oneOf(L, { top: most * wide });
    const v = o.series[0].vals.map((x) => Math.abs(x ?? 0));
    unsigned(L, o.series[0].vals);
    const n = v.length;
    const hi = Math.max(...v) || 1;
    const rank = [...v].sort((a, b) => a - b);
    const R = clamp(Math.round(Math.sqrt((n * B.h * ratio) / B.w)), 1, Math.min(n, most));
    const C = Math.ceil(n / R);
    const groups = o.groups && L.o.colorBy === 'group' ? o.groupNames : null;
    const rows = [];
    for (let r = 0, i = 0; r < R; r++) {
      const m = even ? Math.min(C, n - i) : Math.round(((r + 1) * n) / R) - i;
      rows.push(Array.from({ length: Math.max(0, m) }, () => i++));
    }
    const lines = rows.filter((l) => l.length);
    const ys = cuts(lines.length, 0, lines.map((l) => 0.3 + mean(l.map((i) => v[i] / hi))));
    lines.forEach((l, r) => {
      const xs = cuts(even ? C : l.length, 3 + r * 3, even ? null : l.map((i) => 0.2 + (v[i] / hi) ** 0.7), L.t == null ? null : L.t + r * 0.13);
      l.forEach((i, c) => {
        const g = groups ? groups.indexOf(o.groups[i]) : -1;
        out.push({ x: B.x + xs[c] * B.w, y: B.y + ys[r] * B.h, w: (xs[c + 1] - xs[c]) * B.w, h: (ys[r + 1] - ys[r]) * B.h, v: v[i] / hi, t: g >= 0 ? (g + 0.5) / groups.length : n > 1 ? rank.indexOf(v[i]) / (n - 1) : 1, r, c, name: o.names[i], tip: [o.names[i], o.groups?.[i] || '', L.fmt(o.series[0].vals[i])] });
      });
    });
    L.scale = { lo: L.fmt(rank[0]), hi: L.fmt(rank.at(-1)) };
    return { B, k, R: lines.length, C, list: out, named: true };
  }
  const D = clothOf(L, { most: 200 });
  if (!D) return void L.no('num');
  const [R, C] = [Math.min(D.R, most), Math.min(D.C, wide)];
  const cut = (i, n, all) => [Math.floor((i * all) / n), Math.max(Math.floor((i * all) / n) + 1, Math.floor(((i + 1) * all) / n))];
  const M = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => {
    const [[a, b], [e, g]] = [cut(r, R, D.R), cut(c, C, D.C)];
    let [v, t, n] = [0, 0, 0];
    for (let i = a; i < b; i++) for (let j = e; j < g; j++) if (D.val[i][j] != null) (v += D.val[i][j]), (t += D.tone[i][j]), n++;
    return n ? { v: v / n, t: t / n, r: a, c: e, tip: meanTip(L, (r, c) => tell(L, D, r, c), meanOf(D.raw, a, b, e, g), a, b, e, g) } : null;
  }));
  if ((R < D.R || C < D.C) && !L.note) L.note = L.lang === 'en' ? 'Each cell is an average' : 'Cada quadro é uma média';
  if (L.o.axis && D.cols.some(Boolean)) B.h -= k.T * 1.6;
  const left = L.o.axis && D.rows.some(Boolean) ? Math.min(B.w * 0.24, Math.max(...D.rows.map((n) => k.wide(n, k.T * 0.9, 600))) + k.T * 0.7) : 0;
  (B.x += left), (B.w -= left);
  const ys = cuts(R, 0, M.map((l) => 0.2 + mean(l.map((m) => m?.v)) ** 1.2));
  const xs = cuts(C, 11, M[0].map((_, c) => 0.2 + mean(M.map((l) => l[c]?.v)) ** 1.2));
  M.forEach((l, r) => l.forEach((m, c) => m && out.push({ x: B.x + xs[c] * B.w, y: B.y + ys[r] * B.h, w: (xs[c + 1] - xs[c]) * B.w, h: (ys[r + 1] - ys[r]) * B.h, v: m.v, t: m.t, r, c, tip: m.tip })));
  if (left) M.forEach((_, r) => {
    const h = (ys[r + 1] - ys[r]) * B.h;
    const s = Math.min(k.T * 0.9, h * 0.8);
    if (s > 7 * u) k.text(B.x - k.T * 0.5, B.y + ((ys[r] + ys[r + 1]) / 2) * B.h, k.fit(D.rows[Math.floor((r * D.R) / R)], left - k.T * 0.5, s, 600), { s, w: 600, al: 'r', b: 'm' });
  });
  if (L.o.axis) M[0].forEach((_, c) => {
    const t = D.cols[Math.floor((c * D.C) / C)];
    if (t && k.wide(t, k.T * 0.9, 600) < (xs[c + 1] - xs[c]) * B.w * 0.98) k.text(B.x + ((xs[c] + xs[c + 1]) / 2) * B.w, B.y + B.h + k.T * 0.5, t, { s: k.T * 0.9, w: 600, al: 'c', b: 't' });
  });
  L.scale = { lo: L.fmt(D.lo), hi: L.fmt(D.hi), cuts: D.cuts && L.o.tones === 'steps' ? D.cuts.map((v) => L.fmt(v)) : null };
  return { B, k, R, C, list: out };
}
/** O valor com o movimento somado, e a ordem de entrada. */
const alive = (L, G, m) => clamp(m.v + 1.6 * sway(L, (m.x + m.w / 2 - G.B.x) / G.B.w, (m.y + m.h / 2 - G.B.y) / G.B.h), 0, 1);
const turnIn = (G, m) => clamp((m.x - G.B.x + m.y - G.B.y) / (G.B.w + G.B.h), 0, 1);
/** Nome do item numa etiqueta, só onde ele cabe inteiro. */
function tags(L, G) {
  if (!G.named || !L.o.axis) return;
  for (const m of G.list) {
    const s = Math.min(G.k.T * 0.95, m.h * 0.24);
    if (s > 8 * L.u && G.k.wide(m.name, s, 700) < m.w - s) G.k.text(m.x + s * 0.4, m.y + m.h - s * 0.3, m.name, { s, w: 700, b: 'b', plate: true, c: 'fg' });
  }
}
const figureAt = (L, m, salt = 4) => ((seed) => figAt(L, { r: m.r, c: m.c, q: m.v ?? 0.5, seed, usual: () => FIGURES[Math.floor(luck(m.r * 31 + m.c * 17, seed) * FIGURES.length)] }))(salt + opt(L, 'order', 0));
const clock = (L, m) => (L.t == null ? 0 : L.t + luck(m.r * 13 + m.c, 9));

// ---- leques: o valor abre o leque ------------------------------------------------------
export function fans(L) {
  const G = cells(L, { size: 1.5, ratio: 2.1 });
  if (!G) return;
  const { u } = L;
  const n = Math.round(opt(L, 'rills', 9));
  for (const m of G.list) {
    const q = alive(L, G, m);
    const side = G.R > 1 && !L.o.axis ? (m.r % 2 ? 0.25 : -0.25) * m.w : 0;
    const [cx, cy] = [m.x + m.w / 2 + side, m.y + m.h * 1.02];
    // aberto, o leque da primeira fila não sobe em cima do título
    const rad = Math.min(Math.max(m.w * 0.5, m.h * 0.9) * (1 + 0.24 * opt(L, 'overlap', 1)), (cy - G.B.y) * 1.03);
    const half = (lerp(0.16, 1.04, q ** 0.8) * Math.PI) / 2;
    const at = (i, r) => {
      const a = -Math.PI / 2 - half + (i / (2 * n)) * 2 * half;
      const z = r * (i % 2 ? 1 : 0.955);
      return [cx + z * Math.cos(a), cy + z * Math.sin(a)];
    };
    const edge = (r) => Array.from({ length: 2 * n + 1 }, (_, i) => at(i, r));
    const band = (a, b) => [...edge(b), ...edge(a).reverse()];
    const o = turnIn(G, m);
    const [c, c2] = [shade(L, m.t), pairOf(L, m.t, m.r + m.c)];
    const all = [[cx, cy], ...edge(rad)];
    drop(L, all, 7 * u * opt(L, 'tall', 1), o);
    L.push({ k: 'poly', p: all, c, solid: true, o, tip: m.tip });
    L.push({ k: 'poly', p: band(rad * 0.86, rad), c: c2, solid: true, o });
    L.push({ k: 'poly', p: band(rad * 0.74, rad * 0.79), c: c2, solid: true, o });
    L.push({ k: 'poly', p: [[cx, cy], ...edge(rad * 0.34)], c: c2, solid: true, o });
    const dark = 0.24 * opt(L, 'shine', 1);
    if (dark) L.push({ k: 'loops', p: Array.from({ length: n }, (_, i) => [[cx, cy], at(i * 2, rad), at(i * 2 + 1, rad)]), c: '#000000', see: Math.min(0.8, dark), solid: true, o });
    L.push({ k: 'dot', x: cx, y: cy, r: rad * 0.07, c: lean(L, c2, -0.35), solid: true, o });
  }
  tags(L, G);
}

// ---- sanfona: uma folha só, dobrada; onde o valor é alto o vinco é mais fundo -----------
export function pleats(L) {
  const G = cells(L, { size: 0.9, ratio: 0.72, even: true });
  if (!G) return;
  const { B, R, C } = G;
  const map = new Map(G.list.map((m) => [m.r * C + m.c, m]));
  const cols = Array.from({ length: C + 1 }, (_, c) => (c < C ? G.list.find((m) => m.c === c)?.x : null) ?? B.x + (c / C) * B.w);
  cols[C] = B.x + B.w;
  const rows = Array.from({ length: R + 1 }, (_, r) => (r < R ? map.get(r * C)?.y : null) ?? B.y + (r / R) * B.h);
  rows[R] = B.y + B.h;
  const val = (r, c) => mean([[r, c], [r - 1, c], [r, c - 1], [r - 1, c - 1]].map(([a, b]) => (b >= 0 && b < C ? map.get(a * C + b) : null)).filter(Boolean).map((m) => alive(L, G, m)));
  const [w, h] = [B.w / C, B.h / R];
  const pts = rows.map((y, r) => cols.map((x, c) => {
    const v = 0.2 + 0.9 * val(r, c);
    const dx = (r % 2 ? 1 : -1) * w * 0.34 * v * opt(L, 'bend', 1);
    const dy = (c % 2 ? 1 : -1) * h * 0.3 * v * opt(L, 'tall', 1);
    // as beiradas passam um pouco da área, pra não sobrar fresta
    return [c === 0 ? x - (L.o.axis ? 0 : w * 0.02) : c === C ? x + (L.o.axis ? 0 : w * 0.02) : x + dx, r === 0 ? y + (L.o.axis ? Math.abs(dy) * 0.5 + dy * 0.5 : Math.min(0, dy) - h * 0.02) : r === R ? y - h * 0.16 * (1 - (c % 2)) * v * opt(L, 'tall', 1) : y + dy];
  }));
  const a = ((opt(L, 'spin', 0) || 0) / 360) * TAU;
  const face = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => x * Math.cos(a - 0.5) * 0.7 + y * Math.sin(a + 0.9) * 0.45);
  const k = opt(L, 'shine', 1);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const m = map.get(r * C + c);
    const light = face[(c % 2) + (r % 2) * 2] * 0.42 * k;
    const p = [pts[r][c], pts[r][c + 1], pts[r + 1][c + 1], pts[r + 1][c]];
    const base = m ? shade(L, m.t) : 'quiet';
    const o = m ? turnIn(G, m) : 0;
    L.push({ k: 'poly', p, c: m ? lean(L, base, light) : base, solid: true, o, tip: m?.tip });
    // a luz se perde perto do vinco de baixo
    const mid = (i, j, t) => [lerp(p[i][0], p[j][0], t), lerp(p[i][1], p[j][1], t)];
    if (k) L.push({ k: 'poly', p: c % 2 ? [p[0], mid(0, 1, 0.3), mid(3, 2, 0.3), p[3]] : [mid(0, 1, 0.7), p[1], p[2], mid(3, 2, 0.7)], c: '#000000', see: Math.min(0.5, 0.1 * k), solid: true, o });
  }
  const line = opt(L, 'weight', 1);
  if (line > 0.2) for (let c = 1; c < C; c++) L.push({ k: 'line', p: pts.map((l) => l[c]), w: 1.4 * L.u * line, c: c % 2 ? '#000000' : '#ffffff', see: c % 2 ? 0.3 : 0.5, sharp: true, o: c / C });
  tags(L, G);
}

// ---- cata-ventos: o valor é o tamanho e quantas voltas ele dá ---------------------------
export function pinwheels(L) {
  const G = cells(L, { size: 1.25 });
  if (!G) return;
  const n = Math.round(opt(L, 'rills', 4));
  for (const m of G.list) {
    const o = turnIn(G, m);
    const [cx, cy] = [m.x + m.w / 2, m.y + m.h / 2];
    const z = m.r + m.c;
    const c2 = pairOf(L, m.t, z);
    const q = alive(L, G, m);
    const rad = Math.min(m.w, m.h) * lerp(0.36, 0.58, q) * opt(L, 'weight', 1);
    const rx = lerp(1, m.w / Math.min(m.w, m.h), 0.5);
    const ry = lerp(1, m.h / Math.min(m.w, m.h), 0.5);
    // volta inteira a cada laço: o filme fecha
    const spin = (L.t == null ? 0 : L.t * TAU * Math.round((1 + 2 * m.v) * opt(L, 'force', 1)) / 1) + luck(z * 7 + m.c, 3) * TAU + ((opt(L, 'spin', 0) || 0) / 360) * TAU;
    const c = shade(L, m.t);
    const bare = z % 3 === 1;
    if (L.o.ground !== false) L.push({ k: 'rect', x: m.x, y: m.y, w: m.w + 0.5, h: m.h + 0.5, c: bare ? 'bg' : c2, solid: true, o, tip: m.tip });
    const to = (a, r) => [cx + rad * rx * r * Math.cos(spin + a), cy + rad * ry * r * Math.sin(spin + a)];
    const step = TAU / n;
    const curl = 0.5 * opt(L, 'bend', 1);
    const [front, back, fold] = [[], [], []];
    for (let i = 0; i < n; i++) {
      const a = i * step;
      const tip = to(a, 1);
      const heel = to(a + step * 0.62, 0.66);
      const bow = Array.from({ length: 7 }, (_, j) => ((t) => to(a + step * 0.62 * t + curl * step * Math.sin(t * Math.PI) * 0.3, lerp(1, 0.66, t) - 0.1 * Math.sin(t * Math.PI)))(j / 6));
      front.push([[cx, cy], tip, ...bow, heel]);
      // a ponta volta pro centro e mostra o avesso
      back.push([[cx, cy], heel, ...Array.from({ length: 6 }, (_, j) => ((t) => to(a + step * (0.62 + 0.3 * curl * 2 * Math.sin(t * Math.PI) * (1 - t * 0.4)), 0.66 * (1 - t)))((j + 1) / 7))]);
      fold.push([[cx, cy], heel, to(a + step * 0.36, 0.6)]);
    }
    const d = 5 * L.u * opt(L, 'tall', 1);
    if (d) L.push({ k: 'loops', p: front.map((l) => l.map(([x, y]) => [x + d * 0.7, y + d])), c: '#000000', see: 0.26, solid: true, o });
    L.push({ k: 'loops', p: front, c: bare || L.o.ground === false || c !== c2 ? c : 'fg', solid: true, o, ...(L.o.ground === false ? { tip: m.tip } : {}) });
    L.push({ k: 'loops', p: fold, c: '#000000', see: 0.2, solid: true, o });
    L.push({ k: 'loops', p: back, c: lean(L, bare ? c2 : c, 0.55), solid: true, o });
    L.push({ k: 'dot', x: cx, y: cy, r: rad * 0.13, c: 'bg', solid: true, o });
    L.push({ k: 'dot', x: cx, y: cy, r: rad * 0.06, c: 'fg', solid: true, o });
  }
  tags(L, G);
}

// ---- trança: tiras que passam por cima e por baixo, largas onde o valor é alto ----------
export function plait(L) {
  const G = cells(L, { size: 1, even: true });
  if (!G) return;
  const { R, C } = G;
  const map = new Map(G.list.map((m) => [m.r * C + m.c, m]));
  const get = (r, c) => (r < 0 || c < 0 || r >= R || c >= C ? null : map.get(r * C + c));
  const w0 = opt(L, 'weight', 1);
  const full = (m) => clamp((0.3 + 0.62 * alive(L, G, m)) * w0, 0.06, 0.98);
  const width = (m, o2) => (o2 ? (full(m) + full(o2)) / 2 : full(m));
  const rowTone = Array.from({ length: R }, (_, r) => mean(G.list.filter((m) => m.r === r).map((m) => m.t)));
  const colTone = Array.from({ length: C }, (_, c) => mean(G.list.filter((m) => m.c === c).map((m) => m.t)));
  const spread = (l) => l.map((v) => (l.length > 1 ? [...l].sort((a, b) => a - b).indexOf(v) / (l.length - 1) : 1));
  const [hs, vs] = [spread(rowTone), spread(colTone)];
  const n = Math.round(opt(L, 'rills', 2));
  const soft = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  for (const m of G.list) {
    const o = turnIn(G, m);
    /** O pedaço de tira que cruza este quadro, com a largura indo da de um vizinho até a do outro. */
    const strip = (flat, z = 1, grow = 0) => {
      const [a, b] = flat ? [get(m.r, m.c - 1), get(m.r, m.c + 1)] : [get(m.r - 1, m.c), get(m.r + 1, m.c)];
      const [k0, k1, k2] = [width(m, a), full(m), width(m, b)];
      const [one, two] = [[], []];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const e = (t < 0.5 ? lerp(k0, k1, soft(t * 2)) : lerp(k1, k2, soft(t * 2 - 1))) * z * 0.5;
        if (flat) (one.push([m.x + m.w * t, m.y + m.h * (0.5 - e) - grow]), two.unshift([m.x + m.w * t, m.y + m.h * (0.5 + e) + grow]));
        else (one.push([m.x + m.w * (0.5 - e) - grow, m.y + m.h * t]), two.unshift([m.x + m.w * (0.5 + e) + grow, m.y + m.h * t]));
      }
      return [one, two];
    };
    const put = (flat, top) => {
      const c = flat ? shade(L, hs[m.r]) : pairOf(L, vs[m.c], m.c);
      const [a, b] = strip(flat);
      // onde a tira mergulha, ela escurece
      L.push({ k: 'poly', p: [...a, ...b], c: top ? c : lean(L, c, -0.2 * opt(L, 'shine', 1)), solid: true, o, tip: m.tip });
      for (let i = 0; i < n; i++) {
        const [e] = strip(flat, (1 - ((i + 1) / (n + 1)) * 1) * 1);
        const [, g] = strip(flat, (1 - ((i + 1) / (n + 1)) * 1) * 1);
        for (const l of [e, g]) L.push({ k: 'line', p: l, w: 1.3 * L.u * (0.5 + 0.5 * w0), c: lean(L, c, top ? 0.45 : 0.15), flat: true, o });
      }
    };
    const over = (m.r + m.c) % 2 === 0;
    put(!over, false);
    const d = 9 * L.u * opt(L, 'tall', 1);
    for (const [z, see] of [[1, 0.12], [0.6, 0.14], [0.25, 0.16]]) if (d > 0) ((s) => L.push({ k: 'poly', p: [...s[0], ...s[1]].map(([x, y]) => [clamp(x, m.x, m.x + m.w), clamp(y, m.y, m.y + m.h)]), c: '#000000', see, solid: true, o }))(strip(over, 1, d * z));
    put(over, true);
  }
  tags(L, G);
}

// ---- colagem: cada item é um pedaço rasgado, do tamanho do valor -------------------------
export function torn(L) {
  const { u } = L;
  const k = kit(L);
  const B = area(L);
  const f = oneOf(L, { top: 160, sort: 'down' });
  const list = f.names.map((name, i) => ({ name, i, v: Math.abs(f.series[0].vals[i] || 0), g: f.groups?.[i] || '' })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
  if (!list.length) return L.no('num');
  unsigned(L, f.series[0].vals);
  // a beirada rasgada passa da área: sobra um respiro pra não cobrir a legenda
  const rim = Math.min(B.w, B.h) * 0.02 * opt(L, 'overlap', 1) + 8 * u;
  Object.assign(B, { x: B.x + rim * 0.4, w: B.w - rim * 0.8, y: B.y + rim, h: B.h - rim * 1.4 });
  const groups = f.groups && L.o.colorBy !== 'value' && f.groupNames.length > 1 ? f.groupNames : null;
  const hi = list[0].v;
  // o menor ainda dá pra ver e rasgar
  const least = list.reduce((a, d) => a + d.v, 0) / list.length / 9;
  const lap = 0.05 * opt(L, 'overlap', 1);
  const sheets = [];
  squares(list.map((d) => ({ ...d, real: d.v, v: Math.max(d.v, least) })), B.x, B.y, B.w, B.h, (d, x, y, w, h) => sheets.push({ d, x, y, w, h }));
  const rough = 7 * u * opt(L, 'bend', 1);
  const lip = 7 * u * opt(L, 'weight', 1);
  // os pequenos por cima dos grandes, como quem cola
  const far = opt(L, 'tall', 1);
  sheets.forEach((s, j) => {
    const { d } = s;
    const o = j / sheets.length;
    const more = Math.min(s.w, s.h) * lap + 3 * u;
    const [x, y, w, h] = [s.x - more, s.y - more, s.w + more * 2, s.h + more * 2];
    const [cx, cy] = [x + w / 2, y + h / 2];
    const live = L.t == null ? 0 : Math.sin(TAU * (L.t + luck(j, 5))) * 0.02 * opt(L, 'force', 1);
    const turn = (luck(j, 2 + opt(L, 'order', 0)) - 0.5) * 0.12 * opt(L, 'pull', 1) * Math.min(1, (90 * u) / Math.max(w, h) + 0.25) + live;
    const [co, si] = [Math.cos(turn), Math.sin(turn)];
    const tilt = ([a, b]) => [cx + (a - cx) * co - (b - cy) * si, cy + (a - cx) * si + (b - cy) * co];
    const size = Math.min(1, Math.min(w, h) / (90 * u));
    /** A beirada: um passeio pela moldura com dois tamanhos de tremor. */
    const rip = (inset, seed, amp) => {
      const p = [];
      const [a, b, c, e] = [x + inset, y + inset, x + w - inset, y + h - inset];
      const gap = Math.max(3.4 * u, (w + h) / 110);
      const walk = (x0, y0, x1, y1, nx, ny, z) => {
        const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / gap));
        for (let i = 0; i < n; i++) {
          const t = i / n;
          const wide = t * n * gap / (34 * u);
          const i0 = Math.floor(wide);
          const slow = lerp(luck(i0 + z * 61, seed), luck(i0 + 1 + z * 61, seed), wide - i0) - 0.5;
          const s2 = amp * size * (slow * 1.7 + (luck(i + z * 97, seed + 3) - 0.5) * 0.75);
          p.push(tilt([lerp(x0, x1, t) + nx * s2, lerp(y0, y1, t) + ny * s2]));
        }
      };
      walk(a, b, c, b, 0, 1, 1), walk(c, b, c, e, 1, 0, 2), walk(c, e, a, e, 0, 1, 3), walk(a, e, a, b, 1, 0, 4);
      return p;
    };
    const tone = groups ? (groups.indexOf(d.g) + 0.5) / groups.length : list.length > 1 ? 1 - j / (list.length - 1) : 1;
    const c = groups ? groups.indexOf(d.g) % L.n : shade(L, tone);
    const out = rip(0, d.i + 5, rough);
    drop(L, out, 8 * u * far * size, o, 0.15);
    // passou do normal: cai também nas folhas de trás, que são as que aparecem
    const more_ = Math.max(0, far - 1) * 5 * u * size;
    if (more_) for (const z of [1, 0.7, 0.4]) L.push({ k: 'poly', p: out.map(([a, b]) => [a - more_ * z * 0.7, b - more_ * z]), c: '#000000', see: 0.16, solid: true, o });
    // o miolo branco do papel aparece onde rasgou
    L.push({ k: 'poly', p: out, c: lean(L, 'fg', 0) === 'fg' ? lean(L, c, 0.82) : 'fg', solid: true, o });
    L.push({ k: 'poly', p: rip(lip * size, d.i + 40, rough * 1.25), c, solid: true, o, tip: [d.name, d.g, L.fmt(f.series[0].vals[d.i])] });
    const inner = { x: x + more + lip * 1.5, y: y + more + lip * 1.5, w: w - 2 * more - lip * 3, h: h - 2 * more - lip * 3 };
    let c2 = groups ? (groups.indexOf(d.g) + 1 + (j % Math.max(1, L.n - 1))) % L.n : pairOf(L, tone, j);
    const figure = L.o.ground !== false && j % 2 === 1 && Math.min(inner.w, inner.h) > 26 * u;
    const label = () => {
      const want = clamp(Math.sqrt(inner.w * inner.h) * 0.17, k.T * 0.7, k.T * 5);
      let q = k.block(d.name, inner.w, inner.h * 0.7, want);
      // letra aumentada: o nome quebra de novo e cresce só até caber no papel
      const by = L.own && q ? Math.max(1, +L.o.nameSize || 1) : 1;
      const more = by > 1 ? k.block(d.name, inner.w, inner.h * 0.7, q.s * by) : null;
      const grown = more && more.s > q.s ? more.s / q.s : by > 1 ? 1 : 0;
      if (grown > 1) q = more;
      let yy = inner.y;
      if (q) {
        for (const t of q.lines) (k.text(inner.x, yy, t, { s: q.s, b: 't', w: 700, on: c, o, ...(grown ? { grown } : {}) }), (yy += q.s * 1.06));
        const s2 = Math.max(k.T * 0.62, q.s * 0.55);
        const said = L.fmt(f.series[0].vals[d.i]);
        if (inner.y + inner.h - yy > s2 * 1.2 && k.wide(said, s2) < inner.w) (k.text(inner.x, yy + s2 * 0.2, said, { s: s2, b: 't', on: c, o }), (yy += s2 * 1.4));
      }
      return yy;
    };
    if (figure && L.own && L.o.values) {
      // tabela da pessoa: o nome fica e o desenho ocupa o que sobra embaixo dele
      const yy = label() + k.T * 0.4;
      inner.h -= yy - inner.y;
      inner.y = yy;
      if (c2 === c) c2 = (c + 1) % L.n;
    }
    if (figure && Math.min(inner.w, inner.h) > 26 * u) {
      const e = Math.min(inner.w, inner.h) * 0.08;
      L.push({ k: 'fig', ...figureAt(L, { r: j, c: d.i, v: clamp(d.real / hi, 0, 1) }), x: inner.x + e, y: inner.y + e, w: inner.w - e * 2, h: inner.h - e * 2, v: clamp(d.real / hi, 0.2, 1), t: L.t == null ? 0 : L.t + luck(j, 9), c: c2, c2: c, g: null, o });
    } else if (L.o.values && !figure) label();
  });
  // tabela da pessoa: letra aumentada não fica embaixo da folha vizinha
  if (L.own) L.out.sort((a, b) => (a.k === 'text' ? 1 : 0) - (b.k === 'text' ? 1 : 0));
  if (groups) L.legend = groups.map((g, i) => ({ name: g, c: i % L.n }));
}

// ---- cantos: o valor diz quanto da folha virou -------------------------------------------
export function corners(L) {
  const G = cells(L, { size: 1.05 });
  if (!G) return;
  for (const m of G.list) {
    const o = turnIn(G, m);
    const z = m.r + m.c;
    const a = clamp(lerp(0.34, 1, alive(L, G, m)) * opt(L, 'tall', 1), 0, 1);
    const c = shade(L, m.t);
    const c2 = pairOf(L, m.t, z);
    const turn = Math.floor(luck(m.r * 7 + m.c * 3, 6 + opt(L, 'order', 0)) * 4);
    const [fx, fy] = [turn % 2, turn >> 1];
    const at = (x, y) => [m.x + (fx ? 1 - x : x) * m.w, m.y + (fy ? 1 - y : y) * m.h];
    L.push({ k: 'fig', ...figureAt(L, m), x: m.x, y: m.y, w: m.w, h: m.h, v: m.v, t: clock(L, m), c: z % 4 === 1 ? c : 'bg', c2, g: c2, o, tip: m.tip });
    const bow = 0.12 * a * opt(L, 'bend', 1);
    // a linha da dobra é curva, como papel de verdade
    const crease = Array.from({ length: 9 }, (_, i) => ((t) => at(1 - a + a * t - bow * Math.sin(t * Math.PI), 1 - a * t - bow * Math.sin(t * Math.PI)))(i / 8));
    const page = [at(0, 0), at(1, 0), ...(a < 1 ? [] : []), ...[...crease].reverse(), at(0, 1)];
    L.push({ k: 'poly', p: page, c, solid: true, o, tip: m.tip });
    // o avesso cai pra dentro
    const [tx, ty] = [1 - a * 0.94, 1 - a * 0.94];
    const flap = (s = 0) => [...crease, ...Array.from({ length: 6 }, (_, i) => ((t) => at(lerp(1, tx, t) - s - 0.05 * a * Math.sin(t * Math.PI), lerp(1 - a, ty, t) - s + 0.05 * a * Math.sin(t * Math.PI)))((i + 1) / 6)), ...Array.from({ length: 5 }, (_, i) => ((t) => at(lerp(tx, 1 - a, t) - s + 0.05 * a * Math.sin(t * Math.PI), lerp(ty, 1, t) - s - 0.05 * a * Math.sin(t * Math.PI)))((i + 1) / 6))];
    const d = 0.07 * a * opt(L, 'shine', 1);
    if (d) for (const [k, see] of [[1, 0.1], [0.6, 0.12], [0.3, 0.14]]) L.push({ k: 'poly', p: flap(d * k), c: '#000000', see, solid: true, o });
    L.push({ k: 'poly', p: flap(), c: lean(L, c, 0.6), solid: true, o });
    L.push({ k: 'poly', p: [...crease, ...[...crease].reverse().map(([x, y], i) => ((t) => ((q) => [x + (q[0] - x) * 0.2 * t, y + (q[1] - y) * 0.2 * t])(at(tx, ty)))(Math.sin((i / 8) * Math.PI)))], c: lean(L, c, 0.12), solid: true, o });
  }
  tags(L, G);
}

// ---- quilling: tiras enroladas; mais valor, rolo maior e com mais voltas ------------------
export function quilling(L) {
  const { P, u } = L;
  const k = kit(L);
  const G = cells(L, { size: 0.8 });
  if (!G) return;
  L.out.length = 0;
  const list = [...G.list].sort((a, b) => b.v - a.v).slice(0, 260);
  const pos = packed(list.map((m) => 0.34 + Math.sqrt(m.v)), P.w / P.h);
  let box = [1e9, 1e9, -1e9, -1e9];
  pos.forEach((c) => (box = [Math.min(box[0], c.x - c.r), Math.min(box[1], c.y - c.r), Math.max(box[2], c.x + c.r), Math.max(box[3], c.y + c.r)]));
  // enche a folha: o que passa da beirada é cortado, como papel colado
  const s = Math.min(P.w / (box[2] - box[0]), P.h / (box[3] - box[1])) * (L.bleed && !L.o.axis ? (P.y > L.H * 0.1 || P.y + P.h < L.H * 0.9 ? 1 : 1.16) : 1);
  const [mx, my] = [P.x + P.w / 2 - ((box[0] + box[2]) / 2) * s, P.y + P.h / 2 - ((box[1] + box[3]) / 2) * s];
  const pinch = 0.34 * opt(L, 'bend', 1);
  const most = opt(L, 'rills', 9);
  list.forEach((m, j) => {
    const [cx, cy, R] = [mx + pos[j].x * s, my + pos[j].y * s, pos[j].r * s * 0.985];
    const c = shade(L, m.t);
    const c2 = pairOf(L, m.t, j);
    const o = j / list.length;
    const kind = Math.floor(luck(j, 4 + opt(L, 'order', 0)) * 4); // rolo, gota, olho, folha torta
    const lead = Math.atan2(cy - (P.y + P.h / 2), cx - (P.x + P.w / 2));
    const rim = (a) => {
      const d = a - lead;
      if (kind === 0) return 1;
      if (kind === 1) return 1 - pinch * (1 - ((1 + Math.cos(d)) / 2) ** 5);
      if (kind === 2) return 1 - pinch * 1.25 * (1 - Math.abs(Math.cos(d)) ** 5);
      return 1 - pinch * (0.5 + 0.5 * Math.cos(3 * d));
    };
    const turn = (L.t == null ? 0 : L.t * TAU * (j % 2 ? -1 : 1) * Math.round(opt(L, 'force', 1))) + luck(j, 8) * TAU;
    const shape = Array.from({ length: 44 }, (_, i) => ((a) => [cx + R * rim(a) * Math.cos(a), cy + R * rim(a) * Math.sin(a)])((i / 44) * TAU));
    drop(L, shape, 8 * u * opt(L, 'tall', 1) * Math.min(1, R / (40 * u)), o, 0.15);
    L.push({ k: 'poly', p: shape, c: lean(L, c, -0.5), solid: true, o, tip: m.tip });
    const loops = clamp(Math.round(most * (0.35 + 0.65 * Math.sqrt(m.v)) * Math.min(1, R / (22 * u))), 2, 40);
    const n = loops * 26;
    const thick = (R / (loops + 0.8)) * 0.62 * opt(L, 'weight', 1);
    const line = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = t * loops * TAU + turn;
      const r = R * lerp(0.08, 1 - thick / R / 2, t) * lerp(1, rim(a), t);
      line.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    // a tira troca de cor no meio do rolo
    const cut = Math.round(n * (0.3 + 0.3 * luck(j, 12)));
    L.push({ k: 'line', p: line.slice(0, cut + 1), w: thick, c: c2, o });
    L.push({ k: 'line', p: line.slice(cut), w: thick, c, o });
    const e = thick * 0.2;
    const hi = opt(L, 'shine', 1);
    if (hi) L.push({ k: 'line', p: line.map(([x, y]) => [x - e, y - e]), w: thick * 0.26, c: '#ffffff', see: Math.min(0.9, 0.42 * hi), o });
    if (L.o.axis && m.name && R > 30 * u) {
      const z = Math.min(k.T, (R * 1.5) / Math.max(3, m.name.length * 0.56));
      if (z > 9 * u) k.text(cx, cy, m.name, { al: 'c', b: 'm', s: z, w: 700, c: 'fg', plate: true });
    }
  });
}

// ---- kirigami: cortes numa folha que se abrem com o valor -----------------------------------
export function kirigami(L) {
  const G = cells(L, { size: 1.35, ratio: 1.7 });
  if (!G) return;
  const { B } = G;
  const { u } = L;
  L.push({ k: 'rect', x: B.x, y: B.y, w: B.w, h: B.h, c: 'fg', solid: true, o: 0 });
  const n = Math.round(opt(L, 'rills', 4));
  for (const m of G.list) {
    const o = turnIn(G, m);
    const q = alive(L, G, m);
    const side = G.R > 1 && !L.o.axis ? (m.r % 2 ? 0.25 : -0.25) * m.w : 0;
    // o corte fica inteiro dentro da folha
    const rim = 6 * u;
    const far = m.w * 0.5 * clamp(1 - opt(L, 'gap', 0.06), 0.1, 1);
    const mid = m.x + m.w / 2 + side;
    const [x0, x1] = [Math.max(B.x + rim, mid - far), Math.min(B.x + B.w - rim, mid + far)];
    const h = Math.min(m.h * lerp(0.06, 0.86, q) * opt(L, 'tall', 1), B.h / 2 - rim);
    const [cx, cy, w] = [(x0 + x1) / 2, clamp(m.y + m.h / 2, B.y + h * 1.045 + rim * 0.5, Math.max(B.y + h * 1.045 + rim * 0.5, B.y + B.h - h - rim)), Math.max(1, (x1 - x0) / 2)];
    const sharp = 1 + 0.6 * opt(L, 'bend', 1);
    const arc = (z, up, dy = 0) => Array.from({ length: 17 }, (_, i) => ((t) => [cx + w * z * t, cy + dy + up * h * z * (1 - Math.abs(t) ** sharp) ** 1.1])(i / 8 - 1));
    const from = L.ramp.length;
    const lead = Math.min(from - 1, Math.floor(clamp(m.t, 0, 0.9999) * from));
    // a beirada levantada pega luz
    L.push({ k: 'poly', p: [...arc(1.045, -1, -2 * u), ...arc(1, -1).reverse()], c: '#ffffff', see: 0.7, solid: true, o });
    drop(L, [...arc(1, 1), ...arc(0.9, 1).reverse()], 5 * u * opt(L, 'shine', 1), o, 0.12);
    for (let i = 0; i < n; i++) {
      const z = 1 - (i / n) * 0.92;
      const c = i === 0 ? shade(L, m.t) : L.ramp[(lead + i) % from];
      const p = [...arc(z, -1), ...arc(z, 1).reverse()];
      L.push({ k: 'poly', p, c, solid: true, o, ...(i ? {} : { tip: m.tip }) });
      // sombra da folha de cima dentro do corte
      const d = h * z * 0.24 * opt(L, 'shine', 1);
      if (d > 0.4) for (const e of [1, 0.55]) L.push({ k: 'poly', p: [...arc(z, -1), ...arc(z, -1).reverse().map(([x, y]) => [x, Math.min(cy + 0.6 * h * z * (1 - Math.abs((x - cx) / (w * z)) ** sharp), y + d * e * (1 - Math.abs((x - cx) / (w * z)) ** 6))])], c: '#000000', see: 0.17, solid: true, o });
    }
  }
  tags(L, G);
}
