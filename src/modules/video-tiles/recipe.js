// O que Som e Espelho fazem igual com a receita compartilhada: conferir o que
// veio de um link (texto de fora, nada é confiável) e sortear no botão Sorte.
import { cleanForms } from '../../core/shapeForm.js';
import { FINISH_RANGES } from '../../core/finish.js';
import { EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState } from '../../core/patternState.js';
import { applyTheme } from '../../core/themes.js';
import { relativeLuminance } from '../../core/color.js';
import { SHAPES } from '../grid-icons/shapes.js';

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// cada cleanX apaga o campo que não presta: fica valendo o que a aba já tinha
function cleanColors(o, key, min = 1) {
  if (!(key in o)) return;
  const list = (Array.isArray(o[key]) ? o[key] : [])
    .filter((c) => HEX.test(c?.color))
    .slice(0, 24)
    .map((c) => ({ color: c.color, weight: Number.isFinite(c.weight) ? clamp(c.weight, 0, 10) : 1 }));
  if (list.length >= min) o[key] = list;
  else delete o[key];
}

/**
 * @param {object} s      ajustes da aba, vindos do link
 * @param {object} ranges { campo: [mín, máx] } dos sliders
 * @param {object} lists  { campo: [opções] } dos seletores
 */
export function cleanSettings(s, ranges, lists) {
  const all = { resolution: [8, 96], shapeScale: [0.2, 1.4], trail: [0, 0.95], seed: [0, 4294967295], ...FINISH_RANGES, ...ranges };
  for (const [k, [a, b]] of Object.entries(all)) {
    if (!(k in s)) continue;
    if (Number.isFinite(s[k])) s[k] = clamp(s[k], a, b);
    else delete s[k];
  }
  for (const k of ['resolution', 'seed']) if (k in s) s[k] = Math.round(s[k]);
  const opts = { format: ['full', ...Object.keys(EXPORT_FRAME_RATIOS)], ...lists };
  for (const [k, ok] of Object.entries(opts)) if (k in s && !ok.includes(s[k])) delete s[k];
  // a proporção sai do formato, nunca do link
  delete s.ratio;
  if (EXPORT_FRAME_RATIOS[s.format]) s.ratio = EXPORT_FRAME_RATIOS[s.format];
  if (!HEX.test(s.inkColor)) delete s.inkColor;
  cleanColors(s, 'customPaletteColors');
  cleanColors(s, 'gradientColors');
  return s;
}

export function cleanPattern(p, themes) {
  if (!p) return p;
  if ('shapeForms' in p) p.shapeForms = cleanForms(p.shapeForms);
  // formas da pessoa não viajam no link
  delete p.customShapes;
  delete p.customShapeCounter;
  if (p.background !== '' && !HEX.test(p.background)) delete p.background;
  cleanColors(p, 'colors');
  if ('shapesAllowed' in p) {
    p.shapesAllowed = p.shapesAllowed.filter((k) => Object.hasOwn(SHAPES, k));
    // só tinha formas da pessoa: lista vazia deixaria o Azulejo sem forma
    if (!p.shapesAllowed.length) delete p.shapesAllowed;
  }
  if (!Object.hasOwn(themes, p.themeKey ?? '')) p.themeKey = 'custom';
  if (!HEX.test(p.harmonyBaseColor)) delete p.harmonyBaseColor;
  if ('harmonyCount' in p) p.harmonyCount = clamp(Math.round(p.harmonyCount) || 4, 1, 8);
  return p;
}

// o link não leva as formas enviadas/desenhadas (seriam o grosso do tamanho)
export function linkPattern(p) {
  const { customShapes, customShapeCounter, ...rest } = p || {};
  return rest;
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const between = (a, b) => a + Math.random() * (b - a);

// um tema qualquer menos o "Limpo" (1 cor só) e o que já está na tela
export function luckyTheme(themes) {
  applyTheme(pick(Object.keys(themes).filter((k) => k !== 'blank' && k !== patternState.themeKey)), themes);
}

// degradê com as cores do tema, do escuro pro claro: o mesmo sentido da luz
export function themeGradient() {
  return [patternState.background || '#0a0a0a', ...patternState.colors.map((c) => c.color)]
    .filter((c, i, all) => HEX.test(c) && all.indexOf(c) === i)
    .slice(0, 4)
    .sort((a, b) => relativeLuminance(a) - relativeLuminance(b))
    .map((color) => ({ color, weight: 1 }));
}
