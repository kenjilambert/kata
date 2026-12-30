// Fileira que rola pro lado sem barra à vista: no computador, a roda do mouse e o arrasto
// também andam por ela. No toque o navegador já faz isso sozinho.
const ROWS = '.cm-chips, .cm-strip, .cm-parts, .pp-options';

/** @param {HTMLElement} root  @returns {() => void} desliga */
export function rowScroll(root) {
  const rowOf = (e) => {
    const row = e.target.closest?.(ROWS);
    return row && row.scrollWidth > row.clientWidth + 1 ? row : null;
  };
  const wheel = (e) => {
    const row = !e.ctrlKey && rowOf(e);
    if (!row || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const was = row.scrollLeft;
    row.scrollLeft += e.deltaMode ? e.deltaY * 32 : e.deltaY;
    if (row.scrollLeft !== was) e.preventDefault();
  };
  let hold = null;
  const down = (e) => {
    const row = e.pointerType === 'mouse' && e.button === 0 && rowOf(e);
    hold = row ? { row, x: e.clientX, from: row.scrollLeft, on: false } : null;
  };
  const move = (e) => {
    if (!hold) return;
    const dx = e.clientX - hold.x;
    if (!hold.on && Math.abs(dx) < 6) return;
    hold.on = true;
    hold.row.scrollLeft = hold.from - dx;
  };
  const up = () => {
    // arrastou: o clique que vem logo depois não escolhe nada
    if (hold?.on) {
      const stop = (e) => (e.preventDefault(), e.stopImmediatePropagation());
      addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stop, true), 60);
    }
    hold = null;
  };
  root.addEventListener('wheel', wheel, { passive: false });
  root.addEventListener('pointerdown', down);
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  return () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
  };
}
