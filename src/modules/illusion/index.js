// Aba Ilusão (ilusão de ótica): figuras de ilusão de ótica, animadas, nas cores do tema do
// Kata. Mesmo jeito do painel do Objeto (tema e formato em cima, presets e
// exportar embaixo). Arrastar na imagem muda o centro da figura.
import { fresh, freshTheme } from '../../core/shuffle.js';
import { switchOne } from '../../ui/switchList.js';
import { whenGifDone } from './gifDone.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { t, getLang, onLangChange, forTouch, words, dateLang } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createPresetPicker } from '../../ui/presetPicker.js';
import { thumbNow } from '../../ui/history.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { FINISH_ZERO, FINISH_RANGES, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { createSection } from '../../ui/controls/section.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { cleanForms } from '../../core/shapeForm.js';
import { patternState, fileName, themeInFile, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { downloadBlob } from '../../core/export.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { createIllusionEngine, KINDS, diskMinQ, loopSeconds, mazeSize } from './engine.js';
import { MAZE_SHAPES } from './maze.js';
import { createMazePlay } from './play.js';
import { burst } from '../../ui/press.js';
import { showGlFail, watchGlLoss } from '../../ui/glFail.js';
import { PRESETS } from './presets.js';
import { buildSequence, themeColors } from './sequence.js';
import { decodeState } from '../../core/share.js';
import { getPngSize, videoSize } from '../../core/exportSize.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage } from '../../core/saveImage.js';
import { createGifButton } from '../../ui/gifButton.js';
import { createDock } from '../../ui/dock.js';
import { createHistory } from '../../ui/history.js';
import { showToast } from '../../ui/toast.js';
import { leave } from '../../ui/motion.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternHarmonySection, createPatternTheme } from '../../ui/patternEditors.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';

// presets salvos neste navegador e link com #illusion=…
const SAVE_KEY = 'kata-illusion-presets';
function loadMine() {
  try {
    const l = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
    return Array.isArray(l) ? l.filter((p) => p && typeof p.name === 'string' && p.state) : [];
  } catch {
    return [];
  }
}
function storeMine(list) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // sem espaço ou sem armazenamento
  }
}

// Quantas listras/casas a figura desenha com essa densidade (as mesmas contas
// do shader). Serve pra o + e o − só pararem em valores que mudam a imagem e
// pra mostrar o número de verdade. null = a figura muda a cada passo.
const fl = Math.floor;
function countFor(kind, shapes, d, N, q) {
  const sSeq = (n) => N * Math.max(2, fl(n / N + 0.5));
  const sTile = (n) => q * Math.max(2, fl(n / q + 0.5));
  if (kind === 'tunnel' && shapes) return sTile(Math.max(8, 2 * fl(d * 0.5)));
  if (kind === 'spiral') return shapes ? sTile(Math.max(6, fl(d * 0.5))) : sSeq(Math.max(4, fl(d * 0.75)));
  if (kind === 'wave') return shapes ? sTile(2 * Math.max(4, fl(d * 0.3))) : sSeq(Math.max(6, fl(d)));
  if (kind === 'squares' && shapes) return 4 * Math.max(2, fl(d / 5));
  if (kind === 'drift') return Math.max(8, fl(d * 0.6));
  if (kind === 'maze') {
    // o número que aparece é o de casas de fora a fora
    const n = mazeSize(d);
    if (illusionState.mazeShape === 'round') return 2 * Math.max(2, Math.round(n / 2)) + 1;
    if (illusionState.mazeShape === 'hex') return 2 * Math.max(2, Math.round((n - 1) / 2)) + 1;
    return n;
  }
  return null;
}
// Abaixo de certa densidade o shader desenha sempre o mesmo tanto: esses valores
// não entram no + e no −.
// até onde o zoom ainda mostra desenho (20 = dobro); depois disso é uma cor só
const ZOOM_END = { wave: 280, shimmer: 280, infinite: 280, pulse: 280, spiral: 280, droste: 280, tunnel: 280, squares: 280, fraser: 280, weave: 160, drift: 160, floor: 100, truchet: 100, maze: 100, swell: 80, moire: 80, stairs: 80, disk: 60, swirl: 60, burst: 40 };
const zoomTop = (k) => 100 * 2 ** ((ZOOM_END[k] ?? 120) / 20);
const FIXED_TWO = ['cubes', 'truchet', 'stairs', 'avesso', 'maze', 'bloom', 'well', 'fans', 'weave', 'burst'];
const LEAST = {
  cubes: (d) => Math.max(2, d * 0.16), avesso: (d) => Math.max(2, d * 0.16), cafe: (d) => Math.max(3, d * 0.22), stereo: (d) => Math.max(5, fl(d * 0.3)),
  truchet: (d) => Math.max(2, d * 0.22), bloom: (d) => Math.max(2, d * 0.2), well: (d) => Math.max(3, d * 0.17), fans: (d) => Math.max(1, d * 0.07),
  weave: (d) => Math.max(2, d * 0.24), floor: (d) => Math.max(2, d * 0.13), fraser: (d) => `${Math.max(3, fl(d * 0.22))} ${Math.max(8, fl(d * 0.6))} ${Math.max(12, fl(d * 1.2))}`,
};

