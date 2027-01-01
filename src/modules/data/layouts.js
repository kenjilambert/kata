// Cada gráfico é uma conta: recebe os dados e o espaço e devolve peças soltas
// (retângulos, arcos, pontos, caminhos, textos). Quem pinta é o draw.js.
// Peça: { k, c: número da cor, tip: [nome, série, valor], o: vez na entrada (0 a 1) }
import { TYPE_BASE, dressText, sideOf, textKind } from './type.js';
import { dressPieces } from './single.js';
import { HOW, HOW_NAMES, endsOf, nameOf, pinsOf, ruler } from './reads.js';
import { frameOf as readFrame, rawOf, linksOf, setsOf, daysOf, placesOf, rolesOf, areaOfTime } from './frame.js';
import { blend } from './mix.js';
import * as art from './art.js';
import * as more from './pieces.js';
import * as maps from './maps.js';
import * as living from './living.js';
import * as paper from './paper.js';
import * as light from './light.js';
import * as glow from './glow.js';
import * as wild from './wild.js';
import * as swarm from './swarm.js';
import * as signal from './signal.js';
import * as signal2 from './signal2.js';
import * as signal3 from './signal3.js';
import * as signal4 from './signal4.js';
import * as signal5 from './signal5.js';
import * as signal6 from './signal6.js';
import * as signal7 from './signal7.js';
import * as signal8 from './signal8.js';
import * as signal9 from './signal9.js';
import * as signal10 from './signal10.js';
import * as signal11 from './signal11.js';
import * as signal12 from './signal12.js';
import * as signal18 from './signal18.js';
import * as signal19 from './signal19.js';
import * as signal20 from './signal20.js';
import * as signal21 from './signal21.js';
import * as signal17 from './signal17.js';
import * as signal13 from './signal13.js';
import * as signal14 from './signal14.js';
import * as signal15 from './signal15.js';
import * as signal16 from './signal16.js';
import { DIALS, DIAL_IDS, DECK, part } from './dials.js';
import { drawPart, drawParts, dialCaption, boardOf } from './hud.js';
import { roomOf, rangeOf, aidOf } from './aid.js';
import { fineOf } from './fine.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
const ease = (t) => t * t * (3 - 2 * t);
const maxOf = (l) => l.reduce((a, b) => (b != null && b > a ? b : a), -Infinity);
const minOf = (l) => l.reduce((a, b) => (b != null && b < a ? b : a), Infinity);

/** Marcas redondas de um eixo: 0, 20, 40… */
export function ticks(lo, hi, n = 4) {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw * 0.999) || 10 * p;
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
  return out;
}
export const span = (list, zero = true) => {
  let lo = minOf(list);
  let hi = maxOf(list);
  if (!Number.isFinite(lo)) return [0, 1];
  if (zero) [lo, hi] = [Math.min(0, lo), Math.max(0, hi)];
  if (lo === hi) hi = lo + (Math.abs(lo) || 1);
  return [lo, hi];
};

/** Quantas casas depois da vírgula cada número da tabela da pessoa precisa: iguais na coluna toda. */
const counted = new WeakMap();
function decimalsOf(table, map, v) {
  let cols = counted.get(table);
  if (!cols) counted.set(table, (cols = new Map()));
  const use = rolesOf(table, map).vals.map((c) => {
    if (!cols.has(c)) {
      let d = 0;
      for (const r of table.rows) {
        const t = r[c] == null || Number.isInteger(r[c]) ? '' : String(r[c]);
        const n = t.includes('e') ? 2 : t.length - t.indexOf('.') - 1;
        if (t) d = Math.max(d, n > 5 ? 1 : Math.min(n, 2)); // 33,333333 veio de conta
      }
      cols.set(c, { d, has: new Set(table.rows.map((r) => r[c])) });
    }
    return cols.get(c);
  });
  const a = Math.abs(v);
  const least = Number.isInteger(v) ? 0 : a >= 100 ? 0 : a >= 1 ? 1 : a >= 0.01 ? 2 : 4;
  const mine = use.find((c) => c.has.has(v));
  if (mine) return a && a < 0.01 ? 4 : mine.d;
  const deep = use.reduce((m, c) => Math.max(m, c.d), 0);
  return Number.isInteger(v) && use.some((c) => !c.d) ? 0 : Math.max(deep, least);
}

// ---- ajudas de desenho ----------------------------------------------------
export function kit(L) {
  const { u, P } = L;
  const T = 21 * u * L.o.textSize; // letra dos rótulos
  const text = (x, y, t, m = {}) => t !== '' && t != null && L.push({ k: 'text', x, y, t: String(t), s: T, al: 'l', c: 'soft', ...m });
  const plain = (t, s = T, w = 500) => L.measure(String(t), s, w);
  // a letra que a pessoa aumentou pede mais espaço
  const wide = (t, s = T, w = 500) => plain(t, s, w) * (L.grow?.(String(t)) || 1);
  /** Corta com reticências pra caber. */
  const fit = (t, room, s = T, w = 500) => {
    t = String(t);
    if (wide(t, s, w) <= room) return t;
    // só não cabe porque foi aumentada: fica inteira e cresce até onde dá
    const own = plain(t, s, w);
    if (own <= room && own > 0 && L.caps) return L.caps.set(t, Math.min(L.caps.get(t) ?? 99, room / own)), t;
    let a = 0;
    let b = t.length;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (wide(t.slice(0, m).trimEnd() + '…', s, w) <= room) a = m;
      else b = m - 1;
    }
    const cut = a > 0 ? t.slice(0, a).trimEnd() + '…' : '';
    if (cut && L.cuts) L.cuts.set(cut, { t, room }), L.folds.set(cut, [t, 0]);
    return cut;
  };
  /** De quantos em quantos rótulos mostrar pra não encostar. */
  /** Letra de uma lista em linhas: encolhe um pouco antes de pular nomes. */
  const small = (row) => clamp(row * 0.8, T * 0.6, T);
  const every = (names, step, across = true) => {
    if (!names.length) return 1;
    const need = across ? Math.min(maxOf(names.map((t) => wide(t))), Math.max(step * 1.6, T * 4)) + T * 0.7 : small(step) * 1.2;
    return Math.max(1, Math.ceil(need / Math.max(step, 0.01)));
  };
  /** O maior tamanho em que o nome cabe inteiro num espaço, em até 3 linhas. */
  const block = (t, w, h, top = T * 2.4, low = T * 0.62) => {
    const words = String(t).split(/\s+/);
    let best = null;
    for (let n = 1; n <= Math.min(3, words.length); n++) {
      // reparte as palavras em n linhas parecidas
      const lines = [];
      const goal = plain(t, 100, 700) / n;
      let cur = '';
      for (const x of words) {
        const y = cur ? cur + ' ' + x : x;
        if (cur && lines.length < n - 1 && plain(y, 100, 700) > goal * 1.12) lines.push(cur), (cur = x);
        else cur = y;
      }
      lines.push(cur);
      const s = Math.min(top, (w / maxOf(lines.map((l) => plain(l, 100, 700)))) * 100, h / (lines.length * 1.08));
      if (!best || s > best.s * 1.08) best = { s, lines };
    }
    return best.s >= low ? best : null;
  };
  const line = (x0, y0, x1, y1, m = {}) => L.push({ k: 'line', p: [[x0, y0], [x1, y1]], w: 1.5 * u, c: 'grid', ...m });
  /** Escala na vertical com linhas e números. Devolve a função valor → y. */
  const vScale = (lo, hi, { x0 = P.x, x1 = P.x + P.w, y0 = P.y, y1 = P.y + P.h, n } = {}) => {
    const y = (v) => y1 - ((v - lo) / (hi - lo)) * (y1 - y0);
    if (L.o.axis) for (const t of ticks(lo, hi, n || clamp(Math.round((y1 - y0) / (T * 4)), 2, 6))) {
      line(x0, y(t), x1, y(t), t === 0 ? { c: 'axis' } : {});
      text(x0 - T * 0.5, y(t), L.tick(t), { al: 'r', b: 'm' });
    } else line(x0, y(Math.max(lo, 0)), x1, y(Math.max(lo, 0)), { c: 'axis' });
    return y;
  };
  const axisRoom = (lo, hi) => (L.o.axis ? maxOf(ticks(lo, hi, 5).map((t) => wide(L.tick(t)))) + T * 0.8 : 0);
  const names = (list, x, y, step, { al = 'c', turn = false } = {}) => {
    const n = every(list, step);
    // na tabela da pessoa, nome comprido desce pra uma segunda fileira em vez de sumir
    if (L.own && n > 1 && al === 'c' && list.length <= 24 && y + T * 2.1 < L.H) {
      return list.forEach((t, i) => {
        const s = fit(t, step * 2 - T * 0.5);
        const w = wide(s) / 2;
        text(clamp(x(i), T * 0.4 + w, Math.max(T * 0.4 + w, L.W - T * 0.4 - w)), y + (i % 2) * T * 1.1, s, { al, b: 't' });
      });
    }
    if (L.own && n > 1 && !areaOfTime(list)) L.skipped.names = true;
    list.forEach((t, i) => i % n === 0 && text(x(i), y, fit(t, step * n - T * 0.4), { al, b: 't' }));
  };
  /** Parte o nome em linhas que cabem na largura; sem espaço (japonês), parte em qualquer letra. */
  const folded = (t, room, s, most) => {
    t = String(t);
    const free = /[\u3040-\u30ff\u3400-\u9fff]/.test(t);
    const out = [''];
    for (const w of free ? [...t] : t.split(/\s+/)) {
      const y = out.at(-1) ? out.at(-1) + (free ? '' : ' ') + w : w;
      if (wide(y, s) <= room) out[out.length - 1] = y;
      else if (!out.at(-1) || out.length === most || wide(w, s) > room) return null;
      else out.push(w);
    }
    return foldOf(L, t, out);
  };
  /**
   * Nomes embaixo das colunas da tabela da pessoa: todos aparecem. Em linhas, depois em
   * duas fileiras, depois inclinados. Devolve a altura que pedem e quem escreve.
   */
  const plan = (list, x, step, { high = P.h * 0.32, ends = 'c' } = {}) => {
    const n = every(list, step);
    const old = { h: T * 1.9, put: null };
    const time = areaOfTime(list);
    if (!L.own || (n === 1 && list.every((t) => plain(t) <= step - T * 0.4)) || (time && (n === 1 || list.length > 24))) return old;
    const [L0, R0] = [P.x - T * 0.5, Math.min(L.W - T * 0.6, P.x + P.w + T * 1.6)];
    // o nome da ponta pode escorregar pra dentro em vez de quebrar
    const room = (i, span) => Math.min(R0, x(i) + span / 2) - Math.max(L0, x(i) - span / 2);
    const put = (i, y, t, s) => ((w) => text(clamp(x(i), L0 + w, Math.max(L0 + w, R0 - w)), y, t, { s, al: 'c', b: 't' }))(wide(t, s) / 2);
    const big = list.reduce((a, t) => Math.max(a, L.grow?.(String(t)) || 1), 1);
    const rows = (lots, s) => {
      const gap = s * 1.12 * big;
      let y = 0;
      const at = lots.map((lot) => {
        const top = y;
        y += maxOf(lot.map((q) => q.lines.length)) * gap + s * 0.25;
        return top;
      });
      return y + T * 0.75 > high ? null : { h: y + T * 0.75, put: (y0) => lots.forEach((lot, r) => lot.forEach(({ i, lines }) => lines.forEach((t, j) => put(i, y0 + at[r] + j * gap, t, s)))) };
    };
    for (const s of [T, T * 0.9, T * 0.8]) {
      const lot = list.map((t, i) => ({ i, lines: folded(t, room(i, step - s * 0.4), s, 3) }));
      const got = lot.every((q) => q.lines) && rows([lot], s);
      if (got) return got;
    }
    if (list.length > 3) for (const s of [T, T * 0.9, T * 0.8]) {
      const lot = list.map((t, i) => ({ i, lines: folded(t, room(i, step * 2 - s * 0.7), s, 3) }));
      const got = lot.every((q) => q.lines) && rows([lot.filter((q) => q.i % 2 === 0), lot.filter((q) => q.i % 2)], s);
      if (got) return got;
    }
    for (const [turn, need] of [[Math.PI / 4, 1.4], [Math.PI / 2, 1.02]]) {
      const [c, d] = [Math.cos(turn), Math.sin(turn)];
      // em pé, a letra ainda encolhe um pouco antes de cortar o nome
      const s = c > 0.01 ? Math.min(T, step / need) : Math.min(T, step / need, Math.max(T * 0.68, (T * (high - T * 1.2)) / maxOf(list.map((t) => wide(t, T)))));
      if (s < T * 0.6) continue;
      const long = list.map((t) => wide(t, s));
      if (c > 0.01 && long.some((w, i) => w * c > x(i) - L0)) continue;
      const most = (high - T * 1.2) / d;
      if (c > 0.01 && maxOf(long) > most) continue;
      return { h: Math.min(maxOf(long), most) * d + T * 1.2, put: (y0) => list.forEach((t, i) => text(x(i) + (c > 0.01 ? s * 0.25 : 0), y0 + s * 0.2, fit(t, most, s), { s, al: 'r', b: 'm', rot: -turn })) };
    }
    if (n > 1) L.skipped.names = true;
    return old;
  };
  return { T, u, P, text, wide, fit, block, small, every, line, vScale, axisRoom, names, plan };
}

/** A cor de cada barra quando só há uma série. */
function tint(L, f) {
  const by = L.o.colorBy;
  const one = f.series.length === 1;
  const vals = f.series[0].vals;
  // meses não são categorias: na tabela da pessoa, uma cor só
  const kind = by !== 'auto' ? by : one && f.inTime ? 'one' : !one ? 'series' : f.groups && f.groupNames.length > 1 ? 'group' : f.names.length <= 9 ? 'item' : 'value';
  if (kind === 'group' && f.groups) {
    L.legend = f.groupNames.map((n, i) => ({ name: n, c: i }));
    return (i) => f.groupNames.indexOf(f.groups[i]);
  }
  if (!one) L.legend = f.series.map((s) => ({ name: s.name, c: s.ci }));
  if (kind === 'item') return (i) => (f.home ? f.home[i] : i) % L.n;
  if (kind === 'value') {
    const [lo, hi] = [minOf(vals), maxOf(vals)];
    return (i) => step(L, vals[i], lo, hi);
  }
  return (i, s = 0) => s;
}
// valor → uma das cores, da que menos aparece pra que mais aparece no fundo
export const step = (L, v, lo, hi) => shade(L, (v - lo) / (hi - lo || 1));
/** Posição de 0 a 1 vira cor: em degraus do tema ou num degradê entre eles. */
export const shade = (L, q) => hueAt(L, bent(L, q));
/** Recorta e curva o valor antes da cor: de onde até onde, e onde ela muda mais rápido. */
export function bent(L, q) {
  const [a, b] = [L.o.from ?? 0, L.o.to ?? 1];
  q = clamp((q - a) / (b - a || 1e-6), 0, 1) ** (L.o.colorCurve || 1);
  q = clamp(0.5 + (q - 0.5) * (L.o.contrast ?? 1), 0, 1);
  return L.o.flip ? 1 - q : q;
}
export function hueAt(L, q) {
  q = clamp(q, 0, 1);
  const n = L.ramp.length;
  if (L.o.tones === 'steps' || !L.colors || n < 2) return L.ramp[Math.min(n - 1, Math.floor(q * n))];
  const z = Math.round(q * 47) / 47;
  L.mixes ||= new Map();
  if (!L.mixes.has(z)) {
    const p = z * (n - 1);
    const i = Math.min(n - 2, Math.floor(p));
    L.mixes.set(z, blend(L.colors[L.ramp[i]], L.colors[L.ramp[i + 1]], p - i, L.o.tones === 'wash'));
  }
  return L.mixes.get(z);
}
export const wait = (i, n) => (n > 1 ? i / (n - 1) : 0);

// ---- comparar ---------------------------------------------------------------
/** Uma linha na meta que a pessoa escreveu, com o número do lado. */
const goalOn = (L, off) => !off && L.o.goal > 0;
function goalLine(L, k, [x0, y0, x1, y1]) {
  const { T, u } = k;
  const tall = x0 === x1;
  L.push({ k: 'line', p: [[x0, y0], [x1, y1]], w: 3 * u, c: 'fg', o: 0.6, from: tall ? 't' : 'l' });
  const t = `${L.lang === 'pt' ? 'Meta' : L.ja ? '目標' : 'Goal'} ${L.fmt(L.o.goal)}`;
  k.text(tall ? x0 + T * 0.4 : x1, tall ? y0 : y0 - T * 0.35, t, { al: tall ? 'l' : 'r', b: tall ? 't' : 'b', w: 700, c: 'fg', plate: true });
}
function bars(L, { stack = false, full = false, stick = false, drop = false, flat = false } = {}) {
  const across = flat;
  const f = L.frame({ wide: stack || full ? 12 : drop ? 1 : 8, pivot: stack || full, others: true, rest: stack || full });
  f.names = f.names.map((n) => L.day(n)); // "1 dez", e não "2026-12-01"
  const color = tint(L, f);
  const k = kit(L);
  const { T, u, P } = k;
  const n = f.names.length;
  const m = stack || full ? 1 : f.series.length;
  const race = L.race(f, across && !stack && !full && !drop);
  const S = race ? [{ name: race.name, ci: 0, vals: race.vals }] : f.series;
  const M = race ? 1 : m;
  const rank = race ? race.rank : (i) => i;
  let run = 0;
  const falls = drop ? f.series[0].vals.map((v) => [run, (run += v || 0)]) : null;
  const totals = f.names.map((_, i) => sum(S.map((s) => Math.abs(s.vals[i] || 0))));
  let [lo, hi] = full ? [0, 1] : drop ? span(falls.flat()) : stack ? [Math.min(0, minOf(f.names.map((_, i) => sum(S.map((s) => Math.min(0, s.vals[i] || 0)))))), Math.max(0, maxOf(f.names.map((_, i) => sum(S.map((s) => Math.max(0, s.vals[i] || 0))))))] : race ? span(f.series.flatMap((s) => s.vals)) : span(S.flatMap((s) => s.vals));
  if (goalOn(L, full || drop)) [lo, hi] = [Math.min(lo, L.o.goal), Math.max(hi, L.o.goal)];
  if (lo === hi) hi = lo + 1;
  const say = (v) => (full ? L.pct(v) : L.fmt(v));
  const colorAt = (i, s) => (drop ? (f.series[0].vals[i] < 0 ? 1 : 0) : race || S.length === 1 ? color(i, 0) : S[s].ci);
  if (across) {
    // deitadas: os nomes ganham a coluna da esquerda
    const row = P.h / n;
    const show = k.every(f.names, row, false);
    let z = k.small(row);
    const zv = Math.min(z, k.small(row / M));
    // a letra que a pessoa aumentou ganha mais da largura
    const grown = f.names.some((t) => (L.grow?.(t) || 1) > 1);
    const most = P.w * (grown ? 0.62 : 0.36);
    const longest = () => maxOf(f.names.map((t) => k.wide(t, z, 600))) + T * 0.9;
    let split = null; // nome comprido da tabela da pessoa: duas linhas, ou letra um pouco menor
    if (L.own && !grown && longest() > most) {
      if (row > z * 2.5) split = f.names.map((t) => (k.wide(t, z, 600) + T * 0.9 > most ? foldOf(L, t, halves(t)) : [t]));
      const need = split ? maxOf(split.flat().map((t) => k.wide(t, z, 600))) + T * 0.9 : longest();
      if (need > most) z *= Math.max(0.72, most / need);
    }
    const left = Math.min(most, split ? maxOf(split.flat().map((t) => k.wide(t, z, 600))) + T * 0.9 : longest());
    const valued = L.o.values && row / M > T * (L.own ? 0.5 : 0.6);
    if (show > 1) L.skipped.names = true;
    if (L.o.values && !valued) L.skipped.values = true;
    const room = valued && !full ? maxOf([lo, hi, ...S.flatMap((s) => s.vals)].map((v) => k.wide(say(v || 0), T, 700))) + T * 0.9 : T * 0.4;
    const base = L.o.axis && !valued ? T * 1.8 : 0;
    const [x0, x1, y1] = [P.x + left + (lo < 0 && valued ? room : 0), P.x + P.w - room, P.y + P.h - base];
    const X = (v) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0);
    if (base) for (const t of ticks(lo, hi, 4)) (k.line(X(t), P.y, X(t), y1), k.text(X(t), y1 + T * 0.5, full ? say(t) : L.tick(t), { al: 'c', b: 't' }));
    const h = (P.h - base) / n;
    const thick = (h * (1 - L.o.gap)) / M;
    for (let i = 0; i < n; i++) {
      const y = P.y + rank(i) * h + (h * L.o.gap) / 2;
      if (i % show === 0) (split?.[i] || [f.names[i]]).forEach((t, j, all) => k.text(P.x + left - T * 0.7, y + (thick * M) / 2 + (j - (all.length - 1) / 2) * z * 1.1, k.fit(t, left - T * 0.8, z, 600), { s: z, al: 'r', b: 'm', c: 'fg', w: 600 }));
      let [neg, pos] = [0, 0];
      S.forEach((s, j) => {
        let v = s.vals[i];
        if (v == null) return;
        if (full) v = Math.abs(v) / (totals[i] || 1);
        const from = drop ? falls[i][0] : stack || full ? (v < 0 ? neg : pos) : 0;
        const to = drop ? falls[i][1] : from + v;
        v < 0 ? (neg = to) : (pos = to);
        const [a, b] = [X(Math.min(from, to)), X(Math.max(from, to))];
        const yy = stack || full ? y : y + j * thick;
        const tip = [f.names[i], S.length > 1 || race ? s.name : f.groups?.[i] || '', full ? `${L.pct(v)} (${L.fmt(s.vals[i])})` : L.fmt(s.vals[i])];
        const c = colorAt(i, j);
        if (stick) {
          const r = Math.min(thick * 0.5, h * 0.42, 34 * u);
          L.push({ k: 'rect', x: a, y: yy + thick / 2 - r * 0.16, w: Math.max(0, b - a - r), h: r * 0.32, c, from: v < 0 ? 'r' : 'l', o: wait(i, n), solid: true });
          L.push({ k: 'dot', x: v < 0 ? a + r : b - r, y: yy + thick / 2, r, c, o: wait(i, n), tip });
        } else L.push({ k: 'rect', x: a, y: yy, w: Math.max(b - a, 1.5 * u), h: thick - (M > 1 ? Math.min(2 * u, thick * 0.35) : 0), c, from: v < 0 ? 'r' : 'l', cap: v < 0 ? 'l' : 'r', stack: stack || full, o: wait(i, n), tip });
        if (valued && !stack && !full) k.text(v < 0 ? a - T * 0.4 : b + T * 0.4, yy + thick / 2, say(drop ? f.series[0].vals[i] : v), { s: zv, al: v < 0 ? 'r' : 'l', b: 'm', w: 700, c: 'fg', o: wait(i, n) });
      });
      if (valued && stack) k.text(X(pos) + T * 0.4, y + thick / 2, say(sum(S.map((s) => s.vals[i]))), { b: 'm', w: 700, c: 'fg', o: wait(i, n) });
    }
    if (goalOn(L, full || drop)) goalLine(L, k, [X(L.o.goal), P.y, X(L.o.goal), y1]);
    if (race) k.text(P.x + P.w, P.y + P.h, race.name, { s: Math.min(P.h * 0.26, 150 * u), al: 'r', b: 'b', w: 700, c: 'fg', big: true });
    return;
  }
  const left = k.axisRoom(lo, hi);
  const w = (P.w - left) / n;
  const under = k.plan(f.names, (i) => P.x + left + (i + 0.5) * w, w);
  const low = under.h;
  // o número que não cabe na largura da coluna encolhe; se ainda não der, fica em pé
  const vw = L.o.values ? maxOf(S.flatMap((s) => (stack ? [] : s.vals)).concat(stack ? f.names.map((_, i) => sum(S.map((s) => s.vals[i]))) : []).map((v) => k.wide(say(v || 0), T, 700))) : 0;
  let zv = T;
  let stand = false;
  if (L.own && L.o.values && vw > w / M) {
    zv = (T * w * 0.97) / M / vw;
    if (zv < T * 0.62) (stand = true), (zv = Math.min(T, (w / M) * 0.95));
    if (zv < T * 0.55 || (stand && (vw * zv) / T > P.h * 0.3)) (zv = 0), (stand = false);
  }
  const top = !L.o.values ? 0 : stand ? (vw * zv) / T + T * 0.7 : T * 1.5;
  const box = { x0: P.x + left, x1: P.x + P.w, y0: P.y + top, y1: P.y + P.h - low - (stand && lo < 0 ? (vw * zv) / T : 0) };
  if (full && L.o.axis) for (const t of [0, 0.5, 1]) (k.line(box.x0, box.y1 - t * (box.y1 - box.y0), box.x1, box.y1 - t * (box.y1 - box.y0)), k.text(box.x0 - T * 0.5, box.y1 - t * (box.y1 - box.y0), L.pct(t), { al: 'r', b: 'm' }));
  const Y = full ? (v) => box.y1 - v * (box.y1 - box.y0) : k.vScale(lo, hi, box);
  const thick = (w * (1 - L.o.gap)) / M;
  const valued = L.o.values && (L.own ? zv > 0 : maxOf(S.flatMap((s) => s.vals).map((v) => k.wide(say(v || 0), T, 700))) < w / M + T * 0.2);
  if (L.o.values && !valued) L.skipped.values = true;
  const num = (x, y, t, down, o) => k.text(x, y, t, { ...(L.own ? { s: zv } : {}), ...(stand ? { al: down ? 'r' : 'l', b: 'm', rot: -Math.PI / 2 } : { al: 'c', b: down ? 't' : 'b' }), w: 700, c: 'fg', o });
  for (let i = 0; i < n; i++) {
    const x = box.x0 + i * w + (w * L.o.gap) / 2;
    let [neg, pos] = [0, 0];
    S.forEach((s, j) => {
      let v = s.vals[i];
      if (v == null) return;
      if (full) v = Math.abs(v) / (totals[i] || 1);
      const from = drop ? falls[i][0] : stack || full ? (v < 0 ? neg : pos) : 0;
      const to = drop ? falls[i][1] : from + v;
      v < 0 ? (neg = to) : (pos = to);
      const [a, b] = [Y(Math.max(from, to)), Y(Math.min(from, to))];
      const xx = stack || full ? x : x + j * thick;
      const tip = [f.names[i], S.length > 1 ? s.name : f.groups?.[i] || '', full ? `${L.pct(v)} (${L.fmt(s.vals[i])})` : L.fmt(s.vals[i])];
      const c = colorAt(i, j);
      if (stick) {
        const r = Math.min(thick * 0.5, 34 * u);
        L.push({ k: 'rect', x: xx + thick / 2 - r * 0.16, y: a + r, w: r * 0.32, h: Math.max(0, b - a - r), c, from: 'b', o: wait(i, n), solid: true });
        L.push({ k: 'dot', x: xx + thick / 2, y: a + r, r, c, o: wait(i, n), tip });
      } else L.push({ k: 'rect', x: xx, y: a, w: thick - (M > 1 ? Math.min(2 * u, thick * 0.35) : 0), h: Math.max(b - a, 1.5 * u), c, from: v < 0 ? 't' : 'b', cap: v < 0 ? 'b' : 't', stack: stack || full, o: wait(i, n), tip });
      if (valued && !stack && !full) num(xx + thick / 2, v < 0 ? b + T * 0.3 : a - T * 0.3, say(drop ? f.series[0].vals[i] : v), v < 0, wait(i, n));
    });
    if (valued && stack) num(x + thick / 2, Y(pos) - T * 0.3, say(sum(S.map((s) => s.vals[i]))), false, wait(i, n));
  }
  if (goalOn(L, full || drop)) goalLine(L, k, [box.x0, Y(L.o.goal), box.x1, Y(L.o.goal)]);
  if (under.put) under.put(P.y + P.h - low + T * 0.6);
  else k.names(f.names, (i) => box.x0 + (i + 0.5) * w, box.y1 + T * 0.6, w);
}

function radar(L) {
  const f = L.frame({ wide: 6 });
  const k = kit(L);
  const { T, u, P } = k;
  // poucas linhas e muitas colunas: as colunas viram os eixos
  let [axes, shapes] = [f.names, f.series.map((s) => ({ name: s.name, vals: s.vals }))];
  if (axes.length < 3) {
    const g = L.frame({ wide: 12 });
    [axes, shapes] = [g.series.map((s) => s.name), g.names.map((n, i) => ({ name: n, vals: g.series.map((s) => s.vals[i]) }))];
  }
  axes = axes.slice(0, 40);
  if (axes.length < 3) return L.no('three');
  const own = L.o.scale === 'each';
  const top = maxOf(shapes.flatMap((s) => s.vals.slice(0, 40)));
  const tops = axes.map((_, i) => (own ? maxOf(shapes.map((s) => s.vals[i])) : top) || 1);
  const n = axes.length;
  const R = Math.min(P.w / 2 - T * 4, P.h / 2 - T * 1.8);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const A = (i) => (i / n) * TAU + ((L.o.spin || 0) / 360) * TAU;
  const at = (i, r) => [cx + Math.sin(A(i)) * r, cy - Math.cos(A(i)) * r];
  const rung = Math.round(L.o.levels ?? 4);
  for (let q = 1; q <= rung; q++) ((q) => L.push({ k: 'line', p: [...axes.map((_, i) => at(i, R * q)), at(0, R * q)], w: 1.5 * u, c: 'grid' }))(q / rung);
  const skip = Math.max(1, Math.ceil(n / Math.max(6, Math.floor((TAU * R) / (T * 2.6)))));
  axes.forEach((a, i) => {
    k.line(cx, cy, ...at(i, R));
    if (i % skip) return;
    const s = Math.sin(A(i));
    const [x, y] = at(i, R + T * 0.6);
    k.text(x, y, k.fit(a, Math.abs(s) < 0.3 ? P.w * 0.4 : Math.max(T * 3, P.w / 2 - R * Math.abs(s) - T * 0.7)), { al: Math.abs(s) < 0.3 ? 'c' : s > 0 ? 'l' : 'r', b: Math.abs(s) < 0.3 ? (Math.cos(A(i)) > 0 ? 'b' : 't') : 'm', c: 'fg', w: 600 });
  });
  const order = shapes.map((s, i) => ({ s, i, a: sum(s.vals.map((v, j) => (v || 0) / tops[j])) })).sort((a, b) => b.a - a.a);
  order.forEach(({ s, i }, z) => {
    const p = axes.map((_, j) => at(j, (R * Math.max(0, s.vals[j] || 0)) / tops[j]));
    L.push({ k: 'poly', p, c: i, o: wait(z, order.length), from: 'c', cx, cy, see: clamp((shapes.length > 1 ? 0.45 : 1) * (L.o.sheer ?? 1), 0, 1), edge: true });
    p.forEach(([x, y], j) => L.push({ k: 'dot', x, y, r: Math.max(0.01, 7 * u * (L.o.weight ?? 1)), c: i, o: 1, solid: true, tip: [axes[j], s.name, L.fmt(s.vals[j])] }));
  });
  if (shapes.length > 1) L.legend = shapes.map((s, i) => ({ name: s.name, c: i }));
}

function radial(L) {
  // barras em anéis: a maior dá quase a volta inteira
  const f = L.frame({ wide: 1, others: true, sort: 'down' });
  const color = tint(L, f);
  const k = kit(L);
  const { T, u, P } = k;
  const n = f.names.length;
  const vals = f.series[0].vals;
  const top = Math.max(maxOf(vals), 0) || 1;
  const R = Math.min(P.w, P.h) / 2;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const r0 = R * clamp(L.o.hole, 0.1, 0.8);
  const w = (R - r0) / n;
  const sweep = TAU * 0.75;
  const named = w > T * 0.75;
  vals.forEach((v, i) => {
    const r1 = R - i * w;
    L.push({ k: 'arc', x: cx, y: cy, r0: r1 - w * (1 - L.o.gap), r1, a0: 0, a1: sweep, c: 'grid', solid: true });
    L.push({ k: 'arc', x: cx, y: cy, r0: r1 - w * (1 - L.o.gap), r1, a0: 0, a1: (sweep * Math.max(0, v || 0)) / top, c: color(i, 0), o: wait(i, n), tip: [f.names[i], f.groups?.[i] || '', L.fmt(v)] });
    if (named) k.text(cx - T * 0.5, cy - r1 + (w * (1 - L.o.gap)) / 2, `${k.fit(f.names[i], R - T * 6, T, 600)}${L.o.values ? '  ' + L.fmt(v) : ''}`, { al: 'r', b: 'm', c: 'fg', w: 600 });
  });
}

