// Terceira leva de luz: aqui o dado vira lugar, tamanho e cor, e ganha nome e dica.
// A conta da luz fica no optics-wild.js e no optics-wild2.js.
import { kit } from './layouts.js';
import { luck, meanOf, meanTip } from './art.js';
import { fieldOf, room, heads, touch, lit, pack, glow, live } from './light.js';
import { items, label, balls, spots, named, frameOf, turn } from './glow.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const o = (L, k, d) => L.o[k] ?? d;
/** Os ajustes na ordem que todo shader daqui espera. */
const dials = (L, more = {}) => {
  const q = [1, o(L, 'bend', 1), o(L, 'weight', 1), o(L, 'rills', 12), o(L, 'blur', 0.4), o(L, 'split', 1), glow(L), o(L, 'sheer', 1), o(L, 'shine', 1), live(L), (o(L, 'spin', 0) || 0) * RAD, (o(L, 'lean', 90) || 0) * RAD, 0, 0, o(L, 'tall', 1), o(L, 'gap', 0.15)];
  for (const [i, v] of Object.entries(more)) q[i] = v;
  return q;
};
/** A página toda: o brilho não é cortado embaixo do título. */
const page = (L) => (L.bleed ? { ...L.bleed } : { x: 0, y: 0, w: L.W, h: L.H });
const turning = (L) => (L.t != null && L.o.orbit ? L.t * TAU : 0);
/** Lugar da câmera: o centro da peça e o tamanho de uma altura inteira. */
function lens(L, B, fit = 1) {
  const { P } = L;
  const z = (Math.min(P.w, P.h) / B.h) * fit * o(L, 'zoom', 1);
  const cx = P.x + P.w / 2 + o(L, 'panX', 0) * P.w;
  const cy = P.y + P.h / 2 + o(L, 'panY', 0) * P.h;
  return { z, cx, cy, u: z * B.h, q: { 0: z, 12: (cx - B.x - B.w / 2) / B.h, 13: -(cy - B.y - B.h / 2) / B.h } };
}
/** Uma lista só não tem linhas: ganha relevo em cima e embaixo. */
function hills(D, n = 9) {
  if (D.R > 2) return D;
  return { ...D, R: D.R * n, val: (D.list ? D.tone : D.val).flatMap((l) => Array.from({ length: n }, (_, i) => l.map((v) => (v ?? 0) * Math.sin(((i + 0.5) / n) * Math.PI)))), tone: D.tone.flatMap((l) => Array.from({ length: n }, () => l)) };
}
/** Uma lista vira grade: cada item no seu quadro. */
function grid(L, D, B, wide = 1) {
  if (D.R > 1 || D.C < 7) return D;
  const n = D.C;
  const C = clamp(Math.round(Math.sqrt((n * B.w * wide) / B.h)), 1, n);
  const R = Math.ceil(n / C);
  const cut = (T, none) => Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => T[0][r * C + c] ?? none));
  return { ...D, R, C, val: cut(D.val, null), tone: cut(D.tone, 0), raw: cut(D.raw, null), rows: [], cols: [], each: D.cols, tip: (r, c) => D.tip(0, r * C + c), boxed: true };
}
const less = (L, D, R) => {
  if (D.R <= R) return D;
  const cut = Array.from({ length: R }, (_, i) => [Math.floor((i * D.R) / R), Math.max(Math.floor((i * D.R) / R) + 1, Math.floor(((i + 1) * D.R) / R))]);
  const mid = (T) => cut.map(([a, b]) => D.val[0].map((_, c) => { let [s, n] = [0, 0]; for (let r = a; r < b; r++) if (T[r][c] != null) (s += T[r][c]), n++; return n ? s / n : null; }));
  return { ...D, R, val: mid(D.val), tone: mid(D.tone).map((l) => l.map((v) => v ?? 0)), rows: cut.map(([a]) => D.rows[a]), raw: mid(D.raw), tip: (r, c) => meanTip(L, D.tip, meanOf(D.raw, ...cut[r], c, c + 1), ...cut[r], c, c + 1) };
};
const averaged = (L) => (L.note = L.lang === 'en' ? 'Averaged to fit' : 'Em médias, pra caber');
const sideNames = (L, D, g) => {
  if (!g.side) return;
  const { k, s, B } = g;
  const every = Math.ceil((s * 1.2) / (B.h / D.R));
  D.rows.forEach((t, r) => r % every === 0 && k.text(B.x - s * 0.6, B.y + ((r + 0.5) * B.h) / D.R, k.fit(t, g.side - s * 0.6, s, 600), { s, w: 600, al: 'r', b: 'm' }));
};
/** Peças planas em linhas e colunas: nome embaixo, nome do lado, dica em cada valor. */
const sheet = (kind, { rows = 48, cols = 160, relief, wall, more, flat } = {}) => (L) => {
  let D = fieldOf(L, { rows, cols });
  if (!D) return L.no('num');
  let g = room(L, D);
  if (wall) {
    const was = D;
    D = grid(L, D, g.B, wall);
    if (D !== was) g = room(L, { ...D, rows: [], cols: [] });
  }
  if (flat && D.R > flat) (D = less(L, D, flat)), averaged(L), (g = room(L, D));
  const F = relief ? hills(D, relief) : D;
  const { B } = g;
  lit(L, kind, B, { ...F, data: pack(F) }, dials(L, more?.(L, B, F)));
  sideNames(L, D, g);
  if (g.named) heads(L, D, g);
  touch(L, B, D, (r, c) => ({ x: B.x + (c * B.w) / D.C, y: B.y + (r * B.h) / D.R, w: B.w / D.C, h: B.h / D.R }));
  if (D.boxed && L.o.values !== false) {
    const [w, h] = [B.w / D.C, B.h / D.R];
    const s = Math.min(g.k.T * 0.95, h * 0.2);
    if (s > 7 * L.u && Math.min(w, h) > 34 * L.u) D.val.forEach((l, r) => l.forEach((v, c) => v != null && g.k.text(B.x + (c + 0.5) * w, B.y + (r + 1) * h - s * 0.75, g.k.fit(String(D.each[r * D.C + c]), w * 0.82, s, 700), { s, w: 700, al: 'c', b: 'm', halo: true })));
  }
};
export const holo = sheet('holo', { wall: 1 });
export const facets = sheet('facets', { rows: 40, cols: 90, wall: 1, more: (L) => ({ 10: o(L, 'spin', 0) * RAD }) });
export const rain = sheet('rain', { rows: 14, cols: 90, more: (L) => ({ 3: clamp(o(L, 'rills', 3), 1, 6) }) });
export const plaid = sheet('plaid', { rows: 24, cols: 40 });
export const papercut = sheet('papercut', { rows: 40, cols: 60, relief: 9, more: (L) => ({ 3: clamp(o(L, 'rills', 9), 2, 24) }) });
export const drip = sheet('drip', { rows: 16, cols: 60 });
/** O céu sangra na página, e o nome de cada cortina fica no pé dela. */
export function aurora(L) {
  let D = fieldOf(L, { rows: 48, cols: 200 });
  if (!D) return L.no('num');
  if (D.R > 24) (D = less(L, D, 24)), averaged(L);
  const { P } = L;
  const k = kit(L);
  const s = k.T * 0.92;
  const B = page(L);
  const names = L.o.axis && D.R > 1 && D.rows.some(Boolean);
  const side = names ? Math.min(P.w * 0.26, Math.max(...D.rows.map((t) => k.wide(t, s, 700))) + s) : 0;
  const A = { x: P.x, w: P.w - side };
  lit(L, 'aurora', B, D, dials(L, { 0: L.bleed ? 9 : 1 - (P.y - B.y) / B.h, 12: (A.x - B.x) / B.w, 13: A.w / B.w }));
  const lines = D.rows.map((t, r) => { const z = D.R > 1 ? r / (D.R - 1) : 0.4; return { t, r, y: B.y + B.h * (1 - (0.24 + 0.05 + (1 - z) * 0.34 + 0.05 * Math.sin(TAU * (0.8 + z * 1.7)))) }; });
  if (names) {
    const list = [...lines].sort((a, b) => a.y - b.y);
    for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + s * 1.12);
    list.forEach((d) => k.text(P.x + P.w, d.y, k.fit(d.t, side, s, 700), { s, w: 700, al: 'r', b: 'm', halo: true }));
  }
  if (L.o.axis && D.cols.some(Boolean)) heads(L, D, { k, s, B: { x: A.x, w: A.w, y: 0, h: P.y + P.h - s * 2.4 } }, (c) => c / Math.max(1, D.C - 1));
  D.val.forEach((l, r) => l.forEach((v, c) => { if (v == null) return; const t = c / Math.max(1, D.C - 1); const z = D.R > 1 ? r / (D.R - 1) : 0.4; const y = B.y + B.h * (1 - (0.29 + (1 - z) * 0.34 + 0.05 * Math.sin(TAU * (t * 0.8 + z * 1.7)))); L.push({ k: 'dot', x: A.x + t * A.w, y, r: 4 * L.u, hit: 8 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) }); }));
}

