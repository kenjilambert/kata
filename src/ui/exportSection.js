// Seção "Exportar" igual em toda aba: tamanho da imagem, tamanho do vídeo e
// "Levar pra Textura". Os botões PNG e Vídeo continuam na barra de baixo.
import { setFilmTotal } from '../core/film.js';
import { langNow, words, dateLang } from '../core/i18n.js';
import { createSection } from './controls/section.js';
import { createSegmented } from './controls/segmented.js';
import { createButton } from './controls/button.js';
import { createStepper } from './controls/stepper.js';
import { createSlider } from './controls/slider.js';
import { downloadBlob } from '../core/export.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { paintImageName } from './dock.js';
import { IMAGE_TYPES, imageType, setImageType, isClear, setClear, setClearHere, isSolid } from '../core/saveImage.js';
import { showToast } from './toast.js';
import { pngChoices, PRINT_SIZES, PNG_MAX, OWN_CM, CM_MAX, FPS, getCm, setCm, getPngDpi, getVideoFps, setVideoFps, getPngSize, getPngChoice, setPrintRatio, setPngSize, getVideoMode, setVideoMode, sizeFor, videoSize } from '../core/exportSize.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { projectRow, projectWord, keepJson } from './projectRow.js';

const L = {
  pt: { paper: 'Tamanho pra imprimir', sheet: (n) => `Cabe inteira numa folha ${n}`, dpi: (n) => `em ${n} dpi`, own: 'Medida livre', cm: 'Lado maior (cm)', fps: 'Frames por segundo', loop: (n) => `${n} s, volta pro começo sem corte`, clearHint: 'O fundo sai só do arquivo. Na prévia ele continua.', sizeTop: 'É o máximo que este aparelho aguenta.', material: 'Material pra 3D', type: 'Tipo de imagem', t_png: 'Sem perda de qualidade.', t_jpg: 'O mais leve pra mandar e postar. Sem transparência: o fundo volta.', t_webp: 'Leve e transparente, bom pra site.', t_pdf: 'Uma página no tamanho exato, pra imprimir. Cor em RGB, sem transparência.', clear: 'Fundo transparente', title: 'Exportar', vector: 'Vetor (SVG)', yours: 'O que você cria é seu. Pode usar em trabalho pago, sem citar o Kata.', png: 'Tamanho da imagem', video: 'Tamanho do vídeo', hd: '1080p', preview: 'Da tela', texture: 'Levar pra Textura', object: 'Levar pro Objeto', share: 'Compartilhar', shareNow: 'A imagem está pronta', shareGo: 'Compartilhar agora', secs: 'Duração do vídeo', busy: 'Levando…', fail: 'Não deu pra levar a imagem', previewHint: 'No tamanho da tela: mais leve de gravar.' },
  en: { paper: 'Print size', sheet: (n) => `Fits whole on an ${n} sheet`, dpi: (n) => `at ${n} dpi`, own: 'Custom', cm: 'Long side (cm)', fps: 'Frames per second', loop: (n) => `${n} s, loops back with no cut`, clearHint: 'Removes the background from the file only. The preview keeps it.', sizeTop: 'The most this device can handle.', material: '3D material', type: 'Image type', t_png: 'No quality loss.', t_jpg: 'The lightest to send and post. No transparency: the background comes back.', t_webp: 'Light and transparent, good for websites.', t_pdf: 'One page at the exact size, for printing. RGB color, no transparency.', clear: 'Transparent background', title: 'Export', vector: 'Vector (SVG)', yours: 'What you make is yours. Use it in paid work, no credit needed.', png: 'Image size', video: 'Video size', hd: '1080p', preview: 'On screen', texture: 'Send to Texture', object: 'Send to Object', share: 'Share', shareNow: 'The image is ready', shareGo: 'Share now', secs: 'Video length', busy: 'Sending…', fail: "Couldn't send the image", previewHint: 'Same size as on screen: lighter to record.' },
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
 * @param {boolean} [o.rate]        mostra os frames por segundo (a aba que grava ao vivo é sempre 30)
 * @param {HTMLElement[]} [o.extra] controles só da aba, no fim
 */
export function createExportSection({ ratio, png = true, video = false, toTexture, from, clear = false, extra = [], fixed, seconds, length, rate = true, onClear }) {
  setPrintRatio(ratio);
  setClearHere(clear);
  const els = [];
  // o SVG da barra de baixo, junto dos outros tipos de imagem
  const vec = createButton({ label: tl('vector'), onClick: () => svgOf()?.click() }).el;
  vec.hidden = true;
  vec.classList.add('ex-vec');
  // os arquivos que não são imagem ficam lado a lado, perto do tipo
  const files = Object.assign(document.createElement('div'), { className: 'ob-dock-row pj-row' });
  files.append(vec, createButton({ label: projectWord('jsonHere'), onClick: keepJson }).el);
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
    // a folha B é do Japão, a Letter é dos Estados Unidos: cada idioma vê as suas
    const local = { ja: /^[AB]/, en: /^A|Letter|Tabloid/, pt: /^A/ }[langNow()];
    const paper = createSegmented({
      label: tl('paper'),
      options: [...PRINT_SIZES.map(([name]) => name).filter((n) => local.test(n) || n === getPngChoice()).map((name) => ({ value: name, label: name })), { value: OWN_CM, label: tl('own') }],
      value: getPngChoice(),
      onChange: (v) => (setPngSize(v), seg.setValue(v), paint()),
    });
    const cm = createSlider({ label: tl('cm'), min: 1, max: CM_MAX, step: 0.5, value: getCm(), formatValue: (v) => `${(+v).toLocaleString(dateLang())} cm`, onChange: (v) => (setCm(v), paint()) });
    paints.push(paint);
    function paint() {
      // a aba manda no tamanho (Studio com a folha livre)
      const own = fixed?.();
      sizes();
      seg.el.hidden = !!own;
      paper.el.hidden = !!own;
      cm.el.hidden = !!own || getPngChoice() !== OWN_CM;
      const top = !own && PNG_MAX < 8192 && getPngSize() === PNG_MAX ? '. ' + tl('sizeTop') : '';
      const px = own ? own[0] : sizeFor(ratio(), getPngSize());
      const dpi = getPngDpi();
      const real = px.map((v) => (Math.round((v / dpi) * 25.4) / 10).toLocaleString(dateLang()));
      const sheet = !own && typeof getPngChoice() === 'string' && getPngChoice() !== OWN_CM ? '. ' + tl('sheet')(getPngChoice()) : '';
      // tamanho escolhido em cm pela aba: um só número de cm e de dpi, e a altura não pula ao arrastar
      h.textContent = own ? `${px.join(' × ')} px. ${own[1]}` : `${px.join(' × ')} px, ${real.join(' × ')} cm ${tl('dpi')(dpi)}${sheet}${top}`;
      h.style.minHeight = own ? '4.4em' : '';
    }
    const th = hint();
    const cut = clear ? createToggleSwitch({ label: tl('clear'), value: isClear(), onChange: (v) => (setClear(v), paintType(), onClear?.()) }).el : null;
    const ch = hint();
    ch.textContent = tl('clearHint');
    ch.className += ' is-clear-hint';
    const paintType = () => {
      th.textContent = tl(`t_${imageType()}`);
      if (cut) cut.hidden = isSolid();
      extra.forEach((el) => el?.dataset.clear && (el.hidden = isSolid())); // JPG não tem transparência
      ch.hidden = !cut || cut.hidden || !isClear();
    };
    const kind = createSegmented({
      label: tl('type'),
      options: IMAGE_TYPES.map((v) => ({ value: v, label: { png: 'PNG', jpg: 'JPG', webp: 'WebP', pdf: 'PDF' }[v] })),
      value: imageType(),
      onChange: (v) => (setImageType(v), paintType(), paintImageName()),
    });
    paints.push(paintType);
    els.push(kind.el, th, files, ...(cut ? [cut, ch] : []), seg.el, paper.el, cm.el, h);
  }
  if (video) {
    setFilmTotal(seconds || (Array.isArray(length) ? () => length[0] : null));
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
      ? createStepper({ label: tl('secs'), min: 1, max: 30, step: 1, value: Math.min(30, Math.max(1, Math.round(length[0]))), formatValue: (v) => `${v} s`, onChange: (v) => (length[1](v), setFilmTotal(seconds || (() => v)), paint()) }).el
      : length;
    const fps = rate ? createSegmented({ label: tl('fps'), options: FPS.map((v) => ({ value: v, label: String(v) })), value: getVideoFps(), onChange: setVideoFps }).el : null;
    els.push(seg.el, ...(fps ? [fps] : []), ...(long ? [long] : []), h);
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
  const svgOf = () => [...(vec.closest('.gi-controls, .mo-controls, .ps-panel') || document).querySelectorAll('.ob-dock .dk-file')].find((b) => /svg/i.test(b.textContent));
  requestAnimationFrame(() => (vec.hidden = !svgOf()));
  els.push(...extra);
  // no celular o projeto fica em cima, junto de Compartilhar: lá embaixo ninguém achava
  const phone = matchMedia('(max-width: 767px)').matches;
  if (phone) els.splice(els[0]?.classList?.contains('control-button-primary') ? 1 : 0, 0, ...projectRow(true));
  else els.push(...projectRow());
  const yours = hint();
  yours.textContent = tl('yours');
  els.push(yours);
  const refresh = () => paints.forEach((f) => f());
  refresh();
  return {
    el: createSection(tl('title'), els, { id: 'export', collapsed: collapsed ?? false, onToggleCollapse: (v) => (collapsed = v) }),
    refresh, // chame quando o formato mudar sem refazer o painel
  };
}

