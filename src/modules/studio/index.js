// Studio: fotos por baixo, efeitos em sequência por cima, nas cores e nas
// formas do Kata. Mesmo painel das outras abas, com a lista de efeitos no meio.
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { showGlFail } from '../../ui/glFail.js';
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
import { getPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { takePendingImage, listGallery } from '../../core/gallery.js';
import { savePhoto, loadPhoto, shrinkPhoto, photoIdsIn, dropUnusedPhotos } from '../../core/photos.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { showToast } from '../../ui/toast.js';
import { leave } from '../../ui/motion.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection, orderSections } from '../../ui/patternEditors.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { createDock } from '../../ui/dock.js';
import { openVideo, isVideoFile } from '../texture/video.js';
import { createPhotoEngine, SAMPLES, XEROX } from './engine.js';
import { EFFECTS, FX, GROUPS, PATTERNS, PATTERN_GROUPS, P, WHERE, MAX_STACK, makeFx, cleanStack, randomValues, visible, paramIndex } from './effects.js';
import { STYLES, recipe, mixLocked, mutate } from './styles.js';
import { scoreResult } from './dither.js';
import { LAYOUTS, factsOf } from './poster.js';
import { POSTERS, LIME, posterPattern, posterFrame, shufflePoster, pickPoster } from './posters.js';
import { addFont, loadFonts, ownFonts, hasFont, fontCss, OWN_FONT } from '../../core/fonts.js';
import { zipFiles } from '../../core/zip.js';

const L = {
  pt: {
    photos: 'Fotos', addPhoto: 'Pôr outra foto por cima', upload: 'Enviar foto', video: 'Vídeo', camera: 'Câmera',
    photoHint: 'Também dá pra colar ou soltar na imagem. As fotos enviadas ficam neste navegador e não vão no link.',
    examples: 'Fotos de exemplo', s_eye: 'Olho', s_flower: 'Flor', s_marbles: 'Bolas', s_dunes: 'Dunas', s_cloth: 'Tecido', own: 'Sua foto', s_video: 'Vídeo', s_camera: 'Câmera',
    adjust: 'Ajustes da foto', blend: 'Mistura com a de baixo', op: 'Opacidade', tint: 'Tingir', zoom: 'Zoom', rot: 'Giro', auto: 'Acertar a luz', neg: 'Negativo', flip: 'Espelhar', cut: 'Tirar fundo', cutTol: 'Quanto tira', shape: 'Cortar num ícone', shapeN: 'Qual ícone',
    frame: 'Enquadrar', del: 'Tirar foto', up: 'Trazer pra cima', play: 'Tocar', pause: 'Pausar',
    drag: 'Arrastar na imagem', d_photo: 'Move a foto', d_center: 'Move o centro', d_push: 'Empurra', dragHint: 'A roda do mouse dá zoom na foto.', centerHint: 'O centro é de onde saem anéis, lentes e redemoinhos.', pushHint: 'Arraste pra puxar a imagem, como tinta fresca.',
    brush: 'Tamanho do dedo', clearPush: 'Desfazer empurrões',
    styles: 'Estilos', effects: 'Efeitos', addFx: '+ Efeito', closeFx: 'Fechar lista', where: 'Onde', on: 'Ligar ou desligar', lock: 'Travar: a Sorte não mexe', shuffle: 'Sortear este efeito', remove: 'Tirar efeito', move: 'Mudar a ordem (arraste, ou setas do teclado)', dup: 'Repetir efeito',
    fxHint: 'Os efeitos valem de cima pra baixo. Arraste pra mudar a ordem.', fxNone: 'Sem efeito: a foto aparece como ela é.', fxFull: 'Já são 12 efeitos, o limite.', pattern: 'Padrão', more: 'Mais padrões', less: 'Menos padrões', letters: 'Letras do padrão',
    text: 'Texto', textOn: 'Texto na imagem', textBox: 'O que escrever', tMode: 'Letra', t_0: 'Foto dentro', t_1: 'Cor', t_2: 'Negativo', ink: 'Cor da letra', inkOut: 'Cor de fora', font: 'Fonte', f_kata: 'Kata (Space Grotesk)', f_sans: 'Do sistema', f_serif: 'Serifada', f_mono: 'Mono', size: 'Tamanho', x: 'Pro lado', y: 'Pra baixo', lead: 'Espaço entre linhas', fit: 'Cada linha enche a largura', turn: 'Texto em pé', band: 'Faixa atrás', under: 'Efeitos passam no texto',
    shapes: 'Formas', shapesHint: 'As formas ligadas viram o pontilhado e as peças.', colors: 'Cores', motion: 'Movimento', move_: 'Animar', speed: 'Velocidade', slow: 'Lenta', medium: 'Média', fast: 'Rápida', amount: 'Quanto mexe', drift: 'Fotos passeiam',
    lucky: 'Sorte', variations: 'Variações', varTitle: 'Escolha uma variação', varHint: 'A do meio é a de agora. Efeitos travados não mudam.', varAgain: 'Outras 8', close: 'Fechar',
    png: 'PNG', svg: 'SVG', record: 'Vídeo', recLoop: 'Gravando…', recAt: '{a} de {b} s', recFail: 'Não deu pra gravar o vídeo neste navegador.', pngFail: 'Não deu pra salvar o PNG.', waitRec: 'Espere o vídeo terminar de gravar.',
    svgLast: 'O SVG precisa do Pontilhar como último efeito da lista.', svgWhere: 'Pro SVG, deixe o Pontilhar valendo na imagem toda.', svgPoint: 'Pro SVG, desligue "Ponto vira ícone".', svgText: 'Pro SVG, ligue "Efeitos passam no texto".', svgMany: 'São pontos demais pra um SVG. Aumente o tamanho do ponto.',
    badPhoto: 'Não deu pra abrir essa imagem.', badVideo: 'Não deu pra abrir esse vídeo.', cameraFail: 'Não deu pra abrir a câmera. Libere o acesso no navegador.', lost: 'A foto dessa peça não está mais neste navegador. Pus um exemplo no lugar.', noSave: 'A foto abriu, mas não coube no navegador: ela some quando você fechar.', none: 'Não',
    custom: 'Sua mistura',
    posters: 'Cartazes', postersHint: 'Cada um traz enquadramento, pontilhado, cores e barras. A Sorte sorteia entre eles enquanto um cartaz estiver em uso.', posterColors: 'Usar as cores do cartaz', layout: 'Composição', name: 'Nome', jp: 'Em japonês', num: 'Número', facts: 'Dados, um por linha', factsHint: 'O que vier depois de | vai pro lado direito.', fillFacts: 'Usar os dados desta peça', jpFont: 'Fonte do japonês', f_gothic: 'Reta', f_mincho: 'Com serifa', sendFont: 'Enviar fonte', pcFonts: 'Do computador', pcPick: 'Escolha uma fonte', fontsHint: 'A fonte fica só neste navegador. O link leva o nome dela.', noFont: 'Esta peça usa a fonte {n}, que não está neste navegador. Envie ela pra ver igual.', fontFail: 'Não deu pra abrir essa fonte.', fontDenied: 'O navegador não liberou as fontes do computador.', bars: 'Cores das barras', barsMix: 'Trocar cores das barras', stamp: 'Cor do carimbo', clear: 'PNG sem fundo', inks: 'Um PNG por cor', inksBusy: 'Separando…', svgPoster: 'O SVG não leva letra de cartaz nem xerox. Use o PNG.',
  },
  en: {
    photos: 'Photos', addPhoto: 'Put another photo on top', upload: 'Upload photo', video: 'Video', camera: 'Camera',
    photoHint: 'You can also paste or drop on the image. Uploaded photos stay in this browser and are not part of the link.',
    examples: 'Example photos', s_eye: 'Eye', s_flower: 'Flower', s_marbles: 'Balls', s_dunes: 'Dunes', s_cloth: 'Cloth', own: 'Your photo', s_video: 'Video', s_camera: 'Camera',
    adjust: 'Photo settings', blend: 'Mix with the one below', op: 'Opacity', tint: 'Tint', zoom: 'Zoom', rot: 'Turn', auto: 'Fix the light', neg: 'Negative', flip: 'Flip', cut: 'Remove background', cutTol: 'How much', shape: 'Crop to an icon', shapeN: 'Which icon',
    frame: 'Reframe', del: 'Remove photo', up: 'Bring forward', play: 'Play', pause: 'Pause',
    drag: 'Dragging on the image', d_photo: 'Moves photo', d_center: 'Moves center', d_push: 'Pushes', dragHint: 'The mouse wheel zooms the photo.', centerHint: 'The center is where rings, lenses and swirls start.', pushHint: 'Drag to pull the image like wet paint.',
    brush: 'Finger size', clearPush: 'Undo pushes',
    styles: 'Styles', effects: 'Effects', addFx: '+ Effect', closeFx: 'Close list', where: 'Where', on: 'Turn on or off', lock: 'Lock: Lucky leaves it alone', shuffle: 'Shuffle this effect', remove: 'Remove effect', move: 'Change order (drag, or arrow keys)', dup: 'Repeat effect',
    fxHint: 'Effects run from top to bottom. Drag to reorder.', fxNone: 'No effect: the photo shows as it is.', fxFull: 'That is 12 effects, the limit.', pattern: 'Pattern', more: 'More patterns', less: 'Fewer patterns', letters: 'Pattern letters',
    text: 'Text', textOn: 'Text on the image', textBox: 'What to write', tMode: 'Letter', t_0: 'Photo inside', t_1: 'Color', t_2: 'Negative', ink: 'Letter color', inkOut: 'Outside color', font: 'Font', f_kata: 'Kata (Space Grotesk)', f_sans: 'System', f_serif: 'Serif', f_mono: 'Mono', size: 'Size', x: 'Sideways', y: 'Down', lead: 'Line spacing', fit: 'Each line fills the width', turn: 'Vertical text', band: 'Band behind', under: 'Effects run over the text',
    shapes: 'Shapes', shapesHint: 'The shapes that are on become the dots and the tiles.', colors: 'Colors', motion: 'Motion', move_: 'Animate', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast', amount: 'How much', drift: 'Photos wander',
    lucky: 'Lucky', variations: 'Variations', varTitle: 'Pick a variation', varHint: 'The middle one is the current one. Locked effects stay the same.', varAgain: 'Another 8', close: 'Close',
    png: 'PNG', svg: 'SVG', record: 'Video', recLoop: 'Recording…', recAt: '{a} of {b} s', recFail: "Couldn't record video in this browser.", pngFail: "Couldn't save the PNG.", waitRec: 'Wait for the video to finish recording.',
    svgLast: 'SVG needs Dither as the last effect in the list.', svgWhere: 'For SVG, set Dither to the whole image.', svgPoint: 'For SVG, turn off "Dots become icons".', svgText: 'For SVG, turn on "Effects run over the text".', svgMany: 'Too many dots for an SVG. Make the dots bigger.',
    badPhoto: "Couldn't open that image.", badVideo: "Couldn't open that video.", cameraFail: "Couldn't open the camera. Allow access in the browser.", lost: "This piece's photo is no longer in this browser. An example took its place.", noSave: "The photo opened but didn't fit in the browser: it goes away when you close.", none: 'No',
    custom: 'Your mix',
    posters: 'Posters', postersHint: 'Each one brings framing, dither, colors and bars. Lucky picks among them while a poster is in use.', posterColors: 'Use the poster colors', layout: 'Layout', name: 'Name', jp: 'In Japanese', num: 'Number', facts: 'Facts, one per line', factsHint: 'Whatever comes after | goes to the right side.', fillFacts: "Use this piece's facts", jpFont: 'Japanese font', f_gothic: 'Plain', f_mincho: 'With serifs', sendFont: 'Upload font', pcFonts: 'From computer', pcPick: 'Pick a font', fontsHint: 'The font stays in this browser. The link carries only its name.', noFont: 'This piece uses the font {n}, which is not in this browser. Upload it to see the same.', fontFail: "Couldn't open that font.", fontDenied: "The browser didn't allow the computer's fonts.", bars: 'Bar colors', barsMix: 'Swap bar colors', stamp: 'Stamp color', clear: 'PNG without background', inks: 'One PNG per color', inksBusy: 'Splitting…', svgPoster: 'SVG leaves out poster type and xerox. Use the PNG.',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k] ?? k;
const nm = (pair) => pair[getLang() === 'en' ? 1 : 0];

export const BLENDS = [
  ['Só cobre', 'Just covers'], ['Escurece', 'Darkens'], ['Clareia', 'Lightens'], ['Mais claro vence', 'Lighter wins'], ['Mais escuro vence', 'Darker wins'],
  ['Diferença', 'Difference'], ['Contraste', 'Contrast'], ['Distorce a de baixo', 'Distorts the one below'], ['Só nos escuros', 'Only in darks'], ['Só nos claros', 'Only in lights'], ['Em peças do Kata', 'In Kata tiles'],
  ['Xerox escuro', 'Dark xerox'], ['Xerox claro', 'Light xerox'], ['Folha com janela', 'Paper with a window'],
];
const BLEND_ORDER = [10, 8, 9, 7, 11, 12, 13, 2, 1, 3, 4, 5, 6, 0];
const FORMATS = [
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
  { value: 'photo', ratio: 3 / 2, caption: '3:2' },
  { value: 'a3', ratio: 297 / 420, caption: 'A3' },
  { value: 'banner', ratio: 3, caption: '3:1' },
  { value: 'strip', ratio: 1 / 4, caption: '1:4' },
];
const SPEEDS = { slow: 0.5, medium: 1, fast: 2 };
const FONTS = { kata: 'Space Grotesk', sans: 'system-ui, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'ui-monospace, Consolas, monospace' };
const JP_FONTS = { gothic: '"Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif', mincho: '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", serif' };
const latinCss = (f) => (OWN_FONT.test(f) ? fontCss(f, '"Space Grotesk", sans-serif') : f === 'kata' ? '"Space Grotesk", system-ui, sans-serif' : FONTS[f]);
const japanCss = (f) => (OWN_FONT.test(f) ? fontCss(f, JP_FONTS.gothic) : JP_FONTS[f]);
const DRAGS = ['photo', 'center', 'push'];
const MAX_LAYERS = 4;
const REC_MAX = 60;

export const newLayer = (src, over = {}) => ({ src, x: 0, y: 0, zoom: 100, rot: 0, flip: false, op: 100, blend: 0, tint: 0, auto: true, neg: false, cut: 0, shape: 0, copy: false, ...over });
const newText = () => ({ on: false, text: 'KATA', mode: 0, ink: 0, size: 100, x: 0, y: 0, font: 'kata', fit: true, lead: 40, turn: 0, band: 0, under: true });
// bars vazio = as cores do tema, na ordem
const newPoster = () => ({ id: '', layout: 0, name: '', jp: '', num: '', facts: '', font: 'kata', jpFont: 'gothic', bars: [], stamp: '', colors: true });
export const defaultState = () => ({
  format: FILL_VALUE,
  layers: [newLayer('sample:eye')],
  stack: STYLES[0].stack(),
  style: 'kata',
  text: newText(),
  poster: newPoster(),
  letters: 'KATA',
  drag: 'photo',
  brush: 22,
  center: [0, 0],
  motion: false,
  speed: 'medium',
  amount: 60,
  drift: 30,
});
const photoState = defaultState();
let push = '';

// ---- o que veio de um link ----
const LAYER_RANGES = { x: [-200, 200, 0.1], y: [-200, 200, 0.1], zoom: [10, 2000, 1], rot: [-180, 180, 1], op: [0, 100, 5], blend: [0, BLENDS.length - 1, 1], tint: [0, 8, 1], cut: [0, 100, 5], shape: [0, 16, 1] };
const TEXT_RANGES = { mode: [0, 2, 1], ink: [0, 8, 1], size: [10, 300, 1], x: [-100, 100, 1], y: [-100, 100, 1], lead: [-50, 200, 5], turn: [0, 1, 1], band: [0, 9, 1] };
const RANGES = { brush: [5, 60, 1], amount: [0, 100, 5], drift: [0, 100, 5] };
const clampTo = ([min, max, step], v, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round((Math.round(v / step) * step) * 1000) / 1000)) : def);
function take(base, from, ranges) {
  const out = { ...base };
  for (const k of Object.keys(base)) {
    if (ranges[k]) out[k] = clampTo(ranges[k], from?.[k], base[k]);
    else if (typeof base[k] === 'boolean' && typeof from?.[k] === 'boolean') out[k] = from[k];
  }
  return out;
}
const SRC = /^(sample:(eye|flower|marbles|dunes|cloth)|photo:[0-9a-f]{20}|video|camera)$/;
/** Deixa um estado qualquer dentro dos limites da aba. */
export function cleanState(s) {
  const d = defaultState();
  const out = take(d, s, RANGES);
  out.format = [FILL_VALUE, ...FORMATS.map((f) => f.value)].includes(s?.format) ? s.format : d.format;
  out.layers = (Array.isArray(s?.layers) ? s.layers : []).slice(0, MAX_LAYERS).map((l) => ({ ...take(newLayer(''), l, LAYER_RANGES), src: SRC.test(l?.src) ? l.src : 'sample:eye' }));
  if (!out.layers.length) out.layers = d.layers;
  out.stack = Array.isArray(s?.stack) ? cleanStack(s.stack) : d.stack;
  out.style = STYLES.some((x) => x.id === s?.style) ? s.style : '';
  out.text = take(d.text, s?.text, TEXT_RANGES);
  out.text.text = String(s?.text?.text ?? d.text.text).slice(0, 200);
  const fontOk = (f, set, def) => (typeof f === 'string' && (Object.hasOwn(set, f) || OWN_FONT.test(f)) ? f : def);
  out.text.font = fontOk(s?.text?.font, FONTS, 'kata');
  const pp = s?.poster || {};
  out.poster = {
    ...newPoster(),
    id: POSTERS.some((x) => x.id === pp.id) ? pp.id : '',
    layout: Number.isInteger(pp.layout) && LAYOUTS[pp.layout] ? pp.layout : 0,
    ...Object.fromEntries(Object.entries(POSTER_TEXT).map(([k, max]) => [k, String(pp[k] ?? '').slice(0, max)])),
    font: fontOk(pp.font, FONTS, 'kata'),
    jpFont: fontOk(pp.jpFont, JP_FONTS, 'gothic'),
    bars: (Array.isArray(pp.bars) ? pp.bars : []).filter(isHex).slice(0, 12),
    stamp: isHex(pp.stamp) ? pp.stamp : '',
    colors: pp.colors !== false,
  };
  out.letters = String(s?.letters ?? d.letters).slice(0, 16);
  out.drag = DRAGS.includes(s?.drag) ? s.drag : 'photo';
  out.speed = Object.hasOwn(SPEEDS, s?.speed) ? s.speed : 'medium';
  out.center = [0, 1].map((i) => clampTo([-100, 100, 0.1], s?.center?.[i], 0));
  return out;
}
const POSTER_TEXT = { name: 60, jp: 24, num: 8, facts: 300 };
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
const plain = (s) => s.replace(/['`]/g, '’').replace(/"/g, '”').replace(/[<>]/g, '');
function forLink(p) {
  p.push = '';
  p.state.layers.forEach((l) => !l.src.startsWith('sample:') && (l.src = 'sample:eye'));
  p.state.text.text = plain(p.state.text.text);
  p.state.letters = plain(p.state.letters);
  for (const k of Object.keys(POSTER_TEXT)) p.state.poster[k] = plain(p.state.poster[k]);
  return p;
}
function cleanLink(p, themes) {
  if (!p?.state) return null;
  const pat = p.pattern || {};
  const state = cleanState(p.state);
  state.layers.forEach((l) => !l.src.startsWith('sample:') && (l.src = 'sample:eye'));
  return {
    state,
    theme: p.theme && Object.hasOwn(themes, p.theme) ? p.theme : 'custom',
    pattern: {
      background: isHex(pat.background) ? pat.background : '',
      colors: (pat.colors || []).filter((c) => isHex(c?.color)).map((c) => ({ color: c.color, weight: Math.min(10, Math.max(0, Number.isFinite(c.weight) ? c.weight : 1)) })),
      shapesAllowed: (pat.shapesAllowed || []).filter((k) => Object.hasOwn(SHAPES, k)),
    },
    push: '',
  };
}

let engine = null;
let cleanup = [];
let camStream = null;
let camReq = 0;
let clipFile = null; // o vídeo enviado continua entre trocas de aba
const blobs = new Map(); // fotos já abertas nesta visita, por número
let swept = false;
const folded = new Map(); // seções que a pessoa abriu ou fechou
const sec = (title, els, id, closed = false) => createSection(title, els, { id, collapsed: folded.get(id) ?? closed, onToggleCollapse: (v) => folded.set(id, v) });

const svg = (d, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  grip: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4h4v4H7zM13 4h4v4h-4zM7 10h4v4H7zM13 10h4v4h-4zM7 16h4v4H7zM13 16h4v4h-4z"/></svg>`,
  shuffle: svg('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  lock: svg('<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'),
  open: svg('<path d="M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 6.6-1.6"/>'),
  copy: svg('<path d="M8 8h12v12H8zM4 16V4h12"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'),
};
function iconBtn(icon, label, onClick, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = ('ph-icon ' + cls).trim();
  b.innerHTML = ICON[icon];
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}
const div = (cls, ...kids) => {
  const e = document.createElement('div');
  e.className = cls;
  e.append(...kids.filter(Boolean));
  return e;
};
const hint = (text) => {
  const el = document.createElement('p');
  el.className = 'control-hint';
  el.textContent = text;
  return el;
};
const labelOf = (text) => {
  const el = document.createElement('span');
  el.className = 'control-label';
  el.textContent = text;
  return el;
};

export const studioModule = {
  id: 'studio',
  label: () => t('tabStudio'),

  async mount(container) {
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    const S = photoState;
    let destroyers = [];
    let exportSec = null;
    let recBtn = null;
    let pngBtn = null;
    let sel = 0; // foto escolhida
    let openFx = S.stack.at(-1) || null; // efeito aberto na lista
    let picking = false; // lista de efeitos pra somar
    let morePats = false;

    const sidebar = div('mo-controls vt-controls ob-controls');
    const stage = div('mo-stage');
    const resultTitle = div('mo-result-title');
    const previewWrap = div('vt-preview-wrap ob-preview-wrap ph-preview');
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.append(resultTitle, previewWrap);
    const root = div('mo-layout', sidebar, stage);
    container.appendChild(root);

    try {
      engine = createPhotoEngine(canvas);
    } catch (err) {
      console.error(err);
      showGlFail(previewWrap, 'fail');
      return;
    }
    const eng = engine;
    const here = () => engine === eng; // ainda nesta aba?
    eng.onContextLost(() => previewWrap.isConnected && showGlFail(previewWrap, 'lost'));

    // ---- tamanho ----
    const isFull = () => document.fullscreenElement === previewWrap;
    const ratio = () => (S.format === FILL_VALUE ? (isFull() ? Math.max(0.4, Math.min(2.6, window.innerWidth / window.innerHeight)) : fillRatio(stage, previewWrap)) : (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio);
    const LIVE_PIXELS = 1.6e6;
    let shownRatio = 1;
    let relayout = false;
    function layout() {
      if (!here()) return;
      canvas.style.objectFit = isFull() ? 'contain' : '';
      relayout = eng.isRecording();
      if (relayout) return;
      const r = (shownRatio = ratio());
      fitPreview(stage, previewWrap, r);
      const rect = previewWrap.getBoundingClientRect();
      const w = Math.max(200, isFull() ? Math.min(rect.width, rect.height * r) : rect.width);
      const k = Math.max(0.5, Math.min(Math.min(2, window.devicePixelRatio || 1), Math.sqrt(LIVE_PIXELS / Math.max(1, (w * w) / r))));
      eng.setSize(w * k, (w * k) / r);
      exportSec?.refresh();
    }

    // ---- estado → motor ----
    const themeName = () => {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    };
    const palette = () => paletteFromPattern(patternState, themeName());
    const textFor = (T) => ({ ...T, font: latinCss(T.font) });
    const themeHex = () => [...palette().colors].slice(0, 8);
    const posterFor = (T = S.poster) => ({
      layout: T.layout, name: T.name, jp: T.jp, num: T.num, facts: T.facts,
      fontCss: [700, latinCss(T.font)], jpCss: [T.jpFont === 'mincho' ? 600 : 800, japanCss(T.jpFont)],
      bars: T.bars.length ? T.bars : [palette().bg, ...themeHex()], stamp: T.stamp || themeHex()[0] || '#ea4530',
    });
    const styleName = () => (S.poster.id ? nm(POSTERS.find((x) => x.id === S.poster.id).n) : S.style ? nm(STYLES.find((x) => x.id === S.style).n) : tl('custom'));
    function update() {
      if (!here()) return;
      eng.setOptions({
        layers: S.layers,
        stack: S.stack,
        center: S.center,
        letters: S.letters,
        text: textFor(S.text),
        poster: posterFor(),
        motion: S.motion,
        speed: SPEEDS[S.speed],
        amount: S.amount,
        drift: S.drift,
        palette: palette(),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
      });
      resultTitle.textContent = [t('tabStudio'), styleName(), themeName()].join(' · ');
      history?.recordSoon();
      freshThumbs();
    }
    // mexeu num efeito à mão: deixa de ser o estilo pronto
    function touched() {
      if (S.style || S.poster.id) {
        S.style = '';
        S.poster.id = '';
        markStyle();
      }
      update();
    }

    // ---- fotos ----
    async function ensure(src) {
      if (src.startsWith('sample:')) return !!eng.sample(src.slice(7));
      if (eng.hasMedia(src)) return true;
      if (!src.startsWith('photo:')) return false;
      const id = src.slice(6);
      const blob = blobs.get(id) || (await loadPhoto(id).catch(() => null));
      if (!blob) return false;
      const { url, img } = await loadImageAsset(blob);
      if (here()) eng.setMedia(src, img);
      URL.revokeObjectURL(url);
      blobs.set(id, blob);
      return true;
    }
    // depois de trocar o estado inteiro: abre o que falta, e o que sumiu vira exemplo
    let ensureReq = 0;
    async function ensureAll() {
      const req = ++ensureReq;
      let missing = false;
      const used = S.layers.map((l) => l.src);
      if (!used.includes('camera')) stopCamera();
      if (!used.includes('video')) closeClip();
      else if (!clip && clipFile) await openClip(clipFile).catch(() => {});
      for (const l of [...S.layers]) {
        const ok = await ensure(l.src).catch(() => false);
        if (req !== ensureReq || !here()) return;
        if (!ok) {
          missing = true;
          l.src = 'sample:eye';
          eng.sample('eye');
        }
      }
      if (missing) showToast(tl('lost'), { duration: 5000 });
      update();
      buildSidebar();
    }
    // põe o assunto da foto no centro do quadro, sem deixar borda vazia
    // at: onde o assunto cai no quadro. cover: aumenta o zoom até a foto girada
    // cobrir tudo. Devolve o centro dos efeitos (o assunto).
    function place(l, { at = [0.5, 0.5], cover = false, asp = shownRatio || 1 } = {}) {
      const m = eng.media(l.src);
      if (!m?.info) return [0, 0];
      const a = (l.rot * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const need = [asp * Math.abs(c) + Math.abs(s), asp * Math.abs(s) + Math.abs(c)];
      const unit = Math.max(asp / m.aspect, 1);
      if (cover) l.zoom = Math.round(Math.max(l.zoom, 101 * Math.max(need[0] / (unit * m.aspect), need[1] / unit)));
      const h = unit * (l.zoom / 100);
      const spare = [(h * m.aspect - need[0]) / 2, (h - need[1]) / 2].map((v) => Math.max(0, v));
      // contas com y pra cima, na medida em que a altura do quadro é 1
      const [fx, fy] = m.info.focus;
      const F = [(fx - 0.5) * h * m.aspect * (l.flip ? -1 : 1), (0.5 - fy) * h];
      const A = [(at[0] - 0.5) * asp, 0.5 - at[1]];
      const back = ([x, y]) => [c * x + s * y, -s * x + c * y];
      const want = back(F).map((v, i) => A[i] - v);
      const D = [c * want[0] - s * want[1], s * want[0] + c * want[1]].map((v, i) => Math.min(spare[i], Math.max(-spare[i], v)));
      const pos = back(D);
      l.x = Math.round((pos[0] / asp) * 1000) / 10;
      l.y = Math.round(-pos[1] * 1000) / 10;
      const seenAt = back(F).map((v, i) => v + pos[i]);
      return [(seenAt[0] / asp) * 200, -seenAt[1] * 200].map((v) => Math.round(Math.min(90, Math.max(-90, v)) * 10) / 10);
    }
    function frame(l) {
      const center = place(l);
      if (l === S.layers[0]) S.center = center;
    }
    function setSource(i, src) {
      const l = S.layers[i];
      if (!l) return;
      const was = l.src;
      l.src = src;
      l.copy = false;
      // as cópias feitas por um estilo acompanham a foto de baixo
      S.layers.forEach((o) => o.copy && o.src === was && (o.src = src));
      l.zoom = 100;
      l.rot = 0;
      frame(l);
      const used = S.layers.map((o) => o.src);
      if (!used.includes('camera')) stopCamera();
      if (!used.includes('video')) closeClip();
      update();
      buildSidebar();
      history.record();
    }
    async function usePhoto(blob, i = sel) {
      if (busyRec()) return;
      try {
        const small = await shrinkPhoto(blob);
        const { url, img } = await loadImageAsset(small);
        let id = null;
        try {
          id = await savePhoto(small);
        } catch (err) {
          console.warn('Foto: sem guardar', err);
          id = Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
          showToast(tl('noSave'), { duration: 5000 });
        }
        if (here()) {
          blobs.set(id, small);
          eng.setMedia('photo:' + id, img);
          setSource(Math.min(i, S.layers.length - 1), 'photo:' + id);
        }
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error(err);
        if (here()) showToast(tl('badPhoto'), { kind: 'error' });
      }
    }
    async function useFiles(files) {
      const v = files.find(isVideoFile);
      if (v) return useVideo(v);
      const imgs = files.filter((f) => f.type.startsWith('image/')).slice(0, MAX_LAYERS);
      for (let k = 0; k < imgs.length; k++) {
        // várias de uma vez: a primeira troca a escolhida, as outras entram por cima
        if (k && S.layers.length < MAX_LAYERS) {
          S.layers.push(newLayer(S.layers[sel].src, { blend: BLEND_ORDER[k - 1] }));
          sel = S.layers.length - 1;
        } else if (k) break;
        await usePhoto(imgs[k], sel);
      }
    }
    function stopCamera() {
      camReq++;
      camStream?.getTracks().forEach((tr) => tr.stop());
      camStream = null;
      if (here()) eng.dropMedia('camera');
    }
    async function useCamera() {
      if (busyRec()) return;
      const req = ++camReq;
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.srcObject = stream;
        await v.play();
        if (req !== camReq || !here()) return stream.getTracks().forEach((tr) => tr.stop());
        camStream?.getTracks().forEach((tr) => tr.stop());
        camStream = stream;
        eng.setMedia('camera', v, true);
        setSource(sel, 'camera');
      } catch (err) {
        stream?.getTracks().forEach((tr) => tr.stop());
        if (req !== camReq || !here()) return;
        console.error(err);
        showToast(tl('cameraFail'), { kind: 'error' });
      }
    }
    let clip = null;
    let clipReq = 0;
    function closeClip() {
      clipReq++;
      clip?.close();
      clip = null;
      if (here()) eng.dropMedia('video');
    }
    async function openClip(file) {
      const req = ++clipReq;
      const next = await openVideo(file);
      if (req !== clipReq || !here()) return next.close(), false;
      clip?.close();
      clip = next;
      clipFile = file;
      eng.setMedia('video', clip.el, true);
      return true;
    }
    async function useVideo(file) {
      if (busyRec()) return;
      try {
        if (await openClip(file)) setSource(sel, 'video');
      } catch (err) {
        console.warn('Foto: vídeo', err);
        if (here()) showToast(tl('badVideo'), { kind: 'error', duration: 5000 });
      }
    }
    function busyRec() {
      const on = eng.isRecording();
      if (on) showToast(tl('waitRec'));
      return on;
    }

    // ---- miniaturas: uma por quadro, só do que está à vista ----
    const thumbs = new Set(); // { cv, make, key }
    const cache = new Map(); // chave → ImageData
    let thumbRaf = 0;
    let thumbTimer = 0;
    let look = ''; // muda quando a foto, as cores ou as formas mudam
    const lookKey = () => JSON.stringify([S.layers[0], S.center, patternState.colors, patternState.background, patternState.shapesAllowed, S.letters, S.poster.name, S.poster.jp, S.poster.num, S.poster.facts, S.poster.font, S.poster.jpFont, S.poster.colors, eng.iconCount()]);
    function freshThumbs() {
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(() => {
        if (!here()) return;
        const k = lookKey();
        if (k !== look) {
          look = k;
          cache.clear();
          thumbs.forEach((x) => (x.done = false));
        }
        pumpThumbs();
      }, 220);
    }
    const seen = new IntersectionObserver((list) => {
      for (const e of list) for (const x of thumbs) if (x.cv === e.target) x.see = e.isIntersecting;
      pumpThumbs();
    });
    function pumpThumbs() {
      if (thumbRaf || !here()) return;
      thumbRaf = requestAnimationFrame(() => {
        thumbRaf = 0;
        if (!here() || eng.isRecording()) return;
        const until = performance.now() + 9;
        for (const x of thumbs) {
          if (x.done || !x.see || !x.cv.isConnected) continue;
          if (performance.now() > until) return pumpThumbs();
          x.done = true;
          let img = cache.get(x.key);
          if (!img) {
            img = eng.mini(x.cv.width, x.cv.height, x.make());
            if (!img) continue;
            cache.set(x.key, img);
          }
          x.cv.getContext('2d').putImageData(img, 0, 0);
          x.cv.classList.add('is-ready');
        }
      });
    }
    function thumbCanvas(key, w, h, make) {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const x = { cv, key: `${key}|${w}x${h}`, make, done: false, see: false };
      thumbs.add(x);
      seen.observe(cv);
      return cv;
    }
    const clearThumbs = () => (seen.disconnect(), thumbs.clear());
    // as fotos de baixo pra uma miniatura, com a cópia que o estilo pede
    const baseLayers = (over) => {
      const own = S.layers.filter((l) => !l.copy);
      const first = own[0] || S.layers[0];
      if (!over) return [first];
      return [first, newLayer(own[1]?.src || first.src, { ...over, copy: true })];
    };
    function tileButton({ label, canvas: cv, on, onClick, cls = '' }) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = ('ph-tile ' + cls).trim();
      b.classList.toggle('is-on', !!on);
      b.setAttribute('aria-pressed', String(!!on));
      const s = document.createElement('span');
      s.textContent = label;
      b.append(cv, s);
      b.title = label;
      b.addEventListener('click', onClick);
      return b;
    }

    // ---- estilos, sorte e variações ----
    let styleTiles = [];
    let posterTiles = [];
    const markStyle = () => {
      for (const [list, on] of [[styleTiles, S.style], [posterTiles, S.poster.id]])
        list.forEach(({ id, el }) => (el.classList.toggle('is-on', id === on), el.setAttribute('aria-pressed', String(id === on))));
    };
    // duas fotos da pessoa já lá: o estilo só muda como a de cima se mistura
    function overLayers(over) {
      const own = S.layers.filter((l) => !l.copy);
      if (!over) return own;
      if (own.length > 1) return own.map((l, i) => (i === 1 ? { ...l, blend: over.blend, tint: over.tint || 0, neg: !!over.neg } : l));
      return [own[0], newLayer(own[0].src, { x: own[0].x, y: own[0].y, ...over, copy: true })];
    }
    function useStyle(st) {
      history.record();
      S.style = st.id;
      S.poster.id = '';
      S.stack = mixLocked(S.stack, st.stack());
      S.layers = overLayers(st.over);
      sel = Math.min(sel, S.layers.length - 1);
      openFx = S.stack.at(-1);
      update();
      buildSidebar();
      history.record();
    }
    // ---- cartazes ----
    // a peça inteira de um cartaz, sem aplicar: serve pra miniatura e pra Sorte
    function makePoster(p, { rnd = null, asp = shownRatio } = {}) {
      const { stack, bars } = rnd ? shufflePoster(p, rnd) : { stack: p.stack(), bars: [...p.bars] };
      const f = posterFrame(p, rnd);
      const own = S.layers.filter((l) => !l.copy);
      const first = { ...own[0], zoom: f.zoom, rot: f.rot, flip: false };
      const center = place(first, { at: f.at, cover: true, asp });
      const layers = [first];
      if (own[1]) layers.push(...own.slice(1).map((l, i) => (i || !p.over ? l : { ...l, blend: p.over.blend })));
      else if (p.over) layers.push(newLayer(first.src, { ...p.over, copy: true }));
      // com as cores do tema, as barras também saem dele
      const own2 = S.poster.colors;
      const pattern = own2 ? posterPattern(p) : null;
      const poster = { ...S.poster, id: p.id, layout: p.layout, bars: own2 ? bars : [], stamp: own2 ? p.pal[1] : '' };
      return { p, stack, layers, center, pattern, poster };
    }
    function usePoster(made) {
      history.record();
      if (S.format === FILL_VALUE) {
        S.format = 'poster';
        layout();
        made = makePoster(made.p);
      }
      applyPoster(made);
    }
    function applyPoster({ p, stack, layers, center, pattern, poster }) {
      S.stack = mixLocked(S.stack, stack);
      S.layers = layers;
      S.center = center;
      S.poster = poster;
      S.style = '';
      S.text.on = false;
      if (pattern) {
        patternState.background = pattern.background;
        patternState.colors = pattern.colors;
        patternState.themeKey = 'custom';
      }
      sel = Math.min(sel, S.layers.length - 1);
      openFx = S.stack.at(-1);
      update();
      buildSidebar();
      history.record();
    }
    const miniOf = (made, w, h, unit) =>
      eng.mini(w, h, {
        stack: made.stack, layers: made.layers, center: made.center, text: null, poster: posterFor(made.poster), unit,
        ...(made.pattern ? { palette: { bg: made.pattern.background, colors: made.pattern.colors.map((c) => c.color) } } : {}),
      });
    // quatro candidatos, fica o que melhor mostra a foto e usa mais cores
    function luckyPoster() {
      history.record();
      const long = 150;
      const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
      const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
      const src = eng.mini(w, h, { stack: [], text: null, poster: null });
      let best = null;
      for (let i = 0; i < 4; i++) {
        const made = makePoster(pickPoster(S.poster.id), { rnd: Math.random });
        const out = miniOf({ ...made, poster: { ...made.poster, layout: 0 } }, w, h);
        if (!out || !src) break;
        const score = scoreResult(out.data, src.data, w, h) + Math.random() * 0.12;
        if (!best || score > best.score) best = { score, made };
      }
      if (best) applyPoster(best.made);
    }
    // sorteia várias receitas, mede cada uma numa miniatura e fica com a melhor
    function lucky() {
      if (busyRec()) return;
      if (S.poster.layout && S.poster.id) return luckyPoster();
      history.record();
      const long = 150;
      const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
      const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
      const src = eng.mini(w, h, { stack: [], text: null });
      let best = null;
      const until = performance.now() + 420;
      for (let i = 0; i < 9 && (i < 3 || performance.now() < until); i++) {
        const over = Math.random() < 0.3 ? { blend: [10, 8, 9, 7, 2][Math.floor(Math.random() * 5)], zoom: 130 + Math.floor(Math.random() * 14) * 10, flip: Math.random() < 0.5, neg: Math.random() < 0.3, tint: Math.floor(Math.random() * 4) } : null;
        const stack = mixLocked(S.stack, recipe());
        const layers = overLayers(over);
        const out = eng.mini(w, h, { stack, layers, text: null });
        if (!out || !src) break;
        const score = scoreResult(out.data, src.data, w, h) + Math.random() * 0.08;
        if (!best || score > best.score) best = { score, stack, layers };
      }
      if (!best) return;
      S.stack = best.stack;
      S.layers = best.layers;
      S.style = '';
      S.poster.id = '';
      if (Math.random() < 0.35) applyTheme(themeKeys.filter((x) => x !== 'blank')[Math.floor(Math.random() * (themeKeys.length - 1))], themes);
      sel = Math.min(sel, S.layers.length - 1);
      openFx = S.stack.at(-1);
      update();
      buildSidebar();
      history.record();
    }
    let closeVariations = null;
    function openVariations() {
      if (busyRec() || closeVariations) return;
      const overlay = div('draw-overlay');
      const modal = div('draw-modal il-var-modal');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-label', tl('varTitle'));
      modal.style.setProperty('--il-var-ratio', String(shownRatio));
      const title = document.createElement('span');
      title.className = 'draw-modal-title';
      title.textContent = tl('varTitle');
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'draw-close-btn';
      close.textContent = '×';
      close.setAttribute('aria-label', tl('close'));
      const grid = div('il-var-grid');
      modal.append(div('draw-modal-header', title, close), grid, hint(tl('varHint')), div('ob-dock-row', createButton({ label: tl('varAgain'), onClick: () => fill() }).el));
      overlay.appendChild(modal);
      document.body.appendChild(overlay);
      let run = 0;
      const finish = (chosen, quiet) => {
        if (!closeVariations) return;
        closeVariations = null;
        run++;
        document.removeEventListener('keydown', onKey, true);
        if (quiet) overlay.remove();
        else leave(overlay, modal, () => overlay.remove());
        if (!chosen || quiet || !here()) return;
        history.record();
        S.stack = chosen;
        S.style = '';
        S.poster.id = '';
        openFx = S.stack.at(-1);
        update();
        buildSidebar();
        history.record();
      };
      closeVariations = (quiet) => finish(null, quiet);
      const onKey = (e) => {
        if (e.key === 'Escape') finish(null);
        else if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      };
      document.addEventListener('keydown', onKey, true);
      close.addEventListener('click', () => finish(null));
      overlay.addEventListener('click', (e) => e.target === overlay && finish(null));
      function fill() {
        const mine = ++run;
        grid.innerHTML = '';
        const long = 420;
        const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
        const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
        const jobs = Array.from({ length: 9 }, (_, i) => {
          const stack = i === 4 ? S.stack : mutate(S.stack);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'il-var-item ph-var' + (i === 4 ? ' is-current' : '');
          b.setAttribute('aria-label', `${tl('variations')} ${i + 1}`);
          b.addEventListener('click', () => finish(i === 4 ? null : stack));
          grid.appendChild(b);
          return [b, stack];
        });
        // a de agora primeiro, uma por quadro
        const step = () => {
          if (mine !== run || !here()) return;
          const j = jobs.shift();
          if (!j) return;
          const img = eng.mini(w, h, { stack: j[1], unit: (long / 900) * 1.35 });
          if (img) j[0].appendChild(eng.toCanvas(img));
          requestAnimationFrame(step);
        };
        step();
      }
      fill();
      close.focus({ preventScroll: true });
    }

    // ---- histórico, link e Galeria ----
    const snap = () => ({
      state: structuredClone(S),
      theme: patternState.themeKey || null,
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])] },
      push: here() ? eng.getPush() : push,
    });
    let history = null;
    history = createHistory({
      id: 'studio',
      capture: snap,
      restore: (p) => {
        if (!p || typeof p.state !== 'object') return;
        const openAt = S.stack.indexOf(openFx);
        const { format } = S;
        Object.assign(S, cleanState(p.state));
        if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
        if (p.pattern && Array.isArray(p.pattern.colors) && p.pattern.colors.length) {
          patternState.themeKey = p.theme || 'custom';
          if (p.pattern.background) patternState.background = p.pattern.background;
          patternState.colors = structuredClone(p.pattern.colors);
          if (Array.isArray(p.pattern.shapesAllowed) && p.pattern.shapesAllowed.length) patternState.shapesAllowed = [...p.pattern.shapesAllowed];
        }
        eng.setPush(typeof p.push === 'string' ? p.push : '');
        sel = Math.min(sel, S.layers.length - 1);
        openFx = S.stack[openAt] || S.stack.at(-1) || null;
        if (format !== S.format) layout();
        if (S.layers.every((l) => eng.hasMedia(l.src))) {
          update();
          buildSidebar();
        } else ensureAll();
        checkFonts();
      },
      canvas: () => canvas,
      exportBlob: async (long) => {
        const b = await makePng(long);
        if (!b) throw Object.assign(new Error('Foto: sem imagem'), { quiet: eng.isRecording() });
        return b;
      },
      actions: {
        lucky: () => lucky(),
        png: () => savePng(),
        pause: () => {
          S.motion = !S.motion;
          update();
          buildSidebar();
        },
      },
      stage: () => previewWrap,
      forLink,
      cleanLink: (p) => cleanLink(p, themes),
    });
    const offKeys = history.listenKeys();

    // ---- arrastar, empurrar e zoom ----
    const pointAt = (e) => {
      const r = previewWrap.getBoundingClientRect();
      const k = isFull() ? Math.min(r.width / canvas.width, r.height / canvas.height) : 0;
      const w = k ? canvas.width * k : r.width;
      const h = k ? canvas.height * k : r.height;
      return [(e.clientX - r.left - (r.width - w) / 2) / w, (e.clientY - r.top - (r.height - h) / 2) / h];
    };
    const fingers = new Map();
    let gap = 0;
    let moved = false;
    const r1 = (v) => Math.round(v * 10) / 10;
    // zoom em volta do ponto do mouse, sem limite apertado
    function zoomAt([x, y], k) {
      const l = S.layers[sel];
      const next = Math.min(2000, Math.max(10, l.zoom * k));
      const f = next / l.zoom;
      const px = (x - 0.5) * 100;
      const py = (y - 0.5) * 100;
      l.x = r1(Math.min(200, Math.max(-200, px - (px - l.x) * f)));
      l.y = r1(Math.min(200, Math.max(-200, py - (py - l.y) * f)));
      l.zoom = Math.round(next * 10) / 10;
      paintZoom();
      update();
    }
    const onDown = (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      try {
        previewWrap.setPointerCapture(e.pointerId);
      } catch {}
      fingers.set(e.pointerId, pointAt(e));
      gap = 0;
      if (S.drag === 'center' && fingers.size === 1) onMove(e);
    };
    const onMove = (e) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const now = pointAt(e);
      fingers.set(e.pointerId, now);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()];
        const d = Math.hypot((a[0] - b[0]) * shownRatio, a[1] - b[1]);
        if (gap) zoomAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d / gap);
        gap = d;
        moved = true;
        return;
      }
      const dx = now[0] - was[0];
      const dy = now[1] - was[1];
      if (S.drag === 'center') S.center = [r1(Math.min(100, Math.max(-100, (now[0] - 0.5) * 200))), r1(Math.min(100, Math.max(-100, (now[1] - 0.5) * 200)))];
      else if (S.drag === 'push') {
        if (dx || dy) eng.pushAt(now[0], 1 - now[1], dx, -dy, S.brush / 100);
      } else {
        const l = S.layers[sel];
        l.x = r1(Math.min(200, Math.max(-200, l.x + dx * 100)));
        l.y = r1(Math.min(200, Math.max(-200, l.y + dy * 100)));
      }
      moved = true;
      if (S.drag !== 'push') update();
    };
    const onUp = (e) => {
      if (!fingers.delete(e.pointerId)) return;
      gap = 0;
      if (fingers.size || !moved) return;
      moved = false;
      history.record();
      if (S.drag === 'push') buildSidebar();
    };
    let wheelTimer = 0;
    const onWheel = (e) => {
      e.preventDefault();
      zoomAt(pointAt(e), Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => here() && history.record(), 350);
    };
    previewWrap.style.touchAction = 'none';
    previewWrap.addEventListener('pointerdown', onDown);
    previewWrap.addEventListener('pointermove', onMove);
    previewWrap.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    const offPaste = listenForPaste(window, { onImage: (b) => usePhoto(b) });
    const onPasteVideo = (e) => {
      const f = [...(e.clipboardData?.files || [])].find(isVideoFile);
      if (f) useVideo(f);
    };
    window.addEventListener('paste', onPasteVideo);
    const onDragOver = (e) => e.preventDefault();
    const onDrop = (e) => {
      e.preventDefault();
      useFiles([...(e.dataTransfer?.files || [])]);
    };
    stage.addEventListener('dragover', onDragOver);
    stage.addEventListener('drop', onDrop);

    // ---- arquivos ----
    async function makePng(long) {
      if (busyRec()) return null;
      return eng.exportPNG(...sizeFor(shownRatio, long));
    }
    const fileName = () => `kata-studio-${S.poster.id || S.style || 'mistura'}-${patternState.themeKey || 'kata'}`;
    let savingPng = false;
    async function savePng() {
      if (savingPng || busyRec()) return;
      savingPng = true;
      try {
        const blob = await makePng(getPngSize());
        if (!blob) throw new Error('PNG vazio');
        downloadBlob(blob, fileName() + '.png');
        flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        savingPng = false;
      }
    }
    function saveSvg(btn) {
      if (busyRec()) return;
      if (S.text.on && !S.text.under) return showToast(tl('svgText'));
      if (S.poster.layout || S.layers.some((l, i) => i && l.on !== false && l.blend >= XEROX)) return showToast(tl('svgPoster'), { duration: 5000 });
      const res = eng.exportSVG();
      if (res.why) return showToast(tl({ last: 'svgLast', where: 'svgWhere', point: 'svgPoint', many: 'svgMany' }[res.why]), { duration: 5000 });
      downloadBlob(res.blob, fileName() + '.svg');
      flashExportSuccess(btn.el);
    }
    function paintRec(at) {
      const on = eng.isRecording();
      recBtn.el.querySelector('.control-button-label').textContent = on && at ? tl('recAt').replace('{a}', at[0]).replace('{b}', at[1]) : tl(on ? 'recLoop' : 'record');
      recBtn.el.classList.toggle('is-busy', on);
    }
    function recordVideo() {
      if (eng.isRecording()) return;
      const file = clip && S.layers.some((l) => l.src === 'video') ? clip : null;
      if (!S.motion && !file) {
        S.motion = true;
        update();
        buildSidebar();
      }
      const name = fileName();
      eng.recordLoop(
        videoSize(shownRatio),
        (res) => {
          if (!here()) return;
          paintRec();
          if (relayout) layout();
          if (!res?.blob?.size) return showToast(tl('recFail'), { kind: 'error' });
          downloadBlob(res.blob, `${name}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
        },
        file ? { el: file.el, cue: file.cue, release: file.release, dur: Math.min(REC_MAX, file.duration() || REC_MAX), onTime: (a, b) => paintRec([Math.floor(a), Math.round(b)]) } : null
      );
      paintRec();
    }

    // ---- peças do painel ----
    const slider = (o, key, label, min, max, step, unit = '%', def, done = update) =>
      createSlider({ label, min, max, step, value: o[key], def, formatValue: (v) => `${v}${unit}`, onChange: (v) => ((o[key] = v), done()) }).el;
    const toggle = (o, key, label, rebuild = false, done = update) =>
      createToggleSwitch({ label, value: !!o[key], onChange: (v) => ((o[key] = typeof o[key] === 'number' ? +v : v), done(), rebuild && buildSidebar()) }).el;
    // bolinhas com as cores do tema
    function swatches(label, options, value, onChange) {
      const wrap = div('control ph-swatches', labelOf(label));
      const row = div('ph-swatch-row');
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', label);
      options.forEach(({ value: v, color, name }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ph-swatch' + (color ? '' : ' is-none');
        if (color) b.style.background = color;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(v === value));
        b.setAttribute('aria-label', name);
        b.title = name;
        b.addEventListener('click', () => {
          [...row.children].forEach((x) => x.setAttribute('aria-checked', String(x === b)));
          onChange(v);
        });
        row.appendChild(b);
      });
      wrap.appendChild(row);
      return wrap;
    }
    const themeSwatches = (from, bg) => {
      const p = palette();
      return [...(bg ? [{ value: from, color: p.bg, name: t('backgroundColorLabel') }] : []), ...p.colors.slice(0, 8).map((c, i) => ({ value: i + from + (bg ? 1 : 0), color: c, name: c }))];
    };
    function filePick(accept, onFiles, multiple = false) {
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = accept;
      file.multiple = multiple;
      file.hidden = true;
      file.addEventListener('change', () => {
        const list = [...file.files];
        file.value = '';
        if (list.length) onFiles(list);
      });
      return file;
    }
    function textInput(label, value, max, rows, onInput) {
      const area = document.createElement(rows ? 'textarea' : 'input');
      area.className = 'preset-name-input ph-text';
      if (rows) area.rows = rows;
      area.maxLength = max;
      area.spellcheck = false;
      area.value = value;
      area.addEventListener('input', () => onInput(area.value));
      const wrap = document.createElement('label');
      wrap.className = 'control';
      wrap.append(labelOf(label), area);
      return wrap;
    }
    const srcName = (src) => (src.startsWith('sample:') ? tl('s_' + src.slice(7)) : src === 'video' || src === 'camera' ? tl('s_' + src) : tl('own'));

    let paintZoom = () => {};
    function photoSection() {
      const l = S.layers[sel];
      const strip = div('ph-photos');
      S.layers.forEach((o, i) => {
        const cv = eng.mediaThumb(o.src, 112) || document.createElement('canvas');
        const b = tileButton({ label: srcName(o.src), canvas: cv, on: i === sel, onClick: () => ((sel = i), buildSidebar()) });
        cv.classList.add('is-ready');
        strip.appendChild(b);
      });
      if (S.layers.length < MAX_LAYERS) {
        const add = document.createElement('button');
        add.type = 'button';
        add.className = 'ph-tile ph-add';
        add.title = tl('addPhoto');
        add.setAttribute('aria-label', tl('addPhoto'));
        add.innerHTML = svg('<path d="M12 5v14M5 12h14"/>', 26);
        add.addEventListener('click', () => {
          const used = S.layers.map((o) => o.src);
          const id = SAMPLES.find((x) => !used.includes('sample:' + x)) || 'flower';
          eng.sample(id);
          S.layers.push(newLayer('sample:' + id, { blend: BLEND_ORDER[(S.layers.length - 1) % 3] }));
          sel = S.layers.length - 1;
          S.style = '';
          update();
          buildSidebar();
          history.record();
        });
        strip.appendChild(add);
      }
      const pickImg = filePick('image/*', useFiles, true);
      const pickVid = filePick('video/*', ([f]) => useVideo(f));
      const send = createButton({ label: tl('upload'), variant: 'primary', onClick: () => pickImg.click() }).el;
      const row = div('ob-dock-row', createButton({ label: tl('video'), onClick: () => pickVid.click() }).el, createButton({ label: tl('camera'), onClick: useCamera }).el);
      const ex = div('ph-examples');
      SAMPLES.forEach((id) => {
        const cv = eng.mediaThumb('sample:' + id, 72);
        if (!cv) return;
        cv.classList.add('is-ready');
        ex.appendChild(tileButton({ label: tl('s_' + id), canvas: cv, on: l.src === 'sample:' + id, cls: 'ph-mini', onClick: () => setSource(sel, 'sample:' + id) }));
      });
      const els = [strip, pickImg, pickVid, send, row, div('control', labelOf(tl('examples')), ex)];
      if (l.src === 'video' && clip)
        els.push(createButton({ label: tl(clip.isPlaying() ? 'pause' : 'play'), onClick: () => !busyRec() && (clip.setPlaying(!clip.isPlaying()), eng.invalidate(), buildSidebar()) }).el);
      if (sel > 0) {
        els.push(
          createSelect({ label: tl('blend'), options: BLEND_ORDER.map((i) => ({ value: String(i), label: nm(BLENDS[i]) })), value: String(l.blend), onChange: (v) => ((l.blend = +v), touched()) }).el,
          slider(l, 'op', tl('op'), 0, 100, 5, '%', 100)
        );
      }
      const z = createSlider({ label: tl('zoom'), min: 10, max: 600, step: 5, value: Math.min(600, l.zoom), def: 100, formatValue: (v) => `${v}%`, onChange: (v) => ((l.zoom = v), update()) });
      paintZoom = () => {
        z.value = Math.min(600, Math.round(l.zoom));
      };
      const more = [];
      els.push(z.el);
      more.push(
        slider(l, 'rot', tl('rot'), -180, 180, 1, '°', 0),
        swatches(tl('tint'), [{ value: 0, name: tl('none') }, ...themeSwatches(1, false)], l.tint, (v) => ((l.tint = v), update())),
        toggle(l, 'auto', tl('auto')),
        toggle(l, 'neg', tl('neg')),
        toggle(l, 'flip', tl('flip')),
        createToggleSwitch({ label: tl('cut'), value: l.cut > 0, onChange: (v) => ((l.cut = v ? 35 : 0), update(), buildSidebar()) }).el
      );
      if (l.cut > 0) more.push(slider(l, 'cut', tl('cutTol'), 5, 100, 5, '%', 35));
      more.push(createToggleSwitch({ label: tl('shape'), value: l.shape > 0, onChange: (v) => ((l.shape = v ? 1 : 0), update(), buildSidebar()) }).el);
      if (l.shape > 0) more.push(createStepper({ label: tl('shapeN'), min: 1, max: Math.max(1, eng.iconCount()), step: 1, value: Math.min(l.shape, Math.max(1, eng.iconCount())), onChange: (v) => ((l.shape = v), update()) }).el);
      const acts = div('ob-dock-row', createButton({ label: tl('frame'), onClick: () => (frame(l), update(), history.record()) }).el);
      if (sel > 0)
        acts.append(
          createButton({
            label: tl('del'),
            onClick: () => {
              S.layers.splice(sel, 1);
              sel = Math.max(0, sel - 1);
              const used = S.layers.map((o) => o.src);
              if (!used.includes('camera')) stopCamera();
              if (!used.includes('video')) closeClip();
              update();
              buildSidebar();
              history.record();
            },
          }).el
        );
      els.push(acts);
      els.push(createSegmented({ label: tl('drag'), options: DRAGS.map((v) => ({ value: v, label: tl('d_' + v) })), value: S.drag, onChange: (v) => ((S.drag = v), buildSidebar()) }).el);
      if (S.drag === 'push') els.push(slider(S, 'brush', tl('brush'), 5, 60, 1, '%', 22, () => {}));
      els.push(hint(tl({ photo: 'dragHint', center: 'centerHint', push: 'pushHint' }[S.drag])));
      if (eng.hasPush()) els.push(createButton({ label: tl('clearPush'), onClick: () => (eng.setPush(''), buildSidebar(), history.record()) }).el);
      els.push(hint(tl('photoHint')));
      return [sec(tl('photos'), els, 'source'), sec(tl('adjust'), more, 'ph-adjust', true)];
    }

    function posterSection() {
      const grid = div('ph-grid ph-posters');
      POSTERS.forEach((p) => {
        const cv = thumbCanvas(`poster:${p.id}:${S.poster.colors}`, 160, 240, () => {
          const m = makePoster(p, { asp: 2 / 3 });
          return { stack: m.stack, layers: m.layers, center: m.center, text: null, poster: posterFor(m.poster), unit: 0.4, ...(m.pattern ? { palette: { bg: m.pattern.background, colors: m.pattern.colors.map((c) => c.color) } } : {}) };
        });
        const el = tileButton({ label: nm(p.n), canvas: cv, on: S.poster.id === p.id, onClick: () => usePoster(makePoster(p)) });
        posterTiles.push({ id: p.id, el });
        grid.appendChild(el);
      });
      return sec(tl('posters'), [grid, toggle(S.poster, 'colors', tl('posterColors'), true), hint(tl('postersHint'))], 'ph-posters');
    }

    function styleSection() {
      const grid = div('ph-grid');
      styleTiles = STYLES.map((st) => {
        const cv = thumbCanvas('style:' + st.id, 132, 132, () => ({ stack: st.stack(), layers: baseLayers(st.over), text: null, unit: 0.34 }));
        const el = tileButton({ label: nm(st.n), canvas: cv, on: S.style === st.id, onClick: () => useStyle(st) });
        grid.appendChild(el);
        return { id: st.id, el };
      });
      return sec(tl('styles'), [grid], 'ph-styles');
    }

    // ---- efeitos ----
    function param(fx, i) {
      const p = FX[fx.id].p[i];
      if (!visible(fx, p)) return null;
      const label = nm(p.n);
      // muda o que aparece? então refaz a lista
      const shapesUi = !!FX[fx.id].show && (p.t === 's' || p.k === 'dot' || p.t === 't');
      const set = (v) => {
        const before = shapesUi ? FX[fx.id].p.map((q) => visible(fx, q)).join() : '';
        fx.v[i] = v;
        touched();
        if (shapesUi && before !== FX[fx.id].p.map((q) => visible(fx, q)).join()) buildSidebar();
      };
      if (p.k === 'pat') return patternPicker(fx, i);
      if (p.t === 'r') return createSlider({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], def: p.def, formatValue: (v) => `${v}${p.unit}`, onChange: set }).el;
      if (p.t === 'n') return createStepper({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], onChange: set }).el;
      if (p.t === 't') return createToggleSwitch({ label, value: fx.v[i] === 1, onChange: (v) => set(+v) }).el;
      if (p.t === 'd') return createButton({ label, onClick: () => set(1 + Math.floor(Math.random() * 98)) }).el;
      const options = p.opts.map((o, k) => ({ value: String(k), label: nm(o) }));
      return (options.length <= 5 ? createSegmented : createSelect)({ label, options, value: String(fx.v[i]), onChange: (v) => set(+v) }).el;
    }
    function patternPicker(fx, i) {
      const cur = fx.v[i];
      const wrap = div('control ph-patterns', labelOf(tl('pattern')));
      const all = morePats || PATTERNS[cur][3] !== 'kata';
      for (const [g, ...name] of PATTERN_GROUPS) {
        if (g !== 'kata' && !all) continue;
        if (g !== 'kata') wrap.appendChild(hint(nm(name)));
        const grid = div('ph-grid ph-grid-s');
        PATTERNS.forEach(([id, pt, en, group], k) => {
          if (group !== g) return;
          const cv = thumbCanvas('pat:' + id, 96, 72, () => ({ layers: baseLayers(), text: null, unit: 0.5, stack: [makeFx('dither', { pat: k, dot: 2, size: 16, color: 1, order: 3, flat: 0 })] }));
          grid.appendChild(
            tileButton({
              label: nm([pt, en]), canvas: cv, on: k === cur, cls: 'ph-mini',
              onClick: () => ((fx.v[i] = k), touched(), buildSidebar()),
            })
          );
        });
        wrap.appendChild(grid);
      }
      if (PATTERNS[cur][3] === 'kata') wrap.appendChild(createButton({ label: tl(all ? 'less' : 'more'), onClick: () => ((morePats = !morePats), buildSidebar()) }).el);
      if (cur === P.letters) wrap.appendChild(textInput(tl('letters'), S.letters, 16, 0, (v) => ((S.letters = v), touched())));
      return wrap;
    }
    function moveFx(from, to) {
      if (to < 0 || to >= S.stack.length || from === to) return;
      const [f] = S.stack.splice(from, 1);
      S.stack.splice(to, 0, f);
      touched();
      history.record();
    }
    function fxCard(fx, i) {
      const def = FX[fx.id];
      const open = fx === openFx;
      const card = div('ph-card' + (open ? ' is-open' : '') + (fx.on ? '' : ' is-off'));
      const grip = iconBtn('grip', `${nm(def.n)}: ${tl('move')}`, () => {}, 'ph-grip');
      grip.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        const to = i + d;
        if (to < 0 || to >= S.stack.length) return;
        moveFx(i, to);
        buildSidebar();
        sidebar.querySelectorAll('.ph-grip')[to]?.focus();
      });
      grip.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        const list = card.parentElement;
        grip.setPointerCapture(e.pointerId);
        card.classList.add('is-moving');
        const go = (ev) => {
          const others = [...list.children].filter((c) => c !== card);
          const before = others.find((c) => {
            const r = c.getBoundingClientRect();
            return ev.clientY < r.top + r.height / 2;
          });
          if (before ? card.nextElementSibling !== before : list.lastElementChild !== card) list.insertBefore(card, before || null);
        };
        const end = () => {
          grip.removeEventListener('pointermove', go);
          grip.removeEventListener('lostpointercapture', end);
          card.classList.remove('is-moving');
          const to = [...list.children].indexOf(card);
          if (to !== i && to >= 0) {
            moveFx(i, to);
            buildSidebar();
          }
        };
        grip.addEventListener('pointermove', go);
        // soltar o dedo sempre solta a captura
        grip.addEventListener('lostpointercapture', end);
      });
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'ph-name';
      name.textContent = nm(def.n);
      name.setAttribute('aria-expanded', String(open));
      name.addEventListener('click', () => ((openFx = open ? null : fx), buildSidebar()));
      const sw = createToggleSwitch({
        label: `${nm(def.n)}: ${tl('on')}`,
        value: fx.on,
        onChange: (v) => {
          fx.on = v;
          card.classList.toggle('is-off', !v);
          touched();
        },
      }).el;
      sw.classList.add('ph-switch');
      card.appendChild(div('ph-card-head', grip, name, sw));
      if (open) {
        const lock = iconBtn(fx.lock ? 'lock' : 'open', tl('lock'), () => ((fx.lock = !fx.lock), update(), buildSidebar()), fx.lock ? 'is-on' : '');
        lock.setAttribute('aria-pressed', String(fx.lock));
        const tools = div(
          'ph-tools',
          iconBtn('shuffle', tl('shuffle'), () => ((fx.v = randomValues(fx.id)), touched(), buildSidebar(), history.record())),
          lock,
          iconBtn('copy', tl('dup'), () => {
            if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull'));
            openFx = structuredClone(fx);
            S.stack.splice(i + 1, 0, openFx);
            touched();
            buildSidebar();
            history.record();
          }),
          iconBtn('trash', tl('remove'), () => {
            S.stack.splice(i, 1);
            openFx = S.stack[Math.min(i, S.stack.length - 1)] || null;
            touched();
            buildSidebar();
            history.record();
          })
        );
        card.appendChild(
          div(
            'ph-card-body',
            ...def.p.map((_, k) => param(fx, k)),
            createSelect({ label: tl('where'), options: WHERE.map((w, k) => ({ value: String(k), label: nm(w) })), value: String(fx.w), onChange: (v) => ((fx.w = +v), touched()) }).el,
            tools
          )
        );
      }
      return card;
    }
    function addFx(id) {
      if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull'));
      const fx = makeFx(id);
      // distorção nova entra antes do acabamento: depois dele embaralharia os pontos
      const finish = ['dither', 'tiles', 'inks', 'blocks', 'contour'];
      const last = S.stack.at(-1);
      const before = last && finish.includes(last.id) && !finish.includes(id) && !['grain', 'paper', 'edgeshade'].includes(id);
      S.stack.splice(S.stack.length - (before ? 1 : 0), 0, fx);
      openFx = fx;
      picking = false;
      touched();
      buildSidebar();
      history.record();
      sidebar.querySelector('.ph-card.is-open')?.scrollIntoView({ block: 'nearest' });
    }
    function fxSection() {
      const list = div('ph-list', ...S.stack.map(fxCard));
      const els = [];
      if (S.stack.length) els.push(list);
      else els.push(hint(tl('fxNone')));
      const add = createButton({ label: tl(picking ? 'closeFx' : 'addFx'), variant: picking ? 'default' : 'primary', onClick: () => ((picking = !picking), buildSidebar()) });
      add.el.setAttribute('aria-expanded', String(picking));
      els.push(add.el);
      if (picking) {
        for (const [g, ...name] of GROUPS) {
          els.push(labelOf(nm(name)));
          const grid = div('ph-grid ph-grid-m');
          EFFECTS.filter((e) => e.g === g).forEach((e) => {
            const cv = thumbCanvas('fx:' + e.id, 96, 72, () => ({ layers: baseLayers(), text: null, unit: 0.34, stack: [makeFx(e.id)] }));
            grid.appendChild(tileButton({ label: nm(e.n), canvas: cv, cls: 'ph-mini ph-fx', onClick: () => addFx(e.id) }));
          });
          els.push(grid);
        }
      } else if (S.stack.length > 1) els.push(hint(tl('fxHint')));
      return sec(tl('effects'), els, 'ph-effects');
    }

    // ---- fontes: as do Kata, as enviadas e as do computador ----
    const fontName = (v) => (OWN_FONT.test(v) ? v.slice(4) : tl('f_' + v));
    let pcFonts = null; // lista do computador, depois de a pessoa liberar
    async function useFont(file, o, key, name) {
      try {
        o[key] = await addFont(file, name);
        if (!here()) return;
        eng.fontsChanged();
        update();
        buildSidebar();
        history.record();
      } catch (err) {
        console.warn('Studio: fonte', err);
        if (here()) showToast(tl('fontFail'), { kind: 'error' });
      }
    }
    function fontPicker(o, key, label, set) {
      const own = new Set(ownFonts().map((n) => 'own:' + n));
      if (OWN_FONT.test(o[key])) own.add(o[key]);
      const els = [
        createSelect({ label, options: [...Object.keys(set), ...own].map((k) => ({ value: k, label: fontName(k) })), value: o[key], onChange: (v) => ((o[key] = v), eng.fontsChanged(), update()) }).el,
      ];
      const pick = filePick('.ttf,.otf,.woff,.woff2', ([f]) => useFont(f, o, key));
      const row = div('ob-dock-row', createButton({ label: tl('sendFont'), onClick: () => pick.click() }).el);
      if ('queryLocalFonts' in window && !pcFonts)
        row.append(
          createButton({
            label: tl('pcFonts'),
            onClick: async () => {
              const list = await window.queryLocalFonts().catch(() => []);
              if (!here()) return;
              if (!list.length) return showToast(tl('fontDenied'), { kind: 'error' });
              pcFonts = new Map(list.map((f) => [f.fullName, f]).sort((a, b) => a[0].localeCompare(b[0])));
              buildSidebar();
            },
          }).el
        );
      els.push(pick, row);
      if (pcFonts)
        els.push(
          createSelect({ label: `${label}: ${tl('pcFonts').toLowerCase()}`, options: [{ value: '', label: tl('pcPick') }, ...[...pcFonts.keys()].map((n) => ({ value: n, label: n }))], value: '', onChange: async (n) => n && useFont(await pcFonts.get(n).blob(), o, key, n) }).el
        );
      return els;
    }
    // a peça veio com uma fonte que não está aqui: avisa qual
    let warned = '';
    function checkFonts() {
      loadFonts().then(() => {
        const used = S.poster.layout ? [S.poster.font, ...(S.poster.jp ? [S.poster.jpFont] : [])] : S.text.on ? [S.text.font] : [];
        const miss = used.find((f) => !hasFont(f));
        if (!miss || miss === warned || !here()) return;
        warned = miss;
        showToast(tl('noFont').replace('{n}', miss.slice(4)), { duration: 6000 });
      });
    }

    // ---- letra do cartaz ----
    function posterText() {
      const T = S.poster;
      const id = LAYOUTS[T.layout][0];
      const text = (k, rows = 0) => textInput(tl(k), T[k], POSTER_TEXT[k], rows, (v) => ((T[k] = v), update()));
      const els = [];
      if (id === 'number') els.push(text('num'));
      els.push(text('name'), text('jp'), text('facts', 3), hint(tl('factsHint')));
      els.push(
        createButton({
          label: tl('fillFacts'),
          onClick: () => {
            const [w, h] = sizeFor(shownRatio, getPngSize());
            const f = FORMATS.find((x) => x.value === S.format);
            T.facts = [f && `${styleName()} | ${f.caption}`, `${w} × ${h} px | PNG`, [palette().bg, ...themeHex()].slice(0, 5).join(' ')].filter(Boolean).join('\n');
            update();
            buildSidebar();
            history.record();
          },
        }).el
      );
      els.push(...fontPicker(T, 'font', tl('font'), FONTS));
      if (T.jp) els.push(...fontPicker(T, 'jpFont', tl('jpFont'), JP_FONTS));
      els.push(hint(tl('fontsHint')));
      const colors = [...new Set([palette().bg, ...themeHex(), LIME])];
      if (id !== 'frame') {
        const n = { number: 1, band: 1, stamp: 0, foot: factsOf(T.facts).length || 2, tall: Math.min(3, factsOf(T.facts).length), bars: 6 }[id];
        const row = div('ph-swatch-row');
        const now = posterFor().bars;
        for (let i = 0; i < n; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ph-swatch';
          const paint = () => {
            const c = now[i % now.length];
            b.style.background = c;
            b.title = c;
            b.setAttribute('aria-label', `${tl('bars')} ${i + 1}: ${c}`);
          };
          paint();
          // cada clique passa pra próxima cor
          b.addEventListener('click', () => {
            const all = Array.from({ length: n }, (_, k) => now[k % now.length]);
            all[i] = colors[(colors.indexOf(all[i]) + 1) % colors.length];
            now.splice(0, now.length, ...all);
            T.bars = [...now];
            paint();
            update();
          });
          row.appendChild(b);
        }
        if (n) els.push(div('control ph-swatches', labelOf(tl('bars')), row));
        if (n > 1)
          els.push(
            createButton({
              label: tl('barsMix'),
              onClick: () => {
                const all = Array.from({ length: n }, (_, k) => now[k % now.length]);
                all.unshift(all.pop());
                T.bars = all;
                update();
                buildSidebar();
              },
            }).el
          );
        if ((id === 'stamp' || id === 'tall') && T.jp) els.push(swatches(tl('stamp'), colors.map((c) => ({ value: c, color: c, name: c })), posterFor().stamp, (v) => ((T.stamp = v), update())));
      }
      return els;
    }

    // ---- saídas a mais, na seção Exportar ----
    function exportExtras() {
      let busy = false;
      const job = (label, fn) => {
        const b = createButton({
          label,
          onClick: async () => {
            if (busy || busyRec()) return;
            busy = true;
            const lab = b.el.querySelector('.control-button-label');
            lab.textContent = tl('inksBusy');
            await new Promise((r) => setTimeout(r, 30));
            try {
              await fn();
              flashExportSuccess(b.el);
            } catch (err) {
              console.error(err);
              showToast(tl('pngFail'), { kind: 'error' });
            } finally {
              busy = false;
              lab.textContent = label;
            }
          },
        });
        return b.el;
      };
      const parts = (kind) => eng.exportParts(...sizeFor(shownRatio, getPngSize()), kind, posterFor().bars);
      return [
        job(tl('clear'), async () => downloadBlob(await parts('clear'), fileName() + '-sem-fundo.png')),
        job(tl('inks'), async () => {
          const list = await parts('inks');
          downloadBlob(await zipFiles(list.map(({ color, blob }, i) => ({ name: `${i + 1}-${color.slice(1)}.png`, blob }))), fileName() + '-cores.zip');
        }),
      ];
    }

    function textSection() {
      const T = S.text;
      const where = createSelect({ label: tl('layout'), options: LAYOUTS.map(([, ...n], i) => ({ value: String(i), label: nm(n) })), value: String(S.poster.layout), onChange: (v) => ((S.poster.layout = +v), update(), buildSidebar(), history.record()) }).el;
      if (S.poster.layout) return sec(tl('text'), [where, ...posterText()], 'ph-text');
      const els = [where, toggle(T, 'on', tl('textOn'), true)];
      if (T.on) {
        const later = () => update();
        els.push(
          textInput(tl('textBox'), T.text, 200, 2, (v) => ((T.text = v), later())),
          createSegmented({ label: tl('tMode'), options: [0, 1, 2].map((v) => ({ value: String(v), label: tl('t_' + v) })), value: String(T.mode), onChange: (v) => ((T.mode = +v), T.mode === 1 && T.ink === 0 && (T.ink = 1), T.mode === 0 && (T.ink = 0), update(), buildSidebar()) }).el
        );
        if (T.mode < 2) els.push(swatches(tl(T.mode ? 'ink' : 'inkOut'), themeSwatches(0, true), T.ink, (v) => ((T.ink = v), update())));
        els.push(
          ...fontPicker(T, 'font', tl('font'), FONTS),
          toggle(T, 'fit', tl('fit')),
          slider(T, 'size', tl('size'), 10, 300, 1, '%', 100),
          slider(T, 'x', tl('x'), -100, 100, 1, '%', 0),
          slider(T, 'y', tl('y'), -100, 100, 1, '%', 0),
          slider(T, 'lead', tl('lead'), -50, 200, 5, '%', 40),
          toggle(T, 'turn', tl('turn'))
        );
        if (T.mode > 0) els.push(swatches(tl('band'), [{ value: 0, name: tl('none') }, ...themeSwatches(1, true)], T.band, (v) => ((T.band = v), update())));
        els.push(toggle(T, 'under', tl('under')));
      }
      return sec(tl('text'), els, 'ph-text', !T.on);
    }

    function buildSidebar() {
      if (!here()) return;
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      clearThumbs();
      posterTiles = [];
      sidebar.innerHTML = '';

      const formatPicker = createFrameTilePicker({
        options: [fillOption(stage, previewWrap), ...FORMATS].map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format,
        onChange: (v) => {
          S.format = v;
          layout();
          update();
        },
      });
      sidebar.appendChild(sec(t('formatSectionTitle'), [formatPicker.el], 'format'));
      // tema trocado à mão: as barras seguem as cores dele
      const themeSelect = createPatternTheme({ themes, onChange: () => ((S.poster.bars = []), (S.poster.stamp = ''), update(), buildSidebar()) });
      destroyers.push(themeSelect.destroy);
      const [photos, adjust] = photoSection();
      sidebar.append(sec(t('themeSectionTitle'), [themeSelect.el], 'theme'), photos, posterSection(), styleSection(), fxSection(), adjust, textSection());
      sidebar.appendChild(sec(tl('shapes'), [createPatternShapes({ onChange: update }), hint(tl('shapesHint'))], 'shapes'));
      sidebar.appendChild(sec(tl('colors'), createPatternColors({ onChange: update, onRebuild: buildSidebar }), 'colors'));
      sidebar.appendChild(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }));
      const motEls = [toggle(S, 'motion', tl('move_'), true)];
      if (S.motion)
        motEls.push(
          createSegmented({ label: tl('speed'), options: Object.keys(SPEEDS).map((v) => ({ value: v, label: tl(v) })), value: S.speed, onChange: (v) => ((S.speed = v), update()) }).el,
          slider(S, 'amount', tl('amount'), 0, 100, 5, '%', 60),
          slider(S, 'drift', tl('drift'), 0, 100, 5, '%', 30)
        );
      sidebar.appendChild(sec(tl('motion'), motEls, 'ph-motion'));
      exportSec = createExportSection({ ratio: () => shownRatio, video: true, toTexture: makePng, from: 'studio', extra: exportExtras() });
      sidebar.appendChild(exportSec.el);
      orderSections(sidebar, { rest: ['ph-motion'] });

      recBtn = createButton({ label: tl('record'), variant: 'primary', onClick: recordVideo });
      paintRec();
      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const svgBtn = createButton({ label: tl('svg'), onClick: () => saveSvg(svgBtn) });
      sidebar.appendChild(
        createDock({
          history,
          lucky: createButton({ label: tl('lucky'), onClick: lucky }),
          make: [createButton({ label: tl('variations'), onClick: openVariations })],
          other: [svgBtn],
          png: pngBtn,
          video: recBtn,
        })
      );
      history.refresh();
      sidebar.scrollTop = scrollTop;
      pumpThumbs();
    }

    eng.onReady(() => freshThumbs());
    if (push) eng.setPush(push);
    layout();
    S.layers.forEach((l) => l.src.startsWith('sample:') && eng.sample(l.src.slice(7)));
    if (S.layers.some((l) => l.src === 'camera')) S.layers.forEach((l) => l.src === 'camera' && (l.src = 'sample:eye'));
    update();
    buildSidebar();
    if (S.layers.some((l) => !eng.hasMedia(l.src))) ensureAll();
    // a letra do Kata pode chegar depois do primeiro quadro
    document.fonts?.load('700 40px "Space Grotesk"').then(() => here() && (eng.fontsChanged(), update()), () => {});
    const firstRaf = requestAnimationFrame(layout);

    let resizeRaf = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    const offStage = watchStage(stage, () => onResize());
    const offLang = onLangChange(() => {
      buildSidebar();
      update();
    });
    cleanup = [
      () => (push = eng.getPush()),
      () => closeVariations?.(true),
      offKeys,
      () => history.destroy(),
      () => window.removeEventListener('resize', onResize),
      () => document.removeEventListener('fullscreenchange', onResize),
      offStage,
      offLang,
      offPaste,
      () => window.removeEventListener('paste', onPasteVideo),
      stopCamera,
      closeClip,
      clearThumbs,
      () => destroyers.forEach((d) => d()),
      () => window.removeEventListener('pointerup', onUp),
      () => window.removeEventListener('pointercancel', onUp),
      () => (cancelAnimationFrame(resizeRaf), cancelAnimationFrame(firstRaf), cancelAnimationFrame(thumbRaf), clearTimeout(thumbTimer), clearTimeout(wheelTimer)),
    ];
    window.__kataStudio = { state: S, engine: eng, update, buildSidebar, layout, usePhoto, useVideo, lucky, clip: () => clip };
    loadFonts().then(() => here() && (eng.fontsChanged(), update(), buildSidebar(), checkFonts()));
    // veio de outra aba, parado ou animado: vira a primeira foto
    const sent = takePendingImage('studio');
    if (sent) {
      sel = 0;
      if (isVideoFile(sent)) useVideo(sent);
      else usePhoto(sent, 0);
    }
    // uma vez por visita: solta fotos que nenhuma peça guardada usa mais
    if (!swept) {
      swept = true;
      listGallery()
        .then((items) => dropUnusedPhotos(new Set([...photoIdsIn(items.map((i) => i.snap)), ...photoIdsIn(S)])))
        .catch(() => {});
    }
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};
