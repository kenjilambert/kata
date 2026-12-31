// Uma letra só, grande e detalhada. Dois jeitos:
// 'block'  a letra é montada em blocos, e cada bloco tem forma, desenho e cores
// 'stroke' a letra é um traço: faixas, linhas, mola, nuvem, contas ou fita, com volume
// Tudo é desenhado com os comandos do canvas 2D, então o SVG sai do mesmo código.
import { SHAPES } from '../grid-icons/shapes.js';
import { shapeSegs } from '../../core/svgPath.js';
import { sized } from './textSize.js';
import { paintBars, BARS_ZERO, BARS_RANGES } from './bars.js';

export const GLYPH_MODES = ['block', 'stroke', 'bars'];
export const isGlyph = (m) => GLYPH_MODES.includes(m);

const TAU = Math.PI * 2;
/** Sorteio que se repete: a mesma semente dá a mesma letra em toda tela e no arquivo. */
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- as letras em blocos ----------
// # cheio, a b c d canto redondo (cima-esquerda, cima-direita, baixo-direita,
// baixo-esquerda), o círculo, . vazio
const BLOCKS = {
  A: 'a#b/#.#/#o#/#.#', B: '#ob/#.c/#ob/#oc', C: 'a##/#../#../d##', D: '#ob/#.#/#.#/#oc', E: '###/#o./#../#o#', F: '#o#/#../#o./#..',
  G: 'ao#/#../#.#/doc', H: '#.#/#o#/#.#/#.#', I: '#/o/#/#', J: '..#/..#/#.#/doc', K: '#.#/#oc/#ob/#.#', L: '#../#../#../#o#',
  M: 'abab/#oo#/#dc#/#..#', N: 'ab#/#o#/#o#/#dc', O: 'aob/#.#/#.#/doc', P: '#ob/#.#/#oc/#..', Q: 'aob/#.#/#.#/dob', R: '#ob/#.#/#oc/#.b',
  S: 'ao#/dob/..#/#oc', T: '#o#/.#./.#./.o.', U: '#.#/#.#/#.#/doc', V: '#.#/#.#/#oc/dc.', W: '#..#/#ab#/#oo#/dcdc', X: '#.#/doc/aob/#.#',
  Y: '#.#/doc/.#./.#.', Z: '#ob/.ac/ac./#o#',
  0: 'aob/#.#/#.#/doc', 1: 'a#/.#/.o/.#', 2: 'aob/.ac/ac./#o#', 3: '#ob/.oc/.ob/#oc', 4: '#.#/#o#/###/..#', 5: '#o#/#ob/..#/#oc',
  6: 'ao#/#../#ob/doc', 7: '#o#/.ac/.#./.#.', 8: 'aob/doc/aob/doc', 9: 'aob/do#/..#/#oc',
  '&': 'ao./doc/#o#/doc', '!': '#/#/#/o', '?': 'aob/.ac/.#./.o.', '+': '.../.#./#o#/.#.', '-': '.../.../#o#/...', '.': './././o', ':': './o/./o', '#': '#.#/###/###/#.#', '/': '..#/.ac/ac./#..', '=': '.../###/.../###',
};
// peça transparente não tem canto que desenhe a letra: cinco fileiras, só cheio e vazio
// letra de blocos grandes: três fileiras, quase sempre duas colunas
const BIG = {
  0: 'ab/##/dc', 1: 'a#/.#/.#', 2: 'ob/ac/##', 3: '#b/o#/#c', 4: '#./##/.#', 5: '##/ob/oc', 6: 'ao/#b/dc', 7: '#b/ac/#.', 8: 'ab/oo/dc', 9: 'ab/d#/oc',
  A: 'ab/oo/##', B: '#b/#o/#c', C: 'a#/#./d#', D: '#b/#o/#c', E: '##/#o/##', F: '##/#o/#.', G: 'a##/#.o/d#c', H: '#.#/#o#/#.#', I: '#/o/#', J: '.#/.#/oc', K: '#.c/#o./#.b', L: '#./#./#o', M: 'b.a/#o#/#.#',
  N: 'b.#/#o#/#.d', O: 'ab/##/dc', P: '#b/#c/#.', Q: 'ab/##/do', R: '#b/#c/#b', S: 'a#/oo/#c', T: '#o#/.#./.#.', U: '##/##/dc', V: '#.#/#.#/dob', W: '#.#/#o#/c.d', X: 'd.c/.o./a.b', Y: 'd.c/.#./.o.', Z: '##/ac/##',
};
const CLEAR = {
  0: '###/#.#/#.#/#.#/###', 1: '##/.#/.#/.#/.#', 2: '###/..#/###/#../###', 3: '###/..#/.##/..#/###', 4: '#.#/#.#/###/..#/..#', 5: '###/#../###/..#/###', 6: '###/#../###/#.#/###', 
  7: '###/..#/..#/..#/..#', 8: '###/#.#/###/#.#/###', 9: '###/#.#/###/..#/###', A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '###/#../#../#../###', 
  D: '##./#.#/#.#/#.#/##.', E: '###/#../##./#../###', F: '###/#../##./#../#..', G: '###/#../#.#/#.#/###', H: '#.#/#.#/###/#.#/#.#', I: '#/#/#/#/#', J: '..#/..#/..#/#.#/###', 
  K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###', M: '#...#/##.##/#.#.#/#...#/#...#', N: '#..#/##.#/#.##/#..#/#..#', O: '###/#.#/#.#/#.#/###', P: '###/#.#/###/#../#..', 
  Q: '###/#.#/#.#/###/..#', R: '###/#.#/##./#.#/#.#', S: '###/#../###/..#/###', T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###', V: '#.#/#.#/#.#/#.#/.#.', 
  W: '#...#/#...#/#.#.#/##.##/#...#', X: '#.#/#.#/.#./#.#/#.#', Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###',
};
const CODE = { '#': ['sq', 0], a: ['pie', 0], b: ['pie', 1], c: ['pie', 2], d: ['pie', 3], o: ['disc', 0] };
const plain = (ch) => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() || ch;

