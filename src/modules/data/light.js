// Peças de luz: a conta fica no optics.js, aqui o dado vira textura e ganha nome.
import { kit, packed } from './layouts.js';
import { clothOf, oneOf, tell, meanOf, meanTip, luck } from './art.js';
import { blend } from './mix.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;
/** A tabela em linhas e colunas. Uma lista só vira uma linha, com o nome de cada item. */
export function fieldOf(L, { rows = 48, cols = 160 } = {}) {
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  let D;
  if (f.series.length < 2 && !f.dated && !(f.groupNames.length > 1 && f.names.length > 80)) {
    const o = oneOf(L, { top: cols });
    const v = o.series[0].vals;
    const ok = v.filter((x) => x != null);
    if (!ok.length) return null;
    const [lo, hi] = [Math.min(0, ...ok), Math.max(...ok)];
    const rank = [...ok].sort((a, b) => a - b);
    D = { R: 1, C: v.length, raw: [v], lo: rank[0], hi, rows: [''], cols: o.names, val: [v.map((x) => (x == null ? null : (x - lo) / (hi - lo || 1)))], tone: [v.map((x) => (x == null ? 0 : ok.length > 1 ? rank.indexOf(x) / (ok.length - 1) : 1))], tip: (_, c) => [o.names[c], o.groups?.[c] || '', L.fmt(v[c])], list: o };
  } else {
    const d = clothOf(L, { most: 400 });
    if (!d) return null;
    D = { ...d, tip: (r, c) => tell(L, d, r, c) };
    if (d.C < 3 && d.R > 3) D = { ...D, R: d.C, C: d.R, rows: d.cols, cols: d.rows, val: d.cols.map((_, c) => d.val.map((l) => l[c])), tone: d.cols.map((_, c) => d.tone.map((l) => l[c])), raw: d.cols.map((_, c) => d.raw.map((l) => l[c])), tip: (r, c) => tell(L, d, c, r) };
  }
  const [R, C] = [Math.min(rows, D.R), Math.min(cols, D.C)];
  if (R < D.R || C < D.C) {
    // tabela maior que a peça: média de cada pedaço
    const cut = (n, m) => Array.from({ length: m }, (_, i) => [Math.floor((i * n) / m), Math.max(Math.floor((i * n) / m) + 1, Math.floor(((i + 1) * n) / m))]);
    const [a, b] = [cut(D.R, R), cut(D.C, C)];
    const ave = (T) => a.map(([r0, r1]) => b.map(([c0, c1]) => {
      let [s, n] = [0, 0];
      for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) if (T[r][c] != null) (s += T[r][c]), n++;
      return n ? s / n : null;
    }));
    const was = D;
    D = { ...D, R, C, val: ave(D.val), tone: ave(D.tone), rows: a.map(([r]) => was.rows[r]), cols: b.map(([c]) => was.cols[c]), raw: ave(D.raw) };
    D.tip = (r, c) => meanTip(L, was.tip, D.raw[r][c], ...a[r], ...b[c]);
    L.note = L.lang === 'en' ? 'Averaged to fit' : 'Em médias, pra caber';
  }
  L.scale = { lo: L.fmt(D.lo), hi: L.fmt(D.hi), cuts: null };
  return D;
}
export const pack = (D, more) => {
  const t = new Float32Array(D.R * D.C * 4);
  for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) t.set([clamp(D.val[r][c] ?? 0, 0, 1), clamp(D.tone[r][c] ?? 0, 0, 1), D.val[r][c] == null ? 0 : 1, more ? more(r, c) : luck(r * 7 + c, 3)], (r * D.C + c) * 4);
  return t;
};
export const palOf = (L) => ((p) => (p.length > 1 ? p : [blend(p[0], '#888888', 0.6), p[0]]))(L.ramp.map((i) => L.colors[i]));
export const glow = (L) => L.o.glow ?? 1;
export const live = (L) => (L.t == null ? 0 : L.o.force ?? 1);
export const lit = (L, kind, B, D, q, more = {}) => L.push({ k: 'optic', kind, ...B, data: D.data || pack(D), nx: D.nx || D.C, ny: D.ny || D.R, q, t: L.t ?? 0, pal: palOf(L), o: 0, under: B.y < L.P.y - 1, ...more });
/** Nome das colunas embaixo e das linhas na esquerda. O desenho sangra até a borda direita. */
export function room(L, D, { left = true } = {}) {
  const k = kit(L);
  const { P } = L;
  const s = k.T * 0.92;
  const named = L.o.axis && D.cols.some(Boolean);
  const side = left && L.o.axis && D.rows.some(Boolean) ? Math.min(P.w * 0.24, Math.max(...D.rows.map((t) => k.wide(t, s, 600))) + s) : 0;
  const B = { x: P.x + side, y: P.y, w: P.w - side, h: P.h - (named ? s * 1.9 : 0) };
  // na capa a arte sangra em cima e dos lados
  if (L.bleed) {
    const z = L.bleed;
    const x = side || !left ? B.x : z.x;
    Object.assign(B, { x, w: z.x + z.w - x, y: z.y, h: (named ? P.y + P.h - s * 1.9 : z.y + z.h) - z.y });
  }
  return { k, s, named, side, B };
}
export function heads(L, D, { k, s, B }, spot = (c) => (c + 0.5) / D.C) {
  const wide = Math.max(...D.cols.map((t) => k.wide(t, s, 600))) + s * 0.8;
  const step = B.w / D.C;
  if (wide > step * 1.02 && D.C <= 60 && D.list) {
    // nomes que não cabem deitados: só os maiores aparecem
    const order = D.val[0].map((v, c) => [v ?? 0, c]).sort((a, b) => b[0] - a[0]);
    const put = [];
    for (const [, c] of order) {
      const w = k.wide(D.cols[c], s, 600);
      const x = clamp(B.x + spot(c) * B.w, B.x + w / 2, B.x + B.w - w / 2);
      if (put.some(([a, b]) => x - w / 2 < b + s && x + w / 2 > a - s)) continue;
      put.push([x - w / 2, x + w / 2]);
      k.text(x, B.y + B.h + s * 0.6, D.cols[c], { s, w: 600, al: 'c', b: 't' });
    }
    return;
  }
  const every = Math.max(1, Math.ceil(wide / step));
  D.cols.forEach((t, c) => {
    if (!t || c % every) return;
    const w = k.wide(t, s, 600);
    k.text(clamp(B.x + spot(c) * B.w, B.x + w / 2, B.x + B.w - w / 2), B.y + B.h + s * 0.6, t, { s, w: 600, al: 'c', b: 't' });
  });
}
export const touch = (L, B, D, box) => D.val.forEach((l, r) => l.forEach((v, c) => v != null && L.push({ k: 'rect', ...box(r, c), c: 'fg', see: 0, ghost: true, block: true, o: 0, tip: D.tip(r, c) })));

