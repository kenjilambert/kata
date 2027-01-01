import { slidePill } from '../motion.js';

// Cabe tudo numa linha: fica numa linha. Não cabe: vira grade de colunas iguais,
// com o menor buraco possível no fim e nunca com um sozinho embaixo (0 = não dá).
export function columnsFor(count, fit) {
  const max = Math.max(1, Math.min(count, fit));
  const rows = Math.ceil(count / max);
  let best = 0;
  for (let c = max; c > 1; c--) {
    const r = Math.ceil(count / c);
    const hole = c * r - count;
    if (count % c === 1 || (r > rows && hole)) continue;
    if (!best || hole < best * Math.ceil(count / best) - count) best = c;
    if (!hole) break;
  }
  return best;
}
function balance(row) {
  const n = row.children.length;
  row.classList.remove('is-grid', 'has-lone');
  if (n < 3 || !row.clientWidth || getComputedStyle(row).display !== 'flex') return;
  const kids = [...row.children];
  if (kids.at(-1).offsetTop === kids[0].offsetTop) return;
  const css = getComputedStyle(row);
  const gap = parseFloat(css.columnGap) || 0;
  const inner = row.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  // o texto mais largo e 4px de cada lado
  const wide = kids.map((b) => [...b.children].reduce((w, c) => w + c.offsetWidth + 6, 2));
  const fit = (list) => Math.floor((inner + gap) / (Math.max(...list) + gap));
  let cols = columnsFor(n, fit(wide));
  // sobraria um: a primeira opção (quase sempre "Nada") ganha uma linha inteira
  // três nomes compridos: um por linha, todos da mesma largura
  const lone = !cols && n > 3;
  if (!cols && n === 3) cols = 1;
  if (lone) cols = columnsFor(n - 1, fit(wide.slice(1))) || 1;
  row.style.setProperty('--cols', cols);
  row.classList.add('is-grid');
  row.classList.toggle('has-lone', lone);
}
const fitting = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((list) => {
  for (const { target } of list) {
    if (target._segW === target.clientWidth) continue;
    target._segW = target.clientWidth;
    balance(target);
  }
});

// Escolha única entre poucas opções (2 a 5), todas à vista: um clique troca,
// sem abrir menu. Pra mais opções que isso, ou nomes longos, use createSelect.
// Teclado: é um radiogroup (setas trocam a opção, como o padrão da WAI-ARIA).
// tiles: desenho em cima do nome, todas numa linha (pra opções com desenho)
export function createSegmented({ label, options, value, onChange, tiles = false }) {
  // com desenho, a lista é sempre a mesma: desenho em cima, nome embaixo
  if (options.length > 3 && options.every((o) => o.renderIcon)) tiles = true;
  const wrap = document.createElement('div');
  wrap.className = 'control control-segmented';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;
  wrap.appendChild(labelSpan);

  const row = document.createElement('div');
  row.className = 'segmented-row' + (tiles ? ' segmented-tiles' : '');
  // 5 ou 6 nomes compridos não cabem lado a lado: viram duas linhas
  if (tiles && options.length > 6) row.classList.add('tiles-many', ...(options.length > 14 ? ['tiles-four'] : options.length % 3 === 1 ? ['is-ten'] : []));
  else if (tiles && options.length > 4 && options.some((o) => o.label.length > (/[\u3040-\u9fff]/.test(o.label) ? 3 : 6))) row.classList.add(`tiles-${options.length}`);
  // seis nomes curtos: duas fileiras de três, sem sobrar um sozinho embaixo
  if (!tiles && options.length === 6 && options.every((o) => o.label.length <= 9)) row.classList.add('segmented-six');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', label);
  wrap.appendChild(row);

  let current = value;
  const buttons = options.map((opt, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'segmented-option';
    btn.setAttribute('role', 'radio');
    if (opt.renderIcon) {
      const icon = opt.renderIcon();
      icon.classList.add('segmented-icon');
      btn.appendChild(icon);
    }
    const text = document.createElement('span');
    text.textContent = opt.label;
    btn.appendChild(text);
    if (opt.title) btn.title = opt.title;
    btn.addEventListener('click', () => select(opt.value, true));
    btn.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = options[(i + step + options.length) % options.length];
      select(next.value, true);
      buttons[options.indexOf(next)].focus();
    });
    row.appendChild(btn);
    return btn;
  });

  function paint() {
    buttons.forEach((btn, i) => {
      const on = options[i].value === current;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-checked', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
  }
  function select(v, fire) {
    if (v === current) return;
    const from = buttons[options.findIndex((o) => o.value === current)];
    current = v;
    paint();
    slidePill(from, buttons[options.findIndex((o) => o.value === current)]);
    if (fire) onChange(v);
  }
  if (!tiles) fitting?.observe(row);
  paint();
  if (!options.some((o) => o.value === current)) buttons[0].tabIndex = 0;

  return { el: wrap, setValue: (v) => select(v, false) };
}
