// A barra azul do fim do painel, igual em toda aba: a mesma ordem, as mesmas
// cores, e só os botões que a aba precisa.
//   1. histórico: voltar, avançar, versões, guardar, link, copiar
//   2. preset (só onde existe)
//   3. criar: Sorte, Variações, Pausar...
//   4. baixar: SVG ou GIF no preto, PNG no creme, Vídeo no vermelho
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
 * @param {any[]} [o.make]        botões que criam ou mexem na peça
 * @param {any[]} [o.other]       outros formatos (SVG, GIF, Illustrator)
 * @param {any} [o.png]
 * @param {any} [o.video]
 */
export function createDock({ history, preset, savePreset, deletePreset, make = [], other = [], png, video }) {
  elOf(savePreset)?.classList.add('dk-keep');
  elOf(png)?.classList.add('dk-png');
  elOf(video)?.classList.add('dk-video');
  // criar e baixar dividem a linha quando cabem; senão, uma embaixo da outra
  const tail = document.createElement('div');
  tail.className = 'ob-dock-tail';
  tail.append(...[rowOf(make), rowOf([...other, png, video])].filter(Boolean));
  const el = document.createElement('div');
  el.className = 'ob-dock';
  el.append(
    ...[
      elOf(history),
      rowOf([preset, savePreset, deletePreset], 'ob-dock-presets'),
      tail,
    ].filter(Boolean)
  );
  return el;
}
