import { getLang, words } from '../../core/i18n.js';
import { revealBody } from '../holdPlace.js';

const L = {
  pt: { randomize: 'Sortear esta seção', short: 'Sortear', use: 'Usar' },
  en: { randomize: 'Shuffle this section', short: 'Shuffle', use: 'Use' },
};
const tl = (k) => words(L)[k];

const SHUFFLE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>';

// O painel se refaz a cada escolha, e a seção em uso fechava na cara da pessoa. O que
// ela abriu continua aberto; o que ela fechou, também, até a aba pedir outra coisa.
const hands = new Map();
const nameOf = (id, title) => `${document.querySelector('[id^=module-tab-][aria-selected=true]')?.id || ''}|${id || title}`;

// id único pro aria-controls do botão que abre/fecha
let seq = 0;

// `lead`: o primeiro elemento é a chave que liga a seção inteira. Ela sobe pro
// título, e desligada a seção é uma linha só.

export function createSection(title, elements, { collapsed = false, onToggleCollapse, onRandomize, id, lead = false } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'control-section';
  // id estável usado no mobile pra montar a aba de categorias (ver
  // .gi-mobile-category-tabs em style.css e grid-icons/index.js) — sem
  // isso o CSS não teria como mostrar só a seção da aba ativa.
  if (id) wrap.dataset.sectionId = id;

  const header = document.createElement('div');
  header.className = 'control-section-header';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'control-section-toggle';

  const chevron = document.createElement('span');
  chevron.className = 'control-section-chevron';

  const heading = document.createElement('h2');
  heading.className = 'control-section-title';
  heading.textContent = title;

  toggleBtn.appendChild(chevron);
  toggleBtn.appendChild(heading);
  header.appendChild(toggleBtn);

  if (onRandomize) {
    const randomizeBtn = document.createElement('button');
    randomizeBtn.type = 'button';
    randomizeBtn.className = 'control-section-randomize';
    randomizeBtn.title = tl('randomize');
    randomizeBtn.setAttribute('aria-label', tl('randomize'));
    randomizeBtn.innerHTML = SHUFFLE + `<span>${tl('short')}</span>`;
    randomizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRandomize();
    });
    header.appendChild(randomizeBtn);
  }

  const lever = lead ? elements[0]?.querySelector('.toggle-switch') : null;
  if (lever) {
    lever.setAttribute('aria-label', title);
    header.appendChild(lever);
    wrap.classList.add('has-lead');
    elements = elements.slice(1);
  }
  const isOff = () => !!lever && !lever.classList.contains('on');

  const body = document.createElement('div');
  body.className = 'control-section-body';
  body.id = `control-section-body-${++seq}`;
  toggleBtn.setAttribute('aria-controls', body.id);
  // conteúdo de verdade fica num wrapper à parte (.control-section-body-
  // inner) — é ele que corta (overflow:hidden) enquanto .control-section-
  // body anima a "altura automática" via grid-template-rows (ver
  // style.css); sem esse wrapper o grid não tem uma única linha pra
  // encolher, só os filhos soltos.
  const bodyInner = document.createElement('div');
  bodyInner.className = 'control-section-body-inner';
  elements.forEach((el) => bodyInner.appendChild(el));
  // rótulo igual ao título da seção (Tema, Tema): fica só pro leitor de tela
  const twin = elements[0]?.querySelector?.('.control-label');
  if (twin?.textContent.trim() === title) {
    // numa chave o nome precisa ficar: sozinha ela não diz o que liga
    const sw = elements[0].querySelector('.toggle-switch');
    if (sw) sw.setAttribute('aria-label', (twin.textContent = getLang() === 'ja' ? `${title}を使う` : `${tl('use')} ${title.toLowerCase()}`));
    else twin.classList.add('visually-hidden');
  }
  body.appendChild(bodyInner);

  wrap.appendChild(header);
  wrap.appendChild(body);

  const key = nameOf(id, title);
  const hand = hands.get(key);
  if (hand && !(hand.shut && hand.def !== collapsed)) collapsed = hand.shut;
  const def = hand?.def ?? collapsed;
  let isCollapsed = collapsed;
  // mexer dentro dela também é estar com ela aberta
  body.addEventListener('pointerdown', () => !isCollapsed && hands.set(key, { shut: false, def }), true);
  // o que continua valendo com a chave desligada (apagar a pintura, um aviso) sai do corpo
  const kept = elements.filter((el) => el?.dataset && 'keep' in el.dataset);
  const aside = Object.assign(document.createElement('div'), { className: 'control-section-aside' });
  if (lever && kept.length) wrap.append(aside);
  function applyCollapsed() {
    // era body.style.display = 'none'/'' — some/aparece na hora, sem
    // transição nenhuma. A classe sozinha já basta agora: quem "esconde"
    // de verdade é o CSS (grid-template-rows 0fr + overflow:hidden no
    // wrapper interno), com uma animação suave em vez de um corte seco.
    const shut = isCollapsed || isOff();
    wrap.classList.toggle('is-off', isOff());
    wrap.classList.toggle('collapsed', shut);
    // fechada, só some na tela: inert tira os controles do Tab e do leitor
    bodyInner.inert = shut;
    if (lever && kept.length) (isOff() ? aside : bodyInner).append(...kept);
    toggleBtn.setAttribute('aria-expanded', String(!shut));
  }
  applyCollapsed();

  // o módulo muda o estado primeiro; quase todos refazem o painel em seguida
  lever?.addEventListener('click', () => ((isCollapsed = false), applyCollapsed()));
  toggleBtn.addEventListener('click', () => {
    // no celular a seção não fecha: a linha toda é a chave. Fechar ali deixava os
    // ajustes à vista e sem responder
    if (isOff() || (lever && matchMedia('(max-width: 768px)').matches)) return lever.click();
    isCollapsed = !isCollapsed;
    applyCollapsed();
    hands.set(key, { shut: isCollapsed, def });
    if (onToggleCollapse) onToggleCollapse(isCollapsed);
    if (!isCollapsed) revealBody(wrap);
  });

  return wrap;
}
