// Estrutura que cresce (planta em growPlan.js): desenha as linhas e as placas.
// Tudo é instância: a hora de nascer vai junto com a peça e a placa de vídeo
// faz o crescimento, então a animação não custa conta por quadro.
import * as THREE from '../../vendor/three/three.module.js';
import { relativeLuminance } from '../../core/color.js';
import { growPlan, growCurve, growTour } from './growPlan.js';

const MAX_PAL = 10;

const COMMON = /* glsl */ `
uniform float uGrow, uDist, uCut, uFog, uUnit, uTime;
uniform vec3 uCenter;
uniform vec3 uPal[${MAX_PAL}];
uniform float uPalN;
vec3 palette(float i) { return uPal[int(mod(i, uPalN) + 0.5)]; }
vec3 place(vec3 p) { return (p - uCenter) * uUnit; }
// o que ficou na frente do corte some; o que está longe vai pra cor do fundo
float cutDepth() { return uDist - 1.05 + uCut * 2.1; }
`;
const DEPTH_FRAG = /* glsl */ `
uniform vec3 uBg;
uniform float uFog, uDist;
varying float vDepth;
vec3 fade(vec3 c) { return mix(c, uBg, uFog * smoothstep(-0.4, 0.8, vDepth - uDist)); }
`;

const LINE_VERT = /* glsl */ `
${COMMON}
attribute vec3 iA;
attribute vec3 iB;
attribute vec4 iInfo; // hora de começar, hora de acabar, grossura, cor
attribute vec2 iArc; // quanto a linha já andou, sorteio dela
uniform vec2 uRes;
uniform float uLine, uMinPx, uWide;
varying float vDepth;
varying float vSide;
varying float vArc;
varying float vId;
varying vec3 vCol;
varying vec3 vPop;
void main() {
  float f = clamp((uGrow - iInfo.x) / max(iInfo.y - iInfo.x, 1e-5), 0.0, 1.0);
  vec3 A = place(iA);
  vec3 B = place(mix(iA, iB, f));
  vec4 a = modelViewMatrix * vec4(A, 1.0);
  vec4 b = modelViewMatrix * vec4(B, 1.0);
  // a ponta que passou da câmera volta pra frente dela
  float near = 0.02;
  if (a.z > -near && b.z < -near) a = mix(b, a, (-near - b.z) / (a.z - b.z));
  if (b.z > -near && a.z < -near) b = mix(a, b, (-near - a.z) / (b.z - a.z));
  vec4 ca = projectionMatrix * a;
  vec4 cb = projectionMatrix * b;
  vec2 pa = ca.xy / ca.w * uRes * 0.5;
  vec2 pb = cb.xy / cb.w * uRes * 0.5;
  vec2 d = pb - pa;
  float L = length(d);
  d = L > 1e-3 ? d / L : vec2(0.0, 1.0);
  // linha que aponta pra câmera vira um quadradinho reto, sem toco torto
  float thick = max(uMinPx, iInfo.z * uLine * uUnit * projectionMatrix[1][1] / ca.w * uRes.y * 0.5);
  if (L < thick * 1.6) d = abs(d.x) > abs(d.y) ? vec2(sign(d.x), 0.0) : vec2(0.0, d.y < 0.0 ? -1.0 : 1.0);
  bool end = position.x > 0.0;
  vec4 c = end ? cb : ca;
  float px = max(uMinPx, iInfo.z * uLine * uUnit * projectionMatrix[1][1] / c.w * uRes.y * 0.5) * 0.5;
  // a ponta passa meia grossura: as curvas fecham no canto
  vec2 off = (vec2(-d.y, d.x) * position.y * uWide + d * (end ? 1.0 : -1.0)) * px;
  vec2 p = (end ? pb : pa) + off;
  gl_Position = vec4(p / (uRes * 0.5) * c.w, c.z - 0.0004 * c.w, c.w);
  if (f <= 0.0 || (a.z > -near && b.z > -near)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vDepth = -(end ? b.z : a.z);
  vSide = position.y * uWide;
  vArc = iArc.x + (end ? f * distance(iA, iB) : 0.0);
  vId = iArc.y;
  vCol = palette(iInfo.w);
  vPop = palette(iInfo.w + 1.0);
}
`;
const LINE_FRAG = /* glsl */ `
${DEPTH_FRAG}
uniform float uCutAt, uPulse, uPhase;
varying float vSide;
varying float vArc;
varying float vId;
varying vec3 vCol;
varying vec3 vPop;
void main() {
  if (vDepth < uCutAt) discard;
  float x = fract(vArc / 16.0 - uPhase + vId);
  bool dash = uPulse > 0.0 && x < 0.07;
  if (!dash && abs(vSide) > 1.0) discard;
  gl_FragColor = vec4(fade(dash ? vPop : vCol), 1.0);
}
`;

