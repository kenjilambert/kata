import { ghostOut } from '../motion.js';
import { anchorPanel } from './popover.js';
import { t } from '../../core/i18n.js';

// dropdown customizado (era um <select> nativo) — o popup de opções de um
// select nativo é desenhado pelo sistema operacional, então não dava pra
// estilizar (cantos arredondados que "abrem" pro painel, item selecionado
// colorido) nem fazer o cursor customizado do site aparecer por cima dele.
// Mesmo visual/mecânica do combo de tema (ver applyTheme/themeDropdown em
// grid-icons/index.js), só que genérico — qualquer lista de opções.
// `arrows`: setinhas dos lados, pra ir provando a lista sem abrir
export function createSelect({ label, options, value, arrows = false, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-select';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;

  const combo = document.createElement('div');
  combo.className = 'control-select-combo';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'control-select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'control-select-trigger-label';

  const chevron = document.createElement('span');
  chevron.className = 'control-select-chevron';
  chevron.textContent = '▾';

  trigger.appendChild(triggerLabel);
  trigger.appendChild(chevron);

  const panel = document.createElement('div');
  panel.className = 'control-select-panel';
  panel.setAttribute('role', 'listbox');

  let currentValue = value;
  let isOpen = false;
  let release = null;
  let onGrow = null;

  function findOption(v) {
    return options.find((opt) => String(opt.value) === String(v));
  }

  function updateTriggerLabel() {
    triggerLabel.textContent = findOption(currentValue)?.label ?? '';
  }

  // opção com "group" mora numa categoria que expande, uma aberta por vez
  const groupOf = (v) => findOption(v)?.group;
  let openGroup = groupOf(currentValue);

  function groupRow(name) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'control-select-group';
    row.setAttribute('aria-expanded', String(name === openGroup));
    row.classList.toggle('has-active', name === groupOf(currentValue));
    row.textContent = name;
    row.addEventListener('click', () => {
      openGroup = name === openGroup ? null : name;
      renderOptions();
      const again = [...panel.querySelectorAll('.control-select-group')].find((b) => b.textContent === name);
      again.focus({ preventScroll: true });
      onGrow?.();
      const [p, r] = [panel.getBoundingClientRect(), again.getBoundingClientRect()];
      if (name === openGroup) panel.scrollTop += Math.min(r.top - p.top, Math.max(0, (panel.querySelector('.is-last-in')?.getBoundingClientRect().bottom ?? 0) - p.bottom));
    });
    panel.appendChild(row);
  }

  function renderOptions() {
    panel.innerHTML = '';
    let last;
    options.forEach((opt, index) => {
      if (opt.group && opt.group !== last) groupRow(opt.group);
      last = opt.group;
      if (opt.group && opt.group !== openGroup) return;
      const isActive = String(opt.value) === String(currentValue);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'control-select-option';
      row.classList.toggle('active', isActive);
      row.classList.toggle('in-group', !!opt.group);
      row.classList.toggle('is-last-in', !!opt.group && options[index + 1]?.group !== opt.group);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(isActive));
      row.textContent = opt.label;
      // cascata rápida começando do primeiro item (ver @keyframes control-
      // select-option-in), com teto: numa lista grande o último item não
      // pode chegar meio segundo depois.
      row.style.animationDelay = `${Math.min(index * 20, 160)}ms`;
      row.addEventListener('click', () => {
        currentValue = opt.value;
        updateTriggerLabel();
        // fecha ANTES de refazer a lista: o foco ainda está na opção e volta
        // pro gatilho (refazer primeiro jogava o foco no <body>)
        close();
        renderOptions();
        onChange(currentValue);
      });
      panel.appendChild(row);
    });
  }

  function close(focus = panel.contains(document.activeElement)) {
    if (!isOpen) return;
    isOpen = false;
    // foco numa opção que vai sumir: devolve pro gatilho
    if (focus || panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    ghostOut(panel);
    release?.();
    release = null;
    wrap.classList.remove('open');
    trigger.setAttribute('aria-expanded', 'false');
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    if (openGroup !== groupOf(currentValue)) {
      openGroup = groupOf(currentValue);
      renderOptions();
    }
    wrap.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');
    release = anchorPanel({ trigger, panel, wrap, onSide: (up) => wrap.classList.toggle('opens-up', up), close });
    onGrow = () => window.dispatchEvent(new Event('resize'));
  }

  trigger.addEventListener('click', () => (isOpen ? close() : open()));

  updateTriggerLabel();
  renderOptions();

  combo.appendChild(trigger);
  if (arrows && options.length > 2) {
    combo.classList.add('has-arrows');
    const step = (d, word) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'select-arrow' + (d < 0 ? ' is-back' : '');
      b.setAttribute('aria-label', `${label}: ${word}`);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
      b.addEventListener('click', () => {
        // "Personalizado" não é uma escolha: a seta pula por cima
        const all = options.filter((o) => o.value !== '' && o.value !== '-1');
        const at = all.findIndex((o) => String(o.value) === String(currentValue));
        const next = all[at < 0 ? (d > 0 ? 0 : all.length - 1) : (at + d + all.length) % all.length];
        currentValue = next.value;
        updateTriggerLabel();
        renderOptions();
        onChange(currentValue);
      });
      return b;
    };
    combo.prepend(step(-1, t('stepPrev')));
    combo.append(step(1, t('stepNext')));
  }
  combo.appendChild(panel);

  wrap.appendChild(labelSpan);
  wrap.appendChild(combo);

  return {
    el: wrap,
    set value(v) {
      currentValue = v;
      openGroup = groupOf(v);
      updateTriggerLabel();
      renderOptions();
    },
    get value() {
      return currentValue;
    },
  };
}
