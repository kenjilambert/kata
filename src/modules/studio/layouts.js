// Composições na grade: só dizem onde cada camada vai. O texto, as cores, os
// efeitos e as fotos continuam os da pessoa.
import { isPiece, isText, isDraw, unitOf } from './pieces.js';

// área: [x0, y0, x1, y1] em fração dos módulos, e os lados que saem da folha
// (e, d, c, b). ax, ay: onde o texto encosta (0 = esquerda ou cima)
const T = (area, ax = 0, ay = 0, rot = 0) => ({ area, ax, ay, rot });
export const LAYS = [
  { id: 'low', n: ['Letra embaixo', 'Type below'], photo: [0, 0, 1, 1, 'edcb'], title: T([0, 0.5, 1, 1], 0, 1), small: [T([0, 0, 0.5, 0.15]), T([0.5, 0, 1, 0.15], 1)], form: [0.84, 0.13, 1, 0.26] },
  { id: 'roof', n: ['Foto em cima', 'Photo on top'], photo: [0, 0, 1, 0.55, 'edc'], title: T([0, 0.6, 1, 0.9], 0, 0), small: [T([0, 0.88, 0.5, 1], 0, 1), T([0.5, 0.88, 1, 1], 1, 1)], form: [0.84, 0, 1, 0.12] },
  { id: 'half', n: ['Metade', 'Half'], photo: [0.5, 0, 1, 1, 'dcb'], title: T([0, 0, 0.8, 0.5]), small: [T([0, 0.75, 0.5, 1], 0, 1), T([0, 0.6, 0.5, 0.75], 0, 1)], form: [0, 0.5, 0.17, 0.62] },
  { id: 'window', n: ['Janela', 'Window'], photo: [0.17, 0.25, 0.83, 0.75], title: T([0, 0, 1, 0.38]), small: [T([0, 0.86, 0.5, 1], 0, 1), T([0.5, 0.86, 1, 1], 1, 1)], form: [0.83, 0.62, 1, 0.75] },
  { id: 'side', n: ['Letra vertical', 'Vertical type'], photo: [0.34, 0, 1, 0.75, 'dc'], title: T([0, 0, 0.34, 1], 0, 0, -90), small: [T([0.34, 0.77, 1, 1]), T([0.34, 0.9, 1, 1], 0, 1)], form: [0.84, 0.88, 1, 1] },
  { id: 'step', n: ['Degrau', 'Step'], photo: [0.34, 0.37, 1, 1, 'db'], title: T([0, 0, 1, 0.5]), small: [T([0, 0.8, 0.34, 1], 0, 1), T([0, 0.65, 0.34, 0.8], 0, 1)], form: [0.17, 0.5, 0.34, 0.62] },
  { id: 'band', n: ['Faixa', 'Band'], photo: [0, 0.38, 1, 0.75, 'ed'], title: T([0, 0, 1, 0.36], 0, 1), small: [T([0, 0.78, 0.5, 1]), T([0.5, 0.78, 1, 1], 1)], form: [0.42, 0.88, 0.58, 1] },
  { id: 'tower', n: ['Torre', 'Tower'], photo: [0.67, 0, 1, 1, 'dcb'], title: T([0, 0.36, 1, 0.8], 0, 0.5), small: [T([0, 0, 0.6, 0.2]), T([0, 0.85, 0.6, 1], 0, 1)], form: [0.5, 0.88, 0.67, 1] },
  { id: 'cross', n: ['Letra por cima', 'Type across'], photo: [0.17, 0.12, 0.83, 0.88], title: T([0, 0.3, 1, 0.7], 0, 0.5), small: [T([0, 0, 0.6, 0.12]), T([0.4, 0.9, 1, 1], 1, 1)], form: [0, 0.88, 0.17, 1] },
  { id: 'stamp', n: ['Selo', 'Stamp'], photo: [0.67, 0, 1, 0.25], title: T([0, 0.36, 1, 1], 0, 1), small: [T([0, 0, 0.6, 0.15]), T([0, 0.15, 0.6, 0.27])], form: [0.5, 0, 0.67, 0.12] },
  { id: 'giant', n: ['Letra gigante', 'Giant type'], photo: [0.5, 0.5, 1, 1, 'db'], title: T([0, 0, 0.67, 1], 0, 0, 90), small: [T([0.67, 0, 1, 0.2]), T([0.67, 0.2, 1, 0.37])], form: [0.84, 0.37, 1, 0.5] },
  { id: 'frame', n: ['Moldura', 'Frame'], photo: [0, 0, 1, 0.83], title: T([0, 0.84, 0.67, 1], 0, 1), small: [T([0.67, 0.85, 1, 1], 1, 1), T([0.67, 0.84, 1, 0.92], 1)], form: [0.84, 0.7, 1, 0.83] },
  { id: 'corner', n: ['Canto', 'Corner'], photo: [0, 0.5, 0.67, 1, 'eb'], title: T([0.17, 0, 1, 0.48], 1), small: [T([0.67, 0.52, 1, 0.75]), T([0.67, 0.75, 1, 1], 0, 1)], form: [0, 0, 0.17, 0.12] },
  { id: 'line', n: ['Quase nada', 'Almost nothing'], photo: [0.5, 0.25, 0.84, 0.62], title: T([0, 0.75, 0.67, 1], 0, 1), small: [T([0, 0, 0.5, 0.25]), T([0.67, 0.88, 1, 1], 1, 1)], form: [0, 0.38, 0.17, 0.5] },
  { id: 'sky', n: ['Letra no alto', 'Type up top'], photo: [0, 0, 1, 1, 'edcb'], title: T([0, 0, 1, 0.5]), small: [T([0, 0.86, 0.5, 1], 0, 1), T([0.5, 0.86, 1, 1], 1, 1)], form: [0.84, 0.72, 1, 0.84] },
  { id: 'heart', n: ['Letra no meio', 'Type in the middle'], photo: [0, 0, 1, 1, 'edcb'], title: T([0, 0.25, 1, 0.75], 0.5, 0.5), small: [T([0, 0, 0.5, 0.15]), T([0.5, 0.86, 1, 1], 1, 1)], form: [0, 0.88, 0.17, 1] },
  { id: 'whisper', n: ['Letra pequena', 'Small type'], photo: [0, 0, 1, 1, 'edcb'], title: T([0, 0.75, 0.5, 1], 0, 1), small: [T([0, 0, 0.34, 0.15]), T([0.67, 0.86, 1, 1], 1, 1)], form: [0.84, 0, 1, 0.12] },
  { id: 'ground', n: ['Foto embaixo', 'Photo below'], photo: [0, 0.5, 1, 1, 'edb'], title: T([0, 0, 1, 0.38]), small: [T([0, 0.37, 0.5, 0.5], 0, 1), T([0.5, 0.37, 1, 0.5], 1, 1)], form: [0.84, 0.88, 1, 1] },
  { id: 'wall', n: ['Meia foto e letra', 'Half photo, type across'], photo: [0, 0, 0.5, 1, 'ecb'], title: T([0.17, 0.37, 1, 0.75], 1, 0.5), small: [T([0.5, 0, 1, 0.15], 1), T([0.5, 0.86, 1, 1], 1, 1)], form: [0.84, 0.75, 1, 0.86] },
  { id: 'block', n: ['Bloco no canto', 'Corner block'], photo: [0, 0.37, 0.67, 0.87], title: T([0, 0, 1, 0.37]), small: [T([0.67, 0.37, 1, 0.62]), T([0, 0.88, 0.67, 1], 0, 1)], form: [0.84, 0.75, 1, 0.87] },
  { id: 'lift', n: ['Bloco à direita', 'Block on the right'], photo: [0.34, 0.12, 1, 0.62, 'd'], title: T([0, 0.62, 1, 1], 0, 1), small: [T([0, 0.12, 0.34, 0.37]), T([0, 0.37, 0.34, 0.62], 0, 1)], form: [0, 0, 0.17, 0.12] },
  { id: 'slit', n: ['Fresta', 'Slit'], photo: [0.34, 0, 0.67, 1, 'cb'], title: T([0, 0.5, 1, 0.87], 0, 0.5), small: [T([0, 0, 0.34, 0.25]), T([0.67, 0.87, 1, 1], 1, 1)], form: [0.84, 0, 1, 0.12] },
  { id: 'horizon', n: ['Horizonte', 'Horizon'], photo: [0, 0.5, 1, 0.62, 'ed'], title: T([0, 0, 1, 0.48], 0, 1), small: [T([0, 0.65, 0.34, 1]), T([0.34, 0.65, 0.67, 1])], form: [0.67, 0.62, 1, 0.87] },
  { id: 'spine', n: ['Lombada', 'Spine'], photo: [0.17, 0, 1, 1, 'dcb'], title: T([0, 0, 0.17, 1], 0, 0, 90), small: [T([0.5, 0.86, 1, 1], 1, 1), T([0.5, 0, 1, 0.15], 1)], form: [0.17, 0.88, 0.34, 1] },
  { id: 'note', n: ['Bilhete', 'Note'], photo: [0.67, 0, 1, 0.25], title: T([0, 0.5, 0.5, 0.75]), small: [T([0, 0.75, 0.5, 1], 0, 1), T([0.67, 0.27, 1, 0.5])], form: [0, 0, 0.17, 0.12] },
  { id: 'peak', n: ['Escada de três', 'Three steps'], photo: [0.5, 0.25, 1, 0.62, 'd'], title: T([0, 0.62, 1, 1], 1, 1), small: [T([0, 0, 0.5, 0.25]), T([0, 0.25, 0.5, 0.5])], form: [0.34, 0.5, 0.5, 0.62] },
];
export const LAY = Object.fromEntries(LAYS.map((l) => [l.id, l]));
const mirror = ([a, b, c, d, out = '']) => [1 - c, b, 1 - a, d, out.replace(/[ed]/g, (s) => (s === 'e' ? 'd' : 'e'))];
const round = (v) => Math.round(v * 100) / 100;
const BLEED = 0.004;

