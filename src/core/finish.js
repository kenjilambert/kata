// Acabamento: passa por cima do desenho pronto, igual em Textura, Fontes e
// Ilusão. Vale na tela, no PNG, no GIF e no vídeo. Tudo zero = nada muda.
// [chave, pt, en, mín, máx, unidade, faixa da Sorte]
import { fresh } from './shuffle.js';
import { dayOf } from './color.js';
import { drawWhole } from './bigCanvas.js';
import { elasticCuts } from './elastic.js';
import { createInkPass } from './inkPass.js';
const EFFECTS = [
  ['fZoom', 'Zoom', 'Zoom', -80, 400, '%'],
  ['fTurn', 'Rotação', 'Rotation', -180, 180, '°'],
  ['fFold', 'Dobra em espelho', 'Mirror folds', 0, 24, '', [3, 8]],
  ['fFrom', 'Ângulo da dobra', 'Fold angle', -180, 180, '°'],
  ['fWave', 'Onda', 'Ripple', 0, 1000, '%', [30, 160]],
  // a imagem numa grade que estica: umas faixas abrem, as outras cedem lugar
  ['fElas', 'Grid elástico', 'Elastic grid', 0, 300, '%', [50, 160]],
  ['fElasC', 'Colunas do grid', 'Grid columns', 1, 40, ''],
  ['fElasR', 'Linhas do grid', 'Grid rows', 1, 40, ''],
  ['fElasStep', 'Anda e para', 'Move and hold', 0, 100, '%'],
  ['fElasS', 'Outra divisão', 'Another split', 1, 60, ''],
  // distorção pesada: a imagem vira líquido, escorre, roda e se desmancha em pontos
  ['fLiquid', 'Líquido', 'Liquid', 0, 1000, '%', [60, 260]],
  ['fLiquidN', 'Tamanho das dobras', 'Fold size', 10, 400, '%'],
  ['fSmear', 'Arrastar pixels', 'Pixel stretch', 0, 100, '%', [60, 95]],
  ['fSmearN', 'Quantas tiras', 'Number of strips', 2, 400, ''],
  ['fSmearTurn', 'Direção do arrasto', 'Stretch direction', -180, 180, '°'],
  ['fMelting', 'Desmanchar em dither', 'Dither dissolve', 0, 1000, '%', [80, 320]],
  ['fMeltingN', 'Tamanho do ponto', 'Dot size', 1, 30, ''],
  ['fSwirl', 'Redemoinho', 'Swirl', -1000, 1000, '%', [60, 240]],
  ['fBulge', 'Lente', 'Lens bulge', -150, 100, '%', [20, 60]],
  // a luz da imagem cortada em fatias, cada uma num lugar: somadas no mesmo ponto, voltam a ser a imagem
  ['fSlice', 'Fatias de luz', 'Light slices', 0, 1000, '%', [60, 300]],
  ['fSliceN', 'Quantas fatias', 'Number of slices', 2, 32, ''],
  ['fSliceTurn', 'Direção das fatias', 'Slice direction', -180, 180, '°'],
  ['fSliceSpin', 'Giro por fatia', 'Turn per slice', -200, 200, '%'],
  ['fSliceZoom', 'Tamanho por fatia', 'Scale per slice', -200, 200, '%'],
  ['fSliceHue', 'Cor por fatia', 'Color per slice', 0, 100, '%'],
  ['fShake', 'Jitter', 'Jitter', 0, 1000, '%', [20, 140]],
  ['fPix', 'Pixelar', 'Pixelate', 0, 60, '', [3, 9]],
  ['fSplit', 'RGB split', 'RGB split', 0, 1000, '%', [40, 220]],
  ['fBlur', 'Blur com foco', 'Focus blur', 0, 200, '%', [20, 80]],
  ['fBlurX', 'Onde fica nítido', 'Where it stays sharp', 0, 100, '%'],
  ['fBlurY', 'Altura do foco', 'Focus height', 0, 100, '%'],
  ['fBlurR', 'Tamanho da parte nítida', 'Size of the sharp part', 0, 80, '%'],
  ['fGlow', 'Glow', 'Glow', 0, 400, '%', [20, 70]],
  ['fBloom', 'Bloom', 'Bloom', 0, 400, '%', [40, 140]],
  ['fBloomR', 'Alcance do bloom', 'Bloom reach', 0, 100, '%'],
  ['fBloomPop', 'Cor do bloom', 'Bloom color', 0, 200, '%'],
  ['fHaze', 'Foco que varia', 'Shifting focus', 0, 200, '%', [20, 70]],
  ['fHazeN', 'Tamanho das partes', 'Size of the parts', 5, 100, '%'],
  ['fGrain', 'Grão', 'Grain', 0, 300, '%', [15, 70]],
  ['fEdge', 'Vinheta', 'Vignette', 0, 200, '%', [20, 80]],
  ['fLite', 'Brilho', 'Brightness', -100, 100, '%'],
  ['fCon', 'Contraste', 'Contrast', -80, 130, '%'],
  ['fSat', 'Saturação', 'Saturation', -100, 300, '%'],
  ['fHue', 'Hue', 'Hue', -180, 180, '°'],
  // luz: o que uma lente, um filme ou uma tela fazem com o brilho
  ['fStar', 'Clarão na horizontal', 'Light streaks', 0, 400, '%', [40, 160]],
  ['fSoft', 'Névoa de luz', 'Light haze', 0, 100, '%', [20, 55]],
  ['fHalo', 'Halation', 'Halation', 0, 500, '%', [60, 200]],
  ['fHaloHue', 'Cor do halation', 'Halation color', -180, 180, '°'],
  ['fChroma', 'Aberração cromática', 'Chromatic aberration', 0, 1000, '%', [80, 320]],
  ['fEcho', 'Eco de cor na borda', 'Color echo on edges', 0, 300, '%', [50, 130]],
  ['fEchoW', 'Largura do eco', 'Echo width', 1, 100, ''],
  ['fRib', 'Ranhura', 'Grooves', 0, 100, '%', [35, 75]],
  ['fRibGlass', 'Vidro canelado', 'Fluted glass', 0, 800, '%', [60, 260]],
  ['fRibN', 'Número de ranhuras', 'Number of grooves', 4, 400, ''],
  ['fRibTurn', 'Direção da ranhura', 'Groove direction', 0, 180, '°'],
  // feito à mão: o que a tinta, o papel e a mão erram
  ['fMis', 'Cores fora do registro', 'Misregistration', 0, 600, '%', [40, 160]],
  ['fInk', 'Falha de tinta', 'Patchy ink', 0, 100, '%', [20, 50]],
  ['fBleed', 'Tinta vazando', 'Ink bleed', 0, 1200, '%', [60, 200]],
  ['fChalk', 'Giz de cera', 'Crayon', 0, 100, '%', [30, 60]],
  ['fChalkTurn', 'Direção do risco', 'Stroke direction', -90, 90, '°'],
  ['fWater', 'Aquarela', 'Watercolor', 0, 200, '%', [50, 120]],
  ['fRough', 'Borda áspera', 'Rough edges', 0, 600, '%', [50, 180]],
  ['fBoil', 'Contorno tremido', 'Wobbly lines', 0, 1000, '%', [60, 220]],
  ['fPaper', 'Papel', 'Paper', 0, 300, '%', [40, 120]],
  ['fDot', 'Halftone colorido', 'Color halftone', 0, 60, '', [5, 14]],
  ['fKnit', 'Tricô', 'Knit', 0, 100, '', [8, 30]],
  ['fMelt', 'Cor vazando', 'Bleeding color', 0, 200, '%', [30, 90]],
  // tecido de verdade: fio por cima de fio, nenhum igual ao outro
  ['fLoom', 'Fio de tear', 'Woven threads', 0, 100, '%', [50, 90]],
  ['fLoomN', 'Quantos fios', 'Thread count', 30, 400, ''],
  ['fComb', 'Fios desencontrados', 'Uneven threads', 0, 400, '%'],
  // máquina antiga: pouca cor, tubo, fita, filme velho
  ['fBits', 'Poucas cores', 'Fewer colors', 0, 100, '%', [30, 60]],
  ['fTube', 'Tela de tubo', 'CRT screen', 0, 100, '%', [30, 70]],
  ['fTape', 'Fita VHS', 'VHS tape', 0, 300, '%', [40, 120]],
  ['fAge', 'Desbotado', 'Faded film', 0, 100, '%', [30, 70]],
  ['fDust', 'Poeira e riscos', 'Dust and scratches', 0, 200, '%', [20, 80]],
  ['fFps', 'Quadros por segundo', 'Frames per second', 1, 24, ''],
];
// o ajuste fino de cada efeito: o último número é o de sempre, o que deixa o efeito como ele nasceu
const FINE = {
  fWave: [['fWaveN', 'Tamanho da onda', 'Ripple size', 10, 600, '%', 100]],
  fSwirl: [['fSwirlR', 'Alcance do redemoinho', 'Swirl reach', 10, 400, '%', 100], ['fSwirlX', 'Centro do redemoinho', 'Swirl center', 0, 100, '%', 50], ['fSwirlY', 'Altura do redemoinho', 'Swirl height', 0, 100, '%', 50]],
  fBulge: [['fBulgeR', 'Tamanho da lente', 'Lens size', 10, 400, '%', 100], ['fBulgeX', 'Centro da lente', 'Lens center', 0, 100, '%', 50], ['fBulgeY', 'Altura da lente', 'Lens height', 0, 100, '%', 50]],
  fShake: [['fShakeN', 'Altura das tiras', 'Strip height', 1, 200, '', 7]],
  fSplit: [['fSplitEdge', 'Mais forte na borda', 'Stronger at the edge', 0, 300, '%', 100], ['fSplitSide', 'Separar pra um lado', 'Split to one side', 0, 400, '%', 0], ['fSplitTurn', 'Direção da separação', 'Split direction', -180, 180, '°', 0, 'fSplitSide']],
  fGlow: [['fGlowR', 'Alcance do glow', 'Glow reach', 0, 100, '%', 50], ['fGlowCut', 'Glow só nas luzes', 'Glow on lights only', 0, 100, '%', 0]],
  fBloom: [['fBloomCut', 'Bloom só nas luzes', 'Bloom on lights only', 0, 100, '%', 0]],
  fGrain: [['fGrainN', 'Tamanho do grão', 'Grain size', 50, 3000, '%', 100], ['fGrainHue', 'Grão colorido', 'Colored grain', 0, 100, '%', 0]],
  fEdge: [['fEdgeR', 'Tamanho do centro', 'Size of the center', 0, 75, '%', 35], ['fEdgeSoft', 'Suavidade da vinheta', 'Vignette softness', 1, 150, '%', 80]],
  fStar: [['fStarN', 'Comprimento do clarão', 'Streak length', 10, 500, '%', 100], ['fStarTurn', 'Direção do clarão', 'Streak direction', -90, 90, '°', 0], ['fStarCut', 'Clarão só nas luzes', 'Streaks on lights only', 0, 100, '%', 30]],
  fSoft: [['fSoftR', 'Alcance da névoa', 'Haze reach', 0, 100, '%', 50]],
  fHalo: [['fHaloR', 'Alcance do halation', 'Halation reach', 0, 100, '%', 50], ['fHaloCut', 'Halation só nas luzes', 'Halation on lights only', 0, 50, '%', 6]],
  fChroma: [['fChromaEdge', 'Aberração nas bordas', 'Aberration at the edges', 0, 300, '%', 100], ['fChromaSide', 'Aberração pra um lado', 'Aberration to one side', 0, 300, '%', 0], ['fChromaTurn', 'Direção da aberração', 'Aberration direction', -180, 180, '°', 0, 'fChromaSide']],
  fEcho: [['fEchoTurn', 'Direção do eco', 'Echo direction', -180, 180, '°', 0]],
  fRib: [['fRibW', 'Largura da sombra', 'Shadow width', 5, 150, '%', 100]],
  fRibGlass: [['fRibCurve', 'Curva do vidro', 'Glass curve', 0, 800, '%', 100]],
  fMis: [['fMisTurn', 'Direção do desvio', 'Offset direction', -180, 180, '°', 0]],
  fInk: [['fInkN', 'Tamanho das falhas', 'Patch size', 20, 800, '%', 100]],
  fBleed: [
    ['fBleedInks', 'Quantas tintas', 'How many inks', 1, 8, '', 6],
    ['fBleedMix', 'Tintas se misturam', 'Inks mix', 0, 100, '%', 80],
    ['fBleedInto', 'Até onde uma entra na outra', 'How far they mix', 10, 2400, '%', 100, 'fBleedMix'],
    ['fBleedRag', 'Tinta na borda', 'Ink at the edge', 0, 500, '%', 100],
    ['fBleedSize', 'Tamanho da irregularidade', 'Raggedness size', 20, 900, '%', 100, 'fBleedRag'],
    ['fBleedHalo', 'Luz de cor em volta', 'Color glow around', 0, 600, '%', 100],
    ['fBleedFar', 'Alcance da luz da tinta', 'Ink glow reach', 10, 1800, '%', 100, 'fBleedHalo'],
    ['fBleedHair', 'Fios na borda', 'Hairs at the edge', 0, 1000, '%', 100],
    ['fBleedRim', 'Borda escura da tinta', 'Dark ink rim', 0, 900, '%', 100],
    ['fBleedFill', 'Quantidade de tinta', 'Amount of ink', 10, 230, '%', 100],
    ['fBleedPool', 'Poças de tinta', 'Ink pools', 0, 700, '%', 100],
    ['fBleedMot', 'Tinta manchada', 'Mottled ink', 0, 600, '%', 100],
    ['fBleedGap', 'Falhas na tinta', 'Gaps in the ink', 0, 100, '%', 0],
    ['fBleedDrag', 'Tinta arrastada', 'Dragged ink', 0, 160, '', 0],
    ['fBleedTurn', 'Direção da tinta', 'Ink direction', -180, 180, '°', 90, 'fBleedDrag'],
    ['fBleedDrop', 'Respingos', 'Splatter', 0, 300, '%', 0],
    ['fBleedDot', 'Tinta em grão', 'Grainy ink', 0, 40, '', 0],
    ['fBleedDrink', 'Papel absorve', 'Paper absorbs', 0, 600, '%', 100],
    ['fBleedDamp', 'Papel molhado', 'Wet paper', 0, 300, '%', 20],
    ['fBleedDust', 'Borda em pó', 'Powdery edge', 0, 250, '%', 0],
    ['fBleedHaze', 'Fumaça de tinta', 'Ink haze', 0, 300, '%', 0],
    ['fBleedTide', 'Marcas de água', 'Water marks', 0, 300, '%', 0],
    ['fBleedGran', 'Pigmento nos poros', 'Pigment in the pores', 0, 400, '%', 20],
    ['fBleedGrime', 'Sujeira no papel', 'Dirty paper', 0, 300, '%', 0],
    ['fBleedPaper', 'Relevo do papel', 'Paper relief', 0, 500, '%', 100],
  ],
  fChalk: [['fChalkN', 'Tamanho do risco', 'Stroke size', 20, 800, '%', 100]],
  fWater: [['fWaterEdge', 'Tinta acumulada na borda', 'Paint gathered at the edge', 0, 400, '%', 100], ['fWaterWash', 'Manchas de água', 'Water stains', 0, 300, '%', 100], ['fWaterWave', 'Contorno mole', 'Soft outline', 0, 600, '%', 100]],
  fRough: [['fRoughN', 'Tamanho da aspereza', 'Roughness size', 20, 1000, '%', 100]],
  fBoil: [['fBoilN', 'Tamanho do tremor', 'Wobble size', 20, 600, '%', 100]],
  fPaper: [['fPaperN', 'Tamanho da textura', 'Texture size', 20, 800, '%', 100], ['fPaperFib', 'Fibras do papel', 'Paper fibers', 0, 400, '%', 100]],
  fDot: [['fDotGain', 'Tamanho dos pontos', 'Dot gain', 20, 200, '%', 100], ['fDotTurn', 'Ângulo da retícula', 'Screen angle', 0, 89, '°', 0]],
  fKnit: [['fKnitDeep', 'Relevo do tricô', 'Knit relief', 0, 150, '%', 100]],
  fMelt: [['fMeltN', 'Tamanho das manchas', 'Patch size of the bleed', 20, 600, '%', 100]],
  fLoom: [['fLoomDeep', 'Relevo do fio', 'Thread relief', 0, 150, '%', 100]],
  fBits: [['fBitsDot', 'Pontilhado', 'Dithering', 0, 100, '%', 100], ['fBitsN', 'Tamanho do pontilhado', 'Dithering size', 50, 1500, '%', 100]],
  fTube: [['fTubeCurve', 'Curva da tela', 'Screen curve', 0, 400, '%', 100], ['fTubeEdge', 'Borda escura', 'Dark border', 0, 100, '%', 100, 'fTubeCurve'], ['fTubeLine', 'Linhas da tela', 'Scanlines', 0, 280, '%', 100], ['fTubeMask', 'Pontos de cor', 'Color dots', 0, 230, '%', 100], ['fTubeN', 'Tamanho das linhas e pontos', 'Line and dot size', 60, 1200, '%', 100], ['fTubeRoll', 'Faixa que passa', 'Rolling band', 0, 100, '%', 0]],
  fTape: [['fTapeShake', 'Tremor da fita', 'Tape wobble', 0, 500, '%', 100], ['fTapeColor', 'Cor escorrendo', 'Color bleed', 0, 500, '%', 100], ['fTapeNoise', 'Chiado e riscos', 'Noise and dropouts', 0, 600, '%', 100], ['fTapeTear', 'Falha embaixo', 'Tear at the bottom', 0, 500, '%', 100]],
  fAge: [['fAgeWarm', 'Amarelado', 'Yellowing', 0, 250, '%', 100], ['fAgeSpot', 'Desbotar em manchas', 'Uneven fading', 0, 400, '%', 100]],
  fDust: [['fDustN', 'Tamanho da poeira', 'Dust size', 50, 1200, '%', 100], ['fDustLine', 'Riscos do filme', 'Film scratches', 0, 800, '%', 100]],
};
export const FINE_ALL = Object.entries(FINE).flatMap(([of, all]) => all.map(([k, , , , , , def, under]) => [k, def, under || of]));
export const FINISH = EFFECTS.flatMap((f) => [f, ...(FINE[f[0]] || []).map((a) => a.slice(0, 6))]);
/** Como as linhas se juntam no painel. */
export const FINISH_GROUPS = [
  ['frame', 'Enquadrar', 'Framing', ['fZoom', 'fTurn', 'fFold', 'fFrom']],
  ['color', 'Cor', 'Color', ['fLite', 'fCon', 'fSat', 'fHue']],
  ['light', 'Luz', 'Light', ['fGlow', 'fBloom', 'fBloomR', 'fBloomPop', 'fStar', 'fSoft', 'fHalo', 'fHaloHue', 'fChroma', 'fEcho', 'fEchoW', 'fRib', 'fRibGlass', 'fRibN', 'fRibTurn', 'fEdge']],
  ['blur', 'Desfoque', 'Blur', ['fBlur', 'fBlurX', 'fBlurY', 'fBlurR', 'fHaze', 'fHazeN']],
  ['bend', 'Distorcer', 'Distort', ['fElas', 'fElasC', 'fElasR', 'fElasStep', 'fElasS', 'fLiquid', 'fLiquidN', 'fSmear', 'fSmearN', 'fSmearTurn', 'fMelting', 'fMeltingN', 'fSwirl', 'fBulge', 'fSlice', 'fSliceN', 'fSliceTurn', 'fSliceSpin', 'fSliceZoom', 'fSliceHue', 'fWave', 'fShake', 'fPix', 'fSplit']],
  ['hand', 'Feito à mão', 'Handmade', ['fGrain', 'fPaper', 'fBleed', 'fInk', 'fMis', 'fRough', 'fBoil', 'fChalk', 'fChalkTurn', 'fWater', 'fMelt', 'fDot', 'fFps']],
  ['cloth', 'Tecido', 'Fabric', ['fLoom', 'fLoomN', 'fComb', 'fKnit']],
  ['old', 'Máquina antiga', 'Old machine', ['fBits', 'fTube', 'fTape', 'fAge', 'fDust']],
].map(([id, pt, en, keys]) => [id, pt, en, keys.flatMap((k) => [k, ...(FINE[k] || []).map(([n]) => n)])]);
/** Acabamentos prontos: um clique, e os controles mostram do que é feito. */
export const FINISH_READY = [
  ['elastic', 'Elástico', 'Elastic', { fElas: 130, fElasC: 7, fElasR: 5, fElasStep: 60, fGrain: 22 }],
  ['film', 'Filme', 'Film', { fHalo: 150, fGlow: 40, fGrain: 45, fSoft: 14, fEdge: 30 }],
  ['acid', 'Ácido', 'Acid', { fLiquid: 230, fLiquidN: 120, fChroma: 420, fGlow: 70, fHalo: 110, fSat: 30, fGrain: 26 }],
  ['dissolve', 'Desmanchado', 'Dissolved', { fMelting: 230, fMeltingN: 3, fChroma: 90, fHalo: 80, fGlow: 40, fGrain: 18 }],
  ['stretch', 'Arrastado', 'Stretched', { fSmear: 96, fSmearN: 140, fSmearTurn: -90, fStar: 60, fGlow: 50, fGrain: 30, fChroma: 60 }],
  ['flare', 'Clarão', 'Flare', { fStar: 190, fGlow: 60, fHalo: 90, fChroma: 180, fSoft: 24, fGrain: 34 }],
  ['whirl', 'Redemoinho', 'Whirl', { fSwirl: 260, fMelting: 90, fMeltingN: 2, fChroma: 260, fGlow: 50, fGrain: 24 }],
  ['slices', 'Fatiado', 'Sliced', { fSlice: 220, fSliceN: 16, fSliceTurn: -16, fHalo: 30, fGrain: 16 }],
  ['signal', 'Sinal', 'Signal', { fRib: 62, fRibN: 110, fEcho: 110, fEchoW: 18, fGlow: 55, fSoft: 20, fGrain: 30 }],
  ['bloom', 'Bloom', 'Bloom', { fBloom: 130, fBloomR: 62, fBloomPop: 90, fHaze: 46, fHazeN: 26, fChroma: 50, fGrain: 8 }],
  ['prism', 'Prisma', 'Prism', { fChroma: 230, fHalo: 90, fSoft: 20, fGlow: 30 }],
  ['glass', 'Vidro', 'Glass', { fRibGlass: 120, fRibN: 40, fRib: 12, fSoft: 12, fChroma: 60 }],
  ['ink', 'Tinta vazando', 'Ink bleed', { fBleed: 100 }],
  ['soak', 'Encharcado', 'Soaked', { fBleed: 430, fBleedHalo: 180, fBleedFar: 230, fBleedPool: 200, fBleedHair: 150, fBleedInto: 400, fBleedDamp: 110 }],
  ['wash', 'Aguada', 'Ink wash', { fBleed: 160, fBleedSize: 280, fBleedFill: 52, fBleedRim: 620, fBleedPool: 420, fBleedHair: 0, fBleedHalo: 50, fBleedInto: 450, fBleedDamp: 50 }],
  ['waterdamage', 'Papel que pegou água', 'Water damage', { fBleed: 45, fBleedHalo: 0, fBleedHair: 0, fBleedDust: 100, fBleedHaze: 110, fBleedTide: 105, fBleedGran: 60, fBleedPool: 400 }],
  ['wetriso', 'Riso molhada', 'Wet riso', { fBleed: 40, fBleedDot: 3, fBleedHair: 0, fBleedMot: 140, fBleedHalo: 70, fMis: 60 }],
  ['riso', 'Riso', 'Riso', { fMis: 130, fInk: 26, fGrain: 60, fPaper: 60, fRough: 50, fFps: 10 }],
  ['stamp', 'Carimbo', 'Stamp', { fInk: 48, fRough: 130, fPaper: 90, fBoil: 40, fFps: 8 }],
  ['crayon', 'Giz', 'Crayon', { fChalk: 42, fRough: 160, fBoil: 90, fPaper: 80, fFps: 8 }],
  ['water', 'Aquarela', 'Watercolor', { fWater: 110, fBoil: 160, fRough: 60, fPaper: 120, fSoft: 12, fFps: 6 }],
  ['print', 'Jornal', 'Newsprint', { fDot: 8, fPaper: 110, fInk: 12, fMis: 40, fFps: 8 }],
  ['knit', 'Tricô', 'Knit', { fKnit: 16, fGrain: 20 }],
  ['loom', 'Tear', 'Loom', { fLoom: 88, fLoomN: 150, fComb: 90, fHalo: 40, fGlow: 22, fSoft: 8, fGrain: 14 }],
  ['archive', 'Arquivo', 'Archive', { fPix: 3, fBits: 52, fRib: 34, fRibN: 170, fHalo: 80, fChroma: 55, fSoft: 14, fAge: 46, fDust: 34, fGrain: 42, fEdge: 34, fFps: 12 }],
  ['tape', 'Fita', 'Tape', { fTape: 100, fRib: 16, fRibN: 260, fRibTurn: 90, fHalo: 60, fGlow: 40, fChroma: 35, fGrain: 40, fFps: 24 }],
  ['tube', 'Tubo', 'Tube', { fTube: 70, fGlow: 60, fHalo: 30, fChroma: 25, fBits: 18, fEdge: 30 }],
  ['grit', 'Papel vivo', 'Live paper', { fPaper: 170, fGrain: 90, fInk: 22, fRough: 60, fBoil: 24, fFps: 10 }],
  ['gel', 'Gel', 'Gel', { fMelt: 62, fSoft: 30, fGlow: 26, fHalo: 30, fBoil: 260, fWater: 30, fSat: 45, fGrain: 16, fFps: 4 }],
];
// o acabamento em movimento: tudo que está ligado sobe e desce junto
export const FINISH_LIVE = [
  ['fPulse', 'Pulso', 'Pulse', 0, 100, '%'],
  ['fTimes', 'Ciclos por loop', 'Cycles per loop', 1, 24, ''],
  ['fKick', 'Pulso seco', 'Hard pulse', 0, 100, '%'],
  ['fHear', 'Reage ao som', 'Reacts to sound', 0, 100, '%'],
];
export const FINISH_ZERO = { ...Object.fromEntries([...FINISH, ...FINISH_LIVE].map(([k]) => [k, 0])), fTimes: 1, fBloomR: 55, fBloomPop: 70, fHazeN: 30, fBlurX: 50, fBlurY: 50, fBlurR: 25, fElasC: 6, fElasR: 6, fElasS: 1, fLiquidN: 100, fSmearN: 60, fMeltingN: 3, fSliceN: 16, fEchoW: 16, fRibN: 90, fChalkTurn: 35, fLoomN: 140, fFps: 10, ...Object.fromEntries(FINE_ALL.map(([k, def]) => [k, def])) };
export const FINISH_RANGES = Object.fromEntries([...FINISH, ...FINISH_LIVE].map(([k, , , min, max]) => [k, [min, max, 1]]));
// quanto do acabamento aparece agora (0 a 1, e um pouco mais numa pancada forte
// da música). phase conta voltas inteiras: o loop emenda. hear: 0..1 ou nada
export function finishPulse(o, phase, hear = null) {
  let g = 1;
  if (o.fPulse > 0) {
    const n = Math.max(1, Math.round(o.fTimes || 1));
    const f = (((phase * n) % 1) + 1) % 1;
    const smooth = 0.5 - 0.5 * Math.cos(f * Math.PI * 2);
    const beat = Math.min(1, f / 0.04) * Math.exp(-5 * f);
    const k = (o.fKick || 0) / 100;
    g = 1 - (o.fPulse / 100) * (1 - (smooth + (beat - smooth) * k));
  }
  if (o.fHear > 0 && hear != null) g *= 1 + (o.fHear / 100) * (Math.min(1.3, hear) - 1);
  return g;
}
// só existem com o vizinho ligado
export const FINISH_NEEDS = { ...Object.fromEntries(FINE_ALL.map(([k, , of]) => [k, of])), fFrom: 'fFold', fBlurX: 'fBlur', fBlurY: 'fBlur', fBlurR: 'fBlur', fTimes: 'fPulse', fKick: 'fPulse', fElasC: 'fElas', fElasR: 'fElas', fElasStep: 'fElas', fElasS: 'fElas', fLiquidN: 'fLiquid', fSmearN: 'fSmear', fSmearTurn: 'fSmear', fMeltingN: 'fMelting', fSliceN: 'fSlice', fSliceTurn: 'fSlice', fSliceSpin: 'fSlice', fSliceZoom: 'fSlice', fSliceHue: 'fSlice', fHaloHue: 'fHalo', fBloomR: 'fBloom', fBloomPop: 'fBloom', fHazeN: 'fHaze', fEchoW: 'fEcho', fRibN: ['fRib', 'fRibGlass'], fRibTurn: ['fRib', 'fRibGlass'], fChalkTurn: 'fChalk', fLoomN: 'fLoom', fComb: 'fLoom', fFps: ['fGrain', 'fInk', 'fMis', 'fRough', 'fBoil', 'fChalk', 'fWater', 'fTape', 'fDust'] };
/** O vizinho de que este ajuste depende está ligado? */
export const finishNeeds = (o, k) =>
  // o pulso só existe se houver algo pra pulsar
  k === 'fPulse' ? o.fPulse > 0 || FINISH.some(([n]) => n !== 'fPulse' && o[n] && !FINISH_NEEDS[n]) : !FINISH_NEEDS[k] || [FINISH_NEEDS[k]].flat().some((n) => (o[n] ?? FINISH_ZERO[n]) && finishNeeds(o, n));
