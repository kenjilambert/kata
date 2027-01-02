// Aba "Objeto": pôster 3D. Cubo/torre de ladrilhos com controle por face,
// formas prontas e .obj importado, com a rampa de cor, os ícones do Azulejo,
// fragmentação, twist, espelho e grão. Ver engine.js pro desenho.
import { fresh, freshTheme } from '../../core/shuffle.js';
import { arrangePanel } from '../../ui/steps.js';
import { lastPhoto, lastPhotoId, rememberPhoto } from '../../core/lastPhoto.js';
import { FINISH_ZERO, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { createStageView, viewWord } from '../../ui/stageView.js';
import { createOrbit } from '../../ui/controls/orbit.js';
import { createDial } from '../../ui/controls/dial.js';
import { createPad } from '../../ui/controls/pad.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { showGlFail, watchGlLoss } from '../../ui/glFail.js';
import { t, getLang, onLangChange, forTouch, words } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createPresetPicker } from '../../ui/presetPicker.js';
import { thumbNow } from '../../ui/history.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { optional } from '../../ui/optional.js';
import { createButton, flashExportSuccess, setButtonLabel } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createColorSwatches } from '../../ui/controls/colorSwatches.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { patternState, fileName, themeInFile, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { hexToHsl, hslToHex, generateHarmoniousPalette } from '../../core/color.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { downloadBlob } from '../../core/export.js';
import { randomSeed, createRng } from '../../core/seed.js';
import { showToast } from '../../ui/toast.js';
import { createObjectEngine, ICON_SHAPES, FACE_KEYS, FINISHES, MIN_N, MAX_N, surfaceCount } from './engine.js';
import { IMPOSSIBLE_KINDS } from './impossible.js';
import { paletteFromPattern } from './palettes.js';
import { createPatternColors, createPatternHarmonySection, createPatternTheme } from '../../ui/patternEditors.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage } from '../../core/saveImage.js';
import { createGifButton } from '../../ui/gifButton.js';
import { createClearVideo } from '../../ui/clearVideo.js';
import { createDock } from '../../ui/dock.js';
import { getPngSize, videoSize } from '../../core/exportSize.js';
import { wallTextN } from './wall.js';
import { createSpan } from '../../ui/controls/span.js';
import { readScan } from '../../core/scanFile.js';
import { scanSource, scanSections, scanWord, isScanFile, scanStart, scanPicker } from './scanPanel.js';
import { canScanRoom, scanRoom } from './roomCam.js';
import { scanGlb } from './scanOut.js';
import { canScanLive, scanLive } from './live.js';
import { growSections, growWord } from './growPanel.js';
import { GROW_TOURS } from './growPlan.js';
import { inkSections, inkWord, inkIcon } from './inkPanel.js';
import { FIGURES } from './figurePlan.js';
import { INK_ZERO, INK_KINDS, MARK_LAYOUTS, MARK_DRAWS, HATCH_SHAPES, FIG_MARKS, FIG_COLORS, PIPE_JOINTS, PIPE_LOOKS, PIPE_ENDS, toursOf, canTravel, isInk } from './inkState.js';
import { takePendingImage } from '../../core/gallery.js';
import { photos, setPhoto, clearPhoto, hasPhotos, sourceFor, cropRect } from './photo.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { BUILTIN_PRESETS, snapshot, applyPreset, migrateState, loadSaved, storeSaved, presetFromHash, HASH_KEY } from './presets.js';

// textos só desta aba (pt/en) — ficam aqui pra não inchar o i18n global
import { presetsIn } from '../../ui/presetGroups.js';
import { macWords } from '../../core/keys.js';
// categorias da lista de presets
const PRESET_GROUPS = [
  { pt: 'Objetos', en: 'Objects', ids: 'totem egg column staircase many-ring cube-sign' },
  { pt: 'Estrutura', en: 'Structure', ids: 'grow-inside grow-climb grow-circuit grow-walls grow-plan grow-bloom' },
  { pt: 'Símbolos', en: 'Symbols', ids: 'marks-split marks-wave marks-shapes marks-mixed marks-drops marks-zoom' },
  { pt: 'Hachuras', en: 'Hatching', ids: 'hatch-paper hatch-depth hatch-bars hatch-dots' },
  { pt: 'Figuras', en: 'Figures', ids: 'fig-rose fig-sea fig-run fig-bug fig-planet' },
  { pt: 'Canos', en: 'Pipes', ids: 'pipes-2000 pipes-dither pipes-square pipes-inside' },
  { pt: 'Scan 3D', en: '3D scan', ids: 'scan-points scan-dither scan-blocks scan-stamps scan-tiles scan-slices scan-dust' },
  { pt: 'Desmontado', en: 'Taken apart', ids: 'apart fans cube-wall vertigo' },
  { pt: 'Com imagem', en: 'With an image', ids: 'picture-puzzle shape-cat mural' },
  { pt: 'Gráfico', en: 'Graphic', ids: 'cutout ink-echo shape-screen flat-poster floor-mirror xray-glow' },
];
const L = {
  pt: {
    photoOn: 'Foto no cubo', photoMode: 'Como entra', pm_whole: 'Inteira', pm_shapes: 'Em formas', photoSides: 'Nos lados', ps_same: 'A mesma', ps_each: 'Uma por lado', photoSend: 'Enviar foto', photoLast: 'Usar a foto que você já abriu', photoSwap: 'Trocar foto', photoSendSide: 'Enviar foto deste lado', photoClear: 'Tirar foto', photoClearSide: 'Tirar a foto deste lado', photoArt: 'Outra imagem do Kata', photoZoom: 'Zoom', photoX: 'Posição X', photoY: 'Posição Y', photoHint: 'Também dá pra colar (Ctrl+V) ou soltar a imagem. A foto fica só nesta página aberta: não vai no link nem na galeria.', photoLost: 'Esta peça usava uma foto que não veio junto. Envie ou cole a foto de novo; por enquanto entra uma imagem do Kata.', photoEachHint: 'Toque num lado do cubo aberto pra pôr a foto dele, ou envie várias de uma vez.', photoWholeHint: 'Cada adesivo leva o seu pedaço: embaralhar bagunça a foto, resolver remonta.', photoShapesHint: 'Cada adesivo vira uma forma nas cores do tema. Mais cubinhos na largura, mais detalhe.', photoFail: 'Não consegui abrir essa imagem',
    wallN: 'Cubos na largura', wallView: 'Vista', wv_front: 'De frente', wv_iso: 'Isométrica', wallFill: 'Encher o quadro', wallOrder: 'Como se mexem', wo_together: 'Juntos', wo_wave: 'Em onda', wo_shuffle: 'Aleatório', pic_text: 'Texto', wallText: 'O que a parede escreve', wallTextHint: 'Cada ponto da letra é um adesivo. Texto maior pede mais cubos.', pic_photo: 'Foto', wallHint: 'Cada cubo embaralha e se resolve de verdade. Resolvidos, os cubos juntos formam a imagem.',
    handScramble: 'Embaralhar', handTimeHint: 'O tempo começa no primeiro giro.', tmTurns: 'giros', tmTurn: 'giro', tmBest: 'Melhor', tmDone: 'Resolvido', tmRecord: 'Novo recorde',
    themeHint: "Muda as cores do objeto e do fundo juntos.", blockObject: "Objeto", tabObj: "Objeto", tabBg: "Fundo", themeFormat: "Tema e formato", bgNone: "Sem fundo", bgNoneHint: "Transparente: o PNG sai só com o objeto, pra usar em cima de outra coisa.", finish2: "Acabamento da imagem", blockObjectSub: "o cubo e tudo que está nele", blockBg: "Fundo", blockBgSub: "o que fica atrás do objeto", blockImage: "Imagem", blockImageSub: "vale pros dois juntos", form: "Forma", sil_cube: "Cubo", sil_round: "Almofada", sil_ball: "Bolinhas", puzzle: "Quebra-cabeça", pz_cube: "Cubo", pz_skewb: "Skewb", pz_pyramid: "Pirâmide", pz_impossible: "Impossível", voidCube: "Vazado (sem os centros)", impVariant: "Figura", imp_triangle: "Triângulo", imp_bars: "Trapézio", imp_hexagon: "Hexágono", imp_star: "Estrela", imp_stairs: "Escada", imp_cube: "Cubo", impWalk: "Peças andando", impSize: "Tamanho", motionOn: "Em movimento", assembled: "Resolvido", pause: "Pausar", resume: "Continuar", handOn: "Girar com o mouse", handHint: "Arraste uma camada pra girar. Ou aponte com o mouse e use as setas do teclado (Ctrl+Z desfaz).", handHintPz: "Pegue perto de uma ponta e arraste: a metade dela gira (na pirâmide, bem na ponta gira só a ponta). Ou aponte e use as setas (Ctrl+Z desfaz).", handUndo: "Desfazer", handSolve: "Resolver", skewbHint: "Gira pelos cantos: cada giro leva meio cubo, 4 cantos e 3 centros.", pyraHint: "Gira pelos vértices: só a ponta ou a camada inteira.", impHint: "Figura impossível: só existe deste ângulo. Girar sozinho roda a imagem em volta do meio, sem quebrar a ilusão. Menos no cubo, as peças podem dar a volta sem fim.", shellHint: "As camadas giram de verdade: no cilindro e na cápsula, girar de lado muda a forma, como nos de verdade.", sil_sphere: "Esfera", sil_cylinder: "Cilindro", sil_capsule: "Cápsula", silhouette: "Silhueta", cubeN: "Largura (cubinhos)", cubeH: "Altura (cubinhos)", sameAsCube: "cubo", towerHint: "Torre: nos lados só cabe meia volta, como nas torres de verdade.", importHint: "Um modelo seu vira objeto vestido de ícones (não gira como o cubo).", editingAll: "Editando todos os lados. Toque num lado do cubo aberto pra editar só ele.", editingOne: 'Editando só o lado selecionado.', editAll: "Editar todos os lados", of: "de", mixed: "Misturado", ofSticker: "do adesivo", icons: "Ícones", objColors: "Cores do objeto", stickers: "Adesivos e peças", gapOn: "Separar adesivos", perSec: "giros/s", turnPartialDeg: "Camada girando (parada)", apart: "Soltar peças", cubie: "cubinho", cubies: "cubinhos", bgColorLabel: "Cor do fundo", perRow: "por linha", slow: "Devagar", medium: "Médio", fast: "Rápido", bgSection: "Fundo", bgShapes: "Formas do fundo", grainOn: "Grão", grainAmount: "Quantidade de grão", rubikAlgo: "Padrão dos giros", turnSpeed: "Velocidade", bgCells: "Formas", bgScale: "Tamanho das manchas", bgSpeed: "Velocidade", core: "Cubinhos de dentro", pz_mosaic: "Parede", mosaicN: "Cubos por lado", mosaicPic: "Imagem", pic_one: "Uma forma", pic_pattern: "Padrão", mosaicShape: "Trocar a forma", mosaicHint: "Uma parede de cubinhos: as frentes juntas formam a imagem, com as formas e as cores do tema. Cada cubo embaralha e se resolve numa onda que sai do meio.", fractal: "Cubo dentro de cubo", fractalN: "Cada peça", fractalHint: "Cada peça vira um cubinho que também gira. Em cubo grande, as peças ficam 2×2 pra não pesar.", xray: "Raio X", xrayHint: "Só as arestas de todas as peças, até as de dentro, com o cubo apagado por baixo.", spring: "Mola", springAmount: "Quanto sai", push: "Empurrar com o mouse", pushHint: "Passe o mouse no objeto (no celular, arraste o dedo): as peças perto dele saem e voltam como mola.", impReveal: "Mostrar o truque", impRevealHint: "Sai do ângulo certo e volta: dá pra ver que a figura não fecha.", effects: "Efeitos", outlineOn: "Contorno", outlineW: "Espessura", outlineColor: "Cor do contorno", outlineDouble: "Contorno duplo", oc_ink: "Escura", oc_c0: "Cor 1", oc_c1: "Cor 2", oc_c2: "Cor 3", echoOn: "Eco", echoN: "Cópias", echoShift: "Deslocamento", echoLag: "Atraso", lag_short: "Curto", lag_long: "Longo", echoHint: "Cópias de instantes antes, cada uma numa cor do tema. Parado, vira uma pilha fora de registro.", dotOn: "Halftone de formas", dotCells: "Formas por linha", dotMode: "Pintar por", dm_color: "Cor", dm_size: "Luz", dotMix: "Variar formas", dotHint: "O objeto refeito com as formas do Kata bem pequenas, só nas cores do tema.", reflectOn: "Reflexo no chão", reflectAmt: "Força", reflectStripes: "Em listras", reflectTint: "Reflexo", rt_real: "Cores reais", rt_color: "Uma cor", flatOn: "Chapado", flatMode: "Pintar por", fm_color: "Cor", fm_light: "Luz", flatLine: "Linha entre as cores", flatLineW: "Espessura da linha", flatHint: "O objeto em áreas lisas, só com as cores do tema, como um cartaz em serigrafia.", many: "Vários objetos", manyN: "Quantos", manyLayout: "Arranjo", ml_grid: 'Grid', ml_ring: "Anel", ml_row: "Fila", manySpread: "Defasagem", manyHint: "O mesmo objeto repetido, cada um girado um pouco mais que o outro.", camMove: "Câmera andando", cm_journey: "Viagem", cm_none: "Parada", cm_vertigo: "Vertigem", cm_orbit: "Órbita", cm_dive: "Mergulho", cm_roll: "Rolar", camMoveHint: "Uma volta de 8 segundos: o vídeo emenda o fim no começo. Na Vertigem a lente abre e fecha e o objeto fica do mesmo tamanho.", burstOn: "Explodir ao clicar", burstHint: "Clique no objeto: as peças voam e voltam pro lugar.", cubesBg: "Cubos", bgCubes: "Cubos por linha", bgCubeShapes: "Formas nos cubos",
    shape: 'Objeto', cube: 'Cubo', tower: 'Torre', sphere: 'Esfera', torus: 'Torus', knot: 'Torus knot', capsule: 'Cápsula',
    cylinder: 'Cilindro', obj: 'Modelo importado', importObj: 'Importar .obj / .stl', modelUp: 'Eixo pra cima', height: 'Altura', faces: 'Faces', face: 'Face',
    all: 'Todas', right: 'Direita', left: 'Esquerda', top: 'Topo', bottom: 'Base', front: 'Frente', back: 'Trás',
    div: 'Quadrados por lado', icon: 'Ícone', none: 'Nenhum', random: 'Aleatório', iconOrient: 'Rotação do ícone',
    iconScale: 'Tamanho do ícone', iconDensity: 'Quantos têm ícone', iconCount: 'Adesivos com ícone (por lado)', iconStrength: 'Opacidade do ícone',
    grid: 'Grid', gap: 'Espaço entre quadrados', depth: 'Espessura', lines: 'Linhas',
    lineWeight: 'Peso da linha', density: 'Densidade do grid', twist: 'Twist',
    frag: 'Fragmentação', algorithm: 'Algoritmo', band: 'Faixa do gradiente', randomAlg: 'Aleatório', peel: 'Descascar',
    burst: 'Explosão', wave: 'Onda', swapCount: 'Quantos soltam', swapLift: 'Distância', swapSpin: 'Giro', jitter: 'Bagunça',
    holes: 'Deixar buraco', color: 'Cor', palette: 'Paleta', gradPos: 'Posição do gradiente', gradWidth: 'Largura do gradiente',
    dither: 'Dither', blocks: 'Cor em blocos', mix: 'Quadrados trocados', invert: 'Inverter', light: 'Sombra dos lados', ramp: 'Color ramp do objeto',
    bgTop: 'Fundo em cima', bgBottom: 'Fundo embaixo', ink: 'Tinta (linhas)', poster: 'Pôster', bgSplit: 'Corte do fundo',
    bgSoft: 'Suavidade do fundo', glow: 'Glow atrás', mirror: 'Espelhar o fundo', presetDefault: 'Padrão', presetCustom: 'Personalizado', presetEdited: 'editado', mNone: 'Sem', mH: 'Horizontal', mV: 'Vertical',
    mQuad: 'Quatro', mKaleido: 'Caleidoscópio', grain: 'Grão', caption: 'Legenda', camera: 'Câmera', orbitBall: 'Girar a câmera', camPlace: 'Lugar', camTip: 'Na imagem: arraste pra girar, rodinha dá zoom, Shift muda de lugar.', camTouch: 'Na imagem: um dedo gira, dois dão zoom e mudam de lugar.', framing: 'Enquadramento', az: 'Órbita', el: 'Altura da câmera',
    fov: 'FOV', zoom: 'Zoom', roll: 'Inclinar', offX: 'Posição X', offY: 'Posição Y', yaw: 'Girar o objeto',
    format: 'Formato', motion: 'Movimento', speed: 'Girar sozinho', breathe: 'Abrir e fechar', export: 'Exportar',
    png: 'PNG', record: 'Vídeo', stop: 'Parar', lucky: 'Sorte', presets: 'Presets', presetPick: 'Preset', presetChoose: 'Escolher…', presetBuiltin: 'Do Kata', presetMine: 'Meus', savePreset: 'Salvar preset', deletePreset: 'Apagar', presetSaved: 'Preset salvo neste navegador', presetFail: 'Não deu pra salvar neste navegador', pngFail: 'Não deu pra gerar a imagem', recFail: 'Não deu pra gravar o vídeo neste navegador', loopRec: 'Gravando uma volta: para sozinho no fim', loopHint: 'Vídeo em loop: na aba Animar, deixe ligado só um destes: Girar sozinho (30°/s ou mais), Embaralhar e desfazer ou Câmera andando. Em Fundo, desligue o Movimento do fundo. Assim o vídeo grava uma volta e para sozinho.', myPreset: 'Meu preset', presetLoaded: 'Preset aberto do link', linkBad: 'O link não tinha uma peça válida', seed: 'Seed',
    newSeed: 'Outra mistura', objFail: 'Não consegui ler esse arquivo', dropHint: 'Arraste um .obj ou .stl aqui',
    rubik: 'Cubo mágico', explode: 'Afastar cubinhos', bodyGap: 'Espaço entre cubinhos',
    moves: 'Giros das peças', checker: 'Xadrez', stripes: 'Faixas', spiral: 'Espiral', cross: 'Cruz',
    scramble: 'Quantos giros', turnPartial: 'Giro da próxima camada', turnAnim: 'Embaralhar e desfazer', _old_turnSpeed: 0,
    takeApart: 'Desmontar', liftAlgo: 'Quais saem', liftCount: 'Quantos cubinhos saem', liftSteps: 'Até quantos passos',
    faceColor: 'Cor do lado', auto: 'Automática', inkC: 'Tinta', bgC: 'Fundo', stickerMode: 'Cor dos adesivos',
    byFace: 'Uma cor por lado', byRamp: 'Gradiente do tema', bg: 'Fundo', bgMode: 'Fundo', solid: 'Liso',
    field: 'Campo do Gradiente', bgTurb: 'Turbulência', bgFull: 'Formas coladas', bgColors: 'Cores do fundo', bgMono: 'Preto e branco', bgTheme: 'Cores do tema',
    bgFade: 'Apagar o fundo', bgInk: 'Cores do fundo', bgMotion: 'Movimento do fundo', bgMove: 'Fundo se mexendo',
    finish: 'Acabamento', fAuto: 'Automático', fSolid: 'Liso', fDots: 'Pontos', fStripes: 'Listras', fChecker: 'Xadrez', fPore: 'Poro',
    finishCells: 'Pontos por adesivo', sides: 'Lados', sideIcons: (n, m) => `Ícones em ${n} de ${m} lados`, netHint: 'Arraste um ícone pra um lado do cubo aberto (ou toque no ícone e depois no lado). Arrastar um lado pro outro troca os dois.', shuffleIcons: 'Embaralhar lados', emptySide: 'Vazio', inkAuto: 'Tinta automática', rubikCore: 'Cubinhos de dentro',
  },
  en: {
    photoOn: 'Photo on the cube', photoMode: 'How it goes on', pm_whole: 'Whole', pm_shapes: 'In shapes', photoSides: 'On the sides', ps_same: 'Same one', ps_each: 'One per side', photoSend: 'Upload photo', photoLast: 'Use the photo you just opened', photoSwap: 'Change photo', photoSendSide: 'Upload photo for this side', photoClear: 'Remove photo', photoClearSide: "Remove this side's photo", photoArt: 'Another Kata picture', photoZoom: 'Zoom', photoX: 'Position X', photoY: 'Position Y', photoHint: 'You can also paste (Ctrl+V) or drop the image. The photo stays only on this open page: it is not saved in the link or the gallery.', photoLost: "This piece used a photo that didn't come along. Upload or paste it again; a Kata picture is filling in for now.", photoEachHint: 'Tap a side of the unfolded cube to give it a photo, or upload several at once.', photoWholeHint: 'Each sticker carries its own piece: scrambling breaks the photo, solving rebuilds it.', photoShapesHint: 'Each sticker becomes a shape in the theme colors. More cubies across, more detail.', photoFail: "Couldn't open that image",
    wallN: 'Cubes across', wallView: 'View', wv_front: 'Front', wv_iso: 'Isometric', wallFill: 'Fill the frame', wallOrder: 'How they move', wo_together: 'Together', wo_wave: 'In a wave', wo_shuffle: 'Random', pic_text: 'Text', wallText: 'What the wall writes', wallTextHint: 'Every dot of a letter is one sticker. Longer text needs more cubes.', pic_photo: 'Photo', wallHint: 'Each cube really scrambles and solves itself. Solved, the cubes together form the picture.',
    handScramble: 'Scramble', handTimeHint: 'The clock starts on your first turn.', tmTurns: 'turns', tmTurn: 'turn', tmBest: 'Best', tmDone: 'Solved', tmRecord: 'New record',
    themeHint: "Changes the colors of the object and the background together.", blockObject: "Object", tabObj: "Object", tabBg: "Background", themeFormat: "Theme and format", bgNone: "None", bgNoneHint: "Transparent: the PNG comes out with only the object, to place over something else.", finish2: "Image finish", blockObjectSub: "the cube and everything on it", blockBg: "Background", blockBgSub: "what sits behind the object", blockImage: "Image", blockImageSub: "applies to both", form: "Shape", sil_cube: "Cube", sil_round: "Pillow", sil_ball: "Balls", puzzle: "Puzzle", pz_cube: "Cube", pz_skewb: "Skewb", pz_pyramid: "Pyramid", pz_impossible: "Impossible", voidCube: "Hollow (no centers)", impVariant: "Figure", imp_triangle: "Triangle", imp_bars: "Trapezoid", imp_hexagon: "Hexagon", imp_star: "Star", imp_stairs: "Stairs", imp_cube: "Cube", impWalk: "Pieces walking", impSize: "Size", motionOn: "Moving", assembled: "Solved", pause: "Pause", resume: "Resume", handOn: "Turn it yourself", handHint: "Drag a layer to turn it. Or point with the mouse and use the arrow keys (Ctrl+Z undoes).", handHintPz: "Grab near a corner and drag: its half turns (on the pyramid, right at the tip only the tip turns). Or point and use the arrow keys (Ctrl+Z undoes).", handUndo: "Undo", handSolve: "Solve", skewbHint: "Turns by the corners: each turn takes half the cube, 4 corners and 3 centers.", pyraHint: "Turns by the vertices: just the tip or the whole layer.", impHint: "Impossible figure: it only exists from this angle. Auto spin turns the picture around its middle without breaking the illusion. Except on the cube, the pieces can go around forever.", shellHint: "The layers really turn: on the cylinder and the capsule, a side turn changes the shape, like the real ones.", sil_sphere: "Sphere", sil_cylinder: "Cylinder", sil_capsule: "Capsule", silhouette: "Silhouette", cubeN: "Width (cubies)", cubeH: "Height (cubies)", sameAsCube: "cube", towerHint: "Tower: the sides only fit half turns, like real tower puzzles.", importHint: "Your own model, dressed in icons (it does not turn like the cube).", editingAll: "Editing every side. Tap a side of the unfolded cube to edit only that one.", editingOne: "Editing only the marked side.", editAll: "Edit every side", of: "of", mixed: "Mixed", ofSticker: "of sticker", icons: "Icons", objColors: "Object colors", stickers: "Stickers and pieces", gapOn: "Separate stickers", perSec: "turns/s", turnPartialDeg: "Layer turning (still)", apart: "Pull pieces out", cubie: "cubie", cubies: "cubies", bgColorLabel: "Background color", perRow: "per row", slow: "Slow", medium: "Medium", fast: "Fast", bgSection: "Background", bgShapes: "Background shapes", grainOn: "Grain", grainAmount: "Grain amount", rubikAlgo: "Turn pattern", turnSpeed: "Speed", bgCells: "Shapes", bgScale: "Blob size", bgSpeed: "Speed", core: "Inner cubies", pz_mosaic: "Wall", mosaicN: "Cubes per side", mosaicPic: "Picture", pic_one: "One shape", pic_pattern: "Pattern", mosaicShape: "Change the shape", mosaicHint: "A wall of small cubes: their fronts together make the picture, with the theme's shapes and colors. Each cube scrambles and solves in a wave from the middle.", fractal: "Cube inside cube", fractalN: "Each piece", fractalHint: "Each piece becomes a small cube that turns too. On a big cube the pieces are 2×2 so it stays light.", xray: "X-ray", xrayHint: "Only the edges of every piece, even the inside ones, with the cube faded underneath.", spring: "Spring", springAmount: "How far", push: "Push with the mouse", pushHint: "Move the mouse over the object (on a phone, drag your finger): the pieces near it pop out and spring back.", impReveal: "Show the trick", impRevealHint: "It leaves the right angle and comes back: you can see the figure does not close.", effects: "Effects", outlineOn: "Outline", outlineW: "Thickness", outlineColor: "Outline color", outlineDouble: "Double outline", oc_ink: "Dark", oc_c0: "Color 1", oc_c1: "Color 2", oc_c2: "Color 3", echoOn: "Echo", echoN: "Copies", echoShift: "Offset", echoLag: "Delay", lag_short: "Short", lag_long: "Long", echoHint: "Copies from moments before, each in a theme color. Still, it becomes an off-register stack.", dotOn: "Shape screen", dotCells: "Shapes per row", dotMode: "Paint by", dm_color: "Color", dm_size: "Light", dotMix: "Mix shapes", dotHint: "The object rebuilt with tiny Kata shapes, in theme colors only.", reflectOn: "Floor reflection", reflectAmt: "Strength", reflectStripes: "In stripes", reflectTint: "Reflection", rt_real: "Real colors", rt_color: "One color", flatOn: "Flat", flatMode: "Paint by", fm_color: "Color", fm_light: "Light", flatLine: "Line between colors", flatLineW: "Line thickness", flatHint: "The object in flat areas, only in theme colors, like a screen-printed poster.", many: "Several objects", manyN: "How many", manyLayout: "Layout", ml_grid: "Grid", ml_ring: "Ring", ml_row: "Row", manySpread: "Offset", manyHint: "The same object repeated, each one turned a little more than the last.", camMove: "Moving camera", cm_journey: "Tour", cm_none: "Still", cm_vertigo: "Vertigo", cm_orbit: "Orbit", cm_dive: "Dive", cm_roll: "Roll", camMoveHint: "One 8-second cycle: the video loops end to start. In Vertigo the lens opens and closes and the object keeps its size.", burstOn: "Explode on click", burstHint: "Click the object: the pieces fly out and come back.", cubesBg: "Cubes", bgCubes: "Cubes per row", bgCubeShapes: "Shapes on the cubes",
    shape: 'Object', cube: 'Cube', tower: 'Tower', sphere: 'Sphere', torus: 'Torus', knot: 'Torus knot', capsule: 'Capsule',
    cylinder: 'Cylinder', obj: 'Imported model', importObj: 'Import .obj / .stl', modelUp: 'Up axis', height: 'Height', faces: 'Faces', face: 'Face',
    all: 'All', right: 'Right', left: 'Left', top: 'Top', bottom: 'Bottom', front: 'Front', back: 'Back',
    div: 'Squares per side', icon: 'Icon', none: 'None', random: 'Random', iconOrient: 'Icon rotation',
    iconScale: 'Icon size', iconDensity: 'How many get an icon', iconCount: 'Stickers with an icon (per side)', iconStrength: 'Icon opacity',
    grid: 'Grid', gap: 'Gap', depth: 'Thickness', lines: 'Lines',
    lineWeight: 'Line weight', density: 'Grid density', twist: 'Twist',
    frag: 'Fragments', algorithm: 'Algorithm', band: 'Gradient band', randomAlg: 'Random', peel: 'Peel',
    burst: 'Burst', wave: 'Wave', swapCount: 'How many break off', swapLift: 'Distance', swapSpin: 'Spin', jitter: 'Jitter',
    holes: 'Leave holes', color: 'Color', palette: 'Palette', gradPos: 'Gradient position', gradWidth: 'Gradient width',
    dither: 'Dither', blocks: 'Blocky color', mix: 'Swapped squares', invert: 'Invert', light: 'Side shading', ramp: 'Object color ramp',
    bgTop: 'Background top', bgBottom: 'Background bottom', ink: 'Ink (lines)', poster: 'Poster', bgSplit: 'Background split',
    bgSoft: 'Background softness', glow: 'Glow behind', mirror: 'Mirror the background', presetDefault: 'Default', presetCustom: 'Custom', presetEdited: 'edited', mNone: 'None', mH: 'Horizontal', mV: 'Vertical',
    mQuad: 'Four-way', mKaleido: 'Kaleidoscope', grain: 'Grain', caption: 'Caption', camera: 'Camera', orbitBall: 'Turn the camera', camPlace: 'Place', camTip: 'On the image: drag to turn, scroll to zoom, Shift moves it.', camTouch: 'On the image: one finger turns, two zoom and move it.', framing: 'Framing', az: 'Orbit', el: 'Camera height',
    fov: 'FOV', zoom: 'Zoom', roll: 'Tilt', offX: 'Position X', offY: 'Position Y', yaw: 'Rotate the object',
    format: 'Format', motion: 'Motion', speed: 'Auto spin', breathe: 'Open and close', export: 'Export',
    png: 'PNG', record: 'Video', stop: 'Stop', lucky: 'Lucky', presets: 'Presets', presetPick: 'Preset', presetChoose: 'Choose…', presetBuiltin: 'From Kata', presetMine: 'Mine', savePreset: 'Save preset', deletePreset: 'Delete', presetSaved: 'Preset saved in this browser', presetFail: "Couldn't save in this browser", pngFail: "Couldn't make the image", recFail: "Couldn't record video in this browser", loopRec: 'Recording one cycle: it stops by itself', loopHint: 'Looping video: in the Motion tab, leave only one of these on: Auto spin (30°/s or more), Scramble and solve or Moving camera. Under Background, turn Background motion off. The video then records one cycle and stops by itself.', myPreset: 'My preset', presetLoaded: 'Preset opened from the link', linkBad: "The link didn't hold a valid piece", seed: 'Seed',
    newSeed: 'Another mix', objFail: "Couldn't read that file", dropHint: 'Drop an .obj or .stl here',
    rubik: 'Magic cube', explode: 'Spread the pieces apart', bodyGap: 'Gap between small cubes',
    moves: 'Piece turns', checker: 'Checker', stripes: 'Stripes', spiral: 'Spiral', cross: 'Cross',
    scramble: 'How many turns', turnPartial: 'Next layer turn', turnAnim: 'Scramble and solve', _old_turnSpeed: 0,
    takeApart: 'Take apart', liftAlgo: 'Which ones', liftCount: 'How many small cubes', liftSteps: 'Up to how many steps',
    faceColor: 'Side color', auto: 'Auto', inkC: 'Ink', bgC: 'Background', stickerMode: 'Sticker color',
    byFace: 'One color per side', byRamp: 'Theme gradient', bg: 'Background', bgMode: 'Background', solid: 'Solid',
    field: 'Gradient field', bgTurb: 'Turbulence', bgFull: 'Shapes touching', bgColors: 'Background colors', bgMono: 'Black and white', bgTheme: 'Theme colors',
    bgFade: 'Fade background', bgInk: 'Background colors', bgMotion: 'Background motion', bgMove: 'Moving background',
    finish: 'Finish', fAuto: 'Auto', fSolid: 'Solid', fDots: 'Dots', fStripes: 'Stripes', fChecker: 'Checker', fPore: 'Pores',
    finishCells: 'Dots per sticker', sides: 'Sides', sideIcons: (n, m) => `Icons on ${n} of ${m} sides`, netHint: 'Drag an icon onto a side of the unfolded cube (or tap the icon, then the side). Dragging one side onto another swaps them.', shuffleIcons: 'Shuffle sides', emptySide: 'Empty', inkAuto: 'Automatic ink', rubikCore: 'Inner cubies',
  },
};
macWords(L);
forTouch(L, {
  pt: { handOn: 'Girar com o dedo', photoHint: 'A foto fica só nesta página aberta: não vai no link nem na galeria.', handHint: 'Arraste uma camada pra girar.', handHintPz: 'Pegue perto de uma ponta e arraste: a metade dela gira. Na pirâmide, bem na ponta gira só a ponta.', push: 'Empurrar com o dedo', pushHint: 'Arraste o dedo no objeto: as peças perto dele saem e voltam como mola.' },
  en: { handOn: 'Turn it with your finger', photoHint: 'The photo stays only on this open page: it is not saved in the link or the gallery.', handHint: 'Drag a layer to turn it.', handHintPz: 'Grab near a corner and drag: its half turns. On the pyramid, right at the tip only the tip turns.', push: 'Push with your finger', pushHint: 'Drag your finger over the object: the pieces near it pop out and spring back.' },
});
const tl = (k) => words(L)[k] ?? k;