// ---- véus: uma cortina de luz por linha ------------------------------------------------
export function veils(L) {
  let D = fieldOf(L, { rows: 40, cols: 200 });
  if (!D) return L.no('num');
  const g = room(L, D, { left: false });
  const { k, s, B } = g;
  const names = L.o.axis && D.R > 1 && D.rows.some(Boolean);
  const own = D;
  if (D.R < 3) {
    // poucas linhas: cada uma ganha ecos cada vez mais macios
    const echo = Math.round(12 / D.R);
    const soft = (l, w) => l.map((_, i) => ((a) => { for (let d = -w; d <= w; d++) { const q = Math.exp(-((d / (w * 0.5 + 0.01)) ** 2)); (a[0] += (l[clamp(i + d, 0, l.length - 1)] ?? 0) * q), (a[1] += q); } return a[0] / a[1]; })([0, 0]));
    const make = (T) => T.flatMap((l) => Array.from({ length: echo }, (_, e) => (e ? soft(l, Math.max(1, Math.round((e * D.C) / 46))) : l.map((v) => v ?? 0))));
    D = { ...D, R: D.R * echo, val: make(D.val), tone: make(D.tone) };
  }
  const right = names ? Math.min(B.w * 0.24, Math.max(...D.rows.map((t) => k.wide(t, s, 700))) + s) : 0;
  const A = { ...B, w: Math.max(B.w * 0.3, B.w - right - (L.bleed && names ? (L.W - L.P.x - L.P.w) * 0.5 : 0)) };
  const spread = own.R < 3 ? 0.04 * (L.o.overlap ?? 1) : clamp(0.62 * (L.o.overlap ?? 1), 0, 0.85);
  const amp = (0.9 - spread) * (L.o.tall ?? 1);
  const x0 = L.bleed ? L.bleed.x : 0;
  lit(L, 'veils', { x: x0, y: A.y, w: A.x + A.w - x0, h: A.h }, { ...D, data: padded(D, A, x0), nx: D.C + padOf(D, A, x0), ny: D.R }, [spread, amp, (L.o.sheer ?? 1) * 0.9, 9 / Math.max(0.15, L.o.trail ?? 1), L.o.blur ?? 1, L.o.folds ?? 5, glow(L), D.R > 6 ? 0.45 : 0.7, 0.05, live(L)]);
  const n = D.R;
  const y = (r, v) => A.y + A.h * (1 - (0.05 + (1 - (n > 1 ? r / (n - 1) : 0.5)) * spread + v * amp));
  if (names) {
    // o nome fica onde a cortina acaba, sem encostar no vizinho
    const list = own.rows.map((t, r) => ({ t, y: y(own.R < 3 ? r * (n / own.R) : r, own.val[r].at(-1) ?? 0), v: own.val[r] })).sort((a, b) => a.y - b.y);
    const gap = s * 1.12;
    const skip = Math.max(1, Math.ceil((list.length * gap) / A.h));
    const show = list.filter((_, i) => i % skip === 0);
    for (let i = 1; i < show.length; i++) show[i].y = Math.max(show[i].y, show[i - 1].y + gap);
    for (let i = show.length - 1, low = A.y + A.h - s * 0.5; i >= 0; i--) (show[i].y = Math.min(show[i].y, low)), (low = show[i].y - gap);
    show.forEach((o) => k.text(A.x + A.w + s * 0.6, o.y, k.fit(o.t, right - s * 0.6, s, 700), { s, w: 700, b: 'm', c: 'fg' }));
  }
  if (g.named) heads(L, own, { ...g, B: A }, (c) => c / Math.max(1, own.C - 1));
  touch(L, A, own, (r, c) => ({ x: A.x + ((c - 0.5) / Math.max(1, own.C - 1)) * A.w, y: y(own.R < 3 ? r * (n / own.R) : r, own.val[r][c]) - 7 * L.u, w: A.w / own.C, h: 14 * L.u + (own.R < 6 ? A.h * 0.06 : 0) }));
}
// a cortina começa na borda do papel: o primeiro valor é esticado pra trás
const padOf = (D, A, x0) => Math.round(((D.C - 1) * (A.x - x0)) / A.w);
function padded(D, A, x0) {
  const p = padOf(D, A, x0);
  const w = D.C + p;
  const t = new Float32Array(D.R * w * 4);
  for (let r = 0; r < D.R; r++) for (let c = 0; c < w; c++) ((i) => t.set([clamp(D.val[r][i] ?? 0, 0, 1), clamp(D.tone[r][i] ?? 0, 0, 1), 1, 0], (r * w + c) * 4))(Math.max(0, c - p));
  return t;
}

