// Efeitos extras da aba Objeto, por cima do motor (engine.js):
//   • Cubo dentro de cubo — cada peça do cubo é ela mesma um cubinho girando.
//   • Raio X — só as arestas das peças (todas, até as de dentro), e o
//     objeto inteiro bem apagado por baixo.
//   • Mola e empurrar — as peças se afastam e voltam como mola, e o mouse
//     empurra as que estão perto dele.
// Tudo em InstancedMesh (milhares de peças sem pesar) e só com as cores do
// tema que o motor manda.
import * as THREE from '../../vendor/three/three.module.js';
import { FACE_BASIS } from './rubik.js';

const LIGHT = new THREE.Vector3(0.45, 0.85, 0.6).normalize();
const ease = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);

// material liso com a mesma luz do motor (shadeFor), cor por instância
const FLAT_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vColor;
void main() {
  #ifdef USE_INSTANCING_COLOR
    vColor = instanceColor;
  #else
    vColor = vec3(1.0);
  #endif
  vN = mat3(instanceMatrix) * normal;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;
const FLAT_FRAG = /* glsl */ `
uniform vec3 uLightDir;
uniform float uLight;
varying vec3 vN;
varying vec3 vColor;
void main() {
  float lam = max(0.0, dot(normalize(vN), uLightDir));
  vec3 c = vColor * (1.0 + ((0.55 + 0.6 * lam) - 1.0) * uLight);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;
function flatMaterial(light) {
  return new THREE.ShaderMaterial({
    uniforms: { uLightDir: { value: LIGHT.clone() }, uLight: { value: light } },
    vertexShader: FLAT_VERT,
    fragmentShader: FLAT_FRAG,
  });
}
function instanced(geo, mat, count) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  m.count = count;
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 3), 3);
  m.frustumCulled = false;
  return m;
}
function disposeMesh(m) {
  if (!m) return;
  m.parent?.remove(m);
  m.geometry.dispose();
  m.material.dispose();
  m.dispose?.();
}

// matriz do adesivo de um lado, no referencial de uma peça de lado `u`
function stickerLocal(fi, u, sd, fill) {
  const b = FACE_BASIS[fi];
  const n = new THREE.Vector3(...b.n);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...b.u), new THREE.Vector3(...b.v), n);
  const rot = new THREE.Quaternion().setFromRotationMatrix(basis);
  return new THREE.Matrix4().compose(n.multiplyScalar(u / 2 + sd / 2), rot, new THREE.Vector3(u * fill, u * fill, sd));
}

const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

// ---- Cubo dentro de cubo ----
// parent(i): matriz que leva a caixa unitária até a peça i (como está agora)
// colorOf(i): cor de cada lado da peça i, ou null onde não tem adesivo
export function buildFractal({ count, parent, colorOf, ink, light, n: want }) {
  // até ~4000 cubinhos: acima disso cai pra 2×2 pra não pesar
  const n = count * want ** 3 > 4000 ? 2 : want;
  const half = (n - 1) / 2;
  const cells = [];
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) cells.push([x - half, y - half, z - half]);
  const u = 1 / n;
  const defs = [];
  for (let i = 0; i < count; i++) {
    const faces = colorOf(i);
    cells.forEach((c, ci) => {
      FACE_BASIS.forEach((b, fi) => {
        const a = b.n.findIndex((x) => x !== 0);
        if (c[a] !== b.n[a] * half || !faces[fi]) return;
        defs.push({ i, ci, fi, col: faces[fi] });
      });
    });
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bodies = instanced(box.clone(), flatMaterial(light), count * cells.length);
  const stickers = instanced(box.clone(), flatMaterial(light), defs.length);
  box.dispose();
  const inkC = new THREE.Color(ink);
  for (let k = 0; k < bodies.count; k++) bodies.setColorAt(k, inkC);
  defs.forEach((d, k) => stickers.setColorAt(k, d.col));
  bodies.instanceColor.needsUpdate = stickers.instanceColor.needsUpdate = true;
  const locals = FACE_BASIS.map((_, fi) => stickerLocal(fi, u * 0.94, u * 0.04, 0.86));
  const bodyScale = new THREE.Matrix4().makeScale(u * 0.94, u * 0.94, u * 0.94);
  const _P = new THREE.Matrix4();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // uma matriz por casa, reusada a cada quadro (antes: milhares de clones por quadro)
  const mini = cells.map(() => new THREE.Matrix4());
  const IDQ = new THREE.Quaternion();
  return {
    meshes: [bodies, stickers],
    n,
    pose(t, tps, moving) {
      let b = 0;
      let k = 0;
      for (let i = 0; i < count; i++) {
        parent(i, _P);
        // cada peça gira uma camada de dentro 4 vezes (uma volta inteira,
        // então emenda sem pulo), depois outro eixo
        const tt = moving ? t * tps * 0.7 + i * 0.37 : 0;
        const cyc = Math.floor(tt / 4);
        const slot = Math.floor(tt - cyc * 4);
        const f = tt - Math.floor(tt);
        const ang = moving ? ((slot + ease(Math.min(1, f / 0.6))) * Math.PI) / 2 : 0;
        const axis = (i + cyc) % 3;
        const layer = ((i * 5 + cyc * 7) % n) - half;
        _q.setFromAxisAngle(AXES[axis], ang);
        cells.forEach((c, ci) => {
          _p.set(c[0], c[1], c[2]).multiplyScalar(u);
          const turn = Math.abs(c[axis] - layer) < 0.01;
          if (turn) _p.applyQuaternion(_q);
          _m.compose(_p, turn ? _q : IDQ, one).premultiply(_P);
          mini[ci].copy(_m);
          bodies.setMatrixAt(b++, _m.multiply(bodyScale));
        });
        while (k < defs.length && defs[k].i === i) {
          const d = defs[k];
          stickers.setMatrixAt(k, _m.multiplyMatrices(mini[d.ci], locals[d.fi]));
          k++;
        }
      }
      bodies.instanceMatrix.needsUpdate = true;
      stickers.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeMesh(bodies);
      disposeMesh(stickers);
    },
  };
}

// ---- Raio X: as arestas de cada peça, todas, sem esconder as de dentro ----
const XRAY_VERT = /* glsl */ `
attribute mat4 aIM;
#ifdef HOME
attribute vec4 aHome0;
attribute vec4 aHome1;
attribute vec4 aHome2;
attribute vec4 aHome3;
#endif
#ifdef INST_COLOR
attribute vec3 aCol;
#endif
uniform vec3 uColor;
varying vec3 vColor;
void main() {
  vec4 p = vec4(position, 1.0);
  #ifdef HOME
  p = mat4(aHome0, aHome1, aHome2, aHome3) * p;
  #endif
  #ifdef INST_COLOR
  vColor = aCol;
  #else
  vColor = uColor;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * aIM * p;
}
`;
const XRAY_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor, 1.0);
  #include <colorspace_fragment>
}
`;
export function createXray() {
  const cache = new Map(); // mesh -> { lines, count }
  const group = new THREE.Group();
  function linesFor(mesh, fixedColor) {
    let e = cache.get(mesh);
    if (e && e.count === mesh.count) {
      if (fixedColor) e.lines.material.uniforms.uColor.value.set(fixedColor);
      return e.lines;
    }
    if (e) drop(mesh);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', edges.getAttribute('position'));
    geo.setAttribute('aIM', mesh.instanceMatrix);
    const home = !!mesh.geometry.attributes.aHome0;
    if (home) for (let c = 0; c < 4; c++) geo.setAttribute('aHome' + c, mesh.geometry.attributes['aHome' + c]);
    const instCol = !fixedColor && mesh.instanceColor;
    if (instCol) geo.setAttribute('aCol', mesh.instanceColor);
    geo.instanceCount = mesh.count;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(fixedColor || '#ffffff') } },
      vertexShader: XRAY_VERT,
      fragmentShader: XRAY_FRAG,
      defines: { ...(home ? { HOME: 1 } : {}), ...(instCol ? { INST_COLOR: 1 } : {}) },
      depthTest: false,
      depthWrite: false,
      transparent: true,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    e = { lines, count: mesh.count };
    cache.set(mesh, e);
    return lines;
  }
  function drop(mesh) {
    const e = cache.get(mesh);
    if (!e) return;
    e.lines.parent?.remove(e.lines);
    e.lines.material.dispose();
    cache.delete(mesh);
  }
  return {
    // targets: [{ mesh, color? }]. Monta o grupo de linhas pra este quadro
    group(targets) {
      group.clear();
      const alive = new Set(targets.map((tg) => tg.mesh));
      [...cache.keys()].forEach((m) => !alive.has(m) && drop(m));
      targets.forEach((tg) => {
        const l = linesFor(tg.mesh, tg.color);
        l.geometry.instanceCount = tg.mesh.count;
        group.add(l);
      });
      return group;
    },
    dispose() {
      [...cache.keys()].forEach(drop);
    },
  };
}

