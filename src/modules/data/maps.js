// Os mapas do Dataviz: países, estados e pontos de latitude e longitude.
// Nada de mapa-múndi de atlas: a terra estica, sobe, vira letra, fio ou globo.
import { kit, shade, hueAt } from './layouts.js';
import { stitch, sway, luck } from './art.js';
import { blend } from './mix.js';
import { elasticCuts, FIGURES } from '../../core/elastic.js';
import { figAt } from './figs.js';
import { rolesOf } from './frame.js';
import { getGeo, geoReady, gridOf, flatten, frameOfPart, greatCircle, STATES, PARTS } from './geo.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isLat = (n) => /^(lat|latitude|緯度)$/i.test(n.trim());
const isLon = (n) => /^(lon|long|lng|longitude|経度)$/i.test(n.trim());
export const isSpot = (n) => isLat(String(n)) || isLon(String(n));

const read = new WeakMap();
/** Que coluna é lugar, em qual mapa ela cai, e o valor de cada lugar. */
function whereOf(L) {
  if (!read.has(L.table)) read.set(L.table, new Map());
  const kept = read.get(L.table);
  const { map } = L.fo();
  const key = JSON.stringify([map, L.o.area]);
  if (kept.has(key)) return kept.get(key);
  const { cols, rows } = L.table;
  const roles = rolesOf(L.table, map);
  const [la, lo] = [cols.findIndex((c) => c.type === 'num' && isLat(c.name)), cols.findIndex((c) => c.type === 'num' && isLon(c.name))];
  const vals = roles.vals.filter((i) => i !== la && i !== lo);
  let out = null;
  const asked = L.o.area;
  if (la >= 0 && lo >= 0) {
    const pts = new Map();
    rows.forEach((r, i) => {
      const n = roles.name < 0 ? String(i + 1) : String(r[roles.name] ?? '–');
      if (r[la] != null && r[lo] != null && Math.abs(r[la]) <= 90 && Math.abs(r[lo]) <= 360 && !pts.has(n)) pts.set(n, [((((r[lo] + 180) % 360) + 360) % 360) - 180, r[la]]);
    });
    const list = [...pts.values()];
    const inside = (b) => list.every(([x, y]) => x > b[0] - 1 && x < b[2] + 1 && y > b[1] - 1 && y < b[3] + 1);
    const near = STATES.includes(asked) ? asked : asked === 'auto' ? STATES.filter((k) => k !== 'US' && inside(getGeo(k).box)).sort((a, b) => ((q) => q(a) - q(b))((k) => getGeo(k).box[2] - getGeo(k).box[0]))[0] || 'world' : 'world';
    if (list.length) out = { geo: getGeo(near), pts, vals };
  } else {
    // o mapa que reconhece mais nomes ganha; no empate, o que tem menos lugares
    let best = null;
    const texts = [...new Set([map?.name >= 0 ? map.name : -1, roles.name, ...roles.texts])].filter((i) => i >= 0);
    for (const c of texts) for (const k of ['world', ...STATES]) {
      if (STATES.includes(asked) && k !== asked) continue;
      const names = [...new Set(rows.map((r) => String(r[c] ?? '')))];
      const hit = names.filter((n) => getGeo(k).find(n) !== undefined).length;
      const score = hit * 1000 + (hit / names.length) * 500 - getGeo(k).shapes.length + (names.every((n) => n.length < 4) && k === 'world' ? -40 : 0);
      if (hit > 0 && (hit > 1 || names.length === 1) && (!best || score > best.score)) best = { score, col: c, geo: getGeo(k), miss: names.length - hit };
    }
    if (best) out = { geo: best.geo, col: best.col, vals, miss: best.miss };
  }
  kept.set(key, out);
  return out;
}

const flats = new Map();
/** O contorno de cada lugar já no papel, e a conta que leva um ponto pra lá. */
function paperOf(geo, P, proj, part) {
  const key = [geo.key, proj, part, Math.round(P.x), Math.round(P.y), Math.round(P.w), Math.round(P.h)].join();
  if (flats.has(key)) return flats.get(key);
  if (flats.size > 6) flats.clear();
  const mid = (geo.box[1] + geo.box[3]) / 2;
  const go = flatten(geo.key === 'world' ? proj : 'flat', geo.key === 'world' ? (part ? (frameOfPart(part)[1] + frameOfPart(part)[3]) / 2 : 0) : mid);
  const F = part ? frameOfPart(part) : null;
  const ok = ([x, y]) => !F || (x > F[0] && x < F[2] && y > F[1] && y < F[3]);
  const kept = geo.shapes.filter((s) => !F || s.part === PARTS_AT[part] || (part === 'europe' && ['TR', 'CY', 'GE', 'AM', 'AZ', 'RU'].includes(s.id)) || (part === 'asia' && s.id === 'EG')).map((s) => ({ s, rings: s.rings.filter((r) => ok(r[0]) || (F && (ok(s.centre) || s.id === 'RU') && r === s.rings[0])).map((r) => r.map((p) => go(F ? [clamp(p[0], F[0], F[2]), clamp(p[1], F[1], F[3])] : p))) })).filter((x) => x.rings.length);
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  for (const k of kept) for (const r of k.rings) for (const [x, y] of r) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  const k = Math.min(P.w / (x1 - x0), P.h / (y1 - y0));
  const [ox, oy] = [P.x + (P.w - k * (x1 - x0)) / 2 - x0 * k, P.y + (P.h - k * (y1 - y0)) / 2 - y0 * k];
  const at = (p) => ((q) => [ox + q[0] * k, oy + q[1] * k])(go(p));
  const areaOf = (r) => Math.abs(r.reduce((s, [x, y], i) => ((q) => s + (x * q[1] - q[0] * y))(r[(i + 1) % r.length]), 0) / 2);
  const list = kept.map(({ s, rings }) => {
    const p = rings.map((r) => r.map(([x, y]) => [ox + x * k, oy + y * k]));
    return { s, rings: p, areas: p.map(areaOf), at: at(s.centre) };
  });
  const out = { list, at, k, ok, box: { x: ox + x0 * k, y: oy + y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k }, unit: k * RAD };
  flats.set(key, out);
  return out;
}
const PARTS_AT = { africa: 0, asia: 1, europe: 2, north: 3, south: 4, oceania: 5 };

