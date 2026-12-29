// Google Analytics, só depois do sim. Sem resposta ou com não, nada do Google
// carrega. A medição sem cookie (core/usage.js) não depende disto.
import { langNow, onLangChange } from '../core/i18n.js';
import { onTrack } from '../core/usage.js';
import { DUR, EASE, play, leave } from './motion.js';

const GA_ID = 'G-KG2D9V5CCL'; // propriedade "Kata" no Google Analytics; vazio desliga tudo
const KEY = 'kata-cookies';
const L = {
  pt: { text: 'Este site usa cookies do Google Analytics pra entender como o Kata é usado e melhorar.', yes: 'Aceitar cookies', no: 'Recusar', label: 'Cookies' },
  ja: { text: 'Kataの使われ方を知って改善するため、Google アナリティクスのCookieを使います。', yes: 'Cookieを許可', no: '拒否', label: 'Cookie' },
  en: { text: 'This site uses Google Analytics cookies to understand how Kata is used and make it better.', yes: 'Accept cookies', no: 'Decline', label: 'Cookies' },
};
// as páginas de texto têm língua fixa: /en/… em inglês, /ja/… em japonês, as outras em português
const fixed = location.pathname.startsWith('/ja/') ? 'ja' : location.pathname.startsWith('/en/') ? 'en' : location.pathname.length > 1 ? 'pt' : '';
const tl = (k) => (L[fixed || langNow()] || L.pt)[k];
const id = window.KATA_GA || GA_ID;
const quiet = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || location.pathname.startsWith('/embed');
export const usesCookies = !!id && !quiet;
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return 'nao'; // sem onde anotar, perguntaria toda vez
  }
};

function gtag() {
  window.dataLayer.push(arguments);
}
let on = false;
function start() {
  window[`ga-disable-${id}`] = false;
  if (on) return;
  on = true;
  window.dataLayer = window.dataLayer || [];
  gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  gtag('js', new Date());
  // o endereço vai sem o # (é lá que mora a arte de quem recebeu um link)
  gtag('config', id, { page_location: location.origin + location.pathname, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(s);
  onTrack((kind, value) => read() === 'sim' && !['erro', 'tempo'].includes(kind) && gtag('event', kind, { valor: value }));
}
function stop() {
  window[`ga-disable-${id}`] = true;
  for (const c of document.cookie.split('; ')) {
    const name = c.split('=')[0];
    if (!name.startsWith('_ga')) continue;
    for (const d of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.split('.').slice(-2).join('.')]) document.cookie = `${name}=; path=/; max-age=0${d}`;
  }
}

let card = null;
export function askCookies() {
  if (card || !usesCookies) return;
  card = document.createElement('section');
  card.className = 'cookie-card';
  card.setAttribute('role', 'region');
  const text = document.createElement('p');
  const row = document.createElement('div');
  const btn = (answer) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = answer === 'sim' ? 'guide-btn is-yes' : 'guide-btn';
    b.addEventListener('click', () => {
      try {
        localStorage.setItem(KEY, answer);
      } catch {
        /* vale só nesta visita */
      }
      if (answer === 'sim') start();
      else stop();
      const el = card;
      card = null;
      off();
      leave(el, el, () => (el.remove(), dispatchEvent(new Event('resize'))));
    });
    return b;
  };
  const no = btn('nao');
  const yes = btn('sim');
  row.append(no, yes);
  card.append(text, row);
  const paint = () => {
    card.setAttribute('aria-label', tl('label'));
    text.textContent = tl('text');
    no.textContent = tl('no');
    yes.textContent = tl('yes');
  };
  const off = onLangChange(paint);
  paint();
  document.body.append(card);
  dispatchEvent(new Event('resize')); // a página abriu espaço pro aviso: a arte se mede de novo
  play(card, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: DUR.slow, easing: EASE.out });
}

export function initCookies() {
  if (!usesCookies) return;
  if (read() === 'sim') return start();
  if (read()) return;
  // só depois da abertura e do tutorial: uma coisa de cada vez
  let calm = 0;
  // e nunca no meio de um gesto: espera a pessoa parar uns segundos
  let last = 0;
  const touched = (e) => (e.type !== 'pointermove' || e.buttons) && (last = performance.now());
  const signs = ['pointerdown', 'pointermove', 'keydown', 'wheel'];
  signs.forEach((n) => addEventListener(n, touched, { capture: true, passive: true }));
  const wait = setInterval(() => {
    if (document.hidden) return;
    calm = document.querySelector('.opening, .guide-card, dialog[open], .mode-panel:not([hidden]), .is-noding, .is-busy') || performance.now() - last < 4000 ? 0 : calm + 1;
    if (calm < 6) return;
    clearInterval(wait);
    signs.forEach((n) => removeEventListener(n, touched, { capture: true }));
    askCookies();
  }, 1000);
}