// ---- vidro canelado ---------------------------------------------------------------------
export function glass(L) {
  const D = fieldOf(L, { rows: Math.max(2, Math.floor(L.P.h / (54 * L.u))), cols: 120 });
  if (!D) return L.no('num');
  const g = room(L, D);
  const { k, s, B } = g;
  const flutes = clamp(Math.round(B.w / (L.cell * 1.7)), 6, 160);
  lit(L, 'glass', B, D, [flutes, 0.85 * (L.o.bend ?? 1), L.o.shine ?? 1, 0, L.o.blur ?? 1, L.o.split ?? 1, glow(L), 0, 0, live(L)]);
  if (g.side) D.rows.forEach((t, r) => k.text(B.x - s * 0.6, B.y + ((r + 0.5) * B.h) / D.R, k.fit(t, g.side - s * 0.6, s, 600), { s, w: 600, al: 'r', b: 'm' }));
  if (g.named) heads(L, D, g, (c) => c / Math.max(1, D.C - 1));
  touch(L, B, D, (r, c) => ({ x: B.x + ((c - 0.5) / Math.max(1, D.C - 1)) * B.w, y: B.y + (r * B.h) / D.R, w: B.w / D.C, h: B.h / D.R }));
}

// ---- gotas ------------------------------------------------------------------------------
export function drops(L) {
  const f = oneOf(L, { top: Math.min(56, L.o.top || 56), sort: 'down' });
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  if (!v.some(Boolean)) return L.no('positive');
  const k = kit(L);
  const { P } = L;
  const B = L.bleed ? { ...L.bleed } : { x: 0, y: P.y, w: L.W, h: L.H - P.y - (L.H - P.y - P.h) * 0.9 };
  const hi = Math.max(...v);
  const list = v.map((x, i) => ({ i, x, r: Math.sqrt(x / hi) + 0.045 })).filter((d) => d.x > 0);
  const pos = packed(list.map((d) => d.r * 1.03), P.w / P.h);
  let b = [1e9, 1e9, -1e9, -1e9];
  pos.forEach((c) => (b = [Math.min(b[0], c.x - c.r), Math.min(b[1], c.y - c.r), Math.max(b[2], c.x + c.r), Math.max(b[3], c.y + c.r)]));
  const z = Math.min(P.w / (b[2] - b[0]), P.h / (b[3] - b[1])) * 0.93;
  const groups = f.groups && f.groupNames.length > 1 ? f.groupNames : null;
  const n = list.length;
  const spin = L.t == null ? null : L.t * Math.PI * 2;
  const at = pos.map((c, j) => {
    const w = spin == null ? 0 : c.r * z * 0.09 * (L.o.force ?? 1);
    return [P.x + P.w / 2 + (c.x - (b[0] + b[2]) / 2) * z + w * Math.cos(spin + j * 2.4), P.y + P.h / 2 + (c.y - (b[1] + b[3]) / 2) * z + w * Math.sin(spin + j * 1.7), list[j].r * z];
  });
  const data = new Float32Array(n * 4);
  const tone = (j) => (groups && L.o.colorBy !== 'value' ? (groups.indexOf(f.groups[list[j].i]) + 0.5) / groups.length : n > 1 ? 1 - j / (n - 1) : 1);
  at.forEach(([x, y, r], j) => data.set([(x - B.x - B.w / 2) / B.h, -(y - B.y - B.h / 2) / B.h, r / B.h, tone(j)], j * 4));
  const wall = { bands: 0, slant: 1, rings: 2 }[L.o.wall ?? 'bands'] ?? 0;
  lit(L, 'drops', B, { data, nx: n, ny: 1 }, [B.h / Math.max(6 * L.u, L.cell * 1.5 * L.u), L.o.bend ?? 1, L.o.tint ?? 1, wall, 0, L.o.split ?? 1, glow(L), 3.2 / Math.max(0.35, L.o.melt ?? 1), L.o.values ? 1 : 0, live(L)]);
  at.forEach(([x, y, r], j) => {
    const { i } = list[j];
    const t = f.names[i];
    L.push({ k: 'dot', x, y, r: r * 0.96, c: 'fg', see: 0, ghost: true, o: 0, tip: [t, f.groups?.[i] || '', L.fmt(f.series[0].vals[i])] });
    // nome comprido quebra em duas linhas
    const words = String(t).split(' ');
    const half = words.length > 1 && t.length > 8 ? words.reduce((b, _, z) => ((a, c) => (Math.max(a.length, c.length) < Math.max(b[0].length, b[1].length) ? [a, c] : b))(words.slice(0, z).join(' '), words.slice(z).join(' ')), [t, '']) : [t, ''];
    const s = Math.min(k.T * 1.7, (r * 1.2) / Math.max(3.2, Math.max(half[0].length, half[1].length) * 0.56));
    if (!L.o.values || s < 9.5 * L.u) return;
    const two = r > s * 1.9;
    if (half[0] && half[1]) k.text(x, y - s * 0.98, half[0], { al: 'c', b: 'b', s, w: 700, c: 'fg' }), k.text(x, y - s * 0.02, half[1], { al: 'c', b: two ? 'b' : 't', s, w: 700, c: 'fg' });
    else k.text(x, y - (two ? s * 0.05 : 0), t, { al: 'c', b: two ? 'b' : 'm', s, w: 700, c: 'fg' });
    if (two) k.text(x, y + s * 0.12, L.fmt(f.series[0].vals[i]), { al: 'c', b: 't', s: s * 0.86, w: 500, c: 'fg' });
  });
}

