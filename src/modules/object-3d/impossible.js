// ---- figuras impossíveis, feitas de cubinhos ----
// Cada pedaço da figura faz sentido; o conjunto é que não existe. Um motor 3D
// comum resolve quem fica na frente uma vez só pra figura toda, e aí a mentira
// aparece (sobra uma tampa de cubinho que devia estar escondida). Aqui a figura
// é desenhada inteira uma vez e, em volta de cada ponto que mente, de novo com
// as peças certas adiantadas ou recuadas NA DIREÇÃO DE QUEM OLHA: na tela nada
// muda de lugar, só quem tampa quem. Cada pixel usa a versão da região dele.
//
// Volta (loop): um caminho de casas que termina deslocado de `drift`, que é a
// direção de quem olha, então na tela ele fecha.
// Cruzamento: duas barras que se cruzam na tela, com a de trás passando na frente.

const ISO = [1, 1, 1];
const CUBE_VIEW = [1, 1.05, 2];
const DIR = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], X: [-1, 0, 0], Y: [0, -1, 0], Z: [0, 0, -1] };

export const IMPOSSIBLE_KINDS = ['triangle', 'bars', 'hexagon', 'star', 'stairs', 'cube'];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);

// eixos da tela pra quem olha de `view`
export function screenAxes(view) {
  const d = unit(view);
  const right = unit(cross([0, 1, 0], d));
  return { d, right, up: cross(d, right) };
}

// [['x', 5], ['y', 5], ['z', 5]] → casas do caminho e o quanto ele não fecha.
// `rise` sobe um pouquinho a cada casa (escada)
function walkPath(legs, start = [0, 0, 0], rise = 0) {
  const path = [];
  let p = start;
  for (const [k, n] of legs)
    for (let i = 0; i < n; i++) {
      path.push(p);
      p = add(p, DIR[k]);
      p = [p[0], p[1] + rise, p[2]];
    }
  return { path, drift: p.map((v, a) => v - start[a]) };
}

// onde está a casa `s` (com fração, quando as peças andam)
export function loopAt(loop, s) {
  const L = loop.path.length;
  const i = Math.floor(s);
  const f = s - i;
  const a = loop.path[i];
  if (!f) return a;
  const b = i + 1 < L ? loop.path[i + 1] : add(loop.path[0], loop.drift);
  return a.map((v, ax) => v + (b[ax] - v) * f);
}

// a figura: { view, loops, cells: [{ p, loop, i, o, g }], spots }
// spot = região redonda na tela: { at (ponto 3D), r, loop } abre a volta ali;
// { at, r, g, by } adianta o grupo g
export function impossibleFigure(kind, size) {
  const n = Math.max(3, Math.round(size));
  if (kind === 'cube') return cubeFigure(n);
  if (kind === 'star') return starFigure(n);
  let loop;
  let stack = [[0, 0, 0]];
  if (kind === 'bars') {
    const k = Math.max(3, n - 1);
    loop = walkPath([['x', 2 * k], ['y', k], ['X', k], ['z', k]]);
  } else if (kind === 'hexagon') {
    const a = Math.max(2, Math.floor(n / 2));
    loop = walkPath([['x', n], ['Z', a], ['y', n], ['X', a], ['z', n], ['Y', a]]);
  } else if (kind === 'stairs') {
    // subida total = o quanto os lados sobram: é isso que fecha na tela
    const b = Math.max(3, n - 2);
    const k = n + 2;
    const L = 4 * b + 2 * k;
    // a volta abre no canto de baixo, o mais aberto: ali os lados quase não se
    // tampam
    loop = walkPath([['Z', b], ['X', b], ['z', b + k], ['x', b + k]], [0, 0, 0], k / L);
    stack = [[0, 0, 0], [0, -1, 0]];
  } else loop = walkPath([['x', n], ['y', n], ['z', n]]);
  const cells = [];
  loop.path.forEach((p, i) => stack.forEach((o) => cells.push({ p: add(p, o), loop: 0, i, o, g: 0 })));
  const deep = stack.length - 1;
  return finish(ISO, [loop], cells, [{ at: add(loop.path[0], [0, -deep / 2, 0]), r: 1.5 + deep * 0.42, loop: 0 }]);
}