/** Nomes em volta de uma roda, e uma dica em cada valor. */
function around(L, D, { cx, cy, u }, { spin = 0, flat = 1, at, rim = 0.52, inside }) {
  const k = kit(L);
  const s = k.T * 0.92;
  const spot = (t, r) => ((a) => [cx + Math.sin(a) * r * u, cy - Math.cos(a) * r * u * flat])((t - spin) * TAU);
  D.val.forEach((l, r) => l.forEach((v, c) => {
    if (v == null) return;
    const [t, q] = at(r, c);
    const p = spot(t, q);
    L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) });
  }));
  const list = L.o.axis ? (at.names === 'rows' ? D.rows : D.cols) : [];
  if (!list.some(Boolean)) return;
  const n = list.length;
  const wide = Math.max(...list.map((t) => k.wide(t, s, 600))) + s;
  const every = Math.max(1, Math.ceil((n * Math.max(wide * 0.8, s * 2)) / (TAU * rim * u)));
  list.forEach((t, c) => {
    if (!t || c % every || c > n - every * 0.6) return;
    const p = spot((c + 0.5) / n, rim + (inside ? 0 : 1) * (Math.abs(Math.sin(((c + 0.5) / n - spin) * TAU)) * wide * 0.5 + s) / u);
    k.text(p[0], p[1], t, { s, w: 600, al: 'c', b: 'm', halo: true });
  });
}
const roundRoom = (L, D, names) => (L.o.axis && (names || D.cols).some(Boolean) ? 0.86 : 0.98);
export function tunnel(L) {
  const D = fieldOf(L, { rows: 48, cols: 120 });
  if (!D) return L.no('num');
  const B = frameOf(L);
  const F = D.R < 3 && D.C > 5 ? { ...D, R: 4, val: Array.from({ length: 4 }, (_, r) => D.val[0].map((_, c) => D.val[r % D.R][(c + r * 2) % D.C])), tone: Array.from({ length: 4 }, (_, r) => D.tone[0].map((_, c) => D.tone[r % D.R][(c + r * 2) % D.C])) } : D;
  const e = lens(L, B, 1);
  const dens = Math.max(0.4, o(L, 'rills', 12) * 0.35);
  lit(L, 'tunnel', B, { ...F, data: pack(F) }, dials(L, { ...e.q, 3: dens, 11: L.o.orbit ? 1 : 0 }));
  const spin = o(L, 'spin', 0) / 360;
  const tall = o(L, 'tall', 1);
  around(L, D, e, { spin, rim: 0.42, inside: true, at: (r, c) => ((q) => [(c + 0.5) / D.C, q > 0.03 && q < 1.4 ? q : 9])((0.5 * tall * dens) / (r + 0.5 + Math.max(0, Math.ceil((0.5 * tall * dens) / 0.7 / D.R - 1)) * D.R)) });
}
export function vortex(L) {
  let D = fieldOf(L, { rows: 24, cols: 240 });
  if (!D) return L.no('num');
  if (D.R < 3) {
    // poucas linhas: cada uma volta em mais de um braço
    const n = Math.ceil(6 / D.R);
    D = { ...D, R: D.R * n, val: Array.from({ length: n }, () => D.val).flat(), tone: Array.from({ length: n }, () => D.tone).flat(), rows: D.rows, own: D.R };
  }
  const B = page(L);
  const flat = Math.max(0.14, Math.sin(o(L, 'lean', 62) * RAD));
  const { P } = L;
  const e = lens(L, B, Math.min(1.25, Math.min(P.w, P.h / flat) / Math.min(P.w, P.h)));
  const spin = o(L, 'spin', 0) / 360 + turning(L) / TAU;
  lit(L, 'vortex', B, { ...D, data: pack(D) }, dials(L, { ...e.q, 10: spin * TAU, 11: Math.asin(flat), 3: o(L, 'rills', 6), 14: o(L, 'hole', 0.5) * 2 }));
  const k = kit(L);
  const bend = o(L, 'bend', 1);
  const eye = o(L, 'hole', 0.5) * 0.44;
  const place = (r, c) => {
    const q = eye + (1 - (c + 0.5) / D.C) * (1 - eye);
    const a = ((r + 0.5) / D.R - spin + bend * (0.42 * Math.log(Math.max(q, 0.02)) + 0.1 * q)) * TAU;
    return [e.cx + (Math.sin(a) * q * e.u) / 2.05, e.cy - (Math.cos(a) * q * e.u * flat) / 2.05];
  };
  const rows = D.own || D.R;
  for (let r = 0; r < rows; r++) for (let c = 0; c < D.C; c++) if (D.val[r][c] != null) { const p = place(r, c); L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) }); }
  if (L.o.axis && D.rows.some(Boolean)) {
    const s = k.T * 0.92;
    const every = Math.ceil((rows * s * 1.6) / (e.u * flat * 1.2));
    for (let r = 0; r < rows; r += every) { const p = place(r, Math.round(D.C * 0.06)); k.text(p[0], p[1], D.rows[r], { s, w: 700, al: 'c', b: 'm', halo: true }); }
  }
}
export function kaleido(L) {
  let D = fieldOf(L, { rows: 9, cols: 22 });
  if (!D) return L.no('num');
  if (D.R < 2) D = grid(L, D, { w: 2, h: 1 }, 1);
  const B = frameOf(L);
  const e = lens(L, B, 1.5);
  const n = Math.max(2, Math.round(o(L, 'rills', 8)));
  const spin = o(L, 'spin', 0) * RAD + turning(L);
  lit(L, 'kaleido', B, { ...D, data: pack(D) }, dials(L, { ...e.q, 3: n, 10: spin }));
  const bend = o(L, 'bend', 0.4);
  D.val.forEach((l, r) => l.forEach((v, c) => {
    if (v == null) return;
    for (let i = 0; i < Math.min(n, 12); i++) {
      const t = (c + 0.5) / D.C;
      const a = ((r + 0.5) / D.R) * (Math.PI / n) + (i * TAU) / n - bend * 0.5 * t - spin;
      L.push({ k: 'dot', x: e.cx + (Math.cos(a) * t * e.u) / 1.55, y: e.cy - (Math.sin(a) * t * e.u) / 1.55, r: 3 * L.u, hit: 6 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) });
    }
  }));
}
export function vinyl(L) {
  let D = fieldOf(L, { rows: 40, cols: 366 });
  if (!D) return L.no('num');
  if (D.R > D.C * 2) D = turn(D);
  if (D.R > 24) (D = less(L, D, 24)), averaged(L);
  const B = page(L);
  const flat = Math.max(0.14, Math.sin(o(L, 'lean', 90) * RAD));
  const { P } = L;
  const e = lens(L, B, (Math.min(P.w, P.h / flat) / Math.min(P.w, P.h)) * roundRoom(L, D));
  const spin = o(L, 'spin', 0) / 360 + turning(L) / TAU;
  lit(L, 'vinyl', B, { ...D, data: pack(D) }, dials(L, { ...e.q, 10: spin * TAU, 11: Math.asin(flat), 3: o(L, 'rills', 16) }));
  around(L, D, e, { spin, flat, rim: 0.5, at: (r, c) => [(c + 0.5) / D.C, (0.3 + (1 - (r + 0.5) / D.R) * 0.67) / 2.06] });
  if (L.o.axis && D.rows.some(Boolean) && D.R > 1 && D.R < 13) {
    const k = kit(L);
    const s = Math.min(k.T * 0.92, ((0.67 / 2.06) * e.u * flat * 0.8) / D.R);
    if (s > 7.5 * L.u) D.rows.forEach((t, r) => k.text(e.cx, e.cy - ((0.3 + (1 - (r + 0.5) / D.R) * 0.67) / 2.06) * e.u * flat, t, { s, w: 700, al: 'c', b: 'm', halo: true }));
  }
}
export function trunk(L) {
  let D = fieldOf(L, { rows: 160, cols: 160 });
  if (!D) return L.no('num');
  if (D.R > D.C * 1.5) D = turn(D);
  if (D.R > 24) (D = less(L, D, 24)), averaged(L);
  // cada linha soma os próprios valores, do miolo até a casca
  const t = new Float32Array(D.R * D.C * 4);
  const all = D.val.map((l) => l.map((v) => 0.12 + Math.max(0, v ?? 0)));
  const edge = all.map((l) => { let s = 0; const sum = l.reduce((a, b) => a + b, 0); return l.map((v) => (s += v) / sum); });
  D.val.forEach((l, r) => l.forEach((v, c) => t.set([edge[r][c], D.tone[r][c] ?? 0, luck(c, 5), 1 + 5 * (v ?? 0)], (r * D.C + c) * 4)));
  const B = page(L);
  const spin = o(L, 'spin', 0) / 360;
  const names = L.o.axis && D.R > 1 && D.rows.some(Boolean);
  const e = lens(L, B, names ? 0.86 : 0.96);
  const h0 = o(L, 'hole', 0.4) * 0.35;
  lit(L, 'trunk', B, { ...D, data: t }, dials(L, { ...e.q, 14: h0 / 0.14, 5: o(L, 'split', 0) }));
  const at = (r, c) => [(r + 0.5) / D.R, (h0 + (((c ? edge[r][c - 1] : 0) + edge[r][c]) / 2) * (1 - h0)) / 2.08];
  at.names = 'rows';
  around(L, D, e, { spin, rim: 0.5, at });
  if (D.R < 2) D.val[0].forEach((v, c) => v != null && [0.25, 0.5, 0.75].forEach((a) => { const q = at(0, c)[1]; L.push({ k: 'dot', x: e.cx + Math.sin(a * TAU) * q * e.u, y: e.cy - Math.cos(a * TAU) * q * e.u, r: 4 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(0, c) }); }));
  if (L.o.axis && D.cols.some(Boolean)) {
    const k = kit(L);
    const s = k.T * 0.86;
    let low = 1e9;
    for (let c = D.C - 1; c >= 0; c--) {
      const a = (0.5 / D.R) * TAU - spin * TAU;
      const q = at(0, c)[1] * e.u;
      const [x, y] = D.R > 1 ? [e.cx + Math.sin(a) * q, e.cy - Math.cos(a) * q] : [e.cx, e.cy + q];
      const d = D.R > 1 ? q : q;
      if (Math.abs(d - low) < s * 1.15) continue;
      low = d;
      k.text(x, y, D.cols[c], { s, w: 700, al: 'c', b: 'm', halo: true });
    }
  }
}

