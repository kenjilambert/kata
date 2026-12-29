// A câmera na mão: um cubinho que gira junto com a peça. Arrastar gira e
// inclina; as setas do teclado também. Serve pra qualquer aba com vista em 3D.
const RAD = Math.PI / 180;
const wrap = (v) => ((Math.round(v) % 360) + 360) % 360;

/** turn: 0 a 359. elev: de baixo (range[0]) até de cima (90). */
export function createOrbit({ label, turn, elev, range = [6, 90], say, onChange, onStart, onEnd }) {
  const el = document.createElement('div');
  el.className = 'orbit';
  el.tabIndex = 0;
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', label);
  const c = document.createElement('canvas');
  c.width = c.height = 224;
  el.append(c);
  let [a, e] = [turn, elev];
  const style = getComputedStyle(document.documentElement);
  const ink = (k, or) => style.getPropertyValue(k).trim() || or;
  const [top, left, right, line] = [ink('--text', '#f4efe4'), ink('--accent', '#ec452e'), ink('--accent-2', '#379cd6'), ink('--text', '#f4efe4')];
  function paint() {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 224, 224);
    const [ca, sa] = [Math.cos(a * RAD), Math.sin(a * RAD)];
    const [se, ce] = [Math.sin(e * RAD), Math.cos(e * RAD)];
    const at = (x, y, z) => [112 + (ca * x - sa * y) * 54, 112 + ((sa * x + ca * y) * se - z * ce) * 54];
    // o chão, com uma marca na frente da peça
    g.strokeStyle = line;
    g.globalAlpha = 0.28;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(112, 112 + ce * 40, 98, Math.max(2, 98 * Math.abs(se)), 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    const front = at(0, 1.8, -0.74);
    g.fillStyle = left;
    g.beginPath();
    g.arc(front[0], front[1], 7, 0, Math.PI * 2);
    g.fill();
    const s = 0.74;
    const faces = [
      [[-s, -s], [s, -s], 0, -1, right], [[s, -s], [s, s], 1, 0, left], [[s, s], [-s, s], 0, 1, right], [[-s, s], [-s, -s], -1, 0, left],
    ];
    const face = (pts, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.closePath();
      g.fill();
    };
    for (const [p, q, nx, ny, fill] of faces) if (sa * nx + ca * ny > 0.001) face([at(...p, s), at(...q, s), at(...q, -s), at(...p, -s)], fill);
    // olhando de baixo aparece o fundo do cubo
    const lid = e >= 0 ? s : -s;
    face([at(-s, -s, lid), at(s, -s, lid), at(s, s, lid), at(-s, s, lid)], top);
    if (say) el.title = say(wrap(a), Math.round(e));
  }
  const put = (na, ne, quiet) => {
    a = na;
    e = Math.min(range[1], Math.max(range[0], ne));
    paint();
    if (!quiet) onChange(wrap(a), Math.round(e));
  };
  let held = null;
  el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    el.focus({ preventScroll: true });
    el.setPointerCapture?.(ev.pointerId);
    held = [ev.clientX, ev.clientY, a, e];
    el.classList.add('dragging');
    onStart?.();
  });
  el.addEventListener('pointermove', (ev) => {
    if (!held) return;
    let na = held[2] - (ev.clientX - held[0]) * 1.1;
    if (ev.shiftKey) na = Math.round(na / 15) * 15; // Shift encaixa de 15 em 15
    put(na, held[3] + (ev.clientY - held[1]) * 0.8);
  });
  for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => {
    if (!held) return;
    held = null;
    el.classList.remove('dragging');
    onEnd?.();
  });
  el.addEventListener('keydown', (ev) => {
    const n = ev.shiftKey ? 15 : 3;
    const d = { ArrowLeft: [n, 0], ArrowRight: [-n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[ev.key];
    if (ev.key === 'Escape' && held) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      put(held[2], held[3]);
      held = null;
      return void el.classList.remove('dragging');
    }
    if (!d) return;
    ev.preventDefault();
    onStart?.();
    put(a + d[0], e + d[1]);
    onEnd?.();
  });
  paint();
  return { el, set: (na, ne) => put(na, ne, true) };
}
