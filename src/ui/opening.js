// Abertura: um mural de quadrados grandes, cada um com uma arte viva de uma
// aba. As artes trocam em corte seco, em onda, e clicar num deles abre aquela aba. Aparece uma vez,
// pergunta se a pessoa já conhece o Kata, e fica anotado no navegador dela.
import { getLang, setLang, onLangChange, words, langNow, LANGS } from '../core/i18n.js';
import { setPendingImage } from '../core/gallery.js';
import { K, C, R, hash } from './muralArt.js';
import { dress } from './muralMore.js';

const KEY = 'kata-abertura';
const L = {
  pt: {
    say: 'Crie padrões, gráficos, letras, texturas e efeitos com suas fotos, vídeos, sons e tabelas.',
    free: 'Baixe em PNG, SVG ou vídeo. De graça, sem cadastro e sem marca d’água. O que você cria é seu, até pra trabalho pago.',
    photo: 'Abrir minha foto', what: 'O que é o Kata', page: '/sobre/',
    first: 'É minha primeira vez', known: 'Já conheço, pular tutoriais',
    hint: 'Ou clique num exemplo do mural pra abrir.', hintTouch: 'Ou toque num exemplo do mural pra abrir.',
  },
  en: {
    say: 'Make patterns, charts, lettering, textures and effects from your photos, videos, sounds and tables.',
    free: 'Download PNG, SVG or video. Free, no sign‑up, no watermark. What you make is yours, even for paid work.',
    photo: 'Open my photo', what: 'What is Kata', page: '/en/',
    first: 'It’s my first time', known: 'I know Kata, skip tutorials',
    hint: 'Or click an example on the wall to open it.', hintTouch: 'Or tap an example on the wall to open it.',
  },
};
const tl = (k) => words(L)[k];

