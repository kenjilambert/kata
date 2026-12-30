// Guia da primeira visita, e um menor na primeira vez em cada aba
// (guideTabs.js): paradas curtas apontando pros botões de verdade. Não trava a página (dá pra mexer com ele aberto), pula a qualquer
// hora e aparece uma vez só; quem pula não vê mais nenhum sozinho. Fica anotado no navegador da pessoa, sem cookie.
import { isDesktop } from '../core/desktop.js';
import { getLang, onLangChange, words } from '../core/i18n.js';
import { openTab } from '../core/gallery.js';
import { TAB_STOPS, ART } from './guideTabs.js';
import { track } from '../core/usage.js';
import { DUR, EASE, play, leave } from './motion.js';

const KEY = 'kata-guia';
const KEY_TABS = 'kata-guia-abas'; // abas já vistas, ou 'off'
const read = (k) => {
  try {
    return localStorage.getItem(k) || '';
  } catch {
    return 'off'; // sem armazenamento ele voltaria a cada visita: melhor não abrir
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* idem */
  }
};
const markTab = (id) => id && read(KEY_TABS) !== 'off' && write(KEY_TABS, [...new Set([...read(KEY_TABS).split(',').filter(Boolean), id])].join());
const L = {
  pt: {
    label: 'Tutorial', skip: 'Pular tutorial', next: 'Próximo', start: 'Começar', studioGo: 'Abrir o Studio', all: 'Tutorial geral', done: 'Entendi', step: (a, b) => `Passo ${a} de ${b}`,
    modes: ['Troque de modo aqui', 'Cada ícone é um modo. Clique no nome pra ver a lista inteira.'],
    modesFew: ['Troque de modo aqui', 'Clique pra ver todos os modos.'],
    modesTouch: ['Troque de modo aqui', 'Toque pra ver todos os modos.'],
    panel: ['Ajustes do modo', 'A prévia atualiza enquanto você ajusta.'],
    panelTouch: ['Ajustes do modo', 'Cada botão abre um grupo de ajustes. Toque de novo pra fechar.'],
    lucky: ['Aleatório', 'Sorteia os ajustes. A seta volta pra versão anterior.'],
    save: ['Salvar e exportar', 'O marcador guarda na Galeria. Os botões da última fila baixam o arquivo.'],
    saveTouch: ['Salvar e exportar', 'Aqui você guarda na Galeria ou baixa a imagem e o vídeo.'],
    studio: ['Studio: editor de imagem', 'Abre foto e vídeo, com camadas, distorção e dither.'],
  },
  en: {
    label: 'Tutorial', skip: 'Skip tutorial', next: 'Next', start: 'Start now', studioGo: 'Open Studio', all: 'Full tutorial', done: 'Got it', step: (a, b) => `Step ${a} of ${b}`,
    modes: ['Switch modes here', 'Each icon is a mode. Click the name to see the full list.'],
    modesFew: ['Switch modes here', 'Click to see every mode.'],
    modesTouch: ['Switch modes here', 'Tap to see every mode.'],
    panel: ['Mode settings', 'The preview updates as you adjust.'],
    panelTouch: ['Mode settings', 'Each button opens a group of settings. Tap again to close.'],
    lucky: ['Randomize', 'Randomizes the settings. The arrow goes back to the previous version.'],
    save: ['Save and export', 'The bookmark keeps it in your Gallery. The buttons in the last row download the file.'],
    saveTouch: ['Save and export', 'Keep it in your Gallery, or download the image and the video.'],
    studio: ['Studio: image editor', 'Opens photos and video, with layers, distortion and dither.'],
  },
};
const tl = (k) => words(L)[k];

const STEPS = [
  ['modes', ['.mode-trigger']],
  ['panel', ['.pp-tabs', '#app :is(.gi-controls, .mo-controls)']],
  ['lucky', ['.pp-star', '.dk-star']],
  ['save', ['.pp-out', '.ob-dock']],
  ['studio', ['.phone-pins .is-studio', '#module-tab-studio']],
];
const phone = matchMedia('(max-width: 768px)');
const shown = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden';
};
const targetOf = (sels) => sels.flatMap((s) => [...document.querySelectorAll(s)]).find(shown);
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

// a parada de uma aba vira [nome, seletores, textos]
const tabStops = (id) =>
  (TAB_STOPS[id] || []).map(([where, ptAny, enAny, ptTouch, enTouch]) => [where, phone.matches && ptTouch ? ptTouch : ptAny, phone.matches && enTouch ? enTouch : enAny]).map(([where, pt, en]) => ['', where === 'art' ? ART : Array.isArray(where) ? where : [`.pp-tab[data-tab="${where}"]`, `#app .control-section[data-section-id="${where}"]`], { pt, en }]);