const TILE_VERT = /* glsl */ `
${COMMON}
attribute vec3 iPos;
attribute vec4 iInfo; // pra onde olha, giro, tamanho, cor
attribute vec4 iMore; // desenho, hora, sorteio, jeito
attribute float iLift;
uniform float uSize, uSpin;
uniform vec3 uLightDir;
uniform float uLight;
varying vec2 vUv;
varying float vDepth;
varying vec3 vCol;
varying float vIcon;
varying float vStyle;
void main() {
  float g = clamp((uGrow - iMore.y) / 0.03, 0.0, 1.0);
  // passa um tico do tamanho e volta
  float pop = g * (1.0 + 0.9 * (1.0 - g) * g);
  vec3 c = place(iPos);
  float d = -(modelViewMatrix * vec4(c, 1.0)).z;
  pop *= smoothstep(0.0, 0.05, d - cutDepth() - (uCut > 0.001 ? iMore.z * 0.12 : -1.0));
  float ax = iInfo.x;
  vec3 U = ax < 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 V = ax > 0.5 && ax < 1.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 N = ax < 0.5 ? vec3(-1.0, 0.0, 0.0) : ax < 1.5 ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  float a = 0.0;
  if (uSpin > 0.0 && iMore.y >= 0.0) {
    float x = uSpin + iMore.z * 4.0;
    a = (floor(x) + smoothstep(0.0, 0.3, fract(x))) * 1.5707963;
  }
  vec2 q = position.xy * iInfo.z * uSize * pop;
  q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
  vec3 eye = normalize((inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - c);
  // de quina a placa vira um risco picado: some antes
  float face = abs(dot(normalize((modelViewMatrix * vec4(N, 0.0)).xyz), normalize((modelViewMatrix * vec4(c, 1.0)).xyz)));
  pop *= smoothstep(0.05, 0.2, face);
  q *= smoothstep(0.05, 0.2, face);
  vec3 p = c + (U * q.x + V * q.y + N * iLift * (dot(N, eye) < 0.0 ? -1.0 : 1.0) * iInfo.z) * uUnit;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = pop > 0.001 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  vUv = uv;
  vDepth = -mv.z;
  float sh = abs(dot(normalize(mat3(modelMatrix) * N), uLightDir));
  vCol = palette(iInfo.w) * mix(1.0, 0.5 + 0.6 * sh, uLight * 0.6);
  vIcon = iMore.x;
  vStyle = iMore.w;
}
`;
const TILE_FRAG = (ICON_GLSL) => /* glsl */ `
${ICON_GLSL}
${DEPTH_FRAG}
uniform float uStyle;
varying vec2 vUv;
varying vec3 vCol;
varying float vIcon;
varying float vStyle;
float band(float x, float w) { float e = fwidth(x) * 0.75 + 1e-4; return smoothstep(-e, e, x) * (1.0 - smoothstep(w - e, w + e, x)); }
// a forma encolhida por igual: só sobra o que está longe da borda
float inner(float i, float e) {
  float m = 1.0;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.7853982;
    m = min(m, iconMask(i, vUv + vec2(cos(a), sin(a)) * e, 0.98));
  }
  return m;
}
void main() {
  vec2 q = abs(vUv - 0.5) * 2.0;
  float box = 1.0 - max(q.x, q.y);
  float i = floor(vIcon + 0.5);
  float w = max(0.055, fwidth(q.x) * 1.4);
  float m;
  if (i > -1.5) {
    m = iconMask(i, vUv, 0.98);
    float st = uStyle < 0.0 ? floor(vStyle + 0.5) : uStyle;
    // só o contorno: a forma menos ela mesma menor; duplo põe o miolo de volta
    if (st > 0.5) m *= 1.0 - inner(i, max(0.105, w));
    if (st > 1.5) m = max(m, inner(i, 0.24));
  } else if (i > -2.5) m = band(box, w);
  else if (i > -3.5) m = band(1.0 - length(q), w);
  else m = band(box, w) * step(0.55, min(q.x, q.y) + 0.0);
  if (m < 0.06) discard;
  gl_FragColor = vec4(fade(vCol) * m, m);
}
`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** as cores que aparecem em cima do fundo (a que some nele fica de fora). */
export function growColors(pal) {
  const L = (c) => relativeLuminance(c) + 0.05;
  const bg = L(pal.bg);
  const all = [...new Set([...pal.colors, pal.ink])];
  const ok = all.filter((c) => Math.max(L(c), bg) / Math.min(L(c), bg) > 1.35);
  return (ok.length ? ok : [bg > 0.3 ? '#0a0a0a' : '#f1eec0']).slice(0, MAX_PAL);
}