/** Tudo que um mapa precisa: contorno, valores, cor de cada valor. */
function mapOf(L, { round = false } = {}) {
  if (!geoReady()) return void L.no('geo');
  const w = whereOf(L);
  if (!w) return void L.no('where');
  const { map } = L.fo();
  const f = L.frame({ keep: true, sort: 'none', wide: 60, top: 0, map: { ...map, ...(w.col !== undefined && !(map?.name >= 0) && { name: w.col }), vals: w.vals } });
  const r = L.race(f, true);
  const vals = r?.vals || f.series[0].vals;
  let part = w.geo.key === 'world' && PARTS.includes(L.o.area) ? L.o.area : null;
  if (part && !round) {
    // nenhum dado naquele pedaço: volta pro mundo todo
    const only = paperOf(w.geo, L.P, L.o.proj, part);
    const has = new Set(only.list.map((s) => s.s.i));
    if (!f.names.some((n) => (w.pts ? only.ok(w.pts.get(n)) : has.has(w.geo.find(n))))) part = null;
  }
  const G = round ? null : paperOf(w.geo, L.P, L.o.proj, part);
  const shown = G && new Set(G.list.map((s) => s.s.i));
  // quem ficou fora do pedaço escolhido não conta na escala
  const where = f.names.map((n) => (w.pts ? w.pts.get(n) : w.geo.find(n)));
  const inside = where.map((p) => p !== undefined && (w.pts ? !G || G.ok(p) : !shown || shown.has(p)));
  const got = vals.filter((v, i) => v != null && inside[i]);
  const sorted = [...got].sort((a, b) => a - b);
  const [lo, hi] = [sorted[0] ?? 0, sorted.at(-1) ?? 1];
  const rank = new Map();
  sorted.forEach((v, i) => rank.set(v, i));
  const even = L.o.even !== false && rank.size > 2 && !r;
  const tone = (v) => (v == null ? null : even ? rank.get(v) / (sorted.length - 1) : (v - lo) / (hi - lo || 1));
  const big = (v) => (v == null ? 0 : Math.sqrt(Math.max(0, v - Math.min(0, lo)) / (hi - Math.min(0, lo) || 1)));
  const places = f.names.map((n, i) => ({ n, i, v: vals[i], group: f.groups?.[i] || '', q: tone(vals[i]), big: big(vals[i]), shape: w.pts ? null : w.geo.find(n), lonlat: w.pts ? w.pts.get(n) : null })).filter((p) => inside[p.i]);
  if (!places.length) return void L.no('where');
  const byShape = new Map(places.filter((p) => p.shape != null).map((p) => [p.shape, p]));
  if (!w.pts) for (const p of places) p.lonlat = w.geo.at[p.shape].centre;
  const groups = L.o.colorBy === 'group' && f.groupNames.length > 1;
  const color = (p) => (groups ? f.groupNames.indexOf(p.group) : L.o.colorBy === 'one' ? 0 : shade(L, p.q ?? 0));
  if (groups) L.legend = f.groupNames.map((n, i) => ({ name: n, c: i }));
  else if (got.length > 1) L.scale = { lo: L.fmt(lo), hi: L.fmt(hi), cuts: even && L.o.tones === 'steps' ? Array.from({ length: L.ramp.length - 1 }, (_, i) => L.fmt(sorted[Math.floor(((i + 1) / L.ramp.length) * sorted.length)])) : null };
  if (w.miss) L.note = L.lang === 'en' ? `${w.miss} names not found on the map` : `${w.miss} ${w.miss > 1 ? 'nomes que não achei' : 'nome que não achei'} no mapa`;
  if (r) L.note = r.name;
  const name = (p) => (p.shape != null && /^[a-z]{1,3}$/i.test(p.n) ? w.geo.at[p.shape][L.lang === 'en' ? 'en' : 'pt'] : p.n);
  const tip = (p) => [name(p), p.group || (f.series.length > 1 ? r?.name || f.series[0].name : ''), L.fmt(p.v)];
  const order = [...places].sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity));
  return { ...w, G, f, places, byShape, color, tip, name, order, lo, hi, tone, points: !!w.pts };
}
/** Os maiores ganham nome, sem um encostar no outro. */
function nameTop(L, M, spots, { most = L.o.top || 8, both = true } = {}) {
  if (!L.o.values) return;
  const k = kit(L);
  const put = [];
  let n = 0;
  for (const p of M.order) {
    if (n >= most) break;
    const s = spots(p);
    if (!s || p.v == null) continue;
    const t = M.name(p);
    const w = Math.max(k.wide(t, k.T, 700), both ? k.wide(L.fmt(p.v), k.T, 500) : 0);
    const left = s[0] + s[2] + w > L.P.x + L.P.w;
    const x = left ? s[0] - s[2] : s[0] + s[2];
    const box = [left ? x - w : x, s[1] - k.T * 1.2, left ? x : x + w, s[1] + k.T * 1.2];
    if (put.some((b) => box[0] < b[2] + k.T * 0.4 && box[2] > b[0] - k.T * 0.4 && box[1] < b[3] && box[3] > b[1])) continue;
    put.push(box);
    n += 1;
    k.text(x, s[1] - (both ? k.T * 0.08 : -k.T * 0.5), t, { al: left ? 'r' : 'l', b: 'b', w: 700, c: 'fg', halo: true, s: k.T * 0.96 });
    if (both) k.text(x, s[1] + k.T * 0.04, L.fmt(p.v), { al: left ? 'r' : 'l', b: 't', c: 'fg', halo: true, s: k.T * 0.96 });
  }
}

