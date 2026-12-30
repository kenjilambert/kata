// Quais ícones entram numa peça de figuras, qual vai em cada lugar e como ele vira.
import { FIGURES } from '../../core/elastic.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { formsNow, oftenPool } from '../../core/shapeForm.js';

const luck = (i, s) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Figuras que se refazem no espaço que sobra, e depois as formas do Kata. */
export const FIGS = [...FIGURES, ...Object.keys(SHAPES).map((k) => `k:${k}`)];
const OWN = { rails: ['comb', 'dots', 'blinds', 'eggs', 'checker', 'sheaf', 'lens', 'stairs'], mapbubbles: ['target', 'ring', 'eye', 'moon', 'oval'] };
/** As que a peça usa quando ninguém escolheu. */
export const figUsual = (chart) => OWN[chart] || FIGURES;
export const isFig = (k) => FIGS.includes(k) || /^k:custom:\d{1,7}$/.test(k);
/** Onde ficam os ajustes de cada um (tamanho, giro, quanto aparece). */
export const figForm = (k) => (k.startsWith('k:') ? k.slice(2) : `f:${k}`);
/** Os escolhidos, ou null quando valem os de sempre da peça. */
export function figList(o) {
  const own = (o?.figs || []).filter(isFig);
  if (own.length) return own;
  return o?.figure && o.figure !== 'mix' ? [o.figure] : null;
}
let last = [null, null, ''];
/** Com cada um repetido o tanto que ele aparece. */
export function figPool(o, usual = FIGURES) {
  const list = figList(o);
  const forms = formsNow();
  if (!list && !(forms && usual.some((k) => forms[`f:${k}`]?.often > 1))) return null;
  const all = list || usual;
  const key = all.join();
  if (last[0] !== forms || last[2] !== key) {
    const back = Object.fromEntries(all.map((k) => [figForm(k), k]));
    last = [forms, oftenPool(all.map(figForm)).map((k) => back[k]), key];
  }
  return last[1];
}
/**
 * O ícone de um lugar da grade.
 * @param {object} L página
 * @param {{ r: number, c: number, q: number, seed: number, usual: () => string }} at linha, coluna, valor de 0 a 1, sorte e o que a peça usaria sozinha
 */
export function figAt(L, { r, c, q = 0.5, seed, usual }) {
  const base = figUsual(L.chart);
  const pool = figPool(L.o, base);
  const n = pool?.length;
  const by = L.o.figBy || 'luck';
  let kind;
  if (!n) kind = by === 'luck' ? usual() : base[place(by, base.length, r, c, q)];
  else kind = pool[by === 'luck' ? Math.floor(luck(r * 31 + c * 17, seed) * n) % n : place(by, n, r, c, q)];
  const turn = L.o.figTurn || 'fixed';
  const x = luck(r * 19 + c * 43, seed + 5);
  const rot = turn === 'quarter' ? Math.floor(x * 4) * 90 : turn === 'any' ? Math.round(x * 360) : turn === 'value' ? Math.round(Math.min(1, Math.max(0, q)) * 180) : 0;
  const size = L.o.figSize ?? 1;
  return { kind, ...(rot && { rot }), ...(size !== 1 && { size }) };
}
const place = (by, n, r, c, q) => (by === 'value' ? Math.min(n - 1, Math.floor(Math.max(0, q) * n)) : by === 'row' ? r % n : c % n);
