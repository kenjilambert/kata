// Motor da aba Ilusão: um shader só (WebGL2), uma função por figura.
// Cada figura é uma conta sobre a posição do pixel e o tempo; a cor sai de
// uma sequência da paleta do tema (ver sequence.js). Bordas suavizadas por
// amostragem: TxT amostras por pixel (2x2 na tela, 4x4 no PNG).
import { buildSequence, driftRoles } from './sequence.js';

export const KINDS = ['tunnel', 'spiral', 'wave', 'squares', 'bulge', 'shimmer', 'drift'];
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
uniform vec3 uInk;
uniform vec3 uLight;
uniform vec3 uDriftBg;
uniform vec3 uDriftBody;
out vec4 outColor;
const float PI = 3.14159265;
const float TAU = 6.28318531;

vec3 seq(float i) {
  int k = int(mod(i, float(uSeqN)));
  return uSeq[k];
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float tri(float x) { return abs(fract(x) - 0.5) * 4.0 - 1.0; }

// Túnel: anéis que vêm na sua direção (profundidade = 1/r)
vec3 tunnel(vec2 p) {
  float r = length(p);
  if (r < 0.018) return uInk;
  float a = atan(p.y, p.x);
  float z = 0.32 / r;
  float ring = z * uDensity * 0.35 + uTime;
  float idx = floor(ring);
  if (uChecker == 1) {
    float n = max(4.0, 2.0 * floor(uDensity * 0.375)); // par: senão o xadrez quebra onde o ângulo fecha
    idx += floor(a / TAU * n + uTwist * z * 0.6);
    return idx - 2.0 * floor(idx * 0.5) < 0.5 ? seq(floor(ring * 0.5) * 2.0) : seq(floor(ring * 0.5) * 2.0 + 1.0);
  }
  return seq(idx);
}

// Espiral: braços que giram pra dentro (espiral logarítmica)
vec3 spiral(vec2 p) {
  float r = max(length(p), 1e-4);
  float a = atan(p.y, p.x);
  float n = max(4.0, floor(uDensity * 0.75));
  float ph = a / TAU * n + log(r) * uTwist * 3.5 - uTime;
  return seq(floor(ph));
}

// Onda: raios que ondulam (curva ou ziguezague)
vec3 wave(vec2 p) {
  float r = max(length(p), 1e-4);
  float a = atan(p.y, p.x);
  float n = max(6.0, floor(uDensity));
  float x = log(r) * (1.5 + uTwist * 3.0) - uTime * 0.5;
  float w = uWave == 1 ? tri(x) : sin(x * TAU);
  float ph = a / TAU * n + w * 0.45;
  return seq(floor(ph));
}

// Quadrados: quadrados um dentro do outro, cada um mais torto
vec3 squares(vec2 p) {
  float r = max(length(p), 1e-4);
  vec2 q = rot(uTwist * log(r) * 0.75) * p;
  float d = max(abs(q.x), abs(q.y));
  float ph = log(max(d, 1e-4)) * uDensity * 0.45 - uTime;
  return seq(floor(ph));
}

// Bolha: listras retas atrás, uma esfera listrada girando na frente
vec3 bulge(vec2 q, vec2 p) {
  float k = uDensity * 0.5;
  float R = 0.66;
  float d2 = dot(p, p);
  if (d2 < R * R) {
    float rr = sqrt(R * R - p.y * p.y);
    float lon = asin(clamp(p.x / rr, -1.0, 1.0));
    return seq(floor(lon * R * k + uTime));
  }
  return seq(floor(q.x * k));
}

// Tremor: tijolinhos deitados no fundo, em pé dentro do círculo
vec3 shimmer(vec2 q, vec2 p) {
  float k = uDensity * 0.25;
  vec2 off = vec2(cos(uTime * 0.9), sin(uTime * 0.9)) * 0.035;
  vec2 pc = p - off;
  vec2 g = length(pc) < 0.55 ? vec2(q.y * k, q.x * k * 4.0) : vec2(q.x * k + uTime * 0.04, q.y * k * 4.0);
  float idx = floor(g.x) + floor(g.y);
  return idx - 2.0 * floor(idx * 0.5) < 0.5 ? seq(0.0) : seq(1.0);
}

bool inShape(vec2 v, bool diamond) {
  return diamond ? abs(v.x) + abs(v.y) < 0.34 : length(v) < 0.28;
}

// Deriva: anéis de formas com borda clara de um lado e escura do outro.
// Parado, parece que os anéis giram; em movimento, giram devagar de verdade.
vec3 drift(vec2 p) {
  float r = max(length(p), 1e-4);
  float a = atan(p.y, p.x);
  float m = max(8.0, floor(uDensity * 0.6));
  float v = log(r) * m / TAU;
  float ring = floor(v);
  float dir = mod(ring, 2.0) < 0.5 ? 1.0 : -1.0;
  float u = a / TAU * m + uTime * 0.15 * dir + ring * 0.5;
  vec2 l = vec2(fract(u), fract(v)) - 0.5;
  bool diamond = mod(ring, 3.0) > 1.5;
  float s = 0.075 * dir;
  bool body = inShape(l, diamond);
  bool dark = inShape(l + vec2(s, 0.0), diamond);
  bool light = inShape(l - vec2(s, 0.0), diamond);
  if (body) return uDriftBody;
  if (dark) return uInk;
  if (light) return uLight;
  return uDriftBg;
}

vec3 shade(vec2 frag) {
  vec2 q = (frag - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
  if (uRepeat > 1) {
    float R = float(uRepeat);
    vec2 g = q * R * 0.5;
    vec2 id;
    vec2 f;
    if (uRepeat == 2 || uRepeat == 4) { id = floor(g); f = fract(g) - 0.5; }
    else { id = floor(g + 0.5); f = fract(g + 0.5) - 0.5; }
    if (mod(id.x, 2.0) > 0.5) f.x = -f.x;
    if (mod(id.y, 2.0) > 0.5) f.y = -f.y;
    q = f * 2.0;
  }
  vec2 p = q - uCenter;
  if (uKind == 0) return tunnel(p);
  if (uKind == 1) return spiral(p);
  if (uKind == 2) return wave(p);
  if (uKind == 3) return squares(p);
  if (uKind == 4) return bulge(q, p);
  if (uKind == 5) return shimmer(q, p);
  return drift(p);
}

void main() {
  vec3 acc = vec3(0.0);
  float T = float(uTaps);
  for (int i = 0; i < 4; i++) {
    if (i >= uTaps) break;
    for (int j = 0; j < 4; j++) {
      if (j >= uTaps) break;
      vec2 o = (vec2(float(i), float(j)) + 0.5) / T - 0.5;
      acc += shade(gl_FragCoord.xy + o);
    }
  }
  outColor = vec4(acc / (T * T), 1.0);
}`;

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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
  for (const n of ['uRes', 'uTime', 'uKind', 'uCenter', 'uDensity', 'uTwist', 'uWave', 'uChecker', 'uRepeat', 'uTaps', 'uSeq', 'uSeqN', 'uInk', 'uLight', 'uDriftBg', 'uDriftBody'])
    U[n] = gl.getUniformLocation(prog, n);

  let opts = { kind: 'spiral', density: 24, twist: 0.5, wave: 'curve', checker: false, repeat: 1, colorMode: 'ink', speed: 1, reverse: false, motion: true, center: [0, 0], palette: null };
  let raf = 0;
  let t0 = performance.now();
  let tPaused = 0; // tempo parado (pra retomar de onde estava)
  let playing = false;

  function time() {
    return playing ? (performance.now() - t0) / 1000 : tPaused;
  }

  function draw(t, taps = 2) {
    const pal = opts.palette;
    if (!pal) return;
    const sq = buildSequence(pal, opts.colorMode).slice(0, MAX_SEQ);
    const flat = new Float32Array(MAX_SEQ * 3);
    sq.forEach((c, i) => flat.set(hexToRgb(c), i * 3));
    const roles = driftRoles(pal);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    const dir = opts.reverse ? -1 : 1;
    gl.uniform1f(U.uTime, t * opts.speed * dir);
    gl.uniform1i(U.uKind, Math.max(0, KINDS.indexOf(opts.kind)));
    gl.uniform2f(U.uCenter, opts.center[0], opts.center[1]);
    gl.uniform1f(U.uDensity, opts.density);
    gl.uniform1f(U.uTwist, opts.twist);
    gl.uniform1i(U.uWave, opts.wave === 'zigzag' ? 1 : 0);
    gl.uniform1i(U.uChecker, opts.checker ? 1 : 0);
    gl.uniform1i(U.uRepeat, opts.repeat);
    gl.uniform1i(U.uTaps, taps);
    gl.uniform3fv(U.uSeq, flat);
    gl.uniform1i(U.uSeqN, sq.length);
    gl.uniform3fv(U.uInk, hexToRgb(roles.ink));
    gl.uniform3fv(U.uLight, hexToRgb(roles.light));
    gl.uniform3fv(U.uDriftBg, hexToRgb(roles.bg));
    gl.uniform3fv(U.uDriftBody, hexToRgb(roles.body));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop() {
    raf = 0;
    if (!playing) return;
    if (document.visibilityState !== 'hidden') draw(time());
    raf = requestAnimationFrame(loop);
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

  function setOptions(next) {
    opts = { ...opts, ...next };
    if (opts.motion) start();
    else {
      stop();
      draw(tPaused);
    }
    if (playing) draw(time());
  }

  function setSize(w, h) {
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    draw(time());
  }

  // PNG no tamanho pedido (lado maior), com 4x4 amostras por pixel
  async function exportPNG(longSide = 3000) {
    const w = canvas.width;
    const h = canvas.height;
    const k = longSide / Math.max(w, h);
    const wasPlaying = playing;
    const t = time();
    if (wasPlaying) stop();
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    draw(t, 4);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    canvas.width = w;
    canvas.height = h;
    tPaused = t;
    if (wasPlaying) start();
    else draw(t);
    return blob;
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
    recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: pickMime(), videoBitsPerSecond: 16e6 });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.start();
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
    stop();
    if (isRecording()) recorder.stop();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { setOptions, setSize, start, stop, renderAt: (t) => draw(t), exportPNG, startRecording, stopRecording, isRecording, dispose };
}