/** De fração pra módulos inteiros: { l, t, r, b } e os índices. */
function boxOf(g, [x0, y0, x1, y1, out = ''], bleed = true) {
  const pick = (a, b, n) => {
    const i = Math.min(n - 1, Math.round(a * n));
    return [i, Math.max(i, Math.min(n, Math.round(b * n)) - 1)];
  };
  const [i, k] = pick(x0, x1, g.cols);
  const [j, l] = pick(y0, y1, g.rows);
  const r = { ...g.span(i, j, k, l), n: [k - i + 1, l - j + 1], at: [i, j] };
  if (bleed && out.includes('e')) r.l = -BLEED;
  if (bleed && out.includes('d')) r.r = g.asp + BLEED;
  if (bleed && out.includes('c')) r.t = -BLEED;
  if (bleed && out.includes('b')) r.b = 1 + BLEED;
  return r;
}
/** Várias fotos na mesma área: divide em módulos inteiros quando dá. */
function split(g, box, n) {
  if (n < 2) return [box];
  const wide = box.r - box.l >= box.b - box.t;
  const lines = n > 3 ? 2 : 1;
  const per = Math.ceil(n / lines);
  const cut = (a, b, parts, i) => {
    const s = (b - a - (parts - 1) * g.G) / parts;
    return [a + i * (s + g.G), a + i * (s + g.G) + s];
  };
  return Array.from({ length: n }, (_, k) => {
    const line = Math.floor(k / per);
    const inLine = Math.min(per, n - line * per);
    const [a, b] = [cut(wide ? box.l : box.t, wide ? box.r : box.b, inLine, k % per), cut(wide ? box.t : box.l, wide ? box.b : box.r, lines, line)];
    return wide ? { l: a[0], r: a[1], t: b[0], b: b[1] } : { l: b[0], r: b[1], t: a[0], b: a[1] };
  });
}
const at = (g, cx, cy) => ({ x: round((cx / g.asp - 0.5) * 100), y: round((cy - 0.5) * 100) });
const NO_CROP = { cl: 0, cr: 0, ct: 0, cb: 0 };