// dois triângulos, um de cabeça pra baixo, trançados: por cima, por baixo...
function starFigure(size) {
  const n = size + 6;
  const A = walkPath([['x', n], ['y', n], ['z', n]]);
  const B0 = walkPath([['X', n], ['Y', n], ['Z', n]]);
  const ax = screenAxes(ISO);
  const scr = (p) => [dot(p, ax.right), dot(p, ax.up)];
  const corners = (l) => [0, n, 2 * n].map((i) => l.path[i]);
  const mid = (l) => corners(l).reduce((s, p) => add(s, p, 1 / 3), [0, 0, 0]);
  // centros no mesmo lugar da tela
  const [mx, my] = scr(add(mid(A), mid(B0), -1));
  const move = add(add([0, 0, 0], ax.right, mx), ax.up, my);
  const B = { path: B0.path.map((p) => add(p, move)), drift: B0.drift };
  const loops = [A, B];
  const cells = [];
  loops.forEach((l, g) => l.path.forEach((p, i) => cells.push({ p, loop: g, i, o: [0, 0, 0], g })));
  const spots = loops.map((l, g) => ({ at: l.path[0], r: 1.5, loop: g }));
  const bars = (l) => [0, 1, 2].map((k) => [l.path[k * n], k < 2 ? l.path[(k + 1) * n] : add(l.path[0], l.drift)]);
  const hits = [];
  bars(A).forEach((a, i) =>
    bars(B).forEach((b) => {
      const c = meet(a, b, scr);
      if (c) hits.push({ at: i + c.s, a: add(a[0], add(a[1], a[0], -1), c.s), b: add(b[0], add(b[1], b[0], -1), c.t) });
    })
  );
  hits.sort((p, q) => p.at - q.at);
  hits.forEach((h, i) => spots.push({ at: h.a, r: 1.5, g: 1, by: dot(h.a, ax.d) - dot(h.b, ax.d) + (i % 2 ? 5 : -5) }));
  return finish(ISO, loops, cells, spots);
}

// armação de cubo (só as 12 arestas). Nos dois lugares onde uma aresta de trás
// cruza uma da frente, a de trás passa por cima
function cubeFigure(size) {
  // menor que isso, os cruzamentos encostam nos cantos
  const m = size + 3;
  const ends = (v) => v === 0 || v === m;
  const cells = [];
  for (let x = 0; x <= m; x++)
    for (let y = 0; y <= m; y++)
      for (let z = 0; z <= m; z++) {
        if (ends(x) + ends(y) + ends(z) < 2) continue;
        // arestas que saem do canto escondido (0,0,0): em pé, em x e em z
        const g = !x && !z && y > 0 && y < m ? 1 : !y && !z && x > 0 && x < m ? 2 : !x && !y && z > 0 && z < m ? 3 : 0;
        cells.push({ p: [x, y, z], loop: -1, i: 0, o: [0, 0, 0], g });
      }
  const ax = screenAxes(CUBE_VIEW);
  const scr = (p) => [dot(p, ax.right), dot(p, ax.up)];
  const back = [[1, [0, m, 0]], [2, [m, 0, 0]], [3, [0, 0, m]]].map(([g, to]) => ({ g, s: [[0, 0, 0], to] }));
  // arestas que saem do canto mais perto de quem olha
  const near = [[0, m, m], [m, 0, m], [m, m, 0]].map((from) => [from, [m, m, m]]);
  const spots = [];
  back.forEach((b) =>
    near.forEach((a) => {
      const c = meet(a, b.s, scr);
      if (!c) return;
      const pa = add(a[0], add(a[1], a[0], -1), c.s);
      const pb = add(b.s[0], add(b.s[1], b.s[0], -1), c.t);
      spots.push({ at: pa, r: 1.35, g: b.g, by: dot(pa, ax.d) - dot(pb, ax.d) + 4 });
    })
  );
  return finish(CUBE_VIEW, [], cells, spots);
}

// onde dois segmentos se cruzam na tela (longe das pontas)
function meet(a, b, scr) {
  const [p, p2, q, q2] = [scr(a[0]), scr(a[1]), scr(b[0]), scr(b[1])];
  const r = [p2[0] - p[0], p2[1] - p[1]];
  const s = [q2[0] - q[0], q2[1] - q[1]];
  const D = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(D) < 1e-6) return null;
  const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / D;
  const u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / D;
  return t > 0.04 && t < 0.96 && u > 0.04 && u < 0.96 ? { s: t, t: u } : null;
}

// centra a figura no meio da caixa dela
function finish(view, loops, cells, spots) {
  const mid = [0, 1, 2].map((a) => (Math.min(...cells.map((c) => c.p[a])) + Math.max(...cells.map((c) => c.p[a]))) / 2);
  const c0 = (p) => add(p, mid, -1);
  return {
    view,
    loops: loops.map((l) => ({ path: l.path.map(c0), drift: l.drift })),
    cells: cells.map((c) => ({ ...c, p: c0(c.p) })),
    spots: spots.map((s) => ({ ...s, at: c0(s.at) })),
  };
}

// quanto a peça anda (em casas) na versão desenhada dentro da região `spot`
export function spotShift(fig, spot, cell, s) {
  if (spot.g) return cell.g === spot.g ? unit(fig.view).map((v) => v * spot.by) : null;
  const L = fig.loops[spot.loop].path.length;
  return cell.loop === spot.loop && s > L / 2 ? fig.loops[spot.loop].drift.map((v) => -v) : null;
}
