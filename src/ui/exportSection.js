// Seção "Exportar" igual em toda aba: tamanho da imagem, tamanho do vídeo e
// "Levar pra Textura". Os botões PNG e Vídeo continuam na barra de baixo.
import { getLang, words, dateLang } from '../core/i18n.js';
import { createSection } from './controls/section.js';
import { createSegmented } from './controls/segmented.js';
import { createButton } from './controls/button.js';
import { createStepper } from './controls/stepper.js';
import { downloadBlob } from '../core/export.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { paintImageName } from './dock.js';
import { IMAGE_TYPES, imageType, setImageType, isClear, setClear } from '../core/saveImage.js';
import { showToast } from './toast.js';
import { pngChoices, PRINT_SIZES, PNG_MAX, getPngSize, getPngChoice, setPrintRatio, setPngSize, getVideoMode, setVideoMode, sizeFor, videoSize } from '../core/exportSize.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { projectRow } from './projectRow.js';

const L = {
  pt: { paper: 'Tamanho pra imprimir', sheet: (n) => `Cabe inteira numa folha ${n}`, dpi: 'em 300 dpi', loop: (n) => `${n} s, volta pro começo sem corte`, clearHint: 'O fundo sai do arquivo. Aqui ele continua, pra você ver a arte.', sizeTop: 'É o máximo que este aparelho aguenta.', material: 'Material pra 3D', type: 'Tipo de imagem', t_png: 'Sem perda de qualidade.', t_jpg: 'O mais leve pra mandar e postar. Sem transparência: o fundo volta.', t_webp: 'Leve e transparente, bom pra site.', clear: 'Fundo transparente', title: 'Exportar', vector: 'Vetor (SVG)', yours: 'O que você cria é seu. Pode usar em trabalho pago, sem citar o Kata.', png: 'Tamanho da imagem', video: 'Tamanho do vídeo', hd: '1080p', preview: 'Da tela', texture: 'Levar pra Textura', object: 'Levar pro Objeto', share: 'Compartilhar', shareNow: 'A imagem está pronta', shareGo: 'Compartilhar agora', secs: 'Duração do vídeo', busy: 'Levando…', fail: 'Não deu pra levar a imagem', previewHint: 'No tamanho da tela: mais leve de gravar.' },
  en: { paper: 'Print size', sheet: (n) => `Fits whole on an ${n} sheet`, dpi: 'at 300 dpi', loop: (n) => `${n} s, loops back with no cut`, clearHint: 'The background leaves the file. It stays here so you can see the piece.', sizeTop: 'The most this device can handle.', material: '3D material', type: 'Image type', t_png: 'No quality loss.', t_jpg: 'The lightest to send and post. No transparency: the background comes back.', t_webp: 'Light and transparent, good for websites.', clear: 'Transparent background', title: 'Export', vector: 'Vector (SVG)', yours: 'What you make is yours. Use it in paid work, no credit needed.', png: 'Image size', video: 'Video size', hd: '1080p', preview: 'On screen', texture: 'Send to Texture', object: 'Send to Object', share: 'Share', shareNow: 'The image is ready', shareGo: 'Share now', secs: 'Video length', busy: 'Sending…', fail: "Couldn't send the image", previewHint: 'Same size as on screen: lighter to record.' },
};
const tl = (k) => words(L)[k];
let collapsed = null; // a pessoa ainda não abriu nem fechou
const onPhone = () => matchMedia('(max-width: 768px)').matches && matchMedia('(pointer: coarse)').matches;
const canShare = () => !!navigator.share && !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.png', { type: 'image/png' })] });

/**
 * @param {object} o
 * @param {() => number} o.ratio    proporção atual (largura/altura)
 * @param {boolean} [o.png]         mostra o tamanho da imagem (padrão: sim)
 * @param {boolean} [o.video]       mostra o tamanho do vídeo
 * @param {(long: number) => Promise<Blob>} [o.toTexture]  PNG pra levar pra Textura
 * @param {[number, (s: number) => void] | null} [o.length]  duração do vídeo, em segundos, e quem guarda
 * @param {string} [o.from]         a própria aba (não leva pra ela mesma)
 * @param {boolean} [o.clear]       mostra o Fundo transparente (a aba salva com { cut: true })
 * @param {() => [number[], string] | false} [o.fixed]  tamanho decidido pela aba, com o aviso
 * @param {HTMLElement[]} [o.extra] controles só da aba, no fim
 */
