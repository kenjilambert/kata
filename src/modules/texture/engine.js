// Aba Textura: uma imagem (ruído gerado, degradê, foto ou câmera) redesenhada
// com as formas do Kata bem pequenas, como pixel. Quatro jeitos (meio-tom,
// pontilhado, forma por tom, linhas), distorções por cima e uma lente que
// segue o mouse. O tempo anda num círculo: o vídeo emenda o fim no começo.
import { atlasKeys, buildAtlas } from '../illusion/atlas.js';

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
uniform sampler2D uAtlas;
uniform int uShapeN;
uniform float uOrder[16]; // formas da menos cheia pra mais cheia
uniform int uMix;         // 1 = cada casa sorteia a forma
uniform int uTurn;        // 1 = cada casa gira a forma
uniform float uSeed;
uniform int uSub;         // subdividir: 0, 1 ou 2 níveis onde tem detalhe
uniform float uSubT;      // quanto detalhe pede casa menor
uniform int uFlowAlign;   // 1 = a forma gira pro lado que a imagem corre
uniform int uLayer2;      // camada por cima: 0 nada, 1 cheia, 2 contorno
uniform float uL2Mult;    // tamanho da camada por cima (× a casa)
uniform sampler2D uSim;   // Reação: o desenho que cresce sozinho
uniform sampler2D uPaint; // pincel (vermelho = pintado), y pra cima
uniform int uPaintOp;     // 0 nada, 1 inverte, 2 troca a cor, 3 apaga, 4 outro jeito
uniform int uMode2;       // o jeito da área pintada (pincel "Outro jeito")
uniform sampler2D uMask;  // máscara de texto (vermelho = letra)
uniform int uMaskOn;      // 0 nada, 1 só dentro das letras, 2 só fora
uniform int uLevels;      // poucos tons: 0 desligado, 2 a 6
uniform float uEdge;      // só as bordas: 0 desligado, até 1
uniform vec4 uQuad[64];   // encaixe: quanto cada forma (e giro) enche cada quarto da casa
uniform int uData;        // 1 = passada de dados pro SVG (uma casa por pixel)
out vec4 outColor;

const float PI = 3.14159265;
const float TAU = 6.28318531;

