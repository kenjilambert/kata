// Aba Textura: as formas do Kata bem pequenas, como pixel, redesenhando uma
// imagem (ruído, degradê, foto ou câmera). Mesmo painel das outras abas:
// Formato, Tema, Fonte, Textura, Distorção, Formas, Cores, Gerar paleta.
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { downloadBlob } from '../../core/export.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { openDrawCanvas } from '../../ui/drawCanvas.js';
import { showToast } from '../../ui/toast.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection, orderSections } from '../../ui/patternEditors.js';
import { createTextureEngine } from './engine.js';

const L = {
  pt: {
    source: 'Fonte', s_noise: 'Ruído', s_gradient: 'Degradê', s_image: 'Imagem', s_camera: 'Câmera',
    noise: 'Ruído', n_cloud: 'Nuvem', n_cells: 'Células', n_veins: 'Veios', n_grain: 'Grão', scale: 'Tamanho do ruído',
    upload: 'Enviar imagem', draw: 'Desenhar', pasteHint: 'Ou cole uma imagem (Ctrl+V).', noImage: 'Envie, cole ou desenhe uma imagem.',
    cameraOn: 'Ligar a câmera', cameraOff: 'Desligar a câmera', cameraFail: 'Não deu pra abrir a câmera',
    texture: 'Textura', mode: 'Jeito', m_tone: 'Forma por tom', m_halftone: 'Meio-tom', m_dither: 'Pontilhado', m_lines: 'Linhas',
    h_tone: 'Cada tom pede uma forma: as mais vazias no claro, as mais cheias no escuro.',
    h_halftone: 'A forma cresce onde a imagem é escura, como um meio-tom de jornal.',
    h_dither: 'Cada casa vira uma cor do tema; entre duas cores, um padrão mistura as duas.',
    h_lines: 'Linhas como gravura: mais grossas onde é escuro.',
    cell: 'Tamanho da forma', contrast: 'Contraste', bright: 'Brilho', invert: 'Inverter claro e escuro', mix: 'Misturar formas', turn: 'Girar formas',
    dist: 'Distorção', d_none: 'Nada', d_wave: 'Onda', d_flow: 'Fluxo', d_swirl: 'Redemoinho', d_glitch: 'Falha', d_mirror: 'Espelho', amount: 'Força',
    lens: 'Lente no mouse', lensHint: 'Passe o mouse na imagem: as formas embaixo dele crescem.',
    shapes: 'Formas', shapesHint: 'As mesmas formas do Azulejo. Na Forma por tom, cada forma ligada vira um tom.',
    colors: 'Cores', color: 'Cores', c_palette: 'Tema', c_two: 'Duas', c_image: 'Da imagem',
    motion: 'Em movimento', speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido',
    presetPick: 'Preset', presetDefault: 'Padrão', lucky: 'Sorte', png: 'PNG', record: 'Vídeo', recLoop: 'Gravando o loop…',
  },
  en: {
    source: 'Source', s_noise: 'Noise', s_gradient: 'Gradient', s_image: 'Image', s_camera: 'Camera',
    noise: 'Noise', n_cloud: 'Cloud', n_cells: 'Cells', n_veins: 'Veins', n_grain: 'Grain', scale: 'Noise size',
    upload: 'Upload image', draw: 'Draw', pasteHint: 'Or paste an image (Ctrl+V).', noImage: 'Upload, paste or draw an image.',
    cameraOn: 'Turn on the camera', cameraOff: 'Turn off the camera', cameraFail: "Couldn't open the camera",
    texture: 'Texture', mode: 'Style', m_tone: 'Shape by tone', m_halftone: 'Halftone', m_dither: 'Dither', m_lines: 'Lines',
    h_tone: 'Each tone asks for a shape: the emptiest in the light, the fullest in the dark.',
    h_halftone: 'The shape grows where the picture is dark, like newspaper halftone.',
    h_dither: 'Each tile becomes a theme color; between two colors, a pattern mixes them.',
    h_lines: 'Lines like an engraving: thicker where it is dark.',
    cell: 'Shape size', contrast: 'Contrast', bright: 'Brightness', invert: 'Swap light and dark', mix: 'Mix shapes', turn: 'Turn shapes',
    dist: 'Distortion', d_none: 'None', d_wave: 'Wave', d_flow: 'Flow', d_swirl: 'Swirl', d_glitch: 'Glitch', d_mirror: 'Mirror', amount: 'Strength',
    lens: 'Lens on the mouse', lensHint: 'Move the mouse over the picture: the shapes under it grow.',
    shapes: 'Shapes', shapesHint: 'The same shapes as Azulejo. In Shape by tone, each shape you turn on becomes a tone.',
    colors: 'Colors', color: 'Colors', c_palette: 'Theme', c_two: 'Two', c_image: 'From the image',
    motion: 'In motion', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast',
    presetPick: 'Preset', presetDefault: 'Default', lucky: 'Lucky', png: 'PNG', record: 'Video', recLoop: 'Recording the loop…',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k] ?? L.pt[k] ?? k;

const FORMATS = [
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];
const SPEEDS = { slow: 0.5, medium: 1, fast: 2 };

export const textureState = {
  format: 'portrait',
  source: 'noise',
  noise: 'cloud',
  scale: 3,
  mode: 'tone',
  cell: 14,
  contrast: 130,
  bright: 0,
  invert: false,
  mix: false,
  turn: false,
  dist: 'flow',
  amount: 35,
  lens: true,
  color: 'palette',
  motion: true,
  speed: 'medium',
  seed: 1,
};
const DEFAULT_STATE = structuredClone(textureState);

// cada preset mostra um jeito diferente
const PRESETS = [
  { id: 'cloud', name: { pt: 'Nuvem de formas', en: 'Shape cloud' }, state: { source: 'noise', noise: 'cloud', mode: 'tone', cell: 12, dist: 'flow', amount: 35 } },
  { id: 'stone', name: { pt: 'Pedra', en: 'Stone' }, state: { source: 'noise', noise: 'cells', scale: 4, mode: 'tone', cell: 10, dist: 'none', contrast: 150 } },
  { id: 'marble', name: { pt: 'Mármore', en: 'Marble' }, state: { source: 'noise', noise: 'veins', scale: 2.5, mode: 'dither', cell: 8, dist: 'flow', amount: 60 } },
  { id: 'news', name: { pt: 'Jornal', en: 'Newspaper' }, state: { source: 'gradient', mode: 'halftone', cell: 14, dist: 'wave', amount: 30, color: 'two' } },
  { id: 'engrave', name: { pt: 'Gravura', en: 'Engraving' }, state: { source: 'noise', noise: 'cloud', scale: 2, mode: 'lines', cell: 8, dist: 'flow', amount: 50 } },
  { id: 'glitch', name: { pt: 'Falha', en: 'Glitch' }, state: { source: 'noise', noise: 'veins', mode: 'dither', cell: 8, dist: 'glitch', amount: 70, mix: true } },
  { id: 'mirror', name: { pt: 'Caleidoscópio', en: 'Kaleidoscope' }, state: { source: 'noise', noise: 'cells', scale: 3, mode: 'halftone', cell: 12, dist: 'mirror', amount: 40, turn: true } },
  { id: 'grain', name: { pt: 'Grão', en: 'Grain' }, state: { source: 'noise', noise: 'grain', mode: 'tone', cell: 7, dist: 'swirl', amount: 60, mix: true, turn: true } },
];

let engine = null;
let cleanup = [];
let camStream = null;
let srcImage = null; // imagem enviada (fica entre trocas de aba)

export const textureModule = {
  id: 'texture',
  label: () => t('tabTexture'),

  async mount(container) {
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    const S = textureState;
    let destroyers = [];
    let presetSel = 'default';

    const root = document.createElement('div');
    root.className = 'mo-layout';
    const sidebar = document.createElement('div');
    sidebar.className = 'mo-controls vt-controls ob-controls';
    const stage = document.createElement('div');
    stage.className = 'mo-stage';
    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap ob-preview-wrap tx-preview';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.append(resultTitle, previewWrap);
    root.append(sidebar, stage);
    container.appendChild(root);

    try {
      engine = createTextureEngine(canvas);
    } catch (err) {
      console.error(err);
      previewWrap.textContent = 'WebGL2';
      return;
    }

    const ratio = () => (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio;
    function layout() {
      const r = ratio();
      previewWrap.style.aspectRatio = `${r}`;
      previewWrap.style.maxWidth = `${Math.round(window.innerHeight * 0.8 * r)}px`;
      previewWrap.style.width = '100%';
      const rect = previewWrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(200, rect.width) * dpr;
      engine.setSize(w, w / r);
    }
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    function update() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      engine.setOptions({
        ...S,
        cell: S.cell * dpr,
        speed: SPEEDS[S.speed] ?? 1,
        palette: paletteFromPattern(patternState, themeName()),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
      });
      resultTitle.textContent = `${t('tabTexture')} · ${tl('m_' + S.mode)} · ${themeName()}`;
    }

    // fonte: imagem e câmera
    function stopCamera() {
      camStream?.getTracks().forEach((tr) => tr.stop());
      camStream = null;
    }
    async function startCamera() {
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.srcObject = camStream;
        await v.play();
        engine.setSource(v);
        S.source = 'camera';
        update();
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('cameraFail'), { kind: 'error' });
      }
    }
    async function useImage(blob) {
      try {
        const { img } = await loadImageAsset(blob);
        srcImage = img;
        stopCamera();
        S.source = 'image';
        engine.setSource(img);
        update();
        buildSidebar();
      } catch (err) {
        console.error(err);
      }
    }
    function syncSource() {
      if (S.source === 'image' && srcImage) engine.setSource(srcImage);
      else if (S.source !== 'camera') engine.setSource(null);
    }
    const offPaste = listenForPaste(window, { onImage: useImage });

    // lente: o mouse por cima da imagem
    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const r = previewWrap.getBoundingClientRect();
      engine.setLens((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, S.lens);
    };
    const onLeave = () => engine.setLens(0.5, 0.5, false);
    previewWrap.addEventListener('pointermove', onMove);
    previewWrap.addEventListener('pointerleave', onLeave);

    const hint = (text) => {
      const el = document.createElement('p');
      el.className = 'control-hint';
      el.textContent = text;
      return el;
    };
    function seg(key, values, { rebuild = false, label } = {}) {
      return createSegmented({
        label: tl(label || key),
        options: values.map((v) => ({ value: v, label: tl(key === 'speed' ? v : `${(label || key).slice(0, 1)}_${v}`) })),
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update();
          if (rebuild) buildSidebar();
        },
      }).el;
    }
    const slider = (key, min, max, step, fmt = (v) => `${v}%`) =>
      createSlider({ label: tl(key), min, max, step, value: S[key], formatValue: fmt, onChange: (v) => ((S[key] = v), update()) }).el;
    const toggle = (key, rebuild = false) =>
      createToggleSwitch({ label: tl(key), value: S[key], onChange: (v) => ((S[key] = v), update(), rebuild && buildSidebar()) }).el;

    function lucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      if (S.source !== 'image' && S.source !== 'camera') S.source = pick(['noise', 'noise', 'noise', 'gradient']);
      S.noise = pick(['cloud', 'cells', 'veins', 'grain']);
      S.scale = pick([1.5, 2.5, 3, 4, 6]);
      S.mode = pick(['tone', 'tone', 'halftone', 'dither', 'lines']);
      S.cell = pick([5, 7, 9, 12, 16]);
      S.contrast = pick([100, 130, 160]);
      S.dist = pick(['none', 'wave', 'flow', 'flow', 'swirl', 'glitch', 'mirror']);
      S.amount = pick([20, 40, 60, 80]);
      S.mix = Math.random() < 0.4;
      S.turn = Math.random() < 0.4;
      S.invert = Math.random() < 0.2;
      S.color = pick(['palette', 'palette', 'two']);
      S.seed = 1 + Math.floor(Math.random() * 996);
      if (Math.random() < 0.4) applyTheme(pick(themeKeys.filter((x) => x !== 'blank')), themes);
      presetSel = '';
      update();
      buildSidebar();
    }

    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      const formatPicker = createFrameTilePicker({
        options: FORMATS.map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format,
        onChange: (v) => {
          S.format = v;
          layout();
          update();
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [formatPicker.el], { id: 'format' }));
      const themeSelect = createPatternTheme({ themes, onChange: () => (update(), buildSidebar()) });
      destroyers.push(themeSelect.destroy);
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));

      // fonte
      const srcEls = [
        createSegmented({
          label: tl('source'),
          options: ['noise', 'gradient', 'image', 'camera'].map((v) => ({ value: v, label: tl('s_' + v) })),
          value: S.source,
          onChange: (v) => {
            if (v === 'camera') return startCamera();
            stopCamera();
            S.source = v;
            syncSource();
            update();
            buildSidebar();
          },
        }).el,
      ];
      if (S.source === 'noise')
        srcEls.push(
          seg('noise', ['cloud', 'cells', 'veins', 'grain'], { rebuild: true }),
          createSlider({ label: tl('scale'), min: 1, max: 8, step: 0.5, value: S.scale, formatValue: (v) => `${v}`, onChange: (v) => ((S.scale = v), update()) }).el
        );
      if (S.source === 'image') {
        const file = document.createElement('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;
        file.addEventListener('change', () => file.files[0] && useImage(file.files[0]));
        const row = document.createElement('div');
        row.className = 'ob-dock-row';
        row.append(
          createButton({ label: tl('upload'), onClick: () => file.click() }).el,
          createButton({ label: tl('draw'), onClick: () => openDrawCanvas({ onConfirm: (blob) => useImage(blob), initialImageEl: srcImage || undefined }) }).el
        );
        srcEls.push(file, row, hint(srcImage ? tl('pasteHint') : tl('noImage') + ' ' + tl('pasteHint')));
      }
      if (S.source === 'camera')
        srcEls.push(createButton({ label: tl('cameraOff'), onClick: () => (stopCamera(), (S.source = 'noise'), syncSource(), update(), buildSidebar()) }).el);
      sidebar.appendChild(createSection(tl('source'), srcEls, { id: 'source' }));

      // textura
      const modeEls = [
        seg('mode', ['tone', 'halftone', 'dither', 'lines'], { rebuild: true }),
        hint(tl('h_' + S.mode)),
        createSlider({ label: tl('cell'), min: 3, max: 40, step: 1, value: S.cell, formatValue: (v) => `${v}px`, onChange: (v) => ((S.cell = v), update()) }).el,
        slider('contrast', 50, 250, 5),
        createSlider({ label: tl('bright'), min: -50, max: 50, step: 1, value: S.bright, formatValue: (v) => `${v > 0 ? '+' : ''}${v}`, onChange: (v) => ((S.bright = v), update()) }).el,
        toggle('invert'),
      ];
      if (S.mode !== 'lines' && S.mode !== 'tone') modeEls.push(toggle('mix'));
      if (S.mode !== 'lines') modeEls.push(toggle('turn'));
      sidebar.appendChild(createSection(tl('texture'), modeEls, { id: 'tx-texture' }));

      // distorção
      const distEls = [seg('dist', ['none', 'wave', 'flow', 'swirl', 'glitch', 'mirror'], { rebuild: true })];
      if (S.dist !== 'none') distEls.push(slider('amount', 0, 100, 5));
      distEls.push(toggle('lens'), hint(tl('lensHint')));
      sidebar.appendChild(createSection(tl('dist'), distEls, { id: 'tx-dist' }));

      // formas e cores: os blocos de todas as abas
      if (S.mode !== 'lines')
        sidebar.appendChild(createSection(tl('shapes'), [createPatternShapes({ onChange: update }), hint(tl('shapesHint'))], { id: 'shapes' }));
      const colorModes = ['palette', 'two', ...(S.source === 'image' || S.source === 'camera' ? ['image'] : [])];
      if (!colorModes.includes(S.color)) S.color = 'palette';
      sidebar.appendChild(
        createSection(tl('colors'), [seg('color', colorModes), ...createPatternColors({ onChange: update, onRebuild: buildSidebar })], { id: 'colors' })
      );
      sidebar.appendChild(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }));

      // movimento
      const motEls = [toggle('motion', true)];
      if (S.motion) motEls.push(seg('speed', ['slow', 'medium', 'fast'].map((v) => v), { label: 'speed' }));
      sidebar.appendChild(createSection(tl('motion'), motEls, { id: 'tx-motion' }));
      orderSections(sidebar, { rest: ['tx-motion'] });

      // dock
      const lang = getLang();
      const presetOpts = [{ value: 'default', label: tl('presetDefault') }, ...PRESETS.map((p) => ({ value: p.id, label: p.name[lang] || p.name.pt }))];
      const presetSelect = createSelect({
        label: tl('presetPick'),
        options: presetOpts,
        value: presetOpts.some((o) => o.value === presetSel) ? presetSel : 'default',
        onChange: (v) => {
          presetSel = v;
          const keep = { format: S.format, source: S.source };
          Object.assign(S, structuredClone(DEFAULT_STATE), keep);
          const p = PRESETS.find((x) => x.id === v);
          if (p) {
            const { source, ...rest } = p.state;
            Object.assign(S, structuredClone(rest));
            if (keep.source !== 'image' && keep.source !== 'camera' && source) S.source = source;
          }
          syncSource();
          update();
          buildSidebar();
        },
      });
      let recBtn;
      recBtn = createButton({
        label: engine.isRecording() ? tl('recLoop') : tl('record'),
        variant: 'primary',
        onClick: () => {
          if (engine.isRecording()) return;
          const lab = recBtn.el.querySelector('.control-button-label');
          if (!S.motion) {
            S.motion = true;
            update();
          }
          lab.textContent = tl('recLoop');
          recBtn.el.classList.add('is-busy');
          engine.recordLoop((res) => {
            lab.textContent = tl('record');
            recBtn.el.classList.remove('is-busy');
            if (res?.blob) downloadBlob(res.blob, `kata-textura-${S.mode}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
          });
        },
      });
      recBtn.el.classList.add('ob-video');
      const pngBtn = createButton({
        label: tl('png'),
        variant: 'primary',
        onClick: async () => {
          const blob = await engine.exportPNG(3000);
          if (blob) {
            downloadBlob(blob, `kata-textura-${S.mode}-${patternState.themeKey || 'kata'}.png`);
            flashExportSuccess(pngBtn.el);
          }
        },
      });
      const dock = document.createElement('div');
      dock.className = 'ob-dock';
      const r1 = document.createElement('div');
      r1.className = 'ob-dock-row ob-dock-presets';
      r1.append(presetSelect.el);
      const r2 = document.createElement('div');
      r2.className = 'ob-dock-row';
      r2.append(createButton({ label: tl('lucky'), onClick: lucky }).el, pngBtn.el, recBtn.el);
      dock.append(r1, r2);
      sidebar.appendChild(dock);
      sidebar.scrollTop = scrollTop;
    }

    if (S.source === 'camera') S.source = 'noise';
    syncSource();
    buildSidebar();
    layout();
    update();
    requestAnimationFrame(layout);

    let resizeRaf = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    };
    window.addEventListener('resize', onResize);
    const offLang = onLangChange(() => {
      buildSidebar();
      update();
    });
    cleanup = [
      () => window.removeEventListener('resize', onResize),
      offLang,
      offPaste,
      stopCamera,
      () => destroyers.forEach((d) => d()),
      () => previewWrap.removeEventListener('pointermove', onMove),
      () => previewWrap.removeEventListener('pointerleave', onLeave),
    ];
    window.__kataTexture = { state: S, engine, update, buildSidebar, layout, useImage };
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};
