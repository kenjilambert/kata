// Nós: a pilha de efeitos também é um desenho de fios. Cada efeito guarda de
// onde vem a imagem dele (i), de onde vem o mapa dele (j) e se é ele quem sai
// (o). Sem nada disso a pilha é a lista de sempre: cada um recebe o de cima.
import { FX, isWarp, makeFx } from './effects.js';
import { canMod } from './modulate.js';

export const IN = 'in'; // a imagem, antes de qualquer efeito
/** Quantos mapas diferentes mandam nos controles de uma caixa ao mesmo tempo. */
export const MAX_MAPS = 4;
/** A chave do mapa que diz onde o efeito aparece. As outras são de controles. */
export const MASK = '';
// lidos uma vez por quadro, não ponto a ponto
const WHOLE = ['modAmt', 'modSize', 'clean', 'self'];
/** Este controle aceita um fio? O que é contado fora da placa de vídeo, não. */
export const canLink = (f, p) => canMod(p) && !FX[f.id].cpu && p.k !== FX[f.id].ramp && !WHOLE.includes(p.k) && !(f.id === 'dither' && ['dot', 'order'].includes(p.k));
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
/** De qual vem a segunda imagem. null: nenhum. */
export const secondOf = (row, i) => (!isSecond(row[i]) ? null : row[i].j === IN ? -1 : (at(row, row[i].j, i) ?? (FX[row[i].id].needs ? -1 : null)));
/** De qual vem o mapa de cada controle. */
export const mapsOf = (row, i) => {
  const out = {};
  for (const [k, id] of Object.entries(row[i].mm || {})) {
    const a = id === IN ? -1 : at(row, id, i);
    if (a !== null) out[k] = a;
  }
  return out;
};
export const outOf = (row) => {
  const k = row.findIndex((f) => f.o);
  return k < 0 ? row.length - 1 : k;
};
/** O que o motor tem que fazer, na ordem. a, b e m dizem de que passo ler. */
export function planOf(row) {
  const live = (f) => f.on && !FX[f.id].pass;
  const real = (i) => (i === null ? null : i < 0 ? -1 : live(row[i]) ? i : real(inputOf(row, i)));
  const need = new Set();
  const visit = (i) => {
    if (i === null || i < 0 || need.has(i)) return;
    need.add(i);
    visit(real(inputOf(row, i)));
    visit(real(secondOf(row, i)));
    Object.values(mapsOf(row, i)).forEach((k) => visit(real(k)));
  };
  visit(real(row.length ? outOf(row) : -1));
  const steps = [...need].sort((a, b) => a - b).map((i) => ({ i, f: row[i], a: real(inputOf(row, i)), b: real(secondOf(row, i)), m: Object.fromEntries(Object.entries(mapsOf(row, i)).map(([k, v]) => [k, real(v)])) }));
  const plain = steps.length === row.filter(live).length && steps.every((s, k) => s.b === null && !Object.keys(s.m).length && s.a === (k ? steps[k - 1].i : -1));
  return { steps, plain };
}
export const branched = (row) => row.some((f) => f.i || f.j || f.mm || f.o);

