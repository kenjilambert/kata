// Ícones da trilha de ações do preview no mobile (Novo azulejo / Criar
// variações / Estou com sorte — ver .gi-stage-toolbar-rail em style.css e
// o builder em grid-icons/index.js). Mesmo estilo de traço fino que
// ui/categoryIcons.js, pra parecer a mesma família visual.
const STROKE = 'stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"';

function icon(inner) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" ${STROKE}>${inner}</svg>`;
}

export const TOOLBAR_ICONS = {
  // seta circular — "gerar de novo" (regenerar o azulejo com outra seed).
  regenerate: icon(
    '<path d="M20 11a8 8 0 0 0-14.93-4"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.93 4"/><path d="M20 20v-5h-5"/>'
  ),
  // quadrados sobrepostos — várias cópias/opções (as variações).
  variations: icon('<rect x="7" y="7" width="12" height="12" rx="1.5"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>'),
  // brilhos de 4 pontas — "sorte" (os mesmos da barra azul).
  lucky: icon('<g fill="currentColor" stroke="none"><path d="M9.8 4.6Q11.56 11.64 18.6 13.4Q11.56 15.16 9.8 22.2Q8.04 15.16 1 13.4Q8.04 11.64 9.8 4.6z"/><path d="M18.6 1Q19.48 4.52 23 5.4Q19.48 6.28 18.6 9.8Q17.72 6.28 14.2 5.4Q17.72 4.52 18.6 1z"/><path d="M19.3 15.6Q19.94 18.16 22.5 18.8Q19.94 19.44 19.3 22Q18.66 19.44 16.1 18.8Q18.66 18.16 19.3 15.6z"/></g>'),
  // marcador — guardar na galeria (o mesmo desenho do botão das outras abas)
  save: icon('<path d="M6 3h12v18l-6-5-6 5z"/>'),
  // seta pra cima saindo de uma bandeja — "exportar" (ícone clássico de
  // share/export, ex.: iOS). 4º ícone da trilha do preview, só no mobile.
  export: icon(
    '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>'
  ),
};
