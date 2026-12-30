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

// ---- logos das abas Ilusão, Textura, Gradiente e Fontes ---------------------------
// Mesma regra do resto: formas do Kata, só creme/azul/vermelho, fundo
// transparente, 40px. Cada um lembra a proposta da aba.
const CREAM = '#f1eec0';
const BLUE = '#3aa1d8';
const RED = '#ea4530';
const wrapSvg = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_ICON_SIZE} ${LOGO_ICON_SIZE}" width="${LOGO_ICON_SIZE}" height="${LOGO_ICON_SIZE}">${inner}</svg>`;

// Ilusão: a figura "Quadrados" da aba. Cada quadrado encosta no de fora e gira
// um tanto; as sobras viram triângulos e o olho lê um túnel. O giro vai e volta.
let illusionLogoStep = 0;
// vermelho por fora: creme na borda parecia fundo de PNG mal recortado
const ILLUSION_COLS = [RED, '#0a0a0a', CREAM, '#0a0a0a', BLUE];
export function renderIllusionLogo() {
  illusionLogoStep += 1;
  const c = LOGO_ICON_SIZE / 2;
  const twist = 0.32 + 0.12 * Math.sin(illusionLogoStep * 0.09);
  let r = c * Math.SQRT2; // do centro até a ponta
  let turn = Math.PI / 4;
  let out = '';
  for (const fill of ILLUSION_COLS) {
    const pts = [0, 1, 2, 3].map((i) => {
      const a = turn + (i * Math.PI) / 2;
      return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
    });
    out += `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
    r /= Math.cos(twist) + Math.sin(twist);
    turn += twist;
  }
  return wrapSvg(out);
}

// Textura: retícula de pontos, de cheia (vermelho) a rarefeita (azul), como
// a imagem impressa que a aba faz. Uma onda leve passa pelos tamanhos.
let textureLogoStep = 0;
export function renderTextureLogo() {
  textureLogoStep += 1;
  const n = 5;
  const cell = LOGO_ICON_SIZE / n;
  let dots = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const k = (x + (n - 1 - y)) / (2 * (n - 1)); // 0 no canto cheio, 1 no vazio
      const size = Math.min(1, Math.max(0.08, 1 - k + 0.13 * Math.sin(textureLogoStep * 0.25 - k * 6)));
      const r = cell * (0.12 + 0.42 * size);
      const fill = k < 0.34 ? RED : k < 0.67 ? CREAM : BLUE;
      dots += `<circle cx="${(x + 0.5) * cell}" cy="${(y + 0.5) * cell}" r="${r.toFixed(2)}" fill="${fill}"/>`;
    }
  }
  return wrapSvg(dots);
}

// Studio: a lente que abre a aba, encaixada numa peça do Azulejo (dois arcos).
// Ela olha em volta devagar.
// Preto e creme no vermelho. bare: sem o fundo, pros botões que já são vermelhos.
let studioLogoStep = 0;
export function renderStudioLogo({ bare = false } = {}) {
  studioLogoStep += 1;
  const u = LOGO_ICON_SIZE / 24;
  const t = studioLogoStep * 0.12;
  const n = (v) => (v * u).toFixed(2);
  const [x, y] = [12 + 1.5 * Math.sin(t), 12 + 1.1 * Math.sin(t * 0.7)];
  return wrapSvg(
    (bare ? '' : `<rect width="${LOGO_ICON_SIZE}" height="${LOGO_ICON_SIZE}" fill="${RED}"/>`) +
      `<path d="M${n(2)} ${n(22)}V${n(12)}A${n(10)} ${n(10)} 0 0 1 ${n(12)} ${n(2)}H${n(22)}V${n(12)}A${n(10)} ${n(10)} 0 0 1 ${n(12)} ${n(22)}Z" fill="#0a0a0a"/>` +
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(6.2)}" fill="${CREAM}"/>` +
      `<ellipse cx="${n(x - 2)}" cy="${n(y - 2.4)}" rx="${n(1.5)}" ry="${n(2.2)}" transform="rotate(35 ${n(x - 2)} ${n(y - 2.4)})" fill="#0a0a0a"/>`
  );
}

