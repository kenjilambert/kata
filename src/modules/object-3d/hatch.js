// Hachuras: placas de linhas que se cruzam e viram outra composição. A conta dos
// cantos é feita aqui; a placa de vídeo risca as linhas dentro de cada placa.
import * as THREE from '../../vendor/three/three.module.js';
import { createRng } from '../../core/seed.js';
import { inkGroup, INK_VERT, INK_FRAG, ease, wrap1 } from './ink.js';
import { inkTour } from './inkTour.js';
import { HATCH_FILLS } from './inkState.js';

const E = 24; // pontos em volta de cada placa
const V = E + 1;

// o contorno com sempre o mesmo número de pontos, começando do mesmo lado
function around(corners) {
  const cx = corners.reduce((s, c) => s + c[0], 0) / corners.length;
  const cy = corners.reduce((s, c) => s + c[1], 0) / corners.length;
  const list = corners.map((c) => [c, Math.atan2(c[1] - cy, c[0] - cx)]).sort((a, b) => a[1] - b[1]).map((c) => c[0]);
  const len = list.map((c, i) => Math.hypot(list[(i + 1) % list.length][0] - c[0], list[(i + 1) % list.length][1] - c[1]));
  const all = len.reduce((a, b) => a + b, 0);
  // cada lado leva pontos pelo comprimento, e os cantos ficam exatos
  const count = len.map((l) => Math.max(1, Math.round((l / all) * E)));
  while (count.reduce((a, b) => a + b, 0) > E) count[count.indexOf(Math.max(...count))]--;
  while (count.reduce((a, b) => a + b, 0) < E) count[count.indexOf(Math.max(...count))]++;
  const out = [cx, cy];
  list.forEach((c, i) => {
    const d = list[(i + 1) % list.length];
    for (let k = 0; k < count[i]; k++) out.push(c[0] + ((d[0] - c[0]) * k) / count[i], c[1] + ((d[1] - c[1]) * k) / count[i]);
  });
  return out;
}

/** as composições: cada placa com contorno e direção das linhas em cada uma */
export function hatchPlan({ seed, n, looks, shape, hx, hy }) {
  const rng = createRng((seed * 53 + 11) | 0);
  const r = (a, b) => a + rng() * (b - a);
  const scenes = [];
  for (let s = 0; s < looks; s++) {
    // cada composição puxa pra um lado e tem duas direções que mandam
    const [ox, oy] = [r(-0.35, 0.35) * hx, r(-0.3, 0.3) * hy];
    const lead = [r(0, Math.PI), 0];
    lead[1] = lead[0] + Math.PI * pick(rng, [0.5, 0.25, 0.33]);
    const list = [];
    for (let i = 0; i < n; i++) {
      const kind = shape === 'mix' ? ['sheets', 'shards', 'bars', 'sheets', 'shards', 'circles', 'sheets'][(i + s) % 7] : shape;
      const a = lead[i % 2] + r(-0.12, 0.12);
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const at = (x, y, u, v) => [x + c * u - d * v, y + d * u + c * v];
      let pts;
      if (kind === 'circles') {
        const [x, y, q] = [ox + r(-0.75, 0.75) * hx, oy + r(-0.75, 0.75) * hy, r(0.12, 0.5)];
        pts = Array.from({ length: E }, (_, k) => [x + q * Math.cos((k / E) * 2 * Math.PI), y + q * Math.sin((k / E) * 2 * Math.PI)]);
      } else if (kind === 'bars') {
        const [x, y, w, l] = [ox + r(-0.7, 0.7) * hx, oy + r(-0.7, 0.7) * hy, r(0.02, 0.1), r(0.7, 1.9)];
        pts = [at(x, y, -l, -w), at(x, y, l, -w), at(x, y, l, w), at(x, y, -l, w)];
      } else if (kind === 'shards') {
        // lasca: sai do meio e abre pra fora do quadro
        const t = r(0, 2 * Math.PI);
        const [x, y] = [ox + r(-0.25, 0.25) * hx, oy + r(-0.25, 0.25) * hy];
        const [l, w, m] = [r(0.8, 1.7), r(0.1, 0.42), r(0.02, 0.2)];
        const u = [Math.cos(t), Math.sin(t)];
        pts = [[x - u[1] * m, y + u[0] * m], [x + u[1] * m, y - u[0] * m], [x + u[0] * l + u[1] * w, y + u[1] * l - u[0] * w], [x + u[0] * l * r(0.7, 1) - u[1] * w, y + u[1] * l * r(0.7, 1) + u[0] * w]];
      } else {
        const [x, y, w, h] = [ox + r(-0.45, 0.45) * hx, oy + r(-0.45, 0.45) * hy, r(0.25, 0.75) * hx, r(0.2, 0.7) * hy];
        const q = () => r(-0.16, 0.16);
        pts = [[x - w + q(), y - h + q()], [x + w + q(), y - h + q()], [x + w + q(), y + h + q()], [x - w + q(), y + h + q()]];
      }
      list.push({ pts: Float32Array.from(around(pts)), ang: pick(rng, [0, 0.25, 0.5, 0.75, 0.125, 0.625]) * Math.PI + a * 0.5, edge: Math.floor(r(0, E)) });
    }
    scenes.push(list);
  }
  return { scenes, tones: Array.from({ length: n }, (_, i) => i), lag: Array.from({ length: n }, () => rng()) };
}
const pick = (rng, a) => a[Math.floor(rng() * a.length)];

