// Composições do Azulejo: em vez de sortear cada casa, o desenho segue um plano
// (módulo que se repete, blocos de cor, peça de duas cores). As formas são as
// escolhidas na grade, na ordem; as cores são as do tema. O sorteio troca que
// cor vai em cada papel, nunca a estrutura.
import { contrastRatio } from '../../core/color.js';

const T = ['tl', 'tr', 'br', 'bl'];
const mod = (a, n) => ((a % n) + n) % n;
// disco de 2×2 casas: cada quarto aponta pro meio
const ROUND = [[2, 3], [1, 0]];
// losango de 2×2 com quatro triângulos é a mesma conta
const cell = (s, turn, k, on = null) => ({ s, turn: mod(turn, 4), k, on });
const step = (key) => (key === 'cross' ? 9 : key === 'garden' ? 7 : 8);

/**
 * plan(r, c, R, C) → { s: posição da forma, turn: 0 a 3, k: cor, on: cor de trás }
 * cor 0 é o fundo; 1, 2, 3… são as cores do tema, em roda. null = casa vazia.
 */
export const LAYOUTS = {
  // estrela de oito pontas com discos nas quinas do módulo
  star: {
    shapes: ['triangle', 'quarterCircle', 'diamond'],
    plan(r, c) {
      const [y, x] = [mod(r, 4), mod(c, 4)];
      const [v, h] = [y > 1 ? 1 : 0, x > 1 ? 1 : 0];
      const [i, j] = [Math.min(y, 3 - y), Math.min(x, 3 - x)];
      const q = [[0, 1], [3, 2]][v][h]; // canto de fora do módulo
      if (!i && !j) return cell(1, q, 1, 0);
      if (i && j) return cell(1, q + 2, 3, 2);
      return i ? cell(0, [[1, 0], [2, 3]][v][h], 2, 4) : cell(0, [[3, 2], [0, 1]][v][h], 2, 4);
    },
  },
  // flores de quatro pétalas alternando com discos cheios
  petals: {
    shapes: ['lens', 'quarterCircle'],
    plan(r, c) {
      const [y, x] = [r & 1, c & 1];
      const [Y, X] = [r >> 1, c >> 1];
      const n = Y * 2 + X;
      if (mod(Y + X * 2, 5) === 1) return cell(1, ROUND[y][x], n + 1, n + 3);
      return cell(0, y ^ x, n + 2, mod(Y + X, 2) ? n + 4 : 0);
    },
  },
  // cata-ventos de dois tamanhos
  pinwheel: {
    shapes: ['triangle'],
    plan(r, c) {
      const [y, x] = [r & 1, c & 1];
      const [Y, X] = [r >> 1, c >> 1];
      const turn = [[0, 1], [3, 2]][y][x] + 1;
      const k = mod(Y + X, 2) ? [1, 2] : [3, 4];
      if (mod(Y * 3 + X, 4) === 2) return { small: [0, 1, 2, 3].map((i) => cell(0, i + 1, k[0], k[1])) };
      return cell(0, turn, k[0], k[1]);
    },
  },
  // meias-luas em fileiras desencontradas, uma cor por fileira
  seigaiha: {
    shapes: ['quarterCircle'],
    plan(r, c) {
      const left = mod(c + r, 2) === 0;
      return cell(0, left ? 2 : 3, r + 1, r);
    },
  },
  // discos partidos: metade de cada cor, virando pela diagonal
  halves: {
    shapes: ['quarterCircle'],
    plan(r, c) {
      const [y, x] = [r & 1, c & 1];
      const [Y, X] = [r >> 1, c >> 1];
      const d = mod(Y + X, 4);
      const side = d % 2 ? y : x;
      const k = side === (d > 1 ? 1 : 0) ? d + 1 : d + 2;
      return cell(0, ROUND[y][x], k, mod(Y + X, 2) ? d + 4 : 0);
    },
  },
  // alvo: cada volta do quadro numa forma e numa cor
  rings: {
    shapes: ['burst', 'diamond', 'sparkle'],
    plan(r, c, R, C) {
      const d = Math.floor(Math.max(Math.abs(r - (R - 1) / 2), Math.abs(c - (C - 1) / 2)));
      return d % 2 ? cell(1, 0, d + 1, d + 2) : cell(d >> 1 ? 2 : 0, 0, d + 1, 0);
    },
  },
  // faixas na diagonal, uma cor por faixa
  slant: {
    shapes: ['disc'],
    plan: (r, c) => cell(0, 0, Math.floor((r + c) / 2) + 1),
  },
  // girando: a mesma peça vira um quarto a cada casa
  turning: {
    shapes: ['drop'],
    plan(r, c) {
      const n = (r >> 1) + (c >> 1);
      return cell(0, r + c, n + 3, mod(r + c, 2) ? n + 4 : 0);
    },
  },
  // brinquedo de montar: discos grandes e padrões em placas de duas cores
  blocks: {
    shapes: ['quarterCircle', 'arch', 'stripes', 'stairs', 'disc'],
    plan(r, c) {
      const [y, x] = [mod(r, 4), mod(c, 4)];
      const far = (r >> 2) + (c >> 2);
      const P = [
        [[0, 2, 1, 2], [0, 3, 1, 2], [2, 1, 3, 4], [1, 0, 4, 0]],
        [[0, 1, 1, 2], [0, 0, 1, 2], [4, 0, 2, 3], [2, 0, 1, 0]],
        [[3, 3, 4, 1], [1, 2, 3, 0], [0, 2, 2, 4], [0, 3, 2, 4]],
        [[2, 0, 2, 0], [4, 0, 4, 1], [0, 1, 2, 4], [0, 0, 2, 4]],
      ][y][x];
      return cell(P[0], P[1], P[2] + far, P[3] ? P[3] + far : 0);
    },
  },
  // piso: placas de pedra com um disco grande inteiro no meio
  floor: {
    shapes: ['terrazzo', 'quarterCircle', 'halftone'],
    plan(r, c) {
      const [y, x] = [mod(r, 4), mod(c, 4)];
      const n = (r >> 2) + (c >> 2);
      if (y && x && y < 3 && x < 3) return cell(1, ROUND[y - 1][x - 1], n + 1, n + 2);
      if ((y === 0 || y === 3) && (x === 0 || x === 3)) return cell(1, [[0, 1], [3, 2]][y ? 1 : 0][x ? 1 : 0], n + 3, n + 1);
      return mod(y + x, 2) ? cell(0, y + x, n + 4, 0) : cell(0, y, n + 2, n + 4);
    },
  },
  // prédio: telhado, janelas em arco e colunas, espelhado no meio
  facade: {
    shapes: ['arch', 'stripes', 'stairs', 'ring'],
    plan(r, c, R, C) {
      const x = Math.min(c, C - 1 - c);
      const right = c > C - 1 - c;
      const y = mod(r, 4);
      const n = r >> 2;
      if (y === 0) return cell(2, right ? 3 : 2, x + n + 1, 0);
      if (y === 1) return cell(0, 0, x + n + 2, mod(x, 2) ? n + 4 : n + 1);
      if (y === 2) return mod(x, 2) ? cell(3, 0, n + 3, n + 4) : cell(1, 0, x + n + 2, n + 1);
      return cell(1, 1, n + 1 + mod(x, 2), 0);
    },
  },
  // cartaz: um disco enorme, listras e retícula
  poster: {
    shapes: ['quarterCircle', 'halftone', 'stripes'],
    plan(r, c) {
      const [y, x] = [mod(r, 4), mod(c, 4)];
      const n = (r >> 2) * 2 + (c >> 2);
      if (y < 2 && x > 1) return cell(0, ROUND[y][x - 2], n + 1, n + 3);
      if (y < 2) return cell(2, 0, n + 2, 0);
      if (x < 2) return y === 2 ? cell(1, 0, n + 1, n + 2) : cell(1, 2, n + 1, n + 2);
      return y === 2 ? cell(2, 1, n + 3, 0) : cell(0, x === 2 ? 2 : 3, n + 4, 0);
    },
  },
  // canteiro: cada coluna é uma planta, com flor em cima e folhas no caule
  garden: {
    shapes: ['leafs', 'clover', 'drop'],
    plan(r, c, R) {
      const top = [1, 0, 2, 0, 1][mod(c, 5)];
      const on = mod(c, 2) ? mod(c >> 1, 3) + 2 : 0;
      if (r < top) return on ? { s: null, on } : null;
      if (r === top) return cell(mod(c, 3) === 1 ? 2 : 1, mod(c, 3) === 1 ? 2 : 0, c + 1, on);
      if (r === R - 1) return cell(2, mod(c, 2) ? 0 : 1, c + 2, on);
      return cell(0, 2, mod(c, 2) ? 1 : c + 3, on);
    },
  },
  // mostruário: uma forma por placa, em xadrez de duas cores
  samples: {
    shapes: ['clover', 'leafs', 'burst', 'zigzag', 'arch', 'moon', 'pills', 'drop', 'scales', 'stripes'],
    plan(r, c) {
      const n = r * 3 + c;
      const plate = mod(r + c, 2);
      const d = mod((r >> 1) + (c >> 1), 4);
      return cell(n, r + c, plate ? d + 1 : d + 2, plate ? d + 3 : 0);
    },
  },
  // cruzes, pílulas e discos em placas
  cross: {
    shapes: ['cross', 'pills', 'disc', 'quarterCircle'],
    plan(r, c) {
      const [y, x] = [mod(r, 3), mod(c, 3)];
      const n = Math.floor(r / 3) + Math.floor(c / 3);
      if (y === 1 && x === 1) return cell(0, 0, n + 1, n + 2);
      if (y !== 1 && x !== 1) return cell(3, [[2, 3], [1, 0]][y ? 1 : 0][x ? 1 : 0], n + 3, 0);
      return y === 1 ? cell(1, 1, n + 4, 0) : cell(1, 0, n + 2, 0);
    },
  },
  // lua grande no céu e o mar em ondas embaixo
  night: {
    shapes: ['quarterCircle', 'sparkle', 'waves', 'moon'],
    plan(r, c, R, C) {
      const sea = Math.max(1, Math.round(R / 3));
      if (r >= R - sea) return cell(2, 0, r - (R - sea) + 1, r - (R - sea) + 2);
      const x0 = Math.max(0, Math.floor(C / 2) - 1);
      const y0 = Math.max(0, Math.floor((R - sea) / 2) - 1);
      const [y, x] = [r - y0, c - x0];
      if (y >= 0 && y < 2 && x >= 0 && x < 2) return cell(0, ROUND[y][x], 4, 0);
      const n = mod(r * 5 + c * 3, 7);
      return n === 0 || n === 3 ? cell(1, 0, n ? 3 : 4, 0) : n === 5 ? cell(3, c, 2, 0) : null;
    },
  },
  // linhas de planta baixa: discos que se cruzam com quadrados e diagonais
  plan: {
    shapes: ['quarterCircle', 'square', 'triangle', 'lens'],
    plan(r, c) {
      const [y, x] = [mod(r, 4), mod(c, 4)];
      const n = (r >> 2) + (c >> 2);
      if (y && x && y < 3 && x < 3) return mod(n, 2) ? cell(3, y ^ x, 1, 0) : cell(0, ROUND[y - 1][x - 1], 2, 1);
      const q = [[0, 1], [3, 2]][y > 1 ? 1 : 0][x > 1 ? 1 : 0];
      if ((y === 0 || y === 3) && (x === 0 || x === 3)) return cell(0, q, 1, 0);
      return mod(n, 2) ? cell(1, 0, 1, 0) : cell(2, q + (y === 0 || y === 3 ? 0 : 2), 1, 0);
    },
  },
};
export const LAYOUT_KEYS = Object.keys(LAYOUTS);
/** A grade em que cada plano fecha certinho. */
export const layoutSize = step;

