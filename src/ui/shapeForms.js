// Os ajustes de cada forma, embaixo da grade de formas: a mesma parte em toda
// aba que usa o catálogo. Vale pro projeto inteiro, igual às cores do tema.
import { createSlider } from './controls/slider.js';
import { createDial } from './controls/dial.js';
import { switchOne } from './switchList.js';
import { createSegmented } from './controls/segmented.js';
import { createButton } from './controls/button.js';
import { getLang, words } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { cleanForms, formKeys, formRange, formValue, PARTS, rollForm } from '../core/shapeForm.js';

const WORDS = {
  pt: {
    open: 'Ajustar cada forma', shape: 'Forma', place: 'Tamanho e lugar', copy: 'Cópias', roll: 'Sortear', all: 'Pôr em todas', clear: 'Voltar esta', clearAll: 'Voltar todas', times: (n) => `${n}×`,
    size: 'Tamanho', wide: 'Largura', tall: 'Altura', turn: 'Giro', skew: 'Inclinação', x: 'Pro lado', y: 'Pra baixo', round: 'Cantos redondos', fat: 'Engrossar', line: 'Só o contorno', copies: 'Quantas cópias', fan: 'Giro de cada cópia', step: 'Cópias menores', apart: 'Espaço entre elas', see: 'Opacidade', often: 'Aparece mais',
    sides: 'Lados', pinch: 'Lados pra dentro', slice: 'Fatia', hole: 'Furo', tip: 'Lugar da ponta', notch: 'Entalhe', waist: 'Cintura', cut: 'Corte', rings: 'Anéis', thick: 'Espessura', flare: 'Ponta larga', arms: 'Pontas', deep: 'Profundidade', swirl: 'Torção', bars: 'Quantas listras', grow: 'Vai engrossando', steps: 'Degraus', cells: 'Quantos por lado', pieces: 'Quantos cacos', mix: 'Outra mistura', open_: 'Abertura',
  },
  en: {
    open: 'Adjust each shape', shape: 'Shape', place: 'Size and position', copy: 'Copies', roll: 'Shuffle', all: 'Put on all', clear: 'Reset this', clearAll: 'Reset all', times: (n) => `${n}×`,
    size: 'Size', wide: 'Width', tall: 'Height', turn: 'Rotation', skew: 'Skew', x: 'Sideways', y: 'Down', round: 'Round corners', fat: 'Thicken', line: 'Stroke only', copies: 'How many copies', fan: 'Turn per copy', step: 'Smaller copies', apart: 'Space between', see: 'Opacity', often: 'Shows up more',
    sides: 'Sides', pinch: 'Sides inward', slice: 'Slice', hole: 'Hole', tip: 'Tip position', notch: 'Notch', waist: 'Waist', cut: 'Cut', rings: 'Rings', thick: 'Thickness', flare: 'Wide tip', arms: 'Points', deep: 'Depth', swirl: 'Twist', bars: 'How many stripes', grow: 'Gets thicker', steps: 'Steps', cells: 'How many per side', pieces: 'How many chips', mix: 'Another mix', open_: 'Opening',
  },
};
const PAGES = {
  shape: ['round', 'fat', 'line'],
  place: ['size', 'wide', 'tall', 'turn', 'skew', 'x', 'y', 'see', 'often'],
  copy: ['copies', 'fan', 'step', 'apart'],
};
const DEG = new Set(['turn', 'skew', 'fan']);
// zero apaga: ligam numa chave, já num valor que aparece
const START = { round: 40, fat: 20, line: 12 };
const COUNT = new Set(['copies', 'sides', 'rings', 'arms']);

// ficam como a pessoa deixou, em qualquer aba
let page = 'shape';
let current = '';
let open = false;

/**
 * keys(): as formas que dá pra ajustar agora. icon(key): o desenho dela já
 * ajustado. alone: sem botão de abrir, direto nos sliders (escada do Dataviz).
 */
