import { formDraw } from '../../core/shapeForm.js';
// fill e stroke são independentes (ver patternState.js) — cada um só entra
// no atributo se estiver ligado, e os dois podem estar juntos na MESMA tag
// (algo novo: antes "outline" era só stroke, nunca fill+stroke ao mesmo
// tempo). paintStrokeWidth (quando presente) é a espessura do TRAÇO
// desenhado em px ABSOLUTOS (já vem pronta de renderGridToSvg, escalada pela
// referência de tamanho do ícone — não pela célula), separada do strokeWidth
// "geométrico" que formas como cruz/anel/xis usam pra decidir a própria forma
// (espessura da barra/anel, essa sim proporcional à célula) — sem essa
// separação, o traço decorativo ficava mais grosso ou mais fino conforme a
// resolução da grade, em vez de sempre parecer do mesmo tamanho.
// O contorno é sempre a silhueta inteira, fechada, com a linha no meio da borda:
// dois lados encostados caem no mesmo lugar e viram uma linha só.
export const LINE_JOIN = 'stroke-linejoin="miter" stroke-miterlimit="1.5"'; // canto reto fica reto, ponta fina não espeta

function paintAttrs(size, color, style) {
  const fillOn = style?.fillEnabled ?? true;
  const strokeOn = style?.strokeEnabled ?? false;
  const parts = [fillOn ? `fill="${style?.gradientFillId ? `url(#${style.gradientFillId})` : color}"` : 'fill="none"'];
  if (strokeOn) {
    const strokeColor = style?.strokeColor ?? color;
    const sw =
      style?.paintStrokeWidth != null
        ? Math.max(0.5, style.paintStrokeWidth)
        : Math.max(1, size * (style?.strokeWidth ?? 0.22) * 0.4);
    parts.push(`stroke="${strokeColor}" stroke-width="${sw}" ${LINE_JOIN}`);
  }
  return parts.join(' ');
}

function square(size, color, style) {
  return `<rect x="0" y="0" width="${size}" height="${size}" ${paintAttrs(size, color, style)} />`;
}

const TRIANGLE_POINTS = {
  tl: (s) => `0,0 ${s},0 0,${s}`,
  tr: (s) => `${s},0 ${s},${s} 0,0`,
  br: (s) => `${s},${s} 0,${s} ${s},0`,
  bl: (s) => `0,${s} 0,0 ${s},${s}`,
};

function triangle(size, color, orientation = 'tl', style) {
  return `<polygon points="${TRIANGLE_POINTS[orientation](size)}" ${paintAttrs(size, color, style)} />`;
}

function diamond(size, color, style) {
  const p = size / 2;
  return `<path d="M ${p} 0 L ${size} ${p} L ${p} ${size} L 0 ${p} Z" ${paintAttrs(size, color, style)} />`;
}

const QUARTER_ARC = {
  tl: (s) => `M 0 0 L ${s} 0 A ${s} ${s} 0 0 1 0 ${s} Z`,
  tr: (s) => `M ${s} 0 L ${s} ${s} A ${s} ${s} 0 0 1 0 0 Z`,
  br: (s) => `M ${s} ${s} L 0 ${s} A ${s} ${s} 0 0 1 ${s} 0 Z`,
  bl: (s) => `M 0 ${s} L 0 0 A ${s} ${s} 0 0 1 ${s} ${s} Z`,
};

function quarterCircle(size, color, orientation = 'tl', style) {
  return `<path d="${QUARTER_ARC[orientation](size)}" ${paintAttrs(size, color, style)} />`;
}

// o arco e o canto de fora, num contorno só
function quarterCircleInverse(size, color, orientation = 'tl', style) {
  const far = { tl: [size, size], tr: [0, size], br: [0, 0], bl: [size, 0] }[orientation];
  const d = QUARTER_ARC[orientation](size).replace(/^M \S+ \S+ L (\S+ \S+) (A .+) Z$/, `M ${far.join(' ')} L $1 $2 Z`);
  return `<path d="${d}" ${paintAttrs(size, color, style)} />`;
}

function cross(size, color, style) {
  // +0.1 fixo por cima do controle compartilhado de espessura: a cruz sempre foi
  // desenhada mais grossa que um traço fino comum, e ficou fina "do nada" quando
  // passou a usar o mesmo strokeWidth sem esse reforço. 0.22 de fallback (não
  // 0.24) só por consistência com o resto do arquivo (paintAttrs, ring) —
  // na prática strokeWidth sempre vem preenchido de renderGridToSvg.
  const thickness = size * ((style?.strokeWidth ?? 0.22) + 0.1);
  const a = (size - thickness) / 2;
  const b = a + thickness;
  const S = size;
  return `<path d="M ${a} 0 H ${b} V ${a} H ${S} V ${b} H ${b} V ${S} H ${a} V ${b} H 0 V ${a} H ${a} Z" ${paintAttrs(size, color, style)} />`;
}

function ring(size, color, style) {
  const t = size * (style?.strokeWidth ?? 0.22);
  return `<path d="M0,0 H${size} V${size} H0 Z M${t},${t} H${size - t} V${size - t} H${t} Z" fill-rule="evenodd" ${paintAttrs(size, color, style)} />`;
}

function dot(size, color, style) {
  const c = size / 2;
  const r = size * 0.22;
  return `<circle cx="${c}" cy="${c}" r="${r}" ${paintAttrs(size, color, style)} />`;
}

function diagonalCross(size, color, style) {
  const c = size / 2;
  const thickness = size * (style?.strokeWidth ?? 0.2);
  // a ponta de cada barra encosta na borda da casa; as duas viram um contorno só
  const bar = size * Math.SQRT2 - thickness;
  const h = [bar / 2, thickness / 2];
  // cantos de verdade do retângulo girado 45°
  const at = (x, y, t) => [c + x * Math.cos(t) - y * Math.sin(t), c + x * Math.sin(t) + y * Math.cos(t)];
  const pts = [0, 1, 2, 3].flatMap((i) => {
    const t = Math.PI / 4 + (i * Math.PI) / 2;
    return [at(h[1], -h[1], t), at(h[0], -h[1], t), at(h[0], h[1], t)];
  });
  return `<polygon points="${pts.map((p) => p.map((v) => Math.round(v * 1e4) / 1e4).join(',')).join(' ')}" ${paintAttrs(size, color, style)} />`;
}

// círculo cheio, tocando as 4 bordas da célula (igual ao quadrado, só que
// redondo) — não confundir com "Ponto" (dot), que é um círculo pequeno
// flutuando no meio, nem com "Círculo" (circle), que é um quadrado com um
// buraco circular vazado.
function disc(size, color, style) {
  const c = size / 2;
  return `<circle cx="${c}" cy="${c}" r="${c}" ${paintAttrs(size, color, style)} />`;
}

function bowtie(size, color, style) {
  const c = size / 2;
  const attrs = paintAttrs(size, color, style);
  return (
    `<polygon points="0,0 ${size},0 ${c},${c}" ${attrs} />` +
    `<polygon points="0,${size} ${size},${size} ${c},${c}" ${attrs} />`
  );
}

function lens(size, color, style) {
  // pontas exatamente nos cantos (não mais com respiro de 10%) — igual às outras
  // formas, que encostam na borda da célula em vez de flutuar por dentro.
  const p1 = [0, 0];
  const p2 = [size, size];
  const r = size * 0.95;
  return `<path d="M ${p1[0]} ${p1[1]} A ${r} ${r} 0 0 1 ${p2[0]} ${p2[1]} A ${r} ${r} 0 0 1 ${p1[0]} ${p1[1]} Z" ${paintAttrs(size, color, style)} />`;
}

function cornerNotch(size, color, orientation = 'tl', style) {
  const [s, h] = [size, size * 0.5];
  const pts = { tl: [h, 0, s, 0, s, s, 0, s, 0, h], tr: [s, h, s, s, 0, s, 0, 0, h, 0], br: [h, s, 0, s, 0, 0, s, 0, s, h], bl: [0, h, 0, 0, s, 0, s, s, h, s] }[orientation];
  return `<path d="M ${pts[0]} ${pts[1]}${[1, 2, 3, 4].map((i) => ` L ${pts[i * 2]} ${pts[i * 2 + 1]}`).join('')} Z" ${paintAttrs(size, color, style)} />`;
}

// estrela de 4 pontas com "cintura" côncava perto do centro — o clássico
// brilho/sparkle. Cintura mais fechada (k menor) deixa o preenchimento maior
// perto do centro, sem perder as pontas que já tocam as 4 bordas.
function sparkle(size, color, style) {
  const c = size / 2;
  const k = size * 0.11;
  const d = `M ${c} 0 C ${c + k} ${c - k} ${c + k} ${c - k} ${size} ${c} C ${c + k} ${c + k} ${c + k} ${c + k} ${c} ${size} C ${c - k} ${c + k} ${c - k} ${c + k} 0 ${c} C ${c - k} ${c - k} ${c - k} ${c - k} ${c} 0 Z`;
  return `<path d="${d}" ${paintAttrs(size, color, style)} />`;
}

// quadrado cheio com um losango vazado (girado 45°) no meio — efeito de
// prisma/gema, com fill-rule evenodd criando o "buraco" que deixa o fundo
// aparecer em forma de losango. O losango vai ponta a ponta até o meio de
// cada borda do quadrado (metade do tamanho da célula, não menor).
function prism(size, color, style) {
  const c = size / 2;
  const half = c;
  const outer = `M 0 0 L ${size} 0 L ${size} ${size} L 0 ${size} Z`;
  const inner = `M ${c} ${c - half} L ${c + half} ${c} L ${c} ${c + half} L ${c - half} ${c} Z`;
  return `<path d="${outer} ${inner}" fill-rule="evenodd" ${paintAttrs(size, color, style)} />`;
}

// estrela pontuda de várias pontas (raio externo/interno alternado) — efeito
// de explosão/estouro tipo quadrinho. Menos pontas e um raio interno maior
// deixam o desenho mais "gordo", preenchendo a célula em vez de parecer uma
// estrelinha fina flutuando no meio de um quadrado vazio.
function burst(size, color, style) {
  const c = size / 2;
  const outerR = size * 0.5;
  const innerR = size * 0.34;
  const points = 8;
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    pts.push(`${c + r * Math.cos(angle)},${c + r * Math.sin(angle)}`);
  }
  return `<polygon points="${pts.join(' ')}" ${paintAttrs(size, color, style)} />`;
}

// pontos exatos do asterisco de referência (recorte de tela do usuário),
// digitalizados de um viewBox 86x86 — 4 pontas na diagonal + 4 "forquilhas"
// de 2 pontas cada nas bordas (topo/base/esquerda/direita), com reentrâncias
// côncavas puxando pro centro entre cada ponta. Escalado proporcionalmente
// pra qualquer tamanho de célula, sem tentar recriar a fórmula à mão.
const ASTERISK_VIEWBOX = 86;
const ASTERISK_POINTS = [
  [12.5, 9.72827],
  [35, 38.7283],
  [0.5, 34.7283],
  [0.5, 52.2283],
  [35, 46.7283],
  [12.5, 76.2283],
  [27.5, 84.7283],
  [41.5, 51.2283],
  [57.5, 84.7283],
  [72, 76.2283],
  [48, 46.7283],
  [85, 52.2283],
  [85, 34.7283],
  [48, 38.7283],
  [72, 9.72827],
  [57.5, 0.728271],
  [42.5, 34.7283],
  [27.5, 0.728271],
];

function asterisk(size, color, style) {
  const k = size / ASTERISK_VIEWBOX;
  const points = ASTERISK_POINTS.map(([x, y]) => `${x * k},${y * k}`).join(' ');
  return `<polygon points="${points}" ${paintAttrs(size, color, style)} />`;
}

// ampulheta: dois semicírculos — um com a borda plana em cima (bojando pra
// baixo) e outro com a borda plana embaixo (bojando pra cima) — cada um tem
// raio igual à metade da célula, então o bojo de cada um alcança exatamente
// o ponto central, onde os dois se encontram.
function hourglass(size, color, style) {
  const c = size / 2;
  const attrs = paintAttrs(size, color, style);
  const top = `M 0 0 L ${size} 0 A ${c} ${c} 0 0 1 0 0 Z`;
  const bottom = `M ${size} ${size} L 0 ${size} A ${c} ${c} 0 0 1 ${size} ${size} Z`;
  return `<path d="${top} ${bottom}" ${attrs} />`;
}

// dois picos: dois triângulos lado a lado, cada um ocupando metade da
// largura, base na parte de baixo e ponta esticando até a borda de cima.
function twinPeaks(size, color, style) {
  const c = size / 2;
  const attrs = paintAttrs(size, color, style);
  const left = `M 0 ${size} L ${c / 2} 0 L ${c} ${size} Z`;
  const right = `M ${c} ${size} L ${c + c / 2} 0 L ${size} ${size} Z`;
  return `<path d="${left} ${right}" ${attrs} />`;
}

// quadrado cheio com um círculo vazado no meio (fill-rule evenodd) — deixa o
// fundo aparecer em forma de círculo, com os 4 cantos do quadrado sobrando
// (diferente do "Ponto", que é só um círculo cheio pequeno).
function circle(size, color, style) {
  const c = size / 2;
  const outer = `M 0 0 L ${size} 0 L ${size} ${size} L 0 ${size} Z`;
  const inner = `M ${size} ${c} A ${c} ${c} 0 0 0 0 ${c} A ${c} ${c} 0 0 0 ${size} ${c} Z`;
  return `<path d="${outer} ${inner}" fill-rule="evenodd" ${paintAttrs(size, color, style)} />`;
}

// agrupado por parentesco visual (não ordem alfabética/de criação): formas
// básicas → família de canto cortado (reto/arco/arco invertido) → família de
// "moldura vazada" (círculo/prisma/anel, todas quadrado-cheio-com-buraco) →
// família de marca/acento pequeno (asterisco/estouro/brilho/ponto/cruz/xis/
// gravata) → o resto.
export const SHAPES = {
  square: { label: 'Quadrado', oriented: false, draw: (size, color, o, style) => square(size, color, style) },
  disc: {
    label: 'Disco',
    oriented: false,
    draw: (size, color, o, style) => disc(size, color, style),
  },
  triangle: { label: 'Triângulo', oriented: true, draw: (size, color, o, style) => triangle(size, color, o, style) },
  diamond: { label: 'Losango', oriented: false, draw: (size, color, o, style) => diamond(size, color, style) },

  cornerNotch: {
    label: 'Canto cortado',
    oriented: true,
    draw: (size, color, o, style) => cornerNotch(size, color, o, style),
  },
  quarterCircle: {
    label: 'Arco',
    oriented: true,
    draw: (size, color, o, style) => quarterCircle(size, color, o, style),
  },
  quarterCircleInverse: {
    label: 'Arco invertido',
    oriented: true,
    draw: (size, color, o, style) => quarterCircleInverse(size, color, o, style),
  },

  circle: { label: 'Círculo', oriented: false, draw: (size, color, o, style) => circle(size, color, style) },
  prism: { label: 'Prisma', oriented: false, draw: (size, color, o, style) => prism(size, color, style) },
  ring: { label: 'Anel', oriented: false, draw: (size, color, o, style) => ring(size, color, style) },

  asterisk: { label: 'Asterisco', oriented: false, draw: (size, color, o, style) => asterisk(size, color, style) },
  burst: { label: 'Estouro', oriented: false, draw: (size, color, o, style) => burst(size, color, style) },
  sparkle: { label: 'Brilho', oriented: false, draw: (size, color, o, style) => sparkle(size, color, style) },
  dot: { label: 'Ponto', oriented: false, draw: (size, color, o, style) => dot(size, color, style) },
  cross: { label: 'Cruz', oriented: false, draw: (size, color, o, style) => cross(size, color, style) },
  diagonalCross: {
    label: 'Xis',
    oriented: false,
    draw: (size, color, o, style) => diagonalCross(size, color, style),
  },
  bowtie: { label: 'Gravata', oriented: false, draw: (size, color, o, style) => bowtie(size, color, style) },

  lens: { label: 'Lente', oriented: false, draw: (size, color, o, style) => lens(size, color, style) },
  hourglass: {
    label: 'Ampulheta',
    oriented: false,
    draw: (size, color, o, style) => hourglass(size, color, style),
  },
  twinPeaks: {
    label: 'Dois picos',
    oriented: false,
    draw: (size, color, o, style) => twinPeaks(size, color, style),
  },
  // estas nascem dos ajustes de forma: listra, degrau, retícula…
  stripes: { label: 'Listras', oriented: true, isGroup: true, formed: true, draw: formDraw('stripes') },
  stairs: { label: 'Escada', oriented: true, isGroup: true, formed: true, draw: formDraw('stairs') },
  checker: { label: 'Xadrezinho', oriented: false, isGroup: true, formed: true, draw: formDraw('checker') },
  halftone: { label: 'Retícula', oriented: true, isGroup: true, formed: true, draw: formDraw('halftone') },
  terrazzo: { label: 'Granilite', oriented: true, isGroup: true, formed: true, draw: formDraw('terrazzo') },
  waves: { label: 'Ondas', oriented: true, isGroup: true, formed: true, draw: formDraw('waves') },
  arch: { label: 'Portal', oriented: true, isGroup: true, formed: true, draw: formDraw('arch') },
  leafs: { label: 'Broto', oriented: true, isGroup: true, formed: true, draw: formDraw('leafs') },
  drop: { label: 'Gota', oriented: true, isGroup: true, formed: true, draw: formDraw('drop') },
  clover: { label: 'Trevo', isGroup: true, formed: true, draw: formDraw('clover') },
  moon: { label: 'Lua', oriented: true, isGroup: true, formed: true, draw: formDraw('moon') },
  pills: { label: 'Pílulas', oriented: true, isGroup: true, formed: true, draw: formDraw('pills') },
  scales: { label: 'Escamas', oriented: true, isGroup: true, formed: true, draw: formDraw('scales') },
  zigzag: { label: 'Ziguezague', oriented: true, isGroup: true, formed: true, draw: formDraw('zigzag') },
};

export const SHAPE_KEYS = Object.keys(SHAPES);
