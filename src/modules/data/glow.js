// Segunda leva de peças de luz. A conta fica no optics-more.js; aqui o dado vira
// lugar, tamanho e cor, e ganha nome e dica.
import { kit, packed } from './layouts.js';
import { oneOf, luck, meanTip } from './art.js';
import { fieldOf, room, heads, touch, lit, pack, glow, live, palOf } from './light.js';
import { gather, fresh } from './swarm.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const GOLD = Math.PI * (3 - Math.sqrt(5));
export const STRANDS = ['fan', 'fur', 'burst', 'river', 'knot'];
export const frameOf = (L) => (L.bleed ? { ...L.bleed } : { x: 0, y: L.P.y, w: L.W, h: L.H - L.P.y });
const kept = new WeakMap();
const once = (L, key, make) => {
  if (!kept.has(L.table)) kept.set(L.table, new Map());
  const box = kept.get(L.table);
  if (!box.has(key)) box.size > 8 && box.clear(), box.set(key, make());
  return box.get(key);
};
export const turn = (D) => ({ ...D, R: D.C, C: D.R, rows: D.cols, cols: D.rows, val: D.cols.map((_, c) => D.val.map((l) => l[c])), tone: D.cols.map((_, c) => D.tone.map((l) => l[c])), raw: D.cols.map((_, c) => D.raw.map((l) => l[c])), tip: (r, c) => D.tip(c, r) });
/** Lista de itens com valor, nome e grupo: do maior pro menor. Tabela vira um item por valor. */
export function items(L, most) {
  const { f, all, C } = gather(L);
  if (!all.length) return null;
  let list;
  if (C < 2) {
    const o = oneOf(L, { top: Math.min(most, L.o.top || most), sort: ['up', 'az', 'none'].includes(L.o.sort) ? L.o.sort : 'down' });
    const gs = o.groups && o.groupNames.length > 1 && L.o.colorBy !== 'value' ? o.groupNames : null;
    list = o.series[0].vals.map((v, i) => ({ v: v ?? 0, t: o.names[i], g: gs ? (gs.indexOf(o.groups[i]) + 0.5) / gs.length : null, tip: [o.names[i], o.groups?.[i] || '', L.fmt(v)] }));
  } else {
    // com colunas, cada item é a soma da linha
    let o = f.names.map((n, r) => ({ v: f.series.reduce((s, x) => s + (x.vals[r] || 0), 0), t: L.day(String(n)), g: null }));
    // nome é gente, loja, lugar: média de dois vizinhos mentiria. Ficam os maiores, com o número certo
    if (o.length > most && f.dated) o = null;
    else if (o.length > most) {
      L.note = L.lang === 'en' ? `Highest ${most} of ${o.length}` : `${most} maiores de ${o.length}`;
      const keep = new Set([...o].sort((a, b) => b.v - a.v).slice(0, most));
      o = o.filter((d) => keep.has(d));
    }
    if (o) list = o.map((d) => ({ ...d, tip: [d.t, '', L.fmt(d.v)] }));
    else {
      const by = f.names.length / most;
      list = Array.from({ length: most }, (_, i) => ((a, b) => ({ v: all.filter((d) => d.r >= a && d.r < b).reduce((s, d) => s + d.v, 0) / Math.max(1, b - a), t: L.day(String(f.names[a])), g: null }))(Math.floor(i * by), Math.floor((i + 1) * by)));
      list.forEach((d) => (d.tip = [d.t, '', L.fmt(d.v)]));
      L.note = L.lang === 'en' ? 'Averaged to fit' : 'Em médias, pra caber';
    }
    if (L.o.sort === 'up') list.sort((a, b) => a.v - b.v);
    else if (L.o.sort === 'az') list.sort((a, b) => String(a.t).localeCompare(String(b.t)));
    else if (L.o.sort !== 'none' && !f.dated) list.sort((a, b) => b.v - a.v);
  }
  const rank = list.map((d) => d.v).sort((a, b) => a - b);
  const [lo, hi] = [Math.min(0, rank[0]), rank.at(-1)];
  list.forEach((d) => ((d.q = hi > lo ? (d.v - lo) / (hi - lo) : 1), (d.tone = d.g ?? (list.length > 1 ? rank.indexOf(d.v) / (list.length - 1) : 1))));
  return list;
}
export const label = (L, k, x, y, d, s, more) => {
  if (!L.o.values || s < 9.5 * L.u) return;
  const t = d.lines || [d.t];
  t.forEach((l, i) => k.text(x, y - (t.length - 1 - i) * s * 1.02, l, { al: 'c', b: 'b', s, w: 700, c: 'fg', halo: true, ...more }));
  k.text(x, y + s * 0.08, d.tip[2], { al: 'c', b: 't', s: s * 0.86, w: 500, c: 'fg', halo: true, ...more });
};

