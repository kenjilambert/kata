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
export const MAX_N = 13;
export const RUBIK_ALGOS = ['random', 'checker', 'stripes', 'spiral', 'cross'];

// Bloco N×H×N (H = altura em cubinhos; H = N é o cubo). Base sempre
// quadrada: girar no eixo vertical é de quarto de volta; nos eixos de lado,
// se H ≠ N, só meia volta cabe (como nas torres 3×3×5 de verdade).
export const cubieCount = (N, H = N) => N * N * H;
export const surfaceCount = (N, H = N) => (N <= 2 || H <= 2 ? N * N * H : N * N * H - (N - 2) * (N - 2) * (H - 2));
export const stickerCount = (N, H = N) => 2 * N * N + 4 * N * H;
export const dimsOf = (cube) => cube.dims || [cube.N, cube.N, cube.N];
// o eixo aceita quarto de volta? (as outras duas medidas são iguais)
export const quarterOk = (dims, axis) => dims[(axis + 1) % 3] === dims[(axis + 2) % 3];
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

export function createCube(N, H = N) {
  const n = Math.max(1, Math.round(N));
  const h = Math.max(1, Math.round(H));
  const dims = [n, h, n];
  const cubies = [];
  for (let x = 0; x < n; x++)
    for (let y = 0; y < h; y++)
      for (let z = 0; z < n; z++) {
        const home = [2 * x - (n - 1), 2 * y - (h - 1), 2 * z - (n - 1)];
        const stickers = [];
        for (let fi = 0; fi < 6; fi++) if (home[FACE_AXIS[fi]] === FACE_SIGN[fi] * (dims[FACE_AXIS[fi]] - 1)) stickers.push(fi);
        cubies.push({ id: cubies.length, home, pos: [...home], rot: IDENTITY(), stickers, surface: stickers.length > 0 });
      }
  return { N: n, H: h, dims, cubies };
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
// o mesmo, com a medida certa de cada eixo (bloco N×H×N)
export const layerIn = (cube, pos, axis) => (pos[axis] + (dimsOf(cube)[axis] - 1)) / 2;

export function applyMove(cube, mv) {
  // quarto de volta onde não cabe (lado de uma torre) vira meia volta
  const turns = quarterOk(dimsOf(cube), mv.axis) ? mv.turns : 2;
  const R = turnMatrix(mv.axis, turns);
  for (const c of cube.cubies) {
    if (layerIn(cube, c.pos, mv.axis) !== mv.layer) continue;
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
  const dims = dimsOf(cube);
  const axisOf = (v) => v.findIndex((x) => x !== 0);
  const size = (fi) => [dims[axisOf(FACE_BASIS[fi].u)], dims[axisOf(FACE_BASIS[fi].v)]];
  const out = FACE_BASIS.map((_, fi) => new Array(size(fi)[0] * size(fi)[1]).fill(-1));
  for (const c of cube.cubies) {
    for (const fi of c.stickers) {
      const wf = stickerFace(c, fi);
      const b = FACE_BASIS[wf];
      const [cols, rows] = size(wf);
      const col = (dot(c.pos, b.u) + (cols - 1)) / 2;
      const row = (dot(c.pos, b.v) + (rows - 1)) / 2;
      out[wf][row * cols + col] = fi;
    }
  }
  return out;
}

export function isSolved(cube) {
  return facelets(cube).every((f) => f.every((x) => x === f[0]));
}

// montado de verdade: todas as peças juntas no lugar, viradas do mesmo jeito.
// Com foto, a cor do lado não basta: o centro girado mostra o pedaço torto.
export function isWhole(cube) {
  const R = cube.cubies[0].rot;
  return cube.cubies.every((c) => {
    if (!c.surface) return true;
    const p = mulMV(R, c.home);
    return p.every((v, i) => v === c.pos[i]) && c.rot.every((row, i) => row.every((v, j) => v === R[i][j]));
  });
}

// Movimentos = { axis 0|1|2, layer 0..N−1, turns ±1|2 }. Devolve os giros
// aplicados (`moves`, no máximo `count`) e o PRÓXIMO giro (`next`), que é o que
// fica "no meio do caminho" no controle de giro parcial. Padrões fixos (xadrez,
// faixas, cruz, espiral) dão desenhos geométricos em vez de bagunça.
export function planMoves(N, algo, count, rng, H = N) {
  const n = Math.max(1, Math.round(N));
  const dims = [n, Math.max(1, Math.round(H)), n];
  const want = Math.max(0, Math.round(count));
  // numa torre, giro de lado só de meia volta (ver quarterOk)
  const fit = (mv) => ({ ...mv, layer: mv.layer % dims[mv.axis], turns: quarterOk(dims, mv.axis) ? mv.turns : 2 });
  const randomMove = (lastAxis) => {
    let axis = Math.floor(rng() * 3);
    if (axis === lastAxis) axis = (axis + 1 + Math.floor(rng() * 2)) % 3;
    const r = rng();
    return fit({ axis, layer: Math.floor(rng() * dims[axis]), turns: r < 0.2 ? 2 : r < 0.6 ? 1 : -1 });
  };
  let pattern = null;
  if (algo === 'checker') {
    pattern = [];
    for (let a = 0; a < 3; a++) for (let l = 1; l < dims[a]; l += 2) pattern.push({ axis: a, layer: l, turns: 2 });
  } else if (algo === 'stripes') {
    pattern = [];
    for (let l = 0; l < dims[1]; l++) pattern.push({ axis: 1, layer: l, turns: l % 2 ? 1 : -1 });
    for (let l = 0; l < n; l += 2) pattern.push({ axis: 0, layer: l, turns: 2 });
  } else if (algo === 'cross') {
    pattern = [];
    for (let a = 0; a < 3; a++) {
      const mid = [];
      for (let l = 1; l < dims[a] - 1; l++) mid.push(l);
      if (!mid.length) mid.push(0);
      mid.forEach((l) => pattern.push({ axis: a, layer: l, turns: 2 }));
    }
  } else if (algo === 'spiral') {
    pattern = [];
    for (let i = 0; i < Math.max(want, 1); i++) pattern.push({ axis: i % 3, layer: i % dims[i % 3], turns: 1 });
  }
  const moves = [];
  if (pattern) moves.push(...pattern.slice(0, want).map(fit));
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
