// Motor do Studio. Ordem de cada quadro:
//   fotos (até 4) → efeitos, na ordem da lista → xerox → letra e barras.
// Tudo roda na placa, passando a imagem de uma textura pra outra. Só o que
// depende do ponto vizinho (padrões que se espalham, Ordenar pixels) volta pro
// processador, numa imagem pequena.
import { VERT, HEAD, TAIL, REDUCE, DOWN, COPY, DITHER, LAYER, TEXT, SHEET, POSTER, SAMPLES, sampleFrag } from './shaders.js';
import { FX, isSpread, PATTERNS, P as PAT, paramIndex, MIXED, PAINTED } from './effects.js';
import { FLOW } from './grain.js';
import { blueNoise, spreadError, sortOffsets, swapRamp, toneRamp, hexToRgb, rankShape, analyze, cutBackground, modField } from './dither.js';
import { drawPoster } from './poster.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { atlasKeys, buildAtlas, ATLAS_GRID } from '../illusion/atlas.js';

export { SAMPLES };
// lado maior de referência: "3 px" é 3 px numa peça de 900. Assim o desenho é
// o mesmo na tela, no PNG de 4K e na tela de outra pessoa.
const REF = 900;
const ICON = 256;
const MAX_TEX = 2400; // lado maior de uma foto na placa
export const XEROX = 11; // misturas daqui pra cima entram depois dos efeitos
export const LOOP = 6; // segundos de uma volta, na velocidade normal
const SORT_SIDE = 560;
const PAST = 12; // quadros guardados pros efeitos de tempo
const PAST_SIDE = 480;
const PAINT = 128;
const D = Object.fromEntries(FX.dither.p.map((p, i) => [p.k, i]));

