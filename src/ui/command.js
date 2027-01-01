// Dois jeitos rápidos de fazer o que a aba já sabe: o botão direito em cima da
// imagem (o que dá pra fazer com ela) e a busca geral (Ctrl+K), que acha modo,
// ação, efeito e controle pelo nome.
import { getLang, words, pick } from '../core/i18n.js';
import { openTab } from '../core/gallery.js';
import { leave } from './motion.js';
import { offDialog } from './offDialog.js';
import { isDesktop } from '../core/desktop.js';
import { keepProject, keepJson, askProject, projectWord } from './projectRow.js';
import { openSettings, settingsLabel } from './settings.js';
import { EFFECT_WORDS, CHART_WORDS, PLACE_WORDS, STUDIO_TOOLS, alike } from '../core/nicknames.js';
import { currentActions, openShortcuts, toggleFullscreen, actionName } from './shortcuts.js';
import { macKeys } from '../core/keys.js';

const L = {
  pt: { find: 'Buscar', ph: 'O que você quer fazer?', none: 'Nada com esse nome neste modo. Ajuste de algo desligado só aparece com a chave ligada.', some: 'Nada com tudo isso junto. O mais perto:', modes: 'Modos', doing: 'Fazer', effects: 'Efeitos', charts: 'Gráficos', here: 'Nesta aba', studioSend: 'Levar pro Studio', image: 'Imagem', keys: 'Atalhos do teclado', nextTheme: 'Próximo tema', results: 'Resultados' },
  en: { find: 'Search', ph: 'What do you want to do?', none: 'Nothing by that name in this mode. Settings of something switched off only show up once it is on.', some: 'Nothing with all of that. The closest:', modes: 'Modes', doing: 'Do', effects: 'Effects', charts: 'Charts', here: 'In this tab', studioSend: 'Send to Studio', image: 'Image', keys: 'Keyboard shortcuts', nextTheme: 'Next theme', results: 'Results' },
};
const tl = (k) => words(L)[k];
export const findLabel = () => tl('find');

const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
const keysOf = (list) => {
  const box = make('span', 'cm-keys');
  box.append(...list.map((k) => make('kbd', '', macKeys(k))));
  return box;
};

// o que dá pra fazer com a imagem agora: só o que a aba aberta sabe
function doable() {
  const a = currentActions();
  if (!a) return [];
  const send = document.querySelector('#app .dk-studio');
  const theme = document.querySelector('#app [data-theme-step="1"]');
  return [
    a.lucky && { name: actionName('lucky'), keys: a.handSpace ? ['Shift', 'L'] : [actionName('space')], run: a.lucky },
    a.copy && { name: actionName('copy'), keys: ['Ctrl', 'C'], run: a.copy },
    a.png && { name: actionName('png'), keys: ['E'], run: a.png },
    a.save && { name: actionName('save'), keys: ['S'], run: a.save },
    !isDesktop && { name: projectWord('save'), keys: ['Ctrl', 'S'], run: keepProject },
    { name: projectWord('json'), run: keepJson },
    !isDesktop && { name: projectWord('open'), run: askProject },
    send && { name: tl('studioSend'), run: () => send.click() },
    a.undo && { name: actionName('undo'), keys: ['Ctrl', 'Z'], run: a.undo, gap: true },
    a.redo && { name: actionName('redo'), keys: ['Ctrl', 'Shift', 'Z'], run: a.redo },
    a.reset && { name: actionName('reset'), words: 'comecar de novo recomecar limpar zerar apagar tudo novo padrao inicial reset restart clear new default start over リセット 最初から やり直す', run: a.reset },
    a.pause && { name: actionName('pause'), keys: ['P'], run: a.pause },
    theme && { name: tl('nextTheme'), keys: [']'], run: () => theme.click() },
    a.stage && { name: actionName('fullscreen'), keys: ['F'], run: () => toggleFullscreen(a.stage()) },
  ].filter(Boolean);
}