export function iris(L) {
  let D = fieldOf(L, { rows: 366, cols: 366 });
  if (!D) return L.no('num');
  if (D.R > D.C * 1.5) D = turn(D);
  if (D.R > 24) {
    const by = D.R / 24;
    const was = D;
    const mid = (T) => Array.from({ length: 24 }, (_, i) => was.val[0].map((_, c) => ((a, b) => { let s = 0; for (let r = a; r < b; r++) s += T[r][c] ?? 0; return s / (b - a); })(Math.floor(i * by), Math.max(Math.floor(i * by) + 1, Math.floor((i + 1) * by)))));
    D = { ...D, R: 24, val: mid(was.val), tone: mid(was.tone), rows: Array.from({ length: 24 }, (_, i) => was.rows[Math.floor(i * by)]), raw: mid(was.raw) };
    D.tip = (r, c) => meanTip(L, was.tip, D.raw[r][c], Math.floor(r * by), Math.max(Math.floor(r * by) + 1, Math.floor((r + 1) * by)), c, c + 1);
    L.note = L.lang === 'en' ? 'Averaged to fit' : 'Em médias, pra caber';
  }
  const { P } = L;
  const k = kit(L);
  const s = k.T * 0.92;
  const B = frameOf(L);
  const R0 = 0.17 * (0.4 + (L.o.hole ?? 0.6));
  const deep = D.R > 1 ? 0.17 : 0;
  const len = (0.5 - R0 - deep) * (L.o.tall ?? 1);
  const flat = Math.sin(clamp(L.o.lean ?? 90, 8, 90) * RAD);
  const named = L.o.axis && D.cols.some(Boolean);
  const zoom = Math.min(P.w, P.h / flat) * (named ? 0.88 : 0.98) * (L.o.zoom ?? 1);
  const [cx, cy] = [P.x + P.w / 2 + (L.o.panX || 0) * P.w, P.y + P.h / 2 + (L.o.panY || 0) * P.h];
  const spin = (L.o.spin || 0) / 360 + (L.t != null && L.o.orbit ? L.t : 0);
  lit(L, 'iris', B, D, [zoom / B.h, R0, (L.o.bend ?? 0) * 0.5, deep, L.o.folds ?? 5, len, glow(L), (cx - B.x) / B.w * (B.w / B.h) - B.w / B.h / 2, 0.5 - (cy - B.y) / B.h, live(L), flat, 0.5 / D.C - spin + 1, (D.R > 6 ? 0.8 : 1) / Math.max(0.4, L.o.sheer ?? 1)]);
  const at = (c, r) => ((a) => [cx + Math.sin(a) * r * zoom, cy - Math.cos(a) * r * zoom * flat])((c / D.C + spin) * TAU);
  D.val.forEach((l, r) => l.forEach((v, c) => {
    if (v == null) return;
    const p = at(c, R0 + ((r + 0.5) / D.R) * deep + len * v * 0.9);
    L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) });
  }));
  if (!named) return;
  const wide = Math.max(...D.cols.map((t) => k.wide(t, s, 600))) + s;
  const every = Math.max(1, Math.ceil((D.C * Math.max(wide * 0.8, s * 2)) / (TAU * 0.5 * zoom)));
  D.cols.forEach((t, c) => t && c % every === 0 && c <= D.C - every * 0.6 && ((p) => k.text(p[0], p[1], t, { s, w: 600, al: 'c', b: 'm', halo: true }))(at(c, 0.5 + 0.02 + (Math.abs(Math.sin((c / D.C + spin) * TAU)) * wide * 0.42 + s * 0.5) / zoom)));
}