/** Pra cada célula do papel, qual lugar está embaixo: varre os contornos já projetados. */
function inverse(G, geo, nx, ny, s, ox, oy, sy = s) {
  const id = new Int16Array(nx * ny).fill(-1);
  for (const S of G.list) for (const r of S.rings) {
    let [lo, hi] = [1e9, -1e9];
    for (const [, y] of r) (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
    for (let j = Math.max(0, Math.floor((lo - oy) / sy) - 1); j <= Math.min(ny - 1, Math.ceil((hi - oy) / sy)); j++) {
      const y = oy + (j + 0.5) * sy;
      const x = [];
      for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y) x.push(r[b][0] + ((y - r[b][1]) / (r[a][1] - r[b][1])) * (r[a][0] - r[b][0]));
      x.sort((a, b) => a - b);
      for (let i = 0; i + 1 < x.length; i += 2) for (let q = Math.max(0, Math.ceil((x[i] - ox) / s - 0.5)); q <= Math.min(nx - 1, Math.floor((x[i + 1] - ox) / s - 0.5)); q++) id[j * nx + q] = S.s.i;
    }
  }
  const out = [];
  id.forEach((v, i) => v >= 0 && out.push([i % nx, Math.floor(i / nx), v]));
  return out;
}

/** De onde sai cada rota: colunas de → pra, ou do maior lugar pra todos os outros. */
function routesOf(L, M) {
  const { cols, rows } = L.table;
  const roles = rolesOf(L.table, L.fo().map);
  if (!M.points) {
    const texts = roles.texts.filter((c) => rows.filter((r) => M.geo.find(r[c]) !== undefined).length > rows.length * 0.5);
    if (texts.length > 1) {
      const v = M.vals[0];
      return rows.map((r) => ({ a: M.geo.find(r[texts[0]]), b: M.geo.find(r[texts[1]]), v: v === undefined ? 1 : r[v], n: [r[texts[0]], r[texts[1]]] })).filter((l) => l.a !== undefined && l.b !== undefined && l.a !== l.b)
        .map((l) => ({ from: M.geo.at[l.a].centre, to: M.geo.at[l.b].centre, v: l.v, n: l.n }));
    }
  }
  void cols;
  // o centro é quem vale zero (a distância até ele mesmo) ou o maior
  const hub = M.places.find((p) => p.v === 0) || M.order[0];
  return M.places.filter((p) => p !== hub).map((p) => ({ from: hub.lonlat, to: p.lonlat, v: p.v, n: [M.name(hub), M.name(p)], q: p.q }));
}
/** A terra em células: qual lugar está embaixo de cada uma. */
function landOf(M, L, size) {
  const { box } = M.G;
  const [nx, ny] = [Math.max(4, Math.round(box.w / size)), Math.max(4, Math.round(box.h / size))];
  M.G.cells ||= new Map();
  const key = `${nx}x${ny}`;
  if (!M.G.cells.has(key)) {
    if (M.G.cells.size > 5) M.G.cells.clear();
    M.G.cells.set(key, inverse(M.G, M.geo, nx, ny, box.w / nx, box.x, box.y, box.h / ny));
  }
  return { nx, ny, list: M.G.cells.get(key) };
}
/** Com pontos soltos, cada pedaço de terra é do ponto mais perto. */
function ownerOf(M, x, y) {
  let best = [1e9, null];
  for (const p of M.places) {
    p.spot ||= M.G.at(p.lonlat);
    const d = (p.spot[0] - x) ** 2 + (p.spot[1] - y) ** 2;
    if (d < best[0]) best = [d, p];
  }
  return best;
}

