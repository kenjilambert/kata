// Linha do tempo: um controle com pontos-chave. Guardado em fx.a ou camada.a
// = { [controle]: [[tempo 0 a 1000, valor, jeito], ...] }, em ordem de tempo.
export const EASES = [['Macio', 'Smooth'], ['Reto', 'Straight'], ['Pula', 'Jumps']];
export const MAX_KEYS = 24;
// o que uma camada anima: chave, limites, passo e unidade
export const LAYER_MOVES = {
  x: [-200, 200, 0.1, '%'], y: [-200, 200, 0.1, '%'], zoom: [0.5, 4000, 0.1, '%'], rot: [-180, 180, 0.1, '°'], op: [0, 100, 1, '%'], sx: [0.2, 4000, 0.1, '%'], sy: [0.2, 4000, 0.1, '%'],
  bd: [-100, 100, 1, '%'], br: [-100, 100, 1, ''], hue: [-100, 100, 1, ''], blu: [0, 100, 1, ''],
};
/** O valor em pos (0 a 1). loop: depois do último, volta pro primeiro. */
export function valueAt(keys, pos, loop = true) {
  if (!keys?.length) return null;
  if (keys.length === 1) return keys[0][1];
  const p = pos * 1000;
  let i = keys.findLastIndex((k) => k[0] <= p);
  let a;
  let b;
  let span;
  let at;
  if (i < 0 || i === keys.length - 1) {
    if (!loop) return i < 0 ? keys[0][1] : keys.at(-1)[1];
    a = keys.at(-1);
    b = keys[0];
    span = 1000 - a[0] + b[0];
    at = i < 0 ? p + 1000 - a[0] : p - a[0];
  } else {
    a = keys[i];
    b = keys[i + 1];
    span = b[0] - a[0];
    at = p - a[0];
  }
  if (a[2] === 2 || span <= 0) return a[1];
  const t = Math.min(1, at / span);
  return a[1] + (b[1] - a[1]) * (a[2] === 1 ? t : t * t * (3 - 2 * t));
}
export const roundTo = (v, step) => Math.round(Math.round(v / step) * step * 1000) / 1000;
/** Põe ou troca o ponto que cai em pos (0 a 1000). Devolve a lista nova. */
export function putKey(keys, pos, value, ease) {
  const p = Math.round(Math.min(1000, Math.max(0, pos)));
  const near = keys.find((k) => Math.abs(k[0] - p) <= 6);
  const rest = keys.filter((k) => k !== near);
  if (!near && keys.length >= MAX_KEYS) return keys;
  return [...rest, [near ? near[0] : p, value, ease ?? near?.[2] ?? 0]].sort((a, b) => a[0] - b[0]);
}
export function cleanTrack(list, min, max, step) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .filter((k) => Array.isArray(k) && Number.isFinite(k[0]) && Number.isFinite(k[1]))
    .map((k) => [Math.round(Math.min(1000, Math.max(0, k[0]))), roundTo(Math.min(max, Math.max(min, k[1])), step), [0, 1, 2].includes(k[2]) ? k[2] : 0])
    .filter((k) => !seen.has(k[0]) && seen.add(k[0]))
    .sort((a, b) => a[0] - b[0])
    .slice(0, MAX_KEYS);
}
/** params: [{ k, min, max, step }]. Só sobra controle que existe. */
export function cleanTracks(a, params) {
  const out = {};
  for (const p of params) {
    const list = a && typeof a === 'object' && Object.hasOwn(a, p.k) ? cleanTrack(a[p.k], p.min, p.max, p.step) : [];
    if (list.length) out[p.k] = list;
  }
  return out;
}
export const LAYER_PARAMS = Object.entries(LAYER_MOVES).map(([k, [min, max, step]]) => ({ k, min, max, step }));
/** Tem pelo menos dois pontos num controle? Então se mexe. */
export const animated = (a) => !!a && Object.values(a).some((k) => k.length > 1);
/** A camada como ela está em pos. */
export function layerAt(l, pos, loop) {
  if (!l.a || !Object.keys(l.a).length) return l;
  const out = { ...l };
  for (const [k, keys] of Object.entries(l.a)) out[k] = valueAt(keys, pos, loop) ?? l[k];
  return out;
}