export function petals(L) {
  const list = items(L, 90);
  if (!list) return L.no('num');
  const { P } = L;
  const k = kit(L);
  const B = frameOf(L);
  const n = list.length;
  const flat = Math.sin(clamp(L.o.lean ?? 90, 8, 90) * RAD);
  const spin = (L.o.spin || 0) * RAD + (L.t != null && L.o.orbit ? TAU * L.t : 0);
  // na ordem do girassol, nenhuma pétala cai em cima da vizinha de tamanho
  const step = L.o.order === 'around' ? TAU / n : GOLD;
  const data = new Float32Array(n * 4);
  list.forEach((d, i) => ((d.a = i * step + spin), (d.r = 0.49 * (0.16 + 0.84 * Math.sqrt(Math.max(0, d.q)))), data.set([d.a, d.r, d.tone, luck(i, 3)], i * 4)));
  const bend = (L.o.bend ?? 0.4) * 1.6;
  // a flor cresce até encostar na margem, mesmo torta (girando, vale o maior raio)
  let bx = [1e9, -1e9, 1e9, -1e9];
  for (const d of list) for (const r of [0, 0.7, 1]) ((a) => (bx = [Math.min(bx[0], Math.sin(a) * d.r * r), Math.max(bx[1], Math.sin(a) * d.r * r), Math.min(bx[2], -Math.cos(a) * d.r * r * flat), Math.max(bx[3], -Math.cos(a) * d.r * r * flat)]))(d.a + bend * (r - 0.4));
  if (L.o.orbit) bx = [-0.49, 0.49, -0.49 * flat, 0.49 * flat];
  const zoom = Math.min(P.w / (bx[1] - bx[0]), P.h / (bx[3] - bx[2])) * 0.96 * (L.o.zoom ?? 1);
  const [cx, cy] = [P.x + P.w / 2 - ((bx[0] + bx[1]) / 2) * zoom + (L.o.panX || 0) * P.w, P.y + P.h / 2 - ((bx[2] + bx[3]) / 2) * zoom + (L.o.panY || 0) * P.h];
  lit(L, 'petals', B, { data, nx: n, ny: 1 }, [zoom / B.h, bend, 0.17 * (L.o.weight ?? 1), L.o.rills ?? 18, L.o.sheer ?? 1, L.o.shine ?? 1, glow(L), (cx - B.x - B.w / 2) / B.h, 0.5 - (cy - B.y) / B.h, live(L), flat, Math.min(1, (26 / n) ** 0.75)]);
  const used = [];
  list.forEach((d, i) => {
    const at = (r) => ((a) => [cx + Math.sin(a) * d.r * r * zoom, cy - Math.cos(a) * d.r * r * zoom * flat])(d.a + bend * (r - 0.4));
    const p = at(0.8);
    L.push({ k: 'dot', x: p[0], y: p[1], r: d.r * zoom * 0.09, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip });
    if (i > (L.o.top || 14)) return;
    const s = k.T * 0.95;
    const w = Math.max(k.wide(d.t, s, 700), k.wide(d.tip[2], s, 500)) / 2;
    const e = at(0.86);
    const x = clamp(e[0], P.x + w, P.x + P.w - w);
    if (used.some((b) => Math.abs(b[0] - x) < b[2] + w + s * 0.4 && Math.abs(b[1] - e[1]) < s * 2.4)) return;
    used.push([x, e[1], w]);
    label(L, k, x, e[1], d, s);
  });
}

export function spectra(L) {
  let D = fieldOf(L, { rows: 60, cols: 240 });
  if (!D) return L.no('num');
  const g = room(L, D);
  const { k, s, B } = g;
  lit(L, 'spectra', B, D, [0, 0.16 * (L.o.bend ?? 1), L.o.weight ?? 1, clamp(L.o.gap ?? 0.2, 0, 0.9), L.o.blur ?? 0.4, L.o.split ?? 1, glow(L), 0, 0, live(L)]);
  if (g.side) {
    const every = Math.ceil((s * 1.2) / (B.h / D.R));
    D.rows.forEach((t, r) => r % every === 0 && k.text(B.x - s * 0.6, B.y + ((r + 0.5) * B.h) / D.R, k.fit(t, g.side - s * 0.6, s, 600), { s, w: 600, al: 'r', b: 'm' }));
  }
  if (g.named) heads(L, D, g);
  touch(L, B, D, (r, c) => ({ x: B.x + (c * B.w) / D.C, y: B.y + (r * B.h) / D.R, w: B.w / D.C, h: B.h / D.R }));
}

