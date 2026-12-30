// Os caminhos de câmera de Símbolos, Hachuras e Figuras.
// hora, volta (4 = 360°), altura, lente, zoom, lado, cima, distância das camadas
import { smooth } from './growPlan.js';

const TOURS = {
  tilt: [
    [0, 0, 0, 1, 1, 0, 0, 0],
    [0.2, 0, 0, 1, 1, 0, 0, 0],
    [0.38, 0.5, 34, 0.35, 0.92, 0, 0, 1],
    [0.58, -0.35, 30, 0.35, 1.25, 0, 0, 1],
    [0.76, 0, 0, 1, 1, 0, 0, 0.1],
    [0.9, 0, 0, 1, 1, 0, 0, 0],
  ],
  close: [
    [0, 0, 0, 1, 1, 0, 0, 0.4],
    [0.18, 0, 0, 1, 1.05, 0, 0, 0.4],
    [0.36, 0.12, 10, 1, 3, -0.34, 0.24, 1],
    [0.54, -0.12, -8, 1, 3.6, 0.3, -0.26, 1],
    [0.74, 0, 0, 1, 1.5, 0.05, 0, 0.6],
    [0.88, 0, 0, 1, 1, 0, 0, 0.4],
  ],
  around: [
    [0, 0, 8, 1, 1, 0, 0, 1],
    [0.25, 1, 22, 1, 1.12, 0, 0, 1],
    [0.5, 2, 4, 1, 1, 0, 0, 1],
    [0.75, 3, -10, 1, 1.12, 0, 0, 1],
  ],
};
export function inkTour(name, ph) {
  const keys = TOURS[name] || TOURS.tilt;
  const v = (k, wrap = 0) => smooth(keys, k, ph, wrap);
  return { az: v(1, name === 'around' ? 4 : 0) * 90, el: v(2), lens: Math.max(0.1, v(3)), zoom: Math.max(0.2, v(4)), tx: v(5), ty: v(6), lift: Math.max(0, v(7)), cut: 0 };
}
