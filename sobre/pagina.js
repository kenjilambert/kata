// O que se mexe na página de apresentação: o mural do topo e do rodapé, o
// dither de brincar e o besouro do contato. Só anima o que está na tela.
import { ART, INKS, K, C, R, B, hash, shape } from '../src/ui/muralArt.js';
import { trackTab } from '../src/core/usage.js';
import { initCookies } from '../src/ui/cookies.js';

trackTab({ '/en/': 'apresentacao-en', '/en/about/': 'saiba-mais-en', '/sobre/saiba-mais/': 'saiba-mais' }[location.pathname] || 'apresentacao');
initCookies();

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IDS = Object.keys(ART);
const scenes = [];

/** canvas que ocupa o pai; draw(g, w, h, t). Anima com ele ou com `also` na tela */
function scene(cv, draw, also) {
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
    [w, h] = [cv.offsetWidth, cv.offsetHeight]; // sem contar giro e escala
    // a joaninha é pequena e gira: sempre com pixels de sobra
    dpr = cv.className === 'bug' ? 3 : Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    o.draw(calm ? 2 : performance.now() / 1000);
  };
  new ResizeObserver(fit).observe(cv);
  const seen = new Set();
  const io = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    o.on = seen.size > 0;
    wake();
  });
  io.observe(cv);
  if (also) io.observe(also);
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
    const cols = +cv.dataset.cols || (w < 768 ? 4 : 8);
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

// de uma forma a uma estampa: os quatro quadrados mostram o mesmo azulejo, que
// troca de tempos em tempos (ou com um clique)
const steps = [...document.querySelectorAll('.steps canvas')];
let extra = 0;
for (const [n, cv] of steps.entries()) {
  cv.addEventListener('click', () => {
    extra++;
    if (calm) dispatchEvent(new Event('kata-passo'));
  });
  const o = scene(cv, (g, w, h, t) => {
    const turn = (calm ? 0 : Math.floor(t / 3)) + extra;
    const [bg, inks] = INKS[(turn * 5) % INKS.length];
    const part = (i, x, y, s, k = 1) => {
      g.fillStyle = inks[(hash(i, turn, 1) * 3) | 0];
      shape(g, [1, 2, 3, 4, 5, 6][(hash(i, turn, 2) * 6) | 0], x, y, s, k);
    };
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (n === 0) return part(0, w * 0.2, h * 0.2, w * 0.6);
    const cells = [0, 2, 8, 20][n];
    const s = w / cells;
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        const k = n < 3 ? 1 : Math.max(0.08, Math.min(1, 1.25 - Math.hypot(i / cells - 0.5 - 0.2 * Math.sin(t * 0.8), j / cells - 0.5 - 0.2 * Math.cos(t)) * 1.9));
        part((i % 2) + 2 * (j % 2), i * s, j * s, s, k);
      }
  });
  addEventListener('kata-passo', () => o.draw(2));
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

