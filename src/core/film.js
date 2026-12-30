// Vídeo em ritmo fixo. O gravador do navegador filma a tela em tempo real: os
// quadros saem a intervalos tortos, e no After Effects ou no Premiere o vídeo
// treme ou perde o compasso. Aqui cada quadro entra no seu lugar exato, 24, 30 ou
// 60 por segundo (exportSize.js), e o MP4 é montado aqui mesmo.
//
// steadyRecorder(canvas) devolve algo com a mesma cara do MediaRecorder, ou
// null se este navegador não monta MP4 (aí quem chama usa o do navegador).
import { hooks } from './desktop.js';
import { zipFiles } from './zip.js';
import { getVideoFps } from './exportSize.js';

const CODECS = ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.4d002a', 'avc1.42e02a'];
const BOXES = [[1920, 1080], [1080, 1920], [1920, 1920], [2560, 2560]];
let aac = false; // dá pra gravar som em AAC?
const ok = []; // [codec, largura, altura] que a máquina aceita

(async () => {
  if (typeof VideoEncoder === 'undefined' || typeof document === 'undefined') return;
  // no Safari o codificador aceita os quadros e empaca: lá grava o do navegador
  if ('GestureEvent' in window) return;
  const hear = typeof AudioEncoder !== 'undefined' && typeof MediaStreamTrackProcessor !== 'undefined';
  aac = hear && !!(await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }).catch(() => null))?.supported;
  for (const [width, height] of BOXES) {
    for (const codec of CODECS) {
      const yes = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate: 16e6, framerate: 60, avc: { format: 'avc' } }).catch(() => null);
      if (yes?.supported) {
        ok.push([codec, width, height]);
        break;
      }
    }
  }
})();

const PRIM = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 };
const TRANS = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13 };
const MATRIX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };

const u8 = (n) => [n & 255];
const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const str = (s) => [...s].map((c) => c.charCodeAt(0));
const box = (type, ...parts) => {
  const body = parts.flat();
  return [...u32(body.length + 8), ...str(type), ...body];
};
const zeros = (n) => new Array(n).fill(0);
const UNIT = [...u32(65536), ...zeros(12), ...u32(65536), ...zeros(12), ...u32(1073741824)]; // sem giro nem escala

// a trilha de som: AAC, 1024 amostras por pedaço
function soundTrak({ rate, channels, asc, samples }, at) {
  const ticks = samples.length * 1024;
  const long = Math.round((ticks * 1000) / rate);
  const tag = (id, ...parts) => {
    const body = parts.flat();
    return [id, body.length, ...body];
  };
  const esds = box('esds', u32(0), tag(3, u16(2), u8(0), tag(4, u8(0x40), u8(0x15), zeros(3), u32(192000), u32(192000), tag(5, [...asc])), tag(6, u8(2))));
  return box(
    'trak',
    box('tkhd', u32(3), zeros(8), u32(2), zeros(4), u32(long), zeros(12), u16(256), zeros(2), UNIT, zeros(8)),
    box(
      'mdia',
      box('mdhd', zeros(12), u32(rate), u32(ticks), u16(0x55c4), u16(0)),
      box('hdlr', zeros(8), str('soun'), zeros(12), str('Kata'), u8(0)),
      box(
        'minf',
        box('smhd', zeros(8)),
        box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))),
        box(
          'stbl',
          box('stsd', u32(0), u32(1), box('mp4a', zeros(6), u16(1), zeros(8), u16(channels), u16(16), zeros(4), u16(rate), u16(0), esds)),
          box('stts', u32(0), u32(1), u32(samples.length), u32(1024)),
          box('stsc', u32(0), u32(1), u32(1), u32(samples.length), u32(1)),
          box('stsz', u32(0), u32(0), u32(samples.length), samples.flatMap((s) => u32(s.length))),
          box('stco', u32(0), u32(1), u32(at))
        )
      )
    )
  );
}

/**
 * samples: { data, key, at } na ordem em que saíram; at é o lugar do quadro.
 * sound: { rate, channels, asc, samples } ou nada.
 */
