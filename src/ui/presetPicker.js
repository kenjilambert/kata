// Os prontos de uma aba em miniatura: a pessoa escolhe pela imagem, não pelo
// nome. Grupos viram botões em cima; no celular vira uma fileira que rola.
// Entra no lugar do createSelect: mesmas opções, mesmo onChange.
// As imagens saem de tools/prontos.mjs, feitas pelo próprio Kata.
import { t, words } from '../core/i18n.js';
import { PICS, V } from './presetPics.js';
import { rowScroll } from './rowScroll.js';
import { takePreset } from './examples.js';

const L = {
  pt: { all: 'Grupos de presets', more: 'Ver mais {n}', less: 'Ver menos', mine: 'Meus' },
  en: { all: 'Preset groups', more: 'Show {n} more', less: 'Show less', mine: 'Mine' },
};
const tl = (k) => words(L)[k];
const FIRST = 9; // quantos aparecem antes do "Ver mais"
const kept = new Map(); // grupo aberto e "Ver mais" de cada aba, enquanto a página está aberta
const have = Object.fromEntries(Object.entries(PICS).map(([k, v]) => [k, new Set(v.split(' '))]));

const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text != null) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
};
/** O nome do arquivo de um pronto: o valor da opção sem o prefixo da aba. */
export const picKey = (value) => String(value).replace(/^[rb]:/, '');
const isMine = (v) => /^[ms]:\d+$/.test(v);

/**
 * @param {object} o
 * @param {string} o.id      aba (pasta das miniaturas)
 * @param {string} o.label
 * @param {{value: string, label: string, group?: string, pic?: string}[]} o.options
 * @param {string} o.value
 * @param {(v: string) => void} o.onChange
 */
export function createPresetPicker({ id, label, options, value, onChange }) {
  const list = options.filter((o) => o.value !== '' && o.value !== '-1').map((o) => (isMine(o.value) ? { ...o, group: tl('mine') } : o));
  // solto com grupos em volta (o "Padrão"): mora no primeiro grupo
  const names = [...new Set(list.map((o) => o.group).filter(Boolean))];
  const kata = names.find((g) => g !== tl('mine'));
  const groupOf = (o) => o.group || kata || '';
  const groups = [...new Set(list.map(groupOf))];
  const now = list.find((o) => String(o.value) === String(value));
  const was = kept.get(id) || {};
  const st = { group: was.group, all: was.all, sel: value };
  if (!groups.includes(st.group) || (now && was.sel !== value)) st.group = now ? groupOf(now) : groups.includes(st.group) ? st.group : groups[0];
  kept.set(id, st);

  const el = make('div', 'control pk');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', label);
  const top = make('div', 'pk-top');
  const chips = make('div', 'pk-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', tl('all'));
  const grid = make('div', 'pk-grid');

  const choose = (v) => {
    st.sel = v;
    st.group = groupOf(list.find((o) => o.value === v));
    onChange(v);
  };
  const step = (d, word) => {
    const b = make('button', 'select-arrow' + (d < 0 ? ' is-back' : ''));
    b.setAttribute('aria-label', `${label}: ${word}`);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
    b.addEventListener('click', () => {
      const at = list.findIndex((o) => String(o.value) === String(st.sel));
      choose(list[at < 0 ? (d > 0 ? 0 : list.length - 1) : (at + d + list.length) % list.length].value);
    });
    return b;
  };

  function paint() {
    const mine = list.filter((o) => groupOf(o) === st.group);
    const at = mine.findIndex((o) => String(o.value) === String(value));
    const cut = mine.length > FIRST + 1 && !st.all && at < FIRST;
    el.classList.toggle('is-cut', cut);
    grid.replaceChildren(
      ...mine.map((o, i) => {
        const on = String(o.value) === String(value);
        const b = make('button', 'pk-tile' + (on ? ' is-on' : '') + (i >= FIRST ? ' is-extra' : ''));
        b.setAttribute('aria-pressed', String(on));
        b.dataset.value = o.value;
        const key = picKey(o.value);
        const src = o.pic || (have[id]?.has(key) ? `/prontos/${id}/${key}.webp?v=${V}` : '');
        if (src) {
          const im = make('img', 'pk-pic');
          im.alt = '';
          im.loading = 'lazy';
          im.decoding = 'async';
          im.draggable = false;
          im.src = src;
          b.append(im);
        } else b.append(make('span', 'pk-pic', [...o.label][0] || ''));
        b.append(make('span', 'pk-name', o.label));
        b.addEventListener('click', () => choose(o.value));
        return b;
      })
    );
    if (mine.length > FIRST + 1 && at < FIRST) {
      const more = make('button', 'pk-more', st.all ? tl('less') : tl('more').replace('{n}', mine.length - FIRST));
      more.setAttribute('aria-expanded', String(!!st.all));
      more.addEventListener('click', () => ((st.all = !st.all), paint(), grid.querySelector('.pk-more')?.focus({ preventScroll: true })));
      grid.append(more);
    }
    for (const c of chips.children) c.setAttribute('aria-pressed', String(c.textContent === st.group));
  }

  if (groups.length > 1)
    for (const g of groups) {
      const c = make('button', 'pk-chip', g);
      c.addEventListener('click', () => {
        st.group = g;
        st.all = false;
        paint();
        grid.scrollLeft = 0;
        show(chips, c);
      });
      chips.append(c);
    }
  top.append(step(-1, t('stepPrev')), chips.children.length ? chips : make('span', 'pk-now', now?.label || label), step(1, t('stepNext')));
  el.append(top, grid);
  paint();

  // o escolhido e o grupo dele à vista na fileira
  function show(row, item) {
    if (!item || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2;
  }
  rowScroll(el);
  // veio de um exemplo da Galeria: aplica assim que a aba terminar de montar
  const asked = takePreset(id);
  const wanted = asked && list.find((o) => picKey(o.value) === asked);
  if (wanted) setTimeout(() => choose(wanted.value));
  requestAnimationFrame(() => {
    show(chips, chips.querySelector('[aria-pressed="true"]'));
    show(grid, grid.querySelector('.is-on'));
  });
  return { el };
}
