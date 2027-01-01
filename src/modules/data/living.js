// Peças que se esticam e se ligam: o grid elástico, os trilhos, o gel, as
// órbitas, a torre de anéis, as manchas, os fios e a flor.
import { kit, shade, hueAt, contour, packed } from './layouts.js';
import { clothOf, oneOf, tell, meanOf, meanTip, sway, luck } from './art.js';
import { elasticCuts, FIGURES } from '../../core/elastic.js';
import { figAt, figUsual } from './figs.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
const mean = (l) => ((v) => (v.length ? sum(v) / v.length : 0))(l.filter((x) => x != null));
/** Um grupo de cores por valor, com o par dela pro fundo. */
const pairOf = (L, q, z) => {
  const n = L.ramp.length;
  const i = Math.min(n - 1, Math.floor(clamp(q, 0, 0.9999) * n));
  return L.ramp[(i + Math.max(1, Math.round(n / 2)) + (z % 2)) % n];
};
const legendOf = (L, D) => (L.scale = { lo: L.fmt(D.lo), hi: L.fmt(D.hi), cuts: D.cuts && L.o.tones === 'steps' ? D.cuts.map((v) => L.fmt(v)) : null });

// ---- grid elástico: linha e coluna abrem onde o valor é alto --------------------------
export function elastic(L) {
  const { P, u } = L;
  const k = kit(L);
  const cell = Math.max(L.cell * 3, 14 * u);
  const [most, wide] = [clamp(Math.floor(P.h / cell), 2, 90), clamp(Math.floor(P.w / cell), 2, 90)];
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  const list = f.series.length < 2 && !f.dated && f.names.length <= most * wide * 1.4;
  const { force = 1 } = L.o;
  const how = { move: L.o.stretch, seed: 2 + (L.o.order || 0) };
  const pull = 0.55 * (L.o.pull ?? 1);
  const gap = L.o.gap * 0.4 * cell;
  const seed = 4 + (L.o.order || 0);
  const put = (x, y, w, h, q, tone, r, c, tip) => {
    const z = r + c;
    const fig = figAt(L, { r, c, q, seed, usual: () => FIGURES[Math.floor(luck(r * 31 + c * 17, seed) * FIGURES.length) % FIGURES.length] });
    const bare = z % 4 === 1;
    const live = L.t == null ? 0 : L.t + luck(r * 13 + c, 9);
    L.push({ k: 'fig', ...fig, x: x + gap / 2, y: y + gap / 2, w: Math.max(0.5, w - gap), h: Math.max(0.5, h - gap), v: clamp(q, 0, 1), t: live, c: shade(L, tone), c2: bare ? 'bg' : pairOf(L, tone, z), g: bare ? 'bg' : pairOf(L, tone, z), o: (x - P.x + y - P.y) / (P.w + P.h), z: q, tip, block: true });
  };
  if (list) {
    // uma lista: cada linha tem as divisas dela
    const o = oneOf(L, { top: most * wide });
    const v = o.series[0].vals.map((x) => x ?? 0);
    const n = v.length;
    const hi = Math.max(...v.map(Math.abs)) || 1;
    const rank = [...v].sort((a, b) => a - b);
    const R = clamp(Math.round(Math.sqrt((n * P.h) / P.w)), 1, most);
    const rows = [];
    for (let r = 0, i = 0; r < R; r++) {
      const m = Math.round(((r + 1) * n) / R) - i;
      rows.push(Array.from({ length: m }, () => i++));
    }
    const ys = elasticCuts(R, L.t, { ...how, force: pull * force, weights: rows.map((l) => 0.25 + sum(l.map((i) => Math.abs(v[i]) / hi)) ** 0.6) });
    rows.forEach((l, r) => {
      const xs = elasticCuts(l.length, L.t == null ? null : L.t + r * 0.13, { ...how, seed: how.seed + r * 3, force: pull * force, weights: l.map((i) => 0.12 + (Math.abs(v[i]) / hi) ** 0.7) });
      l.forEach((i, c) => {
        const [x, y, w, h] = [P.x + xs[c] * P.w, P.y + ys[r] * P.h, (xs[c + 1] - xs[c]) * P.w, (ys[r + 1] - ys[r]) * P.h];
        const q = Math.abs(v[i]) / hi;
        const tone = n > 1 ? rank.indexOf(v[i]) / (n - 1) : 1;
        const g = o.groups && L.o.colorBy === 'group' ? o.groupNames.indexOf(o.groups[i]) : null;
        put(x, y, w, h, q, g == null ? tone : (g + 0.5) / Math.max(1, o.groupNames.length), r, c, [o.names[i], o.groups?.[i] || '', L.fmt(v[i])]);
        const s = Math.min(k.T * 0.95, h * 0.3);
        if (L.o.axis && s > 8 * u && k.wide(o.names[i], s, 700) < w - gap - s) k.text(x + gap / 2 + s * 0.28, y + h - gap / 2 - s * 0.16, o.names[i], { s, w: 700, b: 'b', plate: true, c: 'fg' });
      });
    });
    L.scale = { lo: L.fmt(rank[0]), hi: L.fmt(rank.at(-1)) };
    return;
  }
  const D = clothOf(L, { most: 200 });
  if (!D) return L.no('num');
  const [R, C] = [Math.min(D.R, most), Math.min(D.C, wide)];
  const box = (r, c) => {
    // tabela maior que a grade: cada quadro é a média do pedaço dele
    const [a, b, e, g] = [Math.floor((r * D.R) / R), Math.max(Math.floor((r * D.R) / R) + 1, Math.floor(((r + 1) * D.R) / R)), Math.floor((c * D.C) / C), Math.max(Math.floor((c * D.C) / C) + 1, Math.floor(((c + 1) * D.C) / C))];
    let [v, t, n] = [0, 0, 0];
    for (let i = a; i < b; i++) for (let j = e; j < g; j++) if (D.val[i][j] != null) (v += D.val[i][j]), (t += D.tone[i][j]), n++;
    return n ? { v: v / n, t: t / n, r: a, c: e, tip: meanTip(L, (r, c) => tell(L, D, r, c), meanOf(D.raw, a, b, e, g), a, b, e, g) } : null;
  };
  const M = Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => box(r, c)));
  if ((R < D.R || C < D.C) && !L.note) L.note = L.lang === 'en' ? 'Each cell is an average' : 'Cada quadro é uma média';
  const B = { ...P };
  if (L.o.axis && D.cols.some(Boolean)) B.h -= k.T * 1.6;
  const left = L.o.axis && D.rows.some(Boolean) ? Math.min(B.w * 0.24, Math.max(...D.rows.map((n) => k.wide(n, k.T * 0.9, 600))) + k.T * 0.7) : 0;
  (B.x += left), (B.w -= left);
  const lean = (l) => l.map((v) => 0.18 + v ** 1.2);
  const ys = elasticCuts(R, L.t, { ...how, force: pull * force, weights: lean(M.map((l) => mean(l.map((m) => m?.v)))) });
  const xs = elasticCuts(C, L.t, { ...how, seed: how.seed + 11, force: pull * force, weights: lean(M[0].map((_, c) => mean(M.map((l) => l[c]?.v)))) });
  M.forEach((l, r) => l.forEach((m, c) => {
    if (m) put(B.x + xs[c] * B.w, B.y + ys[r] * B.h, (xs[c + 1] - xs[c]) * B.w, (ys[r + 1] - ys[r]) * B.h, m.v, m.t, r, c, m.tip);
  }));
  if (left) M.forEach((_, r) => {
    const h = (ys[r + 1] - ys[r]) * B.h;
    const s = Math.min(k.T * 0.9, h * 0.8);
    if (s > 7 * u) k.text(B.x - k.T * 0.5, B.y + ((ys[r] + ys[r + 1]) / 2) * B.h, k.fit(D.rows[Math.floor((r * D.R) / R)], left - k.T * 0.5, s, 600), { s, w: 600, al: 'r', b: 'm' });
  });
  if (L.o.axis) M[0].forEach((_, c) => {
    const w = (xs[c + 1] - xs[c]) * B.w;
    const t = D.cols[Math.floor((c * D.C) / C)];
    if (t && k.wide(t, k.T * 0.9, 600) < w * 0.98) k.text(B.x + ((xs[c] + xs[c + 1]) / 2) * B.w, B.y + B.h + k.T * 0.5, t, { s: k.T * 0.9, w: 600, al: 'c', b: 't' });
  });
  legendOf(L, D);
}

