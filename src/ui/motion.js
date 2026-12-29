// Movimento da interface num lugar só. As durações e curvas são as mesmas dos
// tokens --dur-* e --ease-* do style.css (escala do transitions.dev): abrir é
// mais lento que fechar, e só quem ENTRA pode ter mola.
//
// O estado muda na hora; a animação roda por cima dele e nunca segura um
// clique. Com prefers-reduced-motion nada daqui se mexe.
export const DUR = { quick: 150, fast: 250, medium: 350, slow: 400 };
export const EASE = { out: 'cubic-bezier(0.22, 1, 0.36, 1)', inOut: 'ease-in-out', spring: 'cubic-bezier(0.34, 1.36, 0.64, 1)' };

const reduceQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
export const canMove = () => !reduceQuery.matches && typeof Element.prototype.animate === 'function';

export function play(el, frames, options) {
  if (!el || !canMove()) return null;
  return el.animate(frames, { duration: DUR.fast, easing: EASE.out, ...options });
}

// roda `done` quando a animação acabar, for cancelada ou nem existir
function after(anim, done) {
  if (!anim) return done();
  anim.finished.then(done, done);
}

// O fundo colorido da opção marcada mora no ::before dela (ver .segmented-option
// no style.css). Ele sai de onde estava a opção anterior e escorrega até a nova.
export function slidePill(from, to) {
  if (!from || !to || from === to || !canMove()) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  play(
    to,
    [
      { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, right: `${b.right - a.right}px`, bottom: `${b.bottom - a.bottom}px` },
      { left: '0px', top: '0px', right: '0px', bottom: '0px' },
    ],
    { pseudoElement: '::before' }
  );
}

// Texto que troca no lugar: o novo chega de 4px com um desfoque curto. Trocas
// em rajada (segurar o + de um número) ficam secas, senão o texto vive apagado.
const lastSwap = new WeakMap();
export function swapIn(el, dir = 1) {
  if (!el) return;
  const now = performance.now();
  const burst = now - (lastSwap.get(el)?.at ?? -Infinity) < DUR.fast;
  lastSwap.get(el)?.anim?.cancel();
  const anim = burst
    ? null
    : play(el, [{ opacity: 0, transform: `translateY(${4 * dir}px)`, filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: DUR.quick, easing: EASE.inOut });
  lastSwap.set(el, { at: now, anim });
}

// Ícone novo no lugar do antigo (copiar vira ✓ e volta)
export function iconIn(el) {
  play(el, [{ opacity: 0, transform: 'scale(0.25)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { easing: EASE.inOut });
}

// Menu que fecha: quem chama tira o painel da página na hora (muita aba refaz o
// painel lateral inteiro no mesmo clique) e uma cópia inerte some no lugar dele.
export function ghostOut(panel) {
  if (!panel?.isConnected || !canMove()) return;
  const r = panel.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const ghost = panel.cloneNode(true);
  ghost.classList.add('motion-ghost');
  ghost.removeAttribute('id');
  ghost.removeAttribute('popover');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto', width: `${r.width}px`, height: `${r.height}px`, margin: '0' });
  const scroll = panel.scrollTop;
  document.body.appendChild(ghost);
  ghost.scrollTop = scroll;
  after(play(ghost, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.99)' }], { duration: DUR.quick, fill: 'forwards' }), () => ghost.remove());
}

// Janela por cima da página (a entrada é CSS): some e só então `done` a remove
export function leave(el, box, done) {
  el.inert = true;
  el.style.pointerEvents = 'none';
  play(box, [{ transform: 'none' }, { transform: 'scale(0.96)' }], { duration: DUR.quick, fill: 'forwards' });
  after(play(el, [{ opacity: 1 }, { opacity: 0 }], { duration: DUR.quick, fill: 'forwards' }), done);
}

// Abre ou fecha espaço na vertical pra um elemento que entra ou sai da coluna.
// `gap` é o respiro da coluna, que também precisa crescer junto.
function fold(el, open, duration) {
  const parent = el.parentElement;
  const cs = getComputedStyle(el);
  const gap = parent ? parseFloat(getComputedStyle(parent).rowGap) || 0 : 0;
  const margin = parseFloat(cs.marginTop) || 0;
  const shut = { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: `${-gap}px`, opacity: 0, overflow: 'hidden' };
  const full = { height: `${el.offsetHeight}px`, minHeight: '0px', paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: `${margin}px`, opacity: 1, overflow: 'hidden' };
  return play(el, open ? [shut, full] : [full, shut], { duration, fill: open ? 'none' : 'forwards' });
}
export function foldIn(el) {
  fold(el, true, DUR.fast);
}
export function foldOut(el, done) {
  after(fold(el, false, DUR.quick + 50), done);
}

const onScreen = (r) => r.bottom > 0 && r.top < innerHeight && r.width > 0;

// Lista que muda de conteúdo: quem fica desliza pro lugar novo, quem chega entra
// em cascata curta. Os filhos se reconhecem pelo data-key.
export function flipChildren(host, change, { stagger = 0, enter = true } = {}) {
  if (!canMove()) return change();
  const before = new Map([...host.children].map((el) => [el.dataset.key, el.getBoundingClientRect()]));
  change();
  let entered = 0;
  for (const el of host.children) {
    if (el.dataset.key === undefined) continue;
    const now = el.getBoundingClientRect();
    const old = before.get(el.dataset.key);
    if (old) {
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if ((dx || dy) && (onScreen(now) || onScreen(old))) play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }]);
    } else if (enter && onScreen(now)) {
      // a cascata inteira cabe em 280ms, por mais cartões que tenha
      play(el, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: DUR.slow, delay: Math.min(entered++, 7) * stagger, fill: 'backwards' });
    }
  }
}