export function wantsOpening() {
  if (/^#[\w-]+(=|$)/.test(location.hash)) return false; // link: a pessoa veio ver a arte
  try {
    return !localStorage.getItem(KEY);
  } catch {
    return false;
  }
}

/** @param {(answer: 'first'|'known'|'pick'|'photo', tab?: string) => void} done */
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
  root.innerHTML = '<canvas aria-hidden="true"></canvas><section class="opening-card"><h2 id="opening-name">Kata</h2><p class="opening-say"></p><p class="opening-free"></p><button type="button" class="opening-photo"></button><input type="file" accept="image/*,video/*" hidden><button type="button" class="opening-first"></button><button type="button" class="opening-known"></button><div class="opening-foot"><p><span></span> <a></a></p><div class="opening-langs" role="group" aria-label="Idioma / Language">' + LANGS.map(([id, short, name]) => `<button type="button" lang="${id}" data-lang="${id}" aria-label="${name}">${short}</button>`).join('') + '</div></div></section>';
  const cv = root.firstChild;
  const card = root.lastChild;
  const [photo, first, known, ...langs] = card.querySelectorAll('button');
  const what = card.querySelector('a');
  const file = card.querySelector('input');
  const g = cv.getContext('2d');
  const words = () => {
    card.querySelector('.opening-say').textContent = tl('say');
    card.querySelector('.opening-free').textContent = tl('free');
    photo.textContent = tl('photo');
    first.textContent = tl('first');
    known.textContent = tl('known');
    card.querySelector('.opening-foot span').textContent = tl(touch ? 'hintTouch' : 'hint');
    what.textContent = tl('what');
    what.href = tl('page');
    for (const b of langs) b.setAttribute('aria-pressed', String(b.dataset.lang === langNow()));
  };
  for (const b of langs) b.addEventListener('click', () => setLang(b.dataset.lang));
  words();
  const offLang = onLangChange(() => (words(), layout()));
  document.body.append(root);

  let s = 0; // lado do quadrado
  let oy = 0; // no celular o mural desce de um ponto que casa com o cartão
  let cols = 0;
  let rows = 0;
  let dpr = 1;
  let cells = [];
  let out = null; // { at, col, row } quando está saindo
  const t0 = performance.now();
  const secs = () => (performance.now() - t0) / 1000;

  function layout() {
    const w = innerWidth;
    const h = innerHeight;
    cols = w < 560 ? 4 : w < 1000 ? 6 : 8;
    s = Math.ceil(w / cols);
    rows = Math.ceil(h / s) + (w < 560 ? 1 : 0);
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const old = cells;
    cells = [];
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const c = old.find((o) => o.col === col && o.row === row) || { col, row, id: col * 31 + row * 17 + 1, seed: hash(col, row) };
        cells.push(c);
        if (!c.art) dress(c, 0, cells);
      }
    // o cartão ocupa quadrados inteiros do mural, acima da faixa de cookies
    const low = h - ((w > 768 && document.querySelector('.cookie-card')?.offsetHeight) || 0);
    const cw = w < 560 ? 4 : w < 1000 ? 4 : 3;
    card.style.width = `${Math.min(w, cw * s)}px`;
    card.style.height = '';
    const need = Math.min(rows, Math.ceil(card.offsetHeight / s));
    const x = w < 560 ? 0 : 1;
    const y = w < 560 ? Math.max(0, Math.floor(h / s) - need) : Math.max(0, Math.round((h / s - need) / 2));
    const tall = Math.min(low, need * s);
    card.style.height = `${tall}px`;
    oy = w < 560 ? (((h - need * s) % s) - s) % s : 0;
    card.style.left = `${x * s}px`;
    card.style.top = `${w < 560 ? Math.max(0, h - need * s) : Math.max(0, Math.min(low - tall, y * s))}px`;
    paint();
  }

  // corte seco: cada quadrado entra, troca de arte e sai de uma vez
  function paint() {
    const t = calm ? 2 : secs();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const c of cells) {
      if (!calm) {
        if (t < (c.col + c.row) * 0.06) continue;
        if (c.next != null && t >= c.cut) (dress(c, c.next, cells), (c.next = null));
        if (out && t > out.at + 0.08 + Math.hypot(c.col - out.col, c.row - out.row) * 0.05) continue;
      }
      g.save();
      g.translate(c.col * s, c.row * s + oy);
      g.beginPath();
      g.rect(0, 0, s + 0.5, s + 0.5);
      g.clip();
      g.fillStyle = c.bg;
      g.fillRect(0, 0, s + 1, s + 1);
      c.draw(g, s, c, t + c.seed * 9);
      if (c === over) {
        g.strokeStyle = c.bg === R || c.inks[0] === R ? C : R;
        g.lineWidth = 6;
        g.strokeRect(3, 3, s - 6, s - 6);
        // com o mouse em cima, o quadrado diz de que aba ele é
        const name = document.getElementById(`module-tab-${c.art}`)?.textContent.trim();
        if (name) {
          g.font = '700 16px "Space Grotesk", sans-serif';
          g.textAlign = 'left';
          g.textBaseline = 'middle';
          g.fillStyle = g.strokeStyle;
          g.fillRect(3, s - 35, g.measureText(name).width + 22, 32);
          g.fillStyle = K;
          g.fillText(name, 14, s - 18);
        }
      }
      g.restore();
    }
  }
  const turnCell = (c, at) => c.next == null && ((c.cut = at), (c.next = c.turn + 1));

  let over = null;
  let raf = 0;
  let last = 0;
  let wave = 3.2;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 30) return; // ~30 quadros por segundo bastam
    last = now;
    const t = secs();
    if (t > wave && !out) {
      // a cada poucos segundos uma onda troca o mural, cada vez de um lado
      const side = ((wave / 3.4) | 0) % 2;
      for (const c of cells) if (c !== over && hash(c.id, (t * 10) | 0) > 0.35) turnCell(c, t + (side ? c.col : cols - c.col) * 0.09 + c.row * 0.04);
      wave = t + 3.4;
    }
    paint();
  }

  const at = (e) => cells.find((c) => c.col === Math.floor(e.clientX / s) && c.row === Math.floor((e.clientY - oy) / s));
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
  photo.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    if (!file.files[0]) return;
    setPendingImage(file.files[0], 'texture');
    finish('photo', 'texture');
  });
  first.addEventListener('click', () => finish('first'));
  known.addEventListener('click', () => finish('known'));

  const onKey = (e) => {
    e.stopPropagation(); // os atalhos da aba ficam quietos atrás
    if (e.key === 'Escape') return finish('known');
    if (e.key !== 'Tab') return;
    // o aviso de cookies aparece junto: o Tab chega nele também
    const list = [photo, first, known, what, ...langs, ...document.querySelectorAll('.cookie-card button')];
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
    out = { at: secs(), col: c?.col ?? 2, row: c?.row ?? rows / 2 };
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
    }, calm ? 200 : 850);
  }

  layout();
  document.fonts?.ready.then(() => root.isConnected && !out && layout());
  if (!calm) raf = requestAnimationFrame(loop);
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
}
