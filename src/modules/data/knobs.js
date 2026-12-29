// Cada peça de luz chama o ajuste pelo que ele faz nela, e vai só até onde muda alguma coisa.
// [português, inglês, menor, maior]: sem limite, vale o de sempre.
import { getLang, pick } from '../../core/i18n.js';

export const PIECES = {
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
  vinyl: { rills: ['Sulcos', 'Grooves', 1, 60], bend: ['Onda dos sulcos', 'Groove wobble'] },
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
/** Nome e limites de um ajuste nesta peça, ou null pra usar os de sempre. */
export function pieceOption(chart, k) {
  const p = PIECES[chart]?.[k];
  return p ? { name: pick(p), range: p.length > 2 ? [p[2], p[3]] : null } : null;
}
