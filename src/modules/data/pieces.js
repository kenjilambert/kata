// Mais peças do Kata: o dado que se parte, que se mistura, que vira relevo de fio.
import { kit, step, shade, hueAt, wait } from './layouts.js';
import { clothOf, framed, stitch, runOf, scaled, tell, sway, luck } from './art.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
const mean = (l) => (l.length ? sum(l) / l.length : 0);

// ---- terreno: a tabela inteira como um relevo de fios ------------------------------
export function terrain(L) {
  const D = clothOf(L, { most: 90 });
  if (!D) return L.no('num');
  const { P, u } = L;
  const { T } = kit(L);
  const n = clamp(Math.round(Math.min(P.w, P.h) / (L.cell * 0.62)), 14, 74); // fios de cada lado
  const a = ((L.o.spin || 0) * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const flat = 0.5; // quanto o chão deita
  const tall = 0.3 * (L.o.bend ?? 1);
  // cabe em qualquer giro: a caixa é a do quadrado rodado, com os picos em cima e o reflexo embaixo
  const [wide, deep] = [Math.abs(c) + Math.abs(s), (Math.abs(c) + Math.abs(s)) * flat];
  const drop = L.o.mirror ? 0.3 : 0.05;
  const top = tall + (L.o.values ? 0.12 : 0.02);
  const k = Math.min(P.w / wide, P.h / (deep + top + drop));
  const [cx, cy] = [P.x + P.w / 2, P.y + (P.h - (deep + top + drop) * k) / 2 + (top + deep / 2) * k];
  const at = (x, y, z) => {
    const [i, j] = [x - 0.5, y - 0.5];
    return [cx + (i * c - j * s) * k, cy + (i * s + j * c) * flat * k - z * tall * k];
  };
  const high = (x, y) => {
    const q = L.o.smooth === false ? D.val[D.near(x, y)[0]][D.near(x, y)[1]] : D.at(clamp(x, 0, 1), clamp(y, 0, 1));
    return q == null ? null : clamp(q + sway(L, x, y), 0, 1);
  };
  const m = n * 2;
  const w = 2.6 * u * L.o.weight;
  // do fundo pra frente: cada fio cobre o que está atrás dele
  const across = Math.abs(c) >= Math.abs(s); // fios que correm mais deitados na tela
  const order = Array.from({ length: n + 1 }, (_, i) => i);
  const depth = (i) => (across ? at(0.5, i / n, 0)[1] : at(i / n, 0.5, 0)[1]);
  order.sort((x, y) => depth(x) - depth(y));
  const run = (i) => Array.from({ length: m + 1 }, (_, j) => (across ? [j / m, i / n] : [i / n, j / m]));
  if (L.o.mirror) for (const i of order) if (i % 2 === 0) {
    const p = run(i).map(([x, y]) => at(x, y, 0)).map(([x, y]) => [x, y + 0.26 * k]);
    L.push({ k: 'line', p, w: w * 0.45, c: L.ramp[0], see: 0.42, o: 0 });
  }
  order.forEach((i, z) => {
    const line = run(i).map(([x, y]) => [x, y, high(x, y)]);
    const p = line.map(([x, y, v]) => at(x, y, v ?? 0));
    const base = line.map(([x, y]) => at(x, y, 0));
    L.push({ k: 'poly', p: [...p, ...base.reverse()], c: 'bg', solid: true, o: z / n, veil: true });
    // um fio muda de cor onde o valor muda de faixa
    let from = 0;
    const hue = (j) => shade(L, mean([line[j][2] ?? 0, line[Math.min(m, j + 1)][2] ?? 0]));
    for (let j = 1; j <= m; j++) {
      if (j < m && hue(j) === hue(from)) continue;
      const [r, q] = D.near((line[from][0] + line[j][0]) / 2, (line[from][1] + line[j][1]) / 2);
      L.push({ k: 'line', p: p.slice(from, j + 1), w, c: hue(from), z: line[from][2] ?? 0, o: z / n, tip: tell(L, D, r, q), hit: 6 * u });
      from = j;
    }
  });
  // hastes nos picos, com o valor na ponta
  if (L.o.values) {
    const all = D.raw.flatMap((row, r) => row.map((v, q) => ({ v, r, q }))).filter((x) => x.v != null).filter((x) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => (D.raw[x.r + a]?.[x.q + b] ?? -Infinity) <= x.v)) && x.v > (D.lo + D.hi) / 2).sort((x, y) => y.v - x.v);
    const kept = [];
    for (const x of all) {
      if (kept.length >= (L.o.top || 6)) break;
      const [fx, fy] = [(x.q + 0.5) / D.C, (x.r + 0.5) / D.R];
      const [px, py] = at(fx, fy, high(fx, fy) ?? 0);
      if (kept.some((g) => Math.abs(g[0] - px) < T * 4.6 && Math.abs(g[1] - py) < 0.1 * k + T * 3.4)) continue;
      kept.push([px, py]);
      const y = py - 0.1 * k;
      L.push({ k: 'line', p: [[px, py], [px, y]], w: w * 0.7, c: 'fg', o: 1 });
      L.push({ k: 'dot', x: px, y, r: 6 * u, c: L.ramp.at(-1), solid: true, o: 1, tip: tell(L, D, x.r, x.q) });
      L.push({ k: 'text', x: px, y: y - T * 0.35, t: L.fmt(x.v), s: T, w: 700, al: 'c', b: 'b', c: 'fg' });
    }
  }
  scaled(L, D);
}

