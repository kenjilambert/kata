// O espaço de trabalho do Studio no computador: puxar a divisa entre os
// painéis, trocar um painel de lugar, dobrar e esconder. Fica guardado neste
// navegador, não na peça: é da pessoa, não da arte.
import { canMove, DUR, EASE } from '../../ui/motion.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createButton } from '../../ui/controls/button.js';

const KEY = 'kata-studio-panels';
const START = { main: 'left', layers: 'over', tools: 'left', mainW: 0, sideW: 0, layersH: 0, lowH: 190, fold: false, fx: false, rail: false, cats: false, box: false, away: { main: false, side: false } };
// main: ícones sem nome e uma fileira só de efeitos
const MIN = { main: 206, side: 224, stage: 260, layers: 84, pane: 72 };
const SNAP = { rail: 150, side: 130, fold: 60 };
const one = (v, list, def) => (list.includes(v) ? v : def);
const size = (v, def = 0) => (Number.isFinite(v) && v > 0 ? Math.min(4000, Math.round(v)) : def);
export function cleanPanels(p) {
  const away = { main: p?.away?.main === true, side: p?.away?.side === true };
  // o painel da esquerda sozinho nunca some: ficam os ícones, que abrem ele de volta
  const iconsOnly = away.main && !away.side;
  return {
    main: one(p?.main, ['left', 'right'], START.main),
    layers: one(p?.layers, ['over', 'under', 'low'], START.layers),
    tools: one(p?.tools, ['left', 'right', 'top', 'bottom'], START.tools),
    mainW: size(p?.mainW),
    sideW: size(p?.sideW),
    layersH: size(p?.layersH),
    lowH: size(p?.lowH, START.lowH),
    fold: p?.fold === true,
    // efeitos e ajustes recolhidos embaixo das camadas
    fx: p?.fx === true && p?.fold !== true,
    // recolhidos: o painel só com os ícones, os assuntos dos efeitos e a caixa de ferramentas
    rail: p?.rail === true || iconsOnly,
    cats: typeof p?.cats === 'boolean' ? p.cats : globalThis.innerHeight < 800,
    box: typeof p?.box === 'boolean' ? p.box : globalThis.innerWidth < 1100,
    away: { main: away.main && away.side, side: away.side },
  };
}
const read = () => {
  try {
    return cleanPanels(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return cleanPanels();
  }
};

export function createPanels({ root, sidebar, stage, side, div, iconBtn, tl, alone, busy, count, simple, rebuild, pulled }) {
  let P = read();
  // tela baixa e ninguém arrumou os painéis ainda: com uma camada só, a lista fica dobrada
  let auto = !localStorage.getItem(KEY) && innerHeight < 800;
  const save = () => {
    auto = false;
    try {
      localStorage.setItem(KEY, JSON.stringify(P));
    } catch {}
  };
  const low = div('mo-controls ob-controls ph-side ph-low');
  low.hidden = true;

  // ---- as divisas ----
  const bars = {};
  const clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(a, v));
  // até onde cada painel pode crescer sem espremer a imagem
  const roomFor = (k) => {
    const other = k === 'main' ? side : sidebar;
    return root.clientWidth - (other.offsetWidth || 0) - 32 - MIN.stage;
  };
  // as camadas descem até sobrar um pedaço dos efeitos; passou disso, eles recolhem
  const layersMax = () => Math.max(MIN.layers, side.clientHeight - (side.querySelector('.ph-tabbar')?.offsetHeight || 52) - 14 - MIN.pane);
  function split(k, name) {
    const upright = k === 'main' || k === 'side';
    const bar = div('ph-split is-' + (upright ? 'v' : 'h'), div('ph-split-grip'));
    bar.dataset.split = k;
    bar.tabIndex = 0;
    bar.setAttribute('role', 'separator');
    bar.setAttribute('aria-orientation', upright ? 'vertical' : 'horizontal');
    bar.setAttribute('aria-label', tl(name));
    bar.title = `${tl(name)}. ${tl('spTip')}`;
    const now = () => ({ main: sidebar.offsetWidth, side: side.offsetWidth, layers: side.querySelector('.ph-top')?.offsetHeight || 0, low: low.offsetHeight })[k];
    const set = (v) => {
      if (upright) {
        P.away[k] = k === 'side' && v < SNAP.side;
        if (k === 'main') P.rail = v < SNAP.rail;
        if (!P.away[k] && !(k === 'main' && P.rail)) P[k + 'W'] = Math.round(clamp(v, MIN[k], roomFor(k)));
      } else if (k === 'layers') {
        P.fold = v < SNAP.fold;
        P.fx = !P.fold && v > layersMax() + MIN.pane / 2;
        if (!P.fold && !P.fx) P.layersH = Math.round(clamp(v, MIN.layers, layersMax()));
      } else {
        P.fold = v < SNAP.fold;
        if (!P.fold) P.lowH = Math.round(clamp(v, MIN.layers, root.clientHeight * 0.75));
      }
      apply();
    };
    // pra que lado puxar faz o painel crescer
    const way = () => ({ main: P.main === 'left' ? 1 : -1, side: P.main === 'left' ? -1 : 1, layers: P.layers === 'over' ? 1 : -1, low: -1 })[k];
    const closed = () => (k === 'main' ? P.rail || P.away.main : k === 'side' ? P.away.side : P.fold || (k === 'layers' && P.fx));
    const flip = () => {
      if (k === 'main') (P.rail = !closed()), (P.away.main = false);
      else if (k === 'side') P.away.side = !P.away.side;
      else if (closed()) P.fold = P.fx = false;
      else P.fold = true;
      apply();
      save();
    };
    bar.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      bar.focus({ preventScroll: true });
      bar.setPointerCapture(e.pointerId);
      const from = upright ? e.clientX : e.clientY;
      const was = (upright && P.away[k]) ? 0 : now();
      const onGrip = e.target !== bar;
      let far = false;
      bar.classList.add('is-on');
      document.body.classList.add(upright ? 'is-splitting-v' : 'is-splitting-h');
      const go = (v) => {
        const d = (upright ? v.clientX : v.clientY) - from;
        far ||= Math.abs(d) > 4;
        if (far) pulled?.(), set(was + d * way());
      };
      const end = () => {
        bar.removeEventListener('pointermove', go);
        bar.removeEventListener('lostpointercapture', end);
        bar.classList.remove('is-on');
        document.body.classList.remove('is-splitting-v', 'is-splitting-h');
        // o puxador do meio também é botão: um clique recolhe ou abre
        if (!far && (closed() || (upright && onGrip))) return flip();
        save();
      };
      bar.addEventListener('pointermove', go);
      bar.addEventListener('lostpointercapture', end);
    });
    bar.addEventListener('dblclick', (e) => {
      if (upright && e.target !== bar) return;
      if (upright) (P[k + 'W'] = 0), (P.away[k] = false), (P.rail = k === 'main' ? false : P.rail);
      else if (k === 'layers') (P.layersH = 0), (P.fold = P.fx = false);
      else (P.lowH = START.lowH), (P.fold = false);
      apply();
      save();
    });
    bar.addEventListener('keydown', (e) => {
      const d = upright ? { ArrowLeft: -1, ArrowRight: 1 }[e.key] : { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (e.key === 'Enter' || e.key === ' ') flip();
      else if (d) (set((closed() && !P.fx ? 160 : now()) + d * way() * (e.shiftKey ? 64 : 16)), save());
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    return (bars[k] = bar);
  }
  const mainBar = split('main', 'spMainW');
  const sideBar = split('side', 'spSideW');
  const lowBar = split('low', 'spLayersH');
  const layersBar = split('layers', 'spLayersH');
  root.append(mainBar, sideBar, lowBar, low);

  function apply() {
    const off = alone(); // celular
    if (auto && P.layers !== 'low') P.fold = count() < 2;
    root.classList.toggle('is-docked', !off);
    const single = side.hidden;
    stage.dataset.tools = off || busy() ? 'left' : P.tools;
    const isLow = !single && P.layers === 'low' && !off;
    low.hidden = lowBar.hidden = !isLow;
    sideBar.hidden = single || off;
    mainBar.hidden = off;
    root.classList.toggle('is-railed', P.rail && !off);
    root.classList.toggle('is-fxfold', P.fx && !P.fold && !isLow && !single && !off);
    stage.classList.toggle('is-toolfold', P.box && !off);
    root.dataset.main = P.main;
    root.dataset.layers = isLow ? 'low' : 'side';
    side.dataset.layers = P.layers;
    if (off) {
      for (const el of [sidebar, side, low]) (el.style.width = el.style.height = ''), el.classList.remove('is-away');
      return;
    }
    // janela menor que quando a pessoa puxou: o painel cede antes da imagem
    const fit = (k, el) => {
      el.classList.toggle('is-away', P.away[k]);
      el.style.width = P[k + 'W'] ? clamp(P[k + 'W'], MIN[k], Math.max(MIN[k], root.clientWidth * 0.6)) + 'px' : '';
    };
    fit('main', sidebar);
    if (P.rail) sidebar.style.width = 'auto';
    fit('side', side);
    const over = root.clientWidth - sidebar.offsetWidth - (single ? 0 : side.offsetWidth) - 32 - MIN.stage;
    if (over < 0)
      for (const [k, el] of [['side', side], ['main', sidebar]]) {
        const w = el.offsetWidth;
        const free = root.clientWidth - sidebar.offsetWidth - (single ? 0 : side.offsetWidth) - 32 - MIN.stage;
        if (free < 0 && P[k + 'W'] && w > MIN[k] && !(el === sidebar && P.rail)) el.style.width = Math.max(MIN[k], w + free) + 'px';
      }
    // estreito demais pra ícone e nome: fica o nome
    const mainW = P.away.main || P.rail ? 0 : sidebar.offsetWidth;
    root.classList.toggle('is-slim', !!mainW && mainW < 330);
    root.classList.toggle('is-thin', !!mainW && mainW < 272);
    low.style.height = P.fold ? 'auto' : Math.min(P.lowH, root.clientHeight * 0.75) + 'px';
    const top = root.querySelector('.ph-top');
    if (top) {
      top.classList.toggle('is-fold', P.fold);
      const sized = !isLow && !P.fold && (!!P.layersH || P.fx);
      top.style.height = sized && !P.fx ? Math.min(P.layersH, layersMax()) + 'px' : '';
      top.classList.toggle('is-sized', sized);
    }
    for (const b of root.querySelectorAll('.ph-foldbtn')) {
      const shut = P[b.dataset.fold];
      b.setAttribute('aria-expanded', String(!shut));
      b.title = tl(shut ? 'spOpen' : 'spFold');
      b.setAttribute('aria-label', b.title);
    }
    for (const [k, b] of Object.entries(bars)) {
      const shut = k === 'main' ? P.rail || P.away.main : k === 'side' ? P.away.side : P.fold;
      b.classList.toggle('is-shut', shut);
      // a seta aponta pra onde o painel vai: recolhe quando aberto, abre quando fechado
      const inward = (k === 'main') === (P.main === 'left') ? 'right' : 'left';
      b.dataset.arrow = k === 'main' || k === 'side' ? (shut ? inward : inward === 'right' ? 'left' : 'right') : '';
      if (b.dataset.arrow) b.firstChild.title = tl(shut ? 'spOpen' : 'spFold');
    }
    menuBtn.classList.toggle('is-on', !!menu || (P.away.main && (single || P.away.side)));
    stage.classList.toggle('is-tight', stage.clientWidth - (stage.classList.contains('nd-side') ? parseFloat(stage.style.getPropertyValue('--ndw')) || 0 : 0) < 470);
    fitList();
  }
  let frame = 0;
  const onResize = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => root.isConnected && apply());
  };
  addEventListener('resize', onResize);
  // a lista dos efeitos fica sempre à vista, com até 42% da altura
  function fitList() {
    const pane = side.querySelector('.ph-pane');
    pane?.style.setProperty('--fxmax', Math.max(128, Math.round(pane.clientHeight * 0.42)) + 'px');
  }

  // ---- trocar de lugar: pega pelo puxador e solta num dos lugares acesos ----
  const PLACES = {
    main: () => {
      const r = root.getBoundingClientRect();
      const w = Math.min(340, r.width * 0.3);
      return [['left', r.left, r.top, w, r.height, 'spLeft'], ['right', r.right - w, r.top, w, r.height, 'spRight']];
    },
    layers: () => {
      const s = (P.away.side ? sideBar : side).getBoundingClientRect();
      const g = stage.getBoundingClientRect();
      const w = Math.max(s.width, 230);
      const x = P.main === 'left' ? s.right - w : s.left;
      const h = Math.min(200, g.height * 0.32);
      return [['over', x, s.top, w, s.height / 2 - 4, 'spOver'], ['under', x, s.top + s.height / 2 + 4, w, s.height / 2 - 4, 'spUnder'], ['low', g.left, g.bottom - h, g.width - (P.away.side ? w : 0), h, 'spLow']];
    },
    tools: () => {
      const r = stage.getBoundingClientRect();
      const t = 92;
      return [['left', r.left, r.top + t, t, r.height - t * 2, 'spLeft'], ['right', r.right - t, r.top + t, t, r.height - t * 2, 'spRight'], ['top', r.left + t, r.top, r.width - t * 2, t, 'spTop'], ['bottom', r.left + t, r.bottom - t, r.width - t * 2, t, 'spBottom']];
    },
  };
  function move(k, to) {
    if (P[k] === to) return;
    P[k] = to;
    if (k === 'main') P.away.main = false;
    if (k === 'layers') P.fold = false;
    save();
    rebuild();
  }
  function grip(k, name) {
    const b = iconBtn('grip', tl(name), () => {}, 'ph-dockgrip');
    b.addEventListener('keydown', (e) => {
      const list = PLACES[k]().map((z) => z[0]);
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      move(k, list[(list.indexOf(P[k]) + d + list.length) % list.length]);
      root.querySelector(`.ph-dockgrip[data-dock="${k}"]`)?.focus();
    });
    b.dataset.dock = k;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const veil = div('ph-dockveil');
      let zones = [];
      let on = null;
      let far = false;
      const go = (v) => {
        far ||= Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 6;
        if (!far) return;
        if (!veil.isConnected) {
          zones = PLACES[k]().map(([to, x, y, w, h, word]) => {
            const z = div('ph-dockzone', tl(word));
            z.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
            veil.append(z);
            return { to, z, x, y, w, h };
          });
          document.body.append(veil);
        }
        const gap = (z) => Math.hypot(Math.max(z.x - v.clientX, 0, v.clientX - z.x - z.w), Math.max(z.y - v.clientY, 0, v.clientY - z.y - z.h));
        on = [...zones].sort((a, c) => gap(a) - gap(c))[0];
        if (gap(on) > 260) on = null;
        zones.forEach((z) => z.z.classList.toggle('is-on', z === on));
      };
      const end = (v) => {
        removeEventListener('pointermove', go, true);
        removeEventListener('pointerup', end, true);
        removeEventListener('pointercancel', end, true);
        removeEventListener('keydown', esc, true);
        veil.remove();
        if (far && on && v?.type === 'pointerup') move(k, on.to);
      };
      const esc = (v) => v.key === 'Escape' && (v.preventDefault(), v.stopImmediatePropagation(), end());
      addEventListener('pointermove', go, true);
      addEventListener('pointerup', end, true);
      addEventListener('pointercancel', end, true);
      addEventListener('keydown', esc, true);
    });
    return b;
  }
  // k: fold (camadas), rail (painel), cats (assuntos), box (ferramentas)
  function foldBtn(k, after) {
    const b = iconBtn('chev', tl('spFold'), () => {
      P[k] = !P[k];
      // camadas e efeitos dividem a coluna: um dos dois fica sempre aberto
      if (P[k] && k === 'fold') P.fx = false;
      if (P[k] && k === 'fx') P.fold = false;
      apply();
      save();
      after?.();
    }, 'ph-foldbtn');
    b.dataset.fold = k;
    b.setAttribute('aria-expanded', String(!P[k])); // já nasce virada: refazer o painel não gira a seta
    return b;
  }

  // ---- o menu: as mesmas trocas, pra quem prefere clicar ----
  let menu = null;
  const menuBtn = iconBtn('panes', tl('spTitle'), () => (menu ? shut() : open()));
  menuBtn.setAttribute('aria-haspopup', 'dialog');
  const outside = (e) => !menu.contains(e.target) && !menuBtn.contains(e.target) && shut();
  const escKey = (e) => e.key === 'Escape' && (e.preventDefault(), e.stopImmediatePropagation(), shut(), menuBtn.focus());
  function shut() {
    menu?.remove();
    menu = null;
    menuBtn.setAttribute('aria-expanded', 'false');
    removeEventListener('pointerdown', outside, true);
    removeEventListener('keydown', escKey, true);
    apply();
  }
  function open() {
    menu = div('ph-space');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', tl('spTitle'));
    fillMenu();
    stage.append(menu);
    menuBtn.setAttribute('aria-expanded', 'true');
    addEventListener('pointerdown', outside, true);
    addEventListener('keydown', escKey, true);
    apply();
  }
  function fillMenu() {
    const pick = (k, label, list) => createSegmented({ label, options: list.map(([value, word]) => ({ value, label: tl(word) })), value: P[k], onChange: (v) => (move(k, v), menu && fillMenu()) }).el;
    const hidden = P.away.main && (side.hidden || P.away.side);
    menu.replaceChildren(
      Object.assign(document.createElement('h3'), { textContent: tl('spTitle') }),
      pick('main', tl('spMain'), [['left', 'spLeft'], ['right', 'spRight']]),
      ...(side.hidden ? [] : [pick('layers', tl('layersT'), [['over', 'spOver'], ['under', 'spUnder'], ['low', 'spLow']])]),
      pick('tools', tl('spTools'), [['left', 'spLeft'], ['right', 'spRight'], ['top', 'spTop'], ['bottom', 'spBottom']]),
      div('ob-dock-row',
        createButton({ label: tl(hidden ? 'spShow' : 'spHide'), onClick: () => (all(), menu && fillMenu()) }).el,
        createButton({ label: tl('spReset'), onClick: () => ((P = cleanPanels()), save(), rebuild(), menu && fillMenu()) }).el
      ),
      createButton({ label: tl('goSimple'), onClick: () => (shut(), simple()) }).el,
      Object.assign(document.createElement('p'), { className: 'control-hint', textContent: tl('spHint') })
    );
  }
  // só a imagem: esconde tudo, e volta como estava
  function all() {
    const hide = !(P.away.main && (side.hidden || P.away.side));
    P.away = { main: hide, side: hide };
    if (!hide) P.rail = false;
    if (hide && P.layers === 'low') P.fold = true;
    apply();
    save();
  }
  return {
    low,
    layersBar,
    menuBtn,
    grip,
    foldBtn,
    apply,
    fitList,
    all,
    isLow: () => P.layers === 'low',
    isShut: (k) => P[k],
    openRail() {
      if (!P.rail && !P.away.main) return;
      P.rail = P.away.main = false;
      save();
    },
    show(k) {
      if (!P.away[k] && !(k === 'side' && P.fx)) return;
      P.away[k] = false;
      if (k === 'side') P.fx = false;
      apply();
      save();
    },
    word() {
      menuBtn.title = tl('spTitle');
      menuBtn.setAttribute('aria-label', tl('spTitle'));
      for (const [b, w] of [[mainBar, 'spMainW'], [sideBar, 'spSideW'], [lowBar, 'spLayersH'], [layersBar, 'spLayersH']]) (b.setAttribute('aria-label', tl(w)), (b.title = `${tl(w)}. ${tl('spTip')}`));
    },
    // já está aberto: pisca pra mostrar onde
    ping(...els) {
      for (const el of els) {
        if (!el) continue;
        el.classList.remove('is-ping');
        void el.offsetWidth;
        el.classList.add('is-ping');
        setTimeout(() => el.classList.remove('is-ping'), 1000);
      }
    },
    destroy() {
      removeEventListener('resize', onResize);
      if (menu) shut();
    },
  };
}

