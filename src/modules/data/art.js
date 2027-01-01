// As peças que só o Kata faz: o dado vira trama, conta, fita, globo. Cada valor
// continua lido na forma, na cor ou no tamanho; nada aqui é enfeite solto.
import { HOW } from './reads.js';
import { rawOf } from './frame.js';
import { kit, step, shade, hueAt, bent, wait, span, smooth } from './layouts.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
// sorteio que dá sempre o mesmo resultado pro mesmo dado
const luck = (i, s = 0) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Os dados como um tecido de linhas e colunas, cada valor de 0 a 1. */
export function clothOf(L, { most = Math.floor(L.P.h / (8 * L.u)), keep = false } = {}) {
  most = Math.max(4, most);
  const f = L.frame({ keep: true, sort: 'none', wide: 60 });
  let rows = f.names;
  let cols = f.series.map((s) => s.name);
  let raw;
  let who = null;
  if (f.series.length > 1) {
    raw = rows.map((_, r) => f.series.map((s) => s.vals[r]));
  } else {
    const v = f.series[0].vals;
    if (f.dated && v.length > 45) {
      // um mês por linha
      const at = new Map();
      f.names.forEach((d, i) => {
        const k = d.slice(0, 7);
        if (!at.has(k)) at.set(k, []);
        at.get(k)[+d.slice(8, 10) - 1] = v[i];
      });
      rows = [...at.keys()].map((k) => L.month(k + '-01'));
      cols = Array.from({ length: 31 }, (_, i) => String(i + 1));
      raw = [...at.values()].map((r) => cols.map((_, i) => r[i] ?? null));
    } else if (f.groupNames.length > 1 && v.length > 80 && v.length / f.groupNames.length > 4) {
      // muitos registros soltos: uma linha por grupo, do menor pro maior
      const of = new Map(f.groupNames.map((g) => [g, []]));
      v.forEach((x, i) => x != null && of.get(f.groups[i]).push(x));
      const list = [...of].filter(([, l]) => l.length).sort((a, b) => sum(b[1]) / b[1].length - sum(a[1]) / a[1].length);
      const n = 48;
      rows = list.map(([g]) => g);
      cols = Array.from({ length: n }, (_, i) => (i === 0 ? (L.lang === 'en' ? 'lowest' : 'menor') : i === n - 1 ? (L.lang === 'en' ? 'highest' : 'maior') : i === n / 2 ? (L.lang === 'en' ? 'middle' : 'meio') : ''));
      raw = list.map(([, l]) => {
        l.sort((a, b) => a - b);
        return cols.map((_, i) => l[Math.round((i / (n - 1)) * (l.length - 1))]);
      });
      L.note = L.lang === 'en' ? `${L.fmt(v.length)} items, one group per row` : `${L.fmt(v.length)} itens, um grupo por linha`;
    } else {
      const c = clamp(Math.max(Math.round(Math.sqrt(v.length * (L.P.w / L.P.h))), Math.ceil(v.length / most)), 1, v.length);
      cols = Array.from({ length: c }, () => '');
      raw = Array.from({ length: Math.ceil(v.length / c) }, (_, r) => cols.map((_, i) => v[r * c + i] ?? null));
      rows = raw.map(() => '');
      who = f.names.map((n) => (f.dated ? L.day(n) : n)); // a lista virou quadro: cada casa guarda o nome dela
    }
  }
  const pt = L.lang !== 'en';
  if (f.dated && f.series.length > 1) {
    // dias demais pra altura: junta dias vizinhos na média, e avisa
    let k = Math.ceil(rows.length / most);
    if (k > 2 && k <= 7) k = 7;
    if (k > 1) {
      const lots = Array.from({ length: Math.ceil(rows.length / k) }, (_, i) => raw.slice(i * k, i * k + k));
      raw = lots.map((lot) => cols.map((_, c) => ((v) => (v.length ? sum(v) / v.length : null))(lot.map((r) => r[c]).filter((v) => v != null))));
      rows = rows.filter((_, i) => i % k === 0);
      L.note = pt ? `Cada linha é a média de ${k} dias` : `Each row is the average of ${k} days`;
    }
    rows = rows.map((d) => L.day(d));
  } else if (rows.length > most && rows.some(Boolean)) {
    // nomes demais: ficam os maiores, na ordem em que estavam
    const total = raw.map((r) => sum(r.map((v) => Math.abs(v || 0))));
    const stay = new Set(total.map((_, i) => i).sort((a, b) => total[b] - total[a]).slice(0, most));
    L.note = pt ? `${most} maiores de ${rows.length}` : `Top ${most} of ${rows.length}`;
    rows = rows.filter((_, i) => stay.has(i));
    raw = raw.filter((_, i) => stay.has(i));
  } else if (rows.length > most) {
    const k = Math.ceil(rows.length / most);
    raw = Array.from({ length: Math.ceil(rows.length / k) }, (_, i) => raw.slice(i * k, i * k + k)).map((lot) => cols.map((_, c) => ((v) => (v.length ? sum(v) / v.length : null))(lot.map((r) => r[c]).filter((v) => v != null))));
    rows = raw.map(() => '');
    L.note = pt ? `Cada linha é a média de ${k}` : `Each row is the average of ${k}`;
  }
  // muito nome sem ordem nenhuma: do maior pro menor, e o desenho aparece
  if (!f.dated && rows.length > 30 && L.o.sort === 'auto' && rows.some(Boolean) && !rows.every((n) => n !== '' && !Number.isNaN(+n))) {
    L.mixed = true;
    const t = raw.map((r) => sum(r.map((v) => v || 0)));
    const order = t.map((_, i) => i).sort((a, b) => t[b] - t[a]);
    rows = order.map((i) => rows[i]);
    raw = order.map((i) => raw[i]);
  }
  const flat = raw.flat().filter((x) => x != null);
  if (!flat.length) return null;
  const [lo, hi] = span(flat, false);
  const val = raw.map((r) => r.map((x) => (x == null ? null : (x - lo) / (hi - lo))));
  // a cor segue a posição entre todos os valores: dado muito desigual não vira uma cor só
  const sorted = [...flat].sort((a, b) => a - b);
  const rank = new Map();
  sorted.forEach((v, i) => rank.set(v, rank.has(v) ? [rank.get(v)[0], i] : [i, i]));
  const even = L.o.even !== false && rank.size > 2;
  const place = (v) => ((q) => (q[0] + q[1]) / 2 / (sorted.length - 1 || 1))(rank.get(v));
  const tone = even ? raw.map((r) => r.map((x) => (x == null ? null : place(x)))) : val;
  const cuts = even ? Array.from({ length: L.ramp.length - 1 }, (_, i) => sorted[Math.floor(((i + 1) / L.ramp.length) * sorted.length)]) : null;
  const [R, C] = [rows.length, cols.length];
  // tamanho, altura e comprimento seguem o valor; a posição na fila só serve pra cor
  const sized = HOW[L.chart] && HOW[L.chart] !== 'light' ? (HOW[L.chart] === 'size' ? val.map((r) => r.map((x) => (x == null ? null : Math.sqrt(Math.max(0, x))))) : val) : tone; // em tamanho, quem acompanha o valor é a área
  const get = (r, c) => sized[clamp(r, 0, R - 1)][clamp(c, 0, C - 1)];
  /** Valor em qualquer ponto (0 a 1 em cada lado), passando suave de um pro outro. */
  const at = (x, y, wrap = false) => {
    if (L.o.warp) {
      const k = L.o.warp * 0.12;
      const m = L.t == null ? 0 : TAU * L.t;
      [x, y] = [x + k * Math.sin(y * 7.3 + m) + k * 0.5 * Math.sin(y * 17 + x * 5 - m), y + k * Math.cos(x * 6.1 - m) + k * 0.5 * Math.sin(x * 15 + m)];
      if (!wrap) [x, y] = [clamp(x, 0, 1), clamp(y, 0, 1)];
    }
    const [cx, cy] = [x * C - 0.5, y * R - 0.5];
    const [c, r] = [Math.floor(cx), Math.floor(cy)];
    const [tx, ty] = [cx - c, cy - r];
    const g = (rr, cc) => get(rr, wrap ? ((cc % C) + C) % C : cc);
    // conta aberta, sem lista: isto roda milhares de vezes por quadro
    let w = 0;
    let v = 0;
    const add = (n, k) => n != null && ((w += k), (v += n * k));
    add(g(r, c), (1 - tx) * (1 - ty));
    add(g(r, c + 1), tx * (1 - ty));
    add(g(r + 1, c), (1 - tx) * ty);
    add(g(r + 1, c + 1), tx * ty);
    return w > 0.25 ? v / w : null;
  };
  return { who, f, rows, cols, raw, val, tone, cuts, R, C, lo, hi, at, get, near: (x, y) => [clamp(Math.floor(y * R), 0, R - 1), clamp(Math.floor(x * C), 0, C - 1)] };
}