// ---- leque: uma coluna por nome, os pedaços se abrem conforme o total cresce -----
export function fan(L) {
  const D = clothOf(L, { most: 60 });
  if (!D) return L.no('num');
  const k = kit(L);
  const { T } = k;
  const P = { ...L.P };
  // as colunas são o lado mais curto da tabela, pra cada uma ter muito pedaço
  const turn = D.R > D.C;
  const [N, M] = turn ? [D.C, D.R] : [D.R, D.C];
  const get = (i, j) => (turn ? D.raw[j][i] : D.raw[i][j]);
  const tone = (i, j) => (turn ? D.tone[j][i] : D.tone[i][j]);
  const names = turn ? D.cols : D.rows;
  const parts = turn ? D.rows : D.cols;
  let order = Array.from({ length: N }, (_, i) => i);
  const tot = order.map((i) => sum(Array.from({ length: M }, (_, j) => Math.max(0, get(i, j) || 0))));
  if (!(Math.max(...tot) > 0)) return L.no('positive');
  if (L.o.sort !== 'none') order.sort((a, b) => tot[a] - tot[b]);
  if (L.o.sort === 'down') order.reverse();
  const top = Math.max(...tot);
  if (L.o.axis && names.some(Boolean)) P.h -= T * 1.8;
  const w = P.w / N;
  const [lo, hi] = [Math.min(...tot), top];
  order.forEach((i, z) => {
    const open = N > 1 ? z / (N - 1) : 1;
    // a coluna guarda a proporção entre os totais; o resto da altura é ar entre os pedaços
    const h = P.h * (0.42 + 0.5 * (hi > lo ? (tot[i] - lo) / (hi - lo) : 1)) * (0.62 + 0.38 * (1 - L.o.gap));
    const air = (P.h * 0.98 - h) * (0.12 + 0.88 * open) * clamp(L.o.gap * 1.6, 0, 1);
    const each = air / Math.max(1, M);
    let y = P.y + (P.h - h - air) / 2;
    for (let j = 0; j < M; j++) {
      const v = Math.max(0, get(i, j) || 0);
      const q = tone(i, j);
      const s = (v / tot[i]) * h;
      const shift = (luck(i * 31 + j, 5) - 0.5) * each * 1.2 * open + (L.t == null ? 0 : sway(L, z / N, j / M) * each * 3);
      if (s > 0.2) L.push({ k: 'rect', x: P.x + z * w + w * 0.02, y: y + shift, w: w * 0.96, h: s, c: shade(L, clamp((q ?? 0) + sway(L, z / N, j / M), 0, 1)), z: q ?? 0, solid: s < T * 0.9 || w < T, block: true, from: 'l', o: open * 0.6 + (j / M) * 0.4, tip: [names[i] || String(i + 1), parts[j] || String(j + 1), L.fmt(v)] });
      y += s + each;
    }
  });
  if (L.o.axis && names.some(Boolean)) k.names(order.map((i) => names[i]), (z) => P.x + (z + 0.5) * w, P.y + P.h + T * 0.5, w);
  scaled(L, D);
}