export function createExportSection({ ratio, png = true, video = false, toTexture, from, clear = false, extra = [], open = false, fixed, seconds, length }) {
  setPrintRatio(ratio);
  const els = [];
  const hint = () => {
    const p = document.createElement('p');
    p.className = 'ob-net-hint';
    return p;
  };
  const paints = [];
  if (png) {
    const h = hint();
    // o botão diz a medida inteira; mudou o formato, mudam os botões
    let seg = null;
    let shape = '';
    const sizes = () => {
      const list = pngChoices(ratio());
      const key = JSON.stringify(list);
      if (seg && key === shape) return;
      shape = key;
      const now = getPngSize();
      const same = list.find((c) => c.value === getPngChoice()) || (typeof getPngChoice() === 'number' && list.find((c) => Math.max(...c.size) === now));
      const next = createSegmented({
        label: tl('png'),
        options: list.map((c) => ({ value: c.value, label: c.size.join(' × ') })),
        value: same ? same.value : getPngChoice(),
        onChange: (v) => (setPngSize(v), paper?.setValue(v), paint()),
      });
      if (seg) next.el.hidden = seg.el.hidden, seg.el.replaceWith(next.el);
      seg = next;
    };
    setPrintRatio(ratio);
    sizes();
    // papel: a arte inteira dentro da folha, já na conta de 300 pontos por polegada
    const paper = PRINT_SIZES.length ? createSegmented({
      label: tl('paper'),
      options: PRINT_SIZES.map(([name]) => ({ value: name, label: name })),
      value: getPngChoice(),
      onChange: (v) => (setPngSize(v), seg.setValue(v), paint()),
    }) : null;
    paints.push(paint);
    function paint() {
      // a aba manda no tamanho (Studio com a folha livre)
      const own = fixed?.();
      sizes();
      seg.el.hidden = !!own;
      if (paper) paper.el.hidden = !!own;
      const top = !own && PNG_MAX < 8192 && getPngSize() === PNG_MAX ? '. ' + tl('sizeTop') : '';
      const px = own ? own[0] : sizeFor(ratio(), getPngSize());
      const cm = px.map((v) => (Math.round((v / 300) * 25.4) / 10).toLocaleString(dateLang()));
      const sheet = !own && typeof getPngChoice() === 'string' ? '. ' + tl('sheet')(getPngChoice()) : '';
      // tamanho escolhido em cm pela aba: um só número de cm e de dpi, e a altura não pula ao arrastar
      h.textContent = own ? `${px.join(' × ')} px. ${own[1]}` : `${px.join(' × ')} px, ${cm.join(' × ')} cm ${tl('dpi')}${sheet}${top}`;
      h.style.minHeight = own ? '4.4em' : '';
    }
    const th = hint();
    const cut = clear ? createToggleSwitch({ label: tl('clear'), value: isClear(), onChange: (v) => (setClear(v), paintType()) }).el : null;
    const ch = hint();
    ch.textContent = tl('clearHint');
    ch.className += ' is-clear-hint';
    const paintType = () => {
      th.textContent = tl(`t_${imageType()}`);
      if (cut) cut.hidden = imageType() === 'jpg';
      ch.hidden = !cut || cut.hidden || !isClear();
    };
    const kind = createSegmented({
      label: tl('type'),
      options: IMAGE_TYPES.map((v) => ({ value: v, label: { png: 'PNG', jpg: 'JPG', webp: 'WebP' }[v] })),
      value: imageType(),
      onChange: (v) => (setImageType(v), paintType(), paintImageName()),
    });
    paints.push(paintType);
    els.push(kind.el, th, ...(cut ? [cut, ch] : []), seg.el, ...(paper ? [paper.el] : []), h);
  }
  if (video) {
    const h = hint();
    const paint = () => {
      const d = videoSize(ratio());
      h.textContent = d ? d.join(' × ') + ' px' : tl('previewHint');
      // o motor da aba pode ainda estar subindo quando o painel nasce
      let n = 0;
      try { n = seconds?.() || 0; } catch { n = 0; }
      if (n) h.textContent = h.textContent.replace(/[.。]$/, '') + '. ' + tl('loop')((Math.round(n * 10) / 10).toLocaleString(dateLang()));
    };
    const seg = createSegmented({
      label: tl('video'),
      options: ['hd', 'preview'].map((v) => ({ value: v, label: tl(v) })),
      value: getVideoMode(),
      onChange: (v) => (setVideoMode(v), paint()),
    });
    paints.push(paint);
    const long = Array.isArray(length)
      ? createStepper({ label: tl('secs'), min: 1, max: 30, step: 1, value: Math.min(30, Math.max(1, Math.round(length[0]))), formatValue: (v) => `${v} s`, onChange: (v) => (length[1](v), paint()) }).el
      : length;
    els.push(seg.el, ...(long ? [long] : []), h);
  }
  let busy = false;
  // no celular a imagem vai direto pro app da pessoa
  if (toTexture && onPhone() && canShare()) {
    const b = createButton({
      label: tl('share'),
      variant: 'primary',
      onClick: async () => {
        if (busy) return;
        busy = true;
        try {
          const blob = await toTexture(getPngSize());
          if (!blob) return;
          const file = new File([blob], 'kata.png', { type: 'image/png' });
          const go = () => navigator.share({ files: [file] });
          await go().catch((err) => {
            if (err?.name === 'AbortError') return;
            // o preparo demorou e o toque já não vale mais: um toque novo resolve
            showToast(tl('shareNow'), { duration: 15000, actions: [[tl('shareGo'), () => go().catch((e) => e?.name !== 'AbortError' && downloadBlob(blob, 'kata.png'))]] });
          });
        } catch (err) {
          if (err?.quiet) return;
          console.error(err);
          showToast(tl('fail'), { kind: 'error' });
        } finally {
          busy = false;
        }
      },
    });
    els.unshift(b.el);
  }
  for (const target of toTexture ? ['texture', 'object'].filter((k) => k !== from) : []) {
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
  const vec = createButton({ label: tl('vector'), onClick: () => svgOf()?.click() }).el;
  vec.hidden = true;
  const svgOf = () => [...(vec.closest('.gi-controls, .mo-controls, .ps-panel') || document).querySelectorAll('.ob-dock .dk-file')].find((b) => /svg/i.test(b.textContent));
  requestAnimationFrame(() => (vec.hidden = !svgOf()));
  els.push(vec);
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

