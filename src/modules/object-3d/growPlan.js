// Estrutura que cresce: a planta (sem desenhar nada, dá pra testar sozinha).
// Uma linha sobe da base fazendo curvas de 90°, solta ramos, e nos nós nascem
// placas com as formas do Kata. Tudo anda numa malha de casas inteiras, e cada
// peça sabe a hora em que nasce (0 a 1).
import { createRng } from '../../core/seed.js';

export const GROW_MAX_TILES = 14000;
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
// eixo da placa (pra onde ela olha) → as duas direções do plano dela
export const PLANE = [[2, 1], [0, 2], [0, 1]];
// desenhos que não são forma do Kata: moldura, aro e cantos
export const FRAME = -2;
export const RING = -3;
export const CORNERS = -4;

const at = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

/**
 * o: { seed, branches, tiles, sheets, big, turn, tall, spread, icons, colors, limit }
 * icons = quantas formas (cada uma com 4 giros), colors = quantas cores.
 * → { segs, tiles, scale, center, height }
 */
export function growPlan(o) {
  const rng = createRng(Math.imul((o.seed || 1) + 77, 2654435761));
  for (let i = 0; i < 4; i++) rng();
  const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const H = Math.round(10 + 56 * o.tall);
  const R = Math.round(3 + 24 * o.spread);
  const limit = Math.min(GROW_MAX_TILES, o.limit || GROW_MAX_TILES);
  const color = () => Math.floor(rng() * o.colors);
  const icon = () => Math.floor(rng() * o.icons);
  const segs = [];
  const tiles = [];
  const nodes = [];
  const taken = new Set();
  // quanto já tem em cada canto do espaço: ramo novo procura lugar vazio
  const zone = (p) => p.map((v) => Math.floor(v / 7)).join();
  const count = (map, p, n = 1) => map.set(zone(p), (map.get(zone(p)) || 0) + n);
  const crowd = new Map();
  const full = new Map();
  const inside = (p) => p[1] >= 1 && p[1] <= H && Math.hypot(p[0], p[2]) <= R;

  // ---- linhas ----
  function walk(start, t, { steps, up, color: c, w, first, reach = 99 }) {
    let p = start;
    let dir = first;
    let arc = 0;
    const id = rng();
    for (let i = 0; i < steps; i++) {
      if (i || !dir) {
        const old = dir;
        if (!old || rng() < 0.15 + 0.85 * o.turn) {
          const side = DIRS.filter((d) => !old || d[0] * old[0] + d[1] * old[1] + d[2] * old[2] === 0);
          dir = rng() < up && side.some((d) => d[1] === 1) ? DIRS[2] : pick(side);
        }
      }
      let len = int(1, dir[1] ? 4 : 3);
      let q = at(p, dir, len);
      for (let n = 0; n < 8 && (!inside(q) || Math.hypot(q[0], q[2]) > reach); n++) {
        dir = pick(DIRS);
        len = int(1, 3);
        q = at(p, dir, len);
      }
      if (!inside(q)) break;
      segs.push({ a: p, b: q, t0: t, t1: t + len, w, c, arc, id });
      arc += len;
      t += len;
      p = q;
      nodes.push({ p, t, dir, c });
      count(crowd, p);
    }
  }
  const foot = [0, 0, 0];
  segs.push({ a: foot, b: [0, 2, 0], t0: 0, t1: 2, w: 1.5, c: 0, arc: 0, id: 0 });
  nodes.push({ p: [0, 2, 0], t: 2, dir: DIRS[2], c: 0 });
  walk([0, 2, 0], 2, { steps: Math.ceil(H / 1.4), up: 0.8, color: 0, w: 1.5, first: DIRS[2], reach: Math.max(2, R * 0.3) });
  for (let i = 0; i < o.branches; i++) {
    let from = pick(nodes);
    for (let k = 0; k < 5; k++) {
      const n = pick(nodes);
      if ((crowd.get(zone(n.p)) || 0) < (crowd.get(zone(from.p)) || 0)) from = n;
    }
    const flat = DIRS.filter((d) => d[0] * from.dir[0] + d[1] * from.dir[1] + d[2] * from.dir[2] === 0);
    walk(from.p, from.t + rng() * 3, {
      steps: int(3, 10), up: rng() < 0.4 ? 0.75 : 0.25, color: color(), w: rng() < 0.16 ? 1.9 : rng() < 0.4 ? 0.45 : 0.9, first: pick(flat),
    });
  }

  // ---- placas ----
  const key = (ax, p, u, v) => `${ax},${p[ax]},${u},${v}`;
  const [free, use] = [(k) => !taken.has(k), (k) => taken.add(k)];
  const add = (tile) => tiles.length < limit && tiles.push(tile);
  const spot = (n, ax, du = 0, dv = 0) => {
    const [U, V] = PLANE[ax];
    const q = [...n.p];
    q[U] += du;
    q[V] += dv;
    return q;
  };
  // uma placa pequena, se a casa está livre
  function small(n, ax, du, dv, ic, or, c, delay, style) {
    const [U, V] = PLANE[ax];
    const q = spot(n, ax, du, dv);
    const k = key(ax, q, q[U], q[V]);
    if (!free(k)) return;
    use(k);
    add({ p: q, ax, or, size: 0.84, icon: ic, c, t: n.t + delay, r: rng(), style });
  }
  // placa grande: quatro cantos espelhados em volta de um miolo, como um azulejo
  function panel(n, ax, side) {
    const [U, V] = PLANE[ax];
    const h = (side - 1) / 2;
    const cells = [];
    for (let u = -h; u <= h; u++) for (let v = -h; v <= h; v++) cells.push(key(ax, n.p, n.p[U] + u, n.p[V] + v));
    if (!cells.every(free)) return false;
    cells.forEach(use);
    const [a, b, c] = [color(), color(), color()];
    const put = (du, dv, size, ic, or, cc, delay, style, lift) => add({ p: spot(n, ax, du, dv), ax, or, size, icon: ic, c: cc, t: n.t + delay, r: rng(), style, lift });
    const S = side * 0.92;
    const [corner, heart, mid] = [icon(), icon(), icon()];
    const q = S / 4;
    const kind = int(0, 3);
    const turn = rng() < 0.5 ? 0 : 2;
    const st = int(0, 2);
    if (kind !== 1) for (const [i, [x, y]] of [[-1, 1], [1, 1], [1, -1], [-1, -1]].entries()) put(x * q, y * q, S / 2, corner, (i + turn) % 4, a, 1 + i * 0.7, st, 0);
    if (kind === 1) put(0, 0, S, corner, int(0, 3), a, 1, 2, 0);
    put(0, 0, S * 1.04, kind === 3 ? CORNERS : pick([FRAME, RING]), 0, b, 0, 0, 0.01);
    put(0, 0, S * 0.42, heart, int(0, 3), b, 3.5, 0, 0.02);
    if (side > 3) put(0, 0, S * 0.18, mid, 0, c, 4.5, 0, 0.03);
    return true;
  }
  // parede: muitas placas pequenas num plano só, com o contorno irregular
  function sheet(n, ax, w, h) {
    const calm = rng() < 0.5;
    const set = [icon(), icon(), icon()];
    const cs = [color(), color(), color()];
    const [ku, kv] = [int(1, 2), int(1, 3)];
    const style = int(0, 2);
    const edge = Array.from({ length: h }, () => [int(0, Math.ceil(w * 0.3)), int(0, Math.ceil(w * 0.3))]);
    for (let j = 0; j < h; j++) {
      const v = j - Math.floor(h / 2);
      if (ax !== 1 && n.p[1] + v < 0) continue;
      for (let i = edge[j][0]; i < w - edge[j][1]; i++) {
        const u = i - Math.floor(w / 2);
        const m = (i * ku + j * kv) % 3;
        small(n, ax, u, v, calm ? set[m] : icon(), calm ? (i + j) % 4 : int(0, 3), calm ? cs[(m + j) % 3] : color(), Math.hypot(u, v) * 0.75, calm ? style : int(0, 2));
      }
    }
  }
  const order = nodes.map((n) => ({ n, k: rng() })).sort((x, y) => x.k - y.k).map((x) => x.n);
  if (o.big > 0 && o.tiles > 0) {
    let left = Math.round(o.big);
    for (const n of order) {
      if (!left) break;
      if (n.p[1] > 2 && panel(n, int(0, 2), pick([3, 3, 3, 5, 5, 7, 9]))) left--;
    }
  }
  if (o.tiles > 0) for (let i = 0; i < o.sheets && order.length; i++) sheet(order[(i * 7 + 3) % order.length], i % 3 === 1 ? 1 : i % 3 === 0 ? 2 : 0, int(8, 18), int(8, 20));
  for (const n of order) {
    if (tiles.length >= limit) break;
    const d = rng();
    // perto do chão fica limpo, pra haste aparecer; canto cheio não recebe mais
    if (d > 0.85 * o.tiles || rng() > n.p[1] / (H * 0.22) || (full.get(zone(n.p)) || 0) > 10 + 90 * o.tiles) continue;
    const had = tiles.length;
    const ax = int(0, 2);
    const kind = rng();
    const [ic, c, st] = [icon(), color(), int(0, 2)];
    if (kind < 0.3) small(n, Math.abs(n.dir[1]) ? 1 : ax, 0, 0, ic, int(0, 3), n.c, 0, st);
    else if (kind < 0.62) {
      // cruz: a do meio e as quatro em volta, em dois planos
      for (const a of [ax, (ax + 1) % 3]) [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([u, v], i) => small(n, a, u, v, i ? ic : icon(), i ? i - 1 : 0, i ? c : color(), i * 0.4, st));
    } else sheet(n, ax, int(2, 6), int(2, 6));
    count(full, n.p, tiles.length - had);
  }

  // ---- do tamanho 1, com a hora de cada peça entre 0 e 1 ----
  const top = Math.max(...nodes.map((n) => n.p[1]));
  const center = [0, top / 2, 0];
  let far = 1;
  for (const n of nodes) far = Math.max(far, Math.hypot(n.p[0], n.p[1] - center[1], n.p[2]));
  let end = 1;
  for (const s of segs) end = Math.max(end, s.t1);
  for (const q of tiles) end = Math.max(end, q.t + 1);
  for (const s of segs) (s.t0 /= end), (s.t1 /= end);
  for (const q of tiles) q.t /= end;
  // a base: aparece antes de tudo
  const base = [];
  const b0 = icon();
  [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, y], i) => base.push({ p: [x * 0.75, 0, y * 0.75], ax: 1, or: i, size: 1.5, icon: b0, c: 1 % o.colors, t: -1, r: 0, style: 1 }));
  base.push({ p: foot, ax: 1, or: 0, size: 3.6, icon: FRAME, c: 0, t: -1, r: 0, style: 0 }, { p: foot, ax: 1, or: 0, size: 1.2, icon: icon(), c: 2 % o.colors, t: -1, r: 0, style: 0, lift: 0.02 });
  const out = nodes.map((n) => Math.hypot(n.p[0], n.p[2])).sort((a, b) => a - b);
  return { segs, tiles: [...base, ...tiles], scale: 1 / far, center, height: top, wide: Math.max(3, out[Math.floor(out.length * 0.97)]) };
}