// ---------- botão direito ----------
let closeMenu = null;
function openMenu(x, y) {
  closeMenu?.();
  const back = document.activeElement;
  const box = make('div', 'cm-menu');
  box.setAttribute('role', 'menu');
  box.setAttribute('aria-label', tl('image'));
  const items = doable().map((o) => {
    const b = make('button', o.gap ? 'has-gap' : '');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.append(make('span', '', o.name), ...(o.keys ? [keysOf(o.keys)] : []));
    b.addEventListener('click', () => (closeMenu?.(), o.run()));
    b.addEventListener('pointerenter', () => b.focus({ preventScroll: true }));
    box.append(b);
    return b;
  });
  if (!items.length) return;
  (document.fullscreenElement || document.body).append(box);
  // cabe sempre: abre pro lado que tem espaço, a partir do ponteiro
  const { offsetWidth: w, offsetHeight: h } = box;
  const left = x + w + 8 > innerWidth ? Math.max(8, x - w) : x;
  const top = y + h + 8 > innerHeight ? Math.max(8, innerHeight - h - 8) : y;
  Object.assign(box.style, { left: `${left}px`, top: `${top}px`, transformOrigin: `${x - left}px ${y - top}px` });
  box.classList.add('is-open');
  box.tabIndex = -1;
  box.focus({ preventScroll: true });
  const outside = (e) => !box.contains(e.target) && closeMenu();
  const key = (e) => {
    const i = items.indexOf(document.activeElement);
    const n = items.length;
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? n - 1 : i - 1, Home: 0, End: n - 1 }[e.key];
    if (to != null) items[(to + n) % n].focus();
    else if (e.key === 'Escape' || e.key === 'Tab') closeMenu();
    else if (e.key === 'Enter' || e.key === ' ') return void e.stopPropagation();
    else return e.stopPropagation();
    e.preventDefault();
    e.stopPropagation();
  };
  closeMenu = () => {
    closeMenu = null;
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('blur', closeNow);
    window.removeEventListener('resize', closeNow);
    if (box.contains(document.activeElement)) back?.focus?.({ preventScroll: true });
    leave(box, box, () => box.remove());
  };
  const closeNow = () => closeMenu?.();
  box.addEventListener('keydown', key);
  box.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('blur', closeNow);
  window.addEventListener('resize', closeNow);
}

export function listenRightClick() {
  let from = null;
  window.addEventListener('pointerdown', (e) => (from = e.button === 2 ? [e.clientX, e.clientY] : null), true);
  window.addEventListener('contextmenu', (e) => {
    // casa do Azulejo tem o menu de cor dela; no toque, segurar é arrastar
    if (e.defaultPrevented || !from || !currentActions()?.stage?.()?.contains(e.target)) return;
    if (e.target.closest?.('input, textarea, select, a[href], [contenteditable]')) return;
    e.preventDefault();
    if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6) openMenu(e.clientX, e.clientY);
  });
}

