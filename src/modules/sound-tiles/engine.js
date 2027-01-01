// Motor do modo Som: MESMA lógica de desenho do Espelho (video-tiles) —
// forma fixa por célula, tamanho/cor reagindo a um valor 0-1 por célula,
// GIF/vídeo gravados do próprio canvas de saída — só que a fonte do valor
// por célula não é luminância de um quadro de vídeo — é a MAGNITUDE de uma
// faixa de frequência do áudio (Web Audio API AnalyserNode). O desenho em
// si (espectrômetro parado, attack/release etc.) está comentado em draw.js.
//
// Onde cada coisa roda:
//   - main thread (sempre): AudioContext/AnalyserNode/microfone (Web Audio
//     não existe em worker), o laço de rAF que lê o espectro a cada quadro,
//     agrupa em bandas e suaviza (`levels`), e o MediaRecorder da gravação.
//   - Web Worker + OffscreenCanvas (quando o navegador suporta): a pintura
//     da grade — a parte cara (até 96×96 formas por quadro) — e a
//     codificação do GIF. A cada quadro só atravessa um Float32Array com uma
//     entrada por barra (transferido), e volta um ImageBitmap pronto (ver
//     offscreen.js).
//   - fallback na main thread (como sempre foi): sem OffscreenCanvas/Worker,
//     ou com localStorage.KATA_FORCE_MAIN_THREAD = '1' (depuração).
// Os dois caminhos usam o MESMO runtime.js/draw.js; a API pública deste
// objeto é idêntica nos dois.
import { inkOn } from '../../core/color.js';
import { createBeat } from './beat.js';
import { randomSeed } from '../../core/seed.js';
import { framedGridDims } from '../grid-icons/generator.js';
import { canUseOffscreenWorker, connectOffscreenWorker, createDeferredBackend } from '../video-tiles/offscreen.js';
import { evenSize, recordCanvas } from '../video-tiles/recorder.js';
import { FEEL, bandCount as bandCountOf, clampOutputDim, computeOutputSize, GIF_MAX_DIM, RENDER_MIN_DT } from './draw.js';
import { createSoundRuntime } from './runtime.js';

