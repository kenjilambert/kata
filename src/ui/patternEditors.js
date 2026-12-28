import { getBrand } from '../core/brand.js';
import { openBrand } from './brandSheet.js';
// Editores de cor e de forma que todas as abas usam do mesmo jeito: a mesma
// paleta, as mesmas formas e o mesmo fundo do Azulejo (patternState), com os
// mesmos controles, na mesma ordem e com os mesmos nomes. Uma aba nova que
// mostra cores ou formas monta com isto em vez de inventar um controle seu.
import { t } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { hexToHsl, hslToHex, harmonize, HARMONIES } from '../core/color.js';
import { SHAPES } from '../modules/grid-icons/shapes.js';
import { buildCustomShapeDefs } from '../modules/grid-icons/generator.js';
import { createColorSwatches } from './controls/colorSwatches.js';
import { createShapeToggleGrid } from './controls/shapeToggleGrid.js';
import { createButton } from './controls/button.js';
import { createSelect } from './controls/select.js';
import { createStepper } from './controls/stepper.js';
import { createSection } from './controls/section.js';
import { createIconSelect } from './controls/iconSelect.js';
import { applyTheme, themePreviewColorsFor } from '../core/themes.js';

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
// source: de onde vêm as cores (padrão: a paleta do tema, compartilhada).
// A aba Gradiente passa o próprio gradiente e o mesmo bloco serve.
const THEME_SOURCE = {
  get: () => patternState.colors,
  set: (c) => (patternState.colors = c),
  shared: true,
};
export function createPatternColors({ onChange, onRebuild, background = true, custom = markCustom, source = THEME_SOURCE, label = t('paletteLabel') }) {
  const els = [];
  const touched = () => source.shared && custom();
  const swatches = createColorSwatches({
    label,
    colors: source.get(),
    onChange: (colors) => {
      source.set(colors);
      touched();
      onChange?.();
    },
  });
  els.push(swatches.el);
  const rotate = createButton({
    label: t('rotateColorsButton'),
    onClick: () => {
      source.set(
        source.get().map((e) => {
          const { h, s, l } = hexToHsl(e.color);
          return { ...e, color: hslToHex(h + HUE_STEP, s, l) };
        })
      );
      touched();
      onChange?.();
      onRebuild?.();
    },
  });
  els.push(rotate.el);
  if (background) els.push(createPatternBackground({ onChange, custom }));
  return els;
}

// cor do fundo: a mesma de todas as abas
export function createPatternBackground({ onChange, custom = markCustom, label = t('backgroundColorLabel') }) {
  const row = document.createElement('div');
  row.className = 'control control-background-color';
  const lab = document.createElement('span');
  lab.className = 'control-label';
  lab.textContent = label;
  const input = document.createElement('input');
  input.type = 'color';
  input.className = 'background-color-input';
  input.setAttribute('aria-label', label);
  input.value = patternState.background || '#0a0a0a';
  input.addEventListener('input', () => {
    patternState.background = input.value;
    custom();
    onChange?.();
  });
  row.append(lab, input);
  return row;
}

// tema: o mesmo seletor (com as bolinhas das cores) em todas as abas
let brandSaved = null;
/** Usa a marca na aba aberta, sem passar pela janela (as cores vindas do Figma). */
export const applyBrandHere = () => brandSaved?.(true);
/** O botão que abre a janela da marca. */
export function brandButton(onSave) {
  brandSaved = onSave;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'control-button brand-open';
  b.textContent = t(getBrand() ? 'editBrand' : 'makeBrand');
  b.addEventListener('click', () => openBrand(onSave));
  return b;
}

