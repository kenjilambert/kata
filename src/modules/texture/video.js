// Vídeo enviado, como fonte da Textura. O <video> não entra na página: só
// empresta os quadros. Nada fica aberto sem uso: fechar pausa, solta o
// arquivo e o som. O arquivo em si (File) é de quem chama guardar.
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
  const url = URL.createObjectURL(file);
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
    document.removeEventListener('visibilitychange', onHide);
    el.pause();
    el.removeAttribute('src');
    el.load();
    URL.revokeObjectURL(url);
    ctx?.close().catch(() => {});
    ctx = null;
  }
  const play = () => el.play().catch(() => {});
  // aba do navegador escondida: não decodifica à toa
  let locked = false;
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
    duration: () => (Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0),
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
      if (el.currentTime > 0) {
        el.currentTime = 0;
        await once(el, ['seeked'], 3000);
      }
      return track;
    },
    // depois da gravação: volta a tocar em volta, mudo
    release() {
      locked = false;
      if (closed) return;
      el.muted = true;
      el.loop = true;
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