export function createSoundTilesEngine(outputCanvas) {
  // <audio> nunca aparece no DOM visível — só toca o arquivo enviado (o
  // microfone não passa por aqui, ver enableMic). Ao contrário do <video>
  // do Espelho, este FICA COM SOM (muted=false) — a pessoa quer ouvir o
  // que está vendo transformado em padrão.
  const audio = document.createElement('audio');
  audio.loop = true;
  audio.muted = false;

  let audioCtx = null;
  let analyser = null;
  let outGain = null; // volume do que se OUVE; o vídeo e as barras recebem o som inteiro
  let volume = 1;
  let wantLoop = true;
  let recordDest = null; // saída de som que vai pro arquivo de vídeo
  let fileSourceNode = null; // criado 1x só pro elemento <audio> (a API não deixa criar 2x pro mesmo elemento)
  let micSourceNode = null;
  let micStream = null;
  let sourceUrl = null;
  let activeSource = null; // 'file' | 'mic' | null
  let currentFileName = '';
  let activeMicDeviceId = null;
  let activeMicGroupId = null;
  // fichas pra descartar pedidos atrasados: getUserMedia/play() resolvem
  // depois de um clique novo, de trocar de fonte ou de sair da aba
  let micReq = 0;
  let fileReq = 0;
  let destroyed = false;

  let rafId = null;
  let paused = false;
  let repaintFrozen = false; // congelado, mas um ajuste novo precisa aparecer

  let job = null; // gravação em andamento (ver recorder.js) + { whole }
  let recStarting = false;
  let recSize = null; // [largura, altura] do canvas enquanto grava
  let lastRenderAt = 0;
  // quadros seguidos já parados (ver renderFrame)
  const IDLE_FRAMES = 60;
  let idleFrames = 0;

  // nível ATUAL (já suavizado) de cada barra — uma posição fixa por banda de
  // frequência, redimensionado sempre que o número de barras muda (ver
  // setOptions/bandCount). Isso é o que fica "no mesmo lugar reagindo ao
  // som" — nunca é substituído inteiro a cada quadro, só empurrado na
  // direção do valor novo (ver applyAttackRelease).
  let levels = null;

  // sobe quase instantâneo (o pico do som já aparece no quadro seguinte),
  // desce devagar (senão a barra "pisca" a cada quadro em vez de balançar
  // suave) — o comportamento clássico de qualquer equalizador/VU-meter.
  // (rise e fall, nos ajustes)

  const options = {
    resolution: 32,
    ratio: 1,
    cols: 0,
    rows: 0,
    ...FEEL,
    shapeScale: 1,
    colorMode: 'palette', // 'grayscale' | 'palette' | 'custom' | 'gradient'
    inkColor: '#f1eec0',
    background: '#0a0a0a',
    invert: false,
    paletteColors: [],
    customPaletteColors: [],
    gradientColors: [],
    shapesAllowed: [],
    seed: randomSeed(),
    trail: 0,
    symmetry: 'none',
    // eixo das barras — 'vertical' (barra clássica, sobe do rodapé; banda de
    // frequência = COLUNA) ou 'horizontal' (barra deitada, cresce da
    // esquerda; banda de frequência = LINHA).
    barsAxis: 'vertical',
    sensitivity: 1.4, // ganho aplicado à magnitude lida (o microfone costuma vir baixo)
    smoothing: 0.75, // repassado direto pro AnalyserNode.smoothingTimeConstant
    // alcance do gradiente base→ponta DENTRO da própria barra (ver draw.js)
    // — 0 = toda célula acesa fica na cor da base (sem variação nenhuma);
    // 1 = a ponta da barra chega no fim total do gradiente (0), mesmo numa
    // barra curta.
    colorResponse: 0.6,
    // opcional: só o formato "Tela cheia" passa um valor (calculado a
    // partir da caixa medida na tela, ver index.js/computeFullBox) — os
    // outros formatos deixam null e caem no OUTPUT_MAX_DIM fixo de sempre.
    maxDim: null,
  };

  function bandCount() {
    return bandCountOf(options);
  }

  // mudou o número de barras: as novas nascem na altura das antigas, senão
  // pausado o desenho zerava
  function rebuildLevels() {
    const old = levels;
    const n = bandCount();
    levels = new Float32Array(n);
    if (old?.length) for (let b = 0; b < n; b++) levels[b] = old[Math.round((b / Math.max(1, n - 1)) * (old.length - 1))];
  }

  // --- backend: worker ou main thread -------------------------------------
  // Interface interna igual nos dois: setOptions(snapshot, size),
  // drawFrame(levels) → true se foi pintado, startGif, stopGif() → Blob|null,
  // sync() (tudo que foi pedido antes já está na tela), still(size) → Blob, destroy.
  let gifRecording = false;
  const onGifCaptureEnd = () => {
    gifRecording = false;
  };

  function createWorkerBackend(link) {
    link.on('gif-capture-ended', onGifCaptureEnd);
    // backpressure: só manda um quadro novo depois que o anterior voltou
    // pintado (a mensagem 'frame' do worker). Sem isso, numa resolução alta
    // em celular fraco, a main thread mandaria 30 quadros/s e o worker
    // pintaria 15 — a fila só cresceria e a imagem ficaria segundos
    // atrasada em relação ao som. Descartar o quadro é o certo aqui: o
    // próximo já vem com o nível atual.
    let inFlightSince = 0;
    link.on('frame', () => {
      inFlightSince = 0;
    });
    return {
      setOptions: (snapshot, size) => {
        // o canvas da página (contexto bitmaprenderer) precisa ter o mesmo
        // tamanho do offscreen pra captureStream/toBlob e layout ficarem certos
        if (outputCanvas.width !== size.width) outputCanvas.width = size.width;
        if (outputCanvas.height !== size.height) outputCanvas.height = size.height;
        link.post({ type: 'options', options: snapshot, size });
      },
      drawFrame: (current, hear) => {
        const now = performance.now();
        // 1s de tolerância: se o worker engasgar de verdade, não fica
        // travado pra sempre esperando um 'frame' que não vem
        if (inFlightSince && now - inFlightSince < 1000) return false;
        inFlightSince = now;
        const copy = new Float32Array(current); // `levels` continua vivo aqui; vai uma cópia, transferida
        link.post({ type: 'levels', levels: copy, hear }, [copy.buffer]);
        return true;
      },
      startGif: () => link.post({ type: 'gif-start' }),
      stopGif: () => link.request({ type: 'gif-stop' }, 'gif-blob').then((reply) => reply.blob),
      sync: () => link.request({ type: 'sync' }, 'synced'),
      still: (size) => link.request({ type: 'still', size }, 'still-blob').then((reply) => reply.blob),
      destroy: () => link.destroy(),
    };
  }

  function createMainThreadBackend() {
    const runtime = createSoundRuntime(outputCanvas, { onGifCaptureEnd });
    return {
      setOptions: runtime.setOptions,
      drawFrame: (current, hear) => {
        runtime.paintLevels(current, hear);
        return true;
      },
      startGif: runtime.startGif,
      stopGif: runtime.stopGif,
      sync: () => {},
      still: runtime.renderStill,
      destroy: runtime.destroy,
    };
  }

  // o handshake com o worker é assíncrono (ver connectOffscreenWorker) e a
  // UI chama setOptions logo depois de criar o motor — por isso o backend
  // começa "adiado": enfileira e repassa quando o real existir. drawFrame
  // não enfileira (quadro velho não serve pra nada, ver createDeferredBackend).
  const backend = createDeferredBackend(['setOptions', 'drawFrame', 'startGif', 'stopGif', 'sync', 'still', 'destroy'], { dropWhilePending: ['drawFrame'] });
  if (canUseOffscreenWorker()) {
    connectOffscreenWorker(new URL('./render.worker.js', import.meta.url), outputCanvas).then((link) => {
      backend.resolveWith(link ? createWorkerBackend(link) : createMainThreadBackend());
      idleFrames = 0; // quadros mandados antes do worker existir foram descartados
    });
  } else {
    backend.resolveWith(createMainThreadBackend());
  }

  function setOptions(partial) {
    const prevBandCount = levels?.length ?? -1;
    Object.assign(options, partial);
    options.inkColor = inkOn(options.inkColor, options.background);
    const { cols, rows } = framedGridDims(options.resolution, options.ratio);
    options.cols = cols;
    options.rows = rows;
    // gravando, o canvas não muda de tamanho por nada: quebraria o vídeo
    // em "Tela" a imagem tem a proporção exata da moldura: a da grade é
    // arredondada, e esticava as formas uns 3 a 8%
    const shape = options.maxDim && options.ratio > 0 ? [options.ratio, 1] : [cols, rows];
    const out = recSize ? { width: recSize[0], height: recSize[1] } : computeOutputSize(shape[0], shape[1], clampOutputDim(options.maxDim));
    const gifOut = computeOutputSize(shape[0], shape[1], GIF_MAX_DIM);
    if (bandCount() !== prevBandCount) rebuildLevels();
    if (analyser) analyser.smoothingTimeConstant = Math.min(0.95, Math.max(0, options.smoothing));
    // snapshot raso: no worker vira uma cópia estrutural de qualquer jeito;
    // no fallback o pintor só lê. Quem dimensiona o canvas de desenho é o
    // runtime (ver runtime.js).
    backend.setOptions({ ...options }, { width: out.width, height: out.height, gifWidth: gifOut.width, gifHeight: gifOut.height });
    idleFrames = 0; // ajuste novo precisa aparecer mesmo parado (ver renderFrame)
    repaintFrozen = paused;
  }
  setOptions({});

  // --- fonte de áudio ---------------------------------------------------
  // AudioContext só pode ser criado/retomado depois de um gesto do usuário
  // (clicar em "Enviar áudio" ou "Microfone" conta) — por isso é criado sob
  // demanda aqui, nunca no topo do módulo.
  function ensureAudioGraph() {
    if (audioCtx) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = Math.min(0.95, Math.max(0, options.smoothing));
    recordDest = audioCtx.createMediaStreamDestination();
    outGain = audioCtx.createGain();
    outGain.gain.value = volume;
    outGain.connect(audioCtx.destination);
  }

  // sem fonte, o áudio não precisa ficar rodando — menos gravando: o arquivo
  // travaria esperando a trilha de som
  function suspendIfIdle() {
    if (!sourceUrl && !micStream && !job && !recStarting) audioCtx?.suspend().catch(() => {});
  }

  function disconnectMic() {
    if (micSourceNode) {
      micSourceNode.disconnect();
      micSourceNode = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    activeMicDeviceId = null;
    activeMicGroupId = null;
  }

  function clearSource() {
    if (job?.whole) job.stop(); // a música acabou aqui: fica o que já gravou
    disconnectMic();
    audio.pause();
    if (sourceUrl) {
      URL.revokeObjectURL(sourceUrl);
      sourceUrl = null;
    }
    fileReq++; // um play() ainda pendente não pode mais religar este arquivo
    activeSource = null;
    currentFileName = '';
    suspendIfIdle();
  }

  function loadFile(file) {
    ensureAudioGraph();
    if (job?.whole) job.stop();
    micReq++; // arquivo novo vence um pedido de microfone ainda pendente
    disconnectMic();
    activeSource = null;
    const req = ++fileReq;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl = URL.createObjectURL(file);
    audio.src = sourceUrl;
    currentFileName = file.name || '';
    // só pode ser criado UMA VEZ pro mesmo elemento <audio> — reaproveitado
    // entre arquivos diferentes (trocar audio.src não invalida o node já
    // criado, ele continua captando o que quer que esteja tocando agora).
    if (!fileSourceNode) {
      fileSourceNode = audioCtx.createMediaElementSource(audio);
      fileSourceNode.connect(analyser);
      fileSourceNode.connect(outGain); // continua audível — diferente do Espelho, aqui o som importa
      fileSourceNode.connect(recordDest);
    }
    // só vira fonte depois que tocar de verdade: formato que o navegador
    // não lê (ou autoplay bloqueado) não deixa um "arquivo fantasma".
    // Retoma o contexto antes (clearSource suspende), ainda dentro do clique.
    audioCtx.resume().catch(() => {});
    return audio.play().then(
      () => {
        // cancelado/trocado entre o play() e aqui: quem chamou não mexe na tela
        if (req !== fileReq || destroyed) throw new DOMException('superseded', 'AbortError');
        activeSource = 'file';
        return audioCtx.resume();
      },
      (err) => {
        if (req !== fileReq || destroyed) throw new DOMException('superseded', 'AbortError');
        // o arquivo é bom, o navegador só quer um toque antes de fazer som
        if (err?.name === 'NotAllowedError') {
          activeSource = 'file';
          return;
        }
        clearSource();
        throw err;
      }
    );
  }

  // --- controles do player (progresso/volume) ----------------------------
  // só fazem sentido pra fonte 'file' (o microfone não tem duração/posição
  // pra arrastar, nem volume — é o próprio ambiente, não tem "tocar mais
  // alto"). getDuration pode voltar NaN antes do metadata carregar — quem
  // usa isso (index.js) já trata isso mostrando 0 até o 'loadedmetadata'.
  function getFileName() {
    return currentFileName;
  }
  function getCurrentTime() {
    return audio.currentTime || 0;
  }
  function getDuration() {
    return Number.isFinite(audio.duration) ? audio.duration : 0;
  }
  function seekTo(time) {
    if (activeSource !== 'file') return;
    audio.currentTime = Math.max(0, Math.min(getDuration() || time, time));
  }
  function setVolume(v) {
    // no ganho, não no <audio>: baixar o volume não pode calar o vídeo
    // gravado nem achatar as barras
    volume = Math.max(0, Math.min(1, v));
    if (outGain) outGain.gain.value = volume;
  }
  function getVolume() {
    return volume;
  }
  function setLoop(value) {
    wantLoop = value;
    if (!job?.whole) audio.loop = value; // gravando a música inteira, vale depois
  }
  function getLoop() {
    return wantLoop;
  }
  // 'timeupdate' sozinho já cobre a barra andando durante a reprodução;
  // 'loadedmetadata' é o único jeito de saber a duração assim que ela fica
  // disponível (às vezes só depois do play já ter começado) sem esperar o
  // primeiro tick de 'timeupdate'. Devolve a função de limpeza (padrão do
  // projeto pra listener registrado sob demanda, ver cleanupResize em
  // index.js) — quem chama guarda e roda no unmount.
  // tocar/pausar/acabar pode vir de fora do botão (fim da faixa sem
  // repetir, tecla de mídia) — o ícone do player acompanha por aqui.
  function onPlaybackChange(cb) {
    audio.addEventListener('play', cb);
    audio.addEventListener('pause', cb);
    audio.addEventListener('ended', cb);
    return () => {
      audio.removeEventListener('play', cb);
      audio.removeEventListener('pause', cb);
      audio.removeEventListener('ended', cb);
    };
  }

  function onAudioProgress(cb) {
    audio.addEventListener('timeupdate', cb);
    audio.addEventListener('loadedmetadata', cb);
    return () => {
      audio.removeEventListener('timeupdate', cb);
      audio.removeEventListener('loadedmetadata', cb);
    };
  }

  async function enableMic(deviceId) {
    // contexto criado ainda dentro do clique (regra de autoplay)
    ensureAudioGraph();
    const req = ++micReq;
    // erro (permissão negada, sem microfone...) é responsabilidade de quem
    // chamou tratar — mesma decisão do enableWebcam do Espelho. Os filtros
    // de voz (eco, ruído, ganho automático) achatam música: desligados.
    const audioConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
    // saiu da aba ou pediu outro no meio do aviso de permissão: fecha este
    if (destroyed || !audioCtx || req !== micReq) {
      stream.getTracks().forEach((t) => t.stop());
      throw new DOMException('superseded', 'AbortError');
    }
    // só agora larga a fonte antiga: se o pedido falhar, o arquivo segue tocando
    clearSource();
    micStream = stream;
    const settings = micStream.getAudioTracks()[0]?.getSettings?.() || {};
    activeMicDeviceId = deviceId ?? settings.deviceId ?? null;
    // Chrome devolve 'default' aqui, que listMics tira da lista: o groupId
    // acha o aparelho de verdade pra marcar no seletor
    activeMicGroupId = settings.groupId ?? null;
    micSourceNode = audioCtx.createMediaStreamSource(micStream);
    // NUNCA conectado a audioCtx.destination — ligar o microfone direto na
    // saída criaria um eco/feedback imediato (a pessoa ouvindo a própria
    // voz com um delay). Só alimenta o analisador e o vídeo gravado.
    micSourceNode.connect(analyser);
    micSourceNode.connect(recordDest);
    activeSource = 'mic';
    await audioCtx.resume();
  }

  function stopMic() {
    micReq++;
    if (activeSource !== 'mic') return;
    disconnectMic();
    activeSource = null;
    suspendIfIdle();
  }

  // enumerateDevices() só devolve label/deviceId de verdade DEPOIS de já
  // ter tido permissão de microfone concedida uma vez nesta sessão — mesma
  // regra do listCameras do Espelho (video-tiles/engine.js), só que pra
  // 'audioinput' em vez de 'videoinput'.
  async function listMics() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    // Chrome/Edge no Windows repetem o mesmo microfone como "Padrão" e
    // "Comunicações": tira esses e fica com 1 entrada por aparelho (groupId)
    const seen = new Set();
    return devices.filter((d) => {
      if (d.kind !== 'audioinput') return false;
      if (d.deviceId === 'default' || d.deviceId === 'communications') return false;
      if (d.groupId) {
        if (seen.has(d.groupId)) return false;
        seen.add(d.groupId);
      }
      return true;
    });
  }

  function hasSource() {
    return activeSource === 'file' || activeSource === 'mic';
  }
  function isMicActive() {
    return activeSource === 'mic';
  }
  function isFilePlaying() {
    return activeSource === 'file' && !audio.paused;
  }
  function toggleFilePlayback() {
    if (activeSource !== 'file') return;
    if (audio.paused) {
      audio.play().catch(() => {});
      audioCtx?.resume().catch(() => {});
    } else audio.pause();
  }

  // --- amostragem do áudio -----------------------------------------------
  // agrupa os N bins crus do FFT em `bands` faixas em escala LOGARÍTMICA
  // (não linear) — um agrupamento linear jogaria quase toda energia grave
  // nas primeiras faixas (é assim que áudio real se comporta: a maior
  // parte da energia perceptível mora nas oitavas graves/médias), deixando
  // o padrão inteiro reagindo só numa pontinha da grade. Log espalha oitavas
  // de forma mais parecida com como o ouvido percebe frequência.
  let freqData = null;
  // a batida do grave (Acabamento, "Bate com a música"); sem música de
  // verdade fica vazia e o desenho usa as barras do exemplo
  let hear = null;
  let wave = null;
  let beat = null;
  function hearBeat() {
    if (!analyser) return null;
    if (!wave) wave = new Float32Array(analyser.fftSize);
    if (!beat) beat = createBeat(audioCtx.sampleRate);
    analyser.getFloatTimeDomainData(wave);
    return beat(wave, performance.now() / 1000);
  }
  function sampleBands(bands) {
    const n = analyser.frequencyBinCount;
    if (!freqData || freqData.length !== n) freqData = new Uint8Array(n);
    analyser.getByteFrequencyData(freqData);
    const out = new Float32Array(bands);
    for (let b = 0; b < bands; b++) {
      // bordas fracionárias: nos graves várias barras cabem num bin só, e
      // com bordas inteiras elas liam o MESMO bin (subiam e desciam juntas)
      const fLo = Math.pow(n, b / bands);
      const fHi = Math.min(n, Math.pow(n, (b + 1) / bands));
      let avg;
      if (fHi - fLo < 1) {
        // faixa menor que 1 bin: interpola entre os 2 bins vizinhos no meio dela
        const x = Math.max(0, (fLo + fHi) / 2 - 0.5);
        const i0 = Math.min(n - 1, Math.floor(x));
        const i1 = Math.min(n - 1, i0 + 1);
        const f = x - i0;
        avg = (freqData[i0] * (1 - f) + freqData[i1] * f) / 255;
      } else {
        // média com peso parcial nos bins cortados pelas bordas
        let sum = 0;
        let weight = 0;
        for (let i = Math.floor(fLo); i < Math.min(n, Math.ceil(fHi)); i++) {
          const w = Math.min(i + 1, fHi) - Math.max(i, fLo);
          if (w <= 0) continue;
          sum += freqData[i] * w;
          weight += w;
        }
        avg = weight ? sum / weight / 255 : 0;
      }
      out[b] = Math.min(1, avg * options.sensitivity);
    }
    return out;
  }

  let demoWas = null; // o quadro anterior do exemplo, pra Suavização
  function demoBands(n, t) {
    const was = demoWas?.length === n ? demoWas : null;
    const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.min(0.95, options.smoothing) * 0.8;
    const gain = options.sensitivity / 1.4;
    const beat = Math.exp(-((t * 1.9) % 1) * 3.5);
    return (demoWas = Float32Array.from({ length: n }, (_, b) => {
      const u = b / Math.max(1, n - 1);
      const wave = 0.5 + 0.5 * Math.sin(u * 9 + t * 2.1) * Math.sin(u * 23 - t * 3.3);
      const now = Math.min(0.95, (0.12 + beat * 0.6 * (1 - u) ** 2 + wave * 0.55 * (1 - u * 0.45)) * gain);
      return was ? was[b] * slow + now * (1 - slow) : now;
    }));
  }

  // sobe rápido/desce devagar em direção ao valor novo — ver rise/fall.
  function applyAttackRelease(rawValues) {
    for (let b = 0; b < levels.length; b++) {
      const rate = rawValues[b] > levels[b] ? options.rise : options.fall;
      levels[b] += (rawValues[b] - levels[b]) * rate;
    }
  }

  // lê o espectro, suaviza e manda pintar — barato (512 bins + uma dezena
  // de barras); o desenho da grade, que é o que pesa, fica com o backend.
  // parado (sem fonte, ou arquivo pausado/no fim): depois que as barras
  // assentam, para de pintar — a imagem não muda mais e repintar a grade
  // inteira 30x/s só gasta CPU. setOptions zera o contador, então ajuste
  // feito com tudo parado ainda aparece (e sem fonte a grade fica visível).
  function renderFrame(timestamp) {
    if (timestamp && timestamp - lastRenderAt < RENDER_MIN_DT) return;
    // congelado: repinta os mesmos níveis (um ajuste novo aparece, e a
    // gravação continua recebendo quadros)
    if (paused) {
      lastRenderAt = timestamp || 0;
      repaintFrozen = backend.drawFrame(levels, hear) !== true;
      return;
    }
    const source = hasSource();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const idle = (!source && calm) || (activeSource === 'file' && audio.paused);
    if (idle && idleFrames > IDLE_FRAMES && !gifRecording && !isRecording()) return;
    lastRenderAt = timestamp || 0;
    // sem fonte, uma música de mentira mostra o que a aba faz
    applyAttackRelease(source ? sampleBands(bandCount()) : demoBands(levels.length, calm ? 1.3 : (timestamp || 0) / 1000));
    hear = source && options.fHear > 0 ? hearBeat() : null;
    backend.drawFrame(levels, hear);
    let peak = 0;
    for (let b = 0; b < levels.length; b++) peak = Math.max(peak, levels[b]);
    idleFrames = idle && (peak < 1e-3 || !source) ? idleFrames + 1 : 0;
  }

  // rAF na main thread nos dois modos — é aqui que o AnalyserNode mora. Em
  // aba oculta o próprio rAF para (document.visibilityState), então nem o
  // worker recebe quadro nenhum.
  function loop(timestamp) {
    if (!paused || repaintFrozen || job) renderFrame(timestamp);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    stop();
    loop();
  }
  function stop() {
    if (rafId != null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // --- gravação: o canvas de saída + o som da fonte (ver recorder.js). No
  // modo worker o canvas recebe cada quadro via bitmaprenderer e segue
  // gravável ---------------------------------------------------------------
  function isRecording() {
    return Boolean(job);
  }

  // size: [largura, altura] do vídeo, ou null = o tamanho da prévia.
  // Sem fonte grava o exemplo, sem som. whole: a música do começo ao fim, parando sozinha.
  // Devolve { done, stop } ou null se não deu pra começar.
  async function startRecording(size, { whole = false } = {}) {
    if (job || recStarting || (whole && activeSource !== 'file')) return null;
    recStarting = true;
    recSize = size || evenSize(outputCanvas);
    try {
      if (whole) {
        audio.pause();
        audio.currentTime = 0;
      }
      setOptions({});
      // espera a tela já estar no tamanho novo antes de ligar a captura
      await backend.sync();
      if (destroyed) return null;
      // a fonte pode ter saído nesse meio-tempo
      if (!whole || activeSource === 'file') {
        const rec = recordCanvas(outputCanvas, hasSource() ? recordDest?.stream.getAudioTracks()[0] : null);
        job = { whole, stop: rec.stop };
        job.done = rec.done.then((blob) => {
          endRecording();
          return blob;
        });
      }
    } finally {
      recStarting = false;
      if (!job && !destroyed) endRecording();
    }
    if (whole && job) playWhole(job);
    return job;
  }

  function endRecording() {
    job = null;
    recSize = null;
    if (destroyed) return;
    setOptions({});
    suspendIfIdle();
  }

  function playWhole(mine) {
    audio.loop = false; // repetindo, 'ended' nunca chega
    // um respiro no fim: o último som ainda está entrando no arquivo
    const onEnded = () => setTimeout(() => mine.stop(), 400);
    audio.addEventListener('ended', onEnded);
    mine.done.then(() => {
      audio.removeEventListener('ended', onEnded);
      audio.loop = wantLoop;
    });
    audioCtx.resume().catch(() => {});
    audio.play().catch(() => mine.stop(true));
  }

  function destroy() {
    destroyed = true;
    micReq++;
    stop();
    job?.stop(); // quem gravava ainda recebe o que já tinha (job.done)
    clearSource();
    backend.destroy(); // no modo worker: terminate()
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
      analyser = null;
      fileSourceNode = null;
      outGain = null;
      recordDest = null;
    }
  }

  return {
    setOptions,
    loadFile,
    enableMic,
    stopMic,
    isMicActive,
    listMics,
    getActiveMicDeviceId: () => activeMicDeviceId,
    getActiveMicGroupId: () => activeMicGroupId,
    hasSource,
    isFilePlaying,
    toggleFilePlayback,
    getFileName,
    getCurrentTime,
    getDuration,
    seekTo,
    setVolume,
    getVolume,
    setLoop,
    getLoop,
    onAudioProgress,
    onPlaybackChange,
    // "Cancelar" o arquivo carregado (botão Enviar áudio vira Cancelar
    // enquanto há um arquivo — ver sound-tiles/index.js) — reaproveita a
    // MESMA limpeza que já existe pra quando o microfone assume a fonte.
    clearFile: clearSource,
    setPaused: (value) => { paused = value; },
    isPaused: () => paused,
    start,
    stop,
    startRecording,
    stopRecording: (cancel) => job?.stop(cancel),
    isRecording,
    isRecordingWhole: () => Boolean(job?.whole),
    // PNG do quadro atual repintado em width×height
    renderStill: (width, height, how = {}) => Promise.resolve(backend.still({ width, height, ...how })),
    startGifRecording: () => {
      if (gifRecording) return;
      gifRecording = true;
      backend.startGif();
    },
    // Promise<Blob|null> nos dois modos (no worker, o Blob já vem codificado
    // de lá; no fallback, codifica aqui como sempre)
    stopGifRecording: () => {
      gifRecording = false;
      return Promise.resolve(backend.stopGif());
    },
    isGifRecording: () => gifRecording,
    destroy,
    getCanvas: () => outputCanvas,
    getGridSize: () => ({ cols: options.cols, rows: options.rows }),
  };
}

