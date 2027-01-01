// O estado da aba Dados: valores de fábrica, limites de cada ajuste, e o que
// vai e volta num link. Link é texto de fora: tudo passa por aqui antes.
import { tidyParts, part } from './dials.js';
import { TEXTS, TYPE_BASE, TYPE_OPTS, fontKey } from './type.js';
import { CHARTS, DEFAULTS } from './layouts.js';
import { PIECES } from './knobs.js';
import { SAMPLES } from './samples.js';
import { OPS, PERIODS, JOINS, COUNTS, GAPS, MAX_FILTERS } from './prep.js';
import { openTable } from './parse.js';
import { FINISH_RANGES, FINISH_ZERO } from '../../core/finish.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { FIGURES, ELASTIC_MOVES } from '../../core/elastic.js';
import { isFig } from './figs.js';
import { FORMS, SPECKS } from './swarm.js';
import { PARTS, STATES, PROJECTIONS } from './geo.js';

export const SETS = ['mix', 'kata', 'round', 'square', 'line', 'cross', 'leaf', 'star', 'stairs', 'digits', 'own'];
export const BYS = ['value', 'row', 'col', 'centre', 'noise'];
export const WAVES = ['wave', 'ripple', 'scan', 'twinkle', 'breathe'];
export const FILLS = ['auto', 'riot', 'bayer', 'figs', 'half', 'knit', 'lines', 'nest', 'grain', 'fade', 'gel', 'mixed', 'flat', 'shapes', 'stripes', 'dots', 'dither', 'photo'];
/** Desenhos que servem de símbolo, fora as formas do Kata (k:nome). */
export const GLYPHS = ['full', 'disc', 'dot', 'ring', 'eye', 'bit', 'frame', 'nest', 'plus', 'dash', 'bars', 'check', 'quarter', 'diamond', 'star0', 'star1', 'star2', 'star3', 'leaf0', 'leaf1', 'leaf2', 'leaf3', 'step0', 'step1', 'step2', 'digit'];
// símbolos que são a mesma forma do catálogo: ajustados, viram ela
export const TWIN = { disc: 'disc', full: 'square', diamond: 'diamond', plus: 'cross', quarter: 'quarterCircle' };
export const SYMBOLS = [...Object.keys(SHAPES).filter((k) => !['disc', 'dot', 'ring', 'diamond', 'circle'].includes(k)).map((k) => 'k:' + k), ...GLYPHS];
export const MAX_RUNGS = 12;

