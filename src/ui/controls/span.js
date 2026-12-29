// Começo e fim numa barra só, com um pegador em cada ponta. No meio, anda os dois.
export function createSpan({ label, from, to, min, max, step = 1, unit = '', onChange }) {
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
  const p = (v) => ((v - min) / (max - min)) * 100;
  function paint() {
    kA.style.left = p(a) + '%';
    kB.style.left = p(b) + '%';
    fill.style.left = Math.min(p(a), p(b)) + '%';
    fill.style.right = 100 - Math.max(p(a), p(b)) + '%';
    val.textContent = `${a}${unit} – ${b}${unit}`;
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
    return min + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (max - min);
  };
  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const v = at(e);
    const near = (max - min) * 0.05;
    const inside = v > Math.min(a, b) + near && v < Math.max(a, b) - near;
    const who = e.target === kA ? 'a' : e.target === kB ? 'b' : inside ? 'both' : Math.abs(v - a) <= Math.abs(v - b) ? 'a' : 'b';
    held = { who, v, a, b };
    (who === 'b' ? kB : kA).focus({ preventScroll: true });
    track.setPointerCapture?.(e.pointerId);
    if (who !== 'both') who === 'a' ? put(v, b) : put(a, v);
  });
  track.addEventListener('pointermove', (e) => {
    if (!held) return;
    const v = at(e);
    if (held.who === 'a') put(v, b);
    else if (held.who === 'b') put(a, v);
    else {
      const d = Math.min(max - Math.max(held.a, held.b), Math.max(min - Math.min(held.a, held.b), v - held.v));
      put(held.a + d, held.b + d);
    }
  });
  for (const k of ['pointerup', 'pointercancel']) track.addEventListener(k, () => (held = null));
  track.addEventListener('dblclick', () => put(from.def, to.def));
  for (const [k, who] of [[kA, 'a'], [kB, 'b']])
    k.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = d * step * (e.shiftKey ? 10 : 1);
      who === 'a' ? put(a + n, b) : put(a, b + n);
    });
  paint();
  return { el };
}
