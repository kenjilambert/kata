// Logo do Kata — em vez de uma imagem fixa, é o próprio gerador do Azulejo
// rodando uma vez: grade 2x2 (ou 3x3 no Mosaico, ver main.js), tema
// Terracota, fundo transparente, seed aleatória a cada carregamento (como
// se a pessoa tivesse acabado de clicar em "Novo azulejo" assim que abre o
// site). Cada visita mostra uma composição diferente, sempre dentro da
// mesma "família" visual.
import { generateIcon, renderGridToSvg } from '../modules/grid-icons/generator.js';
import { randomSeed, createRng } from '../core/seed.js';

const LOGO_ICON_SIZE = 40;

// só as 3 cores oficiais do site (--accent, --accent-2, --text) — nunca a
// paleta de verdade do preset Terracota (que tem mais tons, tipo marrom e
// verde oliva, que não fazem parte da identidade visual do site).
const LOGO_COLORS = [
  { color: '#ea4530', weight: 2 },
  { color: '#3aa1d8', weight: 2 },
  { color: '#f1eec0', weight: 1 },
];

// grade (2x2 ou 3x3) — mesmo tamanho em pixels no site sempre (LOGO_ICON_
// SIZE não muda), só a densidade da grade; usado pra diferenciar visualmente
// qual módulo está ativo (Azulejo = 2x2, Mosaico = 3x3, ver main.js).
export function renderDynamicLogo(size = 2) {
  return generateIcon({
    seed: randomSeed(),
    size,
    iconSize: LOGO_ICON_SIZE,
    symmetry: 'mirror-full',
    // o tema Terracota usa 0.85 de densidade — numa grade 2x2 (só 4
    // células) isso às vezes sorteava uma célula vazia e o logo saía "sem
    // nada". Forçado em 1 aqui: o logo nunca pode aparecer em branco.
    fillDensity: 1,
    // 0 aqui (o tema usa 0.2) — subdivisão quebra uma célula em formas
    // menores dentro dela, o que num logo de 40px só deixa tudo poluído/
    // grande demais pro tamanho, mesmo na versão 3x3 (mais células já
    // bastam pra diferenciar, não precisa de subdivisão em cima).
    subdivisionChance: 0,
    detailGradient: 'center',
    shapesAllowed: ['diamond', 'square', 'triangle', 'quarterCircleInverse', 'disc'],
    colors: LOGO_COLORS,
    fillEnabled: true,
    strokeEnabled: false,
    appearance: { transparentBackground: true },
  });
}

// formas que ainda dão pra reconhecer numa célula de ~13px (ícone de 40px
// ÷ grade 3x3) — nada com detalhe fino (anel, asterisco...) que vira uma
// mancha nesse tamanho; 'quarterCircleInverse' é orientável (canto),
// escolhido junto do resto pra dar uma variação de silhueta, não só cor.
const SOUND_LOGO_SHAPES = ['square', 'disc', 'diamond', 'quarterCircleInverse'];

// cor fixa por LINHA (não por altura/valor calculado, não por coluna) —
// de cima pra baixo: creme, azul, vermelho. Sempre as 3 cores JÁ usadas no
// site (LOGO_COLORS), nunca uma mistura/intermediária.
const SOUND_LOGO_ROW_COLORS = ['#f1eec0', '#3aa1d8', '#ea4530'];

// fase da onda — anda um passo pequeno por chamada (ver PHASE_STEP), nunca
// reseta: é o que faz a onda continuar deslizando pra direita indefinidamente
// em vez de reiniciar/pular toda hora. Módulo (não closure) pelo mesmo
// motivo do comentário antigo aqui: chamado do nível de módulo (main.js).
let soundLogoPhase = 0;

// passo da fase por chamada — pequeno o bastante (com o intervalo de
// main.js) pra parecer uma onda deslizando suave, não um "pulo" de estado
// aleatório em estado a cada troca (era esse o defeito da versão anterior,
// com alturas independentes sorteadas por coluna).
const PHASE_STEP = 0.35;

// logo da aba Som — em vez do padrão aleatório de sempre (que não lembra
// nada de áudio), uma grade 3x3 fixa onde cada COLUNA é uma barrinha de
// espectrômetro (formas empilhadas de baixo pra cima, o resto da coluna em
// branco). A altura de cada coluna segue uma senoide deslocada pelo ÍNDICE
// da coluna — uma onda de verdade viajando da esquerda pra direita (fase
// da coluna 0 sempre um passo à frente da 1, que fica um passo à frente da
// 2), não 3 barras subindo/descendo cada uma por conta própria (isso é que
// parecia caótico). A forma de cada coluna é fixa (1 por coluna, não
// sorteada célula a célula) — dá a variedade de silhueta pedida sem virar
// ruído visual a cada quadro.
export function renderSoundLogo() {
  const size = 3;
  soundLogoPhase += PHASE_STEP;
  const heights = Array.from({ length: size }, (_, c) => {
    // seno vai de -1 a 1; mapeado pra 1..size (nunca uma barra totalmente
    // vazia, mesma regra de antes). Defasagem de ~1.4 rad por coluna é o
    // que separa visualmente uma onda "viajando" de todas as barras
    // subindo/descendo juntas em uníssono.
    const wave = Math.sin(soundLogoPhase - c * 1.4);
    return 1 + Math.round(((wave + 1) / 2) * (size - 1));
  });
  const columnShapes = [SOUND_LOGO_SHAPES[0], SOUND_LOGO_SHAPES[1], SOUND_LOGO_SHAPES[2]];
  const grid = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const barHeight = heights[c];
      // linha 0 = topo da grade — uma coluna com barHeight=2 preenche as
      // 2 células de BAIXO (linhas size-1 e size-2), deixando o topo em
      // branco, igual a barra de um equalizador de verdade.
      const filledFromBottom = size - r <= barHeight;
      if (!filledFromBottom) return { shape: 'blank' };
      // r é a LINHA (0 = topo da grade) — SOUND_LOGO_ROW_COLORS[r] já é
      // exatamente creme/azul/vermelho nessa ordem.
      return { shape: columnShapes[c], orientation: 'br', color: SOUND_LOGO_ROW_COLORS[r] };
    })
  );
  return renderGridToSvg({
    grid,
    size,
    iconSize: LOGO_ICON_SIZE,
    fillEnabled: true,
    strokeEnabled: false,
    appearance: { transparentBackground: true },
  });
}

