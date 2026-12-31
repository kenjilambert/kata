// Só a pessoa, ao vivo: o mesmo recorte da foto, quadro a quadro, em cima da
// câmera, do vídeo ou da foto. O que está atrás vira uma cor da paleta, e aí
// qualquer efeito passa a desenhar quem está na frente. Nada sai do aparelho.
import { segmenter } from './person.js';

const N = 256; // lado que o modelo lê
const MAX = 1280; // lado maior da imagem montada
let seg = null;
/** Baixa e liga o modelo. Rejeita sem rede. */
export async function readyPerson() {
  seg ||= await segmenter();
  return true;
}
export const hasPerson = () => !!seg;

/** Confiança em transparência: miolo cheio, beirada macia, e um pouco do quadro de antes pra não tremer. */
export function alphaFrom(conf, was, keep = 0.35) {
  const out = was?.length === conf.length ? was : new Float32Array(conf.length);
  const k = out === was ? keep : 0;
  for (let i = 0; i < conf.length; i++) {
    const t = Math.min(1, Math.max(0, (conf[i] - 0.3) / 0.45));
    out[i] = out[i] * k + t * t * (3 - 2 * t) * (1 - k);
  }
  return out;
}

const kept = new WeakMap(); // imagem de origem → o que já foi montado
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/**
 * @param {CanvasImageSource} el  <video>, <img> ou <canvas>
 * @param {string} color          o que entra no lugar do fundo
 * @param {boolean} exact         gravando: nenhum quadro fica com o recorte de antes
 * @param {boolean} lift       com efeito por cima: separa a roupa do fundo. Sem efeito a cor fica como é
 * @returns {HTMLCanvasElement | null}
 */
export function onlyPerson(el, color, exact = false, lift = true) {
  const w0 = el.videoWidth || el.naturalWidth || el.width;
  const h0 = el.videoHeight || el.naturalHeight || el.height;
  if (!seg || !w0 || !h0) return null;
  const moving = !!el.videoWidth;
  let s = kept.get(el);
  const k = Math.min(1, (moving ? MAX : 4096) / Math.max(w0, h0));
  const [w, h] = [Math.round(w0 * k), Math.round(h0 * k)];
  if (!s || s.out.width !== w || s.out.height !== h) {
    s = { out: canvas(w, h), small: canvas(N, N), mask: null, alpha: null, at: 0, cost: 0, color: '' };
    kept.set(el, s);
  }
  const now = performance.now();
  // aparelho lento: o par imagem e recorte espera o próximo, junto, em vez de sair desencontrado
  if (s.mask && s.color === color && s.lift === lift && (!moving || (!exact && now - s.at < s.cost * 1.6))) return s.out;
  if (moving || !s.mask) {
    const small = s.small.getContext('2d', { willReadFrequently: true });
    small.drawImage(el, 0, 0, N, N);
    const res = seg.segment(s.small);
    try {
      const m = res.confidenceMasks.at(-1);
      s.alpha = alphaFrom(m.getAsFloat32Array(), s.alpha);
      if (!s.mask || s.mask.width !== m.width) (s.mask = canvas(m.width, m.height)), (s.px = new ImageData(m.width, m.height));
      for (let i = 0; i < s.alpha.length; i++) s.px.data[i * 4 + 3] = s.alpha[i] * 255;
      s.mask.getContext('2d').putImageData(s.px, 0, 0);
    } finally {
      res.close();
    }
  }
  const g = s.out.getContext('2d');
  g.globalCompositeOperation = 'copy';
  g.imageSmoothingQuality = 'high';
  g.drawImage(s.mask, 0, 0, w, h);
  g.globalCompositeOperation = 'source-in';
  g.drawImage(el, 0, 0, w, h);
  // roupa escura no fundo escuro some: a pessoa clareia um pouco (ou escurece, no fundo claro)
  const [r1, g1, b1] = (color.match(/\d+/g) || [0, 0, 0]).map(Number);
  const dark = r1 * 0.299 + g1 * 0.587 + b1 * 0.114 < 120;
  if (lift) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = dark ? 'rgba(255,255,255,0.26)' : 'rgba(0,0,0,0.26)';
    g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  s.color = color;
  s.lift = lift;
  s.at = performance.now();
  s.cost = s.cost ? s.cost * 0.7 + (s.at - now) * 0.3 : s.at - now;
  return s.out;
}
