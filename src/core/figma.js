// O Kata dentro do Figma (/figma/): a janela do plugin abre esta página, e as
// duas pontas trocam mensagens. Aqui fica a ponte; a barra é ui/figmaBar.js e
// o outro lado é figma-plugin/code.js. Fora de /figma/ nada disto liga.
import { hooks, getPiece } from './desktop.js';
import { lastPhoto } from './lastPhoto.js';

export const isFigma = typeof location !== 'undefined' && typeof document !== 'undefined' && /^\/figma(\/|$)/.test(location.pathname) && window.parent !== window;
const MAX = 4096; // o Figma não aceita imagem maior
const KINDS = { png: 'image', jpg: 'image', webp: 'image', gif: 'image', svg: 'svg', mp4: 'video', webm: 'video' };

const hears = new Set();
export const onFigma = (fn) => (hears.add(fn), () => hears.delete(fn));
const tell = (m) => hears.forEach((fn) => fn(m));
/** Fala com o plugin. */
export const toFigma = (m) => window.parent.postMessage({ pluginMessage: { kata: 1, ...m }, pluginId: '*' }, '*');

export const bytesToBlob = (bytes, type = 'image/png') => new Blob([bytes], { type });
const bytesOf = async (blob) => new Uint8Array(await blob.arrayBuffer());

/** Tamanho que cabe no Figma, sem mudar a proporção. */
export function fitSize(w, h, max = MAX) {
  const k = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}
// PNG, JPG e GIF passam direto; o resto, e o que é grande demais, é redesenhado
async function forFigma(blob, max = MAX) {
  const bmp = await createImageBitmap(blob);
  const { width, height } = bmp;
  const [w, h] = fitSize(width, height, max);
  if (blob.type === 'image/gif' || (w === width && h === height && /png|jpeg/.test(blob.type))) {
    bmp.close();
    return { blob, w: width, h: height };
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const out = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (!out) throw new Error('imagem vazia');
  return { blob: out, w, h };
}
function svgSize(text) {
  const el = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const v = (el.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const w = parseFloat(el.getAttribute('width')) || v[2] || 1000;
  const h = parseFloat(el.getAttribute('height')) || v[3] || 1000;
  return [w, h];
}

export const target = {
  /** 'new' põe uma camada nova; 'fill' põe na camada selecionada */
  where: 'new',
  /** a arte partiu da camada selecionada: a nova sai do mesmo tamanho */
  from: false,
  /** o nome da camada nova */
  name: () => 'Kata',
};
let id = 0;
/** Põe um arquivo no Figma. */
export async function placeInFigma(blob, filename) {
  const kind = KINDS[String(filename).split('.').pop().toLowerCase()];
  tell({ type: 'placing' });
  try {
    const link = getPiece()?.link?.() || null;
    const m = { type: 'place', id: ++id, kind, name: target.name(), where: target.where, from: target.from, hash: link?.hash || '', photo: null };
    if (kind === 'svg') {
      m.text = await blob.text();
      [m.w, m.h] = svgSize(m.text);
    } else if (kind === 'video') {
      m.bytes = await bytesOf(blob);
      const c = document.querySelector('#app canvas');
      [m.w, m.h] = [c?.width || 1080, c?.height || 1080];
    } else {
      const fit = await forFigma(blob);
      Object.assign(m, { bytes: await bytesOf(fit.blob), w: fit.w, h: fit.h });
    }
    // a peça usa foto da pessoa: ela vai junto, pra dar pra continuar depois
    if (link?.lost && kind !== 'svg') {
      const photo = await lastPhoto();
      if (photo) m.photo = await bytesOf((await forFigma(photo, 3000)).blob);
    }
    toFigma(m);
  } catch (err) {
    console.error(err);
    tell({ type: 'error', code: 'fail' });
  }
}

export function initFigma() {
  if (!isFigma) return;
  // tudo que o Kata baixaria e o Figma entende vai pra lá; projeto, PSD e zip seguem como arquivo
  hooks.save = (blob, name) => {
    if (!KINDS[String(name).split('.').pop().toLowerCase()]) return false;
    placeInFigma(blob, name);
    return true;
  };
  window.addEventListener('message', (e) => {
    // no Figma de verdade quem fala é a janela de fora, não a que embrulha esta
    if (e.source !== window.parent && e.source !== window.top) return;
    const m = e.data?.pluginMessage;
    if (m && typeof m.type === 'string') tell(m);
  });
}
