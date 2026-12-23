// Abertura: um mural de quadrados grandes, cada um com uma arte viva de uma
// aba. Uma mancha de pontos varre o mural e troca as artes, e clicar num deles abre aquela aba. Aparece uma vez,
// pergunta se a pessoa já conhece o Kata, e fica anotado no navegador dela.
import { getLang, setLang, onLangChange } from '../core/i18n.js';

const KEY = 'kata-abertura';
const L = {
  pt: {
    say: 'Crie arte com formas, fotos, som e câmera.',
    first: 'É minha primeira vez', known: 'Já conheço, pular tutoriais',
    hint: 'Ou clique numa arte do mural pra abrir.', hintTouch: 'Ou toque numa arte do mural pra abrir.',
  },
  en: {
    say: 'Make art with shapes, photos, sound and camera.',
    first: 'It’s my first time', known: 'I know Kata, skip tutorials',
    hint: 'Or click any piece on the wall to open it.', hintTouch: 'Or tap any piece on the wall to open it.',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

const K = '#0a0a0a';
const C = '#f1eec0';
const R = '#ea4530';
const B = '#3aa1d8';
// [fundo, tintas]: a tinta nunca repete o fundo
const INKS = [[K, [R, C, B]], [C, [K, R, B]], [R, [C, K, C]], [B, [K, C, K]], [K, [B, R, C]], [K, [C, B, R]]];
const LETTERS = {
  K: ['10001', '10010', '11100', '10010', '10001'],
  A: ['01110', '10001', '11111', '10001', '10001'],
  T: ['11111', '00100', '00100', '00100', '00100'],
};

export function wantsOpening() {
  if (/^#[\w-]+=/.test(location.hash)) return false; // link: a pessoa veio ver a arte
  try {
    return !localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

const hash = (a, b, c = 0) => {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// forma n dentro do quadrado (x, y, s); k encolhe a partir do centro
function shape(g, n, x, y, s, k = 1) {
  const m = (s * (1 - k)) / 2;
  x += m;
  y += m;
  s *= k;
  if (s < 0.4) return;
  g.beginPath();
  if (n === 0) g.rect(x, y, s, s);
  else if (n === 1) g.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
  else if (n === 2) (g.moveTo(x + s / 2, y), g.lineTo(x + s, y + s / 2), g.lineTo(x + s / 2, y + s), g.lineTo(x, y + s / 2));
  else if (n === 3) (g.moveTo(x, y), g.lineTo(x + s, y + s), g.lineTo(x, y + s));
  else if (n === 4) (g.moveTo(x, y), g.lineTo(x + s, y), g.lineTo(x + s, y + s));
  else if (n === 5) (g.moveTo(x, y), g.arc(x, y, s, 0, Math.PI / 2));
  else (g.moveTo(x + s, y + s), g.arc(x + s, y + s, s, Math.PI, Math.PI * 1.5));
  g.fill();
}

// uma arte por aba; c: { col, row, seed, inks }, t em segundos
const ART = {
  'grid-icons'(g, s, c, t) {
    const h = s / 2;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = c.inks[(i + ((t * 0.6 + c.seed * 4) | 0)) % 3];
      shape(g, 1 + ((hash(i, c.id) * 6) | 0), (i % 2) * h, (i >> 1) * h, h);
    }
  },
  mosaic(g, s, c, t) {
    const n = 5;
    const h = s / n;
    for (let i = 0; i < n * n; i++) {
      const v = hash(i, c.id, (t * 0.5 + hash(i, 9) * 3) | 0);
      if (v < 0.35) continue;
      g.fillStyle = c.inks[(v * 97) % 3 | 0];
      shape(g, (v * 61) % 7 | 0, (i % n) * h, ((i / n) | 0) * h, h);
    }
  },
  texture(g, s, c, t) {
    const n = 11;
    const h = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = c.col + x / n;
        const v = c.row + y / n;
        const k = 0.5 + 0.5 * Math.sin(u * 2.3 + Math.sin(v * 2.1 + t * 0.7) * 1.6 + t * 0.5);
        g.fillStyle = c.inks[k > 0.62 ? 0 : 1];
        shape(g, 1, x * h, y * h, h, 0.2 + k * 0.75);
      }
  },
  object(g, s, c, t) {
    const a = t * 0.5 + c.seed * 6;
    const q = s * 0.34;
    const p = (x, y, z) => {
      const X = x * Math.cos(a) - z * Math.sin(a);
      const Z = x * Math.sin(a) + z * Math.cos(a);
      return [s / 2 + X * q, s / 2 + (y * 0.86 + Z * 0.42) * q];
    };
    const face = (ink, at) => {
      g.fillStyle = ink;
      for (let i = 0; i < 9; i++) {
        const u = -1 + (i % 3) * 0.667 + 0.04;
        const v = -1 + ((i / 3) | 0) * 0.667 + 0.04;
        const e = 0.587;
        g.beginPath();
        for (const [du, dv] of [[0, 0], [e, 0], [e, e], [0, e]]) g.lineTo(...at(u + du, v + dv));
        g.fill();
      }
    };
    // só as faces viradas pra frente
    for (let i = 0; i < 4; i++) {
      const cs = [[0, 1], [1, 0], [0, -1], [-1, 0]][i];
      if (cs[1] * Math.sin(a) + cs[0] * Math.cos(a) <= 0.02) continue;
      face(c.inks[i % 2], (u, v) => p(cs[1] * 1 + cs[0] * u, v, cs[0] * 1 - cs[1] * u));
    }
    face(c.inks[2], (u, v) => p(u, -1, v));
  },
  gradient(g, s, c, t) {
    const n = 7;
    const h = s / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x / n - 0.5 - Math.sin(t * 0.6 + c.seed * 6) * 0.3, y / n - 0.5 - Math.cos(t * 0.5) * 0.3);
        const k = Math.max(0.12, 1 - d * 1.25);
        g.fillStyle = c.inks[k > 0.72 ? 0 : k > 0.45 ? 1 : 2];
        shape(g, (x + y) % 2 ? 2 : 0, x * h, y * h, h, k);
      }
  },
  illusion(g, s, c, t) {
    const f = (t * 0.22 + c.seed) % 1;
    for (let i = 0; i < 8; i++) {
      const k = 1.5 * Math.pow(0.72, i - f);
      g.save();
      g.translate(s / 2, s / 2);
      g.rotate((i - f) * 0.32);
      g.fillStyle = (i + ((t * 0.22 + c.seed) | 0)) % 2 ? c.bg : c.inks[(i >> 1) % 3];
      shape(g, i % 4 < 2 ? 0 : 1, (-s * k) / 2, (-s * k) / 2, s * k);
      g.restore();
    }
  },
  type(g, s, c, t) {
    const m = LETTERS['KATA'[(c.col + c.row) % 4]];
    const h = s / 7;
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        if (m[y][x] === '0') continue;
        const v = hash(x + y * 5, c.id, (t * 0.7 + hash(x, y) * 2) | 0);
        g.fillStyle = c.inks[(v * 31) % 3 | 0];
        shape(g, (v * 17) % 5 | 0, (x + 1) * h, (y + 1) * h, h);
      }
  },
  sound(g, s, c, t) {
    const n = 6;
    const h = s / n;
    for (let x = 0; x < n; x++) {
      const u = c.col * n + x;
      const top = 1 + (0.5 + 0.5 * Math.sin(u * 0.8 + t * 3) * Math.sin(u * 0.31 - t * 1.7)) * (n - 1);
      for (let y = 0; y < top; y++) {
        g.fillStyle = c.inks[y < 2 ? 0 : y < 4 ? 1 : 2];
        shape(g, (hash(x, y, c.id) * 3) | 0, x * h, s - (y + 1) * h, h, Math.min(1, top - y));
      }
    }
  },
  studio(g, s, c, t) {
    const n = 6;
    for (let i = -1; i <= n; i++) {
      g.fillStyle = c.inks[(i + 3) % 3];
      g.beginPath();
      for (let x = 0; x <= 12; x++) {
        const u = x / 12;
        g.lineTo(u * s, ((i + 0.5 + 0.7 * Math.sin(u * 5 + t + i * 0.5 + c.seed * 6)) * s) / n);
      }
      for (let x = 12; x >= 0; x--) {
        const u = x / 12;
        g.lineTo(u * s, ((i + 1.05 + 0.7 * Math.sin(u * 5.4 + t + i * 0.5 + c.seed * 6)) * s) / n);
      }
      g.fill();
    }
  },
};
const IDS = Object.keys(ART);

// Bayer 8x8: a mancha de pontos que varre o mural
const BAYER = (() => {
  let m = [[0]];
  for (let k = 0; k < 3; k++) {
    const n = m.length;
    m = Array.from({ length: n * 2 }, (_, y) => Array.from({ length: n * 2 }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y < n ? 0 : 1][x < n ? 0 : 1]));
  }
  return m.map((l) => l.map((v) => (v + 0.5) / 64));
})();
const DOT = 5; // lado de cada ponto
const SOFT = 0.45; // largura do pontilhado
const LEAD = 0.3; // quanto a cor chega antes da arte nova
const SWEEP = 0.9; // segundos
const RED = 0xff3045ea;
const BLUE = 0xffd8a13a;

