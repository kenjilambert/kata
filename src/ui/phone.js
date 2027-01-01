// O Studio no celular: a imagem fica livre em cima, uma faixa de ferramentas
// embaixo e um ajuste por vez, como nos apps de foto. Aqui só moram as peças
// (faixa, fichas, folha); os controles são os mesmos do computador.

import { getLang, words } from '../core/i18n.js';

export const PHONE = '(max-width: 768px)';

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const PHONE_ICON = {
  add: svg('<path d="M12 5v14M5 12h14"/>'),
  cam: svg('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.8"/>'),
  fx: svg('<path d="M4 4h4v4H4zM16 4h4v4h-4zM10 10h4v4h-4zM4 16h4v4H4zM16 16h4v4h-4z"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>'),
  light: svg('<path d="M5 3v8M5 15v6M12 3v3M12 10v11M19 3v11M19 18v3M2.5 13h5M9.5 8h5M16.5 16h5"/>'),
  presets: svg('<path d="M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z"/>'),
  nodes: svg('<circle cx="6" cy="6" r="3.500" fill="currentColor" stroke="none"/><path d="M14 14.500h7.500V22H14z" fill="currentColor" stroke="none"/><path d="M6 6h5.500a6.250 6.250 0 0 1 6.250 6.250V16" stroke-width="1.8"/>'),
  brush: svg('<path d="M20 4L10 14M10 14c-3 0-3 5-7 6 5 2 10 0 10-3z"/>'),
  colors: svg('<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>'),
  format: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  motion: svg('<circle cx="16" cy="12" r="5.2" fill="currentColor" stroke="none"/><path d="M8.700 6.700a8.800 8.800 0 0 0 0 10.600M4.300 6.800a12.800 12.800 0 0 0 0 10.400"/>'),
  plan: svg('<path d="M3 20L20 3v17zM12 20v-3M16 20v-3"/>'),
  undo: svg('<path d="M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3"/>'),
  redo: svg('<path d="M16 4l5 5-5 5M21 9H10a6 6 0 0 0 0 12h3"/>'),
  before: svg('<path d="M12 3v18M10 5H3v14h7"/><path d="M14 5h7v14h-7z" fill="currentColor"/>'),
  more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>'),
};

const make = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (tag === 'button') e.type = 'button';
  e.append(...kids.filter(Boolean));
  return e;
};
const icon = (html) => {
  const i = make('i', 'pp-ico');
  i.innerHTML = html;
  return i;
};

