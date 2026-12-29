// Parede de cubos: vários cubos mágicos 3×3 lado a lado, de frente (mural) ou
// em isométrico (escada de cubos que ladrilha a tela). Cada cubo embaralha e
// se resolve de verdade (rubik.js); juntos, resolvidos, formam a imagem.
//
// Uma instância por cubinho (26 por cubo). O adesivo é pintado no shader: a
// cor, a forma ou o pedaço da foto de cada lado vêm de uma textura de dados,
// sempre pela posição RESOLVIDA. Por quadro só sobem as matrizes, e só dos
// cubos que estão girando.
import * as THREE from '../../vendor/three/three.module.js';
import { FACE_AXIS, FACE_SIGN, FACE_BASIS, createCube, applyMove } from './rubik.js';
import { createRng } from '../../core/seed.js';
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';
import { GLYPH_W, GLYPH_H, glyphFor } from '../type/glyphs.js';
import { MAX_PAL, photoPalette, photoCells, sourceFor, cropRect } from './photo.js';

// 400 cubos = 10.400 peças e 21.600 adesivos
export const MAX_CUBES = 400;
const PIECES = 26;
const ease = (f) => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
const LIGHT = new THREE.Vector3(0.45, 0.85, 0.6).normalize();
// eixos da tela vistos de (1,1,1)
const ISO_R = new THREE.Vector3(1, 0, -1).normalize();
const ISO_U = new THREE.Vector3(-1, 2, -1).normalize();

const VERT = /* glsl */ `
uniform highp sampler2D uCells;
uniform int uCellsW;
uniform vec3 uPal[${MAX_PAL}];
uniform float uU;
uniform vec3 uPR;
uniform vec3 uPU;
uniform vec2 uPHalf;
uniform vec4 uCrop;
attribute vec3 aHome;
varying vec2 vUv;
varying vec3 vN;
varying vec2 vPh;
flat varying vec3 vBg;
flat varying vec3 vFg;
flat varying vec2 vKind; // x: 0 tinta, 1 cor, 2 foto; y: ícone
void main() {
  int f = normal.x > 0.5 ? 0 : normal.x < -0.5 ? 1 : normal.y > 0.5 ? 2 : normal.y < -0.5 ? 3 : normal.z > 0.5 ? 4 : 5;
  int idx = gl_InstanceID * 6 + f;
  vec4 d = texelFetch(uCells, ivec2(idx % uCellsW, idx / uCellsW), 0);
  vKind = vec2(d.x, d.w);
  vBg = uPal[int(d.y + 0.5)];
  vFg = uPal[int(max(d.z, 0.0) + 0.5)];
  vUv = uv;
  vN = mat3(instanceMatrix) * normal;
  vec3 h = aHome + position * uU;
  vec2 q = vec2(dot(h, uPR), dot(h, uPU)) / uPHalf * 0.5 + 0.5;
  vPh = uCrop.xy + vec2(q.x, 1.0 - q.y) * uCrop.zw;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`;
