// Cartazes prontos. Vieram dos pôsteres da Suki que o dono do Kata aprovou: a
// paleta, o ponto e a composição são os que funcionaram lá. `w` é o peso na
// Sorte: 3 = elogiou a peça, 2 = elogiou a rodada.
import { makeFx, P } from './effects.js';
import { LAYOUT } from './poster.js';

export const LIME = '#e6ff2e';
const KATA = ['#0a0a0a', '#ea4530', '#3aa1d8', '#f1eec0'];
const dither = (o) => makeFx('dither', { flat: 0, color: 0, ...o });
// a forma do Azulejo como limiar, em pontos miúdos
const shapes = (size, dot) => dither({ pat: P.icons, size, dot, turn: 1 });
const cut = (o) => makeFx('slices', { zoom: 0, even: 1, ...o });
const boost = (con, sat) => makeFx('tune', { con, sat });

// zoom: 100 = a foto cobre o quadro. at: onde o assunto cai (0 a 1)
export const POSTERS = [
  { id: 'onebit', n: ['Um bit', 'One bit'], w: 3, pal: ['#0a0a0a', '#f1eec0'], zoom: [100, 130], at: [0.5, 0.4], turn: [0, 0], layout: LAYOUT.frame, bars: ['#0a0a0a'], stack: () => [dither({ pat: P.atkinson, dot: 1 })] },
  { id: 'hard', n: ['Gradiente forte', 'Hard gradient'], w: 3, pal: KATA, zoom: [150, 210], at: [0.32, 0.56], turn: [-15, 15], layout: LAYOUT.number, bars: ['#0a0a0a'], stack: () => [boost(30, 0), shapes(5, 1)] },
  { id: 'bars', n: ['Barras', 'Bars'], w: 3, pal: ['#141416', '#ea4530', '#3aa1d8', '#f4f2ec'], zoom: [170, 240], at: [0.4, 0.52], turn: [-8, 8], layout: LAYOUT.bars, bars: ['#0a0a0a', '#ea4530', '#0a0a0a', LIME, '#f1eec0', LIME], stack: () => [boost(20, 0), dither({ pat: P.grid4, dot: 1 })] },
  { id: 'lava', n: ['Lava', 'Lava'], w: 3, pal: ['#170606', '#c1272d', '#ff6a00', '#f1eec0'], zoom: [120, 180], at: [0.5, 0.52], turn: [-28, -20], layout: LAYOUT.bars, bars: [LIME, '#3aa1d8', '#0a0a0a', '#ea4530', '#ea4530', '#0a0a0a'], stack: () => [boost(30, 0), shapes(10, 1)] },
  { id: 'side', n: ['Corte horizontal', 'Horizontal cuts'], w: 2, pal: KATA, zoom: [140, 200], at: [0.5, 0.45], turn: [-20, 20], layout: LAYOUT.band, bars: ['#0a0a0a'], cut: [10, 14, 20], stack: () => [boost(30, 60), cut({ n: 14, amt: 55, dir: 0, chance: 50 }), dither({ pat: P.atkinson, dot: 1, color: 2 })] },
  { id: 'tall', n: ['Corte vertical', 'Vertical cuts'], w: 2, pal: KATA, zoom: [140, 200], at: [0.45, 0.5], turn: [-15, 15], layout: LAYOUT.tall, bars: ['#f1eec0', LIME], cut: [8, 12, 18, 26], stack: () => [boost(35, 60), cut({ n: 12, amt: 55, dir: 1, chance: 60 }), dither({ pat: P.floyd, dot: 1, color: 2 })] },
  { id: 'xerox', n: ['Xerox lima', 'Lime xerox'], w: 2, pal: ['#0a0a0a', '#ea4530', '#3aa1d8', LIME, '#f1eec0'], zoom: [130, 200], at: [0.45, 0.5], turn: [-15, 15], layout: LAYOUT.foot, bars: [LIME, '#ea4530', '#f1eec0', LIME], over: { blend: 11, zoom: 190, rot: 90 }, stack: () => [boost(30, 40), shapes(8, 1)] },
  { id: 'paper', n: ['Folha xerocada', 'Photocopy'], w: 2, pal: KATA, zoom: [110, 160], at: [0.5, 0.46], turn: [-8, 8], layout: LAYOUT.stamp, bars: [LIME], over: { blend: 13, zoom: 170, rot: -4 }, stack: () => [boost(30, 60), dither({ pat: P.atkinson, dot: 1, color: 2 })] },
];

/** A paleta do cartaz no formato do tema aberto. */
export const posterPattern = (p) => ({ background: p.pal[0], colors: p.pal.slice(1).map((color) => ({ color, weight: 1 })) });

const between = ([a, b], rnd) => a + (b - a) * rnd();
/** O enquadramento: fixo no botão, sorteado na Sorte. */
export function posterFrame(p, rnd = null) {
  if (!rnd) return { zoom: Math.round((p.zoom[0] + p.zoom[1]) / 2), rot: p.turn[0] === p.turn[1] ? p.turn[0] : p.id === 'lava' ? -28 : Math.round(p.turn[1] / 4), at: p.at };
  const side = rnd() < 0.5 ? 1 : -1;
  return {
    zoom: Math.round(between(p.zoom, rnd)),
    rot: Math.round(between(p.turn, rnd)) * (p.id === 'lava' ? side : 1),
    at: p.id === 'onebit' ? p.at : [0.3 + rnd() * 0.4, 0.42 + rnd() * 0.2],
  };
}
export function shufflePoster(p, rnd = Math.random) {
  const stack = p.stack().map((f) => {
    if (f.id !== 'slices') return f;
    const v = [...f.v];
    v[0] = p.cut[Math.floor(rnd() * p.cut.length)];
    v[5] = 1 + Math.floor(rnd() * 98);
    return { ...f, v };
  });
  const bars = [...p.bars];
  for (let i = bars.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [bars[i], bars[j]] = [bars[j], bars[i]];
  }
  return { stack, bars };
}
/** Sorteia um cartaz pelo peso, sem repetir o último. */
export function pickPoster(last, rnd = Math.random) {
  const list = POSTERS.filter((p) => p.id !== last);
  let x = rnd() * list.reduce((s, p) => s + p.w, 0);
  return list.find((p) => (x -= p.w) < 0) || list[0];
}