/** Botão só com desenho; o nome vai pro leitor de tela. */
export function iconOnly(html, label, onClick, cls = '') {
  const b = make('button', ('pp-top ' + cls).trim(), icon(html));
  b.setAttribute('aria-label', label);
  b.title = label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/** O nome de um controle pronto, pra virar ficha. */
export const nameOfControl = (el) => el.dataset.name || (el.querySelector('.control-label, .rs-name, .control-button-label') || el).textContent.trim();

/** Seção do computador → os controles soltos de dentro dela. */
export const loose = (section) => [...(section?.querySelector('.control-section-body-inner')?.children || [])];

/** Controles soltos → fichas. Texto de ajuda fica de fora; botão age direto. */
export function toItems(els) {
  return els.flatMap((el) => {
    if (!el || el.matches('input[type=file], .control-hint, .ob-net-hint, .ph-new, .ph-layers, .ph-chosen')) return [];
    if (el.matches('.ob-dock-row')) return toItems([...el.children]);
    const name = nameOfControl(el);
    return el.matches('.control-button') ? [{ name, act: el }] : [{ name, el }];
  });
}

// onde cada faixa estava rolada: o painel se refaz a cada escolha
const rolled = new Map();
export function keepScroll(root) {
  root.querySelectorAll('[data-roll]').forEach((e) => rolled.set(e.dataset.roll, [e.scrollLeft, e.scrollTop]));
}
/** Depois de montar: volta a rolagem e garante a ficha escolhida à vista. */
export function restoreScroll(root) {
  root.querySelectorAll('[data-roll]').forEach((e) => {
    [e.scrollLeft, e.scrollTop] = rolled.get(e.dataset.roll) || [0, 0];
    const on = e.querySelector('.is-on');
    if (!on) return;
    const [a, b] = [e.getBoundingClientRect(), on.getBoundingClientRect()];
    if (b.left < a.left + 8 || b.right > a.right - 8) e.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  });
}
export const roll = (id, cls, ...kids) => {
  const e = make('div', 'pp-roll ' + cls, ...kids);
  e.dataset.roll = id;
  // a ponta que tem mais esmaece, em vez de cortar um nome no meio
  const edges = () => {
    e.classList.toggle('more-l', e.scrollLeft > 6);
    e.classList.toggle('more-r', e.scrollWidth - e.clientWidth - e.scrollLeft > 6);
  };
  e.addEventListener('scroll', edges, { passive: true });
  new ResizeObserver(edges).observe(e);
  return e;
};

const NEXT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>';
const MORE = { pt: { all: 'Todos', title: 'Todos os ajustes', shut: 'Fechar' }, en: { all: 'All', title: 'All adjustments', shut: 'Close' } };
const WIDE = 46; // o botão Todos
/** A faixa de abas mostra só abas inteiras e rola com o dedo; o botão Todos abre a lista completa.
 *  right: quanto já está ocupado à direita (o botão do Studio). */
export function pageTabs(bar, right = 0) {
  const b = make('button', 'pp-more');
  b.innerHTML = NEXT;
  const say = make('span', '');
  b.append(say);
  b.setAttribute('aria-haspopup', 'dialog');
  if (right) b.style.setProperty('--more-r', right + 'px');
  const paint = () => {
    say.textContent = words(MORE).all;
    b.setAttribute('aria-label', words(MORE).title);
  };
  const fit = () => {
    if (!bar.isConnected) return;
    if (b.previousElementSibling !== bar) bar.after(b);
    const n = bar.children.length;
    const all = window.innerWidth - right;
    b.hidden = n * 58 <= all;
    const room = all - (b.hidden ? 0 : WIDE);
    const shown = b.hidden ? n : Math.max(2, Math.floor(room / 58));
    bar.style.setProperty('--bar-r', right + (b.hidden ? 0 : WIDE) + 'px');
    bar.style.setProperty('--tab-w', Math.min(110, room / shown) + 'px');
    paint();
  };
  b.addEventListener('click', () => {
    let sheet = null;
    const cells = [...bar.children].map((tab) => {
      const c = make('button', 'pp-all-b' + (tab.classList.contains('is-on') ? ' is-on' : ''), ...[...tab.childNodes].map((k) => k.cloneNode(true)));
      c.addEventListener('click', () => {
        sheet?.();
        const now = bar.querySelector(`[data-tab="${CSS.escape(tab.dataset.tab)}"]`);
        if (now && !now.classList.contains('is-on')) now.click();
      });
      return c;
    });
    sheet = openSheet(words(MORE).title, [make('div', 'pp-all', ...cells)], words(MORE).shut);
  });
  const ro = new ResizeObserver(fit);
  ro.observe(bar);
  queueMicrotask(fit);
  // a aba aberta fica sempre à vista, mesmo quando quem abriu foi outro botão
  const reveal = (tab) => {
    if (!tab || b.hidden) return;
    const room = bar.clientWidth - (parseFloat(bar.style.getPropertyValue('--bar-r')) || 0);
    const x = tab.offsetLeft - bar.offsetLeft;
    if (x < bar.scrollLeft - 1 || x + tab.offsetWidth > bar.scrollLeft + room + 1) bar.scrollLeft = x;
  };
  return { fit, reveal, off: () => (ro.disconnect(), b.remove()) };
}

/** Ajustes que se mexem juntos dividem uma ficha: quem diz é data-with, no
 *  controle, ou o mapa nome → assunto. Fica no lugar do primeiro deles. */
export function bundle(items, home) {
  const out = [];
  const at = new Map();
  for (const x of items) {
    const name = x.el && (x.el.dataset.with || home?.get(x.name));
    if (!name) out.push(x);
    else if (at.has(name)) (at.get(name).els.push(x.el), at.get(name).was.push(x.name));
    else {
      const set = { name, els: [x.el], was: [x.name], alone: x };
      at.set(name, set);
      out.push(set);
    }
  }
  // was: por quais nomes a ficha já atendeu. Ganhou parente e mudou de nome, a escolha continua nela
  return out.map((x) => (!x.els ? x : x.els.length < 2 ? { ...x.alone, was: [x.name] } : { name: x.name, was: x.was, el: make('div', 'pp-box pp-with', ...x.els) }));
}

/**
 * Fichas em cima, um assunto embaixo. pick guarda a escolha de cada painel.
 * @param {{name: string, el?: HTMLElement, act?: HTMLElement}[]} items
 */
export function createPager(id, items, pick, first = 0, home) {
  items = bundle(items, home);
  const shows = items.filter((x) => x.el);
  let now = shows.find((x) => x.name === pick[id]) || shows.find((x) => pick[id] && x.was?.includes(pick[id])) || shows[Math.min(first, shows.length - 1)];
  const host = make('div', 'pp-host');
  const chips = roll('chips-' + id, 'pp-chips');
  chips.setAttribute('role', 'toolbar');
  const paint = () => {
    host.replaceChildren(...(now ? [now.el] : []));
    if (now) host.firstChild.querySelectorAll('.ph-patterns, .ph-grid, .pp-options').forEach((e) => e.dataset.roll ??= `in-${id}-${now.name}`);
    for (const b of chips.children) if (b.dataset.show) b.classList.toggle('is-on', b.dataset.show === now?.name), b.setAttribute('aria-pressed', String(b.dataset.show === now?.name));
  };
  for (const x of items) {
    const b = make('button', 'pp-chip' + (x.act ? ' is-act' : ''), x.name);
    if (x.act) b.addEventListener('click', () => x.act.click());
    else {
      b.dataset.show = x.name;
      b.addEventListener('click', () => {
        now = x;
        pick[id] = x.name;
        paint();
        // assunto novo começa do começo
        for (const e of [host, now.el]) e.scrollTop = 0;
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      });
    }
    chips.append(b);
  }
  paint();
  // sem fileira de fichas o nome fica no próprio ajuste
  host.classList.toggle('is-lone', items.length < 2);
  return items.length > 1 ? [chips, host] : [host];
}

/** Lista de opções lado a lado: no celular entra no lugar do menu que abre. */
export function createOptionStrip({ label, options, value, onChange }) {
  const row = make('div', 'pp-options');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', label);
  const paint = () => [...row.children].forEach((b, i) => {
    const on = String(options[i].value) === String(value);
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-checked', String(on));
  });
  for (const o of options) {
    const b = make('button', 'pp-chip', o.label);
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => {
      value = o.value;
      paint();
      b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
      onChange(o.value);
    });
    row.append(b);
  }
  paint();
  const name = make('span', 'control-label', label);
  return { el: make('div', 'control', name, row) };
}