export function createFormEditor({ keys, icon, name = (k) => k, changed, touched, alone = false }) {
  const w = words(WORDS);
  const el = document.createElement('div');
  el.className = 'control sf';
  const form = (key) => patternState.shapeForms?.[key];
  const save = (forms) => {
    patternState.shapeForms = cleanForms(forms);
    touched?.();
    changed();
  };
  const put = (key, k, v) => save({ ...patternState.shapeForms, [key]: { ...form(key), [k]: v } });

  function build() {
    el.replaceChildren();
    const list = keys();
    if (!list.length) return;
    if (!alone) {
      const b = createButton({ label: w.open, onClick: () => ((open = !open), build()) }).el;
      b.classList.add('sf-open');
      b.setAttribute('aria-expanded', String(open));
      el.append(b);
      if (!open) return;
    }
    if (!list.includes(current)) current = list[0];
    const strip = document.createElement('div');
    strip.className = 'sf-strip';
    strip.hidden = list.length < 2;
    const chip = {};
    for (const k of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'da-rung' + (k === current ? ' is-on' : '');
      b.title = name(k);
      b.setAttribute('aria-label', name(k));
      b.setAttribute('aria-pressed', String(k === current));
      b.append(icon(k));
      b.addEventListener('click', () => ((current = k), build()));
      strip.append((chip[k] = b));
    }
    const key = current;
    const own = Object.keys(PARTS[key] || {});
    const can = new Set(formKeys(key));
    const pages = Object.keys(PAGES).filter((p) => PAGES[p].some((k) => can.has(k)));
    if (!pages.includes(page)) page = pages[0];
    const tabs = createSegmented({ label: name(key), value: page, options: pages.map((p) => ({ value: p, label: w[p] })), onChange: (v) => ((page = v), build()) }).el;
    const rows = {};
    const acts = document.createElement('div');
    acts.className = 'sf-acts';
    const sync = () => {
      chip[key]?.replaceChildren(icon(key));
      const many = formValue(key, form(key), 'copies') > 1;
      for (const k of ['fan', 'step', 'apart']) if (rows[k]) rows[k].hidden = !many;
      back.hidden = !form(key);
      every.hidden = !form(key) || list.length < 2;
      wipe.hidden = Object.keys(patternState.shapeForms || {}).length < 2;
    };
    const btn = (label, go) => createButton({ label, onClick: go }).el;
    const roll = btn(w.roll, () => (save({ ...patternState.shapeForms, [key]: rollForm(key) }), build()));
    // o que é só daquela forma fica com ela
    const every = btn(w.all, () => {
      const mine = Object.fromEntries(Object.entries(form(key) || {}).filter(([k]) => !own.includes(k)));
      save({ ...patternState.shapeForms, ...Object.fromEntries(list.map((k) => [k, { ...form(k), ...mine }])) });
      build();
    });
    const back = btn(w.clear, () => {
      const { [key]: _, ...rest } = patternState.shapeForms || {};
      save(rest);
      build();
    });
    const wipe = btn(w.clearAll, () => (save({}), build()));
    acts.append(roll, every, back, wipe);
    const show = page === 'shape' ? [...own, ...PAGES.shape] : PAGES[page];
    for (const k of show.filter((q) => can.has(q))) {
      const [min, max, def] = formRange(key, k);
      const label = w[k === 'open' ? 'open_' : k];
      const move = (v) => (put(key, k, v), sync());
      if (START[k] && min === 0 && def === 0) {
        rows[k] = switchOne(`sf:${key}:${k}`, { label, min, max, unit: '%', def, start: Math.min(START[k], max) }, () => formValue(key, form(key), k), move, () => {});
        continue;
      }
      if (k === 'turn' || k === 'fan') {
        rows[k] = createDial({ label, min, max, value: formValue(key, form(key), k), def, onChange: move }).el;
        continue;
      }
      rows[k] = createSlider({
        label, min, max, step: 1, def, soft: max >= 400, value: formValue(key, form(key), k),
        formatValue: (v) => (k === 'often' ? w.times(v) : DEG.has(k) ? `${v}°` : COUNT.has(k) ? String(v) : `${v}%`),
        onChange: move,
      }).el;
    }
    el.append(strip, tabs, ...Object.values(rows), acts);
    sync();
  }
  build();
  return { el, refresh: build };
}