export function mp4({ width, height, fps, avcC, color, samples, sound = null }) {
  const n = samples.length;
  const tick = 1000; // unidades por quadro
  const scale = fps * tick;
  const long = Math.round((n * 1000) / fps); // em milésimos
  // quadros fora de ordem (o codificador do iPhone pode adiantar algum)
  const off = samples.map((s, i) => s.at - i);
  const lead = Math.max(0, ...off.map((v) => -v));
  const mixed = off.some((v) => v);
  const each = (list, f) => list.flatMap(f);
  const nclx = color && MATRIX[color.matrix] !== undefined ? box('colr', str('nclx'), u16(PRIM[color.primaries] || 1), u16(TRANS[color.transfer] || 1), u16(MATRIX[color.matrix]), u8(color.fullRange ? 128 : 0)) : [];
  const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), u16(65535), box('avcC', [...avcC]), nclx);
  const head = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const size = samples.reduce((a, s) => a + s.data.length, 0);
  const total = size + (sound ? sound.samples.reduce((a, s) => a + s.length, 0) : 0);
  const moov = (at) =>
    box(
      'moov',
      box('mvhd', zeros(12), u32(1000), u32(long), u32(65536), u16(256), zeros(10), UNIT, zeros(24), u32(3)),
      box(
        'trak',
        box('tkhd', u32(3), zeros(8), u32(1), zeros(4), u32(long), zeros(16), UNIT, u32(width * 65536), u32(height * 65536)),
        mixed ? box('edts', box('elst', u32(0), u32(1), u32(long), u32(lead * tick), u32(65536))) : [],
        box(
          'mdia',
          box('mdhd', zeros(12), u32(scale), u32(n * tick), u16(0x55c4), u16(0)),
          box('hdlr', zeros(8), str('vide'), zeros(12), str('Kata'), u8(0)),
          box(
            'minf',
            box('vmhd', u32(1), zeros(8)),
            box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))),
            box(
              'stbl',
              box('stsd', u32(0), u32(1), avc1),
              box('stts', u32(0), u32(1), u32(n), u32(tick)),
              mixed ? box('ctts', u32(0), u32(n), each(off, (v) => [...u32(1), ...u32((v + lead) * tick)])) : [],
              box('stss', u32(0), u32(samples.filter((s) => s.key).length), each(samples, (s, i) => (s.key ? u32(i + 1) : []))),
              box('stsc', u32(0), u32(1), u32(1), u32(n), u32(1)),
              box('stsz', u32(0), u32(0), u32(n), each(samples, (s) => u32(s.data.length))),
              box('stco', u32(0), u32(1), u32(at))
            )
          )
        )
      ),
      sound ? soundTrak(sound, at + size) : []
    );
  // o índice vem antes da imagem: o vídeo começa a tocar sem baixar inteiro
  const start = head.length + moov(0).length + 8;
  return new Blob([Uint8Array.from([...head, ...moov(start), ...u32(total + 8), ...str('mdat')]), ...samples.map((s) => s.data), ...(sound?.samples || [])], { type: 'video/mp4' });
}

// lê a trilha de som e devolve AAC. on(): agora é pra guardar?
function soundTap(track, on, fail) {
  const samples = [];
  let info = null;
  let asc = null;
  let at = 0;
  const enc = new AudioEncoder({
    output(chunk, meta) {
      if (meta?.decoderConfig?.description) asc = bytes(meta.decoderConfig.description);
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push(data);
    },
    error: fail,
  });
  const own = track.clone(); // parar a leitura não pode calar a trilha de quem chamou
  const reader = new MediaStreamTrackProcessor({ track: own }).readable.getReader();
  (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      try {
        if (!on()) continue;
        if (!info) {
          info = { rate: value.sampleRate, channels: Math.min(2, value.numberOfChannels) };
          enc.configure({ codec: 'mp4a.40.2', sampleRate: info.rate, numberOfChannels: value.numberOfChannels, bitrate: 192000 });
        }
        // emendado um no outro: a pausa não deixa buraco
        const n = value.numberOfFrames;
        const c = value.numberOfChannels;
        const pcm = new Float32Array(n * c);
        for (let i = 0; i < c; i++) value.copyTo(pcm.subarray(i * n, (i + 1) * n), { planeIndex: i, format: 'f32-planar' });
        const next = new AudioData({ format: 'f32-planar', sampleRate: info.rate, numberOfFrames: n, numberOfChannels: c, timestamp: Math.round((at * 1e6) / info.rate), data: pcm });
        at += n;
        enc.encode(next);
        next.close();
      } finally {
        value.close();
      }
    }
  })().catch(fail);
  return {
    async end() {
      await reader.cancel().catch(() => {});
      own.stop();
      if (enc.state === 'configured') await enc.flush();
      if (enc.state !== 'closed') enc.close();
      return info && asc && samples.length ? { ...info, asc, samples } : null;
    },
  };
}
const bytes = (d) => new Uint8Array(d.buffer || d, d.byteOffset || 0, d.byteLength);

