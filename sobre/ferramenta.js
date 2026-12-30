// A ferramenta de cada página de busca: dither numa foto, um azulejo que repete
// uma grade com regras, retícula, op art, letras, som, glitch ou fita. Fora o
// glitch e a fita, que são feitos de pixel, tudo vira uma lista de formas, e a mesma lista desenha a tela, o
// PNG e o SVG. A foto não sai do aparelho.
import { K, C, R, B, hash } from '../src/ui/muralArt.js';
import { glyphFor } from '../src/modules/type/glyphs.js';

const WIDE = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f\uac00-\ud7af]/;
const KANJI = 18;
const stamps = new Map();
/** Uma letra do sistema em casas ligadas e desligadas, no formato do glyphFor. */
function stamp(ch) {
  if (stamps.has(ch)) return stamps.get(ch);
  const Z = 12; // pixels por casa
  const c = Object.assign(document.createElement('canvas'), { width: KANJI * Z, height: KANJI * Z });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `700 ${KANJI * Z * 1.04}px "Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",Meiryo,sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, c.width / 2, c.height / 2);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const rows = Array.from({ length: KANJI }, (_, j) => Array.from({ length: KANJI }, (_, i) => {
    let ink = 0;
    for (let y = 0; y < Z; y += 2) for (let x = 0; x < Z; x += 2) ink += data[((j * Z + y) * c.width + i * Z + x) * 4 + 3];
    return ink / (255 * (Z / 2) ** 2) > 0.42 ? '#' : '.';
  }).join(''));
  // letra latina no meio do japonês é estreita: tira as colunas vazias dos lados
  const on = rows.flatMap((r) => [...r].flatMap((c2, i) => (c2 === '#' ? [i] : [])));
  const thin = ch < '\u0250' && on.length ? [Math.min(...on), Math.max(...on) + 1] : [0, KANJI];
  const made = { rows: rows.map((r) => r.slice(...thin)), top: null, bottom: null };
  stamps.set(ch, made);
  return made;
}

// as formas do mural num quadrado de lado 1
const FORM = [
  'M0 0H1V1H0Z', 'M0 .5A.5 .5 0 0 1 1 .5A.5 .5 0 0 1 0 .5Z', 'M.5 0L1 .5L.5 1L0 .5Z',
  'M0 0L1 1H0Z', 'M0 0H1V1Z', 'M0 0H1A1 1 0 0 1 0 1Z', 'M1 1H0A1 1 0 0 1 1 0Z',
];
// [fundo, tintas]; no dither, da parte clara pra escura no preto e o contrário no resto
const INK = [[K, [C, R, B]], [C, [K, R, B]], [R, [K, C, K]], [B, [K, C, K]]];
const TONE = [[K, [C, R, B]], [C, [K, R, B]], [R, [K, K, K]], [B, [K, K, K]]];

const root = document.querySelector('.try');
const cv = root.querySelector('canvas');
const g = cv.getContext('2d');
const paths = FORM.map((d) => new Path2D(d));
const kind = root.dataset.tool;
const pixel = kind === 'glitch' || kind === 'vhs';
const val = (name) => root.querySelector(`[name="${name}"]:checked, input[type="range"][name="${name}"]`)?.value;
const num = (name) => +val(name);
const f = (x) => +x.toFixed(2);

let seed = kind === 'rules' ? 6 : 3;
let pic = null; // { w, h, img }
let grey = null;
const swap = new Map(); // forma trocada com um clique, por casa do azulejo

/** foto de exemplo: três bolas com luz, feitas aqui mesmo (em cor quando o efeito é de cor) */
function sample() {
  const color = pixel;
  const tints = [['#ffb3a6', R, '#4a0f08'], ['#fffef0', C, '#4a4838'], ['#c4e9fb', B, '#0c3245']];
  const c = document.createElement('canvas');
  c.width = c.height = color ? 1200 : 400;
  const q = c.getContext('2d');
  q.scale(c.width / 400, c.width / 400);
  const sky = q.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#000');
  sky.addColorStop(1, '#777');
  q.fillStyle = sky;
  q.fillRect(0, 0, 400, 400);
  for (const [i, [x, y, r]] of [[285, 120, 80], [165, 235, 135], [325, 320, 62]].entries()) {
    const [hi, mid, low] = color ? tints[i] : ['#fff', '#aaa', '#0c0c0c'];
    const l = q.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    l.addColorStop(0, hi);
    l.addColorStop(0.45, mid);
    l.addColorStop(1, low);
    q.fillStyle = l;
    q.beginPath();
    q.arc(x, y, r, 0, 7);
    q.fill();
  }
  return { w: c.width, h: c.height, img: c };
}

/** luz de 0 a 1 de cada casa, esticada pra usar do preto ao branco */
function light(cols, rows) {
  const id = cols + 'x' + rows;
  if (grey?.id === id && grey.pic === pic) return grey.v;
  // reduz pela metade até chegar perto: cada casa vira a média do pedaço dela
  let src = pic.img;
  let [w, h] = [pic.w, pic.h];
  while (w > cols * 2 && h > rows * 2) {
    const c = document.createElement('canvas');
    [w, h] = [c.width, c.height] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    c.getContext('2d').drawImage(src, 0, 0, w, h);
    src = c;
  }
  const c = document.createElement('canvas');
  [c.width, c.height] = [cols, rows];
  const q = c.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#fff';
  q.fillRect(0, 0, cols, rows);
  q.drawImage(src, 0, 0, cols, rows);
  const d = q.getImageData(0, 0, cols, rows).data;
  const v = new Float32Array(cols * rows);
  for (let i = 0; i < v.length; i++) v[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const s = [...v].sort((a, b) => a - b);
  const lo = s[(s.length * 0.02) | 0];
  const hi = s[(s.length * 0.98) | 0];
  if (hi - lo > 0.02) for (let i = 0; i < v.length; i++) v[i] = Math.max(0, Math.min(1, (v[i] - lo) / (hi - lo)));
  grey = { id, pic, v };
  return v;
}

/** { w, h, bg, list: [forma, x, y, largura, altura, giro, cor] } na medida pedida. A forma também pode ser um traçado pronto: [d, cor]. */
const MAKE = {
  dither(w0, h0, whole) {
    const fit = whole ? Math.max(w0, h0) / Math.max(pic.w, pic.h) : Math.min(w0 / pic.w, h0 / pic.h);
    const [w, h] = [pic.w * fit, pic.h * fit];
    const n = 140 - num('size'); // casas no lado maior
    const s = Math.max(w, h) / n;
    const [cols, rows] = [Math.max(1, Math.round(w / s)), Math.max(1, Math.round(h / s))];
    const v = light(cols, rows);
    const [bg, tone] = TONE[num('ink')];
    const [sx, sy] = [w / cols, h / rows];
    const hard = 1 + num('hard') / 25;
    const look = val('look');
    const list = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        let k = Math.max(0, Math.min(1, (v[j * cols + i] - 0.5) * hard + 0.5));
        if (bg !== K) k = 1 - k;
        const ink = tone[k > 0.66 ? 0 : k > 0.36 ? 1 : 2];
        const r = Math.sqrt(k);
        if (r < 0.12) continue;
        if (look === 'line') list.push([0, i * sx, (j + (1 - k) / 2) * sy, sx * 1.02, sy * k, 0, ink]);
        else list.push([look === 'dot' ? 1 : 1 + ((i % 2) * 2 + (j % 2)) % 4, (i + (1 - r) / 2) * sx, (j + (1 - r) / 2) * sy, sx * r, sy * r, 0, ink]);
      }
    return { w, h, bg, list };
  },
  tile(w, h, whole) {
    const n = num('grid');
    const [bg, inks] = INK[num('ink')];
    const cell = whole ? w / n : w / (n * num('times'));
    const list = [];
    for (let j = 0; whole ? j < n : j * cell < h; j++)
      for (let i = 0; whole ? i < n : i * cell < w - 0.5; i++) {
        const id = (i % n) + (j % n) * n;
        const form = ((hash(id, seed, 1) * 7) | 0) + (swap.get(id) || 0);
        list.push([form % 7, i * cell, j * cell, cell, cell, 0, inks[(hash(id, seed, 2) * 3) | 0]]);
      }
    return { w, h: whole ? w : h, bg, list };
  },
  // retícula: pontos em fila numa grade girada, do tamanho da sombra
  tone(w0, h0, whole) {
    const fit = whole ? Math.max(w0, h0) / Math.max(pic.w, pic.h) : Math.min(w0 / pic.w, h0 / pic.h);
    const [w, h] = [pic.w * fit, pic.h * fit];
    const s = Math.max(w, h) / (130 - num('size'));
    const [cols, rows] = [Math.max(1, Math.round(w / s)), Math.max(1, Math.round(h / s))];
    const v = light(cols, rows);
    const bg = TONE[num('ink')][0];
    const ink = bg === K ? C : K;
    const dark = bg !== K;
    const hard = 1 + num('hard') / 25;
    const look = val('look');
    const spin = num('angle');
    const [co, si] = [Math.cos((spin * Math.PI) / 180), Math.sin((spin * Math.PI) / 180)];
    const far = Math.ceil(Math.hypot(w, h) / 2 / s) + 1;
    const list = [];
    for (let j = -far; j <= far; j++)
      for (let i = -far; i <= far; i++) {
        const x = w / 2 + (i * co - j * si) * s;
        const y = h / 2 + (i * si + j * co) * s;
        if (x < -s || y < -s || x > w + s || y > h + s) continue;
        const at = Math.min(rows - 1, Math.max(0, (y / h * rows) | 0)) * cols + Math.min(cols - 1, Math.max(0, (x / w * cols) | 0));
        let k = Math.max(0, Math.min(1, (v[at] - 0.5) * hard + 0.5));
        if (dark) k = 1 - k;
        if (k < 0.02) continue;
        // no cheio o ponto passa da casa e encosta nos vizinhos, como na impressão
        if (look === 'line') list.push([0, x - s * 0.51, y - (s * k) / 2, s * 1.02, s * k, spin, ink]);
        else {
          const d = s * Math.sqrt(k) * (look === 'gem' ? 1.42 : 1.3);
          list.push([look === 'gem' ? 2 : 1, x - d / 2, y - d / 2, d, d, spin, ink]);
        }
      }
    return { w, h, bg, list };
  },
  optic(w, h) {
    const n = num('count');
    const force = num('force') / 100;
    const [bg, [ink, ink2]] = INK[num('ink')];
    const look = val('look');
    const spin = (num('spin') * Math.PI) / 180;
    const [co, si] = [Math.cos(spin), Math.sin(spin)];
    const side = Math.max(w, h) * 1.45; // cobre a tela mesmo girado
    const put = (x, y) => `${f(w / 2 + x * co - y * si)} ${f(h / 2 + x * si + y * co)}`;
    const line = (pts) => 'M' + pts.join('L') + 'Z';
    const list = [];
    const s = Math.min(w, h) / n;
    if (look === 'ball') {
      // uma, duas ou três esferas que empurram o xadrez pra fora
      const many = 1 + (seed % 3);
      const R0 = (Math.min(w, h) / 2) * (many === 1 ? 0.92 : 0.56);
      const balls = Array.from({ length: many }, (_, i) => {
        const a = (i / many) * 6.283 + seed * 0.9;
        const d = many === 1 ? 0 : Math.min(w, h) * 0.29;
        return [Math.cos(a) * d, Math.sin(a) * d];
      });
      const warp = (x, y) => {
        for (const [bx, by] of balls) {
          const d = Math.hypot(x - bx, y - by) / R0;
          if (d >= 1 || !d) continue;
          const k = 1 + (Math.sin((d * Math.PI) / 2) / d - 1) * force;
          return put(bx + (x - bx) * k, by + (y - by) * k);
        }
        return put(x, y);
      };
      const m = Math.ceil(side / 2 / s);
      const step = [0, 0.25, 0.5, 0.75];
      for (let j = -m; j < m; j++)
        for (let i = -m; i < m; i++) {
          if ((i + j) & 1) continue;
          const [x, y] = [i * s, j * s];
          list.push([line([...step.map((t) => warp(x + t * s, y)), ...step.map((t) => warp(x + s, y + t * s)), ...step.map((t) => warp(x + s - t * s, y + s)), ...step.map((t) => warp(x, y + s - t * s))]), ink]);
        }
    } else if (look === 'wave') {
      const turns = 1.5 + (seed % 4) * 0.6;
      const at = (x, y) => put(x, y + Math.sin((x / side) * turns * 6.283 + seed) * force * s * 3.2 * Math.cos((y / side) * 5 + seed * 2));
      const m = Math.ceil(side / 2 / s) + 4;
      const xs = Array.from({ length: 81 }, (_, i) => (i / 80 - 0.5) * side);
      for (let j = -m; j < m; j++) list.push([line([...xs.map((x) => at(x, j * s)), ...xs.map((x) => at(-x, (j + 0.5) * s))]), ink]);
    } else {
      // dois jogos de anéis, um pouco fora do lugar
      const gap = s * 1.1;
      const off = force * s * 5;
      const a = seed * 1.1 + spin;
      const ring = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
      for (const [k, tint] of [[1, ink2], [-1, ink]])
        for (let r = gap / 2; r < side / 2 + off; r += gap) {
          const [cx, cy] = [w / 2 + (Math.cos(a) * off * k) / 2, h / 2 + (Math.sin(a) * off * k) / 2];
          list.push([ring(cx, cy, r + gap * 0.22) + ring(cx, cy, Math.max(0.01, r - gap * 0.22)), tint]);
        }
    }
    return { w, h, bg, list };
  },
  // cada casa ligada da letra é uma forma
  type(w, h) {
    const said = root.querySelector('[name="word"]').value.trim();
    // kana e kanji não cabem em 5×7: viram casas a partir da letra do sistema
    const wide = WIDE.test(said);
    // quebra em qualquer kana, mas uma palavra em letra latina fica inteira
    const words = wide ? said.match(/[!-\u024f]+|\S/g) : said.split(/\s+/).filter(Boolean);
    const [sep, high] = wide ? ['', KANJI] : [' ', 7];
    const [bg, inks] = INK[num('ink')];
    const [gap, wild] = [num('gap') / 100, num('wild') / 100];
    const look = val('look');
    const marks = (l) => l.map((c) => (wide ? stamp(c) : glyphFor(c)));
    // quebra em linhas do jeito que deixa a letra maior
    let best = null;
    for (let n = 1; n <= words.length; n++) {
      const lines = [];
      const goal = Math.ceil(words.join(sep).length / n);
      for (const x of words) {
        const at = lines.length - 1;
        if (at < 0 || (lines.length < n && (lines[at] + sep + x).length > goal)) lines.push(x);
        else lines[at] += sep + x;
      }
      const rows = lines.map((l) => {
        const g = marks([...l]);
        return { g, wide: g.reduce((a, x) => a + x.rows[0].length + 1, -1), top: g.some((x) => x.top) ? 3 : 0, bottom: g.some((x) => x.bottom) ? 2 : 0 };
      });
      const tall = rows.reduce((a, x) => a + x.top + high + x.bottom, 0) + (rows.length - 1) * 2;
      const s = Math.min((w * 0.86) / Math.max(...rows.map((x) => x.wide)), (h * 0.86) / tall);
      if (!best || s > best.s) best = { rows, tall, s };
    }
    const list = [];
    if (!best) return { w, h, bg, list, snap: true };
    const { rows, tall, s } = best;
    let y = (h - tall * s) / 2;
    // canto solto vira curva ou chanfro, ponta vira bola ou losango, e o meio fica cheio
    const put = (i, j, x0, y0, id, has) => {
      const rnd = (n) => hash(id * 31 + i, j + 5, seed * 7 + n);
      const k = (1 - gap) * (1 - wild * 0.45 * rnd(1));
      const off = (n) => (rnd(n) - 0.5) * wild * s * 0.9;
      const [t, r, b, l] = [has(i, j - 1), has(i + 1, j), has(i, j + 1), has(i - 1, j)];
      const near = t + r + b + l;
      const soft = look === 'round' || (look === 'mix' && rnd(2) < 0.6);
      let form = 0;
      let turn = 0;
      if (near === 2 && t !== b) {
        // o lado cheio da forma aponta pra onde a letra continua
        form = soft ? 5 : 4;
        turn = (t && l ? 0 : t && r ? 90 : b && r ? 180 : 270) - (soft ? 0 : 90);
      } else if (near < 2) form = soft ? 1 : near ? 0 : 2;
      else if (look !== 'flat' && rnd(8) < 0.16) form = 1;
      list.push([form, x0 + (i + (1 - k) / 2) * s + off(3), y0 + (j + (1 - k) / 2) * s + off(4), s * k, s * k, turn + (rnd(5) - 0.5) * wild * 180, inks[(id + (rnd(6) < 0.14 ? 1 : 0)) % 3]]);
    };
    let id = 0;
    for (const row of rows) {
      let x = (w - row.wide * s) / 2;
      y += row.top * s;
      for (const g of row.g) {
        id++;
        for (const [part, dy] of [[g.rows, 0], [g.top, -3], [g.bottom, 7]])
          part?.forEach((line, j) => [...line].forEach((c, i) => c === '#' && put(i, j + dy, x, y, id, (a, b) => +(part[b - dy]?.[a] === '#'))));
        x += (g.rows[0].length + 1) * s;
      }
      y += (high + row.bottom + 2) * s;
    }
    return { w, h, bg, list, snap: true };
  },
  sound(w, h) {
    const n = num('count');
    const [bg, inks] = INK[num('ink')];
    const v = level(n);
    const look = val('look');
    const list = [];
    if (look === 'bars') {
      const s = w / n;
      const rows = Math.max(3, Math.floor(h / s));
      for (let i = 0; i < n; i++) {
        const on = v[i] * rows * 0.92;
        for (let j = 0; j < on; j++) {
          const k = Math.min(1, on - j);
          const form = [0, 5, 6, 3, 1][(hash(i, j, seed) * 5) | 0];
          list.push([form, (i + (1 - k) / 2) * s, h - (j + (1 + k) / 2) * s, s * k, s * k, 0, inks[j / rows > 0.62 ? 1 : j / rows > 0.3 ? 2 : 0]]);
        }
      }
    } else if (look === 'wheel') {
      const r0 = Math.min(w, h) * 0.13;
      const many = n * 2; // espelhado: fecha sem degrau
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2 - Math.PI / 2;
        const x = v[i < n ? i : many - 1 - i];
        let r = r0;
        for (let j = 0; j < 9; j++) {
          const s = ((Math.PI * 2) / many) * r * 1.02;
          if (j / 8 > x || r + s > Math.min(w, h) * 0.49) break;
          list.push([[0, 3, 5, 1][(hash(i % n, j, seed) * 4) | 0], w / 2 + Math.cos(a) * (r + s / 2) - s / 2, h / 2 + Math.sin(a) * (r + s / 2) - s / 2, s, s, (a * 180) / Math.PI, inks[(j + (seed % 3)) % 3]]);
          r += s;
        }
      }
      const d = r0 * (0.9 + v[0] * 0.9);
      list.push([1, w / 2 - d / 2, h / 2 - d / 2, d, d, 0, inks[0]]);
    } else {
      const s = w / n;
      for (let j = 0; j * s < h; j++)
        for (let i = 0; i < n; i++) {
          // o grave mora no meio, o agudo nas pontas
          const far = Math.hypot((i + 0.5) * s - w / 2, (j + 0.5) * s - h / 2) / Math.hypot(w / 2, h / 2);
          const k = Math.min(1, 0.12 + v[Math.min(n - 1, (far * n) | 0)] * 1.05);
          list.push([1 + ((hash(i, j, seed) * 6) | 0), (i + (1 - k) / 2) * s, (j + (1 - k) / 2) * s, s * k, s * k, 0, inks[(hash(i, j, seed + 9) * 3) | 0]]);
        }
    }
    return { w, h, bg, list };
  },
  rules(w, h) {
    const s = w / num('grid');
    const [bg, inks] = INK[num('ink')];
    const [spin, wild, grow] = [num('spin'), num('wild') / 100, num('grow') / 100];
    const list = [];
    for (let j = 0; j * s < h; j++)
      for (let i = 0; i * s < w - 0.5; i++) {
        const rnd = (n) => hash(i + 7, j + 3, seed * 5 + n);
        const far = Math.hypot((i + 0.5) * s - w / 2, (j + 0.5) * s - h / 2) / Math.hypot(w / 2, h / 2);
        const k = Math.max(0.08, 1 - grow * far) * (1 - wild * 0.6 * rnd(1));
        const form = rnd(2) < wild ? (rnd(3) * 7) | 0 : [3, 5, 1, 2, 0][seed % 5];
        const at = (n) => (rnd(n) - 0.5) * wild * s * 0.7;
        list.push([form, (i + (1 - k) / 2) * s + at(4), (j + (1 - k) / 2) * s + at(5), s * k, s * k, spin * (i + j) + (rnd(6) - 0.5) * wild * 180, inks[rnd(7) < 0.25 + wild / 2 ? (rnd(8) * 3) | 0 : 0]]);
      }
    return { w, h, bg, list };
  },
};

function paint(q, art, k = 1, dx = 0, dy = 0) {
  q.setTransform(k, 0, 0, k, dx * k, dy * k);
  q.fillStyle = art.bg;
  q.fillRect(0, 0, art.w, art.h);
  q.save();
  q.beginPath();
  q.rect(0, 0, art.w, art.h);
  q.clip();
  for (const [n, x, y, w, h, spin, ink] of art.list) {
    if (typeof n === 'string') {
      q.setTransform(k, 0, 0, k, dx * k, dy * k);
      q.fillStyle = x;
      q.fill(new Path2D(n), 'evenodd');
      continue;
    }
    // peça reta encosta na vizinha em pixel inteiro: não sobra linha na emenda
    if (art.snap && spin % 90 === 0) {
      const [a, b, c, d] = [(dx + x) * k, (dy + y) * k, (dx + x + w) * k, (dy + y + h) * k].map(Math.round);
      q.setTransform((c - a) / w, 0, 0, (d - b) / h, (a + c) / 2, (b + d) / 2);
    } else q.setTransform(k, 0, 0, k, (dx + x + w / 2) * k, (dy + y + h / 2) * k);
    if (spin) q.rotate((spin * Math.PI) / 180);
    q.scale(w, h);
    q.translate(-0.5, -0.5);
    q.fillStyle = ink;
    q.fill(paths[n]);
  }
  q.restore();
}

/** o glitch, em pixel: ordena, derrete, corta e separa as cores */
function smash(max) {
  const k = Math.min(1, max / Math.max(pic.w, pic.h));
  const [w, h] = [Math.max(1, Math.round(pic.w * k)), Math.max(1, Math.round(pic.h * k))];
  const page = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const [cut, split, melt, sort] = ['cut', 'split', 'melt', 'sort'].map((n) => num(n) / 100);
  let a = page();
  let q = a.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#fff';
  q.fillRect(0, 0, w, h);
  q.drawImage(pic.img, 0, 0, w, h);
  if (sort) {
    // em cada linha, os trechos claros ficam em ordem de luz
    const im = q.getImageData(0, 0, w, h);
    const px = new Uint32Array(im.data.buffer);
    const lum = (c) => (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11;
    const band = Math.max(1, Math.round(h / 90));
    for (let y = 0; y < h; y++) {
      if (hash((y / band) | 0, seed, 11) > sort) continue;
      const floor = 60 + hash((y / band) | 0, seed, 12) * 60;
      for (let x = 0; x < w; x++) {
        if (lum(px[y * w + x]) < floor) continue;
        const from = x;
        while (x < w && lum(px[y * w + x]) >= floor) x++;
        const run = px.subarray(y * w + from, y * w + x);
        run.set([...run].sort((m, n) => lum(m) - lum(n)));
      }
    }
    q.putImageData(im, 0, 0);
  }
  const next = () => {
    const b = page();
    const p = b.getContext('2d', { willReadFrequently: true });
    p.drawImage(a, 0, 0);
    return [b, p];
  };
  if (melt) {
    // colunas que escorrem a partir de uma altura
    const [b, p] = next();
    const n = 70;
    for (let i = 0; i < n; i++) {
      if (hash(i, seed, 21) > melt * 0.9) continue;
      const x = Math.floor((i / n) * w);
      const wide = Math.ceil(w / n);
      const y = Math.floor((0.25 + hash(i, seed, 22) * 0.6) * h);
      const long = Math.floor(h * melt * (0.15 + hash(i, seed, 23) * 0.6));
      p.drawImage(a, x, y, wide, 1, x, y, wide, long);
    }
    [a, q] = [b, p];
  }
  if (cut) {
    const [b, p] = next();
    const n = 6 + Math.round(cut * 34);
    for (let i = 0; i < n; i++) {
      const y = Math.floor(hash(i, seed, 31) * h);
      const tall = Math.max(1, Math.floor((0.004 + hash(i, seed, 32) ** 3 * 0.12) * h));
      const go = Math.round((hash(i, seed, 33) - 0.5) * cut * w * 0.5);
      p.drawImage(a, 0, y, w, tall, go, y, w, tall);
      p.drawImage(a, 0, y, w, tall, go - Math.sign(go || 1) * w, y, w, tall); // o que sai de um lado entra do outro
    }
    [a, q] = [b, p];
  }
  if (split) {
    const b = page();
    const p = b.getContext('2d');
    const go = Math.round(split * w * 0.05);
    p.globalCompositeOperation = 'lighter';
    for (const [tint, dx] of [['#f00', -go], ['#0f0', 0], ['#00f', go]]) {
      const c = page();
      const o = c.getContext('2d');
      o.drawImage(a, dx, 0);
      o.drawImage(a, dx - Math.sign(dx) * w, 0);
      o.globalCompositeOperation = 'multiply';
      o.fillStyle = tint;
      o.fillRect(0, 0, w, h);
      p.drawImage(c, 0, 0);
    }
    a = b;
  }
  return a;
}

/** a fita: luz e cor viram dois sinais, e cada linha é gravada e lida torta */
function tape(max) {
  const big = Math.max(pic.w, pic.h);
  const k = Math.min(1, 720 / big); // a fita não guarda mais que isso
  const [w, h] = [Math.max(2, Math.round(pic.w * k)), Math.max(2, Math.round(pic.h * k))];
  const [bleed, shake, wear, scan] = ['bleed', 'shake', 'wear', 'scan'].map((n) => num(n) / 100);
  const low = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const q = low.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#fff';
  q.fillRect(0, 0, w, h);
  q.drawImage(pic.img, 0, 0, w, h);
  const im = q.getImageData(0, 0, w, h);
  const d = im.data;
  const size = w * h;
  const [Y, I, Q] = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];
  for (let i = 0; i < size; i++) {
    const [r, g2, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
    Y[i] = 0.299 * r + 0.587 * g2 + 0.114 * b;
    I[i] = 0.596 * r - 0.274 * g2 - 0.322 * b;
    Q[i] = 0.211 * r - 0.523 * g2 + 0.312 * b;
  }
  // cor: média larga na linha, atrasada pra direita
  const rad = Math.round(1 + bleed * w * 0.035);
  const late = Math.round(bleed * w * 0.014);
  const soft = (src) => {
    const out = new Float32Array(size);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let sum = 0;
      for (let x = -rad; x <= rad; x++) sum += src[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        out[o + Math.min(w - 1, x + late)] = sum / (rad * 2 + 1);
        sum += src[o + Math.min(w - 1, x + rad + 1)] - src[o + Math.max(0, x - rad)];
      }
      for (let x = 0; x < late; x++) out[o + x] = out[o + late];
    }
    return out;
  };
  const [Ib, Qb] = [soft(soft(I)), soft(soft(Q))];
  const foot = Math.round(h * (0.02 + shake * 0.03)); // a troca de cabeça, no pé da imagem
  // riscos: onde a fita perdeu o pó, o sinal some por um pedaço da linha
  const hole = new Map();
  for (let i = 0; i < wear * h * 0.16; i++) {
    const y = (hash(i, seed, 41) * h) | 0;
    hole.set(y, [(hash(i, seed, 42) * w) | 0, (w * (0.02 + hash(i, seed, 43) ** 3 * 0.5)) | 0]);
  }
  const crease = hash(seed, 3, 44) * h; // a faixa amassada
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let go = Math.sin(y * 0.021 + seed) * shake * w * 0.006 + (hash(y, seed, 45) - 0.5) * shake * w * 0.012;
    const near = Math.max(0, 1 - Math.abs(y - crease) / (h * 0.03));
    go += near * shake * w * 0.05 * (0.6 + hash(y, seed, 46));
    const under = y >= h - foot;
    if (under) go += (0.25 + (y - h + foot) / foot) * w * 0.12 * Math.max(shake, 0.15) + (hash(y, seed, 47) - 0.5) * w * 0.05;
    go = Math.round(go);
    const dead = hole.get(y);
    let grain = 0;
    for (let x = 0; x < w; x++) {
      const at = o + Math.min(w - 1, Math.max(0, x - go));
      const [a, b] = [o + Math.max(0, x - go - 1 < w ? Math.min(w - 1, x - go - 1) : w - 1), o + Math.min(w - 1, Math.max(0, x - go + 2))];
      let l = Y[at] * 0.5 + Y[a] * 0.25 + Y[Math.min(b, o + w - 1)] * 0.25;
      l += (Y[at] - Y[b]) * 0.35; // o contorno claro que a fita põe do lado
      // chiado comprido na horizontal, nunca quadradinho
      grain = grain * 0.72 + (hash(x, y, seed + 48) - 0.5) * 0.9;
      l += grain * (10 + wear * 74) * (0.35 + near * 1.6 + (under ? 1.4 : 0)) * (wear > 0 || under ? 1 : 0);
      if (dead && x > dead[0] && x < dead[0] + dead[1]) l += (235 - l) * (1 - (x - dead[0]) / dead[1]) * 0.9;
      l = 14 + l * 0.93;
      const c = under ? 0.35 : 1.12 - near * 0.5;
      const [ci, cq] = [Ib[at] * c + grain * wear * 26, Qb[at] * c - grain * wear * 22];
      const p = (o + x) * 4;
      d[p] = l + 0.956 * ci + 0.621 * cq;
      d[p + 1] = l - 0.272 * ci - 0.647 * cq;
      d[p + 2] = l - 1.106 * ci + 1.703 * cq;
    }
  }
  q.putImageData(im, 0, 0);
  const f1 = Math.min(3, max / big, Math.max(1, 1600 / big));
  const out = Object.assign(document.createElement('canvas'), { width: Math.round(pic.w * f1), height: Math.round(pic.h * f1) });
  const p = out.getContext('2d');
  p.imageSmoothingQuality = 'high';
  p.drawImage(low, 0, 0, out.width, out.height);
  if (scan) {
    const step = Math.max(2, out.height / Math.min(240, h / 2));
    p.fillStyle = `rgba(0,0,0,${scan * 0.6})`;
    for (let y = 0; y < out.height; y += step) p.fillRect(0, Math.round(y), out.width, Math.max(1, Math.round(step / 2)));
  }
  return out;
}

// ---- som: a batida de exemplo é feita aqui, e o arquivo da pessoa não sai do aparelho ----
let ears = null; // { ac, see, buf, node, from }
const heard = new Float32Array(48).map((_, i) => 0.25 + 0.6 * Math.exp(-i / 14) * (0.55 + 0.45 * hash(i, 5, 1)) + 0.22 * hash(i, 9, 2));
function level(n) {
  const k = num('react') / 100;
  return Array.from({ length: n }, (_, i) => Math.min(1, heard[Math.min(47, Math.floor((i / n) * 48))] * k));
}
/** oito tempos: bumbo, chimbal, baixo e uma melodia curta */
function beatBuffer(ac) {
  const rate = ac.sampleRate;
  const beat = 0.5;
  const buf = ac.createBuffer(1, Math.round(rate * beat * 8), rate);
  const o = buf.getChannelData(0);
  const add = (at, long, fn) => {
    const from = Math.round(at * rate);
    for (let i = 0; i < long * rate && from + i < o.length; i++) o[from + i] += fn(i / rate);
  };
  const tone = (hz, t) => Math.sin(6.2832 * hz * t);
  for (let i = 0; i < 8; i++) {
    add(i * beat, 0.32, (t) => 0.8 * tone(48 + 90 * Math.exp(-t * 30), t) * Math.exp(-t * 11));
    add((i + 0.5) * beat, 0.09, (t) => 0.34 * (hash((t * rate) | 0, i, 7) * 2 - 1) * Math.exp(-t * 38));
    add((i + 0.5) * beat, 0.22, (t) => 0.26 * tone([55, 55, 65.4, 49][i >> 1], t) * Math.exp(-t * 6));
  }
  [440, 523.3, 659.3, 523.3, 784, 659.3, 587.3, 493.9, 440, 659.3, 880, 784, 659.3, 587.3, 523.3, 493.9].forEach((hz, i) =>
    add(i * 0.25, 0.3, (t) => 0.11 * [1, 2, 3, 4, 6, 8, 11].reduce((a, k) => a + tone(hz * k, t) / k ** 0.7, 0) * Math.exp(-t * 7)));
  return buf;
}
function hush() {
  ears.from = (ears.ac.currentTime - ears.start) % ears.buf.duration;
  ears.node.onended = null;
  ears.node.stop();
  ears.node = null;
  tellPlay();
}
function tellPlay() {
  const b = root.querySelector('[data-do="play"]');
  b.dataset.play ||= b.textContent;
  b.textContent = ears?.node ? b.dataset.stop : b.dataset.play;
}
function open() {
  if (ears) return;
  const ac = new AudioContext();
  const see = ac.createAnalyser();
  see.fftSize = 4096;
  see.smoothingTimeConstant = 0.72;
  see.connect(ac.destination);
  ears = { ac, see, buf: null, node: null, from: 0, start: 0 };
}
function start() {
  const e = ears;
  e.ac.resume();
  e.buf ||= beatBuffer(e.ac);
  e.node = e.ac.createBufferSource();
  e.node.buffer = e.buf;
  e.node.loop = true;
  e.node.connect(e.see);
  e.start = e.ac.currentTime - e.from;
  e.node.start(0, e.from);
  tellPlay();
  const bins = new Uint8Array(e.see.frequencyBinCount);
  const hz = e.ac.sampleRate / e.see.fftSize;
  const tick = () => {
    if (!e.node) return;
    e.see.getByteFrequencyData(bins);
    for (let i = 0; i < 48; i++) {
      // de 40 Hz a 12 kHz, em passos iguais pro ouvido
      const a = Math.max(1, Math.floor((40 * 300 ** (i / 48)) / hz));
      const b = Math.max(a + 1, Math.ceil((40 * 300 ** ((i + 1) / 48)) / hz));
      let top = 0;
      for (let j = a; j < b; j++) top = Math.max(top, bins[j]);
      heard[i] = Math.max(0, (top / 255) * (0.78 + i / 70) - 0.1) * 1.08;
    }
    draw();
    requestAnimationFrame(tick);
  };
  tick();
}

let wait = 0;
function draw() {
  wait = 0;
  const [w, h] = [cv.offsetWidth, cv.offsetHeight];
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  [cv.width, cv.height] = [Math.round(w * dpr), Math.round(h * dpr)];
  if (pixel) {
    const art = (kind === 'vhs' ? tape : smash)(Math.min(1200, Math.max(w, h) * dpr));
    const k = Math.min(cv.width / art.width, cv.height / art.height);
    g.imageSmoothingEnabled = k < 1;
    g.fillStyle = K;
    g.fillRect(0, 0, cv.width, cv.height);
    return g.drawImage(art, (cv.width - art.width * k) / 2, (cv.height - art.height * k) / 2, art.width * k, art.height * k);
  }
  const art = MAKE[kind](w, h);
  g.fillStyle = art.bg;
  g.fillRect(0, 0, cv.width, cv.height);
  paint(g, art, dpr, (w - art.w) / 2, (h - art.h) / 2);
}
const soon = () => (wait ||= requestAnimationFrame(draw));

function save(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `kata-${root.dataset.file}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function svg() {
  const { w, h, bg, list } = MAKE[kind](1000, 1000, true);
  const body = list.map(([n, x, y, a, b, spin, ink]) =>
    typeof n === 'string' ? `<path fill="${x}" fill-rule="evenodd" d="${n}"/>` : `<path fill="${ink}" transform="translate(${f(x + a / 2)} ${f(y + b / 2)})${spin ? ` rotate(${f(spin)})` : ''} scale(${f(a)} ${f(b)}) translate(-.5 -.5)" d="${FORM[n]}"/>`).join('\n');
  // o que passa da borda fica cortado, como na tela
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}">\n<path fill="${bg}" d="M0 0H${f(w)}V${f(h)}H0Z"/>\n${body}\n</svg>\n`;
}
const DO = {
  async svg() {
    let text = svg();
    try {
      text = (await import('../src/core/weld.js')).weldSvg(text); // peças da mesma cor viram uma só
    } catch {
      /* sem juntar, sai peça por peça */
    }
    save(new Blob([text], { type: 'image/svg+xml' }), 'svg');
  },
  png() {
    if (pixel) return (kind === 'vhs' ? tape : smash)(3000).toBlob((b) => b && save(b, 'png'), 'image/png');
    const art = MAKE[kind](2000, 2000, true);
    const c = document.createElement('canvas');
    [c.width, c.height] = [Math.round(art.w), Math.round(art.h)];
    paint(c.getContext('2d'), art);
    c.toBlob((b) => b && save(b, 'png'), 'image/png');
  },
  mix() {
    seed++;
    swap.clear();
    soon();
  },
  pick: () => file.click(),
  song: () => file.click(),
  play() {
    open();
    if (ears.node) hush();
    else start();
  },
};
root.addEventListener('click', (e) => DO[e.target.closest('[data-do]')?.dataset.do]?.());
root.addEventListener('input', (e) => {
  if (e.target.name === 'grid') swap.clear();
  if (e.target.type !== 'file') soon();
});

