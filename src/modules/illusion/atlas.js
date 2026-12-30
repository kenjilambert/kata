// As formas do Azulejo numa imagem só (4x4 casas de 128px), pro shader da
// Ilusão ler. Branco sobre transparente: o shader usa só o alfa como máscara
// e pinta com as cores do tema. Mesmo desenho do catálogo do Azulejo
// (grid-icons/shapes.js), canto 'tl' nas formas orientadas: a rotação de
// cada casa quem faz é o shader, igual ao Azulejo.
import { SHAPES } from '../grid-icons/shapes.js';
import { formDef, formsNow } from '../../core/shapeForm.js';

export const ATLAS_CELL = 128;
export const ATLAS_GRID = 4;
export const ATLAS_MAX = ATLAS_GRID * ATLAS_GRID;
// quando o tema não diz quais formas usar
export const FALLBACK_SHAPES = ['quarterCircle', 'triangle', 'diamond', 'disc', 'cornerNotch', 'hourglass'];

// defs: as formas que dá pra desenhar (o catálogo + as da pessoa)
export function atlasKeys(allowed, defs = SHAPES) {
  const keys = (allowed || []).filter((k) => defs[k]);
  return (keys.length ? keys : FALLBACK_SHAPES).slice(0, ATLAS_MAX);
}

export function loadSvg(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

// forma enviada como imagem (máscara): o claro é a forma. Vira alfa.
export async function maskCell(url, S) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = url;
  });
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S);
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] * 0.299 + d.data[i + 1] * 0.587 + d.data[i + 2] * 0.114) * (d.data[i + 3] / 255);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
    d.data[i + 3] = lum;
  }
  x.putImageData(d, 0, 0);
  return c;
}

/**
 * Sobe as formas pra placa, uma camada pra cada. Numa folha só, a casa pequena
 * pegava um fiapo da forma do lado: riscos finos entre as casas.
 */
export function putShapes(gl, tex, canvas) {
  const S = canvas ? canvas.width / ATLAS_GRID : 1;
  const n = canvas ? ATLAS_MAX : 1;
  const all = new Uint8Array(S * S * n * 4);
  if (canvas) {
    const x = canvas.getContext('2d');
    for (let i = 0; i < n; i++) all.set(x.getImageData((i % ATLAS_GRID) * S, Math.floor(i / ATLAS_GRID) * S, S, S).data, i * S * S * 4);
  }
  const T = gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(T, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage3D(T, 0, gl.RGBA, S, S, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, all);
  gl.generateMipmap(T);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export async function buildAtlas(keys, defs = SHAPES, S = ATLAS_CELL, forms = formsNow()) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S * ATLAS_GRID;
  const ctx = canvas.getContext('2d');
  const imgs = await Promise.all(
    keys.map((k) => {
      const def = formDef(k, defs[k] || SHAPES[k], forms);
      if (def.maskDataUrl) return maskCell(def.maskDataUrl, S).catch(() => null);
      return loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${def.draw(S, '#ffffff', 'tl', {})}</svg>`).catch(() => null);
    })
  );
  imgs.forEach((img, i) => img && ctx.drawImage(img, (i % ATLAS_GRID) * S, Math.floor(i / ATLAS_GRID) * S, S, S));
  return canvas;
}
