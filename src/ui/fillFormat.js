// Formato "Tela": a imagem ocupa toda a área livre do palco da aba (e segue
// a janela quando ela muda de tamanho). Os outros formatos (4:5, 1:1...)
// continuam como recortes fixos, mas também crescem até onde cabem.
import { getLang } from '../core/i18n.js';
import { sheetReserve } from './phoneSheet.js';

export const FILL_VALUE = 'fill';

// espaço livre dentro do palco: tira o padding, a gap e os outros filhos
// (título, barra de ferramentas...) que não são a prévia
export function stageSpace(stage, previewWrap) {
  if (!stage) return { w: window.innerWidth * 0.6, h: window.innerHeight * 0.8 };
  const cs = getComputedStyle(stage);
  const num = (v) => parseFloat(v) || 0;
  const padX = num(cs.paddingLeft) + num(cs.paddingRight);
  const padY = num(cs.paddingTop) + num(cs.paddingBottom);
  const gap = parseFloat(cs.rowGap || cs.gap) || 0;
  let others = 0;
  let n = 0;
  for (const el of stage.children) {
    if (el === previewWrap || el.offsetParent === null) continue;
    const pos = getComputedStyle(el).position;
    if (pos === 'absolute' || pos === 'fixed') continue;
    others += el.getBoundingClientRect().height;
    n++;
  }
  const w = Math.max(160, stage.clientWidth - padX || 0);
  let room = stage.clientHeight;
  // no celular o palco não tem altura própria (cresce com o conteúdo):
  // usa a tela que sobra entre o topo e os controles
  if (window.matchMedia('(max-width: 768px)').matches) {
    const vh = window.visualViewport?.height || window.innerHeight;
    const top = Math.max(0, stage.getBoundingClientRect().top + window.scrollY);
    // embaixo fica só a faixa de seções; a folha aberta encolhe a imagem na
    // tela, sem mudar a peça (ver phoneSheet.js). No Studio, a conta é dele.
    const bar = sheetReserve() || document.querySelector('.pp-tabs')?.offsetHeight || 0;
    room = bar ? vh - bar - top : Math.min(vh - top, vh * 0.62);
  }
  const h = Math.max(160, room - padY - others - gap * n || 0);
  return { w, h };
}

export function fillRatio(stage, previewWrap) {
  const { w, h } = stageSpace(stage, previewWrap);
  return Math.max(0.4, Math.min(2.6, w / h));
}

// opção pro seletor de formato (a proporção do ícone é a de agora)
export function fillOption(stage, previewWrap) {
  return { value: FILL_VALUE, ratio: stage ? fillRatio(stage, previewWrap) : 1.4, caption: getLang() === 'en' ? 'Screen' : 'Tela' };
}

// encaixa a prévia: largura máxima pra caber na altura livre do palco
export function fitPreview(stage, previewWrap, r) {
  const { w, h } = stageSpace(stage, previewWrap);
  const width = Math.min(w, h * r);
  previewWrap.style.aspectRatio = `${r}`;
  previewWrap.style.width = '100%';
  previewWrap.style.maxWidth = `${Math.floor(width)}px`;
  return width;
}

// refaz o layout quando o palco muda de tamanho (janela, painel lateral...)
export function watchStage(stage, cb) {
  if (!stage || typeof ResizeObserver === 'undefined') return () => {};
  let raf = 0;
  let last = '';
  const ro = new ResizeObserver(() => {
    const key = `${stage.clientWidth}x${stage.clientHeight}`;
    if (key === last) return;
    last = key;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(cb);
  });
  ro.observe(stage);
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
