// Peças RECORTADAS: cada peça é um sólido convexo = planos (n·p ≤ d) ∩ a
// casca de fora (esfera, cilindro, cápsula, almofada) ou uma bolinha. É
// assim que os cubos de outros formatos são feitos de verdade: o mecanismo é
// o do cubo, e a forma de fora é esculpida por cima. Os cortes entre camadas
// continuam PLANOS, então uma camada da esfera gira em volta do eixo sem
// abrir fresta, e o cilindro, girado de lado, muda de forma (como o de
// verdade).
//
// Desenho: cada peça é uma caixa de instância (a caixa que envolve a peça);
// no fragment shader um raio sai da câmera, entra na região (planos +
// casca) e escreve a profundidade do ponto certo. Sem malha esculpida, sem
// adesivo esmagado na casca.
import * as THREE from '../../vendor/three/three.module.js';
import { PHOTO_VERT } from './photo.js';

export const MAX_PLANES = 12;
export const MAX_STICKERS = 3;
const T_STICK = 4; // primeiro texel dos adesivos
const T_PLANES = T_STICK + MAX_STICKERS * 2;
export const PIECE_W = T_PLANES + MAX_PLANES * 2;

// casca: 0 nenhuma, 1 elipsoide, 2 cilindro, 3 cápsula, 4 almofada (6 bolas)
export const SHELL = { none: 0, ellipsoid: 1, cylinder: 2, capsule: 3, pillow: 4 };

// ---- casca em JS (mesma conta do shader): dentro? ----
export function shellInside(sh, p, eps = 0) {
  const [x, y, z] = p;
  const A = sh.a;
  switch (sh.kind) {
    case SHELL.ellipsoid:
      return (x / A[0]) ** 2 + (y / A[1]) ** 2 + (z / A[2]) ** 2 <= 1 + eps;
    case SHELL.cylinder:
      return x * x + z * z <= A[0] * A[0] * (1 + eps) && Math.abs(y) <= A[1] * (1 + eps);
    case SHELL.capsule: {
      const cy = Math.max(-A[1], Math.min(A[1], y));
      return x * x + (y - cy) ** 2 + z * z <= A[0] * A[0] * (1 + eps);
    }
    case SHELL.pillow: {
      const [Rb] = A;
      for (let a = 0; a < 3; a++)
        for (const s of [1, -1]) {
          const c = [0, 0, 0];
          c[a] = -s * (Rb - sh.b[a]);
          if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 > Rb * Rb * (1 + eps)) return false;
        }
      return true;
    }
    default:
      return true;
  }
}

// caixa que envolve a casca
export function shellBox(sh) {
  switch (sh.kind) {
    case SHELL.ellipsoid:
      return [...sh.a];
    case SHELL.cylinder:
      return [sh.a[0], sh.a[1], sh.a[0]];
    case SHELL.capsule:
      return [sh.a[0], sh.a[1] + sh.a[0], sh.a[0]];
    case SHELL.pillow:
      return [...sh.b];
    default:
      return [9, 9, 9];
  }
}

// ponto mais longe do centro (enquadramento): busca por direções
export function shellRadius(sh) {
  if (sh.kind === SHELL.none) return 0;
  let best = 0;
  const B = Math.max(...shellBox(sh)) * 2;
  for (let i = 0; i < 400; i++) {
    const u = (i + 0.5) / 400;
    const th = Math.acos(1 - 2 * u);
    const ph = i * 2.399963;
    const d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    let lo = 0;
    let hi = B;
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2;
      if (shellInside(sh, d.map((x) => x * m))) lo = m;
      else hi = m;
    }
    best = Math.max(best, lo);
  }
  return best;
}

// cresce a casca (no cilindro e na cápsula, só o raio) até o miolo (os cubinhos de dentro) ficar todo dentro: uma
// esfera de raio 1 num 5×5 cortaria cubinhos de dentro, que não têm adesivo
export function fitShell(sh, coreCorner) {
  if (sh.kind === SHELL.none || sh.kind === SHELL.pillow) return sh;
  const corners = [];
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) corners.push([sx * coreCorner[0], sy * coreCorner[1], sz * coreCorner[2]]);
  let out = sh;
  for (let k = 0; k < 60 && !corners.every((c) => shellInside(out, c, -0.03)); k++) out = { ...out, a: out.a.map((v, i) => (sh.kind === SHELL.ellipsoid || i === 0 ? v * 1.03 : v)) };
  return out;
}

