// Outros quebra-cabeças além do cubo em camadas (rubik.js), também PUROS
// (sem three.js), pra testar em node. Cada peça é um sólido de verdade:
// um pedaço do sólido de fora (cubo, tetraedro) cortado por planos. O
// engine desenha cada peça recortando esses planos no shader (ver carved.js).
//
// Os giros são rotações exatas: no Skewb e no Pyraminx todo giro é de 120°
// em volta de uma diagonal do cubo, e essa rotação só troca eixos de lugar
// (matriz de inteiros), então nada acumula erro e o quebra-cabeça sempre
// volta resolvido quando os giros são desfeitos.
//
// Peça: { id, home: centro de massa resolvido, pos, rot (3×3), planes:
// [{ n, d, face }] (região n·p ≤ d; face ≥ 0 = plano de fora, com adesivo),
// stickers: [faces] }.

const I3 = () => [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const mulMV = (m, v) => [0, 1, 2].map((r) => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2] + 0);
const mulMM = (a, b) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c] + 0));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// 120° em volta da diagonal s = (±1, ±1, ±1), regra da mão direita:
// em volta de (1,1,1) leva x→y→z→x. Nas outras diagonais é a mesma
// rotação conjugada pelos sinais (S·R·S).
const R111 = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0],
];
export function diagTurn(s, turns) {
  const S = [
    [s[0], 0, 0],
    [0, s[1], 0],
    [0, 0, s[2]],
  ];
  const k = ((Math.round(turns) % 3) + 3) % 3;
  let m = I3();
  const R = mulMM(mulMM(S, R111), S);
  for (let i = 0; i < k; i++) m = mulMM(R, m);
  return m;
}

// centro de massa aproximado de uma região convexa (amostragem em grade)
function centroidOf(planes, box = 1.8) {
  const n = 24;
  let sx = 0;
  let sy = 0;
  let sz = 0;
  let k = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let l = 0; l < n; l++) {
        const p = [-box + ((i + 0.5) * 2 * box) / n, -box + ((j + 0.5) * 2 * box) / n, -box + ((l + 0.5) * 2 * box) / n];
        if (planes.every((pl) => dot(pl.n, p) <= pl.d)) {
          sx += p[0];
          sy += p[1];
          sz += p[2];
          k++;
        }
      }
  return k ? [sx / k, sy / k, sz / k] : [0, 0, 0];
}

const CUBE_FACES = [
  { n: [1, 0, 0], d: 1, face: 0 },
  { n: [-1, 0, 0], d: 1, face: 1 },
  { n: [0, 1, 0], d: 1, face: 2 },
  { n: [0, -1, 0], d: 1, face: 3 },
  { n: [0, 0, 1], d: 1, face: 4 },
  { n: [0, 0, -1], d: 1, face: 5 },
];
const faceOfAxis = (a, s) => a * 2 + (s > 0 ? 0 : 1);

// ---- Skewb: cubo cortado por 4 planos que passam pelo centro, cada um
// perpendicular a uma diagonal. 8 cantos (3 adesivos triangulares) e 6
// centros (um losango cada). Cada giro leva meio cubo: 4 cantos e 3 centros.
export const SKEWB_AXES = [
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, 1],
  [1, 1, -1],
];

export function createSkewb() {
  const pieces = [];
  const cellPlanes = (sig) => SKEWB_AXES.map((a, i) => ({ n: a.map((x) => -sig[i] * x), d: 0, face: -1 }));
  for (const sx of [1, -1])
    for (const sy of [1, -1])
      for (const sz of [1, -1]) {
        const c = [sx, sy, sz];
        const sig = SKEWB_AXES.map((a) => Math.sign(dot(a, c)));
        const planes = [...CUBE_FACES, ...cellPlanes(sig)];
        pieces.push({ kind: 'corner', planes, stickers: [faceOfAxis(0, sx), faceOfAxis(1, sy), faceOfAxis(2, sz)] });
      }
  for (let a = 0; a < 3; a++)
    for (const s of [1, -1]) {
      const c = [0, 0, 0];
      c[a] = s;
      const sig = SKEWB_AXES.map((ax) => Math.sign(dot(ax, c)));
      pieces.push({ kind: 'center', planes: [...CUBE_FACES, ...cellPlanes(sig)], stickers: [faceOfAxis(a, s)] });
    }
  return finish(pieces, { axes: SKEWB_AXES, cuts: [0], kind: 'skewb' });
}

