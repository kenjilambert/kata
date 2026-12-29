// A câmera do Dataviz, igual pra toda peça: o 3D ligado à mão e as peças que já
// nascem em 3D guardam o ângulo em lugares diferentes, aqui vira uma coisa só.
import * as D from './state.js';
import { CHARTS } from './layouts.js';

/** Chaves que são câmera: saem dos ajustes do gráfico e vão pra parte da câmera. */
export const CAMERA = ['spin', 'lean', 'orbit', 'zoom', 'panX', 'panY'];
const LOW = { mapglobe: -80, cosmos: 0 };

/** null: esta peça não tem câmera (plana, ou vista fixa). */
export function cameraOf(S, off = new Set()) {
  const def = CHARTS[S.chart];
  if (!def.own3) {
    if (!S.space.on) return null;
    const z = S.space;
    return {
      own: false, turns: true, leans: true, zooms: true, pans: true, low: 6,
      get: (k) => (k === 'elev' ? 90 - z.tilt : z[k]),
      put: (k, v) => (k === 'elev' ? (z.tilt = 90 - v) : (z[k] = v)),
      base: { turn: D.SPACE.turn, elev: 90 - D.SPACE.tilt, zoom: 1, panX: 0, panY: 0 },
    };
  }
  const has = (k) => def.use.includes(k) && !off.has(k);
  if (!CAMERA.some(has)) return null;
  const name = { turn: 'spin', elev: 'lean' };
  const plain = { opts: {}, chart: S.chart };
  const read = (s, k) => D.optOf(s, name[k] || k) ?? { zoom: 1 }[k] ?? 0;
  return {
    own: true, turns: has('spin'), leans: has('lean'), zooms: has('zoom'), pans: has('panX'), low: LOW[S.chart] ?? 5, orbits: has('orbit'),
    get: (k) => read(S, k),
    put: (k, v) => (S.opts[name[k] || k] = v),
    base: Object.fromEntries(['turn', 'elev', 'zoom', 'panX', 'panY'].map((k) => [k, read(plain, k)])),
  };
}
export const ZOOM = [0.4, 6];
export const VIEWS = { top: [0, 90], iso: [45, 35], front: [0, 12], side: [90, 12] };
const fix = (v, n = 1000) => Math.round(v * n) / n;

/** Zoom com um ponto parado: o que está embaixo do mouse continua embaixo dele.
 *  x e y contam do meio da área, em partes dela. */
export function zoomAt(cam, to, x = 0, y = 0) {
  const was = cam.get('zoom');
  const now = Math.min(ZOOM[1], Math.max(ZOOM[0], to));
  if (now === was) return false;
  const k = now / was;
  if (cam.pans) for (const [key, m] of [['panX', x], ['panY', y]]) cam.put(key, fix(Math.min(1, Math.max(-1, m - (m - cam.get(key)) * k))));
  cam.put('zoom', fix(now));
  return true;
}
export function panBy(cam, from, dx, dy) {
  cam.put('panX', fix(Math.min(1, Math.max(-1, from[0] + dx))));
  cam.put('panY', fix(Math.min(1, Math.max(-1, from[1] + dy))));
}
