// A peça que abre o Studio explica o que ele faz numa olhada: uma foto, um efeito.
// É uma camada só, pra ninguém ter que adivinhar qual foto o efeito pega.
import { makeFx, valuesOf, P } from './effects.js';
import { fillBox } from './layouts.js';

export const OPEN_PHOTO = 'lens';
const FOCUS = [0.47, 0.51];
export const openingStack = () => [makeFx('gouge', { gap: 13, kind: 3, col: 2, con: 100, edge: 60 })];
/** Aberturas de antes, guardadas no navegador de quem já usou: trocam pela nova. */
export const oldOpening = (stack) => (stack.length === 2 && stack[0].id === 'tune' && stack[1].id === 'dither' && valuesOf(stack[1]).size === 14 && valuesOf(stack[1]).pat === P.icons) || (stack.length === 1 && stack[0].id === 'gouge' && valuesOf(stack[0]).gap === 16 && valuesOf(stack[0]).con === 150);
/** O efeito ainda é o do exemplo, sem ninguém ter mexido. */
export const isOpeningStack = (stack) => JSON.stringify(stack.map((f) => [f.id, valuesOf(f)])) === JSON.stringify(openingStack().map((f) => [f.id, valuesOf(f)]));

/** A camada do exemplo, cobrindo a folha inteira. make: newLayer do Studio. */
export const openingLayers = (make, r) => [make('sample:' + OPEN_PHOTO, { ...fillBox({ asp: r }, { l: 0, r, t: 0, b: 1 }, 1, FOCUS), auto: false, set: true })];

const EXAMPLE = new Set(['sample:' + OPEN_PHOTO, 'form:open-band', 'text:open-word']);
/** Na folha só tem coisa do exemplo: a foto da pessoa pode tomar o lugar. */
export const isExample = (layers) => layers.length > 0 && layers.every((l) => EXAMPLE.has(l.src));