/** Nomes das linhas à esquerda e das colunas embaixo; devolve o miolo. */
function framed(L, D, k, { left = true, foot = true } = {}) {
  const { T } = k;
  const P = { ...L.P };
  if (!L.o.axis) return P;
  const rows = left && D.rows.some(Boolean);
  const cols = foot && D.cols.some(Boolean);
  if (cols) P.h -= T * 1.7;
  const z = k.small(P.h / D.R);
  if (rows) {
    const w = Math.min(P.w * 0.3, Math.max(...D.rows.map((n) => k.wide(n, z, 600))) + T * 0.8);
    P.x += w;
    P.w -= w;
    const n = k.every(D.rows, P.h / D.R, false);
    D.rows.forEach((t, i) => i % n === 0 && k.text(P.x - T * 0.6, P.y + ((i + 0.5) * P.h) / D.R, k.fit(t, w, z, 600), { al: 'r', b: 'm', s: z, w: 600 }));
  }
  // só as pontas e o meio têm nome: escreve onde estão, sem pular
  const few = D.cols.filter(Boolean).length;
  if (cols && few < 6 && D.C > 12) D.cols.forEach((t, i) => t && k.text(P.x + ((i + 0.5) * P.w) / D.C, P.y + P.h + T * 0.5, t, { al: i === 0 ? 'l' : i === D.C - 1 ? 'r' : 'c', b: 't' }));
  else if (cols) k.names(D.cols, (i) => P.x + ((i + 0.5) * P.w) / D.C, P.y + P.h + T * 0.5, P.w / D.C);
  return P;
}
// muitos pontos da trama mostram o mesmo dado: escreve uma vez só
/** Média de um pedaço da tabela: o número e os nomes são os do pedaço, não os do primeiro item dele. */
export const meanOf = (T, a, b, e, g) => { let [s, n] = [0, 0]; for (let r = a; r < b; r++) for (let c = e; c < g; c++) if (T[r]?.[c] != null) (s += T[r][c]), n++; return n ? s / n : null; };
export const upTo = (a, b) => (a && b && a !== b ? `${a}–${b}` : a);
export const meanTip = (L, tip, v, a, b, e, g) => { const [p, q] = [tip(a, e), tip(b - 1, g - 1)]; if (b - a < 2 && g - e < 2) return p; const big = Math.abs(v ?? 0); return [L.mixed && b - a > 1 ? `${p[0]} +${b - a - 1}` : upTo(p[0], q[0]), upTo(p[1], q[1]), L.fmt(v == null ? v : +v.toFixed(big >= 100 ? 0 : big >= 10 ? 1 : 2))]; };
const tell = (L, D, r, c) => ((D.said ||= [])[r * D.C + c] ||= [D.who?.[r * D.C + c] || D.rows[r] || String(r * D.C + c + 1), D.cols[c], L.fmt(D.raw[r][c])]);
/** O que o tempo soma ao valor em cada ponto. Volta sempre ao começo. */
const WAVES = {
  wave: (t, x, y) => Math.sin(TAU * (t - x * 0.9 - y * 0.6)),
  ripple: (t, x, y) => Math.sin(TAU * (t - Math.hypot(x - 0.5, y - 0.5) * 2.2)),
  scan: (t, x, y) => ((d) => 2.6 * Math.exp(-((d * 9) ** 2)))(((((x + y * 0.12 - t) % 1) + 1.5) % 1) - 0.5),
  twinkle: (t, x, y) => 1.5 * Math.sin(TAU * (t + luck(Math.round(x * 997) + Math.round(y * 991) * 37, 3))),
  breathe: (t) => 1.3 * Math.sin(TAU * t),
};
const sway = (L, x, y) => (L.t == null ? 0 : 0.075 * (L.o.force ?? 1) * (WAVES[L.o.wave] || WAVES.wave)(L.t, x, y));

/**
 * Um valor vira ponto. Entre uma cor e a próxima há quatro passos: a cor nova
 * nasce pequena em cima da antiga, cresce, abre um furo e toma a célula.
 */
export const SETS = { round: ['dot', 'ring', 'eye', 'disc'], square: ['bit', 'frame', 'nest', 'full'], cross: ['bit', 'plus', 'frame', 'nest'], line: ['dash', 'bars', 'check', 'full'] };
SETS.kata = ['kata0', 'kata1', 'kata2', 'kata3'];
SETS.star = ['star0', 'star1', 'star2', 'star3'];
SETS.stairs = ['step0', 'step1', 'step2', 'step3'].reverse();
SETS.leaf = ['leaf0', 'leaf1', 'leaf2', 'leaf3'];
SETS.digits = ['digit', 'digit', 'digit', 'digit'];
const TURN = ['kata', 'round', 'square', 'line', 'cross', 'leaf', 'star'];
/** O que manda em cada canal: o valor, o lugar na folha ou o acaso. */
const DRIVE = {
  value: (q) => q,
  row: (q, x, y) => y,
  col: (q, x) => x,
  centre: (q, x, y) => clamp(1 - Math.hypot(x - 0.5, y - 0.5) * 2, 0, 1),
  noise: (q, x, y) => luck(Math.round(x * 997) + Math.round(y * 991) * 37, 11),
};
const drive = (by, q, x, y) => clamp((DRIVE[by] || DRIVE.value)(q, x, y), 0, 1);
const placeOf = (L, b) => [clamp((b.x + b.w / 2 - L.P.x) / L.P.w, 0, 1), clamp((b.y + b.h / 2 - L.P.y) / L.P.h, 0, 1)];
/** Tamanho, giro e opacidade do símbolo, cada um do seu mínimo ao seu máximo. */
export function looksOf(L, q, b) {
  const o = L.o;
  const [x, y] = placeOf(L, b);
  const go = (by, lo, hi, curve) => (lo === hi ? lo : lo + (hi - lo) * drive(by, q, x, y) ** (curve || 1));
  let turn = go(o.turnBy, o.turnLo, o.turnHi, o.turnCurve);
  if (o.turnSnap) turn = Math.round(turn / o.turnSnap) * o.turnSnap;
  return { size: go(o.sizeBy, o.sizeLo, o.sizeHi, o.sizeCurve), rot: (turn * Math.PI) / 180, see: go(o.seeBy, o.seeLo, o.seeHi, o.seeCurve) };
}
/** O símbolo de um valor num gráfico que não é de símbolos: a mesma escada, do menor ao maior. */
export function symbolOf(L, q, b, c = 0) {
  const o = L.o;
  const [x, y] = placeOf(L, b);
  const s = clamp(drive(o.symbolBy, q, x, y) ** (o.symbolCurve || 1), 0, 0.9999);
  const mine = o.glyphs === 'own' && !!o.own?.length;
  const list = mine ? o.own : SETS[o.glyphs] || SETS[TURN[((typeof c === 'number' ? c : 0) + Math.round(o.order)) % TURN.length]];
  return { kind: list[Math.floor(s * list.length)], mine, digit: Math.floor(clamp(q, 0, 0.9999) * 10) };
}
function stitch(L, q, box, { ground = true, set = L.o.glyphs, tip, o = 0 } = {}) {
  const n = L.ramp.length;
  q = clamp(q, 0, 0.9999);
  const looks = looksOf(L, q, box);
  const [px, py] = placeOf(L, box);
  const own = L.o.glyphs === 'own' && L.o.own?.length ? L.o.own : null;
  const symbol = drive(L.o.symbolBy, q, px, py) ** (L.o.symbolCurve || 1);
  const pure = q;
  q = clamp(bent(L, drive(L.o.colorBy2, q, px, py)), 0, 0.9999);
  const z = q * n;
  const i = Math.floor(z);
  const many = clamp(Math.round(L.o.steps), 1, 12);
  // o símbolo anda dentro de cada cor, ou uma vez só do menor ao maior valor
  const free = L.o.climb === 'all' || L.o.symbolBy !== 'value';
  const s = free ? clamp(symbol, 0, 0.9999) : clamp((z - i) ** (L.o.symbolCurve || 1), 0, 0.9999);
  const p = (Math.floor(s * many) + 1) / many;
  const part = clamp(Math.ceil(p * 4 - 1e-6) - 1, 0, 3);
  // passos a mais entre um desenho e o próximo: a mesma peça cresce
  const size = many > 4 && set !== 'digits' ? 0.62 + 0.38 * clamp(p * 4 - part, 0, 1) : 1;
  const kind = SETS[set] || SETS[TURN[(i + Math.round(L.o.order)) % TURN.length]];
  const soft = L.o.tones !== 'steps';
  const up = (v) => hueAt(L, v);
  const drawn = own ? own[Math.min(own.length - 1, Math.floor(s * own.length))] : kind[part];
  L.push({ k: 'glyph', ...box, kind: drawn, mine: !!own, z: pure, size: (own ? 1 : size) * looks.size, rot: looks.rot, see: looks.see, digit: Math.floor(pure * 10), c: soft ? up(q) : L.ramp[i], g: ground && (soft ? q > 0.12 : i > 0) ? (soft ? up(q - 0.3) : L.ramp[i - 1]) : null, tip, o, bed: ground });
}
/** Quanto mais linha, mais miúda a trama. */
const cellsIn = (P, L, k = 1, D) => {
  const s = Math.max(Math.min(L.cell * k, D ? Math.min(P.h / D.R, P.w / D.C) : 1e9), Math.sqrt((P.w * P.h) / 14000));
  const c = Math.max(1, Math.round(P.w / s));
  const r = Math.max(1, Math.round(P.h / s));
  return { c, r, w: P.w / c, h: P.h / r };
};
const scaled = (L, D) => (L.scale = { lo: L.fmt(D.lo), hi: L.fmt(D.hi), cuts: D.cuts?.map((v) => L.fmt(v)) });

/** Um número por nome. Nomes demais: soma por grupo, ou fica com os maiores e avisa. */
function oneOf(L, { top = 1e9, sort, others = false } = {}) {
  // a conta por grupo e o total da legenda olham a tabela inteira
  let f = L.frame({ wide: 1, sort, whole: (L.o.top || top) <= 1200 });
  const pt = L.lang !== 'en';
  const day = (g) => (g.dated ? { ...g, names: g.names.map((d) => L.day(d)) } : g);
  if (f.names.length <= (L.o.top || top)) return day(f);
  if (f.groups && f.groupNames.length > 1 && !L.o.top) {
    const at = new Map(f.groupNames.map((g) => [g, 0]));
    f.names.forEach((_, i) => at.set(f.groups[i], at.get(f.groups[i]) + (f.series[0].vals[i] || 0)));
    const list = [...at];
    if (sort === 'down') list.sort((a, b) => b[1] - a[1]);
    L.note = pt ? `${L.fmt(f.names.length)} itens somados por grupo` : `${L.fmt(f.names.length)} items summed by group`;
    return { ...f, dated: false, names: list.map((x) => x[0]), series: [{ ...f.series[0], vals: list.map((x) => x[1]) }], groups: null, groupNames: [] };
  }
  const all = f.names.length;
  f = L.frame({ wide: 1, sort, top: L.o.top || top, others });
  if (!others) L.note = pt ? `${f.names.length} maiores de ${L.fmt(all)}` : `Top ${f.names.length} of ${L.fmt(all)}`;
  return day(f);
}
/** Nomes que mudam ao longo de uma sequência: as datas, ou as colunas. */
function runOf(L, { top = 14, long = 48 } = {}) {
  const pt = L.lang !== 'en';
  const f = L.frame({ wide: 60, sort: 'none', keep: true });
  let [names, heads, vals] = [f.names, f.series.map((s) => s.name), f.names.map((_, i) => f.series.map((s) => s.vals[i]))];
  if (f.dated || (f.series.length < 3 && f.names.length > 2)) {
    [names, heads] = [heads, names];
    vals = f.series.map((s) => s.vals);
  }
  const notes = [];
  if (heads.length > long) {
    const k = Math.ceil(heads.length / long);
    vals = vals.map((v) => Array.from({ length: Math.ceil(v.length / k) }, (_, i) => ((l) => (l.length ? sum(l) / l.length : null))(v.slice(i * k, i * k + k).filter((x) => x != null))));
    heads = heads.filter((_, i) => i % k === 0);
    notes.push(pt ? `média a cada ${k}` : `average of every ${k}`);
  }
  top = L.o.top || top;
  if (names.length > top) {
    const total = vals.map((v) => sum(v.map((x) => Math.abs(x || 0))));
    const stay = new Set(total.map((_, i) => i).sort((a, b) => total[b] - total[a]).slice(0, top));
    notes.push(pt ? `${top} maiores de ${names.length}` : `top ${top} of ${names.length}`);
    [names, vals] = [names.filter((_, i) => stay.has(i)), vals.filter((_, i) => stay.has(i))];
  }
  if (notes.length) L.note = notes.join(', ').replace(/^./, (c) => c.toUpperCase());
  return { names, heads: heads.map((h) => L.day(h)), vals };
}

