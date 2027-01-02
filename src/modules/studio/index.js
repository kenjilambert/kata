// Studio: fotos por baixo, efeitos em sequência por cima, nas cores e nas
// formas do Kata. Mesmo painel das outras abas, com a lista de efeitos no meio.
import { freshTheme, remember, stale } from '../../core/shuffle.js';
import { saveVector as saveSvgFile } from '../../core/vector.js';
import { track } from '../../core/usage.js';
import { FILL_VALUE, fillRatio, fillOption, fitPreview, watchStage } from '../../ui/fillFormat.js';
import { showGlFail } from '../../ui/glFail.js';
import { t, getLang, onLangChange, forTouch, words, pick, langNow, dateLang, say } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { cleanForms } from '../../core/shapeForm.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themeNow, putTheme, themePreviewColorsFor } from '../../core/themes.js';
import { downloadBlob } from '../../core/export.js';
import { getPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { hooks, isDesktop } from '../../core/desktop.js';
import { takePendingImage, listGallery, openTab } from '../../core/gallery.js';
import { STUDIO_TOOLS } from '../../core/nicknames.js';
import { workPhotos, loadWork, wasReloaded } from '../../core/work.js';
import { isSimple, setSimple, readMode, easyStyles } from './simple.js';
import { noteLastPhoto, lastPhoto, lastPhotoId } from '../../core/lastPhoto.js';
import { savePhoto, loadPhoto, shrinkPhoto, photoIdsIn, dropUnusedPhotos } from '../../core/photos.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { showToast } from '../../ui/toast.js';
import { leave } from '../../ui/motion.js';
import { paletteFromPattern } from '../object-3d/palettes.js';
import { allShapeDefs, createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage, imageName } from '../../core/saveImage.js';
import { createGifButton } from '../../ui/gifButton.js';
import { releaseHold } from '../../ui/holdPlace.js';
import { foldIn } from '../../ui/motion.js';
import { createDock } from '../../ui/dock.js';
import { isVideoFile } from '../texture/video.js';
import { isProject, bringProject } from '../../ui/projectRow.js';
import { plainWord, fxWords, wordHit } from './search.js';
import { openClipFile, clipControls } from '../../ui/clipTools.js';
import { createPhotoEngine, SAMPLES, isXerox, MAX_TEX } from './engine.js';
import { rowScroll } from '../../ui/rowScroll.js';
import { EFFECTS, FX, GROUPS, FAMILIES, PAINTED, CELLS, OWN_DOTS, cleanDots, hasCenter, PATTERNS, PATTERN_GROUPS, P, WHERE, MAX_STACK, newMask, makeFx, angleFor, cleanStack, randomValues, visible, needsMotion, paramIndex } from './effects.js';
import { createTilt } from './tilt.js';
import { heightsOf, reliefStl, blockText } from '../../core/relief.js';
import { STYLES, STYLE_GROUPS, recipe, mixLocked, mutate } from './styles.js';
import { OPEN_PHOTO, openingLayers, openingStack, examplePhoto, oldOpening, isOpeningStack, isExample, coverOf, nextCover, inkFor } from './opening.js';
import { COVER_TONES } from './covers.js';
import { isOff, isTwoWay, offOf, lookOf as knobLook, muted, pairs, parents, partOf, sideOf, turn as turnKnob, turnPart, workOrder } from './knobs.js';
import { stepPick, swatchStrip, switchPill, switchRow, tileRow } from './fxRows.js';
import { createDial } from '../../ui/controls/dial.js';
import { createPad } from '../../ui/controls/pad.js';
import { createSpan } from '../../ui/controls/span.js';
import { scoreResult, hexToRgb, toneRamp, swapRamp } from './dither.js';
import { openSound } from './sound.js';
import { openStage } from './stage.js';
import { plateOf, platesPdf, placeArt } from './print.js';
import { FILES, makePsd, psdSize, makeVector, makeTile, showTile } from './files.js';
import { activeBrand, getBrand } from '../../core/brand.js';
import { buildLink } from '../../core/share.js';
import { dayOf, dayRoll, takeDaily, DAILY_HASH } from '../../core/daily.js';
import { readPhoto, readShape, drawPlan, paintPlan, planSvg } from './blueprint.js';
import { LAYOUTS, posterPieces, readable } from './poster.js';
import { isPiece, isText, PIECE, pieceId, newText as textPiece, newForm, newDraw, isDraw, cleanPiece, drawText, drawForm, drawStrokes, unitOf, MAX_TEXT } from './pieces.js';
import { WORDS } from './words.js';
import { PRO, newPage, cleanPage, pagePixels, swapUnit, PAGE_SIZES, edges, alignMoves, spreadMoves, LOOKS, drawHistogram, readCube, cubeCanvas } from './pro.js';
import { FINISH_NAME } from './controls-more.js';
import { readData, dataCanvas, textData, dataKey, cleanData, DATA_TEXT, MAX_DATA } from './data.js';
import { createHands, handState, HAND_TOOLS } from './hands.js';
import { cleanMesh, cleanTrail, meshMoved, meshResize, HANDS, newTrail } from './warp.js';
import { cleanTracks, LAYER_PARAMS } from './timeline.js';
import { createTimeline } from './timeline-ui.js';
import { createNodes } from './nodes.js';
import { packShapes, openShapes } from './shapepack.js';
import { extractPaletteFromBlob } from '../../core/imagePalette.js';
import { rowOf, freeze, tidy, drop, grow, dupe, branched, outOf, startOf, link, IN } from './links.js';
import { createPanels, flyTo, shotOf } from './panels.js';
import { canMove } from '../../ui/motion.js';
import { readFormula, FORMULA_DEFAULT, FORMULA_IDEAS, FORMULA_MAX } from './formula.js';
import { DOT_IDEAS, dotBoard } from './dots.js';
import { listMine, saveMine, dropMine } from './mine.js';
import { createCurve } from './curve.js';
import { CURVE_FLAT } from './effects-more.js';
import { MOD_WAYS, canMod, wayOf, isTimed } from './modulate.js';
import { LIGHT, STYLE, CROPS, zeros, newLayer } from './layer.js';
import { MASK, WARPS, toLayer, maskForLayer, packMask } from './place.js';
import { createHandles, turn, inside, snapFrame, fitFrame } from './handles.js';
import { createPrefs, paintBack, cleanGuides, showUnit, fromUnit } from './prefs.js';
import { createGuidesMenu } from './prefsPanel.js';
import { openSettings, lendSettings } from '../../ui/settings.js';
import { createRulers } from './rulers.js';
import { createGhost } from './ghost.js';
import { createMidi } from './midi.js';
import { macWords, macKeys } from '../../core/keys.js';
import { openShortcuts } from '../../ui/shortcuts.js';
import { newGrid, GRID_RANGES, gridOf, gridLines, gridPath } from './grid.js';
import { LAYS, LAY, arrange, keepPlace } from './layouts.js';
import { POSTERS, posterPattern, posterFrame, shufflePoster, pickPoster } from './posters.js';
import { SYSTEM_FONTS, addFont, loadFonts, ownFonts, hasFont, fontCss, OWN_FONT } from '../../core/fonts.js';
import { zipFiles } from '../../core/zip.js';
import { showWhile } from '../../ui/loader.js';
import { createCamera } from './camera.js';
import { together } from './together.js';
import { PHONE, PHONE_ICON, iconOnly, loose, toItems, roll, keepScroll, restoreScroll, createPager, createOptionStrip, createTabBar, openSheet } from '../../ui/phone.js';

const L = {
  pt: {
    clearAll: 'Apagar tudo', clearSure: 'Apagar todas as camadas e efeitos?', cleared: 'Tudo apagado. Desfazer traz de volta.', blank: 'Fundo',
    goFull: 'Avançado', goFullHint: 'Camadas, ferramentas, Nós e todos os efeitos.', goSimple: 'Studio simples', easyNone: 'Sem efeito', easySwap: 'Trocar a foto', mixFile: 'mistura', bringMode: 'Trazer de {m}', toEasy: 'Simples', keepIt: 'Cancelar', easyBig: 'Esta peça tem mais camadas ou efeitos. No Avançado dá pra mexer em cada um.', tab_nodes: 'Nós', toKnobs: 'Ajustes', ways: 'Modo de edição', mineNow: 'Usar minha foto', emptyNow: 'Começar vazio', shpSave: 'Salvar pacote', shpOpen: 'Abrir pacote', shpHint: 'O pacote leva as formas, inclusive as suas, a ordem e o tamanho de cada faixa.', shpBad: 'Esse arquivo não é um pacote de formas do Kata.', fromPhoto: 'Cores da foto', fromPhotoNone: 'Ponha uma foto na peça pra tirar as cores dela.', rect: 'Retângulo', addText: '+ Texto', tab_cam: 'Câmera', camOpen: 'Abrir câmera', camOpening: 'Abrindo a câmera', camAgain: 'Tirar outra', camShot: 'Tirar foto', camRec: 'Gravar vídeo', camStop: 'Parar de gravar', camWait: 'Esperar 3 segundos', camMic: 'Gravar com som', camFlip: 'Virar câmera', camClose: 'Fechar câmera', noCamera: 'Não achei nenhuma câmera neste aparelho.', addForm: '+ Forma', aboveFx: 'Por cima dos efeitos', fxMix: 'Opacidade do efeito', swapPhoto: 'Trocar foto', weight: 'Peso', align: 'Alinhar', al_0: 'Esquerda', al_1: 'Meio', al_2: 'Direita', track: 'Tracking', outline: 'Stroke', outlineInk: 'Cor do stroke', plate: 'Fundo do texto', platePad: 'Padding do fundo', hole: 'Foto dentro da letra', col: 'Uma letra embaixo da outra', anyInk: 'Outra cor', body: 'Tamanho da letra', formInk: 'Cor', zoomForm: 'Tamanho', tab_edit: 'Editar', tab_layers: 'Camadas', tab_presets: 'Presets', tab_colors: 'Cores', tab_format: 'Formato', tab_add: 'Adicionar', tab_fx: 'Efeitos', tab_light: 'Tom e cor', tab_brush: 'Pincel', tab_motion: 'Movimento', tab_plan: 'Blueprint', b_center: 'Centro', b_push: 'Empurrar', b_paint: 'Pintar', b_erase: 'Apagar', acts: 'Ações', harmony: 'Harmonia', undo: 'Desfazer', redo: 'Refazer', before: 'Segure pra ver sem efeitos', moreMenu: 'Mais', out: 'Salvar', toGallery: 'Abrir a Galeria', fxBefore: 'Aplicar antes', fxAfter: 'Aplicar depois', photos: 'Fotos', addPhoto: '+ Foto', upload: 'Enviar foto', video: 'Vídeo', camera: 'Câmera',
    photoHint: 'Também dá pra colar ou soltar na imagem. As fotos enviadas ficam neste navegador e não vão no link.',
    examples: 'Fotos de exemplo', s_blocks: 'Peças', s_mural: 'Azulejos', s_maze: 'Anéis', s_cube: 'Cubo', s_waves: 'Ondas', s_lens: 'Lente', s_wheel: 'Roda', s_eye: 'Olho', s_flower: 'Flor', s_marbles: 'Bolas', s_dunes: 'Dunas', s_cloth: 'Tecido', own: 'Sua foto', s_video: 'Vídeo', s_camera: 'Câmera',
    personLive: 'Só a pessoa', personBack: 'Atrás da pessoa',
    adjust: 'Luz e cor da camada', spot: 'Posição e corte', wide: 'Largura', tall: 'Altura', flipV: 'Espelhar na vertical', crop: 'Cortar', cl: 'Corte à esquerda', cr: 'Corte à direita', ct: 'Corte em cima', cb: 'Corte embaixo', light: 'Brilho', contrast: 'Contraste', shadows: 'Sombras', highlights: 'Luzes', sat: 'Saturação', temp: 'Temperatura', sharp: 'Nitidez', blurry: 'Blur', resetLight: 'Resetar ajustes', planOn: 'Desenhar em blueprint', planHint: 'Redesenha a foto ou uma forma do Azulejo como prancha técnica: contornos, eixos, medidas, sombra em hachura e corte. O SVG sai todo em linha editável.', planOf: 'O que desenhar', planPhoto: 'A foto', planShape: 'Uma forma', planWhich: 'Forma', planLines: 'Detalhe', planPaper: 'Onde', planSheet: 'Prancha', planOver: 'Em cima da foto', planHatch: 'Hachura', planDims: 'Medidas', planCut: 'Corte A–A', planAt: 'Altura do corte', planPaperC: 'Papel', planBlue: 'Azul de blueprint', planInk: 'Linha', planAuto: 'A que lê melhor', planSvg: 'O botão SVG baixa o blueprint em vetor. As medidas são as da imagem exportada.', pSource: 'Origem', pSize: 'Tamanho', pRatio: 'Formato', pDate: 'Data', pCut: 'Corte', pCenter: 'Centro', pDetail: 'Detalhe', hidden: 'Texto escondido', strong: 'Achar um corte forte', isLocked: 'A foto de baixo está travada.', sound: 'Mexer com o som', mic: 'Microfone', music: 'Música', soundOff: 'Parar o som', micOn: 'Ouvindo o microfone.', musicOn: 'Tocando {n}', soundHint: 'O grave engorda os pontos e o agudo limpa as áreas lisas. Com música, o vídeo sai com ela, até 60 segundos.', soundNeeds: 'Ponha um efeito de pontos, como Dither, pra ver o som mexer.', micFail: 'Não deu pra abrir o microfone.', musicFail: 'Não deu pra tocar este arquivo.', recipe: 'Receita', recipeSave: 'Baixar', recipeOpen: 'Abrir', recipeHint: 'A receita guarda efeitos, cores, textos e posições, sem as fotos. Abrir aplica na foto que está na tela.', recipeOk: 'Receita aplicada', recipeFail: 'Este arquivo não é uma receita do Studio.', fitIn: 'Caber inteira', bottom: 'Base', hideL: 'Esconder', showL: 'Mostrar', lockL: 'Travar no lugar', unlock: 'Destravar', double: 'Duplicar', downL: 'Levar pra baixo', quarter: 'Girar 90°', backHome: 'Resetar posição', layersFull: 'Já são 24 camadas, o limite. Apague uma pra somar outra.', factsShort: 'Dados', chosen: 'Escolhido', blend: 'Blend mode', op: 'Opacidade', tint: 'Tingir', zoom: 'Zoom', rot: 'Rotação', auto: 'Ajuste automático', neg: 'Negativo', flip: 'Espelhar na horizontal', cut: 'Tirar fundo', cutTol: 'Tolerância', shape: 'Cortar num ícone', shapeN: 'Qual ícone',
    frame: 'Enquadrar', del: 'Apagar camada', up: 'Trazer pra cima', play: 'Tocar', pause: 'Pausar',
    drag: 'Ferramentas', d_photo: 'Mover e ajustar', d_center: 'Mover o centro dos efeitos', d_push: 'Empurrar a imagem', d_paint: 'Pintar onde o efeito vale', d_erase: 'Apagar a pintura', dragHint: 'Clique numa foto, texto ou forma da imagem pra mover, escalar e girar. Dois cliques num texto pra escrever. Segure espaço pra mover o canvas.', paintHint: 'Pinte na imagem. Em cada efeito, Onde escolhe se ele vale dentro ou fora da pintura.', clearPaint: 'Apagar a pintura toda', nowPaints: '{n} agora só aparece dentro da área que você marcou.', centerHint: 'O centro é de onde saem anéis, lentes e redemoinhos.', pushHint: 'Arraste pra puxar a imagem, como tinta fresca.',
    brush: 'Tamanho do pincel', clearPush: 'Desfazer empurrões',
    styles: 'Estilos', effects: 'Efeitos', addFx: '+ Efeito', closeFx: 'Fechar lista', where: 'Onde', on: 'Ligar ou desligar', lock: 'Travar: a Sorte não mexe', shuffle: 'Sortear este efeito', remove: 'Tirar efeito', move: 'Mudar a ordem (arraste, ou setas do teclado)', dup: 'Repetir efeito',
    fxOn: 'Na sua imagem', noTheme: (n, many) => `${n}: ${many ? 'usam' : 'usa'} as cores da própria foto. O tema aparece em efeitos como Dither, Azulejo da foto e Glow.`, presetsHint: 'Exemplos prontos. Um clique troca os efeitos; Ctrl+Z volta.', fxHint: 'O de cima passa por cima dos outros. Arraste pra mudar a ordem.', fxNone: 'Sem efeito: a foto aparece como ela é.', fxFull: 'Já são 48 efeitos, o limite.', pattern: 'Padrão', more: 'Trocar padrão', less: 'Fechar padrões', letters: 'Letras do padrão',
    text: 'Texto', textOn: 'Texto na imagem', textBox: 'O que escrever', tMode: 'Letra', t_0: 'Foto dentro', t_1: 'Cor', t_2: 'Negativo', ink: 'Cor da letra', inkOut: 'Cor de fora', font: 'Fonte', f_kata: 'Kata (Space Grotesk)', f_sans: 'Do sistema', f_serif: 'Serifada', f_mono: 'Mono', size: 'Tamanho', x: 'Posição X', y: 'Posição Y', lead: 'Entrelinha', fit: 'Cada linha enche a largura', turn: 'Texto em pé', band: 'Faixa atrás', under: 'Efeitos passam no texto',
    shapes: 'Formas', shapesHint: 'As formas ligadas viram o dither e as peças.', colors: 'Cores', motion: 'Movimento', move_: 'Animar', speed: 'Velocidade', slow: 'Lenta', medium: 'Média', fast: 'Rápida', amount: 'Intensidade', drift: 'Balanço da foto',
    lucky: 'Sorte', notPhoto: 'Esse arquivo não é uma imagem, um vídeo nem um projeto do Kata.', bare_: 'Original', variations: 'Variações', varTitle: 'Escolha uma variação', varHint: 'A do meio é a de agora. Efeitos travados não mudam.', varAgain: 'Outras 8', close: 'Fechar',
    png: 'PNG', svg: 'SVG', record: 'Vídeo', recLoop: 'Gravando…', recAt: '{a} de {b} s', recFail: 'Não deu pra gravar o vídeo neste navegador.', pngFail: 'Não deu pra salvar o PNG.', waitRec: 'Espere o vídeo terminar de gravar.',
    svgLast: 'O SVG precisa do Dither como último efeito da lista.', svgWhere: 'Pro SVG, deixe o Dither valendo na imagem toda.', svgPoint: 'Pro SVG, desligue "Ponto vira ícone".', svgText: 'Pro SVG, ligue "Efeitos passam no texto".', svgMany: 'São pontos demais pra um SVG. Aumente o tamanho do ponto.',
    badPhoto: 'Não deu pra abrir essa imagem.', badVideo: 'Não deu pra abrir esse vídeo.', cameraFail: 'Não deu pra abrir a câmera. Libere o acesso no navegador.', lost: 'A foto dessa peça não está mais neste navegador. Pus um exemplo no lugar.', noSave: 'A foto abriu, mas não coube no navegador: ela some quando você fechar.', none: 'Não',
    custom: 'Sua mistura',
    posters: 'Com letras', postersHint: 'Cada um monta fotos, textos e formas em camadas soltas. Depois de aplicar, mexa em cada uma em Camadas.', posterColors: 'Usar as cores do preset', base: 'Base atrás da letra quando a foto atrapalha', layout: 'Composição', name: 'Nome', jp: 'Em japonês', num: 'Número', facts: 'Dados, um por linha', factsHint: 'O que vier depois de | vai pro lado direito.', fillFacts: 'Usar os dados desta peça', jpFont: 'Fonte do japonês', f_gothic: 'Sem serifa', f_mincho: 'Com serifa', sendFont: 'Enviar fonte', pcFonts: 'Do computador', pcPick: 'Escolha uma fonte', fontsHint: 'A fonte fica só neste navegador. O link leva o nome dela.', noFont: 'Esta peça usa a fonte {n}, que não está neste navegador. Envie ela pra ver igual.', fontFail: 'Não deu pra abrir essa fonte.', fontDenied: 'O navegador não liberou as fontes do computador.', bars: 'Cores das barras', barsMix: 'Trocar cores das barras', stamp: 'Cor do carimbo', clear: 'PNG sem fundo', inks: 'Um PNG por cor', inksBusy: 'Separando…', svgPoster: 'O SVG leva só o que está embaixo dos efeitos. Nas camadas, desligue Por cima dos efeitos.',
  },
  en: {
    clearAll: 'Clear all', clearSure: 'Clear every layer and effect?', cleared: 'All cleared. Undo brings it back.', blank: 'Background',
    goFull: 'Advanced', goFullHint: 'Layers, tools, nodes and every effect.', goSimple: 'Simple Studio', easyNone: 'No effect', easySwap: 'Change photo', mixFile: 'mix', bringMode: 'Bring from {m}', toEasy: 'Simple', keepIt: 'Cancel', easyBig: 'This piece has more layers or effects. You can edit each one in Advanced.', tab_nodes: 'Nodes', toKnobs: 'Controls', ways: 'Editing mode', mineNow: 'Use my photo', emptyNow: 'Start empty', shpSave: 'Save pack', shpOpen: 'Open pack', shpHint: 'The pack carries the shapes, yours included, their order and the size of each band.', shpBad: 'That file isn’t a Kata shape pack.', fromPhoto: 'Colors from photo', fromPhotoNone: 'Add a photo to the piece to take its colors.', rect: 'Rectangle', addText: '+ Text', tab_cam: 'Camera', camOpen: 'Open camera', camOpening: 'Opening the camera', camAgain: 'Take another', camShot: 'Take photo', camRec: 'Record video', camStop: 'Stop recording', camWait: 'Wait 3 seconds', camMic: 'Record with sound', camFlip: 'Switch camera', camClose: 'Close camera', noCamera: "Couldn't find a camera on this device.", addForm: '+ Shape', aboveFx: 'Above the effects', fxMix: 'Effect opacity', swapPhoto: 'Replace photo', weight: 'Weight', align: 'Align', al_0: 'Left', al_1: 'Center', al_2: 'Right', track: 'Tracking', outline: 'Stroke', outlineInk: 'Stroke color', plate: 'Text background', platePad: 'Background padding', hole: 'Photo inside the letters', col: 'Letters stacked', anyInk: 'Other color', body: 'Letter size', formInk: 'Color', zoomForm: 'Size', tab_edit: 'Edit', tab_layers: 'Layers', tab_presets: 'Presets', tab_colors: 'Colors', tab_format: 'Format', tab_add: 'Add', tab_fx: 'Effects', tab_light: 'Tone and color', tab_brush: 'Brush', tab_motion: 'Motion', tab_plan: 'Blueprint', b_center: 'Center', b_push: 'Push', b_paint: 'Paint', b_erase: 'Erase', acts: 'Actions', harmony: 'Harmony', undo: 'Undo', redo: 'Redo', before: 'See without effects', moreMenu: 'More', out: 'Save', toGallery: 'Open the Gallery', fxBefore: 'Apply earlier', fxAfter: 'Apply later', photos: 'Photos', addPhoto: '+ Photo', upload: 'Upload photo', video: 'Video', camera: 'Camera',
    photoHint: 'You can also paste or drop on the image. Uploaded photos stay in this browser and are not part of the link.',
    examples: 'Example photos', s_blocks: 'Blocks', s_mural: 'Tiles', s_maze: 'Rings', s_cube: 'Cube', s_waves: 'Waves', s_lens: 'Lens', s_wheel: 'Wheel', s_eye: 'Eye', s_flower: 'Flower', s_marbles: 'Balls', s_dunes: 'Dunes', s_cloth: 'Cloth', own: 'Your photo', s_video: 'Video', s_camera: 'Camera',
    personLive: 'Person only', personBack: 'Behind the person',
    adjust: 'Layer light and color', spot: 'Position and crop', wide: 'Width', tall: 'Height', flipV: 'Flip vertical', crop: 'Crop', cl: 'Crop left', cr: 'Crop right', ct: 'Crop top', cb: 'Crop bottom', light: 'Brightness', contrast: 'Contrast', shadows: 'Shadows', highlights: 'Highlights', sat: 'Saturation', temp: 'Temperature', sharp: 'Sharpness', blurry: 'Blur', resetLight: 'Reset adjustments', planOn: 'Draw as a blueprint', planHint: 'Redraws the photo or a Tile shape as a technical sheet: outlines, axes, measurements, hatched shade and a section. The SVG is all editable lines.', planOf: 'What to draw', planPhoto: 'The photo', planShape: 'A shape', planWhich: 'Shape', planLines: 'Detail', planPaper: 'Where', planSheet: 'Sheet', planOver: 'Over the photo', planHatch: 'Hatching', planDims: 'Measurements', planCut: 'Section A–A', planAt: 'Section height', planPaperC: 'Paper', planBlue: 'Blueprint blue', planInk: 'Line', planAuto: 'Whichever reads best', planSvg: 'The SVG button downloads the blueprint as vector. Measurements are those of the exported image.', pSource: 'Source', pSize: 'Size', pRatio: 'Format', pDate: 'Date', pCut: 'Section', pCenter: 'Center', pDetail: 'Detail', hidden: 'Hidden text', strong: 'Find a strong crop', isLocked: 'The bottom photo is locked.', sound: 'Move with sound', mic: 'Microphone', music: 'Music', soundOff: 'Stop sound', micOn: 'Listening to the microphone.', musicOn: 'Playing {n}', soundHint: 'Bass makes the dots bigger and treble clears the flat areas. With music, the video includes it, up to 60 seconds.', soundNeeds: 'Add a dot effect, like Dither, to see the sound at work.', micFail: "Couldn't open the microphone.", musicFail: "Couldn't play this file.", recipe: 'Recipe', recipeSave: 'Download', recipeOpen: 'Open', recipeHint: 'A recipe keeps effects, colors, texts and positions, without the photos. Opening one applies it to the photo on screen.', recipeOk: 'Recipe applied', recipeFail: 'This file isn’t a Studio recipe.', fitIn: 'Fit whole', bottom: 'Base', hideL: 'Hide', showL: 'Show', lockL: 'Lock in place', unlock: 'Unlock', double: 'Duplicate', downL: 'Send down', quarter: 'Rotate 90°', backHome: 'Reset position', layersFull: 'That’s 24 layers, the limit. Delete one to add another.', factsShort: 'Facts', chosen: 'Selected', blend: 'Blend mode', op: 'Opacity', tint: 'Tint', zoom: 'Zoom', rot: 'Rotation', auto: 'Auto adjust', neg: 'Negative', flip: 'Flip horizontal', cut: 'Remove background', cutTol: 'Tolerance', shape: 'Crop to an icon', shapeN: 'Which icon',
    frame: 'Reframe', del: 'Delete layer', up: 'Bring forward', play: 'Play', pause: 'Pause',
    drag: 'Tools', d_photo: 'Move and adjust', d_center: 'Move the center of the effects', d_push: 'Push the image', d_paint: 'Paint where the effect shows', d_erase: 'Erase the paint', dragHint: 'Click a photo, text or shape on the image to move, scale and rotate. Double-click text to edit it. Hold space to pan around.', paintHint: 'Paint on the image. In each effect, Where picks inside or outside the paint.', clearPaint: 'Erase all the paint', nowPaints: '{n} now shows only inside the area you marked.', centerHint: 'The center is where rings, lenses and swirls start.', pushHint: 'Drag to pull the image like wet paint.',
    brush: 'Brush size', clearPush: 'Undo pushes',
    styles: 'Styles', effects: 'Effects', addFx: '+ Effect', closeFx: 'Close list', where: 'Where', on: 'Turn on or off', lock: 'Lock: Lucky leaves it alone', shuffle: 'Shuffle this effect', remove: 'Remove effect', move: 'Change order (drag, or arrow keys)', dup: 'Repeat effect',
    fxOn: 'On your image', noTheme: (n) => `${n}: colors come from the photo itself. The theme shows in effects like Dither, Photo tiles and Glow.`, presetsHint: 'Ready-made examples. One click swaps the effects; Ctrl+Z goes back.', fxHint: 'The top one goes over the others. Drag to reorder.', fxNone: 'No effect: the photo shows as it is.', fxFull: 'That’s 48 effects, the limit.', pattern: 'Pattern', more: 'More patterns', less: 'Fewer patterns', letters: 'Pattern letters',
    text: 'Text', textOn: 'Text on the image', textBox: 'What to write', tMode: 'Letter', t_0: 'Photo inside', t_1: 'Color', t_2: 'Negative', ink: 'Letter color', inkOut: 'Outside color', font: 'Font', f_kata: 'Kata (Space Grotesk)', f_sans: 'System', f_serif: 'Serif', f_mono: 'Mono', size: 'Size', x: 'Position X', y: 'Position Y', lead: 'Line spacing', fit: 'Each line fills the width', turn: 'Vertical text', band: 'Band behind', under: 'Effects run over the text',
    shapes: 'Shapes', shapesHint: 'The shapes that are on become the dots and the tiles.', colors: 'Colors', motion: 'Motion', move_: 'Animate', speed: 'Speed', slow: 'Slow', medium: 'Medium', fast: 'Fast', amount: 'Amount', drift: 'Photo sway',
    lucky: 'Lucky', notPhoto: "That file isn't an image, a video or a Kata project.", bare_: 'Original', variations: 'Variations', varTitle: 'Pick a variation', varHint: 'The middle one is the current one. Locked effects stay the same.', varAgain: 'Another 8', close: 'Close',
    png: 'PNG', svg: 'SVG', record: 'Video', recLoop: 'Recording…', recAt: '{a} of {b} s', recFail: "Couldn't record video in this browser.", pngFail: "Couldn't save the PNG.", waitRec: 'Wait for the video to finish recording.',
    svgLast: 'SVG needs Dither as the last effect in the list.', svgWhere: 'For SVG, set Dither to the whole image.', svgPoint: 'For SVG, turn off "Dots become icons".', svgText: 'For SVG, turn on "Effects run over the text".', svgMany: 'Too many dots for an SVG. Make the dots bigger.',
    badPhoto: "Couldn't open that image.", badVideo: "Couldn't open that video.", cameraFail: "Couldn't open the camera. Allow access in the browser.", lost: "This piece's photo is no longer in this browser. An example took its place.", noSave: "The photo opened but didn't fit in the browser: it goes away when you close.", none: 'No',
    custom: 'Your mix',
    posters: 'With type', postersHint: 'Each one builds photos, text and shapes as separate layers. After applying, edit each one in Layers.', posterColors: 'Use the preset colors', base: 'Plate behind letters when the photo gets in the way', layout: 'Layout', name: 'Name', jp: 'In Japanese', num: 'Number', facts: 'Facts, one per line', factsHint: 'Whatever comes after | goes to the right side.', fillFacts: "Use this piece's facts", jpFont: 'Japanese font', f_gothic: 'Sans serif', f_mincho: 'Serif', sendFont: 'Upload font', pcFonts: 'From computer', pcPick: 'Pick a font', fontsHint: 'The font stays in this browser. The link carries only its name.', noFont: 'This piece uses the font {n}, which isn’t in this browser. Upload it to see the same.', fontFail: "Couldn't open that font.", fontDenied: "The browser didn't allow the computer's fonts.", bars: 'Bar colors', barsMix: 'Swap bar colors', stamp: 'Stamp color', clear: 'PNG without background', inks: 'One PNG per color', inksBusy: 'Splitting…', svgPoster: 'The SVG only carries what sits below the effects. In Layers, turn off Above the effects.',
  },
};
for (const k of ['pt', 'en']) Object.assign(L[k], WORDS[k], PRO[k], FILES[k]);
macWords(L);
forTouch(L, {
  pt: { presetsHint: 'Exemplos prontos. Um toque troca os efeitos.', trailHint: 'Passe o dedo: a imagem distorce atrás dele. O rastro também sai no vídeo.', d_trail: 'Rastro do dedo', cloneHint: 'Pinte onde a cópia entra.', layHint: 'Só muda o lugar e o tamanho das suas camadas.', handHint: 'Arraste pra andar.', dragHint: 'Toque numa foto, texto ou forma da imagem pra mover, escalar e girar. Dois toques num texto pra escrever.' },
  en: { presetsHint: 'Ready-made examples. One tap swaps the effects.', trailHint: 'Move your finger: the image distorts behind it. The trail also goes into the video.', d_trail: 'Finger trail', cloneHint: 'Paint where the copy goes.', layHint: 'Only the place and size of your layers change.', handHint: 'Drag to pan.', dragHint: 'Tap a photo, text or shape in the image to move, scale and rotate it. Double tap a text to write.' },
});
const tl = (k) => words(L)[k] ?? k;
const nm = (pair) => pick(pair);

export const BLENDS = [
  ['Normal', 'Normal'], ['Multiply', 'Multiply'], ['Screen', 'Screen'], ['Lighten', 'Lighten'], ['Darken', 'Darken'],
  ['Difference', 'Difference'], ['Overlay', 'Overlay'], ['Displace na de baixo', 'Displaces the one below'], ['Só nos escuros', 'Only in darks'], ['Só nos claros', 'Only in lights'], ['Em peças do Kata', 'In Kata tiles'],
  ['Xerox escuro', 'Dark xerox'], ['Xerox claro', 'Light xerox'], ['Folha com janela', 'Paper with a window'],
  ['Soft light', 'Soft light'], ['Hard light', 'Hard light'], ['Color dodge', 'Color dodge'], ['Color burn', 'Color burn'], ['Exclusion', 'Exclusion'], ['Subtract', 'Subtract'],
  ['Hue', 'Hue'], ['Saturation', 'Saturation'], ['Color', 'Color'], ['Luminosity', 'Luminosity'],
];
// as de sempre primeiro, na ordem dos editores; as do Kata fecham a lista
const BLEND_ORDER = [0, 1, 4, 17, 2, 3, 16, 6, 14, 15, 5, 18, 19, 20, 21, 22, 23, 10, 8, 9, 7, 11, 12, 13];
const FX_BLENDS = BLEND_ORDER.filter((b) => b < 7 || b > 13);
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
const OWN = 'own'; // a folha do tamanho que a pessoa escreveu
const SPEEDS = { slow: 0.5, medium: 1, fast: 2 };
const FONTS = { kata: 'Space Grotesk', sans: 'system-ui, sans-serif', // com letra japonesa antes da genérica: sem isso o kanji ficava sempre em gótico
  serif: SYSTEM_FONTS.serif, mono: SYSTEM_FONTS.mono };
const JP_FONTS = { gothic: '"Yu Gothic UI", "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif', mincho: '"Yu Mincho", YuMincho, "Hiragino Mincho ProN", "Noto Serif JP", "BIZ UDPMincho", "MS PMincho", serif' };
const latinCss = (f) => (OWN_FONT.test(f) ? fontCss(f, '"Space Grotesk", sans-serif') : f === 'kata' ? '"Space Grotesk", system-ui, sans-serif' : FONTS[f]);
const japanCss = (f) => (OWN_FONT.test(f) ? fontCss(f, JP_FONTS.gothic) : JP_FONTS[f]);
// grupos da barra: mover, marcar, desenhar, deformar
const TOOLS = [['photo', 'hand'], ['push', 'mesh', 'path', 'trail', 'stay', 'center'], ['rect', 'oval', 'lasso', 'wand', 'paint', 'erase', 'cell'], ['fxbrush', 'draw', 'pen', 'clone', 'heal', 'pick']];
const DRAGS = TOOLS.flat();
const AREA = TOOLS[2];
const MAX_LAYERS = 24;
// na ordem de quem trata foto: luz, cor, detalhe
const LIGHT_ORDER = ['ex', 'br', 'co', 'hi', 'sh', 'fd', 'te', 'gm', 'sa', 'vi', 'hue', 'cla', 'shp', 'blu', 'gra', 'vig'];
const FROM_ZERO = ['shp', 'blu', 'fd', 'gra'];
const REC_MAX = 60;
const START = 'waves'; // a imagem de abertura

export { newLayer } from './layer.js';
const newText = () => ({ on: false, text: 'KATA', mode: 0, ink: 0, size: 100, x: 0, y: 0, rot: 0, font: 'kata', fit: true, lead: 40, turn: 0, band: 0, under: true });
// bars vazio = as cores do tema, na ordem
const newPoster = () => ({ id: '', layout: 0, name: '', jp: '', num: '', facts: '', font: 'kata', jpFont: 'gothic', bars: [], stamp: '', colors: true, base: true, move: {} });
// paper e ink vazios = o azul mais escuro do tema e a cor que lê melhor nele
const newPlan = () => ({ on: false, shape: '', sheet: true, paper: '', ink: '', detail: 50, hatch: true, dims: true, cut: true, at: 50 });
export const defaultState = () => ({
  format: FILL_VALUE,
  fill: 0, // a proporção da Tela: fica parada depois que a pessoa começa. 0: segue a janela
  page: newPage(),
  layers: [newLayer('sample:' + START)],
  stack: openingStack(),
  style: '',
  text: newText(),
  poster: newPoster(),
  plan: newPlan(),
  letters: 'KATA',
  hidden: 'KATA',
  drag: 'photo',
  brush: 22,
  pen: { ink: 1, w: 3, o: 100, s: 0, e: false },
  how: 'new',
  tol: 18,
  near: true,
  center: [0, 0],
  grid: newGrid(),
  motion: false,
  speed: 'medium',
  amount: 60,
  drift: 30,
  secs: 0, // segundos de uma volta; 0 segue a velocidade
  loop: true,
  dots: OWN_DOTS,
  gd: null, // as guides da peça: { x: [], y: [] }, em fração da folha
  ndAt: null, // a imagem e a saída nos Nós, quando mudaram de lugar
  ...handState(),
});
// as de cima dos efeitos ficam sempre no fim da lista
const byLevel = (list) => [...list.filter((l) => !l.top), ...list.filter((l) => l.top)];
let pieceRatio = 0; // o formato em que os textos e as formas foram medidos
const photoState = defaultState();
let unborn = true; // a peça de abertura entra uma vez só, na primeira visita à aba
let openAs = ''; // como ela ficou: igual a isto, ninguém mexeu
let leaving = null;
let homeTheme = null;
let coverTheme = ''; // a paleta de antes da capa: volta quando a capa sai sem ninguém mexer
let push = '';
let painted = '';
let stayed = '';

// ---- o que veio de um link ----
const LAYER_RANGES = { kt: [0, 100, 1], ks: [0, 100, 1], x: [-200, 200, 0.01], y: [-200, 200, 0.01], zoom: [0.5, 4000, 0.01], rot: [-180, 180, 0.1], op: [0, 100, 1], blend: [0, BLENDS.length - 1, 1], tint: [0, 8, 1], cut: [0, 100, 5], shape: [0, 16, 1], sx: [0.2, 4000, 0.01], sy: [0.2, 4000, 0.01], ...Object.fromEntries(CROPS.map((k) => [k, [0, 90, 0.01]])), ...Object.fromEntries(LIGHT.map(([k]) => [k, [FROM_ZERO.includes(k) ? 0 : -100, 100, 1]])), ...Object.fromEntries(WARPS.map((k) => [k, [-100, 100, 1]])), sk: [0, 100, 1], sop: [0, 100, 1], sdist: [0, 100, 1], sang: [0, 360, 1], sblu: [0, 100, 1] };
const inkOk = (v, def) => ((Number.isInteger(v) && v >= 0 && v <= 8) || isHex(v) ? v : def);
const idOk = (v) => (typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v) ? v : '');
const freshId = () => Math.random().toString(36).slice(2, 10);
// curva, máscara, nome e cores de uma camada
const extras = (l) => ({
  cv: Array.isArray(l?.cv) && l.cv.length === 14 && l.cv.every(Number.isFinite) ? l.cv.map((v) => Math.min(100, Math.max(0, v))) : null,
  mk: typeof l?.mk === 'string' && l.mk.length < 12000 && /^[\w+/=]*$/.test(l.mk) ? l.mk : '',
  name: String(l?.name ?? '').slice(0, 40),
  pe: l?.pe === '' || l?.pe == null ? '' : inkOk(l.pe, ''),
  kc: isHex(l?.kc) ? l.kc : '',
  id: idOk(l?.id),
  g: idOk(l?.g),
  a: ((a) => (Object.keys(a).length ? a : null))(cleanTracks(l?.a, LAYER_PARAMS)),
  skc: inkOk(l?.skc, 1),
  sc: inkOk(l?.sc, 0),
  // o anchor point, quando saiu do meio
  an: Array.isArray(l?.an) && l.an.length === 2 && l.an.every(Number.isFinite) ? l.an.map((v) => Math.min(2, Math.max(-2, v))) : null,
});
const MOVE_RANGES = { x: [-150, 150, 0.1], y: [-150, 150, 0.1], s: [10, 800, 0.1], r: [-180, 180, 1] };
const BLOCKS = ['name', 'jp', 'num', 'facts'];
const TEXT_RANGES = { mode: [0, 2, 1], ink: [0, 8, 1], size: [5, 400, 0.1], x: [-200, 200, 0.1], y: [-200, 200, 0.1], rot: [-180, 180, 1], lead: [-50, 200, 5], turn: [0, 1, 1], band: [0, 9, 1] };
const RANGES = { brush: [1, 60, 1], tol: [0, 100, 1], amount: [0, 100, 5], drift: [0, 100, 5], secs: [0, 30, 1], handF: [1, 100, 1], soft: [0, 98, 1] };
const clampTo = ([min, max, step], v, def) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round((Math.round(v / step) * step) * 1000) / 1000)) : def);
function take(base, from, ranges) {
  const out = { ...base };
  for (const k of Object.keys(base)) {
    if (ranges[k]) out[k] = clampTo(ranges[k], from?.[k], base[k]);
    else if (typeof base[k] === 'boolean' && typeof from?.[k] === 'boolean') out[k] = from[k];
  }
  return out;
}
const SRC = /^(sample:(blocks|mural|maze|cube|waves|lens|wheel|eye|flower|marbles|dunes|cloth)|photo:[0-9a-f]{20}|video|camera)$/;
/** Deixa um estado qualquer dentro dos limites da aba. */
export function cleanState(s) {
  const d = defaultState();
  const out = take(d, s, RANGES);
  out.format = [FILL_VALUE, OWN, ...FORMATS.map((f) => f.value)].includes(s?.format) ? s.format : d.format;
  out.fill = Number.isFinite(s?.fill) && s.fill > 0 ? Math.min(3, Math.max(0.3, s.fill)) : 0;
  out.page = cleanPage(s?.page);
  const anyFont = (f) => typeof f === 'string' && (Object.hasOwn(FONTS, f) || Object.hasOwn(JP_FONTS, f) || OWN_FONT.test(f));
  out.layers = (Array.isArray(s?.layers) ? s.layers : []).slice(0, MAX_LAYERS).map((l) => {
    const own = { ...take(newLayer(''), l, LAYER_RANGES), ...extras(l) };
    return PIECE.test(l?.src || '') ? { ...own, src: l.src, t: cleanPiece(l.src, l.t, anyFont) } : { ...own, src: SRC.test(l?.src) ? l.src : 'sample:' + START };
  });
  out.layers = byLevel(out.layers);
  if (!out.layers.length) out.layers = d.layers;
  out.stack = Array.isArray(s?.stack) ? cleanStack(s.stack) : d.stack;
  out.grid = { ...take(newGrid(), s?.grid, GRID_RANGES), lay: Object.hasOwn(LAY, s?.grid?.lay) ? s.grid.lay : '', asp: Number.isFinite(s?.grid?.asp) ? s.grid.asp : 0, sig: Number.isFinite(s?.grid?.sig) ? s.grid.sig : 0 };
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
    base: pp.base !== false,
    move: Object.fromEntries(BLOCKS.filter((k) => pp.move?.[k]).map((k) => [k, take({ x: 0, y: 0, s: 100, r: 0 }, pp.move[k], MOVE_RANGES)])),
  };
  out.plan = take(newPlan(), s?.plan, { detail: [0, 100, 5], at: [2, 98, 1] });
  out.plan.shape = typeof s?.plan?.shape === 'string' && allShapeDefs()[s.plan.shape] ? s.plan.shape : '';
  for (const k of ['paper', 'ink']) out.plan[k] = isHex(s?.plan?.[k]) ? s.plan[k] : '';
  out.letters = String(s?.letters ?? d.letters).slice(0, 16);
  out.hidden = String(s?.hidden ?? d.hidden).slice(0, 24);
  out.drag = DRAGS.includes(s?.drag) ? s.drag : 'photo';
  const n = (v, a, b, def) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : def);
  out.pen = { ink: inkOk(s?.pen?.ink, 1), w: n(s?.pen?.w, 0.2, 60, 3), o: n(s?.pen?.o, 1, 100, 100), s: n(s?.pen?.s, 0, 100, 0), e: s?.pen?.e === true };
  out.how = ['new', 'add', 'sub'].includes(s?.how) ? s.how : 'new';
  out.speed = Object.hasOwn(SPEEDS, s?.speed) ? s.speed : 'medium';
  out.gd = cleanGuides(s?.gd);
  out.mesh = cleanMesh(s?.mesh);
  out.trail = cleanTrail(s?.trail);
  out.dots = cleanDots(s?.dots);
  // onde a pessoa pôs a imagem e a saída nos Nós
  const spot = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p.map((v) => Math.round(Math.min(9000, Math.max(-9000, v))));
  const [ndIn, ndOut] = [spot(s?.ndAt?.in), spot(s?.ndAt?.out)];
  if (ndIn || ndOut) out.ndAt = { ...(ndIn && { in: ndIn }), ...(ndOut && { out: ndOut }) };
  else out.ndAt = null;
  out.hand = HANDS.includes(s?.hand) ? s.hand : 'push';
  out.fxb = Object.hasOwn(FX, s?.fxb ?? '') ? s.fxb : d.fxb;
  out.penTo = ['area', 'line', 'path'].includes(s?.penTo) ? s.penTo : 'area';
  out.center = [0, 1].map((i) => clampTo([-100, 100, 0.1], s?.center?.[i], 0));
  return out;
}
const POSTER_TEXT = { name: 60, jp: 24, num: 8, facts: 300 };
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
const plain = (s) => s.replace(/['`]/g, '’').replace(/"/g, '”').replace(/[<>]/g, '');
function forLink(p) {
  p.push = '';
  p.paint = '';
  p.stay = '';
  // num link cabe uma malha de até 5 por 5, e nenhum rastro gravado
  if (p.state.mesh.n > 5) p.state.mesh = meshResize(p.state.mesh, 5);
  p.state.trail.rec = [];
  p.state.stack.forEach((f) => (delete f.lu, delete f.ln)); // o arquivo não vai no link
  p.state.layers.forEach((l) => !l.src.startsWith('sample:') && !isPiece(l) && (l.src = 'sample:' + START));
  // desenho e máscara não cabem num link
  const solid = p.state.layers.filter((l) => !isDraw(l));
  p.state.layers = solid.length ? solid : [newLayer('sample:' + START)];
  const base = newLayer('');
  for (const l of p.state.layers) {
    l.name = plain(l.name || '');
    l.mk = '';
    for (const k of ['skh', 'sch']) delete l[k];
    // o que está no padrão não precisa ir
    for (const k of Object.keys(base)) if (k !== 'src' && l[k] === base[k]) delete l[k];
  }
  p.state.stack.forEach((f) => (String(f.k) === String(newMask()) && delete f.k, f.q && !Object.keys(f.q).length && delete f.q, f.a && !Object.keys(f.a).length && delete f.a, delete f.mk));
  p.state.layers.forEach((l) => l.t?.s && (l.t.s = plain(l.t.s)));
  p.state.text.text = plain(p.state.text.text);
  p.state.letters = plain(p.state.letters);
  p.state.hidden = plain(p.state.hidden);
  for (const k of Object.keys(POSTER_TEXT)) p.state.poster[k] = plain(p.state.poster[k]);
  return p;
}
function cleanLink(p, themes) {
  if (!p?.state) return null;
  const pat = p.pattern || {};
  const state = cleanState(p.state);
  state.layers.forEach((l) => !l.src.startsWith('sample:') && !isPiece(l) && (l.src = 'sample:' + START));
  return {
    state,
    theme: p.theme && Object.hasOwn(themes, p.theme) ? p.theme : 'custom',
    pattern: {
      background: isHex(pat.background) ? pat.background : '',
      colors: (pat.colors || []).filter((c) => isHex(c?.color)).map((c) => ({ color: c.color, weight: Math.min(10, Math.max(0, Number.isFinite(c.weight) ? c.weight : 1)) })),
      shapesAllowed: (pat.shapesAllowed || []).filter((k) => Object.hasOwn(SHAPES, k)),
      shapeForms: cleanForms(pat.shapeForms),
    },
    ...(p.asp > 0 && p.asp < 4 && { asp: p.asp }),
    push: '',
  };
}

let engine = null;
let cleanup = [];
let clipFile = null; // o vídeo enviado continua entre trocas de aba
/** O vídeo que a Câmera gravou: a camada 'video' da peça que vem abre com ele. */
export const lendClip = (file) => (clipFile = file);
const blobs = new Map(); // fotos já abertas nesta visita, por número
let swept = false;
const print = { paper: 'a3', trap: 2 };
const keptLogo = () => {
  const b = getBrand();
  return b?.logo ? [b.logo] : [];
};
// as tintas mais comuns de risografia: diz qual chega mais perto da cor
const RISO = [['Black', '#000000'], ['Bright Red', '#f15060'], ['Red', '#ff665e'], ['Orange', '#ff6c2f'], ['Yellow', '#ffe800'], ['Sunflower', '#ffb511'], ['Green', '#00a95c'], ['Teal', '#00838a'], ['Blue', '#0078bf'], ['Medium Blue', '#3255a4'], ['Aqua', '#5ec8e5'], ['Purple', '#765ba7'], ['Fluorescent Pink', '#ff48b0'], ['Brown', '#925f52'], ['Light Gray', '#88898a']];
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const riso = (c) => {
  const a = rgbOf(c);
  const far = ([, h]) => rgbOf(h).reduce((s, v, i) => s + (v - a[i]) ** 2, 0);
  const near = [...RISO].sort((x, y) => far(x) - far(y))[0];
  return far(near) < 9000 ? 'Riso ' + near[0] : '';
};
const folded = new Map(); // seções que a pessoa abriu ou fechou
const sec = (title, els, id, closed = false) => createSection(title, els, { id, collapsed: folded.get(id) ?? closed, onToggleCollapse: (v) => folded.set(id, v) });

const svg = (d, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// um desenho por categoria de efeito: mostra o que ela faz com a imagem
const GROUP_ICON = {
  over: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M3 9h9v3a4 4 0 0 0 4 4h0v5H3z" opacity=".55"/><path d="M17 2l1.6 4.4L23 8l-4.4 1.6L17 14l-1.6-4.4L11 8l4.4-1.6z"/></svg>',
  glass: svg('<path d="M12 2.500c4 5 6.500 8 6.500 12a6.500 6.500 0 0 1-13 0c0-4 2.500-7 6.500-12zM9 15a3 3 0 0 0 3 3"/>'),
  paper: svg('<path d="M5 3h9l5 5v13H5zM14 3v5h5"/>'),
  field: svg('<path d="M3 3h18v18H3zM3 15c4-6 7 3 11-3 3-4 5-3 7-2M7 21v-4M12 21v-6M17 21v-9"/>'),
  node: svg('<circle cx="9" cy="9" r="6"/><circle cx="15" cy="15" r="6"/>'),
  bend: svg('<path d="M3 7c3-4 6-4 9 0s6 4 9 0M3 12.5c3-4 6-4 9 0s6 4 9 0M3 18c3-4 6-4 9 0s6 4 9 0"/>'),
  break: svg('<path d="M3 4h13v5H3zM8 9.5h13v5H8zM4 15h13v5H4z"/>'),
  repeat: svg('<path d="M3 3h11v11H3zM17 7h1v11H7v-1M20.5 10.500h.5V21H10.500v-.5"/>'),
  cross: svg('<path d="M3 6h4c5 0 5 12 10 12h4M3 18h4c5 0 5-12 10-12h4M18.500 3l3 3-3 3M18.500 15l3 3-3 3"/>'),
  make: svg('<path d="M12 21V11M12 14c0-4-3-6-7-6 0 4 3 6 7 6zM12 11c0-4 3-7 7-7 0 4-3 7-7 7zM5 21h14"/>'),
  time: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2.5"/>'),
  kata: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M3 11V3h8a8 8 0 0 1-8 8zM17 2.500l4.5 4.5-4.5 4.500L12.5 7zM3 21v-8l8 8z"/><circle cx="17" cy="17" r="4"/></svg>',
  dither: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M3 3h5v5H3zM3 10h5v5H3zM3 17h5v4H3zM10.5 4h3.500v3.500h-3.500zM10.5 11h3.500v3.500h-3.500zM10.5 17.500h3.500V21h-3.500zM17.5 5h2v2h-2zM17.5 12h2v2h-2zM17.5 18.500h2v2h-2z"/></svg>',
  grain: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><circle cx="4" cy="15" r="2.2"/><circle cx="8.5" cy="9.5" r="2"/><circle cx="14" cy="8" r="1.7"/><circle cx="18.5" cy="11" r="1.4"/><circle cx="21" cy="15.5" r="1.1"/><circle cx="9.5" cy="16.5" r="1.7"/><circle cx="14" cy="14.5" r="1.4"/><circle cx="17" cy="18.5" r="1.1"/></svg>',
  light: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v3M12 18.500v3M2.5 12h3M18.5 12h3M5.3 5.300l2.1 2.100M16.6 16.600l2.1 2.100M18.7 5.300l-2.1 2.100M7.4 16.600l-2.1 2.1"/>'),
  image: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.500v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/></svg>',
  device: svg('<path d="M3 4h18v12H3zM8 20.500h8M12 16v4.500M7 8h2M11 8h2M15 8h2M7 12h2M11 12h2M15 12h2"/>'),
  mine: svg('<path d="M6 3h12v18l-6-5-6 5z"/>'),
  focus: svg('<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><circle cx="12" cy="12" r="3"/>'),
};
const SEC_ICON = {
  place: svg('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),
  curve: svg('<path d="M3 3v18h18M4 19C12 19 11 6 20 5"/>'),
  mask: svg('<path d="M3 3h18v18H3z"/><circle cx="12" cy="12" r="5" fill="currentColor"/>'),
  style: svg('<path d="M3 3h13v13H3z"/><path d="M8 20h12V8" stroke-width="4"/>'),
};
// as páginas da esquerda: [id, cor, desenho]. Vermelho põe, azul transforma, creme prepara
const PAGES = [
  ['presets', 'c', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M3 3h11v11H3z"/><path d="M16 8h5v13H8v-5h8z" opacity=".55"/></svg>'],
  ['add', 'a', svg('<path d="M12 4v16M4 12h16" stroke-width="3"/>', 22)],
  ['fx', 'b', svg('<path d="M3 7c3-4 6-4 9 0s6 4 9 0M3 12.5c3-4 6-4 9 0s6 4 9 0M3 18c3-4 6-4 9 0s6 4 9 0"/>', 22)],
  ['colors', 'b', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M3 3h8v8H3zM13 21v-8h8zM21 11a8 8 0 0 0-8-8v8z"/><circle cx="7" cy="17" r="4"/></svg>'],
  ['motion', 'b', '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M3 21a14 14 0 0 1 9-13v4.500A9.500 9.500 0 0 0 7.500 21z"/><circle cx="17" cy="7" r="5"/></svg>'],
  ['format', 'c', svg('<path d="M7 2v15h15M2 7h15v15"/>', 22)],
  ['export', 'c', svg('<path d="M12 3v11M7 10l5 5 5-5M4 20h16"/>', 22)],
  ['tune', 'b', svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.500"/><circle cx="9" cy="17" r="2.500"/>', 22)],
  ['layer', 'c', svg('<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>', 22)],
];
const ICON = {
  panes: svg('<path d="M3 4h18v16H3zM9 4v16M15 13h6M15 4v16"/>'),
  chev: svg('<path d="M6 9l6 6 6-6"/>'),
  grip: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4h4v4H7zM13 4h4v4h-4zM7 10h4v4H7zM13 10h4v4h-4zM7 16h4v4H7zM13 16h4v4h-4z"/></svg>`,
  shuffle: svg('<path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  lock: svg('<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'),
  open: svg('<path d="M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 6.6-1.6"/>'),
  copy: svg('<path d="M8 8h12v12H8zM4 16V4h12"/>'),
  up: svg('<path d="M12 20V5M5 12l7-7 7 7"/>'),
  down: svg('<path d="M12 4v15M5 12l7 7 7-7"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M12 10.2v3.6"/>'),
  hide: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 20L20 4"/>'),
  flipH: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10 4v16H2z" fill="currentColor"/><path d="M14 4v16h7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  flipV: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 10h16V2z" fill="currentColor"/><path d="M4 14h16v7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  turn: svg('<path d="M19 5v5h-5M18.5 10a7.5 7.5 0 1 0 1 4"/>'),
  fillup: svg('<path d="M4 4h16v16H4zM9 9L4.500 4.500M15 15l4.500 4.500M15 9l4.500-4.500M9 15l-4.500 4.500"/>'),
  fitin: svg('<path d="M3 5h18v14H3zM8 9h8v6H8z"/>'),
  ruler: svg('<path d="M3 3h18v6H9v12H3zM13 3v3M17 3v3M3 13h3M3 17h3"/>'),
  gear: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>'),
  frame: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  crop: svg('<path d="M7 2v15h15M2 7h15v15"/>'),
  t_photo: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 2.5l14.5 9-6.4 1.6L9.6 19z" fill="currentColor"/></svg>`,
  t_hand: svg('<path d="M7 12V6.500a1.600 1.600 0 0 1 3.200 0V11V4.500a1.600 1.600 0 0 1 3.200 0V11V6a1.600 1.600 0 0 1 3.200 0V13V9.500a1.500 1.500 0 0 1 3 0V15c0 4-2.500 6.500-6.500 6.500-4 0-5.500-2-7.500-5.500L3.500 12.500c1-1.500 2.500-1 3.500.5"/>', 20),
  t_rect: svg('<path d="M4 8V4h4M11 4h2M16 4h4v4M20 11v2M20 16v4h-4M13 20h-2M8 20H4v-4M4 13v-2"/>', 20),
  t_oval: svg('<circle cx="12" cy="12" r="8.500" stroke-dasharray="4 4.900"/>', 20),
  t_lasso: svg('<path d="M7.500 15.500C4.500 14.500 3 12.500 3 10c0-3.600 4-6 9-6s9 2.400 9 6-4 6-9 6c-1 0-2-.1-3-.3M9 15a2 2 0 1 0-3 2c1 1 .5 3-1.500 3.500"/>', 20),
  t_wand: svg('<path d="M4 20L14 10M17 3v4M15 5h4M20 11v3M18.500 12.500h3M10 3v2.500M8.700 4.200h2.600"/>', 20),
  t_draw: svg('<path d="M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>', 20),
  t_pick: svg('<path d="M14 6l4 4M12 8l4 4-8 8H4v-4zM15 7l2.500-2.500a2.100 2.100 0 0 1 3 3L18 10"/>', 20),
  clip: svg('<path d="M10 4h10v7H10zM5 9v9h9M11 15l3 3-3 3"/>'),
  wave: svg('<path d="M2 12c2.500-9 5-9 7.500 0s5 9 7.500 0c1-3.500 2.500-5 5-5"/>', 16),
  photo: svg('<path d="M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 4M15.500 9h.01"/>', 20),
  text: svg('<path d="M5 8V5h14v3M12 5v14M9 19h6"/>', 20),
  form: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M4 4h7v7H4z"/><circle cx="16.500" cy="7.500" r="3.700"/><path d="M4 20V13a7 7 0 0 1 7 7zM13 20l3.700-7L20.400 20z"/></svg>`,
  fill: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M4 4h16v4H4z"/><path d="M4 9.500h16v3.500H4z" opacity=".6"/><path d="M4 14.500h16v2.500H4z" opacity=".35"/><path d="M4 18.500h16V20H4z" opacity=".2"/></svg>`,
  stage: svg('<path d="M4 5h16v11H4zM8 20h8"/><path d="M10 8l5 2.500-5 2.500z" fill="currentColor"/>', 20),
  cam: svg('<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.800"/>', 20),
  minus: svg('<path d="M5 12h14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  grid: svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>'),
  t_cell: svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M14 14h7v7h-7z" fill="currentColor"/>', 20),
  thirds: svg('<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>'),
  many: svg('<path d="M4 4h9v9H4zM11 16h9V7"/><path d="M7 8.5l2 2 3-3.5"/>'),
  dh: svg('<path d="M3 3v18M21 3v18M9 7h6v10H9z"/>'),
  dv: svg('<path d="M3 3h18M3 21h18M7 9h10v6H7z"/>'),
  al0: svg('<path d="M4 3v18M8 7h12v4H8zM8 14h7v4H8z"/>'),
  al1: svg('<path d="M12 3v3M12 11v3M12 18v3M5 6.500h14v4H5zM8 14h8v4H8z"/>'),
  al2: svg('<path d="M20 3v18M4 7h12v4H4zM9 14h7v4H9z"/>'),
  al3: svg('<path d="M3 4h18M7 8h4v12H7zM14 8h4v7h-4z"/>'),
  al4: svg('<path d="M3 12h3M11 12h3M18 12h3M6.500 5h4v14h-4zM14 8h4v8h-4z"/>'),
  al5: svg('<path d="M3 20h18M7 4h4v12H7zM14 9h4v7h-4z"/>'),
  t_mesh: svg('<path d="M3 4c6 2 12-2 18 0M3 12c6 3 12-3 18 0M3 20c6 2 12-2 18 0M3 4c2 5-1 11 0 16M12 4.500c-2 5 2 10 0 15M21 4c-1 5 2 11 0 16"/>', 20),
  t_path: svg('<path d="M4 19c0-9 7-3 8-8s3-6 8-6"/><circle cx="4" cy="19" r="1.600" fill="currentColor"/><path d="M16.500 2l3.500 3-3.500 3"/>', 20),
  t_trail: svg('<path d="M3 5c3-3 6 3 9 0M3 11c4-3 6 3 10 1"/><path d="M13 11l8 4-3.500 1-1 3.500z" fill="currentColor"/>', 20),
  t_stay: svg('<path d="M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250L3.800 16.750M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500"/>', 20),
  t_fxbrush: svg('<path d="M20 3L11 12M10 13c-3 0-2.500 4-6 5 3 3 9 2 9-2 0-2-1-3-3-3z"/><path d="M16 13c1.500-2 2.500 2 5 0M16 18c1.500-2 2.500 2 5 0"/>', 20),
  t_pen: svg('<path d="M12 2.500l5.500 9L14 18h-4l-3.500-6.500zM12 3v9M8.500 21.500h7"/><circle cx="12" cy="12.500" r="1.200" fill="currentColor"/>', 20),
  t_clone: svg('<path d="M9 13c1-2-1.500-3.500-1.500-6a4.500 4.500 0 0 1 9 0c0 2.500-2.500 4-1.500 6h5v5H4v-5zM4 21.500h16"/>', 20),
  t_heal: svg('<path d="M4.500 13.500l9-9a4.200 4.200 0 0 1 6 6l-9 9a4.200 4.200 0 0 1-6-6zM10 8l6 6"/><path d="M12 11.900v.2M10.500 13.400v.2M13.500 13.400v.2" stroke-width="2"/>', 20),
  clock: svg('<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2h5"/>'),
  play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M6 3.500v17l14-8.500z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>',
  key: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 4l8 8-8 8-8-8z"/></svg>',
  group: svg('<path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M8 8h5v5H8zM13 11h3v5h-5v-3"/>'),
  ungroup: svg('<path d="M3 3h8v8H3zM13 13h8v8h-8z"/><path d="M15 3l6 6M21 3l-6 6" stroke-width="2"/>'),
  t_center: svg('<path d="M12 2v6M12 16v6M2 12h6M16 12h6M12 11.9v.2"/>', 20),
  t_push: svg('<path d="M3 8c5 0 5 8 10 8h7M16 12l4 4-4 4"/>', 20),
  t_paint: svg('<path d="M20 3L10 13M9 14c-3 0-2.500 4-6 5 3 3 9 2 9-2 0-2-1-3-3-3z"/>', 20),
  t_erase: svg('<path d="M8 19L3.500 14.500 14 4l6 6-9 9zM8 19h12M9 9l6 6"/>', 20),
  reel: svg('<path d="M3 6h18v12H3zM9 6v12M15 6v12"/><path d="M3 6h6v12H3z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.800" fill="currentColor" stroke="none"/><path d="M15 18l6-12v12z" fill="currentColor" stroke="none"/>'),
  undo: svg('<path d="M4 9h11a5 5 0 0 1 0 10H8M8 5 4 9l4 4"/>'),
  redo: svg('<path d="M20 9H9a5 5 0 0 0 0 10h7M16 5l4 4-4 4"/>'),
  nodes: svg('<circle cx="6" cy="6" r="3.500" fill="currentColor" stroke="none"/><path d="M14 14.500h7.500V22H14z" fill="currentColor" stroke="none"/><path d="M6 6h5.500a6.250 6.250 0 0 1 6.250 6.250V16" stroke-width="2.6"/>'),
  fit: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'),
};
function iconBtn(icon, label, onClick, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = ('ph-icon ' + cls).trim();
  b.innerHTML = ICON[icon];
  b.dataset.ic = icon;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}
// no celular não tem mouse pra parar em cima: o nome curto vai embaixo do ícone
const SHORT = {
  eye: ['Ocultar', 'Hide'], hide: ['Mostrar', 'Show'], shuffle: ['Sortear', 'Shuffle'], turn: ['Resetar', 'Reset'], quarter: ['Girar', 'Rotate'], lock: ['Destravar', 'Unlock'], open: ['Travar', 'Lock'],
  copy: ['Duplicar', 'Duplicate'], many: ['Várias', 'Several'], flipH: ['Horizontal', 'Flip H'], flipV: ['Vertical', 'Flip V'], crop: ['Cortar', 'Crop'], fillup: ['Preencher', 'Fill'], fitin: ['Caber', 'Fit'],
  frame: ['Centralizar', 'Center'], up: ['Subir', 'Up'], down: ['Descer', 'Down'], trash: ['Apagar', 'Delete'], before: ['Antes', 'Before'], after: ['Depois', 'After'],
};
function shortNames(host) {
  host.querySelectorAll('.ph-icon').forEach((b) => {
    const k = b.classList.contains('pp-left') ? 'before' : b.classList.contains('pp-right') ? 'after' : b.dataset.ic === 'turn' && host.classList.contains('ph-bar') ? 'quarter' : b.dataset.ic;
    if (SHORT[k]) b.dataset.short = pick(SHORT[k]);
  });
  return host;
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
    await readMode(document.body.classList.contains('is-embed'));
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
    let many = new Set(); // as outras escolhidas junto
    let picks = false; // no toque: cada linha soma ou tira
    let cropping = false;
    let ear = null; // o som que mexe nos pontos (microfone ou música)
    let openFx = (unborn && S.stack.at(-1)) || S.stack[0] || null; // efeito aberto na lista
    let picking = false; // lista de efeitos pra somar (no celular; no computador fica sempre aberta)
    let morePats = false;

    let sideTab = 'fx'; // à direita: os efeitos da imagem, a camada escolhida ou a ferramenta na mão
    const sidebar = div('mo-controls vt-controls ob-controls');
    const stage = div('mo-stage');
    const resultTitle = div('mo-result-title');
    const previewWrap = div('vt-preview-wrap ob-preview-wrap ph-preview');
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.append(resultTitle, previewWrap);
    // camadas, presets, cores e formato: à direita, em abas; à esquerda só o que edita
    const side = div('mo-controls ob-controls ph-side');
    const root = div('mo-layout ph-layout', sidebar, stage, side);
    const narrow = window.matchMedia('(max-width: 1000px)');
    // celular: barra em cima, faixa de ferramentas embaixo, um ajuste por vez
    const phone = window.matchMedia(PHONE);
    const looksFirst = (items) => [...items.filter((x) => x.name === tl('looks')), ...items.filter((x) => x.name !== tl('looks'))];
    const named = (name, el) => ((el.dataset.name = name), el);
    const makeSelect = (o) => (phone.matches ? createOptionStrip(o) : createSelect(o));
    let tab = 'fx'; // ferramenta aberta no celular
    if (phone.matches) S.drag = 'photo'; // lá a ferramenta só vale na página Pincel
    let folded_ = false; // painel recolhido
    let typing = false; // teclado aberto
    let fxGroup = 'bend';
    const pick = {};
    const topBar = div('pp-bar');
    let closeSheet = null;
    container.appendChild(root);
    const panels = createPanels({ root, sidebar, stage, side, div, iconBtn, tl, alone: () => phone.matches, busy: () => nodesOpen || timeOpen, pulled: () => isOpening() && (fixedAt = ''), count: () => S.layers.length, simple: () => goSimple(true), rebuild: () => (buildSidebar(), layout()) });
    const prefs = createPrefs((id) => !!FX[id], (k) => {
      paintBack(stage, P);
      if (!here()) return;
      if (k === 'ruler' || k === 'all') (rulers.paint(), layout());
      if (k === 'unit' || k === 'dpi' || k === 'all') buildSidebar();
      rulers.paint(true);
      paintBox();
      paintViewBar();
    });
    const { P } = prefs;
    paintBack(stage, P);
    const midi = createMidi({ root, P, say: (n) => showToast(tl('midiGot').replace('{n}', n)), done: () => here() && history.record() });
    if (P.midi) midi.on().catch(() => {});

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
    let onStage = false;
    const bare = document.body.classList.contains('is-embed'); // dentro de outro site
    const isFull = () => bare || onStage || document.fullscreenElement === previewWrap;
    // no celular: do topo até o painel, de borda a borda
    const phoneRoom = () => Math.max(120, sidebar.getBoundingClientRect().top - previewWrap.getBoundingClientRect().top);
    // abrir ou fechar painel (Avançado, abas, Nós, Timeline) muda o espaço da prévia, não o
    // recorte nem o tamanho do arquivo. A capa intocada segue a janela; depois da primeira
    // mudança a proporção fica parada, até a pessoa escolher o formato
    let fixedAt = ''; // '': solta; a medida da janela: segura até ela mudar; '*': parada
    const winKey = () => (phone.matches ? `${window.innerWidth}${window.innerWidth > window.innerHeight ? 'h' : 'v'}` : `${window.innerWidth}x${window.innerHeight}`);
    function holdFrame() {
      // recém-esvaziada, a peça fica com a proporção que está na tela
      if (S.format === FILL_VALUE && !S.fill && !isOpening() && !isFull()) S.fill = Math.round(shownRatio * 1e4) / 1e4;
      if (!fixedAt && S.fill && !isFull()) fixedAt = winKey();
    }
    for (const n of ['pointerdown', 'keydown']) root.addEventListener(n, holdFrame, true);
    function freeRatio() {
      if (S.fill && (fixedAt === '*' || fixedAt === winKey() || (phone.matches && typing))) return S.fill;
      const live = phone.matches ? Math.max(0.4, Math.min(2.6, stage.clientWidth / phoneRoom())) : fillRatio(stage, previewWrap);
      if (fixedAt) fixedAt = winKey();
      return (S.fill = Math.round(live * 1e4) / 1e4);
    }
    const ratio = () => (S.format === FILL_VALUE ? (isFull() ? Math.max(0.4, Math.min(2.6, window.innerWidth / window.innerHeight)) : freeRatio()) : S.format === OWN ? S.page.w / S.page.h : (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio);
    // o tamanho do arquivo: o da folha livre, ou o lado maior escolhido em Exportar
    // o modo simples não mostra medida: a de poucos cm escolhida noutra aba não encolhe a imagem
    const pngLongNow = () => (isSimple() ? Math.max(1080, getPngSize()) : getPngSize());
    const outSize = (long) => (long ? sizeFor(shownRatio, long) : S.format === OWN ? pagePixels(S.page).size : sizeFor(shownRatio, pngLongNow()));
    // no programa a prévia sai inteira, até 4K; se a placa não acompanhar, ela encolhe sozinha
    let livePixels = isDesktop ? 8.3e6 : 1.6e6;
    let shownRatio = 1;
    let relayout = false;
    function layout() {
      if (!here()) return;
      canvas.style.objectFit = isFull() ? 'contain' : '';
      relayout = eng.isRecording();
      if (relayout) return;
      roomNodes();
      if (fixedAt && S.fill && !isOpening()) fixedAt = '*';
      const r = (shownRatio = ratio());
      fitPieces(r);
      fitPreview(stage, previewWrap, r);
      // no celular a imagem cabe inteira acima do painel aberto
      if (phone.matches && !isFull()) {
        previewWrap.style.maxWidth = `${Math.floor(Math.min(stage.clientWidth, phoneRoom() * r + 0.5))}px`;
      }
      // a medida sem o zoom da tela
      const rect = { width: previewWrap.offsetWidth, height: previewWrap.offsetHeight };
      const w = Math.max(200, isFull() ? Math.min(rect.width, rect.height * r) : rect.width);
      const k = Math.max(0.5, Math.min(Math.min(2, window.devicePixelRatio || 1), Math.sqrt(livePixels / Math.max(1, (w * w) / r))));
      eng.setSize(w * k, (w * k) / r);
      exportSec?.refresh();
      paintBox();
    }

    if (isDesktop) {
      let frames = 0;
      let slow = 0;
      let from = performance.now();
      let seen = false;
      const beat = () => {
        if (here()) seen = true;
        else if (seen) return; // saiu do Studio
        frames++;
        const gone = performance.now() - from;
        if (gone > 1000) {
          const fps = (frames * 1000) / gone;
          slow = here() && !document.hidden && gone < 3000 && eng.moves() && !eng.isRecording() && fps < 40 ? slow + 1 : 0;
          if (slow > 1 && livePixels > 1.6e6) {
            livePixels = Math.max(1.6e6, livePixels * 0.6);
            slow = 0;
            layout();
          }
          frames = 0;
          from = performance.now();
        }
        requestAnimationFrame(beat);
      };
      requestAnimationFrame(beat);
    }

    // ---- estado → motor ----
    const themeName = () => {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    };
    const palette = () => paletteFromPattern(patternState, themeName());
    const themeHex = () => [...palette().colors].slice(0, 8);

    // ---- texto e formas: cada camada vira uma imagem ----
    const cssOf = (f) => (Object.hasOwn(JP_FONTS, f) ? japanCss(f) : latinCss(f));
    const hexOf = (c) => (c === '' ? '' : typeof c === 'string' ? c : c === 0 ? palette().bg : themeHex()[(c - 1) % Math.max(1, themeHex().length)] || '#f1eec0');
    const drawn = new Map(); // camada → { key, canvas, em }
    let fontTick = 0;
    const fontsNew = () => (fontTick++, eng.fontsChanged(), isOpening() && placeOpening(shownRatio));
    // o texto de cada Arquivo vira distorção já pronto pro motor
    function syncData() {
      for (const f of S.stack) {
        const s = f.dt || DATA_TEXT;
        if (FX[f.id]?.data && !f.lu && !eng.hasMedia(dataKey(s))) eng.setMedia(dataKey(s), dataCanvas(textData(s)));
      }
    }
    // com a cor da camada valendo no Feltro, um cinza ou branco escolhido leva um
    // fio de amarelo: é como o efeito separa ele dos tons de cinza das capas
    const feltOf = () => S.stack.find((f) => f.id === 'felt' && f.on);
    const OWN_AT = FX.felt.p.findIndex((p) => p.k === 'own');
    const seenInk = (c) => {
      const h = hexOf(c);
      if (!h || !feltOf()?.v[OWN_AT] || COVER_TONES.includes(c)) return h;
      const rgb = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const v = Math.min(...rgb);
      return v < 9 || Math.max(...rgb) - v > 8 ? h : '#' + [v, v, v - 9].map((x) => x.toString(16).padStart(2, '0')).join('');
    };
    // a pessoa trocou a cor de uma camada: tem que aparecer, mesmo com um efeito
    // que pinta com o tema por cima
    const told = new Set();
    function inkPicked() {
      const photo = S.layers.some((l) => l.on && !isPiece(l) && l.src && eng.hasMedia(l.src));
      for (const f of S.stack) {
        const def = FX[f.id];
        if (!f.on || !(def?.ramp || f.id === 'dither')) continue;
        // a opção do próprio efeito que usa a cor do que está embaixo
        const real = (o) => /^(?:From (?:the )?photo|Photo|Photo color|Photo and color)$/.test(o[1]);
        const at = def.p.findIndex((p) => ['color', 'col', 'ink', 'look', 'mode', 'fill'].includes(p.k) && p.opts?.some(real));
        const own = at < 0 ? -1 : def.p[at].opts.findIndex(real);
        if (own >= 0 && f.v[at] === own) continue;
        if (f.id === 'felt' && !photo) {
          f.v[OWN_AT] = 1;
          continue;
        }
        if (f.id === 'felt' && f.v[OWN_AT]) continue;
        if (told.has(f.id)) continue;
        told.add(f.id);
        const use = () => ((f.v[f.id === 'felt' ? OWN_AT : at] = f.id === 'felt' ? 1 : own), update(), buildSidebar(), history.record());
        showToast(tl('inkByFx').replace('{e}', nm(def.n)), { duration: 7000, actions: own >= 0 || f.id === 'felt' ? [[tl('inkUse'), use]] : [] });
      }
    }
    function syncPieces(list, small = false) {
      for (const l of list) {
        l.skh = hexOf(l.skc ?? 1);
        l.sch = hexOf(l.sc ?? 0);
        if (!isPiece(l)) continue;
        l.hole = isText(l) && l.t.hole ? hexOf(l.t.ink) : '';
        const T = isDraw(l) ? { ...l.t, st: l.t.st.map((o) => ({ ...o, c: seenInk(o.c) })) } : { ...l.t, ink: seenInk(l.t.ink), ink2: seenInk(l.t.ink2 ?? '') };
        if (isText(l)) Object.assign(T, { plate: hexOf(T.plate), lineInk: hexOf(T.lineInk), inks: T.alt === 2 ? themeHex() : null });
        const key = JSON.stringify([T, isText(l) ? fontTick : 0]);
        const old = drawn.get(l.src);
        if (old?.key === key) continue;
        const put = (r) => (drawn.set(l.src, { key, ...r }), eng.setMedia(l.src, r.canvas));
        const r = isText(l) ? drawText(T, cssOf(T.font), small ? 480 : Math.min(4096, MAX_TEX)) : isDraw(l) ? drawStrokes(T, small ? 160 : 1800) : drawForm(T, allShapeDefs(), small ? 160 : 1400);
        if (r.then) {
          // enquanto a forma nova carrega, a de antes continua na imagem
          drawn.set(l.src, { ...old, key });
          r.then((x) => {
            if (!here() || drawn.get(l.src)?.key !== key) return;
            put(x);
            update();
            buildSidebar();
          }).catch((err) => console.warn('Studio: forma', err));
        } else put(r);
      }
    }
    function dropPieces() {
      const used = new Set(S.layers.map((l) => l.src));
      for (const src of drawn.keys()) if (!used.has(src) && !src.includes(':p-')) (drawn.delete(src), eng.dropMedia(src));
    }
    // o corpo da letra em % da altura da imagem
    const bodyOf = (l) => {
      const d = drawn.get(l.src);
      return d?.canvas ? (unitOf(shownRatio, d.canvas.width / d.canvas.height) * l.zoom * d.em) / d.canvas.height : 0;
    };
    const setBody = (l, v) => {
      const d = drawn.get(l.src);
      if (d?.canvas) l.zoom = lim((v * d.canvas.height) / d.em / unitOf(shownRatio, d.canvas.width / d.canvas.height), 0.5, 4000);
    };
    // muda o texto sem mudar o tamanho da letra; o lado do alinhamento fica parado
    function editText(l, change, grow = false) {
      const was = layerBox(l);
      const body = bodyOf(l);
      const kept = laid();
      change();
      syncPieces([l]);
      if (body) setBody(l, body);
      const now = layerBox(l);
      if (grow && was && now) {
        const d = turn([((now.W - was.W) / 2) * (1 - l.t.align), (now.H - was.H) / 2], l.rot);
        l.x = lim(l.x + (d[0] / shownRatio) * 100, -200, 200);
        l.y = lim(l.y + d[1] * 100, -200, 200);
      }
      if (kept) S.grid.sig = laySig();
      update();
      refreshRow(l);
    }
    // o formato mudou: texto e forma continuam do mesmo tamanho na peça
    // ---- a peça de abertura: inteira na grade em qualquer proporção, até alguém mexer ----
    const some = (o) => (o && Object.keys(o).length ? o : 0);
    const openSig = () => JSON.stringify([S.layers.map((l, i) => [some(l.a), ...(i ? [l.src, l.t, l.x, l.y, l.zoom, l.sx, l.sy, l.rot, l.on, l.op, l.blend] : [l.src, l.x, l.y, l.zoom, l.rot])]), S.stack.map((f) => [f.id, f.on, f.v, some(f.a), some(f.q), f.m, f.b, f.w, f.l])]);
    const isOpening = () => !!openAs && openAs === openSig() && isOpeningStack(S.stack, coverOf(S.layers) || 'kata');
    // refaz a capa que está na folha, no formato de agora
    function placeOpening(r, key = coverOf(S.layers) || 'kata') {
      S.layers = openingLayers(newLayer, r, measure, key, patternState);
      S.stack = openingStack(key, r);
      openFx = S.stack[0];
      coverInk = inkFor(patternState);
      openAs = openSig();
    }
    // outra paleta com a capa na folha: as letras dela trocam de cor na hora
    let coverInk = '';
    function inkCover() {
      const now = inkFor(patternState);
      if (coverInk && now !== coverInk) {
        const fresh = isOpening();
        for (const l of S.layers) if (l.src.startsWith('text:open-') && l.t.ink === coverInk) l.t.ink = now;
        if (fresh) openAs = openSig();
      }
      coverInk = now;
    }
    // cada vez que o Studio abre, outra capa, com a paleta dela
    function openCover(r) {
      let seen = [];
      try {
        seen = JSON.parse(localStorage.getItem('kata:studio-covers')) || [];
      } catch {}
      const [key, now] = nextCover(Array.isArray(seen) ? seen : []);
      try {
        localStorage.setItem('kata:studio-covers', JSON.stringify(now));
      } catch {}
      homeTheme ||= themeNow();
      if (themes[key]) applyTheme(key, themes, { keepShapes: true });
      coverTheme = key;
      placeOpening(r, key);
    }
    function backHome() {
      // quem escolheu outra paleta com a capa aberta fica com a que escolheu
      if (homeTheme && patternState.themeKey === coverTheme) putTheme(homeTheme);
    }
    // entrou coisa da pessoa: o exemplo sai inteiro, com o efeito dele, e a foto cobre a folha
    const isBlank = () => S.layers.length === 1 && S.layers[0].src.startsWith('form:') && [tl('blank'), 'Fundo', 'Background'].includes(S.layers[0].name);
    function leaveOpening() {
      if (!isExample(S.layers) && !isBlank()) return;
      if (isOpeningStack(S.stack, coverOf(S.layers) || 'kata')) {
        S.stack = [];
        openFx = null;
        backHome();
      }
      // sem corrigir a luz: a foto entra como ela é
      S.layers = [newLayer('sample:' + START, { auto: false })];
      S.grid = newGrid();
      eng.sample(START);
      sel = 0;
      many.clear();
      openAs = '';
    }
    // preset e Sorte trocam o efeito inteiro: o cartaz do exemplo dá lugar à foto dele
    function exampleToPhoto() {
      if (!isExample(S.layers) || pics().length) return;
      homeTheme = null; // a paleta que está na tela continua: a miniatura foi feita com ela
      S.layers = [examplePhoto(newLayer, shownRatio)];
      eng.sample(OPEN_PHOTO);
      S.grid = newGrid();
      sel = 0;
      many.clear();
      openAs = '';
    }
    // na entrada: a foto da pessoa ou a folha vazia, em um toque
    const minePick = filePick('image/*', (list) => here() && useFiles(list), true);
    const startBar = div('ph-start');
    startBar.addEventListener('pointerdown', (e) => e.stopPropagation());
    // o que ela acabou de fazer em outra aba (main.js conta em __kataFrom)
    const fromMode = () => (window.__kataFrom?.image && window.__kataFrom.id !== 'studio' ? window.__kataFrom : null);
    async function bringFrom(from) {
      if (busyRec()) return;
      const was = snap();
      const blob = await Promise.resolve(from.image()).catch(() => null);
      if (!here()) return;
      if (!blob) return showToast(tl('notPhoto'));
      leaveOpening();
      sel = 0;
      if ((await usePhoto(blob, 0)) === false) return void (here() && restoreSnap(was));
      if (here()) fitFormat(eng.media(S.layers[0].src)?.aspect, S.layers[0]);
    }
    function paintStart() {
      const blank = isBlank();
      // mexeu, sai de cima: trocar a foto e somar continuam no painel
      if ((blank ? S.stack.length : !isOpening()) || eng.isRecording()) return startBar.remove();
      const from = blank ? null : fromMode();
      const key = langNow() + blank + (from?.id || '');
      if (startBar.isConnected && startBar.dataset.key === key) return;
      startBar.dataset.key = key;
      startBar.classList.toggle('is-blank', blank);
      startBar.replaceChildren(minePick, createButton({ label: tl('mineNow'), variant: 'primary', onClick: () => minePick.click() }).el, ...(from ? [createButton({ label: tl('bringMode').replace('{m}', from.name), onClick: () => bringFrom(from) }).el] : []), ...(blank ? [] : [createButton({ label: tl('emptyNow'), onClick: startEmpty }).el]));
      previewWrap.append(startBar);
    }
    // começar do zero pede as camadas à vista
    function startEmpty() {
      if (busyRec()) return;
      setSimple(false);
      tab = 'layers';
      leftTab = 'add';
      if (!phone.matches) (panels.openRail(), panels.show('side'));
      clearAll();
      layout();
    }
    // folha em branco. O Voltar traz tudo de novo
    function clearAll() {
      if (busyRec()) return;
      history.record();
      if (isOpening()) backHome();
      const now = snap();
      const fresh = defaultState();
      restoreSnap({ ...now, open: false, asp: 0, push: '', paint: '', stay: '', state: { ...fresh, format: S.format, fill: S.fill, page: S.page, layers: [newLayer(pieceId('form'), { t: newForm({ form: 'rect', ink: 0 }), auto: false, name: tl('blank'), sx: Math.max(100, shownRatio * 100), sy: Math.max(100, 100 / shownRatio) })], stack: [] } });
      openFx = null;
      sel = 0;
      many.clear();
      buildSidebar();
      history.record();
      showToast(tl('cleared'));
    }
    function fitPieces(r) {
      const was = pieceRatio;
      pieceRatio = r;
      if (was !== r && isOpening()) {
        placeOpening(r);
        // são camadas novas: o motor precisa receber
        return void queueMicrotask(update);
      }
      if (!was || was === r) return;
      if (laid()) return void relay(r);
      const user = reflow;
      reflow = false;
      // de onde cada camada estava, antes de mudar
      const before = user && !S.grid.lay ? new Map(S.layers.map((l) => [l, l.lock ? null : bounds(l, was)])) : null;
      // a foto que enchia o quadro continua enchendo quando a pessoa puxa os painéis
      // e quando ela troca o formato: sobrava uma faixa preta do lado
      for (const l of S.layers) if (!isPiece(l) && !l.lock) keepFull(l, was, r);
      for (const l of S.layers) {
        const d = drawn.get(l.src);
        if (!d?.canvas) continue;
        const a = d.canvas.width / d.canvas.height;
        const k = unitOf(was, a) / unitOf(r, a);
        if (l.t.form === 'rect') Object.assign(l, { sx: (l.sx * k * r) / was, sy: l.sy * k });
        else l.zoom *= k;
      }
      if (before) for (const [l, b] of before) if (b) settle(l, b, was, r);
    }
    let reflow = false; // a pessoa trocou o formato agora
    // a camada volta pra mesma distância da beirada, e encolhe se não couber
    function settle(l, b, was, r) {
      // a que cobria a folha continua cobrindo sozinha
      if (b.l < 0.012 && b.t < 0.012 && b.r > was - 0.012 && b.b > 0.988) return;
      const a = eng.media(l.src).aspect;
      if (!isPiece(l)) l.zoom *= unitOf(was, a) / unitOf(r, a);
      const to = keepPlace(b, was, r);
      if (l.t?.form !== 'rect') l.zoom *= to.s;
      const n = bounds(l, r);
      l.x = lim(l.x + (to.x - (n.l + n.r) / 2 / r) * 100, -200, 200);
      l.y = lim(l.y + (to.y - (n.t + n.b) / 2) * 100, -200, 200);
      l.zoom = lim(l.zoom, 0.5, 4000);
    }
    // ---- grade e layouts ----
    const theGrid = (r = shownRatio) => gridOf(S.grid, r || 1);
    function bounds(l, asp) {
      const f = layerBox(l, asp)?.frame;
      if (!f) return null;
      const a = (f.rot * Math.PI) / 180;
      const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
      const [w, h] = [(f.w * c + f.h * s) / 2, (f.w * s + f.h * c) / 2];
      return { l: f.cx * asp - w, r: f.cx * asp + w, t: f.cy - h, b: f.cy + h };
    }
    // onde tudo está agora, num número: mexeu à mão, o layout deixa de mandar
    function laySig() {
      const s = JSON.stringify(S.layers.map((l) => [l.x, l.y, l.zoom, l.rot, l.sx, l.sy, l.cl, l.cr, l.ct, l.cb]));
      let h = 7;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
      return h;
    }
    const laid = () => !!S.grid.lay && S.grid.sig === laySig();
    const lookOf = {
      aspect: (l) => eng.media(l.src)?.aspect || 0,
      body: (l) => bodyOf(l),
      em: (l) => (drawn.get(l.src)?.canvas ? drawn.get(l.src).em / drawn.get(l.src).canvas.height : 1),
      focus: (l) => eng.media(l.src)?.info?.focus || [0.5, 0.5],
    };
    const layOut = (layers, id, flip, r = shownRatio) => arrange(layers, id, theGrid(r), lookOf, flip).forEach(([l, o]) => Object.assign(l, o));
    function useLay(id, flip = S.grid.flip, r = shownRatio) {
      layOut(S.layers, id, flip, r);
      Object.assign(S.grid, { lay: id, flip, asp: r, sig: laySig() });
    }
    const allReady = () => S.layers.every((l) => eng.media(l.src));
    // folha nova ou grade nova: as peças voltam pro lugar delas no layout
    function relay(r = shownRatio) {
      if (!laid() || !allReady()) return;
      pieceRatio = r;
      useLay(S.grid.lay, S.grid.flip, r);
    }
    function pickLay(id, flip) {
      cropping = false;
      const fresh = !laid();
      useLay(id, flip);
      update();
      markLay();
      paintZoom();
      if (fresh) buildSidebar(); // a chave de virar aparece junto
      history.record();
    }
    let layTiles = [];
    function markLay() {
      const on = laid() ? S.grid.lay : '';
      layTiles.forEach(({ id, el }) => (el.classList.toggle('is-on', id === on), el.setAttribute('aria-pressed', String(id === on))));
    }
    // dá pra ler? a diferença de luz entre a letra e o que está atrás dela
    function clarity(layers) {
      const words = layers.filter((l) => l.on && isText(l) && eng.media(l.src));
      if (!words.length) return 1;
      const h = Math.round(96 / Math.max(1, shownRatio));
      const w = Math.max(8, Math.round(h * shownRatio));
      const img = eng.mini(w, h, { layers: layers.filter((l) => !words.includes(l)) });
      if (!img) return 1;
      let worst = 1;
      for (const l of words) {
        const b = bounds(l, shownRatio);
        const ink = lumHex(hexOf(l.t.ink));
        let bad = 0;
        let n = 0;
        for (let y = Math.max(0, Math.floor(b.t * h)); y < Math.min(h, b.b * h); y++)
          for (let x = Math.max(0, Math.floor((b.l / shownRatio) * w)); x < Math.min(w, (b.r / shownRatio) * w); x++) {
            const k = (y * w + x) * 4;
            n++;
            bad += Math.abs((0.299 * img.data[k] + 0.587 * img.data[k + 1] + 0.114 * img.data[k + 2]) / 255 - ink) < 0.3;
          }
        if (n && l.t.plate === '') worst = Math.min(worst, 1 - bad / n);
      }
      return worst;
    }
    function shuffleLay() {
      if (eng.isRecording() || !shownRatio) return;
      const all = LAYS.flatMap((l) => [[l.id, false], [l.id, true]]).filter(([id]) => id !== S.grid.lay).sort(() => Math.random() - 0.5);
      let best = null;
      for (const [id, flip] of all.slice(0, 7)) {
        const list = S.layers.map((l) => ({ ...l }));
        layOut(list, id, flip);
        const score = clarity(list);
        if (!best || score > best.score) best = { id, flip, score };
        if (score > 0.9) break;
      }
      pickLay(best.id, best.flip);
      const sw = root.querySelector('.ph-layflip input, .ph-layflip [role=switch]');
      if (sw) buildSidebar();
    }
    // cada efeito ligado fica com uma parte dos módulos, sem se repetir
    function shareCells() {
      const list = S.stack.filter((f) => f.on);
      if (!list.length) return showToast(tl('needFx'));
      const seed = Math.floor(Math.random() * 360);
      const n = Math.max(2, list.length);
      list.forEach((f, i) => {
        const from = Math.round((100 * i) / n);
        f.w = CELLS;
        f.k = [from, Math.round((100 * (i + 1)) / n) - from, seed, 0, '#ea4530'];
      });
      touched();
      buildSidebar();
      history.record();
    }
    function gridEls() {
      const G = S.grid;
      // no celular cada botão é uma ficha
      const group = (...b) => (phone.matches ? b : [div('ph-cellacts', ...b)]);
      const done = () => (relay(), update(), paintArea());
      const step = (k, label) => createStepper({ label, min: 1, max: 24, step: 1, value: G[k], onChange: (v) => ((G[k] = v), done()) }).el;
      return [
        createToggleSwitch({ label: tl('gridOn'), value: G.on, onChange: (v) => ((G.on = v), update(), paintArea(), paintViewBar(), history.record()) }).el,
        createToggleSwitch({ label: tl('gridSquare'), value: G.square, onChange: (v) => {
          // desligar parte da grade que já está na tela
          if (!v) { const g = theGrid(); Object.assign(G, { cols: Math.min(24, g.cols), rows: Math.min(24, g.rows) }); }
          else G.cols = shownRatio >= 1 ? G.rows : G.cols;
          G.square = v;
          done();
          buildSidebar();
          history.record();
        } }).el,
        ...(G.square ? [step('cols', tl('gridShort'))] : [step('cols', tl('gridCols')), step('rows', tl('gridRows'))]),
        slider(G, 'm', tl('gridM'), 0, 30, 0.5, '%', 5, done),
        slider(G, 'g', tl('gridG'), 0, 12, 0.5, '%', 2, done),
        ...group(
          createButton({ label: tl('gridFill'), onClick: () => addFx('cells') }).el,
          createButton({ label: tl('gridShare'), onClick: shareCells }).el,
          createButton({ label: tl('gridMark'), onClick: () => (phone.matches && (tab = 'brush'), useTool('cell')) }).el
        ),
      ];
    }
    function laySection() {
      const grid = div('ph-grid ph-posters ph-lays');
      const asp = Math.max(0.5, Math.min(2, shownRatio));
      grid.style.setProperty('--tile', String(asp));
      const own = (id) => JSON.stringify([S.layers.map((l) => [l.src, l.on, l.lock, l.t, l.blend, l.op, l.tint, l.cut, l.shape, l.top]), { ...S.grid, lay: 0, sig: 0, asp: 0 }, shownRatio.toFixed(3), id, fontTick]);
      layTiles = LAYS.map((y) => {
        const cv = thumbCanvas(() => own(y.id), 160, Math.round(160 / asp), () => {
          const list = S.layers.map((l) => ({ ...l }));
          layOut(list, y.id, S.grid.flip);
          return { layers: list, stack: [] };
        });
        const el = tileButton({ label: nm(y.n), canvas: cv, on: laid() && S.grid.lay === y.id, onClick: () => pickLay(y.id, S.grid.flip) });
        grid.appendChild(el);
        return { id: y.id, el };
      });
      const flip = createToggleSwitch({ label: tl('layFlip'), value: S.grid.flip, onChange: (v) => ((S.grid.flip = v), laid() ? pickLay(S.grid.lay, v) : update()) }).el;
      flip.classList.add('ph-layflip');
      // só vira o que tem layout escolhido
      return sec(tl('lays'), [createButton({ label: tl('layShuffle'), variant: 'primary', onClick: shuffleLay }).el, grid, ...(laid() ? [flip] : []), hint(tl(phone.matches ? 'layHintP' : 'layHint'))], 'ph-laysec');
    }
    const measure = (o) => {
      const { canvas: c } = drawText({ ...o, ink: '#ffffff', plate: '', lineInk: '' }, cssOf(o.font), 400);
      return c.width / c.height;
    };
    const toLayers = (list, id) =>
      list.map((o, i) => newLayer(`${o.kind}:${id ? `p-${id}-${i}` : pieceId('x').slice(2)}`, { t: o.t, x: o.x, y: o.y, zoom: o.zoom, sx: o.sx, sy: o.sy, rot: o.rot || 0, auto: false, top: true, set: true }));
    // letra solta em cima da foto: escura ou clara, pelo que está embaixo dela
    function chooseInk(list, pal, over) {
      if (!list.some((o) => o.auto)) return list;
      const w = 90;
      const h = Math.max(8, Math.round(w / shownRatio));
      const img = eng.mini(w, h, over);
      for (const o of list) {
        if (!o.auto || !img) continue;
        let sum = 0;
        let n = 0;
        const [x, y, a, b] = o.box;
        for (let j = Math.max(0, Math.floor(y * h)); j < Math.min(h, Math.ceil((y + b) * h)); j++)
          for (let i = Math.max(0, Math.floor(x * w)); i < Math.min(w, Math.ceil((x + a) * w)); i++) {
            const k = (j * w + i) * 4;
            sum += 0.299 * img.data[k] + 0.587 * img.data[k + 1] + 0.114 * img.data[k + 2];
            n++;
          }
        const g = Math.round(n ? sum / n : 0).toString(16).padStart(2, '0');
        o.t.ink = readable(`#${g}${g}${g}`, pal.dark, pal.light);
      }
      return list;
    }
    // peça antiga (o texto e a letra do cartaz de antes): vira camadas soltas
    function modernize() {
      const { text: T, poster: Q } = S;
      const add = [];
      if (Q.layout) {
        const ramp = toneRamp(themeHex(), palette().bg);
        const pal = { dark: ramp[0], light: ramp.at(-1) };
        const made = posterPieces(Q.layout, shownRatio, { ...Q, bars: Q.bars.length ? Q.bars : [palette().bg, ...themeHex()], stamp: Q.stamp || themeHex()[0] || pal.light }, pal, measure);
        for (const o of made) {
          const m = Q.move[o.key];
          if (m && o.key !== 'bar') Object.assign(o, { x: o.x + m.x, y: o.y + m.y, zoom: (o.zoom * m.s) / 100, rot: (o.rot || 0) + m.r });
        }
        add.push(...toLayers(chooseInk(made, pal, {})));
      } else if (T.on && T.text.trim()) {
        const t = textPiece({ s: T.text, font: T.font, fit: T.fit, align: 1, lead: T.lead - 40, hole: T.mode === 0, ink: T.mode === 2 ? '#ffffff' : T.ink, plate: T.mode && T.band > 0 ? T.band - 1 : '' });
        const la = measure(t);
        const k = T.size / 100;
        const [w, h] = T.turn ? [1, shownRatio] : [shownRatio, 1];
        const high = Math.min((w * 0.94 * k) / la, h * 0.94 * Math.max(1, k));
        add.push(newLayer(pieceId('text'), { t, x: T.x / 2, y: T.y / 2, rot: T.rot - (T.turn ? 90 : 0), zoom: (100 * high) / unitOf(shownRatio, la), auto: false, top: !T.under, blend: T.mode === 2 ? 5 : 0 }));
      }
      S.layers = byLevel([...S.layers, ...add].slice(0, MAX_LAYERS));
      S.text = newText();
      S.poster = { ...newPoster(), id: Q.id, colors: Q.colors };
    }
    const firstText = () => S.layers.find((l) => isText(l) && l.on)?.t.s.split('\n')[0].trim() || '';
    // ---- blueprint ----
    const lumHex = (c) => { const [r, g, b] = hexToRgb(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
    // a cor mais azul do tema, escurecida com o fundo dele: papel de blueprint
    function planPaper() {
      const p = palette();
      const blue = (c) => { const [r, g, b] = hexToRgb(c); return b - Math.max(r, g * 0.7); };
      const top = [...themeHex()].sort((a, b) => blue(b) - blue(a))[0] || p.bg;
      const darkest = [p.bg, ...themeHex()].sort((a, b) => lumHex(a) - lumHex(b))[0];
      const [a, b] = [hexToRgb(top), hexToRgb(darkest)];
      return '#' + a.map((v, i) => Math.round((v * 0.6 + b[i] * 0.4) * 255).toString(16).padStart(2, '0')).join('');
    }
    const planInk = (paper) => [palette().bg, ...themeHex()].sort((a, b) => Math.abs(lumHex(b) - lumHex(paper)) - Math.abs(lumHex(a) - lumHex(paper)))[0];
    let planRead = { key: '', data: null };
    let planTimer = 0;
    function readPlan(key) {
      const o = S.plan;
      let data = null;
      if (o.shape) {
        const def = allShapeDefs()[o.shape];
        data = def && !def.maskDataUrl ? { shape: readShape(def.draw(1000, '#ffffff', 'tl', {})) } : null;
      } else {
        const k = 360 / Math.max(shownRatio, 1);
        const img = eng.mini(Math.round(k * shownRatio), Math.round(k), { stack: [], layers: S.layers.filter((l) => !l.top) });
        data = img && { photo: readPhoto(img.data, img.width, img.height, { detail: o.detail }) };
      }
      planRead = { key, data };
    }
    function planPrims(w, h) {
      const o = S.plan;
      const [W, H] = outSize();
      const l = S.layers[0];
      const what = o.shape ? shapeName(o.shape) : srcName(l.src);
      return drawPlan(w, h, {
        ...planRead.data, sheet: o.sheet, hatch: o.hatch, dims: o.dims, cut: o.cut ? o.at : -1, px: [W, H],
        title: firstText() || what,
        rows: [[tl('pSource'), what], [tl('pSize'), `${thin(W)} × ${thin(H)} px`], [tl('pRatio'), ratioName()], [tl('pDate'), new Date().toLocaleDateString(dateLang())]],
        words: { cut: tl('pCut'), center: tl('pCenter'), detail: tl('pDetail') },
      });
    }
    const thin = (v) => String(v).replace(/\B(?=(\d{3})+$)/g, ' ');
    const ratioName = () => S.format === OWN ? `${S.page.w} × ${S.page.h} ${S.page.u}` : FORMATS.find((f) => f.value === S.format)?.caption || `${shownRatio.toFixed(2)}:1`;
    const shapeName = (k) => { const v = t('shape_' + k); return v && v !== 'shape_' + k ? v : allShapeDefs()[k]?.label || tl('own'); };
    function planFor() {
      const o = S.plan;
      if (!o.on || !shownRatio) return null;
      const key = o.shape ? 's' + o.shape : JSON.stringify([S.layers, o.detail, Math.round(shownRatio * 100), S.layers.map((l) => !!eng.media(l.src))]);
      if (key !== planRead.key) {
        clearTimeout(planTimer);
        // ler a foto custa uns 200 ms: durante o arrasto fica o desenho de antes
        if (!planRead.data || o.shape) readPlan(key);
        else planTimer = setTimeout(() => here() && (readPlan(key), update()), 260);
      }
      if (!planRead.data) return null;
      const paper = o.paper || planPaper();
      const ink = o.ink || planInk(o.sheet ? paper : palette().bg);
      return {
        key: JSON.stringify([planRead.key, o, paper, ink, firstText(), langNow(), outSize()]),
        draw: (x, w, h) => paintPlan(x, planPrims(w, h), ink, o.sheet ? paper : null, w, h, o.sheet ? paper : palette().bg),
        svg: () => {
          const [w, h] = sizeFor(shownRatio, 2000);
          return planSvg(planPrims(w, h), ink, o.sheet ? paper : null, w, h, o.sheet ? paper : palette().bg);
        },
      };
    }
    function planSection() {
      const o = S.plan;
      const els = [createToggleSwitch({ label: tl('planOn'), value: o.on, onChange: (v) => ((o.on = v), update(), buildSidebar(), history.record()) }).el];
      if (!o.on) return sec(say('Blueprint'), [...els, hint(tl('planHint'))], 'ph-plan', true);
      const defs = allShapeDefs();
      const keys = Object.keys(defs).filter((k) => !defs[k].maskDataUrl);
      els.push(
        createSegmented({ label: tl('planOf'), options: [{ value: 'photo', label: tl('planPhoto') }, { value: 'shape', label: tl('planShape') }], value: o.shape ? 'shape' : 'photo', onChange: (v) => ((o.shape = v === 'shape' ? (patternState.shapesAllowed || []).find((k) => keys.includes(k)) || keys[0] : ''), v === 'shape' && o.at === 50 && (o.at = 36), (planRead.key = ''), update(), buildSidebar()) }).el
      );
      if (o.shape) els.push(makeSelect({ label: tl('planWhich'), options: keys.map((k) => ({ value: k, label: shapeName(k) })), value: o.shape, onChange: (v) => ((o.shape = v), update()) }).el);
      else els.push(slider(o, 'detail', tl('planLines'), 0, 100, 5, '%', 50));
      els.push(
        createSegmented({ label: tl('planPaper'), options: [{ value: '1', label: tl('planSheet') }, { value: '0', label: tl('planOver') }], value: o.sheet ? '1' : '0', onChange: (v) => ((o.sheet = v === '1'), update(), buildSidebar()) }).el,
        toggle(o, 'hatch', tl('planHatch')),
        toggle(o, 'dims', tl('planDims')),
        toggle(o, 'cut', tl('planCut'), true)
      );
      if (o.cut) els.push(slider(o, 'at', tl('planAt'), 2, 98, 1, '%', 50));
      const theme = [palette().bg, ...themeHex()].map((c) => ({ value: c, color: c, name: c }));
      if (o.sheet) els.push(swatches(tl('planPaperC'), [{ value: '', color: planPaper(), name: tl('planBlue') }, ...theme], o.paper, (v) => ((o.paper = v), update())));
      els.push(swatches(tl('planInk'), [{ value: '', name: tl('planAuto') }, ...theme], o.ink, (v) => ((o.ink = v), update())), hint(tl('planSvg')));
      return sec(say('Blueprint'), els, 'ph-plan', true);
    }
    const styleName = () => (S.poster.id ? nm(POSTERS.find((x) => x.id === S.poster.id).n) : S.style ? nm(STYLES.find((x) => x.id === S.style).n) : tl('custom'));
    let lampAt = () => {};
    let tiltCheck = () => {};
    let cleanupTilt = () => {};
    let hasLamp = () => false;
    const stillMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const mouse = [0.5, 0.5]; // onde o mouse está, pros controles que o seguem
    let held = false; // pausado na tecla P
    let hands = null;
    let time = null;
    let nodes = null;
    let timeOpen = false;
    let nodesOpen = false; // a pilha vista como caixas e fios
    function update() {
      if (!here()) return;
      time?.catchEdits();
      inkCover();
      if (S.text.on || S.poster.layout) modernize();
      syncPieces(S.layers);
      syncData();
      dropPieces();
      if (S.grid.lay && shownRatio && Math.abs(S.grid.asp - shownRatio) > 1e-6 && !eng.isRecording()) relay();
      histoSoon();
      paintStart();
      eng.setOptions({
        layers: S.layers,
        stack: S.stack,
        center: S.center,
        grid: S.grid,
        letters: S.letters,
        hidden: S.hidden,
        dots: S.dots,
        mesh: S.mesh,
        trail: S.drag === 'trail' || S.trail.rec.length ? S.trail : null,
        secs: S.secs,
        loops: S.loop,
        sound: ear ? ear.levels : null,
        plan: planFor(),
        // pausado segura o quadro onde parou, não volta pra pose de descanso
        motion: S.motion,
        held,
        mouse,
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
      paintBox();
    }
    // mexeu num efeito à mão: deixa de ser o estilo pronto, mas a lista ainda
    // mostra de qual ele saiu, pra ninguém perder o lugar
    let near = '';
    function touched() {
      if (S.style || S.poster.id) {
        near = S.style || S.poster.id;
        S.style = '';
        S.poster.id = '';
        markStyle();
      }
      update();
    }

    // ---- fotos ----
    async function ensure(src) {
      if (src.startsWith('sample:')) return eng.sampleReady(src.slice(7));
      if (PIECE.test(src)) return true;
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
          const lostNow = missing;
          missing = true;
          if (l.src === 'camera' && lastShot && (await ensure(lastShot).catch(() => false))) {
            l.src = lastShot;
            missing = lostNow;
            continue;
          }
          l.src = 'sample:' + START;
          await ensure(l.src);
        }
      }
      for (const f of S.stack.filter((x) => x.lu)) {
        if (!(await ensure(f.lu).catch(() => false))) (delete f.lu, showToast(tl('lutLost'), { duration: 5000 }));
        if (req !== ensureReq || !here()) return;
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
      const [kx, ky] = [(l.sx ?? 100) / 100, (l.sy ?? 100) / 100];
      if (cover) l.zoom = Math.round(Math.max(l.zoom, 101 * Math.max(need[0] / (unit * m.aspect * kx), need[1] / (unit * ky))));
      const h = unit * (l.zoom / 100);
      const spare = [(h * m.aspect * kx - need[0]) / 2, (h * ky - need[1]) / 2].map((v) => Math.max(0, v));
      // contas com y pra cima, na medida em que a altura do quadro é 1
      const [fx, fy] = m.info.focus;
      const F = [(fx - 0.5) * h * m.aspect * kx * (l.flip ? -1 : 1), (0.5 - fy) * h * ky * (l.flipV ? -1 : 1)];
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
    function keepFull(l, was, asp) {
      const m = eng.media(l.src);
      if (!m?.aspect) return;
      const a = (l.rot * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [kx, ky] = [(l.sx ?? 100) / 100, (l.sy ?? 100) / 100];
      const look = (r) => {
        const need = [r * Math.abs(c) + Math.abs(s), r * Math.abs(s) + Math.abs(c)];
        const h = (Math.max(r / m.aspect, 1) * l.zoom) / 100;
        const [x, y] = [(l.x / 100) * r, -l.y / 100];
        return { spare: [(h * m.aspect * kx - need[0]) / 2, (h * ky - need[1]) / 2], at: [c * x - s * y, s * x + c * y], need };
      };
      const full = ({ spare, at }, slack) => at.every((v, i) => spare[i] - Math.abs(v) > -slack);
      if (!full(look(was), 0.015) || full(look(asp), 0.0005)) return;
      const { need } = look(asp);
      const unit = Math.max(asp / m.aspect, 1);
      l.zoom = Math.ceil(Math.max(l.zoom, 100 * Math.max(need[0] / (unit * m.aspect * kx), need[1] / (unit * ky))) * 10) / 10;
      const { spare, at } = look(asp);
      const [dx, dy] = at.map((v, i) => Math.min(Math.max(0, spare[i]), Math.max(-Math.max(0, spare[i]), v)));
      // arredonda pro centro, senão sobra um fio na beirada
      l.x = Math.trunc(((c * dx + s * dy) / asp) * 1000) / 10;
      l.y = Math.trunc(-(-s * dx + c * dy) * 1000) / 10;
      queueMicrotask(() => here() && update());
    }
    function frame(l) {
      const center = place(l);
      if (l === S.layers[0]) S.center = center;
    }
    let keepFrame = false;
    function setSource(i, src) {
      const l = S.layers[i];
      if (!l) return;
      const was = l.src;
      l.src = src;
      l.copy = false;
      // as cópias feitas por um estilo acompanham a foto de baixo
      S.layers.forEach((o) => o.copy && o.src === was && (o.src = src));
      cropping = false;
      if (keepFrame) keepFrame = false;
      else {
        Object.assign(l, { zoom: 100, rot: 0, sx: 100, sy: 100, ...zeros(CROPS) });
        frame(l);
        // ao vivo o assunto anda: a câmera fica no meio
        if (src === 'camera') l.x = l.y = 0;
      }
      const used = S.layers.map((o) => o.src);
      if (!used.includes('camera')) stopCamera();
      if (!used.includes('video')) closeClip();
      update();
      buildSidebar();
      history.record();
    }
    // devolve true quando a foto entrou. A camada é guardada antes de carregar:
    // se a ordem mudar no caminho, a foto vai pra camada certa
    async function usePhoto(blob, i = sel) {
      if (busyRec()) return false;
      const goal = S.layers[Math.min(i, S.layers.length - 1)];
      let ok = false;
      try {
        const small = await showWhile(shrinkPhoto(blob), previewWrap, 'dots');
        const { url, img } = await loadImageAsset(small);
        let id = null;
        try {
          id = await savePhoto(small);
          noteLastPhoto(id);
        } catch (err) {
          console.warn('Foto: sem guardar', err);
          id = Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
          showToast(tl('noSave'), { duration: 5000 });
        }
        if (here()) {
          blobs.set(id, small);
          eng.setMedia('photo:' + id, img);
          const at = S.layers.indexOf(goal);
          if (at >= 0) (setSource(at, 'photo:' + id), (ok = true));
        }
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error(err);
        if (here()) showToast(tl('badPhoto'), { kind: 'error' });
      }
      return ok;
    }
    // ---- foto ligada a um arquivo: salvou no outro programa, muda aqui ----
    const canLink = typeof window.showOpenFilePicker === 'function';
    const links = new Map(); // foto da camada → { handle, at, name }
    async function linkFile(i) {
      let handle;
      try {
        [handle] = await window.showOpenFilePicker({ types: [{ description: 'PNG, JPG, WebP', accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] } }] });
      } catch {
        return; // fechou a janela sem escolher
      }
      await readLink({ handle, at: 0, name: handle.name }, i, false);
    }
    async function readLink(k, i, keep = true) {
      const file = await k.handle.getFile();
      if (file.lastModified === k.at) return;
      // o outro programa ainda está gravando
      if (!file.size || !(await createImageBitmap(file).then((b) => (b.close(), true), () => false))) return;
      const l = S.layers[i];
      const old = l?.src;
      keepFrame = keep;
      await usePhoto(file, i);
      keepFrame = false;
      if (!l || l.src === old || !l.src.startsWith('photo:')) return;
      links.delete(old);
      links.set(l.src, { ...k, at: file.lastModified });
      buildSidebar();
    }
    let linkBusy = false;
    const linkTimer = canLink
      ? setInterval(async () => {
          if (!links.size || linkBusy || !here() || busyRec()) return;
          linkBusy = true;
          try {
            for (const [src, k] of [...links]) {
              const i = S.layers.findIndex((l) => l.src === src);
              if (i >= 0) await readLink(k, i);
            }
          } catch (err) {
            console.warn('Studio: o arquivo ligado sumiu', err);
            links.clear();
            showToast(tl('linkLost'), { duration: 5000 });
          } finally {
            linkBusy = false;
          }
        }, 1200)
      : 0;
    function linkEls(l) {
      if (!canLink || phone.matches) return [];
      const k = links.get(l.src);
      if (!k) return [createButton({ label: tl('linkOpen'), onClick: () => linkFile(S.layers.indexOf(l)) }).el, hint(tl('linkHint'))];
      return [hint(tl('linkOn').replace('{n}', k.name)), createButton({ label: tl('linkOff'), onClick: () => (links.delete(l.src), buildSidebar()) }).el];
    }
    // ---- puxar a arte pra outro programa, direto do botão de baixar ----
    function dragOut(el) {
      if (!window.chrome || !matchMedia('(pointer: fine)').matches) return;
      let url = '';
      let wait = 0;
      let turn = 0;
      el.draggable = true;
      el.title = tl('dragTip');
      el.addEventListener('pointerenter', () => {
        clearTimeout(wait);
        const mine = ++turn;
        wait = setTimeout(async () => {
          const blob = !savingPng && (await makePng());
          if (!blob || mine !== turn) return;
          if (url) URL.revokeObjectURL(url);
          url = URL.createObjectURL(blob);
        }, 160);
      });
      el.addEventListener('dragstart', (e) => {
        if (!url) return e.preventDefault();
        e.dataTransfer.effectAllowed = 'copy';
        e.dataTransfer.setData('DownloadURL', `image/png:${fileName()}.png:${url}`);
        e.dataTransfer.setDragImage(canvas, 40, 40);
      });
    }
    const pics = () => S.layers.filter((l) => !isPiece(l) && !l.copy);
    // onde entra a próxima: no lugar do exemplo que ninguém mexeu, ou numa camada nova
    function slot() {
      const own = pics();
      if (own.length === 1 && own[0].src.startsWith('sample:')) return S.layers.indexOf(own[0]);
      if (S.layers.length >= MAX_LAYERS) return showToast(tl('layersFull')), -1;
      const at = S.layers.filter((l) => !l.top).length;
      S.layers.splice(at, 0, newLayer(own[0]?.src || 'sample:' + START));
      return at;
    }
    async function useFiles(files, into = -1) {
      const project = files.find(isProject);
      if (project) return bringProject(project);
      files = files.filter((f) => isVideoFile(f) || f.type.startsWith('image/'));
      if (!files.length) return void showToast(tl('notPhoto'), { kind: 'error', duration: 5000 });
      const before_ = isExample(S.layers) || isBlank() ? snap() : null;
      if (files.length && !busyRec()) leaveOpening();
      if (files.length) track('foto', 'studio');
      const v = files.find(isVideoFile);
      if (v) return useVideo(v, into);
      for (const file of files.filter((x) => x.type.startsWith('image/')).slice(0, MAX_LAYERS)) {
        if (busyRec()) return;
        const before = S.layers.length;
        const i = into >= 0 ? into : slot();
        if (i < 0) return;
        into = -1;
        sel = i;
        const made = S.layers.length > before ? S.layers[i] : null;
        // não abriu: a camada feita pra ela sai, senão fica uma cópia da outra foto
        if (!(await usePhoto(file, i)) && made && here() && S.layers.includes(made)) {
          S.layers = S.layers.filter((l) => l !== made);
          sel = Math.min(sel, S.layers.length - 1);
          update();
          buildSidebar();
        }
      }
      // nenhuma abriu: a peça que estava aqui volta
      if (before_ && here() && S.layers.every((l) => l.src === 'sample:' + START)) restoreSnap(before_);
    }
    // ---- câmera: ao vivo numa camada, com os efeitos por cima ----
    let camLayer = null;
    let lastShot = ''; // voltando no histórico pra quando era ao vivo, entra a última foto
    const camAt = () => S.layers.findIndex((l) => l.src === 'camera');
    const cam = createCamera({
      tl,
      onLive(v, mirror) {
        if (!here()) return;
        eng.setMedia('camera', v, true);
        let at = camAt();
        const again = at >= 0;
        if (!again) at = S.layers.includes(camLayer) ? S.layers.indexOf(camLayer) : slot();
        if (at < 0) return cam.close();
        sel = at;
        camLayer = S.layers[at];
        camLayer.flip = mirror;
        setSource(at, 'camera');
      },
      async onShot(blob) {
        const at = camAt();
        if (at < 0) return;
        keepFrame = true;
        await usePhoto(blob, at);
        keepFrame = false;
        lastShot = S.layers[at]?.src || '';
      },
      async onClip(file) {
        const at = camAt();
        if (at < 0) return;
        keepFrame = true;
        await useVideo(file, at);
        keepFrame = false;
      },
      onAgain: () => useCamera(S.layers.indexOf(camLayer)),
      onClose() {
        // fechou sem tirar: volta o que estava antes
        const at = camAt();
        if (at < 0) return;
        // a câmera tinha feito a camada dela: some junto
        if (!camWas && S.layers.length > 1) {
          onlyOne();
          sel = at;
          return removeLayer(at);
        }
        if (camWas) {
          Object.assign(S.layers[at], camWas.frame);
          keepFrame = true;
        }
        setSource(at, camWas?.src || 'sample:' + START);
      },
      onFail(err) {
        if (!here()) return;
        console.warn('Studio: câmera', err);
        showToast(tl(/NotFound|Overconstrained/.test(err?.name) ? 'noCamera' : 'cameraFail'), { kind: 'error', duration: 5000 });
      },
      onState: () => here() && placeCam(),
    });
    let camWas = null; // { src, frame }: o que a câmera cobriu
    function stopCamera() {
      cam.close();
      if (here()) eng.dropMedia('camera');
    }
    function useCamera(into = -1) {
      if (busyRec()) return;
      leaveOpening();
      if (camAt() < 0) {
        camLayer = S.layers[into] || null;
        const own = pics();
        const from = camLayer || (own.length === 1 && own[0].src.startsWith('sample:') ? own[0] : null);
        const { src, zoom, rot, sx, sy, x, y, flip } = from || {};
        camWas = src ? { src, frame: { zoom, rot, sx, sy, x, y, flip, ...Object.fromEntries(CROPS.map((k) => [k, from[k]])) } } : null;
      }
      if (phone.matches && tab !== 'cam') goTab('cam');
      showWhile(cam.open(), previewWrap, 'dots');
    }
    // no computador os botões ficam em cima da imagem; no celular, no painel
    function placeCam() {
      if (phone.matches) return;
      if (cam.isOn()) previewWrap.append(cam.el);
      else cam.el.remove();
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
      const next = await openClipFile(file);
      if (req !== clipReq || !here()) return next.close(), false;
      clip?.close();
      clip = next;
      clipFile = file;
      eng.setMedia('video', clip.el, true);
      return true;
    }
    // o corte pediu outro arquivo: troca o vídeo sem mexer na camada
    async function reopenClip(file) {
      try {
        if (!(await showWhile(openClip(file), previewWrap, 'dots'))) return;
        update();
        buildSidebar();
      } catch (err) {
        console.error(err);
        if (here()) showToast(tl('badVideo'), { kind: 'error', duration: 5000 });
      }
    }
    async function useVideo(file, into = -1) {
      if (busyRec()) return;
      leaveOpening();
      const goal = into >= 0 ? S.layers[into] : null;
      try {
        if (!(await showWhile(openClip(file), previewWrap, 'dots'))) return;
        // só toca um vídeo por vez: o novo entra no lugar do que já estava
        const old = S.layers.findIndex((l) => l.src === 'video');
        if (old >= 0 && S.layers[old] !== goal) showToast(tl('oneVideo'), { duration: 4500 });
        const at = goal ? S.layers.indexOf(goal) : old >= 0 ? old : slot();
        if (at >= 0) setSource((sel = at), 'video');
        else if (old < 0) closeClip();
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
    const lookKey = () => JSON.stringify([eng.hasMedia('sample:' + START), pics()[0], pics()[1]?.src, S.center, patternState.colors, patternState.background, patternState.shapesAllowed, S.letters, shownRatio.toFixed(2), S.poster.colors]);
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
        // miniatura do que é da pessoa: refaz só quando isso muda
        for (const x of thumbs) if (x.live && x.done && x.live() !== x.key) x.done = false;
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
        if (!here()) return;
        // gravando, a placa é toda do vídeo: as miniaturas voltam quando ele acabar
        if (eng.isRecording()) return void setTimeout(pumpThumbs, 400);
        const until = performance.now() + 9;
        for (const x of thumbs) {
          if (x.done || !x.see || !x.cv.isConnected) continue;
          if (performance.now() > until) return pumpThumbs();
          x.done = true;
          if (x.live) (cache.delete(x.key), (x.key = x.live()));
          let img = cache.get(x.key);
          if (!img) {
            // o efeito ainda está sendo preparado: volta quando ele chegar
            if (eng.baking() > 3) (x.done = false);
            if (!x.done) continue;
            img = eng.mini(x.cv.width, x.cv.height, { ...x.make(), lazy: true });
            if (img === undefined) x.done = false;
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
      const live = typeof key === 'function' ? () => `${key()}|${w}x${h}` : null;
      const x = { cv, key: live ? '' : `${key}|${w}x${h}`, live, make, done: false, see: false };
      thumbs.add(x);
      seen.observe(cv);
      return cv;
    }
    const clearThumbs = () => (seen.disconnect(), thumbs.clear());
    // as fotos de baixo pra uma miniatura, com a cópia que o estilo pede
    const baseLayers = (over) => {
      const own = pics();
      // sem foto na folha, a de exemplo mostra o efeito. A miniatura tem outra
      // proporção: a foto entra inteira nela, sem o corte e o lugar da folha
      const cut = own[0] && (own[0].cl || own[0].cr || own[0].ct || own[0].cb || own[0].zoom <= 100);
      const first = own[0] ? (cut ? { ...own[0], x: 0, y: 0, rot: 0, zoom: 100, sx: 100, sy: 100, cl: 0, cr: 0, ct: 0, cb: 0 } : own[0]) : examplePhoto(newLayer, 1);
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
        list.forEach(({ id, el }) => (el.classList.toggle('is-on', id === on), el.classList.toggle('is-near', !S.style && !S.poster.id && id === near), el.setAttribute('aria-pressed', String(id === on))));
    };
    // duas fotos da pessoa já lá: o estilo só muda como a de cima se mistura
    function overLayers(over) {
      const rest = S.layers.filter((l) => !l.copy);
      const own = pics();
      if (!own.length) return S.layers;
      if (!over) return rest;
      if (own.length > 1) return rest.map((l) => (l === own[1] ? { ...l, blend: over.blend, tint: over.tint || 0, neg: !!over.neg } : l));
      return rest.flatMap((l) => (l === own[0] ? [l, newLayer(l.src, { x: l.x, y: l.y, ...over, copy: true })] : [l]));
    }
    function useStyle(st) {
      history.record();
      exampleToPhoto();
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
      const own = pics();
      const first = { ...(own[0] || newLayer('sample:' + START)), zoom: f.zoom, rot: f.rot, flip: false };
      const center = place(first, { at: f.at, cover: true, asp });
      const layers = [first];
      if (own[1]) layers.push(...own.slice(1).map((l, i) => (i || !p.over ? l : { ...l, blend: p.over.blend })));
      else if (p.over) layers.push(newLayer(first.src, { ...p.over, copy: true }));
      // com as cores do tema, as barras também saem dele
      const own2 = S.poster.colors;
      const pattern = own2 ? posterPattern(p) : null;
      const hex = own2 ? p.pal : [palette().bg, ...themeHex()];
      const ramp = toneRamp(hex.slice(1), hex[0]);
      const pal = { dark: ramp[0], light: ramp.at(-1) };
      // o nome que a pessoa já escreveu continua
      const name = S.layers.find((l) => l.set && isText(l))?.t.s.split('\n')[0].trim() || 'Kata';
      const over = { stack, layers, center, ...(pattern ? { palette: { bg: pattern.background, colors: pattern.colors.map((c) => c.color) } } : {}) };
      const pieces = toLayers(chooseInk(posterPieces(p.layout, asp, { name, bars: own2 ? bars : hex, stamp: hex[1] }, pal, measure), pal, over), p.id);
      syncPieces(pieces, true);
      const mine = S.layers.filter((l) => isPiece(l) && !l.set);
      return { p, stack, layers: byLevel([...layers, ...pieces, ...mine]), center, pattern };
    }
    function usePoster(made) {
      history.record();
      applyPoster(made);
    }
    function applyPoster({ p, stack, layers, center, pattern }) {
      S.stack = mixLocked(S.stack, stack);
      // cada peça ganha o próprio número: dá pra mexer, repetir e guardar
      S.layers = layers.map((l) => (l.src.includes(':p-') ? { ...l, src: pieceId(l.src.slice(0, 4)) } : l));
      S.center = center;
      S.poster.id = p.id;
      S.style = '';
      if (pattern) {
        patternState.background = pattern.background;
        patternState.colors = pattern.colors;
        patternState.themeKey = 'custom';
      }
      sel = Math.max(0, S.layers.findIndex((l) => !isPiece(l)));
      openFx = S.stack.at(-1);
      update();
      buildSidebar();
      history.record();
      // a foto de exemplo só é baixada quando alguém usa
      if (S.layers.some((l) => !isPiece(l) && !eng.hasMedia(l.src))) ensureAll();
    }
    const miniOf = (made, w, h, unit) =>
      eng.mini(w, h, {
        stack: made.stack, layers: made.layers, center: made.center, unit,
        ...(made.pattern ? { palette: { bg: made.pattern.background, colors: made.pattern.colors.map((c) => c.color) } } : {}),
      });
    // cortes diferentes da mesma foto, medidos na miniatura com os efeitos de
    // agora: fica o que tem mais contraste e usa mais cores
    function cropTry(layers, stack, n) {
      const long = 130;
      const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
      const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
      const thirds = [1 / 3, 1 / 2, 2 / 3];
      let best = null;
      for (let i = 0; i < n; i++) {
        const list = structuredClone(layers);
        list[0].zoom = 130 + Math.round(Math.random() * 230);
        const center = place(list[0], { at: [thirds[(i + Math.floor(Math.random() * 3)) % 3], thirds[Math.floor(i / 3) % 3]], cover: true });
        const o = { layers: list, center };
        const src = eng.mini(w, h, { ...o, stack: [] });
        const out = eng.mini(w, h, { ...o, stack });
        if (!src || !out) break;
        const score = scoreResult(out.data, src.data, w, h) + Math.random() * 0.06;
        if (!best || score > best.score) best = { score, layers: list, center };
      }
      return best;
    }
    function strongCrop() {
      if (busyRec()) return;
      if (S.layers[0].lock) return showToast(tl('isLocked'));
      history.record();
      const best = cropTry(S.layers, S.stack, 12);
      if (!best) return;
      S.layers = best.layers;
      S.center = best.center;
      sel = 0;
      update();
      buildSidebar();
      history.record();
    }
    // quatro candidatos, fica o que melhor mostra a foto e usa mais cores
    function luckyPoster() {
      history.record();
      const long = 150;
      const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
      const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
      const src = eng.mini(w, h, { stack: [] });
      let best = null;
      for (let i = 0; i < 4; i++) {
        const made = makePoster(pickPoster(S.poster.id), { rnd: Math.random });
        const out = miniOf(made, w, h);
        if (!out || !src) break;
        const score = scoreResult(out.data, src.data, w, h) + Math.random() * 0.12 - 0.5 * stale('poster', made.id);
        if (!best || score > best.score) best = { score, made };
      }
      if (best) (applyPoster(best.made), remember('poster', best.made.id));
    }
    // sorteia várias receitas, mede cada uma numa miniatura e fica com a melhor
    function lucky() {
      if (busyRec()) return;
      if (S.poster.id) return luckyPoster();
      history.record();
      exampleToPhoto();
      const long = 150;
      const w = Math.round(shownRatio >= 1 ? long : long * shownRatio);
      const h = Math.round(shownRatio >= 1 ? long / shownRatio : long);
      const src = eng.mini(w, h, { stack: [] });
      let best = null;
      const until = performance.now() + 420;
      for (let i = 0; i < 9 && (i < 3 || performance.now() < until); i++) {
        const over = Math.random() < 0.3 ? { blend: [10, 8, 9, 7, 2][Math.floor(Math.random() * 5)], zoom: 130 + Math.floor(Math.random() * 14) * 10, flip: Math.random() < 0.5, neg: Math.random() < 0.3, tint: Math.floor(Math.random() * 4) } : null;
        const stack = mixLocked(S.stack, recipe());
        const layers = overLayers(over);
        const out = eng.mini(w, h, { stack, layers });
        if (!out || !src) break;
        const kind = stack.findLast((f) => !f.lock)?.id || '';
        const score = scoreResult(out.data, src.data, w, h) + Math.random() * 0.08 - 0.5 * stale('studio', kind);
        if (!best || score > best.score) best = { score, stack, layers, kind };
      }
      if (!best) return;
      remember('studio', best.kind);
      S.stack = best.stack;
      S.layers = best.layers;
      // foto ainda inteira: às vezes o corte também entra no sorteio
      const l0 = S.layers[0];
      if (!l0.lock && l0.zoom === 100 && !l0.rot && !l0.x && !l0.y && Math.random() < 0.4) {
        const crop = cropTry(S.layers, S.stack, 5);
        if (crop) [S.layers, S.center] = [crop.layers, crop.center];
      }
      S.style = '';
      S.poster.id = '';
      if (Math.random() < 0.35) applyTheme(freshTheme(themes), themes);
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
          const img = eng.mini(w, h, { stack: j[1], unit: (long / 900) * 1.35, lazy: true });
          if (img === undefined) jobs.unshift(j);
          if (img) j[0].appendChild(eng.toCanvas(img));
          requestAnimationFrame(step);
        };
        step();
      }
      fill();
      close.focus({ preventScroll: true });
    }

    // ---- histórico, link e Galeria ----
    // a ferramenta na mão não é a peça: trocar de ferramenta não conta como passo
    // do Voltar, e voltar não troca a ferramenta
    const HELD = ['drag', 'brush', 'how', 'tol', 'near'];
    const heldNow = () => Object.fromEntries(HELD.map((k) => [k, S[k]]));
    const snap = () => ({
      // a de abertura se refaz na tela: guardada sempre igual, virar o celular não vira versão
      state: (({ drag, brush, how, tol, near, ...rest }) => structuredClone(isOpening() ? { ...rest, fill: 0, layers: openingLayers(newLayer, 1, null, coverOf(S.layers) || 'kata', patternState), stack: openingStack(coverOf(S.layers) || 'kata', 1) } : rest))(S),
      ...(isOpening() && { open: true }),
      asp: isOpening() ? 1 : Math.round(pieceRatio * 1e6) / 1e6, // a proporção em que as medidas valem
      theme: patternState.themeKey || null,
      pattern: { background: patternState.background, colors: structuredClone(patternState.colors || []), shapesAllowed: [...(patternState.shapesAllowed || [])], shapeForms: structuredClone(patternState.shapeForms || {}) },
      push: here() ? eng.getPush() : push,
      paint: here() ? eng.getPaint() : painted,
      stay: here() ? eng.getStay() : stayed,
    });
    let history = null;
    const sameLayer = (l) => l.src; // texto, forma e foto têm cada um o seu
    function restoreSnap(p) {
        if (!p || typeof p.state !== 'object') return;
        const openAt = S.stack.indexOf(openFx);
        const openId = openFx?.id;
        const { fill } = S;
        const wasAt = S.layers.map(sameLayer);
        const was = wasAt[sel];
        Object.assign(S, cleanState(p.state), heldNow());
        const cover = p.open === true ? coverOf(S.layers) || 'kata' : '';
        if (cover) Object.assign(S, { layers: openingLayers(newLayer, 1, null, cover, p.pattern) }, oldOpening(S.stack) && { stack: openingStack(cover, 1) });
        openAs = cover ? openSig() : '';
        if (p.theme && themes[p.theme]) applyTheme(p.theme, themes);
        if (p.pattern && Array.isArray(p.pattern.colors) && p.pattern.colors.length) {
          patternState.themeKey = p.theme || 'custom';
          if (p.pattern.background) patternState.background = p.pattern.background;
          patternState.colors = structuredClone(p.pattern.colors);
          if (Array.isArray(p.pattern.shapesAllowed) && p.pattern.shapesAllowed.length) patternState.shapesAllowed = [...p.pattern.shapesAllowed];
          patternState.shapeForms = cleanForms(p.pattern.shapeForms);
        }
        coverInk = inkFor(patternState);
        if (S.fill && !cover) fixedAt = '*';
        S.fill ||= fill;
        eng.setPush(typeof p.push === 'string' ? p.push : '');
        eng.setPaint(typeof p.paint === 'string' ? p.paint : '');
        eng.setStay(typeof p.stay === 'string' ? p.stay : '');
        time?.forget();
        hands?.cancel(true);
        // a escolhida acompanha a camada, não o lugar na lista; a que voltou fica escolhida
        const nowAt = S.layers.map(sameLayer);
        if (nowAt[sel] !== was && nowAt.includes(was)) sel = nowAt.indexOf(was);
        const back = nowAt.length > wasAt.length ? nowAt.findIndex((x) => !wasAt.includes(x)) : -1;
        if (back >= 0) sel = back;
        sel = Math.min(sel, S.layers.length - 1);
        // aberto continua o mesmo efeito, mesmo que a ordem tenha mudado
        openFx = (S.stack[openAt]?.id === openId && S.stack[openAt]) || S.stack.find((f) => f.id === openId) || S.stack[openAt] || S.stack.at(-1) || null;
        pieceRatio = !cover && p.asp > 0 ? p.asp : 0;
        if (pieceRatio) syncPieces(S.layers);
        layout();
        if (S.layers.every((l) => isPiece(l) || eng.hasMedia(l.src))) {
          const used = S.layers.map((l) => l.src);
          if (!used.includes('camera')) stopCamera();
          if (!used.includes('video')) closeClip();
          update();
          buildSidebar();
        } else ensureAll();
        checkFonts();
    }
    history = createHistory({
      id: 'studio',
      limit: 80,
      // a capa com que o Studio abre, como veio
      sample: (p) => {
        const key = p.open === true ? coverOf(p.state?.layers || []) || 'kata' : '';
        return key && (p.theme || 'kata') === key && p.state.format === defaultState().format ? key : '';
      },
      capture: snap,
      restore: restoreSnap,
      canvas: () => canvas,
      exportBlob: async (long) => {
        const b = await makePng(long);
        if (!b) throw Object.assign(new Error('Foto: sem imagem'), { quiet: eng.isRecording() });
        return b;
      },
      actions: {
        // no Studio o espaço é a mãozinha: o Sorte fica no Shift+L
        handSpace: true,
        moreKeys: () => moreKeys(),
        lucky: () => lucky(),
        shuffle: () => shuffleLay(),
        // a busca geral (Ctrl+K) acha e põe qualquer efeito
        effects: () => EFFECTS.map((e) => ({ name: nm(e.n), note: nm(GROUPS.find(([g]) => g === e.g)?.slice(1) || ['', '']), words: fxWords(e), id: e.id, run: () => addFx(e.id) })),
        tools: () => {
          const open = { guides: () => guidesMenu(), nodes: () => nodesOpen || openNodes(true), timeline: () => timeOpen || goTime(), reel: () => goReel(), stage: () => goStage(), prefs: () => showPrefs() };
          return STUDIO_TOOLS.filter(([id]) => !phone.matches || id === 'nodes' || id === 'reel').map(([id, n, words]) => ({
            id, name: nm(n), words,
            // no Studio simples a ferramenta mora no Avançado
            run: () => (isSimple() && goSimple(false), open[id]()),
          }));
        },
        png: () => savePng(),
        pause: () => {
          if (eng.moves()) held = true;
          else if (held) held = false;
          else S.motion = true;
          update();
          buildSidebar();
        },
      },
      stage: () => previewWrap,
      onPaint: (o) => paintTop(o),
      forLink,
      losesPhoto: (p) => p.state.layers.some((l) => isDraw(l) || (!l.src.startsWith('sample:') && !isPiece(l))),
      cleanLink: (p) => cleanLink(p, themes),
      // a peça aberta pode não ter texto, forma ou efeito; a do link pode
      linkShape: (p) => {
        p.state.layers = [{ ...newLayer(''), a: Object.fromEntries(LAYER_PARAMS.map((x) => [x.k, [[0]]])), cv: [0], an: [0], skc: null, sc: null, t: { ...textPiece({ s: '', font: '', ink: null, plate: null, lineInk: null }), ...newForm({ form: '', ink2: null }), ink: null } }];
        p.state.stack = [{ ...makeFx('dither'), n: '', i: '', j: '', o: true, xy: [0], cl: 1, nk: '', fr: [''], mm: Object.fromEntries(['', ...EFFECTS.flatMap((e) => e.p.map((x) => x.k))].map((k) => [k, ''])), c: [0], l: '', pt: [0], tx: [''], a: Object.fromEntries(EFFECTS.flatMap((e) => e.p.map((x) => [x.k, [[0]]]))), k: [null], q: Object.fromEntries(EFFECTS.flatMap((e) => e.p.map((x) => [x.k, [0]]))) }];
        p.state.gd = { x: [0], y: [0] };
        p.state.pen = { ...p.state.pen, ink: null };
        return p;
      },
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
    let hold = null; // onde a caixa estava quando a mão desceu
    let two = null; // onde estavam os dois dedos e a caixa
    let lastTap = 0;
    let moved = false;
    const r1 = (v) => Math.round(v * 10) / 10;
    // zoom em volta do ponto do mouse, sem limite apertado
    function zoomAt([x, y], k) {
      const f = boxOf();
      if (!f) return;
      setBox({ ...f, w: f.w * k, h: f.h * k, cx: x - (x - f.cx) * k, cy: y - (y - f.cy) * k }, 'scale');
    }
    let pan = null; // de onde a tela está sendo arrastada
    let first = null; // no toque, o que o dedo vai fazer se não vier o segundo
    let pinched = false; // já foi pinça: o dedo que sobra não desenha
    let trail = null; // o laço, a forma ou o traço em andamento
    let space = false; // espaço segurado: mãozinha em qualquer ferramenta
    let awayTap = false; // clicou na parte da camada que passa do canvas
    const handNow = () => space || S.drag === 'hand';
    // a seta certa pra cada ferramenta (o cursor do Kata lê daqui)
    const CROSS = ['rect', 'oval', 'lasso', 'cell', 'wand', 'pick', 'center', 'pen', 'path'];
    function paintCur() {
      const how = pan ? 'grab' : handNow() ? 'hand' : CROSS.includes(S.drag) ? 'cross' : '';
      stage.classList.toggle('is-hand', !!pan || space);
      if (how) previewWrap.dataset.cur = how;
      else delete previewWrap.dataset.cur;
      if (how === 'hand' || how === 'grab') stage.dataset.curOwn = how;
      else delete stage.dataset.curOwn;
      dispatchEvent(new Event('kata-cursor'));
    }
    // o jeito das camadas agora, pra Esc devolver
    function keepLayers() {
      const was = S.layers.map((l) => [l, structuredClone(l)]);
      const [list, at, all] = [S.layers, sel, new Set(many)];
      return () => {
        was.forEach(([l, c]) => Object.assign(l, c));
        const more = S.layers !== list || S.layers.length !== was.length;
        S.layers = was.map(([l]) => l);
        [sel, many] = [at, all];
        update();
        if (more) (buildSidebar(), history.record());
      };
    }
    // Alt e arrastar: quem anda é a cópia
    function dragCopy() {
      const at = chosen().map((l) => [l.x, l.y]);
      const n = S.layers.length;
      doubleLayer(sel);
      if (S.layers.length === n) return;
      chosen().forEach((l, i) => ([l.x, l.y] = at[i]));
    }
    // Esc no meio de um arrasto
    function dropDrag() {
      if (pan) ((view.x = pan[2]), (view.y = pan[3]), (pan = null), paintView(), paintCur());
      else if (trail) ((trail = null), (first = null), paintInk(), paintArea());
      else if (hold && moved) hold.back();
      else if (fingers.size && HAND_TOOLS.includes(S.drag)) hands.cancel();
      else return false;
      fingers.clear();
      hold = null;
      moved = false;
      handles.guide();
      rulers.say('');
      return true;
    }
    const onDown = (e) => {
      if (e.button === 1 || (e.button === 0 && handNow() && e.pointerType !== 'touch')) {
        e.preventDefault();
        previewWrap.setPointerCapture(e.pointerId);
        pan = [e.clientX - view.x, e.clientY - view.y, view.x, view.y];
        paintCur();
        return;
      }
      if (e.button > 0) return;
      e.preventDefault();
      try {
        previewWrap.setPointerCapture(e.pointerId);
      } catch {}
      const p = pointAt(e);
      fingers.set(e.pointerId, p);
      two = null;
      hold = null;
      // no celular, na página dos efeitos, o dedo mexe na luz do vidro; a foto
      // anda na página das camadas
      if (e.pointerType === 'touch' && phone.matches && tab === 'fx' && S.drag === 'photo' && fingers.size === 1 && hasLamp()) return;
      stage.classList.add('ph-live');
      if (S.drag === 'photo' && fingers.size === 1) {
        if (e.shiftKey) {
          const i = topAt(p);
          if (i >= 0) (alsoPick(i), requestAnimationFrame(() => here() && buildSidebar()));
          paintBox();
        } else if (P.pick ? topAt(p) < 0 : !boxOf()) {
          // clicou no vazio: solta a camada
          fingers.delete(e.pointerId);
          return letGo();
        } else if (P.pick && !awayTap) pickAt(p);
        hold = boxOf() && { p, f: boxOf(), alt: e.altKey && e.pointerType === 'mouse', add: e.shiftKey, back: keepLayers() };
        handles.focus();
      }
      trail = null;
      if (fingers.size > 1) (hands.cancel(), (first = null), (pinched = true));
      else if (HAND_TOOLS.includes(S.drag)) return hands.down(p, e);
      if (fingers.size > 1) return;
      pinched = false;
      const start = () => {
        const how = e.shiftKey ? 'add' : e.altKey ? 'sub' : S.how;
        if (['rect', 'oval', 'lasso'].includes(S.drag)) trail = { how, pts: [p] };
        if (S.drag === 'cell') ((trail = { how, a: p, pts: cellPts(p, p) }), paintArea());
        if (S.drag === 'wand') (eng.markLike(p, S.tol, S.near, how), (moved = true));
        if (S.drag === 'draw') startStroke(p);
        if (S.drag === 'pick') pickColor(p);
        if (painting()) paintTo(p, p);
      };
      if (e.pointerType === 'touch' && S.drag !== 'photo') first = { p, start };
      else start();
      if (S.drag === 'center' && fingers.size === 1) onMove(e);
    };
    const onMove = (e) => {
      if (pan) return void ((view.x = e.clientX - pan[0]), (view.y = e.clientY - pan[1]), paintView());
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const now = pointAt(e);
      fingers.set(e.pointerId, now);
      if (fingers.size === 2) {
        if (trail) ((trail = null), paintInk(), paintArea());
        const [a, b] = [...fingers.values()];
        const v = [(b[0] - a[0]) * shownRatio, b[1] - a[1]];
        const at = { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.max(0.02, Math.hypot(...v)), ang: (Math.atan2(v[1], v[0]) * 180) / Math.PI };
        if (!two) return void (two = { ...at, f: boxOf(), spin: false });
        const { f } = two;
        if (!f) return;
        const k = at.d / two.d;
        let r = ((at.ang - two.ang + 540) % 360) - 180;
        // gira só depois de virar de verdade; perto do reto, encaixa
        if (Math.abs(r) > 9) two.spin = true;
        if (!two.spin) r = 0;
        let rot = ((f.rot + r + 540) % 360) - 180;
        if (two.spin && Math.abs(rot - Math.round(rot / 90) * 90) < 3) rot = Math.round(rot / 90) * 90;
        r = rot - f.rot;
        const o = turn([(f.cx - two.mid[0]) * shownRatio * k, (f.cy - two.mid[1]) * k], r);
        setBox({ cx: at.mid[0] + o[0] / shownRatio, cy: at.mid[1] + o[1], w: f.w * k, h: f.h * k, rot: Math.round(rot * 10) / 10 }, 'scale');
        moved = true;
        return;
      }
      if (pinched && S.drag !== 'photo') return;
      if (first) {
        if (Math.hypot((now[0] - first.p[0]) * shownRatio, now[1] - first.p[1]) < 0.008) return;
        const go = first.start;
        first = null;
        go();
      }
      if (HAND_TOOLS.includes(S.drag)) return hands.move(was, now, e);
      if (S.drag === 'center') centerOf().splice(0, 2, r1(Math.min(100, Math.max(-100, (now[0] - 0.5) * 200))), r1(Math.min(100, Math.max(-100, (now[1] - 0.5) * 200))));
      else if (painting()) paintTo(was, now);
      else if (trail?.stroke) {
        // o navegador junta vários pontos num evento só
        const all = e.getCoalescedEvents?.() || [];
        for (const ev of all.length ? all : [e]) trail.pts.push(pointAt(ev));
        paintInk();
      } else if (trail) {
        if (S.drag === 'lasso') trail.pts.push(now);
        else if (S.drag === 'cell') trail.pts = cellPts(trail.a, now);
        else trail.pts[1] = e.ctrlKey ? squareOff(trail.pts[0], now) : now;
        paintArea();
      }
      else if (hold) {
        if (!moved && Math.hypot((now[0] - hold.p[0]) * shownRatio, now[1] - hold.p[1]) < 0.006) return;
        if (!moved && hold.alt) dragCopy();
        const d = [now[0] - hold.p[0], now[1] - hold.p[1]];
        // com Shift anda reto, no lado em que a mão foi mais longe
        if (e.shiftKey && !hold.add) d[Math.abs(d[0]) * shownRatio > Math.abs(d[1]) ? 1 : 0] = 0;
        const f = { ...hold.f, cx: hold.f.cx + d[0], cy: hold.f.cy + d[1] };
        const s = e.ctrlKey || e.metaKey || !P.snap ? { frame: f, gx: null, gy: null } : snapFrame(f, shownRatio, nearH(), snapSets(), P.toEdges);
        setBox(s.frame, 'move');
        handles.guide(s.gx, s.gy);
        sayBox(e);
      }
      moved = true;
      if (S.drag === 'center') (update(), hands.paint());
    };
    // o centro que a mão move: o do efeito aberto, se ele tem um só dele
    const centerOf = () => openFx?.c || S.center;
    const onUp = (e) => {
      if (pan) return void ((pan = null), paintCur());
      if (!fingers.delete(e.pointerId)) return;
      two = null;
      if (first) {
        const go = first.start;
        first = null;
        if (e.type !== 'pointercancel') go();
      }
      if (HAND_TOOLS.includes(S.drag)) return void (fingers.size || (moved ? ((moved = false), history.record()) : hands.up()));
      // dois toques num texto: escrever (o iPhone nem sempre manda dblclick)
      if (e.pointerType === 'touch' && !moved && !fingers.size && S.drag === 'photo') {
        const quick = e.timeStamp - lastTap < 340;
        lastTap = quick ? 0 : e.timeStamp;
        if (quick && isText(S.layers[sel])) (goTab('layers'), focusText());
      }
      if (trail && !fingers.size) {
        const t = trail;
        trail = null;
        if (t.stroke) endStroke(t);
        else if (t.pts.length > 1) eng.markShape(S.drag === 'cell' ? 'rect' : S.drag, t.pts, t.how);
        else if (t.how === 'new') eng.setPaint('');
        moved = true;
        paintInk();
      }
      hold = null;
      handles.guide();
      rulers.say('');
      const tap = awayTap && !moved;
      awayTap = false;
      if (tap) return letGo();
      if (fingers.size || !(moved || painting())) return;
      moved = false;
      history.record();
      // as opções de limpar aparecem depois do primeiro traço
      if (S.drag === 'draw' || AREA.includes(S.drag)) buildSidebar();
      paintArea();
    };
    let wheelTimer = 0;
    const onWheel = (e) => {
      e.preventDefault();
      // Ctrl é sempre zoom da tela; o resto segue as configurações
      const how = e.ctrlKey || e.metaKey ? 'zoom' : e.altKey ? (P.wheel === 'layer' ? 'pan' : 'layer') : P.wheel;
      if (how === 'pan') {
        const k = e.deltaMode ? 24 : 1;
        view.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k;
        view.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k;
        return paintView();
      }
      if (how === 'zoom') return zoomView(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), [e.clientX, e.clientY]);
      if (!stage.classList.contains('ph-live')) return;
      zoomAt(pointAt(e), Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => here() && history.record(), 350);
    };
    // ---- a tela: zoom e lugar, sem mexer na peça ----
    const view = { z: 1, x: 0, y: 0 };
    let thirds = false;
    // de um módulo até o outro, em fração da folha
    const cellPts = (a, b) => {
      const g = theGrid();
      const c = g.span(...g.at(a), ...g.at(b));
      return [[c.l / g.asp, c.t], [c.r / g.asp, c.b]];
    };
    const zoomWord = document.createElement('button');
    function paintView() {
      // a arte nunca some da tela
      const [mx, my] = [(previewWrap.offsetWidth * view.z + stage.clientWidth) / 2 - 80, (previewWrap.offsetHeight * view.z + stage.clientHeight) / 2 - 80];
      view.x = Math.max(-mx, Math.min(mx, view.x));
      view.y = Math.max(-my, Math.min(my, view.y));
      if (view.z <= 1.001 && view.z >= 0.999 && Math.hypot(view.x, view.y) < 1) Object.assign(view, { z: 1, x: 0, y: 0 });
      const on = view.z !== 1 || view.x || view.y;
      previewWrap.style.transform = on ? `translate(${view.x}px, ${view.y}px) scale(${view.z})` : '';
      zoomWord.textContent = `${Math.round(view.z * 100)}%`;
      paintBox();
      hands.paint();
    }
    function zoomView(k, at) {
      const r = previewWrap.getBoundingClientRect();
      const z = Math.min(16, Math.max(0.2, view.z * k));
      const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
      const [x, y] = at || [cx, cy];
      const q = z / view.z;
      view.x += (x - cx) * (1 - q);
      view.y += (y - cy) * (1 - q);
      view.z = z;
      paintView();
    }
    const guidesBtn = iconBtn('ruler', tl('rlTitle'), () => guidesMenu());
    guidesBtn.setAttribute('aria-haspopup', 'dialog');
    const gearBtn = iconBtn('gear', tl('pfTitle'), () => showPrefs());
    const viewBar = div('ph-view');
    function paintViewBar() {
      zoomWord.type = 'button';
      zoomWord.className = 'ph-view-z';
      zoomWord.title = tl('vFit');
      zoomWord.onclick = () => (Object.assign(view, { z: 1, x: 0, y: 0 }), paintView());
      guidesBtn.title = tl('rlTitle');
      guidesBtn.setAttribute('aria-label', tl('rlTitle'));
      guidesBtn.classList.toggle('is-on', P.ruler || S.grid.on || thirds);
      gearBtn.title = tl('pfTitle');
      gearBtn.setAttribute('aria-label', tl('pfTitle'));
      viewBar.replaceChildren(panels.menuBtn, iconBtn('stage', tl('stage'), goStage), iconBtn('minus', tl('vOut'), () => zoomView(0.8)), zoomWord, iconBtn('plus', tl('vIn'), () => zoomView(1.25)), guidesBtn, compareBtn(tl('vBefore')), iconBtn('reel', tl('reel'), goReel), clockBtn(), nodesBtn(), gearBtn);
      zoomWord.textContent = `${Math.round(view.z * 100)}%`;
    }
    function nodesBtn() {
      const b = iconBtn('nodes', tl('nodes'), () => openNodes(!nodesOpen), nodesOpen ? 'is-on' : '');
      b.setAttribute('aria-pressed', String(nodesOpen));
      return b;
    }
    function openNodes(on) {
      if (phone.matches) return goTab(on ? 'nodes' : wasTab);
      holdFrame();
      nodesOpen = on;
      if (on) (timeOpen = false, freeTime(), picking = false, nodes.refit(), track('nos', 'abrir'));
      buildSidebar();
      layout();
    }
    const nodeRoom = [0.62, 0.58]; // quanto da tela é do quadro: ao lado, ou embaixo
    function roomNodes() {
      if (!nodesOpen || phone.matches) return;
      stage.classList.toggle('nd-side', innerWidth >= 1000);
      const wide = Math.round(stage.clientWidth * nodeRoom[0]);
      stage.style.setProperty('--ndw', wide + 'px');
      stage.classList.toggle('is-tight', stage.clientWidth - (stage.classList.contains('nd-side') ? wide : 0) < 470);
      stage.style.setProperty('--ndh', Math.round(stage.clientHeight * nodeRoom[1]) + 'px');
    }
    // a divisa entre a imagem e o quadro dos nós, de arrastar
    function splitter() {
      const bar = div('nd-split');
      bar.title = tl('ndSplit');
      bar.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.preventDefault();
        bar.setPointerCapture(e.pointerId);
        const r = stage.getBoundingClientRect();
        const side = stage.classList.contains('nd-side');
        bar.onpointermove = (v) => {
          nodeRoom[side ? 0 : 1] = Math.min(0.78, Math.max(0.3, side ? (r.right - v.clientX) / r.width : (r.bottom - v.clientY) / r.height));
          layout();
        };
        bar.onpointerup = bar.onpointercancel = () => ((bar.onpointermove = null), nodes.refit(), buildSidebar());
      });
      return bar;
    }
    /** Um estilo por frame: abre a mesa da fita. */
    async function goReel() {
      if (busyRec()) return;
      const { openReel } = await import('./reel.js');
      if (!here() || document.querySelector('.ph-reel')) return;
      openReel({
        eng, layer: (src) => newLayer(src), stack: () => S.stack.filter((f) => f.on && !f.l), clip: () => (S.layers.some((l) => l.src === 'video') && clipFile ? clip : null), openClip: openClipFile, use: (file) => useVideo(file),
        palette: () => ({ bg: patternState.background || '#0a0a0a', colors: patternState.colors.map((c) => c.color) }),
      });
    }
    const goTime = () => showTime(true);
    let timeHeld = false; // foi a linha do tempo que pausou
    // fechou pausada: a peça volta a andar, senão a chave Animação ficava ligada sem nada mexer
    function freeTime() {
      if (!timeHeld) return;
      timeHeld = held = false;
      update();
    }
    function showTime(on) {
      holdFrame();
      timeOpen = on;
      nodesOpen = false;
      if (!on) freeTime();
      buildSidebar();
      layout();
    }
    function clockBtn() {
      const b = iconBtn('clock', tl('timeline'), () => showTime(!timeOpen), timeOpen ? 'is-on' : '');
      b.setAttribute('aria-pressed', String(timeOpen));
      return b;
    }
    // ---- por cima da imagem: a área marcada, o traço e as linhas ----
    const over = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    over.setAttribute('class', 'ph-over');
    over.setAttribute('viewBox', `0 0 ${MASK} ${MASK}`);
    over.setAttribute('preserveAspectRatio', 'none');
    const inkCv = document.createElement('canvas');
    inkCv.className = 'ph-inkcv';
    previewWrap.append(inkCv, over);
    const squareOff = (a, b) => {
      const d = Math.max(Math.abs(b[0] - a[0]) * shownRatio, Math.abs(b[1] - a[1]));
      return [a[0] + (Math.sign(b[0] - a[0]) * d) / shownRatio, a[1] + Math.sign(b[1] - a[1]) * d];
    };
    function paintArea() {
      const M = (v) => (v * MASK).toFixed(2);
      let d = (AREA.includes(S.drag) || (S.drag === 'pen' && S.penTo === 'area')) && eng.hasPaint() ? eng.paintEdges() : '';
      if (trail && !trail.stroke && trail.pts.length > 1) {
        const [a, b] = [trail.pts[0], trail.pts.at(-1)];
        if (S.drag === 'rect' || S.drag === 'cell') d += `M${M(a[0])} ${M(a[1])}H${M(b[0])}V${M(b[1])}H${M(a[0])}Z`;
        else if (S.drag === 'oval') {
          const [rx, ry] = [Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2];
          const [x, y] = [Math.min(a[0], b[0]), (a[1] + b[1]) / 2];
          d += `M${M(x)} ${M(y)}a${M(rx)} ${M(ry)} 0 1 0 ${M(rx * 2)} 0a${M(rx)} ${M(ry)} 0 1 0 ${M(-rx * 2)} 0`;
        } else d += 'M' + trail.pts.map((p) => `${M(p[0])} ${M(p[1])}`).join('L');
      }
      const t = MASK / 3;
      over.innerHTML = (shownRatio && (S.grid.on || S.drag === 'cell') ? `<path class="ph-cells is-under" d="${gridPath(theGrid(), MASK)}"/><path class="ph-cells" d="${gridPath(theGrid(), MASK)}"/>` : '') + (thirds ? `<path class="ph-thirds" d="M${t} 0V${MASK}M${t * 2} 0V${MASK}M0 ${t}H${MASK}M0 ${t * 2}H${MASK}"/>` : '') + (d ? `<path class="ph-ants is-under" d="${d}"/><path class="ph-ants" d="${d}"/>` : '');
    }
    // ---- desenhar ----
    const inFrame = (l, p) => {
      const m = eng.media(l.src);
      return m ? toLayer(l, p, shownRatio, m.aspect) : null;
    };
    function startStroke(p) {
      let l = S.layers[sel];
      const at = isDraw(l) && !l.lock && l.on ? inFrame(l, p) : null;
      if (!at || at.some((v) => v < 0 || v > 1)) {
        if (S.pen.e) return;
        l = newLayer(pieceId('draw'), { t: newDraw(shownRatio), auto: false, top: true });
        if (S.layers.length >= MAX_LAYERS) return void showToast(tl('layersFull'));
        S.layers.push(l);
        sel = S.layers.length - 1;
        sideTab = 'layer';
        update();
      }
      trail = { stroke: true, l, pts: [p] };
      paintInk();
    }
    // durante o traço ele aparece numa folha solta; ao soltar, entra na camada
    function paintInk() {
      const r = trail?.stroke ? trail : null;
      inkCv.hidden = !r;
      if (!r) return;
      const [w, h] = [Math.round(previewWrap.offsetWidth * Math.min(2, view.z)), Math.round(previewWrap.offsetHeight * Math.min(2, view.z))];
      if (inkCv.width !== w || inkCv.height !== h) ((inkCv.width = w), (inkCv.height = h));
      const x = inkCv.getContext('2d');
      x.clearRect(0, 0, w, h);
      x.lineCap = x.lineJoin = 'round';
      x.lineWidth = Math.max(1, (S.pen.w / 100) * h * (1 - S.pen.s / 220));
      x.strokeStyle = S.pen.e ? palette().bg : hexOf(S.pen.ink);
      x.globalAlpha = S.pen.e ? 0.6 : S.pen.o / 100;
      x.filter = S.pen.s ? `blur(${(S.pen.s / 100) * (S.pen.w / 100) * h * 0.4}px)` : 'none';
      x.beginPath();
      r.pts.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * w, v * h));
      if (r.pts.length < 2) x.lineTo(r.pts[0][0] * w + 0.01, r.pts[0][1] * h);
      x.stroke();
    }
    function endStroke({ l, pts }) {
      if (!S.layers.includes(l)) return;
      const box = layerBox(l);
      if (!box) return;
      const p = [];
      let last = null;
      pts.forEach((q, i) => {
        // pontos colados não mudam o traço
        if (last && i < pts.length - 1 && Math.hypot((q[0] - last[0]) * shownRatio, q[1] - last[1]) < 0.003) return;
        last = q;
        const [u, v] = inFrame(l, q);
        p.push(Math.round(u * 1000), Math.round((1 - v) * 1000));
      });
      l.t.st.push({ c: S.pen.ink, w: Math.min(100, S.pen.w / box.H), o: S.pen.o, s: S.pen.s, e: S.pen.e, p });
      update();
    }
    function pickColor(p) {
      const c = eng.colorAt(p);
      S.pen.ink = c;
      const l = S.layers[sel];
      if (isPiece(l) && !isDraw(l) && !l.lock) (inkPicked(), isText(l) ? editText(l, () => (l.t.ink = c)) : (l.t.ink = c));
      showToast(tl('picked').replace('{c}', c));
      moved = true;
      update();
    }
    // ---- o que fazer com a área marcada ----
    function useArea(what) {
      if (!eng.hasPaint()) return showToast(tl('noArea'));
      if (what === 'fx') {
        const fx = S.stack.includes(openFx) ? openFx : null;
        if (!fx) return showToast(tl('needFx'));
        fx.w = PAINTED;
        fx.on = true;
        S.style = '';
        showToast(tl('nowPaints').replace('{n}', nm(FX[fx.id].n)), { duration: 4500 });
      } else {
        let l = S.layers[sel];
        const m = eng.media(l.src);
        if (!m) return;
        if (what === 'copy') {
          if (S.layers.length >= MAX_LAYERS) return showToast(tl('layersFull'));
          l = { ...structuredClone(l), ...(isPiece(l) ? { src: pieceId(l.src.slice(0, 4)) } : {}), id: twinFx(l), copy: false, lock: false, name: `${nameOf(l)} (${tl('cutName')})`.slice(0, 40) };
          S.layers.splice(sel + 1, 0, l);
          sel++;
        }
        if (l.lock) return showToast(tl('lockedNow'));
        l.mk = maskForLayer(eng.paintMap(), l, shownRatio, m.aspect, what !== 'out');
      }
      update();
      buildSidebar();
      history.record();
    }
    // ---- a pessoa da foto: vira máscara da camada ou área marcada ----
    let seeking = false;
    async function person(what) {
      const l = S.layers[sel];
      const m = eng.media(l.src);
      if (seeking || !m) return;
      if (what === 'cut' && l.lock) return showToast(tl('lockedNow'));
      seeking = true;
      try {
        const { findPerson, maskToFrame, SIDE } = await import('./person.js');
        // a foto pura, esticada num quadrado: é assim que o modelo olha
        const tall = Math.max(1 / m.aspect, 1);
        const img = eng.mini(SIDE, SIDE, { stack: [], layers: [newLayer(l.src, { auto: false, sx: 100 / (tall * m.aspect), sy: 100 / tall })] });
        const map = img && (await showWhile(findPerson(img), previewWrap, 'dots'));
        if (!stage.isConnected || S.layers[sel] !== l) return;
        if (!map) return showToast(tl('noPerson'), { duration: 4500 });
        if (what === 'cut') l.mk = packMask(map);
        else eng.markArea(maskToFrame(map, l, shownRatio, m.aspect), S.how);
        showToast(tl(what === 'cut' ? 'personCut' : 'personOn'), { kind: 'success' });
        update();
        buildSidebar();
        history.record();
      } catch (err) {
        console.error('Studio: pessoa', err);
        showToast(tl('personFail'), { kind: 'error' });
      } finally {
        seeking = false;
      }
    }
    const canPerson = () => S.layers[sel]?.src.startsWith('photo:') && !isPiece(S.layers[sel]);
    // ---- o que está escolhido, e a caixa com alças em volta ----
    const layerBox = (l, asp = shownRatio) => {
      const m = eng.media(l.src);
      if (!m) return null;
      const unit = Math.max(asp / m.aspect, 1) * (l.zoom / 100);
      const W = (unit * m.aspect * l.sx) / 100;
      const H = (unit * l.sy) / 100;
      // o corte pode tirar mais de um lado: o meio da caixa sai do meio da foto
      const o = turn([((l.cl - l.cr) / 200) * W, ((l.ct - l.cb) / 200) * H], l.rot);
      return { W, H, frame: { cx: 0.5 + l.x / 100 + o[0] / asp, cy: 0.5 + l.y / 100 + o[1], w: W * (1 - (l.cl + l.cr) / 100), h: H * (1 - (l.ct + l.cb) / 100), rot: l.rot } };
    };
    // as escolhidas, de baixo pra cima; uma só quando não tem outras
    const chosen = () => {
      const now = S.layers[sel];
      if (many.size && !many.has(now)) many.clear();
      const list = many.size ? S.layers.filter((l) => many.has(l)) : [];
      return list.length > 1 ? list : [now];
    };
    // Shift e clique: soma à escolha, ou tira dela
    function alsoPick(i) {
      const l = S.layers[i];
      if (!l) return;
      const now = new Set(chosen());
      if (now.has(l) && now.size > 1) {
        now.delete(l);
        if (i === sel) sel = S.layers.indexOf([...now].at(-1));
      } else {
        now.add(l);
        sel = i;
      }
      many = now.size > 1 ? now : new Set();
      cropping = false;
      barFor = '';
    }
    const onlyOne = () => (many.clear(), (picks = false), (barFor = ''));
    function nudge(moves) {
      chosen().forEach((l, i) => {
        if (l.lock) return;
        l.x = lim(l.x + moves[i][0] * 100, -200, 200);
        l.y = lim(l.y + moves[i][1] * 100, -200, 200);
      });
      stage.classList.add('ph-live');
      update();
      buildSidebar();
      history.record();
    }
    const spots = () => chosen().map((l) => edges(layerBox(l)?.frame || { cx: 0.5, cy: 0.5, w: 0, h: 0, rot: 0 }, shownRatio));
    const boxOf = () => (S.layers[sel]?.on ? layerBox(S.layers[sel])?.frame : null);
    const lim = (v, a, b) => Math.round(Math.min(b, Math.max(a, v)) * 100) / 100;
    let lastHow = 'move';
    function setBox(f, how) {
      lastHow = how;
      const l = S.layers[sel];
      const now = layerBox(l)?.frame;
      const with_ = chosen();
      const mates = how === 'crop' || l.lock || !now ? [] : S.layers.filter((o) => o !== l && !o.lock && (with_.includes(o) || (o.g && with_.some((w) => w.g === o.g))));
      // o grupo acompanha: mesmo passo, mesmo giro e mesma escala
      const was = mates.map((o) => layerBox(o)?.frame);
      placeBox(l, f, how);
      const got = mates.length ? layerBox(l).frame : null;
      const k = got && how === 'scale' ? got.w / now.w : 1;
      mates.forEach((o, i) => {
        const b = was[i];
        if (!b) return;
        const d = turn([(b.cx - now.cx) * shownRatio * k, (b.cy - now.cy) * k], got.rot - now.rot);
        placeBox(o, { cx: got.cx + d[0] / shownRatio, cy: got.cy + d[1], w: b.w * k, h: b.h * k, rot: Math.round((((b.rot + got.rot - now.rot + 540) % 360) - 180) * 10) / 10 }, how === 'side' ? 'move' : how);
      });
      paintZoom();
      update();
    }
    function placeBox(l, f, how) {
      {
        if (l.lock) return;
        const now = layerBox(l);
        if (!now) return;
        if (how === 'crop') {
          // a foto fica parada: só as beiradas andam
          const c = turn([(f.cx - 0.5 - l.x / 100) * shownRatio, f.cy - 0.5 - l.y / 100], -l.rot);
          l.cl = lim(((c[0] - f.w / 2) / now.W + 0.5) * 100, 0, 90);
          l.cr = lim((0.5 - (c[0] + f.w / 2) / now.W) * 100, 0, 90 - l.cl);
          l.ct = lim(((c[1] - f.h / 2) / now.H + 0.5) * 100, 0, 90);
          l.cb = lim((0.5 - (c[1] + f.h / 2) / now.H) * 100, 0, 90 - l.ct);
        } else {
          if (how === 'scale') l.zoom = lim((l.zoom * f.w) / now.frame.w, 0.5, 4000);
          if (how === 'side') {
            l.sx = lim((l.sx * f.w) / now.frame.w, 0.2, 4000);
            l.sy = lim((l.sy * f.h) / now.frame.h, 0.2, 4000);
          }
          l.rot = f.rot;
          const next = layerBox(l);
          const o = turn([((l.cl - l.cr) / 200) * next.W, ((l.ct - l.cb) / 200) * next.H], l.rot);
          l.x = lim((f.cx - 0.5 - o[0] / shownRatio) * 100, -200, 200);
          l.y = lim((f.cy - 0.5 - o[1]) * 100, -200, 200);
        }
      }
    }
    // clicou: a de cima que passa por ali. A cópia que um estilo faz é da foto de baixo
    const hits = (p) => (l) => l?.on && !l.lock && layerBox(l) && inside(layerBox(l).frame, p, shownRatio);
    function topAt(p) {
      const hit = hits(p);
      const i = S.layers.findLastIndex((l) => !l.copy && l.op > 0 && hit(l));
      return i >= 0 ? i : S.layers.findLastIndex(hit);
    }
    const areaOf = (l) => ((b) => (b ? b.frame.w * b.frame.h : Infinity))(layerBox(l));
    function pickAt(p) {
      const was = sel;
      const hit = hits(p);
      // pegou uma das escolhidas: andam todas
      if (chosen().length > 1) {
        const i = topAt(p);
        if (many.has(S.layers[i])) return void (sel = i);
        onlyOne();
      }
      const now = S.layers[sel];
      // a já escolhida continua, a não ser que tenha outra menor por cima
      const top = topAt(p);
      if (top >= 0 && !(hit(now) && !now.copy && (areaOf(now) < areaOf(S.layers[top]) * 0.98 || top === sel))) sel = top;
      if (was !== sel) {
        cropping = false;
        // refazer o painel no meio do toque é caro: espera a mão soltar
        if (isPiece(S.layers[sel]) && tab !== 'light') tab = 'layers';
        requestAnimationFrame(() => here() && buildSidebar());
      }
    }
    const painting = () => S.drag === 'paint' || S.drag === 'erase';
    const paintTo = (a, b) => eng.paintAt(a[0], 1 - a[1], b[0], 1 - b[1], S.brush / 200, S.drag === 'paint');
    const pickName = () => nameOf(S.layers[sel]);
    function flipLayer(l, key, a, b) {
      l[key] = !l[key];
      [l[a], l[b]] = [l[b], l[a]];
      // girada, a foto espelha no sentido da tela e não no dela
      update();
      buildSidebar();
      history.record();
    }
    function removeLayer(i) {
      if (S.layers.length < 2) return;
      const all = (i === sel ? chosen() : [S.layers[i]]).filter((l) => !l.lock);
      if (!all.length) return showToast(tl('lockedNow'));
      const go = all.length === S.layers.length ? all.slice(1) : all; // sempre sobra uma camada
      const now = S.layers[sel];
      many.clear();
      S.layers = S.layers.filter((l) => !go.includes(l));
      // saiu a foto de baixo: a cópia que o estilo fez vira a foto
      if (!pics().length) {
        const heir = S.layers.find((l) => l.copy);
        if (heir) heir.copy = false;
      }
      // o efeito que era só dela vai junto
      S.stack = S.stack.filter((f) => !go.some((l) => l.id && l.id === f.l));
      tidyGroups();
      const stay = S.layers.indexOf(now);
      sel = stay >= 0 ? stay : Math.max(0, Math.min(S.layers.length - 1, i - 1));
      // apagou: nada fica com caixa, senão outro Delete levaria a vizinha
      stage.classList.remove('ph-live');
      cropping = false;
      const used = S.layers.map((o) => o.src);
      if (!used.includes('camera')) stopCamera();
      if (!used.includes('video')) closeClip();
      S.style = '';
      update();
      buildSidebar();
      history.record();
    }
    // a cópia leva os efeitos que eram só da original
    function twinFx(l) {
      const mine = l.id ? S.stack.filter((x) => x.l === l.id) : [];
      if (!mine.length) return '';
      const id = freshId();
      for (const x of mine) if (S.stack.length < MAX_STACK) S.stack.splice(S.stack.indexOf(x) + 1, 0, { ...structuredClone(x), l: id });
      return id;
    }
    function doubleLayer(i) {
      stage.classList.add('ph-live');
      const all = chosen();
      if (i === sel && all.length > 1) {
        if (S.layers.length + all.length > MAX_LAYERS) return showToast(tl('layersFull'));
        const g = all.every((l) => l.g && l.g === all[0].g) ? freshId() : '';
        const twins = all.map((l) => ({ ...structuredClone(l), ...(isPiece(l) ? { src: pieceId(l.src.slice(0, 4)) } : {}), id: twinFx(l), g, copy: false, set: false, lock: false, x: lim(l.x + 4, -200, 200), y: lim(l.y + 4, -200, 200) }));
        S.layers.splice(S.layers.indexOf(all.at(-1)) + 1, 0, ...twins);
        S.layers = byLevel(S.layers);
        many = new Set(twins);
        sel = S.layers.indexOf(twins.at(-1));
        update();
        buildSidebar();
        history.record();
        return;
      }
      if (S.layers.length >= MAX_LAYERS) return showToast(tl('layersFull'));
      const l = structuredClone(S.layers[i]);
      S.layers.splice(i + 1, 0, { ...l, ...(isPiece(l) ? { src: pieceId(l.src.slice(0, 4)) } : {}), id: twinFx(l), copy: false, set: false, lock: false, x: lim(l.x + 4, -200, 200), y: lim(l.y + 4, -200, 200) });
      sel = i + 1;
      update();
      buildSidebar();
      history.record();
    }
    // a ordem como aparece no painel: por cima dos efeitos, os efeitos, embaixo
    const ordered = () => [...S.layers.filter((l) => l.top).reverse(), 'fx', ...S.layers.filter((l) => !l.top).reverse()];
    function moveLayer(l, to) {
      const list = ordered();
      const from = list.indexOf(l);
      if (from < 0 || to < 0 || to >= list.length || from === to) return buildSidebar();
      list.splice(from, 1);
      list.splice(to, 0, l);
      const at = list.indexOf('fx');
      list.forEach((o, i) => o !== 'fx' && (o.top = i < at));
      // solta no meio de um grupo entra nele; longe dos seus, sai
      const [a, b] = [list[to - 1], list[to + 1]];
      if (a?.g && a.g === b?.g) l.g = a.g;
      else if (l.g && a?.g !== l.g && b?.g !== l.g) l.g = '';
      tidyGroups();
      S.layers = [...list.slice(at + 1).reverse(), ...list.slice(0, at).reverse()];
      sel = Math.max(0, S.layers.indexOf(l));
      onlyOne();
      if (S.drag === 'photo') stage.classList.add('ph-live');
      S.style = '';
      update();
      buildSidebar();
      history.record();
    }
    // ---- grupos ----
    function tidyGroups() {
      for (const l of S.layers) if (l.g && S.layers.filter((o) => o.g === l.g && o.top === l.top).length < 2) l.g = '';
    }
    function groupDown(l) {
      const list = ordered();
      const mine = l.g ? list.findLastIndex((o) => o !== 'fx' && o.g === l.g) : list.indexOf(l);
      const under = list[mine + 1];
      if (!under || under === 'fx') return showToast(tl('groupNo'));
      const g = l.g || under.g || freshId();
      const old = [l.g, under.g].filter(Boolean);
      S.layers.forEach((o) => (o === l || o === under || old.includes(o.g)) && (o.g = g));
      update();
      buildSidebar();
      history.record();
    }
    // as escolhidas viram um grupo, juntas na altura da de cima
    function groupMany() {
      const all = chosen();
      const at = S.layers.indexOf(all.at(-1));
      const top = all.at(-1).top;
      const g = freshId();
      const rest = S.layers.filter((l) => !all.includes(l));
      const under = S.layers.slice(0, at).filter((l) => !all.includes(l)).length;
      all.forEach((l) => ((l.g = g), (l.top = top)));
      const now = S.layers[sel];
      S.layers = byLevel([...rest.slice(0, under), ...all, ...rest.slice(under)]);
      tidyGroups();
      sel = S.layers.indexOf(now);
      stage.classList.add('ph-live');
      update();
      buildSidebar();
      history.record();
    }
    const groupOf = (g) => S.layers.filter((o) => o.g === g);
    function ungroup(g) {
      groupOf(g).forEach((o) => (o.g = ''));
      update();
      buildSidebar();
      history.record();
    }
    const stepLayer = (l, d) => moveLayer(l, ordered().indexOf(l) + d);
    function addLayer(l) {
      if (S.layers.length >= MAX_LAYERS) return showToast(tl('layersFull')), false;
      history.record();
      S.layers.push(l);
      sel = S.layers.length - 1;
      cropping = false;
      S.drag = 'photo';
      stage.classList.add('ph-live');
      sideTab = 'layer';
      tab = 'layers';
      S.layers = byLevel(S.layers);
      sel = S.layers.indexOf(l);
      folded_ = false;
      update();
      buildSidebar();
      history.record();
      return true;
    }
    // a cor do tema que mais se destaca do fundo
    const brightInk = () => {
      const L = (h) => hexToRgb(h).reduce((a, v, i) => a + v * [0.299, 0.587, 0.114][i], 0);
      const base = L(palette().bg);
      const list = themeHex().map((h, i) => [Math.abs(L(h) - base), i + 1]);
      return list.sort((a, b) => b[0] - a[0])[0]?.[1] || 1;
    };
    function focusText() {
      if (phone.matches && !root.querySelector('.ph-type')) ((pick[isSimple() ? 'easy' : 'layers'] = tl('textBox')), isSimple() && (tab = 'presets'), buildSidebar());
      const area = root.querySelector('.ph-type');
      area?.focus({ preventScroll: false });
      area?.select();
    }
    async function addLogo() {
      const src = 'photo:' + activeBrand().logo;
      const blob = await loadPhoto(activeBrand().logo).catch(() => null);
      if (!here()) return;
      if (!blob) return showToast(tl('noLogo'), { kind: 'error' });
      const img = await createImageBitmap(blob);
      const la = img.width / img.height;
      img.close();
      if (!here()) return;
      // no canto de cima, inteiro: até 34% da largura ou 16% da altura
      const wide = Math.min(0.34, (0.16 * la) / shownRatio);
      const high = (wide * shownRatio) / la;
      if (addLayer(newLayer(src, { zoom: Math.round(100 * (la > shownRatio ? high : wide)), x: Math.round(45 - 50 * wide), y: Math.round(50 * high - 45), top: true, auto: false, name: tl('myLogo') }))) ensureAll();
    }
    function addText() {
      const t = textPiece({ s: tl('text'), ink: brightInk(), align: 1, ...(activeBrand()?.font ? { font: activeBrand().font } : {}) });
      const la = measure(t);
      const n = S.layers.filter(isText).length;
      const high = Math.min((shownRatio * 0.5) / la, 0.3);
      if (addLayer(newLayer(pieceId('text'), { t, y: (n % 5) * 8, zoom: (100 * high) / unitOf(shownRatio, la), auto: false, top: true }))) focusText();
    }
    function addForm() {
      const form = (patternState.shapesAllowed || []).find((k) => allShapeDefs()[k]) || 'quarterCircle';
      const n = S.layers.filter((l) => isPiece(l) && !isText(l)).length;
      addLayer(newLayer(pieceId('form'), { t: newForm({ form, ink: 1 + (n % Math.max(1, themeHex().length)) }), x: (n % 4) * 5, y: (n % 4) * 5, zoom: 40 / unitOf(shownRatio, 1), auto: false, top: true }));
    }
    // uma cor por cima de tudo, sumindo embaixo: vira degradê ou chapado no painel
    const addFill = () => addLayer(newLayer(pieceId('form'), { t: newForm({ form: 'rect', ink: brightInk(), fade: true, ang: 90 }), auto: false, sx: Math.min(1, shownRatio) * 100, sy: Math.min(1, 1 / shownRatio) * 100 }));
    // os botões que andam com a caixa
    const bar = div('ph-bar');
    let barFor = '';
    function paintBar() {
      const key = [many.size, S.layers[sel].src, sel, S.layers.length, cropping, langNow(), S.layers[sel].lock].join('|');
      if (key === barFor) return;
      barFor = key;
      const l = S.layers[sel];
      const quarter = iconBtn('turn', tl('quarter'), () => {
        const f = boxOf();
        if (f) (setBox({ ...f, rot: ((f.rot + 270) % 360) - 180 }, 'spin'), buildSidebar(), history.record());
      });
      const reset = iconBtn('frame', tl(isPiece(l) ? 'backHome' : 'frame'), () => {
        if (isPiece(l)) Object.assign(l, { x: 0, y: 0, rot: 0, flip: false, flipV: false, ...(l.t.form === 'rect' ? {} : { sx: 100, sy: 100 }), ...zeros(CROPS) });
        else (Object.assign(l, { zoom: 100, rot: 0, sx: 100, sy: 100, ...zeros(CROPS) }), frame(l));
        update();
        buildSidebar();
        history.record();
      });
      const crop = iconBtn('crop', tl('crop'), () => ((cropping = !cropping), (barFor = ''), paintBox()), cropping ? 'is-on' : '');
      crop.setAttribute('aria-pressed', String(cropping));
      bar.replaceChildren(
        ...(l.lock
          ? [iconBtn('lock', tl('unlock'), () => ((l.lock = false), update(), buildSidebar()), 'is-on')]
          : [
                iconBtn('flipH', tl('flip'), () => flipLayer(l, 'flip', 'cl', 'cr')),
                iconBtn('flipV', tl('flipV'), () => flipLayer(l, 'flipV', 'ct', 'cb')),
                quarter, ...(many.size ? [] : [crop, iconBtn('fillup', tl('cvFill'), () => useFit('fill')), iconBtn('fitin', tl('cvFit'), () => useFit('fit')), reset]),
                iconBtn('copy', tl('double'), () => doubleLayer(sel)),
                ...(S.layers.length > 1 ? [iconBtn('up', tl('up'), () => stepLayer(l, -1)), iconBtn('down', tl('downL'), () => stepLayer(l, 1)), iconBtn('trash', tl('del'), () => removeLayer(sel))] : []),
              ])
      );
      shortNames(bar);
    }
    // ---- snap, medida do lado do mouse, ruler e o que passa do canvas ----
    const nearH = () => P.near / Math.max(1, previewWrap.getBoundingClientRect().height);
    // as linhas onde uma caixa gruda: grid, guides e as outras camadas
    function snapSets() {
      const s = S.grid.on ? gridLines(theGrid()) : { asp: shownRatio, x: [[], []], y: [[], []] };
      s.page = P.toEdges;
      s.x.mid = [];
      s.y.mid = [];
      const add = (k, list, mid = list) => (s[k][0].push(...list), s[k][1].push(...list), s[k].mid.push(...mid));
      if (P.toGuides && P.guides && S.gd) (add('x', S.gd.x), add('y', S.gd.y));
      if (P.toLayers)
        for (const l of S.layers) {
          if (!l.on || chosen().includes(l)) continue;
          const f = layerBox(l)?.frame;
          if (!f) continue;
          const b = edges(f, shownRatio);
          const on = (v) => v > -0.0005 && v < 1.0005;
          add('x', [b[0], b[2]].filter(on), [(b[0] + b[2]) / 2].filter(on));
          add('y', [b[1], b[3]].filter(on), [(b[1] + b[3]) / 2].filter(on));
        }
      return s;
    }
    function sayBox(e) {
      const f = boxOf();
      if (!f || e.pointerType === 'touch' || !P.hud) return;
      const s = stage.getBoundingClientRect();
      const [W, H] = outSize();
      const b = edges(f, shownRatio);
      const text = lastHow === 'spin' ? `${f.rot}°` : lastHow === 'move' ? `${showUnit(b[0], W, P)}, ${showUnit(b[1], H, P)} ${P.unit}` : `${showUnit(f.w / shownRatio, W, P)} × ${showUnit(f.h, H, P)} ${P.unit}`;
      rulers.say(text, e.clientX - s.left - stage.clientLeft, e.clientY - s.top - stage.clientTop);
    }
    const flat_ = () => here() && !phone.matches && !isFull() && !eng.isRecording();
    const rulers = createRulers({
      stage, wrap: previewWrap, S, P, tl, div,
      size: () => outSize(),
      can: flat_,
      done: (k, v) => prefs.set(k, v),
      commit: () => (rulers.paint(true), history.record()),
      // a guide gruda no meio, nas beiradas e nas camadas
      snapTo: (axis, v, len, at) => {
        if (!P.snap) return v;
        const g = S.gd;
        const own = at >= 0 && g ? g[axis][at] : null;
        const sets = snapSets();
        const list = [...sets[axis][0], ...sets[axis][1], ...sets[axis].mid, ...(P.toEdges ? [0, 0.5, 1] : [])].filter((x) => x !== own);
        const best = list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), Infinity);
        return Math.abs(best - v) * len < P.near ? best : v;
      },
    });
    const shades = new Map();
    const paintGhost = createGhost({
      stage, wrap: previewWrap, S, P,
      can: () => flat_() && S.drag === 'photo' && shownRatio,
      boxOf: (l) => (chosen().includes(l) ? layerBox(l) : null),
      pic: (l) => {
        if (l.cut) return null;
        if (isPiece(l)) return drawn.get(l.src)?.canvas || null;
        const m = eng.media(l.src);
        const old = shades.get(l.src);
        if (!m || (old && old.m === m)) return old?.c || null;
        const c = eng.mediaThumb(l.src, 720);
        shades.set(l.src, { m, c });
        return c;
      },
    });
    const guidesMenu = createGuidesMenu({
      stage, root, side, prefs, S, tl, btn: guidesBtn,
      size: () => outSize(),
      view: () => [
        [tl('vCells'), S.grid.on, (v) => ((S.grid.on = v), update(), buildSidebar(), history.record())],
        [tl('vGrid'), thirds, (v) => ((thirds = v), paintArea(), paintViewBar())],
      ],
      change: () => rulers.paint(true),
      clear: () => rulers.clear(),
      record: () => here() && history.record(),
    });
    // X, Y, largura e altura com número, na unidade escolhida
    let spotEls = [];
    let keepRatio = true;
    function spotFields(l) {
      const read = () => {
        const f = layerBox(l)?.frame;
        if (!f) return null;
        const b = edges(f, shownRatio);
        const [W, H] = outSize();
        return [[b[0], W], [b[1], H], [f.w / shownRatio, W], [f.h, H]];
      };
      const put = (i, frac) => {
        const f = layerBox(l)?.frame;
        if (!f || l.lock) return;
        const b = edges(f, shownRatio);
        const n = { ...f };
        if (i === 0) n.cx += frac - b[0];
        if (i === 1) n.cy += frac - b[1];
        if (i > 1) {
          const k = Math.max(0.004, frac) / (i === 2 ? f.w / shownRatio : f.h);
          if (i === 2 || keepRatio) n.w *= k;
          if (i === 3 || keepRatio) n.h *= k;
          // o canto de cima fica parado
          const c = edges(n, shownRatio);
          n.cx += b[0] - c[0];
          n.cy += b[1] - c[1];
        }
        setBox(n, i < 2 ? 'move' : keepRatio ? 'scale' : 'side');
        history.record();
      };
      spotEls = ['cvX', 'cvY', 'cvW', 'cvH'].map((w, i) => {
        const box = document.createElement('input');
        box.className = 'ph-num';
        box.inputMode = 'decimal';
        box.disabled = l.lock;
        box.setAttribute('aria-label', `${tl(w)} (${P.unit})`);
        const now = () => {
          const v = read()?.[i];
          return v ? showUnit(v[0], v[1], P) : '';
        };
        const use = () => {
          const n = parseFloat(box.value.replace(',', '.'));
          if (Number.isFinite(n) && box.value !== now()) put(i, fromUnit(n, read()[i][1], P));
          box.value = now();
        };
        box.value = now();
        box.addEventListener('focus', () => box.select());
        box.addEventListener('blur', use);
        box.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') (use(), box.select());
          else if (e.key === 'Escape') ((box.value = now()), box.blur());
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            const n = parseFloat(box.value.replace(',', '.')) || 0;
            put(i, fromUnit(n + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1), read()[i][1], P));
            box.value = now();
          } else return;
          e.preventDefault();
          e.stopPropagation();
        });
        box.now = now;
        const wrap = document.createElement('label');
        wrap.className = 'ph-numw';
        wrap.append(Object.assign(document.createElement('span'), { textContent: tl(w) }), box, Object.assign(document.createElement('small'), { textContent: P.unit }));
        return [wrap, box];
      });
      const keep = createToggleSwitch({ label: tl('cvKeep'), value: keepRatio, onChange: (v) => (keepRatio = v) }).el;
      return [div('control ph-nums', labelOf(tl('cvSize')), div('ph-nums-g', ...spotEls.map((x) => x[0]))), keep];
    }
    function paintSpot() {
      for (const [, box] of spotEls) if (box.isConnected && document.activeElement !== box) box.value = box.now();
    }
    const handles = createHandles({
      stage,
      wrap: previewWrap,
      ratio: () => shownRatio,
      grid: () => (P.snap ? snapSets() : null),
      near: () => nearH(),
      spinStep: () => P.turn,
      keep: keepLayers,
      setAnchor: (a) => (S.layers[sel].an = a),
      say: (e) => (e ? sayBox(e) : rulers.say('')),
      bar,
      get: () => {
        if (S.drag !== 'photo' || isFull() || eng.isRecording()) return null;
        const frame = boxOf();
        const locked = S.layers[sel].lock;
        const more = chosen().length > 1 ? chosen().filter((l) => l !== S.layers[sel] && l.on).map((l) => layerBox(l)?.frame).filter(Boolean) : [];
        return frame && { frame, more, an: S.layers[sel].an, name: pickName(), sides: !locked, crop: cropping };
      },
      set: setBox,
      commit: () => (buildSidebar(), history.record()),
      // setas movem um tanto fixo; com Shift, dez vezes mais
      keys: boxKeys,
    });
    function boxKeys(e) {
        const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        const f = boxOf();
        if (by && f) {
          const [W, H] = outSize();
          const k = P.nudge * (e.shiftKey ? P.big : 1);
          setBox({ ...f, cx: f.cx + (by[0] * k) / W, cy: f.cy + (by[1] * k) / H }, 'move');
          clearTimeout(wheelTimer);
          wheelTimer = setTimeout(() => here() && (buildSidebar(), handles.focus(), history.record()), 500);
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && S.layers.length > 1) removeLayer(sel);
        else return;
        e.preventDefault();
        e.stopPropagation();
    }
    function paintBox() {
      if (!here()) return;
      paintBar();
      handles.paint();
      rulers.paint();
      guidesMenu.sync();
      paintGhost();
      paintSpot();
    }
    // as ferramentas ficam na borda da área da imagem
    const toolbox = div('ph-toolbox');
    toolbox.setAttribute('role', 'radiogroup');
    // fora Mover, cada grupo começa fechado, com o desenho e o nome; a pessoa abre o que usa
    const openTools = new Set([0]);
    try {
      JSON.parse(localStorage.getItem('kata-studio-ferramentas') || '[]').forEach((i) => openTools.add(i));
    } catch {
      /* sem armazenamento: abrem fechados */
    }
    function foldTools(at) {
      if (!openTools.delete(at)) openTools.add(at);
      try {
        localStorage.setItem('kata-studio-ferramentas', JSON.stringify([...openTools]));
      } catch {
        /* vale só nesta visita */
      }
      paintTools();
      toolbox.querySelector(`.is-g${at} > .ph-tools-n`)?.focus({ preventScroll: true });
    }
    function toolsHead(g, at, open) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ph-tools-n';
      if (!open) b.innerHTML = ICON['t_' + g[0]];
      b.append(Object.assign(document.createElement('span'), { textContent: tl('tools' + at) }));
      b.setAttribute('aria-expanded', String(open));
      b.addEventListener('click', () => foldTools(at));
      return b;
    }
    function paintTools() {
      toolbox.setAttribute('aria-label', tl('drag'));
      toolbox.replaceChildren(
        ...(phone.matches ? [] : [div('ph-tools-h', panels.grip('tools', 'spMoveTools'), panels.foldBtn('box'))]),
        ...TOOLS.map((g, at) => {
          // a ferramenta em uso nunca fica escondida (atalho do teclado abre o grupo dela)
          const open = phone.matches || openTools.has(at) || g.includes(S.drag);
          return div(
            'ph-tools-g is-g' + at + (open ? '' : ' is-shut'),
            ...(phone.matches ? [] : [toolsHead(g, at, open)]),
            ...g.map((v) => {
              const b = iconBtn('t_' + v, tl('d_' + v), () => useTool(v), S.drag === v ? 'is-on' : '');
              b.setAttribute('role', 'radio');
              b.setAttribute('aria-checked', String(S.drag === v));
              return b;
            })
          );
        })
      );
      previewWrap.dataset.tool = S.drag;
      paintCur();
    }
    function useTool(v) {
      hands.cancel(true);
      S.drag = v;
      if (v !== 'photo') sideTab = 'tool';
      else if (sideTab === 'tool') sideTab = 'layer';
      cropping = false;
      update();
      buildSidebar();
    }
    stage.append(toolbox, viewBar);
    // o nome do ícone aparece na hora em que o mouse chega
    const tip = div('ph-tip');
    tip.hidden = true;
    root.append(tip);
    root.addEventListener('pointerover', (e) => {
      const b = e.pointerType === 'mouse' && e.buttons === 0 && e.target.closest('.ph-icon, .ph-view button');
      const name = b && b.getAttribute('aria-label');
      tip.hidden = !name;
      if (!name) return;
      b.removeAttribute('title');
      tip.textContent = name;
      const r = b.getBoundingClientRect();
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const beside = b.closest('.ph-toolbox');
      tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, beside ? r.right + 8 : r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (beside ? r.top + r.height / 2 - h / 2 : r.top - h - 6 < 6 ? r.bottom + 6 : r.top - h - 6) + 'px';
    });
    root.addEventListener('pointerdown', () => (tip.hidden = true), true);
    root.addEventListener('pointerleave', () => (tip.hidden = true));
    // ---- ferramentas de mão e linha do tempo ----
    const kit = {
      S, eng, tl, nm, previewWrap, here, hint, update, buildSidebar, touched, blobs, isPiece, nameOf: (l) => nameOf(l), iconBtn, insertFx, inFrame, layerBox, paintArea, inkEls: () => inkEls(), areaEls: () => areaEls(),
      record: () => history.record(),
      layer: () => S.layers[sel],
      ratio: () => shownRatio,
      zoom: () => view.z,
      touch: (e) => e.pointerType === 'touch',
      openFx: () => (S.stack.includes(openFx) ? openFx : null),
      setOpenFx: (f) => (openFx = f),
      dropFx: (f) => cutFx(f),
      select: (o) => createSelect(o).el,
      hold: (v) => {
        held = timeHeld = v;
        eng.setOptions({ held, motion: S.motion });
      },
      resume: () => (held = false),
      addStroke: (pts) => {
        S.pen.e = false;
        startStroke(pts[0]);
        const l = trail?.l;
        trail = null;
        paintInk();
        if (l) endStroke({ l, pts });
      },
    };
    hands = createHands(kit);
    time = createTimeline(kit);
    nodes = createNodes({
      S, tl, nm, iconBtn, select: kit.select, ratio: kit.ratio, openFx: kit.openFx, setOpenFx: kit.setOpenFx, thumb: (...a) => thumbCanvas(...a), visible,
      toast: (s) => showToast(s, { duration: 4500 }),
      phone: () => phone.matches,
      rebuild: () => buildSidebar(),
      done: () => (touched(), buildSidebar(), history.record()),
      isOpen: () => nodesOpen && here(),
      touched, whenLoose, blends: BLENDS, patterns: PATTERNS,
      record: () => history.record(),
      undo: () => history.back(),
      redo: () => history.forward(),
      track: (id) => track('efeito', id),
      tones: (f) => swapRamp(toneRamp(themeHex(), palette().bg), f.v[paramIndex(f.id, 'order')] ?? 1),
      modEls: modControls,
      whereEls: (f) => [...mixEls(f), ...maskControls(f)],
      extraEls: (f) => [...fxOwn(f), ...(FX[f.id].ui === 'curve' ? fxParams(f) : [])],
      patEls: (f) => patternPicker(f, paramIndex(f.id, 'pat')),
      splitter,
      cut: (all) => (all.forEach(cutFx), touched(), buildSidebar(), history.record()),
      close: () => openNodes(false),
      groupIcon: (g) => GROUP_ICON[g],
      listMine, saveMine,
      // o nó Tempo só faz sentido andando
      animate: () => (S.motion ||= true),
      more: () => ((picking = true), buildSidebar()),
    });
    // o tamanho do pincel segue o mouse
    const ring = div('ph-ring');
    stage.append(ring);
    const onHover = (e) => {
      hands.hover(pointAt(e), e);
      const of = S.drag === 'draw' ? S.pen.w : painting() ? S.brush : hands.ring();
      const on = of > 0 && e.pointerType !== 'touch';
      ring.hidden = !on;
      if (!on) return;
      const s = stage.getBoundingClientRect();
      const d = (previewWrap.getBoundingClientRect().height * of) / 100;
      ring.style.width = ring.style.height = d + 'px';
      ring.style.transform = `translate(${e.clientX - s.left - stage.clientLeft - d / 2}px, ${e.clientY - s.top - stage.clientTop - d / 2}px)`;
    };
    previewWrap.addEventListener('pointermove', onHover);
    previewWrap.addEventListener('pointerleave', (e) => ((ring.hidden = true), hands.hover([0, 0], { pointerType: 'touch' })));
    ring.hidden = true;
    // tocou fora da área da imagem: a caixa some e sobra só a peça
    function letGo() {
      if (many.size) (onlyOne(), buildSidebar());
      cropping = false;
      stage.classList.remove('ph-live');
      if (stage.contains(document.activeElement)) document.activeElement.blur();
      paintBox();
    }
    // o cinza em volta da peça também é fora da caixa
    const onAway = (e) => {
      if (!stage.contains(e.target)) return stage.classList.remove('ph-live');
      if (e.target !== stage) return;
      if (e.button === 1 || (e.button === 0 && handNow())) return onDown(e);
      if (e.button || S.drag !== 'photo') return;
      // a parte apagada, fora do canvas, também dá pra puxar; clique seco solta
      const f = stage.classList.contains('ph-live') && P.outside && boxOf();
      if (!f || !inside(f, pointAt(e), shownRatio)) return letGo();
      awayTap = true;
      onDown(e);
    };
    document.addEventListener('pointerdown', onAway);
    // camada escolhida: Delete apaga, esteja o foco na imagem ou na lista
    const onDelete = (e) => {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.defaultPrevented || !stage.classList.contains('ph-live') || S.drag !== 'photo' || S.layers.length < 2) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable], [role=slider], [role=dialog]') || document.querySelector('.il-var-overlay, [aria-modal=true]')) return;
      e.preventDefault();
      removeLayer(sel);
    };
    document.addEventListener('keydown', onDelete);
    // as setas movem a camada escolhida mesmo sem clicar nela antes: recém-criada, girada ou escolhida na lista
    const onArrow = (e) => {
      if (!/^Arrow/.test(e.key) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !stage.classList.contains('ph-live') || S.drag !== 'photo' || S.layers[sel]?.lock) return;
      const t = e.target;
      if (t !== document.body && !(t.closest?.('.mo-stage, .ph-layer') && !t.closest('.ph-toolbox, .ph-view, .ph-time, .ph-nodes, .ph-space, input, textarea, select, [contenteditable], [role=slider], [role=dialog], [role=radiogroup], [role=menu]'))) return;
      if (document.querySelector('.il-var-overlay, [aria-modal=true], dialog[open]')) return;
      boxKeys(e);
    };
    document.addEventListener('keydown', onArrow);
    // uma letra por ferramenta, e Ctrl+D duplica
    const KEYS = { v: 'photo', h: 'hand', m: 'rect', o: 'oval', l: 'lasso', w: 'wand', b: 'draw', k: 'paint', x: 'erase', g: 'cell', u: 'push', c: 'center', i: 'pick', n: 'mesh', j: 'path', t: 'trail', z: 'stay', y: 'fxbrush', a: 'pen', d: 'clone', q: 'heal' };
    const onTool = (e) => {
      if (e.defaultPrevented || phone.matches || (e.repeat && !['+', '=', '-', '[', ']'].includes(e.key)) || e.target.closest?.('input, textarea, select, [contenteditable], [role=dialog]') || document.querySelector('.il-var-overlay, [aria-modal=true], dialog[open], .mode-panel:not([hidden])')) return;
      if (hands.key(e)) return;
      if (isSimple()) return; // as ferramentas estão no Avançado
      const k = e.key.toLowerCase();
      if (nodesOpen && e.target.closest?.('.ph-nodes')) return;
      if (canvasKey(e, k)) return void (e.preventDefault(), e.stopImmediatePropagation());
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (k === '\\') return (e.preventDefault(), panels.all());
      if (KEYS[k]) (e.preventDefault(), useTool(KEYS[k]));
    };
    document.addEventListener('keydown', onTool);
    // ---- atalhos do canvas ----
    const SIZED = () => (S.drag === 'draw' ? [S.pen, 'w', 0.2, 60] : painting() || ['push', 'clone', 'heal', 'stay', 'fxbrush'].includes(S.drag) ? [S, 'brush', 1, 60] : null);
    function canvasKey(e, k) {
      const big = e.ctrlKey || e.metaKey;
      const code = e.code;
      const again = () => (update(), buildSidebar(), history.record());
      if (big && !e.altKey) {
        if (e.shiftKey) {
          if (k === 'g' && S.layers[sel].g) return (ungroup(S.layers[sel].g), true);
          if (code === 'Semicolon' || k === ':') return (prefs.set('snap', !P.snap), showToast(tl('kySnap') + ': ' + tl(P.snap ? 'swOn' : 'swOff')), true);
          return false;
        }
        const run = {
          d: () => (eng.hasPaint() ? (eng.setPaint(''), again()) : doubleLayer(sel)), j: () => doubleLayer(sel),
          a: () => {
            S.drag = 'photo';
            many = S.layers.length > 1 ? new Set(S.layers) : new Set();
            stage.classList.add('ph-live');
            update();
            buildSidebar();
          },
          g: () => (chosen().length > 1 ? groupMany() : groupDown(S.layers[sel])),
          ']': () => stepLayer(S.layers[sel], -1), '[': () => stepLayer(S.layers[sel], 1),
          0: () => seeAll(), 1: () => seeReal(), '+': () => zoomView(1.25), '=': () => zoomView(1.25), '-': () => zoomView(0.8),
          ';': () => prefs.set('guides', !P.guides), ',': () => showPrefs(),
          "'": () => ((S.grid.on = !S.grid.on), again()),
        }[k];
        return run ? (run(), true) : false;
      }
      if (big && e.altKey) return code === 'Semicolon' || k === ';' ? (prefs.set('lock', !P.lock), true) : false;
      if (e.altKey) {
        const at = { KeyA: 0, KeyH: 1, KeyD: 2, KeyW: 3, KeyV: 4, KeyS: 5 }[code];
        if (at == null || S.drag !== 'photo') return false;
        if (chosen().length > 1) nudge(alignMoves(spots(), at));
        else alignTo(at);
        return true;
      }
      if (e.shiftKey) {
        const run = {
          KeyE: () => goReel(), KeyR: () => prefs.set('ruler', !P.ruler), KeyH: () => flipLayer(S.layers[sel], 'flip', 'cl', 'cr'), KeyV: () => flipLayer(S.layers[sel], 'flipV', 'ct', 'cb'),
          KeyF: () => useFit('fill'), KeyI: () => useFit('fit'), Digit1: () => seeAll(), Digit2: () => seeBox(),
          Digit0: () => {
            const f = S.stack.at(-1);
            if (f) ((f.on = !f.on), again());
          },
        }[code];
        return run ? (run(), true) : false;
      }
      if (k === 'escape') {
        if (cropping) ((cropping = false), (barFor = ''), paintBox());
        else if (S.drag !== 'photo') useTool('photo');
        else if (stage.classList.contains('ph-live')) letGo();
        else return false;
        return true;
      }
      if (k === 'enter' && cropping) return ((cropping = false), (barFor = ''), paintBox(), true);
      if (k === '[' || k === ']') {
        const b = SIZED();
        if (!b) return false;
        const [o, p, lo, hi] = b;
        o[p] = Math.min(hi, Math.max(lo, Math.round((o[p] * (k === ']' ? 1.15 : 1 / 1.15) + (k === ']' ? 0.1 : -0.1)) * 10) / 10));
        buildSidebar();
        return true;
      }
      if (/^[1-9]$/.test(e.key)) {
        const id = P.slots[+e.key - 1];
        return id ? (addFx(id), true) : false;
      }
      return false;
    }
    const seeAll = () => (Object.assign(view, { z: 1, x: 0, y: 0 }), paintView());
    const seeReal = () => zoomView(outSize()[0] / (devicePixelRatio || 1) / previewWrap.offsetWidth / view.z);
    function seeBox() {
      const f = boxOf();
      if (!f) return;
      const [l, t_, r, b] = edges(f, shownRatio);
      const [w, h] = [previewWrap.offsetWidth, previewWrap.offsetHeight];
      view.z = Math.min(16, Math.max(0.2, Math.min((stage.clientWidth * 0.8) / ((r - l) * w), (stage.clientHeight * 0.7) / ((b - t_) * h))));
      view.x = (0.5 - (l + r) / 2) * w * view.z;
      view.y = (0.5 - (t_ + b) / 2) * h * view.z;
      paintView();
    }
    function useFit(how) {
      const f = boxOf();
      if (!f || S.layers[sel].lock) return;
      setBox(fitFrame(f, shownRatio, how), 'scale');
      buildSidebar();
      history.record();
    }
    // espaço e Esc valem antes de qualquer botão focado
    let overStage = false;
    const onStageIn = () => (overStage = true);
    const onStageOut = () => (overStage = false);
    const typing_ = (e) => e.target.closest?.('input, textarea, select, [contenteditable], [role=dialog], .ph-nodes, .ph-time') || document.querySelector('.il-var-overlay, [aria-modal=true], dialog[open], .mode-panel:not([hidden])');
    const onHold = (e) => {
      if (!here() || phone.matches) return;
      if (e.type === 'keyup') {
        if (e.code !== 'Space' || !space) return;
        e.preventDefault();
        space = false;
        return paintCur();
      }
      if (e.key === 'Escape' && dropDrag()) return (e.preventDefault(), e.stopImmediatePropagation());
      if (e.code !== 'Space' || e.ctrlKey || e.altKey || e.metaKey || typing_(e)) return;
      if (!overStage && e.target.closest?.('button, a[href], [role=slider], [role=switch], [role=radio], [role=option]')) return;
      e.preventDefault();
      if (space) return;
      space = true;
      paintCur();
    };
    const onBlur = () => space && ((space = false), paintCur());
    stage.addEventListener('pointerenter', onStageIn);
    stage.addEventListener('pointerleave', onStageOut);
    window.addEventListener('keydown', onHold, true);
    window.addEventListener('keyup', onHold, true);
    window.addEventListener('blur', onBlur);
    // roda do mouse no slider, pra quem ligou (e pros controladores que mandam roda)
    const onSlideWheel = (e) => {
      const s = P.wheelSlider && e.target.closest?.('.rs[role=slider]');
      if (!s) return;
      e.preventDefault();
      s.dispatchEvent(new CustomEvent('kata-step', { detail: (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1) }));
      clearTimeout(slideTimer);
      slideTimer = setTimeout(() => here() && history.record(), 400);
    };
    let slideTimer = 0;
    root.addEventListener('wheel', onSlideWheel, { passive: false });
    // ---- a lista do "?" ----
    const LETTER = Object.fromEntries(Object.entries(KEYS).map(([a, b]) => [b, a.toUpperCase()]));
    const moreKeys = () => {
      const [sp, dr, wh] = [tl('kySpace'), tl('kyDrag'), tl('kyWheel')];
      return [
        [tl('kyTools'), Object.values(KEYS).map((v) => [[LETTER[v]], tl('d_' + v).replace(/ ?[(（].[)）]$/, '').split(':')[0]]).concat([[['[', ']'], tl('kyBrush')]])],
        [tl('kyCanvas'), [[[sp, dr], tl('kyPan')], [['Ctrl', wh], tl('kyZoom')], [['Ctrl', '+'], tl('vIn')], [['Ctrl', '-'], tl('vOut')], [['Ctrl', '0'], tl('kyFit')], [['Ctrl', '1'], tl('kyReal')], [['Shift', '2'], tl('kySel')], [['Shift', 'R'], tl('kyRuler')], [['Ctrl', ';'], tl('kyGuides')], [['Ctrl', 'Alt', ';'], tl('kyLock')], [['Ctrl', 'Shift', ';'], tl('kySnap')], [['Ctrl', "'"], tl('kyGrid')], [['\\'], tl('kyPanels')], [['Ctrl', ','], tl('kyPrefs')], [['Esc'], tl('kyEsc')]]],
        [tl('kyLayer'), [[['Ctrl', 'D'], tl('kyDup')], [['Alt', dr], tl('kyAltDrag')], [['Shift', dr], tl('kyShiftDrag')], [['Ctrl', dr], tl('kyCtrlDrag')], [['Ctrl', 'A'], tl('kyAll')], [['Ctrl', 'G'], tl('kyGroup')], [['Ctrl', 'Shift', 'G'], tl('kyUngroup')], [['Ctrl', ']'], tl('kyUp')], [['Ctrl', '['], tl('kyDown')], [['Shift', 'H'], tl('flip')], [['Shift', 'V'], tl('flipV')], [['Shift', 'F'], tl('cvFill')], [['Shift', 'I'], tl('cvFit')], ...['A', 'H', 'D', 'W', 'V', 'S'].map((x, i) => [['Alt', x], i === 1 || i === 4 ? tl('al' + i) : `${tl('kyAlign')} ${tl('al' + i).toLowerCase()}`]), [['← → ↑ ↓'], tl('kyMove')], [['Delete'], tl('kyDel')]]],
        [tl('kyFx'), [...P.slots.map((id, i) => id && [[String(i + 1)], nm(FX[id].n)]).filter(Boolean), [['Shift', '0'], tl('kyOff')], [['Shift', 'E'], tl('reel')], [['Ctrl', 'K'], tl('kyMore')]]],
      ];
    };
    const takeBack = lendSettings(() => ({ prefs, tl, midi, keysList: openShortcuts, effects: GROUPS.flatMap(([g, ...name]) => EFFECTS.filter((x) => x.g === g).map((x) => ({ value: x.id, label: nm(x.n), group: nm(name) }))) }));
    function showPrefs() {
      openSettings('size');
    }
    const onMouse = (e) => {
      if (!S.stack.some((f) => f.on && Object.values(f.q || {}).some((q) => wayOf(q)?.g === 'mouse'))) return;
      pointAt(e).forEach((v, i) => (mouse[i] = Math.min(1, Math.max(0, v))));
      eng.invalidate();
    };
    stage.addEventListener('pointermove', onMouse);
    // a luz do vidro vem atrás do mouse, com um atraso de quem tem peso
    const lampTo = [0.5, 0.5];
    let lampRaf = 0;
    const lamps = () => S.stack.filter((f) => f.on && FX[f.id].light && f.v[paramIndex(f.id, FX[f.id].light[2])]);
    hasLamp = () => lamps().length > 0;
    const lampStep = () => {
      lampRaf = 0;
      let far = 0;
      for (const f of lamps())
        FX[f.id].light.slice(0, 2).forEach((k, i) => {
          const at = paramIndex(f.id, k);
          const d = lampTo[i] * 100 - f.v[at];
          far = Math.max(far, Math.abs(d));
          f.v[at] = Math.abs(d) < 0.15 ? Math.round(lampTo[i] * 1000) / 10 : f.v[at] + d * (stillMotion.matches ? 1 : 0.14);
        });
      eng.invalidate();
      if (far > 0.15) lampRaf = requestAnimationFrame(lampStep);
    };
    lampAt = (x, y) => {
      lampTo[0] = Math.min(1, Math.max(0, x));
      lampTo[1] = Math.min(1, Math.max(0, y));
      if (!lampRaf && lamps().length) lampRaf = requestAnimationFrame(lampStep);
    };
    const onLamp = (e) => !eng.isRecording() && lampAt(...pointAt(e));
    stage.addEventListener('pointermove', onLamp);
    stage.addEventListener('pointerdown', onLamp);
    const tilt = createTilt({ stage: previewWrap, wanted: () => lamps().length > 0, move: (x, y) => !eng.isRecording() && !fingers.size && lampAt(x, y) });
    tiltCheck = tilt.check;
    tilt.check();
    cleanupTilt = tilt.stop;
    stage.addEventListener('dblclick', () => !phone.matches && S.drag === 'photo' && isText(S.layers[sel]) && (sideTab !== 'layer' && ((sideTab = 'layer'), buildSidebar()), focusText()));
    previewWrap.style.touchAction = 'none';
    previewWrap.addEventListener('pointerdown', onDown);
    previewWrap.addEventListener('pointermove', onMove);
    const onStageWheel = (e) => !e.target.closest?.('.ph-toolbox, .ph-view, .ph-space, .ph-nodes, .ph-time, .ph-bar') && onWheel(e);
    stage.addEventListener('wheel', onStageWheel, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    const offPaste = listenForPaste(window, { onImage: (b) => useFiles([b]) });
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
    // com vídeo ou som aberto, quem manda na duração é o arquivo
    const filmLength = () => (clip || ear?.clip ? {} : { seconds: () => eng.secs(), length: [eng.secs(), (v) => ((S.secs = v), update())] });
    async function makePng(long) {
      if (busyRec()) return null;
      return eng.exportPNG(...outSize(long));
    }
    const fileName = () => `kata-studio-${S.poster.id || S.style || tl('mixFile')}-${patternState.themeKey || 'kata'}`;
    const makeGifBtn = () =>
      createGifButton({
        canvas: () => canvas,
        name: fileName,
        seconds: () => eng.secs(),
        locked: busyRec,
        play: () => {
          if (S.motion || clip || ear?.clip || eng.moves()) return;
          S.motion = true;
          update();
          buildSidebar();
        },
      });
    let savingPng = false;
    async function savePng() {
      if (savingPng || busyRec()) return;
      savingPng = true;
      try {
        const blob = await makePng();
        if (!blob) throw new Error('PNG vazio');
        await saveImage(blob, fileName() + '.png', { dpi: S.format === OWN ? pagePixels(S.page).dpi : 0 });
        flashExportSuccess(pngBtn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        savingPng = false;
      }
    }
    const vec = { n: 8, smooth: 3, dirt: 6 };
    const solid = { mm: 120, rise: 2, soft: 1, dark: false };
    // a arte pequena, em pontos: a mesma pro relevo e pro texto
    async function smallArt(w, h) {
      const big = await createImageBitmap(await eng.exportPNG(...sizeFor(shownRatio, 1200)));
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingQuality = 'high';
      x.drawImage(big, 0, 0, w, h);
      big.close();
      return x.getImageData(0, 0, w, h).data;
    }
    async function saveStl() {
      const [w, h] = sizeFor(shownRatio, 360);
      const z = heightsOf(await smallArt(w, h), w, h, solid);
      downloadBlob(reliefStl(z, w, h, { width: solid.mm * Math.min(1, w / h), rise: solid.rise, base: 1.2 }), fileName() + '-relevo.stl');
    }
    async function copyText() {
      const w = Math.min(60, Math.round(60 * shownRatio)); // letra é duas vezes mais alta que larga
      const h = Math.max(4, Math.round(w / shownRatio / 2));
      await navigator.clipboard.writeText(blockText(await smallArt(w, h), w, h));
      showToast(tl('asTextOk'), { kind: 'success' });
    }
    async function saveVector() {
      const [w, h] = outSize();
      const res = await makeVector(await eng.exportPNG(...sizeFor(w / h, Math.min(2000, Math.max(w, h)))), vec);
      if (res.why) {
        showToast(tl('vecMany'), { duration: 6000 });
        return false;
      }
      downloadBlob(new Blob([res.svg], { type: 'image/svg+xml' }), fileName() + '-vetor.svg');
      showToast(tl('vecOk').replace('{n}', res.colors.length), { kind: 'success' });
      return true;
    }
    // o ponto e a linha saem exatos; qualquer outra arte vira manchas de cor
    async function anyVector(btn) {
      const lab = btn.el.querySelector('.control-button-label');
      const was = lab.textContent;
      if (btn.el.classList.contains('is-busy')) return;
      btn.el.classList.add('is-busy');
      try {
        if (await saveVector()) flashExportSuccess(btn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        lab.textContent = was;
        btn.el.classList.remove('is-busy');
      }
    }
    async function savePsd(tell) {
      const want = outSize();
      const size = psdSize(want, S.layers.filter((l) => l.on).length + S.stack.filter((f) => f.on).length);
      const blob = await makePsd(eng, size, {
        bg: palette().bg,
        dpi: S.format === OWN ? pagePixels(S.page).dpi : 72,
        names: { bg: tl('psdBg'), mix: tl('psdMix'), layer: nameOf, shadow: (l) => `${tl('sop')}: ${nameOf(l)}`, fx: (f) => nm(FX[f.id].n), group: (g) => tl('groupN').replace('{n}', groupOf(g).length) },
        tell,
      });
      if (!blob) throw new Error('PSD vazio');
      downloadBlob(blob, fileName() + '.psd');
      if (size[0] < want[0]) showToast(tl('psdSmall').replace('{a}', size[0]).replace('{b}', size[1]), { duration: 6000 });
    }
    const tileOf = { mode: 'cut', over: 20, soft: 0 };
    async function saveSvg(btn) {
      if (busyRec()) return;
      if (!S.plan.on && S.layers.some((l, i) => l.on && (l.top || (i && isXerox(l.blend))))) return anyVector(btn);
      const plan = planFor();
      if (plan) {
        downloadBlob(new Blob([plan.svg()], { type: 'image/svg+xml' }), fileName() + '-blueprint.svg');
        return flashExportSuccess(btn.el);
      }
      const res = eng.exportSVG();
      if (res.why) return anyVector(btn);
      await saveSvgFile(res.blob, fileName() + '.svg');
      flashExportSuccess(btn.el);
    }
    function paintRec(at) {
      const on = eng.isRecording();
      recBtn.el.querySelector('.control-button-label').textContent = on && at ? tl('recAt').replace('{a}', at[0]).replace('{b}', at[1]) : tl(on ? 'recLoop' : 'record');
      recBtn.el.classList.toggle('is-busy', on);
      const out = topBar.querySelector('.pp-out');
      if (out) ((out.textContent = on ? (at ? `${at[0]}/${at[1]} s` : '…') : tl('out')), out.classList.toggle('is-busy', on));
    }
    function recordVideo() {
      if (eng.isRecording()) return;
      closeSheet?.();
      const film = clip && S.layers.some((l) => l.src === 'video') ? clip : null;
      const file = ear?.clip || film;
      if (!S.motion && !file && !eng.moves()) {
        S.motion = true;
        update();
        buildSidebar();
      }
      const name = fileName();
      // no programa, vídeo da pessoa sai quadro a quadro, sem depender do relógio
      if (film && file === film && hooks.clip?.({ eng, clip: film, size: videoSize(shownRatio), name })) return;
      eng.recordLoop(
        videoSize(shownRatio),
        (res) => {
          if (!here()) return;
          paintRec();
          if (relayout) layout();
          if (!res?.blob?.size) return showToast(tl('recFail'), { kind: 'error' });
          downloadBlob(res.blob, `${name}.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
        },
        file ? { el: file.el, cue: file.cue, release: file.release, now: file.now, roll: file.roll, dur: Math.min(REC_MAX, file.duration() || REC_MAX), onTime: (a, b) => paintRec([Math.floor(a), Math.round(b)]) } : null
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
    // ---- modo palco ----
    /** Liga nos efeitos o que ainda está parado: way(i) dá o jeito do controle i. */
    function enliven(way, amount) {
      let i = 0;
      for (const f of S.stack) {
        if (!f.on || Object.keys(f.q || {}).length) continue;
        const p = FX[f.id].p.filter((x) => canMod(x) && visible(f, x))[0];
        if (!p) continue;
        const id = way(i++);
        f.q = { [p.k]: [MOD_WAYS.findIndex((w) => w.id === id), amount, 1] };
      }
      S.motion = true;
    }
    let stageOn = null;
    async function goStage() {
      if (stageOn || busyRec()) return;
      closeSheet?.();
      // a tela inteira precisa do clique: abre já com a peça e soma a Galeria depois
      const base = structuredClone(snap());
      const format = S.format;
      history.pause();
      onStage = true;
      const show = (p, change) => {
        restoreSnap(structuredClone(p));
        change?.();
        S.format = FILL_VALUE;
        const loud = !!ear;
        enliven((i) => (loud ? (i % 2 ? 'high' : 'low') : 'wave'), loud ? 70 : 35);
        layout();
        update();
      };
      const scenes = [{ name: tl('yours'), go: () => show(base) }];
      for (const id of ['kata', 'sun', 'blocks', 'scan', 'maze', 'triple', 'tiles', 'type']) {
        const st = STYLES.find((x) => x.id === id);
        if (st) scenes.push({ name: nm(st.n), go: () => show(base, () => ((S.stack = st.stack()), (S.layers = overLayers(st.over)))) });
      }
      let shown = scenes[0].go;
      scenes.forEach((s) => {
        const go = s.go;
        s.go = () => ((shown = go), go());
      });
      const levels = () => (ear ? ear.levels() : null);
      stageOn = openStage({
        host: previewWrap,
        scenes,
        levels,
        point: (x, y) => ((mouse[0] = x), (mouse[1] = y), lampAt(x, y)),
        // com som, os efeitos passam a seguir o grave e o agudo
        listen: async (src) => (await listen(src), here() && stageOn && shown()),
        hush: () => (stopSound(), shown()),
        knob: (i, v) => {
          const all = S.stack.filter((f) => f.on).flatMap((f) => FX[f.id].p.map((p, at) => [f, p, at]).filter(([, p]) => canMod(p) && visible(f, p)));
          if (!all[i]) return '';
          const [f, p, at] = all[i];
          const x = p.min + v * (p.max - p.min);
          f.v[at] = Math.round(x / p.step) * p.step;
          update();
          return `${nm(FX[f.id].n)}, ${nm(p.n)}`;
        },
        onClose: () => {
          stageOn = null;
          onStage = false;
          if (!here()) return history.resume();
          stopSound();
          restoreSnap(base);
          S.format = format;
          layout();
          update();
          buildSidebar();
          history.resume();
        },
      });
      scenes[0].go();
      const saved = await listGallery().catch(() => []);
      if (!stageOn) return;
      scenes.splice(1, 0, ...saved.filter((x) => x.tab === 'studio' && x.snap?.state).slice(0, 6).map((x, i) => {
        const go = () => show(x.snap);
        return { name: `${t('tabGallery')} ${i + 1}`, go: () => ((shown = go), go()) };
      }));
      stageOn.repaint();
    }

    // ---- Kata do dia ----
    function openDaily(day = dayOf()) {
      history.record();
      const rnd = dayRoll(day);
      const one = (list) => list[Math.floor(rnd() * list.length)];
      applyTheme(one(themeKeys.filter((k) => k !== 'blank' && k !== 'brand' && themes[k])), themes);
      const st = one(STYLES);
      const pic = 'sample:' + one(SAMPLES);
      S.layers = [newLayer(pic, { zoom: 100 + Math.round(rnd() * 8) * 10, flip: rnd() < 0.5 })];
      S.layers = overLayers(st.over);
      S.stack = st.stack();
      // os controles saem do lugar, sem sair da faixa boa
      for (const f of S.stack) {
        const other = randomValues(f.id, rnd);
        FX[f.id].p.forEach((p, i) => canMod(p) && p.k !== 'dot' && p.k !== 'size' && (f.v[i] = Math.min(p.max, Math.max(p.min, Math.round((f.v[i] * 0.75 + other[i] * 0.25) / p.step) * p.step))));
      }
      S.style = st.id;
      S.poster.id = '';
      S.center = [0, 0];
      S.motion = true;
      sel = 0;
      openFx = S.stack.at(-1);
      ensureAll();
      update();
      buildSidebar();
      history.record();
    }
    async function shareDaily() {
      const url = location.origin + '/' + DAILY_HASH;
      const title = tl('daily') + ' ' + new Date(dayOf() + 'T12:00:00').toLocaleDateString(dateLang(), { day: 'numeric', month: 'long' });
      try {
        if (navigator.share && phone.matches) {
          const blob = await makePng(1600);
          const file = blob && new File([blob], 'kata-do-dia.png', { type: 'image/png' });
          return await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { title, text: url, files: [file] } : { title, url });
        }
        await navigator.clipboard.writeText(url);
        showToast(tl('shareOk'), { kind: 'success' });
      } catch (err) {
        if (err.name !== 'AbortError') showToast(tl('shareFail'), { kind: 'error' });
      }
    }
    const dailyBox = () =>
      div('ph-daily', labelOf(tl('daily')), hint(tl('dailyHint')), div('ob-dock-row', createButton({ label: tl('dailyOpen'), variant: 'primary', onClick: () => openDaily() }).el, createButton({ label: tl('share'), onClick: shareDaily }).el));

    // ---- pra gráfica, pacote e site ----
    async function savePlates() {
      const mm = placeArt(print.paper, shownRatio).art;
      const long = Math.min(3840, Math.round((Math.max(mm[2], mm[3]) / 25.4) * 300));
      const list = await eng.exportParts(...sizeFor(shownRatio, long), 'inks', extraInks());
      const light = (c) => [1, 3, 5].reduce((a, i, k) => a + parseInt(c.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k], 0);
      // fundo claro é o papel: não gasta tinta
      const bg = palette().bg.toLowerCase();
      const inks = list.filter((x) => x.color !== bg || light(bg) < 200).sort((a, b) => light(b.color) - light(a.color));
      if (!inks.length) throw new Error('Tintas: nenhuma');
      const px = long / Math.max(mm[2], mm[3]);
      const plates = [];
      for (const [i, x] of inks.entries()) {
        // a mais escura fica no tamanho certo e cobre a sobra das outras
        const p = await plateOf(x.blob, i < inks.length - 1 ? (print.trap / 10) * px : 0);
        plates.push({ ...p, label: `${i + 1}/${inks.length}  ${x.color}  ${riso(x.color)}` });
      }
      downloadBlob(await platesPdf(plates, print.paper, shownRatio), `${fileName()}-tintas-${print.paper}.pdf`);
    }
    const FPS = [24, 30, 60];
    const strip = { fps: 24 };
    // pro After e pro Premiere: sem perda, um PNG por quadro
    async function saveFrames(tell) {
      const still = S.motion;
      if (!eng.moves()) (S.motion = true, update());
      const files = [];
      const n = Math.max(2, Math.round(eng.secs() * strip.fps));
      try {
        await eng.exportFrames(...videoSize(shownRatio), n, async (i, blob) => {
          if (!blob) throw new Error('quadro vazio');
          files.push({ name: `${fileName()}_${String(i).padStart(4, '0')}.png`, blob });
          if (i % 6 === 5) (tell(i + 1, n), await new Promise((r) => setTimeout(r)));
        });
      } finally {
        if (here() && S.motion !== still) ((S.motion = still), update());
      }
      if (!here()) return false;
      downloadBlob(await zipFiles(files), `${fileName()}-quadros-${strip.fps}fps.zip`);
    }
    async function savePack(tell) {
      const was = S.format;
      const sizes = [['post', 'portrait', 1350], ['quadrado', 'square', 1080], ['story', 'story', 1920], ['faixa', 'banner', 3000], ['papel-de-parede', 'landscape', 3840]];
      const files = [];
      const all = sizes.length + 1;
      history.pause();
      const put = async (f) => {
        S.format = f;
        layout();
        update();
        await new Promise((r) => setTimeout(r, 60));
      };
      try {
        for (const [i, [name, f, long]] of sizes.entries()) {
          tell(i + 1, all);
          await put(f);
          if (!here()) return;
          const blob = await eng.exportPNG(...sizeFor(shownRatio, long));
          if (blob) files.push({ name: `${i + 1}-${name}.png`, blob });
        }
        tell(all, all);
        await put('story');
        const still = S.motion;
        if (!eng.moves()) (S.motion = true, update());
        const res = await new Promise((r) => eng.recordLoop([1080, 1920], r));
        S.motion = still;
        if (res?.blob?.size) files.push({ name: `${all}-video.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`, blob: res.blob });
      } finally {
        if (here()) await put(was);
        history.resume();
        paintRec();
      }
      if (!files.length) throw new Error('Pacote vazio');
      downloadBlob(await zipFiles(files), fileName() + '-pacote.zip');
    }
    // a foto da pessoa vai junto, pequena: cabe no bloco de código dos sites
    async function tinyPhoto() {
      const l = S.layers.find((x) => x.src.startsWith('photo:') && !isPiece(x));
      const blob = l && (blobs.get(l.src.slice(6)) || (await loadPhoto(l.src.slice(6)).catch(() => null)));
      if (!blob) return '';
      const img = await createImageBitmap(blob);
      for (const [side, q] of [[900, 0.6], [700, 0.5], [520, 0.4], [360, 0.35]]) {
        const k = Math.min(1, side / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        [c.width, c.height] = [Math.round(img.width * k), Math.round(img.height * k)];
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const out = await new Promise((r) => c.toBlob(r, 'image/webp', q));
        if (out.size > 26000) continue;
        const bytes = new Uint8Array(await out.arrayBuffer());
        return btoa(bytes.reduce((a, b) => a + String.fromCharCode(b), '')).replace(/\+/g, '-').replace(/\//g, '_');
      }
      return '';
    }
    async function copySite() {
      try {
        const keep = S.stack.map((f) => f.q);
        const [moves, format] = [S.motion, S.format];
        S.stack.forEach((f) => (f.q = { ...f.q }));
        enliven((i) => (i % 2 ? 'my' : 'mx'), 60);
        S.format = FILL_VALUE;
        const p = forLink(structuredClone(snap()));
        S.stack.forEach((f, i) => (f.q = keep[i]));
        S.motion = moves;
        S.format = format;
        const pic = await tinyPhoto();
        const url = buildLink('studio', p).replace(/^[^#]*/, location.origin + '/embed/') + (pic ? '&p=' + pic : '');
        const code = `<iframe src="${url}" title="Kata" loading="lazy" style="display:block;width:100%;aspect-ratio:${shownRatio.toFixed(3)};border:0"></iframe>`;
        if (code.length > 49000) return showToast(tl('siteBig'));
        await navigator.clipboard.writeText(code);
        showToast(tl('siteOk'), { kind: 'success', duration: 6000 });
      } catch (err) {
        console.error(err);
        showToast(tl('siteFail'), { kind: 'error' });
      }
    }
    // ---- som ----
    let earReq = 0;
    function stopSound() {
      earReq++;
      ear?.close();
      ear = null;
    }
    async function listen(source) {
      stopSound();
      const req = earReq;
      try {
        const made = await openSound(source);
        if (req !== earReq || !here()) return made.close();
        ear = made;
      } catch (err) {
        console.warn('Studio: som', err);
        if (here()) showToast(tl(source === 'mic' ? 'micFail' : 'musicFail'), { kind: 'error', duration: 5000 });
      }
      if (!here()) return;
      update();
      buildSidebar();
    }
    function soundControls() {
      const pickSong = filePick('audio/*', ([f]) => listen(f));
      const stop = createButton({ label: tl('soundOff'), onClick: () => (stopSound(), update(), buildSidebar()) }).el;
      if (ear) return [hint(tl(ear.kind === 'mic' ? 'micOn' : 'musicOn').replace('{n}', ear.name)), stop, hint(tl(S.stack.some((f) => f.on && FX[f.id].points) ? 'soundHint' : 'soundNeeds'))];
      return [
        labelOf(tl('sound')),
        pickSong,
        div('ob-dock-row', createButton({ label: tl('mic'), onClick: () => listen('mic') }).el, createButton({ label: tl('music'), onClick: () => pickSong.click() }).el),
      ];
    }
    // ---- receita: tudo menos as fotos, num arquivo ----
    function saveRecipe() {
      const p = forLink(structuredClone(snap()));
      downloadBlob(new Blob([JSON.stringify({ kata: 'studio', version: 1, ...p }, null, 1)], { type: 'application/json' }), fileName() + '-receita.json');
    }
    async function openRecipe(file) {
      if (busyRec()) return;
      let p = null;
      try {
        const raw = file.size < 2e6 ? JSON.parse(await file.text()) : null;
        if (raw?.kata === 'studio') p = cleanLink(raw, themes);
      } catch {}
      if (!here()) return;
      if (!p) return showToast(tl('recipeFail'), { kind: 'error', duration: 4500 });
      history.record();
      // a receita muda a peça, não a foto: fica a que está na tela
      {
        // as fotos são as de agora; texto e forma da receita vêm junto
        const own = pics();
        let at = 0;
        p.state.layers.forEach((l) => !isPiece(l) && (l.src = (l.copy ? own[0] : own[at++])?.src || own[0]?.src || 'sample:' + START));
      }
      restoreSnap(p);
      history.record();
      showToast(tl('recipeOk'), { kind: 'success' });
    }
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
    // o nome e a miniatura na lista acompanham o que está sendo escrito
    function refreshRow(l) {
      const b = root.querySelector(`.ph-layer-name[data-src="${l.src}"]`);
      if (!b) return;
      b.querySelector('canvas')?.replaceWith(layerThumb(l));
      b.querySelector('div').firstChild.textContent = nameOf(l);
      const head = root.querySelector('.ph-chosen');
      if (head && S.layers[sel] === l) head.textContent = nameOf(l);
    }
    const nameOf = (l) => l.name || (isDraw(l) ? tl('drawing') : isText(l) ? l.t.s.split('\n')[0].trim() || tl('text') : isPiece(l) ? (l.t.form === 'rect' ? tl('rect') : shapeName(l.t.form)) : srcName(l.src));
    const srcName = (src) => (src.startsWith('sample:') ? tl('s_' + src.slice(7)) : src === 'video' || src === 'camera' ? tl('s_' + src) : tl('own'));

    let paintZoom = () => {};
    // cor do tema ou qualquer outra
    function inkPicker(label, value, set, none = false) {
      const el = swatches(label, [...(none ? [{ value: '', name: tl('none') }] : []), ...themeSwatches(0, true)], value, (v) => (any.classList.remove('is-on'), set(v)));
      const any = document.createElement('input');
      any.type = 'color';
      any.className = 'ph-any' + (typeof value === 'string' && value ? ' is-on' : '');
      any.value = hexOf(value) || '#ffffff';
      any.title = tl('anyInk');
      any.setAttribute('aria-label', `${label}: ${tl('anyInk')}`);
      any.addEventListener('input', () => (any.classList.add('is-on'), set(COVER_TONES.includes(any.value) ? any.value.slice(0, 6) + { f: 'e', 0: '1', 6: '5' }[any.value[6]] : any.value)));
      el.querySelector('.ph-swatch-row').append(any);
      return el;
    }
    function textControls(l) {
      const T = l.t;
      const set = (key, grow) => (v) => editText(l, () => (T[key] = v), grow);
      const box = textInput(tl('textBox'), T.s, MAX_TEXT, 2, set('s', true));
      box.querySelector('.ph-text').classList.add('ph-type');
      // as opções das cópias só aparecem com mais de uma
      const many = T.rep * T.repX > 1;
      const again = () => many !== T.rep * T.repX > 1 && buildSidebar();
      const range = (key, label, min, max, step, unit, def, grow = false) => createSlider({ label, min, max, step, value: T[key], def, formatValue: (v) => `${v}${unit}`, onChange: set(key, grow) }).el;
      const flag = (key, label, grow = true) => createToggleSwitch({ label, value: T[key], onChange: (v) => (set(key, grow)(v), buildSidebar()) }).el;
      // refazer o painel soltaria o slider no meio do arrasto: estes só aparecem e somem
      const waves = createStepper({ label: tl('wn'), min: 1, max: 12, step: 1, value: T.wn, onChange: set('wn', true) }).el;
      waves.hidden = !T.wv;
      const lineInk = inkPicker(tl('outlineInk'), T.lineInk, set('lineInk'));
      lineInk.hidden = !(T.line > 0);
      const body = createSlider({ label: tl('body'), min: 1, max: 200, step: 0.5, value: Math.round(bodyOf(l) * 2) / 2, formatValue: (v) => `${v}%`, onChange: (v) => (setBody(l, v), update()) });
      paintZoom = () => (body.value = Math.min(200, Math.round(bodyOf(l) * 2) / 2));
      return [
        box,
        body.el,
        inkPicker(tl('ink'), T.ink, (v) => (inkPicked(), set('ink')(v))),
        ...fontPicker(T, 'font', tl('font'), FONTS, (change) => editText(l, change)),
        range('w', tl('weight'), 300, 900, 100, '', 700),
        T.col ? null : createSegmented({ label: tl('alignText'), options: [0, 1, 2].map((v) => ({ value: String(v), label: tl('al_' + v) })), value: String(T.align), onChange: (v) => set('align')(+v) }).el,
        range('track', tl('track'), -20, 200, 1, '%', 0),
        range('lead', tl('lead'), -60, 300, 1, '%', 0),
        createStepper({ label: tl('rep'), min: 1, max: 30, step: 1, value: T.rep, onChange: (v) => (set('rep', true)(v), again()) }).el,
        createStepper({ label: tl('repX'), min: 1, max: 20, step: 1, value: T.repX, onChange: (v) => (set('repX', true)(v), again()) }).el,
        ...(T.rep * T.repX > 1
          ? [
              range('rg', tl('repGap'), -60, 300, 1, '%', 0, true),
              createSegmented({ label: tl('repAlt'), options: [0, 1, 2].map((v) => ({ value: String(v), label: tl('alt_' + v) })), value: String(T.alt), onChange: (v) => set('alt')(+v) }).el,
            ]
          : []),
        ...(T.col
          ? []
          : [
              range('arc', tl('arc'), -360, 360, 1, '°', 0, true),
              createSlider({ label: tl('wv'), min: -200, max: 200, step: 1, value: T.wv, def: 0, formatValue: (v) => `${v}%`, onChange: (v) => (set('wv', true)(v), (waves.hidden = !v)) }).el,
              waves,
            ]),
        T.col ? null : flag('fit', tl('fit')),
        flag('col', tl('col')),
        createSlider({ label: tl('outline'), min: 0, max: 40, step: 0.5, value: T.line, def: 0, formatValue: (v) => `${v}%`, onChange: (v) => (set('line')(v), (lineInk.hidden = !(v > 0))) }).el,
        lineInk,
        inkPicker(tl('plate'), T.plate, (v) => (set('plate')(v), buildSidebar()), true),
        T.plate !== '' ? range('pad', tl('platePad'), 0, 200, 1, '%', 20) : null,
        createToggleSwitch({
          label: tl('hole'),
          value: T.hole,
          onChange: (v) => {
            editText(l, () => ((T.hole = v), v && (T.ink = 0)));
            buildSidebar();
          },
        }).el,
      ].filter(Boolean);
    }
    function formControls(l) {
      const T = l.t;
      const grid = div('ph-forms');
      ['rect', ...Object.keys(allShapeDefs())].forEach((k) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        cv.classList.add('is-ready');
        Promise.resolve(drawForm({ form: k, ink: '#f1eec0' }, allShapeDefs(), 64)).then((r) => cv.getContext('2d').drawImage(r.canvas, 6, 6, 52, 52), () => {});
        const b = tileButton({ label: k === 'rect' ? tl('rect') : shapeName(k), canvas: cv, on: T.form === k, onClick: () => ((T.form = k), update(), buildSidebar(), history.record()) });
        grid.append(b);
      });
      const z = createSlider({ label: tl('zoomForm'), min: 1, max: 400, step: 0.5, value: Math.min(400, l.zoom), formatValue: (v) => `${v}%`, onChange: (v) => ((l.zoom = v), update()) });
      paintZoom = () => (z.value = Math.min(400, Math.round(l.zoom * 2) / 2));
      const two = T.ink2 !== '' || T.fade;
      return [
        inkPicker(tl('fill'), T.ink, (v) => ((T.ink = v), inkPicked(), update(), refreshRow(l))),
        inkPicker(tl('ink2'), T.ink2, (v) => ((T.ink2 = v), inkPicked(), update(), buildSidebar()), true),
        toggle(T, 'fade', tl('fade'), true),
        two ? slider(T, 'ang', tl('gradA'), 0, 360, 1, '°', 90) : null,
        two ? toggle(T, 'round', tl('round')) : null,
        z.el,
        div('control', labelOf(tl('planWhich')), grid),
      ].filter(Boolean);
    }
    function drawControls(l) {
      return [
        createButton({ label: tl('keepDraw'), variant: 'primary', onClick: () => useTool('draw') }).el,
        createButton({ label: tl('undoStroke'), onClick: () => (l.t.st.pop(), update(), buildSidebar(), history.record()) }).el,
      ];
    }
    // a miniatura de uma camada: texto e forma em cima de uma cor que contrasta
    function layerThumb(o) {
      if (!isPiece(o)) return eng.mediaThumb(o.src, 88) || document.createElement('canvas');
      const c = document.createElement('canvas');
      c.width = c.height = 88;
      const x = c.getContext('2d');
      const d = drawn.get(o.src)?.canvas;
      x.fillStyle = readable(hexOf(o.t.ink), '#0a0a0a', '#f1eec0');
      x.fillRect(0, 0, 88, 88);
      if (d) {
        const k = Math.min(72 / d.width, 72 / d.height);
        x.imageSmoothingQuality = 'high';
        x.drawImage(d, 44 - (d.width * k) / 2, 44 - (d.height * k) / 2, d.width * k, d.height * k);
      }
      return c;
    }
    // ---- à direita: o que está na imagem ----
    const shut = new Set(); // grupos recolhidos
    function groupHead(g) {
      const all = groupOf(g);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ph-group-name';
      b.textContent = tl('groupN').replace('{n}', all.length);
      b.setAttribute('aria-expanded', String(!shut.has(g)));
      b.addEventListener('click', () => (shut.has(g) ? shut.delete(g) : shut.add(g), buildSidebar()));
      const on = all.some((o) => o.on);
      const lock = all.every((o) => o.lock);
      const each = (k, v) => (all.forEach((o) => (o[k] = v)), update(), buildSidebar(), history.record());
      const head = div('ph-group', b, iconBtn('ungroup', tl('ungroup'), () => ungroup(g)), iconBtn(on ? 'eye' : 'hide', tl(on ? 'hideL' : 'showL'), () => each('on', !on)), iconBtn(lock ? 'lock' : 'open', tl(lock ? 'unlock' : 'lockL'), () => each('lock', !lock), lock ? 'is-on' : ''));
      head.dataset.g = g;
      return head;
    }
    // a posição na lista de camadas, sem contar os títulos dos grupos e somando o que está recolhido
    function rowsBefore(rows, row, to) {
      let n = 0;
      for (const c of [...rows.children].slice(0, to)) {
        if (c === row) continue;
        if (!c.classList.contains('ph-group')) n++;
        else if (shut.has(c.dataset.g)) n += groupOf(c.dataset.g).length;
      }
      return n;
    }
    // dois cliques no nome: escreve ali mesmo
    function renameRow(l) {
      const b = root.querySelector('.ph-layers .is-on .ph-layer-name');
      if (!b) return;
      const inp = document.createElement('input');
      inp.className = 'preset-name-input ph-text ph-rename';
      inp.maxLength = 40;
      inp.value = nameOf(l);
      inp.setAttribute('aria-label', tl('rename'));
      let done = false;
      const end = (keep) => {
        if (done) return;
        done = true;
        const v = inp.value.trim();
        if (keep && v !== nameOf(l)) (l.name = v), history.record();
        if (here()) buildSidebar();
      };
      inp.addEventListener('blur', () => end(true));
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' || e.key === 'Escape') end(e.key === 'Enter');
      });
      b.replaceWith(inp);
      inp.focus();
      inp.select();
    }
    // o clique que não muda nada pisca o painel que já está aberto
    function pingFx() {
      const list = root.querySelector('.ph-fxs');
      const pane = list?.closest('.ph-pane, .ph-page') || root.querySelector('.ph-pane');
      if (pane) pane.scrollTop = 0;
      const at = list?.getBoundingClientRect();
      if (at && (at.bottom > innerHeight - 40 || at.top < 60)) list.scrollIntoView({ block: 'center', behavior: canMove() ? 'smooth' : 'auto' });
      panels.ping(root.querySelector('#ph-tabs-fx, #ph-rail-tune'), ...(list ? list.children : [pane?.firstElementChild]));
    }
    function layerRows() {
      const rows = div('ph-list ph-layers');
      ordered().forEach((o, at) => {
        if (o === 'fx') {
          const n = S.stack.filter((f) => f.on).length;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'ph-fx-line';
          b.append(`${tl('effects')} (${n})`, Object.assign(document.createElement('small'), { textContent: tl('fxBandNote') }));
          b.title = tl('tuneFx');
          b.addEventListener('click', () => {
            leftTab = narrow.matches ? 'tune' : leftTab;
            sideTab = 'fx';
            panels.show('side');
            if (narrow.matches) panels.openRail();
            buildSidebar();
            pingFx();
          });
          return rows.append(b);
        }
        if (o.g && ordered()[at - 1]?.g !== o.g) rows.append(groupHead(o.g));
        if (o.g && shut.has(o.g)) return;
        const i = S.layers.indexOf(o);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ph-layer-name';
        const small = document.createElement('small');
        small.textContent = [o.blend && i ? nm(BLENDS[o.blend]) : '', o.op < 100 ? `${o.op}%` : ''].filter(Boolean).join(', ');
        b.append(layerThumb(o), div('', nameOf(o), small));
        b.setAttribute('aria-pressed', String(i === sel || many.has(o)));
        b.title = tl('renameTip');
        b.addEventListener('click', (e) => {
          if (e.shiftKey || e.ctrlKey || e.metaKey || picks) {
            alsoPick(i);
            stage.classList.add('ph-live');
            return buildSidebar();
          }
          onlyOne();
          sel = i;
          if (!AREA.includes(S.drag) && !(S.drag === 'draw' && isDraw(o))) S.drag = 'photo';
          sideTab = 'layer';
          cropping = false;
          stage.classList.add('ph-live');
          buildSidebar();
          if (e.detail === 2) renameRow(o);
        });
        b.dataset.src = o.src;
        const row = div('ph-layer' + (i === sel || many.has(o) ? ' is-on' : '') + (o.on ? '' : ' is-off') + (o.clip ? ' is-clip' : '') + (o.g ? ' is-in' : ''));
        const grip = iconBtn('grip', `${nameOf(o)}: ${tl('move')}`, () => {}, 'ph-grip');
        sortable(grip, row, (to) => moveLayer(o, rowsBefore(rows, row, to)), (d) => moveLayer(o, at + d));
        const see = iconBtn(o.on ? 'eye' : 'hide', tl(o.on ? 'hideL' : 'showL'), () => ((o.on = !o.on), update(), buildSidebar(), history.record()));
        const lock = iconBtn(o.lock ? 'lock' : 'open', tl(o.lock ? 'unlock' : 'lockL'), () => ((o.lock = !o.lock), update(), buildSidebar()), o.lock ? 'is-on' : '');
        row.append(grip, b, see, lock);
        rows.append(row);
      });
      return rows;
    }
    // a primeira visível embaixo cobre o fundo: não tem com o que misturar
    const isBase = (l) => S.layers.find((o) => o.on && !o.top) === l;
    const blendPick = (l) => makeSelect({ label: tl('blend'), options: BLEND_ORDER.map((i) => ({ value: String(i), label: nm(BLENDS[i]) })), value: String(l.blend), onChange: (v) => ((l.blend = +v), touched(), history.record()) }).el;
    const setClip = (l) => ((l.clip = !l.clip), update(), buildSidebar(), history.record());
    // sempre à vista: somar, misturar, a lista e o que se faz com a escolhida
    function layerTop() {
      const l = S.layers[sel];
      const lots = chosen().length > 1;
      const join = iconBtn('group', tl(lots ? 'groupAll' : 'group'), () => (lots ? groupMany() : groupDown(l)));
      join.disabled = S.layers.length < 2;
      const clip = iconBtn('clip', tl(l.clip ? 'clipOff' : 'clip'), () => setClip(l), l.clip ? 'is-on' : '');
      clip.setAttribute('aria-pressed', String(l.clip));
      clip.disabled = sel === 0;
      const del = iconBtn('trash', tl('del'), () => removeLayer(sel));
      del.disabled = S.layers.length < 2;
      const foot = div('ph-acts', iconBtn('copy', tl('double') + macKeys(' (Ctrl+D)'), () => doubleLayer(sel)), iconBtn('up', tl('up'), () => stepLayer(l, -1)), iconBtn('down', tl('downL'), () => stepLayer(l, 1)), join, clip, manyBtn(), del);
      const wipe = createButton({ label: tl('clearAll'), onClick: clearAll }).el;
      const add = createButton({ label: tl('addNew'), variant: 'primary', onClick: () => (panels.show('main'), toPage('add')) }).el;
      const head = narrow.matches ? div('ph-top-head', labelOf(tl('layersT')), add) : div('ph-top-head', div('ph-top-t', panels.grip('layers', 'spMoveLayers'), labelOf(tl('layersT')), panels.foldBtn('fold')), add);
      // ajustando efeito, o espaço é dos controles dele; clicou numa camada, a mistura volta
      const tuning = !narrow.matches && sideTab === 'fx' && !lots && !picks;
      return div('ph-top', div('ph-top-a', head, foot), layerRows(), tuning ? null : div('ph-top-b', ...manyEls(), isBase(l) ? null : blendPick(l), slider(l, 'op', tl('op'), 0, 100, 1, '%', 100), wipe));
    }
    function manyBtn() {
      const b = iconBtn('many', tl('many'), () => {
        if (picks || many.size) onlyOne();
        else picks = true;
        buildSidebar();
      }, picks || many.size ? 'is-on' : '');
      b.setAttribute('aria-pressed', String(picks || many.size > 0));
      b.disabled = S.layers.length < 2;
      return b;
    }
    // o que se faz com várias de uma vez
    function manyEls() {
      const n = chosen().length;
      if (n < 2) return picks ? [hint(tl('manyHint'))] : [];
      const far = [iconBtn('dh', tl('dh'), () => nudge(spreadMoves(spots(), false))), iconBtn('dv', tl('dv'), () => nudge(spreadMoves(spots(), true)))];
      far.forEach((b) => (b.disabled = n < 3));
      return [
        div(
          'ph-many',
          Object.assign(document.createElement('strong'), { textContent: tl('manyOn').replace('{n}', n) }),
          div('control ph-align', labelOf(tl('alignTo')), div('ph-acts', ...[0, 1, 2, 3, 4, 5].map((k) => iconBtn('al' + k, tl('al' + k), () => nudge(alignMoves(spots(), k)))))),
          div('control ph-align', labelOf(tl('spread')), div('ph-acts', ...far)),
          ...(n < 3 ? [hint(tl('spreadNo'))] : []),
          div('ob-dock-row', createButton({ label: tl('groupAll'), variant: 'primary', onClick: groupMany }).el, createButton({ label: tl('oneOnly'), onClick: () => (onlyOne(), paintBox(), buildSidebar()) }).el)
        ),
      ];
    }
    const LIGHT_PARTS = { light: ['ex', 'br', 'co', 'hi', 'sh', 'fd'], color: ['te', 'gm', 'sa', 'vi', 'hue'], detail: ['cla', 'shp', 'blu', 'gra', 'vig'] };
    let lightPart = 'light';
    // a barra mostra pra que cor ela leva
    const tinted = (k, el) => (['te', 'gm', 'sa', 'vi', 'hue'].includes(k) && el.classList.add('rs-tint', 'rs-' + k), el);
    // as propriedades da camada escolhida, por assunto
    function layerParts() {
      const l = S.layers[sel];
      const pickOne = filePick('image/*', (list) => useFiles(list.slice(0, 1), S.layers.indexOf(l)));
      const pickVid = filePick('video/*', ([f]) => useVideo(f, S.layers.indexOf(l)));
      const main = [];
      if (isText(l)) main.push(...textControls(l));
      else if (isDraw(l)) main.push(...drawControls(l));
      else if (isPiece(l)) main.push(...formControls(l));
      else {
        const ex = div('ph-examples');
        SAMPLES.forEach((id) => {
          const cv = document.createElement('canvas');
          cv.width = cv.height = 96;
          const img = new Image();
          img.onload = () => (cv.getContext('2d').drawImage(img, 0, 0, 96, 96), cv.classList.add('is-ready'));
          img.src = `/src/modules/studio/samples/${id}-s1.webp`;
          ex.appendChild(tileButton({ label: tl('s_' + id), canvas: cv, on: l.src === 'sample:' + id, cls: 'ph-mini', onClick: () => setSource(sel, 'sample:' + id) }));
        });
        main.push(pickOne, pickVid, createButton({ label: tl('swapPhoto'), onClick: () => pickOne.click() }).el);
        main.push(...linkEls(l));
        // só em foto da pessoa: exemplo não tem ninguém, e vídeo muda a cada quadro
        if (l.src.startsWith('photo:'))
          main.push(l.mk ? createButton({ label: tl('dropMask'), onClick: () => ((l.mk = ''), update(), buildSidebar(), history.record()) }).el : createButton({ label: tl('person'), variant: 'primary', onClick: () => person('cut') }).el, ...(l.mk ? [] : [hint(tl('personHint'))]));
        main.push(div('ob-dock-row', createButton({ label: tl('video'), onClick: () => pickVid.click() }).el, createButton({ label: tl('camera'), onClick: () => useCamera(S.layers.indexOf(l)) }).el));
        // na câmera e no vídeo o recorte segue a pessoa a cada quadro
        const cut = l.pe !== '' && l.pe != null;
        if (l.src === 'camera' || l.src === 'video' || (cut && l.src.startsWith('photo:'))) {
          main.push(createToggleSwitch({ label: tl('personLive'), value: cut, onChange: (v) => ((l.pe = v ? 0 : ''), update(), buildSidebar(), history.record()) }).el);
          if (cut) main.push(inkPicker(tl('personBack'), l.pe, (v) => ((l.pe = v), update(), history.record())));
        }
        if (l.src === 'video' && clip)
          main.push(createButton({ label: tl('reel'), onClick: goReel }).el, createButton({ label: tl(clip.isPlaying() ? 'pause' : 'play'), onClick: () => !busyRec() && (clip.setPlaying(!clip.isPlaying()), eng.invalidate(), buildSidebar()) }).el, ...clipControls({ clip, busy: busyRec, reopen: reopenClip, changed: (all) => (eng.invalidate(), all && buildSidebar()) }));
        main.push(div('control', labelOf(tl('examples')), ex));
      }
      if (phone.matches) main.push(textInput(tl('rename'), l.name, 40, 0, (v) => ((l.name = v.trim()), refreshRow(l), history.recordSoon())));
      main.push(
        createToggleSwitch({
          label: tl('aboveFx'),
          value: l.top,
          onChange: (v) => {
            l.top = v;
            l.g = '';
            tidyGroups();
            S.layers = byLevel(S.layers);
            sel = S.layers.indexOf(l);
            update();
            buildSidebar();
            history.record();
          },
        }).el
      );

      const num = (key, label, min, max, unit = '%', def = 0) => slider(l, key, label, min, max, 0.1, unit, def);
      const place = [
        alignRow(),
        div('ob-dock-row ph-fitrow', createButton({ label: tl('cvFill'), onClick: () => useFit('fill') }).el, createButton({ label: tl('cvFit'), onClick: () => useFit('fit') }).el),
        ...(phone.matches ? [] : spotFields(l)),
      ];
      if (!isPiece(l) || isDraw(l)) {
        const z = createSlider({ label: tl('zoom'), min: 1, max: 600, step: 1, value: Math.min(600, Math.round(l.zoom)), def: 100, formatValue: (v) => `${v}%`, onChange: (v) => ((l.zoom = v), update()) });
        paintZoom = () => (z.value = Math.min(600, Math.round(l.zoom)));
        place.push(z.el);
      }
      const fit = [];
      if (!isPiece(l))
        fit.push(
          div(
            'ob-dock-row',
            createButton({ label: tl('frame'), onClick: () => (frame(l), update(), buildSidebar(), history.record()) }).el,
            createButton({
              label: tl('fitIn'),
              onClick: () => {
                const m = eng.media(l.src);
                if (!m) return;
                Object.assign(l, { x: 0, y: 0, rot: 0, sx: 100, sy: 100, zoom: lim((100 * Math.min(1, shownRatio / m.aspect)) / Math.max(shownRatio / m.aspect, 1), 10, 2000) });
                update();
                buildSidebar();
                history.record();
              },
            }).el
          )
        );
      if (sel === 0 && !isPiece(l)) fit.push(createButton({ label: tl('strong'), onClick: strongCrop }).el);
      place.push(
        num('x', tl('x'), -100, 100),
        num('y', tl('y'), -100, 100),
        slider(l, 'rot', tl('rot'), -180, 180, 1, '°', 0),
        num('sx', tl('wide'), 1, 400, '%', 100),
        num('sy', tl('tall'), 1, 400, '%', 100),
        toggle(l, 'flip', tl('flip')),
        toggle(l, 'flipV', tl('flipV')),
        ...fit
      );
      const warp = [
        ...WARPS.map((k) => slider(l, k, tl(k), -100, 100, 1, '%', 0)),
        createButton({ label: tl('noWarp'), onClick: () => (Object.assign(l, zeros(WARPS)), update(), buildSidebar(), history.record()) }).el,
      ];

      const light = [
        ...(phone.matches || isPiece(l) ? [] : [histogram(l)]),
        ...(isPiece(l) ? [] : [toggle(l, 'auto', tl('auto'))]),
        ...(phone.matches ? [] : [createSegmented({ label: tl('sLight'), options: Object.keys(LIGHT_PARTS).map((v) => ({ value: v, label: tl('lp_' + v) })), value: lightPart, onChange: (v) => ((lightPart = v), buildSidebar()) }).el]),
        ...LIGHT_ORDER.filter((k) => phone.matches || LIGHT_PARTS[lightPart].includes(k)).map((k) => {
          const e = tinted(k, slider(l, k, tl(LIGHT.find((x) => x[0] === k)[1]), FROM_ZERO.includes(k) ? 0 : -100, 100, 1, '', 0));
          if (phone.matches) e.dataset.with = tl('lp_' + Object.keys(LIGHT_PARTS).find((p) => LIGHT_PARTS[p].includes(k)));
          return e;
        }),
        ...(phone.matches || lightPart === 'color' ? [swatches(tl('tint'), [{ value: 0, name: tl('none') }, ...themeSwatches(1, false)], l.tint, (v) => ((l.tint = v), update())), toggle(l, 'neg', tl('neg'))] : []),
        ...(isPiece(l) ? [] : [lookTiles(l)]),
        createButton({ label: tl('resetLight'), onClick: () => (Object.assign(l, zeros(LIGHT.map(([k]) => k)), { tint: 0, neg: false }), update(), buildSidebar(), history.record()) }).el,
      ];
      const curve = [
        createCurve({
          ...curveWords(),
          label: tl('sCurve'),
          values: [...(l.cv || CURVE_FLAT)],
          onChange: (v) => ((l.cv = [...v]), update()),
          onDone: () => history.record(),
          onReset: () => ((l.cv = null), update(), buildSidebar(), history.record()),
        }),
      ];

      const style = isText(l) ? [] : [slider(l, 'sk', tl('sk'), 0, 100, 1, '%', 0), inkPicker(tl('skc'), l.skc, (v) => ((l.skc = v), update()))].map((e) => ((e.dataset.with = tl('sk')), e));
      const shade = [slider(l, 'sop', tl('sop'), 0, 100, 1, '%', 0), inkPicker(tl('sc'), l.sc, (v) => ((l.sc = v), update())), slider(l, 'sdist', tl('sdist'), 0, 100, 1, '%', 12), slider(l, 'sang', tl('sang'), 0, 360, 1, '°', 45), slider(l, 'sblu', tl('sblu'), 0, 100, 1, '%', 20)];
      shade.forEach((e) => (e.dataset.with = tl('sop')));
      style.push(...shade, hint(tl('styleHint')));

      const cropped = cropping || CROPS.some((k) => l[k] > 0);
      const mask = [createToggleSwitch({ label: tl('crop'), value: cropped, onChange: (v) => ((cropping = v), v || Object.assign(l, zeros(CROPS)), v && stage.classList.add('ph-live'), update(), buildSidebar()) }).el];
      if (cropped) mask.push(...CROPS.map((k) => { const e = num(k, tl(k), 0, 90); e.dataset.with = tl('crop'); return e; }));
      if (!isPiece(l)) mask.push(createToggleSwitch({ label: tl('cut'), value: l.cut > 0, onChange: (v) => ((l.cut = v ? 35 : 0), update(), buildSidebar()) }).el);
      if (!isPiece(l)) {
        mask.push(createToggleSwitch({ label: tl('key'), value: !!l.kc, onChange: (v) => ((l.kc = v ? wallColor(l) : ''), update(), buildSidebar(), history.record()) }).el);
        if (l.kc) {
          const c = document.createElement('input');
          c.type = 'color';
          c.className = 'ph-any is-on';
          c.value = l.kc;
          c.setAttribute('aria-label', tl('keyColor'));
          c.addEventListener('input', () => ((l.kc = c.value), update()));
          c.addEventListener('change', () => history.record());
          mask.push(named(tl('keyColor'), div('control ph-swatches', labelOf(tl('keyColor')), div('ph-swatch-row', c))), slider(l, 'kt', tl('keyTol'), 0, 100, 1, '%', 30), slider(l, 'ks', tl('keySoft'), 0, 100, 1, '%', 25));
        }
      }
      if (l.cut > 0) mask.push(slider(l, 'cut', tl('cutTol'), 5, 100, 5, '%', 35));
      if (!isPiece(l)) mask.push(createToggleSwitch({ label: tl('shape'), value: l.shape > 0, onChange: (v) => ((l.shape = v ? 1 : 0), update(), buildSidebar()) }).el);
      if (l.shape > 0) mask.push(createStepper({ label: tl('shapeN'), min: 1, max: Math.max(1, eng.iconCount()), step: 1, value: Math.min(l.shape, Math.max(1, eng.iconCount())), onChange: (v) => ((l.shape = v), update()) }).el);
      if (sel > 0) mask.push(createToggleSwitch({ label: tl('clip'), value: l.clip, onChange: () => setClip(l) }).el);
      if (l.mk) mask.push(createButton({ label: tl('dropMask'), onClick: () => ((l.mk = ''), update(), buildSidebar(), history.record()) }).el);
      else if (eng.hasPaint()) mask.push(createButton({ label: tl('areaCut'), onClick: () => useArea('cut') }).el);
      else mask.push(hint(tl('maskHint')), createButton({ label: tl('markNow'), onClick: () => (phone.matches && (tab = 'brush'), useTool('lasso')) }).el);
      return { main, place, warp, light, curve, style, mask };
    }
    // quanto da camada é escuro, médio e claro, já com a luz mexida
    let histo = null;
    let histoT = 0;
    function paintHisto() {
      histoT = 0;
      const l = histo?.l;
      if (!l || !histo.cv.isConnected || !histo.cv.getClientRects().length || eng.isRecording()) return;
      const a = eng.media(l.src)?.aspect || 1;
      const img = eng.mini(96, Math.max(16, Math.min(200, Math.round(96 / a))), { stack: [], layers: [{ ...l, x: 0, y: 0, rot: 0, zoom: 100, sx: 100, sy: 100, ...zeros(CROPS), ...zeros(WARPS), on: true, op: 100, blend: 0, clip: false, mk: '', sop: 0, a: null }] });
      if (img) drawHistogram(histo.cv, img);
    }
    const histoSoon = () => histo && (histoT ||= setTimeout(paintHisto, 140));
    function histogram(l) {
      const cv = document.createElement('canvas');
      cv.className = 'ph-histo';
      cv.width = 512;
      cv.height = 120;
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', tl('histo'));
      cv.title = tl('histo');
      histo = { cv, l };
      histoSoon();
      return cv;
    }
    const filterOf = (k) => ({ ...zeros(LIGHT.map(([q]) => q)), tint: 0, neg: false, ...k.v, cv: k.cv ? [...k.cv] : null });
    function lookTiles(l) {
      const now = (k) => Object.entries(filterOf(k)).every(([q, v]) => JSON.stringify(l[q] ?? null) === JSON.stringify(v));
      const grid = div('ph-grid ph-grid-s ph-looks', ...LOOKS.map((k) =>
        tileButton({
          label: nm(k.n), cls: 'ph-mini', on: now(k),
          canvas: thumbCanvas('look:' + k.id + l.src + l.auto, 96, 96, () => ({ stack: [], layers: [{ ...newLayer(l.src), auto: l.auto, ...filterOf(k) }] })),
          onClick: () => (Object.assign(l, now(k) ? filterOf({ v: {} }) : filterOf(k)), touched(), buildSidebar(), history.record()),
        })
      ));
      return named(tl('looks'), div('control', labelOf(tl('looks')), grid, hint(tl('looksHint'))));
    }
    // a cor do pano: a mais viva e mais comum nas beiradas da imagem
    function wallColor(l) {
      const m = eng.media(l.src);
      const img = m && eng.mini(48, Math.max(8, Math.round(48 / m.aspect)), { stack: [], layers: [newLayer(l.src, { auto: false })] });
      if (!img) return '#00b140';
      const { width: w, height: h, data: d } = img;
      const bins = new Map();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (x > 5 && x < w - 6 && y > 4) continue; // o chão costuma ter outra cor
          const o = (y * w + x) * 4;
          const [r, g, b] = [d[o], d[o + 1], d[o + 2]];
          const live = Math.max(r, g, b) - Math.min(r, g, b);
          const k = `${r >> 5},${g >> 5},${b >> 5}`;
          const v = bins.get(k) || [0, 0, 0, 0, 0];
          bins.set(k, [v[0] + r, v[1] + g, v[2] + b, v[3] + 1, v[4] + 0.15 + live / 255]);
        }
      const top = [...bins.values()].sort((a, b) => b[4] - a[4])[0];
      return '#' + top.slice(0, 3).map((v) => Math.round(v / top[3]).toString(16).padStart(2, '0')).join('');
    }
    const curveWords = () => ({ names: ['c_all', 'c_r', 'c_g', 'c_b'].map(tl), points: [0, 1, 2, 3, 4].map((i) => tl('cp' + i)), resetName: tl('curveReset') });
    // encosta a camada num lado da folha, girada ou não
    function alignTo(k) {
        const l = S.layers[sel];
        const f = boxOf();
        if (!f || l.lock) return;
        const a = (f.rot * Math.PI) / 180;
        const hw = (Math.abs(f.w * Math.cos(a)) + Math.abs(f.h * Math.sin(a))) / 2 / shownRatio;
        const hh = (Math.abs(f.w * Math.sin(a)) + Math.abs(f.h * Math.cos(a))) / 2;
        const to = [[hw, null], [0.5, null], [1 - hw, null], [null, hh], [null, 0.5], [null, 1 - hh]][k];
        setBox({ ...f, cx: to[0] ?? f.cx, cy: to[1] ?? f.cy }, 'move');
        buildSidebar();
        history.record();
    }
    function alignRow() {
      const row = div('control ph-align', labelOf(tl('align')), div('ph-acts', ...[0, 1, 2, 3, 4, 5].map((k) => iconBtn('al' + k, tl('al' + k), () => alignTo(k)))));
      return row;
    }
    function layerPanes() {
      const l = S.layers[sel];
      const o = layerParts();
      const kind = isText(l) ? 'sText' : isDraw(l) ? 'sDraw' : isPiece(l) ? 'sForm' : 'sPhoto';
      const part = (icon, title, els, id, closed) => {
        const el = sec(title, els, id, closed);
        const i = document.createElement('i');
        i.className = 'ph-sec-icon';
        i.innerHTML = icon;
        el.querySelector('.control-section-title').before(i);
        return el;
      };
      const first = { sText: ICON.text, sDraw: ICON.t_draw, sForm: ICON.form, sPhoto: ICON.photo }[kind];
      return [
        part(first, tl(kind), o.main, 'ph-main'),
        part(SEC_ICON.place, tl('sPlace'), o.place, 'ph-spot', true),
        part(GROUP_ICON.bend, tl('sWarp'), o.warp, 'ph-warp', true),
        part(GROUP_ICON.light, tl('sLight'), o.light, 'ph-adjust', true),
        part(SEC_ICON.curve, tl('sCurve'), o.curve, 'ph-curves', true),
        part(SEC_ICON.mask, tl('sMask'), o.mask, 'ph-mask', true),
        part(SEC_ICON.style, tl('sStyle'), o.style, 'ph-style', true),
      ];
    }
    const inkEls = () => [
      inkPicker(tl('penInk'), S.pen.ink, (v) => ((S.pen.ink = v), (S.pen.e = false), inkPicked(), update())),
      slider(S.pen, 'w', tl('pen'), 0.2, 60, 0.1, '%', 3, () => {}),
      slider(S.pen, 'o', tl('penO'), 1, 100, 1, '%', 100, () => {}),
      slider(S.pen, 's', tl('penS'), 0, 100, 1, '%', 0, () => {}),
    ];
    // as opções da ferramenta que está na mão
    function toolEls() {
      const tool = [];
      const line = (text) => tool.push(hint(tl(text)));
      if (S.drag === 'draw') {
        tool.push(
          ...inkEls(),
          toggle(S.pen, 'e', tl('penE'), false, () => {})
        );
        line('drawHint');
      }
      if (HAND_TOOLS.includes(S.drag)) return hands.els();
      if (painting()) tool.push(slider(S, 'brush', tl('brush'), 1, 60, 1, '%', 22, () => {}));
      if (S.drag === 'wand') tool.push(slider(S, 'tol', tl('tol'), 0, 100, 1, '%', 18, () => {}), toggle(S, 'near', tl('near'), false, () => {}));
      if (AREA.includes(S.drag)) {
        if (!painting()) tool.push(createSegmented({ label: tl('how'), options: ['new', 'add', 'sub'].map((v) => ({ value: v, label: tl('how_' + v) })), value: S.how, onChange: (v) => (S.how = v) }).el);
        line(S.drag === 'wand' ? 'wandHint' : painting() ? 'paintHint' : 'areaHint');
        if (canPerson()) tool.push(createButton({ label: tl('personMark'), onClick: () => person('mark') }).el);
        tool.push(...areaEls());
      }
      const word = { hand: 'handHint', pick: 'pickHint', center: 'centerHint' }[S.drag];
      if (S.drag === 'center' && openFx?.c) tool.push(hint(tl('centerOwn').replace('{n}', nm(FX[openFx.id].n))));
      else if (word) line(word);
      return tool;
    }
    // o que dá pra fazer com o que está marcado
    const areaEls = () =>
      eng.hasPaint()
        ? [
            createButton({ label: tl('areaFx'), variant: 'primary', onClick: () => useArea('fx') }).el,
            createButton({ label: tl('areaCut'), onClick: () => useArea('cut') }).el,
            createButton({ label: tl('areaOut'), onClick: () => useArea('out') }).el,
            createButton({ label: tl('areaCopy'), onClick: () => useArea('copy') }).el,
            div('ob-dock-row', createButton({ label: tl('flipArea'), onClick: () => (eng.markFlip(), buildSidebar(), history.record()) }).el, createButton({ label: tl('clearArea'), onClick: () => (eng.setPaint(''), buildSidebar(), history.record()) }).el),
          ]
        : [];
    // no celular: a mesma camada, em duas ferramentas
    function photoSection() {
      const l = S.layers[sel];
      const o = layerParts();
      const mix = [isBase(l) ? null : blendPick(l), slider(l, 'op', tl('op'), 0, 100, 1, '%', 100)].filter(Boolean);
      return [div('ph-stack', ...o.main, ...mix), sec(tl('sPlace'), [...o.place, ...o.warp, ...o.mask, ...o.style], 'ph-spot'), sec(tl('sLight'), [...o.light, ...o.curve], 'ph-adjust')];
    }

    function posterSection() {
      const grid = div('ph-grid ph-posters');
      grid.style.setProperty('--tile', String(Math.max(0.5, Math.min(2, shownRatio))));
      POSTERS.forEach((p) => {
        const asp = Math.max(0.5, Math.min(2, shownRatio));
        const cv = thumbCanvas(`poster:${p.id}:${S.poster.colors}`, 160, Math.round(160 / asp), () => {
          const m = makePoster(p, { asp });
          return { stack: m.stack, layers: m.layers, center: m.center, unit: 0.4, ...(m.pattern ? { palette: { bg: m.pattern.background, colors: m.pattern.colors.map((c) => c.color) } } : {}) };
        });
        const el = tileButton({ label: nm(p.n), canvas: cv, on: S.poster.id === p.id, onClick: () => usePoster(makePoster(p)) });
        posterTiles.push({ id: p.id, el });
        grid.appendChild(el);
      });
      return sec(tl('posters'), phone.matches ? [grid, toggle(S.poster, 'colors', tl('posterColors'), true)] : [toggle(S.poster, 'colors', tl('posterColors'), true), grid, hint(tl('postersHint'))], 'ph-posters');
    }

    let styleOnly = ''; // a categoria aberta
    function styleSection() {
      const grid = div('ph-grid');
      const chips = div('ph-cats ph-style-cats');
      const homeOf = (id) => STYLE_GROUPS.find((g) => g[3].split(' ').includes(id))?.[0];
      styleOnly = styleOnly || homeOf(S.style) || STYLE_GROUPS[0][0];
      const filter = () => {
        for (const x of styleTiles) x.el.hidden = homeOf(x.id) !== styleOnly;
        for (const c of chips.children) {
          c.classList.toggle('is-on', c.dataset.look === styleOnly);
          c.setAttribute('aria-pressed', String(c.dataset.look === styleOnly));
        }
      };
      for (const [g, ...name] of STYLE_GROUPS) {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = 'ph-cat';
        c.dataset.look = g;
        c.append(div('', nm(name)));
        c.addEventListener('click', () => ((styleOnly = g), filter()));
        chips.append(c);
      }
      styleTiles = STYLES.map((st) => {
        const cv = thumbCanvas('style:' + st.id, 132, 132, () => ({ stack: st.stack(), layers: baseLayers(st.over), unit: 0.34 }));
        const el = tileButton({ label: nm(st.n), canvas: cv, on: S.style === st.id, onClick: () => useStyle(st) });
        grid.appendChild(el);
        return { id: st.id, el };
      });
      filter();
      // uma fileira só: as imagens começam logo embaixo. A escolhida fica à vista
      const row = div('ph-style-row', chips);
      rowScroll(row);
      requestAnimationFrame(() => {
        const on = chips.querySelector('.is-on');
        if (on && chips.scrollWidth > chips.clientWidth) chips.scrollLeft = on.offsetLeft - chips.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2;
      });
      return sec(tl('styles'), [row, grid], 'ph-styles');
    }

    // ---- efeitos ----
    function param(fx, i) {
      const p = FX[fx.id].p[i];
      if (!visible(fx, p)) return null;
      const label = nm(p.n);
      // muda o que aparece? então refaz a lista
      const shapesUi = !!FX[fx.id].show && (p.t === 's' || p.k === 'dot' || p.t === 't');
      const lateUi = !!(FX[fx.id].parts || FX[fx.id].show) && !shapesUi; // no arrasto, a lista só se refaz ao soltar
      const set = (v) => {
        const before = shapesUi || lateUi ? FX[fx.id].p.map((q) => visible(fx, q)).join() : '';
        fx.v[i] = v;
        // ajuste que só existe em movimento: liga a animação em vez de ficar sem resposta
        if (!S.motion && needsMotion(fx, p)) (S.motion = true), whenLoose();
        touched();
        if ((shapesUi || lateUi) && before !== FX[fx.id].p.map((q) => visible(fx, q)).join()) shapesUi ? buildSidebar() : whenLoose();
      };
      if (p.k === 'pat') return patternPicker(fx, i);
      const look = knobLook(fx.id, p);
      if (look === 'dial') return createDial({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], def: p.def, onChange: set }).el;
      if (look === 'order') return orderPick(fx, i, set);
      if (look === 'icon') return iconPick(fx, i, set) || createStepper({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], onChange: set }).el;
      if (look === 'tones') {
        const tones = tonesOf(fx);
        return tileRow({ label, value: fx.v[i], items: p.opts.map((o, k) => ({ word: nm(o), paint: (b) => (b.style.background = tones[k % tones.length]) })), onChange: set });
      }
      if (p.t === 'r') {
        const s = createSlider({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], def: p.def, soft: p.unit !== '°', formatValue: (v) => `${v}${p.unit}`, onChange: set }).el;
        if (look === 'hue') s.classList.add('rs-tint', 'rs-hue');
        return s;
      }
      if (p.t === 'n' && p.max - p.min > 30) return createSlider({ label, min: p.min, max: p.max, step: 1, value: fx.v[i], def: p.def, soft: true, onChange: set }).el;
      if (p.t === 'n') return createStepper({ label, min: p.min, max: p.max, step: p.step, value: fx.v[i], onChange: set }).el;
      if (p.t === 't') return switchRow(fx.v[i] === 1, label, (v) => flip(fx, p, v));
      if (p.t === 'd') return createButton({ label, onClick: () => set(1 + Math.floor(Math.random() * 98)) }).el;
      const options = p.opts.map((o, k) => ({ value: String(k), label: nm(o) }));
      return (options.length <= 5 ? createSegmented : makeSelect)({ label, options, value: String(fx.v[i]), onChange: (v) => set(+v) }).el;
    }
    /** Liga ou desliga uma parte do efeito, guardando o valor de antes. */
    function flip(fx, p, on) {
      turnKnob(fx, p, on);
      touched();
      buildSidebar();
      history.record();
    }
    const tonesOf = (fx) => swapRamp(toneRamp(themeHex(), palette().bg), fx.v[paramIndex(fx.id, 'order')] ?? 1);
    /** A ordem das cores do tema, com a cara que ela tem agora. */
    function orderPick(fx, i, set) {
      const p = FX[fx.id].p[i];
      const mid = document.createElement('button');
      mid.type = 'button';
      mid.className = 'fx-now';
      mid.setAttribute('aria-label', `${nm(p.n)}: ${tl('shuffle')}`);
      const paint = () => mid.replaceChildren(swatchStrip(tonesOf(fx)));
      const go = (v) => (set(((v - p.min + (p.max - p.min + 1)) % (p.max - p.min + 1)) + p.min), paint());
      mid.addEventListener('click', () => go(p.min + Math.floor(Math.random() * (p.max - p.min + 1))));
      paint();
      return stepPick({ label: nm(p.n), prev: tl('pkPrev'), next: tl('pkNext'), middle: mid, onStep: (d) => go(fx.v[i] + d) });
    }
    /** Qual das formas ligadas: escolhe vendo o desenho, não o número. */
    function iconPick(fx, i, set) {
      const p = FX[fx.id].p[i];
      const sheet = eng.iconSheet();
      if (!sheet?.n) return null;
      const size = sheet.cv.width / 4;
      const items = Array.from({ length: sheet.n }, (_, k) => ({
        word: String(k + 1),
        paint: (b) => {
          const c = document.createElement('canvas');
          c.width = c.height = 44;
          const x = c.getContext('2d');
          x.drawImage(sheet.cv, (k % 4) * size, ((k / 4) | 0) * size, size, size, 0, 0, 44, 44);
          x.globalCompositeOperation = 'source-in';
          x.fillStyle = '#f1eec0';
          x.fillRect(0, 0, 44, 44);
          b.append(c);
        },
      }));
      return tileRow({ label: nm(p.n), items, value: (fx.v[i] - 1) % sheet.n, onChange: (k) => set(k + 1) });
    }
    /** Dois controles que são um só: um lugar na imagem, ou um começo e um fim. */
    function pairRow(fx, k, [kind, k2, name, way]) {
      const [i, j] = [paramIndex(fx.id, k), paramIndex(fx.id, k2)];
      const [a, b] = [FX[fx.id].p[i], FX[fx.id].p[j]];
      const one = (p, n) => ({ label: nm(p.n), min: p.min, max: p.max, step: p.step, value: fx.v[n], def: p.def, unit: p.unit || '' });
      const set = (x, y) => ((fx.v[i] = x), (fx.v[j] = y), touched());
      return kind === 'pad'
        ? createPad({ label: nm(name), x: one(a, i), y: one(b, j), ...way, onChange: set }).el
        : createSpan({ label: nm(name), from: one(a, i), to: one(b, j), min: a.min, max: a.max, step: a.step, unit: a.unit || '', onChange: set }).el;
    }
    /** As linhas de um grupo de controles, na ordem de quem trabalha. */
    function rowsFor(fx, keys, heads = false) {
      const two = pairs(fx.id);
      const home = parents(fx.id);
      const out = [];
      let side = '';
      for (const k of workOrder(fx.id, keys)) {
        const i = paramIndex(fx.id, k);
        const p = FX[fx.id].p[i];
        if (!visible(fx, p)) continue;
        const both = two[k] && keys.includes(two[k][1]) && !(fx.q?.[k] || fx.q?.[two[k][1]] || fx.a?.[k] || fx.a?.[two[k][1]] || timeOpen);
        const lead = Object.keys(two).find((x) => two[x]?.[1] === k);
        if (two[k] === null && lead && keys.includes(lead) && !(fx.q?.[k] || fx.q?.[lead] || fx.a?.[k] || fx.a?.[lead] || timeOpen)) continue;
        const el = both ? pairRow(fx, k, two[k]) : paramRow(fx, i);
        if (!el) continue;
        if (home[k] && keys.includes(home[k])) el.classList.add('is-kid');
        else if (heads && !phone.matches && ['color', 'move'].includes(sideOf(p)) && side !== sideOf(p)) {
          side = sideOf(p);
          const t = div('fx-head');
          t.textContent = tl(side === 'color' ? 'fxHeadColor' : 'fxHeadMove');
          out.push(t);
        }
        // parado, este ajuste não muda a imagem: a chave que liga fica junto dele
        if (!S.motion && !timeOpen && sideOf(p) === 'move' && !out.some((x) => x.classList.contains('fx-still'))) {
          const on = createToggleSwitch({ label: tl('move_'), value: false, onChange: () => ((S.motion = true), (held = timeHeld = false), update(), buildSidebar(), history.record()) }).el;
          on.classList.add('fx-still');
          Object.assign(on.querySelector('.control-label').dataset, { own: '', why: tl('stillWhy') });
          out.push(on);
        }
        out.push(el);
        if (p.k === 'mod' && fx.v[i] === 5) out.push(textInput(tl('hidden'), S.hidden, 24, 0, (v) => ((S.hidden = v), touched())));
      }
      return out;
    }
    let dotLevel = 0;
    function patternPicker(fx, i) {
      const cur = fx.v[i];
      const wrap = div('control ph-patterns', labelOf(tl('pattern')));
      const now = thumbCanvas('pat:' + PATTERNS[cur][0], 96, 72, () => ({ layers: baseLayers(), unit: 0.5, stack: [makeFx('dither', { pat: cur, angle: angleFor(cur), dot: 2, size: 16, color: 1, order: 3, flat: 0 })] }));
      const pickOne = document.createElement('button');
      pickOne.type = 'button';
      pickOne.className = 'ph-pattern-now';
      pickOne.setAttribute('aria-expanded', String(morePats));
      const word = document.createElement('small');
      word.textContent = tl(morePats ? 'less' : 'more');
      pickOne.append(now, div('', nm(PATTERNS[cur].slice(1, 3)), word));
      pickOne.addEventListener('click', () => ((morePats = !morePats), buildSidebar()));
      wrap.appendChild(pickOne);
      for (const [g, ...name] of morePats || phone.matches ? PATTERN_GROUPS : []) {
        wrap.appendChild(hint(nm(name)));
        const grid = div('ph-grid ph-grid-s');
        PATTERNS.forEach(([id, pt, en, group], k) => {
          if (group !== g) return;
          const cv = thumbCanvas('pat:' + id, 96, 72, () => ({ layers: baseLayers(), unit: 0.5, stack: [makeFx('dither', { pat: k, angle: angleFor(k), dot: 2, size: 16, color: 1, order: 3, flat: 0 })] }));
          grid.appendChild(
            tileButton({
              label: nm([pt, en]), canvas: cv, on: k === cur, cls: 'ph-mini',
              onClick: () => {
                // quem não mexeu no ângulo ganha o do padrão novo
                const an = paramIndex('dither', 'angle');
                if (fx.v[an] === angleFor(cur)) fx.v[an] = angleFor(k);
                fx.v[i] = k;
                touched();
                buildSidebar();
              },
            })
          );
        });
        wrap.appendChild(grid);
      }
      if (cur === P.own) {
        const board = dotBoard({ value: S.dots, level: () => dotLevel, label: tl('ownDots'), onChange: (v) => ((S.dots = v), touched()), onDone: () => history.record() });
        wrap.append(
          createSegmented({ label: tl('ownLevel'), options: Array.from({ length: 8 }, (_, k) => ({ value: String(k), label: String(k + 1) })), value: String(dotLevel), onChange: (v) => (dotLevel = +v) }).el,
          board,
          hint(tl('ownDotsHint')),
          makeSelect({ label: tl('ownFrom'), options: [{ value: '', label: tl('fmPick') }, ...DOT_IDEAS.map((_, k) => ({ value: String(k), label: tl('dots_' + k) }))], value: '', onChange: (v) => v && ((S.dots = DOT_IDEAS[+v]()), touched(), buildSidebar(), history.record()) }).el
        );
      }
      if (cur === P.letters) wrap.appendChild(textInput(tl('letters'), S.letters, 16, 0, (v) => ((S.letters = v), touched())));
      return wrap;
    }
    function moveFx(from, to) {
      if (to < 0 || to >= S.stack.length || from === to) return;
      if (branched(rowOf(S.stack, S.layers))) return showToast(tl('ndMove'), { duration: 4500 });
      const [f] = S.stack.splice(from, 1);
      S.stack.splice(to, 0, f);
      touched();
      history.record();
    }
    // arrastar pela alça, ou setas do teclado; drop(lugar novo), step(-1 ou 1)
    function sortable(grip, card, drop, step) {
      grip.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        step(d);
      });
      grip.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        const list = card.parentElement;
        const was = [...list.children].indexOf(card);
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
          if (to !== was && to >= 0) drop(to);
        };
        grip.addEventListener('pointermove', go);
        // soltar o dedo sempre solta a captura
        grip.addEventListener('lostpointercapture', end);
      });
    }
    // refaz o painel quando o dedo, o mouse ou a tecla soltar
    let looseT = 0;
    function whenLoose() {
      clearTimeout(looseT);
      const go = () => here() && buildSidebar();
      if (root.querySelector('.control-slider:active, [role=slider]:active, input[type=range]:active')) addEventListener('pointerup', () => setTimeout(go, 30), { once: true });
      else looseT = setTimeout(go, 350);
    }
    // efeito grande: os controles moram em partes que abrem e fecham
    const partAt = new Map(); // no celular, a parte à vista
    const nowPart = (fx) => partAt.get(fx.id) || 0;
    const onFinish = (fx) => phone.matches && !FX[fx.id].parts && nowPart(fx) === 1 && FX[fx.id].p.some((p) => p.fin);
    const changedIn = (fx, keys) => {
      const d = makeFx(fx.id).v;
      return keys.filter((k) => k !== 'seed' && ((i) => fx.v[i] !== d[i] || fx.q?.[k])(paramIndex(fx.id, k))).length;
    };
    function startPick(fx) {
      const def = FX[fx.id];
      const keep = ['seed', ...(def.keep || [])];
      const vals = def.starts.map(([, , over]) => makeFx(fx.id, { ...over, ...Object.fromEntries(keep.map((k) => [k, fx.v[paramIndex(fx.id, k)]])) }).v);
      const at = vals.findIndex((v) => v.join() === fx.v.join());
      return makeSelect({
        arrows: true,
        label: nm(def.startsName || [tl('ptStart'), tl('ptStart')]),
        options: [...(at < 0 ? [{ value: '-1', label: tl('ptMine') }] : []), ...def.starts.map((x, i) => ({ value: String(i), label: nm(x) }))],
        value: String(at),
        onChange: (v) => {
          if (+v < 0) return;
          fx.v = [...vals[+v]];
          delete fx.z;
          touched();
          buildSidebar();
          history.record();
        },
      }).el;
    }
    // as tintas que a imagem está usando: tocar escolhe qual ajustar, e o quadrado grande troca a cor dela
    function inkRow(fx) {
      const at = (k) => paramIndex(fx.id, k);
      const wrap = div('control ph-swatches ph-inks', labelOf(tl('inksOf')));
      const row = div('ph-swatch-row');
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', tl('inksOf'));
      const any = document.createElement('input');
      any.type = 'color';
      any.className = 'ph-ink-color';
      const line = document.createElement('label');
      line.className = 'ph-ink-edit';
      const said = document.createElement('span');
      said.className = 'control-label';
      line.append(said, any);
      let was = '';
      const pairs = () => eng?.inksNow?.(fx) || null;
      const paint = () => {
        const list = pairs();
        const key = JSON.stringify(list) + fx.v[at('who')];
        if (key === was) return;
        was = key;
        if (!list) return;
        const who = Math.min(fx.v[at('who')], list.length - 1);
        row.replaceChildren(...list.map(([, color], i) => {
          const b = document.createElement('button');
          const name = i ? `${tl('inkN')} ${i}` : tl('inkPaper');
          b.type = 'button';
          b.className = 'ph-swatch' + (i ? '' : ' is-paper');
          b.style.background = color;
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', String(i === who));
          b.setAttribute('aria-label', `${name} ${color}`);
          b.title = name;
          b.addEventListener('click', () => ((fx.v[at('who')] = i), touched(), buildSidebar()));
          return b;
        }));
        said.textContent = who ? `${tl('inkColor')} ${who}` : tl('inkPaperColor');
        any.setAttribute('aria-label', said.textContent);
        if (document.activeElement !== any) any.value = list[who][1];
      };
      any.addEventListener('input', () => {
        const list = (pairs() || []).map((x) => [...x]);
        const who = Math.min(fx.v[at('who')], list.length - 1);
        if (!list[who]) return;
        list[who][1] = any.value;
        fx.ik = list;
        fx.v[at('src')] = 2;
        // a cor escolhida pro papel vale mais que o papel pronto
        if (!who) fx.v[at('sheet')] = 0;
        touched();
        requestAnimationFrame(paint);
      });
      any.addEventListener('change', () => (any.blur(), buildSidebar(), history.record()));
      wrap.append(row, line);
      paint();
      // vídeo e imagem nova trocam as tintas sem ninguém mexer no painel
      const watch = setInterval(() => (wrap.isConnected ? paint() : clearInterval(watch)), 300);
      return wrap;
    }
    function partEls(fx, keys) {
      const back = createButton({
        label: tl('ptBack'),
        onClick: () => {
          const d = makeFx(fx.id).v;
          fx.q = { ...fx.q };
          fx.v = fx.v.map((v, i) => (keys.includes(FX[fx.id].p[i].k) ? d[i] : v));
          if (keys.includes('count')) delete fx.ik;
          keys.forEach((k) => (delete fx.q[k], delete fx.z?.[k]));
          touched();
          buildSidebar();
          history.record();
        },
      }).el;
      back.classList.add('fx-reset');
      return [...(FX[fx.id].plates && keys.includes('count') ? [inkRow(fx)] : []), ...rowsFor(fx, keys), ...(changedIn(fx, keys) || (fx.ik && keys.includes('count')) || phone.matches ? [back] : [])];
    }
    // ---- modular: o controle que se mexe sozinho ou muda pela imagem ----
    let modOpen = ''; // o controle com as opções abertas
    function setMod(fx, k, change) {
      const q = [...(fx.q?.[k] || [0, 60, 1])];
      change(q);
      fx.q = { ...fx.q, [k]: q };
      touched();
    }
    function modControls(fx, p) {
      const q = fx.q?.[p.k];
      const way = wayOf(q);
      const els = [
        makeSelect({
          label: tl('modWay'),
          options: [{ value: '', label: tl('modOff') }, ...MOD_WAYS.map((w, i) => ({ value: String(i), label: nm(w.n), id: w.id }))].filter((o) => !MOD_WAYS[o.value]?.old),
          value: q ? String(q[0]) : '',
          onChange: (v) => {
            if (v === '') {
              fx.q = { ...fx.q };
              delete fx.q[p.k];
              touched();
            } else setMod(fx, p.k, (x) => (x[0] = +v));
            held = false;
            update();
            buildSidebar();
            history.record();
          },
        }).el,
      ];
      if (q) els.push(createSlider({ label: tl('modAmt'), min: -200, max: 200, step: 1, value: q[1], def: 60, formatValue: (v) => `${v}%`, onChange: (v) => setMod(fx, p.k, (x) => (x[1] = v)) }).el);
      if (way?.g === 'time') els.push(createStepper({ label: tl('modSpeed'), min: 1, max: 12, step: 1, value: q[2], onChange: (v) => setMod(fx, p.k, (x) => (x[2] = v)) }).el);
      if (way?.g === 'sound' && !ear) els.push(hint(tl('modSound')));
      return els;
    }
    // no celular os controles vêm um por vez: aqui se escolhe qual modular
    function modBox(fx) {
      const list = FX[fx.id].p.filter((p) => canMod(p) && visible(fx, p));
      if (!list.length) return null;
      const p = list.find((x) => x.k === pick.mod) || list.find((x) => fx.q?.[x.k]) || list[0];
      return div('pp-box', makeSelect({ label: tl('modulate'), options: list.map((x) => ({ value: x.k, label: nm(x.n) })), value: p.k, onChange: (v) => ((pick.mod = v), buildSidebar()) }).el, ...modControls(fx, p));
    }
    function paramRow(fx, i) {
      const p = FX[fx.id].p[i];
      const two = isTwoWay(p);
      const can = offOf(fx.id, p) !== null;
      // desligado: uma linha só, com a chave na frente do nome
      if (can && isOff(fx, p) && (!two || muted(fx, p)) && visible(fx, p)) return switchRow(false, nm(p.n), () => flip(fx, p, true));
      const el = param(fx, i);
      if (!el || !canMod(p) || ['order', 'icon'].includes(knobLook(fx.id, p)) || (phone.matches && !can)) return el;
      const sw = can && !(two && isOff(fx, p)) ? switchPill(true, nm(p.n), () => flip(fx, p, false)) : null;
      if (phone.matches) return sw ? div('ph-param has-sw is-solo', el, sw) : el;
      const id = `${S.stack.indexOf(fx)}:${p.k}`;
      const on = !!fx.q?.[p.k];
      const open = modOpen === id;
      const b = iconBtn('wave', `${tl('modulate')}: ${nm(p.n)}`, () => ((modOpen = open ? '' : id), buildSidebar()), 'ph-mod' + (on ? ' is-on' : ''));
      b.setAttribute('aria-expanded', String(open));
      const mark = timeOpen ? iconBtn('key', `${tl('tlKey')}: ${nm(p.n)}`, () => time.addTrack(fx, p.k), 'ph-mod ph-keybtn' + (time.keyed(fx, p.k) ? ' is-on' : '')) : null;
      const row = div('ph-param' + (open ? ' is-open' : '') + (mark ? ' has-key' : '') + (sw ? ' has-sw' : ''), el, ...[mark].filter(Boolean), b, ...[sw].filter(Boolean));
      return open ? div('ph-param-box', row, div('ph-mod-body', ...modControls(fx, p))) : row;
    }
    // um grupo que abre e fecha dentro do efeito, com o resumo do que está valendo
    const opened = new Set(EFFECTS.filter((e) => e.parts).map((e) => `part:${e.id}:${e.parts[0][1]}`));
    function fold(id, title, word, els, sw = null) {
      const open = opened.has(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ph-fold';
      b.setAttribute('aria-expanded', String(open));
      const small = document.createElement('small');
      small.textContent = word;
      b.append(title, small);
      b.addEventListener('click', () => (open ? opened.delete(id) : opened.add(id), buildSidebar()));
      return div('ph-fold-box' + (open ? ' is-open' : '') + (sw ? ' has-sw' : ''), b, ...[sw].filter(Boolean), ...(open ? [div('ph-fold-body', ...els)] : []));
    }
    // a imagem toda ou uma camada: vem antes dos ajustes do efeito
    const fxTarget = (fx) =>
      makeSelect({
        label: tl('fxLayer'),
        options: [{ value: '', label: tl('fxAll') }, ...ordered().filter((l) => l !== 'fx').map((l) => ({ value: String(S.layers.indexOf(l)), label: nameOf(l) }))],
        value: String(fx.l ? S.layers.findIndex((l) => l.id === fx.l) : ''),
        onChange: (v) => {
          if (v === '') delete fx.l;
          else fx.l = S.layers[+v].id ||= freshId();
          touched();
          buildSidebar();
          history.record();
        },
      }).el;
    function maskControls(fx) {
      const k = (fx.k ||= newMask(fx.w));
      const bar = (i, label, max = 100, unit = '%', def = newMask(fx.w)[i]) => createSlider({ label, min: 0, max, step: 1, value: k[i], def, formatValue: (v) => `${v}${unit}`, onChange: (v) => ((k[i] = v), touched()) }).el;
      const els = [
        makeSelect({
          label: tl('where'),
          options: WHERE.map((w, i) => ({ value: String(i), label: nm(w) })),
          value: String(fx.w),
          onChange: (v) => {
            if ([15, CELLS - 1].some((n) => +v > n !== fx.w > n)) fx.k = newMask(+v);
            fx.w = +v;
            touched();
            buildSidebar();
            history.record();
          },
        }).el,
      ];
      if (!fx.w) return els;
      if (fx.mk && (fx.w === PAINTED || fx.w === PAINTED + 1))
        els.push(
          hint(tl('fxbOwn')),
          div('ob-dock-row', createButton({ label: tl('fxbMore'), onClick: () => ((S.fxb = fx.id), (S.rub = false), phone.matches && (tab = 'brush'), useTool('fxbrush')) }).el, createButton({ label: tl('fxbDrop'), onClick: () => (delete fx.mk, touched(), buildSidebar(), history.record()) }).el)
        );
      if ((fx.w === PAINTED || fx.w === PAINTED + 1) && !fx.mk && !eng.hasPaint()) els.push(createButton({ label: tl('markNow'), onClick: () => (phone.matches && (tab = 'brush'), useTool('lasso')) }).el);
      if (fx.w === 18) {
        const c = document.createElement('input');
        c.type = 'color';
        c.className = 'ph-any is-on';
        c.value = k[4];
        c.setAttribute('aria-label', tl('mColor'));
        c.addEventListener('input', () => ((k[4] = c.value), touched()));
        els.push(div('control ph-swatches', labelOf(tl('mColor')), div('ph-swatch-row', c)));
      }
      if (fx.w === CELLS) els.push(bar(1, tl('cellPart')), bar(0, tl('cellFrom'), 99), bar(2, tl('cellSeed'), 360, ''));
      if (fx.w >= CELLS) els.push(createButton({ label: tl('gridShare'), onClick: shareCells }).el);
      if (fx.w > 15 && fx.w < CELLS) els.push(bar(1, tl(fx.w === 17 ? 'mSize' : fx.w === 18 ? 'mRange' : 'mPos')));
      if (fx.w === 16) els.push(bar(2, tl('mAng'), 360, '°'));
      if ((fx.w > 15 && fx.w < CELLS) || fx.w === PAINTED || fx.w === PAINTED + 1) els.push(bar(0, tl('mSoft')));
      els.push(switchRow(!!k[3], tl('mFlip'), (v) => ((k[3] = +v), touched(), buildSidebar(), history.record())));
      return els;
    }
    const pageAt = new Map(); // em que página cada efeito comprido está
    function centerEls(fx) {
      if (!hasCenter(fx.id)) return [];
      const own = switchRow(!!fx.c, tl('ownCenter'), (v) => {
        if (v) fx.c = [...S.center];
        else delete fx.c;
        touched();
        buildSidebar();
        history.record();
      });
      return fx.c ? [own, createButton({ label: tl('moveCenter'), onClick: () => (phone.matches && (tab = 'brush'), useTool('center')) }).el] : [own];
    }
    // a conta escrita pela pessoa: só vale quando dá pra entender
    function formulaEls(fx) {
      const now = fx.tx || FORMULA_DEFAULT;
      const bad = hint(tl('fmBad'));
      bad.classList.add('ph-bad');
      bad.hidden = true;
      const rows = ['fmX', 'fmY', 'fmL'].map((k, i) => {
        const el = textInput(tl(k), now[i], FORMULA_MAX, 0, (v) => {
          const ok = !!readFormula(v).glsl;
          el.querySelector('input').setAttribute('aria-invalid', String(!ok));
          bad.hidden = !el.parentElement.querySelector('[aria-invalid=true]');
          if (!ok) return;
          fx.tx = (fx.tx || FORMULA_DEFAULT).map((o, j) => (j === i ? v : o));
          touched();
        });
        el.querySelector('input').classList.add('ph-code');
        return el;
      });
      const idea = makeSelect({ label: tl('fmIdea'), options: [{ value: '', label: tl('fmPick') }, ...FORMULA_IDEAS.map(([n], i) => ({ value: String(i), label: nm(n) }))], value: '', onChange: (v) => v && ((fx.tx = [...FORMULA_IDEAS[+v][1]]), touched(), buildSidebar(), history.record()) }).el;
      return [idea, div('pp-box ph-formula', ...rows, bad, hint(tl('fmHint')))];
    }
    // filtro de cor de outro programa: vira uma tira de cores guardada como foto
    // a segunda foto de um efeito
    function picEls(fx) {
      const pick = filePick('image/*', async ([f]) => {
        try {
          const small = await showWhile(shrinkPhoto(f), previewWrap, 'dots');
          const { url, img } = await loadImageAsset(small);
          const id = await savePhoto(small).catch(() => Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join(''));
          if (!here()) return;
          blobs.set(id, small);
          eng.setMedia('photo:' + id, img);
          URL.revokeObjectURL(url);
          fx.lu = 'photo:' + id;
          fx.ln = f.name.slice(0, 40);
          touched();
          buildSidebar();
          history.record();
        } catch (err) {
          console.error(err);
          showToast(tl('badPhoto'), { kind: 'error' });
        }
      });
      return [pick, createButton({ label: fx.lu ? fx.ln || tl('picOther') : tl('picOpen'), variant: fx.lu ? undefined : 'primary', onClick: () => pick.click() }).el, ...(fx.lu ? [] : [hint(tl('picHint'))])];
    }
    // o arquivo da pessoa, ou um texto digitado, lido como números
    function dataEls(fx) {
      const pick = filePick('', async ([f]) => {
        try {
          if (f.size > 8e7) return showToast(tl('dataBig'), { kind: 'error', duration: 5000 });
          const got = await showWhile(readData(f), previewWrap, 'dots');
          const strip = dataCanvas(got);
          const blob = await new Promise((r) => strip.toBlob(r, 'image/png'));
          const id = await savePhoto(blob).catch(() => Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join(''));
          if (!here()) return;
          blobs.set(id, blob);
          eng.setMedia('photo:' + id, strip);
          fx.lu = 'photo:' + id;
          fx.ln = f.name.slice(0, 40);
          touched();
          buildSidebar();
          history.record();
        } catch (err) {
          console.error(err);
          showToast(tl('dataBad'), { kind: 'error', duration: 5000 });
        }
      });
      const els = [pick, createButton({ label: fx.lu ? fx.ln || tl('dataOther') : tl('dataOpen'), variant: fx.lu ? undefined : 'primary', onClick: () => pick.click() }).el];
      if (fx.lu) els.push(createButton({ label: tl('dataDrop'), onClick: () => (delete fx.lu, delete fx.ln, touched(), buildSidebar(), history.record()) }).el);
      else els.push(textInput(tl('dataText'), fx.dt || DATA_TEXT, MAX_DATA, 2, (v) => ((fx.dt = cleanData(v)), touched(), history.recordSoon())));
      return [...els, hint(tl('dataHint'))];
    }
    function lutEls(fx) {
      const pick = filePick('.cube,text/plain,application/octet-stream', async ([f]) => {
        try {
          const px = f.size < 3e7 && readCube(await f.text());
          if (!px) return showToast(tl('lutBad'), { kind: 'error', duration: 5000 });
          const strip = cubeCanvas(px);
          const blob = await new Promise((r) => strip.toBlob(r, 'image/png'));
          const id = await savePhoto(blob).catch(() => Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join(''));
          if (!here()) return;
          blobs.set(id, blob);
          eng.setMedia('photo:' + id, strip);
          fx.lu = 'photo:' + id;
          fx.ln = f.name.replace(/\.cube$/i, '').slice(0, 40);
          touched();
          buildSidebar();
          history.record();
        } catch (err) {
          console.error(err);
          showToast(tl('lutBad'), { kind: 'error', duration: 5000 });
        }
      });
      return [pick, createButton({ label: fx.lu ? fx.ln || tl('lutOther') : tl('lutOpen'), variant: fx.lu ? undefined : 'primary', onClick: () => pick.click() }).el, hint(tl('lutHint'))];
    }
    function packEls(fx) {
      const pick = filePick('.json,application/json', async ([f]) => {
        let got = null;
        try {
          got = f.size < 4e6 && openShapes(JSON.parse(await f.text()), patternState);
        } catch {
          /* não é JSON: cai no aviso */
        }
        if (!here()) return;
        if (!got) return showToast(tl('shpBad'), { kind: 'error', duration: 5000 });
        const { v, ...shapes } = got;
        Object.assign(patternState, shapes);
        fx.v = v;
        update();
        buildSidebar();
        history.record();
      });
      const save = () => downloadBlob(new Blob([JSON.stringify(packShapes(patternState, fx))], { type: 'application/json' }), fileName() + '-formas.json');
      return [pick, div('ph-packrow', createButton({ label: tl('shpSave'), onClick: save }).el, createButton({ label: tl('shpOpen'), onClick: () => pick.click() }).el), hint(tl('shpHint'))];
    }
    /** O tema vira as cores da foto escolhida (ou da primeira que houver). */
    function photoColors() {
      return createButton({
        label: tl('fromPhoto'),
        onClick: async () => {
          const l = [S.layers[sel], ...S.layers].find((x) => x && !isPiece(x) && eng.media(x.src));
          const cv = l && eng.mediaThumb(l.src, 128);
          if (!cv) return showToast(tl('fromPhotoNone'), { kind: 'error' });
          const found = await extractPaletteFromBlob(await new Promise((r) => cv.toBlob(r, 'image/png')));
          if (!here() || !found.length) return;
          history.record();
          patternState.themeKey = 'custom';
          patternState.background = found[0].color;
          patternState.colors = found.length > 1 ? found.slice(1) : found;
          update();
          buildSidebar();
          history.record();
        },
      }).el;
    }
    // efeito que só mexe na foto não muda com o tema: diz isso em vez de parecer quebrado
    function themeNote() {
      const on = S.stack.filter((f) => f.on && FX[f.id]);
      const deaf = (f) => f.id !== 'dither' && !/uPal|uRamp|uBg/.test(JSON.stringify(FX[f.id]));
      if (!on.length || !on.every(deaf) || S.layers.some((l) => isPiece(l))) return null;
      return hint(tl('noTheme')(on.map((f) => nm(FX[f.id].n)).slice(0, 3).join(', '), on.length > 1));
    }
    const fxOwn = (fx) => fxMain(fx, true);
    function fxMain(fx, only = false) {
      if (!only && onFinish(fx)) return fxParams(fx);
      return [...(FX[fx.id].lut ? lutEls(fx) : []), ...(FX[fx.id].data ? dataEls(fx) : []), ...(FX[fx.id].pic ? picEls(fx) : []), ...(fx.id === 'formula' ? formulaEls(fx) : []), ...(only ? [] : fxParams(fx)), ...(fx.id === 'bands' && !only ? packEls(fx) : []), ...centerEls(fx), ...(FX[fx.id].path ? [createButton({ label: tl('d_path').replace(/ ?[(（].[)）]$/, ''), onClick: () => (phone.matches && (tab = 'brush'), useTool('path')) }).el] : [])];
    }
    function fxParams(fx) {
      const def = FX[fx.id];
      if (def.ui === 'curve')
        return [createCurve({ ...curveWords(), label: nm(def.n), values: fx.v, onChange: () => touched(), onDone: () => history.record(), onReset: () => ((fx.v = makeFx(fx.id).v), touched(), buildSidebar(), history.record()) })];
      if (def.parts) {
        if (phone.matches) return def.parts[nowPart(fx)] ? [...(nowPart(fx) || !def.starts ? [] : [startPick(fx)]), ...partEls(fx, def.parts[nowPart(fx)][2])] : [];
        return [
          ...(def.starts ? [startPick(fx)] : []),
          div('ph-parts', ...def.parts.map((x) => {
            const n = changedIn(fx, x[2]);
            const id = `part:${fx.id}:${x[1]}`;
            const has = partOf(fx, x[2]);
            const sw = has.all.length && !x[3] ? switchPill(has.on, nm(x), (on) => (turnPart(fx, x[2], on), on && opened.add(id), touched(), buildSidebar(), history.record())) : null;
            return fold(id, nm(x), n ? (n === 1 ? tl('ptOne') : tl('ptMany').replace('{n}', n)) : '', opened.has(id) ? partEls(fx, x[2]) : [], sw);
          })),
        ];
      }
      // o Acabamento fica fechado embaixo, no mesmo lugar em todo efeito
      const own = (ks) => rowsFor(fx, ks.filter((k) => !!def.p[paramIndex(fx.id, k)].fin === onFinish(fx)), ks.length > 9);
      const every = def.p.map((p) => p.k);
      const fin = def.p.filter((p) => p.fin).map((p) => p.k);
      const nFin = fin.length ? changedIn(fx, fin) : 0;
      const ends = phone.matches || !fin.length ? [] : [fold('finish', nm(FINISH_NAME), nFin ? tl(nFin === 1 ? 'ptOne' : 'ptMany').replace('{n}', nFin) : '', opened.has('finish') ? partEls(fx, fin) : [])];
      if (!def.pages || phone.matches) return [...own(every), ...ends];
      const { n, names } = def.pages;
      const at = pageAt.get(fx.id) || 0;
      return [
        createSegmented({ label: tl('mColor'), options: names.map((x, i) => ({ value: String(i), label: nm(x) })), value: String(at), onChange: (v) => (pageAt.set(fx.id, +v), buildSidebar()) }).el,
        ...own(every.filter((_, k) => Math.floor(k / n) === at || k >= n * names.length)),
        ...ends,
      ];
    }
    const mixEls = (fx) => [
      slider(fx, 'm', tl('fxMix'), 0, 100, 1, '%', 100, touched),
      makeSelect({ label: tl('blend'), options: FX_BLENDS.map((k) => ({ value: String(k), label: nm(BLENDS[k]) })), value: String(fx.b || 0), onChange: (v) => ((fx.b = +v), touched(), history.record()) }).el,
    ];
    function fxCard(fx, i) {
      const def = FX[fx.id];
      const open = fx === openFx;
      const card = div('ph-card' + (open ? ' is-open' : '') + (fx.on ? '' : ' is-off'));
      const grip = iconBtn('grip', `${nm(def.n)}: ${tl('move')}`, () => {}, 'ph-grip');
      const seat = (k) => S.stack.length - 1 - k; // a lista sai de trás pra frente
      sortable(grip, card, (to) => moveFx(i, seat(to)) || buildSidebar(), (d) => {
        const to = i - d;
        if (to < 0 || to >= S.stack.length) return;
        moveFx(i, to);
        buildSidebar();
        root.querySelectorAll('.ph-fxs .ph-grip')[seat(to)]?.focus();
      });
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'ph-name';
      name.textContent = nm(def.n);
      const only = fx.l && S.layers.find((l) => l.id === fx.l);
      if (only) name.append(Object.assign(document.createElement('small'), { textContent: nameOf(only) }));
      name.setAttribute('aria-expanded', String(open));
      name.addEventListener('click', () => ((openFx = open ? null : fx), buildSidebar()));
      const see = iconBtn(fx.on ? 'eye' : 'hide', `${nm(def.n)}: ${tl('on')}`, () => ((fx.on = !fx.on), touched(), buildSidebar(), history.record()));
      see.setAttribute('aria-pressed', String(fx.on));
      const trash = iconBtn('trash', `${tl('remove')}: ${nm(def.n)}`, () => {
        cutFx(fx);
        pickOpen = false;
        touched();
        buildSidebar();
        history.record();
      });
      card.appendChild(div('ph-card-head', grip, name, see, trash));
      if (!open) return card;
      const lock = iconBtn(fx.lock ? 'lock' : 'open', tl('lock'), () => ((fx.lock = !fx.lock), update(), buildSidebar()), fx.lock ? 'is-on' : '');
      lock.setAttribute('aria-pressed', String(fx.lock));
      const tools = div(
        'ph-tools',
        iconBtn('shuffle', tl('shuffle'), () => ((fx.v = randomValues(fx.id).map((v, k) => (def.p[k].fin || muted(fx, def.p[k]) ? fx.v[k] : v))), touched(), buildSidebar(), history.record())),
        iconBtn('turn', tl('resetFx'), () => {
          Object.assign(fx, { v: makeFx(fx.id).v, q: {}, a: {}, m: 100, b: 0, w: 0, k: newMask() });
          for (const k of ['mk', 'c', 'l', 'pt', 'tx', 'lu', 'ln', 'dt', 'z', 'ik']) delete fx[k];
          touched();
          buildSidebar();
          history.record();
        }),
        lock,
        iconBtn('copy', tl('dup'), () => {
          if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull'));
          openFx = dupe(fx);
          const list = rowOf(S.stack, S.layers);
          if (branched(list) && list.includes(fx)) wire(list, () => void (grow(list, openFx, fx), link(list, openFx, 'i', list.find((f) => f.n === fx.i) || IN)));
          else S.stack.splice(i + 1, 0, openFx);
          touched();
          buildSidebar();
          history.record();
        })
      );
      const mix = mixEls(fx);
      const parts = phone.matches
        ? onFinish(fx) || (def.parts && def.parts[nowPart(fx)]) ? [] : [...mix, ...maskControls(fx)]
        : [
            fold('where', tl('gMask'), nm(WHERE[fx.w]), maskControls(fx)),
            fold('mix', tl('gMix'), [nm(BLENDS[fx.b || 0]), fx.m < 100 ? `${fx.m}%` : ''].filter(Boolean).join(', '), mix),
          ];
      card.appendChild(div('ph-card-body', ...(phone.matches ? [] : [tools]), ...(S.layers.length > 1 || fx.l ? [fxTarget(fx)] : []), ...fxMain(fx), ...parts, ...(phone.matches ? [tools] : [])));
      return card;
    }
    const demoOf = (id) => (id === 'join' ? [makeFx('dither'), makeFx('join', { size: 220 })] : [makeFx(id)]);
    // mexer nos fios: escreve por extenso, muda e arruma a ordem
    function wire(list, fn) {
      const old = [...list];
      freeze(list);
      const own = tidy(fn(list) || list);
      S.stack = [...S.stack.filter((f) => !old.includes(f) && !own.includes(f)), ...own];
    }
    function cutFx(fx) {
      const at = S.stack.indexOf(fx);
      const list = rowOf(S.stack, S.layers);
      if (at < 0) return;
      if (branched(list) && list.includes(fx)) wire(list, () => drop(list, fx));
      else S.stack.splice(at, 1);
      if (fx === openFx) openFx = S.stack[Math.min(at, S.stack.length - 1)] || null;
    }
    function addFx(id) {
      if (S.stack.length >= MAX_STACK) return showToast(tl('fxFull'));
      const shot = shotOf(root.querySelector(`.ph-picker [data-fx="${id}"] canvas`));
      const fresh = makeFx(id);
      // a escolhida está por cima da faixa dos efeitos: só pega nela se for dela
      const own = !isOpening() && chosen().length === 1 && S.layers[sel]?.top ? S.layers[sel] : null;
      if (own) fresh.l = own.id ||= freshId();
      insertFx(fresh);
      track('efeito', id);
      picking = false;
      pickOpen = true;
      if (!narrow.matches) sideTab = 'fx';
      touched();
      buildSidebar();
      history.record();
      if (phone.matches) sidebar.querySelector('.ph-card.is-open')?.scrollIntoView({ block: 'nearest' });
      else {
        panels.show('side');
        showPicked();
        flyTo(shot, root.querySelector('.ph-fxs .ph-card.is-open') || root.querySelector('.ph-rail-b[data-tab="tune"]'));
      }
    }
    // escolheu: os controles abrem à direita, e a lista fica onde está
    let pickOpen = false;
    function showPicked() {
      const card = root.querySelector('.ph-fxs .ph-card.is-open');
      if (!card) return;
      if (phone.matches) return foldIn(card);
      const list = card.parentElement;
      const now = root.querySelector('.ph-fxnow');
      if (now) foldIn(now);
      panels.fitList();
      list.scrollTop = card.offsetTop - list.clientHeight / 2 + card.offsetHeight / 2;
      const box = list.closest('.ph-pane');
      if (box) box.scrollTop = 0;
    }
    function pickFx(id) {
      const has = S.stack.findLast((f) => f.id === id);
      // nos Nós, escolher sempre põe mais uma caixa
      if (!has || nodesOpen) return addFx(id);
      // o que já está escolhido, clicado de novo, sai
      if (!phone.matches && openFx === has) {
        cutFx(has);
        touched();
        buildSidebar();
        return history.record();
      }
      if (phone.matches) pickOpen = !(pickOpen && openFx === has);
      openFx = has;
      if (!narrow.matches) sideTab = 'fx';
      buildSidebar();
      if (!phone.matches) showPicked();
      else if (pickOpen) showPicked();
    }
    function insertFx(fx) {
      const { id } = fx;
      const list = rowOf(S.stack, S.layers);
      if (nodesOpen || branched(list)) {
        const now = nodesOpen ? nodes.picked() : list[outOf(list)] || IN;
        const born = FX[id].g === 'make' || FX[id].born === true;
        nodes.pickIn(false);
        wire(list, () => {
          // um desenho do zero já nasce mandando no efeito escolhido
          if (nodesOpen && born && now !== IN && !now.mm) {
            const end = list.find((f) => f.o);
            grow(list, fx, IN);
            if (end) (list.forEach((f) => delete f.o), (end.o = true));
            link(list, now, 'm:' + startOf(now), fx);
          } else grow(list, fx, now);
        });
        return (openFx = fx);
      }
      // distorção nova entra antes do acabamento: depois dele embaralharia os pontos
      const finish = ['dither', 'tiles', 'inks', 'blocks', 'contour'];
      const last = S.stack.at(-1);
      const before = last && finish.includes(last.id) && !finish.includes(id) && !['grain', 'paper', 'edgeshade'].includes(id);
      S.stack.splice(S.stack.length - (before ? 1 : 0), 0, fx);
      return (openFx = fx);
    }
    // ---- efeitos que a pessoa guardou ----
    function useMine(x) {
      const room = MAX_STACK - S.stack.length;
      if (room < x.stack.length) return showToast(tl('fxFull'));
      const fresh = structuredClone(x.stack);
      const list = rowOf(S.stack, S.layers);
      if (branched(list) || branched(fresh)) {
        // nomes novos: duas peças guardadas podem ter os mesmos
        freeze(fresh);
        const tag = Math.random().toString(36).slice(2, 5);
        const name = (s) => (s && s !== IN ? tag + s.slice(-5) : s);
        fresh.forEach((f) => ((f.n = name(f.n)), (f.i = name(f.i)), f.j && (f.j = name(f.j)), f.mm && (f.mm = Object.fromEntries(Object.entries(f.mm).map(([k, v]) => [k, name(v)]))), delete f.xy));
        wire(list, () => {
          const end = list.find((f) => f.o);
          if (end) (delete end.o, fresh.forEach((f) => (f.i === IN && (f.i = end.n), f.j === IN && (f.j = end.n), Object.keys(f.mm || {}).forEach((k) => f.mm[k] === IN && (f.mm[k] = end.n)))));
          list.push(...fresh);
        });
        openFx = S.stack.find((f) => f.o) || S.stack.at(-1);
      } else {
        S.stack.push(...fresh);
        openFx = S.stack.at(-1);
      }
      picking = false;
      touched();
      buildSidebar();
      history.record();
    }
    const mineTiles = () =>
      listMine().map((x) => {
        const cv = thumbCanvas('mine:' + x.id, 96, 72, () => ({ layers: baseLayers(), unit: 0.34, stack: x.stack }));
        const b = tileButton({ label: x.name, canvas: cv, cls: 'ph-mini ph-fx', onClick: () => useMine(x) });
        const drop = iconBtn('trash', `${tl('dropMine')}: ${x.name}`, () => (dropMine(x.id), buildSidebar()), 'ph-dropmine');
        const wrap = div('ph-mine', b, drop);
        wrap.dataset.word = plainWord(x.name);
        return wrap;
      });
    let naming = false;
    function saveMineEls() {
      if (!naming) return [createButton({ label: tl('saveFx'), onClick: () => ((naming = true), buildSidebar(), root.querySelector('.ph-savefx input')?.focus()) }).el];
      let name = '';
      const input = textInput(tl('saveFxName'), '', 40, 0, (v) => (name = v));
      const go = () => {
        if (!name.trim()) return input.querySelector('input').focus();
        naming = false;
        showToast(saveMine(name, S.stack) ? tl('saveFxOk').replace('{n}', name.trim()) : tl('saveFxNo'), { duration: 4500 });
        fxOnly = 'mine';
        fxGroup = 'mine';
        buildSidebar();
      };
      input.querySelector('input').addEventListener('keydown', (e) => e.key === 'Enter' && go());
      return [div('ph-savefx', input, createButton({ label: tl('keep'), variant: 'primary', onClick: go }).el)];
    }
    let fxWord = ''; // o que está escrito na busca de efeitos
    let fxOnly = GROUPS[0][0]; // o assunto escolhido
    const famLast = {}; // o último assunto aberto em cada família
    function fxPicker() {
      const box = div('ph-picker');
      const find = document.createElement('input');
      find.type = 'search';
      find.className = 'preset-name-input ph-text';
      find.placeholder = tl('findS');
      find.setAttribute('aria-label', tl('find'));
      find.value = fxWord;
      const fams = div('ph-fams');
      const chips = div('ph-cats');
      const famOf = (g) => (g === 'mine' ? 'mine' : FAMILIES.find((f) => f[3].split(' ').includes(g))?.[0] || '');
      const none = hint(tl('noFind'));
      let all = null; // "Todos" fica do lado da busca
      const groups = GROUPS.map(([g, ...name]) => {
        const grid = div('ph-grid');
        EFFECTS.filter((e) => e.g === g).forEach((e) => {
          const cv = thumbCanvas('fx:' + e.id, 96, 72, () => ({ layers: baseLayers(), unit: 0.34, stack: demoOf(e.id) }));
          const b = tileButton({ label: nm(e.n), canvas: cv, cls: 'ph-mini ph-fx', onClick: () => pickFx(e.id) });
          b.dataset.fx = e.id;
          b.classList.toggle('is-in', S.stack.some((f) => f.id === e.id));
          b.classList.toggle('is-now', openFx?.id === e.id && S.stack.includes(openFx));
          b.dataset.word = fxWords(e, name);
          grid.appendChild(b);
        });
        return { g, el: div('ph-pick-g', labelOf(nm(name)), grid), grid };
      });
      const mine = mineTiles();
      if (mine.length) {
        const grid = div('ph-grid', ...mine);
        groups.unshift({ g: 'mine', el: div('ph-pick-g', labelOf(tl('mine')), grid), grid });
      } else if (fxOnly === 'mine') fxOnly = GROUPS[0][0];
      // o cartão entra logo depois da miniatura; a grade preenche a fileira em volta
      if (phone.matches && pickOpen && S.stack.includes(openFx)) {
        const b = groups.map((x) => x.grid.querySelector(`[data-fx="${openFx.id}"]`)).find(Boolean);
        if (b) {
          b.classList.add('is-picked');
          b.setAttribute('aria-expanded', 'true');
          b.after(div('ph-picked', fxCard(openFx, S.stack.indexOf(openFx))));
        }
      }
      const filter = () => {
        const w = plainWord(fxWord.trim());
        let any = false;
        for (const x of groups) {
          let n = 0;
          for (const b of x.grid.children) {
            if (b.classList.contains('ph-picked')) b.hidden = b.previousElementSibling.hidden;
            else n += !(b.hidden = !!w && !wordHit(b.dataset.word, w));
          }
          x.el.hidden = !n || (!w && fxOnly && x.g !== fxOnly);
          any ||= !x.el.hidden;
        }
        box.classList.toggle('is-one', !w && !!fxOnly);
        none.hidden = any;
        for (const c of [...chips.querySelectorAll('.ph-cat'), all]) {
          const on = !w && c.dataset.g === fxOnly;
          c.classList.toggle('is-on', on);
          c.setAttribute('aria-pressed', String(on));
          if (c !== all) c.hidden = !!w || famOf(c.dataset.g) !== famOf(fxOnly);
        }
        for (const b of fams.children) b.setAttribute('aria-pressed', String(!w && b.dataset.f === famOf(fxOnly)));
        chips.hidden = !!w || !fxOnly || fxOnly === 'mine';
      };
      for (const [g, ...name] of [...GROUPS, ...(mine.length ? [['mine', WORDS.pt.mine, WORDS.en.mine]] : []), ['', ...['pt', 'en'].map((k) => WORDS[k].all)]]) {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = g ? 'ph-cat' : 'ph-cat ph-cat-all';
        c.dataset.g = g;
        if (g) c.innerHTML = GROUP_ICON[g];
        c.append(div('', nm(name)));
        c.addEventListener('click', () => {
          fxOnly = g;
          famLast[famOf(g)] = g;
          fxWord = find.value = '';
          filter();
          if (g) c.focus({ preventScroll: true });
        });
        if (g) chips.append(c);
        else all = c;
      }
      for (const [f, pt, en, list] of [...FAMILIES, ...(mine.length ? [['mine', WORDS.pt.mine, WORDS.en.mine, 'mine']] : [])]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ph-fam';
        b.dataset.f = f;
        b.innerHTML = GROUP_ICON[list.split(' ')[0]];
        b.append(div('', nm([pt, en])));
        // volta pro assunto em que a pessoa estava nessa família
        b.addEventListener('click', () => {
          fxOnly = famLast[f] || list.split(' ')[0];
          fxWord = find.value = '';
          filter();
        });
        fams.append(b);
      }
      find.addEventListener('input', () => ((fxWord = find.value), filter()));
      box.append(div('ph-find', find, all), fams, chips, ...groups.map((x) => x.el), none);
      filter();
      return box;
    }
    // à esquerda: escolher, ajustar o que já está na imagem, animar
    let leftTab = 'fx';
    const toPage = (id) => {
      const same = id === leftTab && !phone.matches && !panels.isShut('rail');
      panels.openRail();
      leftTab = id;
      sidebar.scrollTop = 0;
      buildSidebar();
      sidebar.querySelector('#ph-rail-' + id)?.focus({ preventScroll: true });
      if (same) panels.ping(sidebar.querySelector('.ph-page-t'), sidebar.querySelector('#ph-rail-' + id));
    };
    function tuneEls() {
      const els = [];
      if (S.stack.length) {
        // a lista fica parada em cima; os controles do escolhido rolam embaixo
        const list = div('ph-list ph-fxs', ...S.stack.map(fxCard).reverse());
        const body = phone.matches ? null : list.querySelector('.ph-card.is-open > .ph-card-body');
        const shut = body && Object.assign(document.createElement('button'), { type: 'button', className: 'ph-fxnow-t', title: tl('spFold') });
        shut?.append(Object.assign(document.createElement('h3'), { textContent: nm(FX[openFx.id].n) }));
        shut?.insertAdjacentHTML('beforeend', ICON.chev);
        shut?.setAttribute('aria-expanded', 'true');
        shut?.addEventListener('click', () => ((openFx = null), buildSidebar()));
        const now = body && div('ph-fxnow', shut, body);
        els.push(list, now, ...saveMineEls());
      }
      else els.push(hint(tl('fxNone')), createButton({ label: tl('addFx'), variant: 'primary', onClick: () => toPage('fx') }).el);
      if (S.stack.length > 1) els.push(hint(tl('fxHint')));
      return [div('ph-stack ph-effects', ...els), sec(tl('shapes'), [createPatternShapes({ onChange: update }), hint(tl('shapesHint'))], 'shapes', true)];
    }
    // somar: cada coisa com nome e desenho grande
    function addEls() {
      const sampleAt = () => S.layers.findIndex((l) => l.src.startsWith('sample:'));
      // a primeira foto da pessoa entra no lugar da foto de exemplo
      const pickImg = filePick('image/*', (list) => useFiles(list, sampleAt()), true);
      const pickVid = filePick('video/*', ([f]) => useVideo(f, sampleAt()));
      const big = ([icon, name, go, cls = '']) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ph-big ' + cls;
        b.innerHTML = icon;
        b.append(div('', tl(name)));
        b.addEventListener('click', go);
        return b;
      };
      const at = () => (isPiece(S.layers[sel]) ? S.layers.findIndex((l) => !isPiece(l)) : sel);
      const now = S.layers[at()]?.src;
      const ex = div('ph-examples', ...SAMPLES.map((id) => sampleTile(id, now === 'sample:' + id, () => (at() < 0 ? addLayer(newLayer('sample:' + id)) : setSource(at(), 'sample:' + id)))));
      return [
        pickImg,
        pickVid,
        big([ICON.photo, 'bigPhoto', () => pickImg.click(), 'is-first']),
        div('ph-bigs', ...[[ICON.play || PAGES[4][2], 'video', () => pickVid.click()], [ICON.cam, 'camera', () => useCamera()], [ICON.text, 'sText', addText], [ICON.form, 'sForm', addForm], [ICON.fill, 'bigFill', addFill], [ICON.t_draw, 'sDraw', () => useTool('draw')], ...(activeBrand()?.logo ? [[ICON.photo, 'myLogo', addLogo]] : [])].map(big)),
        createButton({ label: tl('overAll'), onClick: () => ((fxOnly = fxGroup = 'over'), (leftTab = 'fx'), buildSidebar()) }).el,
        div('control', labelOf(tl('examples')), ex),
      ];
    }
    function sampleTile(id, on, onClick) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 96;
      const img = new Image();
      img.onload = () => (cv.getContext('2d').drawImage(img, 0, 0, 96, 96), cv.classList.add('is-ready'));
      img.src = `/src/modules/studio/samples/${id}-s1.webp`;
      return tileButton({ label: tl('s_' + id), canvas: cv, on, cls: 'ph-mini', onClick });
    }
    // uma fileira de botões que troca a página ao lado
    function tabRow(cls, ids, now, name, go) {
      const row = div(cls);
      row.setAttribute('role', 'tablist');
      if (cls === 'ph-rail') row.setAttribute('aria-orientation', 'vertical');
      ids.forEach((id, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.id = `${cls}-${id}`;
        b.dataset.tab = id;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(id === now));
        b.setAttribute('aria-controls', cls + '-page');
        b.tabIndex = id === now ? 0 : -1;
        name(b, id);
        // o que já está escolhido também responde: abre o painel recolhido, ou pisca
        b.addEventListener('click', () => go(id));
        b.addEventListener('keydown', (e) => {
          const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (d) (e.preventDefault(), go(ids[(i + d + ids.length) % ids.length]));
        });
        row.append(b);
      });
      return row;
    }
    const countOf = (n) => Object.assign(document.createElement('small'), { textContent: n });
    // ---- o Studio simples ----
    function goSimple(on) {
      if (busyRec()) return;
      setSimple(on);
      hands.cancel(true);
      S.drag = 'photo';
      timeOpen = nodesOpen = picking = false;
      freeTime();
      holdFrame();
      tab = on ? 'presets' : 'fx';
      leftTab = 'fx';
      if (!on) panels.openRail();
      buildSidebar();
      layout();
      root.querySelector('.ph-more-b, .ph-page-t')?.scrollIntoView({ block: 'nearest' });
    }
    function moreBtn() {
      const b = createButton({ label: tl('goFull'), onClick: () => goSimple(false) }).el;
      b.classList.add('ph-more-b');
      return b;
    }
    // os dois ajustes que mais mudam o efeito escolhido
    function easyKnobs() {
      const fx = S.stack.at(-1);
      if (!fx || !FX[fx.id]) return [];
      const at = FX[fx.id].p.map((p, i) => i).filter((i) => FX[fx.id].p[i].t !== 's' && FX[fx.id].p[i].max > FX[fx.id].p[i].min + 2 && visible(fx, FX[fx.id].p[i])).slice(0, 2);
      return at.map((i) => param(fx, i)).filter(Boolean);
    }
    function easyGrid() {
      const grid = div('ph-grid ph-easy');
      const plain = tileButton({ label: tl('easyNone'), canvas: thumbCanvas('style:none', 132, 132, () => ({ stack: [], layers: baseLayers(), unit: 0.34 })), on: !S.stack.length, onClick: () => useStyle({ id: '', stack: () => [] }) });
      styleTiles = easyStyles().map((st) => ({ id: st.id, el: tileButton({ label: nm(st.n), canvas: thumbCanvas('style:' + st.id, 132, 132, () => ({ stack: st.stack(), layers: baseLayers(st.over), unit: 0.34 })), on: S.style === st.id, onClick: () => useStyle(st) }) }));
      grid.append(...styleTiles.map((x) => x.el), plain);
      return grid;
    }
    function simplePanel(theme) {
      const pickImg = filePick('image/*', (list) => useFiles(list.slice(0, 1), S.layers.findIndex((l) => !isPiece(l))));
      const extra = !isExample(S.layers) && (S.layers.filter((l) => !l.copy).length > 1 || S.stack.length > 2);
      const knobs = easyKnobs();
      return div(
        'ph-simple',
        pickImg,
        createButton({ label: tl(isExample(S.layers) ? 'mineNow' : 'easySwap'), variant: 'primary', onClick: () => pickImg.click() }).el,
        ...(extra ? [hint(tl('easyBig'))] : []),
        labelOf(tl('styles')),
        easyGrid(),
        ...(knobs.length ? [div('ph-stack', ...knobs)] : []),
        theme,
        ...[themeNote()].filter(Boolean),
        photoColors(),
        div('control', labelOf(tl('tab_format')), formatPick()),
        ...easyMotion(),
        moreBtn(),
        hint(tl('goFullHint'))
      );
    }
    // só a página aberta é montada: as outras chegam no clique
    function leftPanel(parts) {
      const ids = PAGES.map(([id]) => id).filter((id) => parts[id]);
      if (!ids.includes(leftTab)) leftTab = 'fx';
      const rail = tabRow('ph-rail', ids, leftTab, (b, id) => {
        const [, ink, icon] = PAGES.find((p) => p[0] === id);
        b.className = 'ph-rail-b is-' + ink;
        b.innerHTML = icon;
        b.title = tl('pg_' + id);
        b.append(Object.assign(document.createElement('span'), { textContent: tl('pg_' + id) }));
        if (id === 'tune' && S.stack.length) b.append(countOf(S.stack.length));
      }, toPage);
      const title = div('ph-page-h', Object.assign(document.createElement('h2'), { className: 'ph-page-t', textContent: tl('pg_' + leftTab) }), phone.matches ? null : div('ph-page-b', panels.foldBtn('rail'), panels.grip('main', 'spMoveMain')));
      const page = div('ph-page is-' + PAGES.find((p) => p[0] === leftTab)[1], title, ...parts[leftTab]().filter(Boolean));
      page.id = 'ph-rail-page';
      page.dataset.page = leftTab;
      page.setAttribute('role', 'tabpanel');
      page.setAttribute('aria-labelledby', 'ph-rail-' + leftTab);
      return div('ph-work', rail, page);
    }
    // à direita: ajustar o que está na imagem
    function rightPanel(parts) {
      const ids = Object.keys(parts);
      if (!parts[sideTab]) sideTab = 'fx';
      const tabs = tabRow('ph-tabs', ids, sideTab, (b, id) => {
        b.className = 'ph-tab';
        b.append(tl('sd_' + id));
        if (id === 'fx') b.append(countOf(S.stack.length));
      }, (id) => {
        const same = id === sideTab && !panels.isShut('fx');
        sideTab = id;
        panels.show('side');
        buildSidebar();
        const tab = side.querySelector('#ph-tabs-' + id);
        tab?.focus({ preventScroll: true });
        if (same) id === 'fx' ? pingFx() : panels.ping(tab, side.querySelector('.ph-pane'));
      });
      const pane = div('ph-pane', ...parts[sideTab]().filter(Boolean));
      pane.id = 'ph-tabs-page';
      pane.dataset.tab = sideTab;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', 'ph-tabs-' + sideTab);
      return [phone.matches ? tabs : div('ph-tabbar', tabs, panels.foldBtn('fx')), pane];
    }

    // ---- fontes: as do Kata, as enviadas e as do computador ----
    const fontName = (v) => (OWN_FONT.test(v) ? v.slice(4) : tl('f_' + v));
    let pcFonts = null; // lista do computador, depois de a pessoa liberar
    async function useFont(file, o, key, name) {
      try {
        o[key] = await addFont(file, name);
        if (!here()) return;
        fontsNew();
        update();
        buildSidebar();
        history.record();
      } catch (err) {
        console.warn('Studio: fonte', err);
        if (here()) showToast(tl('fontFail'), { kind: 'error' });
      }
    }
    function fontPicker(o, key, label, set, done) {
      const own = new Set(ownFonts().map((n) => 'own:' + n));
      if (OWN_FONT.test(o[key])) own.add(o[key]);
      const els = [
        makeSelect({ label, options: [...Object.keys(set), ...own].map((k) => ({ value: k, label: fontName(k) })), value: o[key], onChange: (v) => done(() => (o[key] = v)) }).el,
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
          makeSelect({ label: `${label}: ${tl('pcFonts').toLowerCase()}`, options: [{ value: '', label: tl('pcPick') }, ...[...pcFonts.keys()].map((n) => ({ value: n, label: n }))], value: '', onChange: async (n) => n && useFont(await pcFonts.get(n).blob(), o, key, n) }).el
        );
      return els;
    }
    // a peça veio com uma fonte que não está aqui: avisa qual
    let warned = '';
    function checkFonts() {
      loadFonts().then(() => {
        const used = S.layers.filter(isText).map((l) => l.t.font);
        const miss = used.find((f) => !hasFont(f));
        if (!miss || miss === warned || !here()) return;
        warned = miss;
        showToast(tl('noFont').replace('{n}', miss.slice(4)), { duration: 6000 });
      });
    }

    // a mesma peça com cada foto no lugar da primeira. Não mexe no que está na tela
    async function batch(files, tell) {
      const out = [];
      const main = S.layers.find((l) => !isPiece(l) && !l.copy);
      const src = 'photo:lote';
      try {
        for (const [i, f] of files.entries()) {
          tell(i + 1, files.length);
          await new Promise((r) => setTimeout(r, 20));
          try {
            const { url, img } = await loadImageAsset(await shrinkPhoto(f));
            URL.revokeObjectURL(url);
            if (!here()) return [];
            eng.setMedia(src, img);
            const layers = structuredClone(S.layers);
            const me = layers[S.layers.indexOf(main)];
            layers.forEach((l) => l.src === main.src && !isPiece(l) && (l.src = src));
            const center = place(me, { cover: true });
            eng.setOptions({ layers, center: main === S.layers[0] ? center : S.center });
            const blob = await eng.exportPNG(...outSize());
            if (blob) out.push({ name: `${String(i + 1).padStart(2, '0')}-${f.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60) || 'foto'}.png`, blob });
          } catch (err) {
            console.warn('Studio: lote', f.name, err);
          }
        }
      } finally {
        if (here()) (update(), eng.dropMedia(src));
      }
      return out;
    }
    // ---- saídas a mais, na seção Exportar ----
    const el = (c) => c.el || c;
    const outName = (k) => { const e = labelOf(tl(k)); e.classList.add('ph-out-name'); return e; };
    const extraInks = () => S.layers.filter(isPiece).flatMap((l) => (isDraw(l) ? l.t.st.map((o) => hexOf(o.c)) : [hexOf(l.t.ink)])).filter((c) => /^#[0-9a-f]{6}$/i.test(c));
    // quais cores somem no PNG transparente: de fábrica, só a do fundo
    let clearPick = null;
    const inkList = () => [...new Set([palette().bg, ...themeHex(), ...extraInks()].map((c) => c.toLowerCase()))].slice(0, 16);
    const clearInks = () => new Set(clearPick ? inkList().filter((c) => clearPick.has(c)) : [palette().bg.toLowerCase()]);
    function clearRow() {
      const row = div('ph-clear');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', tl('clearWhich'));
      const on = clearInks();
      for (const c of inkList()) {
        const b = document.createElement('button');
        b.type = 'button';
        b.style.setProperty('--ink', c);
        b.setAttribute('aria-label', c);
        b.setAttribute('aria-pressed', String(on.has(c)));
        b.addEventListener('click', () => {
          on.has(c) ? on.delete(c) : on.add(c);
          clearPick = new Set(on);
          b.setAttribute('aria-pressed', String(on.has(c)));
        });
        row.append(b);
      }
      return div('control', labelOf(tl('clearWhich')), row);
    }
    function tileBox(job) {
      const view = document.createElement('canvas');
      view.className = 'ph-tile-view';
      view.hidden = true;
      view.setAttribute('role', 'img');
      view.setAttribute('aria-label', tl('tileAlt'));
      let turn = 0;
      let wait = 0;
      // a prévia sai de uma cópia pequena; o ponto tem a mesma proporção do arquivo
      const look = async () => {
        const my = ++turn;
        const tile = await makeTile(await eng.exportPNG(...sizeFor(shownRatio, 720)), tileOf);
        if (my !== turn) return;
        showTile(view, tile);
        view.hidden = false;
      };
      const again = () => {
        clearTimeout(wait);
        if (!view.hidden) wait = setTimeout(() => look().catch(console.error), 200);
      };
      const cutOnly = div('ph-tile-cut',
        createSlider({ label: tl('tileOver'), min: 5, max: 50, step: 1, value: tileOf.over, def: 20, formatValue: (v) => `${v}%`, onChange: (v) => ((tileOf.over = v), again()) }).el,
        createSlider({ label: tl('tileSoft'), min: 0, max: 100, step: 1, value: tileOf.soft, def: 0, formatValue: (v) => `${v}%`, onChange: (v) => ((tileOf.soft = v), again()) }).el
      );
      cutOnly.hidden = tileOf.mode !== 'cut';
      // abre embaixo do botão, e o segundo toque fecha
      const see = createButton({
        label: tl('tileSee'),
        onClick: async () => {
          try {
            if (view.hidden) await look();
            else ((view.hidden = true), turn++);
          } catch (err) {
            console.error(err);
            showToast(tl('pngFail'), { kind: 'error' });
          }
          see.querySelector('.control-button-label').textContent = tl(view.hidden ? 'tileSee' : 'tileShut');
          see.setAttribute('aria-expanded', String(!view.hidden));
        },
      }).el;
      return [
        createSegmented({ label: tl('tileMode'), options: [{ value: 'cut', label: tl('tileCut') }, { value: 'mirror', label: tl('tileMirror') }], value: tileOf.mode, onChange: (v) => ((tileOf.mode = v), (cutOnly.hidden = v !== 'cut'), again()) }).el,
        cutOnly,
        see,
        view,
        job(tl('tile'), async () => {
          const tile = await makeTile(await eng.exportPNG(...outSize()), tileOf);
          downloadBlob(await new Promise((r) => tile.toBlob(r, 'image/png')), fileName() + '-estampa.png');
        }),
        hint(tl('tileHint')),
      ];
    }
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
              const done = await fn((a, z) => (lab.textContent = tl('packAt').replace('{a}', a).replace('{b}', z)));
              if (done !== false) flashExportSuccess(b.el);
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
      let batchFiles = [];
      const batchBtn = createButton({ label: tl('batch'), onClick: () => (S.layers.some((l) => !isPiece(l) && !l.copy) ? !busy && batchPick.click() : showToast(tl('batchNo'))) });
      const batchPick = filePick('image/*', async (list) => {
        if (busy || busyRec()) return;
        busy = true;
        const lab = batchBtn.el.querySelector('.control-button-label');
        try {
          const out = await batch(list.slice(0, 60), (a, b) => (lab.textContent = tl('batchAt').replace('{a}', a).replace('{b}', b)));
          if (!out.length) return showToast(tl('batchFail'), { kind: 'error' });
          downloadBlob(await zipFiles(out), fileName() + '-fotos.zip');
          if (out.length < list.length) showToast(tl('batchSome').replace('{n}', list.length - out.length), { duration: 5000 });
          flashExportSuccess(batchBtn.el);
        } catch (err) {
          console.error(err);
          showToast(tl('pngFail'), { kind: 'error' });
        } finally {
          busy = false;
          lab.textContent = tl('batch');
        }
      }, true);
      const pickRecipe = filePick('.json,application/json', ([f]) => openRecipe(f));
      const parts = (kind) => eng.exportParts(...outSize(), kind, extraInks(), kind === 'clear' ? [...clearInks()] : null);
      return [
        clearRow(),
        job(tl('clear'), async () => downloadBlob(await parts('clear'), fileName() + '-sem-fundo.png')),
        job(tl('inks'), async () => {
          const list = await parts('inks');
          downloadBlob(await zipFiles(list.map(({ color, blob }, i) => ({ name: `${i + 1}-${color.slice(1)}.png`, blob }))), fileName() + '-cores.zip');
        }),
        batchPick,
        batchBtn.el,
        outName('forEdit'),
        job(tl('psd'), savePsd),
        hint(tl('psdHint')),
        ...(clip || ear?.clip
          ? []
          : [
              outName('forMotion'),
              el(makeSelect({ label: tl('perSec'), value: strip.fps, options: FPS.map((v) => ({ value: v, label: String(v) })), onChange: (v) => (strip.fps = +v) })),
              job(tl('frames'), saveFrames),
              hint(tl('framesHint')),
            ]),
        outName('asVector'),
        createStepper({ label: tl('vecN'), min: 2, max: 32, step: 1, value: vec.n, onChange: (v) => (vec.n = v) }).el,
        createSlider({ label: tl('vecSmooth'), min: 0, max: 10, step: 1, value: vec.smooth, def: 3, onChange: (v) => (vec.smooth = v) }).el,
        createSlider({ label: tl('vecDirt'), min: 0, max: 200, step: 1, value: vec.dirt, def: 6, formatValue: (v) => `${v} px`, onChange: (v) => (vec.dirt = v) }).el,
        job(tl('vec'), saveVector),
        hint(tl('vecHint')),
        outName('asTile'),
        ...tileBox(job),
        outName('as3d'),
        createSlider({ label: tl('mmWide'), min: 40, max: 300, step: 5, value: solid.mm, def: 120, formatValue: (v) => `${v} mm`, onChange: (v) => (solid.mm = v) }).el,
        createSlider({ label: tl('rise'), min: 0.5, max: 15, step: 0.5, value: solid.rise, def: 2, formatValue: (v) => `${v.toLocaleString(getLang() === 'en' ? 'en' : 'pt-BR')} mm`, onChange: (v) => (solid.rise = v) }).el,
        createSlider({ label: tl('soft3d'), min: 0, max: 8, step: 1, value: solid.soft, def: 1, onChange: (v) => (solid.soft = v) }).el,
        toggle(solid, 'dark', tl('dark3d'), true),
        job(tl('stl'), saveStl),
        hint(tl('stlHint')),
        outName('forUse'),
        job(tl('asText'), copyText),
        job(tl('pack'), savePack),
        hint(tl('packHint')),
        createButton({ label: tl('site'), onClick: copySite }).el,
        hint(tl('siteHint')),
        outName('forPrint'),
        el(makeSelect({ label: tl('paper'), value: print.paper, options: ['a5', 'a4', 'a3'].map((v) => ({ value: v, label: v.toUpperCase() })), onChange: (v) => (print.paper = v) })),
        createSlider({ label: tl('trap'), min: 0, max: 10, step: 1, value: print.trap, def: 2, formatValue: (v) => `${(v / 10).toLocaleString(getLang() === 'en' ? 'en' : 'pt-BR')} mm`, onChange: (v) => (print.trap = v) }).el,
        job(tl('plates'), savePlates),
        hint(tl('platesHint')),
        labelOf(tl('recipe')),
        pickRecipe,
        div('ob-dock-row', createButton({ label: tl('recipeSave'), onClick: saveRecipe }).el, createButton({ label: tl('recipeOpen'), onClick: () => pickRecipe.click() }).el),
        hint(tl('recipeHint')),
      ];
    }

    // ---- celular ----
    let wasTab = 'fx';
    function goTab(id) {
      if (tab === id && !folded_) return;
      const was = tab;
      // os Nós ocupam o lugar das abas: ao sair, volta pra ferramenta de antes
      if (id === 'nodes') wasTab = ['brush', 'cam'].includes(was) ? 'fx' : was;
      tab = id;
      nodesOpen = id === 'nodes';
      if (nodesOpen) (nodes.refit(), track('nos', 'abrir'));
      folded_ = false;
      picking = false;
      cropping = false;
      if (id === 'cam' && camAt() < 0 && !cam.isOn()) requestAnimationFrame(() => tab === 'cam' && useCamera());
      // o pincel só vale dentro da ferramenta dele
      if (id === 'brush') return useTool('draw');
      if (was === 'brush') S.drag = 'photo';
      if (was === 'motion' && id !== 'motion') freeTime();
      if (id === 'layers' || id === 'light') stage.classList.add('ph-live');
      buildSidebar();
    }
    function foldPanel(v) {
      folded_ = v;
      root.classList.toggle('is-folded', v);
      const b = sidebar.querySelector('.pp-tab.is-on');
      b?.setAttribute('aria-expanded', String(!v));
      layout();
    }
    function paintTop({ back, forward }) {
      const [a, b] = topBar.querySelectorAll('.pp-step');
      if (a) ((a.disabled = !back), (b.disabled = !forward));
    }
    // segurar mostra a peça sem os efeitos
    function compareBtn(label = tl('before')) {
      const b = iconOnly(PHONE_ICON.before, label);
      let since = 0;
      const tag = (v) => (b.classList.toggle('is-on', v), b.setAttribute('aria-pressed', String(v)), v ? (previewWrap.dataset.bare = tl('bare_')) : delete previewWrap.dataset.bare);
      const off = () => b.classList.contains('is-on') && (tag(false), update());
      const on = () => (tag(true), eng.setOptions({ stack: [], plan: null }));
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        if (b.classList.contains('is-on')) return void ((since = -1), off());
        since = performance.now();
        on();
      });
      // toque rápido deixa ligado até o próximo; segurar mostra só enquanto segura
      b.addEventListener('pointerup', () => since > 0 && performance.now() - since > 350 && off());
      for (const n of ['pointercancel', 'blur']) b.addEventListener(n, off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !e.repeat && (e.preventDefault(), on()));
      b.addEventListener('keyup', off);
      return b;
    }
    const show = (title, kids) => {
      closeSheet?.();
      const shut = openSheet(title, kids, tl('close'));
      closeSheet = () => ((closeSheet = null), shut());
    };
    // um botão da folha: fecha e faz (nessa ordem, pra o seletor de arquivo abrir)
    const sheetBtn = (label, fn, variant) => createButton({ label, variant, onClick: () => (closeSheet?.(), fn()) }).el;
    // apagar tudo pergunta numa folha à parte: embaixo, onde o dedo já está, fica o Cancelar
    const askWipe = () => show(tl('clearSure'), [sheetBtn(tl('clearAll'), clearAll, 'primary'), sheetBtn(tl('keepIt'), () => {})]);
    const wipeBtn = () => sheetBtn(tl('clearAll'), askWipe);
    function addSheet() {
      const img = filePick('image/*', (list) => here() && useFiles(list), true);
      const vid = filePick('video/*', ([f]) => here() && useVideo(f));
      show(tl('tab_add'), [
        img, vid,
        div('pp-duo', sheetBtn(tl('addPhoto').replace('+ ', ''), () => img.click(), 'primary'), sheetBtn(tl('addText').replace('+ ', ''), addText), sheetBtn(tl('addForm').replace('+ ', ''), addForm), sheetBtn(tl('newFill'), addFill), sheetBtn(tl('newDraw'), () => goTab('brush')), sheetBtn(tl('video'), () => vid.click()), sheetBtn(tl('camera'), () => goTab('cam')), ...(activeBrand()?.logo ? [sheetBtn(tl('myLogo'), addLogo)] : [])),
        sheetBtn(tl('overAll'), () => ((fxGroup = 'over'), (picking = true), goTab('fx'), buildSidebar())),
        wipeBtn(),
      ]);
    }
    function outSheet() {
      if (busyRec()) return;
      exportSec = createExportSection({ ratio: () => shownRatio, video: true, toTexture: makePng, from: 'studio', fixed: () => S.format === OWN && [outSize(), tl('sizeBy')], extra: exportExtras(), ...filmLength() });
      const svgBtn = createButton({ label: tl('svg'), onClick: () => saveSvg(svgBtn) });
      pngBtn = createButton({ label: imageName(), onClick: savePng });
      recBtn = createButton({ label: tl('record'), onClick: recordVideo });
      pngBtn.el.classList.add('dk-png');
      svgBtn.el.classList.add('dk-file');
      recBtn.el.classList.add('dk-video');
      show(tl('out'), [div('ob-dock-row pp-save', pngBtn.el, recBtn.el, svgBtn.el, makeGifBtn().el), ...loose(exportSec.el)]);
    }
    function moreSheet() {
      show(tl('moreMenu'), [
        history.el,
        div('pp-duo',
          sheetBtn(tl('stage'), goStage),
          sheetBtn(tl('daily'), () => (closeSheet?.(), openDaily())),
          sheetBtn(tl('variations'), openVariations),
          sheetBtn(tl('lucky'), lucky),
          sheetBtn(tl('toGallery'), () => openTab('gallery')),
          wipeBtn(),
          sheetBtn(tl(isSimple() ? 'goFull' : 'goSimple'), () => (closeSheet?.(), goSimple(!isSimple())))
        ),
      ]);
      history.refresh();
    }
    // as camadas como miniaturas: a da frente primeiro, com a linha dos efeitos
    function layerStrip() {
      const strip = roll('layers', 'pp-strip');
      for (const o of ordered()) {
        if (o === 'fx') {
          strip.append(div('pp-fxmark', tl('effects')));
          continue;
        }
        const i = S.layers.indexOf(o);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pp-thumb' + (i === sel || many.has(o) ? ' is-on' : '') + (o.on ? '' : ' is-off');
        b.setAttribute('aria-label', nameOf(o));
        b.setAttribute('aria-pressed', String(i === sel));
        b.append(layerThumb(o));
        b.addEventListener('click', () => {
          if (picks) alsoPick(i);
          else (onlyOne(), (sel = i), (cropping = false));
          stage.classList.add('ph-live');
          buildSidebar();
        });
        strip.append(b);
      }
      return strip;
    }
    function fxPanel() {
      const strip = roll('fx', 'pp-strip');
      const add = iconOnly(PHONE_ICON.add, tl('addFx').replace('+ ', ''), () => ((picking = !picking), buildSidebar()), 'pp-plus' + (picking ? ' is-on' : ''));
      add.setAttribute('aria-expanded', String(picking));
      strip.append(add);
      if (!S.stack.includes(openFx)) openFx = S.stack.at(-1) || null;
      S.stack.forEach((fx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pp-fxbtn' + (!picking && fx === openFx ? ' is-on' : '') + (fx.on ? '' : ' is-off');
        b.textContent = nm(FX[fx.id].n);
        b.setAttribute('aria-pressed', String(!picking && fx === openFx));
        b.addEventListener('click', () => ((openFx = fx), (picking = false), buildSidebar()));
        // tirar o efeito, à vista: o × mora dentro da ficha dele
        const x = document.createElement('button');
        x.type = 'button';
        x.className = 'pp-fxdel';
        x.setAttribute('aria-label', `${tl('remove')}: ${nm(FX[fx.id].n)}`);
        x.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>', 16);
        x.addEventListener('click', () => {
          const at = S.stack.indexOf(fx);
          if (at < 0) return;
          cutFx(fx);
          touched();
          buildSidebar();
          history.record();
        });
        strip.append(div('pp-fxchip' + (b.classList.contains('is-on') ? ' is-on' : ''), b, x));
      });
      if (picking || !openFx) {
        const chips = roll('groups', 'pp-chips');
        const mine = mineTiles();
        if (!mine.length && fxGroup === 'mine') fxGroup = GROUPS[0][0];
        for (const [g, ...name] of [...GROUPS, ...(mine.length ? [['mine', WORDS.pt.mine, WORDS.en.mine]] : [])]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pp-chip' + (g === fxGroup ? ' is-on' : '');
          b.innerHTML = GROUP_ICON[g];
          b.append(nm(name));
          b.setAttribute('aria-pressed', String(g === fxGroup));
          b.addEventListener('click', () => ((fxGroup = g), buildSidebar()));
          chips.append(b);
        }
        const tiles = roll('pick-' + fxGroup, 'pp-tiles');
        if (fxGroup === 'mine') tiles.append(...mine);
        EFFECTS.filter((e) => e.g === fxGroup).forEach((e) => {
          const cv = thumbCanvas('fx:' + e.id, 96, 72, () => ({ layers: baseLayers(), unit: 0.34, stack: demoOf(e.id) }));
          tiles.append(tileButton({ label: nm(e.n), canvas: cv, cls: 'ph-mini ph-fx', onClick: () => addFx(e.id) }));
        });
        return [strip, chips, div('pp-host', tiles)];
      }
      const fx = openFx;
      const i = S.stack.indexOf(fx);
      const card = fxCard(fx, i);
      const body = card.querySelector('.ph-card-body');
      const tools = body.querySelector('.ph-tools');
      const step = (d) => (moveFx(i, i + d), buildSidebar());
      const power = iconBtn(fx.on ? 'eye' : 'hide', tl('on'), () => ((fx.on = !fx.on), touched(), buildSidebar(), history.record()));
      const left = iconBtn('up', tl('fxBefore'), () => step(-1), 'pp-left');
      const right = iconBtn('up', tl('fxAfter'), () => step(1), 'pp-right');
      left.disabled = i === 0;
      right.disabled = i === S.stack.length - 1;
      tools.prepend(power, left, right);
      named(tl('acts'), shortNames(tools));
      const rest = [...body.children].filter((e) => e !== tools);
      const partsOf = FX[fx.id].parts;
      const inPart = partsOf && nowPart(fx) < partsOf.length;
      const mods = inPart || onFinish(fx) ? null : modBox(fx);
      if (mods) rest.push(named(tl('modulate'), mods));
      if (!partsOf) {
        // o Acabamento é uma página à parte: um botão no fim da fila, e outro pra voltar
        const go = (label, k) => createButton({ label, onClick: () => (partAt.set(fx.id, k), buildSidebar()) }).el;
        if (onFinish(fx)) return [strip, ...createPager(`fx-${fx.id}-fin`, toItems([go(tl('finBack'), 0), ...rest]), pick, 0, together(fx.id))];
        return [strip, ...createPager('fx-' + fx.id, toItems([tools, ...rest, ...(FX[fx.id].p.some((p) => p.fin) ? [go(nm(FINISH_NAME), 1)] : [])]), pick, 1, together(fx.id))];
      }
      const tabs = roll('parts-' + fx.id, 'pp-parts');
      [...partsOf, WORDS.pt && [WORDS.pt.ptAll, WORDS.en.ptAll]].forEach((x, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pp-part' + (k === nowPart(fx) ? ' is-on' : '');
        b.textContent = nm(x);
        b.setAttribute('aria-pressed', String(k === nowPart(fx)));
        b.addEventListener('click', () => (partAt.set(fx.id, k), buildSidebar()));
        tabs.append(b);
      });
      return [strip, tabs, ...createPager(`fx-${fx.id}-${nowPart(fx)}`, toItems(inPart ? rest : [tools, ...rest]), pick, inPart ? 0 : 1, together(fx.id))];
    }
    function phonePanel() {
      const l = S.layers[sel];
      if (tab === 'fx') return fxPanel();
      // os Nós são outro jeito de montar a peça: entram no lugar das abas
      if (tab === 'nodes') return [div('pp-host nd-host', nodes.build())];
      if (tab === 'layers' || tab === 'light') {
        const [stack, spot, adjust] = photoSection();
        if (tab === 'light') return [layerStrip(), ...createPager('light', looksFirst(toItems(loose(adjust))), pick, 0)];
        const see = iconBtn(l.on ? 'eye' : 'hide', tl(l.on ? 'hideL' : 'showL'), () => ((l.on = !l.on), update(), buildSidebar(), history.record()));
        const lock = iconBtn(l.lock ? 'lock' : 'open', tl(l.lock ? 'unlock' : 'lockL'), () => ((l.lock = !l.lock), update(), buildSidebar()), l.lock ? 'is-on' : '');
        if (chosen().length > 1) return [layerStrip(), div('pp-host', ...manyEls())];
        const acts = named(tl('acts'), div('pp-acts', see, S.layers.length > 1 ? manyBtn() : null, l.lock ? null : lock));
        shortNames(acts).append(bar);
        return [layerStrip(), ...createPager('layers', toItems([acts, ...stack.children, ...loose(spot), createButton({ label: tl('clearAll'), onClick: askWipe }).el]), pick)];
      }
      // a faixa das categorias e, embaixo, os presets da que está aberta
      const looksOf = () => { const all = loose(styleSection()); return all.slice(0, all.findIndex((e) => e.matches?.('.ph-grid') || e.querySelector?.('.ph-tile')) + 1); };
      if (tab === 'cam') {
        return [div('pp-host pp-camlooks', ...looksOf()), cam.el];
      }
      // texto escolhido: escrever, fonte e cor entram na frente, sem precisar do Avançado
      const wrote = isSimple() && isText(l) && !l.lock ? textControls(l).slice(0, 4) : [];
      if (tab === 'presets' && isSimple()) return createPager('easy', toItems([...wrote, named(tl('styles'), easyGrid()), ...easyKnobs()]), pick, 0);
      if (tab === 'presets') {
        const [posters, colors] = loose(posterSection());
        return createPager('presets', toItems([named(tl('styles'), div('pp-looks', ...looksOf())), named(tl('posters'), posters), colors]), pick);
      }
      if (tab === 'brush') {
        const tools = makeSelect({ label: tl('drag'), options: ['fxbrush', 'push', 'mesh', 'path', 'trail', 'stay', 'center', 'draw', 'pen', 'clone', 'heal', ...AREA, 'pick'].map((v) => ({ value: v, label: tl('b_' + v) })), value: S.drag, onChange: useTool }).el;
        tools.classList.add('pp-tools');
        // a ferramenta da mão fica à vista na faixa
        requestAnimationFrame(() => {
          const on = tools.querySelector('.is-on, .active, .selected, [aria-checked=true], [aria-pressed=true]');
          const row = on?.parentElement;
          if (row) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
        });
        const kit = toolEls();
        const items = toItems(kit);
        // conta-gotas, mão: não tem ajuste, só o que fazer
        return [tools, ...(items.length ? createPager('brush-' + S.drag, items, pick) : [div('pp-host', ...kit)])];
      }
      if (tab === 'colors') {
        const strip = roll('themes', 'pp-tiles pp-themes');
        for (const k of Object.keys(themes)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'pp-theme' + (patternState.themeKey === k ? ' is-on' : '');
          b.setAttribute('aria-pressed', String(patternState.themeKey === k));
          const dots = div('pp-dots');
          for (const c of themePreviewColorsFor(k, themes).slice(0, 4)) {
            const d = document.createElement('i');
            d.style.background = c;
            dots.append(d);
          }
          b.append(dots, document.createTextNode(t('theme_' + k)));
          b.addEventListener('click', () => (applyTheme(k, themes), update(), buildSidebar()));
          strip.append(b);
        }
        const box = (name, ...els) => named(name, div('pp-box', ...els));
        return createPager('colors', toItems([
          named(t('themeSectionTitle'), strip),
          box(tl('colors'), photoColors(), ...createPatternColors({ onChange: update, onRebuild: buildSidebar })),
          box(tl('harmony'), ...loose(createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }))),
          box(tl('shapes'), createPatternShapes({ onChange: update })),
        ]), pick);
      }
      // poucos ajustes e quase todos de ligar: em lista, com o nome do lado
      const list = (id, els) => {
        const box = div('pp-list', ...els);
        box.dataset.roll = 'list-' + id;
        return [box];
      };
      if (tab === 'motion') return list('motion', motionEls());
      if (tab === 'plan') return list('plan', loose(planSection()));
      const [shuf, lays, flip] = loose(laySection());
      return createPager('format', toItems([named(t('formatSectionTitle'), formatPick()), ...(S.format === OWN ? [named(tl('ownSize'), div('pp-box', ...pageEls()))] : []), named(tl('lays'), lays), shuf, flip, ...gridEls()]), pick);
    }
    function buildPhone() {
      // a janela encolheu com os Nós abertos, ou outra ferramenta tomou a vez
      if (isSimple() && !['presets', 'colors', 'format', 'motion'].includes(tab)) tab = 'presets';
      if (nodesOpen && tab === 'fx') tab = 'nodes';
      nodesOpen = tab === 'nodes';
      root.classList.toggle('is-folded', folded_);
      if (!topBar.firstChild || topBar.lang !== langNow()) {
        topBar.lang = langNow();
        const out = document.createElement('button');
        out.type = 'button';
        out.className = 'pp-out';
        out.textContent = tl('out');
        out.addEventListener('click', outSheet);
        topBar.replaceChildren(
          iconOnly(PHONE_ICON.undo, tl('undo'), () => history.back(), 'pp-step'),
          iconOnly(PHONE_ICON.redo, tl('redo'), () => history.forward(), 'pp-step'),
          compareBtn(),
          iconOnly(PHONE_ICON.more, tl('moreMenu'), moreSheet),
          out
        );
      }
      const panel = div('pp-panel pp-in-' + tab, ...phonePanel());
      const easy = isSimple();
      const names = easy ? ['presets', 'add', 'colors', 'format', 'motion'] : ['fx', 'add', 'presets', 'layers', 'light', 'cam', 'brush', 'colors', 'motion', 'format', 'plan'];
      const tabs = createTabBar(names.map((id) => ({ id, name: tl('tab_' + id) })), tab, (id) => (id === 'add' ? addSheet() : id === tab ? foldPanel(!folded_) : goTab(id)));
      // os dois jeitos de trabalhar, lado a lado, acima do painel
      const flip = div('nd-flip');
      flip.setAttribute('role', 'group');
      flip.setAttribute('aria-label', tl('ways'));
      for (const on of [false, true]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = PHONE_ICON[on ? 'nodes' : 'light'];
        b.append(tl(on ? 'tab_nodes' : 'toKnobs'));
        b.setAttribute('aria-pressed', String(on === nodesOpen));
        b.addEventListener('click', () => on !== nodesOpen && openNodes(on));
        flip.append(b);
      }
      // a troca Simples/Avançado mora no mesmo canto dos dois lados
      const swap = document.createElement('button');
      swap.type = 'button';
      swap.className = 'nd-ways';
      swap.textContent = tl(easy ? 'goFull' : 'toEasy');
      swap.addEventListener('click', () => goSimple(!easy));
      if (easy) flip.replaceChildren();
      flip.append(swap);
      flip.classList.toggle('is-easy', easy);
      sidebar.append(flip, panel, ...(nodesOpen ? [] : [tabs]));
      restoreScroll(sidebar);
      history.refresh();
      pumpThumbs();
    }
    // o teclado sobe por cima da página: o painel sobe junto
    const onKeyboard = () => {
      const v = window.visualViewport;
      if (!v || !phone.matches || !here()) return;
      const kb = Math.max(0, window.innerHeight - v.height - v.offsetTop);
      const was = typing;
      typing = kb > 120;
      root.style.setProperty('--kb', (typing ? kb : 0) + 'px');
      root.classList.toggle('is-typing', typing);
      if (was !== typing) layout();
    };
    window.visualViewport?.addEventListener('resize', onKeyboard);
    window.visualViewport?.addEventListener('scroll', onKeyboard);

    // painel mais alto, mais baixo ou recolhido: a imagem se ajusta ao que sobrou
    let panelH = 0;
    new ResizeObserver(() => {
      const h = phone.matches && here() ? sidebar.offsetHeight : 0;
      if (h === panelH) return;
      panelH = h;
      if (h && !typing) layout();
    }).observe(sidebar);

    // peça que veio pronta de outro modo: a folha fica do formato dela, sem cortar nada
    function fitFormat(a, l) {
      if (!(a > 0)) return;
      const ready = FORMATS.find((f) => Math.abs(f.ratio / a - 1) < 0.01);
      if (ready) S.format = ready.value;
      else {
        const [w, h] = sizeFor(a, 2160);
        S.format = OWN;
        S.page = cleanPage({ ...S.page, w, h, u: 'px' });
      }
      Object.assign(l, { zoom: 100, x: 0, y: 0, rot: 0, sx: 100, sy: 100, ...zeros(CROPS) });
      layout();
      update();
      buildSidebar();
      history.record();
    }
    const formatPick = () =>
      createFrameTilePicker({
        options: [{ ...fillOption(stage, previewWrap), ...(S.fill && { ratio: S.fill }) }, ...FORMATS, { value: OWN, ratio: Math.min(3, Math.max(0.3, S.page.w / S.page.h)), caption: tl('ownTile') }].map((f) => ({ value: f.value, ratio: f.ratio, caption: f.caption, label: f.caption })),
        value: S.format,
        onChange: (v) => {
          S.format = v;
          S.fill = 0;
          fixedAt = '';
          reflow = true;
          layout();
          reflow = false;
          holdFrame();
          update();
          buildSidebar();
        },
      }).el;
    // a folha livre: medida, unidade e qualidade de impressão
    function pageEls() {
      if (S.format !== OWN) return [];
      const p = S.page;
      const info = hint('');
      const say = () => {
        const { size, cut } = pagePixels(S.page);
        info.textContent = tl(cut ? 'sizeCut' : 'sizeOut').replace('{a}', size[0]).replace('{b}', size[1]);
      };
      const put = (next, whole) => {
        S.page = cleanPage(next);
        reflow = true;
        layout();
        reflow = false;
        update();
        say();
        if (whole) (buildSidebar(), history.record());
      };
      const field = (k, name) => {
        const el = textInput(tl(name), String(p[k]).replace('.', getLang() === 'en' ? '.' : ','), 7, 0, () => {});
        const inp = el.querySelector('input');
        inp.inputMode = 'decimal';
        // vale quando a pessoa termina de escrever: no meio, "1" de "1080" encolheria a folha
        const done = () => {
          const v = parseFloat(inp.value.replace(',', '.'));
          if (v > 0 && v !== S.page[k]) put({ ...S.page, [k]: v }, true);
          else inp.value = String(S.page[k]).replace('.', getLang() === 'en' ? '.' : ',');
        };
        inp.addEventListener('change', done);
        inp.addEventListener('focus', () => inp.select());
        inp.addEventListener('keydown', (e) => e.key === 'Enter' && inp.blur());
        return el;
      };
      say();
      return [
        div('ph-page-size', field('w', 'pageW'), iconBtn('flipH', tl('pageTurn'), () => put({ ...S.page, w: S.page.h, h: S.page.w }, true)), field('h', 'pageH')),
        createSegmented({ label: tl('unit'), options: ['px', 'cm'].map((v) => ({ value: v, label: tl('u_' + v) })), value: p.u, onChange: (u) => put(swapUnit(S.page, u), true) }).el,
        ...(p.u === 'cm' ? [createSegmented({ label: tl('dpi'), options: [72, 150, 300].map((v) => ({ value: String(v), label: tl('q_' + v) })), value: String(p.dpi), onChange: (v) => put({ ...S.page, dpi: +v }, true) }).el] : []),
        el(makeSelect({ label: tl('ready'), options: [{ value: '', label: tl('pickOne') }, ...PAGE_SIZES.map(([n], i) => ({ value: String(i), label: nm(n) }))], value: '', onChange: (v) => {
          if (v === '') return;
          const [, w, h, u] = PAGE_SIZES[+v];
          put({ ...S.page, w, h, u }, true);
        } })),
        info,
      ];
    }
    const easyMotion = () => [
      createToggleSwitch({ label: tl('move_'), value: S.motion, onChange: (v) => ((S.motion = v), (held = timeHeld = false), update(), buildSidebar(), history.record()) }).el,
      ...(S.motion ? [createSegmented({ label: tl('speed'), options: Object.keys(SPEEDS).map((v) => ({ value: v, label: tl(v) })), value: S.speed, onChange: (v) => ((S.speed = v), (S.secs = 0), update()) }).el] : []),
    ];
    function motionEls() {
      const els = easyMotion();
      if (S.motion) els.push(slider(S, 'amount', tl('amount'), 0, 100, 5, '%', 60));
      // só foto balança
      if (S.motion && pics().length) els.push(slider(S, 'drift', tl('drift'), 0, 100, 5, '%', 30));
      if (phone.matches) els.push(time.build());
      else {
        const b = createButton({ label: tl('timeline'), onClick: () => showTime(!timeOpen) }).el;
        b.classList.toggle('is-on', timeOpen);
        b.setAttribute('aria-pressed', String(timeOpen));
        els.push(b);
      }
      els.push(createButton({ label: tl('reel'), onClick: goReel }).el);
      return [...els, ...soundControls()];
    }

    function buildSidebar() {
      if (!here()) return;
      tiltCheck();
      root.classList.toggle('is-phone', phone.matches);
      document.body.classList.toggle('studio-phone', phone.matches);
      keepScroll(sidebar);
      const scrollTop = sidebar.scrollTop;
      const listTop = root.querySelector('.ph-layers')?.scrollTop || 0;
      const sideTop = side.querySelector('.ph-pane')?.scrollTop || 0;
      const wholeTop = side.scrollTop; // em janela baixa quem rola é o painel inteiro
      destroyers.forEach((d) => d());
      destroyers = [];
      clearThumbs();
      posterTiles = [];
      layTiles = [];
      sidebar.innerHTML = '';
      side.innerHTML = '';
      const simple = isSimple() && !phone.matches;
      root.classList.toggle('is-simple', simple);
      const single = narrow.matches || simple;
      side.hidden = single;
      paintTools();
      paintViewBar();
      paintStart();
      paintArea();
      paintBox();
      hands.paint();
      stage.classList.toggle('has-time', timeOpen && !phone.matches);
      root.classList.toggle('is-noding', nodesOpen && !phone.matches);
      stage.classList.toggle('has-nodes', nodesOpen && !phone.matches);
      if (!nodesOpen) stage.classList.remove('nd-side');
      roomNodes();
      if (phone.matches) return (panels.apply(), time.el.remove(), nodes.el.remove(), buildPhone());
      if (timeOpen) stage.append(time.build());
      else time.el.remove();
      if (nodesOpen) stage.append(nodes.build());
      else nodes.el.remove();
      handles.keepBar();
      placeCam();

      // tema trocado à mão: as barras seguem as cores dele
      const themeSelect = createPatternTheme({ themes, onChange: () => (update(), buildSidebar()) });
      destroyers.push(themeSelect.destroy);
      const tool = () => [sec(tl('b_' + S.drag), toolEls(), 'ph-tool')];
      exportSec = createExportSection({ ratio: () => shownRatio, video: true, toTexture: makePng, from: 'studio', fixed: () => S.format === OWN && [outSize(), tl('sizeBy')], extra: exportExtras(), open: true, ...filmLength() });
      const pages = {
        add: addEls,
        fx: () => [fxPicker(), planSection()],
        colors: () => [
          sec(t('themeSectionTitle'), [themeSelect.el, themeNote()].filter(Boolean), 'theme'),
          sec(tl('colors'), [photoColors(), ...createPatternColors({ onChange: update, onRebuild: buildSidebar })], 'colors'),
          createPatternHarmonySection({ onChange: update, onRebuild: buildSidebar }),
        ],
        motion: () => [div('ph-stack ph-motion', ...motionEls())],
        presets: () => [hint(tl('presetsHint')), styleSection(), posterSection(), dailyBox()],
        format: () => [createSection(t('formatSectionTitle'), [formatPick(), ...pageEls()], { id: 'format' }), sec(tl('gridT'), gridEls(), 'ph-gridsec', true), laySection()],
        export: () => [exportSec.el],
        ...(single ? { tune: tuneEls, layer: () => [layerTop(), ...layerPanes()] } : {}),
      };
      if (single && !simple) sidebar.append(...(S.drag === 'photo' ? [] : tool()));
      sidebar.append(simple ? simplePanel(themeSelect.el) : leftPanel(pages));
      if (!single) {
        if (sideTab === 'tool' && S.drag === 'photo') sideTab = 'layer';
        const right = rightPanel({ fx: tuneEls, layer: layerPanes, ...(S.drag === 'photo' ? {} : { tool }) });
        panels.low.replaceChildren(...(panels.isLow() ? [layerTop()] : []));
        side.append(...(panels.isLow() ? right : [layerTop(), panels.layersBar, ...right]));
      } else panels.low.replaceChildren();
      panels.word();
      panels.apply();

      recBtn = createButton({ label: tl('record'), variant: 'primary', onClick: recordVideo });
      paintRec();
      pngBtn = createButton({ label: imageName(), variant: 'primary', onClick: savePng });
      dragOut(pngBtn.el);
      const svgBtn = createButton({ label: tl('svg'), onClick: () => saveSvg(svgBtn) });
      sidebar.appendChild(
        createDock({
          history,
          lucky: createButton({ label: tl('lucky'), onClick: lucky }),
          make: [createButton({ label: tl('variations'), onClick: openVariations })],
          other: [svgBtn, makeGifBtn()],
          png: pngBtn,
          video: recBtn,
        })
      );
      history.refresh();
      sidebar.scrollTop = scrollTop;
      const open = side.querySelector('.ph-pane');
      if (open) open.scrollTop = sideTop;
      side.scrollTop = wholeTop;
      const rows = root.querySelector('.ph-layers');
      if (rows) {
        rows.scrollTop = listTop;
        const on = rows.querySelector('.is-on');
        if (on && (on.offsetTop < rows.scrollTop || on.offsetTop + on.offsetHeight > rows.scrollTop + rows.clientHeight)) rows.scrollTop = on.offsetTop - rows.clientHeight / 2;
      }
      markStyle();
      pumpThumbs();
    }

    eng.onReady(() => freshThumbs());
    eng.onBaked(pumpThumbs);
    if (push) eng.setPush(push);
    if (painted) eng.setPaint(painted);
    if (stayed) eng.setStay(stayed);
    if (isOpening()) S.fill = 0;
    if (isOpening() || (unborn && S.layers.length === 1 && S.layers[0].src === 'sample:' + START)) openCover(fillRatio(stage, previewWrap));
    unborn = false;
    if (S.fill && !isOpening()) fixedAt = '*';
    layout();
    S.layers.forEach((l) => l.src.startsWith('sample:') && eng.sample(l.src.slice(7)));
    if (isExample(S.layers)) eng.sample(OPEN_PHOTO); // as miniaturas dos efeitos usam a foto
    if (S.layers.some((l) => l.src === 'camera')) S.layers.forEach((l) => l.src === 'camera' && (l.src = 'sample:' + START));
    update();
    buildSidebar();
    if (phone.matches) layout();
    if (S.layers.some((l) => !isPiece(l) && !eng.hasMedia(l.src))) ensureAll();
    // a letra do Kata pode chegar depois do primeiro quadro
    document.fonts?.load('700 40px "Space Grotesk"').then(() => here() && (fontsNew(), update()), () => {});
    const firstRaf = requestAnimationFrame(layout);

    const onNarrow = () => here() && (closeSheet?.(), (S.drag = 'photo'), buildSidebar(), layout());
    narrow.addEventListener('change', onNarrow);
    phone.addEventListener('change', onNarrow);
    document.querySelector('.header-actions')?.prepend(topBar);
    let resizeRaf = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(layout);
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    const offStage = watchStage(stage, () => onResize());
    const offLang = onLangChange(() => {
      rulers.rename();
      buildSidebar();
      update();
    });
    cleanup = [
      () => ((push = eng.getPush()), (painted = eng.getPaint()), (stayed = eng.getStay())),
      () => (hands.cancel(true), time.stop()),
      () => clearInterval(linkTimer),
      () => handles.destroy(),
      () => panels.destroy(),
      () => closeVariations?.(true),
      offKeys,
      () => history.destroy(),
      () => window.removeEventListener('resize', onResize),
      () => narrow.removeEventListener('change', onNarrow),
      () => phone.removeEventListener('change', onNarrow),
      () => window.visualViewport?.removeEventListener('resize', onKeyboard),
      () => window.visualViewport?.removeEventListener('scroll', onKeyboard),
      () => (closeSheet?.(), topBar.remove(), document.body.classList.remove('studio-phone')),
      () => document.removeEventListener('fullscreenchange', onResize),
      offStage,
      offLang,
      offPaste,
      () => window.removeEventListener('paste', onPasteVideo),
      stopCamera,
      () => stageOn?.close(),
      stopSound,
      closeClip,
      clearThumbs,
      () => destroyers.forEach((d) => d()),
      () => nodes.destroy(),
      () => document.removeEventListener('keydown', onDelete),
      () => document.removeEventListener('keydown', onArrow),
      () => document.removeEventListener('keydown', onTool),
      () => window.removeEventListener('keydown', onHold, true),
      () => window.removeEventListener('keyup', onHold, true),
      () => window.removeEventListener('blur', onBlur),
      () => midi.off(),
      () => takeBack(),
      () => document.removeEventListener('pointerdown', onAway),
      () => window.removeEventListener('pointerup', onUp),
      () => window.removeEventListener('pointercancel', onUp),
      () => (cancelAnimationFrame(resizeRaf), cancelAnimationFrame(firstRaf), cancelAnimationFrame(thumbRaf), cancelAnimationFrame(lampRaf), cleanupTilt(), clearTimeout(planTimer), clearTimeout(thumbTimer), clearTimeout(wheelTimer)),
    ];
    // no site de outra pessoa: a foto dela entra no lugar da de exemplo
    async function lendPhoto(blob) {
      const { url, img } = await loadImageAsset(blob);
      URL.revokeObjectURL(url);
      if (!here()) return;
      eng.setMedia('photo:lote', img);
      S.layers.forEach((l) => l.src === 'sample:' + START && (l.src = 'photo:lote'));
      update();
    }
    // saiu sem mexer na capa: as outras abas ficam com a paleta que tinham
    leaving = () => {
      if (isOpening()) backHome();
      homeTheme = null;
    };
    const point = (x, y) => ((mouse[0] = x), (mouse[1] = y), lampAt(x, y), eng.invalidate());
    window.__kataStudio = { point, measure, leaveOpening, lendPhoto, goStage, openDaily, state: S, engine: eng, update, buildSidebar, layout, usePhoto, useVideo, lucky, shuffleLay, pickLay, clip: () => clip, hear: () => ear?.clip, mainLayer: () => S.layers.find((l) => !isPiece(l) && !l.copy), place, center: () => S.center, outSize, fileName, clearList: () => ({ all: [palette().bg, ...themeHex(), ...extraInks()], gone: [...clearInks()] }), busy: busyRec };
    loadFonts().then(() => here() && (fontsNew(), update(), buildSidebar(), checkFonts()));
    // veio de outra aba, parado ou animado: vira a primeira foto
    const sent = takePendingImage('studio');
    if (sent) {
      const was = isExample(S.layers) ? snap() : null;
      leaveOpening();
      sel = 0;
      Promise.resolve(isVideoFile(sent) ? useVideo(sent, 0) : usePhoto(sent, 0)).then((ok) => {
        if (!here()) return;
        if (ok === false && was) return restoreSnap(was);
        fitFormat(eng.media(S.layers[0].src)?.aspect, S.layers[0]);
      });
    } else if (!bare && untouched() && !history.arriving && !/=/.test(location.hash) && location.hash !== DAILY_HASH) bringLast();
    // a foto que ela abriu em outra aba entra no lugar do exemplo, nunca por cima de uma peça
    function untouched() {
      return isExample(S.layers) && history.isFresh();
    }
    async function bringLast() {
      if (wasReloaded() && (await loadWork('studio'))?.list?.length) return;
      if (!lastPhotoId()) return;
      previewWrap.classList.add('is-fetching');
      try {
        const blob = await lastPhoto();
        if (!blob || !here() || !untouched()) return;
        leaveOpening();
        await usePhoto(blob, 0);
      } finally {
        previewWrap.classList.remove('is-fetching');
      }
    }
    // pedido na Galeria ou por link
    if (takeDaily() || location.hash === DAILY_HASH) {
      if (location.hash === DAILY_HASH) window.history.replaceState(null, '', location.pathname);
      openDaily();
    }
    // uma vez por visita: solta fotos que nenhuma peça guardada usa mais
    if (!swept && !bare) {
      swept = true;
      Promise.all([listGallery(), workPhotos()])
        .then(([items, work]) => dropUnusedPhotos(new Set([...work, ...photoIdsIn(items.map((i) => i.snap)), ...photoIdsIn(S), ...keptLogo()])))
        .catch(() => {});
    }
  },

  unmount() {
    leaving?.();
    leaving = null;
    cleanup.forEach((f) => f?.());
    cleanup = [];
    engine?.dispose();
    engine = null;
  },
};