// ---- trilhos: uma régua por nome, com carga, botão e caixa, uma ligada na outra --------
export function rails(L) {
  const { P, u } = L;
  const k = kit(L);
  const { T } = k;
  const many = L.many() > 1;
  const top = clamp(Math.floor(P.h / (44 * u)), 2, 40);
  let f = many ? L.frame({ wide: 6, keep: true, top }) : oneOf(L, { top, sort: L.o.sort === 'auto' ? 'down' : undefined });
  if (many && f.dated) f = { ...f, names: f.names.map((d) => L.day(d)) };
  const all = f.series.flatMap((s) => s.vals).filter((v) => v != null);
  if (!all.length) return L.no('num');
  const [lo, hi] = [Math.min(0, ...all), Math.max(...all)];
  const n = f.names.length;
  const row = P.h / n;
  const H = Math.min(row * 0.46, 46 * u) * clamp(L.o.weight, 0.3, 2);
  const names = L.o.axis ? Math.min(P.w * 0.26, Math.max(...f.names.map((t) => k.wide(t, T, 700))) + T) : 0;
  const boxW = L.o.values && !many ? Math.max(...all.map((v) => k.wide(L.fmt(v), T, 700))) + T * 1.5 : H * 0.7;
  const [x0, w] = [P.x + names + H * 0.6, P.w - names - boxW - H * 1.6];
  const at = (v) => x0 + ((v - lo) / (hi - lo || 1)) * w;
  const rank = [...all].sort((a, b) => a - b);
  const tone = (v) => (rank.length > 1 ? rank.indexOf(v) / (rank.length - 1) : 1);
  const kinds = figUsual('rails');
  const figOf = (i, j, v) => figAt(L, { r: i, c: j, q: v, seed: 2 + (L.o.order || 0), usual: () => kinds[(j + (L.o.order || 0)) % kinds.length] });
  const live = (i, s = 0) => (L.t == null ? 0 : 0.045 * (L.o.force ?? 1) * Math.sin(TAU * (L.t * (1 + (i % 2)) + luck(i, s + 2))));
  const groups = f.groups && L.o.colorBy !== 'value' && !many;
  const spots = [];
  // chão dos trilhos, com marcas de medida
  const marks = 24;
  f.names.forEach((name, i) => {
    const y = P.y + (i + 0.5) * row;
    if (names) k.text(P.x + names - T * 0.5, y, k.fit(name, names - T * 0.5, T, 700), { al: 'r', b: 'm', w: 700, c: 'fg' });
    L.push({ k: 'line', p: [[x0, y], [x0 + w, y]], w: Math.max(1.2 * u, H * 0.1), c: 'grid', o: 0 });
    for (let j = 0; j <= marks; j++) L.push({ k: 'line', p: [[x0 + (j / marks) * w, y - H * (j % 6 ? 0.16 : 0.34)], [x0 + (j / marks) * w, y + H * (j % 6 ? 0.16 : 0.34)]], w: 1.2 * u, c: 'grid', flat: true, o: 0 });
  });
  const drawn = [];
  f.names.forEach((name, i) => {
    const y = P.y + (i + 0.5) * row;
    const vals = f.series.map((s) => s.vals[i]);
    const put = vals.map((v, s) => (v == null ? null : clamp(at(v) + live(i, s) * w * 0.5, x0, x0 + w)));
    spots.push(put);
    const got = put.filter((x) => x != null);
    if (!got.length) return;
    const from = many ? Math.min(...got) : at(Math.max(0, lo));
    const to = many ? Math.max(...got) : put[0];
    const v0 = vals.find((v) => v != null);
    const c = groups ? f.groupNames.indexOf(f.groups[i]) : many ? null : shade(L, tone(v0));
    const [a, b] = [Math.min(from, to), Math.max(from, to)];
    // a carga é feita de trechos, cada um com a textura dele
    const parts = many ? got.length - 1 : 1;
    if (many) {
      const order = put.map((x, s) => [x, s]).filter((p) => p[0] != null).sort((p, q) => p[0] - q[0]);
      for (let j = 0; j < parts; j++) {
        const [p, q] = [order[j], order[j + 1]];
        if (q[0] - p[0] > 1) drawn.push({ k: 'fig', ...figOf(i, p[1], 0.6), x: p[0], y: y - H * 0.42, w: q[0] - p[0], h: H * 0.84, v: 0.6, t: L.t == null ? 0 : L.t + i * 0.1, c: p[1], c2: 'bg', g: null, o: i / n, tip: [name, f.series[p[1]].name, L.fmt(vals[p[1]])] });
      }
    } else if (b - a > 1) drawn.push({ k: 'fig', ...figOf(i, groups ? c : i, clamp(tone(v0), 0, 1)), x: a, y: y - H / 2, w: b - a, h: H, v: clamp(tone(v0), 0.15, 1), n: 0, t: L.t == null ? 0 : L.t + i * 0.1, c, c2: 'bg', g: null, o: i / n, z: tone(v0), tip: [name, groups ? f.groups[i] : '', L.fmt(v0)] });
    put.forEach((x, s) => {
      if (x == null) return;
      const col = many ? s : c;
      drawn.push({ k: 'dot', x, y, r: H * 0.62, c: 'bg', solid: true, o: i / n });
      drawn.push({ k: 'dot', x, y, r: H * 0.5, c: col, solid: true, o: i / n, tip: [name, many ? f.series[s].name : '', L.fmt(vals[s])], hit: 6 * u });
      drawn.push({ k: 'dot', x, y, r: H * 0.17, c: 'bg', solid: true, o: i / n });
    });
    if (L.o.values && !many) {
      // a caixa fica no fim do trilho, puxada por uma linha
      const bx = Math.min(to + H * 1.1, P.x + P.w - boxW);
      const bh = Math.min(T * 1.55, row * 0.8);
      drawn.push({ k: 'line', p: [[to + H * 0.6, y], [bx, y]], w: 1.6 * u, c: 'fg', see: 0.8, o: i / n });
      drawn.push({ k: 'plate', x: bx, y: y - bh / 2, w: k.wide(L.fmt(v0), T, 700) + T * 0.8, h: bh, o: i / n });
      drawn.push({ k: 'line', p: ((q) => [[bx, y - bh / 2], [q, y - bh / 2], [q, y + bh / 2], [bx, y + bh / 2], [bx, y - bh / 2]])(bx + k.wide(L.fmt(v0), T, 700) + T * 0.8), w: 1.6 * u, c, sharp: true, o: i / n });
      drawn.push({ k: 'text', x: bx + T * 0.4, y, t: L.fmt(v0), s: T, w: 700, b: 'm', al: 'l', c: 'fg', o: i / n });
    }
  });
  // o fio que passa de um trilho pro outro
  if (L.o.tie !== false) for (let i = 1; i < n; i++) spots[i].forEach((x, s) => {
    const y0 = P.y + (i - 0.5) * row + H * 0.5;
    const y1 = P.y + (i + 0.5) * row - H * 0.5;
    const from = spots[i - 1][s];
    if (x == null || from == null || y1 - y0 < 2 * u) return;
    const m = (y0 + y1) / 2 + (s - (f.series.length - 1) / 2) * 3 * u;
    const c = many ? s : groups ? f.groupNames.indexOf(f.groups[i]) : shade(L, tone(f.series[0].vals[i]));
    L.push({ k: 'line', p: [[from, y0], [from, m], [x, m], [x, y1]], w: Math.max(1.4, 2.2 * L.o.weight) * u, c, see: 0.9, sharp: true, o: i / n });
    if (L.t != null) {
      // um pulso anda pelo fio
      const legs = [Math.abs(m - y0), Math.abs(x - from), Math.abs(y1 - m)];
      let d = ((L.t * 2 + luck(i, s)) % 1) * sum(legs);
      const p = d < legs[0] ? [from, y0 + d] : (d -= legs[0]) < legs[1] ? [from + Math.sign(x - from) * d, m] : [x, m + (d - legs[1])];
      L.push({ k: 'dot', x: p[0], y: p[1], r: 4.4 * u, c: 'fg', solid: true, o: 1 });
    }
  });
  for (const m of drawn) L.push(m);
  if (many) L.legend = f.series.map((s, i) => ({ name: s.name, c: i }));
  else if (groups) L.legend = f.groupNames.map((g, i) => ({ name: g, c: i }));
}