// ---- ponto cruz: o campo inteiro bordado --------------------------------------
export function stitchwork(L) {
  const D = clothOf(L);
  if (!D) return L.no('num');
  const k = kit(L);
  const M = L.o.mirror;
  const P = framed(L, D, k, { foot: !M, left: M !== 'both' });
  const g = cellsIn(P, L, 0.72, D);
  for (let j = 0; j < g.r; j++) for (let i = 0; i < g.c; i++) {
    let [x, y] = [(i + 0.5) / g.c, (j + 0.5) / g.r];
    // espelhado: a metade esquerda conta tudo, a direita repete
    if (M) x = x < 0.5 ? x * 2 : (1 - x) * 2;
    if (M === 'both') y = y < 0.5 ? y * 2 : (1 - y) * 2;
    const q = L.o.smooth ? D.at(x, y) : D.get(...D.near(x, y));
    if (q == null) continue;
    // ponto menor que a casa deixa o fundo aparecer; fileira sim, fileira não anda pro lado
    const z = L.o.weight ?? 1;
    const off = j % 2 ? (L.o.bend ?? 0) * g.w : 0;
    if (off && i === g.c - 1) continue;
    stitch(L, q + sway(L, x, y), { x: P.x + i * g.w + off + (g.w * (1 - z)) / 2, y: P.y + j * g.h + (g.h * (1 - z)) / 2, w: g.w * z, h: g.h * z }, { tip: tell(L, D, ...D.near(x, y)), o: (i / g.c + j / g.r) / 2 });
  }
  scaled(L, D);
}

// ---- fileiras: cada linha é uma fila de pontos -----------------------------------
export function dotRows(L) {
  const k = kit(L);
  const f0 = L.frame({ keep: true, sort: 'none', wide: 60 });
  if (f0.series.length === 1 && !(f0.dated && f0.names.length > 45)) {
    // um número por nome: a fila tem o comprimento dele
    const f = oneOf(L, { top: Math.floor(L.P.h / (12 * L.u)), sort: L.o.sort === 'auto' ? 'down' : undefined });
    const top = Math.max(...f.series[0].vals.map((v) => Math.abs(v || 0))) || 1;
    const n = f.names.length;
    const D = { rows: f.names, cols: [''], R: n, C: 1 };
    const P = framed(L, D, k);
    const lanes = Math.max(1, Math.round(P.h / n / (L.cell * 0.8)));
    const s = P.h / n / (lanes + (L.o.gap ?? 0.35));
    const c = Math.floor(P.w / s);
    f.names.forEach((name, r) => {
      const v = f.series[0].vals[r] || 0;
      const full = Math.max(v ? 1 : 0, Math.round((Math.abs(v) / top) * c * lanes));
      const ci = f.groups && L.o.colorBy !== 'item' ? f.groupNames.indexOf(f.groups[r]) : r % L.n;
      for (let i = 0; i < c * lanes; i++) {
        const [col, lane] = [Math.floor(i / lanes), i % lanes];
        const on = i < full;
        if (!on && L.o.ground === false) continue;
        L.push({ k: 'glyph', x: P.x + col * s, y: P.y + (r * P.h) / n + lane * s, w: s, h: s, ...(on && { size: L.o.weight ?? 1 }), kind: on ? ['disc', 'eye', 'ring', 'nestdot'][Math.floor(ci / L.n + r) % 4] : 'speck', c: on ? ci : 'soft', c2: (ci + 1) % L.n, tip: [name, f.groups?.[r] || '', L.fmt(v)], o: col / c });
      }
    });
    if (f.groups && L.o.colorBy !== 'item') L.legend = f.groupNames.map((q, i) => ({ name: q, c: i }));
    return;
  }
  const D = clothOf(L);
  if (!D) return L.no('num');
  const P = framed(L, D, k);
  const lanes = Math.max(1, Math.round(P.h / D.R / (L.cell * 0.8)));
  const s = P.h / D.R / (lanes + (lanes > 1 ? L.o.gap ?? 0.35 : 0));
  const c = Math.floor(P.w / s);
  for (let r = 0; r < D.R; r++) for (let a = 0; a < lanes; a++) for (let i = 0; i < c; i++) {
    const x = (i + 0.5) / c;
    const q = L.o.smooth ? D.at(x, (r + (a + 0.5) / lanes) / D.R) : D.get(r, D.near(x, 0)[1]);
    const box = { x: P.x + ((P.w - c * s) / 2) + i * s, y: P.y + (r * P.h) / D.R + a * s, w: s, h: s };
    const z = L.o.weight ?? 1;
    if (q == null) L.o.ground !== false && L.push({ k: 'glyph', ...box, kind: 'speck', c: 'soft' });
    else stitch(L, q + sway(L, x, r / D.R), { x: box.x + (s * (1 - z)) / 2, y: box.y + (s * (1 - z)) / 2, w: s * z, h: s * z }, { ground: false, set: L.o.glyphs === 'mix' ? 'round' : L.o.glyphs, tip: tell(L, D, r, D.near(x, 0)[1]), o: x });
  }
  scaled(L, D);
}

// ---- tecido: cada linha tem o seu ponto, e o valor aperta a trama ------------------
export function weave(L) {
  const D = clothOf(L, { most: Math.floor(L.P.h / (13 * L.u)) });
  if (!D) return L.no('num');
  const k = kit(L);
  const P = framed(L, D, k);
  const rows = Math.max(D.R * 2, Math.round(P.h / (L.cell * 0.62)));
  const each = Math.max(1, Math.round(rows / D.R));
  const h = P.h / (each * D.R);
  const c = Math.max(D.C, Math.round(P.w / h));
  const w = P.w / c;
  const KNOTS = ['check', 'post', 'zig', 'brick', 'cren', 'spot'].slice(0, clamp(Math.round(L.o.levels ?? 6), 1, 6));
  const under = 1 - (L.o.tall ?? 0.5);
  const shift = L.t == null ? 0 : Math.floor(L.t * 12);
  for (let r = 0; r < D.R; r++) {
    const kind = KNOTS[r % KNOTS.length];
    const base = r % L.n;
    for (let a = 0; a < each; a++) for (let i = 0; i < c; i++) {
      const x = (i + 0.5) / c;
      const cc = D.near(x, 0)[1];
      const q = L.o.smooth ? D.at(x, (r + 0.5) / D.R) : D.get(r, cc);
      if (q == null) continue;
      const [p, z] = [i + (r % 2 ? shift : -shift) + 1200, a];
      const on = { check: (p + z) % 2 === 0, post: p % 2 === 0, zig: (p + (Math.floor(p / each) % 2 ? each - 1 - z : z)) % each < Math.max(1, each / 2), brick: (p + (z % 2 ? 2 : 0)) % 4 < 3, cren: z < each / 2 || p % 4 < 2, spot: p % 3 === 1 && z % 2 === 0 }[kind];
      // valor alto: fio cheio, e uma segunda cor entra por baixo
      const dense = q > under;
      const box = { x: P.x + i * w, y: P.y + (r * each + a) * h, w, h };
      const m = { tip: tell(L, D, r, cc), o: x };
      if (dense && !on) L.push({ k: 'glyph', ...box, kind: 'full', c: (base + 1) % L.n, ...m });
      if (on) L.push({ k: 'glyph', ...box, kind: 'full', c: base, size: (L.o.smooth || q > 0.02 ? clamp((0.34 + q * 0.8) * (L.o.weight ?? 1), 0, 1) : 0.2), ...m });
    }
  }
}

// ---- anel de pontos: um ponto vale tanto ----------------------------------------------
export function dotRing(L) {
  const f = oneOf(L, { top: 180, sort: L.o.sort === 'auto' ? (L.table.rows.length > 40 ? 'down' : 'none') : undefined });
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  const all = sum(v);
  if (!all) return L.no('positive');
  const k = kit(L);
  const { T, u } = k;
  const P = L.P;
  let order = f.names.map((_, i) => i);
  // o grupo inteiro fica junto
  if (f.groups) order.sort((a, b) => f.groupNames.indexOf(f.groups[a]) - f.groupNames.indexOf(f.groups[b]) || v[b] - v[a]);
  const z = Math.min(T, (Math.min(P.w, P.h) * 2.2) / order.length);
  const longest = Math.max(...f.names.map((t) => k.wide(t, z, 600)));
  const names = L.o.axis && z > T * 0.5;
  const R = Math.min(P.w, P.h) / 2 - (names ? Math.min(longest + T, Math.min(P.w, P.h) * 0.15) : 0);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const r0 = R * clamp(L.o.hole, 0.15, 0.85);
  const gap = L.cell * (order.length > 60 ? 0.36 : 0.46);
  const w = TAU / order.length;
  const holds = (r) => Math.max(1, Math.floor((r * w * 0.9) / gap));
  const seats = sum(Array.from({ length: Math.max(2, Math.floor((R - r0) / gap)) }, (_, g) => holds(mix(r0, R, (g + 0.5) / Math.max(2, Math.floor((R - r0) / gap))))));
  // de quanto em quanto: um número redondo em que a maior fatia cabe inteira
  const goal = Math.max(...v) / seats;
  const p10 = 10 ** Math.floor(Math.log10(goal));
  const worth = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((q) => q * p10).find((q) => q >= goal);
  const rings = Math.max(2, Math.floor((R - r0) / gap));
  order.forEach((i, z0) => {
    const a0 = z0 * w - Math.PI / 2;
    const n = Math.round(v[i] / worth);
    const c = f.groups ? f.groupNames.indexOf(f.groups[i]) : z0 % L.n;
    const slots = [];
    for (let g = 0; g < rings; g++) {
      const r = mix(r0, R, (g + 0.5) / rings);
      const fitN = holds(r);
      for (let s = 0; s < fitN; s++) slots.push([r, a0 + w * (0.07 + (0.86 * (s + 0.5)) / fitN)]);
    }
    // espalha sem sobrepor: a ordem é sorteada, o lugar não
    slots.forEach((s, q) => (s[2] = luck(q, i + 3)));
    if (n < slots.length) slots.sort((a, b) => a[2] - b[2]);
    for (let q = 0; q < slots.length; q++) {
      const [r, a, ran] = slots[q];
      if (q >= n) {
        L.push({ k: 'glyph', x: cx + Math.cos(a) * r - gap / 2, y: cy + Math.sin(a) * r - gap / 2, w: gap, h: gap, kind: 'speck', c: 'soft', o: (r - r0) / (R - r0) });
        continue;
      }
      const wob = L.t == null ? 0 : Math.sin(TAU * (L.t + ran)) * L.cell * 0.12;
      L.push({ k: 'dot', x: cx + Math.cos(a) * (r + wob), y: cy + Math.sin(a) * (r + wob), r: gap * (0.4 + 0.12 * ran), c, solid: true, hit: gap * 0.6, o: (r - r0) / (R - r0), tip: [f.names[i], f.groups?.[i] || '', L.fmt(f.series[0].vals[i])] });
    }
    k.line(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, cx + Math.cos(a0) * (R + T * 0.3), cy + Math.sin(a0) * (R + T * 0.3));
    if (names) {
      const a = a0 + w / 2;
      const flip = Math.cos(a) < 0;
      L.push({ k: 'text', x: cx + Math.cos(a) * (R + T * 0.5), y: cy + Math.sin(a) * (R + T * 0.5), t: k.fit(f.names[i], Math.min(P.w, P.h) * 0.14, z, 600), s: z, w: 600, al: flip ? 'r' : 'l', b: 'm', c: 'soft', rot: flip ? a + Math.PI : a });
    }
  });
  if (f.groups) L.legend = f.groupNames.map((q, i) => ({ name: q, c: i }));
  const t = L.lang === 'en' ? 'One dot is worth' : 'Cada ponto vale';
  if (r0 > T * 3.6) {
    const s = Math.min(T, (r0 * 1.5 * T) / k.wide(t));
    k.text(cx, cy - s * 0.9, t, { al: 'c', b: 'm', s });
    k.text(cx, cy + s * 1.1, L.fmt(worth), { al: 'c', b: 'm', s: Math.min(s * 2.4, r0 * 0.5), w: 700, c: 'fg' });
  }
}

