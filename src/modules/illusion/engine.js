// Motor da aba Ilusão: um shader só (WebGL2), uma função por figura.
// Cada figura é uma conta sobre a posição do pixel e o tempo; a cor sai de
// uma sequência da paleta do tema (ver sequence.js). Bordas suavizadas por
// amostragem: TxT amostras por pixel (2x2 na tela, 4x4 no PNG).
//
// Formas do Kata (padrão): cada figura vira uma grade de ladrilhos do
// Azulejo nas coordenadas dela (anéis do túnel, braços da espiral...). Cada
// ladrilho = fundo + uma forma do tema numa rotação sorteada, igual ao
// Azulejo. As formas vêm de uma imagem (atlas.js). Desligado: listras lisas.
import { drawWhole } from '../../core/bigCanvas.js';
import { steadyRecorder } from '../../core/film.js';
import { buildSequence, driftRoles, themeColors } from './sequence.js';
import { atlasKeys, buildAtlas } from './atlas.js';
import { formsKey } from '../../core/shapeForm.js';
// tamanho de cada forma na imagem: grande, pra curva seguir lisa bem de perto
const ATLAS_PX = globalThis.matchMedia?.('(max-width: 768px)').matches ? 256 : 512;
import { createFinish } from '../../core/finish.js';
import { sizeFor } from '../../core/exportSize.js';
import { buildMaze, mazeDims, MAZE_PERIOD } from './maze.js';

export const KINDS = ['tunnel', 'spiral', 'wave', 'squares', 'bulge', 'shimmer', 'drift', 'swell', 'infinite', 'kaleido', 'moire', 'pulse', 'swirl', 'droste', 'cubes', 'cafe', 'disk', 'bend', 'stereo', 'truchet', 'magnet', 'fraser', 'stairs', 'avesso', 'maze', 'bloom', 'well', 'fans', 'weave', 'floor', 'burst'];
const MAX_SEQ = 8;

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform int uKind;
uniform vec2 uCenter;
uniform float uDensity;
uniform float uTwist;
uniform int uWave;
uniform int uChecker;
uniform int uRepeat;
uniform int uTaps;
uniform vec3 uSeq[${MAX_SEQ}];
uniform int uSeqN;
uniform vec3 uMean;
uniform vec3 uInk;
uniform vec3 uLight;
uniform vec3 uDriftBg;
uniform vec3 uDriftBody;
uniform sampler2D uAtlas;
uniform int uShapeN;
uniform int uShapes;
uniform float uSeed;
uniform int uMode;      // 0 duas cores, 1 com preto, 2 só cores
uniform vec3 uCols[4];  // as cores do tema sem a tinta
uniform int uColN;
uniform float uColOff;   // por qual cor a sequência começa
uniform float uShapeSize; // tamanho da forma dentro da casa (0.4 a 1)
uniform int uRhythm;     // 0 uma forma por linha, 1 alternando, 2 uma só
uniform int uShapeTurn;  // 1 = as formas giram de casa em casa
uniform int uInvert;     // 1 = troca forma e fundo
uniform float uInfK;     // Infinito: casas por lado
uniform float uInfR;     // Infinito: quanto cada quadrado é maior que o de dentro
uniform float uInfTurn;  // Infinito: giro de um nível pro outro (radianos)
uniform vec2 uLook;      // pra onde o mouse olha (-1 a 1)
uniform float uTilt;     // quanto a imagem inclina com o olhar
uniform float uDepth;    // quanto o fundo anda mais que a frente
uniform float uArms;     // Dentro de si: quantas voltas até repetir
uniform int uFlip;       // Cubos: 0 parados, 1 onda, 2 todos juntos, 3 xadrez
uniform float uMortar;   // Linhas tortas: espessura da junta
uniform vec3 uMid;       // a cor do tema mais perto do meio entre clara e escura
uniform float uTrail;    // rastro: quanto os momentos anteriores ficam
uniform float uDiskC;    // Disco: centro do círculo de cada lado
uniform float uDiskR;    // Disco: raio desse círculo
uniform float uDiskS;    // Disco: meio lado do quadrado do meio (no modelo de Klein)
uniform int uHidden;     // 3D escondido: qual forma
uniform float uDiskP;    // Disco: lados de cada casa (3, 4 ou 6)
uniform int uTrailMode;  // rastro: 0 no tempo, 1 em zoom, 2 girando
uniform float uSliceN;   // Fatias: quantas (0 = desligado)
uniform float uSliceAmt; // Fatias: quanto o tempo muda de uma pra outra
uniform int uSliceMix;   // Fatias: 0 em degrau, 1 bagunçadas
uniform float uMis;      // Desalinhar: quanto as duas impressões se afastam
uniform float uZoom;     // escala da imagem inteira (1 = normal)
uniform int uAvFlip;     // Avesso: 0 parados, 1 anéis, 2 faixas, 3 manchas, 4 mouse, 5 alternados
uniform float uAvFreq;   // Avesso: quanto a onda quebra (0 a 1)
uniform int uAvSplit;    // Avesso: níveis de cubos menores
uniform int uAvFaces;    // Avesso: 1 = formas nas três faces
uniform int uAvColor;    // Avesso: cor dos lados 0 por fileira, 1 por cubo, 2 uma só
uniform float uAvEdge;   // Avesso: aresta escura (0 a 1)
uniform vec2 uPtr;       // mouse no espaço da figura
uniform sampler2D uPaint; // pincel: onde a pessoa pintou (vermelho = pintado)
uniform int uPaintOp;    // 0 nada, 1 trocar cores, 2 fundo, 3 inverter
uniform float uWarp;     // Ondular: ondas que passam pela figura inteira
uniform sampler2D uText; // texto do pôster (vermelho = letra)
uniform int uTextOp;     // 0 nada, 1 por cima, 2 só dentro, 3 recortado, 4 inverte
uniform vec3 uTextCol;
uniform float uCutK;     // Recorte: qual forma (-1 = sem recorte)
uniform float uCutS;     // Recorte: tamanho (fração do lado menor)
uniform int uCutInv;     // Recorte: 1 = a figura fica fora da forma
uniform float uMargin;   // Margem: fração do lado menor
uniform float uGridN;    // Grade: casas por lado (0 = sem)
uniform float uSteps;    // Escada: degraus no lado comprido
uniform vec3 uStairBox;  // Escada: centro na tela e tamanho (feitos no JS)
uniform highp usampler2D uMz;  // Labirinto: as casas (ver maze.js)
uniform highp sampler2D uMzP;  // Labirinto: os pontos do caminho
uniform int uMzK;        // Labirinto: 0 quadrado, 1 redondo, 2 hexágono
uniform vec4 uMzBox;     // Labirinto: casas (ou anéis) e tamanho da casa
uniform float uMzW;      // Labirinto: espessura da parede (fração da casa)
uniform float uMzL;      // Labirinto: comprimento do caminho, em casas (0 = escondido)
uniform vec3 uMzC[5];    // Labirinto: corredor A, corredor B, parede A, parede B, rastro
uniform vec3 uMzS;       // Labirinto: a forma em cima do rastro
uniform vec3 uMzV[4];    // Labirinto: cores das ondas
uniform float uMzVN;     // Labirinto: quantas (0 = corredor liso)
uniform int uPost;       // 0 = só a figura (moldura, pincel e texto vêm depois, na mistura)
out vec4 outColor;
const float PI = 3.14159265;
const float TAU = 6.28318531;
float ps; // tamanho de um pixel em unidades da figura
float tm; // o tempo deste desenho (o rastro desenha momentos anteriores)
vec2 pxAt;  // onde (em pixels) está a amostra que o shade desenha agora
vec2 pxDir; // sentido da figura na tela (-1 nos pedaços espelhados do Repetir)

vec3 seq(float i) {
  int k = int(mod(i + uColOff, float(uSeqN)));
  return uSeq[k];
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float tri(float x) { return abs(fract(x) - 0.5) * 4.0 - 1.0; }
float cheb(vec2 v) { return max(abs(v.x), abs(v.y)); }
float hash(vec2 p) {
  p = mod(p, 997.0);
  return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.13) * 43758.5453);
}

// quanto a casa anda por pixel na tela: J.xy pra direita, J.zw pra cima. Zero
// = estica igual pros dois lados, e aí basta o f. jp: o mesmo, do Ondular
vec4 J;
vec4 jp;
const float ATLAS = ${ATLAS_PX}.0;
float shapeAt(vec2 cell, vec2 c, vec2 dx, vec2 dy) {
  return textureGrad(uAtlas, (cell + clamp(c, 0.004, 0.996)) * 0.25, dx * 0.25, dy * 0.25).a;
}
// a partir do centro: dr é o que a casa anda pra fora, dt em volta
void polar(vec2 p, vec2 dr, vec2 dt) {
  vec2 u = normalize(p + vec2(1e-9, 0.0)) * ps;
  J = vec4(dr * u.x - dt * u.y, dr * u.y + dt * u.x);
}

// máscara da forma do ladrilho: l em [0,1], id do ladrilho, f = tamanho do
// pixel em ladrilhos (pra escolher a nitidez da imagem das formas)
float maskK(vec2 l, float k, float rq, float f) {
  vec2 c = (l - 0.5) / uShapeSize;
  if (cheb(c) > 0.5) return 0.0;
  vec2 jx = J.xy * jp.x + J.zw * jp.y;
  vec2 jy = J.xy * jp.z + J.zw * jp.w;
  if (rq == 1.0) { c = vec2(-c.y, c.x); jx = vec2(-jx.y, jx.x); jy = vec2(-jy.y, jy.x); }
  else if (rq == 2.0) c = -c;
  else if (rq == 3.0) { c = vec2(c.y, -c.x); jx = vec2(jx.y, -jx.x); jy = vec2(jy.y, -jy.x); }
  c = clamp(c + 0.5, 0.004, 0.996);
  vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
  if (dot(J, J) > 0.0) {
    // a casa estica mais pra um lado que pro outro: a borda segue a curva da
    // distorção. n é pra onde a borda aponta; w, quanto da casa cabe num
    // pixel andando pra lá; W, a largura da rampa que a imagem devolve
    jx /= uShapeSize;
    jy /= uShapeSize;
    float a = shapeAt(cell, c, jx, jy);
    if (a > 0.002 && a < 0.998) {
      float W = max(1.0 / ATLAS, max(length(jx), length(jy)));
      vec2 e = vec2(W * 0.5, 0.0);
      vec2 n = vec2(shapeAt(cell, c + e.xy, jx, jy) - shapeAt(cell, c - e.xy, jx, jy), shapeAt(cell, c + e.yx, jx, jy) - shapeAt(cell, c - e.yx, jx, jy));
      n /= max(length(n), 1e-4);
      float w = length(vec2(dot(n, jx), dot(n, jy)));
      a = clamp((a - 0.5) * W / max(w, W * 0.04) + 0.5, 0.0, 1.0);
    }
    return a;
  }
  float g = f * 0.25;
  float a = textureGrad(uAtlas, (cell + c) * 0.25, vec2(g, 0.0), vec2(0.0, g)).a;
  // casa maior que a imagem da forma: a borda viraria uma rampa borrada;
  // aperta pra ~1 pixel (igual a antes quando não está ampliada)
  float tpp = f * ATLAS / uShapeSize; // forma menor que a casa: mais texels por pixel
  if (tpp < 1.0) a = clamp((a - 0.5) / max(tpp, 0.04) + 0.5, 0.0, 1.0);
  return a;
}
float maskAt(vec2 l, vec2 id, float f) {
  if (uShapeN < 1) return 0.0;
  // uma forma por anel/linha e a rotação em ordem (como um padrão do
  // Azulejo): a ilusão precisa de ritmo, sorteio em cada casa vira ruído
  float N = float(uShapeN);
  float k = uRhythm == 1 ? mod(id.x + id.y, N) : floor(hash(vec2(3.0, uRhythm == 2 ? 0.0 : id.y)) * N);
  return maskK(l, k, uShapeTurn == 1 ? mod(id.x + id.y, 4.0) : 0.0, f);
}

// um ladrilho do Azulejo nas coordenadas g. wrap > 0: a coordenada x dá a
// volta (ângulo), então o id também. Ladrilho menor que o pixel vira a cor
// média do tema em vez de chiado.
vec3 col(float i) {
  int k = int(mod(i + uColOff, float(uColN)));
  return uCols[k];
}
// cores de um ladrilho: fundo e forma
//   duas cores: clara e tinta, trocando em xadrez
//   com preto:  cada anel/linha numa cor do tema, alternando com a tinta
//   só cores:   as cores do tema em xadrez, sem tinta
void tileColors(vec2 id, out vec3 bg, out vec3 fg) {
  float par = mod(id.x + id.y + uColOff, 2.0);
  if (uMode == 0) { bg = par < 0.5 ? uLight : uInk; fg = par < 0.5 ? uInk : uLight; }
  else if (uMode == 1) { vec3 r = col(id.y); bg = par < 0.5 ? uInk : r; fg = par < 0.5 ? r : uInk; }
  else { bg = col(id.x + id.y); fg = col(id.x + id.y + 1.0); }
  if (uInvert == 1) { vec3 t = bg; bg = fg; fg = t; }
}
vec3 tileAt(vec2 g, float wrap, float f) {
  vec2 id = floor(g);
  if (wrap > 0.0) id.x = mod(id.x, wrap);
  vec3 bg, fg;
  tileColors(id, bg, fg);
  vec3 c = bg;
  if (uShapes == 1) c = mix(bg, fg, maskAt(fract(g), id, f));
  return mix(c, uMean, smoothstep(0.3, 0.9, f));
}

// Túnel: anéis que vêm na sua direção
// quantas fatias numa volta: tem que fechar certo no ângulo onde a volta
// emenda (à esquerda do centro). Liso: múltiplo do número de cores da
// sequência. Ladrilhos: par (xadrez) e, só com cores, múltiplo delas também
float snapSeq(float n) {
  float N = float(uSeqN);
  return N * max(2.0, floor(n / N + 0.5));
}
float snapTile(float n) {
  float q = uMode == 2 ? (mod(float(uColN), 2.0) == 0.0 ? float(uColN) : 2.0 * float(uColN)) : 2.0;
  return q * max(2.0, floor(n / q + 0.5));
}

vec3 tunnel(vec2 p) {
  float r = length(p);
  if (r < ps * 1.5) return uInk;
  float a = atan(p.y, p.x);
  float n = snapTile(max(8.0, 2.0 * floor(uDensity * 0.5)));
  if (uShapes == 1) {
    vec2 g = vec2(a / TAU * n, -log(r) * n / TAU + tm * 0.6);
    g.x += g.y * uTwist * 0.5;
    float nr = n / (TAU * r);
    polar(p, vec2(-uTwist * 0.5, -1.0) * nr, vec2(nr, 0.0));
    return tileAt(g, n, ps * n / (TAU * r));
  }
  float z = 0.32 / r;
  float ring = z * uDensity * 0.35 + tm;
  float idx = floor(ring);
  if (uChecker == 1) {
    float m = max(4.0, 2.0 * floor(uDensity * 0.375)); // par: senão o xadrez quebra onde o ângulo fecha
    idx += floor(a / TAU * m + uTwist * z * 0.6);
    return idx - 2.0 * floor(idx * 0.5) < 0.5 ? seq(floor(ring * 0.5) * 2.0) : seq(floor(ring * 0.5) * 2.0 + 1.0);
  }
  return seq(idx);
}

// Espiral: braços que giram pra dentro (espiral logarítmica)
vec3 spiral(vec2 p) {
  float r = max(length(p), 1e-20);
  float a = atan(p.y, p.x);
  float n = snapSeq(max(4.0, floor(uDensity * 0.75)));
  if (uShapes == 1) {
    float m = snapTile(max(6.0, floor(uDensity * 0.5)));
    vec2 L = vec2(a / TAU * m, log(r) * m / TAU);
    vec2 g = vec2(L.x + L.y * (0.15 + uTwist * 0.8) - tm * 0.5, L.y - tm * 0.3);
    float mr = m / (TAU * r);
    polar(p, vec2(0.15 + uTwist * 0.8, 1.0) * mr, vec2(mr, 0.0));
    return tileAt(g, m, ps * m / (TAU * r));
  }
  float ph = a / TAU * n + log(r) * uTwist * 3.5 - tm;
  return seq(floor(ph));
}

// Onda: raios que ondulam (curva ou ziguezague)
vec3 wave(vec2 p) {
  // piso de meio pixel (não um número fixo): com zoom alto um piso fixo
  // virava um disco liso crescendo no meio
  float r = max(length(p), ps * 0.5);
  float a = atan(p.y, p.x);
  float n = snapSeq(max(6.0, floor(uDensity)));
  float x = log(r) * (1.5 + uTwist * 3.0) - tm * 0.5;
  float w = uWave == 1 ? tri(x) : sin(x * TAU);
  if (uShapes == 1) {
    // menos casas e onda mais curta: com forma em cada casa, mais que isso vira chiado
    float m = snapTile(2.0 * max(4.0, floor(uDensity * 0.3)));
    vec2 g = vec2(a / TAU * m + w * 0.14, log(r) * m / TAU - tm * 0.25);
    float mr = m / (TAU * r);
    float dw = uWave == 1 ? (fract(x) < 0.5 ? -4.0 : 4.0) : cos(x * TAU) * TAU;
    polar(p, vec2(dw * 0.14 * (1.5 + uTwist * 3.0) / r, mr), vec2(mr, 0.0));
    return tileAt(g, m, ps * m / (TAU * r));
  }
  float ph = a / TAU * n + w * 0.45;
  return seq(floor(ph));
}

