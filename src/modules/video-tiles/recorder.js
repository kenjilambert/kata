// Gravação de um canvas em arquivo de vídeo, com ou sem som: a mesma no Som e
// no Espelho. Tenta MP4 (abre em qualquer lugar) e cai pra WebM no navegador
// que não grava MP4. O tipo do arquivo é o que o gravador REALMENTE usou.
import { steadyRecorder } from '../../core/film.js';

const BITS = 10_000_000; // o padrão do navegador (~2,5 Mb/s) borra as bordas das formas em 1080p

// H.264 do maior nível pro menor: 1080p pede o 4.0 (28); 1E é o último recurso
const AVC = ['avc1.640028', 'avc1.4D0028', 'avc1.42E028', 'avc1.42E01E'];

function pickMimeType(withAudio) {
  const list = withAudio
    ? [...AVC.map((c) => `video/mp4;codecs="${c},mp4a.40.2"`), 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"']
    : [...AVC.map((c) => `video/mp4;codecs="${c}"`), 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8'];
  return [...list, 'video/webm', 'video/mp4'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
}

export const videoExt = (blob) => (blob.type.includes('mp4') ? 'mp4' : 'webm');

// tamanho par mais perto do canvas de agora (H.264 exige par)
export const evenSize = (canvas) => [canvas.width, canvas.height].map((v) => Math.max(2, Math.round(v / 2) * 2));

/**
 * Começa já. `done` termina com o arquivo (ou null se foi cancelado) não
 * importa quem parou: o botão, o fim da música ou um erro do gravador.
 * A trilha de som é de quem chama e continua viva pra próxima gravação.
 */
export function recordCanvas(canvas, audioTrack = null) {
  const picture = canvas.captureStream(30).getVideoTracks()[0];
  const chunks = [];
  let discard = false;
  try {
    const mimeType = pickMimeType(Boolean(audioTrack));
    const rec = steadyRecorder(canvas, { live: true, sound: audioTrack }) || new MediaRecorder(new MediaStream(audioTrack ? [picture, audioTrack] : [picture]), {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: BITS,
      audioBitsPerSecond: 192_000,
    });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((resolve) => {
      rec.onstop = () => {
        picture.stop(); // senão a captura continua copiando o canvas
        const type = (rec.mimeType || mimeType || 'video/webm').split(';')[0];
        resolve(discard || !chunks.length ? null : new Blob(chunks, { type }));
      };
    });
    rec.start(1000);
    return {
      done,
      stop(cancel = false) {
        if (rec.state !== 'inactive') {
          discard = cancel;
          rec.stop();
        }
        return done;
      },
    };
  } catch (err) {
    picture.stop();
    throw err;
  }
}
