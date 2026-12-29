// "Escolher na arte": o próximo clique na arte diz o lugar. Esc desiste.
import { getLang, words } from '../core/i18n.js';
import { createButton } from './controls/button.js';

const L = {
  pt: { aim: 'Escolher na arte', now: 'Clique no lugar que fica nítido' },
  en: { aim: 'Pick on the artwork', now: 'Click where it should stay sharp' },
};
let stop = null;

/** onPick recebe x e y de 0 a 1, a partir do canto de cima à esquerda. */
export function aimButton(onPick) {
  const w = words(L);
  const b = createButton({ label: w.aim, onClick: () => (stop ? stop() : start()) });
  const name = b.el.querySelector('.control-button-label');
  function start() {
    const down = (e) => {
      if (b.el.contains(e.target)) return;
      // o maior canvas debaixo do dedo é a arte
      const art = document.elementsFromPoint(e.clientX, e.clientY).filter((n) => n.tagName === 'CANVAS' && !n.closest('.gi-controls, .mo-controls, header, button')).map((n) => n.getBoundingClientRect()).sort((p, q) => q.width * q.height - p.width * p.height)[0];
      stop();
      if (!art) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onPick(Math.min(1, Math.max(0, (e.clientX - art.x) / art.width)), Math.min(1, Math.max(0, (e.clientY - art.y) / art.height)));
    };
    const key = (e) => e.key === 'Escape' && (e.preventDefault(), e.stopImmediatePropagation(), stop());
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    document.documentElement.classList.add('is-picking');
    b.el.classList.add('control-button-primary');
    name.textContent = w.now;
    stop = () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
      document.documentElement.classList.remove('is-picking');
      b.el.classList.remove('control-button-primary');
      name.textContent = w.aim;
      stop = null;
    };
  }
  return b.el;
}
