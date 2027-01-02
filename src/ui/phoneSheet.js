// As abas no celular: a imagem fica livre, embaixo há uma faixa com as seções
// do painel (ícone e nome) e cada uma abre numa folha translúcida. Tocar de
// novo recolhe. Vale pra toda aba com painel; o Studio tem a versão dele.
// As abas refazem o painel inteiro a cada escolha: aqui nada sai do lugar, só
// se marca o que está à mostra, e um observador remarca depois de cada volta.
import { onLangChange, words, pick } from '../core/i18n.js';
import { isFigma } from '../core/figma.js';
import { PHONE, PHONE_ICON, iconOnly, pageTabs } from './phone.js';

const mq = globalThis.matchMedia?.(PHONE) || { matches: false, addEventListener() {} };
const BAR = 60; // a faixa de baixo, sem a área do gesto do iPhone (ver .ps-bar)
const OWN = ['studio', 'gallery', 'camera'];

const L = {
  pt: {
    undo: 'Desfazer', redo: 'Refazer', lucky: 'Sorte', save: 'Salvar', saveTab: 'Salvar e exportar', tools: 'Ajustes', grab: 'Aumentar ou recolher o painel',
    'da-model': 'Modelo', 'data:source': 'Dados', 'da-layout': 'Layout', 'da-draw': 'Editar', 'da-symbols': 'Ícones', 'data:colors': 'Cores', 'da-fonts': 'Textos', 'data:finish': 'Efeitos', 'da-motion': 'Animar', export: 'Exportar',
    'ink-depth': '3D', loose: 'Variar', 'gr-knots': 'Mesh', 'gr-motion': 'Animar', 'tp-motion': 'Animar', 'tile-motion': 'Animar', 'il-motion': 'Animar', 'vid-motion': 'Animar', 'tp-letters': 'Letras', 'tp-block': 'Bloco', 'snd-detail': 'Detalhe', 'vid-detail': 'Detalhe', 'gr-tone': 'Tom', 'tp-layout': 'Layout', reference: 'Imagem', harmony: 'Harmonia', 'grow-lines': 'Linhas', 'grow-tiles': 'Placas', 'grow-move': 'Crescer', 'grow-depth': 'Camadas', 'scan-look': 'Jeito', 'scan-color': 'Cor scan', 'scan-move': 'Mover', 'object:colors': 'Cores', 'object:grid': 'Adesivos', 'object:many': 'Vários', 'tx-mask': 'Texto', 'tx-motion': 'Animar', 'il-mix': 'Misturar', 'il-figure': 'Figura', 'il-fx': 'Rastro', 'il-look': 'Vista', 'ms-grid': 'Grid', 'ms-mask': 'Máscara', 'ms-seam': 'Emenda', framing: 'Quadro', fill: 'Preencher', 'object:finish': 'Por cima', 'object:poster': 'Grão', 'object:moves': 'Mover', 'object:shapes': 'Atrás', 'object:camera': 'Ângulo',
  },
  en: {
    undo: 'Undo', redo: 'Redo', lucky: 'Lucky', save: 'Save', saveTab: 'Save and export', tools: 'Adjustments', grab: 'Expand or fold the panel',
    'da-model': 'Template', 'data:source': 'Data', 'da-layout': 'Layout', 'da-draw': 'Edit', 'da-symbols': 'Icons', 'data:colors': 'Colors', 'da-fonts': 'Text', 'data:finish': 'Effects', 'da-motion': 'Motion', export: 'Export',
    'ink-depth': '3D', loose: 'Vary', 'gr-knots': 'Mesh', 'gr-motion': 'Motion', 'tp-motion': 'Motion', 'tile-motion': 'Motion', 'il-motion': 'Motion', 'vid-motion': 'Motion', 'tp-letters': 'By letter', 'tp-block': 'Block', 'snd-detail': 'Detail', 'vid-detail': 'Detail', 'gr-tone': 'Tone', 'tp-layout': 'Layout', reference: 'Image', harmony: 'Harmony', 'grow-lines': 'Lines', 'grow-tiles': 'Plates', 'grow-move': 'Growth', 'grow-depth': 'Layers', 'scan-look': 'Look', 'scan-color': 'Scan color', 'scan-move': 'Motion', 'object:colors': 'Colors', 'object:grid': 'Stickers', 'object:many': 'Many', 'tx-mask': 'Text', 'tx-motion': 'Motion', 'il-mix': 'Mix', 'il-figure': 'Figure', 'il-fx': 'Trails', 'il-look': 'View', 'ms-grid': 'Grid', 'ms-mask': 'Mask', 'ms-seam': 'Seam', framing: 'Frame', fill: 'Fill', 'object:finish': 'On top', 'object:poster': 'Grain', 'object:shapes': 'Behind', 'object:camera': 'Angle', 'object:bg': 'Backdrop', 'tp-bg': 'Backdrop', appearance: 'Look',
  },
};
const tl = (k) => words(L)[k];

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  image: svg('<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5"/>'),
  grid: svg('<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>'),
  detail: svg('<path d="M4 4h16v16H4zM12 4v16M12 12h8M16 12v8"/><path d="M4 4h8v16H4z" fill="currentColor"/>'),
  fill: svg('<path d="M4 4h16v16H4z"/><path d="M4 13h16v7H4z" fill="currentColor"/>'),
  gradient: svg('<path d="M5 12h.01M10 12h.01" stroke-width="3"/><path d="M15 12h.01" stroke-width="5"/><path d="M20 12h.01" stroke-width="7"/>'),
  shapes: svg('<path d="M4 13h7v7H4zM12 3l4.5 7h-9z"/><circle cx="17" cy="16.5" r="3.5"/>'),
  palette: svg('<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="12" cy="16" r="4.5"/>'),
  eye: svg('<path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>'),
  text: svg('<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'),
  cube: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>'),
  apart: svg('<path d="M9 9L4 4M4 8V4h4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4M15 15l5 5M20 16v4h-4"/>'),
  many: svg('<path d="M3 11h10v10H3zM15 3h6v6h-6zM16.500 14.500h4.500v4.500h-4.500zM5.500 4h3.500v3.500H5.500z"/>'),
  table: svg('<path d="M3 4h18v16H3zM3 14.500h18M10 9v11"/><path d="M3 4h18v5H3z" fill="currentColor"/>'),
  poster: svg('<path d="M5 3h14v18H5z"/><path d="M5 21V10a11 11 0 0 1 11 11z" fill="currentColor"/><circle cx="14.800" cy="7.300" r="1.700" fill="currentColor" stroke="none"/>'),
  panels: svg('<path d="M3 4h18v16H3zM14 4v16M14 12h7"/>'),
  sun: svg('<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300L7 7M17 17l1.700 1.700M18.700 5.300L17 7M7 17l-1.700 1.700"/>'),
  seam: svg('<path d="M10 4H4v16h6M14 4h6v16h-6M12 3v3M12 10.500v3M12 18v3"/>'),
  mask: svg('<path d="M4 4h16v16H4z"/><circle cx="12" cy="12" r="4.500" fill="currentColor"/>'),
  camera: svg('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.8"/>'),
  sound: svg('<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>'),
  wave: svg('<path d="M3 8c3-4 6 4 9 0s6 4 9 0M3 16c3-4 6 4 9 0s6 4 9 0"/>'),
  bars: svg('<path d="M5 20v-6M10 20V5M15 20v-9M20 20V9"/>'),
  worn: svg('<path d="M4 8h9M4 12h5M4 16h12"/><path d="M17 8h.01M20 8h.01M13 12h.01M17 12h.01M20 12h.01M20 16h.01" stroke-width="2.3"/>'),
  over: svg('<rect x="3.5" y="3.5" width="12" height="12" rx="2"/><path d="M8.5 20.5h10a2 2 0 0 0 2-2v-10M12 20.5l8.5-8.5M16.5 20.5l4-4"/>'),
  finish: svg('<path d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01" stroke-width="2.3"/><path d="M12 9.5l2.5 2.5-2.5 2.5L9.5 12z" fill="currentColor"/>'),
  half: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>'),
  frame: svg('<path d="M3 3h18v18H3zM8 8h8v8H8z"/>'),
  letters: svg('<path d="M3 18l4-12 4 12M4.5 14h5"/><circle cx="17" cy="14.5" r="3.5"/><path d="M20.5 10.5V18"/>'),
  blocks: svg('<path d="M4 4h7v7H4z" fill="currentColor"/><path d="M20 4v7h-7a7 7 0 0 1 7-7zM4 13h7v7a7 7 0 0 1-7-7z"/><circle cx="16.5" cy="16.5" r="3.5"/>'),
  blend: svg('<path d="M4 4h11v11H4z"/><path d="M9 9h11v11H9z"/>'),
  save: svg('<path d="M12 3v12M7 10.500l5 5 5-5M4 20h16"/>'),
  mesh: svg('<path d="M4 5c5 3 11-3 16 0M4 12c5 3 11-3 16 0M4 19c5 3 11-3 16 0M5 4c3 5-3 11 0 16M12 4c3 5-3 11 0 16M19 4c3 5-3 11 0 16"/>'),
  mix: svg('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'),
};
const ICONS = {
  format: PHONE_ICON.format, theme: I.palette, reference: I.image, grid: I.grid, detail: I.detail, fill: I.fill, gradient: I.gradient, shapes: I.shapes, colors: PHONE_ICON.colors,
  harmony: I.mix, appearance: I.eye, presets: PHONE_ICON.presets, source: I.image, 'type:source': I.text, 'sound:source': I.sound, effects: PHONE_ICON.fx, audio: PHONE_ICON.light, 'snd-look': I.bars, 'snd-detail': I.detail, finish: I.finish, loose: I.apart, 'vid-crop': I.frame, 'vid-picture': I.half, 'vid-detail': I.detail, 'gr-tone': I.half,
  'tx-texture': PHONE_ICON.fx, 'tx-try': I.over, 'tx-wear': I.worn, 'tx-seam': I.grid, 'tx-adjust': PHONE_ICON.light, 'tx-dist': I.wave, 'tx-paint': PHONE_ICON.brush, 'tx-mask': I.text, 'tx-motion': PHONE_ICON.motion,
  'tp-layout': I.grid, 'tp-draw': I.blocks, 'tp-bg': I.fill, 'tp-letters': I.letters, 'tp-block': I.grid, 'tp-motion': PHONE_ICON.motion,
  'il-figure': I.cube, 'il-mix': I.blend, 'il-drawing': PHONE_ICON.light, 'il-look': I.eye, 'il-fx': PHONE_ICON.fx, 'il-text': I.text, 'il-frame': I.frame, 'il-paint': PHONE_ICON.brush, 'il-motion': PHONE_ICON.motion,
  shape: I.cube, sides: PHONE_ICON.layers, moves: I.turn, apart: I.apart, many: I.many, camera: I.camera, framing: I.frame,
  'da-model': I.poster, 'data:source': I.table, 'da-layout': I.panels, 'da-draw': PHONE_ICON.light, 'da-symbols': I.blocks, 'data:colors': PHONE_ICON.colors, 'da-fonts': I.text, 'da-motion': PHONE_ICON.motion, export: I.save,
  'grow-lines': I.turn, 'grow-tiles': I.blocks, 'grow-move': I.apart, 'grow-depth': PHONE_ICON.layers, 'ink-form': I.grid, 'ink-draw': I.shapes, 'ink-move': I.turn, 'ink-depth': PHONE_ICON.layers,
  'scan-look': I.blocks, 'scan-color': I.fill, 'scan-move': PHONE_ICON.motion,
  'gr-knots': I.mesh, 'tile-motion': PHONE_ICON.motion, 'gr-motion': PHONE_ICON.motion, 'vid-motion': PHONE_ICON.motion, 'ms-grid': I.grid, 'ms-density': I.gradient, 'ms-mask': I.mask, 'ms-seam': I.seam,
};
// Onde a folha para quando o dedo solta a alça: toque fecha, peteleco pra baixo
// desce um degrau, puxar quase tudo fecha, e voltar com o dedo é desistir.
export function pullEnds(d, speed, height) {
  if (Math.abs(d) < 10) return 'shut';
  if (speed < -0.2) return 'back';
  if (d > height * 0.6) return 'shut';
  return d > height * 0.3 || speed > 0.3 ? 'step' : 'back';
}