// ---- acrílico: a cidade transparente ----------------------------------------------------
export function crystal(L) {
  let D = fieldOf(L, { rows: 44, cols: 60 });
  if (!D) return L.no('num');
  const k = kit(L);
  const { P } = L;
  if (D.list && D.C > 5) {
    // lista: arruma em quadra, do maior pro menor
    const n = D.C;
    const c = Math.ceil(Math.sqrt(n * 1.25));
    const r = Math.ceil(n / c);
    const by = D.val[0].map((v, i) => i).sort((a, b) => (D.val[0][b] ?? 0) - (D.val[0][a] ?? 0));
    const was = D;
    const get = (y, x) => by[y * c + x];
    const fill = (T) => Array.from({ length: r }, (_, y) => Array.from({ length: c }, (_, x) => (get(y, x) == null ? null : was[T][0][get(y, x)])));
    D = { ...D, R: r, C: c, rows: Array(r).fill(''), cols: Array(c).fill(''), val: fill('val'), tone: fill('tone'), tip: (y, x) => was.tip(0, get(y, x)), name: (y, x) => was.cols[get(y, x)] };
  }
  // tabela comprida fica com a planta mais quadrada: cada linha engrossa
  const fat = clamp(Math.round(D.C / D.R / 2.2), 1, 8);
  const [gx, gy] = [D.C, D.R * fat];
  const a = ((L.o.spin ?? 35) + (L.t == null || !L.o.orbit ? 0 : 360 * L.t)) * RAD;
  const e = clamp(L.o.lean ?? 34, 5, 89) * RAD;
  const tall = Math.max(gx, gy) * 0.42 * (L.o.tall ?? 1) + 0.05;
  const [ca, sa, ce, se] = [Math.cos(a), Math.sin(a), Math.cos(e), Math.sin(e)];
  // a mesma câmera do optics.js: x pra direita, y pra cima
  const eye = (x, y, z) => [x * ca - y * sa, (x * sa + y * ca) * -se * -1 * -1 + z * ce];
  const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j]) => [0, tall].map((z) => eye((i * gx) / 2, (j * gy) / 2, z)));
  const [x0, x1, y0, y1] = [Math.min(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[1]))];
  const B = L.bleed ? { ...L.bleed } : { x: 0, y: P.y, w: L.W, h: L.H - P.y };
  const pad = L.o.axis ? 0.9 : 0.98;
  const view = Math.max((x1 - x0) / ((P.w * pad) / B.h), (y1 - y0) / ((P.h * pad) / B.h));
  const mid = [(x0 + x1) / 2, (y0 + y1) / 2 + ((P.y + P.h / 2 - (B.y + B.h / 2)) / B.h) * view];
  const data = new Float32Array(gx * gy * 4);
  for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) ((r) => data.set([clamp(D.val[r][x] ?? 0, 0, 1), clamp(D.tone[r][x] ?? 0, 0, 1), D.val[r][x] == null ? 0 : 1, luck(r * 7 + x, 3)], (y * gx + x) * 4))(Math.floor(y / fat));
  lit(L, 'crystal', B, { data, nx: gx, ny: gy }, [a, e, view, mid[0], mid[1], tall, clamp(L.o.gap ?? 0.25, 0, 0.9), (1.15 / (L.o.sheer ?? 1)) * (12 / Math.max(gx, gy)) ** 0.5, glow(L), live(L), clamp(0.55 / (L.o.sheer ?? 1), 0.1, 0.95)]);
  const put = (x, y, z) => ((c) => [B.x + B.w / 2 + ((c[0] - mid[0]) / view) * B.h, B.y + B.h / 2 - ((c[1] - mid[1]) / view) * B.h])(eye(x, y, z));
  const top = [];
  D.val.forEach((l, r) => l.forEach((v, c) => {
    if (v == null) return;
    const p = put(c + 0.5 - gx / 2, (r + 0.5) * fat - gy / 2, Math.max(0.03, v * tall));
    const w = (B.h / view) * 0.5;
    L.push({ k: 'dot', x: p[0], y: p[1], r: Math.max(4 * L.u, w), c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) });
    if (D.name) top.push({ v, p, t: D.name(r, c), n: D.tip(r, c)[2] });
  }));
  const s = k.T * 0.92;
  if (L.o.axis) {
    // os nomes correm no chão, nas duas beiradas que estão na frente
    const fy = put(0, -gy / 2, 0)[1] > put(0, gy / 2, 0)[1] ? -1 : 1;
    const fx = put(-gx / 2, 0, 0)[1] > put(gx / 2, 0, 0)[1] ? -1 : 1;
    const run = (names, spot) => {
      if (!names.some(Boolean)) return;
      const [p, q] = [spot(0), spot(names.length - 1)];
      const step = Math.hypot(q[0] - p[0], (q[1] - p[1]) * 1.6) / Math.max(1, names.length - 1) || 1;
      const flat = Math.abs(q[1] - p[1]) < Math.abs(q[0] - p[0]) * 0.18;
      const every = Math.ceil((flat ? Math.max(...names.map((t) => k.wide(t, s, 600))) + s : s * 1.5) / step);
      const right = (p[0] + q[0]) / 2 > put(0, 0, 0)[0];
      names.forEach((t, i) => t && i % every === 0 && ((g) => k.text(g[0], g[1], t, { s, w: 600, al: flat ? 'c' : right ? 'l' : 'r', b: 't', halo: true }))(spot(i)));
    };
    run(D.cols, (c) => put(c + 0.5 - gx / 2, fy * (gy / 2 + 0.5), 0));
    run(D.rows, (r) => put(fx * (gx / 2 + 0.5), (r + 0.5) * fat - gy / 2, 0));
  }
  if (L.o.values && top.length) {
    const used = [];
    for (const o of top.sort((m, n) => n.v - m.v).slice(0, L.o.top || 8)) {
      const w = Math.max(k.wide(o.t, s, 700), k.wide(o.n, s, 500));
      const box = [o.p[0] - w / 2, o.p[1] - s * 3, o.p[0] + w / 2, o.p[1] - s * 0.6];
      if (used.some((m) => box[0] < m[2] && box[2] > m[0] && box[1] < m[3] && box[3] > m[1])) continue;
      used.push(box);
      k.text(o.p[0], o.p[1] - s * 1.8, o.t, { s, w: 700, al: 'c', b: 'b', c: 'fg', halo: true });
      k.text(o.p[0], o.p[1] - s * 1.7, o.n, { s, w: 500, al: 'c', b: 't', c: 'fg', halo: true });
    }
  }
}

