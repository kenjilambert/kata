// Efeitos extras da aba Objeto, por cima do motor (engine.js):
//   • Mosaico de cubos — uma parede de cubinhos 3×3 cujas frentes juntas
//     formam uma imagem do Kata; cada cubo embaralha e se resolve numa onda.
//   • Cubo dentro de cubo — cada peça do cubo é ela mesma um cubinho girando.
//   • Raio X — só as arestas das peças (todas, até as de dentro), e o
//     objeto inteiro bem apagado por baixo.
//   • Mola e empurrar — as peças se afastam e voltam como mola, e o mouse
//     empurra as que estão perto dele.
// Tudo em InstancedMesh (milhares de peças sem pesar) e só com as cores do
// tema que o motor manda.
import * as THREE from '../../vendor/three/three.module.js';
import { FACE_BASIS } from './rubik.js';
import { createRng } from '../../core/seed.js';
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';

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

// ---- um cubo 3×3 de verdade, em miniatura (pro mosaico) ----
const ROT90 = [
  (v, d) => (d > 0 ? [v[0], -v[2], v[1]] : [v[0], v[2], -v[1]]),
  (v, d) => (d > 0 ? [v[2], v[1], -v[0]] : [-v[2], v[1], v[0]]),
  (v, d) => (d > 0 ? [-v[1], v[0], v[2]] : [v[1], -v[0], v[2]]),
];
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
function miniStates(moves) {
  const cubies = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) cubies.push({ home: [x, y, z], pos: [x, y, z], q: new THREE.Quaternion() });
  const snap = () => cubies.map((c) => ({ pos: [...c.pos], q: c.q.clone() }));
  const states = [snap()];
  const tq = new THREE.Quaternion();
  for (const mv of moves) {
    tq.setFromAxisAngle(AXES[mv.axis], (mv.dir * Math.PI) / 2);
    for (const c of cubies) {
      if (c.pos[mv.axis] !== mv.layer) continue;
      c.pos = ROT90[mv.axis](c.pos, mv.dir);
      c.q.premultiply(tq);
    }
    states.push(snap());
  }
  return { cubies, states };
}

// a imagem do mosaico: formas do Kata nas cores do tema, depois cada pixel
// vira a cor do tema mais perto (nada de meio-tom inventado)
function mosaicImage(px, p) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const pal = p.palette;
  const cols = pal.colors.length ? pal.colors : ['#f1eec0'];
  const pool = (p.iconPool || []).filter((k) => VIDEO_SHAPES.includes(k));
  const shapes = pool.length ? pool : ['quarterCircle', 'triangle', 'diamond', 'disc'];
  const pick = (i) => shapes[((i % shapes.length) + shapes.length) % shapes.length];
  const ORI = ['tl', 'tr', 'br', 'bl'];
  if (p.mosaicPic === 'pattern') {
    // um ladrilho do Azulejo a cada 3 cubos (9 pixels). Mosaico pequeno:
    // menos ladrilhos e maiores (2×2), senão a forma vira ruído
    ctx.fillStyle = pal.ink;
    ctx.fillRect(0, 0, px, px);
    const n = px >= 27 ? Math.round(px / 9) : px >= 12 ? 2 : 1;
    const cell = px / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = i + j;
        ctx.fillStyle = cols[(k + 1) % cols.length];
        ctx.fillRect(i * cell, j * cell, cell, cell);
        drawVideoShape(ctx, pick(p.mosaicShape + j), ORI[(i + 2 * j) % 4], i * cell + cell / 2, j * cell + cell / 2, cell, 1, k % 2 ? pal.ink : cols[k % cols.length]);
      }
  } else {
    // uma forma grande, com moldura de outra cor
    ctx.fillStyle = cols[1 % cols.length];
    ctx.fillRect(0, 0, px, px);
    const m = Math.max(1, Math.round(px / 12));
    ctx.fillStyle = pal.ink;
    ctx.fillRect(m, m, px - 2 * m, px - 2 * m);
    drawVideoShape(ctx, pick(p.mosaicShape), 'tl', px / 2, px / 2, px - 2 * m, 1, cols[0]);
  }
  const data = ctx.getImageData(0, 0, px, px).data;
  const choices = [pal.ink, ...cols].map((h) => {
    const c = new THREE.Color(h);
    return { hex: h, r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), c };
  });
  const out = [];
  for (let i = 0; i < px * px; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    let best = choices[0];
    let bd = Infinity;
    for (const ch of choices) {
      const d = (ch.r - r) ** 2 + (ch.g - g) ** 2 + (ch.b - b) ** 2;
      if (d < bd) (bd = d), (best = ch);
    }
    out.push(best.c);
  }
  return out;
}

