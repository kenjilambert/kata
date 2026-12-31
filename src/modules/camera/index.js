// Câmera: a imagem ao vivo já com os efeitos do Studio, feita pro celular.
// Tirou, a foto fica guardada SEM efeito e o efeito vai junto, editável: dá pra
// trocar na hora, guardar na Galeria, abrir de novo depois ou levar pro Studio.
import { remember, stale } from '../../core/shuffle.js';
import { t, words, pick, onLangChange, langNow } from '../../core/i18n.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { cleanForms } from '../../core/shapeForm.js';
import { shrinkPhoto, savePhoto, loadPhoto } from '../../core/photos.js';
import { addToGallery, listGallery, onGalleryChange, thumbFromCanvas, takePendingOpen, takeOpenedId, setPendingOpen, openTab, prevTab } from '../../core/gallery.js';
import { loadImageAsset } from '../../core/clipboard-input.js';
import { saveImage } from '../../core/saveImage.js';
import { downloadBlob } from '../../core/export.js';
import { videoSize } from '../../core/exportSize.js';
import { track } from '../../core/usage.js';
import { showToast } from '../../ui/toast.js';
import { showWhile } from '../../ui/loader.js';
import { showGlFail } from '../../ui/glFail.js';
import { allShapeDefs } from '../../ui/patternEditors.js';
import { openClipFile } from '../../ui/clipTools.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createButton } from '../../ui/controls/button.js';
import { TOOLBAR_ICONS } from '../../ui/toolbarIcons.js';
import { irisSvg } from '../../ui/dynamicLogo.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { createPhotoEngine } from '../studio/engine.js';
import { EFFECTS, FX, GROUPS, makeFx, cleanStack } from '../studio/effects.js';
import { STYLES, STYLE_GROUPS, recipe } from '../studio/styles.js';
import { createCamera } from '../studio/camera.js';
import { newLayer } from '../studio/layer.js';
import { newGrid } from '../studio/grid.js';
import { switchRow, tileRow } from '../studio/fxRows.js';
import { rowScroll } from '../../ui/rowScroll.js';
import { effectRows, partsOf, bornAs, sameValues } from './controls.js';
import { forCamera, overForCamera, followTheme } from './live.js';

const L = {
  pt: {
    open: 'Abrir câmera', opening: 'Abrindo…', start: 'Os efeitos do Studio, ao vivo', why: 'A imagem não sai do seu aparelho.',
    denied: 'O navegador está sem acesso à câmera', deniedHow: 'Libere a câmera nas permissões deste site e tente de novo.',
    none: 'Não achei câmera neste aparelho', noneHow: 'Dá pra usar uma foto que você já tem.',
    still: 'Ainda não deu. Libere a câmera nas permissões do site.', retry: 'Tentar de novo', file: 'Escolher foto', photo: 'Foto', video: 'Vídeo', shot: 'Tirar foto', rec: 'Gravar vídeo', stop: 'Parar de gravar',
    timer: 'Timer', off: 'desligado', flip: 'Virar câmera', light: 'Luz', mic: 'Som do vídeo', person: 'Só a pessoa', behind: 'Atrás da pessoa', personFail: 'O recorte de pessoa não carregou. Confira a internet e tente de novo.', format: 'Formato', adjust: 'Ajustar', colors: 'Cores', gallery: 'Galeria',
    leave: 'Sair da câmera', again: 'Tirar outra', save: 'Salvar', saveClip: 'Salvar vídeo', saving: 'Salvando…', share: 'Compartilhar', keep: 'Guardar na Galeria', kept: 'Na Galeria', studio: 'Abrir no Studio',
    clean: 'Sem efeito', lucky: 'Sorte', add: 'Somar', ready: 'Prontos', fx: 'Efeitos', motion: 'Animar', force: 'Mistura com a imagem', finish: 'Acabamento', main: 'Efeito', reset: 'Voltar ao início', drop: 'Tirar', theme: 'Tema',
    pickFirst: 'Escolha um efeito pra ajustar.', full: 'Dá pra somar até 5 efeitos aqui. No Studio cabem mais.', prev: 'Anterior', next: 'Próximo', close: 'Fechar', looks: 'Efeitos da câmera',
    camera: 'Câmera', camOpen: 'Abrir câmera', shotFail: 'A foto não saiu. Tente de novo.', saveFail: 'Não deu pra salvar. Tente de novo.', keepFail: 'Não deu pra guardar na Galeria.', gone: 'A foto desta peça não está mais neste navegador.', shareNow: 'Pronto pra salvar.', shareGo: 'Abrir',
  },
  en: {
    open: 'Open camera', opening: 'Opening…', start: 'Studio effects, live', why: 'The image never leaves your device.',
    denied: 'The browser has no access to the camera', deniedHow: 'Allow the camera in this site’s permissions and try again.',
    none: 'No camera found on this device', noneHow: 'You can use a photo you already have.',
    still: 'Still no camera. Allow it in this site’s permissions.', retry: 'Try again', file: 'Choose a photo', photo: 'Photo', video: 'Video', shot: 'Take photo', rec: 'Record video', stop: 'Stop recording',
    timer: 'Timer', off: 'off', flip: 'Flip camera', light: 'Light', mic: 'Video sound', person: 'Person only', behind: 'Behind the person', personFail: 'The person cutout didn’t load. Check your connection and try again.', format: 'Format', adjust: 'Adjust', colors: 'Colors', gallery: 'Gallery',
    leave: 'Leave camera', again: 'Take another', save: 'Save', saveClip: 'Save video', saving: 'Saving…', share: 'Share', keep: 'Save to Gallery', kept: 'In Gallery', studio: 'Open in Studio',
    clean: 'None', lucky: 'Lucky', add: 'Stack', ready: 'Presets', fx: 'Effects', motion: 'Animate', force: 'Mix with the image', finish: 'Finish', main: 'Effect', reset: 'Back to start', drop: 'Remove', theme: 'Theme',
    pickFirst: 'Pick an effect to adjust it.', full: 'You can stack up to 5 effects here. Studio takes more.', prev: 'Previous', next: 'Next', close: 'Close', looks: 'Camera effects',
    camera: 'Camera', camOpen: 'Open camera', shotFail: 'The photo failed. Try again.', saveFail: 'Couldn’t save it. Try again.', keepFail: 'Couldn’t save it to the Gallery.', gone: 'This piece’s photo is no longer in this browser.', shareNow: 'Ready to save.', shareGo: 'Open',
  },
};
const tl = (k) => words(L)[k] ?? k;
const nm = (pair) => pick(pair);

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>'),
  flip: svg('<path d="M4 9a8.5 8.5 0 0 1 15-1M20 4v5h-5M20 15a8.5 8.5 0 0 1-15 1M4 20v-5h5"/>'),
  timer: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/>'),
  light: svg('<path d="M13 2L5 13.5h6L10 22l9-12h-6.5z"/>'),
  mic: svg('<path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4"/>'),
  person: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>'),
  adjust: svg('<path d="M6 3v5M6 14v7M12 3v10M12 19v2M18 3v3M18 12v9"/><circle cx="6" cy="11" r="2.5"/><circle cx="12" cy="16" r="2.5"/><circle cx="18" cy="9" r="2.5"/>'),
  colors: svg('<circle cx="8" cy="9" r="4.5"/><circle cx="16" cy="9" r="4.5"/><circle cx="12" cy="16" r="4.5"/>'),
  gallery: svg('<path d="M6 3h12v18l-6-5-6 5z"/>'),
  share: svg('<path d="M12 15V3M8 6.5L12 3l4 3.5M5 12v8h14v-8"/>'),
  add: svg('<path d="M4 4h10v10H4zM10 18v2h10V10h-2"/>'),
  lucky: TOOLBAR_ICONS.lucky,
};

