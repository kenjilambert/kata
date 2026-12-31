// Aba Textura: as formas do Kata bem pequenas, como pixel, redesenhando uma
// imagem (ruído, degradê, foto ou câmera). Mesmo painel das outras abas:
// Formato, Tema, Fonte, Textura, Distorção, Formas, Cores, Gerar paleta.
import { fresh, freshTheme } from '../../core/shuffle.js';
import { saveVector } from '../../core/vector.js';
import { arrangePanel } from '../../ui/steps.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { showGlFail } from '../../ui/glFail.js';
import { t, getLang, onLangChange, forTouch, words } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { FINISH_ZERO, FINISH_RANGES, rollFinish, finishPoint } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { withIcons } from '../../ui/optionIcons.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { cleanForms } from '../../core/shapeForm.js';
import { patternState, fileName, themeInFile, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { getPngSize, getPngChoice, setPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { takePendingImage } from '../../core/gallery.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { whenGifDone } from '../illusion/gifDone.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { openDrawCanvas } from '../../ui/drawCanvas.js';
import { showToast } from '../../ui/toast.js';
import { noteLastPhoto, lastPhoto } from '../../core/lastPhoto.js';
import { loadWork, wasReloaded } from '../../core/work.js';
import { createColorChoice } from '../../ui/colorChoice.js';
import { savePhoto, loadPhoto, shrinkPhoto, PHOTO_ID } from '../../core/photos.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage, isClear } from '../../core/saveImage.js';
import { createGifButton } from '../../ui/gifButton.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { createTextureEngine } from './engine.js';
import { inkCount } from './ink.js';
import { isVideoFile } from './video.js';
import { openClipFile, clipControls } from '../../ui/clipTools.js';
import { showWhile } from '../../ui/loader.js';

import { presetsIn } from '../../ui/presetGroups.js';
import { macWords } from '../../core/keys.js';
// categorias da lista de presets
const PRESET_GROUPS = [
  { pt: 'Impressão', en: 'Print', ids: 'riso misprint news engrave poster' },
  { pt: 'Orgânico', en: 'Organic', ids: 'cloud stone marble coral split current drip' },
  { pt: 'Glitch', en: 'Glitch', ids: 'scan glitch mirror divide' },
  { pt: 'Formas e linhas', en: 'Shapes and lines', ids: 'birth grow fit edges contour word grain' },
];
// iguais dos quatro lados: girar 90° não muda nada
const SAME_TURNED = new Set('square disc diamond circle prism ring burst sparkle dot cross diagonalCross clover'.split(' '));
const L = {
  pt: {
    fmtPhoto: 'Foto', source: 'Origem', s_noise: 'Noise', s_gradient: 'Gradiente', s_image: 'Imagem', s_camera: 'Câmera', s_video: 'Vídeo', s_reaction: 'Reação',
    reaction: 'Padrão', r_spots: 'Pintas', r_maze: 'Caminhos', r_coral: 'Coral', r_split: 'Divide',
    reseed: 'Recomeçar', reactHint: 'Um desenho que cresce sozinho. Arraste o mouse na imagem pra semear.', noFloat: 'Seu navegador não roda a Reação; usando o noise.',
    sub: 'Células que se dividem', s0: 'Iguais', s1: 'Um nível', s2: 'Dois níveis', detail: 'Threshold da divisão',
    subHint: 'Células grandes onde a imagem é lisa, pequenas onde tem detalhe.', flowAlign: 'Formas seguem a imagem',
    layer: 'Camada por cima', l_none: 'Nada', l_fill: 'Cheia', l_outline: 'Contorno', l2Mult: 'Tamanho da camada',
    noise: 'Noise', n_cloud: 'Nuvem', n_cells: 'Células', n_veins: 'Veios', n_grain: 'Grão', scale: 'Densidade do noise',
    upload: 'Enviar imagem', draw: 'Desenhar', pasteHint: 'Ou cole uma imagem (Ctrl+V).', noImage: 'Envie, cole ou desenhe uma imagem.',
    upVideo: 'Enviar vídeo', swapVideo: 'Trocar o vídeo', play: 'Tocar', pause: 'Pausar', noVideo: 'Envie, solte ou cole um arquivo de vídeo.', opening: 'Abrindo o vídeo…',
    videoHint: 'O botão Vídeo grava do começo ao fim ({n} s), com o som se ele tiver.', videoLong: 'O botão Vídeo grava os primeiros {n} s, com o som se ele tiver.',
    videoFail: 'Este navegador não abre esse vídeo. Tente um MP4 comum (H.264) ou WebM.', recAt: 'Gravando {a}/{b} s',
    cameraOn: 'Ligar a câmera', cameraOff: 'Desligar a câmera', cameraFail: 'Não deu pra abrir a câmera',
    tryPhoto: 'Fotos de exemplo', texture: 'Textura', mode: 'Modo', m_tone: 'Forma por tom', m_halftone: 'Halftone', m_dither: 'Dither', m_lines: 'Linhas', m_fit: 'Encaixe', m_contour: 'Curvas de nível', m_ink: 'Camadas de tinta',
    h_ink: 'A imagem vira tintas do tema, uma impressa por cima da outra, cada uma com a sua forma e o seu ângulo.',
    inks: 'Quantas tintas', inkSlip: 'Fora de registro', inkAngle: 'Ângulo das tintas', inkBy: 'Separar tintas por', by_palette: 'Tom', by_image: 'Cor',
    h_fit: 'Cada célula escolhe a forma e a rotação que mais parecem com aquele pedaço da imagem. As bordas viram desenho, como em ASCII art.',
    h_contour: 'Como um mapa de relevo: as formas fazem fila por onde a imagem tem o mesmo tom.', bands: 'Quantas curvas', bandFill: 'Pontos entre as curvas',
    adjust: 'Ajustes', posterize: 'Posterizar', levels: 'Níveis', edges: 'Só as bordas', edgeAmt: 'Força da borda',
    edgesHint: 'As formas aparecem só onde a imagem muda: o contorno das coisas.',
    paint: 'Pincel', paintOn: 'Pintar na imagem', paintOp: 'O pincel', p_invert: 'Inverte', p_color: 'Troca a cor', p_erase: 'Apaga', p_mode: 'Outro modo',
    mode2: 'Modo do pincel', brush: 'Tamanho do pincel', eraser: 'Borracha', clearPaint: 'Limpar pintura',
    paintHint: 'Com o pincel ligado, arrastar na imagem pinta. A pintura fica por cima de tudo e sai no PNG, no vídeo e no SVG.',
    mask: 'Texto na imagem', maskOn: 'Recortar com texto', maskText: 'Texto', maskSide: 'A textura fica', ms_in: 'Dentro das letras', ms_out: 'Fora das letras',
    svg: 'SVG', svgLines: 'O SVG sai nos outros modos; Linhas só em PNG.', svgMany: 'Células demais pro SVG: aumente o tamanho da forma.', svgDone: 'SVG com {n} formas, {s}',
    svgSub: 'O SVG sai só com células iguais: deixe "Células que se dividem" em Iguais e "Camada por cima" em Nada, ou use o PNG.',
    h_tone: 'Cada tom pede uma forma: as mais vazias no claro, as mais cheias no escuro.',
    h_halftone: 'A forma cresce onde a imagem é escura, como o halftone de jornal.',
    h_dither: 'Cada célula vira uma cor do tema; entre duas cores, um padrão mistura as duas.',
    h_lines: 'Linhas como gravura: mais grossas onde é escuro.',
    cell: 'Tamanho da forma', contrast: 'Contraste', bright: 'Brilho', invert: 'Inverter', mix: 'Misturar formas', turn: 'Girar formas',
    dist: 'Distorção', d_none: 'Nada', d_wave: 'Onda', d_flow: 'Flow', d_swirl: 'Swirl', d_glitch: 'Glitch', d_mirror: 'Espelho', d_drip: 'Escorrer', amount: 'Força',
    lens: 'Lente no mouse', lensHint: 'Passe o mouse na imagem: as formas embaixo dele crescem.',
    shapes: 'Formas', shapesHint: 'As mesmas formas do Azulejo. Na Forma por tom, cada forma ligada vira um tom.',
    colors: 'Cores', color: 'Cores', c_palette: 'Tema', c_two: 'Duas', c_image: 'Da imagem',
    reveal: 'Revelar', v_none: 'Nada', v_center: 'Do centro', v_sweep: 'Em faixas', v_tone: 'Pelo tom', v_split: 'Dividindo',
    revealHint: 'A imagem aparece, fica um tempo inteira e se desfaz, em loop. O PNG guarda o momento da tela.',
    svgMix: 'O SVG não junta Camadas de tinta com outro modo do pincel: use o PNG.',
    motion: 'Movimento', speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido',
    presetPick: 'Preset', presetDefault: 'Padrão', presetCustom: 'Personalizado', lucky: 'Sorte', png: 'PNG', record: 'Vídeo', recLoop: 'Gravando…',
    waitRec: 'Espere o vídeo terminar', recFail: 'Não deu pra gravar o vídeo', imgFail: 'Não deu pra abrir essa imagem', photoGone: 'A foto dessa peça não está neste navegador', pngFail: 'Não deu pra gerar o PNG: tente um tamanho menor',
  },
  en: {
    fmtPhoto: 'Photo', source: 'Source', s_noise: 'Noise', s_gradient: 'Gradient', s_image: 'Image', s_camera: 'Camera', s_video: 'Video', s_reaction: 'Reaction',
    reaction: 'Pattern', r_spots: 'Spots', r_maze: 'Paths', r_coral: 'Coral', r_split: 'Split',
    reseed: 'Start over', reactHint: 'A drawing that grows by itself. Drag the mouse on the picture to seed it.', noFloat: "Your browser can't run Reaction; using noise.",
    sub: 'Cells that split', s0: 'Even', s1: 'One level', s2: 'Two levels', detail: 'Split threshold',
    subHint: 'Big cells where the picture is smooth, small where there is detail.', flowAlign: 'Shapes follow the picture',
    layer: 'Layer on top', l_none: 'None', l_fill: 'Filled', l_outline: 'Outline', l2Mult: 'Layer size',
    noise: 'Noise', n_cloud: 'Cloud', n_cells: 'Cells', n_veins: 'Veins', n_grain: 'Grain', scale: 'Noise density',
    upload: 'Upload image', draw: 'Draw', pasteHint: 'Or paste an image (Ctrl+V).', noImage: 'Upload, paste or draw an image.',
    upVideo: 'Upload video', swapVideo: 'Change the video', play: 'Play', pause: 'Pause', noVideo: 'Upload, drop or paste a video file.', opening: 'Opening the video…',
    videoHint: 'The Video button records from start to end ({n} s), with sound if it has any.', videoLong: 'The Video button records the first {n} s, with sound if it has any.',
    videoFail: "This browser can't open that video. Try a regular MP4 (H.264) or WebM.", recAt: 'Recording {a}/{b} s',
    cameraOn: 'Turn on the camera', cameraOff: 'Turn off the camera', cameraFail: "Couldn't open the camera",
    tryPhoto: 'Example photos', texture: 'Texture', mode: 'Mode', m_tone: 'Shape by tone', m_halftone: 'Halftone', m_dither: 'Dither', m_lines: 'Lines', m_fit: 'Fit', m_contour: 'Contour map', m_ink: 'Ink layers',
    h_ink: 'The picture becomes theme inks printed one over the other, each with its own shape and angle.',
    inks: 'How many inks', inkSlip: 'Misregistration', inkAngle: 'Ink angle', inkBy: 'Split inks by', by_palette: 'Tone', by_image: 'Color',
    h_fit: 'Each cell picks the shape and rotation that look most like that piece of the picture. Edges become drawing, like in ASCII art.',
    h_contour: 'Like a terrain map: the shapes line up wherever the picture has the same tone.', bands: 'How many curves', bandFill: 'Dots between the curves',
    adjust: 'Adjust', posterize: 'Posterize', levels: 'Levels', edges: 'Edges only', edgeAmt: 'Edge strength',
    edgesHint: 'Shapes only show where the picture changes: the outline of things.',
    paint: 'Brush', paintOn: 'Paint on the picture', paintOp: 'The brush', p_invert: 'Inverts', p_color: 'Swaps the color', p_erase: 'Erases', p_mode: 'Another mode',
    mode2: 'Brush mode', brush: 'Brush size', eraser: 'Eraser', clearPaint: 'Clear painting',
    paintHint: 'With the brush on, dragging on the picture paints. The painting sits on top of everything and goes into the PNG, video and SVG.',
    mask: 'Text on the picture', maskOn: 'Cut out with text', maskText: 'Text', maskSide: 'The texture stays', ms_in: 'Inside the letters', ms_out: 'Outside the letters',
    svg: 'SVG', svgLines: 'SVG works in the other modes; Lines is PNG only.', svgMany: 'Too many cells for SVG: make the shapes bigger.', svgDone: 'SVG with {n} shapes, {s}',
    svgSub: 'SVG only works with even cells: set "Cells that split" to Even and "Layer on top" to None, or use PNG.',
    h_tone: 'Each tone asks for a shape: the emptiest in the light, the fullest in the dark.',
    h_halftone: 'The shape grows where the picture is dark, like newspaper halftone.',
    h_dither: 'Each cell becomes a theme color; between two colors, a pattern mixes them.',
    h_lines: 'Lines like an engraving: thicker where it is dark.',
    cell: 'Shape size', contrast: 'Contrast', bright: 'Brightness', invert: 'Invert', mix: 'Mix shapes', turn: 'Rotate shapes',
    dist: 'Distortion', d_none: 'None', d_wave: 'Wave', d_flow: 'Flow', d_swirl: 'Swirl', d_glitch: 'Glitch', d_mirror: 'Mirror', d_drip: 'Drip', amount: 'Strength',
    lens: 'Lens on the mouse', lensHint: 'Move the mouse over the picture: the shapes under it grow.',
    shapes: 'Shapes', shapesHint: 'The same shapes as Tile. In Shape by tone, each shape you turn on becomes a tone.',
    colors: 'Colors', color: 'Colors', c_palette: 'Theme', c_two: 'Two', c_image: 'From the image',
    reveal: 'Reveal', v_none: 'None', v_center: 'From center', v_sweep: 'In bands', v_tone: 'By tone', v_split: 'Splitting',
    revealHint: 'The picture appears, stays whole for a while and falls apart, on a loop. The PNG keeps what is on screen.',
    svgMix: "SVG can't mix Ink layers with another brush mode: use PNG.",
    motion: 'Motion', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast',
    presetPick: 'Preset', presetDefault: 'Default', presetCustom: 'Custom', lucky: 'Lucky', png: 'PNG', record: 'Video', recLoop: 'Recording…',
    waitRec: 'Wait for the video to finish', recFail: "Couldn't record the video", imgFail: "Couldn't open that image", photoGone: "This piece's photo isn't in this browser", pngFail: "Couldn't make the PNG: try a smaller size",
  },
};
macWords(L);
forTouch(L, {
  pt: { reactHint: 'Um desenho que cresce sozinho. Arraste o dedo na imagem pra semear.', pasteHint: '', noImage: 'Envie ou desenhe uma imagem.', lens: 'Lente no dedo', lensHint: 'Passe o dedo na imagem: as formas embaixo dele crescem.' },
  en: { reactHint: 'A drawing that grows by itself. Drag your finger on the picture to seed it.', pasteHint: '', noImage: 'Upload or draw an image.', lens: 'Lens under your finger', lensHint: 'Move your finger over the picture: the shapes under it grow.' },
});
const tl = (k) => words(L)[k] ?? L.pt[k] ?? k;

const PHOTO_VALUE = 'photo'; // formato que segue a foto ou o vídeo aberto
const FORMATS = [
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'paper', ratio: EXPORT_FRAME_RATIOS.paper, caption: 'A4, A3' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];
const SPEEDS = { slow: 0.5, medium: 1, fast: 2 };

export const textureState = {
  format: 'fill',
  source: 'noise',
  noise: 'cloud',
  // abre parada, em pontilhado miúdo: não pode lembrar o Mosaico (formas
  // grandes) nem o Gradiente (campo que anda)
  scale: 2.5,
  mode: 'dither',
  cell: 6,
  contrast: 160,
  bright: 12,
  invert: false,
  mix: false,
  turn: false,
  dist: 'flow',
  amount: 35,
  lens: false,
  color: 'palette',
  motion: false,
  speed: 'medium',
  seed: 1,
  reaction: 'maze',
  sub: 0,
  detail: 50,
  flowAlign: false,
  layer2: 'none',
  l2Mult: 3,
  posterize: false,
  levels: 3,
  edges: false,
  edgeAmt: 50,
  paintOn: false,
  paintOp: 'invert',
  mode2: 'dither',
  bands: 8,
  bandFill: true,
  brush: 4,
  eraser: false,
  maskOn: false,
  maskText: 'KATA',
  maskSide: 'in',
  // camadas de tinta
  inks: 3,
  inkSlip: 20,
  inkAngle: 30,
  reveal: 'none',
  photo: '', // número da foto guardada (core/photos.js)
  ...FINISH_ZERO,
};
const DEFAULT_STATE = structuredClone(textureState);
// os presets foram feitos em cima do padrão antigo (em movimento, Forma por
// tom); o que eles não dizem vem daqui, pra continuarem iguais
const PRESET_BASE = { scale: 3, mode: 'tone', cell: 14, contrast: 130, bright: 0, motion: true };

// cada preset mostra um jeito diferente
const PRESETS = [
  { id: 'riso', name: { pt: 'Risografia', en: 'Risograph' }, theme: 'kata', print: true, state: { source: 'noise', noise: 'cloud', scale: 2, mode: 'ink', cell: 14, contrast: 150, inks: 3, inkSlip: 20, inkAngle: 30, dist: 'flow', amount: 50 } },
  { id: 'misprint', name: { pt: 'Fora de registro', en: 'Off register' }, theme: 'nordico', print: true, state: { source: 'noise', noise: 'cloud', scale: 2, mode: 'ink', cell: 18, contrast: 170, bright: -12, inks: 3, inkSlip: 85, inkAngle: 45, dist: 'swirl', amount: 60 } },
  { id: 'birth', name: { pt: 'Nasce do centro', en: 'Born from center' }, state: { source: 'noise', noise: 'cells', scale: 2, mode: 'ink', cell: 12, contrast: 150, inks: 3, inkSlip: 0, inkAngle: 30, dist: 'none', reveal: 'center' } },
  { id: 'divide', name: { pt: 'Partindo', en: 'Breaking apart' }, state: { source: 'noise', noise: 'cloud', scale: 2.5, mode: 'tone', cell: 9, contrast: 150, dist: 'none', reveal: 'split' } },
  { id: 'cloud', name: { pt: 'Nuvem de formas', en: 'Shape cloud' }, state: { source: 'noise', noise: 'cloud', mode: 'tone', cell: 12, dist: 'flow', amount: 35 } },
  { id: 'stone', name: { pt: 'Pedra', en: 'Stone' }, state: { source: 'noise', noise: 'cells', scale: 4, mode: 'tone', cell: 10, dist: 'none', contrast: 150 } },
  { id: 'marble', name: { pt: 'Mármore', en: 'Marble' }, state: { source: 'noise', noise: 'veins', scale: 2.5, mode: 'dither', cell: 8, dist: 'flow', amount: 60 } },
  { id: 'news', name: { pt: 'Jornal', en: 'Newspaper' }, state: { source: 'gradient', mode: 'halftone', cell: 9, contrast: 150, dist: 'wave', amount: 30, color: 'two' }, look: { background: '#ebe5d6', colors: ['#1b1a18'], shapes: ['disc'] } },
  { id: 'engrave', name: { pt: 'Gravura', en: 'Engraving' }, theme: 'kata', print: true, state: { source: 'noise', noise: 'cloud', scale: 2, mode: 'lines', cell: 8, dist: 'flow', amount: 50 } },
  // achado do Kenji (21/12): linhas com falha e lente, no tema Vintage
  { id: 'scan', name: { pt: 'Varredura', en: 'Scanlines' }, theme: 'vintage', state: { source: 'noise', noise: 'cloud', scale: 2.5, mode: 'lines', cell: 5, contrast: 160, bright: 0, invert: false, mix: false, turn: false, dist: 'glitch', amount: 80, lens: true, color: 'two', motion: true, speed: 'medium', seed: 258, flowAlign: true, layer2: 'none' } },
  { id: 'glitch', name: { pt: 'Falha', en: 'Glitch' }, state: { source: 'noise', noise: 'veins', mode: 'dither', cell: 8, dist: 'glitch', amount: 70, mix: true } },
  { id: 'mirror', name: { pt: 'Caleidoscópio', en: 'Kaleidoscope' }, state: { source: 'noise', noise: 'cells', scale: 3, mode: 'halftone', cell: 12, dist: 'mirror', amount: 40, turn: true } },
  { id: 'grow', name: { pt: 'Caminhos que andam', en: 'Moving paths' }, state: { source: 'reaction', reaction: 'maze', mode: 'tone', cell: 9, dist: 'none', contrast: 140 } },
  { id: 'coral', name: { pt: 'Coral', en: 'Coral' }, state: { source: 'reaction', reaction: 'coral', mode: 'halftone', cell: 12, dist: 'none', layer2: 'outline', l2Mult: 4 } },
  { id: 'split', name: { pt: 'Células que dividem', en: 'Splitting cells' }, state: { source: 'noise', noise: 'cells', scale: 2, mode: 'tone', cell: 8, sub: 2, detail: 60, dist: 'flow', amount: 30 } },
  { id: 'current', name: { pt: 'Correnteza', en: 'Current' }, state: { source: 'noise', noise: 'veins', scale: 2.5, mode: 'halftone', cell: 11, flowAlign: true, dist: 'flow', amount: 50 } },
  { id: 'drip', name: { pt: 'Tinta escorrendo', en: 'Dripping ink' }, state: { source: 'gradient', mode: 'dither', cell: 9, dist: 'drip', amount: 70, color: 'two' } },
  { id: 'fit', name: { pt: 'Encaixe', en: 'Fit' }, state: { source: 'noise', noise: 'cells', scale: 2, mode: 'fit', cell: 12, dist: 'flow', amount: 25, contrast: 160 } },
  { id: 'edges', name: { pt: 'Só contornos', en: 'Outlines only' }, state: { source: 'noise', noise: 'veins', scale: 2, mode: 'tone', cell: 8, edges: true, edgeAmt: 60, dist: 'flow', amount: 40 } },
  { id: 'contour', name: { pt: 'Mapa', en: 'Map' }, state: { source: 'noise', noise: 'cloud', scale: 3, mode: 'contour', cell: 9, bands: 9, contrast: 150 } },
  { id: 'poster', name: { pt: 'Cartaz', en: 'Poster' }, theme: 'kata', print: true, state: { source: 'gradient', mode: 'fit', cell: 16, posterize: true, levels: 3, dist: 'swirl', amount: 50 } },
  { id: 'word', name: { pt: 'Letreiro', en: 'Sign' }, state: { source: 'noise', noise: 'cloud', mode: 'dither', cell: 7, maskOn: true, maskText: 'KA\nTA', maskSide: 'in', layer2: 'outline', l2Mult: 4, dist: 'flow', amount: 40 } },
  { id: 'grain', name: { pt: 'Grão', en: 'Grain' }, state: { source: 'noise', noise: 'grain', mode: 'tone', cell: 7, dist: 'swirl', amount: 60, mix: true, turn: true } },
];

// o que um link pode pedir: os mesmos limites dos controles
const LINK_RANGES = {
  ...FINISH_RANGES,
  scale: [1, 8, 0.5], cell: [3, 40, 1], contrast: [10, 600, 1], bright: [-60, 60, 1], amount: [0, 500, 1], seed: [1, 996, 1], sub: [0, 2, 1], inks: [2, 4, 1], inkSlip: [0, 100, 5], inkAngle: [0, 45, 1],
  detail: [0, 100, 5], l2Mult: [2, 10, 1], levels: [2, 6, 1], bands: [3, 24, 1], edgeAmt: [0, 100, 5], brush: [1, 20, 1],
};
// imagem, vídeo e câmera não viajam: a fonte vira ruído, e a cor "Da imagem" vira Tema
const LINK_OPTIONS = {
  format: [FILL_VALUE, PHOTO_VALUE, ...FORMATS.map((f) => f.value)],
  source: ['noise', 'gradient', 'reaction'],
  noise: ['cloud', 'cells', 'veins', 'grain'],
  reaction: ['spots', 'maze', 'coral', 'split'],
  mode: ['tone', 'halftone', 'dither', 'fit', 'contour', 'lines', 'ink'],
  mode2: ['tone', 'halftone', 'dither', 'fit', 'contour', 'ink'],
  reveal: ['none', 'center', 'sweep', 'tone', 'split'],
  dist: ['none', 'wave', 'flow', 'swirl', 'glitch', 'mirror', 'drip'],
  color: ['palette', 'two'],
  speed: Object.keys(SPEEDS),
  layer2: ['none', 'fill', 'outline'],
  paintOp: ['invert', 'color', 'erase', 'mode'],
  maskSide: ['in', 'out'],
};
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
function cleanLink(p, themes) {
  if (!p?.state) return null;
  const state = structuredClone(DEFAULT_STATE);
  for (const [k, v] of Object.entries(p.state)) {
    if (LINK_RANGES[k]) {
      const [min, max, step] = LINK_RANGES[k];
      if (Number.isFinite(v)) state[k] = Math.min(max, Math.max(min, Math.round(v / step) * step));
    } else if (LINK_OPTIONS[k]) state[k] = LINK_OPTIONS[k].includes(v) ? v : LINK_OPTIONS[k].includes(state[k]) ? state[k] : LINK_OPTIONS[k][0];
    else if (typeof state[k] === 'boolean') state[k] = v === true;
  }
  if (typeof p.state.maskText === 'string') state.maskText = p.state.maskText;
  // o pincel ligado prenderia o dedo de quem abre no celular
  state.paintOn = false;
  const pat = p.pattern || {};
  return {
    state,
    theme: p.theme && Object.hasOwn(themes, p.theme) ? p.theme : 'custom',
    pattern: {
      background: isHex(pat.background) ? pat.background : '',
      colors: (pat.colors || []).filter((c) => isHex(c?.color)).map((c) => ({ color: c.color, weight: Math.min(10, Math.max(0, Number.isFinite(c.weight) ? c.weight : 1)) })),
      shapesAllowed: (pat.shapesAllowed || []).filter((k) => Object.hasOwn(SHAPES, k)),
      shapeForms: cleanForms(pat.shapeForms),
    },
    paint: '',
  };
}

// as cores e as formas de antes de um preset que traz as dele: voltam no próximo
// preset que não traz, se ninguém mexeu nelas
let undress = null;
const lookNow = () => structuredClone({ themeKey: patternState.themeKey, background: patternState.background, colors: patternState.colors, shapesAllowed: patternState.shapesAllowed, shapeForms: patternState.shapeForms || {}, shapesByHand: !!patternState.shapesByHand });
let presetSel = 'default'; // o preset na tela, também quando a aba volta ('' = mexido)
let engine = null;
let cleanup = [];
let camStream = null;
let camReq = 0; // cada pedido de câmera ganha um número; parar a câmera invalida o pendente
let srcImage = null; // imagem enviada (fica entre trocas de aba)
let srcPhoto = ''; // o número com que ela foi guardada
let srcUrl = null; // blob: da imagem enviada, solto quando ela é trocada
let srcVideo = null; // arquivo de vídeo enviado: só a ficha dele; aberto apenas enquanto é a fonte
const REC_MAX = 30; // segundos de vídeo enviado numa gravação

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
    let exportSec = null;
    let recBtn = null;
    let pngBtn = null;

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
      showGlFail(previewWrap, 'fail');
      return;
    }
    engine.onContextLost(() => previewWrap.isConnected && showGlFail(previewWrap, 'lost'));

    const isFull = () => document.fullscreenElement === previewWrap;
    // proporção da foto ou do vídeo que está aberto; sem ela, vale a da tela
    const photoRatio = () => {
      const el = S.source === 'image' ? srcImage : S.source === 'video' ? clip?.el : null;
      const [w, h] = [el?.naturalWidth || el?.videoWidth, el?.naturalHeight || el?.videoHeight];
      return w && h ? Math.max(0.25, Math.min(4, w / h)) : 0;
    };
    const ratio = () => (S.format === PHOTO_VALUE && photoRatio() ? photoRatio() : S.format === FILL_VALUE || S.format === PHOTO_VALUE ? (isFull() ? Math.max(0.4, Math.min(2.6, window.innerWidth / window.innerHeight)) : fillRatio(stage, previewWrap)) : (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio);
    // nitidez da prévia: a tela de retina pediria 4× os pixels; a Textura
    // calcula cada pixel, então a prévia ao vivo fica em até ~1 megapixel
    // (o PNG exportado continua no tamanho cheio)
    const LIVE_PIXELS = 1.0e6;
    let scaleK = 1;
    let shownRatio = 1; // a proporção que está na tela é a que sai no arquivo
    let relayout = false; // mudou de tamanho no meio da gravação: refaz no fim
    function liveScale(cssW, cssH) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const k = Math.min(dpr, Math.sqrt(LIVE_PIXELS / Math.max(1, cssW * cssH)));
      return Math.max(0.5, k);
    }
    function layout() {
      if (!engine) return;
      // em tela cheia um formato fixo sobra dos lados em vez de esticar
      canvas.style.objectFit = isFull() ? 'contain' : '';
      relayout = engine.isRecording();
      if (relayout) return;
      const r = (shownRatio = ratio());
      fitPreview(stage, previewWrap, r);
      const rect = { width: previewWrap.offsetWidth, height: previewWrap.offsetHeight };
      const cssW = Math.max(200, isFull() ? Math.min(rect.width, rect.height * r) : rect.width);
      const k = liveScale(cssW, cssW / r);
      engine.setSize(cssW * k, (cssW * k) / r);
      if (Math.abs(k - scaleK) > 0.01) {
        scaleK = k;
        update();
      }
      exportSec?.refresh();
    }
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    function update() {
      if (!engine) return;
      // pintando, o dedo desenha em vez de rolar a página
      previewWrap.style.touchAction = S.paintOn || S.lens || S.source === 'reaction' ? 'none' : '';
      engine.setOptions({
        ...S,
        cell: S.cell * scaleK,
        speed: SPEEDS[S.speed] ?? 1,
        palette: paletteFromPattern(patternState, themeName()),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
      });
      resultTitle.textContent = `${t('tabTexture')}, ${tl('m_' + S.mode)}, ${themeName()}`;
      choice?.paint();
      history?.recordSoon();
    }
    let choice = null; // de que cor a foto sai
    // histórico: cada mudança vira uma versão (com tema, cores, formas e pintura).
    // A imagem enviada não entra (é grande): a versão reabre com a imagem atual.
    const snap = () => ({
      state: structuredClone(S),
      preset: presetSel,
      theme: patternState.themeKey || null,
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])], shapeForms: structuredClone(patternState.shapeForms || {}) },
      paint: engine?.getPaint() || '',
    });
    let history = null;
    const restore = (p) => {
        if (!p || typeof p.state !== 'object') return;
        const cam = S.source === 'camera';
        Object.assign(S, structuredClone(DEFAULT_STATE), p.state);
        if (S.source === 'camera' && !cam) S.source = 'noise';
        if (!PHOTO_ID.test(String(S.photo).replace(/^photo:/, ''))) S.photo = '';
        const lost = S.source === 'image' && S.photo && S.photo !== srcPhoto;
        if (lost) bringPhoto(S.photo);
        else if (S.source === 'image' && !S.photo && srcPhoto) S.photo = srcPhoto;
        if ((S.source === 'image' && !srcImage && !lost) || (S.source === 'video' && !srcVideo)) S.source = 'noise';
        if (S.source === 'reaction' && !engine.canReact()) S.source = 'noise';
        if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
        if (p.pattern && Array.isArray(p.pattern.colors) && p.pattern.colors.length) {
          patternState.themeKey = p.theme || 'custom';
          if (p.pattern.background) patternState.background = p.pattern.background;
          patternState.colors = structuredClone(p.pattern.colors);
          if (Array.isArray(p.pattern.shapesAllowed) && p.pattern.shapesAllowed.length) patternState.shapesAllowed = [...p.pattern.shapesAllowed];
          patternState.shapeForms = cleanForms(p.pattern.shapeForms);
        }
        engine.setPaint(p.paint || '');
        engine.setMaskText(S.maskText);
        presetSel = typeof p.preset === 'string' ? p.preset : '';
        mine.sync();
        syncSource();
        layout();
        update();
        buildSidebar();
    };
    const mine = createMyPresets({ id: 'texture', capture: snap, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    history = createHistory({
      id: 'texture',
      capture: snap,
      restore,
      canvas: () => engine?.stillCanvas() || canvas,
      exportBlob: async (long) => {
        const b = await makePng(long);
        if (!b) throw Object.assign(new Error('Textura: sem imagem'), { quiet: engine.isRecording() });
        return b;
      },
      actions: {
        lucky: () => lucky(),
        png: () => savePng(),
        pause: () => {
          if (S.source === 'video' && clip) return toggleClip();
          S.motion = !S.motion;
          update();
          buildSidebar();
        },
      },
      stage: () => previewWrap,
      // a pintura não cabe num link; aspas e < > no texto fariam ele ser recusado
      forLink: (p) => {
        p.paint = '';
        p.state.maskText = p.state.maskText.replace(/['`]/g, '’').replace(/"/g, '”').replace(/[<>]/g, '').slice(0, 400);
        return p;
      },
      losesPhoto: (p) => ['image', 'video', 'camera'].includes(p.state.source),
      cleanLink: (p) => cleanLink(p, themes),
    });
    const offKeys = history.listenKeys();

    choice = createColorChoice((before) => (before ? history.record() : (update(), buildSidebar(), history.record())));
    // fonte: imagem e câmera
    function stopCamera() {
      camReq++;
      camStream?.getTracks().forEach((tr) => tr.stop());
      camStream = null;
    }
    async function startCamera() {
      // enquanto o navegador pede permissão a pessoa pode trocar de fonte ou
      // de aba (e voltar: aí `engine` já é outro); nesses casos o pedido vale nada
      const req = ++camReq;
      const eng = engine;
      const stale = () => req !== camReq || engine !== eng;
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
        if (stale()) return stream.getTracks().forEach((tr) => tr.stop());
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.srcObject = stream;
        await v.play();
        if (stale()) return stream.getTracks().forEach((tr) => tr.stop());
        closeClip();
        // troca a câmera antiga sem invalidar este pedido
        camStream?.getTracks().forEach((tr) => tr.stop());
        camStream = stream;
        engine.setSource(v);
        S.source = 'camera';
        update();
        buildSidebar();
      } catch (err) {
        if (stream && stream !== camStream) stream.getTracks().forEach((tr) => tr.stop());
        if (stale()) return;
        console.error(err);
        showToast(tl('cameraFail'), { kind: 'error' });
        // o seletor já tinha marcado Câmera: volta pra fonte de verdade
        buildSidebar();
      }
    }
    // vídeo enviado: aberto só enquanto é a fonte
    let clip = null;
    let clipReq = 0;
    function closeClip() {
      clipReq++;
      clip?.close();
      clip = null;
    }
    // o vídeo está sendo gravado: trocar a fonte agora cortaria a gravação
    function clipBusy() {
      const busy = S.source === 'video' && engine.isRecording();
      if (busy) showToast(tl('waitRec'));
      return busy;
    }
    async function useVideo(file) {
      if (clipBusy()) return;
      const eng = engine;
      const req = ++clipReq;
      try {
        const next = await showWhile(openClipFile(file), previewWrap, 'dots');
        if (req !== clipReq || engine !== eng) return next.close();
        closeClip();
        stopCamera();
        clip = next;
        srcVideo = file;
        S.source = 'video';
        if (S.format === FILL_VALUE) S.format = PHOTO_VALUE;
        engine.setSource(clip.el);
        layout();
        update();
        buildSidebar();
      } catch (err) {
        if (req !== clipReq || engine !== eng) return;
        console.warn('Textura: vídeo', err);
        showToast(tl('videoFail'), { kind: 'error', duration: 5000 });
        if (srcVideo === file) srcVideo = null;
        buildSidebar();
      }
    }
    function toggleClip() {
      if (!clip || clipBusy()) return;
      clip.setPlaying(!clip.isPlaying());
      engine.kick();
      buildSidebar();
    }
    // a peça guardada volta com a foto dela
    async function bringPhoto(key) {
      const eng = engine;
      try {
        const blob = await loadPhoto(key.slice(6));
        if (engine !== eng || S.photo !== key || S.source !== 'image') return;
        if (blob) return await useImage(blob, key);
      } catch (err) {
        console.error(err);
      }
      if (engine !== eng || S.photo !== key) return;
      showToast(tl('photoGone'), { kind: 'error' });
      if (srcImage) S.photo = srcPhoto;
      else Object.assign(S, { source: 'noise', photo: '' });
      syncSource();
      update();
      buildSidebar();
    }
    async function useImage(blob, known = '') {
      if (clipBusy()) return;
      const eng = engine;
      try {
        const { url, img } = await loadImageAsset(blob);
        // trocou de aba enquanto a imagem abria
        if (engine !== eng) return URL.revokeObjectURL(url);
        // a imagem antiga sai de uso: solta o blob dela
        if (srcUrl) URL.revokeObjectURL(srcUrl);
        srcUrl = url;
        srcImage = img;
        S.photo = srcPhoto = known;
        if (!known)
          shrinkPhoto(blob)
            .then(savePhoto)
            .then((id) => {
              if (srcImage !== img) return;
              srcPhoto = 'photo:' + id;
              noteLastPhoto(id);
              if (S.source === 'image') (S.photo = srcPhoto), history?.recordSoon();
            })
            .catch((err) => console.error(err)); // sem espaço: vale só agora
        stopCamera();
        closeClip();
        // a primeira foto entra inteira: a distorção do desenho de abertura não vale pra ela
        if (S.source !== 'image' && !known && S.dist === 'flow' && S.amount === 35) S.dist = 'none';
        S.source = 'image';
        // a arte nasce no formato da foto, sem cortar; escolher outro continua valendo
        if (S.format === FILL_VALUE && !known) S.format = PHOTO_VALUE;
        engine.setSource(img);
        layout();
        update();
        choice.read(img).then((ok) => ok && engine === eng && !known && S.source === 'image' && !document.body.classList.contains('phone-ui') && choice.float(previewWrap));
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('imgFail'), { kind: 'error' });
      }
    }
    function syncSource() {
      if (S.source !== 'camera') stopCamera();
      if (S.source !== 'video') closeClip();
      if (S.source === 'image' && srcImage) engine.setSource(srcImage);
      else if (S.source === 'video' && clip) engine.setSource(clip.el);
      else if (S.source === 'video' && srcVideo) {
        engine.setSource(null);
        useVideo(srcVideo);
      } else if (S.source !== 'camera') engine.setSource(null);
    }
    const offPaste = listenForPaste(window, { onImage: (blob) => useImage(blob) });
    // vídeo copiado no computador e colado aqui, e arquivo solto na imagem
    const onPasteVideo = (e) => {
      const f = [...(e.clipboardData?.files || [])].find(isVideoFile);
      if (f) useVideo(f);
    };
    window.addEventListener('paste', onPasteVideo);
    const onDragOver = (e) => e.preventDefault();
    const onDrop = (e) => {
      e.preventDefault();
      const files = [...(e.dataTransfer?.files || [])];
      const v = files.find(isVideoFile);
      const i = files.find((f) => f.type.startsWith('image/'));
      if (v) useVideo(v);
      else if (i) useImage(i);
    };
    stage.addEventListener('dragover', onDragOver);
    stage.addEventListener('drop', onDrop);

    // lente: o mouse por cima da imagem
    let painting = false;
    // ponto do mouse na imagem, de 0 a 1 (em tela cheia ela pode ter sobra em volta)
    const pointAt = (e) => {
      const r = previewWrap.getBoundingClientRect();
      const k = isFull() ? Math.min(r.width / canvas.width, r.height / canvas.height) : 0;
      const w = k ? canvas.width * k : r.width;
      const h = k ? canvas.height * k : r.height;
      return [(e.clientX - r.left - (r.width - w) / 2) / w, (e.clientY - r.top - (r.height - h) / 2) / h];
    };
    const paintFrom = (e, first) => {
      engine.paintAt(...pointAt(e), S.brush / 100, S.eraser, first);
    };
    const onMove = (e) => {
      if (painting) return paintFrom(e, false);
      if (e.pointerType === 'touch' && !S.lens && S.source !== 'reaction') return;
      const [x, down] = pointAt(e);
      // lente desligada: não acorda o desenho a cada movimento do mouse
      const [u, v] = finishPoint(S, x, 1 - down, canvas.width / canvas.height);
      if (S.lens) engine.setLens(u, v, true);
      if (S.source === 'reaction') engine.setBrush(u, v, e.buttons === 1);
    };
    const onLeave = () => (engine.setLens(0.5, 0.5, false), engine.setBrush(0, 0, false));
    const onUp = (e) => {
      engine.setBrush(0, 0, false);
      if (e?.pointerType === 'touch') onLeave(); // sem dedo, sem lente
      if (painting) {
        painting = false;
        engine.endPaint();
        history.record();
        buildSidebar();
      }
    };
    const onDown = (e) => {
      if (S.paintOn) {
        e.preventDefault();
        painting = true;
        try {
          previewWrap.setPointerCapture(e.pointerId);
        } catch {}
        return paintFrom(e, true);
      }
      if (e.pointerType === 'touch' && S.lens) onMove(e);
      if (S.source !== 'reaction') return;
      const [x, down] = pointAt(e);
      engine.setBrush(x, 1 - down, true);
    };
    previewWrap.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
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
        options: withIcons(key === 'mode' || key === 'mode2' ? 'texture' : '', values.map((v) => ({ value: v, label: tl(key === 'speed' ? v : key === 'maskSide' ? `ms_${v}` : `${(label || key).slice(0, 1)}_${v}`) }))),
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update();
          if (rebuild) buildSidebar();
        },
      }).el;
    }
    const slider = (key, min, max, step, fmt = (v) => `${v}%`) =>
      createSlider({ label: tl(key), min, max, step, value: S[key], def: DEFAULT_STATE[key], soft: max > 200, formatValue: fmt, onChange: (v) => ((S[key] = v), update()) }).el;
    const toggle = (key, rebuild = false) =>
      createToggleSwitch({ label: tl(key), value: S[key], onChange: (v) => ((S[key] = v), update(), rebuild && buildSidebar()) }).el;

    // fonte que é da pessoa: Sorte e preset não trocam
    const own = () => S.source === 'image' || S.source === 'video' || S.source === 'camera';
    // cada toque vale por si: um toque novo no meio encerra o anterior
    let luckyTurn = 0;
    async function lucky() {
      history.record();
      const turn = ++luckyTurn;
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected });
      } finally {
        history.resume();
      }
      if (turn !== luckyTurn || !canvas.isConnected) return;
      buildSidebar();
      history.record();
    }
    function rollLucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      if (!own()) S.source = pick(['noise', 'noise', 'noise', 'gradient', ...(engine.canReact() ? ['reaction'] : [])]);
      S.noise = fresh('ruido', ['cloud', 'cells', 'veins', 'grain']);
      S.scale = pick([1.5, 2.5, 3, 4, 6]);
      S.mode = fresh('textura', ['tone', 'tone', 'halftone', 'dither', 'lines', 'fit', 'fit', 'contour', 'contour', 'ink', 'ink']);
      S.inks = pick([2, 3, 3, 4]);
      S.inkSlip = pick([0, 15, 30, 60]);
      S.inkAngle = pick([0, 15, 30, 45]);
      // só com o movimento ligado ele aparece
      S.reveal = S.motion && Math.random() < 0.2 ? pick(['center', 'sweep', 'tone', 'split']) : 'none';
      S.posterize = Math.random() < 0.25;
      S.levels = pick([2, 3, 4]);
      S.edges = Math.random() < 0.15;
      S.cell = pick([5, 7, 9, 12, 16]);
      S.contrast = pick([100, 130, 160]);
      S.dist = fresh('distorcao', ['none', 'wave', 'flow', 'flow', 'swirl', 'glitch', 'mirror', 'drip']);
      S.reaction = pick(['spots', 'maze', 'coral', 'split']);
      S.sub = pick([0, 0, 1, 2]);
      S.detail = pick([30, 50, 70]);
      S.flowAlign = Math.random() < 0.3;
      S.layer2 = pick(['none', 'none', 'none', 'fill', 'outline']);
      S.l2Mult = pick([3, 4, 6]);
      S.amount = pick([20, 40, 60, 80]);
      S.mix = Math.random() < 0.4;
      S.turn = Math.random() < 0.4;
      S.invert = Math.random() < 0.2;
      S.color = S.mode === 'ink' ? S.color : pick(['palette', 'palette', 'two']);
      if (S.mode === 'ink') S.cell = pick([7, 9, 12, 16, 20]);
      rollFinish(S);
      S.seed = 1 + Math.floor(Math.random() * 996);
      if (Math.random() < 0.4) applyTheme(freshTheme(themes), themes);
      presetSel = '';
      mine.clear();
      update();
    }

    // PNG com esse lado maior, na proporção que está na tela
    async function makePng(long) {
      // o vídeo usa o mesmo canvas: mudar o tamanho agora estragaria a gravação
      if (engine.isRecording()) {
        showToast(tl('waitRec'));
        return null;
      }
      return engine.exportPNG(...sizeFor(shownRatio, long));
    }
    let savingPng = false;
    async function savePng() {
      if (savingPng) return;
      if (engine.isRecording()) return showToast(tl('waitRec'));
      savingPng = true;
      const name = `${fileName(t('tabTexture'), tl('m_' + S.mode), themeInFile())}.png`;
      try {
        const blob = await makePng(getPngSize());
        if (!blob) throw new Error('PNG vazio');
        await saveImage(blob, name, { cut: true });
        flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        savingPng = false;
      }
    }
    // o painel pode ser refeito durante a gravação: pinta sempre o botão atual
    function paintRec(at) {
      const on = !!engine?.isRecording();
      recBtn.el.querySelector('.control-button-label').textContent = on && at ? tl('recAt').replace('{a}', at[0]).replace('{b}', at[1]) : tl(on ? 'recLoop' : 'record');
      recBtn.el.classList.toggle('is-busy', on);
    }
    // vídeo ou GIF de uma peça parada: o movimento liga só pra gravar
    let lent = false;
    function lendMotion() {
      if (S.motion) return;
      lent = true;
      history.pause();
      S.motion = true;
      update();
      buildSidebar();
    }
    function giveMotionBack() {
      if (!lent) return;
      lent = false;
      S.motion = false;
      update();
      buildSidebar();
      history.resume();
    }
    const clipDur = () => Math.min(REC_MAX, clip?.duration() || REC_MAX);
    function recordVideo() {
      if (engine.isRecording()) return;
      const file = S.source === 'video' && clip;
      if (!file) lendMotion();
      const name = fileName(t('tabTexture'), tl('m_' + S.mode));
      engine.recordLoop(videoSize(shownRatio), (res) => {
        paintRec();
        if (engine) giveMotionBack();
        if (relayout) layout();
        if (!res?.blob?.size) return showToast(tl('recFail'), { kind: 'error' });
        downloadBlob(res.blob, `${name}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
      }, file ? { cue: file.cue, release: file.release, now: file.now, roll: file.roll, dur: clipDur(), onTime: (a, b) => paintRec([Math.floor(a), Math.round(b)]) } : null);
      paintRec();
    }

    // mudou a paleta: o limite de tintas pode mudar junto
    let inksShown = 0;
    function recolor() {
      update();
      if (inkCount(paletteFromPattern(patternState)) !== inksShown) buildSidebar();
    }
    function buildSidebar() {
      inksShown = inkCount(paletteFromPattern(patternState));
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      const formatPicker = createFrameTilePicker({
        options: [...(photoRatio() ? [{ value: PHOTO_VALUE, ratio: photoRatio(), caption: tl('fmtPhoto') }] : []), fillOption(stage, previewWrap), ...FORMATS].map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format === PHOTO_VALUE && !photoRatio() ? FILL_VALUE : S.format,
        onChange: (v) => {
          S.format = v;
          if (v === 'paper' && typeof getPngChoice() !== 'string') setPngSize('A4');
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
          options: ['noise', 'gradient', ...(engine.canReact() ? ['reaction'] : []), 'image', 'video', 'camera'].map((v) => ({ value: v, label: tl('s_' + v) })),
          value: S.source,
          onChange: (v) => {
            if (clipBusy()) return buildSidebar();
            if (v === 'camera') return startCamera();
            stopCamera();
            S.source = v;
            previewWrap.querySelector('.cc-float')?.remove(); // Da foto ou Do Kata: já não há foto
            syncSource();
            layout();
            update();
            buildSidebar();
          },
        }).el,
      ];
      if (S.source === 'noise')
        srcEls.push(
          seg('noise', ['cloud', 'cells', 'veins', 'grain'], { rebuild: true }),
          // o grão tem o tamanho da célula
          ...(S.noise === 'grain' ? [] : [createSlider({ label: tl('scale'), min: 1, max: 8, step: 0.5, value: S.scale, def: DEFAULT_STATE.scale, formatValue: (v) => `${v}`, onChange: (v) => ((S.scale = v), update()) }).el])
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
        // sem foto na mão: as mesmas de exemplo do Studio
        const tries = document.createElement('div');
        tries.className = 'ph-examples';
        for (const id of ['cube', 'waves', 'blocks', 'mural', 'maze']) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'tx-try';
          const img = new Image();
          img.alt = `${tl('tryPhoto')} ${id}`;
          img.src = `/src/modules/studio/samples/${id}-s1.webp`;
          b.append(img);
          b.addEventListener('click', () => fetch(`/src/modules/studio/samples/${id}-1.webp`).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then(useImage));
          tries.append(b);
        }
        const triesName = document.createElement('span');
        triesName.className = 'control-label';
        triesName.textContent = tl('tryPhoto');
        const triesBox = document.createElement('div');
        triesBox.className = 'control';
        triesBox.append(triesName, tries);
        srcEls.push(file, row, triesBox, hint(srcImage ? tl('pasteHint') : tl('noImage') + ' ' + tl('pasteHint')));
        if (srcImage) srcEls.push(choice.view());
      }
      if (S.source === 'video') {
        const file = document.createElement('input');
        file.type = 'file';
        file.accept = 'video/*';
        file.hidden = true;
        file.className = 'tx-video-file';
        file.addEventListener('change', () => file.files[0] && useVideo(file.files[0]));
        const send = createButton({ label: tl(clip ? 'swapVideo' : 'upVideo'), onClick: () => !clipBusy() && file.click() }).el;
        if (!clip) srcEls.push(file, send, hint(tl(srcVideo ? 'opening' : 'noVideo')));
        else {
          const row = document.createElement('div');
          row.className = 'ob-dock-row';
          row.append(createButton({ label: tl(clip.isPlaying() ? 'pause' : 'play'), onClick: toggleClip }).el, send);
          const long = clip.duration() > REC_MAX;
          srcEls.push(file, row, ...clipControls({ clip, busy: clipBusy, reopen: useVideo, changed: (all) => (engine.kick(), all && buildSidebar()) }), hint(tl(long ? 'videoLong' : 'videoHint').replace('{n}', Math.max(1, Math.round(clipDur())))));
        }
      }
      if (S.source === 'reaction')
        srcEls.push(
          seg('reaction', ['spots', 'maze', 'coral', 'split'], { label: 'reaction' }),
          createButton({ label: tl('reseed'), onClick: () => engine.reseed() }).el,
          hint(tl('reactHint'))
        );
      if (S.source === 'camera')
        srcEls.push(createButton({ label: tl('cameraOff'), onClick: () => (stopCamera(), (S.source = 'noise'), syncSource(), update(), buildSidebar()) }).el);
      sidebar.appendChild(createSection(tl('source'), srcEls, { id: 'source' }));

      // textura
      const modeEls = [
        seg('mode', ['tone', 'halftone', 'dither', 'fit', 'contour', 'lines', 'ink'], { rebuild: true }),
        hint(tl('h_' + S.mode)),
        createSlider({ label: tl('cell'), min: 3, max: 40, step: 1, value: S.cell, def: DEFAULT_STATE.cell, formatValue: (v) => `${v}px`, onChange: (v) => ((S.cell = v), update()) }).el,
      ];
      const inky = S.mode === 'ink';
      if (S.mode === 'contour')
        modeEls.push(createStepper({ label: tl('bands'), min: 3, max: 24, step: 1, value: S.bands, onChange: (v) => ((S.bands = v), update()) }).el, toggle('bandFill'));
      if (inky) {
        const max = inkCount(paletteFromPattern(patternState));
        if (max > 1) modeEls.push(createStepper({ label: tl('inks'), min: 2, max, step: 1, value: Math.min(S.inks, max), onChange: (v) => ((S.inks = v), update()) }).el);
        modeEls.push(slider('inkSlip', 0, 100, 5), slider('inkAngle', 0, 45, 1, (v) => `${v}°`));
        // foto e vídeo podem separar pela cor de verdade, não só pelo claro e escuro
        if (own())
          modeEls.push(
            createSegmented({
              label: tl('inkBy'),
              options: ['palette', 'image'].map((v) => ({ value: v, label: tl('by_' + v) })),
              value: S.color === 'image' ? 'image' : 'palette',
              onChange: (v) => ((S.color = v), update()),
            }).el
          );
      }
      // no encaixe a forma e o giro já vêm da imagem
      const many = (patternState.shapesAllowed || []).length > 1;
      const mixes = S.mode === 'halftone' || S.mode === 'dither' || S.mode === 'contour' || inky;
      if (mixes && many) modeEls.push(toggle('mix', true));
      // sem misturar, a forma é uma só: se ela é igual dos quatro lados, girar não muda nada
      if (!['lines', 'fit', 'contour'].includes(S.mode) && (!mixes || (S.mix && many) || !SAME_TURNED.has(patternState.shapesAllowed?.[0]))) modeEls.push(toggle('turn'));
      if (!['lines', 'fit', 'contour'].includes(S.mode) && !inky) modeEls.push(toggle('flowAlign'));
      if (S.mode !== 'lines' && !inky) {
        modeEls.push(
          createSegmented({
            label: tl('sub'),
            options: [0, 1, 2].map((v) => ({ value: String(v), label: tl('s' + v) })),
            value: String(S.sub),
            onChange: (v) => ((S.sub = +v), update(), buildSidebar()),
          }).el
        );
        if (S.sub > 0) modeEls.push(slider('detail', 0, 100, 5), hint(tl('subHint')));
      }
      if (!inky) modeEls.push(
        createSegmented({
          label: tl('layer'),
          options: ['none', 'fill', 'outline'].map((v) => ({ value: v, label: tl('l_' + v) })),
          value: S.layer2,
          onChange: (v) => ((S.layer2 = v), update(), buildSidebar()),
        }).el
      );
      if (S.layer2 !== 'none' && !inky)
        modeEls.push(createSlider({ label: tl('l2Mult'), min: 2, max: 10, step: 1, value: S.l2Mult, def: DEFAULT_STATE.l2Mult, formatValue: (v) => `${v}×`, onChange: (v) => ((S.l2Mult = v), update()) }).el);
      sidebar.appendChild(createSection(tl('texture'), modeEls, { id: 'tx-texture' }));

      // ajustes da imagem
      const adjEls = [
        slider('contrast', 10, 600, 1),
        createSlider({ label: tl('bright'), min: -60, max: 60, step: 1, value: S.bright, def: DEFAULT_STATE.bright, formatValue: (v) => `${v > 0 ? '+' : ''}${v}`, onChange: (v) => ((S.bright = v), update()) }).el,
        ...(S.edges && !inky && S.mode !== 'contour' ? [] : [toggle('invert')]), // a borda é a mesma no negativo
        // as curvas já são degraus do tom
        ...(S.mode === 'contour' ? [] : [toggle('posterize', true)]),
      ];
      if (S.posterize && S.mode !== 'contour') adjEls.push(createStepper({ label: tl('levels'), min: 2, max: 6, step: 1, value: S.levels, onChange: (v) => ((S.levels = v), update()) }).el);
      const edgy = !inky && S.mode !== 'contour';
      if (edgy) adjEls.push(toggle('edges', true));
      if (S.edges && edgy) adjEls.push(slider('edgeAmt', 0, 100, 5), hint(tl('edgesHint')));
      sidebar.appendChild(createSection(tl('adjust'), adjEls, { id: 'tx-adjust' }));

      // distorção
      const distEls = [seg('dist', ['none', 'wave', 'flow', 'swirl', 'glitch', 'mirror', 'drip'], { rebuild: true })];
      if (S.dist !== 'none') distEls.push(slider('amount', 0, 500, 1));
      distEls.push(toggle('lens'), hint(tl('lensHint')));
      sidebar.appendChild(createSection(tl('dist'), distEls, { id: 'tx-dist' }));
      sidebar.appendChild(createFinishSection({ state: S, update, rebuild: buildSidebar, svg: true, moves: () => S.motion }));

      // pincel: pintar por cima, como num pôster
      const paintEls = [toggle('paintOn', true)];
      // sempre no mesmo lugar: aparecer depois do primeiro traço empurrava a lista
      const clearPaintBtn = () => createButton({ label: tl('clearPaint'), onClick: () => (engine.clearPaint(), buildSidebar(), history.record()) }).el;
      // o que o pincel faz só aparece com o pincel ligado ou com algo já pintado
      const painting = S.paintOn || engine.hasPaint();
      // o pincel de outro modo começa num modo diferente do que já está na tela
      if (painting && S.paintOp === 'mode' && S.mode2 === S.mode) (S.mode2 = S.mode === 'halftone' ? 'dither' : 'halftone'), update();
      if (painting) paintEls.push(seg('paintOp', ['invert', 'color', 'erase', 'mode'], { rebuild: true, label: 'paintOp' }));
      if (painting && S.paintOp === 'mode')
        paintEls.push(
          createSegmented({
            label: tl('mode2'),
            options: ['tone', 'halftone', 'dither', 'fit', 'contour', ...(inky ? [] : ['ink'])].filter((v) => v !== S.mode).map((v) => ({ value: v, label: tl('m_' + v) })),
            value: S.mode2,
            onChange: (v) => ((S.mode2 = v), update()),
          }).el
        );
      if (S.paintOn) paintEls.push(createSlider({ label: tl('brush'), min: 1, max: 20, step: 1, value: S.brush, def: DEFAULT_STATE.brush, formatValue: (v) => `${v}`, onChange: (v) => (S.brush = v) }).el, toggle('eraser'));
      if (painting) paintEls.push(clearPaintBtn());
      // desligado, a pintura continua na imagem: o botão de apagar fica à vista
      if (engine.hasPaint()) paintEls.at(-1).dataset.keep = '';
      paintEls.push(hint(tl('paintHint')));
      sidebar.appendChild(createSection(tl('paint'), paintEls, { id: 'tx-paint', lead: true }));

      // texto na imagem: a textura só dentro (ou só fora) das letras
      const maskEls = [toggle('maskOn', true)];
      if (S.maskOn) {
        const area = document.createElement('textarea');
        area.className = 'preset-name-input';
        area.rows = 2;
        area.spellcheck = false;
        area.value = S.maskText;
        area.setAttribute('aria-label', tl('maskText'));
        Object.assign(area.style, { width: '100%', resize: 'vertical', minHeight: '52px', lineHeight: '1.35', fontSize: '15px', boxSizing: 'border-box' });
        let typing = 0;
        area.addEventListener('input', () => {
          S.maskText = area.value;
          clearTimeout(typing);
          typing = setTimeout(() => engine && (engine.setMaskText(S.maskText), history.recordSoon()), 120);
        });
        const wrap = document.createElement('label');
        wrap.className = 'control';
        const lab = document.createElement('span');
        lab.className = 'control-label';
        lab.textContent = tl('maskText');
        wrap.append(lab, area);
        maskEls.push(wrap, seg('maskSide', ['in', 'out'], { label: 'maskSide' }));
      }
      sidebar.appendChild(createSection(tl('mask'), maskEls, { id: 'tx-mask', lead: true }));

      // formas e cores: os blocos de todas as abas
      if (S.mode !== 'lines' || S.layer2 !== 'none')
        sidebar.appendChild(createSection(tl('shapes'), [createPatternShapes({ onChange: () => (update(), (patternState.shapesAllowed.length > 1 !== many || (mixes && !S.mix)) && buildSidebar()) }), hint(tl('shapesHint'))], { id: 'shapes' }));
      const colorModes = ['palette', 'two', ...(own() ? ['image'] : [])];
      if (!colorModes.includes(S.color)) S.color = 'palette';
      sidebar.appendChild(
        createSection(tl('colors'), [...(inky ? [] : [seg('color', colorModes)]), ...createPatternColors({ onChange: inky ? recolor : update, onRebuild: buildSidebar })], { id: 'colors' })
      );
      sidebar.appendChild(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }));

      // movimento
      const motEls = [toggle('motion', true)];
      if (S.motion) {
        motEls.push(
          seg('speed', ['slow', 'medium', 'fast'].map((v) => v), { label: 'speed' }),
          createSegmented({
            label: tl('reveal'),
            options: ['none', 'center', 'sweep', 'tone', 'split'].map((v) => ({ value: v, label: tl('v_' + v) })),
            value: S.reveal,
            onChange: (v) => ((S.reveal = v), update(), v !== 'none' && engine.rewind(), buildSidebar()),
          }).el
        );
        if (S.reveal !== 'none') motEls.push(hint(tl('revealHint')));
      }
      sidebar.appendChild(createSection(tl('motion'), motEls, { id: 'tx-motion', lead: true }));
      exportSec = createExportSection({ ratio: () => shownRatio, video: true, toTexture: makePng, from: 'texture', clear: true, seconds: () => (S.source === 'video' && clip ? clipDur() : engine.turn()) });
      sidebar.appendChild(exportSec.el);

      // dock
      const lang = getLang();
      const presetOpts = [{ value: 'default', label: tl('presetDefault') }, ...presetsIn(PRESET_GROUPS, PRESETS, lang), ...mine.options()];
      const shownPreset = mine.value || (presetOpts.some((o) => o.value === presetSel) ? presetSel : '');
      if (!shownPreset) presetOpts.unshift({ value: '', label: tl('presetCustom') });
      const presetSelect = createSelect({
        arrows: true,
        label: tl('presetPick'),
        options: presetOpts,
        value: shownPreset,
        onChange: (v) => {
          if (!v || mine.apply(v)) return;
          history.record();
          presetSel = v;
          if (undress && JSON.stringify(lookNow()) === undress.now) Object.assign(patternState, structuredClone(undress.before));
          const keep = { format: S.format, source: S.source, photo: S.photo };
          Object.assign(S, structuredClone(DEFAULT_STATE), keep);
          const p = PRESETS.find((x) => x.id === v);
          if (p) {
            const { source, ...rest } = p.state;
            Object.assign(S, PRESET_BASE, structuredClone(rest));
            if (!own() && source) S.source = source;
            if (S.source === 'reaction' && !engine.canReact()) {
              S.source = 'noise';
              showToast(tl('noFloat'));
            }
            const before = lookNow();
            if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
            if (p.print) patternState.shapeForms = {};
            if (p.look)
              Object.assign(patternState, {
                themeKey: 'custom',
                background: p.look.background,
                colors: p.look.colors.map((color) => ({ color, weight: 1 })),
                shapesAllowed: [...p.look.shapes],
                shapeForms: {},
              });
            if (p.look || p.print) undress = { before, now: JSON.stringify(lookNow()) };
          }
          syncSource();
          engine.setMaskText(S.maskText);
          update();
          if (S.reveal !== 'none') engine.rewind();
          buildSidebar();
          history.record();
        },
      });
      recBtn = createButton({ label: tl('record'), variant: 'primary', onClick: recordVideo });
      const gifBtn = createGifButton({
        canvas: () => canvas,
        name: () => fileName(t('tabTexture'), tl('m_' + S.mode)),
        seconds: () => (S.source === 'video' && clip ? clipDur() : engine.turn()),
        locked: () => engine.isRecording(),
        play: () => S.source === 'video' || S.source === 'camera' || (lendMotion(), whenGifDone(giveMotionBack)),
      });
      paintRec();
      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const svgBtn = createButton({
        label: tl('svg'),
        onClick: async () => {
          if (engine.isRecording()) return showToast(tl('waitRec'));
          if (S.mode === 'lines') return showToast(tl('svgLines'));
          // o SVG sai só da grade simples: casas que dividem e a camada de
          // cima ficariam de fora, então avisa em vez de sair diferente
          if (S.mode !== 'ink' && (S.sub > 0 || (S.layer2 && S.layer2 !== 'none'))) return showToast(tl('svgSub'));
          if (engine.hasPaint() && S.paintOp === 'mode' && (S.mode === 'ink' || S.mode2 === 'ink')) return showToast(tl('svgMix'));
          const res = engine.exportSVG(isClear());
          if (!res) return;
          if (res.tooMany) return showToast(tl('svgMany'), { kind: 'error' });
          await saveVector(res.blob, `${fileName(t('tabTexture'), tl('m_' + S.mode))}.svg`, S);
          const kb = res.blob.size / 1024;
          showToast(tl('svgDone').replace('{n}', res.cells.toLocaleString(getLang())).replace('{s}', kb < 1000 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toFixed(1)} MB`));
          flashExportSuccess(svgBtn.el);
        },
      });
      const dock = createDock({
        history,
        preset: presetSelect,
        lucky: createButton({ label: tl('lucky'), onClick: lucky }),
        savePreset: mine.saveButton(false),
        deletePreset: mine.deleteButton(),
        other: [svgBtn, gifBtn],
        png: pngBtn,
        video: recBtn,
        studio: {
          still: makePng,
          canvas: () => canvas,
          play: () => {
            if (S.motion || S.source === 'video') return;
            S.motion = true;
            update();
            buildSidebar();
          },
        },
      });
      history.refresh();
      sidebar.appendChild(dock);
      arrangePanel(sidebar, createSection);
      sidebar.scrollTop = scrollTop;
    }

    if (S.source === 'camera' || (S.source === 'reaction' && !engine.canReact())) S.source = 'noise';
    syncSource();
    buildSidebar();
    layout();
    engine.setMaskText(S.maskText);
    update();
    const firstRaf = requestAnimationFrame(layout);

    let resizeRaf = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    };
    window.addEventListener('resize', onResize);
    // a prévia em tela cheia sai do palco, então o watchStage não percebe
    document.addEventListener('fullscreenchange', onResize);
    const offStage = watchStage(stage, () => onResize());
    const offLang = onLangChange(() => {
      buildSidebar();
      update();
    });
    cleanup = [
      offKeys,
      () => lent && (S.motion = false), // fechou a aba no meio da gravação
      () => history.destroy(),
      () => window.removeEventListener('resize', onResize),
      () => document.removeEventListener('fullscreenchange', onResize),
      offStage,
      offLang,
      offPaste,
      () => window.removeEventListener('paste', onPasteVideo),
      stopCamera,
      closeClip,
      () => destroyers.forEach((d) => d()),
      () => previewWrap.removeEventListener('pointermove', onMove),
      () => previewWrap.removeEventListener('pointerleave', onLeave),
      () => previewWrap.removeEventListener('pointerdown', onDown),
      () => window.removeEventListener('pointerup', onUp),
      () => window.removeEventListener('pointercancel', onUp),
      () => (cancelAnimationFrame(resizeRaf), cancelAnimationFrame(firstRaf)),
    ];
    window.__kataTexture = { state: S, engine, update, buildSidebar, layout, useImage, useVideo, clip: () => clip };
    // veio de "Levar pra Textura" em outra aba: vira a fonte
    const takeSent = () => {
      const sent = takePendingImage();
      if (sent) (sent.type.startsWith('video/') ? useVideo : useImage)(sent);
      return !!sent;
    };
    // ninguém mexeu aqui ainda: a foto que ela abriu em outra aba entra no lugar do exemplo
    if (!takeSent() && S.source === 'noise' && history.isFresh() && !history.arriving && !/=/.test(location.hash))
      (async () => {
        if (wasReloaded() && (await loadWork('texture'))?.list?.length) return;
        const eng = engine;
        const blob = await lastPhoto();
        if (blob && engine === eng && history.isFresh()) useImage(blob);
      })();
    window.addEventListener('kata-image', takeSent);
    cleanup.push(() => window.removeEventListener('kata-image', takeSent));
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};

