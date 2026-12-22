// As abas no celular: a imagem fica livre, embaixo há uma faixa com as seções
// do painel (ícone e nome) e cada uma abre numa folha translúcida. Tocar de
// novo recolhe. Vale pra toda aba com painel; o Studio tem a versão dele.
// As abas refazem o painel inteiro a cada escolha: aqui nada sai do lugar, só
// se marca o que está à mostra, e um observador remarca depois de cada volta.
import { getLang, onLangChange } from '../core/i18n.js';
import { PHONE, PHONE_ICON, iconOnly, openSheet } from './phone.js';
import { createButton } from './controls/button.js';
import { openTab } from '../core/gallery.js';

const mq = window.matchMedia(PHONE);
const BAR = 60; // a faixa de baixo, sem a área do gesto do iPhone (ver .ps-bar)
const OWN = ['studio', 'gallery'];

const L = {
  pt: {
    undo: 'Voltar', redo: 'Avançar', lucky: 'Sorte', more: 'Mais', save: 'Salvar', saveTab: 'Salvar e exportar', close: 'Fechar', tools: 'Ajustes', grab: 'Aumentar ou recolher o painel',
    gallery: 'Galeria', studio: 'Studio',
    reference: 'Imagem', harmony: 'Harmonia', 'object:colors': 'Cores', 'object:grid': 'Adesivos', 'object:many': 'Vários', 'tx-mask': 'Texto', 'tx-motion': 'Movimento', 'il-mix': 'Misturar', 'ms-grid': 'Grade', 'ms-mask': 'Máscara', 'ms-seam': 'Emenda', framing: 'Quadro', fill: 'Preencher',
  },
  en: {
    undo: 'Back', redo: 'Forward', lucky: 'Lucky', more: 'More', save: 'Save', saveTab: 'Save and export', close: 'Close', tools: 'Adjustments', grab: 'Expand or fold the panel',
    gallery: 'Gallery', studio: 'Studio',
    reference: 'Image', harmony: 'Harmony', 'object:colors': 'Colors', 'object:grid': 'Stickers', 'object:many': 'Many', 'tx-mask': 'Text', 'tx-motion': 'Motion', 'il-mix': 'Mix', 'ms-grid': 'Grid', 'ms-mask': 'Mask', 'ms-seam': 'Seam', framing: 'Frame', fill: 'Fill',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  image: svg('<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/>'),
  grid: svg('<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>'),
  detail: svg('<path d="M4 4h16v16H4zM12 4v16M12 12h8M16 12v8"/>'),
  fill: svg('<path d="M4 4h16v16H4z"/><path d="M4 13h16v7H4z" fill="currentColor"/>'),
  gradient: svg('<path d="M5 12h.01M10 12h.01" stroke-width="3"/><path d="M15 12h.01" stroke-width="5"/><path d="M20 12h.01" stroke-width="7"/>'),
  shapes: svg('<path d="M4 13h7v7H4zM12 3l4.5 7h-9z"/><circle cx="17" cy="16.5" r="3.5"/>'),
  palette: svg('<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="12" cy="16" r="4.5"/>'),
  eye: svg('<path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>'),
  text: svg('<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'),
  cube: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>'),
  apart: svg('<path d="M9 9L4 4M4 8V4h4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4M15 15l5 5M20 16v4h-4"/>'),
  many: svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>'),
  camera: svg('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.8"/>'),
  sound: svg('<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>'),
  wave: svg('<path d="M3 8c3-4 6 4 9 0s6 4 9 0M3 16c3-4 6 4 9 0s6 4 9 0"/>'),
  mix: svg('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'),
};
const ICONS = {
  format: PHONE_ICON.format, theme: I.palette, reference: I.image, grid: I.grid, detail: I.detail, fill: I.fill, gradient: I.gradient, shapes: I.shapes, colors: PHONE_ICON.colors,
  harmony: I.mix, appearance: I.eye, presets: PHONE_ICON.presets, source: I.image, 'type:source': I.text, 'sound:source': I.sound, effects: PHONE_ICON.fx, audio: I.sound,
  'tx-texture': PHONE_ICON.fx, 'tx-adjust': PHONE_ICON.light, 'tx-dist': I.wave, 'tx-paint': PHONE_ICON.brush, 'tx-mask': I.text, 'tx-motion': PHONE_ICON.motion,
  'tp-layout': I.grid, 'tp-draw': I.shapes, 'tp-bg': I.fill, 'tp-letters': I.text, 'tp-motion': PHONE_ICON.motion,
  'il-figure': I.cube, 'il-mix': I.mix, 'il-drawing': PHONE_ICON.light, 'il-look': I.eye, 'il-fx': PHONE_ICON.fx, 'il-text': I.text, 'il-frame': PHONE_ICON.format, 'il-paint': PHONE_ICON.brush, 'il-motion': PHONE_ICON.motion,
  shape: I.cube, sides: PHONE_ICON.layers, moves: I.turn, apart: I.apart, many: I.many, camera: I.camera, framing: PHONE_ICON.format,
  'ms-grid': I.grid, 'ms-density': I.gradient, 'ms-mask': I.image, 'ms-seam': I.many,
};
// moram no botão Salvar do topo, não na faixa
const SAVE = ['export', 'share'];
// estas vão pro fim da faixa: primeiro o que é próprio da aba
const LAST = ['format'];
// sem som ou vídeo não há nada na tela: já abre onde se escolhe
const START = { sound: 'source', video: 'source' };
// a folha passa um pouco por cima do pé da imagem, que aparece borrado atrás
const OVER = 18;

const make = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (tag === 'button') e.type = 'button';
  e.append(...kids.filter(Boolean));
  return e;
};

