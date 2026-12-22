// Studio e Câmera sempre à vista no celular: dois botões fixos no canto de
// baixo, ao alcance do dedão, em qualquer aba. Os mesmos dois abrem o menu de
// modos; no pé dele ficam a Galeria e o idioma, que se usam bem menos.
import { getLang, onLangChange } from '../core/i18n.js';
import { openTab } from '../core/gallery.js';
import { PHONE_ICON } from './phone.js';

const L = {
  pt: { studio: 'Studio', camera: 'Câmera', gallery: 'Galeria', useCamera: 'Abrir a câmera no Studio' },
  en: { studio: 'Studio', camera: 'Camera', gallery: 'Gallery', useCamera: 'Open the camera in Studio' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const SAVED = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/></svg>';

// outra aba pediu a câmera: o Studio pega o recado quando termina de montar
let asked = false;
export function askCamera() {
  asked = true;
  window.dispatchEvent(new Event('kata:camera')); // o Studio já aberto atende na hora
  if (asked) openTab('studio');
}
export function takeCamera() {
  const was = asked;
  asked = false;
  return was;
}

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

function pair(cls, logo, done) {
  const studio = make(`${cls} is-studio`, logo, () => (done?.(), openTab('studio')));
  const cam = make(`${cls} is-cam`, PHONE_ICON.cam, () => (done?.(), askCamera()));
  const name = () => {
    studio.lastChild.textContent = tl('studio');
    cam.lastChild.textContent = tl('camera');
    cam.setAttribute('aria-label', tl('useCamera'));
  };
  name();
  onLangChange(name);
  return [studio, cam];
}

/** Os dois botões fixos. Quem mostra e esconde é o CSS (só no celular). */
export function mountPins(logo) {
  const box = document.createElement('div');
  box.className = 'phone-pins';
  box.append(...pair('pin', logo));
  document.body.append(box);
}

/** Topo e pé do menu de modos no celular. */
export function dressModePanel(panel, logo, close) {
  const head = document.createElement('div');
  head.className = 'mode-head';
  head.append(...pair('mode-big', logo, close));
  const foot = document.createElement('div');
  foot.className = 'mode-foot';
  const gallery = make('mode-small', SAVED, () => (close(), openTab('gallery')));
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
    for (const b of langs.children) b.setAttribute('aria-pressed', String(b.dataset.lang === (getLang() === 'en' ? 'en' : 'pt')));
  };
  paint();
  onLangChange(paint);
  foot.append(gallery, langs);
  panel.prepend(head);
  panel.append(foot);
}
