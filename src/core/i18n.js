import { macWords } from './keys.js';
const STORAGE_KEY = 'gpg-lang';

const STRINGS = {
  pt: {
    stepPrev: 'anterior', stepNext: 'próximo',
    appTitle: 'Gerador de padrões, dither e arte geométrica',
    moduleLoadError: 'Não deu pra carregar esta aba. Confira a conexão e recarregue a página.',
    reloadPage: 'Recarregar',
    tabGridIcons: 'Azulejo',
    // o que cada modo faz, embaixo do nome no menu
    'line_grid-icons': 'Padrões com formas numa grade', 'line_mosaic': 'Padrão seamless pra tela e impressão', 'line_texture': 'Dither e halftone em foto e vídeo', 'line_object': 'Cubo, formas e scan em 3D', 'line_data': 'Gráficos a partir de CSV ou Excel', 'line_gradient': 'Gradiente animado com dither', 'line_illusion': 'Op art, moiré e labirintos', 'line_type': 'Lettering com formas', 'line_sound': 'Visualizador de áudio e microfone', 'line_video': 'Câmera e vídeo convertidos em formas', 'line_studio': 'Editor de imagem com camadas e efeitos', 'line_camera': 'Os efeitos do Studio ao vivo na câmera',
    comingSoonTab: 'Em breve',
    resultTitle: 'Resultado',
    fineControlLabel: 'Editar peça por peça',
    fineControlLabelShort: 'Peça por peça',

    referenceImageLabel: 'Referência de imagem',
    uploadImage: 'Enviar imagem',
    changeImage: 'Trocar imagem',
    removeImageButton: 'Remover',
    pasteHintStructure: 'Ou cole com Ctrl+V. A imagem vira o ícone.',
    useImageGuide: 'Seguir a imagem',
    drawButton: 'Desenhar',
    drawModalTitle: 'Desenhe uma forma',
    brushSizeLabel: 'Espessura do traço',
    clearDrawingButton: 'Limpar',
    cancelButton: 'Cancelar',
    useDrawingButton: 'Usar desenho',

    themeSectionTitle: 'Tema',
    themeLabel: 'Tema',
    customThemeLabel: 'Personalizado',
    previousTheme: 'Tema anterior',
    nextTheme: 'Próximo tema',

    presetsSectionTitle: 'Presets',
    presetNamePlaceholder: 'Nome do preset',
    savePresetButton: 'Salvar',
    deletePreset: 'Remover preset',
    shareCodeSectionTitle: 'Compartilhar',
    copyLinkButton: 'Copiar link',
    copyLinkButtonCopied: 'Link copiado!',
    linkAppliedToast: 'Azulejo aberto pelo link.',
    linkInvalidToast: 'Esse link não tem um azulejo que funcione.',
    undoToast: 'Desfeito',
    redoToast: 'Refeito',
    nothingToUndoToast: 'Nada pra desfazer',
    pngScaleLabel: 'Tamanho do PNG',
    pngScale1x: '1500 px',
    pngScale2x: '3000 px',
    pngScale4x: '6000 px',
    exportPngErrorToast: 'Não deu pra gerar o PNG. Tente um tamanho menor.',
    imageLoadErrorToast: 'Não deu pra abrir essa imagem. Tente PNG, JPG ou SVG.',
    shapeLoadErrorToast: 'Não deu pra usar esse ícone. Tente um SVG ou PNG com fundo transparente.',
    paletteExtractErrorToast: 'Não deu pra tirar as cores dessa imagem.',
    unexpectedErrorToast: 'Deu algum erro. Se continuar, recarregue a página.',
    luckyCuratedToast: 'Escolhido entre {n} sorteios',
    copyCodeButton: 'Copiar código',
    copyCodeButtonCopied: 'Copiado!',
    copyCodeButtonError: 'Não copiou',
    pasteCodePlaceholder: 'Cole um código',
    loadCodeButton: 'Abrir código',
    loadCodeButtonError: 'Esse código não funciona',

    structureSection: 'Grid',
    resolutionLabel: 'Resolução',
    densityLabel: 'Densidade',
    symmetryLabel: 'Simetria',
    symmetryTypeLabel: 'Tipo',
    symmetryDisabledNote: 'A simetria fica parada: o desenho segue a imagem.',
    symmetryDisabledGradientNote: 'Com o gradiente ligado, a simetria não funciona.',

    detailSectionTitle: 'Detalhe',
    detailLabel: 'Formas menores',
    detailGradientLabel: 'Onde ficam',
    detailGradientUniform: 'Em tudo',
    detailGradientEdge: 'Mais na borda',
    detailGradientCenter: 'Mais no meio',

    fillSectionTitle: 'Preenchimento',
    fillToggleLabel: 'Preenchimento',
    strokeToggleLabel: 'Contorno',
    strokeColorLabel: 'Cor do contorno',
    strokeWidthLabel: 'Espessura do contorno',
    gradientFillToggleLabel: 'Gradiente dentro das formas',
    gradientFillAngleLabel: 'Ângulo do gradiente',
    gradientStopsLabel: 'Cores do gradiente',
    gradientStopRemove: 'Remover cor',
    grainToggleLabel: 'Grão',
    grainIntensityLabel: 'Intensidade do grão',
    grainSizeLabel: 'Tamanho do grão',
    grainColorLabel: 'Cor do grão',
    rotationLabel: 'Rotação',

    gradientSectionTitle: 'Gradiente',
    gradientTypeLabel: 'Tipo',
    gradientTypeNone: 'Nenhum',
    gradientTypeLinear: 'Linear',
    gradientTypeRadial: 'Radial',
    gradientDirectionLabel: 'Direção',
    gradientStrengthLabel: 'Intensidade',
    gradientDisabledNote: 'O gradiente fica parado: o desenho segue a imagem.',
    'gradientDir_left-to-right': 'Da esquerda pra direita',
    'gradientDir_right-to-left': 'Da direita pra esquerda',
    'gradientDir_top-to-bottom': 'De cima pra baixo',
    'gradientDir_bottom-to-top': 'De baixo pra cima',
    'gradientDir_tl-to-br': 'Do canto de cima, à esquerda',
    'gradientDir_br-to-tl': 'Do canto de baixo, à direita',
    'gradientDir_tr-to-bl': 'Do canto de cima, à direita',
    'gradientDir_bl-to-tr': 'Do canto de baixo, à esquerda',
    'gradientRadial_center-out': 'Cheio no meio, vazio na borda',
    'gradientRadial_edge-out': 'Cheio na borda, vazio no meio',

    shapesSection: 'Formas',
    uploadShapeButton: 'Enviar um ícone seu',
    customShapeLabel: 'Seu ícone',
    removeCustomShape: 'Remover ícone',
    customShapeHint: 'Funciona melhor com um desenho simples, numa cor só: SVG ou imagem de 128 px.',

    colorsSection: 'Cores',
    paletteLabel: 'Paleta',
    backgroundColorLabel: 'Cor de fundo',
    paletteSwapLabel: 'Paletas prontas (só cores)',
    useSameImageLabel: 'Usar a mesma imagem de cima',
    colorImageLabel: 'Tirar as cores de uma imagem',
    removeColor: 'Remover cor',
    addColor: 'Adicionar cor',
    rotateColorsButton: 'Girar os tons',
    pastePalette: 'Colar paleta',
    copyPalette: 'Copiar cores',
    savePalette: 'Baixar paleta (.ase)',
    copiedPalette: 'Cores copiadas',
    pasteHint: 'Link do Coolors ou códigos de cor',
    pasteNone: 'Não achei nenhuma cor nesse texto.',

    harmonySectionTitle: 'Gerar paleta de uma cor',
    harmonyBaseColorLabel: 'Sua cor',
    harmonyCountLabel: 'Quantas cores a mais',
    harmonyKindLabel: 'Harmonia', harmony_mix: 'Mista', harmony_near: 'Análoga', harmony_against: 'Complementar', harmony_split: 'Complementar dividida', harmony_trio: 'Triádica', harmony_four: 'Tetrádica', harmony_one: 'Monocromática',
    generateHarmonyButton: 'Gerar paleta', themeEverywhere: 'O tema troca as cores em todos os modos.', newVersion: 'Saiu uma versão nova do Kata.', newVersionGo: 'Atualizar', newVersionLater: 'Depois',

    appearanceSection: 'Aparência',
    transparentBgLabel: 'Fundo transparente',
    blackIconLabel: 'Tudo preto',
    invertColorsLabel: 'Inverter cores',

    regenerateButton: 'Novo azulejo',
    variationsButton: 'Variações',
    luckyButton: 'Sorte',
    gallerySaveButton: 'Guardar na galeria',
    downloadedToast: 'Baixado:',
    galleryRemovedToast: 'Tirado da galeria',
    gallerySavedToast: 'Guardado na galeria',
    gallerySaveFailToast: 'Não deu pra guardar neste navegador',
    galleryOpenedToast: 'Aberto da galeria',
    tabGallery: 'Galeria',
    modesMenu: 'Modos',
    exportSvgButton: 'SVG',
    exportPngButton: 'PNG',
    // título da categoria "Exportar" no menu mobile (ver isMobileViewport,
    // grid-icons/index.js) — agrupa os 2 botões acima, que no mobile só
    // aparecem quando essa aba está selecionada (não mais em toda aba).
    exportSectionTitle: 'Exportar',
    // título curto da seção — a barra própria fora da sidebar (que usava
    // exportFrameLabel, mais longo) não existe mais; "Formato" sozinho já
    // basta como cabeçalho de seção, igual "Tema"/"Grade"/etc.
    formatSectionTitle: 'Formato',
    exportFrameLabel: 'Formato',
    exportFrame_square: 'Quadrado (1:1)',
    exportFrame_portrait: 'Retrato (4:5)',
    exportFrame_poster: 'Pôster (2:3)', exportFrame_paper: 'Folha (A4, A3)',
    exportFrame_story: 'Story (9:16)',
    exportFrame_landscape: 'Paisagem (16:9)',
    variationsLabel: 'Variações',
    historyLabel: 'Histórico',
    historyNone: 'As versões aparecem aqui quando você sorteia ou troca o padrão.',

    theme_blank: 'Limpo',
    theme_brand: 'Minha marca',
    editBrand: 'Editar minha marca',
    makeBrand: 'Criar minha marca',
    theme_kata: 'Kata',
    theme_tropical: 'Tropical',
    theme_nordico: 'Nórdico',
    theme_terracota: 'Terracota',
    theme_oceano: 'Oceano',
    theme_monocromatico: 'Monocromático',
    theme_neon: 'Neon',
    theme_sunset: 'Pôr do sol',
    theme_floresta: 'Floresta',
    theme_pastel: 'Pastel',
    theme_urbano: 'Urbano',
    theme_vintage: 'Vintage',
    theme_acidico: 'Ácido',
    theme_amonia: 'Amônia',
    theme_cromado: 'Cromado',
    theme_vulcanico: 'Vulcânico',
    theme_jacquard: 'Jacquard',
    theme_cianotipo: 'Cianótipo',
    theme_ameixa: 'Ameixa',
    theme_risografia: 'Risografia',
    theme_brinquedo: 'Brinquedo',
    theme_fachada: 'Fachada',
    theme_gel: 'Gel',
    theme_madras: 'Madras',
    theme_sinal: 'Sinal',
    theme_jujuba: 'Jujuba',
    theme_painel: 'Painel LED',
    theme_fosforo: 'Fósforo',
    theme_vinho: 'Vinho',
    theme_oficina: 'Oficina',
    theme_berinjela: 'Berinjela',
    theme_nacar: 'Nácar',
    theme_madrugada: 'Madrugada',
    theme_silicio: 'Silício',
    theme_relevo: 'Relevo',
    theme_degelo: 'Degelo',
    theme_quadrante: 'Quadrante',
    theme_pista: 'Pista',
    theme_recorte: 'Recorte',

    shape_square: 'Quadrado',
    shape_triangle: 'Triângulo',
    shape_diamond: 'Losango',
    shape_quarterCircle: 'Arco',
    shape_quarterCircleInverse: 'Arco invertido',
    shape_cross: 'Cruz',
    shape_ring: 'Anel',
    shape_dot: 'Ponto',
    shape_diagonalCross: 'Xis',
    shape_disc: 'Disco',
    shape_bowtie: 'Gravata',
    shape_lens: 'Lente',
    shape_cornerNotch: 'Canto cortado',
    shape_sparkle: 'Brilho',
    shape_prism: 'Prisma',
    shape_burst: 'Estouro',
    shape_asterisk: 'Asterisco',
    shape_hourglass: 'Ampulheta',
    shape_twinPeaks: 'Dois picos',
    shape_stripes: 'Listras',
    shape_stairs: 'Escada',
    shape_checker: 'Xadrezinho',
    shape_halftone: 'Retícula',
    shape_terrazzo: 'Granilite',
    shape_waves: 'Ondas',
    shape_arch: 'Portal',
    shape_leafs: 'Broto',
    shape_drop: 'Gota',
    shape_clover: 'Trevo',
    shape_moon: 'Lua',
    shape_pills: 'Pílulas',
    shape_scales: 'Escamas',
    shape_zigzag: 'Ziguezague',
    shape_circle: 'Círculo',

    'symmetry_none': 'Nenhuma',
    'symmetry_mirror-h': 'Espelho horizontal',
    'symmetry_mirror-full': 'Espelho nos dois eixos',
    'symmetry_rotational': 'Rotacional',

    tabMosaic: 'Mosaico',
    mosaicResultTitle: 'Mosaico',
    mosaicGridSection: 'Grid do mosaico',
    mosaicColumnsLabel: 'Colunas',
    mosaicRowsLabel: 'Linhas',
    mosaicGapLabel: 'Espaçamento',
    mosaicDensitySection: 'Densidade',
    mosaicUniformDensityLabel: 'Densidade das peças',
    mosaicMaskSection: 'Imagem que guia as peças',
    mosaicEnableGradientLabel: 'Gradiente de densidade',
    mosaicUseImageMaskLabel: 'Usar imagem como máscara',
    mosaicImageMaskHint: 'Cole (Ctrl+V) ou envie uma imagem em preto e branco. O branco fica cheio e o preto fica vazio.',
    mosaicDrawMaskLabel: 'Desenhar a máscara',
    mosaicShapeLabel: 'Forma',
    mosaicShape_linear: 'Linear',
    mosaicShape_radial: 'Radial',
    mosaicShape_reflected: 'Refletido',
    mosaicAngleLabel: 'Ângulo',
    mosaicRadialModeLabel: 'Direção',
    mosaicRadialCenterOut: 'Do centro pra fora',
    mosaicRadialEdgeOut: 'Da borda pra dentro',
    mosaicSmoothnessLabel: 'Suavizar transição',
    mosaicShuffleButton: 'Novo mosaico',
    mosaicOffset: 'Repetição',
    mosaicOffset_none: 'Reta',
    mosaicOffset_brick: 'Tijolo',
    mosaicOffset_drop: 'Half-drop',
    mosaicArrange: 'Arranjo',
    mosaicArrange_all: 'Livre',
    mosaicArrange_one: 'Iguais',
    mosaicArrange_fold: 'Dobrado',
    mosaicArrange_spin: 'Girando',
    mosaicArrange_pair: 'Xadrez',
    mosaicArrange_bands: 'Faixas',
    mosaicCells: 'Células por azulejo',
    mosaicAsTile: 'Do Azulejo',
    mosaicEvery: 'Todas',
    mosaicShapeCount: 'Formas na mistura',
    mosaicTileColors: 'Cores por azulejo',

    mosaicSeamlessSectionTitle: 'Padrão seamless',
    mosaicSeamlessLabel: 'Seamless',
    mosaicSeamlessGapHint: 'O grid acerta sozinho as colunas e linhas pra emenda não aparecer.',
    mosaicSeamlessMaskSourceHint: 'Com imagem ou desenho a emenda pode aparecer, então eles ficam desligados no modo Seamless.',
    mosaicSeamlessMaskShapeHint: 'O Linear dá um salto na emenda, então some no modo Seamless. Use Refletido ou Radial.',
    mosaicWorn: 'Ver em', mosaicWorn_flat: 'Repetição', mosaicWorn_cloth: 'Tecido', mosaicWorn_gift: 'Papel', mosaicWorn_wall: 'Parede', mosaicWornFail: 'Este aparelho não consegue mostrar essa cena.',
    mosaicPrint: 'Medida exata em cm', mosaicPrintWide: 'Largura de uma repetição', mosaicPrintDpi: 'DPI', mosaicPrintNote: 'A estampa inteira que você vê (1 rapport) sai com {a} × {b} cm, em {d} dpi.', mosaicPrintCut: 'A estampa inteira que você vê (1 rapport) sai com {a} × {b} cm. O navegador só chega a {d} dpi nesse tamanho. O SVG não tem limite.',
    mosaicExportAiHint: 'Baixa um PDF que abre no Illustrator com o padrão pronto pra virar swatch.',
    mosaicExportAiButton: 'Illustrator',
    mosaicSeamlessAxisLabel: 'Eixo',
    mosaicSeamlessAxisHorizontal: 'Horizontal',
    mosaicSeamlessAxisVertical: 'Vertical',

    tabVideo: 'Espelho',
    tabObject: 'Objeto',
    videoResultTitle: 'Espelho',
    videoSourceSection: 'Origem',
    videoUploadButton: 'Enviar vídeo',
    videoWebcamButton: 'Ligar câmera',
    videoWebcamStopButton: 'Desligar câmera',
    videoSourceHint: 'Este é um exemplo. Envie um vídeo ou ligue a câmera.',
    videoWebcamError: 'Não deu pra abrir a câmera. Libere o acesso no navegador.',
    videoGridSection: 'Grid',
    videoResolutionLabel: 'Resolução',
    videoShapeScaleLabel: 'Tamanho das formas',
    videoShapeSection: 'Forma',
    videoShapeLabel: 'Forma',
    videoShapeMixed: 'Misturada',
    videoColorSection: 'Cores',
    videoColorModeLabel: 'Cor',
    videoColorModeGrayscale: 'Uma cor',
    videoColorModeSource: 'Cores do vídeo',
    videoColorModePalette: 'Cores do tema',
    videoColorModeCustom: 'Escolher as cores',
    videoColorModeGradient: 'Gradiente',
    videoGradientLabel: 'Cores do gradiente',
    videoInkColorLabel: 'Cor das formas',
    videoRecordSection: 'Salvar',
    videoRecordButton: 'Vídeo',
    videoStopRecordButton: 'Parar',
    videoGifButton: 'GIF',
    videoStopGifButton: 'Parar',
    videoDownloadFrameButton: 'PNG',
    videoRecordingLabel: 'Gravando',
    videoEffectsSection: 'Simetria',
    videoTrailLabel: 'Rastro',
    videoFreezeButton: 'Pausar',
    videoUnfreezeButton: 'Continuar',
    videoCameraLabel: 'Câmera',

    tabSound: 'Som',
    soundResultTitle: 'Som',
    soundSourceSection: 'Origem',
    soundUploadButton: 'Enviar áudio',
    soundCancelButton: 'Cancelar',
    // "Mic" (não "microfone" por extenso) — no botão ao lado de "Enviar
    // áudio"/"Ativar câmera" (Espelho), o rótulo comprido quebrava em 2
    // linhas (a fileira reparte a largura igual entre os 2 botões, ver
    // .vt-source-row em style.css), deixando o botão bem mais alto/gordo
    // que o do Espelho — o padrão que essa aba deveria seguir.
    soundMicButton: 'Ligar mic',
    soundMicStopButton: 'Desligar mic',
    soundSourceHint: 'Este é um exemplo. Envie um áudio ou ligue o microfone.',
    soundMicError: 'Não deu pra abrir o microfone. Libere o acesso no navegador.',
    soundMicDeviceLabel: 'Microfone',
    soundAudioSection: 'Áudio',
    soundSensitivityLabel: 'Sensibilidade',
    soundColorResponseLabel: 'Quanto a cor muda',
    soundSmoothingLabel: 'Suavização',
    soundScrollAxisLabel: 'Barras',
    soundScrollAxisVertical: 'Em pé, sobem de baixo',
    soundScrollAxisHorizontal: 'Deitadas, crescem da esquerda',
    soundPlayButton: 'Tocar',
    soundPauseButton: 'Pausar',
    soundProgressLabel: 'Progresso',
    soundVolumeLabel: 'Volume',
    soundVolumeButton: 'Volume',
    soundRewindButton: 'Voltar 15s',
    soundForwardButton: 'Avançar 15s',
    soundRepeatButton: 'Repetir',

    tabGradient: 'Gradiente',
    tabData: 'Dataviz',
    tabIllusion: 'Labirinto',
    tabTexture: 'Textura',
    tabStudio: 'Studio',
    tabCamera: 'Câmera',
    tabType: 'Fontes',
    gradientFrameFull: 'Tela inteira',
    frameFullShort: 'Tela',
    gradientScaleLabel: 'Densidade das manchas',
    gradientTurbulenceLabel: 'Turbulência',
    gradientSpeedLabel: 'Velocidade',
  },
  en: {
    stepPrev: 'previous', stepNext: 'next',
    appTitle: 'Pattern, dither and geometric art maker',
    moduleLoadError: 'This tab didn’t load. Check your internet and reload the page.',
    reloadPage: 'Reload',
    tabGridIcons: 'Tile',
    'line_grid-icons': 'Patterns from shapes on a grid', 'line_mosaic': 'Seamless patterns for screen and print', 'line_texture': 'Dither and halftone for photo and video', 'line_object': '3D cube, shapes and scans', 'line_data': 'Charts from CSV or Excel', 'line_gradient': 'Animated gradients with dither', 'line_illusion': 'Op art, moiré and mazes', 'line_type': 'Lettering made of shapes', 'line_sound': 'Audio and mic visualizer', 'line_video': 'Camera and video converted to shapes', 'line_studio': 'Image editor with layers and effects', 'line_camera': 'Studio effects live on your camera',
    comingSoonTab: 'Coming soon',
    resultTitle: 'Result',
    fineControlLabel: 'Edit piece by piece',
    fineControlLabelShort: 'Piece by piece',

    referenceImageLabel: 'Reference image',
    uploadImage: 'Upload image',
    changeImage: 'Change image',
    removeImageButton: 'Remove',
    pasteHintStructure: 'Or paste with Ctrl+V. The image becomes the icon.',
    useImageGuide: 'Follow the image',
    drawButton: 'Draw',
    drawModalTitle: 'Draw a shape',
    brushSizeLabel: 'Brush size',
    clearDrawingButton: 'Clear',
    cancelButton: 'Cancel',
    useDrawingButton: 'Use drawing',

    themeSectionTitle: 'Theme',
    themeLabel: 'Theme',
    customThemeLabel: 'Custom',
    previousTheme: 'Previous theme',
    nextTheme: 'Next theme',

    presetsSectionTitle: 'Presets',
    presetNamePlaceholder: 'Preset name',
    savePresetButton: 'Save',
    deletePreset: 'Remove preset',
    shareCodeSectionTitle: 'Share',
    copyLinkButton: 'Copy link',
    copyLinkButtonCopied: 'Link copied!',
    linkAppliedToast: 'Tile opened from the link.',
    linkInvalidToast: 'That link doesn’t have a tile that works.',
    undoToast: 'Undone',
    redoToast: 'Redone',
    nothingToUndoToast: 'Nothing to undo',
    pngScaleLabel: 'PNG size',
    pngScale1x: '1500 px',
    pngScale2x: '3000 px',
    pngScale4x: '6000 px',
    exportPngErrorToast: 'Couldn’t make the PNG. Try a smaller size.',
    imageLoadErrorToast: 'Couldn’t open that image. Try PNG, JPG or SVG.',
    shapeLoadErrorToast: 'Couldn’t use that icon. Try an SVG or a PNG with a transparent background.',
    paletteExtractErrorToast: 'Couldn’t take the colors from that image.',
    unexpectedErrorToast: 'Something broke. If it keeps happening, reload the page.',
    luckyCuratedToast: 'Picked from {n} draws',
    copyCodeButton: 'Copy code',
    copyCodeButtonCopied: 'Copied!',
    copyCodeButtonError: 'Didn’t copy',
    pasteCodePlaceholder: 'Paste a code',
    loadCodeButton: 'Open code',
    loadCodeButtonError: 'That code doesn’t work',

    structureSection: 'Grid',
    resolutionLabel: 'Resolution',
    densityLabel: 'Density',
    symmetryLabel: 'Symmetry',
    symmetryTypeLabel: 'Type',
    symmetryDisabledNote: 'Symmetry is off: the drawing follows your image.',
    symmetryDisabledGradientNote: 'Symmetry doesn’t work while the gradient is on.',

    detailSectionTitle: 'Detail',
    detailLabel: 'Smaller shapes',
    detailGradientLabel: 'Where they go',
    detailGradientUniform: 'Everywhere',
    detailGradientEdge: 'More at the edge',
    detailGradientCenter: 'More in the middle',

    fillSectionTitle: 'Fill',
    fillToggleLabel: 'Fill',
    strokeToggleLabel: 'Stroke',
    strokeColorLabel: 'Stroke color',
    strokeWidthLabel: 'Stroke width',
    gradientFillToggleLabel: 'Gradient inside the shapes',
    gradientFillAngleLabel: 'Gradient angle',
    gradientStopsLabel: 'Gradient colors',
    gradientStopRemove: 'Remove color',
    grainToggleLabel: 'Grain',
    grainIntensityLabel: 'Grain intensity',
    grainSizeLabel: 'Grain size',
    grainColorLabel: 'Grain color',
    rotationLabel: 'Rotation',

    gradientSectionTitle: 'Gradient',
    gradientTypeLabel: 'Type',
    gradientTypeNone: 'None',
    gradientTypeLinear: 'Linear',
    gradientTypeRadial: 'Radial',
    gradientDirectionLabel: 'Direction',
    gradientStrengthLabel: 'Strength',
    gradientDisabledNote: 'The gradient is off: the drawing follows your image.',
    'gradientDir_left-to-right': 'Left to right',
    'gradientDir_right-to-left': 'Right to left',
    'gradientDir_top-to-bottom': 'Top to bottom',
    'gradientDir_bottom-to-top': 'Bottom to top',
    'gradientDir_tl-to-br': 'From the top left corner',
    'gradientDir_br-to-tl': 'From the bottom right corner',
    'gradientDir_tr-to-bl': 'From the top right corner',
    'gradientDir_bl-to-tr': 'From the bottom left corner',
    'gradientRadial_center-out': 'Full in the middle, empty at the edge',
    'gradientRadial_edge-out': 'Full at the edge, empty in the middle',

    shapesSection: 'Shapes',
    uploadShapeButton: 'Upload your own icon',
    customShapeLabel: 'Your icon',
    removeCustomShape: 'Remove icon',
    customShapeHint: 'Works best with a simple, one-color drawing: SVG or a 128 px image.',

    colorsSection: 'Colors',
    paletteLabel: 'Palette',
    backgroundColorLabel: 'Background color',
    paletteSwapLabel: 'Ready palettes (colors only)',
    useSameImageLabel: 'Use the same image as above',
    colorImageLabel: 'Take the colors from an image',
    removeColor: 'Remove color',
    addColor: 'Add color',
    rotateColorsButton: 'Shift the hues',
    pastePalette: 'Paste palette',
    copyPalette: 'Copy colors',
    savePalette: 'Download palette (.ase)',
    copiedPalette: 'Colors copied',
    pasteHint: 'Coolors link or color codes',
    pasteNone: 'I couldn’t find any colors in that text.',

    harmonySectionTitle: 'Build a palette from one color',
    harmonyBaseColorLabel: 'Your color',
    harmonyCountLabel: 'How many extra colors',
    harmonyKindLabel: 'Harmony', harmony_mix: 'Mixed', harmony_near: 'Analogous', harmony_against: 'Complementary', harmony_split: 'Split complementary', harmony_trio: 'Triadic', harmony_four: 'Tetradic', harmony_one: 'Monochromatic',
    generateHarmonyButton: 'Generate palette', themeEverywhere: 'The theme changes the colors in every mode.', newVersion: 'A new version of Kata is out.', newVersionGo: 'Update', newVersionLater: 'Later',

    appearanceSection: 'Appearance',
    transparentBgLabel: 'Transparent background',
    blackIconLabel: 'All black',
    invertColorsLabel: 'Invert colors',

    regenerateButton: 'New tile',
    variationsButton: 'Variations',
    luckyButton: 'Lucky',
    gallerySaveButton: 'Save to gallery',
    downloadedToast: 'Downloaded:',
    galleryRemovedToast: 'Removed from the gallery',
    gallerySavedToast: 'Saved to the gallery',
    gallerySaveFailToast: "Couldn't save in this browser",
    galleryOpenedToast: 'Opened from the gallery',
    tabGallery: 'Gallery',
    modesMenu: 'Modes',
    exportSvgButton: 'SVG',
    exportPngButton: 'PNG',
    exportSectionTitle: 'Export',
    // título curto da seção — a barra própria fora da sidebar (que usava
    // exportFrameLabel, mais longo) não existe mais; "Formato" sozinho já
    // basta como cabeçalho de seção, igual "Tema"/"Grade"/etc.
    formatSectionTitle: 'Format',
    exportFrameLabel: 'Format',
    exportFrame_square: 'Square (1:1)',
    exportFrame_portrait: 'Portrait (4:5)',
    exportFrame_poster: 'Poster (2:3)', exportFrame_paper: 'Paper (A4, A3)',
    exportFrame_story: 'Story (9:16)',
    exportFrame_landscape: 'Landscape (16:9)',
    variationsLabel: 'Variations',
    historyLabel: 'History',
    historyNone: 'Versions show up here when you shuffle or change the pattern.',

    theme_blank: 'Blank',
    theme_brand: 'My brand',
    editBrand: 'Edit my brand',
    makeBrand: 'Create my brand',
    theme_kata: 'Kata',
    theme_tropical: 'Tropical',
    theme_nordico: 'Nordic',
    theme_terracota: 'Terracotta',
    theme_oceano: 'Ocean',
    theme_monocromatico: 'Monochrome',
    theme_neon: 'Neon',
    theme_sunset: 'Sunset',
    theme_floresta: 'Forest',
    theme_pastel: 'Pastel',
    theme_urbano: 'Urban',
    theme_vintage: 'Vintage',
    theme_acidico: 'Acidic',
    theme_amonia: 'Ammonia',
    theme_cromado: 'Chromed',
    theme_vulcanico: 'Volcanic',
    theme_jacquard: 'Jacquard',
    theme_cianotipo: 'Cyanotype',
    theme_ameixa: 'Plum',
    theme_risografia: 'Risograph',
    theme_brinquedo: 'Toy blocks',
    theme_fachada: 'Facade',
    theme_gel: 'Gel',
    theme_madras: 'Madras',
    theme_sinal: 'Signal',
    theme_jujuba: 'Gumdrop',
    theme_painel: 'LED panel',
    theme_fosforo: 'Phosphor',
    theme_vinho: 'Wine',
    theme_oficina: 'Garage',
    theme_berinjela: 'Eggplant',
    theme_nacar: 'Mother of pearl',
    theme_madrugada: 'Before dawn',
    theme_silicio: 'Silicon',
    theme_relevo: 'Contour',
    theme_degelo: 'Thaw',
    theme_quadrante: 'Quadrant',
    theme_pista: 'Dance floor',
    theme_recorte: 'Cutout',

    shape_square: 'Square',
    shape_triangle: 'Triangle',
    shape_diamond: 'Diamond',
    shape_quarterCircle: 'Arc',
    shape_quarterCircleInverse: 'Inverse arc',
    shape_cross: 'Cross',
    shape_ring: 'Ring',
    shape_dot: 'Dot',
    shape_diagonalCross: 'Cross (X)',
    shape_disc: 'Disc',
    shape_bowtie: 'Bowtie',
    shape_lens: 'Lens',
    shape_cornerNotch: 'Cut corner',
    shape_sparkle: 'Sparkle',
    shape_prism: 'Prism',
    shape_burst: 'Burst',
    shape_asterisk: 'Asterisk',
    shape_hourglass: 'Hourglass',
    shape_twinPeaks: 'Twin peaks',
    shape_stripes: 'Stripes',
    shape_stairs: 'Stairs',
    shape_checker: 'Small checks',
    shape_halftone: 'Halftone dots',
    shape_terrazzo: 'Terrazzo',
    shape_waves: 'Waves',
    shape_arch: 'Archway',
    shape_leafs: 'Sprout',
    shape_drop: 'Drop',
    shape_clover: 'Clover',
    shape_moon: 'Moon',
    shape_pills: 'Pills',
    shape_scales: 'Fish scales',
    shape_zigzag: 'Zigzag',
    shape_circle: 'Circle',

    'symmetry_none': 'None',
    'symmetry_mirror-h': 'Horizontal mirror',
    'symmetry_mirror-full': 'Mirror on both axes',
    'symmetry_rotational': 'Rotational',

    tabMosaic: 'Mosaic',
    mosaicResultTitle: 'Mosaic',
    mosaicGridSection: 'Mosaic grid',
    mosaicColumnsLabel: 'Columns',
    mosaicRowsLabel: 'Rows',
    mosaicGapLabel: 'Spacing',
    mosaicDensitySection: 'Density',
    mosaicUniformDensityLabel: 'Shape density',
    mosaicMaskSection: 'Image that places the pieces',
    mosaicEnableGradientLabel: 'Density gradient',
    mosaicUseImageMaskLabel: 'Use an image as mask',
    mosaicImageMaskHint: 'Paste (Ctrl+V) or upload a black and white image. White gets filled, black stays empty.',
    mosaicDrawMaskLabel: 'Draw the mask',
    mosaicShapeLabel: 'Shape',
    mosaicShape_linear: 'Linear',
    mosaicShape_radial: 'Radial',
    mosaicShape_reflected: 'Reflected',
    mosaicAngleLabel: 'Angle',
    mosaicRadialModeLabel: 'Direction',
    mosaicRadialCenterOut: 'From the middle out',
    mosaicRadialEdgeOut: 'From the edge in',
    mosaicSmoothnessLabel: 'Soft change',
    mosaicShuffleButton: 'New mosaic',
    mosaicOffset: 'Repeat',
    mosaicOffset_none: 'Straight',
    mosaicOffset_brick: 'Brick',
    mosaicOffset_drop: 'Half-drop',
    mosaicArrange: 'Layout',
    mosaicArrange_all: 'Free',
    mosaicArrange_one: 'Same',
    mosaicArrange_fold: 'Folded',
    mosaicArrange_spin: 'Spinning',
    mosaicArrange_pair: 'Checker',
    mosaicArrange_bands: 'Bands',
    mosaicCells: 'Cells per tile',
    mosaicAsTile: 'From Tile',
    mosaicEvery: 'All',
    mosaicShapeCount: 'Shapes in the mix',
    mosaicTileColors: 'Colors per tile',

    mosaicSeamlessSectionTitle: 'Seamless pattern',
    mosaicSeamlessLabel: 'Seamless',
    mosaicSeamlessGapHint: 'The grid picks the right number of columns and rows so the seam never shows.',
    mosaicSeamlessMaskSourceHint: 'An image or a drawing can show the seam, so both stay off in Seamless.',
    mosaicSeamlessMaskShapeHint: 'Linear jumps at the seam, so it hides in Seamless. Use Reflected or Radial.',
    mosaicWorn: 'See it on', mosaicWorn_flat: 'Repeat', mosaicWorn_cloth: 'Fabric', mosaicWorn_gift: 'Paper', mosaicWorn_wall: 'Wall', mosaicWornFail: 'This device can’t show this scene.',
    mosaicPrint: 'Exact size in cm', mosaicPrintWide: 'Width of one repeat', mosaicPrintDpi: 'DPI', mosaicPrintNote: 'The whole pattern you see (1 repeat) is {a} × {b} cm at {d} dpi.', mosaicPrintCut: 'The whole pattern you see (1 repeat) is {a} × {b} cm. The browser only reaches {d} dpi at this size. SVG has no limit.',
    mosaicExportAiHint: 'Downloads a PDF that opens in Illustrator with the pattern ready to become a swatch.',
    mosaicExportAiButton: 'Illustrator',
    mosaicSeamlessAxisLabel: 'Axis',
    mosaicSeamlessAxisHorizontal: 'Horizontal',
    mosaicSeamlessAxisVertical: 'Vertical',

    tabVideo: 'Mirror',
    tabObject: 'Object',
    videoResultTitle: 'Mirror',
    videoSourceSection: 'Source',
    videoUploadButton: 'Upload video',
    videoWebcamButton: 'Turn on camera',
    videoWebcamStopButton: 'Turn off camera',
    videoSourceHint: 'This is an example. Upload a video or turn on the camera.',
    videoWebcamError: 'Couldn’t open the camera. Allow it in your browser.',
    videoGridSection: 'Grid',
    videoResolutionLabel: 'Resolution',
    videoShapeScaleLabel: 'Shape size',
    videoShapeSection: 'Shape',
    videoShapeLabel: 'Shape',
    videoShapeMixed: 'Mixed',
    videoColorSection: 'Colors',
    videoColorModeLabel: 'Color',
    videoColorModeGrayscale: 'One color',
    videoColorModeSource: 'Video colors',
    videoColorModePalette: 'Theme colors',
    videoColorModeCustom: 'Pick the colors',
    videoColorModeGradient: 'Gradient',
    videoGradientLabel: 'Gradient colors',
    videoInkColorLabel: 'Shape color',
    videoRecordSection: 'Save',
    videoRecordButton: 'Video',
    videoStopRecordButton: 'Stop',
    videoGifButton: 'GIF',
    videoStopGifButton: 'Stop',
    videoDownloadFrameButton: 'PNG',
    videoRecordingLabel: 'Recording',
    videoEffectsSection: 'Symmetry',
    videoTrailLabel: 'Trail',
    videoFreezeButton: 'Pause',
    videoUnfreezeButton: 'Resume',
    videoCameraLabel: 'Camera',

    tabSound: 'Sound',
    soundResultTitle: 'Sound',
    soundSourceSection: 'Source',
    soundUploadButton: 'Upload audio',
    soundCancelButton: 'Cancel',
    soundMicButton: 'Turn on mic',
    soundMicStopButton: 'Turn off mic',
    soundSourceHint: 'This is an example. Upload audio or turn on the microphone.',
    soundMicError: 'Couldn’t open the microphone. Allow it in your browser.',
    soundMicDeviceLabel: 'Microphone',
    soundAudioSection: 'Audio',
    soundSensitivityLabel: 'Sensitivity',
    soundColorResponseLabel: 'How much the color changes',
    soundSmoothingLabel: 'Smoothing',
    soundScrollAxisLabel: 'Bars',
    soundScrollAxisVertical: 'Upright, rising from the bottom',
    soundScrollAxisHorizontal: 'Sideways, growing from the left',
    soundPlayButton: 'Play',
    soundPauseButton: 'Pause',
    soundProgressLabel: 'Progress',
    soundVolumeLabel: 'Volume',
    soundVolumeButton: 'Volume',
    soundRewindButton: 'Back 15s',
    soundForwardButton: 'Forward 15s',
    soundRepeatButton: 'Repeat',

    tabGradient: 'Gradient',
    tabData: 'Dataviz',
    tabIllusion: 'Maze',
    tabTexture: 'Texture',
    tabStudio: 'Studio',
    tabCamera: 'Camera',
    tabType: 'Type',
    gradientFrameFull: 'Full screen',
    frameFullShort: 'Screen',
    gradientScaleLabel: 'Blob density',
    gradientTurbulenceLabel: 'Turbulence',
    gradientSpeedLabel: 'Speed',
  },
};
macWords(STRINGS);