const FORMATS = [
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];

function defaultFace(div = 10, icon = 'none') {
  return { div, color: 'auto', finish: 'solid', icon, iconOrient: 'tl', iconScale: icon === 'none' ? 0.7 : 1, iconDensity: icon === 'none' ? 0.35 : 1 };
}

// padrão = cubo mágico clássico: cor colada em cor (sem vão, sem linha), e
// cada lado com UM ícone do Azulejo só dele, ocupando o lado inteiro
// (direita, esquerda, topo, base, frente, trás). Os pares opostos
// dividem a cor do tema e se diferenciam pelo ícone; como o ícone gira junto
// com o adesivo, o embaralhado mostra as formas viradas.
const DEFAULT_FACE_ICONS = ['diamond', 'disc', 'cross', 'hourglass', 'triangle', 'quarterCircle'];

// silhuetas do cubo mágico (engine.js SILHOUETTES) e velocidades do fundo
const SILHOUETTE_KEYS = ['cube', 'round', 'sphere', 'cylinder', 'capsule', 'ball'];
const PUZZLE_KEYS = ['cube', 'skewb', 'pyramid', 'impossible', 'mosaic'];
// silhuetas que cada quebra-cabeça aceita
const PUZZLE_SILS = { cube: SILHOUETTE_KEYS, skewb: ['cube', 'round', 'sphere'], pyramid: [], impossible: [], mosaic: [] };
const BG_SPEEDS = [
  { key: 'slow', value: 0.15 },
  { key: 'medium', value: 0.4 },
  { key: 'fast', value: 0.9 },
];
// melhor tempo à mão por tamanho, guardado no navegador
const BEST_KEY = 'kata-object-best';
function loadBest() {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
const fmtTime = (ms) => {
  const t10 = Math.floor(ms / 100);
  const m = Math.floor(t10 / 600);
  const s = Math.floor(t10 / 10) % 60;
  return `${m}:${String(s).padStart(2, '0')}.${t10 % 10}`;
};
const TURN_SPEEDS = [
  { key: 'slow', value: 0.8 },
  { key: 'medium', value: 1.5 },
  { key: 'fast', value: 3 },
];
const nearestTurn = (v) => TURN_SPEEDS.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)).key;
const nearestSpeed = (v) => BG_SPEEDS.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)).key;

// estado da aba (fica vivo entre trocas de aba)
export const objectState = {
  shape: 'rubik',
  cubeN: 3,
  // altura em cubinhos (bloco N×H×N; H = N é o cubo) e silhueta de fora
  cubeH: 3,
  silhouette: 'cube',
  // tipo de quebra-cabeça: cubo em camadas, Skewb, Pirâmide ou figura impossível
  puzzle: 'cube',
  voidCube: false,
  impVariant: 'triangle',
  impSize: 5,
  impWalk: true,
  impReveal: false,
  // mosaico de cubos
  mosaicN: 5,
  mosaicPic: 'one',
  mosaicText: 'KA TA',
  mosaicShape: 0,
  // parede de cubos: vista, encher o quadro e a ordem em que se mexem
  wallView: 'front',
  wallFill: false,
  wallOrder: 'wave',
  // foto no cubo e na parede. A foto em si mora em photo.js (só na memória):
  // aqui vai só se é da pessoa ('mine') ou uma imagem do Kata ('kata')
  photoOn: false,
  photoMode: 'whole',
  photoSides: 'same',
  photoSrc: 'kata',
  photoArt: 0,
  photoZoom: 1,
  photoX: 0,
  photoY: 0,
  // cubo dentro de cubo, raio X, mola e empurrar
  fractal: false,
  fractalN: 3,
  xray: false,
  spring: false,
  springAmount: 0.5,
  push: false,
  // efeitos de imagem (post.js): contorno, eco, retícula de formas, reflexo
  outlineOn: false,
  outlineW: 8,
  outlineColor: 'c0',
  outlineDouble: false,
  echoOn: false,
  echoN: 3,
  echoShift: 0.3,
  echoLag: 'short',
  dotOn: false,
  dotCells: 48,
  dotMode: 'color',
  dotMix: true,
  reflectOn: false,
  reflectAmt: 0.5,
  reflectStripes: false,
  reflectTint: 'real',
  flatOn: false,
  flatMode: 'color',
  flatLine: true,
  flatLineW: 3,
  manyN: 1,
  manyLayout: 'grid',
  manySpread: 40,
  camMove: 'none',
  burstOn: false,
  bgCubes: 10,
  bgCubeShapes: true,
  // os dois botões de cima: parar tudo / mostrar resolvido e inteiro
  motion: true,
  assembled: false,
  // mexer à mão: modo da sessão (Padrão e presets desligam; link não leva)
  handOn: false,
  explode: 0,
  bodyGap: 0,
  rubikAlgo: 'random',
  scramble: 14,
  turnPartial: 0,
  turnAnim: true,
  turnSpeed: 1.5,
  finishCells: 4,
  liftAlgo: 'random',
  stickerMode: 'face',
  modelUp: 'y',
  height: 1,
  faces: FACE_KEYS.map((_, i) => defaultFace(9, DEFAULT_FACE_ICONS[i])),
  faceSel: 'all',
  gapOn: false,
  gap: 0.08,
  depth: 0.15,
  core: true,
  showLines: false,
  lineWeight: 0.04,
  meshDensity: 7,
  twist: 0,
  algorithm: 'band',
  // soltar peças (desmontar) e separar adesivos: liga/desliga + quanto
  apart: false,
  swapCount: 4,
  swapLift: 1,
  swapSpin: 40,
  jitter: 0,
  holes: false,
  // cor vem do estado compartilhado do Kata (patternState: tema, cores,
  // fundo); `palette` é derivada dele a cada update. inkOverride = tinta
  // escolhida à mão (null = a cor mais escura do tema, automática)
  palette: null,
  inkOverride: null,
  gradPos: 0.5,
  gradWidth: 0.35,
  dither: 0.45,
  blocks: true,
  mix: 0,
  invert: false,
  light: 0.45,
  iconStrength: 1,
  bgMode: 'field',
  bgCells: 3,
  bgScale: 2,
  bgColors: 'mono',
  bgFull: true,
  bgTurb: 0.5,
  bgFade: 0,
  bgMove: true,
  bgSpeed: 0.15,
  mirror: 'none',
  grainOn: false,
  grain: 0.5,
  caption: false,
  az: 38,
  el: 28,
  fov: 30,
  zoom: 1.05,
  roll: 0,
  offX: 0,
  offY: 0,
  yaw: 0,
  speed: 6,
  breathe: false,
  format: 'fill',
  seed: 7,
  // scan 3D (scan.js): a sala de exemplo ou o arquivo da pessoa
  scanLook: 'points',
  scanColor: 'photo',
  scanShape: 'disc',
  scanN: 60,
  scanSize: 1,
  scanVary: 0.3,
  scanRes: 42,
  scanCell: 3,
  scanContrast: 1.1,
  scanDither: 0.6,
  scanLow: 0,
  scanHigh: 1,
  scanFront: false,
  scanSliceOn: false,
  scanSlices: 28,
  scanScatter: 0,
  scanWaveOn: false,
  scanWave: 0.4,
  scanSweep: false,
  scanPace: 1,
  // estrutura que cresce (grow.js)
  growN: 120,
  growTurn: 0.6,
  growTall: 0.55,
  growSpread: 0.45,
  growLine: 1,
  growTilesOn: true,
  growTiles: 0.5,
  growShape: 'random',
  growStyle: 'mix',
  growSize: 1,
  growBig: 24,
  growSheets: 6,
  growFog: 0.6,
  growCut: 0,
  growCycle: true,
  growPulse: true,
  growSpin: false,
  growDur: 24,
  growAt: 1,
  growTour: 'layers',
  ...INK_ZERO,
  ...FINISH_ZERO,
};

