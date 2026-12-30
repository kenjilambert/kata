// Figuras: os pontos de figurePlan.js viram símbolos, e uma figura vira a outra.
import * as THREE from '../../vendor/three/three.module.js';
import { createRng } from '../../core/seed.js';
import { inkGroup, inkMode, stamps, INK_VERT, INK_FRAG, FAM_GLSL, FAM, ease, wrap1 } from './ink.js';
import { figure, figureList } from './figurePlan.js';
import { inkTour } from './inkTour.js';


const VERT = /* glsl */ `
${INK_VERT}
attribute vec4 iPos; // lugar e tamanho
attribute float iCol;
attribute vec4 iInfo; // família, repetições, giro, sorteio
uniform float uSize, uWeight;
varying vec2 vP;
flat varying vec4 vA;
flat varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos.xyz, 1.0);
  vec2 q = position.xy * 1.12;
  mv.xy += q * iPos.w * uSize;
  float c = cos(iInfo.z), s = sin(iInfo.z);
  vP = vec2(c * q.x + s * q.y, -s * q.x + c * q.y);
  vA = vec4(iInfo.x, iInfo.y, 0.95, 0.17 * uWeight);
  vCol = palette(iCol);
  gl_Position = iPos.w <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
}
`;
const FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAtlasN, uAtlasPad, uDeep;
${INK_FRAG}
${FAM_GLSL}
varying vec2 vP;
flat varying vec4 vA;
flat varying vec3 vCol;
void main() {
  float px = max(fwidth(vP.x), fwidth(vP.y));
  vec4 A = vA;
  A.w = sign(A.w) * max(abs(A.w), px * 0.4);
  float d = fam(A, vP, 0.5);
  float m = clamp(0.5 - d / (A.x > 10.5 ? max(fwidth(d), 1e-5) : px), 0.0, 1.0);
  if (uDeep > 0.5) { if (m < 0.5) discard; m = 1.0; }
  ink(vCol, m);
}
`;

export function buildFigures(p, { atlas, icons, limit, cloud }) {
  const kit = inkGroup();
  const n = Math.max(200, Math.min(limit, Math.round(p.figN)));
  const names = figureList(p.figList, cloud);
  const figs = names.map((k) => figure(k, n, p.seed, cloud));
  const dust = Math.round(p.figDust * 900);
  const all = n + dust;
  const rng = createRng((p.seed * 37 + 29) | 0);
  const g = stamps(all);
  const pos = g.put('iPos', 4);
  const col = g.put('iCol', 1);
  const SIGNS = [[FAM.cross, 4, 0], [FAM.cross, 4, Math.PI / 4], [FAM.squares, 4, 0], [FAM.ring, 1, 0], [FAM.dots, 4, Math.PI / 4], [FAM.diamonds, 4, 0], [FAM.star, 4, 0], [FAM.rays, 8, 0]];
  g.put('iInfo', 4, () => {
    const q = rng();
    if (p.figMarks === 'icon') return [FAM.icon, icons[Math.floor(q * icons.length)], 0, rng()];
    if (p.figMarks === 'dots') return [FAM.disc, 1, 0, rng()];
    return [...SIGNS[Math.floor(q * SIGNS.length)], rng()];
  });
  const val = (v) => ({ value: v });
  const U = { ...atlas, uSize: val(0.03), uWeight: val(1), uDeep: val(0) };
  const mesh = kit.add(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: U });
  // pra onde cada ponto voa na troca, e a ordem em que sai
  const fly = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = rng() * 2 * Math.PI;
    const u = rng() * 2 - 1;
    const s = Math.sqrt(1 - u * u);
    fly.set([s * Math.cos(a), u, s * Math.sin(a), rng()], i * 4);
  }
  const far = Float32Array.from({ length: dust * 4 }, (_, i) => (i % 4 === 3 ? rng() : (rng() * 2 - 1) * (i % 4 === 1 ? 1.5 : 1.9)));
  const dur = (q) => Math.max(4, q.inkDur);
  const touring = (q) => q.camMove === 'journey' && q.motion !== false;
  const A = [0, 0, 0];
  const B = [0, 0, 0];
  const K = figs.length;
  // na grade, uma casa mostra um símbolo só
  const taken = new Uint16Array(128 ** 3);
  let turn = 0;
  return {
    mesh: kit.group,
    boundRadius: 1.9,
    fit: [1.08, 1.08],
    flat: true,
    counts: { points: n, figures: K },
    pose(time, q, still = false) {
      const ph = still ? q.inkAt : wrap1(time / dur(q));
      const colors = kit.paint(q);
      U.uSize.value = 0.018 * q.figSize;
      U.uWeight.value = q.figWeight;
      const deep = inkMode(q) === 'cover';
      U.uDeep.value = deep ? 1 : 0;
      mesh.material.depthTest = mesh.material.depthWrite = deep;
      const x = ph * K;
      const k = Math.floor(x) % K;
      const f = x - Math.floor(x);
      const [a, b] = [figs[k], figs[(k + 1) % K]];
      // sozinha, a figura só desmancha e volta se a pessoa pedir
      const alone = K < 2;
      const spread = q.figScatter;
      const cell = q.figSnap ? Math.max(0.035, q.figCell * 0.1) : 0;
      const bandY = Math.cos(ph * 2 * Math.PI * 2) * 1.15;
      const [P, C] = [pos.array, col.array];
      if (++turn > 65000) taken.fill((turn = 0)), turn++;
      for (let i = 0; i < n; i++) {
        const w = fly[i * 4 + 3];
        const m = f < 0.5 ? 0 : ease((f - 0.52 - (i / n) * 0.12 - w * 0.1) / 0.26);
        let c;
        if (m <= 0) a.at(ph, i, A), (c = a.col[i]);
        else if (m >= 1) b.at(ph, i, A), (c = b.col[i]);
        else {
          a.at(ph, i, A);
          b.at(ph, i, B);
          const s = 4 * m * (1 - m) * spread * (0.35 + w);
          const turn = s * 1.6;
          const mx = A[0] + (B[0] - A[0]) * m + fly[i * 4] * s * 0.6;
          const mz = A[2] + (B[2] - A[2]) * m + fly[i * 4 + 2] * s * 0.6;
          A[0] = mx * Math.cos(turn) - mz * Math.sin(turn);
          A[2] = mx * Math.sin(turn) + mz * Math.cos(turn);
          A[1] += (B[1] - A[1]) * m + fly[i * 4 + 1] * s * 0.5 + s * 0.18;
          c = m < 0.5 ? a.col[i] : b.col[i];
          if (alone && spread <= 0) c = a.col[i];
        }
        if (q.figColor === 'mix') c = Math.floor(w * 997);
        else if (q.figColor === 'bands') c = Math.floor((A[1] + 1.4) * 4.5);
        let size = 0.62 + 0.76 * ((w * 7.31) % 1);
        if (q.figBand) {
          const z = Math.exp(-(((A[1] - bandY) * 6) ** 2));
          size *= 1 + z * 1.1;
          A[0] += z * 0.12;
          if (z > 0.35) c += 1 + (i % 2);
        }
        if (cell) {
          A[0] = Math.round(A[0] / cell) * cell;
          A[1] = Math.round(A[1] / cell) * cell;
          A[2] = Math.round(A[2] / cell) * cell;
          const at = ((Math.round(A[0] / cell) & 127) * 128 + (Math.round(A[1] / cell) & 127)) * 128 + (Math.round(A[2] / cell) & 127);
          if (taken[at] === turn) size = 0;
          taken[at] = turn;
        }
        P[i * 4] = A[0];
        P[i * 4 + 1] = A[1];
        P[i * 4 + 2] = A[2];
        P[i * 4 + 3] = size;
        C[i] = c % colors;
      }
      for (let i = 0; i < dust; i++) {
        const j = n + i;
        const w = far[i * 4 + 3];
        const g2 = cell || 0.08;
        P[j * 4] = Math.round(far[i * 4] / g2) * g2;
        P[j * 4 + 1] = Math.round((far[i * 4 + 1] + 0.1 * Math.sin((ph + w) * 2 * Math.PI)) / g2) * g2;
        P[j * 4 + 2] = Math.round(far[i * 4 + 2] / g2) * g2;
        P[j * 4 + 3] = 0.5 * Math.max(0, Math.sin((ph * (1 + Math.floor(w * 3)) + w) * 2 * Math.PI));
        C[j] = Math.floor(w * 97) % colors;
      }
      pos.needsUpdate = col.needsUpdate = true;
    },
    touring,
    camera: (time, q) => inkTour(q.inkTour, wrap1(time / dur(q))),
    moving: (q) => q.motion !== false,
    period: dur,
    dispose: kit.dispose,
  };
}
