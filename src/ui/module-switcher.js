// Troca de aba do Kata: "grade de modos".
//
// No topo fica um botão só, com o logo e o nome da aba aberta. Ao apertar:
//   - abre embaixo uma grade 3×3 com o logo e o nome de cada modo;
//   - os outros modos saem de trás do botão como ícones, metade de cada lado,
//     só os que cabem entre os botões do canto; o aberto fica sempre no meio.
// Com mouse, passar em cima já abre; no toque e no teclado, abre ao apertar.
// Dá pra escolher por qualquer um dos dois. Passar o mouse num ícone do lado
// aumenta o quadrado dele na grade (que tem o nome), e vice-versa.
// Os logos dos ícones animam enquanto o menu está aberto.
//
// A Galeria (mod.aside) não é um modo: não entra na grade, abre pelo botão
// próprio do canto (mod.asideButton, ver main.js).
import { UI } from '../core/uiPrefs.js';
import { rememberTab, lastTab, leftAt } from '../core/work.js';
import { patternState } from '../core/patternState.js';
import { t, onLangChange } from '../core/i18n.js';
import { createDitherCover } from './ditherCover.js';
import { showToast } from './toast.js';
import { watchPanels } from './panelMotion.js';
import { showWhile, loadHeavy, loaderFor } from './loader.js';
import { createPhoneSheet } from './phoneSheet.js';
import { stillOf } from './sendToStudio.js';
import { getPiece } from '../core/desktop.js';

// Chegando no Studio pelo menu, ele oferece trazer a peça que ficou na outra aba.
// A imagem é tirada agora, antes de a aba desmontar.
function bringAlong(from) {
  const piece = getPiece();
  if (!from || piece?.tab !== from.id || piece.fresh?.() !== false) return void (window.__kataFrom = null);
  let shot = null;
  try {
    shot = stillOf(from.id);
  } catch (err) {
    console.error(err);
  }
  shot &&= Promise.resolve(shot).catch(() => null);
  window.__kataFrom = shot && { id: from.id, name: from.label(), image: () => shot };
}

const RELOAD_TAB_KEY = 'kata-reopen-tab';
const RELOAD_AT_KEY = 'kata-reload-at';

// de quanto em quanto tempo cada logo muda com o menu aberto (ms) — os
// mesmos ritmos do logo do topo (ver os setInterval em main.js)
const ICON_TICK = { sound: 198, illusion: 120, texture: 140, gradient: 120, data: 130, object: 110 };
const ICON_TICK_DEFAULT = 1000;

const CHEVRON = '<svg class="mode-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function resolveLabel(mod) {
  return typeof mod.label === 'function' ? mod.label() : mod.label;
}

