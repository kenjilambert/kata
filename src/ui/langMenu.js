// A língua do site, no canto de baixo à esquerda: a sigla de agora, e a lista
// abre pra cima. Os nomes por extenso moram em Configurações e no leitor de tela.
import { LANGS, langNow, setLang, onLangChange, words } from '../core/i18n.js';
import { anchorPanel } from './controls/popover.js';

const L = { pt: { lang: 'Idioma' }, en: { lang: 'Language' } };
export const CODES = { pt: 'PT', en: 'EN', ja: 'JP' };
const GLOBE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0ZM7 2.300V7H4.800C5 4.800 5.800 3.100 7 2.300ZM9 2.300C10.200 3.100 11 4.800 11.200 7H9ZM2.100 7A6 6 0 0 1 4 3.500 10 10 0 0 0 2.800 7ZM12 3.500A6 6 0 0 1 13.900 7H13.200A10 10 0 0 0 12 3.500ZM2.100 9H2.800A10 10 0 0 0 4 12.500 6 6 0 0 1 2.100 9ZM4.800 9H7V13.700C5.800 12.900 5 11.200 4.800 9ZM9 9H11.200C11 11.200 10.200 12.900 9 13.700ZM13.200 9H13.900A6 6 0 0 1 12 12.500 10 10 0 0 0 13.200 9Z"/></svg>';
const UP = '<svg class="foot-lang-up" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path fill="currentColor" d="M5 0 10 6H0Z"/></svg>';

export function langMenu() {
  const wrap = Object.assign(document.createElement('div'), { className: 'foot-lang' });
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'foot-lang-now' });
  b.setAttribute('aria-haspopup', 'listbox');
  const panel = Object.assign(document.createElement('div'), { className: 'foot-lang-list', hidden: true });
  panel.setAttribute('role', 'listbox');
  wrap.append(b, panel);
  let off = null;
  const shut = (focus) => {
    if (!off) return;
    off();
    off = null;
    panel.hidden = true;
    b.setAttribute('aria-expanded', 'false');
    if (focus) b.focus();
  };
  const paint = () => {
    const now = langNow();
    b.innerHTML = `${GLOBE}<span>${CODES[now]}</span>${UP}`;
    b.setAttribute('aria-label', `${words(L).lang}: ${LANGS.find(([id]) => id === now)[2]}`);
    b.setAttribute('aria-expanded', String(!!off));
    panel.setAttribute('aria-label', words(L).lang);
    panel.replaceChildren(...LANGS.map(([id, , name]) => {
      const o = Object.assign(document.createElement('button'), { type: 'button', textContent: CODES[id], className: id === now ? 'active' : '' });
      o.setAttribute('role', 'option');
      o.setAttribute('aria-label', name);
      o.setAttribute('aria-selected', String(id === now));
      o.lang = id === 'pt' ? 'pt-BR' : id;
      o.addEventListener('click', () => (shut(true), setLang(id)));
      return o;
    }));
  };
  b.addEventListener('click', (e) => {
    if (off) return shut(false);
    panel.hidden = false;
    off = anchorPanel({ trigger: b, panel, wrap, gap: 6, close: shut });
    b.setAttribute('aria-expanded', 'true');
    // aberto pelo teclado: já cai na língua de agora
    if (e.detail === 0) panel.querySelector('.active')?.focus();
  });
  paint();
  onLangChange(paint);
  return wrap;
}
