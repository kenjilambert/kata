// Painel de ajustes: quase todo clique refaz o painel inteiro (buildSidebar em
// cada aba), então os controles nascem já no estado novo e nenhuma transição de
// CSS chega a rodar. Isto compara o painel que saiu com o que entrou e anima só
// a diferença: a opção marcada escorrega, a chave desliza, o slider anda até o
// valor novo e o controle que depende de outro abre espaço em vez de pular.
//
// Um lugar só pra todas as abas: um MutationObserver na área do módulo, que roda
// depois do rebuild e antes de a tela ser pintada.
import { canMove, slidePill, foldIn, foldOut, DUR, EASE } from './motion.js';

const PANEL = '.gi-controls, .mo-controls';
const TABS_INPUT = '.gi-stage-tabs-input, .gi-mobile-category-tabs-input';
// mais que isso de uma vez não é um controle que apareceu, é outro painel (troca
// de idioma, de forma, de modo): aí só troca, sem cem coisas se mexendo
const MAX_FOLDS = 6;

const text = (el, sel) => el.querySelector(sel)?.textContent.trim() ?? '';
const labelOf = (el) => (el.classList.contains('rs') ? text(el, '.rs-name') : text(el, '.control-label'));

// Tudo o que interessa do painel, cada coisa com um nome que sobrevive ao rebuild
function read(roots) {
  const all = (sel) => roots.flatMap((r) => [...(r.matches(sel) ? [r] : []), ...r.querySelectorAll(sel)]);
  const count = new Map();
  const name = (base) => {
    const n = count.get(base) ?? 0;
    count.set(base, n + 1);
    return `${base}#${n}`;
  };
  const sectionOf = (el) => {
    const s = el.closest('.control-section');
    return s ? s.dataset.sectionId || text(s, '.control-section-title') : '';
  };
  const index = (els, base) => new Map(els.map((el) => [name(base(el)), el]));
  return {
    segmented: index(all('.control-segmented'), (el) => `seg|${sectionOf(el)}|${labelOf(el)}`),
    toggles: index(all('.toggle-switch'), (el) => `sw|${sectionOf(el)}|${el.getAttribute('aria-label')}`),
    sliders: index(all('.rs'), (el) => `rs|${sectionOf(el)}|${labelOf(el)}`),
    controls: index(
      all('.control-section:not(.collapsed) > .control-section-body > .control-section-body-inner > .control').filter((el) => labelOf(el) && !el.dataset.leaving),
      (el) => `c|${sectionOf(el)}|${labelOf(el)}`
    ),
    sections: new Map(all('.control-section').map((el) => [el.dataset.sectionId || text(el, '.control-section-title'), el])),
    pane: all('.ob-switch-tab').findIndex((el) => el.getAttribute('aria-selected') === 'true'),
    panes: all('.ob-pane'),
  };
}

const activeIndex = (seg) => [...seg.querySelectorAll('.segmented-option')].findIndex((b) => b.classList.contains('active'));
const shared = (before, after, run) => after.forEach((el, key) => before.has(key) && run(before.get(key), el));