function bubbles(L) {
  const f = L.frame({ wide: 1, most: 400 });
  const color = tint(L, f);
  const k = kit(L);
  const { T, u, P } = k;
  const list = f.names.map((name, i) => ({ i, name, v: Math.max(0, f.series[0].vals[i] || 0) })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
  if (!list.length) return L.no('positive');
  const raw = packed(list.map((d) => Math.sqrt(d.v)), P.w / P.h);
  const b = raw.reduce((a, c) => [Math.min(a[0], c.x - c.r), Math.min(a[1], c.y - c.r), Math.max(a[2], c.x + c.r), Math.max(a[3], c.y + c.r)], [1e9, 1e9, -1e9, -1e9]);
  const q = Math.min(P.w / (b[2] - b[0]), P.h / (b[3] - b[1]));
  list.forEach((d, j) => {
    const r = raw[j].r * q;
    const x = P.x + P.w / 2 + (raw[j].x - (b[0] + b[2]) / 2) * q;
    const y = P.y + P.h / 2 + (raw[j].y - (b[1] + b[3]) / 2) * q;
    const c = color(d.i, 0);
    L.push({ k: 'dot', x, y, r: r * (1 - L.o.gap * 0.3), c, o: wait(j, list.length), tip: [d.name, f.groups?.[d.i] || '', L.fmt(d.v)] });
    const q2 = r > T * 0.9 && k.block(d.name, r * 1.5, r * 0.95, clamp(r * 0.36, T * 0.62, T * 2.6));
    if (q2) {
      const { s, lines } = q2;
      const v2 = L.o.values && r > T * 1.7 ? Math.max(T * 0.62, s * 0.78) : 0;
      const all = [...lines.map((t) => [t, s, 700]), ...(v2 ? [[L.fmt(d.v), v2, 500]] : [])];
      let yy = y - sum(all.map((l) => l[1] * 1.08)) / 2;
      for (const [t, z, w] of all) (k.text(x, yy + z * 0.54, t, { s: z, al: 'c', b: 'm', w, on: c, o: wait(j, list.length) }), (yy += z * 1.08));
    }
  });
}
/** Encosta círculos em volta do centro, do maior pro menor. */
// a mesma conta volta várias vezes a cada clique (o painel testa cada ajuste): guarda as últimas
const packs = new Map();
export function packed(rs, ratio = 1) {
  const key = `${ratio}|${rs.join()}`;
  let got = packs.get(key);
  if (!got) {
    if (packs.size > 24) packs.delete(packs.keys().next().value);
    packs.set(key, (got = pack(rs, ratio)));
  }
  return got.map((c) => ({ ...c }));
}
function pack(rs, ratio) {
  const slim = Math.max(1, 1 / ratio);
  const gap = 1.02;
  const out = [];
  const over = (c, x, y, r) => (c.x - x) ** 2 + (c.y - y) ** 2 < ((c.r + r) * gap) ** 2 * 0.999;
  let last = 0; // quem barrou o ponto anterior costuma barrar o seguinte
  const hit = (x, y, r) => {
    if (over(out[last], x, y, r)) return true;
    for (let i = 0; i < out.length; i++) if (over(out[i], x, y, r)) return (last = i), true;
    return false;
  };
  for (const r of rs) {
    if (!out.length) {
      out.push({ x: 0, y: 0, r });
      continue;
    }
    let best = null;
    const near = out.length > 90 ? out.slice(-90) : out;
    const place = (x, y) => {
      const d = (x / ratio) ** 2 + y ** 2;
      if ((!best || d < best.d) && !hit(x, y, r)) best = { x, y, d };
    };
    for (const a of near) {
      const ra = (a.r + r) * gap;
      // nem o ponto mais perto do centro que encosta neste ganha do melhor até aqui
      const least = Math.sqrt((a.x / ratio) ** 2 + a.y ** 2) - ra * slim;
      if (best && least > 0 && least * least > best.d * 1.0001) continue;
      for (const b of near) {
        if (a === b) continue;
        const rb = (b.r + r) * gap;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        if (dx * dx + dy * dy > (ra + rb) ** 2 * 1.0001) continue;
        const d = Math.hypot(dx, dy);
        if (d > ra + rb || d < 1e-6) continue;
        const t = (ra * ra - rb * rb + d * d) / (2 * d);
        const h = Math.sqrt(Math.max(0, ra * ra - t * t));
        place(a.x + ((b.x - a.x) * t - (b.y - a.y) * h) / d, a.y + ((b.y - a.y) * t + (b.x - a.x) * h) / d);
      }
    }
    if (!best) for (const a of near) for (let i = 0; i < 16; i++) place(a.x + Math.cos((i / 16) * TAU) * (a.r + r) * gap, a.y + Math.sin((i / 16) * TAU) * (a.r + r) * gap);
    if (!best) {
      const far = maxOf(out.map((c) => Math.hypot(c.x, c.y) + c.r));
      best = { x: far + r, y: 0 };
    }
    out.push({ x: best.x, y: best.y, r });
  }
  return out;
}

function picto(L) {
  // cada peça vale uma quantia; a última aparece cortada
  const most = L.o.top || Math.max(4, Math.floor(L.P.h / (9 * L.u)));
  const f = L.frame({ wide: 1, others: true, top: most });
  const color = tint(L, f);
  const k = kit(L);
  const { T, u, P } = k;
  const n = f.names.length;
  const vals = f.series[0].vals.map((v) => Math.max(0, v || 0));
  if (!vals.some(Boolean)) return L.no('positive');
  const top = maxOf(vals) || 1;
  const left = Math.min(P.w * 0.34, maxOf(f.names.map((t) => k.wide(t, T, 600))) + T * 0.9);
  const row = P.h / n;
  const tallest = Math.max(4 * u, row * (1 - L.o.gap));
  const room = P.w - left - (L.o.values ? maxOf(vals.map((v) => k.wide(L.fmt(v), T, 700))) + T : 0);
  // na tabela da pessoa a maior linha tem 8 peças ou mais: com menos, meses diferentes ficavam iguais
  const fine = L.own && !L.o.perRow ? [10, 5, 2.5, 2, 1].flatMap((m) => [m, m / 10]).map((m) => m * 10 ** Math.floor(Math.log10(top / 8))).filter((v) => v <= (top / 8) * 1.001 && (v >= 1 || top < 8 || !vals.every(Number.isInteger))).sort((a, b) => b - a)[0] : 0;
  const least = L.o.perRow || (fine ? Math.ceil(top / fine - 1e-9) : 0);
  const s = least && (L.o.perRow || Math.floor(room / tallest) < least) ? Math.min(tallest, room / least) : tallest;
  const many = L.o.perRow || clamp(Math.floor(room / s + 1e-9), 1, 200);
  const unit = ticks(0, top / many, 1).at(-1) || top / many;
  // quantos cabem na maior linha é escolha da pessoa; sem escolha, um número redondo
  const each = L.o.perRow ? Number((top / many).toPrecision(3)) : fine ? fine : [1, 2, 2.5, 5, 10].map((m) => m * 10 ** Math.floor(Math.log10(top / many))).find((v) => v >= (top / many) * 0.999) || unit;
  vals.forEach((v, i) => {
    const y = P.y + i * row + (row - s) / 2;
    if (row > T * 0.9 || i % k.every(f.names, row, false) === 0) k.text(P.x + left - T * 0.7, y + s / 2, k.fit(f.names[i], left - T * 0.8, T, 600), { al: 'r', b: 'm', c: 'fg', w: 600 });
    const q = v / each;
    for (let j = 0; j < Math.ceil(q - 1e-9); j++) L.push({ k: 'tile', x: P.x + left + j * s, y, s, c: color(i, 0), shape: i, part: Math.min(1, q - j), o: clamp(wait(i, n) * 0.5 + (j / many) * 0.5, 0, 1), tip: [f.names[i], '', L.fmt(v)] });
    if (L.o.values && row > T * 0.9) k.text(P.x + left + Math.ceil(q) * s + T * 0.5, y + s / 2, L.fmt(v), { b: 'm', c: 'fg', w: 700, o: wait(i, n) });
  });
  L.note = `${L.lang === 'pt' ? 'Cada peça vale' : 'Each piece is'} ${(L.own ? L.tick : L.fmt)(each)}`;
}

function gap(L) {
  // antes e depois: dois pontos ligados por linha
  const f = L.frame({ wide: 60 });
  if (f.series.length < 2) return L.no('two');
  const k = kit(L);
  const { T, u, P } = k;
  // até quatro grupos, todos aparecem; muitas colunas (meses) ficam no começo e no fim
  const S = f.series.length > 4 ? [f.series[0], f.series.at(-1)] : f.series;
  const n = f.names.length;
  const [lo, hi] = span(S.flatMap((s) => s.vals), false);
  const pad = (hi - lo) * 0.06;
  const z = k.small(P.h / n);
  const left = Math.min(P.w * 0.36, maxOf(f.names.map((t) => k.wide(t, z, 600))) + T);
  const vw = L.o.values ? maxOf([lo, hi].map((v) => k.wide(L.fmt(v), T, 700))) + T * 1.6 : T;
  const X = (v) => P.x + left + vw + ((v - lo + pad) / (hi - lo + pad * 2)) * (P.w - left - vw * 2);
  const h = P.h / n;
  const r = Math.min(h * 0.5 * (1 - L.o.gap * 0.6), 24 * u);
  f.names.forEach((name, i) => {
    const y = P.y + (i + 0.5) * h;
    const got = S.map((s, c) => ({ s, c, v: s.vals[i] })).filter((q) => q.v != null);
    if (i % k.every(f.names, h, false) === 0) k.text(P.x + left - T * 0.6, y, k.fit(name, left - T * 0.7, z, 600), { s: z, al: 'r', b: 'm', c: 'fg', w: 600 });
    if (got.length < 2) return;
    const line = [...got].sort((a, b) => a.v - b.v);
    const [p, q] = [line[0].v, line.at(-1).v];
    L.push({ k: 'rect', x: X(p), y: y - r * 0.22, w: X(q) - X(p), h: r * 0.44, c: 'grid', from: got.at(-1).v > got[0].v ? 'l' : 'r', o: wait(i, n), solid: true });
    for (const { s, c, v } of got) L.push({ k: 'dot', x: X(v), y, r, c, o: wait(i, n), tip: [name, s.name, L.fmt(v)] });
    if (L.o.values && h > T * 0.7) {
      k.text(X(p) - r - T * 0.4, y, L.fmt(p), { s: z, al: 'r', b: 'm' });
      k.text(X(q) + r + T * 0.4, y, L.fmt(q), { s: z, b: 'm' });
      // os do meio levam o número em cima, quando cabe
      let end = -Infinity;
      if (h > r * 2 + z * 2.4) for (const m of line.slice(1, -1)) {
        const w = k.wide(L.fmt(m.v), z, 500);
        if (X(m.v) - w / 2 < end) continue;
        end = X(m.v) + w / 2 + z * 0.4;
        k.text(X(m.v), y - r - z * 0.25, L.fmt(m.v), { s: z, al: 'c', b: 'b' });
      }
    }
  });
  L.legend = S.map((s, c) => ({ name: s.name, c }));
}

// ---- tempo ------------------------------------------------------------------
/** Nome repartido em duas linhas parecidas; palavra única fica como está. */
/** Guarda de que nome veio cada linha: o que a pessoa muda no nome vale pra ele inteiro. */
function foldOf(L, name, lines) {
  if (lines.length > 1) lines.forEach((t, j) => L.folds?.set(t, [String(name), j]));
  return lines;
}
function halves(name) {
  const w = String(name).split(/\s+/);
  if (w.length < 2) return [String(name)];
  const cuts = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]);
  return cuts.reduce((a, b) => (Math.max(...b.map((t) => t.length)) < Math.max(...a.map((t) => t.length)) ? b : a));
}
function lines(L, { area = false, stack = false, river = false } = {}) {
  const f = L.frame({ wide: 12, sort: 'none', time: true, rest: stack || river });
  const k = kit(L);
  const { T, u, P } = k;
  const n = f.names.length;
  if (n < 2) return L.no('points');
  const S = f.series;
  const tot = f.names.map((_, i) => sum(S.map((s) => Math.max(0, s.vals[i] || 0))));
  let [lo, hi] = river ? [-maxOf(tot) / 2, maxOf(tot) / 2] : stack ? [0, maxOf(tot) || 1] : span(S.flatMap((s) => s.vals), area || L.o.zero);
  if (goalOn(L, river)) [lo, hi] = [Math.min(lo, L.o.goal), Math.max(hi, L.o.goal * 1.04)];
  const left = river ? 0 : k.axisRoom(lo, hi);
  const ends = S.length > 1 && S.length <= 6 && !stack && !river && P.w > 500 * u;
  // nome comprido ou aumentado: quebra em duas linhas e, se ainda não couber, encolhe; nunca corta
  const endRoom = P.w * 0.38 - T * 1.7;
  const tags = ends ? S.map((s) => (k.wide(s.name, T, 700) > endRoom ? halves(s.name) : [s.name])) : [];
  const endWide = maxOf(tags.flat().map((t) => k.wide(t, T, 700)));
  const endT = ends ? T * clamp(endRoom / Math.max(1, endWide), 0.45, 1) : T;
  const endH = endT * 1.12 * (ends ? maxOf(S.map((s) => L.grow?.(s.name) || 1)) : 1);
  const right = ends ? Math.min(endWide, endRoom) + T * 1.7 : T * 0.5;
  const names = f.dated ? f.names.map((t) => L.day(t)) : f.names;
  const pace = (P.w - right - left) / (n - 1);
  const under = k.plan(names, (i) => P.x + left + i * pace, pace);
  const box = { x0: P.x + left, x1: P.x + P.w - right, y0: P.y + T * 0.4, y1: P.y + P.h - under.h };
  const Y = river ? (v) => box.y1 - ((v - lo) / (hi - lo)) * (box.y1 - box.y0) : k.vScale(lo, hi, box);
  const X = (i) => box.x0 + (i / (n - 1)) * (box.x1 - box.x0);
  const curve = (p) => (L.o.curve ? smooth(p, n > 400 ? 1 : 8) : p);
  if (stack || river) {
    const base = tot.map((t) => (river ? -t / 2 : 0));
    S.forEach((s, j) => {
      const low = base.map((b, i) => [X(i), Y(b)]);
      s.vals.forEach((v, i) => (base[i] += Math.max(0, v || 0)));
      const up = base.map((b, i) => [X(i), Y(b)]);
      // espaço entre as camadas: cada uma encolhe em volta do próprio meio
      const g = 1 - (L.o.gap ?? 0);
      const slim = (l) => (g === 1 ? l : l.map((p, i) => ((m) => [p[0], m + (p[1] - m) * g])((up[i][1] + low[i][1]) / 2)));
      L.push({ k: 'poly', p: [...curve(slim(up)), ...curve(slim(low)).reverse()], see: L.o.sheer ?? 1, c: j, o: wait(j, S.length), from: 'l', tips: f.names.map((name, i) => [X(i), (up[i][1] + low[i][1]) / 2, name, s.name, L.fmt(s.vals[i])]) });
    });
    L.legend = S.map((s, i) => ({ name: s.name, c: i }));
  } else {
    const order = area ? [...S].sort((a, b) => maxOf(b.vals) - maxOf(a.vals)) : S;
    order.forEach((s, z) => {
      // buraco nos dados corta a linha
      let part = [];
      const runs = [];
      s.vals.forEach((v, i) => (v == null ? part.length && (runs.push(part), (part = [])) : part.push([X(i), Y(v), i])));
      if (part.length) runs.push(part);
      for (const r of runs) {
        const p = curve(r.map(([x, y]) => [x, y]));
        if (area) L.push({ k: 'poly', p: [...p, [p.at(-1)[0], Y(Math.max(lo, 0))], [p[0][0], Y(Math.max(lo, 0))]], c: s.ci, o: wait(z, S.length) * 0.4, from: 'l', see: S.length > 1 ? 0.5 : 1 });
        L.push({ k: 'line', p, w: (area ? 5 : 9) * u * L.o.weight, c: s.ci, o: wait(z, S.length) * 0.4, from: 'l', dash: true });
      }
      const dots = n <= 40;
      s.vals.forEach((v, i) => v != null && L.push({ k: 'dot', x: X(i), y: Y(v), r: dots ? 11 * u * L.o.weight : 0, hit: 16 * u, c: s.ci, o: i / n, solid: true, tip: [f.names[i], S.length > 1 ? s.name : '', L.fmt(v)] }));
    });
    if (L.o.values && n * S.length <= 60) {
      // o número foge do ponto e do número da outra linha: em cima, senão embaixo
      const gapY = 11 * u * L.o.weight + T * 0.35;
      const high = T * 1.05 * (L.grow?.('1') || 1);
      // número comprido na tabela da pessoa: encolhe, e o que ainda cairia em cima de outro fica de fora
      const vw = maxOf(S.flatMap((s) => s.vals).map((v) => (v == null ? 0 : k.wide(L.fmt(v), T, 700))));
      const zv = vw > pace - T * 0.3 ? T * clamp((pace - T * 0.3) / vw, 0.68, 1) : T;
      const laid = [];
      const all = S.flatMap((s) => s.vals).filter((v) => v != null);
      const top = (i) => (S.some((s) => s.vals[i] === maxOf(all)) ? 0 : S.some((s) => s.vals[i] === minOf(all)) ? 1 : i === n - 1 ? 2 : i === 0 ? 3 : 4 + i);
      for (const i of Array.from({ length: n }, (_, i) => i).sort((a, b) => top(a) - top(b))) {
        const taken = [];
        const dots = S.map((s) => s.vals[i]).filter((v) => v != null).map(Y);
        const free = (a, b, own) => !taken.some(([c, d]) => a < d && b > c) && !dots.some((y) => y !== own && y > a - gapY * 0.6 && y < b + gapY * 0.6);
        [...S].sort((a, b) => (b.vals[i] ?? 0) - (a.vals[i] ?? 0)).forEach((s) => {
          const v = s.vals[i];
          if (v == null) return;
          const y = Y(v);
          const spots = [[y - gapY - high, y - gapY, 'b', y - gapY], [y + gapY, y + gapY + high, 't', y + gapY]].filter((p) => p[1] < box.y1 + T * 0.2);
          const spot = S.length === 1 ? spots[0] : spots.find((p) => free(p[0], p[1], y)) || spots.find((p) => !taken.some(([c, d]) => p[0] < d && p[1] > c));
          if (!spot) return void (L.skipped.values = true);
          const al = i === 0 ? 'l' : i === n - 1 ? 'r' : 'c';
          {
            const w = k.wide(L.fmt(v), zv, 700);
            const x = X(i) - (al === 'l' ? 0 : al === 'r' ? w : w / 2);
            if (laid.some(([a, b, c, d]) => x < b + zv * 0.25 && x + w > a - zv * 0.25 && spot[0] < d && spot[1] > c)) return void (L.skipped.values = true);
            laid.push([x, x + w, spot[0], spot[1]]);
          }
          taken.push(spot);
          k.text(X(i), spot[3], L.fmt(v), { ...(zv < T ? { s: zv } : {}), al, b: spot[2], w: 700, c: 'fg', o: i / n, plate: S.length > 1 || undefined });
        });
      }
    }
    if (goalOn(L)) goalLine(L, k, [box.x0, Y(L.o.goal), box.x1, Y(L.o.goal)]);
    if (ends) {
      // nomes na ponta da linha, sem encostar
      const list = S.map((s, i) => ({ s, tag: tags[i], y: Y(s.vals.findLast((v) => v != null) ?? lo) })).sort((a, b) => a.y - b.y);
      const step = (a, b) => ((a.tag.length + b.tag.length) / 2) * endH + T * 0.13;
      for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + step(list[i - 1], list[i]));
      for (let i = list.length - 1, lim = box.y1 + T * 0.3 - ((list.at(-1).tag.length - 1) * endH) / 2; i >= 0; i--) (list[i].y = Math.min(list[i].y, lim)), i && (lim = list[i].y - step(list[i - 1], list[i]));
      list.forEach(({ s, tag, y }) => {
        L.push({ k: 'dot', x: box.x1 + T * 0.85, y, r: T * 0.3, c: s.ci, solid: true });
        tag.forEach((t, i) => k.text(box.x1 + T * 1.35, y + (i - (tag.length - 1) / 2) * endH, k.fit(t, right - T * 1.3, endT, 700), { s: endT, b: 'm', w: 700, c: 'fg' }));
      });
    } else if (S.length > 1) L.legend = S.map((s) => ({ name: s.name, c: s.ci }));
  }
  if (under.put) return void under.put(box.y1 + T * 0.6);
  const each = k.every(names, (box.x1 - box.x0) / (n - 1));
  // o último nome só encosta na borda se não bater no vizinho; senão fica no meio do ponto dele
  const tight = k.wide(names.at(-1)) + k.wide(names[n - 1 - each] ?? '') / 2 + T * 0.5 > each * pace;
  names.forEach((t, i) => i % each === 0 && k.text(X(i), box.y1 + T * 0.6, t, { al: i === 0 && !left ? 'l' : i === n - 1 && !ends && !tight ? 'r' : 'c', b: 't' }));
}
/** Curva que passa por todos os pontos sem inventar pico (monótona). */
export function smooth(p, k = 8) {
  if (p.length < 3 || k < 2) return p;
  const n = p.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1e-9));
  const m = [d[0], ...d.slice(1).map((v, i) => (v * d[i] <= 0 ? 0 : (2 * v * d[i]) / (v + d[i]))), d.at(-1)];
  const out = [p[0]];
  for (let i = 0; i < n - 1; i++) {
    const h = p[i + 1][0] - p[i][0];
    for (let j = 1; j <= k; j++) {
      const t = j / k;
      const [t2, t3] = [t * t, t * t * t];
      out.push([p[i][0] + h * t, (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1]]);
    }
  }
  return out;
}

