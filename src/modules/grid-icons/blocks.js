// Edição peça por peça que respeita a simetria: a mesma mudança vale pras
// cópias da peça, cada uma virada do seu jeito.
// turn = giro em graus, flip = espelhada da esquerda pra direita.
const spin = (a) => ((a % 360) + 360) % 360;

/** Onde a peça (r, c) se repete na grade de lado `s`; a própria vem primeiro. */
export function copiesOf(r, c, s, symmetry) {
  const [R, C] = [s - 1 - r, s - 1 - c];
  const me = { r, c, turn: 0, flip: false };
  if (symmetry === 'mirror-h') return [me, { r, c: C, turn: 0, flip: true }];
  if (symmetry === 'mirror-full') return [me, { r, c: C, turn: 0, flip: true }, { r: R, c, turn: 180, flip: true }, { r: R, c: C, turn: 180, flip: false }];
  if (symmetry === 'rotational') return [me, { r: c, c: R, turn: 90, flip: false }, { r: R, c: C, turn: 180, flip: false }, { r: C, c: r, turn: 270, flip: false }];
  return [me];
}
// no meio da grade a peça é cópia dela mesma: conta uma vez só
const places = (copies) => copies.filter((p, i) => copies.findIndex((q) => q.r === p.r && q.c === p.c) === i);

/** A peça girada ou espelhada por cima do que ela já tinha. */
export function placed(cell, { turn = 0, flip = false }) {
  const a = cell.manualRotation || 0;
  const next = { ...cell, manualRotation: spin(turn + (flip ? -a : a)) };
  if (!!cell.manualFlip !== flip) next.manualFlip = true;
  else delete next.manualFlip;
  return next;
}

/** Aplica `change(peça)` na peça e em cada cópia. */
export function changeBlock(grid, r, c, symmetry, change) {
  for (const p of places(copiesOf(r, c, grid.length, symmetry))) grid[p.r][p.c] = change(grid[p.r][p.c], p);
}

/** Gira a peça; a cópia espelhada gira pro outro lado. */
export const turnBlock = (grid, r, c, symmetry, turn) => changeBlock(grid, r, c, symmetry, (cell, p) => placed(cell, { turn: p.flip ? -turn : turn }));

/** Espelha a peça; `upright` = de cima pra baixo. */
export const mirrorBlock = (grid, r, c, symmetry, upright = false) =>
  changeBlock(grid, r, c, symmetry, (cell, p) => placed(cell, { turn: upright !== (p.turn % 180 === 90) ? 180 : 0, flip: true }));

/** Troca duas peças de lugar, e as cópias delas junto. false = são a mesma peça. */
export function swapBlocks(grid, a, b, symmetry, turn = 0) {
  const A = copiesOf(a.r, a.c, grid.length, symmetry);
  const B = copiesOf(b.r, b.c, grid.length, symmetry);
  if (A.some((p) => p.r === b.r && p.c === b.c)) return false;
  const old = grid.map((row) => [...row]);
  const pairs = places(A).length === places(B).length;
  // a própria por último: no meio da grade as cópias caem no mesmo lugar
  for (let i = A.length - 1; i >= 0; i--) {
    const [p, q] = [A[i], B[i]];
    const fromA = pairs ? old[p.r][p.c] : placed(old[a.r][a.c], p);
    const fromB = pairs ? old[q.r][q.c] : placed(old[b.r][b.c], q);
    grid[q.r][q.c] = placed(fromA, { turn: p.flip ? -turn : turn });
    grid[p.r][p.c] = { ...fromB };
  }
  return true;
}
