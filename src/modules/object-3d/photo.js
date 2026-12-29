// Foto no cubo e na parede de cubos.
//   • guarda as fotos da pessoa (só na memória: não vão no link nem na Galeria)
//   • desenha as imagens do Kata (quando não tem foto), com as formas e as
//     cores do tema
//   • "Inteira": a foto vira textura; cada adesivo mostra o pedaço de onde
//     ele NASCEU (posição resolvida), então o pedaço viaja e gira com ele
//   • "Em formas": cada adesivo vira a dupla de cores do tema + a forma do
//     Azulejo que mais parece com aquele pedaço da foto
import * as THREE from '../../vendor/three/three.module.js';
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';

// ---- fotos da pessoa (vivem enquanto a página está aberta) ----
export const photos = { all: null, sides: [null, null, null, null, null, null], ver: 0 };
const MAX_SRC = 2048;
export function setPhoto(img, fi = null) {
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) throw new Error('foto-vazia');
  const k = Math.min(1, MAX_SRC / Math.max(w0, h0));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w0 * k));
  cv.height = Math.max(1, Math.round(h0 * k));
  const ctx = cv.getContext('2d');
  // foto com transparência: branco atrás (senão virava preto na textura)
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  cv._id = 'foto' + ++photos.ver;
  if (fi == null) photos.all = cv;
  else photos.sides[fi] = cv;
}
export function clearPhoto(fi = null) {
  if (fi == null) {
    photos.all = null;
    photos.sides.fill(null);
  } else photos.sides[fi] = null;
  photos.ver++;
}
export const hasPhotos = () => !!photos.all || photos.sides.some(Boolean);

// recorte da foto pra uma área de proporção `aspect` (largura/altura):
// cobre a área inteira, com zoom e mover. Devolve em fração da foto, y pra baixo
export function cropRect(srcAspect, aspect, zoom = 1, mx = 0, my = 0) {
  const z = Math.max(1, zoom);
  const w = Math.min(1, aspect / srcAspect) / z;
  const h = Math.min(1, srcAspect / aspect) / z;
  const c = (v) => Math.min(1, Math.max(-1, v));
  return { x: ((1 - w) * (1 + c(mx))) / 2, y: ((1 - h) * (1 - c(my))) / 2, w, h };
}

