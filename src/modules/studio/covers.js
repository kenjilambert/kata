// As capas do Studio: uma por paleta, cada uma com o seu desenho. São formas soltas
// com o efeito Feltro por cima; claro = trama cheia, escuro = trama rala, preto = vazio.
// forma: [qual, tom, x, y, largura, altura, giro], em partes da folha (0 a 1)
// texto: [letras, x, y, altura, 1 = encosta na direita]
const [W, L, S, K] = ['#ffffff', '#d0d0d0', '#262626', '#000000'];
/** Os tons das capas: só dizem onde a trama é cheia ou rala, a cor vem do tema. */
export const COVER_TONES = [W, L, S, K];
const field = ['rect', S, 0.06, 0.05, 0.88, 0.9];
const low = ['rect', S, 0.06, 0.19, 0.88, 0.76];
const title = ['Kata', 0.06, 0.05, 0.09];
const list = (s, h) => [s, 0.94, 0.055, h || 0.03 * s.split('\n').length, 1];
const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

export const COVERS = {
  kata: { felt: { count: 90, seed: 2 }, s: [field, ['rect', W, 0.06, 0.05, 0.4, 0.155], ['rect', L, 0.06, 0.205, 0.53, 0.155], ['rect', W, 0.06, 0.44, 0.26, 0.51], ['rect', W, 0.32, 0.515, 0.62, 0.155], ['rect', L, 0.32, 0.67, 0.4, 0.08], ['rect', W, 0.5, 0.75, 0.44, 0.2], ['rect', K, 0.6, 0.03, 0.42, 0.34]], t: [['Kata\nStudio', 0.63, 0.05, 0.115], ['Felt\nGrid', 0.631, 0.185, 0.055]] },
  // vaso
  terracota: { figure: true, felt: { count: 92, band: 7, seed: 3 }, s: [low, ['rect', W, 0.36, 0.25, 0.28, 0.045], ['rect', W, 0.41, 0.295, 0.18, 0.1], ['disc', W, 0.2, 0.36, 0.6, 0.48], ['ring', L, 0.12, 0.31, 0.26, 0.208], ['ring', L, 0.62, 0.31, 0.26, 0.208], ['rect', W, 0.34, 0.8, 0.32, 0.075], ['rect', W, 0.28, 0.875, 0.44, 0.045]], t: [title, list('Zigzag\nStripes')] },
  // folhas e sol
  tropical: { figure: true, felt: { count: 90, band: 6, way: 3, seed: 5 }, s: [low, ['disc', W, 0.54, 0.22, 0.36, 0.288], ['lens', W, 0.08, 0.3, 0.42, 0.336], ['lens', L, 0.32, 0.54, 0.5, 0.4], ['lens', W, 0.08, 0.6, 0.4, 0.32, 90]], t: [title, list('Steps\nDots')] },
  // suéter
  nordico: { figure: true, felt: { count: 96, band: 7, seed: 1 }, s: [low, ['rect', W, 0.28, 0.26, 0.44, 0.64], ['rect', W, 0.12, 0.26, 0.16, 0.5], ['rect', W, 0.72, 0.26, 0.16, 0.5], ['rect', S, 0.265, 0.42, 0.022, 0.48], ['rect', S, 0.713, 0.42, 0.022, 0.48], ['disc', S, 0.4, 0.19, 0.2, 0.16]], t: [title, list('Knit\nZigzag')] },
  // peixes
  oceano: { figure: true, felt: { count: 98, band: 5, way: 1, seed: 2 }, s: [low, ...row(3, (i) => [['disc', W, [0.12, 0.36, 0.12][i], 0.23 + i * 0.235, 0.27, 0.216], ['triangle', L, [0.36, 0.6, 0.36][i], 0.258 + i * 0.235, 0.2, 0.16, [0, 90, 0][i]], ['rect', K, [0.18, 0.42, 0.18][i], 0.305 + i * 0.235, 0.034, 0.027]]).flat()], t: [title, list('Columns\nFelt')] },
  // letra gigante
  monocromatico: { figure: true, felt: { count: 100, band: 9, seed: 6 }, s: [field, ['K', W, -0.02, -0.08, 1.18], ['rect', K, 0.7, 0.45, 0.32, 0.12]], t: [['Kata', 0.94, 0.475, 0.065, 1]] },
  // cruzes
  neon: { figure: true, felt: { count: 100, band: 6, seed: 4 }, s: [low, ...row(9, (i) => ['cross', i % 2 ? L : W, 0.08 + (i % 3) * 0.29, 0.215 + Math.floor(i / 3) * 0.242, 0.26, 0.208])], t: [title, list('Crosses\nBricks')] },
  // sol cortado
  sunset: { figure: true, felt: { count: 100, band: 6, seed: 3 }, s: [low, ['disc', W, 0.1, 0.24, 0.8, 0.64], ...row(5, (i) => ['rect', S, 0.06, 0.53 + i * 0.072, 0.88, 0.012 + i * 0.007])], t: [title, list('Bands\nFringe')] },
  // árvores
  floresta: { figure: true, felt: { count: 96, band: 6, seed: 2 }, s: [low, ...[[0.08, 0.5, 0.26], [0.34, 0.24, 0.32], [0.67, 0.4, 0.26]].flatMap(([x, y, w]) => [...row(3, (i) => ['diamond', i % 2 ? L : W, x + 0.03 * (2 - i), y + (i * (0.86 - y)) / 4, w - 0.06 * (2 - i), (0.86 - y) / 2]), ['rect', W, x + w / 2 - 0.025, 0.84, 0.05, 0.09]])], t: [title, list('Felt\nPieces')] },
  // arco-íris
  pastel: { figure: true, felt: { count: 88, band: 5, seed: 1, piece: 1, size: 112 }, s: [low, ['arch', W, 0.1, 0.24, 0.8, 0.64]], t: [title, list('Round\nPieces')] },
  // prédios
  urbano: { felt: { count: 100, band: 8, seed: 5 }, s: [low, ...[[0, 0.5], [1, 0.3], [2, 0.58], [3, 0.22], [4, 0.42], [5, 0.62]].flatMap(([i, y]) => [['rect', W, 0.06 + i * 0.1507, y, 0.127, 0.95 - y], ...row(2, (j) => ['rect', K, 0.0965 + i * 0.1507, y + 0.05 + j * 0.13, 0.054, 0.06])])], t: [title, list('Bricks\nGrid')] },
  // quadrados que saem do centro
  vintage: { figure: true, felt: { count: 100, way: 4, band: 5, seed: 2 }, s: [low, ['diamond', W, 0.06, 0.215, 0.88, 0.704], ['diamond', S, 0.36, 0.455, 0.28, 0.224]], t: [title, list('Felt\nSquares')] },
  // asterisco
  acidico: { figure: true, felt: { count: 96, band: 4, way: 4, seed: 3 }, s: [low, ['asterisk', W, 0.06, 0.215, 0.88, 0.704]], t: [title, list('Squares\nBricks')] },
  // argolas
  amonia: { figure: true, felt: { count: 98, band: 6, seed: 2 }, s: [low, ['disc', W, 0.08, 0.215, 0.56, 0.448], ['disc', S, 0.22, 0.327, 0.28, 0.224], ['disc', W, 0.36, 0.48, 0.56, 0.448], ['disc', S, 0.5, 0.592, 0.28, 0.224], ['disc', L, 0.7, 0.24, 0.2, 0.16], ['disc', L, 0.1, 0.74, 0.2, 0.16]], t: [title, list('Checkers\nDots')] },
  // xadrez grande
  cromado: { felt: { count: 96, band: 6, way: 2, seed: 4 }, s: [low, ...row(12, (i) => [i % 3, Math.floor(i / 3)]).filter(([c, r]) => (c + r) % 2 === 0).map(([c, r]) => ['rect', W, 0.06 + c * 0.2933, 0.19 + r * 0.19, 0.2933, 0.19]), ['disc', L, 0.39, 0.4, 0.22, 0.176], ['disc', L, 0.1, 0.59, 0.22, 0.176]], t: [title, list('Blocks')] },
  // vulcão
  vulcanico: { figure: true, felt: { count: 96, band: 6, seed: 5 }, s: [low, ['diamond', W, -0.05, 0.42, 1.1, 1.06], ['rect', K, -0.1, 0.95, 1.2, 0.1], ['rect', S, 0.36, 0.4, 0.28, 0.12], ['rect', L, 0.44, 0.5, 0.12, 0.2], ['disc', W, 0.42, 0.24, 0.16, 0.128], ['disc', L, 0.2, 0.3, 0.1, 0.08], ['disc', L, 0.7, 0.27, 0.12, 0.096]], t: [title, list('Fringe\nZigzag')] },
  // tear que anda pro lado
  jacquard: { felt: { count: 98, band: 8, seed: 3 }, s: [['rect', S, 0.06, 0.13, 0.88, 0.82], ...[0.5, 0.42, 0.5, 0.3, 0.38, 0.2, 0.28, 0.1, 0.2, 0.06].map((x, i) => ['rect', i % 3 === 2 ? L : W, x, 0.13 + i * 0.082, 0.4, 0.082])], t: [['Kata', 0.06, 0.045, 0.06], ['Loom', 0.94, 0.045, 0.06, 1]] },
  // lua
  cianotipo: { figure: true, felt: { count: 92, band: 6, seed: 1 }, s: [low, ['disc', W, 0.12, 0.27, 0.76, 0.608], ['disc', S, 0.44, 0.2, 0.5, 0.4]], t: [title, list('Felt\nGrid')] },
  // colunas que sobem
  ameixa: { felt: { count: 90, way: 1, band: 11, seed: 4, rough: 110 }, s: [['rect', S, 0.06, 0.2, 0.88, 0.75], ...[0.74, 0.62, 0.44, 0.53, 0.35, 0.2].map((y, i) => ['rect', i % 3 === 1 ? L : W, 0.06 + i * 0.1467, y, 0.1467, 0.95 - y])], t: [title, list('Stripes\nZigzag\nCheckers')] },
  // quartos de círculo
  risografia: { figure: true, felt: { count: 88, band: 7, seed: 2, rough: 120 }, s: [['rect', S, 0.05, 0.04, 0.9, 0.92], ...[[0, 1, 0], [1, 0, 90], [1, 1, 180], [0, 2, 270], [1, 2, 0], [2, 1, 90], [2, 2, 180], [0, 3, 90], [1, 3, 180], [2, 3, 270], [2, 0, 180]].map(([c, l, rot], i) => ['quarterCircle', i % 4 === 1 ? L : W, 0.05 + c * 0.3, 0.04 + l * 0.23, 0.3, 0.23, rot]), ['rect', K, 0.03, 0.02, 0.31, 0.24]], t: [['Kata', 0.05, 0.045, 0.072]] },
  // totem
  brinquedo: { figure: true, felt: { count: 96, band: 7, seed: 5 }, s: [field, ['disc', W, 0.3, 0.05, 0.4, 0.32], ['bowtie', W, 0.2, 0.37, 0.6, 0.16], ['rect', L, 0.1, 0.53, 0.8, 0.12], ['triangle', W, 0.1, 0.65, 0.4, 0.3], ['arch', W, 0.5, 0.65, 0.4, 0.3], ['rect', K, 0.04, 0.03, 0.24, 0.13], ['rect', K, 0.74, 0.03, 0.24, 0.13]], t: [['Ka', 0.06, 0.05, 0.09], ['ta', 0.94, 0.05, 0.09, 1]] },
  // janelas de ícones
  fachada: { figure: true, felt: { count: 110, band: 5, seed: 3 }, s: [['rect', S, 0.06, 0.23, 0.88, 0.72], ...row(16, (i) => { const [c, r] = [i % 4, 1 + Math.floor(i / 4)]; return [['arch', 'rect', 'quarterCircle', 'triangle', 'clover', 'stairs', 'disc', 'bowtie'][(c * 3 + r * 5) % 8], [W, L, W, '#a0a0a0'][(c + r) % 4], 0.068 + c * 0.22, 0.056 + r * 0.18, 0.204, 0.163, (c + r) % 2 ? 90 : 0]; })], t: [['Kata', 0.06, 0.05, 0.1], list('Icons\nFelt\nGrid')] },
  // diagonal de blocos
  gel: { felt: { count: 80, way: 3, band: 8, seed: 2 }, s: [field, ...[[0, 0, 1, 2], [1, 1, 1, 2], [2, 2, 1, 2], [3, 3, 1, 2], [0, 2, 1, 1], [1, 3, 1, 2], [2, 4, 2, 1], [0, 4, 1, 1]].map(([c, r, w, h], i) => ['rect', i % 3 === 1 ? L : W, 0.06 + c * 0.22, 0.05 + r * 0.18, w * 0.22, h * 0.18]), ['rect', K, 0.5, 0.03, 0.5, 0.2]], t: [['Kata', 0.94, 0.05, 0.11, 1]] },
  // xadrez de cruzamentos
  madras: { felt: { count: 98, band: 6, way: 2, seed: 7 }, s: [low, ...[0.12, 0.38, 0.74].map((x, i) => ['rect', L, x, 0.19, [0.14, 0.24, 0.1][i], 0.76]), ...[0.25, 0.46, 0.76].map((y, i) => ['rect', W, 0.06, y, 0.88, [0.12, 0.2, 0.08][i]]), ...[0.25, 0.46, 0.76].flatMap((y, j) => [0.12, 0.38, 0.74].map((x, i) => ['rect', (i + j) % 2 ? K : '#a0a0a0', x, y, [0.14, 0.24, 0.1][i], [0.12, 0.2, 0.08][j]]))], t: [title, list('Plaid\nCrossings')] },
  // quadrados que viram faixa
  sinal: { felt: { count: 98, band: 5, seed: 3 }, s: [low, ...row(8, (i) => ['rect', i % 3 === 1 ? L : W, [0.5, 0.39, 0.61, 0.28, 0.5, 0.39, 0.72, 0.5][i], 0.19 + i * 0.095, 0.94 - [0.5, 0.39, 0.61, 0.28, 0.5, 0.39, 0.72, 0.5][i], 0.095]), ...[[0.28, 0], [0.17, 1], [0.39, 2], [0.06, 3], [0.17, 4], [0.28, 5], [0.5, 6], [0.06, 6], [0.28, 7]].map(([x, l], i) => ['rect', i % 2 ? L : W, x, 0.19 + l * 0.095, 0.11, 0.095])], t: [title, list('Squares\nBands')] },
  // favos
  jujuba: { figure: true, felt: { count: 92, band: 5, seed: 6, piece: 1, size: 108 }, s: [low, ...row(5, (l) => row(l % 2 ? 2 : 3, (c) => ['disc', (c + l) % 3 === 1 ? L : W, 0.07 + c * 0.295 + (l % 2) * 0.1475, 0.2 + l * 0.137, 0.27, 0.216])).flat()], t: [title, list('Round\nPieces')] },
  // barras que sobem dos dois lados
  painel: { felt: { count: 100, band: 4, way: 1, seed: 5 }, s: [low, ...row(11, (i) => ['rect', i % 2 ? L : W, 0.06 + i * 0.08, 0.57 - [0.1, 0.2, 0.32, 0.22, 0.36, 0.38, 0.28, 0.34, 0.18, 0.24, 0.08][i], 0.08, 2 * [0.1, 0.2, 0.32, 0.22, 0.36, 0.38, 0.28, 0.34, 0.18, 0.24, 0.08][i]])], t: [title, list('Stripes\nGrid')] },
  // alvo com um quarto aberto
  fosforo: { figure: true, felt: { count: 104, band: 4, seed: 2 }, s: [low, ['disc', W, 0.06, 0.215, 0.88, 0.704], ['disc', S, 0.17, 0.303, 0.66, 0.528], ['disc', L, 0.25, 0.367, 0.5, 0.4], ['disc', S, 0.35, 0.447, 0.3, 0.24], ['disc', W, 0.42, 0.503, 0.16, 0.128], ['rect', K, 0.5, 0.2, 0.46, 0.367]], t: [title, list('Rings\nDots')] },
  // taça
  vinho: { figure: true, felt: { count: 96, band: 6, seed: 4 }, s: [low, ['disc', L, 0.2, 0.17, 0.6, 0.48], ['rect', S, 0.1, 0.15, 0.8, 0.14], ['disc', W, 0.24, 0.28, 0.52, 0.34], ['rect', S, 0.1, 0.15, 0.8, 0.22], ['rect', L, 0.2, 0.29, 0.045, 0.14], ['rect', L, 0.755, 0.29, 0.045, 0.14], ['rect', W, 0.46, 0.64, 0.08, 0.22], ['rect', W, 0.26, 0.855, 0.48, 0.05]], t: [title, list('Felt\nSteps')] },
  // roda dentada
  oficina: { figure: true, felt: { count: 94, band: 6, way: 4, seed: 6 }, s: [low, ...row(12, (i) => ['rect', i % 2 ? L : W, 0.5 + 0.385 * Math.cos((i * Math.PI) / 6) - 0.05, 0.567 + 0.308 * Math.sin((i * Math.PI) / 6) - 0.04, 0.1, 0.08]), ['disc', W, 0.15, 0.287, 0.7, 0.56], ['disc', S, 0.31, 0.418, 0.38, 0.304], ['disc', L, 0.4, 0.49, 0.2, 0.16]], t: [title, list('Squares\nSteps')] },
  // quatro cartas
  berinjela: { felt: { count: 100, band: 7, seed: 1 }, s: [['rect', S, 0.06, 0.19, 0.43, 0.37], ['rect', W, 0.51, 0.19, 0.43, 0.37], ['rect', L, 0.06, 0.58, 0.43, 0.37], ['rect', S, 0.51, 0.58, 0.43, 0.37], ['disc', W, 0.1, 0.24, 0.35, 0.28], ['disc', S, 0.51, 0.375, 0.215, 0.172], ['disc', S, 0.725, 0.203, 0.2, 0.16], ['triangle', S, 0.12, 0.63, 0.31, 0.26], ['lens', L, 0.55, 0.625, 0.35, 0.28]], t: [title, list('Four\nCards')] },
  // concha
  nacar: { figure: true, felt: { count: 94, band: 5, seed: 8, piece: 1, size: 110 }, s: [low, ...[0.86, 0.68, 0.5, 0.32, 0.16].map((w, i) => ['disc', [W, '#808080', L, '#606060', W][i], 0.5 - w / 2, 0.91 - w * 0.8, w, w * 0.8])], t: [title, list('Round\nPieces')] },
  // janelas acesas de noite
  madrugada: { felt: { count: 104, band: 5, seed: 4 }, s: [low, ['disc', L, 0.62, 0.22, 0.24, 0.192], ['disc', S, 0.56, 0.205, 0.2, 0.16], ...[[0.06, 0.52, 0.2], [0.26, 0.36, 0.24], [0.5, 0.6, 0.18], [0.68, 0.46, 0.26]].flatMap(([x, y, w], b) => [['rect', b % 2 ? W : L, x, y, w, 0.95 - y], ...row(Math.floor((0.9 - y) / 0.12), (j) => ['rect', (b + j) % 3 ? K : S, x + w * (j % 2 ? 0.55 : 0.18), y + 0.05 + j * 0.12, w * 0.28, 0.054])])], t: [title, list('Bricks\nLights')] },
  // disco de chips
  silicio: { figure: true, felt: { count: 108, band: 3, way: 2, seed: 9 }, s: [low, ['disc', W, 0.06, 0.215, 0.88, 0.704], ...row(4, (i) => ['rect', S, 0.06, 0.345 + i * 0.141, 0.88, 0.012]), ...row(4, (i) => ['rect', S, 0.228 + i * 0.176, 0.215, 0.015, 0.704]), ['rect', L, 0.419, 0.498, 0.176, 0.141], ['rect', K, 0.243, 0.639, 0.176, 0.141], ['rect', K, 0.595, 0.357, 0.176, 0.141]], t: [title, list('Grid\nDots')] },
  // morros em curva de nível
  relevo: { figure: true, felt: { count: 98, band: 4, way: 1, seed: 7 }, s: [low, ...[[0.44, 0.24], [0.31, 0.344], [0.18, 0.448]].flatMap(([w, y]) => [['diamond', W, 0.5 - w, y, w * 2, w * 1.6], ['diamond', S, 0.5 - w + 0.06, y + 0.06, w * 2 - 0.12, w * 1.6 - 0.1]]), ['disc', L, 0.74, 0.22, 0.2, 0.16], ['rect', K, -0.1, 0.95, 1.2, 0.1]], t: [title, list('Contour\nLines')] },
  // gelo quebrando
  degelo: { figure: true, felt: { count: 92, band: 7, way: 3, seed: 2 }, s: [low, ['triangle', W, 0.06, 0.2, 0.44, 0.36], ['triangle', L, 0.5, 0.2, 0.44, 0.36, 180], ['triangle', L, 0.06, 0.57, 0.44, 0.36, 90], ['triangle', W, 0.5, 0.57, 0.44, 0.36, 270], ['diamond', W, 0.32, 0.421, 0.36, 0.288], ['diamond', S, 0.42, 0.501, 0.16, 0.128]], t: [title, list('Triangles\nZigzag')] },
  // quatro quadrantes
  quadrante: { figure: true, felt: { count: 90, band: 6, seed: 5 }, s: [low, ['quarterCircle', W, 0.06, 0.207, 0.44, 0.352], ['quarterCircle', L, 0.5, 0.207, 0.44, 0.352, 180], ['quarterCircle', L, 0.06, 0.559, 0.44, 0.352, 180], ['quarterCircle', W, 0.5, 0.559, 0.44, 0.352], ['disc', S, 0.4, 0.479, 0.2, 0.16]], t: [title, list('Quarter\nCircles')] },
  // caixa de som
  pista: { figure: true, felt: { count: 100, band: 5, seed: 6 }, s: [low, ['rect', L, 0.2, 0.22, 0.6, 0.7], ['disc', S, 0.36, 0.25, 0.28, 0.224], ['disc', W, 0.43, 0.306, 0.14, 0.112], ['disc', S, 0.24, 0.49, 0.52, 0.416], ['disc', W, 0.31, 0.546, 0.38, 0.304], ['disc', S, 0.43, 0.642, 0.14, 0.112], ['rect', W, 0.06, 0.22, 0.1, 0.7], ['rect', W, 0.84, 0.22, 0.1, 0.7]], t: [title, list('Sound\nRings')] },
  // papel cortado
  recorte: { figure: true, felt: { count: 88, band: 6, seed: 3, rough: 120 }, s: [low, ['arch', W, 0.08, 0.22, 0.4, 0.32], ['lens', L, 0.5, 0.22, 0.42, 0.336], ['clover', L, 0.08, 0.57, 0.42, 0.336], ['stairs', W, 0.52, 0.57, 0.4, 0.34], ['disc', S, 0.63, 0.324, 0.16, 0.128]], t: [title, list('Cut\nPieces')] },
};
export const COVER_KEYS = Object.keys(COVERS);
