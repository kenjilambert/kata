// "Salvar os meus presets" pras abas que não tinham: guarda a receita inteira
// (a mesma do desfazer) neste navegador.
import { getLang } from '../core/i18n.js';
import { createSelect } from './controls/select.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';

const L = {
  pt: { pick: 'Meus presets', none: 'Escolher', save: 'Salvar', first: 'Salvar preset', del: 'Apagar', name: 'Meu preset {n}', saved: 'Preset salvo', full: 'Não coube. Apaga um preset antigo.' },
  en: { pick: 'My presets', none: 'Choose', save: 'Save', first: 'Save preset', del: 'Delete', name: 'My preset {n}', saved: 'Preset saved', full: "It didn't fit. Delete an old preset." },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

/**
 * @param {object} o
 * @param {string} o.id
 * @param {() => object} o.capture
 * @param {(snap: object) => void} o.restore  refaz a aba inteira
 * @param {() => void} o.before               guarda no desfazer
 * @param {() => void} o.rebuild              refaz o painel
 */
export function createMyPresets({ id, capture, restore, before, rebuild }) {
  const key = `kata.presets.${id}`;
  let list = [];
  let sel = '';
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(v)) list = v.filter((p) => p && typeof p.name === 'string' && p.snap && typeof p.snap === 'object');
  } catch {
    /* guardado estragado: começa vazio */
  }
  const store = (next) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      showToast(tl('full'), { kind: 'error' });
      return false;
    }
    list = next;
    return true;
  };
  const at = (v) => (/^m:\d+$/.test(v) ? list[Number(v.slice(2))] : null);

  function apply(v) {
    const p = at(v);
    if (!p) return ((sel = ''), false);
    before();
    restore(structuredClone(p.snap));
    sel = v;
    rebuild();
    return true;
  }
  return {
    options: () => list.map((p, i) => ({ value: `m:${i}`, label: p.name })),
    clear: () => (sel = ''), // Sorte, Voltar: já não é o preset escolhido
    apply, // false: não é um dos meus
    get value() {
      return at(sel) ? sel : '';
    },
    // tab sem presets de fábrica: o menu só aparece quando há o que escolher
    select: () => (list.length ? createSelect({ label: tl('pick'), options: [{ value: '', label: tl('none') }, ...list.map((p, i) => ({ value: `m:${i}`, label: p.name }))], value: at(sel) ? sel : '', onChange: (v) => apply(v) || rebuild() }) : null),
    saveButton: (alone = true) =>
      createButton({
        label: tl(alone && !list.length ? 'first' : 'save'),
        onClick: () => {
          let n = list.length + 1;
          while (list.some((p) => p.name === tl('name').replace('{n}', n))) n++;
          if (!store([...list, { name: tl('name').replace('{n}', n), snap: capture() }])) return;
          sel = `m:${list.length - 1}`;
          rebuild();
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

