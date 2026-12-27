// "Runtime" do Som: o que roda por quadro em cima de UM canvas (pintar os
// níveis, capturar GIF) — sem saber se esse canvas é o <canvas> da página
// (fallback na main thread) ou um OffscreenCanvas dentro de um Web Worker:
//
//   engine.js (fallback)  ──▶ createSoundRuntime(canvasDaPagina)
//   render.worker.js      ──▶ createSoundRuntime(offscreenCanvas, { present })
//
// Diferente do Gradiente, NÃO tem laço aqui: quem dita o ritmo é o engine na
// main thread, porque a fonte dos quadros é o AnalyserNode (Web Audio não
// roda em worker) — a cada quadro ele lê o espectro, suaviza (attack/
// release) e chama paintLevels(levels) com um Float32Array pequeno (uma
// entrada por barra). O desenho pesado (cols×rows formas) é o que fica aqui.
import { createFinishLayer } from '../../core/finish.js';
import { createSvgContext } from '../../core/svgContext.js';
import { createGifRecorder, scanFramesPalette } from '../../core/gifEncoder.js';
import { trailFrames } from '../video-tiles/shapes.js';
import { buildSoundGifPalette, createSoundPainter, GIF_FPS, GIF_MAX_SECONDS } from './draw.js';

export function createSoundRuntime(canvas, { onGifCaptureEnd, present } = {}) {
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  const painter = createSoundPainter();
  const layer = createFinishLayer(ctx);
  const beat = () => performance.now() / 8000;

  let options = null; // snapshot vindo do engine (ver setOptions)
  let gifSize = { width: 1, height: 1 };
  let recent = []; // últimos níveis pintados (só os que o rastro ainda mostra)

  // o engine já calculou cols/rows e o tamanho do canvas — aqui só aplica
  // (o canvas de trabalho é NOSSO, seja o da página ou o offscreen).
  function setOptions(next, size) {
    options = next;
    const resized = canvas.width !== size.width || canvas.height !== size.height;
    if (canvas.width !== size.width) canvas.width = size.width;
    if (canvas.height !== size.height) canvas.height = size.height;
    gifSize = { width: size.gifWidth, height: size.gifHeight };
    // mudar o tamanho apaga o canvas: repinta já, senão pisca (e o vídeo
    // começaria com um quadro vazio)
    if (resized && recent.length) {
      painter.paint(layer.begin(options), canvas.width, canvas.height, { ...options, trail: 0 }, recent[recent.length - 1]);
      layer.end(options, beat(), true);
      present?.(canvas);
    }
  }

  function paintLevels(levels) {
    if (!options) return;
    recent.push(Float32Array.from(levels));
    recent = recent.slice(-trailFrames(options.trail));
    painter.paint(layer.begin(options), canvas.width, canvas.height, options, levels);
    layer.end(options, beat(), true);
    present?.(canvas);
  }

  // a imagem de agora REPINTADA em outro tamanho (não esticada): refaz os
  // últimos quadros pra o rastro sair igual
  function renderStill({ width, height, svg = false, clear = false }) {
    if (svg) {
      const pen = createSvgContext(width, height);
      // só o quadro de agora: o rastro encheria o arquivo de formas escondidas
      painter.paint(pen, width, height, { ...options, trail: 0 }, recent[recent.length - 1] || []);
      return Promise.resolve(pen.toBlob(clear ? options.background : null));
    }
    const out = typeof document === 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
    const outCtx = out.getContext('2d');
    (recent.length ? recent : [[]]).forEach((levels, i) => {
      painter.paint(outCtx, width, height, { ...options, clear, ...(i ? {} : { trail: 0 }) }, levels);
    });
    layer.still(out, options);
    return out.convertToBlob ? out.convertToBlob({ type: 'image/png' }) : new Promise((done) => out.toBlob(done, 'image/png'));
  }

  const gif = createGifRecorder({
    source: () => canvas,
    getSize: () => gifSize,
    fps: GIF_FPS,
    maxSeconds: GIF_MAX_SECONDS,
    buildPalette: (frames) => buildSoundGifPalette(options, frames, scanFramesPalette),
    onCaptureEnd: onGifCaptureEnd,
  });

  return {
    setOptions,
    paintLevels,
    renderStill, // Promise<Blob>
    startGif: gif.start,
    stopGif: gif.stop, // síncrono: Blob | null
    destroy() {
      gif.destroy();
      layer.dispose();
    },
  };
}

