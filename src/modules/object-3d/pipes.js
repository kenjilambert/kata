// Canos: crescem num espaço quadriculado, viram pra qualquer lado e nunca se
// cruzam. Cheio o espaço, somem e começa outra vez.
import * as THREE from '../../vendor/three/three.module.js';
import { createRng } from '../../core/seed.js';
import { growColors } from './grow.js';
import { hex, MAX_INK, wrap1 } from './ink.js';
import { inkTour } from './inkTour.js';
import { PIPE_LOOKS } from './inkState.js';

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** os canos: trechos retos com hora de nascer (0..1), curvas e pontas */
export function pipePlan({ seed, grid, deep, count, turn, together, ratio, pots = false }) {
  const rng = createRng((seed * 91 + 23) | 0);
  const L = Math.max(3, Math.round(grid));
  const N = [ratio >= 1 ? L : Math.max(2, Math.round(L * ratio)), ratio >= 1 ? Math.max(2, Math.round(L / ratio)) : L, Math.max(1, Math.round(L * deep))];
  const used = new Uint8Array(N[0] * N[1] * N[2]);
  const id = (p) => (p[2] * N[1] + p[1]) * N[0] + p[0];
  const free = (p) => p.every((v, k) => v >= 0 && v < N[k]) && !used[id(p)];
  const runs = [];
  const joints = [];
  // cada fila desenha um cano atrás do outro
  const lanes = new Array(Math.max(1, Math.round(together))).fill(0);
  let longest = 0;
  // muitos canos no mesmo espaço: cada um anda menos, senão os primeiros ocupam tudo
  const share = Math.min(1, (used.length * 0.9) / (count * L * 4.4));
  for (let c = 0; c < count; c++) {
    let p;
    for (let t = 0; t < 60; t++) {
      const q = N.map((v) => Math.floor(rng() * v));
      if (free(q)) {
        p = q;
        break;
      }
    }
    if (!p) break;
    const lane = lanes.indexOf(Math.min(...lanes));
    let t = lanes[lane] + 0.4;
    used[id(p)] = 1;
    joints.push({ p: [...p], t, c, end: true, pot: false });
    let dir = -1;
    let from = p;
    let t0 = t;
    const steps = Math.max(2, Math.round((L * 3 + rng() * L * 5) * 0.8 * share));
    for (let s = 0; s < steps; s++) {
      const ways = DIRS.map((d, i) => i).filter((i) => free(p.map((v, k) => v + DIRS[i][k])));
      if (!ways.length) break;
      const go = ways.includes(dir) && rng() > turn ? dir : ways[Math.floor(rng() * ways.length)];
      if (dir >= 0 && go !== dir) {
        runs.push({ a: from, b: p, t0, t1: t, c, r: rng() });
        joints.push({ p, t, c, end: false, pot: pots && rng() < 0.012 });
        from = p;
        t0 = t;
      }
      dir = go;
      p = p.map((v, k) => v + DIRS[go][k]);
      used[id(p)] = 1;
      t += 1;
    }
    if (p !== from) runs.push({ a: from, b: p, t0, t1: t, c, r: rng() });
    joints.push({ p, t, c, end: true, pot: false });
    lanes[lane] = t;
    longest = Math.max(longest, t);
  }
  for (const r of runs) (r.t0 /= longest), (r.t1 /= longest);
  for (const j of joints) j.t /= longest;
  // sempre um bule em algum lugar, pra quem procurar
  if (pots && joints.length > 6 && !joints.some((j) => j.pot)) joints.filter((j) => !j.end)[Math.floor(joints.length / 3)] && (joints.filter((j) => !j.end)[Math.floor(joints.filter((j) => !j.end).length / 3)].pot = true);
  return { N, L, runs, joints, scale: 2 / L };
}

const HEAD = /* glsl */ `
uniform vec3 uPal[${MAX_INK}];
uniform float uPalN, uGrow, uGone, uThick, uUnit;
uniform vec3 uHalf;
attribute vec4 iMix; // hora, hora final, cor, sorteio
varying vec3 vN;
varying vec3 vW;
varying float vDepth;
varying vec3 vL;
flat varying vec3 vCol;
float life() { return smoothstep(0.0, 0.12, iMix.w * 0.86 + 0.13 - uGone) ; }
void finish(vec3 p, vec3 n, float on) {
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * n);
  vW = (modelMatrix * vec4(p, 1.0)).xyz;
  vDepth = -mv.z;
  vCol = uPal[int(mod(iMix.z, uPalN) + 0.5)];
  gl_Position = on > 0.001 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const RUN = /* glsl */ `