// ---- gel: faixas que correm por canaletas e param na altura do valor -------------------
export function gel(L) {
  const { P, u } = L;
  const k = kit(L);
  const { T } = k;
  const f = L.frame({ wide: 40, keep: true, sort: 'none' });
  let lanes;
  if (f.series.length > 1) lanes = f.series.map((s, i) => ({ name: s.name, i, items: s.vals.map((v, r) => ({ v, n: f.dated ? L.day(f.names[r]) : f.names[r], r })) }));
  else if (f.groups && f.groupNames.length > 1) lanes = f.groupNames.map((g, i) => ({ name: g, i, items: f.names.map((n, r) => ({ v: f.series[0].vals[r], n, r })).filter((x) => f.groups[x.r] === g) }));
  else {
    const c = clamp(Math.round(P.w / (90 * u)), 1, Math.max(1, Math.min(16, f.names.length)));
    lanes = Array.from({ length: c }, (_, i) => ({ name: '', i, items: f.names.map((n, r) => ({ v: f.series[0].vals[r], n: f.dated ? L.day(n) : n, r })).filter((_, r) => (f.names.length > c * 3 ? Math.floor((r * c) / f.names.length) : r % c) === i) }));
  }
  const all = lanes.flatMap((l) => l.items.map((x) => x.v)).filter((v) => v != null);
  if (!all.length) return L.no('num');
  const sorted = [...all].sort((a, b) => a - b);
  const [lo, hi] = [sorted[0], sorted.at(-1)];
  // muito desigual: a régua vira a posição
  const wideSpread = lo > 0 && hi / lo > 60;
  const place = (v) => (wideSpread ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo || 1));
  const n = lanes.length;
  const named = L.o.axis && lanes.some((l) => l.name);
  const B = { ...P, h: P.h - (named ? T * 1.8 : 0) };
  const step = B.w / n;
  const W = step * (1 - clamp(L.o.gap, 0, 0.85) * 0.75);
  const R = Math.min(W / 2, B.h * 0.12);
  const each = Math.max(...lanes.map((l) => l.items.length));
  const thick = clamp((B.h / (each + 6)) * 0.62, 1.6 * u, 24 * u) * L.o.weight;
  lanes.forEach((l, i) => {
    const cx = B.x + (i + 0.5) * step;
    const [a, b] = [cx - W / 2, cx + W / 2];
    // a canaleta: contorno macio em cápsula
    const cap = [];
    for (let j = 0; j <= 12; j++) cap.push([cx + (W / 2) * Math.cos(Math.PI + (j / 12) * Math.PI), B.y + R + R * Math.sin(Math.PI + (j / 12) * Math.PI)]);
    for (let j = 0; j <= 12; j++) cap.push([cx + (W / 2) * Math.cos((j / 12) * Math.PI), B.y + B.h - R + R * Math.sin((j / 12) * Math.PI)]);
    cap.push(cap[0]);
    const tint = L.o.colorBy === 'value' ? L.ramp[0] : i;
    L.push({ k: 'line', p: cap, w: 9 * u, c: tint, see: 0.1, o: i / n });
    L.push({ k: 'line', p: cap, w: 2.2 * u, c: tint, see: 0.55, o: i / n });
    if (named) {
      const s = T * 0.95;
      const skip = Math.ceil((Math.max(...lanes.map((q) => k.wide(q.name, s, 600))) + s * 0.6) / step);
      if (skip < 3 || i % skip === 0) k.text(cx, P.y + P.h, skip < 3 && skip > 1 ? k.fit(l.name, step * 0.94, s, 600) : l.name, { al: 'c', b: 'b', s, w: 600 });
    }
    for (const x of l.items) {
      if (x.v == null) continue;
      const q = place(x.v);
      const y = B.y + B.h - R - thick - (B.h - 2 * R - thick * 2) * clamp(q + sway(L, i / n, q) * 0.6, 0, 1);
      const c = L.o.colorBy === 'value' ? shade(L, sorted.length > 1 ? sorted.indexOf(x.v) / (sorted.length - 1) : 1) : L.o.colorBy === 'item' ? x.r : i;
      const inset = thick * 0.9 + W * 0.05;
      const line = [[a + inset, y], [b - inset, y]];
      if (line[1][0] <= line[0][0]) line[0][0] = line[1][0] = cx;
      const tip = [x.n, l.name, L.fmt(x.v)];
      const g = L.o.glow ?? 1;
      if (g && each < 90) L.push({ k: 'line', p: line, w: thick * (1 + 1.9 * g), c, see: 0.12, o: q }), L.push({ k: 'line', p: line, w: thick * (1 + 0.8 * g), c, see: 0.22, o: q });
      L.push({ k: 'line', p: line, w: thick, c, see: each > 40 ? 0.62 : 0.9, o: q, z: q, tip, hit: 4 * u, from: 'l' });
      if (each < 14 && L.o.values && thick > T * 0.75 && W > k.wide(x.n, T * 0.8, 700) + thick * 2) k.text(cx, y, x.n, { al: 'c', b: 'm', s: T * 0.8, w: 700, on: c });
    }
  });
  if (named === false && f.groupNames.length > 1) L.legend = f.groupNames.map((g, i) => ({ name: g, c: i }));
}

