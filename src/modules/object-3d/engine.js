// Motor da aba Objeto: monta a cena 3D (three.js, vendorizado em
// src/vendor/three — nada de CDN, o CSP do site é fechado em 'self') e
// compõe o pôster num <canvas> 2D: fundo do tema (sólido ou o campo do módulo
// Gradiente, com as formas do Azulejo), o render 3D por cima, espelho
// (simetria), grão e legenda.
//
// Três famílias de objeto:
//   • cubo mágico — N×N×N cubinhos de verdade (corpo + adesivo em cada face
//     de fora), cada face com a sua cor do tema e o seu ícone; camadas giram
//     em 90° (embaralhar com semente, padrões, animação embaralha/desfaz) e
//     o "desmontar" é sempre em passos inteiros de cubinho, nada de giro solto.
//   • cubo/torre — feitos de LADRILHOS (InstancedMesh, um por célula de cada
//     face). Cada face tem a sua grade, o seu ícone e a sua densidade de
//     ícones; ladrilhos podem se soltar (fragmentação) deixando buraco.
//   • malhas (esfera, toro, nó, .obj importado) — um shader pinta a grade
//     direto na superfície (triplanar), com a mesma rampa de cor, ícones e
//     dither em blocos; a fragmentação vem de ladrilhos amostrados na
//     superfície e soltos ao longo da normal.
// O twist (torção em Y) é aplicado no shader pros dois, então a torre gira
// "de verdade", com as linhas acompanhando.
import { createFinish2D } from '../../core/finish.js';
import { steadyRecorder } from '../../core/film.js';
import * as THREE from '../../vendor/three/three.module.js';
import { OBJLoader } from '../../vendor/three/OBJLoader.js';
import { STLLoader } from '../../vendor/three/STLLoader.js';
import { createPost } from './post.js';
import { createRng } from '../../core/seed.js';
import { sizeFor } from '../../core/exportSize.js';
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';
import { createGradientPainter } from '../gradient-tiles/draw.js';
import {
  FACE_KEYS,
  FACE_BASIS,
  MIN_N,
  MAX_N,
  createCube,
  resetCube,
  applyMoves,
  invertMoves,
  layerIn,
  planMoves,
  surfaceCount,
  dimsOf,
  quarterOk,
  isSolved,
  isWhole,
} from './rubik.js';
import { buildFractal, createXray, createPush, springAt, drawIsoCubes } from './fx.js';
import { createCarvedMaterial, createCarvedMesh, SHELL, shellBox, shellRadius, fitShell } from './carved.js';
import { buildWall } from './wall.js';
import { buildGrow } from './grow.js';
import { buildMarks } from './marks.js';
import { buildHatch } from './hatch.js';
import { buildFigures } from './figures.js';
import { buildPipes } from './pipes.js';
import { isInk } from './inkState.js';
import { buildScan, prepareScan, dropScan, sampleRoom } from './scan.js';
import { PHOTO_VERT, photoUniforms, photoTexture, photoPalette, photoCells, sourceFor, cropRect } from './photo.js';
import { PYRA_TIP, puzzleSolved, createSkewb, createPyraminx, resetPuzzle, applyTurns, invertTurns, planTurns, inTurn, TETRA_V } from './puzzles.js';
import { impossibleFigure, IMPOSSIBLE_KINDS, screenAxes, loopAt, spotShift } from './impossible.js';

export { FACE_KEYS, RUBIK_ALGOS, MIN_N, MAX_N, surfaceCount } from './rubik.js';
// acabamentos de adesivo (o índice vai pro shader)
const BG_PHASE = 4;

export const FINISHES = ['solid', 'dots', 'stripes', 'checker', 'pore'];

export const ICON_SHAPES = VIDEO_SHAPES;
export const ORIENTS = ['tl', 'tr', 'br', 'bl'];
// cada ícone ocupa ATLAS_CELL px BORDA A BORDA (sem margem nenhuma), dentro
// de uma casa com ATLAS_PAD px a mais de cada lado onde a borda do próprio
// ícone é esticada pra fora — o filtro da textura (e os mipmaps) lê o próprio
// ícone na beirada, nunca a casa vizinha nem o vazio
const ATLAS_CELL = 256;
const ATLAS_PAD = 8;
const ATLAS_SLOT = ATLAS_CELL + 2 * ATLAS_PAD;
const ATLAS_COUNT = ICON_SHAPES.length * ORIENTS.length;
const ATLAS_N = Math.ceil(Math.sqrt(ATLAS_COUNT));
const MAX_RAMP = 8;
const LIGHT_DIR = new THREE.Vector3(0.45, 0.85, 0.6).normalize();

