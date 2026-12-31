// Prévia dos efeitos prontos: o mesmo desenho simples passa por cada um, então
// dá pra escolher olhando em vez de adivinhar pelo nome. Pinta uma vez só.
import { createFinish2D, finishOn, FINISH_ZERO } from '../core/finish.js';

const W = 192;
const H = 132;
const done = new Map(); // id do efeito → canvas pronto
let base = null;

// círculo, quarto de círculo, barras e um degradê: mostra borda, cor chapada e luz
function sample() {
  if (base) return base;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  const blue = '#3a9fd8', red = '#ec442e', cream = '#f1eec0';
  g.fillStyle = '#0a0a0a';
  g.fillRect(0, 0, W, H);
  const u = H / 2;
  g.fillStyle = red;
  g.beginPath(); g.moveTo(0, H); g.arc(0, H, u * 1.55, -Math.PI / 2, 0); g.fill();
  const l = g.createLinearGradient(u, 0, u * 2.4, u * 1.4);
  l.addColorStop(0, cream); l.addColorStop(1, blue);
  g.fillStyle = l;
  g.beginPath(); g.arc(u * 1.62, u * 0.86, u * 0.68, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? blue : cream;
    const h = H * (0.36 + i * 0.17);
    g.fillRect(W - (4 - i) * u * 0.25 - 6, H - h, u * 0.18, h);
  }
  return (base = c);
}

let line = Promise.resolve();
const show = (id, to) => {
  if (!done.has(id)) return;
  to.width = W;
  to.height = H;
  to.getContext('2d').drawImage(done.get(id), 0, 0);
};
const breath = () => new Promise((r) => setTimeout(r, 16));
/**
 * Pinta em cada canvas a prévia do efeito dele. `list`: [[id, ajustes, canvas]].
 * Uma por vez, com respiro: cada uma monta um programa na placa, e todas de uma
 * vez travavam o celular.
 */
export function paintFinishThumbs(list) {
  for (const [id, , to] of list) show(id, to);
  line = line.then(async () => {
    const todo = list.filter(([id, , to]) => !done.has(id) && to.isConnected);
    if (todo.length) {
      const fin = createFinish2D();
      for (const [id, set, to] of todo) {
        if (!to.isConnected) break;
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
        c.getContext('2d').drawImage(sample(), 0, 0);
        const on = { ...FINISH_ZERO, ...set, fPulse: 0 };
        const ok = fin.run(c, on, 0.2, false);
        if (ok || !finishOn(on)) done.set(id, c);
        to.width = W;
        to.height = H;
        to.getContext('2d').drawImage(c, 0, 0);
        await breath();
      }
      fin.dispose();
    }
    for (const [id, , to] of list) show(id, to);
  }).catch((err) => console.error('prévias', err));
}
