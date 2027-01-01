// Desenhos pequenos pra escolher composição de capa e painel de apoio olhando, não lendo.
const NS = 'http://www.w3.org/2000/svg';
const box = (x, y, w, h, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="currentColor" opacity="${o}"/>`;
const words = (x, y, w) => box(x, y, w, 5) + box(x, y + 7, w * 0.7, 5) + box(x, y + 15, w * 0.8, 1.6, 0.7);
const COVER = {
  none: box(4, 4, 26, 3.4) + box(4, 10, 18, 1.6, 0.7) + box(4, 15, 40, 25, 0.38),
  low: box(0, 0, 48, 22, 0.38) + words(4, 25, 38),
  high: words(4, 4, 38) + box(0, 24, 48, 20, 0.38),
  left: box(23, 0, 25, 44, 0.38) + words(4, 23, 16),
  leftTop: box(23, 0, 25, 44, 0.38) + words(4, 4, 16),
  right: box(0, 0, 25, 44, 0.38) + words(28, 23, 16),
  rightTop: box(0, 0, 25, 44, 0.38) + words(28, 4, 16),
  over: box(0, 0, 48, 44, 0.38) + words(4, 23, 34),
  overTop: box(0, 0, 48, 44, 0.38) + words(4, 4, 34),
};
export const COVERS = ['none', 'low', 'high', 'left', 'leftTop', 'over', 'right', 'rightTop', 'overTop'];
const bars = (l) => l.map((w, i) => box(5, 6 + i * 9, 9, 4, 0.5) + box(17, 6 + i * 9, w, 4)).join('');
const PANEL = {
  Sum: box(5, 6, 22, 9) + box(5, 21, 38, 2, 0.6) + box(5, 28, 26, 2, 0.6) + box(5, 35, 32, 2, 0.6),
  Dist: [9, 17, 28, 32, 22, 12, 6].map((h, i) => box(5 + i * 5.6, 38 - h, 4.2, h)).join(''),
  Wave: '<path d="M4 34 13 22 22 27 32 10 44 17" fill="none" stroke="currentColor" stroke-width="2.6"/>' + box(4, 38, 40, 1.4, 0.5),
  Rank: bars([26, 19, 13, 8]),
  Last: bars([8, 13, 19, 26]),
  Cols: [20, 32, 26].map((h, i) => box(7 + i * 12.5, 36 - h, 9, h, [0.55, 1, 0.75][i])).join('') + box(4, 38, 40, 1.4, 0.5),
  Dial: '<path d="M9 34A18 18 0 1 1 39 34" fill="none" stroke="currentColor" stroke-width="5" opacity=".38"/><path d="M9 34A18 18 0 0 1 28 6.6" fill="none" stroke="currentColor" stroke-width="5"/>',
  Track: [5, 8, 10, 15, 17, 18, 20, 21, 25, 31, 34, 42].map((x) => box(x, 13, 1.6, 16)).join('') + box(4, 32, 40, 1.6, 0.6),
  Frame: '<path d="M4 14V5h9M35 5h9v9M44 30v9h-9M13 39H4v-9" fill="none" stroke="currentColor" stroke-width="2.4"/>' + [17, 22, 27, 31].map((x) => box(x, 4, 1.4, 4, 0.6) + box(x, 36, 1.4, 4, 0.6)).join(''),
};
export const PANELS = ['Sum', 'Dist', 'Wave', 'Rank', 'Last', 'Cols', 'Dial', 'Track'];
const drawing = (art) => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 48 44');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = art;
  return s;
};
/** Grade de desenhos com o nome embaixo. `on(v)` diz se está ligado; `many` deixa ligar vários. */
export function planGrid({ label, kind, list, on, onPick, many = false }) {
  const row = document.createElement('div');
  row.className = 'da-pics';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  const show = () => [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(!!on(b.dataset.plan))));
  for (const [v, name] of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'da-pic';
    b.dataset.plan = v;
    const n = document.createElement('span');
    n.textContent = name;
    b.append(drawing((kind === 'cover' ? COVER : PANEL)[v]), n);
    b.addEventListener('click', () => (onPick(v, many ? !on(v) : true), show()));
    row.append(b);
  }
  show();
  const el = document.createElement('div');
  el.className = 'control';
  const head = document.createElement('span');
  head.className = 'control-label';
  head.textContent = label;
  el.append(head, row);
  return { el, show };
}
/** Lista com procura pra ligar valor por valor. */
export function valueList({ label, find, none, all, chosen, onChange, most = 24 }) {
  const el = document.createElement('div');
  el.className = 'control';
  const field = Object.assign(document.createElement('input'), { type: 'search', className: 'da-find', placeholder: find, spellcheck: false, autocomplete: 'off' });
  field.setAttribute('aria-label', find);
  const list = document.createElement('div');
  list.className = 'da-vals';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', label);
  let now = [...chosen];
  const row = (x) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'da-val';
    const [n, v] = [document.createElement('span'), document.createElement('span')];
    n.textContent = x.name;
    v.textContent = x.t;
    b.append(n, v);
    b.setAttribute('aria-pressed', String(now.includes(x.key)));
    b.addEventListener('click', () => {
      const had = now.includes(x.key);
      if (!had && now.length >= most) return;
      now = had ? now.filter((k) => k !== x.key) : [...now, x.key];
      b.setAttribute('aria-pressed', String(!had));
      onChange(now);
    });
    return b;
  };
  const fill = () => {
    const q = field.value.trim().toLowerCase();
    const hit = all.filter((x) => !q || x.name.toLowerCase().includes(q) || x.t.toLowerCase().includes(q));
    // os escolhidos ficam em cima
    const sorted = [...hit.filter((x) => now.includes(x.key)), ...hit.filter((x) => !now.includes(x.key))].slice(0, 60);
    list.replaceChildren(...(sorted.length ? sorted.map(row) : [Object.assign(document.createElement('p'), { className: 'da-vals-none', textContent: none })]));
  };
  field.addEventListener('input', fill);
  fill();
  el.append(field, list);
  return el;
}
