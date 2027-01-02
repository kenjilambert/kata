// A ordem do painel é a mesma em toda aba, e segue quem está fazendo a peça:
//   Início (o pronto, o formato, a foto), Editar, Cores, Animar, Efeitos, Exportar.
// Cada passo é uma aba com ícone e nome, como no Dataviz: uma coisa por vez, e
// quem escolheu um preset sabe pra onde ir pra mudar.
import { getLang, words } from '../core/i18n.js';
import { play } from './motion.js';
import { sectionFace, stepIcon } from './phoneSheet.js';

const L = {
  pt: { nav: 'Passos do painel', start: 'Início', draw: 'Editar', color: 'Cores', move: 'Animar', fx: 'Efeitos', test: 'Testar', end: 'Exportar', presets: 'Presets' },
  en: { nav: 'Panel steps', start: 'Start', draw: 'Edit', color: 'Colors', move: 'Motion', fx: 'Effects', test: 'Try it', end: 'Export', presets: 'Presets' },
};
const tl = (k) => words(L)[k];
export const STEPS = ['start', 'draw', 'color', 'move', 'fx', 'test', 'end'];
// dentro de cada passo, a ordem; o que não está aqui é desenho, na ordem da aba
const IDS = {
  start: ['presets', 'da-looks', 'format', 'source', 'vid-crop', 'reference'],
  color: ['theme', 'colors', 'appearance', 'da-light', 'scan-color', 'harmony', 'gr-tone'],
  move: ['da-3d', 'gr-motion', 'vid-motion', 'tile-motion', 'tx-motion', 'tp-motion', 'il-motion', 'da-motion', 'scan-move', 'grow-move', 'ink-move', 'moves', 'apart', 'camera', 'framing', 'audio'],
  fx: ['finish', 'effects', 'il-fx', 'loose', 'poster'],
  test: ['tx-try'],
  end: ['share', 'export', 'record'],
};
const LATE = ['shapes']; // fecham o desenho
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

/**
 * Painel em abas, um assunto por vez, com ícone e nome em cima. No celular quem
 * faz isso é a folha (phoneSheet.js), com as mesmas seções e os mesmos nomes.
 * @param {HTMLElement} sidebar as seções já na ordem
 * @param {{ id: string, now: string, onShow: (k: string) => void }} o
 */
export function tabPanel(sidebar, { id, now, onShow }) {
  sidebar.style.overflowAnchor = 'none'; // quem segura a rolagem é a aba (e o holdPlace)
  const secs = [...sidebar.querySelectorAll(':scope > .control-section[data-section-id]')];
  const nav = document.createElement('div');
  nav.className = 'st-nav st-tabs';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', tl('nav'));
  sidebar.classList.add('st-tabbed');
  const tabs = secs.map((sec) => {
    const k = sec.dataset.sectionId;
    const { icon, name } = sectionFace(id, k, sec.querySelector('.control-section-title').textContent);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-tab';
    b.dataset.tab = k;
    b.setAttribute('role', 'tab');
    b.innerHTML = icon;
    b.append(Object.assign(document.createElement('span'), { textContent: name }));
    b.addEventListener('click', () => show(k, true));
    sec.addEventListener('kata:show', () => show(k, true));
    // a aba já é o abrir e fechar: a seção dela nunca fica recolhida
    // com chave no título, abrir é ligar: isso fica pra pessoa
    if (sec.matches('.collapsed:not(.is-off)')) sec.querySelector('.control-section-toggle')?.click();
    nav.append(b);
    return b;
  });
  function show(k, moved) {
    tabs.forEach((b, i) => {
      const on = b.dataset.tab === k;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      secs[i].classList.toggle('is-shown', on);
    });
    if (!moved) return;
    onShow(k);
    for (const pad of sidebar.querySelectorAll(':scope > .hold-room, :scope > .hold-top')) pad.remove();
    sidebar.scrollTop = 0;
    const sec = secs.find((x) => x.dataset.sectionId === k);
    play(sec, [{ transform: 'translateY(10px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }]);
  }
  nav.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(document.activeElement) + d + tabs.length) % tabs.length];
    next.click();
    next.focus();
  });
  sidebar.prepend(nav);
  show(secs.some((x) => x.dataset.sectionId === now) ? now : secs[0].dataset.sectionId);
}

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
  const nav = navOf(sidebar);
  sidebar.prepend(nav);
  // Objeto ou Fundo: a chave fica logo abaixo das abas em que ela escolhe algo
  const pair = sidebar.querySelector(':scope > .ob-switch');
  if (pair) nav.after(pair);
}

// a aba aberta em cada modo: o painel é refeito a cada escolha e volta nela
const kept = new Map();

function navOf(sidebar) {
  const nav = document.createElement('div');
  nav.className = 'st-nav st-tabs is-steps';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', tl('nav'));
  sidebar.classList.add('st-tabbed', 'st-steps');
  const parts = [...sidebar.querySelectorAll(':scope > [data-step]:not(.ob-switch)')];
  const list = STEPS.filter((s) => parts.some((el) => el.dataset.step === s && !el.hidden));
  const key = parts.map((el) => el.dataset.sectionId).filter((k) => k && !['presets', 'format', 'theme', 'colors', 'export', 'finish'].includes(k)).slice(0, 2).join();
  nav.style.setProperty('--tabs', String(list.length));
  const pair = sidebar.querySelector(':scope > .ob-switch');
  const tabs = list.map((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'st-tab';
    b.dataset.to = s;
    b.setAttribute('role', 'tab');
    b.innerHTML = stepIcon(s);
    b.append(Object.assign(document.createElement('span'), { textContent: tl(s) }));
    b.addEventListener('click', () => show(s, true));
    nav.append(b);
    return b;
  });
  for (const el of parts) el.addEventListener('kata:show', () => show(el.dataset.step, false));
  function show(s, moved) {
    kept.set(key, s);
    // trocar o tipo (cubo, estrutura, scan) muda as seções: o painel fica no mesmo passo
    sidebar.dataset.at = s;
    for (const b of tabs) {
      const on = b.dataset.to === s;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    pair?.classList.toggle('is-away', s === 'start' || s === 'end');
    const mine = parts.filter((el) => (el.classList.toggle('is-shown', el.dataset.step === s), el.dataset.step === s));
    if (!moved) return;
    for (const pad of sidebar.querySelectorAll(':scope > .hold-room, :scope > .hold-top')) pad.remove();
    sidebar.scrollTop = 0;
    // toda fechada, a primeira abre: quem veio até aqui quer mexer
    const secs = mine.filter((el) => el.classList.contains('control-section'));
    if (secs.length && secs.every((el) => el.classList.contains('collapsed')) && !secs[0].classList.contains('is-off')) secs[0].querySelector('.control-section-toggle')?.click();
    for (const el of mine) play(el, [{ transform: 'translateY(10px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }]);
  }
  nav.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = tabs[(tabs.indexOf(document.activeElement) + d + tabs.length) % tabs.length];
    next.click();
    next.focus();
  });
  show(list.includes((sidebar.dataset.at || kept.get(key))) ? (sidebar.dataset.at || kept.get(key)) : list[0]);
  return nav;
}