// ---- mapa elástico: a terra abre onde tem mais, e fecha onde tem menos ----------------
export function mapelastic(L) {
  const M = mapOf(L);
  if (!M) return;
  const { u } = L;
  const { box } = M.G;
  const size = clamp(L.cell * 1.15, 11 * u, 90 * u);
  const { nx, ny, list } = landOf(M, L, size);
  const [sx, sy] = [box.w / nx, box.h / ny];
  const own = new Map();
  const count = new Map();
  for (const [i, j, id] of list) {
    const p = M.points ? ownerOf(M, box.x + (i + 0.5) * sx, box.y + (j + 0.5) * sy)[1] : M.byShape.get(id);
    own.set(j * nx + i, p || null);
    if (p) count.set(p, (count.get(p) || 0) + 1);
  }
  // quanto pesa cada coluna e cada linha: o valor do lugar repartido na área dele
  const [wx, wy] = [new Array(nx).fill(0), new Array(ny).fill(0)];
  for (const [i, j] of list) {
    const p = own.get(j * nx + i);
    if (p) ((v) => ((wx[i] += v), (wy[j] += v)))(p.big ** 1.4 / count.get(p) ** 0.8);
  }
  const soft = (l) => l.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((a, d) => a + (l[clamp(i + d, 0, l.length - 1)] || 0) * [4, 3, 2, 1][Math.abs(d) ? 4 - Math.abs(d) - 1 + 1 : 0] * 0.1, 0));
  const heavy = (l) => ((q, m) => q.map((v) => 1 + 3.4 * (L.o.pull ?? 1) * (v / m) ** 1.1))(soft(l), Math.max(...soft(l)) || 1);
  const how = { move: L.o.stretch === 'focus' ? 'breathe' : L.o.stretch, least: 0.22 };
  const force = L.t == null ? 0 : 0.2 * (L.o.force ?? 1);
  const xs = elasticCuts(nx, L.t, { ...how, seed: 3, force, weights: heavy(wx) });
  const ys = elasticCuts(ny, L.t, { ...how, seed: 8, force, weights: heavy(wy) });
  // solta do molde: a peça ocupa a área inteira
  const A = L.P;
  const k = Math.min(A.w / box.w, A.h / box.h, 1);
  const B = { w: Math.min(A.w, box.w * k * 1.4), h: Math.min(A.h, box.h * k * 1.75) };
  (B.x = A.x + (A.w - B.w) / 2), (B.y = A.y + (A.h - B.h) / 2);
  const X = (i) => B.x + xs[i] * B.w;
  const Y = (j) => B.y + ys[j] * B.h;
  if (L.o.ground !== false) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!own.has(j * nx + i)) {
    const [w, h] = [X(i + 1) - X(i), Y(j + 1) - Y(j)];
    L.push({ k: 'dot', x: X(i) + w / 2, y: Y(j) + h / 2, r: Math.max(0.7 * u, Math.min(w, h) * 0.09), c: 'quiet', solid: true, o: 0 });
  }
  // células vizinhas do mesmo lugar viram uma peça maior
  const done = new Set();
  const spots = new Map();
  for (const [i, j] of [...list].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const at = j * nx + i;
    if (done.has(at)) continue;
    const p = own.get(at);
    const want = 1 + Math.floor(luck(at, 5) * 3.2);
    const free = (a, b) => a < nx && b < ny && own.has(b * nx + a) && own.get(b * nx + a) === p && !done.has(b * nx + a);
    let n = 1;
    while (n < want && Array.from({ length: n + 1 }, (_, z) => free(i + n, j + z) && free(i + z, j + n)).every(Boolean)) n++;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) done.add((j + b) * nx + i + a);
    const [x, y, w, h] = [X(i), Y(j), X(i + n) - X(i), Y(j + n) - Y(j)];
    const o = i / nx;
    if (!p || p.v == null) {
      L.push({ k: 'fig', kind: 'oval', x, y, w, h, v: 0.2, c: 'quiet', g: null, o });
      continue;
    }
    const q = clamp(p.q + sway(L, i / nx, j / ny), 0, 1);
    const c = M.color(p);
    const z = Math.floor(luck(p.i, 7) * 4);
    const ramp = L.ramp;
    const g = z === 0 ? 'bg' : ramp[(Math.min(ramp.length - 1, Math.floor(q * ramp.length)) + 1 + (z % Math.max(1, ramp.length - 1))) % ramp.length];
    const set = FIGURES[Math.floor(luck(p.i, 2 + (L.o.order || 0)) * FIGURES.length)];
    const fig = figAt(L, { r: j, c: i, q: p.q ?? 0, seed: 2 + (L.o.order || 0), usual: () => (n > 1 || luck(at, 4) < 0.55 ? set : ['oval', 'full', 'ring'][at % 3]) });
    L.push({ k: 'fig', ...fig, x, y, w, h, v: q, t: L.t == null ? 0 : L.t + luck(at, 9), c: M.color(p), c2: g, g, o, z: q, tip: M.tip(p), block: true });
    void c;
    const s = spots.get(p) || spots.set(p, [0, 0, 0, 0]).get(p);
    ((s[0] += (x + w / 2) * w * h), (s[1] += (y + h / 2) * w * h), (s[2] += w * h));
  }
  nameTop(L, M, (p) => ((s) => s && [s[0] / s[2], s[1] / s[2], 0])(spots.get(p)), { most: L.o.top || 9 });
}