// Quadrados: quadrados um dentro do outro, cada um mais torto
vec3 squares(vec2 p) {
  float r = max(length(p), ps * 0.5);
  vec2 q = rot(uTwist * log(r) * 0.75) * p;
  float d = max(cheb(q), ps * 0.5);
  if (uShapes == 1) {
    float m = 4.0 * max(2.0, floor(uDensity / 5.0));
    float a2 = atan(q.y, q.x);
    vec2 g = vec2(a2 / TAU * m, log(d) * m / TAU - tm * 0.6);
    return tileAt(g, m, ps * m / (TAU * d));
  }
  float ph = log(d) * uDensity * 0.45 - tm;
  return seq(floor(ph));
}

// Bolha: fundo reto atrás, uma esfera girando na frente
vec3 bulge(vec2 q, vec2 p) {
  float k = uShapes == 1 ? uDensity * 0.22 : uDensity * 0.5;
  float R = 0.66;
  float d2 = dot(p, p);
  if (d2 < R * R) {
    float rr = sqrt(R * R - p.y * p.y);
    float lon = asin(clamp(p.x / rr, -1.0, 1.0));
    if (uShapes == 1) {
      float lat = asin(clamp(p.y / R, -1.0, 1.0));
      float cz = sqrt(max(1.0 - d2 / (R * R), 0.02));
      float rz = sqrt(max(rr * rr - p.x * p.x, 0.0004));
      J = vec4(R * k / rz, 0.0, R * k * p.x * p.y / (rr * rr * rz), R * k / rr) * ps;
      return tileAt(vec2(lon * R * k + tm * 0.6, lat * R * k), 0.0, ps * k / cz);
    }
    return seq(floor(lon * R * k + tm));
  }
  J = vec4(0.0);
  if (uShapes == 1) return tileAt(q * k + vec2(0.5, 0.0), 0.0, ps * k);
  return seq(floor(q.x * k));
}

// Tremor: tijolinhos deitados no fundo, em pé dentro do círculo
vec3 shimmer(vec2 q, vec2 p) {
  float k = uDensity * 0.25;
  vec2 off = vec2(cos(tm * 0.9), sin(tm * 0.9)) * 0.035;
  bool inside = length(p - off) < 0.55;
  vec2 g = inside ? vec2(q.y * k, q.x * k * 4.0) : vec2(q.x * k + tm * 0.04, q.y * k * 4.0);
  // casas maiores (as finas viravam chiado), mas ainda deitadas 2:1: é a
  // diferença de direção dentro/fora que faz o disco tremer
  J = (inside ? vec4(0.0, 1.0, 0.5, 0.0) : vec4(0.5, 0.0, 0.0, 1.0)) * ps * k;
  if (uShapes == 1) return tileAt(vec2(g.x * 0.5, g.y * 0.25), 0.0, ps * k);
  float idx = floor(g.x) + floor(g.y);
  return idx - 2.0 * floor(idx * 0.5) < 0.5 ? seq(0.0) : seq(1.0);
}

// Deriva: anéis de formas com borda clara de um lado e escura do outro.
// Parado, parece que os anéis giram; em movimento, giram devagar de verdade.
bool inShape(vec2 v, bool diamond) {
  return diamond ? abs(v.x) + abs(v.y) < 0.34 : length(v) < 0.28;
}
vec3 drift(vec2 p) {
  float r = max(length(p), ps * 0.5);
  float a = atan(p.y, p.x);
  float m = max(8.0, floor(uDensity * 0.6));
  float v = log(r) * m / TAU;
  float ring = floor(v);
  float dir = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0;
  float u = a / TAU * m + tm * 0.15 * dir + ring * 0.5;
  vec2 l = vec2(fract(u), fract(v)) - 0.5;
  float s = 0.075 * dir;
  if (uShapes == 1) {
    // a forma do Kata encolhida no meio da casa, bordas deslocadas
    vec2 id = vec2(mod(floor(u), m), ring);
    float f = ps * m / (TAU * r) / 0.62;
    float body = maskAt(l / 0.62 + 0.5, id, f);
    float dark = maskAt((l + vec2(s, 0.0)) / 0.62 + 0.5, id, f);
    float light = maskAt((l - vec2(s, 0.0)) / 0.62 + 0.5, id, f);
    vec3 c = uDriftBg;
    c = mix(c, uLight, light * step(cheb(l - vec2(s, 0.0)), 0.31));
    c = mix(c, uInk, dark * step(cheb(l + vec2(s, 0.0)), 0.31));
    c = mix(c, uDriftBody, body * step(cheb(l), 0.31));
    return mix(c, uMean, smoothstep(0.3, 0.9, f));
  }
  bool diamond = mod(ring, 3.0) > 1.5;
  if (inShape(l, diamond)) return uDriftBody;
  if (inShape(l + vec2(s, 0.0), diamond)) return uInk;
  if (inShape(l - vec2(s, 0.0), diamond)) return uLight;
  return uDriftBg;
}

// Inchaço: uma lente passeando por cima da grade, estufando os ladrilhos
vec3 swell(vec2 p) {
  float k = uDensity * 0.2;
  vec2 c = 0.42 * vec2(sin(tm * 0.35), cos(tm * 0.27));
  vec2 v = p - c;
  float R = 0.8;
  float x = length(v) / R;
  float m = x < 1.0 ? mix(0.38, 1.0, x * x) : 1.0;
  vec2 g = (c + v * m) * k + 0.5;
  // no meio da lente a casa cresce por igual; perto da borda, só em volta
  vec2 u = normalize(v + vec2(1e-9, 0.0));
  float dm = x < 1.0 ? m + 1.24 * x * x : 1.0;
  J = vec4(m + (dm - m) * u.x * u.x, (dm - m) * u.x * u.y, (dm - m) * u.x * u.y, m + (dm - m) * u.y * u.y) * ps * k;
  return tileAt(g, 0.0, ps * k * max(m, dm));
}

// Infinito: zoom sem fim. Cada nível é o de fora, uInfR vezes menor e
// girado uInfTurn. O ponto fica no menor quadrado (girado) que o contém.
vec3 infinite(vec2 p) {
  float lr = log(uInfR);
  float f = fract(tm * 0.35);
  float k = uInfK;
  if (uInfR < 1.9) k = 2.0 * ceil(k / 2.0); // 1,5 × casas tem que dar inteiro
  float r = max(length(p), ps * 0.5);
  float L0 = floor(log(r / 1.4143) / lr + f) - 1.0;
  float L = L0;
  vec2 q = p;
  for (int i = 0; i < 6; i++) {
    L = L0 + float(i);
    q = rot(-(L - f) * uInfTurn) * p;
    if (cheb(q) < exp((L + 1.0 - f) * lr)) break;
  }
  float s = exp((f - L) * lr);
  vec2 g = q * s * k;
  return tileAt(g, 0.0, ps * s * k);
}

// Dentro de si: o Infinito enrolado nele mesmo (como uma gravura que se
// contém): dar uma volta no centro leva pro nível de dentro. Vale porque o
// Infinito se repete quando cresce uInfR e gira uInfTurn.
vec3 droste(vec2 p) {
  float r = max(length(p), ps * 0.5);
  float lr = log(uInfR);
  vec2 c = vec2(1.0 - uArms * uInfTurn / TAU, uArms * lr / TAU);
  vec2 w = vec2(log(r), atan(p.y, p.x));
  vec2 w2 = vec2(w.x * c.x - w.y * c.y, w.x * c.y + w.y * c.x);
  vec2 p2 = exp(w2.x) * vec2(cos(w2.y), sin(w2.y));
  ps *= length(c) * exp(w2.x) / r;
  return infinite(p2);
}

// Cubos: cada hexágono é um cubo de três faces (clara, cor, escura). O
// mesmo desenho lido de cima ou de baixo: as faces trocam e o cubo vira do
// avesso, numa onda que sai do centro
vec3 cubes(vec2 p) {
  float k = max(2.0, uDensity * 0.16);
  vec2 g = p * k;
  vec2 R = vec2(1.0, 1.7320508);
  vec2 H = R * 0.5;
  vec2 a = mod(g, R) - H;
  vec2 b = mod(g - H, R) - H;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = floor((g - gv) * vec2(2.0, 1.1547) + 0.5);
  float dist = length(g - gv) / k;
  float fl = 0.0;
  if (uFlip == 1) fl = step(0.5, fract(tm * 0.25 - dist * (0.6 + uTwist * 2.0)));
  else if (uFlip == 2) fl = step(0.5, fract(tm * 0.25));
  else if (uFlip == 3) fl = mod(id.x + floor(id.y * 0.5), 2.0);
  vec2 v = fl > 0.5 ? -gv : gv;
  // três faces entre os raios de 30°, 150° e 270°
  float an = atan(v.y, v.x);
  float face = an > 0.5236 && an < 2.618 ? 0.0 : (an >= 2.618 || an < -1.5708 ? 1.0 : 2.0);
  float rr = 0.57735; // raio do hexágono
  vec2 d0 = rr * vec2(0.8660254, 0.5), d1 = rr * vec2(-0.8660254, 0.5), d2 = rr * vec2(0.0, -1.0);
  vec2 e1 = face == 0.0 ? d0 : face == 1.0 ? d1 : d2;
  vec2 e2 = face == 0.0 ? d1 : face == 1.0 ? d2 : d0;
  float det = e1.x * e2.y - e1.y * e2.x;
  vec2 uv = vec2(v.x * e2.y - v.y * e2.x, e1.x * v.y - e1.y * v.x) / det;
  vec3 top = uLight;
  vec3 side = uMode == 0 ? uInk : col(id.y);
  vec3 dark = uMode == 2 ? col(id.y + 1.0) : uInk;
  if (uInvert == 1) { vec3 t = top; top = dark; dark = t; }
  vec3 c = face == 0.0 ? top : face == 1.0 ? side : dark;
  vec3 o = face == 0.0 ? side : face == 1.0 ? top : (uMode == 0 ? uLight : side);
  // forma só na face de cima: nas três o cubo some no meio das formas
  if (uShapes == 1 && face == 0.0) c = mix(c, o, maskAt(uv, id, ps * k * 1.7));
  return mix(c, uMean, smoothstep(0.3, 0.9, ps * k * 1.7));
}

