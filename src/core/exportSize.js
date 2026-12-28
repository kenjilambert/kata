// Tamanho do que sai do Kata: uma escolha só, valendo pra todas as abas.
// Imagem: o lado maior, em px. Vídeo: o formato escolhido na aba, com o lado
// menor em 1080 (9:16 dá 1080×1920, 16:9 dá 1920×1080, 1:1 dá 1080×1080),
// ou o tamanho da prévia, mais leve de gravar.
import { hooks, isDesktop } from './desktop.js';
import { isFigma } from './figma.js';

const KEY = 'kata.exportSize';
const ALL = [1080, 2160, 3000, 3840, 6000, 8192];
/** O maior lado que este aparelho aguenta: placa de vídeo e memória. No celular
    fica em 4K (o iPhone não passa disso num canvas). */
export function sizeLimit({ texture, memory = 8, phone = false, desktop = false }) {
  if (desktop) return 8192;
  if (phone || texture < 6000 || memory < 4) return 3840;
  return texture < 8192 || memory < 8 ? 6000 : 8192;
}
function askLimit() {
  if (isFigma) return 3840; // o Figma não aceita imagem maior que 4096
  if (isDesktop || typeof document === 'undefined') return sizeLimit({ desktop: isDesktop, texture: 0 });
  let texture = 4096;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) {
      texture = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    /* sem WebGL: fica no 4K */
  }
  const phone = matchMedia('(max-width: 768px), (hover: none) and (pointer: coarse)').matches;
  return sizeLimit({ texture, memory: navigator.deviceMemory, phone });
}
export const PNG_MAX = askLimit();
export const PNG_SIZES = ALL.filter((v) => v <= PNG_MAX);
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
