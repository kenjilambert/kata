// O padrão de pontos desenhado pela pessoa: 8 x 8 casas, cada uma com a vez (0 a 7) em que acende.
import { OWN_DOTS, OWN_SIDE } from './effects.js';
const make = (f) => Array.from({ length: 64 }, (_, i) => Math.min(7, Math.max(0, Math.round(f(i % 8, i >> 3))))).join('');
export const DOT_IDEAS = [
  () => OWN_DOTS,
  () => make((x, y) => Math.abs(((x + y) % 8) - 3.5) * 2),
  () => make((x, y) => Math.min(Math.abs(x - 3.5), Math.abs(y - 3.5)) * 2),
  () => make((x, y) => ((((Math.atan2(y - 3.5, x - 3.5) / 6.2832) * 8 + Math.hypot(x - 3.5, y - 3.5) * 1.6) % 8) + 8) % 8 - 0.5),
  () => {
    const a = Array.from({ length: 64 }, (_, i) => i % 8);
    for (let i = 63; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.join('');
  },
];
/** Quadro de casas pra pintar com o mouse, o dedo ou o teclado. */
export function dotBoard({ value, level, label, onChange, onDone }) {
  const box = document.createElement('div');
  box.className = 'ph-dots';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  let dots = [...value];
  const cells = dots.map((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.i = i;
    b.setAttribute('aria-label', `${(i % OWN_SIDE) + 1}, ${(i >> 3) + 1}: ${v}`);
    b.style.setProperty('--v', v);
    b.textContent = v;
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), set(i), onDone()));
    box.append(b);
    return b;
  });
  const set = (i) => {
    const v = String(level());
    if (dots[i] === v) return;
    dots[i] = v;
    cells[i].style.setProperty('--v', v);
    cells[i].textContent = v;
    onChange(dots.join(''));
  };
  const at = (e) => {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.ph-dots button');
    if (b && box.contains(b)) set(+b.dataset.i);
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    at(e);
    box.addEventListener('pointermove', at);
    box.addEventListener('lostpointercapture', () => (box.removeEventListener('pointermove', at), onDone()), { once: true });
  });
  return box;
}