// ---- partição: do todo, à esquerda, até cada valor, à direita --------------------------
export function partition(L) {
  const f = L.frame({ wide: 40, keep: true, sort: 'none' });
  // duas colunas costumam ser medidas diferentes: não se misturam
  const S = f.series.length > 2 ? f.series : f.series.slice(0, 1);
  let leaves = [];
  f.names.forEach((name, i) => S.forEach((s, j) => (s.vals[i] || 0) > 0 && leaves.push({ v: s.vals[i], name: f.dated ? L.day(name) : name, part: S.length > 1 ? s.name : '', g: f.groups?.[i] ?? (S.length > 1 ? name : null), j })));
  if (!leaves.length) return L.no('positive');
  // o que é fino demais pra um risco vira a soma dos vizinhos
  const most = Math.floor(L.P.h / (1.2 * L.u));
  const all = leaves.length;
  const kinds = [...new Set(leaves.map((x) => x.g))];
  const by = kinds.length > 1 && kinds.length < leaves.length * 0.6 ? kinds : null;
  const k = kit(L);
  const { T, P } = k;
  const total = sum(leaves.map((x) => x.v));
  const node = (list, name, c, depth) => ({ list, name, c, depth, v: sum(list.map((x) => x.v)) });
  const bins = new Map(kinds.map((g) => [g, []]));
  if (by) for (const x of leaves) bins.get(x.g).push(x);
  const groups = by ? by.map((g) => node(bins.get(g), g, 0, 1)) : [node(leaves, L.lang === 'en' ? 'Everything' : 'Tudo', 0, 1)];
  if (L.o.sort !== 'none') groups.sort((a, b) => b.v - a.v), groups.forEach((g) => g.list.sort((a, b) => b.v - a.v));
  groups.forEach((g, i) => (g.c = i));
  const levels = clamp(Math.ceil(Math.log2(Math.max(2, Math.min(all, most) / groups.length))) + (by ? 2 : 1), 3, Math.round(L.o.levels) + 4);
  const vals = leaves.map((x) => x.v).sort((a, b) => a - b);
  const place = (v) => {
    let [a, b] = [0, vals.length];
    while (a < b) vals[(a + b) >> 1] < v ? (a = ((a + b) >> 1) + 1) : (b = (a + b) >> 1);
    return a / Math.max(1, vals.length - 1);
  };
  const w = P.w / levels;
  const cut = (list, v) => {
    // parte onde as duas metades pesam quase igual
    let [i, s] = [0, 0];
    while (i < list.length - 1 && s + list[i].v / 2 < v / 2) s += list[i++].v;
    i = clamp(i, 1, list.length - 1);
    return [list.slice(0, i), list.slice(i)];
  };
  const put = (nodes, level, y0) => {
    let y = y0;
    nodes.forEach((n) => {
      const h = (n.v / total) * P.h;
      const one = n.list.length === 1;
      const q = clamp(place(n.v / n.list.length) + sway(L, level / levels, (y - P.y) / P.h), 0, 1);
      // perto da raiz a cor é do grupo; perto da folha, do valor
      const deep = (level - (by ? 1 : 0)) / Math.max(1, levels - 1);
      const c = level === 0 ? L.ramp[0] : level === 1 && by ? n.c % L.n : luck(n.c * 7 + Math.round(y * 13), level) < 1 - deep * 0.9 && by ? n.c % L.n : shade(L, q);
      const air = h < 5 * L.u ? 0 : Math.min(2.5 * L.u, h * 0.18);
      const x = P.x + level * w;
      const last = one ? P.x + P.w : x + w;
      L.push({ k: 'rect', x, y, w: Math.max(0.5, (level === levels - 1 ? P.x + P.w : x + w) - x - Math.min(2.5 * L.u, w * 0.04)), h: Math.max(0.35, h - air), c, z: q, solid: h < T * 1.4 || level > 2, block: true, from: 'l', o: level / levels, tip: one ? [n.list[0].name, n.list[0].part || (by ? n.name : ''), L.fmt(n.v)] : [level === 0 ? (L.lang === 'en' ? 'Everything' : 'Tudo') : n.name, L.lang === 'en' ? `${L.fmt(n.list.length)} together` : `${L.fmt(n.list.length)} juntos`, L.fmt(n.v)] });
      if (level <= 1 && by && level > 0 && h > T * 1.3) L.push({ k: 'text', x: x + T * 0.45, y: y + T * 0.45, t: k.fit(n.name, w - T, T, 700), s: T, w: 700, al: 'l', b: 't', on: c });
      if (level < levels - 1 && last) {
        if (one || h < 0.8 * L.u) put([n], level + 1, y);
        else if (level === 0) put(groups, 1, y);
        else put(cut(n.list, n.v).map((l) => node(l, n.name, n.c, level + 1)), level + 1, y);
      }
      y += h;
    });
  };
  put([node(leaves, '', 0, 0)], 0, P.y);
  L.scale = { lo: L.fmt(vals[0]), hi: L.fmt(vals.at(-1)) };
}