const many = (l) => +((l.t.rep || 1) * (l.t.repX || 1) > 1); // repetido é sempre título

/** Uma foto cobrindo a área, cortada nela, com o assunto dentro. */
export function fillBox(g, box, aspect, focus = [0.5, 0.5], l = {}) {
  const [w, h] = [box.r - box.l, box.b - box.t];
  const H = Math.max(h, w / aspect);
  const W = H * aspect;
  const cut = (part, f) => {
    const a = Math.min(1 - part, Math.max(0, f - part / 2));
    return [a, Math.max(0, 1 - part - a)];
  };
  const [cl, cr] = cut(Math.min(1, w / W), l.flip ? 1 - focus[0] : focus[0]);
  const [ct, cb] = cut(Math.min(1, h / H), l.flipV ? 1 - focus[1] : focus[1]);
  return {
    ...at(g, (box.l + box.r) / 2 - ((cl - cr) / 2) * W, (box.t + box.b) / 2 - ((ct - cb) / 2) * H),
    zoom: round((100 * H) / unitOf(g.asp, aspect)), sx: 100, sy: 100, rot: 0,
    cl: round(cl * 100), cr: round(cr * 100), ct: round(ct * 100), cb: round(cb * 100),
  };
}

/**
 * Onde cada camada vai. Devolve uma lista de [camada, o que muda].
 * look: { aspect(l), body(l) (letra em alturas da folha), focus(l) }
 */
