import { track, currentTab } from './usage.js';
import { hooks } from './desktop.js';
import { weldText, saveVector } from './vector.js';
import { getLang } from './i18n.js';

export function serializeSvgDocument(svgString) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svgString}`;
}

// Os nomes nascem em português; em inglês e japonês o arquivo sai com o nome em inglês.
const EN = { icone: 'tile', azulejo: 'tile', gradiente: 'gradient', mosaico: 'mosaic', objeto: 'object', fontes: 'type', textura: 'texture', mistura: 'blend', som: 'sound', quadro: 'frame', galeria: 'gallery', paleta: 'palette', receita: 'recipe', formas: 'shapes', estampa: 'repeat', fotos: 'photos', cores: 'colors', pacote: 'pack', relevo: 'relief', vetor: 'vector', tintas: 'inks', quadros: 'frames', transparente: 'transparent' };
export function localName(filename, lang = getLang()) {
  let name = String(filename).replace(/^icone-/, 'kata-icone-').replace('-sem-fundo', '-transparente');
  if (lang === 'pt' || !/^kata-/.test(name)) return name.replace(/^kata-icone-/, 'kata-azulejo-');
  const dot = name.search(/\.[a-z0-9]+$/i);
  const [base, ext] = dot < 0 ? [name, ''] : [name.slice(0, dot), name.slice(dot)];
  return base.split('-').map((w) => EN[w] || w).join('-') + ext;
}

export function downloadBlob(blob, original) {
  const filename = localName(original);
  track('baixou', `${currentTab()} ${String(filename).split('.').pop()}`);
  if (hooks.save?.(blob, filename)) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // o navegador do celular baixa calado: o Kata avisa (ver main.js)
  window.dispatchEvent(new CustomEvent('kata:baixou', { detail: filename }));
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// "moldura" de exportação (proporção W:H) — o preview em si é sempre
// quadrado, mas pra usar como wallpaper/post/story às vezes faz sentido
// exportar num formato retangular. null/1 = sem moldura, exporta o
// quadrado puro (comportamento de sempre).
export const EXPORT_FRAME_RATIOS = {
  square: 1,
  portrait: 4 / 5,
  poster: 2 / 3,
  paper: 210 / 297,
  story: 9 / 16,
  landscape: 16 / 9,
};

// export em tamanho fixo (não múltiplo do ICON_SIZE interno de 420px) —
// resolução baixa o suficiente pra sair pixelada quando colada em qualquer
// lugar que não seja a tela pequena do preview. 1500px cobre uso em pôster/
// impressão sem ficar gigante. O SVG usa essa mesma unidade de referência
// só pra calcular a moldura (é vetor — "1500" ali vira unidade de viewBox,
// não pixel fixo, então o arquivo continua escalando sem perder qualidade).
export const DEFAULT_PNG_TARGET_SIZE = 1500;

// as 4 opções de formato já são frações pequenas conhecidas (1:1, 4:5,
// 9:16, 16:9) — usar o próprio numerador/denominador como CONTAGEM de
// ladrilhos (4x5, 9x16, 16x9...) reproduz a proporção pedida com precisão
// exata (não uma aproximação por arredondamento) e garante ladrilhos
// sempre INTEIROS — nunca um pedaço cortado de ícone na borda da moldura.
// Antes a conta era feita em cima de um tamanho de referência (420px) que
// raramente dava um número inteiro de ladrilhos pra qualquer proporção que
// não fosse quadrada — sobrava sempre uma fatia cortada na borda.
const TILE_COUNTS_BY_RATIO = [
  { ratio: 1, tiles: [1, 1] },
  { ratio: 4 / 5, tiles: [4, 5] },
  { ratio: 9 / 16, tiles: [9, 16] },
  { ratio: 16 / 9, tiles: [16, 9] },
];

// exportada — o overlay do controle de blocos (grid-icons/index.js)
// também precisa saber quantos ladrilhos cabem em cada eixo pra saber o
// tamanho de UM ladrilho só (o que ele edita), não mais assumir "1 eixo
// sempre tem exatamente 1 ladrilho" (isso deixou de ser verdade — ver
// comentário acima de TILE_COUNTS_BY_RATIO).
export function tileCountsForRatio(ratio) {
  const known = TILE_COUNTS_BY_RATIO.find((entry) => Math.abs(entry.ratio - ratio) < 0.001);
  if (known) return known.tiles;
  // só cai aqui se o app ganhar uma proporção nova que não esteja na
  // lista acima — não é exato, mas ainda garante ladrilhos inteiros.
  return ratio >= 1 ? [Math.max(1, Math.round(ratio)), 1] : [1, Math.max(1, Math.round(1 / ratio))];
}

// mesma conta que frameSvgString faz por dentro pra decidir o tamanho do
// canvas — exposta separada pra UI conseguir mostrar "vai sair
// 1500×1875px" no seletor de formato sem duplicar (e sem dessincronizar)
// essa matemática.
export function frameCanvasSize(ratio, targetSize = DEFAULT_PNG_TARGET_SIZE) {
  if (!ratio || ratio === 1) return { width: targetSize, height: targetSize };
  const [tilesW, tilesH] = tileCountsForRatio(ratio);
  const exactRatio = tilesW / tilesH;
  if (exactRatio >= 1) return { width: Math.round(targetSize * exactRatio), height: targetSize };
  return { width: targetSize, height: Math.round(targetSize / exactRatio) };
}

// aplica a "moldura" de exportação — quando a proporção pedida não é
// quadrada, o espaço extra NUNCA fica vazio: em vez de centralizar o
// ícone com barras de cor de fundo do lado, ele se REPETE (como um
// azulejo de verdade) até preencher o retângulo inteiro, sempre em
// ladrilhos INTEIROS (ver tileCountsForRatio acima — nunca um ladrilho
// cortado na borda). Como o ícone é vetor, isso é só um <pattern> do SVG
// repetindo o ícone original — nenhuma rasterização, nenhuma distorção.
export function frameSvgString(svgString, ratio, background) {
  if (!ratio || ratio === 1) return svgString;
  const width = Number(svgString.match(/width="(\d+(\.\d+)?)"/)?.[1] || 800);
  const height = Number(svgString.match(/height="(\d+(\.\d+)?)"/)?.[1] || 800);
  const [tilesW, tilesH] = tileCountsForRatio(ratio);
  const canvasW = width * tilesW;
  const canvasH = height * tilesH;
  const patternId = `kata-frame-tile-${Math.random().toString(36).slice(2, 9)}`;
  const bgRect = background ? `<rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="${background}" />` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}" height="${canvasH}" viewBox="0 0 ${canvasW} ${canvasH}"><defs><pattern id="${patternId}" width="${width}" height="${height}" patternUnits="userSpaceOnUse">${svgString}</pattern></defs>${bgRect}<rect x="0" y="0" width="${canvasW}" height="${canvasH}" fill="url(#${patternId})" /></svg>`;
}