// ---- parentesco: heatmap em que os parecidos ficam lado a lado ------------------------
const kin = new WeakMap();
/** Junta os mais parecidos dois a dois, até sobrar um. Devolve a ordem e a árvore. */
function family(rows) {
  const n = rows.length;
  if (n < 2) return { order: [0], links: [] };
  const far = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => {
    let [d, k] = [0, 0];
    for (let c = 0; c < rows[i].length; c++) if (rows[i][c] != null && rows[j][c] != null) (d += (rows[i][c] - rows[j][c]) ** 2), (k += 1);
    return k ? Math.sqrt(d / k) : 1;
  }));
  const live = Array.from({ length: n }, (_, i) => ({ id: i, list: [i], h: 0, on: true }));
  const links = [];
  for (let z = 0; z < n - 1; z++) {
    let [a, b, d] = [-1, -1, Infinity];
    for (let i = 0; i < n; i++) if (live[i].on) for (let j = i + 1; j < n; j++) if (live[j].on && far[i][j] < d) [a, b, d] = [i, j, far[i][j]];
    const [A, B] = [live[a], live[b]];
    for (let j = 0; j < n; j++) if (live[j].on && j !== a && j !== b) far[a][j] = far[j][a] = (far[a][j] * A.list.length + far[b][j] * B.list.length) / (A.list.length + B.list.length);
    const up = { list: [...A.list, ...B.list], h: Math.max(d, A.h, B.h), on: true, kids: [A, B] };
    links.push(up);
    live[a] = up;
    B.on = false;
    live[b] = { on: false };
  }
  return { order: links.at(-1).list, links };
}
export function kinship(L) {
  const D = clothOf(L, { most: 150 });
  if (!D) return L.no('num');
  if (D.R < 2 || D.C < 2) return L.no('two');
  const { T } = kit(L);
  const made = kin.get(L.table) || new Map();
  kin.set(L.table, made);
  const key = `${D.R}|${D.C}|${D.lo}|${D.hi}|${D.rows[0]}`;
  if (!made.has(key)) made.set(key, [family(D.val), family(D.cols.map((_, c) => D.val.map((r) => r[c])))]);
  const [A, B] = made.get(key);
  const E = { ...D, rows: A.order.map((i) => D.rows[i]), cols: B.order.map((i) => D.cols[i]) };
  const room = Math.min(L.P.w, L.P.h) * 0.13;
  const k = kit(L);
  const P0 = L.P;
  L.P = { x: P0.x, y: P0.y + room, w: P0.w - room, h: P0.h - room };
  const P = framed(L, E, k);
  L.P = P0;
  const [w, h] = [P.w / D.C, P.h / D.R];
  A.order.forEach((r, i) => B.order.forEach((c, j) => {
    if (D.raw[r][c] == null) return;
    const q = clamp(D.tone[r][c] + sway(L, j / D.C, i / D.R), 0, 1);
    stitch(L, q, { x: P.x + j * w, y: P.y + i * h, w, h }, { tip: tell(L, D, r, c), o: (i / D.R + j / D.C) / 2 });
  }));
  // as duas árvores: junta cedo quem é parecido, tarde quem não é
  const tree = (F, place, w1) => {
    if (!F.links.length) return;
    const top = F.links.at(-1).h || 1;
    const pos = new Map(F.order.map((id, i) => [id, i + 0.5]));
    const mid = (n) => (n.kids ? n.at : pos.get(n.list[0]));
    for (const n of F.links) {
      const [a, b] = n.kids.map(mid);
      n.at = (a + b) / 2;
      const lv = (x) => 0.08 + 0.9 * (x.kids ? x.h / top : 0);
      const near = n.list.length / F.order.length;
      L.push({ k: 'line', p: [place(a, x0(n.kids[0], lv)), place(a, lv(n)), place(b, lv(n)), place(b, x0(n.kids[1], lv))], w: w1, c: hueAt(L, clamp(1 - n.h / top + near * 0.1, 0, 1)), sharp: true, o: 0.6 + 0.4 * (n.h / top) });
    }
  };
  const x0 = (n, lv) => (n.kids ? lv(n) : 0);
  const fine = 2 * L.u * L.o.weight;
  tree(B, (i, v) => [P.x + i * w, P.y - v * room * 0.94 - T * 0.1], fine);
  tree(A, (i, v) => [P.x + P.w + v * room * 0.94 + T * 0.1, P.y + i * h], fine);
  scaled(L, D);
}