// ---- shaders ----
const VERT = /* glsl */ `
uniform highp sampler2D uPieces;
uniform bool uOrtho;
uniform vec3 uCamDir; // direção pra onde a câmera olha (mundo), câmera ortográfica
flat varying int vId;
varying vec3 vHome;
flat varying vec3 vCam;
flat varying vec3 vDir;
flat varying mat4 vMVP;
flat varying mat3 vRot;
flat varying vec3 vOff;
void main() {
  vId = gl_InstanceID;
  vec4 b0 = texelFetch(uPieces, ivec2(0, gl_InstanceID), 0);
  vec4 b1 = texelFetch(uPieces, ivec2(1, gl_InstanceID), 0);
  vec3 ph = b0.xyz + position * 2.0 * b1.xyz;
  vHome = ph;
  mat4 M = modelMatrix * instanceMatrix;
  mat4 Mi = inverse(M);
  vCam = (Mi * vec4(cameraPosition, 1.0)).xyz;
  vDir = normalize(mat3(Mi) * uCamDir);
  vMVP = projectionMatrix * viewMatrix * M;
  vRot = mat3(M);
  vOff = M[3].xyz;
  gl_Position = vMVP * vec4(ph, 1.0);
}
`;

const FRAG = (ICON_GLSL, FINISH_GLSL) => /* glsl */ `
uniform highp sampler2D uPieces;
uniform bool uOrtho;
uniform int uShell;
uniform vec4 uShellA;
uniform vec3 uShellB;
uniform vec3 uFaceN[6];
uniform vec3 uFaceU[6];
uniform vec3 uFaceV[6];
uniform vec3 uInk;
uniform float uGap;
uniform float uSeam; // fio de tinta (mundo) onde a peça encosta na vizinha
uniform float uLineW;
uniform float uIconStrength;
uniform float uFinishCells;
uniform float uLight;
uniform vec3 uLightDir;
uniform highp sampler2DArray uPhoto;
uniform float uPhotoOn;
uniform vec3 uPal[10];
${PHOTO_VERT}
${ICON_GLSL}
${FINISH_GLSL}
flat varying int vId;
varying vec3 vHome;
flat varying vec3 vCam;
flat varying vec3 vDir;
flat varying mat4 vMVP;
flat varying mat3 vRot;
flat varying vec3 vOff;
// figura impossível: regiões redondas na tela (x, y, raio), cada uma com a
// própria cópia das peças. Fora delas vale a cópia 0
uniform int uSpotN;
uniform vec3 uSpot[8];
uniform vec3 uSpotX;
uniform vec3 uSpotY;

vec4 px(int k) { return texelFetch(uPieces, ivec2(k, vId), 0); }

// esfera: intervalo [t0, t1] do raio dentro
bool ballHit(vec3 o, vec3 d, vec3 c, float r, out float t0, out float t1) {
  vec3 oc = o - c;
  float b = dot(oc, d);
  float h = b * b - dot(oc, oc) + r * r;
  if (h < 0.0) return false;
  h = sqrt(h);
  t0 = -b - h;
  t1 = -b + h;
  return true;
}
// cilindro infinito em y, raio r
bool cylHit(vec3 o, vec3 d, float r, out float t0, out float t1) {
  float a = d.x * d.x + d.z * d.z;
  float c = o.x * o.x + o.z * o.z - r * r;
  if (a < 1e-9) { if (c > 0.0) return false; t0 = -1e9; t1 = 1e9; return true; }
  float b = o.x * d.x + o.z * d.z;
  float h = b * b - a * c;
  if (h < 0.0) return false;
  h = sqrt(h);
  t0 = (-b - h) / a;
  t1 = (-b + h) / a;
  return true;
}
bool slabY(vec3 o, vec3 d, float hy, out float t0, out float t1, out float s0) {
  if (abs(d.y) < 1e-9) { if (abs(o.y) > hy) return false; t0 = -1e9; t1 = 1e9; s0 = 0.0; return true; }
  float a = (-hy - o.y) / d.y;
  float b = (hy - o.y) / d.y;
  t0 = min(a, b);
  t1 = max(a, b);
  s0 = d.y > 0.0 ? -1.0 : 1.0;
  return true;
}

// casca global: entrada, saída e a normal na entrada
bool shellHit(vec3 o, vec3 d, out float t0, out float t1, out vec3 n0) {
  if (uShell == 1) {
    vec3 A = uShellA.xyz;
    vec3 oo = o / A;
    vec3 dd = d / A;
    float a = dot(dd, dd);
    float b = dot(oo, dd);
    float c = dot(oo, oo) - 1.0;
    float h = b * b - a * c;
    if (h < 0.0) return false;
    h = sqrt(h);
    t0 = (-b - h) / a;
    t1 = (-b + h) / a;
    vec3 p = o + d * t0;
    n0 = normalize(p / (A * A));
    return true;
  }
  if (uShell == 2) {
    float c0, c1, y0, y1, sy;
    if (!cylHit(o, d, uShellA.x, c0, c1)) return false;
    if (!slabY(o, d, uShellA.y, y0, y1, sy)) return false;
    t0 = max(c0, y0);
    t1 = min(c1, y1);
    if (t0 > t1) return false;
    vec3 p = o + d * t0;
    n0 = c0 >= y0 ? normalize(vec3(p.x, 0.0, p.z)) : vec3(0.0, sy, 0.0);
    return true;
  }
  if (uShell == 3) {
    // cápsula = cilindro (|y| ≤ c) ∪ duas bolas: convexa, então a entrada é
    // a menor das entradas e a saída a maior das saídas
    float R = uShellA.x;
    float cy = uShellA.y;
    bool any = false;
    t0 = 1e9;
    t1 = -1e9;
    float a0, a1, b0, b1, s;
    if (cylHit(o, d, R, a0, a1) && slabY(o, d, cy, b0, b1, s)) {
      float e0 = max(a0, b0);
      float e1 = min(a1, b1);
      if (e0 <= e1) { any = true; t0 = e0; t1 = e1; n0 = vec3(1.0, 0.0, 0.0); }
    }
    for (int k = 0; k < 2; k++) {
      vec3 c = vec3(0.0, k == 0 ? cy : -cy, 0.0);
      if (ballHit(o, d, c, R, a0, a1)) {
        any = true;
        if (a0 < t0) t0 = a0;
        t1 = max(t1, a1);
      }
    }
    if (!any) return false;
    vec3 p = o + d * t0;
    vec3 q = vec3(0.0, clamp(p.y, -cy, cy), 0.0);
    n0 = normalize(p - q);
    return true;
  }
  if (uShell == 4) {
    // almofada: 6 bolas grandes, cada lado estufa pra fora
    float Rb = uShellA.x;
    t0 = -1e9;
    t1 = 1e9;
    for (int a = 0; a < 3; a++) {
      for (int s = 0; s < 2; s++) {
        float sg = s == 0 ? 1.0 : -1.0;
        vec3 c = vec3(0.0);
        c[a] = -sg * (Rb - uShellB[a]);
        float b0, b1;
        if (!ballHit(o, d, c, Rb, b0, b1)) return false;
        if (b0 > t0) { t0 = b0; n0 = normalize(o + d * b0 - c); }
        t1 = min(t1, b1);
      }
    }
    return t0 <= t1;
  }
  return false;
}

void main() {
  vec3 o;
  vec3 d;
  if (uOrtho) { d = vDir; o = vHome - d * 50.0; }
  else { o = vCam; d = normalize(vHome - vCam); }
  vec4 h2 = px(2);
  int np = int(h2.x + 0.5);
  float tN = -1e9;
  float tF = 1e9;
  vec3 nN = vec3(0.0, 0.0, 1.0);
  float fN = -1.0; // -1 corte (tinta), -2 casca, ≥0 lado de fora (adesivo)
  for (int i = 0; i < ${MAX_PLANES}; i++) {
    if (i >= np) break;
    vec4 pl = px(${T_PLANES} + i * 2);
    float face = px(${T_PLANES} + i * 2 + 1).x;
    float dn = dot(pl.xyz, d);
    // cortes entre peças passam um fio (0,002) pro lado do vizinho: as duas
    // peças se encostam sem fresta (sem isso, sobrava um tracejado entre elas)
    float on = dot(pl.xyz, o) - pl.w - (face < 0.0 ? 0.002 : 0.0);
    if (abs(dn) < 1e-8) { if (on > 0.0) discard; continue; }
    float t = -on / dn;
    if (dn < 0.0) { if (t > tN) { tN = t; nN = pl.xyz; fN = face; } }
    else tF = min(tF, t);
  }
  vec3 uvc = px(3).xyz;
  float uvs = px(3).w;
  // casca: a global (h2.y = 1) ou uma bolinha só desta peça (h2.y = 2)
  if (h2.y > 1.5) {
    float b0, b1;
    if (!ballHit(o, d, uvc, h2.z, b0, b1)) discard;
    if (b0 > tN) { tN = b0; nN = normalize(o + d * b0 - uvc); fN = -2.0; }
    tF = min(tF, b1);
  } else if (h2.y > 0.5 && uShell > 0) {
    float s0, s1;
    vec3 sn;
    if (!shellHit(o, d, s0, s1, sn)) discard;
    if (s0 > tN) { tN = s0; nN = sn; fN = -2.0; }
    tF = min(tF, s1);
  }
  if (tN > tF) discard;
  vec3 p = o + d * tN;
  // derivadas do ponto (contínuas na peça toda): a foto lê com elas
  vec3 pdx = dFdx(p);
  vec3 pdy = dFdy(p);

  // qual adesivo: no plano de fora, o daquele lado; na casca, o lado da
  // peça que mais aponta pra cá (na bolinha, a partir do centro dela)
  int slot = -1;
  if (fN >= 0.0) {
    for (int s = 0; s < ${MAX_STICKERS}; s++) if (abs(px(${T_STICK} + s * 2).x - fN) < 0.5) slot = s;
  } else if (fN < -1.5) {
    vec3 q = h2.y > 1.5 ? p - uvc : p / max(uShellB, vec3(0.001));
    float best = -1e9;
    for (int s = 0; s < ${MAX_STICKERS}; s++) {
      float fi = px(${T_STICK} + s * 2).x;
      if (fi < -0.5) continue;
      float sc = dot(q, uFaceN[int(fi + 0.5)]);
      if (sc > best) { best = sc; slot = s; }
    }
  }
  vec3 nW = normalize(vRot * nN);
  vec3 col = uInk;
  int pf = slot >= 0 ? int(px(${T_STICK} + slot * 2).x + 0.5) : 0;
  vec3 pa = photoAt(pf, p);
  vec3 pic = textureGrad(uPhoto, vec3(clamp(pa.xy, 0.0, 1.0), pa.z), photoAt(pf, p + pdx).xy - pa.xy, photoAt(pf, p + pdy).xy - pa.xy).rgb;
  if (slot >= 0) {
    vec4 st = px(${T_STICK} + slot * 2);
    vec3 base = uPhotoOn > 0.5 ? pic : px(${T_STICK} + slot * 2 + 1).rgb;
    vec3 mark = st.w < -0.5 ? uPal[int(-st.w - 0.5)] : uInk;
    int fi = int(st.x + 0.5);
    vec3 rel = p - uvc;
    vec2 uv = vec2(dot(rel, uFaceU[fi]), dot(rel, uFaceV[fi])) / uvs + 0.5;
    col = mix(uInk, base, finishMask(st.w, uv));
    if (st.y >= 0.0) col = mix(col, mark, iconMask(st.y, uv, st.z) * uIconStrength);
    col = mix(col, uInk, lineMask(uv, uLineW));
    if (uGap > 0.0) {
      float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
      float aa = fwidth(e) * 0.75;
      col = mix(uInk, col, smoothstep(uGap * 0.5 - aa, uGap * 0.5 + aa, e));
    }
    if (uSeam > 0.0) {
      float e = 1e9;
      for (int i = 0; i < ${MAX_PLANES}; i++) {
        if (i >= np) break;
        if (px(${T_PLANES} + i * 2 + 1).x >= 0.0) continue;
        vec4 pl = px(${T_PLANES} + i * 2);
        e = min(e, (pl.w - dot(pl.xyz, p)) / length(pl.xyz));
      }
      float aa = fwidth(e) * 0.75;
      col = mix(uInk, col, smoothstep(uSeam - aa, uSeam + aa, e));
    }
    float lam = max(dot(nW, uLightDir), 0.0);
    col *= mix(1.0, 0.55 + 0.6 * lam, uLight);
  }
  if (uSpotN > 0) {
    vec3 w = vRot * p + vOff;
    vec2 q = vec2(dot(w, uSpotX), dot(w, uSpotY));
    int mine = 0;
    float best = 1e9;
    for (int i = 0; i < 8; i++) {
      if (i >= uSpotN) break;
      float e = distance(q, uSpot[i].xy);
      if (e < uSpot[i].z && e < best) { best = e; mine = i + 1; }
    }
    if (mine != int(px(0).w + 0.5)) discard;
  }
  vec4 clip = vMVP * vec4(p, 1.0);
  gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createCarvedMaterial(shared, ICON_GLSL, FINISH_GLSL, lightDir) {
  const uniforms = {
    ...shared,
    uPieces: { value: null },
    uOrtho: { value: false },
    uCamDir: { value: new THREE.Vector3(0, 0, -1) },
    uShell: { value: 0 },
    uShellA: { value: new THREE.Vector4(1, 1, 1, 0) },
    uShellB: { value: new THREE.Vector3(1, 1, 1) },
    uFaceN: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uFaceU: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uFaceV: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
    uGap: { value: 0 },
    uSeam: { value: 0 },
    uLight: { value: 0.5 },
    uLightDir: { value: lightDir.clone() },
    uSpotN: { value: 0 },
    uSpot: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uSpotX: { value: new THREE.Vector3(1, 0, 0) },
    uSpotY: { value: new THREE.Vector3(0, 1, 0) },
  };
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG(ICON_GLSL, FINISH_GLSL) });
}

// pieces: [{ box: [cx,cy,cz, hx,hy,hz], planes: [{n,d,face}], ball: r|0,
//   useShell: bool, uv: [cx,cy,cz,size], stickers: [{fi, icon, iconScale,
//   finish, color: THREE.Color}] }]
export function createCarvedMesh(pieces, material) {
  const count = pieces.length;
  const data = new Float32Array(PIECE_W * Math.max(1, count) * 4);
  const put = (row, k, a, b, c, d) => data.set([a, b, c, d], (row * PIECE_W + k) * 4);
  pieces.forEach((pc, i) => {
    put(i, 0, pc.box[0], pc.box[1], pc.box[2], pc.spot || 0);
    put(i, 1, pc.box[3], pc.box[4], pc.box[5], 0);
    put(i, 2, pc.planes.length, pc.ball ? 2 : pc.useShell ? 1 : 0, pc.ball || 0, 0);
    put(i, 3, pc.uv[0], pc.uv[1], pc.uv[2], pc.uv[3]);
    for (let s = 0; s < MAX_STICKERS; s++) {
      const st = pc.stickers[s];
      if (st) {
        put(i, T_STICK + s * 2, st.fi, st.icon, st.iconScale, st.finish);
        put(i, T_STICK + s * 2 + 1, st.color.r, st.color.g, st.color.b, 0);
      } else put(i, T_STICK + s * 2, -1, -1, 1, 0);
    }
    pc.planes.slice(0, MAX_PLANES).forEach((pl, k) => {
      put(i, T_PLANES + k * 2, pl.n[0], pl.n[1], pl.n[2], pl.d);
      put(i, T_PLANES + k * 2 + 1, pl.face, 0, 0, 0);
    });
  });
  const tex = new THREE.DataTexture(data, PIECE_W, Math.max(1, count), THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  const mat = material.clone();
  mat.uniforms = { ...material.uniforms, uPieces: { value: tex } };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.count = count;
  mesh.frustumCulled = false;
  mesh.userData.carvedTex = tex;
  return mesh;
}