export function createPatternTheme({ themes, onChange, label = t('themeLabel') }) {
  const keys = Object.keys(themes);
  const dots = (key) => {
    const wrap = document.createElement('span');
    wrap.className = 'theme-combo-preview';
    themePreviewColorsFor(key, themes)
      .slice(0, 4)
      .forEach((c) => {
        const d = document.createElement('span');
        d.className = 'theme-combo-dot';
        d.style.background = c;
        wrap.appendChild(d);
      });
    return wrap;
  };
  const sel = createIconSelect({
    label,
    options: [
      ...(patternState.themeKey === 'custom' ? [{ value: 'custom', label: t('customThemeLabel'), renderIcon: () => dots('custom') }] : []),
      ...keys.map((key) => ({ value: key, label: t(`theme_${key}`), renderIcon: () => dots(key) })),
    ],
    value: patternState.themeKey ?? keys[0],
    onChange: (v) => {
      if (v === 'custom') return;
      applyTheme(v, themes);
      onChange?.(v);
    },
  });
  // setas ‹ ›: o jeito mais rápido de ver a peça em todos os temas
  // ([ e ] no teclado clicam nelas, ver ui/shortcuts.js)
  const arrow = (d) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-arrow-button';
    b.dataset.themeStep = String(d);
    b.textContent = d < 0 ? '‹' : '›';
    b.title = t(d < 0 ? 'previousTheme' : 'nextTheme');
    b.setAttribute('aria-label', b.title);
    b.addEventListener('click', () => {
      const at = keys.indexOf(patternState.themeKey);
      const next = at < 0 ? (d > 0 ? 0 : keys.length - 1) : (at + d + keys.length) % keys.length;
      const hadFocus = document.activeElement === b;
      applyTheme(keys[next], themes);
      sel.value = keys[next];
      onChange?.(keys[next]);
      // a aba costuma refazer o painel: o foco segue na seta nova
      if (hadFocus && !b.isConnected) document.querySelector(`#app [data-theme-step="${d}"]`)?.focus();
    });
    return b;
  };
  const combo = sel.el.querySelector('.icon-select-combo');
  const row = document.createElement('div');
  row.className = 'theme-row';
  combo.replaceWith(row);
  sel.el.append(brandButton((on) => ((on || patternState.themeKey === 'brand') && applyTheme(on ? 'brand' : 'kata', themes), onChange?.(patternState.themeKey))));
  row.append(arrow(-1), combo, arrow(1));
  return sel;
}

// A ordem das seções é a mesma em toda aba (a do Azulejo):
//   Formato, Tema, a fonte (som, vídeo, imagem), o que é só da aba,
//   Formas, Cores, Gerar paleta, o resto (rest), Gravação.
// Vale pelo data-section-id; seção sem id conta como "só da aba".
const HEAD = ['format', 'theme', 'source', 'reference'];
const TAIL = ['shapes', 'colors', 'harmony'];
const END = ['record', 'export', 'presets', 'share'];
export function orderSections(container, { rest = [] } = {}) {
  const secs = [...container.children].filter((el) => el.classList.contains('control-section'));
  if (secs.length < 2) return;
  const rank = (el, i) => {
    const id = el.dataset.sectionId || '';
    if (HEAD.includes(id)) return HEAD.indexOf(id);
    if (TAIL.includes(id)) return 200 + TAIL.indexOf(id);
    if (rest.includes(id)) return 300 + rest.indexOf(id);
    if (END.includes(id)) return 400 + END.indexOf(id);
    return 100 + i * 0.01; // só da aba: no meio, na ordem em que veio
  };
  const marker = document.createComment('sections');
  container.insertBefore(marker, secs[0]);
  secs
    .map((el, i) => ({ el, r: rank(el, i) }))
    .sort((a, b) => a.r - b.r)
    .forEach(({ el }) => container.insertBefore(el, marker));
  marker.remove();
}

// gerar paleta a partir de uma cor (o mesmo do Azulejo), numa seção fechada
// as cores que vão sair, antes de aplicar
export function harmonyParts(state) {
  const show = document.createElement('div');
  show.className = 'harmony-show';
  show.setAttribute('aria-hidden', 'true');
  const paint = () => show.replaceChildren(...harmonize(state.harmonyBaseColor || '#e8432e', state.harmonyCount || 4, state.harmonyKind).map(({ color }) => Object.assign(document.createElement('i'), { style: `background:${color}` })));
  paint();
  const kind = createSelect({
    label: t('harmonyKindLabel'),
    options: HARMONIES.map((k) => ({ value: k, label: t(`harmony_${k}`) })),
    value: HARMONIES.includes(state.harmonyKind) ? state.harmonyKind : 'mix',
    onChange: (v) => ((state.harmonyKind = v), paint()),
  });
  return { show, kind: kind.el || kind, paint };
}
export function createPatternHarmonySection({ onChange, onRebuild, custom = markCustom, id = 'harmony' }) {
  const row = document.createElement('div');
  row.className = 'harmony-row';
  const input = document.createElement('input');
  input.type = 'color';
  input.title = t('harmonyBaseColorLabel');
  input.setAttribute('aria-label', t('harmonyBaseColorLabel'));
  input.value = patternState.harmonyBaseColor || '#e8432e';
  const parts = harmonyParts(patternState);
  input.addEventListener('input', () => ((patternState.harmonyBaseColor = input.value), parts.paint()));
  const btn = createButton({
    label: t('generateHarmonyButton'),
    onClick: () => {
      patternState.colors = harmonize(patternState.harmonyBaseColor || input.value, patternState.harmonyCount || 4, patternState.harmonyKind);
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
    onChange: (v) => ((patternState.harmonyCount = v), parts.paint()),
  });
  return createSection(t('harmonySectionTitle'), [parts.kind, count.el, parts.show, row], { id, collapsed: true });
}