function ranks(L, { ends = false } = {}) {
  // posição em cada coluna (ranking) ou só começo e fim (slope)
  const f = L.frame({ wide: 60, most: 24, sort: 'none' });
  if (f.series.length < 2) return L.no('two');
  const k = kit(L);
  const { T, u, P } = k;
  // poucas colunas aparecem todas: sumir com a do meio sem avisar é mentir pra pessoa
  const S = ends && f.series.length > 4 ? [f.series[0], f.series.at(-1)] : f.series;
  const n = f.names.length;
  const place = S.map((s) => {
    const o = s.vals.map((v, i) => i).sort((a, b) => (s.vals[b] ?? -Infinity) - (s.vals[a] ?? -Infinity) || a - b);
    const r = [];
    o.forEach((i, z) => (r[i] = z));
    return r;
  });
  const [lo, hi] = span(S.flatMap((s) => s.vals), false);
  const val = L.o.values;
  const nw = maxOf(f.names.map((t) => k.wide(t, T, 700)));
  const side = Math.min(P.w * 0.3, nw + T * 1.6 + (val && ends ? k.wide(L.fmt(hi), T, 500) + T * 0.5 : 0));
  const [x0, x1, y0, y1] = [P.x + side, P.x + P.w - side, P.y + T * 2.2, P.y + P.h - T];
  const X = (j) => x0 + (j / (S.length - 1)) * (x1 - x0);
  const Y = (i, j) => (ends && L.o.scale !== 'rank' ? y1 - (((S[j].vals[i] ?? lo) - lo) / (hi - lo)) * (y1 - y0) : y0 + (n > 1 ? place[j][i] / (n - 1) : 0.5) * (y1 - y0));
  const show = k.every(S.map((s) => s.name), (x1 - x0) / (S.length - 1));
  S.forEach((s, j) => (k.line(X(j), y0 - T * 0.6, X(j), y1 + T * 0.6), j % show === 0 && k.text(X(j), P.y, s.name, { al: 'c', b: 't', w: 600 })));
  const thick = Math.min(((y1 - y0) / Math.max(1, n - 1)) * 0.55, 26 * u) * L.o.weight * (ends ? 0.45 : 1);
  const spread = (j) => {
    const l = f.names.map((_, i) => ({ i, y: Y(i, j) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < l.length; i++) l[i].y = Math.max(l[i].y, l[i - 1].y + T * 1.15);
    const over = l.at(-1).y - y1 - T * 0.5;
    if (over > 0) for (let i = l.length - 1, m = y1 + T * 0.5; i >= 0; i--, m -= T * 1.15) l[i].y = Math.min(l[i].y, m);
    const out = [];
    l.forEach((q) => (out[q.i] = q.y));
    return out;
  };
  const [la, lb] = [spread(0), spread(S.length - 1)];
  f.names.forEach((name, i) => {
    const p = [];
    for (let j = 0; j < S.length - 1; j++) for (let q = 0; q <= 16; q++) (j && !q) || p.push([X(j) + (q / 16) * (X(j + 1) - X(j)), Y(i, j) + (ends ? q / 16 : ease(q / 16)) * (Y(i, j + 1) - Y(i, j))]);
    const c = i;
    L.push({ k: 'line', p, w: Math.max(3 * u, thick), c, o: wait(i, n) * 0.4, from: 'l', dash: ends });
    S.forEach((s, j) => L.push({ k: 'dot', x: X(j), y: Y(i, j), r: Math.max(8 * u, thick * (ends ? 1.5 : 0.75)), c, o: j / S.length, solid: true, tip: [name, s.name, L.fmt(s.vals[i])] }));
    const lab = (v) => (val && ends ? `${L.fmt(v)}  ` : '');
    const off = Math.max(8 * u, thick * (ends ? 1.5 : 0.75)) + T * 0.45;
    k.text(X(0) - off, la[i], k.fit(name, side - T * 1.2, T, 700) + (val && ends ? `  ${L.fmt(S[0].vals[i])}` : ''), { al: 'r', b: 'm', w: 700, c: 'fg' });
    k.text(x1 + off, lb[i], lab(S.at(-1).vals[i]) + k.fit(name, side - T * 1.2, T, 700), { b: 'm', w: 700, c: 'fg' });
  });
}

function calendar(L) {
  const d = daysOf(L.table, L.fo());
  if (!d) return L.no('date');
  const k = kit(L);
  const { T, u, P } = k;
  const [a, b] = [d.days[0].d, d.days.at(-1).d];
  const by = new Map(d.days.map((x) => [x.d, x]));
  const week = (x) => (((x + 4) % 7) + 7) % 7; // 0 = domingo
  const first = a - week(a);
  const weeks = Math.floor((b - first) / 7) + 1;
  const [lo, hi] = span(d.days.map((x) => x.v), false);
  if (weeks > 700) return L.no('years');
  const air = L.o.tall ?? 1.6;
  // quebra em faixas pra encher o espaço
  let best = { s: 0 };
  for (let r = 1; r <= 30; r++) {
    const cols = Math.ceil(weeks / r);
    const s = Math.min(P.w / cols, P.h / (r * 7 + r * air));
    if (s > best.s) best = { s, r, cols };
  }
  const { s, r, cols } = best;
  const [ox, oy] = [P.x + (P.w - cols * s) / 2, P.y + (P.h - r * (7 + air) * s) / 2];
  const n = b - a + 1;
  const fat = L.o.weight ?? 1;
  for (let x = a; x <= b; x++) {
    const w = Math.floor((x - first) / 7);
    const [cx, cy] = [ox + (w % cols) * s, oy + (Math.floor(w / cols) * (7 + air) + air - 0.2 + week(x)) * s];
    const day = by.get(x);
    const iso = new Date(x * 864e5).toISOString().slice(0, 10);
    const z = (x - a) / n;
    if (day?.v == null) L.push({ k: 'rect', x: cx + s * 0.38, y: cy + s * 0.38, w: s * 0.24, h: s * 0.24, c: 'grid', solid: true });
    else L.push({ k: 'cell', x: cx + (s * (1 - fat)) / 2, y: cy + (s * (1 - fat)) / 2, s: s * fat, v: (day.v - lo) / (hi - lo), c: L.o.colorBy === 'one' ? 0 : step(L, day.v, lo, hi), o: z, tip: [L.day(iso, true), day.names.slice(0, 3).join(', '), L.fmt(day.v)] });
    if (iso.endsWith('-01') && s * 4 > T * 2 && air > 1) k.text(cx, oy + (Math.floor(w / cols) * (7 + air) + air - 0.5) * s, L.month(iso), { b: 'b', s: Math.min(T, s * 1.3), c: 'fg', w: 600 });
  }
  scaleLegend(L, lo, hi);
}
const scaleLegend = (L, lo, hi) => (L.scale = { lo: L.fmt(lo), hi: L.fmt(hi) });

function events(L) {
  // linha do tempo: cada data no lugar certo, altura e tamanho pelo valor
  const d = daysOf(L.table, L.fo());
  if (!d) return L.no('date');
  const k = kit(L);
  const { T, u, P } = k;
  const list = d.days.slice(0, 300);
  const [a, b] = [list[0].d, list.at(-1).d];
  const top = maxOf(list.map((x) => Math.abs(x.v || 0))) || 1;
  const many = list.length > 14;
  const r1 = (L.o.weight ?? 1) * Math.min(P.h * 0.16, (P.w / Math.min(list.length, 14)) * 0.55);
  const y0 = P.y + P.h * 0.5;
  const pad = r1 + T;
  const X = (v) => P.x + pad + ((v - a) / (b - a || 1)) * (P.w - pad * 2);
  k.line(P.x, y0, P.x + P.w, y0, { c: 'axis', w: 4 * u });
  const ya = new Date(a * 864e5).getUTCFullYear();
  const yb = new Date(b * 864e5).getUTCFullYear();
  const st = Math.max(1, Math.ceil((yb - ya + 1) / (P.w / (T * 5))));
  for (let y = ya + 1; y <= yb; y += st) {
    const x = X(Date.UTC(y, 0, 1) / 864e5);
    k.line(x, y0 - T * 0.5, x, y0 + T * 0.5, { c: 'axis' });
    k.text(x, y0 + T * 0.8, y, { al: 'c', b: 't' });
  }
  const used = [[], [], [], []];
  list.forEach((x, i) => {
    const r = Math.max(8 * u * Math.min(1, L.o.weight ?? 1), r1 * Math.sqrt(Math.abs(x.v ?? top) / top));
    const up = i % 2 === 0;
    const label = x.names[0] || L.day(x.iso, true);
    const w = Math.max(k.wide(label, T, 700), r * 2) + T * 0.6;
    // a primeira altura em que o nome cabe sem encostar
    let lane = 0;
    const cx = X(x.d);
    const free = (l) => !used[(up ? 0 : 2) + l].some(([p, q]) => cx - w / 2 < q && cx + w / 2 > p);
    if (!free(0)) lane = free(1) ? 1 : -1;
    if (lane >= 0) used[(up ? 0 : 2) + lane].push([cx - w / 2, cx + w / 2]);
    const reach = (L.o.tall ?? 1) * P.h * (0.17 + Math.max(0, lane) * 0.17);
    const cy = clamp(y0 + (up ? -1 : 1) * (lane < 0 ? r + T * 2.6 : reach), Math.min(P.y + r, y0), Math.max(P.y + P.h - r, y0));
    k.line(cx, y0, cx, cy, { c: 'axis', w: 3 * u, from: 'l', o: wait(i, list.length) });
    L.push({ k: 'dot', x: cx, y: cy, r, see: L.o.sheer ?? 1, c: L.o.colorBy === 'one' ? 0 : L.o.colorBy === 'value' ? step(L, x.v, 0, top) : i % L.n, o: wait(i, list.length), tip: [label, L.day(x.iso, true), L.fmt(x.v)] });
    if (lane < 0 || (many && w > P.w / 5)) return;
    const s = up ? -1 : 1;
    k.text(clamp(cx, P.x + w / 2, P.x + P.w - w / 2), cy + s * (r + T * 0.5), label, { al: 'c', b: up ? 'b' : 't', w: 700, c: 'fg', o: wait(i, list.length) });
    if (L.o.values && P.h > 420 * u) k.text(clamp(cx, P.x + w / 2, P.x + P.w - w / 2), cy + s * (r + T * 1.7), x.names[0] ? `${L.day(x.iso)}, ${L.fmt(x.v)}` : L.fmt(x.v), { al: 'c', b: up ? 'b' : 't', o: wait(i, list.length) });
  });
}

function spiral(L) {
  const f = L.frame({ wide: 1, sort: 'none', most: 3000 });
  const k = kit(L);
  const { T, u, P } = k;
  const vals = f.series[0].vals;
  const n = vals.length;
  const [lo, hi] = span(vals, false);
  const turns = clamp(Math.round(L.o.turns || Math.sqrt(n / 7)), 1, 40);
  const R = Math.min(P.w, P.h) / 2;
  const r0 = R * 0.12;
  const w = (R - r0) / (turns + 1);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  // passo igual no comprimento da espiral
  const at = (t) => {
    const r = Math.sqrt(r0 * r0 + t * ((R - w) ** 2 - r0 * r0));
    return { r, a: ((r - r0) / (R - w - r0)) * turns * TAU - Math.PI / 2 };
  };
  vals.forEach((v, i) => {
    if (v == null) return;
    const [p, q] = [at(i / n), at((i + 1) / n)];
    const t = (v - lo) / (hi - lo);
    L.push({ k: 'arc', x: cx, y: cy, r0: p.r, r1: p.r + w * (0.12 + 0.8 * t), a0: p.a, a1: p.a + (q.a - p.a) * (1 - L.o.gap * 0.6), raw: true, c: L.o.colorBy === 'one' ? 0 : step(L, v, lo, hi), o: i / n, tip: [f.dated ? L.day(f.names[i], true) : f.names[i], '', L.fmt(v)] });
  });
  scaleLegend(L, lo, hi);
}

// ---- partes -------------------------------------------------------------------
function pie(L, { ring = false, rose = false } = {}) {
  const f = L.frame({ wide: 1, others: true, most: 24, sort: rose ? undefined : 'down' });
  const k = kit(L);
  const { T, u, P } = k;
  const list = f.names.map((name, i) => ({ name, i, v: Math.max(0, f.series[0].vals[i] || 0) })).filter((d) => d.v > 0);
  const all = sum(list.map((d) => d.v));
  if (!all) return L.no('positive');
  const color = L.o.colorBy === 'group' || L.o.colorBy === 'value' || L.o.colorBy === 'one' ? tint(L, f) : (i) => i;
  L.legend = L.o.colorBy === 'group' ? L.legend : null;
  const out = list.every((d) => k.wide(d.name) < P.w * 0.22) && P.w > P.h * 0.9;
  // nome comprido na tabela da pessoa: duas colunas ao lado, cada um com a sua linha
  const flank = L.own && !out && list.length <= 24;
  const told = (d) => (L.o.values ? (rose ? L.fmt(d.v) : L.pct(d.v / all)) : '');
  const col = flank ? Math.min(P.w * 0.27, maxOf(list.map((d) => Math.max(k.wide(told(d), T, 700), k.wide(d.name, T, 600))))) : 0;
  const R = Math.min(P.w / 2 - (out ? T * 5.5 : flank ? col + T * 1.7 : 0), P.h / 2 - (out ? T * 1.6 : flank ? T * 0.4 : 0));
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const spots = [];
  const r0 = ring || rose ? R * (rose ? 0.12 : L.o.hole) : 0;
  const top = maxOf(list.map((d) => d.v));
  const n = list.length;
  let a = 0;
  let last = -1;
  const pad = n > 1 ? (L.o.gap * 0.06) : 0;
  list.forEach((d, j) => {
    const w = rose ? TAU / n : (d.v / all) * TAU;
    const r1 = rose ? r0 + (R - r0) * Math.sqrt(d.v / top) : R;
    // a última fatia nunca repete a cor da primeira, vizinha dela
    let c = color(d.i, 0);
    if (j === n - 1 && n > 2 && c % L.n === color(list[0].i, 0) % L.n && L.o.colorBy === 'auto') c += 1;
    L.push({ k: 'arc', x: cx, y: cy, r0, r1, a0: a, a1: a + w, pad, c, o: wait(j, n), tip: [d.name, f.groups?.[d.i] || '', rose ? L.fmt(d.v) : `${L.fmt(d.v)} (${L.pct(d.v / all)})`] });
    const m = a + w / 2;
    const s = Math.sin(m);
    const co = Math.cos(m);
    if (flank) spots.push({ d, j, s, co, r1 });
    else if (out && w * R > T * 0.9 && (rose || m - last > (T * 1.3) / R || n < 9)) {
      last = m;
      const beside = (t) => r0 + (R - r0) * Math.sqrt((list[(j + t + n) % n]?.v || 0) / top);
      const edge = rose ? Math.max(r1, beside(-1), beside(1)) : R;
      const rr = edge + T * 0.7;
      const side = Math.abs(s) < 0.3 ? 'c' : s > 0 ? 'l' : 'r';
      // em cima e embaixo o nome é largo: sobe até livrar a curva
      const [x, y] = [cx + s * rr, side === 'c' ? cy - Math.sign(co) * (edge + T * 0.5) : cy - co * rr];
      const label = L.o.values ? `${d.name} ${rose ? L.fmt(d.v) : L.pct(d.v / all)}` : d.name;
      k.text(x, y, k.fit(label, side === 'c' ? P.w * 0.4 : Math.max(T * 3, s > 0 ? P.x + P.w - x : x - P.x), T, 600), { al: side, b: side === 'c' ? (co > 0 ? 'b' : 't') : 'm', c: 'fg', w: 600, o: wait(j, n) });
    } else if (!out && w * (r0 + r1) * 0.5 > T * 2.4) {
      const rr = (r0 + r1) / 2 + (r0 ? 0 : r1 * 0.12);
      k.text(cx + s * rr, cy - co * rr, k.fit(d.name, (r1 - r0) * 0.8, T, 700), { al: 'c', b: L.o.values ? 'b' : 'm', w: 700, on: c, o: wait(j, n) });
      if (L.o.values) k.text(cx + s * rr, cy - co * rr, rose ? L.fmt(d.v) : L.pct(d.v / all), { al: 'c', b: 't', on: c, o: wait(j, n) });
    }
    a += w;
  });
  for (const right of [true, false]) {
    const lot = spots.filter((q) => (q.s >= 0) === right).sort((p, q) => q.co * q.r1 - p.co * p.r1);
    let z = T;
    let size = 0;
    // a letra encolhe até a coluna inteira caber na altura
    for (; z >= T * 0.6; z -= T * 0.05) {
      for (const q of lot) (q.lines = k.wide(q.d.name, z, 600) > col ? foldOf(L, q.d.name, halves(q.d.name)) : [q.d.name]), (q.h = (q.lines.length + (L.o.values ? 1 : 0)) * z * 1.08 + z * 0.4);
      if ((size = sum(lot.map((q) => q.h))) <= P.h) break;
    }
    if (size > P.h) L.skipped.names = true;
    let y = P.y;
    for (const q of lot) (q.y = Math.max(y, cy - q.co * q.r1 * 0.92 - q.h / 2)), (y = q.y + q.h);
    let end = P.y + P.h;
    for (const q of [...lot].reverse()) (q.y = Math.min(q.y, end - q.h)), (end = q.y);
    for (const q of lot) {
      if (q.y < P.y - T * 0.2) continue;
      const x = cx + (right ? 1 : -1) * (R + T * 1.5);
      const mid = q.y + (q.h - z * 0.4) / 2;
      const al = right ? 'l' : 'r';
      k.line(cx + q.s * (q.r1 + T * 0.15), cy - q.co * (q.r1 + T * 0.15), x - (right ? 1 : -1) * T * 0.35, mid, { c: 'soft' });
      q.lines.forEach((t, i) => k.text(x, q.y + i * z * 1.08, k.fit(t, col + T * 0.1, z, 600), { s: z, al, b: 't', c: 'fg', w: 600, o: wait(q.j, n) }));
      if (L.o.values) k.text(x, q.y + q.lines.length * z * 1.08, told(q.d), { s: z, al, b: 't', c: 'fg', w: 700, o: wait(q.j, n) });
    }
  }
  if (ring && L.o.hole > 0.35) {
    k.text(cx, cy, L.fmt(all), { s: Math.min(R * L.o.hole * 0.5, (R * L.o.hole * 1.6 * R * L.o.hole * 0.5) / Math.max(1, k.wide(L.fmt(all), R * L.o.hole * 0.5, 700))), al: 'c', b: 'm', w: 700, c: 'fg' });
  }
}

export function squares(list, x, y, w, h, put) {
  // treemap "squarified": blocos o mais quadrados possível
  const all = sum(list.map((d) => d.v));
  if (!all || w <= 0 || h <= 0) return;
  let rest = list.map((d) => ({ d, a: (d.v / all) * w * h }));
  while (rest.length) {
    const side = Math.min(w, h);
    let row = [];
    let worst = Infinity;
    for (const it of rest) {
      const t = [...row, it];
      const s = sum(t.map((q) => q.a));
      const m = Math.max(...t.map((q) => Math.max((side * side * q.a) / (s * s), (s * s) / (side * side * q.a))));
      if (m > worst) break;
      [row, worst] = [t, m];
    }
    const s = sum(row.map((q) => q.a));
    const t = s / side;
    let p = 0;
    for (const q of row) {
      const l = q.a / t;
      w >= h ? put(q.d, x, y + p, t, l) : put(q.d, x + p, y, l, t);
      p += l;
    }
    w >= h ? ((x += t), (w -= t)) : ((y += t), (h -= t));
    rest = rest.slice(row.length);
  }
}
function treemap(L) {
  const f = L.frame({ wide: 1, others: true, most: 600 });
  const k = kit(L);
  const { T, u, P } = k;
  const color = tint(L, f);
  const items = f.names.map((name, i) => ({ name, i, v: Math.max(0, f.series[0].vals[i] || 0), g: f.groups?.[i] || '' })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
  if (!items.length) return L.no('positive');
  const g = 2 * u + L.o.gap * 24 * u;
  const leaf = (d, x, y, w, h) => {
    const j = items.indexOf(d);
    const c = color(d.i, 0);
    [x, y, w, h] = [x + g / 2, y + g / 2, w - g, h - g];
    if (w < 1 || h < 1) return;
    L.push({ k: 'rect', x, y, w, h, c, from: 'c', o: wait(j, items.length), block: true, tip: [d.name, d.g, L.fmt(d.v)] });
    const p = Math.min(T * 0.7, Math.min(w, h) * 0.12);
    const q = k.block(d.name, w - p * 2, h - p * 2, clamp(Math.sqrt(w * h) * 0.14, T * 0.62, T * 3.4));
    if (!q) return;
    let yy = y + p;
    for (const t of q.lines) (k.text(x + p, yy, t, { s: q.s, b: 't', w: 700, on: c, o: wait(j, items.length) }), (yy += q.s * 1.08));
    const v = Math.max(T * 0.62, q.s * 0.78);
    if (L.o.values && y + h - yy > v * 1.3 && k.wide(L.fmt(d.v), v) < w - p * 2) k.text(x + p, yy, L.fmt(d.v), { s: v, b: 't', on: c, o: wait(j, items.length) });
  };
  if (f.groups && f.groupNames.length > 1 && f.groupNames.length < items.length) {
    const gs = f.groupNames.map((n) => ({ n, list: items.filter((d) => d.g === n) })).map((q) => ({ ...q, v: sum(q.list.map((d) => d.v)) })).filter((q) => q.v).sort((a, b) => b.v - a.v);
    squares(gs, P.x, P.y, P.w, P.h, (q, x, y, w, h) => squares(q.list, x + g / 2, y + g / 2, w - g, h - g, leaf));
  } else squares(items, P.x, P.y, P.w, P.h, leaf);
}

function waffle(L) {
  // 100 peças (ou mais): cada uma vale 1% do total
  const f = L.frame({ wide: 1, others: true, most: 12, sort: 'down' });
  const k = kit(L);
  const { T, P } = k;
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  const all = sum(v);
  if (!all) return L.no('positive');
  const N = L.o.pieces;
  // maior resto: a soma dá sempre o total de peças
  const share = v.map((x) => (x / all) * N);
  const got = share.map(Math.floor);
  share.map((x, i) => [x - got[i], i]).sort((a, b) => b[0] - a[0]).slice(0, N - sum(got)).forEach(([, i]) => got[i]++);
  let best = { s: 0 };
  for (let c = 1; c <= N; c++) {
    const s = Math.min(P.w / c, P.h / Math.ceil(N / c));
    if (s > best.s + 1e-6) best = { s, c };
  }
  const rows = Math.ceil(N / best.c);
  const [ox, oy] = [P.x + (P.w - best.c * best.s) / 2, P.y + (P.h - rows * best.s) / 2];
  let q = 0;
  got.forEach((m, i) => {
    for (let j = 0; j < m; j++, q++) {
      // enche em colunas ou linhas conforme o lado maior
      const [x, y] = best.c >= rows ? [Math.floor(q / rows), q % rows] : [q % best.c, Math.floor(q / best.c)];
      L.push({ k: 'tile', x: ox + x * best.s, y: oy + y * best.s, s: best.s, c: i, shape: i, part: 1, o: q / N, tip: [f.names[i], '', `${L.fmt(v[i])} (${L.pct(v[i] / all)})`] });
    }
  });
  L.keys = 'tile';
  L.legend = f.names.map((n, i) => ({ name: L.o.values ? `${n} ${L.pct(v[i] / all)}` : n, c: i }));
}

function funnel(L) {
  const f = L.frame({ wide: 1, most: 14, sort: 'down' });
  const color = L.o.colorBy === 'auto' ? (i) => i : tint(L, f);
  L.legend = null;
  const k = kit(L);
  const { T, P } = k;
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  const top = maxOf(v) || 1;
  const h = P.h / v.length;
  const cx = P.x + P.w / 2;
  v.forEach((x, i) => {
    const [a, b] = [(x / top) * P.w * 0.5, ((v[i + 1] ?? x * 0.72) / top) * P.w * 0.5];
    const y = P.y + i * h;
    const g = h * L.o.gap * 0.5;
    const c = color(i, 0);
    const q = (b - a) * (1 - g / h);
    L.push({ k: 'poly', p: [[cx - a, y], [cx + a, y], [cx + a + q, y + h - g], [cx - a - q, y + h - g]], c, from: 'c', cx, cy: y + h / 2, o: wait(i, v.length), tip: [f.names[i], '', `${L.fmt(x)} (${L.pct(x / top)})`] });
    const s = Math.min(T * 1.5, h * 0.3);
    const t = `${f.names[i]}${L.o.values ? '  ' + L.fmt(x) : ''}`;
    const inside = k.wide(t, s, 700) < (a + b) * 0.9;
    k.text(inside ? cx : cx + Math.max(a, b) + T * 0.6, y + (h - g) / 2, inside ? t : k.fit(t, P.w / 2 - Math.max(a, b) - T, s, 700), { s, al: inside ? 'c' : 'l', b: 'm', w: 700, ...(inside ? { on: c } : { c: 'fg' }), o: wait(i, v.length) });
  });
}

function sunburst(L) {
  const f = L.frame({ wide: 1, most: 300 });
  if (!f.groups || f.groupNames.length < 2) return L.no('group');
  const k = kit(L);
  const { T, u, P } = k;
  const items = f.names.map((name, i) => ({ name, v: Math.max(0, f.series[0].vals[i] || 0), g: f.groups[i] }));
  const all = sum(items.map((d) => d.v));
  if (!all) return L.no('positive');
  const gs = f.groupNames.map((n, i) => ({ n, i, list: items.filter((d) => d.g === n).sort((a, b) => b.v - a.v) })).map((q) => ({ ...q, v: sum(q.list.map((d) => d.v)) })).sort((a, b) => b.v - a.v);
  const R = Math.min(P.w, P.h) / 2;
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const [r0, r1] = [R * L.o.hole * 0.5, R * (0.32 + L.o.hole * 0.4)];
  let a = 0;
  let z = 0;
  const label = (t, a0, a1, p, q, c) => {
    const m = (a0 + a1) / 2;
    const mid = (p + q) / 2;
    if ((a1 - a0) * mid < T * 1.15) return;
    const s = m % TAU < Math.PI ? m - Math.PI / 2 : m + Math.PI / 2;
    const z = Math.min(T, ((q - p) * 0.86 * 100) / k.wide(t, 100, 700));
    if (z > T * 0.55) k.text(cx + Math.sin(m) * mid, cy - Math.cos(m) * mid, t, { s: z, al: 'c', b: 'm', w: 700, on: c, rot: s });
  };
  gs.forEach((q) => {
    const w = (q.v / all) * TAU;
    L.push({ k: 'arc', x: cx, y: cy, r0, r1: r1 - 2 * u, a0: a, a1: a + w, pad: L.o.gap * 0.05, c: q.i, o: 0, solid: true, tip: [q.n, '', `${L.fmt(q.v)} (${L.pct(q.v / all)})`] });
    label(q.n, a, a + w, r0, r1, q.i);
    let b = a;
    q.list.forEach((d, j) => {
      const e = (d.v / all) * TAU;
      L.push({ k: 'arc', x: cx, y: cy, r0: r1, r1: R, a0: b, a1: b + e, pad: L.o.gap * 0.03, c: q.i, o: z++ / items.length, tip: [d.name, q.n, L.fmt(d.v)] });
      label(d.name, b, b + e, r1, R, q.i);
      b += e;
    });
    a += w;
  });
}

function mosaicParts(L) {
  // marimekko: largura é o total do nome, altura é a parte de cada série
  const f = L.frame({ wide: 8, pivot: L.many() < 2, most: 24 });
  const k = kit(L);
  const { T, u, P } = k;
  const S = f.series;
  const tot = f.names.map((_, i) => sum(S.map((s) => Math.max(0, s.vals[i] || 0))));
  const all = sum(tot);
  if (!all || S.length < 2) return L.no('two');
  const h = P.h - T * 1.9;
  let x = P.x;
  const g = 2 * u + L.o.gap * 14 * u;
  f.names.forEach((name, i) => {
    const w = (tot[i] / all) * P.w;
    let y = P.y + h;
    S.forEach((s) => {
      const v = Math.max(0, s.vals[i] || 0);
      const e = (v / (tot[i] || 1)) * h;
      y -= e;
      if (e < 0.5) return;
      L.push({ k: 'rect', x: x + g / 2, y: y + g / 2, w: Math.max(1, w - g), h: Math.max(1, e - g), c: s.ci, from: 'b', block: true, o: wait(i, f.names.length), tip: [name, s.name, `${L.fmt(v)} (${L.pct(v / tot[i])})`] });
      if (L.o.values && e > T * 1.8 && k.wide(L.pct(v / tot[i]), T, 700) < w - T) k.text(x + w / 2, y + e / 2, L.pct(v / tot[i]), { al: 'c', b: 'm', w: 700, on: s.ci });
    });
    const t = k.fit(name, w - T * 0.3);
    if (t.length > 2 || t === name) k.text(x + w / 2, P.y + h + T * 0.6, t, { al: 'c', b: 't' });
    x += w;
  });
  L.legend = S.map((s) => ({ name: s.name, c: s.ci }));
}

// ---- relação --------------------------------------------------------------------
function scatter(L) {
  const r = rawOf(L.table, L.fo());
  if (r.valNames.length < 2) return L.no('twoNums');
  const k = kit(L);
  const { T, u, P } = k;
  const pts = r.list.filter((d) => d.v[0] != null && d.v[1] != null);
  const cols = [0, 1, 2].map((j) => pts.map((d) => d.v[j]));
  // valores muito espalhados: escala em potências de 10
  const log = [0, 1].map((j) => L.o.log !== 'no' && minOf(cols[j]) > 0 && (L.o.log === 'yes' || maxOf(cols[j]) / minOf(cols[j]) > 50));
  const t = (v, j) => (log[j] ? Math.log10(v) : v);
  const dom = [0, 1].map((j) => {
    const [a, b] = span(cols[j].map((v) => t(v, j)), false);
    const p = (b - a) * 0.07;
    return [a - p, b + p];
  });
  const marks = (j) => (log[j] ? Array.from({ length: 24 }, (_, i) => i - 8).filter((e) => e >= dom[j][0] && e <= dom[j][1]) : ticks(...dom[j], 5));
  const back = (v, j) => (log[j] ? 10 ** v : v);
  const left = maxOf(marks(1).map((m) => k.wide(L.fmt(back(m, 1))))) + T;
  const [x0, x1, y0, y1] = [P.x + (L.o.axis ? left : 0), P.x + P.w, P.y + T * 1.6, P.y + P.h - (L.o.axis ? T * 3.2 : 0)];
  const X = (v) => x0 + ((t(v, 0) - dom[0][0]) / (dom[0][1] - dom[0][0])) * (x1 - x0);
  const Y = (v) => y1 - ((t(v, 1) - dom[1][0]) / (dom[1][1] - dom[1][0])) * (y1 - y0);
  if (L.o.axis) {
    for (const m of marks(0)) (k.line(X(back(m, 0)), y0, X(back(m, 0)), y1), k.text(X(back(m, 0)), y1 + T * 0.5, L.fmt(back(m, 0)), { al: 'c', b: 't' }));
    for (const m of marks(1)) (k.line(x0, Y(back(m, 1)), x1, Y(back(m, 1))), k.text(x0 - T * 0.5, Y(back(m, 1)), L.fmt(back(m, 1)), { al: 'r', b: 'm' }));
    k.text(x1, P.y + P.h, r.valNames[0], { al: 'r', b: 'b', c: 'fg', w: 600 });
    k.text(P.x, P.y, r.valNames[1], { b: 't', c: 'fg', w: 600 });
  }
  const third = r.valNames.length > 2 && L.o.sized;
  const top = third ? maxOf(cols[2].map((v) => Math.abs(v || 0))) || 1 : 1;
  const big = Math.min(P.w, P.h) * (third ? 0.085 : pts.length > 400 ? 0.008 : pts.length > 60 ? 0.014 : 0.022) * L.o.weight;
  const colored = r.groupNames.length > 1 && L.o.colorBy !== 'one';
  if (L.o.trend && pts.length > 2) {
    const [mx, my] = [0, 1].map((j) => sum(pts.map((d) => t(d.v[j], j))) / pts.length);
    const b = sum(pts.map((d) => (t(d.v[0], 0) - mx) * (t(d.v[1], 1) - my))) / (sum(pts.map((d) => (t(d.v[0], 0) - mx) ** 2)) || 1);
    const at = (x) => [x0 + ((x - dom[0][0]) / (dom[0][1] - dom[0][0])) * (x1 - x0), y1 - ((my + b * (x - mx) - dom[1][0]) / (dom[1][1] - dom[1][0])) * (y1 - y0)];
    let p = Array.from({ length: 41 }, (_, i) => at(dom[0][0] + ((dom[0][1] - dom[0][0]) * i) / 40)).filter(([, y]) => y >= y0 && y <= y1);
    if (p.length > 1) L.push({ k: 'line', p, w: 5 * u, c: 'fg', from: 'l' });
  }
  const order = pts.map((d) => ({ d, r: third ? Math.max(3 * u, big * Math.sqrt(Math.abs(d.v[2] || 0) / top)) : big })).sort((a, b) => b.r - a.r);
  const taken = [];
  order.forEach(({ d, r: rr }, i) => {
    const [x, y] = [X(d.v[0]), Y(d.v[1])];
    const c = colored ? r.groupNames.indexOf(d.group) : L.o.colorBy === 'auto' && pts.length <= L.n ? i : 0;
    L.push({ k: 'dot', x, y, r: rr, c, ring: true, hit: Math.max(rr, 12 * u), o: wait(i, order.length), tip: [d.name, colored ? d.group : '', r.valNames.slice(0, 3).map((n, j) => `${n}: ${L.fmt(d.v[j])}`).join('\n')] });
    taken.push([x - rr, y - rr, x + rr, y + rr]);
  });
  // nomes só onde não encostam em nada
  if (L.o.values) for (const { d, r: rr } of order.slice(0, 80)) {
    const [x, y] = [X(d.v[0]), Y(d.v[1])];
    const w = k.wide(d.name, T, 600);
    for (const [bx, by, al] of [[x + rr + T * 0.35, y - T * 0.5, 'l'], [x - rr - T * 0.35 - w, y - T * 0.5, 'l'], [x - w / 2, y - rr - T * 1.2, 'l'], [x - w / 2, y + rr + T * 0.2, 'l']]) {
      const b = [bx, by, bx + w, by + T];
      if (b[0] < x0 || b[2] > x1 || b[1] < y0 - T || b[3] > y1) continue;
      if (taken.some((q) => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1] && !(q[0] === x - rr && q[1] === y - rr))) continue;
      taken.push(b);
      k.text(b[0], by + T * 0.5, d.name, { b: 'm', w: 600, c: 'fg' });
      break;
    }
  }
  if (third && L.o.axis) k.text(x1, P.y, `${L.lang === 'pt' ? 'Tamanho' : 'Size'}: ${r.valNames[2]}`, { al: 'r', b: 't' });
  if (colored) L.legend = r.groupNames.map((n, i) => ({ name: n, c: i }));
}

function heat(L) {
  const f = L.frame({ wide: 60, sort: L.o.sort === 'auto' ? 'none' : undefined, most: 80, pivot: L.many() < 2 });
  const k = kit(L);
  const { T, P } = k;
  const S = f.series;
  const [n, m] = [f.names.length, S.length];
  const [lo, hi] = span(S.flatMap((s) => s.vals), false);
  const z = k.small((P.h - T * 1.9) / n);
  const left = Math.min(P.w * 0.3, maxOf(f.names.map((t) => k.wide(t, z, 600))) + T * 0.8);
  const low = m > 1 ? T * 1.9 : 0;
  // célula quadrada quando dá, senão estica pra encher
  const [cw, ch] = [(P.w - left) / m, (P.h - low) / n];
  const eachR = k.every(f.names, ch, false);
  f.names.forEach((name, i) => {
    if (i % eachR === 0) k.text(P.x + left - T * 0.6, P.y + (i + 0.5) * ch, k.fit(name, left - T * 0.7, z, 600), { s: z, al: 'r', b: 'm', c: 'fg', w: 600 });
    S.forEach((s, j) => {
      const v = s.vals[i];
      if (v == null) return;
      L.push({ k: 'cell', x: P.x + left + j * cw, y: P.y + i * ch, s: cw, h: ch, v: (v - lo) / (hi - lo), c: L.o.colorBy === 'one' ? 0 : step(L, v, lo, hi), o: (i / n + j / m) / 2, tip: [name, s.name, L.fmt(v)] });
    });
  });
  if (m > 1) k.names(S.map((s) => s.name), (j) => P.x + left + (j + 0.5) * cw, P.y + n * ch + T * 0.6, cw);
  scaleLegend(L, lo, hi);
}

const GAP0 = 0.25;
function flow(L) {
  const q = linksOf(L.table, { ...L.fo(), top: Math.min(L.o.top || 90, 160) });
  if (!q?.list.length) return L.no('pairs');
  const k = kit(L);
  const { T, u, P } = k;
  // laço (A→B→A) não cabe em níveis: vira dois lados
  let node = new Map();
  let level = null;
  if (q.shared) {
    const next = new Map();
    for (const l of q.list) (next.get(l.a) || next.set(l.a, []).get(l.a)).push(l.b);
    const depth = new Map();
    const busy = new Set();
    let loop = false;
    const walk = (n) => {
      if (busy.has(n)) return (loop = true), 0;
      if (depth.has(n)) return depth.get(n);
      busy.add(n);
      const d = Math.max(0, ...(next.get(n) || []).map((x) => walk(x) + 1));
      busy.delete(n);
      depth.set(n, d);
      return d;
    };
    [...new Set(q.list.flatMap((l) => [l.a, l.b]))].forEach(walk);
    if (!loop) level = depth;
  }
  const most = level ? maxOf([...level.values()]) : 1;
  const id = (n, side) => (level ? n : side + n);
  const add = (n, side, w, key) => {
    const i = id(n, side);
    const z = node.get(i) || node.set(i, { name: n, lv: level ? most - level.get(n) : side ? 1 : 0, in: 0, out: 0 }).get(i);
    z[key] += w;
  };
  for (const l of q.list) (add(l.a, 0, l.w, 'out'), add(l.b, 1, l.w, 'in'));
  const cols = Array.from({ length: most + 1 }, (_, i) => [...node.values()].filter((z) => z.lv === i));
  const w = Math.min(46 * u, P.w * 0.05) * (L.o.weight ?? 1);
  const most1 = Math.max(1, ...cols.map((c) => c.length - 1));
  const pad = Math.min(Math.min(P.h * 0.02 * (1 + GAP0), (P.h * 0.4) / most1) * (L.o.gap / GAP0), (P.h * 0.8) / most1);
  const scale = Math.min(...cols.map((c) => (P.h - pad * (c.length - 1)) / (sum(c.map((z) => Math.max(z.in, z.out))) || 1)));
  const side = [0, most].map((i) => Math.min(P.w * 0.24, maxOf(cols[i].map((z) => k.wide(z.name, T, 700))) + T * 0.9));
  const X = (i) => P.x + side[0] + (i / most) * (P.w - side[0] - side[1] - w);
  cols[0].sort((a, b) => b.out - a.out);
  const names = [...cols[0]];
  cols.forEach((c, i) => {
    if (i) {
      // cada nó perto de quem manda pra ele: menos fio cruzado
      for (const z of c) {
        const from = q.list.filter((l) => id(l.b, 1) === id(z.name, 1));
        z.at = sum(from.map((l) => (node.get(id(l.a, 0)).y || 0) * l.w)) / (z.in || 1);
      }
      c.sort((a, b) => a.at - b.at || b.in - a.in);
    }
    let y = P.y + (P.h - sum(c.map((z) => Math.max(z.in, z.out))) * scale - pad * (c.length - 1)) / 2;
    for (const z of c) {
      z.y = y;
      z.h = Math.max(z.in, z.out) * scale;
      z.a = z.b = y;
      y += z.h + pad;
    }
  });
  names.forEach((z, i) => (z.c = i));
  cols.slice(1).flat().forEach((z) => {
    const from = q.list.filter((l) => id(l.b, 1) === id(z.name, 1)).sort((a, b) => b.w - a.w)[0];
    z.c = z.c ?? (from ? node.get(id(from.a, 0)).c ?? 0 : 0);
  });
  const order = [...q.list].sort((a, b) => node.get(id(a.b, 1)).y - node.get(id(b.b, 1)).y);
  order.forEach((l, i) => {
    const [a, b] = [node.get(id(l.a, 0)), node.get(id(l.b, 1))];
    const h = l.w * scale;
    const [xa, xb, m] = [X(a.lv) + w, X(b.lv), (X(b.lv) - X(a.lv) - w) / 2];
    const p = [];
    const up = [];
    for (let t = 0; t <= 24; t++) {
      const e = t / 24 + (ease(t / 24) - t / 24) * (L.o.bend ?? 1);
      const x = xa + ((xb - xa) * t) / 24;
      p.push([x, a.a + (b.b - a.a) * e]);
      up.push([x, a.a + h + (b.b - a.a) * e]);
    }
    a.a += h;
    b.b += h;
    L.push({ k: 'poly', p: [...p, ...up.reverse()], c: a.c, o: wait(i, order.length) * 0.6, from: 'l', see: L.o.sheer ?? 0.62, tip: [`${l.a} → ${l.b}`, q.valName, L.fmt(l.w)] });
  });
  for (const z of node.values()) {
    const x = X(z.lv);
    L.push({ k: 'rect', x, y: z.y, w, h: Math.max(1, z.h), c: z.c, solid: true, tip: [z.name, '', L.fmt(Math.max(z.in, z.out))] });
    const last = z.lv === most;
    if (z.h + pad < T * 0.85) continue;
    k.text(z.lv === 0 ? x - T * 0.5 : last ? x + w + T * 0.5 : x + w / 2, z.lv === 0 || last ? z.y + z.h / 2 : z.y - T * 0.2, k.fit(z.name, z.lv === 0 ? side[0] - T * 0.6 : last ? side[1] - T * 0.6 : P.w / most, T, 700), { al: z.lv === 0 ? 'r' : last ? 'l' : 'c', b: z.lv === 0 || last ? 'm' : 'b', w: 700, c: 'fg' });
  }
}

function network(L, { ring = false, arcs = false } = {}) {
  const q = linksOf(L.table, { ...L.fo(), top: Math.min(L.o.top || 240, 400) });
  if (!q?.list.length) return L.no('pairs');
  const k = kit(L);
  const { T, u, P } = k;
  const names = [...new Set(q.list.flatMap((l) => [l.a, l.b]))].slice(0, 160);
  const N = names.length;
  const at = new Map(names.map((n, i) => [n, i]));
  const list = q.list.filter((l) => at.has(l.a) && at.has(l.b));
  const w = names.map(() => 0);
  for (const l of list) (w[at.get(l.a)] += l.w), (w[at.get(l.b)] += l.w);
  const top = maxOf(w) || 1;
  const lt = maxOf(list.map((l) => l.w)) || 1;
  const sides = new Set(list.map((l) => l.a));
  const c = (i) => (q.shared ? i : sides.has(names[i]) ? [...sides].indexOf(names[i]) : [...sides].indexOf(list.find((l) => l.b === names[i])?.a));
  if (arcs) {
    const o = names.map((_, i) => i);
    const s = P.w / N;
    const y = P.y + P.h - T * 2.4;
    const R = (i) => (L.o.tall ?? 1) * Math.min(s * 0.46, 40 * u) * Math.sqrt(w[i] / top);
    const X = (i) => P.x + (i + 0.5) * s;
    const far = maxOf(list.map((l) => Math.abs(at.get(l.a) - at.get(l.b)))) || 1;
    const ky = Math.min(1, (y - P.y - T) / ((far * s) / 2));
    list.forEach((l, i) => {
      const [a, b] = [X(at.get(l.a)), X(at.get(l.b))];
      const p = Array.from({ length: 33 }, (_, t) => [(a + b) / 2 + (Math.cos(Math.PI * (1 - t / 32)) * (b - a)) / 2, y - Math.sin((Math.PI * t) / 32) * (Math.abs(b - a) / 2) * ky * (L.o.bend ?? 1)]);
      L.push({ k: 'line', p, w: Math.max(1.5 * u, (l.w / lt) * 16 * u * L.o.weight), c: c(at.get(l.a)), o: wait(i, list.length), from: 'l', see: L.o.sheer ?? 0.8, tip: [`${l.a} → ${l.b}`, q.valName, L.fmt(l.w)] });
    });
    o.forEach((i) => L.push({ k: 'dot', x: X(i), y, r: Math.max(5 * u, R(i)), c: c(i), solid: true, tip: [names[i], '', L.fmt(w[i])] }));
    k.names(names, X, y + Math.min(s * 0.46, 40 * u) + T * 0.4, s);
    return;
  }
  if (ring) {
    // cordas: cada nome ganha um arco do tamanho do que passa por ele
    const R = Math.min(P.w / 2, P.h / 2) - T * 2;
    const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
    const all = sum(w);
    const pad = Math.min(0.03, 1.6 / N) * (0.5 + L.o.gap);
    const each = (TAU - pad * N) / all;
    let a = 0;
    const from = names.map((n, i) => {
      const s = a;
      a += w[i] * each + pad;
      return s;
    });
    const run = [...from];
    const inner = R * (1 - 0.14 * (L.o.weight ?? 0.5));
    const pt = (t, r = inner) => [cx + Math.sin(t) * r, cy - Math.cos(t) * r];
    const arc = (t0, t1) => Array.from({ length: 9 }, (_, i) => pt(t0 + ((t1 - t0) * i) / 8));
    const bend = (p, z) => Array.from({ length: 15 }, (_, i) => {
      const t = (i + 1) / 16;
      const [m, e] = [2 * t * (1 - t) * (L.o.bend ?? 0.12), (1 - t) ** 2];
      return [e * p[0] + m * cx + t * t * z[0] + (2 * t * (1 - t) - m) * cx, e * p[1] + m * cy + t * t * z[1] + (2 * t * (1 - t) - m) * cy];
    });
    [...list].sort((x, y) => y.w - x.w).forEach((l, i) => {
      const [p, z] = [at.get(l.a), at.get(l.b)];
      const s = l.w * each;
      const [p0, z0] = [run[p], (run[p] += s) && run[z]];
      run[z] += s;
      L.push({ k: 'poly', p: [...arc(p0, p0 + s), ...bend(pt(p0 + s), pt(z0)), ...arc(z0, z0 + s), ...bend(pt(z0 + s), pt(p0))], c: c(p), o: wait(i, list.length), from: 'c', cx, cy, see: L.o.sheer ?? 0.8, solid: true, rim: true, tip: [`${l.a} → ${l.b}`, q.valName, L.fmt(l.w)] });
    });
    names.forEach((n, i) => {
      L.push({ k: 'arc', x: cx, y: cy, r0: inner + 3 * u, r1: R, a0: from[i], a1: from[i] + w[i] * each, c: c(i), solid: true, tip: [n, '', L.fmt(w[i])] });
      const m = from[i] + (w[i] * each) / 2;
      if (w[i] * each * R < T * 0.8) return;
      const s = Math.sin(m);
      const [x, y] = pt(m, R + T * 0.5);
      const al = Math.abs(s) < 0.2 ? 'c' : s > 0 ? 'l' : 'r';
      k.text(x, y, k.fit(n, al === 'c' ? P.w * 0.3 : Math.max(T * 2, s > 0 ? P.x + P.w - x : x - P.x), T, 700), { al, b: al === 'c' ? (Math.cos(m) > 0 ? 'b' : 't') : 'm', w: 700, c: 'fg' });
    });
    return;
  }
  // rede: molas entre quem se liga, empurrão entre todos
  const pos = names.map((_, i) => [Math.cos(i * 2.399963) * Math.sqrt(i + 1), Math.sin(i * 2.399963) * Math.sqrt(i + 1)]);
  const rest = 2.2;
  for (let it = 0; it < 260; it++) {
    const f = pos.map(([x, y]) => [-x * 0.03, -y * 0.03]);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const [dx, dy] = [pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]];
      const d2 = dx * dx + dy * dy + 0.01;
      const g = (3 * (1 + (Math.sqrt(w[i] / top) + Math.sqrt(w[j] / top)))) / d2;
      f[i][0] += dx * g; f[i][1] += dy * g; f[j][0] -= dx * g; f[j][1] -= dy * g;
    }
    for (const l of list) {
      const [i, j] = [at.get(l.a), at.get(l.b)];
      if (i === j) continue;
      const [dx, dy] = [pos[j][0] - pos[i][0], pos[j][1] - pos[i][1]];
      const d = Math.hypot(dx, dy) || 0.01;
      const g = ((d - rest) / d) * 0.09 * (0.4 + (0.6 * l.w) / lt);
      f[i][0] += dx * g; f[i][1] += dy * g; f[j][0] -= dx * g; f[j][1] -= dy * g;
    }
    const heatNow = 1.4 * (1 - it / 260) + 0.02;
    pos.forEach((p, i) => {
      const m = Math.hypot(...f[i]) || 1;
      const s = Math.min(m, heatNow) / m;
      p[0] += f[i][0] * s;
      p[1] += f[i][1] * s;
    });
  }
  const [ax, bx, ay, by] = [minOf(pos.map((p) => p[0])), maxOf(pos.map((p) => p[0])), minOf(pos.map((p) => p[1])), maxOf(pos.map((p) => p[1]))];
  const rm = Math.min(P.w, P.h) * clamp(0.5 / Math.sqrt(N), 0.02, 0.09);
  const X = (i) => P.x + rm + ((pos[i][0] - ax) / (bx - ax || 1)) * (P.w - rm * 2);
  const Y = (i) => P.y + rm + ((pos[i][1] - ay) / (by - ay || 1)) * (P.h - rm * 2 - T);
  const spot = names.map((_, i) => [X(i), Y(i), (L.o.tall ?? 1) * Math.max(9 * u, rm * Math.sqrt(w[i] / top))]);
  for (let it = 0; it < 60; it++) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const [a, b] = [spot[i], spot[j]];
    const [dx, dy] = [b[0] - a[0] || 0.01, b[1] - a[1]];
    const d = Math.hypot(dx, dy);
    const miss = (a[2] + b[2] + T * 1.1 - d) / 2;
    if (miss <= 0) continue;
    a[0] -= (dx / d) * miss; a[1] -= (dy / d) * miss; b[0] += (dx / d) * miss; b[1] += (dy / d) * miss;
    for (const p of [a, b]) (p[0] = clamp(p[0], P.x + p[2], P.x + P.w - p[2])), (p[1] = clamp(p[1], P.y + p[2], P.y + P.h - p[2] - T));
  }
  // fio curvo: sai de lado, e cada par vai pro mesmo lado
  const bow = (p, z) => {
    const b = L.o.bend ?? 0;
    if (!b) return [p, z];
    const [mx, my] = [(p[0] + z[0]) / 2 - (z[1] - p[1]) * b * 0.5, (p[1] + z[1]) / 2 + (z[0] - p[0]) * b * 0.5];
    return Array.from({ length: 17 }, (_, i) => ((t) => [(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * mx + t * t * z[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * my + t * t * z[1]])(i / 16));
  };
  list.forEach((l, i) => L.push({ k: 'line', p: bow(spot[at.get(l.a)].slice(0, 2), spot[at.get(l.b)].slice(0, 2)), w: Math.max(1.5 * u, (l.w / lt) * 14 * u * L.o.weight), c: c(at.get(l.a)), see: L.o.sheer ?? 0.6, o: wait(i, list.length), from: 'l', tip: [`${l.a} → ${l.b}`, q.valName, L.fmt(l.w)] }));
  names.forEach((n, i) => {
    const [x, y, r] = spot[i];
    L.push({ k: 'dot', x, y, r, c: c(i), ring: true, o: wait(i, N), tip: [n, '', L.fmt(w[i])] });
    if (r > T * 1.3 && k.wide(n, T * 1.3, 700) < r * 1.3) k.text(x, y, n, { s: T * 1.3, al: 'c', b: 'm', w: 700, on: c(i) });
    else if (N < 60) k.text(clamp(x, P.x + k.wide(n, T, 700) / 2, P.x + P.w - k.wide(n, T, 700) / 2), y + r + T * 0.2, n, { al: 'c', b: 't', w: 700, c: 'fg' });
  });
}

function parallel(L) {
  const r = rawOf(L.table, { ...L.fo(), most: 1500 });
  if (r.valNames.length < 2) return L.no('twoNums');
  const k = kit(L);
  const { T, u, P } = k;
  const m = Math.min(12, r.valNames.length);
  const dom = Array.from({ length: m }, (_, j) => span(r.list.map((d) => d.v[j]), false));
  const [y0, y1] = [P.y + T * (m > 4 ? 4.2 : 3.1), P.y + P.h - T * 1.8];
  const pad = T * 3;
  const X = (j) => P.x + pad + (j / (m - 1)) * (P.w - pad * 2);
  const Y = (v, j) => y1 - ((v - dom[j][0]) / (dom[j][1] - dom[j][0])) * (y1 - y0);
  const colored = r.groupNames.length > 1 && L.o.colorBy !== 'one';
  r.list.forEach((d, i) => {
    const p = [];
    for (let j = 0; j < m; j++) d.v[j] != null && p.push([X(j), Y(d.v[j], j)]);
    if (p.length < 2) return;
    const c = colored ? r.groupNames.indexOf(d.group) : r.list.length <= 12 ? i : 0;
    L.push({ k: 'line', p: L.o.curve ? smooth(p, r.list.length > 300 ? 4 : 10) : p, w: clamp(260 / r.list.length, 1.5, 9) * u * L.o.weight, c, see: (r.list.length > 60 ? 0.6 : 1) * (L.o.sheer ?? 1), from: 'l', o: wait(i, r.list.length) * 0.5, tip: [d.name, colored ? d.group : '', r.valNames.slice(0, m).map((n, j) => `${n}: ${L.fmt(d.v[j])}`).join('\n')] });
  });
  for (let j = 0; j < m; j++) {
    k.line(X(j), y0, X(j), y1, { c: 'axis', w: 3 * u });
    k.text(X(j), P.y + (j % 2 && m > 4 ? T * 1.25 : 0), k.fit(r.valNames[j], ((P.w - pad * 2) / (m - 1)) * (m > 4 ? 1.8 : 0.95), T, 600), { al: 'c', b: 't', w: 600, c: 'fg' });
    k.text(X(j), y0 - T * 0.3, L.fmt(dom[j][1]), { al: 'c', b: 'b' });
    k.text(X(j), y1 + T * 0.4, L.fmt(dom[j][0]), { al: 'c', b: 't' });
  }
  if (colored) L.legend = r.groupNames.map((n, i) => ({ name: n, c: i }));
}

// ---- distribuição ----------------------------------------------------------------
/** Grupos de valores: pelo grupo, por várias colunas, ou tudo junto. */
function heaps(L, most = 14) {
  const r = rawOf(L.table, L.fo());
  if (!r.valNames.length) return null;
  let list;
  if (r.groupNames.length > 1) list = r.groupNames.map((g) => ({ name: g, v: r.list.filter((d) => d.group === g && d.v[0] != null).map((d) => ({ v: d.v[0], n: d.name })) }));
  else if (r.valNames.length > 1 && r.list.length > 4 && L.o.apart) list = r.valNames.map((n, j) => ({ name: n, v: r.list.filter((d) => d.v[j] != null).map((d) => ({ v: d.v[j], n: d.name })) }));
  else list = [{ name: r.valNames[0], v: r.list.filter((d) => d.v[0] != null).map((d) => ({ v: d.v[0], n: d.name })) }];
  list = list.filter((h) => h.v.length).sort((a, b) => (r.groupNames.length > 1 ? b.v.length - a.v.length : 0)).slice(0, most);
  return list.length ? { list, dom: span(list.flatMap((h) => h.v.map((d) => d.v)), false), valName: r.valNames[0] } : null;
}
const quant = (s, q) => {
  const p = (s.length - 1) * q;
  const i = Math.floor(p);
  return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (p - i);
};
/** Densidade suave de uma lista de valores em n pontos do intervalo. */
export function density(v, lo, hi, n = 80, soft = 1) {
  const s = [...v].sort((a, b) => a - b);
  const mean = sum(s) / s.length;
  const sd = Math.sqrt(sum(s.map((x) => (x - mean) ** 2)) / s.length);
  const iqr = (quant(s, 0.75) - quant(s, 0.25)) / 1.34;
  const h = Math.max(0.9 * (Math.min(sd, iqr || sd) || sd) * s.length ** -0.2 * soft, (hi - lo) / 200);
  const step = Math.max(1, Math.floor(s.length / 1500));
  return Array.from({ length: n }, (_, i) => {
    const x = lo + ((hi - lo) * i) / (n - 1);
    let t = 0;
    for (let j = 0; j < s.length; j += step) t += Math.exp(-0.5 * ((x - s[j]) / h) ** 2);
    return (t * step) / (s.length * h * Math.sqrt(TAU));
  });
}

function histogram(L) {
  const r = rawOf(L.table, { ...L.fo(), most: 20000 });
  if (!r.valNames.length) return L.no('num');
  const k = kit(L);
  const { T, P } = k;
  const v = r.list.map((d) => d.v[0]).filter((x) => x != null);
  const [lo, hi] = span(v, false);
  const whole = v.every(Number.isInteger) && hi - lo < 80;
  let w = ticks(lo, hi, L.o.bins || clamp(Math.ceil(Math.log2(v.length) + 2), 5, 24));
  let size = w.length > 1 ? w[1] - w[0] : 1;
  if (whole) size = Math.max(1, Math.round(size));
  const from = Math.floor(lo / size) * size;
  const n = Math.max(1, Math.floor((hi - from) / size + 1e-9) + 1);
  const bins = Array.from({ length: n }, () => []);
  r.list.forEach((d) => d.v[0] != null && bins[clamp(Math.floor((d.v[0] - from) / size + 1e-9), 0, n - 1)].push(d));
  const split = r.groupNames.length > 1 && r.groupNames.length <= 8 && L.o.colorBy !== 'one' && L.o.colorBy !== 'value';
  const top = maxOf(bins.map((b) => b.length));
  const left = k.axisRoom(0, top);
  const box = { x0: P.x + left, x1: P.x + P.w, y0: P.y + (L.o.values ? T * 1.4 : 0), y1: P.y + P.h - T * 3.1 };
  const Y = k.vScale(0, top, box);
  const step1 = (box.x1 - box.x0) / n;
  bins.forEach((b, i) => {
    const label = size === 1 && whole ? L.fmt(from + i) : `${L.fmt(from + i * size)} – ${L.fmt(from + (i + 1) * size)}`;
    const x = box.x0 + i * step1 + (step1 * L.o.gap) / 4;
    const bw = step1 * (1 - L.o.gap / 2);
    let y = 0;
    const parts = split ? r.groupNames.map((g, c) => [b.filter((d) => d.group === g).length, c, g]) : [[b.length, L.o.colorBy === 'one' ? 0 : step(L, b.length, 0, top), '']];
    for (const [c, ci, g] of parts) {
      if (!c) continue;
      L.push({ k: 'rect', x, y: Y(y + c), w: bw, h: Y(y) - Y(y + c), c: ci, from: 'b', cap: 't', stack: split, o: wait(i, n), tip: [label, g, L.fmt(c)] });
      y += c;
    }
    if (L.o.values && b.length && k.wide(L.fmt(b.length), T, 700) < step1) k.text(x + bw / 2, Y(b.length) - T * 0.3, L.fmt(b.length), { al: 'c', b: 'b', w: 700, c: 'fg' });
  });
  k.names(Array.from({ length: n }, (_, i) => L.fmt(from + i * size)), (i) => (size === 1 && whole ? box.x0 + (i + 0.5) * step1 : box.x0 + i * step1), box.y1 + T * 0.6, step1);
  k.text(box.x1, P.y + P.h, r.valNames[0], { al: 'r', b: 'b', c: 'fg', w: 600 });
  if (split) L.legend = r.groupNames.map((g, i) => ({ name: g, c: i }));
}

function spread(L, kind) {
  const q = heaps(L, kind === 'ridge' ? 24 : 14);
  if (!q) return L.no('num');
  const k = kit(L);
  const { T, u, P } = k;
  const n = q.list.length;
  const [a, b] = q.dom;
  const p = (b - a) * 0.04;
  const [lo, hi] = [a - p, b + p];
  const left = n > 1 ? Math.min(P.w * 0.3, maxOf(q.list.map((h) => k.wide(h.name, T, 700))) + T * 0.9) : T;
  const [x0, x1, y1] = [P.x + left, P.x + P.w - T * 0.5, P.y + P.h - T * 3.1];
  const X = (v) => x0 + ((v - lo) / (hi - lo)) * (x1 - x0);
  for (const t of ticks(lo, hi, clamp(Math.round((x1 - x0) / (T * 6)), 2, 7))) (L.o.axis && k.line(X(t), P.y, X(t), y1), k.text(X(t), y1 + T * 0.5, L.tick(t), { al: 'c', b: 't' }));
  k.text(x1, P.y + P.h, q.valName, { al: 'r', b: 'b', c: 'fg', w: 600 });
  const h = (y1 - P.y) / (kind === 'ridge' ? n + 0.9 : n);
  const M = 90;
  const dens = kind === 'ridge' || kind === 'violin' ? q.list.map((g) => density(g.v.map((d) => d.v), lo, hi, M, L.o.soft)) : null;
  const top = dens ? maxOf(dens.flat()) : 1;
  q.list.forEach((g, i) => {
    const mid = kind === 'ridge' ? P.y + (i + 1.9) * h : P.y + (i + 0.5) * h;
    const s = g.v.map((d) => d.v).sort((x, y) => x - y);
    const Q = [0.25, 0.5, 0.75].map((t) => quant(s, t));
    const tip = [g.name, L.lang === 'pt' ? `${L.fmt(s.length)} valores` : `${L.fmt(s.length)} values`, `${L.lang === 'pt' ? 'Metade fica entre' : 'Half sit between'} ${L.fmt(Q[0])} ${L.lang === 'pt' ? 'e' : 'and'} ${L.fmt(Q[2])}\n${L.lang === 'pt' ? 'Mediana' : 'Median'}: ${L.fmt(Q[1])}`];
    if (n > 1) k.text(P.x + left - T * 0.7, kind === 'ridge' ? mid - T * 0.5 : mid, k.fit(g.name, left - T * 0.8, T, 700), { al: 'r', b: 'm', w: 700, c: 'fg' });
    if (kind === 'ridge') {
      const e = dens[i].map((d, j) => [X(lo + ((hi - lo) * j) / (M - 1)), mid - (d / top) * h * (1.1 + L.o.overlap)]);
      L.push({ k: 'poly', p: [[x0, mid], ...e, [x1, mid]], c: i, from: 'b', o: wait(i, n), back: true, tip });
    } else if (kind === 'violin') {
      const half = (h * (1 - L.o.gap)) / 2;
      const e = dens[i].map((d, j) => [X(lo + ((hi - lo) * j) / (M - 1)), (d / maxOf(dens[i])) * half]);
      L.push({ k: 'poly', p: [...e.map(([x, d]) => [x, mid - d]), ...e.reverse().map(([x, d]) => [x, mid + d])], c: i, from: 'c', cx: X(Q[1]), cy: mid, o: wait(i, n), tip });
      L.push({ k: 'rect', x: X(Q[0]) - 6 * u, y: mid - 12 * u, w: X(Q[2]) - X(Q[0]) + 12 * u, h: 24 * u, c: i, solid: true });
      L.push({ k: 'dot', x: X(Q[1]), y: mid, r: 17 * u, c: i, solid: true });
      L.push({ k: 'rect', x: X(Q[0]), y: mid - 5 * u, w: X(Q[2]) - X(Q[0]), h: 10 * u, c: 'bg', solid: true });
      L.push({ k: 'dot', x: X(Q[1]), y: mid, r: 11 * u, c: 'bg', solid: true });
    } else if (kind === 'box') {
      const iqr = Q[2] - Q[0];
      const [wa, wb] = [s.find((v) => v >= Q[0] - 1.5 * iqr), s.findLast((v) => v <= Q[2] + 1.5 * iqr)];
      const t = Math.min(h * (1 - L.o.gap), 130 * u);
      L.push({ k: 'line', p: [[X(wa), mid], [X(wb), mid]], w: 5 * u, c: i, o: wait(i, n) });
      for (const v of [wa, wb]) L.push({ k: 'line', p: [[X(v), mid - t * 0.25], [X(v), mid + t * 0.25]], w: 5 * u, c: i });
      L.push({ k: 'rect', x: X(Q[0]), y: mid - t / 2, w: Math.max(3 * u, X(Q[2]) - X(Q[0])), h: t, c: i, from: 'c', block: true, o: wait(i, n), tip });
      L.push({ k: 'rect', x: X(Q[1]) - 11 * u, y: mid - t / 2, w: 22 * u, h: t, c: i, solid: true });
      L.push({ k: 'rect', x: X(Q[1]) - 4 * u, y: mid - t / 2, w: 8 * u, h: t, c: 'bg', solid: true });
      const far = g.v.filter((d) => d.v < wa || d.v > wb).slice(0, 300);
      far.forEach((d) => L.push({ k: 'dot', x: X(d.v), y: mid, r: 6 * u, c: i, solid: true, tip: [d.n, g.name, L.fmt(d.v)] }));
    } else {
      // enxame: cada registro é um ponto, empilhado sem encostar
      const list = g.v.length > 2500 / n ? g.v.filter((_, j) => j % Math.ceil(g.v.length / (2500 / n)) === 0) : g.v;
      const sorted = [...list].sort((x, y) => x.v - y.v);
      let r = clamp(Math.sqrt(((x1 - x0) * h * 0.28) / list.length / Math.PI), 1.6 * u, 26 * u) * L.o.weight;
      const half = h * 0.48;
      const put = () => {
        const done = [];
        let over = 0;
        for (const d of sorted) {
          const x = X(d.v);
          // estão em ordem: só os últimos podem encostar
          const near = [];
          for (let i2 = done.length - 1; i2 >= 0 && x - done[i2].x < r * 2.02; i2--) near.push(done[i2]);
          const tries = [0, ...near.flatMap((c) => {
            const e = Math.sqrt(Math.max(0, (r * 2.04) ** 2 - (c.x - x) ** 2));
            return [c.y + e, c.y - e];
          })].sort((p1, p2) => Math.abs(p1) - Math.abs(p2));
          const y = tries.find((t) => near.every((c) => (c.x - x) ** 2 + (c.y - t) ** 2 >= (r * 2) ** 2 - 0.01)) ?? 0;
          over = Math.max(over, Math.abs(y) + r);
          done.push({ x, y, d });
        }
        return { done, over };
      };
      let z = put();
      for (let t = 0; t < 6 && z.over > half; t++) (r *= Math.max(0.5, Math.sqrt(half / z.over) * 0.98)), (z = put());
      if (r < 3.4 * u) {
        // valores que se repetem demais: pilhas arrumadas, várias por valor
        const kinds = [...new Set(sorted.map((d) => d.v))];
        const slot = kinds.length < sorted.length / 3 ? Math.min((x1 - x0) / 6, minOf(kinds.slice(1).map((v, j) => X(v) - X(kinds[j])))) * 0.86 : (x1 - x0) / 70;
        const piles = new Map();
        for (const d of sorted) {
          const x = kinds.length < sorted.length / 3 ? X(d.v) : x0 + (Math.floor((X(d.v) - x0) / slot) + 0.5) * slot;
          (piles.get(x) || piles.set(x, []).get(x)).push(d);
        }
        const most = maxOf([...piles.values()].map((p2) => p2.length));
        let across = 1;
        while (across < 60 && Math.ceil(most / across) * (slot / across) > half * 2) across++;
        r = Math.min(slot / across, (half * 2) / Math.ceil(most / across)) / 2;
        z = { done: [...piles].flatMap(([x, p2]) => p2.map((d, j) => {
          const [cx, cy] = [j % across, Math.floor(j / across)];
          const wd = Math.min(across, p2.length);
          return { x: x + (cx - (wd - 1) / 2) * r * 2, y: (cy - (Math.ceil(p2.length / across) - 1) / 2) * r * 2, d };
        })) };
      }
      z.done.forEach((c, j) => L.push({ k: 'dot', x: c.x, y: mid + c.y, r: r * 0.94, hit: Math.max(r, 9 * u), c: L.o.colorBy === 'value' ? step(L, c.d.v, a, b) : i, o: wait(j, z.done.length), tip: [c.d.n, n > 1 ? g.name : '', L.fmt(c.d.v)] }));
    }
  });
}

function pyramid(L) {
  const f = L.frame({ wide: 60, sort: L.o.sort === 'auto' ? 'none' : undefined, most: 60 });
  if (f.series.length < 2) return L.no('two');
  const k = kit(L);
  const { T, P } = k;
  const [A, B] = f.series;
  const top = maxOf([...A.vals, ...B.vals].map((v) => Math.abs(v || 0))) || 1;
  const n = f.names.length;
  const mid = Math.min(P.w * 0.26, maxOf(f.names.map((t) => k.wide(t, T, 600))) + T * 1.4);
  const h = (P.h - T * 1.8) / n;
  const vw = L.o.values && h > T ? k.wide(L.fmt(top), T, 700) + T * 0.8 : 0;
  const w = (P.w - mid) / 2 - vw;
  const cx = P.x + P.w / 2;
  const each = k.every(f.names, h, false);
  k.text(cx - mid / 2, P.y, A.name, { al: 'r', b: 't', w: 700, c: 'fg' });
  k.text(cx + mid / 2, P.y, B.name, { b: 't', w: 700, c: 'fg' });
  f.names.forEach((name, i) => {
    const y = P.y + T * 1.8 + i * h + (h * L.o.gap) / 2;
    const t = h * (1 - L.o.gap);
    if (i % each === 0) k.text(cx, y + t / 2, k.fit(name, mid - T, T, 600), { al: 'c', b: 'm', w: 600, c: 'fg' });
    [A, B].forEach((s, j) => {
      const v = Math.abs(s.vals[i] || 0);
      const e = (v / top) * w;
      const x = j ? cx + mid / 2 : cx - mid / 2 - e;
      L.push({ k: 'rect', x, y, w: Math.max(1, e), h: t, c: j, from: j ? 'l' : 'r', cap: j ? 'r' : 'l', o: wait(i, n), tip: [name, s.name, L.fmt(s.vals[i])] });
      if (vw) k.text(j ? x + e + T * 0.4 : x - T * 0.4, y + t / 2, L.fmt(s.vals[i]), { al: j ? 'l' : 'r', b: 'm', w: 700, c: 'fg' });
    });
  });
}

// ---- conjuntos, número, mapa ---------------------------------------------------
function venn(L) {
  const S = setsOf(L.table, L.fo());
  if (!S) return L.no('sets');
  const k = kit(L);
  const { T, P } = k;
  const R = S.map((s) => Math.sqrt(s.has.size / Math.PI));
  const both = (i, j) => [...S[i].has].filter((x) => S[j].has.has(x)).length;
  // distância que dá a área certa em comum
  const lens = (r, q, d) => {
    if (d >= r + q) return 0;
    if (d <= Math.abs(r - q)) return Math.PI * Math.min(r, q) ** 2;
    const a = Math.acos((d * d + r * r - q * q) / (2 * d * r));
    const b = Math.acos((d * d + q * q - r * r) / (2 * d * q));
    return r * r * (a - Math.sin(2 * a) / 2) + q * q * (b - Math.sin(2 * b) / 2);
  };
  const dist = (i, j) => {
    const want = both(i, j);
    let [a, b] = [0, R[i] + R[j]];
    if (!want) return b * 1.03;
    for (let t = 0; t < 40; t++) lens(R[i], R[j], (a + b) / 2) > want ? (a = (a + b) / 2) : (b = (a + b) / 2);
    return (a + b) / 2;
  };
  const d01 = dist(0, 1);
  const C = [{ x: 0, y: 0 }, { x: d01, y: 0 }];
  if (S[2]) {
    const [p, q] = [dist(0, 2), dist(1, 2)];
    const x = clamp((p * p - q * q + d01 * d01) / (2 * d01 || 1), -p, p);
    C.push({ x, y: Math.sqrt(Math.max(0, p * p - x * x)) });
  }
  const go = ((L.o.spin || 0) / 180) * Math.PI;
  if (go) C.forEach((c) => ([c.x, c.y] = [c.x * Math.cos(go) - c.y * Math.sin(go), c.x * Math.sin(go) + c.y * Math.cos(go)]));
  const b = C.reduce((a, c, i) => [Math.min(a[0], c.x - R[i]), Math.min(a[1], c.y - R[i]), Math.max(a[2], c.x + R[i]), Math.max(a[3], c.y + R[i])], [1e9, 1e9, -1e9, -1e9]);
  const m = Math.min((P.w - T * 8) / (b[2] - b[0]), (P.h - T * 4) / (b[3] - b[1])) * (L.o.weight ?? 1);
  const ox = P.x + P.w / 2 - ((b[0] + b[2]) / 2) * m;
  const oy = P.y + P.h / 2 - ((b[1] + b[3]) / 2) * m;
  const Z = C.map((c, i) => ({ x: ox + c.x * m, y: oy + c.y * m, r: R[i] * m }));
  const mx = sum(Z.map((z) => z.x)) / Z.length;
  const my = sum(Z.map((z) => z.y)) / Z.length;
  Z.forEach((z, i) => L.push({ k: 'dot', ...z, c: i, see: L.o.sheer ?? 0.7, o: wait(i, Z.length), blend: true, tip: [S[i].name, '', L.fmt(S[i].has.size)] }));
  Z.forEach((z, i) => {
    const up = z.y <= my + 1;
    k.text(clamp(z.x + (z.x - mx) * 0.35, P.x + T * 3, P.x + P.w - T * 3), up ? z.y - z.r - T * 0.5 : z.y + z.r + T * 0.5, S[i].name, { s: T * 1.3, al: 'c', b: up ? 'b' : 't', w: 700, c: 'fg' });
  });
  // o número de cada pedaço, no meio do pedaço
  const parts = new Map();
  const [gx, gy] = [P.w / 90, P.h / 90];
  for (let x = P.x; x < P.x + P.w; x += gx) for (let y = P.y; y < P.y + P.h; y += gy) {
    const key = Z.map((z) => ((x - z.x) ** 2 + (y - z.y) ** 2 < z.r ** 2 ? 1 : 0)).join('');
    if (!key.includes('1')) continue;
    const q = parts.get(key) || parts.set(key, []).get(key);
    q.push([x, y]);
  }
  const all = new Set(S.flatMap((s) => [...s.has]));
  for (const [key, pts] of parts) {
    const n = [...all].filter((x) => S.every((s, i) => s.has.has(x) === (key[i] === '1'))).length;
    const [ax, ay] = [sum(pts.map((p) => p[0])) / pts.length, sum(pts.map((p) => p[1])) / pts.length];
    // o centro pode cair fora (meia-lua): fica com o ponto mais longe das bordas
    const deep = pts.map((p) => [Math.min(...Z.map((z) => Math.abs(Math.hypot(p[0] - z.x, p[1] - z.y) - z.r))) - Math.hypot(p[0] - ax, p[1] - ay) * 0.15, p]).sort((x, y) => y[0] - x[0])[0];
    if (deep && Math.min(...Z.map((z) => Math.abs(Math.hypot(deep[1][0] - z.x, deep[1][1] - z.y) - z.r))) > T * 0.6) k.text(...deep[1], L.fmt(n), { s: T * (L.o.tall ?? 1) * (key.match(/1/g).length > 1 ? 1.2 : 1.7), al: 'c', b: 'm', w: 700, plate: true, c: 'fg' });
  }
}

function bigNumber(L) {
  const f = L.frame({ wide: 1, most: 3, sort: L.o.sort === 'auto' ? 'down' : undefined });
  const k = kit(L);
  const { T, P } = k;
  const all = L.frame({ wide: 1 });
  const total = L.o.agg === 'mean' ? sum(all.series[0].vals) / all.names.length : sum(all.series[0].vals);
  const v = f.series[0].vals;
  const n = v.length;
  const top = L.fmt(v[0]);
  const s = Math.min(P.h * 0.5, (P.w / k.wide(top, 100, 700)) * 100) * (L.o.weight ?? 1);
  k.text(P.x - s * 0.04, P.y, top, { s, b: 't', w: 700, c: 'fg', big: true });
  k.text(P.x, P.y + s * 1.0, f.names[0], { s: T * 1.9, b: 't', w: 600, c: 'fg' });
  const y = P.y + s + T * 3.4;
  const h0 = Math.max(T, P.y + P.h - y);
  const h = Math.max(T * 1.8, T * 1.8 + (h0 - T * 1.8) * (L.o.tall ?? 1));
  const share = clamp((v[0] || 0) / (total || 1), 0, 1);
  L.push({ k: 'rect', x: P.x, y, w: P.w, h: h - T * 1.8, c: 'grid', solid: true });
  L.push({ k: 'rect', x: P.x, y, w: P.w * share, h: h - T * 1.8, c: 0, from: 'l', block: true, tip: [f.names[0], '', top] });
  if (L.o.agg !== 'mean' && n) k.text(P.x, y + h, L.lang === 'pt' ? `${L.pct(share)} de ${L.fmt(total)}` : `${L.pct(share)} of ${L.fmt(total)}`, { b: 'b' });
}

function rings(L) {
  // progresso: um anel por nome, a parte de cada um no total ou no máximo
  const f = L.frame({ wide: 1, most: 12 });
  const k = kit(L);
  const { T, P } = k;
  const v = f.series[0].vals.map((x) => Math.max(0, x || 0));
  const max = L.o.goal > 0 ? L.o.goal : maxOf(v) <= 1 ? 1 : maxOf(v) <= 100 ? 100 : sum(v);
  const n = v.length;
  let best = { s: 0 };
  for (let c = 1; c <= n; c++) {
    const s = Math.min(P.w / c, P.h / Math.ceil(n / c) - T * 1.9);
    if (s > best.s) best = { s, c };
  }
  const rows = Math.ceil(n / best.c);
  const ch = P.h / rows;
  v.forEach((x, i) => {
    const row = Math.floor(i / best.c);
    const inRow = Math.min(best.c, n - row * best.c);
    const cw = P.w / inRow;
    const [cx, cy] = [P.x + ((i % best.c) + 0.5) * cw, P.y + row * ch + (ch - T * 1.6) / 2];
    const R = best.s * 0.46;
    const q = clamp(x / (max || 1), 0, 1);
    L.push({ k: 'arc', x: cx, y: cy, r0: R * L.o.hole, r1: R, a0: 0, a1: TAU, c: 'grid', solid: true });
    L.push({ k: 'arc', x: cx, y: cy, r0: R * L.o.hole, r1: R, a0: 0, a1: q * TAU, c: i, o: wait(i, n), tip: [f.names[i], '', `${L.fmt(x)} (${L.pct(q)})`] });
    if (L.o.hole > 0.4) k.text(cx, cy, L.pct(q), { s: R * L.o.hole * 0.55, al: 'c', b: 'm', w: 700, c: 'fg' });
    k.text(cx, cy + R + T * 0.6, k.fit(f.names[i], cw - T, T, 600), { al: 'c', b: 't', w: 600, c: 'fg' });
  });
}

function map(L) {
  const q = placesOf(L.table, L.fo());
  if (!q) return L.no('places');
  const k = kit(L);
  const { T, P } = k;
  const [mx, my] = [maxOf(q.cells.map((c) => c.x)), maxOf(q.cells.map((c) => c.y))];
  const [nx, ny] = [minOf(q.cells.map((c) => c.x)), minOf(q.cells.map((c) => c.y))];
  const s = Math.min(P.w / (mx - nx + 1), P.h / (my - ny + 1));
  const [ox, oy] = [P.x + (P.w - s * (mx - nx + 1)) / 2, P.y + (P.h - s * (my - ny + 1)) / 2];
  const v = q.cells.map((c) => c.v).filter((x) => x != null);
  const [lo, hi] = span(v, false);
  // muito desigual (São Paulo e Roraima): a cor segue a posição, não o valor cru
  const sorted = [...v].sort((a, b) => a - b);
  const pos = (x) => (sorted.length > 1 ? sorted.indexOf(x) / (sorted.length - 1) : 1);
  const colored = L.o.colorBy === 'group' && q.groupNames.length > 1;
  const g = s * L.o.gap * 0.25;
  q.cells.forEach((c, i) => {
    const [x, y] = [ox + (c.x - nx) * s, oy + (c.y - ny) * s];
    const z = clamp((c.x + c.y) / (mx + my), 0, 1);
    if (c.v == null) return L.push({ k: 'rect', x: x + g, y: y + g, w: s - g * 2, h: s - g * 2, c: 'grid', solid: true, tip: [c.name, '', '–'] });
    const ci = colored ? q.groupNames.indexOf(c.group) : L.o.colorBy === 'one' ? 0 : L.ramp[clamp(Math.floor(pos(c.v) * L.ramp.length), 0, L.ramp.length - 1)];
    L.push({ k: 'rect', x: x + g, y: y + g, w: s - g * 2, h: s - g * 2, c: ci, o: z, block: true, from: 'c', tip: [c.name, c.group, L.fmt(c.v)] });
    const t = Math.min(T * 1.8, s * 0.27);
    k.text(x + s * 0.5, y + s * 0.5, c.id, { s: t, al: 'c', b: 'm', w: 700, on: ci, o: z });
  });
  if (colored) L.legend = q.groupNames.map((n, i) => ({ name: n, c: i }));
  else scaleLegend(L, lo, hi);
}

// ---- só no Kata -------------------------------------------------------------------
/** Encaixa n peças quadradas no espaço, da esquerda pra direita. */
function grid(P, n) {
  let best = { s: 0 };
  for (let c = 1; c <= n; c++) {
    const s = Math.min(P.w / c, P.h / Math.ceil(n / c));
    if (s > best.s) best = { s, c };
    else if (P.w / c < best.s) break;
  }
  const r = Math.ceil(n / best.c);
  return { ...best, r, x: P.x + (P.w - best.c * best.s) / 2, y: P.y + (P.h - r * best.s) / 2 };
}
function tiles(L) {
  // uma peça por registro: forma pelo grupo, cor pelo valor, giro pela ordem
  const r = rawOf(L.table, { ...L.fo(), most: 12000 });
  const k = kit(L);
  const { P } = k;
  let list = r.list.filter((d) => !r.valNames.length || d.v[0] != null);
  if (!list.length) return L.no('num');
  if (L.o.sort === 'down') list = [...list].sort((a, b) => b.v[0] - a.v[0]);
  if (L.o.sort === 'up') list = [...list].sort((a, b) => a.v[0] - b.v[0]);
  const [lo, hi] = span(list.map((d) => d.v[0]), false);
  const g = grid(P, list.length);
  const sorted = [...new Set(list.map((d) => d.v[0]))].sort((a, b) => a - b);
  const rank = new Map(sorted.map((v, i) => [v, sorted.length > 1 ? i / (sorted.length - 1) : 1]));
  const byGroup = r.groupNames.length > 1;
  list.forEach((d, i) => {
    const q = rank.get(d.v[0]) ?? 1;
    const c = L.o.colorBy === 'one' ? 0 : L.o.colorBy === 'group' && byGroup ? r.groupNames.indexOf(d.group) : L.ramp[clamp(Math.floor(q * L.ramp.length), 0, L.ramp.length - 1)];
    L.push({ k: 'tile', x: g.x + (i % g.c) * g.s, y: g.y + Math.floor(i / g.c) * g.s, s: g.s, c, shape: byGroup ? r.groupNames.indexOf(d.group) : Math.floor(q * 5.99), turn: Math.floor(q * 3.99), ground: L.o.ground, part: 1, art: true, o: i / list.length, tip: [d.name, byGroup ? d.group : '', L.fmt(d.v[0])] });
  });
  if (L.o.colorBy === 'group' && byGroup) L.legend = r.groupNames.map((n, i) => ({ name: n, c: i }));
  else scaleLegend(L, lo, hi);
}
function mesh(L) {
  // malha: muitos valores, a forma cresce com o número
  const f = L.frame({ wide: 1, sort: L.o.sort === 'auto' ? 'none' : undefined, most: 12000 });
  const k = kit(L);
  const v = f.series[0].vals;
  const n = v.length;
  const [lo, hi] = span(v, false);
  const g = grid(k.P, n);
  v.forEach((x, i) => x != null && L.push({ k: 'cell', x: g.x + (i % g.c) * g.s, y: g.y + Math.floor(i / g.c) * g.s, s: g.s, v: (x - lo) / (hi - lo), c: L.o.colorBy === 'one' ? 0 : L.o.colorBy === 'group' && f.groups ? f.groupNames.indexOf(f.groups[i]) : step(L, x, lo, hi), o: i / n, tip: [f.dated ? L.day(f.names[i], true) : f.names[i], f.groups?.[i] || '', L.fmt(x)] }));
  if (L.o.colorBy === 'group' && f.groups) L.legend = f.groupNames.map((q, i) => ({ name: q, c: i }));
  else scaleLegend(L, lo, hi);
}
/** Curvas de nível: laços fechados de tudo que passa de t numa grade. */
export function contour(at, w, h, t) {
  const val = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1e9 : at[y * w + x]);
  const segs = new Map();
  const cross = (a, b) => clamp((t - a) / (b - a || 1e-9), 0, 1);
  const key = (p) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
  const add = (p, q) => segs.set(key(p), [...(segs.get(key(p)) || []), { p, q }]);
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const [a, b, c, d] = [val(x, y), val(x + 1, y), val(x + 1, y + 1), val(x, y + 1)];
    const code = (a > t ? 8 : 0) | (b > t ? 4 : 0) | (c > t ? 2 : 0) | (d > t ? 1 : 0);
    if (!code || code === 15) continue;
    const in01 = (v) => clamp(v, 0, 1);
    const N = [x + in01(cross(a, b)), y];
    const E = [x + 1, y + in01(cross(b, c))];
    const S = [x + in01(cross(d, c)), y + 1];
    const W = [x, y + in01(cross(a, d))];
    // sempre com o lado alto à direita: os pedaços se emendam sozinhos
    const go = { 1: [[S, W]], 2: [[E, S]], 3: [[E, W]], 4: [[N, E]], 5: (a + b + c + d) / 4 > t ? [[N, W], [S, E]] : [[N, E], [S, W]], 6: [[N, S]], 7: [[N, W]], 8: [[W, N]], 9: [[S, N]], 10: (a + b + c + d) / 4 > t ? [[W, S], [E, N]] : [[W, N], [E, S]], 11: [[E, N]], 12: [[W, E]], 13: [[S, E]], 14: [[W, S]] }[code];
    for (const [p, q] of go) add(p, q);
  }
  const loops = [];
  while (segs.size) {
    const first = segs.keys().next().value;
    const loop = [];
    let at2 = first;
    while (segs.has(at2)) {
      const l = segs.get(at2);
      const s = l.pop();
      if (!l.length) segs.delete(at2);
      loop.push([clamp(s.p[0], 0, w - 1), clamp(s.p[1], 0, h - 1)]);
      at2 = key(s.q);
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}
function relief(L) {
  const k = kit(L);
  const { T, P } = k;
  const G = 72;
  let at;
  let lo;
  let hi;
  let dims;
  const f = L.many() > 2 && L.table.rows.length > 2 ? L.frame({ wide: 60, sort: 'none', most: 60 }) : null;
  if (f && f.series.length > 2 && f.names.length > 2 && L.table.rows.length <= 80) {
    // tabela de números: a altura é o próprio valor
    const [m, n] = [f.series.length, f.names.length];
    const M = f.series.map((s) => s.vals);
    [lo, hi] = span(M.flat(), false);
    const [w, h] = [G, Math.round((G * P.h) / P.w)];
    const cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const g = (x, y) => M[clamp(x, 0, m - 1)][clamp(y, 0, n - 1)] ?? lo;
    at = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [fx, fy] = [(x / (w - 1)) * (m - 1), (y / (h - 1)) * (n - 1)];
      const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
      const row = (j) => cub(g(ix - 1, j), g(ix, j), g(ix + 1, j), g(ix + 2, j), fx - ix);
      at[y * w + x] = clamp(cub(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), fy - iy), lo, hi);
    }
    dims = [w, h, f];
  } else {
    // pontos: a altura é quantos se juntam ali
    const r = rawOf(L.table, { ...L.fo(), most: 3000 });
    if (r.valNames.length < 2) return L.no('twoNums');
    const pts = r.list.filter((d) => d.v[0] != null && d.v[1] != null);
    const log = [0, 1].map((j) => ((v) => minOf(v) > 0 && maxOf(v) / minOf(v) > 200)(pts.map((d) => d.v[j])));
    const V = (d, j) => (log[j] ? Math.log10(d.v[j]) : d.v[j]);
    const [dx, dy] = [0, 1].map((j) => span(pts.map((d) => V(d, j)), false));
    const [w, h] = [G, Math.round((G * P.h) / P.w)];
    at = new Float32Array(w * h);
    const s = (G / 9) * clamp((40 / pts.length) ** 0.2, 0.5, 1.4) * L.o.soft;
    for (const d of pts) {
      const [px, py] = [(0.12 + 0.76 * ((V(d, 0) - dx[0]) / (dx[1] - dx[0]))) * w, (0.88 - 0.76 * ((V(d, 1) - dy[0]) / (dy[1] - dy[0]))) * h];
      const e = Math.ceil(s * 3);
      for (let y = Math.max(0, Math.floor(py - e)); y < Math.min(h, py + e); y++) for (let x = Math.max(0, Math.floor(px - e)); x < Math.min(w, px + e); x++) at[y * w + x] += Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * s * s));
    }
    lo = 0;
    hi = maxOf([...at]);
    dims = [w, h, null];
  }
  const [w, h, fr] = dims;
  const left = fr && L.o.axis ? Math.min(P.w * 0.2, maxOf(fr.names.map((t) => k.wide(t))) + T * 0.7) : 0;
  const low = fr && L.o.axis ? T * 1.8 : 0;
  const [X, Y] = [(x) => P.x + left + (x / (w - 1)) * (P.w - left), (y) => P.y + (y / (h - 1)) * (P.h - low)];
  const n = L.o.levels;
  L.push({ k: 'rect', x: X(0), y: Y(0), w: P.w - left, h: P.h - low, c: L.ramp[0], from: 'c', flat0: true, band: 0, tip: [L.lang === 'pt' ? 'Mais baixo' : 'Lowest', '', L.fmt(lo)] });
  for (let i = 1; i < n; i++) {
    const t = lo + ((hi - lo) * i) / n;
    const loops = contour(at, w, h, t).map((l) => l.map(([x, y]) => [X(x), Y(y)]));
    if (loops.length) L.push({ k: 'loops', p: loops, c: L.ramp[i % L.ramp.length], band: i, o: i / n, rim: true, tip: [fr ? '' : L.lang === 'pt' ? 'Mais pontos juntos' : 'More points together', '', fr ? `${L.lang === 'pt' ? 'Acima de' : 'Above'} ${L.fmt(t)}` : L.pct(i / n)] });
  }
  if (fr && L.o.axis) {
    const e = k.every(fr.names, (P.h - low) / Math.max(1, fr.names.length - 1), false);
    fr.names.forEach((t, i) => i % e === 0 && k.text(P.x + left - T * 0.5, clamp(P.y + (i / (fr.names.length - 1)) * (P.h - low), P.y + T * 0.5, P.y + P.h - low - T * 0.5), k.fit(t, left - T * 0.4), { al: 'r', b: 'm' }));
    const m = fr.series.length;
    const q = k.every(fr.series.map((s) => s.name), (P.w - left) / (m - 1));
    fr.series.forEach((s, i) => i % q === 0 && k.text(P.x + left + (i / (m - 1)) * (P.w - left), P.y + P.h, s.name, { al: i === 0 ? 'l' : i > m - 1 - q * 0.5 ? 'r' : 'c', b: 'b' }));
  }
}
function totem(L) {
  // cada nome vira uma figura espelhada: uma faixa por coluna
  const f = L.frame({ wide: 24, most: 12, sort: L.o.sort === 'auto' ? 'none' : undefined });
  const k = kit(L);
  const { T, u, P } = k;
  // meses em linhas e lugares em colunas: vira a tabela
  let [people, rows] = [f.names.map((n, i) => ({ n, v: f.series.map((s) => s.vals[i]) })), f.series.map((s) => s.name)];
  if (f.series.length < f.names.length && f.series.length <= 6 && f.series.length > 1) [people, rows] = [f.series.map((s) => ({ n: s.name, v: s.vals })), f.names];
  if (rows.length < 2) return L.no('two');
  const own = L.o.scale === 'each';
  const g = grid({ x: P.x, y: P.y, w: P.w, h: P.h }, people.length);
  let cols = g.c;
  if (people.length <= 6 && P.w > P.h * 0.8) cols = people.length;
  const nr = Math.ceil(people.length / cols);
  const [cw, ch] = [P.w / cols, P.h / nr];
  const tops = rows.map((_, j) => maxOf(people.map((p) => Math.abs(p.v[j] || 0))) || 1);
  const all = maxOf(tops);
  people.forEach((p, i) => {
    const cx = P.x + ((i % cols) + 0.5) * cw;
    const y0 = P.y + Math.floor(i / cols) * ch;
    const hh = ch - T * 2.4;
    const h = hh / rows.length;
    rows.forEach((name, j) => {
      const v = p.v[j];
      if (v == null) return;
      const w = Math.max(3 * u, (Math.abs(v) / (own ? tops[j] : all)) * cw * 0.46);
      const c = L.o.colorBy === 'item' || L.o.colorBy === 'one' ? (L.o.colorBy === 'one' ? 0 : i) : j;
      L.push({ k: 'rect', x: cx - w, y: y0 + j * h + (h * L.o.gap) / 4, w: w * 2, h: h * (1 - L.o.gap / 2), c, from: 'c', shape: j, mirror: true, o: (j / rows.length + i / people.length) / 2, tip: [p.n, name, L.fmt(v)] });
    });
    k.text(cx, y0 + hh + T * 0.6, k.fit(p.n, cw - T * 0.4, T * 1.1, 700), { s: T * 1.1, al: 'c', b: 't', w: 700, c: 'fg' });
  });
  if (rows.length <= 8 && L.o.colorBy !== 'item' && L.o.colorBy !== 'one') L.legend = rows.map((n, i) => ({ name: n, c: i }));
}

