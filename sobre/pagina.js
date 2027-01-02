// O que se mexe na página de apresentação: o mural do topo e do rodapé, o
// dither de brincar e a joaninha do contato. Só anima o que está na tela.
import { INKS, K, C, R, B, hash, shape } from '../src/ui/muralArt.js';
import { dress } from '../src/ui/muralMore.js';
import { trackTab } from '../src/core/usage.js';
import { initCookies } from '../src/ui/cookies.js';

const PAGE = location.pathname.replace(/^\/|\/$/g, '').replace(/\//g, '-');
trackTab({ en: 'apresentacao-en', ja: 'apresentacao-ja', sobre: 'apresentacao' }[PAGE] || PAGE);
initCookies();

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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

// o mural do topo fecha na altura do texto ao lado: escolhe quantos quadrados
// inteiros cabem, sem cortar, esticar nem sobrar fundo embaixo
{
  const cv = document.querySelector('.intro .mural');
  const box = cv.parentElement;
  let was = 0;
  const fit = () => {
    if (box.clientWidth === was) return;
    was = box.clientWidth;
    if (getComputedStyle(box).gridTemplateColumns.split(' ').length < 2) return void ((cv.style.aspectRatio = ''), (cv.dataset.cols = 3));
    cv.style.display = 'none';
    const need = box.offsetHeight;
    cv.style.display = '';
    const w = cv.offsetWidth;
    const best = [3, 4, 5].map((cols) => [cols, Math.max(cols, Math.ceil((need * cols) / w - 0.01))]).sort((x, y) => x[1] / x[0] - y[1] / y[0] || x[0] - y[0])[0];
    cv.dataset.cols = best[0];
    cv.style.aspectRatio = best.join('/');
  };
  new ResizeObserver(fit).observe(box);
  document.fonts?.ready.then(() => ((was = 0), fit()));
}

// mural: cada quadrado troca de arte em corte seco, numa onda na diagonal
for (const cv of document.querySelectorAll('.mural')) {
  const shift = +cv.dataset.shift || 0;
  let cells = [];
  let size = '';
  scene(cv, (g, w, h, t) => {
    const cols = +cv.dataset.cols || (w < 768 ? 4 : 8);
    const s = w / cols;
    const d = g.getTransform().a;
    if (size !== (size = `${cols}x${Math.ceil(h / s)}`)) cells = [];
    for (let row = 0; row * s < h - 1; row++)
      for (let col = 0; col < cols; col++) {
        const turn = Math.max(0, Math.floor((t - (col + row) * 0.09) / 3.4)) + shift;
        let c = cells.find((q) => q.col === col && q.row === row);
        if (!c) cells.push((c = { col, row, id: col * 31 + row * 17 + 1, seed: hash(col, row) }));
        if (c.turn !== turn) dress(c, turn, cells);
        g.save();
        g.beginPath();
        // no pixel inteiro: sem isso sobra uma linha fina entre dois quadrados
        const px = (v) => Math.round(v * d) / d;
        g.rect(px(col * s), px(row * s), px((col + 1) * s) - px(col * s), px((row + 1) * s) - px(row * s));
        g.clip();
        g.translate(px(col * s), px(row * s));
        g.fillStyle = c.bg;
        g.fillRect(0, 0, s + 1, s + 1);
        c.draw(g, s, c, t + c.seed * 9);
        g.restore();
      }
  });
}

// cada modo passa cinco imagens, uma por segundo, em corte seco e em onda de um
// cartão pro outro. As outras quatro só baixam quando o modo chega perto da
// tela; com o mouse em cima ele para. Quem pediu menos movimento ou economia de
// dados vê só a primeira
if (!calm && !navigator.connection?.saveData) {
  const near = new IntersectionObserver((list) => {
    for (const { isIntersecting, target: li } of list) {
      if (!isIntersecting) continue;
      near.unobserve(li);
      const first = li.querySelector('img');
      const more = [2, 3, 4, 5].map((n) => {
        const im = new Image(first.width, first.height);
        im.decoding = 'sync';
        im.alt = first.alt;
        im.src = `/sobre/arte/${li.dataset.id}-${n}.webp`;
        return im;
      });
      // só começa com as cinco prontas: nada aparece pela metade
      Promise.all([first, ...more].map((im) => im.decode())).then(() => (li.pics = [first, ...more]), () => {});
    }
  }, { rootMargin: '400px' });
  const seen = new IntersectionObserver((list) => {
    for (const e of list) e.target.seen = e.isIntersecting;
  });
  [...document.querySelectorAll('.modes li[data-id]')].forEach((li, i) => {
    near.observe(li);
    seen.observe(li);
    let n = 0;
    setTimeout(() => setInterval(() => {
      if (document.hidden || !li.pics || !li.seen || li.matches(':hover')) return;
      const was = li.pics[n];
      n = (n + 1) % li.pics.length;
      was.replaceWith(li.pics[n]);
    }, 1000), (i % 5) * 200);
  });
}

// de uma forma a uma estampa: os quatro quadrados mostram o mesmo azulejo, que
// troca de tempos em tempos (ou com um clique). A seção inteira troca de cor
// junto, em corte seco, com o texto em creme no preto e em preto no resto
const steps = [...document.querySelectorAll('.steps canvas')];
const path = document.querySelector('.path');
let floor = '';
let extra = 0;
for (const [n, cv] of steps.entries()) {
  cv.addEventListener('click', () => {
    extra++;
    if (calm) dispatchEvent(new Event('kata-passo'));
  });
  const o = scene(cv, (g, w, h, t) => {
    const turn = (calm ? 0 : Math.floor(t / 3)) + extra;
    const [bg, inks] = INKS[(turn * 5) % INKS.length];
    if (bg !== floor) {
      floor = path.style.backgroundColor = bg;
      path.style.color = bg === K ? C : K;
    }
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
  }, path);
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

// joaninha montada como um azulejo do Kata: quartos de círculo, losangos e triângulos. Sai do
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

  // as peças: fatia de círculo e polígono, chapadas
  const slice = (g, ink, x, y, r, from = 0, to = Math.PI * 2) => {
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, r, from, to);
    g.fill();
  };
  const poly = (g, ink, ...p) => {
    g.fillStyle = ink;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.fill();
  };
  const Q = Math.PI / 2;
  // três triângulos de cada lado, na grade do azulejo
  const LEGS = [
    [0.5, -1, 1.5, -1, 1, -0.5],
    [0.9, -0.5, 1.5, 0, 0.9, 0.5],
    [0.5, 1, 1.5, 1, 1, 0.5],
  ];
  /** um azulejo de quatro quartos de círculo que abre no meio pra voar */
  // no chão preto, patas e cabeça trocam pra creme
  let ink = K;
  let looked = 0;
  function look(t) {
    if (t - looked < 0.15) return;
    looked = t;
    const r = box.getBoundingClientRect();
    let el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!el) return;
    while (el && el.tagName !== 'CANVAS' && getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)') el = el.parentElement;
    const c = el && el.tagName !== 'CANVAS' ? getComputedStyle(el).backgroundColor.match(/[\d.]+/g) : null;
    ink = c && +c[0] + +c[1] + +c[2] < 150 ? C : K;
  }
  function draw(g, u, w, h, fly, gait, flap) {
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2 + 0.2 * u);
    g.scale(u, u);
    const both = (part) => {
      for (const m of [-1, 1]) {
        g.save();
        g.scale(m, 1);
        part(m);
        g.restore();
      }
    };
    const swing = (a) => {
      g.translate(0, -0.9);
      g.rotate(-a);
      g.translate(0, 0.9);
    };
    if (!fly)
      both((m) => LEGS.forEach((leg, k) => {
        g.save();
        // três patas avançam enquanto as outras três ficam
        if (gait) g.translate(0, Math.sin(gait * 16 + ((k + (m > 0)) % 2) * Math.PI) * 0.12);
        poly(g, ink, ...leg);
        g.restore();
      }));
    poly(g, ink, -0.75, -0.8, 0, -1.55, 0.75, -0.8);
    if (open > 0.06) {
      both(() => {
        swing(open * (0.4 + 0.22 * flap));
        slice(g, K, 0, -0.9, 0.2 + 1.8 * open, 0, Q);
        slice(g, C, 0.09, -0.81, 1.8 * open, 0, Q);
      });
      poly(g, K, 0, -1.1, 0.55, 0, 0, 1.1, -0.55, 0);
      poly(g, R, 0, -0.45, 0.22, 0, 0, 0.45, -0.22, 0);
    }
    both(() => {
      swing(open * 0.95);
      slice(g, K, 0, 0, 1.1, -Q, Q);
      slice(g, R, 0.05, -0.05, 0.96, -Q, 0);
      slice(g, R, 0.05, 0.05, 0.96, 0, Q);
      poly(g, K, 0.44, -0.69, 0.69, -0.44, 0.44, -0.19, 0.19, -0.44);
      slice(g, K, 0.44, 0.44, 0.2);
    });
    g.restore();
  }

  scene(box, (g, w, h, t) => {
    const u = w / 4.4;
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    look(t);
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
    // sobe no meio do voo: ela cresce um pouco
    const high = fly ? Math.sin(Math.PI * Math.min(1, (t - trip.t0) / trip.dur)) : 0;
    box.style.transform = `translate(${pos[0] - w / 2}px, ${pos[1] - h / 2}px) rotate(${turn}rad) scale(${1 + 0.2 * high})`;
    draw(g, u, w, h, fly, walk > 0 && !fly ? t : 0, fly ? Math.sin(t * 70) : 0);
  }, talk);
}

