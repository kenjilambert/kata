import { createFinishLayer, finishOn } from '../../core/finish.js';
import { createSvgContext } from '../../core/svgContext.js';
import { createRng, randomSeed } from '../../core/seed.js';
import { nearestPaletteColor } from '../../core/imageSampling.js';
import { encodeGif } from '../../core/gifEncoder.js';
import { framedGridDims } from '../grid-icons/generator.js';
import { evenSize, recordCanvas } from './recorder.js';
import { dice, markMotion, TONE, treat } from './tone.js';
import { drawVideoShape, fitGrid, trailFrames, VIDEO_SHAPES } from './shapes.js';

// tamanho/duração do GIF deliberadamente menores que os do vídeo gravado
// (.webm): um GIF decodifica TODOS os quadros crus na memória do
// navegador/app de quem for abrir depois (sem streaming como vídeo de
// verdade), então cada segundo a mais ou pixel a mais custa proporcionalmente
// muito mais no arquivo final. 12fps/8s/(até 360px no lado maior) já dá um
// GIF fluido o suficiente pro efeito, num tamanho de arquivo razoável de
// compartilhar.
const GIF_MAX_DIM = 360;
const GIF_FPS = 12;
const GIF_MAX_SECONDS = 8;

// tamanho "de referência" do canvas de saída, no lado MAIOR (o menor segue o
// formato escolhido — ver computeOutputSize) — a tela mostra ele esticado
// via CSS width:100%, igual ao <svg> dos outros módulos. Fixo em vez de
// acompanhar o tamanho real na tela: mudar o tamanho do elemento não deveria
// mudar a nitidez/framerate da renderização.
const OUTPUT_MAX_DIM = 900;

// teto/piso do lado maior do canvas de saída no formato "Tela cheia" — a
// caixa medida na tela pode ser bem maior ou menor que OUTPUT_MAX_DIM, mas
// sem deixar o canvas virar gigante (custo de redesenhar cresce com a
// área) nem minúsculo demais. Mesma função de gradient-tiles/sound-tiles.
function clampOutputDim(requested) {
  if (!requested) return OUTPUT_MAX_DIM;
  return Math.max(480, Math.min(1400, Math.round(requested)));
}

// cols×rows a partir de uma "resolução" (densidade, eixo menor) + a
// proporção pedida (1 = quadrado, 16/9 = paisagem, 9/16 = story...) — MESMA
// conta de framedGridDims (Azulejo), pros formatos ficarem fiéis às
// proporções de vídeo de verdade em vez de espremer tudo num quadrado.
function computeGrid(resolution, ratio) {
  return framedGridDims(resolution, ratio);
}

// canvas final: o lado MAIOR sempre com maxDim px, o lado menor encolhido
// na mesma proporção de cols/rows — assim uma célula sempre tem o mesmo
// tamanho físico não importa o formato escolhido (mesma ideia do cellSize
// em renderGridToSvg, grid-icons/generator.js).
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// interpola entre as N cores de um gradiente (em ORDEM — não pesos/sorteio
// como paletteColors) conforme t (0-1, normalmente a luminância da célula):
// t=0 cai bem na primeira cor, t=1 bem na última, valores no meio misturam
// as duas cores vizinhas mais perto — como um gradiente de verdade, não uma
// escolha discreta de "cor mais parecida" (ver nearestPaletteColor, usado
// pelos outros modos de cor).
function interpolateGradient(t, colors) {
  if (!colors.length) return '#000000';
  if (colors.length === 1) return colors[0].color;
  // NaN (amostra fora da grade) viraria colors[NaN] e derrubaria o laço
  const clamped = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  const scaled = clamped * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(scaled));
  const frac = scaled - i;
  const [r1, g1, b1] = hexToRgb(colors[i].color);
  const [r2, g2, b2] = hexToRgb(colors[i + 1].color);
  const r = Math.round(r1 + (r2 - r1) * frac);
  const g = Math.round(g1 + (g2 - g1) * frac);
  const b = Math.round(b1 + (b2 - b1) * frac);
  return `rgb(${r}, ${g}, ${b})`;
}

function computeOutputSize(cols, rows, maxDim) {
  if (cols >= rows) {
    return { width: maxDim, height: Math.max(1, Math.round((maxDim * rows) / cols)) };
  }
  return { width: Math.max(1, Math.round((maxDim * cols) / rows)), height: maxDim };
}

const CORNERS = ['tl', 'tr', 'br', 'bl'];

