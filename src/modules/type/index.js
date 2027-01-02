// Aba Fontes: escrever com as formas do Kata. O texto sai da fonte que a
// pessoa escolher (as do Kata, uma enviada, ou uma do computador) e cada
// pedaço da letra vira uma forma do Azulejo. Ou, em Só ícones, sem fonte
// nenhuma: letras desenhadas numa grade 5×7 de formas.
//
// Começa parado (letra é coisa de pôster): curva, repetir, blocos 3D, fundo
// vazado e letra a letra vêm antes; o Movimento fica fechado, pra quem quiser.
import { PX_MAX, auto } from './textSize.js';
import { fresh, freshTheme } from '../../core/shuffle.js';
import { saveVector } from '../../core/vector.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { t, getLang, onLangChange, forTouch, words } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSelect } from '../../ui/controls/select.js';
import { createPresetPicker } from '../../ui/presetPicker.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { FINISH_ZERO, FINISH_RANGES, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { GLYPH_ZERO, GLYPH_RANGES, GLYPH_ENUMS, FILLS, FORMS, isGlyph, planBlocks } from './glyph.js';
import { createGlyphPanel } from './glyphPanel.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { withIcons } from '../../ui/optionIcons.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { cleanForms } from '../../core/shapeForm.js';
import { patternState, fileName, themeInFile, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themeNow, putTheme } from '../../core/themes.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { showToast } from '../../ui/toast.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createTypeEngine, parseWords, MAX_WORDS } from './engine.js';
import { WORD_WAYS } from './moves.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage } from '../../core/saveImage.js';
import { createGifButton } from '../../ui/gifButton.js';
import { createClearVideo } from '../../ui/clearVideo.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { getPngSize, getPngChoice, setPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { whenGifDone } from '../illusion/gifDone.js';

