// Editor de curva: cinco pontos pra luz e três por cor, na mesma conta do
// shader (CURVE em shaders.js). Os valores são 14 números de 0 a 100.
import { createSegmented } from '../../ui/controls/segmented.js';

const CH = [[0, 5], [5, 3], [8, 3], [11, 3]];
const INKS = ['var(--text)', '#ea4530', '#6fbf73', '#3aa1d8'];
const keep = (v) => Math.min(1, Math.max(0, v));
export function curveAt(list, x) {
  const v = list.map((n) => n / 100);
  if (v.length === 3) return keep(v[0] * (1 - x) * (1 - 2 * x) + v[1] * 4 * x * (1 - x) + v[2] * x * (2 * x - 1));
  const y = [2 * v[0] - v[1], ...v, 2 * v[4] - v[3]];
  const i = Math.min(3, Math.floor(x * 4));
  const f = x * 4 - i;
  const [p, q, r, s] = y.slice(i, i + 4);
  return keep(0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f ** 3));
}

let ch = 0; // continua no mesmo canal quando o painel se refaz
export function createCurve({ label, names, points, values, onChange, onDone, onReset, resetName }) {
  const el = document.createElement('div');
  el.className = 'control ph-curve';
  el.dataset.name = label;
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  box.setAttribute('viewBox', '-6 -6 112 112');
  const dots = document.createElement('div');
  dots.className = 'ph-curve-dots';
  const area = document.createElement('div');
  area.className = 'ph-curve-area';
  area.append(box, dots);
  const seg = createSegmented({ label, options: names.map((n, i) => ({ value: String(i), label: n })), value: String(ch), onChange: (v) => ((ch = +v), build()) }).el;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'ph-link';
  back.textContent = resetName;
  back.addEventListener('click', () => onReset());
  function line() {
    const path = (k) => {
      const [at, n] = CH[k];
      const own = values.slice(at, at + n);
      return Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${i * 2.5} ${(100 - curveAt(own, i / 40) * 100).toFixed(1)}`).join('');
    };
    const others = [0, 1, 2, 3].filter((k) => k !== ch);
    box.innerHTML = `<path class="ph-curve-grid" d="M0 0H100V100H0ZM25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0"/>${others.map((k) => `<path d="${path(k)}" style="stroke:${INKS[k]};opacity:.28"/>`).join('')}<path d="${path(ch)}" style="stroke:${INKS[ch]};stroke-width:2.5"/>`;
  }
  function build() {
    const [at, n] = CH[ch];
    dots.replaceChildren(
      ...Array.from({ length: n }, (_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ph-curve-dot';
        b.style.setProperty('--ink', INKS[ch]);
        b.setAttribute('role', 'slider');
        b.setAttribute('aria-orientation', 'vertical');
        b.setAttribute('aria-valuemin', '0');
        b.setAttribute('aria-valuemax', '100');
        b.setAttribute('aria-label', `${names[ch]}: ${points[n === 3 ? i * 2 : i]}`);
        const put = (v, tell = true) => {
          values[at + i] = Math.round(Math.min(100, Math.max(0, v)));
          b.style.left = `${((6 + (i / (n - 1)) * 100) / 112) * 100}%`;
          b.style.top = `${((106 - values[at + i]) / 112) * 100}%`;
          b.setAttribute('aria-valuenow', String(values[at + i]));
          if (tell) (line(), onChange(values));
        };
        put(values[at + i], false);
        b.addEventListener('pointerdown', (e) => {
          if (e.button > 0) return;
          e.preventDefault();
          b.focus({ preventScroll: true });
          b.setPointerCapture(e.pointerId);
          const r = area.getBoundingClientRect();
          const from = e.clientY;
          const was = values[at + i];
          const go = (ev) => put(was + ((from - ev.clientY) / r.height) * 112);
          const end = () => (b.removeEventListener('pointermove', go), b.removeEventListener('lostpointercapture', end), onDone?.());
          b.addEventListener('pointermove', go);
          b.addEventListener('lostpointercapture', end);
        });
        b.addEventListener('keydown', (e) => {
          const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
          if (!d) return;
          e.preventDefault();
          put(values[at + i] + d * (e.shiftKey ? 10 : 1));
        });
        return b;
      })
    );
    line();
  }
  build();
  el.append(seg, area, back);
  return el;
}
