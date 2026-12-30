// O botão de imagem de todas as abas: PNG, JPG ou WebP, com ou sem o fundo.
import { downloadBlob } from './export.js';
import { patternState } from './patternState.js';

const KEY = 'kata.imageType';
export const IMAGE_TYPES = ['png', 'jpg', 'webp'];
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
const CREAM = '#f1eec0'; // atrás do que não tem fundo, no JPG
let type = 'png';
let clear = false;
try {
  if (IMAGE_TYPES.includes(localStorage.getItem(KEY))) type = localStorage.getItem(KEY);
} catch {
  /* sem armazenamento: vale só nesta visita */
}

export const imageType = () => type;
export const imageName = () => ({ png: 'PNG', jpg: 'JPG', webp: 'WebP' })[type];
export const isClear = () => clear;
// JPG não guarda transparência
export const wantsClear = () => clear && type !== 'jpg';
export const setClear = (v) => (clear = !!v);
export function setImageType(v) {
  if (!IMAGE_TYPES.includes(v)) return;
  type = v;
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* idem */
  }
}

const rgb = (hex) => {
  const v = parseInt(String(hex).slice(1, 7), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};

/**
 * Tira a cor de fundo. Cada pixel é fundo, tinta ou a mistura dos dois numa
 * borda suave: acha qual tinta explica melhor o pixel e quanto dela tem ali.
 */
export function cutBackground(data, background, inks) {
  const B = rgb(background);
  const list = inks.map(rgb).filter((c) => Math.abs(c[0] - B[0]) + Math.abs(c[1] - B[1]) + Math.abs(c[2] - B[2]) > 12);
  const v = list.map((c) => {
    const d = [c[0] - B[0], c[1] - B[1], c[2] - B[2]];
    return [...d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2]];
  });
  let lr = -1, lg = -1, lb = -1, or = 0, og = 0, ob = 0, oa = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (r !== lr || g !== lg || b !== lb) {
      lr = r; lg = g; lb = b;
      const p = r - B[0], q = g - B[1], s = b - B[2];
      or = r; og = g; ob = b; oa = 255;
      if (p * p + q * q + s * s < 20) oa = 0;
      else {
        let best = 220; // longe de qualquer mistura: é cor própria, fica
        for (let k = 0; k < v.length; k++) {
          const c = v[k];
          const a = Math.min(1, Math.max(0, (p * c[0] + q * c[1] + s * c[2]) / c[3]));
          const e = (p - a * c[0]) ** 2 + (q - a * c[1]) ** 2 + (s - a * c[2]) ** 2 + (1 - a) * 6;
          if (e < best) {
            best = e;
            [or, og, ob] = list[k];
            oa = Math.round(a * 255);
          }
        }
      }
    }
    data[i] = or; data[i + 1] = og; data[i + 2] = ob;
    data[i + 3] = Math.min(data[i + 3], oa);
  }
}

/** Escreve os pontos por polegada no PNG ou JPG: sem isso a gráfica abre no tamanho errado. */
export async function withDpi(blob, dpi) {
  if (!(dpi > 0)) return blob;
  const b = new Uint8Array(await blob.arrayBuffer());
  if (b[0] === 0xff && b[6] === 0x4a && b[7] === 0x46) {
    const d = Math.round(dpi);
    b.set([1, d >> 8, d & 255, d >> 8, d & 255], 13);
    return new Blob([b], { type: blob.type });
  }
  if (b[1] !== 0x50 || b[2] !== 0x4e) return blob;
  const c = new Uint8Array(21);
  const v = new DataView(c.buffer);
  v.setUint32(0, 9);
  c.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  v.setUint32(8, Math.round(dpi / 0.0254));
  v.setUint32(12, Math.round(dpi / 0.0254));
  c[16] = 1;
  let crc = -1;
  for (let i = 4; i < 17; i++) {
    crc ^= c[i];
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  v.setUint32(17, ~crc >>> 0);
  return new Blob([b.subarray(0, 33), c, b.subarray(33)], { type: blob.type }); // depois do IHDR
}

async function redraw(blob, work) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  work(g, c, bmp);
  bmp.close();
  const out = await new Promise((r) => c.toBlob(r, MIME[type], 0.94));
  if (!out) throw new Error('imagem vazia');
  return out;
}

/** `blob` é o PNG da aba. `cut`: a aba não sabe desenhar sem fundo, tira daqui. */
export async function saveImage(blob, name, { cut = false, dpi = 0 } = {}) {
  if (!blob) throw new Error('sem imagem');
  const base = name.replace(/\.png$/, '');
  const strip = cut && wantsClear();
  if (type === 'png' && !strip) return downloadBlob(await withDpi(blob, dpi), `${base}.png`);
  const out = await redraw(blob, (g, c, bmp) => {
    if (type === 'jpg') {
      // silhueta preta fica no creme; no resto volta a cor de fundo da própria arte
      const p = patternState;
      g.fillStyle = p.transparentBg && !(p.blackIcon && !p.invertColors) && /^#[0-9a-f]{6}$/i.test(p.background || '') ? p.background : CREAM;
      g.fillRect(0, 0, c.width, c.height);
    }
    g.drawImage(bmp, 0, 0);
    if (!strip) return;
    const px = g.getImageData(0, 0, c.width, c.height);
    cutBackground(px.data, patternState.background || '#0a0a0a', (patternState.colors || []).map((x) => x.color || x.hex || x));
    g.putImageData(px, 0, 0);
  });
  // navegador que não grava WebP devolve PNG: o nome acompanha o arquivo
  const ext = out.type === 'image/png' ? 'png' : out.type === 'image/jpeg' ? 'jpg' : 'webp';
  downloadBlob(await withDpi(out, dpi), `${base}.${ext}`);
}