import { presetsIn } from '../../ui/presetGroups.js';
// categorias da lista de presets
const PRESET_GROUPS = [
  { pt: 'Uma letra só', en: 'Single letter', ids: 'g_build g_mini g_clear g_rain g_line g_coil g_puff g_fold g_bead g_wave' },
  { pt: 'Blocos e formas', en: 'Blocks and shapes', ids: 'blocks cubes mosaic tile cutout letters' },
  { pt: 'Layout', en: 'Layout', ids: 'arch wheel wall poster' },
  { pt: 'Contorno e textura', en: 'Outline and texture', ids: 'sliced echo ring halo stitch fog stamp' },
  { pt: 'Movimento', en: 'Motion', ids: 'arcade ticker swarm typed swap tumble' },
];
const L = {
  pt: {
    text: 'Texto', write: 'O que escrever', font: 'Fonte', weight: 'Peso', w300: 'Light', w400: 'Regular', w500: 'Medium', w700: 'Bold',
    upload: 'Enviar fonte', local: 'Fontes do computador', localPick: 'Do computador',
    uploadHint: 'TTF, OTF, WOFF ou WOFF2. Fica só nesta visita, não sai do seu computador.',
    noLocal: 'Seu navegador não deixa ver as fontes do computador. Use “Enviar fonte”.',
    localDenied: 'Sem permissão pras fontes do computador.', fontFail: 'Não deu pra abrir essa fonte.',
    fontAdded: 'Fonte pronta', fontGone: 'Envie de novo a sua fonte: ela não fica guardada', localFound: 'fontes encontradas',
    f_kata: 'Kata (Space Grotesk)', f_sans: 'Sem serifa do sistema', f_serif: 'Serifada', f_mono: 'Mono',
    iconsNoFont: 'Só ícones não usa fonte: as letras são desenhadas num grid de formas.',
    layout: 'Composição', size: 'Tamanho do texto', sizeFit: 'Ajustar à tela', gKata: 'Formas do Kata', gFrom: 'Desenho dos blocos', gf_kata: 'Do Kata', gf_drawn: 'Da letra', gf_both: 'Os dois', tracking: 'Tracking', leading: 'Entrelinha',
    align: 'Alinhar', a_left: 'Esquerda', a_center: 'Centro', a_right: 'Direita',
    draw: 'Letra', mode: 'Modo', m_pixel: 'Pixel', m_fill: 'Preenchida', m_outline: 'Contorno', m_tone: 'Tom', m_icons: 'Só ícones', m_block: 'Montada', m_stroke: 'Traço',
    h_block: 'A letra é montada em blocos grandes. Clique num bloco na imagem pra mudar só ele.', m_bars: 'Barras', h_bars: 'Cada letra vira fileiras de barras. Onde encostam, viram bloco.', gRows: 'Fileiras por letra', gPitch: 'Barras por altura', gFat: 'Barra mais grossa', gThin: 'Barra mais fina', gRun: 'Cores repetidas (blocos maiores)', gTone: 'Quanto da primeira cor', gSplit: 'Espaço entre fileiras', gLoose: 'Barras soltas na borda', gStretch: 'Largura da letra', h_stroke: 'A letra é um traço grosso, com faixas, mola, nuvem e volume.', h_alone: 'Melhor com uma ou duas letras. As fontes não entram aqui.',
    gBlock: 'Bloco', gPick: 'Clique num bloco na imagem. Os vazios também podem ser preenchidos.', gForm: 'Forma do bloco', gFill: 'Desenho do bloco', gTurn: 'Girar forma', gSpin: 'Girar desenho', gColor: 'Cor', gShuffle: 'Sortear bloco', gUndo: 'Voltar este bloco', gBackAll: 'Voltar todos', gDone: 'Soltar bloco', gMore: 'Outra combinação',
    gFills: 'Desenhos usados', gHow: 'Quantos desenhos', gOne: 'Um só', gMany: 'Vários', gSoft: 'Suavidade do degradê', gDot: 'Tamanho do grão', gLine: 'Espessura das linhas finas', gFine: 'Quantidade de detalhe', gGap: 'Espaço entre blocos', gMini: 'Blocos divididos em quatro', gSee: 'Peças transparentes', gClear: 'Transparência', gPill: 'Cantos redondos', gShade: 'Sombra', gFull: 'Preencher os vazios',
    gRib: 'Letra canelada', gBack: 'Riscos atrás', gMiss: 'Faixas que faltam', gMix: 'Cada letra com um traço', gOwn: 'Cores por letra (0 usa todas)', gPix: 'Quadradinhos na largura', gPlot: 'Papel quadriculado', gLoose2: 'Cores misturadas', gBig: 'Blocos grandes', gNear: 'Cores vizinhas da paleta', gCard: 'Canto do cartão (0 tira)', gEven: 'Mesmo espaço pra cada letra', gStyle: 'Tipo de traço', gs_bands: 'Faixas', gs_lines: 'Linhas', gs_ribbon: 'Fita', gs_spring: 'Mola', gs_cloud: 'Nuvem', gs_beads: 'Contas', gs_pixel: 'Pixel', gWide: 'Espessura do traço', gBands: 'Cores no traço', gWavy: 'Borda ondulada', gWaves: 'Quantidade de ondas', gCoils: 'Voltas da mola', gRound: 'Pontas redondas', gDepth: 'Volume 3D', gAng: 'Direção do volume', gDeco: 'Enfeites em volta', gDecoSize: 'Tamanho dos enfeites',
    gf_sq: 'Quadrado', gf_pie: 'Quarto de círculo', gf_disc: 'Círculo', gf_arch: 'Arco', gf_leaf: 'Folha', gf_tri: 'Triângulo', gf_none: 'Vazio',
    gp_flat: 'Cor lisa', gp_grain: 'Degradê em grão', gp_glow: 'Esfera em grão', gp_arc: 'Arco em grão', gp_bands: 'Arco-íris', gp_arcs: 'Arcos finos', gp_fan: 'Leque', gp_rings: 'Anéis finos', gp_star: 'Raios', gp_donut: 'Rosca', gp_target: 'Alvo', gp_gem: 'Losango', gp_stripes: 'Listras', gp_check: 'Xadrez', gp_pies: 'Quatro fatias', gp_petals: 'Pétalas', gp_curve: 'Curva', gp_spots: 'Bolinhas', gp_teeth: 'Triângulos', gp_hour: 'Ampulheta', gp_frame: 'Quadrados', gp_sun: 'Sol', gp_spark: 'Brilho', gp_heart: 'Coração', gp_flower: 'Flor', gp_eye: 'Olho',
    h_pixel: 'Um grid de formas: acende a célula que cai dentro da letra.',
    h_fill: 'A letra no formato exato da fonte, preenchida com um ladrilho de formas.',
    h_outline: 'As formas andam pela borda da letra, em anéis pra dentro ou pra fora.',
    h_tone: 'A letra com blur: as formas diminuem perto da borda e somem aos poucos.',
    h_icons: 'Cada letra é um grid de 5×7 células, e cada célula acesa é uma forma.',
    cell: 'Tamanho da célula', scale: 'Tamanho da forma', mix: 'Misturar formas', turn: 'Girar formas', t_none: 'Não', t_rhythm: 'Ritmo', t_random: 'Aleatório',
    corners: 'Arredondar pontas', cornersHint: 'As células da ponta viram um canto (quarto de círculo ou triângulo, se estiver ligado).',
    h_bent: 'Em curva, fileiras ou fatias, a borda da letra é feita de células.', ringsHint: 'Nem todos cabem dentro do traço. Diminua o tamanho da forma.', rings: 'Anéis', ringDir: 'Lado dos anéis', r_in: 'Pra dentro', r_out: 'Pra fora', spacing: 'Espaço entre formas', follow: 'Seguir a borda', glow: 'Blur', crisp: 'Borda exata da fonte', solid: 'Letra cheia por baixo',
    backdrop: 'Formas no fundo', mixTone: 'Uma forma pra cada tom',
    shapes: 'Formas', shapesHint: 'As mesmas formas do Azulejo.',
    colors: 'Cores', colorBy: 'Cor por', c_cell: 'Célula', c_letter: 'Letra', c_line: 'Linha', c_tone: 'Tom', c_ring: 'Anel',
    wrap: 'Quebrar linhas automaticamente', motion: 'Movimento', anim: 'Animação', mo_none: 'Parado', mo_wave: 'Onda', mo_spin: 'Girar', mo_assemble: 'Montar', mo_type: 'Escrever', mo_breathe: 'Crescer e voltar',
    amount: 'Força', speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido',
    hover: 'Mouse', h_off: 'Nada', h_push: 'Empurra', h_grow: 'Cresce', h_spin: 'Gira', h_explode: 'Explode',
    presetPick: 'Preset', presetDefault: 'Padrão', presetCustom: 'Personalizado', lucky: 'Sorte', png: 'PNG', svg: 'SVG', record: 'Vídeo', recLoop: 'Gravando…',
    defaultText: 'KA\nTA',
    curve: 'Curva', cv_none: 'Reta', cv_arc: 'Arco', cv_circle: 'Círculo', cv_wave: 'Onda', cv_bulge: 'Bulge', cv_skew: 'Skew', bend: 'Intensidade',
    repeat: 'Repetir em fileiras', rows: 'Fileiras', offset: 'Offset', rowAlt: 'Alternar', ra_none: 'Nada', ra_mirror: 'Espelho', ra_colors: 'Cores',
    depth3d: 'Blocos 3D', depth: 'Profundidade', extDir: 'Direção do bloco', e_ur: '↗', e_ul: '↖', e_dr: '↘', e_dl: '↙',
    h_depth3d: 'Cada célula vira um bloco: lado e topo nas cores do tema.',
    bg: 'Fundo', bgPat: 'Padrão no fundo', bp_none: 'Liso', bp_dots: 'Pontos', bp_full: 'Cheio', knock: 'Vazar a letra', h_knock: 'O padrão enche o quadro e a letra vira o buraco.',
    letters: 'Letra a letra', editLetters: 'Editar letras', h_edit: 'Clique numa letra na imagem pra mudar só ela.', h_pick: 'Clique numa letra na imagem.',
    letterSel: 'Letra', lcolor: 'Cor', lauto: 'Auto', lsize: 'Tamanho', lshape: 'Forma', lturn: 'Rotação', clearOne: 'Limpar esta', lettersBack: 'Limpar todas',
    curveMove: 'Mexer a curva', marquee: 'Fileiras andando', clickWave: 'Clique na imagem solta uma onda.',
    words: 'Trocar de palavra', wordList: 'Palavras', h_words: 'Uma por linha, de 2 a 6. Frase longa quebra sozinha.', h_wordsOne: 'Escreva mais uma palavra na linha de baixo pra troca começar.', h_wordsMax: 'Só as 6 primeiras entram.',
    defaultWords: 'KATA\nFORMA\nRITMO', wordHold: 'Tempo parado', wordWay: 'Transição', ww_hop: 'Salto', ww_swirl: 'Giro', ww_burst: 'Explode', ww_rain: 'Cascata', c_word: 'Palavra', moveSpeed: 'Velocidade da transição',
    h_tiles: 'Durante a transição, a borda da letra é feita de células.',
    mo_fall: 'Cair', fitWidth: 'Encher a largura', h_fit: 'Cada linha cresce até a largura do quadro. Palavra curta fica gigante.', fitSize: 'Tamanho do bloco', fitGap: 'Espaço entre linhas',
    slice: 'Deslocamento', sliceN: 'Cortes', sliceDir: 'Direção do corte', sd_h: 'Horizontal', sd_v: 'Vertical', sliceMove: 'Mexer as fatias',
    echo: 'Eco', echoGap: 'Distância do eco', echoAngle: 'Direção do eco',
    shapeAuto: 'Auto', noBg: 'Sem fundo', h_noBg: 'PNG, SVG e imagem copiada saem transparentes. O vídeo sai com a cor do fundo.', saveFail: 'Não deu pra salvar. Tente um tamanho menor.',
  },
  en: {
    text: 'Text', write: 'What to write', font: 'Font', weight: 'Weight', w300: 'Light', w400: 'Regular', w500: 'Medium', w700: 'Bold',
    upload: 'Upload font', local: 'Fonts on this computer', localPick: 'On this computer',
    uploadHint: 'TTF, OTF, WOFF or WOFF2. Kept only for this visit; it never leaves your computer.',
    noLocal: "Your browser can't list this computer's fonts. Use “Upload font”.",
    localDenied: 'No permission for the computer fonts.', fontFail: "Couldn't open that font.",
    fontAdded: 'Font ready', fontGone: "Add your font again: it isn't kept", localFound: 'fonts found',
    f_kata: 'Kata (Space Grotesk)', f_sans: 'System sans', f_serif: 'Serif', f_mono: 'Mono',
    iconsNoFont: 'Icons only uses no font: the letters are drawn on a grid of shapes.',
    layout: 'Layout', size: 'Text size', sizeFit: 'Fit to the canvas', gKata: 'Kata shapes', gFrom: 'Block pattern', gf_kata: 'Kata', gf_drawn: 'Letter', gf_both: 'Both', tracking: 'Tracking', leading: 'Leading',
    align: 'Align', a_left: 'Left', a_center: 'Center', a_right: 'Right',
    draw: 'Letter', mode: 'Mode', m_pixel: 'Pixel', m_fill: 'Filled', m_outline: 'Outline', m_tone: 'Tone', m_icons: 'Icons only', m_block: 'Built', m_stroke: 'Stroke',
    h_block: 'The letter is built from large blocks. Click a block on the image to change only it.', m_bars: 'Bars', h_bars: 'Each letter turns into rows of bars. Where they touch, they become blocks.', gRows: 'Rows per letter', gPitch: 'Bars per height', gFat: 'Thickest bar', gThin: 'Thinnest bar', gRun: 'Repeated colors (bigger blocks)', gTone: 'Amount of the first color', gSplit: 'Space between rows', gLoose: 'Loose bars at the edge', gStretch: 'Letter width', h_stroke: 'The letter is one thick stroke, with bands, spring, cloud and depth.', h_alone: 'Best with one or two letters. Fonts aren’t used here.',
    gBlock: 'Block', gPick: 'Click a block on the image. Empty ones can be filled too.', gForm: 'Block shape', gFill: 'Block pattern', gTurn: 'Rotate shape', gSpin: 'Rotate pattern', gColor: 'Color', gShuffle: 'Shuffle block', gUndo: 'Reset this block', gBackAll: 'Reset all', gDone: 'Deselect block', gMore: 'Another mix',
    gFills: 'Patterns in use', gHow: 'How many patterns', gOne: 'Just one', gMany: 'Several', gSoft: 'Gradient softness', gDot: 'Grain size', gLine: 'Fine line weight', gFine: 'Amount of detail', gGap: 'Gap between blocks', gMini: 'Blocks split in four', gSee: 'See-through pieces', gClear: 'Transparency', gPill: 'Rounded corners', gShade: 'Shadow', gFull: 'Fill the gaps',
    gRib: 'Ribbed letter', gBack: 'Dashes behind', gMiss: 'Missing rows', gMix: 'A different stroke per letter', gOwn: 'Colors per letter (0 uses all)', gPix: 'Squares across', gPlot: 'Grid paper', gLoose2: 'Mixed colors', gBig: 'Large blocks', gNear: 'Neighboring palette colors', gCard: 'Card corner (0 removes it)', gEven: 'Same space for every letter', gStyle: 'Stroke type', gs_bands: 'Bands', gs_lines: 'Lines', gs_ribbon: 'Ribbon', gs_spring: 'Spring', gs_cloud: 'Cloud', gs_beads: 'Beads', gs_pixel: 'Pixel', gWide: 'Stroke weight', gBands: 'Colors in the stroke', gWavy: 'Wavy edge', gWaves: 'Number of waves', gCoils: 'Spring turns', gRound: 'Round ends', gDepth: '3D depth', gAng: 'Depth direction', gDeco: 'Ornaments around', gDecoSize: 'Ornament size',
    gf_sq: 'Square', gf_pie: 'Quarter circle', gf_disc: 'Circle', gf_arch: 'Arch', gf_leaf: 'Leaf', gf_tri: 'Triangle', gf_none: 'Empty',
    gp_flat: 'Solid color', gp_grain: 'Grain gradient', gp_glow: 'Grain sphere', gp_arc: 'Grain arc', gp_bands: 'Rainbow', gp_arcs: 'Fine arcs', gp_fan: 'Fan', gp_rings: 'Fine rings', gp_star: 'Rays', gp_donut: 'Donut', gp_target: 'Target', gp_gem: 'Diamond', gp_stripes: 'Stripes', gp_check: 'Checker', gp_pies: 'Four slices', gp_petals: 'Petals', gp_curve: 'Curve', gp_spots: 'Dots', gp_teeth: 'Triangles', gp_hour: 'Hourglass', gp_frame: 'Squares', gp_sun: 'Sun', gp_spark: 'Sparkle', gp_heart: 'Heart', gp_flower: 'Flower', gp_eye: 'Eye',
    h_pixel: 'A grid of shapes: a cell turns on when it falls inside the letter.',
    h_fill: 'The letter in the exact shape of the font, filled with a tile of shapes.',
    h_outline: 'The shapes walk along the edge of the letter, in rings going in or out.',
    h_tone: 'The letter with blur: shapes shrink near the edge and fade away.',
    h_icons: 'Each letter is a 5×7 grid, and each cell that is on is a shape.',
    cell: 'Cell size', scale: 'Shape size', mix: 'Mix shapes', turn: 'Rotate shapes', t_none: 'No', t_rhythm: 'Rhythm', t_random: 'Random',
    corners: 'Round the tips', cornersHint: 'Cells at the tips become a corner (quarter circle or triangle, if on).',
    h_bent: 'With a curve, rows or slices, the edge of the letter is made of cells.', ringsHint: 'Not all of them fit inside the stroke. Make the shape size smaller.', rings: 'Rings', ringDir: 'Ring side', r_in: 'Inward', r_out: 'Outward', spacing: 'Space between shapes', follow: 'Follow the edge', glow: 'Blur', crisp: 'Exact font edge', solid: 'Solid letter behind',
    backdrop: 'Shapes in the background', mixTone: 'One shape per tone',
    shapes: 'Shapes', shapesHint: 'The same shapes as Tile.',
    colors: 'Colors', colorBy: 'Color by', c_cell: 'Cell', c_letter: 'Letter', c_line: 'Line', c_tone: 'Tone', c_ring: 'Ring',
    wrap: 'Break lines automatically', motion: 'Motion', anim: 'Animation', mo_none: 'Still', mo_wave: 'Wave', mo_spin: 'Spin', mo_assemble: 'Assemble', mo_type: 'Type', mo_breathe: 'Grow and shrink',
    amount: 'Strength', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast',
    hover: 'Mouse', h_off: 'Nothing', h_push: 'Push', h_grow: 'Grow', h_spin: 'Spin', h_explode: 'Explode',
    presetPick: 'Preset', presetDefault: 'Default', presetCustom: 'Custom', lucky: 'Lucky', png: 'PNG', svg: 'SVG', record: 'Video', recLoop: 'Recording…',
    defaultText: 'KA\nTA',
    curve: 'Curve', cv_none: 'Straight', cv_arc: 'Arc', cv_circle: 'Circle', cv_wave: 'Wave', cv_bulge: 'Bulge', cv_skew: 'Skew', bend: 'Amount',
    repeat: 'Repeat in rows', rows: 'Rows', offset: 'Offset', rowAlt: 'Alternate', ra_none: 'None', ra_mirror: 'Mirror', ra_colors: 'Colors',
    depth3d: '3D blocks', depth: 'Depth', extDir: 'Block direction', e_ur: '↗', e_ul: '↖', e_dr: '↘', e_dl: '↙',
    h_depth3d: 'Each cell becomes a block: side and top in the theme colors.',
    bg: 'Background', bgPat: 'Background pattern', bp_none: 'Plain', bp_dots: 'Dots', bp_full: 'Full', knock: 'Cut out the letter', h_knock: 'The pattern fills the frame and the letter becomes the hole.',
    letters: 'Letter by letter', editLetters: 'Edit letters', h_edit: 'Click a letter on the image to change only it.', h_pick: 'Click a letter on the image.',
    letterSel: 'Letter', lcolor: 'Color', lauto: 'Auto', lsize: 'Size', lshape: 'Shape', lturn: 'Rotation', clearOne: 'Clear this one', lettersBack: 'Clear all',
    curveMove: 'Move the curve', marquee: 'Moving rows', clickWave: 'Clicking the image sends out a wave.',
    words: 'Change words', wordList: 'Words', h_words: 'One per line, 2 to 6. Long phrases wrap on their own.', h_wordsOne: 'Write one more word on the next line to start the change.', h_wordsMax: 'Only the first 6 are used.',
    defaultWords: 'KATA\nSHAPE\nBEAT', wordHold: 'Hold time', wordWay: 'Transition', ww_hop: 'Hop', ww_swirl: 'Swirl', ww_burst: 'Burst', ww_rain: 'Cascade', c_word: 'Word', moveSpeed: 'Transition speed',
    h_tiles: 'During the transition, the edge of the letter is made of cells.',
    mo_fall: 'Fall', fitWidth: 'Fill the width', h_fit: 'Each line grows to the width of the frame. Short words get huge.', fitSize: 'Block size', fitGap: 'Gap between lines',
    slice: 'Offset amount', sliceN: 'Cuts', sliceDir: 'Cut direction', sd_h: 'Horizontal', sd_v: 'Vertical', sliceMove: 'Move the slices',
    echo: 'Echo', echoGap: 'Echo distance', echoAngle: 'Echo direction',
    shapeAuto: 'Auto', noBg: 'No background', h_noBg: 'PNG, SVG and the copied image come out transparent. Video keeps the background color.', saveFail: "Couldn't save. Try a smaller size.",
  },
};
forTouch(L, {
  pt: { hover: 'Dedo', local: 'Fontes do aparelho', localPick: 'Do aparelho', uploadHint: 'TTF, OTF, WOFF ou WOFF2. Fica só nesta visita, não sai do seu aparelho.' },
  en: { hover: 'Finger', local: 'Fonts on this device', localPick: 'On this device', uploadHint: 'TTF, OTF, WOFF or WOFF2. Kept only for this visit; it never leaves your device.' },
});
const tl = (k) => words(L)[k] ?? L.pt[k] ?? k;