float hash(vec2 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.7) * 43758.5453); }
float hash3(vec3 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)) + uSeed * 13.7) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y);
  float b = mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y);
  return mix(a, b, f.z);
}
// o tempo entra como um círculo em (y, z): volta igual ao começo
vec3 loopP(vec2 p, float r) { return vec3(p.x, p.y + r * cos(uTh), r * sin(uTh)); }
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * noise3(loopP(p, 0.8 / a * 0.35));
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s / 0.97;
}
float cells(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d = 9.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      float h = hash(i + g);
      vec2 o = 0.5 + 0.4 * vec2(cos(uTh + h * TAU), sin(uTh + h * 9.1));
      d = min(d, length(g + o - f));
    }
  return clamp(d, 0.0, 1.0);
}
float noiseAt(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * uScale;
  if (uNoise == 1) return cells(p * 1.4);
  if (uNoise == 2) return 1.0 - abs(fbm(p) * 2.0 - 1.0) * 1.6;
  if (uNoise == 3) return hash(floor(uv * uRes / max(uCell, 1.0)) + floor(uTh * 4.0) * 7.0);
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
    float a = atan(c.y, c.x);
    float g = length(c) * 1.35 + 0.12 * sin(a * 3.0 + uTh);
    return vec3(clamp(1.0 - g, 0.0, 1.0));
  }
  return vec3(noiseAt(uv));
}
vec2 distort(vec2 uv, float row) {
  float A = uAmt;
  if (uDist == 1) uv.x += A * 0.06 * sin(uv.y * 18.0 + uTh) + A * 0.03 * sin(uv.y * 47.0 - uTh * 2.0);
  else if (uDist == 2) {
    vec2 p = uv * 3.0;
    uv += A * 0.12 * (vec2(noise3(loopP(p, 0.5)), noise3(loopP(p + 7.3, 0.5))) - 0.5);
  } else if (uDist == 3) {
    vec2 c = uv - 0.5;
    float r = length(c);
    float a = A * 4.0 * exp(-r * 3.0) * sin(uTh);
    uv = 0.5 + mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
  } else if (uDist == 4) {
    float band = floor(row / 3.0);
    float h = hash(vec2(band, floor(uTh * 1.27)));
    if (h > 0.62) uv.x += (hash(vec2(band, 3.0 + floor(uTh * 1.27))) - 0.5) * A * 0.5;
  } else if (uDist == 6) {
    // escorrer: cada coluna desce um tanto, como tinta pingando
    float colx = floor(uv.x * uRes.x / max(uCell, 1.0));
    float h = hash(vec2(colx, 11.0));
    float drip = smoothstep(0.35, 1.0, noise3(vec3(colx * 0.37, uv.y * 2.0, 0.0) + vec3(0.0, 0.6 * cos(uTh), 0.6 * sin(uTh))));
    uv.y += A * 0.45 * h * drip;
  } else if (uDist == 5) {
    vec2 c = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float m = 6.0;
    float a = mod(atan(c.y, c.x) + uTh / m, TAU / m);
    a = min(a, TAU / m - a);
    float r = length(c) * (1.0 + A * 0.4 * sin(uTh));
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
  c = clamp(c + 0.5, 0.004, 0.996);
  vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
  float g = f * 0.25;
  return textureGrad(uAtlas, (cell + c) * 0.25, vec2(g, 0.0), vec2(0.0, g)).a;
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

float toneUV(vec2 uv, float row) { return tone(textureLod(uPre, uv, 0.0).rgb); }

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
int inkIdx(vec3 sc, float l) { return uColor == 2 ? nearestIdx(sc) : uColor == 1 ? max(uToneN - 1, 0) : toneIdx(l); }

// o que vai numa casa: forma, giro, cor, tamanho, invertida ou não
struct Cell { float shape; float rot; float ang; int ci; float size; int swap; float t; };

// cuv: onde ler a imagem; px1: lado da casa em pixels; lines: só tom e cor
Cell cellAt(vec2 id, vec2 cuv, float cs, float base, float row, bool lines) {
  Cell C = Cell(0.0, 0.0, 0.0, 8, 1.0, 0, 1.0);
  vec2 key = id * cs / base; // a mesma casa sorteia igual em qualquer tamanho
  C.rot = uTurn == 1 ? floor(hash(key + 17.0) * 4.0) : 0.0;
  float pick = uMix == 1 ? floor(hash(key + 3.0) * float(max(uShapeN, 1))) : 0.0;
  int mode = lines ? 3 : uMode;
  int op = 0;
  if (uPaintOp > 0 && textureLod(uPaint, cuv, 0.0).r > 0.5) op = uPaintOp;
  if (op == 4) mode = uMode2;
  if (uMaskOn > 0) {
    bool inside = textureLod(uMask, cuv, 0.0).r > 0.5;
    if (inside != (uMaskOn == 1)) return C;
  }
  if (op == 3) return C;
  vec3 sc = textureLod(uPre, cuv, 0.0).rgb;
  float t = tone(sc);
  // bordas e "formas seguem a imagem" usam a mesma conta: o quanto o tom muda
  if (uEdge > 0.001 || (uFlowAlign == 1 && !lines)) {
    vec2 e = vec2(cs / uRes.x, cs / uRes.y) * 0.75;
    vec4 g = tone4(cuv, vec2(e.x, 0.0), vec2(-e.x, 0.0), vec2(0.0, e.y), vec2(0.0, -e.y), row);
    vec2 gr = vec2(g.x - g.y, g.z - g.w);
    if (uEdge > 0.001) t = 1.0 - clamp(length(gr) * (1.5 + uEdge * 12.0), 0.0, 1.0);
    if (uFlowAlign == 1 && !lines && abs(gr.x) + abs(gr.y) > 0.002) C.ang = atan(gr.y, gr.x);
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
  } else {
    // forma por tom: claro pede forma vazia, escuro forma cheia
    int n = max(uShapeN, 1);
    int k = int(clamp(floor((1.0 - t) * float(n)), 0.0, float(n - 1)));
    C.shape = uOrder[k];
    if (t <= 0.97) C.ci = inkIdx(sc, t * 0.7);
  }
  if (op == 2 && C.ci < 8) C.ci = C.ci + 1 >= max(uToneN, 1) ? 0 : C.ci + 1;
  return C;
}

vec3 drawCell(Cell C, vec2 l, float f) {
  if (C.ci >= 8) return uBg;
  vec3 ink = pal(C.ci);
  if (C.shape < -0.5) return ink; // casa cheia
  vec2 q = (l - 0.5) / max(C.size, 0.001) + 0.5;
  float m = shapeMask(q, C.shape, C.rot, f / max(C.size, 0.05), C.ang);
  if (C.swap == 1) m = 1.0 - m;
  return mix(uBg, ink, m);
}

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 res = uRes;
  float base = max(uCell, 1.0);
  bool data = uData == 1;
  float row = data ? floor(px.y) : px.y / base;
  // subdividir: começa com casas grandes e parte onde a imagem muda muito
  float cs = base;
  vec2 id = floor(px);
  if (!data) {
    cs = base * pow(2.0, float(uSub));
    id = floor(px / cs);
    for (int lv = 0; lv < 2; lv++) {
      if (lv >= uSub) break;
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
  if (data) {
    // SVG: este pixel é uma casa; guarda forma, giro, cor e tamanho
    float tot = mod(C.rot * 1.5707963 + C.ang + 6.2831853, 6.2831853) / 6.2831853;
    outColor = vec4((C.shape + 2.0 + float(C.swap) * 20.0) / 64.0, tot, float(C.ci) / 16.0, clamp(C.size / 1.2, 0.0, 1.0));
    return;
  }
  vec3 col;
  if (lines) {
    float th = (1.0 - C.t) * 0.95;
    float d = abs(fract(px.y / base) - 0.5);
    float m = C.ci >= 8 ? 0.0 : 1.0 - smoothstep(th * 0.5 - 1.0 / base, th * 0.5 + 1.0 / base, d);
    col = mix(uBg, pal(min(C.ci, 7)), m);
  } else {
    col = drawCell(C, fract(px / cs), 1.0 / cs);
  }

  // camada por cima: formas maiores, cheias ou só o contorno
  if (uLayer2 > 0) {
    float s2 = base * uL2Mult;
    vec2 id2 = floor(px / s2);
    vec2 l2 = fract(px / s2);
    float t2 = toneUV((id2 + 0.5) * s2 / res, row);
    float sz = sqrt(1.0 - t2);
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
  outColor = vec4(col, 1.0);
}`;

function hexToRgb(hex) {
  const h = (hex || '#000000').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const MODES = { halftone: 0, dither: 1, tone: 2, lines: 3, fit: 4 };
const PAINT_OPS = { invert: 1, color: 2, erase: 3, mode: 4 };
const NOISES = { cloud: 0, cells: 1, veins: 2, grain: 3 };
const DISTS = { none: 0, wave: 1, flow: 2, swirl: 3, glitch: 4, mirror: 5, drip: 6 };
const SOURCES = { noise: 0, gradient: 1, image: 2, camera: 2, reaction: 3 };
// Reação: alimentação e morte de cada padrão (as receitas clássicas)
const REACTIONS = { spots: [0.03, 0.062], maze: [0.029, 0.057], coral: [0.0545, 0.062], split: [0.0367, 0.0649] };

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
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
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
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  const UP = {};
  for (const n of ['uRes', 'uTh', 'uSrc', 'uHasSrc', 'uSrcAspect', 'uSource', 'uNoise', 'uScale', 'uCell', 'uMode', 'uDist', 'uAmt', 'uLens', 'uContrast', 'uBright', 'uInvert', 'uTones', 'uToneN', 'uBg', 'uColor', 'uAtlas', 'uShapeN', 'uOrder', 'uMix', 'uTurn', 'uSeed', 'uSub', 'uSubT', 'uFlowAlign', 'uLayer2', 'uL2Mult', 'uSim', 'uPaint', 'uPaintOp', 'uMode2', 'uMask', 'uMaskOn', 'uLevels', 'uEdge', 'uQuad', 'uData', 'uPre']) {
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
  const atlasTex = mkTex();
  const srcTex = mkTex();
  gl.uniform1i(U.uAtlas, 0);
  gl.uniform1i(U.uSrc, 1);
  gl.uniform1i(U.uSim, 2);
  gl.uniform1i(U.uPaint, 4);
  gl.uniform1i(U.uMask, 5);
  gl.uniform1i(U.uPre, 7);
  gl.useProgram(preProg);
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
  function seedSim() {
    if (!sim) return;
    const { w, h } = sim;
    const data = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = 1;
      data[i * 4 + 3] = 1;
    }
    // sementes: quadradinhos espalhados
    const n = 18 + Math.floor(Math.random() * 14);
    for (let k = 0; k < n; k++) {
      const cx = Math.floor(Math.random() * w);
      const cy = Math.floor(Math.random() * h);
      const r = 2 + Math.floor(Math.random() * 5);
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
    const w = 360;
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
  let atlasKeysNow = [];
  let atlasKey = '';
  let atlasJob = 0;
  function ensureAtlas(allowed, defs) {
    const keys = atlasKeys(allowed, defs || undefined);
    const key = keys.join(',');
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
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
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
    if (!el) return draw(time());
    const w = el.videoWidth || el.naturalWidth || el.width;
    const h = el.videoHeight || el.naturalHeight || el.height;
    srcAspect = w && h ? w / h : 1;
    uploadSrc();
    draw(time());
  }
  function uploadSrc() {
    if (!srcEl) return;
    if (srcEl.tagName === 'VIDEO' && srcEl.readyState < 2) return;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcEl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (srcEl.videoWidth) srcAspect = srcEl.videoWidth / srcEl.videoHeight;
  }

  let opts = {
    source: 'noise', noise: 'cloud', scale: 3, cell: 10, mode: 'tone', dist: 'flow', amount: 30, lens: true,
    contrast: 120, bright: 0, invert: false, color: 'palette', mix: false, turn: false, motion: true, speed: 1, seed: 1,
    palette: null, shapes: [], shapeDefs: null,
  };
  let lens = [0.5, 0.5, 0];
  let lensTo = [0.5, 0.5, 0];
  let cellScale = 1; // no PNG e no vídeo a casa cresce junto com a imagem
  let loopSec = 8;
  let raf = 0;
  let playing = false;
  let t0 = performance.now();
  let tPaused = 0;
  const time = () => (playing ? (performance.now() - t0) / 1000 : tPaused);

  // a Reação tem relógio próprio: cresce mesmo com o movimento desligado e
  // não acelera quando os controles pedem vários desenhos seguidos
  let lastSim = performance.now();
  function draw(t) {
    const pal = opts.palette;
    if (!pal) return;
    const reacting = opts.source === 'reaction' && ensureSim();
    if (reacting && !exporting) {
      const now = performance.now();
      const steps = Math.min(40, Math.round(((now - lastSim) / 1000) * 300 * opts.speed));
      if (steps > 0) {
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
    setUniforms(UP, t, reacting, pal);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, reacting ? sim.tex[sim.cur] : srcTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pre.fb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // segunda: as formas
    gl.useProgram(prog);
    setUniforms(U, t, reacting, pal);
    gl.uniform4fv(U.uQuad, quad);
    gl.uniform1i(U.uData, 0);
    uploadLayer(paint);
    uploadLayer(mask);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, pre.tex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function setUniforms(U, t, reacting, pal) {
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTh, ((t * opts.speed) / loopSec) * Math.PI * 2);
    gl.uniform1i(U.uHasSrc, hasSrc ? 1 : 0);
    gl.uniform1f(U.uSrcAspect, srcAspect);
    gl.uniform1i(U.uSource, opts.source === 'image' || opts.source === 'camera' ? 2 : opts.source === 'reaction' && !reacting ? 0 : SOURCES[opts.source] ?? 0);
    gl.uniform1i(U.uSub, Math.max(0, Math.min(2, opts.sub || 0)));
    gl.uniform1f(U.uSubT, 0.08 + (1 - (opts.detail ?? 50) / 100) * 0.4);
    gl.uniform1i(U.uFlowAlign, opts.flowAlign ? 1 : 0);
    gl.uniform1i(U.uLayer2, { none: 0, fill: 1, outline: 2 }[opts.layer2] ?? 0);
    gl.uniform1f(U.uL2Mult, opts.l2Mult || 3);
    gl.uniform1i(U.uNoise, NOISES[opts.noise] ?? 0);
    gl.uniform1f(U.uScale, opts.scale);
    gl.uniform1f(U.uCell, Math.max(2, opts.cell * cellScale * (window.devicePixelRatio > 1 ? 1 : 1)));
    gl.uniform1i(U.uMode, MODES[opts.mode] ?? 2);
    gl.uniform1i(U.uDist, DISTS[opts.dist] ?? 0);
    gl.uniform1f(U.uAmt, opts.amount / 100);
    gl.uniform3f(U.uLens, lens[0], lens[1], opts.lens ? lens[2] : 0);
    gl.uniform1f(U.uContrast, opts.contrast / 100);
    gl.uniform1f(U.uBright, opts.bright / 100);
    gl.uniform1i(U.uInvert, opts.invert ? 1 : 0);
    const tones = [...pal.colors].sort((a, b) => lum(b) - lum(a)).slice(0, MAX_TONES);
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
    gl.uniform1f(U.uSeed, opts.seed % 997);
    gl.uniform1i(U.uMode2, MODES[opts.mode2] ?? 1);
    gl.uniform1i(U.uPaintOp, paint.used ? PAINT_OPS[opts.paintOp] ?? 0 : 0);
    gl.uniform1i(U.uMaskOn, maskText && opts.maskOn ? (opts.maskSide === 'out' ? 2 : 1) : 0);
    gl.uniform1i(U.uLevels, opts.posterize ? Math.max(2, Math.min(6, opts.levels || 3)) : 0);
    gl.uniform1f(U.uEdge, opts.edges ? Math.max(0.01, (opts.edgeAmt ?? 50) / 100) : 0);
  }

  let rec = null;
  // em movimento basta 30 quadros por segundo: metade do trabalho da placa
  let lastDraw = 0;
  function loop() {
    raf = 0;
    if (lost) return;
    const camera = srcEl && srcEl.tagName === 'VIDEO';
    // lente desligada não aparece (uLens.z = 0): não precisa redesenhar
    const lensMoving = opts.lens && (Math.abs(lensTo[2] - lens[2]) > 0.002 || Math.hypot(lensTo[0] - lens[0], lensTo[1] - lens[1]) > 0.001);
    const growing = opts.source === 'reaction' && canFloat;
    if (!playing && !camera && !lensMoving && !rec && !growing && brush[2] <= 0) return;
    const now = performance.now();
    if (rec) recFrame();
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
    kick();
  }
  function reseed() {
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
  function exportPNG(W, H) {
    if (rec) return Promise.resolve(null);
    const w = canvas.width;
    const h = canvas.height;
    const fit = Math.min(1, maxSide / Math.max(W, H));
    lens = [...lensTo];
    exporting = true;
    let blob;
    try {
      canvas.width = Math.round(W * fit);
      canvas.height = Math.round(H * fit);
      cellScale = canvas.width / w;
      draw(time());
      blob = new Promise((r) => canvas.toBlob(r, 'image/png'));
    } finally {
      cellScale = 1;
      canvas.width = w;
      canvas.height = h;
      exporting = false;
      draw(time());
    }
    return blob;
  }

  // SVG: uma passada pequena (uma casa por pixel) diz forma, giro, cor e
  // tamanho de cada casa; o desenho de cada forma vem do catálogo do Kata
  function exportSVG() {
    const pal = opts.palette;
    if (!pal || opts.mode === 'lines' || !shapeN) return null;
    const W = canvas.width;
    const H = canvas.height;
    const cs = Math.max(2, opts.cell);
    const cols = Math.ceil(W / cs);
    const rows = Math.ceil(H / cs);
    if (cols * rows > 90000) return { tooMany: true };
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
    gl.uniform1i(U.uData, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(tx);
    gl.activeTexture(gl.TEXTURE0);
    draw(time());
    const tones = [...pal.colors].sort((a, b) => lum(b) - lum(a)).slice(0, MAX_TONES);
    const defs = opts.shapeDefs || {};
    const SZ = 100;
    const sym = atlasKeysNow
      .map((k, i) => {
        const def = defs[k];
        const body = def?.draw ? def.draw(SZ, 'currentColor', 'tl', {}) : `<circle cx="50" cy="50" r="45" fill="currentColor"/>`;
        return `<g id="s${i}">${body}</g>`;
      })
      .join('');
    // formas enviadas como imagem (Azulejo) desenham com máscara: sem o
    // <mask> nas defs elas sumiriam do SVG
    const maskDefs = atlasKeysNow
      .map((k) => defs[k])
      .filter((d) => d?.maskId && d.maskDataUrl)
      .map((d) => `<mask id="${d.maskId}" maskContentUnits="objectBoundingBox"><image href="${d.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></mask>`)
      .join('');
    const k = cs / SZ;
    const out = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        const ci = Math.round((px[o + 2] / 255) * 16);
        if (ci >= 8) continue;
        let code = Math.round((px[o] / 255) * 64);
        const swap = code >= 20 ? 1 : 0;
        const shape = code - 2 - swap * 20;
        const ink = tones[ci] || tones[0];
        const size = (px[o + 3] / 255) * 1.2;
        const ang = (px[o + 1] / 255) * 360;
        // a casa y da passada conta de baixo pra cima
        const X = x * cs;
        const Y = H - (y + 1) * cs;
        if (shape < 0) {
          out.push(`<rect x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="${ink}" shape-rendering="crispEdges"/>`);
          continue;
        }
        const cx = (X + cs / 2).toFixed(2);
        const cy = (Y + cs / 2).toFixed(2);
        // o shader lê a forma de cabeça pra baixo e gira ao contrário: o
        // mesmo aqui, pro SVG sair igual ao PNG
        const tf = `translate(${cx} ${cy}) scale(${(k * size).toFixed(4)} ${(-k * size).toFixed(4)}) rotate(${(-ang).toFixed(1)}) translate(-50 -50)`;
        if (swap) out.push(`<rect x="${X.toFixed(1)}" y="${Y.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="${ink}"/><use href="#s${shape}" transform="${tf}" style="color:${pal.bg}"/>`);
        else out.push(`<use href="#s${shape}" transform="${tf}" style="color:${ink}"/>`);
      }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${maskDefs}${sym}</defs><rect width="${W}" height="${H}" fill="${pal.bg}"/>${out.join('')}</svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), cells: out.length };
  }

  // vídeo: uma volta inteira do tempo, então o fim emenda no começo
  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    const t = (performance.now() - rec.start) / 1000;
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
  // size: [largura, altura] do vídeo, ou null pra gravar no tamanho da prévia
  function recordLoop(size, onDone) {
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
      startRec(restore, onDone);
    } catch (err) {
      console.error(err);
      restore();
      draw(time());
      onDone?.(null);
    }
  }
  function startRec(restore, onDone) {
    const noLoop = opts.source === 'reaction' || opts.source === 'camera';
    let comp = null;
    if (noLoop) {
      comp = document.createElement('canvas');
      comp.width = canvas.width;
      comp.height = canvas.height;
    }
    const stream = (comp || canvas).captureStream(0);
    const mimeType = pickMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6 } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      // trocou de aba no meio: o pedaço gravado não fecha o loop, joga fora
      if (dead) return;
      const type = recorder.mimeType || mimeType || 'video/webm';
      restore();
      draw(time());
      onDone?.({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    lens = [...lensTo];
    rec = { recorder, track: stream.getVideoTracks()[0], start: performance.now(), dur: loopSec / opts.speed, from: time(), comp, first: null };
    recorder.start();
    recFrame();
    kick();
  }

  let dead = false;
  function dispose() {
    dead = true;
    cancelAnimationFrame(raf);
    playing = false;
    if (rec && rec.recorder.state !== 'inactive') rec.recorder.stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { onContextLost: (fn) => (onLost = fn), getPaint, setPaint, paintAt, endPaint, clearPaint, hasPaint: () => paint.used, setMaskText, exportSVG, setOptions, setSource, setLens, setBrush, reseed, canReact: () => canFloat, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, recordLoop, isRecording: () => !!rec, dispose };
}