// ---- imagens do Kata ----
const lumOf = (h) => 0.2126 * parseInt(h.slice(1, 3), 16) + 0.7152 * parseInt(h.slice(3, 5), 16) + 0.0722 * parseInt(h.slice(5, 7), 16);
function roles(pal) {
  const cols = pal.colors.length ? pal.colors : ['#f1eec0'];
  const L = cols.reduce((a, c) => (lumOf(c) > lumOf(a) ? c : a), cols[0]);
  const rest = cols.filter((c) => c !== L);
  const A = rest[0] || L;
  const B = rest[1] || (rest.length ? L : pal.ink);
  return { L, A, B, K: pal.ink };
}
// pincel em unidades de 0 a 1
function brush(ctx, S) {
  const f = (c) => (ctx.fillStyle = c);
  return {
    rect: (c, x, y, w, h) => (f(c), ctx.fillRect(x * S - 0.5, y * S - 0.5, w * S + 1, h * S + 1)),
    disc: (c, x, y, r) => (f(c), ctx.beginPath(), ctx.arc(x * S, y * S, r * S, 0, Math.PI * 2), ctx.fill()),
    // fatia de disco: a0 a a1 em quartos de volta (0 = direita, 1 = baixo)
    pie: (c, x, y, r, a0, a1) => (f(c), ctx.beginPath(), ctx.moveTo(x * S, y * S), ctx.arc(x * S, y * S, r * S, (a0 * Math.PI) / 2, (a1 * Math.PI) / 2), ctx.closePath(), ctx.fill()),
    poly: (c, ...p) => {
      f(c);
      ctx.beginPath();
      p.forEach(([x, y], i) => (i ? ctx.lineTo(x * S, y * S) : ctx.moveTo(x * S, y * S)));
      ctx.closePath();
      ctx.fill();
    },
    // folha/olho entre dois pontos (dois arcos)
    leaf: (c, x0, y0, x1, y1, fat = 1) => {
      f(c);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      ctx.beginPath();
      ctx.moveTo(x0 * S, y0 * S);
      ctx.quadraticCurveTo((mx - dy * fat) * S, (my + dx * fat) * S, x1 * S, y1 * S);
      ctx.quadraticCurveTo((mx + dy * fat) * S, (my - dx * fat) * S, x0 * S, y0 * S);
      ctx.fill();
    },
  };
}
const ARTS = [
  // rosto
  (b, { L, A, B, K }) => {
    b.rect(A, 0, 0, 1, 1);
    b.pie(B, 0, 0, 0.3, 0, 1);
    b.pie(B, 1, 0, 0.3, 1, 2);
    b.pie(K, 0, 1, 0.38, 3, 4);
    b.pie(K, 1, 1, 0.38, 2, 3);
    b.rect(L, 0.38, 0.8, 0.24, 0.2);
    b.rect(L, 0.2, 0.34, 0.3, 0.26);
    b.rect(B, 0.5, 0.34, 0.3, 0.26);
    b.pie(L, 0.5, 0.6, 0.3, 1, 2);
    b.pie(B, 0.5, 0.6, 0.3, 0, 1);
    b.pie(K, 0.5, 0.34, 0.3, 2, 4);
    b.disc(K, 0.35, 0.47, 0.075);
    b.disc(L, 0.65, 0.47, 0.085);
    b.disc(K, 0.65, 0.47, 0.045);
    b.poly(A, [0.5, 0.42], [0.5, 0.63], [0.41, 0.63]);
    b.pie(K, 0.5, 0.71, 0.11, 0, 2);
  },
  // olho
  (b, { L, A, B, K }) => {
    b.rect(L, 0, 0, 1, 1);
    for (let i = 0; i < 4; i++) {
      b.poly(A, [i / 4, 0], [(i + 1) / 4, 0], [(i + 0.5) / 4, 0.2]);
      b.poly(B, [i / 4, 1], [(i + 1) / 4, 1], [(i + 0.5) / 4, 0.8]);
    }
    b.leaf(K, 0.02, 0.5, 0.98, 0.5, 0.56);
    b.disc(A, 0.5, 0.5, 0.215);
    b.disc(L, 0.5, 0.5, 0.15);
    b.disc(K, 0.5, 0.5, 0.1);
    b.pie(B, 0.5, 0.5, 0.215, 3, 4);
  },
  // flor
  (b, { L, A, B, K }) => {
    b.rect(K, 0, 0, 1, 1);
    b.rect(B, 0.46, 0.45, 0.08, 0.55);
    b.pie(B, 0.54, 1, 0.3, 3, 4);
    b.pie(B, 0.46, 0.86, 0.24, 2, 3);
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([x, y]) => b.disc(A, 0.5 + x * 0.17, 0.36 + y * 0.17, 0.165));
    b.disc(L, 0.5, 0.36, 0.13);
    b.disc(K, 0.5, 0.36, 0.055);
    b.pie(L, 0, 0, 0.2, 0, 1);
    b.pie(L, 1, 0, 0.2, 1, 2);
  },
  // peixe
  (b, { L, A, B, K }) => {
    b.rect(B, 0, 0, 1, 1);
    for (let i = 0; i < 5; i++) b.pie(K, (i + 0.5) / 5, 1, 0.1, 2, 4);
    for (let i = 0; i < 6; i++) b.pie(L, i / 5, 0, 0.1, 0, 2);
    b.poly(A, [0.94, 0.26], [0.94, 0.74], [0.66, 0.5]);
    b.leaf(L, 0.05, 0.5, 0.8, 0.5, 0.52);
    b.pie(A, 0.43, 0.5, 0.17, 3, 5);
    b.disc(K, 0.23, 0.46, 0.05);
    b.pie(K, 0.43, 0.7, 0.1, 0, 1);
    b.pie(K, 0.43, 0.3, 0.1, 3, 4);
  },
  // sol no mar
  (b, { L, A, B, K }) => {
    b.rect(A, 0, 0, 1, 1);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      const at = (r, d) => [0.5 + r * Math.cos(a + d), 0.6 + r * Math.sin(a + d)];
      b.poly(K, at(0.33, -0.12), at(0.33, 0.12), at(0.5, 0));
    }
    b.pie(L, 0.5, 0.6, 0.28, 2, 4);
    b.rect(B, 0, 0.6, 1, 0.4);
    [[0.22, 0.56, 0.66], [0.3, 0.4, 0.76], [0.38, 0.24, 0.86]].forEach(([x, w, y]) => b.rect(L, x, y, w, 0.05));
  },
  // gato
  (b, { L, A, B, K }) => {
    b.rect(L, 0, 0, 1, 1);
    b.pie(A, 0, 1, 0.45, 3, 4);
    b.pie(A, 1, 1, 0.45, 2, 3);
    b.poly(K, [0.18, 0.1], [0.18, 0.5], [0.48, 0.32]);
    b.poly(K, [0.82, 0.1], [0.82, 0.5], [0.52, 0.32]);
    b.rect(K, 0.18, 0.32, 0.64, 0.24);
    b.pie(K, 0.5, 0.55, 0.32, 0, 2);
    b.disc(B, 0.36, 0.5, 0.095);
    b.disc(B, 0.64, 0.5, 0.095);
    b.leaf(K, 0.36, 0.41, 0.36, 0.59, 0.3);
    b.leaf(K, 0.64, 0.41, 0.64, 0.59, 0.3);
    b.poly(A, [0.44, 0.64], [0.56, 0.64], [0.5, 0.71]);
    b.pie(L, 0.445, 0.72, 0.055, 0, 2);
    b.pie(L, 0.555, 0.72, 0.055, 0, 2);
  },
];
export const ART_COUNT = ARTS.length;
// uma por lado: a principal na frente
const ART_OFFSET = [1, 2, 3, 4, 0, 5];
const artCache = new Map();
export function artCanvas(i, pal) {
  const k = ((Math.round(i) % ARTS.length) + ARTS.length) % ARTS.length;
  const r = roles(pal);
  const id = `kata${k}:${Object.values(r).join()}`;
  if (artCache.has(id)) return artCache.get(id);
  if (artCache.size > 24) artCache.clear();
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  ARTS[k](brush(cv.getContext('2d'), S), r);
  cv._id = id;
  artCache.set(id, cv);
  return cv;
}

