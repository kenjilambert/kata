import { cleanLoose } from '../../core/loose.js';
import { cleanForms } from '../../core/shapeForm.js';
import { SYMMETRY_VALUES } from '../../core/symmetry.js';
import { SHAPES } from './shapes.js';
import { LAYOUT_KEYS } from './layouts.js';
import { sanitizeSvgForRecolor } from './svgVectorShape.js';

export const LINEAR_GRADIENT_DIRECTIONS = [
  'left-to-right',
  'right-to-left',
  'top-to-bottom',
  'bottom-to-top',
  'tl-to-br',
  'br-to-tl',
  'tr-to-bl',
  'bl-to-tr',
];

// --- limpeza de snapshot vindo de fora (link #k=, código colado, preset do
// localStorage, Galeria, link do Mosaico). Tudo aqui vira markup SVG via innerHTML, então só
// passa o que a própria UI conseguiria produzir: chaves conhecidas, cores
// hex, números dentro da faixa dos controles, formas que existem. Sem isso
// um link montado à mão injetava HTML na página ou travava a aba
// (resolução 5000, forma inexistente).
const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const CUSTOM_KEY_RE = /^custom:(\d+)$/;
const MASK_DATA_URL_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
const SNAPSHOT_ENUMS = {
  detailGradient: ['uniform', 'edge', 'center'],
  symmetry: SYMMETRY_VALUES,
  densityGradient: ['none', 'linear', 'radial'],
  layout: ['none', ...LAYOUT_KEYS],
  gradientDirection: [...LINEAR_GRADIENT_DIRECTIONS, 'center-out', 'edge-out'],
};
const SNAPSHOT_BOOLEANS = [
  'fillEnabled',
  'strokeEnabled',
  'gradientFillEnabled',
  'grainEnabled',
  'transparentBg',
  'blackIcon',
  'invertColors',
];
// [mín, máx, inteiro?] — mesma faixa dos sliders (ou um pouco mais larga
// quando o valor vem de randomização, ex.: strokeWidth)
const SNAPSHOT_NUMBERS = {
  resolution: [2, 40, true],
  fillDensity: [0.05, 1, false],
  subdivisionChance: [0, 1, false],
  strokeWidth: [0.05, 0.6, false],
  strokeOutlineWidth: [0.1, 12, false],
  gradientFillAngle: [0, 360, false],
  grainIntensity: [0, 1, false],
  grainSize: [0, 1, false],
  gradientStrength: [0, 1, false],
  backs: [0, 1, false],
  seen: [1, 7, false],
};
const SNAPSHOT_MAX_COLORS = 32;
const SNAPSHOT_MAX_STOPS = 16;
const SNAPSHOT_MAX_CUSTOM_SHAPES = 32;

function isHexColor(v) {
  return typeof v === 'string' && HEX_COLOR_RE.test(v);
}

export function clampNumber(v, min, max, integer) {
  const n = Number(v);
  if (typeof v === 'boolean' || v === null || v === '' || !Number.isFinite(n)) return undefined;
  const clamped = Math.min(max, Math.max(min, n));
  return integer ? Math.round(clamped) : clamped;
}

// ícone SVG enviado: passa de novo pelo mesmo filtro do upload (allowlist),
// já que o markup guardado no link/preset pode ter sido editado à mão
function sanitizeCustomShape(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.key !== 'string' || !CUSTOM_KEY_RE.test(raw.key)) return null;
  if (raw.kind === 'mask') {
    if (typeof raw.maskDataUrl !== 'string' || !MASK_DATA_URL_RE.test(raw.maskDataUrl)) return null;
    return { key: raw.key, kind: 'mask', maskDataUrl: raw.maskDataUrl };
  }
  if (raw.kind !== 'vector') return null;
  const vb = raw.viewBox;
  if (!vb || typeof vb !== 'object') return null;
  const nums = [vb.minX, vb.minY, vb.width, vb.height].map(Number);
  if (!nums.every((n) => Number.isFinite(n)) || nums[2] <= 0 || nums[3] <= 0) return null;
  if (typeof raw.innerMarkup !== 'string') return null;
  const isStrokeIcon = raw.paint === 'stroke';
  const strokeWidth = clampNumber(raw.strokeWidth, 0.01, 1000, false) ?? 2;
  // ícone de contorno: o filtro lê a pintura da raiz, então reconstrói ela
  const rootPaint = isStrokeIcon ? ` fill="none" stroke="currentColor" stroke-width="${strokeWidth}"` : '';
  const clean = sanitizeSvgForRecolor(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${nums.join(' ')}"${rootPaint}>${raw.innerMarkup}</svg>`
  );
  if (!clean) return null;
  const shape = { key: raw.key, kind: 'vector', viewBox: clean.viewBox, innerMarkup: clean.innerMarkup };
  if (clean.paint === 'stroke') {
    shape.paint = 'stroke';
    shape.strokeWidth = clean.strokeWidth;
  }
  return shape;
}