/** @param {(answer: 'first'|'known'|'pick', tab?: string) => void} done */
export function showOpening(done) {
  if (document.querySelector('.opening')) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const from = document.activeElement;
  const root = document.createElement('div');
  root.className = 'opening';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'opening-name');
  root.innerHTML = '<canvas aria-hidden="true"></canvas><section class="opening-card"><h2 id="opening-name">Kata</h2><p class="opening-say"></p><button type="button" class="opening-first"></button><button type="button" class="opening-known"></button><div class="opening-foot"><p></p><div class="opening-langs" role="group" aria-label="Idioma / Language"><button type="button" lang="pt-BR">PT</button><button type="button" lang="en">EN</button></div></div></section>';
  const cv = root.firstChild;
  const card = root.lastChild;
  const [first, known, pt, en] = card.querySelectorAll('button');
  const g = cv.getContext('2d');
  const words = () => {
    card.querySelector('.opening-say').textContent = tl('say');
    first.textContent = tl('first');
    known.textContent = tl('known');
    card.querySelector('.opening-foot p').textContent = tl(touch ? 'hintTouch' : 'hint');
    pt.setAttribute('aria-pressed', String(getLang() !== 'en'));
    en.setAttribute('aria-pressed', String(getLang() === 'en'));
  };
  pt.addEventListener('click', () => setLang('pt'));
  en.addEventListener('click', () => setLang('en'));
  words();
  const offLang = onLangChange(() => (words(), layout()));
  document.body.append(root);

  let s = 0; // lado do quadrado
  let oy = 0; // no celular o mural desce de um ponto que casa com o cartão
  let cols = 0;
  let rows = 0;
  let dpr = 1;
  let cells = [];
  let out = false;
  // a varrida: { at, side, ink, fresh }. Sem fresh, é a entrada ou a saída
  let sweep = calm ? null : { at: 0.05, side: 0, ink: RED };
  const layer = document.createElement('canvas'); // artes novas
  const dots = document.createElement('canvas'); // onde a arte nova já aparece
  const tint = document.createElement('canvas'); // a cor na frente
  const t0 = performance.now();
  const secs = () => (performance.now() - t0) / 1000;

  function dress(c, turn) {
    // vizinhos nunca com a mesma arte nem o mesmo fundo
    c.art = IDS[(c.col * 2 + c.row * 5 + turn * 4 + ((c.col * c.row) % 2)) % IDS.length];
    const pal = INKS[(c.col + c.row * 2 + turn) % INKS.length];
    c.bg = pal[0];
    c.inks = pal[1];
    c.turn = turn;
    return c;
  }
  function layout() {
    const w = innerWidth;
    const h = innerHeight;
    cols = w < 560 ? 4 : w < 1000 ? 6 : 8;
    s = Math.ceil(w / cols);
    rows = Math.ceil(h / s) + (w < 560 ? 1 : 0);
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    layer.width = cv.width;
    layer.height = cv.height;
    dots.width = tint.width = Math.ceil(w / DOT);
    dots.height = tint.height = Math.ceil(h / DOT);
    if (sweep?.fresh) sweep = null;
    const old = cells;
    cells = [];
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const c = old.find((o) => o.col === col && o.row === row) || { col, row, id: col * 31 + row * 17 + 1, seed: hash(col, row) };
        if (!c.art) dress(c, 0);
        cells.push(c);
      }
    // o cartão ocupa quadrados inteiros do mural
    const cw = w < 560 ? 4 : w < 1000 ? 4 : 3;
    card.style.width = `${Math.min(w, cw * s)}px`;
    card.style.height = '';
    const need = Math.min(rows, Math.ceil(card.offsetHeight / s));
    const x = w < 560 ? 0 : 1;
    const y = w < 560 ? Math.max(0, Math.floor(h / s) - need) : Math.max(0, Math.round((h / s - need) / 2));
    card.style.height = `${Math.min(h, need * s)}px`;
    oy = w < 560 ? (((h - need * s) % s) - s) % s : 0;
    card.style.left = `${x * s}px`;
    card.style.top = `${w < 560 ? Math.max(0, h - need * s) : Math.max(0, Math.min(h - need * s, y * s))}px`;
    paint();
  }

  function wall(ctx, list, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const c of list) {
      ctx.save();
      ctx.translate(c.col * s, c.row * s + oy);
      ctx.beginPath();
      ctx.rect(0, 0, s + 0.5, s + 0.5);
      ctx.clip();
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, s + 1, s + 1);
      ART[c.art](ctx, s, c, t + c.seed * 9);
      if (c.col === over?.col && c.row === over.row) {
        ctx.strokeStyle = c.bg === R || c.inks[0] === R ? C : R;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, s - 6, s - 6);
      }
      ctx.restore();
    }
  }
  // quanto a mancha já andou neste ponto da tela; passa de 1 quando cobriu
  function reach(x, y, t) {
    const k = ((t - sweep.at) / SWEEP) * (1 + SOFT + LEAD);
    const q = sweep.from ? Math.hypot(x - sweep.from[0], y - sweep.from[1]) / Math.hypot(innerWidth, innerHeight) : sweep.side ? 1 - x / innerWidth : x / innerWidth;
    return (k - q) / SOFT;
  }
  function stamp(ctx, src, how) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = how;
    ctx.drawImage(src, 0, 0, src.width * DOT, src.height * DOT);
    ctx.restore();
  }
  function paint() {
    const t = calm ? 2 : secs();
    if (sweep && !out && t > sweep.at + SWEEP) {
      if (sweep.fresh) cells = sweep.fresh;
      sweep = null;
    }
    wall(g, cells, t);
    if (!sweep) return;
    const w = dots.width;
    const h = dots.height;
    const dg = dots.getContext('2d');
    const tg = tint.getContext('2d');
    const di = dg.createImageData(w, h);
    const ti = tg.createImageData(w, h);
    const dp = new Uint32Array(di.data.buffer);
    const tp = new Uint32Array(ti.data.buffer);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = reach((x + 0.5) * DOT, (y + 0.5) * DOT, t);
        const b = BAYER[y & 7][x & 7];
        if (v - LEAD / SOFT > b) dp[y * w + x] = 0xff000000;
        else if (v > b) tp[y * w + x] = sweep.ink;
      }
    dg.putImageData(di, 0, 0);
    tg.putImageData(ti, 0, 0);
    if (sweep.fresh) {
      const lg = layer.getContext('2d');
      wall(lg, sweep.fresh, t);
      stamp(lg, dots, 'destination-in');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(layer, 0, 0);
    } else stamp(g, dots, out ? 'destination-out' : 'destination-in');
    stamp(g, tint, 'source-over');
  }

  let over = null;
  let raf = 0;
  let last = 0;
  let wave = 3.2;
  let turns = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 30) return; // ~30 quadros por segundo bastam
    last = now;
    const t = secs();
    if (t > wave && !out) {
      // a cada poucos segundos a mancha troca o mural, cada vez de um lado;
      // o quadrado embaixo do mouse não muda
      const side = ++turns % 2;
      sweep = { at: t, side, ink: side ? BLUE : RED, fresh: cells.map((c) => dress({ ...c }, c.turn + (c.col === over?.col && c.row === over.row ? 0 : 1))) };
      wave = t + 3.6;
    }
    paint();
  }

  // no meio da varrida vale a arte que está à vista naquele ponto
  const at = (e) => {
    const list = sweep?.fresh && reach(e.clientX, e.clientY, secs()) - LEAD / SOFT > 0.5 ? sweep.fresh : cells;
    return list.find((c) => c.col === Math.floor(e.clientX / s) && c.row === Math.floor((e.clientY - oy) / s));
  };
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const c = at(e);
    if (c !== over) ((over = c), calm && paint());
  });
  cv.addEventListener('pointerleave', () => ((over = null), calm && paint()));
  cv.addEventListener('click', (e) => {
    const c = at(e);
    if (c) finish('pick', c.art, c);
  });
  first.addEventListener('click', () => finish('first'));
  known.addEventListener('click', () => finish('known'));

  const onKey = (e) => {
    e.stopPropagation(); // os atalhos da aba ficam quietos atrás
    if (e.key === 'Escape') return finish('known');
    if (e.key !== 'Tab') return;
    const list = [first, known, pt, en];
    const i = list.indexOf(document.activeElement);
    e.preventDefault();
    list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', layout);

  function finish(answer, tab, c) {
    if (out) return;
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* sem armazenamento: não aparece nesta visita de novo */
    }
    if (sweep?.fresh) cells = sweep.fresh;
    out = true;
    if (!calm) sweep = { at: secs(), ink: answer === 'known' ? BLUE : RED, from: c ? [(c.col + 0.5) * s, (c.row + 0.5) * s + oy] : [innerWidth / 2, innerHeight] };
    over = null;
    root.classList.add('is-leaving');
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', layout);
    offLang?.();
    done(answer, tab);
    setTimeout(() => {
      cancelAnimationFrame(raf);
      root.remove();
      if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true });
    }, calm ? 200 : SWEEP * 1000);
  }

  layout();
  document.fonts?.ready.then(() => root.isConnected && !out && layout());
  if (!calm) raf = requestAnimationFrame(loop);
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
