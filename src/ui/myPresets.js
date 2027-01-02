// "Salvar os meus presets" pras abas que não tinham: guarda a receita inteira
// (a mesma do desfazer) neste navegador.
import { getLang, words, pick } from '../core/i18n.js';
import { createPresetPicker } from './presetPicker.js';
import { thumbNow } from './history.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';
import { READY, READY_GROUPS } from './readyPresets.js';

const L = {
  pt: { pick: 'Meus presets', any: 'Preset', kata: 'Do Kata', mine: 'Meus', rename: 'Nome do preset', none: 'Escolher', save: 'Salvar preset', first: 'Salvar preset', del: 'Apagar', name: 'Meu preset {n}', saved: 'Preset salvo', full: 'Não coube. Apaga um preset antigo.' },
  en: { pick: 'My presets', any: 'Preset', kata: 'From Kata', mine: 'Mine', rename: 'Preset name', none: 'Choose', save: 'Save preset', first: 'Save preset', del: 'Delete', name: 'My preset {n}', saved: 'Preset saved', full: "It didn't fit. Delete an old preset." },
};
const tl = (k) => words(L)[k];

const kept = new Map(); // o escolhido de cada aba, enquanto a página está aberta

/**
 * @param {object} o
 * @param {string} o.id
 * @param {() => object} o.capture
 * @param {(snap: object) => void} o.restore  refaz a aba inteira
 * @param {() => void} o.before               guarda no desfazer
 * @param {() => void} o.rebuild              refaz o painel
 * @param {(p: any[]) => void} [o.wear]       veste um pronto de READY[id]
 * @param {{load: () => any[], save: (l: any[]) => void}} [o.box]  onde a aba já guardava os dela
 * @param {() => string} [o.suggest]          nome de um preset novo
 */
export function createMyPresets({ id, capture, restore, before, rebuild, wear, box, suggest }) {
  const key = `kata.presets.${id}`;
  const ready = (wear && READY[id]) || [];
  let list = [];
  let sel = kept.get(id) || '';
  // que preset valia em cada ponto do desfazer
  const trail = [];
  const shot = () => {
    try {
      return JSON.stringify(capture());
    } catch {
      return '';
    }
  };
  const pin = () => (trail.push([shot(), sel]), trail.length > 40 && trail.shift(), kept.set(id, sel));
  try {
    const v = box ? box.load() : JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(v)) list = v.filter((p) => p && typeof p.name === 'string' && p.snap && typeof p.snap === 'object');
  } catch {
    /* guardado estragado: começa vazio */
  }
  const store = (next) => {
    try {
      box ? box.save(next) : localStorage.setItem(key, JSON.stringify(next));
    } catch {
      showToast(tl('full'), { kind: 'error' });
      return false;
    }
    list = next;
    return true;
  };
  const at = (v) => (/^m:\d+$/.test(v) ? list[Number(v.slice(2))] : null);

  const own = () => list.map((p, i) => ({ value: `m:${i}`, label: p.name, pic: p.pic }));

  function apply(v) {
    const r = /^r:/.test(v) && ready.find(([k]) => `r:${k}` === v);
    if (r) {
      pin();
      before();
      wear(structuredClone(r));
      sel = v;
      pin();
      rebuild();
      return true;
    }
    const p = at(v);
    if (!p) return ((sel = ''), false);
    pin();
    before();
    restore(structuredClone(p.snap));
    sel = v;
    pin();
    rebuild();
    return true;
  }
  return {
    options: own,
    clear: () => (pin(), (sel = ''), kept.set(id, '')), // Sorte: já não é o preset escolhido
    mark: pin, // antes de desfazer: guarda o nome do que está na tela
    // desfez ou refez: o nome volta pro que valia ali
    sync() {
      const now = shot();
      const at = trail.findLast(([s]) => s === now);
      if (at) ((sel = at[1]), kept.set(id, sel));
    },
    snap: (v) => at(v)?.snap, // pra miniatura
    apply, // false: não é um dos meus
    get value() {
      return at(sel) ? sel : '';
    },
    // o nome de um guardado se troca ali mesmo
    nameField() {
      const p = at(sel);
      if (!p) return null;
      const f = document.createElement('input');
      f.type = 'text';
      f.className = 'preset-name-input st-preset-name';
      f.value = p.name;
      f.maxLength = 60;
      f.setAttribute('aria-label', tl('rename'));
      f.addEventListener('change', () => {
        const name = f.value.trim();
        if (!name || name === p.name) return (f.value = p.name);
        if (store(list.map((x) => (x === p ? { ...p, name } : x)))) rebuild();
      });
      f.addEventListener('keydown', (e) => e.key === 'Enter' && f.blur());
      return f;
    },
    // aba sem presets de fábrica: o menu só aparece quando há o que escolher
    select() {
      if (!list.length && !ready.length) return null;
      const now = at(sel) || ready.some(([k]) => `r:${k}` === sel) ? sel : '';
      const sets = (READY_GROUPS[id] || []).map(([p, e, ids]) => [pick([p, e]), ids.split(' ')]);
      const setOf = (k) => sets.findIndex(([, ids]) => ids.includes(k));
      const kata = [...ready].sort((a, b) => setOf(a[0]) - setOf(b[0])).map(([k, p, e]) => ({ value: `r:${k}`, label: pick([p, e]), group: sets[setOf(k)]?.[0] ?? (list.length ? tl('kata') : undefined) }));
      const mine = own().map((o) => (ready.length ? { ...o, group: tl('mine') } : o));
      return createPresetPicker({
        id,
        label: tl(ready.length ? 'any' : 'pick'),
        options: [...(now ? [] : [{ value: '', label: tl('none') }]), ...kata, ...mine],
        value: now,
        onChange: (v) => apply(v),
      });
    },
    saveButton: (alone = !ready.length) =>
      createButton({
        label: tl(alone && !list.length ? 'first' : 'save'),
        onClick: async () => {
          const pic = await thumbNow(); // em vetor, a miniatura leva um instante
          let n = list.length + 1;
          while (list.some((p) => p.name === tl('name').replace('{n}', n))) n++;
          const name = suggest?.(list) || tl('name').replace('{n}', n);
          if (!store([...list, { name, snap: capture(), pic }])) return;
          sel = `m:${list.length - 1}`;
          rebuild();
          // já com o nome na mão pra trocar (no celular o teclado taparia tudo)
          if (matchMedia('(hover: hover)').matches) document.querySelector('.mp-name input')?.select();
          showToast(tl('saved'), { kind: 'success' });
        },
      }),
    deleteButton: () =>
      at(sel)
        ? createButton({
            label: tl('del'),
            onClick: () => {
              if (!store(list.filter((p) => p !== at(sel)))) return;
              sel = '';
              rebuild();
            },
          })
        : null,
  };
}

