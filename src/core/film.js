// Vídeo em ritmo fixo. O gravador do navegador filma a tela em tempo real: os
// quadros saem a intervalos tortos, e no After Effects ou no Premiere o vídeo
// treme ou perde o compasso. Aqui cada quadro entra no seu lugar exato, 60 por
// segundo, e o MP4 é montado aqui mesmo.
//
// steadyRecorder(canvas) devolve algo com a mesma cara do MediaRecorder, ou
// null se este navegador não monta MP4 (aí quem chama usa o do navegador).
const CODECS = ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.4d002a', 'avc1.42e02a'];
const BOXES = [[1920, 1080], [1080, 1920], [1920, 1920], [2560, 2560]];
const ok = []; // [codec, largura, altura] que a máquina aceita

(async () => {
  if (typeof VideoEncoder === 'undefined' || typeof document === 'undefined') return;
  // no Safari o codificador aceita os quadros e empaca: lá grava o do navegador
  if ('GestureEvent' in window) return;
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

/** samples: { data, key, at } na ordem em que saíram; at é o lugar do quadro. */
export function mp4({ width, height, fps, avcC, color, samples }) {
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
  const moov = (at) =>
    box(
      'moov',
      box('mvhd', zeros(12), u32(1000), u32(long), u32(65536), u16(256), zeros(10), UNIT, zeros(24), u32(2)),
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
      )
    );
  // o índice vem antes da imagem: o vídeo começa a tocar sem baixar inteiro
  const start = head.length + moov(0).length + 8;
  const size = samples.reduce((a, s) => a + s.data.length, 0);
  return new Blob([Uint8Array.from([...head, ...moov(start), ...u32(size + 8), ...str('mdat')]), ...samples.map((s) => s.data)], { type: 'video/mp4' });
}

/**
 * live: false → quem chama desenha e pede cada quadro (requestFrame); o
 *   relógio é o do vídeo (now()), então a volta fecha exata mesmo se o
 *   computador engasgar.
 * live: true → filma a tela sozinho, no tempo de verdade, até stop().
 */
export function steadyRecorder(canvas, { live = false, bits = 16e6 } = {}) {
  const { width, height } = canvas;
  const fit = ok.find(([, w, h]) => width <= w && height <= h);
  if (!fit || width % 2 || height % 2) return null;
  const fps = live ? 30 : 60;
  const begin = performance.now();
  const samples = [];
  let next = 0; // o lugar do próximo quadro
  let setup = null;
  let failed = null;
  let raf = 0;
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
      const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      spare = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: bits });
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
    raf = requestAnimationFrame(roll);
    if (enc.encodeQueueSize <= fps) alive = performance.now();
    else return void (performance.now() - alive > 5000 && giveUp());
    const due = Math.floor(((performance.now() - t0) * fps) / 1000) + 1;
    // aba escondida ou máquina parada: não enche o arquivo de quadro parado
    if (due - next > fps) return void (t0 = performance.now() - (next * 1000) / fps);
    while (next < due) put();
  };
  const track = { kind: 'video', requestFrame: () => !live && put(), stop() {} };
  const rec = {
    state: 'inactive',
    mimeType: 'video/mp4',
    steady: true,
    stream: { getTracks: () => [track], getVideoTracks: () => [track] },
    ondataavailable: null,
    onstop: null,
    onerror: null,
    /** O relógio do vídeo, na mesma régua do performance.now(). */
    now: () => (live ? performance.now() : begin + (next * 1000) / fps + (next ? 1e-3 : 0)),
    count: () => next / fps,
    get busy() {
      const full = enc.encodeQueueSize > 12;
      if (!full) alive = performance.now();
      else if (performance.now() - alive > 5000) giveUp();
      return full;
    },
    start() {
      rec.state = 'recording';
      t0 = performance.now();
      if (live) roll();
    },
    pause() {},
    resume() {},
    async stop() {
      if (rec.state === 'inactive') return;
      rec.state = 'inactive';
      cancelAnimationFrame(raf);
      if (spare) {
        if (enc.state !== 'closed') enc.close();
        spare.onstop = () => rec.onstop?.();
        return spare.stop();
      }
      try {
        if (enc.state === 'configured' && !failed) await Promise.race([enc.flush(), new Promise((_, no) => setTimeout(no, 15000, new Error('o codificador de vídeo parou')))]);
      } catch (err) {
        failed = failed || err;
        ok.length = 0;
      }
      if (enc.state !== 'closed') enc.close();
      if (!failed && setup && samples.length) {
        const avcC = new Uint8Array(setup.description.buffer || setup.description, setup.description.byteOffset || 0, setup.description.byteLength);
        rec.ondataavailable?.({ data: mp4({ width, height, fps, avcC, color: setup.colorSpace, samples }) });
      } else if (failed) {
        console.error(failed);
        rec.onerror?.({ error: failed });
      }
      rec.onstop?.();
    },
  };
  return rec;
}

/** O relógio que vale pra gravação: o do vídeo, se tiver. */
export const recNow = (rec) => rec?.now?.() ?? performance.now();
