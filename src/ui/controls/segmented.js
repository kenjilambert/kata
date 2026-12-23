import { slidePill } from '../motion.js';

// Escolha única entre poucas opções (2 a 5), todas à vista: um clique troca,
// sem abrir menu. Pra mais opções que isso, ou nomes longos, use createSelect.
// Teclado: é um radiogroup (setas trocam a opção, como o padrão da WAI-ARIA).
// tiles: desenho em cima do nome, todas numa linha (pra opções com desenho)
export function createSegmented({ label, options, value, onChange, tiles = false }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-segmented';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;
  wrap.appendChild(labelSpan);

  const row = document.createElement('div');
  row.className = 'segmented-row' + (tiles ? ' segmented-tiles' : '');
  // 5 ou 6 nomes compridos não cabem lado a lado: viram duas linhas
  if (tiles && options.length > 4 && options.some((o) => o.label.length > 6)) row.classList.add(`tiles-${options.length}`);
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
  paint();
  if (!options.some((o) => o.value === current)) buttons[0].tabIndex = 0;

  return { el: wrap, setValue: (v) => select(v, false) };
}
