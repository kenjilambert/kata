// Aba Ilusão (ilusão de ótica): figuras de ilusão de ótica, animadas, nas cores do tema do
// Kata. Mesmo jeito do painel do Objeto (tema e formato em cima, presets e
// exportar embaixo). Arrastar na imagem muda o centro da figura.
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { downloadBlob } from '../../core/export.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { createIllusionEngine, KINDS } from './engine.js';
import { PRESETS } from './presets.js';

const L = {
  pt: {
    themeFormat: 'Tema e formato', format: 'Formato', motionOn: 'Em movimento', figure: 'Figura', drawing: 'Desenho', colors: 'Cores', motion: 'Movimento',
    k_tunnel: 'Túnel', k_spiral: 'Espiral', k_wave: 'Onda', k_squares: 'Quadrados', k_bulge: 'Bolha', k_shimmer: 'Tremor', k_drift: 'Deriva',
    h_tunnel: 'Anéis que vêm na sua direção. Com xadrez, vira um tubo de quadradinhos.',
    h_spiral: 'Braços que giram pra dentro. Olhe pro meio uns segundos e depois pra outra coisa.',
    h_wave: 'Raios que ondulam: parece que a imagem respira.',
    h_squares: 'Quadrados um dentro do outro, cada um mais torto: parece um poço girando.',
    h_bulge: 'Uma esfera feita só de listras, girando na frente de listras retas.',
    h_shimmer: 'Tijolinhos deitados e em pé: o círculo parece flutuar e tremer.',
    h_drift: 'Borda clara de um lado, escura do outro: mesmo parado, parece que gira.',
    density: 'Listras', twist: 'Torção', waveShape: 'Forma da onda', curve: 'Curva', zigzag: 'Ziguezague', checker: 'Xadrez',
    repeat: 'Repetir', colorMode: 'Cores', c_two: 'Duas', c_ink: 'Com preto', c_colors: 'Só cores', driftColors: 'Na Deriva, as cores vêm do tema: fundo e forma em duas cores, bordas clara e escura.',
    speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido', reverse: 'Ao contrário',
    centerHint: 'Arraste na imagem pra mudar o centro.', recenter: 'Centralizar',
    presetPick: 'Preset', presetDefault: 'Padrão', lucky: 'Sorte', png: 'PNG', record: 'Vídeo', stop: 'Parar e baixar',
  },
  en: {
    themeFormat: 'Theme and format', format: 'Format', motionOn: 'Moving', figure: 'Figure', drawing: 'Drawing', colors: 'Colors', motion: 'Motion',
    k_tunnel: 'Tunnel', k_spiral: 'Spiral', k_wave: 'Wave', k_squares: 'Squares', k_bulge: 'Bubble', k_shimmer: 'Shimmer', k_drift: 'Drift',
    h_tunnel: 'Rings coming toward you. With checker on, it turns into a tube of squares.',
    h_spiral: 'Arms turning inward. Look at the middle for a few seconds, then at something else.',
    h_wave: 'Wavy rays: the picture seems to breathe.',
    h_squares: 'Squares inside squares, each one more twisted: it looks like a turning well.',
    h_bulge: 'A sphere made only of stripes, spinning in front of straight stripes.',
    h_shimmer: 'Bricks lying down and standing up: the circle seems to float and shake.',
    h_drift: 'A light edge on one side, a dark one on the other: even still, it seems to turn.',
    density: 'Stripes', twist: 'Twist', waveShape: 'Wave shape', curve: 'Curve', zigzag: 'Zigzag', checker: 'Checker',
    repeat: 'Repeat', colorMode: 'Colors', c_two: 'Two', c_ink: 'With black', c_colors: 'Colors only', driftColors: 'In Drift, the colors come from the theme: background and shape in two colors, light and dark edges.',
    speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast', reverse: 'Reverse',
    centerHint: 'Drag on the picture to move the center.', recenter: 'Center',
    presetPick: 'Preset', presetDefault: 'Default', lucky: 'Lucky', png: 'PNG', record: 'Video', stop: 'Stop and download',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k] ?? k;

const FORMATS = [
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];
const SPEEDS = { slow: 0.4, medium: 1, fast: 2 };

export const illusionState = {
  kind: 'spiral',
  density: 24,
  twist: 0.5,
  wave: 'curve',
  checker: false,
  repeat: 1,
  colorMode: 'ink',
  speed: 'medium',
  reverse: false,
  motion: true,
  center: [0, 0],
  format: 'portrait',
};
const DEFAULT_STATE = structuredClone(illusionState);

// desenho pequeno de cada figura (pro seletor)
const FIG_ICONS = {
  tunnel: '<circle cx="9" cy="9" r="7.5"/><circle cx="9" cy="9" r="4.6" fill="var(--panel,#141414)"/><circle cx="9" cy="9" r="2.2"/>',
  spiral: '<path d="M9 9m0-7.5a7.5 7.5 0 0 1 7.5 7.5h-3a4.5 4.5 0 0 0-4.5-4.5ZM9 16.5a7.5 7.5 0 0 1-7.5-7.5h3a4.5 4.5 0 0 0 4.5 4.5Z"/>',
  wave: '<path d="M1.5 5q3.75-3 7.5 0t7.5 0v3q-3.75 3-7.5 0t-7.5 0Zm0 7q3.75-3 7.5 0t7.5 0v3q-3.75 3-7.5 0t-7.5 0Z"/>',
  squares: '<path d="M2 2h14v14H2Zm3.2 3.8 9-1-1 9-9 1Z" fill-rule="evenodd"/><path d="M7 7h4v4H7Z"/>',
  bulge: '<path d="M2 2h1.6v14H2Zm12.4 0H16v14h-1.6Z"/><circle cx="9" cy="9" r="5.5"/>',
  shimmer: '<path d="M1.5 3h7v3h-7Zm8 3h7v3h-7Zm-8 6h7v3h-7Zm8-3h7v3h-7Z"/>',
  drift: '<circle cx="5" cy="5" r="3"/><circle cx="13" cy="5" r="3"/><circle cx="5" cy="13" r="3"/><circle cx="13" cy="13" r="3"/>',
};
function figIcon(k) {
  const span = document.createElement('span');
  span.innerHTML = `<svg viewBox="0 0 18 18" width="16" height="16" fill="currentColor">${FIG_ICONS[k]}</svg>`;
  return span;
}

let engine = null;
let cleanup = [];

export const illusionModule = {
  id: 'illusion',
  label: () => t('tabIllusion'),

  async mount(container) {
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    const S = illusionState;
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
    previewWrap.className = 'vt-preview-wrap ob-preview-wrap il-preview';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.append(resultTitle, previewWrap);
    root.append(sidebar, stage);
    container.appendChild(root);

    try {
      engine = createIllusionEngine(canvas);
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
      engine.setOptions({
        ...S,
        speed: SPEEDS[S.speed] ?? 1,
        palette: paletteFromPattern(patternState, themeName()),
      });
      resultTitle.textContent = `${t('tabIllusion')} · ${tl('k_' + S.kind)} · ${themeName()}`;
    }

    // arrastar na imagem = mover o centro da figura
    previewWrap.style.touchAction = 'none';
    function setCenterFrom(e) {
      const r = previewWrap.getBoundingClientRect();
      const s = Math.min(r.width, r.height) / 2;
      const x = (e.clientX - r.left - r.width / 2) / s;
      const y = -(e.clientY - r.top - r.height / 2) / s;
      const rep = S.repeat > 1 ? S.repeat : 1;
      // com repetição o centro vale dentro de cada pedaço
      const fold = (v) => (rep > 1 ? ((((v * rep) / 2 + 0.5) % 1) + 1) % 1 * 2 - 1 : v);
      S.center = [Math.max(-1.5, Math.min(1.5, fold(x))), Math.max(-1.5, Math.min(1.5, fold(y)))];
      update();
    }
    const onDown = (e) => {
      if (e.button > 0) return;
      previewWrap.setPointerCapture(e.pointerId);
      setCenterFrom(e);
      const move = (ev) => setCenterFrom(ev);
      const up = () => {
        previewWrap.removeEventListener('pointermove', move);
        previewWrap.removeEventListener('pointerup', up);
        previewWrap.removeEventListener('pointercancel', up);
        buildSidebar();
      };
      previewWrap.addEventListener('pointermove', move);
      previewWrap.addEventListener('pointerup', up);
      previewWrap.addEventListener('pointercancel', up);
    };
    previewWrap.addEventListener('pointerdown', onDown);

    // ---- controles ----
    function toggle(key, label) {
      return createToggleSwitch({ label: tl(label || key), value: S[key], onChange: (v) => ((S[key] = v), update()) }).el;
    }
    function seg(key, options, { rebuild = false, label, tiles = false } = {}) {
      return createSegmented({
        label: tl(label || key),
        options,
        tiles,
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update();
          if (rebuild) buildSidebar();
        },
      }).el;
    }
    function hint(text) {
      const p = document.createElement('p');
      p.className = 'ob-net-hint';
      p.textContent = text;
      return p;
    }

    function lucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      S.kind = pick(KINDS);
      S.density = 10 + Math.floor(Math.random() * 40);
      S.twist = Math.round(Math.random() * 100) / 100;
      S.wave = pick(['curve', 'zigzag']);
      S.checker = Math.random() < 0.5;
      S.repeat = Math.random() < 0.7 ? 1 : pick([2, 3]);
      S.colorMode = pick(['two', 'ink', 'ink', 'colors']);
      S.reverse = Math.random() < 0.3;
      S.center = Math.random() < 0.6 ? [0, 0] : [Math.round((Math.random() - 0.5) * 60) / 100, Math.round((Math.random() - 0.5) * 60) / 100];
      const k = themeKeys.filter((x) => x !== 'blank');
      if (Math.random() < 0.4) applyTheme(pick(k), themes);
      presetSel = '';
      update();
      buildSidebar();
    }

    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      // tema e formato
      const renderDots = (key) => {
        const wrap = document.createElement('span');
        wrap.className = 'theme-combo-preview';
        themePreviewColorsFor(key, themes).slice(0, 4).forEach((c) => {
          const d = document.createElement('span');
          d.className = 'theme-combo-dot';
          d.style.background = c;
          wrap.appendChild(d);
        });
        return wrap;
      };
      const themeSelect = createIconSelect({
        label: t('themeLabel'),
        options: [
          ...(patternState.themeKey === 'custom' ? [{ value: 'custom', label: t('customThemeLabel'), renderIcon: () => renderDots('custom') }] : []),
          ...themeKeys.map((key) => ({ value: key, label: t(`theme_${key}`), renderIcon: () => renderDots(key) })),
        ],
        value: patternState.themeKey ?? themeKeys[0],
        onChange: (v) => {
          if (v === 'custom') return;
          applyTheme(v, themes);
          update();
          buildSidebar();
        },
      });
      destroyers.push(themeSelect.destroy);
      const formatSeg = createSegmented({
        label: tl('format'),
        options: FORMATS.map((f) => ({ value: f.value, label: f.caption })),
        value: S.format,
        onChange: (v) => {
          S.format = v;
          layout();
          update();
        },
      }).el;
      sidebar.appendChild(createSection(tl('themeFormat'), [themeSelect.el, formatSeg], { id: 'il-theme' }));

      const pane = document.createElement('div');
      pane.className = 'ob-pane';
      const quick = document.createElement('div');
      quick.className = 'ob-quick';
      quick.append(toggle('motion', 'motionOn'), toggle('reverse'));
      pane.appendChild(quick);

      // figura
      const figEls = [
        seg('kind', KINDS.slice(0, 4).map((k) => ({ value: k, label: tl('k_' + k), renderIcon: () => figIcon(k) })), { rebuild: true, label: 'figure', tiles: true }),
      ];
      // a segunda linha de figuras é o mesmo seletor: o valor marcado só
      // aparece numa das duas (sete numa linha não cabe)
      const row2 = createSegmented({
        label: '',
        tiles: true,
        options: KINDS.slice(4).map((k) => ({ value: k, label: tl('k_' + k), renderIcon: () => figIcon(k) })),
        value: S.kind,
        onChange: (v) => {
          S.kind = v;
          update();
          buildSidebar();
        },
      }).el;
      row2.classList.add('il-row2');
      figEls.push(row2, hint(tl('h_' + S.kind)));
      pane.appendChild(createSection(tl('figure'), figEls, { id: 'il-figure' }));

      // desenho
      const drawEls = [
        createStepper({ label: tl('density'), min: 6, max: 64, step: 2, value: S.density, onChange: (v) => ((S.density = v), update()) }).el,
      ];
      if (['tunnel', 'spiral', 'wave', 'squares'].includes(S.kind) && !(S.kind === 'tunnel' && !S.checker))
        drawEls.push(
          createSlider({ label: tl('twist'), min: 0, max: 100, step: 1, value: Math.round(S.twist * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((S.twist = v / 100), update()) }).el
        );
      if (S.kind === 'wave')
        drawEls.push(seg('wave', [{ value: 'curve', label: tl('curve') }, { value: 'zigzag', label: tl('zigzag') }], { label: 'waveShape' }));
      if (S.kind === 'tunnel')
        drawEls.push(
          createToggleSwitch({ label: tl('checker'), value: S.checker, onChange: (v) => ((S.checker = v), update(), buildSidebar()) }).el
        );
      drawEls.push(seg('repeat', [1, 2, 3, 4].map((n) => ({ value: n, label: n === 1 ? '1' : `${n}×${n}` }))));
      const center = createButton({
        label: tl('recenter'),
        onClick: () => {
          S.center = [0, 0];
          update();
        },
      });
      drawEls.push(hint(tl('centerHint')), center.el);
      pane.appendChild(createSection(tl('drawing'), drawEls, { id: 'il-drawing' }));

      // cores
      const colEls = [];
      if (S.kind === 'drift') colEls.push(hint(tl('driftColors')));
      else colEls.push(seg('colorMode', [{ value: 'two', label: tl('c_two') }, { value: 'ink', label: tl('c_ink') }, { value: 'colors', label: tl('c_colors') }]));
      pane.appendChild(createSection(tl('colors'), colEls, { id: 'il-colors' }));

      // movimento
      if (S.motion)
        pane.appendChild(
          createSection(tl('motion'), [seg('speed', ['slow', 'medium', 'fast'].map((k) => ({ value: k, label: tl(k) })))], { id: 'il-motion' })
        );
      sidebar.appendChild(pane);

      // dock: presets e exportar
      const lang = getLang();
      const presetOpts = [
        { value: 'default', label: tl('presetDefault') },
        ...PRESETS.map((p) => ({ value: p.id, label: p.name[lang] || p.name.pt })),
      ];
      const presetSelect = createSelect({
        label: tl('presetPick'),
        options: presetOpts,
        value: presetOpts.some((o) => o.value === presetSel) ? presetSel : 'default',
        onChange: (v) => {
          presetSel = v;
          const keepFormat = S.format;
          Object.assign(S, structuredClone(DEFAULT_STATE), { format: keepFormat });
          const p = PRESETS.find((x) => x.id === v);
          if (p) {
            Object.assign(S, structuredClone(p.state));
            if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
          }
          update();
          buildSidebar();
        },
      });
      let recBtn;
      recBtn = createButton({
        label: engine.isRecording() ? tl('stop') : tl('record'),
        variant: 'primary',
        onClick: async () => {
          const lab = recBtn.el.querySelector('.control-button-label');
          if (engine.isRecording()) {
            const res = await engine.stopRecording();
            lab.textContent = tl('record');
            if (res?.blob) downloadBlob(res.blob, `kata-ilusao-${S.kind}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
          } else {
            if (!S.motion) {
              S.motion = true;
              update();
            }
            engine.startRecording();
            lab.textContent = tl('stop');
          }
        },
      });
      recBtn.el.classList.add('ob-video');
      const pngBtn = createButton({
        label: tl('png'),
        variant: 'primary',
        onClick: async () => {
          const blob = await engine.exportPNG(3000);
          if (blob) {
            downloadBlob(blob, `kata-ilusao-${S.kind}-${patternState.themeKey || 'kata'}.png`);
            flashExportSuccess(pngBtn.el);
          }
        },
      });
      const luckyBtn = createButton({ label: tl('lucky'), onClick: lucky });
      const dock = document.createElement('div');
      dock.className = 'ob-dock';
      const r1 = document.createElement('div');
      r1.className = 'ob-dock-row ob-dock-presets';
      r1.append(presetSelect.el);
      const r2 = document.createElement('div');
      r2.className = 'ob-dock-row';
      r2.append(luckyBtn.el, pngBtn.el, recBtn.el);
      dock.append(r1, r2);
      sidebar.appendChild(dock);
      sidebar.scrollTop = scrollTop;
    }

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
      () => destroyers.forEach((d) => d()),
      () => previewWrap.removeEventListener('pointerdown', onDown),
    ];
    // atalho pra testes/automação
    window.__kataIllusion = { state: S, engine, update, buildSidebar, layout };
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};