const newId = (row) => {
  let id;
  do id = Math.random().toString(36).slice(2, 7);
  while (id === IN || row.some((f) => f.n === id));
  return id;
};
/** Escreve por extenso o que estava só subentendido. */
export function freeze(row) {
  const a = row.map((_, i) => inputOf(row, i));
  const b = row.map((_, i) => secondOf(row, i));
  const m = row.map((_, i) => mapsOf(row, i));
  const out = outOf(row);
  row.forEach((f) => (f.n ||= newId(row)));
  const name = (k) => (k < 0 ? IN : row[k].n);
  row.forEach((f, i) => {
    f.i = name(a[i]);
    if (b[i] === null) delete f.j;
    else f.j = name(b[i]);
    f.mm = Object.fromEntries(Object.entries(m[i]).map(([k, v]) => [k, name(v)]));
    if (!Object.keys(f.mm).length) delete f.mm;
    if (i === out) f.o = true;
    else delete f.o;
  });
  return row;
}
const sources = (f) => [f.i, f.j, ...Object.values(f.mm || {})].filter(Boolean);
/** Põe cada um depois de quem ele usa. Se sobrou uma fila só, volta a ser lista. */
export function tidy(row) {
  const left = [...row];
  const out = [];
  const ready = (id) => id === IN || out.some((f) => f.n === id) || !row.some((f) => f.n === id);
  while (left.length) {
    const k = Math.max(0, left.findIndex((f) => sources(f).every(ready)));
    out.push(...left.splice(k, 1));
  }
  const one = out.every((f, i) => inputOf(out, i) === i - 1 && !f.mm && (!f.j || (FX[f.id].needs && f.j === IN))) && outOf(out) === out.length - 1;
  if (one) out.forEach((f) => ['n', 'i', 'j', 'mm', 'o'].forEach((k) => delete f[k]));
  return out;
}
const uses = (row, f, id) => {
  if (!f || f === IN) return false;
  if (f.n === id) return true;
  return sources(f).some((x) => x !== IN && uses(row, row.find((g) => g.n === x), id));
};
export const loops = (row, to, from) => from !== IN && uses(row, from, to.n);
/** Liga. port: 'i' imagem, 'j' segunda imagem, 'm:chave' um controle ('m:' é
 *  onde o efeito aparece). false se daria a volta, 'many' se passou dos mapas. */
export function link(row, to, port, from) {
  if (loops(row, to, from)) return false;
  const id = from === IN ? IN : from.n;
  if (port === 'i' || port === 'j') to[port] = id;
  else {
    const mm = { ...to.mm, [port.slice(2)]: id };
    if (new Set(Object.entries(mm).filter(([k]) => k).map(([, v]) => v)).size > MAX_MAPS) return 'many';
    to.mm = mm;
  }
  return true;
}
export function unlink(to, port) {
  if (port === 'i') to.i = IN;
  else if (port === 'j') delete to.j;
  else {
    delete to.mm?.[port.slice(2)];
    if (to.mm && !Object.keys(to.mm).length) delete to.mm;
  }
}
/** O controle que um mapa pega quando a pessoa não disse qual: distorção é pela
 *  força, mistura é pelo quanto, o resto é onde aparece. */
