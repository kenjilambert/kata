// Som que mexe no pontilhado: o microfone ou uma música. O grave engorda o
// ponto e o agudo alisa as áreas (quem aplica é o engine). Um som por vez;
// fechar solta o microfone, o arquivo e o contexto de áudio.

// cada faixa é medida contra o próprio pico recente: música baixa também mexe
const FALL = 0.996;

export async function openSound(source) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const ear = ctx.createAnalyser();
  ear.fftSize = 1024;
  ear.smoothingTimeConstant = 0.72;
  let closed = false;
  let stream = null;
  let el = null;
  let url = '';
  let dest = null;
  const close = () => {
    if (closed) return;
    closed = true;
    stream?.getTracks().forEach((t) => t.stop());
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
    }
    ctx.close().catch(() => {});
  };
  try {
    ctx.resume().catch(() => {});
    if (source === 'mic') {
      // sem os filtros de chamada, que apagam a música
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      ctx.createMediaStreamSource(stream).connect(ear);
    } else {
      url = URL.createObjectURL(source);
      el = new Audio(url);
      el.loop = true;
      const node = ctx.createMediaElementSource(el);
      dest = ctx.createMediaStreamDestination();
      node.connect(ear);
      node.connect(ctx.destination);
      node.connect(dest);
      await el.play();
    }
  } catch (err) {
    close();
    throw err;
  }
  const bins = new Uint8Array(ear.frequencyBinCount);
  const hz = ctx.sampleRate / ear.fftSize;
  const top = { low: 0.25, high: 0.12 };
  const band = (from, to) => {
    let s = 0;
    const [a, b] = [Math.max(1, Math.floor(from / hz)), Math.min(bins.length - 1, Math.ceil(to / hz))];
    for (let i = a; i <= b; i++) s += bins[i];
    return s / ((b - a + 1) * 255);
  };
  return {
    kind: source === 'mic' ? 'mic' : 'file',
    name: source === 'mic' ? '' : source.name || '',
    levels() {
      if (closed) return { low: 0, high: 0 };
      ear.getByteFrequencyData(bins);
      const now = { low: band(30, 160), high: band(3000, 9000) };
      const out = {};
      for (const k of ['low', 'high']) {
        top[k] = Math.max(k === 'low' ? 0.25 : 0.12, now[k], top[k] * FALL);
        // só o que passa da metade do pico conta: a batida aparece, o fundo não
        out[k] = Math.max(0, now[k] / top[k] - 0.45) / 0.55;
      }
      return out;
    },
    // pro vídeo: do começo, uma vez; devolve a trilha
    clip: el && {
      el,
      duration: () => (Number.isFinite(el.duration) ? el.duration : 0),
      async cue() {
        el.pause();
        el.loop = false;
        el.currentTime = 0;
        await ctx.resume().catch(() => {});
        return dest.stream.getAudioTracks()[0] || null;
      },
      release() {
        if (closed) return;
        el.loop = true;
        el.play().catch(() => {});
      },
    },
    close,
  };
}