// ---- logos das abas Ilusão, Textura e Fontes ---------------------------
// Mesma regra do resto: formas do Kata, só creme/azul/vermelho, fundo
// transparente, 40px. Cada um lembra a proposta da aba.
const CREAM = '#f1eec0';
const BLUE = '#3aa1d8';
const RED = '#ea4530';
const ORIENTS = ['tl', 'tr', 'br', 'bl'];

// Ilusão: o cubo do Avesso. O mesmo hexágono, com as três faces (creme,
// vermelho, azul), vira de dentro pra fora: ora visto de cima, ora de baixo.
// A silhueta não muda; só a leitura do olho, que é a ilusão da aba.
let illusionLogoStep = 0;
export function renderIllusionLogo() {
  illusionLogoStep += 1;
  const up = Math.floor(illusionLogoStep / 9) % 2 === 0;
  const S = LOGO_ICON_SIZE;
  const cx = S / 2;
  const r = S * 0.46;
  // vértices do hexágono (ponta pra cima) e o centro
  const P = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return [cx + r * Math.cos(a), cx + r * Math.sin(a)];
  });
  const C = [cx, cx];
  const pt = (p) => p.map((v) => v.toFixed(2)).join(',');
  const poly = (pts, fill) => `<polygon points="${pts.map(pt).join(' ')}" fill="${fill}"/>`;
  // visto de cima: topo creme (0,1,C,5), lados vermelho/azul embaixo
  // visto de baixo: base creme (3,4,C,2), lados em cima
  const faces = up
    ? [poly([P[0], P[1], C, P[5]], CREAM), poly([P[5], C, P[3], P[4]], RED), poly([C, P[1], P[2], P[3]], BLUE)]
    : [poly([P[3], P[4], C, P[2]], CREAM), poly([P[4], P[5], P[0], C], BLUE), poly([C, P[0], P[1], P[2]], RED)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${faces.join('')}</svg>`;
}

// Textura: dither ordenado (Bayer 4×4) de pontinhos, com o degradê andando
// devagar — cheio de um lado, rarefeito do outro, como o dither da aba.
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
let textureLogoStep = 0;
const TEXTURE_LEVELS = [1, 0.7, 0.45, 0.2];
const TEXTURE_COLS = [RED, BLUE, BLUE, CREAM];
export function renderTextureLogo() {
  const size = 4;
  textureLogoStep += 1;
  const shift = Math.floor(textureLogoStep / 8) % size;
  const grid = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const k = (c + shift) % size;
      const on = (BAYER4[r][c] + 0.5) / 16 < TEXTURE_LEVELS[k];
      if (!on) return { shape: 'blank' };
      return { shape: k === 0 ? 'square' : 'disc', color: TEXTURE_COLS[k] };
    })
  );
  return renderGridToSvg({ grid, size, iconSize: LOGO_ICON_SIZE, fillEnabled: true, strokeEnabled: false, appearance: { transparentBackground: true } });
}

// Fontes: a letra K montada com formas do Kata (haste, braços, encontro).
// Parada: tipo é coisa estática.
export function renderTypeLogo() {
  const size = 3;
  const B = { shape: 'blank' };
  const grid = [
    [{ shape: 'square', color: RED }, B, { shape: 'triangle', orientation: 'bl', color: BLUE }],
    [{ shape: 'square', color: RED }, { shape: 'diamond', color: CREAM }, B],
    [{ shape: 'square', color: RED }, B, { shape: 'triangle', orientation: 'tl', color: BLUE }],
  ];
  return renderGridToSvg({ grid, size, iconSize: LOGO_ICON_SIZE, fillEnabled: true, strokeEnabled: false, appearance: { transparentBackground: true } });
}

// Galeria: duas peças guardadas, uma por cima da outra, e o marcador
// vermelho (o mesmo desenho do botão "Guardar na galeria") preso na da frente
export function renderGalleryLogo() {
  const S = LOGO_ICON_SIZE;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">` +
    `<rect x="3" y="13" width="23" height="23" fill="${BLUE}"/>` +
    `<rect x="14" y="4" width="23" height="23" fill="${CREAM}"/>` +
    `<path d="M21 4h10v17l-5-4.2-5 4.2z" fill="${RED}"/>` +
    `</svg>`;
}
