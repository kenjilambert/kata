// O que um ajuste faz, em poucas palavras, ao lado do nome dele: menor e apagado.
// Só pros que o nome não explica sozinho. Vale em toda aba: um observador
// marca cada rótulo que aparece no painel, e o texto entra pelo CSS (data-why).
import { onLangChange, pick } from '../core/i18n.js';

// [nome em português, em inglês, explicação em português, em inglês]
const WHY = [
  ["Halation", "Halation", "brilho quente em volta da luz, como filme", "warm glow around lights, like film"],
  ["Glow", "Glow", "a parte clara vaza luz", "bright parts leak light"],
  ["Aberração cromática", "Chromatic aberration", "as cores se separam na borda", "colors split at the edges"],
  ["Vinheta", "Vignette", "escurece os cantos", "darkens the corners"],
  ["Anda e para", "Move and hold", "em vez de seguir liso", "instead of moving smoothly"],
  ["Outra divisão", "Another split", "troca onde ele corta", "changes where it cuts"],
  ["Pulso seco", "Hard pulse", "bate e volta de uma vez", "snaps instead of easing"],
  ["Ciclos por loop", "Cycles per loop", "quantas vezes repete no vídeo", "repeats within the video"],
  ["Clarão na horizontal", "Light streaks", "risco de luz, como lente de cinema", "streak of light, like a cinema lens"],
  ["Largura do eco", "Echo width", "distância entre as cópias", "distance between copies"],
  ["Eco de cor na borda", "Color echo on edges", "o contorno se repete colorido", "the outline repeats in color"],
  ["Cores fora do registro", "Misregistration", "impressão desalinhada", "misaligned print"],
  ["Falha de tinta", "Patchy ink", "buraquinhos, como tinta seca", "small gaps, like dry ink"],
  ["Cor vazando", "Bleeding color", "a tinta escorre pra fora da forma", "ink bleeds out of the shape"],
  ["Desmanchar em dither", "Dither dissolve", "a borda vira pontinhos", "the edge breaks into dots"],
  ["Poucas cores", "Fewer colors", "junta tons parecidos", "merges similar tones"],
  ["Poucas cores", "Few colors", "junta tons parecidos", "merges similar tones"],
  ["Vidro canelado", "Fluted glass", "como box de banheiro", "like ribbed shower glass"],
  ["Ranhura", "Grooves", "o vidro canelado por cima", "ribbed glass on top"],
  ["Número de ranhuras", "Number of grooves", "mais, mais finas", "more means thinner"],
  ["Dobra em espelho", "Mirror folds", "repete a imagem espelhada, como caleidoscópio", "mirrors the image, like a kaleidoscope"],
  ["Fatias de luz", "Light slices", "corta a imagem em tiras deslocadas", "cuts the image into shifted strips"],
  ["Grid elástico", "Elastic grid", "estica alguns quadros e aperta outros", "stretches some cells, squeezes others"],
  ["Arrastar pixels", "Pixel stretch", "a cor escorre numa direção", "color smears in one direction"],
  ["Jitter", "Jitter", "treme um pouco a cada quadro", "shakes a little each frame"],
  ["Máquina antiga", "Old machine", "como xerox ou scanner velho", "like an old copier or scanner"],
  ["Tela de tubo", "CRT screen", "linhas de TV antiga", "old TV lines"],
  ["RGB split", "RGB split", "separa vermelho, verde e azul", "separates red, green and blue"],
  ["Fios desencontrados", "Uneven threads", "cada linha começa num ponto", "each row starts at a different point"],
  ["Giro por fatia", "Turn per slice", "cada fatia gira mais que a anterior", "each slice turns more than the last"],
  ["Tamanho por fatia", "Scale per slice", "cada fatia cresce ou encolhe", "each slice grows or shrinks"],
  ["Cor por fatia", "Color per slice", "cada fatia muda de cor", "each slice shifts color"],
  ["Névoa de luz", "Light haze", "clareia tudo, como fumaça", "softens everything, like haze"],
  ["Hue", "Hue", "gira todas as cores", "rotates every color"],
  ["Textura viva", "Living texture", "o grão se mexe", "the grain moves"],
  ["Entrada", "Entrance", "como a animação começa", "how the animation starts"],
  ["Efeitos não mexem no título", "Keep effects off the title", "o texto fica limpo e legível", "text stays clean and readable"],
  ["Composição de capa", "Cover layout", "título gigante, como revista", "huge title, like a magazine"],
  ["Painéis de apoio", "Side panels", "números e barras em volta", "numbers and bars around it"],
  ["Uma cor por", "One color per", "o que cada cor quer dizer", "what each color stands for"],
  ["Troca de cor", "Color change", "em blocos ou em degradê", "in blocks or as a gradient"],
  ["Quantas cores usar", "How many colors", "quantas da paleta entram", "how many from the palette"],
  ["Desalinhar", "Scatter", "tira cada peça do lugar um pouco", "nudges each piece off place"],
  ["Quantidade de pontos", "Number of dots", "mais, menores", "more means smaller"],
  ["Quantidade de ícones", "Number of icons", "mais, menores", "more means smaller"],
  ["Desenho do ponto", "Dot shape", "a forma de cada pontinho", "the shape of each dot"],
  ["Do menor ao maior valor", "From lowest to highest value", "o tamanho em cada ponta", "the size at each end"],
  ["Do menor ao maior valor", "Lowest to highest value", "o tamanho em cada ponta", "the size at each end"],
  ["Célula", "Cell", "o ícone cresce, ocupa tudo ou se repete", "the icon grows, fills or repeats"],
  ["Fundo nas células", "Background in cells", "um quadro atrás de cada ícone", "a square behind each icon"],
  ["Conjunto pronto", "Ready-made set", "troca todos de uma vez", "swaps them all at once"],
  ["Ícones em uso", "Icons in use", "os marcados entram no desenho", "the selected ones are used"],
  ["Formas", "Shapes", "os marcados entram no desenho", "the selected ones are used"],
  ["Relevo", "Relief", "quanto o valor sobe do chão", "how high values rise"],
  ["Turbulência", "Turbulence", "quanto a forma se agita", "how restless the shape gets"],
  ["Curvas de nível", "Contour lines", "linhas de altura, como num mapa", "height lines, like a map"],
  ["Torção", "Twist", "enrola em volta do eixo", "twists around the axis"],
  ["Grudar as gotas", "Merge the drops", "gotas vizinhas viram uma só", "nearby drops merge"],
  ["Perda de força", "Losing momentum", "as voltas vão diminuindo", "swings get smaller"],
  ["Desencontro", "Stagger", "cada fio cai numa hora", "each thread falls at its own time"],
  ["Emenda entre pedras", "Seam between stones", "a linha entre uma e outra", "the line between stones"],
  ["Chumbo entre os vidros", "Lead between panes", "a linha preta do vitral", "the dark line of stained glass"],
  ["Quanto a luz escorre", "How far light falls", "o rastro pra um lado", "the trail to one side"],
  ["Sobrepor", "Overlap", "quanto uma entra na outra", "how much they overlap"],
  ["Suavidade", "Softness", "curva redonda ou com picos", "round curve or sharp peaks"],
  ["Suavizar", "Smoothing", "tira os degraus entre os quadros", "removes steps between cells"],
  ["Suavizar", "Soften", "tira os degraus entre os quadros", "removes steps between cells"],
  ["Suavizar", "Smooth", "tira os degraus entre os quadros", "removes steps between cells"],
  ["Níveis", "Levels", "em quantas faixas o valor se divide", "how many bands the values split into"],
  ["Furo", "Hole", "o buraco no meio", "the hole in the middle"],
  ["Miolo", "Core", "o espaço vazio no centro", "the empty center"],
  ["Tamanho pelo valor", "Size by value", "valor maior, peça maior", "bigger value, bigger piece"],
  ["Zigue-zague", "Zigzag", "quanto a linha vai e volta", "how much the line swings"],
  ["Transparência", "Transparency", "mais solta a luz, menos fica sólido", "more lets light through, less is solid"],
  ["Somar cores onde se cruzam", "Add colors where they overlap", "a luz se junta e clareia", "light adds up and brightens"],
  ["Desfoque de câmera", "Camera blur", "o que está fora do foco embaça", "what is out of focus blurs"],
  ["O que fica nítido", "What stays sharp", "o resto desfoca", "the rest blurs"],
  ["Se um nome se repete", "If a name repeats", "soma, média ou fica com um", "add, average or keep one"],
  ["Grupos", "Groups", "a coluna que separa por cor", "the column that splits by color"],
  ["Nomes", "Names", "a coluna com o nome de cada um", "the column with each name"],
  ["Valores", "Values", "as colunas com número", "the columns with numbers"],
  ["Entrelinha", "Leading", "distância entre as linhas", "space between lines"],
  ["Entrelinha", "Line spacing", "distância entre as linhas", "space between lines"],
  ["Entrelinha", "Line height", "distância entre as linhas", "space between lines"],
  ["Espaço entre letras", "Letter spacing", "tracking do texto todo", "tracking for the whole text"],
  ["Densidade", "Density", "quantas células ganham forma", "how many cells get a shape"],
  ["Formas menores", "Smaller shapes", "divide a célula em quatro", "splits a cell in four"],
  ["Achata ou estica", "Flattens or stretches", "menos achata, mais estica", "less flattens, more stretches"],
  ["Cresce no meio ou na beira", "Grows in the middle or edge", "menos é na beira, mais é no meio", "less at the edge, more in the middle"],
  ["Bagunça a fila", "Mess up the queue", "quem se mexe primeiro vira sorteio", "who moves first is random"],
  ["Arrancada", "Kick", "começa e para devagar ou de uma vez", "eases in and out, or not"],
  ["Passa do ponto e volta", "Overshoots and returns", "como uma mola", "like a spring"],
  ["Cresce no caminho", "Grows on the way", "muda de tamanho enquanto gira", "changes size while turning"],
  ["Espera entre as peças", "Wait between pieces", "0 juntas, 100 uma por vez", "0 together, 100 one by one"],
  ["Peças que se mexem", "Pieces that move", "as outras ficam paradas", "the others stay still"],
  ["Mais vazio ou mais cheio", "Emptier or fuller", "menos esvazia, mais enche", "less empties, more fills"],
  ["Níveis de luz", "Light levels", "menos níveis, mais cara de pôster", "fewer levels, more poster-like"],
  ["Tamanho mínimo", "Smallest size", "nem o mais escuro some", "even the darkest stays visible"],
  ["Sensibilidade", "Sensitivity", "quanto ele reage ao som", "how much it reacts to sound"],
  ["Rapidez pra subir", "Rise speed", "quando o som começa", "when the sound starts"],
  ["Rapidez pra descer", "Fall speed", "quando o som acaba", "when the sound stops"],
  ["Tracking", "Tracking", "espaço entre as letras", "space between letters"],
  ["FOV", "FOV", "0 reto, alto deforma como lente aberta", "low is flat, high distorts like a wide lens"],
  ["Órbita", "Orbit", "a câmera dá a volta", "the camera goes around"],
  ["Afastar cubinhos", "Spread cubies", "abre o quebra-cabeça", "pulls the puzzle apart"],
  ["Densidade do noise", "Noise density", "mais alto, padrão mais miúdo", "higher, finer pattern"],
  ["Suavizar transição", "Soft change", "borda dura ou macia", "hard or soft edge"],
  ["Repete as cores", "Repeat the colors", "a paleta passa de novo", "the palette runs again"],
  ["Repetir as cores", "Color repeats", "a paleta passa de novo", "the palette runs again"],
];
let book = new Map();
const CLICK = ['os marcados entram no desenho', 'the selected ones are used'];
const load = () => (book = new Map(WHY.map(([pt, en, p, e]) => [pick([pt, en]), pick([p, e])])));
const NAMES = '.control-section .control-label, .control-section .rs-name, .control-section .da-fold-head > span:first-child, .ph-pane .control-label, .ph-pane .rs-name';
const tell = (el) => {
  if (el.hasAttribute('data-own')) return; // já veio com a explicação dele
  const why = book.get(el.textContent.trim());
  // o mesmo nome num ajuste de quantidade não tem o que clicar
  if (why === pick(CLICK) && !el.closest('.control')?.querySelector('[aria-pressed], [role="checkbox"], .shape-toggle')) return void delete el.dataset.why;
  if (why) el.dataset.why = why;
  else if (el.dataset.why) delete el.dataset.why;
};
export function initWhy(root) {
  load();
  const all = (box) => (box.matches?.(NAMES) && tell(box), box.querySelectorAll?.(NAMES).forEach(tell));
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) all(n);
  }).observe(root, { childList: true, subtree: true });
  onLangChange(() => (load(), all(root)));
  all(root);
}