// quem mostra o andamento: a gravação de agora e quantos segundos ela vai ter
let current = null;
let totalOf = null;
export const setFilmTotal = (f) => (totalOf = f);
/** 0 a 1 da volta que está sendo gravada, ou null (gravação sem fim marcado). */
export function filmPart() {
  if (!current || current.state !== 'recording') return null;
  let n = 0;
  try { n = totalOf?.() || 0; } catch { n = 0; }
  return n ? Math.min(1, current.count() / n) : null;
}

let wanted = null; // a próxima gravação sai em PNGs: { fps, name, onFrame }
export const filmFrames = (o) => (wanted = o);

// A mesma cara do gravador, mas cada quadro vira um PNG transparente e o
// arquivo é um .zip com todos. O relógio também é o do vídeo.
function frameRecorder(canvas, { fps, name, onFrame }) {
  const begin = performance.now();
  const files = [];
  let next = 0;
  let open = 0; // PNGs ainda sendo escritos
  let failed = null;
  const track = {
    kind: 'video',
    stop() {},
    requestFrame() {
      if (rec.state !== 'recording') return;
      const i = next++;
      open++;
      // toBlob copia a imagem na hora: o próximo quadro pode ser desenhado
      canvas.toBlob((blob) => {
        open--;
        if (blob) files[i] = { name: `${name}_${String(i).padStart(4, '0')}.png`, blob };
        else failed = new Error('quadro vazio');
      }, 'image/png');
      onFrame?.(next);
    },
  };
  const rec = {
    state: 'inactive',
    mimeType: 'application/zip',
    steady: true,
    fps,
    stream: { getTracks: () => [track], getVideoTracks: () => [track] },
    ondataavailable: null,
    onstop: null,
    onerror: null,
    now: () => begin + (next * 1000) / fps + (next ? 1e-3 : 0),
    count: () => next / fps,
    get busy() {
      return open > 3;
    },
    addEventListener: (name, fn) => name === 'start' && queueMicrotask(fn),
    start: () => void (rec.state = 'recording'),
    pause: () => void (rec.state = 'paused'),
    resume: () => void (rec.state = 'recording'),
    async stop() {
      if (rec.state === 'inactive') return;
      rec.state = 'inactive';
      onFrame?.(0);
      try {
        while (open) await new Promise((r) => setTimeout(r, 20));
        if (failed) throw failed;
        rec.ondataavailable?.({ data: await zipFiles(files) });
      } catch (err) {
        console.error(err);
        rec.onerror?.({ error: err });
      }
      rec.onstop?.();
    },
  };
  return rec;
}

/**
 * live: false → quem chama desenha e pede cada quadro (requestFrame); o
 *   relógio é o do vídeo (now()), então a volta fecha exata mesmo se o
 *   computador engasgar.
 * live: true → filma a tela sozinho, no tempo de verdade, até stop().
 * pull: true → no tempo de verdade, mas quem chama avisa cada desenho.
 * sound: a trilha de áudio que vai junto (só com o relógio de verdade).
 */