const L = {
  pt: {
    themeFormat: 'Tema e formato', format: 'Formato', motionOn: 'Movimento', figure: 'Tipo de ilusão', drawing: 'Desenho', colors: 'Cores', motion: 'Movimento',
    k_tunnel: 'Túnel', k_spiral: 'Espiral', k_wave: 'Onda', k_squares: 'Quadrados', k_bulge: 'Bolha', k_shimmer: 'Tremor', k_drift: 'Deriva',
    h_tunnel: 'Anéis que vêm na sua direção. Com xadrez, vira um tubo de quadradinhos.',
    h_spiral: 'Braços que giram pra dentro. Olhe pro meio uns segundos e depois pra outra coisa.',
    h_wave: 'Raios que ondulam: parece que a imagem incha e murcha.',
    h_squares: 'Quadrados um dentro do outro, cada um mais torto: parece um poço girando.',
    h_bulge: 'Uma esfera feita só de listras, girando na frente de listras retas.',
    h_shimmer: 'Tijolinhos deitados e em pé: o círculo parece flutuar e tremer.',
    h_drift: 'Borda clara de um lado, escura do outro: mesmo parado, parece que gira.',
    k_swell: 'Inchaço', k_infinite: 'Infinito', k_kaleido: 'Caleidoscópio', k_moire: 'Moiré', k_pulse: 'Pulso', k_swirl: 'Swirl',
    h_swell: 'Uma lente passeando por cima do grid: os ladrilhos estufam e voltam.',
    h_infinite: 'Zoom sem fim: cada quadrado de dentro repete o de fora, menor.',
    h_kaleido: 'Fatias espelhadas de um grid que gira e anda.',
    h_moire: 'Dois grids quase iguais, um por cima do outro: aparecem ondas que ninguém desenhou.',
    h_pulse: 'As formas incham e murcham numa onda que sai do centro.',
    h_swirl: 'O grid torce pro meio e destorce, como água no ralo.',
    k_droste: 'Efeito Droste', k_cubes: 'Cubos', k_cafe: 'Linhas tortas',
    k_disk: 'Disco infinito', k_bend: 'Dobra', k_stereo: '3D escondido', k_truchet: 'Caminhos',
    h_disk: 'Quadrados do Azulejo num disco que nunca acaba: cada vez menores até a borda, e nenhum sobra.',
    h_bend: 'Listras retas dobradas por ondas largas. Com Seguir o mouse ligado, uma lente afasta as linhas embaixo dele.',
    h_stereo: 'Tem uma forma escondida em 3D. Olhe através da tela, como se focasse longe, até as faixas se juntarem.',
    h_truchet: 'Cada célula tem dois arcos que se ligam com os vizinhos em caminhos sem fim; as células giram e refazem os caminhos.',
    k_magnet: 'Ímã', k_fraser: 'Espiral falsa', k_stairs: 'Escada sem fim', k_avesso: 'Avesso',
    h_avesso: 'Uma parede de cubos em que cada um decide sozinho se é visto de cima ou de baixo. Com a quebra alta, os vizinhos discordam e nada fecha.',
    avFlip: 'Virar por', av_noise: 'Manchas', av_rings: 'Anéis', av_lines: 'Faixas', av_mouse: 'Mouse', av_alt: 'Alternados', av_still: 'Nada',
    avFreq: 'Quebra', avSplit: 'Cubos menores', sp_0: 'Nenhum', sp_1: 'Alguns', sp_2: 'Muitos', avFaces: 'Formas nas três faces',
    avColor: 'Cor dos lados', ac_row: 'Por fileira', ac_cube: 'Por cubo', ac_one: 'Uma só', avEdge: 'Aresta',
    avMouseHint: 'Passe o mouse: os anéis saem de onde ele está.',
    zoom: 'Zoom', zoomHint: 'Ou gire a rodinha do mouse em cima da imagem.', warp: 'Warp',
    paint: 'Pincel', paintOn: 'Pintar na imagem', paintOp: 'O pincel', po_invert: 'Inverte', po_swap: 'Troca a cor', po_bg: 'Apaga',
    brush: 'Tamanho do pincel', eraser: 'Borracha', clearPaint: 'Limpar pintura',
    paintHint: 'Com o pincel ligado, arrastar pinta em vez de mover o centro. A pintura fica por cima de qualquer figura e sai no PNG.',
    paintHintAv: 'No Avesso, Inverte vira os cubos onde você pinta.',
    tc_light: 'Clara', tc_n: 'Cor',
    variations: 'Variações', varTitle: 'Variações', varHint: 'Clique numa pra usar. Variar de novo sorteia outras nove.', varAgain: 'Variar de novo',
    frame: 'Moldura', cut: 'Recorte', cutNone: 'Sem', cutShape: 'Forma', cutSize: 'Tamanho do recorte', cutInvert: 'Mostrar fora da forma',
    margin: 'Margem', grid: 'Grid', gridNone: 'Sem', frameHint: 'O recorte usa as formas ligadas em Formas, na ordem delas.',
    textSec: 'Texto', textInput: 'O que escrever', textPh: 'Um título pro pôster', textOp: 'O texto', to_over: 'Por cima', to_inside: 'Desenho dentro', to_cut: 'Recortado', to_invert: 'Inverte',
    textColor: 'Cor do texto', textSize: 'Tamanho', textPos: 'Posição', tp_top: 'Em cima', tp_middle: 'No meio', tp_bottom: 'Embaixo', textAlign: 'Alinhar', ta_left: 'Esquerda', ta_center: 'Centro', ta_right: 'Direita',
    textHint: 'Desenho dentro: a ilusão só aparece nas letras. Recortado: as letras viram buracos nela.',
    k_bloom: 'Flor', k_well: 'Poço no grid', k_fans: 'Leques de linha', k_weave: 'Trama amassada', k_floor: 'Chão sem fim', k_burst: 'Explosão de barras',
    openAmt: 'Abertura', ringsIn: 'Anéis em cada casa', depthAmt: 'Profundidade', threads: 'Quantidade de fios', crumple: 'Amassado', gapAmt: 'Espaço entre elas', hills: 'Curvas no caminho', uneven: 'Diferença entre as barras',
    h_bloom: 'Cada casa corta um alvo que foge do meio. De longe, todas juntas abrem uma flor.',
    h_well: 'Um lençol de linhas afunda no meio, e as cores escorrem pra dentro.',
    h_fans: 'Só tem fio reto. A curva aparece onde eles se cruzam.',
    h_weave: 'Fitas por cima e por baixo, num pano que ondula sem parar.',
    h_floor: 'Os ladrilhos fogem pro horizonte, em cima e embaixo ao mesmo tempo.',
    h_burst: 'Cada barra cresce e encolhe no próprio tempo.',
    vidSecs: 'Duração do vídeo',
    h_magnet: 'O grid é puxado pra onde o mouse está e torce em volta dele. Sem o mouse, o ímã passeia sozinho.',
    h_fraser: 'Só tem círculos, um dentro do outro. A corda torcida e o xadrez do fundo fazem parecer uma espiral.',
    h_stairs: 'Degraus em volta de um pátio que sobem pra sempre: as células acesas dão a volta subindo e nunca chegam no alto.',
    pull: 'Força', ropeTilt: 'Twist da corda', rings: 'Círculos', steps: 'Degraus', diskP: 'Célula', p_3: 'Triângulo', p_4: 'Quadrado', p_6: 'Hexágono', diskQ2: 'Células em cada canto',
    effects: 'Rastro e fatias', trailMode: 'Rastro de', tm_time: 'Tempo', tm_zoom: 'Zoom', tm_turn: 'Rotação', slices: 'Fatias no tempo', sliceN: 'Quantas fatias', sliceMix: 'Fatias', sm_steps: 'Em degrau', sm_mess: 'Bagunçadas', misreg: 'Fora de registro',
    fxHint: 'Valem pra qualquer figura. Rastro deixa ecos; Fatias põe cada faixa num momento diferente; Fora de registro imprime a figura duas vezes, deslocada.',
    diskQ: 'Quadrados em cada canto', diskMove: 'Deslize', bendAmt: 'Dobra', relief: 'Relevo', hidden: 'Forma escondida', stripes: 'Faixas', lineW: 'Espessura', trail: 'Rastro', trailHint: 'Cada quadro deixa um eco dos anteriores.',
    h_droste: 'O Infinito enrolado nele mesmo: dar uma volta no centro leva pra dentro da própria imagem.',
    h_cubes: 'Cada hexágono é um cubo. O mesmo desenho visto de cima ou de baixo: os cubos viram do avesso.',
    h_cafe: 'As juntas entre as fileiras são retas, mas parecem inclinadas.',
    g_solid: 'Cubos e caminhos', g_depth: 'Túneis', g_lines: 'Linhas', g_volume: 'Volume', g_move: 'Que se mexem',
    look: 'Ponto de vista', lookOn: 'Seguir o mouse', tilt: 'Inclinação', depth: 'Profundidade', lookFront: 'Olhar de frente',
    lookHint: 'Passe o mouse na imagem: ela inclina pro lado dele e o fundo anda mais que a frente. Onde o mouse para, a imagem fica (é assim que sai no PNG e no vídeo).',
    arms: 'Voltas até repetir', cubeFlip: 'Virar', f_wave: 'Em onda', f_all: 'Todos', f_checker: 'Alternados', f_still: 'Parados', waveWidth: 'Largura da onda', shift: 'Offset', mortar: 'Junta',
    shapesOn: 'Formas do Kata', shapesHint: 'As mesmas formas do Azulejo: o que você liga aqui vale lá também (até 16 de uma vez). Desligado, a figura fica lisa.', reshuffle: 'Sortear formas',
    density: 'Listras', twist: 'Twist', waveShape: 'Forma da onda', curve: 'Curva', zigzag: 'Ziguezague', checker: 'Xadrez',
    repeat: 'Repetir', colorMode: 'Quais cores entram', c_two: 'Duas', c_ink: 'Com o fundo', c_colors: 'Só cores', driftColors: 'Na Deriva, as cores vêm do tema: fundo e forma em duas cores, bordas clara e escura.',
    speed: 'Velocidade', slow: 'Devagar', medium: 'Médio', fast: 'Rápido', reverse: 'Ao contrário',
    centerHint: 'Arraste na imagem pra mudar o centro (no celular, segure um instante antes de arrastar).', recenter: 'Centralizar', presetMine: 'Meus', savePreset: 'Salvar preset', deletePreset: 'Apagar', presetSaved: 'Preset salvo neste navegador', presetFail: 'Não deu pra salvar neste navegador', pngFail: 'Não deu pra fazer a imagem. Se estiver gravando, espere o vídeo terminar.', recFail: 'Não deu pra gravar o vídeo neste navegador', linkBad: 'O link não tinha uma peça válida', myPreset: 'Meu preset', presetLoaded: 'Preset aberto do link', moireMix: 'Padrão', m_rings: 'Dois anéis', m_lines: 'Anel e linhas', spread: 'Afastamento', angle: 'Ângulo', shapes: 'Formas', shapeSize: 'Tamanho da forma', rhythm: 'Ritmo', r_row: 'Por linha', r_alt: 'Alternando', r_one: 'Uma só', shapeTurn: 'Rotação das formas', invert: 'Trocar forma e fundo', colorShift: 'Mudar a ordem das cores', cells: 'Células', infCells: 'Células por lado', infStep: 'Quadrado de dentro', infTurn: 'Giro a cada nível', infHint: 'Com giro, os níveis formam uma espiral.',
    k_maze: 'Labirinto', h_maze: 'Um labirinto de verdade: só um caminho liga a entrada à saída. As formas andam por ele, e as paredes de cada lado ficam numa cor.',
    mazeShape: 'Desenho', ms_square: 'Quadrado', ms_round: 'Redondo', ms_hex: 'Colmeia', mazeCells: 'Células por lado', mazeWall: 'Espessura da parede',
    mazeFill: 'Corredores', mf_sides: 'Lisos', mf_waves: 'Em ondas', mazePath: 'Mostrar o caminho', mazeNew: 'Sortear outro',
    mazePlay: 'Jogar', playStop: 'Parar de jogar', playAgain: 'Recomeçar', playHint: 'Leve a peça até a saída com as setas ou arrastando.', playDone: 'Saiu!', playStep: 'passo', playSteps: 'passos',
    mazePickBtn: 'Escolher entrada e saída', mazePick1: 'Clique na borda do labirinto, onde o caminho começa.', mazePick2: 'Agora clique onde ele termina.', mazePickOff: 'Voltar pro aleatório', mazeCancel: 'Cancelar',
    mix: 'Misturar figuras', mixOn: 'Misturar com outra', mixKind: 'Segunda figura', mixWay: 'Modo',
    mw_invert: 'Inverte', mw_halves: 'Faixas', mw_checker: 'Xadrez', mw_shape: 'Na forma', mw_turns: 'Revezar',
    mh_invert: 'Onde a segunda figura é clara, a primeira troca as cores.', mh_halves: 'As duas lado a lado, em metades ou em mais faixas.', mh_checker: 'Uma célula mostra uma figura, a vizinha mostra a outra.', mh_shape: 'A segunda figura só aparece dentro de uma forma do Kata.', mh_turns: 'Uma figura dá lugar à outra em losangos que crescem, e no fim volta a primeira.',
    mixDensity: 'Células da segunda', mn_halves: 'Quantas faixas', mn_checker: 'Células por lado', mn_shape: 'Formas por lado', mn_turns: 'Losangos por lado', mixAngle: 'Ângulo', mixShape: 'Qual forma', mixKind3: 'Terceira figura', mixKind4: 'Quarta figura', mixNone: 'Nenhuma',
    close: 'Fechar',
    presetPick: 'Preset', presetDefault: 'Padrão', presetCustom: 'Personalizado', lucky: 'Sorte', png: 'PNG', record: 'Vídeo', stop: 'Parar e baixar', recLoop: 'Gravando…',
  },
  en: {
    themeFormat: 'Theme and format', format: 'Format', motionOn: 'Motion', figure: 'Illusion type', drawing: 'Drawing', colors: 'Colors', motion: 'Motion',
    k_tunnel: 'Tunnel', k_spiral: 'Spiral', k_wave: 'Wave', k_squares: 'Squares', k_bulge: 'Bubble', k_shimmer: 'Shimmer', k_drift: 'Drift',
    h_tunnel: 'Rings coming toward you. With checker on, it turns into a tube of squares.',
    h_spiral: 'Arms turning inward. Look at the middle for a few seconds, then at something else.',
    h_wave: 'Wavy rays: the picture seems to swell and shrink.',
    h_squares: 'Squares inside squares, each one more twisted: it looks like a turning well.',
    h_bulge: 'A sphere made only of stripes, spinning in front of straight stripes.',
    h_shimmer: 'Bricks lying down and standing up: the circle seems to float and shake.',
    h_drift: 'A light edge on one side, a dark one on the other: even still, it seems to turn.',
    k_swell: 'Swell', k_infinite: 'Infinite', k_kaleido: 'Kaleidoscope', k_moire: 'Moiré', k_pulse: 'Pulse', k_swirl: 'Swirl',
    h_swell: 'A lens wandering over the grid: the tiles swell and settle back.',
    h_infinite: 'Endless zoom: each inner square repeats the outer one, smaller.',
    h_kaleido: 'Mirrored slices of a grid that turns and moves.',
    h_moire: 'Two almost identical grids, one over the other: waves show up that nobody drew.',
    h_pulse: 'The shapes swell and shrink in a wave coming out of the center.',
    h_swirl: 'The grid twists toward the middle and untwists, like water in a drain.',
    k_droste: 'Droste effect', k_cubes: 'Cubes', k_cafe: 'Crooked lines',
    k_disk: 'Endless disk', k_bend: 'Bend', k_stereo: 'Hidden 3D', k_truchet: 'Paths',
    h_disk: 'Tile squares in a disk that never ends: smaller and smaller toward the edge, none left over.',
    h_bend: 'Straight stripes bent by wide waves. With Follow the mouse on, a lens pushes the lines apart under it.',
    h_stereo: 'There is a shape hidden in 3D. Look through the screen, as if focusing far away, until the strips merge.',
    h_truchet: 'Each cell has two arcs that join the neighbors into endless paths; the cells turn and remake the paths.',
    k_magnet: 'Magnet', k_fraser: 'False spiral', k_stairs: 'Endless stairs', k_avesso: 'Inside out',
    h_avesso: 'A wall of cubes where each one decides on its own whether it is seen from above or below. With high break, neighbors disagree and nothing closes.',
    avFlip: 'Flip by', av_noise: 'Patches', av_rings: 'Rings', av_lines: 'Bands', av_mouse: 'Mouse', av_alt: 'Alternating', av_still: 'None',
    avFreq: 'Break', avSplit: 'Smaller cubes', sp_0: 'None', sp_1: 'Some', sp_2: 'Many', avFaces: 'Shapes on all three faces',
    avColor: 'Side color', ac_row: 'By row', ac_cube: 'By cube', ac_one: 'Just one', avEdge: 'Edge',
    avMouseHint: 'Move the mouse: the rings come out of where it is.',
    zoom: 'Zoom', zoomHint: 'Or turn the mouse wheel over the picture.', warp: 'Warp',
    paint: 'Brush', paintOn: 'Paint on the picture', paintOp: 'The brush', po_invert: 'Inverts', po_swap: 'Swaps the color', po_bg: 'Erases',
    brush: 'Brush size', eraser: 'Eraser', clearPaint: 'Clear painting',
    paintHint: 'With the brush on, dragging paints instead of moving the center. The painting sits over any figure and goes into the PNG.',
    paintHintAv: 'In Inside out, Inverts flips the cubes where you paint.',
    tc_light: 'Light', tc_n: 'Color',
    variations: 'Variations', varTitle: 'Variations', varHint: 'Click one to use it. Vary again draws nine more.', varAgain: 'Vary again',
    frame: 'Frame', cut: 'Cutout', cutNone: 'None', cutShape: 'Shape', cutSize: 'Cutout size', cutInvert: 'Figure outside the shape',
    margin: 'Margin', grid: 'Grid', gridNone: 'None', frameHint: 'The cutout uses the shapes turned on in Shapes, in their order.',
    textSec: 'Text', textInput: 'What to write', textPh: 'A title for the poster', textOp: 'The text', to_over: 'On top', to_inside: 'Figure inside', to_cut: 'Cut out', to_invert: 'Inverts',
    textColor: 'Text color', textSize: 'Size', textPos: 'Position', tp_top: 'Top', tp_middle: 'Middle', tp_bottom: 'Bottom', textAlign: 'Align', ta_left: 'Left', ta_center: 'Center', ta_right: 'Right',
    textHint: 'Figure inside: the figure only shows inside the letters. Cut out: the letters punch through the figure.',
    k_bloom: 'Flower', k_well: 'Grid well', k_fans: 'Line fans', k_weave: 'Crumpled weave', k_floor: 'Endless floor', k_burst: 'Burst of bars',
    openAmt: 'Opening', ringsIn: 'Rings per cell', depthAmt: 'Depth', threads: 'Number of threads', crumple: 'Crumple', gapAmt: 'Space between', hills: 'Bends in the way', uneven: 'Difference between bars',
    h_bloom: 'Each cell cuts a target that runs from the center. From afar, together they open a flower.',
    h_well: 'A sheet of lines sinks in the middle, and the colors run into it.',
    h_fans: 'Every thread is straight. The curve shows up where they cross.',
    h_weave: 'Ribbons over and under, on a cloth that never stops waving.',
    h_floor: 'The tiles run to the horizon, above and below at the same time.',
    h_burst: 'Each bar grows and shrinks in its own time.',
    vidSecs: 'Video length',
    h_magnet: 'The grid is pulled toward the mouse and twists around it. Without the mouse, the magnet wanders on its own.',
    h_fraser: 'There are only circles, one inside the other. The twisted cord and the checkered back make it look like a spiral.',
    h_stairs: 'Steps around a courtyard that climb forever: the lit cells go around climbing and never reach the top.',
    pull: 'Strength', ropeTilt: 'Cord twist', rings: 'Circles', steps: 'Steps', diskP: 'Cell', p_3: 'Triangle', p_4: 'Square', p_6: 'Hexagon', diskQ2: 'Cells at each corner',
    effects: 'Trails and slices', trailMode: 'Trail of', tm_time: 'Time', tm_zoom: 'Zoom', tm_turn: 'Rotation', slices: 'Time slices', sliceN: 'How many slices', sliceMix: 'Slices', sm_steps: 'Stepped', sm_mess: 'Scrambled', misreg: 'Misregistration',
    fxHint: 'They work on any figure. Trail leaves echoes; Slices puts each strip at a different moment; Misregistration prints the figure twice, shifted.',
    diskQ: 'Squares at each corner', diskMove: 'Glide', bendAmt: 'Bend', relief: 'Relief', hidden: 'Hidden shape', stripes: 'Strips', lineW: 'Thickness', trail: 'Trail', trailHint: 'Each frame leaves an echo of the previous ones.',
    h_droste: 'The Endless zoom rolled into itself: one turn around the center takes you inside the picture.',
    h_cubes: 'Each hexagon is a cube. The same drawing seen from above or below: the cubes turn inside out.',
    h_cafe: 'The joints between the rows are straight, but they look slanted.',
    g_solid: 'Cubes and paths', g_depth: 'Tunnels', g_lines: 'Lines', g_volume: 'Volume', g_move: 'Moving',
    look: 'Viewpoint', lookOn: 'Follow the mouse', tilt: 'Tilt', depth: 'Depth', lookFront: 'Look straight on',
    lookHint: 'Move the mouse over the picture: it tilts toward it and the back moves more than the front. Where the mouse stops, the picture stays (that is what goes into the PNG and video).',
    arms: 'Turns before it repeats', cubeFlip: 'Flip', f_wave: 'In a wave', f_all: 'All', f_checker: 'Alternating', f_still: 'Still', waveWidth: 'Wave width', shift: 'Offset', mortar: 'Joint',
    shapesOn: 'Kata shapes', shapesHint: 'The same shapes as Tile: what you turn on here applies there too (up to 16 at once). Off, the figure is plain.', reshuffle: 'Shuffle shapes',
    density: 'Stripes', twist: 'Twist', waveShape: 'Wave shape', curve: 'Curve', zigzag: 'Zigzag', checker: 'Checker',
    repeat: 'Repeat', colorMode: 'Which colors to use', c_two: 'Two', c_ink: 'With background', c_colors: 'Colors only', driftColors: 'In Drift, the colors come from the theme: background and shape in two colors, light and dark edges.',
    speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast', reverse: 'Reverse',
    centerHint: 'Drag on the picture to move the center (on a phone, hold for a moment before dragging).', recenter: 'Center', presetMine: 'Mine', savePreset: 'Save preset', deletePreset: 'Delete', presetSaved: 'Preset saved in this browser', presetFail: "Couldn't save in this browser", pngFail: "Couldn't make the image. If it is recording, wait for the video to finish.", recFail: "Couldn't record video in this browser", linkBad: "The link didn't hold a valid piece", myPreset: 'My preset', presetLoaded: 'Preset opened from the link', moireMix: 'Pattern', m_rings: 'Two rings', m_lines: 'Ring and lines', spread: 'Spread', angle: 'Angle', shapes: 'Shapes', shapeSize: 'Shape size', rhythm: 'Rhythm', r_row: 'By row', r_alt: 'Alternating', r_one: 'Just one', shapeTurn: 'Shape rotation', invert: 'Swap shape and background', colorShift: 'Change the color order', cells: 'Cells', infCells: 'Cells per side', infStep: 'Inner square', infTurn: 'Turn per level', infHint: 'With a turn, the levels make a spiral.',
    k_maze: 'Maze', h_maze: 'A real maze: only one path links the entrance to the exit. The shapes walk along it, and the walls on each side get their own color.',
    mazeShape: 'Layout', ms_square: 'Square', ms_round: 'Round', ms_hex: 'Honeycomb', mazeCells: 'Cells per side', mazeWall: 'Wall thickness',
    mazeFill: 'Corridors', mf_sides: 'Plain', mf_waves: 'In waves', mazePath: 'Show the path', mazeNew: 'New maze',
    mazePlay: 'Play', playStop: 'Stop playing', playAgain: 'Start over', playHint: 'Take the piece to the exit with the arrow keys or by dragging.', playDone: 'You are out!', playStep: 'step', playSteps: 'steps',
    mazePickBtn: 'Choose entrance and exit', mazePick1: 'Click the edge of the maze where the path starts.', mazePick2: 'Now click where it ends.', mazePickOff: 'Back to random', mazeCancel: 'Cancel',
    mix: 'Mix figures', mixOn: 'Mix with another', mixKind: 'Second figure', mixWay: 'Mode',
    mw_invert: 'Inverts', mw_halves: 'Bands', mw_checker: 'Checker', mw_shape: 'In a shape', mw_turns: 'Take turns',
    mh_invert: 'Where the second figure is light, the first one swaps its colors.', mh_halves: 'Both side by side, in halves or in more bands.', mh_checker: 'One cell shows one figure, the next shows the other.', mh_shape: 'The second figure only shows inside a Kata shape.', mh_turns: 'One figure gives way to the other in growing diamonds, and the first one returns at the end.',
    mixDensity: 'Cells in the second', mn_halves: 'How many bands', mn_checker: 'Cells per side', mn_shape: 'Shapes per side', mn_turns: 'Diamonds per side', mixAngle: 'Angle', mixShape: 'Which shape', mixKind3: 'Third figure', mixKind4: 'Fourth figure', mixNone: 'None',
    close: 'Close',
    presetPick: 'Preset', presetDefault: 'Default', presetCustom: 'Custom', lucky: 'Lucky', png: 'PNG', record: 'Video', stop: 'Stop and download', recLoop: 'Recording…',
  },
};
forTouch(L, {
  pt: { mazePick1: 'Toque na borda do labirinto, onde o caminho começa.', mazePick2: 'Agora toque onde ele termina.', varHint: 'Toque numa pra usar. Variar de novo sorteia outras nove.', zoomHint: '', centerHint: 'Segure um instante e arraste na imagem pra mudar o centro.', av_mouse: 'Dedo', avMouseHint: 'Passe o dedo: os anéis saem de onde ele está.', lookOn: 'Seguir o dedo',
    h_bend: 'Listras retas dobradas por ondas largas. Com Seguir o dedo ligado, uma lente afasta as linhas embaixo dele.',
    h_magnet: 'O grid é puxado pra onde o dedo está e torce em volta dele. Sem o dedo, o ímã passeia sozinho.',
    lookHint: 'Passe o dedo na imagem: ela inclina pro lado dele e o fundo anda mais que a frente. Onde ele para, a imagem fica, e é assim que sai no PNG e no vídeo.' },
  en: { mazePick1: 'Tap the edge of the maze where the path starts.', mazePick2: 'Now tap where it ends.', varHint: 'Tap one to use it. Vary again draws nine more.', zoomHint: '', centerHint: 'Hold for a moment, then drag on the picture to move the center.', av_mouse: 'Finger', avMouseHint: 'Move your finger: the rings come out of where it is.', lookOn: 'Follow your finger',
    h_bend: 'Straight stripes bent by wide waves. With Follow your finger on, a lens pushes the lines apart under it.',
    h_magnet: 'The grid is pulled toward your finger and twists around it. Without it, the magnet wanders on its own.',
    lookHint: 'Move your finger over the picture: it tilts toward it and the back moves more than the front. Where it stops, the picture stays, and that is what goes into the PNG and video.' },
});
const tl = (k) => words(L)[k] ?? k;

