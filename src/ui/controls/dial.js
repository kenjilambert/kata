import { createSlider } from './slider.js';

// Ângulo: um botão que gira, com o número do lado. Puxar a bolinha aponta pra
// onde ela vai; puxar a linha do nome de lado ajusta de pouquinho.
export function createDial({ label, min, max, step = 1, value, def, onChange }) {
  let now = value;
  const s = createSlider({
    label, min, max, step, value, def, fine: 10,
    formatValue: (v) => `${v}°`,
    onChange: (v) => (paint((now = v)), onChange?.(v)),
  });
  const el = s.el;
  el.classList.add('rs-dial');
  const face = document.createElement('span');
  face.className = 'dial-face';
  face.setAttribute('aria-hidden', 'true');
  face.append(document.createElement('i'));
  el.append(face);
  const paint = (v) => face.style.setProperty('--turn', `${v}deg`);
  paint(now);
  const round = max - min + step >= 360;
  const fit = (v) => {
    v = Math.round(v / step) * step;
    if (round) while (v > max) v -= 360;
    if (round) while (v < min) v += 360;
    // meia volta (0 a 180): do outro lado do círculo a reta é a mesma
    if (!round && max - min === 180) while (v > max) v -= 180;
    if (!round && max - min === 180) while (v < min) v += 180;
    return Math.min(max, Math.max(min, v));
  };
  const put = (v) => {
    if (v === now) return;
    now = v;
    s.value = v;
    paint(v);
    onChange?.(v);
  };
  // tocar no nome não é apontar: o ângulo só muda na bolinha, no número ou puxando
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.rs-side, .rs-input, .dial-face')) return;
    e.stopImmediatePropagation();
    const from = { x: e.clientX, y: e.clientY, v: now, on: false, id: e.pointerId };
    const move = (m) => {
      if (m.pointerId !== from.id) return;
      const dx = m.clientX - from.x;
      if (!from.on && (Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(m.clientY - from.y))) return;
      if (!from.on) (el.setPointerCapture?.(from.id), (from.on = true), el.classList.add('dragging'));
      put(fit(from.v + (dx / 2) * (m.shiftKey ? 0.2 : 1)));
    };
    const stop = (m) => {
      if (m.type === 'pointercancel' && from.on) put(from.v);
      el.classList.remove('dragging');
      for (const [k, f] of [['pointermove', move], ['pointerup', stop], ['pointercancel', stop]]) removeEventListener(k, f, true);
    };
    for (const [k, f] of [['pointermove', move], ['pointerup', stop], ['pointercancel', stop]]) addEventListener(k, f, true);
  }, true);
  let held = null;
  const angle = (e) => {
    const r = face.getBoundingClientRect();
    return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI;
  };
  const undo = (e) => {
    if (e.key !== 'Escape' || !held) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    put(held.from);
    done();
  };
  const done = () => {
    held = null;
    el.classList.remove('dragging');
    removeEventListener('keydown', undo, true);
  };
  face.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    el.focus({ preventScroll: true });
    face.setPointerCapture?.(e.pointerId);
    held = { at: angle(e), v: now, from: now, x: e.clientX, y: e.clientY, still: true };
    el.classList.add('dragging');
    addEventListener('keydown', undo, true);
  });
  face.addEventListener('pointermove', (e) => {
    if (!held) return;
    e.stopPropagation();
    if (held.still && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 4) return;
    held.still = false;
    const a = angle(e);
    let d = a - held.at;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    held.at = a;
    held.v += d * (e.altKey ? 0.2 : 1);
    if (round) held.v = held.v > max + step ? held.v - 360 : held.v < min - step ? held.v + 360 : held.v;
    else held.v = Math.min(max, Math.max(min, held.v));
    // Shift encaixa de 15 em 15
    put(fit(e.shiftKey ? Math.round(held.v / 15) * 15 : held.v));
  });
  for (const k of ['pointerup', 'pointercancel']) face.addEventListener(k, (e) => {
    if (!held) return;
    e.stopPropagation();
    // o dedo estava rolando o painel: o ângulo volta pro que era
    if (k === 'pointercancel') put(held.from);
    // clique sem arrastar: aponta pra lá
    else if (held.still) put(fit(e.shiftKey ? Math.round(angle(e) / 15) * 15 : angle(e)));
    done();
  });
  return {
    el,
    get value() { return now; },
    set value(v) { paint((now = v)); s.value = v; },
  };
}
