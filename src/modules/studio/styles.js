// Estilos prontos do Studio e a receita da Sorte. Um estilo é uma pilha de
// efeitos e, quando pede, uma segunda foto por cima. As cores são sempre as do
// tema aberto.
import { makeFx, randomValues, valuesOf, paramIndex, P, FX, MAX_STACK, isSpread } from './effects.js';

const dither = (o) => makeFx('dither', o);
const at = (fx, w) => ({ ...fx, w });

// over: o que muda na foto de cima (a segunda, ou uma cópia da primeira)
const LEAD = ['tiles', 'kata', 'maze', 'window', 'iconglass', 'quads', 'blocks', 'type', 'inks', 'vitral', 'swap'];
const ALL = [
  { id: 'grain', n: ['Grão fino', 'Fine grain'], stack: () => [makeFx('tune', { con: 20, sat: 30 }), dither({ pat: P.sand, dot: 1, color: 2, flat: 0 })] },
  { id: 'kata', n: ['Ícones', 'Icons'], stack: () => [dither({ pat: P.icons, dot: 3, size: 14, color: 1, order: 1, flat: 45 })] },
  { id: 'tiles', n: ['Azulejo', 'Tiles'], stack: () => [makeFx('tiles', { count: 8, depth: 4, detail: 85 })] },
  { id: 'swap', n: ['Peças trocadas', 'Swapped tiles'], over: { blend: 10, zoom: 190, neg: true, tint: 1 }, stack: () => [dither({ pat: P.sand, dot: 2, color: 1, order: 5, flat: 50 })] },
  { id: 'maze', n: ['Labirinto', 'Maze'], stack: () => [makeFx('tunnel', { n: 9, step: 78, turn: 12 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'inks', n: ['Tintas', 'Inks'], stack: () => [makeFx('inks', { size: 11, slip: 45 })] },
  { id: 'grad', n: ['Gradiente', 'Gradient'], stack: () => [makeFx('grad', { kind: 0, mix: 2, amt: 100, angle: 90, order: 2 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'sun', n: ['Raios', 'Rays'], stack: () => [makeFx('grad', { kind: 3, mix: 3, amt: 100, rep: 6, order: 1 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'blobs', n: ['Manchas', 'Blobs'], stack: () => [makeFx('grad', { kind: 2, mix: 1, amt: 100, rep: 2, order: 3 }), dither({ pat: P.icons, dot: 2, size: 14, color: 0, flat: 0 })] },
  { id: 'blocks', n: ['Blocos 3D', '3D blocks'], stack: () => [makeFx('blocks', { count: 40, high: 70, up: 1 })] },
  { id: 'type', n: ['Letras', 'Letters'], stack: () => [dither({ pat: P.letters, dot: 2, size: 44, color: 1, order: 3, flat: 15 })] },
  { id: 'double', n: ['Dupla exposição', 'Double exposure'], over: { blend: 8, zoom: 230, flip: true, tint: 2 }, stack: () => [dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'triple', n: ['Eco de cores', 'Color echo'], stack: () => [makeFx('echo', { count: 5, dist: 22, mix: 1 }), makeFx('split', { amt: 60 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'scan', n: ['Scanner', 'Scanner'], stack: () => [makeFx('scan', { amt: 80, n: 4 }), dither({ pat: P.lines, dot: 1, size: 9, angle: 0, color: 1, order: 3, flat: 20 })] },
  { id: 'topo', n: ['Curvas', 'Contours'], stack: () => [makeFx('contour', { n: 12, soft: 3, line: 2 })] },
  { id: 'glass', n: ['Vidro', 'Glass'], stack: () => [makeFx('glass', { n: 16, amt: 80, shade: 0 }), dither({ pat: P.sand, dot: 2, color: 1, order: 2, flat: 35 })] },
  { id: 'iconglass', n: ['Vidro de ícones', 'Icon glass'], stack: () => [makeFx('relief', { count: 4, amt: 90 }), dither({ pat: P.waves, dot: 2, size: 12, color: 1, order: 4 })] },
  { id: 'flow', n: ['Líquido', 'Liquid'], stack: () => [makeFx('flow', { amt: 55 }), dither({ pat: P.atkinson, dot: 2, color: 0, flat: 20 })] },
  { id: 'slices', n: ['Fatias', 'Slices'], stack: () => [makeFx('slices', { n: 6, amt: 55, zoom: 90 }), dither({ pat: P.rings, dot: 2, size: 10, color: 1, order: 2, flat: 30 })] },
  { id: 'sort', n: ['Escorrido', 'Dripping'], stack: () => [makeFx('sort', { len: 70, gap: 0 }), dither({ pat: P.sand, dot: 2, color: 1, order: 1, flat: 40 })] },
  { id: 'sheet', n: ['Repetição', 'Repeat'], stack: () => [makeFx('grid', { cols: 3, rows: 3, vary: 2, amt: 80 }), dither({ pat: P.dots, dot: 1, size: 9, color: 1, order: 3 })] },
  { id: 'window', n: ['Janelas', 'Windows'], stack: () => [makeFx('window', { count: 2, out: 1 }), at(dither({ pat: P.spiral, dot: 2, size: 11, color: 1, order: 2 }), 0)] },
  { id: 'litglass', n: ['Vidro com luz', 'Lit glass'], stack: () => [makeFx('litglass', { wire: 35 })] },
  { id: 'litdots', n: ['Luz pontilhada', 'Dotted light'], stack: () => [makeFx('litglass', { kind: 4, size: 34, amt: 130, glow: 130, spread: 80, blur: 20, dim: 55, how: 1 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'track', n: ['Blob tracking', 'Blob tracking'], stack: () => [makeFx('track')] },
  { id: 'camo', n: ['Camuflagem', 'Camouflage'], stack: () => [makeFx('camo')] },
  { id: 'quads', n: ['Mosaico que se divide', 'Splitting mosaic'], stack: () => [makeFx('quads')] },
  { id: 'vitral', n: ['Vitral', 'Stained glass'], stack: () => [makeFx('vitral')] },
  { id: 'swell', n: ['Xadrez inchado', 'Swollen checks'], stack: () => [makeFx('swell')] },
  { id: 'chrome', n: ['Metal líquido', 'Liquid metal'], stack: () => [makeFx('chrome')] },
  { id: 'crt', n: ['Tela CRT', 'CRT screen'], stack: () => [makeFx('crt')] },
  { id: 'crtold', n: ['TV velha', 'Old TV'], stack: () => [makeFx('vhs', { osd: 1 }), makeFx('crt', { size: 4, kind: 1, curve: 34, roll: 25, glow: 80, disp: 0, gain: 165, con: 105 })] },
  { id: 'vhs', n: ['Fita VHS', 'VHS tape'], stack: () => [makeFx('vhs')] },
  { id: 'vhsrec', n: ['Filmadora', 'Camcorder'], stack: () => [makeFx('vhs', { osd: 2, wear: 45, track: 15, foot: 60, fade: 15, sharp: 150 })] },
  { id: 'bands', n: ['Forma por tom', 'Shape by tone'], stack: () => [makeFx('bands')] },
  { id: 'gouge', n: ['Xilogravura', 'Woodcut'], stack: () => [makeFx('gouge')] },
  { id: 'papers', n: ['Papel recortado', 'Cut paper'], stack: () => [makeFx('papers')] },
  { id: 'bloom', n: ['Flor pontilhada', 'Dotted flower'], stack: () => [makeFx('petals', { sh: 130 }), dither({ pat: P.grid4, dot: 3, color: 2 })] },
  { id: 'alive', n: ['Letras que piscam', 'Blinking letters'], stack: () => [makeFx('shimmer', { amt: 110 }), dither({ pat: P.letters, dot: 2, size: 30, color: 0, flat: 10 })] },
  { id: 'lamps', n: ['Pontos acesos', 'Glowing dots'], stack: () => [dither({ pat: P.balls, dot: 1, size: 12, angle: 0, color: 0, flat: 10 }), makeFx('glow', { amt: 90 })] },
  { id: 'fall', n: ['Chuva de formas', 'Falling shapes'], stack: () => [makeFx('fall'), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'hole', n: ['Buraco negro', 'Black hole'], stack: () => [makeFx('hole', { size: 40, spin: 120 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'hyper', n: ['Disco infinito', 'Infinite disc'], stack: () => [makeFx('hyper', { sides: 6, meet: 4, alt: 60 })] },
  { id: 'band', n: ['Faixa infinita', 'Infinite band'], stack: () => [makeFx('hyper', { form: 1, sides: 4, meet: 6, line: 0, alt: 70 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'julia', n: ['Fractal', 'Fractal'], stack: () => [makeFx('julia', { photo: 95 })] },
  { id: 'moire', n: ['Vibração', 'Vibration'], stack: () => [makeFx('moire', { n: 52, push: 170 })] },
  { id: 'magic', n: ['Olho mágico', 'Autostereogram'], stack: () => [makeFx('magic')] },
  { id: 'penrose', n: ['Losangos de Penrose', 'Penrose rhombs'], stack: () => [makeFx('penrose', { fill: 2, deep: 6, bump: 90 })] },
  { id: 'pool', n: ['Piscina', 'Pool'], stack: () => [makeFx('pool', { tile: 60, tint: 45 })] },
];
// os do Kata abrem a lista
export const STYLES = [...LEAD.map((id) => ALL.find((x) => x.id === id)), ...ALL.filter((x) => !LEAD.includes(x.id))];

const pickOf = (a, rnd) => a[Math.floor(rnd() * a.length)];
const ENDS = ['dither', 'dither', 'dither', 'dither', 'dither', 'dither', 'inks', 'tiles', 'contour', 'blocks', 'bands', 'gouge', 'papers', 'crt', 'vhs'];
const STARTS = ['tunnel', 'window', 'relief', 'echo', 'grid', 'wave', 'swirl', 'lens', 'glass', 'melt', 'stretch', 'flow', 'slices', 'shuffle', 'sort', 'scan', 'mirror', 'litglass', 'petals', 'fall', 'shimmer', 'grad', 'grad', 'grad', 'grad'];

/** Uma receita sorteada: 0 a 2 distorções e um acabamento nas cores do tema. */
export function recipe(rnd = Math.random) {
  const out = [];
  const many = rnd() < 0.2 ? 0 : rnd() < 0.7 ? 1 : 2;
  for (let i = 0; i < many; i++) {
    const id = pickOf(STARTS.filter((x) => !out.some((f) => f.id === x)), rnd);
    out.push({ ...makeFx(id), v: randomValues(id, rnd), w: rnd() < 0.2 ? pickOf([1, 2, 3, 4], rnd) : 0 });
  }
  const end = pickOf(ENDS, rnd);
  const f = { ...makeFx(end), v: randomValues(end, rnd) };
  if (end === 'dither') {
    // os padrões do Kata saem mais que os clássicos
    const set = (k, v) => (f.v[paramIndex('dither', k)] = v);
    const pat = rnd() < 0.7 ? Math.floor(rnd() * (P.scales + 1)) : f.v[0];
    set('pat', pat);
    if (rnd() < 0.6) set('dot', pickOf([2, 2, 3, 3, 4], rnd));
    if (isSpread(pat)) set('grow', 0);
  }
  out.push(f);
  // azulejo que mostra a foto crua: o pontilhado por cima traz as cores do tema
  if (end === 'tiles' && f.v[paramIndex('tiles', 'fill')] !== 0) out.push(dither({ pat: P.sand, dot: 2, color: 2 }));
  return out;
}

/** Troca as receitas soltas e guarda os efeitos travados, cada um no seu lugar. */
export function mixLocked(old, fresh) {
  const kept = old.filter((f) => f.lock);
  // o resto da pilha é outro: os fios dele não valem mais
  kept.forEach((f) => ['n', 'i', 'j', 'mm', 'o', 'xy'].forEach((k) => delete f[k]));
  if (!kept.length) return fresh;
  const out = fresh.filter((f) => !kept.some((k) => k.id === f.id));
  old.forEach((f, i) => f.lock && out.splice(Math.min(i, out.length), 0, f));
  return out.slice(0, MAX_STACK);
}

/** Uma prima da pilha: os mesmos efeitos, com os valores mexidos. */
export function mutate(stack, rnd = Math.random) {
  return stack.map((f) => {
    if (f.lock) return f;
    const free = randomValues(f.id, rnd);
    return {
      ...f,
      v: FX[f.id].p.map((p, i) => {
        if (p.t === 'd') return free[i];
        if (p.k === 'order') return rnd() < 0.6 ? free[i] : f.v[i];
        if (p.t === 's') return rnd() < 0.3 ? free[i] : f.v[i];
        if (p.t === 't') return rnd() < 0.2 ? 1 - f.v[i] : f.v[i];
        const x = f.v[i] + (rnd() - 0.5) * (p.hi - p.lo) * 0.7;
        return Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step));
      }),
    };
  });
}
export { valuesOf };
