// As linhas do painel de efeito que não são slider: chave de ligar, amostras de
// cor e desenhos pra escolher.
const mk = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const pill = () => {
  const p = mk('span', 'fx-pill');
  p.append(mk('i'));
  return p;
};
/** A chave pequena que fica na frente do nome do controle. */
export function switchPill(on, label, onClick) {
  const b = mk('button', 'fx-sw' + (on ? ' is-on' : ''));
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.setAttribute('aria-label', label);
  b.append(pill());
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => (e.stopPropagation(), onClick(!on)));
  return b;
}
/** A linha inteira liga e desliga (também é a cara de um controle desligado). */
export function switchRow(on, label, onClick) {
  const b = mk('button', 'fx-line' + (on ? ' is-on' : ''));
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.append(pill(), mk('span', 'control-label', label));
  b.addEventListener('click', () => onClick(!on));
  return b;
}
/** Setinhas com a amostra no meio: anda na lista sem abrir nada. */
export function stepPick({ label, prev, next, middle, onStep }) {
  const wrap = mk('div', 'control fx-pick');
  wrap.dataset.name = label;
  const arrow = (d, word) => {
    const b = mk('button', 'fx-arrow' + (d < 0 ? ' is-back' : ''));
    b.type = 'button';
    b.setAttribute('aria-label', `${label}: ${word}`);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
    b.addEventListener('click', () => onStep(d));
    return b;
  };
  const row = mk('div', 'fx-pick-row');
  row.append(arrow(-1, prev), middle, arrow(1, next));
  wrap.append(mk('span', 'control-label', label), row);
  return wrap;
}
export function swatchStrip(colors) {
  const s = mk('span', 'fx-strip');
  colors.forEach((c) => {
    const i = mk('i');
    i.style.background = c;
    s.append(i);
  });
  return s;
}
/** Uma fileira de quadradinhos: cor ou desenho, o escolhido aceso. */
export function tileRow({ label, items, value, onChange }) {
  const wrap = mk('div', 'control fx-tiles');
  wrap.dataset.name = label;
  const row = mk('div', 'fx-tile-row');
  items.forEach(({ paint, word }, i) => {
    const b = mk('button', 'fx-tile' + (i === value ? ' is-on' : ''));
    b.type = 'button';
    b.setAttribute('aria-label', `${label}: ${word}`);
    b.setAttribute('aria-pressed', String(i === value));
    paint(b);
    b.addEventListener('click', () => {
      row.querySelectorAll('.fx-tile').forEach((x) => (x.classList.toggle('is-on', x === b), x.setAttribute('aria-pressed', String(x === b))));
      onChange(i);
    });
    row.append(b);
  });
  wrap.append(mk('span', 'control-label', label), row);
  return wrap;
}