export const finishOn = (o) => !!o && FINISH.some(([k]) => o[k] && !FINISH_NEEDS[k]);
// ligados a outro, dizem como e não quanto: o pulso não mexe neles
const HOW = new Set([...Object.keys(FINISH_NEEDS), 'fFold']);
// desenhando com o dedo, a imagem não sai do lugar: o traço cai onde se toca
export const FINISH_PLACE = ['fZoom', 'fTurn', 'fFold', 'fElas', 'fLiquid', 'fSmear', 'fMelting', 'fSwirl', 'fBulge', 'fSlice', 'fWave', 'fShake', 'fPix'];

// a Sorte põe um ou dois de vez em quando, sempre com a peça ainda legível
export function rollFinish(S, chance = 0.3, rnd = Math.random) {
  Object.assign(S, FINISH_ZERO);
  if (rnd() > chance) return;
  const pool = FINISH.filter((f) => f[6]);
  for (let n = rnd() < 0.35 ? 2 : 1; n > 0; n--) {
    const name = fresh('efeito', pool.map((f) => f[0]), { rnd });
    const [k, , , , , , [lo, hi]] = pool.splice(pool.findIndex((f) => f[0] === name), 1)[0];
    S[k] = Math.round(lo + rnd() * (hi - lo));
  }
  // às vezes respira junto com a arte
  if (rnd() < 0.35) Object.assign(S, { fPulse: Math.round(40 + rnd() * 60), fTimes: 1 + Math.floor(rnd() * 4), fKick: rnd() < 0.4 ? 100 : 0 });
}