const TURNS = ['tl', 'tr', 'br', 'bl'];
// a cor de trás, quando tem, vai no fim: "forma,lado,cor,giro|#cor"
const packCell = (c) => {
  if (!c) return '';
  const back = c.under ? `|${c.under}` : '';
  if (c.shape === 'blank') return back;
  if (c.shape === 'subdivided') return [...TURNS.map((k) => packCell(c.subCells[k])), c.manualRotation || 0, ...(c.manualFlip || back ? [c.manualFlip ? 1 : 0] : []), ...(back ? [c.under] : [])];
  return [c.shape, c.orientation || '', c.color, c.manualRotation || 0, ...(c.manualFlip ? [1] : [])].join(',') + back;
};
/** Blocos arrumados à mão, em pouco texto (vai em preset, Galeria e link). */
export const packBlocks = (grid) => grid.map((row) => row.map(packCell));

/** O caminho de volta; null se algo ali não é um bloco de verdade. */
export function readBlocks(raw, size, shapes) {
  const cell = (v, deep) => {
    if (v === '') return { shape: 'blank' };
    if (Array.isArray(v)) {
      if (deep || v.length < 5 || v.length > 7) return null;
      const subs = v.slice(0, 4).map((s) => cell(s, true));
      return subs.every(Boolean) ? { shape: 'subdivided', subCells: Object.fromEntries(TURNS.map((k, i) => [k, subs[i]])), manualRotation: clampNumber(v[4], 0, 360, false) ?? 0, ...(v[5] === 1 ? { manualFlip: true } : {}), ...(isHexColor(v[6]) ? { under: v[6] } : {}) } : null;
    }
    if (typeof v !== 'string') return null;
    const [front, back] = v.split('|');
    const under = isHexColor(back) ? { under: back } : {};
    if (front === '' && back) return under.under ? { shape: 'blank', ...under } : null;
    const [shape, orientation, color, turn, flip] = front.split(',');
    if (!shapes(shape) || !isHexColor(color)) return null;
    return { shape, orientation: TURNS.includes(orientation) ? orientation : undefined, color, manualRotation: clampNumber(turn, 0, 360, false) ?? 0, ...(flip === '1' ? { manualFlip: true } : {}), ...under };
  };
  if (!Array.isArray(raw) || raw.length !== size) return null;
  const grid = raw.map((row) => (Array.isArray(row) && row.length === size ? row.map((v) => cell(v)) : [null]));
  return grid.every((row) => row.every(Boolean)) ? grid : null;
}