// a imagem de um lado (fi) ou da parede inteira (fi = null)
export function sourceFor(p, fi = null) {
  const each = p.photoSides === 'each' && fi != null;
  if (p.photoSrc === 'mine') {
    const mine = (each && photos.sides[fi]) || photos.all;
    if (mine) return mine;
  }
  return artCanvas((p.photoArt || 0) + (each ? ART_OFFSET[fi] : 0), p.palette);
}

// ---- foto inteira: textura em camadas (uma por imagem diferente) ----
export function photoTexture(canvases) {
  const S = canvases.length > 1 ? 1024 : 2048;
  const data = new Uint8Array(S * S * 4 * canvases.length);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  canvases.forEach((src, i) => {
    ctx.drawImage(src, 0, 0, S, S);
    data.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4);
  });
  const tex = new THREE.DataArrayTexture(data, S, S, canvases.length);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ---- foto em formas ----
const SUB = 6; // cada adesivo é comparado em 6×6 pontos
const SUB2 = SUB * SUB;
const ORIENTS = ['tl', 'tr', 'br', 'bl'];
// formas que desenham bem contorno e tom (sem as de risco fino)
const GOOD = ['triangle', 'quarterCircle', 'quarterCircleInverse', 'disc', 'circle', 'diamond', 'prism', 'bowtie', 'hourglass', 'lens', 'dot', 'cornerNotch', 'ring'];
const TURNS = { disc: 1, circle: 1, diamond: 1, prism: 1, dot: 1, ring: 1, bowtie: 1, hourglass: 1, lens: 1 };
let masks = null;
function shapeMasks() {
  if (masks) return masks;
  const S = SUB * 8;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  masks = [];
  GOOD.filter((k) => VIDEO_SHAPES.includes(k)).forEach((key) => {
    ORIENTS.slice(0, TURNS[key] || 4).forEach((o, oi) => {
      ctx.clearRect(0, 0, S, S);
      drawVideoShape(ctx, key, o, S / 2, S / 2, S, 1, '#fff', null);
      const d = ctx.getImageData(0, 0, S, S).data;
      const w = new Float32Array(SUB2);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) w[Math.floor(y / 8) * SUB + Math.floor(x / 8)] += d[(y * S + x) * 4 + 3] / 255 / 64;
      masks.push({ icon: VIDEO_SHAPES.indexOf(key) * 4 + oi, w, sum: w.reduce((a, b) => a + b, 0) });
    });
  });
  return masks;
}
// cor em OKLab: distância parecida com a que o olho vê
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export function oklab(r, g, b) {
  const R = lin(r / 255);
  const G = lin(g / 255);
  const B = lin(b / 255);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const hexLab = (h) => oklab(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const d2 = (a, x, y, z) => (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2;

// escolhe fundo + forma + cor da forma pra um pedaço (36 pontos em OKLab).
// Dois erros: o do desenho (cada ponto) e o do tom (a média do adesivo)
export function matchCell(P, pal, ms) {
  let mL = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < SUB2; i++) {
    mL += P[i * 3];
    mA += P[i * 3 + 1];
    mB += P[i * 3 + 2];
  }
  mL /= SUB2;
  mA /= SUB2;
  mB /= SUB2;
  let varc = 0;
  for (let i = 0; i < SUB2; i++) varc += (P[i * 3] - mL) ** 2 + (P[i * 3 + 1] - mA) ** 2 + (P[i * 3 + 2] - mB) ** 2;
  varc /= SUB2;
  const TONE = 2.2;
  let best = { bg: 0, fg: -1, icon: -1 };
  let cost = Infinity;
  pal.forEach((c, i) => {
    // liso ganha no empate: área chapada fica chapada
    const e = varc + (1 + TONE) * d2(c, mL, mA, mB) - 0.004;
    if (e < cost) {
      cost = e;
      best = { bg: i, fg: -1, icon: -1 };
    }
  });
  for (const m of ms) {
    let fL = 0;
    let fA = 0;
    let fB = 0;
    for (let i = 0; i < SUB2; i++) {
      const w = m.w[i];
      if (!w) continue;
      fL += w * P[i * 3];
      fA += w * P[i * 3 + 1];
      fB += w * P[i * 3 + 2];
    }
    const k = m.sum / SUB2;
    const bL = (mL - fL / SUB2) / (1 - k);
    const bA = (mA - fA / SUB2) / (1 - k);
    const bB = (mB - fB / SUB2) / (1 - k);
    fL /= m.sum;
    fA /= m.sum;
    fB /= m.sum;
    // variância que sobra dentro das duas partes
    const rest = varc - k * ((fL - mL) ** 2 + (fA - mA) ** 2 + (fB - mB) ** 2) - (1 - k) * ((bL - mL) ** 2 + (bA - mA) ** 2 + (bB - mB) ** 2);
    if (rest > cost) continue;
    for (let f = 0; f < pal.length; f++) {
      const F = pal[f];
      const ef = rest + k * d2(F, fL, fA, fB);
      if (ef > cost) continue;
      for (let b = 0; b < pal.length; b++) {
        if (b === f) continue;
        const B = pal[b];
        const e = ef + (1 - k) * d2(B, bL, bA, bB) + TONE * d2([F[0] * k + B[0] * (1 - k), F[1] * k + B[1] * (1 - k), F[2] * k + B[2] * (1 - k)], mL, mA, mB);
        if (e < cost) {
          cost = e;
          best = { bg: b, fg: f, icon: m.icon };
        }
      }
    }
  }
  return best;
}

export const MAX_PAL = 10;
// as cores que a foto em formas usa (a tinta primeiro). A placa recebe a mesma lista
export const photoPalette = (pal) => [pal.ink, ...pal.colors].slice(0, MAX_PAL);

// cells: quantos adesivos; at(i, a, b) = onde o ponto (a, b) do adesivo i cai
// na área, em 0..1 (y pra baixo). res = [colunas, linhas] aproximados
export function photoCells(src, p, aspect, res, count, at) {
  const r = cropRect(src.width / src.height, aspect, p.photoZoom, p.photoX, p.photoY);
  const W = Math.min(700, Math.max(SUB * 2, Math.round(res[0] * SUB)));
  const H = Math.min(1200, Math.max(SUB * 2, Math.round(res[1] * SUB)));
  // reduz pela metade várias vezes: média de verdade, sem serrilhado
  let cv = src;
  let sx = r.x * src.width;
  let sy = r.y * src.height;
  let sw = r.w * src.width;
  let sh = r.h * src.height;
  for (;;) {
    const w = Math.max(W, Math.ceil(sw / 2));
    const h = Math.max(H, Math.ceil(sh / 2));
    const nx = document.createElement('canvas');
    nx.width = w;
    nx.height = h;
    const c = nx.getContext('2d', { willReadFrequently: true });
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, sx, sy, sw, sh, 0, 0, w, h);
    cv = nx;
    sx = sy = 0;
    sw = w;
    sh = h;
    if (w === W && h === H) break;
  }
  const d = cv.getContext('2d').getImageData(0, 0, W, H).data;
  const lab = new Float32Array(W * H * 3);
  const Ls = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const c = oklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    lab.set(c, i * 3);
    Ls[i] = c[0];
  }
  const pal = photoPalette(p.palette).map(hexLab);
  // contraste: a parte mais escura da foto chega na cor mais escura do tema,
  // e a mais clara na mais clara (foto lavada virava uma cor só)
  Ls.sort();
  const lo = Ls[Math.floor(Ls.length * 0.03)];
  const hi = Ls[Math.floor(Ls.length * 0.97)];
  const pl = pal.map((c) => c[0]);
  const pLo = Math.min(...pl);
  const pHi = Math.max(...pl);
  const gain = Math.min(2.6, (pHi - pLo) / Math.max(0.05, hi - lo));
  const mid = (lo + hi) / 2;
  const pMid = (pLo + pHi) / 2;
  const sat = Math.min(1.7, Math.max(1, gain));
  for (let i = 0; i < W * H; i++) {
    lab[i * 3] = (lab[i * 3] - mid) * gain + pMid;
    lab[i * 3 + 1] *= sat;
    lab[i * 3 + 2] *= sat;
  }
  const ms = shapeMasks();
  const P = new Float32Array(SUB2 * 3);
  const out = [];
  for (let i = 0; i < count; i++) {
    for (let b = 0; b < SUB; b++)
      for (let a = 0; a < SUB; a++) {
        const q = at(i, (a + 0.5) / SUB, (b + 0.5) / SUB);
        const x = Math.min(W - 1, Math.max(0, Math.floor(q[0] * W)));
        const y = Math.min(H - 1, Math.max(0, Math.floor(q[1] * H)));
        const k = (y * W + x) * 3;
        const o = (b * SUB + a) * 3;
        P[o] = lab[k];
        P[o + 1] = lab[k + 1];
        P[o + 2] = lab[k + 2];
      }
    out.push(matchCell(P, pal, ms));
  }
  return out;
}