const FORMATS = [
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];
// peça antiga guardava a velocidade por nome; agora é porcentagem
const SPEEDS = { slow: 40, medium: 100, fast: 200 };

export const illusionState = {
  kind: 'spiral',
  density: 24,
  twist: 0,
  wave: 'curve',
  checker: false,
  repeat: 1,
  colorMode: 'ink',
  speed: 100,
  reverse: false,
  motion: true,
  center: [0, 0],
  format: 'fill',
  shapesOn: true,
  seed: 1,
  shapeSize: 100,
  shapeRhythm: 'row',
  shapeTurn: true,
  invert: false,
  colorShift: 0,
  infCells: 4,
  infStep: 2,
  infTurn: 0,
  moireMix: 'rings',
  look: [0, 0],
  lookOn: false,
  tilt: 40,
  depth: 40,
  arms: 2,
  cubeFlip: 'wave',
  mortar: 30,
  trail: 0,
  diskQ: 5,
  hidden: 0,
  diskP: 4,
  trailMode: 'time',
  slices: 0,
  sliceN: 12,
  sliceMix: 'steps',
  misreg: 0,
  steps: 7,
  zoom: 100,
  warp: 0,
  avFlip: 'noise',
  avFreq: 60,
  avSplit: 1,
  avFaces: false,
  avColor: 'row',
  avEdge: 0,
  paintOn: false,
  paintOp: 'invert',
  brush: 4,
  eraser: false,
  text: '',
  textOp: 'inside',
  textColor: 0,
  textSize: 100,
  textPos: 'middle',
  textAlign: 'center',
  cut: 0,
  cutSize: 90,
  cutInvert: false,
  margin: 0,
  grid: 0,
  mazeShape: 'square',
  mazeSeed: 1,
  mazePath: true,
  mazeFill: 'sides',
  mazePick: false,
  mazeFrom: [0, 0],
  mazeTo: [0, 0],
  mixOn: false,
  mixWay: 'invert',
  mixKind: 'tunnel',
  mixDensity: 20,
  mixN: 2,
  mixAngle: 0,
  mixShape: 1,
  mixKind3: 'none',
  mixKind4: 'none',
  vidSecs: 6,
  ...FINISH_ZERO,
};
const DEFAULT_STATE = structuredClone(illusionState);
// a peça de abertura
const FIRST = 'cubes';
// as figuras pelo que se vê nelas; os presets usam as mesmas categorias
const FIG_GROUPS = [
  ['g_solid', ['cubes', 'avesso', 'maze', 'stairs', 'truchet', 'weave']],
  ['g_depth', ['tunnel', 'spiral', 'squares', 'infinite', 'droste', 'disk', 'swirl', 'floor']],
  ['g_lines', ['wave', 'bend', 'cafe', 'fraser', 'moire', 'fans']],
  ['g_volume', ['bulge', 'swell', 'magnet', 'stereo', 'well', 'bloom']],
  ['g_move', ['kaleido', 'pulse', 'drift', 'shimmer', 'burst']],
];
const figGroup = (kind) => FIG_GROUPS.findIndex(([, ...rows]) => rows.flat().includes(kind));
Object.assign(illusionState, { twist: 0.5 }, structuredClone(PRESETS.find((p) => p.id === FIRST).state));

// o controle "twist" é Torção nestas figuras (abre no 0, figura no básico);
// nas outras ele é força/curva/relevo e abre no meio, senão a figura some
const TWIST_IS_TWIST = new Set(['tunnel', 'spiral', 'wave', 'squares', 'kaleido', 'swirl']);
const twistStart = (k) => (TWIST_IS_TWIST.has(k) ? 0 : 0.5);
// zoom (em %): sem teto prático, em escala de potência de 2
const ZOOM_MIN = 1.5;
const ZOOM_MAX = 1.6e6;
const clampZoom = (z) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
// separador de milhar do idioma da tela (em inglês, 1.600% leria 1,6%)
const fmtZoom = (z) => {
  const loc = dateLang();
  return (z < 10 ? z.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : Math.round(z).toLocaleString(loc)) + '%';
};

// o que um link ou preset pode trazer em cada campo de texto (o resto cai no padrão)
const ENUMS = {
  kind: KINDS,
  format: [FILL_VALUE, ...FORMATS.map((f) => f.value)],
  wave: ['curve', 'zigzag'],
  colorMode: ['two', 'ink', 'colors'],
  shapeRhythm: ['row', 'alt', 'one'],
  moireMix: ['rings', 'lines'],
  cubeFlip: ['wave', 'all', 'checker', 'still'],
  trailMode: ['time', 'zoom', 'turn'],
  sliceMix: ['steps', 'mess'],
  avFlip: ['noise', 'rings', 'lines', 'mouse', 'alt', 'still'],
  avColor: ['row', 'cube', 'one'],
  paintOp: ['invert', 'swap', 'bg'],
  textOp: ['inside', 'cut', 'over', 'invert'],
  textPos: ['top', 'middle', 'bottom'],
  textAlign: ['left', 'center', 'right'],
  repeat: [1, 2, 3, 4],
  infStep: [2, 3, 1.5],
  diskP: [3, 4, 6],
  avSplit: [0, 1, 2],
  grid: [0, 2, 3, 4, 6],
  mazeShape: MAZE_SHAPES,
  mazeFill: ['sides', 'waves'],
  mixWay: ['invert', 'halves', 'checker', 'shape', 'turns'],
  mixKind: KINDS,
  mixKind3: ['none', ...KINDS],
  mixKind4: ['none', ...KINDS],
};
// quantas faixas, casas ou placas cada jeito de misturar traz ao ser escolhido
const MIX_N = { invert: 2, halves: 2, checker: 4, shape: 1, turns: 6 };
// limites dos números, os mesmos do painel: um link mexido não trava a placa
const PCT = [0, 100];
const RANGES = {
  ...FINISH_RANGES,
  density: [6, 64], seed: [1, 997], shapeSize: [40, 100], colorShift: [0, 11], infCells: [2, 10], infTurn: [0, 45],
  tilt: PCT, depth: PCT, arms: [1, 4], mortar: PCT, trail: PCT, diskQ: [3, 10], hidden: [0, 15], slices: PCT, sliceN: [2, 48],
  misreg: [0, 500], steps: [6, 10], warp: [0, 600], avFreq: PCT, avEdge: PCT, brush: [1, 20], textColor: [0, 16], textSize: [30, 100],
  cut: [0, 16], cutSize: [40, 130], margin: [0, 20],
  speed: [25, 400], mazeSeed: [1, 997], mixDensity: [6, 64], mixN: [1, 12], mixAngle: [0, 180], mixShape: [1, 16],
};
const clampTo = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const HEX6 = /^#[0-9a-f]{6}$/i;
// cores de um link: só hex de verdade (elas vão parar no SVG do Azulejo)
function cleanColors(list) {
  if (!Array.isArray(list) || !list.length || list.length > 16) return null;
  const out = [];
  for (const c of list) {
    if (!c || typeof c.color !== 'string' || !HEX6.test(c.color)) return null;
    const w = Number(c.weight);
    out.push({ color: c.color, weight: Number.isFinite(w) && w >= 0 ? Math.min(10, w) : 1 });
  }
  return out;
}