// ---- mistura e ordem: em cima como está na tabela, embaixo separado por tipo -----------
const STAMPS = ['full', 'disc', 'four', 'bars', 'frame', 'pillars', 'eye', 'half', 'check', 'nest', 'diamond', 'plus'];
/** Os que são feitos de mais de um pedaço: [x, y, largura, altura, desenho]. */
export const BUILT = {
  four: [[0, 0, 0.5, 0.5, 'disc'], [0.5, 0, 0.5, 0.5, 'disc'], [0, 0.5, 0.5, 0.5, 'disc'], [0.5, 0.5, 0.5, 0.5, 'disc']],
  half: [[0, 0, 0.5, 1, 'full'], [0.5, 0, 0.5, 0.5, 'disc'], [0.5, 0.5, 0.5, 0.5, 'disc']],
  pillars: [[0, 0, 0.25, 1, 'full'], [0.5, 0, 0.25, 1, 'full']],
};
export function sorted(L) {
  const f = L.frame({ wide: 40, keep: true, sort: 'none' });
  // duas colunas costumam ser medidas diferentes: não se misturam
  const S = f.series.length > 2 ? f.series : f.series.slice(0, 1);
  const items = [];
  f.names.forEach((name, i) => S.forEach((s) => s.vals[i] != null && items.push({ v: s.vals[i], name: f.dated ? L.day(name) : name, g: f.groups?.[i] ?? (S.length > 1 ? s.name : null) })));
  if (items.length < 3) return L.no('three');
  const vals = items.map((x) => x.v).sort((a, b) => a - b);
  const cutAt = (q) => vals[Math.min(vals.length - 1, Math.floor(q * vals.length))];
  let kinds = [...new Set(items.map((x) => x.g))];
  const real = kinds.length > 1 && kinds.length <= 24;
  // sem grupo, a faixa do valor é o grupo
  const lots = real ? clamp(Math.round(14 / kinds.length), 1, Math.max(1, Math.round((L.o.levels ?? 12) / 4))) : clamp(Math.round(L.o.levels ?? 12), 2, 12);
  const third = lots > 1 ? Array.from({ length: lots - 1 }, (_, i) => cutAt((i + 1) / lots)) : [];
  for (const x of items) {
    x.b = third.findIndex((t) => x.v < t);
    if (x.b < 0) x.b = lots - 1;
    x.kind = real ? kinds.indexOf(x.g) * lots + x.b : x.b;
  }
  const { P } = L;
  const { T } = kit(L);
  const C = clamp(Math.round(P.w / Math.max(L.cell * 1.7, 9 * L.u)), 6, 60);
  const s = P.w / C;
  const fat = L.o.weight ?? 1;
  const apart = L.o.gap ?? 0.35;
  const R = Math.max(4, Math.floor(P.h / s - apart));
  const up = clamp(Math.round(R * (0.5 - (L.o.tidy ?? 0.5) * 0.3)), 1, R - 2);
  const y0 = P.y + (P.h - R * s - s * apart) / 2;
  const look = (k) => ({ kind: STAMPS[(k * 5 + Math.round(L.o.order || 0)) % STAMPS.length], c: real ? (k * 3 + Math.floor(k / L.n)) % L.n : step(L, k, 0, lots - 1) });
  const put = (x, y, item, o) => {
    const { kind, c } = look(item.kind);
    const g = (dx, dy, w, h, k, col = c) => L.push({ k: 'glyph', x: x + dx * s, y: y + dy * s, w: w * s, h: h * s, kind: k, c: col, g: null, z: q, size: fat * (k === 'disc' || k === 'diamond' || k === 'eye' ? 0.94 : 1), digit: 0, o, tip });
    const q = clamp((item.b + 0.5) / lots + 0, 0, 1);
    const tip = [item.name, real ? String(item.g) : '', L.fmt(item.v)];
    for (const [dx, dy, w, h, k] of BUILT[kind] || [[0, 0, 1, 1, kind]]) g(dx, dy, w, h, k);
  };
  const N = C * up;
  for (let i = 0; i < N; i++) put(P.x + (i % C) * s, y0 + Math.floor(i / C) * s, items[Math.floor((i * items.length) / N)], (i / N) * 0.5);
  // colunas na proporção de quantos há de cada tipo; ninguém fica sem a sua
  const lists = [];
  for (const x of items) (lists[x.kind] ||= []).push(x);
  const have = lists.map((l, k) => ({ k, l: l.sort((a, b) => b.v - a.v) })).filter((x) => x.l);
  let share = have.map((x) => Math.max(1, Math.round((x.l.length / items.length) * C)));
  while (sum(share) > C && share.some((v) => v > 1)) share[share.indexOf(Math.max(...share))] -= 1;
  while (sum(share) < C) share[share.reduce((b, v, i) => (have[i].l.length / v > have[b].l.length / share[b] ? i : b), 0)] += 1;
  let col = 0;
  const gap = s * apart;
  have.forEach((x, z) => {
    for (let i = 0; i < share[z] && col < C; i++, col++) for (let r = up; r < R; r++) {
      const n = share[z] * (R - up);
      put(P.x + col * s, y0 + r * s + gap, x.l[Math.floor(((i * (R - up) + r - up) * x.l.length) / n)], 0.5 + 0.5 * (col / C));
    }
  });
  if (real) L.legend = kinds.map((name, i) => ({ name: String(name), c: look(i * lots).c, kinds: Array.from({ length: lots }, (_, b) => lots - 1 - b).filter((b) => items.some((x) => x.kind === i * lots + b)).map((b) => look(i * lots + b)) }));
  else L.scale = { lo: L.fmt(vals[0]), hi: L.fmt(vals.at(-1)) };
  void T;
}

