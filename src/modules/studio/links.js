// Nós: a pilha de efeitos também é um desenho de fios. Cada efeito guarda de
// onde vem a imagem dele (i), de onde vem o mapa dele (j) e se é ele quem sai
// (o). Sem nada disso a pilha é a lista de sempre: cada um recebe o de cima.
import { FX, isWarp, makeFx } from './effects.js';
import { MOD_WAYS, canMod } from './modulate.js';

export const IN = 'in'; // a imagem, antes de qualquer efeito
export const MAP_WAY = MOD_WAYS.findIndex((w) => w.id === 'map');
/** Desenho puro: não olha pra imagem que entra. */
export const isBorn = (f) => FX[f.id].born === true;
export const isSecond = (f) => FX[f.id].second === true;
/** Os efeitos que entram no desenho: os presos numa camada ficam de fora. */
export const rowOf = (stack, layers = []) => stack.filter((f) => !(f.l && layers.some((l) => l.id === f.l)));

const at = (row, id, i) => {
  const k = id ? row.findIndex((f) => f.n === id) : -1;
  return k >= 0 && k < i ? k : null;
};
/** De qual efeito vem a imagem do efeito i: -1 é a imagem de entrada. */
export const inputOf = (row, i) => (row[i].i === IN ? -1 : (at(row, row[i].i, i) ?? i - 1));
/** De qual vem o mapa (ou a segunda imagem). null: nenhum. */
export const mapOf = (row, i) => (row[i].j === IN ? -1 : (at(row, row[i].j, i) ?? (isSecond(row[i]) && FX[row[i].id].needs ? -1 : null)));
export const outOf = (row) => {
  const k = row.findIndex((f) => f.o);
  return k < 0 ? row.length - 1 : k;
};
/** O que o motor tem que fazer, na ordem. a e b dizem de que passo ler. */
export function planOf(row) {
  const real = (i) => (i === null ? null : i < 0 ? -1 : row[i].on ? i : real(inputOf(row, i)));
  const need = new Set();
  const visit = (i) => {
    if (i === null || i < 0 || need.has(i)) return;
    need.add(i);
    visit(real(inputOf(row, i)));
    visit(real(mapOf(row, i)));
  };
  visit(real(row.length ? outOf(row) : -1));
  const steps = [...need].sort((a, b) => a - b).map((i) => ({ i, f: row[i], a: real(inputOf(row, i)), b: real(mapOf(row, i)) }));
  const plain = steps.length === row.filter((f) => f.on).length && steps.every((s, k) => s.b === null && s.a === (k ? steps[k - 1].i : -1));
  return { steps, plain };
}
export const branched = (row) => row.some((f) => f.i || f.j || f.o);

