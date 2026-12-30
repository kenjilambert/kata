// Dois números que são um lugar só: um quadradinho pra arrastar o ponto, com os
// dois números embaixo pra acertar no dedo.
import { createSlider } from './slider.js';

/** down: o número de Y cresce pra baixo. flip: o de X cresce pra esquerda. */
export function createPad({ label, x, y, down = false, flip = false, onChange }) {
  const el = document.createElement('div');
  el.className = 'control xy';
  el.dataset.name = label;
  const box = document.createElement('div');
  box.className = 'xy-box';
  box.tabIndex = 0;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  const dot = document.createElement('i');
  const touch = matchMedia('(pointer: coarse)').matches;
  box.append(dot);
  const part = (a, v) => (v - a.min) / (a.max - a.min);
  const at = { x: x.value, y: y.value };
  const paint = () => {
    dot.style.left = `${(flip ? 1 - part(x, at.x) : part(x, at.x)) * 100}%`;
    dot.style.top = `${(down ? part(y, at.y) : 1 - part(y, at.y)) * 100}%`;
  };
  const fit = (a, v) => Math.min(a.max, Math.max(a.min, Math.round(v / a.step) * a.step));
  const put = (nx, ny) => {
    nx = fit(x, nx);
    ny = fit(y, ny);
    if (nx === at.x && ny === at.y) return;
    Object.assign(at, { x: nx, y: ny });
    sx.value = nx;
    sy.value = ny;
    paint();
    onChange(nx, ny);
  };
  const one = (a, k) => createSlider({ label: k.toUpperCase(), min: a.min, max: a.max, step: a.step, value: a.value, def: a.def, formatValue: (v) => `${v}${a.unit}`, onChange: (v) => ((at[k] = v), paint(), onChange(at.x, at.y)) });
  const sx = one(x, 'x');
  const sy = one(y, 'y');
  let held = false;
  const go = (e) => {
    const r = box.getBoundingClientRect();
    let u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    let v = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    // perto do meio ele encaixa; Alt solta
    if (!e.altKey) {
      if (Math.abs(u - 0.5) < 0.025) u = 0.5;
      if (Math.abs(v - 0.5) < 0.025) v = 0.5;
    }
    put(x.min + (flip ? 1 - u : u) * (x.max - x.min), y.min + (down ? v : 1 - v) * (y.max - y.min));
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // dedo fora do ponto pode estar só rolando a lista: aí vale o toque, no fim
    if (e.pointerType === 'touch' && e.target !== dot) return;
    e.preventDefault();
    box.focus({ preventScroll: true });
    box.setPointerCapture?.(e.pointerId);
    held = true;
    go(e);
  });
  box.addEventListener('pointermove', (e) => held && go(e));
  for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, () => (held = false));
  box.addEventListener('click', (e) => touch && e.target !== dot && go(e));
  box.addEventListener('dblclick', () => put(x.def, y.def));
  box.addEventListener('keydown', (e) => {
    const k = e.shiftKey ? 10 : 1;
    const m = { ArrowLeft: [flip ? 1 : -1, 0], ArrowRight: [flip ? -1 : 1, 0], ArrowUp: [0, down ? -1 : 1], ArrowDown: [0, down ? 1 : -1] }[e.key];
    if (!m) return;
    e.preventDefault();
    put(at.x + m[0] * x.step * k, at.y + m[1] * y.step * k);
  });
  const nums = document.createElement('div');
  nums.className = 'xy-nums';
  nums.append(sx.el, sy.el);
  const name = document.createElement('span');
  name.className = 'control-label';
  name.textContent = label;
  el.append(name, box, nums);
  paint();
  // de fora: mostra o lugar novo sem avisar ninguém
  const set = (nx, ny) => (Object.assign(at, { x: fit(x, nx), y: fit(y, ny) }), (sx.value = at.x), (sy.value = at.y), paint());
  return { el, set };
}