// --- atlas de ícones (catálogo do Azulejo, 4 rotações cada) --------------
function buildAtlas() {
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS_N * ATLAS_SLOT;
  const ctx = c.getContext('2d');
  const P = ATLAS_PAD;
  const C = ATLAS_CELL;
  ICON_SHAPES.forEach((key, si) => {
    ORIENTS.forEach((o, oi) => {
      const idx = si * ORIENTS.length + oi;
      const x0 = (idx % ATLAS_N) * ATLAS_SLOT;
      const y0 = Math.floor(idx / ATLAS_N) * ATLAS_SLOT;
      const ix = x0 + P;
      const iy = y0 + P;
      drawVideoShape(ctx, key, o, ix + C / 2, iy + C / 2, C, 1, '#ffffff', null);
      // estica a última linha/coluna de pixels do ícone pra dentro da margem
      ctx.drawImage(c, ix, iy, C, 1, ix, y0, C, P); // cima
      ctx.drawImage(c, ix, iy + C - 1, C, 1, ix, iy + C, C, P); // baixo
      ctx.drawImage(c, ix, y0, 1, C + 2 * P, x0, y0, P, C + 2 * P); // esquerda (com cantos)
      ctx.drawImage(c, ix + C - 1, y0, 1, C + 2 * P, ix + C, y0, P, C + 2 * P); // direita
    });
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function iconIndex(shapeKey, orient) {
  const si = ICON_SHAPES.indexOf(shapeKey);
  if (si < 0) return -1;
  return si * ORIENTS.length + Math.max(0, ORIENTS.indexOf(orient));
}

// --- shaders -------------------------------------------------------------
const TWIST_GLSL = /* glsl */ `
uniform float uTwist;
uniform float uYMin;
uniform float uYMax;
vec3 twistP(vec3 p) {
  float h = (p.y - (uYMin + uYMax) * 0.5) / max(0.001, uYMax - uYMin);
  float a = uTwist * h;
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
`;

// Silhueta do cubo mágico. f(p) = "raio" do ponto em relação à casca (1 = na
// casca, homogênea de grau 1): ponto de fora vai pra casca andando no raio que
// sai do centro (p · k / f). Peça de dentro não muda. Tipos: 1 = superquádrica
// (e = expoente da seção, m = da altura: 2/2 esfera, 4/4 arredondado, 2/16
// cilindro), 2 = cápsula de verdade (cilindro com meia esfera nas pontas).
const SCULPT_GLSL = /* glsl */ `
uniform float uShapeKind;
uniform vec3 uShapeHalf;
uniform vec2 uShapeExp;
float shapeF(vec3 p) {
  vec3 q = abs(p) / uShapeHalf;
  if (uShapeKind > 1.5) {
    // cápsula: raio 1 na seção, meia esfera de raio 1 depois de |y| = c
    float c = max(0.0, uShapeHalf.y / uShapeHalf.x - 1.0);
    vec3 d = vec3(q.x, q.y * uShapeHalf.y / uShapeHalf.x, q.z);
    float rxz = length(d.xz);
    float t = rxz > 1e-5 ? 1.0 / rxz : 1e9;
    if (t * d.y > c) {
      float dd = dot(d, d);
      float disc = d.y * d.y * c * c - dd * (c * c - 1.0);
      t = (d.y * c + sqrt(max(disc, 0.0))) / dd;
    }
    return 1.0 / t;
  }
  float e = uShapeExp.x;
  float m = uShapeExp.y;
  float rxz = pow(pow(q.x, e) + pow(q.z, e), 1.0 / e);
  return pow(pow(rxz, m) + pow(q.y, m), 1.0 / m);
}
vec3 sculpt(vec3 p, float k) {
  if (uShapeKind < 0.5) return p;
  float f = shapeF(p);
  return f > k ? p * (k / f) : p;
}
`;

const TILE_VERT = /* glsl */ `
${TWIST_GLSL}
${SCULPT_GLSL}
attribute vec3 aData;
#ifdef SCULPT
// matriz da peça na posição RESOLVIDA (colunas); instanceMatrix leva dali
// pra onde a peça está agora (giro, afastar, desmontar)
attribute vec4 aHome0;
attribute vec4 aHome1;
attribute vec4 aHome2;
attribute vec4 aHome3;
${PHOTO_VERT}
varying vec3 vPhoto;
flat varying vec3 vFg;
uniform vec3 uPal[10];
#endif
attribute float aFinish;
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vData;
varying float vFinish;
varying float vSide;
void main() {
  vUv = uv;
  vData = aData;
  vFinish = aFinish;
  // lateral da caixinha (normal local fora de ±Z) — ver STICKER_SIDES_INK
  vSide = abs(normal.z) < 0.5 ? 1.0 : 0.0;
  #ifdef USE_INSTANCING_COLOR
    vColor = instanceColor;
  #else
    vColor = vec3(1.0);
  #endif
  vec4 p = vec4(position, 1.0);
  #ifdef SCULPT
    mat4 homeM = mat4(aHome0, aHome1, aHome2, aHome3);
    vec3 ph = (homeM * p).xyz;
    // de que lado o adesivo nasceu e que pedaço da foto é o dele
    vec3 hn = normalize((homeM * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
    int side = hn.x > 0.5 ? 0 : hn.x < -0.5 ? 1 : hn.y > 0.5 ? 2 : hn.y < -0.5 ? 3 : hn.z > 0.5 ? 4 : 5;
    vPhoto = photoAt(side, ph);
    // foto em formas: a cor da forma vem no acabamento (negativo) e a luz
    // do adesivo em aData.y (negativa)
    vFg = aFinish < -0.5 ? uPal[int(-aFinish - 0.5)] * max(0.0, -aData.y) : vec3(0.0);
    // corpo (tinta) fica um tiquinho pra dentro da casca dos adesivos
    ph = sculpt(ph, aData.y > 0.5 ? 0.992 : 1.0);
    p = instanceMatrix * vec4(ph, 1.0);
  #elif defined(USE_INSTANCING)
    p = instanceMatrix * p;
  #endif
  p.xyz = twistP(p.xyz);
  gl_Position = projectionMatrix * modelViewMatrix * p;
}
`;

const ICON_GLSL = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAtlasN;
uniform float uAtlasPad; // margem da casa, em fração da casa
float iconMask(float idx, vec2 uv, float scale) {
  vec2 iuv = (uv - 0.5) / max(scale, 0.01) + 0.5;
  // ícone do tamanho do lado ou maior: a forma vai até a borda do adesivo
  // (o atlas desenha borda a borda), então o ícone de um adesivo encosta no
  // do vizinho. Menor que o lado: fora do quadrado do ícone não tem nada.
  if (scale >= 0.999) iuv = clamp(iuv, 0.0, 1.0);
  else if (iuv.x < 0.0 || iuv.y < 0.0 || iuv.x > 1.0 || iuv.y > 1.0) return 0.0;
  // +0.5 antes do floor e cx por subtração: mod()/divisão em float da GPU
  // erravam a casa quando idx é múltiplo de uAtlasN (ex. 36/9 = 3.999…),
  // e o ícone da 1ª coluna saía como um pedaço riscado de outro ícone.
  float cy = floor((idx + 0.5) / uAtlasN);
  float cx = idx - cy * uAtlasN;
  float inner = 1.0 - 2.0 * uAtlasPad;
  vec2 auv = vec2(
    (cx + uAtlasPad + iuv.x * inner) / uAtlasN,
    1.0 - (cy + uAtlasPad + (1.0 - iuv.y) * inner) / uAtlasN
  );
  // recorte nítido em qualquer tamanho: em vez de usar o alfa borrado da
  // textura direto, corta em 50% com um antisserrilhado de ~1 pixel de tela
  float a = texture2D(uAtlas, auv).a;
  float w = max(fwidth(a), 0.0001);
  return clamp((a - 0.5) / w + 0.5, 0.0, 1.0);
}
float lineMask(vec2 f, float w) {
  if (w <= 0.0001) return 0.0;
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float aa = fwidth(e) * 0.75;
  return 1.0 - smoothstep(w - aa, w + aa, e);
}
`;

const FINISH_GLSL = /* glsl */ `
// 1 = cor do adesivo, 0 = tinta. 1 pontilhado (o dither do Gradiente),
// 2 listras na diagonal, 3 xadrez, 4 poro: pontos presos na peça que nascem e
// somem com a distância, então têm sempre o mesmo tamanho na tela.
float finishMask(float f, vec2 uv) {
  if (f < 0.5) return 1.0;
  if (f > 3.5) {
    float s = max(length(vec2(length(dFdx(uv)), length(dFdy(uv)))) * 0.7071, 1e-5);
    float T = 52.0 / uFinishCells;
    float lvl = clamp(-log2(s * T), 0.0, 9.0);
    float t = fract(lvl);
    float k = exp2(floor(lvl) + 1.0);
    vec2 p = uv * k;
    vec2 i = floor(p + 0.5);
    vec2 odd = mod(i, 2.0);
    float born = max(odd.x, odd.y) > 0.5 ? sqrt(t) : 1.0;
    float d = length(p - i) / (k * s);
    float r = T * 0.36 * born;
    return 1.0 - smoothstep(r - 0.6, r + 0.6, d) * 1.0;
  }
  vec2 g = uv * uFinishCells;
  if (f < 1.5) {
    float d = length(fract(g) - 0.5);
    float aa = fwidth(d) * 0.75;
    return 1.0 - smoothstep(0.36 - aa, 0.36 + aa, d);
  }
  if (f < 2.5) {
    float x = (g.x + g.y) * 0.5;
    float w = abs(fract(x) - 0.5);
    float aa = fwidth(x) * 0.75;
    return smoothstep(0.25 - aa, 0.25 + aa, w);
  }
  vec2 c = floor(g);
  return mod(c.x + c.y, 2.0);
}
`;

const TILE_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform float uLineW;
uniform float uIconStrength;
uniform float uFinishCells;
${ICON_GLSL}
varying vec2 vUv;
varying vec3 vColor;
varying vec3 vData;
varying float vFinish;
varying float vSide;
#ifdef SCULPT
uniform highp sampler2DArray uPhoto;
uniform float uPhotoOn;
varying vec3 vPhoto;
flat varying vec3 vFg;
#endif
${FINISH_GLSL}
void main() {
  vec3 col = vColor;
  vec3 mark = uInk;
  #ifdef SCULPT
  vec3 pic = textureGrad(uPhoto, vPhoto, dFdx(vPhoto.xy), dFdy(vPhoto.xy)).rgb;
  if (uPhotoOn > 0.5) col = pic * vColor;
  if (vFinish < -0.5) mark = vFg;
  #endif
  #ifdef STICKER_SIDES_INK
  // adesivo do cubo mágico: só a face de cima é colorida; as laterais finas
  // ficam na tinta (senão aparecia um fiapo de cor na quina de cada adesivo)
  if (vSide > 0.5) col = uInk;
  else
  #endif
  if (vData.y > 0.5) {
    col = uInk;
  } else {
    col = mix(uInk, col, finishMask(vFinish, vUv));
    if (vData.x >= 0.0) col = mix(col, mark, iconMask(vData.x, vUv, vData.z) * uIconStrength);
    col = mix(col, uInk, lineMask(vUv, uLineW));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const CORE_VERT = /* glsl */ `
${TWIST_GLSL}
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(twistP(position), 1.0);
}
`;
const CORE_FRAG = /* glsl */ `
uniform vec3 uInk;
void main() { gl_FragColor = vec4(uInk, 1.0);
  #include <colorspace_fragment>
}
`;

const MESH_VERT = /* glsl */ `
${TWIST_GLSL}
varying vec3 vObj;
varying vec3 vN;
void main() {
  vObj = position;
  vN = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(twistP(position), 1.0);
}
`;

const MESH_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uRamp[${MAX_RAMP}];
uniform float uRampN;
uniform float uGradPos;
uniform float uGradWidth;
uniform float uDither;
uniform float uBlocks;
uniform float uMix;
uniform float uDensity;
uniform float uLineW;
uniform float uIconStrength;
uniform float uIconMode;
uniform float uIconDensity;
uniform float uIconScale;
uniform float uIconOrient;
uniform float uIconCount;
uniform float uLight;
uniform float uSeed;
uniform float uYMin;
uniform float uYMax;
uniform vec3 uLightDir;
${ICON_GLSL}
varying vec3 vObj;
varying vec3 vN;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.17, 0.13) + uSeed);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
vec3 rampColor(float t) {
  float n = max(uRampN, 1.0);
  float s = clamp(t, 0.0, 1.0) * (n - 1.0);
  vec3 a = uRamp[0];
  vec3 b = uRamp[0];
  float fi = floor(s);
  for (int i = 0; i < ${MAX_RAMP}; i++) {
    if (float(i) == fi) a = uRamp[i];
    if (float(i) == min(fi + 1.0, n - 1.0)) b = uRamp[i];
  }
  return mix(a, b, s - fi);
}
void main() {
  vec3 n = normalize(vN);
  vec3 an = abs(n);
  vec2 c;
  float axis;
  bool vertical = true;
  if (an.x > an.y && an.x > an.z) { c = vObj.zy; axis = 0.0; }
  else if (an.y > an.z) { c = vObj.xz; axis = 1.0; vertical = false; }
  else { c = vObj.xy; axis = 2.0; }
  vec2 g = c * uDensity;
  vec2 cell = floor(g);
  vec2 f = fract(g);
  vec3 key = vec3(cell, axis * 7.0 + sign(dot(n, vec3(1.0, 2.0, 3.0))));
  float y = vObj.y;
  if (uBlocks > 0.5 && vertical) y = (cell.y + 0.5) / uDensity;
  float yN = clamp((y - uYMin) / max(0.001, uYMax - uYMin), 0.0, 1.0);
  float s = 1.0 - yN;
  float w = max(0.02, uGradWidth);
  float t = clamp((s - (uGradPos - w * 0.5)) / w, 0.0, 1.0);
  t += (hash(key) - 0.5) * uDither;
  if (hash(key + 11.0) < uMix) t = hash(key + 23.0);
  t = clamp(t, 0.0, 1.0);
  if (uBlocks > 0.5) t = min(floor(t * uRampN), uRampN - 1.0) / max(1.0, uRampN - 1.0);
  vec3 col = rampColor(t);
  float lam = max(dot(n, uLightDir), 0.0);
  col *= mix(1.0, 0.55 + 0.6 * lam, uLight);
  if (uIconMode > -1.5 && hash(key + 41.0) < uIconDensity) {
    float idx;
    if (uIconMode >= 0.0) {
      idx = uIconMode;
    } else {
      idx = floor(hash(key + 57.0) * uIconCount * 0.9999);
      idx = idx - mod(idx, 4.0) + (uIconOrient >= 0.0 ? uIconOrient : floor(hash(key + 71.0) * 3.999));
    }
    col = mix(col, uInk, iconMask(idx, f, uIconScale) * uIconStrength);
  }
  col = mix(col, uInk, lineMask(f, uLineW));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// --- cor (mesma lógica do shader, em JS, pros ladrilhos) ------------------
function hexToLinear(hex) {
  return new THREE.Color(hex);
}

function rampColorJS(t, rampColors, out) {
  const n = rampColors.length;
  const s = Math.min(1, Math.max(0, t)) * (n - 1);
  const i = Math.min(n - 2, Math.floor(s));
  if (n === 1) return out.copy(rampColors[0]);
  return out.copy(rampColors[i]).lerp(rampColors[i + 1], s - i);
}

function cellT(p, yN, rng) {
  const s = 1 - yN;
  const w = Math.max(0.02, p.gradWidth);
  let t = Math.min(1, Math.max(0, (s - (p.gradPos - w / 2)) / w));
  t += (rng() - 0.5) * p.dither;
  if (rng() < p.mix) t = rng();
  t = Math.min(1, Math.max(0, t));
  if (p.invert) t = 1 - t;
  const n = p.palette.ramp.length;
  if (p.blocks) t = Math.min(Math.floor(t * n), n - 1) / Math.max(1, n - 1);
  return t;
}

function shadeFor(normal, light) {
  const lam = Math.max(0, normal.dot(LIGHT_DIR));
  return 1 + ((0.55 + 0.6 * lam) - 1) * light;
}

// --- faces do cubo ---------------------------------------------------------
// ordem fixa (a UI usa os mesmos índices): direita, esquerda, topo, base,
// frente, trás.
function faceDefs(hx, hy, hz) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  return [
    { n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), uLen: 2 * hz, vLen: 2 * hy, c: V(hx, 0, 0) },
    { n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), uLen: 2 * hz, vLen: 2 * hy, c: V(-hx, 0, 0) },
    { n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, -1), uLen: 2 * hx, vLen: 2 * hz, c: V(0, hy, 0) },
    { n: V(0, -1, 0), u: V(1, 0, 0), v: V(0, 0, 1), uLen: 2 * hx, vLen: 2 * hz, c: V(0, -hy, 0) },
    { n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0), uLen: 2 * hx, vLen: 2 * hy, c: V(0, 0, hz) },
    { n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0), uLen: 2 * hx, vLen: 2 * hy, c: V(0, 0, -hz) },
  ];
}

// formas que o ícone "Aleatório" pode sortear: as ligadas em "Formas" (as
// mesmas do Azulejo, patternState.shapesAllowed); sem nenhuma do catálogo, todas
let iconPool = ICON_SHAPES;
function setIconPool(keys) {
  const ok = (keys || []).filter((k) => ICON_SHAPES.includes(k));
  iconPool = ok.length ? ok : ICON_SHAPES;
}

function pickIcon(face, rng, exact) {
  if (!face.icon || face.icon === 'none') return -1;
  // exact: quem decide se tem ícone é quem chama (cubo mágico: um número
  // exato de adesivos por lado); senão é sorteio pela proporção
  if (exact === false) return -1;
  if (exact === undefined && rng() >= face.iconDensity) return -1;
  const key = face.icon === 'random' ? iconPool[Math.floor(rng() * iconPool.length)] : face.icon;
  const orient = face.iconOrient === 'random' ? ORIENTS[Math.floor(rng() * 4)] : face.iconOrient;
  return iconIndex(key, orient);
}

// peso de cada célula pra soltar, conforme o "algoritmo" escolhido
function fragmentWeight(p, pos, yN, peelDir) {
  switch (p.algorithm) {
    case 'random':
      return 1;
    case 'peel': {
      const d = pos.clone().normalize().dot(peelDir);
      return Math.pow(Math.max(0, d), 4) + 1e-4;
    }
    case 'burst':
      return 0.2 + Math.pow(1 - Math.abs(yN - (1 - p.gradPos)), 2);
    case 'wave':
      return 0;
    case 'band':
    default: {
      const s = 1 - yN;
      const sigma = 0.05 + p.gradWidth * 0.45;
      return Math.exp(-(((s - p.gradPos) / sigma) ** 2)) + 1e-4;
    }
  }
}

function chooseWeighted(items, count, rng) {
  const keyed = items
    .map((it, i) => ({ i, k: it.w > 0 ? Math.pow(rng(), 1 / it.w) : -1 }))
    .filter((x) => x.k >= 0);
  keyed.sort((a, b) => b.k - a.k);
  return new Set(keyed.slice(0, Math.min(count, keyed.length)).map((x) => x.i));
}


const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

// --- malhas prontas e .obj -------------------------------------------------
function normalizeGeometry(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const center = bb.getCenter(new THREE.Vector3());
  const size = bb.getSize(new THREE.Vector3());
  const s = 2.2 / Math.max(size.x, size.y, size.z, 1e-6);
  geo.translate(-center.x, -center.y, -center.z);
  geo.scale(s, s, s);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function builtinGeometry(kind) {
  switch (kind) {
    case 'sphere':
      return normalizeGeometry(new THREE.IcosahedronGeometry(1, 24));
    case 'torus':
      return normalizeGeometry(new THREE.TorusGeometry(1, 0.42, 96, 192).rotateX(Math.PI / 2.6));
    case 'knot':
      return normalizeGeometry(new THREE.TorusKnotGeometry(0.8, 0.28, 300, 48, 2, 3));
    case 'capsule':
      return normalizeGeometry(new THREE.CapsuleGeometry(0.6, 1.4, 24, 64));
    case 'cylinder':
      return normalizeGeometry(new THREE.CylinderGeometry(0.8, 0.8, 2.2, 96, 48));
    default:
      return null;
  }
}

// .stl (binário ou texto) -> geometria crua (sem normalizar)
export function parseStl(buffer) {
  const geo = new STLLoader().parse(buffer);
  // STL sem triângulo (exportação que falhou): erro, como no .obj vazio
  if (!geo.attributes.position || geo.attributes.position.count < 3) {
    geo.dispose();
    throw new Error('stl-vazio');
  }
  geo.deleteAttribute('color');
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return geo;
}

// modelo importado: aceita .obj e .stl; `up` = qual eixo do arquivo é "cima"
export function prepareModel(raw, up = 'y') {
  const g = raw.clone();
  if (up === 'z') g.rotateX(-Math.PI / 2);
  else if (up === 'x') g.rotateZ(Math.PI / 2);
  else if (up === '-z') g.rotateX(Math.PI / 2);
  else if (up === '-y') g.rotateX(Math.PI);
  return normalizeGeometry(g);
}

// junta todos os pedaços do .obj numa geometria só (só posição + normal)
export function parseObj(text) {
  const group = new OBJLoader().parse(text);
  const positions = [];
  const normals = [];
  let hasAllNormals = true;
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    const pa = g.attributes.position.array;
    for (let i = 0; i < pa.length; i++) positions.push(pa[i]);
    if (g.attributes.normal) {
      const na = g.attributes.normal.array;
      for (let i = 0; i < na.length; i++) normals.push(na[i]);
    } else hasAllNormals = false;
  });
  if (!positions.length) throw new Error('obj-vazio');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (hasAllNormals && normals.length === positions.length) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// amostra pontos na superfície (proporcional à área) — base dos fragmentos
function sampleSurface(geo, count) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const triCount = pos.count / 3;
  const areas = new Float32Array(triCount);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < triCount; i++) {
    a.fromBufferAttribute(pos, i * 3);
    b.fromBufferAttribute(pos, i * 3 + 1);
    c.fromBufferAttribute(pos, i * 3 + 2);
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    total += area;
    areas[i] = total;
  }
  const rng = createRng(12345);
  const out = [];
  for (let k = 0; k < count; k++) {
    const r = rng() * total;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (areas[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    a.fromBufferAttribute(pos, lo * 3);
    b.fromBufferAttribute(pos, lo * 3 + 1);
    c.fromBufferAttribute(pos, lo * 3 + 2);
    let u = rng();
    let v = rng();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const p = a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    out.push({ p, n });
  }
  return out;
}

function basisFromNormal(n) {
  const up = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(up, n).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  return { u, v };
}

// --- motor -----------------------------------------------------------------
export function createObjectEngine(outputCanvas) {
  const glCanvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // maior lado que esta placa desenha (4K não cabe em toda placa)
  const glx = renderer.getContext();
  const maxSide = Math.min(...[glx.MAX_RENDERBUFFER_SIZE, glx.MAX_TEXTURE_SIZE].map((k) => glx.getParameter(k) || 4096), ...(glx.getParameter(glx.MAX_VIEWPORT_DIMS) || [4096]));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
  const root = new THREE.Group();
  scene.add(root);

  const atlas = buildAtlas();
  const shared = {
    uShapeKind: { value: 0 },
    uShapeHalf: { value: new THREE.Vector3(1, 1, 1) },
    uShapeExp: { value: new THREE.Vector2(2, 2) },
    uTwist: { value: 0 },
    uYMin: { value: -1 },
    uYMax: { value: 1 },
    uInk: { value: new THREE.Color('#111') },
    uLineW: { value: 0.03 },
    uIconStrength: { value: 1 },
    uAtlas: { value: atlas },
    uAtlasN: { value: ATLAS_N },
    uAtlasPad: { value: ATLAS_PAD / ATLAS_SLOT },
    uFinishCells: { value: 4 },
    ...photoUniforms(),
  };

  const tileMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
  });
  const stickerMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
    defines: { STICKER_SIDES_INK: 1 },
  });
  // cubo mágico (peças com matriz da posição resolvida, ver SCULPT)
  const rubikTileMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
    defines: { SCULPT: 1 },
  });
  // corpo das peças: um tico pra trás na profundidade, senão furava a emenda
  // entre dois adesivos (tracejado preto)
  const rubikBodyMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
    defines: { SCULPT: 1 },
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 8,
  });
  const rubikStickerMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: TILE_VERT,
    fragmentShader: TILE_FRAG,
    defines: { SCULPT: 1, STICKER_SIDES_INK: 1 },
  });
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: CORE_VERT,
    fragmentShader: CORE_FRAG,
  });
  // peças recortadas (esfera, cilindro, almofada, bolinhas, Skewb,
  // Pyraminx, figuras impossíveis) — ver carved.js
  const carvedMaterial = createCarvedMaterial(shared, ICON_GLSL, FINISH_GLSL, LIGHT_DIR);
  const CU = carvedMaterial.uniforms;
  let carvedMesh = null;
  // figura impossível: o pedaço desenhado por cima de tudo (cena à parte,
  // depois de limpar a profundidade)
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  let impView = null; // direção de quem olha a figura impossível
  let impCenter = new THREE.Vector3(); // meio da figura NA TELA (gira em volta dele)
  let imp = null; // a figura, as regiões e a escala
  let puzzle = null; // Skewb / Pyraminx
  let mosaic = null; // Parede de cubos (wall.js)
  let wallStale = false; // a proporção do quadro mudou: a parede cheia refaz
  let fractal = null; // Cubo dentro de cubo
  let grow = null; // Estrutura, Símbolos, Hachuras, Figuras ou Canos: todos com volta própria
  // espiar com a mão no meio da viagem: soma e volta sozinho pro caminho
  const peek = { az: 0, el: 0, held: false };
  let scan = null; // o scan montado (scan.js)
  let scanSrc = null; // o scan lido, guardado enquanto a aba vive
  let scanOwn = false; // veio de um arquivo da pessoa
  // foto: a textura fica guardada enquanto as imagens forem as mesmas, e as
  // formas escolhidas também (mudar a luz não refaz a conta)
  let photoTex = null;
  let photoTexKey = '';
  function usePhotoTexture(list) {
    const key = list.map((c) => c._id).join('|');
    if (key !== photoTexKey) {
      photoTex?.dispose();
      photoTex = photoTexture(list);
      photoTexKey = key;
      shared.uPhoto.value = photoTex;
    }
  }
  let cellCache = { key: '', faces: null };
  // foto ligada e valendo: só no cubo de camadas (a parede tem a dela)
  const photoOnCube = (p) => !!p.photoOn && p.shape === 'rubik' && (p.puzzle || 'cube') === 'cube';
  // half: metade do tamanho do bloco. Devolve, por lado, o que cada adesivo
  // mostra (modo formas), ou null no modo inteira
  function setupPhoto(p, N, H, half) {
    const on = photoOnCube(p);
    shared.uPhotoOn.value = on && p.photoMode !== 'shapes' ? 1 : 0;
    if (!on) return null;
    shared.uPhotoHalf.value.set(...half);
    const srcs = FACE_KEYS.map((_, fi) => sourceFor(p, fi));
    const aspect = (fi) => (fi === 2 || fi === 3 ? half[0] / half[2] : half[0] / half[1]);
    if (p.photoMode === 'shapes') {
      const pal = photoPalette(p.palette);
      pal.forEach((c, i) => shared.uPal.value[i].set(c));
      const key = JSON.stringify([srcs.map((c) => c._id), pal, N, H, half, p.photoZoom, p.photoX, p.photoY]);
      if (cellCache.key !== key) {
        const memo = new Map();
        cellCache = {
          key,
          faces: srcs.map((src, fi) => {
            const rows = fi === 2 || fi === 3 ? N : H;
            const k = src._id + rows;
            if (!memo.has(k)) memo.set(k, photoCells(src, p, aspect(fi), [N, rows], N * rows, (i, a, b) => [((i % N) + a) / N, (Math.floor(i / N) + b) / rows]));
            return memo.get(k);
          }),
        };
      }
      return cellCache.faces;
    }
    const uniq = [...new Set(srcs)];
    usePhotoTexture(uniq);
    srcs.forEach((src, fi) => {
      const r = cropRect(src.width / src.height, aspect(fi), p.photoZoom, p.photoX, p.photoY);
      shared.uPhotoCrop.value[fi].set(r.x, r.y, r.w, r.h);
      shared.uPhotoLayer.value[fi] = uniq.indexOf(src);
    });
    return null;
  }
  // o que o adesivo do lado `fi` da peça que nasceu em `home` mostra
  function photoSticker(faces, N, H, home, fi) {
    if (!faces) return null;
    const b = FACE_BASIS[fi];
    const dot = (v) => home[0] * v[0] + home[1] * v[1] + home[2] * v[2];
    const rows = fi === 2 || fi === 3 ? N : H;
    const c = (dot(b.u) + N - 1) / 2;
    const r = rows - 1 - (dot(b.v) + rows - 1) / 2;
    return faces[fi][r * N + c];
  }
  const WHITE = new THREE.Color(1, 1, 1);
  const xray = createXray();
  // retícula na placa ficou pronta (ou o contexto voltou): redesenha
  const post = createPost({ onReady: () => (dirty = true) });
  let liveComposite = true;
  const push = createPush();
  const xrayCanvas = document.createElement('canvas');
  const manyCanvas = document.createElement('canvas');
  // explodir com um clique: as peças voam e voltam (relógio de verdade, vale
  // mesmo com o objeto parado)
  let burstT0 = 0;
  function burstAmt() {
    if (!burstT0) return 0;
    const u = (performance.now() - burstT0) / 1000;
    if (u > 3) {
      burstT0 = 0;
      return 0;
    }
    const a = 1.25;
    if (u < 0.22) return a * (1 - (1 - u / 0.22) ** 3);
    const v = u - 0.22;
    return a * Math.exp(-2.4 * v) * Math.cos(5.5 * v);
  }
  // resolveu à mão: uma onda de peças que saltam de baixo pra cima, com o
  // cubo dando uma volta inteira (relógio de verdade, some sozinho)
  let cheerT0 = 0;
  const CHEER = 1.7;
  const _ch = new THREE.Vector3();
  const cheerU = () => (performance.now() - cheerT0) / 1000;
  function cheerPiece(pos, unit, dirFrom) {
    _ch.set(...(dirFrom || pos.toArray()));
    if (_ch.lengthSq() < 1e-8) return;
    const y = Math.max(-1, Math.min(1, _ch.y));
    const v = (cheerU() - 0.05 - (y + 1) * 0.24) / 0.62;
    if (v <= 0 || v >= 1) return;
    pos.addScaledVector(_ch.normalize(), Math.sin(v * Math.PI) * unit * 0.95);
  }
  function cheerSpin() {
    if (!cheerT0) return 0;
    const v = Math.min(1, cheerU() / CHEER);
    if (v >= 1) {
      cheerT0 = 0;
      dirty = true;
      return 0;
    }
    return ease(v) * Math.PI * 2;
  }
  const meshUniforms = {
    ...shared,
    uRamp: { value: Array.from({ length: MAX_RAMP }, () => new THREE.Color()) },
    uRampN: { value: 4 },
    uGradPos: { value: 0.5 },
    uGradWidth: { value: 0.3 },
    uDither: { value: 0.3 },
    uBlocks: { value: 1 },
    uMix: { value: 0.05 },
    uDensity: { value: 8 },
    uIconMode: { value: -2 },
    uIconDensity: { value: 0 },
    uIconScale: { value: 0.7 },
    uIconOrient: { value: -1 },
    uIconCount: { value: ATLAS_COUNT },
    uLight: { value: 0.5 },
    uSeed: { value: 0 },
    uLightDir: { value: LIGHT_DIR.clone() },
  };
  const meshMaterial = new THREE.ShaderMaterial({
    uniforms: meshUniforms,
    vertexShader: MESH_VERT,
    fragmentShader: MESH_FRAG,
    side: THREE.DoubleSide,
  });

  const tileGeo = new THREE.BoxGeometry(1, 1, 1);
  let tileMesh = null;
  let coreMesh = null;
  let baseMesh = null;
  let currentGeometry = null; // malha pronta ou .obj
  let currentGeometryKey = null;
  let surfaceSamples = null;
  let objGeometry = null;
  let rawModel = null;
  let rawModelUp = null;

  let params = null;
  let moved = []; // { index, base: Matrix4 parts, ... } pros ladrilhos soltos (animação)
  let time = 0;
  let lastTs = null;
  let rafId = null;
  let dirty = true;
  let running = false;
  let boundRadius = 1.6;
  let size = { w: 800, h: 1000, ratio: 0.8 };
  // gravando: tamanho fixo do quadro do vídeo (a prévia só estica no CSS)
  let recDims = null;
  // vídeo de uma volta só: { t0, D, track, onEnd }
  let recLoop = null;
  let recorder = null;
  // parando: o último pedaço ainda vai chegar; não começa outra no meio
  let stopping = false;
  function endRecorder(r) {
    r._stream?.getTracks().forEach((tr) => tr.stop());
    document.removeEventListener('visibilitychange', onRecVisibility);
    // só agora a prévia volta ao tamanho dela: antes do fim, o gravador
    // ainda podia pegar um quadro de outro tamanho
    recDims = null;
    recLoop = null;
    dirty = true;
  }
  // aba escondida no meio da volta: o desenho para, então o gravador também
  // (senão o loop ficava com um buraco parado)
  function onRecVisibility() {
    if (!recLoop || !recorder) return;
    try {
      if (document.visibilityState === 'hidden') recorder.pause();
      else {
        lastTs = null;
        recorder.resume();
      }
    } catch {}
  }
  let paused = false; // "Pausar": congela o tempo onde está
  // mexer à mão: giros da pessoa por cima do embaralhado. Fica guardado
  // enquanto o cubo for o mesmo (tamanho, embaralhado), mesmo se o tema mudar
  const hand = { sig: '', moves: [], ver: 0, anim: null, queue: [] };
  // tempo e giros: começa no primeiro giro da pessoa, para ao resolver.
  // state: ready (embaralhado) | run | done | off (resolvido de fábrica, ou
  // quem resolveu foi o botão)
  const timer = { state: 'off', t0: 0, ms: 0, turns: 0 };
  let onHand = null;
  function timerReset() {
    const n = (rubik || puzzle)?.moves.length || 0;
    Object.assign(timer, { state: n ? 'ready' : 'off', t0: 0, ms: 0, turns: 0 });
    onHand?.('reset');
  }
  function timerTurn() {
    if (timer.state === 'ready') {
      timer.state = 'run';
      timer.t0 = performance.now();
    }
    if (timer.state === 'run') timer.turns++;
    onHand?.('turn');
  }
  const handSolved = () => (rubik ? (photoOnCube(params) ? isWhole(rubik.cube) : isSolved(rubik.cube)) : !!puzzle && puzzleSolved(puzzle.pz));

  const grainCanvas = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  })();
  const bufferCanvas = document.createElement('canvas');
  // grão sem fundo: o grão recortado pela imagem pronta (com contorno, eco...)
  const grainLayer = document.createElement('canvas');
  // prepara um canvas de rascunho: só realoca se o tamanho mudou; senão
  // limpa e zera o estado (o mesmo que trocar a largura fazia, sem custo)
  function fitCanvas(cv, w, h) {
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      return cv.getContext('2d');
    }
    const c = cv.getContext('2d');
    if (c.reset) c.reset();
    else cv.width = w;
    return c;
  }

  function disposeObject(obj) {
    if (!obj) return;
    root.remove(obj);
    if (obj.geometry && obj.geometry !== tileGeo && obj.geometry !== currentGeometry) obj.geometry.dispose();
    if (obj.isInstancedMesh) obj.dispose();
  }

  function disposeCarved(m) {
    if (!m) return;
    m.parent?.remove(m);
    m.userData.carvedTex?.dispose();
    m.material.dispose();
    m.geometry.dispose();
    m.dispose();
  }
  function clearScene() {
    mosaic?.dispose();
    fractal?.dispose();
    mosaic = fractal = null;
    scan?.dispose();
    scan = null;
    grow?.dispose();
    grow = null;
    push.reset();
    disposeCarved(carvedMesh);
    carvedMesh = null;
    CU.uSpotN.value = 0;
    puzzle = null;
    impView = null;
    // senão a figura segue mexendo nas peças da cena seguinte
    imp = null;
    disposeObject(tileMesh);
    disposeObject(coreMesh);
    disposeObject(baseMesh);
    disposeObject(bodyMesh);
    tileMesh = coreMesh = baseMesh = bodyMesh = null;
    rubik = null;
    moved = [];
  }

  function makeTileMesh(count, material = tileMaterial, baseGeo = tileGeo) {
    const geo = baseGeo.clone();
    const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    geo.setAttribute('aData', data);
    geo.setAttribute('aFinish', new THREE.InstancedBufferAttribute(new Float32Array(count), 1));
    const mesh = new THREE.InstancedMesh(geo, material, count);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    mesh.frustumCulled = false;
    return mesh;
  }

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _c = new THREE.Color();
  const _basis = new THREE.Matrix4();

  function setMovedMatrix(mv, k) {
    // k = fator de "respiração" (1 = parado)
    _p.copy(mv.pos).addScaledVector(mv.offset, k);
    _q.setFromAxisAngle(mv.axis, mv.angle * (0.7 + 0.3 * k));
    _q.multiply(mv.rot);
    _m.compose(_p, _q, mv.scale);
    tileMesh.setMatrixAt(mv.index, _m);
  }

  // ---- cubo de ladrilhos ----
  function buildCube(p) {
    const rng = createRng(p.seed);
    const hy = p.shape === 'tower' ? p.height * 1.8 : p.height;
    const defs = faceDefs(1, hy, 1);
    const ramp = p.palette.ramp.map(hexToLinear);
    const cells = [];
    defs.forEach((d, fi) => {
      const face = p.faces[fi];
      const cols = Math.max(1, face.div);
      const rows = Math.max(1, Math.round((face.div * d.vLen) / d.uLen));
      const cu = d.uLen / cols;
      const cv = d.vLen / rows;
      const depth = Math.max(0.004, p.depth * Math.min(cu, cv));
      _basis.makeBasis(d.u, d.v, d.n);
      const rot = new THREE.Quaternion().setFromRotationMatrix(_basis);
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const pos = d.c
            .clone()
            .addScaledVector(d.u, -d.uLen / 2 + (i + 0.5) * cu)
            .addScaledVector(d.v, -d.vLen / 2 + (j + 0.5) * cv)
            .addScaledVector(d.n, -depth / 2);
          const yN = (pos.y + hy) / (2 * hy);
          cells.push({
            pos,
            n: d.n,
            rot,
            scale: new THREE.Vector3(cu * (1 - p.gap), cv * (1 - p.gap), depth),
            yN,
            t: cellT(p, yN, rng),
            icon: pickIcon(face, rng),
            iconScale: face.iconScale,
            fi,
          });
        }
      }
    });

    const peelDir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    const weighted = cells.map((c) => ({ w: fragmentWeight(p, c.pos, c.yN, peelDir) }));
    const chosen = p.algorithm === 'wave' ? new Set() : chooseWeighted(weighted, p.swapCount, rng);

    const total = cells.length + chosen.size;
    tileMesh = makeTileMesh(total);
    const data = tileMesh.geometry.attributes.aData;
    const shadeN = new THREE.Vector3();
    let k = 0;
    cells.forEach((c, idx) => {
      let pos = c.pos;
      if (p.algorithm === 'wave') {
        const r = Math.hypot(c.pos.x, c.pos.z) + c.pos.y * 0.6;
        pos = c.pos.clone().addScaledVector(c.n, Math.max(0, Math.sin(r * 6 - p.gradPos * 10)) * p.swapLift * 0.12);
      }
      const isMoved = chosen.has(idx);
      _m.compose(pos, c.rot, isMoved && !p.holes ? new THREE.Vector3(0, 0, 0) : c.scale);
      tileMesh.setMatrixAt(k, _m);
      rampColorJS(c.t, ramp, _c).multiplyScalar(shadeFor(c.n, p.light));
      tileMesh.setColorAt(k, _c);
      data.setXYZ(k, c.icon, isMoved ? 1 : 0, c.iconScale);
      k++;
    });
    cells.forEach((c, idx) => {
      if (!chosen.has(idx)) return;
      const r1 = rng();
      const r2 = rng();
      const dir = p.algorithm === 'burst' ? c.pos.clone().normalize() : c.n.clone();
      const jit = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(p.jitter * p.swapLift);
      const offset = dir.multiplyScalar(p.swapLift * (0.25 + 0.75 * r1)).add(jit);
      const axis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      const angle = ((p.swapSpin * Math.PI) / 180) * (r2 * 2 - 1);
      const mv = { index: k, pos: c.pos, offset, axis, angle, rot: c.rot, scale: c.scale, phase: rng() * Math.PI * 2 };
      moved.push(mv);
      setMovedMatrix(mv, 1);
      _q.setFromAxisAngle(axis, angle);
      shadeN.copy(c.n).applyQuaternion(_q);
      rampColorJS(c.t, ramp, _c).multiplyScalar(shadeFor(shadeN, p.light));
      tileMesh.setColorAt(k, _c);
      data.setXYZ(k, c.icon, 0, c.iconScale);
      k++;
    });
    tileMesh.instanceMatrix.needsUpdate = true;
    tileMesh.instanceColor.needsUpdate = true;
    data.needsUpdate = true;
    root.add(tileMesh);

    if (p.core) {
      const coreGeo = new THREE.BoxGeometry(1.94, hy * 2 - 0.06, 1.94, 4, 64, 4);
      coreMesh = new THREE.Mesh(coreGeo, coreMaterial);
      root.add(coreMesh);
    }
    shared.uYMin.value = -hy;
    shared.uYMax.value = hy;
    boundRadius = Math.sqrt(2 + hy * hy);
  }


  // ---- cubo mágico ----
  // O estado (posições, giros, quais adesivos existem) vem de rubik.js, em
  // inteiros. Aqui só vira matriz de instância. São N³ corpos (miolo
  // incluso: sem ele, a camada de baixo de um giro mostrava um buraco) e
  // 6N² adesivos.
  let rubik = null;
  let bodyMesh = null;
  const _n = new THREE.Vector3();
  const _mw = new THREE.Matrix4();
  const _rotM = new THREE.Matrix4();

  function faceColorHex(p, fi) {
    const cols = p.palette.colors;
    const f = p.faces[fi];
    if (f.color === 'ink') return p.palette.ink;
    if (f.color === 'bg') return p.palette.bg;
    if (typeof f.color === 'number' && cols[f.color % cols.length]) return cols[f.color % cols.length];
    if (cols.length >= 6) return cols[fi];
    // menos de 6 cores no tema (todos os temas do Kata têm 3 ou 4): cada par
    // de lados opostos divide a cor, e o lado oposto se diferencia pelo
    // ACABAMENTO (ver faceFinish), não por uma cor inventada fora do tema.
    return cols[Math.floor(fi / 2) % cols.length];
  }

  // acabamento do adesivo: liso, pontilhado (o dither do Gradiente: formas
  // da cor sobre a tinta), listras ou xadrez. "auto" = liso nos lados +X/+Y/+Z
  // e pontilhado nos opostos quando o tema não tem 6 cores, pra os 6 lados
  // nunca se confundirem.
  function faceFinish(p, fi) {
    const f = p.faces[fi].finish || 'auto';
    if (f !== 'auto') return FINISHES.indexOf(f);
    if (p.palette.colors.length >= 6 || p.stickerMode === 'ramp') return 0;
    return fi % 2 === 0 ? 0 : FINISHES.indexOf('dots');
  }

  // silhueta (cubo = sem escultura). Medidas em unidades do mundo: o bloco
  // tem 2 de largura e 2·H/N de altura; a casca encosta no meio de cada lado.
  const SILHOUETTES = {
    cube: null,
    round: { kind: 1, e: 4, m: 4 },
    sphere: { kind: 1, e: 2, m: 2 },
    cylinder: { kind: 1, e: 2, m: 16 },
    capsule: { kind: 2, e: 2, m: 2 },
  };
  function setSilhouette(p, hy) {
    const sil = SILHOUETTES[p.silhouette] || null;
    shared.uShapeKind.value = sil ? sil.kind : 0;
    shared.uShapeHalf.value.set(1, hy, 1);
    if (sil) shared.uShapeExp.value.set(sil.e, sil.m);
    return sil;
  }
  // mesma conta do shader (shapeF), pra normal de cada adesivo (sombra)
  function shapeFJS(sil, half, x, y, z) {
    const qx = Math.abs(x) / half[0];
    const qy = Math.abs(y) / half[1];
    const qz = Math.abs(z) / half[2];
    if (sil.kind === 2) {
      const c = Math.max(0, half[1] / half[0] - 1);
      const dy = (qy * half[1]) / half[0];
      const rxz = Math.hypot(qx, qz);
      let t = rxz > 1e-5 ? 1 / rxz : 1e9;
      if (t * dy > c) {
        const dd = qx * qx + dy * dy + qz * qz;
        t = (dy * c + Math.sqrt(Math.max(0, dy * dy * c * c - dd * (c * c - 1)))) / dd;
      }
      return 1 / t;
    }
    const rxz = Math.pow(Math.pow(qx, sil.e) + Math.pow(qz, sil.e), 1 / sil.e);
    return Math.pow(Math.pow(rxz, sil.m) + Math.pow(qy, sil.m), 1 / sil.m);
  }
  function sculptNormal(sil, half, pt, out) {
    const f0 = shapeFJS(sil, half, pt.x, pt.y, pt.z);
    const k = f0 > 1 ? 1 / f0 : 1;
    const x = pt.x * k;
    const y = pt.y * k;
    const z = pt.z * k;
    const h = 1e-3;
    out.set(
      shapeFJS(sil, half, x + h, y, z) - shapeFJS(sil, half, x - h, y, z),
      shapeFJS(sil, half, x, y + h, z) - shapeFJS(sil, half, x, y - h, z),
      shapeFJS(sil, half, x, y, z + h) - shapeFJS(sil, half, x, y, z - h)
    );
    if (out.lengthSq() < 1e-12) out.copy(pt);
    return out.normalize();
  }

  function buildRubik(p) {
    const N = Math.max(MIN_N, Math.min(MAX_N, Math.round(p.cubeN)));
    const H = Math.max(MIN_N, Math.min(MAX_N, Math.round(p.cubeH || N)));
    const rng = createRng(p.seed);
    const cube = createCube(N, H);
    const dims = dimsOf(cube);
    const hy = H / N;
    // a silhueta não esmaga mais o adesivo na casca: com silhueta, cada peça
    // é recortada de verdade (carved.js). Aqui fica só o cubo reto.
    const sil = null;
    shared.uShapeKind.value = 0;
    const carved = p.silhouette && p.silhouette !== 'cube' ? makeShell(p, N, H) : null;
    // espessura do adesivo (em cubinhos). Sem vão o adesivo é quase uma folha:
    // com espessura, a lateral (na tinta) aparecia como uma linha preta na
    // quina entre dois lados do cubo.
    const sd = p.gap > 0 ? 0.02 + p.depth * 0.12 : 0.002;
    const body = 1 - Math.min(0.3, p.bodyGap);
    const faceCols = FACE_BASIS.map((_, fi) => hexToLinear(faceColorHex(p, fi)));
    const photoReal = photoOnCube(p) && p.photoMode !== 'shapes';
    const photoFaces = setupPhoto(p, N, H, carved && !carved.ball ? shellBox(carved) : [1, hy, 1]);
    const photoCols = photoFaces ? photoPalette(p.palette).map(hexToLinear) : null;
    const finishes = FACE_BASIS.map((_, fi) => (photoOnCube(p) ? 0 : faceFinish(p, fi)));
    // matriz local de cada adesivo (em unidades de cubinho, no referencial
    // do cubinho). Sem vão, o adesivo passa 0,4% do cubinho SÓ pro lado onde
    // tem outro adesivo da mesma face: encostando exato, o arredondamento das
    // matrizes abria uma fresta de subpixel (o corpo preto aparecia como uma
    // linha fininha); passando também na quina do cubo, a sobra de um lado
    // brigava com o adesivo do outro lado e a aresta saía tracejada.
    const OVER = 0.004;
    const stickerMatrix = (fi, home) => {
      const b = FACE_BASIS[fi];
      const n = new THREE.Vector3(...b.n);
      const u = new THREE.Vector3(...b.u);
      const v = new THREE.Vector3(...b.v);
      _basis.makeBasis(u, v, n);
      const rot = new THREE.Quaternion().setFromRotationMatrix(_basis);
      const center = n.clone().multiplyScalar(body / 2 + sd / 2);
      if (p.gap > 0) {
        const side = body * (1 - p.gap);
        return new THREE.Matrix4().compose(center, rot, new THREE.Vector3(side, side, sd));
      }
      const edgeU = dims[b.u.findIndex((x) => x !== 0)] - 1;
      const edgeV = dims[b.v.findIndex((x) => x !== 0)] - 1;
      const du = home[0] * b.u[0] + home[1] * b.u[1] + home[2] * b.u[2];
      const dv = home[0] * b.v[0] + home[1] * b.v[1] + home[2] * b.v[2];
      // na quina do cubo, o adesivo passa só até o MEIO da espessura do
      // adesivo do outro lado (sd/2): fecha a quina sem deixar o corpo preto à
      // mostra, e a lateral deste adesivo (na tinta) fica escondida dentro do
      // outro. Passando a espessura inteira, essa lateral caía no mesmo plano
      // da face do vizinho e virava um fio escuro na aresta.
      const uP = du < edgeU ? OVER : sd / 2;
      const uM = du > -edgeU ? OVER : sd / 2;
      const vP = dv < edgeV ? OVER : sd / 2;
      const vM = dv > -edgeV ? OVER : sd / 2;
      center.addScaledVector(u, (uP - uM) / 2).addScaledVector(v, (vP - vM) / 2);
      return new THREE.Matrix4().compose(center, rot, new THREE.Vector3(body + uP + uM, body + vP + vM, sd));
    };
    const showCore = p.core !== false;
    // ícones por lado: um número EXATO de adesivos (round(proporção × N²)),
    // escolhidos por um sorteio à parte (não mexe no resto da semente)
    const withIcon = new Set();
    const pickRng = createRng((p.seed || 1) * 7919 + 13);
    FACE_BASIS.forEach((_, fi) => {
      const spots = [];
      cube.cubies.forEach((c, ci) => { if (c.stickers.includes(fi)) spots.push(ci + ':' + fi); });
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(pickRng() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      const n = Math.round(Math.min(1, Math.max(0, p.faces[fi].iconDensity)) * spots.length);
      spots.slice(0, n).forEach((k) => withIcon.add(k));
    });
    const items = cube.cubies
      // vazado: sem os centros de cada lado e sem o miolo (o "void cube")
      .filter((c) => (c.surface ? !(p.voidCube && c.stickers.length === 1) : showCore && !p.voidCube))
      .map((c) => ({
        c,
        lift: 0,
        stickers: c.stickers.map((fi) => ({
          fi,
          local: stickerMatrix(fi, c.home),
          icon: pickIcon(p.faces[fi], rng, withIcon.has(cube.cubies.indexOf(c) + ':' + fi)),
          iconScale: p.faces[fi].iconScale,
          jitter: rng(),
          mixR: rng(),
        })),
      }));
    // com foto, o adesivo é o pedaço da foto: sem o ícone nem a cor do lado
    if (photoReal || photoFaces)
      items.forEach((it) =>
        it.stickers.forEach((st) => {
          st.iconScale = 1;
          st.icon = -1;
          st.photo = WHITE;
          const cell = photoSticker(photoFaces, N, H, it.c.home, st.fi);
          if (!cell) return;
          st.photo = photoCols[cell.bg];
          st.icon = cell.icon;
          st.fg = cell.fg;
        })
      );

    // desmontar: escolhe cubinhos DE FORA pelo mesmo "peso" da fragmentação e
    // empurra pra fora em passos inteiros (1..swapLift cubinhos), no eixo.
    const liftAlgos = { band: 1, random: 1, peel: 1, burst: 1 };
    const peelDir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    const lp = { ...p, algorithm: liftAlgos[p.liftAlgo] ? p.liftAlgo : 'random' };
    const weighted = items.map((it) => {
      if (!it.c.surface) return { w: 0 };
      const h = new THREE.Vector3(...it.c.home).multiplyScalar(0.5);
      return { w: fragmentWeight(lp, h, (it.c.home[1] + H - 1) / Math.max(1, 2 * (H - 1)), peelDir) };
    });
    const chosen = chooseWeighted(weighted, Math.min(p.swapCount, surfaceCount(N, H)), rng);
    items.forEach((it, i) => {
      if (chosen.has(i)) it.lift = 1 + Math.floor(rng() * Math.max(1, Math.round(p.swapLift)));
    });

    const { moves, next } = planMoves(N, p.rubikAlgo, p.scramble, rng, H);
    const unit = 2 / N;
    if (carved) {
      buildCarvedRubik(p, { N, H, hy, cube, dims, items, moves, next, unit, chosen, carved, finishes });
      return;
    }
    // geometria: com silhueta, a casca curva precisa de vértices no meio
    const seg = sil ? 8 : 1;
    const stickerGeo = new THREE.BoxGeometry(1, 1, 1, seg, seg, 1);
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1, sil ? 6 : 1, sil ? 6 : 1, sil ? 6 : 1);
    // matriz de cada peça na posição resolvida (sem afastar): vira aHome
    const homeOf = (c) => new THREE.Matrix4().compose(
      new THREE.Vector3(c.home[0], c.home[1], c.home[2]).multiplyScalar(unit / 2),
      new THREE.Quaternion(),
      new THREE.Vector3(unit, unit, unit)
    );
    const half = [1, hy, 1];
    const tmpN = new THREE.Vector3();
    items.forEach((it) => {
      it.home = homeOf(it.c);
      it.homeT = new THREE.Vector3(it.c.home[0], it.c.home[1], it.c.home[2]).multiplyScalar(unit / 2);
      it.stickers.forEach((st) => {
        st.homeM = new THREE.Matrix4().multiplyMatrices(it.home, st.local);
        // normal pra sombra: a da casca no meio do adesivo (sem silhueta, a do lado)
        const mid = new THREE.Vector3(0, 0, 0.5).applyMatrix4(st.homeM);
        st.nHome = sil ? sculptNormal(sil, half, mid, tmpN.clone()) : new THREE.Vector3(...FACE_BASIS[st.fi].n);
      });
      it.bodyHomeM = new THREE.Matrix4().multiplyMatrices(it.home, new THREE.Matrix4().makeScale(body, body, body));
    });
    const writeHome = (mesh, i, m) => {
      const e = m.elements;
      for (let col = 0; col < 4; col++) mesh.geometry.attributes['aHome' + col].setXYZW(i, e[col * 4], e[col * 4 + 1], e[col * 4 + 2], e[col * 4 + 3]);
    };
    const addHome = (mesh, count) => {
      for (let col = 0; col < 4; col++) mesh.geometry.setAttribute('aHome' + col, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
    };
    const stickerTotal = items.reduce((s, it) => s + it.stickers.length, 0);
    // laterais do adesivo: na tinta quando tem vão (aí a espessura aparece e
    // uma lateral colorida virava fiapo de cor na quina); sem vão o adesivo é
    // uma folha e a quina deixa ver um fio da lateral — na tinta ele virava
    // uma linha escura na aresta, na cor do adesivo some
    tileMesh = makeTileMesh(stickerTotal, p.gap > 0 ? rubikStickerMaterial : rubikTileMaterial, stickerGeo);
    bodyMesh = makeTileMesh(items.length, rubikBodyMaterial, bodyGeo);
    stickerGeo.dispose();
    bodyGeo.dispose();
    addHome(tileMesh, stickerTotal);
    addHome(bodyMesh, items.length);
    {
      let kk = 0;
      items.forEach((it, i) => {
        writeHome(bodyMesh, i, it.bodyHomeM);
        it.stickers.forEach((st) => writeHome(tileMesh, kk++, st.homeM));
      });
    }
    const bd = bodyMesh.geometry.attributes.aData;
    for (let i = 0; i < items.length; i++) bd.setXYZ(i, -1, 1, 1);
    bd.needsUpdate = true;
    const fin = tileMesh.geometry.attributes.aFinish;
    let k = 0;
    items.forEach((it) => it.stickers.forEach((st) => fin.setX(k++, st.fg >= 0 ? -(st.fg + 1) : finishes[st.fi])));
    fin.needsUpdate = true;
    rubik = { N, H, unit, cube, items, moves, next, faceCols, body, poseKey: null, cycles: {} };
    shared.uYMin.value = -hy;
    shared.uYMax.value = hy;
    const maxLift = chosen.size ? Math.max(1, Math.round(p.swapLift)) : 0;
    // enquadramento: a quina do bloco, já esculpida pela silhueta
    const corner = Math.sqrt(2 + hy * hy);
    // (vários pontos da casca: na cápsula/cilindro o mais longe é a borda de cima, não a quina)
    const shell = sil
      ? Math.max(...[[1, hy, 1], [1, hy, 0], [0, hy, 0], [1, 0, 1], [1, 0, 0], [0.7, hy, 0.7]].map(([x, y, z]) => Math.hypot(x, y, z) / Math.max(1, shapeFJS(sil, half, x, y, z))))
      : corner;
    boundRadius = Math.max(shell, sil ? Math.max(1, hy) : 0) * (1 + p.explode) + unit * maxLift;
    poseRubik(p);
    root.add(bodyMesh);
    root.add(tileMesh);
  }

  // cor de um adesivo. Na rampa: pela altura de ONDE O ADESIVO NASCEU
  // (resolvido), com o dither do Gradiente. A cor é do adesivo e viaja com
  // ele, como num cubo de verdade; pela altura de agora, a cor trocava de uma
  // vez no fim de cada giro e a imagem piscava sem parar.
  function stickerColor(p, H, ramp, faceCols, c, st, out) {
    if (st.photo) return out.copy(st.photo);
    if (p.stickerMode !== 'ramp') return out.copy(faceCols[st.fi]);
    const yN = c.home[1] / Math.max(1, 2 * (H - 1)) + 0.5;
    let tt = Math.min(1, Math.max(0, (1 - yN - (p.gradPos - p.gradWidth / 2)) / Math.max(0.02, p.gradWidth)));
    tt += (st.jitter - 0.5) * p.dither;
    if (st.mixR < p.mix) tt = st.jitter;
    tt = Math.min(1, Math.max(0, p.invert ? 1 - tt : tt));
    const n = ramp.length;
    tt = Math.min(Math.floor(tt * n), n - 1) / Math.max(1, n - 1);
    return rampColorJS(tt, ramp, out);
  }

  // casca de fora de cada silhueta, no tamanho do bloco (2 de largura, 2·H/N
  // de altura). Cresce até o miolo caber (num 6×6 a esfera fica maior que o
  // cubo e os lados ganham uma parte reta, como nos cubos grandes de verdade)
  function makeShell(p, N, H) {
    const hy = H / N;
    const core = [Math.max(0, 1 - 2 / N), hy * Math.max(0, 1 - 2 / H), Math.max(0, 1 - 2 / N)];
    switch (p.silhouette) {
      case 'ball':
        return { ball: true };
      case 'round':
        return { kind: SHELL.pillow, a: [3.2, 0, 0], b: [1.13, hy + 0.13, 1.13] };
      case 'sphere':
        return fitShell({ kind: SHELL.ellipsoid, a: [1, hy, 1] }, core);
      case 'cylinder':
        return fitShell({ kind: SHELL.cylinder, a: [1, hy, 0] }, core);
      case 'capsule':
        return fitShell({ kind: SHELL.capsule, a: [1, Math.max(0.3, hy - 0.55), 0] }, core);
      default:
        return null;
    }
  }

  function setFaceFrames(frames) {
    frames.forEach((fr, i) => {
      CU.uFaceN.value[i].set(...fr.n);
      CU.uFaceU.value[i].set(...fr.u);
      CU.uFaceV.value[i].set(...fr.v);
    });
  }
  function setShellUniforms(sh, norm) {
    CU.uShell.value = sh && !sh.ball ? sh.kind : 0;
    if (sh && !sh.ball) CU.uShellA.value.set(sh.a[0], sh.a[1], sh.a[2] || 0, 0);
    CU.uShellB.value.set(...(sh && sh.kind === SHELL.pillow ? sh.b : norm));
  }
  function carvedCommon(p) {
    CU.uGap.value = p.gap || 0;
    CU.uSeam.value = 0;
    CU.uLight.value = p.light;
    CU.uOrtho.value = false;
  }

  // cubo em camadas com silhueta: mesma mecânica (rubik.js), cada cubinho
  // recortado pelos planos das camadas e pela casca. Os lados de fora não
  // têm plano: a peça vai até a casca (por isso a almofada estufa).
  function buildCarvedRubik(p, ctx) {
    const { N, H, hy, cube, dims, items, moves, next, unit, chosen, carved, finishes } = ctx;
    const shell = carved.ball ? null : carved;
    const sb = shell ? shellBox(shell) : null;
    const faceCols = FACE_BASIS.map((_, fi) => hexToLinear(faceColorHex(p, fi)));
    const ramp = p.palette.ramp.map(hexToLinear);
    const AX = (a, s) => [0, 1, 2].map((i) => (i === a ? s : 0));
    const pieces = items.map((it) => {
      const c = it.c;
      const ctr = c.home.map((v) => (v * unit) / 2);
      const lo = ctr.map((v) => v - unit / 2);
      const hi = ctr.map((v) => v + unit / 2);
      const planes = [];
      for (let a = 0; a < 3; a++) {
        const atMax = c.home[a] === dims[a] - 1;
        const atMin = c.home[a] === -(dims[a] - 1);
        if (atMax && shell) hi[a] = sb[a];
        else planes.push({ n: AX(a, 1), d: hi[a], face: -1 });
        if (atMin && shell) lo[a] = -sb[a];
        else planes.push({ n: AX(a, -1), d: -lo[a], face: -1 });
        if (sb) {
          lo[a] = Math.max(lo[a], -sb[a]);
          hi[a] = Math.min(hi[a], sb[a]);
        }
      }
      const stickers = it.stickers.map((st) => ({
        fi: st.fi,
        icon: st.icon,
        iconScale: st.iconScale,
        finish: st.fg >= 0 ? -(st.fg + 1) : finishes[st.fi],
        color: stickerColor(p, H, ramp, faceCols, c, st, new THREE.Color()),
      }));
      return {
        box: [...lo.map((v, a) => (v + hi[a]) / 2), ...lo.map((v, a) => ((hi[a] - v) / 2) * 1.002)],
        planes: carved.ball ? [] : planes,
        ball: carved.ball ? (unit / 2) * 0.985 : 0,
        useShell: !!shell,
        uv: [...ctr, unit],
        stickers,
      };
    });
    carvedCommon(p);
    setFaceFrames(FACE_BASIS);
    setShellUniforms(shell, [1, hy, 1]);
    carvedMesh = createCarvedMesh(pieces, carvedMaterial);
    root.add(carvedMesh);
    items.forEach((it) => {
      it.homeT = new THREE.Vector3(...it.c.home).multiplyScalar(unit / 2);
    });
    rubik = { N, H, unit, cube, items, moves, next, faceCols, carved: carvedMesh, poseKey: null, cycles: {} };
    shared.uYMin.value = -hy;
    shared.uYMax.value = hy;
    const maxLift = chosen.size ? Math.max(1, Math.round(p.swapLift)) : 0;
    const R = shell ? shellRadius(shell) : Math.sqrt(2 + hy * hy);
    boundRadius = R * (1 + p.explode) + unit * maxLift;
    poseRubik(p);
  }

  // ---- Skewb e Pyraminx (puzzles.js) ----
  // tetraedro: lado i = o oposto ao vértice i
  const TETRA_FRAMES = TETRA_V.map((v, i) => {
    const n = new THREE.Vector3(...v).multiplyScalar(-1).normalize();
    const o = [0, 1, 2, 3].filter((k) => k !== i);
    const u = new THREE.Vector3(...TETRA_V[o[0]]).sub(new THREE.Vector3(...TETRA_V[o[1]])).normalize();
    const w = new THREE.Vector3().crossVectors(n, u);
    return { n: n.toArray(), u: u.toArray(), v: w.toArray() };
  });
  function tetraColorHex(p, fi) {
    const f = p.faces[fi];
    const cols = p.palette.colors;
    if (f.color === 'ink') return p.palette.ink;
    if (f.color === 'bg') return p.palette.bg;
    if (typeof f.color === 'number' && cols[f.color % cols.length]) return cols[f.color % cols.length];
    return cols[fi % cols.length];
  }
  function buildPuzzle(p) {
    const pz = p.puzzle === 'skewb' ? createSkewb() : createPyraminx();
    const tetra = pz.kind === 'pyraminx';
    const rng = createRng(p.seed);
    let shell = null;
    if (!tetra && p.silhouette === 'sphere') shell = { kind: SHELL.ellipsoid, a: [1, 1, 1] };
    if (!tetra && p.silhouette === 'round') shell = { kind: SHELL.pillow, a: [3.2, 0, 0], b: [1.13, 1.13, 1.13] };
    const nCols = p.palette.colors.length;
    // um ícone por adesivo, no meio da peça (o centro de massa da peça cai
    // no meio do adesivo em cada lado dela). Quantos levam ícone: a mesma
    // proporção do lado
    const size = (pc) => (tetra ? (pc.kind === 'tip' ? 1.1 : 1.9) : pc.kind === 'center' ? 2.1 : 1.6);
    const pieces = pz.pieces.map((pc) => ({
      box: shell ? [0, 0, 0, ...shellBox(shell).map((v) => v * 1.002)] : [0, 0, 0, 1.002, 1.002, 1.002],
      planes: shell ? pc.planes.filter((pl) => pl.face < 0) : pc.planes,
      ball: 0,
      useShell: !!shell,
      uv: [...pc.home, size(pc)],
      stickers: pc.stickers.map((fi) => ({
        fi,
        icon: 'none', // adesivo liso, como os de verdade: ícone em peça pequena vira borrão preto
        iconScale: p.faces[fi].iconScale,
        finish: tetra ? (fi >= nCols ? FINISHES.indexOf('dots') : 0) : faceFinish(p, fi),
        color: hexToLinear(tetra ? tetraColorHex(p, fi) : faceColorHex(p, fi)),
      })),
    }));
    carvedCommon(p);
    // fio entre as peças, como o plástico preto dos de verdade
    CU.uSeam.value = Math.max(0.022, (p.gap || 0) * 0.4);
    setFaceFrames(tetra ? [...TETRA_FRAMES, ...FACE_BASIS.slice(4)] : FACE_BASIS);
    setShellUniforms(shell, [1, 1, 1]);
    carvedMesh = createCarvedMesh(pieces, carvedMaterial);
    root.add(carvedMesh);
    const { moves, next } = planTurns(pz, p.scramble, rng);
    // a pirâmide fica de pé, apoiada num lado (o vértice 0 pra cima)
    const fix = tetra ? new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(0, 1, 0))) : null;
    puzzle = { pz, moves, next, key: null, cycles: {}, fix };
    shared.uYMin.value = -1;
    shared.uYMax.value = 1;
    boundRadius = (shell ? shellRadius(shell) : Math.sqrt(3)) * (1 + p.explode * 0.8);
    posePuzzle(p);
  }

  function posePuzzle(p, seq = null, done = null, partial = null, turning = null, key = 'static') {
    const P = puzzle;
    if (!P) return;
    const list = seq || P.moves;
    const nDone = done ?? list.length;
    const nextMv = turning || (seq ? list[nDone] : P.next);
    const frac = partial ?? p.turnPartial;
    if (P.key !== key + ':' + nDone) {
      resetPuzzle(P.pz);
      applyTurns(P.pz, list, nDone);
      P.key = key + ':' + nDone;
    }
    const ax = nextMv ? new THREE.Vector3(...P.pz.axes[nextMv.axis]).normalize() : null;
    const turnQ = nextMv && frac > 0 ? new THREE.Quaternion().setFromAxisAngle(ax, (nextMv.turns * 2 * Math.PI * frac) / 3) : null;
    _s.setScalar(1);
    P.pz.pieces.forEach((pc, i) => {
      const R = pc.rot;
      _rotM.set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
      _q.setFromRotationMatrix(_rotM);
      _p.set(...pc.pos).multiplyScalar(p.explode * 0.8);
      if (turnQ && inTurn(P.pz, pc, nextMv)) {
        _p.applyQuaternion(turnQ);
        _q.premultiply(turnQ);
      }
      if (p.push) {
        // sem afastar, a posição é 0: o empurrão vai na direção do meio da peça
        _pushDir.set(...pc.pos).normalize();
        _pushAt.copy(_pushDir).multiplyScalar(0.8).add(_p);
        pushPiece(i, _p, p, _pushDir, _pushAt);
      }
      if (cheerT0) cheerPiece(_p, 0.6, pc.pos);
      _mw.compose(_p, _q, _s);
      if (P.fix) _mw.premultiply(P.fix);
      carvedMesh.setMatrixAt(i, _mw);
    });
    carvedMesh.instanceMatrix.needsUpdate = true;
  }

  // ---- figuras impossíveis, de cubinhos (geometria em impossible.js) ----
  function buildImpossible(p) {
    const kind = IMPOSSIBLE_KINDS.includes(p.impVariant) ? p.impVariant : 'triangle';
    const fig = impossibleFigure(kind, p.impSize || 5);
    const ax = screenAxes(fig.view);
    impView = new THREE.Vector3(...ax.d);
    const right = new THREE.Vector3(...ax.right);
    const up = new THREE.Vector3(...ax.up);
    // o maior lado da figura NA TELA mede sempre o mesmo
    const span = [right, up].map((v) => {
      const q = fig.cells.map((c) => v.x * c.p[0] + v.y * c.p[1] + v.z * c.p[2]);
      return [Math.min(...q), Math.max(...q)];
    });
    const u = 2 / (Math.max(...span.map(([a, b]) => b - a)) / 1.3 + 1);
    const k = u * (1 + p.explode);
    const rng = createRng(p.seed);
    const faceCols = FACE_BASIS.map((_, fi) => hexToLinear(faceColorHex(p, fi)));
    // só os 3 lados virados pra quem olha (de +x, +y, +z) aparecem
    const FACES = [0, 2, 4];
    const pieces = fig.cells.map((cell) => {
      const ctr = cell.p.map((v) => v * k);
      const planes = [];
      for (let a = 0; a < 3; a++) {
        planes.push({ n: [0, 1, 2].map((i) => (i === a ? 1 : 0)), d: ctr[a] + u / 2, face: a * 2 });
        planes.push({ n: [0, 1, 2].map((i) => (i === a ? -1 : 0)), d: -(ctr[a] - u / 2), face: a * 2 + 1 });
      }
      return {
        box: [...ctr, (u / 2) * 1.002, (u / 2) * 1.002, (u / 2) * 1.002],
        planes,
        ball: 0,
        useShell: false,
        uv: [...ctr, u],
        stickers: FACES.map((fi) => ({ fi, icon: pickIcon(p.faces[fi], rng), iconScale: p.faces[fi].iconScale, finish: faceFinish(p, fi), color: faceCols[fi] })),
      };
    });
    carvedCommon(p);
    setFaceFrames(FACE_BASIS);
    setShellUniforms(null, [1, 1, 1]);
    // a figura inteira uma vez e, pra cada região, uma cópia com as peças de lá
    const all = pieces.concat(...fig.spots.map((_, s) => pieces.map((pc) => ({ ...pc, spot: s + 1 }))));
    carvedMesh = createCarvedMesh(all, carvedMaterial);
    root.add(carvedMesh);
    CU.uSpotX.value.copy(right);
    CU.uSpotY.value.copy(up);
    const spots = fig.spots.map((s, i) => {
      const at = new THREE.Vector3(...s.at).multiplyScalar(k);
      CU.uSpot.value[i].set(at.dot(right), at.dot(up), s.r * k);
      return CU.uSpot.value[i];
    });
    imp = { fig, k, u, spots, right, up, count: pieces.length };
    // enquadra e gira em volta do meio do desenho na tela, não do meio do
    // bloco 3D (no triângulo os dois são bem diferentes: girava torto)
    const [cx, cy] = span.map(([a, b]) => ((a + b) / 2) * k);
    impCenter = right.clone().multiplyScalar(cx).addScaledVector(up, cy);
    boundRadius = Math.max(...fig.cells.map((c) => {
      const v = new THREE.Vector3(...c.p).multiplyScalar(k);
      return Math.hypot(v.dot(right) - cx, v.dot(up) - cy);
    })) + u;
    poseImpossible(p);
  }

  const impWalks = (p) => !!(imp && imp.fig.loops.length && p && p.impWalk && p.motion !== false);
  const IMP_PACE = 1.1; // casas por segundo
  // peças andando: a peça i está na casa (i + passo); da última casa ela segue
  // até "primeira + drift", que na tela é o mesmo lugar, e vira a primeira
  const _far = new THREE.Matrix4().makeTranslation(1e4, 1e4, 1e4);
  function poseImpossible(p) {
    if (!imp || !carvedMesh) return;
    const { fig, k, u, spots, right, up, count } = imp;
    const walking = impWalks(p);
    // aos pulinhos: parada inteira na casa (a ilusão fica perfeita) e um
    // deslize rápido pra próxima; deslizando todas juntas, os cantos ficam
    // meio vazios, então quanto menos tempo nisso, melhor
    const tt = walking ? time * IMP_PACE : 0;
    const fr = tt - Math.floor(tt);
    const sl = Math.min(1, Math.max(0, (fr - 0.72) / 0.28));
    const step = Math.floor(tt) + sl * sl * (3 - 2 * sl);
    // fora do ângulo certo as regiões não valem: aparece a figura como ela é
    CU.uSpotN.value = impTilt(p) > 1e-3 ? 0 : spots.length;
    fig.cells.forEach((c, i) => {
      const loop = fig.loops[c.loop];
      let at = c.p;
      let s = c.i;
      let gone = false;
      if (loop && walking) {
        const L = loop.path.length;
        s = (((c.i + step) % L) + L) % L;
        at = loopAt(loop, s).map((v, a) => v + c.o[a]);
        // um vão por lado, pra dar pra ver a volta mesmo com todas as peças
        // iguais (o vão é que anda). A escada anda inteira, como a rolante
        gone = fig.cells.length === loop.path.length * fig.loops.length && c.i % impGap(L) === 0;
      }
      const put = (row, q) => carvedMesh.setMatrixAt(row, q ? _mw.makeTranslation((q[0] - c.p[0]) * k, (q[1] - c.p[1]) * k, (q[2] - c.p[2]) * k) : _far);
      put(i, gone ? null : at);
      const sx = (at[0] * right.x + at[1] * right.y + at[2] * right.z) * k;
      const sy = (at[0] * up.x + at[1] * up.y + at[2] * up.z) * k;
      spots.forEach((q, j) => {
        // longe da região a cópia não aparece: nem desenha
        const near = CU.uSpotN.value && !gone && Math.hypot(sx - q.x, sy - q.y) < q.z + u;
        const sh = near && spotShift(fig, fig.spots[j], c, s);
        put(count * (j + 1) + i, near ? (sh ? at.map((v, a) => v + sh[a]) : at) : null);
      });
    });
    carvedMesh.instanceMatrix.needsUpdate = true;
  }
  // de quantas em quantas peças fica um vão: divide a volta em partes iguais
  function impGap(L) {
    for (let d = Math.max(3, Math.round(L / 3)); d < L; d++) if (L % d === 0) return d;
    return L;
  }

  // estado do cubo depois de `done` giros de `seq` (cacheado: na animação o
  // mesmo estado vale por vários quadros, só a fração do giro muda)
  function settle(seq, done, key) {
    const r = rubik;
    if (r.poseKey === key) return;
    resetCube(r.cube);
    applyMoves(r.cube, seq, done);
    r.poseKey = key;
  }

  // escreve as matrizes/cores das instâncias: `seq` aplicado até `done` e
  // `partial` (0..1) do giro seguinte (`turning`).
  function poseRubik(p, seq = null, done = null, partial = null, turning = null, key = 'static') {
    const r = rubik;
    if (!r) return;
    const list = seq || r.moves;
    const nDone = done ?? list.length;
    const nextMv = turning || (seq ? list[nDone] : r.next);
    const frac = partial ?? p.turnPartial;
    settle(list, nDone, `${key}:${nDone}`);
    const turnQ = nextMv && frac > 0 ? new THREE.Quaternion().setFromAxisAngle(AXES[nextMv.axis], (nextMv.turns * Math.PI * frac) / 2) : null;

    const spacing = (r.unit * (1 + p.explode)) / 2; // pos é "dobrada"
    const data = r.carved ? null : tileMesh.geometry.attributes.aData;
    const ramp = p.palette.ramp.map(hexToLinear);
    let k = 0;
    r.items.forEach((it, ci) => {
      const c = it.c;
      _p.set(c.pos[0], c.pos[1], c.pos[2]).multiplyScalar(spacing);
      const R = c.rot;
      _rotM.set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
      _q.setFromRotationMatrix(_rotM);
      if (it.lift) {
        // eixo dominante da posição atual = pra "fora" daquele lado
        const a = c.pos.map(Math.abs);
        const ax = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2;
        _p.addScaledVector(AXES[ax], (Math.sign(c.pos[ax]) || 1) * it.lift * r.unit);
      }
      if (turnQ && layerIn(r.cube, c.pos, nextMv.axis) === nextMv.layer) {
        _p.applyQuaternion(turnQ);
        _q.premultiply(turnQ);
      }
      if (p.push) pushPiece(ci, _p, p);
      if (cheerT0) cheerPiece(_p, r.unit);
      // a peça é desenhada na posição resolvida (aHome, onde a silhueta é
      // esculpida) e esta matriz leva de lá até onde ela está agora:
      // T(agora) · R · T(−resolvida)
      _s.setScalar(1);
      _mw.compose(_p, _q, _s).multiply(_basis.makeTranslation(-it.homeT.x, -it.homeT.y, -it.homeT.z));
      if (r.carved) {
        r.carved.setMatrixAt(ci, _mw);
        return;
      }
      bodyMesh.setMatrixAt(ci, _mw);
      bodyMesh.setColorAt(ci, _c.set(p.palette.ink));
      it.stickers.forEach((st) => {
        tileMesh.setMatrixAt(k, _mw);
        _n.copy(st.nHome).applyQuaternion(_q);
        stickerColor(p, r.H, ramp, r.faceCols, c, st, _c);
        const sh = shadeFor(_n, p.light);
        _c.multiplyScalar(sh);
        tileMesh.setColorAt(k, _c);
        data.setXYZ(k, st.icon, st.fg >= 0 ? -sh : 0, st.iconScale);
        k++;
      });
    });
    if (r.carved) {
      r.carved.instanceMatrix.needsUpdate = true;
      return;
    }
    tileMesh.instanceMatrix.needsUpdate = true;
    tileMesh.instanceColor.needsUpdate = true;
    bodyMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.instanceColor.needsUpdate = true;
    data.needsUpdate = true;
  }

  // empurrar com o mouse: a peça perto do mouse vai pra fora (do meio do objeto)
  const _pushDir = new THREE.Vector3();
  const _pushAt = new THREE.Vector3();
  const _pushTmp = new THREE.Vector3();
  function pushPiece(key, pos, p, dir = null, at = null) {
    const d = dir || _pushDir.copy(pos).normalize();
    if (!dir && pos.lengthSq() < 1e-8) return;
    _pushTmp.copy(at || pos);
    const before = _pushTmp.clone();
    push.apply(key, _pushTmp, d, root.matrixWorld, impView ? ortho : camera, 0.55 * (p.pushAmount ?? 1));
    pos.add(_pushTmp.sub(before));
  }

  // animação sem fim: resolvido → embaralha → pausa → resolve (um pouco
  // mais rápido, como quem resolve) → pausa → embaralha DE NOVO, com outra
  // sequência a cada volta. Cada giro é um giro de verdade (de camada, de
  // canto), então o que aparece sempre dá pra resolver.
  const ease = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
  const HOLD_A = 1.2;
  const HOLD_B = 0.9;
  const SOLVE_K = 1.6;
  function playLoop(p, t, plan, pose, inv) {
    const tps = Math.max(0.05, p.turnSpeed);
    const M = Math.max(1, plan(0).length);
    const holdA = HOLD_A;
    const holdB = HOLD_B;
    const solveK = SOLVE_K;
    const total = holdA + M + holdB + M / solveK;
    const sTime = t * tps;
    const n = Math.floor(sTime / total);
    let l = sTime - n * total;
    // gravando uma volta: a volta que emenda repete os mesmos giros
    if (recLoop && recLoop.cycle == null) recLoop.cycle = n;
    const c = recLoop ? recLoop.cycle : n;
    const fwd = plan(c);
    const key = 'anim' + c;
    if (l < holdA) return pose(p, fwd, 0, 0, null, key);
    l -= holdA;
    if (l < M) {
      const i = Math.floor(l);
      return pose(p, fwd, i, ease(l - i), fwd[i], key);
    }
    l -= M;
    if (l < holdB) return pose(p, fwd, M, 0, null, key);
    l = (l - holdB) * solveK;
    const back = inv(fwd);
    const i = Math.min(M - 1, Math.floor(l));
    return pose(p, fwd.concat(back), M + i, ease(Math.min(1, l - i)), back[i], key);
  }
  function animateRubik(p, t) {
    const r = rubik;
    const plan = (c) => {
      if (!r.cycles[c]) {
        const mv = c === 0 ? r.moves : planMoves(r.N, p.rubikAlgo, p.scramble, createRng((p.seed || 1) * 7919 + c * 104729), r.H).moves;
        r.cycles[c] = mv.length ? mv : [r.next];
      }
      return r.cycles[c];
    };
    playLoop(p, t, plan, poseRubik, invertMoves);
  }
  function animatePuzzle(p, t) {
    const P = puzzle;
    const plan = (c) => {
      if (!P.cycles[c]) {
        const mv = c === 0 ? P.moves : planTurns(P.pz, p.scramble, createRng((p.seed || 1) * 7919 + c * 104729)).moves;
        P.cycles[c] = mv.length ? mv : [P.next];
      }
      return P.cycles[c];
    };
    playLoop(p, t, plan, posePuzzle, invertTurns);
  }

  // ---- malha (pronta ou .obj) ----
  function buildMesh(p) {
    const key = p.shape === 'obj' ? `obj:${p.modelUp}` : p.shape;
    if (p.shape === 'obj' && rawModel && rawModelUp !== p.modelUp) {
      if (objGeometry && objGeometry !== currentGeometry) objGeometry.dispose();
      objGeometry = prepareModel(rawModel, p.modelUp);
      rawModelUp = p.modelUp;
      currentGeometryKey = null;
    }
    if (currentGeometryKey !== key || (p.shape === 'obj' && currentGeometry !== objGeometry)) {
      if (currentGeometry && currentGeometry !== objGeometry) currentGeometry.dispose();
      currentGeometry = p.shape === 'obj' ? objGeometry : builtinGeometry(key);
      currentGeometryKey = key;
      surfaceSamples = currentGeometry ? sampleSurface(currentGeometry, 6000) : null;
    }
    if (!currentGeometry) return;
    baseMesh = new THREE.Mesh(currentGeometry, meshMaterial);
    root.add(baseMesh);
    const bb = currentGeometry.boundingBox;
    shared.uYMin.value = bb.min.y;
    shared.uYMax.value = bb.max.y;
    boundRadius = currentGeometry.boundingSphere.radius;

    const rng = createRng(p.seed);
    const ramp = p.palette.ramp.map(hexToLinear);
    const span = bb.max.y - bb.min.y || 1;
    const peelDir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
    const cand = surfaceSamples.map((sm) => {
      const yN = (sm.p.y - bb.min.y) / span;
      return { sm, yN, w: fragmentWeight(p, sm.p, yN, peelDir) };
    });
    const chosen = p.algorithm === 'wave' ? new Set() : chooseWeighted(cand, p.swapCount, rng);
    const list = [...chosen].map((i) => cand[i]);
    const count = list.length * (p.holes ? 2 : 1);
    if (!count) return;
    tileMesh = makeTileMesh(count);
    const data = tileMesh.geometry.attributes.aData;
    const cellSize = 1 / p.meshDensity;
    const face = p.faces[0];
    let k = 0;
    const shadeN = new THREE.Vector3();
    list.forEach((c) => {
      const { u, v } = basisFromNormal(c.sm.n);
      _basis.makeBasis(u, v, c.sm.n);
      const rot = new THREE.Quaternion().setFromRotationMatrix(_basis);
      const scale = new THREE.Vector3(cellSize * (1 - p.gap), cellSize * (1 - p.gap), Math.max(0.004, p.depth * cellSize));
      const t = cellT(p, c.yN, rng);
      const icon = pickIcon(face, rng);
      if (p.holes) {
        _m.compose(c.sm.p.clone().addScaledVector(c.sm.n, 0.002), rot, new THREE.Vector3(scale.x, scale.y, 0.002));
        tileMesh.setMatrixAt(k, _m);
        tileMesh.setColorAt(k, _c.set(p.palette.ink));
        data.setXYZ(k, -1, 1, 1);
        k++;
      }
      const dir = p.algorithm === 'burst' ? c.sm.p.clone().normalize() : c.sm.n.clone();
      const jit = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(p.jitter * p.swapLift);
      const offset = dir.multiplyScalar(p.swapLift * (0.25 + 0.75 * rng())).add(jit);
      const axis = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize();
      const angle = ((p.swapSpin * Math.PI) / 180) * (rng() * 2 - 1);
      const mv = { index: k, pos: c.sm.p.clone().addScaledVector(c.sm.n, scale.z / 2), offset, axis, angle, rot, scale, phase: rng() * Math.PI * 2 };
      moved.push(mv);
      setMovedMatrix(mv, 1);
      _q.setFromAxisAngle(axis, angle);
      shadeN.copy(c.sm.n).applyQuaternion(_q);
      rampColorJS(t, ramp, _c).multiplyScalar(shadeFor(shadeN, p.light));
      tileMesh.setColorAt(k, _c);
      data.setXYZ(k, icon, 0, face.iconScale);
      k++;
    });
    tileMesh.instanceMatrix.needsUpdate = true;
    tileMesh.instanceColor.needsUpdate = true;
    data.needsUpdate = true;
    root.add(tileMesh);
  }

  function applyUniforms(p) {
    shared.uTwist.value = p.shape === 'rubik' ? 0 : (p.twist * Math.PI) / 180;
    if (p.shape !== 'rubik') shared.uShapeKind.value = 0;
    shared.uInk.value.set(p.palette.ink);
    shared.uLineW.value = p.showLines ? p.lineWeight : 0;
    shared.uIconStrength.value = photoOnCube(p) ? 1 : p.iconStrength;
    shared.uFinishCells.value = Math.max(1, p.finishCells ?? 4);
    const ramp = p.palette.ramp.slice(0, MAX_RAMP);
    const rampForShader = p.invert ? [...ramp].reverse() : ramp;
    rampForShader.forEach((hex, i) => meshUniforms.uRamp.value[i].set(hex));
    meshUniforms.uRampN.value = rampForShader.length;
    meshUniforms.uGradPos.value = p.gradPos;
    meshUniforms.uGradWidth.value = p.gradWidth;
    meshUniforms.uDither.value = p.dither;
    meshUniforms.uBlocks.value = p.blocks ? 1 : 0;
    meshUniforms.uMix.value = p.mix;
    meshUniforms.uDensity.value = p.meshDensity;
    meshUniforms.uLight.value = p.light;
    meshUniforms.uSeed.value = (p.seed % 1000) / 1000;
    const face = p.faces[0];
    const none = !face.icon || face.icon === 'none';
    meshUniforms.uIconMode.value = none ? -2 : face.icon === 'random' ? -1 : iconIndex(face.icon, face.iconOrient === 'random' ? 'tl' : face.iconOrient);
    meshUniforms.uIconOrient.value = face.iconOrient === 'random' ? -1 : ORIENTS.indexOf(face.iconOrient);
    meshUniforms.uIconDensity.value = none ? 0 : face.iconDensity;
    meshUniforms.uIconScale.value = face.iconScale;
  }

  function rebuild() {
    clearScene();
    applyUniforms(params);
    rebuildInner();
    if (params.spring && (rubik || puzzle)) boundRadius *= 1 + (params.springAmount ?? 0.5) * 0.75;
  }
  function rebuildInner() {
    if (params.shape === 'rubik') {
      if (params.puzzle === 'skewb' || params.puzzle === 'pyramid') buildPuzzle(params);
      else if (params.puzzle === 'impossible') buildImpossible(params);
      else if (params.puzzle === 'mosaic') {
        wallStale = false;
        if (params.mosaicPic === 'photo' && params.photoMode !== 'shapes') usePhotoTexture([sourceFor(params)]);
        mosaic = buildWall(params, {
          ratio: size.w / size.h,
          photo: shared.uPhoto,
          atlas: { uAtlas: shared.uAtlas, uAtlasN: shared.uAtlasN, uAtlasPad: shared.uAtlasPad },
        });
        root.add(mosaic.mesh);
        boundRadius = mosaic.boundRadius;
        mosaic.pose(time, params);
      } else {
        buildRubik(params);
        if (params.fractal && rubik && !rubik.carved && !photoOnCube(params)) attachFractal(params);
      }
    }
    else if (params.shape === 'grow') {
      const keys = params.growShape === 'random' ? iconPool : [params.growShape];
      grow = buildGrow(params, {
        icons: keys.flatMap((k) => ORIENTS.map((o) => iconIndex(k, o))),
        iconGlsl: ICON_GLSL, lightDir: LIGHT_DIR, limit: params.growLimit,
        atlas: { uAtlas: shared.uAtlas, uAtlasN: shared.uAtlasN, uAtlasPad: shared.uAtlasPad },
      });
      root.add(grow.mesh);
      boundRadius = grow.boundRadius;
      grow.pose(time, params, params.motion === false);
    }
    else if (isInk(params)) {
      const keys = (k) => (k === 'random' ? iconPool : [k]).flatMap((x) => ORIENTS.map((o) => iconIndex(x, o)));
      const atlasOf = { uAtlas: shared.uAtlas, uAtlasN: shared.uAtlasN, uAtlasPad: shared.uAtlasPad };
      const few = params.inkLight;
      if (params.shape === 'marks') grow = buildMarks(params, { atlas: atlasOf, icons: keys(params.markDraw === 'icon' ? params.markShape : 'random'), ratio: size.ratio, limit: few ? 16000 : 60000 });
      else if (params.shape === 'hatch') grow = buildHatch(params, { ratio: size.ratio });
      else if (params.shape === 'figures') grow = buildFigures(params, { atlas: atlasOf, icons: keys(params.figMarks === 'icon' ? params.figShape : 'random'), limit: few ? 4200 : 16000, cloud: scanOwn ? scanSrc?.cloud : null });
      else grow = buildPipes(params, { lightDir: LIGHT_DIR, ratio: size.ratio, limit: few ? 20 : 34 });
      wallStale = false;
      root.add(grow.mesh);
      boundRadius = grow.boundRadius;
      grow.pose(time, params, params.motion === false);
    }
    else if (params.shape === 'scan') {
      scanSrc ||= prepareScan(sampleRoom());
      const keys = params.scanShape === 'random' ? iconPool : [params.scanShape];
      const icons = params.scanShape === 'none' ? [-1] : keys.flatMap((k) => ORIENTS.map((o) => iconIndex(k, o)));
      scan = buildScan(scanSrc, params, { icons, lightDir: LIGHT_DIR, atlas: { uAtlas: shared.uAtlas, uAtlasN: shared.uAtlasN, uAtlasPad: shared.uAtlasPad } });
      root.add(scan.mesh);
      boundRadius = scan.boundRadius;
      scan.pose(time, params, params.motion === false);
    }
    else if (params.shape === 'cube' || params.shape === 'tower') buildCube(params);
    else buildMesh(params);
  }

  // cubo dentro de cubo: cada peça de fora vira um cubinho girando
  function attachFractal(p) {
    const r = rubik;
    const items = r.items.map((it, i) => ({ it, i })).filter(({ it }) => it.c.surface);
    const ramp = p.palette.ramp.map(hexToLinear);
    fractal = buildFractal({
      count: items.length,
      n: p.fractalN === 3 ? 3 : 2,
      ink: p.palette.ink,
      light: p.light,
      parent: (k, out) => {
        const { it, i } = items[k];
        bodyMesh.getMatrixAt(i, out);
        return out.multiply(it.bodyHomeM);
      },
      colorOf: (k) => {
        const { it } = items[k];
        const faces = new Array(6).fill(null);
        it.stickers.forEach((st) => (faces[st.fi] = stickerColor(p, r.H, ramp, r.faceCols, it.c, st, new THREE.Color())));
        return faces;
      },
    });
    bodyMesh.visible = false;
    tileMesh.visible = false;
    fractal.meshes.forEach((m) => root.add(m));
    fractal.pose(time, p.turnSpeed, false);
  }

  // ---- câmera ----
  // câmera que anda sozinha, numa volta de 8 s (o vídeo emenda)
  function camPose(p) {
    const ph = (time * Math.PI * 2) / 8;
    let fov = p.fov;
    let az = p.az;
    let el = p.el;
    let roll = p.roll;
    const m = p.motion === false ? 'none' : p.camMove;
    if (grow?.touring(p)) {
      const c = grow.camera(time, p);
      return { fov: Math.max(4, Math.min(110, p.fov * c.lens)), az: c.az + peek.az, el: Math.max(-89.8, Math.min(89.8, c.el + peek.el)), roll, zoom: c.zoom, tx: c.tx, ty: c.ty };
    }
    // vertigem: a lente abre e fecha e a câmera anda junto (o objeto fica do
    // mesmo tamanho, o espaço em volta estica)
    if (m === 'vertigo') fov = Math.max(8, Math.min(100, p.fov * Math.exp(Math.sin(ph) * 1.15)));
    else if (m === 'orbit') {
      az += 32 * Math.sin(ph);
      el += 16 * Math.sin(ph * 2);
    } else if (m === 'roll') roll += (time / 8) * 360;
    else if (m === 'dive') el = p.el + 55 * Math.sin(ph);
    return { fov, az, el, roll };
  }
  function placeCamera(w, h) {
    const p = params;
    const cp = camPose(p);
    camera.fov = cp.fov;
    camera.aspect = w / h;
    const top = cp.zoom ? 89.8 : 89;
    const el = (Math.max(-top, Math.min(top, cp.el)) * Math.PI) / 180;
    const az = (cp.az * Math.PI) / 180;
    const half = (cp.fov * Math.PI) / 360;
    const fit = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
    // parede cheia: a frente dela encosta nas quatro bordas do quadro
    let dist = mosaic && mosaic.fill ? (mosaic.area[0] * 0.998) / (Math.tan(half) * camera.aspect) / p.zoom + mosaic.s / 2 : (boundRadius * 1.08) / Math.sin(fit) / p.zoom;
    if (grow) {
      // alta e estreita: enquadra pela altura e pela largura, não pela bola em volta
      const [gh, gw] = grow.fit.map((v) => v + (grow.flat || grow.deep ? 0 : 0.05));
      const tall = gh * Math.cos(el) + gw * Math.abs(Math.sin(el));
      // placa de frente: encosta nas bordas. Os outros têm corpo, e a câmera recua ele
      const body = grow.flat ? 0 : grow.deep ?? gw * 0.6;
      dist = (body + (Math.max(tall, gw / camera.aspect) * (grow.flat ? 1.02 : grow.deep ? 0.98 : 1.06)) / Math.tan(half)) / p.zoom / (cp.zoom || 1);
    }
    camera.position.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az));
    const ty = cp.ty || 0;
    const tx = cp.tx || 0;
    camera.position.y += ty;
    camera.position.x += tx;
    camera.up.set(0, 1, 0);
    camera.lookAt(tx, ty, 0);
    camera.rotateZ((cp.roll * Math.PI) / 180);
    // (0,01 gastava a precisão da profundidade: em cubo grande o corpo preto
    // furava os adesivos)
    camera.near = Math.max(0.01, dist * 0.05, dist - boundRadius * 4);
    camera.far = dist + boundRadius * 6;
    camera.setViewOffset(w, h, -p.offX * w * 0.5, p.offY * h * 0.5, w, h);
    camera.updateProjectionMatrix();
  }

  // mostrar o truque: quanto saiu do ângulo certo (vai e volta)
  function impTilt(p) {
    if (!p.impReveal) return 0;
    const ph = (time * 0.35) % 1;
    return Math.sin(Math.PI * Math.min(1, Math.max(0, (ph - 0.35) / 0.65))) ** 2 * 0.62;
  }
  // figura impossível: câmera ortográfica no ângulo exato. Girar em volta
  // da direção de quem olha não quebra a ilusão (a imagem só roda), então
  // o "girar sozinho" aqui vira esse giro.
  function placeOrtho(w, h) {
    const p = params;
    const tilt = impTilt(p);
    const d = tilt ? impView.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), tilt).normalize() : impView;
    const dist = boundRadius * 8 + 4;
    ortho.position.copy(d).multiplyScalar(dist).add(impCenter);
    ortho.up.set(0, 1, 0);
    ortho.lookAt(impCenter);
    ortho.rotateZ(((p.roll + time * p.speed) * Math.PI) / 180);
    const aspect = w / h;
    const half = (boundRadius * 1.08) / p.zoom;
    const hx = aspect >= 1 ? half * aspect : half;
    const hyv = aspect >= 1 ? half : half / aspect;
    ortho.left = -hx;
    ortho.right = hx;
    ortho.top = hyv;
    ortho.bottom = -hyv;
    ortho.near = 0.01;
    ortho.far = dist * 2;
    ortho.setViewOffset(w, h, -p.offX * w * 0.5, p.offY * h * 0.5, w, h);
    ortho.updateProjectionMatrix();
    CU.uOrtho.value = true;
    CU.uCamDir.value.copy(d).multiplyScalar(-1);
  }
  // parede em isométrico: câmera sem perspectiva, no ângulo da pessoa
  // (45° e 35,26° fecham a escada de cubos)
  function placeIso(w, h) {
    const p = params;
    const cp = camPose(p);
    const el = (Math.max(-89, Math.min(89, cp.el)) * Math.PI) / 180;
    const az = (cp.az * Math.PI) / 180;
    const dist = boundRadius * 4 + 2;
    ortho.position.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az));
    ortho.up.set(0, 1, 0);
    ortho.lookAt(0, 0, 0);
    ortho.rotateZ((cp.roll * Math.PI) / 180);
    const aspect = w / h;
    let hx = 0.998 / p.zoom;
    if (!mosaic.fill) hx = (Math.max(mosaic.half[0], mosaic.half[1] * aspect) * 1.06) / p.zoom;
    ortho.left = -hx;
    ortho.right = hx;
    ortho.top = hx / aspect;
    ortho.bottom = -hx / aspect;
    ortho.near = 0.01;
    ortho.far = dist * 2;
    ortho.setViewOffset(w, h, -p.offX * w * 0.5, p.offY * h * 0.5, w, h);
    ortho.updateProjectionMatrix();
  }
  const revealOn = () => !!(impView && params && params.impReveal && params.motion !== false);

  // ---- composição 2D do pôster ----
  // fundo = o do tema. Em "campo", é o mesmo campo do módulo Gradiente
  // (formas do Azulejo crescendo/diminuindo com o ruído), pintado num canvas
  // à parte e esmaecido pra cor de fundo conforme `bgFade`.
  // parede cheia tampa o fundo: ele fica parado (e o vídeo emenda)
  const wallCovers = () => !!(mosaic && mosaic.fill);
  const bgPainter = createGradientPainter();
  const bgCanvas = document.createElement('canvas');
  function drawBackground(ctx, w, h) {
    const p = params;
    // sem fundo: transparente (o PNG sai com o recorte do objeto)
    if (p.bgMode === 'none') return;
    ctx.fillStyle = p.palette.bg;
    ctx.fillRect(0, 0, w, h);
    if (p.bgMode === 'cubes') {
      const cols = [...p.palette.colors];
      const lum = (hx) => {
        const n = parseInt(hx.replace('#', '').slice(0, 6), 16);
        return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
      };
      const light = cols.reduce((a, c) => (lum(c) > lum(a) ? c : a), cols[0] || '#f1eec0');
      const sides = cols.filter((c) => c !== light);
      drawIsoCubes(ctx, w, h, {
        cols: p.bgCubes ?? 14,
        light,
        sides: sides.length ? sides : [light],
        ink: p.palette.ink,
        t: p.bgMove && !wallCovers() ? time * (p.bgSpeed ?? 0.15) * 6 : 0,
        seed: p.seed % 97,
        shapes: p.bgCubeShapes ? iconPool : null,
        shapeColor: sides[sides.length - 1] || p.palette.ink,
        drawShape: (c, key, ori, color) => drawVideoShape(c, key, ori, 0.5, 0.5, 0.82, 1, color, null),
      });
      if (p.bgFade > 0) {
        ctx.globalAlpha = p.bgFade;
        ctx.fillStyle = p.palette.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (p.bgMode !== 'field') return;
    const cols = Math.min(80, Math.max(2, Math.round(p.bgCells) || 2));
    const cell = w / cols;
    const rows = Math.ceil(h / cell);
    const bctx = fitCanvas(bgCanvas, w, Math.ceil(rows * cell));
    bgPainter.paint(
      bctx,
      w,
      bgCanvas.height,
      {
        cols,
        rows,
        // "preto e branco": o fundo do tema e a cor mais clara dele (no Kata,
        // o creme) — sem as misturas de cor que puxavam pro marrom
        colors:
          p.bgColors === 'mono'
            ? // várias paradas iguais de cada lado: a passagem preto→creme fica
              // só no meio do campo, então cada forma é quase sempre preta ou
              // creme (com 2 paradas o campo ficava num cinza esverdeado)
              [...Array(4).fill({ color: p.palette.bg, weight: 1 }), ...Array(4).fill({ color: p.palette.ramp[0], weight: 1 })]
            : p.palette.colors.map((color, i) => ({ color, weight: p.palette.weights?.[i] ?? 1 })),
        background: p.palette.bg,
        shapesAllowed: p.bgShapes?.length ? p.bgShapes : [],
        seed: p.seed,
        scale: p.bgScale,
        turbulence: p.bgTurb,
        direction: 135,
        // "formas coladas": o tamanho de cada forma (valor do campo × escala) é
        // preso em 1 no desenho, então uma escala alta deixa toda forma do
        // tamanho da casa — sem espaço entre elas; a cor continua vindo do campo
        shapeScale: p.bgFull ? 1000 : 1,
      },
      // começa o campo adiantado: no começo (tempo 0) ele estava quase todo
      // escuro, e a abertura — o que se vê ao entrar na aba — saía toda preta
      BG_PHASE + (p.bgMove && !wallCovers() ? time * (p.bgSpeed ?? 0.4) : 0)
    );
    ctx.drawImage(bgCanvas, 0, 0);
    if (p.bgFade > 0) {
      ctx.globalAlpha = p.bgFade;
      ctx.fillStyle = p.palette.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  function applyMirror(ctx, src, w, h) {
    const m = params.mirror;
    if (m === 'none') {
      ctx.drawImage(src, 0, 0, w, h);
      return;
    }
    const hw = w / 2;
    const hh = h / 2;
    if (m === 'h') {
      ctx.drawImage(src, 0, 0, hw, h, 0, 0, hw, h);
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src, 0, 0, hw, h, 0, 0, hw, h);
      ctx.restore();
    } else if (m === 'v') {
      ctx.drawImage(src, 0, 0, w, hh, 0, 0, w, hh);
      ctx.save();
      ctx.translate(0, h);
      ctx.scale(1, -1);
      ctx.drawImage(src, 0, 0, w, hh, 0, 0, w, hh);
      ctx.restore();
    } else if (m === 'quad') {
      const quads = [
        [1, 1, 0, 0],
        [-1, 1, w, 0],
        [1, -1, 0, h],
        [-1, -1, w, h],
      ];
      quads.forEach(([sx, sy, tx, ty]) => {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(sx, sy);
        ctx.drawImage(src, 0, 0, hw, hh, 0, 0, hw, hh);
        ctx.restore();
      });
    } else if (m === 'kaleido') {
      // 4 cópias giradas do quadrante de cima/esquerda em volta do centro
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(hw, hh);
        ctx.rotate((i * Math.PI) / 2);
        const s = Math.max(hw, hh);
        ctx.drawImage(src, hw - s, hh - s, s, s, -s, -s, s, s);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function captionText() {
    const p = params;
    const what =
      p.shape !== 'rubik'
        ? p.shape
        : p.puzzle === 'skewb' || p.puzzle === 'pyramid' || p.puzzle === 'impossible'
          ? p.puzzle
          : p.puzzle === 'mosaic'
            ? 'wall'
            : `${p.cubeN}×${p.cubeH || p.cubeN}×${p.cubeN}`;
    return `KATA / ${what} / ${String(p.seed).padStart(3, '0')}`;
  }

  // vários: o mesmo objeto desenhado várias vezes, cada um girado de um
  // jeito, numa composição de pôster (grade, anel ou fila em perspectiva)
  function manySlots(n, layout, w, h) {
    const m = Math.min(w, h);
    const out = [];
    if (layout === 'ring') {
      const R = m * 0.31;
      const sz = m * Math.min(0.42, 2.5 / n);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        out.push({ x: w / 2 + R * Math.cos(a), y: h / 2 + R * Math.sin(a), s: sz });
      }
    } else if (layout === 'row') {
      // do longe (pequeno, em cima à esquerda) pro perto (grande, embaixo)
      for (let i = 0; i < n; i++) {
        const t = n > 1 ? i / (n - 1) : 1;
        const sz = m * (0.14 + 0.36 * t * t);
        out.push({ x: w * 0.2 + (w * 0.6 - sz * 0.2) * t, y: h * 0.16 + (h * 0.62 - sz * 0.25) * t, s: sz });
      }
    } else {
      const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h)));
      const rows = Math.ceil(n / cols);
      const c = Math.min(w / cols, h / rows);
      const ox = (w - c * cols) / 2;
      const oy = (h - c * rows) / 2;
      for (let i = 0; i < n; i++) {
        const cx = i % cols;
        const cy = Math.floor(i / cols);
        // última fileira incompleta: centralizada
        const inRow = cy === rows - 1 ? n - cy * cols : cols;
        const shift = ((cols - inRow) * c) / 2;
        out.push({ x: ox + shift + (cx + 0.5) * c, y: oy + (cy + 0.5) * c, s: c * 0.98 });
      }
    }
    return out;
  }
  function renderMany(w, h) {
    const p = params;
    const n = Math.max(2, Math.min(12, Math.round(p.manyN)));
    const slots = manySlots(n, p.manyLayout, w, h);
    const S = Math.max(32, Math.round(Math.max(...slots.map((q) => q.s))));
    if (glCanvas.width !== S || glCanvas.height !== S) renderer.setSize(S, S, false);
    placeCamera(S, S);
    CU.uOrtho.value = false;
    const mc = fitCanvas(manyCanvas, w, h);
    const base = (p.yaw * Math.PI) / 180 + (time * p.speed * Math.PI) / 180;
    const spread = ((p.manySpread ?? 40) * Math.PI) / 180;
    slots.forEach((q, i) => {
      root.rotation.y = base + i * spread;
      renderer.render(scene, camera);
      mc.drawImage(glCanvas, q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
    });
    return manyCanvas;
  }

  function composite(ctx, w, h) {
    if (params.manyN > 1 && !impView && !(mosaic && (mosaic.fill || mosaic.iso))) {
      const src = renderMany(w, h);
      drawBackground(fitCanvas(bufferCanvas, w, h), w, h);
      ctx.clearRect(0, 0, w, h);
      applyMirror(ctx, bufferCanvas, w, h);
      post.draw(ctx, src, w, h, params, time, { live: liveComposite });
      finishComposite(ctx, w, h, src);
      return;
    }
    // render 3D no tamanho final
    // peças recortadas: a borda vem de um corte no shader, sem o antisserrilhado
    // do WebGL. Desenha em dobro e reduz (cada pixel = média de 4).
    // Limite por área: na prévia ~6 Mpx (tela HiDPI travava a placa), na
    // exportação ~16 Mpx; e nunca mais de 4096 de lado
    const budget = liveComposite ? 6e6 : 16e6;
    const sharp = carvedMesh ? Math.max(1, Math.min(2, 4096 / Math.max(w, h), Math.sqrt(budget / (w * h)))) : 1;
    // aparelho que não acompanha: menos pontos só enquanto se mexe
    const ss = liveComposite && !recorder && !recDims ? Math.max(grow ? 0.7 : Math.min(sharp, 0.5), sharp * lean) : sharp;
    const gw = Math.round(w * ss);
    const gh = Math.round(h * ss);
    // acima de ~33 Mpx o navegador corta a tela da placa: desenha em pedaços
    const parts = Math.ceil(Math.sqrt((gw * gh) / 32e6));
    const [tw, th] = [Math.ceil(gw / parts), Math.ceil(gh / parts)];
    if (glCanvas.width !== tw || glCanvas.height !== th) renderer.setSize(tw, th, false);
    let shot = glCanvas;
    let cam = camera;
    if (impView) {
      placeOrtho(gw, gh);
      cam = ortho;
      root.rotation.y = 0;
    } else {
      if (mosaic && mosaic.iso) {
        placeIso(gw, gh);
        cam = ortho;
      } else placeCamera(gw, gh);
      CU.uOrtho.value = false;
      root.rotation.y = (params.yaw * Math.PI) / 180 + (time * params.speed * Math.PI) / 180 + cheerSpin();
    }
    const whole = () => {
      if (parts < 2) return renderer.render(scene, cam), glCanvas;
      const c = document.createElement('canvas');
      c.width = gw;
      c.height = gh;
      const x = c.getContext('2d');
      const { offsetX, offsetY } = cam.view;
      for (let j = 0; j < parts; j++)
        for (let i = 0; i < parts; i++) {
          cam.setViewOffset(gw, gh, offsetX + i * tw, offsetY + j * th, tw, th);
          renderer.render(scene, cam);
          x.drawImage(glCanvas, i * tw, j * th);
        }
      cam.setViewOffset(gw, gh, offsetX, offsetY, gw, gh);
      return c;
    };
    shot = whole();
    // raio X: o objeto inteiro bem apagado e, por cima, as arestas de todas
    // as peças (até as de dentro: as linhas não se escondem)
    const xr = xrayTargets();
    if (xr) {
      fitCanvas(xrayCanvas, gw, gh).drawImage(shot, 0, 0);
      const hidden = root.children.filter((o) => o.visible);
      hidden.forEach((o) => (o.visible = false));
      const g = xray.group(xr);
      root.add(g);
      shot = whole();
      root.remove(g);
      hidden.forEach((o) => (o.visible = true));
    }

    const b = fitCanvas(bufferCanvas, w, h);
    drawBackground(b, w, h);

    // o espelho vale só pro fundo: espelhar o objeto dobrava ele em cima de si
    // mesmo (duas metades no mesmo lugar, a textura parecia bugada)
    ctx.clearRect(0, 0, w, h);
    applyMirror(ctx, bufferCanvas, w, h);
    if (xr) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(xrayCanvas, 0, 0, w, h);
      ctx.restore();
    }
    // o objeto, com os efeitos de imagem (contorno, eco, retícula, reflexo).
    // Raio X: as linhas engrossam junto com o tamanho da imagem
    post.draw(ctx, xr ? post.thicken(shot, w, h) : shot, w, h, params, time, { live: liveComposite });

    finishComposite(ctx, w, h, shot);
  }
  // grão e legenda, por cima de tudo (src = a silhueta do objeto)
  function finishComposite(ctx, w, h, objCanvas) {
    if (params.grain > 0) {
      const s = Math.max(1, w / 900);
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = params.grain;
      if (params.bgMode === 'none') {
        // sem fundo: o grão fica só onde já tem imagem. Recorta o grão pela
        // imagem pronta (não pela silhueta crua), senão sumiam contorno, eco
        // e reflexo; a imagem em si não é mascarada
        const g = fitCanvas(grainLayer, w, h);
        const pat = g.createPattern(grainCanvas, 'repeat');
        pat.setTransform(new DOMMatrix().scale(s, s));
        g.fillStyle = pat;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'destination-in';
        g.drawImage(ctx.canvas, 0, 0, w, h);
        ctx.drawImage(grainLayer, 0, 0);
      } else {
        const pat = ctx.createPattern(grainCanvas, 'repeat');
        pat.setTransform(new DOMMatrix().scale(s, s));
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }

    if (params.caption) {
      // etiqueta em bloco, do jeito dos outros pôsteres do Kata
      const fs = Math.round(Math.max(10, w * 0.02));
      const txt = captionText();
      ctx.save();
      ctx.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
      const tw = ctx.measureText(txt).width;
      const pad = fs * 0.55;
      const x = fs * 1.2;
      const y = h - fs * 1.2 - fs - pad * 2;
      ctx.fillStyle = params.palette.colors[0];
      ctx.fillRect(x, y, tw + pad * 2, fs + pad * 2);
      ctx.fillStyle = params.palette.ink;
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, x + pad, y + pad + fs * 0.55);
      ctx.restore();
    }
  }

  // o que entra no raio X: cubo de camadas reto e o mosaico (as peças
  // recortadas da silhueta e dos outros quebra-cabeças não são caixas)
  function xrayTargets() {
    const p = params;
    if (!p || !p.xray) return null;
    const light = p.palette.colors[0] || '#f1eec0';
    if (mosaic) return [{ mesh: mosaic.mesh, color: light }];
    if (fractal) return [{ mesh: fractal.meshes[0], color: light }, { mesh: fractal.meshes[1] }];
    if (rubik && !rubik.carved && bodyMesh && tileMesh) return [{ mesh: bodyMesh, color: light }, { mesh: tileMesh }];
    if (tileMesh && (p.shape === 'cube' || p.shape === 'tower')) return [{ mesh: tileMesh }];
    return null;
  }

  function handSig() {
    const r = rubik;
    if (!r) return `pz:${puzzle.pz.kind}:${puzzle.moves.length}:${params.seed}:${params.scramble}`;
    return `${r.N}x${r.H}:${r.moves.length}:${params.seed}:${params.rubikAlgo}:${params.scramble}`;
  }
  function handSync() {
    const sig = handSig();
    if (hand.sig !== sig) {
      hand.sig = sig;
      hand.moves = [];
      hand.anim = null;
      hand.queue = [];
      hand.solve = null;
      hand.ver++;
      timerReset();
    }
  }
  function poseHand(p) {
    const r = rubik;
    handSync();
    const now = performance.now();
    let frac = 0;
    let landed = 0;
    while (hand.anim) {
      frac = (now - hand.anim.t0) / hand.anim.dur;
      if (frac < 1) break;
      hand.moves.push(hand.anim.mv);
      hand.ver++;
      landed = hand.anim.t0 + hand.anim.dur;
      const nx = hand.queue.shift();
      hand.anim = nx ? { ...nx, t0: hand.anim.t0 + hand.anim.dur } : null;
      frac = 0;
    }
    const base = r ? r.moves : puzzle.moves;
    const seq = base.concat(hand.moves);
    const pose = r ? poseRubik : posePuzzle;
    pose(p, seq, seq.length, hand.anim ? ease(Math.max(0, frac)) : 0, hand.anim ? hand.anim.mv : null, 'hand' + hand.ver);
    // assentou o último giro: resolveu?
    if (landed && !hand.anim && timer.state === 'run' && handSolved()) {
      timer.state = 'done';
      timer.ms = landed - timer.t0;
      cheerT0 = performance.now();
      dirty = true;
      onHand?.('solved');
    }
  }
  const handOk = () => !!(rubik || (puzzle && !impView));
  const handBusy = () => !!(params && params.handOn && handOk() && (hand.anim || hand.queue.length));
  function handPush(mv, dur = 0.24) {
    const item = { mv, dur: dur * 1000 };
    if (hand.anim) hand.queue.push(item);
    else hand.anim = { ...item, t0: performance.now() };
    dirty = true;
  }
  // um giro do cubo no tamanho certo: quarto de volta onde cabe, meia onde não
  function fitMove(axis, layer, turns) {
    const dims = dimsOf(rubik.cube);
    return { axis, layer: Math.max(0, Math.min(dims[axis] - 1, layer)), turns: quarterOk(dims, axis) ? turns : 2 * Math.sign(turns) };
  }
  const _rc = new THREE.Raycaster();
  const _inv = new THREE.Matrix4();
  const _box = new THREE.Box3();
  const _hit = new THREE.Vector3();
  function toScreen(v, rect, M = root.matrixWorld) {
    const q = new THREE.Vector3(...v).applyMatrix4(M).project(camera);
    return [((q.x + 1) / 2) * rect.width, ((1 - q.y) / 2) * rect.height];
  }
  // onde o ponteiro bate no bloco do cubo (coordenadas do cubo)
  // Skewb e Pirâmide: o raio no espaço do quebra-cabeça (com o `fix` que
  // põe a pirâmide de pé) contra o sólido (cubo ou tetraedro, convexos)
  function puzzleMatrix() {
    const M = root.matrixWorld.clone();
    if (puzzle.fix) M.multiply(puzzle.fix);
    return M;
  }
  function puzzlePick(nx, ny) {
    const M = puzzleMatrix();
    _rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const ray = _rc.ray.clone().applyMatrix4(M.clone().invert());
    const o = ray.origin.toArray();
    const d = ray.direction.toArray();
    const planes =
      puzzle.pz.kind === 'pyraminx'
        ? puzzle.pz.axes.map((v) => ({ n: v.map((x) => -x), d: 1 }))
        : [0, 1, 2].flatMap((a) => [1, -1].map((s) => ({ n: [0, 1, 2].map((i) => (i === a ? s : 0)), d: 1 })));
    let t0 = -Infinity;
    let t1 = Infinity;
    for (const pl of planes) {
      const den = pl.n[0] * d[0] + pl.n[1] * d[1] + pl.n[2] * d[2];
      const num = pl.d - (pl.n[0] * o[0] + pl.n[1] * o[1] + pl.n[2] * o[2]);
      if (Math.abs(den) < 1e-9) {
        if (num < 0) return null;
        continue;
      }
      const t = num / den;
      if (den < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
    if (t0 > t1 || t1 < 0 || !isFinite(t0)) return null;
    return { puz: true, p: o.map((v, i) => v + d[i] * t0) };
  }
  function puzzleTurn(pick, dx, dy) {
    const pz = puzzle.pz;
    const h = pick.p;
    const hl = Math.hypot(...h) || 1;
    // a ponta (ou canto) mais perto de onde a pessoa pegou
    let axis = 0;
    let best = -Infinity;
    pz.axes.forEach((a, i) => {
      const c = (a[0] * h[0] + a[1] * h[1] + a[2] * h[2]) / (Math.hypot(...a) * hl);
      if (c > best) ((best = c), (axis = i));
    });
    const A = pz.axes[axis];
    const al = Math.hypot(...A);
    const an = A.map((x) => x / al);
    const cut = pz.kind === 'pyraminx' && A[0] * h[0] + A[1] * h[1] + A[2] * h[2] >= PYRA_TIP - 0.3 ? 0 : pz.cuts.length - 1;
    // girar +: o ponto anda na direção eixo × ponto
    const t = [an[1] * h[2] - an[2] * h[1], an[2] * h[0] - an[0] * h[2], an[0] * h[1] - an[1] * h[0]];
    const tl = Math.hypot(...t) || 1;
    const rect = outputCanvas.getBoundingClientRect();
    const M = puzzleMatrix();
    const a0 = toScreen(h, rect, M);
    const a1 = toScreen(h.map((v, i) => v + (t[i] / tl) * 0.3), rect, M);
    const sx = a1[0] - a0[0];
    const sy = a1[1] - a0[1];
    const c = (sx * dx + sy * dy) / ((Math.hypot(sx, sy) || 1) * (Math.hypot(dx, dy) || 1));
    if (Math.abs(c) < 0.2) return false;
    hand.solve = null;
    handPush({ axis, cut, turns: Math.sign(c) });
    timerTurn();
    return true;
  }
  function handPick(cx, cy) {
    const r = rubik;
    if (!handOk() || !params.handOn) return null;
    if (!r) {
      const rect0 = outputCanvas.getBoundingClientRect();
      root.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      return puzzlePick(((cx - rect0.left) / rect0.width) * 2 - 1, -(((cy - rect0.top) / rect0.height) * 2 - 1));
    }
    const rect = outputCanvas.getBoundingClientRect();
    const nx = ((cx - rect.left) / rect.width) * 2 - 1;
    const ny = -(((cy - rect.top) / rect.height) * 2 - 1);
    root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    _rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const ray = _rc.ray.clone().applyMatrix4(_inv.copy(root.matrixWorld).invert());
    const sp = (r.unit * (1 + params.explode)) / 2;
    const dims = dimsOf(r.cube);
    const half = dims.map((d) => (d - 1) * sp + r.unit / 2);
    _box.min.set(-half[0], -half[1], -half[2]);
    _box.max.set(half[0], half[1], half[2]);
    if (!ray.intersectBox(_box, _hit)) return null;
    const p = [_hit.x, _hit.y, _hit.z];
    const rel = p.map((v, i) => Math.abs(v) / half[i]);
    const n = rel[0] >= rel[1] && rel[0] >= rel[2] ? 0 : rel[1] >= rel[2] ? 1 : 2;
    return { p, n, ns: Math.sign(p[n]) || 1 };
  }
  // arrastar (dx, dy em pixels da tela) a partir de um ponto: escolhe a
  // direção do lado que mais combina com o arrasto e gira a camada certa
  function handTurn(pick, dx, dy) {
    const r = rubik;
    if (pick && pick.puz && puzzle) return puzzleTurn(pick, dx, dy);
    if (!r || !pick) return false;
    const rect = outputCanvas.getBoundingClientRect();
    const a0 = toScreen(pick.p, rect);
    const eps = r.unit * 0.5;
    let best = null;
    for (const t of [0, 1, 2]) {
      if (t === pick.n) continue;
      const q = pick.p.slice();
      q[t] += eps;
      const a1 = toScreen(q, rect);
      const sx = a1[0] - a0[0];
      const sy = a1[1] - a0[1];
      const len = Math.hypot(sx, sy) || 1;
      const d = (sx * dx + sy * dy) / len / (Math.hypot(dx, dy) || 1);
      if (!best || Math.abs(d) > Math.abs(best.d)) best = { t, d };
    }
    if (!best || Math.abs(best.d) < 0.2) return false;
    const k = 3 - pick.n - best.t;
    // eixo do giro = normal × direção do arrasto (regra da mão direita)
    const lc = (best.t - pick.n + 3) % 3 === 1 ? 1 : -1;
    const turns = pick.ns * lc * Math.sign(best.d);
    const sp = (r.unit * (1 + params.explode)) / 2;
    const dims = dimsOf(r.cube);
    const layer = Math.round((pick.p[k] / sp + dims[k] - 1) / 2);
    hand.solve = null; // giro novo: o Desfazer volta a ser de um em um
    handPush(fitMove(k, layer, turns));
    timerTurn();
    return true;
  }
  // tira giros que se desfazem (mesma camada, somando volta inteira)
  // (no cubo a volta inteira é 4 giros; no Skewb e na Pirâmide, 3)
  function simplify(moves, full = 4) {
    const out = [];
    for (const m of moves) {
      const last = out[out.length - 1];
      if (last && last.axis === m.axis && last.layer === m.layer && last.cut === m.cut) {
        const sum = (((last.turns + m.turns) % full) + full) % full;
        out.pop();
        if (sum) out.push({ ...m, turns: sum === full - 1 ? -1 : sum });
      } else out.push({ ...m });
    }
    return out;
  }

  const finish = createFinish2D();
  const finishTo = (c) => params && finish.run(c, params, recLoop ? (time - recLoop.t0) / recLoop.D : time / 8, otherMotion() || params.speed !== 0 || camOn());
  function renderNow() {
    const ctx = outputCanvas.getContext('2d');
    const { w, h } = recDims || size;
    if (outputCanvas.width !== w || outputCanvas.height !== h) {
      outputCanvas.width = w;
      outputCanvas.height = h;
    }
    push.frame();
    if ((mosaic || grow?.fill) && wallStale) rebuild();
    if (mosaic) mosaic.pose(time, params);
    if (scan) scan.pose(time, params, params.motion === false);
    if (grow) grow.pose(time, params, params.motion === false);
    if (rubik) {
      // respirar no cubo: os cubinhos se afastam e voltam, devagar
      const p = withSpring(params.breathe ? { ...params, explode: params.explode + 0.09 * (1 - Math.cos(time * 1.6)) } : params);
      if (params.handOn) poseHand(p);
      else if (params.turnAnim) animateRubik(p, time);
      // parado: pose fixa (senão ficava congelado no meio de um giro)
      else poseRubik(p);
    }
    if (fractal) fractal.pose(time, params.turnSpeed, params.turnAnim !== false && params.motion !== false && !params.handOn);
    if (puzzle) {
      const p = withSpring(params.breathe ? { ...params, explode: params.explode + 0.09 * (1 - Math.cos(time * 1.6)) } : params);
      if (params.handOn && !impView) poseHand(p);
      else if (params.turnAnim) animatePuzzle(p, time);
      else posePuzzle(p);
    }
    if (imp && (params.impWalk || params.impReveal)) poseImpossible(params);
    if (params.breathe && moved.length && tileMesh) {
      moved.forEach((mv) => setMovedMatrix(mv, 1 + 0.35 * Math.sin(time * 1.6 + mv.phase)));
      tileMesh.instanceMatrix.needsUpdate = true;
    }
    composite(ctx, w, h);
    finishTo(outputCanvas);
    recLoop?.track.requestFrame?.();
  }

  // mola: as peças saem e voltam balançando (soma no afastar)
  function withSpring(p) {
    let ex = p.explode;
    if (p.spring && p.motion !== false) ex += (p.springAmount ?? 0.5) * springAt(time);
    ex += burstAmt();
    return ex === p.explode ? p : { ...p, explode: ex };
  }
  // câmera andando e giro sozinho: os dois movimentos de período exato
  const camOn = () => !!(params && params.camMove && params.camMove !== 'none' && params.motion !== false);
  function isAnimated() {
    return otherMotion() || (!paused && !!params && (params.speed !== 0 || camOn()));
  }
  // vídeo em loop perfeito: só quando UM movimento periódico está sozinho.
  // Devolve a volta em segundos, ou null (aí a gravação é livre). O eco fica
  // de fora: ele carrega quadros de antes do começo
  function loopPeriod() {
    if (!params || paused || params.echoOn || params.push || otherMotion(true)) return null;
    const cam = camOn() && !impView && !grow?.touring(params); // a figura impossível não usa essa câmera
    // a estrutura tem a volta dela; outro movimento só entra se couber certinho
    if (grow?.moving(params)) {
      const D = grow.period(params);
      const fits = (x) => Math.abs(D / x - Math.round(D / x)) < 1e-3;
      return (!cam || fits(8)) && (params.speed === 0 || fits(360 / Math.abs(params.speed))) ? D : null;
    }
    const spin = params.speed !== 0;
    // embaralhar e desfazer, com a câmera parada: uma volta inteira
    const turn = impWalks(params) ? impPeriod() : turnPeriod();
    if (turn) return !cam && !spin && turn <= 40 ? turn : null;
    if (cam === spin) return null;
    const D = cam ? 8 : 360 / Math.abs(params.speed);
    return D <= 12 ? D : null;
  }
  // peças andando: de vão em vão é tudo igual, se os lados não têm ícone
  // sorteado. Com ícone, só a volta inteira repete
  function impPeriod() {
    const L = imp.fig.loops[0].path.length;
    const same = [0, 2, 4].every((fi) => {
      const f = params.faces[fi];
      return !f.icon || f.icon === 'none' || (f.icon !== 'random' && f.iconOrient !== 'random' && f.iconDensity >= 1);
    });
    return (same && imp.fig.cells.length === L * imp.fig.loops.length ? impGap(L) : same ? 1 : L) / IMP_PACE;
  }
  // segundos de uma volta do embaralhar e desfazer (null = nada girando)
  function turnPeriod() {
    if (!params || (!params.turnAnim && !scan) || params.motion === false || params.handOn) return null;
    const tps = Math.max(0.05, params.turnSpeed);
    if (mosaic) return mosaic.period(tps);
    if (scan) return scan.moving(params) ? scan.period(params) : null;
    if (!rubik && !(puzzle && !impView)) return null;
    const M = Math.max(1, (rubik || puzzle).moves.length);
    return (HOLD_A + M + HOLD_B + M / SOLVE_K) / tps;
  }
  // noTurn: sem contar o embaralhar e desfazer (que tem volta própria)
  function otherMotion(noTurn = false) {
    if (handBusy()) return true;
    if (params && params.push && push.busy()) return true;
    if (burstT0) return true;
    if (paused) return false;
    if (cheerT0) return true;
    if (mosaic && params.turnAnim && !noTurn) return true;
    if (scan && !noTurn && scan.moving(params)) return true;
    if (grow && !noTurn && (grow.moving(params) || peek.held || peek.az || peek.el)) return true;
    if (fractal && params.turnAnim && params.motion !== false) return true;
    if (revealOn()) return true;
    if (params && params.spring && params.motion !== false && (rubik || puzzle)) return true;
    if (!noTurn && impWalks(params)) return true;
    return !!params && (params.breathe || (!noTurn && params.shape === 'rubik' && params.turnAnim && params.puzzle !== 'impossible') || (!wallCovers() && (params.bgMode === 'field' || params.bgMode === 'cubes') && params.bgMove));
  }

  function loop(ts) {
    rafId = null;
    if (!running) return;
    // tela de 120/144 Hz: pula um quadro sim, um não (~60-72 fps; o resto é
    // só calor). Limite de 9 ms: 75/90 Hz seguem inteiros, sem cair pra metade
    if (lastTs != null && ts - lastTs < 9) {
      rafId = requestAnimationFrame(loop);
      return;
    }
    // gravando uma volta, o tempo anda um quadro do vídeo por vez
    const film = recLoop && recorder?.steady;
    if (film && recorder.busy) return void (rafId = requestAnimationFrame(loop));
    // pausado o tempo não anda; mão, empurrão e explosão têm relógio próprio
    if (lastTs != null && !paused && isAnimated()) time += film ? 1 / (recorder.fps || 60) : Math.min(0.1, (ts - lastTs) / 1000);
    // largou: a câmera volta devagar pro caminho dela
    if (!peek.held && (peek.az || peek.el)) {
      const k = Math.exp(-Math.min(0.1, (ts - (lastTs ?? ts)) / 1000) * 1.6);
      peek.az = Math.abs(peek.az) < 0.05 ? 0 : peek.az * k;
      peek.el = Math.abs(peek.el) < 0.05 ? 0 : peek.el * k;
    }
    lastTs = ts;
    // volta completa: este quadro seria igual ao primeiro, então não entra
    if (recLoop && time - recLoop.t0 >= recLoop.D - 1e-3) {
      const end = recLoop.onEnd;
      // embaralhar e desfazer: segue da mesma volta que acabou de gravar
      if (recLoop.cycle != null) time = recLoop.t0;
      recLoop = null;
      end?.();
    }
    const busy = isAnimated() || dirty;
    if (busy) {
      dirty = false;
      pace(ts);
      renderNow();
    } else if (lean < 1 && moving) {
      // parou: a imagem parada sai inteira
      const was = lean;
      lean = 1;
      renderNow();
      lean = was;
    }
    moving = busy;
    rafId = requestAnimationFrame(loop);
  }
  // mede o ritmo a cada 20 quadros seguidos: abaixo de ~40 por segundo tira
  // pontos do 3D, sobrando fôlego devolve. A troca é rara, pra não piscar
  let lean = 1;
  let moving = false;
  let paceAt = 0;
  let paceN = 0;
  let calm = 0;
  function pace(ts) {
    if (!moving || recorder || document.hidden) return void (paceN = 0);
    if (!paceN++) return void (paceAt = ts);
    // muito abaixo do ritmo: não espera os 20 quadros, corta já
    if (paceN > 5 && paceN <= 20 && (ts - paceAt) / (paceN - 1) > 55 && lean > 0.35) {
      paceN = 0;
      calm = 0;
      lean = Math.max(0.35, lean * 0.6);
      return;
    }
    if (paceN <= 20) return;
    const ms = (ts - paceAt) / 20;
    paceN = 0;
    if (ms > 25) {
      calm = 0;
      lean = Math.min(lean, Math.max(0.5, lean * 0.8));
    } else if (ms < 17.5 && lean < 1 && ++calm > 12) {
      calm = 0;
      lean = Math.min(1, lean * 1.12);
    }
  }

  return {
    setOptions(next, { structural = true } = {}) {
      params = next;
      // saiu do mexer à mão no meio: esse tempo não vale mais
      if (!next.handOn && timer.state === 'run') timer.state = 'off';
      setIconPool(next.iconPool);
      if (structural) rebuild();
      else applyUniforms(params);
      dirty = true;
    },
    // pausar: o tempo para onde está (o giro e a volta ficam do jeito que estavam)
    // empurrar com o mouse: posição em -1..1 na imagem
    setPointer(x, y, inside) {
      push.setPointer(x, y, inside, size.w / size.h);
      if (params && params.push) dirty = true;
    },
    // olhar pro lado durante a viagem da câmera (null = largou)
    touring: () => !!grow?.touring(params),
    peek(az, el) {
      if (az == null) peek.held = false;
      else Object.assign(peek, { held: true, az, el });
      dirty = true;
    },
    peekAt: () => ({ az: peek.az, el: peek.el }),
    growInfo: () => grow?.counts || null,
    // explodir: as peças voam e voltam
    burst() {
      burstT0 = performance.now();
      dirty = true;
    },
    isMoving: () => !!params && (otherMotion() || params.speed !== 0 || camOn()),
    setPaused(v) {
      paused = !!v;
      lastTs = null;
      dirty = true;
    },
    isPaused() {
      return paused;
    },
    // mexer à mão (só no cubo de camadas)
    handPick,
    handTurn(pick, dx, dy) {
      return handTurn(pick, dx, dy);
    },
    // ponto do meio da imagem, pra quando a pessoa usa as setas sem apontar
    handCenter() {
      const rect = outputCanvas.getBoundingClientRect();
      return handPick(rect.left + rect.width / 2, rect.top + rect.height / 2);
    },
    handUndo() {
      if (!handOk() || hand.anim) return;
      // logo depois do Resolver: desfaz o Resolver inteiro, não giro a giro
      const sv = hand.solve;
      if (sv && hand.moves.length === sv.from + sv.n) {
        hand.solve = null;
        const back = invertMoves(hand.moves.slice(sv.from));
        const dur = Math.max(0.07, Math.min(0.22, 6 / back.length));
        back.forEach((mv) => handPush(mv, dur));
        return;
      }
      const last = hand.moves[hand.moves.length - 1];
      if (!last) return;
      // desfaz girando de volta, não pulando (o par some ao resolver)
      handPush({ ...last, turns: -last.turns });
      timerTurn();
    },
    handSolve() {
      if (!handOk() || hand.anim || hand.queue.length) return;
      const all = rubik ? simplify(rubik.moves.concat(hand.moves)) : simplify(puzzle.moves.concat(hand.moves), 3);
      const back = invertMoves(all);
      const n = back.length;
      if (!n) return;
      hand.solve = { from: hand.moves.length, n };
      // quem resolve é o botão: não conta tempo nem comemora
      timer.state = 'off';
      onHand?.('auto');
      // rápido quando são muitos: o todo leva no máximo uns 6 segundos
      const dur = Math.max(0.07, Math.min(0.22, 6 / n));
      back.forEach((mv) => handPush(mv, dur));
    },
    handCount() {
      return handOk() ? hand.moves.length : 0;
    },
    // tempo e giros: { state, ms, turns, key, fair }. key = tamanho; fair =
    // embaralhado o bastante pro tempo valer como recorde
    handTimer() {
      const src = rubik || puzzle;
      if (!src || !handOk()) return null;
      return {
        state: timer.state,
        ms: timer.state === 'run' ? performance.now() - timer.t0 : timer.ms,
        turns: timer.turns,
        key: rubik ? `${rubik.N}x${rubik.H}` : puzzle.pz.kind,
        fair: simplify(src.moves, rubik ? 4 : 3).length >= 10,
      };
    },
    onHand(fn) {
      onHand = fn;
    },
    wallInfo: () => (mosaic ? { cubes: mosaic.cubes, iso: mosaic.iso, fill: mosaic.fill } : null),
    setSize(w, h) {
      size = { w: Math.max(2, Math.round(w)), h: Math.max(2, Math.round(h)), ratio: w / h };
      const filled = mosaic?.fill ? mosaic : grow?.fill ? grow : null;
      if (filled && Math.abs(filled.ratio / size.ratio - 1) > 0.01) wallStale = true;
      dirty = true;
    },
    // arquivo de modelo (.obj ou .stl) vindo do input/arrastar
    async setModelFile(file) {
      const isStl = /\.stl$/i.test(file.name);
      rawModel = isStl ? parseStl(await file.arrayBuffer()) : parseObj(await file.text());
      rawModelUp = null;
      currentGeometryKey = null;
      return 'y';
    },
    hasObj() {
      return !!rawModel;
    },
    // scan lido (core/scanFile.js); null volta pra sala de exemplo
    setScan(src) {
      const next = src ? prepareScan(src) : null;
      dropScan(scanSrc);
      scanSrc = next;
      scanOwn = !!src;
    },
    scanInfo: () => ({ own: scanOwn, name: scanSrc?.name || '', mesh: !scanSrc || !!scanSrc.parts, color: !scanSrc || !!scanSrc.cloud.col, normals: !scanSrc?.cloud.flat, roomy: !!scanSrc?.cloud.roomy, points: scanSrc?.cloud.n || 0 }),
    start() {
      if (running) return;
      running = true;
      lastTs = null;
      rafId = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    },
    // pra quem precisa de um quadro em um tempo exato (gravação/testes)
    renderAt(t) {
      time = t;
      renderNow();
    },
    getTime: () => time,
    setTime(t) {
      time = t;
      dirty = true;
    },
    caption: captionText,
    // pra testes: a malha das peças recortadas
    debugCarved: () => carvedMesh,
    // pra testes: um giro à mão sem mouse, e os giros que embaralharam
    debugTurn(mv) {
      handPush(mv, 0.03);
      timerTurn();
    },
    debugMoves: () => (rubik || puzzle)?.moves,
    async exportPNG(longSide = 3000) {
      const [w, h] = sizeFor(size.ratio, Math.min(longSide, maxSide));
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      liveComposite = false;
      try {
        composite(out.getContext('2d'), w, h);
        finishTo(out);
      } finally {
        liveComposite = true;
        dirty = true;
      }
      const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
      return blob;
    },
    glCanvas, // a tela da placa fica escondida; a visível é cópia
    loopPeriod,
    // dims: [largura, altura] do vídeo, ou null = o da prévia. period: grava
    // só uma volta (segundos) e chama onEnd; sem ele, grava até stopRecording
    startRecording({ dims = null, period = null, onEnd } = {}) {
      if (stopping || recorder) return null;
      // H.264 pede lado par; e o tamanho não muda no meio da gravação
      const even = (v) => Math.max(2, Math.round(v / 2) * 2);
      recDims = dims ? { w: dims[0], h: dims[1] } : { w: even(size.w), h: even(size.h) };
      dirty = true;
      let stream = null;
      try {
        renderNow();
        // uma volta: quadros na mão, pra começar e acabar no instante certo
        // (navegador sem requestFrame: 30 por segundo mesmo)
        const manual = period && 'requestFrame' in (window.CanvasCaptureMediaStreamTrack?.prototype || {});
        stream = outputCanvas.captureStream(manual ? 0 : 30);
        const track = stream.getVideoTracks()[0];
        const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
        const mimeType = types.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || 'video/webm';
        // cada gravação com a sua lista: o fim de uma não cai na seguinte
        const chunks = [];
        const film = steadyRecorder(outputCanvas, { live: !period });
        const rec = film || new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12_000_000 });
        rec._chunks = chunks;
        rec._stream = stream;
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.start(250);
        recorder = rec;
        if (period) {
          recLoop = { t0: time, D: period, track: film ? film.stream.getTracks()[0] : track, onEnd };
          // o tempo gasto aqui não entra na volta. Com o relógio do vídeo o passo
          // é fixo: zerar repetia o primeiro quadro
          lastTs = film ? performance.now() : null;
          document.addEventListener('visibilitychange', onRecVisibility);
          renderNow(); // o primeiro quadro é o próprio t0
        }
        return rec.mimeType || mimeType;
      } catch (err) {
        // navegador sem gravador (ou sem esse formato): a prévia volta ao normal
        console.error(err);
        recorder = null;
        endRecorder({ _stream: stream });
        return null;
      }
    },
    stopRecording() {
      return new Promise((resolve) => {
        if (!recorder) return resolve(null);
        const r = recorder;
        stopping = true;
        recLoop = null;
        r.onstop = () => {
          endRecorder(r);
          stopping = false;
          resolve({ blob: new Blob(r._chunks, { type: r.mimeType }), mimeType: r.mimeType });
        };
        // o navegador já parou sozinho (erro no meio): o aviso não vem mais
        if (r.state === 'inactive') r.onstop();
        else r.stop();
        recorder = null;
      });
    },
    isRecording() {
      return !!recorder;
    },
    isStopping() {
      return stopping;
    },
    dispose() {
      // trocar de aba no meio de uma gravação: para e solta o que juntou
      if (recorder) {
        try {
          recorder.onstop = null;
          recorder.stop();
        } catch {}
        endRecorder(recorder);
        recorder = null;
      }
      this.stop();
      clearScene();
      dropScan(scanSrc);
      scanSrc = null;
      renderer.dispose();
      // devolve os contextos da placa de vídeo já (trocar de aba várias
      // vezes não acumula)
      renderer.forceContextLoss();
      post.dispose();
      finish.dispose();
      photoTex?.dispose();
      onHand = null;
      atlas.dispose();
    },
  };
}
