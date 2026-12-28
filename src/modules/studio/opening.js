// A peça que abre o Studio: tudo o que ele faz, numa composição só. As ondas
// viradas em ícones, um render limpo na janela, módulos do Azulejo e a palavra.
// Tudo anda na mesma grade, e a grade se refaz em qualquer proporção.
import { makeFx, P } from './effects.js';
import { newForm, newText, unitOf } from './pieces.js';
import { fillBox } from './layouts.js';

export const OPEN_PHOTO = 'waves';
const WINDOW = 'blocks';
const WORD = 'KATA';
export const openingStack = () => [makeFx('tune', { con: 15, sat: 20 }), makeFx('dither', { pat: P.icons, dot: 1, size: 14, color: 2, flat: 0, pick: 1, turn: 1 })];

// o fundo do módulo, a forma e o giro. Cores do tema: 0 é o fundo, 1 a 3 as três
// primeiras. Vizinhos nunca repetem a cor do fundo.
const TILES = [
  [2, 'quarterCircle', 0, 0],
  [3, 'disc', 1, 0],
  [0, 'quarterCircle', 3, 180],
  [3, 'triangle', 0, 0],
  [2, 'diamond', 3, 0],
];

/** Onde cada coisa vai. r: largura sobre altura. aspect: a da palavra. */
export function openingPlan(r, aspect) {
  const C = r < 1.15 ? 4 : Math.max(5, Math.round(r * 4));
  const R = r < 1.15 ? Math.max(4, Math.round(4 / r)) : 4;
  const cell = (i, j, w = 1, h = 1) => ({ l: (i * r) / C, r: ((i + w) * r) / C, t: j / R, b: (j + h) / R });
  const wide = C > 4;
  const band = wide ? cell(0, 2, C - 2, 2) : cell(0, R - 2, 4, 2);
  const free = R - 2; // linhas acima da faixa
  const spots = wide
    ? [cell(0, 0), cell(C - 2, 2), cell(C - 1, 2), cell(C - 2, 3), cell(C - 1, 3)]
    : [cell(0, 0), ...(free > 2 ? [cell(3, 2), cell(2, 2)] : [cell(1, 1)]), ...(free > 3 ? [cell(0, free - 1), cell(1, free - 1)] : [])];
  const pad = r / C / 6;
  const [bw, bh] = [band.r - band.l - pad * 2, band.b - band.t - pad * 2];
  const h = Math.min(bh, bw / aspect);
  const word = { l: band.l + pad, r: band.l + pad + h * aspect, t: band.b - pad - h, b: band.b - pad };
  return { window: wide ? cell(C - 2, 0, 2, 2) : cell(2, 0, 2, 2), band, word, spots };
}

const put = (box, r, aspect = 1) => {
  const [w, h] = [box.r - box.l, box.b - box.t];
  const u = unitOf(r, aspect);
  return { x: ((box.l + box.r) / 2 / r - 0.5) * 100, y: ((box.t + box.b) / 2 - 0.5) * 100, zoom: 100, sx: (100 * w) / (u * aspect), sy: (100 * h) / u };
};

/** As camadas, de baixo pra cima. make: newLayer do Studio. */
export function openingLayers(make, r, aspect) {
  const p = openingPlan(r, aspect);
  const over = { top: true, auto: false, set: true };
  let n = 0;
  const form = (box, t, more) => make(`form:open-${n++}`, { ...over, t: newForm(t), ...put(box, r), ...more });
  return [
    make('sample:' + OPEN_PHOTO),
    make('sample:' + WINDOW, { ...over, ...fillBox({ asp: r }, p.window, 1, [0.5, 0.52]) }),
    ...p.spots.flatMap((box, i) => {
      const [bg, shape, ink, rot] = TILES[i];
      return [form(box, { form: 'rect', ink: bg }), form(box, { form: shape, ink }, { rot })];
    }),
    form(p.band, { form: 'rect', ink: 1 }),
    make('text:open-word', { ...over, t: newText({ s: WORD, ink: 0 }), ...put(p.word, r, aspect) }),
  ];
}