// ---- volumes: a câmera dá a volta ------------------------------------------------------
/** Os maiores ganham nome no lugar em que aparecem. */
function peaks(L, D, place, most = 7) {
  if (L.o.values === false) return;
  const k = kit(L);
  const s = k.T * 0.92;
  const used = [];
  const said = new Set();
  const list = [];
  D.val.forEach((l, r) => l.forEach((v, c) => { if (v == null) return; const p = place(r, c, v); if (!p) return; L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: D.tip(r, c) }); list.push([v, p, r, c]); }));
  list.sort((a, b) => b[0] - a[0]);
  for (const [, p, r, c] of list) {
    if (used.length >= most) break;
    const tip = D.tip(r, c);
    const t = D.R > 1 ? [D.rows[r], D.cols[c]].filter(Boolean).join(', ') || tip[0] : D.cols[c] || tip[0];
    if (said.has(t)) continue;
    const w = k.wide(String(t), s, 700) / 2;
    const x = clamp(p[0], L.P.x + w, L.P.x + L.P.w - w);
    const y = clamp(p[1], L.P.y + s * 2, L.P.y + L.P.h - s);
    if (used.some((b) => Math.abs(b[0] - x) < b[2] + w + s && Math.abs(b[1] - y) < s * 3.2)) continue;
    used.push([x, y, w]);
    said.add(t);
    label(L, k, x, y - s * 0.7, { t: String(t), tip: ['', '', tip.at(-1)] }, s);
  }
}
export function planet(L) {
  const D = fieldOf(L, { rows: 48, cols: 160 });
  if (!D) return L.no('num');
  const F = hills(D, 8);
  const B = page(L);
  const e = lens(L, B, 1.12);
  const [spin, lean] = [o(L, 'spin', 0) * RAD + turning(L), clamp(o(L, 'lean', 20), -89, 89) * RAD];
  lit(L, 'planet', B, { ...F, data: pack(F) }, dials(L, { ...e.q, 10: spin, 11: lean, 3: o(L, 'rills', 0) }));
  const most = D.R < 3 ? 0.5 : 0;
  peaks(L, D, (r, c) => {
    const lat = (most ? 0.5 : (r + 0.5) / D.R) * Math.PI;
    const lon = ((c + 0.5) / D.C - 0.5) * TAU;
    const m = [Math.sin(lat) * Math.sin(lon), Math.cos(lat), Math.sin(lat) * Math.cos(lon)];
    // o contrário do que o shader faz com o raio
    const [cx, sx] = [Math.cos(spin), Math.sin(spin)];
    const a = [m[0] * cx - m[2] * sx, m[1], m[0] * sx + m[2] * cx];
    const [cy, sy] = [Math.cos(-lean), Math.sin(-lean)];
    const n = [a[0], a[1] * cy - a[2] * sy, a[1] * sy + a[2] * cy];
    return n[2] < 0.25 ? null : [e.cx + n[0] * 0.4 * e.u, e.cy - n[1] * 0.4 * e.u];
  });
}
export function torus(L) {
  let D = fieldOf(L, { rows: 40, cols: 160 });
  if (!D) return L.no('num');
  if (D.R < 3) D = { ...D, R: D.R * 6, val: D.val.flatMap((l) => Array(6).fill(l)), tone: D.tone.flatMap((l) => Array(6).fill(l)), rows: D.rows.flatMap((t) => Array(6).fill(t)), tip: ((t) => (r, c) => t(Math.floor(r / 6), c))(D.tip) };
  const B = page(L);
  const e = lens(L, B, 1.04);
  const [spin, lean] = [o(L, 'spin', 0) * RAD + turning(L), clamp(o(L, 'lean', 42), 5, 88) * RAD];
  lit(L, 'torus', B, { ...D, data: pack(D) }, dials(L, { ...e.q, 10: spin, 11: lean }));
  const f = [-Math.cos(lean) * Math.sin(spin), -Math.sin(lean), -Math.cos(lean) * Math.cos(spin)];
  const r0 = [Math.cos(spin), 0, -Math.sin(spin)];
  const up = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
  const s = up[1] < 0 ? -1 : 1;
  const fat = 0.085 * o(L, 'weight', 1);
  peaks(L, D, (r, c, v) => {
    const a = ((c + 0.5) / D.C - 0.5) * TAU;
    const b = ((r + 0.5) / D.R - 0.5 - o(L, 'bend', 0) * 0.5 * ((c + 0.5) / D.C)) * TAU;
    const w = fat + 0.055 * o(L, 'tall', 1) * v;
    const k = 0.3 + Math.cos(b) * w;
    const n = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    if (n[0] * f[0] + n[1] * f[1] + n[2] * f[2] > -0.15) return null;
    const p = [Math.sin(a) * k, Math.sin(b) * w, Math.cos(a) * k];
    return [e.cx + (p[0] * r0[0] + p[2] * r0[2]) * e.u, e.cy - s * (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) * e.u];
  }, 5);
}
/** Tabela comprida e fina: dobra em quarteirões, com uma rua vazia entre cada um. */
function blocks(D) {
  const wide = D.C >= D.R;
  const [long, thin] = wide ? [D.C, D.R] : [D.R, D.C];
  if (long < thin * 3) return D;
  const n = Math.max(2, Math.round(Math.sqrt(long / (thin + 1))));
  const C = Math.ceil(long / n);
  const R = n * (thin + 1) - 1;
  const from = (r, c) => { const [b, k] = [Math.floor(r / (thin + 1)), r % (thin + 1)]; const i = b * C + c; return k === thin || i >= long ? null : wide ? [k, i] : [i, k]; };
  const cut = (T, none) => Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => { const p = from(r, c); return (p && T[p[0]][p[1]]) ?? none; }));
  return { ...D, R, C, val: cut(D.val, null), tone: cut(D.tone, 0), raw: cut(D.raw, null), rows: [], cols: [], tip: (r, c) => { const p = from(r, c); return p ? D.tip(...p) : ['']; } };
}
export function city(L) {
  const { P } = L;
  let D = fieldOf(L, { rows: 40, cols: 60 });
  if (!D) return L.no('num');
  D = D.R > 1 ? blocks(D) : grid(L, D, { w: 1, h: 1 });
  const B = page(L);
  const [spin, lean] = [o(L, 'spin', 38) * RAD + turning(L), clamp(o(L, 'lean', 32), 8, 88) * RAD];
  const H = o(L, 'tall', 1) * Math.max(1.2, Math.min(D.R, D.C) * 0.62);
  const rt = [Math.cos(spin), -Math.sin(spin)];
  const up = [-Math.sin(lean) * Math.sin(spin), -Math.sin(lean) * Math.cos(spin), Math.cos(lean)];
  // cabe a cidade inteira, com os prédios de pé
  let b = [1e9, -1e9, 1e9, -1e9];
  const put = (x, y, z) => { const s = [x * rt[0] + y * rt[1], x * up[0] + y * up[1] + z * up[2]]; b = [Math.min(b[0], s[0]), Math.max(b[1], s[0]), Math.min(b[2], s[1]), Math.max(b[3], s[1])]; return s; };
  if (L.o.orbit) { const q = Math.hypot(D.C, D.R) / 2; b = [-q, q, -q * Math.sin(lean), q * Math.sin(lean) + H * Math.cos(lean)]; } else D.val.forEach((l, r) => l.forEach((v, c) => { const [x, y] = [c - D.C / 2, r - D.R / 2]; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + i, y + j, 0), put(x + i, y + j, (v ?? 0) * H); }));
  const span = Math.max((b[1] - b[0]) / (P.w / B.h), (b[3] - b[2]) / (P.h / B.h)) * 1.03;
  const [mx, my] = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2];
  const z = o(L, 'zoom', 1);
  const [cx, cy] = [P.x + P.w / 2 + o(L, 'panX', 0) * P.w - (mx / span) * B.h * z, P.y + P.h / 2 + o(L, 'panY', 0) * P.h + (my / span) * B.h * z];
  lit(L, 'city', B, { ...D, data: pack(D) }, dials(L, { 0: z, 1: span, 3: 0, 10: spin, 11: lean, 12: (cx - B.x - B.w / 2) / B.h, 13: -(cy - B.y - B.h / 2) / B.h, 14: H, 15: o(L, 'gap', 0.3) }));
  const see = (c, r, h) => { const [x, y] = [c - D.C / 2, r - D.R / 2]; return [cx + ((x * rt[0] + y * rt[1]) / span) * B.h * z, cy - ((x * up[0] + y * up[1] + h * up[2]) / span) * B.h * z]; };
  const each = D.each ? { ...D, rows: [], cols: [], val: D.val } : D;
  peaks(L, D.each ? { ...each, R: 1, val: D.val, cols: [], tip: D.tip } : D, (r, c, v) => see(c + 0.5, r + 0.5, v * H), 8);
}
export function helix(L) {
  const list = items(L, 120);
  if (!list) return L.no('num');
  const k = kit(L);
  const B = frameOf(L);
  const e = lens(L, B, 1);
  const data = new Float32Array(list.length * 4);
  list.forEach((d, i) => data.set([clamp(d.q, 0, 1), clamp(d.tone, 0, 1), 1, luck(i, 3)], i * 4));
  const n = list.length;
  const wide = B.w > B.h;
  const turns = Math.max(1, Math.round(o(L, 'rills', 3)));
  const L0 = Math.max(B.w, B.h) / B.h;
  const zoom = o(L, 'zoom', 1);
  const amp = 0.19 * o(L, 'tall', 1) * Math.min(1, B.w / B.h + 0.15);
  const spin = o(L, 'spin', 0) * RAD;
  lit(L, 'helix', B, { data, nx: n, ny: 1 }, dials(L, { ...e.q, 0: zoom, 3: turns, 10: spin, 11: L.o.orbit ? 1 : 0 }));
  const s = Math.min(k.T * 0.95, ((L0 * 0.94 * B.h) / n) * zoom * 0.62);
  const put = (x, y) => { const q = wide ? [y, -x] : [x, y]; const [c, z] = [Math.cos(spin), Math.sin(spin)]; const [a, b] = [q[0] * c - q[1] * z, q[0] * z + q[1] * c]; return [e.cx + a * zoom * B.h, e.cy - b * zoom * B.h]; };
  list.forEach((d, i) => {
    const y = (0.5 - (i + 0.5) / n) * L0 * 0.94;
    for (const t of [-0.6, 0, 0.6]) { const p = put(amp * t, y); L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 8 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip }); }
    if (L.o.values === false || wide || Math.abs(spin) > 0.3) return;
    const every = Math.max(1, Math.ceil((8.5 * L.u) / s));
    if (i % every) return;
    const p = put(amp, y);
    const z = Math.max(s, 8.5 * L.u);
    k.text(p[0] + z, p[1], k.fit(d.t, L.P.x + L.P.w - p[0] - z, z, 700), { s: z, w: 700, b: 'm', halo: true });
    const a = put(-amp, y);
    k.text(a[0] - z, a[1], d.tip[2], { s: z, w: 500, b: 'm', al: 'r', halo: true });
  });
  if (L.o.values === false || !wide || Math.abs(spin) > 0.3) return;
  // deitada: os maiores primeiro, embaixo da fita, enquanto não encostarem
  const t = k.T * 0.92;
  const used = [];
  for (const [i, d] of [...list.entries()].sort((a, b) => b[1].q - a[1].q)) {
    const p = put(amp, (0.5 - (i + 0.5) / n) * L0 * 0.94);
    const w = Math.max(k.wide(String(d.t), t, 700), k.wide(String(d.tip[2] ?? ''), t * 0.85, 500)) / 2;
    const x = clamp(p[0], L.P.x + w, L.P.x + L.P.w - w);
    if (p[0] < L.P.x || p[0] > L.P.x + L.P.w || used.some((u) => Math.abs(u[0] - x) < u[1] + w + t)) continue;
    used.push([x, w]);
    const y = Math.min(p[1] + t * 2.2, L.P.y + L.P.h - t * 1.6);
    k.text(x, y, d.t, { s: t, w: 700, b: 'm', al: 'c', halo: true });
    k.text(x, y + t * 1.1, d.tip[2], { s: t * 0.85, w: 500, b: 'm', al: 'c', halo: true });
  }
}