// ---- tempo ----
const ease = (x) => x * x * (3 - 2 * x);
/** quanto já cresceu em cada ponto da volta (0..1): cresce, fica e recolhe. */
export function growCurve(ph) {
  if (ph < 0.44) return 0.004 + 0.996 * Math.pow(ph / 0.44, 1.5);
  if (ph < 0.8) return 1;
  return 1 - 0.996 * ease((ph - 0.8) / 0.2);
}

// ---- câmera em viagem ----
// cada parada: [hora, volta, altura, lente, zoom, meio da imagem, corte].
// volta em quartos (as paradas de frente caem retas); altura 90 = de cima;
// corte tira as camadas da frente, pra câmera atravessar a estrutura
const TOURS = {
  layers: [
    [0, 0.4, 16, 1, 2.4, -0.62, 0],
    [0.1, 0.55, 12, 1, 1.5, -0.3, 0],
    [0.25, 0.75, 34, 1, 0.96, 0, 0],
    [0.36, 1, 89.8, 0.2, 1.5, 0, 0],
    [0.5, 1, 89.8, 0.2, 2.1, 0, 0.62],
    [0.58, 2, 0, 0.2, 2.2, 0.12, 0.5],
    [0.68, 2, 0, 0.2, 1.35, 0, 0],
    [0.8, 2.6, 26, 0.8, 0.98, 0, 0],
    [0.92, 3.7, 14, 1, 1.3, -0.25, 0],
  ],
  climb: [
    [0, 0.3, 24, 1.3, 2.6, -0.85, 0],
    [0.2, 1.1, 6, 1.5, 2.3, -0.45, 0],
    [0.42, 2.1, -14, 1.5, 2.3, 0.2, 0],
    [0.6, 3, 40, 1.2, 1.8, 0.45, 0],
    [0.76, 3.5, 24, 1, 1, 0, 0],
    [0.9, 4, 22, 1.1, 1.5, -0.4, 0],
  ],
  around: [
    [0, 0.4, 18, 1, 1.5, -0.6, 0],
    [0.3, 1.5, 24, 1, 1.02, 0, 0],
    [0.55, 2.5, 4, 0.7, 1.05, 0, 0],
    [0.78, 3.5, 32, 1, 1.02, 0, 0],
  ],
};
export const GROW_TOURS = Object.keys(TOURS);