// A miniatura escolhida voa até a linha dela na lista: mostra onde o efeito foi parar.
export function flyTo(shot, row) {
  const to = row?.getBoundingClientRect();
  if (!shot || !to?.width) return;
  const glow = () => row.animate?.([{ background: 'var(--accent-2)' }, { background: 'transparent' }], { duration: 900, easing: 'ease-out' });
  if (!canMove()) return void glow();
  const { rect: a, el } = shot;
  el.classList.add('ph-flying');
  el.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  document.body.append(el);
  const k = Math.min(1, 34 / a.height);
  const [x, y] = [to.left + 34 - a.left, to.top + to.height / 2 - (a.height * k) / 2 - a.top];
  row.animate([{ opacity: 0.15 }, { opacity: 0.15, offset: 0.7 }, { opacity: 1 }], { duration: 560 });
  el.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${x * 0.45}px, ${Math.min(0, y) * 0.5 + y * 0.12 - 46}px) scale(${1 - (1 - k) * 0.35})`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
      { transform: `translate(${x}px, ${y}px) scale(${k})`, opacity: 1, offset: 0.92 },
      { transform: `translate(${x}px, ${y}px) scale(${k * 0.8})`, opacity: 0 },
    ],
    { duration: DUR.slow + 220, easing: EASE.out, fill: 'forwards' }
  ).finished.then(() => (el.remove(), glow()), () => el.remove());
}
/** Tira o retrato da miniatura antes de o painel ser refeito. */
export function shotOf(cv) {
  const rect = cv?.getBoundingClientRect();
  if (!rect?.width || !cv.width) return null;
  const el = document.createElement('canvas');
  [el.width, el.height] = [cv.width, cv.height];
  try {
    el.getContext('2d').drawImage(cv, 0, 0);
  } catch {
    return null;
  }
  return { rect, el };
}
