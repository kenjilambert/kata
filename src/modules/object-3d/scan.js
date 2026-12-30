// Scan 3D: um lugar ou um objeto de verdade (LiDAR do celular, Polycam,
// Scaniverse...) refeito com os pontos, blocos e formas do Kata.
// Quatro jeitos: superfície com dither, pontos, ladrilhos e blocos. A cor do
// scan vira a cor do tema. Quem lê o arquivo é core/scanFile.js.
import * as THREE from '../../vendor/three/three.module.js';
import { createRng } from '../../core/seed.js';

export const SCAN_LOOKS = ['skin', 'points', 'tiles', 'blocks'];
export const SCAN_COLORS = ['photo', 'real', 'height', 'light'];
export const SCAN_MAX = 200000;
const MAX_PAL = 9;

/**
 * O escuro, o meio e o claro de um modelo → [chão, teto, curva]. Modelo de uma
 * cor só quase não tem diferença de luz: abrir esse tiquinho até o fim jogava
 * tudo no preto. Aqui o meio dele cai sempre no meio do tema.
 */
export function exposure(low, mid, high) {
  const span = Math.max(0.5, high - low);
  const lo = high - low >= 0.5 ? low : mid - span * 0.55;
  const at = Math.min(0.95, Math.max(0.05, (mid - lo) / span));
  return [lo, lo + span, Math.min(1.25, Math.max(0.4, Math.log(0.55) / Math.log(at)))];
}