/** Quanto da tela a faixa de baixo ocupa: a imagem se encaixa acima dela. */
export function sheetReserve() {
  if (!document.body.classList.contains('phone-ui')) return 0;
  return document.querySelector('.ps-bar')?.offsetHeight || BAR;
}

/** Liga a folha numa aba já montada. prepare() vem antes do mount: a aba mede a tela. */
export function createPhoneSheet() {
  let live = null; // a aba com folha
  let mod = null;
  let content = null;

  function prepare(id) {
    const on = mq.matches && !OWN.includes(id);
    document.body.classList.toggle('phone-ui', on);
  }
  function attach(where, id) {
    content = where;
    mod = id;
    if (!document.body.classList.contains('phone-ui')) return;
    const panel = where.querySelector('.gi-controls, .mo-controls');
    if (panel) live = mountSheet(panel, id);
  }
  function detach() {
    live?.();
    live = null;
  }
  mq.addEventListener('change', () => {
    if (!mod) return;
    detach();
    prepare(mod);
    attach(content, mod);
    window.dispatchEvent(new Event('resize'));
  });
  return { prepare, attach, detach };
}

function mountSheet(panel, id) {
  const stage = panel.closest('.gi-layout, .mo-layout').querySelector('.gi-stage, .mo-stage');
  const image = stage.querySelector('.gi-preview-wrap, .vt-preview-wrap, .mo-preview-wrap');
  let open = null; // a seção aberta, ou 'save'
  let last = null;
  let sig = '';
  const tops = new Map(); // rolagem de cada seção
  let closeMore = null;

  const grab = make('button', 'ps-grab');
  const sheet = make('div', 'ps-sheet is-shut');
  const bar = make('div', 'ps-bar pp-tabs pp-roll');
  bar.setAttribute('role', 'toolbar');
  panel.before(sheet);
  sheet.append(grab, panel);
  panel.classList.add('ps-panel');
  sheet.inert = true;
  document.body.append(bar);

  // ---- o topo: voltar, avançar, sorte, mais, salvar ----
  const top = make('div', 'pp-bar');
  const press = (sel) => panel.querySelector('.ob-dock ' + sel)?.click();
  let undo, redo, saveBtn;
  function buildTop() {
    undo = iconOnly(PHONE_ICON.undo, tl('undo'), () => press('.kh-back'));
    redo = iconOnly(PHONE_ICON.redo, tl('redo'), () => press('.kh-forward'));
    saveBtn = make('button', 'pp-out', tl('save'));
    saveBtn.addEventListener('click', () => show(open === 'save' ? null : 'save'));
    const star = panel.querySelector('.ob-dock .dk-star svg')?.outerHTML;
    top.replaceChildren(...[undo, redo, star && iconOnly(star, tl('lucky'), () => press('.dk-star'), 'pp-star'), iconOnly(PHONE_ICON.more, tl('more'), more), saveBtn].filter(Boolean));
  }
  function more() {
    const go = (label, fn) => createButton({ label, onClick: () => (closeMore?.(), fn()) }).el;
    const lang = getLang() === 'en' ? 'pt' : 'en';
    closeMore = openSheet(tl('more'), [
      make('div', 'pp-duo', go(tl('studio'), () => openTab('studio')), go(tl('gallery'), () => openTab('gallery')), go(lang === 'en' ? 'English' : 'Português', () => document.querySelector(`.lang-button[lang^="${lang}"]`)?.click())),
    ], tl('close'));
  }

  // ---- as seções ----
  const keyOf = (s) => s.dataset.sectionId || '';
  const nameOf = (s) => tl(`${id}:${keyOf(s)}`) || tl(keyOf(s)) || s.querySelector('.control-section-title').textContent;
  const sections = () => [...panel.querySelectorAll('.control-section[data-section-id]')].filter((s) => !s.parentElement.closest('.control-section'));

  function paintBar(list) {
    const next = list.map((s) => keyOf(s) + nameOf(s)).join('|');
    if (next !== sig) {
      sig = next;
      const at = bar.scrollLeft;
      bar.replaceChildren(
        ...list.map((s) => {
          const k = keyOf(s);
          const ico = make('i', 'pp-ico');
          ico.innerHTML = ICONS[`${id}:${k}`] || ICONS[k] || I.grid;
          const b = make('button', 'pp-tab', ico, make('span', '', nameOf(s)));
          b.dataset.tab = k;
          b.addEventListener('click', () => {
            show(open === k ? null : k);
            b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
          });
          return b;
        })
      );
      bar.scrollLeft = at;
    }
    for (const b of bar.children) {
      const on = b.dataset.tab === open;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-expanded', String(on));
    }
    saveBtn.classList.toggle('is-on', open === 'save');
    saveBtn.setAttribute('aria-expanded', String(open === 'save'));
  }

  // marca o que aparece; o resto do painel some por CSS
  function apply() {
    const all = sections();
    const list = all.filter((s) => !SAVE.includes(keyOf(s)));
    list.sort((a, b) => LAST.includes(keyOf(a)) - LAST.includes(keyOf(b)));
    // Objeto | Fundo troca as seções: a aberta pode ter sumido
    if (open && open !== 'save' && !list.some((s) => keyOf(s) === open)) open = keyOf(list.find((s) => s.closest('.ob-pane')) || list[0]);
    let shown = null;
    for (const s of all) {
      const on = open === 'save' ? SAVE.includes(keyOf(s)) : keyOf(s) === open;
      s.classList.toggle('ps-on', on);
      if (on) {
        shown = s;
        s.querySelector('.control-section-body-inner').inert = false;
      }
    }
    panel.querySelector('.ob-dock')?.classList.toggle('ps-on', open === 'save');
    panel.querySelector('.ob-switch')?.classList.toggle('ps-on', !!shown?.closest('.ob-pane') && open !== 'save');
    // pausar, ao contrário...: junto do movimento
    panel.querySelector('.ob-quick')?.classList.toggle('ps-on', open === 'moves' || open === 'il-motion');
    paintBar(list);
    undo.disabled = !!panel.querySelector('.kh-back')?.disabled;
    redo.disabled = !!panel.querySelector('.kh-forward')?.disabled;
    panel.scrollTop = tops.get(open) || 0;
  }

  function show(next) {
    if (next && next !== last) sheet.classList.remove('is-tall');
    if (next) last = next;
    open = next;
    sheet.classList.toggle('is-shut', !open);
    sheet.classList.toggle('is-save', open === 'save');
    if (!open) sheet.classList.remove('is-tall');
    sheet.inert = !open;
    sheet.setAttribute('aria-label', open === 'save' ? tl('saveTab') : tl('tools'));
    // recolhendo, o conteúdo fica até a folha sair da tela
    if (open) apply();
    else paintBar(sections().filter((s) => !SAVE.includes(keyOf(s))).sort((a, b) => LAST.includes(keyOf(a)) - LAST.includes(keyOf(b))));
    fit();
  }

  // ---- a imagem inteira acima da folha: só encolhe na tela, a peça não muda ----
  function fit() {
    if (!image) return;
    let k = 1;
    if (open) {
      const y = image.getBoundingClientRect().top;
      const room = window.innerHeight - bar.offsetHeight - sheet.offsetHeight - y + (open === 'save' ? -10 : OVER);
      k = Math.max(0.3, Math.min(1, room / Math.max(1, image.offsetHeight)));
    }
    image.style.setProperty('--ps-fit', k.toFixed(4));
  }

  // ---- puxar a alça: pra cima aumenta, pra baixo recolhe ----
  let from = null;
  grab.addEventListener('pointerdown', (e) => {
    from = e.clientY;
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', (e) => {
    if (from == null) return;
    const d = e.clientY - from;
    if (Math.abs(d) < 24) return;
    from = null;
    const tall = sheet.classList.contains('is-tall');
    if (d < 0) sheet.classList.add('is-tall');
    else if (tall) sheet.classList.remove('is-tall');
    else show(null);
  });
  grab.addEventListener('pointerup', () => {
    if (from == null) return;
    from = null;
    show(null);
  });
  grab.addEventListener('pointercancel', () => (from = null));
  grab.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), show(null)));

  // ---- arrastando um ajuste: o resto do painel some, a imagem aparece ----
  let tuning = null;
  const endTune = () => {
    if (!tuning) return;
    tuning = null;
    sheet.classList.remove('is-tuning');
    sheet.querySelectorAll('.ps-dim').forEach((e) => e.classList.remove('ps-dim'));
  };
  const onDown = (e) => {
    const knob = e.target.closest?.('[role=slider], input[type=range]');
    if (knob) tuning = { knob, x: e.clientX, on: false };
  };
  const onMove = (e) => {
    if (!tuning || tuning.on || Math.abs(e.clientX - tuning.x) < 6) return;
    tuning.on = true;
    sheet.classList.add('is-tuning');
    for (let n = tuning.knob.closest('.control') || tuning.knob; n && n !== sheet; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n) s.classList.add('ps-dim');
  };
  panel.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', endTune, true);
  window.addEventListener('pointercancel', endTune, true);

  const onScroll = () => open && tops.set(open, panel.scrollTop);
  panel.addEventListener('scroll', onScroll);
  const onKey = (e) => {
    if (e.key !== 'Escape' || !open || e.defaultPrevented || document.querySelector('[role=dialog][aria-modal=true], .mode-panel:not([hidden])')) return;
    const was = last;
    show(null);
    (bar.querySelector(`[data-tab="${was}"]`) || saveBtn).focus({ preventScroll: true });
  };
  document.addEventListener('keydown', onKey);

  buildTop();
  document.querySelector('.header-actions')?.prepend(top);
  apply();
  const mo = new MutationObserver(apply);
  mo.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  const ro = new ResizeObserver(fit);
  ro.observe(sheet);
  if (image) ro.observe(image);
  const offLang = onLangChange(() => (closeMore?.(), buildTop(), (sig = ''), apply()));

  if (START[id]) show(START[id]);

  return () => {
    mo.disconnect();
    ro.disconnect();
    offLang();
    closeMore?.();
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', endTune, true);
    window.removeEventListener('pointercancel', endTune, true);
    document.removeEventListener('keydown', onKey);
    panel.removeEventListener('pointerdown', onDown, true);
    panel.removeEventListener('scroll', onScroll);
    panel.classList.remove('ps-panel');
    panel.querySelectorAll('.ps-on').forEach((e) => e.classList.remove('ps-on'));
    image?.style.removeProperty('--ps-fit');
    if (sheet.isConnected) sheet.replaceWith(panel);
    bar.remove();
    top.remove();
  };
}
