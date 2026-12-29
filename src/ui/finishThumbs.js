// Prévia dos efeitos prontos: o mesmo desenho simples passa por cada um, então
// dá pra escolher olhando em vez de adivinhar pelo nome. Pinta uma vez só.
import { createFinish2D, FINISH_ZERO } from '../core/finish.js';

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

/** Pinta em cada canvas a prévia do efeito dele. `list`: [[id, ajustes, canvas]]. */
export function paintFinishThumbs(list) {
  const todo = list.filter(([id]) => !done.has(id));
  if (todo.length) {
    const fin = createFinish2D();
    for (const [id, set] of todo) {
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
      c.getContext('2d').drawImage(sample(), 0, 0);
      fin.run(c, { ...FINISH_ZERO, ...set, fPulse: 0 }, 0.2, false);
      done.set(id, c);
    }
    fin.dispose();
  }
  for (const [id, , to] of list) {
    to.width = W;
    to.height = H;
    to.getContext('2d').drawImage(done.get(id), 0, 0);
  }
}
