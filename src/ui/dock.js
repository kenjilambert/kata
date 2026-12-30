// A barra azul do fim do painel, igual em toda aba: a mesma ordem, as mesmas
// cores, e só os botões que a aba precisa.
//   0. levar pro Studio, parado ou animado (toda aba, menos o próprio Studio)
//   1. histórico: voltar, avançar, versões, guardar, link, copiar
//   2. preset (só onde existe)
//   3. criar: Sorte (os brilhos), Variações, Pausar...
//   4. baixar: SVG ou GIF, PNG e Vídeo
// Cor com função: só o que se baixa mais (PNG e Vídeo) tem o botão cheio. Nos
// outros a cor fica no ícone: azul cria, vermelho = guardado ou gravando.
import { createStudioRow } from './sendToStudio.js';
import { pick } from '../core/i18n.js';
import { play } from './motion.js';
import { imageName } from '../core/saveImage.js';

// brilhos de 4 pontas (a estrela de 5 pontas parecia "favorito")
const STAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9.8 4.6Q11.56 11.64 18.6 13.4Q11.56 15.16 9.8 22.2Q8.04 15.16 1 13.4Q8.04 11.64 9.8 4.6z" fill="currentColor"/><path class="dk-glint" d="M18.6 1Q19.48 4.52 23 5.4Q19.48 6.28 18.6 9.8Q17.72 6.28 14.2 5.4Q17.72 4.52 18.6 1z" fill="currentColor"/><path class="dk-glint" d="M19.3 15.6Q19.94 18.16 22.5 18.8Q19.94 19.44 19.3 22Q18.66 19.44 16.1 18.8Q18.66 18.16 19.3 15.6z" fill="currentColor"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// só o desenho no botão; o nome aparece no hover (data-tip, no CSS) e no leitor de tela
function iconOnly(item, svg, className) {
  const el = elOf(item);
  if (!el) return null;
  const name = el.textContent.trim();
  el.innerHTML = svg;
  el.dataset.tip = name;
  el.setAttribute('aria-label', name);
  el.classList.add('dk-icon', className);
  return el;
}
// recolhida, sobra uma tira com o nome: os ajustes ganham o painel inteiro.
// A escolha vale pra toda aba e fica guardada.
const FOLD = 'kata-dock-folded';
const CHEVRON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let folded = false;
const lowScreen = () => innerHeight < 1000 && innerWidth > 768;
try {
  // tela baixa de notebook: abre dobrada, com PNG e Vídeo à mão. Quem já escolheu, manda
  folded = (localStorage.getItem(FOLD) ?? (lowScreen() ? '1' : '0')) === '1';
} catch {}
// girou o tablet ou mudou a janela: sem escolha guardada, a conta é refeita
let repaint = null;
addEventListener('resize', () => {
  try {
    if (localStorage.getItem(FOLD) !== null) return;
  } catch {}
  if (folded === lowScreen()) return;
  folded = lowScreen();
  repaint?.();
});
function foldButton(dock) {
  const w = { save: pick(['Salvar e baixar', 'Save and download']), open: pick(['Abrir', 'Open']), fold: pick(['Recolher', 'Fold']) };
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dk-fold';
  btn.innerHTML = `<span>${w.save}</span>${CHEVRON}`;
  const paint = () => {
    dock.classList.toggle('is-folded', folded);
    btn.setAttribute('aria-expanded', String(!folded));
    btn.title = folded ? w.open : w.fold;
    btn.setAttribute('aria-label', `${w.save}: ${btn.title}`);
  };
  btn.addEventListener('click', () => {
    folded = !folded;
    try {
      localStorage.setItem(FOLD, folded ? '1' : '0');
    } catch {}
    paint();
    // o segundo toque de um duplo clique não pode cair no botão que apareceu ali
    dock.style.pointerEvents = 'none';
    setTimeout(() => (dock.style.pointerEvents = ''), 380);
    play(dock, [{ transform: 'translateY(14px)' }, { transform: 'none' }]);
  });
  dock.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || folded) return;
    e.stopPropagation();
    btn.click();
    btn.focus();
  });
  paint();
  repaint = () => dock.isConnected && paint();
  return btn;
}
const elOf = (x) => x?.el ?? x;
// o botão de imagem diz o formato escolhido em Exportar
export function paintImageName(el = document.querySelector('.dk-png')) {
  const label = el?.querySelector('.control-button-label');
  if (label) label.textContent = imageName();
}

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
 * @param {any} [o.presetName]    campo com o nome do preset guardado
 * @param {any} [o.savePreset]    botão Salvar do preset
 * @param {any} [o.deletePreset]  botão Apagar do preset
 * @param {any} [o.lucky]         botão Sorte (vira os brilhos, sempre o primeiro)
 * @param {any[]} [o.make]        botões que criam ou mexem na peça
 * @param {any[]} [o.other]       outros formatos (SVG, GIF, Illustrator)
 * @param {any} [o.png]
 * @param {any} [o.video]
 * @param {object} [o.studio]     o que mandar pro Studio (ver createStudioRow)
 */
export function createDock({ history, preset, presetName, savePreset, deletePreset, lucky, make = [], other = [], png, video, studio }) {
  const keep = elOf(savePreset);
  if (keep) {
    keep.classList.add('dk-keep');
    keep.insertAdjacentHTML('afterbegin', `<span class="control-button-icon" aria-hidden="true">${PLUS}</span>`);
  }
  elOf(png)?.classList.add('dk-png');
  if (png) paintImageName(elOf(png));
  elOf(video)?.classList.add('dk-video');
  // GIF grava e tem contagem própria; SVG e Illustrator saem de uma vez
  for (const b of other.map(elOf)) if (b && !/gif/i.test(b.textContent)) b.classList.add('dk-file');
  // criar e baixar dividem a linha quando cabem; senão, uma embaixo da outra
  const tail = document.createElement('div');
  tail.className = 'ob-dock-tail';
  const star = iconOnly(lucky, STAR, 'dk-star');
  // sozinha e com quatro botões embaixo, ela ganha a linha inteira e o nome
  if (star && !make.length && other.length > 1) {
    star.classList.add('dk-star-wide');
    star.append(Object.assign(document.createElement('span'), { className: 'dk-star-name', textContent: star.getAttribute('aria-label') || '' }));
  }
  tail.append(...[rowOf([star, ...make]), rowOf([...other, png, video], other.length > 2 ? 'is-many' : '')].filter(Boolean));
  const el = document.createElement('div');
  el.className = 'ob-dock';
  el.append(
    foldButton(el),
    ...[
      studio && createStudioRow(studio),
      elOf(history),
      rowOf([preset, presetName, keep, iconOnly(deletePreset, TRASH, 'dk-trash')], 'ob-dock-presets'),
      tail,
    ].filter(Boolean)
  );
  return el;
}