// ---- maquete: o mapa deitado, e o valor sobe da terra ---------------------------------
export function mapscene(L, how = 'towers') {
  const M = mapOf(L);
  if (!M) return;
  const { u, P } = L;
  const { box } = M.G;
  const turn = (L.o.spin || 0) * RAD;
  const lean = clamp(L.o.lean ?? 40, 12, 88) * RAD;
  const [ca, sa, sl, cl] = [Math.cos(turn), Math.sin(turn), Math.sin(lean), Math.cos(lean)];
  const [mx, my] = [box.x + box.w / 2, box.y + box.h / 2];
  const raw = (x, y, z = 0) => [(x - mx) * ca - (y - my) * sa, ((x - mx) * sa + (y - my) * ca) * sl - z * cl];
  const corners = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]].map((p) => raw(...p));
  const [wide, deep] = [0, 1].map((a) => Math.max(...corners.map((c) => c[a])) - Math.min(...corners.map((c) => c[a])));
  const tall = Math.min(P.h * 0.5, box.w * 0.24) * (L.o.tall ?? 1);
  const up = Math.min(tall * cl, P.h * 0.62);
  // a maquete sangra um pouco dos lados: assim ela enche a peça
  const s = Math.min((P.w * 1.03) / wide, (P.h - up * 0.72) / deep);
  const free = Math.max(0, P.h - deep * s - up * 0.72);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h - (deep * s) / 2 - free * 0.45];
  const go = (x, y, z = 0) => ((p) => [cx + p[0] * s, cy + p[1] * s])(raw(x, y, z / s));
  const hex = (c) => (typeof c === 'number' ? L.colors[((c % L.colors.length) + L.colors.length) % L.colors.length] : c);
  const { nx, ny, list } = landOf(M, L, Math.max(L.cell * 0.42, box.w / 190));
  const [sx, sy] = [box.w / nx, box.h / ny];
  // chão: linhas de coordenada e a terra em pontos
  const line = (a, b, see = 0.5) => L.push({ k: 'line', p: [go(...a), go(...b)], w: 1.1 * u, c: 'grid', see, flat: true, o: 0 });
  if (L.o.axis) {
    for (let i = 0; i <= 12; i++) line([box.x + (i / 12) * box.w, box.y], [box.x + (i / 12) * box.w, box.y + box.h]);
    for (let j = 0; j <= 6; j++) line([box.x, box.y + (j / 6) * box.h], [box.x + box.w, box.y + (j / 6) * box.h]);
    const t = 16 * u;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const [x, y] = go(box.x + a * box.w, box.y + b * box.h);
      L.push({ k: 'line', p: [[x - t * 0.6, y], [x + t * 0.6, y]], w: 2 * u, c: 'fg', o: 0 }, L.push({ k: 'line', p: [[x, y - t * 0.6], [x, y + t * 0.6]], w: 2 * u, c: 'fg', o: 0 }));
    }
  }
  const reach = Math.min(box.w, box.h) * 0.2;
  for (const [i, j, id] of list) {
    const [x, y] = [box.x + (i + 0.5) * sx, box.y + (j + 0.5) * sy];
    let [p, q] = [M.byShape.get(id), M.byShape.get(id)?.q];
    if (M.points) ((o) => ((p = o[1]), (q = o[0] < reach * reach ? (1 - Math.sqrt(o[0]) / reach) * (0.4 + 0.6 * p.big) : null)))(ownerOf(M, x, y));
    const wave = q == null ? 0 : sway(L, i / nx, j / ny);
    const [a, b] = go(x, y, q == null ? 0 : Math.max(0, wave) * 90 * u);
    const r = sx * s * (q == null ? 0.2 : 0.24 + 0.2 * q);
    L.push({ k: 'dot', x: a, y: b, r, c: q == null ? 'soft' : hueAt(L, Math.round(clamp(q + wave, 0, 1) * 24) / 24), see: q == null ? 0.35 : 0.85, solid: true, o: i / nx, tip: p && q != null ? M.tip(p) : null });
  }
  const spots = new Map();
  if (how === 'towers') {
    const n = M.places.length;
    const w = clamp(Math.sqrt((box.w * box.h) / Math.max(8, n)) * 0.17, 2.4 * u, box.w * 0.024) * L.o.weight * s;
    const all = M.places.filter((p) => p.v != null).map((p) => ((q) => ({ p, q, b: go(...q) }))(M.G.at(p.lonlat))).sort((a, b) => a.b[1] - b.b[1]);
    for (const { p, q, b } of all) {
      const part = clamp((p.v - Math.min(0, M.lo)) / (M.hi - Math.min(0, M.lo) || 1), 0, 1) ** (0.55 / (L.o.colorCurve || 1));
      const h = up * part * (1 + sway(L, b[0] / L.W, b[1] / L.H) * 1.6) + 3 * u;
      const top = go(...q, h / cl);
      const c = hex(M.color(p));
      const flat = w * sl * 0.58;
      const o = clamp((b[0] - P.x) / P.w, 0, 1);
      const tip = M.tip(p);
      // três faces: esquerda na sombra, direita na luz, topo aceso
      if (n < 900) L.push({ k: 'soft', x: b[0], y: b[1], r: w * 3.4 * (L.o.glow ?? 1) * (0.5 + part), c, see: 0.4, lit: true, o });
      const face = (x0, x1, dark) => L.push({ k: 'poly', p: [[b[0] + x0, b[1]], [b[0] + x1, b[1] + (x0 ? flat : 0) - (x1 ? 0 : 0)], [top[0] + x1, top[1] + (x0 ? flat : 0)], [top[0] + x0, top[1] + (x0 ? 0 : flat)]].map((v, i) => (x0 === 0 && i === 0 ? [b[0], b[1] + flat] : v)), c: dark, solid: true, o, tip, see: 0.96 });
      face(-w, 0, blend(c, L.o.back0 || '#000000', 0.5));
      face(0, w, blend(c, '#000000', 0.2));
      L.push({ k: 'poly', p: [[top[0] - w, top[1]], [top[0], top[1] - flat], [top[0] + w, top[1]], [top[0], top[1] + flat]], c: blend(c, '#ffffff', 0.28), solid: true, o, tip, z: p.q });
      spots.set(p, [top[0], top[1] - k0(L) * 0.9, w + 5 * u]);
    }
  } else {
    const all = routesOf(L, M).sort((a, b) => (a.v ?? 0) - (b.v ?? 0)).slice(-(L.o.top || 500));
    const top = Math.max(...all.map((l) => l.v || 0)) || 1;
    const w = 3.4 * u * L.o.weight * (all.length > 120 ? 0.45 : all.length > 40 ? 0.7 : 1);
    all.forEach((l, i) => {
      const [a, b] = [M.G.at(l.from), M.G.at(l.to)];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) / box.w;
      const q = l.q ?? (l.v || 0) / top;
      const c = shade(L, q);
      const p = Array.from({ length: 41 }, (_, z) => ((t) => go(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (up / cl) * (0.25 + 1.15 * d) * (L.o.bend ?? 1) * 4 * t * (1 - t)))(z / 40));
      const tip = [l.n.join(L.lang === 'en' ? ' to ' : ' até '), '', L.fmt(l.v)];
      // a sombra do voo no chão, e a linha em cima
      L.push({ k: 'line', p: [go(...a), go(...b)], w: w * 0.5, c: 'fg', see: 0.14, o: i / all.length });
      L.push({ k: 'line', p, w: w * 3.4 * (L.o.glow ?? 1), c, see: 0.13, lit: true, o: i / all.length });
      L.push({ k: 'line', p, w, c: L.ramp[0], c2: c, see0: 0.5, see1: 1, from: 'l', o: i / all.length, z: q, tip });
      const n = all.length > 160 ? 1 : 2;
      for (let z = 0; z < n; z++) {
        const t = L.t == null ? 0.35 + 0.5 * luck(i, z) : (((L.t * (1 + (i % 2)) + luck(i, 3) + z / n) % 1) + 1) % 1;
        const at = p[Math.round(t * 40)];
        L.push({ k: 'dot', x: at[0], y: at[1], r: w * 1.3, c: 'fg', solid: true, o: 1 });
      }
      const [x, y] = go(...b);
      const r = w * 2.6;
      L.push({ k: 'line', p: Array.from({ length: 25 }, (_, z) => [x + r * 1.7 * Math.cos((z / 24) * TAU), y + r * 1.7 * sl * Math.sin((z / 24) * TAU)]), w: 1.6 * u, c, o: i / all.length });
      L.push({ k: 'dot', x, y, r: r * 0.6, c, solid: true, o: i / all.length, tip });
      spots.set(l.n[1], [x, y, r * 1.7 + 6 * u]);
      spots.set(l.n[0], [...go(...a), 14 * u]);
    });
  }
  nameTop(L, M, (p) => spots.get(how === 'towers' ? p : M.name(p)), { most: L.o.top || (how === 'towers' ? 9 : 16) });
}
/** A cor mais viva do tema: é ela que faz a luz. */
const lively = (L) => [...L.colors].sort((a, b) => ((q) => q(b) - q(a))((h) => ((c) => Math.max(...c) - Math.min(...c))([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))))[0];
const k0 = (L) => 21 * L.u * L.o.textSize;