/** O ícone de cada passo do painel no computador (steps.js). */
export const stepIcon = (s) => ({ start: I.poster, draw: PHONE_ICON.light, color: PHONE_ICON.colors, move: PHONE_ICON.motion, fx: I.finish, test: I.over, end: I.save })[s];
// moram no botão Salvar do topo, não na faixa
const SAVE = ['export', 'share'];
// paleta, cores e harmonia são o mesmo assunto: um botão só, como no computador
const JOIN = { theme: 'colors', harmony: 'colors' };
// estas vão pro fim da faixa: primeiro o que é próprio da aba
const LAST = ['format'];
// e esta cabe na faixa da Textura: é o que se usa a toda hora
const pullUp = (list, keyOf) => {
  const at = list.findIndex((s) => keyOf(s) === 'tx-try');
  if (at > 3) list.splice(3, 0, ...list.splice(at, 1));
  return list;
};
// sem som ou vídeo não há nada na tela: já abre onde se escolhe
const START = { sound: 'source', video: 'source' };
// vão entre a imagem inteira e a folha
const AIR = 10;

const make = (tag, cls, ...kids) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (tag === 'button') e.type = 'button';
  e.append(...kids.filter(Boolean));
  return e;
};

/** Quanto da tela a faixa de baixo ocupa: no formato Tela a peça nasce na medida
 *  do que sobra. A folha aberta não entra na conta: ela só afasta a peça (fit),
 *  senão abrir um menu mudaria a proporção do arquivo. */