// Câmera: um diafragma feito de quatro quartos de círculo, que abre e fecha.
const LEAVES = [['M12 12V1A11 11 0 0 1 23 12Z', CREAM], ['M12 12H23A11 11 0 0 1 12 23Z', BLUE], ['M12 12V23A11 11 0 0 1 1 12Z', CREAM], ['M12 12H1A11 11 0 0 1 12 1Z', RED]];
// em cima do azul do botão, só preto e creme, como o Studio em cima do vermelho
export const irisSvg = (cls = '', hole = 4.6, turn = 0, bare = false) =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><g class="iris-leaves" transform="rotate(${turn} 12 12)">${LEAVES.map(([d, c]) => `<path d="${d}" fill="${bare && c !== CREAM ? '#0a0a0a' : c}"/>`).join('')}</g><circle class="iris-hole" cx="12" cy="12" r="${hole}" fill="${bare ? BLUE : '#0a0a0a'}"/></svg>`;
let cameraLogoStep = 0;
export function renderCameraLogo() {
  cameraLogoStep += 1;
  const u = LOGO_ICON_SIZE / 24;
  const t = cameraLogoStep * 0.11;
  const hole = 4.4 + 2.4 * Math.sin(t);
  return wrapSvg(
    `<rect width="${LOGO_ICON_SIZE}" height="${LOGO_ICON_SIZE}" fill="#0a0a0a"/><g transform="scale(${u})"><g transform="rotate(${(26 * Math.sin(t)).toFixed(1)} 12 12)">${LEAVES.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('')}</g><circle cx="12" cy="12" r="${hole.toFixed(2)}" fill="#0a0a0a"/></g>`
  );
}

// Gradiente: um pedacinho do campo que a aba gera. Uma mancha passeia pela grade
// e as formas crescem e mudam por onde ela passa: ponto, disco, losango e,
// no miolo, quadrado.
// Dados: quatro colunas de peças que sobem e descem com um valor que passa.
let dataLogoStep = 0;
export function renderDataLogo() {
  dataLogoStep += 1;
  const n = 4;
  const cell = LOGO_ICON_SIZE / n;
  let out = '';
  for (let col = 0; col < n; col++) {
    const v = 0.5 + 0.5 * Math.sin(dataLogoStep * 0.09 + col * 1.35);
    const full = 1 + Math.round(v * (n - 1));
    for (let row = 0; row < n; row++) {
      const x = col * cell;
      const y = LOGO_ICON_SIZE - (row + 1) * cell;
      const c = [cell / 2 + x, cell / 2 + y];
      if (row >= full) out += `<circle cx="${c[0]}" cy="${c[1]}" r="${(cell * 0.13).toFixed(2)}" fill="${BLUE}"/>`;
      else if (row === full - 1) out += `<circle cx="${c[0]}" cy="${c[1]}" r="${(cell / 2).toFixed(2)}" fill="${CREAM}"/>`;
      else out += `<rect x="${x}" y="${y}" width="${cell + 0.2}" height="${cell + 0.2}" fill="${(col + row) % 2 ? BLUE : RED}"/>`;
    }
  }
  return wrapSvg(out);
}

let gradientLogoStep = 0;
export function renderGradientLogo() {
  gradientLogoStep += 1;
  const n = 4;
  const cell = LOGO_ICON_SIZE / n;
  const t = 0.4 + gradientLogoStep * 0.05;
  const hx = 0.5 + 0.28 * Math.cos(t);
  const hy = 0.5 + 0.28 * Math.sin(t);
  let out = '';
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const heat = 1 - Math.hypot((col + 0.5) / n - hx, (row + 0.5) / n - hy) / 0.72;
      const x = (col + 0.5) * cell;
      const y = (row + 0.5) * cell;
      const h = cell / 2;
      if (heat > 0.68) {
        // um fio a mais, pra não abrir fresta entre quadrados vizinhos
        out += `<rect x="${x - h}" y="${y - h}" width="${cell + 0.2}" height="${cell + 0.2}" fill="${RED}"/>`;
      } else if (heat > 0.45) {
        out += `<path d="M${x} ${y - h}L${x + h} ${y}L${x} ${y + h}L${x - h} ${y}z" fill="${CREAM}"/>`;
      } else {
        out += `<circle cx="${x}" cy="${y}" r="${(h * (heat > 0.2 ? 0.62 : 0.34)).toFixed(2)}" fill="${BLUE}"/>`;
      }
    }
  }
  return wrapSvg(out);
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
// Espelho: metade de um desenho e o reflexo dela, na cor trocada
const HALVES = ['M20 4A16 16 0 0 0 20 36Z', 'M20 4L4 20L20 36Z', 'M20 4H12V12H4V28H12V36H20Z', 'M4 4A16 16 0 0 1 20 20A16 16 0 0 1 4 36Z', 'M20 20L4 4V36Z'];
let halfAt = 0;
export function renderMirrorLogo() {
  const d = HALVES[halfAt++ % HALVES.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><path d="M20 0H40V40H20Z" fill="${BLUE}"/><path d="${d}" fill="${CREAM}"/><path d="${d}" transform="matrix(-1 0 0 1 40 0)" fill="#0a0a0a"/></svg>`;
}

export function renderGalleryLogo() {
  const S = LOGO_ICON_SIZE;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">` +
    `<rect x="3" y="13" width="23" height="23" fill="${BLUE}"/>` +
    `<rect x="14" y="4" width="23" height="23" fill="${CREAM}"/>` +
    `<path d="M21 4h10v17l-5-4.2-5 4.2z" fill="${RED}"/>` +
    `</svg>`;
}