// ---- mola: quanto a peça está afastada em cada instante (0 a 1) ----
// sai rápido, volta e balança, para; e de novo. Período em segundos.
export function springAt(t, period = 3.4) {
  const u = ((t % period) + period) % period;
  const out = 0.32;
  if (u < out) {
    const f = u / out;
    return 1 - (1 - f) ** 3;
  }
  const w = u - out;
  return Math.exp(-4.2 * w) * Math.cos(9 * w);
}

// ---- empurrar com o mouse: cada peça tem a sua mola ----
export function createPush() {
  let mouse = null; // [x, y] em -1..1 (tela), ou null fora
  let aspect = 1;
  const cur = new Map();
  const vel = new Map();
  let busy = false;
  const _v = new THREE.Vector3();
  return {
    setPointer(x, y, inside, asp) {
      mouse = inside ? [x, y] : null;
      aspect = asp || 1;
    },
    // começa um quadro
    frame() {
      busy = false;
    },
    // desloca `pos` (no referencial do objeto) pra longe do mouse
    apply(key, pos, dir, worldMatrix, camera, amount) {
      let target = 0;
      if (mouse) {
        _v.copy(pos).applyMatrix4(worldMatrix).project(camera);
        const d = Math.hypot((_v.x - mouse[0]) * aspect, _v.y - mouse[1]);
        target = amount * Math.exp(-((d / 0.42) ** 2));
      }
      let c = cur.get(key) || 0;
      let v = vel.get(key) || 0;
      v = (v + (target - c) * 0.16) * 0.8;
      c += v;
      cur.set(key, c);
      vel.set(key, v);
      // ocupado só enquanto a mola anda: parada no alvo (mouse quieto) não
      // conta, senão o quadro seguia a 60 fps com o mouse parado em cima
      if (Math.abs(target - c) > 1e-4 || Math.abs(v) > 1e-4) busy = true;
      if (c) pos.addScaledVector(dir, c);
    },
    // só enquanto alguma mola anda; mouse parado não força quadro (mexer já marca dirty)
    busy: () => busy,
    reset() {
      cur.clear();
      vel.clear();
    },
  };
}

