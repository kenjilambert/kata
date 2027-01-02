// Tinta que soma: o que Símbolos, Hachuras e Figuras têm em comum. As cores se
// misturam como na impressão (escurece) ou como na tela (clareia).
import * as THREE from '../../vendor/three/three.module.js';
import { relativeLuminance } from '../../core/color.js';
import { growColors } from './grow.js';
import { INK_MIX } from './inkState.js';

export const MAX_INK = 10;
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// nas Figuras são milhares de pontos juntos: no escuro estouram em branco e, com
// ponto cheio ou cor misturada, no claro viram preto. Nesses casos um cobre o outro
const crowded = (p, light) => p.shape === 'figures' && !(light && p.figMarks === 'signs' && p.figColor === 'parts' && p.figSize <= 1.3);
export const inkMode = (p) => {
  if (p.inkMix !== 'auto' && INK_MIX.includes(p.inkMix)) return p.inkMix;
  const light = relativeLuminance(p.palette.bg) > 0.18;
  return crowded(p, light) ? 'cover' : light ? 'darken' : 'lighten';
};

// na mistura que escurece, duas tintas escuras viram preto: fica só uma delas
export function inkColors(p) {
  const cs = growColors(p.palette);
  if (inkMode(p) !== 'darken') return cs;
  const dark = cs.filter((c) => relativeLuminance(c) < 0.07);
  const rest = cs.filter((c) => !dark.includes(c));
  return rest.length > 1 && dark.length ? [...rest, dark[0]] : cs;
}

export const INK_VERT = /* glsl */ `
uniform vec3 uPal[${MAX_INK}];
uniform float uPalN;
vec3 palette(float i) { return uPal[int(mod(floor(i + 0.5), uPalN) + 0.5)]; }
`;
// darken: multiplica num fundo branco que não aparece (o selo tira ele no fim)
export const INK_FRAG = /* glsl */ `
uniform float uMode;
void ink(vec3 c, float m) {
  if (m < 0.004) discard;
  gl_FragColor = uMode < 0.5 ? vec4(mix(vec3(1.0), c, m), m) : vec4(c * m, m);
}
`;

const FULL = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
const one = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation };

/** o grupo que recebe as malhas de tinta e cuida da mistura. */
export function inkGroup() {
  const group = new THREE.Group();
  const made = [];
  const U = { uPal: { value: Array.from({ length: MAX_INK }, () => new THREE.Vector3()) }, uPalN: { value: 1 }, uMode: { value: 0 } };
  const full = (frag, order, blend) => {
    const g = new THREE.PlaneGeometry(2, 2);
    const m = new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: frag, ...one, ...blend });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = order;
    group.add(o);
    made.push(g, m);
    return o;
  };
  const wipe = full('void main() { gl_FragColor = vec4(1.0, 1.0, 1.0, 0.0); }', -100, { blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor });
  const seal = full('void main() { gl_FragColor = vec4(0.0); }', 100, { blendSrc: THREE.ZeroFactor, blendDst: THREE.DstAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const inks = [];
  let mode = '';
  return {
    group,
    U,
    keep: (...x) => made.push(...x),
    add(geo, opts, order = 0) {
      const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...one, ...opts, uniforms: { ...U, ...opts.uniforms } });
      const o = new THREE.Mesh(geo, m);
      o.frustumCulled = false;
      o.renderOrder = order;
      group.add(o);
      made.push(geo, m);
      inks.push(m);
      mode = '';
      return o;
    },
    paint(p) {
      const cs = inkColors(p);
      cs.forEach((c, i) => U.uPal.value[i].set(...hex(c)));
      U.uPalN.value = cs.length;
      const now = inkMode(p);
      if (now === mode) return cs.length;
      mode = now;
      wipe.visible = seal.visible = now === 'darken';
      U.uMode.value = now === 'darken' ? 0 : 1;
      const [s, d] = now === 'darken' ? [THREE.DstColorFactor, THREE.ZeroFactor] : now === 'lighten' ? [THREE.OneFactor, THREE.OneMinusSrcColorFactor] : [THREE.OneFactor, THREE.OneMinusSrcAlphaFactor];
      // no fundo escuro fica a cor mais clara das duas: somar estourava tudo em branco
      const eq = now === 'lighten' ? THREE.MaxEquation : THREE.AddEquation;
      for (const m of inks) Object.assign(m, { blendEquation: eq, blendEquationAlpha: eq, blendSrc: s, blendDst: d, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, needsUpdate: true });
      return cs.length;
    },
    dispose() {
      group.parent?.remove(group);
      for (const x of made) x.dispose();
    },
  };
}