// ---- Pyraminx: tetraedro com os vértices em cantos alternados do cubo.
// Cada vértice tem a ponta (gira sozinha) e a camada do vértice (ponta +
// centro do vértice + 3 arestas). 4 pontas, 4 centros, 6 arestas.
export const TETRA_V = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
];
export const PYRA_TIP = 5 / 3; // V·p ≥ isso = ponta
export const PYRA_LAYER = 1 / 3; // V·p ≥ isso = camada do vértice

export function createPyraminx() {
  // face i = a oposta ao vértice i (plano V_i·p = −1)
  const faces = TETRA_V.map((v, i) => ({ n: v.map((x) => -x), d: 1, face: i }));
  const ge = (i, t) => ({ n: TETRA_V[i].map((x) => -x), d: -t, face: -1 }); // V_i·p ≥ t
  const le = (i, t) => ({ n: TETRA_V[i], d: t, face: -1 }); // V_i·p ≤ t
  const others = (...ex) => [0, 1, 2, 3].filter((k) => !ex.includes(k));
  const pieces = [];
  for (let i = 0; i < 4; i++) pieces.push({ kind: 'tip', planes: [...faces, ge(i, PYRA_TIP)], stickers: others(i) });
  for (let i = 0; i < 4; i++)
    pieces.push({ kind: 'axial', planes: [...faces, ge(i, PYRA_LAYER), le(i, PYRA_TIP), ...others(i).map((j) => le(j, PYRA_LAYER))], stickers: others(i) });
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) pieces.push({ kind: 'edge', planes: [...faces, ge(i, PYRA_LAYER), ge(j, PYRA_LAYER)], stickers: others(i, j) });
  return finish(pieces, { axes: TETRA_V, cuts: [PYRA_TIP, PYRA_LAYER], kind: 'pyraminx' });
}

function finish(pieces, meta) {
  pieces.forEach((p, i) => {
    p.id = i;
    p.home = centroidOf(p.planes);
    p.pos = [...p.home];
    p.rot = I3();
  });
  return { ...meta, pieces };
}

export function resetPuzzle(pz) {
  for (const p of pz.pieces) {
    p.pos = [...p.home];
    p.rot = I3();
  }
  return pz;
}

// giro: { axis (índice da diagonal), cut (índice do corte), turns ±1 }
export const inTurn = (pz, piece, mv) => dot(pz.axes[mv.axis], piece.pos) > pz.cuts[mv.cut] + 1e-6;

export function applyTurn(pz, mv) {
  const R = diagTurn(pz.axes[mv.axis], mv.turns);
  for (const p of pz.pieces) {
    if (!inTurn(pz, p, mv)) continue;
    p.pos = mulMV(R, p.pos);
    p.rot = mulMM(R, p.rot);
  }
  return pz;
}

export function applyTurns(pz, moves, count = moves.length) {
  for (let i = 0; i < Math.min(count, moves.length); i++) applyTurn(pz, moves[i]);
  return pz;
}

export const invertTurns = (moves) => moves.slice().reverse().map((m) => ({ ...m, turns: -m.turns }));

export function planTurns(pz, count, rng) {
  const moves = [];
  let last = -1;
  const one = () => {
    let axis = Math.floor(rng() * pz.axes.length);
    if (axis === last) axis = (axis + 1 + Math.floor(rng() * (pz.axes.length - 1))) % pz.axes.length;
    last = axis;
    // no Pyraminx as camadas giram bem mais que as pontas
    const cut = pz.cuts.length > 1 ? (rng() < 0.75 ? 1 : 0) : 0;
    return { axis, cut, turns: rng() < 0.5 ? 1 : -1 };
  };
  while (moves.length < Math.max(0, Math.round(count))) moves.push(one());
  return { moves, next: one() };
}

