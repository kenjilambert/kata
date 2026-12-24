// Kata do dia: a data vira o sorteio, então a peça é a mesma pra todo mundo.
// O dia é o de Londres (UTC), senão cada país veria uma arte diferente.
export const dayOf = (at = Date.now()) => new Date(at).toISOString().slice(0, 10);
/** Sorteio de 0 a 1 que repete sempre igual pra mesma data. */
export function dayRoll(day) {
  let h = 2166136261;
  for (const c of 'kata ' + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let asked = false;
export const askDaily = () => (asked = true);
export const takeDaily = () => asked && !(asked = false);
export const DAILY_HASH = '#studio-dia';