// desenho pequeno de cada figura (pro seletor)
const FIG_ICONS = {
  tunnel: '<path d="M9 1.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15Zm0 2.9a4.6 4.6 0 1 0 0 9.2a4.6 4.6 0 1 0 0-9.2Z" fill-rule="evenodd"/><circle cx="9" cy="9" r="2.2"/>',
  spiral: '<path d="M9 9m0-7.5a7.5 7.5 0 0 1 7.5 7.5h-3a4.5 4.5 0 0 0-4.5-4.5ZM9 16.5a7.5 7.5 0 0 1-7.5-7.5h3a4.5 4.5 0 0 0 4.5 4.5Z"/>',
  wave: '<path d="M1.5 5q3.75-3 7.5 0t7.5 0v3q-3.75 3-7.5 0t-7.5 0Zm0 7q3.75-3 7.5 0t7.5 0v3q-3.75 3-7.5 0t-7.5 0Z"/>',
  squares: '<path d="M2 2h14v14H2Zm3.2 3.8 9-1-1 9-9 1Z" fill-rule="evenodd"/><path d="M7 7h4v4H7Z"/>',
  bulge: '<path d="M2 2h1.6v14H2Zm12.4 0H16v14h-1.6Z"/><circle cx="9" cy="9" r="5.5"/>',
  shimmer: '<path d="M1.5 3h7v3h-7Zm8 3h7v3h-7Zm-8 6h7v3h-7Zm8-3h7v3h-7Z"/>',
  swell: '<path d="M2 2h4v4H2Zm10 0h4v4h-4ZM2 12h4v4H2Zm10 0h4v4h-4Z"/><circle cx="9" cy="9" r="4.5"/>',
  infinite: '<path d="M1.5 1.5h15v15h-15Zm3 3v9h9v-9Z" fill-rule="evenodd"/><path d="M6.5 6.5h5v5h-5Zm1.5 1.5v2h2v-2Z" fill-rule="evenodd"/>',
  kaleido: '<path d="M9 9 9 1.5 15.5 5.25ZM9 9l6.5 3.75L9 16.5ZM9 9 2.5 12.75V5.25Z"/>',
  moire: '<path d="M2 2h1.4v14H2Zm3.5 0h1.4v14H5.5Zm3.5 0h1.4v14H9Zm3.5 0h1.4v14h-1.4Z"/><path d="M1.5 6 16 3.5v1.3L1.5 7.3Zm0 5L16 8.5v1.3L1.5 12.3Z"/>',
  pulse: '<circle cx="4" cy="4" r="1.6"/><circle cx="9" cy="4" r="2.5"/><circle cx="14" cy="4" r="1.6"/><circle cx="4" cy="9" r="2.5"/><circle cx="9" cy="9" r="3.3"/><circle cx="14" cy="9" r="2.5"/><circle cx="4" cy="14" r="1.6"/><circle cx="9" cy="14" r="2.5"/><circle cx="14" cy="14" r="1.6"/>',
  swirl: '<path d="M9 1.5a7.5 7.5 0 1 1-7.5 7.5h2.4A5.1 5.1 0 1 0 9 3.9a2.6 2.6 0 0 0 0 5.2v2.4A5 5 0 0 1 9 1.5Z"/>',
  droste: '<path d="M1.5 1.5h15v15h-15Zm3 3v9h9v-9Z" fill-rule="evenodd"/><path d="m7.6 5.6 5 1.4-1.4 5-5-1.4Zm1.3 2-.6 2.1 2.1.6.6-2.1Z" fill-rule="evenodd"/>',
  cubes: '<path d="M9 1.5 15.5 5.25 9 9 2.5 5.25Z"/><path d="M2.5 6.6 8.3 10v6.5L2.5 13.1Z"/><path d="M15.5 6.6v6.5l-5.8 3.4V10Zm-1.4 2.4-3 1.8v3.2l3-1.8Z" fill-rule="evenodd"/>',
  cafe: '<path d="M1.5 1.5h4.5v3.6H1.5Zm9 0H15v3.6h-4.5ZM3.6 7.2h4.5v3.6H3.6Zm9 0h3.9v3.6h-3.9ZM1.5 12.9h4.5v3.6H1.5Zm9 0H15v3.6h-4.5Z"/>',
  disk: '<circle cx="9" cy="9" r="7.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.6 6.6h4.8v4.8H6.6Z"/><path d="M12.6 7.2h2v3.6h-2ZM3.4 7.2h2v3.6h-2ZM7.2 3.4h3.6v2H7.2Zm0 9.2h3.6v2H7.2Z"/>',
  bend: '<path d="M1.5 3.5q3.5-2 7.5 0t7.5 0v2q-3.5 2-7.5 0t-7.5 0Zm0 5q3.5 3 7.5 0t7.5 0v2q-3.5 3-7.5 0t-7.5 0Zm0 5q3.5-2 7.5 0t7.5 0v2q-3.5 2-7.5 0t-7.5 0Z"/>',
  stereo: '<path d="M1.5 2h4v14h-4Zm5.5 0h4v14H7Zm5.5 0h4v14h-4Z" opacity=".45"/><path d="M5 6.5h8v5H5Z"/>',
  truchet: '<path d="M1.5 1.5h7.5a7.5 7.5 0 0 1-7.5 7.5Zm15 0v7.5A7.5 7.5 0 0 1 9 1.5Zm-15 15V9A7.5 7.5 0 0 1 9 16.5Zm15 0H9A7.5 7.5 0 0 1 16.5 9Z"/>',
  magnet: '<path d="M3 2h4v7a2 2 0 0 0 4 0V2h4v7a6 6 0 0 1-12 0Z"/><path d="M3 2h4v2.5H3Zm8 0h4v2.5h-4Z" opacity=".5"/>',
  fraser: '<circle cx="9" cy="9" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.4"/><circle cx="9" cy="9" r="4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.4"/><circle cx="9" cy="9" r="1.2"/>',
  stairs: '<path d="M1.5 16.5v-4h4v-4h4v-4h4v-3h3v15Z"/>',
  avesso: '<path d="M5 1.5 9 3.8 5 6.1 1 3.8Z"/><path d="M9 6.2v4.6l-4 2.3V8.5Z"/><path d="M13 4.9 17 7.2v4.6l-4-2.3Z"/><path d="M13 11.9l4 2.3-4 2.3-4-2.3Z"/><path d="M1 10.6l4 2.3v3.6L1 14.2Z"/>',
  maze: '<path d="M1.5 1.5h15v15h-9v-2.4h6.6V3.9H3.9v12.6H1.5Zm4.8 4.8h5.4v5.4H6.3V9.3h3V8.7h-3Z"/>',
  bloom: '<path d="M9 9a3.700 3.700 0 0 1-3.700-3.700A3.700 3.700 0 0 1 9 1.500a3.700 3.700 0 0 1 3.700 3.800A3.700 3.700 0 0 1 9 9Zm0 0a3.700 3.700 0 0 1 3.700 3.700A3.700 3.700 0 0 1 9 16.500a3.700 3.700 0 0 1-3.700-3.800A3.700 3.700 0 0 1 9 9Z"/><path d="M9 9a3.700 3.700 0 0 1-3.700 3.700A3.700 3.700 0 0 1 1.500 9a3.700 3.700 0 0 1 3.800-3.700A3.700 3.700 0 0 1 9 9Zm0 0a3.700 3.700 0 0 1 3.700-3.700A3.700 3.700 0 0 1 16.500 9a3.700 3.700 0 0 1-3.800 3.700A3.700 3.700 0 0 1 9 9Z" opacity=".6"/>',
  well: '<path d="M1.500 4q7.500 0 7.500 11 0-11 7.500-11M1.500 8q5 0 6 8m9-8q-5 0-6 8M4.500 2.500v3m9-3v3M9 2.500v12" fill="none" stroke="currentColor" stroke-width="1.400"/>',
  fans: '<path d="M2 2v14h14M2 5l3 11M2 8l6 8M2 11l9 5M2 2l1.500 14" fill="none" stroke="currentColor" stroke-width="1.200"/><path d="M16 13 10 2M16 9l-9-7m9 3-12-3" fill="none" stroke="currentColor" stroke-width="1.200"/>',
  weave: '<path d="M3 1.500h3v4H3Zm0 7h3v8H3Zm4.500-7h3v8h-3Zm0 11h3v4h-3ZM12 1.500h3v4h-3Zm0 7h3v8h-3Z"/><path d="M1.500 6h15v2h-4.700v-.5H6.600V8H1.500Zm0 4.500h5.300v2H1.500Zm9.800 0h5.200v2h-5.200Z" opacity=".6"/>',
  floor: '<path d="M1.500 8 6 8 1.500 3ZM8 8h2l1.500-6h-5ZM12 8h4.500V3ZM1.500 10H6l-4.500 5ZM8 10h2l1.500 6h-5ZM12 10h4.500v5Z"/>',
  burst: '<path d="M8.200 1h1.600v5H8.200Zm0 11h1.600v3H8.200ZM2.500 8.200H6v1.600H2.500Zm9.500 0h5v1.600h-5ZM3.500 4.600l1.100-1.100L7 5.900 5.900 7Zm7.600 7.500 1-1 3 3-1 1ZM4.600 14.500l-1.100-1.100L5.900 11 7 12.100Zm7.500-7.600-1-1 2-2 1 1Z"/>',
  drift: '<circle cx="5" cy="5" r="3"/><circle cx="13" cy="5" r="3"/><circle cx="5" cy="13" r="3"/><circle cx="13" cy="13" r="3"/>',
};
function figIcon(k) {
  const span = document.createElement('span');
  span.innerHTML = `<svg viewBox="0 0 18 18" width="16" height="16" fill="currentColor">${FIG_ICONS[k]}</svg>`;
  return span;
}