// ---- roda: o tempo dá a volta, cada série é um aro de blocos ------------------------------
export function wheel(L) {
  const D = clothOf(L, { most: 53 });
  if (!D) return L.no('num');
  const k = kit(L);
  const { T } = k;
  const P = L.P;
  const names = L.o.axis && D.cols.some(Boolean) && D.C <= 40;
  const long = names ? Math.max(...D.cols.map((t) => k.wide(t, T, 600))) + T * 0.8 : 0;
  const R = Math.min(P.w / 2 - long, P.h / 2 - (names ? T * 1.7 : 0));
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const r0 = R * clamp(L.o.hole, 0.1, 0.85);
  const turn = L.t == null ? 0 : L.t * TAU;
  const thick = (R - r0) / D.R;
  // de cada valor, blocos: mais valor, mais bloco aceso dentro da fatia
  const bits = Math.max(1, Math.round((TAU * R) / D.C / (L.cell * 1.1)));
  for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) {
    const q = D.val[r][c];
    if (q == null) continue;
    const w = TAU / D.C;
    const on = Math.max(1, Math.round((0.12 + 0.88 * q) * bits));
    for (let b = 0; b < on; b++) {
      const a = c * w + ((b + (bits - on) / 2) * w) / bits + (r % 2 ? turn : -turn) / D.C;
      const lift = thick * 0.42 * (luck(r * 97 + c * 13 + b, 5) - 0.5) * (1 - L.o.tidy) * 0.8;
      L.push({ k: 'arc', x: cx, y: cy, r0: r0 + r * thick + thick * 0.14 + lift, r1: r0 + (r + 1) * thick - thick * 0.14 + lift, a0: a + (w / bits) * 0.1, a1: a + (w / bits) * 0.9, c: step(L, D.tone[r][c], 0, 1), solid: true, o: c / D.C, tip: tell(L, D, r, c) });
    }
  }
  if (names) D.cols.forEach((t, i) => {
    const a = ((i + 0.5) / D.C) * TAU - Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // o nome começa depois do raio, pro lado de fora
    k.text(cx + c * (R + T * 0.7), cy + s * (R + T * 0.9), t, { al: Math.abs(c) < 0.25 ? 'c' : c > 0 ? 'l' : 'r', b: 'm', w: 600 });
  });
  scaled(L, D);
}

// ---- fitas: cada nome é um feixe de fios que muda de lugar a cada coluna -----------------------
export function ribbons(L) {
  const seq = runOf(L, { top: 14, long: 40 });
  if (seq.heads.length < 2) return L.no('twoNums');
  const f = { names: seq.names, series: seq.heads.map((h, c) => ({ name: h, vals: seq.vals.map((v) => v[c]) })) };
  const k = kit(L);
  const { T, u } = k;
  const P = { ...L.P };
  const [S, N] = [f.series.length, f.names.length];
  const wideN = Math.min(P.w * 0.26, Math.max(...f.names.map((t) => k.wide(t, T, 600))) + T);
  P.w -= wideN;
  if (L.o.axis) P.h -= T * 1.7;
  const each = f.series.map((s) => {
    const tot = sum(s.vals.map((v) => Math.max(0, v || 0))) || 1;
    const gap = (P.h * 0.16 * (0.4 + L.o.gap)) / Math.max(1, N - 1);
    const room = P.h - gap * (N - 1);
    let y = P.y;
    const spot = [];
    f.names.map((_, i) => i).sort((a, b) => (s.vals[b] || 0) - (s.vals[a] || 0) || a - b).forEach((i) => {
      const h = (Math.max(0, s.vals[i] || 0) / tot) * room;
      spot[i] = [y, y + h];
      y += h + gap;
    });
    return spot;
  });
  const X = (s) => P.x + (P.w * s) / (S - 1);
  const breathe = (i, x) => (L.t == null ? 0 : Math.sin(TAU * (L.t + x * 0.7 + i * 0.13)) * T * 0.22);
  for (let i = 0; i < N; i++) {
    const tall = Math.max(...each.map((e) => e[i][1] - e[i][0]));
    const threads = clamp(Math.round(tall / (L.cell * 0.3)), 1, 26);
    for (let t = 0; t < threads; t++) {
      const [p, q] = [t / threads, (t + (threads > 1 ? 0.62 : 1)) / threads];
      const up = [];
      const low = [];
      for (let s = 0; s < S - 1; s++) for (let z = s ? 1 : 0; z <= 12; z++) {
        const e = z / 12;
        const m = e * e * (3 - 2 * e);
        const [a, b] = [each[s][i], each[s + 1][i]];
        const x = mix(X(s), X(s + 1), e);
        const [y0, y1] = [mix(a[0], b[0], m) + breathe(i, x / P.w), mix(a[1], b[1], m) + breathe(i, x / P.w)];
        up.push([x, mix(y0, y1, p)]);
        low.push([x, mix(y0, y1, q)]);
      }
      // um fio em cada quatro leva a cor vizinha
      L.push({ k: 'poly', p: [...up, ...low.reverse()], c: t % 4 === 3 ? (i + 1) % L.n : i % L.n, solid: true, o: wait(i, N) * 0.5, from: 'l', tips: f.series.map((s, z) => [X(z), 0, f.names[i], s.name, L.fmt(s.vals[i])]) });
    }
    const [a, b] = each[S - 1][i];
    if (b - a > T * 0.5) k.text(P.x + P.w + T * 0.5, (a + b) / 2, k.fit(f.names[i], wideN - T, clamp(b - a, T * 0.6, T), 600), { b: 'm', w: 600, c: 'fg', s: clamp(b - a, T * 0.6, T) });
  }
  if (L.o.axis) k.names(f.series.map((s) => s.name), X, P.y + P.h + T * 0.6, P.w / (S - 1));
}

// ---- pista: cada nome corre uma raia, e o valor é o quanto ele andou ----------------------------
export function track(L) {
  const f = oneOf(L, { top: 12, sort: L.o.sort === 'auto' ? 'down' : undefined });
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  const top = Math.max(...v);
  if (!(top > 0)) return L.no('positive');
  const k = kit(L);
  const { T, u } = k;
  const P = { ...L.P };
  const n = v.length;
  const longest = Math.min(P.w * 0.3, Math.max(...f.names.map((t) => k.wide(t, T, 600))) + T);
  // sobe reto, faz a curva, desce, e quem sobra vira de novo
  const wide = P.w > P.h * 0.9;
  const lane = Math.min((P.w - longest * 0.2) / Math.max(3 * n + 5.8, wide ? 3.4 * n + 3 : 3.1 * n + 3), (P.h * 0.5) / (n + 1.5));
  const inner = lane * 1.4;
  const R = inner + lane * n;
  const c1 = [P.x + R, P.y + R];
  const base = P.y + P.h - (L.o.axis ? T * 1.6 : 0);
  const second = Math.max(c1[1] + lane, base - R);
  const c2x = c1[0] + inner * 2 + lane * n;
  const go = (i) => {
    // raia de dentro é a última; a de fora, a maior
    const r = inner + lane * (n - 1 - i + 0.5);
    const pts = [[c1[0] - r, base]];
    pts.push([c1[0] - r, c1[1]]);
    for (let a = 1; a <= 40; a++) pts.push([c1[0] - Math.cos((a / 40) * Math.PI) * r, c1[1] - Math.sin((a / 40) * Math.PI) * r]);
    const r2 = c2x - c1[0] - r;
    pts.push([c1[0] + r, second]);
    for (let a = 1; a <= 40; a++) pts.push([c2x - Math.cos((a / 40) * Math.PI) * r2, second + Math.sin((a / 40) * Math.PI) * r2]);
    pts.push([c2x + r2, P.y + lane]);
    return pts;
  };
  const len = (p) => p.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  const cut = (p, d) => {
    const out = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (s >= d) return out.push([mix(p[i - 1][0], p[i][0], s ? d / s : 0), mix(p[i - 1][1], p[i][1], s ? d / s : 0)]), out;
      d -= s;
      out.push(p[i]);
    }
    return out;
  };
  const lanes = f.names.map((_, i) => go(i));
  // deixa lugar pro nome depois da ponta
  const tag = L.o.values && lane > T * 0.5 ? Math.max(...f.names.map((t, i) => k.wide(`${t}  ${L.fmt(f.series[0].vals[i])}`, Math.min(T, lane * 0.86), 700))) + T : 0;
  const unit = (Math.min(...lanes.map(len)) - tag) / top;
  const color = f.groups ? (i) => f.groupNames.indexOf(f.groups[i]) : (i) => (L.o.colorBy === 'one' ? 0 : step(L, n > 1 ? 1 - i / (n - 1) : 1, 0, 1));
  lanes.forEach((p, i) => {
    L.push({ k: 'line', p: cut(p, unit * top), w: 1.4 * u, c: 'grid' });
    const d = Math.max(v[i] * unit, lane * 0.4);
    const run = cut(p, d);
    L.push({ k: 'line', p: run, w: lane * clamp(1 - L.o.gap, 0.12, 0.98), c: color(i), from: 'path', flat: true, o: wait(i, n) * 0.5, tip: [f.names[i], f.groups?.[i] || '', L.fmt(f.series[0].vals[i])], solid: true, race: L.t });
    const [x, y] = run.at(-1);
    const back = run.at(-2) || [x, y + 1];
    const a = Math.atan2(y - back[1], x - back[0]);
    if (lane > T * 0.5 && L.o.values) {
      const flip = Math.cos(a) < -0.01;
      const s = Math.min(T, lane * 0.86);
      L.push({ k: 'text', x: x + Math.cos(a) * s * 0.5, y: y + Math.sin(a) * s * 0.5, t: `${f.names[i]}  ${L.fmt(f.series[0].vals[i])}`, s, w: 700, al: flip ? 'r' : 'l', b: 'm', c: 'fg', rot: flip ? a + Math.PI : a, plate: true });
    }
  });
  for (const [x, y] of [c1, [c2x, second]]) L.push({ k: 'dot', x, y, r: lane * 0.36, c: 'fg', solid: true });
  if (f.groups) L.legend = f.groupNames.map((q, i) => ({ name: q, c: i }));
}

