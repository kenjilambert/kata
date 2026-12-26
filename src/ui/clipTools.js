// Cortar, mudar a velocidade e fazer "vai e volta" num vídeo enviado. Vale na
// Textura e no Studio: o corte é do arquivo e continua entre as trocas de aba.
import { getLang } from '../core/i18n.js';
import { openVideo } from '../modules/texture/video.js';
import { webm } from '../core/webm.js';
import { createSegmented } from './controls/segmented.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { showToast } from './toast.js';

const L = {
  pt: { cut: 'Cortar o vídeo', from: 'Começo', to: 'Fim', speed: 'Velocidade', bounce: 'Vai e volta', secs: '{a} s a {b} s', out: '{n} s', long: 'O vai e volta usa até {n} s do trecho, sem som.', no: 'Este navegador não monta o vai e volta.', fail: 'Não deu pra montar o vai e volta.' },
  en: { cut: 'Trim the video', from: 'Start', to: 'End', speed: 'Speed', bounce: 'Back and forth', secs: '{a} s to {b} s', out: '{n} s', long: 'Back and forth uses up to {n} s of the piece, without sound.', no: "This browser can't make back and forth.", fail: "Couldn't make back and forth." },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const MAX_BOUNCE = 8;
const SIDE = 960;
const LEAST = 0.2;
export const RATES = [0.25, 0.5, 1, 2, 4];
const cuts = new WeakMap(); // arquivo → { a, b, rate, bounce }
const made = new WeakMap(); // arquivo → { key, file }

export const newCut = () => ({ a: 0, b: 0, rate: 1, bounce: false }); // b 0: até o fim
/** Deixa o corte dentro do vídeo: nunca vazio, nunca ao contrário. */
export function fitCut(c, full) {
  if (!(full > 0)) return { ...c, a: 0, b: 0 };
  const least = Math.min(LEAST, full);
  const a = Math.min(full - least, Math.max(0, c.a || 0));
  const b = !c.b || c.b >= full - 0.02 ? 0 : Math.max(a + least, c.b);
  return { ...c, a, b };
}
/** A ordem dos quadros: vai até o fim e volta, sem repetir as pontas. */
export const bounceOrder = (n) => [...Array(n).keys(), ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => n - 2 - i)];

const until = (el, name, ms) =>
  new Promise((ok) => {
    const end = () => (clearTimeout(t), el.removeEventListener(name, end), ok());
    const t = setTimeout(end, ms);
    el.addEventListener(name, end);
  });

async function makeBounce(file, a, b) {
  if (!window.VideoEncoder) throw Object.assign(new Error('sem encoder'), { say: 'no' });
  const clip = await openVideo(file);
  const el = clip.el;
  const shots = [];
  try {
    const k = Math.min(1, SIDE / Math.max(el.videoWidth, el.videoHeight));
    const w = Math.max(2, Math.round((el.videoWidth * k) / 2) * 2);
    const h = Math.max(2, Math.round((el.videoHeight * k) / 2) * 2);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    el.loop = false;
    clip.setPlaying(false);
    el.currentTime = a;
    await until(el, 'seeked', 3000);
    // guarda como JPEG: 8 s de quadros abertos não cabem na memória do celular
    const grab = (t) => {
      if (shots.length && t - shots.at(-1).t < 0.02) return;
      g.drawImage(el, 0, 0, w, h);
      shots.push({ t, blob: new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.93)) });
    };
    grab(el.currentTime);
    await new Promise((done) => {
      const stop = setTimeout(done, (b - a) * 3000 + 3000);
      const next = el.requestVideoFrameCallback ? (f) => el.requestVideoFrameCallback((_, m) => f(m.mediaTime)) : (f) => requestAnimationFrame(() => f(el.currentTime));
      const tick = (t) => {
        if (t < b - 0.005) grab(t);
        if (t >= b - 0.005 || el.ended) return clearTimeout(stop), done();
        next(tick);
      };
      el.addEventListener('ended', () => (clearTimeout(stop), done()), { once: true });
      next(tick);
      clip.setPlaying(true);
    });
    if (shots.length < 3) throw new Error('poucos quadros');
    const list = await Promise.all(shots.map((s) => s.blob));
    const step = Math.min(100, Math.max(16, ((shots.at(-1).t - shots[0].t) * 1000) / (shots.length - 1)));
    const base = { width: w, height: h, bitrate: 10e6, framerate: 1000 / step };
    let codec = null;
    // VP8 primeiro: o VP9 decodificado na placa dá erro ao voltar pro começo
    for (const c of ['vp8', 'vp09.00.31.08']) if (!codec && (await VideoEncoder.isConfigSupported({ ...base, codec: c }).catch(() => null))?.supported) codec = c;
    if (!codec) throw Object.assign(new Error('sem codec'), { say: 'no' });
    const frames = [];
    let bad = null;
    let color = null;
    const enc = new VideoEncoder({
      output: (c, meta) => {
        color = meta?.decoderConfig?.colorSpace || color;
        const data = new Uint8Array(c.byteLength);
        c.copyTo(data);
        frames.push({ data, key: c.type === 'key', at: c.timestamp / 1000 });
      },
      error: (e) => (bad = e),
    });
    enc.configure({ ...base, codec });
    const order = bounceOrder(list.length);
    for (let i = 0; i < order.length && !bad; i++) {
      const bmp = await createImageBitmap(list[order[i]]);
      const f = new VideoFrame(bmp, { timestamp: Math.round(i * step * 1000), duration: Math.round(step * 1000) });
      enc.encode(f, { keyFrame: i % 30 === 0 });
      f.close();
      bmp.close();
      while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
    }
    if (!bad) await enc.flush();
    enc.close();
    if (bad) throw bad;
    return new File([webm(frames, { width: w, height: h, codec: codec === 'vp8' ? 'V_VP8' : 'V_VP9', duration: order.length * step, color })], 'vai-e-volta.webm', { type: 'video/webm' });
  } finally {
    clip.close();
  }
}