const FORMATS = [
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'paper', ratio: EXPORT_FRAME_RATIOS.paper, caption: 'A4' },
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
const MODES = ['pixel', 'fill', 'outline', 'tone', 'icons', 'block', 'stroke', 'bars'];

export const typeState = {
  format: 'fill',
  text: null, // null = o texto padrão do idioma
  font: 'Space Grotesk',
  weight: 700,
  size: 100,
  px: 0, // 0: cresce até caber na peça
  tracking: 0,
  leading: 100,
  align: 'center',
  wrap: true, // texto numa linha só quebra sozinho onde a letra fica maior
  mode: 'pixel',
  cell: 18,
  cellAuto: true, // enquanto ninguém mexe no tamanho, a casa encolhe pro texto comprido
  big: true, // o visual de abertura: umas 11 peças de altura por letra, em qualquer tela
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
  colorBy: 'cell',
  // composição
  curve: 'none',
  bend: 50,
  repeat: false,
  rows: 5,
  offset: 25,
  rowAlt: 'colors',
  slice: 20,
  sliceN: 1,
  sliceDir: 'h',
  sliceMove: false,
  echo: 0,
  echoGap: 30,
  echoAngle: 45,
  // blocos 3D
  depth3d: false,
  depth: 100,
  extDir: 'ur',
  // fundo
  bgPat: 'none',
  knock: false,
  noBg: false,
  // letra a letra: { índice da letra: { color, size, shape, turn } }
  editLetters: false,
  letters: {},
  // movimento: começa parado
  motion: 'none',
  amount: 40,
  speed: 'medium',
  secs: 0, // segundos de uma volta; 0 segue a velocidade
  curveMove: false,
  marquee: false,
  hover: 'off',
  // trocar de palavra: uma por linha (null = as do idioma)
  words: false,
  wordList: null,
  wordHold: 10, // décimos de segundo
  wordWay: 'hop',
  // cada linha na largura do quadro
  fitWidth: false,
  seed: 1,
  // a letra só, em blocos ou em traço
  ...structuredClone(GLYPH_ZERO),
  ...FINISH_ZERO,
};
const DEFAULT_STATE = structuredClone(typeState);

// A aba abre com este tema. Quem ainda está no tema de fábrica recebe ele
// emprestado: as outras abas voltam a ficar como estavam ao sair daqui, a não
// ser que a pessoa troque a cor ou a forma.
const OPENING_THEME = 'brinquedo';
let homeTheme = null;
let lentTheme = '';
let ownColors = false;

// cada preset mostra um jeito diferente; quase todos parados (só os três
// últimos andam)
const PRESETS = [
  { id: 'blocks', name: { pt: 'Blocos', en: 'Blocks' }, state: { mode: 'pixel', cell: 16, corners: true } },
  { id: 'g_build', name: { pt: 'Letra montada', en: 'Built letter' }, text: { pt: 'K', en: 'K' }, state: { mode: 'block', seed: 7 } },
  { id: 'g_mini', name: { pt: 'Letra de azulejos', en: 'Tiled letter' }, text: { pt: '27', en: '27' }, state: { mode: 'block', seed: 12, gMini: 60, gFills: 'bands arc target petals curve sun gem', gFine: 38, gDeco: 6 } },
  { id: 'g_clear', name: { pt: 'Letra transparente', en: 'See-through letter' }, text: { pt: 'R', en: 'R' }, state: { mode: 'block', seed: 5, gClear: 70, gPill: 100, gShade: 50, gSoft: 60 } },
  { id: 'g_sheet', name: { pt: 'Folha de letras', en: 'Letter sheet' }, text: { pt: 'ABCD\nEFGH\nIJKL', en: 'ABCD\nEFGH\nIJKL' }, state: { mode: 'stroke', gMix: true, gOwn: 4, gEven: true, gWide: 46, gDeco: 24, gDecoSize: 62, seed: 4 } },
  { id: 'g_rain', name: { pt: 'Faixas', en: 'Striped letter' }, text: { pt: 'R', en: 'R' }, state: { mode: 'stroke', gStyle: 'bands', gBands: 3, gWide: 40, gDeco: 8 } },
  { id: 'g_bars', name: { pt: 'Barras', en: 'Bars' }, text: { pt: '20\n27', en: '20\n27' }, state: { mode: 'bars', seed: 9 } },
  { id: 'g_line', name: { pt: 'Linhas paralelas', en: 'Parallel lines' }, text: { pt: 'P', en: 'P' }, state: { mode: 'stroke', gStyle: 'lines', gBands: 5, gWide: 42, gDepth: 45, gAng: 315 } },
  { id: 'g_coil', name: { pt: 'Mola', en: 'Spring' }, text: { pt: 'M', en: 'M' }, state: { mode: 'stroke', gStyle: 'spring', gCoils: 40, gWide: 30, gDeco: 10 } },
  { id: 'g_puff', name: { pt: 'Nuvem', en: 'Cloud' }, text: { pt: '6', en: '6' }, state: { mode: 'stroke', gStyle: 'cloud', gBands: 2, gWide: 38, gDepth: 60, gDeco: 14 } },
  { id: 'g_fold', name: { pt: 'Fita dobrada', en: 'Folded ribbon' }, text: { pt: 'N', en: 'N' }, state: { mode: 'stroke', gStyle: 'ribbon', gBands: 2, gWide: 34, gDeco: 5 } },
  { id: 'g_bead', name: { pt: 'Contas', en: 'Beads' }, text: { pt: 'C', en: 'C' }, state: { mode: 'stroke', gStyle: 'beads', gBands: 4, gWide: 38, gDeco: 6 } },
  { id: 'g_wave', name: { pt: 'Traço ondulado', en: 'Wavy stroke' }, text: { pt: '8', en: '8' }, state: { mode: 'stroke', gStyle: 'bands', gBands: 7, gWide: 44, gWavy: 45, gWaves: 12 } },
  { id: 'cubes', name: { pt: 'Blocos 3D', en: '3D blocks' }, state: { mode: 'pixel', cell: 26, mix: true, corners: false, depth3d: true, depth: 90, colorBy: 'letter', fitWidth: true } },
  { id: 'mosaic', name: { pt: 'Mosaico', en: 'Mosaic' }, state: { mode: 'pixel', cell: 18, mix: true, turn: 'random', corners: false, colorBy: 'cell', fitWidth: true } },
  { id: 'tile', name: { pt: 'Ladrilho', en: 'Tile' }, state: { mode: 'fill', cell: 26, mix: true, crisp: true, solid: true, colorBy: 'cell', fitWidth: true } },
  { id: 'cutout', name: { pt: 'Vazado', en: 'Cutout' }, state: { mode: 'fill', cell: 22, mix: true, crisp: true, bgPat: 'full', knock: true } },
  { id: 'letters', name: { pt: 'Uma cor por letra', en: 'One color per letter' }, state: { mode: 'fill', cell: 16, crisp: true, colorBy: 'letter', fitWidth: true, tracking: 60 } },
  { id: 'arch', name: { pt: 'Arco', en: 'Arch' }, text: { pt: 'KATA', en: 'KATA' }, state: { mode: 'pixel', cell: 8, size: 100, curve: 'arc', bend: 60, colorBy: 'letter' } },
  { id: 'wheel', name: { pt: 'Roda', en: 'Wheel' }, text: { pt: 'KATA KATA', en: 'KATA KATA' }, state: { mode: 'pixel', cell: 7, curve: 'circle', bend: 100, mix: true, turn: 'rhythm', colorBy: 'letter' } },
  { id: 'wall', name: { pt: 'Parede', en: 'Wall' }, state: { mode: 'pixel', cell: 8, repeat: true, rows: 6, offset: 30, rowAlt: 'colors', corners: true } },
  { id: 'sliced', name: { pt: 'Fatiado', en: 'Sliced' }, state: { mode: 'pixel', cell: 12, corners: false, fitWidth: true, slice: 12, sliceN: 10, colorBy: 'line' } },
  { id: 'echo', name: { pt: 'Eco', en: 'Echo' }, state: { mode: 'pixel', cell: 14, corners: true, scale: 90, colorBy: 'line', echo: 4, echoGap: 28, echoAngle: 40, fitWidth: true } },
  { id: 'ring', name: { pt: 'Anéis', en: 'Rings' }, state: { mode: 'outline', cell: 14, rings: 3, mix: true, colorBy: 'tone', fitWidth: true } },
  { id: 'halo', name: { pt: 'Aura', en: 'Halo' }, state: { mode: 'outline', cell: 10, rings: 5, ringDir: 'out', spacing: 115, colorBy: 'tone' } },
  { id: 'stitch', name: { pt: 'Costura', en: 'Stitch' }, state: { mode: 'outline', cell: 22, rings: 1, follow: true, spacing: 90, fitWidth: true } },
  { id: 'fog', name: { pt: 'Neblina', en: 'Fog' }, state: { mode: 'tone', cell: 14, glow: 60, colorBy: 'tone', fitWidth: true } },
  { id: 'stamp', name: { pt: 'Carimbo', en: 'Stamp' }, state: { mode: 'tone', cell: 16, glow: 40, mix: true, bgPat: 'dots', fitWidth: true } },
  { id: 'arcade', name: { pt: 'Fliperama', en: 'Arcade' }, state: { mode: 'icons', corners: true, bgPat: 'dots', colorBy: 'letter', depth3d: true, depth: 60, extDir: 'dr' } },
  { id: 'ticker', name: { pt: 'Letreiro', en: 'Ticker' }, state: { mode: 'icons', repeat: true, rows: 5, offset: 0, rowAlt: 'colors', marquee: true, colorBy: 'letter', speed: 'slow' } },
  { id: 'swarm', name: { pt: 'Enxame', en: 'Swarm' }, state: { mode: 'pixel', cell: 12, mix: true, turn: 'rhythm', motion: 'assemble', amount: 50, hover: 'explode' } },
  { id: 'typed', name: { pt: 'Máquina de escrever', en: 'Typewriter' }, state: { mode: 'pixel', cell: 16, corners: true, motion: 'type', colorBy: 'line', fitWidth: true } },
  { id: 'poster', name: { pt: 'Cartaz', en: 'Poster' }, text: { pt: 'OI\nMUNDO\nCOLORIDO', en: 'HI\nWORLD\nOF COLOR' }, state: { mode: 'pixel', cell: 12, mix: true, corners: true, fitWidth: true, colorBy: 'line' } },
  { id: 'swap', name: { pt: 'Troca-troca', en: 'Word swap' }, state: { mode: 'pixel', cell: 14, mix: true, corners: true, words: true, wordWay: 'swirl', wordHold: 9, fitWidth: true, colorBy: 'cell' } },
  { id: 'tumble', name: { pt: 'Desmorona', en: 'Tumble' }, state: { mode: 'pixel', cell: 20, mix: true, corners: false, motion: 'fall', amount: 60, colorBy: 'letter' } },
];