// ---- tiras: cada nome é uma fita de cores na proporção das colunas ----------------------------------
export function strips(L) {
  let f = L.frame({ wide: 40, keep: true, sort: 'none', most: Math.floor(L.P.h / (3 * L.u)) });
  // uma medida só e registros demais: soma por grupo
  if (f.series.length === 1 && f.hidden) f = { ...oneOf(L, { top: 120, sort: 'down' }), hidden: 0 };
  if (f.hidden) L.note = L.lang === 'en' ? `Top ${f.names.length} of ${L.fmt(f.names.length + f.hidden)}` : `${f.names.length} maiores de ${L.fmt(f.names.length + f.hidden)}`;
  const k = kit(L);
  const { T, P } = k;
  const S = f.series;
  const tot = f.names.map((_, i) => sum(S.map((s) => Math.max(0, s.vals[i] || 0))));
  const top = Math.max(...tot);
  if (!(top > 0)) return L.no('positive');
  const n = f.names.length;
  const row = P.h / n;
  const z = k.small(row * 0.5);
  const named = L.o.axis && row > T * 1.3;
  const thin = row < T * 1.1;
  const h = row * (named ? 0.56 : thin ? 0.94 : clamp(1 - L.o.gap, 0.1, 1));
  const many = S.length > 9;
  const colorOf = (j) => (many ? step(L, j, 0, S.length - 1) : j);
  f.names.forEach((name, i) => {
    const w = (tot[i] / top) * P.w * 0.92;
    // cada uma começa onde o seu maior pedaço fica no eixo do meio
    const best = S.reduce((a, s, j) => ((s.vals[i] || 0) > (S[a].vals[i] || 0) ? j : a), 0);
    let before = 0;
    for (let j = 0; j < best; j++) before += Math.max(0, S[j].vals[i] || 0);
    const x0 = S.length > 1 && tot[i] > 0 ? clamp(P.x + P.w / 2 - ((before + (S[best].vals[i] || 0) / 2) / tot[i]) * w, P.x, P.x + P.w - w) : P.x + (P.w - w) / 2;
    const y = P.y + i * row;
    let x = x0;
    S.forEach((s, j) => {
      const q = (Math.max(0, s.vals[i] || 0) / tot[i]) * w;
      if (q > 0) L.push({ k: 'rect', x, y, w: q, h, c: S.length > 1 ? colorOf(j) : i % L.n, solid: thin || (many && q < T * 0.9), from: 'l', o: wait(i, n) * 0.5 + (j / S.length) * 0.3, tip: [name, s.name, L.fmt(s.vals[i])], block: true });
      x += q;
    });
    if (named) k.text(x0 + w, y + h + z * 0.25, k.fit(name, P.w * 0.6, z, 600), { al: 'r', b: 't', s: z, w: 600 });
    if (!thin) L.push({ k: 'line', p: [[P.x, y + h], [P.x + P.w, y + h]], w: 1.2 * L.u, c: 'grid' });
  });
  if (many) L.scale = { lo: S[0].name, hi: S.at(-1).name };
  else if (S.length > 1) L.legend = S.map((s, j) => ({ name: s.name, c: j }));
}

// ---- contas: fios de contas, a gota aponta pra onde o valor vai ---------------------------------------
export function beads(L) {
  const D = clothOf(L, { most: 24 });
  if (!D) return L.no('num');
  const k = kit(L);
  const P = framed(L, D, k);
  const [w, h] = [P.w / D.C, P.h / D.R];
  const big = Math.min(w * 1.8, h * 1.8) * (L.o.weight ?? 1);
  for (let c = 0; c < D.C; c++) {
    const x = P.x + (c + 0.5) * w;
    if (L.o.ground !== false) k.line(x, P.y, x, P.y + P.h, { c: 'grid', w: 1.6 * L.u });
    const order = Array.from({ length: D.R }, (_, r) => r).filter((r) => D.val[r][c] != null).sort((a, b) => D.val[b][c] - D.val[a][c]);
    for (const r of order) {
      const q = D.val[r][c];
      const was = D.val[r][c - 1] ?? q;
      const s = big * (0.1 + 0.9 * Math.sqrt(q)) * (1 + sway(L, c / D.C, r / D.R) * 2.4);
      const kind = Math.abs(q - was) < 0.03 ? 'disc' : q > was ? 'dropup' : 'dropdown';
      L.push({ k: 'glyph', x: x - s / 2, y: P.y + (r + 0.5) * h - s / 2, w: s, h: s, kind, c: L.o.colorBy === 'group' || L.o.colorBy === 'item' ? c % L.n : step(L, D.tone[r][c], 0, 1), o: r / D.R, see: L.o.sheer ?? 0.86, tip: tell(L, D, r, c), rim: true });
    }
  }
  scaled(L, D);
}

// ---- fuso: o tempo desce, as séries engordam dos dois lados ----------------------------------------------
export function spindle(L) {
  let f = L.frame({ wide: 40, keep: true, sort: 'none' });
  if (f.dated || f.series.length > 9) {
    const q = runOf(L, { top: 8, long: 120 });
    f = { names: q.heads, series: q.names.map((n, i) => ({ name: n, ci: i, vals: q.vals[i] })) };
  }
  const k = kit(L);
  const { T } = k;
  const n = f.names.length;
  if (n < 3) return L.no('three');
  const P = { ...L.P };
  const S = f.series;
  const left = L.o.axis ? Math.min(P.w * (L.own ? 0.36 : 0.2), Math.max(...f.names.map((t) => k.wide(L.day(t)))) + T) : 0;
  const side = S.length > 1 ? P.w * 0.24 : 0;
  const cx = P.x + left + (P.w - left - side) / 2;
  const half = (P.w - left - side) / 2;
  const tot = f.names.map((_, i) => sum(S.map((s) => Math.max(0, s.vals[i] || 0))));
  const top = Math.max(...tot) || 1;
  const low = L.o.zero ? 0 : Math.min(...tot) * 0.55;
  const Y = (i) => P.y + (P.h * i) / (n - 1);
  const every = k.every(f.names, P.h / n, false);
  if (L.o.axis) f.names.forEach((t, i) => {
    if (i % every) return;
    k.line(P.x + left, Y(i), P.x + P.w - side, Y(i));
    k.text(P.x + left - T * 0.6, Y(i), L.own ? k.fit(L.day(t), left - T * 0.6) : L.day(t), { al: 'r', b: 'm' });
  });
  const wob = (i, j) => (L.t == null ? 0 : Math.sin(TAU * (L.t + i / n + j * 0.17)) * half * 0.03);
  // de fora pra dentro: cada camada cobre o miolo da anterior
  for (let j = S.length - 1; j >= 0; j--) {
    const right = f.names.map((_, i) => [cx + (sum(S.slice(0, j + 1).map((s) => Math.max(0, s.vals[i] || 0))) / tot[i] || 0) * ((tot[i] - low) / (top - low || 1)) * half + wob(i, j), Y(i)]);
    const r = L.o.curve ? smooth(right.map(([x, y]) => [y, x]), n > 200 ? 2 : 8).map(([y, x]) => [x, y]) : right;
    L.push({ k: 'poly', p: [...r, ...[...r].reverse().map(([x, y]) => [cx * 2 - x, y])], c: j, o: j * 0.08, from: 'c', cx, cy: P.y + P.h / 2, rim: true, tip: [S[j].name, '', L.fmt(sum(S[j].vals))] });
  }
  if (side) {
    // meia-lua: o total de cada série
    const sums = S.map((s, j) => [Math.max(0, sum(s.vals)), j]).sort((a, b) => b[0] - a[0]);
    const m = sums[0][0] || 1;
    const R = Math.min(side * 0.42, (P.h * 0.9) / (sum(sums.map(([v]) => Math.sqrt(v / m))) + S.length * 0.4) );
    let y = P.y + T * 0.4;
    for (const [v, j] of sums) {
      const r = R * Math.sqrt(v / m);
      y += r;
      const x = P.x + P.w - side * 0.5;
      L.push({ k: 'arc', x, y, r0: 0, r1: r, a0: -Math.PI / 2, a1: Math.PI / 2, c: j, o: 0.5, tip: [S[j].name, '', L.fmt(v)] });
      k.text(x, y + T * 0.25, k.fit(S[j].name, side), { al: 'c', b: 't', w: 600, c: 'fg' });
      y += T * 1.9;
    }
  }
}

