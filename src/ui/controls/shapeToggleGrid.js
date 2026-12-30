import { t, words } from '../../core/i18n.js';
import { createSegmented } from './segmented.js';
import { formDef } from '../../core/shapeForm.js';
import { createFormEditor } from '../shapeForms.js';

const HOW = { pt: { how: 'Quantas formas', one: 'Uma só', many: 'Várias' }, en: { how: 'How many shapes', one: 'Just one', many: 'Several' } };

// art, names, formOf: de quem tem desenho próprio (Dataviz): a figura pronta, o
// nome e de que forma são os sliders. A grade, o clique e o editor são os mesmos.
// forms: os sliders de cada forma, embaixo da grade (o 3D não usa)
// how: ['Um só', 'Vários'] quando o nome da coisa não é "forma"
// o que estava em Várias quando a pessoa passou por Uma só, por nome da grade
const many = new Map();

export function createShapeToggleGrid({ label, shapes, value, onChange, onRemoveCustom, forms = true, art, names, formOf = (k) => k, how: say }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-shape-grid';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;
  wrap.appendChild(labelSpan);

  const row = document.createElement('div');
  row.className = 'shape-toggle-row';
  wrap.appendChild(row);

  const selected = new Set(value);
  // uma só: o clique troca; várias: o clique põe e tira
  const was = many.get(label);
  // o painel refeito não muda de modo sozinho
  let single = selected.size === 1 && !(was?.on && was.one === [...selected][0]);
  const w = say ? { how: label, one: say[0], many: say[1] } : words(HOW);
  const paint = () => {
    for (const [k, b] of Object.entries(buttons)) {
      b.classList.toggle('active', selected.has(k));
      b.setAttribute('aria-pressed', String(selected.has(k)));
    }
  };
  const how = createSegmented({
    label: w.how, options: [{ value: 'one', label: w.one }, { value: 'many', label: w.many }], value: single ? 'one' : 'many',
    onChange: (v) => {
      single = v === 'one';
      const [first] = selected;
      if (single) many.set(label, { list: [...selected], one: first });
      const back = single ? [first] : (many.get(label)?.one === first && many.get(label).list.filter((k) => shapes[k])) || [first];
      if (!single) many.set(label, { list: back, one: first, on: true });
      if (back.length === selected.size) return;
      selected.clear();
      for (const k of back) selected.add(k);
      paint();
      onChange([...selected]);
      editor?.refresh();
    },
  }).el;
  how.classList.add('is-how');
  wrap.insertBefore(how, row);
  const ICON_SIZE = 26;

  const picture = (key) => {
    const def = forms ? formDef(key, shapes[key]) : shapes[key];
    const inner = def.maskDataUrl
      ? `<defs><mask id="${def.maskId}-preview" maskContentUnits="objectBoundingBox"><image href="${def.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" /></mask></defs>` +
        `<rect x="0" y="0" width="${ICON_SIZE}" height="${ICON_SIZE}" fill="currentColor" mask="url(#${def.maskId}-preview)" />`
      : def.draw(ICON_SIZE, 'currentColor', 'tl');
    return `<svg viewBox="0 0 ${ICON_SIZE} ${ICON_SIZE}" width="${ICON_SIZE}" height="${ICON_SIZE}">${inner}</svg>`;
  };
  const buttons = {};
  let editor = null;
  const nameOf = (key) => names?.(key) ?? (key.startsWith('custom:') ? t('customShapeLabel') : t(`shape_${key}`));

  Object.keys(shapes).forEach((key) => {
    const isCustom = key.startsWith('custom:');

    const chip = document.createElement('div');
    chip.className = 'shape-toggle-chip';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shape-toggle';
    btn.title = nameOf(key);
    btn.setAttribute('aria-pressed', String(selected.has(key)));
    btn.classList.toggle('active', selected.has(key));
    art ? btn.append(art(key)) : (btn.innerHTML = picture(key));
    buttons[key] = btn;

    btn.addEventListener('click', () => {
      if (single) {
        if (selected.has(key)) return;
        selected.clear();
        selected.add(key);
      } else if (selected.has(key)) {
        if (selected.size <= 1) return;
        selected.delete(key);
      } else {
        selected.add(key);
      }
      paint();
      onChange([...selected]);
      editor?.refresh();
    });

    chip.appendChild(btn);

    if (isCustom && onRemoveCustom) {
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'swatch-remove';
      removeBtn.textContent = '×';
      removeBtn.title = t('removeCustomShape');
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onRemoveCustom(key);
      });
      chip.appendChild(removeBtn);
    }

    row.appendChild(chip);
  });

  if (forms) {
    editor = createFormEditor({
      keys: () => Object.keys(shapes).filter((k) => selected.has(k)).map(formOf),
      name: (key) => nameOf(Object.keys(shapes).find((k) => formOf(k) === key) ?? key),
      icon: (key) => {
        if (art) return art(Object.keys(shapes).find((k) => formOf(k) === key) ?? key);
        const box = document.createElement('span');
        box.innerHTML = picture(key);
        return box.firstChild;
      },
      changed: () => {
        for (const [k, b] of Object.entries(buttons)) art ? b.replaceChildren(art(k)) : (b.innerHTML = picture(k));
        onChange([...selected]);
      },
    });
    wrap.appendChild(editor.el);
  }

  return { el: wrap };
}