// ---- corpos: um por dado, arrumados na página -------------------------------------------
const bodies = (kind, { most = 90, gap = 1.04, base = 0.08, full = 0.97, lift = 0, second, more, tag } = {}) => (L) => {
  const list = items(L, most)?.filter((d) => d.q > 0);
  if (!list?.length) return L.no('positive');
  const k = kit(L);
  const B = kind === 'agate' || kind === 'gravity' ? frameOf(L) : page(L);
  const pull = 1 + (o(L, 'gap', 0.15) - 0.15);
  const at = balls(L, list, { gap: (typeof gap === 'function' ? gap(L) : gap) * pull, base, full }).map(([x, y, r]) => [x + o(L, 'panX', 0) * L.P.w, y + o(L, 'panY', 0) * L.P.h - r * lift, r]);
  let data = spots(L, list, at, B);
  if (second) {
    const t = new Float32Array(data.length * 2);
    t.set(data);
    list.forEach((d, i) => t.set(second(L, d, i), data.length + i * 4));
    data = t;
  }
  lit(L, kind, B, { data, nx: list.length, ny: second ? 2 : 1 }, dials(L, more?.(L, list)));
  named(L, k, list, tag ? at.map(tag) : at);
};
export const harmonic = bodies('harmonic', { most: 60, gap: 1.02, second: (L, d, i) => { const n = Math.max(1, Math.round(o(L, 'rills', 6))); const a = 1 + Math.round(clamp(d.q, 0, 1) * n); return [a, a + 1 + (i % 2), 0.4 + luck(i, 7) * 2.2, 0]; }, tag: ([x, y, r]) => [x, y, r * 0.8] });
export const ferro = bodies('ferro', { gap: 1.12, more: (L) => ({ 3: Math.max(2, o(L, 'rills', 5)) }) });
export const bokeh = bodies('bokeh', { most: 140, gap: (L) => 1.02 - 0.34 * o(L, 'overlap', 1), more: (L) => ({ 3: Math.round(o(L, 'rills', 6)) }) });
export const gravity = bodies('gravity', { most: 60, gap: 1.6, base: 0.05, full: 0.92 });
export const soap = bodies('soap', { gap: 1.0, more: (L) => ({ 3: Math.max(0.5, o(L, 'bands', 3)) }) });
export const jelly = bodies('jelly', { most: 60, gap: 1.16, full: 0.92, lift: 0.22, more: (L) => ({ 3: clamp(Math.round(o(L, 'rills', 9)), 0, 14) }), tag: ([x, y, r]) => [x, y - r * 0.1, r * 0.85] });
export const agate = bodies('agate', { gap: 1.0, base: 0.12 });
export const flakes = bodies('flakes', { gap: 1.05, second: (L, d, i) => [2 + Math.round(clamp(d.q, 0, 1) * Math.min(10, o(L, 'rills', 6))), luck(i, 3), luck(i, 9), 0] });
/** O vitral ocupa a página toda: as sementes se espalham pelo valor até encher. */
export function vitral(L) {
  const list = items(L, 140)?.filter((d) => d.q > 0);
  if (!list?.length) return L.no('positive');
  const k = kit(L);
  const B = frameOf(L);
  const at = balls(L, list, { gap: 1, base: 0.1, full: 1 });
  let b = [1e9, 1e9, -1e9, -1e9];
  at.forEach(([x, y, r]) => (b = [Math.min(b[0], x - r), Math.min(b[1], y - r), Math.max(b[2], x + r), Math.max(b[3], y + r)]));
  const [fx, fy] = [B.w / (b[2] - b[0]), B.h / (b[3] - b[1])];
  const z = o(L, 'zoom', 1);
  const [mx, my] = [B.x + B.w / 2 + o(L, 'panX', 0) * L.P.w, B.y + B.h / 2 + o(L, 'panY', 0) * L.P.h];
  const put = at.map(([x, y, r]) => [mx + ((x - (b[0] + b[2]) / 2) * fx) * z, my + ((y - (b[1] + b[3]) / 2) * fy) * z, r * Math.sqrt(fx * fy) * z]);
  lit(L, 'vitral', B, { data: spots(L, list, put, B), nx: list.length, ny: 1 }, dials(L));
  const { P } = L;
  named(L, k, list, put.map(([x, y, r]) => [x, clamp(y, P.y + k.T, P.y + P.h - k.T), r * 0.86]));
}