// ---- órbitas: o maior no meio, os outros em volta -------------------------------------
export function orbits(L) {
  const { P, u } = L;
  const k = kit(L);
  const f = oneOf(L, { top: 60, sort: L.o.sort === 'auto' ? undefined : L.o.sort });
  const v = f.series[0].vals.map((x) => Math.abs(x || 0));
  const n = v.length;
  if (!n) return L.no('num');
  const hi = Math.max(...v) || 1;
  const sorted = [...v].sort((a, b) => a - b);
  const flat = Math.cos(clamp(L.o.lean ?? 62, 0, 88) * RAD);
  const turn = (L.o.spin || 0) * RAD;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const big = Math.min(P.w, P.h) * 0.1 * (L.o.weight ?? 1) * clamp((9 / n) ** 0.3, 0.5, 1.3);
  const roll = 14 * RAD;
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  const A = Math.min((P.w / 2 - big) / Math.hypot(cr, sr * flat), (P.h / 2 - big) / Math.hypot(sr, cr * flat));
  const spot = (r, a) => ((x, y) => [cx + x * cr + y * sr, cy - x * sr + y * cr])(r * Math.cos(a), r * Math.sin(a) * flat);
  const groups = f.groups && L.o.colorBy !== 'value';
  const color = (i) => (groups ? f.groupNames.indexOf(f.groups[i]) : L.o.colorBy === 'item' ? i : shade(L, n > 1 ? sorted.indexOf(v[i]) / (n - 1) : 1));
  L.push({ k: 'soft', x: cx, y: cy, r: A * 0.42 * (0.6 + 0.5 * (L.o.glow ?? 1)), c: L.ramp.at(-1), see: 0.5 * Math.min(1.6, L.o.glow ?? 1), lit: true, o: 0 });
  L.push({ k: 'dot', x: cx, y: cy, r: A * 0.03 + 4 * u, c: 'fg', solid: true, o: 0 });
  const front = [];
  for (let i = 0; i < n; i++) {
    const r = A * (0.17 + (0.83 * (i + 1)) / n);
    const ring = Array.from({ length: 73 }, (_, j) => spot(r, (j / 72) * TAU));
    L.push({ k: 'line', p: ring, w: 1.4 * u, c: color(i), see: n > 30 ? 0.22 : 0.42, o: i / n });
    const a = turn + luck(i, 3) * TAU + (L.t == null ? 0 : TAU * L.t * Math.max(1, Math.round((3 * (n - i)) / n)));
    const [x, y] = spot(r, a);
    // o rastro: por onde passou
    const tail = Array.from({ length: 22 }, (_, j) => spot(r, a - 1.1 + (1.1 * j) / 21));
    front.push({ z: Math.sin(a), i, x, y, r: Math.max(3 * u, big * Math.sqrt(v[i] / hi)) * (1 + 0.12 * Math.sin(a)), tail });
  }
  front.sort((a, b) => a.z - b.z);
  for (const b of front) {
    const c = color(b.i);
    L.push({ k: 'line', p: b.tail, w: Math.max(2.4 * u, b.r * 0.5), c, c2: c, see0: 0, see1: 0.75, o: b.i / n });
    L.push({ k: 'dot', x: b.x, y: b.y, r: b.r, c, o: b.i / n, z: v[b.i] / hi, tip: [f.names[b.i], f.groups?.[b.i] || '', L.fmt(f.series[0].vals[b.i])], hit: 7 * u });
  }
  if (L.o.values) {
    const put = [];
    for (const b of [...front].sort((p, q) => q.r - p.r)) {
      if (put.length >= (L.o.top || 14)) break;
      const t = f.names[b.i];
      const w = Math.max(k.wide(t, k.T, 700), k.wide(L.fmt(v[b.i]), k.T));
      const left = b.x + b.r + w + k.T > P.x + P.w;
      const x = left ? b.x - b.r - k.T * 0.4 : b.x + b.r + k.T * 0.4;
      const q = [left ? x - w : x, b.y - k.T * 1.1, left ? x : x + w, b.y + k.T * 1.1];
      if (put.some((z) => q[0] < z[2] && q[2] > z[0] && q[1] < z[3] && q[3] > z[1])) continue;
      put.push(q);
      k.text(x, b.y, t, { al: left ? 'r' : 'l', b: 'b', w: 700, c: 'fg', halo: true });
      k.text(x, b.y, L.fmt(f.series[0].vals[b.i]), { al: left ? 'r' : 'l', b: 't', c: 'fg', halo: true });
    }
  }
  if (groups) L.legend = f.groupNames.map((g, i) => ({ name: g, c: i }));
}