// o que só faz sentido com fios ou com um arquivo, e o que começa sem mudar nada
const SKIP = new Set('lut math canais mixer place hsl join half blend range photo pass data formula photos formmosh swapmosh formtime curve levels tune mask value morph map'.split(' '));
const FX_GROUPS = GROUPS.filter(([g]) => g !== 'node' && g !== 'field');
const fxOf = (g) => EFFECTS.filter((e) => e.g === g && !SKIP.has(e.id));
const MAX_ADD = 5;
const FORMATS = { story: 9 / 16, portrait: 4 / 5, poster: 2 / 3, square: 1, landscape: 16 / 9, photo: 3 / 2 };
const CAPTION = { story: '9:16', portrait: '4:5', poster: '2:3', square: '1:1', landscape: '16:9', photo: '3:2' };
const CHOICES = { tall: ['story', 'poster', 'portrait', 'square'], wide: ['landscape', 'photo', 'square', 'portrait'] };
const FULL = '(max-width: 768px), (max-height: 520px)';
const LONG = 2400; // lado maior da foto salva
const isApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const canShareFiles = () => !!navigator.share && !!navigator.canShare?.({ files: [new File([new Uint8Array(1)], 'a.png', { type: 'image/png' })] });

const div = (cls, ...kids) => {
  const e = document.createElement('div');
  if (cls) e.className = cls;
  e.append(...kids.filter(Boolean));
  return e;
};

// continua igual entre idas e vindas de aba
const MOVES = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const C = { kind: 'photo', list: 'style', group: { style: STYLE_GROUPS[0][0], fx: FX_GROUPS[0][0] }, sel: '', stack: [], over: null, motion: MOVES, pe: '', auto: false, add: false, format: { tall: 'story', wide: 'landscape' }, zoom: 100, wait: 0, mic: true, shot: null };
let born = []; // como cada efeito chegou, pra voltar ao início
const styleOf = (id) => STYLES.find((s) => s.id === id);

let engine = null;
let cleanup = [];

