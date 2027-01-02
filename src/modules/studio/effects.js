// Catálogo de efeitos do Studio. Cada efeito é um pedacinho de shader com
// `vec4 fx(vec2 uv)` e a lista dos seus controles. A pilha guarda só números
// ({ id, on, w, v: [...] }), então cabe no histórico, na Galeria e no link.
//
// Controle: [chave, pt, en, tipo, ...]
//   r = deslizante [min, max, passo, padrão, unidade, sorteMin, sorteMax]
//   n = contador   [min, max, passo, padrão, '', sorteMin, sorteMax]
//   s = escolha    [opções, padrão]   (opções: [[pt, en], ...]; o valor é o índice)
//   t = liga/desliga [padrão]
//   d = sorteio    [padrão]
// `show(v)` no quinto lugar em diante fica em SHOW, por efeito.
//
// No shader: uP[i] é o i-ésimo controle; S(uv) lê a imagem de antes; uC é o
// centro dos efeitos (o assunto da foto); uPh é a fase da volta (0 a 2π) e uMv
// o quanto mexe (0 parado). Tudo que usa uPh fecha o loop.

import { cleanOff } from './knobs.js';
import { enrich } from './controls-more.js';
import { GRAIN_FX, GRAIN_GLSL, HIST_GLSL } from './grain.js';
import { MORE } from './effects-more.js';
import { NEW, HANDMADE } from './effects-new.js';
import { MURAL } from './effects-mural.js';
import { GLASS } from './effects-glass.js';
import { SHAPE } from './effects-shape.js';
import { SCREEN } from './effects-screen.js';
import { TAPE } from './effects-tape.js';
import { INK_FX } from './effects-ink.js';
import { cleanInks } from '../../core/inkBleed.js';
import { TRACK } from './effects-track.js';
import { MAKE } from './effects-make.js';
import { CROSS } from './effects-cross.js';
import { NEON } from './effects-neon.js';
import { CLOUD } from './effects-cloud.js';
import { ATELIER } from './effects-atelier.js';
import { FELT } from './effects-felt.js';
import { SIGNAL } from './effects-signal.js';
import { PIXEL } from './effects-pixel.js';
import { LOOM } from './effects-loom.js';
import { PRISM } from './effects-prism.js';
import { MOTION } from './effects-motion.js';
import { DECO } from './effects-deco.js';
import { CUT } from './effects-cut.js';
import { FINISHES } from './effects-finish.js';
import { TABS } from './effects-tabs.js';
import { GROUND } from './effects-ground.js';
import { WORN } from './effects-worn.js';
import { DEVICES } from './effects-devices.js';
import { LAB } from './effects-lab.js';
// Mapa e Juntar, os dois que só fazem sentido nos Nós
import { NODES } from './effects-nodes.js';
import { FIELD_NODES } from './effects-field.js';
import { MIX } from './effects-mix.js';
import { cleanData } from './data.js';
import { cleanTracks, animated } from './timeline.js';
import { cleanPath } from './warp.js';
import { cleanFormula, formulaTimed } from './formula.js';
import { cleanMods, canMod, MOD_WAYS } from './modulate.js';

const r = (k, pt, en, min, max, step, def, unit = '%', lo = min, hi = max) => ({ k, n: [pt, en], t: 'r', min, max, step, def, unit, lo, hi });
const n = (k, pt, en, min, max, step, def, lo = min, hi = max) => ({ k, n: [pt, en], t: 'n', min, max, step, def, lo, hi });
const s = (k, pt, en, opts, def = 0, pick) => ({ k, n: [pt, en], t: 's', opts, def, min: 0, max: opts.length - 1, step: 1, pick });
const b = (k, pt, en, def = 0) => ({ k, n: [pt, en], t: 't', def, min: 0, max: 1, step: 1 });
const d = () => ({ k: 'seed', n: ['Seed', 'Seed'], t: 'd', def: 1, min: 1, max: 99, step: 1 });

// o que só o Kata faz vem primeiro; depois a distorção, e luz e foco fecham a lista
/** Família: o que o efeito faz com a imagem. A lista de categorias sai agrupada por ela. */
export const FAMILIES = [
  ['draw', 'Redesenhar a imagem', 'Redraw the image', 'kata dither repeat device make'],
  ['over', 'Por cima de tudo', 'On top of everything', 'over light image grain paper focus'],
  ['warp', 'Distorcer', 'Distort', 'bend glass break cross time'],
  ['calc', 'Mapas e contas', 'Maps and math', 'field node'],
];
export const GROUPS = [
  ['kata', 'Do Kata', 'From Kata'],
  ['dither', 'Dither', 'Dither'],
  ['repeat', 'Repetir', 'Repeat'],
  ['device', 'Telas', 'Screens'],
  ['make', 'Gerar', 'Generate'],
  ['over', 'Acabamentos', 'Finishes'],
  ['light', 'Luz', 'Light'],
  ['image', 'Cor', 'Color'],
  ['grain', 'Grão', 'Grain'],
  ['paper', 'Papel', 'Paper'],
  ['focus', 'Blur e traço', 'Blur, lines'],
  ['bend', 'Torcer', 'Warp'],
  ['glass', 'Vidro', 'Glass'],
  ['break', 'Glitch', 'Glitch'],
  ['cross', 'Datamosh', 'Datamosh'],
  ['time', 'Tempo', 'Time'],
  ['field', 'Mapas', 'Maps'],
  ['node', 'Mix e math', 'Mix, math'],
];
// quem mora em outra categoria que a do arquivo onde nasceu
const MOVED = {
  glass: 'glass litglass prism foil chrome ripple pool',
  break: 'glasses eachway implant memory',
  cross: 'mosh melt2',
  repeat: 'fan slices shards facets weave',
  paper: 'paper xerox tear crumple fold',
  bend: 'seams comb dotpush',
  time: 'formtime speed',
  grain: 'grain',
  // os do Dataviz: ficam por cima do desenho pronto, sem mudar o que ele é
  over: 'bloom halation streak haze aberr edgeecho grain edgeshade leak misreg patchy roughen wobble bleed groove faded press softpix',
};

// onde o efeito vale
export const WHERE = [
  ['Na imagem toda', 'Whole image'],
  ['Só nos claros', 'Lights only'],
  ['Só nos escuros', 'Darks only'],
  ['Só no centro', 'Center only'],
  ['Só em volta', 'Around only'],
  ['Metade de cima', 'Top half'],
  ['Metade de baixo', 'Bottom half'],
  ['Metade esquerda', 'Left half'],
  ['Metade direita', 'Right half'],
  ['Onde eu pintar', 'Where I paint'],
  ['Fora da pintura', 'Outside the paint'],
  ['Só no assunto', 'Subject only'],
  ['Só no fundo', 'Background only'],
  ['Chega de cima', 'Arrives from the top'],
  ['Chega do centro', 'Arrives from the center'],
  ['Chega pelo tom', 'Arrives by tone'],
  ['Em gradiente', 'As a gradient'],
  ['Num círculo', 'In a circle'],
  ['Só numa cor', 'One color only'],
  ['A partir de um tom', 'From a tone up'],
  ['Em módulos sorteados', 'In random modules'],
  ['Módulo sim, módulo não', 'Every other module'],
];
export const CELLS = 20; // daqui pra cima, os módulos da grade
// a máscara escolhida: maciez, tamanho ou posição, ângulo, ao contrário, cor
// nos módulos: começo da fatia, tamanho da fatia e o número do sorteio
export const newMask = (w = 0) => [w > 15 && w < CELLS ? 40 : 0, 50, 90, 0, '#ea4530'];

// daqui pra cima a máscara é nova: um pontilhado lê a foto de antes dos outros
// pontilhados, então dois jeitos convivem na mesma peça
export const MIXED = 9;
export const PAINTED = 9;

// ---- padrões do Pontilhar ----
export const PATTERNS = [
  ['icons', 'Ícones', 'Icons', 'kata'],
  ['letters', 'Letras', 'Letters', 'kata'],
  ['rings', 'Anéis', 'Rings', 'kata'],
  ['spiral', 'Espiral', 'Spiral', 'kata'],
  ['waves', 'Ondas', 'Waves', 'kata'],
  ['weave', 'Trama', 'Weave', 'kata'],
  ['scales', 'Escamas', 'Scales', 'kata'],
  ['sand', 'Blue noise', 'Blue noise', 'point'],
  ['grid2', 'Bayer 2×2', 'Bayer 2×2', 'point'],
  ['grid4', 'Bayer 4×4', 'Bayer 4×4', 'point'],
  ['grid8', 'Bayer 8×8', 'Bayer 8×8', 'point'],
  ['static', 'White noise', 'White noise', 'point'],
  ['dots', 'Halftone', 'Halftone', 'print'],
  ['lines', 'Linhas', 'Lines', 'print'],
  ['hatch', 'Hachura', 'Hatching', 'print'],
  ['floyd', 'Floyd-Steinberg', 'Floyd-Steinberg', 'spread'],
  ['atkinson', 'Atkinson', 'Atkinson', 'spread'],
  ['jarvis', 'Jarvis', 'Jarvis', 'spread'],
  ['stucki', 'Stucki', 'Stucki', 'spread'],
  ['burkes', 'Burkes', 'Burkes', 'spread'],
  ['sierra', 'Sierra', 'Sierra', 'spread'],
  ['threads', 'Fios', 'Threads', 'spread'],
  ['curl', 'Novelo', 'Yarn', 'spread'],
  ['own', 'Desenhado por você', 'Drawn by you', 'point'],
  // a ordem não muda: o número do padrão fica guardado nas receitas
  ['falsefloyd', 'False Floyd', 'False Floyd', 'spread'],
  ['fan', 'Fan', 'Fan', 'spread'],
  ['shiau', 'Shiau-Fan', 'Shiau-Fan', 'spread'],
  ['shiau2', 'Shiau-Fan wide', 'Shiau-Fan wide', 'spread'],
  ['sierra2', 'Two-row Sierra', 'Two-row Sierra', 'spread'],
  ['sierralite', 'Sierra Lite', 'Sierra Lite', 'spread'],
  ['stevenson', 'Stevenson-Arce', 'Stevenson-Arce', 'spread'],
  ['knuth', 'Knuth', 'Knuth', 'spread'],
  ['drip', 'Pingos', 'Drips', 'spread'],
  ['sweep', 'Vento', 'Gust', 'spread'],
  ['stairs', 'Escada', 'Stairs', 'spread'],
  ['comb', 'Pente', 'Comb', 'spread'],
  ['skip', 'Salteado', 'Skipping', 'spread'],
  ['grid16', 'Bayer 16×16', 'Bayer 16×16', 'point'],
  ['diamond', 'Losangos', 'Diamonds', 'print'],
  ['balls', 'Bolinhas', 'Round dots', 'print'],
  ['squares', 'Quadradinhos', 'Squares', 'print'],
  ['cross', 'Cruzinhas', 'Crosses', 'print'],
  ['tris', 'Triângulos', 'Triangles', 'draw'],
  ['bricks', 'Tijolos', 'Bricks', 'draw'],
  ['hive', 'Colmeia', 'Honeycomb', 'draw'],
  ['zig', 'Zigue-zague', 'Zigzag', 'draw'],
  ['bone', 'Espinha de peixe', 'Herringbone', 'draw'],
  ['checks', 'Xadrez', 'Checkers', 'draw'],
  ['target', 'Alvos', 'Targets', 'draw'],
  ['rays', 'Raios', 'Rays', 'draw'],
  ['maze', 'Labirinto', 'Maze', 'draw'],
  ['basket', 'Cestaria', 'Basket', 'draw'],
  ['stars', 'Estrelas', 'Stars', 'draw'],
  ['rain', 'Chuvisco', 'Drizzle', 'point'],
  ['wood', 'Veio de madeira', 'Wood grain', 'draw'],
  ['bubbles', 'Bolhas', 'Bubbles', 'draw'],
  ['cracks', 'Rachaduras', 'Cracks', 'draw'],
  ['circuit', 'Circuito', 'Circuit', 'draw'],
  ['lace', 'Entrelaçado', 'Interlaced', 'print'],
  ['dashes', 'Riscos soltos', 'Loose dashes', 'point'],
  ['moire', 'Moiré', 'Moiré', 'draw'],
  ['plasma', 'Plasma', 'Plasma', 'draw'],
  ['mesh', 'Tela de linhas', 'Line mesh', 'print'],
];
// o padrão desenhado: 8 x 8 casas, cada uma com a ordem em que acende (0 a 7)
export const OWN_SIDE = 8;
export const OWN_DOTS = '7644446764233246423113244310013443100134423113246423324676444467';
export const cleanDots = (s) => (typeof s === 'string' && /^[0-7]{64}$/.test(s) ? s : OWN_DOTS);
export const PATTERN_GROUPS = [
  ['kata', 'Do Kata', 'From Kata'],
  ['draw', 'Desenhos', 'Drawings'],
  ['point', 'Pontos', 'Points'],
  ['print', 'Impressão', 'Print'],
  ['spread', 'Que se espalham', 'Spreading'],
];
export const P = Object.fromEntries(PATTERNS.map(([id], i) => [id, i]));
export const isSpread = (pat) => PATTERNS[pat]?.[3] === 'spread';
const isTile = (p) => p === P.icons || p === P.letters;
// padrões com casa própria (o tamanho dela é um controle)
const hasSize = (p) => p <= P.scales || p === P.dots || p === P.lines || p === P.hatch || (p > P.grid16 && p !== P.lace);
const TURNS = new Set(['waves', 'dots', 'lines', 'hatch', 'diamond', 'balls', 'squares', 'cross', 'tris', 'bricks', 'zig', 'bone', 'wood', 'mesh'].map((k) => P[k]));
const hasAngle = (p) => TURNS.has(p);
// tijolo deitado nasce reto; retícula nasce a 45 graus, como na gráfica
const UPRIGHT = new Set(['tris', 'bricks', 'zig', 'bone', 'wood', 'balls'].map((k) => P[k]));
export const angleFor = (p) => (UPRIGHT.has(p) ? 0 : 45);

