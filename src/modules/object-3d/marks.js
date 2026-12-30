// Símbolos: desenha as casas de marksPlan.js. Um quadradinho por camada; a placa
// de vídeo faz a divisão, a troca de desenho e a onda.
import * as THREE from '../../vendor/three/three.module.js';
import { inkGroup, stamps, INK_VERT, INK_FRAG, FAM_GLSL, FAM, wrap1 } from './ink.js';
import { markCells, markRecipes, splitLevel } from './marksPlan.js';
import { inkTour } from './inkTour.js';

const VERT = /* glsl */ `
${INK_VERT}
attribute vec4 iPos; // onde fica, de onde sai
attribute vec4 iA; // meio lado, hora de nascer, hora de se dividir, sorteio
attribute vec3 iB; // camada, desenho, bloco
uniform sampler2D uRec;
uniform vec2 uRecSize;
uniform float uPh, uLv, uMorph, uField, uGaps, uTurn, uLift, uRelief, uLayers, uSize, uWeight, uBand, uWave;
uniform float uShape, uFormN, uPop;
uniform float uForms[5];
uniform vec2 uHalf;
uniform sampler2D uAtlas;
uniform float uAtlasN, uAtlasPad;
varying vec2 vP;
flat varying vec4 vA;
flat varying vec4 vB;
varying float vM;
varying float vBeat;
flat varying vec3 vCol;
float ez(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
vec4 rec(float k, float row) { return texelFetch(uRec, ivec2(int(iB.x * 2.0 + row + 0.5), int(mod(k, uRecSize.y) + 0.5)), 0); }
float cover(float idx, vec2 p) {
  if (idx < 0.0) return 1.0;
  vec2 u = p / (min(uHalf.x, uHalf.y) * 0.94) * 0.5 + 0.5;
  if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 0.0;
  float cy = floor((idx + 0.5) / uAtlasN), cx = idx - cy * uAtlasN, inner = 1.0 - 2.0 * uAtlasPad;
  return smoothstep(0.46, 0.54, textureLod(uAtlas, vec2((cx + uAtlasPad + u.x * inner) / uAtlasN, 1.0 - (cy + uAtlasPad + (1.0 - u.y) * inner) / uAtlasN), 0.0).a);
}
void main() {
  float lay = iB.x, rnd = iA.w, T = uPh * 6.2831853;
  // divide: nasce no lugar do pai enquanto ele some
  float lag = lay * 0.025;
  float born = iA.y < -0.5 ? 1.0 : ez((uLv - iA.y - lag) / 0.3);
  float die = iA.z > 90.0 ? 0.0 : ez((uLv - iA.z - lag) / 0.3);
  vec2 at = mix(iPos.zw, iPos.xy, born);
  float s = born * (1.0 - die);
  // a onda que passa pela grade
  vec2 f = at * uWave;
  float wave = 0.5 + 0.5 * (0.6 * sin(f.x * 3.1 + 1.3 * sin(f.y * 2.3 + T) + T) + 0.4 * sin(f.y * 4.3 + 1.7 * sin(f.x * 1.9 - T) - T));
  s *= mix(1.0, 0.12 + 1.02 * wave, uField);
  // blocos que apagam e voltam
  if (uGaps > 0.0) {
    float turnN = 1.0 + floor(iB.z * 2.99);
    float g = 0.5 + 0.5 * sin(T * turnN + iB.z * 40.0 + rnd * 0.5);
    s *= smoothstep(uGaps - 0.07, uGaps + 0.07, g * 0.98 + 0.05);
  }
  // a grade inteira vira uma forma grande
  if (uShape > 0.5) {
    float x = uPh * uFormN, k = floor(x);
    float m = ez((fract(x) - 0.52 - rnd * 0.2) / 0.28);
    float a = cover(uForms[int(mod(k, uFormN) + 0.5)], at), b = cover(uForms[int(mod(k + 1.0, uFormN) + 0.5)], at);
    s *= mix(a, b, m);
  }
  // troca de desenho
  float step_ = uMorph * uPh + rnd * 0.55 + lay * 0.05;
  float k = mod(floor(step_), max(uMorph, 1.0)) , k2 = mod(floor(step_) + 1.0, max(uMorph, 1.0));
  float m = uMorph < 0.5 ? 0.0 : ez((fract(step_) - 0.6) / 0.4);
  vec4 a = rec(iB.y + k, 0.0), a2 = rec(iB.y + k, 1.0);
  vec4 b = rec(iB.y + k2, 0.0), b2 = rec(iB.y + k2, 1.0);
  // forma recortada não derrete: encolhe, troca e cresce
  if (max(a.x, b.x) > 10.5 && uMorph > 0.5) { s *= abs(m * 2.0 - 1.0); m = step(0.5, m); }
  float band = 0.0;
  if (uBand > 0.5) band = exp(-pow((at.y / uHalf.y + cos(T) * 1.15) * 5.0, 2.0));
  s *= 1.0 + 0.45 * band;
  float col = mix(a2.x, b2.x, step(0.5, m)) + floor(band * 2.0 + 0.5);
  vCol = palette(col);
  vA = vec4(a.xyz, a.w * uWeight);
  vB = vec4(b.xyz, b.w * uWeight);
  vM = m;
  vBeat = 0.5 + 0.5 * cos(T * 2.0 + rnd * 6.28 + lay);
  float ang = mix(a2.y, b2.y, m) * 6.2831853 + (uTurn > 0.0 ? T * uTurn * a2.z * 0.25 : 0.0) + band * 0.8;
  vec2 q = position.xy * 1.12;
  vP = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
  float z = (lay - (uLayers - 1.0) * 0.5) * uLift * 0.2 + (wave - 0.5) * uRelief * 0.6;
  gl_Position = s < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(at + q * iA.x * s * uSize * 0.92, z, 1.0);
}
`;
const FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAtlasN, uAtlasPad;
${INK_FRAG}
${FAM_GLSL}
varying vec2 vP;
flat varying vec4 vA;
flat varying vec4 vB;
varying float vM;
varying float vBeat;
flat varying vec3 vCol;
void main() {
  float px = max(fwidth(vP.x), fwidth(vP.y));
  // de longe o traço não some: engrossa até caber num pixel
  vec4 A = vA, B = vB;
  A.w = sign(A.w) * max(abs(A.w), px * 0.45);
  B.w = sign(B.w) * max(abs(B.w), px * 0.45);
  float d = vM <= 0.0 ? fam(A, vP, vBeat) : vM >= 1.0 ? fam(B, vP, vBeat) : mix(fam(A, vP, vBeat), fam(B, vP, vBeat), vM);
  float aa = (vM < 0.5 ? A.x : B.x) > 10.5 ? max(fwidth(d), 1e-5) : px;
  ink(vCol, clamp(0.5 - d / aa, 0.0, 1.0));
}
`;

export function buildMarks(p, { atlas, icons, ratio, limit }) {
  const kit = inkGroup();
  const colors = kit.paint(p);
  const layers = Math.max(1, Math.round(p.markLayers));
  const plan = markCells({ seed: p.seed, layout: p.markLayout, n: p.markN, depth: Math.round(p.markDepth), uneven: p.markUneven, ratio, limit: limit / layers });
  const kinds = Math.max(1, Math.round(p.markKinds));
  const recipes = markRecipes({ seed: p.seed, kinds, layers, draw: p.markDraw, fill: p.markFill, icons: icons.length, colors });
  const data = new Float32Array(kinds * layers * 8);
  recipes.forEach((list, k) => list.forEach((r, i) => data.set([r.fam, r.fam === FAM.icon ? icons[r.n % icons.length] : r.n, r.r, r.w, r.c, r.turn, r.spin, 0], (k * layers + i) * 8)));
  const rec = new THREE.DataTexture(data, layers * 2, kinds, THREE.RGBAFormat, THREE.FloatType);
  rec.needsUpdate = true;
  // as formas grandes: a grade cheia e depois uma de cada vez
  const nForms = Math.max(1, Math.min(4, Math.round(p.markForms)));
  const jump = 1 + (p.seed % 7);
  const forms = [-1, ...Array.from({ length: nForms }, (_, i) => icons[(p.seed + i * jump * 4) % icons.length])];
  const C = plan.cells;
  const n = C.length * layers;
  const g = stamps(n);
  // camada por camada: na tinta que cobre, a de cima fica em cima
  const of = (i) => C[i % C.length];
  g.put('iPos', 4, (i) => [of(i).x, of(i).y, of(i).px, of(i).py]);
  g.put('iA', 4, (i) => [of(i).size, of(i).born, of(i).die, of(i).r]);
  const base = C.map((c, i) => Math.floor(wrap1(Math.sin(i * 12.9898 + p.seed) * 43758.5453) * kinds));
  g.put('iB', 3, (i) => [Math.floor(i / C.length), base[i % C.length], of(i).block]);
  const val = (v) => ({ value: v });
  const U = {
    ...atlas, uRec: val(rec), uRecSize: val(new THREE.Vector2(layers * 2, kinds)), uHalf: val(new THREE.Vector2(plan.hx, plan.hy)), uLayers: val(layers),
    uPh: val(0), uLv: val(0), uMorph: val(0), uField: val(0), uGaps: val(0), uTurn: val(0), uLift: val(0), uRelief: val(0), uSize: val(1), uWeight: val(1), uBand: val(0), uWave: val(1),
    uShape: val(p.markLayout === 'shape' ? 1 : 0), uFormN: val(forms.length), uForms: val([...forms, -1, -1, -1, -1].slice(0, 5)),
  };
  kit.add(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: U });
  kit.keep(rec);
  const dur = (q) => Math.max(4, q.inkDur);
  const touring = (q) => q.camMove === 'journey' && q.motion !== false;
  return {
    mesh: kit.group,
    boundRadius: Math.hypot(plan.hx, plan.hy) + 0.4,
    fit: [plan.hy, plan.hx],
    flat: true,
    fill: true,
    ratio,
    counts: { marks: C.length, layers },
    pose(time, q, still = false) {
      const ph = still ? q.inkAt : wrap1(time / dur(q));
      kit.paint(q);
      U.uPh.value = ph;
      U.uLv.value = splitLevel(ph, Math.round(q.markDepth));
      U.uMorph.value = Math.min(kinds > 1 ? 12 : 0, Math.round(q.markMorph));
      U.uField.value = q.markField;
      U.uWave.value = q.markWave;
      U.uGaps.value = q.markGaps;
      U.uTurn.value = q.markTurn ? Math.max(1, Math.round(dur(q) / 10)) * 2 : 0;
      U.uSize.value = q.markSize;
      U.uWeight.value = q.markWeight;
      U.uBand.value = q.markBand ? 1 : 0;
      const t = touring(q) ? inkTour(q.inkTour, ph).lift : 1;
      U.uLift.value = q.markLift * t;
      U.uRelief.value = q.markRelief * t;
    },
    touring,
    camera: (time, q) => inkTour(q.inkTour, wrap1(time / dur(q))),
    moving: (q) => q.motion !== false,
    period: dur,
    dispose: kit.dispose,
  };
}