/** Número: [menor, maior, casa]. Lista: opções. true: liga e desliga. */
export const OPTS = {
  ...TYPE_OPTS,
  cover: ['none', 'foot', 'top', 'left', 'leftTop', 'right', 'rightTop', 'low', 'high', 'over', 'overTop'], coverShare: [0, 0.85], coverGap: [0, 0.3], coverVeil: [0, 1], coverFacts: [0, 3, 1], pins: true, pinsTop: [-1, 12, 1], pinsLow: [0, 12, 1], pinsSize: [0.3, 4], pinsFar: [0, 8], scaleKey: true, guard: true, form: FORMS, strand: ['fan', 'fur', 'burst', 'river', 'knot'], dots: SPECKS, density: [0.05, 3], zoom: [0.4, 6], panX: [-1, 1], panY: [-1, 1], focus: [0, 1], loupes: [0, 4, 1], loupeSize: [0.4, 2.4], zoomIn: [1.5, 24],
  sheer: [0, 5], trail: [0.1, 8], folds: [0, 40], blur: [0, 5], split: [0, 6], shine: [0, 2], tint: [0, 2.5], melt: [0.4, 3], wall: ['bands', 'slant', 'rings'], bands: [0.5, 40], rills: [0, 400], floor: [0, 1], lean: [-2, 2], strands: [0, 400, 1], orbit: true,
  figure: ['mix', ...FIGURES], figBy: ['luck', 'value', 'row', 'col'], figTurn: ['fixed', 'quarter', 'any', 'value'], figSize: [0.1, 2], pull: [0, 5], stretch: ELASTIC_MOVES, tie: true, ground: true,
  area: ['auto', 'world', ...PARTS, ...STATES], proj: PROJECTIONS, globe: ['dots', 'fill', 'spikes', 'routes'], tall: [0, 5], lean: [-90, 90, 1], glow: [0, 4],
  fadeTo: ['next', 'ground', 'light'], fadeAt: [0, 0.9], fadeTurn: [-180, 180, 1], adds: true, back: ['none', 'dots', 'grid', 'lines', 'cross', 'haze'], backSize: [0.3, 5],
  photoHow: ['whole', 'each'], photoTint: [0, 1], photoZoom: [1, 8],
  aid: ['none', 'side', 'foot', 'both'], aidLook: ['hud', 'clean'], aidSize: [0.15, 0.5], links: [0, 12, 1], linkBy: ['high', 'low', 'both', 'middle', 'even', 'own'], linkSize: [0.4, 2.5], linkLine: [0, 5], linkSpace: [0, 0.9], linkBar: true, linkRank: true, aidRank: true, aidLast: true, aidCols: true, wSum: [0.3, 4], wDist: [0.3, 4], wWave: [0.3, 4], wDial: [0.3, 4], wTrack: [0.3, 4], wRank: [0.3, 4], wLast: [0.3, 4], wCols: [0.3, 4], aidSum: true, aidDist: true, aidWave: true, aidDial: true, aidTrack: true, aidFrame: true, aidNet: true, aidCross: true, cutLo: [0, 1], cutHi: [0, 1],
  contrast: [0, 5], from: [0, 0.95], to: [0.05, 1], colorCurve: [0.1, 8], colorBy2: BYS, colorBy: ['auto', 'group', 'item', 'value', 'one'],
  tones: ['steps', 'blend', 'wash'], flip: true, even: true,
  glyphs: SETS, climb: ['color', 'all'], symbolBy: BYS, symbolCurve: [0.1, 8], steps: [1, 12, 1], order: [0, 6, 1], warp: [0, 6],
  sizeBy: BYS, sizeLo: [0, 4], sizeHi: [0, 4], sizeCurve: [0.1, 8],
  turnBy: BYS, turnLo: [-720, 720, 1], turnHi: [-720, 720, 1], turnCurve: [0.1, 8], turnSnap: [0, 90, 1],
  seeBy: BYS, seeLo: [0, 1], seeHi: [0, 1], seeCurve: [0.1, 8],
  plan: [0, 20, 1], thick: [0, 6], wave: WAVES, force: [0, 6], smooth: true, mirror: true, tidy: [0, 1], spin: [0, 360, 1], bend: [-2, 5],
  gap: [0, 0.9], round: [0, 1], sort: ['auto', 'none', 'down', 'up', 'az'], top: [0, 500, 1], agg: ['sum', 'mean', 'max', 'min', 'median', 'count'], across: ['auto', 'sum', 'mean', 'max', 'first'],
  values: true, axis: true, legend: true, short: true, decimals: ['auto', '0', '1', '2'], hole: [0, 0.9], weight: [0, 6], curve: true, zero: true, scale: ['same', 'each', 'rank'],
  turns: [0, 40, 1], pieces: [0, 9000, 1], bins: [0, 120, 1], apart: true, soft: [0.2, 5], overlap: [0, 5], levels: [0, 60, 1], sized: true, trend: true, log: ['auto', 'yes', 'no'],
  icons: ['none', 'swap', 'over'], iconSize: [0.1, 6], iconTop: [1, 600, 1], iconC: ['auto', 'value', 'fg', 'bg'],
  jitter: [0, 3], rimW: [0, 24], rimC: ['bg', 'fg', 'self', 'next'], bare: true, lineW: [0.1, 8], lineDash: ['solid', 'dash', 'dot'], knots: [0, 5], guide: [0, 5],
  colorShift: [0, 7, 1], colorN: [0, 8, 1],
  perRow: [0, 60, 1], goal: [0, 1e12], textSize: [0.4, 3], titleSize: [0.3, 3.5], titleWeight: [300, 700, 100], titleGap: [-0.08, 0.5], align: ['l', 'c', 'r'], subSize: [0.4, 3], sourceSize: [0.4, 3], legendSize: [0.4, 3], shiftX: [-0.5, 0.5], shiftY: [-0.5, 0.5], margin: [0, 3],
};
const LATE = { ...TYPE_BASE, short: true, decimals: 'auto', titleSize: 1, titleWeight: 700, titleGap: 0, align: 'l', subSize: 1, sourceSize: 1, legendSize: 1, shiftX: 0, shiftY: 0, margin: 1, perRow: 0 };
/** O valor de um ajuste agora: o da pessoa, o do gráfico ou o de fábrica. */
export const optOf = (S, k) => S.opts[k] ?? CHARTS[S.chart]?.set?.[k] ?? LATE[k] ?? DEFAULTS[k];

export const SPACE = { on: false, tilt: 52, turn: 35, height: 1, contrast: 1, curve: 1, even: false, wall: 'blend', glass: 0, fog: 0, blur: 0, focus: 0.8, move: 'none', swing: 25, zoom: 1, panX: 0, panY: 0 };
export const SPACE_OPTS = { on: true, tilt: [0, 84, 1], turn: [0, 359, 1], height: [0, 4], contrast: [0, 5], curve: [0.1, 8], even: true, wall: ['blend', 'fade', 'none', 'block'], glass: [0, 1], fog: [0, 1], blur: [0, 200, 1], focus: [0, 1], move: ['none', 'sway', 'full'], swing: [1, 180, 1], zoom: [0.2, 8], panX: [-1, 1], panY: [-1, 1] };
const PREP = { filters: [], period: 'none', join: 'sum', count: 'raw', gaps: 'gap', flip: false };

