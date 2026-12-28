// Os dois primeiros Tabs da página: pular o topo e cair direto nos controles
// ou na arte. Só aparecem pra quem navega pelo teclado.
import { getLang, onLangChange } from '../core/i18n.js';

const L = {
  pt: { panel: 'Ir pros controles', stage: 'Ir pra arte', panelName: 'Controles', stageName: 'Arte' },
  en: { panel: 'Skip to the controls', stage: 'Skip to the art', panelName: 'Controls', stageName: 'Artwork' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const STAGE = '#app :is(.mo-stage, .gi-stage)';
const find = {
  stage: () => document.querySelector(STAGE),
  // o painel é o irmão da arte com mais botões
  panel: () => {
    const near = [...(document.querySelector(STAGE)?.parentElement.children || [])].filter((e) => !e.matches(STAGE) && e.checkVisibility());
    return near.sort((a, b) => b.querySelectorAll('button').length - a.querySelectorAll('button').length)[0];
  },
};

export function initSkipLink() {
  const links = ['panel', 'stage'].map((k) => {
    const a = document.createElement('a');
    a.className = 'skip-link';
    a.href = '#app';
    a.addEventListener('click', (e) => {
      e.preventDefault(); // o # é do link da arte
      const to = find[k]() || document.getElementById('app');
      to.tabIndex = -1;
      if (to.id !== 'app') {
        to.setAttribute('role', 'region');
        to.setAttribute('aria-label', tl(`${k}Name`));
      }
      to.classList.add('skip-goal');
      to.focus();
    });
    return a;
  });
  const paint = () => links.forEach((a, i) => (a.textContent = tl(['panel', 'stage'][i])));
  paint();
  onLangChange(paint);
  document.body.prepend(...links);
}
