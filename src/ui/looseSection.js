// "Peças soltas" no painel: a mesma parte no Azulejo e no Mosaico.
import { createSwitchList } from './switchList.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { getLang, words, say } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { LOOSE, looseOn, looseValue } from '../core/loose.js';

const WORDS = {
  pt: { title: 'Peças soltas', mix: 'Outra mistura', clear: 'Juntar tudo de novo' },
  en: { title: 'Loose pieces', mix: 'Another mix', clear: 'Put it back together' },
};
// tamanho, giro, achatar e crescer se acertam pros dois lados: não são de ligar
const PLAIN = ['size', 'turn', 'flat', 'grow'];
const RANDOM = ['vary', 'tilt', 'slip', 'hole'];

export function createLooseSection({ changed, rebuild, options = {} }) {
  const w = words(WORDS);
  const en = getLang() === 'en' ? 1 : 0;
  const get = (k) => looseValue(patternState.loose, k);
  const put = (patch) => (patternState.loose = { ...patternState.loose, ...patch });
  const mix = createButton({ label: w.mix, onClick: () => (put({ mix: 1 + Math.floor(Math.random() * 999) }), changed()) }).el;
  const clear = createButton({ label: w.clear, onClick: () => ((patternState.loose = {}), changed(), rebuild()) }).el;
  const list = createSwitchList({
    id: 'loose',
    defs: LOOSE.map(([k, pt, eng, def, min, max, unit, [lo, hi]]) => ({
      k, label: say(en ? eng : pt), def, min, max, unit, start: Math.round((lo + hi) / 2),
      plain: PLAIN.includes(k), kid: k === 'waves' || k === 'aim', look: ['turn', 'aim'].includes(k) ? 'dial' : '',
    })),
    get,
    put: (k, v) => put({ [k]: v }),
    // a onda só se acerta com alguma onda ligada
    needs: (k) => !['waves', 'aim'].includes(k) || get('wave') > 0 || get('curl') > 0,
    changed: () => (sync(), changed()),
  });
  const sync = () => {
    list.sync();
    mix.hidden = !RANDOM.some((k) => get(k) > 0);
    clear.hidden = !looseOn(patternState.loose);
  };
  sync();
  const order = ['size', 'vary', 'turn', 'tilt', 'flat', 'grow', 'slip', 'hole', 'wave', 'curl', 'waves', 'aim'];
  return createSection(w.title, [...order.map((k) => list.rows[k]), mix, clear], { ...options, id: 'loose' });
}
