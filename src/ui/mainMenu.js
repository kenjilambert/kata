// Menu principal do Kata: o logo no canto do topo abre tudo que é do arquivo e
// do programa (abrir, salvar, exportar, idioma, ajuda). O que é da peça continua
// no painel; aqui mora o que a pessoa procura e não sabia onde estava.
import { words, onLangChange, langNow, setLang, LANGS, pick, dateLang } from '../core/i18n.js';
import { isDesktop, getPiece } from '../core/desktop.js';
import { isFigma } from '../core/figma.js';
import { allWork } from '../core/work.js';
import { listGallery, openTab, setPendingOpen } from '../core/gallery.js';
import { account, isIn, onAccount } from '../core/account.js';
import { macKeys } from '../core/keys.js';
import { currentActions, openShortcuts, toggleFullscreen, actionName } from './shortcuts.js';
import { keepProject, keepProjectAs, canKeepAs, askProject, projectWord } from './projectRow.js';
import { openFind, findLabel } from './command.js';
import { settingsPages, openSettings } from './settings.js';
import { askGuide, guideLabel } from './guide.js';
import { usesCookies, askCookies } from './cookies.js';
import { openAccount } from './accountSheet.js';
import { leave } from './motion.js';
import { showToast } from './toast.js';
import { dressTip } from './tip.js';
import { VERSION } from '../generated/version.js';

