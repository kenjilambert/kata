// Recorte de pessoa: o modelo gratuito de selfie do Google (MediaPipe) roda no
// aparelho. São uns 4 MB, baixados só quando alguém pede. A foto não sai daqui.
import { MASK, toLayer, openMask } from './place.js';

const HOME = '/src/vendor/mediapipe/';
const V = '?v=1.5.0';
const SIDE = 512;
let loading = null;
export function segmenter() {
  loading ||= (async () => {
    const { ImageSegmenter } = await import('../../vendor/mediapipe/vision_bundle.js');
    return ImageSegmenter.createFromOptions(
      { wasmLoaderPath: HOME + 'vision_wasm_internal.js' + V, wasmBinaryPath: HOME + 'vision_wasm_internal.wasm' + V },
      { baseOptions: { modelAssetPath: HOME + 'selfie_segmenter.tflite' + V, delegate: 'CPU' }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false }
    );
  })().catch((err) => {
    loading = null; // sem rede agora: dá pra tentar de novo
    throw err;
  });
  return loading;
}

/** Confiança (0 a 1, de cima pra baixo) em liga/desliga (de baixo pra cima). */
export function maskFrom(conf, w, h) {
  const map = new Uint8Array(MASK * MASK);
  let n = 0;
  for (let j = 0; j < MASK; j++)
    for (let i = 0; i < MASK; i++) {
      const x = Math.min(w - 1, Math.floor(((i + 0.5) / MASK) * w));
      const y = Math.min(h - 1, Math.floor(((j + 0.5) / MASK) * h));
      if (conf[y * w + x] > 0.5) (map[(MASK - 1 - j) * MASK + i] = 255), n++;
    }
  // menos de 1% da foto é engano do modelo, não gente
  return n > MASK * MASK * 0.01 ? map : null;
}
/** img: ImageData da foto esticada num quadrado. null quando não acha ninguém. */
export async function findPerson(img) {
  const seg = await segmenter();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d').putImageData(img, 0, 0);
  const res = seg.segment(c);
  try {
    const m = res.confidenceMasks.at(-1);
    return maskFrom(m.getAsFloat32Array(), m.width, m.height);
  } finally {
    res.close();
  }
}
/** A máscara da camada vista do quadro, pra virar área marcada. */
export function maskToFrame(map, l, ratio, aspect) {
  const own = l.mk ? openMask(l.mk) : null;
  const out = new Uint8Array(MASK * MASK);
  for (let j = 0; j < MASK; j++)
    for (let i = 0; i < MASK; i++) {
      const [u, v] = toLayer(l, [(i + 0.5) / MASK, 1 - (j + 0.5) / MASK], ratio, aspect);
      const a = Math.floor(u * MASK);
      const b = Math.floor(v * MASK);
      if (a < 0 || b < 0 || a >= MASK || b >= MASK) continue;
      const o = b * MASK + a;
      if (map[o] > 127 && (!own || own[o])) out[j * MASK + i] = 255;
    }
  return out;
}
export { SIDE };
