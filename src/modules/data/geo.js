// Os mapas: contorno dos países e dos estados, e quem é quem pelo nome.
// Natural Earth, domínio público. Só é baixado por quem escolhe um mapa.
import { ASSET_VERSIONS } from '../../generated/asset-versions.js';

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const plain = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'e').replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]/g, '');
/** Países com estados prontos, e o mundo em pedaços. */
export const STATES = ['BR', 'US', 'CA', 'AU', 'IN', 'CN', 'ID', 'ZA', 'RU'];
export const PARTS = ['africa', 'asia', 'europe', 'north', 'south', 'oceania'];
// de onde até onde cada pedaço vai: [oeste, sul, leste, norte]
const FRAME = { africa: [-20, -36, 53, 38], asia: [25, -12, 150, 78], europe: [-25, 34, 46, 71.6], north: [-170, 6, -50, 84], south: [-93, -57, -33, 14], oceania: [110, -50, 180, 12] };
export const PROJECTIONS = ['natural', 'equal', 'flat', 'mercator'];
const ALIAS = 'eua:US,usa:US,estadosunidos:US,estadosunidosdaamerica:US,unitedstatesofamerica:US,america:US,uk:GB,reinounido:GB,inglaterra:GB,england:GB,greatbritain:GB,holanda:NL,holland:NL,paisesbaixos:NL,coreia:KR,coreiadosul:KR,korea:KR,southkorea:KR,republicofkorea:KR,coreiadonorte:KP,northkorea:KP,russia:RU,russianfederation:RU,tchequia:CZ,czechrepublic:CZ,republicatcheca:CZ,birmania:MM,burma:MM,mianmar:MM,costadomarfim:CI,ivorycoast:CI,suazilandia:SZ,swaziland:SZ,essuatini:SZ,macedonia:MK,macedoniadonorte:MK,vaticano:VA,vatican:VA,congo:CG,republicadocongo:CG,rdcongo:CD,drc:CD,drcongo:CD,republicademocraticadocongo:CD,congokinshasa:CD,emirados:AE,emiradosarabes:AE,emiradosarabesunidos:AE,uae:AE,ira:IR,iran:IR,siria:SY,syria:SY,laos:LA,vietna:VN,vietnam:VN,vietname:VN,taiwan:TW,hongkong:HK,venezuela:VE,bolivia:BO,tanzania:TZ,moldavia:MD,moldova:MD,palestina:PS,palestine:PS,turkiye:TR,turquia:TR,turkey:TR,caboverde:CV,capeverde:CV,timorleste:TL,easttimor:TL,brunei:BN,quirguistao:KG,cazaquistao:KZ,uzbequistao:UZ,tajiquistao:TJ,turcomenistao:TM,barem:BH,bahrein:BH,catar:QA,qatar:QA,quenia:KE,zimbabue:ZW,zambia:ZM,madagascar:MG,madagascar:MG,nigeria:NG,niger:NE,groenlandia:GL,greenland:GL,romenia:RO,polonia:PL,irlanda:IE,eslovenia:SI,eslovaquia:SK,letonia:LV,estonia:EE,lituania:LT';

const had = new Map(); // nome do arquivo → promessa
const ready = new Map(); // 'world' ou código → mapa pronto
async function file(name) {
  if (!had.has(name)) {
    const url = new URL(`./geo-${name}.json`, import.meta.url);
    const v = ASSET_VERSIONS[url.pathname];
    if (v) url.searchParams.set('v', v);
    had.set(name, fetch(url).then((r) => {
      if (!r.ok) throw new Error('mapa ' + r.status);
      return r.json();
    }).catch((err) => {
      had.delete(name);
      throw err;
    }));
  }
  return had.get(name);
}

