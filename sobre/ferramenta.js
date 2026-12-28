// A ferramenta de cada página de busca: dither numa foto, um azulejo que repete
// uma grade com regras, retícula, op art ou glitch. Fora o glitch, que é feito
// de pixel, tudo vira uma lista de formas, e a mesma lista desenha a tela, o
// PNG e o SVG. A foto não sai do aparelho.
import { K, C, R, B, hash } from '../src/ui/muralArt.js';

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
const val = (name) => root.querySelector(`[name="${name}"]:checked, input[type="range"][name="${name}"]`)?.value;
const num = (name) => +val(name);
const f = (x) => +x.toFixed(2);

let seed = kind === 'rules' ? 6 : 3;
let pic = null; // { w, h, img }
let grey = null;
const swap = new Map(); // forma trocada com um clique, por casa do azulejo

/** foto de exemplo: três bolas com luz, feitas aqui mesmo (no glitch, em cor) */
function sample() {
  const color = kind === 'glitch';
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
    q.setTransform(k, 0, 0, k, (dx + x + w / 2) * k, (dy + y + h / 2) * k);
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

let wait = 0;
function draw() {
  wait = 0;
  const [w, h] = [cv.offsetWidth, cv.offsetHeight];
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  [cv.width, cv.height] = [Math.round(w * dpr), Math.round(h * dpr)];
  if (kind === 'glitch') {
    const art = smash(Math.min(1200, Math.max(w, h) * dpr));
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
  svg: () => save(new Blob([svg()], { type: 'image/svg+xml' }), 'svg'),
  png() {
    if (kind === 'glitch') return smash(3000).toBlob((b) => b && save(b, 'png'), 'image/png');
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
  pic = sample();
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