// letra que não está na lista (kana, kanji, cirílico): a fonte vira uma grade
const drawn = new Map();
function fromFont(ch, font) {
  const key = ch + font;
  if (drawn.has(key)) return drawn.get(key);
  const cv = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.font = `700 84px ${font.includes(',') ? font : `"${font}", sans-serif`}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 48, 52);
  const d = g.getImageData(0, 0, 96, 96).data;
  const N = 8;
  const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N && ink[y * N + x];
  const ink = Array.from({ length: N * N }, (_, i) => {
    let s = 0;
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) s += d[(((i / N) | 0) * 12 + y) * 96 * 4 + ((i % N) * 12 + x) * 4 + 3];
    return s > 144 * 255 * 0.36;
  });
  const rows = [];
  for (let y = 0; y < N; y++) {
    let r = '';
    for (let x = 0; x < N; x++) {
      if (!on(x, y)) r += '.';
      else {
        const [u, w, l, t] = [on(x, y - 1), on(x, y + 1), on(x - 1, y), on(x + 1, y)];
        r += !u && !w && !l && !t ? 'o' : !u && !l && w && t ? 'a' : !u && !t && w && l ? 'b' : !w && !t && u && l ? 'c' : !w && !l && u && t ? 'd' : '#';
      }
    }
    rows.push(r);
  }
  const x0 = Math.min(...rows.map((r) => (r.search(/[^.]/) + N + 1) % (N + 1)));
  const x1 = Math.max(...rows.map((r) => r.replace(/\.+$/, '').length));
  const y0 = rows.findIndex((r) => /[^.]/.test(r));
  const y1 = N - [...rows].reverse().findIndex((r) => /[^.]/.test(r));
  const out = y0 < 0 ? '' : rows.slice(y0, y1).map((r) => r.slice(x0, x1)).join('/');
  drawn.set(key, out);
  return out;
}

export const FORMS = ['sq', 'pie', 'disc', 'arch', 'leaf', 'tri', 'none'];
/** O contorno de um bloco de lado 1, virado r quartos de volta. */
function formPath(g, f, r, s) {
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate((r * Math.PI) / 2);
  g.translate(-s / 2, -s / 2);
  g.beginPath();
  if (f === 'pie') {
    g.moveTo(s, s);
    g.lineTo(0, s);
    g.arc(s, s, s, Math.PI, Math.PI * 1.5);
  } else if (f === 'disc') g.arc(s / 2, s / 2, s / 2, 0, TAU);
  else if (f === 'arch') {
    g.moveTo(s, s);
    g.lineTo(0, s);
    g.lineTo(0, s / 2);
    g.arc(s / 2, s / 2, s / 2, Math.PI, TAU);
  } else if (f === 'leaf') {
    g.moveTo(s, 0);
    g.arc(s, s, s, Math.PI * 1.5, Math.PI, true);
    g.arc(0, 0, s, Math.PI / 2, 0, true);
  } else if (f === 'tri') {
    g.moveTo(0, 0);
    g.lineTo(s, s);
    g.lineTo(0, s);
  } else g.rect(0, 0, s, s);
  g.closePath();
  g.restore();
}

// ---------- os desenhos ----------
/** Passagem de cor em grão: pontos de b por cima de a, cada vez mais juntos. */
function grain(g, s, b, o, at = (u, v) => v) {
  const n = Math.max(8, Math.round(26 + (100 - o.dot) * 0.9));
  const d = s / n;
  const w = 0.04 + (o.soft / 100) * 0.9;
  const R = rng(o.seed + 7);
  g.fillStyle = b;
  g.beginPath();
  let run = -1;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i <= n; i++) {
      const v = i < n ? Math.min(1, Math.max(0, (at((i + 0.5) / n, (j + 0.5) / n) - 0.5) / w + 0.5)) : 0;
      const on = i < n && R() < v * v * (3 - 2 * v);
      if (on && run < 0) run = i;
      if (!on && run >= 0) (g.rect(run * d, j * d, (i - run) * d, d * 1.02), (run = -1));
    }
  }
  g.fill();
}
const fillAll = (g, s, c) => ((g.fillStyle = c), g.fillRect(-s * 0.01, -s * 0.01, s * 1.02, s * 1.02));
const disc = (g, x, y, r, c) => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const poly = (g, pts, c) => {
  g.fillStyle = c;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
};
export function symbol(g, id, x, y, r, c) {
  g.save();
  g.translate(x, y);
  g.fillStyle = c;
  g.beginPath();
  if (id === 'heart') {
    g.moveTo(0, r * 0.9);
    g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.75, -r * 1.15, 0, -r * 0.4);
    g.bezierCurveTo(r * 0.75, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.9);
  } else if (id === 'spark') {
    for (let i = 0; i < 4; i++) {
      const [a, b] = [(i * Math.PI) / 2, ((i + 1) * Math.PI) / 2];
      if (!i) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.quadraticCurveTo(Math.cos((a + b) / 2) * r * 0.12, Math.sin((a + b) / 2) * r * 0.12, Math.cos(b) * r, Math.sin(b) * r);
    }
  } else if (id === 'flower') {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      g.moveTo(Math.cos(a) * r * 0.62 + r * 0.3, Math.sin(a) * r * 0.62);
      g.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.3, 0, TAU);
    }
    g.moveTo(r * 0.6, 0);
    g.arc(0, 0, r * 0.6, 0, TAU);
  } else if (id === 'burst') {
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n;
      const [cx, sx] = [Math.cos(a), Math.sin(a)];
      const w = r * 0.075;
      g.moveTo(-sx * w, cx * w);
      g.lineTo(cx * r - sx * w, sx * r + cx * w);
      g.lineTo(cx * r + sx * w, sx * r - cx * w);
      g.lineTo(sx * w, -cx * w);
      g.closePath();
    }
  } else if (id === 'cross') {
    const w = r * 0.24;
    [[-r, -w, r * 2, w * 2], [-w, -r, w * 2, r * 2]].forEach((q) => g.rect(...q));
  } else g.arc(0, 0, r * 0.7, 0, TAU);
  g.closePath();
  g.fill();
  g.restore();
}
export const SYMBOLS = ['spark', 'flower', 'burst', 'heart', 'cross', 'dot'];

const thin = (g, s, o, c) => ((g.strokeStyle = c), (g.lineWidth = Math.max(0.4, s * 0.004 + (s * o.line) / 2600)), (g.lineCap = 'butt'));
const steps = (o, lo, hi) => Math.round(lo + ((hi - lo) * o.fine) / 100);
// id: [quantas cores usa, desenha a partir do canto?, função]
export const FILLS = {
  flat: [1, 0, (g, s, [a]) => fillAll(g, s, a)],
  grain: [2, 0, (g, s, [a, b], o) => (fillAll(g, s, a), grain(g, s, b, o))],
  glow: [2, 0, (g, s, [a, b], o) => (fillAll(g, s, b), grain(g, s, a, o, (u, v) => 1.05 - Math.hypot(u - 0.36, v - 0.32) * 1.15))],
  arc: [3, 1, (g, s, [a, b, c], o) => (fillAll(g, s, a), grain(g, s, b, o, (u, v) => Math.atan2(1 - v, 1 - u) / (Math.PI / 2)), disc(g, s, s, s * 0.5, c))],
  bands: [4, 1, (g, s, C, o) => {
    const n = steps(o, 2, 8);
    fillAll(g, s, C[0]);
    for (let i = 0; i < n; i++) disc(g, s, s, s * (1 - i / n), C[i % 4]);
  }],
  arcs: [2, 1, (g, s, [a, b], o) => {
    fillAll(g, s, a);
    thin(g, s, o, b);
    const n = steps(o, 4, 18);
    for (let i = 1; i <= n; i++) (g.beginPath(), g.arc(s, s, s * (0.12 + (0.8 * i) / n), Math.PI, Math.PI * 1.5), g.stroke());
  }],
  fan: [2, 1, (g, s, [a, b], o) => {
    fillAll(g, s, a);
    thin(g, s, o, b);
    const n = steps(o, 5, 22);
    for (let i = 0; i <= n; i++) {
      const t = Math.PI + (Math.PI / 2) * (i / n);
      g.beginPath();
      g.moveTo(s, s);
      g.lineTo(s + Math.cos(t) * s * 0.86, s + Math.sin(t) * s * 0.86);
      g.stroke();
    }
  }],
  rings: [2, 0, (g, s, [a, b], o) => {
    fillAll(g, s, a);
    thin(g, s, o, b);
    const n = steps(o, 3, 12);
    for (let i = 1; i <= n; i++) (g.beginPath(), g.arc(s / 2, s / 2, (s * 0.37 * i) / n, 0, TAU), g.stroke());
  }],
  star: [2, 0, (g, s, [a, b], o) => {
    fillAll(g, s, a);
    thin(g, s, o, b);
    const n = steps(o, 4, 14);
    for (let i = 0; i < n; i++) {
      const t = (i * Math.PI) / n;
      g.beginPath();
      g.moveTo(s / 2 - Math.cos(t) * s * 0.36, s / 2 - Math.sin(t) * s * 0.36);
      g.lineTo(s / 2 + Math.cos(t) * s * 0.36, s / 2 + Math.sin(t) * s * 0.36);
      g.stroke();
    }
  }],
  donut: [3, 0, (g, s, [a, b, c], o) => (fillAll(g, s, a), grain(g, s, b, o, (u) => u), disc(g, s / 2, s / 2, s * 0.24, c))],
  target: [4, 0, (g, s, C, o) => {
    const n = steps(o, 3, 8);
    fillAll(g, s, C[0]);
    for (let i = 0; i < n; i++) disc(g, s / 2, s / 2, (s / 2) * (1 - i / n), C[(i + 1) % 4]);
  }],
  gem: [3, 0, (g, s, [a, b, c], o) => (fillAll(g, s, a), grain(g, s, b, o), poly(g, [[0.5, 0.14], [0.86, 0.5], [0.5, 0.86], [0.14, 0.5]].map((p) => p.map((v) => v * s)), c))],
  stripes: [4, 0, (g, s, C, o) => {
    const n = Math.floor(1 + (o.fine / 100) * 4.5) * 2 + 1;
    fillAll(g, s, C[3]);
    for (let i = 0; i < n; i += 2) ((g.fillStyle = C[(i / 2) % 3]), g.fillRect((i * s) / n, 0, s / n, s));
  }],
  check: [4, 0, (g, s, C, o) => {
    const n = Math.floor(1 + (o.fine / 100) * 2.2) * 2 + 1;
    fillAll(g, s, C[3]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!((i + j) % 2)) ((g.fillStyle = C[(i + j * 2) % 3]), g.fillRect((i * s) / n, (j * s) / n, s / n, s / n));
  }],
  pies: [4, 0, (g, s, C) => {
    fillAll(g, s, C[3]);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = C[i % 2];
      g.beginPath();
      g.moveTo(s / 2, s / 2);
      g.arc(s / 2, s / 2, s / 2, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
      g.closePath();
      g.fill();
    }
    disc(g, s / 2, s / 2, s * 0.16, C[2]);
  }],
  petals: [3, 0, (g, s, [a, b, c]) => {
    fillAll(g, s, a);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(s / 2, s / 2);
      g.rotate((i * Math.PI) / 2);
      g.fillStyle = i % 2 ? c : b;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(s / 2, 0, s / 2, Math.PI, Math.PI / 2, true);
      g.arc(0, s / 2, s / 2, 0, -Math.PI / 2, true);
      g.closePath();
      g.fill();
      g.restore();
    }
  }],
  curve: [3, 0, (g, s, [a, b, c]) => {
    fillAll(g, s, a);
    disc(g, 0, 0, s * 0.75, b);
    disc(g, 0, 0, s * 0.25, a);
    disc(g, s, s, s * 0.25, c);
  }],
  spots: [3, 0, (g, s, [a, b, c], o) => {
    const n = steps(o, 2, 6);
    fillAll(g, s, a);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) disc(g, ((i + 0.5) * s) / n, ((j + 0.5) * s) / n, (s / n) * 0.34, (i + j) % 2 ? b : c);
  }],
  teeth: [3, 0, (g, s, [a, b, c], o) => {
    const n = steps(o, 1, 4);
    const k = s / n;
    fillAll(g, s, a);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) poly(g, [[i * k, j * k], [(i + 1) * k, (j + 1) * k], [i * k, (j + 1) * k]], (i + j) % 2 ? b : c);
  }],
  hour: [2, 0, (g, s, [a, b]) => (fillAll(g, s, a), poly(g, [[0, 0], [s, 0], [s / 2, s / 2]], b), poly(g, [[0, s], [s, s], [s / 2, s / 2]], b))],
  frame: [4, 0, (g, s, C, o) => {
    const n = steps(o, 3, 7);
    for (let i = 0; i < n; i++) ((g.fillStyle = C[i % 4]), g.fillRect((s * 0.5 * i) / n, (s * 0.5 * i) / n, s * (1 - i / n), s * (1 - i / n)));
  }],
  sun: [3, 0, (g, s, [a, b, c], o) => {
    const n = steps(o, 6, 16);
    fillAll(g, s, a);
    g.fillStyle = b;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const t = (i * TAU) / n;
      const w = s * 0.34 * Math.sin(Math.PI / n) * 0.78;
      const [x, y] = [Math.cos(t), Math.sin(t)];
      g.moveTo(s / 2 + x * s * 0.1, s / 2 + y * s * 0.1);
      g.lineTo(s / 2 + x * s * 0.34 - y * w, s / 2 + y * s * 0.34 + x * w);
      g.arc(s / 2 + x * s * 0.34, s / 2 + y * s * 0.34, w, t + Math.PI / 2, t - Math.PI / 2, true);
      g.closePath();
    }
    g.fill();
    disc(g, s / 2, s / 2, s * 0.06, c);
  }],
  spark: [2, 0, (g, s, [a, b]) => (fillAll(g, s, a), symbol(g, 'spark', s / 2, s / 2, s * 0.5, b))],
  heart: [2, 0, (g, s, [a, b]) => (fillAll(g, s, a), symbol(g, 'heart', s / 2, s * 0.53, s * 0.34, b))],
  flower: [3, 0, (g, s, [a, b, c]) => (fillAll(g, s, a), symbol(g, 'flower', s / 2, s / 2, s * 0.4, b), disc(g, s / 2, s / 2, s * 0.13, c))],
  eye: [4, 0, (g, s, [a, b, c, d]) => {
    fillAll(g, s, a);
    g.fillStyle = b;
    g.beginPath();
    g.moveTo(s * 0.12, s / 2);
    g.quadraticCurveTo(s / 2, s * 0.06, s * 0.88, s / 2);
    g.quadraticCurveTo(s / 2, s * 0.94, s * 0.12, s / 2);
    g.fill();
    disc(g, s / 2, s / 2, s * 0.17, c);
    disc(g, s / 2, s / 2, s * 0.08, d);
  }],
};
/** Os desenhos feitos pra letra; as formas do Kata entram do lado, com k_ na frente. */
export const DRAWN = Object.keys(FILLS);
const segsOf = new Map();
function kataShape(id, def) {
  if (!segsOf.has(id)) segsOf.set(id, shapeSegs(def.draw(100, '#000', 'tl', { fillEnabled: true }), '#000'));
  return segsOf.get(id);
}
function tracePath(g, segs, k) {
  let [x, y] = [0, 0];
  for (const [c, ...p] of segs) {
    if (c === 'M') g.moveTo(p[0] * k, p[1] * k);
    else if (c === 'L') g.lineTo(p[0] * k, p[1] * k);
    else if (c === 'H') g.lineTo(p[0] * k, y * k);
    else if (c === 'V') g.lineTo(x * k, p[0] * k);
    else if (c === 'C') g.bezierCurveTo(...p.map((v) => v * k));
    else if (c === 'Q') g.quadraticCurveTo(...p.map((v) => v * k));
    else if (c === 'A') for (const b of arcCurves(x, y, ...p)) g.bezierCurveTo(...b.map((v) => v * k));
    else if (c === 'Z') g.closePath();
    if (c === 'H') x = p[0];
    else if (c === 'V') y = p[0];
    else if (c !== 'Z') [x, y] = p.slice(-2);
  }
}
/** Arco do SVG em curvas, pra valer igual na tela e no arquivo. */
function arcCurves(x0, y0, rx, ry, turn, large, sweep, x1, y1) {
  if (!rx || !ry || (x0 === x1 && y0 === y1)) return [[x0, y0, x1, y1, x1, y1]];
  const a = (turn * Math.PI) / 180; const [ca, sa] = [Math.cos(a), Math.sin(a)];
  const [dx, dy] = [(x0 - x1) / 2, (y0 - y1) / 2]; const [u, v] = [ca * dx + sa * dy, ca * dy - sa * dx];
  const grow = Math.sqrt(Math.max(1, (u / rx) ** 2 + (v / ry) ** 2)); const [A, B] = [Math.abs(rx) * grow, Math.abs(ry) * grow];
  const q = Math.sqrt(Math.max(0, (A * A * B * B - A * A * v * v - B * B * u * u) / (A * A * v * v + B * B * u * u))) * (!!large === !!sweep ? -1 : 1);
  const [cu, cv] = [(q * A * v) / B, (-q * B * u) / A]; const [cx, cy] = [ca * cu - sa * cv + (x0 + x1) / 2, sa * cu + ca * cv + (y0 + y1) / 2];
  const t0 = Math.atan2((v - cv) / B, (u - cu) / A); let t = Math.atan2((-v - cv) / B, (-u - cu) / A) - t0;
  if (sweep && t < 0) t += TAU; if (!sweep && t > 0) t -= TAU;
  const n = Math.ceil(Math.abs(t) / (Math.PI / 2) - 1e-6); const h = (4 / 3) * Math.tan(t / n / 4);
  const at = (e, f) => [cx + ca * A * e - sa * B * f, cy + sa * A * e + ca * B * f];
  return Array.from({ length: n }, (_, i) => { const [p, r] = [t0 + (t * i) / n, t0 + (t * (i + 1)) / n]; const [c0, s0, c1, s1] = [Math.cos(p), Math.sin(p), Math.cos(r), Math.sin(r)]; return [...at(c0 - h * s0, s0 + h * c0), ...at(c1 + h * s1, s1 - h * c1), ...at(c1, s1)]; });
}
/** Põe uma forma do Kata entre os desenhos da letra. Devolve false se ela não vira traço. */
export function addShape(id, def) {
  if (!kataShape(id, def)) return false;
  FILLS['k_' + id] ||= [2, 0, (g, s, [a, b]) => {
    fillAll(g, s, a);
    const { segs, even } = kataShape(id, def);
    g.fillStyle = b;
    g.beginPath();
    tracePath(g, segs, s / 100);
    g.fill(even ? 'evenodd' : 'nonzero');
  }];
  return true;
}
export const KATA_IDS = Object.entries(SHAPES).filter(([id, def]) => id !== 'square' && addShape(id, def)).map(([id]) => 'k_' + id);
export const FILL_IDS = Object.keys(FILLS);
const CORNER = FILL_IDS.filter((k) => FILLS[k][1]);
const ROUND = ['flat', 'grain', 'glow', 'rings', 'star', 'donut', 'target', 'sun', 'flower', 'pies', 'eye', 'petals', 'spark'];
const SOFT = [...CORNER, 'flat', 'grain', 'glow'];
/** Dos desenhos ligados, os que cabem bem naquela forma. */
const fit = (f, list) => {
  const good = list.filter((q) => (f === 'pie' ? SOFT.includes(q) : f === 'disc' ? ROUND.includes(q) : !CORNER.includes(q)));
  const any = f === 'pie' ? list : list.filter((q) => !CORNER.includes(q));
  return good.length ? good : any.length ? any : ['flat'];
};
/** Os que entram sem a pessoa escolher. O resto é um toque. */
export const FILLS_START = ['grain', 'gem', 'arc', 'arcs', 'fan', 'rings', 'star', 'donut', 'stripes', 'check'];

// ---------- as letras em traço ----------
// numa caixa de 4 × 6; M anda, L reta, Q curva, A arco (cx cy r de até, em graus)
const LINES = {
  A: [['M', 0, 4, 'L', 4, 4], ['M', 0, 6, 'L', 0, 2, 'A', 2, 2, 2, 180, 360, 'L', 4, 6]], B: [['M', 0, 3, 'L', 2.4, 3, 'A', 2.4, 4.5, 1.5, -90, 90, 'L', 0, 6], ['M', 0, 6, 'L', 0, 0, 'L', 2.4, 0, 'A', 2.4, 1.5, 1.5, -90, 90, 'L', 0, 3]],
  C: [['M', 3.732, 1, 'A', 2, 2, 2, -30, -180, 'L', 0, 4, 'A', 2, 4, 2, 180, 30]], D: [['M', 0, 0, 'L', 1.6, 0, 'A', 1.6, 2.4, 2.4, -90, 0, 'L', 4, 3.6, 'A', 1.6, 3.6, 2.4, 0, 90, 'L', 0, 6, 'L', 0, 0]],
  E: [['M', 0, 3, 'L', 3.2, 3], ['M', 4, 0, 'L', 0, 0, 'L', 0, 6, 'L', 4, 6]], F: [['M', 0, 3, 'L', 3.2, 3], ['M', 4, 0, 'L', 0, 0, 'L', 0, 6]],
  G: [['M', 3.732, 1, 'A', 2, 2, 2, -30, -180, 'L', 0, 4, 'A', 2, 4, 2, 180, 0, 'L', 4, 3.2, 'L', 2.2, 3.2]], H: [['M', 0, 3, 'L', 4, 3], ['M', 0, 0, 'L', 0, 6], ['M', 4, 0, 'L', 4, 6]], I: [['M', 2, 0, 'L', 2, 6]],
  J: [['M', 4, 0, 'L', 4, 4, 'A', 2, 4, 2, 0, 170]], K: [['M', 4, 0, 'Q', 4, 3, 0, 3], ['M', 0, 3, 'Q', 4, 3, 4, 6], ['M', 0, 0, 'L', 0, 6]], L: [['M', 0, 0, 'L', 0, 6, 'L', 4, 6]],
  M: [['M', 2.5, 5, 'L', 2.5, 1.25, 'A', 3.75, 1.25, 1.25, 180, 360, 'L', 5, 6], ['M', 0, 6, 'L', 0, 1.25, 'A', 1.25, 1.25, 1.25, 180, 360, 'L', 2.5, 5]], N: [['M', 0, 6, 'L', 0, 0, 'L', 4, 6, 'L', 4, 0]],
  O: [['M', 2, 0, 'A', 2, 2, 2, -90, 0, 'L', 4, 4, 'A', 2, 4, 2, 0, 180, 'L', 0, 2, 'A', 2, 2, 2, 180, 270]], P: [['M', 0, 6, 'L', 0, 0, 'L', 2.2, 0, 'A', 2.2, 1.8, 1.8, -90, 90, 'L', 0, 3.6]],
  Q: [['M', 2, 0, 'A', 2, 2, 2, -90, 0, 'L', 4, 4, 'A', 2, 4, 2, 0, 180, 'L', 0, 2, 'A', 2, 2, 2, 180, 270], ['M', 2.6, 4.4, 'L', 4.4, 6.4]], R: [['M', 1.6, 3.4, 'L', 4, 6], ['M', 0, 6, 'L', 0, 0, 'L', 2.2, 0, 'A', 2.2, 1.7, 1.7, -90, 90, 'L', 0, 3.4]],
  S: [['M', 3.88, 1.24, 'A', 2.4, 1.5, 1.5, -10, -90, 'L', 1.5, 0, 'A', 1.5, 1.5, 1.5, -90, -270, 'L', 2.5, 3, 'A', 2.5, 4.5, 1.5, -90, 90, 'L', 1.6, 6, 'A', 1.6, 4.5, 1.5, 90, 170]], T: [['M', 2, 0, 'L', 2, 6], ['M', 0, 0, 'L', 4, 0]],
  U: [['M', 0, 0, 'L', 0, 4, 'A', 2, 4, 2, 180, 0, 'L', 4, 0]], V: [['M', 0, 0, 'L', 2, 6, 'L', 4, 0]], W: [['M', 2.5, 1, 'L', 2.5, 4.75, 'A', 3.75, 4.75, 1.25, 180, 0, 'L', 5, 0], ['M', 0, 0, 'L', 0, 4.75, 'A', 1.25, 4.75, 1.25, 180, 0, 'L', 2.5, 1]],
  X: [['M', 0, 0, 'Q', 4, 3, 0, 6], ['M', 4, 0, 'Q', 0, 3, 4, 6]], Y: [['M', 2, 3.4, 'L', 2, 6], ['M', 0, 0, 'L', 0, 1.4, 'A', 2, 1.4, 2, 180, 0, 'L', 4, 0]], Z: [['M', 0, 0, 'L', 4, 0, 'L', 0, 6, 'L', 4, 6]],
  0: [['M', 2, 0, 'A', 2, 2, 2, -90, 0, 'L', 4, 4, 'A', 2, 4, 2, 0, 180, 'L', 0, 2, 'A', 2, 2, 2, 180, 270]], 1: [['M', 0.6, 6, 'L', 3.8, 6], ['M', 0.6, 1.4, 'L', 2.2, 0, 'L', 2.2, 6]],
  2: [['M', 0, 1.8, 'A', 2, 2, 2, 185, 360, 'Q', 4, 3.4, 2, 4.4, 'L', 0, 6, 'L', 4, 6]], 3: [['M', 0.9, 3, 'L', 2.4, 3, 'A', 2.4, 4.5, 1.5, -90, 90, 'L', 0, 6], ['M', 0, 0, 'L', 2.4, 0, 'A', 2.4, 1.5, 1.5, -90, 90, 'L', 0.9, 3]],
  4: [['M', 0, 0, 'L', 0, 3.8, 'L', 4, 3.8], ['M', 3, 1.6, 'L', 3, 6]], 5: [['M', 3.8, 0, 'L', 0.2, 0, 'L', 0.2, 2.6, 'L', 2.2, 2.6, 'A', 2.2, 4.3, 1.7, -90, 90, 'L', 0, 6]], 6: [['M', 3.4, 0, 'Q', 0, 1, 0, 4, 'A', 2, 4, 2, 180, 540]],
  7: [['M', 0, 0, 'L', 4, 0, 'Q', 2, 2.6, 1.6, 6]], 8: [['M', 2, 2.8, 'A', 2, 1.4, 1.4, 90, 450], ['M', 2, 2.8, 'A', 2, 4.4, 1.6, -90, 270]], 9: [['M', 0.6, 6, 'Q', 4, 5, 4, 2, 'A', 2, 2, 2, 0, -360]],
  '!': [['M', 2, 0, 'L', 2, 4], ['M', 2, 5.7, 'L', 2, 6]], '?': [['M', 0, 2, 'A', 2, 2, 2, 180, 360, 'Q', 4, 3.2, 2, 3.8, 'L', 2, 4.4], ['M', 2, 5.7, 'L', 2, 6]], '+': [['M', 2, 1.2, 'L', 2, 4.8], ['M', 0.2, 3, 'L', 3.8, 3]], '-': [['M', 0.4, 3, 'L', 3.6, 3]],
  '&': [['M', 4, 6, 'L', 0.9, 2, 'A', 1.9, 1.3, 1.25, 145, 400, 'L', 0.7, 3.4, 'A', 1.7, 4.4, 1.5, 220, 80, 'Q', 3.6, 5.9, 4, 3.4]],
};
export const LINE_STYLES = ['bands', 'lines', 'ribbon', 'spring', 'cloud', 'beads', 'pixel'];
export const canDraw = (ch, mode) => (mode === 'block' ? !!ch.trim() : !!LINES[plain(ch)]);

/** Os comandos viram pontos a cada passo, com a direção de cada um. */
function flatten(cmd, step = 0.05) {
  const P = [];
  const put = (x, y) => {
    const q = P.at(-1);
    if (!q || Math.hypot(q[0] - x, q[1] - y) > 1e-4) P.push([x, y]);
  };
  const curve = (f, n) => {
    for (let i = 1; i <= n; i++) put(...f(i / n));
  };
  for (let i = 0; i < cmd.length; ) {
    const k = cmd[i];
    const [x0, y0] = P.at(-1) || [0, 0];
    const v = cmd.slice(i + 1, i + 6);
    if (k === 'M') (put(v[0], v[1]), (i += 3));
    else if (k === 'L') (curve((t) => [x0 + (v[0] - x0) * t, y0 + (v[1] - y0) * t], Math.max(1, Math.round(Math.hypot(v[0] - x0, v[1] - y0) / step))), (i += 3));
    else if (k === 'Q') (curve((t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * v[0] + t * t * v[2], (1 - t) ** 2 * y0 + 2 * t * (1 - t) * v[1] + t * t * v[3]], Math.round(4 / step)), (i += 5));
    else {
      const [cx, cy, r, a, b] = v;
      curve((t) => { const q = ((a + (b - a) * t) * Math.PI) / 180; return [cx + Math.cos(q) * r, cy + Math.sin(q) * r]; }, Math.max(4, Math.round((Math.abs(b - a) * Math.PI * r) / 180 / step)));
      i += 6;
    }
  }
  const closed = P.length > 3 && Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 0.02;
  if (closed) P[P.length - 1] = [...P[0]];
  let len = 0;
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  let part = 0;
  const pts = P.map((p, i) => {
    if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]);
    const a = i ? dir(P[i - 1], p) : closed ? dir(P[P.length - 2], p) : dir(p, P[1]);
    const b = i < P.length - 1 ? dir(p, P[i + 1]) : closed ? dir(p, P[1]) : a;
    const m = [a[0] + b[0], a[1] + b[1]];
    const l = Math.hypot(...m) || 1;
    const cos = Math.max(0.35, l / 2); // na quina a faixa abre até o encontro
    const bend = a[0] * b[0] + a[1] * b[1];
    const turn = bend < 0.8 && i > 0 && i < P.length - 1;
    if (turn) part += 1;
    return { x: p[0], y: p[1], nx: -m[1] / l / cos, ny: m[0] / l / cos, len, part, turn, sharp: turn && bend < -0.05 };
  });
  return { pts, len, closed };
}
const flat = new Map();
const strokesOf = (ch) => {
  const k = plain(ch);
  if (!LINES[k]) return null;
  if (!flat.has(k)) flat.set(k, LINES[k].map((c) => flatten(c)));
  return flat.get(k);
};

// ---------- monta e desenha ----------
export const GLYPH_ZERO = {
  ...BARS_ZERO,
  gFills: FILLS_START.join(' '), gSoft: 55, gDot: 60, gLine: 30, gFine: 45, gGap: 0, gMini: 0, gClear: 0, gPill: 100, gShade: 50, gFull: 0, gCells: {},
  gStyle: 'bands', gWide: 34, gBands: 4, gWavy: 0, gWaves: 14, gCoils: 22, gDepth: 0, gAng: 225, gDeco: 0, gDecoSize: 40, gRound: true, gOwn: 0, gMix: false, gEven: false, gBig: false, gNear: false, gCard: 0, gPix: 7, gPlot: 60, gLoose2: 30,
};
export const GLYPH_RANGES = { ...BARS_RANGES, gSoft: [0, 100], gDot: [0, 100], gLine: [0, 100], gFine: [0, 100], gGap: [0, 60], gMini: [0, 100], gClear: [0, 100], gPill: [0, 100], gShade: [0, 100], gFull: [0, 100], gWide: [8, 60], gBands: [1, 9], gWavy: [0, 100], gWaves: [2, 40], gCoils: [6, 60], gDepth: [0, 150], gAng: [0, 355], gDeco: [0, 60], gDecoSize: [10, 100], gOwn: [0, 8], gCard: [0, 100], gPix: [2, 20], gPlot: [0, 100], gLoose2: [0, 100] };
export const GLYPH_ENUMS = { gStyle: LINE_STYLES };

// cada letra com as próprias cores: quantas ela pega da paleta, em ordem sorteada
const ownColors = (o, i) => {
  const all = o.palette.colors.map((_, q) => q);
  if (!o.gOwn || all.length < 2) return all;
  // vizinhas na paleta: a letra fica numa família de cor só
  if (o.gNear) return Array.from({ length: Math.min(all.length, o.gOwn) }, (_, q) => (i * o.gOwn + q) % all.length);
  const R = rng(o.seed * 61 + i * 173 + 9);
  for (let q = all.length - 1; q > 0; q--) { const w = Math.floor(R() * (q + 1)); [all[q], all[w]] = [all[w], all[q]]; }
  return all.slice(0, Math.min(all.length, o.gOwn));
};
// cada letra com o próprio traço: jeitos que ficam bons sozinhos e um do lado do outro
const LOOKS = [
  { gStyle: 'spring', gCoils: 32, gBands: 1 }, { gStyle: 'cloud', gBands: 1, gDepth: 46 }, { gStyle: 'beads', gBands: 3 }, { gStyle: 'bands', gBands: 3 },
  { gStyle: 'ribbon', gBands: 1, gWavy: 16, gWaves: 10 }, { gStyle: 'lines', gBands: 3, gRound: false }, { gStyle: 'bands', gBands: 4, gWavy: 78, gWaves: 9, gRound: false },
  { gStyle: 'cloud', gBands: 2 }, { gStyle: 'bands', gBands: 1, gDepth: 60, gRound: false }, { gStyle: 'spring', gCoils: 46, gBands: 4 }, { gStyle: 'ribbon', gBands: 1 },
  { gStyle: 'bands', gBands: 6, gWavy: 14, gWaves: 22 }, { gStyle: 'lines', gBands: 4, gDepth: 30, gRound: false }, { gStyle: 'bands', gBands: 4 }, { gStyle: 'ribbon', gBands: 1, gDepth: 44, gWavy: 14, gWaves: 12 },
];
const ownLook = (o, i) => {
  if (!o.gMix) return o;
  const n = LOOKS.length;
  const turn = Math.floor(i / n);
  const from = Math.floor(rng(o.seed * 7 + turn * 31)() * n);
  const look = LOOKS[(from + i * 4) % n]; // 4 e 15 não têm divisor comum: a volta passa por todos sem repetir vizinho
  return { ...o, gWavy: 0, gDepth: 0, gRound: true, ...look };
};

const linesOf = (text) => {
  const L = String(text || '').split('\n').map((l) => [...l.trim()]).filter((l) => l.length);
  return L.length ? L.slice(0, 6).map((l) => l.slice(0, 12)) : [['K']];
};

/** Todos os blocos da peça, em unidades de bloco: usado pra desenhar, clicar e montar o painel. */
export function planBlocks(o) {
  const cells = [];
  const pool = String(o.gFills || '').split(' ').filter((k) => FILLS[k]);
  const fills = pool.length ? pool : ['flat'];
  const nC = Math.max(1, o.palette.colors.length);
  const rows = [];
  let li = 0;
  for (const line of linesOf(o.text)) {
    let x = 0;
    let tall = 0;
    for (const ch of line) {
      const map = (!o.gClear && o.gBig && Object.hasOwn(BIG, plain(ch)) ? BIG[plain(ch)] : o.gClear && Object.hasOwn(CLEAR, plain(ch)) ? CLEAR[plain(ch)] : Object.hasOwn(BLOCKS, plain(ch)) ? BLOCKS[plain(ch)] : ch === ' ' ? '../../../..' : fromFont(ch, o.font)).split('/');
      const n = Math.max(...map.map((r) => r.length));
      const k = 4 / map.length; // letra vinda da fonte tem mais blocos na mesma altura
      const R = rng(o.seed * 131 + li * 977 + 5);
      const mineC = ownColors(o, li);
      const nC = mineC.length;
      let was = '';
      const above = [];
      map.forEach((r, j) => {
        for (let i = 0; i < n; i++) {
          const [f, turn] = CODE[r[i]] || ['none', 0];
          const list = fit(f, fills);
          let p = list[Math.floor(R() * list.length)];
          for (let q = 0; q < 6 && list.length > 2 && (p === was || p === above[i]); q++) p = list[Math.floor(R() * list.length)];
          const c = [];
          const first = Math.floor(R() * nC);
          for (let q = 0; q < 4; q++) c.push((first + q * (nC > 4 && R() < 0.5 ? 2 : 1)) % nC);
          if (nC > 1 && c[1] === c[0]) c[1] = (c[0] + 1) % nC;
          if (nC > 2 && (c[2] === c[0] || c[2] === c[1])) c[2] = [...Array(nC).keys()].find((q) => q !== c[0] && q !== c[1]);
          for (let q = 0; q < 4; q++) c[q] = mineC[c[q]];
          const id = `${li}_${i}_${j}`;
          const base = { f, r: turn, p, q: CORNER.includes(p) ? turn : Math.floor(R() * 4), c, seed: 1 + Math.floor(R() * 9999) };
          const mini = R();
          const mine = o.gCells?.[id];
          const cell = { id, li, x: x + i * k, y: j * k, s: k, ...base, ...(mine || {}) };
          if (mine?.f && !mine.p && cell.f !== 'pie' && CORNER.includes(cell.p)) cell.p = 'flat';
          cell.mini = f === 'sq' && !mine && mini < (o.gMini || 0) / 100;
          if (f !== 'none') ((was = p), (above[i] = p));
          cells.push(cell);
        }
      });
      x += n * k + 0.5;
      tall = Math.max(tall, map.length * k);
      li += 1;
    }
    rows.push({ w: x - 0.5, h: tall, to: cells.length });
  }
  // centraliza cada linha
  const W = Math.max(...rows.map((r) => r.w));
  let from = 0;
  let y = 0;
  for (const r of rows) {
    const dx = o.align === 'left' ? 0 : o.align === 'right' ? W - r.w : (W - r.w) / 2;
    for (; from < r.to; from++) ((cells[from].x += dx), (cells[from].y += y));
    y += r.h + 0.5;
  }
  return { cells, w: W, h: y - 0.5 };
}

const inkOf = (pal) => {
  const lum = (h) => { const v = parseInt(h.slice(1), 16); return (v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11; };
  return [...pal.colors, pal.bg].sort((a, b) => lum(a) - lum(b));
};

/** Um bloco no 0,0, com lado s. */
export function drawBlock(g, cell, s, o) {
  if (cell.f === 'none') return;
  const pal = o.palette;
  const at = (i) => (typeof i === 'string' ? i : pal.colors[i % pal.colors.length] || pal.bg);
  g.save();
  formPath(g, cell.f, cell.r, s);
  g.clip();
  if (cell.mini) {
    const R = rng(cell.seed);
    const k = s / 2;
    const list = ['petals', 'check', 'teeth', 'pies', 'spots', 'target', 'frame', 'hour', 'curve', 'spark', 'stripes', 'heart'];
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        g.save();
        g.translate(i * k, j * k);
        const first = Math.floor(R() * (o.gOwn ? 4 : pal.colors.length));
        drawBlock(g, { f: 'sq', r: 0, p: list[Math.floor(R() * list.length)], q: Math.floor(R() * 4), c: [0, 1, 2, 3].map((q) => (o.gOwn ? cell.c[(first + q) % 4] : first + q)), seed: cell.seed + i + j * 2 }, k, { ...o, gFine: 30 });
        g.restore();
      }
  } else {
    const [, , draw] = FILLS[cell.p] || FILLS.flat;
    const C = cell.c.map(at);
    // linha fina precisa aparecer: a cor mais distante do fundo do bloco
    if (['arcs', 'fan', 'rings', 'star'].includes(cell.p) && !cell.own) {
      const dark = inkOf(pal);
      C[1] = C[0] === dark[0] ? dark.at(-1) : dark[0];
    }
    if (['stripes', 'check'].includes(cell.p) && !cell.own) C[3] = pal.bg;
    g.translate(s / 2, s / 2);
    g.rotate(((cell.q || 0) * Math.PI) / 2 + (cell.spin || 0));
    g.translate(-s / 2, -s / 2);
    draw(g, s, C, { soft: o.gSoft, dot: o.gDot, line: o.gLine, fine: o.gFine, seed: cell.seed });
  }
  g.restore();
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Onde cada bloco está agora: x, y em blocos, escala e giro do desenho. */
function moveOf(cell, o, t, P, plan) {
  if (o.motion === 'none') return null;
  const u = (((t * (o.speed || 1)) / P) % 1 + 1) % 1;
  const k = o.amount / 100;
  const lag = (cell.x + cell.y * 0.7) / (plan.w + plan.h * 0.7);
  if (o.motion === 'wave') return { y: Math.sin((u - lag) * TAU) * 0.35 * k };
  if (o.motion === 'spin') return { spin: (ease(Math.min(1, Math.max(0, (u * 1.6 - lag * 0.6)))) * Math.PI) / 2 * Math.max(1, Math.round(k * 4)) };
  if (o.motion === 'breathe') return { sc: 1 - (0.5 - 0.5 * Math.cos((u - lag) * TAU)) * Math.min(0.9, k * 0.8) };
  const R = rng(cell.seed + 3);
  const go = Math.min(1, Math.max(0, Math.min(u, 1 - u) * 5 - R() * 0.9)); // entra, fica e sai: a volta fecha
  if (o.motion === 'type') return { sc: go > 0.02 ? 1 : 0 };
  if (o.motion === 'fall') return { y: -(1 - ease(go)) * (plan.h + 2), sc: 1 };
  const a = R() * TAU;
  const far = (1 - ease(go)) * (2 + 6 * k);
  return { x: Math.cos(a) * far, y: Math.sin(a) * far, sc: ease(go), turn: (1 - ease(go)) * 3 };
}

export function createGlyph() {
  let last = null; // { plan, k, ox, oy } da tela, pro clique
  const sprites = new Map();
  let spriteSig = '';

  function place(w, h, W, H, o, room = 0, em = 7) {
    const k = sized(o, Math.min((W * 0.86) / (w + room), (H * 0.86) / (h + room)), Math.min(W, H), em);
    return { k, ox: (W - w * k) / 2, oy: (H - h * k) / 2 };
  }

  /** O bloco pronto numa imagem: com movimento, o desenho não é refeito a cada quadro. */
  function sprite(cell, s, o) {
    const sig = [Math.round(s), o.palette.bg, ...o.palette.colors, o.gSoft, o.gDot, o.gLine, o.gFine].join();
    if (sig !== spriteSig) (sprites.clear(), (spriteSig = sig));
    const key = JSON.stringify([cell.f, cell.r, cell.p, cell.q, cell.c, cell.seed, cell.mini, cell.own]);
    let c = sprites.get(key);
    if (!c) {
      if (sprites.size > 400) sprites.clear();
      c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(s)), height: Math.max(1, Math.ceil(s)) });
      drawBlock(c.getContext('2d'), cell, Math.max(1, Math.ceil(s)), o);
      sprites.set(key, c);
    }
    return c;
  }

  function deco(g, W, H, k, o, t, P, busy) {
    if (!o.gDeco) return;
    const R = rng(o.seed + 41);
    const cs = o.palette.colors;
    let done = 0;
    for (let tries = 0; done < o.gDeco && tries < o.gDeco * 14; tries++) {
      const [x, y] = [W * (0.03 + R() * 0.94), H * (0.03 + R() * 0.94)];
      const big = R() ** 3;
      const r = k * (0.08 + big * 0.55) * (o.gDecoSize / 50) * o.gScale;
      const id = SYMBOLS[Math.floor(R() * SYMBOLS.length)];
      const c = cs[Math.floor(R() * cs.length)];
      const lag = R();
      if (busy(x, y, r)) continue;
      done += 1;
      const u = o.motion === 'none' ? 1 : 0.7 + 0.3 * Math.sin((((t * (o.speed || 1)) / P) + lag) * TAU);
      symbol(g, big < 0.12 ? (id === 'heart' ? 'dot' : id) : id, x, y, r * u, c);
    }
  }

  // cartão de canto redondo atrás da letra: o fundo, um tom mais claro
  function card(g, W, H, o) {
    const m = Math.min(W, H) * 0.035;
    const v = parseInt(o.palette.bg.slice(1), 16);
    const [r, q, b] = [v >> 16, (v >> 8) & 255, v & 255];
    const lit = r * 0.3 + q * 0.59 + b * 0.11 > 128;
    const c = '#' + [r, q, b].map((e) => Math.round(lit ? e + (255 - e) * 0.7 : e * 0.8).toString(16).padStart(2, '0')).join('');
    g.save();
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(m, m, W - m * 2, H - m * 2, (Math.min(W, H) / 2 - m) * (o.gCard / 100));
    g.fill();
    g.restore();
  }

  // símbolos em volta de cada letra, nos cantos livres da casa dela
  function around(g, letters, k, wide, cellW, gapX, lh, o, busy) {
    const cs = o.palette.colors;
    const each = Math.max(1, Math.round(o.gDeco / Math.max(1, letters.length) * 2));
    const [bw, bh] = [((cellW + gapX) / 2) * k, (lh / 2) * k];
    for (const L of letters) {
      const R = rng(o.seed * 41 + L.i * 331 + 3);
      const put = [];
      for (let tries = 0; put.length < each * 2 && tries < 160; tries++) {
        const big = put.length < each;
        const r = k * (big ? 0.75 - tries * 0.003 : 0.1 + R() * 0.08) * (o.gDecoSize / 60);
        const [x, y] = [L.cx + (R() * 2 - 1) * (bw - r * 0.7), L.cy + (R() * 2 - 1) * (bh - r * 0.7)];
        if (busy(x, y, r * 1.12) || put.some((p) => Math.hypot(p[0] - x, p[1] - y) < p[2] + r)) continue;
        put.push([x, y, r]);
        const id = big ? SYMBOLS[Math.floor(R() * SYMBOLS.length)] : 'dot';
        symbol(g, id, x, y, r, big ? cs[Math.floor(R() * cs.length)] : cs[(L.i + put.length) % cs.length]);
      }
    }
  }

  /** Peças translúcidas: pílulas que cobrem de um a três blocos e se somam onde cruzam. */
  function clear(g, plan, { k, ox, oy }, o, t, P) {
    const cs = o.palette.colors;
    const lum = (c) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
    const light = lum(o.palette.bg) > 128;
    const have = new Map(plan.cells.filter((c) => c.f !== 'none' || rng(c.seed + 77)() < o.gFull / 100).map((c) => [c.id, c]));
    const pieces = [];
    const over = new Map(); // quantas peças já passam em cada casa: três viram mancha
    const many = (li, i, j) => over.get([li, i, j].join('_')) || 0;
    for (const cell of have.values()) {
      const R = rng(cell.seed + 3);
      const [li, i, j] = cell.id.split('_').map(Number);
      if (many(li, i, j) > 1) continue;
      const go = (dx, dy) => { let n = 0; while (n < 2 && have.has([li, i + dx * (n + 1), j + dy * (n + 1)].join('_')) && many(li, i + dx * (n + 1), j + dy * (n + 1)) < 2 && R() < 0.78) n++; return n; };
      const wide = go(1, 0);
      const tall = wide && R() < 0.6 ? 0 : go(0, 1);
      const full = tall && wide && ![...Array((wide + 1) * (tall + 1)).keys()].every((q) => have.has([li, i + (q % (wide + 1)), j + Math.floor(q / (wide + 1))].join('_')));
      for (let q = 0; q <= (full ? 0 : wide); q++) for (let w = 0; w <= tall; w++) over.set([li, i + q, j + w].join('_'), many(li, i + q, j + w) + 1);
      const m = moveOf(cell, o, t, P, plan) || {};
      const cut = R() < 0.35 && o.gPill < 90 ? 0.5 : 1;
      pieces.push({ x: ox + (cell.x + (m.x || 0)) * k, y: oy + (cell.y + (m.y || 0)) * k, w: (full ? 1 : wide + 1) * cell.s * k * (m.sc ?? 1), h: (tall + 1) * cell.s * k * (m.sc ?? 1) * cut, c: cs[(li * 2 + Math.floor(R() * R() * 3.4) + o.seed) % cs.length], c2: cs[(li * 2 + 1 + Math.floor(R() * 2) + o.seed) % cs.length], r: R(), s: cell.s * k });
    }
    const pill = (p, dx = 0, dy = 0, grow = 0) => {
      const [x, y, w, h] = [p.x + dx - grow, p.y + dy - grow, p.w + grow * 2, p.h + grow * 2];
      const r = Math.min(w, h) * 0.5 * (o.gPill / 100) * (o.gPill < 90 && p.r < 0.4 ? 0.2 : 1);
      g.beginPath();
      g.moveTo(x + r, y);
      g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
      g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
      g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
      g.closePath();
    };
    g.save();
    // a sombra é a própria peça, crescendo e sumindo: continua vetor no arquivo
    if (o.gShade) for (const p of pieces) for (let q = 7; q > 0; q--) { g.globalAlpha = (o.gShade / 100) * 0.035; g.fillStyle = light ? p.c : '#000000'; pill(p, p.s * 0.16, p.s * 0.2, (q / 7) * p.s * 0.22); g.fill(); }
    const see = 1 - 0.4 * (o.gClear / 100);
    for (const p of pieces) {
      // embaixo, a cor do fundo segura a peça; em cima, a cor dela em degradê
      const d = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      d.addColorStop(0, p.c);
      d.addColorStop(0.5 + 0.5 * (1 - o.gSoft / 100), p.c);
      d.addColorStop(1, o.gSoft ? p.c2 : p.c);
      g.globalAlpha = see;
      g.globalCompositeOperation = o.gClear > 15 ? (light ? 'multiply' : 'screen') : 'source-over';
      g.fillStyle = d;
      pill(p);
      g.fill();
    }
    // o fio de luz na borda
    if (o.gShade) {
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#ffffff';
      g.globalAlpha = 0.004 * o.gShade;
      for (const p of pieces) { g.lineWidth = p.s * 0.022; pill(p, 0, 0, -p.s * 0.03); g.stroke(); }
    }
    g.restore();
  }

  function blocks(g, W, H, o, t, P, live) {
    const plan = planBlocks(o);
    const at = place(plan.w, plan.h, W, H, o);
    if (live) last = { plan, ...at };
    const { k, ox, oy } = at;
    if (o.gCard) card(g, W, H, o);
    deco(g, W, H, k, { ...o, gScale: 1 }, t, P, (x, y, r) => plan.cells.some((c) => c.f !== 'none' && x + r > ox + c.x * k && x - r < ox + (c.x + c.s) * k && y + r > oy + c.y * k && y - r < oy + (c.y + c.s) * k));
    const gap = (o.gGap / 100) * 0.9;
    if (o.gClear) clear(g, plan, at, o, t, P);
    else for (const cell of plan.cells) {
      if (cell.f === 'none') continue;
      const m = moveOf(cell, o, t, P, plan) || {};
      // no pixel certo: bloco vizinho encosta sem fresta
      const [x0, x1] = [Math.round(ox + cell.x * k), Math.round(ox + (cell.x + cell.s) * k)];
      const y0 = Math.round(oy + cell.y * k);
      const s = (x1 - x0) * (1 - gap) * (m.sc ?? 1);
      if (s < 0.5) continue;
      const cx = (x0 + x1) / 2 + (m.x || 0) * k;
      const cy = y0 + (x1 - x0) / 2 + (m.y || 0) * k;
      if (o.gDepth) side(g, cell, cx, cy, s, k, o);
      g.save();
      g.translate(cx, cy);
      if (m.turn) g.rotate(m.turn);
      g.translate(-s / 2, -s / 2);
      if (live && g.drawImage && !m.spin) g.drawImage(sprite(cell, (x1 - x0) * (1 - gap), o), 0, 0, s, s);
      else drawBlock(g, m.spin ? { ...cell, spin: m.spin } : cell, s, o);
      g.restore();
    }
    if (!live || !o.gShow) return;
    // a grade de editar: só na tela, nunca no arquivo
    const ink = inkOf(o.palette);
    const c = ink[0] === o.palette.bg ? ink.at(-1) : ink[0];
    g.save();
    g.strokeStyle = c;
    for (const cell of plan.cells) {
      const on = cell.id === o.gSel;
      if (!on && cell.f !== 'none') continue;
      g.globalAlpha = on ? 1 : 0.28;
      g.lineWidth = on ? Math.max(3, k * 0.035) : Math.max(1, k * 0.008);
      g.strokeRect(ox + cell.x * k, oy + cell.y * k, cell.s * k, cell.s * k);
    }
    g.restore();
  }
  // o volume dos blocos: a silhueta repetida pra trás, na cor mais escura do bloco
  function side(g, cell, cx, cy, s, k, o) {
    const a = (o.gAng * Math.PI) / 180;
    const far = (o.gDepth / 100) * k * 0.5;
    const dark = inkOf(o.palette).filter((c) => c !== o.palette.bg);
    const C = o.palette.colors[(cell.c[0] + 1) % o.palette.colors.length];
    const n = Math.max(2, Math.ceil(far / Math.max(1, k * 0.012)));
    for (let i = n; i > 0; i--) {
      g.save();
      g.translate(cx - s / 2 + (Math.cos(a) * far * i) / n, cy - s / 2 + (Math.sin(a) * far * i) / n);
      formPath(g, cell.f, cell.r, s);
      g.fillStyle = C === o.palette.bg ? dark[0] : C;
      g.fill();
      g.restore();
    }
  }

  // ---- traço ----
  function strokes(g, W, H, o, t, P) {
    const rows = linesOf(o.text).map((l) => l.map((ch) => ({ ch, S: strokesOf(ch) })).filter((q) => q.S || q.ch === ' '));
    const wide = (o.gWide / 100) * 4; // largura do traço, na caixa de 4 × 6
    const gapX = wide * 0.35 + 0.35;
    const size = (q) => (q.S ? Math.max(...q.S.flatMap((s) => s.pts.map((p) => p.x))) - Math.min(...q.S.flatMap((s) => s.pts.map((p) => p.x))) + wide : 2);
    const left = (q) => (q.S ? Math.min(...q.S.flatMap((s) => s.pts.map((p) => p.x))) : 0);
    const cellW = o.gEven ? Math.max(1, ...rows.flat().map(size)) : 0;
    const span = (q) => cellW || size(q);
    const ws = rows.map((l) => l.reduce((a, q) => a + span(q) + gapX, -gapX));
    const w = Math.max(1, ...ws);
    const lh = 6 + wide + gapX;
    const h = Math.max(1, rows.length * lh - gapX);
    const a = (o.gAng * Math.PI) / 180;
    const deep = (o.gDepth / 100) * 2;
    const [dx, dy] = [Math.cos(a) * deep, Math.sin(a) * deep];
    const k = sized(o, Math.min((W * 0.86) / (w + Math.abs(dx)), (H * 0.86) / (h + Math.abs(dy))), Math.min(W, H), 8.5);
    const ox = (W - (w + dx) * k) / 2;
    const oy = (H - (h + dy) * k) / 2;
    const u = o.motion === 'none' ? 0 : (((t * (o.speed || 1)) / P) % 1 + 1) % 1;
    const letters = [];
    rows.forEach((l, j) => {
      let x = o.align === 'left' ? 0 : o.align === 'right' ? w - ws[j] : (w - ws[j]) / 2;
      l.forEach((q) => {
        if (q.S) letters.push({ S: q.S, cx: ox + (x + span(q) / 2) * k, cy: oy + (j * lh + 3 + wide / 2) * k, x: ox + (x + (span(q) - size(q)) / 2 + wide / 2 - left(q)) * k, y: oy + (j * lh + wide / 2) * k, i: letters.length });
        x += span(q) + gapX;
      });
    });
    // papel quadriculado atrás do traço em pixel
    if (o.gStyle === 'pixel' && o.gPlot && !o.gMix) {
      const e = ((wide / 2) * 2 * k) / (o.gPix || 7) * 4;
      const v = inkOf(o.palette);
      g.save();
      g.strokeStyle = v[0] === o.palette.bg ? v.at(-1) : v[0];
      g.globalAlpha = o.gPlot / 100;
      g.lineWidth = Math.max(1, Math.min(W, H) * 0.0012);
      g.beginPath();
      for (let x = (letters[0]?.x ?? 0) % e; x < W; x += e) (g.moveTo(x, 0), g.lineTo(x, H));
      for (let y = (letters[0]?.y ?? 0) % e; y < H; y += e) (g.moveTo(0, y), g.lineTo(W, y));
      g.stroke();
      g.restore();
    }
    const busy = (x, y, r) => letters.some((L) => L.S.some((s) => s.pts.some((p, i) => i % 6 === 0 && Math.hypot(L.x + p.x * k - x, L.y + p.y * k - y) < (wide / 2) * k + r)));
    if (cellW && o.gDeco) around(g, letters, k, wide, cellW, gapX, lh, o, busy);
    else deco(g, W, H, k, { ...o, gScale: 0.9 }, t, P, busy);
    for (const L of letters) {
      const own = ownLook(o, L.i);
      const pal = { ...o.palette, colors: ownColors(o, L.i).map((q) => o.palette.colors[q]) };
      const deepL = (own.gDepth / 100) * 2;
      const [ddx, ddy] = [Math.cos(a) * deepL, Math.sin(a) * deepL];
      const lag = L.i / Math.max(1, letters.length);
      const up = o.motion === 'wave' ? Math.sin((u - lag * 0.5) * TAU) * 0.4 * (o.amount / 100) * k : 0;
      const sc = o.motion === 'breathe' ? 1 - (0.5 - 0.5 * Math.cos((u - lag) * TAU)) * 0.4 * (o.amount / 100) : 1;
      // escrever, montar e cair: o traço se desenha e se apaga
      const drawn = ['type', 'assemble', 'fall'].includes(o.motion) ? ease(Math.min(1, Math.min(u, 1 - u) * 2.6)) : 1;
      const run = o.motion === 'spin' ? u : 0;
      const step = Math.max(1, Math.round((deepL * k) / Math.max(1.5, k * 0.035)));
      const pen = (g2, i, front) => {
        g2.save();
        g2.translate(L.x + ddx * k * (i / Math.max(1, step)), L.y + up + ddy * k * (i / Math.max(1, step)));
        ink(g2, L.S, k * sc, wide * sc, { ...own, palette: pal }, { front, i: i / Math.max(1, step), drawn, run });
        g2.restore();
      };
      if (deepL) for (let i = step; i > 0; i--) pen(g, i, false);
      pen(g, 0, true);
    }
  }

  function ink(g, S, k, wide, o, { front, i, drawn, run }) {
    const C = o.palette.colors;
    const col = (n) => C[((Math.round(n) % C.length) + C.length) % C.length];
    // o lado do volume tem as próprias faixas, que correm pra trás
    const back = front ? null : o.gStyle === 'lines' ? col(1) : col(1 + (Math.floor(i * 5.99) % 2));
    const hw = wide / 2;
    const wavy = (o.gWavy / 100) * 0.5;
    const total = S.reduce((a, s) => a + s.len, 0);
    let gone = 0;
    const width = (p, base) => hw * (1 - wavy + wavy * Math.cos((p.len / base) * Math.max(1, Math.round((o.gWaves * base) / total)) * TAU + run * TAU));
    const edge = (pts, v, base) => pts.map((p) => { const q = width(p, base) * v; return [(p.x + p.nx * q) * k, (p.y + p.ny * q) * k]; });
    const strip = (pts, v0, v1, base, c) => {
      if (pts.length < 2) return;
      const A = edge(pts, v0, base);
      const B = edge(pts, v1, base).reverse();
      poly(g, [...A, ...B], c);
    };
    const cap = (p, c, v = 1) => disc(g, p.x * k, p.y * k, width(p, 1e9) * v * k, c);
    const cut = S.map((s) => {
      const has = Math.max(0, Math.min(s.len, total * drawn - gone));
      const base = gone;
      gone += s.len;
      return { ...s, base, pts: has >= s.len ? s.pts : s.pts.filter((p) => p.len <= has) };
    }).filter((s) => s.pts.length > 1);
    const style = o.gStyle;
    const n = Math.max(1, o.gBands);
    if (style === 'spring') {
      g.lineCap = 'round';
      const step = total / o.gCoils;
      for (const s of cut) {
        const m = Math.max(2, Math.round(s.len / step));
        const last = s.pts.length - 1;
        const N = m * 14;
        const at = (q) => {
          const f = (q / N) * last;
          const p = s.pts[Math.min(last, Math.round(f))];
          const a = (q / N) * m * TAU + run * TAU;
          const w = width(p, s.len);
          const l = Math.min(step * 0.9, hw * 0.6) * Math.sin(a);
          const [tx, ty] = [p.ny, -p.nx];
          return [(p.x + p.nx * w * Math.cos(a) + tx * l) * k, (p.y + p.ny * w * Math.cos(a) + ty * l) * k];
        };
        g.lineWidth = Math.max(1, step * k * 0.42);
        g.lineJoin = 'round';
        // a cor troca no fim de uma volta
        const every = Math.max(1, Math.round(m / Math.max(1, (n * s.len) / total)));
        for (let q = 0; q < m; q += every) {
          g.strokeStyle = back || col(Math.floor(((s.base / total) * n) + q / every));
          g.beginPath();
          for (let j = q * 14; j <= Math.min(N, (q + every) * 14); j++) (j === q * 14 ? g.moveTo : g.lineTo).call(g, ...at(j));
          g.stroke();
        }
      }
      return;
    }
    if (style === 'pixel') {
      // o traço em quadradinhos: só acende a casa que o traço cobre
      const e = (hw * 2) / (o.gPix || 7);
      const seen = new Map();
      for (const s of cut)
        for (const p of s.pts) {
          const m = Math.ceil(hw / e);
          for (let j = -m; j <= m; j++)
            for (let i = -m; i <= m; i++) {
              const [a, b] = [Math.floor(p.x / e) + i, Math.floor(p.y / e) + j];
              const d = Math.hypot((a + 0.5) * e - p.x, (b + 0.5) * e - p.y) / width(p, s.len);
              if (d > 1) continue;
              const key = `${a}_${b}`;
              const was = seen.get(key);
              if (!was || d < was.d) seen.set(key, { a, b, d, t: (s.base + (p.len || 0)) / total });
            }
        }
      const loose = (o.gLoose2 || 0) / 100;
      for (const { a, b, d, t } of seen.values()) {
        const h = rng((a + 500) * 7919 + (b + 500) * 104729 + o.seed)();
        const h2 = rng((a + 500) * 331 + (b + 500) * 7127 + o.seed)();
        // a cor muda ao longo do traço, com casas trocadas na passagem e na borda
        let c = Math.floor(t * n + run * n + (h - 0.5) * loose * 1.6);
        if (d > 0.74 && h2 < 0.25 + loose * 0.6) c += 1 + Math.floor(h * 3);
        else if (h2 > 1 - loose * 0.16) c += 2;
        g.fillStyle = back || col(((c % n) + n) % n);
        const z = back ? 1 : 0.9;
        g.fillRect((a + (1 - z) / 2) * e * k, (b + (1 - z) / 2) * e * k, e * k * z, e * k * z);
      }
      return;
    }
    if (style === 'cloud' || style === 'beads') {
      const lobes = [];
      for (const s of cut) {
        const gap = style === 'cloud' ? hw * 0.62 : hw * 1.05;
        const m = Math.max(1, Math.round(s.len / gap));
        for (let q = 0; q <= m - (s.closed ? 1 : 0); q++) {
          const p = s.pts[Math.min(s.pts.length - 1, Math.round((((q + (s.closed ? run : 0)) % (m + 0.001)) / m) * (s.pts.length - 1)))];
          lobes.push([p, q]);
        }
      }
      if (style === 'beads') {
        for (const [p, q] of lobes) for (let j = 0; j < (back ? 1 : n + 1); j++) disc(g, p.x * k, p.y * k, hw * 0.98 * k * (1 - j / (n + 1)), back || col(j + (q % 2) * (n > 2 ? 0 : 1)));
        return;
      }
      // nuvem: gomos dos dois lados, contorno por trás e o miolo cheio
      const round = (grow, c) => {
        for (const [p, q] of lobes)
          for (const v of [-1, 1]) {
            const r = hw * (0.44 + 0.1 * Math.sin(q * 2.4 + v)) + grow;
            disc(g, (p.x + p.nx * hw * 0.62 * v) * k, (p.y + p.ny * hw * 0.62 * v) * k, r * k, c);
          }
        for (const s of cut) strip(s.pts, -0.62, 0.62, s.len, c);
      };
      if (back) return round(0, back);
      for (let j = n - 1; j >= 0; j--) round((j * hw) / 9, col(j));
      return;
    }
    if (back) {
      for (const s of cut) (strip(s.pts, -1, 1, s.len, back), o.gRound && !s.closed && (cap(s.pts[0], back), cap(s.pts.at(-1), back)));
      return;
    }
    if (style === 'lines') {
      // linhas paralelas que contornam a letra: do mais largo pro mais fino
      const m = n * 2;
      for (let j = 0; j < m; j++) {
        const v = 1 - j / m;
        const c = j % 2 ? o.palette.bg : col(j / 2);
        for (const s of cut) (strip(s.pts, -v, v, s.len, c), !s.closed && (cap(s.pts[0], c, v), cap(s.pts.at(-1), c, v)));
      }
      return;
    }
    const ribbon = style === 'ribbon';
    const round = o.gRound && !ribbon;
    // a ponta é meio círculo com as mesmas faixas
    const end = (p, e, w, len) => {
      g.save();
      g.translate(p.x * k, p.y * k);
      g.rotate(Math.atan2(p.ny, p.nx) + (e ? 0 : Math.PI));
      const r = width(p, len) * k * Math.hypot(p.nx, p.ny);
      for (let j = 0; j < n; j++) {
        const [v0, v1] = [-1 + (2 * j) / n, -1 + (2 * (j + 1)) / n];
        const [y0, y1] = e ? [v0, v1] : [-v1, -v0];
        const arc = [];
        for (let q = 0; q <= 10; q++) {
          const v = y0 + ((y1 - y0) * q) / 10;
          arc.push([v * r, -Math.sqrt(Math.max(0, 1 - v * v)) * r]);
        }
        poly(g, [[y0 * r, r * 0.08], ...arc, [y1 * r, r * 0.08]], col(j + w));
      }
      g.restore();
    };
    for (const s of cut) {
      const cuts = [0];
      s.pts.forEach((p, q) => p.turn && (ribbon || p.sharp) && cuts.push(q));
      const last = s.pts.length - 1;
      if (ribbon && cuts.length === 1 && s.len > 5) cuts.push(Math.floor(last / 2));
      const parts = cuts.map((a, w) => [a, cuts[w + 1] ?? last, w]);
      const lay = ([a, b, w], to = b) => {
        let pts = s.pts.slice(a, to + 1);
        if (pts.length < 2) return;
        // cada pedaço termina reto, na direção dele
        const square = (p, q, out) => {
          const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          const [dx, dy] = [((q.x - p.x) / l) * out, ((q.y - p.y) / l) * out];
          const far = ribbon && p.turn && !p.sharp ? hw : 0;
          return { ...p, x: p.x - dx * far * out, y: p.y - dy * far * out, nx: -dy, ny: dx };
        };
        if (pts[0].turn && a) pts = [square(pts[0], pts[1], 1), ...pts.slice(1)];
        if (pts.at(-1).turn && to === b) pts = [...pts.slice(0, -1), square(pts.at(-1), pts.at(-2), -1)];
        for (let j = 0; j < n; j++) strip(pts, -1 + (2 * j) / n, -1 + (2 * (j + 1)) / n + (j < n - 1 ? 0.02 : 0), s.len, col(j + (ribbon ? w : 0)));
        if (!round || s.closed) return;
        if (a === 0 || pts[0].sharp) end(pts[0], 0, 0, s.len);
        if (to === b && (b === last || pts.at(-1).sharp)) end(pts.at(-1), 1, 0, s.len);
      };
      parts.forEach((p) => lay(p));
      const z = s.pts[last];
      const meet = s.closed ? -1 : s.pts.findIndex((p) => Math.hypot(p.x - z.x, p.y - z.y) < 0.12 && z.len - p.len > 1.5);
      if (meet >= 0) {
        const turn = s.pts.findIndex((p) => p.turn);
        lay(parts[0], turn > meet ? Math.max(meet, turn - Math.ceil(hw / 0.05)) : Math.min(parts[0][1], meet + Math.ceil(hw / 0.05)));
      }
    }
  }

  return {
    paint(g, W, H, o, t, P, live) {
      if (o.mode === 'block') blocks(g, W, H, o, t, P, live);
      else if (o.mode === 'bars') ((last = null), paintBars(g, W, H, o, t, P));
      else ((last = null), strokes(g, W, H, o, t, P));
    },
    /** O bloco que está embaixo do ponto, vazio também. */
    hit(x, y) {
      if (!last) return null;
      const { plan, k, ox, oy } = last;
      return plan.cells.find((c) => x >= ox + c.x * k && x < ox + (c.x + c.s) * k && y >= oy + c.y * k && y < oy + (c.y + c.s) * k) || null;
    },
    dispose: () => sprites.clear(),
  };
}