let close = null;
let current = ''; // a aba aberta agora

/** @param {string} [tab] só o guia desta aba; sem isto, o geral */
export function startGuide(tab, { asked = false, intro: withIntro = true } = {}) {
  close?.();
  const intro = tabStops(current)[0];
  const all = tab ? tabStops(tab) : [...(withIntro && intro && current !== 'gallery' ? [intro] : []), ...STEPS];
  if (!tab) write(KEY, '1');
  markTab(tab || current);
  // a seção de outra aba do painel conta: na vez dela, a aba abre
  const inTab = (e) => !phone.matches && e.matches('.st-tabbed > .control-section');
  const steps = all.filter(([, sels]) => [...document.querySelectorAll(sels.join())].some((e) => e.getClientRects().length || inTab(e)));
  if (!steps.length) return;
  let i = 0;
  let going = 0;
  const from = document.activeElement;
  const ring = make('div', 'guide-ring');
  const card = make('section', 'guide-card');
  card.setAttribute('role', 'dialog');
  card.tabIndex = -1;
  const marks = make('div', 'guide-marks');
  steps.forEach(() => marks.append(make('i')));
  const title = make('h2');
  title.id = 'guide-title';
  const text = make('p');
  text.id = 'guide-text';
  card.setAttribute('aria-labelledby', title.id);
  card.setAttribute('aria-describedby', text.id);
  const btn = (cls, run) => {
    const b = make('button', 'guide-btn ' + cls);
    b.type = 'button';
    b.addEventListener('click', run);
    return b;
  };
  // o botão grande fica sempre no mesmo lugar: no fim ele termina o tutorial,
  // e o pequeno oferece o que vem depois (o Studio, ou o tutorial geral)
  const skip = btn('is-quiet', () => {
    const last = i === steps.length - 1;
    track('guia', `${tab || 'geral'} ${last ? 'terminou' : `pulou no passo ${i + 1}`}`);
    end();
    if (!last && !asked) write(KEY_TABS, 'off');
    if (last) tab ? startGuide(undefined, { intro: false }) : openTab('studio'); // a aba ele acabou de ver
  });
  const next = btn('is-main', () => (i < steps.length - 1 ? (i++, paint()) : (track('guia', `${tab || 'geral'} terminou`), end())));
  const row = make('div', 'guide-row');
  row.append(skip, next);
  card.append(marks, title, text, row);
  document.body.append(ring, card);

  function paint() {
    const id = steps[i][0];
    const [a, b] = (steps[i][2] && words(steps[i][2])) || (phone.matches && tl(id + 'Touch')) || (matchMedia('(max-width: 1199px)').matches && tl(id + 'Few')) || tl(id);
    const lastOne = i === steps.length - 1;
    title.textContent = a;
    text.textContent = b;
    skip.textContent = lastOne ? tl(tab ? 'all' : 'studioGo') : tl('skip');
    skip.hidden = lastOne && !!tab && !asked;
    next.textContent = lastOne ? tl(tab ? 'done' : 'start') : tl('next');
    open();
    bring();
    // desliza só de uma parada pra outra; na rolagem o anel anda grudado
    ring.classList.add('is-going');
    clearTimeout(going);
    going = setTimeout(() => ring.classList.remove('is-going'), 260);
    // a seção que acabou de abrir ainda está crescendo
    const at = i;
    for (const ms of [300, 700]) setTimeout(() => close === end && at === i && bring(), ms);
    marks.setAttribute('role', 'img');
    marks.setAttribute('aria-label', tl('step')(i + 1, steps.length));
    [...marks.children].forEach((m, n) => m.classList.toggle('is-on', n <= i));
    place(true);
  }

  // a barra de salvar dobrada: abre no passo dela e volta a dobrar depois
  let unfolded = false;
  const dockAt = (want) => {
    if (want === unfolded) return;
    const fold = document.querySelector(want ? '.ob-dock.is-folded .dk-fold' : '.ob-dock:not(.is-folded) .dk-fold');
    if (want && !fold) return;
    unfolded = want;
    fold?.click();
  };
  // seção fechada: abre, pra mostrar do que o texto fala
  function open() {
    dockAt(steps[i][0] === 'save');
    const away = [...document.querySelectorAll(steps[i][1].join())].find((e) => inTab(e) && !e.getClientRects().length);
    away?.dispatchEvent(new CustomEvent('kata:show'));
    const el = steps[i][1].flatMap((s) => [...document.querySelectorAll(s)]).find((e) => e.getClientRects().length);
    if (el?.matches('.control-section')) el.querySelector('.control-section-toggle[aria-expanded="false"]')?.click();
  }
  // a seção pode estar lá embaixo no painel: traz pra vista, acima da barra azul
  function bring() {
    const el = steps[i][1].flatMap((s) => [...document.querySelectorAll(s)]).find((e) => e.getClientRects().length);
    const panel = el?.closest('.gi-controls, .mo-controls, .pp-tabs');
    if (!panel || el === panel || el.closest('.ob-dock')) return;
    const box = scroller(el, panel);
    if (box.matches('.pp-tabs')) return el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
    box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 24 - lid(box, el), behavior: 'instant' });
  }
  // quem rola de verdade: no Studio é uma lista dentro do painel
  const scroller = (el, panel) => {
    for (let e = el.parentElement; e && e !== panel; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    return panel;
  };
  // barras presas no alto do painel: os passos (Início, Desenho, Cores), Objeto
  // e Fundo, Efeitos e Ajustar. Só contam as que vêm antes do que se mostra
  const bars = (box, el) => [...box.querySelectorAll('.st-nav, .ob-switch, .ph-tabs, .ph-lefttabs, .ph-fxs')].filter((e) => !e.contains(el) && !el.contains(e) && e.getClientRects().length && getComputedStyle(e).position === 'sticky' && e.compareDocumentPosition(el) & 4);
  // até onde elas descem quando o painel está rolado
  const lid = (box, el) => {
    const pad = parseFloat(getComputedStyle(box).paddingTop) || 0;
    return Math.max(0, ...bars(box, el).map((e) => pad + (parseFloat(getComputedStyle(e).top) || 0) + e.offsetHeight));
  };
  // só o pedaço que aparece: a seção pode passar por baixo da barra
  function seen(el) {
    const r = el.getBoundingClientRect();
    const panel = el.closest('.gi-controls, .mo-controls');
    if (!panel || el === panel || el.closest('.ob-dock')) return r;
    const box = scroller(el, panel);
    const b = box.getBoundingClientRect();
    const dock = panel.querySelector('.ob-dock')?.getBoundingClientRect();
    // sobra o anel dos dois lados: ele nunca encosta na barra nem sai do painel
    const top = Math.max(r.top, b.top + 10, ...bars(box, el).map((e) => e.getBoundingClientRect().bottom + 10));
    const bottom = Math.min(r.bottom, (dock?.height && dock.top > b.top ? dock.top : b.bottom) - 12);
    const wide = panel.getBoundingClientRect();
    const left = Math.max(r.left, wide.left + 10);
    return bottom - top < 24 ? null : new DOMRect(left, top, Math.min(r.right, wide.right - 10) - left, bottom - top);
  }

  // anel e cartão seguem o botão de verdade: o painel rola, a janela muda
  let was = '';
  function place(jump) {
    // menu aberto: o cartão espera ele fechar
    const busy = !!document.querySelector('.mode-panel.open, .pp-sheet, dialog[open]');
    card.style.visibility = ring.style.visibility = busy ? 'hidden' : '';
    const el = targetOf(steps[i][1]);
    const r = el && seen(el);
    const sig = r ? [r.left, r.top, r.width, r.height, innerWidth, innerHeight, card.offsetHeight].map(Math.round).join() : 'none';
    if (sig === was && !jump) return;
    was = sig;
    ring.hidden = !r;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    let x = (innerWidth - w) / 2;
    let y = (innerHeight - h) / 2;
    if (r) {
      const p = 6;
      const L0 = Math.max(4, r.left - p);
      const T0 = Math.max(4, r.top - p);
      const R0 = Math.min(innerWidth - 4, r.right + p);
      const B0 = Math.min(innerHeight - 4, r.bottom + p);
      const cs = getComputedStyle(el);
      Object.assign(ring.style, { left: `${L0}px`, top: `${T0}px`, width: `${R0 - L0}px`, height: `${B0 - T0}px`, borderRadius: `${Math.min((B0 - T0) / 2, (parseFloat(cs.borderTopLeftRadius) || 0) + p)}px` });
      const gap = 14;
      // no painel do computador o cartão fica do lado, sem tapar os botões
      const panel = !phone.matches && el.closest('.gi-controls, .mo-controls')?.getBoundingClientRect();
      const side = panel && panel.right + gap + w < innerWidth - 12;
      if (side) y = Math.max(12, Math.min(innerHeight - h - 12, r.top + r.height / 2 - h / 2));
      else if (B0 + gap + h < innerHeight - 12) y = B0 + gap;
      else if (T0 - gap - h > 12) y = T0 - gap - h;
      // no celular a arte ocupa a tela: o cartão desce pra ela aparecer
      else if (phone.matches) y = Math.min(innerHeight - 76, B0) - h - 12;
      else y = Math.max(12, Math.min(innerHeight - h - 12, r.top + r.height / 2 - h / 2));
      const beside = !phone.matches && y !== B0 + gap && y !== T0 - gap - h;
      x = side ? panel.right + gap : beside ? (R0 + gap + w < innerWidth - 12 ? R0 + gap : L0 - gap - w) : r.left + r.width / 2 - w / 2;
    }
    x = Math.max(12, Math.min(innerWidth - w - 12, x));
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  }
  let raf = requestAnimationFrame(function follow() {
    place(false);
    raf = requestAnimationFrame(follow);
  });

  const onKey = (e) => {
    // Tab dá a volta no cartão; Esc fecha e devolve o foco pra página
    if (e.key === 'Tab' && card.contains(document.activeElement)) {
      const list = [...card.querySelectorAll('button, a[href], input')].filter((b) => b.offsetParent && !b.disabled);
      if (!list.length) return;
      e.preventDefault();
      const at = list.indexOf(document.activeElement);
      return void list[at < 0 && e.shiftKey ? list.length - 1 : (at + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
    }
    if (e.key !== 'Escape' || document.querySelector('dialog[open], .mode-panel:not([hidden]), [aria-modal=true]')) return;
    e.stopPropagation();
    if (!asked && i < steps.length - 1) write(KEY_TABS, 'off');
    end();
  };
  document.addEventListener('keydown', onKey, true);
  const offLang = onLangChange(paint);
  function end() {
    if (!close) return;
    close = null;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey, true);
    offLang();
    dockAt(false);
    ring.remove();
    leave(card, card, () => card.remove());
    if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true });
  }
  end.tab = tab;
  // trocou de modo no meio do tutorial geral: o passo dos modos está feito, e os
  // outros apontam pros botões da aba nova
  end.moved = () => {
    const at = steps.findIndex(([k]) => k === 'panel');
    if (i < at) i = at;
    paint();
  };
  close = end;
  paint();
  play(card, [{ opacity: 0, transform: 'translateY(10px) scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: DUR.slow, easing: EASE.out });
  // o foco fica no cartão: Tab chega nos botões, e nada parece já escolhido
  card.focus({ preventScroll: true });
}

// Quem chega por um link vê a arte, não o guia
let linked = /^#[\w-]+=|^#studio-dia/.test(location.hash);

/** Chamado sempre que uma aba termina de abrir. */
export function tabOpened(id) {
  if (id === current) return;
  current = id;
  if (close?.tab) close();
  else if (close) setTimeout((was) => close === was && was.moved(), 500, close);
  if (isDesktop || linked || close || document.querySelector('.opening:not(.is-leaving)')) return; // a abertura responde antes
  const first = !read(KEY);
  if (!first && (read(KEY_TABS) === 'off' || read(KEY_TABS).split(',').includes(id))) return;
  // espera a aba assentar; se a pessoa já mudou de aba, deixa pra próxima
  const t0 = performance.now();
  const wait = setInterval(() => {
    if (current !== id || close || performance.now() - t0 > 15000) return clearInterval(wait);
    if (document.hidden || !targetOf(id === 'gallery' ? ['.gl-page'] : ['.pp-tabs', '.ob-dock'])) return;
    clearInterval(wait);
    setTimeout(() => current === id && !close && startGuide(first ? undefined : id), first ? 700 : 450);
  }, 200);
}
/** A resposta da abertura: primeira vez, já conhece, ou escolheu uma arte. */
export function answerGuide(answer, tab) {
  if (answer === 'known') {
    write(KEY, '1');
    write(KEY_TABS, 'off');
  } else if (answer === 'first') {
    linked = false; // pediu o guia: vale mesmo pra quem chegou por um link
    write(KEY, '');
    write(KEY_TABS, '');
  } else if (answer === 'photo') {
    // veio com a foto na mão: nada de tutorial na frente dela
    write(KEY, '1');
    if (read(KEY_TABS) !== 'off') write(KEY_TABS, [...new Set([...read(KEY_TABS).split(',').filter(Boolean), tab])].join(','));
  }
  close?.();
  if (tab && tab !== current) return openTab(tab);
  const id = current;
  current = '';
  if (id) tabOpened(id);
}
/** A abertura voltou pra tela: o tutorial sai da frente. */
export const endGuide = () => close?.();
export const askGuide = () => startGuide(current, { asked: true });
export const guideLabel = () => tl('label');
