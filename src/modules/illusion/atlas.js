// As formas do Azulejo numa imagem só (4x4 casas de 128px), pro shader da
// Ilusão ler. Branco sobre transparente: o shader usa só o alfa como máscara
// e pinta com as cores do tema. Mesmo desenho do catálogo do Azulejo
// (grid-icons/shapes.js), canto 'tl' nas formas orientadas: a rotação de
// cada casa quem faz é o shader, igual ao Azulejo.
import { SHAPES } from '../grid-icons/shapes.js';

export const ATLAS_CELL = 128;
export const ATLAS_GRID = 4;
export const ATLAS_MAX = ATLAS_GRID * ATLAS_GRID;
// quando o tema não diz quais formas usar
export const FALLBACK_SHAPES = ['quarterCircle', 'triangle', 'diamond', 'disc', 'cornerNotch', 'hourglass'];

export function atlasKeys(allowed) {
  const keys = (allowed || []).filter((k) => SHAPES[k]);
  return (keys.length ? keys : FALLBACK_SHAPES).slice(0, ATLAS_MAX);
}

function loadSvg(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function buildAtlas(keys) {
  const S = ATLAS_CELL;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S * ATLAS_GRID;
  const ctx = canvas.getContext('2d');
  const imgs = await Promise.all(
    keys.map((k) =>
      loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${SHAPES[k].draw(S, '#ffffff', 'tl', {})}</svg>`)
    )
  );
  imgs.forEach((img, i) => ctx.drawImage(img, (i % ATLAS_GRID) * S, Math.floor(i / ATLAS_GRID) * S, S, S));
  return canvas;
}
