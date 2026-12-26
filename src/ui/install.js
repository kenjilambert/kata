// Instalar o Kata como aplicativo. O botão só aparece onde dá: no Chrome, Edge
// e Android abre a janela do navegador; no iPhone, que não tem essa janela,
// diz onde fica a opção.
import { getLang, onLangChange } from '../core/i18n.js';
import { showToast } from './toast.js';

const L = {
  pt: { go: 'Instalar o Kata', ios: 'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.', done: 'Kata instalado' },
  en: { go: 'Install Kata', ios: 'In Safari, tap Share, then Add to Home Screen.', done: 'Kata installed' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const buttons = new Set();
let offer = null;
const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const paint = () => buttons.forEach((b) => ((b.textContent = tl('go')), (b.hidden = inApp() || !(offer || apple()))));

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  offer = e;
  paint();
});
window.addEventListener('appinstalled', () => {
  offer = null;
  paint();
  showToast(tl('done'), { kind: 'success' });
});
onLangChange(paint);

export function installButton() {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'foot-install';
  b.addEventListener('click', async () => {
    if (!offer) return showToast(tl('ios'), { duration: 7000 });
    const ask = offer;
    offer = null; // o navegador só deixa usar cada convite uma vez
    await ask.prompt();
    paint();
  });
  buttons.add(b);
  paint();
  return b;
}