// joaninha vista de cima, só com círculos, meios círculos e traços retos. Sai do
// canto dela, voa pela tela, pousa em qualquer lugar, anda um pouco e voa de
// novo. Foge do mouse e do dedo, nunca segura um clique, e fica quieta em casa
// enquanto a pessoa escreve ou quando o contato sai da tela
const box = document.querySelector('.bug');
if (box) {
  const home = document.querySelector('.bug-home');
  const talk = document.querySelector('.talk');
  const page = box.parentElement;
  const now = () => performance.now() / 1000;
  const clamp = (v, a, b) => Math.max(a, Math.min(Math.max(a, b), v));
  let pos = null; // centro, na página
  let turn = 0; // para onde aponta; 0 é pra cima
  let open = 0;
  let trip = null; // voo em curso
  let walk = 0; // quanto ainda anda depois de pousar
  let until = 0; // hora do próximo voo
  let last = 0;
  let sent = -99;
  let near = null;
  let atHome = true;

  const place = (el) => {
    const p = page.getBoundingClientRect();
    const q = el.getBoundingClientRect();
    return { x: q.left - p.left, y: q.top - p.top, w: q.width, h: q.height };
  };
  const nest = () => {
    const q = place(home);
    return [q.x + q.w / 2, q.y + q.h / 2];
  };
  const typing = () => talk.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  const talkOn = () => {
    const q = talk.getBoundingClientRect();
    return q.bottom > 80 && q.top < innerHeight - 80;
  };
  /** um ponto da tela, longe de onde ela está e de quem a espantou */
  const spot = (size) => {
    const top = -page.getBoundingClientRect().top;
    const m = size * 0.5;
    let best = pos;
    let far = -1;
    for (let n = 0; n < 6; n++) {
      const x = m + Math.random() * (page.clientWidth - size);
      const y = clamp(top + m + Math.random() * (innerHeight - size), m, page.clientHeight - m);
      const d = Math.min(Math.hypot(x - pos[0], y - pos[1]), near ? Math.hypot(x - near[0], y - near[1]) : 1e9);
      if (d > far) [best, far] = [[x, y], d];
      if (far > innerHeight * 0.4 && n > 1) break;
    }
    return best;
  };
  const takeOff = (t, to, size) => {
    const d = Math.hypot(to[0] - pos[0], to[1] - pos[1]);
    const bend = () => (Math.random() - 0.5) * Math.min(700, d * 1.3);
    const m = size * 0.5;
    // dois desvios no caminho: o voo sai torto, como o de um inseto
    const mid = (k) => [
      clamp(pos[0] + (to[0] - pos[0]) * k + bend(), m, page.clientWidth - m),
      clamp(pos[1] + (to[1] - pos[1]) * k + bend(), m, page.clientHeight - m),
    ];
    trip = { a: pos, b: mid(0.3), c: mid(0.7), d: to, t0: t, dur: clamp(d / 420, 1, 2.6) };
    walk = 0;
  };
  const bez = (p, k, n) => {
    const q = 1 - k;
    return q * q * q * p.a[n] + 3 * q * q * k * p.b[n] + 3 * q * k * k * p.c[n] + k * k * k * p.d[n];
  };
  const point = (e) => {
    const p = page.getBoundingClientRect();
    near = [e.clientX - p.left, e.clientY - p.top];
  };
  addEventListener('pointermove', (e) => e.pointerType === 'mouse' && point(e), { passive: true });
  addEventListener('pointerdown', point, { passive: true });
  addEventListener('scroll', () => (near = null), { passive: true });
  document.addEventListener('kata-enviou', () => {
    document.activeElement?.blur?.();
    sent = now();
  });

  const oval = (g, x, y, rx, ry, ink, rot = 0, from = 0, to = Math.PI * 2) => {
    g.fillStyle = ink;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, from, to);
    g.fill();
  };
  // raiz, joelho e ponta de cada pata do lado direito
  const LEGS = [
    [[0.45, -0.62], [0.98, -0.92], [1.12, -1.36]],
    [[0.7, 0.02], [1.28, -0.04], [1.6, 0.26]],
    [[0.6, 0.55], [1.08, 0.84], [1.24, 1.34]],
  ];
  /** a joaninha em si, com 1 = raio do corpo e a cabeça pra cima */
  function draw(g, u, w, h, high, fly, gait, flap) {
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2 + 0.1 * u);
    g.scale(u, u);
    // sombra: sempre pra baixo e pra direita da tela, seja qual for o giro
    const far = 0.1 + high * 0.55;
    g.globalAlpha = 0.22;
    oval(g, far * (Math.cos(turn) + Math.sin(turn)), 0.1 + far * (Math.cos(turn) - Math.sin(turn)), 0.95, 1.12, K);
    g.globalAlpha = 1;
    g.strokeStyle = K;
    g.lineCap = g.lineJoin = 'round';
    for (const m of [-1, 1]) {
      LEGS.forEach(([a, b, c], k) => {
        // três patas no chão enquanto as outras três avançam
        const swing = gait ? Math.sin(gait * 16 + ((k + (m > 0)) % 2) * Math.PI) * 0.16 : 0;
        const tuck = fly ? 0.72 : 1;
        g.save();
        g.scale(m, 1);
        g.translate(a[0], a[1]);
        g.rotate(swing + (fly ? 0.35 : 0));
        g.scale(tuck, tuck);
        g.lineWidth = 0.13;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(b[0] - a[0], b[1] - a[1]);
        g.stroke();
        g.lineWidth = 0.075;
        g.beginPath();
        g.moveTo(b[0] - a[0], b[1] - a[1]);
        g.lineTo(c[0] - a[0], c[1] - a[1]);
        g.stroke();
        g.restore();
      });
      g.lineWidth = 0.06;
      g.beginPath();
      g.moveTo(m * 0.14, -1.32);
      g.quadraticCurveTo(m * 0.2, -1.66, m * 0.5, -1.72);
      g.stroke();
      oval(g, m * 0.52, -1.72, 0.09, 0.07, K);
    }
    oval(g, 0, 0.14, 0.8, 0.98, K); // barriga
    // asas de voar, finas, que batem rápido
    if (open > 0.04)
      for (const m of [-1, 1]) {
        g.save();
        g.scale(m, 1);
        g.translate(0.12, -0.5);
        g.rotate(-open * (0.82 + 0.3 * flap));
        oval(g, 0.12, 0.92 * open, 0.4, 0.95 * open, C);
        g.lineWidth = 0.035;
        g.beginPath();
        g.moveTo(0.04, 0.1);
        g.lineTo(0.12, 1.55 * open);
        g.moveTo(0.08, 0.6 * open);
        g.lineTo(0.34, 1.15 * open);
        g.stroke();
        g.restore();
      }
    // asas duras: vermelhas, com fio preto, sete pintas ao todo
    for (const m of [-1, 1]) {
      g.save();
      g.scale(m, 1);
      g.translate(0.06, -0.78);
      g.rotate(-open * 1.05);
      g.translate(-0.06, 0.78);
      g.beginPath();
      g.moveTo(0.025, -0.9);
      g.ellipse(0.025, 0.12, 0.95, 1.06, 0, -Math.PI / 2, Math.PI / 2);
      g.closePath();
      g.fillStyle = R;
      g.fill();
      g.save();
      g.clip();
      oval(g, 0, -0.56, 0.2, 0.24, K);
      oval(g, 0.56, -0.26, 0.17, 0.19, K);
      oval(g, 0.34, 0.22, 0.17, 0.19, K);
      oval(g, 0.52, 0.68, 0.14, 0.15, K);
      g.restore();
      g.lineWidth = 0.055;
      g.stroke();
      g.restore();
    }
    // cabeça e o escudo atrás dela, com as manchas claras
    oval(g, 0, -1.16, 0.36, 0.28, K);
    oval(g, 0, -0.86, 0.64, 0.38, K);
    for (const m of [-1, 1]) {
      oval(g, m * 0.43, -0.92, 0.12, 0.17, C, m * -0.5);
      oval(g, m * 0.17, -1.27, 0.065, 0.075, C);
    }
    g.restore();
  }

  scene(box, (g, w, h, t) => {
    const u = w / 4.4;
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    if (!pos) [pos, until] = [nest(), t + 1.6];
    if (atHome && !trip) pos = nest(); // a página pode ter mudado de tamanho
    if (calm) open = 0;
    else if (trip) {
      const k = Math.min(1, (t - trip.t0) / trip.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      const to = [bez(trip, e, 0), bez(trip, e, 1)];
      const [dx, dy] = [to[0] - pos[0], to[1] - pos[1]];
      if (Math.hypot(dx, dy) > 0.5) {
        const want = Math.atan2(dx, -dy);
        turn += Math.atan2(Math.sin(want - turn), Math.cos(want - turn)) * Math.min(1, dt * 9);
      }
      pos = to;
      if (k === 1) {
        trip = null;
        walk = atHome ? 0 : 0.5 + Math.random() * 0.9;
        until = t + 2.4 + Math.random() * 2.4;
      }
    } else {
      const away = typing() || !talkOn();
      const scared = near && Math.hypot(near[0] - pos[0], near[1] - pos[1]) < w * 0.42;
      if (away) {
        if (!atHome) {
          atHome = true;
          takeOff(t, nest(), w);
        }
      } else if (scared || t > until || t - sent < 0.3) {
        atHome = false;
        takeOff(t, spot(w), w);
      } else if (walk > 0) {
        walk -= dt;
        const m = w * 0.45;
        pos = [clamp(pos[0] + Math.sin(turn) * dt * u * 1.1, m, page.clientWidth - m), clamp(pos[1] - Math.cos(turn) * dt * u * 1.1, m, page.clientHeight - m)];
      }
      if (atHome) turn += -Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
    }
    const fly = !!trip;
    if (!calm) open += ((fly ? 1 : 0) - open) * Math.min(1, dt * (fly ? 14 : 9));
    // sobe no meio do voo: ela cresce um pouco e a sombra se afasta
    const high = fly ? Math.sin(Math.PI * Math.min(1, (t - trip.t0) / trip.dur)) : 0;
    box.style.transform = `translate(${pos[0] - w / 2}px, ${pos[1] - h / 2}px) rotate(${turn}rad) scale(${1 + 0.2 * high})`;
    draw(g, u, w, h, high, fly, walk > 0 && !fly ? t : 0, fly ? Math.sin(t * 70) : 0);
  }, talk);
}
