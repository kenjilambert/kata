// Configurações do Kata: uma janela só, que abre de qualquer aba. A página Geral
// é da interface; as outras são do Studio e valem lá mesmo com ele fechado.
import { words, langNow, setLang, LANGS, onLangChange, pick } from '../core/i18n.js';
import { UI, UI_DEF, UI_RANGES, setUi, resetUi } from '../core/uiPrefs.js';
import { createSegmented } from './controls/segmented.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { createSlider } from './controls/slider.js';
import { createSelect } from './controls/select.js';
import { createButton } from './controls/button.js';
import { usesCookies, askCookies } from './cookies.js';
import { openShortcuts } from './shortcuts.js';
import { showToast } from './toast.js';

const L = {
  pt: { title: 'Configurações', pf_kata: 'Geral', lang: 'Idioma', first: 'Abrir o Kata em', last: 'Onde eu parei', clear: 'Transparência dos menus', blur: 'Blur dos menus', cursor: 'Cursor do Kata', moves: 'Animações dos menus', keys: 'Atalhos do teclado', fail: 'Não deu pra abrir as configurações. Confira a internet e tente de novo.' },
  en: { title: 'Settings', pf_kata: 'General', lang: 'Language', first: 'Open Kata in', last: 'Where I left off', clear: 'Menu transparency', blur: 'Menu blur', cursor: 'Kata cursor', moves: 'Menu animations', keys: 'Keyboard shortcuts', fail: 'Couldn’t open the settings. Check your connection and try again.' },
};
const tl = (k) => words(L)[k];
export const settingsLabel = () => tl('title');
export const SETTINGS_PAGES = ['kata', 'size', 'guides', 'hand', 'fx', 'midi'];

let modes = () => [];
let live = null; // o Studio aberto empresta as configurações dele, que mudam na hora
export function lendSettings(studio) {
  live = studio;
  return () => live === studio && (live = null);
}

const bar = (k, unit) => createSlider({ label: tl(k), min: UI_RANGES[k][0], max: UI_RANGES[k][1], step: 1, value: UI[k], def: UI_DEF[k], formatValue: (v) => `${v}${unit}`, onChange: (v) => setUi(k, v) }).el;
const on = (k) => createToggleSwitch({ label: tl(k), value: UI[k], onChange: (v) => setUi(k, v) }).el;
export const general = {
  title: () => tl('title'),
  name: () => tl('pf_kata'),
  reset: resetUi,
  rows: (d) => [
    createSegmented({ label: tl('lang'), options: LANGS.map(([value, , label]) => ({ value, label })), value: langNow(), onChange: setLang }).el,
    createSelect({ label: tl('first'), options: [{ value: 'last', label: tl('last') }, ...modes().map((m) => ({ value: m.id, label: m.name }))], value: UI.first, onChange: (v) => setUi('first', v) }).el,
    bar('clear', '%'), bar('blur', ' px'),
    ...(matchMedia('(pointer: fine)').matches ? [on('cursor')] : []), on('moves'),
    ...(matchMedia('(pointer: fine)').matches ? [createButton({ label: tl('keys'), onClick: () => (d.close(), openShortcuts()) }).el] : []),
    ...(usesCookies ? [createButton({ label: 'Cookies', onClick: () => (d.close(), askCookies()) }).el] : []),
  ],
};

/** Os nomes das páginas, pro menu do Kata. */
export async function settingsPages() {
  const { CANVAS_WORDS } = await import('../modules/studio/words-canvas.js');
  return SETTINGS_PAGES.map((id) => ({ id, name: id === 'kata' ? tl('pf_kata') : words(CANVAS_WORDS)['pf_' + id] }));
}

async function away() {
  const [{ createPrefs }, { CANVAS_WORDS }, { createMidi }] = await Promise.all([import('../modules/studio/prefs.js'), import('../modules/studio/words-canvas.js'), import('../modules/studio/midi.js')]);
  const prefs = createPrefs(undefined, () => {});
  return {
    prefs,
    tl: (k) => words(CANVAS_WORDS)[k] ?? k,
    midi: createMidi({ root: document.createElement('div'), P: prefs.P, say() {}, done() {} }),
    keysList: openShortcuts,
    // a lista de efeitos é grande: só desce quando a página dela abre
    effects: async () => {
      const { EFFECTS, GROUPS } = await import('../modules/studio/effects.js');
      return GROUPS.flatMap(([g, ...name]) => EFFECTS.filter((x) => x.g === g).map((x) => ({ value: x.id, label: pick(x.n), group: pick(name) })));
    },
  };
}

export async function openSettings(page = 'kata') {
  try {
    const [{ openPrefs }, studio] = await Promise.all([import('../modules/studio/prefsPanel.js'), live ? live() : away()]);
    openPrefs({ ...studio, general, page, onLang: onLangChange });
  } catch (err) {
    console.error(err);
    showToast(tl('fail'), { kind: 'error' });
  }
}

export function initSettings(list) {
  modes = list;
  window.addEventListener('keydown', (e) => {
    if (e.key !== ',' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.defaultPrevented) return;
    e.preventDefault();
    if (!document.querySelector('dialog[open], .draw-overlay, [role=dialog][aria-modal=true]')) openSettings();
  });
}