function animateRebuild(oldRoots, panel) {
  const a = read(oldRoots);
  const b = read([...panel.children]);

  // Objeto | Fundo: página ao lado, não os mesmos controles mudando
  if (a.pane >= 0 && b.pane >= 0 && a.pane !== b.pane) {
    const x = b.pane > a.pane ? 8 : -8;
    b.panes.forEach((p) =>
      p.animate([{ opacity: 0, transform: `translateX(${x}px)`, filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: DUR.fast, easing: EASE.out })
    );
    return;
  }

  shared(a.segmented, b.segmented, (from, to) => {
    const buttons = to.querySelectorAll('.segmented-option');
    slidePill(buttons[activeIndex(from)], buttons[activeIndex(to)]);
  });
  shared(a.toggles, b.toggles, (from, to) => {
    const was = from.classList.contains('on');
    if (was === to.classList.contains('on')) return;
    const at = (on) => ({ transform: on ? 'translateX(18px)' : 'translateX(0)' });
    to.querySelector('.toggle-switch-knob')?.animate([at(was), at(!was)], { duration: DUR.medium, easing: EASE.spring });
    to.animate([{ backgroundColor: was ? 'var(--accent-2)' : 'var(--accent)' }, {}], { duration: DUR.quick });
  });
  shared(a.sliders, b.sliders, (from, to) => {
    const p = (el) => el.style.getPropertyValue('--p');
    if (p(from) !== p(to)) to.animate([{ '--p': p(from) }, { '--p': p(to) }], { duration: DUR.fast, easing: EASE.out });
  });

  // controles que apareceram ou sumiram dentro de uma seção que continua aberta
  const kept = (key, from, to) => !to.controls.has(key) && to.sections.has(sectionKey(from.controls.get(key)));
  const added = [...b.controls.keys()].filter((k) => kept(k, b, a));
  const removed = [...a.controls.keys()].filter((k) => kept(k, a, b));
  if (added.length > MAX_FOLDS || removed.length > MAX_FOLDS) return;
  added.forEach((k) => foldIn(b.controls.get(k)));
  removed.forEach((k) => putBackAndFold(a.controls.get(k), a, b));
}

function sectionKey(control) {
  const s = control.closest('.control-section');
  return s.dataset.sectionId || text(s, '.control-section-title');
}

// O controle que sumiu volta pro lugar dele só pra fechar, sem receber clique
// nem foco. Se o painel for refeito no meio, some junto com ele.
function putBackAndFold(el, a, b) {
  const section = b.sections.get(sectionKey(el));
  if (section.classList.contains('collapsed')) return;
  const keyOf = (node) => [...a.controls].find(([, c]) => c === node)?.[0];
  let prev = el.previousElementSibling;
  while (prev && !prev.dataset.leaving && !b.controls.has(keyOf(prev))) prev = prev.previousElementSibling;
  const anchor = prev && (prev.dataset.leaving ? prev : b.controls.get(keyOf(prev)));
  el.dataset.leaving = '1';
  el.inert = true;
  el.setAttribute('aria-hidden', 'true');
  if (anchor?.isConnected) anchor.after(el);
  else section.querySelector('.control-section-body-inner').prepend(el);
  foldOut(el, () => el.remove());
}

export function watchPanels(root) {
  new MutationObserver((records) => {
    if (!canMove()) return;
    const gone = new Map(); // painel -> o que estava nele antes do primeiro rebuild
    for (const r of records) {
      if (!r.removedNodes.length || gone.has(r.target) || !r.target.matches?.(PANEL)) continue;
      const els = [...r.removedNodes].filter((n) => n.nodeType === 1);
      // o rebuild esvazia o painel (innerHTML = ''); tirar um item solto não conta
      if (els.some((n) => n.matches('.control-section'))) gone.set(r.target, els);
    }
    gone.forEach((els, panel) => panel.isConnected && animateRebuild(els, panel));
  }).observe(root, { childList: true, subtree: true });

  // Abas feitas com radio escondido (Resultado/Variações/Histórico e as
  // categorias do celular): no change a anterior já desmarcou, então a marcada
  // é anotada quando a mão ou a tecla chega.
  const last = new Map();
  const note = () => root.querySelectorAll(TABS_INPUT).forEach((i) => i.checked && last.set(i.name, i.id));
  root.addEventListener('pointerdown', note, true);
  root.addEventListener('keydown', note, true);
  root.addEventListener('change', (e) => {
    const now = e.target;
    if (!now.matches?.(TABS_INPUT) || !now.checked) return;
    const before = root.querySelector(`#${last.get(now.name)}`);
    last.set(now.name, now.id);
    if (!before || before === now) return;
    // no celular quem tem o fundo é o ícone, não o rótulo inteiro
    const pill = (input) => {
      const label = input.nextElementSibling;
      return label?.querySelector('.gi-mobile-category-tabs-icon') ?? (label?.matches('.gi-stage-tabs-label') ? label : null);
    };
    slidePill(pill(before), pill(now));
  });
}
