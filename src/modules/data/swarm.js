// Um ponto pra cada dado. Milhares deles, em 3D, com foco e desfoque de lente.
import { kit, packed } from './layouts.js';
import { oneOf, tell, clothOf, luck } from './art.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const GOLD = Math.PI * (3 - Math.sqrt(5));
export const FORMS = ['auto', 'disc', 'flower', 'wave', 'sphere', 'galaxy', 'ring', 'tunnel', 'groups'];
export const SPECKS = ['mix', 'disc', 'pixel', 'square', 'ring', 'cross', 'bar'];
const kept = new WeakMap();

/** Todos os valores da tabela, na ordem. Poucos? Cada um vira muitos pontos iguais. */
export function gather(L) {
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  const all = [];
  const [R, C] = [f.names.length, f.series.length];
  const m = f.series.map((s) => s.name);
  f.names.forEach((n, r) => f.series.forEach((s, c) => s.vals[r] != null && all.push({ v: s.vals[r], r, c, g: f.groups ? f.groupNames.indexOf(f.groups[r]) : -1 })));
  return { f, all, R, C, m };
}
const nice = (v) => ((p) => [1, 2, 5, 10].map((k) => k * p).find((k) => k >= v))(10 ** Math.floor(Math.log10(v)));

export function cosmos(L) {
  const key = JSON.stringify([L.o.form, L.o.density, L.o.tall, L.o.sizeLo, L.o.sizeHi, L.o.dots, L.o.colorBy, L.o.order, L.W, L.H, L.lang, L.P]);
  if (!kept.has(L.table)) kept.set(L.table, new Map());
  const box = kept.get(L.table);
  if (!box.has(key)) box.size > 6 && box.clear(), box.set(key, make(L));
  const S = box.get(key);
  if (!S) return L.no('num');
  const { P } = L;
  const B = L.bleed ? { ...L.bleed } : { x: 0, y: P.y, w: L.W, h: L.H - P.y };
  const spin = (L.o.spin || 0) * RAD + (L.t != null && L.o.orbit ? TAU * L.t : 0);
  const lean = (S.flat ? 90 : clamp(L.o.lean ?? 38, 0, 90)) * RAD;
  // enche a peça: mede a nuvem já virada, do jeito que a câmera vê
  let [fit, dx, dy] = [(Math.min(P.w, P.h * (S.wide || 1)) / 2) * (S.fit || 1), 0, 0];
  if (!S.flat) {
    const [c, n, a, b] = [Math.cos(spin), Math.sin(spin), Math.sin(lean), Math.cos(lean)];
    let bx = [1e9, -1e9, 1e9, -1e9];
    const turns = L.o.orbit ? 6 : 1; // girando, o tamanho não pode pular
    for (let z = 0; z < turns; z++) for (let i = 0; i < S.n; i += Math.ceil(S.n / 700)) {
      const [x, y, h] = [S.pos[i * 4], S.pos[i * 4 + 1], S.pos[i * 4 + 2]];
      const [cz, sz] = turns > 1 ? [Math.cos((z / 6) * TAU), Math.sin((z / 6) * TAU)] : [c, n];
      const [g, f] = [x * cz - y * sz, x * sz + y * cz];
      const d = 1 / (1 + 0.28 * (f * b - h * a));
      bx = [Math.min(bx[0], g * d), Math.max(bx[1], g * d), Math.min(bx[2], (f * a + h * b) * d), Math.max(bx[3], (f * a + h * b) * d)];
    }
    const room = S.rim && L.o.axis ? 0.88 : 0.97;
    fit = Math.min(P.w / (bx[1] - bx[0]), P.h / (bx[3] - bx[2])) * room;
    [dx, dy] = [-((bx[0] + bx[1]) / 2) * fit, ((bx[2] + bx[3]) / 2) * fit];
  }
  const zoom = L.o.zoom ?? 1;
  fit *= zoom;
  const [ox, oy] = [P.x + P.w / 2 + dx * zoom + (L.o.panX || 0) * P.w, P.y + P.h / 2 + dy * zoom + (L.o.panY || 0) * P.h];
  L.push({
    k: 'optic', kind: 'swarm', ...B, data: S.pos, more: S.att, nx: S.w, ny: S.h, count: S.n, o: 0, t: L.t ?? 0, pal: ((p) => (p.length > 1 ? p : [p[0], p[0]]))(L.ramp.map((i) => L.colors[i])),
    q: [S.flat ? 0 : spin, lean, fit / B.h, (ox - B.x) / B.w * 2 - 1, 1 - ((oy - B.y) / B.h) * 2, S.size * (L.o.weight ?? 1), (L.o.blur ?? 1) * (S.flat ? 0 : 1), L.o.focus ?? 0.5, L.o.sheer ? 1 / L.o.sheer : 1, L.t == null ? 0 : L.o.force ?? 1, L.o.glow ?? 1, S.flat ? 0 : 0.28],
  });
  // onde cada um caiu na tela, pra passar o mouse e pra escrever o nome
  const [cs, sn, sl, cl] = [Math.cos(spin), Math.sin(spin), Math.sin(lean), Math.cos(lean)];
  const see = ([x, y, z]) => ((a, b) => ((d) => [ox + a * fit * d, oy - (b * sl + z * cl) * fit * d])(1 / (1 + (S.flat ? 0 : 0.28) * (b * cl - z * sl))))(x * cs - y * sn, x * sn + y * cs);
  for (const t of S.tips) ((p) => L.push({ k: 'dot', x: p[0], y: p[1], r: Math.max(3 * L.u, (t.r || 0) * fit), hit: 7 * L.u, c: 'fg', see: 0, ghost: true, o: 0, tip: fresh(L, t) }))(S.flat ? [ox + t.p[0] * fit, oy - t.p[1] * fit] : see(t.p));
  const k = kit(L);
  if (L.o.values) for (const t of S.names) {
    const p = S.flat ? [ox + t.p[0] * fit, oy - t.p[1] * fit] : see(t.p);
    const s = Math.min(k.T * 1.25, (t.r * fit * 1.5) / Math.max(3, String(t.t).length * 0.56));
    if (s < 9.5 * L.u) continue;
    k.text(p[0], p[1], t.t, { al: 'c', b: 'b', s, w: 700, c: 'fg', halo: true });
    if (t.n) k.text(p[0], p[1] + s * 0.08, t.n, { al: 'c', b: 't', s: s * 0.86, w: 500, c: 'fg', halo: true });
  }
  if (S.rim && L.o.axis) S.rim.forEach((t) => ((p) => k.text(p[0], p[1], t.t, { al: 'c', b: 'm', s: k.T * 0.9, w: 600, c: 'fg', halo: true }))(see(t.p)));
  if (S.note && !L.note) L.note = S.note;
  L.scale = S.scale;
}

