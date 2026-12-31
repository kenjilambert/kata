// Atalhos de teclado iguais em toda aba, e a janelinha que lista todos.
// Cada aba diz o que sabe fazer; tecla sem ação não faz nada nem aparece na lista.
import { isDesktop } from '../core/desktop.js';
import { getLang, words } from '../core/i18n.js';
import { leave } from './motion.js';
import { askGuide } from './guide.js';
import { macKeys } from '../core/keys.js';

const L = {
  pt: { title: 'Atalhos', close: 'Fechar', open: 'Atalhos do teclado', lucky: 'Sorte', shuffle: 'Embaralhar o layout', save: 'Guardar na galeria', project: 'Salvar projeto', openProject: 'Abrir projeto', png: 'Baixar PNG', copy: 'Copiar imagem', undo: 'Desfazer', redo: 'Refazer', reset: 'Começar de novo', theme: 'Trocar de tema', pause: 'Pausar e continuar', words: 'Tirar e pôr o título', fullscreen: 'Tela cheia', help: 'Esta lista', find: 'Buscar qualquer coisa', spaceKey: 'Espaço', guide: 'Ver o tutorial', films: 'Ver os vídeos', page: '/sobre/#videos' },
  en: { title: 'Shortcuts', close: 'Close', open: 'Keyboard shortcuts', lucky: 'Lucky', shuffle: 'Shuffle the layout', save: 'Save to gallery', project: 'Save project', openProject: 'Open project', png: 'Download PNG', copy: 'Copy image', undo: 'Undo', redo: 'Redo', reset: 'Start over', theme: 'Change theme', pause: 'Pause and resume', words: 'Hide and show the title', fullscreen: 'Full screen', help: 'This list', find: 'Search anything', spaceKey: 'Space', guide: 'See the tutorial', films: 'Watch the videos', page: '/en/#videos' },
};
const tl = (k) => words(L)[k];
export const actionName = tl;
export const currentActions = () => active;
export const shortcutsLabel = () => tl('open');

const FIELD = 'input, textarea, select, [contenteditable]';
// com o foco num destes, Espaço aciona o próprio controle
const ACTIVE = 'button, a[href], summary, label, [role=slider], [role=switch], [role=radio], [role=tab], [role=option], [role=menuitem], [role=button]';
const BLOCKED = '.mode-panel:not([hidden]), dialog[open], .draw-overlay, [role=dialog][aria-modal=true]';

let active = null; // as ações da aba aberta

export function toggleFullscreen(el) {
  if (document.fullscreenElement) return document.exitFullscreen?.();
  return el?.requestFullscreen?.()?.catch?.(() => {});
}

/**
 * @param {object} actions  { lucky, save, png, copy, undo, redo, pause, stage: () => el, theme: (±1) => void }
 * @param {() => boolean} [skip]  true quando as teclas são de outra coisa agora
 * @returns {() => void} desliga
 */
export function bindShortcuts(actions, skip) {
  const step = (d) => (actions.theme ? actions.theme(d) : document.querySelector(`#app [data-theme-step="${d}"]`)?.click());
  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.target?.closest?.(FIELD) || document.querySelector(BLOCKED) || skip?.()) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let run = null;
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z' && !e.shiftKey) run = actions.undo;
      else if ((k === 'z' && e.shiftKey) || k === 'y') run = actions.redo;
      // com texto selecionado, Ctrl+C copia o texto
      else if (k === 's' && !e.shiftKey && !e.repeat && !isDesktop) run = () => import('./projectRow.js').then((m) => m.keepProject());
      else if (k === 's' && e.shiftKey && !e.repeat && !isDesktop) run = () => import('./projectRow.js').then((m) => m.keepProjectAs());
      else if (k === 'o' && !e.shiftKey && !e.repeat && !isDesktop) run = () => document.dispatchEvent(new Event('kata:open'));
      else if (k === 'c' && !e.shiftKey && !e.repeat && !String(getSelection() || '')) run = actions.copy;
    } else if (e.repeat) return;
    else if (actions.handSpace && k === 'l' && e.shiftKey) run = actions.lucky;
    else if (k === ' ') run = actions.handSpace || e.target?.closest?.(ACTIVE) ? null : actions.lucky;
    else if (k === 'r') run = actions.shuffle;
    else if (k === 's') run = actions.save;
    else if (k === 'e') run = actions.png;
    else if (k === 'p') run = actions.pause;
    else if (k === 't') run = actions.words;
    else if (k === 'f') run = actions.stage && (() => toggleFullscreen(actions.stage()));
    else if (k === '[') run = () => step(-1);
    else if (k === ']') run = () => step(1);
    if (!run) return;
    e.preventDefault();
    run();
  }
  active = actions;
  window.dispatchEvent(new Event('kata:actions'));
  window.addEventListener('keydown', onKey);
  return () => {
    window.removeEventListener('keydown', onKey);
    if (active === actions) (active = null), window.dispatchEvent(new Event('kata:actions'));
  };
}