// ---- globo: a tabela embrulhada numa bola que gira --------------------------------------------------------
export function globe(L) {
  const D = clothOf(L, { most: 90 });
  if (!D) return L.no('num');
  const P = L.P;
  const R = Math.min(P.w, P.h) / 2;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const s = Math.max(L.cell * 0.66, R / 46);
  const n = Math.floor(R / s);
  const spin = (L.t ?? 0.08) + L.o.spin / 360;
  const tilt = 0.36;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const [x, y] = [(i * s) / R, (j * s) / R];
    const d = x * x + y * y;
    if (d > 0.985) continue;
    const z = Math.sqrt(1 - d);
    // inclina o eixo, depois acha a linha e a coluna daquele ponto da bola
    const [yy, zz] = [y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
    const lat = Math.asin(clamp(yy, -1, 1)) / Math.PI + 0.5;
    const lon = (((Math.atan2(x, zz) / TAU + spin) % 1) + 1) % 1;
    const q = L.o.smooth ? D.at(lon, lat, true) : D.get(...D.near(lon, lat));
    if (q == null) continue;
    // na beirada a peça míngua: é o que faz a bola parecer redonda
    const edge = clamp(0.35 + z * 0.85, 0, 1);
    const box = { x: cx + i * s - (s * edge) / 2, y: cy + j * s - (s * edge) / 2, w: s * edge, h: s * edge };
    stitch(L, q, box, { ground: false, tip: tell(L, D, ...D.near(lon, lat)), o: Math.sqrt(d) });
    }
  scaled(L, D);
}

// ---- lente: coluna e linha com mais valor ganham espaço ------------------------------------------------------
export function lens(L) {
  const D = clothOf(L, { most: 48 });
  if (!D) return L.no('num');
  const k = kit(L);
  const P = { ...L.P };
  const bend = L.o.bend;
  const share = (list) => {
    const [lo, hi] = [Math.min(...list), Math.max(...list)];
    const w = list.map((v) => 0.12 + ((v - lo) / (hi - lo || 1)) ** 1.2 * 2 * bend + (1 - Math.min(1, bend)) * 0.6);
    const t = sum(w);
    return w.map((v) => v / t);
  };
  const mean = (l) => ((q) => (q.length ? sum(q) / q.length : 0))(l.filter((v) => v != null));
  // poucas linhas ou colunas: cada valor abre em várias contas
  const rep = (n, room) => Math.max(1, Math.round(room / n / (L.cell * 0.9)));
  const [ky, kx] = [rep(D.R, P.h), rep(D.C, P.w)];
  const [RR, CC] = [D.R * ky, D.C * kx];
  const at = (r, c) => (L.o.smooth ? D.at((c + 0.5) / CC, (r + 0.5) / RR) : D.get(Math.floor(r / ky), Math.floor(c / kx)));
  const val = Array.from({ length: RR }, (_, r) => Array.from({ length: CC }, (_, c) => at(r, c)));
  const size = Array.from({ length: RR }, (_, r) => Array.from({ length: CC }, (_, c) => D.val[Math.floor(r / ky)][Math.floor(c / kx)]));
  const wob = (i, n) => (L.t == null ? 0 : 0.35 * Math.sin(TAU * (L.t + (i / n) * 2)));
  const ws = share(Array.from({ length: CC }, (_, c) => mean(size.map((r) => r[c])) * (1 + wob(c, CC) * 0.4)));
  const hs = share(Array.from({ length: RR }, (_, r) => mean(size[r]) * (1 + wob(r, RR) * 0.4)));
  const tags = L.o.axis;
  const lw = tags && D.rows.some(Boolean) ? Math.min(P.w * 0.24, Math.max(...D.rows.map((n) => k.wide(n, k.T, 600))) + k.T * 0.8) : 0;
  if (lw) (P.x += lw), (P.w -= lw);
  if (tags && D.cols.some(Boolean)) P.h -= k.T * 1.7;
  // nome só onde a linha ou a coluna tem espaço pra ele
  const label = (list, sizes, each, from, room, put, need) => {
    let p = from;
    let last = -1e9;
    list.forEach((n, i) => {
      const s = sum(sizes.slice(i * each, i * each + each)) * room;
      const mid = p + s / 2;
      p += s;
      if (n && mid - last >= need(n)) put(n, mid), (last = mid);
    });
  };
  if (lw) label(D.rows, hs, ky, P.y, P.h, (n, y) => k.text(P.x - k.T * 0.6, y, k.fit(n, lw, k.T, 600), { al: 'r', b: 'm', w: 600 }), () => k.T * 1.15);
  if (tags) label(D.cols, ws, kx, P.x, P.w, (n, x) => k.text(x, P.y + P.h + k.T * 0.5, n, { al: 'c', b: 't' }), (n) => k.wide(n) + k.T * 0.7);
  let y = P.y;
  for (let r = 0; r < RR; r++) {
    const h = hs[r] * P.h;
    let x = P.x;
    for (let c = 0; c < CC; c++) {
      const w = ws[c] * P.w;
      const q = val[r][c];
      if (q != null) L.push({ k: 'glyph', x, y, w, h, ...(L.o.glyphs === 'mix' ? { kind: 'disc' } : symbolOf(L, q, { x, y, w, h }, step(L, q, 0, 1))), ...((k) => ({ ...k, size: k.size * 0.94 }))(looksOf(L, q, { x, y, w, h })), z: q, c: step(L, q, 0, 1), o: (r / RR + c / CC) / 2, tip: tell(L, D, Math.floor(r / ky), Math.floor(c / kx)), ...(['mix', 'square', 'own'].includes(L.o.glyphs) ? null : symbolOf(L, q, { x, y, w, h }, step(L, q, 0, 1))) });
      x += w;
    }
    y += h;
  }
  scaled(L, D);
}

// ---- campo: linhas que viram conforme o valor, com os números no lugar deles -----------------------------------
export function currents(L) {
  const D = clothOf(L);
  if (!D) return L.no('num');
  const k = kit(L);
  const { u } = k;
  const P = framed(L, D, k);
  const gap = Math.max(L.cell * 0.42, Math.sqrt((P.w * P.h) / 12000));
  const [gw, gh] = [Math.ceil(P.w / gap), Math.ceil(P.h / gap)];
  const used = new Uint8Array(gw * gh);
  const spotOf = (x, y) => Math.floor((y - P.y) / gap) * gw + Math.floor((x - P.x) / gap);
  const inside = (x, y) => x > P.x && y > P.y && x < P.x + P.w && y < P.y + P.h;
  const drift = L.t == null ? 0 : Math.sin(TAU * L.t) * 0.35;
  const angle = (x, y) => {
    const q = D.at((x - P.x) / P.w, (y - P.y) / P.h) ?? 0.5;
    return (q - 0.5) * Math.PI * 1.5 * L.o.bend + drift * Math.sin((x + y) * 0.004);
  };
  // os números primeiro: as linhas desviam deles
  const s = k.T * 0.8;
  if (L.o.values) for (let r = 0; r < D.R; r++) for (let c = 0; c < D.C; c++) {
    if (D.raw[r][c] == null || (D.R * D.C > 60 && luck(r * 41 + c, 2) > 46 / (D.R * D.C))) continue;
    const t = L.fmt(D.raw[r][c]);
    const [x, y] = [P.x + ((c + 0.5) * P.w) / D.C, P.y + ((r + 0.5) * P.h) / D.R];
    const w = k.wide(t, s, 700);
    let free = true;
    for (let a = x - w / 2 - gap; a < x + w / 2 + gap; a += gap * 0.7) for (let b = y - s * 0.7; b < y + s * 0.8; b += gap * 0.7) if (inside(a, b) && used[spotOf(a, b)]) free = false;
    if (!free || x - w / 2 < P.x || x + w / 2 > P.x + P.w) continue;
    for (let a = x - w / 2 - gap; a < x + w / 2 + gap; a += gap * 0.7) for (let b = y - s * 0.7; b < y + s * 0.8; b += gap * 0.7) if (inside(a, b)) used[spotOf(a, b)] = 1;
    k.text(x, y, t, { al: 'c', b: 'm', s, w: 700, c: 'fg' });
  }
  const seeds = [];
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) seeds.push([P.x + (i + 0.5) * gap, P.y + (j + 0.5) * gap, luck(i, j)]);
  seeds.sort((a, b) => a[2] - b[2]);
  let z = 0;
  for (const [sx, sy] of seeds) {
    if (!inside(sx, sy) || used[spotOf(sx, sy)]) continue;
    const mine = [];
    const walk = (dir) => {
      const out = [];
      let [x, y] = [sx, sy];
      let was = spotOf(sx, sy);
      for (let i = 0; i < 260; i++) {
        const a = angle(x, y);
        x += Math.cos(a) * gap * 0.5 * dir;
        y += Math.sin(a) * gap * 0.5 * dir;
        if (!inside(x, y)) break;
        const g = spotOf(x, y);
        if (g !== was && used[g]) break;
        if (g !== was) (used[g] = 1), mine.push(g);
        was = g;
        out.push([x, y]);
      }
      return out;
    };
    used[spotOf(sx, sy)] = 1;
    const p = [...walk(-1).reverse(), [sx, sy], ...walk(1)];
    if (p.length < 7) continue;
    const m = p[p.length >> 1];
    const [r, c] = D.near((m[0] - P.x) / P.w, (m[1] - P.y) / P.h);
    L.push({ k: 'line', p: p.filter((_, i) => i % 2 === 0 || i === p.length - 1), w: gap * 0.42 * L.o.weight, c: step(L, D.at((m[0] - P.x) / P.w, (m[1] - P.y) / P.h) ?? 0, 0, 1), solid: true, from: 'l', o: (m[0] - P.x) / P.w * 0.6, tip: tell(L, D, r, c) });
    if (++z > 2600) break;
  }
  scaled(L, D);
}