const file = root.querySelector('input[type="file"]');
if (file) {
  const note = root.querySelector('[role="status"]');
  const load = async (x) => {
    if (!x) return;
    note.textContent = '';
    try {
      if (kind === 'sound') {
        open();
        const buf = await ears.ac.decodeAudioData(await x.arrayBuffer());
        if (ears.node) hush();
        ears.buf = buf;
        ears.from = 0;
        return start();
      }
      const img = await createImageBitmap(x);
      pic = { w: img.width, h: img.height, img };
      soon();
    } catch {
      note.textContent = note.dataset.bad;
    }
  };
  file.addEventListener('change', () => {
    load(file.files[0]);
    file.value = '';
  });
  root.addEventListener('dragover', (e) => e.preventDefault());
  root.addEventListener('drop', (e) => {
    e.preventDefault();
    load(e.dataTransfer.files[0]);
  });
  if (kind !== 'sound') pic = sample();
}
if (kind === 'tile')
  cv.addEventListener('click', (e) => {
    const n = num('grid');
    const cell = cv.offsetWidth / (n * num('times'));
    const id = (((e.offsetX / cell) | 0) % n) + (((e.offsetY / cell) | 0) % n) * n;
    swap.set(id, (swap.get(id) || 0) + 1);
    soon();
  });
new ResizeObserver(draw).observe(cv);