const newId = (row) => {
  let id;
  do id = Math.random().toString(36).slice(2, 7);
  while (id === IN || row.some((f) => f.n === id));
  return id;
};
/** Escreve por extenso o que estava só subentendido. */
export function freeze(row) {
  const a = row.map((_, i) => inputOf(row, i));
  const b = row.map((_, i) => mapOf(row, i));
  const out = outOf(row);
  row.forEach((f) => (f.n ||= newId(row)));
  row.forEach((f, i) => {
    f.i = a[i] < 0 ? IN : row[a[i]].n;
    if (b[i] === null) delete f.j;
    else f.j = b[i] < 0 ? IN : row[b[i]].n;
    if (i === out) f.o = true;
    else delete f.o;
  });
  return row;
}
const noMap = (f) => {
  delete f.j;
  delete f.s;
  f.q = Object.fromEntries(Object.entries(f.q || {}).filter(([, q]) => q[0] !== MAP_WAY));
};
/** Põe cada um depois de quem ele usa. Se sobrou uma fila só, volta a ser lista. */
export function tidy(row) {
  const left = [...row];
  const out = [];
  const ready = (id) => !id || id === IN || out.some((f) => f.n === id) || !row.some((f) => f.n === id);
  while (left.length) {
    const k = Math.max(0, left.findIndex((f) => ready(f.i) && ready(f.j)));
    out.push(...left.splice(k, 1));
  }
  const one = out.every((f, i) => inputOf(out, i) === i - 1 && (!f.j || (FX[f.id].needs && f.j === IN))) && outOf(out) === out.length - 1;
  if (one) out.forEach((f) => ['n', 'i', 'j', 's', 'o'].forEach((k) => delete f[k]));
  return out;
}
const uses = (row, f, id) => {
  if (!f || f === IN) return false;
  if (f.n === id) return true;
  return [f.i, f.j].some((x) => x && x !== IN && uses(row, row.find((g) => g.n === x), id));
};
/** Liga: de quem (efeito ou IN) pra qual entrada ('i' imagem, 'j' mapa). false se daria a volta. */
export function link(row, to, port, from) {
  if (from !== IN && uses(row, from, to.n)) return false;
  if (port === 'i') to.i = from === IN ? IN : from.n;
  else {
    const fresh = !to.j;
    to.j = from === IN ? IN : from.n;
    if (fresh && !isSecond(to)) control(to, startOf(to));
  }
  return true;
}
export const unlink = (to, port) => (port === 'i' ? (to.i = IN) : noMap(to));
/** O controle que o mapa pega primeiro: distorção é pela força, o resto é onde aparece. */
const startOf = (f) => (!FX[f.id].cpu && (isWarp(f) || FX[f.id].g === 'focus') && FX[f.id].p.some((p) => p.k === 'amt' && canMod(p)) ? 'amt' : '');
/** O que o mapa controla: '' é onde o efeito aparece; senão, a chave de um controle. */
export function control(f, k) {
  const j = f.j;
  noMap(f);
  f.j = j;
  if (k) f.q[k] = [MAP_WAY, 100, 1];
  else f.s = true;
}
export const controlled = (f) => (f.s ? '' : Object.keys(f.q || {}).find((k) => f.q[k][0] === MAP_WAY) ?? null);
/** Tira um efeito e emenda o fio que passava por ele. */
export function drop(row, f) {
  for (const g of row) {
    if (g.i === f.n) g.i = f.i;
    if (g.j === f.n) noMap(g);
  }
  const rest = row.filter((g) => g !== f);
  if (f.o) (rest.find((g) => g.n === f.i) || rest.at(-1) || {}).o = true;
  return rest;
}
/** Um efeito novo, saindo de from. Se from era o fim, o novo vira o fim. */
export function grow(row, f, from) {
  f.n = newId(row);
  const end = row.find((g) => g.o);
  if (isSecond(f) && FX[f.id].needs && end) {
    f.i = end.n;
    f.j = from === IN || from === end ? IN : from.n;
    delete end.o;
    f.o = true;
  } else {
    f.i = from === IN ? IN : from.n;
    if (!end || end === from) {
      if (end) delete end.o;
      f.o = true;
    }
  }
  row.push(f);
  return row;
}
/** Encaixa f no fio que chega em to. */
export function splice(row, f, to) {
  const src = to.i;
  if (to === f || src === f.n) return false;
  const feed = src === IN ? IN : row.find((g) => g.n === src);
  if (!feed || (feed !== IN && uses(row, feed, f.n))) return false;
  for (const g of row) if (g.i === f.n) g.i = f.i;
  if (f.o) (delete f.o, ((row.find((g) => g.n === f.i) || to).o = true));
  f.i = src;
  to.i = f.n;
  return true;
}
export const dupe = (f) => {
  const c = structuredClone(f);
  delete c.o;
  delete c.n;
  return c;
};
/** Coluna e linha de cada um, pra quem ainda não foi posto à mão. */
export function places(row) {
  const col = [];
  const used = new Set(['0:0']);
  const line = [];
  // o caminho até a saída fica reto, em cima; ramos e mapas descem
  const main = new Set();
  for (let i = row.length ? outOf(row) : -1; i >= 0; i = inputOf(row, i)) main.add(i);
  row.forEach((f, i) => {
    const a = inputOf(row, i);
    const b = mapOf(row, i);
    col[i] = Math.max(a < 0 ? 0 : col[a], b === null || b < 0 ? 0 : col[b]) + 1;
    let y = main.has(i) ? 0 : Math.max(1, a < 0 ? 1 : line[a]);
    while (used.has(`${col[i]}:${y}`)) y++;
    used.add(`${col[i]}:${y}`);
    line[i] = y;
  });
  return row.map((_, i) => [col[i], line[i]]);
}

/** Pontos de partida: cada um mostra uma coisa que a lista não faz. */
const g = (id, over, link = {}) => ({ ...makeFx(id, over), ...link });
const byMap = (k) => ({ j: 'm', ...(k ? { q: { [k]: [MAP_WAY, 100, 1] } } : { s: true }) });
export const IDEAS = [
  [['Formas que torcem a foto', 'Shapes that twist the photo'], () => [g('map', { kind: 1, size: 260 }, { n: 'm', i: IN }), g('wave', { amt: 260 }, { n: 'a', i: IN, ...byMap('amt'), o: true })]],
  [['Dois pontilhados na mesma foto', 'Two dithers in one photo'], () => [g('dither', { pat: 7, dot: 2 }, { n: 'a', i: IN }), g('dither', { pat: 4, dot: 4 }, { n: 'b', i: IN }), g('join', { how: 1, size: 220, mix: 60 }, { n: 'c', i: 'a', j: 'b', o: true })]],
  [['Derrete só na nuvem', 'Melts only in the cloud'], () => [g('map', { kind: 0, size: 420, con: 260 }, { n: 'm', i: IN }), g('melt', { amt: 260 }, { n: 'a', i: IN, ...byMap('amt') }), g('dither', { dot: 3 }, { n: 'b', i: 'a', o: true })]],
  [['Mármore empurra a foto', 'Marble pushes the photo'], () => [g('marble', {}, { n: 'm', i: IN }), g('displace', { amt: 160, size: 12 }, { n: 'a', i: IN, j: 'm', o: true })]],
  [['Azulejo só nos anéis', 'Tiles only in the rings'], () => [g('map', { kind: 4, size: 260, con: 400 }, { n: 'm', i: IN }), g('tiles', {}, { n: 'a', i: IN, ...byMap(''), o: true })]],
];