/** Do arquivo compacto pra pontos de longitude e latitude. */
function open(raw, key) {
  const arcs = raw.arcs.map((t) => {
    const v = t.split(' ').map(Number);
    let [x, y] = [0, 0];
    const out = [];
    for (let i = 0; i < v.length; i += 2) out.push([(x += v[i]) / raw.q, (y += v[i + 1]) / raw.q]);
    return out;
  });
  const move = (r) => {
    // o Alasca e o Havaí cabem embaixo do mapa, e a Rússia não se parte em duas
    if (key === 'RU') return r.map(([x, y]) => [x < -100 ? x + 360 : x, y]);
    return r;
  };
  const shapes = raw.shapes.map(([id, code, pt, en, alt, part, rings], i) => {
    let list = rings.map((r) => {
      const p = [];
      for (const a of r) {
        const l = a < 0 ? [...arcs[~a]].reverse() : arcs[a];
        for (let k = p.length ? 1 : 0; k < l.length; k++) p.push(l[k]);
      }
      p.pop();
      return p;
    }).filter((p) => p.length > 2);
    // ilha menor que o traço do mapa: fica no código, sem contorno
    if (!list.length) return null;
    list = list.map(move);
    if (key === 'US' && id === 'AK') list = list.map((r) => r.map(([x, y]) => [-121 + ((x > 0 ? x - 360 : x) + 152) * 0.3, 27.6 + (y - 64) * 0.46]));
    if (key === 'US' && id === 'HI') list = list.map((r) => r.map(([x, y]) => [-107.5 + (x + 157.5), 26.2 + (y - 20.5)]));
    const area = (r) => Math.abs(r.reduce((s, [x, y], k) => ((q) => s + (x * q[1] - q[0] * y))(r[(k + 1) % r.length]), 0) / 2) * Math.cos(r[0][1] * RAD);
    const parts = list.map((r) => ({ r, a: area(r) })).sort((a, b) => b.a - a.a);
    return { i, id, code, pt, en, part, rings: parts.map((x) => x.r), centre: middle(parts[0].r) };
  });
  const find = new Map();
  raw.shapes.forEach(([id, code, pt, en, alt], i) => {
    if (!shapes[i]) return;
    for (const n of [...alt.split('|'), en, pt, code, id]) if (n && plain(n)) find.set(plain(n), i);
  });
  if (key === 'world') {
    // o nome que o navegador dá a cada código, nas duas línguas
    for (const l of ['pt-BR', 'pt-PT', 'en', 'ja']) try {
      const say = new Intl.DisplayNames([l], { type: 'region' });
      for (const s of shapes) if (s && /^[A-Z]{2}$/.test(s.id)) ((n) => find.has(n) || find.set(n, s.i))(plain(say.of(s.id)));
    } catch {}
    const byId = new Map(shapes.filter(Boolean).map((s) => [s.id, s.i]));
    for (const l of ALIAS.split(',')) ((a) => byId.has(a[1]) && find.set(a[0], byId.get(a[1])))(l.split(':'));
  }
  const all = shapes.flatMap((s) => (s ? s.rings.flat() : []));
  const box = all.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);
  return { key, shapes: shapes.filter(Boolean), at: shapes, find: (n) => find.get(plain(n)), box, grid: null };
}
/** Um ponto bem dentro da figura: o meio da faixa mais larga. */
function middle(r) {
  let [y0, y1] = [1e9, -1e9];
  for (const [, y] of r) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  let best = [0, r[0][0], r[0][1]];
  for (let k = 1; k < 12; k++) {
    const y = y0 + ((y1 - y0) * k) / 12;
    const x = [];
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y) x.push(r[j][0] + ((y - r[j][1]) / (r[i][1] - r[j][1])) * (r[i][0] - r[j][0]));
    x.sort((a, b) => a - b);
    for (let i = 0; i + 1 < x.length; i += 2) {
      const w = (x[i + 1] - x[i]) * (1 - Math.abs(k / 12 - 0.5) * 0.7);
      if (w > best[0]) best = [w, (x[i] + x[i + 1]) / 2, y];
    }
  }
  return [best[1], best[2]];
}

/** 'world', 'states' ou 'all'. Depois disso getGeo responde na hora. */
export async function loadGeo(which = 'world') {
  if ((which === 'world' || which === 'all') && !ready.has('world')) ready.set('world', open(await file('world'), 'world'));
  if ((which === 'states' || which === 'all') && !ready.has('BR')) {
    const raw = await file('states');
    for (const k of STATES) ready.set(k, open(raw[k], k));
  }
}
/** Contorno já em mãos (testes e quem não tem rede). */
export const putGeo = (world, states) => (ready.set('world', open(world, 'world')), STATES.forEach((k) => ready.set(k, open(states[k], k))));
export const getGeo = (key) => ready.get(key) || null;
export const geoReady = () => ready.has('world') && ready.has('BR');

