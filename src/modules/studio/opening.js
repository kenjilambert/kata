// A peça que abre o Studio explica o que ele faz numa olhada: a mesma foto,
// metade como veio e metade com efeito, e a palavra. Um assunto só, um efeito só.
// A folha se refaz em qualquer proporção.
import { makeFx, valuesOf, P } from './effects.js';
import { newForm, newText, unitOf } from './pieces.js';
import { fillBox } from './layouts.js';

const WORD = 'KATA';
export const OPEN_PHOTO = 'lens';
const FOCUS = [0.47, 0.51];
export const openingStack = () => [makeFx('gouge', { gap: 16, kind: 3, col: 2 })];
/** A abertura de antes, guardada no navegador de quem já usou: troca pela nova. */
export const oldOpening = (stack) => stack.length === 2 && stack[0].id === 'tune' && stack[1].id === 'dither' && valuesOf(stack[1]).size === 14 && valuesOf(stack[1]).pat === P.icons;

/** Onde cada coisa vai. r: largura sobre altura. aspect: a da palavra. */
export function openingPlan(r, aspect) {
  const wide = r >= 1.15;
  // em pé, a palavra mora embaixo; deitada, ao lado
  const side = wide ? Math.max(r - 1.12, r * 0.4) : 0;
  const gap = (wide ? Math.min(side, 1) : r) * 0.055;
  // a palavra ocupa a faixa de ponta a ponta
  const low = wide ? 0 : Math.min(0.5, (r - gap * 2) / aspect + gap * 2);
  const art = { l: side, r, t: 0, b: 1 - low };
  const band = wide ? { l: 0, r: side, t: 0, b: 1 } : { l: 0, r, t: 1 - low, b: 1 };
  const pad = gap;
  const h = Math.min(band.b - band.t - pad * 2, (band.r - band.l - pad * 2) / aspect);
  const word = { l: band.l + pad, r: band.l + pad + h * aspect, t: band.b - pad - h, b: band.b - pad };
  return { art, band, word };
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
  const photo = fillBox({ asp: r }, p.art, 1, FOCUS);
  return [
    make('sample:' + OPEN_PHOTO, { ...photo, auto: false, set: true }),
    // a mesma foto no mesmo lugar, sem efeito, só até o meio
    make('sample:' + OPEN_PHOTO, { ...over, ...photo, cr: 100 - (photo.cl + (100 - photo.cl - photo.cr) / 2) }),
    make('form:open-band', { ...over, t: newForm({ form: 'rect', ink: 1 }), ...put(p.band, r) }),
    make('text:open-word', { ...over, t: newText({ s: WORD, ink: 0 }), ...put(p.word, r, aspect) }),
  ];
}