// ---------- link ----------
// limites do que pode chegar num link: os mesmos dos controles
const RANGES = {
  px: [0, PX_MAX],
  ...FINISH_RANGES,
  ...GLYPH_RANGES,
  size: [20, 100], tracking: [-100, 400], leading: [70, 200], cell: [4, 48], scale: [40, 140], rings: [1, 6], spacing: [70, 250],
  glow: [0, 300], bend: [0, 100], rows: [2, 12], offset: [0, 100], depth: [20, 200], amount: [0, 300], slice: [0, 100], sliceN: [1, 24], echo: [0, 6], echoGap: [5, 150], echoAngle: [0, 355], wordHold: [2, 40], secs: [0, 30], seed: [1, 996],
};
const ENUMS = {
  ...GLYPH_ENUMS,
  format: [FILL_VALUE, ...FORMATS.map((f) => f.value)],
  weight: [300, 400, 500, 700],
  align: ['left', 'center', 'right'],
  mode: MODES,
  turn: ['none', 'rhythm', 'random'],
  ringDir: ['in', 'out'],
  colorBy: ['cell', 'letter', 'line', 'tone'],
  curve: ['none', 'arc', 'circle', 'wave', 'bulge', 'skew'],
  rowAlt: ['none', 'mirror', 'colors'],
  sliceDir: ['h', 'v'],
  extDir: ['ul', 'ur', 'dl', 'dr'],
  bgPat: ['none', 'dots', 'full'],
  motion: ['none', 'wave', 'spin', 'assemble', 'type', 'breathe', 'fall'],
  wordWay: WORD_WAYS,
  speed: Object.keys(SPEEDS),
  hover: ['off', 'push', 'grow', 'spin', 'explode'],
};
const HEX = /^#[0-9a-f]{6}$/i;
const clampInt = (v, a, b) => Math.min(b, Math.max(a, Math.round(v)));
// o filtro do link recusa texto com aspas e < >, e a pessoa pode ter escrito
// COPO D'ÁGUA: esses sinais viajam em código (aqui só viram letra desenhada)
const packText = (s) => s.replace(/[%<>"'`]/g, (c) => '%' + c.charCodeAt(0).toString(16));
const unpackText = (s) => s.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));

function forLink(p) {
  const s = p.state;
  // o filtro aceita até 400 letras; texto maior vai cortado
  for (const k of ['text', 'wordList']) {
    if (s[k] == null) continue;
    s[k] = s[k].slice(0, 400);
    while (packText(s[k]).length > 400) s[k] = s[k].slice(0, -1);
    s[k] = packText(s[k]);
  }
  // fonte enviada não viaja: quem abre vê a do Kata
  s.font = packText(userFonts.some((f) => f.value === s.font) ? DEFAULT_STATE.font : s.font);
  // letra a letra: o filtro só copia chaves que já existem do outro lado,
  // então vai como lista "letra,cor,tamanho,forma,giro"
  p.letterList = Object.entries(s.letters).map(([i, o]) => [i, o.color, o.size, o.shape, o.turn].map((v) => v ?? '').join(','));
  delete s.letters;
  p.blockList = Object.entries(s.gCells || {}).map(([id, c]) => [id, c.f, c.r, c.p, c.q, (c.c || []).join('.'), c.own ? 1 : ''].map((v) => v ?? '').join(','));
  delete s.gCells;
  return p;
}

function cleanLink(p, themes) {
  if (!p.state || !p.pattern) return null;
  const s = {};
  for (const [k, v] of Object.entries(p.state)) {
    if (RANGES[k]) s[k] = clampInt(v, ...RANGES[k]);
    else if (ENUMS[k]) {
      if (ENUMS[k].includes(v)) s[k] = v;
    } else if (typeof DEFAULT_STATE[k] === 'boolean') s[k] = !!v;
  }
  if (typeof p.state.text === 'string') s.text = unpackText(p.state.text);
  if (typeof p.state.wordList === 'string') s.wordList = unpackText(p.state.wordList);
  if (typeof p.state.font === 'string') {
    const f = unpackText(p.state.font);
    if (BASE_FONTS.some((b) => b.value === f) || (/^[\p{L}\p{N} ._&+()-]{1,80}$/u.test(f) && !f.startsWith('kata-up-'))) s.font = f;
  }
  if (typeof p.state.gFills === 'string') s.gFills = p.state.gFills.split(' ').filter((k) => Object.hasOwn(FILLS, k)).join(' ') || GLYPH_ZERO.gFills;
  s.gCells = {};
  for (const line of (p.blockList || []).slice(0, 400)) {
    const [id, f, r, q, turn, c, own] = String(line).split(',');
    if (!/^\d{1,2}_\d{1,2}_\d{1,2}$/.test(id)) continue;
    const b = {};
    if (FORMS.includes(f)) b.f = f;
    if (/^[0-3]$/.test(r)) b.r = +r;
    if (Object.hasOwn(FILLS, q)) b.p = q;
    if (/^[0-3]$/.test(turn)) b.q = +turn;
    if (/^\d{1,2}(\.\d{1,2}){3}$/.test(c)) b.c = c.split('.').map(Number);
    if (own) b.own = true;
    s.gCells[id] = b;
  }
  s.letters = {};
  for (const line of p.letterList || []) {
    const [i, color, size, shape, turn] = String(line).split(',').map((v) => (/^\d{1,4}$/.test(v) ? +v : null));
    if (i == null) continue;
    const o = {};
    if (color != null) o.color = color;
    if (size != null) o.size = clampInt(size, 40, 200);
    if (shape != null) o.shape = shape;
    if (turn) o.turn = clampInt(turn, 1, 3);
    s.letters[i] = o;
  }
  const { background, colors, shapesAllowed } = p.pattern;
  const pattern = {
    colors: (colors || []).filter((c) => HEX.test(c.color)).map((c) => ({ color: c.color, weight: Math.min(10, Math.max(0, c.weight ?? 1)) })),
    shapesAllowed: (shapesAllowed || []).filter((k) => Object.hasOwn(SHAPES, k)),
  };
  if (!pattern.colors.length) return null;
  if (HEX.test(background)) pattern.background = background;
  return { state: s, theme: typeof p.theme === 'string' && Object.hasOwn(themes, p.theme) ? p.theme : null, pattern };
}

let presetSel = 'default'; // o preset na tela, também quando a aba volta ('' = mexido)
let engine = null;
let cleanup = [];
// fontes da pessoa (ficam entre trocas de aba, somem ao fechar a página)
const userFonts = []; // { value, label, data (pro SVG) }
let motionOpen = false; // a seção Movimento começa fechada
let localFonts = null; // nomes das famílias do computador
let localSel = null; // a lista do computador pronta (centenas de itens: não refaz a cada painel)
let uploadCount = 0;

