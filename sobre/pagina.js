// O que se mexe na página de apresentação: o mural do topo e do rodapé, o
// dither de brincar e o padrão com defeito do contato. Só anima o que está na tela.
import { ART, INKS, K, C, R, B, hash, shape } from './mural.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDS = Object.keys(ART);
const scenes = [];

/** canvas que ocupa o pai; draw(g, w, h, t) */
function scene(cv, draw) {
  const g = cv.getContext('2d');
  const o = { on: false, draw: () => {} };
  let w = 0;
  let h = 0;
  let dpr = 1;
  o.draw = (t) => {
    if (!w || !h) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(g, w, h, t);
  };
  const fit = () => {
    const r = cv.getBoundingClientRect();
    [w, h] = [r.width, r.height];
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    o.draw(calm ? 2 : performance.now() / 1000);
  };
  new ResizeObserver(fit).observe(cv);
  new IntersectionObserver(([e]) => ((o.on = e.isIntersecting), wake())).observe(cv);
  scenes.push(o);
  return o;
}
let raf = 0;
let last = 0;
function loop(ms) {
  raf = 0;
  if (ms - last > 30) {
    last = ms;
    for (const s of scenes) if (s.on) s.draw(ms / 1000);
  }
  wake();
}
function wake() {
  if (!raf && !calm && !document.hidden && scenes.some((s) => s.on)) raf = requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', wake);

// mural: cada quadrado troca de arte em corte seco, numa onda na diagonal
for (const cv of document.querySelectorAll('.mural')) {
  const shift = +cv.dataset.shift || 0;
  scene(cv, (g, w, h, t) => {
    const cols = w < 768 ? 4 : 8;
    const s = w / cols;
    for (let row = 0; row * s < h - 1; row++)
      for (let col = 0; col < cols; col++) {
        const turn = Math.max(0, Math.floor((t - (col + row) * 0.09) / 3.4)) + shift;
        const pal = INKS[(col + row * 2 + turn) % INKS.length];
        const c = { col, row, id: col * 31 + row * 17 + 1, seed: hash(col, row), bg: pal[0], inks: pal[1] };
        g.save();
        g.beginPath();
        g.rect(col * s, row * s, s + 0.5, s + 0.5);
        g.clip();
        g.translate(col * s, row * s);
        g.fillStyle = c.bg;
        g.fillRect(0, 0, s + 1, s + 1);
        ART[IDS[(col * 2 + row * 5 + turn * 4 + ((col * row) % 2)) % IDS.length]](g, s, c, t + c.seed * 9);
        g.restore();
      }
  });
}

// dither: a luz segue o mouse ou o dedo; sem ninguém, passeia sozinha
const play = document.querySelector('.play canvas');
if (play) {
  let at = null;
  let x = 0.5;
  let y = 0.5;
  const move = (e) => {
    const r = play.getBoundingClientRect();
    at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, performance.now()];
  };
  play.addEventListener('pointermove', move);
  play.addEventListener('pointerdown', move);
  scene(play, (g, w, h, t) => {
    g.fillStyle = K;
    g.fillRect(0, 0, w, h);
    if (at && performance.now() - at[2] > 3000) at = null;
    const to = at || [0.5 + Math.sin(t * 0.7) * 0.32, 0.5 + Math.cos(t * 0.9) * 0.3];
    x += (to[0] - x) * (calm ? 1 : 0.14);
    y += (to[1] - y) * (calm ? 1 : 0.14);
    const n = Math.max(14, Math.round(w / 30));
    const s = w / n;
    for (let j = 0; j * s < h; j++)
      for (let i = 0; i < n; i++) {
        const d = Math.hypot((i + 0.5) * s - x * w, (j + 0.5) * s - y * h) / Math.max(w, h);
        const k = Math.max(0.1, 1 - d * 1.5);
        g.fillStyle = k > 0.74 ? C : k > 0.48 ? R : B;
        shape(g, k > 0.74 ? 0 : (i + j) % 2 ? 2 : 1, i * s, j * s, s, k);
      }
  });
}

// padrão com defeito: faixas escorregam em corte seco, mais forte perto do
// mouse. Mensagem enviada: tudo volta pro lugar por uns segundos
const box = document.querySelector('.glitch');
if (box) {
  let fixed = -99;
  let near = null;
  box.addEventListener('pointermove', (e) => (near = (e.clientY - box.getBoundingClientRect().top) / box.clientHeight));
  box.addEventListener('pointerleave', () => (near = null));
  document.addEventListener('kata-enviou', () => (fixed = performance.now() / 1000));
  scene(box, (g, w, h, t) => {
    const n = w < 500 ? 8 : 12;
    const s = w / n;
    const rows = Math.ceil(h / s);
    const ok = t - fixed < 5;
    const beat = Math.floor(t * 5);
    g.fillStyle = K;
    g.fillRect(0, 0, w, h);
    // o padrão certo: um azulejo de 2 × 2 que se repete
    const tile = (i, j) => [[4, R], [1, C], [2, B], [5, C]][(i & 1) + 2 * (j & 1)];
    const strips = rows * 4;
    for (let k = 0; k < strips; k++) {
      const y = (k * s) / 4;
      const group = Math.floor(k / (2 + Math.floor(hash(beat >> 2, 5) * 4)));
      const wild = near == null ? 0.34 : 0.34 + 0.6 * Math.max(0, 1 - Math.abs(k / strips - near) * 4);
      const v = hash(group, beat, 7);
      const off = ok || calm || v > wild ? 0 : Math.round((hash(group, beat, 2) - 0.5) * 8) * s * 0.5;
      const swap = off && hash(group, beat, 4) > 0.6;
      g.save();
      g.beginPath();
      g.rect(0, y, w, s / 4 + 0.5);
      g.clip();
      if (swap) {
        g.fillStyle = C;
        g.fillRect(0, y, w, s);
      }
      const j = Math.floor(k / 4);
      for (let i = -4; i < n + 4; i++) {
        const [form, ink] = tile(i, j);
        g.fillStyle = swap ? (ink === C ? K : ink) : ink;
        shape(g, form, i * s + off, j * s, s);
      }
      g.restore();
    }
  });
}
