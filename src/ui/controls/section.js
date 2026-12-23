import { getLang } from '../../core/i18n.js';
import { revealBody } from '../holdPlace.js';

const L = {
  pt: { randomize: 'Sortear esta seção' },
  en: { randomize: 'Shuffle this section' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

// id único pro aria-controls do botão que abre/fecha
let seq = 0;

export function createSection(title, elements, { collapsed = false, onToggleCollapse, onRandomize, id } = {}) {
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
  chevron.textContent = '▾';

  const heading = document.createElement('h3');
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
    randomizeBtn.textContent = '⇄';
    randomizeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRandomize();
    });
    header.appendChild(randomizeBtn);
  }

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
  if (twin?.textContent.trim() === title) twin.classList.add('visually-hidden');
  body.appendChild(bodyInner);

  wrap.appendChild(header);
  wrap.appendChild(body);

  let isCollapsed = collapsed;
  function applyCollapsed() {
    // era body.style.display = 'none'/'' — some/aparece na hora, sem
    // transição nenhuma. A classe sozinha já basta agora: quem "esconde"
    // de verdade é o CSS (grid-template-rows 0fr + overflow:hidden no
    // wrapper interno), com uma animação suave em vez de um corte seco.
    wrap.classList.toggle('collapsed', isCollapsed);
    // fechada, só some na tela: inert tira os controles do Tab e do leitor
    bodyInner.inert = isCollapsed;
    toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
  }
  applyCollapsed();

  toggleBtn.addEventListener('click', () => {
    isCollapsed = !isCollapsed;
    applyCollapsed();
    if (onToggleCollapse) onToggleCollapse(isCollapsed);
    if (!isCollapsed) revealBody(wrap);
  });

  return wrap;
}