function toDataUrl(blob) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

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
    const factory = themeKeys.find((k) => k !== 'blank') ?? themeKeys[0];
    if (!ownColors && patternState.themeKey === factory && themes[OPENING_THEME]) {
      const now = themeNow();
      applyTheme(factory, themes);
      const clean = JSON.stringify(themeNow().colors) === JSON.stringify(now.colors) && String(themes[factory].shapes) === String(now.shapesAllowed) && !now.shapesByHand;
      putTheme(now);
      if (clean) {
        homeTheme = now;
        applyTheme(OPENING_THEME, themes);
        lentTheme = JSON.stringify(themeNow());
      }
    }
    const S = typeState;
    let destroyers = [];
    let sampleText = null; // texto de exemplo que um preset pôs
    let fontRev = 0;
    let cellSlider = null;
    let wrapSwitch = null;
    let couldWrap = false;
    let freshRaf = 0;
    let sel = -1; // a letra escolhida pra editar
    let exportSec = null;
    let pngBtn = null; // nasce de novo a cada painel
    let pngBusy = false;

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

    const isFull = () => document.fullscreenElement === previewWrap;
    const ratio = () => (S.format === FILL_VALUE ? (isFull() ? window.innerWidth / window.innerHeight : fillRatio(stage, previewWrap)) : (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio);
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    function layout() {
      const r = ratio();
      fitPreview(stage, previewWrap, r);
      let width = previewWrap.offsetWidth;
      // tela cheia: a moldura vira a tela toda e a imagem cabe inteira no meio
      const full = isFull();
      if (full) width = Math.min(window.innerWidth, window.innerHeight * r);
      Object.assign(canvas.style, full ? { position: 'absolute', inset: '0', margin: 'auto', width: `${width}px`, height: `${width / r}px` } : { position: '', inset: '', margin: '', width: '', height: '' });
      const w = Math.max(200, width) * dpr();
      engine.setSize(w, w / r);
      exportSec?.refresh();
    }
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    const text = () => (S.text == null ? tl('defaultText') : S.text);
    const wordText = () => (S.wordList == null ? tl('defaultWords') : S.wordList);
    // o que aparece (a fonte carrega com estas letras)
    const shown = () => (S.words ? wordText() : text());
    // funções que não combinam: a mais nova vence (o painel só mostra as que valem)
    const fallOk = () => !S.words && !(S.bgPat === 'full' && S.knock);
    const motions = () => ['none', 'wave', 'spin', ...(S.words ? [] : ['assemble', 'type']), 'breathe', ...(fallOk() ? ['fall'] : [])];
    const settle = () => {
      if (!motions().includes(S.motion)) S.motion = 'none';
    };
    const canFit = () => !S.repeat && S.curve !== 'arc' && S.curve !== 'circle';
    function fontLabel(v) {
      const b = BASE_FONTS.find((f) => f.value === v);
      if (b) return tl(b.key);
      return userFonts.find((f) => f.value === v)?.label || v;
    }
    const glyphPanel = createGlyphPanel({
      S,
      tl,
      palette: () => paletteFromPattern(patternState, themeName()),
      plan: () => planBlocks({ ...S, text: text(), palette: paletteFromPattern(patternState, themeName()) }),
      changed: () => ((presetSel = ''), mine.clear(), update()),
      redo: () => ((presetSel = ''), mine.clear(), update(), buildSidebar()),
      // o painel vai pro bloco tocado
      focus: () =>
        setTimeout(() => {
          const sec = document.querySelector('[data-section-id="tp-block"]');
          if (!sec) return;
          sec.dispatchEvent(new CustomEvent('kata:show'));
          sec.dispatchEvent(new CustomEvent('kata:open', { bubbles: true }));
          if (sidebar.contains(sec)) sidebar.scrollTop += sec.getBoundingClientRect().top - sidebar.getBoundingClientRect().top - (sidebar.querySelector(':scope > .st-nav')?.offsetHeight || 0) - 12;
        }, 90),
    });
    function update() {
      engine.setOptions({
        ...S,
        text: text(),
        wordList: wordText(),
        cell: S.cell * dpr(),
        speed: S.secs ? 6 / S.secs : SPEEDS[S.speed] ?? 1,
        fontRev,
        letters: structuredClone(S.letters),
        selLetter: letterOpen() ? sel : null,
        palette: paletteFromPattern(patternState, themeName()),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
        // a letra só não usa a composição do texto corrido
        ...(isGlyph(S.mode) ? { words: false, repeat: false, curve: 'none', sliceN: 1, echo: 0, fitWidth: false, gCells: structuredClone(S.gCells), gSel: glyphPanel.selected(), gShow: glyphPanel.selected() !== null } : {}),
      });
      previewWrap.classList.toggle('ob-transparent', S.noBg);
      cancelAnimationFrame(freshRaf);
      freshRaf = requestAnimationFrame(freshText);
      history?.recordSoon();
      resultTitle.textContent = `${t('tabType')}, ${tl('m_' + S.mode)}, ${S.mode === 'icons' ? '5×7' : fontLabel(S.font)}, ${themeName()}`;
    }
    // histórico: cada mudança vira uma versão, com tema, cores e formas (a
    // fonte enviada não vai junto: só o nome, que vale enquanto a página
    // estiver aberta)
    const snap = () => ({
      state: structuredClone(S),
      preset: presetSel,
      theme: patternState.themeKey || null,
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])], shapeForms: structuredClone(patternState.shapeForms || {}) },
      letterList: [], // só o link preenche (ver forLink)
    });
    function applySnap(p) {
      if (!p || typeof p.state !== 'object') return;
      // peça de antes destes dois ajustes: abre como foi feita
      Object.assign(S, structuredClone(DEFAULT_STATE), { wrap: false, cellAuto: false, big: false }, p.state);
      settle();
      if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
      if (p.pattern && Array.isArray(p.pattern.colors) && p.pattern.colors.length) {
        patternState.themeKey = p.theme || 'custom';
        if (p.pattern.background) patternState.background = p.pattern.background;
        patternState.colors = structuredClone(p.pattern.colors);
        if (Array.isArray(p.pattern.shapesAllowed) && p.pattern.shapesAllowed.length) patternState.shapesAllowed = [...p.pattern.shapesAllowed];
        patternState.shapeForms = cleanForms(p.pattern.shapeForms);
      }
    }
    const restore = (p) => {
      mine.mark();
      applySnap(p);
      presetSel = typeof p.preset === 'string' ? p.preset : '';
      mine.sync();
      sel = -1;
      layout();
      loadFont();
      update();
      buildSidebar();
    };
    const mine = createMyPresets({ id: 'type', capture: snap, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'type',
      capture: snap,
      restore,
      canvas: thumbCanvas,
      exportBlob: (long) => pngBlob(long),
      actions: { lucky: () => lucky(), png: () => savePNG() },
      stage: () => previewWrap,
      forLink,
      cleanLink: (p) => cleanLink(p, themes),
    });
    const offKeys = history.listenKeys();

    // miniatura é JPEG: sem fundo, o transparente sairia preto
    function thumbCanvas() {
      if (!S.noBg || !canvas.width) return canvas;
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const g = c.getContext('2d');
      g.fillStyle = patternState.background || '#0a0a0a';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(canvas, 0, 0);
      return c;
    }

    const pngBlob = (long, o) => engine.exportPNG(sizeFor(ratio(), long), o);
    async function savePNG() {
      if (pngBusy) return;
      pngBusy = true;
      const eng = engine;
      try {
        const blob = await pngBlob(getPngSize());
        if (engine !== eng) return; // aba fechada no meio
        if (!blob) throw new Error('Falha ao gerar PNG');
        await saveImage(blob, `${fileName(t('tabType'), tl('m_' + S.mode), themeInFile())}.png`);
        flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('saveFail'), { kind: 'error' });
      } finally {
        pngBusy = false;
      }
    }

    // a fonte pode chegar depois: quando carregar, refaz a máscara
    function loadFont() {
      // fonte enviada numa visita anterior: o arquivo não fica guardado
      if (S.font?.startsWith('kata-up-') && !userFonts.some((u) => u.value === S.font)) {
        S.font = DEFAULT_STATE.font;
        showToast(tl('fontGone'));
      }
      if (S.mode === 'icons') return;
      const fam = /[,"]/.test(S.font) ? S.font : `"${S.font}"`;
      document.fonts
        .load(`${S.weight} 100px ${fam}`, shown() || 'A')
        .then(() => {
          fontRev++;
          update();
        })
        .catch(() => {});
    }

    // ---------- fontes da pessoa ----------
    async function addFontFile(file) {
      try {
        const name = file.name.replace(/\.(ttf|otf|woff2?)$/i, '');
        const family = `kata-up-${++uploadCount}`;
        const buf = await file.arrayBuffer();
        const face = new FontFace(family, buf);
        await face.load();
        document.fonts.add(face);
        userFonts.push({ value: family, label: name, data: await toDataUrl(new Blob([buf], { type: 'font/' + (file.name.split('.').pop() || 'ttf').toLowerCase() })) });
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
    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect(); // em tela cheia a moldura é maior que a imagem
      return [((e.clientX - r.left) / r.width) * canvas.width, ((e.clientY - r.top) / r.height) * canvas.height];
    };
    const onMove = (e) => engine.setPointer(...toCanvas(e), true);
    // clique: escolhe a letra (editando) ou solta uma onda (mouse Explode)
    const onDown = (e) => {
      const [x, y] = toCanvas(e);
      if (S.mode === 'block' && !S.gClear) glyphPanel.pick(engine.blockAt(x, y)?.id ?? null);
      else if (isGlyph(S.mode)) return;
      else if (S.editLetters && !S.words) {
        sel = engine.letterAt(x, y);
        update();
        buildSidebar();
      } else if (S.hover === 'explode') engine.burst(x, y);
    };
    previewWrap.addEventListener('pointerdown', onDown);
    const onLeave = () => engine.setPointer(-1e4, -1e4, false);
    previewWrap.addEventListener('pointermove', onMove);
    previewWrap.addEventListener('pointerleave', onLeave);
    // arrastar um arquivo de fonte pra cima da imagem também funciona
    const onDragOver = (e) => {
      if ([...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file')) e.preventDefault();
    };
    const onDrop = (e) => {
      const files = [...(e.dataTransfer?.files || [])];
      if (!files.length) return;
      // segura sempre: senão o navegador abre o arquivo e a página some
      e.preventDefault();
      const f = files.find((x) => /\.(ttf|otf|woff2?)$/i.test(x.name));
      if (!f) return showToast(tl('fontFail'), { kind: 'error' });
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
        options: withIcons(key === 'mode' ? 'type' : key, values.map((v) => ({ value: String(v), label: tl(prefix + v) }))),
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
      createSlider({ label: tl(key), min, max, step, value: S[key], def: DEFAULT_STATE[key], soft: max > 200, formatValue: fmt, onChange: (v) => ((S[key] = v), after?.(), update()) }).el;
    const toggle = (key, rebuild = false) =>
      createToggleSwitch({ label: tl(key), value: S[key], onChange: (v) => ((S[key] = v), update(), rebuild && buildSidebar()) }).el;

    // cada toque vale por si: um toque novo no meio encerra o anterior
    let luckyTurn = 0;
    async function lucky() {
      history.record();
      const turn = ++luckyTurn;
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected, least: 0.05, settle: 140 });
      } finally {
        history.resume();
      }
      if (turn !== luckyTurn || !canvas.isConnected) return;
      buildSidebar();
      history.record();
    }
    function rollLucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      S.mode = fresh('type', MODES);
      S.cell = pick([8, 10, 12, 14, 18]);
      S.big = false;
      S.scale = pick([80, 90, 100, 100, 115]);
      S.mix = Math.random() < 0.5;
      S.turn = pick(['none', 'none', 'rhythm', 'random']);
      S.corners = Math.random() < 0.6;
      S.rings = pick([1, 2, 3]);
      S.follow = Math.random() < 0.3;
      S.glow = pick([30, 50, 80]);
      S.solid = Math.random() < 0.3;
      S.bgPat = pick(['none', 'none', 'dots', 'full']);
      S.knock = S.bgPat === 'full' && Math.random() < 0.6;
      S.depth3d = !S.knock && Math.random() < 0.3;
      S.extDir = pick(['ur', 'ul', 'dr', 'dl']);
      S.curve = pick(['none', 'none', 'none', 'arc', 'circle', 'wave', 'bulge', 'skew']);
      S.bend = pick([30, 50, 70]);
      S.repeat = S.curve === 'none' && Math.random() < 0.25;
      S.rows = pick([3, 4, 5, 6]);
      S.slice = pick([10, 15, 30]);
      S.sliceN = S.repeat || Math.random() > 0.18 ? 1 : pick([5, 8, 12]);
      S.sliceDir = pick(['h', 'h', 'v']);
      S.sliceMove = false;
      S.echo = !S.repeat && Math.random() < 0.18 ? pick([2, 3, 5]) : 0;
      S.echoAngle = pick([40, 90, 140, 320]);
      S.colorBy = pick(['cell', 'cell', 'letter', 'line', 'tone']);
      // quase sempre parado: letra é coisa de pôster
      S.motion = Math.random() < 0.2 ? pick(motions().slice(1)) : 'none';
      S.curveMove = S.marquee = false;
      S.fitWidth = canFit() && Math.random() < 0.25;
      // trocar de palavra é escolha da pessoa: a Sorte só muda o jeito da viagem
      if (S.words) S.wordWay = pick(WORD_WAYS);
      S.amount = pick([20, 40, 60]);
      S.weight = pick([400, 500, 700, 700]);
      S.tracking = pick([0, 0, 40, 100]);
      S.seed = 1 + Math.floor(Math.random() * 996);
      S.letters = {};
      sel = -1;
      glyphPanel.roll();
      rollFinish(S);
      if (Math.random() < 0.4) applyTheme(freshTheme(themes), themes);
      presetSel = '';
      mine.clear();
      loadFont();
      update();
    }

    // vídeo ou GIF de uma peça parada: o movimento liga só pra gravar
    let lent = false;
    function lendMotion() {
      if (engine.isAnimating()) return;
      lent = true;
      history.pause();
      S.motion = 'wave';
      update();
      buildSidebar();
    }
    function giveMotionBack() {
      if (!lent) return;
      lent = false;
      if (S.motion === 'wave') S.motion = 'none';
      update();
      buildSidebar();
      history.resume();
    }

    async function saveSVG(btn) {
      const blob = await engine.exportSVG();
      if (blob) {
        await saveVector(blob, `${fileName(t('tabType'), tl('m_' + S.mode), themeInFile())}.svg`, S);
        flashExportSuccess(btn.el);
      }
    }

    // ---------- letra a letra ----------
    // as letras na mesma ordem do motor (repetindo, no arco ou na roda, as linhas viram uma, com espaço)
    const glyphList = () => {
      let ls = text().normalize('NFC').replace(/\r/g, '').split('\n');
      if (S.fitWidth && canFit()) ls = ls.filter((l) => l.trim());
      return S.repeat || S.curve === 'circle' || S.curve === 'arc' ? [...ls.map((l) => l.trim()).filter(Boolean).join(' ')] : [...ls.join('')];
    };
    function setLetter(patch) {
      if (sel < 0) return;
      const cur = { ...(S.letters[sel] || {}), ...patch };
      for (const k of Object.keys(cur)) if (cur[k] == null) delete cur[k];
      if (Object.keys(cur).length) S.letters[sel] = cur;
      else delete S.letters[sel];
      presetSel = '';
      mine.clear();
      update();
    }
    function letterEls() {
      const els = [toggle('editLetters', true)];
      if (!S.editLetters) return els;
      const gl = glyphList();
      if (sel >= gl.length) sel = -1;
      if (sel < 0 || !gl[sel]?.trim()) {
        els.push(hint(tl('h_pick')));
        if (Object.keys(S.letters).length) els.push(createButton({ label: tl('lettersBack'), onClick: () => ((S.letters = {}), update(), buildSidebar()) }).el);
        return els;
      }
      const ov = S.letters[sel] || {};
      // qual letra: a palavra com a escolhida destacada (clicável)
      const word = document.createElement('div');
      word.className = 'control';
      const wl = document.createElement('span');
      wl.className = 'control-label';
      wl.textContent = tl('letterSel');
      const wr = document.createElement('div');
      Object.assign(wr.style, { display: 'flex', flexWrap: 'wrap', gap: '4px' });
      const pal = paletteFromPattern(patternState, themeName());
      gl.forEach((ch, i) => {
        if (!ch.trim()) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = ch;
        b.className = 'control-button';
        Object.assign(b.style, { minWidth: '30px', padding: '4px 8px', fontWeight: '600', opacity: i === sel ? '1' : '0.55', outline: i === sel ? `2px solid ${pal.colors[0]}` : 'none', outlineOffset: '1px' });
        if (S.letters[i]) b.style.textDecoration = 'underline';
        b.addEventListener('click', () => ((sel = i), update(), buildSidebar()));
        wr.appendChild(b);
      });
      word.append(wl, wr);
      els.push(word);
      // cor: as cores do tema (ou Auto)
      const cwrap = document.createElement('div');
      cwrap.className = 'control';
      const cl = document.createElement('span');
      cl.className = 'control-label';
      cl.textContent = tl('lcolor');
      const crow = document.createElement('div');
      Object.assign(crow.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' });
      const sw = (label, color, val) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = label;
        b.setAttribute('aria-label', label);
        const on = (ov.color ?? null) === val;
        Object.assign(b.style, { width: '26px', height: '26px', borderRadius: '50%', cursor: 'pointer', background: color || 'transparent', border: `2px solid ${on ? pal.colors[0] : pal.bg}`, boxShadow: on ? `0 0 0 2px ${pal.bg}` : 'none', color: pal.colors[0], fontSize: '10px', padding: '0' });
        if (!color) b.textContent = 'A';
        b.addEventListener('click', () => (setLetter({ color: val }), buildSidebar()));
        return b;
      };
      crow.append(sw(tl('lauto'), null, null), ...pal.colors.map((c, i) => sw(c, c, i)));
      cwrap.append(cl, crow);
      els.push(cwrap);
      els.push(createSlider({ label: tl('lsize'), min: 40, max: 200, step: 5, value: ov.size ?? 100, def: 100, formatValue: (v) => `${v}%`, onChange: (v) => setLetter({ size: v === 100 ? null : v }) }).el);
      const nShapes = Math.max(1, (patternState.shapesAllowed || []).length);
      els.push(createStepper({ label: tl('lshape'), min: 0, max: nShapes, step: 1, value: ov.shape == null ? 0 : ov.shape + 1, formatValue: (v) => (v ? String(v) : tl('shapeAuto')), onChange: (v) => setLetter({ shape: v ? v - 1 : null }) }).el);
      els.push(
        createSegmented({
          label: tl('lturn'),
          options: ['0', '1', '2', '3'].map((v) => ({ value: v, label: `${v * 90}°` })),
          value: String(ov.turn || 0),
          onChange: (v) => setLetter({ turn: +v || null }),
        }).el
      );
      const row = document.createElement('div');
      row.className = 'ob-dock-row';
      row.append(createButton({ label: tl('clearOne'), onClick: () => (delete S.letters[sel], update(), buildSidebar()) }).el, createButton({ label: tl('lettersBack'), onClick: () => ((S.letters = {}), update(), buildSidebar()) }).el);
      els.push(row);
      return els;
    }

    // a casa que vale na tela: com texto comprido ela é menor que a escolhida
    const cellShown = () => (S.cellAuto && S.mode !== 'icons' && !S.words ? Math.min(S.big ? 48 : S.cell, Math.max(4, Math.round((engine.shownCell() || S.cell * dpr()) / dpr()))) : S.cell);
    // o tracejado da letra escolhida só vale com a parte de Letras na tela
    function letterOpen() {
      const s = sidebar.querySelector('[data-section-id="tp-letters"]');
      return !!s?.getClientRects().length && !s.closest('.ps-sheet.is-shut');
    }
    let wasLetter = false;
    const checkLetter = () => setTimeout(() => {
      if (!engine || !S.editLetters || letterOpen() === wasLetter) return;
      wasLetter = !wasLetter;
      update();
    }, 40);
    document.addEventListener('click', checkLetter);
    let autoCell = 0; // o tamanho que o Kata escolhe sozinho: é pra ele que a setinha volta
    let ringsHint = null;
    const tellRings = () => ringsHint && (ringsHint.hidden = S.ringDir === 'out' || S.rings <= engine.ringRoom());
    function freshText() {
      tellRings();
      if (!engine || !wrapSwitch) return;
      if (cellSlider) cellSlider.value = cellShown();
      if (engine.canWrap() === couldWrap) return;
      couldWrap = !couldWrap;
      wrapSwitch.hidden = !couldWrap;
    }
    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      const formatPicker = createFrameTilePicker({
        options: [fillOption(stage, previewWrap), ...FORMATS].map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format,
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

      // texto e fonte
      const area = document.createElement('textarea');
      area.className = 'preset-name-input';
      area.rows = S.words ? 4 : 3;
      area.spellcheck = false;
      area.value = shown();
      area.setAttribute('aria-label', tl(S.words ? 'wordList' : 'write'));
      Object.assign(area.style, { width: '100%', resize: 'vertical', minHeight: '64px', lineHeight: '1.35', fontSize: '15px', boxSizing: 'border-box' });
      let typing = 0;
      area.addEventListener('input', () => {
        if (S.words) S.wordList = area.value;
        else S.text = area.value;
        clearTimeout(typing);
        typing = setTimeout(() => {
          if (!engine) return;
          update();
          loadFont();
          if (!S.words) return;
          wordHint();
          // mostra a palavra em que a pessoa está escrevendo
          engine.showWord(parseWords(area.value.slice(0, area.selectionStart)).length - 1);
        }, 120);
      });
      const areaWrap = document.createElement('label');
      areaWrap.className = 'control';
      const areaLabel = document.createElement('span');
      areaLabel.className = 'control-label';
      areaLabel.textContent = tl(S.words ? 'wordList' : 'write');
      areaWrap.append(areaLabel, area);
      const textEls = [areaWrap];
      // trocar de palavra: o mesmo campo vira a lista (uma por linha)
      const wordsHint = hint('');
      const wordHint = () => {
        const n = area.value.split('\n').filter((w) => w.trim()).length;
        wordsHint.textContent = tl(n < 2 ? 'h_wordsOne' : n > MAX_WORDS ? 'h_wordsMax' : 'h_words');
      };
      if (S.words) {
        wordHint();
        textEls.push(wordsHint);
      }
      const alone = isGlyph(S.mode);
      if (alone) textEls.push(hint(tl('h_alone')));
      else textEls.push(
        createToggleSwitch({
          label: tl('words'),
          value: S.words,
          onChange: (v) => {
            S.words = v;
            // o que já estava escrito vira a primeira palavra da lista
            if (v && S.wordList == null && S.text?.trim()) S.wordList = [S.text.trim().replace(/\s+/g, ' '), ...tl('defaultWords').split('\n').slice(1)].join('\n');
            settle();
            update();
            loadFont();
            if (v) engine.showWord(0);
            buildSidebar();
          },
        }).el
      );
      if (S.words && !alone) {
        // letra vazada: quem troca é o fundo, não tem viagem pra escolher
        if (!(S.bgPat === 'full' && S.knock)) textEls.push(seg('wordWay', WORD_WAYS, { prefix: 'ww_' }));
        textEls.push(createSlider({ label: tl('wordHold'), min: 2, max: 40, step: 1, value: S.wordHold, def: DEFAULT_STATE.wordHold, formatValue: (v) => `${(v / 10).toLocaleString(getLang(), { minimumFractionDigits: 1 })} s`, onChange: (v) => ((S.wordHold = v), update()) }).el);
      }
      if (S.mode === 'icons') textEls.push(hint(tl('iconsNoFont')));
      else if (!alone) {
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
        if (localFonts) {
          // reaproveita enquanto a lista, a fonte e a língua não mudam
          const key = `${S.font}|${getLang()}`;
          if (!localSel || localSel.fonts !== localFonts || localSel.key !== key) {
            const el = createSelect({
              label: tl('localPick'),
              options: [{ value: '', label: '—' }, ...localFonts.map((f) => ({ value: f, label: f }))],
              value: localFonts.includes(S.font) ? S.font : '',
              onChange: (v) => v && ((S.font = v), loadFont(), update(), buildSidebar()),
            }).el;
            el.classList.add('tp-local-fonts');
            localSel = { fonts: localFonts, key, el };
          }
          textEls.push(localSel.el);
        }
        textEls.push(seg('weight', [300, 400, 500, 700], { prefix: 'w', after: loadFont }));
        const file = document.createElement('input');
        file.type = 'file';
        file.accept = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';
        file.hidden = true;
        file.addEventListener('change', () => file.files[0] && addFontFile(file.files[0]));
        const row = document.createElement('div');
        row.className = 'ob-dock-row';
        row.append(createButton({ label: tl('upload'), onClick: () => file.click() }).el);
        if ('queryLocalFonts' in window) row.append(createButton({ label: tl('localPick'), onClick: askLocalFonts }).el);
        textEls.push(file, row, hint(tl('uploadHint')));
      }
      sidebar.appendChild(createSection(tl('text'), textEls, { id: 'source' }));

      // composição
      const fit = S.fitWidth && canFit();
      const single = !canFit();
      // no automático o controle mostra quantos px deu; mexeu nele, vale o número
      const sizeEls = () => {
        let fits;
        const px = createSlider({ label: tl('size'), min: 10, max: PX_MAX, step: 1, soft: true, value: S.px || Math.min(PX_MAX, Math.max(10, auto.px)), formatValue: (v) => `${v} px`, onChange: (v) => { S.px = v; if (fits) fits.value = false; update(); } });
        fits = createToggleSwitch({ label: tl('sizeFit'), value: !S.px, onChange: (v) => { S.px = v ? 0 : Math.max(10, auto.px); S.size = 100; update(); if (v) px.value = Math.min(PX_MAX, auto.px); } });
        auto.on = () => !S.px && (px.value = Math.min(PX_MAX, auto.px));
        return [fits.el, px.el];
      };
      const hole = S.knock && S.bgPat === 'full'; // vazado: a letra é buraco, sem peça nenhuma dentro
      wrapSwitch = createToggleSwitch({ label: tl('wrap'), value: S.wrap, onChange: (v) => ((S.wrap = v), update(), freshText()) }).el;
      wrapSwitch.hidden = !(couldWrap = engine.canWrap());
      sidebar.appendChild(
        createSection(
          tl('layout'),
          alone ? [...sizeEls(), seg('align', ['left', 'center', 'right'])] : [
            wrapSwitch,
            ...(canFit() ? [toggle('fitWidth', true), ...(fit ? [hint(tl('h_fit'))] : [])] : []),
            ...(fit ? [createSlider({ label: tl('fitSize'), min: 20, max: 100, step: 5, value: S.size, def: DEFAULT_STATE.size, formatValue: (v) => `${v}%`, onChange: (v) => ((S.size = v), update()) }).el] : sizeEls()),
            createSlider({ label: tl('tracking'), min: -100, max: 400, step: 10, value: S.tracking, def: 0, formatValue: (v) => `${v > 0 ? '+' : ''}${v}`, onChange: (v) => ((S.tracking = v), update()) }).el,
            // em arco, círculo e fileiras o texto é uma linha só
            ...(single ? [] : [createSlider({ label: tl(fit ? 'fitGap' : 'leading'), min: 70, max: 200, step: 5, value: S.leading, def: DEFAULT_STATE.leading, formatValue: (v) => `${v}%`, onChange: (v) => ((S.leading = v), update()) }).el]),
            // enchendo a largura toda linha já encosta nos dois lados
            ...(fit || single ? [] : [seg('align', ['left', 'center', 'right'])]),
            seg('curve', ['none', ...(fit ? [] : ['arc', 'circle']), 'wave', 'bulge', 'skew'], { rebuild: true, prefix: 'cv_' }),
            ...(S.curve !== 'none' ? [slider('bend', 0, 100, 5)] : []),
            ...(fit ? [] : [toggle('repeat', true)]),
            ...(S.repeat
              ? [
                  createStepper({ label: tl('rows'), min: 2, max: 12, step: 1, value: S.rows, onChange: (v) => ((S.rows = v), update()) }).el,
                  slider('offset', 0, 100, 5),
                  seg('rowAlt', ['none', 'mirror', 'colors'], { prefix: 'ra_' }),
                ]
              : []),
            createStepper({ label: tl('sliceN'), min: 1, max: 24, step: 1, value: S.sliceN, formatValue: (v) => String(v - 1), onChange: (v) => { const flip = S.sliceN > 1 !== v > 1; S.sliceN = v; update(); if (flip) buildSidebar(); } }).el,
            ...(S.sliceN > 1
              ? [
                  slider('slice', 0, 100, 5),
                  seg('sliceDir', ['h', 'v'], { prefix: 'sd_' }),
                ]
              : []),
            // vazado, a letra é buraco: não tem o que repetir atrás
            ...(S.knock && S.bgPat === 'full'
              ? []
              : [
                  createStepper({ label: tl('echo'), min: 0, max: 6, step: 1, value: S.echo, onChange: (v) => { const flip = !S.echo !== !v; S.echo = v; update(); if (flip) buildSidebar(); } }).el,
                  ...(S.echo ? [slider('echoGap', 5, 150, 5), createDial({ label: tl('echoAngle'), min: 0, max: 355, step: 5, value: S.echoAngle, def: DEFAULT_STATE.echoAngle, onChange: (v) => ((S.echoAngle = v), update()) }).el] : []),
                ]),
          ],
          { id: 'tp-layout' }
        )
      );

      // desenho
      const m = S.mode;
      cellSlider = null;
      ringsHint = null;
      const drawEls = [seg('mode', MODES, { rebuild: true }), hint(tl('h_' + m))];
      if (alone) drawEls.push(...glyphPanel.look());
      else {
      if (m !== 'icons') drawEls.push((cellSlider = createSlider({ label: tl('cell'), min: 4, max: 48, step: 1, value: cellShown(), def: (autoCell = S.cellAuto ? cellShown() : autoCell || DEFAULT_STATE.cell), formatValue: (v) => `${v}px`, onChange: (v) => ((S.cell = v), (S.cellAuto = v === autoCell), update(), tellRings()) })).el);
      drawEls.push(slider('scale', 40, 140, 5));
      drawEls.push(createToggleSwitch({ label: tl(m === 'tone' ? 'mixTone' : 'mix'), value: S.mix, onChange: (v) => ((S.mix = v), update()) }).el);
      if (m !== 'fill' && !(m === 'outline' && S.follow)) drawEls.push(seg('turn', ['none', 'rhythm', 'random']));
      if (m === 'pixel' || m === 'icons') drawEls.push(toggle('corners', true), ...(S.corners ? [hint(tl('cornersHint'))] : []));
      if (m === 'outline')
        drawEls.push(
          createStepper({ label: tl('rings'), min: 1, max: 6, step: 1, value: S.rings, onChange: (v) => ((S.rings = v), update(), cellSlider && (cellSlider.value = cellShown()), tellRings()) }).el,
          (ringsHint = hint(tl('ringsHint'))),
          seg('ringDir', ['in', 'out'], { prefix: 'r_', after: () => tellRings() }),
          ...(hole ? [] : [slider('spacing', 70, 250, 10), toggle('follow', true)])
        );
      tellRings();
      if (m === 'tone') drawEls.push(slider('glow', 0, 300, 1));
      // com as formas viajando (trocar de palavra, cair) não tem borda exata
      const loose = S.words || S.motion === 'fall';
      // borda exata e letra cheia só com a letra reta, inteira e parada
      const plain = !loose && !S.repeat && S.curve === 'none' && S.sliceN < 2;
      if (m === 'fill') drawEls.push(...(plain ? [toggle('crisp', true), ...(hole ? [] : [toggle('solid')])] : [hint(tl(loose ? 'h_tiles' : 'h_bent'))]));
      // blocos 3D (na Preenchida com borda exata a letra é plana: não entra)
      const flatFill = m === 'fill' && S.crisp && plain;
      if (!flatFill && !hole) {
        drawEls.push(toggle('depth3d', true));
        if (S.depth3d) drawEls.push(hint(tl('h_depth3d')), slider('depth', 20, 200, 10), seg('extDir', ['ul', 'ur', 'dl', 'dr'], { prefix: 'e_' }));
      }
      }
      sidebar.appendChild(createSection(tl('draw'), drawEls, { id: 'tp-draw' }));
      if (m === 'block' && !S.gClear) sidebar.appendChild(createSection(tl('gBlock'), glyphPanel.block(), { id: 'tp-block', lead: true }));

      // fundo
      const bgEls = alone ? [] : [seg('bgPat', ['none', 'dots', 'full'], { rebuild: true, prefix: 'bp_', after: settle })];
      if (S.bgPat === 'full' && !alone) bgEls.push(createToggleSwitch({ label: tl('knock'), value: S.knock, onChange: (v) => ((S.knock = v), settle(), update(), buildSidebar()) }).el, ...(S.knock ? [hint(tl('h_knock'))] : []));
      bgEls.push(toggle('noBg', true), ...(S.noBg ? [hint(tl('h_noBg'))] : []));
      sidebar.appendChild(createSection(tl('bg'), bgEls, { id: 'tp-bg' }));
      sidebar.appendChild(createFinishSection({ state: S, update, rebuild: buildSidebar, svg: true, moves: () => S.motion !== 'none' || S.marquee || S.curveMove || S.sliceMove }));

      // letra a letra
      if (!S.words && !hole && !alone) sidebar.appendChild(createSection(tl('letters'), letterEls(), { id: 'tp-letters', lead: true }));

      // formas e cores: os blocos de todas as abas
      if (!alone) sidebar.appendChild(createSection(tl('shapes'), [createPatternShapes({ onChange: update }), hint(tl('shapesHint'))], { id: 'shapes' }));
      const byOpts = ['cell', 'letter', 'line', ...(m === 'tone' || m === 'outline' ? ['tone'] : [])];
      if (!byOpts.includes(S.colorBy)) S.colorBy = 'cell';
      const byEl = createSegmented({
        label: tl('colorBy'),
        options: byOpts.map((v) => ({ value: v, label: tl(v === 'tone' && m === 'outline' ? 'c_ring' : v === 'line' && S.words ? 'c_word' : 'c_' + v) })),
        value: S.colorBy,
        onChange: (v) => ((S.colorBy = v), update()),
      }).el;
      sidebar.appendChild(createSection(tl('colors'), [...(alone ? [] : [byEl]), ...createPatternColors({ onChange: update, onRebuild: buildSidebar })], { id: 'colors' }));
      sidebar.appendChild(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }));

      // movimento
      const motEls = [seg('motion', motions(), { rebuild: true, prefix: 'mo_', label: 'anim' })];
      if (S.motion !== 'none' && S.motion !== 'type') motEls.push(slider('amount', 0, 300, 1));
      // a velocidade vale também pro letreiro e pra curva andando (mesma regra do motor)
      const falling = S.motion === 'fall'; // a pilha é fixa: curva e fileiras ficam paradas
      const travels = S.words && parseWords(wordText()).length > 1;
      if (S.motion !== 'none' || travels || (S.repeat && S.marquee) || (S.curve !== 'none' && S.curveMove) || (S.sliceN > 1 && S.sliceMove)) motEls.push(seg('speed', ['slow', 'medium', 'fast'], { prefix: '', label: travels ? 'moveSpeed' : 'speed', rebuild: true, after: () => (S.secs = 0) }));
      if (alone) void 0;
      else if (S.curve !== 'none' && !falling) motEls.push(toggle('curveMove', true));
      if (S.repeat && !falling && !alone) motEls.push(toggle('marquee', true));
      if (S.sliceN > 1 && !falling && !alone) motEls.push(toggle('sliceMove', true));
      if (!alone) motEls.push(seg('hover', ['off', 'push', 'grow', 'spin', 'explode'], { prefix: 'h_', rebuild: true }));
      if (S.hover === 'explode' && !alone) motEls.push(hint(tl('clickWave')));
      const moving = S.motion !== 'none' || S.words || S.curveMove || S.marquee || S.sliceMove || S.hover !== 'off';
      sidebar.appendChild(createSection(tl('motion'), motEls, { id: 'tp-motion', collapsed: !motionOpen && !moving, onToggleCollapse: (c) => (motionOpen = !c) }));
      const clearVideo = createClearVideo({
        name: () => fileName(t('tabType'), tl('m_' + S.mode)),
        seconds: () => engine.period(),
        locked: () => engine.isRecording(),
        run: async () => {
          const eng = engine;
          lendMotion();
          const res = await new Promise((done) => eng.recordLoop(done, videoSize(ratio()), { clear: true }));
          if (engine !== eng) return null; // aba fechada no meio
          giveMotionBack();
          if (!res?.blob?.size) throw new Error('sem quadros');
          return res.blob;
        },
      });
      exportSec = createExportSection({ ratio, video: true, toTexture: (long) => pngBlob(long, { opaque: true }), extra: clearVideo, seconds: () => engine.period(), length: travels ? null : [S.secs || 6 / (SPEEDS[S.speed] ?? 1), (v) => ((S.secs = v), update())] });
      sidebar.appendChild(exportSec.el);

      // dock
      const lang = getLang();
      const presetOpts = [{ value: 'default', label: tl('presetDefault') }, ...presetsIn(PRESET_GROUPS, PRESETS, lang), ...mine.options()];
      const shownPreset = mine.value || (presetOpts.some((o) => o.value === presetSel) ? presetSel : '');
      if (!shownPreset) presetOpts.unshift({ value: '', label: tl('presetCustom') });
      const presetSelect = createPresetPicker({
        id: 'type',
        label: tl('presetPick'),
        options: presetOpts,
        value: shownPreset,
        onChange: (v) => {
          if (!v || mine.apply(v)) return;
          history.record();
          presetSel = v;
          // o texto, a fonte e o "Sem fundo" são da pessoa: o preset não mexe
          const keep = { format: S.format, text: S.text, font: S.font, noBg: S.noBg, wordList: S.wordList };
          if (sampleText && S.text === sampleText) keep.text = null; // o exemplo do preset anterior sai com ele
          Object.assign(S, structuredClone(DEFAULT_STATE), keep);
          const p = PRESETS.find((x) => x.id === v);
          if (v === 'default' && themes[OPENING_THEME]) applyTheme(OPENING_THEME, themes);
          if (p) Object.assign(S, { big: false }, structuredClone(p.state));
          // texto de exemplo só entra se a pessoa ainda não escreveu nada
          sampleText = p?.text && S.text == null ? p.text[getLang()] || p.text.pt : null;
          if (sampleText) S.text = sampleText;
          if (S.words) engine.showWord(0);
          sel = -1;
          glyphPanel.drop();
          loadFont();
          update();
          buildSidebar();
          history.record();
        },
      });
      const recBtn = createButton({
        label: engine.isRecording() ? tl('recLoop') : tl('record'),
        variant: 'primary',
        onClick: () => {
          if (engine.isRecording()) return;
          lendMotion();
          // grava primeiro e só então refaz o painel: o botão novo já nasce
          // "Gravando…" (refazer antes deixava o rótulo no botão velho, solto)
          const eng = engine;
          eng.recordLoop((res) => {
            if (engine !== eng) return; // aba fechada no meio
            giveMotionBack();
            buildSidebar();
            if (res?.blob?.size) downloadBlob(res.blob, `${fileName(t('tabType'), tl('m_' + S.mode))}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
            else showToast(tl('saveFail'), { kind: 'error' });
          }, videoSize(ratio()));
          buildSidebar();
        },
      });
      if (engine.isRecording()) recBtn.el.classList.add('is-busy');
      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePNG });
      const svgBtn = createButton({ label: tl('svg'), onClick: () => saveSVG(svgBtn) });
      const gifBtn = createGifButton({
        canvas: () => canvas,
        name: () => fileName(t('tabType'), tl('m_' + S.mode)),
        seconds: () => engine.period(),
        locked: () => engine.isRecording(),
        play: () => (lendMotion(), whenGifDone(giveMotionBack)),
      });
      const dock = createDock({
        history,
        preset: presetSelect,
        savePreset: mine.saveButton(false),
        deletePreset: mine.deleteButton(),
        lucky: createButton({ label: tl('lucky'), onClick: lucky }),
        other: [svgBtn, gifBtn],
        png: pngBtn,
        video: recBtn,
        studio: {
          still: (long) => pngBlob(long, { opaque: true }),
          canvas: () => canvas,
          play: () => {
            if (engine.isAnimating()) return;
            S.motion = 'wave';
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

    buildSidebar();
    layout();
    update();
    loadFont();
    engine.start();
    const firstRaf = requestAnimationFrame(layout);

    let resizeRaf = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    };
    window.addEventListener('resize', onResize);
    previewWrap.addEventListener('fullscreenchange', onResize);
    const offStage = watchStage(stage, () => onResize());
    const offLang = onLangChange(() => {
      buildSidebar();
      update();
    });
    cleanup = [
      () => (cancelAnimationFrame(resizeRaf), cancelAnimationFrame(firstRaf)),
      () => window.removeEventListener('resize', onResize),
      () => previewWrap.removeEventListener('fullscreenchange', onResize),
      offStage,
      offLang,
      () => destroyers.forEach((d) => d()),
      offKeys,
      () => lent && (S.motion = 'none'), // fechou a aba no meio da gravação
      () => history.destroy(),
      () => document.removeEventListener('click', checkLetter),
      () => previewWrap.removeEventListener('pointermove', onMove),
      () => previewWrap.removeEventListener('pointerleave', onLeave),
      () => previewWrap.removeEventListener('pointerdown', onDown),
      () => previewWrap.removeEventListener('dragover', onDragOver),
      () => previewWrap.removeEventListener('drop', onDrop),
    ];
    window.__kataType = { state: S, engine, update, buildSidebar, layout, addFontFile };
  },

  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
    // o global de depuração segurava o motor (e a máscara) depois de sair
    if (window.__kataType?.engine === engine) delete window.__kataType;
    engine?.dispose();
    engine = null;
    if (homeTheme) {
      if (JSON.stringify(themeNow()) === lentTheme) putTheme(homeTheme);
      else ownColors = true;
      homeTheme = null;
    }
    localSel = null; // os ouvintes dela eram da montagem que saiu
  },
};

