// Seção "Exportar" igual em toda aba: tamanho da imagem, tamanho do vídeo e
// "Levar pra Textura". Os botões PNG e Vídeo continuam na barra de baixo.
import { getLang } from '../core/i18n.js';
import { createSection } from './controls/section.js';
import { createSegmented } from './controls/segmented.js';
import { createButton } from './controls/button.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { paintImageName } from './dock.js';
import { IMAGE_TYPES, imageType, setImageType, isClear, setClear } from '../core/saveImage.js';
import { showToast } from './toast.js';
import { PNG_SIZES, PNG_MAX, getPngSize, setPngSize, getVideoMode, setVideoMode, sizeFor, videoSize } from '../core/exportSize.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { projectRow } from './projectRow.js';

const L = {
  pt: { sizeTop: 'É o máximo que este aparelho aguenta.', material: 'Material pra 3D', type: 'Tipo de imagem', t_png: 'Sem perda. Guarda o fundo transparente.', t_jpg: 'O mais leve pra mandar e postar. Não guarda transparência.', t_webp: 'Leve e transparente, bom pra site.', clear: 'Fundo transparente', title: 'Exportar', yours: 'O que você cria é seu. Pode usar em trabalho pago, sem citar o Kata.', png: 'Tamanho da imagem', video: 'Tamanho do vídeo', hd: '1080p', preview: 'Da tela', texture: 'Levar pra Textura', busy: 'Levando…', fail: 'Não deu pra levar a imagem', previewHint: 'No tamanho da tela: mais leve de gravar.' },
  en: { sizeTop: 'The most this device can handle.', material: '3D material', type: 'Image type', t_png: 'No quality loss. Keeps a transparent background.', t_jpg: 'The lightest to send and post. No transparency.', t_webp: 'Light and transparent, good for websites.', clear: 'Transparent background', title: 'Export', yours: 'What you make is yours. Use it in paid work, no credit needed.', png: 'Image size', video: 'Video size', hd: '1080p', preview: 'On screen', texture: 'Send to Texture', busy: 'Sending…', fail: "Couldn't send the image", previewHint: 'Same size as on screen: lighter to record.' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
let collapsed = null; // a pessoa ainda não abriu nem fechou

/**
 * @param {object} o
 * @param {() => number} o.ratio    proporção atual (largura/altura)
 * @param {boolean} [o.png]         mostra o tamanho da imagem (padrão: sim)
 * @param {boolean} [o.video]       mostra o tamanho do vídeo
 * @param {(long: number) => Promise<Blob>} [o.toTexture]  PNG pra levar pra Textura
 * @param {string} [o.from]         a própria aba (não leva pra ela mesma)
 * @param {boolean} [o.clear]       mostra o Fundo transparente (a aba salva com { cut: true })
 * @param {() => [number[], string] | false} [o.fixed]  tamanho decidido pela aba, com o aviso
 * @param {HTMLElement[]} [o.extra] controles só da aba, no fim
 */
export function createExportSection({ ratio, png = true, video = false, toTexture, from, clear = false, extra = [], open = false, fixed }) {
  const els = [];
  const hint = () => {
    const p = document.createElement('p');
    p.className = 'ob-net-hint';
    return p;
  };
  const paints = [];
  if (png) {
    const h = hint();
    const seg = createSegmented({
      label: tl('png'),
      options: PNG_SIZES.map((v) => ({ value: v, label: v === 3840 ? '4K' : String(v) })),
      value: getPngSize(),
      onChange: (v) => (setPngSize(v), paint()),
    });
    paints.push(paint);
    function paint() {
      // a aba manda no tamanho (Studio com a folha livre)
      const own = fixed?.();
      seg.el.hidden = !!own;
      const top = !own && PNG_MAX < 8192 && getPngSize() === PNG_MAX ? '. ' + tl('sizeTop') : '';
      h.textContent = `${(own ? own[0] : sizeFor(ratio(), getPngSize())).join(' × ')} px${own ? '. ' + own[1] : top}`;
    }
    const th = hint();
    const cut = clear ? createToggleSwitch({ label: tl('clear'), value: isClear(), onChange: setClear }).el : null;
    const paintType = () => {
      th.textContent = tl(`t_${imageType()}`);
      if (cut) cut.hidden = imageType() === 'jpg';
    };
    const kind = createSegmented({
      label: tl('type'),
      options: IMAGE_TYPES.map((v) => ({ value: v, label: { png: 'PNG', jpg: 'JPG', webp: 'WebP' }[v] })),
      value: imageType(),
      onChange: (v) => (setImageType(v), paintType(), paintImageName()),
    });
    paints.push(paintType);
    els.push(kind.el, th, ...(cut ? [cut] : []), seg.el, h);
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
  for (const target of toTexture && from !== 'texture' ? ['texture'] : []) {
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
  if (toTexture) {
    // o relevo só é baixado por quem abre
    const b = createButton({ label: tl('material'), onClick: () => import('./materialSheet.js').then((m) => m.openMaterial(toTexture)).catch((err) => (console.error(err), showToast(tl('fail'), { kind: 'error' }))) });
    b.el.classList.add('mt-open');
    els.push(b.el);
  }
  els.push(...extra);
  els.push(...projectRow());
  const yours = hint();
  yours.textContent = tl('yours');
  els.push(yours);
  const refresh = () => paints.forEach((f) => f());
  refresh();
  return {
    el: createSection(tl('title'), els, { id: 'export', collapsed: collapsed ?? !open, onToggleCollapse: (v) => (collapsed = v) }),
    refresh, // chame quando o formato mudar sem refazer o painel
  };
}

