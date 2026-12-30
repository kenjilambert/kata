// A letra da peça, texto por texto: cada um tem a própria fonte, tamanho, peso,
// espaço, entrelinha, alinhamento e cor. O zero de cada ajuste é o que o Kata
// já desenhava, então nada muda até alguém mexer.
export const TEXTS = ['title', 'sub', 'source', 'fact', 'name', 'num', 'legend'];
const INKS = ['auto', 'fg', 'soft', ...Array.from({ length: 8 }, (_, i) => 'c' + i)];
const SIDES = ['auto', 'l', 'c', 'r'];
const size = [0.3, 4];
const gap = [-0.12, 0.8];
/** Os que nasceram aqui. titleSize, subSize, align e companhia já existiam em state.js. */
export const TYPE_OPTS = {
  titleLead: [0.5, 2.5], titleWide: [0.2, 1], subLead: [0.5, 2.5], subWide: [0.2, 1], subLines: [1, 10, 1],
  subAlign: SIDES, sourceAlign: SIDES, nameAlign: SIDES, numAlign: SIDES,
  factSize: size, nameSize: size, numSize: size,
  subGap: gap, sourceGap: gap, factGap: gap, nameGap: gap, numGap: gap, legendGap: gap,
  subWeight: [300, 700, 100], sourceWeight: [300, 700, 100], factWeight: [300, 700, 100], legendWeight: [300, 700, 100],
  nameWeight: [200, 700, 100], numWeight: [200, 700, 100], // 200 deixa cada um com o peso do desenho
  ...Object.fromEntries(TEXTS.map((k) => [k + 'C', INKS])),
};
export const TYPE_BASE = {
  titleLead: 1, titleWide: 1, subLead: 1, subWide: 1, subLines: 2, subAlign: 'auto', sourceAlign: 'auto', nameAlign: 'auto', numAlign: 'auto',
  factSize: 1, nameSize: 1, numSize: 1, subSize: 1, sourceSize: 1, legendSize: 1, titleSize: 1,
  subGap: 0, sourceGap: 0, factGap: 0, nameGap: 0, numGap: 0, legendGap: 0,
  subWeight: 500, sourceWeight: 500, factWeight: 600, legendWeight: 600, nameWeight: 200, numWeight: 200,
  ...Object.fromEntries(TEXTS.map((k) => [k + 'C', 'auto'])),
};
/** Que ajustes cada texto tem, na ordem do painel. */
export const HAS = {
  title: ['Size', 'Weight', 'Gap', 'Lead', 'Wide', 'Align', 'C'],
  sub: ['Size', 'Weight', 'Gap', 'Lead', 'Wide', 'Lines', 'Align', 'C'],
  source: ['Size', 'Weight', 'Gap', 'Align', 'C'],
  fact: ['Size', 'Weight', 'Gap', 'C'],
  name: ['Size', 'Weight', 'Gap', 'Align', 'C'],
  num: ['Size', 'Weight', 'Gap', 'Align', 'C'],
  legend: ['Size', 'Weight', 'Gap', 'C'],
};
export const fontKey = (k) => k + 'Font';
export const sideOf = (v, or) => ({ l: 0, c: 0.5, r: 1 })[v && v !== 'auto' ? v : or] ?? 0;
/** Cor guardada, em cor de desenho: undefined é a de sempre. */
export const inkAt = (v, n) => (!v || v === 'auto' ? undefined : v === 'fg' || v === 'soft' ? v : Number(v.slice(1)) % Math.max(1, n));
/** Número, data curta e porcentagem de um lado; nome do outro. */
// nome da tabela é nome mesmo quando parece número: 1月, 2024, 3 mar
export const textKind = (x, isValue, isName) => (x.role === 'micro' ? 'fact' : TEXTS.includes(x.role) ? x.role : isName?.(x.t) ? 'name' : isValue(x.t) || /^[^\p{L}]*\d[^\p{L}]*\p{L}{0,3}\.?$/u.test(String(x.t)) ? 'num' : 'name');

/** Veste os textos já no lugar: fonte, peso, espaço, cor e, nos rótulos, o tamanho. */
export function dressText(marks, o, { n, fonts = {}, isValue, isName }) {
  for (const x of marks) {
    if (x.k !== 'text') continue;
    const k = (x.tk = textKind(x, isValue, isName));
    if (k !== 'title') {
      if (fonts[k]) x.f = fonts[k];
      if (o[k + 'Gap']) x.gap = o[k + 'Gap'];
      if (o[k + 'Weight'] !== TYPE_BASE[k + 'Weight']) x.w = o[k + 'Weight'];
      if ((k === 'name' || k === 'num') && o[k + 'Size'] !== 1) x.s *= o[k + 'Size'];
    }
    const c = inkAt(o[k + 'C'], n);
    if (c !== undefined) (x.c = c), (x.on = undefined);
  }
}