/** A faixa de baixo. tabs: [{ id, name }]; tocar na aberta recolhe o painel. */
export function createTabBar(tabs, open, onPick) {
  const bar = roll('tabs', 'pp-tabs');
  for (const { id, name } of tabs) {
    const b = make('button', 'pp-tab' + (id === open ? ' is-on' : '') + (id === 'add' ? ' is-add' : ''), icon(PHONE_ICON[id]), make('span', '', name));
    b.dataset.tab = id;
    if (id !== 'add') b.setAttribute('aria-expanded', String(id === open));
    b.addEventListener('click', () => onPick(id));
    bar.append(b);
  }
  const pages = pageTabs(bar);
  requestAnimationFrame(() => pages.reveal(bar.querySelector('.is-on')));
  return bar;
}

/** Folha que sobe de baixo, pra o que não é ajuste: somar, exportar, mais. */
export function openSheet(title, kids, closeName) {
  const back = make('div', 'pp-back');
  const card = make('div', 'pp-sheet');
  const x = make('button', 'draw-close-btn', '×');
  x.setAttribute('aria-label', closeName);
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', title);
  card.append(make('div', 'pp-sheet-head', make('strong', '', title), x), make('div', 'pp-sheet-body', ...kids));
  back.append(card);
  const from = document.activeElement;
  const close = () => {
    if (!back.isConnected) return;
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('popstate', gone);
    wide.removeEventListener('change', gone);
    back.remove();
    from?.focus?.({ preventScroll: true });
  };
  const onKey = (e) => e.key === 'Escape' && (e.stopPropagation(), close());
  document.addEventListener('keydown', onKey, true);
  // trocou de aba pelo navegador, ou virou o aparelho: a folha era da tela de antes
  const wide = matchMedia('(max-width: 768px)');
  const gone = () => close();
  addEventListener('popstate', gone);
  wide.addEventListener('change', gone);
  // só fecha se o toque começou fora: soltar o dedo de um slider não fecha
  let out = false;
  back.addEventListener('pointerdown', (e) => (out = e.target === back));
  back.addEventListener('click', (e) => out && e.target === back && close());
  x.addEventListener('click', close);
  document.body.append(back);
  x.focus({ preventScroll: true });
  return close;
}
