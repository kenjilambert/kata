// Tamanho do que sai do Kata: uma escolha só, valendo pra todas as abas.
// Imagem: a medida inteira aparece no botão. Vídeo: o formato escolhido na aba, com o lado
// menor em 1080 (9:16 dá 1080×1920, 16:9 dá 1920×1080, 1:1 dá 1080×1080),
// ou o tamanho da prévia, mais leve de gravar.
import { hooks, isDesktop } from './desktop.js';
import { isFigma } from './figma.js';

const KEY = 'kata.exportSize';
export const FPS = [24, 30, 60];
const ALL = [1080, 1920, 2160, 3000, 3840, 6000, 8192];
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
/** As folhas, em mm: lado maior e lado menor. B é o do Japão (JIS). */
const SHEETS = { A5: [210, 148], A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], B5: [257, 182], B4: [364, 257], B3: [515, 364], Letter: [279.4, 215.9], Tabloid: [431.8, 279.4] };
const DPI = 300;
const MIN_DPI = 150; // abaixo disso a folha nem aparece
const px = (mm, dpi) => Math.round((mm / 25.4) * dpi);
/** 300 pontos por polegada; folha grande demais pro aparelho desce até caber. */
export const sheetDpi = (mm, max = PNG_MAX) => Math.min(DPI, Math.floor((max * 25.4) / mm));
/** Papel em pé ou deitado: [nome, lado maior, lado menor] da folha em px. */
export const PRINT_SIZES = Object.entries(SHEETS)
  .map(([name, [a, b]]) => [name, a, b, sheetDpi(a)])
  .filter(([, , , dpi]) => dpi >= MIN_DPI)
  .map(([name, a, b, dpi]) => [name, px(a, dpi), px(b, dpi), dpi]);
/** Medida livre: o lado maior, em cm. */
export const OWN_CM = 'cm';
export const CM_MAX = Math.floor((PNG_MAX / MIN_DPI) * 2.54);
const fits = (v) => PNG_SIZES.includes(v) || v === OWN_CM || PRINT_SIZES.some((p) => p[0] === v);
let ratioNow = () => 1;
/** A aba conta a proporção da arte, pro papel saber qual lado encosta na folha. */
export const setPrintRatio = (fn) => (ratioNow = fn);
/** O lado maior da imagem que cabe inteira na folha. */
export function longFor(name, ratio) {
  if (name === OWN_CM) return px(state.cm * 10, sheetDpi(state.cm * 10));
  const p = PRINT_SIZES.find((q) => q[0] === name);
  const r = ratio > 0 ? Math.max(ratio, 1 / ratio) : 1;
  return p ? Math.min(p[1], Math.round(p[2] * r)) : 3000;
}
const state = { png: 3000, video: 'hd', cm: 30, fps: 60 };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (fits(s.png)) state.png = s.png;
  if (s.cm >= 1) state.cm = Math.min(CM_MAX, +s.cm || 30);
  if (FPS.includes(s.fps)) state.fps = s.fps;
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

export const getPngChoice = () => state.png;
/** Os pontos por polegada do arquivo escolhido. */
export function getPngDpi() {
  if (state.png === OWN_CM) return sheetDpi(state.cm * 10);
  return PRINT_SIZES.find((p) => p[0] === state.png)?.[3] || DPI;
}
export const getCm = () => state.cm;
export function setCm(v) {
  state.cm = Math.min(CM_MAX, Math.max(1, +v || 1));
  save();
}
/** Quadros por segundo do vídeo que o Kata monta (o gravado ao vivo é sempre 30). */
export const getVideoFps = () => state.fps;
export function setVideoFps(v) {
  if (FPS.includes(v)) state.fps = v;
  save();
}
export const getPngSize = () => (typeof state.png === 'string' ? longFor(state.png, ratioNow()) : pngLong(state.png, ratioNow()));
/** 1080 é o lado menor, como no vídeo e nas redes (9:16 dá 1080 × 1920); os outros são o maior. */
export function pngLong(v, ratio) {
  if (v !== 1080) return v;
  const r = ratio > 0 ? Math.max(ratio, 1 / ratio) : 1;
  return Math.min(PNG_MAX, Math.round(v * r));
}
/** As medidas que dá pra escolher nesta proporção, da menor pra maior, sem repetir. */
export function pngChoices(ratio) {
  const seen = new Set();
  return PNG_SIZES.map((v) => ({ v, long: pngLong(v, ratio) })).filter(({ long }) => !seen.has(long) && seen.add(long)).sort((a, b) => a.long - b.long).map(({ v, long }) => ({ value: v, size: sizeFor(ratio, long) }));
}
export function setPngSize(v) {
  if (fits(v)) state.png = v;
  save();
}
export const getVideoMode = () => state.video;
export function setVideoMode(v) {
  state.video = v === 'preview' ? 'preview' : 'hd';
  save();
}

// lado maior pedido → [largura, altura] da imagem
export function sizeFor(ratio, long = getPngSize()) {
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
