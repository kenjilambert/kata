import { createFinish2D } from '../../core/finish.js';
import { TONE } from './draw.js';
import { steadyRecorder } from '../../core/film.js';
import { createSvgContext } from '../../core/svgContext.js';
import { randomSeed } from '../../core/seed.js';
import { framedGridDims } from '../grid-icons/generator.js';
import { canUseOffscreenWorker, connectOffscreenWorker, createDeferredBackend, watchVisibility } from '../video-tiles/offscreen.js';
import { sizeFor, videoSize } from '../../core/exportSize.js';
import { clampOutputDim, computeOutputSize, createGradientPainter, GIF_MAX_DIM, RENDER_MIN_DT } from './draw.js';
import { createGradientRuntime } from './runtime.js';

// Motor da aba Gradiente: sem fonte nenhuma (nem vídeo nem webcam) — o
// "quadro" de cada célula vem inteiramente do campo de ruído animado (ver
// draw.js/warpedPattern). Mesmo formato de objeto devolvido do Espelho
// (setOptions/start/stop/gravação), pra reaproveitar o mesmo jeito de montar
// a UI (ver index.js).
//
// Onde o desenho roda (decidido uma vez, na criação):
//   - Web Worker + OffscreenCanvas, quando o navegador suporta — o laço, o
//     ruído, a rasterização das formas E a codificação do GIF saem da main
//     thread, que fica só com a UI. É o caminho normal em Chrome/Edge/Firefox
//     /Safari recentes.
//   - fallback na main thread (como sempre foi), quando falta OffscreenCanvas
//     /transferControlToOffscreen/Worker, ou pra depuração com
//     localStorage.KATA_FORCE_MAIN_THREAD = '1' (ver offscreen.js).
// Os dois caminhos rodam o MESMO runtime.js/draw.js — o que muda é só se as
// chamadas viram postMessage ou chamadas diretas (ver os createXBackend
// abaixo). A API pública deste objeto é idêntica nos dois casos.
export function createGradientTilesEngine(outputCanvas) {
  const options = {
    resolution: 40,
    ratio: 1,
    // lado maior do canvas de saída; vazio = OUTPUT_MAX_DIM (ver clampOutputDim)
    maxDim: null,
    cols: 0,
    rows: 0,
    shapeScale: 1,
    // "tamanho das manchas": maior = manchas menores/mais numerosas (mais
    // frequência espacial), menor = manchas maiores.
    scale: 1,
    // 0-1: o quanto o ruído principal é empenado (ver warpedPattern) — 0 já
    // fica organicamente ondulado (tem um piso mínimo de empeno, ver
    // draw.js), perto de 1 fica bem mais retorcido/líquido.
    turbulence: 0.5,
    direction: 135, // graus — pra onde o gradiente "flui"
    ...TONE,
    speed: 1, // 0 = parado (congelado no campo do instante), 3 = bem rápido
    colors: [], // paradas do gradiente, EM ORDEM (ver interpolateGradient)
    shapesAllowed: [],
    background: '#0a0a0a',
    seed: randomSeed(),
  };

  let paused = false;

  // --- backend: worker ou main thread -------------------------------------
  // Interface interna igual nos dois: setOptions(snapshot, size), start,
  // stop, renderFrame, setPaused, setVisible, startGif, stopGif() → Blob|null,
  // destroy. isGifRecording fica AQUI (síncrono na API pública; no worker o
  // estado real mora do outro lado): vira true no startGif, false quando a
  // gente manda parar OU quando o runtime avisa que bateu no teto de duração.
  let gifRecording = false;
  const onGifCaptureEnd = () => {
    gifRecording = false;
  };

  function createWorkerBackend(link) {
    link.on('gif-capture-ended', onGifCaptureEnd);
    return {
      setOptions: (snapshot, size) => {
        // o worker desenha no OffscreenCanvas DELE e manda bitmaps; o canvas
        // da página (contexto bitmaprenderer, ver offscreen.js) precisa ter o
        // mesmo tamanho pra captureStream/toBlob e o layout ficarem certos.
        if (outputCanvas.width !== size.width) outputCanvas.width = size.width;
        if (outputCanvas.height !== size.height) outputCanvas.height = size.height;
        link.post({ type: 'options', options: snapshot, size });
      },
      start: () => link.post({ type: 'start' }),
      stop: () => link.post({ type: 'stop' }),
      renderFrame: () => link.post({ type: 'frame' }),
      setPaused: (value) => link.post({ type: 'paused', value }),
      setVisible: (value) => link.post({ type: 'visible', value }),
      startGif: () => link.post({ type: 'gif-start' }),
      stopGif: () => link.request({ type: 'gif-stop' }, 'gif-blob').then((reply) => reply.blob),
      getTime: () => link.request({ type: 'time' }, 'time').then((reply) => reply.value),
      destroy: () => link.destroy(),
    };
  }

  function createMainThreadBackend() {
    return createGradientRuntime(outputCanvas, { onGifCaptureEnd });
  }

  // o handshake com o worker é assíncrono (ver connectOffscreenWorker) e a
  // UI chama setOptions/start logo depois de criar o motor — por isso o
  // backend começa "adiado": enfileira e repassa quando o real existir.
  const backend = createDeferredBackend(['setOptions', 'start', 'stop', 'renderFrame', 'setPaused', 'setVisible', 'startGif', 'stopGif', 'getTime', 'destroy']);
  if (canUseOffscreenWorker()) {
    connectOffscreenWorker(new URL('./render.worker.js', import.meta.url), outputCanvas).then((link) => {
      backend.resolveWith(link ? createWorkerBackend(link) : createMainThreadBackend());
    });
  } else {
    backend.resolveWith(createMainThreadBackend());
  }
  const stopWatchingVisibility = watchVisibility(backend.setVisible);

  let destroyed = false;
  // gravação livre em andamento: { ratio, width, height } presos até o fim,
  // porque mudar o tamanho do canvas no meio quebra o arquivo de vídeo
  let lock = null;
  let lastOut = { width: 1, height: 1 };

  function setOptions(partial) {
    Object.assign(options, partial);
    const { cols, rows } = framedGridDims(options.resolution, lock ? lock.ratio : options.ratio);
    options.cols = cols;
    options.rows = rows;
    // maxDim é opcional: o formato "Tela cheia" passa um valor calculado a
    // partir do tamanho real da caixa na tela (ver computeFullBox em
    // index.js), pra forma não sair borrada de tanto ser esticada por CSS
    // num monitor grande. Os formatos fixos seguem no padrão.
    // em "Tela" a imagem tem a proporção exata da moldura: a da grade é
    // arredondada, e esticava as formas uns 3 a 8%
    const shape = options.maxDim && options.ratio > 0 ? [options.ratio, 1] : [cols, rows];
    const out = lock || computeOutputSize(shape[0], shape[1], clampOutputDim(options.maxDim));
    lastOut = out;
    const gifOut = computeOutputSize(shape[0], shape[1], GIF_MAX_DIM);
    // snapshot raso: no worker vira uma cópia estrutural de qualquer jeito;
    // no fallback o pintor só lê. Quem dimensiona o canvas é o runtime (no
    // modo worker o <canvas> daqui nem aceita mais width/height).
    backend.setOptions({ ...options }, { width: out.width, height: out.height, gifWidth: gifOut.width, gifHeight: gifOut.height });
  }
  setOptions({});

  // --- gravação em vídeo ------------------------------------------------
  // MediaRecorder sobre canvas.captureStream() — tenta MP4 (H.264) primeiro
  // quando o navegador sabe codificar isso direto (Safari sempre soube;
  // Chrome/Edge mais recentes também, via codec avc1), caindo pra WebM nos
  // navegadores que só sabem gravar isso (Firefox e Chrome mais antigos).
  // O nome do arquivo baixado (ver index.js) usa a extensão certa conforme
  // o mimeType que REALMENTE foi usado, não um fixo. Fica na main thread
  // nos dois modos: captureStream é do <canvas> da página — que no modo
  // worker recebe cada quadro via bitmaprenderer (ver offscreen.js) e
  // continua sendo um canvas normal pra gravação.
  let recorder = null;
  let recordedChunks = [];
  let recordKeepAlive = null;
  let loopJob = null; // vídeo em loop em andamento (ver recordLoop)

  function pickMimeType() {
    // sem perfil/nível fixo no H.264: o nível 3.0 (42E01E) não cobre 1080p
    const candidates = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    return candidates.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || 'video/webm';
  }

  // [largura, altura] do vídeo: 1080p do formato, ou o tamanho da prévia
  function recordSize() {
    const even = (v) => Math.max(2, Math.round(v / 2) * 2); // H.264 exige par
    return videoSize(options.ratio) || [even(lastOut.width), even(lastOut.height)];
  }

  // vale até o arquivo fechar, mesmo se o gravador parar sozinho por erro
  const isRecording = () => Boolean(recorder);
  let stopping = false;

  // devolve true se começou, false se já tinha gravação ou a aba fechou
  async function startRecording() {
    if (lock || loopJob || destroyed) return false;
    const [width, height] = recordSize();
    lock = { ratio: options.ratio, width, height };
    let stream = null;
    try {
      setOptions({});
      backend.renderFrame();
      // ida e volta no worker: quando responde, o quadro já no tamanho novo
      // está na tela, e o gravador não pega nenhum do tamanho antigo
      await backend.getTime();
      if (destroyed) return false;
      stream = outputCanvas.captureStream(30);
      recordedChunks = [];
      recorder = steadyRecorder(outputCanvas, { live: true }) || new MediaRecorder(stream, { mimeType: pickMimeType(), videoBitsPerSecond: 16e6 });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };
      recorder.start();
    } catch (err) {
      // sem gravador (formato recusado), endRecording não acha a captura
      stream?.getTracks().forEach((track) => track.stop());
      endRecording();
      throw err;
    }
    // parado (congelado ou velocidade 0) o laço não repinta, e o
    // captureStream só gera quadro quando o canvas muda: repinta no ritmo
    // do laço enquanto grava, senão o vídeo sai com um quadro só
    recordKeepAlive = setInterval(() => {
      if (paused || !(options.speed > 0)) backend.renderFrame();
    }, RENDER_MIN_DT * 1000);
    return true;
  }

  function stopKeepAlive() {
    if (recordKeepAlive) clearInterval(recordKeepAlive);
    recordKeepAlive = null;
  }

  // solta a captura do canvas e devolve a prévia ao tamanho dela
  function endRecording() {
    stopKeepAlive();
    recorder?.stream.getTracks().forEach((track) => track.stop());
    recorder = null;
    lock = null;
    if (!destroyed) setOptions({});
  }

  async function stopRecording() {
    stopKeepAlive();
    const rec = recorder;
    if (!rec || stopping) return null;
    stopping = true;
    try {
      if (rec.state !== 'inactive') {
        await new Promise((resolve) => {
          rec.onstop = resolve;
          rec.stop();
        });
      }
      const mimeType = rec.mimeType || 'video/webm';
      return recordedChunks.length ? { blob: new Blob(recordedChunks, { type: mimeType }), mimeType } : null;
    } finally {
      stopping = false;
      endRecording();
    }
  }

  // --- imagem e vídeo em loop ---------------------------------------------
  // Desenhados por um pintor à parte, na main thread, num canvas próprio: a
  // prévia não muda de tamanho nem para enquanto isso.
  const snapshot = () => ({ ...options, colors: options.colors.map((c) => ({ ...c })), shapesAllowed: [...options.shapesAllowed], ...framedGridDims(options.resolution, options.ratio) });

  // PNG de verdade (não a prévia ampliada) do instante que está na tela
  async function exportPNG(long, { clear = false } = {}) {
    const snap = { ...snapshot(), clear, fine: 1500 };
    const time = await backend.getTime();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = sizeFor(snap.ratio, long);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas grande demais para gerar PNG');
    createGradientPainter().paintFit(ctx, canvas.width, canvas.height, snap, time);
    const finish = createFinish2D();
    finish.run(canvas, snap, time / 8, snap.speed > 0);
    finish.dispose();
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar PNG'))), 'image/png');
    });
  }

  async function exportSVG(clear = false) {
    // o degradê liso não tem forma pra virar vetor: vai como imagem dentro do SVG
    const toUrl = (cv) => {
      const page = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
      page.getContext('2d').drawImage(cv, 0, 0);
      return page.toDataURL('image/png');
    };
    const snap = { ...snapshot(), clear, fine: 1500, toUrl };
    const time = await backend.getTime();
    const [w, h] = sizeFor(snap.ratio, 1500);
    const pen = createSvgContext(w, h);
    createGradientPainter().paintFit(pen, w, h, snap, time);
    return pen.toBlob();
  }

  // grava `seconds` que emendam: no fim o campo vira o de t − D, então o
  // último quadro encosta no primeiro. Tudo congelado no clique (snapshot):
  // mexer nos controles no meio não quebra a emenda.
  // → { blob, mimeType }, ou null se a aba fechou / já tinha gravação.
  async function recordLoop(seconds) {
    if (loopJob || lock || destroyed) return null;
    const job = (loopJob = { cancel: null });
    let finish = null;
    try {
      const snap = { ...snapshot(), fine: 540 };
      const [w, h] = recordSize();
      const t0 = await backend.getTime();
      if (destroyed) return null;
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      const painter = createGradientPainter();
      finish = createFinish2D();
      const fade = Math.min(1.5, seconds / 3);
      const draw = (rt) => {
        const x = (rt - (seconds - fade)) / fade;
        const blend = x > 0 ? { time: t0 + (rt - seconds) * snap.speed, k: x * x * (3 - 2 * x) } : null;
        painter.paintFit(ctx, w, h, snap, t0 + rt * snap.speed, blend);
        // uma volta por vídeo: o acabamento também emenda
        finish.run(out, snap, rt / seconds, true);
      };
      // quadros na mão (captureStream(0) + requestFrame): o vídeo começa
      // exatamente no quadro t0, que é onde o fim vai emendar
      const film = steadyRecorder(out);
      const stream = film?.stream || out.captureStream(0);
      const track = stream.getVideoTracks()[0];
      // Firefox antigo tem o requestFrame no stream, não na trilha
      const push = () => (track.requestFrame ? track.requestFrame() : stream.requestFrame());
      const rec = film || new MediaRecorder(stream, { mimeType: pickMimeType(), videoBitsPerSecond: 16e6 });
      const chunks = [];
      let raf = 0;
      let begin = 0;
      let last = 0;
      let hiddenAt = 0;
      // aba do navegador escondida: pausa o gravador e o relógio juntos,
      // senão o loop pulava o fim (a emenda) e ficava um buraco parado
      const onVisibility = () => {
        if (rec.state === 'inactive') return;
        if (document.visibilityState === 'hidden') {
          if (hiddenAt) return;
          hiddenAt = performance.now();
          rec.pause();
        } else if (hiddenAt) {
          begin += performance.now() - hiddenAt;
          hiddenAt = 0;
          rec.resume();
        }
      };
      try {
        return await new Promise((resolve, reject) => {
          rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          rec.onerror = (e) => reject(e.error || new Error('Falha ao gravar'));
          rec.onstop = () => {
            const mimeType = rec.mimeType || 'video/webm';
            if (chunks.length) resolve({ blob: new Blob(chunks, { type: mimeType }), mimeType });
            else reject(new Error('Vídeo vazio'));
          };
          job.cancel = () => resolve(null);
          const frame = () => {
            raf = 0;
            try {
              if (!hiddenAt && !rec.busy) {
                const rt = film ? film.count() : (performance.now() - begin) / 1000;
                // o quadro de rt = D é igual ao primeiro: não entra (senão repete)
                if (rt >= seconds) return rec.stop();
                // ~30 quadros por segundo, com folga pro tick que chega cedo
                if (film || rt - last >= 1 / 30 - 0.004) {
                  last = rt;
                  draw(rt);
                  push();
                }
              }
              raf = requestAnimationFrame(frame);
            } catch (err) {
              reject(err);
            }
          };
          draw(0);
          rec.start();
          begin = performance.now();
          push();
          document.addEventListener('visibilitychange', onVisibility);
          raf = requestAnimationFrame(frame);
        });
      } finally {
        cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', onVisibility);
        if (rec.state !== 'inactive') rec.stop();
        track.stop();
      }
    } finally {
      finish?.dispose();
      loopJob = null;
    }
  }

  function destroy() {
    destroyed = true;
    loopJob?.cancel?.();
    backend.stop();
    stopKeepAlive();
    if (recorder) {
      // quem clicou em Parar e trocou de aba ainda recebe o arquivo (onstop)
      if (recorder.state !== 'inactive') recorder.stop();
      recorder.stream?.getTracks().forEach((track) => track.stop());
    }
    stopWatchingVisibility();
    backend.destroy(); // no modo worker: terminate()
  }

  return {
    setOptions,
    start: backend.start,
    stop: backend.stop,
    setPaused: (value) => {
      paused = value;
      backend.setPaused(value);
    },
    isPaused: () => paused,
    startRecording,
    stopRecording,
    isRecording,
    // começando, gravando ou fechando o arquivo: nenhuma outra gravação entra
    isBusy: () => Boolean(lock || loopJob),
    recordLoop,
    isLooping: () => Boolean(loopJob),
    exportPNG,
    exportSVG,
    startGifRecording: () => {
      if (gifRecording) return;
      gifRecording = true;
      backend.startGif();
    },
    // Promise<Blob|null> nos dois modos (no worker, o Blob já vem codificado
    // de lá; no fallback, codifica aqui como sempre)
    stopGifRecording: () => {
      gifRecording = false;
      return backend.stopGif();
    },
    isGifRecording: () => gifRecording,
    renderFrame: backend.renderFrame,
    destroy,
    getCanvas: () => outputCanvas,
    getGridSize: () => ({ cols: options.cols, rows: options.rows }),
  };
}

