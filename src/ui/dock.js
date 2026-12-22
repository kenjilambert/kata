// A barra azul do fim do painel, igual em toda aba: a mesma ordem, as mesmas
// cores, e só os botões que a aba precisa.
//   1. histórico: voltar, avançar, versões, guardar, link, copiar
//   2. preset (só onde existe)
//   3. criar: Sorte (a estrelinha), Variações, Pausar...
//   4. baixar: SVG ou GIF, PNG e Vídeo
// Cor com função: só o que se baixa mais (PNG e Vídeo) tem o botão cheio. Nos
// outros a cor fica no ícone: azul cria, vermelho = guardado ou gravando.
const STAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.5l2.8 6.2 6.7.7-5 4.5 1.4 6.6-5.9-3.4-5.9 3.4 1.4-6.6-5-4.5 6.7-.7z" fill="currentColor"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// só o desenho no botão; o nome vai no title e no leitor de tela
function iconOnly(item, svg, className) {
  const el = elOf(item);
  if (!el) return null;
  const name = el.textContent.trim();
  el.innerHTML = svg;
  el.title = name;
  el.setAttribute('aria-label', name);
  el.classList.add('dk-icon', className);
  return el;
}
const elOf = (x) => x?.el ?? x;

function rowOf(items, className = '') {
  const list = items.map(elOf).filter(Boolean);
  if (!list.length) return null;
  const el = document.createElement('div');
  el.className = ('ob-dock-row ' + className).trim();
  el.append(...list);
  return el;
}

/**
 * Cada item é o que createButton/createSelect devolve, ou o próprio elemento.
 * @param {object} o
 * @param {any} [o.history]       a linha do histórico (createHistory ou createHistoryRow)
 * @param {any} [o.preset]        menu de presets
 * @param {any} [o.savePreset]    botão Salvar do preset
 * @param {any} [o.deletePreset]  botão Apagar do preset
 * @param {any} [o.lucky]         botão Sorte (vira a estrelinha, sempre o primeiro)
 * @param {any[]} [o.make]        botões que criam ou mexem na peça
 * @param {any[]} [o.other]       outros formatos (SVG, GIF, Illustrator)
 * @param {any} [o.png]
 * @param {any} [o.video]
 */
export function createDock({ history, preset, savePreset, deletePreset, lucky, make = [], other = [], png, video }) {
  const keep = elOf(savePreset);
  if (keep) {
    keep.classList.add('dk-keep');
    keep.insertAdjacentHTML('afterbegin', `<span class="control-button-icon" aria-hidden="true">${PLUS}</span>`);
  }
  elOf(png)?.classList.add('dk-png');
  elOf(video)?.classList.add('dk-video');
  // criar e baixar dividem a linha quando cabem; senão, uma embaixo da outra
  const tail = document.createElement('div');
  tail.className = 'ob-dock-tail';
  tail.append(...[rowOf([iconOnly(lucky, STAR, 'dk-star'), ...make]), rowOf([...other, png, video])].filter(Boolean));
  const el = document.createElement('div');
  el.className = 'ob-dock';
  el.append(
    ...[
      elOf(history),
      rowOf([preset, keep, iconOnly(deletePreset, TRASH, 'dk-trash')], 'ob-dock-presets'),
      tail,
    ].filter(Boolean)
  );
  return el;
}
