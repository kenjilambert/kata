// Studio sempre à vista no celular: um botão fixo no canto de baixo, ao alcance
// do dedão, em qualquer aba. Também abre, grande, o menu de modos; no pé dele
// ficam a Galeria e o idioma, que se usam bem menos.
import { t, getLang, onLangChange } from '../core/i18n.js';
import { openTab } from '../core/gallery.js';
import { openAccount, dressAccountButton, PERSON } from './accountSheet.js';
import { openFind, findLabel } from './command.js';

const L = {
  pt: { studio: 'Studio', gallery: 'Galeria' },
  en: { studio: 'Studio', gallery: 'Gallery' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const SAVED = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/></svg>';

const FIND = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5 5 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"/></svg>';

const make = (cls, icon, onClick) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  const ico = document.createElement('i');
  ico.className = 'pin-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.innerHTML = icon;
  b.append(ico, document.createElement('span'));
  b.addEventListener('click', onClick);
  return b;
};

function studioButton(cls, logo, done) {
  const b = make(`${cls} is-studio`, logo, () => (done?.(), openTab('studio')));
  const line = document.createElement('span');
  line.className = 'mode-tile-line';
  const name = () => {
    b.lastChild.textContent = tl('studio');
    line.textContent = t('line_studio');
    if (cls === 'mode-big') b.lastChild.append(line);
  };
  name();
  onLangChange(name);
  return b;
}

/** O botão fixo. Quem mostra e esconde é o CSS (só no celular). */
export function mountPins(logo) {
  const box = document.createElement('div');
  box.className = 'phone-pins';
  box.append(studioButton('pin', logo));
  document.body.append(box);
}

/** Topo e pé do menu de modos no celular. */
export function dressModePanel(panel, logo, close) {
  const head = document.createElement('div');
  head.className = 'mode-head';
  head.append(studioButton('mode-big', logo, close));
  const foot = document.createElement('div');
  foot.className = 'mode-foot';
  const gallery = make('mode-small is-gallery', SAVED, () => (close(), openTab('gallery')));
  const conta = make('mode-small is-account', PERSON, () => (close(), openAccount()));
  dressAccountButton(conta, true);
  // a busca divide a primeira fileira com o Studio
  const find = make('mode-find', FIND, () => (close(), openFind()));
  head.append(find);
  const langs = document.createElement('div');
  langs.className = 'mode-langs';
  for (const id of ['pt', 'en']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.lang = id;
    b.textContent = id.toUpperCase();
    b.setAttribute('aria-label', id === 'pt' ? 'Português' : 'English');
    b.addEventListener('click', () => document.querySelector(`.lang-button[lang^="${id}"]`)?.click());
    langs.append(b);
  }
  const paint = () => {
    gallery.lastChild.textContent = tl('gallery');
    find.lastChild.textContent = findLabel();
    for (const b of langs.children) b.setAttribute('aria-pressed', String(b.dataset.lang === (getLang() === 'en' ? 'en' : 'pt')));
  };
  paint();
  onLangChange(paint);
  foot.append(gallery, conta, langs);
  panel.prepend(head);
  panel.append(foot);
}
