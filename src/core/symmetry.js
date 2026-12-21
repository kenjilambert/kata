const ROT90 = { tl: 'tr', tr: 'br', br: 'bl', bl: 'tl' };
const MIRROR_H = { tl: 'tr', tr: 'tl', bl: 'br', br: 'bl' };
const MIRROR_V = { tl: 'bl', bl: 'tl', tr: 'br', br: 'tr' };
const MIRROR_BOTH = { tl: 'br', tr: 'bl', br: 'tl', bl: 'tr' };

// Repositions a cell's own orientation (if any) AND, recursively, any sub-cells
// it carries (from the "detalhe/subdivisão" feature) — a sub-cell grid is keyed
// by corner exactly like orientation, so the same corner map remaps both.
function remapCell(cell, map) {
  if (!cell.orientation && !cell.subCells) return cell;
  const next = { ...cell };
  if (cell.orientation) next.orientation = map[cell.orientation];
  if (cell.subCells) {
    const remapped = {};
    for (const corner of Object.keys(cell.subCells)) {
      remapped[map[corner]] = remapCell(cell.subCells[corner], map);
    }
    next.subCells = remapped;
  }
  return next;
}

function rotateQuadrant90(quadrant) {
  const h = quadrant.length;
  const out = Array.from({ length: h }, () => new Array(h));
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < h; c++) {
      out[r][c] = remapCell(quadrant[h - 1 - c][r], ROT90);
    }
  }
  return out;
}

// symmetry: 'none' | 'mirror-h' | 'mirror-full' | 'rotational'
// cellFactory(row, col) is only called for the minimal seed region needed;
// the rest of the grid is derived by reflection/rotation.
export function generateSymmetricGrid({ size, symmetry, cellFactory }) {
  const grid = Array.from({ length: size }, () => new Array(size));

  if (symmetry === 'none') {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) grid[r][c] = cellFactory(r, c);
    }
    return grid;
  }

  if (symmetry === 'mirror-h') {
    const w = Math.ceil(size / 2);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < w; c++) {
        const cell = cellFactory(r, c);
        grid[r][c] = cell;
        const mirrorC = size - 1 - c;
        if (mirrorC !== c) grid[r][mirrorC] = remapCell(cell, MIRROR_H);
      }
    }
    return grid;
  }

  const h = Math.floor(size / 2);
  const seedQuadrant = Array.from({ length: h }, (_, r) =>
    Array.from({ length: h }, (_, c) => cellFactory(r, c))
  );

  let tl = seedQuadrant;
  let tr;
  let bl;
  let br;

  if (symmetry === 'rotational') {
    tr = rotateQuadrant90(tl);
    br = rotateQuadrant90(tr);
    bl = rotateQuadrant90(br);
  } else {
    tr = seedQuadrant.map((row) => row.slice().reverse().map((cell) => remapCell(cell, MIRROR_H)));
    bl = seedQuadrant.slice().reverse().map((row) => row.map((cell) => remapCell(cell, MIRROR_V)));
    br = seedQuadrant
      .slice()
      .reverse()
      .map((row) => row.slice().reverse().map((cell) => remapCell(cell, MIRROR_BOTH)));
  }

  // cada quadrante acima já está "como vai aparecer" (tr já é o espelho/a
  // rotação do tl, linha a linha, em coordenadas locais) — então é só
  // encaixar cada um no seu canto, com deslocamento direto. Antes o encaixe
  // invertia os índices de novo (grid[r][size-1-c] = tr[r][c]), desfazendo
  // o reverse() do espelho e virando a rotação ao contrário: "espelho
  // total" e "rotacional" saíam como uma CÓPIA transladada do quadrante,
  // com só a orientação das formas remapeada — não era simetria de verdade
  // (o espelho horizontal, que tem laço próprio acima, sempre esteve certo).
  const off = size - h;
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < h; c++) {
      grid[r][c] = tl[r][c];
      grid[r][off + c] = tr[r][c];
      grid[off + r][c] = bl[r][c];
      grid[off + r][off + c] = br[r][c];
    }
  }

  // tamanho ímpar: a cruz central também precisa seguir a simetria — antes
  // cada célula dela era sorteada sozinha e o ícone saía torto (em 5×5, 9
  // das 25 células). Só o centro fica livre (não tem par).
  if (size % 2 === 1) {
    const mid = h;
    if (symmetry === 'rotational') {
      // braço esquerdo sorteado; os outros três são ele girado 90° horário
      // (mesma regra de rotateQuadrant90: (r,c) → (c, size-1-r))
      for (let c = 0; c < mid; c++) {
        const left = cellFactory(mid, c);
        const top = remapCell(left, ROT90);
        const right = remapCell(top, ROT90);
        grid[mid][c] = left;
        grid[c][mid] = top;
        grid[mid][size - 1 - c] = right;
        grid[size - 1 - c][mid] = remapCell(right, ROT90);
      }
    } else {
      // espelho total: linha central espelha na horizontal, coluna na vertical
      for (let c = 0; c < mid; c++) {
        const cell = cellFactory(mid, c);
        grid[mid][c] = cell;
        grid[mid][size - 1 - c] = remapCell(cell, MIRROR_H);
      }
      for (let r = 0; r < mid; r++) {
        const cell = cellFactory(r, mid);
        grid[r][mid] = cell;
        grid[size - 1 - r][mid] = remapCell(cell, MIRROR_V);
      }
    }
    grid[mid][mid] = cellFactory(mid, mid);
  }

  return grid;
}

// Rótulos de exibição ficam no dicionário de i18n (chave `symmetry_<value>`),
// não aqui — esta lista é só a identidade estável dos modos de simetria.
export const SYMMETRY_VALUES = ['none', 'mirror-h', 'mirror-full', 'rotational'];