function make(L) {
  const { f, all, R, C } = gather(L);
  if (!all.length) return null;
  const en = L.lang === 'en';
  const vs = all.map((d) => d.v);
  let [lo, hi] = [Infinity, -Infinity];
  for (const v of vs) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
  const rank = [...vs].sort((a, b) => a - b);
  const place = (v) => { let [a, b] = [0, rank.length]; while (a < b) ((m) => (rank[m] < v ? (a = m + 1) : (b = m)))((a + b) >> 1); return a / Math.max(1, rank.length - 1); };
  const scale = { lo: L.fmt(lo), hi: L.fmt(hi), cuts: null };
  const kinds = SPECKS.indexOf(L.o.dots ?? 'mix');
  let form = L.o.form && L.o.form !== 'auto' ? L.o.form : all.length < 400 ? 'groups' : f.dated || C > 6 ? 'disc' : 'flower';
  let pts = [];
  const tips = [];
  const names = [];
  let [flat, note, rim, size, wide] = [false, '', null, 0.012, 1];
  const lift = 0.42 * (L.o.tall ?? 1);
  const [sLo, sHi] = [0.35 * (L.o.sizeLo ?? 1), 1.35 * (L.o.sizeHi ?? 1)];
  if (form === 'groups') {
    // cada bolha é um nome, e cada ponto dentro dela vale a mesma quantia
    flat = true;
    const o = oneOf(L, { top: 80, sort: 'down' });
    const v = o.series[0].vals.map((x) => Math.max(0, x || 0));
    const sum = v.reduce((a, b) => a + b, 0);
    if (!sum) return make({ ...L, o: { ...L.o, form: 'flower' } });
    const unit = nice(sum / (16000 * (L.o.density ?? 1)));
    note = en ? `Each dot is ${L.fmt(unit)}` : `Cada ponto vale ${L.fmt(unit)}`;
    const list = v.map((x, i) => ({ i, n: Math.max(1, Math.round(x / unit)) }));
    wide = L.P.w / L.P.h;
    const pos = packed(list.map((d) => Math.sqrt(d.n) + 1.6), wide);
    let b = [1e9, 1e9, -1e9, -1e9];
    pos.forEach((c) => (b = [Math.min(b[0], c.x - c.r), Math.min(b[1], c.y - c.r), Math.max(b[2], c.x + c.r), Math.max(b[3], c.y + c.r)]));
    const half = Math.min(L.P.w, L.P.h * wide) / 2;
    const z = Math.min(L.P.w / half / (b[2] - b[0]), L.P.h / half / (b[3] - b[1])) * 0.97;
    const gs = o.groups && o.groupNames.length > 1 && L.o.colorBy !== 'value' ? o.groupNames : null;
    list.forEach((d, j) => {
      const [cx, cy, r] = [(pos[j].x - (b[0] + b[2]) / 2) * z, -(pos[j].y - (b[1] + b[3]) / 2) * z, Math.sqrt(d.n) * z];
      const base = gs ? (gs.indexOf(o.groups[d.i]) + 0.5) / gs.length : list.length > 1 ? 1 - j / (list.length - 1) : 1;
      for (let i = 0; i < d.n; i++) {
        const q = Math.sqrt((i + 0.5) / d.n);
        const a = i * GOLD + j;
        // o miolo de cada bolha é aberto, e o ponto cresce pra borda
        pts.push([cx + r * q * Math.cos(a), cy + r * q * Math.sin(a), 0, 0.42 + 0.62 * q, clamp(base + 0.34 * (q - 0.62), 0, 1), q, luck(i, 3), j]);
      }
      const tip = [o.names[d.i], o.groups?.[d.i] || '', L.fmt(o.series[0].vals[d.i])];
      tips.push({ p: [cx, cy, 0], r, tip, v: o.series[0].vals[d.i] });
      names.push({ p: [cx, cy, 0], r, t: o.names[d.i], n: tip[2] });
    });
    size = z * 1.02;
    if (gs) note += en ? '' : '';
  } else {
    const n = all.length;
    const cap = 60000;
    const step = Math.ceil(n / cap);
    const use = step > 1 ? all.filter((_, i) => i % step === 0) : all;
    if (step > 1) note = en ? `1 of every ${step}` : `1 de cada ${step}`;
    const N = use.length;
    size = clamp(0.92 / Math.sqrt(N), 0.0022, 0.05);
    const long = C > 1 ? R : N;
    const gs = f.groupNames.length > 1 ? f.groupNames.length : 0;
    // sem colunas, a fila dá voltas
    const loop = C > 1 ? C : Math.max(8, Math.round(Math.sqrt(N * 0.6)));
    const across = C > 1 ? C : Math.ceil(N / loop);
    use.forEach((d, i) => {
      const q = hi > lo ? (d.v - lo) / (hi - lo) : 1;
      const t = place(d.v);
      const row = C > 1 ? d.r / R : (i % loop) / loop;
      const col = C > 1 ? (d.c + 0.5) / C : (Math.floor(i / loop) + 0.5) / across;
      let p;
      if (form === 'disc') ((r, a) => (p = [r * Math.sin(a), r * Math.cos(a), (q - 0.5) * lift]))(0.24 + 0.74 * col, row * TAU);
      else if (form === 'flower') ((r, a) => (p = [r * Math.cos(a), r * Math.sin(a), (q - 0.3) * lift * 1.1]))(Math.sqrt((i + 0.5) / N) * 0.98, i * GOLD);
      else if (form === 'wave') p = [(row - 0.5) * 2, (col - 0.5) * 1.5, (q - 0.5) * lift * 1.5];
      else if (form === 'sphere') ((y, a) => ((r) => (p = [r * Math.cos(a) * (0.7 + q * lift * 0.7), r * Math.sin(a) * (0.7 + q * lift * 0.7), y * (0.7 + q * lift * 0.7)]))(Math.sqrt(1 - y * y)))(1 - (2 * (i + 0.5)) / N, i * GOLD);
      else if (form === 'galaxy') {
        const arms = clamp(gs || 3, 2, 7);
        const r = 0.06 + 0.92 * Math.sqrt((i + 0.5) / N);
        const a = ((gs ? Math.max(0, d.g) : i % arms) / arms) * TAU + r * 5.2 + (luck(i, 5) - 0.5) * (0.25 + 1.5 * (1 - q)) * 0.9;
        p = [r * Math.cos(a), r * Math.sin(a), (luck(i, 8) - 0.5) * 0.24 * (1 - r) + (q - 0.3) * lift * 0.35];
      } else if (form === 'ring') ((a, b, w) => (p = [(0.66 + w * Math.cos(b)) * Math.cos(a), (0.66 + w * Math.cos(b)) * Math.sin(a), w * Math.sin(b)]))(row * TAU, col * TAU, 0.12 + 0.3 * q * (L.o.tall ?? 1));
      else ((a, r) => (p = [r * Math.cos(a), (row - 0.5) * 2.2, r * Math.sin(a)]))(col * TAU, 0.34 + 0.4 * q * (L.o.tall ?? 1));
      pts.push([...p, sLo + (sHi - sLo) * q, gs && L.o.colorBy === 'group' ? (d.g + 0.5) / gs : t, q, luck(i, 3), i]);
      if (tips.length < 9000) tips.push({ p, tip: [L.day(String(f.names[d.r])), C > 1 ? f.series[d.c].name : f.groups?.[d.r] || '', L.fmt(d.v)], v: d.v });
    });
    if (form === 'wave') wide = 1.25;
    if (form === 'disc' && f.dated && R > 40) {
      // os meses em volta
      const at = new Map();
      f.names.forEach((d, i) => ((m) => at.has(m) || at.set(m, i))(String(d).slice(0, 7)));
      if (at.size <= 14) rim = [...at].map(([m, i]) => ((a) => ({ t: L.month(m + '-01'), p: [1.05 * Math.sin(a), 1.05 * Math.cos(a), 0] }))(((i + 15) / R) * TAU));
    }
  }
  const n = pts.length;
  const w = Math.min(256, n);
  const h = Math.ceil(n / w);
  const pos = new Float32Array(w * h * 4);
  const att = new Float32Array(w * h * 4);
  pts.forEach((p, i) => (pos.set([p[0], p[1], p[2], p[3]], i * 4), att.set([p[4], p[5], p[6], kinds === 0 ? 1 + Math.min(5, Math.floor(p[5] * 5.999)) : kinds], i * 4)));
  return { pos, att, w, h, n, tips, names, flat, note, rim, size, wide, scale: form === 'groups' ? null : scale, fit: form === 'groups' ? 1 : 0.94 };
}

