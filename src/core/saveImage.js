// O botão de imagem de todas as abas: PNG, JPG, WebP ou PDF, com ou sem o fundo.
import { downloadBlob } from './export.js';
import { patternState } from './patternState.js';
import { getPngChoice, getPngDpi, OWN_CM } from './exportSize.js';

const KEY = 'kata.imageType';
export const IMAGE_TYPES = ['png', 'jpg', 'webp', 'pdf'];
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'image/jpeg' };
const CREAM = '#f1eec0'; // atrás do que não tem fundo, no JPG
let type = 'png';
let clear = false;
try {
  if (IMAGE_TYPES.includes(localStorage.getItem(KEY))) type = localStorage.getItem(KEY);
} catch {
  /* sem armazenamento: vale só nesta visita */
}

export const imageType = () => type;
export const imageName = () => ({ png: 'PNG', jpg: 'JPG', webp: 'WebP', pdf: 'PDF' })[type];
/** JPG e PDF não guardam transparência. */
export const isSolid = () => type === 'jpg' || type === 'pdf';
export const isClear = () => clear;
export const wantsClear = () => clear && !isSolid();
export const setClear = (v) => (clear = !!v);
let clearHere = false; // a aba aberta tem o Fundo transparente?
export const setClearHere = (v) => (clearHere = !!v);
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

/** Um PDF de uma página: o JPG dentro, no tamanho real do papel. */
export async function pdfOf(jpg, w, h, dpi) {
  const pt = (v) => ((v / dpi) * 72).toFixed(2);
  const say = new TextEncoder();
  const parts = [];
  const at = [];
  let size = 0;
  const put = (x) => {
    const b = typeof x === 'string' ? say.encode(x) : x;
    parts.push(b);
    size += b.length;
  };
  const obj = (head, data) => {
    at.push(size);
    put(`${at.length} 0 obj\n${head}`);
    if (data) (put('\nstream\n'), put(data), put('\nendstream'));
    put('\nendobj\n');
  };
  const draw = `q ${pt(w)} 0 0 ${pt(h)} 0 0 cm /I Do Q`;
  const img = new Uint8Array(await jpg.arrayBuffer());
  put('%PDF-1.4\n');
  obj('<</Type/Catalog/Pages 2 0 R>>');
  obj('<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(w)} ${pt(h)}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`);
  obj(`<</Length ${draw.length}>>`, draw);
  obj(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.length}>>`, img);
  const xref = size;
  put(`xref\n0 ${at.length + 1}\n0000000000 65535 f \n${at.map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function redraw(blob, work) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  work(g, c, bmp);
  bmp.close();
  const out = await new Promise((r) => c.toBlob(r, MIME[type], type === 'pdf' ? 0.97 : 0.94));
  if (!out) throw new Error('imagem vazia');
  out.wide = c.width;
  out.tall = c.height;
  return out;
}

// a medida, o papel e a transparência vão no nome: dois tamanhos não viram "(1)"
async function sizeName(blob) {
  const v = new DataView(await blob.slice(16, 24).arrayBuffer());
  return `${v.getUint32(0)}x${v.getUint32(4)}`;
}

/** `blob` é o PNG da aba. `cut`: a aba não sabe desenhar sem fundo, tira daqui. */
export async function saveImage(blob, name, { cut = false, dpi = 0, look } = {}) {
  if (!blob) throw new Error('sem imagem');
  const sheet = !dpi && typeof getPngChoice() === 'string' && getPngChoice() !== OWN_CM ? getPngChoice() : '';
  const base = [name.replace(/\.png$/, ''), sheet, await sizeName(blob), clearHere && wantsClear() ? 'transparente' : ''].filter(Boolean).join('-');
  dpi ||= getPngDpi();
  const strip = cut && wantsClear();
  if (type === 'png' && !strip) return downloadBlob(await withDpi(blob, dpi), `${base}.png`);
  const out = await redraw(blob, (g, c, bmp) => {
    if (isSolid()) {
      // silhueta preta fica no creme; no resto volta a cor de fundo da própria arte
      const p = patternState;
      g.fillStyle = p.transparentBg && !(p.blackIcon && !p.invertColors) && /^#[0-9a-f]{6}$/i.test(p.background || '') ? p.background : CREAM;
      g.fillRect(0, 0, c.width, c.height);
    }
    g.drawImage(bmp, 0, 0);
    if (!strip) return;
    const px = g.getImageData(0, 0, c.width, c.height);
    // look: a aba mudou as cores só na imagem (preto e branco), e não na paleta
    cutBackground(px.data, look?.background || patternState.background || '#0a0a0a', look?.colors || (patternState.colors || []).map((x) => x.color || x.hex || x));
    g.putImageData(px, 0, 0);
  });
  if (type === 'pdf') return downloadBlob(await pdfOf(out, out.wide, out.tall, dpi), `${base}.pdf`);
  // navegador que não grava WebP devolve PNG: o nome acompanha o arquivo
  const ext = out.type === 'image/png' ? 'png' : out.type === 'image/jpeg' ? 'jpg' : 'webp';
  downloadBlob(await withDpi(out, dpi), `${base}.${ext}`);
}