// ---- fundo Avesso: parede de cubos isométricos que viram do avesso ----
// Cada hexágono é um cubo de três faces (clara em cima, cor do lado, tinta
// do outro). Uma mancha que anda decide quais aparecem vistos de baixo.
function vHash(x, y, s) {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
function vNoise(x, y, s) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = vHash(ix, iy, s);
  const b = vHash(ix + 1, iy, s);
  const c = vHash(ix, iy + 1, s);
  const d = vHash(ix + 1, iy + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// opts: { cols, light, sides: [cores], ink, t, seed, shapes: [chaves], drawShape(ctx, key, ori, color) }
export function drawIsoCubes(ctx, w, h, o) {
  const s = w / Math.min(40, Math.max(3, o.cols));
  const r = s / Math.sqrt(3);
  const dy = s * Math.sqrt(3);
  const V = (deg) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
  const vR = V(-30);
  const vT = V(-90);
  const vL = V(-150);
  const vBR = V(30);
  const vB = V(90);
  const vBL = V(150);
  const paths = new Map();
  const path = (c) => {
    let p = paths.get(c);
    if (!p) paths.set(c, (p = new Path2D()));
    return p;
  };
  const quad = (p, x, y, a, b, c, k) => {
    p.moveTo(x, y);
    p.lineTo(x + k * a[0], y + k * a[1]);
    p.lineTo(x + k * b[0], y + k * b[1]);
    p.lineTo(x + k * c[0], y + k * c[1]);
    p.closePath();
  };
  const tops = [];
  const f = 1.2 / Math.min(40, Math.max(3, o.cols)) * 4;
  const rows = Math.ceil(h / dy) + 1;
  const cols = Math.ceil(w / s) + 1;
  for (let j = -1; j <= rows; j++)
    for (let half = 0; half < 2; half++)
      for (let i = -1; i <= cols; i++) {
        const x = (i + half * 0.5) * s;
        const y = (j + half * 0.5) * dy;
        const row = 2 * j + half;
        const n = vNoise(x / s * f + o.t * 0.35, y / s * f - o.t * 0.22, o.seed);
        const k = n > 0.5 ? -1 : 1; // -1: visto de baixo
        const side = o.sides[((row % o.sides.length) + o.sides.length) % o.sides.length];
        quad(path(o.light), x, y, vR, vT, vL, k);
        quad(path(side), x, y, vB, vBL, vL, k);
        quad(path(o.ink), x, y, vR, vBR, vB, k);
        if (o.shapes?.length) tops.push([x, y, k, row, i]);
      }
  // costura: cada face um pouco maior, sem fresta entre elas
  for (const [c, p] of paths) {
    ctx.fillStyle = c;
    ctx.strokeStyle = c;
    ctx.lineWidth = Math.max(0.6, s * 0.01);
    ctx.fill(p);
    ctx.stroke(p);
  }
  // formas na face de cima, deitadas no losango
  if (tops.length) {
    ctx.save();
    const base = ctx.getTransform();
    for (const [x, y, k, row, i] of tops) {
      const key = o.shapes[Math.abs(row * 7 + i * 3) % o.shapes.length];
      const ori = ['tl', 'tr', 'br', 'bl'][Math.abs(row + i) % 4];
      ctx.setTransform(base.multiply(new DOMMatrix([k * vR[0], k * vR[1], k * vL[0], k * vL[1], x, y])));
      o.drawShape(ctx, key, ori, o.shapeColor);
    }
    ctx.restore();
  }
}
