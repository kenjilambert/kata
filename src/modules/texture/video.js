// Vídeo enviado, como fonte da Textura. O <video> não entra na página: só
// empresta os quadros. Nada fica aberto sem uso: fechar pausa, solta o
// arquivo e o som. O arquivo em si (File) é de quem chama guardar.
import { hooks } from '../../core/desktop.js';

const once = (el, names, ms) =>
  new Promise((resolve) => {
    const end = (e) => {
      clearTimeout(timer);
      names.forEach((n) => el.removeEventListener(n, end));
      resolve(e?.type || '');
    };
    const timer = setTimeout(end, ms);
    names.forEach((n) => el.addEventListener(n, end));
  });

export const isVideoFile = (f) => !!f && (/^video\//.test(f.type) || /\.(mp4|m4v|mov|webm|mkv|avi|ogv)$/i.test(f.name || ''));

/** Abre um arquivo já tocando, mudo e em volta. Falha se o navegador não abre. */
export async function openVideo(file) {
  const lent = typeof file === 'string'; // no programa, direto do disco
  const url = lent ? file : URL.createObjectURL(file);
  const el = document.createElement('video');
  el.muted = true;
  el.playsInline = true;
  el.loop = true;
  el.preload = 'auto';
  let ctx = null;
  let dest = null;
  let closed = false;
  let playing = true; // o que a pessoa pediu (a aba escondida pausa por fora)

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(watch);
    document.removeEventListener('visibilitychange', onHide);
    el.pause();
    el.removeAttribute('src');
    el.load();
    if (!lent) URL.revokeObjectURL(url);
    ctx?.close().catch(() => {});
    ctx = null;
  }
  // o trecho escolhido: a volta é nossa, porque o loop do navegador vai sempre ao zero
  let locked = false;
  let cut = { a: 0, b: 0, rate: 1 };
  const trimmed = () => cut.a > 0 || cut.b > 0;
  const full = () => (Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0);
  const end = () => cut.b || full();
  let watch = 0;
  function loopCut() {
    cancelAnimationFrame(watch);
    if (closed || locked || !trimmed()) return;
    if (!el.seeking && (el.ended || el.currentTime >= end() - 0.02 || el.currentTime < cut.a - 0.1)) {
      el.currentTime = cut.a;
      if (playing && el.paused) play();
    }
    watch = requestAnimationFrame(loopCut);
  }
  const play = () => el.play().catch(() => {});
  // aba do navegador escondida: não decodifica à toa
  function onHide() {
    if (locked) return;
    if (document.visibilityState === 'hidden') el.pause();
    else if (playing) play();
  }

  el.src = url;
  const got = await once(el, ['loadeddata', 'error'], 15000);
  // só som, ou vídeo num formato que este navegador não lê: vem sem tamanho
  if (got !== 'loadeddata' || !el.videoWidth) {
    close();
    // ProRes, MXF…: no programa o ffmpeg traduz e a gente tenta de novo
    const other = !lent || !file.endsWith('?ok') ? await hooks.translate?.(file) : null;
    if (other) return openVideo(other + '?ok');
    throw new Error('formato');
  }
  // gravação de tela costuma vir sem duração: ir até o fim faz ela aparecer
  if (!Number.isFinite(el.duration)) {
    el.currentTime = 1e7;
    await once(el, ['seeked', 'error'], 6000);
    el.currentTime = 0;
    await once(el, ['seeked', 'error'], 3000);
  }
  document.addEventListener('visibilitychange', onHide);
  play();

  return {
    el,
    close,
    // o que sai: o trecho, na velocidade escolhida
    duration: () => (end() - cut.a) / cut.rate,
    now: () => Math.max(0, el.currentTime - cut.a) / cut.rate,
    setCut(c) {
      cut = { a: c.a || 0, b: c.b || 0, rate: c.rate || 1 };
      el.playbackRate = cut.rate;
      el.defaultPlaybackRate = cut.rate;
      if (locked) return;
      el.loop = !trimmed();
      loopCut();
      if (playing) play();
    },
    // mostra um ponto enquanto a alça anda
    peek(t) {
      cancelAnimationFrame(watch);
      el.pause();
      el.currentTime = t;
    },
    // um instante exato do que sai, em segundos: espera o quadro chegar
    async at(t) {
      const want = Math.min(cut.a + t * cut.rate, Math.max(cut.a, end() - 0.001));
      if (Math.abs(el.currentTime - want) < 1e-4) return;
      el.currentTime = want;
      await once(el, ['seeked', 'error'], 5000);
    },
    part: () => ({ from: cut.a, long: end() - cut.a, rate: cut.rate }),
    isPlaying: () => playing,
    setPlaying(v) {
      playing = v;
      if (v) play();
      else el.pause();
    },
    // do começo, uma vez só (gravação); devolve a trilha de som ou null
    async cue() {
      locked = true;
      el.loop = false;
      el.pause();
      const track = await sound();
      if (closed) return null;
      cancelAnimationFrame(watch);
      if (el.currentTime !== cut.a) {
        el.currentTime = cut.a;
        await once(el, ['seeked'], 3000);
      }
      return track;
    },
    // o gravador espera o vídeo andar de verdade: sem isso o arquivo abre com
    // meio segundo parado, e um vídeo sem som nem dava a largada
    async roll(recorder) {
      // ligar o codificador leva meio segundo: ele acorda com um quadro só e
      // espera pausado, senão o arquivo abre parado
      const awake = new Promise((r) => recorder.addEventListener('start', r, { once: true }));
      await new Promise((r) => setTimeout(r, 60));
      if (recorder.state === 'recording') recorder.pause();
      await Promise.race([awake, new Promise((r) => setTimeout(r, 1500))]);
      if (closed || recorder.state !== 'paused') return;
      const from = el.currentTime;
      await el.play().catch(() => {});
      const t0 = performance.now();
      const go = () => {
        if (closed || recorder.state !== 'paused') return;
        if (el.currentTime > from || performance.now() - t0 > 2500) return recorder.resume();
        requestAnimationFrame(go);
      };
      go();
    },
    // depois da gravação: volta a tocar em volta, mudo
    release() {
      locked = false;
      if (closed) return;
      el.muted = true;
      el.loop = !trimmed();
      loopCut();
      if (playing) play();
      else el.pause();
    },
  };

  // o som vai só pro arquivo, nunca pra caixa. O contexto precisa estar
  // rodando ANTES de ligar o vídeo nele: parado, ele travaria o vídeo.
  async function sound() {
    const has = el.mozHasAudio ?? (el.webkitAudioDecodedByteCount === undefined || el.webkitAudioDecodedByteCount > 0);
    if (!has) return null;
    try {
      if (!dest) {
        const c = new (window.AudioContext || window.webkitAudioContext)();
        ctx = c;
        await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 800))]);
        if (closed) return null;
        if (c.state !== 'running') {
          c.close().catch(() => {});
          ctx = null;
          return null;
        }
        dest = c.createMediaStreamDestination();
        c.createMediaElementSource(el).connect(dest);
      }
      el.muted = false; // mudo, o elemento manda silêncio pro arquivo
      return dest.stream.getAudioTracks()[0] || null;
    } catch (err) {
      console.error(err); // sem som, mas o vídeo sai
      return null;
    }
  }
}
