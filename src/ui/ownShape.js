// O desenho que a pessoa envia pra virar ícone, em toda aba que usa formas.
import { sanitizeSvgForRecolor } from '../modules/grid-icons/svgVectorShape.js';
import { createButton } from './controls/button.js';
import { t } from '../core/i18n.js';

function rasterizeCustomShape(blob, size = 128) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  return new Promise((resolve, reject) => {
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

      // extrai uma máscara de silhueta: pixel opaco+escuro = parte do ícone,
      // pixel transparente ou claro = fundo. Assim o ícone pode ser
      // repintado com qualquer cor da paleta, igual as formas nativas.
      // Imagem com transparência de verdade (logo branco em PNG sem fundo)
      // usa só o alfa — pela luminância ela virava uma máscara vazia.
      const { data } = ctx.getImageData(0, 0, size, size);
      // conta só a área onde a imagem foi desenhada (o canvas é quadrado e
      // a imagem pode ter sobrado com faixas vazias dos lados)
      const drawnX0 = Math.floor((size - w) / 2);
      const drawnY0 = Math.floor((size - h) / 2);
      const drawnX1 = Math.ceil((size + w) / 2);
      const drawnY1 = Math.ceil((size + h) / 2);
      let drawnPixels = 0;
      let transparentPixels = 0;
      for (let y = drawnY0; y < drawnY1; y++) {
        for (let x = drawnX0; x < drawnX1; x++) {
          drawnPixels++;
          if (data[(y * size + x) * 4 + 3] < 128) transparentPixels++;
        }
      }
      const useAlphaOnly = drawnPixels > 0 && transparentPixels / drawnPixels > 0.02;
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = size;
      maskCanvas.height = size;
      const maskCtx = maskCanvas.getContext('2d');
      const maskImageData = maskCtx.createImageData(size, size);
      for (let i = 0; i < data.length; i += 4) {
        const luminance = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        const alpha = data[i + 3] / 255;
        const maskAlpha = useAlphaOnly ? alpha : alpha * (1 - luminance);
        maskImageData.data[i] = 255;
        maskImageData.data[i + 1] = 255;
        maskImageData.data[i + 2] = 255;
        maskImageData.data[i + 3] = Math.round(maskAlpha * 255);
      }
      maskCtx.putImageData(maskImageData, 0, 0);

      URL.revokeObjectURL(url);
      resolve(maskCanvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar imagem'));
    };
    img.src = url;
  });
}

/** Lê o arquivo: SVG fica vetor, foto ou PNG vira silhueta. Falha se não abrir. */
export async function readOwnShape(file) {
  const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');

  let vectorShape = null;
  if (isSvg) {
    try {
      const text = await file.text();
      vectorShape = sanitizeSvgForRecolor(text);
    } catch (err) {
      vectorShape = null;
    }
  }

  let entry;
  if (vectorShape) {
    entry = { kind: 'vector', viewBox: vectorShape.viewBox, innerMarkup: vectorShape.innerMarkup };
    // ícone de linha: guarda a pintura da raiz (ver svgVectorShape.js)
    if (vectorShape.paint === 'stroke') {
      entry.paint = 'stroke';
      entry.strokeWidth = vectorShape.strokeWidth;
    }
  } else {
    entry = { kind: 'mask', maskDataUrl: await rasterizeCustomShape(file) };
  }
  return entry;
}

/** O botão que escolhe o arquivo. onPick(entry), ou onFail(err). */
export function createShapeUpload(onPick, onFail) {
  const file = document.createElement('input');
  Object.assign(file, { type: 'file', accept: 'image/*', hidden: true });
  file.setAttribute('aria-label', t('uploadShapeButton'));
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      onPick(await readOwnShape(f));
    } catch (err) {
      onFail(err);
    }
  });
  return [createButton({ label: t('uploadShapeButton'), onClick: () => file.click() }).el, file];
}
