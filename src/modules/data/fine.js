// O ajuste fino que vale pra qualquer desenho: ícones no lugar das peças ou por
// cima delas, tamanho, giro e transparência pelo valor, contorno, linhas, guias.
// Tudo parte do que o gráfico já desenhou, então nenhum valor sai do lugar.
import { looksOf, symbolOf } from './art.js';
import { outlineOf } from './space.js';
import { heartOf } from './aid.js';
import { shade } from './layouts.js';
import { contrastRatio, relativeLuminance } from '../../core/color.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const luck = (i, k) => ((((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1);
const QUIET = new Set(['grid', 'axis', 'soft', 'fg', 'bg', 'ground', 'quiet']);
const BODY = new Set(['rect', 'dot', 'arc', 'poly', 'loops', 'cell', 'tile']);
const MOST = 9000;
// aqui a forma inteira é o valor, lida contra um eixo: mudar o tamanho dela mentiria
const FIXED = new Set(['area', 'layers', 'river', 'violin', 'ridge', 'radar', 'flow', 'chord', 'relief', 'terrain', 'tower', 'spindle', 'ribbons']);

/** Sombra e brilho são tinta por cima, não são peça. */
const isShade = (m) => m.see < 0.95 && /^#(0{6}|f{6})$/i.test(m.c);
const isBody = (m) => BODY.has(m.k) && !m.key && !m.ghost && !m.head && m.c !== undefined && !QUIET.has(m.c) && !isShade(m);
const isLine = (m) => m.k === 'line' && !m.key && !m.ghost && !m.head && !QUIET.has(m.c) && !isShade(m);
const isGuide = (m) => m.k === 'line' && (m.c === 'grid' || m.c === 'axis');
/** O símbolo que o próprio gráfico já desenhou. */
const isNative = (m) => m.k === 'glyph' && 'size' in m && 'see' in m;

/** Do que este gráfico é feito: é o que decide quais controles aparecem. */
export function partsOf(marks) {
  const has = { body: false, line: false, guide: false, native: false, hits: 0, many: 0, shade: false, texts: [], inks: 0 };
  const inks = new Set();
  const texts = new Set();
  for (const m of marks) {
    if (m.tk) texts.add(m.tk);
    if ((isBody(m) || isLine(m)) && typeof m.c === 'number') inks.add(m.c);
    if (isBody(m) || isLine(m)) has.many += 1;
    if (isBody(m)) has.body = true;
    else if (isLine(m)) has.line = true;
    else if (isGuide(m)) has.guide = true;
    if (isNative(m) && !m.icon) has.native = true;
    if (isShade(m) || m.k === 'fig') has.shade = true;
    if (m.tip) has.hits += 1;
  }
  has.texts = [...texts];
  has.inks = inks.size;
  return has;
}

const changed = (o) => o.sizeLo !== 1 || o.sizeHi !== 1 || o.turnLo || o.turnHi || o.seeLo !== 1 || o.seeHi !== 1 || o.jitter || o.rimW || o.bare || o.lineW !== 1 || o.lineDash !== 'solid' || o.knots || o.guide !== 1 || o.icons !== 'none';

/**
 * @param {object} L o gráfico pronto (marcas em L.out)
 * @param {(texto: string) => number|null} valueOf
 */