let presetSel = FIRST; // o preset na tela, também quando a aba volta ('' = mexido)
let engine = null;
let quitPlay = null;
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
    let mine = loadMine();
    const snap = () => ({
      state: structuredClone(S),
      theme: patternState.themeKey || null,
      // as cores vão junto: um tema editado abre igual em outro navegador
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])], shapeForms: structuredClone(patternState.shapeForms || {}) },
      paint: engine?.getPaint?.() || null,
    });
    let pendingPaint = null;
    function applySnap(p) {
      if (!p || typeof p.state !== 'object') return false;
      // só entra o que existe no estado e tem o mesmo tipo (link pode vir quebrado)
      const clean = {};
      for (const [k, raw] of Object.entries(p.state)) {
        const v = k === 'speed' ? SPEEDS[raw] ?? raw : raw;
        const d = DEFAULT_STATE[k];
        if (d === undefined || v === null || typeof v !== typeof d) continue;
        if (typeof v === 'number' && !Number.isFinite(v)) continue;
        if (Array.isArray(d) !== Array.isArray(v)) continue;
        // pares (centro, olhar): dois números, senão a figura vira NaN
        if (Array.isArray(d) && !(v.length === 2 && v.every(Number.isFinite))) continue;
        if (ENUMS[k] && !ENUMS[k].includes(v)) continue;
        if (RANGES[k]) clean[k] = Math.round(clampTo(v, ...RANGES[k]));
        else if (k === 'twist') clean[k] = clampTo(v, 0, TWIST_IS_TWIST.has(p.state.kind) ? 4 : 1);
        else if (Array.isArray(d)) clean[k] = v.map((n) => (k === 'look' ? clampTo(n, -1, 1) : k.startsWith('maze') ? clampTo(n, -4, 4) : clampTo(n, -1.5, 1.5)));
        else clean[k] = v;
      }
      Object.assign(S, structuredClone(DEFAULT_STATE), clean);
      S.zoom = Math.min(zoomTop(S.kind), clampZoom(S.zoom));
      if (S.kind === 'disk') S.diskQ = clampTo(S.diskQ, diskMinQ(S.diskP), diskMinQ(S.diskP) + 3);
      if (typeof p.theme === 'string' && Object.hasOwn(themes, p.theme)) applyTheme(p.theme, themes);
      const cols = p.pattern && typeof p.pattern === 'object' ? cleanColors(p.pattern.colors) : null;
      const bg = p.pattern?.background;
      // fundo vazio ('') é o estado antes de um tema: não invalida as cores
      if (cols && (bg == null || bg === '' || (typeof bg === 'string' && HEX6.test(bg)))) {
        patternState.themeKey = typeof p.theme === 'string' && Object.hasOwn(themes, p.theme) ? p.theme : 'custom';
        if (bg) patternState.background = bg;
        patternState.colors = cols;
        const defs = allShapeDefs();
        const shapes = Array.isArray(p.pattern.shapesAllowed) ? p.pattern.shapesAllowed.filter((k) => typeof k === 'string' && Object.hasOwn(defs, k)) : [];
        if (shapes.length) patternState.shapesAllowed = shapes;
        patternState.shapeForms = cleanForms(p.pattern.shapeForms);
      }
      // o histórico guarda a pintura inteira (paintFull); link e preset, a curta
      const full = typeof p.paintFull === 'string';
      pendingPaint = full ? p.paintFull : typeof p.paint === 'string' ? p.paint : '';
      if (engine) {
        // mesma pintura: não refaz (refazer pela versão curta borrava a pintura)
        if ((engine.getPaint(full) || '') !== pendingPaint) engine.setPaint(pendingPaint);
        pendingPaint = null;
      }
      return true;
    }
    // link com #illusion=…: abre esse resultado uma vez e limpa o endereço.
    // Lido aqui, e não no histórico, porque lá texto é cortado em 400 letras e a
    // pintura costuma passar disso. O applySnap confere tipos, opções e limites
    const hm = /^#illusion=(.+)$/.exec(location.hash || '');
    let fromLink = false;
    try {
      const p = hm && decodeState(hm[1]);
      if (typeof p?.state?.text === 'string') p.state.text = p.state.text.slice(0, 400);
      fromLink = !!p && applySnap(p);
    } catch {
      Object.assign(S, structuredClone(DEFAULT_STATE));
    }
    if (hm) window.history.replaceState(null, '', location.pathname + location.search);
    if (fromLink) {
      presetSel = '';
      queueMicrotask(() => showToast(tl('presetLoaded')));
    } else if (hm) queueMicrotask(() => showToast(tl('linkBad'), { kind: 'error' }));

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
      if (pendingPaint) engine.setPaint(pendingPaint);
      pendingPaint = null;
    } catch (err) {
      console.error(err);
      showGlFail(previewWrap, 'fail');
      return;
    }
    const offGlLoss = watchGlLoss(canvas, previewWrap);

    const isFull = () => document.fullscreenElement === previewWrap;
    const ratio = () => {
      // jogando, a janela mexe e o labirinto fica: a proporção é a do começo
      if (play && playAspect && !isFull()) return playAspect;
      if (S.format !== FILL_VALUE) return (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio;
      return isFull() ? window.innerWidth / window.innerHeight : fillRatio(stage, previewWrap);
    };
    let play = null;
    const PLAY_TOP = 58; // o mesmo padding de .il-playing
    let playAspect = 0; // proporção do labirinto que está sendo jogado
    let exportSec = null;
    function layout() {
      const r = ratio();
      fitPreview(stage, previewWrap, r);
      const rect = { width: previewWrap.offsetWidth, height: previewWrap.offsetHeight };
      let w = rect.width;
      canvas.style.cssText = '';
      if (play && !isFull()) {
        // o relógio mora em cima: a imagem encolhe inteira, sem achatar
        rect.height -= PLAY_TOP;
        w = Math.min(rect.width, rect.height * r);
        canvas.style.cssText = `width:${w}px;height:${w / r}px;margin:0 ${(rect.width - w) / 2}px`;
      }
      if (isFull()) {
        // tela cheia: a figura cabe inteira no meio, sem esticar
        w = Math.min(rect.width, rect.height * r);
        canvas.style.cssText = `width:${w}px;height:${w / r}px;margin:${(rect.height - w / r) / 2}px ${(rect.width - w) / 2}px`;
      }
      w = Math.max(200, w) * Math.min(2, window.devicePixelRatio || 1);
      // num monitor 4K o desenho ao vivo ficaria pesado demais
      if (isFull()) w = Math.min(w, 2560, 2560 * r);
      engine.setSize(w, w / r);
      play?.sync();
      exportSec?.refresh();
    }
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    // a cor do fundo do Kata é a escura que entra entre as outras (a do
    // Com o fundo e a das bordas): o mesmo Cor do fundo das outras abas
    function illusionPalette() {
      const pal = paletteFromPattern(patternState, themeName());
      if (patternState.background) pal.ink = patternState.background;
      return pal;
    }
    function update() {
      previewWrap.style.touchAction = S.lookOn ? 'none' : 'pan-y'; // seguindo o dedo, ele é do desenho
      const tpal = illusionPalette();
      const tcols = [tpal.ramp[0] || '#f1eec0', ...themeColors(tpal)];
      if (play && S.kind !== 'maze') stopPlay();
      engine.setOptions({
        ...S,
        ...(play ? PLAYING : null),
        // escolhendo a porta do labirinto, o clique tem que cair onde se vê
        ...(picking ? FINISH_ZERO : null),
        textColor: tcols[Math.min(tcols.length - 1, S.textColor || 0)],
        speed: S.speed / 100,
        mazeAspect: play ? playAspect : 0,
        palette: illusionPalette(),
        shapes: patternState.shapesAllowed || [],
        shapeDefs: allShapeDefs(),
      });
      resultTitle.textContent = `${t('tabIllusion')}, ${tl('k_' + S.kind)}, ${themeName()}`;
      play?.sync();
      playOpen.hidden = S.kind !== 'maze' || !!play || !!picking;
      history?.recordSoon();
    }
    // jogar: o labirinto reto, inteiro e sem a resposta (nada disso muda o S)
    const PLAYING = { ...FINISH_ZERO, mazePath: false, zoom: 100, center: [0, 0], repeat: 1, twist: 0, mixOn: false, margin: 0, cut: 0, slices: 0, misreg: 0, warp: 0, text: '', grid: 0, shapesOn: false };
    // em cima da imagem: quem escolhe o Labirinto vê logo que dá pra jogar
    const playOpen = createButton({ label: tl('mazePlay'), variant: 'primary', onClick: () => startPlay() }).el;
    playOpen.classList.add('il-play-open');
    playOpen.hidden = true;
    for (const type of ['pointerdown', 'wheel']) playOpen.addEventListener(type, (e) => e.stopPropagation());
    previewWrap.append(playOpen);
    quitPlay = stopPlay;
    function stopPlay() {
      play?.stop();
      play = null;
      playAspect = 0;
      previewWrap.classList.remove('il-playing');
      layout();
    }
    function startPlay() {
      S.paintOn = false;
      setPicking(0);
      playAspect = canvas.width / canvas.height;
      play = { sync() {}, stop() {} }; // o update de baixo já desenha o labirinto limpo
      previewWrap.classList.add('il-playing');
      layout();
      update();
      play = createMazePlay({
        host: previewWrap,
        canvas,
        tl,
        maze: () => {
          const p = illusionPalette();
          const now = engine.mazeNow();
          // o rastro é a cor que menos parece com a parede
          const all = [...new Set([p.ramp[0] || '#f1eec0', ...themeColors(p)].map((c) => c.toLowerCase()))];
          const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
          const far = (c) => Math.min(...[now.wall, p.ink].map((o) => Math.hypot(...rgb(c).map((v, i) => v - rgb(o)[i]))));
          const sorted = all.sort((x, y) => far(y) - far(x));
          const trail = sorted[1] && far(sorted[1]) > 60 ? sorted[1] : sorted[0];
          return { ...now, colors: { trail, piece: sorted[0], goal: trail } };
        },
        onWin: () => {
          burst(previewWrap);
          buildSidebar();
        },
        onQuit: () => (stopPlay(), update(), buildSidebar()),
      });
      document.activeElement?.blur?.(); // as setas são do jogo, não do botão
      buildSidebar();
    }
    async function exportBlob(long) {
      const blob = await engine?.exportPNG(long);
      if (!blob) throw new Error('Ilusão: sem imagem (gravando ou já exportando)');
      return blob;
    }
    let pngEl = null;
    let pngBusy = false;
    async function savePng() {
      if (pngBusy) return;
      pngBusy = true;
      const name = `${fileName(t('tabIllusion'), tl('k_' + S.kind), themeInFile())}.png`;
      try {
        await saveImage(await exportBlob(getPngSize()), name, { cut: true });
        flashExportSuccess(pngEl);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        pngBusy = false;
      }
    }
    // o painel pode ser refeito no meio da gravação: pinta sempre o botão de agora
    let recEl = null;
    function paintRec() {
      const on = !!engine?.isRecording();
      recEl.querySelector('.control-button-label').textContent = tl(on ? 'recLoop' : 'record');
      recEl.classList.toggle('is-busy', on);
    }
    // histórico: cada mudança vira uma versão (com cores e pintura)
    const history = createHistory({
      id: 'illusion',
      capture: () => ({ ...snap(), preset: presetSel, paintFull: engine?.getPaint?.(true) || null }),
      restore: (p) => {
        applySnap(p);
        presetSel = typeof p.preset === 'string' ? p.preset : '';
        layout();
        update();
        buildSidebar();
      },
      canvas: () => canvas,
      exportBlob: async (long) => {
        if (!engine?.isRecording()) return exportBlob(long);
        showToast(tl('pngFail'));
        throw Object.assign(new Error('Ilusão: gravando'), { quiet: true });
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
      // a pintura inteira pesa demais; a curta (paint) vai no link
      forLink: ({ paintFull, ...p }) => p,
      readLink: false,
    });
    const offKeys = history.listenKeys();

    // variações: nove versões perto da atual, desenhadas no próprio canvas
    function mutate(base) {
      const v = structuredClone(base);
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const r = Math.random;
      v.seed = 1 + Math.floor(r() * 996);
      v.colorShift = (v.colorShift + 1 + Math.floor(r() * 3)) % 4;
      if (r() < 0.6) v.density = Math.max(6, Math.min(64, 2 * Math.round((v.density * (0.7 + r() * 0.7)) / 2)));
      if (r() < 0.5) v.twist = Math.max(0, Math.min(1, Math.round((v.twist + (r() - 0.5) * 0.5) * 100) / 100));
      if (r() < 0.4) v.shapeRhythm = pick(['row', 'alt', 'one']);
      if (r() < 0.25) v.invert = !v.invert;
      if (r() < 0.3) v.colorMode = pick(['two', 'ink', 'colors']);
      if (v.kind === 'maze' || (v.mixOn && v.mixKind === 'maze')) {
        v.mazeSeed = 1 + Math.floor(r() * 996);
        v.mazePick = false;
        if (r() < 0.35) v.mazeShape = pick(MAZE_SHAPES);
        if (r() < 0.25) v.mazeFill = v.mazeFill === 'waves' ? 'sides' : 'waves';
        if (r() < 0.4) v.mortar = pick([10, 30, 45, 60]);
      }
      if (v.mixOn) {
        if (r() < 0.4) v.mixDensity = 2 * Math.floor(6 + r() * 16);
        if (r() < 0.3) v.mixAngle = pick([0, 45, 90, 135]);
        if (r() < 0.3) v.mixN = Math.max(1, Math.min(12, v.mixN + pick([-2, -1, 1, 2])));
      }
      if (r() < 0.3) v.zoom = Math.round(v.zoom * pick([0.7, 0.85, 1.25, 1.5]));
      if (v.kind === 'avesso') {
        if (r() < 0.6) v.avFreq = pick([30, 45, 60, 75, 90, 100]);
        if (r() < 0.4) v.avSplit = pick([0, 1, 2]);
        if (r() < 0.35) v.avFlip = pick(['noise', 'rings', 'lines', 'alt']);
        if (r() < 0.3) v.avColor = pick(['row', 'cube', 'one']);
        if (r() < 0.2) v.avFaces = !v.avFaces;
      }
      if (v.kind === 'cubes' || v.kind === 'truchet') v.cubeFlip = r() < 0.3 ? pick(['wave', 'all', 'checker', 'still']) : v.cubeFlip;
      if (v.kind === 'infinite' || v.kind === 'droste') {
        if (r() < 0.5) v.infCells = 3 + Math.floor(r() * 4);
        if (r() < 0.4) v.infTurn = pick([0, 8, 15, 25]);
      }
      return v;
    }
    let closeVariations = null;
    function openVariations() {
      // gravando o vídeo, as variações desenhariam por cima dele
      if (engine.isRecording()) return;
      const keep = structuredClone(S);
      const wasMotion = S.motion;
      history.pause();
      const overlay = document.createElement('div');
      overlay.className = 'draw-overlay';
      const modal = document.createElement('div');
      modal.className = 'draw-modal il-var-modal';
      const head = document.createElement('div');
      head.className = 'draw-modal-header';
      const title = document.createElement('span');
      title.className = 'draw-modal-title';
      title.textContent = tl('varTitle');
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'draw-close-btn';
      close.textContent = '×';
      close.setAttribute('aria-label', tl('close'));
      head.append(title, close);
      const grid = document.createElement('div');
      grid.className = 'il-var-grid';
      modal.style.setProperty('--il-var-ratio', String(ratio()));
      const foot = document.createElement('div');
      foot.className = 'ob-dock-row';
      const again = createButton({ label: tl('varAgain'), onClick: () => fill() });
      foot.append(again.el);
      const note = hint(tl('varHint'));
      modal.append(head, grid, note, foot);
      overlay.appendChild(modal);
      document.body.appendChild(overlay);
      let done = false;
      // quiet: a aba está saindo; só fecha, sem redesenhar nada
      const finish = (chosen, quiet = false) => {
        if (done) return;
        done = true;
        closeVariations = null;
        document.removeEventListener('keydown', onKey, true);
        if (quiet) overlay.remove();
        else leave(overlay, modal, () => overlay.remove());
        if (!engine || quiet) return history.resume();
        Object.assign(S, chosen || keep);
        S.motion = wasMotion;
        update();
        buildSidebar();
        history.resume();
        if (chosen) history.record();
      };
      closeVariations = (quiet) => finish(null, quiet);
      // com o modal aberto, Esc fecha e o Ctrl+Z não mexe no histórico por baixo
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
        grid.innerHTML = '';
        const t = 3.2;
        for (let i = 0; i < 9; i++) {
          const v = i === 4 ? structuredClone(keep) : mutate(keep);
          Object.assign(S, v, { motion: false });
          update();
          engine.renderAt(t);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'il-var-item' + (i === 4 ? ' is-current' : '');
          const img = new Image();
          img.alt = '';
          img.src = canvas.toDataURL('image/jpeg', 0.82);
          b.appendChild(img);
          b.addEventListener('click', () => finish({ ...v, motion: wasMotion }));
          grid.appendChild(b);
        }
        Object.assign(S, keep, { motion: false });
        update();
      }
      fill();
    }

    // arrastar na imagem = mover o centro da figura
    previewWrap.style.touchAction = 'pan-y';
    // ponto da tela → ponto da figura, com o mesmo Repetir do shader (pedaço
    // ímpar espelhado; 2×2 e 4×4 começam na borda, 3×3 no meio)
    function figPoint(e) {
      const r = canvas.getBoundingClientRect();
      const s = Math.min(r.width, r.height) / 2;
      const z = (S.zoom || 100) / 100;
      const rep = S.repeat > 1 && S.kind !== 'stereo' ? S.repeat : 1;
      const fold = (v) => {
        if (rep < 2) return v;
        const g = (v * rep) / 2 + (rep % 2 ? 0.5 : 0);
        const id = Math.floor(g);
        const f = g - id - 0.5;
        return 2 * (Math.abs(id) % 2 === 1 ? -f : f);
      };
      return [fold((e.clientX - r.left - r.width / 2) / s / z), fold(-(e.clientY - r.top - r.height / 2) / s / z)];
    }
    function setCenterFrom(e) {
      const [x, y] = figPoint(e);
      S.center = [Math.max(-1.5, Math.min(1.5, x)), Math.max(-1.5, Math.min(1.5, y))];
      update();
    }
    let dragging = false;
    const blockScroll = (e) => dragging && e.preventDefault();
    previewWrap.addEventListener('touchmove', blockScroll, { passive: false });
    const paintFrom = (ev, start) => {
      const r = canvas.getBoundingClientRect();
      engine.paintAt((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height, S.brush / 100, S.eraser, start);
    };
    // Labirinto: escolher entrada e saída com dois cliques (0 = não está
    // escolhendo, 1 = falta a entrada, 2 = falta a saída)
    let picking = 0;
    function setPicking(n) {
      picking = n;
      previewWrap.classList.toggle('il-picking', n > 0);
    }
    function pickPoint(e) {
      const p = figPoint(e).map((v, i) => clampTo(v - S.center[i], -4, 4));
      if (picking === 1) {
        S.mazeFrom = p;
        setPicking(2);
        return buildSidebar();
      }
      S.mazeTo = p;
      S.mazePick = true;
      S.mazePath = true;
      setPicking(0);
      update();
      buildSidebar();
      history.record();
    }
    const onDown = (e) => {
      if (e.button > 0) return;
      if (play) {
        e.preventDefault();
        dragging = true;
        try {
          previewWrap.setPointerCapture(e.pointerId);
        } catch {}
        document.activeElement?.blur?.(); // o teclado volta pro jogo
        play.drag(e);
        const pm = (ev) => play?.drag(ev);
        const pu = () => {
          dragging = false;
          for (const [n, f] of [['pointermove', pm], ['pointerup', pu], ['pointercancel', pu]]) previewWrap.removeEventListener(n, f);
        };
        for (const [n, f] of [['pointermove', pm], ['pointerup', pu], ['pointercancel', pu]]) previewWrap.addEventListener(n, f);
        return;
      }
      if (picking) {
        e.preventDefault();
        return pickPoint(e);
      }
      if (S.paintOn) {
        e.preventDefault();
        dragging = true;
        try {
          previewWrap.setPointerCapture(e.pointerId);
        } catch {}
        paintFrom(e, true);
        const pm = (ev) => paintFrom(ev, false);
        const pu = () => {
          dragging = false;
          engine?.endPaint();
          previewWrap.removeEventListener('pointermove', pm);
          previewWrap.removeEventListener('pointerup', pu);
          previewWrap.removeEventListener('pointercancel', pu);
          if (!engine) return;
          buildSidebar();
          history.record();
        };
        previewWrap.addEventListener('pointermove', pm);
        previewWrap.addEventListener('pointerup', pu);
        previewWrap.addEventListener('pointercancel', pu);
        return;
      }
      const touch = e.pointerType === 'touch';
      const sx = e.clientX;
      const sy = e.clientY;
      let timer = 0;
      const begin = (ev) => {
        dragging = true;
        previewWrap.classList.add('il-dragging');
        try {
          previewWrap.setPointerCapture(e.pointerId);
        } catch {}
        setCenterFrom(ev);
      };
      const move = (ev) => {
        if (dragging) return setCenterFrom(ev);
        // dedo andou antes do tempo: é rolagem, não arrasto
        if (touch && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) end();
      };
      const end = () => {
        clearTimeout(timer);
        const was = dragging;
        dragging = false;
        previewWrap.classList.remove('il-dragging');
        previewWrap.removeEventListener('pointermove', move);
        previewWrap.removeEventListener('pointerup', end);
        previewWrap.removeEventListener('pointercancel', end);
        if (was) buildSidebar();
      };
      previewWrap.addEventListener('pointermove', move);
      previewWrap.addEventListener('pointerup', end);
      previewWrap.addEventListener('pointercancel', end);
      if (touch) timer = setTimeout(() => begin(e), 280);
      else begin(e);
    };
    previewWrap.addEventListener('pointerdown', onDown);
    const onHover = (e) => {
      const r = canvas.getBoundingClientRect();
      if (S.kind === 'avesso' && S.avFlip === 'mouse') {
        const [x, y] = figPoint(e);
        engine.setPointer(x - S.center[0], y - S.center[1]);
      }
      if (dragging || !S.lookOn) return;
      const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, -(((e.clientY - r.top) / r.height) * 2 - 1)));
      S.look = [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
      engine.setLook(S.look[0], S.look[1]);
    };
    previewWrap.addEventListener('pointermove', onHover);
    // rodinha = zoom (o painel acompanha quando a rodinha para)
    let wheelT = 0;
    const onWheel = (e) => {
      e.preventDefault();
      if (play) return;
      // sem arredondar e sem teto: o zoom vai até onde a figura aguentar
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      S.zoom = Math.min(zoomTop(S.kind), clampZoom(S.zoom * Math.exp(-dy * 0.0015)));
      update();
      clearTimeout(wheelT);
      wheelT = setTimeout(buildSidebar, 250);
    };
    previewWrap.addEventListener('wheel', onWheel, { passive: false });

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
      history.record();
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      S.kind = fresh('ilusao', KINDS);
      S.density = 10 + Math.floor(Math.random() * 40);
      S.twist = Math.round(Math.random() * 100) / 100;
      S.wave = pick(['curve', 'zigzag']);
      S.checker = Math.random() < 0.5;
      S.repeat = Math.random() < 0.7 ? 1 : pick([2, 3]);
      S.colorMode = pick(['two', 'ink', 'ink', 'colors']);
      S.shapesOn = Math.random() < 0.8;
      S.seed = 1 + Math.floor(Math.random() * 996);
      S.shapeRhythm = pick(['row', 'row', 'alt', 'one']);
      S.shapeSize = pick([100, 100, 85, 70]);
      S.shapeTurn = Math.random() < 0.8;
      S.invert = Math.random() < 0.3;
      S.colorShift = Math.floor(Math.random() * 4);
      S.infCells = 3 + Math.floor(Math.random() * 4);
      S.infStep = pick([2, 2, 3, 1.5]);
      S.infTurn = Math.random() < 0.5 ? 0 : pick([8, 15, 25]);
      S.moireMix = pick(['rings', 'lines']);
      S.arms = pick([2, 2, 3, 4]);
      S.cubeFlip = pick(['wave', 'wave', 'all', 'checker', 'still']);
      S.mortar = pick([15, 30, 45]);
      S.diskQ = pick([5, 5, 6, 7]);
      S.trail = Math.random() < 0.7 ? 0 : pick([30, 50, 70]);
      S.hidden = Math.floor(Math.random() * 4);
      S.diskP = pick([4, 4, 3, 6]);
      S.diskQ = diskMinQ(S.diskP) + Math.floor(Math.random() * 3);
      S.trailMode = pick(['time', 'zoom', 'turn']);
      S.slices = Math.random() < 0.8 ? 0 : pick([30, 60]);
      S.sliceN = pick([8, 12, 20]);
      S.sliceMix = pick(['steps', 'mess']);
      S.misreg = Math.random() < 0.8 ? 0 : pick([20, 40]);
      S.steps = 6 + Math.floor(Math.random() * 4);
      S.avFlip = pick(['noise', 'noise', 'rings', 'lines', 'alt']);
      S.avFreq = pick([30, 60, 80, 100]);
      S.avSplit = pick([0, 1, 1, 2]);
      S.avFaces = Math.random() < 0.3;
      S.avColor = pick(['row', 'cube', 'one']);
      S.avEdge = Math.random() < 0.7 ? 0 : pick([20, 40]);
      S.warp = Math.random() < 0.8 ? 0 : pick([20, 40, 70]);
      S.mazeShape = pick(MAZE_SHAPES);
      S.mazeSeed = 1 + Math.floor(Math.random() * 996);
      S.mazeFill = Math.random() < 0.7 ? 'sides' : 'waves';
      S.mazePath = Math.random() < 0.85;
      S.mazePick = false;
      setPicking(0);
      // de vez em quando, uma segunda figura entra junto
      rollFinish(S, 0.22);
      S.mixOn = Math.random() < 0.18;
      S.mixWay = pick(['invert', 'halves', 'checker', 'shape']);
      S.mixKind = pick(KINDS.filter((x) => x !== S.kind && x !== 'stereo'));
      S.mixDensity = 10 + 2 * Math.floor(Math.random() * 15);
      S.mixN = pick({ invert: [2], halves: [2, 2, 3, 6], checker: [2, 3, 4, 6], shape: [1, 1, 2, 3] }[S.mixWay]);
      S.mixAngle = pick([0, 45, 90, 135]);
      S.mixShape = 1 + Math.floor(Math.random() * 6);
      S.zoom = 100;
      S.look = Math.random() < 0.5 ? [0, 0] : [Math.round((Math.random() - 0.5) * 120) / 100, Math.round((Math.random() - 0.5) * 120) / 100];
      S.reverse = Math.random() < 0.3;
      S.center = Math.random() < 0.6 ? [0, 0] : [Math.round((Math.random() - 0.5) * 60) / 100, Math.round((Math.random() - 0.5) * 60) / 100];
      if (Math.random() < 0.4) applyTheme(freshTheme(themes), themes);
      presetSel = '';
      update();
      buildSidebar();
      history.record();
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
    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      // tema e formato
      const themeSelect = createPatternTheme({
        themes,
        onChange: () => {
          update();
          buildSidebar();
        },
      });
      destroyers.push(themeSelect.destroy);
      // formato: o mesmo seletor visual das outras abas
      const formatPicker = createFrameTilePicker({
        options: [fillOption(stage, previewWrap), ...FORMATS].map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format,
        onChange: (v) => {
          S.format = v;
          playAspect = 0;
          layout();
          if (play) playAspect = canvas.width / canvas.height;
          update();
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [formatPicker.el], { id: 'format' }));
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));

      const pane = document.createElement('div');
      pane.className = 'ob-pane';

      // figura
      // pelo que se vê na figura: uma caixa por grupo
      const GROUPS = FIG_GROUPS;
      const ROWS = GROUPS.flatMap(([g, ...rows]) => rows.map((row, i) => ({ row, label: i === 0 ? tl(g) : '' })));
      const figEls = ROWS.map(({ row, label }) => {
        const el = createSegmented({
          label,
          tiles: true,
          options: row.map((k) => ({ value: k, label: tl('k_' + k), renderIcon: () => figIcon(k) })),
          value: S.kind,
          onChange: (v) => {
            S.kind = v;
            presetSel = ''; // outra figura já não é o preset
            S.twist = twistStart(v);
            setPicking(0);
            update();
            buildSidebar();
          },
        }).el;
        if (!label) el.classList.add('il-row2');
        return el;
      });
      figEls.push(hint(tl('h_' + S.kind)));
      pane.appendChild(createSection(tl('figure'), figEls, { id: 'il-figure' }));

      // misturar: uma segunda figura junto com a primeira
      const mixEls = [
        createToggleSwitch({
          label: tl('mixOn'),
          value: S.mixOn,
          onChange: (v) => {
            S.mixOn = v;
            // a mesma figura duas vezes não mostra nada: começa com outra
            if (v && S.mixKind === S.kind) S.mixKind = S.kind === 'tunnel' ? 'maze' : 'tunnel';
            update();
            buildSidebar();
          },
        }).el,
      ];
      if (S.mixOn) {
        const figSelect = (key, none) =>
          createSelect({
            label: tl(key),
            options: [...(none ? [{ value: 'none', label: tl('mixNone') }] : []), ...['maze', ...KINDS.filter((k) => k !== 'maze')].map((k) => ({ value: k, label: tl('k_' + k) }))],
            value: S[key],
            onChange: (v) => {
              S[key] = v;
              update();
              buildSidebar();
            },
          }).el;
        const wayRow = (row, label) => {
          const el = createSegmented({
            label,
            options: row.map((k) => ({ value: k, label: tl('mw_' + k) })),
            value: S.mixWay,
            onChange: (v) => {
              S.mixWay = v;
              S.mixN = MIX_N[v];
              // revezar é movimento: parado, não apareceria
              if (v === 'turns') S.motion = true;
              update();
              buildSidebar();
            },
          }).el;
          if (!label) el.classList.add('il-row2');
          return el;
        };
        mixEls.push(figSelect('mixKind'));
        const second = [S.mixKind, ...(S.mixWay === 'turns' ? [S.mixKind3, S.mixKind4] : [])];
        if (S.mixWay === 'turns') {
          mixEls.push(figSelect('mixKind3', true));
          if (S.mixKind3 !== 'none') mixEls.push(figSelect('mixKind4', true));
        }
        mixEls.push(wayRow(['invert', 'halves', 'checker'], tl('mixWay')), wayRow(['shape', 'turns'], ''), hint(tl('mh_' + S.mixWay)));
        // Disco, Infinito e outras não têm esse número
        if (second.some((k) => k !== 'none' && !['disk', 'stairs', 'infinite', 'droste'].includes(k)))
          mixEls.push(createStepper({ label: tl('mixDensity'), min: 6, max: 64, step: 2, value: S.mixDensity, onChange: (v) => ((S.mixDensity = v), update()) }).el);
        if (S.mixWay !== 'invert')
          mixEls.push(createStepper({ label: tl('mn_' + S.mixWay), min: S.mixWay === 'shape' || S.mixWay === 'turns' ? 1 : 2, max: 12, step: 1, value: S.mixN, onChange: (v) => ((S.mixN = v), update()) }).el);
        if (S.mixWay === 'halves')
          mixEls.push(createDial({ label: tl('mixAngle'), min: 0, max: 180, step: 5, value: S.mixAngle, def: DEFAULT_STATE.mixAngle, onChange: (v) => ((S.mixAngle = v), update()) }).el);
        if (S.mixWay === 'shape') {
          const nS = Math.max(1, Math.min(16, (patternState.shapesAllowed || []).length));
          mixEls.push(createStepper({ label: tl('mixShape'), min: 1, max: nS, step: 1, value: Math.min(S.mixShape, nS), onChange: (v) => ((S.mixShape = v), update()) }).el);
        }
      }
      pane.appendChild(createSection(tl('mix'), mixEls, { id: 'il-mix', lead: true }));

      // formas (as opções só aparecem com elas ligadas; a Deriva não usa)
      if (!['drift', 'moire', 'truchet', 'bloom', 'well', 'fans', 'weave', 'burst'].includes(S.kind)) {
        const shEls = [
          createToggleSwitch({ label: tl('shapesOn'), value: S.shapesOn, onChange: (v) => ((S.shapesOn = v), update(), buildSidebar()) }).el,
        ];
        if (S.shapesOn) {
          const shuffle = createButton({ label: tl('reshuffle'), onClick: () => ((S.seed = 1 + Math.floor(Math.random() * 996)), update()) });
          shEls.push(
            createPatternShapes({ onChange: () => update() }),
            shuffle.el,
            seg('shapeRhythm', ['row', 'alt', 'one'].map((k) => ({ value: k, label: tl('r_' + k) })), { label: 'rhythm' }),
            createSlider({ label: tl('shapeSize'), min: 40, max: 100, step: 5, value: S.shapeSize, def: DEFAULT_STATE.shapeSize, formatValue: (v) => `${v}%`, onChange: (v) => ((S.shapeSize = v), update()) }).el,
            createToggleSwitch({ label: tl('shapeTurn'), value: S.shapeTurn, onChange: (v) => ((S.shapeTurn = v), update()) }).el,
            createToggleSwitch({ label: tl('invert'), value: S.invert, onChange: (v) => ((S.invert = v), update()) }).el,
            hint(tl('shapesHint'))
          );
        }
        pane.appendChild(createSection(tl('shapes'), shEls, { id: 'shapes' }));
      }

      // desenho
      const drawEls = [];
      const STRIPED = ['tunnel', 'spiral', 'wave', 'squares'];
      if (S.kind === 'disk' || S.kind === 'stairs') {
        // sem densidade: o disco já tem todos os tamanhos; a escada, os degraus
      } else if (S.kind === 'infinite' || S.kind === 'droste') {
        if (S.kind === 'droste')
          drawEls.push(createStepper({ label: tl('arms'), min: 1, max: 4, step: 1, value: S.arms, onChange: (v) => ((S.arms = v), update()) }).el);
        drawEls.push(
          createStepper({ label: tl('infCells'), min: 2, max: 10, step: 1, value: S.infCells, onChange: (v) => ((S.infCells = v), update()) }).el,
          seg('infStep', [{ value: 2, label: '½' }, { value: 3, label: '⅓' }, { value: 1.5, label: '⅔' }]),
          createDial({ label: tl('infTurn'), min: 0, max: 45, step: 1, value: S.infTurn, def: DEFAULT_STATE.infTurn, onChange: (v) => ((S.infTurn = v), update()) }).el,
          hint(tl('infHint'))
        );
      } else {
        if (S.kind === 'moire')
          drawEls.push(seg('moireMix', [{ value: 'rings', label: tl('m_rings') }, { value: 'lines', label: tl('m_lines') }], { rebuild: true }));
        // só os valores que mudam a imagem; o número mostrado é o que se vê
        const pal = illusionPalette();
        const N = Math.min(8, buildSequence(pal, S.colorMode).length) || 2;
        const cN = Math.min(4, themeColors(pal).length) || 2;
        const q = S.colorMode === 'colors' ? (cN % 2 ? 2 * cN : cN) : 2;
        const vals = [];
        let last;
        for (let d = 6; d <= 64; d += 2) {
          const c = countFor(S.kind, S.shapesOn, d, N, q);
          if (c === null) {
            const k = LEAST[S.kind]?.(d) ?? d;
            if (k === last) vals.at(-1).d = d;
            else vals.push({ d, c: d });
            last = k;
          }
          else if (c !== last) vals.push({ d, c }), (last = c);
        }
        // o número mostrado é o do que está na tela, mesmo com a densidade entre dois passos
        const keyOf = (d) => String(countFor(S.kind, S.shapesOn, d, N, q) ?? LEAST[S.kind]?.(d) ?? d);
        let idx = vals.findLastIndex((v) => keyOf(v.d) === keyOf(S.density));
        if (idx < 0) idx = vals.findIndex((v) => v.d >= S.density);
        if (idx < 0) idx = vals.length - 1;
        const counted = countFor(S.kind, S.shapesOn, 24, N, q) !== null;
        drawEls.push(
          createStepper({
            label: tl(S.kind === 'maze' ? 'mazeCells' : S.kind === 'fraser' ? 'rings' : S.kind === 'stereo' ? 'stripes' : (STRIPED.includes(S.kind) && !S.shapesOn) || S.kind === 'moire' || (S.kind === 'bend' && !S.shapesOn) ? 'density' : 'cells'),
            min: 0,
            max: vals.length - 1,
            step: 1,
            value: idx,
            formatValue: (i) => String(counted ? vals[i].c : vals[i].d),
            onChange: (i) => ((S.density = vals[i].d), update()),
          }).el
        );
      }
      if (['tunnel', 'spiral', 'wave', 'squares', 'kaleido', 'moire', 'swirl'].includes(S.kind) && !(S.kind === 'tunnel' && !S.checker && !S.shapesOn))
        drawEls.push(
          createSlider({ label: tl(S.kind !== 'moire' ? 'twist' : S.moireMix === 'lines' ? 'angle' : 'spread'), min: 0, max: TWIST_IS_TWIST.has(S.kind) ? 400 : 100, step: 1, soft: true, def: Math.round(twistStart(S.kind) * 100), value: Math.round(S.twist * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((S.twist = v / 100), update()) }).el
        );
      if (S.kind === 'cubes') {
        drawEls.push(seg('cubeFlip', ['wave', 'all', 'checker', 'still'].map((k) => ({ value: k, label: tl('f_' + k) })), { rebuild: true }));
        if (S.cubeFlip === 'wave')
          drawEls.push(createSlider({ label: tl('waveWidth'), min: 0, max: 100, step: 1, value: Math.round(S.twist * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((S.twist = v / 100), update()) }).el);
      }
      if (S.kind === 'maze') {
        const redraw = (o) => {
          Object.assign(S, o);
          update();
          buildSidebar();
        };
        drawEls.unshift(
          seg('mazeShape', MAZE_SHAPES.map((k) => ({ value: k, label: tl('ms_' + k) })), { rebuild: true }),
          createButton({ label: tl('mazeNew'), onClick: () => redraw({ mazeSeed: 1 + Math.floor(Math.random() * 996), mazePick: false }) }).el,
          createButton({ label: tl(play ? 'playStop' : 'mazePlay'), variant: 'primary', onClick: () => (play ? (stopPlay(), update(), buildSidebar()) : startPlay()) }).el,
          ...(play ? [hint(tl('playHint')), createButton({ label: tl('playAgain'), onClick: () => play?.restart() }).el] : [])
        );
        drawEls.push(
          createSlider({ label: tl('mazeWall'), min: 0, max: 100, step: 5, value: S.mortar, def: DEFAULT_STATE.mortar, formatValue: (v) => `${v}%`, onChange: (v) => ((S.mortar = v), update()) }).el,
          seg('mazeFill', ['sides', 'waves'].map((k) => ({ value: k, label: tl('mf_' + k) }))),
          ...(play ? [] : [toggle('mazePath')])
        );
        if (!play) {
        if (picking) drawEls.push(hint(tl('mazePick' + picking)), createButton({ label: tl('mazeCancel'), onClick: () => (setPicking(0), update(), buildSidebar()) }).el);
        else drawEls.push(createButton({ label: tl('mazePickBtn'), onClick: () => (setPicking(1), update(), buildSidebar()) }).el);
        if (S.mazePick && !picking) drawEls.push(createButton({ label: tl('mazePickOff'), onClick: () => redraw({ mazePick: false }) }).el);
        }
      }
      const pct = (key, label, step = 1) =>
        createSlider({ label: tl(label), min: 0, max: 100, step, value: key === 'twist' ? Math.round(S.twist * 100) : S[key], formatValue: (v) => `${v}%`, onChange: (v) => ((S[key] = key === 'twist' ? v / 100 : v), update()) }).el;
      if (S.kind === 'disk') {
        const lo = diskMinQ(S.diskP || 4);
        if (S.diskQ < lo || S.diskQ > lo + 3) S.diskQ = lo;
        drawEls.push(
          seg('diskP', [3, 4, 6].map((n) => ({ value: n, label: tl('p_' + n) })), { rebuild: true }),
          createStepper({ label: tl(S.diskP === 4 ? 'diskQ' : 'diskQ2'), min: lo, max: lo + 3, step: 1, value: S.diskQ, onChange: (v) => ((S.diskQ = v), update()) }).el,
          pct('twist', 'diskMove')
        );
      }
      if (S.kind === 'avesso') {
        drawEls.push(seg('avFlip', ['noise', 'rings', 'lines', 'mouse', 'alt', 'still'].map((k) => ({ value: k, label: tl('av_' + k) })), { rebuild: true }));
        if (['noise', 'rings', 'lines', 'mouse'].includes(S.avFlip)) drawEls.push(pct('avFreq', 'avFreq', 5));
        if (S.avFlip === 'mouse') drawEls.push(hint(tl('avMouseHint')));
        drawEls.push(
          seg('avSplit', [0, 1, 2].map((n) => ({ value: n, label: tl('sp_' + n) }))),
          seg('avColor', ['row', 'cube', 'one'].map((k) => ({ value: k, label: tl('ac_' + k) }))),
          pct('avEdge', 'avEdge', 5)
        );
        if (S.shapesOn) drawEls.push(toggle('avFaces'));
      }
      if (S.kind === 'magnet') drawEls.push(pct('twist', 'pull'));
      if (S.kind === 'fraser') drawEls.push(pct('twist', 'ropeTilt'));
      const own = { bloom: ['openAmt', 'ringsIn'], well: ['depthAmt', 'lineW'], fans: ['threads', 'lineW'], weave: ['crumple', 'gapAmt'], floor: ['hills'], burst: ['uneven', 'gapAmt'] }[S.kind];
      if (own) drawEls.push(pct('twist', own[0]), ...(own[1] ? [pct('mortar', own[1], 5)] : []));
      if (S.kind === 'stairs') drawEls.push(createStepper({ label: tl('steps'), min: 6, max: 10, step: 1, value: S.steps, onChange: (v) => ((S.steps = v), update()) }).el);
      if (S.kind === 'bend') drawEls.push(pct('twist', 'bendAmt'));
      if (S.kind === 'stereo') {
        const n = Math.max(1, Math.min(16, (patternState.shapesAllowed || []).length));
        drawEls.push(pct('twist', 'relief'), createStepper({ label: tl('hidden'), min: 1, max: n, step: 1, value: Math.min(n, (S.hidden || 0) + 1), onChange: (v) => ((S.hidden = v - 1), update()) }).el);
      }
      if (S.kind === 'truchet') {
        drawEls.push(seg('cubeFlip', ['wave', 'all', 'checker', 'still'].map((k) => ({ value: k, label: tl('f_' + k) })), { rebuild: true }));
        if (S.cubeFlip === 'wave') drawEls.push(pct('twist', 'waveWidth'));
        drawEls.push(pct('mortar', 'lineW', 5));
      }
      if (S.kind === 'cafe')
        drawEls.push(
          createSlider({ label: tl('shift'), min: 0, max: 100, step: 1, value: Math.round(S.twist * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((S.twist = v / 100), update()) }).el,
          createSlider({ label: tl('mortar'), min: 0, max: 100, step: 5, value: S.mortar, def: DEFAULT_STATE.mortar, formatValue: (v) => `${v}%`, onChange: (v) => ((S.mortar = v), update()) }).el
        );
      if (S.kind === 'wave')
        drawEls.push(seg('wave', [{ value: 'curve', label: tl('curve') }, { value: 'zigzag', label: tl('zigzag') }], { label: 'waveShape' }));
      if (S.kind === 'tunnel' && !S.shapesOn)
        drawEls.push(
          createToggleSwitch({ label: tl('checker'), value: S.checker, onChange: (v) => ((S.checker = v), update(), buildSidebar()) }).el
        );
      if (S.kind !== 'stereo' && !play) drawEls.push(seg('repeat', [1, 2, 3, 4].map((n) => ({ value: n, label: n === 1 ? '1' : `${n}×${n}` }))));
      const center = createButton({
        label: tl('recenter'),
        onClick: () => {
          S.center = [0, 0];
          update();
        },
      });
      if (!play) drawEls.push(
        createSlider({ label: tl('zoom'), min: -120, max: ZOOM_END[S.kind] ?? 120, step: 1, value: Math.round(Math.log2(clampZoom(S.zoom || 100) / 100) * 20), def: 0, formatValue: (v) => fmtZoom(100 * 2 ** (v / 20)), onChange: (v) => ((S.zoom = clampZoom(100 * 2 ** (v / 20))), update()) }).el,
        hint(tl('zoomHint')),
        hint(tl('centerHint')),
        center.el
      );
      pane.appendChild(createSection(tl('drawing'), drawEls, { id: 'il-drawing' }));

      // olhar: o mouse inclina a imagem e dá profundidade
      const lookEls = [
        createToggleSwitch({
          label: tl('lookOn'),
          value: S.lookOn,
          onChange: (v) => {
            S.lookOn = v;
            // desligou: a imagem volta a olhar de frente
            if (!v) {
              S.look = [0, 0];
              engine?.setLook(0, 0);
            }
            buildSidebar();
          },
        }).el,
      ];
      // no Ímã o mouse puxa a grade: inclinar e profundidade não valem
      if (S.kind === 'magnet') lookEls.push(hint(tl('h_magnet')));
      else if (S.lookOn) lookEls.push(
        createSlider({ label: tl('tilt'), min: 0, max: 100, step: 5, value: S.tilt, def: DEFAULT_STATE.tilt, formatValue: (v) => `${v}%`, onChange: (v) => ((S.tilt = v), update()) }).el,
        createSlider({ label: tl('depth'), min: 0, max: 100, step: 5, value: S.depth, def: DEFAULT_STATE.depth, formatValue: (v) => `${v}%`, onChange: (v) => ((S.depth = v), update()) }).el,
        createButton({ label: tl('lookFront'), onClick: () => ((S.look = [0, 0]), engine.setLook(0, 0)) }).el,
        hint(tl('lookHint'))
      );
      pane.appendChild(createSection(tl('look'), lookEls, { id: 'il-look', lead: S.kind !== 'magnet' }));

      // efeitos: valem pra qualquer figura
      const some = (k, max, start, more) => switchOne('illusion:' + k, { label: tl(k), min: 0, max, unit: '%', def: 0, start }, () => S[k], (v) => {
        // rastro de tempo só existe com a figura andando: ligou, ela anda
        if (k === 'trail' && v > 0 && !S[k] && S.trailMode === 'time' && !S.motion) (S.motion = true), setTimeout(buildSidebar);
        S[k] = v;
      }, () => {
        update();
        // o que depende dele aparece e some junto, sem refazer o painel: puxando
        // até o zero, o slider sumia debaixo do dedo
        if (more) more.hidden = !(S[k] > 0);
      });
      const under = (...els) => {
        const box = document.createElement('div');
        box.className = 'is-kid ob-stack';
        box.append(...els);
        return box;
      };
      const trailKids = under(seg('trailMode', ['time', 'zoom', 'turn'].map((k) => ({ value: k, label: tl('tm_' + k) }))));
      const sliceKids = under(
          createStepper({ label: tl('sliceN'), min: 2, max: 48, step: 2, value: S.sliceN, onChange: (v) => ((S.sliceN = v), update()) }).el,
          seg('sliceMix', ['steps', 'mess'].map((k) => ({ value: k, label: tl('sm_' + k) })), { label: 'sliceMix' })
        );
      trailKids.hidden = !(S.trail > 0);
      sliceKids.hidden = !(S.slices > 0);
      const fxEls = [some('trail', 100, 40, trailKids), trailKids, some('slices', 100, 50, sliceKids), sliceKids];
      fxEls.push(some('warp', 600, 120), some('misreg', 500, 120), hint(tl('fxHint')));
      pane.appendChild(createSection(tl('effects'), fxEls, { id: 'il-fx', collapsed: !(S.trail || S.slices || S.misreg || S.warp) }));
      pane.appendChild(createFinishSection({ state: S, update, rebuild: buildSidebar, svg: false, always: true, moves: () => S.motion }));

      // texto: um título por cima, recortado ou com a figura dentro
      const textArea = document.createElement('textarea');
      textArea.className = 'control-textarea';
      textArea.rows = 2;
      textArea.placeholder = tl('textPh');
      textArea.value = S.text;
      textArea.setAttribute('aria-label', tl('textInput'));
      textArea.addEventListener('input', () => {
        const had = !!S.text.trim();
        S.text = textArea.value;
        fillText.canAlign?.();
        update();
        // os ajustes entram sem refazer o painel: o teclado do celular fica aberto
        if (had !== !!S.text.trim()) fillText();
      });
      const textLabel = document.createElement('label');
      textLabel.className = 'control-label';
      textLabel.textContent = tl('textInput');
      const textMore = document.createElement('div');
      textMore.className = 'mo-mix';
      const fillText = () => {
        textMore.replaceChildren();
        if (!S.text.trim()) return;
        const textEls = [];
        textEls.push(seg('textOp', ['inside', 'cut', 'over', 'invert'].map((k) => ({ value: k, label: tl('to_' + k) })), { rebuild: true }));
        if (S.textOp === 'over' || S.textOp === 'inside') {
          const tpal = illusionPalette();
          const tcols = [tpal.ramp[0] || '#f1eec0', ...themeColors(tpal)];
          const firstOf = (c) => tcols.findIndex((x) => x.toLowerCase() === c.toLowerCase());
          S.textColor = firstOf(tcols[Math.min(tcols.length - 1, S.textColor || 0)]);
          textEls.push(seg('textColor', tcols.map((c, i) => ({ value: i, label: i === 0 ? tl('tc_light') : tl('tc_n') + ' ' + i })).filter((o) => firstOf(tcols[o.value]) === o.value)));
        }
        const align = seg('textAlign', ['left', 'center', 'right'].map((k) => ({ value: k, label: tl('ta_' + k) })));
        // uma linha na largura toda: os três lados dão no mesmo
        const canAlign = () => (align.hidden = S.textSize >= 100 && !S.text.trim().includes('\n'));
        canAlign();
        textEls.push(
          createSlider({ label: tl('textSize'), min: 30, max: 100, step: 5, value: S.textSize, def: DEFAULT_STATE.textSize, formatValue: (v) => `${v}%`, onChange: (v) => ((S.textSize = v), canAlign(), update()) }).el,
          seg('textPos', ['top', 'middle', 'bottom'].map((k) => ({ value: k, label: tl('tp_' + k) }))),
          align,
          hint(tl('textHint'))
        );
        textMore.append(...textEls);
        fillText.canAlign = canAlign;
      };
      fillText();
      pane.appendChild(createSection(tl('textSec'), [textLabel, textArea, textMore], { id: 'il-text', collapsed: !S.text.trim() }));

      // moldura: recorte numa forma grande, margem e grade fina
      const nShapes = Math.max(1, Math.min(16, (patternState.shapesAllowed || []).length));
      const frameEls = [
        createStepper({ label: tl('cut'), min: 0, max: nShapes, step: 1, value: Math.min(S.cut, nShapes), formatValue: (v) => (v === 0 ? tl('cutNone') : tl('cutShape') + ' ' + v), onChange: (v) => ((S.cut = v), update(), (v > 0) !== frameEls.cutOn && buildSidebar()) }).el,
      ];
      frameEls.cutOn = S.cut > 0;
      if (S.cut > 0)
        frameEls.push(
          createSlider({ label: tl('cutSize'), min: 40, max: 130, step: 5, value: S.cutSize, def: DEFAULT_STATE.cutSize, formatValue: (v) => `${v}%`, onChange: (v) => ((S.cutSize = v), update()) }).el,
          toggle('cutInvert'),
          hint(tl('frameHint'))
        );
      frameEls.push(
        createSlider({ label: tl('margin'), min: 0, max: 20, step: 1, value: S.margin, def: DEFAULT_STATE.margin, formatValue: (v) => `${v}%`, onChange: (v) => ((S.margin = v), update()) }).el,
        seg('grid', [0, 2, 3, 4, 6].map((n) => ({ value: n, label: n === 0 ? tl('gridNone') : `${n}×${n}` })))
      );
      pane.appendChild(createSection(tl('frame'), frameEls, { id: 'il-frame', collapsed: !(S.cut || S.margin || S.grid) }));

      // pincel: pintar por cima da figura, como num pôster
      const paintEls = [createToggleSwitch({ label: tl('paintOn'), value: S.paintOn, onChange: (v) => ((S.paintOn = v), buildSidebar()) }).el];
      // o que o pincel faz só aparece com ele ligado ou com algo pintado
      if (S.paintOn) paintEls.push(seg('paintOp', ['invert', 'swap', 'bg'].map((k) => ({ value: k, label: tl('po_' + k) }))));
      if (S.paintOn)
        paintEls.push(
          createSlider({ label: tl('brush'), min: 1, max: 20, step: 1, value: S.brush, def: DEFAULT_STATE.brush, formatValue: (v) => `${v}`, onChange: (v) => (S.brush = v) }).el,
          createToggleSwitch({ label: tl('eraser'), value: S.eraser, onChange: (v) => (S.eraser = v) }).el
        );
      if (S.paintOn) paintEls.push(createButton({ label: tl('clearPaint'), onClick: () => (engine.clearPaint(), update(), buildSidebar(), history.record()) }).el);
      paintEls.push(hint(tl('paintHint')));
      if (S.kind === 'avesso') paintEls.push(hint(tl('paintHintAv')));
      pane.appendChild(createSection(tl('paint'), paintEls, { id: 'il-paint', lead: true }));

      // cores
      const colEls = [];
      if (S.kind === 'drift') colEls.push(hint(tl('driftColors')));
      else {
        colEls.push(seg('colorMode', [{ value: 'two', label: tl('c_two') }, { value: 'ink', label: tl('c_ink') }, { value: 'colors', label: tl('c_colors') }], { rebuild: true }));
        // nestas, as duas cores têm lugar fixo
        if (S.colorMode !== 'two' || !FIXED_TWO.includes(S.kind)) colEls.push(createButton({ label: tl('colorShift'), onClick: () => ((S.colorShift = ((S.colorShift || 0) + 1) % 12), update()) }).el);
      }
      colEls.unshift(...createPatternColors({ onChange: () => update(), onRebuild: () => buildSidebar() }));
      pane.appendChild(createSection(tl('colors'), colEls, { id: 'colors' }));
      pane.appendChild(createPatternHarmonySection({ onChange: () => update(), onRebuild: () => buildSidebar(), id: 'harmony' }));

      // movimento
      pane.appendChild(
        createSection(
          tl('motionOn'),
          [
            createToggleSwitch({ label: tl('motionOn'), value: S.motion, onChange: (v) => ((S.motion = v), update(), buildSidebar()) }).el,
            ...(S.motion
              ? [
                  createSlider({ label: tl('speed'), min: 25, max: 400, step: 5, value: S.speed, def: 100, unit: '%', formatValue: (v) => `${v}%`, onChange: (v) => ((S.speed = v), update()) }).el,
                  toggle('reverse'),
                ]
              : []),
          ],
          { id: 'il-motion', lead: true }
        )
      );
      // o Labirinto e a troca de figuras têm a própria volta; as outras duram o que a pessoa pedir
      const secs = () => loopSeconds({ ...S, speed: S.speed / 100 });
      const free = S.kind !== 'maze' && !(S.mixOn && (S.mixWay === 'turns' || S.mixKind === 'maze'));
      exportSec = createExportSection({ ratio, video: true, toTexture: exportBlob, clear: true, seconds: secs, length: free ? createStepper({ label: tl('vidSecs'), min: 2, max: 30, step: 1, value: S.vidSecs, formatValue: (v) => `${v} s`, onChange: (v) => ((S.vidSecs = v), history.record(), exportSec.refresh?.()) }).el : null });
      pane.appendChild(exportSec.el);
      // jogando, o labirinto é limpo: o que não aparece nele sai do painel até o fim do jogo
      if (play) for (const id of ['il-mix', 'shapes', 'il-look', 'il-fx', 'finish', 'il-text', 'il-frame', 'il-paint']) pane.querySelector(`[data-section-id="${id}"]`)?.remove();
      sidebar.appendChild(pane);

      // dock: presets e exportar
      const lang = getLang();
      const presetOpts = [
        { value: 'default', label: tl('presetDefault') },
        ...FIG_GROUPS.flatMap(([g], i) => PRESETS.filter((p) => figGroup(p.state.kind || 'tunnel') === i).map((p) => ({ value: p.id, label: words(p.name), group: tl(g) }))),
        ...mine.map((p, i) => ({ value: 's:' + i, label: p.name, pic: p.pic, group: tl('presetMine') })),
      ];
      const shownPreset = (presetOpts.some((o) => o.value === presetSel) ? presetSel : '');
      if (!shownPreset) presetOpts.unshift({ value: '', label: tl('presetCustom') });
      const presetSelect = createPresetPicker({
        id: 'illusion',
        label: tl('presetPick'),
        options: presetOpts,
        value: shownPreset,
        onChange: (v) => {
          if (!v) return;
          history.record();
          presetSel = v;
          const keepFormat = S.format;
          Object.assign(S, structuredClone(DEFAULT_STATE), { format: keepFormat });
          if (v.startsWith('s:')) applySnap(mine[Number(v.slice(2))]);
          const p = PRESETS.find((x) => x.id === v);
          if (p) {
            // os presets foram feitos com a torção no meio
            Object.assign(S, { twist: 0.5 }, structuredClone(p.state));
            if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
          }
          // o preset pode trazer outro formato: o quadro acompanha
          layout();
          update();
          buildSidebar();
        },
      });
      const recBtn = createButton({
        label: tl('record'),
        variant: 'primary',
        // um loop de 6 s que emenda (o fim funde com o começo) e baixa sozinho
        onClick: () => {
          if (engine.isRecording()) return;
          lendMotion();
          engine.recordLoop(
            loopSeconds({ ...S, speed: S.speed / 100 }),
            (res) => {
              if (engine) giveMotionBack();
              paintRec();
              if (!res?.blob?.size) return showToast(tl('recFail'), { kind: 'error' });
              downloadBlob(res.blob, `${fileName(t('tabIllusion'), tl('k_' + S.kind))}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
            },
            videoSize(ratio())
          );
          paintRec();
        },
      });
      recEl = recBtn.el;
      paintRec();
      const pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      pngEl = pngBtn.el;
      const luckyBtn = createButton({ label: tl('lucky'), onClick: lucky });
      const saveBtn = createButton({
        label: tl('savePreset'),
        onClick: () => {
          // depois de apagar um do meio, o número seguinte pode já ter dono
          let n = mine.length + 1;
          const nameOf = () => `${tl('myPreset')} ${n}`;
          while (mine.some((p) => p.name === nameOf())) n++;
          const next = [...mine, { name: nameOf(), ...snap(), pic: thumbNow() }];
          if (!storeMine(next)) return showToast(tl('presetFail'), { kind: 'error' });
          mine = next;
          presetSel = 's:' + (mine.length - 1);
          buildSidebar();
          showToast(tl('presetSaved'), { kind: 'success' });
        },
      });
      let delBtn = null;
      if (presetSel.startsWith('s:')) {
        delBtn = createButton({
          label: tl('deletePreset'),
          onClick: () => {
            mine = mine.filter((_, i) => 's:' + i !== presetSel);
            storeMine(mine);
            presetSel = 'default';
            buildSidebar();
          },
        });
      }
      const varBtn = createButton({ label: tl('variations'), onClick: openVariations });
      const dock = createDock({ history, preset: presetSelect, savePreset: saveBtn, deletePreset: delBtn, lucky: luckyBtn, make: [varBtn], other: [createGifButton({ canvas: () => canvas, name: () => fileName(t('tabIllusion'), tl('k_' + S.kind)), seconds: () => loopSeconds({ ...S, speed: SPEEDS[S.speed] ?? 1 }), locked: () => engine.isRecording(), play: () => (lendMotion(), whenGifDone(giveMotionBack)) })], png: pngBtn, video: recBtn, studio: { still: exportBlob, canvas: () => canvas, seconds: () => loopSeconds({ ...S, speed: SPEEDS[S.speed] ?? 1 }), play: () => S.motion || ((S.motion = true), update(), buildSidebar()) } });
      history.refresh();
      sidebar.appendChild(dock);
      arrangePanel(sidebar, createSection);
      sidebar.scrollTop = scrollTop;
    }

    buildSidebar();
    layout();
    update();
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
      playOpen.textContent = tl('mazePlay');
      buildSidebar();
      update();
    });
    cleanup = [
      offGlLoss,
      () => closeVariations?.(true),
      () => (clearTimeout(wheelT), cancelAnimationFrame(resizeRaf), cancelAnimationFrame(firstRaf)),
      offKeys,
      () => lent && (S.motion = false), // fechou a aba no meio da gravação
      () => history.destroy(),
      () => window.removeEventListener('resize', onResize),
      () => document.removeEventListener('fullscreenchange', onResize),
      offStage,
      offLang,
      () => destroyers.forEach((d) => d()),
      () => previewWrap.removeEventListener('pointerdown', onDown),
      () => previewWrap.removeEventListener('pointermove', onHover),
      () => previewWrap.removeEventListener('wheel', onWheel),
      () => previewWrap.removeEventListener('touchmove', blockScroll),
    ];
    // atalho pra testes/automação
    window.__kataIllusion = { state: S, engine, update, buildSidebar, layout, history };
  },

  unmount() {
    quitPlay?.();
    cleanup.forEach((f) => f?.());
    cleanup = [];
    // o atalho segurava a aba inteira (DOM e imagens) depois de sair dela
    if (engine && window.__kataIllusion?.engine === engine) delete window.__kataIllusion;
    engine?.dispose();
    engine = null;
  },
};

