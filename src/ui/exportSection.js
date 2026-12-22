// Seção "Exportar" igual em toda aba: tamanho da imagem, tamanho do vídeo e
// "Levar pra Textura". Os botões PNG e Vídeo continuam na barra de baixo.
import { getLang } from '../core/i18n.js';
import { createSection } from './controls/section.js';
import { createSegmented } from './controls/segmented.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';
import { PNG_SIZES, getPngSize, setPngSize, getVideoMode, setVideoMode, sizeFor, videoSize } from '../core/exportSize.js';
import { setPendingImage, openTab } from '../core/gallery.js';

const L = {
  pt: { title: 'Exportar', png: 'Tamanho da imagem', video: 'Tamanho do vídeo', hd: '1080p', preview: 'Da tela', texture: 'Levar pra Textura', photo: 'Levar pra Foto', busy: 'Levando…', fail: 'Não deu pra levar a imagem', previewHint: 'No tamanho da tela: mais leve de gravar.' },
  en: { title: 'Export', png: 'Image size', video: 'Video size', hd: '1080p', preview: 'On screen', texture: 'Send to Texture', photo: 'Send to Photo', busy: 'Sending…', fail: "Couldn't send the image", previewHint: 'Same size as on screen: lighter to record.' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
let collapsed = true;

/**
 * @param {object} o
 * @param {() => number} o.ratio    proporção atual (largura/altura)
 * @param {boolean} [o.png]         mostra o tamanho da imagem (padrão: sim)
 * @param {boolean} [o.video]       mostra o tamanho do vídeo
 * @param {(long: number) => Promise<Blob>} [o.toTexture]  PNG pra levar pra Textura e pra Foto
 * @param {string} [o.from]         a própria aba (não leva pra ela mesma)
 * @param {HTMLElement[]} [o.extra] controles só da aba, no fim
 */
export function createExportSection({ ratio, png = true, video = false, toTexture, from, extra = [] }) {
  const els = [];
  const hint = () => {
    const p = document.createElement('p');
    p.className = 'ob-net-hint';
    return p;
  };
  const paints = [];
  if (png) {
    const h = hint();
    const paint = () => (h.textContent = sizeFor(ratio(), getPngSize()).join(' × ') + ' px');
    const seg = createSegmented({
      label: tl('png'),
      options: PNG_SIZES.map((v) => ({ value: v, label: v === 3840 ? '4K' : String(v) })),
      value: getPngSize(),
      onChange: (v) => (setPngSize(v), paint()),
    });
    paints.push(paint);
    els.push(seg.el, h);
  }
  if (video) {
    const h = hint();
    const paint = () => {
      const d = videoSize(ratio());
      h.textContent = d ? d.join(' × ') + ' px' : tl('previewHint');
    };
    const seg = createSegmented({
      label: tl('video'),
      options: ['hd', 'preview'].map((v) => ({ value: v, label: tl(v) })),
      value: getVideoMode(),
      onChange: (v) => (setVideoMode(v), paint()),
    });
    paints.push(paint);
    els.push(seg.el, h);
  }
  let busy = false;
  for (const target of toTexture ? ['texture', 'photo'].filter((x) => x !== from) : []) {
    const b = createButton({
      label: tl(target),
      onClick: async () => {
        if (busy) return;
        busy = true;
        const lab = b.el.querySelector('.control-button-label');
        lab.textContent = tl('busy');
        try {
          const blob = await toTexture(1500);
          if (!blob) throw new Error('sem imagem');
          if (!b.el.isConnected) return; // saiu da aba no meio
          setPendingImage(blob, target);
          openTab(target);
        } catch (err) {
          if (err?.quiet) return;
          console.error(err);
          showToast(tl('fail'), { kind: 'error' });
        } finally {
          busy = false;
          lab.textContent = tl(target);
        }
      },
    });
    els.push(b.el);
  }
  els.push(...extra);
  const refresh = () => paints.forEach((f) => f());
  refresh();
  return {
    el: createSection(tl('title'), els, { id: 'export', collapsed, onToggleCollapse: (v) => (collapsed = v) }),
    refresh, // chame quando o formato mudar sem refazer o painel
  };
}