export function fineOf(L, valueOf) {
  const { o, u } = L;
  if (!changed(o)) return;
  const lit = L.out.some((m) => m.k === 'optic');
  // onde o gráfico já tem símbolos, tamanho, giro e transparência são deles
  const native = L.out.some(isNative);
  const vals = L.out.map((m) => (m.tip ? valueOf(m.tip[2]) : null));
  const real = vals.filter((v) => v != null);
  const [lo, hi] = [real.reduce((a, b) => Math.min(a, b), Infinity), real.reduce((a, b) => Math.max(a, b), -Infinity)];
  const rankOf = (m, i) => clamp(vals[i] != null ? (hi > lo ? (vals[i] - lo) / (hi - lo) : 1) : m.z ?? m.v ?? (typeof m.c === 'number' && L.ramp.length > 1 ? Math.max(0, L.ramp.indexOf(m.c % L.ramp.length)) / (L.ramp.length - 1) : 0.5), 0, 0.9999);
  const boxAt = ([x, y], s = 0) => ({ x: x - s / 2, y: y - s / 2, w: s, h: s });
  const body = [];
  const tops = [];
  let cell = L.cell;
  const swap = o.icons === 'swap' && !lit;
  const over = o.icons === 'over' || (o.icons === 'swap' && lit);
  let room = MOST;
  // ícones demais pra folha: todos crescem um pouco juntos, senão as últimas peças ficariam sem nenhum
  if (swap) for (let i = 0; i < 24; i++) {
    let n = 0;
    for (const m of L.out) if ((isBody(m) || isLine(m)) && n <= MOST) n += spots(m, cell, MOST).length;
    if (n <= MOST) break;
    cell *= 1.12;
  }

  /** Um ícone na caixa s×s em volta do ponto. */
  const icon = (m, q, x, y, s, c, more = {}) => {
    const k = s * o.iconSize;
    const box = boxAt([x, y], k);
    const looks = looksOf(L, q, box);
    const { kind, mine, digit } = symbolOf(L, q, box, m.c);
    return { k: 'glyph', ...box, kind, mine, digit, icon: true, size: looks.size, rot: looks.rot + (more.lean || 0), see: looks.see * (m.see ?? 1), z: m.z ?? q, c, g: null, o: m.o ?? 0, tip: m.tip ?? null, dim: m.dim };
  };

  L.out.forEach((m, i) => {
    if (isGuide(m) && o.guide !== 1) {
      if (o.guide <= 0) return;
      m.see = clamp((m.see ?? 1) * o.guide, 0, 6);
      if (o.guide > 1) m.w *= 1 + (o.guide - 1) * 0.35;
    }
    const mine = isBody(m) || isLine(m);
    if (!mine) return void body.push(m);
    const q = rankOf(m, i);
    if (swap) {
      const n = room;
      const list = spots(m, cell, room);
      room = n - list.length;
      for (const [x, y, s, lean] of list) body.push(icon(m, q, x, y, s, m.c, { lean }));
      return;
    }
    const at = heartOf(m);
    // sem tamanho: é o ponto do meio que diz onde a peça está na folha
    const looks = native ? { size: 1, rot: 0, see: 1 } : looksOf(L, q, boxAt(at));
    let x = m;
    const held = FIXED.has(L.chart) && (m.k === 'poly' || m.k === 'loops');
    if (looks.size !== 1 && !held) x = sized(x, Math.max(0, looks.size), at);
    if (looks.rot && x.k !== 'dot' && !held) x = turned(x, looks.rot, at);
    if (o.jitter) {
      const far = o.jitter * 90 * u;
      x = moved(x, (luck(i, 3) - 0.5) * 2 * far, (luck(i, 7) - 0.5) * 2 * far);
    }
    if (looks.see !== 1) x = { ...x, see: (x.see ?? 1) * looks.see };
    if (x.k === 'line') {
      if (o.lineW !== 1 || o.lineDash !== 'solid') x = { ...x, w: x.w * o.lineW, ...(o.lineDash !== 'solid' && { dots: o.lineDash }) };
      body.push(x);
      if (o.knots) {
        const by = Math.max(1, Math.ceil(x.p.length / 60));
        const r = x.w / 2 + o.knots * 5 * u;
        for (let j = 0; j < x.p.length && room > 0; j += by, room--) body.push({ k: 'dot', x: x.p[j][0], y: x.p[j][1], r, c: x.c, see: x.see, o: m.o ?? 0, z: m.z, solid: true, tip: null });
      }
      return;
    }
    if (o.rimW || o.bare) x = { ...x, edgeW: Math.max(o.rimW, o.bare ? 1 : 0) * u, edgeC: o.bare && o.rimC === 'bg' ? 'self' : o.rimC, bare: o.bare };
    body.push(x);
  });

  if (over) {
    // as mais altas primeiro: é nelas que o ícone tem o que dizer
    const list = L.out.map((m, i) => [m, i]).filter(([m]) => m.tip && m.k !== 'text' && !(m.k === 'glyph' && !m.ghost)).sort((a, b) => (vals[b[1]] ?? -Infinity) - (vals[a[1]] ?? -Infinity) || a[1] - b[1]);
    // um em cima do outro não se lê: o vizinho mais baixo cede o lugar
    const taken = new Map();
    const free = (x, y, d) => {
      const [a, b] = [Math.floor(x / d), Math.floor(y / d)];
      for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) for (const [p, q] of taken.get(i + ',' + j) || []) if (Math.hypot(p - x, q - y) < d) return false;
      const key = a + ',' + b;
      taken.set(key, [...(taken.get(key) || []), [x, y]]);
      return true;
    };
    for (const [m, i] of list) {
      if (tops.length >= o.iconTop) break;
      const q = rankOf(m, i);
      const [x, y] = heartOf(m);
      const thin = lit || m.k === 'line' || m.ghost;
      const s = thin ? cell * 1.7 : m.k === 'dot' ? m.r * 1.25 : m.k === 'arc' ? Math.min(m.r1 - m.r0, cell * 3) * 0.7 : m.k === 'rect' ? Math.min(m.w, m.h, cell * 3) * 0.7 : cell * 1.4;
      const c = o.iconC === 'value' ? (typeof m.c === 'number' && !lit ? m.c : shade(L, q)) : o.iconC === 'auto' ? (thin ? 'fg' : 'bg') : o.iconC;
      if (!Number.isFinite(x + y) || !free(x, y, Math.max(4 * u, cell * (thin ? 1.7 : 0.6)))) continue;
      const g = icon({ ...m, see: 1 }, q, x, y, Math.max(s, 5 * u), c);
      tops.push({ ...g, z: m.z });
    }
  }
  // a letra fica sempre por cima dos ícones
  const text = body.filter((m) => m.k === 'text');
  L.out = tops.length ? [...body.filter((m) => m.k !== 'text'), ...tops, ...text] : body;
}