// ---- shader: o pedaço da foto de cada adesivo ----
// `ph` = ponto na posição RESOLVIDA. Fora de laço e com derivada explícita
export const PHOTO_VERT = /* glsl */ `
uniform vec4 uPhotoCrop[6];
uniform float uPhotoLayer[6];
uniform vec3 uPhotoHalf;
vec2 faceUv(int f, vec3 p) {
  vec3 q = p / uPhotoHalf;
  vec2 uv = f == 0 ? vec2(-q.z, q.y) : f == 1 ? vec2(q.z, q.y) : f == 2 ? vec2(q.x, -q.z) : f == 3 ? vec2(q.x, q.z) : f == 4 ? q.xy : vec2(-q.x, q.y);
  return uv * 0.5 + 0.5;
}
vec3 photoAt(int f, vec3 p) {
  vec2 uv = faceUv(f, p);
  vec4 c = uPhotoCrop[f];
  return vec3(c.xy + vec2(uv.x, 1.0 - uv.y) * c.zw, uPhotoLayer[f]);
}
`;
export function photoUniforms() {
  return {
    uPhoto: { value: null },
    uPhotoOn: { value: 0 },
    uPhotoCrop: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 1)) },
    uPhotoLayer: { value: [0, 0, 0, 0, 0, 0] },
    uPhotoHalf: { value: new THREE.Vector3(1, 1, 1) },
    uPal: { value: Array.from({ length: MAX_PAL }, () => new THREE.Color()) },
  };
}