// ---- bolas: cada lugar é um alvo do tamanho do valor, em cima da terra riscada ---------
export function mapbubbles(L) {
  const M = mapOf(L);
  if (!M) return;
  const { u, P } = L;
  const { box } = M.G;
  // a terra é uma trama fina de riscos
  const { nx, ny, list } = landOf(M, L, clamp(L.cell * 0.5, 6 * u, 40 * u));
  const [sx, sy] = [box.w / nx, box.h / ny];
  let run = null;
  const flush = () => run && L.push({ k: 'line', p: [[run[0], run[2]], [run[1], run[2]]], w: Math.max(1.4 * u, sy * 0.2), c: 'fg', see: 0.22, flat: true, o: 0 });
  for (const [i, j] of [...list].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const [x, y] = [box.x + i * sx, box.y + (j + 0.5) * sy];
    if (run && Math.abs(run[2] - y) < 0.01 && Math.abs(run[1] - x) < 0.01) run[1] = x + sx;
    else flush(), (run = [x, x + sx, y]);
  }
  flush();
  const most = Math.min(P.w, P.h) * 0.12 * (L.o.weight ?? 1);
  const kinds = ['target', 'ring', 'eye', 'moon', 'oval'];
  for (const p of M.order) {
    if (p.v == null) continue;
    const [x, y] = M.G.at(p.lonlat);
    const r = Math.max(2.6 * u, most * p.big * (1 + sway(L, x / L.W, y / L.H) * 0.9));
    const c = M.color(p);
    if (M.places.length < 700) L.push({ k: 'soft', x, y, r: r * (1.5 + 0.6 * (L.o.glow ?? 1)), c, see: 0.36 * Math.min(1.6, L.o.glow ?? 1), lit: true, o: 0.2 });
    const n = typeof c === 'number' ? c : Math.floor((p.q ?? 0) * 0.999 * L.ramp.length);
    if (r < 7 * u) L.push({ k: 'dot', x, y, r, c, solid: true, o: 1 - (p.q ?? 0), z: p.q, tip: M.tip(p), hit: 6 * u });
    else {
      L.push({ k: 'dot', x, y, r: r * 1.04, c: 'bg', solid: true, o: 1 - (p.q ?? 0), tip: M.tip(p), hit: 4 * u });
      L.push({ k: 'fig', ...figAt(L, { r: p.i, c: n, q: p.q ?? 0, seed: 2 + (L.o.order || 0), usual: () => kinds[(n + (L.o.order || 0)) % kinds.length] }), x: x - r, y: y - r, w: r * 2, h: r * 2, v: p.big, t: L.t == null ? 0 : L.t + luck(p.i, 4), c, c2: 'bg', g: null, o: 1 - (p.q ?? 0), z: p.q, tip: M.tip(p) });
    }
  }
  nameTop(L, M, (p) => [...M.G.at(p.lonlat), Math.max(2.4 * u, most * p.big) + 7 * u]);
}

// ---- mapa de letras: cada lugar é escrito com o próprio nome ---------------------------
export function mapletters(L) {
  const M = mapOf(L);
  if (!M) return;
  const { u } = L;
  const { box } = M.G;
  const { nx, ny, list } = landOf(M, L, clamp(L.cell * 0.92, 9 * u, 80 * u));
  const [sx, sy] = [box.w / nx, box.h / ny];
  for (const s of M.G.list) ((p) => p && s.rings.forEach((r, i) => i < 6 && L.push({ k: 'poly', p: r, c: M.color(p), solid: true, see: 0.12, o: 0, tip: M.tip(p), at: s.at })))(M.byShape.get(s.s.i));
  const at = new Map();
  for (const [i, j, id] of [...list].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const p = M.points ? ownerOf(M, box.x + i * sx, box.y + j * sy)[1] : M.byShape.get(id);
    const [x, y] = [box.x + (i + 0.5) * sx, box.y + (j + 0.5) * sy];
    if (!p || p.v == null) {
      L.push({ k: 'dot', x, y, r: sx * 0.1, c: 'soft', see: 0.4, solid: true, o: 0 });
      continue;
    }
    const t = [...M.name(p).replace(/\s+/g, '')];
    const n = at.get(p) || 0;
    at.set(p, n + 1);
    const q = clamp((p.q ?? 0) + sway(L, i / nx, j / ny) * 1.6, 0, 1);
    L.push({ k: 'text', x, y, t: t[n % t.length], s: Math.min(sx, sy) * (0.72 + 0.62 * q), w: q > 0.45 ? 700 : 500, al: 'c', b: 'm', c: hueAt(L, Math.round((0.12 + 0.88 * q) * 24) / 24), o: i / nx, art: true });
  }
}