// ---- película e interferência -----------------------------------------------------------
const sheet = (kind, q) => (L) => {
  const D = fieldOf(L, { rows: 90, cols: 120 });
  if (!D) return L.no('num');
  let F = D;
  if (D.R < 3) {
    // uma linha só não faz relevo: ela se repete, cada vez mais fraca
    const n = 9;
    F = { ...D, R: D.R * n, val: (D.list ? D.tone : D.val).flatMap((l) => Array.from({ length: n }, (_, i) => l.map((v) => (v ?? 0) * Math.sin(((i + 0.5) / n) * Math.PI)))), tone: D.tone.flatMap((l) => Array.from({ length: n }, () => l)) };
  }
  const g = room(L, D);
  const { k, s, B } = g;
  lit(L, kind, B, { ...F, data: pack(F) }, q(L, B));
  if (g.side) {
    const every = Math.ceil((s * 1.2) / (B.h / D.R));
    D.rows.forEach((t, r) => r % every === 0 && k.text(B.x - s * 0.6, B.y + ((r + 0.5) * B.h) / D.R, k.fit(t, g.side - s * 0.6, s, 600), { s, w: 600, al: 'r', b: 'm' }));
  }
  if (g.named) heads(L, D, g);
  touch(L, B, D, (r, c) => ({ x: B.x + (c * B.w) / D.C, y: B.y + (r * B.h) / D.R, w: B.w / D.C, h: B.h / D.R }));
};
export const film = sheet('film', (L) => [L.o.bands ?? 5, L.o.bend ?? 1, (L.o.split ?? 1) * 0.5, L.o.rills ?? 4, 0, L.o.split ?? 1, glow(L), 0, 0, live(L)]);
export const moire = sheet('moire', (L, B) => [B.h / Math.max(5 * L.u, L.cell * 0.85), (L.o.spin ?? 0) * RAD, 9 * (L.o.bend ?? 1), { bands: 0, rings: 1, slant: 2 }[L.o.wall ?? 'bands'] ?? 0, L.o.blur ?? 0, L.o.split ?? 1, L.o.weight ?? 1, 0, 0, live(L)]);
