// A ordem do painel é a mesma em toda aba, e segue quem está fazendo a peça:
//   Início (o pronto, o formato, a foto), Desenho, Cores, Mexer, Final.
// Em cima fica um atalho pra cada passo: quem escolheu um preset sabe pra onde
// ir pra mudar, sem procurar na lista.
import { getLang, words } from '../core/i18n.js';
import { play } from './motion.js';

const L = {
  pt: { nav: 'Passos do painel', start: 'Início', draw: 'Desenho', color: 'Cores', move: 'Mexer', end: 'Final', presets: 'Presets' },
  en: { nav: 'Panel steps', start: 'Start', draw: 'Shape', color: 'Colors', move: 'Motion', end: 'Finish', presets: 'Presets' },
};
const tl = (k) => words(L)[k];
export const STEPS = ['start', 'draw', 'color', 'move', 'end'];
// dentro de cada passo, a ordem; o que não está aqui é desenho, na ordem da aba
const IDS = {
  start: ['presets', 'da-words', 'da-looks', 'format', 'source', 'vid-crop', 'reference', 'da-prep'],
  color: ['theme', 'colors', 'da-look', 'scan-color', 'harmony', 'gr-tone'],
  move: ['da-3d', 'tile-motion', 'tx-motion', 'tp-motion', 'il-motion', 'da-motion', 'scan-move', 'moves', 'apart', 'camera', 'framing', 'audio'],
  end: ['effects', 'il-fx', 'appearance', 'da-light', 'poster', 'finish', 'share', 'export', 'record'],
};
const LATE = ['shapes', 'loose']; // fecham o desenho
export const stepOf = (id) => STEPS.find((s) => IDS[s]?.includes(id)) || 'draw';
const whichStep = (el) => {
  const id = el.dataset.sectionId;
  if (!id) return el.classList.contains('ob-quick') ? 'move' : el.classList.contains('ob-switch') ? 'draw' : 'start';
  return stepOf(id);
};
const rankOf = (el, i) => {
  const id = el.dataset.sectionId || '';
  const s = whichStep(el);
  // o que não é seção abre o passo: a chave Objeto e Fundo, o liga do movimento
  if (!id) return STEPS.indexOf(s) * 1000 - 1 + i * 0.001;
  const at = IDS[s] ? IDS[s].indexOf(id) : LATE.includes(id) ? 500 + LATE.indexOf(id) : i;
  return STEPS.indexOf(s) * 1000 + at;
};

/** Arruma o painel já montado. A barra azul (.ob-dock) continua no pé. */
export function arrangePanel(sidebar, createSection) {
  // duas listas (Objeto e Fundo) viram uma só, com a marca de onde vieram
  for (const pane of sidebar.querySelectorAll(':scope > .ob-pane')) {
    for (const k of [...pane.children]) k.dataset.pane = '1';
    pane.replaceWith(...pane.childNodes);
  }
  const dock = sidebar.querySelector(':scope > .ob-dock');
  // o preset sai da barra de baixar e vira o começo
  const row = dock?.querySelector(':scope > .ob-dock-presets');
  if (row && createSection && !sidebar.querySelector(':scope > [data-section-id="presets"]')) {
    row.className = 'st-presets';
    row.querySelector(':scope > .control-select > .control-label')?.classList.add('visually-hidden');
    sidebar.prepend(createSection(tl('presets'), [row], { id: 'presets' }));
  }
  const all = [...sidebar.children].filter((el) => el !== dock && !el.classList.contains('st-nav'));
  const ranked = all.map((el, i) => ({ el, r: rankOf(el, i) }));
  ranked.sort((a, b) => a.r - b.r);
  let last = '';
  for (const { el } of ranked) {
    const s = whichStep(el);
    el.dataset.step = s;
    el.classList.toggle('st-first', s !== last && !!last);
    last = s;
    sidebar.insertBefore(el, dock || null);
  }
  sidebar.querySelector(':scope > .st-nav')?.remove();
  sidebar.prepend(navOf(sidebar));
}

function navOf(sidebar) {
  const nav = document.createElement('nav');
  nav.className = 'st-nav';
  nav.setAttribute('aria-label', tl('nav'));
  const first = (s) => sidebar.querySelector(`:scope > [data-step="${s}"]:is(.control-section, .ob-switch, .ob-quick)`);
  const btns = STEPS.filter(first).map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-b';
    b.dataset.to = s;
    b.textContent = tl(s);
    b.addEventListener('click', () => {
      const el = first(s);
      if (!el) return;
      // fechada, ela abre: quem veio até aqui quer mexer
      if (el.classList.contains('collapsed')) el.querySelector('.control-section-toggle')?.click();
      held = s;
      const was = sidebar.scrollTop;
      const to = sidebar.scrollTop + el.getBoundingClientRect().top - sidebar.getBoundingClientRect().top - lid(el) - 8;
      // vai direto (o painel é comprido demais pra deslizar) e a seção chega
      sidebar.scrollTop = to;
      play(el, [{ transform: `translateY(${to > was ? 18 : -18}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }]);
      heldAt = sidebar.scrollTop;
      until = performance.now() + 900;
      paint();
    });
    nav.append(b);
    return b;
  });
  // a chave Objeto e Fundo fica presa logo abaixo dos passos
  const lid = (el) => {
    const pair = sidebar.querySelector(':scope > .ob-switch');
    return nav.offsetHeight + (pair && pair !== el && pair.compareDocumentPosition(el) & 4 ? pair.offsetHeight : 0);
  };
  let held = '';
  let heldAt = 0;
  let until = 0;
  const now = () => {
    // o passo clicado fica aceso até a pessoa rolar por conta própria
    if (held && performance.now() < until) heldAt = sidebar.scrollTop; // a seção ainda está abrindo
    if (held && Math.abs(sidebar.scrollTop - heldAt) < 12) return held;
    held = '';
    if (sidebar.scrollTop < 5) return btns[0]?.dataset.to;
    const line = sidebar.getBoundingClientRect().top + nav.offsetHeight + (sidebar.querySelector(':scope > .ob-switch')?.offsetHeight || 0) + 60;
    // no fim da lista, o último passo não chega até em cima
    if (sidebar.scrollTop > 4 && sidebar.scrollHeight - sidebar.clientHeight - sidebar.scrollTop < 6) return btns.at(-1)?.dataset.to;
    let s = btns[0]?.dataset.to;
    for (const b of btns) if (first(b.dataset.to)?.getBoundingClientRect().top <= line) s = b.dataset.to;
    return s;
  };
  function paint() {
    const s = now();
    for (const b of btns) {
      b.classList.toggle('is-on', b.dataset.to === s);
      b.setAttribute('aria-current', b.dataset.to === s ? 'step' : 'false');
    }
  }
  sidebar.stPaint && sidebar.removeEventListener('scroll', sidebar.stPaint);
  sidebar.addEventListener('scroll', (sidebar.stPaint = () => nav.isConnected && paint()), { passive: true });
  requestAnimationFrame(() => nav.isConnected && paint());
  return nav;
}
