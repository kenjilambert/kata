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
float shapeMask(vec2 l, float k, float rq, float f) {
  if (uShapeN < 1) return step(length(l - 0.5), 0.45);
  vec2 c = l - 0.5;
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

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 res = uRes;
  float cs = max(uCell, 1.0);
  vec2 id = floor(px / cs);
  vec2 l = fract(px / cs);
  float f = 1.0 / cs; // tamanho do pixel em casas
  float rq = uTurn == 1 ? floor(hash(id + 17.0) * 4.0) : 0.0;
  float pick = uMix == 1 ? floor(hash(id + 3.0) * float(max(uShapeN, 1))) : 0.0;

  if (uMode == 3) {
    // linhas: cada fileira de casas é uma linha, mais grossa onde é escuro
    vec2 uv = distort(px / res, id.y);
    vec3 sc = srcColor(uv);
    float t = tone(sc);
    float th = (1.0 - t) * 0.95;
    float d = abs(l.y - 0.5);
    float m = 1.0 - smoothstep(th * 0.5 - f, th * 0.5 + f, d);
    vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.85);
    outColor = vec4(mix(uBg, ink, m), 1.0);
    return;
  }

  vec2 uv = distort((id + 0.5) * cs / res, id.y);
  vec3 sc = srcColor(uv);
  float t = tone(sc);
  vec3 col;
  if (uMode == 0) {
    // meio-tom: a forma cresce onde é escuro
    float s = sqrt(1.0 - t) * 1.08;
    vec2 q = (l - 0.5) / max(s, 0.001) + 0.5;
    float m = s < 0.02 ? 0.0 : shapeMask(q, pick, rq, f / max(s, 0.05));
    vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.6);
    col = mix(uBg, ink, m);
  } else if (uMode == 1) {
    // pontilhado: cada casa vira uma das cores do tema, misturando as duas
    // mais perto pelo padrão; a forma é o "pixel"
    float b = bayer(id);
    vec3 c;
    if (uColor == 1) c = t > b ? uTones[0] : uBg;
    else if (uColor == 2) c = nearestTone(sc + (b - 0.5) * 0.3, 0.0);
    else {
      // níveis: o fundo (o mais escuro) e as cores do tema
      int n = max(uToneN, 1);
      float v = t * float(n);
      float base = floor(v);
      float idx = clamp((v - base) > b ? base + 1.0 : base, 0.0, float(n));
      c = idx < 0.5 ? uBg : uTones[int(float(n) - idx)];
    }
    col = mix(uBg, c, shapeMask(l, pick, rq, f));
  } else {
    // forma por tom: claro pede forma vazia, escuro forma cheia
    int n = max(uShapeN, 1);
    int k = int(clamp(floor((1.0 - t) * float(n)), 0.0, float(n - 1)));
    float sh = uOrder[k];
    float m = t > 0.97 ? 0.0 : shapeMask(l, sh, rq, f);
    vec3 ink = uColor == 2 ? nearestTone(sc, 0.0) : uColor == 1 ? uTones[max(uToneN - 1, 0)] : toneColor(t * 0.7);
    col = mix(uBg, ink, m);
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
const DISTS = { none: 0, wave: 1, flow: 2, swirl: 3, glitch: 4, mirror: 5 };
const SOURCES = { noise: 0, gradient: 1, image: 2, camera: 2 };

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
  for (const n of ['uRes', 'uTh', 'uSrc', 'uHasSrc', 'uSrcAspect', 'uSource', 'uNoise', 'uScale', 'uCell', 'uMode', 'uDist', 'uAmt', 'uLens', 'uContrast', 'uBright', 'uInvert', 'uTones', 'uToneN', 'uBg', 'uColor', 'uAtlas', 'uShapeN', 'uOrder', 'uMix', 'uTurn', 'uSeed'])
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

  function draw(t) {
    const pal = opts.palette;
    if (!pal) return;
    if (srcEl && srcEl.tagName === 'VIDEO') uploadSrc();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTh, ((t * opts.speed) / loopSec) * Math.PI * 2);
    gl.uniform1i(U.uHasSrc, hasSrc ? 1 : 0);
    gl.uniform1f(U.uSrcAspect, srcAspect);
    gl.uniform1i(U.uSource, opts.source === 'image' || opts.source === 'camera' ? 2 : SOURCES[opts.source] ?? 0);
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
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let rec = null;
  function loop() {
    raf = 0;
    const camera = srcEl && srcEl.tagName === 'VIDEO';
    const lensMoving = Math.abs(lensTo[2] - lens[2]) > 0.002 || Math.hypot(lensTo[0] - lens[0], lensTo[1] - lens[1]) > 0.001;
    if (!playing && !camera && !lensMoving && !rec) return;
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

  return { setOptions, setSource, setLens, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, recordLoop, isRecording: () => !!rec, dispose };
}