// devolve um snapshot NOVO só com campos válidos, ou null se faltar o
// essencial (cores). Campos inválidos somem — o state fica com o valor atual.
function drawnFrom(d) {
  if (!isHexColor(d?.color)) return null;
  const at = clampNumber(d.at, 0, 999, true);
  return { color: d.color, weight: clampNumber(d.weight, 0, 100, false) ?? 1, ...(isHexColor(d.on) ? { on: d.on } : {}), ...(at != null ? { at } : {}) };
}
export function sanitizeSnapshot(raw, themeKeys = []) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};

  const colors = Array.isArray(raw.colors)
    ? raw.colors
        .filter((c) => c && typeof c === 'object' && isHexColor(c.color))
        .slice(0, SNAPSHOT_MAX_COLORS)
        .map((c) => ({
          color: c.color,
          weight: clampNumber(c.weight, 0, 100, false) ?? 1,
          // a cor com que o desenho foi sorteado (ver recolor em core/palette.js)
          ...(drawnFrom(c.was) ? { was: drawnFrom(c.was) } : {}),
          ...(Array.isArray(c.more) && drawnFrom(c.was) ? { more: c.more.slice(0, SNAPSHOT_MAX_COLORS).map(drawnFrom).filter(Boolean) } : {}),
          ...(c.extra === true && !c.was ? { extra: true } : {}),
        }))
    : [];
  if (!colors.length) return null;
  out.colors = colors;

  if (typeof raw.themeKey === 'string') {
    out.themeKey = raw.themeKey === 'custom' || themeKeys.includes(raw.themeKey) ? raw.themeKey : 'custom';
  }
  const seed = clampNumber(raw.seed, 0, 4294967295, true);
  if (seed !== undefined) out.seed = seed;
  for (const [key, [min, max, integer]] of Object.entries(SNAPSHOT_NUMBERS)) {
    const v = clampNumber(raw[key], min, max, integer);
    if (v !== undefined) out[key] = v;
  }
  for (const [key, allowed] of Object.entries(SNAPSHOT_ENUMS)) {
    if (allowed.includes(raw[key])) out[key] = raw[key];
  }
  if ([0, 90, 180, 270].includes(raw.rotation)) out.rotation = raw.rotation;
  for (const key of SNAPSHOT_BOOLEANS) {
    if (typeof raw[key] === 'boolean') out[key] = raw[key];
  }
  out.loose = cleanLoose(raw.loose);
  out.shapeForms = cleanForms(raw.shapeForms);
  // preset antigo (antes de fill/stroke separados) — só a comparação com 'outline' importa
  if (raw.fillMode === 'outline' || raw.fillMode === 'solid') out.fillMode = raw.fillMode;
  for (const key of ['background', 'strokeColor', 'grainColor']) {
    if (isHexColor(raw[key])) out[key] = raw[key];
  }

  if (Array.isArray(raw.gradientStops)) {
    const stops = raw.gradientStops
      .filter((s) => s && typeof s === 'object' && isHexColor(s.color))
      .slice(0, SNAPSHOT_MAX_STOPS)
      .map((s) => ({ position: clampNumber(s.position, 0, 1, false) ?? 0, color: s.color }));
    if (stops.length >= 2) out.gradientStops = stops;
  }

  const customShapes = [];
  const seenCustom = new Set();
  if (Array.isArray(raw.customShapes)) {
    for (const s of raw.customShapes.slice(0, SNAPSHOT_MAX_CUSTOM_SHAPES)) {
      const clean = sanitizeCustomShape(s);
      if (clean && !seenCustom.has(clean.key)) {
        seenCustom.add(clean.key);
        customShapes.push(clean);
      }
    }
  }
  out.customShapes = customShapes;
  // contador nunca abaixo de um índice já usado (senão o próximo upload repetia a chave)
  const maxCustomIndex = customShapes.reduce((m, s) => Math.max(m, Number(CUSTOM_KEY_RE.exec(s.key)[1])), -1);
  out.customShapeCounter = Math.max(maxCustomIndex + 1, clampNumber(raw.customShapeCounter, 0, 1e6, true) ?? 0);

  const shapesAllowed = Array.isArray(raw.shapesAllowed)
    ? [...new Set(raw.shapesAllowed.filter((k) => typeof k === 'string' && (Object.hasOwn(SHAPES, k) || seenCustom.has(k))))]
    : [];
  out.shapesAllowed = shapesAllowed.length ? shapesAllowed : ['square'];

  const grid = raw.blocks && readBlocks(raw.blocks, out.resolution, (k) => Object.hasOwn(SHAPES, k) || seenCustom.has(k));
  if (grid) out.blocks = packBlocks(grid);

  // os dois desligados = ícone vazio; a UI nunca deixa chegar nisso
  if (out.fillEnabled === false && out.strokeEnabled === false) out.fillEnabled = true;
  return out;
}