export function readStoredLang() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch (err) {
    return null;
  }
}

// Em que idioma abrir: o que a pessoa já escolheu, o do link (?lang=en, usado
// pelas páginas em inglês), o do navegador. Quem não lê português cai no inglês.
const known = (lang) => lang === 'ja' || !!STRINGS[lang];
function firstLang() {
  const chosen = readStoredLang();
  if (known(chosen)) return chosen;
  if (typeof document === 'undefined') return 'pt'; // testes e workers
  const asked = new URLSearchParams(location.search).get('lang');
  if (known(asked)) {
    try {
      localStorage.setItem(STORAGE_KEY, asked);
    } catch (err) {
      // vale só nesta visita
    }
    return asked;
  }
  const own = navigator.language || 'pt';
  return /^pt/i.test(own) ? 'pt' : /^ja/i.test(own) ? 'ja' : 'en';
}

let currentLang = firstLang();
const listeners = new Set();

// <html lang> acompanha o idioma escolhido — leitor de tela pronuncia com
// o sotaque certo, tradutor automático do navegador não oferece traduzir
// inglês "pra inglês", e hifenização/aspas seguem a língua real da UI.
// pt → pt-BR (o que o index.html já declarava); en → en.
const HTML_LANG = { pt: 'pt-BR', en: 'en', ja: 'ja' };
function syncDocumentLang(lang) {
  // as páginas de texto têm língua própria: data-fixed avisa pra não trocar
  if (typeof document !== 'undefined' && !document.documentElement.dataset?.fixed) document.documentElement.lang = HTML_LANG[lang] ?? lang;
}
syncDocumentLang(currentLang);

