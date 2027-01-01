// Começo e fim numa barra só, com um pegador em cada ponta. No meio, anda os dois.
// Os dois números se digitam. soft: o começo da barra anda mais devagar.
import { rulerSvg, ticksOf } from './ruler.js';

export function createSpan({ label, from, to, min, max, step = 1, unit = '', soft = false, say = null, onChange }) {
  const el = document.createElement('div');
  el.className = 'control span';
  el.dataset.name = label;
  const head = document.createElement('div');
  head.className = 'rs-layer';
  const name = document.createElement('span');
  name.className = 'rs-name';
  name.textContent = label;
  const val = document.createElement('span');
  val.className = 'span-val';
  const num = (end, put1) => {
    const i = document.createElement('input');
    i.className = 'span-num';
    i.inputMode = 'numeric';
    i.setAttribute('aria-label', `${label}, ${end.label}`);
    i.addEventListener('focus', () => i.select());
    i.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') i.blur();
      if (e.key === 'Escape') (e.stopPropagation(), paint(), i.blur());
    });
    i.addEventListener('change', () => { const v = parseFloat(i.value.replace(',', '.')); Number.isFinite(v) ? put1(v) : 0; paint(); });
    return i;
  };
  const nA = num(from, (v) => put(v, b));
  const nB = num(to, (v) => put(a, v));
  const dash = document.createElement('span');
  dash.textContent = '–';
  // say: em vez da porcentagem, o que as duas pontas querem dizer
  if (!say) val.append(nA, dash, nB);
  head.append(name, val);
  const track = document.createElement('div');
  track.className = 'span-track';
  const fill = document.createElement('i');
  const knob = (a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'span-knob';
    b.setAttribute('role', 'slider');
    b.setAttribute('aria-label', a.label);
    b.setAttribute('aria-valuemin', String(min));
    b.setAttribute('aria-valuemax', String(max));
    return b;
  };
  const kA = knob(from);
  const kB = knob(to);
  track.append(fill, kA, kB);
  el.append(head, track);
  let a = from.value;
  let b = to.value;
  const fit = (v) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const bow = soft ? 2 : 1;
  const p = (v) => ((v - min) / (max - min)) ** (1 / bow) * 100;
  function paint() {
    kA.style.left = p(a) + '%';
    kB.style.left = p(b) + '%';
    // no mesmo lugar, um fica ao lado do outro: dá pra ver que são dois
    const near = Math.max(0, 7 - Math.abs(p(b) - p(a)) * 1.2) * (b < a ? -1 : 1);
    kA.style.translate = `${-near}px`;
    kB.style.translate = `${near}px`;
    fill.style.left = Math.min(p(a), p(b)) + '%';
    fill.style.right = 100 - Math.max(p(a), p(b)) + '%';
    for (const [i, v] of [[nA, a], [nB, b]]) {
      i.value = `${v}${unit}`;
      i.size = Math.max(2, i.value.length);
    }
    if (say) val.textContent = say(a, b);
    kA.setAttribute('aria-valuenow', String(a));
    kB.setAttribute('aria-valuenow', String(b));
  }
  const put = (x, y) => {
    x = fit(x);
    y = fit(y);
    if (x === a && y === b) return;
    a = x;
    b = y;
    paint();
    onChange(a, b);
  };
  let held = null;
  const at = (e) => {
    const r = track.getBoundingClientRect();
    return min + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) ** bow * (max - min);
  };
  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const touch = e.pointerType === 'touch';
    if (!touch) e.preventDefault();
    const v = at(e);
    const near = (max - min) * 0.05;
    const inside = v > Math.min(a, b) + near && v < Math.max(a, b) - near;
    const who = e.target === kA ? 'a' : e.target === kB ? 'b' : inside ? 'both' : Math.abs(v - a) <= Math.abs(v - b) ? 'a' : 'b';
    // no dedo, primeiro vê se é rolagem: só mexe quando ele anda de lado (ou num toque)
    held = { who, v, a, b, wait: touch ? e.clientX : null };
    if (touch) return;
    (who === 'b' ? kB : kA).focus({ preventScroll: true });
    track.setPointerCapture?.(e.pointerId);
    if (who !== 'both') who === 'a' ? put(v, b) : put(a, v);
  });
  track.addEventListener('pointermove', (e) => {
    if (!held) return;
    if (held.wait != null) {
      if (Math.abs(e.clientX - held.wait) < 6) return;
      held.wait = null;
      track.setPointerCapture?.(e.pointerId);
    }
    const v = at(e);
    if (held.who === 'a') put(v, b);
    else if (held.who === 'b') put(a, v);
    else {
      const d = Math.min(max - Math.max(held.a, held.b), Math.max(min - Math.min(held.a, held.b), v - held.v));
      put(held.a + d, held.b + d);
    }
  });
  track.addEventListener('pointerup', () => held?.wait != null && held.who !== 'both' && (held.who === 'a' ? put(held.v, b) : put(a, held.v)));
  for (const k of ['pointerup', 'pointercancel']) track.addEventListener(k, () => (held = null));
  track.addEventListener('dblclick', () => put(from.def, to.def));
  for (const [k, who] of [[kA, 'a'], [kB, 'b']])
    k.addEventListener('keydown', (e) => {
      if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const v = e.key === 'Home' ? min : max;
        return void (who === 'a' ? put(v, b) : put(a, v));
      }
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = d * step * (e.shiftKey ? 10 : 1);
      who === 'a' ? put(a + n, b) : put(a, b + n);
    });
  const ruler = () => rulerSvg(ticksOf({ min, max, step, ratio: (v) => p(v) / 100, soft }));
  track.prepend(ruler());
  paint();
  return { el, paint };
}