// ---- da malha ou da lista de pontos pra uma nuvem só, já no tamanho 1 ----
function toCloud(src) {
  const rng = createRng(7);
  let pos;
  let nor;
  let col;
  if (src.points) {
    const p = src.points;
    const all = p.pos.length / 3;
    const n = Math.min(SCAN_MAX, all);
    pos = new Float32Array(n * 3);
    nor = new Float32Array(n * 3);
    col = p.col ? new Uint8Array(n * 3) : null;
    for (let i = 0; i < n; i++) {
      const at = n === all ? i : Math.min(all - 1, Math.floor(((i + rng()) * all) / n));
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = p.pos[at * 3 + k];
        if (p.nor) nor[i * 3 + k] = p.nor[at * 3 + k];
        if (col) col[i * 3 + k] = p.col[at * 3 + k];
      }
    }
  } else {
    // pontos por área: parede grande ganha mais que o vaso
    const count = (q) => (q.index ? q.index.length : q.pos.length / 3) / 3;
    const tri = (q, t, c) => (q.index ? q.index[t * 3 + c] : t * 3 + c);
    let total = 0;
    const areas = src.parts.map((q) => {
      const out = new Float32Array(count(q));
      for (let t = 0; t < out.length; t++) {
        const [a, b, c] = [tri(q, t, 0) * 3, tri(q, t, 1) * 3, tri(q, t, 2) * 3];
        const ux = q.pos[b] - q.pos[a], uy = q.pos[b + 1] - q.pos[a + 1], uz = q.pos[b + 2] - q.pos[a + 2];
        const vx = q.pos[c] - q.pos[a], vy = q.pos[c + 1] - q.pos[a + 1], vz = q.pos[c + 2] - q.pos[a + 2];
        const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
        out[t] = Number.isFinite(s) ? s : 0;
        total += out[t];
      }
      return out;
    });
    const n = SCAN_MAX;
    pos = new Float32Array(n * 3);
    nor = new Float32Array(n * 3);
    const some = src.parts.some((q) => q.col || q.image || q.tint?.some((v) => v < 254));
    col = some ? new Uint8Array(n * 3) : null;
    const step = total / n || 1;
    let i = 0;
    let run = 0;
    let next = step * rng();
    src.parts.forEach((q, pi) => {
      const A = areas[pi];
      const im = q.image;
      const tint = q.tint || [255, 255, 255];
      for (let t = 0; t < A.length && i < n; t++) {
        run += A[t];
        while (next < run && i < n) {
          let r1 = rng();
          let r2 = rng();
          if (r1 + r2 > 1) [r1, r2] = [1 - r1, 1 - r2];
          const w = [1 - r1 - r2, r1, r2];
          const v = [tri(q, t, 0), tri(q, t, 1), tri(q, t, 2)];
          const P = [0, 0, 0];
          for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) P[k] += q.pos[v[c] * 3 + k] * w[c];
          pos.set(P, i * 3);
          const e = (a, b, k) => q.pos[v[a] * 3 + k] - q.pos[v[b] * 3 + k];
          const nx = e(1, 0, 1) * e(2, 0, 2) - e(1, 0, 2) * e(2, 0, 1);
          const ny = e(1, 0, 2) * e(2, 0, 0) - e(1, 0, 0) * e(2, 0, 2);
          const nz = e(1, 0, 0) * e(2, 0, 1) - e(1, 0, 1) * e(2, 0, 0);
          const L = Math.hypot(nx, ny, nz) || 1;
          nor.set([nx / L, ny / L, nz / L], i * 3);
          if (col) {
            const c = [...tint];
            if (q.col) for (let k = 0; k < 3; k++) c[k] = (c[k] * (q.col[v[0] * 3 + k] * w[0] + q.col[v[1] * 3 + k] * w[1] + q.col[v[2] * 3 + k] * w[2])) / 255;
            if (im) {
              const wrap = (x) => x - Math.floor(x);
              const u = wrap(q.uv[v[0] * 2] * w[0] + q.uv[v[1] * 2] * w[1] + q.uv[v[2] * 2] * w[2]);
              const y = wrap(q.uv[v[0] * 2 + 1] * w[0] + q.uv[v[1] * 2 + 1] * w[1] + q.uv[v[2] * 2 + 1] * w[2]);
              const at = (Math.min(im.h - 1, Math.floor(y * im.h)) * im.w + Math.min(im.w - 1, Math.floor(u * im.w))) * 4;
              for (let k = 0; k < 3; k++) c[k] = (c[k] * im.data[at + k]) / 255;
            }
            for (let k = 0; k < 3; k++) col[i * 3 + k] = c[k];
          }
          i++;
          next += step;
        }
      }
    });
    if (i < n) [pos, nor, col] = [pos.slice(0, i * 3), nor.slice(0, i * 3), col && col.slice(0, i * 3)];
  }
  // embaralha: os N primeiros são sempre uma amostra do todo
  const n = pos.length / 3;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    for (let k = 0; k < 3; k++) {
      [pos[i * 3 + k], pos[j * 3 + k]] = [pos[j * 3 + k], pos[i * 3 + k]];
      [nor[i * 3 + k], nor[j * 3 + k]] = [nor[j * 3 + k], nor[i * 3 + k]];
      if (col) [col[i * 3 + k], col[j * 3 + k]] = [col[j * 3 + k], col[i * 3 + k]];
    }
  }
  // ponto perdido longe não encolhe o resto: o tamanho sai do miolo
  const some = Math.min(n, 20000);
  const mid = [];
  let half = 0;
  for (let k = 0; k < 3; k++) {
    const a = Float32Array.from({ length: some }, (_, i) => pos[i * 3 + k]).sort();
    const lo = a[Math.floor(some * 0.004)];
    const hi = a[Math.min(some - 1, Math.ceil(some * 0.996))];
    mid.push((lo + hi) / 2);
    half = Math.max(half, (hi - lo) / 2);
  }
  half = half || 1;
  for (let i = 0; i < n * 3; i++) pos[i] = (pos[i] - mid[i % 3]) / half;
  // luz do scan: o escuro e o claro dele viram o escuro e o claro do tema
  let lo = 0;
  let hi = 1;
  let lift = 1;
  if (col) {
    const l = Float32Array.from({ length: some }, (_, i) => (0.299 * col[i * 3] + 0.587 * col[i * 3 + 1] + 0.114 * col[i * 3 + 2]) / 255).sort();
    [lo, hi, lift] = exposure(l[Math.floor(some * 0.02)], l[Math.floor(some * 0.5)], l[Math.floor(some * 0.98)]);
  }
  // cômodo ou objeto? No cômodo as superfícies olham pra dentro
  const flat = !!src.points && !src.points.nor;
  let into = 0;
  if (!flat) for (let i = 0; i < some; i++) if (pos[i * 3] * nor[i * 3] + pos[i * 3 + 1] * nor[i * 3 + 1] + pos[i * 3 + 2] * nor[i * 3 + 2] < 0) into++;
  return { n, pos, nor, col, mid, half, levels: [lo, hi], lift, flat, roomy: into / some > 0.62 };
}

const TURN = { y: [1, 0, 0, 0, 1, 0, 0, 0, 1], z: [1, 0, 0, 0, 0, 1, 0, -1, 0], '-z': [1, 0, 0, 0, 0, -1, 0, 1, 0], x: [0, -1, 0, 1, 0, 0, 0, 0, 1], '-y': [1, 0, 0, 0, -1, 0, 0, 0, -1] };

/** scan lido (core/scanFile.js) → pronto pra desenhar. Guarda as malhas. */
export function prepareScan(src) {
  const cloud = toCloud(src);
  return { cloud, parts: src.parts || null, name: src.name || '', textures: new Map() };
}
export function dropScan(scan) {
  scan?.textures.forEach((t) => t.dispose());
  scan?.textures.clear();
}