// ---- microscópio: a tabela inteira em símbolos, com lentes de aumento -------------------
export function micro(L) {
  const { f, all, C } = gather(L);
  if (!all.length) return L.no('num');
  const k = kit(L);
  const { P } = L;
  const s = k.T * 0.92;
  let list = all;
  const most = 90000;
  if (list.length > most) list = list.filter((_, i) => i % Math.ceil(all.length / most) === 0);
  const vs = list.map((d) => d.v);
  const rank = [...vs].sort((a, b) => a - b);
  const [lo, hi] = [rank[0], rank.at(-1)];
  const place = (v) => { let [a, b] = [0, rank.length]; while (a < b) ((m) => (rank[m] < v ? (a = m + 1) : (b = m)))((a + b) >> 1); return a / Math.max(1, rank.length - 1); };
  // sem coluna nem data não existe ordem: do maior pro menor, em grupos
  if (C < 2 && !f.dated) list = [...list].sort((a, b) => a.g - b.g || b.v - a.v);
  const B = { x: P.x, y: P.y, w: P.w, h: P.h };
  if (L.bleed) Object.assign(B, L.bleed);
  const n = list.length;
  let nx = Math.max(2, Math.round(Math.sqrt((n * B.w) / B.h)));
  if (C > 2) nx = C * Math.max(1, Math.round(nx / C));
  const ny = Math.ceil(n / nx);
  const data = new Float32Array(nx * ny * 4);
  list.forEach((d, i) => data.set([hi > lo ? (d.v - lo) / (hi - lo) : 1, place(d.v), 1, luck(i, 3)], i * 4));
  // três lentes: no maior, no menor e no do meio, longe uma da outra
  const many = clamp(Math.round(L.o.loupes ?? 3), 0, 4);
  const r = 0.115 * Math.min(B.w, B.h) * (L.o.loupeSize ?? 1);
  const want = [hi, lo, rank[n >> 1], rank[Math.floor(n * 0.9)]];
  const spots = [];
  for (const w of want.slice(0, many)) {
    let best = null;
    for (let i = 0; i < n; i++) {
      if (list[i].v !== w) continue;
      const [x, y] = [B.x + ((i % nx) + 0.5) * (B.w / nx), B.y + (Math.floor(i / nx) + 0.5) * (B.h / ny)];
      const [px, py] = [clamp(x, B.x + r * 1.15, B.x + B.w - r * 1.15), clamp(y, B.y + r * 1.15, B.y + B.h - r * 1.6)];
      const d = Math.min(1e6, ...spots.map((q) => Math.hypot(q.x - px, q.y - py))) - Math.hypot(px - x, py - y) * 0.3 + luck(i, 4) * r;
      if (!best || d > best.d) best = { d, i, x: px, y: py, w: list[i] };
    }
    if (best && best.d > r * 2) spots.push(best);
  }
  const zoom = clamp(L.o.zoomIn ?? 6, 1.5, 30);
  const more = new Float32Array(16);
  spots.forEach((q, j) => more.set([(q.x - B.x) / B.w, 1 - (q.y - B.y) / B.h, (q.i % nx) + 0.5, Math.floor(q.i / nx) + 0.5], j * 4));
  L.push({ k: 'optic', kind: 'micro', ...B, data, more, nx, ny, mw: 4, mh: 1, o: 0, t: L.t ?? 0, pal: ((p) => (p.length > 1 ? p : [p[0], p[0]]))(L.ramp.map((i) => L.colors[i])), q: [spots.length, r / B.h, zoom, L.o.gap ?? 0.1, SPECKS.indexOf(L.o.dots ?? 'mix'), L.o.split ?? 1, L.o.glow ?? 1, 0, 0, L.t == null ? 0 : L.o.force ?? 1, L.o.halo2 ?? 1] });
  spots.forEach((q) => {
    // a etiqueta presa na lente
    const t = `${L.day(String(f.names[q.w.r]))}${C > 1 ? ' ' + f.series[q.w.c].name : ''}`;
    const v = L.fmt(q.w.v);
    const w = Math.max(k.wide(t, s, 600), k.wide(v, s * 1.5, 700)) + s;
    const x = clamp(q.x - w / 2, B.x + 4 * L.u, B.x + B.w - w - 4 * L.u);
    const y = Math.min(q.y + r * 1.02, B.y + B.h - s * 3.3);
    L.push({ k: 'plate', x, y, w, h: s * 3.1, o: 1 });
    k.text(x + s * 0.5, y + s * 0.35, v, { s: s * 1.5, w: 700, c: 'fg', b: 't' });
    k.text(x + s * 0.5, y + s * 1.95, t, { s, w: 600, b: 't', c: 'fg' });
  });
  const cw = B.w / nx;
  const ch = B.h / ny;
  if (n <= 12000) list.forEach((d, i) => L.push({ k: 'rect', x: B.x + (i % nx) * cw, y: B.y + Math.floor(i / nx) * ch, w: cw, h: ch, c: 'fg', see: 0, ghost: true, block: true, o: 0, tip: [L.day(String(f.names[d.r])), C > 1 ? f.series[d.c].name : f.groups?.[d.r] || '', L.fmt(d.v)] }));
  if (!L.note) L.note = L.lang === 'en' ? `${n.toLocaleString('en-US')} values, one symbol each` : `${n.toLocaleString('pt-BR')} valores, um símbolo cada`;
  L.scale = { lo: L.fmt(lo), hi: L.fmt(hi), cuts: null };
}
void clothOf;
void tell;
/** A nuvem fica guardada, mas o número é escrito de novo a cada desenho: é assim que os painéis e a busca sabem quanto ele vale. */
export const fresh = (L, t) => (t.v == null ? t.tip : [t.tip[0], t.tip[1], L.fmt(t.v)]);
