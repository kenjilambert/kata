// Arquivos pra continuar em outro programa: PSD com camadas, vetor de qualquer
// arte e estampa que repete. A conta pesada roda fora da tela (core/heavy.js).
import { createPsd } from '../../core/psd.js';
import { heavy, pixelsOf, canvasOf } from '../../core/heavy.js';

export const FILES = {
  pt: {
    forEdit: 'Pra abrir em outro programa', psd: 'Photoshop com camadas (PSD)', psdHint: 'Cada foto, texto e forma vai numa camada, e cada efeito também. Abre no Photoshop, no Photopea, no Affinity e no Procreate.', psdBg: 'Fundo', psdMix: 'Tudo junto', psdSmall: 'São muitas camadas: o PSD saiu com {a} × {b} px.',
    asVector: 'Em vetor', vecN: 'Quantas cores', vecSmooth: 'Suavizar contorno', vecDirt: 'Tirar sujeira', vec: 'Baixar em vetor (SVG)', vecHint: 'Funciona com qualquer imagem e abre no Illustrator e no Figma. Em zero, o contorno segue o pixel.', vecMany: 'Tem detalhe demais pra virar vetor. Use menos cores ou tire mais sujeira.', vecOk: 'Vetor pronto, com {n} cores',
    asTile: 'Estampa seamless', tileMode: 'Tipo de emenda', tileCut: 'Corte invisível', tileMirror: 'Espelhado', tileOver: 'Sobreposição', tileSoft: 'Suavizar emenda', tileSee: 'Ver repetindo', tileShut: 'Fechar a prévia', tile: 'Baixar a estampa (PNG)', tileHint: 'O corte passa por onde os lados já combinam. Serve pra tecido, papel de parede e fundo de site.', tileAlt: 'A imagem repetida três vezes pra cada lado',
  },
  en: {
    forEdit: 'To open in another app', psd: 'Photoshop with layers (PSD)', psdHint: 'Each photo, text and shape gets its own layer, and so does each effect. Opens in Photoshop, Photopea, Affinity and Procreate.', psdBg: 'Background', psdMix: 'All together', psdSmall: 'That’s a lot of layers: the PSD came out at {a} × {b} px.',
    asVector: 'As vector', vecN: 'How many colors', vecSmooth: 'Smooth outline', vecDirt: 'Remove specks', vec: 'Download as vector (SVG)', vecHint: 'Works with any piece and opens in Illustrator and Figma. At zero, the outline follows the pixels.', vecMany: 'Too much detail to become a vector. Use fewer colors or remove more specks.', vecOk: 'Vector ready, with {n} colors',
    asTile: 'Seamless pattern', tileMode: 'Seam type', tileCut: 'Invisible seam', tileMirror: 'Mirrored', tileOver: 'Overlap', tileSoft: 'Soften the seam', tileSee: 'Check the repeat', tileShut: 'Close the preview', tile: 'Download the pattern (PNG)', tileHint: 'The seam goes where the sides already match. Good for fabric, wallpaper and site backgrounds.', tileAlt: 'The piece repeated three times each way',
  },
};

// as misturas que os outros programas também têm; o resto entra como normal
const BLEND_KEY = { 1: 'mul ', 2: 'scrn', 3: 'lite', 4: 'dark', 5: 'diff', 6: 'over', 14: 'sLit', 15: 'hLit', 16: 'div ', 17: 'idiv', 18: 'smud', 19: 'fsub', 20: 'hue ', 21: 'sat ', 22: 'colr', 23: 'lum ' };
const ROOM = 130e6; // pontos somando todas as camadas: acima disso o celular fecha a aba

/** O tamanho do PSD: o pedido, ou menor quando são camadas demais. */
export function psdSize([w, h], layers) {
  const k = Math.min(1, Math.sqrt(ROOM / (w * h * (layers + 2))), 6000 / Math.max(w, h));
  return [Math.round(w * k), Math.round(h * k)];
}

/** names: { bg, mix, layer(l), shadow(l), fx(f), group(g) }. tell(feito, total). */
export async function makePsd(eng, size, { bg, dpi, names, tell }) {
  let psd = null;
  let blob = null;
  let first = true;
  const used = new Map();
  // dois "Texto" viram "Texto" e "Texto 2"
  const label = (s) => {
    const n = (used.get(s) || 0) + 1;
    used.set(s, n);
    return n > 1 ? `${s} ${n}` : s;
  };
  await eng.exportLayers(...size, ({ layer: l, shadow, fx, mix, flat, data }, [w, h], i, all) => {
    if (!psd) {
      psd = createPsd(w, h, dpi || 72);
      const fill = new Uint32Array(w * h).fill((0xff000000 | (parseInt(bg.slice(5, 7), 16) << 16) | (parseInt(bg.slice(3, 5), 16) << 8) | parseInt(bg.slice(1, 3), 16)) >>> 0);
      // a folha vazia já é o fundo: não precisa de outro
      if (!(l && names.layer(l) === names.bg)) psd.add({ name: label(names.bg), data: new Uint8ClampedArray(fill.buffer) });
    }
    psd.folder?.(flat || !l?.g ? '' : l.g, l?.g ? names.group(l.g) : ''); // grupo vira pasta
    if (flat) return void (blob = psd.finish(data));
    if (shadow) psd.add({ name: label(names.shadow(l)), data, opacity: l.op });
    else if (l) psd.add({ name: label(names.layer(l)), data, opacity: l.op, blend: (!first && BLEND_KEY[l.blend]) || 'norm', clip: !!l.clip && !first });
    else psd.add({ name: label(fx ? names.fx(fx) : names.mix), data });
    first = false;
    tell?.(Math.min(i + 1, all), all);
  });
  return blob;
}

export const makeVector = async (png, { n, smooth, dirt }) => {
  // o contorno macio não ganha nada acima disso, e o arquivo fica leve
  const img = await pixelsOf(png, 2000);
  return heavy('trace', img, { n, smooth, dirt });
};

export async function makeTile(png, { mode, over, soft }) {
  return canvasOf(await heavy('seamless', await pixelsOf(png), { mode, over: over / 100, soft: soft / 100 }));
}

/** Desenha a estampa três por três num canvas. */
export function showTile(canvas, tile) {
  const k = 480 / Math.max(tile.width, tile.height);
  const [w, h] = [Math.max(1, Math.round((tile.width * k) / 1.5)), Math.max(1, Math.round((tile.height * k) / 1.5))];
  canvas.width = w * 3;
  canvas.height = h * 3;
  const x = canvas.getContext('2d');
  for (let i = 0; i < 9; i++) x.drawImage(tile, (i % 3) * w, Math.floor(i / 3) * h, w, h);
}