export function chrome(L) {
  let D = fieldOf(L, { rows: 40, cols: 60 });
  if (!D) return L.no('num');
  let F = D;
  if (D.R < 3) {
    const n = 9;
    F = { ...D, R: D.R * n, val: (D.list ? D.tone : D.val).flatMap((l) => Array.from({ length: n }, (_, i) => l.map((v) => (v ?? 0) * Math.sin(((i + 0.5) / n) * Math.PI)))), tone: D.tone.flatMap((l) => Array.from({ length: n }, () => l)) };
  }
  const g = room(L, D);
  lit(L, 'chrome', g.B, { ...F, data: pack(F) }, [(L.o.bands ?? 5) * 0.42, L.o.bend ?? 1, 2.4 * (L.o.tall ?? 1), L.o.tidyless ?? L.o.melt ?? 1, 0, L.o.split ?? 1, glow(L), 0, 0, live(L)]);
  if (g.side) {
    const every = Math.ceil((g.s * 1.2) / (g.B.h / D.R));
    D.rows.forEach((t, r) => r % every === 0 && g.k.text(g.B.x - g.s * 0.6, g.B.y + ((r + 0.5) * g.B.h) / D.R, g.k.fit(t, g.side - g.s * 0.6, g.s, 600), { s: g.s, w: 600, al: 'r', b: 'm' }));
  }
  if (g.named) heads(L, D, g);
  touch(L, g.B, D, (r, c) => ({ x: g.B.x + (c * g.B.w) / D.C, y: g.B.y + (r * g.B.h) / D.R, w: g.B.w / D.C, h: g.B.h / D.R }));
}