// ---- Mosaico de cubos ----
export function buildMosaic(p) {
  const M = Math.max(2, Math.min(10, Math.round(p.mosaicN || 5)));
  const px = M * 3;
  const img = mosaicImage(px, p);
  const s = 2 / M; // passo entre cubos (a parede vai de -1 a 1)
  const u = (s * 0.98) / 3; // passo entre cubinhos (fresta pequena: de frente, a lateral não aparece)
  const sd = u * 0.06;
  const pal = p.palette;
  const cols = pal.colors.length ? pal.colors : ['#f1eec0'];
  // lados que não são a frente: cores do tema, o de trás na tinta
  const sideHex = [cols[1 % cols.length], cols[2 % cols.length], cols[3 % cols.length] || cols[0], cols[0], null, pal.ink];
  const ink = new THREE.Color(pal.ink);
  const L = Math.max(2, Math.min(10, Math.round((p.scramble || 8) / 2)));
  const cubes = [];
  const rngAll = createRng((p.seed || 1) * 31 + 7);
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      const rng = createRng(Math.floor(rngAll() * 1e9) + 1);
      const moves = [];
      let last = -1;
      for (let k = 0; k < L; k++) {
        let axis = Math.floor(rng() * 3);
        if (axis === last) axis = (axis + 1 + Math.floor(rng() * 2)) % 3;
        last = axis;
        moves.push({ axis, layer: Math.floor(rng() * 3) - 1, dir: rng() < 0.5 ? 1 : -1 });
      }
      const sim = miniStates(moves);
      const cx = -1 + s * (i + 0.5);
      const cy = 1 - s * (j + 0.5);
      const dist = Math.hypot(i - (M - 1) / 2, j - (M - 1) / 2);
      cubes.push({ i, j, center: new THREE.Vector3(cx, cy, 0), moves, sim, delay: dist * 0.35 });
    }
  // adesivos: os de fora de cada cubinho, com a cor de onde ele nasceu
  const stickerDefs = [];
  cubes.forEach((c, cubeIdx) =>
    c.sim.cubies.forEach((cb, ci) => {
      FACE_BASIS.forEach((b, fi) => {
        const a = b.n.findIndex((x) => x !== 0);
        if (cb.home[a] !== b.n[a]) return;
        let col;
        if (fi === 4) {
          const x = c.i * 3 + (cb.home[0] + 1);
          const y = c.j * 3 + (1 - cb.home[1]);
          col = img[y * px + x];
        } else col = new THREE.Color(sideHex[fi]);
        stickerDefs.push({ cube: c, cubeIdx, ci, fi, col });
      });
    }),
  );
  const box = new THREE.BoxGeometry(1, 1, 1);
  const bodies = instanced(box.clone(), flatMaterial(p.light), cubes.length * 26);
  const stickers = instanced(box.clone(), flatMaterial(p.light), stickerDefs.length);
  box.dispose();
  for (let k = 0; k < bodies.count; k++) bodies.setColorAt(k, ink);
  stickerDefs.forEach((d, k) => stickers.setColorAt(k, d.col));
  // cores fixas: sobem uma vez só (não a cada quadro)
  bodies.instanceColor.needsUpdate = stickers.instanceColor.needsUpdate = true;
  const locals = FACE_BASIS.map((_, fi) => stickerLocal(fi, u, sd, 0.88));
  const bodyScale = new THREE.Matrix4().makeScale(u * 0.97, u * 0.97, u * 0.97);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _t = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // matriz atual de cada cubinho (por cubo), criadas uma vez: o quadro só reescreve
  const cm = cubes.map((c) => c.sim.states[0].map(() => new THREE.Matrix4()));
  const HOLD_A = 1.8;
  const SCR = 0.5;
  const HOLD_B = 0.7;
  const PER = HOLD_A + L * SCR + HOLD_B + L;
  function poseCube(c, l, still, out) {
    let k = 0;
    let mv = null;
    let frac = 0;
    let sign = 1;
    if (!still) {
      if (l < HOLD_A) k = 0;
      else if ((l -= HOLD_A) < L * SCR) {
        const x = l / SCR;
        k = Math.floor(x);
        mv = c.moves[k];
        frac = ease(x - k);
      } else if ((l -= L * SCR) < HOLD_B) k = L;
      else {
        l -= HOLD_B;
        const i = Math.min(L - 1, Math.floor(l));
        k = L - i;
        mv = c.moves[L - 1 - i];
        frac = ease(Math.min(1, l - i));
        sign = -1;
      }
    }
    const st = c.sim.states[k];
    if (mv) _t.setFromAxisAngle(AXES[mv.axis], (sign * mv.dir * frac * Math.PI) / 2);
    st.forEach((cs, k2) => {
      _p.set(cs.pos[0], cs.pos[1], cs.pos[2]).multiplyScalar(u);
      _q.copy(cs.q);
      if (mv && cs.pos[mv.axis] === mv.layer) {
        _p.applyQuaternion(_t);
        _q.premultiply(_t);
      }
      _p.add(c.center);
      out[k2].compose(_p, _q, one);
    });
  }
  return {
    meshes: [bodies, stickers],
    boundRadius: 1.12, // a parede é plana e de frente: enquadra pela largura
    pose(t, params) {
      const still = !params.turnAnim;
      const tps = Math.max(0.05, params.turnSpeed || 1.5);
      cubes.forEach((c, ci) => {
        const l = (((t * tps - c.delay) % PER) + PER) % PER;
        poseCube(c, l, still, cm[ci]);
      });
      let b = 0;
      cubes.forEach((c, ci) => {
        cm[ci].forEach((m) => {
          _m.multiplyMatrices(m, bodyScale);
          bodies.setMatrixAt(b++, _m);
        });
      });
      stickerDefs.forEach((d, k) => {
        _m.multiplyMatrices(cm[d.cubeIdx][d.ci], locals[d.fi]);
        stickers.setMatrixAt(k, _m);
      });
      bodies.instanceMatrix.needsUpdate = true;
      stickers.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeMesh(bodies);
      disposeMesh(stickers);
    },
  };
}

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
