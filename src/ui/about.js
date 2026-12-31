// Rodapé do site: versão, quem fez e onde mandar sugestão. No computador é a
// linha de baixo; no celular fica no pé do menu de modos.
import { onLangChange, words, dateLang } from '../core/i18n.js';
import { installButton } from './install.js';
import { isDesktop } from '../core/desktop.js';
import { usesCookies, askCookies } from './cookies.js';
import { askGuide, guideLabel } from './guide.js';
import { langMenu } from './langMenu.js';
import { openSettings, settingsLabel } from './settings.js';
import { VERSION } from '../generated/version.js';

const MAIL = 'kenjilambert@gmail.com';
const L = {
  pt: { last: (d, h) => `Último ajuste em ${d} às ${h}`, when: (a, n) => `${n} mudanças desde ${a}`, by: 'Feito por Kenji Lambert', mail: 'Mandar sugestão ou crítica', subject: 'Kata: sugestão', what: 'O que é o Kata', priv: 'Privacidade', privPage: '/privacidade/', page: '/sobre/', app: 'Baixar pra Windows e Mac', opening: 'Ver a abertura', use: 'Uso contado sem cookies e sem identificar você' },
  en: { last: (d, h) => `Last update ${d} at ${h}`, when: (a, n) => `${n} changes since ${a}`, by: 'Made by Kenji Lambert', mail: 'Send a suggestion', subject: 'Kata: suggestion', what: 'What is Kata', priv: 'Privacy', privPage: '/en/privacy/', page: '/en/', app: 'Download for Windows and Mac', opening: 'See the opening', use: 'Usage counted without cookies or identifying you' },
};
const tl = (k) => words(L)[k];
const lang = () => dateLang();
const day = (date, o) => date.toLocaleDateString(lang(), o);

const svg = (d) => `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${d}"/></svg>`;
const ICON = {
  what: svg('M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0ZM6.7 3h2.6v2.6H6.7ZM6.7 7h2.6v6H6.7Z'),
  guide: svg('M1 0h3v1h11l-3 4 3 4H4v7H1Z'),
  opening: svg('M2 0 15 8 2 16Z'),
  set: svg('M0 2h7V0h4v2h5v3h-5v2H7V5H0ZM0 11h3V9h4v2h9v3H7v2H3v-2H0Z'),
  install: svg('M6.5 0h3v5H14l-6 6.5L2 5h4.5ZM1 13h14v3H1Z'),
  mail: svg('M0 2h16L8 8.6ZM0 4.6l8 6.6 8-6.6V14H0Z'),
};
// ícone na frente, sem mexer em quem escreve o texto do botão
const row = (el, icon, tone = '') => {
  const li = document.createElement('div');
  li.className = `foot-row ${tone}`;
  li.innerHTML = icon;
  li.append(el);
  return li;
};
const group = (cls, ...items) => {
  const g = document.createElement('div');
  g.className = cls;
  g.append(...items);
  return g;
};

function build(cls, onOpening, onCookies, onGuide, onSettings) {
  const box = document.createElement('footer');
  box.className = cls;
  // a versão leva pro que mudou; no programa é só texto
  const version = document.createElement(isDesktop ? 'span' : 'a');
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
  const app = document.createElement('a');
  app.className = 'foot-app';
  app.hidden = isDesktop; // quem está no programa já baixou
  const priv = document.createElement('a');
  const by = document.createElement('a');
  by.className = 'foot-by';
  opening.className = 'foot-opening';
  by.href = 'https://kenjilambert.com';
  by.target = '_blank';
  by.rel = 'noopener';
  const mail = document.createElement('a');
  mail.className = 'foot-mail';
  const paint = () => {
    version.textContent = `alpha v0.${VERSION.n}`;
    // outra aba do navegador: ninguém perde o trabalho por curiosidade
    if (!isDesktop) Object.assign(version, { href: `${tl('page')}#novidades`, target: '_blank', rel: 'noopener' });
    last.textContent = tl('last')(day(at, { day: 'numeric', month: 'short', year: 'numeric' }), at.toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' }));
    when.textContent = tl('when')(day(new Date(`${VERSION.since}T12:00:00`), { month: 'long', year: 'numeric' }), VERSION.n);
    use.textContent = usesCookies ? 'Cookies' : tl('use');
    opening.textContent = tl('opening');
    what.textContent = tl('what');
    what.href = tl('page');
    app.textContent = tl('app');
    app.href = `${tl('page')}#baixar`;
    priv.textContent = tl('priv');
    priv.href = tl('privPage');
    by.textContent = tl('by');
    mail.textContent = tl('mail');
    mail.href = `mailto:${MAIL}?subject=${encodeURIComponent(tl('subject'))}`;
  };
  paint();
  onLangChange(paint);
  const install = installButton();
  if (onGuide) {
    // menu do celular: ajuda, recado e, por último, a letra miúda
    const guide = document.createElement('button');
    guide.type = 'button';
    guide.addEventListener('click', onGuide);
    const set = document.createElement('button');
    set.type = 'button';
    set.addEventListener('click', onSettings);
    const name = () => ((guide.textContent = guideLabel()), (set.textContent = settingsLabel()));
    name();
    onLangChange(name);
    box.append(
      group('foot-help', row(set, ICON.set, 'is-blue'), row(what, ICON.what, 'is-blue'), row(guide, ICON.guide, 'is-red'), row(opening, ICON.opening, 'is-red'), row(install, ICON.install, 'is-blue')),
      row(mail, ICON.mail, 'is-mail'),
      group('foot-fine', version, by, last, group('foot-legal', priv, use)),
    );
    return box;
  }
  // no computador o convite é o programa; em tablet, o atalho na tela de início
  const touch = matchMedia('(pointer: coarse)').matches;
  box.append(langMenu(), version, last, when, ...(touch ? [install] : []), by, mail); // o resto mora no menu do Kata (ui/mainMenu.js)
  return box;
}

export function mountAbout(panel, openOpening, closeMenu) {
  document.body.append(build('site-foot', openOpening, askCookies));
  panel?.append(build('mode-about', () => (closeMenu(), openOpening()), () => (closeMenu(), askCookies()), () => (closeMenu(), askGuide()), () => (closeMenu(), openSettings())));
}
