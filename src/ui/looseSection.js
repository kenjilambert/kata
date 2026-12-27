// "Peças soltas" no painel: a mesma parte no Azulejo e no Mosaico.
import { createSlider } from './controls/slider.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { getLang } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { LOOSE, looseOn, looseValue } from '../core/loose.js';

const WORDS = {
  pt: { title: 'Peças soltas', mix: 'Outra mistura', clear: 'Juntar tudo de novo' },
  en: { title: 'Loose pieces', mix: 'Another mix', clear: 'Put it back together' },
};
const RANDOM = ['vary', 'tilt', 'slip', 'hole'];

export function createLooseSection({ changed, rebuild, options = {} }) {
  const w = WORDS[getLang()] || WORDS.pt;
  const en = getLang() === 'en' ? 1 : 0;
  const get = (k) => looseValue(patternState.loose, k);
  const put = (patch) => (patternState.loose = { ...patternState.loose, ...patch });
  const rows = {};
  const mix = createButton({ label: w.mix, onClick: () => (put({ mix: 1 + Math.floor(Math.random() * 999) }), changed()) }).el;
  const clear = createButton({ label: w.clear, onClick: () => ((patternState.loose = {}), changed(), rebuild()) }).el;
  // cada ajuste só aparece quando faz alguma coisa
  const sync = () => {
    const waving = get('wave') > 0 || get('curl') > 0;
    rows.waves.hidden = rows.aim.hidden = !waving;
    mix.hidden = !RANDOM.some((k) => get(k) > 0);
    clear.hidden = !looseOn(patternState.loose);
  };
  for (const [k, ...rest] of LOOSE) {
    const [, , def, min, max, unit] = rest;
    rows[k] = createSlider({
      label: rest[en], min, max, step: 1, soft: max > 250, value: get(k), def, formatValue: (v) => `${v}${unit}`,
      onChange: (v) => (put({ [k]: v }), sync(), changed()),
    }).el;
  }
  sync();
  const order = ['size', 'vary', 'turn', 'tilt', 'slip', 'flat', 'grow', 'wave', 'curl', 'waves', 'aim', 'hole'];
  return createSection(w.title, [...order.map((k) => rows[k]), mix, clear], { ...options, id: 'loose' });
}