/** Abre o arquivo já com o corte, a velocidade e o vai e volta da pessoa. */
export async function openClipFile(file) {
  const cut = cuts.get(file) || newCut();
  if (cut.bounce) {
    try {
      const key = `${cut.a}|${cut.b}`;
      let m = made.get(file);
      if (m?.key !== key) {
        const probe = await openVideo(file);
        const full = probe.duration();
        probe.close();
        const end = Math.min(cut.b || full, cut.a + MAX_BOUNCE);
        m = { key, full, file: await makeBounce(file, cut.a, end) };
        made.set(file, m);
      }
      const clip = await openVideo(m.file);
      clip.setCut({ ...newCut(), rate: cut.rate });
      return Object.assign(clip, { source: file, full: m.full });
    } catch (err) {
      console.warn('Vai e volta', err);
      showToast(tl(err.say || 'fail'), { kind: 'error', duration: 5000 });
      cut.bounce = false;
      cuts.set(file, cut);
    }
  }
  const clip = await openVideo(file);
  const full = clip.duration();
  clip.setCut(fitCut(cut, full));
  return Object.assign(clip, { source: file, full });
}

// oito quadros do vídeo atrás das alças
const strips = new WeakMap();
async function filmstrip(file, cv, full) {
  if (!strips.has(file))
    strips.set(file, (async () => {
      const el = document.createElement('video');
      const url = URL.createObjectURL(file);
      el.muted = true;
      el.preload = 'auto';
      el.src = url;
      await until(el, 'loadeddata', 8000);
      const out = document.createElement('canvas');
      out.width = 640;
      out.height = 96;
      const g = out.getContext('2d');
      for (let i = 0; i < 8 && el.videoWidth; i++) {
        el.currentTime = ((i + 0.5) / 8) * full;
        await until(el, 'seeked', 1500);
        const k = Math.max(80 / el.videoWidth, 96 / el.videoHeight);
        g.save();
        g.beginPath();
        g.rect(i * 80, 0, 80, 96);
        g.clip();
        g.drawImage(el, i * 80 + (80 - el.videoWidth * k) / 2, (96 - el.videoHeight * k) / 2, el.videoWidth * k, el.videoHeight * k);
        g.restore();
      }
      el.removeAttribute('src');
      el.load();
      URL.revokeObjectURL(url);
      return out;
    })().catch(() => null));
  const img = await strips.get(file);
  if (img) cv.getContext('2d').drawImage(img, 0, 0);
}

/**
 * Os controles do vídeo aberto.
 * clip: o que veio de openClipFile. busy() → true com gravação em curso.
 * reopen(file): abre de novo (o vai e volta é outro arquivo). changed(): redesenha.
 */
