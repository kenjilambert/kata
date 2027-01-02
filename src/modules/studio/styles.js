// Estilos prontos do Studio e a receita da Sorte. Um estilo é uma pilha de
// efeitos e, quando pede, uma segunda foto por cima. As cores são sempre as do
// tema aberto.
import { makeFx, randomValues, valuesOf, paramIndex, P, FX, MAX_STACK, isSpread } from './effects.js';

const dither = (o) => makeFx('dither', o);
const readyFx = (id, name) => makeFx(id, FX[id].starts.find((x) => x[1] === name)[2]);
const at = (fx, w) => ({ ...fx, w });

// over: o que muda na foto de cima (a segunda, ou uma cópia da primeira)
const LEAD = ['tiles', 'kata', 'maze', 'window', 'iconglass', 'quads', 'blocks', 'type', 'inks', 'vitral', 'swap'];
const ALL = [
  { id: 'inkbleed', n: ['Tinta vazando', 'Ink bleed'], stack: () => [makeFx('inkbleed')] },
  { id: 'inkaqua', n: ['Aquarela molhada', 'Wet watercolor'], stack: () => [readyFx('inkbleed', 'Watercolor')] },
  { id: 'inkmix', n: ['Molhada na molhada', 'Wet on wet'], stack: () => [readyFx('inkbleed', 'Wet on wet')] },
  { id: 'inkpig', n: ['Pigmento na água', 'Pigment in water'], stack: () => [readyFx('inkbleed', 'Pigment in water')] },
  { id: 'inkdamage', n: ['Papel que pegou água', 'Water damage'], stack: () => [readyFx('inkbleed', 'Water damage')] },
  { id: 'inkstuck', n: ['Letra grudada', 'Stuck letters'], stack: () => [readyFx('inkbleed', 'Stuck letters')] },
  { id: 'inkdirty', n: ['Papel sujo', 'Dirty paper'], stack: () => [readyFx('inkbleed', 'Dirty paper')] },
  { id: 'inksoak', n: ['Encharcada', 'Soaked'], stack: () => [readyFx('inkbleed', 'Soaked')] },
  { id: 'inkriso', n: ['Riso molhada', 'Wet riso'], stack: () => [readyFx('inkbleed', 'Wet riso')] },
  { id: 'grain', n: ['Grão fino', 'Fine grain'], stack: () => [makeFx('tune', { con: 20, sat: 30 }), dither({ pat: P.sand, dot: 1, color: 2, flat: 0 })] },
  { id: 'softglow', n: ['Brilho suave', 'Soft glow'], stack: () => [makeFx('tune', { con: 10, sat: 5 }), makeFx('haze', { amt: 55, size: 55, lift: 80, low: 5 })] },
  { id: 'softfilm', n: ['Filme leve', 'Light film'], stack: () => [makeFx('tune', { con: 5, sat: -15, temp: 90, fade: 10 }), makeFx('grain', { amt: 25, size: 2, dark: 45 })] },
  { id: 'kata', n: ['Ícones', 'Icons'], stack: () => [dither({ pat: P.icons, dot: 3, size: 14, color: 1, order: 1, flat: 45 })] },
  { id: 'tiles', n: ['Azulejo', 'Tiles'], stack: () => [makeFx('tiles', { count: 8, depth: 4, detail: 85 })] },
  { id: 'swap', n: ['Peças trocadas', 'Swapped tiles'], over: { blend: 10, zoom: 190, neg: true, tint: 1 }, stack: () => [dither({ pat: P.sand, dot: 2, color: 1, order: 5, flat: 50 })] },
  { id: 'maze', n: ['Labirinto', 'Maze'], stack: () => [makeFx('tunnel', { n: 9, step: 78, turn: 12 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'inks', n: ['Tintas', 'Inks'], stack: () => [makeFx('inks', { size: 11, slip: 45 })] },
  { id: 'grad', n: ['Gradiente', 'Gradient'], stack: () => [makeFx('grad', { kind: 0, mix: 2, amt: 100, angle: 90, order: 2 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'sun', n: ['Raios', 'Rays'], stack: () => [makeFx('grad', { kind: 3, mix: 3, amt: 100, rep: 6, order: 1 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'blobs', n: ['Manchas', 'Blobs'], stack: () => [makeFx('grad', { kind: 2, mix: 1, amt: 100, rep: 2, order: 3 }), dither({ pat: P.icons, dot: 2, size: 14, color: 0, flat: 0 })] },
  { id: 'blocks', n: ['Blocos 3D', '3D blocks'], stack: () => [makeFx('blocks', { count: 40, high: 70, up: 1 })] },
  { id: 'type', n: ['Letras', 'Letters'], stack: () => [dither({ pat: P.letters, dot: 2, size: 44, color: 1, order: 3, flat: 15 })] },
  { id: 'double', n: ['Dupla exposição', 'Double exposure'], over: { blend: 8, zoom: 230, flip: true, tint: 2 }, stack: () => [dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'triple', n: ['Eco de cores', 'Color echo'], stack: () => [makeFx('echo', { count: 5, dist: 22, mix: 1 }), makeFx('split', { amt: 60 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'scan', n: ['Scanner', 'Scanner'], stack: () => [makeFx('scan', { amt: 80, n: 4 }), dither({ pat: P.lines, dot: 1, size: 9, angle: 0, color: 1, order: 3, flat: 20 })] },
  { id: 'topo', n: ['Curvas', 'Contours'], stack: () => [makeFx('contour', { n: 12, soft: 3, line: 2 })] },
  { id: 'glass', n: ['Vidro', 'Glass'], stack: () => [makeFx('glass', { n: 16, amt: 80, shade: 0 }), dither({ pat: P.sand, dot: 2, color: 1, order: 2, flat: 35 })] },
  { id: 'iconglass', n: ['Vidro de ícones', 'Icon glass'], stack: () => [makeFx('relief', { count: 4, amt: 90 }), dither({ pat: P.waves, dot: 2, size: 12, color: 1, order: 4 })] },
  { id: 'flow', n: ['Líquido', 'Liquid'], stack: () => [makeFx('flow', { amt: 55 }), dither({ pat: P.atkinson, dot: 2, color: 0, flat: 20 })] },
  { id: 'slices', n: ['Fatias', 'Slices'], stack: () => [makeFx('slices', { n: 6, amt: 55, zoom: 90 }), dither({ pat: P.rings, dot: 2, size: 10, color: 1, order: 2, flat: 30 })] },
  { id: 'sort', n: ['Escorrido', 'Dripping'], stack: () => [makeFx('sort', { len: 70, gap: 0 }), dither({ pat: P.sand, dot: 2, color: 1, order: 1, flat: 40 })] },
  { id: 'sheet', n: ['Repetição', 'Repeat'], stack: () => [makeFx('grid', { cols: 3, rows: 3, vary: 2, amt: 80 }), dither({ pat: P.dots, dot: 1, size: 9, color: 1, order: 3 })] },
  { id: 'window', n: ['Janelas', 'Windows'], stack: () => [makeFx('window', { count: 2, out: 1 }), at(dither({ pat: P.spiral, dot: 2, size: 11, color: 1, order: 2 }), 0)] },
  { id: 'litglass', n: ['Vidro com luz', 'Lit glass'], stack: () => [makeFx('litglass', { wire: 35 })] },
  { id: 'litdots', n: ['Luz pontilhada', 'Dotted light'], stack: () => [makeFx('litglass', { kind: 4, size: 34, amt: 130, glow: 130, spread: 80, blur: 20, dim: 55, how: 1 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'track', n: ['Blob tracking', 'Blob tracking'], stack: () => [makeFx('track')] },
  { id: 'camo', n: ['Camuflagem', 'Camouflage'], stack: () => [makeFx('camo')] },
  { id: 'quads', n: ['Mosaico que se divide', 'Splitting mosaic'], stack: () => [makeFx('quads')] },
  { id: 'vitral', n: ['Vitral', 'Stained glass'], stack: () => [makeFx('vitral')] },
  { id: 'swell', n: ['Xadrez inchado', 'Swollen checks'], stack: () => [makeFx('swell')] },
  { id: 'chrome', n: ['Metal líquido', 'Liquid metal'], stack: () => [makeFx('chrome')] },
  { id: 'crt', n: ['Tela CRT', 'CRT screen'], stack: () => [makeFx('crt')] },
  { id: 'crtold', n: ['TV velha', 'Old TV'], stack: () => [makeFx('vhs', { osd: 1 }), makeFx('crt', { size: 4, kind: 1, curve: 34, roll: 25, glow: 80, disp: 0, gain: 165, con: 105 })] },
  { id: 'vhs', n: ['Fita VHS', 'VHS tape'], stack: () => [makeFx('vhs')] },
  { id: 'vhsrec', n: ['Filmadora', 'Camcorder'], stack: () => [makeFx('vhs', { osd: 2, wear: 45, track: 15, foot: 60, fade: 15, sharp: 150 })] },
  { id: 'bands', n: ['Forma por tom', 'Shape by tone'], stack: () => [makeFx('bands')] },
  { id: 'gouge', n: ['Xilogravura', 'Woodcut'], stack: () => [makeFx('gouge')] },
  { id: 'papers', n: ['Papel recortado', 'Cut paper'], stack: () => [makeFx('papers')] },
  { id: 'bloom', n: ['Flor pontilhada', 'Dotted flower'], stack: () => [makeFx('petals', { sh: 130 }), dither({ pat: P.grid4, dot: 3, color: 2 })] },
  { id: 'alive', n: ['Letras que piscam', 'Blinking letters'], stack: () => [makeFx('shimmer', { amt: 110 }), dither({ pat: P.letters, dot: 2, size: 30, color: 0, flat: 10 })] },
  { id: 'lamps', n: ['Pontos acesos', 'Glowing dots'], stack: () => [dither({ pat: P.balls, dot: 1, size: 12, angle: 0, color: 0, flat: 10 }), makeFx('glow', { amt: 90 })] },
  { id: 'fall', n: ['Chuva de formas', 'Falling shapes'], stack: () => [makeFx('fall'), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'hole', n: ['Buraco negro', 'Black hole'], stack: () => [makeFx('hole', { size: 40, spin: 120 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'hyper', n: ['Disco infinito', 'Infinite disc'], stack: () => [makeFx('hyper', { sides: 6, meet: 4, alt: 60 })] },
  { id: 'band', n: ['Faixa infinita', 'Infinite band'], stack: () => [makeFx('hyper', { form: 1, sides: 4, meet: 6, line: 0, alt: 70 }), dither({ pat: P.sand, dot: 2, color: 2 })] },
  { id: 'julia', n: ['Fractal', 'Fractal'], stack: () => [makeFx('julia', { photo: 95 })] },
  { id: 'moire', n: ['Vibração', 'Vibration'], stack: () => [makeFx('moire', { n: 52, push: 170 })] },
  { id: 'magic', n: ['Olho mágico', 'Autostereogram'], stack: () => [makeFx('magic')] },
  { id: 'penrose', n: ['Losangos de Penrose', 'Penrose rhombs'], stack: () => [makeFx('penrose', { fill: 2, deep: 6, bump: 90 })] },
  // do zero, sem depender da foto
  { id: 'drag', n: ['Luz arrastada', 'Dragged light'], stack: () => [makeFx('sheen')] },
  { id: 'flare', n: ['Clarão', 'Flare'], stack: () => [makeFx('sheen', { kind: 1, seed: 4 })] },
  { id: 'strands', n: ['Fios de luz', 'Light strands'], stack: () => [makeFx('sheen', { kind: 2, ang: 60, aber: 140 })] },
  { id: 'jolts', n: ['Scanner pulando', 'Skipping scanner'], stack: () => [makeFx('sheen', { kind: 3, cut: 170, aber: 200, lit: 52, seed: 7 })] },
  { id: 'aurora', n: ['Aurora', 'Aurora'], stack: () => [makeFx('sheen', { kind: 0, ang: 104, size: 150, tint: 100, dust: 110, lit: 56, aber: 160, seed: 12 })] },
  { id: 'inkwater', n: ['Tinta na água', 'Ink in water'], stack: () => [makeFx('matter')] },
  { id: 'roots', n: ['Raízes', 'Roots'], stack: () => [makeFx('matter', { kind: 1, dot: 2 })] },
  { id: 'bubbles', n: ['Bolhas', 'Bubbles'], stack: () => [makeFx('matter', { kind: 2, order: 3 })] },
  { id: 'fur', n: ['Pelagem', 'Fur'], stack: () => [makeFx('matter', { kind: 3, order: 2 })] },
  { id: 'drips', n: ['Tinta escorrendo', 'Dripping ink'], stack: () => [makeFx('matter', { kind: 4, dot: 2 })] },
  { id: 'lichen', n: ['Líquen', 'Lichen'], stack: () => [makeFx('matter', { kind: 5 })] },
  { id: 'plaid', n: ['Tecido xadrez', 'Plaid'], stack: () => [makeFx('matter', { kind: 6 })] },
  { id: 'torn', n: ['Rasgado', 'Torn'], stack: () => [makeFx('matter', { kind: 7, dot: 2, order: 4 })] },
  { id: 'mazeink', n: ['Tinta em labirinto', 'Maze ink'], stack: () => [makeFx('matter', { kind: 8, rim: 20 })] },
  { id: 'totem', n: ['Totem', 'Totem'], stack: () => [makeFx('glyphs')] },
  { id: 'border', n: ['Moldura de símbolos', 'Symbol frame'], stack: () => [makeFx('glyphs', { form: 3, sym: 2, seed: 5 })] },
  { id: 'star5', n: ['Estrela em pixel', 'Pixel star'], stack: () => [makeFx('glyphs', { form: 4, what: 4, count: 40 })] },
  { id: 'atlas', n: ['Mapa de símbolos', 'Symbol map'], stack: () => [makeFx('glyphs', { form: 7, sym: 0, count: 60 })] },
  // faixas de luz
  { id: 'railfan', n: ['Leque de luz', 'Light fan'], stack: () => [makeFx('rails')] },
  { id: 'railsand', n: ['Ampulheta', 'Hourglass'], stack: () => [makeFx('rails', { form: 1, count: 16, core: 60 })] },
  { id: 'railcurtain', n: ['Cortina de luz', 'Light curtain'], stack: () => [makeFx('rails', { form: 2, count: 20, core: 70 })] },
  { id: 'railribbon', n: ['Fita', 'Ribbon'], stack: () => [makeFx('rails', { form: 5, count: 14, soft: 20, glow: 90, seed: 3 })] },
  { id: 'railwhirl', n: ['Turbilhão', 'Whirl'], stack: () => [makeFx('rails', { form: 4, count: 6, arms: 7, core: 60 })] },
  { id: 'railflower', n: ['Flor de luz', 'Light flower'], stack: () => [makeFx('rails', { form: 6, count: 9, arms: 9, mix: 20 })] },
  { id: 'railmagnet', n: ['Ímã', 'Magnet'], stack: () => [makeFx('rails', { form: 9, count: 20, core: 50 })] },
  { id: 'railwire', n: ['Só os fios', 'Just the wires'], stack: () => [makeFx('rails', { form: 1, count: 22, hollow: 82, glow: 120 })] },
  { id: 'railpic', n: ['A foto em faixas', 'Photo in rails'], stack: () => [makeFx('rails', { form: 2, count: 34, pull: 90, core: 60 })] },
  // telas que não são tela
  { id: 'flipdots', n: ['Discos que viram', 'Flip dots'], stack: () => [makeFx('flip')] },
  { id: 'bussign', n: ['Letreiro de ônibus', 'Bus sign'], stack: () => [makeFx('flip', { col: 2, cell: 10, dith: 40 })] },
  { id: 'airport', n: ['Placa de aeroporto', 'Airport board'], stack: () => [makeFx('flap')] },
  { id: 'airnum', n: ['Placa de números', 'Number board'], stack: () => [makeFx('flap', { what: 3, col: 2, cell: 28 })] },
  { id: 'woodwall', n: ['Espelho de madeira', 'Wooden mirror'], stack: () => [makeFx('tilt')] },
  { id: 'steelwall', n: ['Espelho de metal', 'Metal mirror'], stack: () => [makeFx('tilt', { face: 1, mat: 1, cell: 20 })] },
  { id: 'ledfan', n: ['Hélice de LED', 'LED fan'], stack: () => [makeFx('blades')] },
  { id: 'lenticard', n: ['Figurinha lenticular', 'Lenticular card'], stack: () => [makeFx('lenti')] },
  { id: 'neontv', n: ['TV de 1926', '1926 TV'], stack: () => [makeFx('disc')] },
  { id: 'lasers', n: ['Show de laser', 'Laser show'], stack: () => [makeFx('laser', { how: 0, beam: 200 })] },
  { id: 'droneshow', n: ['Show de drones', 'Drone show'], stack: () => [makeFx('drones')] },
  // superfície e tinta gasta
  { id: 'mud', n: ['Barro rachado', 'Cracked mud'], stack: () => [makeFx('surface')] },
  { id: 'strata', n: ['Pedra em camadas', 'Layered stone'], stack: () => [makeFx('surface', { kind: 1 })] },
  { id: 'fence', n: ['Alambrado na ferrugem', 'Fence over rust'], stack: () => [makeFx('surface', { kind: 6, over: 11, ang2: 20 })] },
  { id: 'smash', n: ['Vidro quebrado', 'Broken glass'], stack: () => [makeFx('surface', { kind: 6, over: 10, cover2: 44 })] },
  { id: 'stones', n: ['Calçamento', 'Cobblestones'], stack: () => [makeFx('surface', { kind: 4 })] },
  { id: 'worms', n: ['Minhocas e pixels', 'Worms and pixels'], stack: () => [makeFx('surface', { kind: 12, over: 14, cross: 1 })] },
  { id: 'grain2', n: ['Madeira na foto', 'Wood grain photo'], stack: () => [makeFx('surface', { kind: 15, pull: 80 })] },
  { id: 'mudpic', n: ['Foto no barro', 'Photo in mud'], stack: () => [makeFx('surface', { kind: 0, size: 60, pull: 85 })] },
  { id: 'scratch', n: ['Foto riscada', 'Scratched photo'], stack: () => [makeFx('surface', { kind: 8, back: 1, cover: 56 })] },
  { id: 'worn', n: ['Impressão gasta', 'Worn print'], stack: () => [makeFx('press')] },
  { id: 'wornline', n: ['Contorno gasto', 'Worn outline'], stack: () => [makeFx('press', { look: 1, line: 140 })] },
  { id: 'worntwo', n: ['Duas tintas', 'Two inks'], stack: () => [makeFx('press', { twice: 170 })] },
  // a foto em plástico
  { id: 'toy', n: ['Peças de montar', 'Building blocks'], stack: () => [makeFx('toy')] },
  { id: 'toybig', n: ['Parede de blocos', 'Block wall'], stack: () => [makeFx('toy', { kind: 3, count: 26, deep: 140 })] },
  { id: 'toykata', n: ['Blocos no tema', 'Theme blocks'], stack: () => [makeFx('toy', { kind: 2, count: 40, col: 2, stud: 3, big: 82 })] },
  // pixel construído e luz em faixas
  { id: 'weavepic', n: ['Trama de pixel', 'Pixel weave'], stack: () => [makeFx('pixweave')] },
  { id: 'circuitpic', n: ['Circuito de pixel', 'Pixel circuit'], stack: () => [makeFx('circuit')] },
  { id: 'chipspic', n: ['Pastilhas que se juntam', 'Merging tiles'], stack: () => [makeFx('chips')] },
  { id: 'mapspic', n: ['Mapas de pixel', 'Pixel maps'], stack: () => [makeFx('inkmaps')] },
  { id: 'plaidpic', n: ['Xadrez de fios', 'Plaid threads'], stack: () => [makeFx('plaidlines')] },
  { id: 'patchpic', n: ['Retalhos de cor', 'Color patches'], stack: () => [makeFx('patches')] },
  { id: 'leadpic', n: ['Vitral geométrico', 'Leaded glass'], stack: () => [makeFx('leadglass')] },
  { id: 'bandpic', n: ['Vidro em faixas', 'Banded glass'], stack: () => [makeFx('bandglass')] },
  { id: 'stairpic', n: ['Degraus em degradê', 'Gradient stairs'], stack: () => [makeFx('gradstairs')] },
  { id: 'glintpic', n: ['Pontos de luz', 'Light cells'], stack: () => [makeFx('glints')] },
  { id: 'chunkpic', n: ['Blocos deitados', 'Lying blocks'], stack: () => [makeFx('chunks')] },
  { id: 'emberpic', n: ['Relevo em brasa', 'Ember relief'], stack: () => [makeFx('emberland')] },
  // feltro: a foto em peças de lã
  // gente: o recorte tira o que está atrás e o efeito desenha quem está na frente
  { id: 'pixelself', person: true, n: ['Retrato em pixel', 'Pixel portrait'], stack: () => [makeFx('pixwall', { count: 44, line: 0, in: 0, grain: 0, ink: 1, jit: 8 }), makeFx('strata', { dir: 1, count: 26, amt: 34, split: 60, grid: 0 })] },
  { id: 'dotself', person: true, n: ['Corpo de pontos', 'Dotted body'], stack: () => [dither({ pat: P.dots, dot: 3, size: 9, color: 1 }), makeFx('strata', { count: 9, amt: 26, split: 0, grid: 0 })] },
  { id: 'dragself', person: true, n: ['Figura arrastada', 'Dragged figure'], stack: () => [makeFx('pixwall', { count: 90, line: 0, in: 0, grain: 0, ink: 1, jit: 45 }), Object.assign(makeFx('stepcols', { dir: 1, count: 36, blur: 100, shift: 40, side: 0 }), { m: 62 })] },
  { id: 'danceself', person: true, n: ['Silhueta em pixel', 'Pixel silhouette'], stack: () => [makeFx('softpix', { count: 72, tones: 4, mid: 0 })] },
  { id: 'knitself', person: true, n: ['Pessoa de tricô', 'Knitted person'], stack: () => [makeFx('felt', { count: 120, color: 2, fill: 40 })] },
  { id: 'blockself', person: true, n: ['Figura em blocos', 'Figure in blocks'], stack: () => [makeFx('runs', { rows: 84, long: 4, see: 60 }), makeFx('recolor', { count: 46, amt: 5, zoom: 0 })] },
  { id: 'outself', person: true, n: ['Contorno que cresce', 'Growing outline'], stack: () => [makeFx('outgrow', { px: 64, rings: 4, gap: 1 })] },
  { id: 'ribself', person: true, n: ['Luz canelada', 'Ribbed light'], stack: () => [makeFx('lightribs', { ribs: 70, block: 26, soft: 40 })] },
  { id: 'barself', person: true, n: ['Pessoa em barras', 'Person in bars'], stack: () => [makeFx('barrow', { rows: 70, ink: 1 })] },
  { id: 'trailself', person: true, n: ['Rastro em faixas', 'Banded trail'], stack: () => [makeFx('trail')] },
  { id: 'heatself', person: true, n: ['Câmera térmica', 'Thermal camera'], stack: () => [makeFx('thermal')] },
  { id: 'felt', n: ['Feltro', 'Felt'], stack: () => [makeFx('felt')] },
  { id: 'feltphoto', n: ['Feltro nas cores da foto', 'Felt in photo colors'], stack: () => [makeFx('felt', { color: 2, count: 120, fill: 40 })] },
  { id: 'feltsteps', n: ['Feltro em degraus', 'Stepped felt'], stack: () => [makeFx('felt', { way: 3, band: 8, count: 100 })] },
  { id: 'feltsquares', n: ['Feltro em quadrados', 'Felt squares'], stack: () => [makeFx('felt', { way: 4, band: 5, count: 100 })] },
  { id: 'felticons', n: ['Feltro de ícones', 'Icon felt'], stack: () => [makeFx('felt', { piece: 3, count: 44, size: 112 })] },
  // os acabamentos do Dataviz, na foto
  { id: 'loompic', n: ['Tear', 'Loom'], stack: () => [makeFx('loom', { count: 150 }), makeFx('halation', { amt: 60 })] },
  { id: 'knitpic', n: ['Tricô', 'Knit'], stack: () => [makeFx('knit')] },
  { id: 'knitbig', n: ['Tricô grosso', 'Chunky knit'], stack: () => [makeFx('tune', { con: 20, sat: 30 }), makeFx('knit', { count: 40, warp: 90, fuzz: 160 })] },
  { id: 'risopic', n: ['Riso', 'Riso'], stack: () => [makeFx('misreg'), makeFx('patchy', { amt: 24, sheet: 1 }), makeFx('grain', { amt: 24 })] },
  { id: 'crayonpic', n: ['Giz de cera', 'Crayon'], stack: () => [makeFx('crayon')] },
  { id: 'aquapic', n: ['Aquarela', 'Watercolor'], stack: () => [makeFx('aqua')] },
  { id: 'newspic', n: ['Jornal', 'Newsprint'], stack: () => [makeFx('cmyk', { size: 9 }), makeFx('patchy', { amt: 14, sheet: 1 })] },
  { id: 'acidpic', n: ['Ácido', 'Acid'], stack: () => [makeFx('liquid'), makeFx('aberr', { amt: 420 }), makeFx('halation', { amt: 160 })] },
  { id: 'dissolvepic', n: ['Desmanchado', 'Dissolved'], stack: () => [makeFx('dissolve'), makeFx('halation', { amt: 110 }), makeFx('grain', { amt: 14 })] },
  { id: 'elasticpic', n: ['Grid elástico', 'Elastic grid'], stack: () => [makeFx('elastic'), makeFx('grain', { amt: 14 })] },
  { id: 'signalpic', n: ['Sinal', 'Signal'], stack: () => [makeFx('groove'), makeFx('edgeecho'), makeFx('haze', { amt: 40 })] },
  { id: 'flarepic', n: ['Clarão', 'Flare'], stack: () => [makeFx('streak', { amt: 150 }), makeFx('aberr', { amt: 220 }), makeFx('grain', { amt: 20 })] },
  { id: 'gelpic', n: ['Gel', 'Gel'], stack: () => [makeFx('bleed'), makeFx('wobble', { amt: 200, redraw: 4 }), makeFx('haze', { amt: 40 })] },
  { id: 'archivepic', n: ['Arquivo', 'Archive'], stack: () => [makeFx('groove', { count: 170, amt: 34 }), makeFx('faded'), makeFx('grain', { amt: 30 })] },
  // o que veio das outras abas
  { id: 'revealpic', n: ['Revelar em formas', 'Reveal in shapes'], stack: () => [makeFx('reveal')] },
  { id: 'floorpic', n: ['Reflexo no chão', 'Floor reflection'], stack: () => [makeFx('reflect')] },
  { id: 'flatpic', n: ['Chapado com contorno', 'Flat color with outline'], stack: () => [makeFx('flatink')] },
  { id: 'opspiral', n: ['Espiral falsa', 'False spiral'], stack: () => [makeFx('optic', { kind: 1 })] },
  { id: 'opwell', n: ['Poço no grid', 'Grid well'], stack: () => [makeFx('optic', { kind: 3, count: 16 })] },
  { id: 'opburst', n: ['Explosão de barras', 'Burst of bars'], stack: () => [makeFx('optic', { kind: 4 })] },
  { id: 'opfans', n: ['Leques de linha', 'Line fans'], stack: () => [makeFx('optic', { kind: 5, count: 18 })] },
  { id: 'opcubes', n: ['Cubos', 'Cubes'], stack: () => [makeFx('optic', { kind: 6, count: 18 })] },
  { id: 'opweave', n: ['Trama amassada', 'Crumpled weave'], stack: () => [makeFx('optic', { kind: 7, count: 18 })] },
  { id: 'pool', n: ['Piscina', 'Pool'], stack: () => [makeFx('pool', { tile: 60, tint: 45 })] },
];
// os do Kata abrem a lista
// a lista é grande: cada categoria abre sozinha
export const STYLE_GROUPS = [
  ['kata', 'Do Kata', 'From Kata', 'tiles kata maze window iconglass quads blocks type inks vitral swap toy toybig toykata penrose revealpic flatpic'],
  ['people', 'Pessoa', 'Person', 'pixelself dotself dragself danceself knitself blockself outself ribself barself trailself heatself'],
  ['built', 'Pixel e luz', 'Pixel, light', 'weavepic circuitpic chipspic mapspic plaidpic patchpic leadpic bandpic stairpic glintpic chunkpic emberpic'],
  ['cloth', 'Lã e tecido', 'Wool, fabric', 'felt feltphoto feltsteps feltsquares felticons loompic knitpic knitbig'],
  ['hand', 'Feito à mão', 'Handmade', 'inkbleed inkmix inkaqua inkpig inkdamage inkstuck inkdirty inksoak inkriso risopic crayonpic aquapic newspic archivepic gelpic'],
  ['ground', 'Fundos de luz', 'Light grounds', 'drag flare strands jolts aurora'],
  ['rails', 'Faixas de luz', 'Light rails', 'railfan railsand railcurtain railribbon railwhirl railflower railmagnet railwire railpic'],
  ['screens', 'Telas', 'Screens', 'flipdots bussign airport airnum woodwall steelwall ledfan lenticard neontv lasers droneshow'],
  ['worn', 'Superfície e tinta gasta', 'Surfaces, worn ink', 'mud strata fence smash stones worms grain2 mudpic scratch worn wornline worntwo'],
  ['matter', 'Matéria em dither', 'Dithered matter', 'inkwater roots bubbles fur drips lichen plaid torn mazeink'],
  ['glyphs', 'Símbolos', 'Symbols', 'totem border star5 atlas'],
  ['ink', 'Dither e papel', 'Dither, paper', 'grain softfilm grad sun blobs triple litdots alive lamps bloom bands gouge papers camo double'],
  ['glass', 'Vidro e luz', 'Glass, light', 'glass litglass chrome pool flow topo track acidpic dissolvepic elasticpic signalpic flarepic softglow'],
  ['glitch', 'Glitch', 'Glitch', 'scan slices sort crt crtold vhs vhsrec'],
  ['geo', 'Geometria', 'Geometry', 'sheet swell fall hole hyper band julia moire magic opspiral opwell opburst opfans opcubes opweave floorpic'],
];
export const STYLES = [...LEAD.map((id) => ALL.find((x) => x.id === id)), ...ALL.filter((x) => !LEAD.includes(x.id))];

const pickOf = (a, rnd) => a[Math.floor(rnd() * a.length)];
const ENDS = ['dither', 'dither', 'dither', 'dither', 'dither', 'dither', 'inks', 'tiles', 'contour', 'blocks', 'bands', 'gouge', 'papers', 'crt', 'vhs'];
const STARTS = ['tunnel', 'window', 'relief', 'echo', 'grid', 'wave', 'swirl', 'lens', 'glass', 'melt', 'stretch', 'flow', 'slices', 'shuffle', 'sort', 'scan', 'mirror', 'litglass', 'petals', 'fall', 'shimmer', 'grad', 'grad', 'grad', 'grad'];

/** Uma receita sorteada: 0 a 2 distorções e um acabamento nas cores do tema. */
export function recipe(rnd = Math.random) {
  const out = [];
  const many = rnd() < 0.2 ? 0 : rnd() < 0.7 ? 1 : 2;
  for (let i = 0; i < many; i++) {
    const id = pickOf(STARTS.filter((x) => !out.some((f) => f.id === x)), rnd);
    out.push({ ...makeFx(id), v: randomValues(id, rnd), w: rnd() < 0.2 ? pickOf([1, 2, 3, 4], rnd) : 0 });
  }
  const end = pickOf(ENDS, rnd);
  const f = { ...makeFx(end), v: randomValues(end, rnd) };
  if (end === 'dither') {
    // os padrões do Kata saem mais que os clássicos
    const set = (k, v) => (f.v[paramIndex('dither', k)] = v);
    const pat = rnd() < 0.7 ? Math.floor(rnd() * (P.scales + 1)) : f.v[0];
    set('pat', pat);
    if (rnd() < 0.6) set('dot', pickOf([2, 2, 3, 3, 4], rnd));
    if (isSpread(pat)) set('grow', 0);
  }
  out.push(f);
  // azulejo que mostra a foto crua: o pontilhado por cima traz as cores do tema
  if (end === 'tiles' && f.v[paramIndex('tiles', 'fill')] !== 0) out.push(dither({ pat: P.sand, dot: 2, color: 2 }));
  return out;
}

/** Troca as receitas soltas e guarda os efeitos travados, cada um no seu lugar. */
export function mixLocked(old, fresh) {
  const kept = old.filter((f) => f.lock);
  // o resto da pilha é outro: os fios dele não valem mais
  kept.forEach((f) => ['n', 'i', 'j', 'mm', 'o', 'xy'].forEach((k) => delete f[k]));
  if (!kept.length) return fresh;
  const out = fresh.filter((f) => !kept.some((k) => k.id === f.id));
  old.forEach((f, i) => f.lock && out.splice(Math.min(i, out.length), 0, f));
  return out.slice(0, MAX_STACK);
}

/** Uma prima da pilha: os mesmos efeitos, com os valores mexidos. */
export function mutate(stack, rnd = Math.random) {
  return stack.map((f) => {
    if (f.lock) return f;
    const free = randomValues(f.id, rnd);
    return {
      ...f,
      v: FX[f.id].p.map((p, i) => {
        if (p.t === 'd') return free[i];
        if (p.k === 'order') return rnd() < 0.6 ? free[i] : f.v[i];
        if (p.t === 's') return rnd() < 0.3 ? free[i] : f.v[i];
        if (p.t === 't') return rnd() < 0.2 ? 1 - f.v[i] : f.v[i];
        const x = f.v[i] + (rnd() - 0.5) * (p.hi - p.lo) * 0.7;
        return Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step));
      }),
    };
  });
}
export { valuesOf };
