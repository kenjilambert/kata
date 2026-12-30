// O que abre o Studio: uma capa por vez, cada uma com a sua paleta. Tudo em camadas
// soltas com o efeito Feltro por cima, pra mexer, trocar ou apagar.
import { makeFx, valuesOf, P } from './effects.js';
import { COVERS, COVER_KEYS } from './covers.js';
import { fillBox } from './layouts.js';
import { newForm, newText, unitOf } from './pieces.js';

export { COVER_KEYS };
export const OPEN_PHOTO = 'lens';
const FOCUS = [0.47, 0.51];
export const openingStack = (key = 'kata', r = 0.8) => {
  const f = COVERS[key].felt;
  // na folha deitada o lado maior cresce: a peça de lã fica do mesmo tamanho
  return [makeFx('felt', { rough: 125, ...f, count: Math.round(f.count * Math.max(1, r)) })];
};
const same = (stack, list) => JSON.stringify(stack.map((f) => [f.id, valuesOf(f)])) === JSON.stringify(list.map((f) => [f.id, valuesOf(f)]));
/** Aberturas de antes, guardadas no navegador de quem já usou: trocam pela nova. */
export const oldOpening = (stack) => (stack.length === 2 && stack[0].id === 'tune' && stack[1].id === 'dither' && valuesOf(stack[1]).size === 14 && valuesOf(stack[1]).pat === P.icons) || (stack.length === 1 && stack[0].id === 'gouge' && valuesOf(stack[0]).gap === 16 && valuesOf(stack[0]).con === 150) || same(stack, [makeFx('gouge', { gap: 13, kind: 3, col: 2, con: 100, edge: 60 })]);
/** O efeito ainda é o do exemplo, sem ninguém ter mexido. */
export const isOpeningStack = (stack, key = 'kata') => {
  if (stack.length !== 1 || stack[0].id !== 'felt') return false;
  const count = valuesOf(stack[0]).count;
  return same(stack, [makeFx('felt', { rough: 125, ...COVERS[key].felt, count })]);
};
/** Qual capa está na folha, pelo nome das camadas. */
export const coverOf = (layers) => layers.map((l) => /^(?:form|text):open-([a-z]+)-/.exec(l.src)?.[1]).find((k) => k && Object.hasOwn(COVERS, k)) || '';
/** A próxima capa: sorteada, sem repetir até todas aparecerem. seen: as que já saíram. */
export function nextCover(seen = [], rnd = Math.random) {
  const was = seen.filter((k) => COVER_KEYS.includes(k));
  let left = COVER_KEYS.filter((k) => !was.includes(k));
  if (!left.length) left = COVER_KEYS.filter((k) => k !== was.at(-1));
  const key = left[Math.floor(rnd() * left.length)];
  return [key, left.length === 1 || was.length >= COVER_KEYS.length ? [key] : [...was, key]];
}

const lumOf = (hex) => [0.299, 0.587, 0.114].reduce((a, k, i) => a + k * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);
/** A cor das letras da capa, tirada da paleta. */
export const inkFor = (pal) => {
  const bg = lumOf(pal?.background || '#0a0a0a');
  const best = (pal?.colors || []).map((c) => c.color).sort((a, b) => Math.abs(lumOf(b) - bg) - Math.abs(lumOf(a) - bg))[0] || '#f1eec0';
  // paleta toda clara: a mesma cor, mais funda, senão ninguém lê
  const k = Math.abs(lumOf(best) - bg) < 90 && bg > 128 ? 0.45 : 1;
  return '#' + [1, 3, 5].map((i) => Math.round(parseInt(best.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
};

/**
 * As camadas de uma capa, na folha inteira. make: newLayer do Studio; measure: a
 * proporção do texto desenhado; pal: { background, colors } da paleta dela.
 */
export function openingLayers(make, r, measure = null, key = 'kata', pal = null) {
  const C = COVERS[key];
  const one = unitOf(r, 1);
  let n = 0;
  const id = (kind) => `${kind}:open-${key}-${n++}`;
  const put = (src, t, x, y, w, h, over) => make(src, { t, x: (x + w / 2 - 0.5) * 100, y: (y + h / 2 - 0.5) * 100, auto: false, set: true, ...over });
  // a figura guarda a proporção de 4 por 5; o campo em volta dela estica com a folha
  const k = C.figure ? Math.min(1, r / 0.8) : 1;
  const wide = C.figure ? (0.8 * k) / r : 1;
  const inkT = inkFor(pal);
  const form = ([kind, ink, x, y, w, h, rot = 0], i) => {
    const free = kind === 'rect' && (ink === '#262626' || ink === '#000000') && w > 0.85;
    if (C.figure && !free) {
      x = 0.5 + (x - 0.5) * wide;
      w *= wide;
      if (h != null) (y = 0.95 - (0.95 - y) * k), (h *= k);
    }
    if (kind === 'K') {
      const t = newText({ s: 'K', w: 700, ink, lead: -8 });
      const la = measure?.(t) || 0.75;
      const b = h == null ? 1.18 * k : h;
      return put(id('text'), t, 0.5 - (b * la) / r / 2 - 0.02, y, (b * la) / r, b, { zoom: (100 * b) / unitOf(r, la) });
    }
    const [a, b] = rot % 180 ? [h, w * r] : [w * r, h];
    return put(id('form'), newForm({ form: kind, ink }), x, y, w, h, { sx: (100 * a) / one, sy: (100 * b) / one, rot, lock: i < 0 });
  };
  const small = Math.min(1, r / 0.8);
  const words = C.t.map(([s, x, y, h, right]) => {
    const t = newText({ s, w: 500, ink: inkT, lead: -8 });
    const la = measure?.(t) || Math.max(...s.split('\n').map((l) => l.length)) * (0.6 / s.split('\n').length);
    const b = h * small;
    const w = (b * la) / r;
    return put(id('text'), t, right ? x - w : x, y, w, b, { zoom: (100 * b) / unitOf(r, la), top: true });
  });
  return [form(['rect', '#000000', -0.1, -0.1, 1.2, 1.2], -1), ...C.s.map(form), ...words];
}
/** A foto do exemplo: entra quando a pessoa escolhe um preset sem ter posto a dela. */
// sem corte: a folha muda de tamanho depois, e a foto cortada na medida deixava uma faixa vazia
export const examplePhoto = (make, r) => make('sample:' + OPEN_PHOTO, { ...fillBox({ asp: r }, { l: 0, r, t: 0, b: 1 }, 1, FOCUS), cl: 0, cr: 0, ct: 0, cb: 0, auto: false, set: true });

const EXAMPLE = /^(sample:lens|(form|text):open-[a-z0-9-]+)$/;
/** Na folha só tem coisa do exemplo: a foto da pessoa pode tomar o lugar. */
export const isExample = (layers) => layers.length > 0 && layers.every((l) => EXAMPLE.test(l.src));
