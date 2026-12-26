// O que todo editor de imagem tem: folha do tamanho que a pessoa quiser,
// alinhar e distribuir várias camadas, histograma, filtros prontos e LUT.

export const PRO = {
  pt: {
    ownSize: 'Tamanho livre', ownTile: 'Livre', pageW: 'Largura', pageH: 'Altura', unit: 'Medida', u_px: 'Pixels', u_cm: 'Centímetros', pageTurn: 'Deitar a folha', ready: 'Medidas prontas', pickOne: 'Escolher',
    dpi: 'Qualidade de impressão', q_72: 'Tela', q_150: 'Pôster', q_300: 'Gráfica', sizeOut: 'Sai com {a} × {b} px.', sizeCut: 'Sai com {a} × {b} px, o máximo que o navegador grava.', sizeBy: 'O tamanho da imagem vem do Tamanho livre, em Formato.',
    many: 'Escolher várias (Shift e clique)', manyOn: '{n} camadas escolhidas', manyHint: 'Toque nas camadas pra juntar à escolha.', alignTo: 'Alinhar entre elas', spread: 'Distribuir', dh: 'Mesmo espaço na horizontal', dv: 'Mesmo espaço na vertical', groupAll: 'Agrupar', oneOnly: 'Largar a escolha', spreadNo: 'Escolha três ou mais pra distribuir.',
    histo: 'Histograma: escuros à esquerda, claros à direita', looks: 'Filtros prontos', looksHint: 'O filtro mexe nos controles de luz e cor. Depois é só ajustar.',
    lutOpen: 'Abrir arquivo .cube', lutOther: 'Trocar arquivo .cube', lutHint: 'Filtro de cor do Lightroom, Premiere ou DaVinci, em arquivo .cube.', lutBad: 'Não consegui ler esse arquivo. Precisa ser um .cube 3D.', key: 'Tirar uma cor (tela verde)', keyColor: 'Cor que sai', keyTol: 'Alcance da cor', keySoft: 'Maciez da beirada', lutLost: 'O filtro .cube desta peça não está neste navegador',
  },
  en: {
    ownSize: 'Custom size', ownTile: 'Custom', pageW: 'Width', pageH: 'Height', unit: 'Unit', u_px: 'Pixels', u_cm: 'Centimeters', pageTurn: 'Turn the page', ready: 'Ready sizes', pickOne: 'Choose',
    dpi: 'Print quality', q_72: 'Screen', q_150: 'Poster', q_300: 'Print shop', sizeOut: 'Saves at {a} × {b} px.', sizeCut: 'Saves at {a} × {b} px, the most the browser can save.', sizeBy: 'The image size comes from Custom size, in Format.',
    many: 'Pick several (Shift and click)', manyOn: '{n} layers picked', manyHint: 'Tap layers to add them.', alignTo: 'Align to each other', spread: 'Distribute', dh: 'Equal space across', dv: 'Equal space down', groupAll: 'Group', oneOnly: 'Clear the pick', spreadNo: 'Pick three or more to distribute.',
    histo: 'Histogram: darks on the left, lights on the right', looks: 'Ready filters', looksHint: 'A filter moves the light and color controls. Then just adjust.',
    lutOpen: 'Open a .cube file', lutOther: 'Change the .cube file', lutHint: 'A color filter from Lightroom, Premiere or DaVinci, as a .cube file.', lutBad: "Couldn't read this file. It needs to be a 3D .cube.", key: 'Remove a color (green screen)', keyColor: 'Color to remove', keyTol: 'Color range', keySoft: 'Edge softness', lutLost: 'The .cube filter in this piece is not in this browser',
  },
};