// curva que passa por todas as paradas sem passar do ponto, e emenda no fim
export function smooth(keys, k, ph, wrap) {
  const n = keys.length;
  const T = (i) => keys[((i % n) + n) % n][0] + Math.floor(i / n);
  const X = (i) => keys[((i % n) + n) % n][k] + Math.floor(i / n) * wrap;
  let i = n - 1;
  while (i > 0 && keys[i][0] > ph) i--;
  const slope = (j) => (X(j + 1) - X(j)) / (T(j + 1) - T(j));
  const tan = (j) => {
    const [a, b] = [slope(j - 1), slope(j)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = T(i + 1) - T(i);
  const s = (ph - T(i)) / h;
  const [s2, s3] = [s * s, s * s * s];
  return (2 * s3 - 3 * s2 + 1) * X(i) + (s3 - 2 * s2 + s) * h * tan(i) + (3 * s2 - 2 * s3) * X(i + 1) + (s3 - s2) * h * tan(i + 1);
}
/** onde a câmera está na volta (ph 0..1). lens e zoom multiplicam os da pessoa. */
export function growTour(name, ph) {
  const keys = TOURS[name] || TOURS.layers;
  const v = (k, wrap = 0) => smooth(keys, k, ph, wrap);
  return { az: v(1, 4) * 90, el: v(2), lens: Math.max(0.1, v(3)), zoom: v(4), ty: v(5), cut: Math.max(0, v(6)) };
}
