// Cada peça de luz chama o ajuste pelo que ele faz nela, e vai só até onde muda alguma coisa.
// [português, inglês, menor, maior]: sem limite, vale o de sempre.
import { getLang, pick } from '../../core/i18n.js';

export const PIECES = {
  // sinal
  prisms: {rills:['Prismas por linha','Prisms per row',3,40],bend:['Ponta','Tip',0,3]},
  sift: {density:['Quadrados soltos','Loose squares',0.05,2],shine:['Luz que corre','Running light',0,2]},
  barcode: {rills:['Riscos por linha','Lines per row',4,60],weight:['Grossura','Thickness',0.2,3],mirror:['Duas séries cruzadas','Two crossed series']},
  lanes: {levels:['Quantas faixas','How many lanes',2,40],rills:['Degraus','Steps',4,50],bend:['Troca de cor','Color change',0,4],shine:['Quantos acendem','How many light up',0.2,2]},
  crossings: {weight:['Largura das faixas','Band width',0.2,3.4]},
  wafer: {plan:['Formato','Layout',0,1],rills:['Células de lado a lado','Cells across',6,60],bend:['Variação','Variation',0,3],weight:['Grossura do contorno','Outline thickness',0.2,6]},
  hours: {weight:['Tamanho','Size',0.2,1.2]},
  clumps: {rills:['Bolas na altura','Dots high',5,40],ground:['Fundo em degradê','Gradient background']},
  chutes: {bend:['Cortes na faixa','Cuts in the band',0,4]},
  tubes: {rills:['Tubos no lado menor','Tubes on the short side',2,16],tall:['Profundidade','Depth',0,1.5]},
  plates: {rills:['Placas de lado a lado','Plates across',4,30],tall:['Comprimento','Length',0.2,3],bend:['Troca de cor','Color change',0,4]},
  discs: {tall:['Altura','Height',0.1,1.1],weight:['Largura','Width',0.2,4],blur:['Fora de foco','Out of focus',0,3],bend:['Troca de cor','Color change',0,4]},
  bricks: {plan:['Formato','Layout',0,2],weight:['Comprimento do tijolo','Brick length',0.3,6]},
  heights: {rills:['Pontos por lado','Points per side',4,26],tall:['Altura','Height',0,3],lean:['Inclinação','Tilt',10,90]},
  scope: {levels:['Anéis','Rings',2,9],rills:['Marcas em volta','Marks around it',4,60],sheer:['Feixe','Beam',0.1,3]},
  floors: {levels:['Quantos andares','How many floors',2,8],rills:['Peças por lado','Pieces per side',3,20],tall:['Altura','Height',0,5],lean:['Inclinação','Tilt',10,70],ground:['Chão opaco','Solid floor']},
  chips: {weight:['Grossura dos cabos','Cable thickness',0.2,2],bend:['Canto redondo','Rounded corner',0,3]},
  shades: {plan:['Direção','Direction',0,1],rills:['Faixas','Bands',3,60],bend:['Repetir as cores','Color repeats',0,4]},
  dial: {rills:['Resolução','Resolution',10,60],weight:['Linhas','Lines',0.2,5]},
  crossglass: {levels:['Quadros','Panels',1,16],bend:['Cortes','Cuts',0,3],weight:['Tamanho dos círculos','Circle size',0.2,1.8],mirror:['Espelhado','Mirrored']},
  worm: {rills:['Resolução','Resolution',6,45],weight:['Grossura','Thickness',0.6,3],tall:['Comprimento','Length',0.1,3],ground:['Grid no fundo','Grid behind']},
  massif: {rills:['Resolução','Resolution',14,64],levels:['Curvas de nível','Contour lines',2,40],tall:['Altura','Height',0.2,3],plan:['Desenho','Style',0,2]},
  airspace: {levels:['Anéis','Rings',2,14],rills:['Raios','Spokes',3,48],weight:['Tamanho dos sinais','Marker size',0.3,3],sheer:['Força do feixe','Beam strength',0,4]},
  board: {rills:['Trilhos por chip','Traces per chip',1,24],weight:['Grossura dos trilhos','Trace thickness',0.3,4]},
  boxes: {pieces:['Quantas caixas','How many boxes',1,12],rills:['Suavidade do degradê','Gradient smoothness',4,32],tall:['Altura','Height',0.2,3],bend:['Variedade de cor','Color variety',0.1,3],sized:['Da menor pra maior','Smallest to largest']},
  voxels: {levels:['Blocos por lado','Blocks per side',3,24],rills:['Andares','Floors',6,48],tall:['Altura','Height',0.3,2]},
  glowcards: {levels:['Colunas','Columns',1,12],bend:['Variedade de cor','Color variety',0,3],sheer:['Sombra em cada cartão','Shadow on each card',0,2]},
  gelrun: {levels:['Colunas','Columns',2,40],rills:['Marcas por coluna','Marks per column',4,60],pieces:['Grupos de cor','Color groups',1,12],bend:['Altura desigual','Uneven height',0,2.4]},
  waveribbons: {levels:['Fitas','Ribbons',1,9],pieces:['Colunas','Columns',4,80],rills:['Riscos por coluna','Stripes per column',4,40],tall:['Peso do valor','Value strength',0,3],bend:['Ondulação','Waviness',0,3],weight:['Grossura','Thickness',0.2,1.8]},
  spring: {bend:['Fecha pro lado direito','Narrows to the right',0,1.6],pieces:['Fios','Threads',20,400],rills:['Raios no fundo','Rays behind',0,40]},
  flares: {rills:['Pixels','Pixels',9,60],levels:['Braços','Arms',1,12],bend:['Alcance dos braços','Arm reach',0,1.6]},
  arcgrid: {levels:['Grade','Grid',2,24],rills:['Pontos no fundo','Dots behind',10,60],bend:['Altura dos arcos','Arc height',0.2,1.6]},
  ribbars: {levels:['Colunas','Columns',1,8],rills:['Nervuras','Ribs',4,60],bend:['Variedade de cor','Color variety',0,3],mirror:['Centralizado','Centered']},
  finesteps: {rills:['Listras','Stripes',3,50],bend:['Altura','Height',0.2,1.5],sized:['Do maior pro menor','Largest to smallest']},
  mapstack: {levels:['Camadas','Layers',1,12],rills:['Resolução','Resolution',6,40],weight:['Grossura do traço','Line thickness',0.3,4],bend:['Desencontro','Offset',0,4]},
  overplan: {levels:['Grid','Grid',6,60],bend:['Tamanho','Size',0.2,3],sheer:['Opacidade','Opacity',0.1,1.6]},
  marker: {levels:['Marcas','Marks',1,20],weight:['Altura da marca','Mark height',0.2,3],bend:['Tinta arrastada','Dragged ink',0,3]},
  confetti: {levels:['Colunas','Columns',1,24],pieces:['Quantas bolinhas','How many dots',100,4000],rills:['Listras','Stripes',2,40],weight:['Tamanho das bolinhas','Dot size',0.3,4]},
  fallsline: {pieces:['Colunas','Columns',10,160],rills:['Pontos por coluna','Dots per column',5,60],tall:['Altura do pico','Peak height',0,4],bend:['Espaço cresce pra direita','Spacing grows to the right',0,3]},
  threadtree: {levels:['Galhos','Branches',1,12],rills:['Fios embaixo','Threads below',3,60],bend:['Abertura dos fios','Thread spread',0,2]},
  threadcones: {levels:['Cones','Cones',1,24],rills:['Fios por cone','Threads per cone',2,60],bend:['Cor muda no fio','Color along the thread',0,4]},
  pixelcloud: {rills:['Linhas','Rows',6,90],bend:['Comprimento das faixas','Stripe length',0,4],levels:['Grid no fundo','Grid behind',0,12]},
  emblems: {levels:['Por linha','Per row',1,12]},
  chainlinks: {levels:['Colunas','Columns',1,14],pieces:['Elos por coluna','Links per column',2,14],weight:['Grossura do elo','Link thickness',0.3,1.8]},
  suntapes: {levels:['Fitas','Tapes',1,10],rills:['Raios','Rays',5,50]},
  rosewindow: {levels:['Anéis','Rings',2,16],rills:['Leques no fundo','Fans behind',4,30],bend:['Dentes','Teeth',0.3,3],weight:['Contorno','Outline',0,4]},
  patchframe: {levels:['Colunas','Columns',5,21]},
  bricktunnel: {levels:['Anéis','Rings',2,24],rills:['Tijolos','Bricks',8,140],bend:['Fuga do centro','Off-center',0,3],weight:['Tamanho','Size',0.3,3]},
  cutouts: {pieces:['Painéis','Panels',1,24],rills:['Pixels no recorte','Pixels in the cutout',8,60],smooth:['Recorte liso','Smooth cutout'],plan:['Composição','Composition',0,11],levels:['Traços por cima','Strokes on top',0,4]},
  gridfunnel: {pieces:['Pontos na largura','Dots across',6,60],levels:['Saídas','Outputs',1,12],rills:['Fios','Threads',4,80]},
  cableloops: {rills:['Cabos','Cables',6,160],bend:['Barriga','Belly',0.2,1.5],weight:['Grossura','Thickness',0.2,4]},
  netgrid: {levels:['Por linha','Per row',1,8],pieces:['Redes','Networks',1,60],rills:['Nós no maior valor','Nodes at the top value',10,140]},
  cockpit: {pieces:['Mostradores na largura','Gauges across',3,18],hole:['Recorte do painel','Panel outline']},
  starbursts: {pieces:['Estrelas','Stars',4,80],levels:['Camadas','Layers',1,9],weight:['Tamanho','Size',0.3,3],hole:['Brilhos em cruz','Cross flares']},
  pixelring: {levels:['Fileiras','Rows',1,5],pieces:['Blocos em volta','Blocks around',0,14],plan:['Cores','Colors',0,1]},
  stems: {levels:['Hastes por lado','Stems per side',3,16],bend:['Giro da malha','Grid rotation',-2,2],plan:['Malha','Mesh',0,1]},
  lightbeams: {pieces:['Feixes','Beams',6,160],rills:['Rastros','Trails',2,90],bend:['Abertura dos rastros','Trail spread',0,2.5]},
  scanbox: {pieces:['Traços','Dashes',200,9000],tall:['Altura da coluna','Column height',0.2,1.6],bend:['Giro','Rotation',-1,1]},
  cubes: {rills:['Cubos por lado','Cubes per side',2,14],tall:['Altura','Height',0.2,3]},
  gauge: {rills:['Cápsulas por linha','Capsules per row',6,60],weight:['Largura','Width',0.2,1.3]},
  jar: {pieces:['Quantas bolinhas','How many balls',40,700],weight:['Contorno','Outline',0.2,6]},
  bundle: {rills:['Linhas por onda','Lines per wave',4,60],bend:['Abertura','Spread',0,4],ground:['Régua','Ruler']},
  pinch: {rills:['Quantidade de fios','Number of threads',4,58],bend:['Curva','Curve',0.3,3],hole:['Largura do nó','Knot width',0,0.9]},
  crater: {levels:['Curvas','Contours',3,40],tall:['Altura','Height',0,4],lean:['Inclinação','Tilt',12,90],ground:['Parede em grid','Grid wall']},
  panels: {levels:['Blocos por linha','Blocks per row',1,12],rills:['Riscos por bloco','Lines per block',3,60],plan:['Formato','Layout',0,2]},
  cloudbox: {pieces:['Quantos pontos','How many dots',60,1000],plan:['Formato','Layout',0,1],tall:['Altura','Height',0,2],lean:['Inclinação','Tilt',5,90]},
  ledger: {rills:['Fios por linha','Threads per row',6,50],levels:['Grupos','Groups',2,8]},
  // fim do sinal
  fans: { rills: ['Dobras', 'Folds', 2, 40], overlap: ['Um por cima do outro', 'Overlap'], tall: ['Distância da sombra', 'Shadow distance'], shine: ['Contraste da dobra', 'Fold contrast'] },
  pleats: { tall: ['Altura do vinco', 'Crease height', 0, 3], bend: ['Inclinação', 'Slant', 0, 3], spin: ['De onde vem a luz', 'Light direction'], shine: ['Contraste da luz', 'Light contrast'], weight: ['Linha do vinco', 'Crease line'] },
  pinwheels: { rills: ['Pás', 'Blades', 3, 16], weight: ['Tamanho', 'Size', 0.2, 2], bend: ['Curva da pá', 'Blade curl', 0, 2.5], tall: ['Distância da sombra', 'Shadow distance'], ground: ['Fundo colorido', 'Colored background'] },
  plait: { weight: ['Largura da tira', 'Strip width', 0.2, 3], rills: ['Riscos na tira', 'Lines on the strip', 0, 10], tall: ['Distância da sombra', 'Shadow distance'], shine: ['Escuro embaixo', 'Darker underneath', 0, 2] },
  torn: { bend: ['Rasgo irregular', 'Uneven tear'], weight: ['Beirada branca', 'White edge'], tall: ['Distância da sombra', 'Shadow distance'], overlap: ['Um por cima do outro', 'Overlap'], pull: ['Papel torto', 'Crooked paper'], ground: ['Desenho no papel', 'Drawing on paper'] },
  corners: { tall: ['Quanto a folha vira', 'How far it turns', 0, 3], bend: ['Curva da dobra', 'Fold curve', 0, 2.5], shine: ['Sombra', 'Shadow'] },
  quilling: { rills: ['Voltas', 'Turns', 1, 40], weight: ['Grossura da tira', 'Strip thickness', 0.2, 2], bend: ['Rolo apertado', 'Pinched coils', 0, 2.5], tall: ['Distância da sombra', 'Shadow distance'], shine: ['Brilho na beirada', 'Edge light'] },
  kirigami: { rills: ['Folhas embaixo', 'Sheets underneath', 1, 12], tall: ['Abertura', 'Opening', 0, 3], gap: ['Papel entre cortes', 'Paper between cuts'], bend: ['Corte mais redondo', 'Rounder cut', 0, 3], shine: ['Sombra', 'Shadow'] },
  tunnel: { rills: ['Anéis', 'Rings', 3, 48], tall: ['Comprimento dos blocos', 'Block length', 0.1, 4], gap: ['Espaço entre blocos', 'Gap between blocks'], weight: ['Largura dos blocos', 'Block width'], bend: ['Torção', 'Twist'], blur: ['Névoa no fundo', 'Haze in the distance'] },
  vortex: { rills: ['Braços', 'Arms', 0, 24], hole: ['Olho do furacão', 'Eye of the storm'], weight: ['Grossura das faixas', 'Band thickness'], bend: ['Torção', 'Twist'], shine: ['Raios de luz', 'Light streaks'] },
  aurora: { tall: ['Altura da luz', 'Light height', 0.1, 5], rills: ['Raios', 'Rays'], bend: ['Ondas', 'Waves'], shine: ['Estrelas', 'Stars'] },
  holo: { gap: ['Espaço entre quadros', 'Gap between tiles'], bend: ['Mudança pelo valor', 'Change by value'], rills: ['Repetir as cores', 'Color repeats'] },
  rain: { rills: ['Fios por valor', 'Threads per value', 1, 8], tall: ['Comprimento do rastro', 'Trail length', 0.1, 5], weight: ['Grossura do fio', 'Thread thickness'], bend: ['Desencontro', 'Stagger'], blur: ['Luz em volta', 'Light around it'] },
  plaid: { weight: ['Largura das faixas', 'Band width'], bend: ['Ondulação', 'Ripple'] },
  papercut: { rills: ['Folhas de papel', 'Paper sheets', 1, 24], tall: ['Distância da sombra', 'Shadow distance'], bend: ['Recorte irregular', 'Uneven cut'], blur: ['Sombra macia', 'Soft shadow'], sheer: ['Opacidade do papel', 'Paper opacity', 0.1, 1], glow: ['Força da sombra', 'Shadow strength'] },
  facets: { bend: ['Pontas fora do centro', 'Off-center tips'], weight: ['Largura do vinco', 'Crease width'], glow: ['Vinco', 'Crease', 0, 1], spin: ['De onde vem a luz', 'Light direction'], shine: ['Contraste da luz', 'Light contrast'] },
  drip: { tall: ['Comprimento', 'Length'], weight: ['Grossura', 'Thickness'], bend: ['Ondulação', 'Ripple'], sheer: ['Opacidade da tinta', 'Paint opacity', 0.1, 1], glow: ['Borda e sombra', 'Edge and shadow'] },
  kaleido: { rills: ['Espelhos', 'Mirrors', 2, 32], gap: ['Zigue-zague', 'Zigzag'], weight: ['Linhas', 'Lines'], bend: ['Torção', 'Twist'] },
  planet: { rills: ['Linhas de latitude', 'Latitude lines'], weight: ['Dither na sombra', 'Dither in the shade', 0.2, 1.8], blur: ['Tamanho da atmosfera', 'Atmosphere size'], shine: ['Luzes da noite', 'City lights at night'], glow: ['Atmosfera', 'Atmosphere'] },
  torus: { tall: ['Altura dos blocos', 'Block height'], weight: ['Grossura do anel', 'Ring thickness', 0.2, 3], bend: ['Torção', 'Twist'], gap: ['Espaço entre blocos', 'Gap between blocks'] },
  helix: { rills: ['Voltas', 'Turns', 0, 20], tall: ['Largura', 'Width', 0.1, 4], weight: ['Grossura', 'Thickness'], bend: ['Degraus inclinados', 'Tilted steps'], sheer: ['Luz dos degraus', 'Step light'], shine: ['Fitas', 'Strands'] },
  city: { tall: ['Altura dos prédios', 'Building height'], gap: ['Largura das ruas', 'Street width'], weight: ['Janelas por andar', 'Windows per floor'], blur: ['Névoa ao longe', 'Distant fog', 0, 2], sheer: ['Luz das janelas', 'Window light'], shine: ['Contorno dos prédios', 'Building edges'], glow: ['Luz da rua', 'Street light'] },
  vinyl: { rills: ['Sulcos', 'Grooves', 1, 24], bend: ['Onda dos sulcos', 'Groove wobble'] },
  harmonic: { rills: ['Voltas do pêndulo', 'Pendulum swings', 1, 40], weight: ['Grossura do traço', 'Line thickness'], bend: ['Perda de força', 'Losing momentum'], gap: ['Espaço', 'Spacing'], shine: ['Troca de cor no traço', 'Color change along the line'], blur: ['Luz em volta', 'Light around it'] },
  ferro: { rills: ['Quantidade de espinhos', 'Number of spikes', 1, 14], tall: ['Altura dos espinhos', 'Spike height'], bend: ['Espinhos mais cheios', 'Fuller spikes', 0, 2] },
  bokeh: { rills: ['Lados', 'Sides', 3, 16], weight: ['Grossura do contorno', 'Outline thickness'] },
  gravity: { bend: ['Força da gravidade', 'Pull'], rills: ['Linhas do grid', 'Grid lines', 4, 60], weight: ['Grossura do grid', 'Grid thickness'], blur: ['Largura do anel', 'Ring width'], shine: ['Estrelas', 'Stars'] },
  soap: { bend: ['Redemoinho da película', 'Film swirl'] },
  flames: { tall: ['Altura do fogo', 'Flame height', 0.1, 5], weight: ['Largura do fogo', 'Flame width'], bend: ['Turbulência', 'Turbulence'] },
  bolts: { tall: ['Comprimento', 'Length', 0.1, 1.05], rills: ['Galhos', 'Branches', 0, 8], weight: ['Grossura', 'Thickness'], bend: ['Zigue-zague', 'Zigzag'], blur: ['Luz em volta', 'Light around it'], shine: ['Clarão nas nuvens', 'Flash in the clouds'] },
  jelly: { tall: ['Comprimento dos fios', 'Tentacle length', 0, 4], rills: ['Fios', 'Tentacles', 0, 14], weight: ['Grossura dos fios', 'Tentacle thickness'], bend: ['Correnteza', 'Current'], shine: ['Nervuras', 'Ribs'] },
  agate: { rills: ['Faixas da pedra', 'Stone bands', 2, 60], weight: ['Emenda entre pedras', 'Seam between stones'], bend: ['Crescimento irregular', 'Uneven growth'], blur: ['Faixas macias', 'Soft bands'], shine: ['Cristais', 'Crystals'] },
  trunk: { hole: ['Miolo', 'Core'], weight: ['Linha entre anéis', 'Line between rings'], rills: ['Riscos por anel', 'Lines per ring', 1, 24], bend: ['Tronco irregular', 'Uneven trunk'], shine: ['Veio da madeira', 'Wood grain'] },
  prisma: { tall: ['Abertura do leque', 'Fan spread', 0.1, 5], bend: ['Curva da luz', 'Light curve'], weight: ['Tamanho do prisma', 'Prism size', 0.2, 3], rills: ['Riscos de luz', 'Light streaks', 1, 40], gap: ['Espaço entre cores', 'Gap between colors'] },
  lasers: { tall: ['Alcance', 'Reach', 0.1, 5], weight: ['Grossura do feixe', 'Beam thickness'], bend: ['Abertura do feixe', 'Beam spread'], rills: ['Círculos', 'Circles', 1, 40], blur: ['Luz em volta', 'Light around it'], shine: ['Fumaça no ar', 'Smoke in the air'] },
  neon: { hole: ['Espaço por dentro', 'Space inside'], weight: ['Grossura do tubo', 'Tube thickness'], blur: ['Luz na parede', 'Light on the wall'], sheer: ['Luz do tubo', 'Tube light'], shine: ['Tubo apagado', 'Unlit tube'] },
  flakes: { rills: ['Galhos', 'Branches', 0, 12], weight: ['Grossura do gelo', 'Ice thickness'], bend: ['Tamanho dos galhos', 'Branch size'], blur: ['Luz em volta', 'Light around it'] },
  vitral: { weight: ['Chumbo entre os vidros', 'Lead between panes'], bend: ['Corte irregular', 'Uneven cut'], sheer: ['Opacidade do vidro', 'Glass opacity', 0.1, 1], shine: ['Textura do vidro', 'Glass texture'], glow: ['Sol atrás', 'Sun behind'] },
};
// Até onde cada ajuste ainda muda o gráfico, medido em cinco formatos e tabelas.
// Fora daqui a peça já chegou no limite dela, e o controle ficaria morto.
const UP = [0, 90, 1]; // inclinação: só um dos lados existe na peça
const UP8 = [8, 90, 1]; // e deitada de vez ela pararia antes do zero
const RING = [0.15, 0.84];
const REACH = {
  silk: { sheer: [0.7, 2.75], rills: [0, 45, 1] }, veils: { overlap: [0, 1.4] }, city: { lean: UP8, weight: [0.8, 6] }, flakes: { rills: [0, 10, 1] }, bokeh: { rills: [4, 16, 1] }, ferro: { rills: [2, 14, 1] }, prisma: { bend: [0, 2] }, tunnel: { weight: [0.2, 3.3] },
  gel: { weight: [0.2, 4.5] }, harmonic: { weight: [1, 6] }, bolts: { weight: [1, 6] }, jelly: { weight: [1, 6] }, swarm: { weight: [0.4, 6] }, rails: { weight: [0.4, 6] }, threads: { bend: [0, 2.35] }, strands: { sheer: [0.1, 4.5] }, cosmos: { weight: [0.75, 5.4], lean: UP },
  rain: { rills: [1, 6, 1] }, blobs: { levels: [2, 15, 1] }, partition: { levels: [2, 6, 1] }, histogram: { bins: [0, 90, 1] }, dashes: { weight: [0.2, 1.3] },
  dotring: { hole: [0.15, 0.87] }, wheel: { hole: [0.09, 0.87] }, radial: { hole: [0.09, 0.81] }, sunburst: { gap: [0.18, 0.6] }, pie: { gap: RING }, donut: { gap: RING }, rose: { gap: RING },
  tower: { lean: [-70, 70, 1] }, mapscene: { lean: [10, 90, 1], tall: [0, 3.8] }, mapflow: { lean: [10, 90, 1], tall: [0, 3.8] },
  ...Object.fromEntries(['torus', 'crystal', 'orbits'].map((k) => [k, { lean: UP }])),
  ...Object.fromEntries(['petals', 'vortex', 'vinyl'].map((k) => [k, { lean: UP8 }])),
  iris: { lean: UP8, sheer: [0.4, 2.4] }, range: { lean: [6, 90, 1] },
};
// quem não tem limite próprio continua no de antes: os maiores são só das peças que pedem
const USUAL = { pieces: [10, 1000, 10], rills: [0, 60], sheer: [0.1, 5], bend: [0, 5], weight: [0.2, 6] };
/** Os limites de um ajuste neste gráfico: os da peça, os medidos ou os de sempre. */
export const reachOf = (chart, k, rule) => REACH[chart]?.[k] || (PIECES[chart]?.[k]?.length > 2 ? PIECES[chart][k].slice(2) : k === 'levels' ? [2, 40, 1] : (rule && USUAL[k]) || rule);
// Contas demoradas: por onde começar a procurar o menor ponto que ainda muda o gráfico.
export const NEAR_END = { plait: 11, kirigami: 8, quilling: 12.5, maplines: 14.5, mapglobe: 11, mapelastic: 9.5, mapbubbles: 12.5, mapscene: 9.5, mapflow: 9.5, terrain: 17 };
/**
 * Entre quais valores alguma coisa muda. Compara a conta do gráfico com a das
 * pontas e procura a virada no meio.
 * @param {(v: number) => any} sign impressão do gráfico com aquele valor
 * @param {number} tight até que distância procurar (na mesma medida de a e b)
 * @returns {[number, number] | null} null: não muda nada
 */
export function reach(sign, a, b, tight, late = () => false, near = null) {
  const t0 = performance.now();
  const first = sign(a);
  // uma conta só já demora: fica com o palpite medido, sem travar o painel
  if (performance.now() - t0 > 45) return [a, near ?? b];
  const last = sign(b);
  const turn = (from, to, same, hint = null) => {
    // um palpite que já está parado poupa metade da procura
    if (hint != null && sign(hint) === same) from = hint;
    if (late() || sign(from + Math.sign(to - from) * tight) !== same) return from;
    let [dead, live] = [from, to];
    while (Math.abs(live - dead) > tight && !late()) {
      const mid = (dead + live) / 2;
      sign(mid) === same ? (dead = mid) : (live = mid);
    }
    return dead;
  };
  if (first === last && [0.25, 0.5, 0.75].every((t) => sign(a + (b - a) * t) === first)) return null;
  const end = turn(b, a, last, near);
  return [turn(a, b, first), end];
}
/** Nome e limites de um ajuste nesta peça, ou null pra usar os de sempre. */
export function pieceOption(chart, k) {
  const p = PIECES[chart]?.[k];
  return p ? { name: pick(p), range: reachOf(chart, k, null) } : null;
}