export function clipControls({ clip, busy, reopen, changed }) {
  const { source: file, full } = clip;
  if (!file || !(full > LEAST * 2)) return [];
  const cut = { ...(cuts.get(file) || newCut()) };
  const lang = getLang() === 'en' ? 'en' : 'pt-BR';
  const num = (v) => (Math.round(v * 10) / 10).toLocaleString(lang);
  const end = () => cut.b || full;
  const keep = () => {
    Object.assign(cut, fitCut(cut, full));
    cuts.set(file, { ...cut });
  };

  const wrap = document.createElement('div');
  wrap.className = 'control clip-trim';
  wrap.dataset.name = tl('cut');
  const name = document.createElement('span');
  name.className = 'control-label';
  const what = document.createElement('span');
  what.textContent = tl('cut');
  const read = document.createElement('output');
  name.append(what, read);
  const bar = document.createElement('div');
  bar.className = 'clip-bar';
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 96;
  const zone = document.createElement('i');
  zone.className = 'clip-zone';
  bar.append(cv, zone);
  const ends = ['a', 'b'].map((k) => {
    const h = document.createElement('button');
    h.type = 'button';
    h.className = 'clip-end is-' + k;
    h.setAttribute('role', 'slider');
    h.setAttribute('aria-label', tl(k === 'a' ? 'from' : 'to'));
    h.setAttribute('aria-valuemin', '0');
    h.setAttribute('aria-valuemax', full.toFixed(1));
    const put = (v) => {
      if (k === 'a') cut.a = Math.min(end() - LEAST, Math.max(0, v));
      else cut.b = Math.max(cut.a + LEAST, Math.min(full, v));
      paint();
      if (!cut.bounce) clip.peek(k === 'a' ? cut.a : Math.max(cut.a, end() - 0.05));
      changed();
    };
    const done = () => {
      keep();
      if (cut.bounce) return reopen(file);
      clip.setCut(cut);
      changed();
    };
    h.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || busy()) return;
      e.preventDefault();
      h.focus({ preventScroll: true });
      h.setPointerCapture(e.pointerId);
      const r = bar.getBoundingClientRect();
      const from = e.clientX;
      const was = k === 'a' ? cut.a : end();
      const go = (ev) => put(was + ((ev.clientX - from) / r.width) * full);
      h.addEventListener('pointermove', go);
      h.addEventListener('lostpointercapture', () => (h.removeEventListener('pointermove', go), done()), { once: true });
    });
    h.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!d || busy()) return;
      e.preventDefault();
      e.stopPropagation();
      put((k === 'a' ? cut.a : end()) + d * (e.shiftKey ? 1 : 0.1));
      clearTimeout(h.wait);
      h.wait = setTimeout(done, 300);
    });
    bar.append(h);
    return h;
  });
  function paint() {
    const [a, b] = [(cut.a / full) * 100, (end() / full) * 100];
    zone.style.left = `${a}%`;
    zone.style.right = `${100 - b}%`;
    ends[0].style.left = `${a}%`;
    ends[1].style.left = `${b}%`;
    ends[0].setAttribute('aria-valuenow', cut.a.toFixed(1));
    ends[1].setAttribute('aria-valuenow', end().toFixed(1));
    read.textContent = tl('secs').replace('{a}', num(cut.a)).replace('{b}', num(end()));
  }
  paint();
  wrap.append(name, bar);
  requestAnimationFrame(() => filmstrip(file, cv, full));

  const speed = createSegmented({
    label: tl('speed'),
    options: RATES.map((r) => ({ value: String(r), label: `${r.toLocaleString(lang)}×` })),
    value: String(cut.rate),
    onChange: (v) => {
      cut.rate = +v;
      keep();
      clip.setCut(cut.bounce ? { ...newCut(), rate: cut.rate } : cut);
      changed(true);
    },
  }).el;
  const back = createToggleSwitch({
    label: tl('bounce'),
    value: cut.bounce,
    onChange: (v) => {
      if (busy()) return changed(true);
      cut.bounce = v;
      keep();
      reopen(file);
    },
  }).el;
  const out = [wrap, speed, back];
  if (cut.bounce && end() - cut.a > MAX_BOUNCE + 0.05) {
    const p = document.createElement('p');
    p.className = 'control-hint';
    p.textContent = tl('long').replace('{n}', MAX_BOUNCE);
    out.push(p);
  }
  return out;
}