// ---- fios: o mapa varrido por linhas que pulam onde tem dado -------------------------
export function maplines(L) {
  const M = mapOf(L);
  if (!M) return;
  const { u } = L;
  const { box } = M.G;
  const n = clamp(Math.round(box.h / (L.cell * 0.5)), 12, 130);
  const m = clamp(Math.round(box.w / (4.2 * u)), 60, 420);
  const [dx, dy] = [box.w / m, box.h / n];
  const key = `f${n}x${m}`;
  M.G.cells ||= new Map();
  if (!M.G.cells.has(key)) {
    const on = new Int16Array(m * n).fill(-1);
    const s = [dx, dy];
    for (const S of M.G.list) for (const r of S.rings) {
      let [lo, hi] = [1e9, -1e9];
      for (const [, y] of r) (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
      for (let j = Math.max(0, Math.floor((lo - box.y) / s[1]) - 1); j <= Math.min(n - 1, Math.ceil((hi - box.y) / s[1])); j++) {
        const y = box.y + (j + 0.5) * s[1];
        const x = [];
        for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y) x.push(r[b][0] + ((y - r[b][1]) / (r[a][1] - r[b][1])) * (r[a][0] - r[b][0]));
        x.sort((a, b) => a - b);
        for (let i = 0; i + 1 < x.length; i += 2) for (let q = Math.max(0, Math.ceil((x[i] - box.x) / s[0] - 0.5)); q <= Math.min(m - 1, Math.floor((x[i + 1] - box.x) / s[0] - 0.5)); q++) on[j * m + q] = S.s.i;
      }
    }
    M.G.cells.set(key, on);
  }
  const on = M.G.cells.get(key);
  // a altura: cada lugar é um morro no meio dele
  const hills = M.places.filter((p) => p.v != null).map((p) => {
    const s = p.shape != null ? M.G.list.find((x) => x.s.i === p.shape) : null;
    const wide = s ? Math.sqrt(s.areas[0]) * 0.42 : Math.min(box.w, box.h) * 0.035;
    return { p, at: M.G.at(p.lonlat), r: clamp(wide, 9 * u, box.h * 0.12) };
  });
  const tall = box.h * 0.17 * (L.o.tall ?? 1);
  const H = new Float32Array(m * n);
  for (const h of hills) {
    const R = h.r * 2.4;
    for (let j = Math.max(0, Math.floor((h.at[1] - R - box.y) / dy)); j <= Math.min(n - 1, (h.at[1] + R - box.y) / dy); j++) for (let i = Math.max(0, Math.floor((h.at[0] - R - box.x) / dx)); i <= Math.min(m - 1, (h.at[0] + R - box.x) / dx); i++) {
      const d2 = ((box.x + (i + 0.5) * dx - h.at[0]) ** 2 + (box.y + (j + 0.5) * dy - h.at[1]) ** 2) / (h.r * h.r);
      H[j * m + i] = Math.max(H[j * m + i], Math.exp(-d2) * h.p.big);
    }
  }
  const w = 2.9 * u * L.o.weight;
  for (let j = 0; j < n; j++) {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const p = run.map((q) => q.p);
        const y = box.y + (j + 0.5) * dy;
        L.push({ k: 'poly', p: [...p, [p.at(-1)[0], y + dy * 0.6], [p[0][0], y + dy * 0.6]], c: 'bg', solid: true, veil: true, o: j / n });
        let a = 0;
        for (let i = 1; i < run.length; i++) if (i === run.length - 1 || run[i].c !== run[a].c) L.push({ k: 'line', p: p.slice(a, i + 1), w, c: run[a].c, o: j / n, z: run[a].h, tip: run[a].tip, hit: 6 * u }), (a = i);
      }
      run = [];
    };
    for (let i = 0; i < m; i++) {
      const id = on[j * m + i];
      if (id < 0) {
        flush();
        continue;
      }
      const h = H[j * m + i];
      const lift = h * (1 + sway(L, i / m, j / n) * 2.4) + (L.t == null ? 0 : 0.012 * Math.sin(TAU * (L.t * 2 + i / 22 + j / 9)));
      const pl = M.byShape.get(id);
      run.push({ h, p: [box.x + (i + 0.5) * dx, box.y + (j + 0.5) * dy - Math.max(0, lift) * tall], c: h < 0.03 && !pl ? 'grid' : hueAt(L, Math.round(clamp(0.08 + h * 1.05, 0, 1) * 24) / 24), tip: pl ? M.tip(pl) : null });
    }
    flush();
  }
  nameTop(L, M, (p) => ((q) => [q[0], q[1] - p.big * tall * 0.9, 6 * u])(M.G.at(p.lonlat)));
}