export const COLOR_MODES = [
  ['Por tom', 'By tone'],
  ['Trocadas', 'Swapped'],
  ['Pela cor', 'By color'],
  ['Duas', 'Two'],
  ['Da foto', 'From photo'],
];

// somar um desenho à conta do pontilhado (ver MOD_GLSL)
export const MODS = [['Nada', 'Nothing'], ['Onda', 'Wave'], ['Linhas', 'Lines'], ['Vórtice', 'Vortex'], ['Contorno', 'Outline'], ['Texto escondido', 'Hidden text']];
const modParams = () => [s('mod', 'Modular com', 'Modulate with', MODS, 0, [0, 0, 0, 0, 1, 2, 3, 4]), r('modAmt', 'Quanto modula', 'Modulation', 0, 100, 5, 60, '%', 30, 90), r('modSize', 'Tamanho da modulação', 'Modulation size', 4, 200, 2, 40, 'px', 16, 110)];
const modShow = { modAmt: (v) => v.mod > 0, modSize: (v) => v.mod > 0 && v.mod < 5 };
// o que é comum aos cinco jeitos; a ordem é a que o shader lê
const grain = (force, dot, amt = 50) => [r('dot', 'Tamanho do ponto', 'Dot size', 1, 16, 1, dot, 'px', 2, 4), r('force', ...force, 0, 100, 5, amt, '%', 30, 90), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), r('flat', 'Áreas lisas', 'Flat areas', 0, 95, 5, 15, '%', 0, 45), ...modParams(), d()];
const seen = { g: 'grain', mip: true, ramp: 'order', points: true, show: modShow };
const body = (id, h = '') => h + GRAIN_GLSL + GRAIN_FX[id];

