// Grão: cinco jeitos em que o pontilhado constrói a imagem em vez de cobrir
// ela com textura. O padrão é ruído azul (pontos espalhados por igual, sem a
// gradinha da matriz 4x4) e a posição, o tamanho ou a direção do ponto vem da
// própria imagem. É outro shader, ligado só quando alguém usa.
//   poeira: bloco grande onde é liso, ponto miúdo onde tem detalhe
//   pelo: o ruído penteado pelo contorno da imagem
//   fatia: cada corte é outro instante, outro zoom e outro grão
//   arrasto: faixas que escorrem num eixo só
//   poro: pontos presos no relevo, com espaço parecido na tela inteira
// Regras: cor sempre do tema, medida sempre em casas (uCell, pra o PNG grande
// sair igual à prévia) e o tempo só entra como ângulo (o vídeo emenda).
import { REVEAL_GLSL } from './reveal.js';

export const GRAINS = { dust: 0, hair: 1, slice: 2, pull: 3, pore: 4 };
export const isGrain = (mode) => Object.hasOwn(GRAINS, mode);

// ruído azul 64x64 (void-and-cluster): cada valor de 0 a 255 aparece 16 vezes
export const BLUE_SIDE = 64;
const BLUE_B64 =
  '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' +
  'zg==';
export function blueNoise() {
  const s = atob(BLUE_B64);
  const px = new Uint8Array(s.length * 4);
  for (let i = 0; i < s.length; i++) px[i * 4] = s.charCodeAt(i);
  return px;
}