export function createModuleSwitcher(container, modules, tabsContainer, { onActivate, onMark, iconFor, logoEl, panelHost } = {}) {
  let current = null;
  let shown = null; // o modo marcado no botão (pode chegar antes de current, durante a troca)
  const modes = modules.filter((m) => !m.aside);

  const content = document.createElement('div');
  content.className = 'module-content';
  content.setAttribute('role', 'region');
  content.id = 'module-content-panel';
  content.setAttribute('aria-labelledby', 'mode-trigger');
  container.appendChild(content);
  watchPanels(content);

  // ---- botão + ícones dos lados ----
  const nav = document.createElement('div');
  nav.className = 'mode-nav';
  const sides = ['is-left', 'is-right'].map((c) => Object.assign(document.createElement('div'), { className: `mode-side ${c}` }));
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'mode-trigger';
  trigger.className = 'mode-trigger';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'mode-panel');
  if (logoEl) trigger.appendChild(logoEl);
  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'mode-trigger-label';
  trigger.appendChild(triggerLabel);
  trigger.insertAdjacentHTML('beforeend', CHEVRON);
  nav.append(sides[0], trigger, sides[1]);
  (tabsContainer ?? container).appendChild(nav);
  // o filtro que funde círculo e legenda numa gota só (borra e corta no meio)
  nav.insertAdjacentHTML(
    'beforeend',
    '<svg class="mode-goo-defs" width="0" height="0" aria-hidden="true"><filter id="mode-goo" x="-60%" y="-30%" width="220%" height="190%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="5"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -10"/></filter></svg>'
  );

  // ---- grade ----
  const panel = document.createElement('div');
  panel.className = 'mode-panel';
  panel.id = 'mode-panel';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', t('modesMenu'));
  panel.hidden = true;
  // logo depois da pílula no DOM: o Tab sai do botão direto pra grade
  // (no fim do header, passava antes por PT/EN e Galeria)
  const brand = nav.closest('.brand');
  if (panelHost && brand?.parentElement === panelHost) brand.after(panel);
  else (panelHost ?? nav).appendChild(panel);

  // um ícone de logo por modo, em dois lugares (lado e grade): o mesmo SVG
  const icoEls = new Map(); // id -> [span, span]
  function iconSpan(mod) {
    const s = document.createElement('span');
    s.className = 'mode-ico';
    s.setAttribute('aria-hidden', 'true');
    if (!icoEls.has(mod.id)) icoEls.set(mod.id, []);
    icoEls.get(mod.id).push(s);
    return s;
  }

  const tiles = modes.map((mod) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mode-tile';
    b.dataset.id = mod.id;
    b.id = `module-tab-${mod.id}`;
    const name = document.createElement('span');
    name.className = 'mode-tile-name';
    name.textContent = resolveLabel(mod);
    const line = document.createElement('span');
    line.className = 'mode-tile-line';
    line.textContent = t('line_' + mod.id);
    const words = document.createElement('span');
    words.className = 'mode-tile-words';
    words.append(name, line);
    b.append(iconSpan(mod), words);
    b.addEventListener('click', (e) => choose(mod, e.detail > 0));
    b.addEventListener('pointerenter', () => (prefetch(mod), link(mod.id, true)));
    b.addEventListener('pointerleave', () => link(mod.id, false));
    b.addEventListener('focus', () => prefetch(mod));
    panel.appendChild(b);
    return { mod, b, name, line };
  });

  const sideIcons = new Map(); // id -> button
  modes.forEach((mod) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mode-icon';
    b.dataset.id = mod.id;
    b.setAttribute('aria-label', resolveLabel(mod));
    // legendinha embaixo do ícone (mouse em cima / foco), sem abrir a grade
    // forma azul (círculo + pílula, fundidos pelo filtro) e o texto por cima
    const goo = document.createElement('span');
    goo.className = 'mode-goo';
    const pill = document.createElement('span');
    pill.className = 'mode-icon-tip mode-tip-shape';
    goo.append(document.createElement('i'), pill);
    const tip = document.createElement('span');
    tip.className = 'mode-icon-tip mode-tip-text';
    for (const el of [goo, tip]) el.setAttribute('aria-hidden', 'true');
    pill.textContent = tip.textContent = resolveLabel(mod);
    b.append(goo, iconSpan(mod), tip);
    b.addEventListener('click', (e) => choose(mod, e.detail > 0));
    b.addEventListener('pointerenter', () => (prefetch(mod), link(mod.id, true)));
    b.addEventListener('pointerleave', () => (b.classList.remove('is-quiet'), link(mod.id, false)));
    sideIcons.set(mod.id, b);
  });

  // ícone e quadrado se acendem juntos só com a grade aberta: fechada, quem marca
  // o ícone é o próprio mouse, que nunca deixa dois acesos
  function link(id, on) {
    on = on && open;
    for (const [k, b] of sideIcons) b.classList.toggle('is-linked', on && k === id);
    for (const { mod, b } of tiles) b.classList.toggle('is-linked', on && mod.id === id);
  }

  // Só entra ícone que cabe entre o botão do meio e os botões dos cantos: o que
  // não cabe continua na grade. Nunca passa por baixo da conta nem da busca.
  const header = nav.closest('.app-header');
  function fitSides() {
    if (!header) return;
    const me = trigger.getBoundingClientRect();
    const edge = (sel, side, none) => {
      const r = header.querySelector(sel)?.getBoundingClientRect();
      return r?.width ? r[side] : none;
    };
    const room = Math.min(me.left - edge('.header-side', 'right', 0), edge('.header-actions', 'left', innerWidth) - me.right) - 22;
    const most = Math.max(...sides.map((s) => s.children.length));
    const size = Math.max(38, Math.min(50, Math.floor(room / Math.max(1, most))));
    const n = Math.min(most, Math.floor(room / size));
    nav.style.setProperty('--slot', `${size}px`);
    // sobrando um só de cada lado parece defeito: aí fica só a grade
    sides.forEach((s, k) => [...s.children].forEach((el, i, all) => (el.hidden = n < 2 || (k ? i : all.length - 1 - i) >= n)));
  }
  // o aberto fica no meio: os vizinhos dele na ordem dos modos vão pros lados
  function markSide(mod) {
    const at = modes.findIndex((m) => m.id === mod.id);
    const others = at < 0 ? modes : [...modes.slice(at + 1), ...modes.slice(0, at)];
    const right = others.slice(0, Math.ceil(others.length / 2));
    const left = others.slice(right.length);
    sides[1].replaceChildren(...right.map((m) => sideIcons.get(m.id)));
    sides[0].replaceChildren(...left.map((m) => sideIcons.get(m.id)));
    right.forEach((m, i) => sideIcons.get(m.id).style.setProperty('--d', String(i)));
    left.forEach((m, i) => sideIcons.get(m.id).style.setProperty('--d', String(left.length - 1 - i)));
    fitSides();
    for (const [id, b] of sideIcons) {
      const on = id === mod.id;
      b.classList.toggle('is-open', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
  }

  // ---- logos animados enquanto aberto ou com o mouse em cima do menu ----
  let tickTimer = 0;
  const lastTick = new Map();
  const rest = new Map(); // o desenho de cada um quando ninguém está mexendo no menu
  function restIcons() {
    for (const [id, els] of icoEls) if (rest.has(id) && shown?.id !== id) els.forEach((el) => el.innerHTML !== rest.get(id) && (el.innerHTML = rest.get(id)));
  }
  function paintIcons(force = false) {
    const now = performance.now();
    modes.forEach((mod) => {
      const els = icoEls.get(mod.id);
      if (!els) return;
      let svg;
      if (shown === mod && current === mod && logoEl) {
        // o da aba aberta já anima no topo: copia de lá (sem andar 2x)
        svg = logoEl.innerHTML;
      } else {
        const every = ICON_TICK[mod.id] ?? ICON_TICK_DEFAULT;
        if (!force && now - (lastTick.get(mod.id) ?? 0) < every) return;
        lastTick.set(mod.id, now);
        svg = iconFor ? (force && rest.get(mod.id)) || iconFor(mod.id) : '';
        if (svg && !rest.has(mod.id)) rest.set(mod.id, svg);
      }
      els.forEach((el) => {
        if (el.innerHTML !== svg) el.innerHTML = svg;
      });
    });
  }

  // ---- abrir / fechar ----
  let open = false;
  let settleT = 0;
  let byHover = false; // abriu só de passar o mouse: fecha sozinho quando ele sai
  function setOpen(v, { focusTile = false } = {}) {
    if (v === open) return;
    open = v;
    trigger.setAttribute('aria-expanded', String(v));
    clearTimeout(settleT);
    tiles.forEach(({ mod }) => link(mod.id, false));
    if (v) {
      fitSides();
      paintIcons(true);
      panel.hidden = false;
      // um quadro antes de ligar a classe, pra animação de entrada rodar
      requestAnimationFrame(() => {
        if (!open) return;
        nav.classList.add('open');
        panel.classList.add('open');
      });
      settleT = setTimeout(() => nav.classList.add('settled'), 520);
      syncTick();
      if (focusTile) (tiles.find((x) => x.mod === current) ?? tiles[0])?.b.focus();
      document.addEventListener('pointerdown', onOutside, true);
      document.addEventListener('keydown', onKey, true);
    } else {
      byHover = false;
      link('', false);
      nav.classList.remove('open', 'settled');
      panel.classList.remove('open');
      syncTick();
      settleT = setTimeout(() => !open && (panel.hidden = true), 220);
      document.removeEventListener('pointerdown', onOutside, true);
      document.removeEventListener('keydown', onKey, true);
    }
  }
  function onOutside(e) {
    if (nav.contains(e.target) || panel.contains(e.target)) return;
    setOpen(false);
  }
  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      trigger.focus();
      return;
    }
    const i = tiles.findIndex((x) => x.b === document.activeElement);
    if (i < 0) return;
    // janela baixa abre em 4 colunas (style.css)
    const cols = getComputedStyle(tiles[0].b.parentElement).gridTemplateColumns.split(' ').length || 3;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = tiles.length;
    // pra cima e pra baixo fica na mesma coluna; a última fila pode ser mais curta
    let to = Math.abs(step) === 1 ? (i + step + n) % n : i + step;
    if (to >= n) to = Math.floor(i / cols) < Math.floor((n - 1) / cols) ? n - 1 : i % cols;
    else if (to < 0) for (to = i; to + cols < n; ) to += cols;
    tiles[to].b.focus();
  }
  // fechado, os ícones dos lados ficam parados; animam com o mouse em cima
  let hovering = false;
  function syncTick() {
    const want = open || hovering;
    if (want && !tickTimer) tickTimer = setInterval(() => document.visibilityState !== 'hidden' && paintIcons(), 60);
    if (!want && tickTimer) {
      clearInterval(tickTimer);
      tickTimer = 0;
      restIcons();
    }
  }
  nav.addEventListener('pointerenter', () => ((hovering = true), syncTick()));
  nav.addEventListener('pointerleave', () => ((hovering = false), syncTick()));
  let hoverT = 0;
  const toMenu = (e) => {
    if (e.pointerType !== 'mouse' || innerWidth < 769) return;
    clearTimeout(hoverT);
    if (!open && nav.contains(e.currentTarget)) hoverT = setTimeout(() => (setOpen(true), (byHover = open)), 90);
  };
  const offMenu = (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(hoverT);
    if (open && byHover) hoverT = setTimeout(() => byHover && setOpen(false), 280);
  };
  for (const el of [nav, panel]) (el.addEventListener('pointerenter', toMenu), el.addEventListener('pointerleave', offMenu));
  window.addEventListener('resize', () => open && fitSides());
  // detail 0 = clique de teclado (Enter/Espaço): já leva o foco pra grade
  trigger.addEventListener('click', (e) => {
    clearTimeout(hoverT);
    // já aberto pelo mouse: o clique segura aberto em vez de fechar na cara
    if (open && byHover) return void (byHover = false);
    setOpen(!open, { focusTile: e.detail === 0 });
  });
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      // já aberta, setOpen(true) não faz nada: foca a grade direto
      if (open) (tiles.find((x) => x.mod === current) ?? tiles[0])?.b.focus();
      else setOpen(true, { focusTile: true });
    }
  });
  // foco saiu do botão, dos ícones e da grade: fecha
  const onFocusOut = (e) => {
    if (e.relatedTarget && !panel.contains(e.relatedTarget) && !nav.contains(e.relatedTarget)) setOpen(false);
  };
  panel.addEventListener('focusout', onFocusOut);
  nav.addEventListener('focusout', onFocusOut);

  function choose(mod, byMouse = false) {
    // o quadrado some ao fechar: devolve o foco pro botão em vez de deixá-lo cair no <body>
    clearTimeout(hoverT);
    const hadFocus = panel.contains(document.activeElement);
    setOpen(false);
    if (byMouse) document.activeElement?.blur(); // no mouse o foco ficaria como mais um anel aceso
    else if (hadFocus) trigger.focus();
    // o modo aberto de novo não remonta (perderia gravação, câmera, .obj)
    if (mod === current && !busy) return;
    sameColors(mod);
    activate(mod);
  }

  // o tema é um só pra todos os modos: quem volta e acha a cor trocada fica sabendo, uma vez
  const wore = new Map();
  function sameColors(mod) {
    const theme = patternState.themeKey;
    if (current) wore.set(current.id, theme);
    const was = wore.get(mod.id);
    try {
      if (!was || was === theme || localStorage.getItem('kata-tema-avisado')) return;
      localStorage.setItem('kata-tema-avisado', '1');
    } catch {
      return;
    }
    showToast(t('themeEverywhere'), { duration: 6000 });
  }

  function markActiveTab(mod) {
    const name = resolveLabel(mod);
    // nome e desenho trocam juntos e na hora: enquanto a tela carrega o navegador
    // para no meio de qualquer animação, e o nome ficava cortado
    onMark?.(mod.id);
    triggerLabel.textContent = name;
    markSide(mod);
    if (!mod.aside) shown = mod;
    paintIcons(true);
    link('', false);
    tiles.forEach(({ mod: m, b }) => {
      const on = m === mod;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    modules.forEach((m) => {
      if (!m.asideButton) return;
      m.asideButton.classList.toggle('active', m === mod);
      m.asideButton.setAttribute('aria-pressed', String(m === mod));
    });
  }

  // módulos chegam como "descritores" (id + label + load(), ver MODULES em
  // main.js) — o código de verdade (mount/unmount) só desce na PRIMEIRA
  // ativação, via import() dinâmico, e fica guardado em mod.impl pras
  // próximas. Um módulo já "completo" (com mount direto, sem load) também
  // é aceito.
  function resolveImpl(mod) {
    if (mod.impl) return Promise.resolve(mod.impl);
    if (!mod.load) {
      mod.impl = mod;
      return Promise.resolve(mod);
    }
    if (!mod.loading) {
      mod.loading = mod
        .load()
        .then((impl) => {
          mod.impl = impl;
          return impl;
        })
        .catch((err) => {
          // falha de rede não vira cache permanente de erro — a próxima
          // tentativa busca de novo.
          mod.loading = null;
          throw err;
        });
    }
    return mod.loading;
  }

  // pré-busca o código da aba quando a pessoa demonstra interesse (mouse em
  // cima / foco), antes do clique
  function prefetch(mod) {
    resolveImpl(mod).catch(() => {});
  }

  // Página aberta de antes de uma publicação nova: o código da aba vem
  // misturado (arquivo novo + arquivo velho no cache do navegador) e a aba
  // não abre. Recarrega a página UMA vez (o HTML novo traz os endereços
  // novos) e volta direto pra aba que a pessoa clicou.
  function recoverByReload(mod) {
    // offline a falha é de rede, não de versão: recarregar não resolve
    if (navigator.onLine === false) return false;
    try {
      const last = Number(sessionStorage.getItem(RELOAD_AT_KEY) || 0);
      if (Date.now() - last < 30000) return false;
      sessionStorage.setItem(RELOAD_AT_KEY, String(Date.now()));
    } catch {
      return false;
    }
    return reloadInto(mod);
  }
  function reloadInto(mod) {
    try {
      sessionStorage.setItem(RELOAD_TAB_KEY, mod.id);
      history.replaceState(null, '', `${location.pathname}${location.search}#${mod.id}`);
    } catch {
      /* sem armazenamento: o endereço já basta */
    }
    // sem apagar caches: o HTML novo traz endereços ?v= novos (não batem com
    // os velhos) e o service worker novo já limpa o cache antigo ao ativar.
    // Apagar tudo deixava o app sem abrir offline.
    location.reload();
    return true;
  }

  // no celular, o painel de cada aba vira uma folha (ver phoneSheet.js)
  const sheet = createPhoneSheet();
  const cover = createDitherCover(() => content);
  let busy = false;
  let pending = null;
  async function activate(mod) {
    if (!busy && mod === current) {
      // já está aberto: não desmonta e monta de novo
      pending = null;
      markActiveTab(mod);
      return;
    }
    if (busy) {
      // marca na hora (resposta visual imediata), troca quando a montagem
      // em curso terminar
      pending = mod;
      markActiveTab(mod);
      return;
    }
    busy = true;
    // a mancha vem do lado da aba nova
    const fromIndex = current ? modules.indexOf(current) : -1;
    const toIndex = modules.indexOf(mod);
    let ready = () => document.getElementById('boot')?.remove();
    try {
      markActiveTab(mod);
      // baixa o código ANTES de desmontar a aba atual — se a rede falhar, a
      // aba de antes continua inteira na tela
      let impl;
      try {
        impl = await (current ? showWhile(resolveImpl(mod), content, loaderFor(mod.id)) : resolveImpl(mod));
      } catch (err) {
        console.error(`Kata: falha ao carregar o módulo "${mod.id}"`, err);
        if (recoverByReload(mod)) {
          pending = null;
          return;
        }
        // o navegador guarda a falha: só uma página nova busca o arquivo de novo
        showToast(t('moduleLoadError'), { kind: 'error', duration: 15000, actions: navigator.onLine === false ? [] : [[t('reloadPage'), () => reloadInto(mod)]] });
        if (current) markActiveTab(current);
        else content.textContent = t('moduleLoadError');
        return;
      }
      if (current) await cover.hide(toIndex >= fromIndex);
      ready = await loadHeavy(loaderFor(mod.id));
      sheet.detach();
      if (mod.id === 'studio') bringAlong(current);
      if (current?.impl?.unmount) current.impl.unmount();
      content.innerHTML = '';
      current = mod;
      sheet.prepare(mod.id);
      await impl.mount(content);
      sheet.attach(content, mod.id);
      rememberTab(mod.id);
      writeAddress(mod.id);
      onActivate?.(mod.id);
    } catch (err) {
      // mount() que quebra não pode deixar a troca travada
      console.error(`Kata: falha ao abrir o módulo "${mod.id}"`, err);
      showToast(t('moduleLoadError'), { kind: 'error' });
    } finally {
      await ready();
      busy = false;
      // a aba clicada durante a troca roda em QUALQUER saída (sucesso,
      // falha de rede, erro no mount) — senão ficava guardada e pulava
      // em cima de uma troca futura
      const next = pending;
      pending = null;
      if (next && next !== current) queueMicrotask(() => activate(next));
      else {
        if (current && current !== shown) markActiveTab(current);
        cover.show();
      }
    }
  }

  // a placa de vídeo caiu: monta a mesma aba de novo (ver glFail.js)
  window.addEventListener('kata:remount', async () => {
    if (!current?.impl) return;
    if (busy) return void setTimeout(() => window.dispatchEvent(new Event('kata:remount')), 400);
    busy = true;
    const mod = current;
    try {
      sheet.detach();
      mod.impl.unmount?.();
      content.innerHTML = '';
      sheet.prepare(mod.id);
      await mod.impl.mount(content);
      sheet.attach(content, mod.id);
    } catch (err) {
      console.error(`Kata: falha ao remontar "${mod.id}"`, err);
      showToast(t('moduleLoadError'), { kind: 'error' });
    } finally {
      busy = false;
      const next = pending;
      pending = null;
      if (next && next !== current) queueMicrotask(() => activate(next));
    }
  });

  modules.forEach((mod) => {
    if (!mod.aside || !mod.asideButton) return;
    mod.asideButton.addEventListener('click', () => (setOpen(false), activate(mod)));
    mod.asideButton.addEventListener('pointerenter', () => prefetch(mod));
  });

  onLangChange(() => {
    tiles.forEach(({ mod, name, line }) => {
      name.textContent = resolveLabel(mod);
      line.textContent = t('line_' + mod.id);
    });
    sideIcons.forEach((b, id) => {
      const name = resolveLabel(modes.find((m) => m.id === id));
      b.setAttribute('aria-label', name);
      b.querySelectorAll('.mode-icon-tip').forEach((el) => (el.textContent = name));
    });
    panel.setAttribute('aria-label', t('modesMenu'));
    if (current) triggerLabel.textContent = resolveLabel(current);
  });

  // O endereço acompanha a aba (kata…/#texture): dá pra favoritar, recarregar,
  // mandar pra alguém e usar o Voltar do navegador. Quem chega na página
  // inicial continua com o endereço limpo até trocar de aba.
  const fromAddress = () => modules.find((mod) => new RegExp(`^#${mod.id}([-=]|$)`).test(location.hash)) || (/^#k=/.test(location.hash) && modules.find((mod) => mod.id === 'grid-icons')) || undefined;
  const fromHash = fromAddress();
  let firstId = null; // a aba do endereço limpo
  let byHistory = false;
  function writeAddress(id) {
    const first = firstId === null;
    if (first) firstId = fromHash ? '' : id;
    // a aba do endereço limpo fica anotada nele: recarregar não esquece
    if (first && !fromHash) history.replaceState({ ...history.state, kataTab: id }, '');
    // já tem outra aba na fila: só a última escreve o endereço
    if (pending && pending !== current) return;
    const moved = byHistory;
    byHistory = false;
    if (location.hash === `#${id}` || (first && !fromHash) || (moved && !location.hash)) return;
    // peça aberta por link: a aba já leu o código, fica só o nome dela
    history[first || moved ? 'replaceState' : 'pushState'](null, '', `${location.pathname}${location.search}#${id}`);
  }
  window.addEventListener('popstate', () => {
    // link de peça colado com o Kata aberto: a peça só é lida ao carregar
    if (/^#[\w-]+=/.test(location.hash)) return location.reload();
    const mod = fromAddress() || modules.find((m) => m.id === (history.state?.kataTab || firstId)) || modules[0];
    // a busca e as outras janelas eram da aba de antes
    document.querySelectorAll('dialog[open]').forEach((d) => d.shut?.());
    setOpen(false);
    if (!mod || (mod === current && !busy)) return;
    byHistory = true;
    activate(mod);
  });
  let reopenId = null;
  try {
    reopenId = sessionStorage.getItem(RELOAD_TAB_KEY);
    sessionStorage.removeItem(RELOAD_TAB_KEY);
  } catch {
    /* sem sessionStorage: abre a primeira aba */
  }
  const again = modules.find((mod) => mod.id === reopenId); // recarga pra pegar a versão nova
  if (modules.length) activate(again || fromHash || modules.find((mod) => mod.id === lastTab()) || modules.find((mod) => mod.id === (UI.first === 'last' ? leftAt() : UI.first)) || modules[0]);

  return {
    activateById(id) {
      const mod = modules.find((m) => m.id === id);
      if (mod) activate(mod);
    },
    closeMenu: () => setOpen(false),
  };
}