// ---- trama de letras: cada faixa é tecida com o próprio nome ------------------------------
export function letters(L) {
  let { names, heads, vals } = runOf(L, { top: 14, long: 60 });
  const flat = vals.flat().filter((v) => v != null);
  if (!flat.length) return L.no('num');
  if (heads.length < 2) {
    // um valor por nome: a largura da faixa é o valor
    heads = [''];
  }
  const { P } = L;
  const k = kit(L);
  const n = names.length;
  const [lo, hi] = [Math.min(...flat), Math.max(...flat)];
  const tot = vals.map((r) => mean(r.filter((v) => v != null)));
  const t0 = Math.min(...tot);
  const t1 = Math.max(...tot);
  // faixa mais alta pra quem tem mais
  const tall = tot.map((v) => 0.55 + 0.9 * (L.o.tall ?? 1) * ((v - t0) / (t1 - t0 || 1)));
  const all = sum(tall);
  let y = P.y;
  names.forEach((name, i) => {
    const h = (tall[i] / all) * P.h;
    const text = [...String(name).replace(/\s+/g, '')];
    if (!text.length) text.push('•');
    const lines = Math.max(1, Math.round((h * 0.94) / (L.cell * 1.15)));
    const ch = (h * 0.94) / lines;
    const cw = ch * 0.68;
    const cols = Math.max(1, Math.floor(P.w / cw));
    const w = P.w / cols;
    for (let r = 0; r < lines; r++) for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) / cols;
      let q;
      let j = 0;
      if (heads.length === 1) {
        q = (tot[i] - Math.min(0, t0)) / (t1 - Math.min(0, t0) || 1);
        if (x > q) continue;
      } else {
        const p = x * heads.length - 0.5;
        const a = clamp(Math.floor(p), 0, heads.length - 1);
        const b = Math.min(heads.length - 1, a + 1);
        j = clamp(Math.round(p), 0, heads.length - 1);
        const [va, vb] = [vals[i][a], vals[i][b]];
        if (va == null && vb == null) continue;
        q = ((va ?? vb) + ((vb ?? va) - (va ?? vb)) * clamp(p - a, 0, 1) - lo) / (hi - lo || 1);
      }
      q = clamp(q + sway(L, x, (y + r * ch - P.y) / P.h) * 1.4, 0, 1);
      const tip = [name, heads[j], L.fmt(vals[i][j])];
      const big = (0.42 + 0.95 * q ** 0.8) * (L.o.weight ?? 1);
      const col = shade(L, q);
      const box = { x: P.x + c * w, y: y + r * ch, w, h: ch };
      if (L.o.ground !== false && q > 0.72) L.push({ k: 'glyph', ...box, kind: 'full', c: col, g: null, z: q, size: 1, o: i / n, tip });
      L.push({ k: 'glyph', ...box, kind: 'a:' + text[(c + r * 3) % text.length], c: L.o.ground !== false && q > 0.72 ? 'ground' : col, g: null, z: q, size: L.o.ground !== false && q > 0.72 ? Math.min(big, 1.02) : big, o: i / n, tip });
    }
    y += h;
  });
  if (L.o.axis && heads.length > 1) void k;
  L.scale = { lo: L.fmt(lo), hi: L.fmt(hi) };
}