// ---- retalhos: cada pedaço do todo costurado com o seu ponto -----------------------------------------------------
export function quilt(L) {
  const f = oneOf(L, { sort: 'down', top: 110 });
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  if (!(sum(v) > 0)) return L.no('positive');
  const P = L.P;
  const k = kit(L);
  // tudo cai numa grade só: os retalhos encostam sem sobra
  const g = cellsIn(P, L, 0.8);
  const order = v.map((x, i) => [x, i]).filter(([x]) => x > 0);
  const cut = (list, x, y, w, h) => {
    if (!list.length || w < 1 || h < 1) return;
    if (list.length === 1 || w * h < 2) return patch(list[0][1], x, y, w, h);
    const tot = sum(list.map(([a]) => a));
    let a = 0;
    let i = 0;
    while (i < list.length - 1 && (a + list[i][0] <= tot / 2 || i === 0)) a += list[i++][0];
    const q = a / tot;
    if (w * g.w >= h * g.h) {
      const m = clamp(Math.round(w * q), 1, Math.max(1, w - 1));
      cut(list.slice(0, i), x, y, m, h);
      cut(list.slice(i), x + m, y, w - m, h);
    } else {
      const m = clamp(Math.round(h * q), 1, Math.max(1, h - 1));
      cut(list.slice(0, i), x, y, w, m);
      cut(list.slice(i), x, y + m, w, h - m);
    }
  };
  const rank = new Map(order.map(([, i], z) => [i, order.length > 1 ? 1 - z / (order.length - 1) : 1]));
  const KINDS = ['nest', 'eye', 'plus', 'check', 'quarter', 'bars', 'frame', 'disc', 'diamond', 'dash'];
  const patch = (i, x, y, w, h) => {
    const gi = f.groups ? f.groupNames.indexOf(f.groups[i]) : i;
    const c = gi % L.n;
    // o menor tem ponto miúdo, o maior tem ponto grande
    const size = 2 ** ((rank.get(i) ?? 0) * 3);
    const picked = L.o.glyphs !== 'mix' ? symbolOf(L, rank.get(i) ?? 0, { x: P.x + x * g.w, y: P.y + y * g.h, w: w * g.w, h: h * g.h }, c) : null;
    const kind = picked ? picked.kind : KINDS[(gi + Math.floor(gi / L.n) * 3) % KINDS.length];
    const tip = [f.names[i], f.groups?.[i] || '', L.fmt(f.series[0].vals[i])];
    const box = { x: P.x + x * g.w, y: P.y + y * g.h, w: w * g.w, h: h * g.h };
    const o = (x / g.c + y / g.r) / 2;
    const z = Math.sqrt((f.series[0].vals[i] || 0) / Math.max(...v));
    let [nx, ny, off] = [1, 1, Infinity];
    for (let a = 1; a <= Math.max(1, Math.ceil(box.w / (g.w * size)) * 2); a++) {
      const b = Math.max(1, Math.round(box.h / (box.w / a)));
      const err = Math.abs(Math.log(box.w / a / (box.h / b))) * 6 + Math.abs(Math.log(box.w / a / (g.w * size)));
      if (err < off) [nx, ny, off] = [a, b, err];
    }
    const under = (c + 1 + (gi % Math.max(1, L.n - 1))) % L.n;
    L.push({ k: 'rect', ...box, w: box.w + 0.6, h: box.h + 0.6, c: under, solid: true, from: 'c', o, tip });
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) {
      const turn = Math.floor(luck(a * 7 + b * 31 + i, 1) * 4);
      L.push({ k: 'glyph', x: box.x + (a * box.w) / nx, y: box.y + (b * box.h) / ny, w: box.w / nx, h: box.h / ny, kind, mine: !!picked?.mine, digit: picked?.digit, z, ...looksOf(L, rank.get(i) ?? 0, { x: box.x + (a * box.w) / nx, y: box.y + (b * box.h) / ny, w: box.w / nx, h: box.h / ny }), c, g: under, turn: L.t == null ? turn : turn + Math.floor(((L.t + luck(a + b * 9 + i, 7)) % 1) * 4), o, tip });
    }
    const t = k.block(f.names[i], box.w * 0.7, box.h * 0.34, k.T * 1.3, k.T * 0.7);
    if (t && L.o.values && w * h >= 6) {
      const s = t.s;
      const tw = Math.max(...t.lines.map((l) => k.wide(l, s, 700))) + s * 0.6;
      const th = t.lines.length * s * 1.06 + s * 0.44;
      L.push({ k: 'plate', x: box.x, y: box.y + box.h - th, w: tw, h: th, tip, o });
      t.lines.forEach((l, z) => L.push({ k: 'text', x: box.x + s * 0.3, y: box.y + box.h - th + s * 0.2 + z * s * 1.06, t: l, s, w: 700, al: 'l', b: 't', c: 'fg', o }));
    }
  };
  cut(order, 0, 0, g.c, g.r);
  if (f.groups) L.legend = f.groupNames.map((q, i) => ({ name: q, c: i }));
}

// ---- circuito: a linha sobe e desce de nível em ângulo de 45° -------------------------------------------------------
export function circuit(L) {
  const seq = runOf(L, { top: 26, long: 60 });
  const one = false;
  const lines = seq.names.map((n, i) => ({ name: n, vals: seq.vals[i], c: i }));
  const heads = seq.heads;
  const n = heads.length;
  if (n < 3) return L.no('three');
  const k = kit(L);
  const { T } = k;
  const P = { ...L.P };
  const tail = one ? 0 : Math.min(P.w * 0.22, Math.max(...lines.map((l) => k.wide(l.name, T, 600))) + T * 1.4);
  P.w -= tail;
  if (L.o.axis) P.h -= T * 1.7;
  const flat = lines.flatMap((l) => l.vals).filter((v) => v != null);
  const [lo, hi] = span(flat, false);
  const order = [...flat].sort((a, b) => a - b);
  const rank = new Map();
  order.forEach((v, i) => rank.set(v, rank.has(v) ? (rank.get(v) + i) / 2 : i));
  const place = (v) => (L.o.even !== false ? rank.get(v) / (order.length - 1 || 1) : (v - lo) / (hi - lo));
  const M = lines.length;
  const levels = clamp(Math.round(L.o.levels), 2, 40);
  // quem está no mesmo nível corre lado a lado, sem tapar o outro
  const row = P.h / levels;
  const levelOf = (v) => clamp(Math.floor(place(v) * levels), 0, levels - 1);
  let crowd = 1;
  for (let i = 0; i < n; i++) {
    const c = new Map();
    lines.forEach((l) => l.vals[i] != null && c.set(levelOf(l.vals[i]), (c.get(levelOf(l.vals[i])) || 0) + 1));
    crowd = Math.max(crowd, ...c.values());
  }
  const lane = Math.min((row * 0.94) / crowd, 15 * L.u);
  const slot = Array.from({ length: n }, () => new Map());
  const at = lines.map(() => []);
  for (let i = 0; i < n; i++) lines.map((l, j) => [l.vals[i], j]).filter(([v]) => v != null).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([v, j]) => {
    const lv = levelOf(v);
    const z = slot[i].get(lv) || 0;
    slot[i].set(lv, z + 1);
    at[j][i] = P.y + P.h - (lv + 1) * row + lane * (z + 0.5);
  });
  const X = (i) => P.x + (P.w * i) / (n - 1);
  if (L.o.axis) k.names(heads.map((h) => L.day(h)), X, P.y + P.h + T * 0.6, P.w / (n - 1));
  heads.forEach((_, i) => n <= 80 && k.line(X(i), P.y, X(i), P.y + P.h));
  lines.forEach((l, j) => {
    const p = [];
    for (let i = 0; i < n; i++) {
      const y = at[j][i];
      if (y == null) continue;
      if (!p.length) p.push([X(i), y]);
      else {
        const [x0, y0] = p.at(-1);
        const dy = Math.abs(y - y0);
        const room = X(i) - x0;
        const w = Math.min(dy, room * 0.8);
        const a = x0 + (room - w) * (0.25 + 0.5 * wait(j, M));
        if (dy > 0.5) p.push([a, y0], [a + w, y]);
        p.push([X(i), y]);
      }
    }
    if (p.length < 2) return;
    L.push({ k: 'line', p, w: lane * 0.62 * L.o.weight, c: l.c % L.n, from: 'path', solid: Math.floor(l.c / L.n) === 0, dash: true, sharp: true, o: wait(j, M) * 0.4, tip: [l.name, '', ''], run: L.t });
    for (let i = 0; i < n; i++) if (at[j][i] != null && n * M < 900) L.push({ k: 'dot', x: X(i), y: at[j][i], r: lane * 0.34 * L.o.weight, c: 'bg', rim: l.c % L.n, solid: true, hit: lane, o: i / n, tip: [l.name, L.day(heads[i]), L.fmt(l.vals[i])] });
  });
  if (!one) {
    // nomes no fim, sem encostar um no outro
    const ends = lines.map((l, j) => [at[j].filter((v) => v != null).at(-1), l]).filter(([e]) => e != null).sort((a, b) => a[0] - b[0]);
    const z = Math.min(T, (P.h / ends.length) * 0.92);
    let y = -1e9;
    const ys = ends.map(([e]) => (y = Math.max(e, y + z * 1.04)));
    let over = ys.at(-1) - (P.y + P.h);
    for (let i = ys.length - 1; i >= 0 && over > 0; i--) (ys[i] = Math.min(ys[i], (ys[i + 1] ?? P.y + P.h + z) - z * 1.04));
    ends.forEach(([e, l], i) => {
      if (e != null && ys[i] != null) L.push({ k: 'line', p: [[P.x + P.w + lane * 0.5, e], [P.x + P.w + T * 0.9, ys[i]]], w: 1.4 * L.u, c: 'axis' });
      k.text(P.x + P.w + T * 1.1, ys[i], k.fit(l.name, tail - T * 1.2, z, 600), { b: 'm', s: z, w: 600, c: 'fg' });
    });
  } else L.legend = lines.map((l) => ({ name: l.name, c: l.c }));
}