/** Bolas arrumadas na página: centro e raio de cada item, já em papel. */
export function balls(L, list, { gap = 1.02, base = 0.05, full = 0.97 } = {}) {
  const { P } = L;
  const rs = list.map((d) => Math.sqrt(Math.max(0, d.q)) + base);
  const pos = packed(rs.map((r) => r * gap), P.w / P.h);
  let b = [1e9, 1e9, -1e9, -1e9];
  pos.forEach((c) => (b = [Math.min(b[0], c.x - c.r), Math.min(b[1], c.y - c.r), Math.max(b[2], c.x + c.r), Math.max(b[3], c.y + c.r)]));
  const z = Math.min(P.w / (b[2] - b[0]), P.h / (b[3] - b[1])) * full * (L.o.zoom ?? 1);
  return pos.map((c, i) => [P.x + P.w / 2 + (c.x - (b[0] + b[2]) / 2) * z, P.y + P.h / 2 + (c.y - (b[1] + b[3]) / 2) * z, rs[i] * z]);
}
/** Quebra um nome em n linhas parecidas de tamanho. */
const broken = (t, n) => {
  const w = t.split(/\s+/).filter(Boolean);
  if (n < 2 || w.length < 2) return [t];
  const out = [''];
  for (const x of w) out.at(-1) && out.at(-1).length + x.length / 2 > t.length / n && out.length < n ? out.push(x) : (out[out.length - 1] += (out.at(-1) ? ' ' : '') + x);
  return out;
};
export const spots = (L, list, at, B) => {
  const data = new Float32Array(list.length * 4);
  at.forEach(([x, y, r], j) => data.set([(x - B.x - B.w / 2) / B.h, -(y - B.y - B.h / 2) / B.h, r / B.h, clamp(list[j].tone, 0, 1)], j * 4));
  return data;
};
export const named = (L, k, list, at, more) => at.forEach(([x, y, r], j) => {
  const d = list[j];
  L.push({ k: 'dot', x, y, r: r * 0.96, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip });
  // nome comprido quebra em até três linhas, no tamanho que ficar maior
  const [lines, s] = [1, 2, 3].map((n) => broken(String(d.t), n)).map((l) => [l, Math.min(k.T * 1.7, (r * (1.45 - 0.12 * (l.length - 1))) / Math.max(3.2, Math.max(...l.map((w) => w.length)) * 0.56), (r * 1.5) / (l.length + 1))]).sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0];
  label(L, k, x, y + (lines.length - 1) * s * 0.5, { ...d, lines }, s, more);
});
export function cells(L) {
  const list = items(L, 90)?.filter((d) => d.q > 0);
  if (!list?.length) return L.no('positive');
  const k = kit(L);
  const B = frameOf(L);
  // bem apertadas: a parede de uma é a parede da outra
  const at = balls(L, list, { gap: 0.9, base: 0.09, full: 0.93 });
  lit(L, 'cells', B, { data: spots(L, list, at, B), nx: list.length, ny: 1 }, [1 + 10 * (L.o.gap ?? 0.15), L.o.bend ?? 1, L.o.tint ?? 1, L.o.blur ?? 0.4, Math.max(1, (L.cell / 26) * 2.4 * L.u * (L.scaleHint || 1)), L.o.shine ?? 1, glow(L), 0, 0, live(L)]);
  named(L, k, list, at);
}
export function smoke(L) {
  const list = items(L, 60)?.filter((d) => d.q > 0);
  if (!list?.length) return L.no('positive');
  const k = kit(L);
  const B = frameOf(L);
  const at = balls(L, list, { gap: 0.82, full: 0.88 });
  lit(L, 'smoke', B, { data: spots(L, list, at.map(([x, y, r]) => [x, y, r * 1.12]), B), nx: list.length, ny: 1 }, [L.o.bend ?? 1, 3.4 * (L.o.zoomIn ? 1 : 1) * (L.cell ? 26 / Math.max(10, L.cell) : 1) ** 0.5, L.o.sheer ?? 1, L.o.blur ?? 0.7, 0, L.o.shine ?? 1, glow(L), 0, 0, live(L)]);
  named(L, k, list, at);
}
export function silk(L) {
  let D = fieldOf(L, { rows: 56, cols: 120 });
  if (!D) return L.no('num');
  // lista: uma fita pra cada item
  if (D.R < 2) D = turn(D.C > 56 ? fieldOf(L, { rows: 1, cols: 56 }) : D);
  const g = room(L, D);
  const { k, s, B } = g;
  lit(L, 'silk', B, D, [0.86, (L.o.bend ?? 1) * (6 / Math.max(6, D.R)) ** 0.35, (L.o.folds ?? 5) * 0.5, 1.6, 1.15 * (L.o.weight ?? 1), Math.round((L.o.rills ?? 14) * 1), glow(L), (L.o.blur ?? 0.4), clamp(L.o.sheer != null ? 1.4 - L.o.sheer * 0.5 : 0.9, 0.1, 1), live(L)]);
  const y = (r) => B.y + B.h * (0.5 + ((r + 0.5) / D.R - 0.5) * 0.86);
  if (g.side) {
    const every = Math.ceil((s * 1.2) / ((B.h * 0.86) / D.R));
    D.rows.forEach((t, r) => r % every === 0 && k.text(B.x - s * 0.6, y(r), k.fit(t, g.side - s * 0.6, s, 600), { s, w: 600, al: 'r', b: 'm' }));
  }
  if (g.named) heads(L, D, g, (c) => c / Math.max(1, D.C - 1));
  touch(L, B, D, (r, c) => ({ x: B.x + ((c - 0.5) / Math.max(1, D.C - 1)) * B.w, y: y(r - 0.5), w: B.w / Math.max(1, D.C - 1), h: (B.h * 0.86) / D.R }));
}