const FRAG = /* glsl */ `
uniform highp sampler2DArray uPhoto;
uniform sampler2D uAtlas;
uniform float uAtlasN;
uniform float uAtlasPad;
uniform vec3 uInk;
uniform vec3 uLightDir;
uniform float uLight;
varying vec2 vUv;
varying vec3 vN;
varying vec2 vPh;
flat varying vec3 vBg;
flat varying vec3 vFg;
flat varying vec2 vKind;
void main() {
  // tudo que lê textura fica fora de if, com a derivada na mão
  const float EDGE = 0.045;
  vec2 iuv = clamp((vUv - 0.5) / (1.0 - 2.0 * EDGE) + 0.5, 0.0, 1.0);
  vec2 dx = dFdx(vUv);
  vec2 dy = dFdy(vUv);
  float id = max(vKind.y, 0.0);
  float cy = floor((id + 0.5) / uAtlasN);
  float cx = id - cy * uAtlasN;
  float inner = 1.0 - 2.0 * uAtlasPad;
  vec2 auv = vec2((cx + uAtlasPad + iuv.x * inner) / uAtlasN, 1.0 - (cy + uAtlasPad + (1.0 - iuv.y) * inner) / uAtlasN);
  float a = textureGrad(uAtlas, auv, dx * inner / uAtlasN, dy * inner / uAtlasN).a;
  float aw = max(fwidth(a), 0.0001);
  float icon = vKind.y < -0.5 ? 0.0 : clamp((a - 0.5) / aw + 0.5, 0.0, 1.0);
  vec3 ph = textureGrad(uPhoto, vec3(vPh, 0.0), dFdx(vPh), dFdy(vPh)).rgb;
  vec3 col = vKind.x > 1.5 ? ph : mix(vBg, vFg, icon);
  float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float ea = max(fwidth(e) * 0.75, 0.0001);
  float on = vKind.x < 0.5 ? 0.0 : smoothstep(EDGE - ea, EDGE + ea, e);
  col = mix(uInk, col, on);
  float lam = max(0.0, dot(normalize(vN), uLightDir));
  col *= 1.0 + ((0.55 + 0.6 * lam) - 1.0) * uLight;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// quebra o texto nas linhas que deixam a letra maior. k = adesivos por ponto
// (0 = não coube: a parede precisa de mais cubos)
export function wallText(text, w, h) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { lines: [], k: 1 };
  let best = null;
  const longest = Math.max(...words.map((x) => [...x].length));
  for (let max = longest; max <= words.join(' ').length; max++) {
    const lines = [];
    for (const wd of words) {
      const last = lines.at(-1);
      if (last != null && [...last].length + 1 + [...wd].length <= max) lines[lines.length - 1] = last + ' ' + wd;
      else lines.push(wd);
    }
    const wide = Math.max(...lines.map((l) => [...l].length));
    const fit = Math.min((w - 2) / (wide * (GLYPH_W + 1) - 1), (h - 2) / (lines.length * (GLYPH_H + 1) - 1));
    if (!best || fit > best.fit) best = { lines, fit };
  }
  return { lines: best.lines, k: Math.max(1, Math.floor(best.fit)), fits: best.fit >= 1 };
}
// quantos cubos de largura a parede precisa pro texto caber
export function wallTextN(text, ratio = 1) {
  for (let n = 3; n <= 20; n++) if (wallText(text, n * 3, Math.max(1, Math.round(n / ratio)) * 3).fits) return n;
  return 20;
}

// a imagem sem foto: uma forma grande ou o padrão, em pixels (um por adesivo),
// cada pixel na cor do tema mais perto. Devolve índices da photoPalette
function wallImage(w, h, p) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const pal = p.palette;
  const cols = pal.colors.length ? pal.colors : ['#f1eec0'];
  const pool = (p.iconPool || []).filter((k) => VIDEO_SHAPES.includes(k));
  const shapes = pool.length ? pool : ['quarterCircle', 'triangle', 'diamond', 'disc'];
  const pick = (i) => shapes[((i % shapes.length) + shapes.length) % shapes.length];
  const ORI = ['tl', 'tr', 'br', 'bl'];
  const px = Math.min(w, h);
  if (p.mosaicPic === 'text') {
    // letras de 5×7: cada ponto é um adesivo. Uma cor por linha
    const [paper, inks] = cols.length > 2 ? [cols.at(-1), cols.slice(0, -1)] : [pal.ink, cols];
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    const { lines, k } = wallText(p.mosaicText, w, h);
    const y0 = Math.round((h - (lines.length * (GLYPH_H + 1) - 1) * k) / 2);
    lines.forEach((line, i) => {
      const x0 = Math.round((w - ([...line].length * (GLYPH_W + 1) - 1) * k) / 2);
      ctx.fillStyle = inks[i % inks.length];
      [...line].forEach((ch, c) =>
        glyphFor(ch).rows.forEach((row, r) =>
          [...row].forEach((on, q) => on === '#' && ctx.fillRect(x0 + (c * (GLYPH_W + 1) + q) * k, y0 + (i * (GLYPH_H + 1) + r) * k, k, k))
        )
      );
    });
  } else if (p.mosaicPic === 'pattern') {
    // um ladrilho do Azulejo a cada 3 cubos (9 pixels). Mosaico pequeno:
    // menos ladrilhos e maiores (2×2), senão a forma vira ruído
    const n = px >= 27 ? Math.round(px / 9) : px >= 12 ? 2 : 1;
    const cell = px / n;
    for (let j = 0; j * cell < h; j++)
      for (let i = 0; i * cell < w; i++) {
        const k = i + j;
        ctx.fillStyle = cols[(k + 1) % cols.length];
        ctx.fillRect(i * cell, j * cell, cell, cell);
        drawVideoShape(ctx, pick(p.mosaicShape + j), ORI[(i + 2 * j) % 4], i * cell + cell / 2, j * cell + cell / 2, cell, 1, k % 2 ? pal.ink : cols[k % cols.length], null);
      }
  } else {
    // uma forma grande, com moldura de outra cor
    ctx.fillStyle = cols[1 % cols.length];
    ctx.fillRect(0, 0, w, h);
    const m = Math.max(1, Math.round(px / 12));
    ctx.fillStyle = pal.ink;
    ctx.fillRect(m, m, w - 2 * m, h - 2 * m);
    drawVideoShape(ctx, pick(p.mosaicShape), 'tl', w / 2, h / 2, px - 2 * m, 1, cols[0], null);
  }
  const data = ctx.getImageData(0, 0, w, h).data;
  const rgb = photoPalette(pal).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    let bd = Infinity;
    rgb.forEach((c, k) => {
      const d = (c[0] - data[i * 4]) ** 2 + (c[1] - data[i * 4 + 1]) ** 2 + (c[2] - data[i * 4 + 2]) ** 2;
      if (d < bd) {
        bd = d;
        out[i] = k;
      }
    });
  }
  return out;
}

// onde fica cada cubo. ratio = proporção do quadro (null = parede quadrada).
// Devolve { cubes: [{x,y,z}], s (lado), half: [meia largura, meia altura] }
export function wallLayout(n, view, ratio) {
  let N = Math.max(2, Math.round(n));
  const r = ratio || 1;
  if (view === 'iso') {
    // cubos em (i,j,k) com i+j+k = 0: vistos de (1,1,1), os hexágonos deles
    // encostam um no outro e cobrem a tela sem sobra
    for (; ; N--) {
      const s = Math.SQRT2 / N;
      const half = [1, 1 / r];
      const out = [];
      const R = Math.ceil((half[0] + half[1]) / s) + 2;
      const rx = s * 0.72;
      const ry = s * 0.83;
      for (let i = -R; i <= R; i++)
        for (let k = -R; k <= R; k++) {
          const j = -i - k;
          const x = ((i - k) / Math.SQRT2) * s;
          const y = ((-i + 2 * j - k) / Math.sqrt(6)) * s;
          // cheia: até o cubo sair do quadro. Solta: só cubo inteiro dentro
          const mx = ratio ? half[0] + rx * 0.98 : half[0] - rx * 0.9;
          const my = ratio ? half[1] + ry * 0.98 : half[1] - ry * 0.9;
          if (Math.abs(x) < mx && Math.abs(y) < my) out.push({ x: i * s, y: j * s, z: k * s, sx: x, sy: y });
        }
      if (out.length <= MAX_CUBES || N <= 2) return { cubes: out, s, half };
    }
  }
  let rows;
  for (; ; N--) {
    rows = ratio ? Math.max(1, Math.round(N / r)) : N;
    if (N * rows <= MAX_CUBES || N <= 2) break;
  }
  const s = 2 / N;
  const out = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < N; i++) {
      const x = -1 + s * (i + 0.5);
      const y = (rows / N) - s * (j + 0.5);
      out.push({ x, y, z: 0, sx: x, sy: y, i, j });
    }
  return { cubes: out, s, half: [1, rows / N], cols: N, rows };
}

const REST = 2.6; // parado com a imagem inteira
const HOLD_B = 0.5;
const SCR = 0.4; // embaralha mais rápido do que resolve
const SOLVE = 0.7;
const WAVE = 9; // do primeiro ao último cubo: só um anel se mexe por vez

// tempos de uma volta (em giros): espera, embaralha, pausa, resolve
export function wallTiming(p) {
  // na onda, poucos giros: o anel fica fino e a imagem segue legível em volta
  const L = Math.max(2, Math.min(p.wallOrder === 'together' ? 6 : 3, Math.round((p.scramble || 8) / 2)));
  const wave = p.wallOrder === 'together' ? 0 : WAVE;
  const holdA = REST + wave;
  return { L, wave, holdA, per: holdA + L * SCR + HOLD_B + L * SOLVE };
}

export function buildWall(p, { atlas, photo, ratio }) {
  const iso = p.wallView === 'iso';
  const lay = wallLayout(p.mosaicN || 5, iso ? 'iso' : 'front', p.wallFill ? ratio : null);
  const { cubes: spots, s, half } = lay;
  const u = s / 3;
  // o que a imagem cobre: o quadro (cheia) ou a parede (solta)
  const area = p.wallFill && !iso ? [Math.min(1, half[1] * ratio), Math.min(half[1], 1 / ratio)] : half;
  const count = spots.length * PIECES;
  const { L, wave, holdA, per } = wallTiming(p);

  // sequência de cada cubo: a mesma pra todos (Juntos) ou uma por cubo
  const rngAll = createRng((p.seed || 1) * 31 + 7);
  const base = createCube(3);
  const pieceIds = base.cubies.filter((c) => c.surface).map((c) => c.id);
  const makeSeq = (seed) => {
    const rng = createRng(seed);
    const moves = [];
    let last = -1;
    for (let k = 0; k < L; k++) {
      let axis = Math.floor(rng() * 3);
      if (axis === last) axis = (axis + 1 + Math.floor(rng() * 2)) % 3;
      last = axis;
      moves.push({ axis, layer: Math.floor(rng() * 3), turns: rng() < 0.5 ? 1 : -1 });
    }
    const cube = createCube(3);
    const snap = () => pieceIds.map((id) => ({ pos: cube.cubies[id].pos.map((v) => v / 2), rot: cube.cubies[id].rot }));
    const states = [snap()];
    moves.forEach((mv) => {
      applyMove(cube, mv);
      states.push(snap());
    });
    return { moves, states };
  };
  const shared = p.wallOrder === 'together' ? makeSeq(Math.floor(rngAll() * 1e9) + 1) : null;
  const far = Math.max(1e-6, ...spots.map((c) => Math.hypot(c.sx, c.sy)));
  const cubes = spots.map((c) => {
    const seq = shared || makeSeq(Math.floor(rngAll() * 1e9) + 1);
    const r = rngAll();
    return { ...c, seq, delay: wave * (p.wallOrder === 'shuffle' ? r : Math.hypot(c.sx, c.sy) / far), last: null };
  });

  // ---- textura de dados: 6 lados por peça ----
  const W = 512;
  const H = Math.ceil((count * 6) / W);
  const cells = new Float32Array(W * H * 4);
  const pal = p.palette;
  const nCol = Math.max(1, Math.min(MAX_PAL - 1, pal.colors.length));
  const col = (i) => 1 + (i % nCol);
  const sideIdx = iso ? [col(0), col(2), col(1), col(0), col(2), col(1)] : [col(1), col(2), nCol > 3 ? col(3) : col(0), col(0), 0, 0];
  const picFaces = iso ? [0, 2, 4] : [4];
  const right = iso ? ISO_R : new THREE.Vector3(1, 0, 0);
  const up = iso ? ISO_U : new THREE.Vector3(0, 1, 0);
  const home = new Float32Array(count * 3);
  const pics = []; // adesivos que fazem parte da imagem
  let k = 0;
  cubes.forEach((c) => {
    pieceIds.forEach((id) => {
      const h = base.cubies[id].home;
      const ctr = [c.x + (h[0] / 2) * u, c.y + (h[1] / 2) * u, c.z + (h[2] / 2) * u];
      home.set(ctr, k * 3);
      for (let fi = 0; fi < 6; fi++) {
        const o = (k * 6 + fi) * 4;
        cells[o + 3] = -1;
        if (h[FACE_AXIS[fi]] !== FACE_SIGN[fi] * 2) continue; // lado de dentro: tinta
        cells[o] = 1;
        cells[o + 1] = sideIdx[fi];
        if (picFaces.includes(fi)) pics.push({ o, fi, ctr });
      }
      k++;
    });
  });
  // ponto (a, b) do adesivo (0..1, b pra baixo) → posição na imagem (0..1)
  const at = (i, a, b) => {
    const { fi, ctr } = pics[i];
    const B = FACE_BASIS[fi];
    let x = 0;
    let y = 0;
    const r = [right.x, right.y, right.z];
    const q = [up.x, up.y, up.z];
    for (let d = 0; d < 3; d++) {
      const v = ctr[d] + (B.n[d] * 0.5 + B.u[d] * (a - 0.5) + B.v[d] * (0.5 - b)) * u;
      x += v * r[d];
      y += v * q[d];
    }
    return [x / area[0] / 2 + 0.5, 0.5 - y / area[1] / 2];
  };
  const crop = new THREE.Vector4(0, 0, 1, 1);
  const isPhoto = p.mosaicPic === 'photo';
  if (isPhoto) {
    const src = sourceFor(p);
    if (p.photoMode === 'shapes') {
      const list = photoCells(src, p, area[0] / area[1], [(area[0] * 2) / u, (area[1] * 2) / u], pics.length, at);
      list.forEach((c, i) => {
        const o = pics[i].o;
        cells[o + 1] = c.bg;
        cells[o + 2] = c.fg;
        cells[o + 3] = c.icon;
      });
    } else {
      const r = cropRect(src.width / src.height, area[0] / area[1], p.photoZoom, p.photoX, p.photoY);
      crop.set(r.x, r.y, r.w, r.h);
      pics.forEach((c) => (cells[c.o] = 2));
    }
  } else {
    const iw = iso ? Math.round((area[0] * 2) / s) * 4 : lay.cols * 3;
    const ih = iso ? Math.round((area[1] * 2) / s) * 4 : lay.rows * 3;
    // na parede cheia a imagem segue os adesivos, não o recorte do quadro
    const kx = iso ? 1 : area[0] / half[0];
    const ky = iso ? 1 : area[1] / half[1];
    const img = wallImage(iw, ih, p);
    pics.forEach((c, i) => {
      const [x, y] = at(i, 0.5, 0.5);
      const px = Math.min(iw - 1, Math.max(0, Math.floor(((x - 0.5) * kx + 0.5) * iw)));
      const py = Math.min(ih - 1, Math.max(0, Math.floor(((y - 0.5) * ky + 0.5) * ih)));
      cells[c.o + 1] = img[py * iw + px];
    });
  }
  const tex = new THREE.DataTexture(cells, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;

  const palette = Array.from({ length: MAX_PAL }, (_, i) => new THREE.Color(photoPalette(pal)[i] || pal.ink));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCells: { value: tex },
      uCellsW: { value: W },
      uPal: { value: palette },
      uU: { value: u },
      uPR: { value: right },
      uPU: { value: up },
      uPHalf: { value: new THREE.Vector2(...area) },
      uCrop: { value: crop },
      uPhoto: photo,
      ...atlas,
      uInk: { value: new THREE.Color(pal.ink) },
      uLightDir: { value: LIGHT.clone() },
      uLight: { value: p.light },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 3));
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const M = mesh.instanceMatrix.array;

  // de frente, um cubo girando no meio dos outros batia nos vizinhos: enquanto
  // gira, ele encolhe um pouco e sai da parede. Na escada não precisa (as
  // quinas só encostam)
  const SHRINK = iso ? 0 : 0.24;
  const POP = iso ? 0 : s * 0.22;
  function write(ci, c, state, mv, ang, out) {
    const sc = 1 - SHRINK * out;
    const e = u * (iso ? 0.9995 : 0.996) * sc;
    const su = u * sc;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    const a1 = mv ? (mv.axis + 1) % 3 : 0;
    const a2 = mv ? (mv.axis + 2) % 3 : 0;
    for (let i = 0; i < PIECES; i++) {
      const st = state[i];
      const o = (ci * PIECES + i) * 16;
      const turn = mv && st.pos[mv.axis] === mv.layer - 1;
      const v = [st.pos[0], st.pos[1], st.pos[2]];
      for (let col3 = 0; col3 < 4; col3++) {
        const w = col3 < 3 ? [st.rot[0][col3], st.rot[1][col3], st.rot[2][col3]] : v;
        if (turn) {
          const x = w[a1];
          const y = w[a2];
          w[a1] = cs * x - sn * y;
          w[a2] = sn * x + cs * y;
        }
        const f = col3 < 3 ? e : su;
        M[o + col3 * 4] = w[0] * f;
        M[o + col3 * 4 + 1] = w[1] * f;
        M[o + col3 * 4 + 2] = w[2] * f;
        M[o + col3 * 4 + 3] = 0;
      }
      M[o + 12] += c.x;
      M[o + 13] += c.y;
      M[o + 14] += c.z + POP * out;
      M[o + 15] = 1;
    }
  }
  const smooth = (x) => {
    const v = Math.min(1, Math.max(0, x));
    return v * v * (3 - 2 * v);
  };
  return {
    mesh,
    iso,
    fill: !!p.wallFill,
    s,
    half,
    area,
    ratio,
    cubes: cubes.length,
    boundRadius: iso ? Math.hypot(...half) + s : 1.12 * Math.max(1, half[1]),
    period: (tps) => per / Math.max(0.05, tps),
    pose(t, params) {
      const still = !params.turnAnim || params.motion === false;
      const tps = Math.max(0.05, params.turnSpeed || 1.5);
      let wrote = false;
      cubes.forEach((c, ci) => {
        let l = still ? 0 : (((t * tps + wave - c.delay) % per) + per) % per;
        let at0 = 0;
        let mv = null;
        let frac = 0;
        let sign = 1;
        const busy = per - holdA; // começa a mexer depois da espera
        const run = l - holdA;
        // sai da parede no primeiro meio giro e volta no fim
        const out = still || run < 0 ? 0 : Math.min(smooth(run / 0.5), smooth((busy - run) / 0.6));
        if (!still && run >= 0) {
          l = run;
          if (l < L * SCR) {
            const x = l / SCR;
            at0 = Math.floor(x);
            mv = c.seq.moves[at0];
            frac = ease(x - at0);
          } else if ((l -= L * SCR) < HOLD_B) at0 = L;
          else {
            l -= HOLD_B;
            l /= SOLVE;
            const i = Math.min(L - 1, Math.floor(l));
            at0 = L - i;
            mv = c.seq.moves[L - 1 - i];
            frac = ease(Math.min(1, l - i));
            sign = -1;
          }
        }
        // parado do mesmo jeito que no quadro anterior: nada pra escrever
        const key = mv ? null : at0 + ':' + out;
        if (key !== null && key === c.last) return;
        c.last = key;
        write(ci, c, c.seq.states[at0], mv, mv ? (sign * mv.turns * frac * Math.PI) / 2 : 0, out);
        wrote = true;
      });
      if (wrote) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.parent?.remove(mesh);
      tex.dispose();
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    },
  };
}
