// Modelo PURO do cubo mágico — sem three.js e sem DOM, pra dar pra testar
// em node (ver tests/rubik.test.mjs). O engine.js só desenha o que sai daqui.
//
// Um cubo N×N×N tem N³ cubinhos (os de dentro só aparecem quando uma camada
// gira ou quando o cubo é desmontado, mas existem: sem eles a camada de baixo
// de um giro mostrava um buraco). Cubinhos de fora: N³ − (N−2)³. Adesivos:
// 6 faces × N² = 6N².
//
// Coordenadas inteiras "dobradas": no eixo, o cubinho i (0..N−1) fica em
// d = 2i − (N−1). Assim N par e N ímpar usam só inteiros (N=4: −3,−1,1,3;
// N=3: −2,0,2) e girar camada nunca acumula erro de ponto flutuante.
// Orientação = matriz 3×3 inteira (local → mundo).

// mesma ordem de faces que o engine.js/UI usam
export const FACE_KEYS = ['right', 'left', 'top', 'bottom', 'front', 'back'];
export const FACE_AXIS = [0, 0, 1, 1, 2, 2];
export const FACE_SIGN = [1, -1, 1, -1, 1, -1];
// base de cada face: n = normal pra fora; u, v = colunas/linhas da grade
// vista de fora (u pra direita, v pra cima)
export const FACE_BASIS = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];
export const MIN_N = 2;
export const MAX_N = 10;
export const RUBIK_ALGOS = ['random', 'checker', 'stripes', 'spiral', 'cross'];

export const cubieCount = (N) => N ** 3;
export const surfaceCount = (N) => (N <= 1 ? 1 : N ** 3 - (N - 2) ** 3);
export const stickerCount = (N) => 6 * N * N;
export const faceOf = (axis, sign) => axis * 2 + (sign > 0 ? 0 : 1);
export const oppositeFace = (fi) => fi ^ 1;

const IDENTITY = () => [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
// +90° (regra da mão direita, igual ao Quaternion.setFromAxisAngle do three)
const QUARTER = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [0, 0, 1],
    [0, 1, 0],
    [-1, 0, 0],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
];

export function mulMV(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2] + 0,
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2] + 0,
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2] + 0,
  ];
}

export function mulMM(a, b) {
  const out = [[], [], []];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c] + 0; // +0: sem -0
  return out;
}

// giro de `turns` quartos de volta no eixo (±1, ±2, ...)
export function turnMatrix(axis, turns) {
  const k = ((Math.round(turns) % 4) + 4) % 4;
  let m = IDENTITY();
  for (let i = 0; i < k; i++) m = mulMM(QUARTER[axis], m);
  return m;
}

export function createCube(N) {
  const n = Math.max(1, Math.round(N));
  const cubies = [];
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) {
        const home = [2 * x - (n - 1), 2 * y - (n - 1), 2 * z - (n - 1)];
        const stickers = [];
        for (let fi = 0; fi < 6; fi++) if (home[FACE_AXIS[fi]] === FACE_SIGN[fi] * (n - 1)) stickers.push(fi);
        cubies.push({ id: cubies.length, home, pos: [...home], rot: IDENTITY(), stickers, surface: stickers.length > 0 });
      }
  return { N: n, cubies };
}

export function resetCube(cube) {
  for (const c of cube.cubies) {
    c.pos = [...c.home];
    c.rot = IDENTITY();
  }
  return cube;
}

// índice da camada (0..N−1) em que a posição está, no eixo
export const layerOf = (N, pos, axis) => (pos[axis] + (N - 1)) / 2;

export function applyMove(cube, mv) {
  const R = turnMatrix(mv.axis, mv.turns);
  for (const c of cube.cubies) {
    if (layerOf(cube.N, c.pos, mv.axis) !== mv.layer) continue;
    c.pos = mulMV(R, c.pos);
    c.rot = mulMM(R, c.rot);
  }
  return cube;
}

export function applyMoves(cube, moves, count = moves.length) {
  for (let i = 0; i < Math.min(count, moves.length); i++) applyMove(cube, moves[i]);
  return cube;
}

export const invertMoves = (moves) => moves.slice().reverse().map((m) => ({ ...m, turns: -m.turns }));

// lado pra onde um adesivo (da face original `fi`) aponta agora
export function stickerFace(c, fi) {
  const w = mulMV(c.rot, FACE_BASIS[fi].n);
  const axis = w.findIndex((x) => x !== 0);
  return faceOf(axis, w[axis]);
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// grade de cada face, vista de fora: facelets[face][linha * N + coluna] = face
// ORIGINAL do adesivo que está ali (ou seja, a "cor"). Linha 0 = embaixo.
export function facelets(cube) {
  const N = cube.N;
  const out = Array.from({ length: 6 }, () => new Array(N * N).fill(-1));
  for (const c of cube.cubies) {
    for (const fi of c.stickers) {
      const wf = stickerFace(c, fi);
      const b = FACE_BASIS[wf];
      const col = (dot(c.pos, b.u) + (N - 1)) / 2;
      const row = (dot(c.pos, b.v) + (N - 1)) / 2;
      out[wf][row * N + col] = fi;
    }
  }
  return out;
}

export function isSolved(cube) {
  return facelets(cube).every((f) => f.every((x) => x === f[0]));
}

// Movimentos = { axis 0|1|2, layer 0..N−1, turns ±1|2 }. Devolve os giros
// aplicados (`moves`, no máximo `count`) e o PRÓXIMO giro (`next`), que é o que
// fica "no meio do caminho" no controle de giro parcial. Padrões fixos (xadrez,
// faixas, cruz, espiral) dão desenhos geométricos em vez de bagunça.
export function planMoves(N, algo, count, rng) {
  const n = Math.max(1, Math.round(N));
  const want = Math.max(0, Math.round(count));
  const randomMove = (lastAxis) => {
    let axis = Math.floor(rng() * 3);
    if (axis === lastAxis) axis = (axis + 1 + Math.floor(rng() * 2)) % 3;
    const r = rng();
    return { axis, layer: Math.floor(rng() * n), turns: r < 0.2 ? 2 : r < 0.6 ? 1 : -1 };
  };
  let pattern = null;
  if (algo === 'checker') {
    pattern = [];
    for (let a = 0; a < 3; a++) for (let l = 1; l < n; l += 2) pattern.push({ axis: a, layer: l, turns: 2 });
  } else if (algo === 'stripes') {
    pattern = [];
    for (let l = 0; l < n; l++) pattern.push({ axis: 1, layer: l, turns: l % 2 ? 1 : -1 });
    for (let l = 0; l < n; l += 2) pattern.push({ axis: 0, layer: l, turns: 2 });
  } else if (algo === 'cross') {
    pattern = [];
    const mid = [];
    for (let l = 1; l < n - 1; l++) mid.push(l);
    if (!mid.length) mid.push(0);
    for (let a = 0; a < 3; a++) mid.forEach((l) => pattern.push({ axis: a, layer: l, turns: 2 }));
  } else if (algo === 'spiral') {
    pattern = [];
    for (let i = 0; i < Math.max(want, 1); i++) pattern.push({ axis: i % 3, layer: i % n, turns: 1 });
  }
  const moves = [];
  if (pattern) moves.push(...pattern.slice(0, want));
  else {
    let last = -1;
    while (moves.length < want) {
      const mv = randomMove(last);
      last = mv.axis;
      moves.push(mv);
    }
  }
  const next = randomMove(moves.length ? moves[moves.length - 1].axis : -1);
  return { moves, next };
}