export function sheetReserve() {
  return document.body.classList.contains('phone-ui') ? document.querySelector('.ps-bar')?.offsetHeight || BAR : 0;
}

/** O ícone e o nome de uma seção, os mesmos no celular e no computador. */
export const sectionFace = (id, k, fallback) => ({ icon: ICONS[`${id}:${k}`] || ICONS[k] || I.grid, name: tl(`${id}:${k}`) || tl(k) || fallback });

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
    // girou o tablet: o painel do outro formato abre na mesma seção
    const at = document.querySelector('.ps-panel .control-section.ps-on[data-section-id]');
    detach();
    prepare(mod);
    attach(content, mod);
    if (at?.isConnected && !document.body.classList.contains('phone-ui')) at.dispatchEvent(new CustomEvent('kata:show'));
    window.dispatchEvent(new Event('resize'));
  });
  return { prepare, attach, detach };
}

function mountSheet(panel, id) {
  const stage = panel.closest('.gi-layout, .mo-layout').querySelector('.gi-stage, .mo-stage');
  const image = stage.querySelector('.gi-preview-wrap, .vt-preview-wrap, .mo-preview-wrap');
  let open = null; // a seção aberta, ou 'save'
  let last = null;
  let seen = null; // a aba que a faixa já mostrou
  let sig = '';
  const faces = new Map(); // os dois primeiros ajustes de cada seção
  const tops = new Map(); // rolagem de cada seção
  let facing = null; // a seção que já estava à mostra: mexer nela não rola de volta

  const grab = make('button', 'ps-grab');
  const sheet = make('div', 'ps-sheet is-shut');
  const bar = make('div', 'ps-bar pp-tabs pp-roll');
  bar.setAttribute('role', 'toolbar');
  panel.before(sheet);
  sheet.append(grab, panel);
  panel.classList.add('ps-panel');
  sheet.inert = true;
  document.body.append(bar);
  const pages = pageTabs(bar, isFigma ? 60 : 108);

  // ---- o topo: voltar, avançar, sorte, salvar ----
  const top = make('div', 'pp-bar');
  const press = (sel) => panel.querySelector('.ob-dock ' + sel)?.click();
  let undo, redo, saveBtn;
  const stopOf = () => [...panel.querySelectorAll('.vt-recording')].find((b) => /parar|stop|停止/i.test(b.textContent));
  function buildTop() {
    grab.setAttribute('aria-label', pick(['Fechar menu', 'Close menu']));
    undo = iconOnly(PHONE_ICON.undo, tl('undo'), () => press('.kh-back'));
    redo = iconOnly(PHONE_ICON.redo, tl('redo'), () => press('.kh-forward'));
    saveBtn = make('button', 'pp-out', tl('save'));
    saveBtn.addEventListener('click', () => {
      // gravação que a pessoa mesma termina: um toque para e baixa
      const stop = stopOf();
      if (stop) return void stop.click();
      tops.delete('save'); // abre sempre no topo
      show(open === 'save' ? null : 'save');
    });
    const star = panel.querySelector('.ob-dock .dk-star svg')?.outerHTML;
    top.replaceChildren(...[undo, redo, star && iconOnly(star, tl('lucky'), () => press('.dk-star'), 'pp-star'), saveBtn].filter(Boolean));
  }

  // ---- as seções ----
  const keyOf = (s) => s.dataset.sectionId || '';
  // グラデ é como se diz no dia a dia; o nome inteiro não cabe na barra
  const nameOf = (s) => (tl(`${id}:${keyOf(s)}`) || tl(keyOf(s)) || s.querySelector('.control-section-title').textContent).replace('グラデーション', 'グラデ');
  const sections = () => [...panel.querySelectorAll('.control-section[data-section-id]')].filter((s) => !s.parentElement.closest('.control-section'));

  /** O botão em que a seção mora: o dela, ou o da seção a que ela se junta. */
  const homeOf = (k) => (JOIN[k] && panel.querySelector(`.control-section[data-section-id="${JOIN[k]}"]`) ? JOIN[k] : k);
  const own = (s) => !SAVE.includes(keyOf(s)) && homeOf(keyOf(s)) === keyOf(s);

  // a barra do celular tem 57px por nome: este não cabe em japonês
  const brief = (n) => (n === 'アニメーション' ? '動き' : n);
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
          const b = make('button', 'pp-tab', ico, make('span', '', brief(nameOf(s))));
          b.dataset.tab = k;
          b.addEventListener('click', () => {
            show(open === k ? null : k);
          });
          return b;
        })
      );
      bar.scrollLeft = at;
      pages.fit();
    }
    for (const b of bar.children) {
      const on = b.dataset.tab === open;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-expanded', String(on));
      // só quando a aba muda: o painel se refaz a cada ajuste e puxava a faixa debaixo do dedo
      if (on && seen !== open) pages.reveal(b);
    }
    seen = open;
    saveBtn.classList.toggle('is-on', open === 'save');
    saveBtn.setAttribute('aria-expanded', String(open === 'save'));
  }

  // marca o que aparece; o resto do painel some por CSS
  function apply() {
    const all = sections();
    const list = all.filter(own);
    if (open) open = homeOf(open);
    pullUp(list.sort((a, b) => LAST.includes(keyOf(a)) - LAST.includes(keyOf(b))), keyOf);
    // Objeto | Fundo troca as seções: a aberta pode ter sumido
    if (missing && open !== 'save' && list.some((s) => keyOf(s) === missing)) ((open = missing), (missing = null));
    else if (open && open !== 'save' && !list.some((s) => keyOf(s) === open)) ((missing ??= open), (open = keyOf(list.find((s) => s.dataset.pane) || list[0])));
    let shown = null;
    for (const s of all) {
      const on = open === 'save' ? SAVE.includes(keyOf(s)) : homeOf(keyOf(s)) === open;
      s.classList.toggle('ps-on', on);
      if (on) {
        if (!shown || keyOf(s) === open) shown = s;
        s.querySelector('.control-section-body-inner').inert = false;
      }
    }
    panel.querySelector('.ob-dock')?.classList.toggle('ps-on', open === 'save');
    panel.querySelector('.ob-switch')?.classList.toggle('ps-on', !!shown?.dataset.pane && open !== 'save');
    // pausar, ao contrário...: junto do movimento
    panel.querySelector('.ob-quick')?.classList.toggle('ps-on', open === 'moves' || open === 'il-motion');
    paintBar(list);
    undo.disabled = !!panel.querySelector('.kh-back')?.disabled;
    redo.disabled = !!panel.querySelector('.kh-forward')?.disabled;
    // a aba ganhou outros ajustes desde a última vez (trocou a figura): começa do topo
    const sig = [...panel.querySelectorAll('.control-label, .rs-name')].filter((e) => e.getClientRects().length).slice(0, 2).map((e) => e.textContent).join('|');
    if (open !== facing && faces.has(open) && faces.get(open) !== sig) tops.delete(open);
    facing = open;
    faces.set(open, sig);
    panel.scrollTop = tops.get(open) || 0;
    size();
    more();
  }

  // ---- a altura acompanha o conteúdo: cresce na hora, e só encolhe depois que a
  // pessoa parou, pra um segundo toque na mesma chave não cair no vazio ----
  let tallNow = 0;
  let tabNow = null;
  let calm = 0;
  const slide = (from, to) => {
    if (Math.abs(from - to) < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sheet.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  };
  let rest = 0;
  function size() {
    if (!open) return void ((tallNow = 0), clearTimeout(calm), (sheet.style.height = ''));
    const held = sheet.style.height;
    sheet.style.height = '';
    // o respiro que segura o lugar não conta: senão a folha nunca encolhe com ele
    const pad = panel.querySelector(':scope > .hold-room');
    const at = panel.scrollTop;
    if (pad) pad.style.display = 'none';
    const to = sheet.offsetHeight;
    if (pad) {
      pad.style.display = '';
      panel.scrollTop = at;
      // passou o tempo do segundo toque: o vazio fecha sozinho
      clearTimeout(rest);
      rest = setTimeout(() => {
        if (tuning) return;
        pad.style.transition = 'height 0.26s ease';
        pad.style.height = '0px';
      }, 1600);
    }
    const same = tabNow === open && tallNow;
    tabNow = open;
    if (!same || to >= tallNow) {
      clearTimeout(calm);
      if (same) slide(tallNow, to);
      tallNow = to;
      return;
    }
    if (to === tallNow) return;
    sheet.style.height = `${tallNow}px`;
    if (held) return; // já está esperando
    const wait = () => {
      clearTimeout(calm);
      calm = setTimeout(() => {
        if (tuning) return wait();
        for (const pad of panel.querySelectorAll(':scope > .hold-room, :scope > .hold-top')) pad.remove();
        sheet.style.height = '';
        const low = sheet.offsetHeight;
        slide(tallNow, low);
        tallNow = low;
      }, 1600);
    };
    wait();
  }

  // Ligar uma chave faz o painel crescer pra cima, e ela sai de baixo do dedo. Um segundo
  // toque no mesmo ponto cairia em outro ajuste: esse não vale, por meio segundo.
  let tapped = null;
  sheet.addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    const sw = e.target.closest('[role="switch"]');
    const now = { t: performance.now(), x: e.clientX, y: e.clientY, h: sheet.offsetHeight, id: sw?.getAttribute('aria-label') || sw?.textContent };
    const p = tapped;
    if (p && now.t - p.t < 550 && Math.hypot(now.x - p.x, now.y - p.y) < 24 && Math.abs(sheet.offsetHeight - p.h) > 12 && now.id !== p.id) {
      e.preventDefault();
      return e.stopImmediatePropagation();
    }
    tapped = sw ? now : null;
  }, true);

  // o que rola em volta da peça
  const rails = () => {
    const l = [];
    for (let p = image?.parentElement; p; p = p.parentElement) l.push(p);
    return l;
  };
  // a peça tocada tem ajustes próprios: a folha abre neles
  const onOpen = (e) => {
    const sec = e.target.closest?.('.control-section');
    if (sec) show(keyOf(sec));
  };
  panel.addEventListener('kata:open', onOpen);
  let missing = null; // a seção aberta sumiu (Sorte num desenho sem formas): volta com ela
  function show(next) {
    missing = null;
    // rolada pra baixo, a peça sumia atrás do topo quando a folha abria
    if (next && !open) for (const p of rails()) if (p.scrollTop) p.scrollTop = 0;
    if (next) next = homeOf(next);
    if (next && next !== last) sheet.classList.remove('is-tall');
    if (next) last = next;
    // o respiro era da aba que estava aberta (holdPlace.js)
    if (next !== open) for (const pad of panel.querySelectorAll(':scope > .hold-room, :scope > .hold-top')) pad.remove();
    open = next;
    sheet.classList.toggle('is-shut', !open);
    sheet.classList.toggle('is-save', open === 'save');
    if (!open) sheet.classList.remove('is-tall');
    sheet.inert = !open;
    sheet.setAttribute('aria-label', open === 'save' ? tl('saveTab') : tl('tools'));
    // recolhendo, o conteúdo fica até a folha sair da tela
    if (open) apply();
    else paintBar(pullUp(sections().filter(own).sort((a, b) => LAST.includes(keyOf(a)) - LAST.includes(keyOf(b))), keyOf));
    fit();
  }

  // ---- a imagem inteira acima da folha: só encolhe na tela, a peça não muda ----
  function fit() {
    if (!image) return;
    let k = 1;
    if (open) {
      // rolada, a peça continua na mesma medida: a conta é com a tela no topo
      let up = 0;
      for (let p = image.parentElement; p; p = p.parentElement) up += p.scrollTop;
      const y = image.getBoundingClientRect().top + up;
      const room = window.innerHeight - bar.offsetHeight - sheet.offsetHeight - y - AIR;
      k = Math.max(0.08, Math.min(1, room / Math.max(1, image.offsetHeight)));
    }
    image.style.setProperty('--ps-fit', k.toFixed(4));
    // o que vem depois da peça sobe junto com ela e rola até passar da folha
    const below = [...image.parentElement.children].some((e) => e.matches('.mo-repeat-preview-wrap') && e.offsetHeight);
    image.style.marginBottom = below && k < 1 ? `${Math.round(image.offsetHeight * (k - 1))}px` : '';
    document.body.style.setProperty('--ps-open', below && open ? `${sheet.offsetHeight}px` : '0px');
  }

  // ---- puxar a alça: pra cima aumenta, pra baixo a folha desce junto com o dedo ----
  let from = null;
  const place = (y) => ((sheet.style.transition = 'none'), (sheet.style.transform = `translateY(${y}px)`));
  // solta de onde está: a transição da folha leva até o lugar novo
  const settle = () => (void sheet.offsetHeight, (sheet.style.transition = ''), (sheet.style.transform = ''));
  const grow = () => {
    const was = sheet.offsetHeight;
    sheet.classList.add('is-tall');
    tabNow = null;
    size();
    // já cabia inteira: não tem estado alto pra desfazer depois
    if (Math.abs(sheet.offsetHeight - was) < 2 && sheet.scrollHeight <= sheet.clientHeight + 2) sheet.classList.remove('is-tall');
  };
  grab.addEventListener('pointerdown', (e) => {
    if (from) return; // segundo dedo não conta
    from = { id: e.pointerId, y: e.clientY, at: e.timeStamp, last: e.clientY, when: e.timeStamp, speed: null };
    grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', (e) => {
    if (from?.id !== e.pointerId) return;
    const d = e.clientY - from.y;
    if (e.clientY !== from.last) {
      from.speed = (e.clientY - from.last) / Math.max(e.timeStamp - from.when, 4);
      from.last = e.clientY;
      from.when = e.timeStamp;
    }
    if (d < -24) return (from = null), settle(), grow();
    place(Math.max(0, d));
  });
  grab.addEventListener('pointerup', (e) => {
    if (from?.id !== e.pointerId) return;
    const d = e.clientY - from.y;
    // aba pesada pode soltar sem nenhum movimento ter chegado; dedo parado antes de soltar não é peteleco
    const speed = from.speed == null ? d / Math.max(e.timeStamp - from.at, 4) : e.timeStamp - from.when > 50 ? 0 : from.speed;
    from = null;
    if (d < -24) return settle(), grow();
    const end = pullEnds(d, speed, sheet.offsetHeight);
    if (end === 'back') return settle();
    if (end === 'shut' || !sheet.classList.contains('is-tall')) return settle(), show(null);
    const was = sheet.offsetHeight;
    sheet.classList.remove('is-tall');
    tabNow = null;
    size();
    place(d - (was - sheet.offsetHeight)); // a borda de cima continua embaixo do dedo
    settle();
  });
  grab.addEventListener('pointercancel', () => from && ((from = null), settle()));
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

  const more = () => sheet.classList.toggle('has-more', panel.scrollHeight - panel.clientHeight - panel.scrollTop > 8);
  const onScroll = () => (more(), open && tops.set(open, panel.scrollTop));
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
  // gravando com o menu fechado: o botão de salvar avisa, e abre onde fica o parar
  const sayRec = () => {
    if (!saveBtn) return;
    const on = !!panel.querySelector('.vt-recording, .ob-dock .is-busy');
    const text = stopOf() ? pick(['Parar', 'Stop']) : on ? pick(['Gravando', 'Recording']) : tl('save');
    if (text === saveBtn.textContent) return;
    saveBtn.classList.toggle('is-rec', on);
    saveBtn.textContent = text;
  };
  const recs = new MutationObserver(sayRec);
  recs.observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'], characterData: true });
  const mo = new MutationObserver(apply);
  mo.observe(panel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  const ro = new ResizeObserver(() => (fit(), more()));
  ro.observe(sheet);
  if (image) ro.observe(image);
  const offLang = onLangChange(() => (buildTop(), (sig = ''), apply()));

  if (START[id]) show(START[id]);

  return () => {
    mo.disconnect();
    recs.disconnect();
    ro.disconnect();
    offLang();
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
    pages.off();
    bar.remove();
    top.remove();
  };
}

