// Figura Labirinto: o labirinto é feito aqui, uma vez por sorteio, e vai pro
// shader em duas imagens de dados (casas e caminho). Sem DOM, dá pra testar.
//
// É um labirinto perfeito (entre duas casas existe um caminho só), feito por
// busca em profundidade: corredores compridos e poucas bifurcações. A entrada
// e a saída ficam na borda, e isso garante que as paredes se partem em
// exatamente dois pedaços, um de cada lado do caminho: é o que as duas cores
// das paredes mostram.
//
// Casas (4 inteiros por casa):
//   r  bits 0-5: lado fechado; bits 6-11: de que lado do caminho é a parede
//   g  bits 0-5: idem, dos cantos; 6-8: lado por onde se chega; 9-11: lado
//      por onde o caminho segue; 12: é caminho; 13: beco; 14: fora do labirinto
//   b  distância da entrada, em casas (nas de fora: a cor da parede)
//   a  bits 0-5: canto existe; no redondo, a linha 0 guarda quantas casas tem
//      cada anel
// Lados: quadrado 0 esquerda, 1 direita, 2 baixo, 3 cima. Redondo 0 dentro,
// 1 e 2 os lados, 3 e 4 fora. Hexágono i = 60° × i.

export const MAZE_SHAPES = ['square', 'round', 'hex'];
export const MAZE_PERIOD = 8; // segundos (no Médio) de uma volta inteira
const NONE = 7;

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- as três malhas: casas, vizinhos, vértices e pontos ----
// edges[k] = { to (-1 = borda), back (lado visto do vizinho), a, b (vértices), mid }
// slot[k] = lado; corners = [bit do canto, vértice]
function squareGrid(n, aspect) {
  // o lado curto tem n casas; o comprido, quantas couberem
  const cols = aspect >= 1 ? Math.max(n, Math.round(n * aspect)) : n;
  const rows = aspect >= 1 ? n : Math.max(n, Math.round(n / aspect));
  const cells = [];
  const v = (x, y) => y * (cols + 1) + x;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const at = (X, Y) => (X < 0 || Y < 0 || X >= cols || Y >= rows ? -1 : Y * cols + X);
      cells.push({
        tx: x, ty: y, c: [x + 0.5, y + 0.5, 0],
        edges: [
          { slot: 0, to: at(x - 1, y), back: 1, a: v(x, y), b: v(x, y + 1), mid: [x, y + 0.5, 0] },
          { slot: 1, to: at(x + 1, y), back: 0, a: v(x + 1, y), b: v(x + 1, y + 1), mid: [x + 1, y + 0.5, 0] },
          { slot: 2, to: at(x, y - 1), back: 3, a: v(x, y), b: v(x + 1, y), mid: [x + 0.5, y, 0] },
          { slot: 3, to: at(x, y + 1), back: 2, a: v(x, y + 1), b: v(x + 1, y + 1), mid: [x + 0.5, y + 1, 0] },
        ],
        corners: [[0, v(x, y)], [1, v(x + 1, y)], [2, v(x, y + 1)], [3, v(x + 1, y + 1)]],
      });
    }
  return { cells, w: cols, h: rows, size: [cols, rows], verts: (cols + 1) * (rows + 1) };
}