// ---- torre: cada nome é um vaso de anéis, largo onde o valor é alto --------------------
export function tower(L) {
  const { P, u } = L;
  const k = kit(L);
  const { T } = k;
  const D = clothOf(L, { most: 200 });
  if (!D) return L.no('num');
  // de baixo pra cima vão as colunas; com uma coluna só, vão os nomes
  const one = D.C < 3;
  const heads = one ? D.rows : D.cols;
  let who = one ? D.cols.map((n, c) => ({ n, v: D.val.map((r) => r[c]), t: D.tone.map((r) => r[c]), tip: (h) => tell(L, D, h, c) })) : D.rows.map((n, r) => ({ n, v: D.val[r], t: D.tone[r], tip: (h) => tell(L, D, r, h) }));
  const most = L.o.top || clamp(Math.round(P.w / (P.h * 0.34)), 1, 7);
  if (who.length > most) {
    L.note = L.lang === 'en' ? `${most} of ${who.length}` : `${most} de ${who.length}`;
    who = Array.from({ length: most }, (_, i) => who[Math.round((i * (who.length - 1)) / Math.max(1, most - 1))]);
  }
  const n = who.length;
  const flat = clamp(0.3 * (L.o.lean ? Math.sin(Math.abs(L.o.lean) * RAD) / 0.3 : 1), 0.06, 0.9);
  const side = L.o.axis && heads.some(Boolean) ? Math.min(P.w * 0.2, Math.max(...heads.map((h) => k.wide(h, T * 0.9))) + T) : 0;
  const B = { x: P.x + side, w: P.w - side, y: P.y, h: P.h - (who.some((w) => w.n) ? T * 2 : 0) };
  const wide = Math.min((B.w / n / 2) * 0.96, B.h * 0.46);
  const foot = wide * flat;
  const rings = clamp(Math.round(B.h / (L.cell * 0.42)), 14, 130);
  const tall = B.h - foot * 2;
  const H = heads.length;
  const w = 2.4 * u * L.o.weight;
  const soft = (l, z) => {
    const p = z * (H - 1);
    const [i, t] = [Math.min(H - 2 < 0 ? 0 : H - 2, Math.floor(p)), p - Math.floor(p)];
    const [a, b] = [l[i] ?? 0, l[Math.min(H - 1, i + 1)] ?? l[i] ?? 0];
    const s = t * t * (3 - 2 * t);
    return a + (b - a) * (p >= H - 1 ? 1 : s);
  };
  who.forEach((o, i) => {
    const cx = B.x + ((i + 0.5) * B.w) / n;
    for (let j = 0; j < rings; j++) {
      const z = j / (rings - 1);
      const near = Math.round(z * (H - 1));
      const q = L.o.smooth === false ? o.v[near] ?? 0 : soft(o.v, z);
      const tone = L.o.smooth === false ? o.t[near] ?? 0 : soft(o.t, z);
      const spin = L.t == null ? 0 : TAU * L.t;
      const r = wide * (0.1 + 0.9 * clamp(q + sway(L, i / n, z), 0, 1));
      const y = B.y + foot + tall * (1 - z);
      const x = cx + wide * 0.05 * (L.o.bend ?? 1) * Math.sin(TAU * z + spin + i);
      const c = shade(L, clamp(tone, 0, 1));
      const p = Array.from({ length: 49 }, (_, a) => [x + r * Math.cos((a / 48) * TAU), y + r * flat * Math.sin((a / 48) * TAU)]);
      if (L.o.ground !== false) L.push({ k: 'poly', p, c: 'bg', solid: true, veil: true, see: 0.72, o: z });
      L.push({ k: 'line', p, w, c, o: z, z: q, tip: o.tip(near), hit: 3 * u });
    }
    if (o.n) k.text(cx, P.y + P.h, k.fit(o.n, (B.w / n) * 0.96, T, 700), { al: 'c', b: 'b', w: 700, c: 'fg' });
  });
  if (side) {
    const skip = Math.ceil((T * 1.2) / (tall / Math.max(1, H - 1)));
    heads.forEach((h, i) => i % skip === 0 && k.text(P.x + side - T * 0.7, B.y + foot + tall * (1 - i / Math.max(1, H - 1)), h, { al: 'r', b: 'm', s: T * 0.9 }));
  }
  legendOf(L, D);
}