// motor do modo Espelho: cuida da fonte (arquivo ou webcam), da amostragem de
// cada quadro numa grade pequena (igual em espírito a sampleImageGrid, só
// que rodando a cada quadro em vez de uma vez só numa imagem parada) e do
// laço de desenho no canvas de saída. Devolvido como um objeto com métodos
// (não uma classe) pra combinar com o resto do projeto (ver createSlider,
// createSelect etc.) — só este arquivo tem estado mutável de verdade
// (vídeo/stream/loop), o resto (index.js) só chama os métodos.
export function createVideoTilesEngine(outputCanvas) {
  const ctx = outputCanvas.getContext('2d', { willReadFrequently: false });
  const layer = createFinishLayer(ctx);

  // <video> nunca entra no DOM visível — só serve de fonte de quadros pro
  // canvas (arquivo enviado OU stream da webcam, nunca os dois ao mesmo
  // tempo). playsInline evita o Safari/iOS abrir em tela cheia sozinho.
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.loop = true;

  // canvas de amostragem: um quadro do vídeo inteiro vira UMA imagem
  // pixelizada cols×rows (o próprio drawImage faz a redução/média de todos
  // os pixels — é essencialmente um blur/mip barato, exatamente a base que
  // um efeito de dithering precisa). Reaproveitado entre quadros (só o
  // tamanho muda quando a resolução/formato muda) em vez de recriado toda hora.
  const sampleCanvas = document.createElement('canvas');
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  // canvas da gravação em GIF — sempre bem menor que o de exibição (ver
  // GIF_MAX_DIM), mas seguindo o MESMO formato (cols/rows), então o GIF sai
  // com a mesma proporção do preview, só menor.
  const gifCanvas = document.createElement('canvas');
  const gifCtx = gifCanvas.getContext('2d', { willReadFrequently: true });

  let sourceUrl = null;
  let webcamStream = null;
  let rafId = null;
  let videoFrameCallbackId = null;
  let paused = false;
  let activeDeviceId = null;
  // ficha do pedido de câmera em andamento: qualquer troca de fonte (ou
  // destroy) muda o número, e o getUserMedia que voltar atrasado é descartado
  // em vez de ficar com a câmera ligada sem ninguém pra desligar.
  let webcamReq = 0;
  let destroyed = false;
  let demoSample = null; // o desenho do exemplo, pra ele também poder ser baixado
  let demoAt = 0; // último quadro do exemplo (ver renderDemo)
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // aviso pra UI quando a fonte some sozinha (câmera desplugada, arquivo que
  // o navegador não abre) — index.js atualiza botão/dica/mensagem.
  let onSourceChange = null;
  // última amostra lida, pra redesenhar o quadro congelado quando um ajuste muda
  let lastSample = null;
  let lastSampleSize = '';
  const sampleKey = () => `${options.cols}x${options.rows}|${options.zoom}|${options.panX}|${options.panY}`;
  let recent = []; // últimas amostras que o rastro ainda mostra (pro PNG e pro vídeo)

  let job = null; // gravação em andamento (ver recorder.js)
  let recSize = null; // [largura, altura] do canvas enquanto grava
  let recordKeepAlive = null;
  // som do vídeo enviado, só pro arquivo: criado na 1ª gravação
  let audioCtx = null;
  let soundDest = null;

  let cellAssignments = null; // grade fixa de {shapeKey, orientation} por célula — ver rebuildCellShapesIfNeeded
  let cellAssignmentsKey = ''; // "assinatura" (cols/rows + pool de formas) da última grade construída

  const options = {
    resolution: 32, // densidade no eixo menor da grade — ver computeGrid
    ratio: 1, // 1 = quadrado, 16/9 = paisagem, 9/16 = story... (ver EXPORT_FRAME_RATIOS, core/export.js)
    cols: 0,
    rows: 0,
    ...TONE,
    shapeScale: 1,
    colorMode: 'palette', // 'grayscale' | 'source' | 'palette' | 'custom' | 'gradient'
    inkColor: '#f5efe4',
    background: '#141210',
    invert: false,
    paletteColors: [],
    customPaletteColors: [], // pool do modo "Paleta personalizada" — mesmo formato de paletteColors, mas independente do Azulejo
    gradientColors: [], // paradas do modo "Gradiente", em ORDEM (ver interpolateGradient) — mesmo formato de paletteColors, só a ordem importa aqui
    shapesAllowed: [], // pool do modo "Variado" — normalmente as formas ativas no Azulejo (ver index.js)
    seed: randomSeed(),
    // rastro/eco: 0 = limpa o quadro anterior por completo (comportamento de
    // sempre); mais perto de 1 = o quadro anterior só desbota aos poucos em
    // vez de sumir na hora, deixando um rastro de movimento. Ver o
    // ctx.globalAlpha na limpeza, dentro de renderFrame.
    trail: 0,
    // caleidoscópio: dobra a AMOSTRA do vídeo (não a grade de formas em si)
    // pelos mesmos 4 modos de simetria do Azulejo — ver remapSampleCoord.
    symmetry: 'none',
    // opcional: só o formato "Tela cheia" passa um valor (calculado a
    // partir da caixa medida na tela, ver index.js/computeFullBox) — os
    // outros formatos deixam null e caem no OUTPUT_MAX_DIM fixo de sempre.
    maxDim: null,
  };

  function rebuildCellShapesIfNeeded() {
    const pool = options.shapesAllowed.length ? options.shapesAllowed : VIDEO_SHAPES;
    // assinatura barata (não precisa de JSON.stringify pesado): tamanho da
    // grade + o próprio pool, junto — muda sempre que a resolução/formato
    // muda OU o conjunto de formas disponível muda (troca de forma única,
    // ou o Azulejo liga/desliga alguma forma enquanto o modo é "Variado").
    const key = `${options.cols}x${options.rows}|${options.seed}|${pool.join(',')}`;
    if (cellAssignments && cellAssignmentsKey === key) return;
    // fixo por célula (não sorteado de novo a cada quadro) — sorteio por
    // quadro faria cada célula "piscar" de forma diferente 30x/s, sem
    // relação nenhuma com o que o vídeo está mostrando; fixar forma e
    // orientação e só deixar TAMANHO/COR reagirem ao vídeo é o que dá o
    // efeito de "dithering com ícones" (mesma ideia do meio-tom clássico, só
    // que a textura de fundo é decidida uma vez, geometricamente — igual ao
    // Azulejo decidir forma/orientação de cada célula uma vez só, ver
    // buildIconGrid em grid-icons/generator.js).
    const rng = createRng(options.seed);
    cellAssignmentsKey = key;
    cellAssignments = Array.from({ length: options.cols * options.rows }, () => ({
      shapeKey: pool[Math.floor(rng() * pool.length)],
      orientation: CORNERS[Math.floor(rng() * CORNERS.length)],
    }));
  }

  function setOptions(partial) {
    Object.assign(options, partial);
    const { cols, rows } = computeGrid(options.resolution, options.ratio);
    options.cols = cols;
    options.rows = rows;
    // só mexe no tamanho quando muda: atribuir width/height (mesmo valor)
    // apaga o canvas — sumia o quadro congelado e piscava a gravação.
    setCanvasSize(sampleCanvas, cols, rows);
    // gravando, o canvas não muda de tamanho por nada: quebraria o vídeo
    // em "Tela" a imagem tem a proporção exata da moldura: a da grade é
    // arredondada, e esticava as formas uns 3 a 8%
    const shape = options.maxDim && options.ratio > 0 ? [options.ratio, 1] : [cols, rows];
    const out = recSize ? { width: recSize[0], height: recSize[1] } : computeOutputSize(shape[0], shape[1], clampOutputDim(options.maxDim));
    const resized = setCanvasSize(outputCanvas, out.width, out.height);
    const gifOut = computeOutputSize(shape[0], shape[1], GIF_MAX_DIM);
    setCanvasSize(gifCanvas, gifOut.width, gifOut.height);
    rebuildCellShapesIfNeeded();
    if (!hasSource()) {
      // sempre repinta (é só um fillRect): trocar a cor de fundo sem fonte
      // deixava o fundo antigo parado no canvas
      renderIdleFrame();
    } else if (paused || resized) {
      // congelado não redesenha sozinho (e mudar o tamanho apaga o canvas):
      // aplica o ajuste em cima da última amostra (ou relê o vídeo se a grade
      // mudou de tamanho)
      if (lastSample && lastSampleSize === sampleKey()) {
        recent = [lastSample];
        drawSample(lastSample, true);
      } else renderFrame();
    }
  }

  function setCanvasSize(canvas, w, h) {
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w;
    canvas.height = h;
    return true;
  }
  setOptions({}); // aplica os tamanhos iniciais dos canvas

  function stopStream() {
    if (webcamStream) {
      webcamStream.getTracks().forEach((track) => track.stop());
      webcamStream = null;
    }
  }

  function clearSource() {
    webcamReq++; // cancela um pedido de câmera ainda pendente
    lastSample = null;
    recent = [];
    video.muted = true;
    stopStream();
    if (sourceUrl) {
      URL.revokeObjectURL(sourceUrl);
      sourceUrl = null;
    }
    video.pause();
    video.removeAttribute('src');
    video.srcObject = null;
    video.load();
  }

  function loadFile(file) {
    clearSource();
    sourceUrl = URL.createObjectURL(file);
    video.srcObject = null;
    video.src = sourceUrl;
    // trocou de vídeo no meio de uma gravação com som: a trilha continua
    if (job?.sound) video.muted = false;
    video.play().catch(() => {
      /* autoplay pode falhar sem gesto do usuário — o próprio clique no
         botão de enviar já conta como gesto na prática, então isso não
         costuma disparar; ignorado de propósito. */
    });
  }

  async function enableWebcam(deviceId) {
    const req = ++webcamReq;
    // trocar de câmera: solta a atual antes (celular não abre duas ao mesmo
    // tempo). Ligar do zero: pede primeiro e só troca a fonte se der certo,
    // assim uma falha não apaga o vídeo que já estava tocando.
    if (deviceId && webcamStream) {
      stopStream();
      renderIdleFrame();
    }
    const videoConstraints = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' };
    // erro daqui pra frente é responsabilidade de quem chamou (ver index.js)
    // mostrar pra pessoa — não colocamos um try/catch aqui pra não esconder
    // o tipo do erro (NotAllowedError, NotFoundError, NotReadableError...),
    // que é justamente o que ajuda a diagnosticar por que a câmera não abriu
    // num navegador específico (ex.: Brave com Shields bloqueando).
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new DOMException('mediaDevices indisponível', 'SecurityError');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
    } catch (err) {
      if (!hasSource() && !destroyed) renderIdleFrame();
      throw err;
    }
    // chegou tarde: saiu da aba, desligou ou pediu de novo no meio do
    // prompt. Devolve false (não é erro pra mostrar) e solta a câmera.
    if (destroyed || req !== webcamReq) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }
    clearSource();
    webcamStream = stream;
    activeDeviceId = deviceId ?? stream.getVideoTracks()[0]?.getSettings?.().deviceId ?? null;
    // câmera desplugada / permissão revogada: sem isso o preview congelava
    // com a UI dizendo que a câmera seguia ligada
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (webcamStream !== stream) return;
      clearSource();
      renderIdleFrame();
      onSourceChange?.('ended');
    });
    video.srcObject = stream;
    video.src = '';
    try {
      await video.play();
    } catch (err) {
      // trocaram a fonte durante o play (AbortError): não é falha da câmera
      if (webcamStream === stream) throw err;
    }
    return true;
  }

  // arquivo que o navegador não decodifica (ex.: HEVC no Firefox): antes a
  // dica sumia e o preview ficava vazio sem explicação
  video.addEventListener('error', () => {
    if (!sourceUrl || video.src !== sourceUrl) return;
    clearSource();
    renderIdleFrame();
    onSourceChange?.('file-error');
  });

  // enumerateDevices() só devolve label/deviceId de verdade DEPOIS de já ter
  // tido permissão de câmera concedida uma vez nesta sessão (antes disso,
  // devolve entradas "em branco", por privacidade) — por isso só faz sentido
  // chamar depois de já ter ligado a webcam ao menos uma vez.
  async function listCameras() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput');
  }

  function hasSource() {
    return Boolean(sourceUrl || webcamStream);
  }

  // dobra a amostra pelos mesmos 4 modos de simetria do Azulejo (ver
  // core/symmetry.js) — só que aqui em cima de uma grade de PIXELS já
  // amostrada (não de células sorteadas), então em vez de "espelhar a
  // decisão" é "espelhar de onde vem a cor": toda célula fora do quadrante
  // canônico (metade/quadrante superior-esquerdo) lê a cor de sua
  // equivalente DENTRO dele, em vez da própria posição — efeito
  // caleidoscópio em cima do vídeo ao vivo. "rotational" só gira de verdade
  // numa grade QUADRADA (cols===rows) — trocar linha por coluna não faz
  // sentido geométrico num retângulo, então formatos não-quadrados caem de
  // volta pro mesmo resultado de "mirror-full" nesse modo.
  function remapSampleCoord(r, c, cols, rows, symmetry) {
    if (symmetry === 'none') return [r, c];
    const hc = Math.floor(cols / 2);
    const hr = Math.floor(rows / 2);
    if (symmetry === 'mirror-h') return [r, c < hc ? c : cols - 1 - c];
    if (symmetry === 'mirror-full') return [r < hr ? r : rows - 1 - r, c < hc ? c : cols - 1 - c];
    if (symmetry === 'rotational') {
      if (cols !== rows) return [r < hr ? r : rows - 1 - r, c < hc ? c : cols - 1 - c];
      // giro de 90° até cair no quadrante de cima/esquerda. Grade ímpar: o
      // quadrante leva a linha do meio (H) mas não a coluna do meio (h), e a
      // casa central fica onde está — antes a última linha/coluna dava -1.
      const n = cols;
      const H = Math.ceil(n / 2);
      const h = Math.floor(n / 2);
      const inQuadrant = (rr, cc) => (rr < H && cc < h) || (n % 2 === 1 && rr === h && cc === h);
      for (let k = 0; k < 3 && !inQuadrant(r, c); k++) {
        const nr = n - 1 - c;
        c = r;
        r = nr;
      }
      return [r, c];
    }
    return [r, c];
  }

  function renderFrame() {
    const { cols, rows } = options;
    if (!hasSource() || video.readyState < 2 || !video.videoWidth) return;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // recorte central que casa com o formato pedido (cols/rows) — igual ao
    // "object-fit: cover": se o vídeo é mais largo que o formato, corta dos
    // lados (mantém a altura inteira); se é mais alto, corta em cima/embaixo.
    const targetRatio = cols / rows;
    const videoRatio = vw / vh;
    let cw;
    let ch;
    if (videoRatio > targetRatio) {
      ch = vh;
      cw = vh * targetRatio;
    } else {
      cw = vw;
      ch = vw / targetRatio;
    }
    cw /= options.zoom;
    ch /= options.zoom;
    // na câmera a imagem é espelhada: o lado do enquadramento também
    const sx = (vw - cw) * (webcamStream ? 1 - options.panX : options.panX);
    const sy = (vh - ch) * options.panY;
    // espelha horizontalmente só a AMOSTRAGEM da webcam (não o arquivo
    // enviado) — sem isso a pessoa vê o próprio reflexo "invertido" (levanta
    // a mão direita, a tela mostra levantando a esquerda), que é
    // desorientador em qualquer preview de câmera ao vivo.
    if (webcamStream) {
      sampleCtx.save();
      sampleCtx.translate(cols, 0);
      sampleCtx.scale(-1, 1);
      sampleCtx.drawImage(video, sx, sy, cw, ch, 0, 0, cols, rows);
      sampleCtx.restore();
    } else {
      sampleCtx.drawImage(video, sx, sy, cw, ch, 0, 0, cols, rows);
    }

    const { data } = sampleCtx.getImageData(0, 0, cols, rows);
    if (lastSampleSize !== sampleKey()) recent = [];
    if (options.sees === 'motion') markMotion(data, lastSample);
    lastSample = data;
    lastSampleSize = sampleKey();
    recent.push(data);
    recent = recent.slice(-trailFrames(options.trail));
    drawSample(data, false);
  }

  // desenha a grade de formas a partir de uma amostra cols×rows já lida.
  // fullClear: redesenho de ajuste com o quadro congelado (sem rastro).
  // target: outro contexto (PNG no tamanho pedido) em vez do canvas da tela.
  function drawSample(data, fullClear, target, clear = false) {
    if (target) return paintSample(data, fullClear, target, clear);
    paintSample(data, fullClear, layer.begin(options), clear);
    layer.end(options, performance.now() / 8000, true);
  }
  function paintSample(data, fullClear, ctx, clear) {
    const { cols, rows } = options;
    const outW = ctx.canvas.width;
    const outH = ctx.canvas.height;
    data = treat(data, cols, rows, options);
    const { minSize, jitter, empty } = options;

    // rastro/eco: em vez de apagar o quadro anterior por completo, cobre com
    // o fundo em opacidade parcial — o que sobrar "por baixo" (o desenho do
    // quadro passado) só desbota aos poucos em vez de sumir na hora. trail=0
    // mantém o comportamento de sempre (opacidade 1 = limpeza total).
    ctx.globalAlpha = fullClear ? 1 : 1 - Math.min(0.95, Math.max(0, options.trail));
    ctx.fillStyle = options.background;
    // sem fundo, o rastro some pela transparência em vez de pela cor
    if (clear) ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(0, 0, outW, outH);
    if (clear) ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    const { cell: cellSize, x: offX, y: offY } = fitGrid(outW, outH, cols, rows);
    rebuildCellShapesIfNeeded();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const id = r * cols + c;
        if (empty && dice(id, 5) < empty) continue;
        const [mr, mc] = remapSampleCoord(r, c, cols, rows, options.symmetry);
        const sr = Math.min(rows - 1, Math.max(0, mr));
        const sc = Math.min(cols - 1, Math.max(0, mc));
        const i = (sr * cols + sc) * 4;
        const r8 = data[i];
        const g8 = data[i + 1];
        const b8 = data[i + 2];
        const luminance = (0.299 * r8 + 0.587 * g8 + 0.114 * b8) / 255;

        // padrão: célula CLARA = forma grande/visível, célula escura = forma
        // pequena/nenhuma (mostra o que tem luz, some o fundo escuro — o
        // jeito que faz sentido pra webcam/vídeo normal, onde o fundo do
        // canvas já é escuro por padrão; sem isso, filmar um ambiente bem
        // iluminado apagava quase toda célula e o resultado virava um
        // retângulo preto gigante). invert troca pro meio-tom clássico
        // (tinta no escuro, como impressão em papel branco).
        let base = options.invert ? 1 - luminance : luminance;
        if (jitter && base > 0.02) base = Math.min(1, Math.max(0, base + (dice(id, 9) - 0.5) * jitter));
        // "Gradiente": a forma NUNCA cresce/encolhe pela luminância (fica
        // sempre do tamanho de "Tamanho das formas") — quem reage à
        // luminância é só a COR, deslizando pelo gradiente. Todo o resto
        // continua sendo o meio-tom de sempre (forma cresce/some).
        const scale = options.colorMode === 'gradient' ? options.shapeScale : (minSize + (1 - minSize) * base) * options.shapeScale;

        let color;
        if (options.colorMode === 'gradient') {
          color = interpolateGradient(base, options.gradientColors);
        } else if (options.colorMode === 'source') {
          color = `rgb(${r8}, ${g8}, ${b8})`;
        } else if (options.colorMode === 'palette' && options.paletteColors.length) {
          color = nearestPaletteColor({ r: r8, g: g8, b: b8 }, options.paletteColors);
        } else if (options.colorMode === 'custom' && options.customPaletteColors.length) {
          color = nearestPaletteColor({ r: r8, g: g8, b: b8 }, options.customPaletteColors);
        } else {
          color = options.inkColor;
        }

        const { shapeKey, orientation } = cellAssignments[id];
        const cx = offX + c * cellSize + cellSize / 2;
        const cy = offY + r * cellSize + cellSize / 2;
        drawVideoShape(ctx, shapeKey, orientation, cx, cy, cellSize, scale, color);
      }
    }
  }

  // o quadro atual com o rastro, refeito do zero no contexto pedido
  function drawRecent(target, clear) {
    recent.forEach((data, i) => drawSample(data, i === 0, target, clear));
  }

  // PNG do quadro atual REPINTADO em width×height (não esticado)
  function renderStill(width, height, { svg = false, clear = false } = {}) {
    if (svg) {
      if (hasSource() && lastSampleSize !== sampleKey()) renderFrame();
      const pen = createSvgContext(width, height);
      const now = hasSource() ? recent[recent.length - 1] : demoSample;
      if (now) drawSample(now, true, pen);
      return Promise.resolve(pen.toBlob(clear ? options.background : null));
    }
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const outCtx = out.getContext('2d');
    if (hasSource() && lastSampleSize !== sampleKey()) renderFrame();
    if (!hasSource() && demoSample) drawSample(demoSample, true, outCtx, clear);
    else if (recent.length && lastSampleSize === sampleKey()) drawRecent(outCtx, clear);
    else {
      outCtx.fillStyle = options.background;
      outCtx.fillRect(0, 0, width, height);
    }
    layer.still(out, options);
    return new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  }

  // sem fonte: uma pessoa de mentira acenando, desenhada com o mesmo motor
  function renderDemo(now, force) {
    if (!force && (now - demoAt < 66 || (calm.matches && demoAt))) return;
    demoAt = now;
    const { cols, rows } = options;
    const t = calm.matches ? 0.6 : now / 1000;
    const g = sampleCtx;
    const u = Math.min(cols * 0.8, rows); // em pé, a mão que acena cabe no quadro
    const [red, blue, cream, ink] = ['#ea4530', '#3aa1d8', '#f1eec0', '#0a0a0a'];
    const sway = Math.sin(t * 0.9);
    const x = cols / 2 - u * 0.06 + sway * u * 0.03;
    const y = rows / 2 - u * 0.12; // centro do rosto
    const oval = (px, py, rx, ry, color, turn = 0) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(px, py, rx, ry, turn, 0, 7);
      g.fill();
    };
    const line = (color, width, ...pts) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.stroke();
    };
    g.fillStyle = ink;
    g.fillRect(0, 0, cols, rows);
    g.save();
    g.translate(-(cols * options.zoom - cols) * options.panX, -(rows * options.zoom - rows) * options.panY);
    g.scale(options.zoom, options.zoom);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // tronco: ombros redondos e o corpo até o pé do quadro
    const sh = y + u * 0.34;
    g.fillStyle = blue;
    g.beginPath();
    g.moveTo(x - u * 0.33, rows);
    g.lineTo(x - u * 0.33, sh + u * 0.1);
    g.quadraticCurveTo(x - u * 0.32, sh - u * 0.05, x - u * 0.1, sh - u * 0.07);
    g.lineTo(x + u * 0.1, sh - u * 0.07);
    g.quadraticCurveTo(x + u * 0.32, sh - u * 0.05, x + u * 0.33, sh + u * 0.1);
    g.lineTo(x + u * 0.33, rows);
    g.fill();
    // braço que acena: manga azul, antebraço e mão
    const wave = Math.sin(t * 3.2) * 0.42 + 0.12;
    const elbow = [x + u * 0.47, y + u * 0.33];
    const hand = [elbow[0] + Math.sin(wave) * u * 0.36, elbow[1] - Math.cos(wave) * u * 0.36];
    line(blue, u * 0.13, [x + u * 0.25, sh + u * 0.07], elbow);
    line(red, u * 0.1, elbow, hand);
    oval(hand[0], hand[1], u * 0.085, u * 0.095, cream, wave);
    // pescoço, cabelo e rosto
    line(cream, u * 0.13, [x, y + u * 0.12], [x, sh - u * 0.05]);
    const tilt = sway * 0.1;
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    oval(0, -u * 0.045, u * 0.215, u * 0.235, red);
    oval(0, u * 0.03, u * 0.165, u * 0.2, cream);
    g.fillStyle = red; // franja
    g.fillRect(-u * 0.17, -u * 0.18, u * 0.34, u * 0.085);
    const blink = t % 3.4 < 0.14 ? 0.2 : 1;
    oval(-u * 0.07, u * 0.02, u * 0.032, u * 0.04 * blink, ink);
    oval(u * 0.07, u * 0.02, u * 0.032, u * 0.04 * blink, ink);
    g.strokeStyle = ink; // sorriso
    g.lineWidth = u * 0.03;
    g.beginPath();
    g.arc(0, u * 0.075, u * 0.07, 0.35, Math.PI - 0.35);
    g.stroke();
    g.restore();
    g.restore();
    const before = demoSample;
    demoSample = g.getImageData(0, 0, cols, rows).data;
    if (options.sees === 'motion') markMotion(demoSample, before);
    drawSample(demoSample, force);
  }

  function loop() {
    // congelado: continua "vivo" (segue reagendando o próximo quadro,
    // pronto pra retomar na hora) mas para de redesenhar — o último quadro
    // desenhado no canvas fica parado na tela, sem precisar pausar o
    // <video>/webcam em si (senão descongelar teria que re-buffar o stream).
    // try/finally: um erro num quadro não pode parar o laço pra sempre
    try {
      if (paused) return;
      if (hasSource()) renderFrame();
      else renderDemo(performance.now());
    } finally {
      scheduleNext();
    }
  }

  function scheduleNext() {
    if (destroyed) return;
    // requestVideoFrameCallback (quando disponível) só acorda de novo
    // quando o <video> realmente decodificou um quadro novo — evita
    // redesenhar o canvas inteiro várias vezes por um MESMO quadro de
    // vídeo (o vídeo quase sempre roda a menos de 60fps, rAF puro sempre
    // roda a 60fps). Sem suporte (Firefox/Safari mais antigos), cai de
    // volta pro requestAnimationFrame normal — funciona igual, só um pouco
    // menos eficiente.
    if (video.requestVideoFrameCallback && hasSource()) {
      videoFrameCallbackId = video.requestVideoFrameCallback(loop);
    } else {
      rafId = requestAnimationFrame(loop);
    }
  }

  function start() {
    stop();
    loop();
  }

  function stop() {
    if (rafId != null) cancelAnimationFrame(rafId);
    if (videoFrameCallbackId != null && video.cancelVideoFrameCallback) {
      video.cancelVideoFrameCallback(videoFrameCallbackId);
    }
    rafId = null;
    videoFrameCallbackId = null;
  }

  // --- gravação: o canvas de saída + o som do vídeo enviado (recorder.js) --
  function isRecording() {
    return Boolean(job);
  }

  // Trilha de som do vídeo ENVIADO, sem tocar na caixa: o elemento passa a
  // sair só no destino da gravação. Da câmera nunca vem som. Depois de
  // ligado, o contexto fica rodando até sair da aba: suspenso, ele travaria
  // o próprio vídeo (o relógio do elemento vira o do áudio).
  function soundTrack() {
    if (!sourceUrl) return null;
    if (!audioCtx) {
      let made = null;
      try {
        made = new (window.AudioContext || window.webkitAudioContext)();
        const dest = made.createMediaStreamDestination();
        made.createMediaElementSource(video).connect(dest);
        audioCtx = made;
        soundDest = dest;
      } catch (err) {
        console.error(err); // sem som, mas o vídeo sai
        made?.close().catch(() => {});
        return null;
      }
    }
    audioCtx.resume().catch(() => {});
    // só agora: mudo, o elemento manda silêncio; desviado, ninguém ouve
    video.muted = false;
    if (video.paused) video.play().catch(() => {});
    return soundDest.stream.getAudioTracks()[0] || null;
  }

  // muda o tamanho do canvas mantendo o rastro que estava na tela
  function resizeForRecording(size) {
    recSize = size;
    const keep = recent;
    const keepSize = lastSampleSize;
    setOptions({});
    // a grade mudou e a amostra foi relida: as antigas não servem mais
    if (keep.length < 2 || lastSampleSize !== keepSize) return;
    recent = keep;
    drawRecent();
  }

  // size: [largura, altura] do vídeo, ou null = o tamanho da prévia.
  // Devolve { done, stop } ou null se não deu pra começar.
  function startRecording(size) {
    if (job) return null;
    resizeForRecording(size || evenSize(outputCanvas));
    let rec;
    try {
      const track = hasSource() ? soundTrack() : null; // o exemplo é mudo
      rec = recordCanvas(outputCanvas, track);
      job = { sound: Boolean(track), stop: rec.stop };
    } catch (err) {
      endRecording();
      throw err;
    }
    job.done = rec.done.then((blob) => {
      endRecording();
      return blob;
    });
    // congelado o canvas não muda e a captura não gera quadro: copia um pixel
    // sobre ele mesmo só pra marcar que mudou
    recordKeepAlive = setInterval(() => {
      if (paused) ctx.drawImage(outputCanvas, 0, 0, 1, 1, 0, 0, 1, 1);
    }, 1000 / 30);
    return job;
  }

  function endRecording() {
    job = null;
    clearInterval(recordKeepAlive);
    if (destroyed) return;
    video.muted = true;
    resizeForRecording(null);
  }

  // --- gravação em GIF --------------------------------------------------
  // captura periódica de quadros JÁ REDUZIDOS (gifCanvas, bem menor que o
  // canvas de exibição) — bem mais barato que guardar quadros no tamanho de
  // tela inteiro, e o resultado final é um GIF, que nunca precisou da
  // resolução cheia mesmo. Guarda também as dimensões DO MOMENTO em que a
  // gravação começou (gifRecordingSize) — se a pessoa trocar de formato no
  // meio da gravação, os quadros já capturados continuam consistentes entre
  // si em vez de misturar tamanhos diferentes no mesmo GIF.
  let gifTimerId = null;
  let gifFrames = null;
  let gifRecordingSize = null;

  function captureGifFrame() {
    const { width, height } = gifRecordingSize;
    gifCtx.drawImage(outputCanvas, 0, 0, width, height);
    gifFrames.push(gifCtx.getImageData(0, 0, width, height).data);
    // bateu no teto de duração: para de CAPTURAR, mas guarda os quadros —
    // quem chamar stopGifRecording() depois (a UI, ao ver isGifRecording()
    // virar false) ainda recebe o GIF montado. Antes isso chamava
    // stopGifRecording() aqui e DESCARTAVA o blob devolvido, então todo GIF
    // que batia no teto de 8s era perdido sem aviso.
    if (gifFrames.length >= GIF_FPS * GIF_MAX_SECONDS) stopGifCapture();
  }

  function stopGifCapture() {
    if (gifTimerId != null) clearInterval(gifTimerId);
    gifTimerId = null;
  }

  function isGifRecording() {
    return gifTimerId != null;
  }

  function startGifRecording() {
    if (isGifRecording()) return;
    gifFrames = [];
    gifRecordingSize = { width: gifCanvas.width, height: gifCanvas.height };
    gifTimerId = setInterval(captureGifFrame, 1000 / GIF_FPS);
  }

  // paleta do GIF: nos modos "cor única"/"paleta" o motor já desenha com um
  // conjunto bem pequeno e conhecido de cores (fundo + tinta, ou fundo +
  // paleta do Azulejo) — usar essas cores DIRETO como paleta do GIF (em vez
  // de escanear pixel por pixel) é exato e instantâneo. Só o modo "cores do
  // vídeo" (RGB livre, quase contínuo) precisa de verdade escanear uma
  // amostra de pixels pra montar uma paleta que represente bem o que foi
  // capturado.
  function buildGifPalette() {
    // "gradiente" produz uma faixa CONTÍNUA de cores (interpolação), não um
    // punhado discreto — trata igual ao modo "cores do vídeo" (escaneia uma
    // amostra dos próprios quadros capturados pra montar a paleta), em vez
    // de tentar adivinhar as cores de antemão.
    if (options.colorMode === 'source' || options.colorMode === 'gradient' || finishOn(options)) {
      const buckets = new Map();
      const sampleFrames = [gifFrames[0], gifFrames[Math.floor(gifFrames.length / 2)], gifFrames[gifFrames.length - 1]].filter(Boolean);
      for (const frame of sampleFrames) {
        for (let i = 0; i < frame.length; i += 4 * 7) {
          // amostra 1 a cada ~7 pixels — de sobra pra representar as cores
          // predominantes sem escanear TODO pixel de TODO quadro amostrado.
          const key = `${frame[i] >> 4}-${frame[i + 1] >> 4}-${frame[i + 2] >> 4}`;
          buckets.set(key, (buckets.get(key) || 0) + 1);
        }
      }
      const toHex = (v) => v.toString(16).padStart(2, '0');
      const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 250);
      const colors = sorted.map(([key]) => {
        const [r, g, b] = key.split('-').map((v) => Number(v) * 16 + 8);
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
      });
      return [options.background, ...colors];
    }
    if (options.colorMode === 'palette' && options.paletteColors.length) {
      return [options.background, ...options.paletteColors.map((c) => c.color)];
    }
    if (options.colorMode === 'custom' && options.customPaletteColors.length) {
      return [options.background, ...options.customPaletteColors.map((c) => c.color)];
    }
    return [options.background, options.inkColor];
  }

  function stopGifRecording() {
    // não desiste só porque a captura já parou (teto de 8s) — o que decide se
    // tem GIF pra devolver são os QUADROS guardados, não o timer.
    stopGifCapture();
    if (!gifFrames || !gifFrames.length) {
      gifFrames = null;
      return Promise.resolve(null);
    }
    const palette = buildGifPalette();
    const { width, height } = gifRecordingSize;
    const blob = encodeGif({ width, height, frames: gifFrames, palette, delayCs: Math.round(100 / GIF_FPS) });
    gifFrames = null;
    return Promise.resolve(blob);
  }

  function destroy() {
    destroyed = true;
    stop();
    layer.dispose();
    job?.stop(); // quem gravava ainda recebe o que já tinha (job.done)
    clearInterval(recordKeepAlive);
    clearSource();
    stopGifCapture();
    audioCtx?.close().catch(() => {});
    audioCtx = null;
  }

  return {
    video,
    setOptions,
    loadFile,
    enableWebcam,
    listCameras,
    getActiveDeviceId: () => activeDeviceId,
    setOnSourceChange: (fn) => {
      onSourceChange = fn;
    },
    stopWebcam: () => {
      clearSource();
      renderIdleFrame();
    },
    hasSource,
    isWebcamActive: () => Boolean(webcamStream),
    setPaused: (value) => {
      paused = value;
    },
    isPaused: () => paused,
    start,
    stop,
    startRecording,
    stopRecording: (cancel) => job?.stop(cancel),
    isRecording,
    renderStill,
    startGifRecording,
    stopGifRecording,
    isGifRecording,
    renderFrame,
    destroy,
    getCanvas: () => outputCanvas,
    // cols/rows reais da grade AGORA (depois de framedGridDims já ter
    // arredondado) — quem monta a UI usa isso pra ajustar o aspect-ratio do
    // preview certinho, em vez de recalcular a mesma conta duas vezes.
    getGridSize: () => ({ cols: options.cols, rows: options.rows }),
  };

  // quadro "vazio" (só o fundo) — mostrado assim que a fonte é removida, em
  // vez de deixar o último quadro do vídeo congelado no canvas pra sempre.
  function renderIdleFrame() {
    renderDemo(performance.now(), true);
    // o laço pode ter ficado esperando um quadro de vídeo que não vem mais
    if (videoFrameCallbackId != null) start();
  }
}