export const GRAIN_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTh;
uniform float uCell;
uniform float uForce;     // 0 a 1: o que ele muda depende do jeito
uniform int uGrain;       // ver GRAINS
uniform sampler2D uPre;   // a imagem distorcida (com mipmaps)
uniform sampler2D uPre2;  // a mesma, meia volta de tempo depois (só na fatia)
uniform sampler2D uBlue;
uniform sampler2D uPaint;
uniform sampler2D uMask;
uniform int uPaintOp;
uniform int uWhere;       // 0 tudo, 1 só fora da pintura
uniform int uMaskOn;
uniform float uContrast;
uniform float uBright;
uniform int uInvert;
uniform int uLevels;
uniform vec3 uTones[8];   // da clara pra escura
uniform int uToneN;
uniform vec3 uBg;
uniform int uColor;       // 0 tema, 1 duas cores, 2 cor da imagem
uniform float uSeed;
out vec4 outColor;
const float TAU = 6.28318531;
float hash(vec2 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.7) * 43758.5453); }
${REVEAL_GLSL}
float blue(vec2 p) { return (texelFetch(uBlue, ivec2(mod(floor(p), 64.0)), 0).r * 255.0 + 0.5) / 256.0; }
float toneOf(vec3 c) {
  float l = clamp((dot(c, vec3(0.2126, 0.7152, 0.0722)) - 0.5) * uContrast + 0.5 + uBright, 0.0, 1.0);
  l = uInvert == 1 ? 1.0 - l : l;
  if (uLevels > 1) l = floor(l * float(uLevels - 1) + 0.5) / float(uLevels - 1);
  return l;
}
vec3 srcAt(vec2 px, float lod) { return textureLod(uPre, clamp(px / uRes, 0.0, 1.0), lod).rgb; }
float toneAt(vec2 px, float lod) { return toneOf(srcAt(px, lod)); }
// pra onde a imagem clareia, lida da versão borrada (sem tremer no detalhe)
vec2 slope(vec2 px, float r) {
  float lod = max(0.0, log2(r));
  float c = toneAt(px, lod);
  return vec2(toneAt(px + vec2(r, 0.0), lod) - c, toneAt(px + vec2(0.0, r), lod) - c);
}
int gOp = 0;
vec3 pal(int i) {
  int n = max(uToneN, 1);
  if (i <= 0) return uBg;
  int k = n - min(i, n);  // 1 = a mais escura das cores, n = a mais clara
  if (gOp == 2) k = (k + 1) % n;
  return uTones[k];
}
vec3 nearest(vec3 c) {
  float best = 1e9;
  vec3 o = uBg;
  for (int i = 0; i < 8; i++) {
    if (i >= uToneN) break;
    vec3 d = uTones[i] - c;
    float e = dot(d, d);
    if (e < best) { best = e; o = uTones[i]; }
  }
  return o;
}
// th de 0 a 1 decide entre a cor de baixo e a de cima
vec3 ink(vec3 src, float th) {
  float t = toneOf(src);
  if (gOp == 1) t = 1.0 - t;
  if (uColor == 2) return nearest((src - 0.5) * uContrast + 0.5 + uBright + (th - 0.5) * 0.35);
  float n = uColor == 1 ? 1.0 : float(max(uToneN, 1));
  float v = min(t, 0.9999) * n;
  float lo = floor(v);
  // perto de uma cor pura fica chapado: é o respiro da imagem
  int i = int(lo + (smoothstep(0.08, 0.92, v - lo) > th ? 1.0 : 0.0));
  return uColor == 1 ? (i > 0 ? pal(max(uToneN, 1)) : uBg) : pal(i);
}
vec3 dust(vec2 px, float g) {
  float s = uCell * 5.0;
  float lim = mix(0.3, 0.04, uForce);
  for (int i = 0; i < 6; i++) {
    vec2 id = floor(px / s);
    vec2 c = (id + 0.5) * s;
    float a = toneAt(c, 0.0), lo = a, hi = a;
    for (int j = 0; j < 4; j++) {
      float b = toneAt(c + (vec2(float(j & 1), float(j >> 1)) - 0.5) * s * 0.95, 0.0);
      lo = min(lo, b);
      hi = max(hi, b);
    }
    // um ou outro bloco se parte mesmo no liso, pra não virar grade
    if (hi - lo < lim && hash(id + float(i) * 57.0) > 0.2) return ink(srcAt(c, 0.0), blue(id + float(i) * 13.0));
    if (s * 0.5 < g * 2.0) break;
    s *= 0.5;
  }
  return ink(srcAt(px, 0.0), blue(px / g));
}
vec3 hair(vec2 px, float g) {
  float len = uCell * mix(3.0, 14.0, uForce);
  float r = max(2.0, uCell * 1.2);
  float acc = blue(px / g), n = 1.0;
  vec2 tip = px;
  for (int k = 0; k < 2; k++) {
    vec2 p = px;
    vec2 last = vec2(0.0);
    for (int i = 0; i < 14; i++) {
      vec2 e = slope(p, r);
      vec2 rest = vec2(cos(uSeed), sin(uSeed)) * 0.012;  // no liso tem um lado preferido
      vec2 d = normalize(vec2(-e.y, e.x) + rest);
      if (k == 1) d = -d;
      if (i > 0 && dot(d, last) < 0.0) d = -d;
      last = d;
      p += d * len / 14.0;
      acc += blue(p / g);
      n += 1.0;
    }
    if (k == 0) tip = p;
  }
  float th = clamp(0.5 + (acc / n - 0.5) * 5.5, 0.004, 0.996);
  // o fio também puxa a imagem, então a borda sai penteada
  return ink(srcAt(mix(px, tip, (th - 0.5) * 0.5), 0.0), th);
}
vec3 slice(vec2 px, float g) {
  vec2 a = vec2(0.0), b = vec2(24.0);
  vec2 q = px / uRes * 24.0;
  float h = 1.0;
  int cuts = int(mix(3.0, 9.0, uForce));
  for (int i = 0; i < 9; i++) {
    if (i >= cuts) break;
    vec2 s = b - a;
    vec2 real = s * uRes;
    if (i > 2 && hash(vec2(h, 7.0)) < 0.16) break;
    bool x = hash(vec2(h, 3.0)) < (real.x > real.y ? 0.8 : 0.2);
    float k = mix(0.25, 0.75, hash(vec2(h, 1.0)));
    if (x) {
      float m = floor(a.x + s.x * k + 0.5);
      if (m <= a.x || m >= b.x) break;
      if (q.x < m) { b.x = m; h = h * 2.0; } else { a.x = m; h = h * 2.0 + 1.0; }
    } else {
      float m = floor(a.y + s.y * k + 0.5);
      if (m <= a.y || m >= b.y) break;
      if (q.y < m) { b.y = m; h = h * 2.0; } else { a.y = m; h = h * 2.0 + 1.0; }
    }
  }
  vec2 mid = (a + b) / 48.0 * uRes;
  float z = hash(vec2(h, 11.0));
  z = z < 0.5 ? 1.0 : z < 0.72 ? 0.5 : z < 0.88 ? 1.8 : 0.3;
  vec2 jump = floor((vec2(hash(vec2(h, 13.0)), hash(vec2(h, 17.0))) - 0.5) * vec2(9.0, 4.0)) / 24.0;
  float gk = hash(vec2(h, 19.0));
  g *= gk < 0.45 ? 1.0 : gk < 0.7 ? 2.0 : gk < 0.88 ? 4.0 : 8.0;
  vec2 id = floor(px / g);
  vec2 at = (((id + 0.5) * g - mid) * z + mid) / uRes + jump * step(0.35, hash(vec2(h, 23.0)));
  at = abs(mod(at + 1.0, 2.0) - 1.0);  // passou da beirada: volta espelhado
  vec3 c = hash(vec2(h, 29.0)) < 0.4 ? textureLod(uPre2, at, 0.0).rgb : textureLod(uPre, at, 0.0).rgb;
  return ink(c, blue(id + h * 7.0));
}
vec3 pull(vec2 px, float g) {
  bool vert = hash(vec2(41.0, 2.0)) < 0.5;
  vec2 p = vert ? px.yx : px;
  vec2 R = vert ? uRes.yx : uRes;
  float bw = uCell * 5.0;
  float band = floor(p.y / bw);
  float wide = floor(band / 3.0);
  if (hash(vec2(wide, 5.0)) < 0.4) band = wide + 500.0;  // faixas de larguras diferentes
  float h = hash(vec2(band, 43.0));
  float beat = 0.75 + 0.25 * sin(uTh + hash(vec2(band, 47.0)) * TAU);
  float k = 1.0;
  float x = p.x / R.x;
  if (hash(vec2(band, 53.0)) < 0.45 + uForce * 0.5) {
    float sgn = h < 0.5 ? -1.0 : 1.0;
    float piv = mix(0.15, 0.85, hash(vec2(band, 59.0)));
    float past = (x - piv) * sgn;
    // depois do ponto de virada a imagem estica até quase parar
    if (past > 0.0) {
      float hold = uForce * beat * mix(0.6, 1.0, h);
      float reach = 0.16;
      float w = past / reach;
      x = piv + sgn * reach * mix(w, w / (1.0 + w), hold);
      k = 1.0 + floor(min(5.0, w * hold * 2.0));
    }
    x += (h - 0.5) * 0.28 * uForce * beat;
  }
  vec2 at = vec2(clamp(x, 0.001, 0.999) * R.x, p.y);
  return ink(srcAt(vert ? at.yx : at, 0.0), blue(vec2(p.x / (g * k), p.y / g)));
}
// em casas, não em pixels: a grade é a mesma em qualquer tamanho de imagem
vec2 relief(vec2 px, float r) { return px / uCell + slope(px, r) * uForce * 14.0; }
vec3 pore(vec2 px) {
  float r = uCell * 3.0;
  vec2 o = relief(px, r);
  // quanto o relevo estica aqui; a grade dobra ou parte pra compensar
  vec2 ex = relief(px + vec2(uCell, 0.0), r) - o, ey = relief(px + vec2(0.0, uCell), r) - o;
  float grow = clamp(max(length(ex), length(ey)), 0.25, 4.0);
  float L = -log2(grow);
  float lv = floor(L), fr = fract(L);
  vec2 q = o * exp2(lv + 1.0);
  vec3 src = srcAt(px, 0.0);
  float n = uColor == 1 ? 1.0 : float(max(uToneN, 1));
  float t = toneOf(src);
  if (gOp == 1) t = 1.0 - t;
  float f = smoothstep(0.03, 0.97, fract(min(t, 0.9999) * n));
  bool inv = f > 0.5;       // acima da metade os furos é que são pontos
  float rr = sqrt((inv ? 1.0 - f : f) / (3.14159 * (1.0 + 3.0 * fr * fr) * 0.25));
  float on = 0.0;
  vec2 b = floor(q + 0.5);
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 c = b + vec2(float(i), float(j));
      vec2 ev = mod(c, 2.0);
      on = max(on, step(length(q - c), rr * (ev.x + ev.y < 0.5 ? 1.0 : fr)));
    }
  if (rr < 0.02) on = 0.0;
  if (inv) on = 1.0 - on;
  return ink(src, on > 0.5 ? 0.0 : 1.0);
}
void main() {
  vec2 px = gl_FragCoord.xy, uv = px / uRes;
  float pa = textureLod(uPaint, uv, 0.0).r;
  if (uWhere == 1 && pa > 0.5) discard;
  gOp = uPaintOp > 0 && uPaintOp < 4 && pa > 0.5 ? uPaintOp : 0;
  float g = max(1.0, uCell * 0.25);
  bool off = gOp == 3 || (uMaskOn > 0 && (textureLod(uMask, uv, 0.0).r > 0.5) != (uMaskOn == 1));
  if (uRev > 0) {
    // nasce e some em pontos de ruído azul
    vec2 id = floor(px / (uCell * 4.0));
    float o = uRev == 3 ? 1.0 - toneAt(px, 0.0) : revOrder((id + 0.5) * uCell * 4.0 / uRes, id, floor(id.y));
    if (blue(px / g + 31.0) >= revEnv(o, revW())) off = true;
  }
  vec3 c = uBg;
  if (!off) c = uGrain == 0 ? dust(px, g) : uGrain == 1 ? hair(px, g) : uGrain == 2 ? slice(px, g) : uGrain == 3 ? pull(px, g) : pore(px);
  outColor = vec4(c, 1.0);
}`;
