// Campo de luz: um quadro contínuo, sem quadradinho. Cada ponto faz a sua conta e
// a cor sai de uma rampa do tema. Serve pra brilho, desfoque e degradê liso.
import { blend } from './mix.js';
import { clamp } from './signal.js';

const ramps = new Map();
/** 256 cores entre as da lista, prontas pra copiar. */
export function rampOf(colors) {
  const key = colors.join();
  if (ramps.has(key)) return ramps.get(key);
  const out = new Float32Array(257 * 3);
  const n = colors.length;
  for (let i = 0; i <= 256; i++) {
    const q = (i / 256) * (n - 1);
    const j = Math.min(n - 2, Math.floor(q));
    const c = n < 2 ? colors[0] : blend(colors[j], colors[j + 1], q - j);
    for (let e = 0; e < 3; e++) out[i * 3 + e] = parseInt(c.slice(1 + e * 2, 3 + e * 2), 16);
  }
  if (ramps.size > 80) ramps.clear();
  ramps.set(key, out);
  return out;
}
const boards = [];
// em movimento a resolução desce até caber no quadro; parado e no arquivo volta inteira
const pace = new Map();
let turn = 0;
/** m.px: pontos no lado maior. m.at(x, y) devolve 0 a 1 na rampa, ou m.fill(dado, w, h) pinta tudo. */
export function paintField(m, k = 1, quick = false, id = '') {
  const mine = pace.get(id) || { k: 1, ms: 0 };
  if (quick) k = mine.k;
  const t0 = performance.now();
  const big = Math.max(m.w, m.h);
  const px = Math.max(24, Math.min(m.px || 420, big * 2) * k);
  const [w, h] = [Math.max(2, Math.round((m.w / big) * px)), Math.max(2, Math.round((m.h / big) * px))];
  turn = (turn + 1) % 12;
  const c = (boards[turn] ||= document.createElement('canvas'));
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
  const g = c.getContext('2d', { willReadFrequently: true });
  const img = g.createImageData(w, h);
  const d = img.data;
  if (m.fill) m.fill(d, w, h);
  else {
    const R = rampOf(m.ramp);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const q = clamp(m.at((x + 0.5) / w, (y + 0.5) / h), 0, 1) * 256;
      const j = Math.min(255, Math.floor(q));
      const f = q - j;
      // um tico de ruído tira a faixa do degradê
      const n = (((x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 1.6 - 0.8;
      for (let e = 0; e < 3; e++) d[i + e] = R[j * 3 + e] * (1 - f) + R[j * 3 + 3 + e] * f + n;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  if (id && k <= 1) {
    const ms = performance.now() - t0;
    // o tempo cresce com a área: a raiz leva perto do alvo em um passo
    if (ms > 26) mine.k = Math.max(0.2, k * Math.max(0.3, Math.sqrt(20 / ms)));
    else if (quick && ms < 9) mine.k = Math.min(1, mine.k * 1.12);
    if (pace.size > 200) pace.clear();
    pace.set(id, mine);
  }
  return c;
}