export const cameraModule = {
  id: 'camera',
  label: () => t('tabCamera'),

  async mount(container) {
    const themes = await loadThemes();
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(Object.keys(themes).find((k) => k !== 'blank'), themes);
    }
    const full = window.matchMedia(FULL);
    const fine = window.matchMedia('(pointer: fine)');
    const shareable = canShareFiles();
    const palette = () => paletteFromPattern(patternState, 'Kata');
    if (!C.sel) wear('style:' + STYLE_GROUPS[0][3].split(' ')[0]);

    // ---- a tela ----
    const canvas = document.createElement('canvas');
    canvas.className = 'cm-canvas';
    const view = div('cm-view', canvas);
    const say = div('cm-say');
    say.setAttribute('aria-live', 'polite');
    const count = div('cm-count');
    const flash = div('cm-flash');
    const gate = div('cm-gate');
    const stage = div('cm-stage', view, say, count, flash, gate);
    const top = div('cm-top');
    const sheet = div('cm-sheet');
    const cats = div('cm-cats');
    const strip = div('cm-strip');
    const bar = div('cm-bar');
    const foot = div('cm-foot');
    const lists = div('cm-lists', cats, strip);
    const panel = div('cm-panel', lists, bar, foot);
    const root = div('cm', stage, top, sheet, panel);
    container.append(root);
    document.body.classList.toggle('cam-full', full.matches);

    try {
      engine = createPhotoEngine(canvas);
    } catch (err) {
      console.error(err);
      document.body.classList.remove('cam-full');
      return showGlFail(stage, 'fail');
    }
    const eng = engine;
    const here = () => engine === eng;
    eng.onContextLost(() => here() && showGlFail(stage, 'lost'));

    // ---- estado → motor ----
    let cam = null;
    let up = false; // a tela já está montada
    let mirror = false;
    let clip = null; // o vídeo que acabou de ser gravado
    let failed = ''; // 'denied' | 'none'
    let open = ''; // folha aberta: adjust | colors | format
    let working = false;
    let shut = false; // a pessoa tocou na imagem: só ela e o disparador
    const live = () => !!cam?.isLive();
    const src = () => C.shot?.src || 'camera';
    const layers = (over = C.over) => {
      const base = newLayer(src(), { flip: C.shot ? C.shot.flip : mirror, zoom: C.shot ? C.shot.zoom : C.zoom, pe: C.pe });
      return over ? [base, newLayer(src(), { ...over, flip: base.flip !== !!over.flip, copy: true, pe: C.pe })] : [base];
    };
    const wide = () => stage.clientWidth > stage.clientHeight * 1.05;
    const format = () => C.shot?.format || C.format[wide() ? 'wide' : 'tall'];
    const ratio = () => FORMATS[format()];
    const options = () => ({
      layers: layers(), stack: C.stack, center: [0, 0], grid: newGrid(), letters: 'KATA', hidden: 'KATA', mesh: null, trail: null, secs: 0, loops: true,
      sound: null, plan: null, motion: C.motion, held: false, mouse: null, speed: 1, amount: 60, drift: 0, palette: palette(), shapes: patternState.shapesAllowed || [], shapeDefs: allShapeDefs(),
    });
    const ready = () => eng.hasMedia(src());
    function update() {
      if (here() && ready()) eng.setOptions(options());
    }
    /** Mexeu: o que estava guardado na Galeria já não é igual ao que se vê. */
    let sayReset = null; // Voltar ao início aparece na hora em que algo muda
    function changed() {
      sayReset?.();
      if (C.shot?.kept) ((C.shot.kept = false), paint());
      update();
    }

    // ---- tamanho: a imagem inteira, encostada onde sobra tela ----
    let pixels = full.matches ? 1.1e6 : 1.6e6;
    let scale = 1;
    function layout() {
      if (!here() || eng.isRecording()) return;
      const r = ratio();
      const [W, H] = [stage.clientWidth, stage.clientHeight];
      if (!W || !H) return;
      const tall = full.matches && !wide();
      const free = tall ? H - panel.offsetHeight : H;
      let h = Math.min(H, W / r);
      const w = h * r;
      const head = tall ? 64 : 0;
      const y = tall ? (h <= free - head ? head + (free - head - h) / 2 : 0) : (H - h) / 2;
      Object.assign(view.style, { width: `${w}px`, height: `${h}px`, left: `${(W - w) / 2}px`, top: `${y}px` });
      const k = Math.min(2, window.devicePixelRatio || 1, Math.sqrt((pixels * scale) / (w * h)));
      eng.setSize(w * k, h * k);
    }
    // efeito pesado num aparelho fraco: a prévia encolhe até voltar a andar (a foto sai inteira)
    let frames = eng.frames();
    let slow = 0;
    const beat = setInterval(() => {
      const n = eng.frames();
      const fps = n - frames;
      frames = n;
      if (document.hidden || !live() || C.shot || eng.baking() || eng.isRecording()) return void (slow = 0);
      slow = fps < 15 ? slow + 1 : 0;
      if (slow < 2 || pixels * scale < 2.6e5) return;
      scale *= 0.6;
      slow = 0;
      layout();
    }, 1000);

    // ---- só a pessoa ----
    /** pe: '' desligado, 0 fundo do tema, 1 em diante a cor da paleta. */
    async function setPerson(pe, auto = false) {
      C.pe = pe;
      C.auto = pe !== '' && auto;
      changed();
      paint();
      if (open === 'colors') paintSheet();
      if (pe === '') return freshThumbs();
      try {
        const { readyPerson, hasPerson } = await import('../studio/person-live.js');
        if (!hasPerson()) await showWhile(readyPerson(), stage, 'dots');
        if (here()) (changed(), freshThumbs());
      } catch (err) {
        console.warn('Recorte de pessoa', err);
        if (!here()) return;
        showToast(tl('personFail'), { kind: 'error' });
        setPerson('');
      }
    }

    // ---- escolher o efeito ----
    function wear(sel) {
      const [kind, id] = sel.split(':');
      C.sel = sel;
      C.over = null;
      if (kind === 'style') {
        const s = styleOf(id);
        C.stack = forCamera(s.stack(), palette(), id);
        C.over = overForCamera(s.over, id);
        // os de pessoa ligam o recorte; saindo deles, ele desliga se foi ligado assim
        if (s.person && C.pe === '') setPerson(0, true);
        else if (!s.person && C.auto) setPerson('');
      } else C.stack = kind === 'fx' ? forCamera([makeFx(id)], palette()) : [];
      born = C.stack.map(bornAs);
    }
    let sayT = 0;
    function tell(word) {
      const s = document.createElement('span');
      s.textContent = word;
      say.replaceChildren(s);
      say.classList.remove('is-on');
      void say.offsetWidth;
      say.classList.add('is-on');
      clearTimeout(sayT);
      sayT = setTimeout(() => say.classList.remove('is-on'), 900);
    }
    const nameOf = (sel) => {
      const [kind, id] = sel.split(':');
      return kind === 'style' ? nm(styleOf(id).n) : kind === 'fx' ? nm(FX[id].n) : kind === 'mix' ? tl('lucky') : tl('clean');
    };
    let part = 0;
    let at = 0; // efeito aberto em Ajustar
    function choose(sel, loud = false) {
      const [kind, id] = sel.split(':');
      if (kind === 'fx' && C.add) {
        const i = C.stack.findIndex((f) => f.id === id);
        if (i >= 0) (C.stack.splice(i, 1), born.splice(i, 1));
        else if (C.stack.length >= MAX_ADD) return showToast(tl('full'));
        else (C.stack.push(...forCamera([makeFx(id)], palette())), born.push(bornAs(C.stack.at(-1))));
        C.sel = C.stack.length ? 'mine:' : 'none:';
      } else if (sel === 'mix:') {
        C.sel = sel;
        C.over = null;
        // três receitas: fica a que há mais tempo não sai
        const ends = Array.from({ length: 3 }, () => recipe()).map((r) => [stale('camera', r.at(-1).id), r]).sort((a, b) => a[0] - b[0]);
        remember('camera', ends[0][1].at(-1).id);
        C.stack = forCamera(ends[0][1], palette(), 'mix');
        born = C.stack.map(bornAs);
      } else wear(sel);
      at = Math.max(0, C.stack.length - 1);
      part = 0;
      if (scale < 1) ((scale = 1), layout());
      changed();
      mark();
      if (open === 'adjust') paintSheet();
      if (loud) tell(nameOf(sel));
    }
    const listed = () => (C.list === 'style' ? STYLE_GROUPS.find(([g]) => g === C.group.style)[3].split(' ').filter(styleOf).map((id) => 'style:' + id) : fxOf(C.group.fx).map((e) => 'fx:' + e.id));
    /** Arrastar pro lado passa pro próximo; no fim da categoria, entra na seguinte. */
    function step(d) {
      const groups = (C.list === 'style' ? STYLE_GROUPS : FX_GROUPS).map(([g]) => g);
      let list = listed();
      let i = list.indexOf(C.sel) + d;
      if (!list.includes(C.sel)) i = d > 0 ? 0 : list.length - 1;
      if (i < 0 || i >= list.length) {
        C.group[C.list] = groups[(groups.indexOf(C.group[C.list]) + d + groups.length) % groups.length];
        list = listed();
        i = d > 0 ? 0 : list.length - 1;
        paintCats();
        paintStrip();
      }
      const was = C.add;
      // com Somar ligado, troca só o último da soma; os de baixo ficam
      if (was && C.list === 'fx' && C.stack.length > 1) {
        const has = (sel) => C.stack.some((f) => 'fx:' + f.id === sel);
        const n = list.length;
        let j = list.indexOf('fx:' + C.stack.at(-1).id);
        for (let k = 0; k < n && (j < 0 || has(list[j])); k++) j = (j + d + n) % n;
        if (has(list[j])) return;
        C.stack.pop();
        born.pop();
        choose(list[j], true);
        return mark(true);
      }
      C.add = false;
      choose(list[i], true);
      C.add = was;
      mark(true);
    }

    // ---- miniaturas com a própria câmera ----
    let tiles = []; // { sel, el, cv, make, done, see }
    let thumbT = 0;
    const seen = new IntersectionObserver((es) => {
      for (const e of es) for (const x of tiles) if (x.cv === e.target) x.see = e.isIntersecting;
      pump();
    });
    function pump(wait = 40) {
      if (thumbT || !here()) return;
      thumbT = setTimeout(() => {
        thumbT = 0;
        if (!here() || !ready() || shut) return;
        if (eng.isRecording() || cam.isClip()) return pump(600);
        const x = tiles.find((y) => !y.done && y.see && y.cv.isConnected);
        if (!x) return;
        if (eng.baking() > 2) return pump(160);
        const img = eng.mini(x.cv.width, x.cv.height, { ...x.make(), unit: 0.25, lazy: true });
        if (img === undefined) return pump(120); // o efeito ainda está sendo preparado
        x.done = true;
        if (img) (x.cv.getContext('2d').putImageData(img, 0, 0), x.cv.classList.add('is-ready'));
        pump(live() ? 70 : 20);
      }, wait);
    }
    const freshThumbs = () => (tiles.forEach((x) => (x.done = false)), pump(200));

    function button(cls, label, html, onClick) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      if (html) b.innerHTML = html;
      b.setAttribute('aria-label', label);
      b.title = label;
      b.addEventListener('click', onClick);
      return b;
    }
    const press = (b, on) => (b.classList.toggle('is-on', on), b.setAttribute('aria-pressed', String(on)), b);

    function paintCats() {
      const seg = div('cm-seg');
      for (const k of ['style', 'fx']) {
        const b = button('', tl(k === 'style' ? 'ready' : 'fx'), '', () => ((C.list = k), paintCats(), paintStrip()));
        b.textContent = tl(k === 'style' ? 'ready' : 'fx');
        seg.append(press(b, C.list === k));
      }
      const row = div('cm-chips');
      for (const [g, ...name] of C.list === 'style' ? STYLE_GROUPS : FX_GROUPS) {
        const b = button('cm-chip', nm(name), '', () => ((C.group[C.list] = g), paintCats(), paintStrip()));
        b.textContent = nm(name);
        row.append(press(b, C.group[C.list] === g));
      }
      cats.replaceChildren(seg, row);
      const on = row.querySelector('.is-on');
      if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
    }
    function paintStrip() {
      seen.disconnect();
      const special = (sel, icon, onClick) => {
        const b = button('cm-tile is-tool', nameOfTool(sel), `<i>${icon}</i>`, onClick);
        const s = document.createElement('span');
        s.textContent = nameOfTool(sel);
        b.append(s);
        b.dataset.sel = sel;
        return b;
      };
      const tools = [special('none:', '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/></svg>', () => ((C.add = false), choose('none:'), paintStrip()))];
      if (C.list === 'style') tools.push(special('mix:', ICON.lucky, () => choose('mix:')));
      else tools.push(special('add:', ICON.add, () => ((C.add = !C.add), mark())));
      tiles = listed().map((sel) => {
        const [kind, id] = sel.split(':');
        const st = kind === 'style' ? styleOf(id) : null;
        const cv = document.createElement('canvas');
        cv.width = cv.height = 112;
        const el = button('cm-tile', nameOf(sel), '', () => choose(sel));
        const s = document.createElement('span');
        s.textContent = nameOf(sel);
        el.append(cv, s);
        el.dataset.sel = sel;
        return { sel, el, cv, done: false, see: false, make: () => ({ stack: forCamera(st ? st.stack() : [makeFx(id)], palette(), st ? id : ''), layers: layers(overForCamera(st?.over, id)) }) };
      });
      strip.replaceChildren(...tools, ...tiles.map((x) => x.el));
      strip.scrollLeft = 0;
      tiles.forEach((x) => seen.observe(x.cv));
      mark(true);
    }
    const nameOfTool = (sel) => tl({ 'none:': 'clean', 'mix:': 'lucky', 'add:': 'add' }[sel]);
    function mark(move = false) {
      for (const el of strip.children) {
        const { sel } = el.dataset;
        const id = sel.startsWith('fx:') && sel.slice(3);
        press(el, sel === 'add:' ? C.add : sel === 'none:' ? !C.stack.length : sel === C.sel || (!!id && C.add && C.stack.some((f) => f.id === id)));
      }
      const on = move && strip.querySelector('.cm-tile:not(.is-tool).is-on');
      if (on) strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: strip.dataset.up ? 'smooth' : 'auto' });
      strip.dataset.up = '1';
    }

    // ---- a folha: ajustar, cores, formato ----
    function toggleSheet(k) {
      open = open === k ? '' : k;
      paintSheet();
      paint();
    }
    let wasOpen = false;
    function paintSheet() {
      // outro efeito ou outra parte: a folha começa de cima
      const of = open + (open === 'adjust' ? `:${C.stack.length}:${C.stack[at]?.id}:${part}` : '');
      const keep = sheet.dataset.of === of ? sheet.querySelector('.cm-body')?.scrollTop : 0;
      sheet.dataset.of = of;
      sheet.dataset.open = open;
      sayReset = null;
      if (root.classList.toggle('has-sheet', !!open) !== wasOpen) ((wasOpen = !!open), layout());
      sheet.classList.toggle('is-open', !!open);
      sheet.inert = !open;
      if (!open) return;
      const body = div('cm-body');
      const head = div('cm-head');
      if (open === 'adjust') adjust(head, body);
      else if (open === 'colors') colors(head, body);
      head.append(button('cm-round cm-x', tl('close'), ICON.close, () => toggleSheet(open)));
      sheet.replaceChildren(head, body);
      for (const row of sheet.querySelectorAll('.cm-chips, .cm-parts')) {
        const on = row.querySelector('.is-on');
        if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
      }
      if (keep) body.scrollTop = keep;
    }
    const title = (word) => {
      const h = document.createElement('h2');
      h.textContent = word;
      return h;
    };
    function adjust(head, body) {
      if (!C.stack.length) {
        head.append(title(tl('adjust')));
        const p = document.createElement('p');
        p.className = 'control-hint';
        p.textContent = tl('pickFirst');
        return body.append(p);
      }
      at = Math.min(at, C.stack.length - 1);
      const fx = C.stack[at];
      if (C.stack.length > 1) {
        const row = div('cm-chips');
        C.stack.forEach((f, i) => {
          const b = button('cm-chip', nm(FX[f.id].n), '', () => ((at = i), (part = 0), paintSheet()));
          b.textContent = nm(FX[f.id].n);
          row.append(press(b, i === at));
        });
        head.append(row);
      } else head.append(title(nm(FX[fx.id].n)));
      const parts = partsOf(fx, nm, langNow() === 'ja' ? '全体の仕上げ' : tl('finish'));
      part = Math.min(part, Math.max(0, parts.length - 1));
      if (parts.length > 1) {
        const row = div('cm-parts');
        parts.forEach(([name], i) => {
          const b = button('', name || tl('main'), '', () => ((part = i), paintSheet()));
          b.textContent = name || tl('main');
          row.append(press(b, i === part));
        });
        body.append(row);
      }
      if (part === 0) {
        body.append(createSlider({ label: tl('force'), min: 0, max: 100, step: 1, value: fx.m, def: born[at]?.m ?? 100, formatValue: (v) => `${v}%`, onChange: (v) => ((fx.m = v), changed()) }).el);
        body.append(switchRow(C.motion, tl('motion'), (v) => ((C.motion = v), changed(), paintSheet(), paint())));
      }
      if (parts[part]) body.append(...effectRows({ fx, born: born[at], keys: parts[part][1], tl, nm, palette, changed, rebuild: () => here() && open === 'adjust' && paintSheet() }));
      const acts = div('cm-acts');
      const back = createButton({ label: tl('reset'), onClick: () => ((fx.v = [...born[at].v]), (fx.m = born[at].m), delete fx.z, (C.motion = MOVES), changed(), paintSheet(), paint()) }).el;
      acts.append(back);
      sayReset = () => (back.hidden = !born[at] || (sameValues(fx, born[at]) && C.motion === MOVES));
      sayReset();
      if (C.stack.length > 1)
        acts.append(createButton({ label: tl('drop'), onClick: () => (C.stack.splice(at, 1), born.splice(at, 1), (C.sel = 'mine:'), changed(), mark(), paintSheet()) }).el);
      if (acts.children.length) body.append(acts);
    }
    function colors(head, body) {
      head.append(title(tl('colors')));
      if (C.pe !== '') {
        const back = palette();
        const inks = [back.bg, ...back.colors];
        body.append(tileRow({ label: tl('behind'), value: C.pe, items: inks.map((c, i) => ({ word: i ? String(i) : tl('theme'), paint: (b) => (b.style.background = c) })), onChange: (i) => ((C.pe = i), (C.auto = false), changed(), freshThumbs()) }));
      }
      const grid = div('cm-themes');
      for (const key of Object.keys(themes)) {
        const name = themes[key].label && key.startsWith('brand') ? themes[key].label : t(`theme_${key}`);
        const b = button('cm-theme', name, '', () => {
          applyTheme(key, themes);
          followTheme(C.stack, palette());
          followTheme(born, palette());
          changed();
          freshThumbs();
          grid.querySelectorAll('.cm-theme').forEach((x) => press(x, x === b));
        });
        const dots = div('cm-dots');
        for (const c of themePreviewColorsFor(key, themes).slice(0, 6)) {
          const i = document.createElement('i');
          i.style.background = c;
          dots.append(i);
        }
        const s = document.createElement('span');
        s.textContent = name;
        b.append(dots, s);
        grid.append(press(b, patternState.themeKey === key));
      }
      body.append(grid);
    }

    // ---- botões ----
    const shutter = button('cm-shutter', tl('shot'), irisSvg('cm-iris'), () => {
      if (cam.look().opening || working) return;
      if (!live()) return start();
      if (C.kind === 'video') return cam.clip();
      cam.shoot();
    });
    const clock = div('cm-clock');
    clock.setAttribute('role', 'timer');
    let lastThumb = '';
    const paintLast = async () => {
      const it = (await listGallery().catch(() => [])).find((x) => x.tab === 'camera');
      if (!here()) return;
      lastThumb = it?.thumb || '';
      paint();
    };
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    input.addEventListener('change', async () => {
      const f = input.files[0];
      input.value = '';
      if (!f) return;
      cam.close();
      await take(f, false).catch(fail);
    });
    root.append(input);

    const round = (k, label, onClick, on) => {
      const b = button('cm-round', label, ICON[k], onClick);
      if (on !== undefined) press(b, on);
      return b;
    };
    /** Tudo que não é a lista: topo, disparador, revisão e a porta de entrada. */
    function paint() {
      if (!here()) return;
      const k = cam.look();
      const shot = !!C.shot;
      const holding = document.activeElement?.closest?.('.cm-top, .cm-bar, .cm-foot') && document.activeElement.getAttribute('aria-label');
      root.classList.toggle('is-shot', shot);
      root.classList.toggle('is-rec', !!k.time);
      root.classList.toggle('is-live', k.live);
      root.classList.toggle('is-shut', shut);
      root.classList.toggle('is-idle', !shot && !k.live);
      // topo
      const left = full.matches ? [round('close', tl('leave'), leave)] : [];
      const right = [];
      if (!k.time && (shot || k.live)) left.push(round('person', tl('person'), () => setPerson(C.pe === '' ? 0 : ''), C.pe !== ''));
      if (!shot && k.live && !k.time) {
        right.push(round('timer', `${tl('timer')}: ${k.wait ? `${k.wait} s` : tl('off')}`, () => ((C.wait = { 0: 3, 3: 10, 10: 0 }[k.wait]), cam.setWait(C.wait)), k.wait > 0));
        if (k.wait) right.at(-1).insertAdjacentHTML('beforeend', `<b>${k.wait}</b>`);
        if (k.torch !== null) right.push(round('light', tl('light'), cam.light, k.torch));
        if (C.kind === 'video') right.push(round('mic', tl('mic'), () => ((C.mic = !k.mic), cam.setMic(C.mic)), k.mic));
      }
      if (!k.time && (shot || k.live)) {
        const list = CHOICES[wide() ? 'wide' : 'tall'];
        const now = format();
        const b = button('cm-round cm-format', `${tl('format')}: ${CAPTION[now]}`, '', () => {
          const next = list[(list.indexOf(now) + 1) % list.length];
          if (C.shot) C.shot.format = next;
          else C.format[wide() ? 'wide' : 'tall'] = next;
          if (C.shot) C.shot.kept = false;
          layout();
          update();
          paint();
        });
        b.textContent = CAPTION[now];
        right.push(b);
      }
      top.replaceChildren(div('cm-topside', ...left), ...(k.time ? [((clock.textContent = k.time), clock)] : []), div('cm-topside', ...right));
      count.textContent = k.count || '';
      // embaixo
      const adjust = round('adjust', tl('adjust'), () => toggleSheet('adjust'), open === 'adjust');
      const palet = round('colors', tl('colors'), () => toggleSheet('colors'), open === 'colors');
      if (shot) {
        const film = C.shot.src === 'video';
        const main = createButton({ label: tl(working ? 'saving' : film ? 'saveClip' : 'save'), variant: 'primary', onClick: () => save(film) }).el;
        main.classList.add('cm-save');
        main.disabled = !!working;
        if (typeof working === 'string') main.querySelector('.control-button-label').textContent = working;
        bar.replaceChildren(round('back', tl('again'), again), adjust, main, palet, shareable && !film ? round('share', tl('share'), () => share()) : div('cm-gap'));
        // as cores mudaram em outra aba: o que está na tela já não é o que foi guardado
        if (C.shot.kept && C.shot.ink && C.shot.ink !== JSON.stringify(palette())) C.shot.kept = false;
        const keep = createButton({ label: tl(C.shot.kept ? 'kept' : 'keep'), onClick: keepIt }).el;
        keep.disabled = !!C.shot.kept || !!working;
        const studio = createButton({ label: tl('studio'), onClick: toStudio }).el;
        const move = !film && C.motion ? createButton({ label: tl('saveClip'), onClick: () => save(true) }).el : null;
        foot.replaceChildren(...[!film && keep, move, studio].filter(Boolean));
        for (const b of foot.children) if (working) b.disabled = true;
      } else {
        const last = button('cm-round cm-last', tl('gallery'), lastThumb ? '' : ICON.gallery, () => openTab('gallery'));
        if (lastThumb) last.style.backgroundImage = `url("${lastThumb}")`;
        const turn = k.many || !k.live ? round('flip', tl('flip'), cam.flip) : div('cm-gap');
        const word = tl(C.kind === 'photo' ? 'shot' : k.time ? 'stop' : 'rec');
        shutter.setAttribute('aria-label', word);
        shutter.title = word;
        shutter.classList.toggle('is-film', C.kind === 'video');
        shutter.classList.toggle('is-busy', k.busy || k.opening);
        // gravando, o relógio chama isto 4 vezes por segundo: tirar e pôr o botão no meio
        // do clique fazia o navegador perder o clique de parar
        if (!(k.time && bar.children.length === 1 && bar.firstChild === shutter)) bar.replaceChildren(...(k.time ? [shutter] : [last, adjust, shutter, palet, turn]));
        const kinds = k.canClip ? ['photo', 'video'].map((id) => {
          const b = button('cm-kind', tl(id), '', () => ((C.kind = id), paint()));
          b.textContent = tl(id);
          return press(b, C.kind === id);
        }) : [];
        foot.replaceChildren(...(k.time ? [] : kinds));
      }
      // a porta: ainda sem câmera
      gate.replaceChildren();
      if (!shot && !k.live) {
        const h = document.createElement('h2');
        h.textContent = tl(failed || 'start');
        const p = document.createElement('p');
        p.textContent = tl(failed ? failed + 'How' : 'why');
        const go = createButton({ label: tl(k.opening ? 'opening' : failed ? 'retry' : 'open'), variant: failed === 'none' ? undefined : 'primary', onClick: start }).el;
        go.disabled = k.opening;
        const alt = createButton({ label: tl('file'), variant: failed === 'none' ? 'primary' : undefined, onClick: () => input.click() }).el;
        const logo = div('cm-gate-iris');
        logo.innerHTML = irisSvg('cm-iris');
        gate.append(logo, h, p, div('cm-gate-acts', ...(failed === 'none' ? [alt, go] : [go, alt])));
      }
      if (holding) [...root.querySelectorAll('.cm-top button, .cm-bar button, .cm-foot button')].find((b) => b.getAttribute('aria-label') === holding)?.focus({ preventScroll: true });
    }

    // ---- câmera ----
    const fail = (err) => {
      console.warn('Câmera', err);
      if (here()) showToast(tl('shotFail'), { kind: 'error' });
    };
    cam = createCamera({
      tl,
      onPaint: () => up && here() && paint(),
      onLive(v, m) {
        if (!here()) return;
        failed = '';
        mirror = m;
        C.shot = null;
        eng.setMedia('camera', v, true);
        layout();
        update();
        setTimeout(freshThumbs, 500); // os primeiros quadros saem escuros
      },
      async onShot(blob) {
        flash.classList.remove('is-on');
        void flash.offsetWidth;
        flash.classList.add('is-on');
        navigator.vibrate?.(12);
        await take(blob, mirror);
      },
      async onClip(file) {
        const f = format();
        const z = C.zoom;
        const m = mirror;
        cam.close();
        clip = await openClipFile(file);
        if (!here()) return clip.close();
        eng.setMedia('video', clip.el, true);
        C.shot = { src: 'video', flip: m, zoom: z, format: f, file, kept: false };
        track('foto', 'camera');
        arrived();
      },
      onAgain: () => {},
      onClose: () => here() && ((failed = ''), paint()),
      onFail(err) {
        if (!here()) return;
        console.warn('Câmera', err);
        if (live()) return showToast(tl('shotFail'), { kind: 'error' });
        failed = /NotFound|Overconstrained/.test(err?.name) ? 'none' : 'denied';
        paint();
      },
      onState: () => here() && paint(),
    });
    cam.setWait(C.wait);
    cam.setMic(C.mic);

    function start() {
      const again = failed;
      failed = '';
      shut = false;
      showWhile(cam.open(), stage, 'dots');
      // barrada na hora, sem dar tempo de ver nada mudar: diz que tentou
      if (again) setTimeout(() => here() && failed === again && showToast(tl('still'), { kind: 'error' }), 500);
    }
    function arrived() {
      eng.dropMedia('camera');
      shut = false;
      layout();
      update();
      paint();
      freshThumbs();
    }
    async function showPhoto(blob, key) {
      const { url, img } = await loadImageAsset(blob);
      if (here()) eng.setMedia(key, img);
      URL.revokeObjectURL(url);
    }
    /** A foto entra sem efeito nenhum: o efeito fica por cima, editável. */
    async function take(blob, flip) {
      const small = await shrinkPhoto(blob);
      const key = 'photo:' + (await savePhoto(small));
      if (!here()) return;
      await showPhoto(small, key);
      C.shot = { src: key, flip, zoom: C.zoom, format: format(), kept: false };
      cam.close();
      track('foto', 'camera');
      arrived();
    }
    function again() {
      dropShot();
      if (open === 'format') open = '';
      paint();
      start();
    }
    function dropShot() {
      clip?.close();
      clip = null;
      if (C.shot) eng.dropMedia(C.shot.src);
      C.shot = null;
    }
    const leave = () => openTab(prevTab() || 'grid-icons');

    // ---- guardar, salvar, compartilhar, Studio ----
    /** O mesmo formato de peça do Studio: ele abre inteira, com camada e efeitos soltos. */
    const snap = () => ({
      state: { format: format(), layers: layers(), stack: structuredClone(C.stack), style: C.sel.startsWith('style:') ? C.sel.slice(6) : '', motion: C.motion, drift: 0 },
      theme: patternState.themeKey || null,
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])], shapeForms: structuredClone(patternState.shapeForms || {}) },
      push: '', paint: '', stay: '',
      cam: { sel: C.sel, over: C.over },
    });
    async function keepIt() {
      if (!C.shot || C.shot.kept || C.shot.src === 'video') return;
      const shot = C.shot;
      try {
        eng.renderNow();
        const thumb = thumbFromCanvas(canvas);
        await addToGallery({ tab: 'camera', snap: snap(), thumb, ratio: ratio() });
        shot.kept = true;
        shot.ink = JSON.stringify(palette());
        lastThumb = thumb;
      } catch (err) {
        console.error(err);
        showToast(tl('keepFail'), { kind: 'error' });
      }
      paint();
    }
    const fileName = () => {
      const d = new Date();
      const two = (v) => String(v).padStart(2, '0');
      return `kata-camera-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    };
    const size = () => {
      const r = ratio();
      return r >= 1 ? [LONG, Math.round(LONG / r)] : [Math.round(LONG * r), LONG];
    };
    async function give(blob, name) {
      const file = new File([blob], name, { type: blob.type });
      if (!navigator.canShare?.({ files: [file] })) return downloadBlob(blob, name);
      const go = () => navigator.share({ files: [file] });
      await go().catch((err) => {
        if (err?.name === 'AbortError') return;
        // o preparo demorou e o toque já não vale mais: um toque novo resolve
        showToast(tl('shareNow'), { duration: 15000, actions: [[tl('shareGo'), () => go().catch((e) => e?.name !== 'AbortError' && downloadBlob(blob, name))]] });
      });
    }
    async function busy(fn) {
      if (working || !C.shot) return;
      working = true;
      paint();
      try {
        await fn();
      } catch (err) {
        console.error(err);
        if (here()) showToast(tl('saveFail'), { kind: 'error' });
      } finally {
        working = false;
        paint();
      }
    }
    const png = async () => {
      const blob = await eng.exportPNG(...size());
      if (!blob) throw new Error('PNG vazio');
      return blob;
    };
    const share = () => busy(async () => give(await png(), fileName() + '.png'));
    // no iPhone, "Salvar" abre a folha do sistema: é o único caminho até o app Fotos
    const save = (film) =>
      busy(async () => {
        track('baixou', 'camera');
        if (!film) {
          const blob = await png();
          return isApple() && shareable ? give(blob, fileName() + '.png') : saveImage(blob, fileName());
        }
        const c = clip && C.shot.src === 'video' ? clip : null;
        const size = videoSize(ratio());
        const res = await new Promise((r) =>
          eng.recordLoop(size, r, c ? { el: c.el, cue: c.cue, release: c.release, now: c.now, roll: c.roll, dur: Math.min(60, c.duration() || 60), onTime: (a, b) => ((working = `${Math.floor(a)}/${Math.round(b)} s`), say4(working)) } : null)
        );
        if (!here()) return;
        layout();
        if (!res?.blob?.size) throw new Error('vídeo vazio');
        const name = `${fileName()}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
        return isApple() && shareable ? give(res.blob, name) : downloadBlob(res.blob, name);
      });
    const say4 = (word) => {
      const s = bar.querySelector('.cm-save .control-button-label');
      if (s) s.textContent = word;
    };
    async function toStudio() {
      if (!C.shot || working) return;
      const p = { ...snap(), from: 'camera' };
      const { file } = C.shot;
      if (file) (await import('../studio/index.js')).lendClip(file);
      setPendingOpen('studio', p);
      openTab('studio');
    }
    /** Uma peça da Galeria: volta a foto, o efeito e as cores, tudo editável. */
    async function reopen(p) {
      const s = p?.state || {};
      const base = (Array.isArray(s.layers) && s.layers[0]) || {};
      const id = /^photo:([0-9a-f]{20})$/.exec(base.src || '')?.[1];
      const blob = id && (await loadPhoto(id).catch(() => null));
      if (!here()) return false;
      if (!blob) return showToast(tl('gone'), { kind: 'error', duration: 6000 }), false;
      if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
      if (Array.isArray(p.pattern?.colors) && p.pattern.colors.length) {
        patternState.themeKey = p.theme || 'custom';
        if (p.pattern.background) patternState.background = p.pattern.background;
        patternState.colors = structuredClone(p.pattern.colors);
        if (p.pattern.shapesAllowed?.length) patternState.shapesAllowed = [...p.pattern.shapesAllowed];
        patternState.shapeForms = cleanForms(p.pattern.shapeForms);
      }
      C.stack = cleanStack(s.stack);
      born = C.stack.map(bornAs);
      const sel = String(p.cam?.sel || '');
      const [kind, key] = sel.split(':');
      C.sel = (kind === 'style' && styleOf(key)) || (kind === 'fx' && FX[key]) ? sel : C.stack.length ? 'mine:' : 'none:';
      C.over = kind === 'style' && styleOf(key)?.over ? styleOf(key).over : null;
      C.motion = s.motion === true;
      C.pe = base.pe === '' || base.pe == null ? '' : base.pe;
      C.auto = false;
      if (kind === 'style' && styleOf(key)) ((C.list = 'style'), (C.group.style = STYLE_GROUPS.find((g) => g[3].split(' ').includes(key))?.[0] || C.group.style));
      if (kind === 'fx' && FX[key] && FX_GROUPS.some(([g]) => g === FX[key].g)) ((C.list = 'fx'), (C.group.fx = FX[key].g));
      await showPhoto(blob, base.src);
      C.shot = { src: base.src, flip: base.flip === true, zoom: Number.isFinite(base.zoom) ? Math.min(800, Math.max(100, base.zoom)) : 100, format: FORMATS[s.format] ? s.format : 'story', kept: true, ink: JSON.stringify(palette()) };
      return true;
    }

    // ---- gestos: tocar recolhe, arrastar pro lado troca, dois dedos aproximam ----
    const touches = new Map();
    let pinch = 0;
    let from = null;
    const zoomTo = (z) => {
      const v = Math.min(800, Math.max(100, z));
      if (C.shot) C.shot.zoom = v;
      else C.zoom = v;
      changed();
    };
    const zoomNow = () => (C.shot ? C.shot.zoom : C.zoom);
    const spread = () => {
      const [a, b] = [...touches.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    view.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      view.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      from = touches.size === 1 ? { x: e.clientX, y: e.clientY, at: performance.now() } : null;
      if (touches.size === 2) pinch = zoomNow() / Math.max(20, spread());
    });
    view.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) zoomTo(pinch * spread());
    });
    const lift = (e) => {
      touches.delete(e.pointerId);
      if (!from || e.type !== 'pointerup') return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      const quick = performance.now() - from.at < 600;
      from = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) return step(dx < 0 ? 1 : -1);
      if (!quick || Math.hypot(dx, dy) > 12) return;
      if (open) return toggleSheet(open);
      if (!full.matches) return;
      shut = !shut;
      paint();
      if (!shut) pump();
    };
    view.addEventListener('pointerup', lift);
    view.addEventListener('pointercancel', lift);
    view.addEventListener('wheel', (e) => (e.preventDefault(), zoomTo(zoomNow() * Math.exp(-e.deltaY / 500))), { passive: false });
    view.addEventListener('dblclick', () => fine.matches && zoomTo(100));

    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select, [role=slider], [contenteditable]')) return;
      if (e.key === 'Escape' && open) return toggleSheet(open);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') return e.preventDefault(), step(e.key === 'ArrowRight' ? 1 : -1);
      if (e.key !== ' ' || e.repeat || (e.target.closest?.('button') && e.target !== shutter)) return;
      e.preventDefault();
      if (!C.shot) shutter.click();
    };
    window.addEventListener('keydown', onKey);
    // Espaço no próprio disparador já virou foto no keydown
    shutter.addEventListener('keyup', (e) => e.key === ' ' && e.preventDefault());

    // saiu do navegador: solta a câmera; voltou, ela volta
    let resume = false;
    const onHide = () => {
      if (document.hidden && live() && !cam.isClip()) ((resume = true), cam.close(), paint());
      else if (!document.hidden && resume) ((resume = false), !C.shot && start());
    };
    document.addEventListener('visibilitychange', onHide);
    const onFull = () => (document.body.classList.toggle('cam-full', full.matches), paint(), layout());
    full.addEventListener('change', onFull);
    const sizes = new ResizeObserver(() => (layout(), eng.invalidate()));
    sizes.observe(stage);
    sizes.observe(panel);
    const offLang = onLangChange(() => (paintCats(), paintStrip(), paintSheet(), paint()));
    const offGal = onGalleryChange(paintLast);
    eng.onReady(() => here() && update());
    eng.onBaked?.(() => here() && (eng.invalidate(), pump()));

    up = true;
    paintCats();
    paintStrip();
    paintSheet();
    paint();
    layout();
    paintLast();

    cleanup = [
      () => cam.close(), () => clip?.close(), () => clearInterval(beat), () => clearTimeout(thumbT), () => clearTimeout(sayT), () => seen.disconnect(), () => sizes.disconnect(),
      () => window.removeEventListener('keydown', onKey), () => document.removeEventListener('visibilitychange', onHide), () => full.removeEventListener('change', onFull),
      offLang, offGal, rowScroll(root), () => eng.dispose(), () => document.body.classList.remove('cam-full'),
    ];

    // o que já tinha: peça da Galeria, a foto de antes, ou a câmera direto
    const piece = takePendingOpen('camera');
    takeOpenedId();
    if (piece && (await reopen(piece))) {
      paintCats();
      paintStrip();
      paintSheet();
      return arrived();
    }
    if (!piece && C.shot) {
      const { shot } = C;
      if (shot.file) {
        clip = await openClipFile(shot.file).catch(() => null);
        if (clip && here()) (eng.setMedia('video', clip.el, true), arrived());
        else if (here()) C.shot = null;
      } else {
        const blob = await loadPhoto(shot.src.slice(6)).catch(() => null);
        if (blob && here()) (await showPhoto(blob, shot.src), arrived());
        else if (here()) C.shot = null;
      }
      if (C.shot || !here()) return;
      paint();
    }
    // quem tocou em Câmera quer a câmera; quem só recarregou a página não leva um pedido de permissão na cara
    const said = await navigator.permissions?.query({ name: 'camera' }).then((p) => p.state, () => '');
    if (here() && (said === 'granted' || (said !== 'denied' && navigator.userActivation?.hasBeenActive))) start();
  },

  unmount() {
    engine = null;
    for (const fn of cleanup.splice(0)) fn();
  },
};