// onde, no desenho de antes, está o ponto que se vê (0..1, y pra cima): a
// lente do mouse cai embaixo do mouse mesmo com tudo girado ou dobrado
export function finishPoint(o, x, y, ratio = 1) {
  if (!o.fZoom && !o.fTurn && !o.fFold) return [x, y];
  const [w, h] = ratio >= 1 ? [1, 1 / ratio] : [ratio, 1];
  let px = (x - 0.5) * w;
  let py = (y - 0.5) * h;
  const a = ((o.fTurn || 0) * Math.PI) / 180;
  const z = 1 + (o.fZoom || 0) / 100;
  [px, py] = [(px * Math.cos(a) - py * Math.sin(a)) / z, (px * Math.sin(a) + py * Math.cos(a)) / z];
  if (o.fFold > 0) {
    const k = Math.PI / o.fFold;
    const m = (((Math.atan2(py, px) + k) % (2 * k)) + 2 * k) % (2 * k);
    const t = Math.abs(m - k) + 0.6 + ((o.fFrom || 0) * Math.PI) / 180;
    const l = Math.hypot(px, py);
    [px, py] = [l * Math.cos(t), l * Math.sin(t)];
  }
  const back = (v) => 1 - Math.abs((((v % 2) + 2) % 2) - 1);
  return [back(px / w + 0.5), back(py / h + 0.5)];
}