export function openShortcuts() {
  document.querySelector('dialog.keys-dialog')?.close();
  const a = active || {};
  const rows = [
    [a.shuffle, ['R'], 'shuffle'],
    [a.lucky, a.handSpace ? ['Shift', 'L'] : [tl('spaceKey')], 'lucky'],
    [a.save, ['S'], 'save'],
    [a.png, ['E'], 'png'],
    [active && !isDesktop, ['Ctrl', 'S'], 'project'],
    [active && !isDesktop, ['Ctrl', 'O'], 'openProject'],
    [a.copy, ['Ctrl', 'C'], 'copy'],
    [a.undo, ['Ctrl', 'Z'], 'undo'],
    [a.redo, ['Ctrl', 'Shift', 'Z'], 'redo'],
    [active, ['[', ']'], 'theme'],
    [a.pause, ['P'], 'pause'],
    [a.words, ['T'], 'words'],
    [a.stage, ['F'], 'fullscreen'],
    [true, ['Ctrl', 'K'], 'find'],
    [true, ['?'], 'help'],
  ].filter(([on]) => on);
  const d = document.createElement('dialog');
  d.className = 'keys-dialog';
  d.setAttribute('aria-label', tl('title'));
  const h = document.createElement('h2');
  h.textContent = tl('title');
  // a aba pode ter a lista dela (o Studio tem uma tecla por ferramenta)
  const groups = [[null, rows], ...(a.moreKeys?.() || []).map(([name, list]) => [name, list.map(([keys, word]) => [true, keys, word])])];
  const lists = groups.flatMap(([name, list]) => {
    const dl = document.createElement('dl');
    if (name) dl.append(Object.assign(document.createElement('h3'), { textContent: name }));
    fill(dl, list, !name);
    return dl;
  });
  d.classList.toggle('is-wide', lists.length > 1);
  function fill(dl, rows, own) {
  for (const [, keys, name] of rows) {
    const dt = document.createElement('dt');
    keys.forEach((k) => {
      const el = document.createElement('kbd');
      el.textContent = macKeys(k);
      dt.appendChild(el);
    });
    const dd = document.createElement('dd');
    dd.textContent = own ? tl(name) : name;
    const line = document.createElement('div');
    line.append(dt, dd);
    dl.append(line);
  }
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'control-button control-button-primary';
  close.textContent = tl('close');
  const shut = () => !d.inert && leave(d, d, () => d.close());
  close.addEventListener('click', shut);
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'control-button keys-guide';
  again.textContent = tl('guide');
  again.addEventListener('click', () => (d.close(), askGuide()));
  // os vídeos moram na página de apresentação, que abre em outra aba
  const films = document.createElement('a');
  films.className = 'control-button keys-guide';
  films.textContent = tl('films');
  films.href = isDesktop ? `https://kata.kenjilambert.com${tl('page')}` : tl('page');
  films.target = '_blank';
  films.rel = 'noopener';
  const all = document.createElement('div');
  all.className = 'keys-all';
  all.append(...lists);
  const does = document.createElement('div');
  does.className = 'keys-do';
  does.append(films, again, close);
  d.append(h, all, does);
  // clique fora fecha
  d.addEventListener('click', (e) => e.target === d && shut());
  d.addEventListener('cancel', (e) => {
    e.preventDefault(); // Esc: some do mesmo jeito que no botão
    shut();
  });
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

// "?" vale em qualquer aba, inclusive na Galeria
export function listenHelpKey() {
  window.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.ctrlKey || e.metaKey || e.target?.closest?.(FIELD) || document.querySelector(BLOCKED)) return;
    e.preventDefault();
    openShortcuts();
  });
}
