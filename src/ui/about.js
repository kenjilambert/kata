// Rodapé do site: versão, quem fez e onde mandar sugestão. No computador é a
// linha de baixo; no celular fica no pé do menu de modos.
import { getLang, onLangChange } from '../core/i18n.js';
import { VERSION } from '../generated/version.js';

const MAIL = 'kenjilambert@gmail.com';
const L = {
  pt: { version: (n) => `Versão ${n}`, when: (a, b) => `${VERSION.n} mudanças desde ${a}. Última em ${b}.`, by: 'Feito por Kenji Lambert', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão', opening: 'Ver a abertura' },
  en: { version: (n) => `Version ${n}`, when: (a, b) => `${VERSION.n} changes since ${a}. Last one on ${b}.`, by: 'Made by Kenji Lambert', mail: 'Send a suggestion', subject: 'Kata: suggestion', opening: 'See the opening' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const day = (iso, o) => new Date(`${iso}T12:00:00`).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'pt-BR', o);

function build(cls, onOpening) {
  const box = document.createElement('footer');
  box.className = cls;
  const version = document.createElement('span');
  version.className = 'foot-version';
  const when = document.createElement('span');
  when.className = 'foot-when';
  const opening = document.createElement('button');
  opening.type = 'button';
  opening.addEventListener('click', onOpening);
  const by = document.createElement('a');
  by.href = 'https://kenjilambert.com';
  by.target = '_blank';
  by.rel = 'noopener';
  const mail = document.createElement('a');
  mail.className = 'foot-mail';
  const paint = () => {
    version.textContent = tl('version')(VERSION.n);
    when.textContent = tl('when')(day(VERSION.since, { month: 'long', year: 'numeric' }), day(VERSION.date, { day: 'numeric', month: 'long' }));
    opening.textContent = tl('opening');
    by.textContent = tl('by');
    mail.textContent = tl('mail');
    mail.href = `mailto:${MAIL}?subject=${encodeURIComponent(tl('subject'))}`;
  };
  paint();
  onLangChange(paint);
  box.append(version, when, opening, by, mail);
  return box;
}

export function mountAbout(panel, openOpening, closeMenu) {
  document.body.append(build('site-foot', openOpening));
  panel?.append(build('mode-about', () => (closeMenu(), openOpening())));
}