// ---- manchas: bolas que se grudam quando são do mesmo grupo -----------------------------
export function blobs(L) {
  const { P, u } = L;
  const k = kit(L);
  const f = oneOf(L, { top: 70, sort: 'down' });
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  if (!v.some(Boolean)) return L.no('positive');
  const hi = Math.max(...v);
  const groups = f.groups && f.groupNames.length > 1 ? f.groupNames : null;
  const list = v.map((x, i) => ({ i, x, g: groups ? groups.indexOf(f.groups[i]) : i % Math.min(L.n, 5), r: Math.sqrt(x / hi) + 0.05 })).filter((d) => d.x > 0);
  // do mesmo grupo ficam perto
  const order = groups ? groups.flatMap((_, g) => list.filter((d) => d.g === g)) : list;
  const pos = packed(order.map((d) => d.r), P.w / P.h);
  let box = [1e9, 1e9, -1e9, -1e9];
  pos.forEach((c) => (box = [Math.min(box[0], c.x - c.r), Math.min(box[1], c.y - c.r), Math.max(box[2], c.x + c.r), Math.max(box[3], c.y + c.r)]));
  const s = Math.min(P.w / (box[2] - box[0]), P.h / (box[3] - box[1])) * 0.94;
  const [mx, my] = [P.x + P.w / 2 - ((box[0] + box[2]) / 2) * s, P.y + P.h / 2 - ((box[1] + box[3]) / 2) * s];
  const balls = order.map((d, j) => {
    const a = TAU * ((L.t ?? 0) + luck(d.i, 6));
    const go = L.t == null ? 0 : pos[j].r * s * 0.22 * (L.o.force ?? 1);
    return { ...d, x0: mx + pos[j].x * s + go * Math.cos(a), y0: my + pos[j].y * s + go * Math.sin(a * 1 + d.i), R: pos[j].r * s };
  });
  // rough: só pra saber o que muda, sem precisar do contorno fino
  const G = L.o.rough ? 26 : clamp(Math.round(P.w / (9 * u)), 40, 120);
  const cell = P.w / (G - 1);
  const gh = Math.round(P.h / cell) + 1;
  const kinds = [...new Set(balls.map((b) => b.g))];
  const lines = clamp(L.o.levels ?? 4, 2, 14);
  kinds.forEach((g, z) => {
    const mine = balls.filter((b) => b.g === g);
    const F = new Float32Array(G * gh);
    for (const b of mine) {
      const R2 = (b.R * 1.02) ** 2;
      for (let y = 0; y < gh; y++) for (let x = 0; x < G; x++) {
        const d2 = (P.x + x * cell - b.x0) ** 2 + (P.y + y * cell - b.y0) ** 2;
        if (d2 < R2 * 7) F[y * G + x] += (R2 / (d2 + R2 * 0.06)) * Math.max(0, 1 - d2 / (R2 * 7)) ** 2;
      }
    }
    for (const b of mine) L.push({ k: 'soft', x: b.x0, y: b.y0, r: b.R * (1.5 + 0.5 * (L.o.glow ?? 1)), c: g, see: 0.26 * Math.min(2, L.o.glow ?? 1), lit: true, o: z / kinds.length });
    for (let j = 0; j < lines; j++) {
      const t = 0.74 * 1.75 ** (j * (6 / lines) * 0.62);
      const loops = contour(F, G, gh, t).map((l) => l.map(([x, y]) => [P.x + x * cell, P.y + y * cell])).filter((l) => l.length > 3);
      if (!loops.length) continue;
      const c = j === 0 ? g : L.colors ? hueAt({ ...L, ramp: [g % L.n, (g + 1) % L.n], mixes: null, o: { ...L.o, tones: 'blend' } }, j / lines) : g;
      L.push({ k: 'loops', p: loops, c, solid: j > 0, see: j ? 0.9 : 1, o: j / lines, back: true });
    }
  });
  for (const b of balls) {
    const t = f.names[b.i];
    const size = Math.min(k.T * 1.5, (b.R * 1.5) / Math.max(3, String(t).length * 0.56));
    L.push({ k: 'dot', x: b.x0, y: b.y0, r: b.R * 0.8, c: b.g, see: 0.001, solid: true, tip: [t, f.groups?.[b.i] || '', L.fmt(v[b.i])], o: 1 });
    if (L.o.values && size > 9 * u) k.text(b.x0, b.y0 - size * 0.05, t, { al: 'c', b: size > 13 * u ? 'b' : 'm', s: size, w: 700, c: 'fg', halo: true }), size > 13 * u && k.text(b.x0, b.y0 + size * 0.1, L.fmt(v[b.i]), { al: 'c', b: 't', s: size * 0.86, c: 'fg', halo: true });
  }
  if (groups) L.legend = groups.map((g, i) => ({ name: g, c: i }));
}