/** contorno e direção da placa i na hora ph (0..1), parando em cada composição */
export function hatchAt(plan, i, ph, out, drift = 0) {
  const K = plan.scenes.length;
  const x = ph * K;
  const k = Math.floor(x) % K;
  const m = K < 2 ? 0 : ease((x - Math.floor(x) - 0.42 - plan.lag[i] * 0.16) / 0.42);
  const a = plan.scenes[k][i];
  const b = plan.scenes[(k + 1) % K][i];
  // a meia-volta mais curta: linha não tem frente nem costas
  let turn = (b.ang - a.ang) % Math.PI;
  if (turn > Math.PI / 2) turn -= Math.PI;
  if (turn < -Math.PI / 2) turn += Math.PI;
  const sway = drift ? drift * 0.09 * Math.sin((ph + plan.lag[i]) * 2 * Math.PI) : 0;
  for (let j = 0; j < V * 2; j++) out[j] = a.pts[j] + (b.pts[j] - a.pts[j]) * m;
  if (sway) {
    const [cx, cy, c, s] = [out[0], out[1], Math.cos(sway), Math.sin(sway)];
    for (let j = 1; j < V; j++) {
      const [dx, dy] = [out[j * 2] - cx, out[j * 2 + 1] - cy];
      out[j * 2] = cx + dx * c - dy * s;
      out[j * 2 + 1] = cy + dx * s + dy * c;
    }
  }
  return a.ang + turn * m + sway;
}

const VERT = /* glsl */ `
${INK_VERT}
attribute vec4 aIn; // ângulo, cor, meio da placa
varying vec2 vP;
varying vec2 vW;
flat varying vec3 vCol;
void main() {
  float c = cos(aIn.x), s = sin(aIn.x);
  vec2 d = position.xy - aIn.zw;
  // as linhas ficam presas no papel, então placas da mesma direção se alinham
  vP = vec2(c * d.x + s * d.y, -s * d.x + c * d.y);
  vW = position.xy;
  vCol = palette(aIn.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */ `
${INK_FRAG}
uniform float uGap, uLine, uFill, uClip;
uniform vec2 uHalf;
varying vec2 vP;
varying vec2 vW;
flat varying vec3 vCol;
float stripe(float x) {
  float u = x / uGap, w = fwidth(u);
  float d = abs(fract(u) - 0.5) * 2.0;
  float m = clamp((uLine - d) / max(w * 2.0, 1e-4) + 0.5, 0.0, 1.0);
  // linha mais fina que o pixel vira o tom médio dela
  return mix(m, uLine, smoothstep(0.35, 0.8, w));
}
void main() {
  if (uClip > 0.5 && (abs(vW.x) > uHalf.x || abs(vW.y) > uHalf.y)) discard;
  float m = 1.0;
  if (uFill < 0.5) m = stripe(vP.y);
  else if (uFill < 1.5) {
    vec2 u = vP / uGap, f = fract(u) - 0.5;
    float w = max(fwidth(u.x), fwidth(u.y)), r = sqrt(uLine) * 0.6;
    m = mix(clamp((r - length(f)) / max(w, 1e-4) + 0.5, 0.0, 1.0), min(1.0, 3.14159 * r * r), smoothstep(0.35, 0.8, w));
  } else if (uFill < 2.5) m = max(stripe(vP.x), stripe(vP.y));
  ink(vCol, m);
}
`;

export function buildHatch(p, { ratio }) {
  const kit = inkGroup();
  const n = Math.max(1, Math.round(p.hatchN));
  const inset = p.hatchFrame ? 0.09 : 0;
  const [bx, by] = [Math.min(1, ratio), Math.min(1, 1 / ratio)];
  const [hx, hy] = [bx - inset * Math.min(bx, by), by - inset * Math.min(bx, by)];
  const plan = hatchPlan({ seed: p.seed, n, looks: Math.max(1, Math.round(p.hatchLooks)), shape: p.hatchShape, hx, hy });
  const guides = Math.round(p.hatchGuides * n * 2);
  const colors = kit.paint(p);
  const val = (v) => ({ value: v });
  const U = { uGap: val(0.02), uLine: val(0.5), uFill: val(0), uClip: val(p.hatchFrame ? 1 : 0), uHalf: val(new THREE.Vector2(hx, hy)) };
  const bars = guides + (p.hatchFrame ? 4 : 0);
  const verts = n * V + bars * 4;
  const pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const inn = new THREE.BufferAttribute(new Float32Array(verts * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const mesh = (index, extra) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', pos);
    g.setAttribute('aIn', inn);
    g.setIndex(index);
    kit.add(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, ...extra } });
  };
  const fan = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < E; j++) fan.push(i * V, i * V + 1 + j, i * V + 1 + ((j + 1) % E));
  mesh(fan);
  if (bars) {
    const q = [];
    for (let i = 0; i < bars; i++) q.push(...[0, 1, 2, 0, 2, 3].map((k) => n * V + i * 4 + k));
    mesh(q, { uFill: val(9), uHalf: val(new THREE.Vector2(hx + 0.004, hy + 0.004)) });
  }
  // a tinta mais escura entra pouco, senão tudo em volta vira preto
  const tone = (i) => (colors > 3 && i % colors === colors - 1 && Math.floor(i / colors) % 2 ? i % (colors - 1) : i % colors);
  const buf = new Float32Array(V * 2);
  const dur = (q) => Math.max(4, q.inkDur);
  const touring = (q) => q.camMove === 'journey' && q.motion !== false;
  // risco fino: um retângulo comprido entre dois pontos
  const rod = (i, ax, ay, bx2, by2, w, z, c) => {
    const l = Math.hypot(bx2 - ax, by2 - ay) || 1;
    const [ux, uy] = [((by2 - ay) / l) * w, (-(bx2 - ax) / l) * w];
    const v = n * V + i * 4;
    [[ax + ux, ay + uy], [bx2 + ux, by2 + uy], [bx2 - ux, by2 - uy], [ax - ux, ay - uy]].forEach(([x, y], k) => {
      pos.setXYZ(v + k, x, y, z);
      inn.setXYZW(v + k, 0, c, 0, 0);
    });
  };
  return {
    mesh: kit.group,
    boundRadius: Math.hypot(bx, by) + 0.4,
    fit: [by, bx],
    flat: true,
    fill: true,
    ratio,
    counts: { sheets: n, guides },
    pose(time, q, still = false) {
      const ph = still ? q.inkAt : wrap1(time / dur(q));
      kit.paint(q);
      U.uGap.value = q.hatchGap * 0.04;
      U.uLine.value = q.hatchLine;
      U.uFill.value = HATCH_FILLS.indexOf(q.hatchFill);
      const lift = q.hatchLift * (touring(q) ? inkTour(q.inkTour, ph).lift : 1);
      let g = 0;
      for (let i = 0; i < n; i++) {
        const ang = hatchAt(plan, i, ph, buf, still ? 0 : q.hatchDrift);
        const z = ((i + 0.5) / n - 0.5) * lift * 1.2;
        for (let j = 0; j < V; j++) {
          pos.setXYZ(i * V + j, buf[j * 2], buf[j * 2 + 1], z);
          inn.setXYZW(i * V + j, ang, tone(i), buf[0], buf[1]);
        }
        // linhas de construção: um lado da placa que segue até o fim do papel
        const want = Math.floor(((i + 1) * guides) / n) - Math.floor((i * guides) / n);
        for (let k = 0; k < want; k++) {
          const a = 1 + ((plan.scenes[0][i].edge + k * 7) % E);
          const b = 1 + ((a + 4) % E);
          const [dx, dy] = [buf[b * 2] - buf[a * 2], buf[b * 2 + 1] - buf[a * 2 + 1]];
          const l = Math.hypot(dx, dy) || 1;
          rod(g++, buf[a * 2] - (dx / l) * 1.1, buf[a * 2 + 1] - (dy / l) * 1.1, buf[a * 2] + (dx / l) * 1.6, buf[a * 2 + 1] + (dy / l) * 1.6, 0.0014, z, tone(i));
        }
      }
      while (g < guides) rod(g++, 0, 0, 0, 0, 0, 0, 0);
      if (q.hatchFrame) {
        const c = colors - 1; // a mais escura fica no fim da lista
        for (const [i, [ax, ay, ex, ey]] of [[-hx, -hy, hx, -hy], [hx, -hy, hx, hy], [hx, hy, -hx, hy], [-hx, hy, -hx, -hy]].entries()) rod(guides + i, ax, ay, ex, ey, 0.002, 0, c);
      }
      pos.needsUpdate = inn.needsUpdate = true;
    },
    touring,
    camera: (time, q) => inkTour(q.inkTour, wrap1(time / dur(q))),
    moving: (q) => q.motion !== false,
    period: dur,
    dispose: kit.dispose,
  };
}
