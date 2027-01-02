// Aba Textura: uma imagem (ruído gerado, degradê, foto ou câmera) redesenhada
// com as formas do Kata bem pequenas, como pixel. Quatro jeitos (meio-tom,
// pontilhado, forma por tom, linhas), distorções por cima e uma lente que
// segue o mouse. O tempo anda num círculo: o vídeo emenda o fim no começo.
// Camadas de tinta (ink.js) é outro shader, ligado só quando alguém usa.
import { drawWhole } from '../../core/bigCanvas.js';
import { steadyRecorder, recNow } from '../../core/film.js';
import { atlasKeys, buildAtlas, putShapes } from '../illusion/atlas.js';
import { formDef, formsKey } from '../../core/shapeForm.js';
import { shapeSegs, placeSegs, clipSegs } from '../../core/svgPath.js';
import { inkPlan, plates, lattice, hexRgb, MAX_INKS, SEP_FRAG, INK_FRAG } from './ink.js';
import { contrastRatio } from '../../core/color.js';
import { createFinish } from '../../core/finish.js';
import { GRIT_NOISES, NO_TILE, SOURCES_GLSL, PRINT_GLSL, grainGLSL } from './grit.js';
import { REVEALS, REVEAL_GLSL, revealLevels } from './reveal.js';

const MAX_TONES = 8;

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTh;        // tempo como ângulo (0 a 2π dá a volta)
uniform sampler2D uSrc;
uniform int uHasSrc;
uniform float uSrcAspect;
uniform int uSource;      // 0 ruído, 1 degradê, 2 imagem
uniform int uNoise;       // 0 nuvem, 1 células, 2 veios, 3 grão
uniform float uScale;     // tamanho do ruído
uniform float uSpin;      // giro do desenho
uniform int uTile;        // 1 = repete sem emenda
uniform int uSolid;       // 1 = a casa inteira pintada, sem a forma
uniform float uCell;      // tamanho da casa em pixels
uniform int uMode;        // 0 meio-tom, 1 pontilhado, 2 forma por tom, 3 linhas, 4 encaixe
uniform int uDist;        // 0 nada, 1 onda, 2 fluxo, 3 redemoinho, 4 falha, 5 espelho
uniform float uAmt;
uniform vec3 uLens;       // x, y (0 a 1) e força
uniform float uContrast;
uniform float uBright;
uniform int uInvert;
uniform vec3 uTones[${MAX_TONES}]; // cores do tema, da clara pra escura
uniform int uToneN;
uniform vec3 uBg;
uniform int uColor;       // 0 paleta, 1 duas cores, 2 cor da imagem
precision mediump sampler2DArray;
uniform sampler2DArray uAtlas; // uma camada por forma
uniform int uShapeN;
uniform float uOrder[16]; // formas da menos cheia pra mais cheia
uniform int uMix;         // 1 = cada casa sorteia a forma
uniform int uTurn;        // 1 = cada casa gira a forma
uniform int uArr;         // mistura e giro: 0 sorteio, 1 sequência, 2 blocos
uniform float uArrN;      // lado do bloco, em casas
uniform int uArrInk;      // 1 = cada bloco troca as cores de lugar
uniform int uBlend;       // cor sobre cor: 0 a forma cresce, 1 pontilha, 2 uma forma por cor, 3 barras
uniform int uPair;        // a forma usa outra cor da paleta, não a mais escura
uniform int uBars;        // barras: 0 em pé, 1 deitadas, 2 trançadas
uniform int uNest;        // quantas formas uma dentro da outra
uniform float uNestK;     // o quanto cada uma encolhe
uniform int uNestInk;     // a de dentro: 0 da cor da casa, 1 de uma terceira cor
uniform float uGlyph;     // tamanho da forma dentro da casa
uniform int uScatter;     // 1 = a cor vizinha cai ao acaso, 0 = em ordem
uniform float uFray;      // o quanto uma cor se desfia na outra
uniform int uPaperIn;     // cor sobre cor: 1 = o fundo também é uma das cores
uniform float uSeed;
uniform int uSub;         // subdividir: 0, 1 ou 2 níveis onde tem detalhe
uniform float uSubT;      // quanto detalhe pede casa menor
uniform int uFlowAlign;   // 1 = a forma gira pro lado que a imagem corre
uniform int uLayer2;      // camada por cima: 0 nada, 1 cheia, 2 contorno
uniform float uL2Mult;    // tamanho da camada por cima (× a casa)
uniform sampler2D uSim;   // Reação: o desenho que cresce sozinho
uniform sampler2D uPaint; // pincel (vermelho = pintado), y pra cima
uniform int uPaintOp;     // 0 nada, 1 inverte, 2 troca a cor, 3 apaga, 4 outro jeito
uniform int uMode2;       // o jeito da área pintada (pincel "Outro modo")
uniform sampler2D uMask;  // máscara de texto (vermelho = letra)
uniform int uMaskOn;      // 0 nada, 1 só dentro das letras, 2 só fora
uniform int uLevels;      // poucos tons: 0 desligado, 2 a 6
uniform float uEdge;      // só as bordas: 0 desligado, até 1
uniform vec4 uQuad[64];   // encaixe: quanto cada forma (e giro) enche cada quarto da casa
uniform float uBands;      // curvas de nível: quantas
uniform int uBandFill;    // 1 = pontos miúdos nas faixas entre as curvas
uniform int uData;        // 1 = passada de dados pro SVG (uma casa por pixel)
out vec4 outColor;

const float PI = 3.14159265;
const float TAU = 6.28318531;

float hash(vec2 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.7) * 43758.5453); }
float hash3(vec3 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)) + uSeed * 13.7) * 43758.5453); }
// de quantas em quantas casas o ruído volta ao começo; 0 = nunca
vec2 gPer = vec2(0.0);
vec3 wrap3(vec3 i) {
  if (gPer.x > 0.0) i.x = mod(i.x, gPer.x);
  if (gPer.y > 0.0) i.y = mod(i.y, gPer.y);
  return i;
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash3(wrap3(i)), hash3(wrap3(i + vec3(1, 0, 0))), f.x), mix(hash3(wrap3(i + vec3(0, 1, 0))), hash3(wrap3(i + vec3(1, 1, 0))), f.x), f.y);
  float b = mix(mix(hash3(wrap3(i + vec3(0, 0, 1))), hash3(wrap3(i + vec3(1, 0, 1))), f.x), mix(hash3(wrap3(i + vec3(0, 1, 1))), hash3(wrap3(i + vec3(1, 1, 1))), f.x), f.y);
  return mix(a, b, f.z);
}
// o tempo entra como um círculo em (y, z): volta igual ao começo
vec3 loopP(vec2 p, float r) { return vec3(p.x, p.y + r * cos(uTh), r * sin(uTh)); }
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  vec2 per = gPer;
  for (int i = 0; i < 5; i++) {
    s += a * noise3(loopP(p, 0.8 / a * 0.35));
    if (per.x > 0.0) {
      p = p * 2.0 + vec2(5.0, 3.0);
      gPer *= 2.0;
    } else p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  gPer = per;
  return s / 0.97;
}
float cells(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 9.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      float h = hash(wrap3(vec3(i + g, 0.0)).xy);
      vec2 o = 0.5 + 0.4 * vec2(cos(uTh + h * TAU), sin(uTh + h * 9.1));
      d = min(d, length(g + o - f));
    }
  return clamp(d, 0.0, 1.0);
}
// de 0 a 1 na imagem pra casas do ruído; repetindo, cabe um número inteiro delas
vec2 grid(vec2 uv, vec2 k, float even) {
  vec2 n = vec2(uRes.x / uRes.y, 1.0) * uScale * k;
  gPer = vec2(0.0);
  if (uTile == 1) {
    gPer = max(floor(n / even + 0.5), 1.0) * even;
    return uv * gPer;
  }
  vec2 c = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  if (uSpin != 0.0) c = mat2(cos(uSpin), sin(uSpin), -sin(uSpin), cos(uSpin)) * c;
  // o ponto que não anda fica fora da imagem: no meio dela todas as camadas do
  // ruído se alinham e aparece uma faixa deitada. Até 8 é como sempre foi
  return (c * uScale + max(0.0, uScale - 8.0) * vec2(2.7, 1.9)) * k;
}
// fibra: riscos compridos por cima de anéis largos, como tábua e papel
float fiber(vec2 uv) {
  float thin = fbm(grid(uv, vec2(0.3, 7.0), 1.0));
  float wide = fbm(grid(uv, vec2(0.16, 0.9), 1.0) + 40.0);
  float ring = abs(fract(wide * 7.0) - 0.5) * 2.0;
  return clamp(mix(ring, thin, 0.55), 0.0, 1.0);
}
// trama: um fio passa por cima, o outro por baixo, e cada fio tem o seu tom
float weave(vec2 p) {
  vec2 i = floor(p), f = fract(p) - 0.5;
  bool over = mod(i.x + i.y, 2.0) < 1.0;
  vec2 q = over ? f : f.yx;
  vec2 w = wrap3(vec3(i, 0.0)).xy;
  float yarn = over ? hash(vec2(w.y, 31.0)) : hash(vec2(w.x, 67.0));
  float body = sqrt(max(0.0, 1.0 - 4.2 * q.y * q.y));
  float bend = 0.62 + 0.38 * cos(q.x * PI);
  return clamp(body * bend * (over ? 1.0 : 0.72) * (0.62 + 0.5 * yarn), 0.0, 1.0);
}
// lascas: pedaços de um tom só, soltos na massa, como granilite
float chips(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  vec2 who = vec2(0.0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = wrap3(vec3(i + g, 0.0)).xy;
      float a = hash(c) * TAU + uTh;
      vec2 o = 0.5 + 0.36 * (vec2(hash(c + 5.0), hash(c + 11.0)) * 2.0 - 1.0) + 0.1 * vec2(cos(a), sin(a));
      vec2 v = g + o - f;
      float d = abs(v.x) * 0.55 + abs(v.y) * 0.45 + length(v) * 0.6;
      if (d < d1) { d2 = d1; d1 = d; who = c; } else d2 = min(d2, d);
    }
  float h = hash(who + 23.0);
  if (d2 - d1 < 0.1 + 0.16 * hash(who + 41.0) || h > 0.86) return 1.0;
  return h * 0.95;
}
${SOURCES_GLSL}
float noiseAt(vec2 uv) {
  if (uNoise > 6) return gritNoise(uv);
  if (uNoise == 4) return fiber(uv);
  if (uNoise == 5) return weave(grid(uv, vec2(2.0), 2.0));
  if (uNoise == 6) return chips(grid(uv, vec2(1.2), 1.0));
  vec2 p = grid(uv, vec2(uNoise == 1 ? 1.4 : 1.0), 1.0);
  if (uNoise == 1) return cells(p);
  if (uNoise == 2) return 1.0 - abs(fbm(p) * 2.0 - 1.0) * 1.6;
  if (uNoise == 3) {
    // duas voltas de sorteio: com uma só, casa de 2 px mostra riscos na diagonal
    vec2 g = floor(uv * uRes / max(uCell, 1.0)) + floor(uTh * 4.0) * 7.0;
    return hash(g + floor(hash(g.yx + 91.0) * 719.0));
  }
  return fbm(p);
}
vec3 srcColor(vec2 uv) {
  if (uSource == 2 && uHasSrc == 1) {
    // a imagem cobre o quadro (corta o que sobra, sem esticar)
    float ar = uRes.x / uRes.y;
    vec2 s = ar > uSrcAspect ? vec2(1.0, uSrcAspect / ar) : vec2(ar / uSrcAspect, 1.0);
    return textureLod(uSrc, (uv - 0.5) * s + 0.5, 0.0).rgb;
  }
  if (uSource == 3) return vec3(clamp(1.0 - textureLod(uSim, uv, 0.0).g * 3.2, 0.0, 1.0));
  if (uSource == 1) {
    vec2 c = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float a = atan(c.y, c.x + 1e-6);
    float g = length(c) * 1.35 + 0.12 * sin(a * 3.0 + uTh);
    return vec3(clamp(1.0 - g, 0.0, 1.0));
  }
  return vec3(noiseAt(uv));
}
vec2 distort(vec2 uv, float row) {
  float A = uAmt;
  vec2 W = uTile == 1 ? vec2(3.0, 7.0) * TAU : vec2(18.0, 47.0); // repetindo, a onda fecha a volta
  if (uDist == 1) uv.x += A * 0.06 * sin(uv.y * W.x + uTh) + A * 0.03 * sin(uv.y * W.y - uTh * 2.0);
  else if (uDist == 2) {
    vec2 p = uv * 3.0;
    gPer = vec2(uTile == 1 ? 3.0 : 0.0);
    uv += A * 0.12 * (vec2(noise3(loopP(p, 0.5)), noise3(loopP(p + 7.3, 0.5))) - 0.5);
  } else if (uDist == 3) {
    vec2 c = uv - 0.5;
    float r = length(c);
    float a = A * 4.0 * exp(-r * 3.0) * cos(uTh); // parado, a volta está inteira
    if (uTile == 1) a *= 1.0 - smoothstep(0.3, 0.5, r);
    uv = 0.5 + mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
  } else if (uDist == 4) {
    float band = floor(row / 3.0);
    float h = hash(vec2(band, floor(uTh * 1.27)));
    if (h > 0.62) uv.x += (hash(vec2(band, 3.0 + floor(uTh * 1.27))) - 0.5) * A * 0.5;
  } else if (uDist == 6) {
    // escorrer: cada coluna desce um tanto, como tinta pingando
    float colx = floor(uv.x * uRes.x / max(uCell, 1.0));
    float h = hash(vec2(colx, 11.0));
    gPer = vec2(0.0, uTile == 1 ? 2.0 : 0.0);
    float drip = smoothstep(0.35, 1.0, noise3(vec3(colx * 0.37, uv.y * 2.0, 0.0) + vec3(0.0, 0.6 * cos(uTh), 0.6 * sin(uTh))));
    uv.y += A * 0.45 * h * drip;
  } else if (uDist == 5) {
    vec2 c = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float m = 6.0;
    float a = mod(atan(c.y, c.x + 1e-6) + uTh / m, TAU / m);
    a = min(a, TAU / m - a);
    float r = length(c) * (1.0 + A * 0.4 * cos(uTh));
    uv = 0.5 + r * vec2(cos(a), sin(a)) / vec2(uRes.x / uRes.y, 1.0);
  }
  if (uLens.z > 0.001) {
    vec2 d = (uv - uLens.xy) * vec2(uRes.x / uRes.y, 1.0);
    float k = exp(-dot(d, d) * 12.0);
    uv = uLens.xy + (uv - uLens.xy) * (1.0 - uLens.z * 0.7 * k);
  }
  return uv;
}
float tone(vec3 c) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  l = (l - 0.5) * uContrast + 0.5 + uBright;
  l = clamp(l, 0.0, 1.0);
  return uInvert == 1 ? 1.0 - l : l;
}
// sorteio limpo, por número inteiro: o hash comum deixa riscos quando o campo é liso
float loose(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p + 0.25)) + 32768) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return float(n >> 8) / 16777216.0;
}
// limiar do pontilhado: matriz 4x4 (o padrão clássico)
float bayer(vec2 p) {
  vec2 q = mod(p, 4.0);
  int i = int(q.x) + int(q.y) * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i]) + 0.5) / 16.0;
}
float shapeMask(vec2 l, float k, float rq, float f, float ang) {
  if (uShapeN < 1) return step(length(l - 0.5), 0.45);
  vec2 c = l - 0.5;
  if (ang != 0.0) c = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * c;
  if (rq == 1.0) c = vec2(-c.y, c.x);
  else if (rq == 2.0) c = -c;
  else if (rq == 3.0) c = vec2(c.y, -c.x);
  if (max(abs(c.x), abs(c.y)) > 0.5) return 0.0;
#ifdef REVEAL
  c = clamp(c + 0.5, 0.012, 0.988); // casa gigante: não pega o fio da borda do atlas
#else
  c = clamp(c + 0.5, 0.004, 0.996);
#endif
  return textureGrad(uAtlas, vec3(c, k), vec2(f, 0.0), vec2(0.0, f)).a;
}
vec3 toneColor(float l) {
  // l alto = claro: a primeira cor; l baixo = a última, mais escura
  int n = max(uToneN, 1);
  int i = int(clamp(floor((1.0 - l) * float(n)), 0.0, float(n - 1)));
  return uTones[i];
}
vec3 nearestTone(vec3 c, float jitter) {
  float best = 1e9;
  vec3 out1 = uTones[0];
  for (int i = 0; i < ${MAX_TONES}; i++) {
    if (i >= uToneN) break;
    vec3 d = uTones[i] - c;
    float e = dot(d, d) * (1.0 + jitter * 0.0);
    if (e < best) { best = e; out1 = uTones[i]; }
  }
  return out1;
}