// ---- folha ----
export const MAX_SIDE = 8192;
export const newPage = () => ({ w: 1080, h: 1080, u: 'px', dpi: 300 });
const SPAN = { px: [16, MAX_SIDE], cm: [0.5, 500] };
const DPI = [72, 150, 300];
export function cleanPage(p) {
  const d = newPage();
  const u = p?.u === 'cm' ? 'cm' : 'px';
  const [min, max] = SPAN[u];
  const side = (v, k) => (Number.isFinite(v) ? Math.min(max, Math.max(min, u === 'px' ? Math.round(v) : Math.round(v * 100) / 100)) : d[k]);
  const out = { w: side(p?.w, 'w'), h: side(p?.h, 'h'), u, dpi: DPI.includes(p?.dpi) ? p.dpi : d.dpi };
  // mais fina que 1 pra 12 não dá pra editar na tela
  const r = out.w / out.h;
  if (r > 12) out.h = side(out.w / 12, 'h');
  if (r < 1 / 12) out.w = side(out.h / 12, 'w');
  return out;
}
/** { size: [largura, altura] em px, cut: passou do limite } */
export function pagePixels(p) {
  const k = p.u === 'cm' ? p.dpi / 2.54 : 1;
  const [w, h] = [p.w * k, p.h * k];
  const fit = Math.min(1, MAX_SIDE / Math.max(w, h));
  return { size: [Math.max(1, Math.round(w * fit)), Math.max(1, Math.round(h * fit))], cut: fit < 1, dpi: p.u === 'cm' ? p.dpi * fit : 0 };
}
export function swapUnit(p, u) {
  if (u === p.u) return cleanPage(p);
  const k = p.dpi / 2.54;
  return cleanPage(u === 'cm' ? { ...p, u, w: p.w / k, h: p.h / k } : { ...p, u, w: p.w * k, h: p.h * k });
}
export const PAGE_SIZES = [
  [['Folha A4', 'A4 sheet'], 21, 29.7, 'cm'], [['Pôster A2', 'A2 poster'], 42, 59.4, 'cm'], [['Pôster 50 × 70', '50 × 70 poster'], 50, 70, 'cm'], [['Cartão 9 × 5', '9 × 5 card'], 9, 5, 'cm'], [['Capa de disco', 'Record sleeve'], 31.5, 31.5, 'cm'],
  [['Capa do YouTube', 'YouTube thumbnail'], 1280, 720, 'px'], [['Carrossel do Instagram', 'Instagram carousel'], 1080, 1350, 'px'], [['Capa do LinkedIn', 'LinkedIn cover'], 1584, 396, 'px'], [['Papel de parede do celular', 'Phone wallpaper'], 1290, 2796, 'px'], [['Tela Full HD', 'Full HD screen'], 1920, 1080, 'px'],
];

// ---- várias camadas ----
/** A caixa reta em volta de um quadro girado, em fração da peça: [x0, y0, x1, y1]. */
export function edges(f, asp) {
  const a = (f.rot * Math.PI) / 180;
  const hw = (Math.abs(f.w * Math.cos(a)) + Math.abs(f.h * Math.sin(a))) / 2 / asp;
  const hh = (Math.abs(f.w * Math.sin(a)) + Math.abs(f.h * Math.cos(a))) / 2;
  return [f.cx - hw, f.cy - hh, f.cx + hw, f.cy + hh];
}
/** Quanto cada um anda pra encostar no mesmo lado. k: 0 a 5, como nos botões. */
export function alignMoves(boxes, k) {
  const ax = k < 3 ? 0 : 1;
  const lo = Math.min(...boxes.map((b) => b[ax]));
  const hi = Math.max(...boxes.map((b) => b[ax + 2]));
  return boxes.map((b) => {
    const d = [lo - b[ax], (lo + hi) / 2 - (b[ax] + b[ax + 2]) / 2, hi - b[ax + 2]][k % 3];
    return ax ? [0, d] : [d, 0];
  });
}
/** O mesmo espaço entre um e outro; o primeiro e o último ficam parados. */
export function spreadMoves(boxes, down) {
  const ax = down ? 1 : 0;
  const order = boxes.map((b, i) => i).sort((a, b) => boxes[a][ax] + boxes[a][ax + 2] - boxes[b][ax] - boxes[b][ax + 2]);
  const size = (i) => boxes[i][ax + 2] - boxes[i][ax];
  const from = boxes[order[0]][ax];
  const to = boxes[order.at(-1)][ax + 2];
  const gap = (to - from - order.reduce((n, i) => n + size(i), 0)) / (order.length - 1);
  const out = boxes.map(() => [0, 0]);
  let at = from;
  for (const i of order) {
    out[i][ax] = at - boxes[i][ax];
    at += size(i) + gap;
  }
  return out;
}