function roundGrid(n) {
  const K = Math.max(2, Math.round(n / 2)); // anéis em volta do miolo
  const counts = [1];
  let c = 8;
  for (let r = 1; r <= K; r++) {
    if (r > 1 && (2 * Math.PI * (r + 0.5)) / c > 1.75) c *= 2;
    counts.push(c);
  }
  const first = [];
  let total = 0;
  for (const k of counts) first.push(total), (total += k);
  // vértices no círculo de raio r, tantos quantas casas tem o anel r
  const vFirst = [0, 0];
  let vt = 0;
  for (let r = 1; r <= K + 1; r++) (vFirst[r] = vt), (vt += counts[Math.min(r, K)]);
  const vert = (r, i) => vFirst[r] + (((i % counts[Math.min(r, K)]) + counts[Math.min(r, K)]) % counts[Math.min(r, K)]);
  const T = Math.PI * 2;
  const pt = (r, a) => [r * Math.cos(a), r * Math.sin(a), a];
  const cells = [];
  // miolo: os lados são as 8 casas do primeiro anel
  cells.push({
    tx: 0, ty: 0, c: [0, 0, 0], corners: [],
    edges: Array.from({ length: 8 }, (_, i) => ({ slot: i, to: 1 + i, back: 0, a: vert(1, i), b: vert(1, i + 1), mid: pt(1, ((i + 0.5) / 8) * T) })),
  });
  for (let r = 1; r <= K; r++) {
    const m = counts[r];
    for (let i = 0; i < m; i++) {
      const a0 = (i / m) * T;
      const a1 = ((i + 1) / m) * T;
      const am = (a0 + a1) / 2;
      const inRatio = r === 1 ? 0 : m / counts[r - 1];
      const inner = r === 1 ? 0 : first[r - 1] + Math.floor(i / inRatio);
      const split = r < K && counts[r + 1] === 2 * m;
      const edges = [
        { slot: 0, to: inner, back: r === 1 ? i : inRatio === 2 ? 3 + (i % 2) : 3, a: vert(r, i), b: vert(r, i + 1), mid: pt(r, am) },
        { slot: 1, to: first[r] + ((i + m - 1) % m), back: 2, a: vert(r, i), b: vert(r + 1, split ? 2 * i : i), mid: pt(r + 0.5, a0) },
        { slot: 2, to: first[r] + ((i + 1) % m), back: 1, a: vert(r, i + 1), b: vert(r + 1, split ? 2 * i + 2 : i + 1), mid: pt(r + 0.5, a1) },
      ];
      const corners = [[0, vert(r, i)], [1, vert(r, i + 1)]];
      if (split) {
        edges.push(
          { slot: 3, to: first[r + 1] + 2 * i, back: 0, a: vert(r + 1, 2 * i), b: vert(r + 1, 2 * i + 1), mid: pt(r + 1, (a0 + am) / 2) },
          { slot: 4, to: first[r + 1] + 2 * i + 1, back: 0, a: vert(r + 1, 2 * i + 1), b: vert(r + 1, 2 * i + 2), mid: pt(r + 1, (am + a1) / 2) }
        );
        corners.push([2, vert(r + 1, 2 * i)], [3, vert(r + 1, 2 * i + 2)], [4, vert(r + 1, 2 * i + 1)]);
      } else {
        edges.push({ slot: 3, to: r < K ? first[r + 1] + i : -1, back: 0, a: vert(r + 1, i), b: vert(r + 1, i + 1), mid: pt(r + 1, am) });
        corners.push([2, vert(r + 1, i)], [3, vert(r + 1, i + 1)]);
      }
      cells.push({ tx: i, ty: r, c: pt(r + 0.5, am), edges, corners });
    }
  }
  return { cells, w: Math.max(counts[K], K + 2), h: K + 1, size: [K, 0], verts: vt, counts };
}

function hexGrid(n) {
  const R = Math.max(2, Math.round((n - 1) / 2));
  const W = 2 * R + 3; // uma volta de casas de fora, pra metade de fora da borda
  const h = Math.sqrt(3) / 2;
  const DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const inside = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= R;
  const id = new Map();
  const list = [];
  for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (inside(q, r)) id.set(q + ',' + r, list.length), list.push([q, r]);
  const vk = new Map();
  const center = (q, r) => [q + r / 2, r * h];
  const vert = (q, r, i) => {
    const a = ((30 + 60 * i) * Math.PI) / 180;
    const [x, y] = center(q, r);
    const k = Math.round((x + Math.cos(a) / Math.sqrt(3)) * 20) + ',' + Math.round((y + Math.sin(a) / Math.sqrt(3)) * 20);
    if (!vk.has(k)) vk.set(k, vk.size);
    return vk.get(k);
  };
  const make = (q, r) => {
    const [x, y] = center(q, r);
    return {
      tx: q + R + 1, ty: r + R + 1, c: [x, y, null],
      edges: DIR.map(([dq, dr], i) => {
        const a = (60 * i * Math.PI) / 180;
        return { slot: i, to: id.get(q + dq + ',' + (r + dr)) ?? -1, back: (i + 3) % 6, a: vert(q, r, (i + 5) % 6), b: vert(q, r, i), mid: [x + Math.cos(a) / 2, y + Math.sin(a) / 2, a] };
      }),
      corners: [0, 1, 2, 3, 4, 5].map((i) => [i, vert(q, r, i)]),
    };
  };
  const cells = list.map(([q, r]) => make(q, r));
  // as casas de fora só repetem a parede da borda
  const outside = [];
  for (let r = -R - 1; r <= R + 1; r++)
    for (let q = -R - 1; q <= R + 1; q++) if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === R + 1) outside.push(make(q, r));
  return { cells, outside, w: W, h: W, size: [R, 0], verts: vk.size };
}

