// Todo botão responde na hora em que é apertado: afunda no aperto e volta com
// mola ao soltar. Um lugar só pra todas as abas, pelo documento, porque muita
// aba refaz o painel no clique. Toque rápido no celular também aparece.
import { DUR, EASE, canMove } from './motion.js';

const HIT = 'button, [role="tab"], [role="radio"], .gi-stage-tabs-label, .segmented-option';
const SKIP = '.ph-grip, .gradient-stop-handle, :disabled, [aria-disabled="true"]';
const MIN = 90; // o aperto fica à vista pelo menos isto
let held = null;

// quanto menor o botão, mais ele afunda: em todos anda uns 3 px
const depth = (w) => Math.max(0.88, Math.min(0.985, 1 - 6 / Math.max(w, 40)));
// Apertado na beirada, afunda só até onde o botão ainda fica embaixo do dedo:
// se ele escapa, o navegador solta o clique em quem está atrás.
export function sink(w, h, x, y) {
  const edge = (size, at) => (Math.abs(at - size / 2) + 1.5) / (size / 2);
  return Math.min(1, Math.max(depth(w), edge(w, x), edge(h, y)));
}

function down(el, e) {
  up();
  const r = el.getBoundingClientRect();
  const at = e ? [e.clientX - r.left, e.clientY - r.top] : [r.width / 2, r.height / 2];
  const to = canMove() ? { scale: String(sink(r.width, r.height, ...at)), opacity: 0.78 } : { opacity: 0.7 };
  held = { el, to, at: performance.now(), anim: el.animate?.([to], { duration: canMove() ? 70 : 1, easing: 'ease-out', fill: 'forwards' }) };
}
function up() {
  if (!held) return;
  const { el, to, at, anim } = held;
  held = null;
  setTimeout(() => {
    anim?.cancel();
    if (!el.isConnected) return;
    el.animate?.([to, canMove() ? { scale: '1', opacity: 1 } : { opacity: 1 }], { duration: DUR.fast, easing: canMove() ? EASE.spring : 'linear' });
  }, Math.max(0, MIN - (performance.now() - at)));
}

export function initPress() {
  const target = (e) => {
    const el = e.target.closest?.(HIT);
    return el && !e.target.closest(SKIP) ? el : null;
  };
  document.addEventListener('pointerdown', (e) => {
    const el = e.button === 0 && target(e);
    if (el) down(el, e);
  }, true);
  for (const t of ['pointerup', 'pointercancel', 'dragend']) document.addEventListener(t, up, true);
  window.addEventListener('blur', up);
  // Enter ou espaço: clique sem ponteiro
  document.addEventListener('click', (e) => {
    const el = e.detail === 0 && e.isTrusted && target(e);
    if (el) (down(el), up());
  }, true);
}

// ---- deu certo: peças do Azulejo saltam do botão ----
const SHAPES = ['0', '50%', '0 100% 0 0', '0 0 100% 0'];
const COLORS = ['var(--accent)', 'var(--text)', 'var(--accent-2)'];
export function burst(el, n = 14) {
  if (!canMove() || !el?.isConnected || document.hidden) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const box = document.createElement('div');
  box.className = 'kt-burst';
  box.setAttribute('aria-hidden', 'true');
  let last = null;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    const s = [8, 12, 16][i % 3];
    const x = r.left + r.width * ((i + 0.5) / n);
    p.style.cssText = `left:${x - s / 2}px;top:${r.top + r.height / 2 - s / 2}px;width:${s}px;height:${s}px;background:${COLORS[(i * 2 + (i > 6 ? 1 : 0)) % 3]};border-radius:${SHAPES[(i * 3 + 1) % 4]}`;
    box.append(p);
    const side = ((i + 0.5) / n - 0.5) * 2;
    const dx = side * (40 + r.width * 0.25) + (Math.random() - 0.5) * 30;
    const dy = -(70 + Math.random() * 70) * (1 - Math.abs(side) * 0.3);
    const turn = 90 * Math.round(1 + Math.random() * 3) * (side < 0 ? -1 : 1);
    last = p.animate(
      [
        { transform: 'translate(0,0) scale(0.3)', opacity: 1, easing: EASE.out },
        { transform: `translate(${dx}px,${dy}px) rotate(${turn}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' },
        { transform: `translate(${dx * 1.15}px,${dy + 46}px) rotate(${turn}deg) scale(0)`, opacity: 1 },
      ],
      { duration: 780 + (i % 4) * 60, fill: 'forwards' }
    );
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1100);
}
