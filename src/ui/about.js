// Rodapé do site: versão, quem fez e onde mandar sugestão. No computador é a
// linha de baixo; no celular fica no pé do menu de modos.
import { getLang, onLangChange } from '../core/i18n.js';
import { installButton } from './install.js';
import { usesCookies, askCookies } from './cookies.js';
import { VERSION } from '../generated/version.js';

const MAIL = 'kenjilambert@gmail.com';
const L = {
  pt: { last: (d, h) => `Último ajuste em ${d} às ${h}`, when: (a) => `${VERSION.n} mudanças desde ${a}`, by: 'Feito por Kenji Lambert', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão', what: 'O que é o Kata', priv: 'Privacidade', privPage: '/privacidade/', page: '/sobre/', opening: 'Ver a abertura', use: 'Uso contado sem cookies e sem identificar você' },
  en: { last: (d, h) => `Last update ${d} at ${h}`, when: (a) => `${VERSION.n} changes since ${a}`, by: 'Made by Kenji Lambert', mail: 'Send a suggestion', subject: 'Kata: suggestion', what: 'What is Kata', priv: 'Privacy', privPage: '/en/privacy/', page: '/en/', opening: 'See the opening', use: 'Usage counted without cookies or identifying you' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const lang = () => (getLang() === 'en' ? 'en-US' : 'pt-BR');
const day = (date, o) => date.toLocaleDateString(lang(), o);

function build(cls, onOpening, onCookies) {
  const box = document.createElement('footer');
  box.className = cls;
  const version = document.createElement('span');
  version.className = 'foot-version';
  // dia e hora no relógio de quem está vendo
  const last = document.createElement('time');
  last.className = 'foot-last';
  last.dateTime = VERSION.at;
  const at = new Date(VERSION.at);
  const when = document.createElement('span');
  when.className = 'foot-when';
  // com o Analytics ligado vira botão: a pessoa muda de ideia quando quiser
  const use = document.createElement(usesCookies ? 'button' : 'span');
  use.className = 'foot-use';
  if (usesCookies) {
    use.type = 'button';
    use.addEventListener('click', onCookies);
  }
  const opening = document.createElement('button');
  opening.type = 'button';
  opening.addEventListener('click', onOpening);
  const what = document.createElement('a');
  const priv = document.createElement('a');
  const by = document.createElement('a');
  by.href = 'https://kenjilambert.com';
  by.target = '_blank';
  by.rel = 'noopener';
  const mail = document.createElement('a');
  mail.className = 'foot-mail';
  const paint = () => {
    version.textContent = `alpha v0.${VERSION.n}`;
    last.textContent = tl('last')(day(at, { day: 'numeric', month: 'short', year: 'numeric' }), at.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }));
    when.textContent = tl('when')(day(new Date(`${VERSION.since}T12:00:00`), { month: 'long', year: 'numeric' }));
    use.textContent = usesCookies ? 'Cookies' : tl('use');
    opening.textContent = tl('opening');
    what.textContent = tl('what');
    what.href = tl('page');
    priv.textContent = tl('priv');
    priv.href = tl('privPage');
    by.textContent = tl('by');
    mail.textContent = tl('mail');
    mail.href = `mailto:${MAIL}?subject=${encodeURIComponent(tl('subject'))}`;
  };
  paint();
  onLangChange(paint);
  box.append(version, last, when, installButton(), opening, use, what, priv, by, mail);
  return box;
}

export function mountAbout(panel, openOpening, closeMenu) {
  document.body.append(build('site-foot', openOpening, askCookies));
  panel?.append(build('mode-about', () => (closeMenu(), openOpening()), () => (closeMenu(), askCookies())));
}