// ---- filtros prontos: só mexem nos controles que a camada já tem ----
const flat = [0, 25, 50, 75, 100, 0, 50, 100, 0, 50, 100, 0, 50, 100];
const cv = (all, r = [0, 50, 100], g = [0, 50, 100], b = [0, 50, 100]) => [...(all || flat.slice(0, 5)), ...r, ...g, ...b];
export const LOOKS = [
  { id: 'summer', n: ['Verão', 'Summer'], v: { ex: 6, co: 12, te: 32, sa: 18, vi: 20 } },
  { id: 'film', n: ['Filme velho', 'Old film'], v: { fd: 32, te: 18, sa: -22, gra: 28, vig: 24 }, cv: cv([6, 26, 54, 78, 94], [4, 53, 100], [0, 50, 97], [14, 50, 84]) },
  { id: 'cross', n: ['Cruzado', 'Cross'], v: { sa: 14, co: 10 }, cv: cv(null, [0, 58, 100], [0, 54, 100], [22, 48, 80]) },
  { id: 'sunset', n: ['Pôr do sol', 'Sunset'], v: { te: 58, gm: 24, sa: 24, hi: -18 } },
  { id: 'cold', n: ['Frio', 'Cold'], v: { te: -46, co: 12, sh: 10, sa: -8 } },
  { id: 'night', n: ['Noite', 'Night'], v: { ex: -28, te: -42, co: 22, vig: 42, hi: 14 } },
  { id: 'neon', n: ['Neon', 'Neon'], v: { co: 30, sa: 62, vi: 36, te: -18, gm: 26 } },
  { id: 'faded', n: ['Lavado', 'Washed'], v: { fd: 48, co: -24, sa: -34, ex: 8 } },
  { id: 'dream', n: ['Sonho', 'Dream'], v: { blu: 10, ex: 14, co: -20, fd: 20, gm: 16 } },
  { id: 'earth', n: ['Terra', 'Earth'], v: { te: 30, sa: -36, gm: -12, fd: 14, co: 8 } },
  { id: 'hard', n: ['Contraste', 'Contrast'], v: { co: 52, cla: 40, sa: -8 } },
  { id: 'mono', n: ['Preto e branco', 'Black and white'], v: { sa: -100, co: 24, cla: 18 } },
];

// ---- histograma ----
const INKS = ['#3b9fd9', '#f1eec0', '#ea4530']; // escuros, meios-tons, claros
export function drawHistogram(cv2, img) {
  const n = 64;
  const bins = new Float32Array(n);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) bins[Math.min(n - 1, ((d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 256) * n) | 0]++;
  // um pico só não achata o resto
  const top = Math.max(1, [...bins].sort((a, b) => b - a)[2]);
  const g = cv2.getContext('2d');
  const step = cv2.width / n;
  g.clearRect(0, 0, cv2.width, cv2.height);
  bins.forEach((v, i) => {
    g.fillStyle = INKS[i < n / 4 ? 0 : i < (n * 3) / 4 ? 1 : 2];
    const h = Math.round(Math.min(1, Math.sqrt(v / top)) * cv2.height);
    g.fillRect(Math.round(i * step), cv2.height - h, Math.ceil(step) - 1, h);
  });
}

// ---- LUT ----
export const LUT_N = 32;
/** Texto de um .cube 3D → a tira de LUT_N quadrados que a placa lê, ou null. */
export function readCube(text) {
  let n = 0;
  let lo = [0, 0, 0];
  let hi = [1, 1, 1];
  const v = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    const w = line.split(/\s+/);
    if (/^[-+.\d]/.test(line)) v.push(+w[0], +w[1], +w[2]);
    else if (w[0] === 'LUT_3D_SIZE') n = +w[1];
    else if (w[0] === 'DOMAIN_MIN') lo = w.slice(1, 4).map(Number);
    else if (w[0] === 'DOMAIN_MAX') hi = w.slice(1, 4).map(Number);
  }
  if (!(n >= 2 && n <= 129) || v.length !== n ** 3 * 3 || !v.every(Number.isFinite)) return null;
  const at = (r, g, b, c) => v[(r + n * (g + n * b)) * 3 + c];
  const N = LUT_N;
  const px = new Uint8ClampedArray(N * N * N * 4);
  const pos = (i, c) => Math.min(n - 1, Math.max(0, ((i / (N - 1) - lo[c]) / (hi[c] - lo[c] || 1)) * (n - 1)));
  for (let b = 0; b < N; b++)
    for (let g = 0; g < N; g++)
      for (let r = 0; r < N; r++) {
        const [x, y, z] = [pos(r, 0), pos(g, 1), pos(b, 2)];
        const [x0, y0, z0] = [x, y, z].map(Math.floor);
        const [x1, y1, z1] = [x0, y0, z0].map((q) => Math.min(n - 1, q + 1));
        const o = (g * N * N + b * N + r) * 4;
        for (let c = 0; c < 3; c++) {
          const mix = (a, e, t) => a + (e - a) * t;
          const face = (q) => mix(mix(at(x0, y0, q, c), at(x1, y0, q, c), x - x0), mix(at(x0, y1, q, c), at(x1, y1, q, c), x - x0), y - y0);
          px[o + c] = mix(face(z0), face(z1), z - z0) * 255;
        }
        px[o + 3] = 255;
      }
  return px;
}
export function cubeCanvas(px) {
  const c = document.createElement('canvas');
  c.width = LUT_N * LUT_N;
  c.height = LUT_N;
  c.getContext('2d').putImageData(new ImageData(px, c.width, c.height), 0, 0);
  return c;
}