export const startOf = (f) => {
  const has = (k) => FX[f.id].p.some((p) => p.k === k && canLink(f, p));
  if (isSecond(f) && has('mix')) return 'mix';
  return (isWarp(f) || FX[f.id].g === 'focus') && has('amt') ? 'amt' : MASK;
};
/** Tira um efeito e emenda o fio que passava por ele. */
export function drop(row, f) {
  for (const g of row) {
    if (g.i === f.n) g.i = f.i;
    if (g.j === f.n) delete g.j;
    for (const k of Object.keys(g.mm || {})) if (g.mm[k] === f.n) unlink(g, 'm:' + k);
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
/** Tudo que está ligado a f, pra trás e pra frente. */
/** Copia o grupo e põe a cópia logo depois dele, já ligada: o efeito soma.
 *  Devolve as cópias, ou null quando o grupo não é um caminho só (duas pontas,
 *  ou nada de imagem pra passar adiante). A ordem quem acerta é o tidy. */
export function chainCopy(row, group) {
  const inside = (id) => group.some((f) => f.n === id);
  const heads = group.filter((f) => !isBorn(f) && !inside(f.i));
  const used = (f) => f.o || row.some((g) => !group.includes(g) && sources(g).includes(f.n));
  let tails = group.filter(used);
  if (!tails.length) tails = group.filter((f) => !group.some((g) => sources(g).includes(f.n)));
  if (heads.length !== 1 || tails.length !== 1 || isBorn(tails[0])) return null;
  const made = new Map();
  for (const f of group) {
    const c = dupe(f);
    c.n = newId([...row, ...made.values()]);
    made.set(f.n, c);
  }
  const same = (id) => made.get(id)?.n ?? id;
  const [head, tail] = [heads[0], tails[0]];
  for (const f of group) {
    const c = made.get(f.n);
    c.i = f === head ? tail.n : same(f.i);
    if (f.j) c.j = same(f.j);
    if (f.mm) c.mm = Object.fromEntries(Object.entries(f.mm).map(([k, v]) => [k, same(v)]));
    delete c.o;
  }
  const end = made.get(tail.n).n;
  for (const g of row) {
    if (group.includes(g)) continue;
    for (const k of ['i', 'j']) if (g[k] === tail.n) g[k] = end;
    if (g.mm) g.mm = Object.fromEntries(Object.entries(g.mm).map(([k, v]) => [k, v === tail.n ? end : v]));
  }
  if (tail.o) (delete tail.o, (made.get(tail.n).o = true));
  row.push(...made.values());
  return [...made.values()];
}
/** Quem recebe de f, direto ou por outro. */
export const downstream = (row, f) => row.filter((g) => g !== f && uses(row, g, f.n));
export function linked(row, f) {
  const got = new Set([f]);
  for (let n = -1; n !== got.size; ) {
    n = got.size;
    for (const a of row) for (const b of row) if (sources(b).includes(a.n) && (got.has(a) || got.has(b))) (got.add(a), got.add(b));
  }
  return row.filter((x) => got.has(x));
}
/** Solta f do caminho: quem vinha antes emenda em quem vinha depois. */
export function free(row, f) {
  for (const g of row) if (g !== f && g.i === f.n) g.i = f.i;
  if (f.o) {
    const back = row.find((g) => g.n === f.i);
    if (back) (delete f.o, (back.o = true));
  }
  f.i = IN;
}
/** A primeira entrada livre de to: imagem, segunda imagem, ou o mapa de sempre. */
export const openPort = (to) => (!isBorn(to) && to.i === IN ? 'i' : isSecond(to) && (!to.j || to.j === IN) ? 'j' : 'm:' + startOf(to));
/** Quem só faz sentido como mapa: não mexe na imagem que entra. */
export const isMap = (f) => isBorn(f) || ['mask', 'value', 'coords', 'dist'].includes(f.id);
/** Onde um fio de a cai em b, quando a pessoa só aponta as duas caixas. */
export function bestPort(a, b) {
  const free = openPort(b);
  // ruído puxado até uma distorção quer mandar na força, não virar a imagem dela
  if (a !== IN && isMap(a) && !isSecond(b) && startOf(b) !== MASK) return 'm:' + startOf(b);
  return free[0] !== 'm' || a === IN || isMap(a) || isBorn(b) ? free : 'i';
}
/** Quem não chega na saída. */
export function unused(row) {
  const got = new Set();
  const visit = (f) => {
    if (!f || got.has(f)) return;
    got.add(f);
    sources(f).forEach((id) => visit(row.find((g) => g.n === id)));
  };
  visit(row[outOf(row)]);
  return row.filter((f) => !got.has(f));
}
/** Corta todos os fios que saem de f. */
export function detach(row, f) {
  for (const g of row) {
    if (g.i === f.n) g.i = IN;
    if (g.j === f.n) delete g.j;
    for (const k of Object.keys(g.mm || {})) if (g.mm[k] === f.n) unlink(g, 'm:' + k);
  }
}
/** Quem vem logo antes (d = -1) ou logo depois (d = 1) dos escolhidos. */
export const beside = (row, all, d) => row.filter((f) => all.some((g) => sources(d < 0 ? g : f).includes((d < 0 ? f : g).n)));
/** Põe p logo depois de f: tudo que saía de f passa a sair de p. */
export function after(row, f, p) {
  for (const g of row) {
    if (g.i === f.n) g.i = p.n;
    if (g.j === f.n) g.j = p.n;
    for (const k of Object.keys(g.mm || {})) if (g.mm[k] === f.n) g.mm[k] = p.n;
  }
  p.i = f.n;
  if (f.o) (delete f.o, (p.o = true));
}
/** Troca o efeito de uma caixa e fica com o lugar, os fios e o que combinar. */
export function become(f, id) {
  const g = makeFx(id);
  const P = FX[id].p;
  FX[f.id].p.forEach((p, i) => {
    const k = P.findIndex((q) => q.k === p.k && q.t === p.t);
    if (k >= 0 && p.t !== 's') g.v[k] = Math.min(P[k].max, Math.max(P[k].min, f.v[i]));
  });
  for (const k of ['on', 'w', 'm', 'b', 'lock', 'l', 'n', 'i', 'o', 'xy', 'cl', 'fr']) if (f[k] !== undefined) g[k] = f[k];
  if (FX[id].second && f.j) g.j = f.j;
  if (f.mm) {
    const mm = Object.fromEntries(Object.entries(f.mm).filter(([k]) => k === MASK || P.some((p) => p.k === k && canLink(g, p))));
    if (Object.keys(mm).length) g.mm = mm;
  }
  return g;
}
/** Passa os ajustes de a pra b. Efeito diferente recebe só o que tem igual. */
export function dress(a, b) {
  if (a.id === b.id) {
    const own = Object.fromEntries(['n', 'i', 'j', 'mm', 'o', 'xy', 'fr', 'nk', 'l', 'cl'].filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
    for (const k of Object.keys(b)) delete b[k];
    const { n, i, j, mm, o, xy, fr, nk, l, cl, ...rest } = structuredClone(a);
    return Object.assign(b, rest, own);
  }
  const P = FX[b.id].p;
  FX[a.id].p.forEach((p, i) => {
    const k = P.findIndex((q) => q.k === p.k && q.t === p.t);
    if (k >= 0 && p.t !== 's') b.v[k] = Math.min(P[k].max, Math.max(P[k].min, a.v[i]));
  });
  b.m = a.m;
  return b;
}
/** Cópia solta das caixas: os fios entre elas ficam, os de fora saem. */
export function take(row, all) {
  const own = freeze(structuredClone(row)).filter((_, k) => all.includes(row[k]));
  const has = (id) => own.some((f) => f.n === id);
  const end = own.findLast((f) => !own.some((g) => sources(g).includes(f.n))) || own.at(-1);
  for (const f of own) {
    if (!has(f.i)) f.i = IN;
    if (f.j && !has(f.j)) delete f.j;
    for (const k of Object.keys(f.mm || {})) if (!has(f.mm[k])) unlink(f, 'm:' + k);
    delete f.o;
    delete f.l;
  }
  if (end) end.o = true;
  return own;
}
/** Põe na lista caixas vindas de take, com nomes novos. from alimenta as pontas. */
export function put(row, own, from = IN) {
  const names = new Map();
  own.forEach((f) => {
    const n = newId([...row, ...own]);
    names.set(f.n, n);
    f.n = n;
  });
  const name = (id) => (id === IN ? (from === IN ? IN : from.n) : names.get(id));
  const frames = new Map();
  for (const f of own) {
    f.i = name(f.i) ?? IN;
    if (f.j) f.j = name(f.j);
    if (!f.j) delete f.j;
    if (f.mm) f.mm = Object.fromEntries(Object.entries(f.mm).map(([k, v]) => [k, name(v)]).filter(([, v]) => v));
    if (f.fr) (frames.has(f.fr[0]) || frames.set(f.fr[0], newId(row)), (f.fr = [frames.get(f.fr[0]), ...f.fr.slice(1)]));
    delete f.o;
  }
  row.push(...own);
  return own;
}
export const dupe = (f) => {
  const c = structuredClone(f);
  delete c.o;
  delete c.n;
  delete c.xy;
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
    const all = [a, secondOf(row, i) ?? -1, ...Object.values(mapsOf(row, i))];
    col[i] = Math.max(...all.map((k) => (k < 0 ? 0 : col[k]))) + 1;
    let y = main.has(i) ? 0 : Math.max(1, a < 0 ? 1 : line[a]);
    while (used.has(`${col[i]}:${y}`)) y++;
    used.add(`${col[i]}:${y}`);
    line[i] = y;
  });
  return row.map((_, i) => [col[i], line[i]]);
}

/** Pontos de partida: cada um mostra uma coisa que a lista não faz. */
const g = (id, over, wires = {}) => ({ ...makeFx(id, over), ...wires });
export const IDEAS = [
  [['Nuvem multiplicada na foto', 'Cloud multiplied into the photo'], () => [g('map', { kind: 0, size: 420, con: 240 }, { n: 'm', i: IN }), g('ramp', { n: 4 }, { n: 'r', i: 'm' }), g('blend', { how: 2, mix: 100 }, { n: 'b', i: IN, j: 'r', o: true })]],
  [['Máscara: dither só no claro', 'Mask: dither only the lights'], () => [g('mask', { kind: 0, from: 45, soft: 6 }, { n: 'm', i: IN }), g('dither', { dot: 4 }, { n: 'a', i: IN, mm: { [MASK]: 'm' }, o: true })]],
  [['Dois mapas na mesma onda', 'Two maps in one wave'], () => [g('map', { kind: 3, size: 420 }, { n: 'a', i: IN }), g('map', { kind: 5, size: 300 }, { n: 'b', i: IN }), g('wave', { amt: 320, len: 60 }, { n: 'w', i: IN, mm: { amt: 'a', len: 'b' }, o: true })]],
  [['Formas que torcem a foto', 'Shapes that twist the photo'], () => [g('map', { kind: 1, size: 260 }, { n: 'm', i: IN }), g('wave', { amt: 260 }, { n: 'a', i: IN, mm: { amt: 'm' }, o: true })]],
  [['Conta com dois desenhos', 'Math with two drawings'], () => [g('map', { kind: 4, size: 300 }, { n: 'a', i: IN }), g('map', { kind: 5, size: 90, angle: 30 }, { n: 'b', i: IN }), g('math', { how: 7 }, { n: 'c', i: 'a', j: 'b' }), g('ramp', { n: 4, how: 2 }, { n: 'r', i: 'c' }), g('blend', { how: 9, mix: 100 }, { n: 'd', i: IN, j: 'r', o: true })]],
  [['Dois dithers na mesma foto', 'Two dithers in one photo'], () => [g('dither', { pat: 7, dot: 2 }, { n: 'a', i: IN }), g('dither', { pat: 4, dot: 4 }, { n: 'b', i: IN }), g('join', { how: 1, size: 220, mix: 60 }, { n: 'c', i: 'a', j: 'b', o: true })]],
  [['Derrete só na nuvem', 'Melts only in the cloud'], () => [g('map', { kind: 0, size: 420, con: 260 }, { n: 'm', i: IN }), g('melt', { amt: 260 }, { n: 'a', i: IN, mm: { amt: 'm' } }), g('dither', { dot: 3 }, { n: 'b', i: 'a', o: true })]],
  [['Mármore empurra a foto', 'Marble pushes the photo'], () => [g('marble', {}, { n: 'm', i: IN }), g('displace', { amt: 160, size: 12 }, { n: 'a', i: IN, j: 'm', o: true })]],
  [['Blocos sorteados giram a foto', 'Random blocks turn the photo'], () => [g('rand', { size: 190, slip: 50 }, { n: 'c', i: IN }), g('lookup', { how: 2, amt: 30 }, { n: 'a', i: IN, j: 'c', o: true })]],
  [['Vidro de ruído com cores soltas', 'Noise glass with loose colors'], () => [g('noise', { kind: 3, size: 420, rgb: 1 }, { n: 'n', i: IN }), g('lookup', { how: 0, amt: 70, split: 60 }, { n: 'a', i: IN, j: 'n', o: true })]],
  [['Foto gravada em relevo', 'Photo carved in relief'], () => [g('noise', { kind: 5, size: 200, con: 160 }, { n: 'n', i: IN }), g('shade', { amt: 420, spec: 90, dark: 40 }, { n: 'a', i: IN, j: 'n', o: true })]],
  [['Ondas saindo da forma', 'Waves leaving the shape'], () => [g('dist', { rep: 9, reach: 40, side: 2, run: 1 }, { n: 'd', i: IN }), g('blend', { how: 16, mix: 100 }, { n: 'a', i: IN, j: 'd', o: true })]],
  [['Azulejo só nos anéis', 'Tiles only in the rings'], () => [g('map', { kind: 4, size: 260, con: 400 }, { n: 'm', i: IN }), g('tiles', {}, { n: 'a', i: IN, mm: { [MASK]: 'm' }, o: true })]],
];