// o estado de quando a aba abre pela primeira vez: o preset "Padrão"
const DEFAULT_STATE = structuredClone(objectState);

let presetSel = 'default'; // o preset na tela, também quando a aba volta ('' = mexido)
let engine = null;
let cleanupLang = null;
let cleanupResize = null;
let cleanupCombos = null;
let cleanupHistory = null;

export const objectModule = {
  id: 'object',
  label: () => t('tabObject'),

  async mount(container) {
    // mesmos temas do Azulejo (core/themes.js, fetch em cache). Se o Objeto
    // for a primeira aba aberta, aplica o tema padrão como o Azulejo faria —
    // depois disso tema/cores/formas são os mesmos em todas as abas.
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    let destroyers = [];
    const root = document.createElement('div');
    root.className = 'mo-layout';
    const sidebar = document.createElement('div');
    sidebar.className = 'mo-controls vt-controls ob-controls';
    const stage = document.createElement('div');
    stage.className = 'mo-stage';
    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap ob-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    // tempo e giros do mexer à mão: por cima da imagem, fora do PNG e do vídeo
    const timerEl = document.createElement('div');
    timerEl.className = 'ob-timer';
    timerEl.hidden = true;
    previewWrap.appendChild(timerEl);
    let timerTick = 0;
    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    try {
      engine = createObjectEngine(canvas);
    } catch (err) {
      console.error(err);
      showGlFail(previewWrap, 'fail');
      return;
    }
    const offGlLoss = watchGlLoss(engine.glCanvas, previewWrap);
    // Voltar / Avançar e a faixa de versões: cada versão é o preset inteiro
    // (o mesmo do link), então volta tudo, tema e formas incluídos
    const history = createHistory({
      id: 'object',
      capture: () => snapshot(S, patternState),
      losesPhoto: () => S.photoSrc === 'mine' && (S.photoOn || S.mosaicPic === 'photo'),
      restore: (p) => {
        presetSel = '';
        const keepObj = S.shape === 'obj';
        // voltar versão não desliga o mexer à mão (ele não vai nas versões)
        const keepHand = S.handOn;
        Object.assign(S, structuredClone(DEFAULT_STATE));
        S.handOn = keepHand;
        S.inkOverride = null;
        applyPreset(p, S, patternState, { hasObj: engine.hasObj() });
        if (keepObj && engine.hasObj() && p.state?.shape === 'obj') S.shape = 'obj';
        update(true);
        layout();
        buildSidebar();
      },
      canvas: () => canvas,
      exportBlob: (long) => engine.exportPNG(long),
      actions: { lucky: () => lucky(), png: () => savePng(), pause: () => togglePause() },
      stage: () => previewWrap,
      // o link é lido aqui embaixo, antes do primeiro desenho; applyPreset
      // confere limites e opções
      readLink: false,
    });
    let offHistoryKeys = null;
    let offPaste = null;
    cleanupHistory = () => {
      offPaste?.();
      clearInterval(timerTick);
      offGlLoss();
      offHistoryKeys?.();
      history.destroy();
    };
    // mexer à mão: arrastar numa camada gira ela; apontar + setas também
    let handPickLast = null;
    const onHandDown = (e) => {
      if (!handActive() || e.button > 0) return;
      const pick = engine.handPick(e.clientX, e.clientY);
      if (!pick) return;
      // pegou o cubo: gira a camada, não a câmera (fora do cubo, a câmera segue)
      e.preventDefault();
      e.stopImmediatePropagation();
      handPickLast = pick;
      const sx = e.clientX;
      const sy = e.clientY;
      let done = false;
      try {
        previewWrap.setPointerCapture(e.pointerId);
      } catch {}
      const move = (ev) => {
        if (done) return;
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (Math.hypot(dx, dy) < 12) return;
        done = engine.handTurn(pick, dx, dy);
      };
      const up = () => {
        previewWrap.removeEventListener('pointermove', move);
        previewWrap.removeEventListener('pointerup', up);
        previewWrap.removeEventListener('pointercancel', up);
      };
      previewWrap.addEventListener('pointermove', move);
      previewWrap.addEventListener('pointerup', up);
      previewWrap.addEventListener('pointercancel', up);
    };
    const onHandHover = (e) => {
      if (!handActive() || e.buttons) return;
      const pick = engine.handPick(e.clientX, e.clientY);
      if (pick) handPickLast = pick;
      previewWrap.classList.toggle('ob-hand-over', !!pick);
    };
    const KEYDIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const onHandKey = (e) => {
      // (em tela cheia não existe offsetParent; retângulo existe)
      if (!handActive() || !previewWrap.getClientRects().length) return;
      // outro controle já usou a tecla (slider, seletor, passo, menu de modos):
      // todos eles dão preventDefault antes de chegar aqui na janela
      if (e.defaultPrevented) return;
      if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        engine.handUndo();
        return;
      }
      const d = KEYDIR[e.key];
      if (!d) return;
      e.preventDefault();
      const pick = handPickLast || engine.handCenter();
      engine.handTurn(pick, d[0] * 40, d[1] * 40);
    };
    previewWrap.addEventListener('pointerdown', onHandDown);
    previewWrap.addEventListener('pointermove', onHandHover);
    // empurrar com o mouse: onde ele está na imagem (-1 a 1)
    const onPushMove = (e) => {
      if (!S.push || (e.pointerType === 'touch' && !e.buttons)) return;
      const r = canvas.getBoundingClientRect();
      engine.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1), true);
    };
    previewWrap.addEventListener('pointermove', onPushMove);
    previewWrap.addEventListener('pointerleave', () => engine.setPointer(0, 0, false));
    previewWrap.addEventListener('pointerup', (e) => e.pointerType === 'touch' && engine.setPointer(0, 0, false));
    previewWrap.addEventListener('pointerdown', (e) => {
      if (S.push && e.pointerType === 'touch') onPushMove(e);
    });
    window.addEventListener('keydown', onHandKey);
    // depois do de cima: girando à mão, o Ctrl+Z desfaz o giro (que já marcou
    // a tecla como usada), não a versão; os outros atalhos seguem valendo
    offHistoryKeys = history.listenKeys();
    const S = objectState;
    migrateState(S);
    // o modelo importado mora no motor, que é refeito a cada vez que a aba
    // abre: sem ele, volta pro cubo (senão o palco ficava vazio)
    if (S.shape === 'obj' && !engine.hasObj()) S.shape = 'rubik';
    let savedPresets = loadSaved();
    let panelTab = 'object';
    // link com #object=…: abre esse resultado (uma vez; depois limpa o
    // endereço pra um recarregar não desfazer o que a pessoa mexeu)
    if (location.hash.startsWith(`#${HASH_KEY}=`)) {
      const ok = applyPreset(presetFromHash(), S, patternState, { hasObj: false });
      window.history.replaceState(null, '', location.pathname + location.search);
      queueMicrotask(() => (ok ? showToast(tl('presetLoaded')) : showToast(tl('linkBad'), { kind: 'error' })));
    }
    const sliders = {};
    let orbit = null;
    // peças do painel que mudam sem refazer ele
    let exportSec = null;
    let pngBtn = null;
    let recBtn = null;
    let pauseBtn = null;
    let bgBefore = null; // fundo e câmera de antes de desligar o Movimento
    // gravando: o formato fica o do começo até o vídeo fechar
    let recRatio = 0;
    let pngBusy = false;

    const isFull = () => document.fullscreenElement === previewWrap;
    function ratio() {
      // em tela cheia, o formato Tela é o da tela inteira
      if (S.format === FILL_VALUE && isFull()) return window.innerWidth / window.innerHeight;
      return (S.format === FILL_VALUE ? fillRatio(stage, previewWrap) : (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio);
    }

    function layout() {
      const r = recRatio || ratio();
      const full = isFull();
      fitPreview(stage, previewWrap, r);
      const cssW = full ? Math.min(window.innerWidth, window.innerHeight * r) : previewWrap.offsetWidth;
      // tela cheia: a moldura vira a tela toda; a imagem fica no meio, sem esticar
      Object.assign(canvas.style, full ? { position: 'absolute', inset: '0', margin: 'auto', width: `${cssW}px`, height: `${cssW / r}px` } : { position: '', inset: '', margin: '', width: '', height: '' });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(200, cssW) * dpr;
      engine.setSize(w, w / r);
      exportSec?.refresh();
    }

    // ---- exportar ----
    async function savePng() {
      if (pngBusy) return;
      pngBusy = true;
      try {
        const blob = await engine.exportPNG(getPngSize());
        if (!blob) throw new Error('sem imagem');
        await saveImage(blob, `${fileName(t('tabObject'), themeInFile())}.png`);
        if (pngBtn) flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        pngBusy = false;
      }
    }
    async function toggleVideo() {
      // clique duplo no Parar: espera o arquivo anterior fechar
      if (engine.isStopping()) return;
      if (engine.isRecording()) return finishVideo();
      recRatio = ratio();
      const period = engine.loopPeriod();
      if (!engine.startRecording({ dims: videoSize(recRatio), period, onEnd: finishVideo })) {
        recRatio = 0;
        showToast(tl('recFail'), { kind: 'error' });
        return;
      }
      if (period) showToast(tl('loopRec'));
      // quanto já gravou, no próprio botão de parar
      const eng = engine;
      const t0 = performance.now();
      const paint = () => {
        if (engine !== eng || !eng.isRecording()) return clearInterval(tick);
        setButtonLabel(recBtn.el, `${tl('stop')} ${Math.floor((performance.now() - t0) / 1000)} s`);
      };
      const tick = setInterval(paint, 250);
      paint();
    }
    // a volta da estrutura passa do tamanho do GIF: entra inteira, mais rápida
    function gifWhole() {
      const D = engine.loopPeriod();
      if (!(D > 8)) return null;
      const t0 = engine.getTime();
      const eng = engine;
      return (p) => {
        if (engine !== eng) throw Object.assign(new Error('saiu da aba'), { quiet: true });
        eng.renderAt(t0 + p * D);
        return canvas;
      };
    }
    // uma volta sem fundo, em PNGs. Parado, saem 4 segundos do mesmo jeito
    const clearSecs = () => engine.loopPeriod() || 4;
    async function recordClear() {
      const eng = engine;
      const was = S.bgMode;
      history.pause(); // trocar o fundo aqui não é mudança da pessoa
      S.bgMode = 'none';
      update(false);
      recRatio = ratio();
      try {
        return await new Promise((done, fail) => {
          const end = async () => {
            const res = await eng.stopRecording();
            engine !== eng ? done(null) : res?.blob.size ? done(res.blob) : fail(new Error('sem quadros'));
          };
          if (!eng.startRecording({ dims: videoSize(recRatio), period: clearSecs(), onEnd: end })) fail(new Error('não gravou'));
        });
      } finally {
        S.bgMode = was;
        if (engine === eng) {
          recRatio = 0;
          update(false);
          layout();
        }
        history.resume();
      }
    }
    async function finishVideo() {
      const eng = engine;
      const res = await eng.stopRecording();
      if (res?.blob.size) downloadBlob(res.blob, `${fileName(t('tabObject'))}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
      else if (res) showToast(tl('recFail'), { kind: 'error' });
      // trocou de aba enquanto o arquivo fechava: não há mais painel aqui
      if (engine !== eng) return;
      recRatio = 0;
      setButtonLabel(recBtn.el, tl('record'));
      layout();
    }
    // o mesmo do botão Pausar (que some parado ou à mão)
    function togglePause() {
      if (!pauseBtn) return;
      engine.setPaused(!engine.isPaused());
      paintPause();
    }
    function paintPause() {
      setButtonLabel(pauseBtn.el, tl(engine.isPaused() ? 'resume' : 'pause'));
      pauseBtn.el.classList.toggle('is-on', engine.isPaused());
    }

    // structural = refaz os ladrilhos; false = só uniforms/câmera/fundo
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    function syncPalette() {
      S.palette = paletteFromPattern(patternState, themeName());
      if (S.inkOverride) S.palette.ink = S.inkOverride;
    }
    // mexer à mão só no cubo de camadas
    const handActive = () => !!S.handOn && S.shape === 'rubik' && !['impossible', 'mosaic'].includes(S.puzzle || 'cube');
    let record = false;
    function paintTimer() {
      const tm = handActive() ? engine.handTimer() : null;
      const show = !!tm && tm.state !== 'off';
      timerEl.hidden = !show;
      const running = show && tm.state === 'run';
      if (running && !timerTick) timerTick = setInterval(paintTimer, 100);
      if (!running && timerTick) {
        clearInterval(timerTick);
        timerTick = 0;
      }
      if (!show) return;
      const done = tm.state === 'done';
      const best = loadBest()[tm.key];
      const parts = [
        ['ob-timer-clock', fmtTime(tm.ms)],
        ['ob-timer-turns', `${tm.turns} ${tl(tm.turns === 1 ? 'tmTurn' : 'tmTurns')}`],
      ];
      if (done && record) parts.push(['ob-timer-best', tl('tmRecord')]);
      else if (Number.isFinite(best)) parts.push(['ob-timer-best', `${tl('tmBest')} ${fmtTime(best)}`]);
      if (done) parts.unshift(['ob-timer-done', tl('tmDone')]);
      timerEl.classList.toggle('is-done', done);
      timerEl.replaceChildren(
        ...parts.map(([cls, text]) => {
          const el = document.createElement('span');
          el.className = cls;
          el.textContent = text;
          return el;
        })
      );
    }
    engine.onHand((what) => {
      if (what === 'reset') record = false;
      if (what === 'solved') {
        const tm = engine.handTimer();
        const best = loadBest();
        record = tm.fair && !(best[tm.key] <= tm.ms);
        if (record) {
          try {
            localStorage.setItem(BEST_KEY, JSON.stringify({ ...best, [tm.key]: Math.round(tm.ms) }));
          } catch {}
        }
      }
      // o motor avisa no meio do desenho: pinta depois dele
      queueMicrotask(() => engine && paintTimer());
    });
    function handScramble() {
      S.assembled = false;
      S.rubikAlgo = 'random';
      S.scramble = Math.max(20, S.scramble);
      S.seed = 1 + Math.floor(Math.random() * 999999);
      update(true);
      buildSidebar();
    }

    // ---- foto: enviar, colar ou soltar ----
    let carried = null;
    async function usePhotos(files) {
      const list = files.filter((f) => f.type.startsWith('image/')).slice(0, 6);
      if (!list.length) return;
      const eng = engine;
      const onWall = S.shape === 'rubik' && S.puzzle === 'mosaic';
      const sel = !onWall && S.photoSides === 'each' && S.faceSel !== 'all' ? FACE_KEYS.indexOf(S.faceSel) : -1;
      try {
        const imgs = [];
        for (const f of list) {
          const { url, img } = await loadImageAsset(f);
          imgs.push(img);
          URL.revokeObjectURL(url);
        }
        if (engine !== eng) return; // trocou de aba enquanto abria
        if (list[0] !== carried) rememberPhoto(list[0]);
        if (onWall) S.mosaicPic = 'photo';
        else {
          S.shape = 'rubik';
          if ((S.puzzle || 'cube') !== 'cube') S.puzzle = 'cube';
          S.photoOn = true;
        }
        if (sel >= 0) setPhoto(imgs[0], sel);
        else if (imgs.length > 1 && !onWall) {
          S.photoSides = 'each';
          // os três lados que mais aparecem primeiro
          [4, 0, 2, 1, 5, 3].slice(0, imgs.length).forEach((fi, i) => setPhoto(imgs[i], fi));
          setPhoto(imgs[0]);
        } else setPhoto(imgs[0]);
        S.photoSrc = 'mine';
        Object.assign(S, { photoZoom: 1, photoX: 0, photoY: 0 });
        update(true);
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('photoFail'), { kind: 'error' });
      }
    }
    offPaste = listenForPaste(window, { onImage: (file) => usePhotos([file]) });
    // cada ponto da letra é um adesivo: texto comprido pede mais cubos
    function fitWallText() {
      S.mosaicN = Math.max(S.mosaicN, wallTextN(S.mosaicText, S.wallFill ? ratio() : 1));
    }
    // os controles da foto (os mesmos no cubo e na parede)
    function photoControls(wall) {
      const mine = S.photoSrc === 'mine' && hasPhotos();
      const fi = !wall && S.photoSides === 'each' && S.faceSel !== 'all' ? FACE_KEYS.indexOf(S.faceSel) : -1;
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = !wall && S.photoSides === 'each' && fi < 0;
      input.hidden = true;
      input.className = 'ob-photo-file';
      input.addEventListener('change', () => {
        const files = [...(input.files || [])];
        input.value = '';
        usePhotos(files);
      });
      const els = [];
      if (S.photoSrc === 'mine' && !mine) els.push(hint(tl('photoLost')));
      els.push(
        createButton({ label: tl(fi >= 0 ? 'photoSendSide' : mine ? 'photoSwap' : 'photoSend'), variant: 'primary', onClick: () => input.click() }).el,
        input
      );
      // a foto que ela já abriu em outra aba, num clique
      if (!mine && lastPhotoId())
        els.push(
          createButton({
            label: tl('photoLast'),
            onClick: async () => {
              carried = await lastPhoto();
              if (carried) usePhotos([carried]);
            },
          }).el
        );
      if (mine) {
        const side = fi >= 0 && photos.sides[fi];
        if (fi < 0 || side)
          els.push(
            createButton({
              label: tl(side ? 'photoClearSide' : 'photoClear'),
              onClick: () => {
                clearPhoto(side ? fi : null);
                if (!hasPhotos()) S.photoSrc = 'kata';
                update(true);
                buildSidebar();
              },
            }).el
          );
      } else
        els.push(
          createButton({
            label: tl('photoArt'),
            onClick: () => {
              S.photoArt = (S.photoArt || 0) + 1;
              S.photoSrc = 'kata';
              update(true);
              buildSidebar();
            },
          }).el
        );
      els.push(hint(tl('photoHint')));
      els.push(
        seg('photoMode', [
          { value: 'whole', label: tl('pm_whole') },
          { value: 'shapes', label: tl('pm_shapes') },
        ], {
          after: (v) => {
            // em formas, com 3×3 pontos não dá pra ver a foto
            if (v === 'shapes' && !wall && S.cubeN < 8 && S.cubeH === S.cubeN) {
              S.cubeN = S.cubeH = 10;
              update(true);
            }
            buildSidebar();
          },
        }),
        hint(tl(S.photoMode === 'shapes' ? 'photoShapesHint' : 'photoWholeHint'))
      );
      // mover só aparece quando sobra foto pra mover naquela direção
      const src = sourceFor(S, wall ? null : Math.max(0, fi >= 0 ? fi : 4));
      const aspect = wall ? (S.wallFill ? ratio() : 1) : S.cubeN / S.cubeH;
      const mx = slider('photoX', -100, 100, 1, { fmt: pct, scale: 100 });
      const my = slider('photoY', -100, 100, 1, { fmt: pct, scale: 100 });
      const paintMove = () => {
        const r = cropRect(src.width / src.height, aspect, S.photoZoom);
        mx.hidden = r.w > 0.995;
        my.hidden = r.h > 0.995;
      };
      const zoom = createSlider({
        label: tl('photoZoom'),
        min: 100,
        max: 400,
        step: 1,
        value: Math.round(S.photoZoom * 100),
        def: 100,
        formatValue: (v) => `${(v / 100).toFixed(1)}×`,
        onChange: (v) => {
          S.photoZoom = v / 100;
          paintMove();
          update(true);
        },
      });
      paintMove();
      els.push(zoom.el, mx, my);
      return els;
    }

    let paintView = () => {}; // o selo de zoom em cima da imagem
    function update(structural = true) {
      syncPalette();
      paintView();
      // empurrar no celular: o dedo não rola a página em cima do objeto
      previewWrap.style.touchAction = S.push ? 'none' : '';
      const iconPool = patternState.shapesAllowed || [];
      engine.setOptions(
        {
          ...S,
          swapCount: S.apart ? S.swapCount : 0,
          gap: S.gapOn ? S.gap : 0,
          grain: S.grainOn ? S.grain : 0,
          // montado: resolvido e inteiro (nada solto, nada afastado)
          ...(S.assembled ? { scramble: 0, swapCount: 0, explode: 0, turnPartial: 0, turnAnim: false } : {}),
          // parado: nada se mexe no objeto e nenhuma camada fica torta
          // (o fundo segue o dele). Mexendo à mão, idem: quem gira é a pessoa
          ...(S.motion === false || handActive() ? { turnAnim: false, speed: 0, breathe: false, turnPartial: 0 } : {}),
          // à mão a mola e a câmera param: a caixa de pegar tem que bater com o desenho
          ...(handActive() ? { spring: false, camMove: 'none' } : {}),
          handOn: handActive(),
          iconPool,
          growLimit: isTouch() ? 6000 : 14000,
          inkLight: isTouch(),
          bgShapes: iconPool,
        },
        { structural }
      );
      resultTitle.textContent = `${t('tabObject')}, ${themeName()}`;
      history.recordSoon();
      paintTimer();
      previewWrap.classList.toggle('ob-transparent', S.bgMode === 'none');
    }
    // mexer em tema/cor/forma compartilhados = virar "Personalizado"
    function customized() {
      patternState.themeKey = 'custom';
      patternState.invertColors = false;
      patternState.blackIcon = false;
    }

    // prévia de uma forma do Azulejo (mesmo desenho do catálogo de lá)
    function shapeIcon(key, size = 22) {
      const span = document.createElement('span');
      span.className = 'ob-shape-icon';
      if (key === 'none' || !SHAPES[key]) {
        span.textContent = key === 'random' ? '?' : '–';
        return span;
      }
      span.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${SHAPES[key].draw(size, 'currentColor', 'tl')}</svg>`;
      return span;
    }
    function iconOptions() {
      return [
        { value: 'none', label: tl('none'), renderIcon: () => shapeIcon('none') },
        { value: 'random', label: tl('random'), renderIcon: () => shapeIcon('random') },
        ...ICON_SHAPES.map((k) => ({ value: k, label: t(`shape_${k}`) || k, renderIcon: () => shapeIcon(k) })),
      ];
    }
    function setFaceIcon(i, icon) {
      const was = S.faces[i].icon;
      const f = { ...S.faces[i], icon };
      // de "nenhum" pra um ícone: o ícone entra cobrindo o lado inteiro
      if ((was === 'none' || !was) && icon !== 'none') Object.assign(f, { iconScale: 1, iconDensity: 1 });
      S.faces[i] = f;
    }
    // ---- lados: os ícones escolhidos e onde cada um fica ----
    // Os ícones "escolhidos" são simplesmente os que estão nos lados (sem
    // estado à parte): ligar um ícone põe ele num lado vazio ou repetido;
    // desligar devolve esses lados pros outros escolhidos (ou deixa vazio).
    const isIcon = (k) => k && k !== 'none' && k !== 'random';
    function chosenIcons() {
      // só ícones que existem (preset antigo com forma que saiu quebrava o painel)
      return [...new Set(S.faces.map((f) => f.icon).filter((k) => isIcon(k) && Object.hasOwn(SHAPES, k)))];
    }
    function faceHex(fi) {
      const cols = S.palette.colors;
      const c = S.faces[fi].color;
      if (c === 'ink') return S.palette.ink;
      if (c === 'bg') return S.palette.bg;
      if (typeof c === 'number' && cols[c % cols.length]) return cols[c % cols.length];
      if (cols.length >= 6) return cols[fi];
      return cols[Math.floor(fi / 2) % cols.length];
    }
    function toggleSideIcon(key) {
      const chosen = chosenIcons();
      if (chosen.includes(key)) {
        const rest = chosen.filter((k) => k !== key);
        S.faces.forEach((f, i) => {
          if (f.icon !== key) return;
          if (!rest.length) return setFaceIcon(i, 'none');
          // o menos usado, e diferente do lado oposto (que divide a cor)
          const used = (k) => S.faces.filter((x) => x.icon === k).length;
          const opp = S.faces[i ^ 1].icon;
          const pick = [...rest].sort((a, b) => (a === opp) - (b === opp) || used(a) - used(b))[0];
          setFaceIcon(i, pick);
        });
      } else {
        if (chosen.length >= FACE_KEYS.length) return;
        let target = S.faces.findIndex((f) => !isIcon(f.icon));
        if (target < 0) {
          // sem lado vazio: pega um lado cujo ícone se repete em outro
          for (let i = S.faces.length - 1; i >= 0 && target < 0; i--)
            if (S.faces.filter((x) => x.icon === S.faces[i].icon).length > 1) target = i;
        }
        if (target >= 0) setFaceIcon(target, key);
      }
      update(true);
      buildSidebar();
    }
    function shuffleSides() {
      const rng = createRng(randomSeed());
      const icons = S.faces.map((f) => f.icon);
      for (let i = icons.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [icons[i], icons[j]] = [icons[j], icons[i]];
      }
      icons.forEach((k, i) => setFaceIcon(i, k));
      update(true);
      buildSidebar();
    }
    function placeIcon(fi, key) {
      setFaceIcon(fi, key);
      update(true);
      buildSidebar();
    }
    function swapSides(a, b) {
      if (a === b) return;
      const ka = S.faces[a].icon;
      setFaceIcon(a, S.faces[b].icon);
      setFaceIcon(b, ka);
      update(true);
      buildSidebar();
    }

    // ícone "armado" pelo toque (toca no ícone, depois no lado) — sobrevive
    // ao rebuild da barra
    let armedIcon = null;
    let spinBefore = null; // o giro de antes de uma peça que fica parada
    let chips = []; // as vistas da Câmera, pra marcar só a de agora
    let place = null; // o ponto do Enquadramento
    const paintChips = () => chips.forEach(([b, id]) => b.classList.toggle('is-on', Math.round(S.az) === VIEW[id][0] && Math.round(S.el) === VIEW[id][1]));
    let beforeImp = null; // ícones e fundo de antes da figura impossível
    let bgBeforeWall = null; // o fundo de antes de escolher a Parede

    // arrastar com o dedo ou o mouse (pointer events: funciona no celular).
    // Solto em cima de um lado do cubo aberto = coloca/troca; sem arrastar
    // (só um toque) = onTap.
    function makeDraggable(el, { icon, face, onTap, tapOnly = false }) {
      // teclado: Tab chega no lado/ícone, Enter ou espaço = o mesmo que tocar
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', el.title);
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        const sel = face != null ? `.ob-net-face[data-face="${face}"]` : `.ob-net-chip[data-icon="${CSS.escape(icon)}"]`;
        onTap?.();
        // o painel foi refeito: o foco volta pro mesmo lado/ícone
        sidebar.querySelector(sel)?.focus();
      });
      // adesivo liso (Skewb, Pirâmide): o lado só se escolhe, não se arrasta
      if (tapOnly) {
        el.addEventListener('click', () => onTap?.());
        return;
      }
      // no cubo aberto o dedo pra cima e pra baixo rola a lista
      el.style.touchAction = face != null ? 'pan-y' : 'none';
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        if (e.pointerType !== 'touch' || face == null) e.preventDefault();
        const sx = e.clientX;
        const sy = e.clientY;
        let ghost = null;
        const move = (ev) => {
          if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
          if (!ghost) {
            ghost = el.cloneNode(true);
            ghost.classList.add('ob-drag-ghost');
            document.body.appendChild(ghost);
          }
          ghost.style.left = `${ev.clientX}px`;
          ghost.style.top = `${ev.clientY}px`;
          document.querySelectorAll('.ob-net-face.drop').forEach((x) => x.classList.remove('drop'));
          document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.ob-net-face')?.classList.add('drop');
        };
        const upHandler = (ev) => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', upHandler);
          window.removeEventListener('pointercancel', upHandler);
          if (ev.type === 'pointercancel') {
            ghost?.remove();
            document.querySelectorAll('.ob-net-face.drop').forEach((x) => x.classList.remove('drop'));
            return;
          }
          if (!ghost) return onTap?.();
          ghost.remove();
          const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.ob-net-face');
          if (!target) return buildSidebar();
          const fi = Number(target.dataset.face);
          if (face != null) swapSides(face, fi);
          else placeIcon(fi, icon);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', upHandler);
        window.addEventListener('pointercancel', upHandler);
      });
    }

    // plain: adesivo liso (Skewb e Pirâmide não desenham ícone): só o cubo
    // aberto pra escolher o lado; nLados = 4 na pirâmide
    function buildSidesEditor({ plain = false, nSides = 6 } = {}) {
      const els = [];
      const chosen = chosenIcons();
      const full = chosen.length >= FACE_KEYS.length;
      if (plain) return [buildNet({ plain, nSides })];

      // 1) escolher os ícones — mesma grade de formas das outras abas,
      //    com limite de 6 (o número de lados do cubo)
      const pick = document.createElement('div');
      pick.className = 'control control-shape-grid';
      const pickLabel = document.createElement('span');
      pickLabel.className = 'control-label';
      pickLabel.textContent = tl('sideIcons')(chosen.length, FACE_KEYS.length);
      const row = document.createElement('div');
      row.className = 'shape-toggle-row';
      ICON_SHAPES.filter((k) => SHAPES[k]).forEach((k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'shape-toggle';
        b.title = t(`shape_${k}`) || k;
        const on = chosen.includes(k);
        b.classList.toggle('active', on);
        b.disabled = !on && full;
        b.innerHTML = `<svg viewBox="0 0 26 26" width="26" height="26">${SHAPES[k].draw(26, 'currentColor', 'tl')}</svg>`;
        b.addEventListener('click', () => toggleSideIcon(k));
        row.appendChild(b);
      });
      pick.append(pickLabel, row);
      els.push(pick);

      // 2) os escolhidos, prontos pra arrastar (e o "vazio")
      const tray = document.createElement('div');
      tray.className = 'ob-net-tray';
      [...chosen, 'none'].forEach((k) => {
        const chip = document.createElement('div');
        chip.className = 'ob-net-chip';
        chip.classList.toggle('armed', armedIcon === k);
        chip.setAttribute('aria-pressed', String(armedIcon === k));
        chip.dataset.icon = k;
        chip.title = k === 'none' ? tl('emptySide') : t(`shape_${k}`) || k;
        chip.innerHTML =
          k === 'none'
            ? '<span class="ob-net-empty">–</span>'
            : `<svg viewBox="0 0 26 26" width="26" height="26">${SHAPES[k].draw(26, 'currentColor', 'tl')}</svg>`;
        makeDraggable(chip, {
          icon: k,
          onTap: () => {
            armedIcon = armedIcon === k ? null : k;
            buildSidebar();
          },
        });
        tray.appendChild(chip);
      });
      els.push(tray);

      els.push(buildNet());

      const hint = document.createElement('p');
      hint.className = 'ob-net-hint';
      hint.textContent = tl('netHint');
      els.push(hint);
      els.push(createButton({ label: tl('shuffleIcons'), onClick: shuffleSides }).el);
      return els;
    }

    // 3) o cubo aberto, como papel: topo em cima, a faixa do meio é
    //    esquerda · frente · direita · trás, a base embaixo
    function buildNet({ plain = false, nSides = 6, photo = false } = {}) {
      const net = document.createElement('div');
      net.className = 'ob-net';
      const SPOTS = [
        { fi: 2, r: 1, c: 2 },
        { fi: 1, r: 2, c: 1 },
        { fi: 4, r: 2, c: 2 },
        { fi: 0, r: 2, c: 3 },
        { fi: 5, r: 2, c: 4 },
        { fi: 3, r: 3, c: 2 },
      ];
      SPOTS.filter(({ fi }) => fi < nSides).forEach(({ fi, r, c }) => {
        const cell = document.createElement('div');
        cell.className = 'ob-net-face';
        cell.classList.toggle('selected', S.faceSel === FACE_KEYS[fi]);
        cell.setAttribute('aria-pressed', String(S.faceSel === FACE_KEYS[fi]));
        cell.dataset.face = String(fi);
        cell.style.gridRow = String(r);
        cell.style.gridColumn = String(c);
        // pirâmide: a cor automática segue a do motor (tetraColorHex)
        const pcols = S.palette.colors;
        cell.style.background = nSides === 4 && S.faces[fi].color === 'auto' && pcols.length ? pcols[fi % pcols.length] : faceHex(fi);
        cell.style.color = S.palette.ink;
        cell.title = tl(FACE_KEYS[fi]);
        const k = S.faces[fi].icon;
        if (photo) {
          // a imagem daquele lado, pequena
          const src = sourceFor(S, fi);
          const r = cropRect(src.width / src.height, 1, S.photoZoom, S.photoX, S.photoY);
          const cv = document.createElement('canvas');
          cv.width = cv.height = 96;
          const c = cv.getContext('2d');
          c.imageSmoothingQuality = 'high';
          c.drawImage(src, r.x * src.width, r.y * src.height, r.w * src.width, r.h * src.height, 0, 0, 96, 96);
          cv.className = 'ob-net-photo';
          cell.appendChild(cv);
        } else if (!plain && isIcon(k) && SHAPES[k]) cell.innerHTML = `<svg viewBox="0 0 40 40">${SHAPES[k].draw(40, 'currentColor', S.faces[fi].iconOrient === 'random' ? 'tl' : S.faces[fi].iconOrient || 'tl')}</svg>`;
        makeDraggable(cell, {
          face: fi,
          tapOnly: plain,
          onTap: () => {
            if (!armedIcon || plain) {
              // sem ícone na mão: toque escolhe o lado que os controles abaixo editam
              S.faceSel = S.faceSel === FACE_KEYS[fi] ? 'all' : FACE_KEYS[fi];
              return buildSidebar();
            }
            const k2 = armedIcon;
            armedIcon = null;
            placeIcon(fi, k2);
          },
        });
        net.appendChild(cell);
      });
      return net;
    }

    // --- helpers de controle ---
    const homeOf = (key) => CALM[S.shape]?.[key] ?? DEFAULT_STATE[key];
    function slider(key, min, max, step, { fmt, structural = true, scale = 1, label, soft = false } = {}) {
      // ângulo é um botão que gira
      const s = (unit(fmt) && key !== 'fov' ? createDial : createSlider)({
        label: label ?? tl(key),
        soft,
        min,
        max,
        step,
        value: Math.round(S[key] * scale * 1000) / 1000,
        // a câmera de fábrica é a do tipo que está na tela
        def: typeof homeOf(key) === 'number' ? Math.round(homeOf(key) * scale * 1000) / 1000 : undefined,
        formatValue: fmt || ((v) => String(v)),
        onChange: (v) => {
          S[key] = v / scale;
          if (key === 'az' || key === 'yaw') stopSpin();
          update(structural);
        },
      });
      sliders[key] = { ctl: s, scale };
      return s.el;
    }
    function toggle(key, structural = true, after) {
      return createToggleSwitch({
        label: tl(key === 'showLines' ? 'lines' : key === 'motion' ? 'motionOn' : key),
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update(structural);
          after?.(v);
        },
      }).el;
    }
    // poucas opções curtas, tudo à vista
    function seg(key, options, { structural = true, after, label = tl(key) } = {}) {
      return createSegmented({
        label,
        options,
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update(structural);
          after?.(v);
        },
      }).el;
    }
    // número exato (quantos cubinhos, giros, peças)
    function stepper(key, min, max, { structural = true, fmt, label, after } = {}) {
      return createStepper({
        label: label ?? tl(key),
        min,
        max,
        value: S[key],
        formatValue: fmt,
        onChange: (v) => {
          S[key] = v;
          update(structural);
          after?.(v);
        },
      }).el;
    }
    // semente: número exato + sortear
    function seedStepper() {
      const dice = createButton({
        label: tl('newSeed'),
        onClick: () => {
          S.seed = 1 + Math.floor(Math.random() * 999);
          update(true);
          buildSidebar();
        },
      });
      return dice.el;
    }
    function hint(text) {
      const p = document.createElement('p');
      p.className = 'ob-net-hint';
      p.textContent = text;
      return p;
    }
    function dot(color) {
      const d = document.createElement('span');
      d.className = 'theme-combo-dot';
      d.style.background = color;
      d.style.width = d.style.height = '14px';
      d.style.display = 'inline-block';
      d.style.borderRadius = '50%';
      return d;
    }
    function blockHead(title, sub, cls) {
      const h = document.createElement('div');
      h.className = 'ob-block-head' + (cls ? ' ' + cls : '');
      const t1 = document.createElement('h2');
      t1.className = 'ob-block-title';
      t1.textContent = title;
      const t2 = document.createElement('span');
      t2.className = 'ob-block-sub';
      t2.textContent = sub;
      h.append(t1, t2);
      return h;
    }
    // desenho pequeno de cada silhueta (pro seletor)
    function silhouetteIcon(k) {
      const span = document.createElement('span');
      const shapes = {
        cube: '<rect x="3" y="3" width="12" height="12" rx="0.5"/>',
        round: '<path d="M3.2 4.2Q9 2 14.8 4.2Q17 9 14.8 13.8Q9 16 3.2 13.8Q1 9 3.2 4.2Z"/>',
        ball: '<circle cx="4.5" cy="4.5" r="2.3"/><circle cx="9" cy="4.5" r="2.3"/><circle cx="13.5" cy="4.5" r="2.3"/><circle cx="4.5" cy="9" r="2.3"/><circle cx="9" cy="9" r="2.3"/><circle cx="13.5" cy="9" r="2.3"/><circle cx="4.5" cy="13.5" r="2.3"/><circle cx="9" cy="13.5" r="2.3"/><circle cx="13.5" cy="13.5" r="2.3"/>',
        skewb: '<path d="M9 1.5L16.5 9L9 16.5L1.5 9Z"/>',
        pyramid: '<path d="M9 2L16.5 15.5H1.5Z"/>',
        impossible: '<path d="M9 1.8L17 15.6H1L5 8.7h2.6L4.6 13.8h8.8L9 6.2l-1.3 2.2-1.3-2.2Z"/>',
        imp_triangle: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M9 2.6L16 14.8H2ZM9 7.6L6.4 12h5.2Z"/>',
        imp_bars: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M5.2 4.2H12.8L16.6 13.8H1.4ZM6.8 7.6h4.4l1.1 2.8H5.7Z"/>',
        imp_hexagon: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M9 1.8L15.4 5.4V12.6L9 16.2L2.6 12.6V5.4ZM9 6.2L11.6 7.6V10.4L9 11.8L6.4 10.4V7.6Z"/>',
        imp_star: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M9 1.6L15.4 12.6H2.6ZM9 16.4L2.6 5.4H15.4Z"/>',
        imp_stairs: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M2 15.5V12.2H5.5V8.9H9V5.6H12.5V2.3H16V15.5Z"/>',
        imp_cube: '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M2 6.2H11.8V16H2ZM6.2 2H16V11.8H6.2ZM2 6.2L6.2 2M11.8 6.2L16 2M11.8 16L16 11.8M2 16L6.2 11.8"/>',
        sphere: '<circle cx="9" cy="9" r="6.5"/>',
        mosaic: '<path d="M2 2h4v4H2Zm5 0h4v4H7Zm5 0h4v4h-4ZM2 7h4v4H2Zm10 0h4v4h-4ZM2 12h4v4H2Zm5 0h4v4H7Zm5 0h4v4h-4Z"/><path d="M7 7h4v4H7Z" opacity=".45"/>',
        cylinder: '<rect x="4" y="2" width="10" height="14" rx="1"/>',
        capsule: '<rect x="4" y="2" width="10" height="14" rx="5"/>',
      };
      span.innerHTML = `<svg viewBox="0 0 18 18" width="16" height="16" fill="currentColor">${shapes[k]}</svg>`;
      return span;
    }
    function colorInput(labelKey, get, set) {
      const row = document.createElement('div');
      row.className = 'control control-background-color';
      const lab = document.createElement('span');
      lab.className = 'control-label';
      lab.textContent = tl(labelKey);
      const input = document.createElement('input');
      input.type = 'color';
      input.className = 'background-color-input';
      input.setAttribute('aria-label', tl(labelKey));
      input.value = get();
      input.addEventListener('input', () => {
        set(input.value);
        update(true);
      });
      row.append(lab, input);
      return row;
    }
    function select(key, options, structural = true, onAfter) {
      const s = createSelect({
        label: tl(key),
        options,
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update(structural);
          onAfter?.(v);
        },
      });
      return s.el;
    }
    const pct = (v) => `${Math.round(v)}%`;
    const deg = (v) => `${v}°`;
    const unit = (fmt) => fmt === deg;

    function selectedFaces() {
      return S.faceSel === 'all' ? FACE_KEYS.map((_, i) => i) : [FACE_KEYS.indexOf(S.faceSel)];
    }
    function faceValue(k) {
      return S.faces[selectedFaces()[0]][k];
    }
    function setFace(k, v) {
      selectedFaces().forEach((i) => {
        S.faces[i] = { ...S.faces[i], [k]: v };
      });
      update(true);
    }

    function resetToDefault() {
      // a versão de antes vai pro histórico antes de apagar
      history.record();
      const keep = { shape: S.shape };
      Object.assign(S, structuredClone(DEFAULT_STATE));
      if (keep.shape === 'obj' && engine.hasObj()) S.shape = 'obj';
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
      S.inkOverride = null;
      presetSel = 'default';
      update(true);
      layout();
      buildSidebar();
    }

    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      syncPalette();
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';
      paintStart();

      // ---- presets: Padrão (o começo), os do Kata e os seus ----
      const lang = getLang();
      const presetOpts = [
        { value: 'default', label: tl('presetDefault') },
        ...presetsIn(PRESET_GROUPS, BUILTIN_PRESETS, lang, 'b:'),
        ...savedPresets.map((p, i) => ({ value: 's:' + i, label: p.name, pic: p.pic, group: tl('presetMine') })),
      ];
      const shownPreset = (presetOpts.some((o) => o.value === presetSel) ? presetSel : '');
      if (!shownPreset) presetOpts.unshift({ value: '', label: tl('presetCustom') });
      const presetEls = [
        createPresetPicker({
          id: 'object',
          label: tl('presetPick'),
          options: presetOpts,
          value: shownPreset,
          onChange: (v) => {
            if (!v) return;
            presetSel = v;
            if (v === 'default') {
              resetToDefault();
              return;
            }
            const pick = v.startsWith('b:')
              ? BUILTIN_PRESETS.find((p) => 'b:' + p.id === v)?.preset
              : v.startsWith('s:')
                ? savedPresets[Number(v.slice(2))]?.preset
                : null;
            if (pick) {
              // guarda a versão de antes (com o último ajuste pendente) ANTES de apagar
              history.record();
              // parte do Padrão: nada do preset anterior fica pra trás
              const keepObj = S.shape === 'obj';
              Object.assign(S, structuredClone(DEFAULT_STATE));
              if (keepObj && engine.hasObj()) S.shape = 'obj';
              S.inkOverride = null;
            }
            if (pick && applyPreset(pick, S, patternState, { hasObj: engine.hasObj() })) {
              update(true);
              layout();
              history.record();
            }
            buildSidebar();
          },
        }).el,
      ];
      const presetActions = document.createElement('div');
      presetActions.className = 'mo-actions';
      const savePresetBtn = createButton({
        label: tl('savePreset'),
        onClick: () => {
          // primeiro número livre: apagar um do meio não repete nome
          let n = 1;
          while (savedPresets.some((p) => p.name === `${tl('myPreset')} ${n}`)) n++;
          const next = [...savedPresets, { name: `${tl('myPreset')} ${n}`, preset: snapshot(S, patternState), pic: thumbNow() }];
          if (!storeSaved(next)) return showToast(tl('presetFail'), { kind: 'error' });
          savedPresets = next;
          presetSel = 's:' + (next.length - 1);
          showToast(tl('presetSaved'), { kind: 'success' });
          buildSidebar();
        },
      });
      presetActions.append(savePresetBtn.el);
      if (presetSel.startsWith('s:')) {
        const delBtn = createButton({
          label: tl('deletePreset'),
          onClick: () => {
            savedPresets = savedPresets.filter((_, i) => 's:' + i !== presetSel);
            storeSaved(savedPresets);
            presetSel = '';
            buildSidebar();
          },
        });
        presetActions.append(delBtn.el);
      }
      presetEls.push(presetActions);

      // ---- tema: o mesmo do Azulejo/Espelho (muda objeto E fundo) ----
      const themeSelect = createPatternTheme({
        themes,
        onChange: () => {
          S.inkOverride = null;
          update(true);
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
          layout();
          update(false);
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [formatPicker.el], { id: 'format' }));
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));

      // ---- Objeto | Fundo: dois menus, um de cada vez ----
      const switcher = document.createElement('div');
      switcher.className = 'ob-switch';
      switcher.setAttribute('role', 'tablist');
      [['object', tl('tabObj')], ['bg', tl('tabBg')]].forEach(([id, label]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ob-switch-tab ob-switch-' + id;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(panelTab === id));
        b.textContent = label;
        b.addEventListener('click', () => {
          if (panelTab === id) return;
          panelTab = id;
          // fica no mesmo passo (Desenho, Cores, Animar...), agora do outro
          const step = sidebar.querySelector('.st-nav .st-tab.is-on')?.dataset.to;
          buildSidebar();
          (sidebar.querySelector(`.st-nav .st-tab[data-to="${step}"]`) || sidebar.querySelector('.st-nav .st-tab[data-to="draw"]'))?.click();
          sidebar.scrollTop = 0;
        });
        switcher.appendChild(b);
      });
      sidebar.appendChild(switcher);
      const objPane = document.createElement('div');
      objPane.className = 'ob-pane';
      const bgPane = document.createElement('div');
      bgPane.className = 'ob-pane';

      // ================= OBJETO =================
      // em cima de tudo: se mexe ou não, e se mostra montado (resolvido e
      // inteiro). Valem por cima do que estiver nos outros controles.
      // se mexe ou não: a chave no título, com o giro sozinho logo embaixo
      const moveEls = [
        toggle('motion', false, (v) => {
          if (!v) {
            engine.setPaused(false);
            // parado é parado: fundo e câmera também, e voltam com a chave
            bgBefore = { bgMove: S.bgMove, camMove: S.camMove };
            Object.assign(S, { bgMove: false, camMove: 'none' });
          } else if (bgBefore) {
            if (!S.bgMove) S.bgMove = bgBefore.bgMove;
            if (S.camMove === 'none' && (bgBefore.camMove !== 'journey' || canTravel(S.shape))) S.camMove = bgBefore.camMove;
            bgBefore = null;
          }
          update(false);
          buildSidebar();
        }),
      ];
      // pausar: um botão (não liga/desliga) que congela do jeitinho que está
      pauseBtn = null;
      if (S.motion !== false && !handActive()) {
        // na viagem quem anda é a câmera: o giro sozinho tirava as vistas do prumo
        if (!canTravel(S.shape) || S.camMove !== 'journey') moveEls.push(slider('speed', -60, 60, 1, { fmt: (v) => `${v}°/s`, structural: false }));
        if (!['scan', 'grow', ...INK_KINDS].includes(S.shape) && (S.shape !== 'rubik' || S.puzzle !== 'mosaic')) moveEls.push(toggle('breathe', false));
        pauseBtn = createButton({ label: tl('pause'), onClick: togglePause });
        paintPause();
        moveEls.push(pauseBtn.el);
      }
      // girando com o mouse não há movimento sozinho pra ajustar: sem seção vazia
      if (!handActive()) objPane.appendChild(createSection(tl('motion'), moveEls, { id: 'tile-motion', lead: true }));
      // montado (resolvido e inteiro) e mexer à mão: abrem Movimentos
      // no impossível não há peça solta pra montar
      const poseEls = ['scan', 'grow', ...INK_KINDS].includes(S.shape) || (S.shape === 'rubik' && S.puzzle === 'impossible') ? [] : [toggle('assembled', true, () => buildSidebar())];
      if (S.shape === 'rubik' && !['impossible', 'mosaic'].includes(S.puzzle || 'cube')) {
        poseEls.push(
          toggle('handOn', false, () => {
            engine.setPaused(false);
            buildSidebar();
          })
        );
        if (S.handOn) {
          const hh = hint(tl((S.puzzle || 'cube') === 'cube' ? 'handHint' : 'handHintPz') + ' ' + tl('handTimeHint'));
          const scr = createButton({ label: tl('handScramble'), variant: 'primary', onClick: handScramble });
          const pair = document.createElement('div');
          pair.className = 'ob-pair';
          pair.append(createButton({ label: tl('handUndo'), onClick: () => engine.handUndo() }).el, createButton({ label: tl('handSolve'), onClick: () => engine.handSolve() }).el);
          poseEls.push(scr.el, pair, hh);
        }
      }
      const isRubik = S.shape === 'rubik';
      const pzKind = isRubik ? S.puzzle || 'cube' : null;
      const isLayers = pzKind === 'cube';
      const isImp = pzKind === 'impossible';
      const isObj = S.shape === 'obj';
      const isScan = S.shape === 'scan';
      const isGrow = S.shape === 'grow';
      const inked = isInk(S);
      // parado ou à mão: update() anula giro, velocidade, respirar e mola;
      // esses controles somem em vez de ficarem mortos no painel
      const still = S.motion === false || handActive();

      // ---- forma ----
      const formEls = [];
      formEls.push(
        createSegmented({
          label: scanWord('kind'),
          tiles: true,
          options: ['rubik', 'grow', ...INK_KINDS, 'scan', ...(engine.hasObj() ? ['obj'] : [])].map((v) => ({ value: v, label: scanWord('k_' + v), renderIcon: () => inkIcon(v) })),
          value: isScan || isObj || isGrow || inked ? S.shape : 'rubik',
          onChange: (v) => goShape(v),
        }).el
      );
      if (isRubik) {
        formEls.push(
          createSegmented({
            label: tl('puzzle'),
            tiles: true,
            options: PUZZLE_KEYS.map((k) => ({ value: k, label: tl('pz_' + k), renderIcon: () => silhouetteIcon(k === 'cube' ? 'cube' : k) })),
            value: pzKind,
            onChange: (v) => {
              const from = S.puzzle || 'cube';
              S.puzzle = v;
              // a impossível e a parede param o giro; saindo delas, ele volta
              const calm = ['impossible', 'mosaic'];
              if (!calm.includes(from)) spinBefore = { motion: S.motion, speed: S.speed };
              else if (!calm.includes(v)) Object.assign(S, spinBefore || { motion: true, speed: S.speed || DEFAULT_STATE.speed });
              if (!PUZZLE_SILS[v].includes(S.silhouette) && PUZZLE_SILS[v].length) S.silhouette = 'cube';
              // a figura impossível é de olhar com calma: começa parada
              if (v === 'impossible') {
                if (['vertigo', 'orbit'].includes(S.camMove)) S.camMove = 'none';
                S.motion = false;
                engine.setPaused(false);
                // cada lado de uma cor só, sem forma atrás: é assim que a
                // figura se lê. Saindo dela, volta tudo como estava
                if (from !== v) {
                  beforeImp = { faces: S.faces, bgMode: S.bgMode };
                  S.faces = S.faces.map((f) => ({ ...f, icon: 'none' }));
                  if (S.bgMode !== 'none') S.bgMode = 'solid';
                }
              } else if (from === 'impossible' && beforeImp) {
                if (S.faces.every((f) => f.icon === 'none')) S.faces = beforeImp.faces;
                if (S.bgMode === 'solid') S.bgMode = beforeImp.bgMode;
                beforeImp = null;
              }
              // o mosaico é uma imagem: de frente, sem a câmera girando
              if (v === 'mosaic' && from !== 'mosaic') {
                // entre um cubo e outro, o fundo com formas confundia a imagem
                bgBeforeWall = S.bgMode;
                if (S.bgMode !== 'none') S.bgMode = 'solid';
                Object.assign(S, { wallView: 'front', wallFill: true, az: 0, el: 0, yaw: 0, speed: 0, roll: 0, offX: 0, offY: 0, zoom: 1, camMove: 'none', motion: true, turnAnim: true, assembled: false });
                S.mosaicN = Math.max(8, S.mosaicN);
                if (S.photoOn) S.mosaicPic = 'photo';
              } else if (from === 'mosaic' && v === 'impossible') {
                // a impossível também pede fundo liso: o de antes volta quando sair dela
                if (bgBeforeWall && beforeImp) beforeImp.bgMode = bgBeforeWall;
                Object.assign(S, { az: DEFAULT_STATE.az, el: DEFAULT_STATE.el, zoom: DEFAULT_STATE.zoom });
              } else if (from === 'mosaic' && v !== 'mosaic') Object.assign(S, { az: DEFAULT_STATE.az, el: DEFAULT_STATE.el, zoom: DEFAULT_STATE.zoom, ...(bgBeforeWall ? { bgMode: bgBeforeWall } : {}) });
              update(true);
              layout();
              buildSidebar();
            },
          }).el
        );
        const sils = PUZZLE_SILS[pzKind] || [];
        if (sils.length)
          formEls.push(
            createSegmented({
              label: tl('silhouette'),
              tiles: true,
              options: sils.map((k) => ({ value: k, label: tl('sil_' + k), renderIcon: () => silhouetteIcon(k) })),
              value: sils.includes(S.silhouette) ? S.silhouette : 'cube',
              onChange: (v) => {
                S.silhouette = v;
                update(true);
                buildSidebar();
              },
            }).el
          );
        if (pzKind === 'skewb') formEls.push(hint(tl('skewbHint')));
        if (pzKind === 'pyramid') formEls.push(hint(tl('pyraHint')));
        if (isImp)
          formEls.push(
            createSegmented({
              label: tl('impVariant'),
              tiles: true,
              options: IMPOSSIBLE_KINDS.map((v) => ({ value: v, label: tl('imp_' + v), renderIcon: () => silhouetteIcon('imp_' + v) })),
              value: IMPOSSIBLE_KINDS.includes(S.impVariant) ? S.impVariant : 'triangle',
              onChange: (v) => {
                S.impVariant = v;
                update(true);
                buildSidebar();
              },
            }).el,
            stepper('impSize', 3, 9, { fmt: (v) => `${v} ${tl('cubies')}` }),
            ...(S.impVariant === 'cube' ? [] : [toggle('impWalk', false, (v) => v && S.motion === false && ((S.motion = true), engine.setPaused(false), update(false), buildSidebar()))]),
            hint(tl('impHint')),
            toggle('impReveal', false, () => buildSidebar()),
            ...(S.impReveal ? [hint(tl('impRevealHint'))] : [])
          );
        if (pzKind === 'mosaic') {
          formEls.push(
            stepper('mosaicN', 2, 20, { label: tl('wallN') }),
            seg('wallView', [
              { value: 'front', label: tl('wv_front') },
              { value: 'iso', label: tl('wv_iso') },
            ], {
              after: (v) => {
                // isométrica: o ângulo exato em que os cubos fecham a escada
                Object.assign(S, v === 'iso' ? { az: 45, el: 35.264 } : { az: 0, el: 0 }, { yaw: 0, roll: 0 });
                if (v === 'iso' && S.camMove === 'vertigo') S.camMove = 'none';
                update(true);
                buildSidebar();
              },
            }),
            toggle('wallFill', true, () => buildSidebar()),
            seg('mosaicPic', [
              { value: 'one', label: tl('pic_one') },
              { value: 'pattern', label: tl('pic_pattern') },
              { value: 'photo', label: tl('pic_photo') },
              { value: 'text', label: tl('pic_text') },
            ], {
              after: (v) => {
                if (v === 'text') {
                  fitWallText();
                  // na escada de cubos a letra quebraria em três lados
                  if (S.wallView === 'iso') Object.assign(S, { wallView: 'front', az: 0, el: 0, yaw: 0, roll: 0 });
                  update(true);
                }
                buildSidebar();
              },
            })
          );
          if (S.mosaicPic === 'photo') {
            const g = document.createElement('div');
            g.className = 'ob-sub';
            g.append(...photoControls(true));
            formEls.push(g);
          } else if (S.mosaicPic === 'text') {
            const field = document.createElement('input');
            field.type = 'text';
            field.className = 'preset-name-input';
            field.maxLength = 60;
            field.spellcheck = false;
            field.value = S.mosaicText;
            field.setAttribute('aria-label', tl('wallText'));
            let wait = 0;
            field.addEventListener('input', () => {
              S.mosaicText = field.value;
              clearTimeout(wait);
              wait = setTimeout(() => {
                if (!engine || S.mosaicPic !== 'text') return;
                const n = S.mosaicN;
                fitWallText();
                update(true);
                if (S.mosaicN !== n && !sidebar.contains(document.activeElement)) buildSidebar();
              }, 220);
            });
            // sai do campo clicando num botão: o painel só se refaz depois do clique
            field.addEventListener('change', () => setTimeout(() => field.isConnected && buildSidebar(), 300));
            formEls.push(field, hint(tl('wallTextHint')));
          } else
            formEls.push(
              createButton({
                label: tl('mosaicShape'),
                onClick: () => {
                  S.mosaicShape = (S.mosaicShape || 0) + 1;
                  update(true);
                },
              }).el
            );
          if (S.motion !== false && !S.assembled)
            formEls.push(
              seg('wallOrder', ['together', 'wave', 'shuffle'].map((v) => ({ value: v, label: tl('wo_' + v) }))),
              createSegmented({
                label: tl('turnSpeed'),
                options: TURN_SPEEDS.map((sp) => ({ value: sp.key, label: tl(sp.key) })),
                value: nearestTurn(S.turnSpeed),
                onChange: (v) => {
                  S.turnSpeed = TURN_SPEEDS.find((sp) => sp.key === v).value;
                  update(false);
                },
              }).el
            );
          formEls.push(hint(tl('wallHint')));
        }
      }
      if (isLayers) {
        if (['cylinder', 'capsule'].includes(S.silhouette)) formEls.push(hint(tl('shellHint')));
        formEls.push(
          createStepper({
            label: tl('cubeN'),
            min: MIN_N,
            max: MAX_N,
            value: S.cubeN,
            formatValue: (v) => String(v),
            onChange: (v) => {
              // altura igual à largura (cubo) acompanha; torre mantém a altura
              if (S.cubeH === S.cubeN) S.cubeH = v;
              S.cubeN = v;
              update(true);
              buildSidebar();
            },
          }).el,
          createStepper({
            label: tl('cubeH'),
            min: MIN_N,
            max: MAX_N,
            value: S.cubeH,
            formatValue: (v) => String(v),
            onChange: (v) => {
              S.cubeH = v;
              update(true);
              buildSidebar();
            },
          }).el
        );
        if (S.cubeH !== S.cubeN) formEls.push(hint(tl('towerHint')));
        formEls.push(toggle('voidCube', true, () => buildSidebar()));
      }
      if (isRubik && pzKind !== 'mosaic' && !S.assembled) formEls.push(slider('explode', 0, 500, 1, { soft: true, fmt: pct, scale: 100 }));
      if (isScan || isObj)
        formEls.push(
          seg('modelUp', [
            { value: 'y', label: 'Y' },
            { value: 'z', label: 'Z' },
            { value: '-z', label: '−Z' },
            { value: '-y', label: '−Y' },
            { value: 'x', label: 'X' },
          ])
        );
      if (isObj)
        formEls.push(
          slider('meshDensity', 2, 30, 0.5, { label: tl('density') }),
          slider('twist', -360, 360, 1, { fmt: deg })
        );
      const kitScan = {
        // zerado não faz nada: vira chave, e o slider só aparece ligado
        maybe: (key, start, label, build) =>
          optional({ id: 'obj:' + key, label, zero: 0, start, get: () => S[key], put: (v) => (S[key] = v), build, redo: () => (update(true), buildSidebar()) }),
        button: (label, onClick) => createButton({ label, onClick }).el,
        hint,
        slider,
        seg: (key, options, o = {}) => createSegmented({ label: o.label, options, value: o.value ?? S[key], onChange: (v) => ((S[key] = v), update(true), o.after?.()) }).el,
        toggle: (key, label, after, structural = false) => createToggleSwitch({ label, value: S[key], onChange: (v) => ((S[key] = v), update(structural), after?.()) }).el,
        icon: (key, label) => {
          const sel = createIconSelect({ label, options: iconOptions(), value: S[key], onChange: (v) => ((S[key] = v), update(true)) });
          destroyers.push(sel.destroy);
          return sel.el;
        },
        span: (a, b, label, na, nb) =>
          createSpan({
            label, min: 0, max: 100, unit: '%',
            from: { value: Math.round(S[a] * 100), label: na, def: 0 },
            to: { value: Math.round(S[b] * 100), label: nb, def: 100 },
            onChange: (x, y) => (Object.assign(S, { [a]: Math.min(x, y) / 100, [b]: Math.max(x, y) / 100 }), update(false)),
          }).el,
      };
      const source = scanSource({
        S, h: kitScan, engine, canLive: liveOk, canCam: canScanRoom(), canKeep: !!madeHere, onOpen: () => pickScan.click(), onLive: goLive, onCam: goRoom, onKeep: keepScan,
        onRoom: () => (engine.setScan(null), (madeHere = null), Object.assign(S, { modelUp: 'y', scanFront: false, scanHigh: 1 }), update(true), buildSidebar()),
      });
      // no scan, abrir o arquivo é a primeira coisa; nos outros, a última
      if (isScan) formEls.splice(1, 0, ...source);
      else if (!isGrow && !inked) formEls.push(...source);
      objPane.appendChild(createSection(tl('form'), formEls, { id: 'shape' }));

      // ---- lados (cubo aberto) + o que vale pro lado escolhido ----
      // Mosaico ignora os lados (usa as formas e o tema); Skewb e Pirâmide
      // têm adesivo liso: só cor (e acabamento no Skewb), sem ícone
      const plainStickers = pzKind === 'skewb' || pzKind === 'pyramid';
      const nSides = pzKind === 'pyramid' ? 4 : 6;
      if (pzKind === 'pyramid' && S.faceSel !== 'all' && FACE_KEYS.indexOf(S.faceSel) >= 4) S.faceSel = 'all';
      if (isRubik && pzKind !== 'mosaic') {
        // foto no cubo: só no de camadas (as outras peças não são quadradas)
        const photoBox = isLayers ? [toggle('photoOn', true, () => buildSidebar())] : [];
        if (isLayers && S.photoOn) {
          const g = document.createElement('div');
          g.className = 'ob-sub';
          g.append(...photoControls(false));
          photoBox.push(g);
          const sides = seg('photoSides', [
            { value: 'same', label: tl('ps_same') },
            { value: 'each', label: tl('ps_each') },
          ], {
            after: () => {
              S.faceSel = 'all';
              buildSidebar();
            },
          });
          g.append(sides);
          if (S.photoSides === 'each') g.append(buildNet({ plain: true, photo: true }), hint(tl('photoEachHint')));
          objPane.appendChild(createSection(tl('sides'), photoBox, { id: 'sides' }));
        } else {
        const sideEls = [...photoBox, ...buildSidesEditor({ plain: plainStickers, nSides })];
        const sel = S.faceSel === 'all' ? null : FACE_KEYS.indexOf(S.faceSel);
        const editing = document.createElement('div');
        editing.className = 'ob-editing';
        editing.textContent = sel == null ? tl('editingAll') : tl('editingOne');
        sideEls.push(editing);
        if (sel != null) sideEls.push(createButton({ label: tl('editAll'), onClick: () => { S.faceSel = 'all'; buildSidebar(); } }).el);
        const sub = document.createElement('div');
        sub.className = 'ob-sub';
        const faceTotal = (fi) => (fi === 2 || fi === 3 ? S.cubeN * S.cubeN : S.cubeN * S.cubeH);
        const countBase = faceTotal(sel ?? 0);
        sub.append(
          createSegmented({
            label: tl('faceColor'),
            options: [
              { value: 'auto', label: tl('auto') },
              ...S.palette.colors.map((c, i) => ({ value: String(i), label: '', title: c, renderIcon: () => dot(c) })),
              { value: 'ink', label: '', title: tl('inkC'), renderIcon: () => dot(S.palette.ink) },
            ],
            value: String(faceValue('color') ?? 'auto'),
            onChange: (v) => {
              setFace('color', /^\d+$/.test(v) ? Number(v) : v);
              // o cubo aberto mostra a cor nova
              if (plainStickers) buildSidebar();
            },
          }).el
        );
        // a pirâmide não usa acabamento; o Skewb sim
        if (pzKind !== 'pyramid')
          sub.append(
            createSegmented({
              label: tl('finish'),
              options: [{ value: 'auto', label: tl('fAuto') }, ...FINISHES.map((k) => ({ value: k, label: tl('f' + k[0].toUpperCase() + k.slice(1)) }))],
              value: faceValue('finish') || 'auto',
              onChange: (v) => {
                setFace('finish', v);
                buildSidebar();
              },
            }).el
          );
        const fin = faceValue('finish') || 'auto';
        if (pzKind !== 'pyramid' && fin !== 'auto' && fin !== 'solid') sub.append(stepper('finishCells', 2, 10, { structural: false, fmt: (v) => `${v} × ${v}` }));
        if (!plainStickers && faceValue('icon') !== 'none')
          sub.append(
            createStepper({
              label: tl('iconCount'),
              min: 0,
              max: countBase,
              value: Math.round(faceValue('iconDensity') * countBase),
              formatValue: (v) => `${v} ${tl('of')} ${countBase}`,
              onChange: (v) => setFace('iconDensity', v / countBase),
            }).el,
            createSegmented({
              label: tl('iconOrient'),
              options: [
                { value: 'tl', label: '0°' },
                { value: 'tr', label: '90°' },
                { value: 'br', label: '180°' },
                { value: 'bl', label: '270°' },
                { value: 'random', label: tl('mixed') },
              ],
              value: faceValue('iconOrient'),
              onChange: (v) => setFace('iconOrient', v),
            }).el,
            createSlider({
              label: tl('iconScale'),
              min: 20,
              max: 120,
              step: 1,
              value: Math.round(faceValue('iconScale') * 100),
              formatValue: (v) => `${v}%`,
              onChange: (v) => setFace('iconScale', v / 100),
            }).el,
            slider('iconStrength', 0, 100, 1, { fmt: pct, scale: 100, structural: false })
          );
        sideEls.push(sub);
        objPane.appendChild(createSection(tl('sides'), sideEls, { id: 'sides' }));
        }
      } else if (isScan) {
        for (const [title, els, id] of scanSections({ S, h: kitScan, engine, still, rebuild: () => (engine.setPaused(false), buildSidebar()) })) objPane.appendChild(createSection(title, els, { id }));
      } else if (inked) {
        const sections = inkSections({
          S, h: kitScan, still, few: isTouch(), rebuild: () => buildSidebar(), scan: engine.scanInfo().own,
          setFigures: (v) => ((S.figList = v), update(true)),
        });
        for (const [title, els, id] of sections) objPane.appendChild(createSection(title, els, { id }));
      } else if (isGrow) {
        for (const [title, els, id] of growSections({ S, h: kitScan, still, rebuild: () => buildSidebar() })) objPane.appendChild(createSection(title, els, { id }));
      } else if (!isRubik) {
        // modelo importado: um ícone só, espalhado pela malha. O motor só
        // usa o lado 0 (faces[0]), então lê e grava sempre ele
        const f0 = (k) => S.faces[0][k];
        const set0 = (k, v) => {
          S.faces[0] = { ...S.faces[0], [k]: v };
          update(true);
        };
        const iconSel = createIconSelect({
          label: tl('icon'),
          options: iconOptions(),
          value: f0('icon') || 'none',
          onChange: (v) => {
            setFaceIcon(0, v);
            update(true);
            buildSidebar();
          },
        });
        destroyers.push(iconSel.destroy);
        const icEls = [iconSel.el];
        if ((f0('icon') || 'none') !== 'none')
          icEls.push(
            createSlider({ label: tl('iconDensity'), min: 0, max: 100, step: 1, value: Math.round(f0('iconDensity') * 100), formatValue: pct, onChange: (v) => set0('iconDensity', v / 100) }).el,
            createSlider({ label: tl('iconScale'), min: 20, max: 120, step: 1, value: Math.round(f0('iconScale') * 100), formatValue: pct, onChange: (v) => set0('iconScale', v / 100) }).el,
            slider('iconStrength', 0, 100, 1, { fmt: pct, scale: 100, structural: false })
          );
        objPane.appendChild(createSection(tl('icons'), icEls, { id: 'sides' }));
      }

      // ---- cores do objeto ----
      // paleta e girar cores: o mesmo bloco de todas as abas (o fundo fica na aba Fundo)
      const colorEls = createPatternColors({ background: false, custom: customized, onChange: () => update(true), onRebuild: () => buildSidebar() });
      // com foto, a cor do adesivo é a da foto
      const photoCube = isLayers && S.photoOn;
      if (isLayers && !photoCube)
        colorEls.push(
          seg('stickerMode', [
            { value: 'face', label: tl('byFace') },
            { value: 'ramp', label: tl('byRamp') },
          ], { after: () => buildSidebar() })
        );
      if (isObj || (S.stickerMode === 'ramp' && isLayers && !photoCube)) {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        g.append(
          slider('gradPos', 0, 100, 1, { fmt: pct, scale: 100 }),
          slider('gradWidth', 2, 100, 1, { fmt: pct, scale: 100 }),
          slider('dither', 0, 100, 1, { fmt: pct, scale: 100 }),
          slider('mix', 0, 60, 1, { fmt: pct, scale: 100 }),
          ...(isRubik ? [] : [toggle('blocks')]),
          toggle('invert')
        );
        colorEls.push(g);
      }
      colorEls.push(
        colorInput('ink', () => S.palette.ink, (v) => (S.inkOverride = v)),
        ...(S.inkOverride ? [createButton({ label: tl('inkAuto'), onClick: () => { S.inkOverride = null; update(true); buildSidebar(); } }).el] : []),
        // desenho de tinta não tem lado na sombra
        ...(inked && S.shape !== 'pipes' ? [] : [slider('light', 0, 100, 1, { fmt: pct, scale: 100 })])
      );
      objPane.appendChild(createSection(tl('objColors'), colorEls, { id: 'colors' }));

      // gerar paleta a partir de 1 cor (o mesmo do Azulejo) — fechado
      objPane.appendChild(createPatternHarmonySection({ custom: customized, onChange: () => update(true), onRebuild: () => buildSidebar() }));

      // ---- adesivos e peças (cubo mágico) ----
      if (isRubik && pzKind === 'mosaic') {
        objPane.appendChild(createSection(tl('stickers'), [toggle('xray', false, () => buildSidebar()), ...(S.xray ? [hint(tl('xrayHint'))] : [])], { id: 'grid' }));
      }
      if (isRubik && pzKind !== 'mosaic') {
        const stEls = [toggle('gapOn', true, () => buildSidebar())];
        // (a figura impossível não gira: sem a seção de giros)
        if (S.gapOn) {
          const g = document.createElement('div');
          g.className = 'ob-sub';
          g.append(slider('gap', 2, 50, 1, { fmt: pct, scale: 100 }), slider('depth', 2, 150, 1, { fmt: pct, scale: 100 }));
          stEls.push(g);
        }
        stEls.push(toggle('showLines', false, () => buildSidebar()));
        if (S.showLines) {
          const g = document.createElement('div');
          g.className = 'ob-sub';
          g.append(slider('lineWeight', 1, 20, 0.5, { fmt: pct, scale: 100, structural: false }));
          stEls.push(g);
        }
        if (isLayers && !S.voidCube) stEls.push(toggle('core'));
        if (pzKind !== 'impossible') {
          stEls.push(toggle('burstOn', false, () => buildSidebar()));
          if (S.burstOn) stEls.push(hint(tl('burstHint')));
        }
        // só no cubo reto (as silhuetas recortam as peças: não são caixas)
        if (isLayers && S.silhouette === 'cube') {
          if (!photoCube) stEls.push(toggle('fractal', true, () => buildSidebar()));
          if (S.fractal && !photoCube) {
            const g = document.createElement('div');
            g.className = 'ob-sub';
            g.append(seg('fractalN', [{ value: 2, label: '2×2' }, { value: 3, label: '3×3' }]), hint(tl('fractalHint')));
            stEls.push(g);
          }
          stEls.push(toggle('xray', false, () => buildSidebar()));
          if (S.xray) stEls.push(hint(tl('xrayHint')));
        }
        objPane.appendChild(createSection(tl('stickers'), stEls, { id: 'grid' }));

        // ---- giros ----
        // montado: sem embaralhar e sem giro; parado/à mão: sem giro sozinho
        const mvEls = [
          ...(isImp ? [] : poseEls.splice(0)),
          ...(isLayers && !S.assembled ? [seg('rubikAlgo', ['random', 'checker', 'stripes', 'cross', 'spiral'].map((v) => ({ value: v, label: tl(v === 'random' ? 'randomAlg' : v) })))] : []),
          ...(S.assembled ? [] : [stepper('scramble', 0, 60)]),
          ...(still || S.assembled ? [] : [toggle('turnAnim', true, () => buildSidebar())]),
        ];
        const g = document.createElement('div');
        g.className = 'ob-sub';
        if (!still && !S.assembled) {
          if (S.turnAnim)
            g.append(
              createSegmented({
                label: tl('turnSpeed'),
                options: TURN_SPEEDS.map((sp) => ({ value: sp.key, label: tl(sp.key) })),
                value: nearestTurn(S.turnSpeed),
                onChange: (v) => {
                  S.turnSpeed = TURN_SPEEDS.find((sp) => sp.key === v).value;
                  update(false);
                },
              }).el
            );
          else g.append(slider('turnPartial', 0, 100, 1, { scale: 100, fmt: (v) => `${Math.round(v * 0.9)}°`, label: tl('turnPartialDeg') }));
        }
        if (g.childNodes.length) mvEls.push(g);
        mvEls.push(seedStepper());
        if (!isImp) objPane.appendChild(createSection(tl('moves'), mvEls, { id: 'moves' }));
      }
      if (poseEls.length) objPane.appendChild(createSection(tl('moves'), poseEls, { id: 'moves' }));

      // ---- desmontar / soltar pedaços ----
      const springPz = isRubik && (pzKind === 'skewb' || pzKind === 'pyramid');
      // montado anula o soltar peças: some do painel
      const apEls = springPz || S.assembled ? [] : [toggle('apart', true, () => buildSidebar())];
      if (S.apart && !springPz && !S.assembled) {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        if (isRubik)
          g.append(
            seg('liftAlgo', [
              { value: 'random', label: tl('randomAlg') },
              { value: 'band', label: tl('band') },
              { value: 'peel', label: tl('peel') },
              { value: 'burst', label: tl('burst') },
            ]),
            stepper('swapCount', 1, surfaceCount(S.cubeN, S.cubeH), { label: tl('liftCount') }),
            stepper('swapLift', 1, 4, { label: tl('liftSteps'), fmt: (v) => `${v} ${tl(v === 1 ? 'cubie' : 'cubies')}` })
          );
        else
          g.append(
            select('algorithm', [
              { value: 'band', label: tl('band') },
              { value: 'random', label: tl('randomAlg') },
              { value: 'peel', label: tl('peel') },
              { value: 'burst', label: tl('burst') },
              { value: 'wave', label: tl('wave') },
            ]),
            slider('swapCount', 0, 600, 1),
            slider('swapLift', 0, 4, 0.05),
            slider('swapSpin', 0, 180, 1, { fmt: deg }),
            slider('jitter', 0, 100, 1, { fmt: pct, scale: 100 }),
            toggle('holes'),
            seedStepper()
          );
        apEls.push(g);
      }
      // mola e empurrar com o mouse (peças de verdade: cubo e quebra-cabeças)
      if (isRubik && (isLayers || springPz)) {
        if (!still) apEls.push(toggle('spring', true, () => buildSidebar()));
        if (S.spring && !still) {
          const g = document.createElement('div');
          g.className = 'ob-sub';
          g.append(slider('springAmount', 10, 150, 5, { fmt: pct, scale: 100 }));
          apEls.push(g);
        }
        apEls.push(toggle('push', false, () => buildSidebar()));
        if (S.push) apEls.push(hint(tl('pushHint')));
      }
      if (isObj || isLayers || springPz) objPane.appendChild(createSection(tl(isRubik ? 'takeApart' : 'frag'), apEls, { id: 'apart', collapsed: !(S.apart || S.spring || S.push) }));

      // ---- efeitos de imagem (valem pra qualquer forma) ----
      const fxEls = [];
      const sub = (...els) => {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        g.append(...els);
        return g;
      };
      const colorOpts = ['ink', 'c0', 'c1', 'c2'].map((v) => ({ value: v, label: tl('oc_' + v) }));
      // parede de ponta a ponta não tem silhueta: contorno, eco e reflexo não apareciam
      const edgeless = pzKind === 'mosaic' && S.wallFill;
      if (!edgeless) fxEls.push(toggle('outlineOn', false, () => buildSidebar()));
      if (S.outlineOn && !edgeless)
        fxEls.push(sub(slider('outlineW', 1, 24, 1, { fmt: (v) => `${v}`, structural: false }), seg('outlineColor', colorOpts, { structural: false }), toggle('outlineDouble', false)));
      if (!edgeless) fxEls.push(toggle('echoOn', false, () => buildSidebar()));
      if (S.echoOn && !edgeless)
        fxEls.push(
          sub(
            stepper('echoN', 2, 6, { structural: false }),
            slider('echoShift', 0, 100, 1, { fmt: pct, scale: 100, structural: false }),
            seg('echoLag', [{ value: 'short', label: tl('lag_short') }, { value: 'long', label: tl('lag_long') }], { structural: false }),
            hint(tl('echoHint'))
          )
        );
      fxEls.push(toggle('flatOn', false, () => buildSidebar()));
      if (S.flatOn) {
        const fl = sub(seg('flatMode', [{ value: 'color', label: tl('fm_color') }, { value: 'light', label: tl('fm_light') }], { structural: false }), toggle('flatLine', false, () => buildSidebar()));
        if (S.flatLine) fl.append(slider('flatLineW', 1, 10, 1, { fmt: (v) => `${v}`, structural: false }));
        fl.append(hint(tl('flatHint')));
        fxEls.push(fl);
      }
      fxEls.push(toggle('dotOn', false, () => buildSidebar()));
      if (S.dotOn)
        fxEls.push(
          sub(
            slider('dotCells', 24, 220, 2, { structural: false }),
            seg('dotMode', [{ value: 'color', label: tl('dm_color') }, { value: 'size', label: tl('dm_size') }], { structural: false }),
            toggle('dotMix', false),
            hint(tl('dotHint'))
          )
        );
      if (!edgeless) fxEls.push(toggle('reflectOn', false, () => (roomForFloor(), buildSidebar())));
      if (S.reflectOn && !edgeless)
        fxEls.push(
          sub(
            slider('reflectAmt', 5, 100, 5, { fmt: pct, scale: 100, structural: false }),
            seg('reflectTint', [{ value: 'real', label: tl('rt_real') }, { value: 'color', label: tl('rt_color') }], { structural: false }),
            toggle('reflectStripes', false)
          )
        );
      objPane.appendChild(createSection(tl('effects'), fxEls, { id: 'effects', collapsed: !(S.outlineOn || S.echoOn || S.dotOn || S.reflectOn || S.flatOn) }));

      // ---- vários objetos ----
      const manyEls = [stepper('manyN', 1, 12, { structural: false, after: () => buildSidebar() })];
      if (S.manyN > 1)
        manyEls.push(
          sub(
            seg('manyLayout', ['grid', 'ring', 'row'].map((v) => ({ value: v, label: tl('ml_' + v) })), { structural: false }),
            slider('manySpread', 0, 180, 5, { fmt: deg, structural: false }),
            hint(tl('manyHint'))
          )
        );
      // a parede já é um monte de cubos
      if (!isImp && (pzKind !== 'mosaic' || (!S.wallFill && S.wallView !== 'iso'))) objPane.appendChild(createSection(tl('many'), manyEls, { id: 'many', collapsed: S.manyN <= 1 }));

      // ---- câmera e giro do objeto ----
      // isométrica não tem lente (nem vertigem)
      const isoWall = pzKind === 'mosaic' && S.wallView === 'iso';
      const axis = (k) => ({ min: -100, max: 100, step: 1, value: Math.round(S[k] * 100), def: 0, unit: '%' });
      chips = [];
      const orbitRow = () => {
        orbit = createOrbit({
          label: tl('orbitBall'), turn: -S.az, elev: S.el, range: [-89, 89],
          onStart: () => history.record(),
          onChange: (a, e) => ((S.az = ((-a + 540) % 360) - 180), (S.el = e), showCam(), update(false)),
          onEnd: () => history.record(),
        });
        const box = document.createElement('div');
        box.className = 'da-cam';
        const list = document.createElement('div');
        list.className = 'da-views';
        for (const id of Object.keys(VIEW)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'da-chip';
          b.textContent = viewWord(id);
          chips.push([b, id]);
          b.addEventListener('click', () => (history.record(), stopSpin(), flyTo({ az: VIEW[id][0], el: VIEW[id][1], yaw: 0 })));
          list.append(b);
        }
        paintChips();
        box.append(orbit.el, list);
        return box;
      };
      const touring = canTravel(S.shape) && S.camMove === 'journey' && !still;
      const camEls = [
        // a figura impossível só fecha de um ângulo: a câmera não dá a volta nela
        ...(touring || isImp ? [] : [orbitRow()]),
        slider('zoom', 40, 300, 1, { fmt: pct, scale: 100, structural: false }),
        ...(touring || isImp ? [] : [hint(tl(matchMedia('(pointer: coarse)').matches ? 'camTouch' : 'camTip'))]),
        ...(touring || isImp
          ? []
          : [
              slider('az', -180, 180, 1, { fmt: deg, structural: false }),
              slider('el', -89, 89, 1, { fmt: deg, structural: false }),
              slider('yaw', -180, 180, 1, { fmt: deg, structural: false }),
            ]),
        // à mão a câmera fica parada (quem gira é a pessoa)
        ...(handActive()
          ? []
          : [
              seg('camMove', [...(canTravel(S.shape) ? ['journey'] : []), 'none', 'vertigo', 'orbit', 'dive', 'roll'].filter((v) => (v !== 'vertigo' || !isoWall) && !(isImp && (v === 'vertigo' || v === 'orbit'))).map((v) => ({ value: v, label: tl('cm_' + v) })), { structural: false, after: () => buildSidebar() }),
              ...(touring && inked ? [seg('inkTour', toursOf(S.shape).map((v) => ({ value: v, label: inkWord(v) })), { label: inkWord('tour'), structural: false }), hint(growWord('tourHint'))] : touring ? [seg('growTour', GROW_TOURS.map((v) => ({ value: v, label: growWord(v) })), { label: growWord('tour'), structural: false }), hint(growWord('tourHint'))] : S.camMove !== 'none' ? [hint(tl('camMoveHint'))] : []),
            ]),
      ];
      objPane.appendChild(createSection(tl('camera'), camEls, { id: 'camera', collapsed: !canTravel(S.shape) }));
      const frameEls = [
        ...(isoWall || isImp ? [] : [slider('fov', 10, 110, 1, { fmt: deg, structural: false })]),
        slider('roll', -180, 180, 1, { fmt: deg, structural: false }),
        (place = createPad({
          label: tl('camPlace'), x: axis('offX'), y: axis('offY'),
          onChange: (x, y) => ((S.offX = x / 100), (S.offY = y / 100), update(false)),
        })).el,
      ];
      objPane.appendChild(createSection(tl('framing'), frameEls, { id: 'framing', collapsed: true }));

      // ================= FUNDO =================
      // a parede cheia tampa o fundo: ele fica parado
      const wallFull = pzKind === 'mosaic' && S.wallFill;
      const bgEls = [
        seg('bgMode', [
          { value: 'field', label: tl('field') },
          { value: 'cubes', label: tl('cubesBg') },
          { value: 'solid', label: tl('solid') },
          { value: 'none', label: tl('bgNone') },
        ], { structural: false, after: () => buildSidebar() }),
      ];
      const bgInk = [];
      if (S.bgMode === 'none') bgEls.push(hint(tl('bgNoneHint')));
      else
        bgInk.push(
          colorInput('bgColorLabel', () => patternState.background || S.palette.bg, (v) => {
            patternState.background = v;
            customized();
          })
        );
      if (S.bgMode === 'field') {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        bgInk.push(
          seg('bgColors', [
            { value: 'mono', label: tl('bgMono') },
            { value: 'theme', label: tl('bgTheme') },
          ], { structural: false, after: () => buildSidebar() })
        );
        g.append(
          slider('bgCells', 2, 80, 1, { structural: false, fmt: (v) => `${v} ${tl('perRow')}` }),
          toggle('bgFull', false),
          S.bgColors === 'mono' ? '' : slider('bgScale', 20, 300, 1, { fmt: (v) => `${(v / 100).toFixed(1)}×`, scale: 100, structural: false }),
          slider('bgTurb', 0, 100, 1, { fmt: pct, scale: 100, structural: false }),
          slider('bgFade', 0, 95, 1, { fmt: pct, scale: 100, structural: false }),
          select(
            'mirror',
            [
              { value: 'none', label: tl('mNone') },
              { value: 'h', label: tl('mH') },
              { value: 'v', label: tl('mV') },
              { value: 'quad', label: tl('mQuad') },
              { value: 'kaleido', label: tl('mKaleido') },
            ],
            false
          ),
        );
        bgEls.push(g);
      }
      if (S.bgMode === 'cubes') {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        g.append(
          slider('bgCubes', 4, 40, 1, { structural: false, fmt: (v) => `${v} ${tl('perRow')}` }),
          toggle('bgCubeShapes', false),
          slider('bgFade', 0, 95, 1, { fmt: pct, scale: 100, structural: false }),
        );
        bgEls.push(g);
      }
      bgPane.appendChild(createSection(tl('bgSection'), bgEls, { id: 'bg' }));
      if (bgInk.length) bgPane.appendChild(createSection(tl('bgInk'), bgInk, { id: 'colors' }));
      if (!wallFull && ['field', 'cubes'].includes(S.bgMode)) {
        const mv = [toggle('bgMove', false, () => buildSidebar())];
        if (S.bgMove)
          mv.push(
            createSegmented({
              label: tl('bgSpeed'),
              options: BG_SPEEDS.map((sp) => ({ value: sp.key, label: tl(sp.key) })),
              value: nearestSpeed(S.bgSpeed),
              onChange: (v) => {
                S.bgSpeed = BG_SPEEDS.find((sp) => sp.key === v).value;
                update(false);
              },
            }).el
          );
        bgPane.appendChild(createSection(tl('bgMotion'), mv, { id: 'tile-motion', lead: true }));
      }

      // formas do fundo (as do Azulejo; também é de onde o ícone "Aleatório" sorteia)
      if (S.bgMode === 'field') {
        const catalog = Object.fromEntries(ICON_SHAPES.filter((k) => SHAPES[k]).map((k) => [k, SHAPES[k]]));
        const handDrawn = (patternState.shapesAllowed || []).filter((k) => !catalog[k]);
        const shapesGrid = createShapeToggleGrid({
          forms: false,
          label: tl('bgShapes'),
          shapes: catalog,
          value: (patternState.shapesAllowed || []).filter((k) => catalog[k]),
          onChange: (value) => {
            patternState.shapesAllowed = [...value, ...handDrawn];
            customized();
            update(true);
          },
        });
        bgPane.appendChild(createSection(tl('bgShapes'), [shapesGrid.el], { id: 'shapes' }));
      }

      // ================= IMAGEM (os dois juntos) =================
      const imgEls = [
        toggle('grainOn', false, () => buildSidebar()),
      ];
      if (S.grainOn) {
        const g = document.createElement('div');
        g.className = 'ob-sub';
        g.append(slider('grain', 5, 100, 1, { fmt: pct, scale: 100, structural: false, label: tl('grainAmount') }));
        imgEls.push(g);
      }
      imgEls.push(toggle('caption', false));
      bgPane.appendChild(createSection(tl('finish2'), imgEls, { id: 'poster' }));
      // à mão, girar ou aproximar a imagem pronta tiraria a peça de baixo do dedo
      // vale pro objeto e pro fundo: aparece nos dois lados, sem precisar adivinhar onde está
      (panelTab === 'bg' ? bgPane : objPane).appendChild(createFinishSection({ state: S, update: () => update(false), rebuild: buildSidebar, over: true, always: true, moves: () => engine.isMoving() }));

      // ---- exportar ----
      recBtn = createButton({ label: engine.isRecording() ? tl('stop') : tl('record'), variant: 'primary', onClick: toggleVideo });
      pngBtn = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      exportSec = createExportSection({ ratio, video: true, from: 'object', toTexture: (long) => engine.exportPNG(long), extra: [hint(tl('loopHint')), ...createClearVideo({ name: () => fileName(t('tabObject')), seconds: clearSecs, loops: () => !!engine.loopPeriod(), locked: () => engine.isRecording() || engine.isStopping(), run: recordClear })] });
      const luckyBtn = createButton({ label: tl('lucky'), onClick: () => lucky() });
      sidebar.appendChild(panelTab === 'bg' ? bgPane : objPane);
      sidebar.appendChild(exportSec.el);
      const [savePreset, deletePreset] = presetActions.children;
      const dock = createDock({ history, preset: presetEls[0], savePreset, deletePreset, lucky: luckyBtn, other: [createGifButton({ canvas: () => canvas, name: () => fileName(t('tabObject')), seconds: () => engine.loopPeriod() || 4, whole: gifWhole, locked: () => engine.isRecording() })], png: pngBtn, video: recBtn, studio: { still: (long) => engine.exportPNG(long), canvas: () => canvas, seconds: () => engine.loopPeriod() || 6 } });
      sidebar.appendChild(dock);
      arrangePanel(sidebar, createSection);
      history.refresh();

      sidebar.scrollTop = scrollTop;
    }

    // "Estou com sorte": sorteia uma composição de pôster dentro de faixas
    // que costumam funcionar (nada de câmera dentro do objeto etc.)
    // cada toque vale por si: um toque novo no meio encerra o anterior
    let luckyTurn = 0;
    async function lucky() {
      history.record();
      const turn = ++luckyTurn;
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected, tries: isTouch() ? 2 : 5 });
      } finally {
        history.resume();
      }
      if (turn !== luckyTurn || !canvas.isConnected) return;
      buildSidebar();
      history.record();
    }
    const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
    // a soma do que a Sorte juntou: peças do cubo vezes as cópias. No celular
    // cabe menos, senão a placa de vídeo cai
    function lighten() {
      const room = isTouch() ? 420 : 3000;
      const inner = (n) => Math.max(0, n - 2);
      const pieces = (n, h) => n * n * h - inner(n) ** 2 * inner(h);
      if (S.puzzle === 'mosaic') return void (isTouch() && (S.mosaicN = Math.min(S.mosaicN, 9)));
      while (S.manyN > 1 && pieces(S.cubeN, S.cubeH) * S.manyN > room) S.manyN--;
      if (isTouch() && S.cubeN > 8) S.cubeN = S.cubeH = 8;
      if (isTouch() && S.bgMode === 'cubes' && pieces(S.cubeN, S.cubeH) * S.manyN > 150) S.bgMode = 'field';
    }
    // a Sorte no scan: outro jeito, outra cor, outro ângulo. O arquivo fica
    function rollScan(rng, pick, r) {
      const info = engine.scanInfo();
      Object.assign(S, {
        scanLook: pick([...(info.mesh ? ['skin'] : []), 'points', 'points', 'blocks', ...(info.normals ? ['tiles'] : [])]),
        scanColor: info.color ? pick(['photo', 'photo', 'photo', 'height', 'light']) : pick(['height', 'light']),
        scanShape: pick(['disc', 'random', 'none', 'diamond', 'triangle']),
        scanN: Math.round(r(20, 160)), scanSize: r(0.7, 1.5), scanVary: r(0, 1.2), scanRes: Math.round(r(16, 70)), scanCell: Math.round(r(2, 7)),
        scanContrast: r(0.9, 1.6), scanDither: r(0.2, 1), scanLow: 0, scanHigh: 1, scanSliceOn: rng() < 0.25, scanSlices: Math.round(r(12, 60)),
        scanScatter: rng() < 0.2 ? r(0.1, 0.8) : 0, scanWaveOn: rng() < 0.25, scanWave: r(0.2, 0.8), scanSweep: rng() < 0.3, scanPace: r(0.6, 1.4),
        az: Math.round(r(20, 70)), el: Math.round(r(15, 50)), zoom: r(1, 1.4), fov: Math.round(r(20, 60)), bgMode: 'solid', speed: 0, manyN: 1, flatOn: false, camMove: rng() < 0.2 ? 'orbit' : 'none', seed: Math.floor(r(1, 999)),
      });
      if (S.scanLook === 'tiles') S.scanN = Math.round(r(6, 30));
      rollFinish(S, 0.2, rng);
      update(true);
      layout();
    }
    // a Sorte na estrutura: outra planta, outro jeito e outro caminho
    function rollGrow(rng, pick, r) {
      const bare = rng() < 0.15;
      Object.assign(S, {
        growN: Math.round(r(25, 130)), growTurn: r(0.25, 1), growTall: r(0.25, 0.9), growSpread: r(0.3, 0.9), growLine: r(0.6, 1.8),
        growTilesOn: !bare, growTiles: r(0.25, 0.9), growShape: rng() < 0.6 ? 'random' : pick(iconOptions().map((o) => o.value).filter((v) => v !== 'none')), growStyle: pick(['mix', 'mix', 'solid', 'outline', 'double']),
        growSize: r(0.8, 1.15), growBig: Math.round(r(4, 30)), growSheets: Math.round(r(0, 10)), growFog: r(0.25, 0.7), growCut: 0,
        growCycle: true, growPulse: bare || rng() < 0.6, growSpin: rng() < 0.3, growTour: pick(GROW_TOURS), camMove: 'journey',
        fov: Math.round(r(20, 50)), zoom: 1, offX: 0, offY: 0, yaw: 0, roll: 0, speed: 0, bgMode: 'solid', manyN: 1, flatOn: false, seed: Math.floor(r(1, 999)),
      });
      rollFinish(S, 0.2, rng);
      update(true);
      buildSidebar();
      layout();
    }
    // a Sorte nos quatro de tinta: muda o desenho, a organização e o caminho
    function rollInk(rng, pick, r) {
      const some = (n, a) => [...a].sort(() => rng() - 0.5).slice(0, n);
      const own = {
        marks: () => ({
          markLayout: pick(['split', 'split', ...MARK_LAYOUTS]), markN: Math.round(r(5, 34)), markDepth: Math.round(r(2, 5)), markUneven: rng() < 0.6 ? r(0.15, 0.7) : 0, markSize: r(0.85, 1.15), markGaps: rng() < 0.4 ? r(0.2, 0.55) : 0, markForms: Math.round(r(1, 4)),
          markDraw: pick(['mix', 'mix', ...MARK_DRAWS]), markShape: 'random', markKinds: Math.round(r(4, 20)), markLayers: Math.round(r(2, 5)), markFill: pick(['mix', 'mix', 'outline', 'solid']), markWeight: r(0.6, 1.8),
          markMorph: Math.round(r(2, 6)), markTurn: rng() < 0.7, markField: rng() < 0.4 ? r(0.3, 1) : 0, markWave: r(0.7, 3), markBand: rng() < 0.2, markLift: r(0.2, 1), markRelief: rng() < 0.3 ? r(0.3, 1.2) : 0,
        }),
        hatch: () => ({ hatchShape: pick(['mix', 'mix', ...HATCH_SHAPES]), hatchN: Math.round(r(8, 26)), hatchLooks: Math.round(r(3, 6)), hatchFrame: rng() < 0.6, hatchGuides: rng() < 0.7 ? r(0.2, 1.2) : 0, hatchFill: pick(['lines', 'lines', 'lines', 'dots', 'cross']), hatchGap: r(0.25, 1), hatchLine: r(0.35, 0.7), hatchDrift: r(0, 0.7), hatchLift: r(0.2, 1) }),
        figures: () => ({ figList: some(Math.round(r(2, 4)), FIGURES.filter((k) => k !== 'scan')).join(','), figN: Math.round(r(35, 90)) * 100, figScatter: r(0.2, 1.4), figDust: r(0, 0.5), figMarks: pick(['signs', 'signs', ...FIG_MARKS]), figShape: 'random', figSize: r(0.6, 1.15), figWeight: r(0.7, 1.5), figColor: pick(FIG_COLORS), figSnap: rng() < 0.3, figCell: r(0.35, 0.7), figBand: rng() < 0.3 }),
        pipes: () => ({ pipeN: Math.round(r(10, 45)), pipeGrid: Math.round(r(9, 22)), pipeDeep: r(0.3, 1.1), pipeTurn: r(0.15, 0.8), pipeThick: r(0.3, 0.9), pipeSquare: rng() < 0.35, pipeJoint: pick(PIPE_JOINTS), pipeLook: pick(PIPE_LOOKS), pipeOne: rng() < 0.15, pipeFog: r(0.1, 0.6), pipeTogether: Math.round(r(1, 6)), pipeEnd: pick(PIPE_ENDS) }),
      }[S.shape]();
      Object.assign(S, own, {
        inkDur: Math.round(r(14, 28)), inkMix: 'auto', inkTour: S.shape === 'figures' ? pick(['around', 'around', 'tilt']) : pick(toursOf(S.shape)), camMove: S.shape === 'figures' || rng() < 0.5 ? 'journey' : 'none',
        az: 0, el: S.shape === 'figures' ? 8 : 0, zoom: 1, offX: 0, offY: 0, yaw: 0, roll: 0, speed: 0, bgMode: 'solid', manyN: 1, flatOn: false, seed: Math.floor(r(1, 999)),
      });
      rollFinish(S, 0.2, rng);
      update(true);
      buildSidebar();
      layout();
    }
    function rollLucky() {
      presetSel = '';
      // o que a peça impossível e a parede desligam não sobra pro próximo
      S.motion = true;
      if (!S.speed) S.speed = DEFAULT_STATE.speed;
      const rng = createRng(randomSeed());
      const pick = (arr) => arr[Math.floor(rng() * arr.length)];
      const r = (a, b) => a + rng() * (b - a);
      applyTheme(freshTheme(themes, rng), themes);
      S.inkOverride = null;
      if (S.shape === 'scan') return rollScan(rng, pick, r);
      if (S.shape === 'grow') return rollGrow(rng, pick, r);
      if (isInk(S)) return rollInk(rng, pick, r);
      if (S.shape !== 'obj') S.shape = 'rubik';
      S.cubeN = pick([2, 3, 3, 3, 4, 5, 7]);
      // metade das vezes cubo; senão uma das silhuetas; às vezes torre
      S.puzzle = fresh('objeto', ['cube', 'cube', 'cube', 'cube', 'skewb', 'pyramid', 'impossible'], { rnd: rng });
      S.silhouette = rng() < 0.45 ? 'cube' : pick(PUZZLE_SILS[S.puzzle].length ? PUZZLE_SILS[S.puzzle] : ['cube']);
      S.voidCube = S.puzzle === 'cube' && rng() < 0.15;
      S.impVariant = fresh('impossivel', IMPOSSIBLE_KINDS, { rnd: rng });
      S.impSize = Math.round(r(4, 7));
      S.cubeH = rng() < 0.7 ? S.cubeN : Math.min(MAX_N, S.cubeN + Math.round(r(1, 4)));
      S.rubikAlgo = pick(['random', 'random', 'checker', 'stripes', 'cross', 'spiral']);
      S.scramble = Math.round(r(4, 30));
      S.turnPartial = rng() < 0.5 ? 0 : r(0.15, 0.5);
      S.explode = rng() < 0.6 ? r(0, 0.1) : r(0.2, 0.8);
      S.apart = rng() < 0.4;
      S.swapCount = Math.round(r(1, S.cubeN * 3));
      S.swapLift = Math.round(r(1, 3));
      S.stickerMode = rng() < 0.75 ? 'face' : 'ramp';
      S.faces = S.faces.map((f) => ({ ...f, div: Math.round(r(4, 14)) }));
      S.algorithm = pick(['band', 'random', 'peel', 'burst']);
      S.gradPos = r(0.3, 0.7);
      S.gradWidth = r(0.1, 0.6);
      S.dither = r(0.1, 0.6);
      S.az = Math.round(r(-180, 180));
      S.el = Math.round(r(-60, 60));
      S.fov = Math.round(r(20, 60));
      S.zoom = r(0.85, 1.4);
      S.bgMode = rng() < 0.7 ? 'field' : 'solid';
      S.bgCells = Math.round(r(14, 48));
      S.bgFade = r(0.3, 0.75);
      S.seed = Math.floor(r(1, 999));
      // às vezes uma imagem no cubo. A foto da pessoa, se está ligada, fica
      const keepPhoto = S.photoSrc === 'mine' && hasPhotos() && (S.photoOn || S.mosaicPic === 'photo');
      S.photoOn = S.puzzle === 'cube' && (keepPhoto || rng() < 0.18);
      if (!keepPhoto) {
        S.photoSrc = 'kata';
        S.photoArt = Math.floor(r(0, 6));
        S.photoSides = rng() < 0.6 ? 'each' : 'same';
        Object.assign(S, { photoZoom: 1, photoX: 0, photoY: 0 });
      }
      if (S.photoOn) {
        S.photoMode = rng() < 0.5 ? 'whole' : 'shapes';
        if (S.photoMode === 'shapes') S.cubeN = S.cubeH = pick([8, 10, 12]);
        S.scramble = Math.round(r(3, 9)); // pouco embaralhado: ainda dá pra ver a imagem
        S.az = pick([-1, 1]) * Math.round(r(20, 45));
        S.el = Math.round(r(12, 32));
        S.fractal = false;
      }
      // de vez em quando, um dos efeitos novos
      S.flatOn = rng() < 0.15;
      S.manyN = rng() < 0.15 ? pick([3, 4, 5, 7]) : 1;
      S.manyLayout = pick(['grid', 'ring', 'row']);
      S.camMove = rng() < 0.2 ? pick(['vertigo', 'orbit', 'dive']) : 'none';
      if (rng() < 0.15) S.bgMode = 'cubes';
      rollFinish(S, 0.2, rng);
      // de vez em quando, a parede inteira de cubos
      if (S.shape === 'rubik' && rng() < 0.12) {
        const iso = rng() < 0.5;
        Object.assign(S, { puzzle: 'mosaic', photoOn: false, wallFill: true, wallView: iso ? 'iso' : 'front', az: iso ? 45 : 0, el: iso ? 35.264 : 0, yaw: 0, roll: 0, speed: 0, zoom: 1, camMove: 'none', manyN: 1, turnAnim: true, motion: true });
        S.mosaicN = Math.round(iso ? r(5, 10) : r(8, 16));
        S.mosaicPic = keepPhoto ? 'photo' : pick(['photo', 'photo', 'pattern', 'one']);
        S.photoMode = rng() < 0.3 ? 'whole' : 'shapes';
        S.mosaicShape = Math.floor(r(0, 20));
        S.wallOrder = pick(['wave', 'wave', 'together', 'shuffle']);
      }
      // a pirâmide e as outras peças ocupam mais o quadro que o cubo: zoom
      // alto cortava a forma na borda
      if (S.shape !== 'rubik' || (S.puzzle || 'cube') !== 'cube') S.zoom = Math.min(S.zoom, 1.05);
      lighten();
      update(true);
    }

    async function loadObjFile(file) {
      try {
        S.modelUp = await engine.setModelFile(file);
        S.shape = 'obj';
        // o modelo usa só o lado 0: seleção de um lado do cubo não vale aqui
        S.faceSel = 'all';
        update(true);
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('objFail'), { kind: 'error' });
      }
    }

    // sai do quebra-cabeça pro scan: fundo liso e parado, que o lugar já é cheio
    let beforeScan = null;
    const CAM_KEYS = ['bgMode', 'az', 'el', 'zoom', 'speed', 'light', 'fov', 'offX', 'offY', 'yaw', 'roll', 'camMove'];
    const CALM = {
      scan: { az: 45, el: 30, zoom: 1.2, light: 0.6 },
      grow: { az: 32, el: 20, zoom: 1, light: 0.4, fov: 32, offX: 0, offY: 0, camMove: 'journey' },
      marks: { az: 0, el: 0, zoom: 1, fov: 30, offX: 0, offY: 0, camMove: 'journey', inkTour: 'tilt' },
      hatch: { az: 0, el: 0, zoom: 1, fov: 30, offX: 0, offY: 0, camMove: 'none', inkTour: 'tilt' },
      figures: { az: 0, el: 8, zoom: 1, fov: 34, offX: 0, offY: 0, camMove: 'journey', inkTour: 'around' },
      pipes: { az: 0, el: 0, zoom: 1, light: 0.75, fov: 55, offX: 0, offY: 0, camMove: 'none', inkTour: 'around' },
    };
    function goShape(v) {
      history.record();
      const from = S.shape;
      if (v !== from && CALM[from]) {
        // veio de preset ou de recarga: não há vista guardada, vale a de fábrica
        Object.assign(S, beforeScan || Object.fromEntries(CAM_KEYS.map((k) => [k, DEFAULT_STATE[k]])));
        beforeScan = null;
      }
      if (v !== from && CALM[v]) {
        beforeScan = Object.fromEntries(CAM_KEYS.map((k) => [k, S[k]]));
        Object.assign(S, { bgMode: S.bgMode === 'none' ? 'none' : 'solid', yaw: 0, roll: 0, speed: 0, ...CALM[v] });
        engine.setPaused(false);
        // cresce do começo
        if (canTravel(v)) engine.setTime(0);
      }
      if (!canTravel(v) && S.camMove === 'journey') S.camMove = 'none';
      if (v !== from) presetSel = ''; // outro tipo já não é o preset
      S.shape = v;
      S.faceSel = 'all';
      update(true);
      layout();
      buildSidebar();
      history.record();
    }
    // entrou no scan sem um scan próprio: o cartão mostra como trazer o seu
    const pickScan = scanPicker((list) => loadScanFiles(list));
    root.append(pickScan);
    let startEl = null;
    let sampleOk = false;
    let madeHere = null; // o que foi escaneado aqui, pra poder baixar
    function paintStart() {
      startEl?.remove();
      startEl = null;
      if (S.shape !== 'scan' || sampleOk || engine.scanInfo().own) return;
      startEl = scanStart({ canCam: canScanRoom(), canLive: liveOk, onCam: goRoom, onLive: goLive, onOpen: () => pickScan.click(), onSample: () => ((sampleOk = true), paintStart()) });
      previewWrap.append(startEl);
    }
    let liveOk = false;
    canScanLive().then((ok) => ok && engine && ((liveOk = true), buildSidebar()));
    async function openScan(read) {
      try {
        const src = await read();
        if (!engine || !src) return src === null && showToast(scanWord('live_empty'), { kind: 'error' });
        engine.setScan(src);
        madeHere = src.here ? src : null;
        // cômodo fechado visto de fora: as paredes da frente saem do caminho
        S.scanFront = engine.scanInfo().roomy;
        // mancha de splat costuma vir de ponta-cabeça
        S.modelUp = src.points?.splat ? '-y' : 'y';
        if (!src.parts && S.scanLook === 'skin') S.scanLook = 'points';
        if (S.shape === 'scan') (update(true), buildSidebar());
        else goShape('scan');
      } catch (err) {
        console.warn(err);
        if (engine) showToast(scanWord(err?.code && scanWord(err.code) ? err.code : 'scan_bad'), { kind: 'error' });
      }
    }
    const goLive = () =>
      openScan(async () => {
        const got = await scanLive({ colors: S.palette.colors, words: scanWord });
        // quem escaneia de dentro do quarto pega o teto: já abre sem ele
        if (got) Object.assign(S, { scanLow: 0, scanHigh: 0.86 });
        return got && { ...got, here: true };
      });
    const goRoom = () =>
      openScan(async () => {
        const got = await scanRoom({ colors: [...S.palette.colors, '#f1eec0', '#ea4530', '#3aa1d8'].slice(0, 3) });
        return got && { ...got, here: true };
      });
    const keepScan = async () => madeHere && downloadBlob(await scanGlb(madeHere), `kata-scan-${madeHere.name}.glb`);
    async function loadScanFiles(list) {
      // .stl, e .obj sem foto nem cor: seguem no Modelo de sempre
      const stl = list.find((f) => /\.stl$/i.test(f.name));
      if (stl) return loadObjFile(stl);
      let done;
      showToast(scanWord('reading'), { duration: 60000, until: new Promise((ok) => (done = ok)) });
      await new Promise((ok) => setTimeout(ok, 60)); // o aviso aparece antes da conta
      const obj = list.length === 1 && /\.obj$/i.test(list[0].name) ? list[0] : null;
      await openScan(() => readScan(list));
      done();
      if (obj && engine && !engine.scanInfo().color) await loadObjFile(obj);
    }

    // arrastar o arquivo direto no preview
    previewWrap.addEventListener('dragover', (e) => e.preventDefault());
    previewWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      const files = [...(e.dataTransfer?.files || [])];
      if (files.some(isScanFile)) loadScanFiles(files);
      else usePhotos(files);
    });

    // a mesma câmera na mão do Dataviz: rodinha, dois dedos, Shift e as vistas
    const VIEW = { iso: [-45, 35], top: [0, 89], front: [0, 0], side: [-90, 0] };
    const showCam = () => {
      orbit?.set(-S.az, S.el);
      paintChips();
      place?.set?.(Math.round(S.offX * 100), Math.round(S.offY * 100));
      for (const [k, scale] of [['az', 1], ['el', 1], ['yaw', 1], ['zoom', 100]]) if (sliders[k]) sliders[k].ctl.value = Math.round(S[k] * scale);
      view.paint();
    };
    let flying = 0;
    // escolheu uma vista: o giro sozinho para, senão ela se perde na hora
    function stopSpin() {
      if (!S.speed) return;
      S.speed = 0;
      if (sliders.speed) sliders.speed.ctl.value = 0;
    }
    // o reflexo precisa de chão: ao ligar, o objeto sobe um pouco; ao desligar, volta
    let floorFrom = null;
    const FLOOR = { zoom: 0.84, offY: 0.24 };
    function roomForFloor() {
      if (S.reflectOn && !S.offY && S.zoom >= 1) ((floorFrom = { zoom: S.zoom, offY: S.offY }), flyTo(FLOOR));
      else if (!S.reflectOn && floorFrom && S.zoom === FLOOR.zoom && S.offY === FLOOR.offY) (flyTo(floorFrom), (floorFrom = null));
    }
    function flyTo(to, tour = false) {
      cancelAnimationFrame(flying);
      // pediu uma vista: a câmera sai da viagem e fica nela
      if (S.camMove === 'journey' && 'az' in to && !tour) {
        S.camMove = 'none';
        buildSidebar();
      }
      const from = Object.fromEntries(Object.keys(to).map((k) => [k, S[k]]));
      const t0 = performance.now();
      const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const step = (now) => {
        const p = quick ? 1 : Math.min(1, (now - t0) / 380);
        const e = 1 - (1 - p) ** 3;
        for (const k in to) {
          const turns = k === 'az' || k === 'yaw';
          const d = turns ? ((to[k] - from[k] + 540) % 360) - 180 : to[k] - from[k];
          S[k] = turns ? ((from[k] + d * e + 540) % 360) - 180 : from[k] + d * e;
          if (p === 1) S[k] = to[k];
        }
        showCam();
        update(false);
        if (p < 1) flying = requestAnimationFrame(step);
        else (buildSidebar(), history.record());
      };
      flying = requestAnimationFrame(step);
    }
    queueMicrotask(() => (paintView = () => view.paint()));
    const view = createStageView({
      stage: previewWrap, area: () => canvas, range: [0.4, 3], history, views: ['iso', 'top', 'front'],
      zoom: () => S.zoom,
      setZoom: (z, u, v) => {
        // o ponto embaixo do mouse não sai do lugar
        const k = z / S.zoom;
        const [mx, my] = [(u - 0.5) * 2, (0.5 - v) * 2];
        S.offX = Math.max(-1, Math.min(1, mx - (mx - S.offX) * k));
        S.offY = Math.max(-1, Math.min(1, my - (my - S.offY) * k));
        S.zoom = z;
        showCam();
        update(false);
      },
      pan: (du, dv) => {
        S.offX = Math.max(-1, Math.min(1, S.offX + du * 2));
        S.offY = Math.max(-1, Math.min(1, S.offY - dv * 2));
        showCam();
        update(false);
      },
      fly: (id) => (stopSpin(), flyTo({ az: VIEW[id][0], el: VIEW[id][1], yaw: 0 })),
      home: () => {
        // cada tipo tem a sua vista de abertura
        const wall = S.shape === 'rubik' && S.puzzle === 'mosaic';
        const from = wall ? (S.wallView === 'iso' ? { az: 45, el: 35.264, zoom: 1 } : { az: 0, el: 0, zoom: 1 }) : CALM[S.shape] || {};
        flyTo(Object.fromEntries(['az', 'el', 'yaw', 'zoom', 'offX', 'offY'].map((k) => [k, from[k] ?? DEFAULT_STATE[k]])), true);
      },
    });
    previewWrap.classList.add('can-turn');

    // arrastar no preview gira a câmera (az/el), igual orbitar
    let drag = null;
    previewWrap.addEventListener('pointerdown', (e) => {
      // empurrar ligado: o dedo empurra as peças em vez de girar a câmera
      if (S.push && e.pointerType === 'touch') return;
      // câmera em viagem: a mão só espia, o caminho continua
      const spy = engine.touring() && !engine.isPaused();
      drag = { x: e.clientX, y: e.clientY, az: S.az, el: S.el, spy: spy && engine.peekAt() };
      previewWrap.setPointerCapture(e.pointerId);
    });
    previewWrap.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (drag.spy) return engine.peek(drag.spy.az - (e.clientX - drag.x) * 0.4, drag.spy.el + (e.clientY - drag.y) * 0.4);
      S.az = ((((drag.az - (e.clientX - drag.x) * 0.4 + 180) % 360) + 360) % 360) - 180;
      S.el = Math.max(-89, Math.min(89, drag.el + (e.clientY - drag.y) * 0.4));
      showCam();
      update(false);
    });
    const endDrag = (e) => {
      if (drag?.spy) engine.peek(null);
      if (drag && S.burstOn && e.type === 'pointerup' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) engine.burst();
      drag = null;
    };
    previewWrap.addEventListener('pointerup', endDrag);
    previewWrap.addEventListener('pointercancel', endDrag);

    buildSidebar();
    view.paint();
    layout();
    update(true);
    engine.start();

    const onResize = () => layout();
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    const offStage = watchStage(stage, () => onResize());
    cleanupResize = () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      offStage();
      view.destroy();
      cancelAnimationFrame(flying);
      window.removeEventListener('keydown', onHandKey);
    };
    cleanupLang = onLangChange(() => {
      buildSidebar();
      update(false);
    });

    // atalho pra testes/automação: window.__kataObject
    // veio de "Levar pro Objeto" em outra aba: vira a foto do cubo
    const sent = takePendingImage('object');
    if (sent) usePhotos([sent]);
    window.__kataObject = { state: S, engine, update, buildSidebar, layout, loadModelFile: loadObjFile, loadScanFiles };
    cleanupCombos = () => destroyers.forEach((d) => d());
  },

  unmount() {
    // solta o motor e o painel que o atalho de teste segurava
    if (window.__kataObject) delete window.__kataObject;
    cleanupLang?.();
    cleanupResize?.();
    cleanupCombos?.();
    cleanupHistory?.();
    cleanupLang = cleanupResize = cleanupCombos = cleanupHistory = null;
    engine?.dispose();
    engine = null;
  },
};

