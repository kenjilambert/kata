// Aba Fontes: escrever com as formas do Kata. O texto sai da fonte que a
// pessoa escolher (as do Kata, uma enviada, ou uma do computador) e cada
// pedaço da letra vira uma forma do Azulejo. Ou, em Só ícones, sem fonte
// nenhuma: letras desenhadas numa grade 5×7 de formas.
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { downloadBlob } from '../../core/export.js';
import { showToast } from '../../ui/toast.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection, orderSections } from '../../ui/patternEditors.js';
import { createTypeEngine } from './engine.js';

const L = {
  pt: {
    text: 'Texto', write: 'O que escrever', font: 'Fonte', weight: 'Peso', w300: 'Leve', w400: 'Normal', w500: 'Média', w700: 'Forte',
    upload: 'Enviar fonte', local: 'Fontes do computador', localPick: 'Do computador',
    uploadHint: 'TTF, OTF, WOFF ou WOFF2. Fica só nesta visita, não sai do seu computador.',
    noLocal: 'Seu navegador não deixa ver as fontes do computador. Use “Enviar fonte”.',
    localDenied: 'Sem permissão pras fontes do computador.', fontFail: 'Não deu pra abrir essa fonte.',
    fontAdded: 'Fonte pronta', localFound: 'fontes encontradas',
    f_kata: 'Kata (Space Grotesk)', f_sans: 'Sem serifa do sistema', f_serif: 'Serifada', f_mono: 'Mono',
    iconsNoFont: 'Só ícones não usa fonte: as letras são desenhadas numa grade de formas.',
    layout: 'Composição', size: 'Tamanho do texto', tracking: 'Entre letras', leading: 'Entre linhas',
    align: 'Alinhar', a_left: 'Esquerda', a_center: 'Centro', a_right: 'Direita',
    draw: 'Desenho', mode: 'Jeito', m_pixel: 'Pixel', m_fill: 'Preenchida', m_outline: 'Contorno', m_tone: 'Tom', m_icons: 'Só ícones',
    h_pixel: 'Uma grade de formas: liga a casa que cai dentro da letra.',
    h_fill: 'A letra no formato exato da fonte, preenchida com um ladrilho de formas.',
    h_outline: 'As formas andam pela borda da letra, em anéis pra dentro ou pra fora.',
    h_tone: 'A letra desfocada: as formas diminuem perto da borda e somem aos poucos.',
    h_icons: 'Cada letra é uma grade de 5×7 casas, e cada casa ligada é uma forma.',
    cell: 'Tamanho da casa', scale: 'Tamanho da forma', mix: 'Misturar formas', turn: 'Girar formas', t_none: 'Não', t_rhythm: 'Ritmo', t_random: 'Sorteio',
    corners: 'Arredondar as pontas', cornersHint: 'As casas da ponta viram um canto (quarto de círculo ou triângulo, se estiver ligado).',
    rings: 'Anéis', ringDir: 'Pra onde', r_in: 'Pra dentro', r_out: 'Pra fora', spacing: 'Espaço entre formas', follow: 'Seguir a borda', glow: 'Desfoque', crisp: 'Borda exata da fonte', solid: 'Letra cheia por baixo',
    backdrop: 'Formas no fundo', mixTone: 'Uma forma pra cada tom',
    shapes: 'Formas', shapesHint: 'As mesmas formas do Azulejo.',
    colors: 'Cores', colorBy: 'Cor por', c_cell: 'Casa', c_letter: 'Letra', c_line: 'Linha', c_tone: 'Tom', c_ring: 'Anel',
    motion: 'Movimento', anim: 'Animação', mo_none: 'Parado', mo_wave: 'Onda', mo_spin: 'Girar', mo_assemble: 'Montar', mo_type: 'Escrever', mo_breathe: 'Respirar',
    amount: 'Força', speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido',
    hover: 'Mouse', h_off: 'Nada', h_push: 'Empurra', h_grow: 'Cresce', h_spin: 'Gira',
    presetPick: 'Preset', presetDefault: 'Padrão', lucky: 'Sorte', png: 'PNG', svg: 'SVG', record: 'Vídeo', recLoop: 'Gravando o loop…',
    defaultText: 'KA\nTA',
  },
  en: {
    text: 'Text', write: 'What to write', font: 'Font', weight: 'Weight', w300: 'Light', w400: 'Regular', w500: 'Medium', w700: 'Bold',
    upload: 'Upload font', local: 'Fonts on this computer', localPick: 'On this computer',
    uploadHint: 'TTF, OTF, WOFF or WOFF2. Kept only for this visit; it never leaves your computer.',
    noLocal: "Your browser can't list this computer's fonts. Use “Upload font”.",
    localDenied: 'No permission for the computer fonts.', fontFail: "Couldn't open that font.",
    fontAdded: 'Font ready', localFound: 'fonts found',
    f_kata: 'Kata (Space Grotesk)', f_sans: 'System sans', f_serif: 'Serif', f_mono: 'Mono',
    iconsNoFont: 'Icons only uses no font: the letters are drawn on a grid of shapes.',
    layout: 'Layout', size: 'Text size', tracking: 'Letter spacing', leading: 'Line spacing',
    align: 'Align', a_left: 'Left', a_center: 'Center', a_right: 'Right',
    draw: 'Drawing', mode: 'Style', m_pixel: 'Pixel', m_fill: 'Filled', m_outline: 'Outline', m_tone: 'Tone', m_icons: 'Icons only',
    h_pixel: 'A grid of shapes: a tile turns on when it falls inside the letter.',
    h_fill: 'The letter in the exact shape of the font, filled with a tile of shapes.',
    h_outline: 'The shapes walk along the edge of the letter, in rings going in or out.',
    h_tone: 'The letter blurred: shapes shrink near the edge and fade away.',
    h_icons: 'Each letter is a 5×7 grid, and each tile that is on is a shape.',
    cell: 'Tile size', scale: 'Shape size', mix: 'Mix shapes', turn: 'Turn shapes', t_none: 'No', t_rhythm: 'Rhythm', t_random: 'Random',
    corners: 'Round the tips', cornersHint: 'Tiles at the tips become a corner (quarter circle or triangle, if on).',
    rings: 'Rings', ringDir: 'Which way', r_in: 'Inward', r_out: 'Outward', spacing: 'Space between shapes', follow: 'Follow the edge', glow: 'Blur', crisp: 'Exact font edge', solid: 'Solid letter behind',
    backdrop: 'Shapes in the background', mixTone: 'One shape per tone',
    shapes: 'Shapes', shapesHint: 'The same shapes as Azulejo.',
    colors: 'Colors', colorBy: 'Color by', c_cell: 'Tile', c_letter: 'Letter', c_line: 'Line', c_tone: 'Tone', c_ring: 'Ring',
    motion: 'Motion', anim: 'Animation', mo_none: 'Still', mo_wave: 'Wave', mo_spin: 'Spin', mo_assemble: 'Assemble', mo_type: 'Type', mo_breathe: 'Breathe',
    amount: 'Strength', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast',
    hover: 'Mouse', h_off: 'Nothing', h_push: 'Push', h_grow: 'Grow', h_spin: 'Spin',
    presetPick: 'Preset', presetDefault: 'Default', lucky: 'Lucky', png: 'PNG', svg: 'SVG', record: 'Video', recLoop: 'Recording the loop…',
    defaultText: 'KA\nTA',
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
const BASE_FONTS = [
  { value: 'Space Grotesk', key: 'f_kata' },
  { value: 'system-ui, sans-serif', key: 'f_sans' },
  { value: 'Georgia, "Times New Roman", serif', key: 'f_serif' },
  { value: 'ui-monospace, "Cascadia Mono", Consolas, monospace', key: 'f_mono' },
];
const MODES = ['pixel', 'fill', 'outline', 'tone', 'icons'];

export const typeState = {
  format: 'portrait',
  text: null, // null = o texto padrão do idioma
  font: 'Space Grotesk',
  weight: 700,
  size: 100,
  tracking: 0,
  leading: 100,
  align: 'center',
  mode: 'pixel',
  cell: 18,
  scale: 100,
  mix: true,
  turn: 'none',
  corners: true,
  rings: 1,
  ringDir: 'in',
  spacing: 110,
  follow: false,
  glow: 35,
  crisp: true,
  solid: false,
  backdrop: false,
  colorBy: 'cell',
  motion: 'wave',
  amount: 40,
  speed: 'medium',
  hover: 'push',
  seed: 1,
};
const DEFAULT_STATE = structuredClone(typeState);

// cada preset mostra um jeito diferente
const PRESETS = [
  { id: 'blocks', name: { pt: 'Blocos', en: 'Blocks' }, state: { mode: 'pixel', cell: 16, corners: true, motion: 'wave', amount: 30 } },
  { id: 'mosaic', name: { pt: 'Mosaico', en: 'Mosaic' }, state: { mode: 'pixel', cell: 12, mix: true, turn: 'random', corners: false, motion: 'spin', amount: 30, colorBy: 'cell' } },
  { id: 'tile', name: { pt: 'Ladrilho', en: 'Tile' }, state: { mode: 'fill', cell: 18, mix: true, crisp: true, solid: true, motion: 'none', colorBy: 'cell' } },
  { id: 'letters', name: { pt: 'Uma cor por letra', en: 'One color per letter' }, state: { mode: 'fill', cell: 12, crisp: true, colorBy: 'letter', motion: 'breathe', amount: 40 } },
  { id: 'ring', name: { pt: 'Anéis', en: 'Rings' }, state: { mode: 'outline', cell: 7, rings: 3, mix: true, colorBy: 'tone', motion: 'spin', amount: 20 } },
  { id: 'halo', name: { pt: 'Aura', en: 'Halo' }, state: { mode: 'outline', cell: 8, rings: 3, ringDir: 'out', spacing: 130, colorBy: 'tone', motion: 'breathe', amount: 40 } },
  { id: 'stitch', name: { pt: 'Costura', en: 'Stitch' }, state: { mode: 'outline', cell: 9, rings: 1, follow: true, spacing: 120, motion: 'wave', amount: 20 } },
  { id: 'fog', name: { pt: 'Neblina', en: 'Fog' }, state: { mode: 'tone', cell: 10, glow: 60, colorBy: 'tone', motion: 'breathe', amount: 30 } },
  { id: 'stamp', name: { pt: 'Carimbo', en: 'Stamp' }, state: { mode: 'tone', cell: 12, glow: 40, mix: true, motion: 'none' } },
  { id: 'arcade', name: { pt: 'Fliperama', en: 'Arcade' }, state: { mode: 'icons', corners: true, backdrop: true, motion: 'type', colorBy: 'letter' } },
  { id: 'swarm', name: { pt: 'Enxame', en: 'Swarm' }, state: { mode: 'pixel', cell: 12, mix: true, turn: 'rhythm', motion: 'assemble', amount: 50 } },
  { id: 'typed', name: { pt: 'Máquina de escrever', en: 'Typewriter' }, state: { mode: 'pixel', cell: 11, corners: true, motion: 'type', colorBy: 'line' } },
];

let engine = null;
let cleanup = [];
// fontes da pessoa (ficam entre trocas de aba, somem ao fechar a página)
const userFonts = []; // { value, label }
let localFonts = null; // nomes das famílias do computador
let uploadCount = 0;

export const typeModule = {
  id: 'type',
  label: () => t('tabType'),

  async mount(container) {
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    const S = typeState;
    let destroyers = [];
    let presetSel = 'default';
    let fontRev = 0;

    const root = document.createElement('div');
    root.className = 'mo-layout';
    const sidebar = document.createElement('div');
    sidebar.className = 'mo-controls vt-controls ob-controls';
    const stage = document.createElement('div');
    stage.className = 'mo-stage';
    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap ob-preview-wrap tp-preview';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.append(resultTitle, previewWrap);
    root.append(sidebar, stage);
    container.appendChild(root);

    engine = createTypeEngine(canvas);

    const ratio = () => (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio;
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    function layout() {
      const r = ratio();
      previewWrap.style.aspectRatio = `${r}`;
      previewWrap.style.maxWidth = `${Math.round(window.innerHeight * 0.8 * r)}px`;
      previewWrap.style.width = '100%';
      const rect = previewWrap.getBoundingClientRect();
      const w = Math.max(200, rect.width) * dpr();
      engine.setSize(w, w / r);
    }
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    const text = () => (S.text == null ? tl('defaultText') : S.text);
    function fontLabel(v) {
      const b = BASE_FONTS.find((f) => f.value === v);
      if (b) return tl(b.key);
      return userFonts.find((f) => f.value === v)?.label || v;
    }
    function update() {
      engine.setOptions({
        ...S,
        text: text(),
        cell: S.cell * dpr(),
        speed: SPEEDS[S.speed] ?? 1,
        fontRev,
        palette: paletteFromPattern(patternState, themeName()),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
      });
      resultTitle.textContent = `${t('tabType')} · ${tl('m_' + S.mode)} · ${S.mode === 'icons' ? '5×7' : fontLabel(S.font)} · ${themeName()}`;
    }
    // a fonte pode chegar depois: quando carregar, refaz a máscara
    function loadFont() {
      if (S.mode === 'icons') return;
      const fam = /[,"]/.test(S.font) ? S.font : `"${S.font}"`;
      document.fonts
        .load(`${S.weight} 100px ${fam}`, text() || 'A')
        .then(() => {
          fontRev++;
          update();
        })
        .catch(() => {});
    }

    // ---------- fontes da pessoa ----------
    async function addFontFile(file) {
      try {
        const name = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '');
        const family = `kata-up-${++uploadCount}`;
        const face = new FontFace(family, await file.arrayBuffer());
        await face.load();
        document.fonts.add(face);
        userFonts.push({ value: family, label: name });
        S.font = family;
        showToast(`${tl('fontAdded')}: ${name}`);
        loadFont();
        update();
        buildSidebar();
        return family;
      } catch (err) {
        console.error(err);
        showToast(tl('fontFail'), { kind: 'error' });
        return null;
      }
    }
    async function askLocalFonts() {
      if (!('queryLocalFonts' in window)) return showToast(tl('noLocal'), { kind: 'error' });
      try {
        const list = await window.queryLocalFonts();
        const fams = [...new Set(list.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
        if (!fams.length) return showToast(tl('localDenied'), { kind: 'error' });
        localFonts = fams;
        showToast(`${fams.length} ${tl('localFound')}`);
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('localDenied'), { kind: 'error' });
      }
    }

    // ---------- mouse ----------
    const onMove = (e) => {
      const r = previewWrap.getBoundingClientRect();
      engine.setPointer(((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height, true);
    };
    const onLeave = () => engine.setPointer(-1e4, -1e4, false);
    previewWrap.addEventListener('pointermove', onMove);
    previewWrap.addEventListener('pointerleave', onLeave);
    // arrastar um arquivo de fonte pra cima da imagem também funciona
    const onDragOver = (e) => {
      if ([...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file')) e.preventDefault();
    };
    const onDrop = (e) => {
      const f = [...(e.dataTransfer?.files || [])].find((x) => /\.(ttf|otf|woff2?)$/i.test(x.name));
      if (!f) return;
      e.preventDefault();
      addFontFile(f);
    };
    previewWrap.addEventListener('dragover', onDragOver);
    previewWrap.addEventListener('drop', onDrop);

    // ---------- controles ----------
    const hint = (txt) => {
      const el = document.createElement('p');
      el.className = 'control-hint';
      el.textContent = txt;
      return el;
    };
    function seg(key, values, { rebuild = false, prefix = key.slice(0, 1) + '_', label = key, after } = {}) {
      return createSegmented({
        label: tl(label),
        options: values.map((v) => ({ value: String(v), label: tl(prefix + v) })),
        value: String(S[key]),
        onChange: (v) => {
          S[key] = typeof DEFAULT_STATE[key] === 'number' ? +v : v;
          after?.();
          update();
          if (rebuild) buildSidebar();
        },
      }).el;
    }
    const slider = (key, min, max, step, fmt = (v) => `${v}%`, after) =>
      createSlider({ label: tl(key), min, max, step, value: S[key], formatValue: fmt, onChange: (v) => ((S[key] = v), after?.(), update()) }).el;
    const toggle = (key, rebuild = false) =>
      createToggleSwitch({ label: tl(key), value: S[key], onChange: (v) => ((S[key] = v), update(), rebuild && buildSidebar()) }).el;

    function lucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      S.mode = pick(MODES);
      S.cell = pick([8, 10, 12, 14, 18]);
      S.scale = pick([80, 90, 100, 100, 115]);
      S.mix = Math.random() < 0.5;
      S.turn = pick(['none', 'none', 'rhythm', 'random']);
      S.corners = Math.random() < 0.6;
      S.rings = pick([1, 2, 3]);
      S.follow = Math.random() < 0.3;
      S.glow = pick([30, 50, 80]);
      S.solid = Math.random() < 0.3;
      S.backdrop = Math.random() < 0.25;
      S.colorBy = pick(['cell', 'cell', 'letter', 'line', 'tone']);
      S.motion = pick(['none', 'wave', 'spin', 'assemble', 'type', 'breathe']);
      S.amount = pick([20, 40, 60]);
      S.weight = pick([400, 500, 700, 700]);
      S.tracking = pick([0, 0, 40, 100]);
      S.seed = 1 + Math.floor(Math.random() * 996);
      if (Math.random() < 0.4) applyTheme(pick(themeKeys.filter((x) => x !== 'blank')), themes);
      presetSel = '';
      loadFont();
      update();
      buildSidebar();
    }

    async function saveSVG(btn) {
      const blob = await engine.exportSVG();
      if (blob) {
        downloadBlob(blob, `kata-fontes-${S.mode}-${patternState.themeKey || 'kata'}.svg`);
        flashExportSuccess(btn.el);
      }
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

      // texto e fonte
      const area = document.createElement('textarea');
      area.className = 'preset-name-input';
      area.rows = 3;
      area.spellcheck = false;
      area.value = text();
      area.setAttribute('aria-label', tl('write'));
      Object.assign(area.style, { width: '100%', resize: 'vertical', minHeight: '64px', lineHeight: '1.35', fontSize: '15px', boxSizing: 'border-box' });
      let typing = 0;
      area.addEventListener('input', () => {
        S.text = area.value;
        clearTimeout(typing);
        typing = setTimeout(() => (update(), loadFont()), 120);
      });
      const areaWrap = document.createElement('label');
      areaWrap.className = 'control';
      const areaLabel = document.createElement('span');
      areaLabel.className = 'control-label';
      areaLabel.textContent = tl('write');
      areaWrap.append(areaLabel, area);
      const textEls = [areaWrap];
      if (S.mode === 'icons') textEls.push(hint(tl('iconsNoFont')));
      else {
        const fontOpts = [...BASE_FONTS.map((f) => ({ value: f.value, label: tl(f.key) })), ...userFonts];
        const inList = fontOpts.some((o) => o.value === S.font);
        textEls.push(
          createSelect({
            label: tl('font'),
            options: inList ? fontOpts : [...fontOpts, { value: S.font, label: S.font }],
            value: S.font,
            onChange: (v) => ((S.font = v), loadFont(), update(), buildSidebar()),
          }).el
        );
        if (localFonts)
          textEls.push(
            createSelect({
              label: tl('localPick'),
              options: [{ value: '', label: '—' }, ...localFonts.map((f) => ({ value: f, label: f }))],
              value: localFonts.includes(S.font) ? S.font : '',
              onChange: (v) => v && ((S.font = v), loadFont(), update(), buildSidebar()),
            }).el
          );
        textEls.push(seg('weight', [300, 400, 500, 700], { prefix: 'w', after: loadFont }));
        const file = document.createElement('input');
        file.type = 'file';
        file.accept = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';
        file.hidden = true;
        file.addEventListener('change', () => file.files[0] && addFontFile(file.files[0]));
        const row = document.createElement('div');
        row.className = 'ob-dock-row';
        row.append(createButton({ label: tl('upload'), onClick: () => file.click() }).el);
        if ('queryLocalFonts' in window) row.append(createButton({ label: tl('local'), onClick: askLocalFonts }).el);
        textEls.push(file, row, hint(tl('uploadHint')));
      }
      sidebar.appendChild(createSection(tl('text'), textEls, { id: 'source' }));

      // composição
      sidebar.appendChild(
        createSection(
          tl('layout'),
          [
            slider('size', 20, 100, 5),
            createSlider({ label: tl('tracking'), min: -100, max: 400, step: 10, value: S.tracking, formatValue: (v) => `${v > 0 ? '+' : ''}${v}`, onChange: (v) => ((S.tracking = v), update()) }).el,
            slider('leading', 70, 200, 5),
            seg('align', ['left', 'center', 'right']),
          ],
          { id: 'tp-layout' }
        )
      );

      // desenho
      const m = S.mode;
      const drawEls = [seg('mode', MODES, { rebuild: true }), hint(tl('h_' + m))];
      if (m !== 'icons') drawEls.push(createSlider({ label: tl('cell'), min: 4, max: 48, step: 1, value: S.cell, formatValue: (v) => `${v}px`, onChange: (v) => ((S.cell = v), update()) }).el);
      drawEls.push(slider('scale', 40, 140, 5));
      drawEls.push(createToggleSwitch({ label: tl(m === 'tone' ? 'mixTone' : 'mix'), value: S.mix, onChange: (v) => ((S.mix = v), update()) }).el);
      if (m !== 'fill' && !(m === 'outline' && S.follow)) drawEls.push(seg('turn', ['none', 'rhythm', 'random']));
      if (m === 'pixel' || m === 'icons') drawEls.push(toggle('corners', true), ...(S.corners ? [hint(tl('cornersHint'))] : []));
      if (m === 'outline')
        drawEls.push(
          createStepper({ label: tl('rings'), min: 1, max: 6, step: 1, value: S.rings, onChange: (v) => ((S.rings = v), update()) }).el,
          seg('ringDir', ['in', 'out'], { prefix: 'r_' }),
          slider('spacing', 70, 250, 10),
          toggle('follow', true)
        );
      if (m === 'tone') drawEls.push(slider('glow', 0, 100, 5));
      if (m === 'fill') drawEls.push(toggle('crisp'), toggle('solid'));
      drawEls.push(toggle('backdrop'));
      sidebar.appendChild(createSection(tl('draw'), drawEls, { id: 'tp-draw' }));

      // formas e cores: os blocos de todas as abas
      sidebar.appendChild(createSection(tl('shapes'), [createPatternShapes({ onChange: update }), hint(tl('shapesHint'))], { id: 'shapes' }));
      const byOpts = ['cell', 'letter', 'line', ...(m === 'tone' || m === 'outline' ? ['tone'] : [])];
      if (!byOpts.includes(S.colorBy)) S.colorBy = 'cell';
      const byEl = createSegmented({
        label: tl('colorBy'),
        options: byOpts.map((v) => ({ value: v, label: tl(v === 'tone' && m === 'outline' ? 'c_ring' : 'c_' + v) })),
        value: S.colorBy,
        onChange: (v) => ((S.colorBy = v), update()),
      }).el;
      sidebar.appendChild(createSection(tl('colors'), [byEl, ...createPatternColors({ onChange: update, onRebuild: buildSidebar })], { id: 'colors' }));
      sidebar.appendChild(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }));

      // movimento
      const motEls = [seg('motion', ['none', 'wave', 'spin', 'assemble', 'type', 'breathe'], { rebuild: true, prefix: 'mo_', label: 'anim' })];
      if (S.motion !== 'none') {
        if (S.motion !== 'type') motEls.push(slider('amount', 0, 100, 5));
        motEls.push(seg('speed', ['slow', 'medium', 'fast'], { prefix: '' }));
      }
      motEls.push(seg('hover', ['off', 'push', 'grow', 'spin'], { prefix: 'h_' }));
      sidebar.appendChild(createSection(tl('motion'), motEls, { id: 'tp-motion' }));
      orderSections(sidebar, { rest: ['tp-motion'] });

      // dock
      const lang = getLang();
      const presetOpts = [{ value: 'default', label: tl('presetDefault') }, ...PRESETS.map((p) => ({ value: p.id, label: p.name[lang] || p.name.pt }))];
      const presetSelect = createSelect({
        label: tl('presetPick'),
        options: presetOpts,
        value: presetOpts.some((o) => o.value === presetSel) ? presetSel : 'default',
        onChange: (v) => {
          presetSel = v;
          // o texto e a fonte são da pessoa: o preset não mexe
          const keep = { format: S.format, text: S.text, font: S.font };
          Object.assign(S, structuredClone(DEFAULT_STATE), keep);
          const p = PRESETS.find((x) => x.id === v);
          if (p) Object.assign(S, structuredClone(p.state));
          loadFont();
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
          if (S.motion === 'none') {
            S.motion = 'wave';
            update();
            buildSidebar();
          }
          lab.textContent = tl('recLoop');
          recBtn.el.classList.add('is-busy');
          engine.recordLoop((res) => {
            lab.textContent = tl('record');
            recBtn.el.classList.remove('is-busy');
            if (res?.blob) downloadBlob(res.blob, `kata-fontes-${S.mode}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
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
            downloadBlob(blob, `kata-fontes-${S.mode}-${patternState.themeKey || 'kata'}.png`);
            flashExportSuccess(pngBtn.el);
          }
        },
      });
      const svgBtn = createButton({ label: tl('svg'), onClick: () => saveSVG(svgBtn) });
      const dock = document.createElement('div');
      dock.className = 'ob-dock';
      const r1 = document.createElement('div');
      r1.className = 'ob-dock-row ob-dock-presets';
      r1.append(presetSelect.el);
      const r2 = document.createElement('div');
      r2.className = 'ob-dock-row';
      r2.append(createButton({ label: tl('lucky'), onClick: lucky }).el, svgBtn.el, pngBtn.el, recBtn.el);
      dock.append(r1, r2);
      sidebar.appendChild(dock);
      sidebar.scrollTop = scrollTop;
    }

    buildSidebar();
    layout();
    update();
    loadFont();
    engine.start();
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
      () => previewWrap.removeEventListener('pointermove', onMove),
      () => previewWrap.removeEventListener('pointerleave', onLeave),
      () => previewWrap.removeEventListener('dragover', onDragOver),
      () => previewWrap.removeEventListener('drop', onDrop),
    ];
    window.__kataType = { state: S, engine, update, buildSidebar, layout, addFontFile };
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};