// ---- fios: cada valor é um fio que atravessa o círculo, da linha até a coluna ----------
export function threads(L) {
  const { P, u } = L;
  const k = kit(L);
  const D = clothOf(L, { most: 70 });
  if (!D) return L.no('num');
  const rows = D.rows.some(Boolean) ? D.rows : D.raw.map((_, i) => String(i + 1));
  const s = k.T * 0.86;
  const room = L.o.axis ? Math.min(Math.min(P.w, P.h) * 0.2, Math.max(...rows.map((n) => k.wide(n, s, 600)), ...D.cols.map((n) => k.wide(n, s, 600))) + s) : 0;
  const R = Math.min(P.w, P.h) / 2 - room;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const turn = ((L.o.spin || 0) + (L.t == null ? 0 : 0)) * RAD;
  const gap = 0.09;
  // as linhas ocupam metade da volta, as colunas a outra
  const share = clamp(D.R / (D.R + D.C), 0.3, 0.7);
  const aR = (i) => turn + Math.PI / 2 + gap + ((TAU * share - gap * 2) * (i + 0.5)) / D.R;
  const aC = (i) => turn + Math.PI / 2 + TAU * share + gap + ((TAU * (1 - share) - gap * 2) * (i + 0.5)) / D.C;
  const at = (a, r = R) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const all = [];
  D.val.forEach((l, r) => l.forEach((v, c) => v != null && all.push({ r, c, v, t: D.tone[r][c] })));
  const most = 2600;
  const list = all.sort((a, b) => a.v - b.v).slice(-most);
  const w = 2.6 * u * L.o.weight * clamp((400 / list.length) ** 0.35, 0.35, 1.6);
  const pull = clamp(1 - 0.72 * (L.o.bend ?? 1), -0.6, 1);
  for (const [i, l] of list.entries()) {
    const wave = sway(L, l.c / D.C, l.r / D.R);
    const [a, b] = [at(aR(l.r)), at(aC(l.c))];
    const m = 0.18 * R * wave * 4;
    const [p, q] = [at(aR(l.r) + wave, R * pull), at(aC(l.c) - wave, R * pull)];
    const pts = Array.from({ length: 21 }, (_, j) => ((t) => [(1 - t) ** 3 * a[0] + 3 * (1 - t) ** 2 * t * p[0] + 3 * (1 - t) * t * t * (q[0] + m) + t ** 3 * b[0], (1 - t) ** 3 * a[1] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * (q[1] + m) + t ** 3 * b[1]])(j / 20));
    L.push({ k: 'line', p: pts, w: w * (0.35 + 1.5 * l.v), c: shade(L, clamp(l.t + wave, 0, 1)), see: 0.3 + 0.65 * l.v, o: i / list.length, z: l.v, from: 'l', tip: tell(L, D, l.r, l.c), hit: 3 * u });
  }
  const label = (t, a, total, i) => {
    const every = Math.ceil((s * 1.15) / ((R * TAU * 0.5) / total));
    if (!t || i % every) return;
    const back = Math.cos(a) < 0;
    const [x, y] = at(a, R + s * 0.9);
    k.text(x, y, k.fit(t, room - s * 0.4, s, 600), { s, w: 600, al: back ? 'r' : 'l', b: 'm', rot: back ? a + Math.PI : a, c: 'fg' });
  };
  const ends = (n, a, val) => { for (let i = 0; i < n; i++) L.push({ k: 'dot', x: at(a(i))[0], y: at(a(i))[1], r: clamp((R * Math.PI) / n / 2.6, 1.4 * u, 7 * u), c: shade(L, val(i)), solid: true, o: 0 }); };
  ends(D.R, aR, (i) => mean(D.tone[i]));
  ends(D.C, aC, (i) => mean(D.tone.map((r) => r[i])));
  if (L.o.axis) rows.forEach((t, i) => label(t, aR(i), D.R, i)), D.cols.forEach((t, i) => label(t, aC(i), D.C, i));
  legendOf(L, D);
}