// ---- catálogo -----------------------------------------------------------------------
// sample: o exemplo que mostra melhor (map e sub: como ele entra). use: ajustes
// que fazem sentido nele. set: ajustes de fábrica diferentes.
const REGIONS = { map: { name: 2 }, sub: ['Habitantes por região em 2022', 'People by region in 2022'] };
export const CHARTS = {
  cosmos: { go: swarm.cosmos, sample: 'sun', use: ['form', 'dots', 'density', 'weight', 'sizeLo', 'sizeHi', 'tall', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY', 'focus', 'blur', 'sheer', 'glow'], set: { lean: 48, spin: 20, sizeLo: 1, sizeHi: 1 }, art: true, own3: true, lit: true },
  micro: { go: swarm.micro, sample: 'sun', use: ['dots', 'gap', 'loupes', 'loupeSize', 'zoomIn', 'glow'], set: { gap: 0.1 }, art: true, own3: true, lit: true },
  veils: { go: light.veils, sample: 'cities', use: ['overlap', 'tall', 'trail', 'folds', 'blur', 'sheer', 'glow'], set: { blur: 1 }, art: true, own3: true, lit: true },
  glass: { go: light.glass, sample: 'cities', use: ['cell', 'bend', 'split', 'blur', 'shine', 'glow'], set: { blur: 1 }, art: true, own3: true, lit: true },
  crystal: { go: light.crystal, sample: 'cities', use: ['spin', 'lean', 'tall', 'gap', 'sheer', 'glow', 'orbit', 'top'], set: { spin: 35, lean: 34, gap: 0.12 }, art: true, own3: true, lit: true },
  drops: { go: light.drops, sample: 'states', use: ['bend', 'split', 'tint', 'melt', 'wall', 'cell', 'glow', 'top'], art: true, own3: true, lit: true },
  film: { go: light.film, sample: 'world', use: ['bands', 'rills', 'bend', 'split', 'glow'], art: true, own3: true, lit: true },
  moire: { go: light.moire, sample: 'world', use: ['cell', 'bend', 'split', 'weight', 'wall', 'spin', 'blur'], set: { blur: 0 }, art: true, own3: true, lit: true },
  iris: { go: glow.iris, sample: 'sun', use: ['hole', 'tall', 'bend', 'folds', 'sheer', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY', 'glow'], set: { lean: 90, bend: 0.3 }, art: true, own3: true, lit: true },
  strands: { go: glow.strands, sample: 'sun', use: ['strand', 'tall', 'bend', 'weight', 'sizeLo', 'sizeHi', 'trail', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY', 'blur', 'sheer', 'glow'], set: { lean: 24, blur: 0.6 }, art: true, own3: true, lit: true },
  petals: { go: glow.petals, sample: 'states', use: ['bend', 'weight', 'rills', 'sheer', 'shine', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY', 'glow', 'top'], set: { lean: 90, rills: 18, bend: 0.4 }, art: true, own3: true, lit: true },
  smoke: { go: glow.smoke, sample: 'states', use: ['cell', 'bend', 'blur', 'sheer', 'shine', 'zoom', 'glow', 'top'], set: { blur: 0.7 }, art: true, own3: true, lit: true },
  silk: { go: glow.silk, sample: 'cities', use: ['weight', 'bend', 'folds', 'rills', 'sheer', 'blur', 'glow'], set: { rills: 14, blur: 0.4 }, art: true, own3: true, lit: true },
  chrome: { go: glow.chrome, sample: 'world', use: ['bands', 'bend', 'tall', 'melt', 'split', 'glow'], art: true, own3: true, lit: true },
  range: { go: glow.range, sample: 'world', use: ['wall', 'rills', 'weight', 'tall', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY', 'shine', 'sheer', 'glow'], set: { spin: 32, lean: 32, rills: 18 }, art: true, own3: true, lit: true },
  cells: { go: glow.cells, sample: 'states', use: ['gap', 'bend', 'tint', 'blur', 'cell', 'shine', 'zoom', 'glow', 'top'], set: { gap: 0.15, blur: 0.4 }, art: true, own3: true, lit: true },
  spectra: { go: glow.spectra, sample: 'cities', use: ['weight', 'gap', 'bend', 'split', 'blur', 'glow'], set: { gap: 0.2, blur: 0.4 }, art: true, own3: true, lit: true },
  tunnel: { go: wild.tunnel, sample: 'world', use: ['rills', 'tall', 'gap', 'weight', 'bend', 'blur', 'sheer', 'shine', 'glow', 'spin', 'orbit', 'zoom', 'panX', 'panY'], set: { rills: 14, gap: 0.18, bend: 0.6, blur: 0.2 }, art: true, own3: true, lit: true },
  vortex: { go: wild.vortex, sample: 'world', use: ['rills', 'hole', 'weight', 'bend', 'blur', 'sheer', 'shine', 'glow', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'], set: { rills: 6, hole: 0.36, lean: 62 }, art: true, own3: true, lit: true },
  aurora: { go: wild.aurora, sample: 'cities', use: ['tall', 'rills', 'bend', 'blur', 'sheer', 'shine', 'glow'], set: { rills: 14 }, art: true, own3: true, lit: true },
  holo: { go: wild.holo, sample: 'world', use: ['gap', 'bend', 'rills', 'split', 'shine', 'glow'], set: { gap: 0.06, rills: 8 }, art: true, own3: true, lit: true },
  rain: { go: wild.rain, sample: 'world', use: ['rills', 'tall', 'weight', 'bend', 'blur', 'sheer', 'glow'], set: { rills: 3 }, art: true, own3: true, lit: true },
  plaid: { go: wild.plaid, sample: 'months', use: ['weight', 'bend', 'blur', 'sheer', 'shine'], set: { bend: 0.4, blur: 0.15 }, art: true, own3: true, lit: true },
  papercut: { go: wild.papercut, sample: 'world', use: ['rills', 'tall', 'bend', 'blur', 'sheer', 'shine', 'glow'], set: { rills: 9 }, art: true, own3: true, lit: true },
  facets: { go: wild.facets, sample: 'world', use: ['tall', 'bend', 'weight', 'shine', 'glow', 'spin'], set: { bend: 0.5 }, art: true, own3: true, lit: true },
  drip: { go: wild.drip, sample: 'cities', use: ['tall', 'weight', 'bend', 'sheer', 'shine', 'glow'], art: true, own3: true, lit: true },
  kaleido: { go: wild.kaleido, sample: 'cities', use: ['rills', 'gap', 'weight', 'bend', 'sheer', 'shine', 'glow', 'spin', 'orbit', 'zoom', 'panX', 'panY'], set: { rills: 8, bend: 0.3, gap: 0.8 }, art: true, own3: true, lit: true },
  planet: { go: wild.planet, sample: 'world', use: ['tall', 'rills', 'weight', 'blur', 'shine', 'glow', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'], set: { rills: 0, lean: 18, blur: 1 }, art: true, own3: true, lit: true },
  torus: { go: wild.torus, sample: 'world', use: ['tall', 'weight', 'bend', 'gap', 'sheer', 'shine', 'glow', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'], set: { lean: 42, bend: 0, gap: 0.15 }, art: true, own3: true, lit: true },
  helix: { go: wild.helix, sample: 'states', use: ['rills', 'tall', 'weight', 'bend', 'blur', 'sheer', 'shine', 'glow', 'spin', 'orbit', 'zoom', 'panX', 'panY', 'top'], set: { rills: 3, bend: 0 }, art: true, own3: true, lit: true },
  city: { go: wild.city, sample: 'world', use: ['tall', 'gap', 'weight', 'blur', 'sheer', 'shine', 'glow', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'], set: { spin: 38, lean: 32, gap: 0.3, blur: 1 }, art: true, own3: true, lit: true },
  vinyl: { go: wild.vinyl, sample: 'sun', use: ['rills', 'bend', 'sheer', 'shine', 'glow', 'spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'], set: { rills: 16, lean: 90 }, art: true, own3: true, lit: true },
  harmonic: { go: wild.harmonic, sample: 'states', use: ['rills', 'weight', 'bend', 'gap', 'blur', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { rills: 6, bend: 1, blur: 0.3 }, art: true, own3: true, lit: true },
  ferro: { go: wild.ferro, sample: 'states', use: ['rills', 'tall', 'bend', 'gap', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { rills: 4, tall: 1.3 }, art: true, own3: true, lit: true },
  bokeh: { go: wild.bokeh, sample: 'states', use: ['overlap', 'rills', 'weight', 'split', 'blur', 'sheer', 'shine', 'glow', 'spin', 'zoom', 'panX', 'panY', 'top'], set: { rills: 6, blur: 0.2 }, art: true, own3: true, lit: true },
  gravity: { go: wild.gravity, sample: 'planets', use: ['bend', 'rills', 'weight', 'gap', 'blur', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { rills: 22 }, art: true, own3: true, lit: true },
  soap: { go: wild.soap, sample: 'states', use: ['bands', 'bend', 'split', 'gap', 'sheer', 'shine', 'glow', 'spin', 'zoom', 'panX', 'panY', 'top'], set: { bands: 2 }, art: true, own3: true, lit: true },
  flames: { go: wild.flames, sample: 'cities', use: ['tall', 'weight', 'bend', 'blur', 'sheer', 'shine', 'glow', 'top'], set: { blur: 0.3 }, art: true, own3: true, lit: true },
  bolts: { go: wild.bolts, sample: 'states', use: ['tall', 'rills', 'weight', 'bend', 'blur', 'sheer', 'shine', 'glow', 'top'], set: { rills: 4, sort: 'az' }, art: true, own3: true, lit: true },
  jelly: { go: wild.jelly, sample: 'states', use: ['tall', 'rills', 'weight', 'bend', 'gap', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { rills: 9, top: 24 }, art: true, own3: true, lit: true },
  agate: { go: wild.agate, sample: 'states', use: ['rills', 'weight', 'bend', 'gap', 'blur', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { rills: 22, blur: 0 }, art: true, own3: true, lit: true },
  trunk: { go: wild.trunk, sample: 'world', use: ['hole', 'weight', 'rills', 'bend', 'sheer', 'shine', 'glow', 'spin', 'zoom', 'panX', 'panY'], set: { hole: 0.2, rills: 3 }, art: true, own3: true, lit: true },
  prisma: { go: wild.prisma, sample: 'states', use: ['tall', 'bend', 'weight', 'rills', 'gap', 'blur', 'sheer', 'shine', 'glow', 'spin', 'top'], set: { rills: 6, gap: 0.08, blur: 0.4 }, art: true, own3: true, lit: true },
  lasers: { go: wild.lasers, sample: 'states', use: ['tall', 'weight', 'bend', 'rills', 'blur', 'sheer', 'shine', 'glow', 'spin', 'zoom', 'panX', 'panY', 'top'], set: { rills: 8, bend: 0.3 }, art: true, own3: true, lit: true },
  neon: { go: wild.neon, sample: 'planets', use: ['hole', 'weight', 'blur', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], set: { hole: 0.25 }, art: true, own3: true, lit: true },
  flakes: { go: wild.flakes, sample: 'states', use: ['rills', 'weight', 'bend', 'gap', 'blur', 'sheer', 'shine', 'glow', 'spin', 'zoom', 'panX', 'panY', 'top'], set: { rills: 6, top: 40 }, art: true, own3: true, lit: true },
  vitral: { go: wild.vitral, sample: 'states', use: ['weight', 'bend', 'sheer', 'shine', 'glow', 'zoom', 'panX', 'panY', 'top'], art: true, own3: true, lit: true },
  fans: { go: paper.fans, sample: 'world', use: ['cell', 'rills', 'overlap', 'tall', 'shine', 'pull', 'stretch', 'order'], set: { rills: 9, pull: 0 }, art: true },
  pleats: { go: paper.pleats, sample: 'world', use: ['cell', 'tall', 'bend', 'spin', 'shine', 'weight'], set: { pull: 0 }, art: true },
  pinwheels: { go: paper.pinwheels, sample: 'world', use: ['cell', 'rills', 'weight', 'bend', 'tall', 'spin', 'ground', 'pull', 'stretch', 'order'], set: { rills: 4 }, art: true },
  plait: { go: paper.plait, sample: 'world', use: ['cell', 'weight', 'rills', 'tall', 'shine'], set: { rills: 2, pull: 0 }, art: true },
  torn: { go: paper.torn, sample: 'states', use: ['overlap', 'bend', 'weight', 'tall', 'pull', 'figure', 'figBy', 'figTurn', 'figSize', 'ground', 'order', 'top'], art: true },
  corners: { go: paper.corners, sample: 'world', use: ['cell', 'tall', 'bend', 'shine', 'figure', 'figBy', 'figTurn', 'figSize', 'pull', 'stretch', 'order'], art: true },
  quilling: { go: paper.quilling, sample: 'world', use: ['cell', 'rills', 'weight', 'bend', 'tall', 'shine', 'order', 'top'], set: { rills: 9, pull: 0 }, art: true },
  kirigami: { go: paper.kirigami, sample: 'world', use: ['cell', 'rills', 'tall', 'gap', 'bend', 'shine', 'pull', 'stretch', 'order'], set: { rills: 4, gap: 0.06, pull: 0 }, art: true },
  elastic: { go: living.elastic, sample: 'world', use: ['cell', 'figure', 'figBy', 'figTurn', 'figSize', 'pull', 'stretch', 'order', 'gap'], set: { gap: 0 }, art: true },
  rails: { go: living.rails, sample: 'states', use: ['figure', 'figBy', 'figTurn', 'figSize', 'weight', 'tie', 'order', 'sort', 'top'], art: true },
  gel: { go: living.gel, sample: 'states', use: ['gap', 'weight', 'glow'], art: true },
  orbits: { fill: 'bayer', go: living.orbits, sample: 'planets', use: ['lean', 'spin', 'weight', 'glow', 'sort', 'top'], set: { lean: 62 }, art: true, fills: true },
  tower: { go: living.tower, sample: 'cities', use: ['cell', 'weight', 'lean', 'bend', 'smooth', 'ground', 'top'], set: { tones: 'blend' }, art: true },
  blobs: { fill: 'flat', go: living.blobs, sample: 'states', use: ['levels', 'glow', 'top'], set: { levels: 5 }, art: true, fills: true },
  threads: { go: living.threads, sample: 'world', use: ['bend', 'weight', 'spin'], set: { tones: 'blend' }, art: true },
  bloom: { go: living.bloom, sample: 'world', use: ['hole', 'overlap', 'weight', 'warp', 'spin'], set: { hole: 0.12, tones: 'blend' }, art: true },
  poster: { go: art.poster, sample: 'world', use: ['plan', 'cell', 'glyphs', 'gap', 'smooth', 'ground'], art: true, idle: ['colorBy'] },
  stitch: { go: art.stitchwork, sample: 'world', use: ['cell', 'glyphs', 'weight', 'bend', 'smooth', 'mirror'], set: { weight: 1, bend: 0 }, art: true },
  globe: { go: art.globe, sample: 'world', use: ['cell', 'glyphs', 'spin', 'smooth'], art: true },
  dotrows: { go: art.dotRows, sample: 'moon', use: ['cell', 'glyphs', 'weight', 'gap', 'smooth', 'ground', 'top'], set: { weight: 1, gap: 0.35 }, art: true },
  currents: { go: art.currents, sample: 'world', use: ['cell', 'bend', 'weight'], art: true },
  ribbons: { go: art.ribbons, sample: 'cities', use: ['cell', 'gap', 'top'], art: true },
  weave: { go: art.weave, sample: 'moon', use: ['levels', 'cell', 'weight', 'tall', 'smooth'], set: { levels: 6, weight: 1, tall: 0.5 }, art: true },
  dotring: { go: art.dotRing, sample: 'states', use: ['cell', 'hole', 'top'], set: { hole: 0.42 }, art: true },
  quilt: { go: art.quilt, sample: 'states', use: ['cell', 'top'], art: true },
  circuit: { go: art.circuit, sample: 'cities', use: ['levels', 'weight', 'top'], set: { levels: 9 }, art: true },
  lens: { go: art.lens, sample: 'world', use: ['cell', 'bend', 'glyphs', 'smooth'], art: true },
  capsules: { go: art.capsules, sample: 'moon', use: ['cell', 'weight', 'smooth'], art: true },
  wheel: { go: art.wheel, sample: 'cities', use: ['cell', 'hole', 'tidy'], set: { hole: 0.3 }, art: true },
  beads: { go: art.beads, sample: 'cities', use: ['weight', 'sheer', 'ground'], set: { weight: 1, sheer: 0.86 }, art: true },
  spindle: { go: art.spindle, sample: 'months', use: ['curve', 'zero'], set: { zero: true }, art: true, fills: true },
  burst: { go: art.burst, sample: 'primes', use: ['hole', 'weight', 'spin'], set: { hole: 0.2, weight: 1, spin: 0 }, art: true },
  track: { go: art.track, sample: 'states', use: ['gap', 'sort', 'top'], art: true },
  strips: { go: art.strips, sample: 'cities', use: ['gap', 'top'], art: true, fills: true },
  terrain: { go: more.terrain, sample: 'world', use: ['cell', 'bend', 'weight', 'spin', 'smooth', 'mirror', 'top'], set: { spin: 38, mirror: true, even: false }, art: true, own3: true },
  fan: { go: more.fan, sample: 'world', use: ['gap', 'sort'], set: { gap: 0.5 }, art: true, fills: true },
  partition: { go: more.partition, sample: 'primes', use: ['levels', 'sort'], set: { levels: 9 }, art: true, fills: true },
  kinship: { go: more.kinship, sample: 'cities', use: ['weight', 'glyphs'], set: { tones: 'blend', glyphs: 'own', own: ['full'], climb: 'all' }, art: true },
  sorted: { go: more.sorted, sample: 'states', use: ['levels', 'tidy', 'cell', 'weight', 'gap'], set: { levels: 12, tidy: 0.5, weight: 1, gap: 0.35 }, art: true },
  letters: { go: more.letters, sample: 'cities', use: ['cell', 'weight', 'tall', 'top', 'ground'], set: { weight: 1, tall: 1 }, art: true },
  dashes: { go: more.dashes, sample: 'primes', use: ['weight', 'tall', 'gap'], set: { weight: 1, tall: 1, gap: 0.3 }, art: true, fills: true },
  splits: { go: more.splits, sample: 'pi', use: ['tidy', 'weight'], set: { tidy: 0.4, even: true }, art: true },
  bars: { fill: 'figs', go: (L) => bars(L, { flat: true }), sample: 'states', use: ['gap', 'round', 'sort', 'top', 'race', 'goal'], set: { gap: 0.14 } },
  columns: { fill: 'bayer', go: (L) => bars(L), sample: 'planets', use: ['gap', 'round', 'sort', 'top', 'goal'], set: { gap: 0.08 } },
  stacked: { fill: 'riot', go: (L) => bars(L, { stack: true }), sample: 'months', use: ['gap', 'round', 'sort', 'top'], set: { gap: 0.05 } },
  full: { fill: 'bayer', go: (L) => bars(L, { full: true, flat: true }), sample: 'cities', use: ['gap', 'sort', 'top'], set: { gap: 0.06 } },
  lollipop: { fill: 'riot', go: (L) => bars(L, { stick: true, flat: true }), sample: 'states', use: ['gap', 'sort', 'top', 'race'] },
  steps: { fill: 'figs', go: (L) => bars(L, { drop: true }), sample: 'apollo', use: ['gap', 'round'], set: { gap: 0.06 } },
  before: { fill: 'riot', go: gap, sample: 'cities', map: { vals: [1, 7] }, sub: ['Horas de luz por dia em janeiro e em julho', 'Hours of light a day in January and in July'], use: ['gap', 'top'] },
  picto: { go: picto, sample: 'apollo', use: ['perRow', 'gap', 'sort', 'top'] },
  bubbles: { fill: 'riot', go: bubbles, sample: 'states', use: ['gap', 'top'] },
  radar: { fill: 'half', go: radar, sample: 'months', use: ['scale', 'levels', 'weight', 'sheer', 'spin'], set: { levels: 4, weight: 1, sheer: 1, spin: 0 } },
  radial: { fill: 'bayer', go: radial, sample: 'planets', use: ['gap', 'hole', 'top'], set: { gap: 0.1, hole: 0.22 } },
  line: { go: (L) => lines(L), sample: 'months', use: ['weight', 'curve', 'zero', 'goal'], set: { values: false } },
  area: { fill: 'bayer', go: (L) => lines(L, { area: true }), sample: 'moon', use: ['weight', 'curve', 'goal'], set: { values: false } },
  layers: { fill: 'riot', go: (L) => lines(L, { stack: true }), sample: 'months', use: ['curve', 'gap', 'sheer'], set: { gap: 0, sheer: 1 } },
  river: { fill: 'bayer', go: (L) => lines(L, { river: true }), sample: 'months', use: ['curve', 'gap', 'sheer'], set: { gap: 0, sheer: 1 } },
  calendar: { go: calendar, sample: 'moon', use: ['cell', 'weight', 'tall'], set: { weight: 1, tall: 1.6 } },
  events: { fill: 'riot', go: events, sample: 'apollo', use: ['weight', 'tall', 'sheer'], set: { weight: 1, tall: 1, sheer: 1 } },
  rank: { go: (L) => ranks(L), sample: 'cities', use: ['weight', 'top'] },
  slope: { go: (L) => ranks(L, { ends: true }), sample: 'cities', map: { vals: [1, 7] }, sub: ['Horas de luz por dia em janeiro e em julho', 'Hours of light a day in January and in July'], use: ['weight', 'top'] },
  spiral: { fill: 'flat', go: spiral, sample: 'moon', use: ['gap', 'turns'] },
  pie: { fill: 'riot', go: (L) => pie(L), sample: 'states', ...REGIONS, use: ['gap', 'top'] },
  donut: { fill: 'bayer', go: (L) => pie(L, { ring: true }), sample: 'states', ...REGIONS, use: ['gap', 'hole', 'top'] },
  rose: { fill: 'riot', go: (L) => pie(L, { rose: true }), sample: 'months', use: ['gap', 'sort', 'top'] },
  treemap: { fill: 'riot', go: treemap, sample: 'states', use: ['gap', 'round', 'top'], set: { gap: 0.1 } },
  waffle: { go: waffle, sample: 'states', ...REGIONS, use: ['pieces', 'top'] },
  funnel: { fill: 'bayer', go: funnel, sample: 'planets', use: ['gap', 'top'], set: { gap: 0.06 } },
  sunburst: { fill: 'half', go: sunburst, sample: 'states', use: ['gap', 'hole'] },
  mekko: { fill: 'riot', go: mosaicParts, sample: 'months', use: ['gap', 'top'] },
  pyramid: { fill: 'figs', go: pyramid, sample: 'months', use: ['gap', 'round', 'sort'], set: { gap: 0.08 } },
  scatter: { fill: 'riot', go: scatter, sample: 'states', sub: ['Habitantes e área de cada estado', 'People and area of each state'], use: ['weight', 'sized', 'trend', 'log'] },
  heat: { go: heat, sample: 'world', use: ['cell', 'sort', 'top'] },
  flow: { fill: 'bayer', go: flow, sample: 'states', use: ['gap', 'weight', 'bend', 'sheer'], set: { weight: 1, bend: 1, sheer: 0.62 } },
  network: { go: (L) => network(L), sample: 'letters', use: ['weight', 'tall', 'bend', 'sheer'], set: { tall: 1, bend: 0, sheer: 0.6 } },
  chord: { fill: 'bayer', go: (L) => network(L, { ring: true }), sample: 'letters', use: ['gap', 'weight', 'bend', 'sheer'], set: { weight: 0.5, bend: 0.12, sheer: 0.8 } },
  arcs: { go: (L) => network(L, { arcs: true }), sample: 'letters', use: ['weight', 'tall', 'bend', 'sheer'], set: { tall: 1, bend: 1, sheer: 0.8 } },
  parallel: { go: parallel, sample: 'planets', use: ['weight', 'sheer', 'curve'], set: { sheer: 1, curve: false } },
  histogram: { fill: 'bayer', go: histogram, sample: 'primes', use: ['bins', 'gap', 'round'], set: { gap: 0.04 } },
  swarm: { fill: 'flat', go: (L) => spread(L, 'swarm'), sample: 'moon', use: ['weight', 'apart'] },
  box: { fill: 'half', go: (L) => spread(L, 'box'), sample: 'primes', use: ['gap', 'apart'] },
  violin: { fill: 'bayer', go: (L) => spread(L, 'violin'), sample: 'primes', use: ['gap', 'soft', 'apart'] },
  ridge: { fill: 'bayer', go: (L) => spread(L, 'ridge'), sample: 'primes', use: ['overlap', 'soft', 'apart'] },
  venn: { fill: 'half', go: venn, sample: 'multiples', use: ['weight', 'sheer', 'tall', 'spin'], set: { weight: 1, sheer: 0.7, tall: 1, spin: 0 } },
  number: { go: bigNumber, sample: 'states', use: ['sort', 'weight', 'tall'], set: { weight: 1, tall: 1 } },
  rings: { fill: 'figs', go: rings, sample: 'states', ...REGIONS, use: ['hole', 'goal'] },
  map: { go: map, sample: 'states', use: ['gap', 'round'] },
  mapelastic: { go: maps.mapelastic, sample: 'countries', use: ['area', 'cell', 'pull', 'stretch', 'figure', 'figBy', 'figTurn', 'figSize', 'order', 'ground', 'top'], art: true, geo: true },
  mapscene: { go: (L) => maps.mapscene(L), sample: 'countries', use: ['area', 'cell', 'tall', 'spin', 'lean', 'weight', 'glow', 'top'], set: { tones: 'blend', spin: 340, lean: 40 }, art: true, geo: true, own3: true },
  mapflow: { go: (L) => maps.mapscene(L, 'routes'), sample: 'places', use: ['area', 'cell', 'bend', 'tall', 'spin', 'lean', 'weight', 'glow', 'top'], set: { tones: 'blend', spin: 12, lean: 42 }, art: true, geo: true, own3: true },
  mapletters: { go: maps.mapletters, sample: 'states', use: ['area', 'cell'], set: { tones: 'blend' }, art: true, geo: true },
  mapbubbles: { go: maps.mapbubbles, sample: 'countries', use: ['area', 'cell', 'weight', 'figure', 'figBy', 'figTurn', 'figSize', 'order', 'glow', 'top'], set: { colorBy: 'group' }, art: true, geo: true },
  maplines: { go: maps.maplines, sample: 'countries', use: ['area', 'cell', 'weight', 'tall', 'top'], set: { tones: 'blend', area: 'south' }, art: true, geo: true },
  mapglobe: { go: maps.mapglobe, sample: 'countries', use: ['globe', 'cell', 'glyphs', 'spin', 'lean', 'tall', 'weight', 'glow', 'top'], set: { tones: 'blend', spin: 50, lean: 14 }, art: true, geo: true, own3: true },
  tiles: { go: tiles, sample: 'primes', use: ['sort', 'ground'] },
  mesh: { go: mesh, sample: 'moon', use: ['cell', 'sort'] },
  relief: { go: relief, sample: 'world', use: ['levels', 'soft'] },
  totem: { go: totem, sample: 'months', use: ['gap', 'scale'] },
  // sinal e pixel
  prisms: { go: signal.prisms, sample: 'moon', use: ['rills','gap','bend'], set: {rills:16,gap:0.35}, art: true },
  sift: { go: signal.sift, sample: 'places', use: ['density','shine','top'], set: {}, art: true },
  barcode: { go: signal.barcode, sample: 'cities', use: ['rills','weight','gap','mirror'], set: {rills:26,gap:0.06}, art: true },
  lanes: { go: signal.lanes, sample: 'cities', use: ['levels','rills','gap','bend','shine','glow'], set: {levels:12,rills:22,gap:0.18}, art: true },
  crossings: { go: signal.crossings, sample: 'cities', use: ['weight','sized'], set: {}, art: true },
  wafer: { go: signal.wafer, sample: 'world', use: ['plan','rills','gap','bend','weight'], set: {rills:22,gap:0.08}, art: true },
  hours: { go: signal.hours, sample: 'sun', use: ['weight', 'tall', 'ground'], set: { tall: 1 }, art: true },
  clumps: { go: signal.clumps, sample: 'world', use: ['rills','ground'], set: {rills:12}, art: true },
  chutes: { go: signal.chutes, sample: 'places', use: ['bend','top'], set: {}, art: true },
  tubes: { go: signal.tubes, sample: 'world', use: ['rills','tall','glow'], set: {rills:4}, art: true, own3: true },
  plates: { go: signal.plates, sample: 'world', use: ['rills','tall','bend'], set: {rills:11}, art: true, own3: true },
  discs: { go: signal.discs, sample: 'places', use: ['tall','weight','blur','bend','top'], set: {}, art: true },
  bricks: { go: signal.bricks, sample: 'world', use: ['plan','weight','gap','hole'], set: {gap:0.16,hole:0.12}, art: true },
  heights: { go: signal2.heights, sample: 'world', use: ['rills','tall','weight','lean','spin'], set: {rills:13,lean:34}, art: true, own3: true },
  scope: { go: signal2.scope, sample: 'places', use: ['levels','rills','weight','sheer','top'], set: {levels:4,rills:36}, art: true },
  floors: { go: signal2.floors, sample: 'world', use: ['levels','rills','tall','lean','spin','ground'], set: {levels:4,rills:9,lean:28,ground:false}, art: true, own3: true },
  chips: { go: signal2.chips, sample: 'states', use: ['weight','bend','top'], set: {}, art: true },
  shades: { go: signal2.shades, sample: 'world', use: ['plan','rills','bend','gap','smooth','mirror','sized'], set: {rills:12,gap:0}, art: true },
  dial: { go: signal2.dial, sample: 'world', use: ['rills','weight'], set: {rills:30}, art: true },
  crossglass: { go: signal2.crossglass, sample: 'cities', use: ['levels','bend','weight','gap','mirror'], set: {levels:4,gap:0.2}, art: true },
  worm: { go: signal2.worm, sample: 'cities', use: ['rills','weight','tall','gap','ground','top'], set: {rills:34,gap:0.06}, art: true },
  massif: { go: signal3.massif, sample: 'apollo', use: ["rills","levels","tall","weight","plan"], set: {"rills":46,"levels":12,"tones":"blend","lean":34}, art: true, own3: true },
  airspace: { go: signal3.airspace, sample: 'states', use: ["levels","rills","weight","sheer","top"], set: {"levels":7,"rills":26}, art: true },
  board: { go: signal3.board, sample: 'states', use: ["rills","weight","top"], set: {"rills":9}, art: true },
  boxes: { go: signal3.boxes, sample: 'cities', use: ["pieces","rills","tall","bend","shine","gap","sized"], set: {"pieces":4,"rills":24,"tall":1,"bend":1,"shine":1,"gap":0.2,"sized":true,"lean":28}, art: true, own3: true },
  voxels: { go: signal3.voxels, sample: 'world', use: ["levels","rills","tall","gap"], set: {"levels":9,"rills":22,"tall":1,"gap":0.12,"lean":26}, art: true, own3: true },
  glowcards: { go: signal3.glowcards, sample: 'states', use: ["levels","bend","gap","shine","sheer","glow","top"], set: {"levels":4,"bend":1,"gap":0.02,"shine":1,"sheer":1,"glow":1}, art: true },
  gelrun: { go: signal3.gelrun, sample: 'world', use: ["levels","rills","pieces","bend","gap","shine","glow"], set: {"levels":16,"rills":22,"pieces":4,"bend":1,"gap":0.24,"shine":1,"glow":1}, art: true },
  waveribbons: { go: signal3.waveribbons, sample: 'months', use: ["levels","pieces","rills","tall","bend","weight","gap"], set: {"levels":3,"pieces":26,"rills":14,"tall":1,"bend":1,"weight":1,"gap":0.04}, art: true },
  spring: { go: signal3.spring, sample: 'cities', use: ["bend","pieces","rills","weight","top"], set: {"bend":1,"pieces":90,"rills":14}, art: true },
  flares: { go: signal3.flares, sample: 'states', use: ["rills","levels","bend","weight","top"], set: {"rills":27,"levels":7,"bend":0.9,"tones":"blend"}, art: true },
  arcgrid: { go: signal3.arcgrid, sample: 'states', use: ["levels","rills","bend","weight","glow","top"], set: {"levels":10,"rills":36,"bend":1,"top":10}, art: true },
  ribbars: { go: signal4.ribbars, sample: 'states', use: ["levels","rills","bend","shine","gap","mirror","top"], set: {"levels":2,"rills":26,"bend":1,"shine":1,"gap":0.1}, art: true },
  finesteps: { go: signal4.finesteps, sample: 'states', use: ["rills","bend","sized","top"], set: {"rills":12,"bend":1,"sized":true,"top":9}, art: true },
  mapstack: { go: signal4.mapstack, sample: 'world', use: ["levels","rills","weight","bend"], set: {"levels":5,"rills":24,"lean":30}, art: true, own3: true },
  overplan: { go: signal4.overplan, sample: 'cities', use: ["levels","bend","sheer","weight","top"], set: {"levels":30,"bend":1,"sheer":1}, art: true },
  marker: { go: signal4.marker, sample: 'states', use: ["levels","weight","bend","top"], set: {"levels":8,"weight":1,"bend":1}, art: true },
  confetti: { go: signal4.confetti, sample: 'world', use: ["levels","pieces","rills","weight"], set: {"levels":6,"pieces":3000,"rills":12}, art: true },
  fallsline: { go: signal4.fallsline, sample: 'months', use: ["pieces","rills","tall","bend","weight"], set: {"pieces":64,"rills":26,"tall":1.6,"bend":1,"tones":"blend"}, art: true },
  threadtree: { go: signal4.threadtree, sample: 'planets', use: ["levels","rills","bend","weight","top"], set: {"levels":4,"rills":26,"bend":1}, art: true },
  threadcones: { go: signal4.threadcones, sample: 'states', use: ["levels","rills","bend","weight","top"], set: {"levels":8,"rills":30,"bend":1}, art: true },
  pixelcloud: { go: signal4.pixelcloud, sample: 'world', use: ["rills","bend","levels"], set: {"rills":34,"bend":1.4,"levels":5}, art: true },
  emblems: { go: signal5.emblems, sample: 'states', use: ["levels","gap","top"], set: {"levels":3,"gap":0}, art: true },
  chainlinks: { go: signal5.chainlinks, sample: 'states', use: ["levels","pieces","weight","top"], set: {"levels":4,"pieces":4,"weight":1}, art: true },
  suntapes: { go: signal5.suntapes, sample: 'cities', use: ["levels","rills","gap","top"], set: {"levels":4,"rills":18,"gap":0.16}, art: true },
  rosewindow: { go: signal5.rosewindow, sample: 'planets', use: ["levels","rills","bend","weight","top"], set: {"levels":9,"rills":13,"bend":1,"weight":1}, art: true },
  patchframe: { go: signal5.patchframe, sample: 'cities', use: ["levels","hole","top"], set: {"levels":11,"hole":0.5}, art: true },
  bricktunnel: { go: signal5.bricktunnel, sample: 'world', use: ["levels","rills","bend","gap","weight"], set: {"levels":8,"rills":56,"bend":1,"gap":0.3,"weight":1.3}, art: true },
  cutouts: { go: signal5.cutouts, sample: 'cities', use: ["pieces","plan","levels","rills","smooth","gap","top"], set: {"pieces":9,"plan":0,"levels":0,"rills":30,"smooth":false,"gap":0}, art: true },
  gridfunnel: { go: signal5.gridfunnel, sample: 'world', use: ["pieces","levels","rills","weight","glow"], set: {"pieces":24,"levels":4,"rills":34,"glow":1}, art: true },
  cableloops: { go: signal6.cableloops, sample: 'world', use: ["rills","bend","weight","glow"], set: {"rills":46,"bend":1,"weight":1,"glow":1}, art: true },
  netgrid: { go: signal6.netgrid, sample: 'cities', use: ["levels","pieces","rills","weight","gap","axis","top"], set: {"levels":3,"pieces":15,"rills":46,"weight":1,"gap":0.3}, art: true },
  cockpit: { go: signal6.cockpit, sample: 'world', use: ["pieces","hole","weight"], set: {"pieces":11,"hole":0.8,"weight":1}, art: true },
  starbursts: { go: signal6.starbursts, sample: 'cities', use: ["pieces","levels","weight","hole","glow","top"], set: {"pieces":30,"levels":5,"weight":1,"hole":0.12,"glow":0.6}, art: true },
  pixelring: { go: signal6.pixelring, sample: 'months', use: ["levels","pieces","plan","axis","top"], set: {"levels":2,"pieces":6,"plan":0}, art: true },
  stems: { go: signal6.stems, sample: 'world', use: ["levels","bend","weight","plan","glow"], set: {"levels":7,"bend":0.6,"weight":1,"plan":1,"glow":0.7}, art: true },
  lightbeams: { go: signal6.lightbeams, sample: 'cities', use: ["pieces","rills","bend","weight","glow","axis","top"], set: {"pieces":46,"rills":36,"bend":1,"weight":1,"glow":1}, art: true },
  engraved: { go: signal7.engraved, sample: 'countries', use: ['top', 'rills', 'tall', 'weight', 'sized'], set: { rills: 96, tall: 1, weight: 1, sized: true }, art: true },
  isocity: { go: signal7.isocity, sample: 'countries', use: ['top', 'rills', 'tall', 'bend', 'sheer', 'weight', 'glow'], set: { rills: 150, tall: 1, bend: 1, sheer: 1, weight: 1, glow: 1 }, art: true },
  overprint: { go: signal7.overprint, sample: 'cities', use: ['levels', 'rills', 'bend', 'weight'], set: { levels: 6, rills: 44, bend: 1, weight: 1 }, art: true },
  scalearch: { go: signal7.scalearch, sample: 'planets', use: ['top', 'levels', 'rills', 'bend', 'weight'], set: { levels: 4, rills: 8, bend: 1, weight: 1 }, art: true },
  pixtotem: { go: signal7.totem, sample: 'countries', use: ['levels', 'rills', 'tall', 'bend', 'weight'], set: { levels: 5, rills: 96, tall: 1, bend: 1, weight: 1 }, art: true },
  hudbars: { go: signal7.hudbars, sample: 'countries', use: ['levels', 'rills', 'weight', 'sheer', 'glow'], set: { levels: 3, rills: 30, weight: 1, sheer: 0.4, glow: 0.6 }, art: true },
  scraps: { go: signal7.scraps, sample: 'cities', use: ['top', 'rills', 'levels', 'tall', 'weight'], set: { rills: 80, levels: 22, tall: 1, weight: 1 }, art: true },
  plaidgrid: { go: signal8.plaidgrid, sample: 'cities', use: ['levels', 'rills', 'weight', 'bend'], set: {levels: 4, rills: 8, weight: 1, bend: 1}, art: true },
  crosslines: { go: signal8.crosslines, sample: 'places', use: ['pieces', 'weight', 'tall', 'bend'], set: {pieces: 27, weight: 1, tall: 0.54, bend: 0.12}, art: true },
  squeeze: { go: signal8.squeeze, sample: 'world', use: ['levels', 'rills', 'sheer', 'weight', 'bend', 'density', 'tall', 'glow'], set: {levels: 4, rills: 18, sheer: 1, weight: 1, bend: 1, density: 0, tall: 1, glow: 1}, art: true },
  islands: { go: signal8.islands, sample: 'world', use: ['pieces', 'levels', 'sheer', 'tall', 'weight', 'bend'], set: {pieces: 9000, levels: 22, sheer: 0.45, tall: 1, weight: 1, bend: 0}, art: true },
  fieldpattern: { go: signal8.fieldpattern, sample: 'world', use: ['levels', 'rills', 'tall', 'weight'], set: {levels: 6, rills: 160, tall: 1, weight: 1}, art: true },
  dotstars: { go: signal8.dotstars, sample: 'countries', use: ['pieces', 'rills', 'levels', 'weight', 'bend'], set: {pieces: 34, rills: 104, levels: 3, weight: 1, bend: 3}, art: true },
  stripefield: { go: signal9.stripefield, sample: 'world', use: ['levels', 'rills', 'plan'], set: {levels: 8, rills: 44, plan: 0}, art: true },
  flightdeck: { go: (L) => { L.kit = kit(L); const B = boardOf(L, DECK); B.s *= L.o.tall; drawParts(L, L.extra?.length ? L.extra : DECK, B); }, sample: 'world', use: ['tall', 'weight'], set: {tall: 1, weight: 1}, art: true },
  heatridge: { go: signal10.heatridge, sample: 'world', use: ['levels', 'rills', 'tall', 'glow', 'floor', 'bend'], set: {floor: 0, levels: 3, rills: 170, tall: 1, glow: 1, bend: 1}, art: true },
  glide: { go: signal10.glide, sample: 'planets', use: ['levels', 'rills', 'weight', 'bend'], set: {levels: 3, rills: 60, weight: 1, bend: 7}, art: true },
  pixelburst: { go: signal10.pixelburst, sample: 'countries', use: ['top', 'rills', 'tall', 'weight', 'bend'], set: {top: 9, rills: 46, tall: 1, weight: 1, bend: 1.4}, art: true },
  lightsteps: { go: signal10.lightsteps, sample: 'world', use: ['levels', 'pieces', 'rills', 'bend'], set: {levels: 2, pieces: 8, rills: 34, bend: 1}, art: true },
  signrows: { go: signal10.signrows, sample: 'world', use: ['levels', 'rills', 'weight', 'bend'], set: {levels: 26, rills: 34, weight: 1, bend: 1}, art: true },
  pulses: { go: signal11.pulses, sample: 'world', use: ['levels', 'pieces', 'tall', 'weight', 'blur', 'glow', 'bend'], set: { pieces: 21,levels: 1, tall: 1, weight: 1, blur: 1, glow: 1, bend: 1}, art: true },
  heatdots: { go: signal11.heatdots, sample: 'world', use: ['zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  heatline: { go: signal11.heatline, sample: 'world', use: ['zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  heattide: { go: signal11.heattide, sample: 'world', use: ['zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  heatroads: { go: signal11.heatroads, sample: 'world', use: ['zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  heatglobe: { go: signal11.heatglobe, sample: 'world', use: ['zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  heatstack: { go: signal11.heatstack, sample: 'world', use: ['levels', 'zoom', 'tall', 'lean', 'density', 'thick', 'sheer', 'rills', 'axis'], set: {levels: 4, zoom: 1, tall: 1, lean: 0, density: 0, thick: 1, sheer: 1, rills: 0, axis: false}, art: true },
  dotweek: { go: signal11.dotweek, sample: 'sun', use: ['levels', 'pieces', 'rills', 'sheer', 'weight', 'bend'], set: {levels: 6, pieces: 6, rills: 10, sheer: 0.5, weight: 1, bend: 4}, art: true },
  wiresite: { go: signal12.wiresite, sample: 'cities', use: ['rills','levels','tall','zoom','weight','spin','lean','ground'], set: {rills: 34,levels: 5,tall: 1,zoom: 1,weight: 1,spin: 0,lean: 0, ground: false}, art: true },
  ringrelief: { go: signal12.ringrelief, sample: 'cities', use: ['levels','rills','tall','weight','spin','lean'], set: {levels: 16,rills: 16,tall: 1,weight: 1,spin: 0,lean: 0}, art: true },
  twinhills: { go: signal12.twinhills, sample: 'cities', use: ['rills','levels','tall','weight','spin','lean'], set: {rills: 46,levels: 10,tall: 1,weight: 1,spin: 0,lean: 0}, art: true },
  cubeflow: { go: signal12.cubeflow, sample: 'cities', use: ['rills','bend','tall','weight','spin','lean'], set: {rills: 170,bend: 1,tall: 1,weight: 1,spin: 0,lean: 0}, art: true },
  cornerspire: { go: signal12.cornerspire, sample: 'cities', use: ['levels','turns','bend','tall','weight','spin','lean'], set: {levels: 16,turns: 7,bend: 1,tall: 1,weight: 1,spin: 0,lean: 0}, art: true },
  strata3d: { go: signal12.strata3d, sample: 'cities', use: ['rills','levels','tall','zoom','weight','axis','spin','lean'], set: {rills: 38,levels: 15,tall: 1,zoom: 1,weight: 1,axis: true,spin: 0,lean: 0}, art: true },
  flowbox: { go: signal12.flowbox, sample: 'cities', use: ['pieces','tall','weight','axis','spin','lean'], set: {pieces: 8000,tall: 1,weight: 1,axis: true,spin: 0,lean: 0}, art: true },
  tagmass: { go: signal12.tagmass, sample: 'cities', use: ['levels','tall','bend','zoom','weight','axis'], set: {levels: 36,tall: 1,bend: 1,zoom: 1,weight: 1,axis: true}, art: true },
  curtains: { go: signal12.curtains, sample: 'cities', use: ['rills','levels','tall','sheer','zoom','weight','axis'], set: {rills: 22,levels: 12,tall: 1,sheer: 1,zoom: 1,weight: 1,axis: true}, art: true },
  wiregarden: { go: signal12.wiregarden, sample: 'cities', use: ['pieces','rills','levels','tall','zoom','weight','axis','spin','lean'], set: {pieces: 9,rills: 150,levels: 14,tall: 1,zoom: 1,weight: 1,axis: true,spin: 0,lean: 0}, art: true },
  digitmesh: { go: signal12.digitmesh, sample: 'cities', use: ['rills','levels','tall','zoom','weight','axis','spin','lean'], set: {rills: 17,levels: 6,tall: 1,zoom: 1,weight: 1,axis: true,spin: 0,lean: 0}, art: true },
  chipboard: { go: signal12.chipboard, sample: 'cities', use: ['levels','rills','zoom','weight','axis'], set: {levels: 8,rills: 22,zoom: 1,weight: 1,axis: true}, art: true },
  splash: { go: signal13.splash, sample: 'cities', use: ['rills','levels','tall','bend','zoom','weight','axis'], set: {rills: 58,levels: 34,tall: 1,bend: 1,zoom: 1,weight: 1,axis: true}, art: true },
  glowblocks: { go: signal13.glowblocks, sample: 'cities', use: ['pieces','tall','bend','sheer','zoom','axis'], set: {pieces: 3,tall: 1,bend: 1,sheer: 1,zoom: 1,axis: true}, art: true },
  glowslabs: { go: signal13.glowslabs, sample: 'cities', use: ['pieces','tall','bend','gap','levels','sheer','zoom','axis'], set: {pieces: 2,tall: 1,bend: 1,gap: 1,levels: 46,sheer: 1,zoom: 1,axis: true}, art: true },
  gelblots: { go: signal14.gelblots, sample: 'cities', use: ['thick','levels','bend','sheer','tall','zoom','axis'], set: {thick: 1,levels: 2,bend: 1,sheer: 1,tall: 1,zoom: 1,axis: true}, art: true },
  rootflow: { go: signal14.rootflow, sample: 'cities', use: ['pieces','rills','levels','strands','bend','tall','zoom','weight','axis'], set: {pieces: 4,rills: 18,levels: 90,strands: 12,bend: 1,tall: 1,zoom: 1,weight: 1,axis: true}, art: true },
  codefan: { go: signal14.codefan, sample: 'cities', use: ['rills','levels','bend','zoom','weight','axis'], set: {rills: 80,levels: 52,bend: 1,zoom: 1,weight: 1,axis: false}, art: true },
  phasewave: { go: signal14.phasewave, sample: 'cities', use: ['rills','tall','bend','zoom','weight','axis'], set: {rills: 54,tall: 1,bend: 1,zoom: 1,weight: 1,axis: true}, art: true },
  horizonwave: { go: signal14.horizonwave, sample: 'cities', use: ['rills','levels','tall','bend','zoom','weight','axis'], set: {rills: 58,levels: 22,tall: 1,bend: 1,zoom: 1,weight: 1,axis: true}, art: true },
  sitegrid: { go: signal14.sitegrid, sample: 'cities', use: ['pieces','levels','rills','gap','zoom','weight','axis'], set: {pieces: 3,levels: 15,rills: 150,gap: 1,zoom: 1,weight: 1,axis: true}, art: true },
  ledposter: { go: signal14.ledposter, sample: 'cities', use: ['pieces','levels','tall','zoom','weight','axis'], set: {pieces: 6,levels: 15,tall: 1,zoom: 1,weight: 1,axis: true}, art: true },
  opsdesk: { go: signal14.opsdesk, sample: 'cities', use: ['zoom','weight','axis'], set: {zoom: 1,weight: 1,axis: true}, art: true },
  softridge: { go: signal15.softridge, sample: 'cities', use: ['levels','tall','bend','soft','pieces','weight'], set: {levels: 5,tall: 1,bend: 1,soft: 1,pieces: 2,weight: 1}, art: true },
  gradbars: { go: signal15.gradbars, sample: 'cities', use: ['rills','levels','bend','sheer','axis'], set: {rills: 16,levels: 3,bend: 1,sheer: 1,axis: true}, art: true },
  sunrays: { go: signal15.sunrays, sample: 'cities', use: ['pieces','hole','tall','thick','weight'], set: {pieces: 84,hole: 0.5,tall: 1,thick: 1,weight: 1}, art: true },
  dotcensus: { go: signal15.dotcensus, sample: 'cities', use: ['rills','levels','density','thick','weight'], set: {rills: 110,levels: 6,density: 1,thick: 1,weight: 1}, art: true },
  cornerrings: { go: signal15.cornerrings, sample: 'cities', use: ['levels','rills','gap','zoom','panX','panY'], set: {levels: 4,rills: 96,gap: 1,zoom: 1,panX: 0,panY: 0}, art: true },
  pixelstar: { go: signal15.pixelstar, sample: 'cities', use: ['pieces','rills','tall','thick','bend','zoom','glow','weight'], set: {pieces: 6,rills: 110,tall: 1,thick: 1,bend: 1,zoom: 1,glow: 1,weight: 1}, art: true },
  lightpanels: { go: signal15.lightpanels, sample: 'cities', use: ['levels','pieces','rills','thick','weight'], set: {levels: 2,pieces: 8,rills: 110,thick: 1,weight: 1}, art: true },
  pixelquilt: { go: signal15.pixelquilt, sample: 'cities', use: ['levels','pieces','thick','density','zoom','weight'], set: {levels: 5,pieces: 8,thick: 1,density: 1,zoom: 1,weight: 1}, art: true },
  dotpool: { go: signal15.dotpool, sample: 'cities', use: ['levels','density','thick','sheer','soft','weight'], set: {levels: 9,density: 1,thick: 1,sheer: 1,soft: 1,weight: 1}, art: true },
  lightstrips: { go: signal16.lightstrips, sample: 'months', use: ['pieces','levels','rills','tall','bend','gap','sheer','tint'], set: {pieces: 21,levels: 3,rills: 180,tall: 1,bend: 1,gap: 0.05,sheer: 1,tint: 1}, art: true },
  inkcard: { go: signal16.inkcard, sample: 'cities', use: ['rills','pieces','sheer','bend','weight','axis'], set: {rills: 16,pieces: 10,sheer: 1,bend: 1,weight: 1,axis: true}, art: true },
  signlayers: { go: signal16.signlayers, sample: 'world', use: ['rills','levels','bend','weight'], set: {rills: 70,levels: 26,bend: 1,weight: 1}, art: true },
  labwafer: { go: signal16.labwafer, sample: 'world', use: ['rills','gap','tall','sheer','bend','weight','values','axis'], set: {rills: 20,gap: 0.02,tall: 1,sheer: 1,bend: 1,weight: 1,values: false,axis: true}, art: true },
  dotpanels: { go: signal16.dotpanels, sample: 'world', use: ['levels','pieces','rills','thick','bins','weight'], set: {levels: 7,pieces: 2600,rills: 60,thick: 1,bins: 9,weight: 1}, art: true },
  interlink: { go: signal17.interlink, sample: 'states', use: ['levels','tall','thick','sheer','weight'], set: {levels: 4,tall: 1,thick: 1,sheer: 0.6,weight: 1}, art: true },
  sunstrip: { go: signal17.sunstrip, sample: 'cities', use: ['levels','pieces','rills','gap','zoom'], set: {levels: 3,pieces: 5,rills: 44,gap: 0.06,zoom: 1}, art: true },
  lightfunnel: { go: signal18.lightfunnel, sample: 'world', use: ['levels','bins','rills','floor','thick','blur','sheer','weight','glow'], set: {levels: 4,bins: 16,rills: 14,floor: 0.44,thick: 1,blur: 1,sheer: 1,weight: 1,glow: 1}, art: true },
  lightpinch: { go: signal18.lightpinch, sample: 'world', use: ['rills','tall','bend','lean','weight','glow'], set: {rills: 130,tall: 1,bend: 1,lean: 0,weight: 1,glow: 1}, art: true },
  redacted: { go: signal18.redacted, sample: 'world', use: ['rills','pieces','thick','sheer','bend','gap','axis'], set: {rills: 74,pieces: 12,thick: 1,sheer: 1,bend: 1,gap: 0.1,axis: true}, art: true },
  flightchart: { go: signal18.flightchart, sample: 'world', use: ['levels','pieces','bins','zoom','thick','weight','axis'], set: {levels: 7,pieces: 13,bins: 46,zoom: 1,thick: 1,weight: 1,axis: true}, art: true },
  cablerack: { go: signal18.cablerack, sample: 'world', use: ['levels','rills','bend','weight','zoom','glow','axis'], set: {levels: 5,rills: 26,bend: 1,weight: 1,zoom: 1,glow: 1,axis: true}, art: true },
  voxelswarm: { go: signal19.voxelswarm, sample: 'world', use: ['bins','rills','tall','thick','zoom','bend','weight','glow'], set: {bins: 1500,rills: 24,tall: 1,thick: 1,zoom: 1,bend: 1,weight: 1,glow: 1}, art: true },
  nodefield: { go: signal19.nodefield, sample: 'world', use: ['bins','rills','sheer','thick','weight','axis'], set: {bins: 16,rills: 46,sheer: 1,thick: 1,weight: 1,axis: true}, art: true },
  coredeck: { go: signal19.coredeck, sample: 'world', use: ['bins','rills','zoom','thick','bend','weight'], set: {bins: 20,rills: 10,zoom: 1,thick: 1,bend: 1,weight: 1}, art: true },
  bloomcurve: { go: signal19.bloomcurve, sample: 'world', use: ['bins','rills','bend','sheer','thick','axis'], set: {bins: 22000,rills: 30,bend: 1,sheer: 1,thick: 1,axis: true}, art: true },
  orbitdeck: { go: signal19.orbitdeck, sample: 'world', use: ['pieces','levels','zoom','thick','sheer','weight','glow'], set: {pieces: 9,levels: 3,zoom: 1,thick: 1,sheer: 1,weight: 1,glow: 1}, art: true },
  flarefield: { go: signal19.flarefield, sample: 'world', use: ['pieces','levels','zoom','tall','thick','bend','sheer','blur','weight','glow','axis'], set: {pieces: 26,levels: 9,zoom: 1,tall: 1,thick: 1,bend: 1,sheer: 0.7,blur: 1,weight: 1,glow: 1,axis: true}, art: true },
  swarmtrail: { go: signal19.swarmtrail, sample: 'world', use: ['bins','pieces','zoom','bend','sheer','thick','weight','glow','axis'], set: {bins: 3600,pieces: 12,zoom: 1,bend: 1,sheer: 1,thick: 1,weight: 1,glow: 1,axis: true}, art: true },
  globescan: { go: signal21.globescan, sample: 'months', use: ['rills','density','thick','zoom','lean','levels','bend','weight','axis'], set: {rills: 5200,density: 1,thick: 1,zoom: 1,lean: 60,levels: 3,bend: 1,weight: 1,axis: true}, art: true },
  routeboard: { go: signal21.routeboard, sample: 'states', use: ['bend','zoom','levels','rills','density','pieces','weight','glow','axis'], set: {bend: 1,zoom: 1,levels: 12,rills: 110,density: 1,pieces: 90,weight: 1,glow: 1,axis: true}, art: true },
  letterposter: { go: signal20.letterposter, sample: 'cities', use: ['tall','thick','bend','zoom','density','pieces','levels','weight','axis'], set: {tall: 1,thick: 1,bend: 1,zoom: 1,density: 1,pieces: 4,levels: 6,weight: 1,axis: true}, art: true },
  netdial: { go: signal19.netdial, sample: 'world', use: ['rills','bins','pieces','zoom','lean','tall','weight','axis'], set: {rills: 620,bins: 260,pieces: 6,zoom: 1,lean: 1,tall: 1,weight: 2.4,axis: true}, art: true },
  ledcube: { go: signal11.ledcube, sample: 'cities', use: ['rills', 'levels', 'tall', 'weight'], set: {rills: 126, levels: 16, tall: 1, weight: 1}, art: true },
  scanbox: { go: signal6.scanbox, sample: 'world', use: ["pieces","tall","bend","weight"], set: {"pieces":5200,"tall":1.4,"bend":0.1,"weight":1}, art: true },
  cubes: { go: signal2.cubes, sample: 'world', use: ['rills','tall'], set: {rills:5}, art: true, fills: true, own3: true },
  gauge: { go: signal2.gauge, sample: 'states', use: ['rills','weight','gap','top'], set: {rills:26,gap:0.12}, art: true },
  jar: { go: signal2.jar, sample: 'states', use: ['pieces','thick','lean','weight','top'], set: {pieces:260,thick:1,lean:0}, art: true },
  bundle: { go: signal2.bundle, sample: 'cities', use: ['rills','bend','weight','ground','top'], set: {rills:26}, art: true },
  pinch: { go: signal2.pinch, sample: 'states', use: ['rills','bend','weight','hole','top'], set: {rills:24,hole:0.15}, art: true },
  crater: { go: signal2.crater, sample: 'world', use: ['levels','tall','weight','lean','spin','ground'], set: {levels:16,lean:38}, art: true, own3: true },
  necklace: { go: signal2.necklace, sample: 'world', use: ['hole', 'levels', 'weight'], set: { hole: 0.2, levels: 0, weight: 1 }, art: true },
  panels: { go: signal2.panels, sample: 'cities', use: ['levels','rills','plan'], set: {levels:4,rills:18}, art: true },
  cloudbox: { go: signal2.cloudbox, sample: 'world', use: ['pieces','plan','tall','weight','glow','lean','spin'], set: {pieces:700,lean:24}, art: true, own3: true },
  ledger: { go: signal2.ledger, sample: 'cities', use: ['rills','levels'], set: {rills:28,levels:3}, art: true },
  // fim do sinal
};
for (const k of DIAL_IDS) CHARTS['hud' + k[0].toUpperCase() + k.slice(1)] = { go: (L) => loneDial(L, k), sample: k === 'line' || k === 'spectrum' ? 'world' : 'cities', use: ['pieces', 'weight', 'tall', 'ground', ...(DIALS[k][3] > 1 ? ['mirror'] : [])], set: { pieces: 1, weight: 1, tall: 1, ground: ['screen', 'horizon', 'knobs', 'keys'].includes(k), mirror: false }, art: true };
/** Um instrumento sozinho, do tamanho da folha. */
function loneDial(L, k) {
  L.kit = kit(L);
  const P = L.P;
  const ar = DIALS[k][2];
  const own = k === 'list' || k === 'number' || k === 'keys' || k === 'scheme'; // estes já escrevem o número
  const cap = L.o.pins && L.q_tags !== false && !own ? clamp(Math.min(P.w, P.h) * 0.045, 8 * L.u, 26 * L.u) : 0;
  const w = Math.min(P.w * 0.94, (P.h - cap * 2.4) * (cap ? 0.92 : 0.86) * ar);
  const it = part(k, 0, 0, 1, 1, 0, Math.max(0, Math.round(L.o.pieces) - 1), { full: !!L.o.ground, down: !!L.o.mirror, t: L.o.tall, l: Math.max(1.4, (w / L.u) * 0.0026), text: L.o.axis !== false || k === 'list' || k === 'number' }); // essas duas são só texto
  drawPart(L, it, P.x + P.w / 2, P.y + P.h / 2 - cap * 1.2, w, w / ar, 0);
  if (cap) dialCaption(L, it, DIALS[k][3] === 1, P.x + P.w / 2, Math.min(P.y + P.h - cap * 0.7, P.y + P.h / 2 + w / ar / 2 + cap * 1.1), Math.max(w, Math.min(P.w * 0.94, cap * 22)), cap);
}
export const FAMILIES = [
  ['hud', ['flightdeck', ...DIAL_IDS.map((k) => 'hud' + k[0].toUpperCase() + k.slice(1))]],
  ['compare', ['bars', 'columns', 'stacked', 'full', 'lollipop', 'steps', 'before', 'picto', 'bubbles', 'radar', 'radial']],
  ['time', ['line', 'area', 'layers', 'river', 'calendar', 'events', 'rank', 'slope', 'spiral']],
  ['parts', ['pie', 'donut', 'rose', 'treemap', 'waffle', 'funnel', 'sunburst', 'mekko', 'venn']],
  ['relate', ['scatter', 'heat', 'flow', 'network', 'chord', 'arcs', 'parallel']],
  ['spread', ['histogram', 'swarm', 'box', 'violin', 'ridge', 'pyramid']],
  ['maps', ['mapelastic', 'mapscene', 'mapglobe', 'mapflow', 'maplines', 'mapletters', 'mapbubbles', 'map']],
  ['show', ['number', 'rings']],
  ['flat', ['elastic', 'poster', 'sorted', 'relief', 'quilt', 'interlink', 'sunstrip', 'scalearch', 'emblems', 'chainlinks', 'suntapes', 'rosewindow', 'patchframe', 'bricktunnel', 'cutouts', 'crossglass', 'panels', 'stripefield', 'letterposter', 'overprint', 'scraps', 'inkcard', 'fans', 'pinwheels', 'torn', 'corners', 'quilling', 'kirigami', 'bricks', 'necklace', 'cornerrings', 'partition', 'spindle', 'track', 'totem', 'beads', 'agate', 'trunk', 'pixelring', 'prisms', 'confetti']],
  ['cloth', ['weave', 'plait', 'strips', 'fan', 'capsules', 'ribbons', 'gradbars', 'chutes', 'barcode', 'lanes', 'crossings', 'plaidgrid', 'plaid', 'lightpanels', 'lightsteps', 'finesteps', 'ribbars', 'squeeze', 'glowcards', 'crosslines', 'hudbars', 'gauge', 'gelblots', 'gelrun', 'lightstrips', 'waveribbons', 'overplan', 'spectra', 'glass', 'rain', 'holo', 'micro', 'dotpanels']],
  ['pixel', ['letters', 'splits', 'dashes', 'tiles', 'dotrows', 'mesh', 'lens', 'stitch', 'dotring', 'globe', 'wheel', 'signlayers', 'signrows', 'labwafer', 'wafer', 'dotcensus', 'dotweek', 'dotstars', 'fieldpattern', 'pixelstar', 'pixelburst', 'pixelquilt', 'pixelcloud', 'pixtotem', 'tagmass', 'sift', 'marker', 'gridfunnel', 'nodefield', 'voxelswarm', 'hours', 'jar', 'clumps', 'dotpool', 'ledger', 'redacted', 'kinship']],
  ['block', ['pleats', 'facets', 'cubes', 'boxes', 'glowslabs', 'glowblocks', 'floors', 'plates', 'tubes', 'torus', 'city', 'crystal', 'isocity', 'voxels', 'ledcube', 'ledposter', 'islands', 'massif', 'worm', 'glide', 'mapstack']],
  ['relief', ['terrain', 'range', 'engraved', 'heights', 'crater', 'twinhills', 'ringrelief', 'wiresite', 'wiregarden', 'digitmesh', 'cornerspire', 'cubeflow', 'strata3d', 'fallsline', 'splash', 'flowbox', 'scanbox', 'cloudbox', 'gravity', 'curtains']],
  ['thread', ['threads', 'bloom', 'currents', 'circuit', 'tower', 'strands', 'petals', 'harmonic', 'burst', 'sunrays', 'phasewave', 'horizonwave', 'spring', 'bundle', 'pinch', 'lightpinch', 'lightfunnel', 'threadcones', 'threadtree', 'rootflow', 'codefan', 'cablerack', 'cableloops', 'board', 'chips', 'bloomcurve', 'arcgrid', 'routeboard', 'netgrid', 'lightbeams', 'stems']],
  ['heat', ['heatstack', 'heatglobe', 'heatroads', 'heattide', 'heatline', 'heatdots', 'heatridge', 'softridge', 'shades', 'papercut', 'film', 'dial', 'discs']],
  ['light', ['cosmos', 'iris', 'veils', 'gel', 'flarefield', 'swarmtrail', 'pulses', 'flares', 'starbursts', 'tunnel', 'vortex', 'aurora', 'planet', 'vinyl', 'kaleido', 'helix', 'flames', 'bolts', 'prisma', 'lasers', 'neon']],
  ['liquid', ['silk', 'smoke', 'chrome', 'drip', 'moire']],
  ['cell', ['blobs', 'cells', 'drops', 'bokeh', 'soap', 'ferro', 'jelly', 'flakes', 'vitral']],
  ['panel', ['opsdesk', 'cockpit', 'chipboard', 'coredeck', 'orbitdeck', 'globescan', 'netdial', 'flightchart', 'airspace', 'scope', 'sitegrid', 'rails', 'orbits']],
];

const COVER_SIDES = { left: ['foot', 'l'], leftTop: ['top', 'l'], right: ['foot', 'r'], rightTop: ['top', 'r'], low: ['foot', ''], high: ['top', ''], over: ['foot', ''], overTop: ['top', ''] };
export const DEFAULTS = { figSize: 1, cover: 'none', coverShare: 0, coverGap: 0, coverVeil: 0.75, coverFacts: 3, pins: true, pinsTop: -1, pinsLow: 1, pinsSize: 1, pinsFar: 1, scaleKey: true, linkSize: 1, linkLine: 1, linkSpace: 0, linkBar: true, linkRank: true, aidRank: false, aidLast: false, aidCols: false, wSum: 1, wDist: 1, wWave: 1, wDial: 1, wTrack: 1, wRank: 1, wLast: 1, wCols: 1, strand: 'fan', guard: true, form: 'auto', dots: 'mix', density: 1, zoom: 1, panX: 0, panY: 0, focus: 0.5, loupes: 3, loupeSize: 1, zoomIn: 6, sheer: 1, trail: 1, folds: 5, blur: 1, split: 1, shine: 1, tint: 1, melt: 1, wall: 'bands', bands: 5, rills: 4, orbit: false, figure: 'mix', pull: 1, stretch: 'breathe', tie: true, area: 'auto', proj: 'natural', globe: 'dots', tall: 1, lean: 0, glow: 1, fadeTo: 'next', fadeAt: 0, fadeTurn: 0, adds: false, back: 'none', backSize: 1, photoHow: 'whole', photoTint: 0.35, photoZoom: 1, aid: 'none', aidLook: 'hud', aidSize: 0.26, links: 4, linkBy: 'high', aidSum: true, aidDist: true, aidWave: true, aidDial: false, aidTrack: true, aidFrame: true, aidNet: false, aidCross: false, cutLo: 0, cutHi: 1, contrast: 1, from: 0, to: 1, colorCurve: 1, colorBy2: 'value', own: null, climb: 'color', symbolBy: 'value', symbolCurve: 1, sizeBy: 'value', sizeLo: 1, sizeHi: 1, sizeCurve: 1, turnBy: 'value', turnLo: 0, turnHi: 0, turnCurve: 1, turnSnap: 0, seeBy: 'value', seeLo: 1, seeHi: 1, seeCurve: 1, plan: 0, wave: 'wave', force: 1, tones: 'steps', flip: false, steps: 4, order: 0, warp: 0, even: true, glyphs: 'mix', smooth: true, mirror: false, tidy: 0.5, spin: 0, bend: 1, gap: 0.25, round: 0, sort: 'auto', top: 0, agg: 'sum', values: true, axis: true, legend: true, colorBy: 'auto', textSize: 1, hole: 0.55, weight: 1, curve: true, zero: false, scale: 'same', turns: 0, pieces: 100, bins: 0, apart: false, soft: 1, overlap: 1, levels: 9, sized: true, trend: false, log: 'auto', goal: 0, ground: true, across: 'auto', icons: 'none', iconSize: 1, iconTop: 60, iconC: 'auto', jitter: 0, rimW: 0, rimC: 'bg', bare: false, lineW: 1, lineDash: 'solid', knots: 0, guide: 1, colorShift: 0, colorN: 0 };

/**
 * A peça inteira em marcas.
 * @param {object} q { table, chart, opts, map, W, H, n (cores), ramp, lang, measure, at (0 a 1: passar pelas colunas), title, sub, source, prefix, suffix }
 */
// a mesma tabela é relida a cada quadro da animação: guarda a leitura
const READ = new WeakMap();
function frameOf(table, args) {
  if (!READ.has(table)) READ.set(table, new Map());
  const kept = READ.get(table);
  const key = JSON.stringify(args);
  if (!kept.has(key)) {
    if (kept.size > 24) kept.clear();
    kept.set(key, readFrame(table, args));
  }
  return { ...kept.get(key) };
}

// três fatos da tabela, pra capa: quantos valores, o maior e o menor
const FACTS = new WeakMap();
/** Os avisos da legenda em japonês. */
const NOTE_JA = [
  [/^Each cell is an average$/, () => '各セルは平均値'], [/^Averaged to fit$/, () => '収まるように平均しています'], [/^Highest ([\d,]+)$/, (n) => `上位${n}件`],
  [/^(?:Highest|Top) (\S+) of (\S+)$/, (a, b) => `${b}件中 上位${a}件`], [/^First (\S+) of (\S+) columns$/, (a, b) => `${b}列中 最初の${a}列`], [/^First (\S+) of (\S+)$/, (a, b) => `${b}件中 最初の${a}件`],
  [/^(\S+) of (\S+)$/, (a, b) => `${b}件中${a}件`], [/^Sum of (\S+) columns$/, (n) => `${n}列の合計`], [/^Average of (\S+) columns$/, (n) => `${n}列の平均`], [/^Highest of (\S+) columns$/, (n) => `${n}列の最大`],
  [/^Each piece is (.+)$/, (v) => `1個 = ${v}`], [/^One dot is worth (.+)$/, (v) => `点1つ = ${v}`], [/^1 of every (\S+) of (\S+)$/, (a, b) => `${b}件から${a}件ごとに1件`], [/^(\S+) names not found on the map$/, (n) => `地図にない名前: ${n}件`],
  [/^Size ignores the minus sign$/, () => '大きさはマイナス記号を無視します'], [/^(\S+) values, one symbol each$/, (n) => `${n}件、1件に1つの記号`], [/^(\S+) items, one group per row$/, (n) => `${n}件、1行に1グループ`],
];
const noteJa = (t) => {
  for (const [re, go] of NOTE_JA) if (re.test(t)) return t.replace(re, (_, ...a) => go(...a));
  return t;
};
const LEG = /[gjpqyçQ,;]/;
const TALL = /[^acemnopqrsuvwxyzgç.,\-\s]/;
/** Alguma perna de letra encosta numa letra alta da linha seguinte? */
function legsHit(lines, wide, align) {
  const all = lines.map((t) => wide(t));
  const most = Math.max(...all);
  const spots = (t, i, re) => {
    const x0 = align === 'r' ? most - all[i] : align === 'c' ? (most - all[i]) / 2 : 0;
    return [...t].map((ch, k) => re.test(ch) && [x0 + wide(t.slice(0, k)), x0 + wide(t.slice(0, k) + ch)]).filter(Boolean);
  };
  return lines.slice(1).some((t, i) => spots(lines[i], i, LEG).some(([a, b]) => spots(t, i + 1, TALL).some(([c, d]) => a < d + 2 && c < b + 2)));
}
function factsOf(table, q, o, fmt, day, lang) {
  const key = JSON.stringify([q.map, o.agg, lang, q.ja, q.prefix, q.suffix]);
  const was = FACTS.get(table);
  if (was?.key === key) return was.list;
  // latitude e longitude são o lugar do ponto, não o que a tabela mede
  const nums = table.cols.map((c, i) => (c.type === 'num' ? i : -1)).filter((i) => i >= 0);
  const told = nums.filter((i) => !maps.isSpot(table.cols[i].name));
  const map = told.length && told.length < nums.length && !q.map?.vals?.length ? { ...q.map, vals: told } : q.map;
  const f = frameOf(table, { map, agg: o.agg, lang, keep: true, sort: 'none', wide: 60, spread: true });
  let [n, hi, lo] = [0, null, null];
  f.names.forEach((name, r) => f.series.forEach((s) => {
    const v = s.vals[r];
    if (v == null) return;
    n++;
    const who = day(String(name));
    const at = `${who}${f.series.length > 1 ? ' ' + (s.name.length < 12 ? s.name.replace(/ /g, '\u00a0') : s.name) : ''}`; // "4 dez" não quebra no meio
    if (!hi || v > hi.v) hi = { v, at, who };
    if (!lo || v < lo.v) lo = { v, at, who };
  }));
  const en = lang === 'en';
  const list = n && q.ja ? [`${n.toLocaleString('ja-JP')}件`, [`最大: ${fmt(hi.v)}`, hi.at, hi.who], [`最小: ${fmt(lo.v)}`, lo.at, lo.who]] : n ? [`${n.toLocaleString(en ? 'en-US' : 'pt-BR')} ${en ? 'values' : 'valores'}`, [`${en ? 'Highest' : 'Maior'}: ${fmt(hi.v)}`, hi.at, hi.who], [`${en ? 'Lowest' : 'Menor'}: ${fmt(lo.v)}`, lo.at, lo.who]] : [];
  FACTS.set(table, { key, list });
  return list;
}
/**
 * Nome cortado na tabela da pessoa: antes de cortar, a letra encolhe um pouco ou o nome vira
 * duas linhas. Só troca quando o lugar está livre de outros textos.
 */
function wholeNames(marks, cuts, m, W, H, folds) {
  const boxOf = (x, t = x.t, s = x.s, y = x.y) => {
    const w = m(t, s, x.w || 500);
    const x0 = x.x - (x.al === 'r' ? w : x.al === 'c' ? w / 2 : 0);
    const y0 = y - (x.b === 'm' ? s * 0.5 : x.b === 't' ? 0 : s * 0.85);
    return [x0, y0, x0 + w, y0 + s];
  };
  const texts = marks.filter((x) => x.k === 'text' && x.t && !x.rot);
  const free = (me, b) => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H && !texts.some((x) => x !== me && ((q) => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1])(boxOf(x)));
  const turned = marks.filter((x) => x.k === 'text' && x.rot).length;
  for (const x of marks.filter((x) => x.k === 'text' && x.t)) {
    const c = cuts.get(x.t);
    if (!c) continue;
    const ratio = c.room / m(c.t, x.s, x.w || 500);
    if (ratio >= 0.74) {
      const s = x.s * Math.min(1, ratio);
      if (x.rot || free(x, boxOf(x, c.t, s))) (x.t = c.t), (x.s = s);
      continue;
    }
    const two = halves(c.t);
    if (two.length < 2) continue;
    if (x.rot) {
      const s = x.s * Math.min(1, c.room / Math.max(...two.map((t) => m(t, x.s, x.w || 500))));
      if (s < x.s * 0.66 || turned > 18) continue;
      foldOf({ folds }, c.t, two);
      const [dx, dy] = [-Math.sin(x.rot) * s * 0.54, Math.cos(x.rot) * s * 0.54];
      const low = { ...x, t: two[1], s, x: x.x + dx, y: x.y + dy };
      Object.assign(x, { t: two[0], s, x: x.x - dx, y: x.y - dy });
      marks.splice(marks.indexOf(x) + 1, 0, low);
      continue;
    }
    const s = x.s * Math.min(1, c.room / Math.max(...two.map((t) => m(t, x.s, x.w || 500))));
    if (s < x.s * 0.7) continue;
    const y = x.b === 'm' ? x.y - s * 0.54 : x.b === 't' ? x.y : x.y - s * 1.08;
    if (!two.every((t, i) => free(x, boxOf(x, t, s, y + i * s * 1.08)))) continue;
    foldOf({ folds }, c.t, two);
    const low = { ...x, t: two[1], s, y: y + s * 1.08 };
    Object.assign(x, { t: two[0], s, y });
    marks.splice(marks.indexOf(x) + 1, 0, low);
    texts.push(low);
  }
}

/** Na tabela da pessoa, um texto nunca fica em cima do outro nem sai da arte: anda uma linha ou, sem lugar, some e o painel avisa. */
/** Nome cortado na beira volta pra dentro; o que cai embaixo de painel ou de título sai de cena. */
function tidyNames(marks, m, W, H, u, skipped, over) {
  const box = (x) => {
    const w = m(x.t, x.s, x.w || 500, x.tk);
    const left = x.x - (x.al === 'c' ? w / 2 : x.al === 'r' ? w : 0);
    const top = x.b === 't' ? x.y : x.b === 'm' ? x.y - x.s * 0.5 : x.y - x.s * 0.8;
    return [left, top, left + w, top + x.s * 0.85];
  };
  const words = marks.filter((x) => x.k === 'text' && x.t && !x.rot);
  const fixed = words.filter((x) => x.head && (x.role === 'aid' || !over)).map(box);
  const gone = new Set();
  for (const x of words) {
    if (x.head) continue;
    let b = box(x);
    const edge = 6 * u;
    if (b[2] - b[0] < W * 0.6) {
      if (b[0] < -1) x.x += edge - b[0];
      else if (b[2] > W + 1) x.x -= b[2] - W + edge;
    }
    if (x.s < H * 0.1) {
      if (b[1] < -1) x.y += edge - b[1];
      else if (b[3] > H + 1) x.y -= b[3] - H + edge;
    }
    b = box(x);
    if (fixed.some((f) => Math.min(b[2], f[2]) - Math.max(b[0], f[0]) > 2 * u && Math.min(b[3], f[3]) - Math.max(b[1], f[1]) > 2 * u)) gone.add(x);
  }
  if (!gone.size) return;
  const keep = marks.filter((x) => !gone.has(x));
  marks.length = 0;
  for (const x of keep) marks.push(x);
  if (skipped) skipped.names = true;
}
function settle(marks, m, W, H, skipped, isName) {
  const list = marks.filter((x) => x.k === 'text' && x.t && !x.rot);
  if (list.length > 700) return;
  const boxOf = (x) => {
    const w = m(x.t, x.s, x.w || 500);
    const x0 = x.x - (x.al === 'r' ? w : x.al === 'c' ? w / 2 : 0);
    const y0 = x.y - (x.b === 'm' ? x.s * 0.4 : x.b === 't' ? 0 : x.s * 0.8);
    return [x0, y0, x0 + w, y0 + x.s * 0.8];
  };
  const laid = [];
  const gone = new Set();
  const hits = (x, b) => laid.some((q) => Math.min(q[2], b[2]) - Math.max(q[0], b[0]) > x.s * 0.18 && Math.min(q[3], b[3]) - Math.max(q[1], b[1]) > x.s * 0.22);
  // título e legenda primeiro, depois nomes, depois números
  const turn = (x) => (x.head ? 0 : isName(x.t) ? 1 : 2);
  for (const x of [...list].sort((a, b) => turn(a) - turn(b))) {
    if (x.head) { laid.push(boxOf(x)); continue; }
    let b = boxOf(x);
    const w = b[2] - b[0];
    if (w < W * 0.7) (x.x += Math.max(0, W * 0.008 - b[0]) - Math.max(0, b[2] - W * 0.992)), (b = boxOf(x));
    if (hits(x, b)) {
      const y = x.y;
      const step = [-1, 1, -2, 2].find((k) => ((x.y = y + k * x.s * 1.1), (b = boxOf(x)), b[1] > 0 && b[3] < H && !hits(x, b)));
      if (step === undefined) {
        gone.add(x);
        skipped[turn(x) === 1 ? 'names' : 'values'] = true;
        continue;
      }
    }
    laid.push(b);
  }
  if (gone.size) for (let i = marks.length - 1; i >= 0; i--) if (gone.has(marks[i])) marks.splice(i, 1);
}

// escrever número e data é o que mais pesa, e o painel refaz a conta várias
// vezes por clique com os mesmos valores: cada um é escrito uma vez só
const forms = new Map();
const wrote = new Map();
function write(id, v, make, value = v) {
  let form = forms.get(id);
  if (!form) forms.set(id, (form = make()));
  let said = wrote.get(id);
  if (!said) wrote.set(id, (said = new Map()));
  let t = said.get(v);
  if (t === undefined) {
    if (said.size > 20000) said.clear();
    said.set(v, (t = form.format(value)));
  }
  return t;
}

export function layout(q) {
  // sem título, a capa vira só a arte, sangrando na página inteira
  const alone = q.heads === false;
  if (alone) q = { ...q, title: '', sub: '', source: '' };
  // texto tirado não deixa buraco: o gráfico ocupa o lugar dele
  else for (const k of ['title', 'sub', 'source']) if (q.edits?.[k]?.hide && q[k]) q = { ...q, [k]: '' };
  const { table, W, H, lang } = q;
  const chart = CHARTS[q.chart] || CHARTS.bars;
  // peça de arte usa a cor lisa: a trama já é o desenho
  const plain = chart.art && !chart.fills;
  const o = { ...DEFAULTS, ...TYPE_BASE, ...chart.set, ...q.opts };
  const full = alone && !q.bare && o.cover && o.cover !== 'none';
  if (q.tags === false) Object.assign(o, { values: false, axis: false, legend: false, aid: 'none' });
  const u = Math.sqrt(W * H) / 1100;
  const marks = [];
  const loc = q.ja ? 'ja-JP' : lang === 'en' ? 'en-US' : 'pt-BR';
  const num = (v, d, compact, least = 0) =>
    write(`${loc} ${d} ${least}${compact ? ' c' : ''}`, Object.is(v, -0) ? '-0' : v, () => new Intl.NumberFormat(loc, { maximumFractionDigits: d, minimumFractionDigits: least, ...(compact ? { notation: 'compact' } : {}) }), v);
  // o texto de um valor volta a ser número: é assim que o apoio acha cada peça
  const read = new Map();
  const want = ['0', '1', '2'].includes(String(o.decimals)) ? +o.decimals : null;
  let clash = false; // dois valores diferentes escritos igual: 1,1 mi e 1,1 mi
  let fine = false;
  const called = new Set();
  const late = []; // textos da capa que dependem do que o gráfico mostrou
  const isValue = (t) => read.has(t);
  const folds = new Map(); // pedaço de nome da tabela da pessoa → [o nome inteiro, qual linha]
  const isName = (t) => (called.has(String(t)) || called.has(folds.get(String(t))?.[0])) && !(read.has(t) && !/\p{L}/u.test(String(t)));
  const fmt = (v) => {
    if (v == null || !Number.isFinite(v)) return '–';
    const a = Math.abs(v);
    const compact = o.short !== false && a >= 1e5;
    let t;
    if (compact) {
      const base = q.ja ? 1e4 : 1e3;
      const d = want ?? (fine ? (a / base ** Math.floor(Math.log(a) / Math.log(base) + 1e-9) >= 100 ? 1 : 2) : 1);
      t = num(v, d, true, want ?? (fine ? d : 0));
    } else if (want != null) t = num(v, want, false, want);
    else if (q.own) {
      const d = decimalsOf(table, q.map, v);
      t = num(v, d, false, a >= 0.01 ? Math.min(d, 2) : 0);
    } else t = num(v, a >= 100 || Number.isInteger(v) ? 0 : a >= 1 ? 1 : a >= 0.01 ? 2 : 4);
    const all = `${q.prefix || ''}${t}${q.suffix || ''}`;
    if (compact && read.has(all) && Math.abs(read.get(all) - v) > a * 1e-9) clash = true;
    read.set(all, v);
    return all;
  };
  /** Número da escala: exato, com as casas que ele tiver. */
  const tick = (v) => {
    const a = Math.abs(v);
    const compact = o.short !== false && a >= 1e5;
    const base = q.ja ? 1e4 : 1e3;
    const m = compact ? a / base ** Math.floor(Math.log(a) / Math.log(base) + 1e-9) : a;
    let d = 0;
    while (d < 4 && Math.abs(m - +m.toFixed(d)) > m * 1e-9) d++;
    const all = `${q.prefix || ''}${num(v, Math.max(d, compact ? 1 : 0), compact)}${q.suffix || ''}`;
    read.set(all, v);
    return all;
  };
  const dateOf = (iso) => new Date(iso + 'T00:00:00Z');
  const day = (iso, long) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    return write(`${loc} ${long ? 'l' : 's'}`, iso, () => new Intl.DateTimeFormat(loc, long ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }), dateOf(iso)).replace('.', '').replace(long ? '\0' : ' de ', ' ');
  };
  const month = (iso) => write(`${loc} m`, iso, () => new Intl.DateTimeFormat(loc, { month: 'short', timeZone: 'UTC' }), dateOf(iso)).replace('.', '');
  // ---- moldura: título em cima, fonte embaixo, legenda entre os dois
  const pad = (q.bare ? 0.03 : 0.055) * Math.sqrt(W * H) * (o.margin ?? 1);
  const P = { x: pad, y: pad, w: W - pad * 2, h: H - pad * 2 };
  const [titleW, track] = [o.titleWeight || 700, o.titleGap || 0];
  const m = (t, s, w, role) => q.measure(t, s, w, role) + (role === 'title' ? track : o[role + 'Gap'] || 0) * s * String(t).length;
  const side = sideOf(o.align);
  const [subSide, sourceSide] = [sideOf(o.subAlign, o.align), sideOf(o.sourceAlign, o.align)];
  const paras = (t) => String(t).trim().split(/\s*\n\s*/).length;
  const wrap = (text, size, weight, room, most, role) => {
    const out = [''];
    // Enter no texto é quebra de linha de verdade
    String(text).trim().split(/\s*\n\s*/).forEach((para, i) => {
      if (i) out.push('');
      for (const word of para.split(/[ \t]+/).filter(Boolean)) {
        const t = out.at(-1) ? `${out.at(-1)} ${word}` : word;
        if (m(word, size, weight, role) > room && /[\u3040-\u30ff\u3400-\u9fff]/.test(word)) {
          // japonês não tem espaço: quebra entre letras, sem começar a linha com vírgula, ponto ou vogal longa
          if (out.at(-1)) out[out.length - 1] += ' ';
          for (const c of word.match(/[A-Za-z0-9.,%]+|./gu)) {
            const line = out.at(-1) + c;
            if (m(line, size, weight, role) <= room || !out.at(-1) || /^[、。」』）ーっゃゅょッャュョ・%]/.test(c)) out[out.length - 1] = line;
            else out.push(c);
          }
        } else if (m(t, size, weight, role) <= room || !out.at(-1)) out[out.length - 1] = t;
        else out.push(word);
      }
    });
    if (out.length > most) {
      out.length = most;
      let t = out[most - 1];
      while (t && m(t + '…', size, weight, role) > room) t = t.slice(0, -1);
      out[most - 1] = t.trimEnd() + '…';
    }
    return out.filter(Boolean);
  };
  const add = (x) => marks.push(x);
  const S = o.textSize;
  // cada composição é um lado e, se for coluna, em que ponta ela fica
  const asked = o.cover && o.cover !== 'none' && q.title && !q.bare ? o.cover : '';
  const [cover, col] = asked ? COVER_SIDES[asked] || [asked, W / H > 1.2 ? 'l' : ''] : ['', ''];
  const over = asked === 'over' || asked === 'overTop';
  let band = null; // onde fica o texto da capa, em altura de papel
  // tela deitada: o título fica numa coluna e a arte sangra pelo outro lado
  const wide = cover && !!col;
  const share = o.coverShare > 0.1 ? o.coverShare : 0;
  const colW = Math.min(W * (share || 0.38), W * 0.92 - pad * 2.6);
  const split = pad * 1.6 + colW;
  const air = asked ? o.coverGap : 0; // vão a mais entre o texto e a imagem
  let keyAt = null;
  let credit = true;
  if (cover) {
    const T = wide ? { ...P, w: colW, x: col === 'r' ? P.x + P.w - colW : P.x } : { ...P };
    // capa: o título na maior letra que couber na largura, em uma ou duas linhas
    const words = String(q.title).split(/\s+/).length;
    const track0 = track - 0.035;
    const wideOf = (t, s) => q.measure(t, s, titleW, 'title') + track0 * s * String(t).length;
    let best = null;
    const forced = paras(q.title) > 1 ? String(q.title).trim().split(/\s*\n\s*/) : null;
    const long = words > 9 && !forced;
    // título comprido: uma quebra só por número de linhas, com as linhas parelhas
    const even = (parts, lines) => {
      const out = [];
      const all = parts.join(' ').length;
      let said = 0;
      for (const p of parts) {
        const at = Math.min(lines - 1, Math.floor(((said + p.length / 2) / all) * lines));
        out[at] = out[at] ? `${out[at]} ${p}` : p;
        said += p.length + 1;
      }
      return out.filter(Boolean);
    };
    for (let lines = forced?.length || (long ? 2 : 1); lines <= (forced?.length || (long ? Math.min(7, words) : Math.min(wide ? 5 : 3, words))); lines++) {
      // quebra que deixa as linhas do tamanho mais parecido
      const parts = String(q.title).split(/\s+/);
      const cut = (from, left) => (left === 1 ? [[parts.slice(from).join(' ')]] : Array.from({ length: parts.length - from - left + 1 }, (_, i) => cut(from + i + 1, left - 1).map((r) => [parts.slice(from, from + i + 1).join(' '), ...r])).flat());
      for (const c of forced ? [forced] : long ? [even(parts, lines)] : cut(0, lines)) {
        const s = Math.min((T.w * o.titleWide) / Math.max(...c.map((t) => wideOf(t, 1))), (H * (wide ? 0.58 : Math.max(0.3, share * 0.8))) / (lines * 0.86));
        const w = c.map((t) => wideOf(t, 1));
        const area = s * lines ** 0.3 * (w.reduce((a, b) => a + b, 0) / w.length / Math.max(...w)) ** 0.8 * (lines > 1 && c.some((t) => t.length < 3) ? 0.6 : 1); // artigo sozinho numa linha, só em último caso
        if (!best || area > best.area) best = { area, s: s * Math.min(1.4, o.titleSize ?? 1), c };
      }
    }
    if (best) {
      const { c } = best;
      let { s } = best;
      const small = 20 * u * S;
      const [subS, factS] = [small * o.subSize, small * o.factSize];
      const big = Math.max(subS, factS);
      const more3 = (Math.max(0, o.subLead - 1) * 3.75 + Math.max(0, o.subLines - 3) * 1.25 * o.subLead) * subS;
      const facts = factsOf(table, q, o, fmt, day, lang).slice(0, o.coverFacts);
      const slim = (q.sub ? P.w * 0.34 : P.w / 3) - small * 0.8;
      // crédito que não cabe na coluna ganha a linha inteira embaixo, em vez de sair cortado
      const below = cover === 'top' && !wide && q.source && (wrap(q.source, small, 500, slim, 1)[0].endsWith('…') || (q.sub && wrap(q.sub, subS, o.subWeight, slim, 2, 'sub').at(-1).endsWith('…')));
      const under = big * (wide ? 9.2 : below ? 6.4 : 5.3) + more3;
      // linhas bem juntas, a não ser que a perna de uma letra (g, p, y) caia em cima de uma letra alta da linha de baixo
      const lead = (legsHit(c, (t) => m(t, 100, titleW, 'title'), o.align) ? 1 : 0.86) * o.titleLead;
      const blockOf = (z) => (c.length * lead + 0.06) * z;
      const floor = P.y + P.h - (q.source ? 19 * u * S * (o.sourceSize ?? 1) * 1.7 : 0);
      if (wide) {
        // tela baixa: título de várias linhas empurrava os dados e a legenda pra fora do papel
        const rest = under + small * 2.6;
        const over = floor - blockOf(s) - rest < pad * 0.3;
        if (over) s = Math.max(s * 0.4, Math.min(s, (floor - P.y - rest) / blockOf(1)));
      } else if (share) s = Math.min(s, Math.max(30 * u, (H * share - under - small) / blockOf(1)));
      // acima do que cabe na coluna ele ainda cresce, por cima da imagem, até a borda do papel
      const ask = ((o.titleSize ?? 1) - 1.4) / 2.1;
      if (ask > 0) {
        const wideNow = Math.max(...c.map((t) => wideOf(t, 1)));
        const most = Math.min((W - pad * 1.2 - (side === 1 ? W - T.x - T.w : T.x)) / wideNow, (floor - P.y - under - small * 2.6) / blockOf(1));
        if (most > s) s += (most - s) * Math.min(1, ask);
      }
      const tall = s * lead;
      const block = blockOf(s);
      const put = (y0) => c.forEach((t, i) => add({ k: 'text', role: 'title', x: T.x + T.w * side - (side ? 0 : s * 0.045), y: y0 + i * tall - s * 0.12, t, s, w: titleW, gap: track0, al: o.align || 'l', b: 't', c: 'fg', head: true }));
      const row = (y0) => {
        const cells = [q.sub, ...facts].filter(Boolean).slice(0, 4);
        const each = wide ? T.w / 2 : (P.w * (q.sub ? 0.66 : 1)) / Math.max(cells.length - (q.sub ? 1 : 0), q.sub ? 2 : 3);
        // a descrição é a mais comprida: ganha um terço da linha
        const first = wide || !q.sub ? each : P.w * 0.34;
        // o crédito sobe pra cá quando a arte ocupa o pé da página
        const up = cover === 'top' && !wide && q.source;
        let own = up ? wrap(q.source, small, 500, first - small * 0.8, 1) : [];
        credit = !own.length;
        if (below) {
          add({ k: 'text', role: 'source', x: T.x, y: y0 + big * 4.25 + more3, t: wrap(q.source, small, 500, P.w, 1)[0], s: small, w: 500, al: 'l', b: 't', c: 'soft', head: true });
          own = [];
        }
        // nome e série não couberam nas duas linhas: fica só o nome, inteiro
        const told = (t) => {
          const both = wrap(t[1], factS, o.factWeight, each - small * 0.8, 2, 'fact');
          return both.at(-1)?.endsWith('…') && t[2] && t[2] !== t[1] ? wrap(t[2], factS, o.factWeight, each - small * 0.8, 2, 'fact') : both;
        };
        const cell = (t, i) => (Array.isArray(t) ? [t[0], ...told(t)] : wrap(t, i ? factS : subS, i ? o.factWeight : o.subWeight, ((i ? each : first) - small * 0.8) * (i ? 1 : o.subWide), own.length ? 2 : Math.max(3, o.subLines), i ? 'fact' : 'sub').concat(i ? [] : own)).forEach((l, j) => add({ k: 'text', role: i ? 'micro' : 'sub', x: T.x + (wide ? (i % 2) * each : i ? first + (i - 1) * each : 0) + (i || o.subAlign === 'auto' ? 0 : (first - small * 0.8) * subSide), y: y0 + (wide && i > 1 ? big * 4.2 + more3 : 0) + j * (i ? factS : subS * o.subLead) * 1.25, t: l, s: i ? factS : subS, w: i ? 600 : 500, al: i || o.subAlign === 'auto' ? 'l' : o.subAlign, b: 't', c: i ? 'fg' : 'soft', head: true }));
        const from = cells.length - facts.length;
        cells.forEach((t, i) => (i < from ? cell(t, i) : late.push((list) => cell(list?.[i - from] ?? t, i))));
      };
      if (wide) {
        const end = P.y + P.h - (q.source ? 19 * u * S * (o.sourceSize ?? 1) * 1.7 : 0);
        if (cover === 'top') (put(P.y), row(P.y + block + small * 1.2), (keyAt = { x: T.x, w: T.w, y: P.y + block + small * 1.2 + under }));
        else (put(end - block), row(end - block - under), (keyAt = { x: T.x, w: T.w, y: end - block - under - small * 2.6 }));
        band = col === 'r' ? [W - split, W, 'x'] : [0, split, 'x'];
        (P.w = W - split - pad - air * W), (P.x = col === 'r' ? pad : split + air * W);
      } else if (over) {
        // o texto por cima da imagem, com um fundo que a pessoa regula
        const end = P.y + P.h - (q.source ? 19 * u * S * (o.sourceSize ?? 1) * 1.7 : 0);
        const top = cover === 'top';
        const edge = top ? P.y + block + small * 0.4 + under + small * 2.2 : end - block - under - small * 4;
        if (o.coverVeil > 0) add({ k: 'rect', x: 0, y: top ? 0 : edge, w: W, h: top ? edge : H - edge, c: 'bg', see: o.coverVeil, crisp: 1, solid: true, key: true, head: true });
        if (top) (put(P.y), row(P.y + block + small * 0.4), (keyAt = { x: T.x, w: T.w, y: P.y + block + small * 0.4 + under, edge }));
        else (put(end - block), row(end - block - under), (keyAt = { x: T.x, w: T.w, y: end - block - under - small * 2.6, edge }));
        band = top ? [0, edge] : [edge, H];
      } else if (cover === 'top') {
        put(P.y);
        row(P.y + block + small * 0.4);
        const h = Math.max(block + small * 0.4 + under, share * H);
        band = [0, P.y + h];
        (P.y += h + air * H), (P.h -= h + air * H);
      } else {
        const h = Math.max(block + under + small * 0.6, share * H);
        const end = P.y + P.h - (q.source ? 19 * u * S * (o.sourceSize ?? 1) * 1.7 : 0);
        put(end - block);
        row(end - block - under);
        P.h = end - h - P.y;
        band = [P.y + P.h, H];
        P.h -= air * H;
        P.foot = P.y + P.h;
      }
    }
  } else if (q.title) {
    let s = 78 * u * (o.titleSize ?? 1);
    // título comprido encolhe até caber em duas linhas
    while (s > 30 * u && (wrap(q.title, s, titleW, P.w * o.titleWide, 9, 'title').length > Math.max(2, paras(q.title)) || String(q.title).split(/\s+/).some((w) => m(w, s, titleW, 'title') > P.w))) s *= 0.94;
    for (const line of wrap(q.title, s, titleW, P.w * o.titleWide, Math.max(3, paras(q.title)), 'title')) (add({ k: 'text', role: 'title', x: P.x + P.w * side - (side ? 0 : s * 0.03), y: P.y, t: line, s, w: titleW, gap: track, al: o.align || 'l', b: 't', c: 'fg', head: true }), (P.y += s * 1.02 * o.titleLead), (P.h -= s * 1.02 * o.titleLead));
    P.y += s * 0.12;
    P.h -= s * 0.12;
  }
  if (q.sub && !cover) {
    const s = 27 * u * S * (o.subSize ?? 1);
    for (const line of wrap(q.sub, s, o.subWeight, P.w * o.subWide, Math.max(o.subLines, paras(q.sub)), 'sub')) (add({ k: 'text', role: 'sub', x: P.x + P.w * subSide, y: P.y, t: line, s, w: 500, al: 'lcr'[subSide * 2], b: 't', c: 'soft', head: true }), (P.y += s * 1.25 * o.subLead), (P.h -= s * 1.25 * o.subLead));
  }
  if (!cover && (q.title || q.sub)) (P.y += 22 * u), (P.h -= 22 * u);
  const foot = cover === 'foot' || wide ? H - pad : P.y + P.h;
  if (q.source && !cover) P.h -= 19 * u * S * (o.sourceSize ?? 1) * 2;
  // painel de apoio não fica atrás do título: usa só a parte livre da imagem
  if (over && band && o.aid && o.aid !== 'none') {
    const [y0, y1] = band[0] <= 0 ? [band[1] + 10 * u, P.y + P.h] : [P.y, band[0] - 10 * u];
    (P.y = y0), (P.h = y1 - y0);
  }
  const { main, side: beside, foot: under } = roomOf(o, P, u, S);
  if (beside || under) (P.w = main.w), (P.h = main.h);
  const inner = { ...P };
  const nameAt = table.rows.length > 3000 ? rolesOf(table, q.map).name : -1;
  const huge = nameAt >= 0 && table.cols[nameAt].type === 'text';
  const caps = new Map(); // até quanto cada nome aumentado pode crescer
  const run = (box) => {
    const L = {
      q_tags: q.tags, chart: q.chart, extra: q.board || null, ja: !!q.ja, W, H, u, bg: q.background, bleed: full ? { x: 0, y: 0, w: W, h: H } : !cover ? null : over ? { x: 0, y: 0, w: W, h: H } : wide ? { x: col === 'r' ? 0 : split + air * W, y: 0, w: W - split - air * W, h: H } : cover === 'foot' ? { x: 0, y: 0, w: W, h: box.y + box.h - 14 * u } : { x: 0, y: box.y, w: W, h: H - box.y }, cell: (q.cell || 26) * u, t: q.t ?? null, P: { ...box }, o, lang, n: q.n, ramp: q.ramp, colors: q.colors, palette: q.palette, ground: q.ground || '#0a0a0a', table, measure: m, grow: (t) => (o.nameSize === 1 && o.numSize === 1) ? 1 : o[textKind({ t }, isValue, isName) + 'Size'] || 1, fmt, tick, own: !!q.own, skipped: {}, cuts: q.table?.own ? new Map() : null, folds: q.table?.own ? folds : null, day, month,
      pct(v) {
        const d = Math.abs(v) < 0.1 && v !== 0 ? 1 : 0;
        return write(`${loc} % ${d}`, v, () => new Intl.NumberFormat(loc, { style: 'percent', maximumFractionDigits: d }));
      },
      caps, out: [], legend: null, scale: null, note: '', miss: '',
      push: (x) => L.out.push(x),
      no: (why) => void (L.miss = why),
      // uma peça dentro de outra
      sub: (name, at, more) => {
        const I = { ...L, P: { ...at }, o: { ...o, ...CHARTS[name].set, ...more }, out: [], legend: null, scale: null, note: '', miss: '' };
        I.push = (x) => I.out.push(x);
        I.no = (why) => void (I.miss = why);
        delete I.readings; I.bleed = null; I.extra = null;
        CHARTS[name].go(I);
        return I;
      },
      fo: () => ({ map: q.map, agg: o.agg, across: o.across, lang, top: o.top || 0 }),
      many: () => frameOf(table, { map: q.map, wide: 3, lang }).series.length,
      frame: (e = {}) => {
        // milhares de nomes não cabem numa fileira: ficam os maiores, e a legenda avisa
        const cap = huge && !e.keep && !e.whole && !e.time && !o.top;
        // meses, dias e anos da pessoa ficam na ordem do tempo
        if (q.own && o.sort === 'auto' && e.sort !== 'none' && areaOfTime([...new Set(table.rows.map((r) => r[rolesOf(table, q.map).name]))])) e = { ...e, sort: 'none', inTime: true };
        const auto = 'sort' in e && e.sort !== undefined ? e.sort : e.wide === 1 && table.rows.length > 1 && !e.keep && L.big ? 'down' : undefined;
        const f = frameOf(table, { map: q.map, agg: o.agg, across: o.across, lang, ...e, sort: e.time ? 'none' : o.sort !== 'auto' ? o.sort : 'sort' in e && e.sort !== undefined ? e.sort : e.wide === 1 && table.rows.length > 1 && !e.keep && L.big ? 'down' : undefined, top: Math.min(o.top || e.top || 1e9, e.most || 1e9, cap ? 1200 : 1e9), others: e.others && o.agg !== 'mean' && o.agg !== 'max' });
        if (o.sort !== 'auto' && !e.time && f.names.length <= 60) {
          const was = new Map(frameOf(table, { map: q.map, agg: o.agg, across: o.across, lang, ...e, sort: auto }).names.map((n, i) => [n, i]));
          f.home = f.names.map((n, i) => was.get(n) ?? i);
        }
        if (e.inTime) f.inTime = true;
        if (f.names.length <= 400) for (const n of f.names) called.add(String(n));
        // a tabela da pessoa: a arte diz qual coluna está sendo mostrada
        if (q.own && f.pivot && f.measure && f.measure !== q.sub && f.measure !== q.title) L.summed = f.measure;
        // um valor por nome numa tabela com grupos: os grupos entram somados, e a arte conta isso
        if (q.own && e.wide === 1 && f.series.length === 1) {
          const { name, group } = rolesOf(table, q.map);
          const n = name >= 0 && group >= 0 && f.names.length < table.rows.length ? new Set(table.rows.map((r) => r[group])).size : 0;
          if (n > 1) L.summed = q.ja ? `${n}グループの合計（${table.cols[group].name}）` : lang === 'en' ? `Sum of ${n} groups (${table.cols[group].name})` : `Soma de ${n} grupos (${table.cols[group].name})`;
          if (n > 1 && f.measure && f.measure !== q.sub && f.measure !== q.title) L.summed = `${f.measure}${q.ja ? '、' : ', '}${lang === 'en' && !q.ja ? 's' + L.summed.slice(1) : q.ja ? L.summed : 's' + L.summed.slice(1)}`;
        }
        if (cap && f.names.length === 1200 && !L.note) L.note = lang === 'en' ? 'Highest 1,200' : '1.200 maiores';
        if (f.cutCols && !L.note && !(o.pivot && f.groups)) L.note = lang === 'en' ? `First ${f.cutCols.shown} of ${f.cutCols.all} columns` : `${f.cutCols.shown} primeiras de ${f.cutCols.all} colunas`;
        if (f.merged && !L.note) L.note = lang === 'en' ? `${{ sum: 'Sum', mean: 'Average', max: 'Highest' }[f.merged.how]} of ${f.merged.n} columns` : `${{ sum: 'Soma', mean: 'Média', max: 'Maior' }[f.merged.how]} de ${f.merged.n} colunas`;
        return f;
      },
      // passar pelas colunas: cada quadro é um valor entre duas delas
      race: (f, can) => {
        if (q.at == null || !can || f.series.length < 3) return null;
        const M = f.series.length;
        const p = (((q.at % 1) + 1) % 1) * M;
        const a = Math.floor(p) % M;
        const b = (a + 1) % M;
        const t = p - Math.floor(p);
        const vals = f.names.map((_, i) => (f.series[a].vals[i] || 0) * (1 - t) + (f.series[b].vals[i] || 0) * t);
        const rk = (s) => {
          const r = [];
          f.names.map((_, i) => i).sort((x, y) => (s.vals[y] || 0) - (s.vals[x] || 0) || x - y).forEach((i, z) => (r[i] = z));
          return r;
        };
        const [ra, rb] = [rk(f.series[a]), rk(f.series[b])];
        return { vals, rank: (i) => ra[i] + (rb[i] - ra[i]) * ease(clamp(t * 1.6 - 0.3, 0, 1)), name: f.series[t < 0.5 ? a : b].name };
      },
    };
    L.big = ['bars', 'lollipop', 'picto'].includes(q.chart);
    const [dx, dy] = [(o.shiftX || 0) * W, (o.shiftY || 0) * H];
    if (dx || dy) {
      L.P = { ...L.P, x: L.P.x + dx, y: L.P.y + dy };
      if (L.bleed) L.bleed = { ...L.bleed, x: L.bleed.x + dx, y: L.bleed.y + dy };
    }
    chart.go(L);
    // peças somadas pela pessoa em cima do gráfico
    if (L.extra?.length && q.chart !== 'flightdeck' && !L.miss) { L.kit = kit(L); drawParts(L, L.extra, boardOf(L)); }
    return L;
  };
  let L = run(inner);
  if (clash && q.own && want == null) (fine = true), read.clear(), (L = run(inner));
  // a legenda só existe depois da conta: se houver, refaz com o espaço dela
  if (q.about || L.summed) L.note = [q.about, L.summed, L.note].filter(Boolean).join(', ');
  if (q.ja && L.note) L.note = L.note.split(/, (?=[A-Z])/).map(noteJa).join('、');
  const areaOf = (Q) => { const b = Q.bleed && !over ? Q.bleed : Q.P; const y0 = Math.max(b.y, Q.P.y); return { x: pad, y: y0, w: W - pad * 2, h: Math.min(b.y + b.h, Q.P.y + Q.P.h) - y0, ...(wide ? { x: Q.P.x, w: Q.P.w } : {}) }; };
  // o lugar do valor pode estar na beirada da imagem; a etiqueta é que fica na margem
  const seenOf = (Q) => { const a = areaOf(Q); const b = Q.bleed && !over ? Q.bleed : Q.P; return { ...a, x: Math.max(0, b.x), w: Math.min(W, b.x + b.w) - Math.max(0, b.x), y: Math.max(0, b.y), h: a.y + a.h - Math.max(0, b.y) }; };
  const endsIn = (Q) => (Q.miss ? null : endsOf(Q.out, (t) => read.get(t) ?? null, seenOf(Q)));
  const how = o.scaleKey && q.tags !== false && !L.scale && HOW[q.chart];
  const span = how ? endsIn(L) : null;
  if (!L.miss && o.legend && (L.legend?.length > 1 || L.scale || L.note || span)) {
    const s = 20 * u * S * (o.legendSize ?? 1);
    const keyed = marks.length;
    const list = L.legend?.length > 1 ? L.legend.slice(0, 14) : [];
    const rows = [[]];
    let x = 0;
    for (const it of list) {
      const name = it.name.length > 28 ? it.name.slice(0, 27) + '…' : it.name;
      const w = s * 1.35 + (it.kinds ? (it.kinds.length - 1) * s * 1.15 : 0) + m(name, s, o.legendWeight, 'legend') + s * 1.1;
      if (x + w > (keyAt?.w ?? P.w) && x) (rows.push([]), (x = 0));
      rows.at(-1).push({ ...it, name, x });
      x += w;
    }
    // o aviso de média ou corte entra no fim da legenda
    if (L.note && list.length) {
      const w = m(L.note, s, o.legendWeight, 'legend') + s;
      if (x + w > (keyAt?.w ?? P.w) && x) (rows.push([]), (x = 0));
      rows.at(-1).push({ note: true, name: L.note, x: x - s * 1.35 });
    }
    if (span) {
      const say = HOW_NAMES[how][q.ja ? 2 : lang === 'en' ? 1 : 0];
      const w = s * 6.4 + m(say + span[0].said + span.at(-1).said, s, o.legendWeight, 'legend') + s * 1.4;
      if (rows.at(-1).length && rows.at(-1).reduce((e, it) => Math.max(e, it.x + s * 2.4 + m(it.name, s, o.legendWeight, 'legend')), 0) + w > (keyAt?.w ?? P.w)) rows.push([]);
      const x0 = rows.at(-1).reduce((e, it) => Math.max(e, it.x + s * 2.4 + m(it.name, s, o.legendWeight, 'legend')), 0);
      rows.at(-1).push({ span, say, name: '', x: x0 });
    }
    // ao lado do título só cabem algumas fileiras: as outras saem, e o painel avisa
    if (keyAt) {
      // com painéis por perto, ela para onde eles começam
      const wall = (beside || under) && keyAt.edge;
      const most = Math.max(1, Math.floor((cover === 'top' ? (wall || inner.y + inner.h) - keyAt.y : keyAt.y - (wall ? wall - s : inner.y)) / (s * 1.6)));
      if (rows.length > most) (rows.splice(most), (L.skipped.names = true));
    }
    if (keyAt) for (const r of rows) for (const it of r) it.x += keyAt.x - P.x;
    if (span && !list.length) rows.forEach((r) => r.forEach((it) => it.note && (it.x = 0)));
    const tall = keyAt ? 0 : (list.length ? rows.length * s * 1.6 : s * 1.6) + s * 0.6;
    if (band && !wide && !over) band = cover === 'foot' ? [inner.y + inner.h - tall, H] : [0, inner.y + tall];
    // na capa a legenda desce, e a arte sangra em cima
    const box = keyAt ? { ...inner } : cover === 'foot' ? { ...inner, h: inner.h - tall } : { ...inner, y: inner.y + tall, h: inner.h - tall };
    // em mais de uma fileira ela cresce pra longe do texto
    const ly = keyAt ? keyAt.y - (cover === 'top' ? 0 : (rows.length - 1) * s * 1.6) : cover === 'foot' ? inner.y + inner.h - tall + s * 0.9 : inner.y;
    if (box.h > H * 0.2) {
      const scale = L.scale && !list.length ? L.scale : null;
      const note = L.note;
      let scaleW = 0;
      L = run(box);
      rows.forEach((r, j) => r.forEach((it) => (it.note || it.span ? 0 : it.kinds ? it.kinds.forEach((g, i) => (more.BUILT[g.kind] || [[0, 0, 1, 1, g.kind]]).forEach(([a, b, w, h, kind]) => add({ crisp: 1, k: 'glyph', x: P.x + it.x + i * s * 1.15 + a * s, y: ly + j * s * 1.6 + b * s, w: w * s, h: h * s, kind, c: g.c, g: null, size: 1, key: true }))) : add( L.keys === 'tile' ? { crisp: 1, k: 'tile', x: P.x + it.x, y: ly + j * s * 1.6, s, c: it.c, shape: it.c, turn: 0, part: 1 } : { crisp: 1, k: 'rect', x: P.x + it.x, y: ly + j * s * 1.6, w: s, h: s, c: it.c, key: true, solid: it.solid ?? plain }), add({ k: 'text', x: P.x + it.x + s * (1.35 + (it.kinds ? (it.kinds.length - 1) * 1.15 : 0)), y: ly + j * s * 1.6 + s * 0.5, t: it.name, s, w: 600, b: 'm', c: 'fg' }))));
      rows.forEach((r, j) => r.forEach((it) => {
        if (!it.span) return;
        const y = ly + j * s * 1.6;
        let px = P.x + it.x;
        const word = (t, w = 600) => (add({ k: 'text', x: px, y: y + s * 0.5, t, s, w, b: 'm', c: 'fg' }), (px += m(t, s, o.legendWeight, 'legend') + s * 0.5));
        (word(it.say, 500), word(it.span.at(-1).said));
        px += ruler(how, px, y, s, add) + s * 0.5;
        word(it.span[0].said);
        scaleW = Math.max(scaleW, px - (keyAt ? keyAt.x : P.x) + s * 0.6);
      }));
      if (scale) {
        let px = keyAt ? keyAt.x : P.x;
        add({ k: 'text', x: px, y: ly + s * 0.5, t: scale.lo, s, w: 600, b: 'm', c: 'fg' });
        px += m(scale.lo, s, o.legendWeight, 'legend') + s * 0.6;
        // sem lugar pra todos os números, ficam só o menor e o maior
        const roomy = (scale.cuts || []).reduce((w, t) => w + (t ? m(t, s, o.legendWeight, 'legend') + s * 0.66 : 0), q.ramp.length * s * 1.72 + m(scale.lo + scale.hi, s, o.legendWeight, 'legend') + s * 1.1) <= (keyAt?.w ?? P.w);
        if (o.tones !== 'steps' && q.colors) {
          for (let i = 0; i < 30; i++) add({ crisp: 1, k: 'rect', x: px + i * s * 0.2, y: ly, w: s * 0.2 + 0.8, h: s, c: shade(L, i / 29), key: true, solid: true });
          px += s * 6.1;
        } else (o.flip ? [...q.ramp].reverse() : q.ramp).forEach((c, i) => {
          add({ crisp: 1, k: 'rect', x: px, y: ly, w: s * 1.6, h: s, c, key: true, solid: plain });
          px += s * 1.6 + s * 0.12;
          const cut = roomy && scale.cuts?.[i];
          if (cut) add({ k: 'text', x: px + s * 0.28, y: ly + s * 0.5, t: cut, s, w: 600, b: 'm', c: 'fg' }), (px += m(cut, s, o.legendWeight, 'legend') + s * 0.66);
        });
        add({ k: 'text', x: px + s * 0.5, y: ly + s * 0.5, t: scale.hi, s, w: 600, b: 'm', c: 'fg' });
        scaleW = px - (keyAt ? keyAt.x : P.x) + s * 1.6 + m(scale.hi, s, o.legendWeight, 'legend');
      }
      const drop = keyAt && scaleW && scaleW + m(note || '', s, o.legendWeight, 'legend') > keyAt.w;
      const slim = clamp(((keyAt?.w ?? P.w) - (drop ? 0 : scaleW)) / (m(note || ' ', s, 600, 'legend') || 1), 0.55, 1);
      if (note && !list.length) add({ k: 'text', x: (keyAt ? keyAt.x : P.x) + (drop ? 0 : scaleW), y: ly + s * 0.5 + (drop ? (cover === 'top' ? 1.5 : -1.5) * s : 0), t: note, s: s * slim, w: 600, b: 'm', c: 'fg' });
    }
    for (let i = keyed; i < marks.length; i++) (marks[i].head = true), (marks[i].role = 'legend');
  }
  // deitado, o crédito cabe na coluna do texto em vez de entrar na arte
  const tiny = 19 * u * S * (o.sourceSize ?? 1);
  const slimBy = wide && q.source ? Math.min(1, (split - pad * 1.25) / m(q.source, tiny, o.sourceWeight, 'source')) : 1;
  if (q.source && credit) add({ k: 'text', role: 'source', x: wide ? (col === 'r' ? W - pad - colW : pad) + colW * sourceSide : P.x + P.w * sourceSide, y: foot, t: q.source, s: tiny * slimBy, w: 500, al: 'lcr'[sourceSide * 2], b: 'b', c: 'soft', head: true });
  if (!L.miss) fineOf(L, (t) => read.get(t) ?? null);
  const said = L.miss ? null : rangeOf(o, L.out, (t) => read.get(t) ?? null);
  const near = !L.miss && (beside || under) ? aidOf(L, {
    o, main: L.P, side: beside, foot: under, u, S, measure: m, fmt, valueOf: (t) => read.get(t) ?? null, lang, day: (d) => day(String(d)), colorAt: (v) => shade(L, v),
    ...((f) => ({ flow: f.dated || f.series.length > 2 || f.names.every((n) => n !== '' && !Number.isNaN(+n)), names: f.names, series: f.series, numbers: f.series.flatMap((s) => s.vals) }))(L.frame({ keep: true, sort: 'none', wide: 60, top: 0 })),
  }) : [];
  // com zoom, nome que cai fora da arte não invade o título
  const lightOn = chart.own3 && L.out.some((m) => m.k === 'optic');
  const off = (x) => lightOn && x.k === 'text' && (x.y < L.P.y - x.s * 1.2 || x.y > L.P.y + L.P.h + x.s * 0.6 || x.x < 0 || x.x > W || (L.bleed && x.x - (x.al === 'c' ? m(x.t, x.s, x.w || 500) / 2 : 0) < L.bleed.x) || (L.bleed && x.x > L.bleed.x + L.bleed.w));
  const lost = lightOn ? L.out.filter(off) : [];
  // nome e valor são linhas soltas: somem juntos
  for (const x of L.out) if (q.tags === false && x.k === 'text') continue;
  else if (!lost.length || !(x.k === 'text' && lost.some((b) => b.x === x.x && Math.abs(b.y - x.y) < 4 * x.s))) marks.push(x);
  for (const x of near) marks.push(x);
  if (q.edits) dressPieces(marks, q.edits, q.symbols || []);
  if (L.cuts?.size) wholeNames(marks, L.cuts, m, W, H, folds);
  const room = dressText(marks, o, { n: q.n, fonts: q.fonts, isValue, isName, measure: m, caps, W, H });
  if (L.own) settle(marks, m, W, H, L.skipped, isName);
  tidyNames(marks, m, W, H, u, L.skipped, over);
  const ends = endsIn(L);
  {
    const en = lang === 'en';
    const told = ends && [null, [ends[0], ['最大', 'Maior', 'Highest']], [ends.at(-1), ['最小', 'Menor', 'Lowest']]].map((x) => x && [`${x[1][q.ja ? 0 : en ? 2 : 1]}: ${x[0].said.split(' (')[0]}`, nameOf(ends, x[0]), x[0].who]);
    late.forEach((go) => go(told));
    if (ends && o.pins && q.tags !== false && !chart.hud) for (const x of pinsOf(ends, { o: { ...o, chart: q.chart }, box: areaOf(L), texts: marks.filter((x) => x.k === 'text' && x.t && !x.rot), m, u, S, W })) marks.push(x);
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].hide) marks.splice(i, 1);
  }
  // a peça mostra só parte dos nomes da tabela: o painel avisa
  const named = L.own ? rolesOf(table, q.map).name : -1;
  if (L.own && !L.miss && o.axis !== false && q.tags !== false && named >= 0 && !L.skipped.names) {
    const said = marks.flatMap((x) => (x.k === 'text' && !x.role ? [String(x.t)] : [])).join(' ');
    const all = [...new Set(table.rows.map((r) => String(r[named] ?? '').trim()))].filter(Boolean);
    const kept = all.filter((t) => t.split(/\s+/).every((w) => said.includes(w))).length;
    if (kept && kept < all.length) L.skipped.names = true;
  }
  // edição fina: cada texto tem um nome fixo, e o que a pessoa mudou fica guardado nele
  // alinhar mexe dentro da coluna dos textos irmãos, sem cair em cima do desenho
  const span1 = (x) => m(x.t, x.s, x.w || 500, x.tk);
  const cols = new Map();
  const colOf = (x) => `${x.tk}|${x.al || 'l'}|${Math.round(x.x)}`;
  for (const x of marks) if (x.k === 'text' && !x.rot) cols.set(colOf(x), Math.max(cols.get(colOf(x)) || 0, span1(x)));
  const lay = (x, al) => {
    if (!al || al === 'auto' || al === (x.al || 'l')) return;
    const at = { l: 0, c: 0.5, r: 1 };
    const w = cols.get(colOf(x)) || span1(x);
    x.x += w * (at[al] - at[x.al || 'l']);
    x.al = al;
  };
  const seen = new Map();
  const edits = q.edits || {};
  let gone = 0;
  for (const x of marks) {
    if (x.k !== 'text') continue;
    const whole = x.role === 'title' || x.role === 'sub' || x.role === 'source';
    const [all, row] = (!whole && !called.has(x.t) && folds.get(x.t)) || [x.t, 0];
    const main = `${x.role || 'label'}|${all}`;
    const base = whole ? x.role : row ? `${main}|linha ${row}` : main;
    const z = seen.get(base) || 0;
    seen.set(base, z + 1);
    x.id = whole || !z ? base : `${base}|${z}`;
    // a segunda linha do nome acompanha a primeira, e some quando a pessoa escreve outro texto
    const e = row && !edits[x.id] && edits[main] ? { ...edits[main], hide: edits[main].hide || !!edits[main].t, t: undefined } : edits[x.id];
    if (!whole) lay(x, e?.al || (x.tk === 'name' ? o.nameAlign : x.tk === 'num' ? o.numAlign : ''));
    if (!e) continue;
    if (e.hide) (x.hide = true), (gone += 1);
    if (e.x) x.x += e.x * W;
    if (e.y) x.y += e.y * H;
    if (e.s) x.s *= e.s;
    if (e.f) x.f = e.f;
    if (e.w) x.w = e.w;
    if (e.g != null) x.gap = e.g;
    if (e.c != null) (x.c = e.c), (x.on = undefined);
    if (e.t && !whole) x.t = e.t;
    if (e.r) x.rot = (x.rot || 0) + (e.r * Math.PI) / 180;
  }
  // de perto a luz passa da área dela: a borda some aos poucos em vez de cortar
  if (chart.own3 && ((o.zoom ?? 1) > 1 || o.panX || o.panY)) for (const m of marks) if (m.k === 'optic') m.soft = m.x > 1 ? 'l' : m.y > 1 ? 't' : m.y + m.h < H - 1 ? 'b' : '';
  // luz que ocupa a página toda fica embaixo do título
  if (marks.some((m) => m.under)) marks.sort((a, b) => (b.under ? 1 : 0) - (a.under ? 1 : 0));
  if (over) {
    // nome do gráfico atrás do título só atrapalha a leitura dos dois
    for (const x of marks) if (x.k === 'text' && !x.head && band && x.y > band[0] - 4 * u && x.y < band[1]) x.hide = true;
    marks.sort((a, b) => (a.head ? 1 : 0) - (b.head ? 1 : 0));
    const seen = marks.filter((x) => !x.hide);
    marks.length = 0;
    for (const x of seen) marks.push(x);
  }
  const { skipped } = L;
  if (gone) return { marks: marks.filter((x) => !x.hide), miss: L.miss, u, box: L.P, band, said, skipped, room, linkable: L.linkable || null, boxes: L.boxes, board: L.board, lists: L.readings && L.boxes ? L.readings.lists : null };
  return { marks, miss: L.miss, u, box: L.P, band, said, skipped, room, linkable: L.linkable || null, boxes: L.boxes, board: L.board, lists: L.readings && L.boxes ? L.readings.lists : null };
}