// A cor do papel: a do canto, desde que ela apareça de verdade na imagem. Com uma
// forma bem no canto, vale a cor que mais se repete em 64 pontos.
const VERT = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D T; out vec2 v; flat out vec4 K;
vec4 at(int i){ return textureLod(T,i==0?vec2(.012,.988):(vec2(float(i%8),float(i/8))+.5)/8.,0.); }
void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); v=p; gl_Position=vec4(p*2.-1.,0.,1.);
  K=at(0); int best=0;
  for(int i=0;i<64;i++){ vec4 c=at(i); int n=0; for(int j=0;j<64;j++){ vec4 d=abs(at(j)-c); if(max(max(d.r,d.g),max(d.b,d.a))<.06) n++; }
    if(i==0&&n>12) return; if(n>best){ best=n; K=c; } } }`;
// só entra no programa o que está ligado: com tudo junto, a primeira abertura no
// Windows travava a tela por mais de um minuto enquanto a placa compilava
const SLOTS = Math.ceil(FINISH.length / 4);
const fragOf = (on, day) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v; flat in vec4 K; out vec4 o; uniform sampler2D T; uniform vec2 R; uniform vec4 Q; uniform vec4 F[${SLOTS}]; uniform float EC[41]; uniform float ER[41]; uniform float ph,mv,fr; uniform vec4 DY;
${FINISH.map(([k], i) => `#define ${k} ${on.has(k) || (HOW.has(k) && k !== 'fFold') ? `F[${i >> 2}].${'xyzw'[i & 3]}` : '0.'}`).join('\n')}
#define DAY ${day ? 'true' : 'false'}
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.13+7.)*.3+vn(p*4.31+3.)*.2; }
vec3 tint(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
float by2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
float bay(vec2 a){ return by2(.25*a)*.0625+by2(.5*a)*.25+by2(a); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec4 S1(vec2 u,float l){ return textureLod(T,1.-abs(mod(u,2.)-1.),l); }
// quatro toques giram em volta do ponto: o desfoque sai liso, sem quadrados
// a cor do papel: a que a aba diz, ou a do canto da imagem
vec4 pw(){ return Q.a>0.?Q:K; }
// papel claro: quanto de tinta há ali, medida contra a cor do papel
vec3 ik(vec3 s){ return clamp(1.-s/max(DY.rgb,.05),0.,1.); }
vec4 S(vec2 u,float l){ if(l<=.01) return S1(u,0.); vec2 e=exp2(l)*.6/R; return (S1(u+e*vec2(.4,1.),l)+S1(u+e*vec2(-1.,.4),l)+S1(u+e*vec2(-.4,-1.),l)+S1(u+e*vec2(1.,-.4),l))*.25; }
void main(){ float M=max(R.x,R.y), U=M/1000.; vec2 u=v, p=(v-.5)*R/M; float beat=mv>0.?fr:0.; vec2 P=v*R/U;
  // malha: cada ponto pega a cor do meio dele
  float knit=1.; if(fKnit>0.){ vec2 z=vec2(1.,.82)*max(3.,(3.+fKnit*.55)*U), g=v*R/z; float l=fract(g.x*2.), side=mod(floor(g.x*2.),2.)<.5?1.:-1., y=g.y+side*(l-.5)*.72; p=((vec2(floor(g.x)+.5,floor(y)+.5)*z)-.5*R)/M; float a=abs(l-.5)*2., b=abs(fract(y)-.5)*2.; knit=mix(1.,(1.06-.5*a*a*a)*(1.-.55*b*b*b*b)*(.9+.2*vn(vec2(l*9.+floor(g.x*2.)*3.,y*7.))),fKnitDeep*.01); }
  // tubo: o vidro é curvo e a imagem acaba antes da borda
  float tube=1.; if(fTube>0.){ vec2 q0=(v-.5)*2.; p*=1.+(fTube*.0011*dot(q0*q0.yx,q0*q0.yx)*.5+fTube*.0005*dot(q0,q0))*fTubeCurve*.01; vec2 e=abs(p*M/R)*2.; tube=1.-smoothstep(.985,1.002,max(e.x,e.y))*fTubeEdge*.01*min(1.,fTubeCurve*.1); }
  // tear: cada fio tem a sua largura, e pega a cor um pouco acima ou abaixo do vizinho
  float loom=1.; if(fLoom>0.){ float N=max(20.,fLoomN), k=fComb*.01, w=min(1.,.3+k*.4); vec2 g=p*N; g.x+=(vn(vec2(g.x*.62,3.))-.5)*1.25*w+(vn(vec2(g.x*.09,9.))-.5)*3.*w; g.y+=(vn(vec2(g.y*.5,17.))-.5)*1.1*w+(vn(vec2(g.y*.07,g.x*.013))-.5)*2.6*w;
    vec2 id=floor(g), f=g-id-.5; float up=step(.5,mod(id.x*2.+id.y+floor(hash(vec2(id.x,5.))*1.4),4.)); float th=up>.5?id.x:id.y+500., ac=up>.5?f.x:f.y, al=up>.5?g.y:g.x;
    p=up>.5?vec2(p.x-f.x/N,p.y+(hash(vec2(th,1.))-.5)*k*5.5/N+(vn(vec2(th*3.7,al*.12))-.5)*k*3./N):vec2(p.x+(hash(vec2(th,2.))-.5)*k*2.5/N,p.y-f.y/N);
    float sh=(1.16-2.5*ac*ac)*(.8+.4*hash(vec2(th,7.)))*(.84+.32*vn(vec2(ac*7.+th*9.,al*1.7)))*(up>.5?1.:.62); loom=mix(1.,sh,fLoom*.0001*fLoomDeep); }
  vec2 rd=vec2(cos(radians(fRibTurn)),sin(radians(fRibTurn))); float rt=dot((v-.5)*R/M,rd)*fRibN, rf=fract(rt)-.5;
  if(fRibGlass>0.) p+=rd*(rf+rf*rf*rf*.016*fRibCurve)/max(1.,fRibN)*fRibGlass*.014;
  if(fBoil>0.){ vec2 b=P*1.7/fBoilN; p+=(vec2(fb(b+beat*7.3),fb(b+40.+beat*5.1))-.5)*fBoil*.00022; }
  if(fRough>0.){ vec2 b=P*50./fRoughN; p+=(vec2(vn(b+beat*3.7),vn(b+90.+beat*2.3))-.5)*fRough*.00007; }
  if(fWater>0.) p+=(vec2(fb(P*.05+beat*2.),fb(P*.05+60.+beat*3.))-.5)*fWater*.0000016*fWaterWave;
  if(fPix>0.){ float B=max(1.,(fPix+1.)*U*1.4); p=(floor(p*M/B)+.5)*B/M; }
  if(fElas>0.){ vec2 e=clamp(p*M/R+.5,0.,.99999), g=vec2(0.); for(int i=0;i<40;i++){ if(e.x>=EC[i]&&e.x<EC[i+1]) g.x=(float(i)+(e.x-EC[i])/(EC[i+1]-EC[i]))/floor(fElasC+.5); if(e.y>=ER[i]&&e.y<ER[i+1]) g.y=(float(i)+(e.y-ER[i])/(ER[i+1]-ER[i]))/floor(fElasR+.5); } p=(g-.5)*R/M; }
  p=rot(radians(fTurn))*p/(1.+fZoom*.01);
  if(fFold>0.){ float w=3.14159265/max(1.,fFold), a=atan(p.y,p.x+1e-6)+mv*sin(ph)*.12; a=abs(mod(a+w,2.*w)-w); a+=.6+radians(fFrom); p=length(p)*vec2(cos(a),sin(a)); }
  if(fSwirl!=0.){ vec2 c0=(vec2(fSwirlX,fSwirlY)*.01-.5)*R/M, k=p-c0; p=rot(fSwirl*.022*exp(-dot(k,k)*90000./(fSwirlR*fSwirlR))*(1.+.12*mv*sin(ph)))*k+c0; }
  if(fBulge!=0.){ vec2 c0=(vec2(fBulgeX,fBulgeY)*.01-.5)*R/M, k=p-c0; p=k*(1.-fBulge*.0092*exp(-dot(k,k)*70000./(fBulgeR*fBulgeR)))+c0; }
  if(fLiquid>0.){ float z=260./max(10.,fLiquidN); vec2 a=p*z+vec2(sin(ph),cos(ph))*.22*mv+3.7; vec2 w=vec2(fb(a),fb(a+5.2))-.5; w=vec2(fb(a+w*3.4+1.7),fb(a+w*3.4+9.2))-.5; p+=w*fLiquid*.0034/sqrt(z); }
  if(fSmear>0.){ vec2 sd=vec2(cos(radians(fSmearTurn)),sin(radians(fSmearTurn))), sn=vec2(-sd.y,sd.x); float a=dot(p,sd), b=dot(p,sn); float t=(vn(vec2(b*fSmearN*.16+sin(ph)*.6*mv,3.))*.75+hash(vec2(floor(b*fSmearN),7.))*.25-.52)*.9; if(a>t) p=sn*b+sd*(t+(a-t)*(1.-fSmear*.0099)); }
  if(fMelting>0.){ float B=max(1.,fMeltingN*U*.9); vec2 a=p*3.1+vec2(cos(ph),sin(ph))*.14*mv+11.; float k=smoothstep(.36,.66,fb(a)), t=fb(a*.6+4.)*12.; p+=vec2(cos(t),sin(t))*bay(floor(v*R/B)+512.)*k*fMelting*.00075; }
  if(fWave>0.) p+=vec2(sin(p.y*1900./fWaveN+ph*mv),cos(p.x*1500./fWaveN+ph*mv))*fWave*.0003;
  if(fShake>0.) p.x+=(hash(vec2(floor(v.y*R.y/max(1.,U*fShakeN)),beat))-.5)*fShake*.0009;
  if(fTape>0.){ float y=v.y; p.x+=((vn(vec2(y*5.,beat*.9))-.5)*.5+(vn(vec2(y*46.,beat*2.3))-.5)*.22+(hash(vec2(floor(y*240.),beat))-.5)*.12)*fTape*.0000011*fTapeShake; float t=1.-smoothstep(0.,.03+.00025*fTapeTear,y); p.x+=t*(vn(vec2(y*90.,beat*5.))-.2)*fTape*.000007*fTapeTear; }
  u=p*M/R+.5; vec2 q=v-.5; float d=length(q*vec2(R.x/R.y,1.)/max(1.,R.x/R.y))*1.42, db=length((v-vec2(fBlurX,fBlurY)*.01)*vec2(R.x/R.y,1.)/max(1.,R.x/R.y))*1.42, l=log2(1.+(exp2(fBlur*.042*smoothstep(fBlurR*.01,fBlurR*.01+.75,db))-1.+fMelt*(.14+.2*fb(P*1.2/max(1.,fMeltN)+beat*1.3))+fHaze*.3*smoothstep(.44,.66,fb(p*vec2(1.6,1.)*340./(8.+fHazeN)+vec2(cos(ph),sin(ph))*.35*mv+21.)))*U), gl=log2(max(U,.25));
  vec4 c; if(fSplit>0.){ vec2 s=q*fSplit*.0000028*fSplitEdge+vec2(fSplit*.00001,0.)*min(1.,fSplitEdge*.01)+vec2(cos(radians(fSplitTurn))*M/R.x,sin(radians(fSplitTurn))*M/R.y)*fSplit*.0000014*fSplitSide; vec4 a=S(u+s,l), b=S(u-s,l), g=S(u,l); c=vec4(a.r,g.g,b.b,max(g.a,max(a.a,b.a))); } else c=S(u,l);
  if(fSlice>0.){ float N=floor(clamp(fSliceN,2.,32.)+.5); vec2 dr=vec2(cos(radians(fSliceTurn)),sin(radians(fSliceTurn)))*fSlice*.00042*(1.+.35*mv*sin(ph)); vec3 z=vec3(0.); float al=0.;
    for(int i=0;i<32;i++){ float k=float(i); if(k>=N) break; float t=k/(N-1.)-.5; vec2 e=rot(t*fSliceSpin*.006)*(p+dr*t)*(1.+t*fSliceZoom*.006); vec4 s=S(e*M/R+.5,l); vec3 w=mix(vec3(1.),clamp(1.5-abs(4.*(t+.5)-vec3(3.,2.,1.)),0.,1.)*2.67,fSliceHue*.01); z+=clamp((DAY?ik(s.rgb):s.rgb)*N-k,0.,1.)*w; al=max(al,s.a); }
    c=vec4(DAY?DY.rgb*(1.-min(z/N,1.)):min(z/N,1.),al); c.rgb=min(c.rgb,vec3(al)); }
  // cada tinta é uma chapa: as quentes vão pra um lado, as frias pro outro, e onde se cruzam a cor soma
  if(fMis>0.){ float m=fMis*.00004; vec2 a=(vec2(hash(vec2(beat,1.)),hash(vec2(beat,2.)))-.5)*m*.7; vec4 A=S(u+rot(-radians(fMisTurn))*(vec2(m,-m*.45)+a),l), B=S(u-rot(-radians(fMisTurn))*(vec2(m*.8,-m*.7)+a),l), pq=pw(); vec3 q3=pq.a>.5?pq.rgb:vec3(1.);
    float wa=smoothstep(.07,.2,A.r-A.b), wb=smoothstep(.07,.2,B.b-B.r), wn=1.-smoothstep(.07,.2,abs(c.r-c.b)); vec3 k=max(q3,.02);
    vec3 mu=q3*clamp(mix(vec3(1.),c.rgb/k,wn),0.,1.2)*clamp(mix(vec3(1.),A.rgb/k,wa),0.,1.2)*clamp(mix(vec3(1.),B.rgb/k,wb),0.,1.2);
    vec3 li=max(q3,max(c.rgb*wn,1.-(1.-A.rgb*wa)*(1.-B.rgb*wb))); c.a=max(c.a,max(A.a*wa,B.a*wb)); c.rgb=min(mix(li,mu,smoothstep(.35,.55,dot(q3,vec3(.333)))),vec3(c.a)); }
  if(fChroma>0.){ vec3 n=vec3(0.), t=vec3(0.); float al=0.; vec2 dq=(q*(.35+d)*fChromaEdge+vec2(cos(radians(fChromaTurn))*M/R.x,sin(radians(fChromaTurn))*M/R.y)*.4*fChromaSide)*fChroma*.0000022; for(int i=0;i<9;i++){ float k=float(i)/8.; vec3 w=clamp(1.5-abs(4.*k-vec3(3.,2.,1.)),0.,1.); vec4 s=S1(u+dq*(k-.5)*2.,l); n+=w*s.rgb; t+=w; al=max(al,s.a); } c=vec4(n/t,al); }
  if(fEcho>0.){ vec2 w=vec2(cos(radians(fEchoTurn))*M/R.x,sin(radians(fEchoTurn))*M/R.y)*fEchoW*.00042; vec3 z=c.rgb, n=vec3(0.); for(int i=1;i<4;i++){ float k=float(i); vec3 a=S1(u-w*k,0.).rgb-z, b=S1(u+w*k,0.).rgb-z; n+=a*(i==1?vec3(1.,.75,.1):i==2?vec3(1.,.12,.2):vec3(.75,0.,.35))+b*(i==1?vec3(.1,.95,.6):i==2?vec3(.1,.35,1.):vec3(.3,0.,.75)); } c.rgb=clamp(z+n*fEcho*.0042,0.,c.a); }
  // fita: a luz é nítida, a cor escorre pro lado
  if(fTape>0.){ vec3 z=vec3(0.); float n=0., w=fTape*.0000007*fTapeColor*M/R.x; for(int i=0;i<8;i++){ float k=float(i), a=exp(-k*.32); z+=S1(u-vec2(w*k,0.),1.).rgb*a; n+=a; } z/=n; float a=min(1.,fTape*.011), nz=fTapeNoise*.01; vec3 L=vec3(.299,.587,.114); float y=dot(c.rgb,L); c.rgb=mix(c.rgb,vec3(y)+(z-dot(z,L))*1.12,a*min(1.,fTapeColor*.01)); float e=y-dot(S1(u-vec2(w*1.6,0.),0.).rgb,L); c.rgb+=e*.28*a; float ln=floor(v.y*240.), d=hash(vec2(ln,beat*1.7)); c.rgb+=(d-.5)*.03*a*nz; if(d>1.-.008*a*nz){ float x0=hash(vec2(ln,beat+4.)); c.rgb+=.55*step(x0,v.x)*exp(-(v.x-x0)*24.); } // pé da fita: a faixa rasgada chia, senão num fundo liso ninguém vê
    float ft=(1.-smoothstep(0.,.02+.0002*fTapeTear,v.y))*min(1.,fTapeTear*.01)*a; if(ft>0.){ float s=vn(vec2(v.x*26.+hash(vec2(ln,beat))*60.,ln*.7+beat*9.)); c.rgb=mix(c.rgb,vec3(.1+.75*s*s),ft*(.25+.6*hash(vec2(ln,beat*3.1)))); } c.rgb=clamp(c.rgb,0.,1.); }
  if(fDot>0.){ float z=(2.+fDot*.55)*U; vec4 k=vec4(0.); float an[4]=float[4](.26,1.31,0.,.785), tn=radians(fDotTurn); for(int i=0;i<4;i++){ mat2 m=rot(an[i]+tn); vec2 g=m*(v*R)/z, e=(floor(g)+.5)*z; vec4 s=S1(u+(e*m-v*R)/R,log2(max(1.,z*.5))); vec3 i3=1.-s.rgb/max(.001,s.a); float K=min(i3.r,min(i3.g,i3.b)); float h=i==3?K:(i==0?i3.r:i==1?i3.g:i3.b)-K*.9; float r=sqrt(clamp(h,0.,1.))*.0076*fDotGain; k[i]=1.-smoothstep(r-.7/z*U-.06,r+.06,length(fract(g)-.5)); } vec3 pr=vec3(1.)*(1.-k.x*vec3(1.,.28,.06))*(1.-k.y*vec3(.08,.95,.42))*(1.-k.z*vec3(0.,.1,.95))*(1.-k.w*.93); c.rgb=pr*c.a; }
  if(fSoft>0.){ float sr=gl+(fSoftR-50.)*.05; vec4 g=(S(u,3.+sr)+S(u,4.5+sr)+S(u,6.+sr))/3.; c=mix(c,DAY?vec4(min(g.rgb,DY.rgb*(1.-ik(c.rgb)*ik(g.rgb)*1.6)),max(c.a,g.a)):max(g,c*g*1.6),fSoft*.01); }
  // no papel claro não há luz pra somar: o brilho vira tinta que se espalha em volta
  if(DAY){
    if(fHalo>0.){ float hr=gl+(fHaloR-50.)*.05; vec3 g=ik(S(u,3.2+hr).rgb)*.9+ik(S(u,4.6+hr).rgb)+ik(S(u,6.+hr).rgb)*.8; float h=smoothstep(fHaloCut*.01,fHaloCut*.01+.84,dot(g,vec3(.37))-dot(ik(textureLod(T,vec2(.5),12.).rgb),vec3(.36))); vec3 t=1.-mix(tint(fract((14.+fHaloHue)/360.+1.)),vec3(1.),.06); c.rgb*=1.-clamp(t*h*(1.-.55*dot(ik(c.rgb),vec3(.33)))*fHalo*.0044,0.,1.); }
    if(fGlow>0.){ float gr=gl+(fGlowR-50.)*.05; vec3 g=(ik(S(u,2.+gr).rgb)+ik(S(u,3.5+gr).rgb)*1.2+ik(S(u,5.+gr).rgb)*1.4+ik(S(u,6.5+gr).rgb)*1.2)/4.8; g*=smoothstep(fGlowCut*.006-.001,fGlowCut*.009,max(g.r,max(g.g,g.b))); c.rgb*=1.-clamp(g*g*fGlow*.014,0.,.96); }
    if(fBloom>0.){ vec3 g=vec3(0.); float n=0.; for(int i=0;i<7;i++){ float k=float(i)/6., a=exp(-k*1.05); g+=ik(S(u,1.4+gl+k*(2.6+fBloomR*.048)).rgb)*a; n+=a; } g/=n; float m=max(g.r,max(g.g,g.b)); g=m*pow(g/max(m,.001),vec3(1.+fBloomPop*.014))*smoothstep(fBloomCut*.006-.001,fBloomCut*.009,m); c.rgb*=1.-clamp(g*fBloom*.011,0.,.96); }
    if(fStar>0.){ vec3 z=vec3(0.); float n=0.; vec2 w=vec2(cos(radians(fStarTurn))*M/R.x,sin(radians(fStarTurn))*M/R.y)*.000019*fStarN; for(int i=1;i<13;i++){ float k=float(i), a=exp(-k*.21); vec2 e=w*k*k*.62; z+=max(ik((S1(u+e,1.2+k*.34+gl).rgb+S1(u-e,1.2+k*.34+gl).rgb)*.5)-fStarCut*.004,0.)*a; n+=a; } c.rgb*=1.-clamp(z/n*fStar*.016,0.,.96); }
  }
  if(!DAY&&fHalo>0.){ float hr=gl+(fHaloR-50.)*.05; vec3 g=S(u,3.2+hr).rgb*.9+S(u,4.6+hr).rgb+S(u,6.+hr).rgb*.8; float b=dot(g,vec3(.37)), h=smoothstep(fHaloCut*.01,fHaloCut*.01+.56,b-dot(textureLod(T,vec2(.5),12.).rgb,vec3(.36))); vec3 t=mix(tint(fract((14.+fHaloHue)/360.+1.)),vec3(1.),.06); c.rgb=1.-(1.-c.rgb)*(1.-clamp(t*h*(1.-.55*dot(c.rgb,vec3(.33)))*fHalo*.0062,0.,1.)); c.a=max(c.a,h*min(1.,fHalo*.004)); }
  if(!DAY&&fGlow>0.){ float gr=gl+(fGlowR-50.)*.05; vec4 g=(S(u,2.+gr)+S(u,3.5+gr)*1.2+S(u,5.+gr)*1.4+S(u,6.5+gr)*1.2)/4.8; g*=smoothstep(fGlowCut*.006-.001,fGlowCut*.009,max(g.r,max(g.g,g.b))); vec4 k=g*g*fGlow*.018; c=1.-(1.-c)*(1.-clamp(k,0.,1.)); }
  // bloom: cada luz vaza na própria cor; o vermelho vai mais longe e o azul fica perto
  if(!DAY&&fBloom>0.){ vec3 g=vec3(0.); float n=0., al=0.; for(int i=0;i<7;i++){ float k=float(i)/6., a=exp(-k*1.05); vec4 s=S(u,1.4+gl+k*(2.6+fBloomR*.048)); g+=s.rgb*mix(vec3(.72,.95,1.25),vec3(1.3,.98,.72),k)*a; al+=s.a*a; n+=a; } g/=n; float m=max(g.r,max(g.g,g.b)); g=m*pow(g/max(m,.001),vec3(1.+fBloomPop*.014))*smoothstep(fBloomCut*.006-.05,fBloomCut*.006+.42,m); c.rgb=1.-(1.-c.rgb)*(1.-clamp(g*fBloom*.015,0.,1.)); c.a=max(c.a,min(1.,al/n*fBloom*.01)); }
  if(!DAY&&fStar>0.){ vec3 z=vec3(0.); float n=0.; vec2 w=vec2(cos(radians(fStarTurn))*M/R.x,sin(radians(fStarTurn))*M/R.y)*.000019*fStarN; for(int i=1;i<13;i++){ float k=float(i), a=exp(-k*.21); vec2 e=w*k*k*.62; vec3 s=S1(u+e,1.2+k*.34+gl).rgb+S1(u-e,1.2+k*.34+gl).rgb; z+=max(s*.5-fStarCut*.01,0.)*a; n+=a; } z/=n; c.rgb=1.-(1.-c.rgb)*(1.-clamp((z*.7+vec3(dot(z,vec3(.333)))*vec3(.22,.34,.62))*fStar*.028,0.,1.)); }
  // cores sem a transparência misturada, senão o contraste comeria a beirada
  float A=c.a; vec3 x=A>.001?c.rgb/A:c.rgb;
  if(fHue!=0.){ float a=radians(fHue),s=sin(a),k=cos(a); vec3 w=vec3(.57735); x=x*k+cross(w,x)*s+w*dot(w,x)*(1.-k); }
  if(fSat!=0.) x=mix(vec3(dot(x,vec3(.299,.587,.114))),x,1.+fSat*.01);
  x=(x-.5)*(1.+fCon*.01)+.5+fLite*.0065;
  // paleta curta: o que falta de cor vira pontilhado, no tamanho do pixel
  if(fBits>0.){ float B=fPix>0.?max(1.,(fPix+1.)*U*1.4):max(1.,floor(U*.017*fBitsN+.5)), n=max(1.,floor(mix(20.,1.35,pow(fBits*.01,.55)))); x=floor(clamp(x,0.,1.)*n+mix(.5,bay(floor((v-.5)*R/B)+512.)*.98,sqrt(fBitsDot*.01)))/n; }
  x*=knit*loom;
  if(fRib>0.){ float e=smoothstep(.02,.02+fRibW*.0032,.5-abs(rf)); x=x*mix(1.,.12+.98*e,fRib*.01)*(1.+fRib*.0022); }
  if(fTube>0.){ float k=fTube*.01; float sz=U*fTubeN*.01; vec3 m=1.+k*.0042*fTubeMask*cos(6.2831853*(v.x*R.x/(sz*3.2)-vec3(0.,.333,.667))); float row=1.-k*.0034*fTubeLine*(.5+.5*cos(6.2831853*v.y*R.y/(sz*3.4)));
    if(fTubeRoll>0.){ float b=fract(v.y+mv*ph/6.2831853+.2); row*=1.+fTubeRoll*.01*(.75*smoothstep(.72,1.,b)*step(b,.995)-.22); }
    // fundo claro não tem folga pra brilhar: a tela só escurece de leve e a borda é o próprio papel
    vec3 q2=DAY?DY.rgb:vec3(0.); float sun=smoothstep(.5,.8,dot(q2,vec3(.3,.59,.11)));
    x*=mix(m*row*(1.+k*.26),(1.+(m-1.)*.3)/(1.+k*.126)*mix(1.,row,.6),sun); x=mix(q2*.86*sun,x,tube); }
  // o papel é a cor do canto da arte: é ela que aparece onde a tinta falha
  vec4 pq=pw(); vec3 pp=pq.a>.01?pq.rgb/pq.a:vec3(1.);
  if(fWater>0.){ vec3 e=S(u,2.6+gl).rgb-c.rgb; float k=length(e), w=fWater*.01; x*=1.-min(.55*max(1.,fWaterEdge*.005),k*.0075*fWaterEdge*w); x=mix(x,pp,clamp((fb(P*.022+9.)-.38)*.0075*fWaterWash*w,0.,.6)); x+=(vn(P*.9)-.5)*.05*w; }
  if(fChalk>0.){ vec2 pz=P*100./fChalkN, g=rot(radians(fChalkTurn))*pz; float n=vn(g*vec2(.05,.62)+beat*9.)*.5+vn(pz*.75+beat*5.)*.34+vn(g*vec2(.012,.16))*.16; x=mix(x,pp,smoothstep(1.-fChalk*.0076-.1,1.-fChalk*.0076+.04,n+.12)*.94); }
  if(fInk>0.){ vec2 pz=P*100./fInkN; float n=fb(pz*.035+beat*4.)*.55+vn(pz*.95+beat*11.)*.45; x=mix(x,pp,smoothstep(.98-fInk*.006,1.02-fInk*.006+.06,n+.14)*.92); }
  if(fPaper>0.){ vec2 pz=P*100./fPaperN; float n=fb(pz*.33)-.5+((vn(rot(.5)*pz*vec2(.035,.8))-.5)*.5+(vn(rot(-1.1)*pz*vec2(.04,.9))-.5)*.4)*fPaperFib*.01; x*=1.+n*fPaper*.0032; x+=n*fPaper*.0005; }
  if(fAge>0.){ float k=clamp(fAge*.01*(1.+(.4*fb(P*.005+4.)-.2)*fAgeSpot*.01),0.,1.), wm=fAgeWarm*.01; x=mix(x,pow(clamp(x,0.,1.),mix(vec3(.98),vec3(.84,.98,1.16),wm))*max(mix(vec3(.8),vec3(.92,.8,.66),wm),0.)+mix(vec3(.066),vec3(.09,.055,.052),wm),k); }
  if(fDust>0.){ float n=fDust*.01; n*=1.+n*n*1.2; for(int i=0;i<2;i++){ vec2 g=P*100./fDustN/(i==0?19.:47.)+float(i)*31., id=floor(g), f=fract(g)-.5; float h=hash(id+beat*17.+float(i)*7.); if(h>1.-.045*n*max(1.,fDustN*.01)){ vec2 o2=(vec2(hash(id+3.+beat),hash(id+8.+beat))-.5)*.5; float t=hash(id+11.+beat)*6.28; vec2 d2=rot(t)*(f-o2)*vec2(1.,i==0?1.5:5.)+(vn(f*7.+id)-.5)*.16; float a=1.-smoothstep(.03,.075,length(d2)*(i==0?1.:.8)); x=mix(x,hash(id+20.)>.35?vec3(.95,.92,.86):vec3(.04,.03,.03),a*.85); } }
    float cx=floor(P.x/1.6), sc=hash(vec2(cx,floor(beat*.5)+2.)); if(sc>1.-.000045*n*fDustLine) x=mix(x,vec3(.93,.95,.9),.5*smoothstep(.42,.6,vn(vec2(cx,P.y*.01+beat)))); }
  if(fGrain>0.){ vec2 b=floor(v*R/max(1.,U*.011*fGrainN))+beat*13.; float g=hash(b); x+=(mix(vec3(g),vec3(g,hash(b+31.),hash(b+67.)),fGrainHue*.01)-.5)*fGrain*.0045; }
  if(fEdge>0.) x*=1.-min(1.,fEdge*.01*smoothstep(fEdgeR*.01,(fEdgeR+fEdgeSoft)*.01,d));
  o=vec4(clamp(x,0.,1.)*A,A); }`;

// de onde a onde vai cada faixa do grid elástico
function elasticSplit(o, key, turn, t, amount) {
  const n = Math.max(1, Math.min(40, Math.round(o[key] ?? FINISH_ZERO[key])));
  const how = { force: amount / 100, seed: Math.round(o.fElasS || 1) + turn };
  const k = (o.fElasStep || 0) / 100;
  const calm = elasticCuts(n, t, how);
  if (!k || t == null) return calm;
  const held = elasticCuts(n, t, { ...how, move: 'steps' });
  return calm.map((v, i) => v + (held[i] - v) * k);
}
// no celular a memória da placa acaba: guarda menos programas
const SMALL = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export function createFinish(gl) {
  const made = new Map(); // um programa por combinação de efeitos ligados
  let ink = null; // a impressão com tinta vazando vem antes de tudo
  let tex = null;
  let failed = false;
  const make = (on, day) => {
    const P = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragOf(on, day)]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(P, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error('acabamento', gl.getProgramInfoLog(P));
      failed = true;
      return null;
    }
    P.u = Object.fromEntries(['T', 'R', 'F', 'ph', 'mv', 'fr', 'Q', 'DY', 'EC', 'ER'].map((n) => [n, gl.getUniformLocation(P, n)]));
    tex ||= gl.createTexture();
    return P;
  };
  const programFor = (on, day) => {
    const key = [...on].join() + day;
    const P = made.get(key) || make(on, day);
    made.delete(key);
    if (P) made.set(key, P);
    if (made.size > (SMALL ? 8 : 24)) {
      const [old, gone] = made.entries().next().value;
      gl.deleteProgram(gone);
      made.delete(old);
    }
    return P;
  };
  // from: de onde vem a imagem (um canvas), ou nada = o que acabou de ser desenhado aqui
  return function apply(opts, phase = 0, moving = false, from = null, hear = null) {
    if (failed || !finishOn(opts)) return false;
    const live = moving ? finishPulse(opts, phase, hear) : 1;
    // foldAt: de que lado sai a fatia que se dobra (onde há desenho)
    const val = (k) => (k === 'fFrom' ? (opts.fFrom || 0) + (opts.foldAt || 0) : (opts[k] ?? FINISH_ZERO[k]) * (HOW.has(k) ? 1 : live));
    // quem não diz a cor do papel usa a cor de fundo da aba
    const day = opts.dayRgb !== undefined ? opts.dayRgb : dayOf(opts.background ?? (opts.palette?.background || opts.palette?.bg));
    const P = programFor(new Set(FINISH.filter(([k]) => (!HOW.has(k) || k === 'fFold') && opts[k]).map(([k]) => k)), !!day);
    if (!P) return false;
    const c = gl.canvas;
    const held = opts.paintOn || opts.editLetters || opts.handOn || opts.push;
    const was = gl.getParameter(gl.CURRENT_PROGRAM);
    gl.activeTexture(gl.TEXTURE0 + 15);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (from) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, c.width, c.height, 0);
    }
    let image = tex;
    const wet = val('fBleed');
    if (wet > 0) {
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      ink ||= createInkPass(gl);
      const n = (k) => val(k) / 100;
      image = ink(tex, c.width, c.height, {
        mix: Math.min(1, wet / 15), spread: wet * 0.07, count: Math.round(val('fBleedInks')), rag: val('fBleedRag') * Math.min(1, wet / 40), grain: 12 * n('fBleedSize'),
        halo: 52 * n('fBleedHalo'), reach: 11 * n('fBleedFar') * Math.min(1.6, 0.6 + wet / 250), hair: 45 * n('fBleedHair'), rim: 14 * n('fBleedRim'), ink: 134 * n('fBleedFill'), pool: 26 * n('fBleedPool'), mot: 34 * n('fBleedMot'),
        wet: val('fBleedMix') * Math.min(1, wet / 30), wetd: 12 * n('fBleedInto'), drink: 50 * n('fBleedDrink'), damp: val('fBleedDamp'), buck: 40 + val('fBleedDamp'),
        dust: val('fBleedDust'), haze: val('fBleedHaze'), tide: val('fBleedTide'), gran: val('fBleedGran'), grime: val('fBleedGrime'), starve: val('fBleedGap'), slur: val('fBleedDrag'), sdir: val('fBleedTurn'), spat: val('fBleedDrop'), screen: val('fBleedDot') > 0 ? 1 : 0, cell: Math.max(1, val('fBleedDot')), relief: 80 * n('fBleedPaper'),
      }, phase, moving);
      gl.activeTexture(gl.TEXTURE0 + 15);
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const soft = ['fBloom', 'fHaze', 'fBlur', 'fMelt', 'fTape', 'fGlow', 'fStar', 'fSoft', 'fHalo', 'fWater', 'fDot'].some((k) => opts[k] > 0);
    if (soft) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, soft ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.useProgram(P);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform1i(P.u.T, 15);
    gl.uniform2f(P.u.R, c.width, c.height);
    const sent = new Float32Array(SLOTS * 4);
    FINISH.forEach(([k], i) => (sent[i] = held && FINISH_PLACE.includes(k) ? 0 : val(k)));
    gl.uniform4fv(P.u.F, sent);
    if (val('fElas') > 0) for (const [at, key, turn] of [[P.u.EC, 'fElasC', 0], [P.u.ER, 'fElasR', 31]]) {
      const cuts = elasticSplit(opts, key, turn, moving ? phase : null, val('fElas'));
      gl.uniform1fv(at, Float32Array.from({ length: 41 }, (_, i) => cuts[i] ?? 2 + i));
    }
    gl.uniform1f(P.u.ph, (((phase % 1) + 1) % 1) * Math.PI * 2);
    gl.uniform4f(P.u.Q, ...(opts.paperRgb ? [...opts.paperRgb, 1] : [0, 0, 0, 0]));
    gl.uniform4f(P.u.DY, ...(day ? [...day, 1] : [1, 1, 1, 0]));
    gl.uniform1f(P.u.mv, moving ? 1 : 0);
    // a mão redesenha tantas vezes por segundo; a conta fecha na volta do loop
    gl.uniform1f(P.u.fr, Math.floor((((phase % 1) + 1) % 1) * Math.max(1, Math.round((opts.fFps || 10) * (opts.seconds > 0 ? opts.seconds : 4)))));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    if (was) gl.useProgram(was);
    return true;
  };
}

// pra quem desenha em 2D: a placa trata a imagem num canvas à parte e devolve
const newCanvas = (w, h) => (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
export function createFinish2D() {
  let cv = null;
  let gl = null;
  let apply = null;
  let gone = false;
  let rest = 0; // até quando esperar antes de ligar a placa de novo
  let falls = 0;
  const forget = () => {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    cv = gl = apply = null;
  };
  return {
    /** Trata a imagem do target. Diz se tratou: sem placa, ela fica como estava. */
    run(target, opts, phase, moving, hear) {
      if (gone || !finishOn(opts) || performance.now() < rest) return false;
      // o celular derruba a placa quando quer: liga de novo e repete
      for (let turn = 0; turn < 2; turn++) {
        if (gl?.isContextLost()) cv = gl = apply = null;
        if (!cv) {
          cv = newCanvas(target.width, target.height);
          gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
          if (!gl) {
            cv = null;
            break;
          }
          apply = createFinish(gl);
        }
        if (cv.width !== target.width) cv.width = target.width;
        if (cv.height !== target.height) cv.height = target.height;
        let ok = false;
        let whole = null;
        try {
          whole = drawWhole(gl, cv, () => (ok = apply(opts, phase, moving, target, hear)));
          // uma leitura obriga a placa a responder: só assim se sabe que ela caiu
          if (ok && whole === cv) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        } catch (err) {
          if (!gl.isContextLost()) throw err;
        }
        if (gl.isContextLost()) {
          falls++;
          forget();
          continue;
        }
        if (!ok) return false;
        falls = 0;
        const g = target.getContext('2d');
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'copy';
        g.drawImage(whole, 0, 0);
        g.restore();
        return true;
      }
      rest = performance.now() + Math.min(8000, 700 * 2 ** falls);
      return false;
    },
    dispose() {
      forget();
      gone = true;
    },
  };
}

// pra quem pinta por cima do quadro anterior (rastro): com o acabamento ligado,
// o desenho cru fica num canvas escondido e a tela recebe a cópia tratada
export function createFinishLayer(ctx) {
  const finish = createFinish2D();
  const canvas = ctx.canvas;
  let raw = null;
  let on = false;
  let last = [0, false];
  const copy = (to, from) => {
    to.save();
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.globalAlpha = 1;
    to.globalCompositeOperation = 'copy';
    to.drawImage(from, 0, 0);
    to.restore();
  };
  return {
    // onde pintar este quadro
    begin(opts) {
      const now = finishOn(opts);
      if (now) {
        const fresh = !raw || raw.canvas.width !== canvas.width || raw.canvas.height !== canvas.height;
        if (fresh) raw = newCanvas(canvas.width, canvas.height).getContext('2d');
        if (fresh || !on) copy(raw, canvas);
      } else if (on && raw && raw.canvas.width === canvas.width && raw.canvas.height === canvas.height) copy(ctx, raw.canvas);
      on = now;
      if (!on) raw = null;
      return on ? raw : ctx;
    },
    end(opts, phase, moving, hear) {
      last = [phase, moving, hear];
      if (!on) return;
      copy(ctx, raw.canvas);
      finish.run(canvas, opts, phase, moving, hear);
    },
    // a imagem parada, noutro tamanho, igual à da tela
    still: (target, opts) => finish.run(target, opts, ...last),
    dispose() {
      finish.dispose();
      raw = null;
    },
  };
}
