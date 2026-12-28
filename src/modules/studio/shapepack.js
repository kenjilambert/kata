// Pacote de formas: um arquivo com as formas (as da pessoa também), a ordem e o
// tamanho em cada faixa de tom. Vem de fora, então passa pela mesma limpeza do link.
import { sanitizeSnapshot } from '../grid-icons/snapshot.js';
import { cleanStack, valuesOf } from './effects.js';

export function packShapes({ shapesAllowed = [], customShapes = [] }, fx) {
  const used = new Set(shapesAllowed);
  return { kata: 'formas', version: 1, shapes: [...shapesAllowed], own: customShapes.filter((s) => used.has(s.key)), tone: valuesOf(fx) };
}

const same = (a, b) => JSON.stringify({ ...a, key: 0 }) === JSON.stringify({ ...b, key: 0 });

/**
 * Lê o arquivo. now: { customShapes, customShapeCounter } de quem abriu.
 * Devolve { shapesAllowed, customShapes, customShapeCounter, v } ou null.
 * Forma própria com nome repetido ganha outro nome: nunca troca a da pessoa.
 */
export function openShapes(raw, now) {
  if (!raw || raw.kata !== 'formas' || !Array.isArray(raw.shapes)) return null;
  const clean = sanitizeSnapshot({ colors: [{ color: '#000000', weight: 1 }], shapesAllowed: raw.shapes, customShapes: raw.own });
  if (!clean) return null;
  const mine = [...(now.customShapes || [])];
  let next = now.customShapeCounter || 0;
  const names = new Map();
  for (const s of clean.customShapes) {
    const twin = mine.find((m) => same(m, s));
    const key = twin ? twin.key : `custom:${next++}`;
    if (!twin) mine.push({ ...s, key });
    names.set(s.key, key);
  }
  const tone = raw.tone && typeof raw.tone === 'object' ? raw.tone : {};
  const [fx] = cleanStack([{ id: 'bands' }]);
  const v = cleanStack([{ id: 'bands', v: Object.entries(valuesOf(fx)).map(([k, def]) => (Number.isFinite(tone[k]) ? tone[k] : def)) }])[0].v;
  return { shapesAllowed: [...new Set(clean.shapesAllowed.map((k) => names.get(k) || k))], customShapes: mine, customShapeCounter: next, v };
}
