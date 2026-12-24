// O que se mexe na página de apresentação: o mural do topo e do rodapé, o
// dither de brincar e o besouro do contato. Só anima o que está na tela.
import { ART, INKS, K, C, R, B, hash, shape } from '../src/ui/muralArt.js';
import { trackTab } from '../src/core/usage.js';
import { initCookies } from '../src/ui/cookies.js';

trackTab(location.pathname.startsWith('/en') ? 'apresentacao-en' : 'apresentacao');
initCookies();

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

// besouro visto de cima, só com círculos, meios círculos e traços retos. Anda no
// lugar e abre as asas de vez em quando, com o mouse em cima ou ao tocar;
// mensagem enviada: bate as asas por uns segundos
const box = document.querySelector('.bug');
if (box) {
  let sent = -99;
  let touched = -99;
  let over = false;
  let open = 0;
  const now = () => performance.now() / 1000;
  box.addEventListener('pointerenter', (e) => (over = e.pointerType === 'mouse'));
  box.addEventListener('pointerleave', () => (over = false));
  box.addEventListener('pointerdown', () => (touched = now()));
  document.addEventListener('kata-enviou', () => (sent = now()));
  scene(box, (g, w, h, t) => {
    g.clearRect(0, 0, w, h);
    const u = Math.min(w / 4, h / 3.5);
    const fly = t - sent < 5;
    const want = calm ? 0 : fly ? 0.45 + 0.35 * Math.sign(Math.sin(t * 22)) : over || t - touched < 1.2 || t % 5 > 4 ? 0.7 : 0;
    open += (want - open) * (fly ? 0.7 : 0.35);
    const step = calm || fly ? 0 : Math.floor(t * 5) % 2;
    const disc = (x, y, r, ink, a = 0, b = Math.PI * 2) => {
      g.fillStyle = ink;
      g.beginPath();
      g.arc(x, y, r, a, b);
      g.fill();
    };
    g.save();
    g.translate(2 * u, 2.15 * u);
    g.scale(u, u);
    g.strokeStyle = K;
    g.lineWidth = 0.15;
    g.lineJoin = 'miter';
    for (const m of [-1, 1]) {
      // patas: três de cada lado, em passo alternado
      [[-0.55, -0.5, -0.35], [0.05, 0, 0.3], [0.55, 0.45, 0.45]].forEach(([y, up, down], k) => {
        const d = (k + (m > 0) + step) % 2 ? 0.08 : -0.08;
        g.beginPath();
        g.moveTo(m * 0.6, y);
        g.lineTo(m * 1.22, y + up * 0.5 + d);
        g.lineTo(m * 1.5, y + up * 0.5 + down + d);
        g.stroke();
      });
      // antenas
      g.beginPath();
      g.moveTo(m * 0.2, -1.2);
      g.lineTo(m * 0.62, -1.82);
      g.stroke();
      disc(m * 0.62, -1.86, 0.15, K);
    }
    disc(0, -0.92, 0.55, K); // cabeça
    disc(0, 0, 0.93, K); // corpo
    for (const m of [-1, 1]) {
      // asa de baixo, creme, só aparece aberta
      g.save();
      g.translate(0, -0.9);
      g.rotate(-m * open * 0.55);
      g.translate(0, 0.9);
      if (open > 0.03) disc(0, 0, 0.94, C, m > 0 ? -Math.PI / 2 : Math.PI / 2, m > 0 ? Math.PI / 2 : Math.PI * 1.5);
      g.restore();
      // asa de cima, vermelha, com as pintas
      g.save();
      g.translate(m * 0.045, -0.95);
      g.rotate(-m * open);
      g.translate(0, 0.95);
      disc(0, 0, 1, R, m > 0 ? -Math.PI / 2 : Math.PI / 2, m > 0 ? Math.PI / 2 : Math.PI * 1.5);
      disc(m * 0.46, -0.3, 0.2, K);
      disc(m * 0.42, 0.38, 0.2, K);
      g.restore();
    }
    g.restore();
  });
}