export const EFFECTS = [
  {
    id: 'dither', g: 'dither', n: ['Dither', 'Dither'], mip: true, icons: true, points: true,
    p: [
      s('pat', 'Padrão', 'Pattern', PATTERNS.map(([, pt, en]) => [pt, en]), 0),
      r('dot', 'Tamanho do ponto', 'Dot size', 1, 24, 1, 3, 'px', 2, 6),
      r('size', 'Escala do padrão', 'Pattern scale', 4, 64, 1, 12, '', 7, 26),
      s('color', 'Cores', 'Colors', COLOR_MODES, 0, [0, 1, 1, 1, 2, 2, 3]),
      n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      r('flat', 'Áreas lisas', 'Flat areas', 0, 95, 5, 30, '%', 0, 60),
      r('hard', 'Força do dither', 'Dither amount', 0, 100, 5, 100, '%', 80, 100),
      r('angle', 'Ângulo', 'Angle', 0, 180, 5, 45, '°'),
      s('pick', 'Qual forma', 'Which shape', [['Sorteada', 'Random'], ['Pelo tom', 'By tone'], ['Em ordem', 'In order']], 0),
      b('turn', 'Girar formas', 'Rotate shapes', 0),
      s('grow', 'Ponto cresce', 'Dot grows', [['Não', 'No'], ['Horizontal', 'Horizontal'], ['Pra baixo', 'Down'], ['Do centro', 'From center'], ['No claro', 'In lights']], 0, [0, 0, 0, 1, 2, 3, 4]),
      b('point', 'Ponto vira ícone', 'Dots become icons', 0),
      ...modParams(),
      b('fit', 'Letra mais cheia no claro', 'Fuller letters in the lights', 0),
    ],
    show: {
      ...modShow,
      fit: (v) => v.pat === P.letters,
      size: (v) => hasSize(v.pat), order: (v) => v.color === 1 || v.color === 3, flat: (v) => v.color < 2, angle: (v) => hasAngle(v.pat),
      pick: (v) => v.pat === P.icons, turn: (v) => isTile(v.pat), grow: (v) => !isSpread(v.pat), point: (v) => !isTile(v.pat) && v.dot >= 4,
    },
  },

  // ---- pontos que seguem a foto ----
  { ...seen, id: 'dust', n: ['Poeira', 'Dust'], p: grain(['Detalhe', 'Detail'], 2, 75), glsl: body('dust') },
  { ...seen, id: 'hair', n: ['Pelo', 'Hair'], p: grain(['Comprimento do fio', 'Strand length'], 2, 60), glsl: body('hair') },
  { ...seen, id: 'cuts', n: ['Recortes', 'Cuts'], hist: true, p: [...grain(['Quantos cortes', 'How many cuts'], 2, 70), r('old', 'Outros instantes', 'Other moments', 0, 100, 5, 40, '%', 0, 80)], glsl: body('cuts', HIST_GLSL) },
  { ...seen, id: 'pull', n: ['Arrasto', 'Pull'], p: [...grain(['Quanto puxa', 'How far it pulls'], 2, 80), s('dir', 'Direção', 'Direction', [['Horizontal', 'Horizontal'], ['Vertical', 'Vertical']], 0)], glsl: body('pull') },
  { ...seen, id: 'pore', n: ['Poro', 'Pore'], icons: true, p: [...grain(['Relevo', 'Relief'], 3, 60), b('point', 'Ponto vira ícone', 'Dots become icons', 0)], show: { seed: (v) => v.point > 0 },
      glsl: body('pore') },

  // ---- tempo: o que passou antes na câmera, no vídeo ou no movimento ----
  { id: 'slit', g: 'time', n: ['Slit-scan', 'Slit-scan'], mip: true, hist: true, p: [s('kind', 'Modo', 'Mode', [['Linhas', 'Lines'], ['Colunas', 'Columns'], ['Anéis', 'Rings'], ['Pelo tom', 'By tone']], 0), r('amt', 'Quanto volta', 'How far back', 0, 100, 5, 100, '%', 50, 100), n('step', 'Passos', 'Steps', 0, 23, 1, 0, 0, 20)], glsl: HIST_GLSL + GRAIN_FX.slit },
  { id: 'ghosts', g: 'time', n: ['Múltipla exposição', 'Multiple exposure'], mip: true, hist: true, p: [n('n', 'Quantos', 'How many', 1, 11, 1, 4, 2, 7), r('fade', 'Fade out', 'Fade out', 0, 100, 5, 30, '%', 0, 80), s('keep', 'O que fica', 'What stays', [['Diferente', 'Different'], ['Mais claro', 'Lighter'], ['Mais escuro', 'Darker']], 0)], glsl: HIST_GLSL + GRAIN_FX.ghosts },
  { id: 'smear', g: 'time', n: ['Motion trail', 'Motion trail'], mip: true, hist: true, flow: true, p: [r('amt', 'Força', 'Strength', 0, 100, 5, 60, '%', 40, 100), s('kind', 'Modo', 'Mode', [['Borra', 'Smears'], ['Repete', 'Repeats']], 0)], glsl: HIST_GLSL + GRAIN_FX.smear },

  // ---- do Kata: a foto cruzada com o que as outras abas fazem ----
  {
    id: 'tiles', g: 'kata', n: ['Azulejo da foto', 'Photo tiles'], points: true, mip: true, even: true, icons: true, ramp: 'order',
    p: [n('count', 'Peças na largura', 'Tiles across', 1, 24, 1, 5, 3, 10), n('depth', 'Subdivisões', 'Subdivisions', 0, 4, 1, 3, 1, 4), r('detail', 'Divide no detalhe', 'Split on detail', 0, 100, 5, 70, '%', 40, 85), s('fill', 'Dentro da peça', 'Inside the tile', [['Cores do tema', 'Theme colors'], ['Foto e cor', 'Photo and color'], ['Foto e zoom', 'Photo and zoom']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('turn', 'Girar formas', 'Rotate shapes', 1), d()],
    show: { order: (v) => v.fill < 2, detail: (v) => v.depth > 0 },
    glsl: `#define EV(u,l) textureLod(uAux,u,max(0.,(l)+ez))
    vec4 fx(vec2 uv){ vec2 es=vec2(textureSize(uAux,0)); float ez=.5*log2(es.x*es.y/(uRes.x*uRes.y));
      float s=uRes.x/uP[0], sd=uP[6]*2.7; vec2 px=vec2(uv.x,1.-uv.y)*uRes, id=floor(px/s); float K=0.;
      for(int k=0;k<4;k++){ if(k>=int(uP[1])||s<uU*7.) break; id=floor(px/s); vec2 c=(id+.5)*s; float l=log2(s*.5), hi=0., lo=1.;
        for(int j=0;j<4;j++){ vec2 q=c+vec2((j&1)==0?-.25:.25,j<2?-.25:.25)*s; float t=lum(EV(vec2(q.x,uRes.y-q.y)/uRes,l).rgb); hi=max(hi,t); lo=min(lo,t); }
        if(hi-lo+(hash(id*1.31+sd+K)-.5)*.08<.45*pow(1.-uP[2]*.01,1.7)+.02) break; s*=.5; K+=1.; }
      id=floor(px/s); vec2 g=fract(px/s)-.5; g.y=-g.y; vec2 cc=(id+.5)*s; vec2 cu=vec2(cc.x,uRes.y-cc.y)/uRes; float lv=max(0.,log2(s)); vec3 m=EV(cu,log2(s)).rgb; float t=lum(m);
      int R=max(2,uRn); float x=clamp(t*1.04-.02+uMv*.12*sin(uPh+hash(id)*6.28),0.,.999)*float(R-1); int i=int(x); float fr=x-float(i);
      // a forma que cobre o tanto de tinta que o tom pede
      int L=0; float bd=9.; for(int j=0;j<16;j++){ if(j>=uIn) break; float w=abs(uCov[j]-fr)+hash(id+float(j)*7.1+sd+K)*.42; if(w<bd){bd=w;L=j;} }
      if(uP[5]>.5) g=rot(floor(hash(id*1.7+sd)*4.)*1.5707963)*g;
      float v=icon(g+.5,L), a=clamp((uCov[L]-v)*s*.9+.5,0.,1.); int f=int(uP[3]);
      if(f==0){ if(fr<.1) a=0.; if(fr>.93) a=1.; return vec4(mix(uRamp[i],uRamp[i+1],a),1.); }
      vec3 ph=SL(uv,0.).rgb; if(f==1) return vec4(mix(t>.5?uRamp[max(0,i)]:uRamp[min(R-1,i+1)],ph,a),1.);
      vec3 z=SL(cu+(uv-cu)*-2.2,1.).rgb; return vec4(mix(ph,z,a),1.); }`,
  },
  {
    id: 'tunnel', g: 'kata', n: ['Labirinto da foto', 'Photo maze'], mip: true, icons: true,
    p: [n('n', 'Camadas', 'Layers', 2, 16, 1, 7, 4, 12), r('step', 'Encolhe', 'Shrinks', 50, 95, 1, 76, '%', 70, 88), r('turn', 'Rotação', 'Rotation', -45, 45, 1, 9, '°', 7, 30), n('shape', 'Forma', 'Shape', 1, 16, 1, 1, 1, 6), s('odd', 'Alternar', 'Alternate', [['Igual', 'Same'], ['Negativo', 'Negative'], ['Tinta', 'Tinted'], ['Espelhada', 'Mirrored']], 2), b('zoom', 'Foto encolhe junto', 'Photo shrinks too', 1)],
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); int L=int(mod(uP[3]-1.,float(max(1,uIn)))), n=int(uP[0]); float st=uP[1]*.01, cyc=int(uP[4])==2?2.*float(max(1,uPn)):2., sh=fract(TURN*fract(uPh/6.2831853))*cyc, top=uMv>0.?-ceil(1.1/-log(st)):0.; vec2 hit=p; float hk=-1.,sc=1.,aa=1.;
      for(int i=0;i<56;i++){ float e=float(i)+top-sh; if(e>float(n)-(uMv>0.?0.:.5)) break; if(e<top) continue; float z=pow(st,e)*.98*(uMv>0.?min(1.,float(n)-e):1.); if(z<.001) continue; vec2 q=rot(radians(uP[2])*e)*p/z; if(any(greaterThan(abs(q),vec2(.5)))) continue; float v=icon(q+.5,L); if(v<uCov[L]){ hk=float(i); hit=q; sc=z; aa=clamp((uCov[L]-v)*z*max(uRes.x,uRes.y)*.8,0.,1.); } }
      if(hk<0.) return SL(uv,0.); vec2 q=uP[5]>.5?hit*.98:p; float o=mod(hk,2.); int m=int(uP[4]); if(o<.5&&m==3) q.x=-q.x;
      vec3 c=SL(iQ(q),uP[5]>.5?max(0.,-log2(sc)):0.).rgb; if(o<.5){ if(m==1) c=1.-c; if(m==2){ int k=int(mod(hk*.5,float(max(1,uPn)))); c=mix(uPal[k]*.06,uPal[k],smoothstep(.05,.85,lum(c))); } } return vec4(c*mix(.25,1.,aa),1.); }`,
  },
  {
    id: 'blocks', g: 'kata', n: ['Blocos 3D', '3D blocks'], mip: true, icons: true, ramp: 'order',
    p: [n('count', 'Blocos na largura', 'Blocks across', 6, 90, 1, 30, 16, 60), r('high', 'Altura', 'Height', 0, 100, 1, 55, '%', 30, 90), s('up', 'Sobem', 'Rising', [['Os claros', 'Lights'], ['Os escuros', 'Darks']], 0), s('col', 'Cores', 'Colors', [['Da foto', 'From photo'], ['Do tema', 'From theme']], 1), b('top', 'Ícone em cima', 'Icon on top', 1), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
    show: { order: (v) => v.col === 1 },
    glsl: `vec4 fx(vec2 uv){ float s=uRes.x/uP[0]; vec2 px=vec2(uv.x,1.-uv.y)*uRes; float cx=floor(px.x/s), j0=floor(px.y/s); float H=uP[1]*.01*13.; float lv=max(0.,log2(s)); vec3 o=uBg;
      for(int k=14;k>=0;k--){ float j=j0+float(k); vec2 c=(vec2(cx,j)+.5)*s; vec3 m=SL(vec2(c.x,uRes.y-c.y)/uRes,lv).rgb; float t=lum(m); float h=(uP[2]>.5?1.-t:t); h=clamp(h+uMv*.25*sin(uPh+cx*.35+j*.5),0.,1.)*H*s; float y=px.y-(j*s-h); if(y<0.) continue;
        vec3 a=m,b=m*.55; if(uP[3]>.5){ int R=max(2,uRn); float x=clamp(t,0.,.999)*float(R); int i=int(x); a=uRamp[i]; b=mix(uRamp[0],a,.42); if(lum(a)<.12) a=mix(a,uRamp[1],.22); }
        if(y<s){ o=a; if(uP[4]>.5&&uIn>0){ int L=int(hash(vec2(cx,j))*float(uIn)); float v=icon(vec2(fract(px.x/s),1.-y/s),L); o=mix(b,a,clamp((uCov[L]-v)*s*.9+.5,0.,1.)); } } else o=b*mix(1.,.5,clamp((y-s)/(H*s+1.),0.,1.));
        o*=1.-.35*smoothstep(s*.5-1.5*uU,s*.5,abs(fract(px.x/s)-.5)*s); break; }
      return vec4(o,1.); }`,
  },
  {
    id: 'inks', g: 'kata', points: true, n: ['Tintas do tema', 'Theme inks'], mip: true, icons: true, ramp: 'order',
    p: [r('size', 'Tamanho', 'Size', 3, 60, 1, 12, 'px', 7, 26), r('slip', 'Fora de registro', 'Misregistration', 0, 100, 1, 25, '%', 5, 70), r('angle', 'Ângulo', 'Angle', 0, 90, 1, 15, '°'), r('amt', 'Tinta', 'Ink', 40, 200, 5, 115, '%', 90, 150), b('round', 'Pontos redondos', 'Round dots', 0), n('order', 'Troca de papel', 'Paper swap', 1, 24, 1, 1)],
    glsl: `vec4 fx(vec2 uv){ int R=max(2,uRn); vec3 pap=uRamp[R-1], o=pap; vec2 P=uv*uRes; float s=max(2.,uP[0]*uU);
      for(int i=0;i<7;i++){ if(i>=R-1) break; vec3 ink=uRamp[i]; float fi=float(i); float an=radians(uP[2]+fi*29.); vec2 off=vec2(cos(fi*2.4+.6+TURN*uPh),sin(fi*2.4+.6+TURN*uPh))*uP[1]*.0002*max(uRes.x,uRes.y)*(.4+fi*.5);
        vec2 q=rot(an)*(P-off)/s, id=floor(q), f=q-id; vec2 c=rot(-an)*((id+.5)*s); vec3 m=SL(c/uRes,max(0.,log2(s))).rgb; vec3 w=pap-m, k=pap-ink; float af=max(0.,dot(w,k)/max(1e-3,length(w)*length(k)));
        float a=clamp(length(w)/max(.1,length(k))*pow(af,4.)*uP[3]*.01,0.,1.); float v; if(uP[4]>.5) v=dot(f-.5,f-.5)*3.1416; else { int L=(i+int(mod(id.x+id.y,2.))*(R-1))%max(1,uIn); v=icon(f,L); }
        float cv=a<.04?0.:clamp((a-v)*s*.6+.5,0.,1.); o*=mix(vec3(1.),clamp((ink+.03)/(pap+.03),0.,1.),cv); }
      return vec4(o,1.); }`,
  },
  {
    id: 'grad', g: 'kata', n: ['Gradiente do tema', 'Theme gradient'], mip: true, ramp: 'order',
    p: [s('kind', 'Desenho', 'Shape', [['Reto', 'Straight'], ['Redondo', 'Round'], ['Manchas', 'Blobs'], ['Raios', 'Rays']], 0), s('mix', 'Junta com a foto', 'Mixes with photo', [['Foto some nele', 'Photo fades into it'], ['Pinta a foto', 'Paints the photo'], ['Nos escuros', 'In the darks'], ['Nos claros', 'In the lights'], ['Add', 'Add']], 0), r('amt', 'Força', 'Strength', 0, 100, 1, 75, '%', 60, 100), r('angle', 'Ângulo', 'Angle', 0, 360, 5, 90, '°'), n('rep', 'Repete', 'Repeats', 1, 12, 1, 1, 1, 4), r('size', 'Tamanho', 'Size', 20, 200, 5, 100, '%', 60, 140), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d()],
    show: { angle: (v) => v.kind === 0 || v.kind === 3, seed: (v) => v.kind === 2 },
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); int k=int(uP[0]), m=int(uP[1]); float R=float(max(2,uRn)), z=uP[5]*.01, a=radians(uP[3]), ph=TURN*uPh/6.2831853, t;
      if(k==0) t=dot((uv-.5)*uRes/max(uRes.x,uRes.y),vec2(cos(a),sin(a)))/(.8*z)+.5; else if(k==1) t=length(p)/(.62*z);
      else if(k==2){ vec2 q=p*2.6/z+uP[7]*3.7, o=vec2(cos(uPh),sin(uPh))*uMv*.5; q+=1.1*vec2(noise(q+o),noise(q+9.+o)); t=smoothstep(.12,.88,noise(q*1.1+3.)*.65+noise(q*.6+o)*.35); }
      else t=fract((atan(p.y,p.x+1e-6)+a)/6.2831853)*3./z;
      bool loop=uP[4]>1.||k==3||uMv>0.; float x=clamp(t,0.,1.); if(loop){ x=t*uP[4]+ph*2.; x=abs(fract(x*.5)*2.-1.); }
      vec3 c=SL(uv,0.).rgb; float l=lum(c); float y=clamp(m==1?x*.55+l*.6-.08:x,0.,1.)*(R-1.); int i=min(int(y),int(R)-2); vec3 g=mix(uRamp[i],uRamp[i+1],smoothstep(0.,1.,y-float(i)));
      float A=uP[2]*.01; if(m==0) return vec4(mix(c,g,A*smoothstep(.12,.8,x)),1.); if(m==1) return vec4(mix(c,g,A),1.); if(m==2) return vec4(mix(c,g,A*smoothstep(.62,.22,l)),1.); if(m==3) return vec4(mix(c,g,A*smoothstep(.34,.7,l)),1.);
      return vec4(1.-(1.-c)*(1.-g*A),1.); }`,
  },
  {
    id: 'contour', g: 'kata', n: ['Curvas de nível', 'Contour lines'], mip: true, ramp: 'order',
    p: [n('n', 'Curvas', 'Lines', 2, 30, 1, 9, 5, 18), r('soft', 'Suavizar', 'Soften', 0, 8, 1, 3, '', 2, 5), s('kind', 'Modo', 'Mode', [['Faixas', 'Bands'], ['Só linhas', 'Lines only'], ['Calor', 'Heat']], 0), r('line', 'Linha', 'Line', 0, 12, 1, 2, 'px', 1, 5), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
    glsl: `float T(vec2 u,float l){ vec2 e=exp2(l)*.6/uRes; return (lum(SL(u+e,l).rgb)+lum(SL(u-e,l).rgb)+lum(SL(u+vec2(e.x,-e.y),l).rgb)+lum(SL(u+vec2(-e.x,e.y),l).rgb))*.25; }
      vec4 fx(vec2 uv){ float l=uP[1]+log2(max(1.,uU)); float t=T(uv,l), N=uP[0], R=float(max(2,uRn)); int m=int(uP[2]); float sh=TURN*uPh/6.2831853*R;
        float g=length(vec2(T(uv+vec2(1.,0.)/uRes,l)-t,T(uv+vec2(0.,1.)/uRes,l)-t))*N; float x=t*N+sh; float d=abs(fract(x)-.5), e=.5-d; float ln=uP[3]>0.?clamp(uP[3]*uU*.5+.5-e/max(g,1e-4),0.,1.):0.;
        if(m==2){ float y=t*(R-1.)*1.5+sh*.0; y=mod(y+sh,R); int i=int(y); vec3 h=mix(uRamp[i%int(R)],uRamp[(i+1)%int(R)],smoothstep(0.,1.,fract(y))); return vec4(mix(h,uRamp[0],ln),1.); }
        vec3 c=uRamp[int(mod(floor(x),R))]; vec3 k=uRamp[int(mod(floor(x)+floor(R*.5)+.5,R))]; return vec4(m==1?mix(uRamp[0],uRamp[1+int(mod(floor(x+.5),R-1.))],ln):mix(c,k,ln),1.); }`,
  },

  // ---- repetir ----
  {
    id: 'echo', g: 'repeat', n: ['Eco', 'Echo'],
    p: [n('count', 'Cópias', 'Copies', 2, 8, 1, 4, 3, 6), r('dist', 'Distância', 'Distance', 0, 100, 1, 25, '%', 10, 50), r('angle', 'Direção', 'Direction', 0, 360, 5, 0, '°'), r('spin', 'Rotação', 'Rotation', -90, 90, 1, 0, '°', -25, 25), r('zoom', 'Cresce', 'Grows', -50, 50, 1, 0, '%', -15, 25), s('mix', 'Blend mode', 'Blend mode', [['Darken', 'Darken'], ['Lighten', 'Lighten'], ['Average', 'Average'], ['Multiply', 'Multiply']], 0, [0, 1, 1, 2, 2])],
    glsl: `vec4 fx(vec2 uv){
      int k=int(uP[0]); float a=radians(uP[2])+TURN*uPh; vec2 dir=vec2(cos(a),sin(a))*uP[1]*.004;
      int mx=int(uP[5]); vec3 o=mx==0?vec3(1.):mx==3?vec3(1.):vec3(0.);
      for(int i=0;i<24;i++){ if(i>=k) break; float f=float(i)-float(k-1)*.5;
        vec2 p=Q(uv); p=rot(radians(uP[3])*f)*p/max(.04,1.+uP[4]*.01*f*.6)-dir*f; vec3 c=SL(iQ(p),0.).rgb;
        o=mx==0?min(o,c):mx==1?max(o,c):mx==2?o+c/float(k):o*mix(vec3(1.),c,.75); }
      return vec4(o,1.); }`,
  },
  {
    id: 'grid', g: 'repeat', n: ['Repetir em grid', 'Grid repeat'], mip: true,
    p: [n('cols', 'Colunas', 'Columns', 1, 12, 1, 3, 1, 6), n('rows', 'Linhas', 'Rows', 1, 12, 1, 4, 1, 8), s('vary', 'Cada cópia muda', 'Each copy changes', [['Nada', 'Nothing'], ['A luz', 'Light'], ['O zoom', 'Zoom'], ['A rotação', 'Rotation'], ['As cores', 'Colors']], 1, [1, 2, 3, 4]), r('amt', 'Intensidade', 'Amount', 0, 100, 5, 60, '%', 40, 90), b('flip', 'Espelhar vizinhas', 'Mirror neighbors', 0)],
    glsl: `vec4 fx(vec2 uv){
      vec2 g=vec2(uP[0],uP[1]); vec2 u=vec2(uv.x,1.-uv.y)*g; vec2 id=floor(u), f=fract(u); f.y=1.-f.y;
      float k=(id.x+id.y*g.x)/max(1.,g.x*g.y-1.), a=uP[3]*.01; int m=int(uP[2]);
      k=mix(k,.5+.5*sin(uPh+k*6.2831),uMv*.8);
      if(uP[4]>.5){ if(mod(id.x,2.)>.5) f.x=1.-f.x; if(mod(id.y,2.)>.5) f.y=1.-f.y; }
      // corta no quadro da casa sem esticar, olhando pro assunto
      vec2 cell=uRes/g; float ar=(cell.x/cell.y)/(uRes.x/uRes.y); vec2 sc=ar>1.?vec2(1.,1./ar):vec2(ar,1.);
      if(m==2) sc*=1.-a*.85*k;
      vec2 q=(f-.5); if(m==3){ q*=cell/max(cell.x,cell.y); q=rot(k*a*6.2831)*q; q*=max(cell.x,cell.y)/cell; }
      vec2 lim=max(vec2(0.),.5-sc*.5); vec2 c=.5+clamp(uC-.5,-lim,lim);
      vec2 rate=g*sc; vec3 o=SL(c+q*sc,max(0.,log2(max(rate.x,rate.y)))).rgb;
      if(m==1) o=clamp((o-.5)*(1.+a*.3)+.5+(k-.5)*a*1.5,0.,1.);
      if(m==4){ int i=int(mod(id.x+id.y*g.x+floor(id.y),float(max(1,uPn)))); o=mix(o,mix(uPal[i],uPal[(i+1)%max(1,uPn)],smoothstep(.15,.85,lum(o))),a); }
      return vec4(o,1.); }`,
  },
  {
    id: 'window', g: 'kata', n: ['Janela de ícones', 'Icon windows'], mip: true, icons: true,
    p: [n('count', 'Ícones na largura', 'Icons across', 1, 14, 1, 3, 1, 8), r('fill', 'Tamanho', 'Size', 20, 100, 5, 100, '%', 80, 100), s('out', 'Cor de fora', 'Outside color', [['Fundo', 'Background'], ['Cor 1', 'Color 1'], ['Cor 2', 'Color 2'], ['Cor 3', 'Color 3'], ['Negativo', 'Negative']], 0), b('turn', 'Girar formas', 'Rotate shapes', 1), b('each', 'Foto inteira em cada um', 'Whole photo in each', 0), d()],
    glsl: `vec4 fx(vec2 uv){
      float s=uRes.x/uP[0]; vec2 px=uv*uRes; px-=vec2(0.,mod(uRes.y,s)*.5);
      vec2 id=floor(px/s), f=fract(px/s); vec2 g=(f-.5)/(uP[1]*.01);
      float h=hash(id+uP[5]*7.3); int L=int(h*float(max(1,uIn))); if(uP[3]>.5) g=rot(floor(hash(id*1.7+uP[5])*4.)*1.5707963+TURN*uPh*(mod(id.x+id.y,2.)<.5?1.:-1.))*g;
      float v=icon(g+.5,L); float a=clamp((uCov[L]-v)/max(1e-4,fwidth(v))+.5,0.,1.); if(any(greaterThan(abs(g),vec2(.5)))) a=0.;
      vec2 su=uv; float lv=0.; if(uP[4]>.5){ su=iQ((f-.5)*min(uRes.x,uRes.y)/max(uRes.x,uRes.y)); lv=log2(max(1.,uP[0])); }
      vec3 c=SL(su,lv).rgb; int o=int(uP[2]); vec3 bg=o==0?uBg:o==4?1.-SL(uv,0.).rgb:uPal[(o-1)%max(1,uPn)];
      return vec4(mix(bg,c,a),1.); }`,
  },
  {
    id: 'mirror', g: 'repeat', n: ['Espelho', 'Mirror'],
    p: [s('kind', 'Modo', 'Mode', [['Esquerda e direita', 'Left and right'], ['Cima e baixo', 'Top and bottom'], ['Quatro lados', 'Four sides'], ['Caleidoscópio', 'Kaleidoscope']], 0), n('n', 'Pontas', 'Points', 3, 16, 1, 6), r('turn', 'Rotação', 'Rotation', 0, 360, 5, 0, '°')],
    show: { n: (v) => v.kind === 3, turn: (v) => v.kind === 3 },
    glsl: `vec4 fx(vec2 uv){ int m=int(uP[0]); vec2 p=Q(uv);
      if(m==0||m==2) p.x=abs(p.x); if(m==1||m==2) p.y=abs(p.y);
      if(m==3){ float k=6.2831853/uP[1]; float a=atan(p.y,p.x+1e-6), rr=length(p); a=abs(mod(a+k*.5,k)-k*.5)+radians(uP[2])+TURN*uPh; p=vec2(cos(a),sin(a))*rr; }
      return SL(iQ(p),0.); }`,
  },

  // ---- distorcer ----
  {
    id: 'wave', g: 'bend', n: ['Onda', 'Wave'],
    p: [s('kind', 'Modo', 'Mode', [['Reta', 'Straight'], ['Gota', 'Ripple'], ['Bandeira', 'Flag'], ['Dura', 'Hard']], 0), r('amt', 'Força', 'Strength', 0, 100, 1, 35, '%', 15, 80), r('len', 'Tamanho', 'Size', 2, 60, 1, 20, '%', 6, 45), r('angle', 'Ângulo', 'Angle', 0, 180, 5, 0, '°')],
    show: { angle: (v) => v.kind !== 1 },
    glsl: `vec4 fx(vec2 uv){ int m=int(uP[0]); vec2 p=Q(uv); float A=uP[1]*.0012, w=6.2831853/(uP[2]*.01); float ph=TURN*uPh;
      if(m==1){ float rr=length(p); p+=normalize(p+1e-5)*sin(rr*w-ph)*A*1.2; }
      else { float a=radians(uP[3]); vec2 d=vec2(cos(a),sin(a)), e=vec2(-d.y,d.x); float x=dot(p,e)*w+ph; float y=m==3?(abs(fract(x/6.2831853)*2.-1.)*2.-1.):sin(x)+(m==2?.6*sin(dot(p,d)*w*.7+ph+1.3):0.); p+=d*y*A; }
      return SL(iQ(p),0.); }`,
  },
  {
    id: 'swirl', g: 'bend', n: ['Redemoinho', 'Swirl'],
    p: [r('amt', 'Força', 'Strength', -100, 100, 1, 45, '%', -80, 80), r('size', 'Tamanho', 'Size', 10, 150, 5, 80, '%', 40, 140)],
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float R=uP[1]*.006; float k=max(0.,1.-length(p)/R); p=rot(k*k*uP[0]*.12*(1.+.35*uMv*sin(uPh)))*p; return SL(iQ(p),0.); }`,
  },
  {
    id: 'lens', g: 'bend', n: ['Lente', 'Lens'],
    p: [r('amt', 'Força', 'Strength', -100, 100, 1, 60, '%', -90, 90), r('size', 'Tamanho', 'Size', 10, 150, 5, 70, '%', 40, 140)],
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float R=uP[1]*.006, l=length(p)/R; float a=uP[0]*.01*(1.+.3*uMv*sin(uPh)); if(l<1.) p*=mix(1.,a>0.?pow(l,a*1.4)*.999+.001:1.+(1.-l*l)*-a*1.6,1.); return SL(iQ(p),0.); }`,
  },
  {
    id: 'glass', g: 'bend', n: ['Vidro canelado', 'Fluted glass'],
    p: [r('n', 'Canaletas', 'Ribs', 3, 80, 1, 22, '', 8, 44), r('amt', 'Força', 'Strength', 0, 100, 1, 55, '%', 30, 95), r('angle', 'Ângulo', 'Angle', 0, 180, 5, 0, '°'), r('shade', 'Sombra', 'Shade', 0, 100, 5, 25, '%', 0, 60)],
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float a=radians(uP[2]); vec2 d=vec2(cos(a),sin(a)); float w=1./uP[0]; float x=dot(p,d)+TURN*uPh/6.2831853*w*2.; float f=fract(x/w)-.5;
      p-=d*f*w*uP[1]*.06; vec3 c=SL(iQ(p),0.).rgb; c*=1.-uP[3]*.01*pow(abs(f)*2.,3.); return vec4(c,1.); }`,
  },
  {
    id: 'relief', g: 'kata', n: ['Vidro de ícones', 'Icon glass'], icons: true,
    p: [n('count', 'Ícones na largura', 'Icons across', 1, 24, 1, 6, 2, 12), r('amt', 'Força', 'Strength', 0, 100, 1, 60, '%', 40, 100), r('shade', 'Sombra', 'Shade', 0, 100, 5, 30, '%', 0, 60), b('turn', 'Girar formas', 'Rotate shapes', 1), d()],
    glsl: `vec4 fx(vec2 uv){ float s=uRes.x/uP[0]; vec2 px=uv*uRes, id=floor(px/s), f=fract(px/s)-.5; int L=int(hash(id+uP[4]*3.1)*float(max(1,uIn))); mat2 M=uP[3]>.5?rot(floor(hash(id+uP[4])*4.)*1.5707963):mat2(1.);
      vec2 g=M*f; float e=.02; float v=icon(g+.5,L); vec2 gr=vec2(icon(g+.5+vec2(e,0.),L)-icon(g+.5-vec2(e,0.),L),icon(g+.5+vec2(0.,e),L)-icon(g+.5-vec2(0.,e),L)); gr=gr*M;
      float k=smoothstep(uCov[L]+.12,uCov[L]-.12,v); float br=1.+.5*uMv*sin(uPh+hash(id)*6.28);
      vec3 c=SL(uv-(gr*1.6+f*k*.9)*s/uRes*uP[1]*.012*br,0.).rgb; c*=1.+dot(gr,vec2(-.7,.7))*uP[2]*.05; return vec4(clamp(c,0.,1.),1.); }`,
  },
  {
    id: 'melt', g: 'bend', n: ['Derreter', 'Melt'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 1, 50, '%', 30, 100), r('size', 'Gotas', 'Drips', 1, 60, 1, 14, '', 4, 40), s('from', 'Escorre', 'Drips from', [['Tudo', 'Everything'], ['Os claros', 'Lights'], ['Os escuros', 'Darks']], 0), d()],
    glsl: `vec4 fx(vec2 uv){ float x=uv.x*uP[1]*(uRes.x/max(uRes.x,uRes.y))*2.; float h=noise(vec2(x,uP[3]*9.1))*.65+noise(vec2(x*3.1,uP[3]*4.))*.35; h=pow(h,1.6)*(1.+.5*uMv*sin(uPh+h*12.));
      float L=lum(SL(uv,3.).rgb); int m=int(uP[2]); float k=m==0?1.:m==1?smoothstep(.35,.7,L):smoothstep(.6,.25,L);
      return SL(vec2(uv.x,min(1.,uv.y+h*uP[0]*.008*(1.-uv.y*.55)*k)),0.); }`, mip: true,
  },
  {
    id: 'stretch', g: 'bend', n: ['Pixel stretch', 'Pixel stretch'],
    p: [s('dir', 'Direção', 'Direction', [['Direita', 'Right'], ['Esquerda', 'Left'], ['Cima', 'Up'], ['Baixo', 'Down']], 0), r('from', 'Começa em', 'Starts at', 0, 100, 1, 55, '%', 35, 75), r('wob', 'Ondular', 'Wobble', 0, 100, 5, 0, '%', 0, 60)],
    glsl: `vec4 fx(vec2 uv){ int m=int(uP[0]); bool h=m<2; float a=h?uv.x:uv.y, c=h?uv.y:uv.x; bool inv=m==1||m==3; if(inv) a=1.-a; float p=uP[1]*.01;
      if(a>p){ float k=a-p; c+=sin(k*9.+TURN*uPh)*uP[2]*.0014*smoothstep(0.,.2,k); a=p; } if(inv) a=1.-a; return SL(h?vec2(a,c):vec2(c,a),0.); }`,
  },
  {
    id: 'polar', g: 'bend', n: ['Planeta', 'Planet'],
    p: [b('inv', 'Do avesso', 'Inside out', 0), r('zoom', 'Tamanho', 'Size', 20, 200, 5, 100, '%', 70, 140), r('turn', 'Rotação', 'Rotation', 0, 360, 5, 0, '°')],
    glsl: `vec4 fx(vec2 uv){ vec2 p=(uv-.5)*uRes/min(uRes.x,uRes.y)/(uP[1]*.01); float rr=length(p)*2.; if(uP[0]>.5) rr=1.-rr; float a=fract(atan(p.x,p.y+1e-6)/6.2831853+radians(uP[2])/6.2831853+TURN*uPh/6.2831853); a=abs(a*2.-1.); return SL(vec2(a,clamp(rr,0.,1.)),0.); }`,
  },

  {
    id: 'flow', g: 'bend', n: ['Fluxo', 'Flow'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 1, 45, '%', 25, 90), r('size', 'Tamanho', 'Size', 5, 100, 5, 60, '%', 35, 90), s('kind', 'Modo', 'Mode', [['Líquido', 'Liquid'], ['Escovado', 'Brushed']], 0), d()],
    glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float k=2.2/(uP[1]*.01), sd=uP[3]*5.3; vec3 o=vec3(0.); vec2 mo=vec2(cos(uPh),sin(uPh))*uMv*.25; for(int i=0;i<24;i++){ float a=(noise(p*k+sd+mo)+.2*noise(p*k*2.3+sd))*9.; p+=vec2(cos(a),sin(a))*uP[0]*.00022; o+=SL(iQ(p),0.).rgb; } return uP[2]>.5?vec4(o/24.,1.):SL(iQ(p),0.); }`,
  },

  // ---- quebrar ----
  {
    id: 'scan', g: 'break', n: ['Arrasto no scanner', 'Scanner drag'],
    p: [r('amt', 'Arrasto', 'Drag', 0, 100, 1, 55, '%', 30, 100), r('n', 'Puxões', 'Pulls', 1, 20, 1, 5, '', 2, 10), r('col', 'Atraso das cores', 'Color lag', 0, 100, 5, 20, '%', 0, 60), s('dir', 'Direção', 'Direction', [['Descendo', 'Downward'], ['Horizontal', 'Horizontal']], 0), d()],
    glsl: `vec2 w(vec2 u,float lag){ bool h=uP[3]>.5; float a=h?u.x:u.y, c=h?u.y:u.x; float A=uP[0]*.01, sd=uP[4]*4.7+uMv*sin(uPh)*.35; float t=a*uP[1]+lag; float n=noise(vec2(t,sd)), q=noise(vec2(t*.6+7.,sd));
      float hold=smoothstep(.3,.62,q); c+=(n-.5)*A*1.1*hold+(noise(vec2(t*9.,sd+3.))-.5)*A*.07*hold; a+=(q-.5)*A*.95; return h?vec2(a,c):vec2(c,a); }
      vec4 fx(vec2 uv){ float k=uP[2]*.0016; return vec4(SL(w(uv,-k),0.).r,SL(w(uv,0.),0.).g,SL(w(uv,k),0.).b,1.); }`,
  },
  {
    id: 'slices', g: 'break', n: ['Fatiar', 'Slices'],
    p: [n('n', 'Fatias', 'Slices', 2, 40, 1, 7, 4, 16), r('amt', 'Offset', 'Offset', 0, 100, 1, 45, '%', 20, 90), r('zoom', 'Variação do zoom', 'Zoom variation', 0, 100, 5, 0, '%', 0, 100), s('dir', 'Corte', 'Cut', [['Horizontal', 'Horizontal'], ['Vertical', 'Vertical']], 0), b('even', 'Fatias iguais', 'Even slices', 1), d(), r('chance', 'Quantas saem do lugar', 'How many move', 5, 100, 5, 100, '%', 45, 100)],
    glsl: `vec4 fx(vec2 uv){ bool v=uP[3]>.5; float a=v?uv.x:uv.y; float k=uP[0]; float id=floor(a*k); if(uP[4]<.5) id=floor(a*k+noise(vec2(a*k*.9,uP[5]*3.7))*2.4);
      float h=hash(vec2(id,uP[5]*1.37))*2.-1., z=1.-hash(vec2(id*2.3,uP[5]))*uP[2]*.0075; float o=h*uP[1]*.006*(1.+uMv*(.8*sin(uPh+id*1.9)));
      if(hash(vec2(id*1.7+3.,uP[5]*2.9))>uP[6]*.01){ o=0.; z=1.; }
      vec2 p=uC+(uv-uC)*z; if(v) p.y+=o; else p.x+=o; return SL(fract(p),0.); }`,
  },
  {
    id: 'shuffle', g: 'break', n: ['Blocos trocados', 'Swapped blocks'],
    p: [n('n', 'Blocos na largura', 'Blocks across', 2, 30, 1, 8, 3, 16), r('amt', 'Quantos trocam', 'How many swap', 0, 100, 5, 45, '%', 20, 90), b('turn', 'Girar blocos', 'Turn blocks', 0), d(), n('far', 'Até onde vão', 'How far they go', 1, 60, 1, 5, 3, 12)],
    glsl: `vec4 fx(vec2 uv){ float s=uRes.x/uP[0]; vec2 px=uv*uRes, id=floor(px/s), f=fract(px/s); float t=floor(TURN*uPh/6.2831853*6.); vec2 sd=vec2(uP[3]*1.7+t*3.,uP[3]);
      if(hash(id+sd)<uP[1]*.01){ id+=floor((vec2(hash(id*1.3+sd),hash(id*2.1+sd))-.5)*uP[4]); if(uP[2]>.5) f=rot(floor(hash(id+sd*3.)*4.)*1.5707963)*(f-.5)+.5; } return SL(1.-abs(mod((id+f)*s/uRes,2.)-1.),0.); }`,
  },
  {
    id: 'sort', g: 'break', n: ['Pixel sort', 'Pixel sort'], cpu: 'sort',
    p: [s('dir', 'Direção', 'Direction', [['Horizontal', 'Horizontal'], ['Vertical', 'Vertical']], 1), r('lo', 'Threshold mínimo', 'Min threshold', 0, 100, 1, 30, '%', 10, 55), r('hi', 'Threshold máximo', 'Max threshold', 0, 100, 1, 85, '%', 70, 100), r('len', 'Comprimento', 'Length', 2, 100, 1, 40, '%', 15, 90), b('rev', 'Inverter ordem', 'Reverse order', 0), { ...r('gap', 'Passa por cima do contorno', 'Runs over edges', 0, 100, 1, 45, '%', 0, 30), was: 0 }, r('pull', 'Esticar', 'Stretch', 0, 800, 5, 100, '%', 100, 220), r('wide', 'Largura da faixa', 'Band width', 1, 80, 1, 1, '', 1, 6)],
    glsl: `vec4 MR(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); } vec4 fx(vec2 uv){ ivec2 sz=textureSize(uAux,0); float o=texelFetch(uAux,min(ivec2(uv*vec2(sz)),sz-1),0).r*uP[6]*.01; return MR(uP[0]>.5?vec2(uv.x,uv.y+o/float(sz.y)):vec2(uv.x+o/float(sz.x),uv.y),0.); }`,
  },
  {
    id: 'split', g: 'break', n: ['RGB split', 'RGB split'],
    p: [r('amt', 'Distância', 'Distance', 0, 100, 1, 25, '%', 8, 60), r('angle', 'Direção', 'Direction', 0, 360, 5, 0, '°'), s('kind', 'Modo', 'Mode', [['Reto', 'Straight'], ['Do centro', 'From center'], ['Girando', 'Turning']], 0)],
    glsl: `vec4 fx(vec2 uv){ int m=int(uP[2]); float a=radians(uP[1])+TURN*uPh, k=uP[0]*.0007; vec2 p=Q(uv); vec2 d=vec2(cos(a),sin(a))*k; vec3 o; for(int i=0;i<3;i++){ float f=float(i)-1.; vec2 q=m==0?p+d*f:m==1?p*(1.+f*k*3.):rot(f*k*3.)*p; vec3 c=SL(iQ(q),0.).rgb; if(i==0) o.r=c.r; else if(i==1) o.g=c.g; else o.b=c.b; } return vec4(o,1.); }`,
  },
  {
    id: 'corrupt', g: 'break', n: ['Glitch de arquivo', 'File glitch'], mip: true,
    p: [r('amt', 'Estrago', 'Damage', 0, 100, 1, 40, '%', 20, 80), r('size', 'Bloco', 'Block', 4, 64, 4, 16, 'px', 8, 40), d()],
    glsl: `vec4 fx(vec2 uv){ float s=max(2.,floor(uP[1]*uU)); vec2 px=uv*uRes, id=floor(px/s); float t=floor(TURN*uPh/6.2831853*8.)*5.; float A=uP[0]*.01;
      float row=floor(id.y/3.); float h=hash(vec2(row,uP[2]+t)); vec2 o=vec2(0.); if(h<A*.7) o.x=(hash(vec2(row,uP[2]*2.+t))-.5)*A*.7*step(hash(vec2(floor(id.x/9.),row+t)),.7);
      float b=hash(id+uP[2]*3.+t); vec2 u=uv+o; vec3 c=SL(u,0.).rgb; float lv=log2(s);
      if(b<A*.45){ vec2 g=(id+.5)*s/uRes+o; vec3 dc=SL(g,lv).rgb; float w=cos(px.x/s*3.1416*floor(1.+b*40.))*cos(px.y/s*3.1416*floor(1.+fract(b*91.)*3.)); c=clamp(dc+w*(.12+.25*fract(b*37.)),0.,1.); if(fract(b*53.)<.35) c=c.gbr; }
      return vec4(c,1.); }`,
  },
  {
    id: 'tv', g: 'break', n: ['Tela de TV', 'TV screen'],
    p: [r('lines', 'Linhas', 'Lines', 0, 100, 5, 45, '%', 20, 80), r('curve', 'Curva', 'Curve', 0, 100, 5, 30, '%', 0, 60), r('jit', 'Sinal ruim', 'Bad signal', 0, 100, 5, 25, '%', 0, 80), r('size', 'Espessura', 'Thickness', 2, 20, 1, 4, 'px', 3, 9)],
    glsl: `vec4 fx(vec2 uv){ vec2 p=uv*2.-1.; p*=1.+dot(p.yx,p.yx)*vec2(1.)*uP[1]*.0022; vec2 u=p*.5+.5; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return vec4(uBg,1.);
      float t=floor(TURN*uPh/6.2831853*24.), al=TURN>0.?t/(TURN*24.)*6.2831853:0., R=TURN*24./6.2831853; vec2 go=vec2(cos(al)-1.,sin(al))*R; float y=floor(u.y*uRes.y/(uP[3]*uU)); float j=(hash(vec2(y,t+3.))-.5)*.02+(noise(vec2(y*.03,7.)+go*.37)-.5)*.16*smoothstep(.45,.9,noise(vec2(y*.012,1.)+go*.2)); u.x+=j*uP[2]*.01;
      vec3 c; c.r=SL(u+vec2(.002*uP[2]*.02,0.),0.).r; c.g=SL(u,0.).g; c.b=SL(u-vec2(.002*uP[2]*.02,0.),0.).b; float l=fract(u.y*uRes.y/(uP[3]*uU)); c*=1.-uP[0]*.01*step(.55,l); return vec4(c,1.); }`,
  },

  // ---- luz e papel ----
  {
    id: 'glow', g: 'light', n: ['Glow', 'Glow'], mip: true,
    p: [r('amt', 'Força', 'Strength', 0, 200, 5, 80, '%', 90, 240), r('size', 'Tamanho', 'Size', 1, 8, 1, 5, '', 3, 7), r('from', 'Threshold mínimo', 'Min threshold', 0, 100, 5, 55, '%', 20, 55), s('col', 'Cor', 'Color', [['Da imagem', 'From image'], ['Cor 1', 'Color 1'], ['Cor 2', 'Color 2'], ['Cor 3', 'Color 3']], 0)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb, g=vec3(0.); float w=0.; int k=int(uP[1]); float th=uP[2]*.01; for(int i=1;i<9;i++){ if(i>k) break; float l=float(i)*.85+log2(max(1.,uU)); vec2 e=exp2(l)*.5/uRes; vec3 s=(SL(uv+e,l).rgb+SL(uv-e,l).rgb+SL(uv+vec2(e.x,-e.y),l).rgb+SL(uv+vec2(-e.x,e.y),l).rgb)*.25; s*=smoothstep(th*.7,th+.15,lum(s)); g+=s; w+=1.; }
      g/=max(1.,w); int q=int(uP[3]); if(q>0) g=lum(g)*uPal[(q-1)%max(1,uPn)]*1.4; g*=uP[0]*.01*(1.+.35*uMv*sin(uPh)); return vec4(1.-(1.-c)*(1.-clamp(g,0.,1.)),1.); }`,
  },
  {
    id: 'stars', g: 'light', n: ['Estrelas de luz', 'Light stars'], mip: true,
    p: [r('amt', 'Força', 'Strength', 0, 200, 5, 90, '%', 60, 160), r('len', 'Comprimento', 'Length', 2, 60, 1, 22, '%', 10, 40), s('arms', 'Pontas', 'Points', [['4', '4'], ['6', '6'], ['2', '2']], 0), r('angle', 'Ângulo', 'Angle', 0, 90, 5, 0, '°'), r('from', 'Threshold mínimo', 'Min threshold', 0, 100, 5, 80, '%', 70, 90)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb,g=vec3(0.); int k=int(uP[2]); float na=k==0?2.:k==1?3.:1.; float th=uP[4]*.01; for(int j=0;j<3;j++){ if(float(j)>=na) break; float a=radians(uP[3])+float(j)*3.14159/na+uMv*sin(uPh)*.3; vec2 d=vec2(cos(a),sin(a))*uP[1]*.01*max(uRes.x,uRes.y)/uRes; for(int i=-24;i<25;i++){ float f=float(i)/24.; vec3 s=SL(uv+d*f,1.).rgb; g+=s*smoothstep(th-.1,th+.1,lum(s))*pow(1.-abs(f),2.); } }
      return vec4(1.-(1.-c)*(1.-clamp(g*uP[0]*.0013,0.,1.)),1.); }`,
  },
  {
    id: 'grain', g: 'light', n: ['Grão', 'Grain'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 1, 30, '%', 15, 50), r('size', 'Tamanho', 'Size', 1, 8, 1, 1, 'px', 1, 3), b('col', 'Colorido', 'Colored', 0)],
    glsl: `vec4 fx(vec2 uv){ vec2 q=floor(uv*uRes/max(1.,floor(uP[1]*uU+.5))); float t=floor(TURN*uPh/6.2831853*48.)*17.; vec3 g=vec3(hash(q+t),hash(q*1.3+t+9.),hash(q*1.7+t+4.))-.5; if(uP[2]<.5) g=g.xxx; vec3 c=SL(uv,0.).rgb; return vec4(clamp(c+g*uP[0]*.009*(1.-.4*lum(c)),0.,1.),1.); }`,
  },
  {
    id: 'paper', g: 'light', n: ['Papel impresso', 'Printed paper'],
    p: [r('wear', 'Tinta gasta', 'Worn ink', 0, 100, 5, 35, '%', 15, 60), r('fiber', 'Fibra', 'Fiber', 0, 100, 5, 30, '%', 10, 60), r('fold', 'Dobras', 'Folds', 0, 100, 5, 0, '%', 0, 60), d()],
    glsl: `vec4 fx(vec2 uv){ vec2 p=uv*uRes/uU; vec3 c=SL(uv,0.).rgb; float sd=uP[3]*13.; float n=noise(p*.09+sd)*.5+noise(p*.31+sd)*.3+noise(p*.9+sd)*.2; float sp=hash(floor(p*.8)+sd); vec3 pap=vec3(.95,.93,.76);
      float hole=smoothstep(.62,.8,n+ (sp-.5)*.35)*uP[0]*.01; c=mix(c,pap,hole*(1.-lum(c)*.6)); float f=noise(vec2(p.x*.5,p.y*.03)+sd)+noise(vec2(p.x*.03,p.y*.5)+sd); c*=1.-(f-1.)*.22*uP[1]*.01-(hash(floor(p))-.5)*.1*uP[1]*.01;
      vec2 fo=abs(fract(uv*vec2(2.,3.)+.5)-.5)*uRes/uU/vec2(2.,3.); float k=exp(-fo.x*.5)+exp(-fo.y*.5); float si=step(.5,fract(uv.x*2.))*.5+step(.5,fract(uv.y*3.*.5))*.5; c=mix(c*(1.-(si-.5)*.12*uP[2]*.01),pap,clamp(k*(.4+.6*sp),0.,1.)*uP[2]*.006); return vec4(clamp(c,0.,1.),1.); }`,
  },
  {
    id: 'edgeshade', g: 'light', n: ['Vinheta', 'Vignette'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 5, 60, '%', 60, 100), r('size', 'Miolo', 'Core', 0, 100, 5, 45, '%', 5, 45), b('light', 'Borda clara', 'Light border', 0)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; float l=length((uv-uC)*uRes/length(uRes))*1.6; float k=smoothstep(uP[1]*.01,uP[1]*.01+.6,l)*uP[0]*.01; return vec4(uP[2]>.5?1.-(1.-c)*(1.-k):c*(1.-k),1.); }`,
  },

  // ---- imagem ----
  {
    id: 'tune', g: 'image', n: ['Luz e cor', 'Light and color'],
    p: [r('con', 'Contraste', 'Contrast', -100, 100, 1, 20, '%', 0, 60), r('bri', 'Brilho', 'Brightness', -100, 100, 1, 0, '%', -15, 20), r('mid', 'Tons médios', 'Midtones', -100, 100, 1, 0, '%', -30, 30), r('sat', 'Saturação', 'Saturation', -100, 200, 5, 0, '%', 0, 120), r('hue', 'Hue', 'Hue', 0, 360, 5, 0, '°')],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; c=pow(max(c,0.),vec3(exp2(-uP[2]*.014))); float k=uP[0]*.01; c=(c-.5)*(k>0.?1.+k*2.:1.+k)+.5+uP[1]*.005; float l=lum(c); c=mix(vec3(l),c,1.+uP[3]*.01); float a=radians(uP[4])+TURN*uPh; if(a!=0.){ vec3 kk=vec3(.57735); c=c*cos(a)+cross(kk,c)*sin(a)+kk*dot(kk,c)*(1.-cos(a)); } return vec4(clamp(c,0.,1.),1.); }`,
  },
  {
    id: 'detail', g: 'focus', n: ['Sharpen', 'Sharpen'], mip: true,
    p: [r('amt', 'Detalhe', 'Detail', 0, 200, 5, 90, '%', 50, 160), r('size', 'Raio', 'Radius', 1, 7, 1, 4, '', 3, 6)],
    glsl: `vec4 fx(vec2 uv){ float l=uP[1]+log2(max(1.,uU)); vec2 e=exp2(l)*.4/uRes; vec3 c=SL(uv,0.).rgb; vec3 m=(SL(uv+e,l).rgb+SL(uv-e,l).rgb+SL(uv+vec2(e.x,-e.y),l).rgb+SL(uv+vec2(-e.x,e.y),l).rgb)*.25; return vec4(clamp(c+(lum(c)-lum(m))*uP[0]*.014,0.,1.),1.); }`,
  },
  {
    id: 'blur', g: 'focus', n: ['Blur', 'Blur'],
    p: [s('kind', 'Modo', 'Mode', [['Suave', 'Soft'], ['Movimento', 'Motion'], ['Zoom', 'Zoom'], ['Rotação', 'Rotation']], 0), r('amt', 'Força', 'Strength', 0, 100, 1, 30, '%', 10, 70), r('angle', 'Ângulo', 'Angle', 0, 180, 5, 0, '°')],
    show: { angle: (v) => v.kind === 1 },
    glsl: `vec4 fx(vec2 uv){ int m=int(uP[0]); float A=uP[1]*.001*(1.+.6*uMv*sin(uPh)); vec2 p=Q(uv); vec3 o=vec3(0.); float j=hash(gl_FragCoord.xy); for(int i=0;i<32;i++){ float f=(float(i)+j)/32.; vec2 q; if(m==0){ float a=float(i)*2.39996+j; q=p+vec2(cos(a),sin(a))*sqrt(f)*A*.6; } else if(m==1){ float a=radians(uP[2]); q=p+vec2(cos(a),sin(a))*(f-.5)*A*3.; } else if(m==2) q=p*(1.+(f-.5)*A*6.); else q=rot((f-.5)*A*8.)*p; o+=SL(iQ(q),0.).rgb; } return vec4(o/32.,1.); }`,
  },
  {
    id: 'brush', g: 'focus', n: ['Pincelada', 'Brush strokes'],
    p: [r('size', 'Tamanho', 'Size', 2, 24, 1, 8, 'px', 5, 16)],
    // média do canto mais calmo em volta de cada ponto (filtro de Kuwahara)
    glsl: `vec4 fx(vec2 uv){ float s=uP[0]*uU/3.; vec3 best=vec3(0.); float bv=1e9; for(int k=0;k<4;k++){ vec2 d=vec2((k&1)==0?-1.:1.,k<2?-1.:1.); vec3 m=vec3(0.), q=vec3(0.); for(int i=0;i<9;i++){ vec3 c=SL(uv+d*vec2(float(i%3),float(i/3))*s*1.5/uRes,0.).rgb; m+=c; q+=c*c; } m/=9.; q=abs(q/9.-m*m); float v=q.r+q.g+q.b; if(v<bv){ bv=v; best=m; } } return vec4(best,1.); }`,
  },
  {
    id: 'edges', g: 'focus', n: ['Contornos', 'Outlines'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 1, 60, '%', 70, 100), r('size', 'Espessura', 'Thickness', 1, 10, 1, 2, 'px', 1, 5), s('kind', 'Modo', 'Mode', [['Escuro na foto', 'Dark on photo'], ['Claro na foto', 'Light on photo'], ['Só a linha', 'Line only'], ['Linha no preto', 'Line on black']], 0)],
    glsl: `float g(vec2 u,vec2 e){return lum(SL(u+e,0.).rgb);} vec4 fx(vec2 uv){ vec2 e=uP[1]*uU*.7/uRes; float a=g(uv,vec2(-e.x,-e.y)),b=g(uv,vec2(0.,-e.y)),c=g(uv,vec2(e.x,-e.y)),d=g(uv,vec2(-e.x,0.)),f=g(uv,vec2(e.x,0.)),h=g(uv,vec2(-e.x,e.y)),i=g(uv,vec2(0.,e.y)),j=g(uv,vec2(e.x,e.y));
      float k=length(vec2(c+2.*f+j-a-2.*d-h,h+2.*i+j-a-2.*b-c)); k=smoothstep(.75,.95,1.-exp(-k*uP[0]*.06)); vec3 o=SL(uv,0.).rgb; int m=int(uP[2]); return vec4(m==0?o*(1.-k):m==1?mix(o,vec3(1.),k):m==2?vec3(1.-k):vec3(k),1.); }`,
  },
  {
    id: 'levels', g: 'image', n: ['Posterizar', 'Posterize'],
    p: [n('n', 'Quantos', 'How many', 2, 10, 1, 4, 3, 6), r('soft', 'Suavizar', 'Soften', 0, 100, 5, 0, '%', 0, 30)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; float n=uP[0]-1.; vec3 x=c*n, i=floor(x), f=fract(x); float s=max(.004,uP[1]*.005); return vec4((i+smoothstep(vec3(.5-s),vec3(.5+s),f))/n,1.); }`,
  },
  {
    id: 'negative', g: 'image', n: ['Negativo', 'Negative'],
    p: [s('kind', 'Modo', 'Mode', [['Tudo', 'Everything'], ['Só a luz', 'Light only'], ['Solarizar', 'Solarize']], 0)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; int m=int(uP[0]); if(m==0) return vec4(1.-c,1.); float l=lum(c); if(m==1) return vec4(clamp(c+(1.-2.*l),0.,1.),1.); return vec4(1.-abs(c*2.-1.),1.); }`,
  },
  {
    id: 'wash', g: 'image', n: ['Color wash', 'Color wash'],
    p: [r('amt', 'Força', 'Strength', 0, 100, 5, 100, '%', 70, 100), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
    glsl: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; float x=clamp(lum(c)+uMv*.15*sin(uPh),0.,1.)*float(max(1,uRn-1)); int i=min(int(x),max(0,uRn-2)); return vec4(mix(c,mix(uRamp[i],uRamp[min(i+1,uRn-1)],smoothstep(0.,1.,x-float(i))),uP[0]*.01),1.); }`, ramp: 'order',
  },
];

EFFECTS.push(...MORE({ r, n, s, b, d }));
EFFECTS.push(...MURAL({ r, n, s, b, d }), ...NEW({ r, n, s, b, d }));
EFFECTS.push(...HANDMADE({ r, n, s, b, d }), ...NODES({ r, n, s, b, d }), ...MIX({ r, n, s, b, d }), ...FIELD_NODES({ r, n, s, b, d }));
EFFECTS.push(...GLASS({ r, n, s, b, d }), ...SHAPE({ r, n, s, d }), ...SCREEN({ r, n, s, b, d }), ...TAPE({ r, n, s, d }), ...INK_FX({ r, n, s, d }), ...MAKE({ r, n, s, d }), ...CROSS({ r, n, s, b, d }), ...NEON({ r, n, s, b, d }), ...CLOUD({ r, n, s, b, d }), ...ATELIER({ r, n, s, b, d }), ...FELT({ r, n, s, b, d }), ...SIGNAL({ r, n, s, b, d }), ...PIXEL({ r, n, s, d }), ...LOOM({ r, n, s, d }), ...PRISM({ r, n, s, d }), ...MOTION({ r, n, s, d }), ...DECO({ r, n, s, d }), ...CUT({ r, n, s, d }), ...FINISHES({ r, n, s, d }), ...TABS({ r, n, s, b, d }), ...GROUND({ r, n, s, b, d }), ...WORN({ r, n, s, b, d }), ...DEVICES({ r, n, s, b, d }), ...LAB({ r, n, s, b, d }), ...TRACK({ r, n, s, d }));

export const REACH = {
  // o quanto cada controle vai: o valor de abertura e o sorteio ficam na faixa
  // de sempre (lo e hi), e a mão pode levar até a foto se desfazer
  dither: { dot: [1, 64], size: [4, 240], modAmt: [0, 400], modSize: [4, 600] },
  dust: { dot: [1, 48], modAmt: [0, 400], modSize: [4, 600] },
  hair: { dot: [1, 48], force: [0, 500], modAmt: [0, 400], modSize: [4, 600] },
  cuts: { dot: [1, 48], modAmt: [0, 400], modSize: [4, 600] },
  pull: { dot: [1, 48], force: [0, 300], modAmt: [0, 400], modSize: [4, 600] },
  pore: { dot: [1, 48], force: [0, 500], modAmt: [0, 400], modSize: [4, 600] },
  smear: { amt: [0, 500] },
  tiles: { count: [1, 80] },
  tunnel: { step: [20, 98], turn: [-180, 180] },
  blocks: { count: [2, 200] },
  inks: { size: [2, 240], slip: [0, 800], amt: [10, 400] },
  grad: { rep: [1, 60], size: [5, 400] },
  contour: { n: [2, 100], line: [0, 40] },
  echo: { count: [2, 24], dist: [0, 400], spin: [-180, 180], zoom: [-200, 200] },
  grid: { cols: [1, 40], rows: [1, 40], amt: [0, 300] },
  window: { count: [1, 60] },
  mirror: { n: [2, 60] },
  wave: { amt: [0, 600], len: [1, 200] },
  swirl: { amt: [-800, 800], size: [10, 400] },
  lens: { amt: [-500, 500], size: [10, 400] },
  glass: { n: [1, 240], amt: [0, 600] },
  relief: { count: [1, 80], amt: [0, 600], shade: [0, 300] },
  melt: { amt: [0, 600], size: [1, 240] },
  stretch: { wob: [0, 800] },
  polar: { zoom: [5, 800] },
  flow: { amt: [0, 600], size: [2, 300] },
  scan: { amt: [0, 500], n: [1, 80], col: [0, 800] },
  slices: { n: [2, 240], amt: [0, 400], zoom: [0, 400] },
  shuffle: { n: [2, 120] },
  split: { amt: [0, 800] },
  corrupt: { amt: [0, 400], size: [4, 240] },
  tv: { curve: [0, 500], jit: [0, 800], size: [1, 80] },
  stars: { amt: [0, 800], len: [2, 200] },
  grain: { amt: [0, 400], size: [1, 48] },
  paper: { fiber: [0, 300], fold: [0, 300] },
  tune: { con: [-100, 400], mid: [-300, 300], sat: [-100, 600] },
  detail: { amt: [0, 1000] },
  blur: { amt: [0, 600] },
  brush: { size: [2, 80] },
  edges: { size: [1, 48], amt: [0, 600] },
  glow: { amt: [0, 1000] },
  grade: { as: [0, 400], ms: [0, 400], cs: [0, 400] },
  emboss: { color: [0, 400] },
  ripple: { shine: [0, 800] },
  mirror: { off: [-400, 400] },
  swirl: { pull: [-400, 400] },
  displace: { size: [1, 400] },
  comb: { split: [0, 800] },
  data: { split: [0, 800] },
  seams: { split: [0, 800] },
  dotpush: { split: [0, 800] },
  levels: { con: [-100, 600], sat: [-100, 600] },
  negative: { con: [-100, 600] },
  wash: { con: [-100, 600] },
};
enrich(EFFECTS, { r, n });
for (const e of EFFECTS) for (const [k, [min, max]] of Object.entries(REACH[e.id] || {})) Object.assign(e.p.find((p) => p.k === k), { min, max });

for (const [g, ids] of Object.entries(MOVED)) for (const id of ids.split(' ')) EFFECTS.find((e) => e.id === id).g = g;

export const FX = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));
export const defaults = (id) => FX[id].p.map((p) => p.def);
export const makeFx = (id, over = {}) => ({ id, on: true, w: 0, m: 100, b: 0, lock: false, k: newMask(), q: {}, v: FX[id].p.map((p) => over[p.k] ?? p.def) });
export const valuesOf = (fx) => Object.fromEntries(FX[fx.id].p.map((p, i) => [p.k, fx.v[i]]));
export const paramIndex = (id, k) => FX[id].p.findIndex((p) => p.k === k);
/** Ajustes que só aparecem com a animação ligada: mexer neles liga. */
export const MOVERS = new Set('join.run coords.run data.run memory.laps turing.move deadlcd.blink insets.jumps misreg.redraw bleed.redraw reveal.low flap.laps flap.way track.beat clock.laps ferro.beat fire.laps snow.sway snow.laps patchy.redraw dist.run half.run brick.sway crystal.turns glint.laps crayon.redraw surface.boil blades.laps hyper.turn ramp.run shatter.blow sumi.move chroma.move aqua.redraw press.boil lenti.go noise.run shade.run land.laps implant.calm rain.laps coal.redraw chladni.notes roughen.redraw rails.run glasses.sway map.run rand.run vhs.rate vhs.roll vhs.bandv twigs.wind film.laps guilloche.spin spray.move wobble.redraw flip.laps flip.way inkbleed.grow inkbleed.redraw'.split(' '));
export const needsMotion = (fx, p) => MOVERS.has(`${fx.id}.${p.k}`);
export const visible = (fx, p) => !FX[fx.id].show?.[p.k] || FX[fx.id].show[p.k](valuesOf(fx));

// o que veio de fora (link, arquivo): só efeito que existe, com valor no limite
export const MAX_STACK = 48;
const pct = (x, max, def) => (Number.isFinite(x) ? Math.min(max, Math.max(0, Math.round(x))) : def);
function cleanMask(k, w) {
  const d = newMask(w);
  if (!Array.isArray(k)) return newMask();
  return [pct(k[0], 100, d[0]), pct(k[1], 100, d[1]), pct(k[2], 360, d[2]), k[3] ? 1 : 0, /^#[0-9a-f]{6}$/i.test(k[4]) ? k[4] : d[4]];
}
// o que só alguns efeitos têm: máscara pintada, centro, camada, caminho e fórmula
const isMask = (s) => typeof s === 'string' && s.length < 12000 && s.length > 4 && /^[\w+/=]+$/.test(s);
function ownOf(f) {
  const out = {};
  if (isMask(f.mk)) out.mk = f.mk;
  if (Array.isArray(f.c) && f.c.length === 2 && f.c.every(Number.isFinite)) out.c = f.c.map((v) => Math.round(Math.min(100, Math.max(-100, v)) * 10) / 10);
  if (typeof f.l === 'string' && /^[a-z0-9]{1,12}$/.test(f.l)) out.l = f.l;
  // os fios dos Nós: nome, de onde vêm as imagens e os mapas, saída, lugar e caixa aberta ou fechada
  for (const k of ['n', 'i', 'j']) if (typeof f[k] === 'string' && /^[a-z0-9]{1,8}$/.test(f[k])) out[k] = f[k];
  // antes havia um mapa só por efeito, no lugar da segunda imagem
  let mm = f.mm;
  if (out.j && !FX[f.id].second) {
    if (!mm) mm = { [f.s === true ? '' : (Object.keys(f.q || {}).find((k) => MOD_WAYS[f.q[k]?.[0]]?.old) ?? '')]: out.j };
    delete out.j;
  }
  if (mm && typeof mm === 'object') {
    const ok = Object.entries(mm).filter(([k, v]) => typeof v === 'string' && /^[a-z0-9]{1,8}$/.test(v) && (k === '' || FX[f.id].p.some((p) => p.k === k && canMod(p))));
    if (ok.length) out.mm = Object.fromEntries(ok);
  }
  if (f.cl === 1 || f.cl === 2) out.cl = f.cl;
  // apelido da caixa, e a moldura em volta: nome curto, título e cor
  if (typeof f.nk === 'string' && f.nk.trim()) out.nk = f.nk.trim().slice(0, 40);
  if (Array.isArray(f.fr) && /^[a-z0-9]{1,8}$/.test(f.fr[0])) out.fr = [f.fr[0], String(f.fr[1] ?? '').slice(0, 40), pct(f.fr[2], 3, 0)];
  if (cleanOff(f.id, f.z)) out.z = cleanOff(f.id, f.z);
  if (f.o === true) out.o = true;
  if (Array.isArray(f.xy) && f.xy.length === 2 && f.xy.every(Number.isFinite)) out.xy = f.xy.map((v) => Math.round(Math.min(9000, Math.max(-9000, v))));
  if (FX[f.id].path && cleanPath(f.pt)) out.pt = cleanPath(f.pt);
  if (FX[f.id].formula) out.tx = cleanFormula(f.tx);
  if (FX[f.id].data && cleanData(f.dt)) out.dt = cleanData(f.dt);
  if (FX[f.id].plates && cleanInks(f.ik)) out.ik = cleanInks(f.ik);
  if ((FX[f.id].lut || FX[f.id].data || FX[f.id].pic) && typeof f.lu === 'string' && /^photo:[0-9a-f]{20}$/.test(f.lu)) {
    out.lu = f.lu;
    out.ln = String(f.ln ?? '').slice(0, 40);
  }
  return out;
}
/** Este efeito se mexe sozinho, sem o Movimento ligado? */
export const selfMoving = (f) => f.on && (animated(f.a) || (FX[f.id].feed && f.v[paramIndex(f.id, 'self')] > 0) || (f.id === 'formula' && formulaTimed(f.tx)));
// efeitos que mudam o lugar das coisas: congelar segura, e a silhueta vai junto
export const isWarp = (f) => ['bend', 'break', 'repeat', 'cross'].includes(FX[f.id].g);
/** Os que têm um centro. */
export const hasCenter = (id) => id !== 'dither' && /uC\b|\bi?Q\(/.test(FX[id].glsl);
export function cleanStack(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((f) => f && Object.hasOwn(FX, f.id))
    .slice(0, MAX_STACK)
    .map((f) => ({
      id: f.id,
      on: f.on !== false,
      lock: f.lock === true,
      m: Number.isFinite(f.m) ? Math.min(100, Math.max(0, Math.round(f.m))) : 100,
      b: Number.isInteger(f.b) && f.b >= 0 && (f.b <= 6 || (f.b > 13 && f.b < 24)) ? f.b : 0,
      k: cleanMask(f.k, f.w),
      q: cleanMods(f.q, FX[f.id].p),
      w: Number.isInteger(f.w) && f.w >= 0 && f.w < WHERE.length ? f.w : 0,
      a: cleanTracks(f.a, FX[f.id].p.filter((p) => p.t === 'r' || p.t === 'n')),
      ...ownOf(f),
      // controle que não existia quando a peça foi guardada: o valor que não muda nada
      v: FX[f.id].p.map((p, i) => {
        const x = Array.isArray(f.v) ? f.v[i] : undefined;
        return Number.isFinite(x) ? Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step)) : (Array.isArray(f.v) && f.v.length ? (p.was ?? p.def) : p.def);
      }),
    }));
}

// valores sorteados dentro da faixa que costuma ficar boa
export function randomValues(id, rnd = Math.random) {
  return FX[id].p.map((p) => {
    if (p.t === 's') return p.pick ? p.pick[Math.floor(rnd() * p.pick.length)] : Math.floor(rnd() * p.opts.length);
    if (p.t === 't') return rnd() < 0.35 ? 1 : 0;
    if (p.t === 'd') return 1 + Math.floor(rnd() * 98);
    const x = p.lo + rnd() * (p.hi - p.lo);
    return Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step));
  });
}