// no celular não há mouse nem teclado: cada aba troca aqui os textos que falam deles
export function forTouch(L, words) {
  if (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse), (max-width: 768px)').matches) return;
  for (const [lang, w] of Object.entries(words)) Object.assign(L[lang], w);
}

forTouch(STRINGS, {
  pt: { pasteHintStructure: 'A imagem vira o ícone.', mosaicImageMaskHint: 'Envie uma imagem em preto e branco. O branco fica cheio e o preto fica vazio.' },
  en: { pasteHintStructure: 'The image becomes the icon.', mosaicImageMaskHint: 'Upload a black and white image. White gets filled, black stays empty.' },
});

// ---- japonês ----
// Não tem tabela própria: é o texto em inglês procurado num dicionário só
// (core/ja.js), que só baixa pra quem usa. Sem tradução, fica o inglês.
let book = null;
/** baixa o dicionário, se a língua aberta precisar dele. */
export async function readyLang(lang = currentLang) {
  if (lang === 'ja' && !book) book = (await import('./ja.js')).default;
}
/** um texto em inglês → como ele aparece na língua aberta. */
export const say = (s) => (currentLang === 'ja' && book && typeof s === 'string' ? book[s] ?? s : s);
/** [pt, en] → o texto na língua aberta. */
export const pick = (pair) => (currentLang === 'pt' ? pair?.[0] : currentLang === 'ja' && book ? book[`@${pair?.[0]}|${pair?.[1]}`] ?? say(pair?.[1]) : pair?.[1]);
// frase com número dentro: acha a tradução com marcadores e põe os números
const phrase = (f) => (...a) => {
  let key = '';
  try {
    key = f(...['{0}', '{1}', '{2}']);
  } catch {}
  const to = typeof key === 'string' && book?.[key];
  return to ? to.replace(/\{(\d)\}/g, (_, i) => a[i] ?? '') : say(f(...a));
};
const deep = (v) => (typeof v === 'string' ? say(v) : typeof v === 'function' ? phrase(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
const spoken = new WeakMap();
/** { pt: {...}, en: {...} } → a tabela da língua aberta. */
export function words(L) {
  if (currentLang !== 'ja') return L[currentLang] || L.pt;
  if (!book || typeof L.en === 'string' || Array.isArray(L.en)) return deep(L.en);
  if (!spoken.has(L)) spoken.set(L, new Proxy(L.en, { get: (o, k) => (typeof o[k] === 'string' && book[`@${String(k)}|${o[k]}`]) || deep(o[k]) }));
  return spoken.get(L);
}

export function t(key) {
  return words(STRINGS)[key] ?? STRINGS.pt[key] ?? key;
}

/** a língua em que os textos estão escritos no código: 'pt' ou 'en'. */
export function getLang() {
  return currentLang === 'pt' ? 'pt' : 'en';
}
/** a língua que a pessoa escolheu: 'pt', 'en' ou 'ja'. */
export const langNow = () => currentLang;

/** pra data e número por extenso. */
export const dateLang = () => ({ pt: 'pt-BR', en: 'en-US', ja: 'ja-JP' })[currentLang];

export const LANGS = [['pt', 'PT', 'Português'], ['en', 'EN', 'English'], ['ja', '日本語', '日本語']];

export function setLang(lang) {
  if (!known(lang) || lang === currentLang) return;
  // sem internet pra baixar o dicionário: continua na língua de antes
  if (lang === 'ja' && !book) return readyLang(lang).then(() => setLang(lang), () => {});
  currentLang = lang;
  syncDocumentLang(lang);
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (err) {
    // ignore
  }
  listeners.forEach((cb) => cb(lang));
}

export function onLangChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