// ---- globo --------------------------------------------------------------------------
export function mapglobe(L) {
  const M = mapOf(L, { round: true });
  if (!M) return;
  const { u, P } = L;
  const grid = gridOf(getGeo('world'));
  const kind = L.o.globe || 'dots';
  const spikes = kind === 'spikes' || kind === 'routes';
  const R = (Math.min(P.w, P.h) / 2) * (kind === 'fill' || kind === 'dots' ? 0.96 : 0.8);
  const [cx, cy] = [P.x + P.w / 2, P.y + P.h / 2];
  const turn = ((L.o.spin ?? 0) + (L.t == null ? 0 : 360 * L.t)) * RAD;
  const lean = (L.o.lean ?? 18) * RAD;
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  /** x, y e se está de frente (z > 0). up: quanto sai do chão, em raios. */
  const go = ([lon, lat], up = 0) => {
    const [a, b] = [lon * RAD + turn, lat * RAD];
    const [x, y, z] = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
    const [Y, Z] = [y * cl - z * sl, y * sl + z * cl];
    const k = R * (1 + up);
    return [cx + x * k, cy - Y * k, Z];
  };
  const world = getGeo('world');
  const c0 = lively(L);
  L.push({ k: 'soft', x: cx, y: cy, r: R * (1.1 + 0.22 * (L.o.glow ?? 1)), c: c0, see: 0.3 * Math.min(2, L.o.glow ?? 1), lit: true, o: 0 });
  L.push({ k: 'dot', x: cx, y: cy, r: R, c: 'bg', solid: true, o: 0 });
  L.push({ k: 'dot', x: cx, y: cy, r: R, c: 'quiet', see: 0.55, solid: true, o: 0 });
  // paralelos e meridianos
  if (L.o.axis) {
    const wire = (pts) => {
      let run = [];
      const flush = () => (run.length > 1 && L.push({ k: 'line', p: run, w: 1.1 * u, c: 'grid', o: 0 }), (run = []));
      for (const q of pts) {
        const p = go(q);
        p[2] > 0 ? run.push([p[0], p[1]]) : flush();
      }
      flush();
    };
    for (let lon = -180; lon < 180; lon += 30) wire(Array.from({ length: 41 }, (_, i) => [lon, -80 + i * 4]));
    for (let lat = -60; lat <= 60; lat += 30) wire(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]));
  }
  if (kind === 'fill') {
    for (const s of world.shapes) {
      const p = !M.points && M.geo.key === 'world' ? M.byShape.get(s.i) : null;
      s.rings.forEach((r, i) => {
        if (i > 14) return;
        let front = 0;
        const pts = r.map((q) => {
          const [x, y, z] = go(q);
          if (z > 0) return (front += 1), [x, y];
          // atrás do globo: encosta na beirada
          const d = Math.hypot(x - cx, y - cy) || 1;
          return [cx + ((x - cx) / d) * R, cy + ((y - cy) / d) * R];
        });
        if (!front) return;
        const at = go(s.centre);
        L.push({ k: 'poly', p: pts, c: p ? M.color(p) : 'quiet', solid: !p, o: 0.3, tip: p ? M.tip(p) : null, at: [at[0], at[1]], edge2: true });
        L.push({ k: 'line', p: [...pts, pts[0]], w: 1.2 * u * L.o.weight, c: 'bg', o: 0.3 });
      });
    }
  } else {
    // pontos espalhados por igual na bola, só onde tem terra
    const n = clamp(Math.round(((4 * Math.PI * R * R) / (L.cell * L.cell)) * 1.9), 900, 24000);
    const G = globeDots(n, grid);
    const s = Math.sqrt((4 * Math.PI * R * R) / n);
    for (const [lon, lat, id] of G) {
      const [x, y, z] = go([lon, lat]);
      if (z < 0.02) continue;
      const p = !M.points && M.geo.key === 'world' ? M.byShape.get(id) : null;
      const k = s * (0.5 + 0.42 * z);
      const box = { x: x - k / 2, y: y - k / 2, w: k, h: k };
      if (p && p.q != null && kind === 'dots') stitch(L, clamp(p.q + sway(L, lon / 360 + 0.5, 0.5 - lat / 180), 0, 1), box, { ground: false, tip: M.tip(p), o: 0.5 - z / 2 });
      else L.push({ k: 'glyph', ...box, kind: 'dot', c: 'soft', g: null, size: 0.7, see: 0.5, o: 0.5 - z / 2 });
    }
  }
  const spots = new Map();
  if (spikes || M.points) {
    const list = [...M.places].map((p) => ({ p, z: go(p.lonlat)[2] })).sort((a, b) => a.z - b.z);
    const w = 7 * u * L.o.weight * (list.length > 300 ? 0.45 : list.length > 90 ? 0.7 : 1);
    if (kind !== 'routes') for (const { p, z } of list) {
      if (z < -0.12 || p.v == null) continue;
      const a = go(p.lonlat);
      const b = go(p.lonlat, 0.3 * (L.o.tall ?? 1) * clamp(p.big, 0.05, 1));
      const c = M.color(p);
      if (z > -0.02) L.push({ k: 'line', p: [[a[0], a[1]], [b[0], b[1]]], w, c, c2: c, see0: 0.15, see1: 1, flat: true, o: 0.6, z: p.q, tip: M.tip(p) }), L.push({ k: 'dot', x: b[0], y: b[1], r: w * 0.9, c, solid: true, o: 0.7, tip: M.tip(p), hit: 7 * u });
      if (z > 0.25) spots.set(p, [b[0], b[1], 8 * u]);
    }
    else {
      const all = routesOf(L, M).sort((x, y) => (y.v ?? 0) - (x.v ?? 0)).slice(0, L.o.top || 160);
      const top = Math.max(...all.map((l) => l.v || 0)) || 1;
      all.forEach((l, i) => {
        const q = l.q ?? (l.v || 0) / top;
        const c = shade(L, q);
        const path = greatCircle(l.from, l.to, 36);
        const far = Math.min(1, Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]) / 120);
        const pts = path.map((g, k) => go(g, 0.2 * (L.o.tall ?? 1) * far * Math.sin((Math.PI * k) / 36)));
        let run = [];
        const flush = () => (run.length > 1 && L.push({ k: 'line', p: run, w: w * 0.62, c, see: 0.92, o: 0.6, tip: [l.n.join(L.lang === 'en' ? ' to ' : ' até '), '', L.fmt(l.v)] }), (run = []));
        for (const p of pts) p[2] > 0 || Math.hypot(p[0] - cx, p[1] - cy) > R ? run.push([p[0], p[1]]) : flush();
        flush();
        const p = pts[Math.round(((((L.t ?? 0.4) * 2 + luck(i, 2)) % 1) + 1) % 1 * 36)];
        if (p[2] > 0) L.push({ k: 'soft', x: p[0], y: p[1], r: w * 3.4 * (L.o.glow ?? 1), c, see: 0.8, lit: true, o: 1 }), L.push({ k: 'dot', x: p[0], y: p[1], r: w * 0.7, c: 'fg', solid: true, o: 1 });
        const e = go(l.to);
        if (e[2] > 0) L.push({ k: 'dot', x: e[0], y: e[1], r: w * 0.8, c, solid: true, o: 0.6 });
      });
      for (const p of M.places) ((a) => a[2] > 0.3 && spots.set(p, [a[0], a[1], 7 * u]))(go(p.lonlat));
    }
  } else for (const p of M.places) ((a) => a[2] > 0.35 && spots.set(p, [a[0], a[1], 5 * u]))(go(p.lonlat));
  // rodando, os nomes pulariam de um lugar pro outro: só ficam com a peça parada
  if (L.t == null || spikes) nameTop(L, M, (p) => spots.get(p), { most: L.o.top || 6 });
}
let kept = null;
function globeDots(n, grid) {
  if (kept?.n === n) return kept.list;
  const list = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const lat = Math.asin(y) / RAD;
    const lon = ((i * 137.50776405) % 360) - 180;
    const id = grid.at(lon, lat);
    if (id >= 0) list.push([lon, lat, id]);
  }
  kept = { n, list };
  return list;
}