// ---- traços: a tabela lida como um texto, um traço por valor ---------------------------------
export function dashes(L) {
  const f = L.frame({ wide: 60, keep: true, sort: 'none' });
  // duas colunas costumam ser medidas diferentes: não se misturam
  const S = f.series.length > 2 ? f.series : f.series.slice(0, 1);
  let items = [];
  f.names.forEach((name, i) => S.forEach((s, j) => s.vals[i] != null && items.push({ v: Math.abs(s.vals[i]), raw: s.vals[i], name: f.dated ? L.day(name) : name, g: f.groups?.[i] ?? null, part: S.length > 1 ? s.name : '', j })));
  if (!items.length) return L.no('num');
  const { P, u } = L;
  const all = items.length;
  const most = 9000;
  if (items.length > most) {
    const k = Math.ceil(items.length / most);
    items = items.filter((_, i) => i % k === 0);
    L.note = L.lang === 'en' ? `1 of every ${k} of ${L.fmt(all)}` : `1 a cada ${k} de ${L.fmt(all)}`;
  }
  const kinds = [...new Set(items.map((x) => x.g))].filter((g) => g != null);
  const by = L.o.colorBy === 'group' || (L.o.colorBy === 'auto' && kinds.length > 1 && kinds.length <= 14);
  const top = Math.max(...items.map((x) => x.v)) || 1;
  const vals = items.map((x) => x.v).sort((a, b) => a - b);
  const place = new Map();
  vals.forEach((v, i) => place.set(v, i / Math.max(1, vals.length - 1)));
  // comprimento médio e altura da linha saem da área que há
  const long = items.map((x) => 0.35 + 2.6 * (L.o.tall ?? 1) * Math.sqrt(x.v / top));
  const need = sum(long) + long.length * 0.18;
  const air = L.o.gap ?? 0.3;
  let h = clamp(Math.sqrt((P.w * P.h) / (need * 2.1)), 2.2 * u, 46 * u);
  let rows;
  const flow = () => {
    rows = [[]];
    let x = 0;
    items.forEach((it, i) => {
      const w = long[i] * h * 1.9;
      if (x + w > P.w && x) (rows.push([]), (x = 0));
      rows.at(-1).push([it, w]);
      x += w + h * air;
    });
  };
  flow();
  for (let z = 0; z < 24 && rows.length * h * 1.32 > P.h; z++) (h *= 0.965), flow();
  const step1 = Math.min(P.h / rows.length, h * 2);
  rows.forEach((row, r) => {
    const free = P.w - sum(row.map((x) => x[1]));
    const last = r === rows.length - 1;
    const gap = row.length > 1 && !last ? free / (row.length - 1) : h * air;
    let x = P.x;
    row.forEach(([it, w], i) => {
      const q = clamp(place.get(it.v) + sway(L, (x - P.x) / P.w, r / rows.length), 0, 1);
      L.push({ k: 'rect', x, y: P.y + r * step1, w, h: h * clamp(L.o.weight, 0.2, 1.3), c: by && it.g != null ? kinds.indexOf(it.g) : shade(L, q), z: q, solid: h < 13 * u, block: true, from: 'l', o: r / rows.length, tip: [it.name, it.part || it.g || '', L.fmt(it.raw)] });
      x += w + gap;
      void i;
    });
  });
  if (by) L.legend = kinds.map((name, c) => ({ name: String(name), c, solid: h < 13 * u }));
  else L.scale = { lo: L.fmt(vals[0]), hi: L.fmt(vals.at(-1)) };
}

