// Tamanho do que sai do Kata: uma escolha só, valendo pra todas as abas.
// Imagem: o lado maior, em px. Vídeo: o formato escolhido na aba, com o lado
// menor em 1080 (9:16 dá 1080×1920, 16:9 dá 1920×1080, 1:1 dá 1080×1080),
// ou o tamanho da prévia, mais leve de gravar.
import { hooks, isDesktop } from './desktop.js';

const KEY = 'kata.exportSize';
export const PNG_SIZES = [1080, 2160, 3000, 3840, ...(isDesktop ? [6000, 8192] : [])];
const state = { png: 3000, video: 'hd' };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (PNG_SIZES.includes(s.png)) state.png = s.png;
  if (s.video === 'hd' || s.video === 'preview') state.video = s.video;
} catch {
  /* navegador sem armazenamento: vale só nesta visita */
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* idem */
  }
}

export const getPngSize = () => state.png;
export function setPngSize(v) {
  if (PNG_SIZES.includes(v)) state.png = v;
  save();
}
export const getVideoMode = () => state.video;
export function setVideoMode(v) {
  state.video = v === 'preview' ? 'preview' : 'hd';
  save();
}

// lado maior pedido → [largura, altura] da imagem
export function sizeFor(ratio, long) {
  const r = ratio > 0 ? ratio : 1;
  return r >= 1 ? [long, Math.max(1, Math.round(long / r))] : [Math.max(1, Math.round(long * r)), long];
}

const even = (v) => Math.max(2, Math.round(v / 2) * 2); // H.264 exige par

// [largura, altura] do vídeo, ou null = grave no tamanho da prévia
export function videoSize(ratio) {
  if (state.video !== 'hd') return null;
  const r = ratio > 0 ? ratio : 1;
  const side = hooks.videoSide || 1080;
  let w = r >= 1 ? side * r : side;
  let h = r >= 1 ? side : side / r;
  const k = Math.min(1, (side * 16) / 9 / Math.max(w, h));
  return [even(w * k), even(h * k)];
}