export function createPhotoEngine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('sem WebGL2');
  const maxSide = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
  let onLost = null;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    if (!dead) onLost?.();
  });

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  // ---- programas: cada um só é compilado quando aparece ----
  const progs = new Map();
  const SAMPLERS = { uT: 0, uIcons: 1, uAux: 2, uNoise: 3, uL: 4, uCut: 5, uPush: 6, uPaint: 8, uHist: 9, uHide: 10, uSubj: 11, uUnder: 12 };
  function program(name, frag) {
    if (progs.has(name)) return progs.get(name);
    let out = null;
    try {
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const p = gl.createProgram();
      const vs = sh(gl.VERTEX_SHADER, VERT);
      const fs = sh(gl.FRAGMENT_SHADER, frag());
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(p) || 'link');
      const u = new Proxy({}, { get: (c, k) => (k in c ? c[k] : (c[k] = gl.getUniformLocation(p, k))) });
      gl.useProgram(p);
      for (const [k, unit] of Object.entries(SAMPLERS)) if (u[k]) gl.uniform1i(u[k], unit);
      out = { p, u };
    } catch (err) {
      if (!lost) console.error('Studio:', name, err);
    }
    progs.set(name, out);
    return out;
  }
  const fxProg = (id) => program(id, () => HEAD + (id === 'dither' ? DITHER : FX[id].glsl) + TAIL);
  const layerProg = () => program('#layer', () => HEAD + LAYER);
  const sheetProg = () => program('#sheet', () => HEAD + SHEET);
  const posterProg = () => program('#poster', () => HEAD + POSTER);
  const textProg = () => program('#text', () => HEAD + TEXT);
  const reduceProg = () => program('#reduce', () => HEAD + REDUCE);
  const downProg = () => program('#down', () => HEAD + DOWN);
  const flowProg = () => program('#flow', () => HEAD + FLOW);
  const copyProg = () => program('#copy', () => HEAD + COPY);

  const mkTex = (filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const bind = (unit, tex) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  };
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // pares de texturas do tamanho do quadro: um pra peça, um pras miniaturas
  const pools = {};
  function pool(name, w, h) {
    let P = pools[name];
    if (P && P.w === w && P.h === h) return P;
    P?.t.forEach((x) => (gl.deleteTexture(x.tex), gl.deleteFramebuffer(x.fb)));
    P = { w, h, i: 0, t: [] };
    for (let i = 0; i < 2; i++) {
      gl.activeTexture(gl.TEXTURE7);
      // espelhado: distorção que sai do quadro continua a imagem em vez de borrar a borda
      const tex = mkTex(gl.LINEAR, gl.MIRRORED_REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      P.t.push({ tex, fb });
    }
    return (pools[name] = P);
  }

  // ---- texturas fixas ----
  gl.activeTexture(gl.TEXTURE7);
  const noiseTex = mkTex(gl.NEAREST, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, blueNoise(64));
  const white = mkTex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  const auxTex = mkTex(gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  const sortTex = mkTex(gl.NEAREST);
  const PUSH = 64;
  const pushMap = new Uint8Array(PUSH * PUSH * 2).fill(128);
  const pushTex = mkTex();
  let pushed = false;
  function uploadPush() {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, pushTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, PUSH, PUSH, 0, gl.RG, gl.UNSIGNED_BYTE, pushMap);
  }
  uploadPush();
  // o conversor manda 128, que não é exatamente zero depois do filtro: o shader desconta

  // ---- pintura: onde vale um efeito marcado como "Onde eu pintar" ----
  const paintMap = new Uint8Array(PAINT * PAINT);
  const paintTex = mkTex();
  let painted = false;
  function uploadPaint() {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, paintTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, PAINT, PAINT, 0, gl.RED, gl.UNSIGNED_BYTE, paintMap);
  }
  uploadPaint();
  // x, y de 0 a 1 (y pra cima); r em fração da altura; on: pinta ou apaga
  function paintAt(x0, y0, x1, y1, r, on) {
    const asp = canvas.width / canvas.height;
    const dx = (x1 - x0) * asp;
    const dy = y1 - y0;
    const L = dx * dx + dy * dy || 1;
    for (let j = 0; j < PAINT; j++)
      for (let i = 0; i < PAINT; i++) {
        const u = ((i + 0.5) / PAINT - x0) * asp;
        const v = (j + 0.5) / PAINT - y0;
        const k = Math.min(1, Math.max(0, (u * dx + v * dy) / L));
        // borda de um ponto do mapa, pra não sair em escada
        const a = Math.min(1, Math.max(0, (r - Math.hypot(u - dx * k, v - dy * k)) * PAINT * 0.7 + 0.5)) * 255;
        const o = j * PAINT + i;
        paintMap[o] = on ? Math.max(paintMap[o], a) : Math.min(paintMap[o], 255 - a);
      }
    painted = paintMap.some((v) => v > 127);
    uploadPaint();
    invalidate();
  }
  // guardada como liga/desliga: 2 KB por peça
  function getPaint() {
    if (!painted) return '';
    let s = '';
    for (let i = 0; i < paintMap.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) if (paintMap[i + k] > 127) b |= 1 << k;
      s += String.fromCharCode(b);
    }
    return btoa(s);
  }
  function setPaint(text) {
    paintMap.fill(0);
    try {
      const s = text ? atob(text) : '';
      if (s.length === paintMap.length / 8) for (let i = 0; i < paintMap.length; i++) paintMap[i] = (s.charCodeAt(i >> 3) >> (i & 7)) & 1 ? 255 : 0;
    } catch {}
    painted = paintMap.some((v) => v > 0);
    uploadPaint();
    invalidate();
  }

  // ---- os últimos quadros, pequenos, pros efeitos de tempo ----
  const past = { tex: null, fb: gl.createFramebuffer(), w: 0, h: 0, head: 0, n: 0, at: 0, flow: null };
  gl.activeTexture(gl.TEXTURE9);
  const pastTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, pastTex);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, PAST, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  function keepFrame(P, w, h, common) {
    const k = PAST_SIDE / Math.max(w, h);
    const gw = Math.max(8, Math.round(w * k));
    const gh = Math.max(8, Math.round(h * k));
    gl.activeTexture(gl.TEXTURE9);
    if (past.w !== gw || past.h !== gh) {
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, gw, gh, PAST, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      Object.assign(past, { w: gw, h: gh, n: 0, head: 0 });
    }
    bind(0, P.t[P.i].tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    common(downProg(), Math.max(0, Math.log2(w / gw)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, past.fb);
    gl.viewport(0, 0, gw, gh);
    // o primeiro quadro enche todos: sem passado preto no começo
    const put = past.n ? 1 : PAST;
    for (let i = 0; i < put; i++) {
      past.head = (past.head + 1) % PAST;
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, pastTex, 0, past.head);
      tri();
    }
    past.n++;
    past.at = performance.now();
    gl.activeTexture(gl.TEXTURE9);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.viewport(0, 0, w, h);
  }
  function measureFlow(w, h, common) {
    const F = pool('flow', 128, Math.max(16, Math.round((128 * h) / w)));
    const pr = flowProg();
    if (!pr) return;
    common(pr);
    gl.uniform1i(pr.u.uHead, past.head);
    gl.uniform1i(pr.u.uHistOn, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.t[0].fb);
    gl.viewport(0, 0, F.w, F.h);
    tri();
    bind(2, F.t[0].tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.viewport(0, 0, w, h);
    past.flow = F.t[0].tex;
  }

  // ---- texto escondido: um relevo macio que entorta o pontilhado ----
  const hideTex = mkTex();
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, hideTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  const hide = { key: '', w: 0, h: 0, px: null };
  function ensureHidden(text, w, h) {
    const key = [text, Math.round((w / h) * 100), fontTick].join('|');
    if (key === hide.key) return;
    hide.key = key;
    const W = 480;
    const H = Math.max(16, Math.round((W * h) / w));
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#000';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    // num cartaz em pé a palavra comprida quebra letra por letra
    const word = String(text || '').trim();
    const rows = W / H < 0.9 && word.length > 3 && !word.includes(' ') ? word.match(new RegExp(`.{1,${Math.ceil(word.length / 2)}}`, 'gu')) : word.split(/\s+/);
    x.font = '700 100px "Space Grotesk", system-ui, sans-serif';
    const fit = Math.min(...rows.map((l) => (W * 0.92) / Math.max(1, x.measureText(l).width)), (H * 0.92) / (rows.length * 92));
    x.font = `700 ${100 * fit}px "Space Grotesk", system-ui, sans-serif`;
    rows.forEach((l, i) => x.fillText(l, W / 2, H / 2 + (i - (rows.length - 1) / 2) * 92 * fit + 5 * fit));
    // reduz e amplia: borda macia, sem depender de filtro do canvas
    const s = document.createElement('canvas');
    s.width = 96;
    s.height = Math.max(8, Math.round((96 * H) / W));
    const y = s.getContext('2d', { willReadFrequently: true });
    y.imageSmoothingQuality = 'high';
    y.drawImage(c, 0, 0, s.width, s.height);
    Object.assign(hide, { w: s.width, h: s.height, px: y.getImageData(0, 0, s.width, s.height).data });
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, hideTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, s);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }
  function hideAt(u, v) {
    const x = Math.min(hide.w - 1.001, Math.max(0, u * hide.w - 0.5));
    const y = Math.min(hide.h - 1.001, Math.max(0, (1 - v) * hide.h - 0.5));
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const at = (a, b) => hide.px[((j + b) * hide.w + i + a) * 4];
    const [f, g] = [x - i, y - j];
    return ((at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g) / 255;
  }

  // ---- atlas em ordem de preenchimento: ícones do tema e letras ----
  const mkRank = () => {
    gl.activeTexture(gl.TEXTURE7);
    const tex = mkTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 1, 1, 0, gl.RED, gl.FLOAT, new Float32Array([0.5]));
    return { tex, key: '', n: 0, cover: new Float32Array(16).fill(0.5) };
  };
  const icons = mkRank();
  const letters = mkRank();
  // cv: 4×4 casas; canal de alfa = a forma
  function fillRank(R, cv, n) {
    const src = cv.width / ATLAS_GRID;
    const c = document.createElement('canvas');
    c.width = c.height = ICON;
    const x = c.getContext('2d', { willReadFrequently: true });
    const big = new Float32Array((ICON * 4) ** 2).fill(1);
    for (let i = 0; i < n; i++) {
      const ox = i % 4;
      const oy = (i / 4) | 0;
      x.clearRect(0, 0, ICON, ICON);
      x.drawImage(cv, ox * src, oy * src, src, src, 0, 0, ICON, ICON);
      const px = x.getImageData(0, 0, ICON, ICON).data;
      const a = new Float32Array(ICON * ICON);
      for (let k = 0; k < a.length; k++) a[k] = px[k * 4 + 3] / 255;
      const { rank, cover } = rankShape(a, ICON);
      R.cover[i] = cover;
      for (let y = 0; y < ICON; y++) big.set(rank.subarray(y * ICON, (y + 1) * ICON), (oy * ICON + y) * ICON * 4 + ox * ICON);
    }
    if (dead || lost) return;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, R.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, ICON * 4, ICON * 4, 0, gl.RED, gl.FLOAT, big);
    R.n = n;
  }
  let iconReq = 0;
  function ensureIcons(allowed, defs) {
    const keys = atlasKeys(allowed, defs || SHAPES);
    const key = keys.join('|');
    if (key === icons.key) return;
    icons.key = key;
    const req = ++iconReq;
    buildAtlas(keys, defs || SHAPES, ICON)
      .then((cv) => {
        if (req !== iconReq || dead) return;
        fillRank(icons, cv, keys.length);
        invalidate();
        onReady?.();
      })
      .catch((err) => console.error(err));
  }
  function ensureLetters(text) {
    const list = [...(text || 'KATA').replace(/\s+/g, '')].slice(0, 16);
    if (!list.length) list.push('K');
    const key = list.join('');
    if (key === letters.key) return;
    letters.key = key;
    const S = ICON;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S * 4;
    const x = cv.getContext('2d');
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    list.forEach((ch, i) => {
      // a letra enche a casa, larga ou estreita
      x.font = `700 ${S}px "Space Grotesk", system-ui, sans-serif`;
      const m = x.measureText(ch);
      const w = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
      const h = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
      x.save();
      x.translate((i % 4) * S + S / 2, ((i / 4) | 0) * S + S / 2);
      const k = (S * 0.84) / Math.max(w, h);
      x.scale(Math.min(k * 1.35, (S * 0.84) / w), Math.min(k * 1.35, (S * 0.84) / h));
      x.fillText(ch, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      x.restore();
    });
    fillRank(letters, cv, list.length);
  }

  // ---- fotos ----
  // key → { tex, aspect, info, cut, cutKey, px, el, live }
  const media = new Map();
  const SMALL = 256;
  function measure(m, drawTo) {
    const k = SMALL / Math.max(m.w, m.h);
    const w = Math.max(8, Math.round(m.w * k));
    const h = Math.max(8, Math.round(m.h * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    drawTo(x, w, h);
    m.px = x.getImageData(0, 0, w, h).data;
    m.sw = w;
    m.sh = h;
    m.info = analyze(m.px, w, h);
    m.cutKey = -1;
  }
  function upload(m, src) {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    // cor já multiplicada pelo alfa: sem isso a beirada de PNG recortado fica preta
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  function newMedia(w, h) {
    gl.activeTexture(gl.TEXTURE7);
    return { tex: mkTex(), w, h, aspect: w / h, info: null, cutTex: null, cutKey: -1, live: false, el: null };
  }
  function dropMedia(key) {
    const m = media.get(key);
    if (!m) return;
    gl.deleteTexture(m.tex);
    if (m.cutTex) gl.deleteTexture(m.cutTex);
    media.delete(key);
  }
  // el: imagem, canvas ou <video>. live: lê um quadro novo a cada desenho
  function setMedia(key, el, live = false) {
    dropMedia(key);
    const w = el.videoWidth || el.naturalWidth || el.width;
    const h = el.videoHeight || el.naturalHeight || el.height;
    if (!w || !h) return null;
    const m = newMedia(w, h);
    let src = el;
    if (!live && Math.max(w, h) > MAX_TEX) {
      const k = MAX_TEX / Math.max(w, h);
      src = document.createElement('canvas');
      src.width = Math.round(w * k);
      src.height = Math.round(h * k);
      const x = src.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(el, 0, 0, src.width, src.height);
    }
    upload(m, src);
    measure(m, (x, a, b) => x.drawImage(src, 0, 0, a, b));
    m.live = live;
    m.el = live ? el : null;
    media.set(key, m);
    invalidate();
    return m;
  }
  // foto de exemplo: desenhada uma vez pela placa
  function sample(id) {
    const key = 'sample:' + id;
    if (media.has(key)) return media.get(key);
    const pr = program(key, () => sampleFrag(id));
    if (!pr) return null;
    const n = 1280;
    const m = newMedia(n, n);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    gl.viewport(0, 0, n, n);
    gl.useProgram(pr.p);
    tri();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    media.set(key, m);
    const out = readMedia(m, SMALL);
    measure(m, (x) => x.putImageData(out, 0, 0));
    return m;
  }
  // uma foto da placa de volta como imagem pequena (miniatura, medição)
  function readMedia(m, side) {
    const k = side / Math.max(m.w, m.h);
    const w = Math.max(8, Math.round(m.w * k));
    const h = Math.max(8, Math.round(m.h * k));
    const P = pool('mini', w, h);
    const pr = copyProg();
    gl.useProgram(pr.p);
    bind(0, m.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[0].fb);
    gl.viewport(0, 0, w, h);
    tri();
    return flip(readBack(w, h), w, h);
  }
  function mediaThumb(key, side = 96) {
    const m = media.get(key) || (key.startsWith('sample:') ? sample(key.slice(7)) : null);
    return m ? toCanvas(readMedia(m, side)) : null;
  }
  function cutOf(m, tol) {
    if (m.cutKey !== tol) {
      m.cutKey = tol;
      gl.activeTexture(gl.TEXTURE7);
      if (!m.cutTex) m.cutTex = mkTex();
      gl.bindTexture(gl.TEXTURE_2D, m.cutTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.sw, m.sh, 0, gl.RED, gl.UNSIGNED_BYTE, cutBackground(m.px, m.sw, m.sh, tol / 100));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }
    return m.cutTex;
  }

  const readBack = (w, h) => {
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  function flip(px, w, h) {
    const out = new ImageData(w, h);
    for (let y = 0; y < h; y++) out.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
    return out;
  }
  function toCanvas(data) {
    const c = document.createElement('canvas');
    c.width = data.width;
    c.height = data.height;
    c.getContext('2d').putImageData(data, 0, 0);
    return c;
  }

  // ---- texto ----
  const textTex = (gl.activeTexture(gl.TEXTURE7), mkTex());
  let textKey = '';
  let textSpan = [0, 0];
  let textBox = null; // onde o texto ficou, pra caixa com alças
  function ensureText(T, w, h) {
    const k = Math.min(1, 2400 / Math.max(w, h));
    const W = Math.max(2, Math.round(w * k));
    const H = Math.max(2, Math.round(h * k));
    const key = [W, H, T.text, T.font, T.size, T.x, T.y, T.fit, T.lead, T.turn, T.rot].join('|');
    if (key === textKey) return;
    textKey = key;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    const lines = String(T.text).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8);
    const base = 200;
    const font = `700 ${base}px ${T.font === 'Space Grotesk' ? '"Space Grotesk", system-ui, sans-serif' : T.font}`;
    x.font = font;
    const boxes = lines.map((l) => {
      const m = x.measureText(l);
      return { l, m, w: Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), up: Math.max(1, m.actualBoundingBoxAscent), dn: Math.max(0, m.actualBoundingBoxDescent) };
    });
    const turned = T.turn === 1;
    const AW = turned ? H : W;
    const AH = turned ? W : H;
    // Linha cheia: cada linha vai de um lado ao outro. Senão, todas no mesmo corpo
    const widest = Math.max(1, ...boxes.map((b) => b.w));
    const gap = (T.lead / 100) * 0.22 * base;
    let scale = boxes.map((b) => ((AW * 0.94) / (T.fit ? b.w : widest)) * (T.size / 100));
    const total = () => boxes.reduce((s, b, i) => s + (b.up + b.dn) * scale[i] + (i ? gap * Math.min(scale[i], scale[i - 1]) : 0), 0);
    // não passa da altura (a não ser que peçam maior que 100%)
    const over = total() / (AH * 0.94 * Math.max(1, T.size / 100));
    if (over > 1) scale = scale.map((s) => s / over);
    const tall = total();
    x.save();
    x.translate(W / 2 + (T.x / 100) * W * 0.5, H / 2 + (T.y / 100) * H * 0.5);
    x.rotate(((T.rot || 0) * Math.PI) / 180);
    const wide = Math.max(1, ...boxes.map((b, i) => b.w * scale[i]));
    textBox = { cx: 0.5 + T.x / 200, cy: 0.5 + T.y / 200, w: (turned ? tall : wide) / H, h: (turned ? wide : tall) / H, rot: T.rot || 0 };
    if (turned) x.rotate(-Math.PI / 2);
    let y = -tall / 2;
    boxes.forEach((b, i) => {
      if (i) y += gap * Math.min(scale[i], scale[i - 1]);
      y += b.up * scale[i];
      x.save();
      x.translate(((b.m.actualBoundingBoxLeft - b.m.actualBoundingBoxRight) / 2) * scale[i], y);
      x.scale(scale[i], scale[i]);
      x.fillText(b.l, 0, 0);
      x.restore();
      y += b.dn * scale[i];
    });
    x.restore();
    const cy = 0.5 - T.y / 200;
    const half = (turned ? W * 0.94 : tall) / 2 / H + 0.02;
    textSpan = [cy - half, cy + half];
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, textTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  }

  // ---- cartaz: barras e letra em cor chapada ----
  const posterTex = {}; // um par por destino (peça, miniaturas)
  // mede a imagem pronta embaixo de cada letra. Uma vez por mudança, pra a base
  // não ficar piscando no vídeo
  let optTick = 0;
  function lookOf(R, name, from, w, h, common) {
    const k = 120 / Math.max(w, h);
    const gw = Math.max(4, Math.round(w * k));
    const gh = Math.max(4, Math.round(h * k));
    const tag = name === 'main' ? `${optTick}|${gw}|${gh}` : '';
    if (tag && R.tag === tag) return;
    R.tag = tag;
    const px = shrink(from, gw, gh, () => common(copyProg()));
    gl.viewport(0, 0, w, h);
    const L = new Float32Array(gw * gh);
    for (let i = 0; i < L.length; i++) L[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
    R.look = (x, y, a, b) => {
      const x0 = Math.max(0, Math.floor(x * gw));
      const x1 = Math.min(gw, Math.ceil((x + a) * gw));
      const y0 = Math.max(0, Math.floor((1 - y - b) * gh));
      const y1 = Math.min(gh, Math.ceil((1 - y) * gh));
      // a letra comprida some num pedaço só: conta também o pior quarto
      const part = [0, 0, 0, 0];
      const long = x1 - x0 > y1 - y0;
      let bad = 0;
      let sum = 0;
      let n = 0;
      for (let j = y0; j < y1; j++)
        for (let i = x0; i < x1; i++) {
          let m = 0;
          let c = 0;
          for (let q = Math.max(0, j - 6); q <= Math.min(gh - 1, j + 6); q += 2) for (let p = Math.max(0, i - 6); p <= Math.min(gw - 1, i + 6); p += 2) ((m += L[q * gw + p]), c++);
          const ink = m / c > 0.5 ? 0 : 0.92;
          if (Math.abs(L[j * gw + i] - ink) < 0.34) {
            bad++;
            part[Math.min(3, Math.floor(long ? ((i - x0) * 4) / (x1 - x0) : ((j - y0) * 4) / (y1 - y0)))]++;
          }
          sum += L[j * gw + i];
          n++;
        }
      return { busy: n > 0 && (bad / n > 0.075 || Math.max(...part) / (n / 4) > 0.3), light: sum / Math.max(1, n) > 0.5 };
    };
    R.key = '';
  }
  // a prancha é desenhada em 2D no tamanho certo e guardada até mudar
  let planTex = null;
  let planKey = '';
  function ensurePlan(plan, w, h) {
    const key = [plan.key, w, h].join('|');
    if (key === planKey) return;
    planKey = key;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    plan.draw(c.getContext('2d'), w, h);
    gl.activeTexture(gl.TEXTURE4);
    planTex ||= mkTex();
    gl.bindTexture(gl.TEXTURE_2D, planTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  function ensurePoster(name, T, w, h, palette, from, common) {
    let R = posterTex[name];
    gl.activeTexture(gl.TEXTURE7);
    if (!R) R = posterTex[name] = { over: mkTex(), neg: mkTex(), key: '' };
    if (T.base) lookOf(R, name, from, w, h, common);
    const pal = { dark: palette.ramp[0], light: palette.ramp.at(-1) };
    const key = JSON.stringify([w, h, T, pal, fontTick]);
    if (key === R.key) return R;
    R.key = key;
    const made = drawPoster(w, h, { ...T, look: R.look }, pal);
    R.boxes = made.boxes;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const k of ['over', 'neg']) {
      gl.bindTexture(gl.TEXTURE_2D, R[k]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, made[k]);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return R;
  }
  let fontTick = 0;

  // ---- estado ----
  let opts = { layers: [], stack: [], palette: null, shapes: null, shapeDefs: null, motion: false, speed: 1, amount: 60, drift: 0, center: [0, 0], text: null, poster: null, letters: 'KATA' };
  let playing = false;
  let raf = 0;
  let t0 = performance.now();
  let tPaused = 0;
  let rec = null;
  let onReady = null;
  const time = () => (playing ? (performance.now() - t0) / 1000 : tPaused);
  const loopSec = () => LOOP / (opts.speed || 1);

  let pal = { bg: [0, 0, 0], colors: [], ramp: ['#000000', '#ffffff'], hex: [] };
  function readPalette(p) {
    const hex = (p?.colors || []).slice(0, 8);
    const bg = p?.bg || '#0a0a0a';
    return { bg: hexToRgb(bg), colors: hex.map(hexToRgb), hex, bgHex: bg, ramp: toneRamp(hex, bg) };
  }
  // as cores que um Pontilhar usa, na ordem dele
  function rampFor(mode, order, P = pal) {
    if (mode === 1) return swapRamp(P.ramp, order);
    if (mode === 3) {
      const n = P.ramp.length;
      const pairs = [];
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([P.ramp[i], P.ramp[j]]);
      if (!pairs.length) return P.ramp;
      // primeiro os pares que contrastam mais
      const L = (h) => hexToRgb(h).reduce((s, v, i) => s + v * [0.299, 0.587, 0.114][i], 0);
      pairs.sort((a, b) => Math.abs(L(b[0]) - L(b[1])) - Math.abs(L(a[0]) - L(a[1])));
      const pr = pairs[Math.floor((order - 1) / 2) % pairs.length];
      return order % 2 ? pr : [pr[1], pr[0]];
    }
    return P.ramp;
  }
  const flat3 = (list) => {
    const a = new Float32Array(24);
    list.slice(0, 8).forEach((c, i) => a.set(c, i * 3));
    return a;
  };

  // ---- um quadro ----
  // target: 'main' (canvas) ou 'mini'. Devolve o par de texturas; a imagem
  // pronta está em P.t[P.i]
  function compose(name, w, h, o, phase) {
    const P = pool(name, w, h);
    P.i = 0;
    const U = o.unit ?? Math.max(w, h) / REF;
    const mv = o.motion ? o.amount / 100 : 0;
    const C = [0.5 + o.center[0] / 200, 0.5 - o.center[1] / 200];
    const palette = o.pal || pal;
    gl.viewport(0, 0, w, h);
    const common = (pr, dot = 0) => {
      const { u } = pr;
      gl.useProgram(pr.p);
      gl.uniform2f(u.uRes, w, h);
      gl.uniform2f(u.uC, C[0], C[1]);
      gl.uniform1f(u.uU, U);
      gl.uniform1f(u.uPh, phase);
      gl.uniform1f(u.uMv, mv);
      gl.uniform1f(u.uDot, dot);
      gl.uniform3fv(u.uBg, palette.bg);
      gl.uniform3fv(u.uPal, flat3(palette.colors));
      gl.uniform1i(u.uPn, palette.colors.length);
    };
    const useRamp = (u, list) => {
      gl.uniform3fv(u.uRamp, flat3(list.map(hexToRgb)));
      gl.uniform1i(u.uRn, list.length);
    };
    const useIcons = (u, R) => {
      bind(1, R.tex);
      gl.uniform1fv(u.uCov, R.cover);
      gl.uniform1i(u.uIn, Math.max(1, R.n));
    };
    // lê de uma, escreve na outra
    const pass = (mip, other) => {
      const from = other || P.t[P.i];
      const to = P.t[1 - P.i];
      bind(0, from.tex);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
      tri();
      P.i = 1 - P.i;
    };

    // fotos
    bind(3, noiseTex);
    bind(6, pushTex);
    const shown = o.layers.filter((l) => l.on !== false && media.has(l.src));
    if (!shown.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[0].fb);
      gl.clearColor(...palette.bg, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const lp = shown.length ? layerProg() : null;
    // o xerox entra por cima de tudo, sem pontilhar
    const isXerox = (l) => l !== shown[0] && l.blend >= XEROX;
    const drawLayer = (l, mask) => {
      const i = shown.indexOf(l);
      if (!lp) return;
      const m = media.get(l.src);
      if (m.live && m.el.readyState >= 2 && !o.still) upload(m, m.el);
      common(lp);
      const { u } = lp;
      useIcons(u, icons);
      bind(4, m.tex);
      bind(5, l.cut > 0 || mask ? cutOf(m, l.cut || 35) : white);
      gl.uniform1i(u.uMaskOut, mask ? 1 : 0);
      gl.uniform1i(u.uFirst, i === 0 ? 1 : 0);
      gl.uniform1f(u.uLA, m.aspect);
      gl.uniform1f(u.uZoom, l.zoom / 100);
      gl.uniform1f(u.uRot, (-l.rot * Math.PI) / 180);
      gl.uniform1f(u.uOp, l.op / 100);
      gl.uniform1f(u.uKey, mask ? 35 : l.cut);
      gl.uniform2f(u.uFlip, l.flip ? -1 : 1, l.flipV ? -1 : 1);
      gl.uniform2f(u.uStr, (l.sx ?? 100) / 100, (l.sy ?? 100) / 100);
      gl.uniform4f(u.uCrop, (l.cl || 0) / 100, (l.cb || 0) / 100, (l.cr || 0) / 100, (l.ct || 0) / 100);
      gl.uniform1fv(u['uAdj[0]'] ?? u.uAdj, ['br', 'co', 'sh', 'hi', 'sa', 'te', 'shp', 'blu'].map((k) => (l[k] || 0) / 100));
      gl.uniform1f(u.uNeg, l.neg ? 1 : 0);
      const dr = (mv > 0 ? o.drift / 100 : 0) * 0.09;
      const a = phase + i * 2.2;
      gl.uniform2f(u.uPos, l.x / 100 + Math.cos(a) * dr, -l.y / 100 + Math.sin(a) * dr);
      gl.uniform3f(u.uLv, ...(l.auto ? [m.info.lo, m.info.hi, m.info.gamma] : [0, 1, 1]));
      const ink = palette.colors[(l.tint - 1) % Math.max(1, palette.colors.length)] || [1, 1, 1];
      gl.uniform1i(u.uTint, l.tint > 0 ? 1 : 0);
      gl.uniform3fv(u.uInk, ink);
      gl.uniform1i(u.uBlend, i === 0 ? 0 : l.blend);
      gl.uniform1i(u.uShape, l.shape > 0 && icons.n ? (l.shape - 1) % icons.n : -1);
      gl.uniform3fv(u.uDark, hexToRgb(palette.ramp[0]));
      gl.uniform3fv(u.uLight, hexToRgb(palette.ramp.at(-1)));
      if (!mask) return pass(false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fb);
      tri();
    };
    shown.filter((l) => !isXerox(l)).forEach((l) => drawLayer(l));
    const on = o.stack.filter((f) => f.on);
    // assunto: a foto de baixo sem o fundo
    if (on.some((f) => f.w === 11 || f.w === 12)) {
      const M = pool(name + ':subj', w, h);
      if (shown.length) drawLayer(shown[0], M.t[0]);
      bind(11, M.t[0].tex);
    }
    const wantPast = on.some((f) => FX[f.id].hist);
    const moving = (mv > 0 && playing) || shown.some((l) => media.get(l.src).live && !media.get(l.src).el.paused);
    if (name === 'main' && wantPast && moving && !sizing && performance.now() - past.at >= 90) {
      keepFrame(P, w, h, common);
      if (on.some((f) => FX[f.id].flow)) measureFlow(w, h, common);
    }
    const pastOn = name === 'main' && past.n > 0 ? 1 : 0;
    const beat = name === 'main' && o.sound ? o.sound() : null;

    const T = o.text;
    const drawText = () => {
      const pr = textProg();
      if (!pr) return;
      ensureText(T, w, h);
      common(pr);
      const { u } = pr;
      bind(4, textTex);
      const col = (i) => (i <= 0 ? palette.bg : palette.colors[(i - 1) % Math.max(1, palette.colors.length)] || [1, 1, 1]);
      gl.uniform1i(u.uMode, T.mode);
      gl.uniform3fv(u.uInk, col(T.ink));
      gl.uniform1i(u.uBandOn, T.band > 0 ? 1 : 0);
      gl.uniform3fv(u.uBand, col(T.band - 1));
      gl.uniform2f(u.uSpan, textSpan[0], textSpan[1]);
      pass(false);
    };
    const hasText = T && T.on && String(T.text).trim();
    if (hasText && T.under) drawText();

    // efeitos
    bind(8, paintTex);
    const mixed = on.some((f) => f.w >= MIXED && FX[f.id].points);
    let clean = null; // a foto de antes do primeiro pontilhado
    for (let f of on) {
      const def = FX[f.id];
      const pr = fxProg(f.id);
      if (!pr) continue;
      const { u } = pr;
      // o grave engorda o ponto, o agudo alisa
      if (beat && def.points) {
        const v = [...f.v];
        const set = (k, fn) => {
          const i = paramIndex(f.id, k);
          if (i >= 0) v[i] = Math.min(def.p[i].max, fn(v[i]));
        };
        set('dot', (x) => x * (1 + beat.low * 2.2));
        set('flat', (x) => x + beat.high * 60);
        f = { ...f, v };
      }
      const val = (k) => f.v[paramIndex(f.id, k)] ?? 0;
      const mod = val('mod');
      if (mod === 5) ensureHidden(o.hidden, w, h);
      if (mixed && def.points && !clean) {
        clean = pool(name + ':clean', w, h).t[0];
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.t[P.i].fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, clean.fb);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      const from = clean && def.points && f.w >= MIXED ? clean : null;
      let dot = 0;
      if (f.id === 'dither') {
        dot = Math.max(1, Math.round(f.v[D.dot] * U));
        const ramp = rampFor(f.v[D.color], f.v[D.order], palette);
        if (isSpread(f.v[D.pat])) spread(from || P.t[P.i], w, h, dot, f, ramp, common, { phase: mv > 0 ? phase : 0, center: C, unit: U });
        common(pr, dot);
        useRamp(u, ramp);
        useIcons(u, f.v[D.pat] === PAT.letters ? letters : icons);
        bind(2, auxTex);
      } else {
        if (def.cpu === 'sort') sorted(P.t[P.i], w, h, f, common);
        common(pr);
        if (def.icons) useIcons(u, icons);
        if (def.ramp) useRamp(u, swapRamp(palette.ramp, f.v[paramIndex(f.id, def.ramp)] || 1));
        if (def.cpu === 'sort') bind(2, sortTex);
      }
      gl.uniform1fv(u.uP, Float32Array.from({ length: 16 }, (_, i) => f.v[i] ?? 0));
      gl.uniform1i(u.uW, f.w || 0);
      gl.uniform1i(u.uM, mod);
      gl.uniform1f(u.uMa, val('modAmt') / 100);
      gl.uniform1f(u.uMs, Math.max(1, val('modSize')));
      if (mod === 5) bind(10, hideTex);
      if (def.hist) {
        gl.uniform1i(u.uHead, past.head);
        gl.uniform1i(u.uHistOn, pastOn);
        if (def.flow) bind(2, past.flow || auxTex);
      }
      bind(12, P.t[P.i].tex);
      gl.viewport(0, 0, w, h);
      pass(def.mip || f.w === 15, from);
    }
    shown.filter(isXerox).forEach((l) => drawLayer(l));
    const sp = name === 'main' && o.plan ? sheetProg() : null;
    if (sp) {
      ensurePlan(o.plan, w, h);
      common(sp);
      bind(4, planTex);
      pass(false);
    }
    const pp = o.poster?.layout ? posterProg() : null;
    if (pp) {
      const R = ensurePoster(name, o.poster, w, h, palette, P.t[P.i], common);
      common(pp);
      useRamp(pp.u, palette.ramp);
      bind(4, R.over);
      bind(5, R.neg);
      pass(true);
    }
    if (hasText && !T.under) drawText();
    return P;
  }

  // imagem pequena de volta pro processador, lida da textura atual
  function shrink(from, gw, gh, setup) {
    const S = pool('cpu', gw, gh);
    bind(0, from.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    setup();
    gl.bindFramebuffer(gl.FRAMEBUFFER, S.t[0].fb);
    gl.viewport(0, 0, gw, gh);
    tri();
    return readBack(gw, gh);
  }
  function spread(from, w, h, dot, f, ramp, common, { phase, center, unit }) {
    const gw = Math.ceil(w / dot);
    const gh = Math.ceil(h / dot);
    const px = shrink(from, gw, gh, () => common(reduceProg(), dot));
    const kind = f.v[D.mod] || 0;
    const shift = modField(px, gw, gh, { kind, amt: f.v[D.modAmt] / 100, size: kind === 4 ? f.v[D.modSize] : (f.v[D.modSize] * unit) / dot, phase, center, hide: hideAt });
    const out = spreadError(px, gw, gh, { kernel: PATTERNS[f.v[D.pat]][0], ramp: ramp.map(hexToRgb), mode: f.v[D.color], flat: f.v[D.flat] / 100, hard: f.v[D.hard] / 100, shift });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, auxTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }
  function sorted(from, w, h, f, common) {
    const k = SORT_SIDE / Math.max(w, h);
    const gw = Math.max(4, Math.round(w * k));
    const gh = Math.max(4, Math.round(h * k));
    const px = shrink(from, gw, gh, () => common(copyProg()));
    const [dir, lo, hi, len, rev] = f.v;
    const out = sortOffsets(px, gw, gh, { vertical: dir === 1, lo: Math.min(lo, hi) / 100, hi: Math.max(lo, hi) / 100, len: len / 100, reverse: rev === 1 });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sortTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, gw, gh, 0, gl.RED, gl.FLOAT, out);
  }

  const phaseAt = (t) => ((t % loopSec()) / loopSec()) * Math.PI * 2;
  function draw(t) {
    if (lost || dead || !canvas.width) return;
    const w = canvas.width;
    const h = canvas.height;
    const P = compose('main', w, h, opts, phaseAt(t));
    const pr = copyProg();
    gl.useProgram(pr.p);
    bind(0, P.t[P.i].tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    tri();
  }

  /**
   * Miniatura com outros efeitos, sem mexer na peça. over: { stack, layers,
   * text, palette }. Devolve ImageData. A unidade fica maior que a real, senão
   * o pontilhado some numa imagem de 100 px.
   */
  function mini(w, h, over = {}) {
    if (lost || dead) return null;
    const o = { ...opts, motion: false, still: true, unit: over.unit ?? Math.max(w, h) / REF, ...over };
    if (over.palette) o.pal = readPalette(over.palette);
    if (o.stack.some((f) => f.on && f.id === 'dither' && f.v[D.pat] === PAT.letters)) ensureLetters(opts.letters);
    const P = compose('mini', w, h, o, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
    return flip(readBack(w, h), w, h);
  }

  let dirty = true;
  let lastDraw = 0;
  const hasLive = () => opts.layers.some((l) => l.on !== false && media.get(l.src)?.live && !media.get(l.src).el.paused);
  function loop() {
    raf = 0;
    if (lost || dead) return;
    const now = performance.now();
    if (rec) rec.recorder && recFrame();
    else if (dirty || ((playing || hasLive() || opts.sound) && document.visibilityState !== 'hidden' && now - lastDraw >= 31)) {
      dirty = false;
      lastDraw = now;
      draw(time());
    }
    if (rec || playing || hasLive() || opts.sound || dirty) kick();
  }
  function kick() {
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function invalidate() {
    dirty = true;
    kick();
  }
  function setOptions(next) {
    opts = { ...opts, ...next };
    optTick++;
    if (next.palette) pal = readPalette(next.palette);
    if ('shapes' in next) ensureIcons(opts.shapes, opts.shapeDefs);
    if (opts.stack.some((f) => f.on && f.id === 'dither' && f.v[D.pat] === PAT.letters)) ensureLetters(opts.letters);
    if (opts.motion && !playing) {
      t0 = performance.now() - tPaused * 1000;
      playing = true;
    } else if (!opts.motion && playing) {
      tPaused = time();
      playing = false;
    }
    invalidate();
  }
  function setSize(w, h) {
    w = Math.max(2, Math.round(w));
    h = Math.max(2, Math.round(h));
    if (rec || (canvas.width === w && canvas.height === h)) return;
    canvas.width = w;
    canvas.height = h;
    draw(time());
  }

  // ---- empurrar com o mouse ----
  // x, y de 0 a 1 (y pra cima); dx, dy o quanto a mão andou; r em fração da altura
  function pushAt(x, y, dx, dy, r) {
    const asp = canvas.width / canvas.height;
    const old = pushMap.slice();
    const read = (i, j, c) => old[(Math.min(PUSH - 1, Math.max(0, j)) * PUSH + Math.min(PUSH - 1, Math.max(0, i))) * 2 + c] - 128;
    for (let j = 0; j < PUSH; j++)
      for (let i = 0; i < PUSH; i++) {
        const u = (i + 0.5) / PUSH;
        const v = (j + 0.5) / PUSH;
        const d = Math.hypot((u - x) * asp, v - y) / r;
        if (d >= 1) continue;
        const k = (1 - d * d) ** 2;
        // arrasta também o que já tinha sido empurrado, pra dar pra puxar longe
        const si = Math.round(i - dx * k * PUSH);
        const sj = Math.round(j - dy * k * PUSH);
        const o = (j * PUSH + i) * 2;
        pushMap[o] = Math.min(255, Math.max(1, Math.round(128 + read(si, sj, 0) - (dx * k * 127) / 0.35)));
        pushMap[o + 1] = Math.min(255, Math.max(1, Math.round(128 + read(si, sj, 1) - (dy * k * 127) / 0.35)));
      }
    pushed = true;
    uploadPush();
    invalidate();
  }
  function getPush() {
    if (!pushed) return '';
    let s = '';
    pushMap.forEach((b) => (s += String.fromCharCode(b)));
    return btoa(s);
  }
  function setPush(text) {
    pushMap.fill(128);
    pushed = false;
    if (text) {
      try {
        const s = atob(text);
        if (s.length === pushMap.length) {
          for (let i = 0; i < s.length; i++) pushMap[i] = s.charCodeAt(i);
          pushed = true;
        }
      } catch {}
    }
    uploadPush();
    invalidate();
  }

  // ---- arquivos ----
  let sizing = false; // exportando: não guarda quadro no passado
  function atSize(W, H, fn) {
    sizing = true;
    const w = canvas.width;
    const h = canvas.height;
    const fit = Math.min(1, maxSide / Math.max(W, H));
    try {
      canvas.width = Math.round(W * fit);
      canvas.height = Math.round(H * fit);
      draw(time());
      return fn();
    } finally {
      canvas.width = w;
      canvas.height = h;
      draw(time());
      sizing = false;
    }
  }
  function exportPNG(W, H) {
    if (rec) return Promise.resolve(null);
    return atSize(W, H, () => new Promise((r) => canvas.toBlob(r, 'image/png')));
  }

  /**
   * O PNG por cor. 'clear' tira a cor do fundo; 'inks' devolve um PNG preto
   * por cor, pra serigrafia ou riso. Cada ponto vai pra cor mais próxima.
   */
  function exportParts(W, H, kind, extra = []) {
    if (rec) return Promise.resolve(null);
    const list = [...new Set([pal.bgHex, ...pal.hex, ...extra].map((c) => c.toLowerCase()))];
    const rgb = list.map((c) => hexToRgb(c).map((v) => v * 255));
    const [w, h, px] = atSize(W, H, () => {
      const P = compose('main', canvas.width, canvas.height, opts, phaseAt(time()));
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
      return [canvas.width, canvas.height, readBack(canvas.width, canvas.height)];
    });
    const img = flip(px, w, h);
    const src = new Uint32Array(img.data.buffer);
    const memo = new Map();
    const idx = new Uint8Array(w * h);
    for (let i = 0; i < idx.length; i++) {
      let k = memo.get(src[i]);
      if (k === undefined) {
        const o = i * 4;
        let bd = Infinity;
        rgb.forEach((c, j) => {
          const d = (c[0] - img.data[o]) ** 2 + (c[1] - img.data[o + 1]) ** 2 + (c[2] - img.data[o + 2]) ** 2;
          if (d < bd) ((bd = d), (k = j));
        });
        memo.set(src[i], k);
      }
      idx[i] = k;
    }
    const png = (at) => {
      const out = new ImageData(w, h);
      const o = new Uint32Array(out.data.buffer);
      for (let i = 0; i < o.length; i++) o[i] = at(i);
      return new Promise((r) => toCanvas(out).toBlob(r, 'image/png'));
    };
    if (kind === 'clear') return png((i) => (idx[i] ? src[i] : 0));
    const used = list.map((c, j) => [c, j]).filter(([, j]) => idx.includes(j));
    return Promise.all(used.map(async ([color, j]) => ({ color, blob: await png((i) => (idx[i] === j ? 0xff000000 : 0)) })));
  }

  /**
   * SVG: só quando o último efeito é um Pontilhar de ponto igual. Cada cor vira
   * um caminho; pontos vizinhos da mesma cor viram um retângulo só.
   */
  function exportSVG() {
    const last = opts.stack.filter((f) => f.on).at(-1);
    if (!last || last.id !== 'dither') return { why: 'last' };
    if (last.w || opts.stack.some((f) => f.on && f.w >= MIXED && FX[f.id].points)) return { why: 'where' };
    if (last.v[D.point] && !isIconPat(last.v[D.pat]) && last.v[D.dot] >= 4) return { why: 'point' };
    const w = canvas.width;
    const h = canvas.height;
    const P = compose('main', w, h, opts, phaseAt(time()));
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
    const px = readBack(w, h);
    invalidate();
    const dot = Math.max(1, Math.round((last.v[D.dot] * Math.max(w, h)) / REF));
    const gw = Math.ceil(w / dot);
    const gh = Math.ceil(h / dot);
    const own = last.v[D.color] === 4;
    const near = new Map();
    const set = [...new Set([pal.bgHex, ...pal.hex])].map((x) => [x, hexToRgb(x).map((v) => v * 255)]);
    const colorAt = (gx, gy) => {
      const x = Math.min(w - 1, gx * dot + (dot >> 1));
      const y = h - 1 - Math.min(h - 1, gy * dot + (dot >> 1));
      const o = (y * w + x) * 4;
      const k = (px[o] << 16) | (px[o + 1] << 8) | px[o + 2];
      if (!near.has(k)) {
        let best = '#' + k.toString(16).padStart(6, '0');
        if (!own) {
          let bd = Infinity;
          for (const [hex, c] of set) {
            const d = (c[0] - px[o]) ** 2 + (c[1] - px[o + 1]) ** 2 + (c[2] - px[o + 2]) ** 2;
            if (d < bd) ((bd = d), (best = hex));
          }
        }
        near.set(k, best);
      }
      return near.get(k);
    };
    const grid = [];
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) grid.push(colorAt(x, y));
    const { paths, rects } = mergeRects(grid, gw, gh, pal.bgHex);
    if (rects > 160000) return { why: 'many' };
    // o quadro corta o último ponto no meio, igual à tela
    const W = (w * 10) / dot;
    const H = (h * 10) / dot;
    const body = [...paths].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${w}" height="${h}" shape-rendering="crispEdges"><rect width="${W}" height="${H}" fill="${pal.bgHex}"/>${body}</svg>`;
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), rects };
  }
  const isIconPat = (p) => p === PAT.icons || p === PAT.letters;

  // vídeo: uma volta inteira, então o fim emenda no começo
  function pickMime(sound) {
    const list = sound ? ['video/mp4;codecs="avc1,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'] : ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  }
  const stopRec = () => rec?.recorder && rec.recorder.state !== 'inactive' && rec.recorder.stop();
  function recFrame() {
    const wall = (performance.now() - rec.start) / 1000;
    const at = rec.file ? rec.file.el.currentTime : wall;
    if (at >= rec.dur - 0.01 || rec.file?.el.ended || wall > rec.dur * 2 + 10) return stopRec();
    draw(rec.from + (rec.file ? (rec.span * at) / rec.dur : at));
    rec.track.requestFrame?.();
    if (rec.file) rec.file.onTime?.(at, rec.dur);
  }
  /** size: [l, a] ou null (tamanho da tela). file: { el, cue, release, dur, onTime } */
  function recordLoop(size, onDone, file) {
    if (rec || !window.MediaRecorder) return onDone?.(null);
    const home = [canvas.width, canvas.height];
    const [w, h] = size || home.map((v) => Math.max(2, Math.round(v / 2) * 2));
    const restore = () => {
      rec = null;
      [canvas.width, canvas.height] = home;
      draw(time());
      invalidate();
    };
    const fail = (err) => {
      console.error(err);
      file?.release();
      if (dead) return;
      restore();
      onDone?.(null);
    };
    rec = { recorder: null };
    canvas.width = w;
    canvas.height = h;
    draw(time());
    const go = (sound) => {
      if (dead) return;
      const stream = canvas.captureStream(0);
      if (sound) stream.addTrack(sound);
      const mimeType = pickMime(!!sound);
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 20e6, ...(sound ? { audioBitsPerSecond: 192e3 } : {}) } : undefined);
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr !== sound && tr.stop());
        file?.release();
        if (dead) return;
        const type = recorder.mimeType || mimeType || 'video/webm';
        restore();
        onDone?.({ blob: new Blob(chunks, { type }), mimeType: type });
      };
      const turn = loopSec();
      const dur = file ? file.dur : turn;
      rec = { recorder, track: stream.getVideoTracks()[0], start: performance.now(), dur, from: time(), file, span: opts.motion ? Math.max(1, Math.round(dur / turn)) * turn : 0 };
      if (file) recorder.onstart = () => file.el.play().catch(() => {});
      recorder.start();
      kick();
    };
    Promise.resolve(file ? file.cue() : null).then(go).catch(fail);
  }

  let dead = false;
  function dispose() {
    stopRec();
    dead = true;
    cancelAnimationFrame(raf);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return {
    setOptions, setSize, setMedia, dropMedia, sample, mediaThumb, mini, toCanvas, invalidate,
    media: (key) => media.get(key),
    // onde o texto e as letras do cartaz estão na peça
    textBox: () => (opts.text?.on ? textBox : null),
    posterBoxes: () => (opts.poster?.layout ? posterTex.main?.boxes || [] : []),
    hasMedia: (key) => media.has(key),
    renderNow: () => draw(time()),
    pushAt, getPush, setPush, hasPush: () => pushed,
    paintAt, getPaint, setPaint, hasPaint: () => painted,
    exportPNG, exportParts, exportSVG, recordLoop, isRecording: () => !!rec,
    iconCount: () => icons.n,
    onContextLost: (fn) => (onLost = fn),
    onReady: (fn) => (onReady = fn),
    // a fonte terminou de carregar: redesenha letras e texto
    fontsChanged: () => ((letters.key = ''), (textKey = ''), fontTick++),
    dispose,
  };
}

/** Junta pontos iguais: primeiro na linha, depois linhas iguais empilhadas. */
export function mergeRects(grid, gw, gh, skip, u = 10) {
  const paths = new Map();
  let rects = 0;
  let open = new Map(); // "x,largura,cor" → { x, y, n, h, c }
  const close = (r) => {
    rects++;
    paths.set(r.c, (paths.get(r.c) || '') + `M${r.x * u} ${r.y * u}h${r.n * u}v${r.h * u}h${-r.n * u}z`);
  };
  for (let y = 0; y < gh; y++) {
    const next = new Map();
    let x = 0;
    while (x < gw) {
      const c = grid[y * gw + x];
      let n = 1;
      while (x + n < gw && grid[y * gw + x + n] === c) n++;
      if (c !== skip) {
        const k = `${x},${n},${c}`;
        const r = open.get(k);
        if (r) {
          r.h++;
          open.delete(k);
          next.set(k, r);
        } else next.set(k, { x, y, n, h: 1, c });
      }
      x += n;
    }
    open.forEach(close);
    open = next;
  }
  open.forEach(close);
  return { paths, rects };
}
