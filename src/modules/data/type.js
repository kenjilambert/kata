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
export function dressText(marks, o, { n, fonts = {}, isValue, isName, measure, caps, W = 0, H = 0 }) {
  const grown = [];
  const made = {};
  for (const x of marks) {
    if (x.k !== 'text') continue;
    const k = (x.tk = textKind(x, isValue, isName));
    if (k !== 'title') {
      if (fonts[k]) x.f = fonts[k];
      if (o[k + 'Gap']) x.gap = o[k + 'Gap'];
      if (o[k + 'Weight'] !== TYPE_BASE[k + 'Weight']) x.w = o[k + 'Weight'];
      if ((k === 'name' || k === 'num') && o[k + 'Size'] !== 1) {
        if (x.grown) made[k] = Math.max(made[k] || 0, x.grown); // a peça já cresceu este
        else if (o[k + 'Size'] > 1 && measure) grown.push(x);
        else x.s *= o[k + 'Size'];
      }
    }
    const c = inkAt(o[k + 'C'], n);
    if (c !== undefined) (x.c = c), (x.on = undefined);
  }
  return grown.length ? growText(marks, grown, o, { measure, caps, W, H }) : made;
}

/**
 * Letra aumentada cresce até onde cabe: não bate em outro texto, não sai da arte e
 * não é cortada. Textos do mesmo tipo e tamanho crescem juntos, pra lista não ficar
 * com uma letra de cada tamanho.
 */
function growText(marks, grown, o, { measure, caps, W, H }) {
  const sets = new Map();
  for (const x of grown) {
    const key = `${x.tk}|${Math.round(x.s * 2)}`;
    if (!sets.has(key)) sets.set(key, { by: o[x.tk + 'Size'], list: [] });
    const g = sets.get(key);
    g.list.push([x, x.s]);
    const cap = caps?.get(x.t);
    if (cap) g.by = Math.max(1, Math.min(g.by, cap));
  }
  const setOf = new Map();
  for (const g of sets.values()) for (const [x] of g.list) setOf.set(x, g);
  const wide = new Map();
  const boxOf = (x, by) => {
    if (!wide.has(x)) wide.set(x, measure(x.t, 100, x.w || 500, x.tk) / 100);
    const s = x.s * by;
    const w = wide.get(x) * s;
    const a = x.al === 'r' ? -w : x.al === 'c' ? -w / 2 : 0;
    const b = x.b === 't' ? 0 : x.b === 'm' ? -s * 0.4 : -s * 0.8;
    if (!x.rot) return [x.x + a, x.y + b, x.x + a + w, x.y + b + s * 0.8];
    const [c, d] = [Math.cos(x.rot), Math.sin(x.rot)];
    const p = [[a, b], [a + w, b], [a, b + s * 0.8], [a + w, b + s * 0.8]].map(([i, j]) => [x.x + i * c - j * d, x.y + i * d + j * c]);
    return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
  };
  const texts = marks.filter((x) => x.k === 'text' && x.t && !x.hide);
  const hits = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
  if (texts.length <= 420) {
    const base = texts.map((x) => boxOf(x, 1));
    const by = (x) => setOf.get(x)?.by ?? 1;
    // quem já se encostava no tamanho normal é do desenho: não conta
    const free = [];
    const big = texts.map((x) => boxOf(x, by(x)));
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if ((setOf.has(texts[i]) || setOf.has(texts[j])) && hits(big[i], big[j]) && !hits(base[i], base[j])) free.push([i, j]);
    const out = (b) => b[0] < 0 || b[1] < 0 || b[2] > W || b[3] > H;
    const edge = W && H ? texts.map((x, i) => i).filter((i) => setOf.has(texts[i]) && out(big[i]) && !out(base[i])) : [];
    for (let turn = 0; turn < 24; turn++) {
      const less = new Set();
      for (const [i, j] of free) if (hits(boxOf(texts[i], by(texts[i])), boxOf(texts[j], by(texts[j])))) for (const x of [texts[i], texts[j]]) if (setOf.get(x)?.by > 1) less.add(setOf.get(x));
      for (const i of edge) if (by(texts[i]) > 1 && out(boxOf(texts[i], by(texts[i])))) less.add(setOf.get(texts[i]));
      if (!less.size) break;
      for (const g of less) g.by = Math.max(1, g.by * 0.95);
    }
  }
  // até onde cada tipo de texto cresceu de verdade: o painel conta quando para antes do pedido
  const room = {};
  for (const g of sets.values()) for (const [x, s] of g.list) (x.s = s * g.by), (room[x.tk] = Math.max(room[x.tk] || 0, g.by));
  return room;
}