/** um quadradinho repetido n vezes; put(nome, tamanho, i => [...]) */
export function stamps(n) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  g.put = (name, size, fill) => {
    const a = new Float32Array(n * size);
    if (fill) for (let i = 0; i < n; i++) a.set(fill(i), i * size);
    const at = new THREE.InstancedBufferAttribute(a, size);
    if (!fill) at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, at);
    return at;
  };
  return g;
}

export const wrap1 = (x) => ((x % 1) + 1) % 1;
export const ease = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * x * (x * (x * 6 - 15) + 10));

// Os traços: cada símbolo é uma soma destes, com raio 1. Tudo é distância até a
// borda, então um desenho vira o outro sem corte.
export const FAM = { ring: 0, flower: 1, star: 2, dots: 3, squares: 4, rays: 5, cross: 6, drops: 7, disc: 8, diamonds: 9, arcs: 10, icon: 11 };
export const FAM_GLSL = /* glsl */ `
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float line2(float d, float w) { return w > 0.0 ? abs(d + w) - w : d; }
float fam(vec4 r, vec2 p, float beat) {
  float k = floor(r.x + 0.5), n = max(1.0, r.y), R = r.z, w = r.w, W = abs(w);
  float len = length(p);
  if (k < 0.5) return line2(len - R, w);
  if (k > 7.5 && k < 8.5) return len - R;
  if (k > 10.5) {
    vec2 u = p / R * 0.5 + 0.5;
    if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 0.05;
    float idx = r.y, cy = floor((idx + 0.5) / uAtlasN), cx = idx - cy * uAtlasN, inner = 1.0 - 2.0 * uAtlasPad;
    return (0.5 - textureLod(uAtlas, vec2((cx + uAtlasPad + u.x * inner) / uAtlasN, 1.0 - (cy + uAtlasPad + (1.0 - u.y) * inner) / uAtlasN), 0.0).a) * 0.05;
  }
  float s = 6.2831853 / n;
  float a = atan(p.y, p.x + 1e-6);
  a = mod(a + s * 0.5, s) - s * 0.5;
  vec2 q = len * vec2(cos(a), abs(sin(a)));
  if (k < 1.5) return line2(min(length(q - vec2(R * 0.64, 0.0)) - R * min(0.36, 0.7 * sin(min(s, 3.0) * 0.5)), len - R * 0.52), w);
  if (k < 2.5) {
    vec2 A = vec2(R, 0.0);
    float in_ = R * (n < 5.5 ? 0.34 : n < 7.5 ? 0.6 : 0.74);
    vec2 B = in_ * vec2(cos(s * 0.5), sin(s * 0.5));
    vec2 e = normalize(B - A);
    return line2(dot(q - A, vec2(e.y, -e.x)), w);
  }
  if (k < 3.5) { float b = min(R * sin(min(s, 3.0) * 0.5) * 0.62, W * 2.4); return length(q - vec2(R - b, 0.0)) - b; }
  if (k < 4.5) { float b = min(R * sin(min(s, 3.0) * 0.5) * 0.6, W * 2.2); vec2 e = abs(q - vec2(R - b, 0.0)) - b; return max(e.x, e.y); }
  if (k < 5.5) return length(q - vec2(clamp(q.x, R * 0.26, R - W * 0.7), 0.0)) - W * 0.7;
  if (k < 6.5) return length(q - vec2(clamp(q.x, 0.0, R - W * 1.3), 0.0)) - W * 1.3;
  if (k < 7.5) {
    // gotas: círculos que grudam quando chegam perto
    float o = n < 1.5 ? 0.0 : R * (0.34 + 0.3 * beat);
    float b = n < 1.5 ? R * 0.8 : min(R - o, R * (0.2 + 0.62 / n));
    float d = 9.0;
    for (int i = -1; i < 2; i++) { float t = float(i) * s; d = smin(d, length(vec2(len * cos(a), len * sin(a)) - o * vec2(cos(t), sin(t))) - b, 0.32 * R); }
    return line2(d, w);
  }
  if (k < 9.5) { float b = min(R * sin(min(s, 3.0) * 0.5) * 0.75, W * 2.8); vec2 e = abs(q - vec2(R - b, 0.0)); return (e.x + e.y - b) * 0.7071; }
  return max(abs(len - R + W) - W, len * abs(sin(a)) - R * sin(min(s, 3.0) * 0.5) * 0.62);
}
`;