/** Barra cresce na espessura, nunca no comprimento: o comprimento é o valor. */
function sized(m, k, [cx, cy]) {
  if (m.k === 'dot') return { ...m, r: m.r * k };
  if (m.k === 'line') return { ...m, w: m.w * k };
  if (m.k === 'cell' || m.k === 'tile') {
    const [w, h] = [m.s, m.h ?? m.s];
    return { ...m, s: w * k, ...(m.h != null && { h: h * k }), x: m.x + (w * (1 - k)) / 2, y: m.y + (h * (1 - k)) / 2 };
  }
  if (m.k === 'rect') {
    const [a, b] = [m.from === 'l' || m.from === 'r' ? 1 : k, m.from === 't' || m.from === 'b' ? 1 : k];
    return { ...m, x: m.x + (m.w * (1 - a)) / 2, y: m.y + (m.h * (1 - b)) / 2, w: m.w * a, h: m.h * b };
  }
  if (m.k === 'arc') {
    if (m.r0 <= 0.5) return { ...m, r1: m.r1 * k };
    const mid = (m.r0 + m.r1) / 2;
    const half = ((m.r1 - m.r0) / 2) * k;
    return { ...m, r0: Math.max(0.6, mid - half), r1: mid + half };
  }
  const go = ([x, y, ...rest]) => [cx + (x - cx) * k, cy + (y - cy) * k, ...rest];
  return { ...m, p: m.k === 'loops' ? m.p.map((l) => l.map(go)) : m.p.map(go) };
}
function turned(m, a, [cx, cy]) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const go = ([x, y, ...rest]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, ...rest];
  if (m.k === 'line' || m.k === 'poly') return { ...m, p: m.p.map(go), cx: undefined, cy: undefined };
  if (m.k === 'loops') return { ...m, p: m.p.map((l) => l.map(go)) };
  const { w, h, r, r0, r1, s: side, part, from, ...rest } = m;
  return { ...rest, k: 'poly', p: outlineOf(m).map(go), at: [cx, cy] };
}
function moved(m, dx, dy) {
  const go = ([x, y, ...rest]) => [x + dx, y + dy, ...rest];
  const more = { ...(m.at && { at: go(m.at) }), ...(m.tips && { tips: m.tips.map(go) }), ...(m.cx != null && { cx: m.cx + dx, cy: m.cy + dy }) };
  if (m.k === 'line' || m.k === 'poly') return { ...m, ...more, p: m.p.map(go) };
  if (m.k === 'loops') return { ...m, ...more, p: m.p.map((l) => l.map(go)) };
  return { ...m, ...more, x: m.x + dx, y: m.y + dy };
}