#ifdef REVEAL
float gLod = 0.0;         // casa gigante lê a média do pedaço, não um ponto
#else
#define gLod 0.0
#endif
float toneUV(vec2 uv, float row) { return tone(textureLod(uPre, uv, gLod).rgb); }

// poucos tons
float post(float t) {
  if (uLevels > 1) {
    float L = float(uLevels - 1);
    t = floor(t * L + 0.5) / L;
  }
  return t;
}
// quatro amostras de tom de uma vez (num laço, pra o shader compilar rápido)
vec4 tone4(vec2 c, vec2 o0, vec2 o1, vec2 o2, vec2 o3, float row) {
  vec2 o[4] = vec2[4](o0, o1, o2, o3);
  vec4 r = vec4(0.0);
  for (int i = 0; i < 4; i++) r[i] = toneUV(c + o[i], row);
  return r;
}

// índices de cor: 0 a 7 = cores do tema (clara pra escura), 8 = fundo
vec3 pal(int i) { return i >= 8 ? uBg : uTones[i]; }
int toneIdx(float l) {
  int n = max(uToneN, 1);
  return int(clamp(floor((1.0 - l) * float(n)), 0.0, float(n - 1)));
}
int nearestIdx(vec3 c) {
  float best = 1e9;
  int bi = 0;
  for (int i = 0; i < ${MAX_TONES}; i++) {
    if (i >= uToneN) break;
    vec3 d = uTones[i] - c;
    float e = dot(d, d);
    if (e < best) { best = e; bi = i; }
  }
  return bi;
}
${grainGLSL('uTones', 'uToneN')}
${PRINT_GLSL}
int inkIdx(vec3 sc, float l) { return uColor == 2 ? nearestIdx(sc) : uColor == 1 ? max(uToneN - 1, 0) : toneIdx(l); }

// o que vai numa casa: forma, giro, cor, tamanho, invertida ou não
// under: a cor atrás da forma (8 = o fundo)
struct Cell { float shape; float rot; float ang; int ci; float size; int swap; float t; int under; };

// cuv: onde ler a imagem; px1: lado da casa em pixels; lines: só tom e cor
Cell cellAt(vec2 id, vec2 cuv, float cs, float base, float row, bool lines) {
  Cell C = Cell(0.0, 0.0, 0.0, 8, 1.0, 0, 1.0, 8);
  vec2 key = id * cs / base; // a mesma casa sorteia igual em qualquer tamanho
  vec2 blk = floor(id / max(uArrN, 1.0));
  if (uTurn == 1) {
    vec2 q = mod(id, 2.0); // em sequência, quatro casas giram em volta do meio delas
    C.rot = uArr == 1 ? (q.y < 0.5 ? q.x : 3.0 - q.x) : floor(hash((uArr == 2 ? blk + 0.5 : key) + 17.0) * 4.0);
  }
  float pick = 0.0;
  if (uMix == 1) {
    float n = float(max(uShapeN, 1));
    pick = uArr == 1 ? mod(id.x + id.y, n) : floor(hash((uArr == 2 ? blk + 0.5 : key) + 3.0) * n);
  }
  int mode = lines ? 3 : uMode;
  int op = 0;
  if (uPaintOp > 0 && textureLod(uPaint, cuv, 0.0).r > 0.5) op = uPaintOp;
  if (op == 4) mode = uMode2;
  if (uMaskOn > 0) {
    bool inside = textureLod(uMask, cuv, 0.0).r > 0.5;
    if (inside != (uMaskOn == 1)) return C;
  }
  if (op == 3) return C;
  vec3 sc = textureLod(uPre, cuv, gLod).rgb;
  float t = tone(sc);
  // bordas e "formas seguem a imagem" usam a mesma conta: o quanto o tom muda
  if (uEdge > 0.001 || (uFlowAlign == 1 && !lines)) {
    vec2 e = vec2(cs / uRes.x, cs / uRes.y) * 0.75;
    vec4 g = tone4(cuv, vec2(e.x, 0.0), vec2(-e.x, 0.0), vec2(0.0, e.y), vec2(0.0, -e.y), row);
    vec2 gr = vec2(g.x - g.y, g.z - g.w);
    if (uEdge > 0.001) t = 1.0 - clamp(length(gr) * (1.5 + uEdge * 12.0), 0.0, 1.0);
    if (uFlowAlign == 1 && !lines && abs(gr.x) + abs(gr.y) > 0.002) C.ang = atan(gr.y, gr.x + 1e-6);
  }
  t = post(t);
  if (op == 1) t = 1.0 - t;
  C.t = t;
  if (mode == 3) {
    C.ci = inkIdx(sc, t * 0.85);
  } else if (mode == 0) {
    // meio-tom: a forma cresce onde é escuro
    C.size = sqrt(1.0 - t) * 1.08;
    C.shape = pick;
    if (C.size >= 0.02) C.ci = inkIdx(sc, t * 0.6);
  } else if (mode == 1) {
    // pontilhado: cada casa vira uma cor do tema, misturando pelo padrão
    float b = bayer(id);
    C.shape = pick;
    if (uColor == 1) C.ci = t > b ? 0 : 8;
    else if (uColor == 2) C.ci = nearestIdx(sc + (b - 0.5) * 0.3);
    else {
      int n = max(uToneN, 1);
      float v = t * float(n);
      float bs = floor(v);
      float idx = clamp((v - bs) > b ? bs + 1.0 : bs, 0.0, float(n));
      C.ci = idx < 0.5 ? 8 : int(float(n) - idx);
    }
    if (uEdge > 0.001 && t > 0.93) C.ci = 8; // só as bordas: a área lisa fica vazia
  } else if (mode == 6) {
    // formas do Kata no lugar do grão: cada casa tem a sua sorte de aparecer
    float a = uLight == 1 ? 1.0 - t : t;
    int n = uColor == 1 ? 1 : max(uToneN, 1);
    float s = clamp(a, 0.0, 0.9999) * float(n);
    int k = int(floor(s));
    if (fract(s) * 1.02 > hash(key + 29.0 + uBoil * 7.0)) k++;
    C.shape = pick;
    C.size = mix(1.0, 0.45 + 0.9 * hash(key + 53.0), uGritVary);
    if (k > 0) C.ci = uColor == 2 ? nearestIdx(sc) : uColor == 1 ? (uLight == 1 ? max(uToneN - 1, 0) : 0) : uLight == 1 ? k - 1 : n - k;
  } else if (mode == 7) {
    // cor sobre cor: a casa é de um tom e a forma do tom seguinte
    int n = max(uToneN, 1);
    bool paper = uPaperIn == 1 || uColor == 1 || n < 2;
    float thr = uScatter == 1 ? loose(key) : bayer(id);
    float cut = mix(0.5, thr, uFray);
    float v = clamp(t, 0.0, 0.9999) * float(paper ? n : n - 1);
    int lo = int(floor(v));
    float f = v - float(lo);
    // campo liso não tem borda pra desfiar: aqui é quanto da cor vizinha entra
    if (uNoise == 27 && uSource == 0 && uBlend > 0 && uBlend < 3) { f = mix(step(0.5, f), f, uFray); cut = thr; }
    if (!paper) lo++;
    C.under = lo < 1 ? 8 : n - lo;
    int hi = n - lo - 1;
    C.shape = pick;
    if (uBlend == 2) {
      // ponto de bordado: a casa pintada e, no meio, o sinal daquela cor
      if (f > cut) lo++;
      int c = lo < 1 ? 8 : n - lo;
      if (uMix == 0) C.shape = mod(float(lo), float(max(uShapeN, 1)));
      C.size = uGlyph;
      C.under = c;
      float deep = dot((c > 7 ? uBg : uTones[min(c, 7)]) - uBg, vec3(0.2126, 0.7152, 0.0722));
      if (uPair == 1 && n > 1 && uColor != 1) {
        // cada cor com um par que não é vizinho dela; o fundo conta como uma
        int i = c > 7 ? n : c, s = (i + (n + 1) / 2) % (n + 1);
        if (s == n) { C.ci = c; C.under = 8; C.swap = 1; }
        else C.ci = s;
      }
      else if (c > 7) C.ci = uColor == 1 ? 0 : n - 1;
      else if (abs(deep) > 0.12 || n < 2) { C.ci = c; C.under = 8; C.swap = 1; }
      else C.ci = 0;
    } else if (uBlend == 3) {
      C.shape = -2.0;
      C.size = f;
      C.rot = uBars == 2 ? mod(blk.x + blk.y, 2.0) : float(uBars);
      if (f > 0.02) C.ci = hi;
    } else if (uBlend == 1) { C.size = uGlyph; if (f > cut) C.ci = hi; }
    else {
      C.size = sqrt(f) * 1.42;
      if (C.size > 0.06) C.ci = hi;
    }
    if (uColor == 1 && C.ci < 8) C.ci = 0;
  } else if (mode == 4) {
    // encaixe: a forma e o giro que mais parecem com os quatro quartos da casa
    vec2 o = cs / uRes;
    vec4 q = tone4(cuv, vec2(-0.25, -0.25) * o, vec2(0.25, -0.25) * o, vec2(-0.25, 0.25) * o, vec2(0.25, 0.25) * o, row);
    vec4 d = 1.0 - vec4(post(q.x), post(q.y), post(q.z), post(q.w));
    if (op == 1) d = 1.0 - d;
    float best = dot(d, d); // casa vazia
    float bs = -2.0, br = 0.0;
    int bw = 0;
    vec4 full = 1.0 - d;
    if (dot(full, full) < best) { best = dot(full, full); bs = -1.0; }
    for (int i = 0; i < 16; i++) {
      if (i >= uShapeN) break;
      for (int r = 0; r < 4; r++) {
        vec4 cov = uQuad[i * 4 + r];
        vec4 e0 = cov - d;
        vec4 e1 = (1.0 - cov) - d;
        float a0 = dot(e0, e0), a1 = dot(e1, e1);
        if (a0 < best) { best = a0; bs = float(i); br = float(r); bw = 0; }
        if (a1 < best) { best = a1; bs = float(i); br = float(r); bw = 1; }
      }
    }
    if (bs > -1.5) {
      C.shape = bs;
      C.rot = br;
      C.swap = bw;
      C.ang = 0.0;
      C.ci = inkIdx(sc, t * 0.7);
    }
  } else if (mode == 5) {
    // curvas de nível: as formas andam em fila por onde o tom é o mesmo
    vec2 o = cs / uRes;
    vec4 q = tone4(cuv, vec2(o.x, 0.0), vec2(-o.x, 0.0), vec2(0.0, o.y), vec2(0.0, -o.y), row);
    vec2 gr = vec2(q.x - q.y, q.z - q.w) * 0.5;
    float raw = tone(sc);
    float b = (op == 1 ? 1.0 - raw : raw) * uBands;
    float near = min(fract(b), 1.0 - fract(b)) / max(length(gr) * uBands, 1e-4); // distância em casas
    int line = int(floor(b + 0.5));
    bool on = near < 0.62 && line > 0 && float(line) < uBands;
    int n = max(uToneN, 1);
    int k = on ? line : int(floor(b)) + 1;
    C.shape = pick;
    if (on) C.ang = atan(gr.y, gr.x + 1e-6);
    else C.size = 0.3;
    if (on || uBandFill == 1) C.ci = uColor == 2 ? nearestIdx(sc) : uColor == 1 ? 0 : k % n;
  } else {
    // forma por tom: claro pede forma vazia, escuro forma cheia
    int n = max(uShapeN, 1);
    int k = int(clamp(floor((1.0 - t) * float(n)), 0.0, float(n - 1)));
    C.shape = uOrder[k];
    if (t <= 0.97) C.ci = inkIdx(sc, t * 0.7);
  }
  // casa cheia: a cor toda, sem a forma (na forma por tom, o claro também entra)
  if (uSolid == 1 && (mode == 1 || mode == 2)) {
    C.shape = -1.0;
    if (mode == 2 && C.ci < 8) C.ci = inkIdx(sc, t);
  }
  // cada bloco com as cores em outra ordem
  if (uArrInk == 1 && uArr == 2 && uToneN > 1) {
    int s = int(floor(hash(blk + 77.5) * float(uToneN)));
    if (C.ci < 8) C.ci = (C.ci + s) % uToneN;
    if (C.under < 8) C.under = (C.under + s) % uToneN;
  }
  if (op == 2 && C.ci < 8) C.ci = C.ci + 1 >= max(uToneN, 1) ? 0 : C.ci + 1;
  return C;
}