// os vídeos: clicar na lista troca o que está no player e já toca
{
  const film = document.querySelector('.films video');
  const list = [...document.querySelectorAll('.films a')];
  const play = (a) => {
    for (const x of list) x === a ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current');
    film.poster = a.href.replace('.mp4', '.webp');
    film.src = a.href;
    film.setAttribute('aria-label', a.textContent);
    film.play().catch(() => {});
    if (film.getBoundingClientRect().top < 0) film.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  };
  for (const a of list) {
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      play(a);
    });
  }
}

// antes e depois: a barra segue o dedo, o mouse ou as setas do teclado
for (const bar of document.querySelectorAll('.ba input')) {
  const show = () => bar.parentElement.style.setProperty('--at', bar.value + '%');
  bar.addEventListener('input', show);
  show();
}

// rolar a página com o dedo em cima de um slider não muda o valor dele
let held = null;
document.addEventListener('pointerdown', (e) => {
  held = e.pointerType === 'touch' && e.target.matches?.('input[type="range"]') ? { bar: e.target, value: e.target.value } : null;
}, true);
document.addEventListener('pointerup', () => (held = null), true);
document.addEventListener('pointercancel', () => {
  if (!held) return;
  const { bar, value } = held;
  held = null;
  const back = () => {
    if (bar.value === value) return;
    bar.value = value;
    bar.dispatchEvent(new Event('input', { bubbles: true }));
  };
  back();
  setTimeout(back, 60);
}, true);