// ---- filas: um lugar pra cada nome ------------------------------------------------------
function feet(L, k, list, B, y, s, { up } = {}) {
  if (!L.o.axis) return;
  const step = B.w / list.length;
  const wide = Math.max(...list.map((d) => k.wide(d.t, s, 700))) + s * 0.7;
  const every = Math.max(1, Math.ceil(wide / step));
  let end = -1e9;
  list.forEach((d, i) => {
    if (i % every) return;
    const w = k.wide(d.t, s, 700) / 2;
    const at = clamp(B.x + (i + 0.5) * step, L.P.x + w, L.P.x + L.P.w - w);
    if (at - w < end) return;
    end = at + w + s * 0.4;
    k.text(at, y, d.t, { s, w: 700, al: 'c', b: up ? 'b' : 't', halo: true });
    if (L.o.values !== false) k.text(at, y + s * 1.15, d.tip[2], { s: s * 0.86, w: 500, al: 'c', b: up ? 'b' : 't', halo: true });
  });
}
const line = (list) => {
  const t = new Float32Array(list.length * 4);
  list.forEach((d, i) => t.set([clamp(d.q, 0, 1), clamp(d.tone, 0, 1), 1, luck(i, 3)], i * 4));
  return t;
};
export function flames(L) {
  const list = items(L, 90);
  if (!list) return L.no('num');
  const k = kit(L);
  const F = page(L);
  const s = k.T * 0.92;
  const B = { x: L.P.x, y: F.y, w: L.P.w, h: F.h };
  const side = { 10: (B.x - F.x) / F.w, 11: B.w / F.w };
  const foot = L.P.y + L.P.h - (L.o.axis ? s * 3 : s);
  lit(L, 'flames', F, { data: line(list), nx: list.length, ny: 1 }, dials(L, { ...side, 12: 1 - (foot - B.y) / B.h, 14: o(L, 'tall', 1) * clamp((foot - L.P.y) / Math.max(1, foot - B.y), 0.2, 1) }));
  const step = B.w / list.length;
  list.forEach((d, i) => { const h = (0.045 + 0.8 * clamp(d.q, 0, 1)) * o(L, 'tall', 1) * (foot - L.P.y); L.push({ k: 'rect', x: B.x + i * step, y: foot - h, w: step, h, c: 'fg', see: 0, ghost: true, block: true, o: 0, tip: d.tip }); });
  feet(L, k, list, B, foot + s * 0.6, s);
}
export function bolts(L) {
  const list = items(L, 60);
  if (!list) return L.no('num');
  const k = kit(L);
  const F = page(L);
  const s = k.T * 0.92;
  const B = { x: L.P.x, y: F.y, w: L.P.w, h: F.h };
  const side = { 10: (B.x - F.x) / F.w, 11: B.w / F.w };
  const sky = L.P.y + L.P.h * 0.06;
  const low = L.P.y + L.P.h - (L.o.axis ? s * 3 : 0);
  const up = 1 - (sky - B.y) / B.h;
  const tall = o(L, 'tall', 1) * ((low - sky) / Math.max(1, B.y + B.h - sky));
  lit(L, 'bolts', F, { data: line(list), nx: list.length, ny: 1 }, dials(L, { ...side, 12: up, 14: tall, 3: clamp(Math.round(o(L, 'rills', 4)), 0, 8) }));
  const step = B.w / list.length;
  list.forEach((d, i) => L.push({ k: 'rect', x: B.x + i * step, y: sky, w: step, h: (0.03 + 0.92 * clamp(d.q, 0, 1)) * (low - sky) * o(L, 'tall', 1), c: 'fg', see: 0, ghost: true, block: true, o: 0, tip: d.tip }));
  feet(L, k, list, B, low + s * 0.6, s);
}
export function prisma(L) {
  const list = items(L, 40)?.filter((d) => d.q > 0);
  if (!list?.length) return L.no('positive');
  const k = kit(L);
  const B = page(L);
  const { P } = L;
  const all = list.reduce((a, d) => a + Math.max(0, d.v), 0) || 1;
  const t = new Float32Array(list.length * 4);
  let s0 = 0;
  // cada faixa pega a cor do lugar dela no leque, como num arco-íris
  const rank = L.o.colorBy === 'value' || list.some((d) => d.g != null);
  list.forEach((d, i) => { const w = Math.max(0, d.v) / all; (d.a = s0), (d.b = s0 += w); t.set([d.a, d.b, rank ? clamp(d.tone, 0, 1) : 1 - (d.a + d.b) / 2, luck(i, 3)], i * 4); });
  lit(L, 'prisma', B, { data: t, nx: list.length, ny: 1 }, dials(L, { 3: Math.max(0.5, o(L, 'rills', 6)), 15: o(L, 'gap', 0.08) }));
  const tall = B.w / B.h < 0.95;
  const [len, wide] = tall ? [B.h, B.w] : [B.w, B.h];
  const pow = 1 + 0.6 * clamp(o(L, 'bend', 1) * 0.5, 0, 1);
  const half = (x) => (0.012 + (0.46 * o(L, 'tall', 1) - 0.012) * x ** pow) * wide;
  const s = k.T;
  const put = (x, f) => { const a = len * (0.3 + 0.7 * x); const q = (f - 0.5) * 2 * half(x); return tall ? [B.x + B.w / 2 - q, B.y + a] : [B.x + a, B.y + B.h / 2 + q]; };
  list.forEach((d) => {
    const mid = (d.a + d.b) / 2;
    for (const x of [0.3, 0.5, 0.7, 0.9]) { const p = put(x, mid); L.push({ k: 'dot', x: p[0], y: p[1], r: Math.max(4 * L.u, (d.b - d.a) * half(x) * 0.8), hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip }); }
    if (L.o.values === false) return;
    const edge = tall ? (P.y + P.h - B.y - s * 1.6) / len : (P.x + P.w - B.x) / len;
    const x = clamp((edge - 0.3) / 0.7, 0.2, 1);
    const room = (d.b - d.a) * 2 * half(x);
    const p = put(x, mid);
    if (tall) { const w = Math.max(k.wide(d.t, s, 700), k.wide(d.tip[2], s * 0.86, 500)); if (room > w + s * 0.6) label(L, k, p[0], p[1], d, s); } else if (room > s * 1.25) k.text(p[0], p[1], `${d.t}  ${d.tip[2]}`, { s, w: 700, al: 'r', b: 'm', halo: true });
  });
}
export function lasers(L) {
  const list = items(L, 120);
  if (!list) return L.no('num');
  const k = kit(L);
  const B = page(L);
  const { P } = L;
  const s = k.T * 0.92;
  const arc = 160 * RAD;
  const spin = o(L, 'spin', 0) * RAD;
  const n = list.length;
  const [ox, oy] = [P.x + P.w / 2 + o(L, 'panX', 0) * P.w, P.y + P.h * 0.98 + o(L, 'panY', 0) * P.h];
  const room = Math.max(...list.map((d) => k.wide(d.t, s, 700))) + s;
  const far = (a) => Math.min((P.w / 2 - (L.o.values === false ? 0 : room * 0.6)) / Math.max(0.02, Math.abs(Math.sin(a))), (P.h * 0.98 - s * 2) / Math.max(0.05, Math.cos(a)));
  const reach = Math.min(P.h * 0.9, P.w * 0.95) * o(L, 'zoom', 1);
  const t = new Float32Array(n * 4);
  // o maior no meio e os outros abrindo pros lados
  const order = L.o.order === 'around' ? list.map((_, i) => i) : list.map((_, i) => (i % 2 ? Math.floor(n / 2) + (i + 1) / 2 : Math.floor(n / 2) - i / 2)).map((v) => ((v % n) + n) % n);
  list.forEach((d, i) => { d.a = (n > 1 ? (order[i] / (n - 1) - 0.5) * arc : 0) + spin; d.r = Math.min((0.08 + 0.92 * clamp(d.q, 0, 1)) * reach * o(L, 'tall', 1), L.o.zoom > 1 ? 1e9 : far(d.a)); t.set([d.r / B.h, d.a, clamp(d.tone, 0, 1), luck(i, 3)], i * 4); });
  lit(L, 'lasers', B, { data: t, nx: n, ny: 1 }, dials(L, { 12: (ox - B.x - B.w / 2) / B.h, 13: -(oy - B.y - B.h / 2) / B.h, 14: 1, 3: Math.max(0.5, o(L, 'rills', 8)) }));
  const used = [];
  list.forEach((d) => {
    const at = (q) => [ox + Math.sin(d.a) * d.r * q, oy - Math.cos(d.a) * d.r * q];
    for (const q of [0.4, 0.7, 1]) { const p = at(q); L.push({ k: 'dot', x: p[0], y: p[1], r: 4 * L.u, hit: 8 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip }); }
    const p = at(1 + (s * 1.5) / d.r);
    const w = k.wide(d.t, s, 700) / 2;
    // nome não encosta em nome, nem no clarão de onde os feixes saem
    if (oy - p[1] < s * 5 && Math.abs(p[0] - ox) < w + s * 5) return;
    if (used.some((b) => Math.abs(b[0] - p[0]) < b[2] + w + s * 1.2 && Math.abs(b[1] - p[1]) < s * 2.9)) return;
    used.push([p[0], p[1], w]);
    label(L, k, clamp(p[0], P.x + w, P.x + P.w - w), p[1], d, s);
  });
}
export function neon(L) {
  const list = items(L, 24);
  if (!list) return L.no('num');
  const k = kit(L);
  const B = page(L);
  const { P } = L;
  const n = list.length;
  const s = k.T * 0.92;
  const names = L.o.values !== false;
  const side = names ? Math.min(P.w * 0.3, Math.max(...list.map((d) => k.wide(`${d.t}  ${d.tip[2]}`, s, 700))) + s) : 0;
  const z = o(L, 'zoom', 1);
  const Rm = Math.min((P.w - side) / 2, P.h * 0.92) * z;
  const cx = P.x + side + (P.w - side) / 2 + o(L, 'panX', 0) * P.w;
  const top = P.y + (P.h - Math.min(P.h, Rm * 2.1)) / 2 + o(L, 'panY', 0) * P.h;
  const base = Math.min(P.y + P.h, top + Rm * 2.1);
  const hole = clamp(o(L, 'hole', 0.25), 0, 0.85);
  lit(L, 'neon', B, { data: line(list), nx: n, ny: 1 }, dials(L, { 1: hole, 12: -(top - B.y - B.h / 2) / B.h, 13: -(base - B.y - B.h / 2) / B.h, 14: Rm / B.h, 10: (cx - B.x - B.w / 2) / B.h }));
  const gap = (Rm * (1 - hole)) / n;
  const leg = Math.max(0, base - top - Rm);
  list.forEach((d, i) => {
    const r = Rm - (i + 0.5) * gap;
    const len = Math.PI * r + 2 * leg;
    for (let j = 0; j <= 12; j++) {
      const t = (j / 12) * len;
      const p = t < leg ? [cx - r, base - t] : t > leg + Math.PI * r ? [cx + r, top + Rm + (t - leg - Math.PI * r)] : ((a) => [cx - Math.cos(a) * r, top + Rm - Math.sin(a) * r])((t - leg) / r);
      L.push({ k: 'dot', x: p[0], y: p[1], r: gap * 0.3, hit: gap * 0.5, c: 'fg', see: 0, ghost: true, o: 0, tip: d.tip });
    }
  });
  // o nome entra embaixo, do lado de fora, com um degrau pra cada tubo
  if (names && side) {
    const step = Math.min(s * 1.35, (base - top) / n);
    if (step >= s * 0.95) list.forEach((d, i) => k.text(P.x + side - s, base - (n - 1 - i + 0.5) * step, `${k.fit(d.t, side - s * 1.4 - k.wide(d.tip[2], s, 700), s, 700)}  ${d.tip[2]}`, { s, w: 700, al: 'r', b: 'm', halo: true }));
  }
}
