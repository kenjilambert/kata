// Dados que viram imagem: um áudio, um arquivo qualquer ou um texto lido como
// se fosse foto (databending). Vira uma tabela de 256 x 512:
//   em cima: R = os bytes como estão, G = a onda do som, B = o volume
//   embaixo: R = o espectro (tempo em x, do grave ao agudo de baixo pra cima)
const SIDE = 256;
const N = SIDE * SIDE;
export const DATA_TEXT = 'Kata';
export const MAX_DATA = 200;
export const cleanData = (s) => (typeof s === 'string' ? s.slice(0, MAX_DATA) : '');
export function dataKey(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return `data:${(h >>> 0).toString(36)}:${text.length}`;
}
const lerpAt = (a, i) => {
  const k = Math.floor(i);
  return a[k % a.length] + (a[(k + 1) % a.length] - a[k % a.length]) * (i - k);
};
/** Cada letra é um número: o mesmo texto dá sempre a mesma arte. */
export function textData(text) {
  const b = new TextEncoder().encode(text || DATA_TEXT);
  const seed = b.reduce((s, v) => (s * 31 + v) >>> 0, 7);
  const mix = (v, turn) => (Math.imul((v + 1) * (turn * 2 + 1), 2654435761 ^ seed) >>> 24) & 255;
  const raw = new Uint8Array(N).map((_, i) => mix(b[i % b.length] + (i % b.length) * 7, Math.floor(i / b.length)));
  const wave = new Uint8Array(N).map((_, i) => lerpAt(raw, i / 14));
  const loud = new Uint8Array(N).map((_, i) => lerpAt(raw, i / 190));
  const spec = new Uint8Array(N);
  for (let x = 0; x < SIDE; x++) for (let y = 0; y < SIDE; y++) {
    const v = lerpAt(raw, (x / SIDE) * b.length * 4) / 255;
    spec[y * SIDE + x] = 255 * Math.max(0, 1 - Math.abs(y / SIDE - v) * 5) ** 1.5;
  }
  return { raw, wave, loud, spec };
}
// a transformada rápida de Fourier, no lugar
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const [c, s] = [Math.cos(a * k), Math.sin(a * k)];
      const [p, q] = [i + k, i + k + len / 2];
      const [x, y] = [re[q] * c - im[q] * s, re[q] * s + im[q] * c];
      (re[q] = re[p] - x), (im[q] = im[p] - y), (re[p] += x), (im[p] += y);
    }
  }
}
/** O som já decodificado (uma lista de -1 a 1) e os bytes do arquivo. */
export function soundData(bytes, pcm, rate) {
  const raw = bytesOf(bytes);
  const hop = pcm.length / N;
  const loud = new Uint8Array(N);
  let top = 1e-4;
  const peak = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const a = Math.floor((i * pcm.length) / 1024);
    const e = Math.max(a + 1, Math.floor(((i + 1) * pcm.length) / 1024));
    let s = 0;
    for (let k = a; k < e; k++) s += pcm[k] * pcm[k];
    peak[i] = Math.sqrt(s / (e - a));
    top = Math.max(top, peak[i]);
  }
  for (let i = 0; i < N; i++) loud[i] = 255 * Math.min(1, lerpAt(peak, (i / N) * 1024) / top);
  // a onda sai do trecho mais forte, em três segundos ou no que tiver
  const step = Math.max(1, Math.min(hop, rate / 11025));
  const loudest = peak.indexOf(top);
  const from = Math.max(0, Math.min(pcm.length - N * step, (loudest * pcm.length) / 1024 - (N * step) / 2));
  let max = 1e-4;
  for (let i = 0; i < N; i++) max = Math.max(max, Math.abs(pcm[Math.floor(from + i * step) % pcm.length] || 0));
  const wave = new Uint8Array(N).map((_, i) => 127.5 + (127 * (pcm[Math.floor(from + i * step) % pcm.length] || 0)) / max);
  const spec = new Uint8Array(N);
  const F = 1024;
  const re = new Float32Array(F);
  const im = new Float32Array(F);
  const all = new Float32Array(N);
  let hi = 1e-6;
  for (let x = 0; x < SIDE; x++) {
    const at = Math.floor((x / SIDE) * Math.max(0, pcm.length - F));
    for (let i = 0; i < F; i++) (re[i] = (pcm[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / F))), (im[i] = 0);
    fft(re, im);
    for (let y = 0; y < SIDE; y++) {
      const f = Math.min(F / 2 - 1, 2 * 2 ** ((y / SIDE) * 7.6));
      const k = Math.floor(f);
      const v = Math.hypot(re[k], im[k]) + (Math.hypot(re[k + 1], im[k + 1]) - Math.hypot(re[k], im[k])) * (f - k);
      all[y * SIDE + x] = Math.log1p(v * 6) * (0.6 + (0.8 * y) / SIDE);
      hi = Math.max(hi, all[y * SIDE + x]);
    }
  }
  for (let i = 0; i < N; i++) spec[i] = 255 * Math.min(1, (all[i] / hi) * 1.1);
  return { raw, wave, loud, spec };
}
const bytesOf = (b) => {
  const from = b.length > N * 3 ? Math.floor((b.length - N) / 2) : 0;
  return new Uint8Array(N).map((_, i) => b[(from + i) % b.length]);
};
/** Um arquivo que não é som: a onda e o volume saem dos próprios bytes. */
export function fileData(b) {
  const raw = bytesOf(b);
  const wave = new Uint8Array(N).map((_, i) => lerpAt(raw, i / 8));
  const loud = new Uint8Array(N).map((_, i) => lerpAt(raw, i / 150));
  // quantas vezes cada valor aparece em cada pedaço: a impressão digital do arquivo
  const spec = new Uint8Array(N);
  for (let x = 0; x < SIDE; x++) {
    const a = Math.floor((x * b.length) / SIDE);
    const e = Math.max(a + 1, Math.min(b.length, a + Math.max(256, Math.floor(b.length / SIDE))));
    const c = new Float32Array(SIDE);
    for (let i = a; i < e; i++) c[b[i]]++;
    const m = Math.max(...c);
    for (let y = 0; y < SIDE; y++) spec[y * SIDE + x] = 255 * Math.sqrt(c[y] / m);
  }
  return { raw, wave, loud, spec };
}
export function dataCanvas({ raw, wave, loud, spec }) {
  const c = document.createElement('canvas');
  c.width = SIDE;
  c.height = SIDE * 2;
  const x = c.getContext('2d');
  const d = x.createImageData(SIDE, SIDE * 2);
  for (let i = 0; i < N; i++) {
    d.data.set([raw[i], wave[i], loud[i], 255], i * 4);
    d.data.set([spec[(SIDE - 1 - Math.floor(i / SIDE)) * SIDE + (i % SIDE)], 0, 0, 255], (N + i) * 4);
  }
  x.putImageData(d, 0, 0);
  return c;
}
/** Lê o arquivo da pessoa. Tudo no aparelho: nada sobe pra lugar nenhum. */
export async function readData(file) {
  const buf = await file.arrayBuffer();
  if (!buf.byteLength) throw new Error('vazio');
  const bytes = new Uint8Array(buf.slice(0));
  if (/^(audio|video)\//.test(file.type) || /\.(mp3|wav|ogg|m4a|aac|flac|opus|aiff?)$/i.test(file.name || '')) {
    try {
      const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const a = await new Ctx(1, 1, 22050).decodeAudioData(buf);
      const pcm = Float32Array.from(a.getChannelData(0));
      for (let c = 1; c < a.numberOfChannels; c++) a.getChannelData(c).forEach((v, i) => (pcm[i] += v));
      if (pcm.length > 64) return { ...soundData(bytes, pcm, a.sampleRate), sound: true };
    } catch (err) {
      console.warn('Studio: o som não abriu, lendo os bytes', err);
    }
  }
  return fileData(bytes);
}
