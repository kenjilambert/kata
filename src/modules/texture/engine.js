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
uniform int uMode;        // 0 meio-tom, 1 pontilhado, 2 forma por tom, 3 linhas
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
    return texture(uSrc, (uv - 0.5) * s + 0.5).rgb;
  }
  if (uSource == 3) return vec3(clamp(1.0 - texture(uSim, uv).g * 3.2, 0.0, 1.0));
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

float toneUV(vec2 uv, float row) { return tone(srcColor(distort(uv, row))); }

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 res = uRes;
  float base = max(uCell, 1.0);
  float row = px.y / base;
  // subdividir: começa com casas grandes e parte onde a imagem muda muito
  float cs = base * pow(2.0, float(uSub));
  vec2 id = floor(px / cs);
  for (int lv = 0; lv < 2; lv++) {
    if (lv >= uSub) break;
    float a = toneUV((id + vec2(0.25, 0.25)) * cs / res, row);
    float b = toneUV((id + vec2(0.75, 0.25)) * cs / res, row);
    float c = toneUV((id + vec2(0.25, 0.75)) * cs / res, row);
    float d = toneUV((id + vec2(0.75, 0.75)) * cs / res, row);
    float rng = max(max(a, b), max(c, d)) - min(min(a, b), min(c, d));
    if (rng < uSubT) break;
    cs *= 0.5;
    id = floor(px / cs);
  }
  vec2 l = fract(px / cs);
  float f = 1.0 / cs;
  vec2 key = id * cs / base; // a mesma casa sorteia igual em qualquer tamanho
  float rq = uTurn == 1 ? floor(hash(key + 17.0) * 4.0) : 0.0;
  float pick = uMix == 1 ? floor(hash(key + 3.0) * float(max(uShapeN, 1))) : 0.0;

  vec3 col;
  if (uMode == 3) {
    // linhas: cada fileira de casas é uma linha, mais grossa onde é escuro
    vec2 uv = distort(px / res, row);
    vec3 sc = srcColor(uv);
    float t = tone(sc);
    float th = (1.0 - t) * 0.95;
    float lb = fract(px.y / base);
    float d = abs(lb - 0.5);
    float m = 1.0 - smoothstep(th * 0.5 - 1.0 / base, th * 0.5 + 1.0 / base, d);
    vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.85);
    col = mix(uBg, ink, m);
  } else {
    vec2 cuv = (id + 0.5) * cs / res;
    vec2 uv = distort(cuv, row);
    vec3 sc = srcColor(uv);
    float t = tone(sc);
    float ang = 0.0;
    if (uFlowAlign == 1) {
      float e = cs / res.x;
      float gx = toneUV(cuv + vec2(e, 0.0), row) - toneUV(cuv - vec2(e, 0.0), row);
      float gy = toneUV(cuv + vec2(0.0, e), row) - toneUV(cuv - vec2(0.0, e), row);
      if (abs(gx) + abs(gy) > 0.002) ang = atan(gy, gx);
    }
    if (uMode == 0) {
      float s = sqrt(1.0 - t) * 1.08;
      vec2 q = (l - 0.5) / max(s, 0.001) + 0.5;
      float m = s < 0.02 ? 0.0 : shapeMask(q, pick, rq, f / max(s, 0.05), ang);
      vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.6);
      col = mix(uBg, ink, m);
    } else if (uMode == 1) {
      float b = bayer(id);
      vec3 c;
      if (uColor == 1) c = t > b ? uTones[0] : uBg;
      else if (uColor == 2) c = nearestTone(sc + (b - 0.5) * 0.3, 0.0);
      else {
        int n = max(uToneN, 1);
        float v = t * float(n);
        float bs = floor(v);
        float idx = clamp((v - bs) > b ? bs + 1.0 : bs, 0.0, float(n));
        c = idx < 0.5 ? uBg : uTones[int(float(n) - idx)];
      }
      col = mix(uBg, c, shapeMask(l, pick, rq, f, ang));
    } else {
      int n = max(uShapeN, 1);
      int k = int(clamp(floor((1.0 - t) * float(n)), 0.0, float(n - 1)));
      float m = t > 0.97 ? 0.0 : shapeMask(l, uOrder[k], rq, f, ang);
      vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.7);
      col = mix(uBg, ink, m);
    }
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