export function range(L) {
  const D = fieldOf(L, { rows: 120, cols: 160 });
  if (!D) return L.no('num');
  let S = D;
  if (D.R < 3) S = { ...D, R: D.R * 9, val: (D.list ? D.tone : D.val).flatMap((l) => Array.from({ length: 9 }, (_, i) => l.map((v) => (v ?? 0) * Math.sin(((i + 0.5) / 9) * Math.PI)))) };
  const { P } = L;
  // a serra é alisada uma vez só: a placa anda por ela muitas vezes por ponto
  const [gx, gy] = [clamp(S.C * 4, 80, 220), clamp(S.R * 4, 80, 180)];
  const data = once(L, `range${gx}x${gy}|${JSON.stringify([L.o.agg, L.lang, S.R, S.C, S.lo, S.hi])}`, () => {
    const t = new Float32Array(gx * gy * 4);
    const w3 = (f) => ((s) => [s * s * s, 3 * f ** 3 - 6 * f * f + 4, 3 * s ** 3 - 6 * s * s + 4, f ** 3].map((v) => v / 6))(1 - f);
    const get = (r, c) => S.val[clamp(r, 0, S.R - 1)][clamp(c, 0, S.C - 1)] ?? 0;
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) {
      const [u, v] = [((x + 0.5) / gx) * S.C - 0.5, ((y + 0.5) / gy) * S.R - 0.5];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [w3(u - i), w3(v - j)];
      let z = 0;
      for (let m = 0; m < 4; m++) for (let n = 0; n < 4; n++) z += get(j + m - 1, i + n - 1) * a[n] * b[m];
      t[(y * gx + x) * 4] = z;
    }
    return t;
  });
  const [hx, hy] = [1, clamp((S.R / S.C) ** 0.5, 0.6, 1.15)];
  const a = ((L.o.spin ?? 32) + (L.t == null || !L.o.orbit ? 0 : 360 * L.t)) * RAD;
  const e = clamp(L.o.lean ?? 32, 6, 89) * RAD;
  const tall = 0.62 * (L.o.tall ?? 1) + 0.01;
  const [ca, sa, ce, se] = [Math.cos(a), Math.sin(a), Math.cos(e), Math.sin(e)];
  const eye = (x, y, z) => [x * ca - y * sa, (x * sa + y * ca) * -se * -1 * -1 + z * ce];
  const reach = L.o.orbit ? [[-1.42, -1.42], [1.42, -1.42], [1.42, 1.42], [-1.42, 1.42]].map(([i, j]) => [i * 0.75, j * 0.75]) : [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
  const cs = reach.flatMap(([i, j]) => [0, tall].map((z) => eye(i, j, z)));
  const [x0, x1, y0, y1] = [Math.min(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[1]))];
  const B = frameOf(L);
  const view = Math.max((x1 - x0) / (P.w / B.h), (y1 - y0) / (P.h / B.h)) / (1.02 * (L.o.zoom ?? 1));
  const mid = [(x0 + x1) / 2 + ((B.x + B.w / 2 - (P.x + P.w / 2 + (L.o.panX || 0) * P.w)) / B.h) * view, (y0 + y1) / 2 + ((P.y + P.h / 2 + (L.o.panY || 0) * P.h - (B.y + B.h / 2)) / B.h) * view];
  const style = { bands: 0, slant: 1, rings: 2 }[L.o.wall ?? 'bands'] ?? 0;
  lit(L, 'range', B, { data, nx: gx, ny: gy }, [a, e, view, mid[0], mid[1], tall, glow(L), hx, hy, live(L), Math.max(3, L.o.rills ?? 18), style, L.o.weight ?? 1, L.o.shine ?? 1, L.o.sheer ?? 1]);
  const put = (x, y, z) => ((c) => [B.x + B.w / 2 + ((c[0] - mid[0]) / view) * B.h, B.y + B.h / 2 - ((c[1] - mid[1]) / view) * B.h])(eye(x, y, z));
  D.val.forEach((l, r) => l.forEach((v, c) => {
    if (v == null) return;
    const p = put(((c + 0.5) / D.C) * 2 * hx - hx, hy - ((r + 0.5) / D.R) * 2 * hy, v * tall * 0.9);
    L.push({ k: 'dot', x: p[0], y: p[1], r: 5 * L.u, hit: 9 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) });
  }));
}