export const FONTS = ['font', ...TEXTS.map(fontKey)];
export const fresh = () => ({
  sample: 'world', auto: true, data: '', title: null, sub: null, source: null,
  chart: 'stitch', opts: {}, map: { name: -1, group: -1, vals: [] }, prep: structuredClone(PREP), edits: {}, board: [],
  prefix: '', suffix: '', space: { ...SPACE }, fill: 'auto', cell: 16, cells: 'scale', ground: true, round: 0, crisp: true, heads: true, tags: true,
  motion: 'none', live: true, turns: 1, seconds: 8, format: 'full', ...Object.fromEntries(FONTS.map((k) => [k, ''])), photo: '', look: '', ...FINISH_ZERO,
});
export const PLAIN = { fill: FILLS, cells: ['scale', 'full', 'tile'], cell: [4, 90, 0.1], ground: true, crisp: true, heads: true, tags: true, round: [0, 1], motion: ['none', 'grow', 'race'], live: true, turns: [1, 8, 1], seconds: [2, 30, 1] };

const fit = (v, rule, or) => {
  if (rule === true) return typeof v === 'boolean' ? v : or;
  if (typeof rule[0] === 'string') return rule.includes(v) ? v : or;
  if (!Number.isFinite(v)) return or;
  const n = Math.min(rule[1], Math.max(rule[0], v));
  return rule[2] ? Math.round(n / rule[2]) * rule[2] : n;
};
const word = (v, most) => (typeof v === 'string' ? v.slice(0, most) : null);

/** Confere o estado inteiro. Serve pro link, pra galeria e pra versão antiga guardada. */
export function tidy(raw, FONT = /^$/) {
  const S = fresh();
  const r = raw && typeof raw === 'object' ? raw : {};
  if (Object.hasOwn(SAMPLES, r.sample ?? '')) S.sample = r.sample;
  if (Object.hasOwn(CHARTS, r.chart ?? '')) S.chart = r.chart;
  S.look = /^[a-z0-9-]{1,24}$/i.test(r.look || '') ? r.look : ''; // o pronto escolhido: fica aceso na lista
  S.auto = r.auto === true;
  if (typeof r.data === 'string' && r.data && openTable(r.data)) S.data = r.data;
  for (const k of ['title', 'sub', 'source']) S[k] = word(r[k], 300);
  for (const k of ['prefix', 'suffix']) S[k] = word(r[k], 12) || '';
  for (const k of FONTS) S[k] = FONT.test(r[k] || '') ? r[k] : '';
  S.photo = /^photo:[0-9a-f]{20}$/.test(r.photo || '') ? r.photo : '';
  for (const [k, rule] of Object.entries(PLAIN)) S[k] = fit(r[k], rule, S[k]);
  for (const [k, rule] of Object.entries(OPTS)) {
    const v = r.opts?.[k];
    // a peça pode ir mais longe que o de sempre: vale a faixa dela
    const own = PIECES[S.chart]?.[k];
    const wide = own?.length > 3 && typeof rule[0] === 'number' ? [Math.min(rule[0], own[2]), Math.max(rule[1], own[3]), k === 'lean' && own[3] - own[2] < 9 ? undefined : rule[2]] : rule; // inclinação curta anda em fração, não de grau em grau
    const ok = v == null ? undefined : fit(v, wide, undefined);
    if (ok !== undefined) S.opts[k] = ok;
  }
  const own = Array.isArray(r.opts?.own) ? r.opts.own.filter((g) => SYMBOLS.includes(g)).slice(0, MAX_RUNGS) : [];
  if (own.length) S.opts.own = own;
  const figs = Array.isArray(r.opts?.figs) ? [...new Set(r.opts.figs.filter((g) => typeof g === 'string' && isFig(g)))].slice(0, 80) : [];
  if (figs.length) S.opts.figs = figs;
  const linked = Array.isArray(r.opts?.linkOwn) ? [...new Set(r.opts.linkOwn.filter((k) => typeof k === 'string' && k.length < 300))].slice(0, 24) : [];
  if (linked.length) S.opts.linkOwn = linked;
  for (const [k, rule] of Object.entries(SPACE_OPTS)) S.space[k] = fit(r.space?.[k], rule, S.space[k]);
  const col = (v) => (Number.isInteger(v) && v >= -2 && v < 60 ? v : -1);
  S.map = { name: col(r.map?.name ?? -1), group: col(r.map?.group ?? -1), vals: (Array.isArray(r.map?.vals) ? r.map.vals : []).map(col).filter((v) => v >= 0).slice(0, 60) };
  const p = r.prep || {};
  S.prep = {
    filters: (Array.isArray(p.filters) ? p.filters : []).filter((f) => f && col(f.c) >= 0 && [...OPS.num, ...OPS.text, ...OPS.date].includes(f.op)).slice(0, MAX_FILTERS).map((f) => ({ c: f.c, op: f.op, v: String(f.v ?? '').slice(0, 80) })),
    period: fit(p.period, PERIODS, 'none'), join: fit(p.join, JOINS, 'sum'), count: fit(p.count, COUNTS, 'raw'), gaps: fit(p.gaps, GAPS, 'gap'), flip: p.flip === true,
  };
  for (const [id, e] of Object.entries(r.edits || {}).slice(0, 64)) {
    if (!e || typeof e !== 'object' || id.length > 300 || id === '__proto__') continue;
    const out = {};
    const num = (k, a, b) => Number.isFinite(e[k]) && (out[k] = Math.min(b, Math.max(a, e[k])));
    (num('x', -2, 2), num('y', -2, 2), num('s', 0.2, 8), num('r', -360, 360), num('w', 300, 700), num('g', -0.12, 0.8));
    if (FONT.test(e.f || '') && e.f) out.f = e.f;
    if (['l', 'c', 'r'].includes(e.al)) out.al = e.al;
    if (e.c === 'fg' || e.c === 'soft' || (Number.isInteger(e.c) && e.c >= 0 && e.c < 24)) out.c = e.c;
    if (e.hide === true) out.hide = true;
    if (typeof e.t === 'string') out.t = e.t.slice(0, 300);
    if (Object.keys(out).length) S.edits[id] = out;
  }
  for (const [k, [a, b]] of Object.entries(FINISH_RANGES)) S[k] = Number.isFinite(r[k]) ? Math.round(Math.min(b, Math.max(a, r[k]))) : FINISH_ZERO[k];
  S.board = tidyParts(r.board, (k) => Object.hasOwn(CHARTS, k) && k !== 'flightdeck');
  S.format = typeof r.format === 'string' ? r.format : 'full';
  return S;
}