const MODES = { halftone: 0, dither: 1, tone: 2, lines: 3 };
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

export function createTextureEngine(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) throw new Error('WebGL2');
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['uRes', 'uTh', 'uSrc', 'uHasSrc', 'uSrcAspect', 'uSource', 'uNoise', 'uScale', 'uCell', 'uMode', 'uDist', 'uAmt', 'uLens', 'uContrast', 'uBright', 'uInvert', 'uTones', 'uToneN', 'uBg', 'uColor', 'uAtlas', 'uShapeN', 'uOrder', 'uMix', 'uTurn', 'uSeed', 'uSub', 'uSubT', 'uFlowAlign', 'uLayer2', 'uL2Mult', 'uSim'])
    U[n] = gl.getUniformLocation(prog, n);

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
  function ensureSim() {
    if (!canFloat) return false;
    if (!sim) sim = buildSim();
    const w = 360;
    const h = Math.max(64, Math.round((w * canvas.height) / Math.max(1, canvas.width)));
    if (sim.w === w && sim.h === h) return true;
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
  let cellScale = 1; // na exportação a casa cresce junto com a imagem
  let loopSec = 8;
  let raf = 0;
  let playing = false;
  let t0 = performance.now();
  let tPaused = 0;
  const time = () => (playing ? (performance.now() - t0) / 1000 : tPaused);

  let simT = 0;
  function draw(t) {
    const pal = opts.palette;
    if (!pal) return;
    const reacting = opts.source === 'reaction' && ensureSim();
    if (reacting && (playing || brush[2] > 0) && t !== simT) {
      stepSim(Math.round(10 * opts.speed));
      simT = t;
    }
    if (srcEl && srcEl.tagName === 'VIDEO') uploadSrc();
    gl.viewport(0, 0, canvas.width, canvas.height);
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
    lens[0] += (lensTo[0] - lens[0]) * 0.2;
    lens[1] += (lensTo[1] - lens[1]) * 0.2;
    lens[2] += (lensTo[2] - lens[2]) * 0.12;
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
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, reacting ? sim.tex[sim.cur] : srcTex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let rec = null;
  function loop() {
    raf = 0;
    const camera = srcEl && srcEl.tagName === 'VIDEO';
    const lensMoving = Math.abs(lensTo[2] - lens[2]) > 0.002 || Math.hypot(lensTo[0] - lens[0], lensTo[1] - lens[1]) > 0.001;
    if (!playing && !camera && !lensMoving && !rec && brush[2] <= 0) return;
    if (rec) recFrame();
    else if (document.visibilityState !== 'hidden') draw(time());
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
    draw(time());
  }

  // PNG grande: a casa cresce na mesma proporção, a imagem fica igual
  async function exportPNG(longSide = 3000) {
    const w = canvas.width;
    const h = canvas.height;
    const k = longSide / Math.max(w, h);
    lens = [...lensTo];
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    cellScale = k;
    draw(time());
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    cellScale = 1;
    canvas.width = w;
    canvas.height = h;
    draw(time());
    return blob;
  }

  // vídeo: uma volta inteira do tempo, então o fim emenda no começo
  function pickMime() {
    const list = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  function recFrame() {
    const t = (performance.now() - rec.start) / 1000;
    if (t >= rec.dur) {
      rec.recorder.stop();
      return;
    }
    draw(rec.from + t);
    rec.track.requestFrame?.();
  }
  function recordLoop(onDone) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const stream = canvas.captureStream(0);
    const mimeType = pickMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 16e6 } : undefined);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || 'video/webm';
      rec = null;
      onDone?.({ blob: new Blob(chunks, { type }), mimeType: type });
    };
    lens = [...lensTo];
    rec = { recorder, track: stream.getVideoTracks()[0], start: performance.now(), dur: loopSec / opts.speed, from: time() };
    recorder.start();
    recFrame();
    kick();
  }

  function dispose() {
    cancelAnimationFrame(raf);
    playing = false;
    if (rec) rec.recorder.stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { setOptions, setSource, setLens, setBrush, reseed, canReact: () => canFloat, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, recordLoop, isRecording: () => !!rec, dispose };
}