// só as medidas (pra achar a casa de um ponto da tela sem fazer o labirinto)
export function mazeDims({ shape, n, aspect = 1 }) {
  const G = shape === 'round' ? roundGrid(n) : shape === 'hex' ? hexGrid(n) : squareGrid(n, aspect);
  return { shape, size: G.size };
}

// ---- o labirinto ----
export function buildMaze({ shape = 'square', n = 12, aspect = 1, seed = 1, from = null, to = null } = {}) {
  const G = shape === 'round' ? roundGrid(n) : shape === 'hex' ? hexGrid(n) : squareGrid(n, aspect);
  const { cells } = G;
  const N = cells.length;
  const rand = rng(seed);
  const open = cells.map(() => 0); // bits dos lados abertos

  // cavar: anda pra uma casa nova ao acaso; sem saída, volta
  const seen = new Uint8Array(N);
  const stack = [Math.floor(rand() * N)];
  seen[stack[0]] = 1;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const opts = cells[c].edges.filter((e) => e.to >= 0 && !seen[e.to]);
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const e = opts[Math.floor(rand() * opts.length)];
    open[c] |= 1 << e.slot;
    open[e.to] |= 1 << e.back;
    seen[e.to] = 1;
    stack.push(e.to);
  }

  const dist = new Int32Array(N);
  const parent = new Int32Array(N);
  function flood(start) {
    dist.fill(-1);
    parent.fill(-1);
    dist[start] = 0;
    const q = [start];
    for (let i = 0; i < q.length; i++)
      for (const e of cells[q[i]].edges)
        if (e.to >= 0 && open[q[i]] >> e.slot & 1 && dist[e.to] < 0) (dist[e.to] = dist[q[i]] + 1), (parent[e.to] = q[i]), q.push(e.to);
  }

  // entrada e saída: na borda. Sem escolha da pessoa, o par mais longe um do
  // outro por dentro (o caminho mais comprido corta o desenho inteiro)
  const border = [];
  cells.forEach((c, i) => c.edges.some((e) => e.to < 0) && border.push(i));
  const nearest = (p, not = -1) => {
    let best = -1;
    let bd = Infinity;
    for (const i of border) {
      const d = Math.hypot(cells[i].c[0] - p[0], cells[i].c[1] - p[1]);
      if (i !== not && d < bd) (bd = d), (best = i);
    }
    return best;
  };
  const farthest = (s) => {
    flood(s);
    return border.reduce((b, i) => (dist[i] > dist[b] ? i : b), s === border[0] ? border[1] : border[0]);
  };
  let A;
  let B;
  if (from) {
    A = nearest(from);
    B = to ? nearest(to, A) : farthest(A);
  } else {
    // ida e volta: numa árvore, isso já dá o par mais distante da borda
    A = farthest(border[Math.floor(rand() * border.length)]);
    B = farthest(A);
    // caminho comprido com as duas portas coladas parece um buraco só: fica o
    // mais comprido entre os pares que se veem longe um do outro
    const apart = (a, b) => Math.hypot(cells[a].c[0] - cells[b].c[0], cells[a].c[1] - cells[b].c[1]);
    const wide = border.reduce((m, i) => Math.max(m, apart(border[0], i)), 0);
    if (apart(A, B) < wide * 0.6) {
      let long = -1;
      const hop = Math.max(1, Math.floor(border.length / 60));
      for (let i = 0; i < border.length; i += hop) {
        flood(border[i]);
        for (const j of border) if (dist[j] > long && apart(border[i], j) >= wide * 0.6) (long = dist[j]), (A = border[i]), (B = j);
      }
    }
  }
  flood(A);
  // a porta: o lado de fora mais longe do meio (num canto há mais de um)
  const door = (i, near) => {
    const outs = cells[i].edges.filter((e) => e.to < 0);
    if (!near) return outs[Math.floor(rand() * outs.length)];
    return outs.reduce((b, e) => (Math.hypot(e.mid[0] - near[0], e.mid[1] - near[1]) < Math.hypot(b.mid[0] - near[0], b.mid[1] - near[1]) ? e : b));
  };
  const dA = door(A, from);
  const dB = door(B, to);
  open[A] |= 1 << dA.slot;
  open[B] |= 1 << dB.slot;

  const path = [];
  for (let c = B; c >= 0; c = parent[c]) path.push(c);
  path.reverse();
  const exit = new Uint8Array(N).fill(NONE);
  const enter = new Uint8Array(N).fill(NONE);
  cells.forEach((c, i) => c.edges.forEach((e) => e.to >= 0 && e.to === parent[i] && open[i] >> e.slot & 1 && (enter[i] = e.slot)));
  enter[A] = dA.slot;
  path.forEach((c, i) => (exit[c] = i + 1 < path.length ? cells[c].edges.find((e) => e.to === path[i + 1] && open[c] >> e.slot & 1).slot : dB.slot));

  // de que lado do caminho está cada parede: paredes que se tocam são uma só
  const uf = Int32Array.from({ length: G.verts }, (_, i) => i);
  const find = (x) => {
    while (uf[x] !== x) x = uf[x] = uf[uf[x]];
    return x;
  };
  cells.forEach((c, i) => c.edges.forEach((e) => !(open[i] >> e.slot & 1) && (uf[find(e.a)] = find(e.b))));
  const root = find(dA.a);
  const side = (v) => (find(v) === root ? 0 : 1);

  const data = new Uint16Array(G.w * G.h * 4);
  const isPath = new Uint8Array(N);
  path.forEach((c) => (isPath[c] = 1));
  const deg = (i) => cells[i].edges.reduce((s, e) => s + (open[i] >> e.slot & 1), 0);
  cells.forEach((c, i) => {
    const o = (c.ty * G.w + c.tx) * 4;
    let r = 0;
    let g = 0;
    let a = 0;
    if (c.edges.length < 8)
      for (const e of c.edges) {
        if (!(open[i] >> e.slot & 1)) r |= 1 << e.slot;
        if (side(e.a)) r |= 64 << e.slot;
      }
    for (const [k, v] of c.corners) (a |= 1 << k), side(v) && (g |= 1 << k);
    g |= (enter[i] << 6) | (exit[i] << 9) | (isPath[i] << 12) | (!isPath[i] && deg(i) === 1 ? 1 << 13 : 0);
    data[o] = r;
    data[o + 1] = g;
    data[o + 2] = dist[i];
    data[o + 3] = a;
  });
  (G.outside || []).forEach((c) => {
    const o = (c.ty * G.w + c.tx) * 4;
    let r = 0;
    let g = 1 << 14;
    let a = 0;
    for (const e of c.edges) {
      if (e.to < 0) continue;
      if (!(open[e.to] >> e.back & 1)) r |= 1 << e.slot;
      if (side(e.a)) r |= 64 << e.slot;
      a |= (1 << e.slot) | (1 << ((e.slot + 5) % 6));
    }
    for (const [k, v] of c.corners) if (a >> k & 1 && side(v)) g |= 1 << k;
    g |= (NONE << 6) | (NONE << 9);
    data.set([r, g, side(c.edges.find((e) => e.to >= 0).a), a], o);
  });
  if (G.counts) G.counts.forEach((c, r) => r && (data[r * G.w * 4 + 3] = c));

  // o caminho em pontos: porta, meio da casa, passagem, meio... e um ponto a
  // mais em cada ponta, pra forma entrar e sair por inteiro. O ângulo vira o
  // mais curto, a menos de um quarto de volta (a forma não gira à toa)
  const pts = [];
  path.forEach((c, i) => {
    pts.push(cells[c].edges.find((e) => e.slot === enter[c]).mid);
    pts.push(cells[c].c);
    if (i === path.length - 1) pts.push(dB.mid);
  });
  const ext = (p, q) => [2 * p[0] - q[0], 2 * p[1] - q[1], p[2]];
  pts.unshift(ext(pts[0], pts[1]));
  pts.push(ext(pts[pts.length - 1], pts[pts.length - 2]));
  const PW = 256;
  const PH = Math.ceil(pts.length / PW);
  const points = new Float32Array(PW * PH * 4);
  let ang = 0;
  const Q = Math.PI / 2;
  pts.forEach((p, i) => {
    let a = p[2];
    if (a === null) {
      // meio de um hexágono: entre a direção de chegada e a de saída
      const p0 = pts[Math.max(0, i - 1)][2] ?? ang;
      const p1 = pts[Math.min(pts.length - 1, i + 1)][2] ?? p0;
      a = p0 + wrapQ(p1 - p0) / 2;
    }
    ang = i ? ang + wrapQ(a - ang) : a;
    points.set([p[0], p[1], ang, 0], i * 4);
  });
  function wrapQ(d) {
    return d - Q * Math.round(d / Q);
  }
  return { shape, data, w: G.w, h: G.h, size: G.size, length: path.length, points, pw: PW, ph: PH, cells: N, grid: cells, start: A, end: B, doorIn: dA.slot, doorOut: dB.slot, open, path, sides: new Set(cells.flatMap((c) => c.edges.flatMap((e) => [find(e.a), find(e.b)]))).size };
}
