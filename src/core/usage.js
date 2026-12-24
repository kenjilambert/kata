// Medição anônima de uso: que abas e efeitos a pessoa usa, quanto tempo fica e
// o que quebra. Sem cookie, sem nada guardado no navegador dela, sem IP e sem
// imagem nem texto da arte. O código da visita é sorteado e morre com a página.
// Quem liga "não rastrear" no navegador não é contado.
// a arte embutida em outros sites não conta, nem os testes fora do navegador
const web = typeof document !== 'undefined';
const live = web && (location.hostname === 'kata.kenjilambert.com' || window.KATA_MEDIR) && !location.pathname.startsWith('/embed');
const off = !live || navigator.globalPrivacyControl || navigator.doNotTrack === '1';

const visit = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
const url = new URL(web ? location.href : 'http://x/');
const via = url.searchParams.get('via') || '';
// o endereço que a pessoa copiar depois não leva a etiqueta junto
if (via) {
  url.searchParams.delete('via');
  history.replaceState(history.state, '', url);
}
let from = '';
try {
  from = web && document.referrer ? new URL(document.referrer).hostname : '';
} catch {
  /* sem origem */
}
if (from === url.hostname) from = '';

let queue = [];
let tab = '';
let since = 0; // quando a aba atual ficou visível
let total = 0;
let errors = 0;
const now = () => performance.now() / 1000;

const listeners = [];
/** quem mais quer saber (o Analytics, se a pessoa deixou) */
export const onTrack = (fn) => listeners.push(fn);

export function track(kind, value = '') {
  for (const fn of listeners) fn(kind, String(value).slice(0, 100));
  if (off || total >= 400) return;
  if (kind === 'erro' && ++errors > 5) return;
  total++;
  queue.push([kind, String(value).slice(0, 100), Math.round(now())]);
}

function closeTime() {
  if (tab && since) track('tempo', `${tab}:${Math.round(now() - since)}`);
  since = 0;
}

export function trackTab(id) {
  closeTime();
  tab = id;
  since = document.visibilityState === 'hidden' ? 0 : now();
  track('aba', id);
}
export const currentTab = () => tab;

function send() {
  while (!off && queue.length) {
    const body = JSON.stringify({ s: visit, d: matchMedia('(max-width: 768px)').matches ? 'celular' : matchMedia('(pointer: coarse)').matches ? 'tablet' : 'computador', l: navigator.language, r: from, v: via, e: queue.splice(0, 60) });
    navigator.sendBeacon?.('/api/uso', body);
  }
}

if (!off) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      closeTime();
      send();
    } else since = now();
  });
  window.addEventListener('pagehide', () => (closeTime(), send()));
  // primeira remessa cedo (quem fecha rápido também conta), depois de minuto em minuto
  setTimeout(send, 8000);
  setInterval(send, 60000);
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('.dk-star, .pp-star, .foot-mail');
    // o botão do celular aperta o do painel por baixo: conta só um
    if (!el || el.matches('.pp-star')) return;
    if (el.matches('.foot-mail')) track('sugestao');
    else track('sorte', tab);
  }, true);
}
