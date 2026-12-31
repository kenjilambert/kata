// Cursor customizado (inspirado no kenjilambert.com, que troca a seta por
// uma bolinha que segue o mouse) — aqui é uma setinha geométrica sólida
// (só a forma, sem nó/âncora nenhum), que reage com um leve encolhe no
// clique. Só liga em telas com mouse de verdade (pointer:fine) — em touch
// não existe cursor pra substituir.
//
// Importante: cursor:none só é aplicado via classe adicionada por JS
// (depois que este módulo confirma que vai desenhar o substituto) — nunca
// direto no CSS, senão um erro de JS deixaria a pessoa sem cursor nenhum.
import { UI } from '../core/uiPrefs.js';
export function initCustomCursor() {
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const cursor = document.createElement('div');
  cursor.className = 'custom-cursor';
  // 2 formas no mesmo SVG, só uma visível por vez (ver .custom-cursor.
  // pressed em style.css) — a seta normal vira uma bolinha cheia enquanto
  // segura o clique (arrastando um slider, por ex.), mesmo hotspot (perto
  // de 1,1) pras duas, então a troca não "pula" o cursor de lugar.
  cursor.innerHTML = `
    <svg viewBox="0 0 24 24" width="24" height="24">
      <path class="custom-cursor-shape custom-cursor-arrow" d="M1 1 L21 10 L11 12.5 L8.5 21 Z" />
      <circle class="custom-cursor-shape custom-cursor-dot" cx="7" cy="7" r="7" />
    </svg>
    <svg class="custom-cursor-tool" viewBox="0 0 32 32" width="32" height="32"></svg>
  `;
  document.body.appendChild(cursor);
  document.documentElement.classList.toggle('custom-cursor-active', UI.cursor);

  // as ferramentas têm seta própria: redimensionar, girar, mãozinha, mover e
  // mira. O elemento diz qual em data-cur e o ângulo em data-deg.
  const HAND = '<path class="custom-cursor-tool-s" d="M11 17V9.500a1.900 1.900 0 0 1 3.800 0V15V7a1.900 1.900 0 0 1 3.800 0V15V9a1.900 1.900 0 0 1 3.800 0V17V13a1.800 1.800 0 0 1 3.600 0V20c0 5-3 8-7.800 8-4.800 0-6.600-2.400-9-6.600L6 17c1.200-1.800 3-1.200 5 .6z"/>';
  const TOOLS = {
    size: '<path d="M2 16L10 8.500V13.300H22V8.500L30 16L22 23.500V18.700H10V23.500Z"/>',
    turn: '<path class="custom-cursor-tool-l is-under" d="M7 20A10 10 0 0 1 25 20"/><path d="M2.500 16.500L12 18.500L6 26Z"/><path d="M29.500 16.500L20 18.500L26 26Z"/><path class="custom-cursor-tool-l" d="M7 20A10 10 0 0 1 25 20"/>',
    move: '<path d="M16 2L20.500 7.500H17.500V14.500H24.500V11.500L30 16L24.500 20.500V17.500H17.500V24.500H20.500L16 30L11.500 24.500H14.500V17.500H7.500V20.500L2 16L7.500 11.500V14.500H14.500V7.500H11.500Z"/>',
    cross: '<path d="M14.800 4H17.200V13H14.800ZM14.800 19H17.200V28H14.800ZM4 14.800H13V17.200H4ZM19 14.800H28V17.200H19Z"/>',
    hand: HAND,
    grab: '<path d="M9.5 15.5v-3a1.9 1.9 0 0 1 3.500-1a1.900 1.900 0 0 1 3.500-.3a1.900 1.900 0 0 1 3.400.7a1.700 1.700 0 0 1 3 1.200v5.400c0 3.500-2.500 5.500-6.200 5.500c-3.200 0-5-1.300-6.200-3.500l-2-3c-.8-1.300-.2-2.500 1-2z"/>',
  };
  const FIXED = [['.ph-split.is-v, .nd-side .nd-split', 'size', 0], ['.ph-split.is-h, .nd-split', 'size', 90], ['.ph-dockgrip, .ph-grip', 'hand', 0], ['.ph-dockveil', 'grab', 0]];
  const toolSvg = cursor.querySelector('.custom-cursor-tool');
  let toolNow = '';
  let deg = 0;
  function toolOf(el) {
    const own = el?.closest?.('[data-cur], [data-cur-own]');
    if (own?.dataset.cur) return [own.dataset.cur, +own.dataset.deg || 0];
    if (own && own === el) return [own.dataset.curOwn, 0];
    const f = FIXED.find(([sel]) => el?.closest?.(sel));
    return f ? [f[1], f[2]] : ['', 0];
  }
  function setTool([k, d]) {
    if (!TOOLS[k]) k = '';
    if (k !== toolNow) {
      toolNow = k;
      cursor.classList.toggle('is-tool', !!k);
      toolSvg.innerHTML = k ? TOOLS[k] : '';
    }
    deg = d;
  }

  let visible = false;
  let pressed = false;
  let hovering = false;
  let lastX = 0;
  let lastY = 0;

  // "clicável" — cobre os elementos nativos de sempre (link/botão/input)
  // mais os controles próprios do app (que são <div>/<label> com onClick,
  // não têm semântica nativa nenhuma pro navegador reconhecer sozinho).
  // Curada explicitamente (em vez de tentar ler `cursor:pointer` computado)
  // porque cursor:none já está forçado em TUDO (.custom-cursor-active *),
  // então não sobra nenhum jeito de perguntar ao navegador "isso seria um
  // ponteirinho por padrão?" — a resposta sempre viria "none".
  const HOVER_SELECTOR = [
    'a',
    'button',
    'input',
    'select',
    'textarea',
    'label',
    '[role="button"]',
    '[role="tab"]',
    '[role="slider"]',
    '[tabindex]',
  ].join(', ');

  function show() {
    if (visible) return;
    visible = true;
    cursor.classList.add('visible');
  }

  function hide() {
    visible = false;
    cursor.classList.remove('visible');
  }

  function applyTransform() {
    // a ponta da seta (vértice 1,1 no viewBox) é o "hotspot" — fica
    // exatamente onde o ponteiro de verdade estaria, sem perder precisão
    // nenhuma pra clicar/arrastar coisas.
    if (toolNow) return void (cursor.style.transform = `translate(${lastX - 16}px, ${lastY - 16}px) rotate(${deg}deg)`);
    const scale = pressed ? 'scale(0.85)' : '';
    cursor.style.transform = `translate(${lastX - 1}px, ${lastY - 1}px) ${scale}`;
  }

  // <dialog>, popover e tela cheia abrem na camada de cima do navegador, onde
  // z-index não chega: a seta ficava atrás da janela. Ela sobe junto (como
  // popover, reaberta por último) e volta quando a janela fecha.
  let over = null;
  function raise(target) {
    const top = target?.closest?.('dialog[open], [popover]') || document.fullscreenElement || null;
    if (top === over) return;
    over = top;
    cursor.classList.toggle('on-sheet', Boolean(top?.matches('dialog')));
    if (!cursor.showPopover) return top?.matches('dialog') ? top.append(cursor) : document.body.append(cursor);
    if (cursor.matches(':popover-open')) cursor.hidePopover();
    cursor.popover = top ? 'manual' : null;
    if (top) cursor.showPopover();
  }

  function onMove(e) {
    show();
    raise(e.target);
    lastX = e.clientX;
    lastY = e.clientY;
    // no meio de um arrasto a seta não troca
    setTool(e.buttons && toolNow && !e.target.closest?.('[data-cur], [data-cur-own]') ? [toolNow, deg] : toolOf(e.target));
    applyTransform();
    // delegação em cima do próprio mousemove (não um listener 'mouseover'
    // à parte) — o app troca o conteúdo da sidebar inteiro toda hora
    // (buildSidebar() reconstrói do zero a cada ajuste, ver os módulos),
    // então um listener por elemento ficaria "furando" toda vez que algo
    // clicável reaparecesse com outra referência de nó; checar a cada
    // movimento de mouse (via closest, barato) sempre acerta o elemento que
    // está de verdade sob o cursor AGORA, sem precisar reconectar nada.
    const isHovering = Boolean(e.target.closest?.(HOVER_SELECTOR));
    if (isHovering !== hovering) {
      hovering = isHovering;
      cursor.classList.toggle('hover', hovering);
    }
  }

  function onDown() {
    pressed = true;
    // vermelho (--accent) no clique — só o scale(0.85) sozinho passava
    // meio despercebido; a cor confirma bem mais claro "isso registrou o
    // clique".
    cursor.classList.add('pressed');
    applyTransform();
  }

  function onUp() {
    pressed = false;
    cursor.classList.remove('pressed');
    applyTransform();
    // o clique pode ter aberto ou fechado uma janela com o mouse parado
    setTimeout(() => raise(document.elementFromPoint(lastX, lastY)), 80);
  }

  // a tecla de espaço muda a seta com o mouse parado
  window.addEventListener('kata-cursor', () => (setTool(toolOf(document.elementFromPoint(lastX, lastY))), applyTransform()));
  // pointer, não mouse: um arrasto que chama preventDefault() no pointerdown
  // cancela os eventos de mouse, e a seta congelava onde a pessoa clicou
  // enquanto a do sistema andava sozinha.
  const fine = (fn) => (e) => e.pointerType !== 'touch' && fn(e);
  window.addEventListener('pointermove', fine(onMove), true);
  window.addEventListener('pointerdown', fine(onDown), true);
  window.addEventListener('pointerup', fine(onUp), true);
  window.addEventListener('pointercancel', fine(onUp), true);
  document.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
}