export function exportSvgString(svgString, filename = 'padrao.svg', { ratio = null, background = null } = {}) {
  return saveVector(frameSvgString(svgString, ratio, background), filename);
}

// SVG → PNG (Blob), sem baixar. Junta as peças antes: senão a emenda aparece
// também na imagem
export async function rasterizeSvgToPng(svgString, options) {
  return rasterize(await weldText(svgString), options);
}
function rasterize(
  svgString,
  { targetSize = DEFAULT_PNG_TARGET_SIZE, ratio = null, background = null } = {}
) {
  return new Promise((resolve, reject) => {
    const width = Number(svgString.match(/width="(\d+(\.\d+)?)"/)?.[1] || 800);
    const height = Number(svgString.match(/height="(\d+(\.\d+)?)"/)?.[1] || 800);
    // sem moldura (ou moldura igual à proporção da própria arte): rasteriza
    // o ícone original direto, sem passar pelo pattern. Com moldura,
    // frameSvgString já devolve o SVG inteiro (repetido, do tamanho certo)
    // pronto pra virar imagem — só desenhar ele preenchendo o canvas todo.
    const noFrame = !ratio || Math.abs(ratio - width / height) < 0.001;
    const canvasSize = noFrame
      ? { width: Math.round(width * (targetSize / Math.max(width, height))), height: Math.round(height * (targetSize / Math.max(width, height))) }
      : frameCanvasSize(ratio, targetSize);
    const finalSvg = noFrame ? svgString : frameSvgString(svgString, ratio, background);

    const blob = new Blob([finalSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      // try/catch: erro aqui dentro (canvas grande demais, ex.: 4x no iPhone)
      // escapava do callback e a promise nunca terminava — quem chama não
      // conseguia mostrar o aviso de "tente um tamanho menor"
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvasSize.width;
        canvas.height = canvasSize.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas grande demais para gerar PNG');
        if (noFrame && background) {
          ctx.fillStyle = background;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            reject(new Error('Falha ao gerar PNG'));
            return;
          }
          resolve(pngBlob);
        }, 'image/png');
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar SVG para rasterizar'));
    };
    img.src = url;
  });
}

export async function exportPngFromSvgString(svgString, filename = 'padrao.png', options = {}) {
  downloadBlob(await rasterizeSvgToPng(svgString, options), filename);
}

// Copia um PNG pra área de transferência. Recebe a PROMISE do blob: o Safari só
// aceita se o ClipboardItem nascer dentro do clique.
export async function copyPngToClipboard(blobPromise) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Área de transferência indisponível');
  const png = Promise.resolve(blobPromise).then((b) => {
    if (!b) throw new Error('Falha ao gerar PNG');
    return b;
  });
  png.catch(() => {}); // quem avisa é o write logo abaixo
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