const L = {
  pt: { menu: 'Menu do Kata', recent: 'Recentes', none: 'Nada por aqui ainda', gallery: 'Abrir a Galeria', as: 'Salvar como', out: 'Exportar', edit: 'Editar', set: 'Configurações', lang: 'Idioma', help: 'Ajuda', what: 'O que é o Kata', opening: 'Ver a abertura', news: 'Novidades', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão', priv: 'Privacidade', app: 'Baixar pra Windows e Mac', enter: 'Entrar ou criar conta', acc: 'Minha conta', save: 'Salvar', saved: 'Salvo', already: 'Essa versão já está na Galeria', page: '/sobre/', privPage: '/privacidade/' },
  en: { menu: 'Kata menu', recent: 'Recent', none: 'Nothing here yet', gallery: 'Open the Gallery', as: 'Save as', out: 'Export', edit: 'Edit', set: 'Settings', lang: 'Language', help: 'Help', what: 'What is Kata', opening: 'See the opening', news: 'What’s new', mail: 'Send a suggestion', subject: 'Kata: suggestion', priv: 'Privacy', app: 'Download for Windows and Mac', enter: 'Sign in or create an account', acc: 'My account', save: 'Save', saved: 'Saved', already: 'This version is already in the Gallery', page: '/en/', privPage: '/en/privacy/' },
};
const tl = (k) => words(L)[k];
const MARK = '<svg viewBox="22 22 56 56" width="22" height="22" aria-hidden="true"><rect x="24" y="24" width="23" height="23" fill="#ea4530"/><circle cx="64.5" cy="35.5" r="11.5" fill="#3aa1d8"/><path d="M24 76 35.5 53 47 76Z" fill="#f1eec0"/><path d="M53 53h23v23a23 23 0 0 1-23-23Z" fill="#ea4530"/></svg>';
const DOWN = '<svg class="km-down" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M0 0h10L5 6Z" fill="currentColor"/></svg>';
const SIDE = '<svg class="km-side" viewBox="0 0 6 10" width="6" height="10" aria-hidden="true"><path d="M0 0v10l6-5Z" fill="currentColor"/></svg>';
const CHECK = '<svg class="km-check" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M1 6.4 4.4 10 11 2.4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const SAVE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M0 0h12l4 4v12H0ZM4 2v4h7V2ZM8 8.4a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z"/></svg>';
const site = (p) => (isDesktop ? 'https://kata.kenjilambert.com' : '') + p;

let tabNames = () => [];
let onOpening = () => {};

// a versão que está na tela, guardada na Galeria. O botão da barra tira quando
// já está guardada; aqui "salvar" nunca apaga nada
const shelf = () => document.querySelector('#app .kh-gallery');
function keepNow() {
  const a = currentActions();
  if (!a?.save) return;
  if (shelf()?.getAttribute('aria-pressed') === 'true') return showToast(tl('already'), { duration: 2600 });
  a.save();
}

async function recentOnes() {
  const [works, shelfed] = await Promise.all([allWork().catch(() => []), listGallery().catch(() => [])]);
  const names = new Map(tabNames().map((m) => [m.id, m.name]));
  const out = [];
  for (const w of works) {
    const e = w.list?.[w.index] || w.list?.at(-1);
    if (e?.snap && names.has(w.tab)) out.push({ tab: w.tab, at: w.at, thumb: e.thumb, snap: typeof e.snap === 'string' ? JSON.parse(e.snap) : e.snap, id: null });
  }
  for (const g of shelfed) if (names.has(g.tab)) out.push({ tab: g.tab, at: g.createdAt, thumb: g.thumb, snap: g.snap, id: g.id, title: g.name });
  const time = new Intl.DateTimeFormat(dateLang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return out.sort((a, b) => b.at - a.at).slice(0, 8).map((o) => ({
    name: o.title || names.get(o.tab), note: (o.title ? `${names.get(o.tab)}, ` : '') + time.format(new Date(o.at)), thumb: o.thumb,
    run: () => {
      const here = getPiece();
      if (here?.tab === o.tab && here.open && document.querySelector(`#module-tab-${o.tab}:is([aria-selected="true"], [aria-pressed="true"])`)) return here.open(o.snap);
      setPendingOpen(o.tab, o.snap, o.id);
      openTab(o.tab);
    },
  }));
}

// o que a aba aberta sabe exportar mora na barra dela: o menu aperta os mesmos botões
function exportsHere() {
  const a = currentActions() || {};
  const out = [a.png && { name: actionName('png'), keys: ['E'], run: a.png }, a.copy && { name: actionName('copy'), keys: ['Ctrl', 'C'], run: a.copy }].filter(Boolean);
  const seen = new Set(['PNG']);
  for (const b of document.querySelectorAll('#app .ob-dock .control-button:not(.kh-back, .kh-forward, .kh-toggle)')) {
    const name = (b.querySelector('.control-button-label')?.textContent || '').trim();
    if (!/SVG|GIF|MP4|WEBM|V[ií]deo|PDF|動画/i.test(name) || seen.has(name) || b.disabled || b.closest('[hidden]')) continue;
    seen.add(name);
    out.push({ name, run: () => b.click() });
  }
  const link = document.querySelector('#app .ob-dock .kh-save:not(.kh-gallery)[aria-label]');
  if (link && !a.copy?.is && link.getAttribute('aria-label') !== actionName('copy')) out.push({ name: link.getAttribute('aria-label'), run: () => link.click() });
  return out;
}

function items() {
  const a = currentActions() || {};
  const file = !isDesktop && !isFigma;
  const out = exportsHere();
  return [
    a.reset && { name: actionName('reset'), run: a.reset },
    file && { name: projectWord('open'), keys: ['Ctrl', 'O'], run: askProject },
    { name: tl('recent'), sub: recentOnes, wide: true },
    { name: tl('gallery'), run: () => openTab('gallery') },
    a.save && { name: actionName('save'), keys: ['S'], run: keepNow, gap: true },
    file && getPiece() && { name: projectWord('save'), keys: ['Ctrl', 'S'], run: keepProject },
    file && getPiece() && canKeepAs && { name: tl('as'), keys: ['Ctrl', 'Shift', 'S'], run: keepProjectAs },
    out.length && { name: tl('out'), sub: () => out },
    { name: tl('edit'), gap: true, sub: () => [
      a.undo && { name: actionName('undo'), keys: ['Ctrl', 'Z'], run: a.undo },
      a.redo && { name: actionName('redo'), keys: ['Ctrl', 'Shift', 'Z'], run: a.redo },
      a.lucky && { name: actionName('lucky'), keys: a.handSpace ? ['Shift', 'L'] : [actionName('spaceKey')], run: a.lucky },
      a.pause && { name: actionName('pause'), keys: ['P'], run: a.pause },
      a.stage && { name: actionName('fullscreen'), keys: ['F'], run: () => toggleFullscreen(a.stage()) },
      { name: findLabel(), keys: ['Ctrl', 'K'], run: openFind },
    ].filter(Boolean) },
    { name: tl('set'), sub: async () => [
      ...LANGS.map(([id, , name]) => ({ name, lang: id, on: id === langNow(), run: () => setLang(id) })),
      ...(await settingsPages()).map((p, i) => ({ name: p.name, run: () => openSettings(p.id), gap: !i, ...(i ? {} : { keys: ['Ctrl', ','] }) })),
      { name: actionName('open'), keys: ['?'], run: openShortcuts, gap: true },
      usesCookies && { name: 'Cookies', run: askCookies },
    ].filter(Boolean) },
    { name: tl('help'), sub: () => [
      { name: guideLabel(), run: askGuide },
      { name: tl('what'), href: site(tl('page')) },
      { name: tl('news'), href: `${site(tl('page'))}#novidades` },
      { name: tl('opening'), run: () => onOpening() },
      { name: tl('mail'), href: `mailto:kenjilambert@gmail.com?subject=${encodeURIComponent(tl('subject'))}`, gap: true },
      { name: tl('priv'), href: site(tl('privPage')) },
    ] },
    !isDesktop && !isFigma && { name: tl('app'), href: `${tl('page')}#baixar`, gap: true },
    !isFigma && { name: isIn() ? tl('acc') : tl('enter'), run: openAccount, gap: isDesktop },
  ].filter(Boolean);
}

const make = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};

function panel(list, { label, wide }) {
  const box = make('div', `km-panel${wide ? ' is-wide' : ''}`);
  box.setAttribute('role', 'menu');
  box.setAttribute('aria-label', label);
  for (const o of list) {
    const b = make(o.href ? 'a' : 'button', o.gap ? 'has-gap' : '');
    if (o.href) Object.assign(b, { href: o.href, ...(o.href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener' }) });
    else b.type = 'button';
    b.setAttribute('role', o.on === undefined ? 'menuitem' : 'menuitemradio');
    if (o.on !== undefined) b.setAttribute('aria-checked', String(o.on));
    if (o.lang) b.lang = o.lang === 'pt' ? 'pt-BR' : o.lang;
    b.tabIndex = -1;
    if (o.thumb !== undefined) {
      const im = make('span', 'km-thumb');
      if (o.thumb) im.style.backgroundImage = `url("${o.thumb}")`;
      b.append(im);
    }
    const t = make('span', 'km-name', o.name);
    if (o.note) t.append(make('small', '', o.note));
    b.append(t);
    if (o.on) b.insertAdjacentHTML('beforeend', CHECK);
    if (o.keys) { const k = make('span', 'km-keys', o.keys.map((x) => macKeys(x)).join(' ')); b.append(k); }
    if (o.sub) {
      b.insertAdjacentHTML('beforeend', SIDE);
      b.setAttribute('aria-haspopup', 'menu');
      b.setAttribute('aria-expanded', 'false');
    }
    b.item = o;
    box.append(b);
  }
  if (!list.length) box.append(make('p', 'km-none', tl('none')));
  return box;
}

export function mountMainMenu(button, { modes, opening }) {
  tabNames = modes;
  onOpening = opening;
  button.innerHTML = MARK + DOWN;
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  const name = () => button.setAttribute('aria-label', tl('menu'));
  name();
  onLangChange(name);
  let root = null;
  let fly = null; // o segundo painel e quem abriu ele
  let turn = 0;

  const rows = (box) => [...box.querySelectorAll('[role^=menuitem]')];
  function shutFly() {
    turn++;
    if (!fly) return;
    fly.from.setAttribute('aria-expanded', 'false');
    fly.box.remove();
    fly = null;
  }
  function shut(focus) {
    if (!root) return;
    shutFly();
    const box = root;
    root = null;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('resize', close);
    window.removeEventListener('blur', close);
    if (focus || box.contains(document.activeElement)) button.focus({ preventScroll: true });
    leave(box, box, () => box.remove());
  }
  const close = () => shut();
  const outside = (e) => !root?.contains(e.target) && !fly?.box.contains(e.target) && !button.contains(e.target) && shut();
  async function openFly(b, focus) {
    if (fly?.from === b) return focus && rows(fly.box)[0]?.focus();
    shutFly();
    const mine = turn;
    const list = await b.item.sub();
    if (mine !== turn || !root) return;
    const box = panel(list, { label: b.item.name, wide: b.item.wide });
    document.body.append(box);
    const r = b.getBoundingClientRect();
    const left = r.right + 6 + box.offsetWidth > innerWidth - 8 ? Math.max(8, r.left - box.offsetWidth - 6) : r.right + 6;
    Object.assign(box.style, { left: `${left}px`, top: `${Math.max(8, Math.min(r.top - 6, innerHeight - box.offsetHeight - 8))}px` });
    wire(box, true);
    b.setAttribute('aria-expanded', 'true');
    fly = { box, from: b };
    if (focus) rows(box)[0]?.focus();
  }
  function act(b) {
    if (b.item.sub) return openFly(b, true);
    shut();
    b.item.run?.();
  }
  function wire(box, second) {
    let wait = 0;
    for (const b of rows(box)) {
      b.addEventListener('click', () => act(b));
      b.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        b.focus({ preventScroll: true });
        if (second) return;
        clearTimeout(wait);
        // passar na diagonal pro painel do lado não troca ele no caminho
        wait = setTimeout(() => (b.item.sub ? openFly(b) : shutFly()), fly ? 180 : 60);
      });
    }
    if (second) box.addEventListener('pointerenter', () => clearTimeout(root?.wait));
    box.addEventListener('pointerleave', () => clearTimeout(wait));
    box.addEventListener('keydown', (e) => {
      const list = rows(box);
      const i = list.indexOf(document.activeElement);
      const n = list.length;
      const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? n - 1 : i - 1, Home: 0, End: n - 1 }[e.key];
      if (to != null && n) list[(to + n) % n].focus();
      else if (e.key === 'ArrowRight' && list[i]?.item.sub) openFly(list[i], true);
      else if ((e.key === 'ArrowLeft' || e.key === 'Escape') && second) { const from = fly?.from; shutFly(); from?.focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') shut(true);
      else if (e.key === 'Enter' || e.key === ' ') { if (list[i]) list[i].click(); }
      else return e.stopPropagation();
      e.preventDefault();
      e.stopPropagation();
    });
  }
  function open(focus) {
    root = panel(items(), { label: tl('menu') });
    root.append(make('p', 'km-foot', `alpha v0.${VERSION.n}`));
    document.body.append(root);
    const r = button.getBoundingClientRect();
    Object.assign(root.style, { left: `${r.left}px`, top: `${r.bottom + 8}px`, maxHeight: `${innerHeight - r.bottom - 16}px` });
    wire(root);
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    if (focus) rows(root)[0]?.focus();
    else { root.tabIndex = -1; root.focus({ preventScroll: true }); }
  }
  button.addEventListener('click', (e) => (root ? shut() : open(e.detail === 0)));
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (!root) open(true);
  });
}