/** Em que país cai um ponto: uma folha quadriculada pronta, sem conta na hora. */
export function gridOf(geo) {
  if (geo.grid) return geo.grid;
  const [x0, y0, x1, y1] = geo.key === 'world' ? [-180, -60, 180, 84] : geo.box;
  const w = geo.key === 'world' ? 1080 : 480;
  const k = w / (x1 - x0);
  const h = Math.ceil((y1 - y0) * k);
  const id = new Int16Array(w * h).fill(-1);
  for (const s of geo.shapes) for (const r of s.rings) {
    let [lo, hi] = [1e9, -1e9];
    for (const [, y] of r) (lo = Math.min(lo, y)), (hi = Math.max(hi, y));
    for (let j = Math.max(0, Math.floor((y1 - hi) * k)); j <= Math.min(h - 1, Math.ceil((y1 - lo) * k)); j++) {
      const y = y1 - (j + 0.5) / k;
      const x = [];
      for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y) x.push(r[b][0] + ((y - r[b][1]) / (r[a][1] - r[b][1])) * (r[a][0] - r[b][0]));
      x.sort((a, b) => a - b);
      for (let i = 0; i + 1 < x.length; i += 2) for (let q = Math.max(0, Math.ceil((x[i] - x0) * k - 0.5)); q <= Math.min(w - 1, Math.floor((x[i + 1] - x0) * k - 0.5)); q++) id[j * w + q] = s.i;
    }
  }
  return (geo.grid = {
    at(lon, lat) {
      const [q, j] = [Math.floor((lon - x0) * k), Math.floor((y1 - lat) * k)];
      return q < 0 || j < 0 || q >= w || j >= h ? -1 : id[j * w + q];
    },
  });
}

/** Longitude e latitude viram x e y (y pra baixo), sem escala. */
export function flatten(kind, mid = 0) {
  if (kind === 'mercator') return ([x, y]) => [x * RAD, -Math.log(Math.tan(Math.PI / 4 + (clamp(y, -78, 82) * RAD) / 2))];
  if (kind === 'flat') return ([x, y]) => [x * RAD * Math.cos(mid * RAD), -y * RAD];
  if (kind === 'equal') return ([x, y]) => {
    // Equal Earth: nenhum país fica maior do que é
    const t = Math.asin((Math.sqrt(3) / 2) * Math.sin(y * RAD));
    const [a, b] = [t * t, t ** 6];
    return [(2 * Math.sqrt(3) * x * RAD * Math.cos(t)) / (3 * (1.340264 - 0.243318 * a + b * (0.006251 + 0.034164 * a))), -t * (1.340264 - 0.081106 * a + b * (0.000893 + 0.003796 * a))];
  };
  return ([x, y]) => {
    const p = y * RAD;
    const [a, b] = [p * p, p ** 4];
    return [x * RAD * (0.8707 - 0.131979 * a + b * (-0.013791 + b * (0.003971 * a - 0.001529 * b))), -p * (1.007226 + a * (0.015085 + b * (-0.044475 + 0.028874 * a - 0.005916 * b)))];
  };
}
export const frameOfPart = (part) => FRAME[part] || null;
/** O caminho mais curto entre dois lugares na bola, em n passos. */
export function greatCircle(a, b, n = 32) {
  const v = ([x, y]) => [Math.cos(y * RAD) * Math.cos(x * RAD), Math.cos(y * RAD) * Math.sin(x * RAD), Math.sin(y * RAD)];
  const [p, q] = [v(a), v(b)];
  const w = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [k, l] = w < 1e-6 ? [1 - t, t] : [Math.sin((1 - t) * w) / Math.sin(w), Math.sin(t * w) / Math.sin(w)];
    const [x, y, z] = [0, 1, 2].map((d) => p[d] * k + q[d] * l);
    return [Math.atan2(y, x) / RAD, Math.asin(clamp(z, -1, 1)) / RAD];
  });
}
/** Distância em km entre dois lugares. */
export function farOf(a, b) {
  const h = Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
