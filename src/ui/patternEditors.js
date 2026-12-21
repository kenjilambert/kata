// Editores de cor e de forma que todas as abas usam do mesmo jeito: a mesma
// paleta, as mesmas formas e o mesmo fundo do Azulejo (patternState), com os
// mesmos controles, na mesma ordem e com os mesmos nomes. Uma aba nova que
// mostra cores ou formas monta com isto em vez de inventar um controle seu.
import { t } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { hexToHsl, hslToHex, generateHarmoniousPalette } from '../core/color.js';
import { SHAPES } from '../modules/grid-icons/shapes.js';
import { buildCustomShapeDefs } from '../modules/grid-icons/generator.js';
import { createColorSwatches } from './controls/colorSwatches.js';
import { createShapeToggleGrid } from './controls/shapeToggleGrid.js';
import { createButton } from './controls/button.js';
import { createStepper } from './controls/stepper.js';
import { createSection } from './controls/section.js';

const HUE_STEP = 30;

// mexer na paleta à mão tira o tema do lugar (vira "Personalizado")
function markCustom() {
  patternState.themeKey = 'custom';
}

// as formas do Azulejo (catálogo + as desenhadas/enviadas pela pessoa)
export function allShapeDefs() {
  return { ...SHAPES, ...buildCustomShapeDefs(patternState.customShapes || []) };
}

// grade de formas: liga/desliga o mesmo conjunto que o Azulejo usa
export function createPatternShapes({ label = t('shapesSection'), shapes = allShapeDefs(), onChange }) {
  return createShapeToggleGrid({
    label,
    shapes,
    value: (patternState.shapesAllowed || []).filter((k) => shapes[k]),
    onChange: (value) => {
      // as formas que esta grade não mostra continuam como estavam
      const hidden = (patternState.shapesAllowed || []).filter((k) => !shapes[k]);
      patternState.shapesAllowed = [...value, ...hidden];
      onChange?.(patternState.shapesAllowed);
    },
  }).el;
}

// paleta + girar cores (+ cor do fundo): o bloco "Cores" de sempre
export function createPatternColors({ onChange, onRebuild, background = true, custom = markCustom }) {
  const els = [];
  const swatches = createColorSwatches({
    label: t('paletteLabel'),
    colors: patternState.colors,
    onChange: (colors) => {
      patternState.colors = colors;
      custom();
      onChange?.();
    },
  });
  els.push(swatches.el);
  const rotate = createButton({
    label: t('rotateColorsButton'),
    onClick: () => {
      patternState.colors = patternState.colors.map((e) => {
        const { h, s, l } = hexToHsl(e.color);
        return { ...e, color: hslToHex(h + HUE_STEP, s, l) };
      });
      custom();
      onChange?.();
      onRebuild?.();
    },
  });
  els.push(rotate.el);
  if (background) {
    const row = document.createElement('div');
    row.className = 'control control-background-color';
    const lab = document.createElement('span');
    lab.className = 'control-label';
    lab.textContent = t('backgroundColorLabel');
    const input = document.createElement('input');
    input.type = 'color';
    input.className = 'background-color-input';
    input.setAttribute('aria-label', t('backgroundColorLabel'));
    input.value = patternState.background || '#0a0a0a';
    input.addEventListener('input', () => {
      patternState.background = input.value;
      custom();
      onChange?.();
    });
    row.append(lab, input);
    els.push(row);
  }
  return els;
}

// gerar paleta a partir de uma cor (o mesmo do Azulejo), numa seção fechada
export function createPatternHarmonySection({ onChange, onRebuild, custom = markCustom, id = 'harmony' }) {
  const row = document.createElement('div');
  row.className = 'harmony-row';
  const input = document.createElement('input');
  input.type = 'color';
  input.title = t('harmonyBaseColorLabel');
  input.setAttribute('aria-label', t('harmonyBaseColorLabel'));
  input.value = patternState.harmonyBaseColor || '#e8432e';
  input.addEventListener('input', () => (patternState.harmonyBaseColor = input.value));
  const btn = createButton({
    label: t('generateHarmonyButton'),
    onClick: () => {
      patternState.colors = generateHarmoniousPalette(patternState.harmonyBaseColor || input.value, patternState.harmonyCount || 4);
      custom();
      onChange?.();
      onRebuild?.();
    },
  });
  row.append(input, btn.el);
  const count = createStepper({
    label: t('harmonyCountLabel'),
    min: 1,
    max: 8,
    value: patternState.harmonyCount || 4,
    onChange: (v) => (patternState.harmonyCount = v),
  });
  return createSection(t('harmonySectionTitle'), [row, count.el], { id, collapsed: true });
}