// que cor cai em cada papel: a semente 0 é a ordem do tema
function order(list, seed) {
  const left = [...list];
  const out = [];
  let n = seed >>> 0;
  while (left.length) {
    out.push(left.splice(n % left.length, 1)[0]);
    n = Math.floor(n / (left.length + 1));
  }
  return out;
}

/** O plano pronto pra uma peça: devolve (r, c) → casa, já com forma e cor. */
export function layoutCells(key, { seed, rows, cols, shapes, defs, inks, background }) {
  const { plan } = LAYOUTS[key];
  const roll = order(inks, seed);
  const ink = (k) => (k ? roll[mod(k - 1, roll.length)] : background);
  // cor de cima e de trás nunca se confundem
  const behind = (on, color) => {
    if (on == null) return null;
    const want = ink(on);
    if (want === background) return null;
    if (contrastRatio(want, color) >= 1.35) return want;
    return roll.find((c) => contrastRatio(c, color) >= 1.8) ?? null;
  };
  const solve = (p) => {
    if (!p) return { shape: 'blank' };
    if (p.small) {
      const parts = p.small.map(solve);
      return { shape: 'subdivided', subCells: Object.fromEntries(T.map((t, i) => [t, parts[i]])) };
    }
    if (p.s == null) return { shape: 'blank', under: behind(p.on, background) };
    const shape = shapes[mod(p.s, shapes.length)];
    const color = ink(p.k);
    const oriented = defs[shape]?.oriented;
    const under = behind(p.on, color);
    return {
      shape,
      color,
      ...(oriented ? { orientation: T[p.turn] } : p.turn ? { manualRotation: p.turn * 90 } : {}),
      ...(under ? { under } : {}),
    };
  };
  return (r, c) => solve(plan(r, c, rows, cols));
}