// o link não aceita < > " ' `: vão os parecidos de tipografia
const LOOKS = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '’' };
const calm = (s) => (typeof s === 'string' ? s.replace(/[<>"'`]/g, (c) => LOOKS[c]) : s);
const CHUNK = 380;
/** O estado num formato que o link sabe conferir. */
export function pack(S) {
  const { data, edits, ...rest } = structuredClone(S);
  const safe = calm(data);
  for (const k of ['title', 'sub', 'source', 'prefix', 'suffix']) rest[k] = calm(rest[k]);
  if (rest.opts?.linkOwn) rest.opts.linkOwn = rest.opts.linkOwn.map(calm);
  rest.prep.filters.forEach((f) => (f.v = calm(f.v)));
  rest.parts = Array.from({ length: Math.ceil(safe.length / CHUNK) }, (_, i) => safe.slice(i * CHUNK, (i + 1) * CHUNK));
  rest.texts = Object.entries(edits).slice(0, 64).map(([id, e]) => ({ id: calm(id), x: 0, y: 0, s: 1, r: 0, c: '', t: '', w: 0, al: '', ...e, f: '', g: e.g ?? 9, c: e.c == null ? '' : String(e.c), t: calm(e.t || ''), hide: !!e.hide }));
  return rest;
}
export function unpack(p) {
  const { parts, texts, ...rest } = p || {};
  const edits = {};
  for (const { id, ...e } of texts || []) {
    const out = { ...(e.x && { x: e.x }), ...(e.y && { y: e.y }), ...(e.s !== 1 && { s: e.s }), ...(e.r && { r: e.r }), ...(e.w && { w: e.w }), ...(e.al && { al: e.al }), ...(Number.isFinite(e.g) && e.g < 9 && { g: e.g }), ...(e.hide && { hide: true }), ...(e.t && { t: e.t }) };
    if (e.c) out.c = /^\d+$/.test(e.c) ? +e.c : e.c;
    if (id) edits[id] = out;
  }
  return { ...rest, data: (parts || []).join(''), edits };
}
/** Tudo o que um link pode trazer, com um exemplo de cada tipo. */
export const shape = () => ({
  ...pack(fresh()), title: '', sub: '', source: '', parts: [''], texts: [{ id: '', x: 0, y: 0, s: 1, r: 0, c: '', t: '', w: 0, al: '', f: '', g: 0.5, hide: false }],
  opts: { ...Object.fromEntries(Object.entries(OPTS).map(([k, rule]) => [k, rule === true ? true : rule[0]])), own: [''], figs: [''], linkOwn: [''] }, board: [part('', 0, 0, 1, 1)],
  map: { name: 0, group: 0, vals: [0] }, prep: { ...PREP, filters: [{ c: 0, op: '', v: '' }] },
});