export function steadyRecorder(canvas, { live = false, pull = false, sound = null, bits = 16e6, web = false } = {}) {
  if (wanted) {
    const o = wanted;
    wanted = null;
    return frameRecorder(canvas, o);
  }
  live ||= pull;
  const own = !web && hooks.film?.(canvas, { live, pull, sound });
  if (own) return own;
  if (sound && (!aac || !live)) return null;
  const { width, height } = canvas;
  const fit = ok.find(([, w, h]) => width <= w && height <= h);
  if (!fit || width % 2 || height % 2) return null;
  const fps = live && !pull ? Math.min(30, getVideoFps()) : getVideoFps();
  const voice = sound ? soundTap(sound, () => rec.state === 'recording' && !pausedAt, (err) => giveUp(err)) : null;
  const begin = performance.now();
  const samples = [];
  let next = 0; // o lugar do próximo quadro
  let setup = null;
  let failed = null;
  let raf = 0;
  let pausedAt = 0;
  let t0 = 0;
  let alive = performance.now(); // a última vez que o codificador andou
  // empacou: desiste, e daqui em diante quem grava é o gravador do navegador
  let spare = null; // ao vivo, ele assume no meio e a gravação não se perde
  const giveUp = (err) => {
    if (failed) return;
    failed = err || new Error('o codificador de vídeo parou');
    ok.length = 0;
    if (rec.state === 'inactive') return;
    if (!live) return void rec.stop();
    cancelAnimationFrame(raf);
    try {
      const type = (sound ? ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/webm'] : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm']).find((m) => MediaRecorder.isTypeSupported(m));
      const stream = canvas.captureStream(30);
      if (sound) stream.addTrack(sound);
      spare = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bits });
      rec.mimeType = spare.mimeType;
      spare.ondataavailable = (e) => rec.ondataavailable?.(e);
      spare.start();
    } catch {
      rec.stop();
    }
  };
  const enc = new VideoEncoder({
    output(chunk, meta) {
      alive = performance.now();
      if (meta?.decoderConfig?.description) setup = meta.decoderConfig;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === 'key', at: Math.round((chunk.timestamp * fps) / 1e6) });
    },
    error: giveUp,
  });
  try {
    enc.configure({ codec: fit[0], width, height, bitrate: bits, framerate: fps, avc: { format: 'avc' } });
  } catch {
    return null;
  }
  const put = () => {
    if (enc.state !== 'configured' || rec.state !== 'recording') return;
    const f = new VideoFrame(canvas, { timestamp: Math.round((next * 1e6) / fps), duration: Math.round(1e6 / fps), alpha: 'discard' });
    enc.encode(f, { keyFrame: next % fps === 0 });
    f.close();
    next++;
  };
  // ao vivo: preenche os lugares até agora, sem deixar buraco
  const roll = () => {
    if (rec.state === 'inactive' || failed) return;
    if (!pull) raf = requestAnimationFrame(roll);
    if (pausedAt) return;
    if (enc.encodeQueueSize <= fps) alive = performance.now();
    else return void (performance.now() - alive > 5000 && giveUp());
    const due = Math.floor(((performance.now() - t0) * fps) / 1000) + 1;
    // aba escondida ou máquina parada: não enche o arquivo de quadro parado
    // (com som não pula: a imagem sairia do compasso)
    if (!sound && !pull && due - next > fps) return void (t0 = performance.now() - (next * 1000) / fps);
    while (next < due && enc.encodeQueueSize <= fps) put();
  };
  const track = { kind: 'video', requestFrame: () => (pull ? roll() : !live && put()), stop() {} };
  const rec = {
    state: 'inactive',
    mimeType: 'video/mp4',
    steady: true,
    fps,
    stream: { getTracks: () => [track], getVideoTracks: () => [track] },
    ondataavailable: null,
    onstop: null,
    onerror: null,
    /** O relógio do vídeo, na mesma régua do performance.now(). */
    now: () => (live ? performance.now() : begin + (next * 1000) / fps + (next ? 1e-3 : 0)),
    count: () => next / fps,
    get busy() {
      if (live) return false;
      const full = enc.encodeQueueSize > 12;
      if (!full) alive = performance.now();
      else if (performance.now() - alive > 5000) giveUp();
      return full;
    },
    // quem espera o gravador acordar: este já começa pronto
    addEventListener: (name, fn) => name === 'start' && queueMicrotask(fn),
    start() {
      rec.state = 'recording';
      t0 = performance.now();
      if (live && !pull) roll();
    },
    pause() {
      if (!live || rec.state !== 'recording') return;
      pausedAt = performance.now();
      rec.state = 'paused';
      if (spare?.state === 'recording') spare.pause();
    },
    resume() {
      if (rec.state !== 'paused') return;
      t0 += performance.now() - pausedAt;
      pausedAt = 0;
      rec.state = 'recording';
      if (spare?.state === 'paused') spare.resume();
    },
    async stop() {
      if (rec.state === 'inactive') return;
      rec.state = 'inactive';
      cancelAnimationFrame(raf);
      if (spare) {
        if (enc.state !== 'closed') enc.close();
        spare.onstop = () => rec.onstop?.();
        return spare.stop();
      }
      let heard = null;
      try {
        heard = voice && (await voice.end());
        if (enc.state === 'configured' && !failed) await Promise.race([enc.flush(), new Promise((_, no) => setTimeout(no, 15000, new Error('o codificador de vídeo parou')))]);
      } catch (err) {
        failed = failed || err;
        ok.length = 0;
      }
      if (enc.state !== 'closed') enc.close();
      if (!failed && setup && samples.length) {
        const avcC = bytes(setup.description);
        rec.ondataavailable?.({ data: mp4({ width, height, fps, avcC, color: setup.colorSpace, samples, sound: heard }) });
      } else if (failed) {
        console.error(failed);
        rec.onerror?.({ error: failed });
      }
      rec.onstop?.();
    },
  };
  if (!live) current = rec;
  return rec;
}

/** O relógio que vale pra gravação: o do vídeo, se tiver. */
export const recNow = (rec) => rec?.now?.() ?? performance.now();