export function arrange(layers, id, g, look, flip = false) {
  const lay = LAY[id];
  if (!lay) return [];
  const turnArea = (a) => (flip ? mirror(a) : a);
  const free = layers.filter((l) => l.on !== false && !l.lock && look.aspect(l));
  const out = [];
  // ---- fotos ----
  // dupla exposição continua junta: vai pra área da foto de baixo
  const photos = [];
  for (const l of free.filter((x) => !isPiece(x))) {
    if (photos.length && (l.copy || l.clip || l.blend || l.op < 100)) photos.at(-1).push(l);
    else photos.push([l]);
  }
  split(g, boxOf(g, turnArea(lay.photo)), photos.length).forEach((box, i) => {
    for (const l of photos[i] || []) out.push([l, fillBox(g, box, look.aspect(l), look.focus(l), l)]);
  });
  // ---- textos: o de letra maior é o título ----
  const texts = free.filter(isText).sort((a, b) => many(b) - many(a) || look.body(b) - look.body(a));
  const wall = texts[0]?.t.rep > 1 && !texts[0].t.col ? texts[0] : null;
  const foot = boxOf(g, [0, 0.88, 1, 1]);
  const small = wall ? [T([0, 0.88, 0.5, 1], 0, 1), T([0.5, 0.88, 1, 1], 1, 1)] : lay.small;
  const put = (l, box, ax, ay, rot, most, from = 0) => {
    // título repetido enche a folha pra baixo e pode sair dela
    if (l === wall) [box, ay, rot] = [{ ...box, t: g.M, b: 9 }, 0, 0];
    const a = look.aspect(l);
    const lie = rot ? 1 / a : a; // a proporção depois de girar
    const [w, h] = [box.r - box.l, box.b - box.t];
    let H = Math.min(h, w / lie);
    const em = look.em(l); // quanto a letra mede dentro da camada
    if (most) H = Math.min(H, (most / em) * (rot ? lie ** -1 : 1));
    const W = H * lie;
    const high = rot ? W : H; // a altura da camada antes de girar
    const y = ay > 0.5 ? box.b - H - from : box.t + (h - H) * ay + from;
    // com outros textos na folha, ele para na linha de cima deles
    const cut = l === wall && texts.length ? Math.min(90, Math.max(0, (1 - (foot.t - g.G - y) / H) * 100)) : 0;
    out.push([l, { ...NO_CROP, cb: round(cut), ...at(g, box.l + (w - W) * ax + W / 2, y + H / 2), zoom: round((100 * high) / unitOf(g.asp, a)), sx: 100, sy: 100, rot }]);
    return { H, body: high * em };
  };
  const first = texts.shift();
  let most = Math.min(g.asp, 1) * 0.034;
  if (first) {
    const { area, ax, ay, rot } = lay.title;
    const r = put(first, boxOf(g, turnArea(area)), flip ? 1 - ax : ax, ay, flip ? -rot : rot);
    most = Math.min(most, r.body * 0.6);
  }
  const used = small.map(() => 0);
  texts.forEach((l, i) => {
    const k = Math.min(i, small.length - 1);
    const { area, ax, ay } = small[k];
    used[k] += put(l, boxOf(g, turnArea(area)), flip ? 1 - ax : ax, ay, 0, most, used[k]).H + most * 0.7;
  });
  // ---- formas: num módulo; a que cobre a folha toda fica ----
  const spot = boxOf(g, turnArea(wall && lay.form[3] > 0.9 ? [0.42, 0.88, 0.58, 1] : lay.form));
  let n = 0;
  for (const l of free.filter((x) => isPiece(x) && !isText(x) && !isDraw(x))) {
    const u = unitOf(g.asp, 1);
    const rect = l.t.form === 'rect';
    if (rect && (u * l.zoom * l.sx) / 1e4 > g.asp * 0.8 && (u * l.zoom * l.sy) / 1e4 > 0.8) continue;
    // as outras andam pra dentro, uma casa de cada vez
    const into = spot.at[0] * 2 >= g.cols ? -1 : 1;
    const step = into * n++ * (spot.r - spot.l + g.G);
    const [w, h] = [spot.r - spot.l, spot.b - spot.t];
    const x = Math.min(g.asp - g.M - w / 2, Math.max(g.M + w / 2, (spot.l + spot.r) / 2 + step));
    const pos = { ...NO_CROP, ...at(g, x, (spot.t + spot.b) / 2), rot: 0 };
    out.push([l, rect ? { ...pos, zoom: 100, sx: round((100 * w) / u), sy: round((100 * h) / u) } : { ...pos, zoom: round((100 * Math.min(w, h)) / u), sx: 100, sy: 100 }]);
  }
  return out;
}

/**
 * Formato novo sem layout: cada peça guarda a distância da beirada mais perto,
 * e a que estava no meio continua no meio. b: { l, t, r, b } em alturas da folha.
 * Devolve o novo centro em fração e quanto encolher pra caber.
 */
export function keepPlace(b, was, now) {
  const k = Math.min(1, was) / Math.min(1, now);
  const one = (a, z, L, M) => {
    const size = Math.min(z - a, Math.max(0.02, M));
    const [left, right] = [a, L - z];
    if (Math.abs(left - right) < L * 0.08) return M / 2;
    const gap = Math.min(left, right) / k;
    const c = left < right ? gap + size / 2 : M - gap - size / 2;
    // cabia dentro: continua cabendo
    return left >= 0 && right >= 0 ? Math.min(M - size / 2, Math.max(size / 2, c)) : c;
  };
  const s = Math.min(1, (now * 0.98) / (b.r - b.l), 0.98 / (b.b - b.t));
  const [w, h] = [(b.r - b.l) * (1 - s) / 2, (b.b - b.t) * (1 - s) / 2];
  return { x: one(b.l + w, b.r - w, was, now) / now, y: one(b.t + h, b.b - h, 1, 1), s };
}