// ---- fios -------------------------------------------------------------------------------
export function strands(L) {
  const G = once(L, 'strands' + JSON.stringify([L.o.strand, L.o.tall, L.o.sizeLo, L.o.sizeHi, L.o.colorBy, L.o.bend, L.o.agg, L.lang, Math.round((L.P.w / L.P.h) * 20)]), () => comb(L));
  if (!G) return L.no('num');
  const { P } = L;
  const B = frameOf(L);
  const flat = G.flat;
  const spin = flat ? 0 : (L.o.spin || 0) * RAD + (L.t != null && L.o.orbit ? TAU * L.t : 0);
  const lean = (flat ? 0 : clamp(L.o.lean ?? 24, 0, 90)) * RAD;
  const fit = Math.min(P.w / G.w, P.h / G.h) * 0.97 * (L.o.zoom ?? 1);
  const [ox, oy] = [P.x + P.w / 2 + (L.o.panX || 0) * P.w, P.y + P.h / 2 + G.cy * fit + (L.o.panY || 0) * P.h];
  const persp = flat ? 0 : 0.22;
  L.push({ k: 'optic', kind: 'strand', ...B, data: G.a, more: G.b, nx: G.nx, ny: G.ny, mw: G.nx, mh: G.ny * 3, count: G.n, o: 0, t: L.t ?? 0, pal: palOf(L), q: [spin, lean, fit / B.h, ((ox - B.x) / B.w) * 2 - 1, 1 - ((oy - B.y) / B.h) * 2, G.tip, L.o.blur ?? 0.6, G.thick * (L.o.weight ?? 1), clamp(Math.min(1, 34 / Math.sqrt(G.n)) / (L.o.sheer || 1), 0.03, 1.6), live(L), glow(L), persp, flat ? 0 : 0.72, 0.05 + 0.3 * (L.o.trail ?? 1) * 0.5] });
  const [cs, sn, sl, cl] = [Math.cos(spin), Math.sin(spin), Math.sin(lean), Math.cos(lean)];
  const see = ([x, y, z]) => ((a, b) => ((d) => [ox + a * fit * d, oy - (b * sl + z * cl) * fit * d, b * cl - z * sl])(1 / (1 + persp * (b * cl - z * sl))))(x * cs - y * sn, x * sn + y * cs);
  for (const t of G.tips) ((p) => p[2] < 0.3 && L.push({ k: 'dot', x: p[0], y: p[1], r: 3 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: fresh(L, t) }))(see(t.p));
  L.scale = G.scale;
}
function comb(L) {
  const { f, all, R, C } = gather(L);
  if (!all.length) return null;
  const most = 14000;
  const use = all.length > most ? all.filter((_, i) => i % Math.ceil(all.length / most) === 0) : all;
  const N = use.length;
  // poucos dados: cada um vira um feixe de fios iguais
  const each = Math.max(1, Math.round(420 / N));
  const vs = all.map((d) => d.v).sort((a, b) => a - b);
  const [lo, hi] = [Math.min(0, vs[0]), vs.at(-1)];
  const place = (v) => { let [a, b] = [0, vs.length]; while (a < b) ((m) => (vs[m] < v ? (a = m + 1) : (b = m)))((a + b) >> 1); return a / Math.max(1, vs.length - 1); };
  const gs = f.groupNames.length > 1 && L.o.colorBy !== 'value' ? f.groupNames.length : 0;
  const form = L.o.strand || 'fan';
  const tall = L.o.tall ?? 1;
  const bend = L.o.bend ?? 1;
  const ratio = L.P.w / L.P.h;
  const wide = clamp(ratio, 0.6, 2.2);
  const list = [];
  const tips = [];
  use.forEach((d, i) => {
    const q = hi > lo ? (d.v - lo) / (hi - lo) : 1;
    const tone = gs ? (d.g + 0.5) / gs : place(d.v);
    for (let e = 0; e < each; e++) {
      const j = i * each + e;
      const M = N * each;
      const [z1, z2, z3] = [luck(j, 3) - 0.5, luck(j, 5) - 0.5, luck(j, 8) - 0.5];
      const x = (i + (e + 0.5) / each) / N; // 0 a 1 na ordem da tabela
      let p;
      if (form === 'fan') {
        // sai junto de baixo e abre como fibra óptica
        const col = C > 1 ? (d.r + (d.c + 0.5) / C) / R : x;
        const X = (col - 0.5) * 2 * wide + z1 * 0.03;
        const Y = 0.24 + q * 1.62 * tall + z2 * 0.05;
        p = [[(col - 0.5) * 0.16, 0, -0.02], [(col - 0.5) * 0.2, 0, 0.5 * bend], [X * (0.55 + 0.1 * z3), 0, Y * 0.62 + 0.24], [X, 0, Y]];
      } else if (form === 'river') {
        // atravessa a folha: entra em ordem e sai pelo valor
        const Y0 = (0.5 - x) * 1.7;
        const Y1 = (place(d.v) - 0.5) * 1.8 + z1 * 0.03;
        p = [[-wide, 0, Y0], [-wide * 0.2 * bend, 0, Y0 + z2 * 0.1], [wide * 0.1 * bend, 0, Y1], [wide * (0.72 + 0.28 * q * tall), 0, Y1]];
      } else if (form === 'knot') {
        const a = x * TAU;
        const b = a + Math.PI * (0.35 + 1.3 * place(d.v));
        const pull = 0.42 - 0.3 * bend * 0.5;
        const up = (0.05 + 0.7 * q) * tall * (C > 1 && d.c % 2 ? -1 : 1);
        p = [[Math.cos(a), Math.sin(a), 0], [Math.cos(a) * pull, Math.sin(a) * pull, up], [Math.cos(b) * pull, Math.sin(b) * pull, up], [Math.cos(b), Math.sin(b), 0]];
      } else {
        // esfera: cada fio nasce na casca e sai pelo valor
        const y = 1 - (2 * (j + 0.5)) / M;
        const r = Math.sqrt(1 - y * y);
        const a = j * GOLD;
        const n = [r * Math.cos(a), r * Math.sin(a), y];
        const base = form === 'burst' ? 0.02 : 0.5;
        const out = base + (form === 'burst' ? 0.25 + 0.75 * q * tall : 0.06 + 0.46 * q * tall);
        const curl = (form === 'burst' ? 0.10 : 0.34) * bend * (0.3 + q);
        const s = [n[0] - curl * n[1] * 0.6, n[1] + curl * n[0] * 0.6, n[2] - curl * 0.55];
        const to = (v, k) => v.map((m) => m * k);
        const mid = (base + out) / 2;
        p = [to(n, base), to(n, base + (out - base) * 0.4), to(n, mid + (out - mid) * 0.5), to(s, out)];
      }
      list.push([...p, tone, q, luck(j, 9)]);
      if (tips.length < 9000 && e === each >> 1) tips.push({ p: form === 'knot' ? p[0] : p[3], tip: [L.day(String(f.names[d.r])), C > 1 ? f.series[d.c].name : f.groups?.[d.r] || '', L.fmt(d.v)], v: d.v });
    }
  });
  const n = list.length;
  const nx = Math.min(256, n);
  const ny = Math.ceil(n / nx);
  const a = new Float32Array(nx * ny * 4);
  const b = new Float32Array(nx * ny * 12);
  const [sLo, sHi] = [0.5 * (L.o.sizeLo ?? 1), 1.3 * (L.o.sizeHi ?? 1)];
  list.forEach(([A, m1, m2, E, tone, q, seed], i) => {
    a.set([...A, tone], i * 4);
    b.set([...m1, sLo + (sHi - sLo) * q], i * 4);
    b.set([...m2, seed], (i + nx * ny) * 4);
    b.set([...E, sLo + (sHi - sLo) * q], (i + nx * ny * 2) * 4);
  });
  const box = { fan: [wide * 2.1, 1.98, 0.93], river: [wide * 2.06, 1.94, 0], knot: [2.1, 2.1, 0], fur: [2.06, 2.06, 0], burst: [2.1, 2.1, 0] }[form];
  return { a, b, nx, ny, n, tips, w: box[0], h: box[1], cy: box[2], flat: form === 'fan' || form === 'river', thick: clamp(0.09 / Math.sqrt(n), 0.0006, 0.006), tip: clamp(0.42 / Math.sqrt(n), 0.0022, 0.016), scale: { lo: L.fmt(vs[0]), hi: L.fmt(hi), cuts: null } };
}