export function buildGrow(p, { atlas, iconGlsl, lightDir, icons, limit }) {
  const colors = growColors(p.palette);
  const amount = p.growTilesOn ? p.growTiles : 0;
  const plan = growPlan({
    seed: p.seed, branches: Math.round(p.growN), tiles: amount, sheets: Math.round(p.growSheets), big: Math.round(p.growBig),
    turn: p.growTurn, tall: p.growTall, spread: p.growSpread, icons: Math.max(1, icons.length / 4), colors: colors.length, limit,
  });
  const U = {
    uGrow: { value: 1 }, uDist: { value: 3 }, uCut: { value: 0 }, uCutAt: { value: -9 }, uFog: { value: 0 }, uUnit: { value: plan.scale }, uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3(...plan.center) },
    uPal: { value: Array.from({ length: MAX_PAL }, () => new THREE.Vector3()) }, uPalN: { value: 1 }, uBg: { value: new THREE.Vector3() },
    uRes: { value: new THREE.Vector2(1, 1) }, uLine: { value: 0.1 }, uMinPx: { value: 1 }, uWide: { value: 1 }, uPulse: { value: 0 }, uPhase: { value: 0 },
    uSize: { value: 1 }, uSpin: { value: 0 }, uStyle: { value: -1 }, uLight: { value: 0.5 }, uLightDir: { value: lightDir },
    ...atlas,
  };
  const group = new THREE.Group();
  const made = [];
  const quad = () => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  const put = (g, name, n, size, fill) => {
    const a = new Float32Array(n * size);
    for (let i = 0; i < n; i++) a.set(fill(i), i * size);
    g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size));
  };
  const mesh = (g, n, opts) => {
    g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, ...opts });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    // o tamanho da imagem e a distância da câmera só se sabem na hora
    const eye = new THREE.Vector3();
    o.onBeforeRender = (r, s, cam) => {
      const t = r.getRenderTarget();
      if (t) U.uRes.value.set(t.width, t.height);
      else r.getDrawingBufferSize(U.uRes.value);
      const whole = cam.view?.enabled ? cam.view.fullHeight : U.uRes.value.y;
      U.uMinPx.value = Math.max(1, whole / 1000);
      U.uDist.value = eye.setFromMatrixPosition(cam.matrixWorld).length();
      U.uCutAt.value = U.uCut.value > 0.001 ? U.uDist.value - 1.05 + U.uCut.value * 2.1 : -9;
      m.uniformsNeedUpdate = true;
    };
    group.add(o);
    made.push(g, m);
    return o;
  };
  const S = plan.segs;
  const lg = quad();
  put(lg, 'iA', S.length, 3, (i) => S[i].a);
  put(lg, 'iB', S.length, 3, (i) => S[i].b);
  put(lg, 'iInfo', S.length, 4, (i) => [S[i].t0, S[i].t1, S[i].w, S[i].c]);
  put(lg, 'iArc', S.length, 2, (i) => [S[i].arc, S[i].id]);
  mesh(lg, S.length, { vertexShader: LINE_VERT, fragmentShader: LINE_FRAG });
  const T = amount > 0 ? plan.tiles : plan.tiles.slice(0, 6);
  const tg = quad();
  tg.attributes.position.array.forEach((v, i, a) => (a[i] = v / 2));
  put(tg, 'iPos', T.length, 3, (i) => T[i].p);
  put(tg, 'iInfo', T.length, 4, (i) => [T[i].ax, 0, T[i].size, T[i].c]);
  put(tg, 'iMore', T.length, 4, (i) => [T[i].icon < 0 ? T[i].icon : icons[T[i].icon * 4 + T[i].or], T[i].t, T[i].r, T[i].style]);
  put(tg, 'iLift', T.length, 1, (i) => [T[i].lift || 0]);
  mesh(tg, T.length, { vertexShader: TILE_VERT, fragmentShader: TILE_FRAG(iconGlsl), alphaToCoverage: true });

  const dur = (q) => Math.max(4, q.growDur);
  const touring = (q) => q.camMove === 'journey' && q.motion !== false;
  return {
    mesh: group,
    boundRadius: 1,
    // meia altura e meia largura, pra câmera encher o quadro
    fit: [(plan.height / 2) * plan.scale, plan.wide * plan.scale],
    counts: { lines: S.length, tiles: T.length },
    pose(time, q, still = false) {
      const D = dur(q);
      const ph = (((time / D) % 1) + 1) % 1;
      U.uGrow.value = still ? q.growAt : q.growCycle ? growCurve(ph) : 1.05;
      const cs = growColors(q.palette);
      cs.forEach((c, i) => U.uPal.value[i].set(...hex(c)));
      U.uPalN.value = cs.length;
      U.uBg.value.set(...hex(q.palette.bg));
      U.uFog.value = q.growFog;
      U.uLine.value = 0.1 * q.growLine;
      U.uSize.value = q.growSize;
      U.uStyle.value = { mix: -1, solid: 0, outline: 1, double: 2 }[q.growStyle] ?? -1;
      U.uLight.value = q.light;
      U.uSpin.value = q.growSpin && !still ? ph * 4 * Math.max(1, Math.round(D / 12)) + 1e-4 : 0;
      U.uPulse.value = q.growPulse && !still ? 1 : 0;
      U.uWide.value = q.growPulse && !still ? 1.9 : 1;
      U.uPhase.value = ph * Math.round(D * 0.5);
      U.uCut.value = touring(q) && !still ? growTour(q.growTour, ph).cut : q.growCut;
    },
    touring,
    camera: (time, q) => growTour(q.growTour, (((time / dur(q)) % 1) + 1) % 1),
    moving: (q) => q.motion !== false && (q.growCycle || q.growSpin || q.growPulse || touring(q)),
    period: dur,
    dispose() {
      group.parent?.remove(group);
      for (const x of made) x.dispose();
    },
  };
}
