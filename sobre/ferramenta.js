// A ferramenta de cada página de busca: dither numa foto, um azulejo que repete
// ou uma grade com regras. Tudo vira uma lista de formas, e a mesma lista
// desenha a tela, o PNG e o SVG. Nada sai do aparelho.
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

let seed = kind === 'rules' ? 6 : 3;
let pic = null; // { w, h, img }
let grey = null;
const swap = new Map(); // forma trocada com um clique, por casa do azulejo

/** foto de exemplo: três bolas com luz, feitas aqui mesmo */
function sample() {
  const c = document.createElement('canvas');
  c.width = c.height = 400;
  const q = c.getContext('2d');
  const sky = q.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#000');
  sky.addColorStop(1, '#777');
  q.fillStyle = sky;
  q.fillRect(0, 0, 400, 400);
  for (const [x, y, r] of [[285, 120, 80], [165, 235, 135], [325, 320, 62]]) {
    const l = q.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    l.addColorStop(0, '#fff');
    l.addColorStop(0.45, '#aaa');
    l.addColorStop(1, '#0c0c0c');
    q.fillStyle = l;
    q.beginPath();
    q.arc(x, y, r, 0, 7);
    q.fill();
  }
  return { w: 400, h: 400, img: c };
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

/** { w, h, bg, list: [forma, x, y, largura, altura, giro, cor] } na medida pedida */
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
  for (const [n, x, y, w, h, spin, ink] of art.list) {
    q.setTransform(k, 0, 0, k, (dx + x + w / 2) * k, (dy + y + h / 2) * k);
    if (spin) q.rotate((spin * Math.PI) / 180);
    q.scale(w, h);
    q.translate(-0.5, -0.5);
    q.fillStyle = ink;
    q.fill(paths[n]);
  }
}

let wait = 0;
function draw() {
  wait = 0;
  const [w, h] = [cv.offsetWidth, cv.offsetHeight];
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  [cv.width, cv.height] = [Math.round(w * dpr), Math.round(h * dpr)];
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
const f = (x) => +x.toFixed(2);
function svg() {
  const { w, h, bg, list } = MAKE[kind](1000, 1000, true);
  const body = list.map(([n, x, y, a, b, spin, ink]) =>
    `<path fill="${ink}" transform="translate(${f(x + a / 2)} ${f(y + b / 2)})${spin ? ` rotate(${f(spin)})` : ''} scale(${f(a)} ${f(b)}) translate(-.5 -.5)" d="${FORM[n]}"/>`).join('\n');
  // o que passa da borda fica cortado, como na tela
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}">\n<path fill="${bg}" d="M0 0H${f(w)}V${f(h)}H0Z"/>\n${body}\n</svg>\n`;
}
const DO = {
  svg: () => save(new Blob([svg()], { type: 'image/svg+xml' }), 'svg'),
  png() {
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
