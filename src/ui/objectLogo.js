// Logo da aba Objeto — um cubo mágico 2×2 PARADO (a câmera não gira), só as
// camadas girando: embaralha uns giros e depois desfaz, em loop. Mesmo
// modelo de cubo da aba (modules/object-3d/rubik.js, testado), desenhado em
// SVG 2D com projeção isométrica e ordem de pintura — cabe no logo de 40px
// e no favicon, igual aos outros logos animados (Som, Espelho; ver main.js).
import { createCube, applyMove, invertMoves, turnMatrix, mulMV, FACE_BASIS, layerOf } from '../modules/object-3d/rubik.js';

const SIZE = 40;
const N = 2;
// cores oficiais do site (as mesmas de LOGO_COLORS em dynamicLogo.js): cada
// par de lados opostos divide uma cor, igual ao cubo da aba com o tema Kata
const FACE_COLORS = ['#ea4530', '#ea4530', '#f1eec0', '#f1eec0', '#3aa1d8', '#3aa1d8'];
const INK = '#0a0a0a';
const FRAMES_PER_TURN = 6; // quadros por giro (cada quadro = 1 chamada)
const PAUSE_FRAMES = 2; // respiro entre um giro e outro
const SCRAMBLE = 5; // giros embaralhando antes de desfazer

// vista fixa: um pouco de cima, girada uns 35° — mostra topo, frente e direita
const AZ = (35 * Math.PI) / 180;
const EL = (28 * Math.PI) / 180;

const cube = createCube(N);
let queue = [];
let frame = 0;

function randomMoves(count) {
  const out = [];
  let last = -1;
  for (let i = 0; i < count; i++) {
    let axis = Math.floor(Math.random() * 3);
    if (axis === last) axis = (axis + 1) % 3;
    last = axis;
    out.push({ axis, layer: Math.floor(Math.random() * N), turns: Math.random() < 0.5 ? 1 : -1 });
  }
  return out;
}

function refill() {
  // o cubo volta resolvido no fim de cada ciclo: embaralha e desfaz
  const mix = randomMoves(SCRAMBLE);
  queue = [...mix, ...invertMoves(mix)];
}

// rotação contínua (ângulo qualquer) em volta de um eixo, mão direita —
// a mesma convenção dos giros inteiros de rubik.js
function rotate(v, axis, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [x, y, z] = v;
  if (axis === 0) return [x, y * c - z * s, y * s + z * c];
  if (axis === 1) return [x * c + z * s, y, -x * s + z * c];
  return [x * c - y * s, x * s + y * c, z];
}

function project([x, y, z]) {
  // gira a cena pela vista (az em volta de Y, depois el em volta de X)
  const x1 = x * Math.cos(AZ) - z * Math.sin(AZ);
  const z1 = x * Math.sin(AZ) + z * Math.cos(AZ);
  const y2 = y * Math.cos(EL) - z1 * Math.sin(EL);
  const z2 = y * Math.sin(EL) + z1 * Math.cos(EL);
  const scale = SIZE / 7.4;
  return { x: SIZE / 2 + x1 * scale, y: SIZE / 2 - y2 * scale, depth: z2 };
}

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export function renderObjectLogo() {
  if (!queue.length) refill();
  const mv = queue[0];
  const turning = frame < FRAMES_PER_TURN;
  // o último quadro do giro chega nos 90° (antes parava em ~83° e voltava)
  const t = Math.min(1, frame / (FRAMES_PER_TURN - 1));
  const ease = t * t * (3 - 2 * t);
  const angle = turning ? (ease * mv.turns * Math.PI) / 2 : 0;

  const polys = [];
  for (const c of cube.cubies) {
    const moving = turning && layerOf(N, c.pos, mv.axis) === mv.layer;
    const tf = (v) => (moving ? rotate(v, mv.axis, angle) : v);
    const center = tf(c.pos);
    // corpo do cubinho (as 6 faces, na tinta) — aparece entre as camadas
    // no meio de um giro; os adesivos vão por cima, quase colados nele
    for (let fi = 0; fi < 6; fi++) {
      const b = FACE_BASIS[fi];
      const n = tf(mulMV(c.rot, b.n));
      const u = tf(mulMV(c.rot, b.u));
      const v = tf(mulMV(c.rot, b.v));
      const sticker = c.stickers.includes(fi);
      const fc = add(center, n, sticker ? 1.02 : 1);
      const k = sticker ? 0.86 : 1;
      const corners = [
        add(add(fc, u, -k), v, -k),
        add(add(fc, u, k), v, -k),
        add(add(fc, u, k), v, k),
        add(add(fc, u, -k), v, k),
      ].map(project);
      const p = project(fc);
      // só o que está virado pra câmera (normal com componente pra frente)
      const pn = project(add(fc, n, 0.5));
      if (pn.depth <= p.depth - 1e-6) continue;
      polys.push({ depth: p.depth + (sticker ? 0.01 : 0), fill: sticker ? FACE_COLORS[fi] : INK, pts: corners });
    }
  }
  polys.sort((a, b) => a.depth - b.depth); // de trás pra frente
  const body = polys
    .map((p) => `<polygon fill="${p.fill}" points="${p.pts.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')}"/>`)
    .join('');

  frame++;
  // o giro acabou: aplica já, pra pausa mostrar o cubo novo parado
  if (frame === FRAMES_PER_TURN) {
    applyMove(cube, mv);
    queue.shift();
  }
  if (frame >= FRAMES_PER_TURN + PAUSE_FRAMES) frame = 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">${body}</svg>`;
}