// ---- explosão: um raio por registro ------------------------------------------------------------------------------------
export function burst(L) {
  const r = rawOf(L.table, { ...L.fo(), most: 6000 });
  const list = r.list.filter((d) => d.v[0] != null);
  if (list.length < 3) return L.no('three');
  const P = L.P;
  const k = kit(L);
  const [lo, hi] = span(list.map((d) => d.v[0]), false);
  const sorted = [...new Set(list.map((d) => d.v[0]))].sort((a, b) => a - b);
  const rank = new Map(sorted.map((v, i) => [v, sorted.length > 1 ? i / (sorted.length - 1) : 1]));
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const byGroup = r.groupNames.length > 1 && r.groupNames.length <= L.n && L.o.colorBy !== 'value';
  const n = list.length;
  const named = n <= 40 && L.o.axis;
  const reach = Math.min(P.w, P.h) / 2 - (named ? k.T * 2.4 : 0);
  // vários registros no mesmo raio: um atrás do outro
  const spokes = Math.min(n, 240);
  const w = TAU / spokes;
  const r00 = reach * L.o.hole;
  const at = Array.from({ length: spokes }, () => 0);
  const amount = (d) => Math.max(0, d.v[0] - Math.min(0, lo)) || 0;
  list.forEach((d, i) => (at[Math.floor((i * spokes) / n)] += amount(d)));
  const most = Math.max(...at) || 1;
  const done = at.map(() => 0);
  list.forEach((d, i) => {
    const q = rank.get(d.v[0]);
    const z = Math.floor((i * spokes) / n);
    const a = z * w - Math.PI / 2 + ((L.o.spin || 0) / 360) * TAU;
    const go = L.t == null ? 1 : 0.8 + 0.2 * Math.sin(TAU * (L.t + luck(z, 9)));
    const long = ((reach - r00) / most) * go;
    const r0 = r00 + done[z] * long;
    done[z] += amount(d);
    const r1 = r00 + done[z] * long;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // o raio abre pra fora, como luz
    const [f0, f1] = [r0 * w * 0.4 * (L.o.weight ?? 1), r1 * w * 0.4 * (L.o.weight ?? 1)];
    const fat = f1;
    const nick = Math.min((r1 - r0) * 0.12, 1.4 * L.u);
    L.push({ k: 'poly', p: [[cx + c * r0 - s * f0, cy + s * r0 + c * f0], [cx + c * (r1 - nick) - s * f1, cy + s * (r1 - nick) + c * f1], [cx + c * (r1 - nick) + s * f1, cy + s * (r1 - nick) - c * f1], [cx + c * r0 + s * f0, cy + s * r0 - c * f0]], c: byGroup ? r.groupNames.indexOf(d.group) : step(L, q, 0, 1), solid: true, o: ((r0 - r00) / (reach - r00)) * 0.6 + (z % 7) * 0.05, from: 'c', cx, cy, tip: [d.name, d.group || '', L.fmt(d.v[0])] });
    if (named) {
      const flip = c < 0;
      L.push({ k: 'text', x: cx + c * (r1 + Math.min(fat, k.T) + k.T * 0.3), y: cy + s * (r1 + Math.min(fat, k.T) + k.T * 0.3), t: k.fit(d.name, k.T * 7), s: Math.min(k.T, r1 * w * 0.9), w: 600, al: flip ? 'r' : 'l', b: 'm', c: 'soft', rot: flip ? a + Math.PI : a });
    }
  });
  if (byGroup) L.legend = r.groupNames.map((q, i) => ({ name: q, c: i }));
  else L.scale = { lo: L.fmt(lo), hi: L.fmt(hi) };
}

// ---- cápsulas: vizinhos no mesmo nível se fundem ----------------------------------------------------------------------------
export function capsules(L) {
  const D = clothOf(L);
  if (!D) return L.no('num');
  const k = kit(L);
  const P = framed(L, D, k);
  const g = cellsIn(P, L, 1, D);
  const levels = L.n + 1;
  const lv = Array.from({ length: g.r }, (_, j) => Array.from({ length: g.c }, (_, i) => {
    const [x, y] = [(i + 0.5) / g.c, (j + 0.5) / g.r];
    const q = L.o.smooth ? D.at(x, y) : D.get(...D.near(x, y));
    return q == null ? -1 : clamp(Math.floor((q + sway(L, x, y)) * levels), 0, levels - 1);
  }));
  const run = (cells, l) => {
    const [a, b] = [cells[0], cells.at(-1)];
    const [x, y] = [(b[0] + 0.5) / g.c, (b[1] + 0.5) / g.r];
    L.push({ k: 'line', p: [[P.x + (a[0] + 0.5) * g.w, P.y + (a[1] + 0.5) * g.h], [P.x + (b[0] + 0.5) * g.w, P.y + (b[1] + 0.5) * g.h]], w: Math.min(g.w, g.h) * 0.8 * L.o.weight, c: shade(L, (l + 0.5) / (levels - 1)), solid: true, from: 'l', o: a[0] / g.c, tip: tell(L, D, ...D.near(x, y)), stub: true });
  };
  // cada nível corre numa direção: deitado, em pé, nas diagonais
  const WAYS = [[1, 0], [1, 1], [0, 1], [1, -1]];
  for (let l = 1; l < levels; l++) {
    const [dx, dy] = WAYS[(l - 1) % 4];
    const done = new Set();
    for (let j = 0; j < g.r; j++) for (let i = 0; i < g.c; i++) {
      if (lv[j][i] !== l || done.has(j * g.c + i)) continue;
      const cells = [];
      let [a, b] = [i, j];
      while (lv[b]?.[a] === l && !done.has(b * g.c + a) && cells.length < 5 + Math.floor(luck(i, j) * 9)) (cells.push([a, b]), done.add(b * g.c + a), (a += dx), (b += dy));
      run(cells, l - 1);
    }
  }
  for (let j = 0; j < g.r; j++) for (let i = 0; i < g.c; i++) if (lv[j][i] === 0) L.push({ k: 'glyph', x: P.x + i * g.w, y: P.y + j * g.h, w: g.w, h: g.h, kind: 'speck', c: 'soft', tip: tell(L, D, ...D.near((i + 0.5) / g.c, (j + 0.5) / g.r)) });
  scaled(L, D);
}

// ---- pôster: a mesma tabela lida de vários jeitos, numa folha só -----------------------------------------------------
const HERO = ['stitch', 'currents', 'weave', 'dotrows', 'quilt', 'burst'];
const ROUND = ['globe', 'wheel', 'dotring', 'burst'];
const LONG = ['ribbons', 'circuit', 'capsules', 'dotrows'];
const TILE = ['quilt', 'lens', 'capsules', 'weave'];
const SLIM = ['strips', 'beads', 'spindle', 'dotrows'];
// [x, y, largura, altura] numa folha de 12 por 12
const PLANS = [
  { hero: [0, 0, 12, 6], stats: [0, 6, 3, 6], round: [3, 6, 5, 6], slim: [8, 6, 4, 6] },
  { stats: [0, 0, 4, 4], round: [4, 0, 8, 4], long: [0, 4, 4, 8], hero: [4, 4, 8, 8] },
  { hero: [0, 0, 8, 7], tile: [8, 0, 4, 7], long: [0, 7, 8, 5], stats: [8, 7, 4, 5] },
  { tile: [0, 0, 6, 5], hero: [6, 0, 6, 5], stats: [0, 5, 12, 2], round: [0, 7, 4, 5], long: [4, 7, 8, 5] },
];
const WIDE = [
  { hero: [0, 0, 7, 12], round: [7, 0, 5, 7], stats: [7, 7, 5, 5] },
  { stats: [0, 0, 3, 12], hero: [3, 0, 5, 12], long: [8, 0, 4, 6], slim: [8, 6, 4, 6] },
  { round: [0, 0, 4, 8], stats: [0, 8, 4, 4], hero: [4, 0, 8, 6], tile: [4, 6, 4, 6], long: [8, 6, 4, 6] },
  { tile: [0, 0, 4, 6], slim: [0, 6, 4, 6], hero: [4, 0, 4, 12], long: [8, 0, 4, 6], stats: [8, 6, 4, 6] },
];
export function poster(L) {
  const { P, u } = L;
  const k = kit(L);
  const plans = P.w > P.h * 1.15 ? WIDE : PLANS;
  const plan = plans[Math.round(L.o.plan) % plans.length];
  const gut = 26 * u * (0.4 + L.o.gap * 2.4);
  const used = new Set();
  let last = null;
  const box = ([x, y, w, h]) => ({ x: P.x + (x / 12) * (P.w + gut), y: P.y + (y / 12) * (P.h + gut), w: (w / 12) * (P.w + gut) - gut, h: (h / 12) * (P.h + gut) - gut });
  const put = (list, at, axis) => {
    const b = box(at);
    const turn = Math.round(L.o.order) % list.length;
    for (const name of [...list.slice(turn), ...list.slice(0, turn)]) {
      if (used.has(name)) continue;
      const q = L.sub(name, b, { axis: L.o.axis && axis, legend: false, values: name === 'quilt' || name === 'track' });
      if (q.miss || q.out.length < 6) continue;
      used.add(name);
      for (const m of q.out) L.push(m);
      if (q.scale && !last?.scale) last = q;
      if (q.note) L.note ||= q.note;
      return q;
    }
    return null;
  };
  let any = false;
  for (const [role, at] of Object.entries(plan)) {
    if (role === 'stats' && L.o.ground === false) continue;
    if (role === 'stats') figures(L, k, box(at));
    else if (put({ hero: HERO, round: ROUND, long: LONG, tile: TILE, slim: SLIM }[role], at, role === 'hero' || (role === 'long' && at[2] > 5))) any = true;
  }
  if (!any) return L.no('num');
  if (last) L.scale = last.scale;
}
/** Os números que a tabela já tem: o maior, o menor, o meio e a soma. */
function figures(L, k, b) {
  const f = L.frame({ wide: 60, keep: true, sort: 'none' });
  const en = L.lang === 'en';
  const list = [];
  f.names.forEach((n, i) => f.series.forEach((s) => s.vals[i] != null && list.push([s.vals[i], f.dated ? L.day(n) : n, f.series.length > 1 ? s.name : ''])));
  if (!list.length) return;
  let [hi, lo] = [list[0], list[0]];
  let all = 0;
  for (const x of list) {
    if (x[0] > hi[0]) hi = x;
    if (x[0] < lo[0]) lo = x;
    all += x[0];
  }
  const where = (x) => [x[1], x[2]].filter(Boolean).join(', ');
  const facts = [[L.fmt(hi[0]), en ? 'highest' : 'o maior', where(hi)], [L.fmt(lo[0]), en ? 'lowest' : 'o menor', where(lo)], [L.fmt(all / list.length), en ? 'average' : 'a média', ''], [L.fmt(list.length), en ? 'values in the table' : 'valores na tabela', '']];
  const across = b.w > b.h * 1.8;
  const n = across ? clamp(Math.floor(b.w / (k.T * 7)), 1, 4) : clamp(Math.floor(b.h / (k.T * 5.4)), 1, 4);
  const [w, h] = across ? [b.w / n, b.h] : [b.w, b.h / n];
  // o mesmo corpo nos quatro: o tamanho não pode fingir importância
  const same = Math.min(h * 0.6, k.T * 6, ...facts.slice(0, n).map((f) => ((across ? w - k.T : w) / k.wide(f[0], 100, 700)) * 100));
  facts.slice(0, n).forEach(([num, name, at], i) => {
    const [x, y] = across ? [b.x + i * w, b.y] : [b.x, b.y + i * h];
    const room = across ? w - k.T : w;
    const small = Math.min(k.T, h * 0.18);
    // o número maior de todos ganha um bloco de cor
    k.line(x, y, x + room, y, { c: 'fg', w: 2.4 * L.u });
    k.text(x, y + small * 0.5, k.fit(at && k.wide(`${name}: ${at}`, small, 600) <= room ? `${name}: ${at}` : name, room, small, 600), { b: 't', s: small, w: 600, c: 'soft' });
    k.text(x, y + small * 1.7, num, { b: 't', s: same, w: 700, c: i % L.n });
  });
}
export { framed, stitch, oneOf, runOf, cellsIn, scaled, tell, sway, luck };