/** Salvar, sempre à vista no topo. Mostra quando a versão da tela já está guardada. */
export function mountSaveButton(b) {
  b.innerHTML = `${SAVE}<span class="gallery-button-label"></span>`;
  const word = b.querySelector('span');
  const paint = () => {
    const can = !!currentActions()?.save;
    const done = can && shelf()?.getAttribute('aria-pressed') === 'true';
    b.hidden = !can;
    if (b.dataset.done === String(done) && word.textContent && b.lang === langNow()) return;
    b.dataset.done = String(done);
    b.lang = langNow();
    b.classList.toggle('is-done', done);
    word.textContent = tl(done ? 'saved' : 'save');
    b.setAttribute('aria-label', actionName('save'));
    dressTip(b, actionName('save'));
  };
  b.addEventListener('click', keepNow);
  paint();
  onLangChange(paint);
  window.addEventListener('kata:actions', () => requestAnimationFrame(paint));
  new MutationObserver((list) => list.some((m) => m.target.classList?.contains('kh-gallery')) && paint()).observe(document.getElementById('app'), { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
}

/** O primeiro nome de quem entrou, do lado do ícone da conta. */
export function mountAccountName(b) {
  const el = make('span', 'account-name');
  b.children[0].after(el);
  const paint = () => {
    const full = isIn() ? (account().account?.nome || account().name || '').trim() : '';
    el.textContent = full.split(/\s+/)[0] || '';
    b.classList.toggle('has-name', !!el.textContent);
  };
  paint();
  onAccount(paint);
}