${HEAD}
attribute vec3 iA;
attribute vec3 iB;
void main() {
  float f = clamp((uGrow - iMix.x) / max(iMix.y - iMix.x, 1e-5), 0.0, 1.0);
  vec3 d = iB - iA;
  vec3 D = normalize(d);
  vec3 U = abs(D.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 V = cross(D, U);
  float r = uThick * life();
  vec3 p = (iA + d * position.z * f - uHalf) * uUnit + (U * position.x + V * position.y) * r * uUnit;
  vL = vec3(position.z * f * length(d), atan(position.y, position.x + 1e-6), 0.0);
  finish(p, U * normal.x + V * normal.y, f * r);
}
`;
const JOINT = /* glsl */ `
${HEAD}
attribute vec4 iAt; // lugar, tamanho
void main() {
  float on = step(iMix.x, uGrow) * life();
  float pop = clamp((uGrow - iMix.x) / 0.006, 0.0, 1.0);
  on *= pop * (1.0 + 0.6 * (1.0 - pop));
  vec3 p = (iAt.xyz - uHalf + position * uThick * iAt.w * on) * uUnit;
  vL = vec3(position.y, atan(position.z, position.x + 1e-6), 1.0);
  finish(p, normal, on);
}
`;
// a ponta que anda fecha o cano enquanto ele cresce
const TIP = /* glsl */ `
${HEAD}
attribute vec3 iA;
attribute vec3 iB;
void main() {
  float f = (uGrow - iMix.x) / max(iMix.y - iMix.x, 1e-5);
  float on = f > 0.0 && f < 1.0 ? life() : 0.0;
  vec3 p = (mix(iA, iB, clamp(f, 0.0, 1.0)) - uHalf + position * uThick * 0.998 * on) * uUnit;
  vL = vec3(position.y, 0.0, 1.0);
  finish(p, normal, on);
}
`;
const FRAG = /* glsl */ `
uniform vec3 uBg, uLightDir, uDark;
uniform float uFog, uDist, uLight, uLook;
varying vec3 vN;
varying vec3 vW;
varying float vDepth;
varying vec3 vL;
flat varying vec3 vCol;
float bayer(vec2 p) { ivec2 i = ivec2(mod(p, 4.0)); int k = i.x + i.y * 4; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[k]) + 0.5) / 16.0; }
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), l = normalize(uLightDir + vec3(0.0, 0.0, 0.35));
  float d = dot(n, l) * 0.5 + 0.5;
  float s = pow(max(dot(n, normalize(l + v)), 0.0), 38.0);
  vec3 c = vCol;
  if (uLook < 0.5) c = mix(vCol, vCol * (0.16 + 1.0 * d * d), 0.35 + 0.65 * uLight) + s * uLight * 0.75;
  else if (uLook < 1.5) c = d > 0.62 ? vCol : mix(vCol, uDark, 0.45 * (0.4 + uLight));
  else if (uLook < 2.5) c = d * d * (0.7 + 0.6 * uLight) + s > bayer(gl_FragCoord.xy / max(1.0, floor(uDist * 0.0 + 2.0))) ? vCol : mix(vCol, uDark, 0.72);
  else { float b = fract(vL.x * 1.5); c = (vL.z < 0.5 && b < 0.5) ? mix(vCol, uDark, 0.78) : vCol; c *= mix(1.0, 0.55 + 0.6 * d, uLight * 0.6); }
  float f = uFog * smoothstep(-0.6, 1.3, vDepth - uDist);
  gl_FragColor = vec4(mix(c, uBg, f), 1.0);
}
`;

// o bule: feito de peças simples, do tamanho de uma curva
function teapot() {
  const parts = [];
  const body = new THREE.LatheGeometry([[0, -0.8], [0.62, -0.8], [0.95, -0.45], [1.05, -0.05], [0.88, 0.38], [0.6, 0.6], [0.62, 0.66], [0.4, 0.78], [0.12, 0.86], [0.1, 0.94], [0.16, 1.02], [0.1, 1.12], [0, 1.14]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  const handle = new THREE.TorusGeometry(0.42, 0.1, 10, 20, Math.PI * 1.25);
  handle.rotateZ(Math.PI * 0.4).translate(-1.05, 0.08, 0);
  const curve = new THREE.CatmullRomCurve3([[0.8, -0.35, 0], [1.25, -0.15, 0], [1.4, 0.3, 0], [1.72, 0.55, 0]].map((v) => new THREE.Vector3(...v)));
  const spout = new THREE.TubeGeometry(curve, 14, 0.17, 10);
  parts.push(body, handle, spout);
  const [P, N, I] = [[], [], []];
  for (const g of parts) {
    const at = P.length / 3;
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
    I.push(...Array.from(g.index.array, (v) => v + at));
    g.dispose();
  }
  return { P: P.map((v) => v * 1.25), N, I };
}

export function buildPipes(p, { lightDir, ratio, limit }) {
  const grid = Math.min(limit, p.pipeGrid);
  const plan = pipePlan({ seed: p.seed, grid, deep: p.pipeDeep, count: Math.round(p.pipeN), turn: p.pipeTurn, together: p.pipeTogether, ratio, pots: p.pipePots });
  const { N, runs, joints } = plan;
  const val = (v) => ({ value: v });
  const U = {
    uPal: val(Array.from({ length: MAX_INK }, () => new THREE.Vector3())), uPalN: val(1), uGrow: val(1), uGone: val(0), uThick: val(0.3), uUnit: val(plan.scale),
    uHalf: val(new THREE.Vector3(...N.map((v) => (v - 1) / 2))), uBg: val(new THREE.Vector3()), uDark: val(new THREE.Vector3()), uLightDir: val(lightDir), uFog: val(0), uDist: val(3), uLight: val(0.6), uLook: val(0),
  };
  const group = new THREE.Group();
  const made = [];
  const add = (base, n, vert, attrs) => {
    if (!n) return;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', base.position);
    g.setAttribute('normal', base.normal);
    g.setIndex(base.index);
    g.instanceCount = n;
    for (const [name, size, fill] of attrs) {
      const a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) a.set(fill(i), i * size);
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size));
    }
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: FRAG, uniforms: U, side: THREE.DoubleSide });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    const eye = new THREE.Vector3();
    o.onBeforeRender = (r, s, cam) => {
      U.uDist.value = eye.setFromMatrixPosition(cam.matrixWorld).length();
      m.uniformsNeedUpdate = true;
    };
    group.add(o);
    made.push(g, m);
  };
  const flat = (g) => ({ position: g.attributes.position, normal: g.attributes.normal, index: g.index });
  const square = p.pipeSquare;
  const tube = new THREE.CylinderGeometry(square ? Math.SQRT2 : 1, square ? Math.SQRT2 : 1, 1, square ? 4 : 22, 1, true, square ? Math.PI / 4 : 0);
  tube.translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const path = [['iA', 3, (i) => runs[i].a], ['iB', 3, (i) => runs[i].b], ['iMix', 4, (i) => [runs[i].t0, runs[i].t1, runs[i].c, runs[i].r]]];
  const sides = square ? tube.toNonIndexed() : tube;
  if (square) sides.computeVertexNormals();
  add(flat(sides), runs.length, RUN, path);
  add(flat(square ? new THREE.BoxGeometry(2, 2, 2) : new THREE.SphereGeometry(1, 22, 14)), runs.length, TIP, path);
  const cube = p.pipeJoint === 'cube' || (square && p.pipeJoint === 'plain');
  const big = p.pipeJoint === 'plain' ? 1.004 : cube ? 1.4 : 1.5;
  const ball = cube ? new THREE.BoxGeometry(2, 2, 2) : new THREE.SphereGeometry(1, 22, 14);
  const plain = joints.filter((j) => !j.pot);
  const spec = (list, size) => [['iAt', 4, (i) => [...list[i].p, size]], ['iMix', 4, (i) => [list[i].t, 0, list[i].c, wrap1(i * 0.618)]]];
  add(flat(ball), plain.length, JOINT, spec(plain, big));
  const pots = joints.filter((j) => j.pot);
  if (pots.length) {
    const t = teapot();
    add({ position: new THREE.Float32BufferAttribute(t.P, 3), normal: new THREE.Float32BufferAttribute(t.N, 3), index: new THREE.Uint32BufferAttribute(t.I, 1) }, pots.length, JOINT, spec(pots, 1.7));
  }
  const dur = (q) => Math.max(4, q.inkDur);
  const touring = (q) => q.camMove === 'journey' && q.motion !== false;
  const half = N.map((v) => (v * plan.scale) / 2);
  return {
    mesh: group,
    boundRadius: Math.hypot(...half),
    fit: [half[1], half[0]],
    deep: half[2],
    fill: true,
    ratio,
    counts: { pipes: new Set(runs.map((r) => r.c)).size, pots: pots.length },
    pose(time, q, still = false) {
      const ph = still ? q.inkAt : wrap1(time / dur(q));
      const back = q.pipeEnd === 'retract';
      const full = back ? 0.62 : 0.84;
      U.uGrow.value = ph < full ? 0.012 + (ph / full) ** 1.4 : back && ph > 0.7 ? Math.max(0, 1 - (ph - 0.7) / 0.29) * 1.01 : 1.02;
      U.uGone.value = !back && ph > 0.9 ? ((ph - 0.9) / 0.1) * 1.0 : 0;
      const cs = growColors(q.palette);
      cs.forEach((c, i) => U.uPal.value[i].set(...hex(c)));
      U.uPalN.value = q.pipeOne ? 1 : cs.length;
      if (q.pipeOne) U.uPal.value[0].set(...hex(cs[q.seed % cs.length]));
      U.uBg.value.set(...hex(q.palette.bg));
      const bg = hex(q.palette.bg);
      const dim = (bg[0] + bg[1] + bg[2]) / 3 < 0.5 ? bg : hex(q.palette.ink);
      U.uDark.value.set(...dim);
      U.uThick.value = q.pipeThick * 0.48;
      U.uFog.value = q.pipeFog;
      U.uLight.value = q.light;
      U.uLook.value = PIPE_LOOKS.indexOf(q.pipeLook);
    },
    touring,
    camera: (time, q) => inkTour(q.inkTour, wrap1(time / dur(q))),
    moving: (q) => q.motion !== false,
    period: dur,
    dispose() {
      group.parent?.remove(group);
      for (const x of made) x.dispose();
    },
  };
}