const COLOR_GLSL = /* glsl */ `
uniform vec3 uPal[${MAX_PAL}];
uniform float uPalN;
uniform vec2 uLevels;
uniform float uLift;
uniform float uContrast;
uniform float uMix;
uniform float uMode;
uniform float uLight;
uniform vec3 uLightDir;
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
// as duas cores do tema mais perto, e o ponto cai numa delas (dither)
vec3 themed(vec3 c, float dice) {
  float d0 = 9.0; float d1 = 9.0; vec3 a = uPal[0]; vec3 b = uPal[0];
  for (int i = 0; i < ${MAX_PAL}; i++) {
    if (float(i) >= uPalN) break;
    vec3 e = c - uPal[i];
    // a tinta (a última) é pra sombra funda, não pra meia-luz
    float d = sqrt(dot(e * e, vec3(0.9, 1.3, 0.8))) + (float(i) > uPalN - 1.5 ? 0.16 : 0.0);
    if (d < d0) { d1 = d0; b = a; d0 = d; a = uPal[i]; } else if (d < d1) { d1 = d; b = uPal[i]; }
  }
  float t = d0 / max(0.0001, d0 + d1);
  return dice < t * uMix ? b : a;
}
vec3 rampAt(float t, float dice) {
  float n = max(1.0, uPalN - 1.0); // a última é a tinta: fica fora da escala
  float f = clamp(t, 0.0, 0.9999) * (n - 1.0) + (dice - 0.5) * uMix;
  return uPal[int(clamp(floor(f + 0.5), 0.0, n - 1.0))];
}
vec3 paint(vec3 raw, vec3 n, float h, float dice) {
  float lam = dot(n, n) < 0.1 ? 0.6 : max(0.0, dot(normalize(n), uLightDir));
  float shade = mix(1.0, 0.5 + 0.7 * lam, uLight);
  if (uMode > 2.5) return rampAt(lam, dice);
  if (uMode > 1.5) return rampAt(h, dice) * mix(1.0, shade, 0.6);
  // na cor real vale a cor da foto; nas cores do tema, o tom é esticado antes
  vec3 c = uMode > 0.5 ? raw : (raw - uLevels.x) / (uLevels.y - uLevels.x);
  // clareia pelo meio, sem mexer na cor
  float y = clamp(dot(c, vec3(0.299, 0.587, 0.114)), 0.001, 1.0);
  c *= pow(y, (uMode > 0.5 ? mix(1.0, uLift, 0.5) : uLift) - 1.0);
  c = (c - 0.5) * uContrast + 0.5;
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = clamp(mix(vec3(g), c, uMode > 0.5 ? 1.0 : 1.35) * shade, 0.0, 1.0);
  return uMode > 0.5 ? c : themed(c, dice);
}
`;
// o que se mexe: corta em cima e embaixo, fatia, espalha, ondula e varre
const MOVE_GLSL = /* glsl */ `
uniform vec2 uY;
uniform vec2 uCut;
uniform float uSlices;
uniform float uScatter;
uniform float uWave;
uniform float uTime;
uniform float uPeriod;
uniform float uSweep;
float hOf(vec3 p) { return (p.y - uY.x) / max(0.0001, uY.y - uY.x); }
// a varredura: monta de baixo pra cima, segura e desmonta. x: visível, y: perto da linha
vec2 sweepAt(float h, float r) {
  if (uSweep < 0.5) return vec2(1.0, 0.0);
  float f = fract(uTime / uPeriod);
  float q = h * 0.94 + r * 0.06;
  float up = smoothstep(0.0, 0.42, f) * 1.12 - 0.06;
  float down = smoothstep(0.58, 1.0, f) * 1.12 - 0.06;
  float line = f < 0.5 ? abs(q - up) : abs(q - down);
  return vec2(step(q, up) * step(down, q), 1.0 - smoothstep(0.0, 0.05, line));
}
vec3 moved(vec3 p, vec3 n, vec4 r, float h) {
  if (uSlices > 0.5) p.y = uY.x + (floor(clamp(h, 0.0, 0.9999) * uSlices) + 0.5) / uSlices * (uY.y - uY.x);
  p += (r.xyz - 0.5) * uScatter * 0.8 * r.w * r.w;
  float w = 6.2831853 * (uTime / uPeriod);
  p.y += sin(w * 2.0 + p.x * 4.0 + p.z * 3.0) * 0.09 * uWave;
  return p;
}
`;
// parede que dá as costas pra câmera some: dá pra ver o cômodo por dentro
const FRONT_GLSL = /* glsl */ `if (uFront > 0.5 && dot(iNor, iNor) > 0.1 && dot(mat3(modelViewMatrix) * iNor, (modelViewMatrix * vec4(iPos, 1.0)).xyz) > 0.0) on = 0.0;`;
const POINT_VERT = /* glsl */ `
${MOVE_GLSL}
attribute vec3 iPos;
attribute vec3 iNor;
attribute vec3 iCol;
attribute vec4 iRnd;
attribute float iIcon;
uniform float uSize;
uniform float uVary;
uniform float uLay;
uniform float uFront;
varying vec2 vUv;
varying vec3 vN;
flat varying vec3 vRaw;
flat varying vec4 vInfo; // altura, dado, ícone, linha da varredura
void main() {
  float h = hOf(iPos);
  vec2 sw = sweepAt(h, iRnd.w);
  float on = step(uCut.x, h) * step(h, uCut.y) * sw.x;
  float lum = dot(iCol, vec3(0.299, 0.587, 0.114));
  float s = uSize * max(0.08, 1.0 + uVary * ((iRnd.x - 0.5) * 1.1 + (lum - 0.5) * 1.3)) * (1.0 + sw.y * 1.4) * on;
  vec3 P = moved(iPos, iNor, iRnd, h);
  vec3 n = normalize(iNor + vec3(0.00001, 0.0, 0.0));
  vUv = uv;
  vN = mat3(modelMatrix) * iNor;
  vRaw = iCol;
  vInfo = vec4(h, iRnd.z, iIcon, sw.y);
  if (uLay > 0.5 && dot(iNor, iNor) > 0.1) {
    // ladrilho deitado na superfície
    vec3 up = abs(n.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec3 tx = normalize(cross(up, n));
    vec3 ty = cross(n, tx);
    P += n * s * (0.02 + 0.1 * iRnd.y) + (tx * position.x + ty * position.y) * s;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  } else {
    vec4 mv = modelViewMatrix * vec4(P, 1.0);
    mv.xy += position.xy * s;
    gl_Position = projectionMatrix * mv;
  }
  ${FRONT_GLSL}
  if (on < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const ICON_GLSL = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAtlasN;
uniform float uAtlasPad;
float iconAt(vec2 uv, float id) {
  float k = max(id, 0.0);
  float cy = floor((k + 0.5) / uAtlasN);
  float cx = k - cy * uAtlasN;
  float inner = 1.0 - 2.0 * uAtlasPad;
  vec2 au = vec2((cx + uAtlasPad + uv.x * inner) / uAtlasN, 1.0 - (cy + uAtlasPad + (1.0 - uv.y) * inner) / uAtlasN);
  float a = textureGrad(uAtlas, au, dFdx(uv) * inner / uAtlasN, dFdy(uv) * inner / uAtlasN).a;
  return id < -0.5 ? 1.0 : a;
}
`;
const POINT_FRAG = /* glsl */ `
${COLOR_GLSL}
${ICON_GLSL}
varying vec2 vUv;
varying vec3 vN;
flat varying vec3 vRaw;
flat varying vec4 vInfo;
void main() {
  if (iconAt(vUv, vInfo.z) < 0.5) discard;
  vec3 c = paint(vRaw, vN, vInfo.x, vInfo.y);
  c = mix(c, uPal[0], step(0.35, vInfo.w));
  gl_FragColor = vec4(toLin(c), 1.0);
  #include <colorspace_fragment>
}
`;
const BLOCK_VERT = /* glsl */ `
${MOVE_GLSL}
attribute vec3 iPos;
attribute vec3 iNor;
attribute vec3 iCol;
attribute vec4 iRnd;
attribute float iIcon;
uniform float uSize;
uniform float uVary;
uniform float uFront;
varying vec2 vUv;
varying vec3 vN;
flat varying vec3 vRaw;
flat varying vec4 vInfo;
void main() {
  float h = hOf(iPos);
  vec2 sw = sweepAt(h, iRnd.w);
  float on = step(uCut.x, h) * step(h, uCut.y) * sw.x;
  ${FRONT_GLSL}
  float s = uSize * max(0.1, 1.0 - uVary * iRnd.x * 0.8) * (1.0 - 0.35 * sw.y) * on;
  vec3 P = moved(iPos, vec3(0.0), iRnd, h) + position * s;
  vUv = uv;
  vN = mat3(modelMatrix) * normal;
  vRaw = iCol;
  vInfo = vec4(h, iRnd.z, iIcon, sw.y);
  gl_Position = on < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(P, 1.0);
}
`;
const BLOCK_FRAG = /* glsl */ `
${COLOR_GLSL}
${ICON_GLSL}
uniform float uFigure;
varying vec2 vUv;
varying vec3 vN;
flat varying vec3 vRaw;
flat varying vec4 vInfo;
void main() {
  float a = iconAt(vUv, vInfo.z);
  vec3 c = paint(vRaw, vN, vInfo.x, vInfo.y);
  c = mix(c, uPal[0], step(0.35, vInfo.w));
  // a forma estampada em cada face, na tinta ou na cor clara
  if (uFigure > 0.5) {
    vec3 ink = uPal[int(uPalN) - 1];
    c = mix(distance(c, ink) < 0.2 ? uPal[0] : ink, c, smoothstep(0.45, 0.55, a));
  }
  gl_FragColor = vec4(toLin(c), 1.0);
  #include <colorspace_fragment>
}
`;
const SKIN_VERT = /* glsl */ `
${MOVE_GLSL}
uniform vec3 uMid;
uniform float uHalf;
uniform mat3 uTurn;
attribute vec3 iCol;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vP;
varying float vH;
void main() {
  vec3 p = uTurn * ((position - uMid) / uHalf);
  vH = hOf(p);
  p = moved(p, vec3(0.0), vec4(0.5), vH);
  vUv = uv;
  vCol = iCol;
  vP = (modelMatrix * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
const SKIN_FRAG = /* glsl */ `
${COLOR_GLSL}
${MOVE_GLSL}
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec3 uTint;
uniform float uCell;
uniform float uFront;
varying vec2 vUv;
varying vec3 vCol;
varying vec3 vP;
varying float vH;
float bayer(vec2 a) {
  a = floor(a);
  float r = 0.0;
  float k = 0.25;
  for (int i = 0; i < 3; i++) {
    vec2 b = mod(a, 2.0);
    r += k * (b.x == b.y ? (b.x > 0.5 ? 1.0 : 0.0) : (b.x > 0.5 ? 2.0 : 3.0));
    a = floor(a / 2.0);
    k *= 0.25;
  }
  return r + 0.5 / 64.0;
}
void main() {
  if (uFront > 0.5 && !gl_FrontFacing) discard;
  vec3 raw = texture2D(uMap, vUv).rgb;
  raw = mix(vec3(1.0), raw, uHasMap) * uTint * vCol;
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  float dice = bayer(gl_FragCoord.xy / uCell);
  vec2 sw = sweepAt(vH, dice);
  if (vH < uCut.x || vH > uCut.y || sw.x < 0.5) discard;
  // fatias: só a linha de cada andar fica
  if (uSlices > 0.5 && fract(clamp(vH, 0.0, 0.9999) * uSlices) > 0.42) discard;
  vec3 c = paint(raw, n, vH, dice);
  c = mix(c, uPal[0], step(0.6, sw.y));
  gl_FragColor = vec4(toLin(c), 1.0);
  #include <colorspace_fragment>
}
`;

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  const b = new THREE.PlaneGeometry(1, 1);
  g.index = b.index;
  g.attributes.position = b.attributes.position;
  g.attributes.uv = b.attributes.uv;
  g.attributes.normal = b.attributes.normal;
  return g;
};

/**
 * monta o scan do jeito escolhido. icons = índices do atlas que podem sair
 * (-1 = quadrado cheio). Devolve { mesh, pose, boundRadius, dispose }.
 */
export function buildScan(scan, p, { atlas, lightDir, icons }) {
  const { cloud } = scan;
  const turn = TURN[p.modelUp] || TURN.y;
  const rng = createRng(p.seed || 1);
  const look = p.scanLook === 'skin' && !scan.parts ? 'points' : p.scanLook;
  // roda a nuvem de uma vez: altura, corte e fatia já saem no eixo certo
  const spin = (a) => {
    const out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) for (let r = 0; r < 3; r++) out[i + r] = turn[r] * a[i] + turn[3 + r] * a[i + 1] + turn[6 + r] * a[i + 2];
    return out;
  };
  if (scan.turned !== p.modelUp) {
    scan.turned = p.modelUp;
    scan.pos = spin(cloud.pos);
    scan.nor = spin(cloud.nor);
    const some = Math.min(cloud.n, 20000);
    const ys = Float32Array.from({ length: some }, (_, i) => scan.pos[i * 3 + 1]).sort();
    scan.y = [ys[Math.floor(some * 0.002)], ys[Math.floor(some * 0.998)]];
    const rs = Float32Array.from({ length: some }, (_, i) => Math.hypot(scan.pos[i * 3], scan.pos[i * 3 + 1], scan.pos[i * 3 + 2])).sort();
    scan.bound = rs[Math.floor(some * 0.995)] || 1;
    // a distância entre vizinhos: o ponto nasce do tamanho que fecha a superfície
    const cells = new Set();
    for (let i = 0; i < cloud.n; i++) cells.add(Math.floor((scan.pos[i * 3] + 2) * 24) * 1e6 + Math.floor((scan.pos[i * 3 + 1] + 2) * 24) * 1e3 + Math.floor((scan.pos[i * 3 + 2] + 2) * 24));
    scan.area = cells.size / 576 / 1.5;
  }
  const U = {
    uPal: { value: Array.from({ length: MAX_PAL }, () => new THREE.Vector3()) },
    uPalN: { value: 1 },
    uLevels: { value: new THREE.Vector2(...cloud.levels) },
    uLift: { value: cloud.lift },
    uContrast: { value: 1 },
    uMix: { value: 1 },
    uMode: { value: 0 },
    uLight: { value: 0.5 },
    uLightDir: { value: lightDir },
    uY: { value: new THREE.Vector2(...scan.y) },
    uCut: { value: new THREE.Vector2(-9, 9) },
    uSlices: { value: 0 },
    uScatter: { value: 0 },
    uWave: { value: 0 },
    uTime: { value: 0 },
    uPeriod: { value: 8 },
    uSweep: { value: 0 },
    uSize: { value: 0.01 },
    uVary: { value: 0 },
    uLay: { value: look === 'tiles' ? 1 : 0 },
    uFigure: { value: 0 },
    uFront: { value: 0 },
    uCell: { value: 2 },
    ...atlas,
  };
  const group = new THREE.Group();
  const made = [];
  const pickIcon = () => icons[Math.floor(rng() * icons.length)] ?? -1;
  let geo = null;
  if (look === 'skin') {
    for (const q of scan.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(q.pos, 3));
      if (q.index) g.setIndex(new THREE.BufferAttribute(q.index, 1));
      if (q.uv) g.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2));
      g.setAttribute('iCol', new THREE.BufferAttribute(q.col || new Uint8Array(q.pos.length).fill(255), 3, true));
      let map = null;
      if (q.image) {
        map = scan.textures.get(q.image);
        if (!map) {
          map = new THREE.CanvasTexture(q.image.canvas);
          map.flipY = false;
          map.colorSpace = THREE.NoColorSpace;
          map.wrapS = map.wrapT = THREE.RepeatWrapping;
          map.anisotropy = 4;
          scan.textures.set(q.image, map);
        }
      }
      const m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        vertexShader: SKIN_VERT,
        fragmentShader: SKIN_FRAG,
        uniforms: {
          ...U,
          uMap: { value: map },
          uHasMap: { value: map ? 1 : 0 },
          uTint: { value: new THREE.Vector3(...(q.tint || [255, 255, 255]).map((v) => v / 255)) },
          uMid: { value: new THREE.Vector3(...cloud.mid) },
          uHalf: { value: cloud.half },
          uTurn: { value: new THREE.Matrix3().fromArray(turn) },
        },
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      group.add(mesh);
      made.push(g, m);
    }
  } else {
    let n;
    let pos;
    let nor;
    let col;
    if (look === 'blocks') {
      // cada cubinho é a média do que caiu nele
      const R = Math.round(p.scanRes);
      const side = 2 / R;
      const box = new Map();
      for (let i = 0; i < cloud.n; i++) {
        const c = [0, 1, 2].map((k) => Math.floor(scan.pos[i * 3 + k] / side));
        if (c.some((v) => Math.abs(v) > R * 1.5)) continue;
        const key = (c[0] + 512) * 1048576 + (c[1] + 512) * 1024 + c[2] + 512;
        let b = box.get(key);
        if (!b) box.set(key, (b = [c[0], c[1], c[2], 0, 0, 0, 0, 0, 0, 0]));
        b[6]++;
        if (cloud.col) for (let k = 0; k < 3; k++) b[3 + k] += cloud.col[i * 3 + k];
        for (let k = 0; k < 3; k++) b[7 + k] += scan.nor[i * 3 + k];
      }
      const few = Math.max(1, Math.min(4, (cloud.n / box.size) * 0.06));
      const list = [...box.values()].filter((b) => b[6] >= few);
      n = list.length;
      pos = new Float32Array(n * 3);
      nor = new Float32Array(n * 3);
      col = new Uint8Array(n * 3).fill(200);
      list.forEach((b, i) => {
        for (let k = 0; k < 3; k++) {
          pos[i * 3 + k] = (b[k] + 0.5) * side;
          nor[i * 3 + k] = b[7 + k] / b[6];
          if (cloud.col) col[i * 3 + k] = b[3 + k] / b[6];
        }
      });
      geo = new THREE.InstancedBufferGeometry();
      const b = new THREE.BoxGeometry(1, 1, 1);
      geo.index = b.index;
      for (const k of ['position', 'normal', 'uv']) geo.attributes[k] = b.attributes[k];
    } else {
      n = cloud.n;
      pos = scan.pos;
      nor = scan.nor;
      col = cloud.col || new Uint8Array(n * 3).fill(200);
      geo = quad();
    }
    const rnd = new Float32Array(n * 4);
    const ico = new Float32Array(n);
    for (let i = 0; i < n * 4; i++) rnd[i] = rng();
    for (let i = 0; i < n; i++) ico[i] = pickIcon();
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    if (nor) geo.setAttribute('iNor', new THREE.InstancedBufferAttribute(nor, 3));
    geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3, true));
    geo.setAttribute('iRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    geo.setAttribute('iIcon', new THREE.InstancedBufferAttribute(ico, 1));
    geo.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: U,
      vertexShader: look === 'blocks' ? BLOCK_VERT : POINT_VERT,
      fragmentShader: look === 'blocks' ? BLOCK_FRAG : POINT_FRAG,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false;
    group.add(mesh);
    made.push(geo, m);
  }
  const colorOf = !cloud.col && ['photo', 'real'].includes(p.scanColor) ? 'height' : p.scanColor;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return {
    mesh: group,
    boundRadius: scan.bound,
    look,
    color: colorOf,
    pose(time, q, still = false) {
      const pal = [...(q.palette.colors.length ? q.palette.colors : ['#f1eec0']).slice(0, MAX_PAL - 1), q.palette.ink];
      pal.forEach((c, i) => U.uPal.value[i].set(...hex(c)));
      U.uPalN.value = pal.length;
      U.uContrast.value = q.scanContrast;
      U.uMix.value = q.scanDither * 1.6;
      U.uMode.value = SCAN_COLORS.indexOf(colorOf);
      U.uLight.value = q.light;
      U.uCut.value.set(q.scanLow <= 0 ? -99 : q.scanLow, q.scanHigh >= 1 ? 99 : q.scanHigh);
      U.uSlices.value = q.scanSliceOn ? Math.round(q.scanSlices) : 0;
      U.uScatter.value = q.scanScatter;
      U.uWave.value = q.scanWaveOn ? q.scanWave : 0;
      U.uSweep.value = q.scanSweep && !still ? 1 : 0;
      U.uPeriod.value = 8 / Math.max(0.1, q.scanPace);
      U.uTime.value = still ? 0 : time;
      U.uVary.value = q.scanVary;
      U.uCell.value = q.scanCell;
      U.uFront.value = q.scanFront && !cloud.flat ? 1 : 0;
      if (look === 'blocks') {
        U.uSize.value = (2 / Math.round(q.scanRes)) * q.scanSize;
        U.uFigure.value = q.scanShape === 'none' ? 0 : 1;
      } else if (geo) {
        const n = Math.min(cloud.n, Math.round(q.scanN * 1000));
        geo.instanceCount = n;
        U.uSize.value = Math.sqrt(scan.area / n) * 1.5 * q.scanSize;
      }
    },
    moving: (q) => q.motion !== false && (q.scanSweep || (q.scanWaveOn && q.scanWave > 0)),
    period: (q) => 8 / Math.max(0.1, q.scanPace),
    dispose() {
      group.parent?.remove(group);
      for (const x of made) x.dispose();
    },
  };
}

// ---- a sala de exemplo: feita aqui, com cor em cada ponto ----
export function sampleRoom() {
  const pos = [];
  const col = [];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const add = (g, color, at = [0, 0, 0], rot = [0, 0, 0], size = [1, 1, 1]) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...size));
    const f = (g.index ? g.toNonIndexed() : g).applyMatrix4(m).attributes.position.array;
    for (let i = 0; i < f.length; i += 9) {
      const c = [0, 1, 2].map((k) => (f[i + k] + f[i + 3 + k] + f[i + 6 + k]) / 3);
      const k = hex(typeof color === 'function' ? color(...c) : color);
      for (let v = 0; v < 9; v++) pos.push(f[i + v]);
      col.push(...k, ...k, ...k);
    }
  };
  const box = (w, h, d, seg = 1) => new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const ball = (r) => new THREE.SphereGeometry(r, 28, 18);
  const tube = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 28, 1);
  // chão de tacos e duas paredes, com arco e janela
  add(new THREE.PlaneGeometry(6, 6, 24, 24), (x, y, z) => ((Math.floor(x * 2) + Math.floor(z * 2)) % 2 ? '#e8d9b0' : '#7a3d28'), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  const wall = new THREE.PlaneGeometry(6, 3.6, 60, 36);
  const arch = (x, y) => Math.abs(x - 1.5) < 0.85 && (y < 1.7 || Math.hypot(x - 1.5, y - 1.7) < 0.85);
  add(wall.clone(), (x, y) => (arch(x, y) ? '#2f7fb8' : y < 1 ? '#d2553a' : '#f0e6c4'), [0, 1.8, -3]);
  const pane = (z, y) => Math.abs(z + 0.2) < 1.1 && y > 1.2 && y < 2.9;
  add(wall.clone(), (x, y, z) => (pane(z, y) ? (Math.abs(z + 0.2) < 0.06 || Math.abs(y - 2.05) < 0.06 ? '#f6f0dc' : '#8fd0ee') : y < 1 ? '#d2553a' : '#f0e6c4'), [-3, 1.8, 0], [0, Math.PI / 2, 0]);
  // sofá
  add(box(2.3, 0.45, 0.95), '#2a6fa3', [-1.55, 0.42, -2.2]);
  add(box(2.3, 0.75, 0.28), '#235e8c', [-1.55, 0.85, -2.62]);
  for (const x of [-2.75, -0.35]) add(box(0.26, 0.7, 0.95), '#235e8c', [x, 0.5, -2.2]);
  add(box(0.55, 0.5, 0.18), '#f0b93a', [-2.2, 0.85, -2.3], [-0.25, 0.2, 0.1]);
  add(box(0.5, 0.45, 0.18), '#e8472e', [-0.85, 0.83, -2.3], [-0.25, -0.2, -0.1]);
  // tapete, mesa, caneca e livros
  add(tube(1.25, 1.25, 0.03), (x, y, z) => (Math.floor(Math.hypot(x + 1, z + 0.1) * 5) % 2 ? '#f4ecd0' : '#e8472e'), [-1, 0.02, -0.1]);
  add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 36), '#c98b4a', [-1, 0.55, -0.1]);
  add(tube(0.07, 0.3, 0.52), '#5a3320', [-1, 0.27, -0.1]);
  add(tube(0.1, 0.09, 0.2), '#fbf6e6', [-0.8, 0.69, 0.05]);
  add(box(0.42, 0.06, 0.3), '#2a6fa3', [-1.2, 0.62, -0.2], [0, 0.4, 0]);
  add(box(0.38, 0.06, 0.27), '#f0b93a', [-1.2, 0.68, -0.2], [0, 0.15, 0]);
  // escada
  for (let i = 0; i < 6; i++) add(box(1.5, 0.28 * (i + 1), 0.36), i % 2 ? '#f6f0dc' : '#d9c9a0', [2.2, 0.14 * (i + 1), 1.4 - i * 0.36]);
  add(ball(0.34), '#e8472e', [2.2, 1.68 + 0.34, -0.4]);
  // planta e vaso
  add(tube(0.34, 0.24, 0.55), '#d2553a', [0.35, 0.28, -2.45]);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const r = 0.16 + (i % 4) * 0.1;
    add(ball(0.24), i % 3 ? '#3f8a4c' : '#76b356', [0.35 + Math.cos(a) * r, 0.95 + i * 0.075, -2.45 + Math.sin(a) * r * 0.7], [Math.sin(a) * 0.6, a, Math.cos(a) * 0.6], [1.15, 0.45, 0.8]);
  }
  // luminária
  add(tube(0.26, 0.3, 0.05), '#26221e', [-2.6, 0.03, 0.9]);
  add(tube(0.025, 0.025, 1.7), '#26221e', [-2.6, 0.88, 0.9]);
  add(tube(0.2, 0.42, 0.42), '#f7d768', [-2.6, 1.85, 0.9]);
  // quadro e gato
  add(box(1.1, 0.8, 0.06), (x, y) => (Math.hypot(x + 1.55, y - 2.3) < 0.27 ? '#e8472e' : '#f0b93a'), [-1.55, 2.3, -2.95]);
  add(ball(0.3), '#2b2622', [0.7, 0.24, 1.35], [0, 0.5, 0], [1.35, 0.8, 0.85]);
  add(ball(0.19), '#2b2622', [0.32, 0.42, 1.6]);
  for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.07, 0.14, 12), '#2b2622', [0.32 + s * 0.1, 0.62, 1.6]);
  return { name: 'sala', parts: [{ pos: Float32Array.from(pos), index: null, uv: null, col: Uint8Array.from(col), tint: [255, 255, 255], image: null }] };
}
