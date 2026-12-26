// GIF de qualquer aba: lê os quadros de um canvas e monta o arquivo num worker.
import { sizeFor } from './exportSize.js';

export const GIF_FPS = 100 / 6; // o GIF conta em centésimos: 6 por quadro
const DELAY = 6;
const LONG = 480;
const MAX_SECONDS = 8;
const HEAVY = 10e6;

function encode(data) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./gif.worker.js', import.meta.url), { type: 'module' });
    const end = (fn, v) => (w.terminate(), fn(v));
    w.onmessage = (e) => end(resolve, e.data);
    w.onerror = (e) => end(reject, new Error(e.message || 'gif'));
    w.postMessage(data, data.frames);
  });
}

function sampler(ratio, long = LONG) {
  const [width, height] = sizeFor(ratio, long);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d', { willReadFrequently: true });
  const frames = [];
  return {
    // sem fundo o GIF sairia preto: ele não guarda meia transparência
    take(source, background) {
      g.fillStyle = background;
      g.fillRect(0, 0, width, height);
      g.drawImage(source, 0, 0, width, height);
      frames.push(g.getImageData(0, 0, width, height).data.buffer);
    },
    // o que passou do fim entra por cima do começo, sumindo aos poucos
    fuse(n, over) {
      for (let i = 0; i < over; i++) {
        const a = new Uint8ClampedArray(frames[i]);
        const b = new Uint8ClampedArray(frames[n + i]);
        const k = 1 - (i + 1) / (over + 1);
        for (let j = 0; j < a.length; j++) a[j] += (b[j] - a[j]) * k;
      }
      frames.length = n;
    },
    // granulado quase não comprime: passou do limite, sai com metade dos quadros
    async done(background) {
      const spare = frames.filter((_, i) => i % 2 === 0).map((b) => b.slice(0));
      const blob = await encode({ width, height, frames, delayCs: DELAY, background });
      return blob.size < HEAVY ? blob : encode({ width, height, frames: spare, delayCs: DELAY * 2, background });
    },
  };
}

/** Quadro a quadro: `frame(p)` devolve o canvas em p (0..1 da volta). */
export async function gifOfLoop({ frame, seconds, ratio, background = '#0a0a0a', onTime }) {
  const s = sampler(ratio);
  const n = Math.max(2, Math.round(Math.min(MAX_SECONDS, seconds) * GIF_FPS));
  for (let i = 0; i < n; i++) {
    s.take(await frame(i / n), background);
    if (i % 6 === 5) {
      onTime?.(i / n);
      await new Promise((r) => setTimeout(r));
    }
  }
  onTime?.(1);
  return s.done(background);
}

/** O que está passando na tela agora, por `seconds`. */
export async function gifOfScreen({ canvas, seconds, ratio, background = '#0a0a0a', fade = 0, onTime }) {
  const s = sampler(ratio || canvas().width / canvas().height);
  const total = Math.min(MAX_SECONDS, seconds);
  const n = Math.max(2, Math.round(total * GIF_FPS));
  const over = Math.min(Math.round(fade * GIF_FPS), Math.floor(n / 2)); // quadros a mais, pra fundir com o começo
  const t0 = performance.now();
  for (let i = 0; i < n + over; i++) {
    // o quadro é lido logo depois de desenhado: o WebGL apaga o dele em seguida
    do {
      await new Promise((r) => requestAnimationFrame(r));
    } while (performance.now() - t0 < (i * 1000) / GIF_FPS);
    const c = canvas();
    if (!c?.isConnected) throw Object.assign(new Error('saiu da aba'), { quiet: true });
    s.take(c, background);
    onTime?.(i / (n + over));
  }
  if (over) s.fuse(n, over);
  onTime?.(1);
  return s.done(background);
}

