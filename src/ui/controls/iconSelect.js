import { ghostOut } from '../motion.js';
import { anchorPanel } from './popover.js';

// Select com prévia visual em cada opção do dropdown — mesmo espírito do
// combo de temas do Azulejo (bolinhas de cor por opção), só que genérico:
// cada option manda seu próprio `renderIcon()` (qualquer elemento DOM).
// Diferente de um <select> nativo (que não deixa customizar o conteúdo de
// cada <option>), este é um combo próprio (trigger + painel), então ele
// devolve `destroy()`: fecha o painel se estiver aberto (fechado, não deixa
// nenhum ouvinte no documento).
export function createIconSelect({ label, options, value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-icon-select';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;
  wrap.appendChild(labelSpan);

  const combo = document.createElement('div');
  combo.className = 'icon-select-combo';
  wrap.appendChild(combo);

  let currentValue = value;
  let isOpen = false;
  let release = null;

  function optionFor(v) {
    return options.find((o) => o.value === v) || options[0];
  }

  // o gatilho é criado UMA vez: recriar a cada abrir/fechar tirava o foco
  // do teclado (caía no <body>)
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'icon-select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.addEventListener('click', () => {
    isOpen = !isOpen;
    renderCombo();
  });
  combo.appendChild(trigger);

  // fecha devolvendo o foco ao gatilho se ele estava dentro do combo
  function close(focus = combo.contains(document.activeElement)) {
    if (!isOpen) return;
    const back = focus || !!combo.querySelector('.icon-select-panel')?.contains(document.activeElement);
    isOpen = false;
    renderCombo();
    if (back) trigger.focus({ preventScroll: true });
  }

  function renderCombo() {
    const opt = optionFor(currentValue);
    const triggerLabel = document.createElement('span');
    triggerLabel.className = 'icon-select-label';
    triggerLabel.textContent = opt.label;
    const chevron = document.createElement('span');
    chevron.className = 'icon-select-chevron';
    chevron.textContent = '▾';
    trigger.replaceChildren(opt.renderIcon(), triggerLabel, chevron);
    trigger.setAttribute('aria-expanded', String(isOpen));
    const oldPanel = combo.querySelector('.icon-select-panel');
    if (!isOpen) ghostOut(oldPanel);
    release?.();
    release = null;
    oldPanel?.remove();

    if (isOpen) {
      const panel = document.createElement('div');
      panel.className = 'icon-select-panel';
      panel.setAttribute('role', 'listbox');
      options.forEach((o, index) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'icon-select-row';
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(o.value === currentValue));
        row.classList.toggle('active', o.value === currentValue);
        // cascata rápida ao abrir, mesma mecânica do outro dropdown (ver
        // .control-select-option-in em style.css).
        row.style.animationDelay = `${Math.min(index * 20, 160)}ms`;
        row.appendChild(o.renderIcon());
        const rowLabel = document.createElement('span');
        rowLabel.textContent = o.label;
        row.appendChild(rowLabel);
        row.addEventListener('click', () => {
          currentValue = o.value;
          close();
          onChange(o.value);
        });
        panel.appendChild(row);
      });
      combo.appendChild(panel);
      // wrap é o combo: no Tema as setas ‹ › ficam fora dele
      release = anchorPanel({ trigger, panel, wrap: combo, gap: 4, onSide: (up) => panel.classList.toggle('is-up', up), close });
    }
  }

  renderCombo();

  return {
    el: wrap,
    // espelha o setter/getter de createSelect (ui/controls/select.js) — quem
    // usa precisa poder sincronizar o valor mostrado sem forçar um rebuild
    // inteiro da sidebar (ex.: arrastar um color picker dispara "input" a
    // cada frame, e um rebuild completo a cada evento seria bem mais caro).
    set value(v) {
      currentValue = v;
      renderCombo();
    },
    get value() {
      return currentValue;
    },
    destroy: () => {
      release?.();
      release = null;
    },
  };
}
