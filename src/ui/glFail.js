// Aviso no lugar da imagem quando a placa de vídeo não desenha: o navegador
// não liga o WebGL (ou bloqueou depois de uma queda), ou a placa desistiu no
// meio. Em vez de tela vazia, diz o que houve e oferece recarregar.
import { getLang } from '../core/i18n.js';
import { createButton } from './controls/button.js';

const L = {
  pt: {
    fail: 'O navegador não conseguiu usar a placa de vídeo (WebGL). Se outra aba do Kata travou antes, feche e abra o navegador de novo.',
    lost: 'A placa de vídeo parou nesta aba. Recarregue a página. Se acontecer de novo, feche outras abas pesadas.',
    retry: 'Recarregar',
  },
  en: {
    fail: "The browser couldn’t use your graphics card (WebGL). If another Kata tab crashed before, close the browser and open it again.",
    lost: 'The graphics card stopped on this tab. Reload the page. If it happens again, close other heavy tabs.',
    retry: 'Reload',
  },
};

// no celular a placa cai quando o sistema aperta: quase sempre a segunda vez
// funciona. Remonta a aba uma vez, sozinho; o aviso só vem se cair de novo
let triedAt = -Infinity;
export function showGlFail(wrap, kind = 'fail') {
  if (performance.now() - triedAt > 60000) {
    triedAt = performance.now();
    setTimeout(() => wrap.isConnected && window.dispatchEvent(new Event('kata:remount')), 500);
    return;
  }
  const tl = (k) => (L[getLang()] || L.pt)[k];
  wrap.classList.add('gl-fail');
  wrap.textContent = '';
  const msg = document.createElement('p');
  msg.textContent = tl(kind);
  const again = createButton({ label: tl('retry'), variant: 'primary', onClick: () => location.reload() });
  wrap.append(msg, again.el);
}

// avisa quando o canvas perde o contexto (devolve a função que desliga)
export function watchGlLoss(canvas, wrap) {
  const on = (e) => {
    e.preventDefault();
    // a própria aba solta o contexto ao sair (loseContext): aí não avisa
    if (!wrap.isConnected) return;
    showGlFail(wrap, 'lost');
  };
  canvas.addEventListener('webglcontextlost', on);
  return () => canvas.removeEventListener('webglcontextlost', on);
}