// a terceira cor da casa: a primeira que não é nem a dela nem a da forma
int thirdOf(int a, int b) {
  int n = max(uToneN, 1);
  for (int k = 1; k <= n; k++) {
    int c = ((a > 7 ? n - 1 : a) + k) % n;
    if (c != a && c != b) return c;
  }
  return a;
}
vec3 drawCell(Cell C, vec2 l, float f) {
  vec3 back = C.under >= 8 ? uBg : pal(C.under);
  if (C.ci >= 8) return back;
  vec3 ink = pal(C.ci);
  if (C.shape < -1.5) {
    float d = abs((C.rot > 0.5 ? l.y : l.x) - 0.5);
    return mix(back, ink, clamp((C.size * 0.5 - d) / max(f, 0.001) + 0.5, 0.0, 1.0));
  }
  if (C.shape < -0.5) return ink; // casa cheia
  vec2 q = (l - 0.5) / max(C.size, 0.001) + 0.5;
  float m = shapeMask(q, C.shape, C.rot, f / max(C.size, 0.05), C.ang);
  if (uNest > 0 && uMode == 7) {
    vec3 fld = C.swap == 1 ? ink : back, shp = C.swap == 1 ? back : ink, col = mix(fld, shp, m);
    int a = C.swap == 1 ? C.ci : C.under, b = C.swap == 1 ? 8 : C.ci, c3 = uNestInk == 1 ? thirdOf(a, b) : a;
    vec3 third = c3 > 7 ? uBg : pal(c3);
    float s = C.size;
    for (int j = 0; j < uNest; j++) {
      s *= uNestK;
      col = mix(col, j % 2 == 0 ? third : shp, shapeMask((l - 0.5) / max(s, 0.001) + 0.5, C.shape, C.rot, f / max(s, 0.05), C.ang));
    }
    return col;
  }
  if (C.swap == 1) m = 1.0 - m;
  return mix(back, ink, m);
}

#ifdef REVEAL
${REVEAL_GLSL}
#endif

void main() {
  vec2 res = uRes;
  float base = max(uCell, 1.0);
  // SVG: cada pixel da passada é uma casa da menor medida
  bool data = uData > 0;
  vec2 px = data ? (floor(gl_FragCoord.xy) + 0.5) * base : gl_FragCoord.xy;
  float row = data ? floor(gl_FragCoord.y) : px.y / base;
  // subdividir: começa com casas grandes e parte onde a imagem muda muito
  float cs = base;
  vec2 id = floor(px / base);
  float grow = 1.0;
  {
    cs = base * pow(2.0, float(uSub));
    bool whole = true;
#ifdef REVEAL
    // nasce em casas gigantes que se partem até o tamanho de sempre
    float revG = 1.0;
    int up = max(0, uRevLv - uSub);
    if (!data && uRev != 3) {
      cs *= pow(2.0, float(up));
      float lane = floor(px.y / cs);
      for (int i = 0; i < 6; i++) {
        vec2 rid = floor(px / cs);
        revG = revEnv(revOrder((rid + 0.5) * cs / res, rid, lane), revW());
        if (i >= up) break;
        float first = uRev == 4 ? 0.0 : 0.3;
        if (revG < first + (1.0 - first) * float(i + 1) / float(up + 1)) { whole = false; break; }
        cs *= 0.5;
      }
      if (uRev != 4) grow = revPop(revG / 0.3);
      gLod = max(0.0, log2(cs / base));
    }
#endif
    id = floor(px / cs);
    for (int lv = 0; lv < 2; lv++) {
      if (lv >= uSub || !whole) break;
      vec2 o = cs / res;
      vec4 q = tone4((id + 0.5) * o, vec2(-0.25, -0.25) * o, vec2(0.25, -0.25) * o, vec2(-0.25, 0.25) * o, vec2(0.25, 0.25) * o, row);
      float rng = max(max(q.x, q.y), max(q.z, q.w)) - min(min(q.x, q.y), min(q.z, q.w));
      if (rng < uSubT) break;
      cs *= 0.5;
      id = floor(px / cs);
    }
  }
  // linhas: cada fileira é uma linha, lida pixel a pixel (menos onde o pincel troca o jeito)
  vec2 uv = px / res;
  bool lines = !data && uMode == 3 && !(uPaintOp == 4 && textureLod(uPaint, uv, 0.0).r > 0.5);
  Cell C = cellAt(id, lines ? uv : (id + 0.5) * cs / res, cs, base, row, lines);
#ifdef REVEAL
  if (!data && uRev == 3) grow = revPop(revEnv(clamp((C.t - 0.15) / 0.7, 0.0, 1.0), revW()));
#endif
  // segunda passada: só o tamanho da casa, em potência de dois
  if (uData == 2) { outColor = vec4(floor(log2(cs / base) + 0.5) / 255.0, 0.0, 0.0, 1.0); return; }
  if (data) {
    // SVG: este pixel é uma casa; guarda forma, giro, cor e tamanho
    float tot = mod(C.rot * 1.5707963 + C.ang + 6.2831853, 6.2831853) / 6.2831853;
    outColor = vec4((C.shape + 2.0 + float(C.swap) * 20.0) / 64.0, tot, float(C.ci + 9 * C.under) / 255.0, clamp(C.size / 1.5, 0.0, 1.0));
    return;
  }
  vec3 col;
  if (uMode == 6 && uGritForm == 0 && !(uPaintOp == 4 && textureLod(uPaint, uv, 0.0).r > 0.5)) col = gritPrint(uv, max(uCell, 0.2), row);
  else if (lines) {
#ifdef REVEAL
    float lh = cs / pow(2.0, float(uSub));
#else
    float lh = base;
#endif
    float th = (1.0 - C.t) * 0.95 * grow;
    float d = abs(fract(px.y / lh) - 0.5);
    float m = C.ci >= 8 || grow < 0.01 ? 0.0 : 1.0 - smoothstep(th * 0.5 - 1.0 / lh, th * 0.5 + 1.0 / lh, d);
    col = mix(uBg, pal(min(C.ci, 7)), m);
  } else {
#ifdef REVEAL
    vec2 l = fract(px / cs) - 0.5;
    if (uRev == 3) {
      // pelo tom: cada forma chega girando
      float a = (1.0 - min(grow, 1.0)) * 1.5707963;
      l = mat2(cos(a), sin(a), -sin(a), cos(a)) * l;
    }
    l /= max(grow, 0.001);
    float side = max(abs(l.x), abs(l.y));
    col = grow < 0.01 || side > 0.5 ? uBg : drawCell(C, l + 0.5, 1.0 / (cs * max(grow, 0.05)));
#else
    col = drawCell(C, fract(px / cs), 1.0 / cs);
#endif
  }

  // camada por cima: formas maiores, cheias ou só o contorno
  if (uLayer2 > 0) {
    float s2 = base * uL2Mult;
    vec2 id2 = floor(px / s2);
    vec2 l2 = fract(px / s2);
    float t2 = toneUV((id2 + 0.5) * s2 / res, row);
    float sz = sqrt(1.0 - t2);
#ifdef REVEAL
    sz *= revPop(uRev == 3 ? revEnv(t2, revW()) : uRev == 4 ? revEnv(0.75, 0.25) : revEnv(revOrder((id2 + 0.5) * s2 / res, id2, floor(px.y / s2)), revW()));
#endif
    float f2 = 1.0 / s2;
    float k2 = uMix == 1 ? floor(hash(id2 + 9.0) * float(max(uShapeN, 1))) : 0.0;
    float r2 = uTurn == 1 ? floor(hash(id2 + 21.0) * 4.0) : 0.0;
    vec2 q = (l2 - 0.5) / max(sz, 0.001) + 0.5;
    float m2 = sz < 0.08 ? 0.0 : shapeMask(q, k2, r2, f2 / max(sz, 0.05), 0.0);
    if (uLayer2 == 2) {
      vec2 qi = (l2 - 0.5) / max(sz * 0.78, 0.001) + 0.5;
      m2 = max(0.0, m2 - (sz < 0.1 ? 0.0 : shapeMask(qi, k2, r2, f2 / max(sz, 0.05), 0.0)));
    }
    if (uMaskOn > 0 && (textureLod(uMask, uv, 0.0).r > 0.5) != (uMaskOn == 1)) m2 = 0.0;
    vec3 c2 = uToneN > 1 ? uTones[uToneN > 2 ? 1 : 0] : uTones[0];
    col = mix(col, c2, m2);
  }
  outColor = cut(worn(col, uv));
}`;

function hexToRgb(hex) {
  const h = (hex || '#000000').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
// cores da clara pra escura. Em duas cores só a primeira e a última entram:
// a que some no fundo dá lugar à que mais aparece nele
function tonesOf(pal, two) {
  const tones = [...pal.colors].sort((a, b) => lum(b) - lum(a)).slice(0, MAX_TONES);
  if (!two) return tones;
  const seen = (c) => contrastRatio(c, pal.bg) || 0;
  const best = [...tones].sort((a, b) => seen(b) - seen(a))[0];
  for (const i of [0, tones.length - 1]) if (tones[i] && seen(tones[i]) < 1.8) tones[i] = best;
  return tones;
}
/** Tons no meio do caminho entre uma cor e a seguinte, até onde cabe. */
export function between(tones, k) {
  const room = Math.floor((MAX_TONES - tones.length) / Math.max(1, tones.length - 1));
  const n = Math.min(k || 0, room);
  if (n < 1 || tones.length < 2) return tones;
  const hex = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
  return tones.flatMap((c, i) => {
    if (i === tones.length - 1) return [c];
    const [a, b] = [hexToRgb(c), hexToRgb(tones[i + 1])];
    return [c, ...Array.from({ length: n }, (_, j) => '#' + a.map((v, q) => hex(Math.hypot(v * Math.sqrt(1 - (j + 1) / (n + 1)), b[q] * Math.sqrt((j + 1) / (n + 1))))).join(''))];
  });
}
/** Duotone: as duas cores do tema mais vivas e mais longe uma da outra, da clara pra escura. */
export function duoOf(pal) {
  const rgb = (h) => hexToRgb(h);
  const vivid = (h) => Math.max(...rgb(h)) - Math.min(...rgb(h));
  const pool = [...new Set(pal.colors)];
  if (pool.length < 2) pool.push(pal.bg);
  let best = [pool[0], pool[1] ?? pool[0]];
  let top = -1;
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++) {
      const [a, b] = [rgb(pool[i]), rgb(pool[j])];
      const far = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      const s = far * 0.6 + Math.min(vivid(pool[i]), vivid(pool[j]));
      if (s > top) [best, top] = [[pool[i], pool[j]], s];
    }
  return best.sort((a, b) => lum(b) - lum(a));
}
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const MODES = { halftone: 0, dither: 1, tone: 2, lines: 3, fit: 4, contour: 5, grit: 6, blend: 7 };
const PAINT_OPS = { invert: 1, color: 2, erase: 3, mode: 4 };
const NOISES = { cloud: 0, cells: 1, veins: 2, grain: 3, fiber: 4, weave: 5, chips: 6, ...GRIT_NOISES };

/** Quem sabe repetir sem emenda: o desenho tem que fechar a volta nos dois lados. */
export const canTile = (o) => (o.source === 'reaction' || (o.source === 'noise' && !NO_TILE.includes(o.noise)));
// a tinta do Grit é ruído, não casa: pode ser menor que um pixel
const CELL_MIN = (o) => (o.mode === 'grit' && o.gritForm !== 'kata' ? 0.2 : 1);
/**
 * Repetindo, tem que caber um número inteiro de casas nos dois lados da imagem.
 * Acha a casa mais perto da pedida em que sobra menos.
 */
export function tileCell(w, h, cell, o = {}) {
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a * b) / gcd(a, b);
  let step = 2 ** Math.max(0, Math.min(2, o.sub || 0));
  if (o.mode === 'dither' || (o.mode === 'blend' && o.blendBy !== 'grow')) step = lcm(step, 4);
  // em sequência e em blocos o arranjo também precisa fechar a volta
  if (o.arrange === 'row' && (o.mix || o.turn)) step = lcm(lcm(step, o.turn ? 2 : 1), o.mix ? Math.max(1, o.kinds || 1) : 1);
  if (o.arrange === 'block' && (o.mix || o.turn || o.blockInk)) step = lcm(step, Math.max(1, Math.round(o.block || 8)));
  if (o.layer2 && o.layer2 !== 'none') step = lcm(step, Math.round(o.l2Mult || 3));
  const want = w / cell / step;
  let best = null;
  for (let n = Math.max(1, Math.floor(want * 0.85)); n <= Math.max(1, Math.ceil(want * 1.15)); n++) {
    const rows = h / (w / (n * step)) / step;
    const miss = Math.abs(rows - Math.max(1, Math.round(rows))) * step + Math.abs(n / want - 1) * 0.5;
    if (!best || miss < best[0]) best = [miss, w / (n * step)];
  }
  return best[1];
}
const DISTS = { none: 0, wave: 1, flow: 2, swirl: 3, glitch: 4, mirror: 5, drip: 6 };
const SOURCES = { noise: 0, gradient: 1, image: 2, camera: 2, reaction: 3 };
// Reação: alimentação e morte de cada padrão (as receitas clássicas)
const REACTIONS = { spots: [0.03, 0.062], maze: [0.029, 0.057], coral: [0.0545, 0.062], split: [0.0367, 0.0649] };

/** Mais denso = a simulação roda numa grade maior, com caminhos mais finos. */
export const simWidth = (scale) => Math.max(120, Math.min(1440, Math.round(120 * (scale || 3))));

const SIM_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uSimRes;
uniform vec2 uFK;
uniform vec3 uBrush;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSimRes;
  vec2 e = 1.0 / uSimRes;
  vec2 c = texture(uPrev, uv).rg;
  vec2 lap = -c
    + 0.2 * (texture(uPrev, uv + vec2(e.x, 0.0)).rg + texture(uPrev, uv - vec2(e.x, 0.0)).rg + texture(uPrev, uv + vec2(0.0, e.y)).rg + texture(uPrev, uv - vec2(0.0, e.y)).rg)
    + 0.05 * (texture(uPrev, uv + e).rg + texture(uPrev, uv - e).rg + texture(uPrev, uv + vec2(e.x, -e.y)).rg + texture(uPrev, uv + vec2(-e.x, e.y)).rg);
  float a = c.x, b = c.y;
  float r = a * b * b;
  a += lap.x - r + uFK.x * (1.0 - a);
  b += 0.5 * lap.y + r - (uFK.y + uFK.x) * b;
  if (uBrush.z > 0.0) {
    vec2 d = (uv - uBrush.xy) * vec2(uSimRes.x / uSimRes.y, 1.0);
    if (length(d) < uBrush.z) b = 0.9;
  }
  outColor = vec4(clamp(a, 0.0, 1.0), clamp(b, 0.0, 1.0), 0.0, 1.0);
}`;

