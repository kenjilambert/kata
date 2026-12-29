import { t } from '../../core/i18n.js';
import { hslToHex } from '../../core/color.js';
import { createHexField } from './hexField.js';
import { readPalette } from '../../core/palettePaste.js';
import { showToast } from '../toast.js';
import { aseFile } from '../../core/ase.js';
import { downloadBlob } from '../../core/export.js';

function randomColor() {
  return hslToHex(Math.floor(Math.random() * 360), 65, 55);
}

export function createColorSwatches({ label, colors, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-swatches';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;
  wrap.appendChild(labelSpan);

  const row = document.createElement('div');
  row.className = 'swatch-row';
  wrap.appendChild(row);

  let currentColors = colors;

  // paleta de fora: o campo abre no lugar e aplica assim que entende o texto
  const tools = document.createElement('div');
  tools.className = 'swatch-tools';
  const link = (key, go) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch-tool';
    b.textContent = t(key);
    b.addEventListener('click', go);
    return b;
  };
  const field = document.createElement('input');
  field.type = 'text';
  field.className = 'swatch-paste';
  field.placeholder = t('pasteHint');
  field.setAttribute('aria-label', t('pasteHint'));
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.hidden = true;
  let pasted = null;
  const take = (text, final) => {
    const found = readPalette(text);
    if (!found.length) {
      if (final && text.trim()) showToast(t('pasteNone'), { kind: 'error' });
      return;
    }
    currentColors = found.map((color) => ({ color, weight: 1 }));
    render();
    onChange(currentColors);
  };
  const open = link('pastePalette', () => {
    field.hidden = !field.hidden;
    open.setAttribute('aria-expanded', String(!field.hidden));
    if (!field.hidden) field.focus({ preventScroll: true });
  });
  open.setAttribute('aria-expanded', 'false');
  field.addEventListener('paste', (e) => {
    // o texto colado pode ter várias linhas, e o campo só guarda uma
    const text = e.clipboardData?.getData('text') || '';
    e.stopPropagation();
    take(text, true);
    // o navegador cola do jeito dele, juntando as linhas; logo depois o campo
    // recebe o texto legível. Travar a colagem soa como campo que não aceita colar
    setTimeout(() => {
      field.value = pasted = text.replace(/\s+/g, ' ').slice(0, 300);
    });
  });
  field.addEventListener('change', () => field.value !== pasted && take(field.value, true));
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') take(field.value, true);
    if (e.key === 'Escape') open.click();
  });
  const copy = link('copyPalette', async () => {
    try {
      await navigator.clipboard.writeText(currentColors.map((c) => c.color).join(', '));
      showToast(t('copiedPalette'), { kind: 'success', duration: 1600 });
    } catch (err) {
      console.warn('Copiar cores', err);
    }
  });
  const save = link('savePalette', () => downloadBlob(new Blob([aseFile(currentColors.map((c) => c.color))], { type: 'application/octet-stream' }), 'kata-paleta.ase'));
  tools.append(open, copy, save);
  wrap.append(tools, field);

  function render() {
    row.innerHTML = '';
    currentColors.forEach((entry, i) => {
      const chip = document.createElement('div');
      chip.className = 'swatch-chip';

      const input = document.createElement('input');
      input.type = 'color';
      input.value = entry.color;
      input.title = entry.color;
      input.addEventListener('input', () => {
        // recolorir zera o peso herdado do preset original — sem isso, duas
        // cores escolhidas à mão podiam ter chances bem desiguais de aparecer
        // (ex: 3x mais chance) sem nenhum jeito de perceber ou ajustar isso.
        currentColors[i] = { color: input.value, weight: 1 };
        input.title = input.value;
        onChange(currentColors);
      });
      chip.append(input, createHexField(input));

      if (currentColors.length > 1) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'swatch-remove';
        removeBtn.textContent = '×';
        removeBtn.title = t('removeColor');
        removeBtn.addEventListener('click', () => {
          currentColors = currentColors.filter((_, idx) => idx !== i);
          render();
          onChange(currentColors);
        });
        chip.appendChild(removeBtn);
      }

      row.appendChild(chip);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'swatch-add';
    addBtn.title = t('addColor');
    addBtn.textContent = '+';
    addBtn.addEventListener('click', () => {
      currentColors = [...currentColors, { color: randomColor(), weight: 1 }];
      render();
      onChange(currentColors);
    });
    row.appendChild(addBtn);
  }

  render();

  return {
    el: wrap,
    setColors(newColors) {
      currentColors = newColors;
      render();
    },
  };
}