// ---- divisões: cada valor diz em quantos pedaços o quadro se parte ---------------------------
export function splits(L) {
  const f = L.frame({ wide: 60, keep: true, sort: 'none' });
  // duas colunas costumam ser medidas diferentes: não se misturam
  const S = f.series.length > 2 ? f.series : f.series.slice(0, 1);
  const items = [];
  f.names.forEach((name, i) => S.forEach((s) => s.vals[i] != null && items.push({ v: s.vals[i], name: f.dated ? L.day(name) : name, part: S.length > 1 ? s.name : f.groups?.[i] || '' })));
  if (items.length < 3) return L.no('three');
  const vals = items.map((x) => x.v);
  const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
  const digit = vals.every((v) => Number.isInteger(v)) && lo >= 0 && hi <= 9;
  const cut = (v) => (digit ? v + 1 : 1 + Math.round(((v - lo) / (hi - lo || 1)) * 6));
  const { P, u } = L;
  const small = Math.max(4 * u, L.cell * 0.24);
  // cada nível parte os quadros do nível anterior, na ordem da tabela
  let now = [{ x: P.x, y: P.y, w: P.w, h: P.h, it: null }];
  let i = 0;
  let tall = P.w > P.h;
  const done = [];
  for (let level = 0; level < 24 && i < items.length && now.length; level++, tall = !tall) {
    const next = [];
    for (const b of now) {
      if (i >= items.length || Math.max(b.w, b.h) < small * 2) {
        done.push(b);
        continue;
      }
      const it = items[i++];
      const across = L.o.even ? b.w > b.h : tall;
      const n = Math.max(1, Math.min(cut(it.v), Math.floor((across ? b.w : b.h) / small)));
      for (let z = 0; z < n; z++) next.push(across ? { x: b.x + (b.w * z) / n, y: b.y, w: b.w / n, h: b.h, it, z } : { x: b.x, y: b.y + (b.h * z) / n, w: b.w, h: b.h / n, it, z });
    }
    now = next;
  }
  const list = [...done, ...now];
  if (i < items.length) L.note = L.lang === 'en' ? `First ${L.fmt(i)} of ${L.fmt(items.length)}` : `Os primeiros ${L.fmt(i)} de ${L.fmt(items.length)}`;
  const line = 1.8 * u * L.o.weight;
  const full = 0.12 + 0.55 * (L.o.tidy ?? 0.4);
  list.forEach((b, z) => {
    if (!b.it) return;
    const q = clamp((b.it.v - lo) / (hi - lo || 1), 0, 1);
    // cor em blocos: quais acendem depende do valor e do lugar, sempre os mesmos
    const lit = luck(Math.round(b.x) * 3 + Math.round(b.y) * 7, 2) + sway(L, (b.x - P.x) / P.w, (b.y - P.y) / P.h) * 2 < full;
    const o = z / list.length;
    const tip = [b.it.name, b.it.part, L.fmt(b.it.v)];
    const air = line / 2;
    L.push({ k: 'rect', x: b.x + air, y: b.y + air, w: Math.max(0.5, b.w - line), h: Math.max(0.5, b.h - line), c: lit ? shade(L, q) : 'quiet', z: lit ? q : 0, solid: true, block: true, from: 'l', o, tip });
  });
  L.scale = { lo: L.fmt(lo), hi: L.fmt(hi) };
}
