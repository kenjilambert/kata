// A câmera do Studio: ao vivo com os efeitos por cima. Tira foto, grava vídeo,
// vira de lado (celular) ou troca de câmera (computador). A foto e o vídeo
// entram como camada, sem efeito embutido: dá pra mudar tudo depois.
const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  flip: svg('<path d="M4 9a8.5 8.5 0 0 1 15-1M20 4v5h-5M20 15a8.5 8.5 0 0 1-15 1M4 20v-5h5"/>'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/>'),
  mic: svg('<path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
};
const MAX_CLIP = 60; // segundos
const CLIP_TYPES = ['video/mp4;codecs="avc1,mp4a.40.2"', 'video/mp4', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'];
const canClip = () => !!window.MediaRecorder;
const stopAll = (s) => s?.getTracks().forEach((tr) => tr.stop());
// aparelho de toque: a câmera de trás vem primeiro
const touch = () => window.matchMedia('(pointer: coarse)').matches;

/**
 * @param {object} o
 * @param {(k: string) => string} o.tl
 * @param {(v: HTMLVideoElement, mirror: boolean) => void} o.onLive  a imagem começou (ou trocou de lado)
 * @param {(blob: Blob) => Promise<void>} o.onShot
 * @param {(file: File) => Promise<void>} o.onClip
 * @param {() => void} o.onAgain   pediu outra, depois de tirar uma
 * @param {() => void} o.onClose   fechou na mão
 * @param {(e: Error) => void} o.onFail
 * @param {() => void} o.onState   ligou, desligou, começou ou parou de gravar
 * @param {() => void} [o.onPaint] quem desenha os botões é a aba (a Câmera): daqui sai só o funcionamento
 */
export function createCamera({ tl, onLive, onShot, onClip, onAgain, onClose, onFail, onState, onPaint }) {
  const el = document.createElement('div');
  el.className = 'cam-bar';
  el.setAttribute('role', 'group');
  for (const n of ['pointerdown', 'dblclick', 'wheel']) el.addEventListener(n, (e) => e.stopPropagation(), { passive: true });

  let stream = null;
  let video = null;
  let req = 0;
  let facing = touch() ? 'environment' : 'user';
  let device = ''; // no computador, a câmera escolhida
  let devices = [];
  let opening = false;
  let busy = false;
  let taken = false; // acabou de tirar: oferece outra
  let wait = 0; // segundos antes
  let mic = false;
  let clip = null; // { recorder, sound, start, tick }
  let count = 0;
  let countTimer = 0;
  let torch = null; // a luz da câmera de trás, quando ela tem

  async function open() {
    const r = ++req;
    opening = true;
    taken = false;
    paint();
    let next = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sem câmera'), { name: 'NotFoundError' });
      // o iPhone só abre a outra depois de soltar a primeira
      stopAll(stream);
      stream = null;
      next = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(device ? { deviceId: { exact: device } } : { facingMode: facing }) },
        audio: false,
      });
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.srcObject = next;
      await v.play();
      if (r !== req) return stopAll(next);
      stream = next;
      video = v;
      const track = stream.getVideoTracks()[0];
      const side = track.getSettings?.().facingMode;
      torch = track.getCapabilities?.().torch ? false : null;
      device = track.getSettings?.().deviceId || device;
      if (side) facing = side === 'environment' ? 'environment' : 'user';
      // cabo solto, outra janela pegou a câmera
      track.addEventListener('ended', () => stream === next && close(true));
      // celular girou: a imagem muda de medida
      let was = v.videoWidth / v.videoHeight;
      v.addEventListener('resize', () => {
        const now = v.videoWidth / v.videoHeight;
        if (stream !== next || Math.abs(now - was) < 0.01) return;
        was = now;
        onLive(v, mirrored());
      });
      devices = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter((d) => d.kind === 'videoinput');
      if (r !== req) return;
      opening = false;
      onLive(v, mirrored());
      paint();
      onState();
    } catch (err) {
      stopAll(next);
      if (r !== req) return;
      opening = false;
      stopAll(stream);
      stream = video = null;
      device = '';
      paint();
      onFail(err);
    }
  }
  // selfie e webcam aparecem como num espelho
  const mirrored = () => facing !== 'environment';

  function close(byItself = false) {
    req++;
    opening = false;
    clearInterval(countTimer);
    count = 0;
    endClip(true);
    stopAll(stream);
    const was = !!stream;
    stream = video = null;
    torch = null;
    paint();
    if (was) onState();
    if (byItself) onClose();
  }

  async function light() {
    if (torch === null || !stream) return;
    const on = !torch;
    await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }).then(() => (torch = on), () => (torch = null));
    paint();
  }

  function flip() {
    if (busy || clip || count) return;
    if (touch()) {
      facing = facing === 'environment' ? 'user' : 'environment';
      device = '';
    } else {
      const i = devices.findIndex((d) => d.deviceId === device);
      device = devices[(i + 1) % devices.length]?.deviceId || '';
    }
    open();
  }

  // espera os 3 segundos, se pedidos; tocar de novo desiste
  function after(fn) {
    if (count) {
      clearInterval(countTimer);
      count = 0;
      return paint();
    }
    if (!wait) return fn();
    count = wait;
    paint();
    countTimer = setInterval(() => {
      if (--count) return paint();
      clearInterval(countTimer);
      paint();
      fn();
    }, 1000);
  }

  async function shoot() {
    if (busy || !video?.videoWidth) return;
    busy = true;
    paint();
    try {
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.94));
      if (!blob) throw new Error('foto vazia');
      await onShot(blob);
      taken = true;
    } catch (err) {
      onFail(err);
    } finally {
      busy = false;
      paint();
      onState();
    }
  }

  async function startClip() {
    if (busy || clip || !stream) return;
    busy = true;
    const from = stream;
    // sem microfone o vídeo sai mudo, mas sai
    const sound = mic ? await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null) : null;
    busy = false;
    if (stream !== from) return stopAll(sound);
    if (mic && !sound) mic = false;
    const all = new MediaStream([...stream.getVideoTracks(), ...(sound?.getAudioTracks() || [])]);
    const mimeType = CLIP_TYPES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    try {
      const recorder = new MediaRecorder(all, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 12e6 });
      const parts = [];
      const me = (clip = { recorder, sound, start: performance.now(), drop: false });
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
      recorder.onstop = async () => {
        stopAll(sound);
        clearInterval(me.tick);
        if (clip === me) clip = null;
        if (me.drop) return paint();
        busy = true;
        paint();
        try {
          const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
          await onClip(new File(parts, type === 'video/mp4' ? 'camera.mp4' : 'camera.webm', { type }));
          taken = true;
        } catch (err) {
          onFail(err);
        } finally {
          busy = false;
          paint();
          onState();
        }
      };
      recorder.start(500);
      me.tick = setInterval(() => ((performance.now() - me.start) / 1000 >= MAX_CLIP ? endClip() : paintTime()), 250);
      paint();
      onState();
    } catch (err) {
      stopAll(sound);
      clip = null;
      paint();
      onFail(err);
    }
  }
  function endClip(drop = false) {
    if (!clip || clip.recorder.state === 'inactive') return;
    clip.drop = drop;
    clip.recorder.stop();
  }

  const button = (cls, label, html, onClick, on) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cam-btn ' + cls + (on ? ' is-on' : '');
    b.innerHTML = html;
    b.title = label;
    b.setAttribute('aria-label', label);
    if (on !== undefined) b.setAttribute('aria-pressed', String(!!on));
    b.addEventListener('click', onClick);
    return b;
  };
  const time = () => {
    const s = Math.floor((performance.now() - clip.start) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const paintTime = () => {
    if (onPaint) return onPaint();
    const t = el.querySelector('.cam-time');
    if (t && clip) t.textContent = time();
  };
  function paint() {
    if (onPaint) return onPaint();
    const focus = el.contains(document.activeElement) ? document.activeElement.className.split(' ')[1] : '';
    el.setAttribute('aria-label', tl('camera'));
    el.classList.toggle('is-rec', !!clip);
    el.classList.toggle('is-busy', busy || opening);
    if (!stream && !taken) {
      const b = button('cam-open', tl('camOpen'), '', () => open());
      b.textContent = opening ? tl('camOpening') : tl('camOpen');
      b.disabled = opening;
      el.replaceChildren(b);
    } else if (!stream) {
      const b = button('cam-open', tl('camAgain'), '', () => onAgain());
      b.textContent = tl('camAgain');
      el.replaceChildren(b, button('cam-close', tl('close'), ICON.close, () => ((taken = false), paint(), onState())));
    } else {
      const shot = button('cam-shot', tl('camShot'), count ? `<b>${count}</b>` : '', () => after(shoot));
      const rec = button('cam-rec', tl(clip ? 'camStop' : 'camRec'), '<i></i>', () => (clip ? endClip() : after(startClip)));
      const t = document.createElement('span');
      t.className = 'cam-time';
      t.setAttribute('role', 'timer');
      if (clip) t.textContent = time();
      const more = touch() || devices.length > 1;
      el.replaceChildren(
        ...(clip
          ? [t, rec]
          : [
              button('cam-wait', tl('camWait'), ICON.timer, () => ((wait = wait ? 0 : 3), paint()), !!wait),
              canClip() && button('cam-mic', tl('camMic'), ICON.mic, () => ((mic = !mic), paint()), mic),
              shot,
              canClip() && rec,
              more && button('cam-flip', tl('camFlip'), ICON.flip, flip),
              button('cam-close', tl('camClose'), ICON.close, () => close(true)),
            ].filter(Boolean))
      );
      shot.disabled = busy;
    }
    if (focus) (el.querySelector('.' + focus) || el.querySelector('button'))?.focus({ preventScroll: true });
  }
  paint();
  const bare = {
    flip, light,
    shoot: () => after(shoot),
    clip: () => (clip ? endClip() : after(startClip)),
    setWait: (v) => ((wait = v), paint()),
    setMic: (v) => ((mic = v), paint()),
    /** O que a aba precisa pra desenhar os botões. */
    look: () => ({ live: !!stream, opening, busy, count, wait, mic, torch, time: clip ? time() : '', many: touch() || devices.length > 1, canClip: canClip() }),
  };
  return { ...bare, el, open, close, paint, isLive: () => !!stream, isOn: () => !!stream || opening || taken, isClip: () => !!clip };
}