// Avesso: a parede de cubos quebrada. Cada cubo decide sozinho se aparece
// visto de cima ou de baixo; com a quebra alta, vizinhos discordam e o
// desenho vira um mosaico que não fecha em lugar nenhum
float avHash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233)) + uSeed * 1.37) * 43758.5453); }
float avNoise(vec2 x) {
  vec2 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(avHash(i), avHash(i + vec2(1.0, 0.0)), f.x), mix(avHash(i + vec2(0.0, 1.0)), avHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 avesso(vec2 p) {
  float k = max(2.0, uDensity * 0.16);
  vec2 R = vec2(1.0, 1.7320508);
  vec2 H = R * 0.5;
  vec2 g = p * k, gv = vec2(0.0), id = vec2(0.0);
  // cubos menores: alguns cubos se partem num cubo de lado pela metade
  for (int i = 0; i < 3; i++) {
    g = p * k;
    vec2 a = mod(g, R) - H;
    vec2 b = mod(g - H, R) - H;
    gv = dot(a, a) < dot(b, b) ? a : b;
    id = floor((g - gv) * vec2(2.0, 1.1547) + 0.5);
    if (i >= uAvSplit || avHash(id + float(i) * 17.0) > 0.5) break;
    k *= 2.0;
  }
  vec2 c = (g - gv) / k;
  float F = 0.6 + uAvFreq * 11.0;
  float fl = 0.0;
  if (uAvFlip == 1) fl = step(0.5, fract(tm * 0.25 - length(c) * F));
  else if (uAvFlip == 2) fl = step(0.5, fract(tm * 0.25 + dot(c, vec2(0.866, 0.5)) * F));
  else if (uAvFlip == 3) fl = step(0.5, avNoise(c * F * 1.2 + vec2(tm * 0.35, -tm * 0.22)));
  else if (uAvFlip == 4) fl = step(0.5, fract(length(c - uPtr) * F - tm * 0.25));
  else if (uAvFlip == 5) fl = mod(id.x + floor(id.y * 0.5), 2.0);
  if (uPaintOp == 3) {
    // o centro do cubo na tela, a partir deste pixel: assim vale com
    // Repetir, Olhar e Ondular. textureLod: texture() aqui, dentro do laço
    // das amostras, quebra no Direct3D do Windows
    vec2 sc = (pxAt + (c - p) * pxDir / ps) / uRes;
    if (textureLod(uPaint, sc, 0.0).r > 0.5) fl = 1.0 - fl;
  }
  vec2 v = fl > 0.5 ? -gv : gv;
  float an = atan(v.y, v.x);
  float face = an > 0.5236 && an < 2.618 ? 0.0 : (an >= 2.618 || an < -1.5708 ? 1.0 : 2.0);
  float rr = 0.57735;
  vec2 d0 = rr * vec2(0.8660254, 0.5), d1 = rr * vec2(-0.8660254, 0.5), d2 = rr * vec2(0.0, -1.0);
  vec2 e1 = face == 0.0 ? d0 : face == 1.0 ? d1 : d2;
  vec2 e2 = face == 0.0 ? d1 : face == 1.0 ? d2 : d0;
  float det = e1.x * e2.y - e1.y * e2.x;
  vec2 uv = vec2(v.x * e2.y - v.y * e2.x, e1.x * v.y - e1.y * v.x) / det;
  float ci = uAvColor == 0 ? id.y : uAvColor == 1 ? floor(avHash(id + 5.0) * 8.0) : 0.0;
  vec3 top = uLight;
  vec3 side = uMode == 0 ? uInk : col(ci);
  vec3 dark = uMode == 2 ? col(ci + 1.0) : uInk;
  if (uInvert == 1) { vec3 t = top; top = dark; dark = t; }
  vec3 cc = face == 0.0 ? top : face == 1.0 ? side : dark;
  vec3 o = face == 0.0 ? side : face == 1.0 ? top : (uMode == 0 ? uLight : side);
  float fpx = ps * k * 1.7;
  if (uShapes == 1 && (face == 0.0 || uAvFaces == 1)) cc = mix(cc, o, maskAt(uv, id + face * 31.0, fpx));
  if (uAvEdge > 0.001) {
    float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float w = uAvEdge * 0.12;
    cc = mix(uInvert == 1 ? uLight : uInk, cc, smoothstep(w, w + fpx, e));
  }
  return mix(cc, uMean, smoothstep(0.3, 0.9, fpx));
}

// Linhas tortas: fileiras de ladrilhos retas, cada uma um pouco deslocada,
// com uma junta fina entre elas. As juntas são retas mas parecem inclinadas
vec3 cafe(vec2 p) {
  float k = max(3.0, uDensity * 0.22);
  vec2 g = p * k;
  float row = floor(g.y);
  float sh = (tri(row * 0.25 + tm * 0.12) * 0.5 + 0.5) * (0.2 + uTwist * 0.8);
  g.x += sh;
  float m = fract(g.y);
  float mort = 0.03 + uMortar * 0.16;
  float f = ps * k;
  if (m < mort) return mix(uMid, uMean, smoothstep(0.3, 0.9, f));
  vec2 id = vec2(floor(g.x), row);
  vec3 bg, fg;
  tileColors(vec2(id.x - id.y, id.y), bg, fg);
  vec3 c = bg;
  if (uShapes == 1) c = mix(bg, fg, maskAt(vec2(fract(g.x), (m - mort) / (1.0 - mort)), id, f));
  return mix(c, uMean, smoothstep(0.3, 0.9, f));
}

vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b) { return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / dot(b, b); }

// Disco infinito: quadrados do Azulejo num disco hiperbólico, cada vez
// menores até a borda, sem nunca acabar (q quadrados em cada canto)
vec3 disk(vec2 p) {
  vec2 z = p / 0.96;
  if (dot(z, z) >= 1.0) return uInk;
  float sc = 1.0 / 0.96;
  // o disco desliza (uma translação que respeita a geometria dele)
  vec2 t = (0.15 + uTwist * 0.5) * vec2(cos(tm * 0.21), sin(tm * 0.17));
  vec2 den = vec2(1.0, 0.0) + cmul(vec2(t.x, -t.y), z);
  sc *= (1.0 - dot(t, t)) / dot(den, den);
  z = cdiv(z + t, den);
  z = rot(tm * 0.08) * z;
  float flips = 0.0;
  float tag = 0.0;
  float R2 = uDiskR * uDiskR;
  float sec = TAU / uDiskP;
  for (int i = 0; i < 60; i++) {
    float k = floor(atan(z.y, z.x) / sec + 0.5);
    float an = k * sec;
    vec2 d = z - uDiskC * vec2(cos(an), sin(an));
    float dd = dot(d, d);
    if (dd >= R2) break;
    z = uDiskC * vec2(cos(an), sin(an)) + d * (R2 / dd);
    sc *= R2 / dd;
    flips += 1.0;
    tag = mod(tag * 3.0 + k + 1.0, 7.0);
  }
  vec2 kz = 2.0 * z / (1.0 + dot(z, z));
  vec2 uv = clamp(kz / (2.0 * uDiskS) + 0.5, 0.0, 1.0);
  vec2 id = vec2(flips, tag);
  vec3 bg, fg;
  tileColors(id, bg, fg);
  float f = ps * sc / uDiskS;
  vec3 c = bg;
  if (uShapes == 1) c = mix(bg, fg, maskAt(uv, id, f));
  return mix(c, uMean, smoothstep(0.25, 0.8, f));
}

// Dobra: listras retas dobradas por ondas largas; onde o mouse olha, uma
// lente empurra as linhas pros lados. A grossura muda ao longo da linha
vec3 bend(vec2 p) {
  float k = uDensity * 0.45;
  float amp = 0.35 + uTwist;
  float w1 = p.x * 2.1 + tm * 0.55;
  float w2 = p.x * 1.05 - tm * 0.33 + p.y * 1.4;
  float w = sin(w1) * 0.09 + sin(w2) * 0.07;
  vec2 L = uLook * vec2(uRes.x, uRes.y) / min(uRes.x, uRes.y) - uCenter;
  float lens = exp(-dot(p - L, p - L) * 3.5);
  float y = p.y + w * amp - (p.y - L.y) * lens * (0.5 + uTwist * 0.8);
  float ph = y * k;
  float f = ps * k * (1.0 + lens);
  // a inclinação e a altura da casa neste ponto
  float q = 0.5 + uTwist * 0.8;
  float yx = (cos(w1) * 0.189 + cos(w2) * 0.0735) * amp + (p.y - L.y) * lens * q * 7.0 * (p.x - L.x);
  float yy = 1.0 + cos(w2) * 0.098 * amp - lens * q * (1.0 - 7.0 * (p.y - L.y) * (p.y - L.y));
  if (uShapes == 1) { J = vec4(0.5, yx, 0.0, yy) * ps * k; f = ps * k * max(0.5, length(vec2(yx, yy))); }
  if (uShapes == 1) return tileAt(vec2(p.x * k * 0.5 + tm * 0.1, ph), 0.0, f);
  float th = 0.5 + 0.38 * sin(p.x * 1.6 - tm * 0.4 + floor(ph) * 0.7);
  float n = floor(ph);
  vec3 c = fract(ph) < th ? seq(n * 2.0) : seq(n * 2.0 + 1.0);
  return mix(c, uMean, smoothstep(0.35, 0.9, f));
}

// 3D escondido: um estereograma. Cada faixa repete a de antes, um pouco
// mais perto onde a forma escondida está; olhando através da tela ela salta
float hiddenDepth(vec2 p) {
  vec2 c = rot(tm * 0.3) * p / (0.9 + 0.08 * sin(tm * 0.6));
  vec2 l = c * 0.5 + 0.5;
  if (l.x < 0.0 || l.y < 0.0 || l.x > 1.0 || l.y > 1.0 || uShapeN < 1) return 0.0;
  float k = mod(float(uHidden), float(uShapeN));
  vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
  return textureLod(uAtlas, (cell + clamp(l, 0.01, 0.99)) * 0.25, 1.5).a;
}
vec3 stereo(vec2 p) {
  float aspect = uRes.x / min(uRes.x, uRes.y);
  float P = 2.0 * aspect / max(5.0, floor(uDensity * 0.3));
  float left = -aspect;
  float relief = 0.06 + uTwist * 0.12;
  float x = p.x;
  for (int i = 0; i < 48; i++) {
    if (x < left + P) break;
    x -= P * (1.0 - relief * hiddenDepth(vec2(x - P * 0.5, p.y)));
  }
  float cells = 5.0;
  vec2 g = vec2((x - left) / P * cells, p.y / P * cells);
  return tileAt(g, 0.0, ps * cells / P);
}

// Caminhos: ladrilhos de dois arcos que se ligam em caminhos contínuos e
// giram em onda, refazendo os caminhos
vec3 truchet(vec2 p) {
  float k = max(2.0, uDensity * 0.22);
  vec2 g = p * k;
  vec2 id = floor(g);
  vec2 l = fract(g) - 0.5;
  float o = hash(id) < 0.5 ? 0.0 : 1.0;
  float dist = length(id / k);
  float ph = 0.0;
  if (uFlip == 1) ph = tm * 0.25 - dist * (0.6 + uTwist * 2.0);
  else if (uFlip == 2) ph = tm * 0.25;
  else if (uFlip == 3) ph = tm * 0.25 + mod(id.x + id.y, 2.0) * 0.5;
  float n = floor(ph);
  float u = fract(ph);
  o = mod(o + n, 2.0);
  float turn = uFlip == 0 ? 0.0 : smoothstep(0.7, 1.0, u);
  l = rot(turn * PI * 0.5) * l;
  vec2 c1 = o < 0.5 ? vec2(-0.5, -0.5) : vec2(0.5, -0.5);
  vec2 c2 = -c1;
  float d1 = length(l - c1), d2 = length(l - c2);
  float d = min(abs(d1 - 0.5), abs(d2 - 0.5));
  float wdt = 0.05 + uMortar * 0.2;
  float f = ps * k;
  float side = (d1 < 0.5 || d2 < 0.5) ? 0.0 : 1.0;
  float par = mod(id.x + id.y + o, 2.0);
  vec3 A, B, band;
  if (uMode == 0) { A = uLight; B = uInk; band = uMid; }
  else if (uMode == 1) { A = col(0.0); B = uInk; band = uLight; }
  else { A = col(0.0); B = col(1.0); band = col(2.0); }
  if (uInvert == 1) { vec3 t = A; A = B; B = t; }
  vec3 c = abs(side - par) < 0.5 ? A : B;
  c = mix(c, band, 1.0 - smoothstep(wdt - f, wdt + f, d));
  return mix(c, uMean, smoothstep(0.3, 0.9, f));
}


// as três cores de quem desenha em faixas: clara, tinta e as do tema em ordem
vec3 bandCol(float i) {
  if (uMode == 0) return mod(i, 2.0) < 0.5 ? uLight : uInk;
  if (uMode == 1) return mod(i, 2.0) < 0.5 ? col(floor(i * 0.5)) : uInk;
  return col(i);
}
vec3 backCol() { return uInvert == 1 ? uLight : uInk; }

// Flor: cada casa corta um alvo que foge do meio; juntas, abrem uma flor
vec3 bloom(vec2 p) {
  float k = max(2.0, uDensity * 0.2);
  vec2 g = p * k;
  vec2 id = floor(g) + 0.5;
  vec2 l = g - id;
  float far = length(id) / k;
  vec2 dir = id / max(length(id), 0.001);
  float push = (0.15 + uTwist * 0.75) * sin(far * 4.2 - tm * 0.55);
  float n = 2.0 + floor(uMortar * 5.0);
  float d = length(l - dir * push) * n * 1.25;
  float i = floor(d);
  float par = mod(floor(id.x) + floor(id.y), 2.0);
  float f = ps * k * n * 1.25;
  vec3 c = bandCol(i + par);
  c = mix(bandCol(i + par - 1.0), c, smoothstep(0.0, f, fract(d)) * step(0.5, i) + step(i, 0.5));
  return mix(c, uMean, smoothstep(0.5, 1.4, f));
}

// Poço no grid: um lençol de linhas afundando no meio
vec3 well(vec2 p) {
  float k = max(3.0, uDensity * 0.17);
  vec2 hole = 0.35 * vec2(cos(tm * 0.21), sin(tm * 0.17));
  vec3 ro = vec3(0.0, 2.05, -1.95);
  vec3 rd = normalize(vec3(p.x, p.y * 0.8 - 1.45, 1.5));
  float deep = 0.35 + uTwist * 2.2;
  float t = 0.4;
  float h = 0.0;
  deep = min(deep, 2.6);
  vec2 q = vec2(0.0);
  for (int i = 0; i < 120; i++) {
    vec3 a = ro + rd * t;
    q = a.xz - hole;
    h = -deep / (1.0 + dot(q, q) * 7.0);
    float gap = a.y - h;
    if (gap < 0.0015 * t) break;
    t += gap * mix(0.42, 0.2, clamp(deep / 2.6, 0.0, 1.0) * step(dot(q, q), 1.2));
    if (t > 14.0) break;
  }
  if (t > 13.5 || rd.y > -0.02) return backCol();
  float r = length(q);
  vec2 g = (q + hole) * k;
  float f = ps * k * t / 1.6;
  float slope = 1.0 + 14.0 * deep * r / pow(1.0 + r * r * 7.0, 2.0);
  slope = min(slope, 2.6);
  vec2 e = abs(fract(g) - 0.5);
  float line = 0.5 - max(e.x, e.y);
  float w = 0.02 + uMortar * 0.16;
  float on = 1.0 - smoothstep(w - f * slope * 0.5, w + f * slope * 0.5, line);
  // o anel de cor escorre pro fundo do poço
  float ring = floor(log(r + 0.12) * 3.2 + tm * 0.35);
  vec3 ink = uMode == 0 ? (uInvert == 1 ? uInk : uLight) : col(ring);
  on = mix(on, min(1.0, w * 4.0), smoothstep(0.35, 1.2, f * slope));
  vec3 c = mix(backCol(), ink, on);
  // no fundo as linhas se juntam: vira uma boca lisa, sem borrão
  float mouth = 0.13 + 0.05 * deep;
  c = mix(c, r < mouth * 0.86 ? backCol() : ink, 1.0 - smoothstep(mouth - f * 0.04, mouth + f * 0.04, r));
  return mix(c, backCol(), smoothstep(5.0, 11.0, t));
}

// Leques de linha: fios retos que, juntos, desenham curvas
vec3 fans(vec2 p) {
  float k = max(1.0, uDensity * 0.07);
  vec2 g = p * k;
  vec2 id = floor(g);
  vec2 l = fract(g);
  if (mod(id.x, 2.0) > 0.5) l.x = 1.0 - l.x;
  if (mod(id.y, 2.0) > 0.5) l.y = 1.0 - l.y;
  float n = 6.0 + floor(uTwist * 14.0);
  float w = 0.004 + uMortar * 0.03;
  float f = ps * k;
  vec3 c = backCol();
  float slip = fract(tm * 0.12);
  for (int i = 0; i < 21; i++) {
    float s = (float(i) + slip) / n;
    if (s > 1.0) break;
    // do ponto s no chão até o ponto 1-s na parede
    for (int m = 0; m < 2; m++) {
      vec2 v = m == 0 ? l : 1.0 - l;
      vec2 a = vec2(s, 0.0), b = vec2(0.0, 1.0 - s);
      vec2 ab = b - a;
      float h = clamp(dot(v - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
      float d = length(v - a - ab * h);
      float on = 1.0 - smoothstep(w - f * 0.6, w + f * 0.6, d);
      vec3 ink = uMode == 0 ? (uInvert == 1 ? uInk : uLight) : col(float(m) + floor(s * float(uColN) * 0.999));
      c = mix(c, ink, on);
    }
  }
  return c;
}

// Trama amassada: fitas por cima e por baixo, num pano que ondula
vec3 weave(vec2 p) {
  float k = max(2.0, uDensity * 0.24);
  float a = uTwist * 0.32;
  vec2 q = p;
  q += a * vec2(sin(p.y * 3.1 + tm * 0.31), sin(p.x * 2.7 - tm * 0.27));
  q += a * 0.55 * vec2(sin(q.y * 6.3 - tm * 0.41 + q.x * 2.0), cos(q.x * 5.7 + tm * 0.37));
  vec2 g = q * k;
  vec2 id = floor(g);
  vec2 l = abs(fract(g) - 0.5);
  float par = mod(id.x + id.y, 2.0);
  float w = 0.5 - uMortar * 0.24;
  float f = ps * k * (1.0 + a * 6.0);
  // em pé e deitada: quem está por cima troca a cada casa
  float V = 1.0 - smoothstep(w - f, w + f, l.x);
  float H = 1.0 - smoothstep(w - f, w + f, l.y);
  vec3 cv = bandCol(id.x * 2.0), ch = uMode == 0 ? uMid : uMode == 1 ? uLight : bandCol(id.y * 2.0 + 1.0);
  vec3 c = backCol();
  // a fita de baixo escurece perto da de cima, em três degraus chapados
  float dip = par < 0.5 ? l.y : l.x;
  float shade = floor(dip * 6.0) / 6.0;
  if (par < 0.5) { c = mix(c, mix(ch, uInk, 0.55 - shade * 0.5), H); c = mix(c, cv, V); }
  else { c = mix(c, mix(cv, uInk, 0.55 - shade * 0.5), V); c = mix(c, ch, H); }
  return mix(c, uMean, smoothstep(0.35, 1.0, f));
}

// Chão sem fim: os ladrilhos do Kata fugindo pro horizonte, em cima e embaixo
vec3 floorTiles(vec2 p) {
  float bend = uTwist * 0.55;
  float y = p.y - 0.18 * bend * sin(p.x * 2.2 + tm * 0.3);
  float ay = max(abs(y), 0.004);
  float k = max(2.0, uDensity * 0.13);
  float z = 1.0 / ay;
  float x = p.x * z + bend * sin(z * 0.55 - tm * 0.4) * 1.4;
  vec2 g = vec2(x, z + tm * 0.5) * k * 0.6;
  if (y < 0.0) g.x += 37.0;
  float s = k * 0.6 * ps;
  J = vec4(z, 0.0, -p.x * z * z, -z * z) * s;
  float f = s * z * max(1.0, 0.6 * z);
  vec3 c = tileAt(g, 0.0, min(f, 1.2));
  // longe demais pra ler um ladrilho: fileiras de uma cor só, e o horizonte limpo
  float row = z * k * 0.6 + tm * 0.5;
  float far = smoothstep(9.0, 26.0, z * k * 0.12 + z * 0.4);
  c = mix(c, uMode == 0 ? uMid : col(floor(row / 6.0)), smoothstep(0.35, 0.8, f) * (1.0 - far));
  return mix(c, backCol(), max(far, smoothstep(0.9, 2.4, f)));
}

// Explosão de barras: cada raio cresce e encolhe no seu tempo
vec3 burst(vec2 p) {
  float n = max(12.0, floor(uDensity * 2.0));
  float r = length(p);
  float a = (atan(p.y, p.x) / TAU + 0.5) * n;
  float id = mod(floor(a), n);
  float th = id / n * TAU;
  float hole = 0.2;
  float amp = 0.25 + uTwist * 0.75;
  float wavy = sin(th * 3.0 + tm * 0.5) * 0.5 + sin(th * 7.0 - tm * 0.73) * 0.3 + (hash(vec2(id, 3.0)) - 0.5) * 0.9;
  float len = hole + 0.5 * max(0.14, 1.0 + amp * wavy * 0.62);
  float w = 0.5 - uMortar * 0.4;
  float fa = ps * n / (TAU * max(r, 0.02));
  float on = 1.0 - smoothstep(w - fa, w + fa, abs(fract(a) - 0.5));
  on *= smoothstep(hole - ps, hole + ps, r) * (1.0 - smoothstep(len - ps, len + ps, r));
  float part = floor((r - hole) / max(len - hole, 0.01) * 4.0);
  vec3 ink = uMode == 0 ? (uInvert == 1 ? uInk : uLight) : col(part + floor(id / n * 3.0));
  if (uMode == 0 && mod(part, 2.0) > 0.5) ink = uMid;
  return mix(backCol(), ink, on);
}

// Ímã: a grade é puxada pra onde o mouse está (sem mouse, o ímã passeia)
vec3 magnet(vec2 p) {
  vec2 L = dot(uLook, uLook) > 1e-4 ? uLook * uRes / min(uRes.x, uRes.y) - uCenter : 0.38 * vec2(cos(tm * 0.37), sin(tm * 0.29));
  vec2 d = p - L;
  float r = max(length(d), 1e-4);
  float s = 0.4 + uTwist * 2.4;
  float e = exp(-r * 2.4);
  float rs = r * (1.0 + s * e);
  float sw = s * 1.4 * e * sin(tm * 0.4);
  vec2 v = L + rot(sw) * (d / r) * rs;
  float k = uDensity * 0.2;
  float dr = 1.0 + s * e * (1.0 - 2.4 * r);
  vec2 tq = rot(sw) * (d / r);
  vec2 tn = vec2(-tq.y, tq.x);
  polar(d, (tq * dr + tn * 2.4 * sw * rs) * k, tn * (rs / r) * k);
  return tileAt(v * k + 0.5, 0.0, ps * k * (1.0 + s * e * 1.5));
}

// Espiral falsa: só círculos, mas cada um feito de uma corda torcida em
// cima de um fundo em xadrez: o olho jura que é uma espiral
vec3 fraser(vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x);
  float k = max(3.0, floor(uDensity * 0.22));
  float u = r * k + 0.25;
  float ring = floor(u);
  float fu = fract(u);
  float n = 2.0 * max(8.0, floor(uDensity * 0.6));
  float th = a / TAU * n + tm * 0.15;
  vec3 A, B;
  tileColors(vec2(0.0, ring), A, B);
  vec3 bg;
  polar(p, vec2(0.0, k), vec2(n / (TAU * max(r, 0.02)), 0.0));
  if (uShapes == 1) bg = tileAt(vec2(th, u), n, ps * max(n / (TAU * max(r, 0.02)), k));
  else bg = mod(floor(th) + ring, 2.0) < 1.0 ? A : B;
  float w = 0.17;
  float f = ps * k;
  float band = 1.0 - smoothstep(w - f, w + f, abs(fu - 0.5));
  // a corda: listras inclinadas em relação ao círculo
  float tilt = 0.35 + uTwist * 1.3;
  float m = 2.0 * max(12.0, floor(uDensity * 1.2));
  float rope = fract(a / TAU * m + (fu - 0.5) / w * tilt * 0.5 + ring * 0.5);
  vec3 cord = rope < 0.5 ? uLight : uInk;
  return mix(mix(bg, cord, band), uMean, smoothstep(0.3, 0.9, f));
}

// Escada sem fim: degraus em volta de um pátio, sempre subindo. Na vista
// isométrica, subir um degrau é igual a andar um passo na diagonal; por
// isso os lados compridos e curtos fecham a volta. As casas acesas sobem
// pra sempre
vec3 stairs(vec2 p) {
  float A = uSteps;            // lado comprido
  float C = A - 4.0;           // lado curto
  float N = 2.0 * A + 2.0 * C;
  // a volta anda (C, C, -A, -A) e sobra (-4, -4): na tela isso é igual a
  // descer 4, então a volta inteira desce 4 e fecha. Ao contrário, sobe pra sempre
  float rise = -4.0 / N;
  float u = uStairBox.z;
  float cs = 0.8660254;
  vec2 S = p / u + uStairBox.xy;
  float best = -1e9;
  vec3 col0 = uInk;
  float hitTop = 0.0;
  vec2 hitUv = vec2(0.0);
  float hitI = -1.0;
  // um laço só: cada volta é um degrau (lado 1 e 2 compridos, 3 e 4 curtos)
  for (int n = 0; n < 32; n++) {
    float i = float(n);
    if (i >= N) break;
    vec2 c;
    if (i < C) c = vec2(i, 0.0);
    else if (i < 2.0 * C) c = vec2(C, i - C);
    else if (i < 2.0 * C + A) c = vec2(C - (i - 2.0 * C), C);
    else c = vec2(C - A, C - (i - 2.0 * C - A));
    float z = i * rise;
    // tampa
    float xmy = S.x / cs;
    float xpy = 2.0 * (z - S.y);
    vec2 xy = vec2(xpy + xmy, xpy - xmy) * 0.5;
    if (xy.x >= c.x && xy.x <= c.x + 1.0 && xy.y >= c.y && xy.y <= c.y + 1.0) {
      float dep = xy.x + xy.y + z;
      if (dep > best) { best = dep; col0 = uLight; hitTop = 1.0; hitUv = xy - c; hitI = i; }
    }
    // face +x
    float y1 = c.x + 1.0 - S.x / cs;
    float z1 = S.y + (c.x + 1.0 + y1) * 0.5;
    if (y1 >= c.y && y1 <= c.y + 1.0 && z1 <= z && z1 > z - 1.2) {
      float dep = c.x + 1.0 + y1 + z1;
      if (dep > best) { best = dep; col0 = uMode == 0 ? uInk : col(i); hitTop = 0.0; }
    }
    // face +y
    float x2 = S.x / cs + c.y + 1.0;
    float z2 = S.y + (x2 + c.y + 1.0) * 0.5;
    if (x2 >= c.x && x2 <= c.x + 1.0 && z2 <= z && z2 > z - 1.4) {
      float dep = x2 + c.y + 1.0 + z2;
      if (dep > best) { best = dep; col0 = uMode == 2 ? col(i + 1.0) : uInk; hitTop = 0.0; }
    }
  }
  if (best < -1e8) return uInk;
  vec3 c = col0;
  if (hitTop > 0.5) {
    // as casas acesas dão a volta, sempre subindo
    float lit = mod(hitI + floor(tm * 1.6), max(2.0, floor(N / 4.0)));
    vec3 fg = uMode == 0 ? uInk : col(hitI);
    float m = uShapes == 1 ? maskAt(hitUv, vec2(hitI, 0.0), ps / u) : 0.0;
    c = lit < 1.0 ? mix(fg, uLight, m) : mix(uLight, fg, m);
  }
  return c;
}

// Caleidoscópio: fatias espelhadas de uma grade que gira e anda
vec3 kaleido(vec2 p) {
  float r = length(p);
  float a = atan(p.y, p.x);
  float m = max(3.0, floor(uDensity / 6.0));
  float seg = TAU / m;
  float a2 = mod(a, seg);
  if (a2 > seg * 0.5) a2 = seg - a2;
  vec2 v = r * vec2(cos(a2), sin(a2));
  v = rot(tm * 0.15 + uTwist) * v + vec2(tm * 0.12, 0.0);
  float k = uDensity * 0.18;
  return tileAt(v * k, 0.0, ps * k);
}

// Moiré: duas grades quase iguais, uma girando por cima da outra
vec3 moire(vec2 p) {
  float k = uDensity * 0.3;
  vec2 g1 = p * k;
  vec2 g2 = rot(0.05 + uTwist * 0.1 + 0.04 * sin(tm * 0.4)) * p * k * 1.035;
  float f = ps * k;
  // sempre listras finas: o efeito precisa de repetição fina (forma vira ruído)
  // uChecker 1 = dois anéis (a torção afasta os centros); 0 = anel e linhas
  vec2 o = vec2(0.08 + uTwist * 0.3 + 0.1 * sin(tm * 0.3), 0.0);
  float m1 = step(0.5, fract(length(p + o) * k));
  float m2 = uChecker == 1 ? step(0.5, fract(length(p - o) * k)) : step(0.5, fract(g2.x));
  float band = floor(length(p) * 3.0);
  vec3 a1 = uMode == 0 ? (mod(uColOff, 2.0) < 0.5 ? uLight : uInk) : col(band);
  vec3 a0 = uMode == 2 ? col(band + 1.0) : uMode == 0 && mod(uColOff, 2.0) >= 0.5 ? uLight : uInk;
  vec3 c = mix(a0, a1, abs(m1 - m2));
  return mix(c, uMean, smoothstep(0.3, 0.9, f));
}

// Pulso: as formas incham e murcham numa onda que sai do centro
vec3 pulse(vec2 p) {
  float k = uDensity * 0.2;
  vec2 g = p * k;
  vec2 id = floor(g);
  vec2 cc = (id + 0.5) / k;
  float s = 0.55 + 0.45 * sin(length(cc) * 6.0 - tm * 2.5);
  vec2 l = (fract(g) - 0.5) / s + 0.5;
  float inside = step(0.0, min(l.x, l.y)) * step(max(l.x, l.y), 1.0);
  float f = ps * k / s;
  float m = uShapes == 1 ? maskAt(l, id, f) * inside : inside;
  float par = id.x + id.y;
  vec3 bg, fg;
  tileColors(id, bg, fg);
  vec3 c = mix(bg, fg, m);
  return mix(c, uMean, smoothstep(0.3, 0.9, ps * k));
}

// Redemoinho: a grade torce pro meio e destorce, como água no ralo
vec3 swirl(vec2 p) {
  float r = length(p);
  float th = (0.6 + uTwist * 2.0) * exp(-r * 1.6) * sin(tm * 0.5) * 2.0;
  vec2 v = rot(th) * p;
  float k = uDensity * 0.2;
  vec2 tq = v / max(r, 1e-6);
  vec2 tn = vec2(-tq.y, tq.x);
  polar(p, (tq + tn * 1.6 * th * r) * k, tn * k);
  return tileAt(v * k + 0.5, 0.0, ps * k * (1.0 + abs(th) * 0.4));
}

// Labirinto: cada pixel acha a casa dele, a distância até cada lado e lê na
// imagem de dados se o lado é parede. O caminho enche de cor da entrada até a
// saída e depois esvazia; as formas andam por ele sem parar
bool mzBit(uint v, int i) { return ((v >> uint(i)) & 1u) == 1u; }
vec4 mzPoint(int i) {
  i = clamp(i, 0, int(uMzL) * 2 + 2);
  return texelFetch(uMzP, ivec2(i % 256, i / 256), 0);
}
// a máscara, sem ler a beirada da forma vizinha na imagem das formas (virava
// um risco fino do lado da forma)
float mzMask(vec2 l, float k, float rq, float f) {
  vec2 c = (l - 0.5) / uShapeSize;
  if (cheb(c) > 0.5) return 0.0;
  float m = 0.5 - min(0.2, f / uShapeSize);
  return maskK(clamp(c, -m, m) * uShapeSize + 0.5, k, rq, f);
}
// a forma número k da fila que anda; a fila se repete a cada 8, senão o
// caminho não fecharia o loop
float mzShape(float k) {
  float k8 = mod(k, 8.0), N = float(uShapeN);
  return uRhythm == 1 ? mod(floor(hash(vec2(3.0, 0.0)) * N) + k8, N) : floor(hash(vec2(3.0, uRhythm == 2 ? 0.0 : floor(k8 / 4.0) + 1.0)) * N);
}
vec3 maze(vec2 p) {
  vec2 u = uMzBox.zw;
  float hw = uMzW * 0.5;
  float f = ps / min(u.x, u.y);
  float d[8];
  for (int i = 0; i < 8; i++) d[i] = 9.0;
  vec2 g = p / u;
  vec2 lc = vec2(0.0);   // posição dentro da casa, a partir do meio
  ivec2 tx = ivec2(0);
  int near1 = -1, near2 = -1, corner = 0;
  float ang = 0.0;
  uvec4 T = uvec4(0u);
  bool out1 = false, sideFar = false;
  vec3 farC = uMzC[0];
  if (uMzK == 0) {
    // fora da borda o labirinto se repete espelhado, e as portas se encontram
    vec2 S = uMzBox.xy;
    g = abs(mod(g + 1.5 * S, 2.0 * S) - S);
    g = min(g, S - 1e-4);
    vec2 id = floor(g), l = g - id;
    tx = ivec2(id);
    T = texelFetch(uMz, tx, 0);
    lc = l - 0.5;
    d[0] = l.x; d[1] = 1.0 - l.x; d[2] = l.y; d[3] = 1.0 - l.y;
    near1 = d[0] < hw ? 0 : d[1] < hw ? 1 : -1;
    near2 = d[2] < hw ? 2 : d[3] < hw ? 3 : -1;
    corner = max(near1, 0) + 2 * max(near2 - 2, 0);
  } else if (uMzK == 1) {
    float r = length(g), K = uMzBox.x;
    float a = atan(g.y, g.x);
    if (a < 0.0) a += TAU;
    if (r > K + 1.0 + hw) {
      // fora: os anéis continuam até a borda da imagem, cada trecho na cor da
      // parede dele, e o caminho entra e sai em linha reta
      float m = float(texelFetch(uMz, ivec2(0, int(K)), 0).a);
      vec3 o = uMzC[0];
      if (uMzVN > 0.5) o = uMzV[int(mod(floor((r * 2.0 - tm * uMzVN * 0.5) * 0.5), uMzVN))];
      float rr = abs(fract(r + 0.5) - 0.5);
      float at = a / TAU * m, id = min(floor(at), m - 1.0);
      uvec4 E = texelFetch(uMz, ivec2(int(id), int(K)), 0);
      // na casa da porta, cada metade segue a parede do seu lado
      vec3 w = uMzC[mzBit(E.g, at - id < 0.5 ? 2 : 3) ? 3 : 2];
      if (rr < hw) o = w;
      if (uMzL > 0.5) {
        for (int i = 0; i < 2; i++) {
          vec4 P = mzPoint(i == 0 ? 1 : int(uMzL) * 2 + 1);
          vec2 v = rot(P.z) * g;
          if (v.x < 0.0 || abs(v.y) > 0.5 - hw) continue;
          float s = i == 0 ? K + 1.0 - v.x : uMzL + v.x - K - 1.0;
          float cy = fract(tm / 8.0 + 0.56);
          bool lit = i == 0 ? cy < 0.64 : cy > 0.52 && cy < 0.98;
          o = lit ? uMzC[4] : uMzC[0];
          if (lit && uShapes == 1) {
            float sz = (1.0 - uMzW) * (uMzC[4] == uMzC[0] ? 0.76 : 1.0);
            float k = floor(s - tm), x = s - tm - k - 0.5;
            vec2 l = vec2(i == 0 ? -x : x, v.y) / sz + 0.5;
            if (cheb(l - 0.5) <= 0.5) o = mix(o, uMzS, mzMask(l, mzShape(k), uShapeTurn == 1 ? mod(k, 4.0) : 0.0, f / sz));
          } else if (lit && fract((s - tm) * 2.0) < 0.5) o = uMzS;
        }
      }
      return mix(o, uMean, smoothstep(0.3, 0.9, f));
    }
    float ring = min(floor(r), K);
    if (ring < 0.5) {
      // o miolo: a parede em volta é das casas do primeiro anel
      for (int i = 0; i < 8; i++) {
        float ai = (float(i) + 0.5) * TAU / 8.0;
        d[i] = length(g - vec2(cos(ai), sin(ai)));
      }
      T = texelFetch(uMz, ivec2(0, 0), 0);
      if (1.0 - r < hw) {
        float at = a / TAU * 8.0;
        uvec4 N = texelFetch(uMz, ivec2(int(min(floor(at), 7.0)), 1), 0);
        float ar = fract(at) * TAU / 8.0 * r, br = (1.0 - fract(at)) * TAU / 8.0 * r;
        if (ar < hw || br < hw || mzBit(N.r, 0)) return uMzC[(ar < hw ? mzBit(N.g, 0) : br < hw ? mzBit(N.g, 1) : mzBit(N.r, 6)) ? 3 : 2];
      }
      lc = g;
    } else {
      float m = float(texelFetch(uMz, ivec2(0, int(ring)), 0).a);
      float at = a / TAU * m;
      float id = min(floor(at), m - 1.0), l = at - id;
      float w = TAU / m;
      tx = ivec2(int(id), int(ring));
      T = texelFetch(uMz, tx, 0);
      bool split = false;
      if (ring < K) split = float(texelFetch(uMz, ivec2(0, int(ring) + 1), 0).a) > m * 1.5;
      float o = abs(ring + 1.0 - r);
      out1 = r > ring + 1.0;
      d[0] = r - ring;
      d[1] = l * w * r;
      d[2] = (1.0 - l) * w * r;
      if (split) {
        d[3] = length(vec2(max(0.0, l - 0.5) * w * r, o));
        d[4] = length(vec2(max(0.0, 0.5 - l) * w * r, o));
      } else d[3] = o;
      near1 = d[1] < hw ? 1 : d[2] < hw ? 2 : -1;
      near2 = d[0] < hw ? 0 : o < hw ? (split && l > 0.5 ? 4 : 3) : -1;
      corner = near2 == 0 ? (near1 == 2 ? 1 : 0) : (near1 == 2 ? 3 : 2);
      if (split && near2 > 0 && near1 < 0 && abs(l - 0.5) * w * r < hw) { near1 = 1; corner = 4; }
      lc = vec2(r - ring - 0.5, (l - 0.5) * w * r);
      ang = a;
    }
  } else {
    vec2 R = vec2(1.0, 1.7320508), H = R * 0.5;
    vec2 a = mod(g, R) - H, b = mod(g - H, R) - H;
    lc = dot(a, a) < dot(b, b) ? a : b;
    // a casa do meio fica no centro da imagem
    a = mod(g + H, R) - H; b = mod(g, R) - H;
    lc = dot(a, a) < dot(b, b) ? a : b;
    vec2 c = g - lc;
    float r = floor(c.y / 0.8660254 + 0.5), q = floor(c.x - r * 0.5 + 0.5), K = uMzBox.x;
    float hr = max(max(abs(q), abs(r)), abs(q + r));
    bool far = hr > K + 0.5;
    if (far) {
      // fora: colmeias em anéis até a borda da imagem; a cor é a da parede do
      // labirinto na mesma direção
      float kk = (K + 1.0) / hr;
      float q2 = q * kk, r2 = r * kk, z2 = -q2 - r2;
      float qi = floor(q2 + 0.5), ri = floor(r2 + 0.5), zi = floor(z2 + 0.5);
      vec3 e = abs(vec3(qi - q2, ri - r2, zi - z2));
      if (e.x > e.y && e.x > e.z) qi = -ri - zi; else if (e.y > e.z) ri = -qi - zi;
      sideFar = texelFetch(uMz, ivec2(int(qi + K) + 1, int(ri + K) + 1), 0).b == 1u;
    }
    if (hr > K + 1.5) T = uvec4(0u); else {
    tx = ivec2(int(q + K) + 1, int(r + K) + 1);
    T = texelFetch(uMz, tx, 0); }
    float b1 = 9.0, b2 = 9.0;
    ivec2 qr = ivec2(int(q), int(r));
    for (int i = 0; i < 6; i++) {
      float ai = float(i) * PI / 3.0;
      if (far) {
        ivec2 n = qr + (i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(0, 1) : i == 2 ? ivec2(-1, 1) : i == 3 ? ivec2(-1, 0) : i == 4 ? ivec2(0, -1) : ivec2(1, -1));
        int nr = max(max(abs(n.x), abs(n.y)), abs(n.x + n.y));
        // pra dentro do labirinto vale a parede dele; no resto, só entre anéis
        if (nr != int(hr) && nr > int(K)) T.r |= 1u << uint(i);
      }
      d[i] = 0.5 - dot(lc, vec2(cos(ai), sin(ai)));
      if (d[i] < b1) { b2 = b1; near2 = near1; b1 = d[i]; near1 = i; }
      else if (d[i] < b2) { b2 = d[i]; near2 = i; }
    }
    if (b1 >= hw) near1 = -1;
    if (b2 >= hw) near2 = -1;
    int lo = min(near1, near2), hi = max(near1, near2);
    corner = lo == 0 && hi == 5 ? 5 : lo;
    out1 = far;
    if (far) {
      T.g = sideFar ? 63u : 0u;
      T.a = 63u;
      T.r = (T.r & 63u) | (sideFar ? 4032u : 0u);
    }
    if (far && uMzVN > 0.5) farC = uMzV[int(mod(floor((hr * 2.0 - tm * uMzVN * 0.5) * 0.5), uMzVN))];
  }
  vec3 c;
  bool wall = false;
  bool sideB = mzBit(T.g, 0);
  if (near1 >= 0 && near2 >= 0) { wall = mzBit(T.a, corner) || uMzK != 2; sideB = mzBit(T.g, corner); }
  else if (near1 >= 0 || near2 >= 0) {
    int e = max(near1, near2);
    wall = mzBit(T.r, e);
    sideB = mzBit(T.r, e + 6);
  }
  if (wall) c = uMzC[sideB ? 3 : 2];
  else if (out1 && uMzK == 2) c = farC;
  else {
    int din = int((T.g >> 6) & 7u), dout = int((T.g >> 9) & 7u);
    bool path = mzBit(T.g, 12) && uMzL > 0.5;
    // a boca de um corredor lateral: o rastro para rente à parede
    int e = max(near1, near2);
    if (e >= 0 && e != din && e != dout) path = false;
    else if (path) sideB = false;
    float a = d[din];
    float sIn = float(T.b);
    c = uMzC[sideB ? 1 : 0];
    if (uMzVN > 0.5) {
      // ondas de cor que correm da entrada pra todos os becos
      float b = 9.0;
      for (int i = 0; i < 6; i++) if (i != din && !mzBit(T.r, i)) b = min(b, d[i]);
      if (uMzK == 1 && tx.y == 0) b = max(0.0, 1.0 - length(g));
      float sv = sIn + (b > 8.0 ? min(a, 1.0) : a / max(a + b, 1e-4));
      c = uMzV[int(mod(floor((sv - tm * uMzVN * 0.5) * 0.5), uMzVN))];
    }
    bool tip = mzBit(T.g, 13);
    if (path) {
      float b = d[dout];
      float s = sIn + a / max(a + b, 1e-4);
      if (out1) s = sIn < 0.5 ? 0.0 : uMzL - 0.001;
      float cy = fract(tm / 8.0 + 0.56);
      float go = uMzL * clamp(cy / 0.52, 0.0, 1.0), gone = uMzL * clamp((cy - 0.64) / 0.34, 0.0, 1.0);
      if (s <= go && s >= gone && cy < 0.98) {
        c = uMzC[4];
        float q = s - tm;
        if (uShapes == 1) {
          // rastro da cor do corredor: a forma encolhe pra não grudar na parede
          float sz = (1.0 - uMzW) * (uMzC[4] == uMzC[0] ? 0.76 : 1.0);
          float kb = floor(q);
          for (int i = -1; i < 2; i++) {
            float k = kb + float(i);
            float at = (k + 0.5 + tm) * 2.0 + 1.0; // o ponto 0 fica antes da porta
            if (at < 0.0 || at > uMzL * 2.0 + 2.0) continue;
            vec4 A = mzPoint(int(floor(at))), B = mzPoint(int(floor(at)) + 1);
            vec4 P = mix(A, B, fract(at));
            vec2 v = rot(P.z) * (g - P.xy) / sz + 0.5;
            if (cheb(v - 0.5) > 0.5) continue;
            c = mix(c, uMzS, mzMask(v, mzShape(k), uShapeTurn == 1 ? mod(k, 4.0) : 0.0, f / sz));
          }
        } else if (fract(q * 2.0) < 0.5) c = uMzS;
      }
    } else if (tip && uShapes == 1 && uMzVN < 0.5) {
      // nos becos, uma forma que dá um quarto de volta de cada vez
      float sz = (1.0 - uMzW) * 0.6;
      float h = hash(vec2(tx) + 7.0);
      float tt = tm * 0.5 + h * 4.0;
      float qa = floor(tt) + smoothstep(0.7, 1.0, fract(tt));
      vec2 v = rot(qa * PI * 0.5) * lc / sz + 0.5;
      float m = mzMask(v, floor(fract(h * 17.0) * float(uShapeN)), 0.0, f / sz);
      c = mix(c, uMzL < 0.5 && uMzC[4] != uMzC[0] ? uMzC[4] : uMzC[sideB ? 3 : 2], m);
    }
  }
  return mix(c, uMean, smoothstep(0.3, 0.9, f));
}

vec3 shade(vec2 frag) {
  pxAt = frag;
  pxDir = vec2(1.0);
  vec2 q = (frag - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
  ps = 2.0 / min(uRes.x, uRes.y);
  q /= uZoom;
  ps /= uZoom;
  if (uTilt > 0.001 && dot(uLook, uLook) > 1e-6) {
    float F = 2.2;
    vec2 an = uLook * uTilt * 0.9;
    vec3 d = vec3(q, F);
    float cy = cos(an.x), sy = sin(an.x), cx = cos(an.y), sx = sin(an.y);
    d = vec3(cy * d.x - sy * d.z, d.y, sy * d.x + cy * d.z);
    d = vec3(d.x, cx * d.y - sx * d.z, sx * d.y + cx * d.z);
    if (d.z < 0.08) return uMean;
    float sc = F / d.z;
    q = d.xy * sc;
    ps *= sc * sc;
  }
  if (uRepeat > 1) {
    float R = float(uRepeat);
    vec2 g = q * R * 0.5;
    vec2 id;
    vec2 f;
    if (uRepeat == 2 || uRepeat == 4) { id = floor(g); f = fract(g) - 0.5; }
    else { id = floor(g + 0.5); f = fract(g + 0.5) - 0.5; }
    if (mod(id.x, 2.0) > 0.5) { f.x = -f.x; pxDir.x = -1.0; }
    if (mod(id.y, 2.0) > 0.5) { f.y = -f.y; pxDir.y = -1.0; }
    q = f * 2.0;
    ps *= R;
  }
  vec2 p = q - uCenter;
  J = vec4(0.0);
  jp = vec4(1.0, 0.0, 0.0, 1.0);
  if (uWarp > 0.001) { vec2 wv = uWarp * vec2(0.49 * cos(p.y * 7.0 + tm * 1.5707963), 0.42 * cos(p.x * 6.0 - tm * 1.5707963)); jp = vec4(1.0, wv.y, wv.x, 1.0); }
  // ondular: o desenho todo balança em ondas (volta igual a cada 4 s de tempo)
  if (uWarp > 0.001) p += uWarp * 0.07 * vec2(sin(p.y * 7.0 + tm * 1.5707963), sin(p.x * 6.0 - tm * 1.5707963));
  // o fundo (o centro, que é o longe) anda mais que a borda
  if (uDepth > 0.001) p -= uLook * uDepth * 0.6 * exp(-1.8 * length(p));
  if (uKind == 0) return tunnel(p);
  if (uKind == 1) return spiral(p);
  if (uKind == 2) return wave(p);
  if (uKind == 3) return squares(p);
  if (uKind == 4) return bulge(q, p);
  if (uKind == 5) return shimmer(q, p);
  if (uKind == 6) return drift(p);
  if (uKind == 7) return swell(p);
  if (uKind == 8) return infinite(p);
  if (uKind == 9) return kaleido(p);
  if (uKind == 10) return moire(p);
  if (uKind == 11) return pulse(p);
  if (uKind == 13) return droste(p);
  if (uKind == 14) return cubes(p);
  if (uKind == 15) return cafe(p);
  if (uKind == 16) return disk(p);
  if (uKind == 17) return bend(p);
  if (uKind == 18) return stereo(p);
  if (uKind == 19) return truchet(p);
  if (uKind == 20) return magnet(p);
  if (uKind == 21) return fraser(p);
  if (uKind == 22) return stairs(p);
  if (uKind == 23) return avesso(p);
  if (uKind == 24) return maze(p);
  if (uKind == 25) return bloom(p);
  if (uKind == 26) return well(p);
  if (uKind == 27) return fans(p);
  if (uKind == 28) return weave(p);
  if (uKind == 29) return floorTiles(p);
  if (uKind == 30) return burst(p);
  return swirl(p);
}

// a cor da paleta (tinta, clara, cores do tema) mais perto, e a seguinte
vec3 palNext(vec3 c) {
  int n = uColN + 2;
  int bi = 0;
  float bd = 1e9;
  for (int i = 0; i < 6; i++) {
    if (i >= n) break;
    vec3 p = i == 0 ? uInk : i == 1 ? uLight : uCols[i - 2];
    float d = dot(p - c, p - c);
    if (d < bd) { bd = d; bi = i; }
  }
  int j = bi + 1 - (bi + 1 >= n ? n : 0);
  return j == 0 ? uInk : j == 1 ? uLight : uCols[j - 2];
}
float lum3(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  float t0 = uTime;
  // Fatias: cada faixa da imagem num momento diferente (e, bagunçadas,
  // um pouco fora do lugar)
  if (uSliceN > 0.5) {
    float sl = floor(frag.y / uRes.y * uSliceN);
    float h = fract(sin(sl * 91.7 + uSeed) * 43758.5);
    t0 -= (uSliceMix == 1 ? h : sl / uSliceN) * uSliceAmt * 8.0;
    if (uSliceMix == 1) frag.x += (h - 0.5) * uSliceAmt * 0.08 * uRes.x * step(0.6, h);
  }
  // rastro: o desenho de agora e três antes (no tempo, em zoom ou girando).
  // Desalinhar: a mesma figura impressa duas vezes fora do registro; onde
  // as duas se cruzam, a mais escura fica por cima (só cores da paleta).
  // Um laço só, com uma chamada só do desenho: o compilador do Windows
  // demora minutos quando o desenho aparece em mais de um lugar
  int E = uTrail > 0.001 ? 4 : 1;
  int M = uMis > 0.001 ? 2 : 1;
  int taps = E > 1 || M > 1 ? min(uTaps, 2) : uTaps;
  int TT = taps * taps;
  int total = E * M * TT;
  float T = float(taps);
  vec2 mid = 0.5 * uRes;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  vec3 cur = vec3(0.0);
  vec3 first = vec3(0.0);
  // limite vindo dos uniforms: com limite fixo o compilador desenrola o laço
  // e copia o desenho inteiro em cada volta (segundos pra abrir a aba)
  for (int n = 0; n < total; n++) {
    int e = n / (M * TT);
    int rem = n - e * M * TT;
    int mi = rem / TT;
    int t = rem - mi * TT;
    int ti = t / taps;
    int tj = t - ti * taps;
    float fe = float(e);
    vec2 fr = frag;
    float te = t0;
    if (uTrailMode == 0) te -= fe * (0.08 + uTrail * 0.3);
    else if (uTrailMode == 1) fr = mid + (frag - mid) / (1.0 + fe * (0.03 + uTrail * 0.09));
    else fr = mid + rot(fe * (0.03 + uTrail * 0.12)) * (frag - mid);
    if (mi == 1) fr += uMis * 0.06 * min(uRes.x, uRes.y) * vec2(cos(0.6 + te * 0.2), sin(0.6 + te * 0.2));
    tm = te;
    cur += shade(fr + (vec2(float(ti), float(tj)) + 0.5) / T - 0.5);
    if (t == TT - 1) {
      vec3 c = cur / float(TT);
      cur = vec3(0.0);
      if (mi == 0) first = c;
      if (mi == M - 1) {
        vec3 outc = M > 1 && lum3(c) < lum3(first) ? c : first;
        float w = e == 0 ? 1.0 : pow(0.25 + uTrail * 0.5, fe);
        acc += w * outc;
        wsum += w;
      }
    }
  }
  vec3 res = acc / wsum;
  if (uPost == 0) { outColor = vec4(res, 1.0); return; }
  if (uPaintOp > 0) {
    float pm = smoothstep(0.3, 0.7, texture(uPaint, gl_FragCoord.xy / uRes).r);
    if (pm > 0.0) {
      vec3 alt = uPaintOp == 2 ? uInk : uPaintOp == 1 ? palNext(res) : (uKind == 23 ? res : palNext(palNext(res)));
      res = mix(res, alt, pm);
    }
  }
  // moldura do pôster: recorte numa forma do Kata, margem e grade fina
  vec2 fc = gl_FragCoord.xy;
  float mn = min(uRes.x, uRes.y);
  if (uCutK >= 0.0 && uShapeN > 0) {
    vec2 lc = (fc - 0.5 * uRes) / (uCutS * mn) + 0.5;
    float inside = 0.0;
    if (lc.x > 0.0 && lc.x < 1.0 && lc.y > 0.0 && lc.y < 1.0) {
      vec2 cell = vec2(mod(uCutK, 4.0), floor(uCutK / 4.0));
      inside = textureLod(uAtlas, (cell + clamp(vec2(lc.x, 1.0 - lc.y), 0.004, 0.996)) * 0.25, 0.0).a;
      // a forma ampliada muitas vezes: borda de ~1 pixel, não uma rampa
      float tpp = ${ATLAS_PX}.0 / (uCutS * mn);
      if (tpp < 1.0) inside = clamp((inside - 0.5) / max(tpp, 0.04) + 0.5, 0.0, 1.0);
    }
    if (uCutInv == 1) inside = 1.0 - inside;
    res = mix(uInk, res, inside);
  }
  float mg = uMargin * mn;
  if (uMargin > 0.0 && (fc.x < mg || fc.y < mg || fc.x > uRes.x - mg || fc.y > uRes.y - mg)) res = uInk;
  if (uGridN > 0.5) {
    vec2 a0 = vec2(mg), a1 = uRes - mg;
    vec2 g = (fc - a0) / (a1 - a0) * uGridN;
    vec2 dg = abs(g - floor(g + 0.5)) * (a1 - a0) / uGridN;
    float lw = max(1.5, mn * 0.0032);
    if (fc.x >= a0.x - lw && fc.x <= a1.x + lw && fc.y >= a0.y - lw && fc.y <= a1.y + lw) res = mix(res, uLight, 1.0 - smoothstep(lw * 0.5 - 0.5, lw * 0.5 + 0.5, min(dg.x, dg.y)));
  }
  if (uTextOp > 0) {
    float tk = texture(uText, gl_FragCoord.xy / uRes).r;
    if (uTextOp == 1) res = mix(res, uTextCol, tk);
    else if (uTextOp == 2) res = mix(uTextCol, res, tk);
    else if (uTextOp == 3) res = mix(res, uInk, tk);
    else res = mix(res, palNext(palNext(res)), tk);
  }
  outColor = vec4(res, 1.0);
}`;

// Misturar duas figuras: cada uma é desenhada sozinha numa imagem e este
// programa, bem barato, junta as duas. Pincel, moldura e texto são os mesmos
// do desenho normal (o trecho é copiado de lá), aplicados depois da mistura
const between = (a, b) => FRAG.slice(FRAG.indexOf(a), FRAG.indexOf(b, FRAG.indexOf(a)));
const MIX_FRAG = `#version 300 es
precision highp float;
${between('uniform vec2 uRes;', 'const float PI')}
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uC;
uniform int uMixWay;     // 1 inverte, 2 metades, 3 xadrez, 4 dentro da forma, 5 no tempo
uniform float uMixN;     // quantas faixas, casas ou formas
uniform float uMixAng;   // ângulo do corte
uniform float uMixK;     // qual forma
uniform float uMixT;     // no tempo: quanto já virou (0 a 1)
${between('// a cor da paleta (tinta', 'void main()')}
void main() {
  vec2 fr = gl_FragCoord.xy;
  ivec2 at = ivec2(fr);
  float mnR = min(uRes.x, uRes.y);
  vec3 a = texelFetch(uA, at, 0).rgb;
  vec3 res = a;
  vec2 q = (fr - 0.5 * uRes) / mnR; // o lado curto vai de -0.5 a 0.5
  if (uMixWay == 1) {
    vec3 b = texelFetch(uB, at, 0).rgb;
    vec3 ax = uLight - uInk;
    float m = clamp(dot(b - uInk, ax) / max(dot(ax, ax), 1e-4), 0.0, 1.0);
    res = mix(a, texelFetch(uC, at, 0).rgb, smoothstep(0.35, 0.65, m));
  } else if (uMixWay == 2) {
    // duas metades, ou várias faixas alternadas, no ângulo escolhido
    vec2 dir = vec2(cos(uMixAng), sin(uMixAng));
    float len = (abs(dir.x) * uRes.x + abs(dir.y) * uRes.y) / mnR;
    float x = (dot(q, dir) / len + 0.5) * uMixN;
    float px = uMixN / (len * mnR);
    float e = abs(fract(x + 0.5) - 0.5);      // distância do corte mais perto
    float odd = mod(floor(x), 2.0);
    float side = clamp(0.5 + e / px * (odd > 0.5 ? 1.0 : -1.0), 0.0, 1.0);
    if (x < 0.5) side = 0.0;                   // a borda da imagem não é corte
    if (x > uMixN - 0.5) side = mod(uMixN - 1.0, 2.0);
    res = mix(a, texelFetch(uB, at, 0).rgb, side);
  } else if (uMixWay == 3 || uMixWay == 5) {
    // casas inteiras: o lado comprido também fecha certo
    vec2 n = max(vec2(1.0), floor(uRes / mnR * uMixN + 0.5));
    vec2 g = fr / uRes * n;
    vec2 id = floor(g);
    if (uMixWay == 3) {
      if (mod(id.x + id.y, 2.0) > 0.5) res = texelFetch(uB, at, 0).rgb;
    } else if (uMixT > 0.0) {
      // casa por casa, numa onda na diagonal
      vec2 w = id / max(n - 1.0, 1.0);
      float dl = (w.x + 1.0 - w.y) * 0.5;
      float k = clamp(uMixT * 2.0 - dl, 0.0, 1.0);
      // um losango cresce no meio da casa até cobrir ela inteira
      vec2 l = abs(g - id - 0.5);
      float e = 1.42 * max(n.x / uRes.x, n.y / uRes.y);
      float m = k <= 0.0 ? 0.0 : k >= 1.0 ? 1.0 : clamp((k - l.x - l.y) / e + 0.5, 0.0, 1.0);
      res = mix(a, texelFetch(uB, at, 0).rgb, m);
    }
  } else if (uMixWay == 4 && uShapeN > 0) {
    vec2 g = q * uMixN + (mod(uMixN, 2.0) > 0.5 ? 0.5 : 0.0);
    vec2 id = floor(g), c = g - id - 0.5;
    float t4 = mod(id.x + id.y, 4.0);
    if (uMixN > 1.5) {
      if (t4 == 1.0) c = vec2(-c.y, c.x);
      else if (t4 == 2.0) c = -c;
      else if (t4 == 3.0) c = vec2(c.y, -c.x);
    }
    c = c / (uMixN > 1.5 ? 1.0 : 0.94) + 0.5;
    float m = 0.0;
    if (c.x > 0.0 && c.y > 0.0 && c.x < 1.0 && c.y < 1.0) {
      vec2 cell = vec2(mod(uMixK, 4.0), floor(uMixK / 4.0));
      m = textureLod(uAtlas, (cell + clamp(vec2(c.x, 1.0 - c.y), 0.004, 0.996)) * 0.25, 0.0).a;
      float tpp = ${ATLAS_PX}.0 * uMixN / mnR;
      if (tpp < 1.0) m = clamp((m - 0.5) / max(tpp, 0.04) + 0.5, 0.0, 1.0);
    }
    res = mix(a, texelFetch(uB, at, 0).rgb, m);
  }
${FRAG.slice(FRAG.indexOf('  if (uPaintOp > 0) {'), FRAG.lastIndexOf('  outColor = vec4(res, 1.0);'))}
  outColor = vec4(res, 1.0);
}`;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// a cor do tema (nunca um cinza inventado) mais perto do meio entre a
// clara e a escura: a junta das Linhas tortas
function lum(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function midColor(pal, roles) {
  const target = (lum(roles.light) + lum(roles.ink)) / 2;
  const cols = themeColors(pal);
  return cols.reduce((best, c) => (Math.abs(lum(c) - target) < Math.abs(lum(best) - target) ? c : best), cols[0] || roles.light);
}

// Disco infinito: quadrados com q em cada canto (só dá com q ≥ 5). O lado
// de cada quadrado é um círculo que cruza a borda do disco em ângulo reto
// Escada sem fim: onde a volta cai na tela, pra centralizar e caber
function stairBox(A) {
  const C = A - 4;
  const N = 2 * A + 2 * C;
  const cs = Math.sqrt(3) / 2;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < N; i++) {
    const c = i < C ? [i, 0] : i < 2 * C ? [C, i - C] : i < 2 * C + A ? [C - (i - 2 * C), C] : [C - A, C - (i - 2 * C - A)];
    const z = (i * -4) / N;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]])
      for (const dz of [0, -1.4]) {
        const X = (c[0] + dx - c[1] - dy) * cs;
        const Y = z + dz - (c[0] + dx + c[1] + dy) * 0.5;
        x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
      }
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2, 1.75 / Math.max(x1 - x0, y1 - y0)];
}

// casas de p lados, q em cada canto: só existe com (p-2)(q-2) > 4
export function diskMinQ(p) {
  return p === 3 ? 7 : p === 6 ? 4 : 5;
}
function diskGeometry(p, q) {
  const a = Math.PI / p;
  const qq = Math.max(diskMinQ(p), Math.min(diskMinQ(p) + 3, q));
  const b = Math.PI / qq;
  const R = Math.acosh(1 / Math.tan(a) / Math.tan(b));
  const rv = Math.tanh(R / 2);
  const c = (rv * rv + 1) / (2 * rv * Math.cos(a));
  const kv = (2 * rv) / (1 + rv * rv);
  // a forma fica num quadrado dentro da casa (menor nos triângulos)
  const inr = kv * Math.cos(a);
  return { c, r: Math.sqrt(c * c - 1), s: inr * (p === 3 ? 0.62 : p === 6 ? 0.92 : 1) };
}

// Labirinto: as cores saem do tema. Os dois lados do caminho em duas cores,
// o corredor na tinta e o rastro na cor que sobra
function mazeColors(pal, roles, o) {
  const { ink, light } = roles;
  const ring = [light, ...themeColors(pal).filter((c) => c.toLowerCase() !== light.toLowerCase())];
  const k = (o.colorShift || 0) % ring.length;
  const R = [...ring.slice(k), ...ring.slice(0, k)];
  const waves = o.mazeFill === 'waves';
  let cor = ink;
  let a = R[1] || R[0];
  let b = R[2] || a;
  let trail = R.length > 1 ? R[0] : ink;
  let shape = R.length > 1 ? ink : R[0];
  if (o.colorMode === 'two') [a, b, trail, shape] = [light, light, ink, light];
  else if (o.colorMode === 'colors' && R.length > 2) {
    cor = R[R.length - 1];
    if (R.length === 3) b = a;
    shape = cor;
  }
  // sem o caminho à mostra, duas cores entregariam a resposta
  if (o.mazePath === false) b = a;
  let v = [cor];
  if (waves) {
    v = o.colorMode === 'two' ? [light, ink] : R.slice(1).length > 1 ? R.slice(1, 5) : [...R.slice(1), ink];
    a = b = o.colorMode === 'two' ? midColor(pal, roles) : ink;
    if (o.colorMode === 'two') [trail, shape] = [ink, light];
  }
  let c = [cor, cor, a, b];
  if (o.invert) {
    if (waves) c = [cor, cor, light, light];
    else c = [a, b, cor, cor];
    if (o.colorMode === 'two') [trail, shape] = [light, ink];
  }
  return { c: [...c, trail].flatMap(hexToRgb), shape: hexToRgb(shape), v: v.slice(0, 4).flatMap(hexToRgb), n: waves ? Math.min(4, v.length) : 0 };
}

// tamanho do labirinto na tela, em unidades da figura (lado curto = 2)
export function mazeBox(m, w, aspect) {
  if (m.shape === 'square') {
    const [cols, rows] = m.size;
    return [cols, rows, (2 * Math.max(1, aspect)) / (cols + w), (2 * Math.max(1, 1 / aspect)) / (rows + w)];
  }
  const R = m.size[0];
  const u = m.shape === 'round' ? 0.97 / (R + 1 + w / 2) : 1.94 / (2 * R + 1 + w);
  return [R, 0, u, u];
}
export const mazeWall = (mortar) => 0.15 + 0.6 * Math.max(0, Math.min(1, (mortar ?? 30) / 100));
export const mazeSize = (density) => Math.max(4, Math.round(density * 0.5));

// figuras em que mudar a ordem das cores não troca o claro pelo escuro: na
// mistura Inverte, elas trocam a tinta pela clara
// (nas de listra lisa, a ordem das cores; nas de casas, a forma pelo fundo)
const SEQ_KINDS = new Set(['tunnel', 'spiral', 'wave', 'squares', 'bulge', 'shimmer', 'bend']);
const FLIP_INK = new Set(['stairs', 'fraser', 'cubes', 'truchet', 'avesso', 'moire', 'maze', 'drift', 'bloom', 'well', 'fans', 'weave', 'burst']);

// um programa por figura: com as 23 juntas num shader só, o compilador do
// Windows levava ~15 s pra abrir a aba (cresce muito mais rápido que o
// código); cada figura sozinha compila em ~0,2 s, na primeira vez que abre
const DISPATCH_A = '  if (uKind == 0) return tunnel(p);';
const DISPATCH_B = '  return swirl(p);\n}';
function fragFor(kind) {
  const i = FRAG.indexOf(DISPATCH_A);
  const j = FRAG.indexOf(DISPATCH_B, i);
  const block = FRAG.slice(i, j);
  const n = Math.max(0, KINDS.indexOf(kind));
  const m = block.match(new RegExp('uKind == ' + n + '\\) return ([^;]+);'));
  const call = m ? m[1] : 'swirl(p)';
  return FRAG.slice(0, i) + '  return ' + call + ';\n}' + FRAG.slice(j + DISPATCH_B.length);
}

// Misturar no tempo: segundos (no Médio) que cada figura fica
export const TURN_SECS = 3;
export const turnKinds = (o) => [o.kind, o.mixKind, o.mixKind3, o.mixKind4].filter((k) => KINDS.includes(k));
// nestas, a torção no meio é forte demais pra segunda figura
const TWISTS = new Set(['tunnel', 'spiral', 'wave', 'squares', 'kaleido', 'swirl']);
// quanto dura o vídeo pra emendar: o Labirinto e a troca de figuras têm a
// própria volta; as outras se fundem no fim
export function loopSeconds(o) {
  if (o.mixOn && o.mixWay === 'turns') return (turnKinds(o).length * TURN_SECS) / o.speed;
  if (o.kind === 'maze' || (o.mixOn && o.mixKind === 'maze')) return MAZE_PERIOD / o.speed;
  return o.vidSecs || 6;
}

export function createIllusionEngine(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('WebGL2 indisponível');
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vert = compile(gl.VERTEX_SHADER, VERT);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const programs = new Map();
  let U = {};
  let curProg = null;
  // começa a compilar sem esperar (com KHR_parallel_shader_compile o
  // navegador compila em outra linha; o status só é lido no primeiro uso)
  function startProgram(kind) {
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, kind === 'mix' ? MIX_FRAG : fragFor(kind));
    gl.compileShader(fs);
    const prog = gl.createProgram();
    gl.attachShader(prog, vert);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    const P = { prog, fs, U: null };
    programs.set(kind, P);
    return P;
  }
  function useKind(kind) {
    let P = programs.get(kind) || startProgram(kind);
    if (P.failed) return false;
    if (!P.U) {
      // figura que não compila nesta placa: avisa uma vez e fica no último
      // quadro bom (jogar erro a cada quadro matava a animação e enchia de aviso)
      if (!gl.getProgramParameter(P.prog, gl.LINK_STATUS)) {
        P.failed = true;
        throw new Error(gl.getShaderInfoLog(P.fs) || gl.getProgramInfoLog(P.prog));
      }
      const loc = {};
      for (const n of UNIFORMS) loc[n] = gl.getUniformLocation(P.prog, n);
      P.U = loc;
      gl.useProgram(P.prog);
      curProg = P.prog;
      gl.uniform1i(loc.uAtlas, 0);
      if (loc.uPaint) gl.uniform1i(loc.uPaint, 2);
      if (loc.uText) gl.uniform1i(loc.uText, 3);
      if (loc.uA) gl.uniform1i(loc.uA, 4);
      if (loc.uB) gl.uniform1i(loc.uB, 5);
      if (loc.uC) gl.uniform1i(loc.uC, 6);
      if (loc.uMz) gl.uniform1i(loc.uMz, 7);
      if (loc.uMzP) gl.uniform1i(loc.uMzP, 8);
    }
    if (curProg !== P.prog) {
      gl.useProgram(P.prog);
      curProg = P.prog;
    }
    U = P.U;
    return true;
  }
  const UNIFORMS = ['uRes', 'uTime', 'uKind', 'uCenter', 'uDensity', 'uTwist', 'uWave', 'uChecker', 'uRepeat', 'uTaps', 'uSeq', 'uSeqN', 'uMean', 'uInk', 'uLight', 'uDriftBg', 'uDriftBody', 'uAtlas', 'uShapeN', 'uShapes', 'uSeed', 'uMode', 'uCols', 'uColN', 'uColOff', 'uShapeSize', 'uRhythm', 'uShapeTurn', 'uInvert', 'uInfK', 'uInfR', 'uInfTurn', 'uLook', 'uTilt', 'uDepth', 'uArms', 'uFlip', 'uMortar', 'uMid', 'uTrail', 'uDiskC', 'uDiskR', 'uDiskS', 'uHidden', 'uDiskP', 'uTrailMode', 'uSliceN', 'uSliceAmt', 'uSliceMix', 'uMis', 'uSteps', 'uStairBox', 'uZoom', 'uAvFlip', 'uAvFreq', 'uAvSplit', 'uAvFaces', 'uAvColor', 'uAvEdge', 'uPtr', 'uPaint', 'uPaintOp', 'uWarp', 'uText', 'uTextOp', 'uTextCol', 'uCutK', 'uCutS', 'uCutInv', 'uMargin', 'uGridN', 'uPost', 'uMz', 'uMzP', 'uMzK', 'uMzBox', 'uMzW', 'uMzL', 'uMzC', 'uMzS', 'uMzV', 'uMzVN', 'uA', 'uB', 'uC', 'uMixWay', 'uMixN', 'uMixAng', 'uMixK', 'uMixT'];
  try {
    useKind('spiral');
  } catch (err) {
    // sem nem a primeira figura: solta o contexto antes de desistir
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    throw err;
  }
  // as outras figuras compilam aos poucos, em segundo plano
  const parallel = !!gl.getExtension('KHR_parallel_shader_compile');
  let warmTimer = 0;
  function warmNext() {
    warmTimer = 0;
    if (!parallel || gl.isContextLost()) return;
    const k = KINDS.find((x) => !programs.has(x));
    if (!k) return;
    startProgram(k);
    warmTimer = setTimeout(warmNext, 120);
  }
  warmTimer = setTimeout(warmNext, 600);

  // pincel: uma imagem pequena em preto e vermelho, na proporção do quadro.
  // Fica em coordenadas de 0 a 1, então vale pra qualquer tamanho de PNG
  const paintCv = document.createElement('canvas');
  paintCv.width = 640;
  paintCv.height = 640;
  const paintCtx = paintCv.getContext('2d');
  let paintDirty = true;
  let paintUsed = false;
  const paintTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, paintTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // a pintura como foi feita, antes de ajustar à proporção (ver fitPaint)
  let paintSrc = null;
  function clearPaint() {
    paintSrc = null;
    paintCtx.fillStyle = '#000';
    paintCtx.fillRect(0, 0, paintCv.width, paintCv.height);
    paintDirty = true;
    paintUsed = false;
  }
  clearPaint();
  function uploadPaint() {
    if (!paintDirty) return;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintCv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
    paintDirty = false;
  }
  // x, y de 0 a 1 (y pra baixo, como na tela); r em fração da largura
  let lastPaint = null;
  function paintAt(x, y, r, erase, start) {
    const W = paintCv.width;
    const Hh = paintCv.height;
    paintCtx.strokeStyle = paintCtx.fillStyle = erase ? '#000' : '#f00';
    paintCtx.lineCap = 'round';
    paintCtx.lineWidth = r * 2 * W;
    const px = x * W;
    const py = y * Hh;
    paintCtx.beginPath();
    if (start || !lastPaint) paintCtx.arc(px, py, r * W, 0, Math.PI * 2), paintCtx.fill();
    else paintCtx.moveTo(lastPaint[0], lastPaint[1]), paintCtx.lineTo(px, py), paintCtx.stroke();
    lastPaint = [px, py];
    paintSrc = null;
    paintDirty = true;
    if (!erase) paintUsed = true;
    if (!playing && !rec) draw(tPaused);
  }
  function endPaint() {
    lastPaint = null;
  }
  // a imagem do pincel acompanha a proporção do quadro
  function fitPaint(w, h) {
    const nh = Math.round((640 * h) / Math.max(1, w));
    if (paintCv.height === nh) return;
    // sempre a partir da pintura como foi feita: arrastar a janela chama isto
    // dezenas de vezes e reamostrar o resultado anterior borrava as bordas
    if (!paintSrc) {
      paintSrc = document.createElement('canvas');
      paintSrc.width = paintCv.width;
      paintSrc.height = paintCv.height;
      paintSrc.getContext('2d').drawImage(paintCv, 0, 0);
    }
    paintCv.height = nh;
    paintCtx.fillStyle = '#000';
    paintCtx.fillRect(0, 0, 640, nh);
    paintCtx.drawImage(paintSrc, 0, 0, 640, nh);
    paintDirty = true;
  }

  // pintura em texto curto (pro link e pros presets): 128 colunas, 1 bit por
  // casa, em sequências de mesmo valor. full = na resolução toda (pro
  // histórico: voltar não pode borrar a pintura)
  function getPaint(full = false) {
    if (!paintUsed) return null;
    const W = full ? paintCv.width : 128;
    const H = Math.max(1, Math.round((W * paintCv.height) / paintCv.width));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
    x.drawImage(paintCv, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const runs = [];
    let cur = 0;
    let n = 0;
    for (let i = 0; i < W * H; i++) {
      const b = d[i * 4] > 127 ? 1 : 0;
      if (b === cur) n++;
      else runs.push(n.toString(36)), (cur = b), (n = 1);
    }
    runs.push(n.toString(36));
    return W + 'x' + H + ':' + runs.join('.');
  }
  function setPaint(str) {
    clearPaint();
    const m = /^(\d+)x(\d+):(.*)$/.exec(str || '');
    if (!m) return;
    const W = +m[1];
    const H = +m[2];
    // link vindo de fora: tamanho absurdo travaria a aba
    if (W < 1 || H < 1 || W > 1024 || H > 1024) return;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
    const img = x.createImageData(W, H);
    let i = 0;
    let b = 0;
    for (const r of m[3].split('.')) {
      const n = parseInt(r, 36) || 0;
      for (let k = 0; k < n && i < W * H; k++, i++) {
        img.data[i * 4] = b ? 255 : 0;
        img.data[i * 4 + 3] = 255;
      }
      b = 1 - b;
    }
    x.putImageData(img, 0, 0);
    paintCtx.imageSmoothingEnabled = true;
    if (W === paintCv.width && H === paintCv.height) paintCtx.drawImage(c, 0, 0);
    else paintCtx.drawImage(c, 0, 0, paintCv.width, paintCv.height);
    paintUsed = true;
    paintDirty = true;
    if (!playing && !rec) draw(tPaused);
  }

  // texto do pôster: desenhado numa imagem do tamanho da tela, refeita só
  // quando o texto, o tamanho ou o quadro mudam
  const textCv = document.createElement('canvas');
  const textCtx = textCv.getContext('2d');
  let textKey = '';
  let textOn = false;
  const textTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, textTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.activeTexture(gl.TEXTURE0);
  let fontReady = false;
  document.fonts?.load('700 100px "Space Grotesk"').then(() => {
    fontReady = true;
    textKey = '';
    if (!playing && !rec) draw(tPaused);
  });
  function ensureText() {
    const txt = (opts.text || '').trim();
    textOn = !!txt && opts.textOp && opts.textOp !== 'none';
    if (!textOn) return;
    const W = canvas.width;
    const H = canvas.height;
    const key = [txt, opts.textSize, opts.textPos, opts.textAlign, W, H, fontReady].join('|');
    if (key === textKey) return;
    textKey = key;
    textCv.width = W;
    textCv.height = H;
    textCtx.fillStyle = '#000';
    textCtx.fillRect(0, 0, W, H);
    const lines = txt.toUpperCase().split(/\n/);
    const pad = Math.min(W, H) * 0.06;
    // o maior tamanho em que a linha mais longa cabe na largura
    textCtx.font = '700 100px "Space Grotesk", sans-serif';
    const widest = Math.max(...lines.map((l) => textCtx.measureText(l).width), 1);
    let px = (100 * (W - 2 * pad)) / widest;
    px = Math.min(px, ((H - 2 * pad) / lines.length) * 1.1);
    px *= (opts.textSize ?? 100) / 100;
    const lh = px * 0.98;
    textCtx.font = '700 ' + px + 'px "Space Grotesk", sans-serif';
    textCtx.fillStyle = '#f00';
    textCtx.textBaseline = 'alphabetic';
    const align = opts.textAlign || 'center';
    textCtx.textAlign = align;
    const x = align === 'left' ? pad : align === 'right' ? W - pad : W / 2;
    const block = lh * lines.length;
    const pos = opts.textPos || 'middle';
    let y0 = pos === 'top' ? pad : pos === 'bottom' ? H - pad - block : (H - block) / 2;
    lines.forEach((l, i) => textCtx.fillText(l, x, y0 + lh * (i + 1) - lh * 0.12));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.activeTexture(gl.TEXTURE0);
  }

  // imagem das formas (atlas.js); refeita só quando as formas do tema mudam
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  let atlasKey = '';
  let shapeN = 0;
  let atlasJob = 0;
  function ensureAtlas(allowed, defs) {
    const keys = atlasKeys(allowed, defs || undefined);
    const key = keys.join(',') + formsKey();
    if (key === atlasKey) return;
    atlasKey = key;
    const job = ++atlasJob;
    buildAtlas(keys, defs || undefined, ATLAS_PX)
      .then((img) => {
        if (job !== atlasJob || !gl) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        shapeN = keys.length;
        draw(time());
      })
      .catch((err) => console.error('Ilusão: formas', err));
  }

  // Labirinto: feito uma vez por sorteio e guardado (a mistura pode pedir dois)
  const mazes = new Map();
  function mazeFor(o, aspect) {
    const from = o.mazePick ? o.mazeFrom : null;
    const to = o.mazePick ? o.mazeTo : null;
    const n = mazeSize(o.density);
    const w = mazeWall(o.mortar);
    const sq = !['round', 'hex'].includes(o.mazeShape);
    const key = [o.mazeShape, n, sq ? aspect.toFixed(3) : 1, o.mazeSeed, from, to].join('|');
    let m = mazes.get(key);
    if (!m) {
      const cfg = { shape: o.mazeShape || 'square', n, aspect: sq ? aspect : 1, seed: o.mazeSeed || 1 };
      // os pontos escolhidos vêm em unidades da figura; aqui viram casas
      const cell = (p) => {
        if (!p) return null;
        const [c, r, ux, uy] = mazeBox(mazeDims(cfg), w, cfg.aspect);
        return sq ? [p[0] / ux + c / 2, p[1] / uy + r / 2] : [p[0] / ux, p[1] / uy];
      };
      m = buildMaze({ ...cfg, from: cell(from), to: cell(to) });
      const mk = (unit, inner, w2, h2, fmt, type, data) => {
        const tx = gl.createTexture();
        gl.activeTexture(unit);
        gl.bindTexture(gl.TEXTURE_2D, tx);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, w2, h2, 0, fmt, type, data);
        return tx;
      };
      m.tex = mk(gl.TEXTURE7, gl.RGBA16UI, m.w, m.h, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, m.data);
      m.ptex = mk(gl.TEXTURE8, gl.RGBA32F, m.pw, m.ph, gl.RGBA, gl.FLOAT, m.points);
      gl.activeTexture(gl.TEXTURE0);
      // arrastar um controle faz vários: só os últimos ficam
      if (mazes.size > 5) {
        const [k0, old] = mazes.entries().next().value;
        gl.deleteTexture(old.tex);
        gl.deleteTexture(old.ptex);
        mazes.delete(k0);
      }
    } else mazes.delete(key);
    mazes.set(key, m);
    return m;
  }
  let lastWall = [0, 0, 0];
  function setMaze(o, pal, roles) {
    const aspect = o.repeat > 1 ? 1 : canvas.width / canvas.height;
    const m = mazeFor(o, aspect);
    const w = mazeWall(o.mortar);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, m.ptex);
    gl.activeTexture(gl.TEXTURE0);
    const c = mazeColors(pal, roles, o);
    lastWall = c.c.slice(0, 3);
    gl.uniform1i(U.uMzK, { square: 0, round: 1, hex: 2 }[m.shape]);
    gl.uniform4fv(U.uMzBox, mazeBox(m, w, aspect));
    gl.uniform1f(U.uMzW, w);
    gl.uniform1f(U.uMzL, o.mazePath === false ? 0 : m.length);
    gl.uniform3fv(U.uMzC, c.c);
    gl.uniform3fv(U.uMzS, c.shape);
    gl.uniform3fv(U.uMzV, c.v);
    gl.uniform1f(U.uMzVN, c.n);
  }

  // o labirinto da tela, pra jogar por cima dele
  function mazeNow() {
    const aspect = canvas.width / canvas.height;
    const m = mazeFor(opts, aspect);
    const [, , ux, uy] = mazeBox(m, mazeWall(opts.mortar), aspect);
    const [r, g, b] = lastWall;
    const hex = (v) => Math.round(v * 255).toString(16).padStart(2, '0');
    return { m, unit: [ux, uy], wall: '#' + hex(r) + hex(g) + hex(b) };
  }

  // Misturar: cada figura vai pra uma imagem do tamanho do quadro. Só existem
  // com a mistura ligada; ao desligar, somem
  const passes = [null, null, null];
  function passTarget(i) {
    const W = canvas.width;
    const H = canvas.height;
    const P = (passes[i] ||= { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 });
    gl.activeTexture(gl.TEXTURE4 + i);
    gl.bindTexture(gl.TEXTURE_2D, P.tex);
    if (P.w !== W || P.h !== H) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      P.w = W;
      P.h = H;
    }
    // desenhar numa imagem ligada pra leitura é proibido: solta antes
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, P.tex, 0);
  }
  function dropPasses() {
    passes.forEach((P, i) => {
      if (!P) return;
      gl.deleteTexture(P.tex);
      gl.deleteFramebuffer(P.fb);
      passes[i] = null;
    });
  }

  let opts = { kind: 'spiral', density: 24, twist: 0, wave: 'curve', checker: false, repeat: 1, colorMode: 'ink', speed: 1, reverse: false, motion: true, center: [0, 0], palette: null, shapesOn: true, shapes: [], seed: 1, colorShift: 0, shapeSize: 100, shapeRhythm: 'row', shapeTurn: true, invert: false, infCells: 4, infStep: 2, infTurn: 0, look: [0, 0], tilt: 40, depth: 40, lookOn: false, arms: 2, cubeFlip: 'wave', mortar: 30, trail: 0, diskQ: 5, hidden: 0, diskP: 4, trailMode: 'time', slices: 0, sliceN: 12, sliceMix: 'steps', misreg: 0, steps: 7, zoom: 100, avFlip: 'noise', avFreq: 60, avSplit: 1, avFaces: false, avColor: 'row', avEdge: 0, paintOp: 'invert', warp: 0, mixOn: false };
  let ptr = [0, 0];
  // o olhar anda suave até onde o mouse está
  let lookCur = [0, 0];
  let lookTo = [0, 0];
  let lookRaf = 0;
  let raf = 0;
  let t0 = performance.now();
  let tPaused = 0; // tempo parado (pra retomar de onde estava)
  let playing = false;

  function time() {
    return playing ? (performance.now() - t0) / 1000 : tPaused;
  }

  const finish = createFinish(gl);
  function draw(t, taps = 2) {
    if (!opts.palette) return;
    if (drawArt(t, taps) === false) return;
    // gravando, uma volta do acabamento por vídeo: o fim emenda no começo
    finish(opts, rec ? (t - rec.t0) / rec.D : t / 8, !!opts.motion);
  }
  function drawArt(t, taps) {
    if (!rec) {
      lookCur[0] += (lookTo[0] - lookCur[0]) * 0.16;
      lookCur[1] += (lookTo[1] - lookCur[1]) * 0.16;
    }
    ensureText();
    if (!opts.mixOn) {
      if (passes[0]) dropPasses();
      return drawFigure(opts, t, taps);
    }
    drawMix(t, taps);
  }
  // a segunda figura: a mesma peça com outro desenho. As cores começam uma à
  // frente, senão as duas se confundiam onde se encontram
  const second = (o, kind) => ({ ...o, kind, density: o.mixDensity ?? 20, twist: TWISTS.has(kind) ? 0.35 : 0.5, colorShift: (o.colorShift || 0) + 1 });
  function drawMix(t, taps) {
    const o = opts;
    const way = { invert: 1, halves: 2, checker: 3, shape: 4, turns: 5 }[o.mixWay] ?? 1;
    let ok;
    let k = 0;
    const pass = (i, fig, extra) => {
      passTarget(i);
      ok = drawFigure(fig, t, taps, { pass: true, ...extra }) !== false && ok !== false;
    };
    if (way === 5) {
      const list = turnKinds(o);
      const ph = (t * o.speed * (o.reverse ? -1 : 1)) / TURN_SECS;
      const i = Math.floor(ph);
      const f = ph - i;
      k = Math.max(0, (f - 0.6) / 0.4);
      const fig = (n) => {
        const j = ((n % list.length) + list.length) % list.length;
        return j === 0 ? o : { ...second(o, list[j]), colorShift: (o.colorShift || 0) + j };
      };
      pass(0, fig(i));
      if (k > 0) pass(1, fig(i + 1));
    } else {
      pass(0, o);
      const b = second(o, o.mixKind);
      if (way === 1) {
        // a segunda vira só um molde: lisa e em duas cores, pra se ler
        pass(1, { ...b, colorMode: 'two', colorShift: 0, invert: false, shapesOn: false, mazePath: false, mazeFill: 'sides' }, { mask: true });
        const flip = o.colorMode === 'two' || FLIP_INK.has(o.kind);
        const plain = !o.shapesOn && SEQ_KINDS.has(o.kind);
        pass(2, flip ? o : plain ? { ...o, colorShift: (o.colorShift || 0) + 1 } : { ...o, invert: !o.invert }, { flip });
      } else pass(1, b);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (ok === false || !useKind('mix')) return;
    for (let i = 0; i < 3; i++)
      if (passes[i]) {
        gl.activeTexture(gl.TEXTURE4 + i);
        gl.bindTexture(gl.TEXTURE_2D, passes[i].tex);
      }
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.uMixWay, way);
    gl.uniform1f(U.uMixN, Math.max(way === 2 ? 2 : 1, Math.min(12, o.mixN || 2)));
    gl.uniform1f(U.uMixAng, ((o.mixAngle || 0) * Math.PI) / 180);
    gl.uniform1f(U.uMixK, Math.min(Math.max(1, shapeN), o.mixShape || 1) - 1);
    gl.uniform1f(U.uMixT, k);
    drawFigure(o, t, 1, { mix: true });
  }

  // desenha uma figura (ou, com mix, só junta as que já foram desenhadas)
  function drawFigure(opts, t, taps, { pass = false, mask = false, flip = false, mix = false } = {}) {
    const pal = opts.palette;
    if (!mix && !useKind(opts.kind)) return false;
    const sq = buildSequence(pal, opts.colorMode).slice(0, MAX_SEQ);
    const flat = new Float32Array(MAX_SEQ * 3);
    const mean = [0, 0, 0];
    sq.forEach((c, i) => {
      const rgb = hexToRgb(c);
      flat.set(rgb, i * 3);
      rgb.forEach((v, j) => (mean[j] += v / sq.length));
    });
    const roles = driftRoles(pal);
    // máscara da mistura: só tinta e clara, sem cor no meio do caminho
    if (mask) Object.assign(roles, { bg: roles.ink, body: roles.light });
    const mid = mask ? roles.ink : midColor(pal, roles);
    if (flip) {
      Object.assign(roles, { ink: roles.light, light: roles.ink, bg: roles.body, body: roles.bg });
      if (opts.colorMode === 'two' && sq.length === 2) flat.set([...hexToRgb(sq[1]), ...hexToRgb(sq[0])]);
    }
    gl.uniform1i(U.uPost, pass ? 0 : 1);
    if (opts.kind === 'maze' && !mix) setMaze(opts, pal, roles);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    const dir = opts.reverse ? -1 : 1;
    gl.uniform1f(U.uTime, t * opts.speed * dir);
    gl.uniform1i(U.uKind, Math.max(0, KINDS.indexOf(opts.kind)));
    gl.uniform2f(U.uCenter, opts.center[0], opts.center[1]);
    gl.uniform1f(U.uDensity, opts.density);
    gl.uniform1f(U.uZoom, Math.max(0.01, (opts.zoom ?? 100) / 100));
    gl.uniform1i(U.uAvFlip, { still: 0, rings: 1, lines: 2, noise: 3, mouse: 4, alt: 5 }[opts.avFlip] ?? 3);
    gl.uniform1f(U.uAvFreq, (opts.avFreq ?? 60) / 100);
    gl.uniform1i(U.uAvSplit, Math.max(0, Math.min(2, opts.avSplit ?? 0)));
    gl.uniform1i(U.uAvFaces, opts.avFaces ? 1 : 0);
    gl.uniform1i(U.uAvColor, { row: 0, cube: 1, one: 2 }[opts.avColor] ?? 0);
    gl.uniform1f(U.uAvEdge, (opts.avEdge ?? 0) / 100);
    gl.uniform2f(U.uPtr, ptr[0], ptr[1]);
    gl.uniform1i(U.uPaintOp, paintUsed ? { none: 0, swap: 1, bg: 2, invert: 3 }[opts.paintOp] ?? 0 : 0);
    gl.uniform1f(U.uWarp, (opts.warp ?? 0) / 100);
    gl.uniform1f(U.uCutK, opts.cut > 0 && shapeN > 0 ? Math.min(shapeN, opts.cut) - 1 : -1);
    gl.uniform1f(U.uCutS, (opts.cutSize ?? 90) / 100);
    gl.uniform1i(U.uCutInv, opts.cutInvert ? 1 : 0);
    gl.uniform1f(U.uMargin, (opts.margin ?? 0) / 100);
    gl.uniform1f(U.uGridN, opts.grid ?? 0);
    gl.uniform1i(U.uTextOp, textOn ? { over: 1, inside: 2, cut: 3, invert: 4 }[opts.textOp] ?? 0 : 0);
    gl.uniform3fv(U.uTextCol, hexToRgb(opts.textColor || '#f2ecc8'));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    uploadPaint();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(U.uTwist, opts.twist);
    gl.uniform1i(U.uWave, opts.wave === 'zigzag' ? 1 : 0);
    gl.uniform1i(U.uChecker, (opts.kind === 'moire' ? opts.moireMix !== 'lines' : opts.checker) ? 1 : 0);
    gl.uniform1i(U.uRepeat, opts.kind === 'stereo' ? 1 : opts.repeat);
    gl.uniform1i(U.uTaps, taps);
    gl.uniform3fv(U.uSeq, flat);
    gl.uniform1i(U.uSeqN, sq.length);
    gl.uniform3fv(U.uMean, mean);
    gl.uniform3fv(U.uInk, hexToRgb(roles.ink));
    gl.uniform3fv(U.uLight, hexToRgb(roles.light));
    gl.uniform3fv(U.uDriftBg, hexToRgb(roles.bg));
    gl.uniform3fv(U.uDriftBody, hexToRgb(roles.body));
    gl.uniform1i(U.uShapes, opts.shapesOn && shapeN > 0 ? 1 : 0);
    gl.uniform1i(U.uShapeN, shapeN);
    gl.uniform1f(U.uSeed, opts.seed % 997);
    gl.uniform1i(U.uMode, opts.colorMode === 'two' ? 0 : opts.colorMode === 'colors' ? 2 : 1);
    const cols = themeColors(pal).slice(0, 4);
    const cf = new Float32Array(12);
    cols.forEach((c, i) => cf.set(hexToRgb(c), i * 3));
    gl.uniform3fv(U.uCols, cf);
    gl.uniform1i(U.uColN, cols.length);
    gl.uniform1f(U.uColOff, opts.colorShift || 0);
    gl.uniform1f(U.uShapeSize, Math.max(0.3, Math.min(1, (opts.shapeSize ?? 100) / 100)));
    gl.uniform1i(U.uRhythm, opts.shapeRhythm === 'alt' ? 1 : opts.shapeRhythm === 'one' ? 2 : 0);
    gl.uniform1i(U.uShapeTurn, opts.shapeTurn === false ? 0 : 1);
    gl.uniform1i(U.uInvert, opts.invert ? 1 : 0);
    gl.uniform1f(U.uInfK, Math.max(2, Math.min(10, opts.infCells || 4)));
    gl.uniform1f(U.uInfR, [1.5, 2, 3].includes(opts.infStep) ? opts.infStep : 2);
    gl.uniform1f(U.uInfTurn, ((opts.infTurn || 0) * Math.PI) / 180);
    gl.uniform2f(U.uLook, lookCur[0], lookCur[1]);
    const pulls = opts.kind === 'magnet';
    gl.uniform1f(U.uTilt, pulls ? 0 : Math.max(0, Math.min(1, (opts.tilt ?? 40) / 100)));
    gl.uniform1f(U.uDepth, pulls ? 0 : Math.max(0, Math.min(1, (opts.depth ?? 40) / 100)));
    gl.uniform1f(U.uArms, Math.max(1, Math.min(4, opts.arms || 2)));
    gl.uniform1i(U.uFlip, { still: 0, wave: 1, all: 2, checker: 3 }[opts.cubeFlip] ?? 1);
    gl.uniform1f(U.uMortar, Math.max(0, Math.min(1, (opts.mortar ?? 30) / 100)));
    gl.uniform3fv(U.uMid, hexToRgb(mid));
    const tmode = { time: 0, zoom: 1, turn: 2 }[opts.trailMode] ?? 0;
    // no tempo, o rastro só existe com movimento; em zoom ou girando, sempre
    gl.uniform1f(U.uTrail, opts.motion || tmode ? Math.max(0, Math.min(1, (opts.trail || 0) / 100)) : 0);
    gl.uniform1i(U.uTrailMode, tmode);
    gl.uniform1f(U.uSliceN, (opts.slices || 0) > 0 ? Math.max(2, Math.min(48, opts.sliceN || 12)) : 0);
    gl.uniform1f(U.uSliceAmt, Math.max(0, Math.min(1, (opts.slices || 0) / 100)));
    gl.uniform1i(U.uSliceMix, opts.sliceMix === 'mess' ? 1 : 0);
    gl.uniform1f(U.uMis, Math.max(0, Math.min(5, (opts.misreg || 0) / 100)));
    const stA = Math.max(6, Math.min(10, opts.steps || 7));
    gl.uniform1f(U.uSteps, stA);
    const sb = stairBox(stA);
    gl.uniform3f(U.uStairBox, sb[0], sb[1], sb[2]);
    const dP = [3, 4, 6].includes(opts.diskP) ? opts.diskP : 4;
    gl.uniform1f(U.uDiskP, dP);
    const dk = diskGeometry(dP, opts.diskQ || 5);
    gl.uniform1f(U.uDiskC, dk.c);
    gl.uniform1f(U.uDiskR, dk.r);
    gl.uniform1f(U.uDiskS, dk.s);
    gl.uniform1i(U.uHidden, Math.max(0, opts.hidden || 0));
    if (taps <= 2) return gl.drawArrays(gl.TRIANGLES, 0, 3);
    // imagem grande com muitas amostras: em faixas, senão um desenho só de 4K
    // pode passar do tempo que o Windows dá pra placa e derrubar a aba
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < canvas.height; y += 256) {
      gl.scissor(0, y, canvas.width, 256);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.flush();
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  // vídeo em loop: grava D segundos e, no fim, funde com o começo (o quadro
  // de t − D), então o último quadro emenda no primeiro sem pulo
  let rec = null;
  function recFrame(t) {
    if (!rec.on) return draw(t);
    const rt = t - rec.t0;
    // o quadro de rt = D é igual ao primeiro: não entra (senão repete)
    if (rt >= rec.D) return finishLoop();
    draw(t);
    // esticado pro tamanho do vídeo: se a janela mudar no meio, não corta
    const ow = rec.ctx.canvas.width;
    const oh = rec.ctx.canvas.height;
    rec.ctx.globalAlpha = 1;
    rec.ctx.drawImage(canvas, 0, 0, ow, oh);
    const c0 = rec.D - rec.C;
    if (rt > c0) {
      const x = Math.min(1, (rt - c0) / rec.C);
      draw(t - rec.D);
      rec.ctx.globalAlpha = x * x * (3 - 2 * x);
      rec.ctx.drawImage(canvas, 0, 0, ow, oh);
      draw(t);
    }
    rec.track.requestFrame();
  }
  // qualidade que se ajusta: se os quadros passam de ~40 ms, desenha com uma
  // amostra por pixel até voltar a ficar leve (PNG e vídeo usam sempre a cheia)
  let lastFrame = 0;
  let slowEma = 16;
  let liveTaps = 2;
  function loop(now) {
    raf = 0;
    if (!playing) return;
    // o próximo quadro vem antes do desenho: se o desenho der erro, o laço segue
    raf = requestAnimationFrame(loop);
    if (rec) {
      // escondida, o relógio do vídeo está parado (ver onRecVisibility)
      if (recorder.busy) return;
      if (!rec.hiddenAt) recFrame(recorder.steady ? rec.t0 + recorder.count() : time());
    }
    else if (document.visibilityState !== 'hidden') {
      if (lastFrame && now) {
        slowEma = slowEma * 0.9 + Math.min(200, now - lastFrame) * 0.1;
        if (liveTaps === 2 && slowEma > 40) liveTaps = 1;
        else if (liveTaps === 1 && slowEma < 22) liveTaps = 2;
      }
      lastFrame = now || 0;
      draw(time(), liveTaps);
    }
  }
  function start() {
    if (playing) return;
    t0 = performance.now() - tPaused * 1000;
    playing = true;
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (!playing) return;
    tPaused = time();
    playing = false;
    cancelAnimationFrame(raf);
    raf = 0;
  }

  // olhar: o mouse muda pra onde se olha, sem refazer o resto
  function easeLook() {
    lookRaf = 0;
    if (playing) return;
    draw(tPaused);
    if (Math.hypot(lookTo[0] - lookCur[0], lookTo[1] - lookCur[1]) > 0.002) lookRaf = requestAnimationFrame(easeLook);
  }
  function setLook(x, y, snap = false) {
    if (rec) return;
    lookTo = [x, y];
    if (snap) lookCur = [x, y];
    if (!playing && !lookRaf) lookRaf = requestAnimationFrame(easeLook);
  }
  // mouse no espaço da figura (pro Avesso seguir o mouse)
  function setPointer(x, y) {
    ptr = [x, y];
    if (!playing && !rec) draw(tPaused);
  }
  function setOptions(next) {
    opts = { ...opts, ...next };
    if (next.look) setLook(next.look[0], next.look[1], next.snapLook);
    ensureAtlas(opts.shapes, opts.shapeDefs);
    // gravando o loop, o vídeo segue até o fim mesmo com o movimento desligado
    if (opts.motion || rec) start();
    else {
      stop();
      draw(tPaused);
    }
    // tocando, o laço mostra as opções novas no próximo quadro (desenhar aqui
    // também dobrava o trabalho da placa a cada arrasto)
  }

  // tamanho da prévia (o PNG e o vídeo voltam pra ele, não pro que viram ao começar)
  let viewW = canvas.width;
  let viewH = canvas.height;
  let viewR = viewW / viewH; // sem arredondar: o PNG sai na medida que o painel mostra
  function setSize(w, h) {
    viewW = Math.round(w);
    viewH = Math.round(h);
    viewR = w / h;
    // gravando, o canvas está no tamanho do vídeo: o novo entra no fim (finishLoop)
    if (!rec) restoreView();
  }
  function restoreView() {
    canvas.width = viewW;
    canvas.height = viewH;
    fitPaint(viewR, 1);
    draw(time());
  }
  // o maior lado que a placa desenha sem cortar
  const maxSide = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));

  // PNG no tamanho pedido (lado maior), com 4x4 amostras por pixel
  // um PNG de cada vez, e nunca durante o vídeo (null = não fez)
  let exporting = false;
  async function exportPNG(longSide = 3000) {
    if (exporting || rec) return null;
    exporting = true;
    try {
      return await renderPNG(longSide);
    } finally {
      exporting = false;
    }
  }
  function renderPNG(longSide) {
    lookCur = [...lookTo];
    const wasPlaying = playing;
    const t = time();
    if (wasPlaying) stop();
    try {
      [canvas.width, canvas.height] = sizeFor(viewR, Math.min(longSide, maxSide));
      const whole = drawWhole(gl, canvas, () => draw(t, 4));
      // sem await: toBlob copia a imagem na hora, então o canvas volta já ao
      // tamanho da prévia e nada mais o encontra gigante
      return new Promise((res) => whole.toBlob(res, 'image/png'));
    } finally {
      tPaused = t;
      restoreView();
      if (wasPlaying) start();
    }
  }

  // vídeo: MediaRecorder em cima do próprio canvas (MP4 se der, senão WebM)
  let recorder = null;
  let chunks = [];
  function pickMime() {
    const c = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return c.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || 'video/webm';
  }
  const isRecording = () => recorder?.state === 'recording';
  function startRecording() {
    if (isRecording()) return;
    chunks = [];
    recorder = steadyRecorder(canvas, { live: true }) || new MediaRecorder(canvas.captureStream(30), { mimeType: pickMime(), videoBitsPerSecond: 16e6 });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start();
  }
  // grava um loop de `seconds` que emenda; chama onDone({ blob, mimeType }).
  // size = [largura, altura] do vídeo; null grava no tamanho da prévia. Tudo na
  // figura é proporcional ao quadro, então o desenho sai igual ao da tela
  function recordLoop(seconds, onDone, size = null) {
    lookCur = [...lookTo];
    if (isRecording() || rec) return;
    const out = document.createElement('canvas');
    [out.width, out.height] = size || [canvas.width, canvas.height].map((v) => Math.max(2, Math.round(v / 2) * 2)); // H.264 exige par
    chunks = [];
    // quadros na mão (captureStream(0) + requestFrame): o vídeo começa
    // exatamente no quadro t0, que é onde o fim vai emendar
    try {
      const film = steadyRecorder(out);
      const stream = film?.stream || out.captureStream(0);
      recorder = film || new MediaRecorder(stream, { mimeType: pickMime(), videoBitsPerSecond: 16e6 });
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      // o codificador parou no meio: devolve a prévia e avisa
      recorder.onerror = () => {
        if (!rec) return;
        rec = null;
        document.removeEventListener('visibilitychange', onRecVisibility);
        if (!opts.motion) stop();
        restoreView();
        onDone?.(null);
      };
      rec = { t0: 0, D: seconds, C: Math.min(1.5, seconds / 3), ctx: out.getContext('2d'), onDone, track: stream.getVideoTracks()[0], on: true, hiddenAt: 0 };
      recorder.start();
    } catch (err) {
      // navegador sem gravador (ou sem esse formato): solta o botão
      console.error(err);
      rec = null;
      recorder = null;
      return onDone?.(null);
    }
    document.addEventListener('visibilitychange', onRecVisibility);
    // só o desenho por dentro muda: na tela, o CSS segura o tamanho da prévia
    if (size) [canvas.width, canvas.height] = size;
    // (o gravador só avisa que começou depois do primeiro quadro: não dá pra
    // esperar o aviso; como os quadros vão na mão, começar já é exato)
    rec.t0 = time();
    recFrame(rec.t0);
    start();
  }
  // aba escondida no meio do vídeo: pausa o gravador e o relógio juntos,
  // senão o loop pulava o fim (a emenda) e ficava um buraco parado
  function onRecVisibility() {
    if (!rec || !recorder) return;
    if (document.visibilityState === 'hidden') {
      if (rec.hiddenAt) return;
      rec.hiddenAt = performance.now();
      try {
        recorder.pause();
      } catch {}
    } else if (rec.hiddenAt) {
      t0 += performance.now() - rec.hiddenAt;
      rec.hiddenAt = 0;
      try {
        recorder.resume();
      } catch {}
    }
  }
  function finishLoop() {
    const r = rec;
    rec = null;
    document.removeEventListener('visibilitychange', onRecVisibility);
    // o movimento foi desligado durante a gravação: para agora
    if (!opts.motion) stop();
    restoreView();
    const mimeType = recorder.mimeType || 'video/webm';
    recorder.onstop = () => {
      r.track.stop();
      r.onDone?.({ blob: new Blob(chunks, { type: mimeType }), mimeType });
    };
    recorder.stop();
  }
  function stopRecording() {
    return new Promise((resolve) => {
      if (!isRecording()) return resolve(null);
      const mimeType = recorder.mimeType || 'video/webm';
      recorder.onstop = () => resolve({ blob: new Blob(chunks, { type: mimeType }), mimeType });
      recorder.stop();
    });
  }

  function dispose() {
    clearTimeout(warmTimer);
    cancelAnimationFrame(lookRaf);
    stop();
    atlasJob++;
    document.removeEventListener('visibilitychange', onRecVisibility);
    if (isRecording()) recorder.stop();
    rec?.track.stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { mazeNow, getPaint, setPaint, paintAt, endPaint, clearPaint, hasPaint: () => paintUsed, setOptions, setLook, setPointer, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, startRecording, stopRecording, recordLoop, isRecording: () => isRecording() || !!rec, dispose };
}
