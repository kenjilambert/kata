// Peças soltas: cada peça do Azulejo e do Mosaico pode crescer, girar, sair do
// lugar ou faltar. É um transform no próprio SVG, então o vetor sai igual.
import { chance } from './tileMotion.js';

// [chave, pt, en, padrão, mín, máx, unidade, faixa da Sorte]
export const LOOSE = [
  ['size', 'Tamanho das peças', 'Piece size', 100, 10, 400, '%', [60, 150]],
  ['vary', 'Tamanhos misturados', 'Mixed sizes', 0, 0, 200, '%', [40, 130]],
  ['turn', 'Gira cada peça', 'Turns each piece', 0, -180, 180, '°', [-45, 45]],
  ['tilt', 'Giros misturados', 'Mixed turns', 0, 0, 180, '°', [8, 60]],
  ['slip', 'Fora do lugar', 'Out of place', 0, 0, 400, '%', [15, 70]],
  ['flat', 'Achata ou estica', 'Flattens or stretches', 0, -95, 95, '%', [-50, 50]],
  ['grow', 'Cresce no meio ou na beira', 'Grows in the middle or edge', 0, -100, 100, '%', [-90, 90]],
  ['wave', 'Onda de tamanho', 'Size wave', 0, 0, 100, '%', [40, 90]],
  ['waves', 'Quantas ondas', 'How many waves', 2, 1, 16, '', [1, 4]],
  ['aim', 'Direção da onda', 'Wave direction', 45, 0, 360, '°', [0, 360]],
  ['curl', 'Giro em onda', 'Turning wave', 0, 0, 720, '°', [40, 180]],
  ['hole', 'Peças faltando', 'Missing pieces', 0, 0, 95, '%', [10, 40]],
];
const DEF = Object.fromEntries(LOOSE.map(([k, , , d]) => [k, d]));
export const LOOSE_MOVES = ['size', 'vary', 'turn', 'tilt', 'slip', 'flat', 'grow', 'wave', 'curl', 'hole'];
export const looseValue = (o, k) => o?.[k] ?? DEF[k];
export const looseOn = (o) => !!o && LOOSE_MOVES.some((k) => looseValue(o, k) !== DEF[k]);

// de link, preset ou histórico: só número, dentro da faixa, e só o que mudou
export function cleanLoose(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, , , d, min, max] of LOOSE) {
    const v = raw[k];
    if (typeof v === 'number' && Number.isFinite(v)) {
      const n = Math.round(Math.min(max, Math.max(min, v)));
      if (n !== d) out[k] = n;
    }
  }
  if (Number.isInteger(raw.mix) && raw.mix > 0) out.mix = Math.min(9999, raw.mix);
  return out;
}

// a Sorte solta uma ou duas coisas de vez em quando
export function rollLoose(chanceOn = 0.25, rnd = Math.random) {
  if (rnd() > chanceOn) return {};
  const out = { mix: 1 + Math.floor(rnd() * 999) };
  const pool = [...LOOSE_MOVES];
  for (let n = rnd() < 0.4 ? 2 : 1; n > 0; n--) {
    const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    for (const key of k === 'wave' || k === 'curl' ? [k, 'waves', 'aim'] : [k]) {
      const [lo, hi] = LOOSE.find((l) => l[0] === key)[7];
      out[key] = Math.round(lo + rnd() * (hi - lo));
    }
  }
  return cleanLoose(out);
}

// quanto uma peça pode passar da casa dela, em casas
export function looseReach(o) {
  const v = (k) => looseValue(o, k);
  const big = (v('size') / 100) * 2 ** ((v('vary') / 100) * 1.4) * (v('grow') ? 1.4 : 1);
  return Math.max(0, 0.71 * big + v('slip') / 200 - 0.5);
}

/**
 * O transform de uma peça de lado `s`. x e y (0..1) dizem onde ela está no
 * desenho inteiro; id, qual sorteio é o dela. null = a peça falta.
 * wrap: ondas inteiras de ponta a ponta, pro padrão sem emenda.
 */
export function looseTransform(o, { x, y, id, s, wrap = false }) {
  const v = (k) => looseValue(o, k);
  const r = (n) => chance(id, n + (o.mix || 0) * 16);
  if (r(1) * 100 < v('hole')) return null;
  const a = (v('aim') * Math.PI) / 180;
  let nx = Math.cos(a) * v('waves');
  let ny = Math.sin(a) * v('waves');
  if (wrap) {
    [nx, ny] = [Math.round(nx), Math.round(ny)];
    if (!nx && !ny) nx = 1;
  }
  const w = Math.sin((nx * x + ny * y) * Math.PI * 2);
  const far = Math.min(1, Math.hypot(x - 0.5, y - 0.5) / 0.6);
  const grow = v('grow') / 100;
  let k = v('size') / 100;
  k *= 2 ** ((r(2) * 2 - 1) * (v('vary') / 100) * 1.4);
  k *= 1 - (v('wave') / 100) * (0.5 - 0.5 * w);
  k *= grow > 0 ? 1 - grow * far + grow * (1 - far) * 0.4 : 1 + grow * (1 - far) - grow * far * 0.4;
  if (k < 0.02) return null;
  const f = v('flat') / 100;
  const sx = k * (f < 0 ? 1 + f : 1);
  const sy = k * (f > 0 ? 1 - f : 1);
  const turn = v('turn') + (r(3) * 2 - 1) * v('tilt') + w * v('curl');
  const way = r(4) * Math.PI * 2;
  const d = (v('slip') / 100) * s * (0.35 + 0.65 * r(5)) * 0.5;
  const n = (q) => +q.toFixed(3);
  const c = s / 2;
  return `translate(${n(c + Math.cos(way) * d)} ${n(c + Math.sin(way) * d)}) rotate(${n(turn)}) scale(${n(sx)} ${n(sy)}) translate(${n(-c)} ${n(-c)})`;
}