// ---------- busca ----------
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// leva até um controle do painel: abre a seção, rola e acende
function goTo(sec, el) {
  sec?.dispatchEvent(new CustomEvent('kata:show')); // pode estar em outra aba do painel
  const lid = el.closest('.da-fold')?.querySelector(':scope > .da-fold-head[aria-expanded="false"]');
  if (lid) lid.click();
  if (sec?.matches('.collapsed:not(.is-off)')) sec.querySelector('.control-section-toggle')?.click();
  setTimeout(() => {
    if (!el.isConnected) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    const spot = el.closest('.control') || el.parentElement;
    spot.classList.remove('cm-spot');
    void spot.offsetWidth;
    spot.classList.add('cm-spot');
    setTimeout(() => spot.classList.remove('cm-spot'), 1600);
    (el.matches('button, [role="slider"], input, select') ? el : spot.matches('[role="slider"]') ? spot : spot.querySelector('[aria-checked="true"], [aria-pressed="true"], .segmented-option.active') || spot.querySelector('[role="slider"], input, select') || spot.querySelector('button, [tabindex="0"]'))?.focus({ preventScroll: true });
  }, 60);
  // a seção ainda crescia na primeira conta: confere de novo com ela parada
  setTimeout(() => {
    if (!el.isConnected) return;
    const r = el.getBoundingClientRect();
    let box = el.parentElement;
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    const b = box?.getBoundingClientRect() || { top: 0, bottom: innerHeight };
    if (r.top < b.top + 8 || r.bottom > Math.min(b.bottom, innerHeight) - 8) el.scrollIntoView({ block: 'center' });
  }, 620);
}
function controlsHere() {
  // no celular o painel é uma folha com abas próprias: o controle pode nem estar nela
  if (matchMedia('(max-width: 768px)').matches) return [];
  const seen = new Set();
  const out = [];
  for (const sec of document.querySelectorAll('#app .control-section')) {
    const title = sec.querySelector('.control-section-title');
    const tname = title?.textContent.trim();
    if (!tname || !(sec.offsetParent || sec.matches('.st-tabbed > .control-section'))) continue;
    if (!seen.has(tname)) seen.add(tname), out.push({ name: tname, words: PLACE_WORDS[sec.dataset.sectionId], run: () => goTo(sec, title) });
    for (const lab of sec.querySelectorAll('.control-label:not(.visually-hidden), .rs-layer:first-child > .rs-name, .da-fold-head > span:first-child')) {
      const name = lab.textContent.trim();
      if (!name || seen.has(name + tname) || name === tname) continue;
      seen.add(name + tname);
      out.push({ name, note: tname, words: PLACE_WORDS[lab.closest('.da-fold-head')?.parentElement.dataset.fold], run: () => goTo(sec, lab) });
    }
    // os botões da seção: SVG, Inverter, Escolher na arte...
    for (const b of sec.querySelectorAll('.control-button, .toggle-group button')) {
      const name = (b.querySelector('.control-button-label')?.textContent || b.textContent || b.getAttribute('aria-label') || '').trim();
      if (!name || seen.has(name + tname) || b.disabled) continue;
      seen.add(name + tname);
      out.push({ name, note: tname, late: true, run: () => goTo(sec, b) });
    }
    // as opções de cada escolha também: "Curvas de nível" já troca o jeito
    for (const b of sec.querySelectorAll('.segmented-option')) {
      const name = (b.getAttribute('aria-label') || b.textContent).trim();
      const of = b.closest('.control')?.querySelector('.control-label')?.textContent.trim() || tname;
      if (name && !b.disabled) out.push({ name, note: of, late: true, run: () => b.click() });
    }
  }
  // o que mora na barra de baixo (SVG, GIF, copiar): a busca faz direto
  for (const b of document.querySelectorAll('#app .ob-dock .control-button')) {
    const name = (b.querySelector('.control-button-label')?.textContent || '').trim();
    if (name && !b.disabled && !out.some((o) => o.name === name)) out.push({ name, note: tl('doing'), late: true, run: () => b.click() });
  }
  return out;
}

// efeito do Studio achado de outra aba: abre o Studio e põe o efeito lá
async function putInStudio(id, kind = 'effects') {
  openTab('studio');
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 100));
    const fx = currentActions()?.effects && currentActions()[kind]?.().find((e) => e.id === id);
    if (fx) return fx.run();
  }
}
// e as ferramentas dele também: a régua, os Nós, a Timeline
const studioTools = () => (currentActions()?.effects ? [] : STUDIO_TOOLS.filter(([id]) => !matchMedia('(max-width: 768px)').matches || id === 'nodes' || id === 'reel').map(([id, n, words]) => ({ name: pick(n), note: 'Studio', words, late: true, run: () => putInStudio(id, 'tools') })));
async function studioEffects() {
  const { EFFECTS, GROUPS } = await import('../modules/studio/effects.js');
  const nm = (n) => pick(n) || '';
  return EFFECTS.map((e) => ({ name: nm(e.n), note: `Studio, ${nm(GROUPS.find(([g]) => g === e.g)?.slice(1))}`, words: EFFECT_WORDS[e.id], run: () => putInStudio(e.id) }));
}