// Duas passadas: a primeira desenha a imagem já distorcida numa textura (o
// ruído pesado roda uma vez por pixel); a segunda lê essa textura quantas
// vezes quiser. Assim o shader das formas fica leve e compila rápido.
const CUT_A = FRAG.indexOf('float noise3(');
const CUT_B = FRAG.indexOf('float tone(vec3 c)');
const PRE_FRAG =
  FRAG.slice(0, CUT_B) +
  `void main() {
  vec2 px = gl_FragCoord.xy;
  outColor = vec4(srcColor(distort(px / uRes, px.y / max(uCell, 1.0))), 1.0);
}`;
const MAIN_FRAG = FRAG.slice(0, CUT_A) + 'uniform sampler2D uPre; // a imagem da primeira passada\n' + FRAG.slice(CUT_B);

export function createTextureEngine(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('WebGL2');
  // a placa de vídeo desistiu (memória, driver, aba em segundo plano): para
  // o laço e avisa quem montou, em vez de deixar a tela em branco
  let onLost = null;
  let lost = false;
  let raf = 0; // aqui em cima: a placa pode cair já na montagem
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onLost?.();
  });
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'a placa de vídeo caiu na montagem');
    return s;
  };
  const link = (fsrc) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsrc));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  const preProg = link(PRE_FRAG);
  const prog = link(MAIN_FRAG);
  // shaders de quem usa: montados uma vez, na primeira vez que alguém liga.
  // Se a placa recusar, a aba segue sem eles.
  const lazy = {};
  function program(name, src, samplers) {
    if (name in lazy) return lazy[name];
    try {
      const p = link(src);
      const u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const key = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
        u[key] = gl.getUniformLocation(p, key);
      }
      gl.useProgram(p);
      for (const [k, unit] of Object.entries(samplers)) if (u[k]) gl.uniform1i(u[k], unit);
      lazy[name] = { p, u };
    } catch (err) {
      console.error('Textura:', name, err);
      lazy[name] = null;
    }
    return lazy[name];
  }
  const revealProg = () => program('reveal', MAIN_FRAG.replace('precision highp float;', '#define REVEAL 1\nprecision highp float;'), { uAtlas: 0, uSrc: 1, uSim: 2, uPaint: 4, uMask: 5, uPre: 7 });
  const sepProg = () => program('sep', SEP_FRAG, { uPaint: 4, uMask: 5, uPre: 7 });
  const inkProg = () => program('ink', INK_FRAG, { uAtlas: 0, uPaint: 4, uSep: 6 });
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  const UP = {};
  for (const n of ['uPair', 'uScatter', 'uBars', 'uNest', 'uNestK', 'uNestInk', 'uGlyph', 'uFray', 'uArr', 'uArrN', 'uArrInk', 'uBlend', 'uPaperIn', 'uRes', 'uTh', 'uSrc', 'uHasSrc', 'uSrcAspect', 'uSource', 'uNoise', 'uScale', 'uSpin', 'uTile', 'uSolid', 'uGritForm', 'uGritPull', 'uGritVary', 'uBoil', 'uLight', 'uWear', 'uWearSize', 'uWearBlot', 'uClear', 'uCell', 'uMode', 'uDist', 'uAmt', 'uLens', 'uContrast', 'uBright', 'uInvert', 'uTones', 'uToneN', 'uBg', 'uColor', 'uAtlas', 'uShapeN', 'uOrder', 'uMix', 'uTurn', 'uSeed', 'uSub', 'uSubT', 'uFlowAlign', 'uLayer2', 'uL2Mult', 'uSim', 'uPaint', 'uPaintOp', 'uMode2', 'uMask', 'uMaskOn', 'uLevels', 'uEdge', 'uBands', 'uBandFill', 'uQuad', 'uData', 'uPre']) {
    U[n] = gl.getUniformLocation(prog, n);
    UP[n] = gl.getUniformLocation(preProg, n);
  }

  const mkTex = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const atlasTex = gl.createTexture();
  putShapes(gl, atlasTex);
  const srcTex = mkTex();
  gl.uniform1i(U.uAtlas, 0);
  gl.uniform1i(U.uSrc, 1);
  gl.uniform1i(U.uSim, 2);
  gl.uniform1i(U.uPaint, 4);
  gl.uniform1i(U.uMask, 5);
  gl.uniform1i(U.uPre, 7);
  gl.useProgram(preProg);
  gl.uniform1i(UP.uAtlas, 0);
  gl.uniform1i(UP.uSrc, 1);
  gl.uniform1i(UP.uSim, 2);
  gl.useProgram(prog);
  // textura da primeira passada, do tamanho do quadro
  const pre = { tex: null, fb: gl.createFramebuffer(), w: 0, h: 0 };
  function ensurePre() {
    if (pre.w === canvas.width && pre.h === canvas.height && pre.tex) return;
    if (pre.tex) gl.deleteTexture(pre.tex);
    gl.activeTexture(gl.TEXTURE7);
    pre.tex = mkTex();
    pre.w = canvas.width;
    pre.h = canvas.height;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pre.w, pre.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pre.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pre.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // média da imagem (mipmaps): só quando as casas gigantes do Revelar pedem
  function preMips(on) {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, pre.tex);
    if (on) gl.generateMipmap(gl.TEXTURE_2D);
    // repetindo, o vizinho da última casa é a primeira
    const edge = tiled() ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, on ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR);
  }

  // separação das tintas: quanto de cada uma em cada ponto (um canal por tinta)
  const SEP_SIDE = 1024;
  const sep = { tex: null, fb: null, w: 0, h: 0 };
  function ensureSep() {
    const k = Math.min(1, SEP_SIDE / Math.max(canvas.width, canvas.height));
    const w = Math.max(1, Math.round(canvas.width * k));
    const h = Math.max(1, Math.round(canvas.height * k));
    if (sep.tex && sep.w === w && sep.h === h) return;
    if (sep.tex) gl.deleteTexture(sep.tex);
    sep.fb = sep.fb || gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE6);
    sep.tex = mkTex();
    sep.w = w;
    sep.h = h;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sep.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sep.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // pincel e máscara de texto: imagens 2D pequenas na proporção do quadro,
  // em coordenadas de 0 a 1 (valem pra qualquer tamanho de exportação)
  function mkLayer(unit) {
    const cv = document.createElement('canvas');
    cv.width = 640;
    cv.height = 800;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const tex = mkTex();
    return { cv, ctx, tex, unit, dirty: true, used: false };
  }
  function uploadLayer(L) {
    gl.activeTexture(gl.TEXTURE0 + L.unit);
    gl.bindTexture(gl.TEXTURE_2D, L.tex);
    if (L.dirty) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, L.cv);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      L.dirty = false;
    }
  }
  const paint = mkLayer(4);
  const mask = mkLayer(5);
  function fitLayers(w, h) {
    const nh = Math.max(64, Math.round((640 * h) / Math.max(1, w)));
    for (const L of [paint, mask]) {
      if (L.cv.height === nh) continue;
      const old = document.createElement('canvas');
      old.width = L.cv.width;
      old.height = L.cv.height;
      old.getContext('2d').drawImage(L.cv, 0, 0);
      L.cv.height = nh;
      L.ctx.fillStyle = '#000';
      L.ctx.fillRect(0, 0, 640, nh);
      L.ctx.drawImage(old, 0, 0, 640, nh);
      L.dirty = true;
    }
    if (maskText) drawMask();
  }
  // pincel: x, y de 0 a 1 (y pra baixo, como na tela); r em fração da largura
  let lastPaint = null;
  function paintAt(x, y, r, erase, startStroke) {
    const W = paint.cv.width;
    const H = paint.cv.height;
    const c = paint.ctx;
    c.strokeStyle = c.fillStyle = erase ? '#000' : '#f00';
    c.lineCap = 'round';
    c.lineWidth = r * 2 * W;
    const p = [x * W, y * H];
    c.beginPath();
    if (startStroke || !lastPaint) {
      c.arc(p[0], p[1], r * W, 0, Math.PI * 2);
      c.fill();
    } else {
      c.moveTo(lastPaint[0], lastPaint[1]);
      c.lineTo(p[0], p[1]);
      c.stroke();
    }
    lastPaint = p;
    paint.dirty = true;
    if (!erase) paint.used = true;
    if (!playing && !rec) draw(time());
  }
  // pintura como imagem (histórico): vazio quando não tem nada pintado
  function getPaint() {
    return paint.used ? paint.cv.toDataURL('image/png') : '';
  }
  function setPaint(url) {
    paint.ctx.fillStyle = '#000';
    paint.ctx.fillRect(0, 0, paint.cv.width, paint.cv.height);
    paint.used = false;
    paint.dirty = true;
    if (!url) return draw(time());
    const img = new Image();
    img.onload = () => {
      paint.ctx.drawImage(img, 0, 0, paint.cv.width, paint.cv.height);
      paint.used = true;
      paint.dirty = true;
      draw(time());
    };
    img.src = url;
  }
  function endPaint() {
    lastPaint = null;
  }
  function clearPaint() {
    paint.ctx.fillStyle = '#000';
    paint.ctx.fillRect(0, 0, paint.cv.width, paint.cv.height);
    paint.dirty = true;
    paint.used = false;
    draw(time());
  }
  // máscara: o texto ocupa o quadro, linha por linha, na letra do Kata
  let maskText = '';
  function drawMask() {
    const { cv, ctx } = mask;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const lines = maskText.split('\n').map((x) => x.trim()).filter(Boolean);
    if (lines.length) {
      ctx.fillStyle = '#f00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fam = '"Space Grotesk", system-ui, sans-serif';
      ctx.font = `700 100px ${fam}`;
      const wide = Math.max(...lines.map((ln) => ctx.measureText(ln).width), 1);
      const lh = 0.92;
      const size = Math.min((cv.width * 0.9 * 100) / wide, (cv.height * 0.9) / (lines.length * lh));
      ctx.font = `700 ${size}px ${fam}`;
      const top = cv.height / 2 - ((lines.length - 1) * size * lh) / 2;
      lines.forEach((ln, i) => ctx.fillText(ln, cv.width / 2, top + i * size * lh));
    }
    mask.dirty = true;
  }
  function setMaskText(text) {
    maskText = (text || '').toUpperCase();
    drawMask();
    // a letra do site pode ainda estar carregando: refaz quando chegar
    document.fonts?.load?.('700 40px "Space Grotesk"').then(() => {
      drawMask();
      draw(time());
    });
    draw(time());
  }

  // Reação: duas texturas que se alternam (a de antes gera a de agora)
  const canFloat = !!gl.getExtension('EXT_color_buffer_float');
  let sim = null;
  function buildSim() {
    const sp = gl.createProgram();
    gl.attachShader(sp, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(sp, compile(gl.FRAGMENT_SHADER, SIM_FRAG));
    gl.bindAttribLocation(sp, loc, 'aPos');
    gl.linkProgram(sp);
    if (!gl.getProgramParameter(sp, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(sp));
    const su = {};
    for (const n of ['uPrev', 'uSimRes', 'uFK', 'uBrush']) su[n] = gl.getUniformLocation(sp, n);
    return { prog: sp, U: su, tex: [], fb: [], w: 0, h: 0, cur: 0 };
  }
  const SETTLE = 2600; // passos até o desenho encher a imagem
  let settle = 0; // quantos faltam, com o movimento desligado
  let salt = 0;
  let grown = '';
  function seedSim() {
    if (!sim) return;
    const { w, h } = sim;
    const data = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = 1;
      data[i * 4 + 3] = 1;
    }
    // sementes: quadradinhos espalhados
    // parada, nasce com sementes em todo canto e assenta de uma vez; a mesma
    // semente dá sempre o mesmo desenho
    let a = (opts.seed * 7919 + salt) >>> 0;
    const rnd = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    settle = SETTLE;
    const n = opts.motion ? 18 + Math.floor(rnd() * 14) : Math.round((w * h) / 700);
    for (let k = 0; k < n; k++) {
      const cx = Math.floor(rnd() * w);
      const cy = Math.floor(rnd() * h);
      const r = 2 + Math.floor(rnd() * (opts.motion ? 5 : 3));
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const px = (cx + x + w) % w;
          const py = (cy + y + h) % h;
          data[(py * w + px) * 4 + 1] = 1;
        }
    }
    for (const t of sim.tex) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    }
  }
  let exporting = false; // PNG grande sendo desenhado
  function ensureSim() {
    if (!canFloat) return false;
    if (!sim) sim = buildSim();
    // exportando ou gravando, o canvas muda de tamanho mas a simulação é lida
    // por UV: refazer aqui apagaria o desenho que cresceu
    if (sim.w && (exporting || rec)) return true;
    const w = simWidth(opts.scale);
    const h = Math.max(64, Math.round((w * canvas.height) / Math.max(1, canvas.width)));
    // 1 px de arredondamento não vale recomeçar o desenho
    if (sim.w === w && Math.abs(sim.h - h) <= 1) return true;
    sim.tex.forEach((t) => gl.deleteTexture(t));
    sim.fb.forEach((b) => gl.deleteFramebuffer(b));
    sim.w = w;
    sim.h = h;
    sim.tex = [0, 1].map(() => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    });
    sim.fb = sim.tex.map((t) => {
      const b = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return b;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    seedSim();
    return true;
  }
  let brush = [0, 0, 0];
  function stepSim(n) {
    if (!sim) return;
    gl.useProgram(sim.prog);
    gl.viewport(0, 0, sim.w, sim.h);
    gl.uniform2f(sim.U.uSimRes, sim.w, sim.h);
    gl.uniform2fv(sim.U.uFK, REACTIONS[opts.reaction] || REACTIONS.maze);
    gl.uniform1i(sim.U.uPrev, 3);
    for (let i = 0; i < n; i++) {
      gl.uniform3f(sim.U.uBrush, brush[0], brush[1], i === 0 ? brush[2] : 0);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, sim.tex[sim.cur]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sim.fb[1 - sim.cur]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      sim.cur = 1 - sim.cur;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(prog);
  }

  // formas: a imagem delas e a ordem da menos cheia pra mais cheia
  let shapeN = 0;
  let order = [];
  let quad = new Float32Array(256);
  let fills = new Float32Array(16).fill(0.7); // quanto cada forma enche a casa
  let atlasKeysNow = [];
  let atlasKey = '';
  let atlasJob = 0;
  function ensureAtlas(allowed, defs) {
    const keys = atlasKeys(allowed, defs || undefined);
    const key = keys.join(',') + formsKey();
    if (key === atlasKey) return;
    atlasKey = key;
    const job = ++atlasJob;
    buildAtlas(keys, defs || undefined)
      .then((img) => {
        if (job !== atlasJob || !gl) return;
        // quanto cada forma enche a casa
        const S = img.width / 4;
        const ctx = img.getContext('2d', { willReadFrequently: true });
        const fill = keys.map((_, i) => {
          const d = ctx.getImageData((i % 4) * S, Math.floor(i / 4) * S, S, S).data;
          let a = 0;
          for (let j = 3; j < d.length; j += 16) a += d[j];
          return a;
        });
        order = keys.map((_, i) => i).sort((x, y) => fill[x] - fill[y]);
        fills = new Float32Array(16).fill(0.7);
        fill.forEach((a, i) => (fills[i] = a / ((S * S * 255) / 4)));
        // encaixe: quanto cada forma enche cada quarto da casa, nos 4 giros
        // (mesma conta do shader: y pra cima na tela, a imagem lida de cima)
        quad = new Float32Array(64 * 4);
        const N = 8;
        keys.forEach((_, i) => {
          const d = ctx.getImageData((i % 4) * S, Math.floor(i / 4) * S, S, S).data;
          for (let r = 0; r < 4; r++) {
            for (let qy = 0; qy < 2; qy++)
              for (let qx = 0; qx < 2; qx++) {
                let a = 0;
                for (let sy = 0; sy < N; sy++)
                  for (let sx = 0; sx < N; sx++) {
                    let cx = qx * 0.5 + ((sx + 0.5) / N) * 0.5 - 0.5;
                    let cy = qy * 0.5 + ((sy + 0.5) / N) * 0.5 - 0.5;
                    if (r === 1) [cx, cy] = [-cy, cx];
                    else if (r === 2) [cx, cy] = [-cx, -cy];
                    else if (r === 3) [cx, cy] = [cy, -cx];
                    const u = Math.min(S - 1, Math.floor((cx + 0.5) * S));
                    const v = Math.min(S - 1, Math.floor((cy + 0.5) * S));
                    a += d[(v * S + u) * 4 + 3];
                  }
                quad[(i * 4 + r) * 4 + qy * 2 + qx] = a / (N * N * 255);
              }
          }
        });
        atlasKeysNow = keys;
        gl.activeTexture(gl.TEXTURE0);
        putShapes(gl, atlasTex, img);
        shapeN = keys.length;
        draw(time());
      })
      .catch((err) => console.error('Textura: formas', err));
  }

  // fonte: imagem parada ou vídeo da câmera
  let srcEl = null;
  let srcAspect = 1;
  let hasSrc = false;
  function setSource(el) {
    srcEl = el;
    hasSrc = !!el;
    if (!isFile()) frame = null;
    if (small && small.of !== el) small = null;
    if (!el) return draw(time());
    const w = el.videoWidth || el.naturalWidth || el.width;
    const h = el.videoHeight || el.naturalHeight || el.height;
    srcAspect = w && h ? w / h : 1;
    uploadSrc();
    draw(time());
  }
  // vídeo enviado passa por um canvas 2D: ele já vem de pé (celular grava
  // deitado e só anota o giro) e um 4K não sobe inteiro a cada quadro
  const FILE_SIDE = 1280;
  let frame = null;
  const isFile = () => !!srcEl && srcEl.tagName === 'VIDEO' && !srcEl.srcObject;
  function fileFrame() {
    const k = Math.min(1, FILE_SIDE / Math.max(srcEl.videoWidth, srcEl.videoHeight));
    const w = Math.max(1, Math.round(srcEl.videoWidth * k));
    const h = Math.max(1, Math.round(srcEl.videoHeight * k));
    frame = frame || document.createElement('canvas');
    if (frame.width !== w || frame.height !== h) {
      frame.width = w;
      frame.height = h;
    }
    frame.getContext('2d').drawImage(srcEl, 0, 0, w, h);
    return frame;
  }
  // foto maior do que a placa de vídeo aceita vira uma cópia menor (senão a
  // tela fica preta, sem aviso). Ninguém pinta mais do que 8192 px por vez.
  const PIC_SIDE = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096, 8192);
  let small = null; // { of, pic }
  function fitPic(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const k = PIC_SIDE / Math.max(w, h);
    if (!(k < 1)) return img;
    if (small?.of === img) return small.pic;
    const pic = document.createElement('canvas');
    pic.width = Math.max(1, Math.round(w * k));
    pic.height = Math.max(1, Math.round(h * k));
    pic.getContext('2d').drawImage(img, 0, 0, pic.width, pic.height);
    small = { of: img, pic };
    return pic;
  }
  function uploadSrc() {
    if (!srcEl) return;
    if (srcEl.tagName === 'VIDEO' && (srcEl.readyState < 2 || !srcEl.videoWidth)) return;
    const pic = isFile() ? fileFrame() : srcEl.tagName === 'VIDEO' ? srcEl : fitPic(srcEl);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (srcEl.videoWidth) srcAspect = srcEl.videoWidth / srcEl.videoHeight;
  }

  let opts = {
    source: 'noise', noise: 'cloud', scale: 3, cell: 10, mode: 'tone', dist: 'flow', amount: 30, lens: true,
    contrast: 120, bright: 0, invert: false, color: 'palette', mix: false, turn: false, motion: true, speed: 1, seed: 1,
    palette: null, shapes: [], shapeDefs: null, inks: 3, inkSlip: 0, inkAngle: 30, reveal: 'none',
  };
  let lens = [0.5, 0.5, 0];
  let lensTo = [0.5, 0.5, 0];
  const tiled = () => !!opts.tile && canTile(opts);
  const cellNow = () => {
    const c = Math.max(CELL_MIN(opts), opts.cell * cellScale);
    return tiled() ? tileCell(canvas.width, canvas.height, c, { ...opts, kinds: shapeN }) : c;
  };
  let onDraw = null;
  let cellScale = 1; // no PNG e no vídeo a casa cresce junto com a imagem
  let loopSec = 8;
  let playing = false;
  let t0 = performance.now();
  let tPaused = 0;
  let still = false; // a imagem inteira, sem o Revelar (miniatura, SVG)
  const time = () => (playing ? (performance.now() - t0) / 1000 : tPaused);

  // a Reação tem relógio próprio: cresce mesmo com o movimento desligado e
  // não acelera quando os controles pedem vários desenhos seguidos
  let lastSim = performance.now();
  const finish = createFinish(gl);
  function draw(t) {
    drawArt(t);
    if (opts.palette) finish(opts, (t * opts.speed) / loopSec, opts.motion && !still);
    if (!exporting) onDraw?.();
  }
  function drawArt(t) {
    const pal = opts.palette;
    if (!pal) return;
    const reacting = opts.source === 'reaction' && ensureSim();
    if (reacting && !exporting) {
      const now = performance.now();
      // outro padrão ou outra semente: começa de novo
      const key = opts.reaction + opts.seed;
      if (key !== grown) {
        if (grown && !opts.motion) seedSim();
        grown = key;
      }
      const fit = Math.max(8, Math.round(30e6 / (sim.w * sim.h))); // o que a placa faz num quadro sem travar
      const steps = opts.motion ? Math.min(40, fit, Math.round(((now - lastSim) / 1000) * 300 * opts.speed)) : Math.min(settle, fit, 80);
      if (steps > 0) {
        settle = Math.max(0, settle - steps);
        stepSim(steps);
        lastSim = now;
      }
    }
    if (srcEl && srcEl.tagName === 'VIDEO') uploadSrc();
    ensurePre();
    lens[0] += (lensTo[0] - lens[0]) * 0.2;
    lens[1] += (lensTo[1] - lens[1]) * 0.2;
    lens[2] += (lensTo[2] - lens[2]) * 0.12;
    gl.viewport(0, 0, canvas.width, canvas.height);
    // primeira passada: a imagem distorcida
    gl.useProgram(preProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlasTex);
    setUniforms(UP, t, reacting, pal);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, reacting ? sim.tex[sim.cur] : srcTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pre.fb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // segunda: as formas (e, por cima, as tintas onde elas valem)
    const mixed = paint.used && opts.paintOp === 'mode';
    const ink = (opts.mode === 'ink' || (mixed && opts.mode2 === 'ink')) && sepProg() && inkProg();
    const revOn = !!REVEALS[opts.reveal] && opts.motion && !still;
    const rev = revOn && !(ink && opts.mode === 'ink' && !mixed) ? revealProg() : null;
    uploadLayer(paint);
    uploadLayer(mask);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlasTex);
    preMips(!!rev);
    if (!ink || opts.mode !== 'ink' || mixed) {
      const u = rev ? rev.u : U;
      gl.useProgram(rev ? rev.p : prog);
      setUniforms(u, t, reacting, pal);
      gl.uniform4fv(u.uQuad, quad);
      gl.uniform1i(u.uData, 0);
      if (rev) setReveal(u, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (ink) {
      drawSep(pal);
      const { p, u } = inkProg();
      gl.useProgram(p);
      setInk(u, pal);
      setReveal(u, revOn ? t : null);
      gl.uniform1i(u.uWhere, !mixed ? 0 : opts.mode === 'ink' ? 1 : 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.useProgram(prog);
  }
  // Revelar: a fase da volta; t nulo = desligado
  function setReveal(u, t) {
    const turns = t == null ? 0 : (t * opts.speed) / loopSec;
    gl.uniform1i(u.uRev, t == null ? 0 : REVEALS[opts.reveal] || 0);
    gl.uniform1f(u.uRevPh, turns - Math.floor(turns));
    gl.uniform1i(u.uRevLv, revealLevels(opts.reveal, opts.cell * cellScale, canvas.width, canvas.height));
  }
  function drawSep(pal) {
    ensureSep();
    const { p, u } = sepProg();
    const plan = inkPlan(pal, opts.inks);
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sep.fb);
    gl.viewport(0, 0, sep.w, sep.h);
    gl.uniform2f(u.uSepRes, sep.w, sep.h);
    gl.uniform1i(u.uPaintOp, paint.used ? PAINT_OPS[opts.paintOp] ?? 0 : 0);
    gl.uniform1i(u.uMaskOn, maskText && opts.maskOn ? (opts.maskSide === 'out' ? 2 : 1) : 0);
    gl.uniform1f(u.uContrast, opts.contrast / 100);
    gl.uniform1f(u.uBright, opts.bright / 100);
    gl.uniform1i(u.uInvert, opts.invert ? 1 : 0);
    gl.uniform1i(u.uLevels, opts.posterize ? Math.max(2, Math.min(6, opts.levels || 3)) : 0);
    gl.uniform1i(u.uInkN, plan.inks.length);
    gl.uniform1i(u.uInkLight, plan.light ? 1 : 0);
    gl.uniform1i(u.uBySrc, opts.color === 'image' && hasSrc ? 1 : 0);
    gl.uniform3fv(u.uBg, hexRgb(pal.bg));
    const c = new Float32Array(MAX_INKS * 3);
    plan.inks.forEach((h, i) => c.set(hexRgb(h), i * 3));
    gl.uniform3fv(u.uInk, c);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // a média de cada casa sai dos mipmaps: uma leitura por tinta
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, sep.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setInk(u, pal) {
    const plan = inkPlan(pal, opts.inks);
    const n = plan.inks.length;
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uCell, Math.max(1, opts.cell * cellScale));
    gl.uniform1f(u.uSepK, sep.w / canvas.width);
    gl.uniform1i(u.uShapeN, shapeN);
    gl.uniform1fv(u.uFill, fills);
    // formas magras (anel, cruz) não seguram a tinta: só entram se não tiver outra
    const all = Array.from({ length: shapeN }, (_, i) => i);
    const fat = all.filter((i) => fills[i] > 0.42);
    const use = fat.length ? fat : all;
    gl.uniform1fv(u.uShape, [0, 1, 2, 3].map((k) => (use.length ? use[k % use.length] : 0)));
    const slip = new Float32Array(MAX_INKS * 2);
    const to = new Float32Array(MAX_INKS * 4);
    const from = new Float32Array(MAX_INKS * 4);
    plates(n, opts.inkAngle, opts.inkSlip, canvas.width, canvas.height).forEach((q, k) => {
      const m = lattice(q.a, canvas.width, canvas.height, Math.max(1, opts.cell * cellScale), tiled());
      slip.set([q.x, q.y], k * 2);
      to.set([m.to[0], m.to[2], m.to[1], m.to[3]], k * 4); // o GLSL guarda em colunas
      from.set([m.from[0], m.from[2], m.from[1], m.from[3]], k * 4);
    });
    gl.uniform2fv(u.uSlip, slip);
    gl.uniformMatrix2fv(u.uTo, false, to);
    gl.uniformMatrix2fv(u.uFrom, false, from);
    gl.uniform1i(u.uTile, tiled() ? 1 : 0);
    gl.activeTexture(gl.TEXTURE6);
    const wrap = tiled() ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const cf = new Float32Array(16 * 3);
    plan.cross.forEach((h, i) => cf.set(hexRgb(h), i * 3));
    gl.uniform3fv(u.uCross, cf);
    gl.uniform1i(u.uInkN, n);
    gl.uniform1i(u.uMix, opts.mix ? 1 : 0);
    gl.uniform1i(u.uTurn, opts.turn ? 1 : 0);
    gl.uniform1f(u.uSeed, opts.seed % 997);
    gl.uniform1i(u.uData, 0);
    gl.uniform3fv(u.uBg, hexRgb(pal.bg));
    setGrain(u, pal, last);
  }
  let last = 0;
  // o grão que ferve troca um número inteiro de vezes por volta: o vídeo fecha
  function setGrain(u, pal, t) {
    const turn = (t * opts.speed) / loopSec;
    const times = Math.max(1, Math.round((loopSec / opts.speed) * (opts.boilRate || 8)));
    gl.uniform1f(u.uBoil, opts.motion && opts.boil ? Math.floor((turn - Math.floor(turn)) * times) : 0);
    gl.uniform1i(u.uGritForm, opts.gritForm === 'kata' ? 1 : 0);
    gl.uniform1f(u.uGritPull, (opts.gritPull || 0) / 100);
    gl.uniform1f(u.uGritVary, (opts.gritVary || 0) / 100);
    gl.uniform1i(u.uLight, lum(pal.bg) > 0.45 ? 1 : 0);
    gl.uniform1f(u.uWear, (opts.wear || 0) / 100);
    gl.uniform1f(u.uWearSize, Math.max(0.3, (opts.wearSize || 6) * cellScale));
    gl.uniform1f(u.uWearBlot, (opts.wearBlot ?? 60) / 100);
    gl.uniform1i(u.uClear, (exporting ? bare : opts.seeThrough) ? 1 : 0);
  }
  const tonesNow = (pal) => (opts.color === 'two' ? tonesOf(pal, true) : between(opts.color === 'duo' ? duoOf(pal) : tonesOf(pal), opts.between));
  function setUniforms(U, t, reacting, pal) {
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    last = t;
    setGrain(U, pal, t);
    gl.uniform1f(U.uTh, opts.drift === false ? 0 : ((t * opts.speed) / loopSec) * Math.PI * 2);
    gl.uniform1i(U.uHasSrc, hasSrc ? 1 : 0);
    gl.uniform1f(U.uSrcAspect, srcAspect);
    gl.uniform1i(U.uSource, opts.source === 'image' || opts.source === 'camera' || opts.source === 'video' ? 2 : opts.source === 'reaction' && !reacting ? 0 : SOURCES[opts.source] ?? 0);
    // nas tintas as casas são iguais e não tem camada por cima
    const inky = opts.mode === 'ink';
    gl.uniform1i(U.uSub, inky ? 0 : Math.max(0, Math.min(2, opts.sub || 0)));
    gl.uniform1f(U.uSubT, 0.01 + 0.47 * (1 - (opts.detail ?? 50) / 100) ** 2.5);
    gl.uniform1i(U.uFlowAlign, opts.flowAlign && !inky ? 1 : 0);
    gl.uniform1i(U.uLayer2, inky || (opts.mode === 'grit' && opts.gritForm !== 'kata') ? 0 : { none: 0, fill: 1, outline: 2 }[opts.layer2] ?? 0);
    gl.uniform1f(U.uL2Mult, opts.l2Mult || 3);
    gl.uniform1i(U.uNoise, NOISES[opts.noise] ?? 0);
    gl.uniform1f(U.uScale, opts.scale);
    gl.uniform1f(U.uSpin, ((opts.spin || 0) * Math.PI) / 180);
    gl.uniform1i(U.uTile, tiled() ? 1 : 0);
    gl.uniform1i(U.uSolid, opts.solid ? 1 : 0);
    gl.uniform1f(U.uCell, cellNow());
    gl.uniform1i(U.uMode, MODES[inky ? opts.mode2 : opts.mode] ?? 2);
    gl.uniform1i(U.uDist, DISTS[opts.dist] ?? 0);
    gl.uniform1f(U.uAmt, opts.amount / 100);
    gl.uniform3f(U.uLens, lens[0], lens[1], opts.lens ? lens[2] : 0);
    gl.uniform1f(U.uContrast, opts.contrast / 100);
    gl.uniform1f(U.uBright, opts.bright / 100);
    gl.uniform1i(U.uInvert, opts.invert ? 1 : 0);
    const tones = tonesNow(pal);
    const tf = new Float32Array(MAX_TONES * 3);
    tones.forEach((c, i) => tf.set(hexToRgb(c), i * 3));
    gl.uniform3fv(U.uTones, tf);
    gl.uniform1i(U.uToneN, tones.length);
    gl.uniform3fv(U.uBg, hexToRgb(pal.bg));
    gl.uniform1i(U.uColor, opts.color === 'two' ? 1 : opts.color === 'image' && hasSrc ? 2 : 0);
    gl.uniform1i(U.uShapeN, shapeN);
    const of = new Float32Array(16);
    order.forEach((v, i) => (of[i] = v));
    gl.uniform1fv(U.uOrder, of);
    gl.uniform1i(U.uMix, opts.mix ? 1 : 0);
    gl.uniform1i(U.uTurn, opts.turn ? 1 : 0);
    gl.uniform1i(U.uArr, { row: 1, block: 2 }[opts.arrange] ?? 0);
    gl.uniform1f(U.uArrN, Math.max(1, opts.block || 8));
    gl.uniform1i(U.uArrInk, opts.blockInk ? 1 : 0);
    gl.uniform1i(U.uBlend, { dots: 1, code: 2, bars: 3 }[opts.blendBy] ?? 0);
    gl.uniform1i(U.uPair, opts.pair ? 1 : 0);
    gl.uniform1i(U.uBars, { flat: 1, woven: 2 }[opts.bars] ?? 0);
    gl.uniform1i(U.uNest, opts.nest ? opts.nestN || 1 : 0);
    gl.uniform1f(U.uNestK, (opts.nestK ?? 50) / 100);
    gl.uniform1i(U.uNestInk, opts.nestInk ? 1 : 0);
    gl.uniform1f(U.uGlyph, Math.max(0.1, (opts.glyphSize ?? 100) / 100));
    gl.uniform1i(U.uScatter, opts.scatter ? 1 : 0);
    gl.uniform1f(U.uFray, (opts.fray ?? 100) / 100);
    gl.uniform1i(U.uPaperIn, opts.paperIn === false ? 0 : 1);
    gl.uniform1f(U.uSeed, opts.seed % 997);
    gl.uniform1i(U.uMode2, MODES[opts.mode2] ?? 1);
    gl.uniform1f(U.uBands, Math.max(3, Math.min(24, opts.bands || 8)));
    gl.uniform1i(U.uBandFill, opts.bandFill === false ? 0 : 1);
    gl.uniform1i(U.uPaintOp, paint.used ? PAINT_OPS[opts.paintOp] ?? 0 : 0);
    gl.uniform1i(U.uMaskOn, maskText && opts.maskOn ? (opts.maskSide === 'out' ? 2 : 1) : 0);
    gl.uniform1i(U.uLevels, opts.posterize ? Math.max(2, Math.min(6, opts.levels || 3)) : 0);
    gl.uniform1f(U.uEdge, opts.edges && !inky ? Math.max(0.01, (opts.edgeAmt ?? 50) / 100) : 0);
  }

  let rec = null;
  // em movimento basta 30 quadros por segundo: metade do trabalho da placa
  let lastDraw = 0;
  function loop() {
    raf = 0;
    if (lost) return;
    const camera = srcEl && srcEl.tagName === 'VIDEO' && !(isFile() && srcEl.paused);
    // lente desligada não aparece (uLens.z = 0): não precisa redesenhar
    const lensMoving = opts.lens && (Math.abs(lensTo[2] - lens[2]) > 0.002 || Math.hypot(lensTo[0] - lens[0], lensTo[1] - lens[1]) > 0.001);
    const growing = opts.source === 'reaction' && canFloat && (opts.motion || settle > 0);
    if (!playing && !camera && !lensMoving && !rec && !growing && brush[2] <= 0) return;
    const now = performance.now();
    if (rec) rec.recorder && recFrame();
    else if (document.visibilityState !== 'hidden' && (now - lastDraw >= 31 || lensMoving || brush[2] > 0)) {
      lastDraw = now;
      draw(time());
    }
    raf = requestAnimationFrame(loop);
  }
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };
  function start() {
    if (playing) return;
    t0 = performance.now() - tPaused * 1000;
    playing = true;
    kick();
  }
  function stop() {
    if (!playing) return;
    tPaused = time();
    playing = false;
  }
  function setOptions(next) {
    opts = { ...opts, ...next };
    ensureAtlas(opts.shapes, opts.shapeDefs);
    if (opts.motion) start();
    else stop();
    draw(time());
    kick();
  }
  function setBrush(x, y, on) {
    brush = [x, y, on ? 0.025 : 0];
    if (on && !settle) settle = 700; // semeou: cresce mais um pouco e para
    kick();
  }
  function reseed() {
    salt = Math.floor(Math.random() * 1e6);
    lastSim = performance.now();
    if (ensureSim()) seedSim();
    draw(time());
  }
  function setLens(x, y, on) {
    lensTo = [x, y, on ? 1 : 0];
    kick();
  }
  function setSize(w, h) {
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    fitLayers(w, h);
    draw(time());
  }

  // maior lado que esta placa aguenta (pedir mais corta a imagem)
  const maxSide = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));

  // PNG grande: a casa cresce na mesma proporção, a imagem fica igual.
  // toBlob copia a imagem na hora da chamada, então o canvas volta ao tamanho
  // da prévia antes de esperar o arquivo: nada mais o encontra gigante.
  let bare = false; // este PNG sai sem o fundo
  function exportPNG(W, H, clear = false) {
    if (rec) return Promise.resolve(null);
    const w = canvas.width;
    const h = canvas.height;
    const fit = Math.min(1, maxSide / Math.max(W, H));
    lens = [...lensTo];
    exporting = true;
    bare = clear;
    let blob;
    try {
      canvas.width = Math.round(W * fit);
      canvas.height = Math.round(H * fit);
      cellScale = canvas.width / w;
      const whole = drawWhole(gl, canvas, () => draw(time()));
      blob = new Promise((r) => whole.toBlob(r, 'image/png'));
    } finally {
      cellScale = 1;
      canvas.width = w;
      canvas.height = h;
      exporting = false;
      bare = false;
      draw(time());
    }
    return blob;
  }

  // SVG: uma passada pequena (uma casa por pixel) diz forma, giro, cor e
  // tamanho de cada casa; o desenho de cada forma vem do catálogo do Kata
  // SVG sai com a imagem inteira: o Revelar fica de fora
  function exportSVG(clear = false) {
    if (!opts.palette || opts.mode === 'lines' || (opts.mode === 'grit' && opts.gritForm !== 'kata') || !shapeN) return null;
    still = true;
    try {
      return opts.mode === 'ink' ? inkSVG(clear) : gridSVG(clear);
    } finally {
      still = false;
      draw(time());
    }
  }
  const SZ = 100;
  function svgSymbols() {
    const defs = opts.shapeDefs || {};
    const bodies = atlasKeysNow.map((k) => {
        const def = formDef(k, defs[k]);
        const body = def?.draw ? def.draw(SZ, 'currentColor', 'tl', {}) : `<circle cx="50" cy="50" r="45" fill="currentColor"/>`;
        return body.replace(/\s*\/>/g, '/>').trim();
    });
    // cada forma vai desenhada no lugar, com a cor nela: o Illustrator não lê
    // <use href> nem cor herdada, e abria o arquivo todo preto
    const flat = (text, base) =>
      text.replace(/<use href="#s(\d+)" transform="([^"]*)"(?: style="color:([^"]*)")?\/>/g, (_, i, tf, color) => {
        const body = (bodies[i] || '').replaceAll('currentColor', color || base);
        const lone = /^<\w+[^>]*\/>$/.test(body) && !/ transform=/.test(body);
        return lone ? body.replace(/^<\w+/, (tag) => `${tag} transform="${tf}"`) : `<g transform="${tf}">${body}</g>`;
      });
    // formas enviadas como imagem (Azulejo) desenham com máscara: sem o
    // <mask> nas defs elas sumiriam do SVG
    const maskDefs = atlasKeysNow
      .map((k) => defs[k])
      .filter((d) => d?.maskId && d.maskDataUrl)
      .map((d) => `<mask id="${d.maskId}" maskContentUnits="objectBoundingBox"><image href="${d.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask>`)
      .join('');
    // formas da mesma cor juntas num <path>: vazadas à parte (regra par-ímpar)
    const segs = bodies.map((b) => shapeSegs(b));
    const pile = () => {
      const box = [[], []];
      return {
        // false: esta não dá (máscara, contorno, vazada que encosta na vizinha)
        put(i, m, loose = true) {
          const s = segs[i];
          if (!s || (s.even && !loose)) return false;
          box[+s.even].push(placeSegs(s.segs, m));
          return true;
        },
        raw: (d) => box[0].push(d),
        // forma maior que a casa: cortada na beirada dela
        cut(i, turn, m, r) {
          const s = segs[i];
          const c = s && clipSegs(s.segs, turn, r);
          if (!c) return false;
          if (c.length) box[+s.even].push(placeSegs(c, m));
          return true;
        },
        // de mil em mil: um path gigante trava o Illustrator
        text: () => box.map((list, even) => {
          let out = '';
          for (let i = 0; i < list.length; i += 1000) out += `<path${even ? ' fill-rule="evenodd"' : ''} d="${list.slice(i, i + 1000).join('')}"/>`;
          return out;
        }).join(''),
      };
    };
    return { defs: maskDefs, flat, pile };
  }
  // lê uma passada de dados (uma casa por pixel) do shader ligado agora
  function readCells(cols, rows) {
    const fb = gl.createFramebuffer();
    const tx = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    gl.viewport(0, 0, cols, rows);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(cols * rows * 4);
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tx);
    gl.viewport(0, 0, canvas.width, canvas.height);
    return px;
  }
  // tintas: um grupo por tinta, já separado pra imprimir. No papel claro elas
  // multiplicam; no escuro a mais clara fica por cima.
  function inkSVG(clear) {
    const pal = opts.palette;
    const W = canvas.width;
    const H = canvas.height;
    const cs = Math.max(1, opts.cell);
    const half = Math.ceil(Math.hypot(W, H) / cs / 2) + 3;
    if (half > 250 || ((W * H) / (cs * cs)) * opts.inks > 90000) return { tooMany: true };
    draw(time());
    if (!inkProg()) return null;
    const { defs, flat, pile } = svgSymbols();
    const square = (r) => [['M', -r, -r], ['L', r, -r], ['L', r, r], ['L', -r, r], ['Z']];
    const { p, u } = inkProg();
    const plan = inkPlan(pal, opts.inks);
    const place = plates(plan.inks.length, opts.inkAngle, opts.inkSlip, W, H);
    const bg = hexRgb(pal.bg);
    let count = 0;
    const layers = plan.inks.map((hex, k) => {
      gl.useProgram(p);
      gl.uniform1i(u.uData, k + 1);
      const px = readCells(512, 512);
      gl.uniform1i(u.uData, 0);
      const { a, x, y } = place[k];
      const out = [];
      const path = pile();
      const B = lattice(a, W, H, cs, tiled()).from;
      for (let j = 256 - half; j < 256 + half; j++)
        for (let i = 256 - half; i < 256 + half; i++) {
          const o = (j * 512 + i) * 4;
          const size = (px[o + 2] / 255) * 2;
          if (size < 0.02) continue;
          const qx = (i - 256 + 0.5) * cs;
          const qy = (j - 256 + 0.5) * cs;
          const cx = B[0] * qx + B[1] * qy + W / 2 + x;
          const cy = H - (B[2] * qx + B[3] * qy + H / 2 + y);
          if (cx < -cs || cy < -cs || cx > W + cs || cy > H + cs) continue;
          count++;
          const at = `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${((-a * 180) / Math.PI).toFixed(2)}) scale(${(cs / SZ).toFixed(4)} ${(-cs / SZ).toFixed(4)})`;
          const g = cs / SZ;
          const M = [g * B[0], -g * B[2], g * B[1], -g * B[3], cx, cy];
          // casa cheia: um tico maior, pra não abrir fresta entre vizinhas
          if (size > 1.95) {
            path.raw(placeSegs(square(51), M));
            continue;
          }
          const shape = Math.round((px[o] / 255) * 64);
          const turn = Math.round((px[o + 1] / 255) * 4) * -90;
          const core = (px[o + 3] / 255) * 100;
          {
            // a forma, girada em quartos e no tamanho da casa
            const q = (turn * Math.PI) / 180;
            const [c2, s2] = [Math.round(Math.cos(q)) * size, Math.round(Math.sin(q)) * size];
            const [e2, f2] = [-50 * (c2 - s2), -50 * (s2 + c2)];
            const m = [M[0] * c2 + M[2] * s2, M[1] * c2 + M[3] * s2, -M[0] * s2 + M[2] * c2, -M[1] * s2 + M[3] * c2, M[0] * e2 + M[2] * f2 + cx, M[1] * e2 + M[3] * f2 + cy];
            if (size > 1 ? path.cut(shape, [c2, s2, -s2, c2, e2, f2], M, 50) : path.put(shape, m)) {
              if (core > 1) path.raw(placeSegs(square(Math.min(50, core)), M));
              continue;
            }
          }
          const mid = core > 1 ? `<rect x="${(-core).toFixed(1)}" y="${(-core).toFixed(1)}" width="${(core * 2).toFixed(1)}" height="${(core * 2).toFixed(1)}"${size > 1 ? '' : ` transform="${at}"`}/>` : '';
          const use = mid + `<use href="#s${shape}" transform="${size > 1 ? '' : at + ' '}scale(${size.toFixed(3)}) rotate(${turn}) translate(-50 -50)"/>`;
          out.push(size > 1 ? `<g transform="${at}" clip-path="url(#casa)">${use}</g>` : use);
        }
      // multiplicar pede a tinta sem a cor do papel; no escuro a mais clara cobre
      const ink = plan.light ? `rgb(${hexRgb(hex).map((v, i) => Math.round(Math.min(1, v / Math.max(0.02, bg[i])) * 255)).join(',')})` : hex;
      return `<g id="tinta-${k + 1}" fill="${ink}" style="color:${ink}${plan.light ? ';mix-blend-mode:multiply' : ''}">${path.text()}${flat(out.join(''), ink)}</g>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}<clipPath id="casa"><rect x="-50" y="-50" width="100" height="100"/></clipPath></defs><g style="isolation:isolate">${clear ? '' : `<rect width="${W}" height="${H}" fill="${pal.bg}"/>`}${layers.join('')}</g></svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), cells: count };
  }
  function gridSVG(clear) {
    const pal = opts.palette;
    if (!pal || opts.mode === 'lines' || (opts.mode === 'grit' && opts.gritForm !== 'kata') || !shapeN) return null;
    const W = canvas.width;
    const H = canvas.height;
    const cs = cellNow();
    const cols = Math.ceil(W / cs);
    const rows = Math.ceil(H / cs);
    // forma simples pesa pouco: cabe o dobro de casas
    const plain = atlasKeysNow.every((k) => (formDef(k, (opts.shapeDefs || {})[k])?.draw?.(SZ, 'currentColor', 'tl', {}) || '').length < 170);
    if (cols * rows > (plain ? 200000 : 90000)) return { tooMany: true };
    draw(time());
    const fb = gl.createFramebuffer();
    const tx = gl.createTexture();
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    gl.viewport(0, 0, cols, rows);
    gl.uniform1i(U.uData, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(cols * rows * 4);
    gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let step = null;
    if (opts.sub > 0) {
      gl.uniform1i(U.uData, 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      step = new Uint8Array(cols * rows * 4);
      gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, step);
    }
    gl.uniform1i(U.uData, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tx);
    gl.activeTexture(gl.TEXTURE0);
    draw(time());
    const tones = tonesNow(pal);
    const symbols = svgSymbols();
    const k = cs / SZ;
    // um grupo por cor: a casa cheia vira faixa e a cor aparece uma vez só
    const fills = new Map();
    const marks = new Map();
    const bars = new Map();
    // a cor da forma de dentro, na mesma conta da tela
    const third = (a, b) => {
      const n = Math.max(tones.length, 1);
      if (!opts.nestInk) return a;
      for (let k = 1; k <= n; k++) {
        const c = ((a > 7 ? n - 1 : a) + k) % n;
        if (c !== a && c !== b) return c;
      }
      return a;
    };
    const paths = new Map();
    const add = (map, ink, s) => (map.has(ink) ? map.get(ink).push(s) : map.set(ink, [s]));
    const n2 = (v) => String(+v.toFixed(2));
    let count = 0;
    // casas cheias lado a lado, da mesma cor, saem numa faixa
    let band = null;
    const flush = () => {
      if (band) add(fills, band.ink, `M${n2(band.x * cs)} ${n2(H - (band.y + 1) * cs)}h${n2(band.n * cs)}v${n2(cs)}h${n2(-band.n * cs)}z`);
      band = null;
    };
    const full = (ink, x, y, m) => {
      if (m > 1) return add(fills, ink, `M${n2(x * cs)} ${n2(H - (y + m) * cs)}h${n2(m * cs)}v${n2(m * cs)}h${n2(-m * cs)}z`);
      if (band && band.ink === ink && band.y === y && band.x + band.n === x) band.n++;
      else {
        flush();
        band = { ink, x, y, n: 1 };
      }
    };
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        // casa grande cobre várias: sai uma vez só, no canto dela
        const m = step ? 1 << step[o] : 1;
        if (m > 1 && (x % m || y % m)) continue;
        const [side, unit] = [cs * m, k * m];
        const both = px[o + 2];
        const ci = both % 9;
        const under = (both - ci) / 9;
        if (under < 8) full(tones[under] || tones[0], x, y, m);
        if (ci >= 8) continue;
        let code = Math.round((px[o] / 255) * 64);
        const swap = code >= 20 ? 1 : 0;
        const shape = code - 2 - swap * 20;
        const ink = tones[ci] || tones[0];
        const size = (px[o + 3] / 255) * 1.5;
        const ang = (px[o + 1] / 255) * 360;
        // a casa y da passada conta de baixo pra cima
        const X = x * cs;
        const Y = H - (y + m) * cs;
        count++;
        if (shape === -2) {
          const w = Math.min(1, size) * side;
          const o2 = (side - w) / 2;
          add(bars, ink, ang > 45 ? `M${n2(X)} ${n2(Y + o2)}h${n2(side)}v${n2(w)}h${n2(-side)}z` : `M${n2(X + o2)} ${n2(Y)}h${n2(w)}v${n2(side)}h${n2(-w)}z`);
          continue;
        }
        if (shape < 0 || swap) full(ink, x, y, m);
        if (shape < 0) continue;
        // o shader lê a forma de cabeça pra baixo e gira ao contrário: o
        // mesmo aqui, pro SVG sair igual ao PNG
        // mover, espelhar, girar e centrar, numa conta só
        const a = (-ang * Math.PI) / 180;
        // as de dentro vêm por cima, cada andar no seu grupo
        const nest = opts.mode === 'blend' && opts.nest ? opts.nestN || 1 : 0;
        const field = swap ? ci : under;
        const inner = nest ? third(field, swap ? 8 : ci) : 0;
        for (let j = 0; j <= nest; j++) {
          const sz = size * ((opts.nestK ?? 50) / 100) ** j;
          const g = unit * sz;
          const [ma, mb, mc, md] = [g * Math.cos(a), -g * Math.sin(a), -g * Math.sin(a), -g * Math.cos(a)];
          const color = j % 2 ? (inner > 7 ? pal.bg : tones[inner] || tones[0]) : swap ? pal.bg : ink;
          const own = j + color;
          if (!paths.has(own)) paths.set(own, symbols.pile());
          if (opts.mode === 'blend' && sz > 1.001) {
            // maior que a casa: cortada na beirada dela, como na tela
            const [ca, sa] = [sz * Math.cos(a), sz * Math.sin(a)];
            const turn = [ca, -sa, -sa, -ca, -50 * (ca - sa), 50 * (sa + ca)];
            if (paths.get(own).cut(shape, turn, [unit, 0, 0, unit, X + side / 2, Y + side / 2], 50)) continue;
          }
          const [tx2, ty2] = [X + side / 2 - 50 * (ma + mc), Y + side / 2 - 50 * (mb + md)];
          if (paths.get(own).put(shape, [ma, mb, mc, md, tx2, ty2], sz <= 1.001)) continue;
          add(marks, own, `<use href="#s${shape}" transform="matrix(${[ma, mb, mc, md].map((v) => +v.toFixed(4))} ${n2(tx2)} ${n2(ty2)})"/>`);
        }
      }
    flush();
    const body =
      [...fills].map(([ink, d]) => `<path fill="${ink}" shape-rendering="crispEdges" d="${d.join('')}"/>`).join('') +
      [...bars].map(([ink, d]) => `<path fill="${ink}" shape-rendering="crispEdges" d="${d.join('')}"/>`).join('') +
      [...paths].sort((a, b) => a[0][0] - b[0][0]).map(([own, p]) => [own.slice(1), p, own]).map(([ink, p, own]) => `<g fill="${ink}">${p.text()}${symbols.flat((marks.get(own) || []).join(''), ink).replaceAll(` fill="${ink}"`, '')}</g>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${symbols.defs}</defs>${clear ? '' : `<rect width="${W}" height="${H}" fill="${pal.bg}"/>`}${body}</svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), cells: count };
  }

  // vídeo: uma volta inteira do tempo, então o fim emenda no começo
  function pickMime(sound) {
    const list = sound ? ['video/mp4;codecs="avc1,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'] : ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    if (rec.recorder.busy) return;
    const t = (recNow(rec.recorder) - rec.start) / 1000;
    if (rec.file) return fileRecFrame();
    if (t >= rec.dur) {
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
      return;
    }
    draw(rec.from + t);
    if (rec.comp) {
      // Reação e câmera não voltam sozinhas: no último quarto o quadro do
      // começo aparece por cima aos poucos, então o vídeo emenda
      const c = rec.comp.getContext('2d');
      c.globalAlpha = 1;
      c.drawImage(canvas, 0, 0);
      if (!rec.first) {
        rec.first = document.createElement('canvas');
        rec.first.width = canvas.width;
        rec.first.height = canvas.height;
        rec.first.getContext('2d').drawImage(canvas, 0, 0);
      }
      const p = t / rec.dur;
      if (p > 0.75) {
        const k = (p - 0.75) / 0.25;
        c.globalAlpha = k * k * (3 - 2 * k);
        c.drawImage(rec.first, 0, 0);
        c.globalAlpha = 1;
      }
    }
    rec.track.requestFrame?.();
  }
  // vídeo enviado: a gravação segue o relógio do arquivo, do começo ao fim
  function fileRecFrame() {
    const at = rec.now ? rec.now() : srcEl?.currentTime || 0;
    // o arquivo travou (disco, formato torto): fecha com o que já tem
    const stuck = performance.now() - rec.start > (rec.dur * 2 + 10) * 1000;
    if (srcEl !== rec.el) return rec.recorder.state !== 'inactive' && rec.recorder.stop();
    if (srcEl.ended || at >= rec.dur - 0.01 || stuck) {
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
      return;
    }
    draw(rec.from + (rec.span * at) / rec.dur);
    rec.track.requestFrame?.();
    rec.onTime?.(at, rec.dur);
  }
  // size: [largura, altura] do vídeo, ou null pra gravar no tamanho da prévia
  // file: { cue, release, dur, onTime } quando a fonte é um vídeo enviado
  function recordLoop(size, onDone, file) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const home = [canvas.width, canvas.height];
    const restore = () => {
      rec = null;
      cellScale = 1;
      if (canvas.width !== home[0]) canvas.width = home[0];
      if (canvas.height !== home[1]) canvas.height = home[1];
    };
    try {
      // antes do captureStream: o vídeo nasce no tamanho certo
      const [w, h] = size || home.map((v) => Math.max(2, Math.round(v / 2) * 2)); // H.264 exige par
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      cellScale = w / home[0];
      if (!file) return startRec(restore, onDone);
      rec = { recorder: null }; // já conta como gravando enquanto o vídeo volta pro começo
      draw(time());
      file
        .cue()
        .then((sound) => !dead && startRec(restore, onDone, file, sound))
        .catch((err) => {
          console.error(err);
          file.release();
          if (dead) return;
          restore();
          draw(time());
          onDone?.(null);
        });
    } catch (err) {
      console.error(err);
      restore();
      draw(time());
      onDone?.(null);
    }
  }
  function startRec(restore, onDone, file, sound) {
    const noLoop = opts.source === 'reaction' || opts.source === 'camera';
    let comp = null;
    if (noLoop) {
      comp = document.createElement('canvas');
      comp.width = canvas.width;
      comp.height = canvas.height;
    }
    const film = steadyRecorder(comp || canvas, { pull: !!file || !!sound, sound });
    const stream = film?.stream || (comp || canvas).captureStream(0);
    if (sound && !film) stream.addTrack(sound);
    const mimeType = pickMime(!!sound);
    const recorder = film || new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6, ...(sound ? { audioBitsPerSecond: 192e3 } : {}) } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      // a trilha de som é do vídeo enviado e serve pra próxima gravação
      stream.getTracks().forEach((tr) => tr !== sound && tr.stop());
      file?.release();
      // trocou de aba no meio: o pedaço gravado não fecha o loop, joga fora
      if (dead) return;
      const type = recorder.mimeType || mimeType || 'video/webm';
      restore();
      draw(time());
      onDone?.({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    lens = [...lensTo];
    const turn = loopSec / opts.speed;
    rec = { recorder, track: stream.getVideoTracks()[0], start: recNow(recorder), dur: turn, from: time(), comp, first: null };
    // Revelar começa do nada: o vídeo abre no nascimento e fecha no sumiço
    if (opts.motion && REVEALS[opts.reveal]) rec.from = 0;
    if (file) {
      // voltas inteiras do movimento dentro do vídeo; parado, fica parado
      Object.assign(rec, { file, el: srcEl, dur: file.dur, now: file.now, onTime: file.onTime, span: opts.motion ? Math.max(1, Math.round(file.dur / turn)) * turn : 0 });
      // o arquivo só anda com o gravador já ligado: não perde o começo
      const el = srcEl;
    }
    recorder.start();
    if (file) file.roll ? file.roll(recorder) : srcEl.play().catch(() => {});
    recFrame();
    kick();
  }

  let dead = false;
  function dispose() {
    dead = true;
    cancelAnimationFrame(raf);
    playing = false;
    if (rec?.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // Revelar ligado agora: começa do começo
  function rewind() {
    t0 = performance.now();
    tPaused = 0;
    draw(time());
  }
  // o canvas com a imagem inteira, só enquanto quem chamou copia (miniatura)
  function stillCanvas() {
    if (rec || !opts.motion || !REVEALS[opts.reveal]) return canvas;
    still = true;
    draw(time());
    still = false;
    queueMicrotask(() => !dead && draw(time()));
    return canvas;
  }

  return { turn: () => loopSec / opts.speed, rewind, stillCanvas, kick, onContextLost: (fn) => (onLost = fn), onDraw: (fn) => (onDraw = fn), look: () => ({ background: opts.palette?.bg, colors: opts.palette?.colors || [] }), getPaint, setPaint, paintAt, endPaint, clearPaint, hasPaint: () => paint.used, setMaskText, exportSVG, setOptions, setSource, setLens, setBrush, reseed, canReact: () => canFloat, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, recordLoop, isRecording: () => !!rec, dispose };
}