// ---- flor: cada linha dá a volta, e sai do centro o quanto vale ------------------------
export function bloom(L) {
  const { P, u } = L;
  const k = kit(L);
  const D = clothOf(L, { most: 90 });
  if (!D) return L.no('num');
  const one = D.C < 3;
  const val = one ? [D.val.map((r) => r[0])] : D.val;
  const tone = one ? [D.tone.map((r) => r[0])] : D.tone;
  const heads = one ? D.rows : D.cols;
  const N = heads.length;
  const M = val.length;
  const s = k.T * 0.9;
  const room = L.o.axis && heads.some(Boolean) ? Math.min(Math.min(P.w, P.h) * 0.16, Math.max(...heads.map((h) => k.wide(h, s, 600))) + s) : 4 * u;
  const R = Math.min(P.w, P.h) / 2 - room;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const hole = clamp(L.o.hole, 0, 0.85);
  const turn = (L.o.spin || 0) * RAD - TAU / 4;
  const steps = clamp(N * 6, 96, 260);
  const w = 3 * u * L.o.weight * clamp((14 / M) ** 0.4, 0.3, 1.5);
  const order = val.map((_, i) => i).sort((a, b) => mean(val[b]) - mean(val[a]));
  order.forEach((r, z) => {
    // cada volta fica um pouco pra dentro da outra: nenhuma some atrás
    const lift = M > 1 ? (1 - z / (M - 1)) * (L.o.overlap ?? 1) * 0.38 : 0.2;
    const p = [];
    for (let i = 0; i <= steps; i++) {
      const x = ((i % steps) / steps) * N;
      const [a, t] = [Math.floor(x), x - Math.floor(x)];
      const e = t * t * (3 - 2 * t);
      const [f, g] = [val[r][a % N] ?? 0, val[r][(a + 1) % N] ?? 0];
      const q = clamp(f + (g - f) * e + sway(L, i / steps, z / M), 0, 1);
      const d = R * (hole + (1 - hole) * clamp((lift + q * (1 - 0.38 * (M > 1 ? (L.o.overlap ?? 1) : 0.5))) , 0, 1));
      const ang = turn + (i / steps) * TAU + (L.o.warp || 0) * 0.35 * (q - 0.5);
      p.push([cx + d * Math.cos(ang), cy + d * Math.sin(ang)]);
    }
    const c = L.o.colorBy === 'item' ? r : shade(L, M > 1 ? z / (M - 1) : 0.5);
    const best = tone[r].indexOf(Math.max(...tone[r].map((v) => v ?? -1)));
    const tip = one ? tell(L, D, best, 0) : tell(L, D, r, best);
    L.push({ k: 'poly', p, c, see: clamp(0.62 / Math.sqrt(M) + 0.06, 0.1, 0.7), o: z / M, tip, at: [cx, cy], back: true });
    L.push({ k: 'line', p, w, c, o: z / M, z: mean(val[r]), hit: 3 * u, tip });
  });
  if (L.o.axis) {
    const every = Math.ceil((s * 1.5) / ((R * TAU) / N));
    heads.forEach((h, i) => {
      if (!h || i % every) return;
      const a = turn + (i / N) * TAU;
      const back = Math.cos(a) < -0.01;
      k.text(cx + (R + s * 0.5) * Math.cos(a), cy + (R + s * 0.5) * Math.sin(a), h, { s, w: 600, al: Math.abs(Math.cos(a)) < 0.3 ? 'c' : back ? 'r' : 'l', b: Math.sin(a) < -0.7 ? 'b' : Math.sin(a) > 0.7 ? 't' : 'm' });
    });
  }
  if (M > 1 && M <= 8 && D.rows.some(Boolean)) L.legend = order.map((r, z) => ({ name: D.rows[r], c: L.o.colorBy === 'item' ? r : shade(L, z / (M - 1)) }));
  else legendOf(L, D);
}