// resolvido = toda peça de volta na orientação de casa (as peças são todas
// diferentes entre si, então posição certa vem junto)
export const puzzleSolved = (pz) => pz.pieces.every((p) => p.rot.every((row, r) => row.every((x, c) => x === (r === c ? 1 : 0))));

// ---- figuras impossíveis: feitas de cubinhos, vistas de um ângulo exato.
// Triângulo: três barras nos eixos x, y e z, uma depois da outra. O fim da
// barra z cai, na tela, bem atrás do começo da barra x (os dois pontos
// diferem só na direção (1,1,1), a de quem olha); o canto do começo é
// desenhado por cima de tudo e as barras parecem fechar o triângulo.
export const IMPOSSIBLE_VIEW = {
  triangle: [1, 1, 1],
  cube: [1, 0.78, 1.32],
};

export function impossibleTriangle(L) {
  const n = Math.max(3, Math.round(L));
  const cells = [];
  for (let i = 0; i <= n; i++) cells.push({ p: [i, 0, 0], top: i <= 1 });
  for (let j = 1; j <= n; j++) cells.push({ p: [n, j, 0], top: false });
  for (let k = 1; k < n; k++) cells.push({ p: [n, n, k], top: false });
  // é um caminho fechado: depois do último vem o primeiro, deslocado de
  // (n, n, n) — a direção de quem olha, então na tela é o mesmo lugar.
  // Isso deixa as peças andarem em volta sem fim (ver engine: walk)
  const out = center(cells).map((c, i) => ({ ...c, i }));
  out.jump = [n, n, n];
  out.topUpTo = 1; // as duas primeiras casas vão por cima
  return out;
}

// Cubo impossível: a armação de um cubo (só as 12 arestas). Uma aresta de
// pé, a de trás, passa por cima de uma aresta da frente onde as duas se
// cruzam na tela — impossível, mas cada pedaço sozinho faz sentido.
export function impossibleCube(S, view = IMPOSSIBLE_VIEW.cube) {
  const n = Math.max(3, Math.round(S));
  const m = n - 1;
  const cells = [];
  const ext = (v) => v === 0 || v === m;
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) {
        const k = ext(x) + ext(y) + ext(z);
        if (k >= 2) cells.push({ p: [x, y, z], top: false });
      }
  // projeção na tela (ortográfica, olhando de `view`)
  const len = Math.hypot(...view);
  const d = view.map((x) => x / len);
  const up0 = [0, 1, 0];
  const right = norm(cross(up0, d));
  const up = cross(d, right);
  const scr = (p) => [dot(p, right), dot(p, up)];
  // aresta de pé de trás (mais longe de quem olha) e aresta deitada da
  // frente (em x, no alto, na frente): onde elas se cruzam na tela, a de
  // trás vai por cima
  const back = cells.filter((c) => c.p[0] === 0 && c.p[2] === 0 && c.p[1] > 0 && c.p[1] < m);
  const front = cells.filter((c) => c.p[1] === m && c.p[2] === m);
  if (front.length) {
    const a = scr(front[0].p);
    const b = scr(front[front.length - 1].p);
    back.forEach((c) => {
      const q = scr(c.p);
      if (segDist(q, a, b) < 1.15) c.top = true;
    });
  }
  return center(cells);
}

function center(cells) {
  const lo = [0, 1, 2].map((a) => Math.min(...cells.map((c) => c.p[a])));
  const hi = [0, 1, 2].map((a) => Math.max(...cells.map((c) => c.p[a])));
  const mid = lo.map((l, a) => (l + hi[a]) / 2);
  return cells.map((c) => ({ ...c, p: c.p.map((x, a) => x - mid[a]) }));
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
function segDist(p, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / (ab[0] * ab[0] + ab[1] * ab[1] || 1)));
  return Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1]);
}
