// Letra em curva: desenha o texto grande, acha o contorno e devolve o caminho.
// Serve pra qualquer fonte, a da pessoa e a japonesa também, e o SVG abre igual
// em programa que não tem a fonte.
import { outlinePath } from './trace.js';

const KEY = 'kata-svg-letra';
let live = null;
/** true = texto editável no arquivo; false (padrão) = letra em curva */
export function svgTextLive() {
  if (live === null)
    try {
      live = localStorage.getItem(KEY) === 'texto';
    } catch {
      live = false;
    }
  return live;
}
export function setSvgTextLive(v) {
  live = !!v;
  try {
    localStorage.setItem(KEY, live ? 'texto' : 'curva');
  } catch {}
}

const EM = 220; // altura em que a letra é lida
const WIDE = 6000;
const done = new Map();
let pen = null;

/** O caminho da letra, com o zero no ponto em que o canvas escreveria. Vazio se não der. */
export function letterPath(text, { weight, size, family, align = 'left', spacing = 0 }) {
  if (typeof document === 'undefined' || !String(text).trim()) return '';
  const key = [text, weight, size, family, align, spacing].join('\u0001');
  if (done.has(key)) return done.get(key);
  pen ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const set = (em) => {
    pen.font = `${weight} ${em}px ${family}`;
    if ('letterSpacing' in pen) pen.letterSpacing = `${(spacing * em) / size}px`;
    pen.textAlign = 'left';
    pen.textBaseline = 'alphabetic';
    pen.fillStyle = '#000';
    return pen.measureText(text);
  };
  let em = EM;
  let box = set(em);
  if (box.width > WIDE) box = set((em = (EM * WIDE) / box.width));
  const left = Math.ceil(Math.max(0, box.actualBoundingBoxLeft)) + 2;
  const up = Math.ceil(Math.max(0, box.actualBoundingBoxAscent)) + 2;
  const [w, h] = [left + Math.ceil(Math.max(box.actualBoundingBoxRight, 1)) + 2, up + Math.ceil(Math.max(0, box.actualBoundingBoxDescent)) + 2];
  const wide = box.width;
  pen.canvas.width = w;
  pen.canvas.height = h;
  set(em); // mudar o tamanho do canvas apaga a fonte
  pen.fillText(text, left, up);
  const k = em / size;
  const from = left + ({ center: wide / 2, right: wide, end: wide }[align] || 0);
  const d = outlinePath({ data: pen.getImageData(0, 0, w, h).data, w, h }, k).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${Math.round((x - from / k) * 1000) / 1000} ${Math.round((y - up / k) * 1000) / 1000}`);
  if (done.size > 4000) done.clear();
  done.set(key, d);
  return d;
}