// gráfico achado de qualquer aba: abre o Dataviz nele
async function putChart(id) {
  openTab('data');
  for (let i = 0; i < 100; i++) {
    const go = currentActions()?.chart;
    if (go) return go(id);
    await new Promise((r) => setTimeout(r, 100));
  }
}
async function allCharts() {
  const [{ FAMILIES }, { chartName, tl: say }] = await Promise.all([import('../modules/data/layouts.js'), import('../modules/data/words.js')]);
  return FAMILIES.flatMap(([fam, ids]) => ids.map((id) => ({ name: chartName(id), note: `${say('Dataviz')}, ${say('f_' + fam)}`, words: `${id} ${CHART_WORDS[id] || ''}`, run: () => putChart(id) })));
}

let modesOf = () => [];
/** @param {() => {id: string, name: string, icon: string}[]} modes */
export function initFind(modes) {
  modesOf = modes;
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      const open = document.querySelector('dialog.cm-find');
      if (open) return open.close();
      if (document.querySelector('dialog[open], .draw-overlay, [role=dialog][aria-modal=true]')) return;
      openFind(true);
    },
    true
  );
}

export function openFind(byKey = false) {
  closeMenu?.();
  const groups = [
    [tl('modes'), modesOf().map((m) => ({ ...m, run: () => openTab(m.id) }))],
    [tl('doing'), [...doable(), ...(currentActions()?.tools?.() || []), ...studioTools(), { name: settingsLabel(), keys: ['Ctrl', ','], run: () => openSettings(), words: 'preferencias preferences ajustes config idioma language transparencia cursor 設定' }, { name: tl('keys'), keys: ['?'], run: openShortcuts }]],
    [tl('here'), controlsHere()],
    // só aparecem depois de escrever: são dezenas
    [tl('charts'), [], true],
    [tl('effects'), currentActions()?.effects?.() || [], true],
  ];
  const d = make('dialog', byKey === true ? 'cm-find is-now' : 'cm-find');
  d.setAttribute('aria-label', tl('find'));
  const input = make('input');
  input.type = 'text';
  input.placeholder = tl('ph');
  input.spellcheck = false;
  input.autocomplete = 'off';
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cm-list', 'aria-autocomplete': 'list', 'aria-label': tl('ph') })) input.setAttribute(k, v);
  const list = make('div', 'cm-list');
  list.id = 'cm-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', tl('results'));
  let rows = [];
  let at = 0;
  const pick = (i, scroll = true) => {
    if (!rows.length) return input.removeAttribute('aria-activedescendant');
    rows[at]?.el.setAttribute('aria-selected', 'false');
    at = (i + rows.length) % rows.length;
    const { el } = rows[at];
    el.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', el.id);
    if (scroll) el.scrollIntoView({ block: 'nearest' });
  };
  const run = (o) => {
    d.close();
    o.run();
  };
  function paint() {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    list.replaceChildren();
    rows = [];
    // a que começa com o que foi escrito vem antes
    const rank = (o) => {
      const n = plain(o.name);
      if (n === words.join(' ')) return -1;
      return n.startsWith(words[0]) ? 0 : n.split(/\s+/).some((w) => w.startsWith(words[0])) ? 1 : 2;
    };
    // o nome escrito vale mais que o parecido: só sem nada igual entram as irmãs
    let loose = false; // nada tem todas as palavras: vale quem tem alguma
    const same = words.map((w) => [w]);
    const kin = words.map(alike);
    const has = (list) => (o) => {
      const text = plain(`${o.name} ${o.note || ''} ${o.words || ''}`);
      // apelido só vale do começo da palavra: "angle" não é "triangle"
      const says = plain(`${o.name} ${o.note || ''}`);
      const kinWords = plain(o.words || '').split(/\s+/);
      const near = (w) => says.includes(w) || kinWords.some((x) => (/[^\x00-\x7f]/.test(w) ? x.includes(w) : x.startsWith(w)));
      return list[loose ? 'some' : 'every']((l) => l.some((w) => (w.length < 4 && l.length > 1 ? text.split(/\s+/).includes(w) : near(w))));
    };
    if (words.length > 1) {
      const any = (l) => groups.some(([, all]) => all.some(has(l)));
      loose = !any(same) && !any(kin);
    }
    // com palavra escrita, o grupo que tem o nome mais parecido vem primeiro
    const near = ([, all]) => Math.min(3, ...all.filter(has(same)).map(rank));
    const order = words.length ? groups.map((x) => [near(x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : groups;
    for (const [title, all, late] of order) {
      // nos ajustes desta aba o parecido entra também, depois do igual; nos outros, só sem nada igual
      const exact = words.length ? all.filter(has(same)) : [];
      const alsoKin = words.length && (!exact.length || title === tl('here')) ? all.filter((o) => !exact.includes(o) && has(kin)(o)) : [];
      let hits = words.length ? [...exact, ...alsoKin] : late ? [] : all.filter((o) => !o.late);
      if (words.length) hits = hits.map((o) => [rank(o) + (exact.includes(o) ? 0 : 10), o]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 24);
      if (!hits.length) continue;
      const g = make('div', 'cm-group' + (hits[0].icon ? ' has-icons' : ''));
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', title);
      g.append(make('p', '', title));
      for (const o of hits) {
        const el = make('div', 'cm-row');
        el.setAttribute('role', 'option');
        el.setAttribute('aria-selected', 'false');
        el.id = 'cm-' + rows.length;
        if (o.icon) {
          const i = make('i');
          i.innerHTML = o.icon;
          el.append(i);
        }
        el.append(make('span', '', o.name));
        if (o.note) el.append(make('small', '', o.note));
        if (o.keys) el.append(keysOf(o.keys));
        const me = rows.length;
        el.addEventListener('pointermove', () => at !== me && pick(me, false));
        el.addEventListener('click', () => run(o));
        rows.push({ el, o });
        g.append(el);
      }
      list.append(g);
    }
    if (rows.length && loose) list.prepend(make('p', 'cm-none is-near', tl('some')));
    if (!rows.length) list.append(make('p', 'cm-none', tl('none')));
    at = 0;
    pick(0);
    list.scrollTop = 0;
  }
  input.addEventListener('input', paint);
  input.addEventListener('keydown', (e) => {
    // os modos ficam em colunas: a seta segue a grade
    const box = rows[at]?.el.parentElement;
    const cols = box?.classList.contains('has-icons') ? getComputedStyle(box).gridTemplateColumns.split(' ').length : 1;
    const first = rows.findIndex((r) => r.el.parentElement === box);
    const last = first + rows.filter((r) => r.el.parentElement === box).length - 1;
    if (e.key === 'ArrowDown') pick(cols > 1 && at < last ? Math.min(at + cols, Math.floor((at - first) / cols) === Math.floor((last - first) / cols) ? last + 1 : last) : at + 1);
    else if (e.key === 'ArrowUp') pick(cols > 1 && at - first >= cols ? at - cols : cols > 1 ? first - 1 : at - 1);
    else if (cols > 1 && !input.value && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) pick(at + (e.key === 'ArrowRight' ? 1 : -1));
    else if (e.key === 'Enter' && rows[at] && !e.isComposing) run(rows[at].o);
    else return;
    e.preventDefault();
  });
  d.shut = () => !d.inert && leave(d, d, () => d.close());
  d.addEventListener('click', (e) => offDialog(e, d) && d.shut());
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    d.close();
  });
  d.addEventListener('close', () => d.remove());
  d.append(input, list);
  (document.fullscreenElement || document.body).append(d);
  paint();
  d.showModal();
  input.focus();
  allCharts()
    .then((list) => {
      groups.at(-2)[1] = list;
      if (input.value && d.isConnected) paint();
    })
    .catch((err) => console.warn('Kata: busca sem os gráficos', err));
  // fora do Studio os efeitos dele chegam depois, sem segurar a janela
  if (!currentActions()?.effects)
    studioEffects()
      .then((list) => {
        groups.at(-1)[1] = list;
        if (input.value && d.isConnected) paint();
      })
      .catch((err) => console.warn('Kata: busca sem os efeitos do Studio', err));
}