/** Onde cabem ícones dentro de uma peça: [x, y, lado, giro]. */
function spots(m, cell, room) {
  const out = [];
  if (room <= 0) return out;
  if (m.k === 'dot') return [[m.x, m.y, m.r * 2, 0]];
  if (m.k === 'cell' || m.k === 'tile') {
    const h = m.h ?? m.s;
    return [[m.x + m.s / 2, m.y + h / 2, Math.min(m.s, h) * 0.92, 0]];
  }
  if (m.k === 'rect') {
    if (m.w <= 0.5 || m.h <= 0.5) return out;
    const thin = Math.min(m.w, m.h);
    // quantas fileiras cabem na espessura; com ícone pedido maior que ela, uma fileira só e mais espaço entre eles
    let s = thin < cell * 1.5 ? thin : thin / Math.round(thin / cell);
    while ((m.w / s) * (m.h / s) > Math.min(room, 2500)) s *= 1.12;
    const step = Math.max(s, thin < cell * 0.8 ? cell * 1.25 : 0);
    const wide = m.w >= m.h;
    const [nx, ny] = [Math.max(1, Math.round(m.w / (wide ? step : s))), Math.max(1, Math.round(m.h / (wide ? s : step)))];
    const [a, b] = [m.w / nx, m.h / ny];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push([m.x + (i + 0.5) * a, m.y + (j + 0.5) * b, Math.min(a, b) * 0.94, 0]);
    return out;
  }
  if (m.k === 'arc') {
    const off = m.raw ? 0 : -Math.PI / 2;
    const deep = m.r1 - m.r0;
    const s = deep < cell * 2 ? deep : cell;
    if (s < 0.5) return out;
    const rings = Math.max(1, Math.round(deep / s));
    for (let j = 0; j < rings; j++) {
      const r = m.r0 + ((j + 0.5) * deep) / rings;
      const n = Math.max(1, Math.round(((m.a1 - m.a0) * r) / s));
      for (let i = 0; i < n && out.length < room; i++) {
        const a = m.a0 + ((i + 0.5) * (m.a1 - m.a0)) / n + off;
        out.push([m.x + r * Math.cos(a), m.y + r * Math.sin(a), Math.min(deep / rings, ((m.a1 - m.a0) * r) / n) * 0.94, a + Math.PI / 2]);
      }
    }
    return out;
  }
  if (m.k === 'line') {
    const s = Math.max(cell * 0.7, m.w * 1.6);
    let left = s / 2;
    for (let i = 1; i < m.p.length && out.length < room; i++) {
      const [a, b] = [m.p[i - 1], m.p[i]];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (; left <= d && out.length < room; left += s) out.push([a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d, s * 0.82, lean]);
      left -= d;
    }
    return out;
  }
  const loops = m.k === 'loops' ? m.p : [m.p];
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  for (const l of loops) for (const [x, y] of l) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  let s = Math.max(2, cell);
  while (((x1 - x0) / s) * ((y1 - y0) / s) > 6000) s *= 1.25;
  // a mesma malha pra folha toda: peças vizinhas não ficam desencontradas
  for (let y = (Math.floor(y0 / s) + 0.5) * s; y < y1; y += s) for (let x = (Math.floor(x0 / s) + 0.5) * s; x < x1 && out.length < room; x += s) if (inside(loops, x, y)) out.push([x, y, s * 0.94, 0]);
  if (!out.length) {
    const [x, y] = heartOf(m);
    out.push([x, y, clamp(Math.min(x1 - x0, y1 - y0), 2, s) * 0.94, 0]);
  }
  return out;
}
function inside(loops, x, y) {
  let hit = false;
  for (const l of loops) for (let a = 0, b = l.length - 1; a < l.length; b = a++) if (l[a][1] > y !== l[b][1] > y && x < ((l[b][0] - l[a][0]) * (y - l[a][1])) / (l[b][1] - l[a][1]) + l[a][0]) hit = !hit;
  return hit;
}

/** As cores do tema em outra ordem, ou menos delas. */
export function tuneInk(ink, o = {}) {
  const n = ink.list.length;
  const k = ((Math.round(o.colorShift || 0) % n) + n) % n;
  const most = o.colorN ? clamp(Math.round(o.colorN), 1, n) : n;
  if (!k && most === n) return ink;
  const spin = (a) => a.map((_, i) => a[(i + k) % a.length]);
  const list = spin(ink.list).slice(0, most);
  const ramp = ink.ramp.map((i) => ink.list[i]).filter((c) => list.includes(c)).map((c) => list.indexOf(c));
  return { ...ink, list, ramp: most === n ? spin(ramp) : ramp };
}

/** Peça de luz em papel claro: a cor quase igual ao papel fica mais funda, no mesmo tom, até aparecer. */
export function deepInk(ink, need = 2.3) {
  if (relativeLuminance(ink.bg) <= 0.4) return ink;
  const deep = (hex) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    let out = hex;
    for (let g = 1.2; g < 7 && contrastRatio(out, ink.bg) < need; g += 0.2) out = `#${rgb.map((v) => Math.round(255 * Math.min(0.97, v) ** g).toString(16).padStart(2, '0')).join('')}`;
    return out;
  };
  return { ...ink, list: ink.list.map(deep) };
}
