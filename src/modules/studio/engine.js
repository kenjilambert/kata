// Motor do Studio. Ordem de cada quadro:
//   fotos (até 4) → efeitos, na ordem da lista → xerox → letra e barras.
// Tudo roda na placa, passando a imagem de uma textura pra outra. Só o que
// depende do ponto vizinho (padrões que se espalham, Ordenar pixels) volta pro
// processador, numa imagem pequena.
import { drawWhole } from '../../core/bigCanvas.js';
import { planOf, rowOf } from './links.js';
import { steadyRecorder, recNow } from '../../core/film.js';
import { isDesktop } from '../../core/desktop.js';
import { unmatte } from '../../core/psd.js';
import { newField, FIELD, liquify, packField, openField, wholeField, recordedTrail, stayMap, pathTexture, PATH_DEFAULT } from './warp.js';
import { layerAt, animated } from './timeline.js';
import { formulaGlsl } from './formula.js';
import { LINE_FX, linesSvg } from './lines.js';
import { VERT, HEAD, TAIL, TAIL_LITE, REDUCE, DOWN, COPY, EVEN, ONLY, BYMAP, PACK, DITHER, ditherFor, LAYER, LAYER_LITE, SHEET, SAMPLES, PICTURES, sampleFrag } from './shaders.js';
import { EFFECTS, FX, makeFx, selfMoving, isWarp, cleanDots, isSpread, PATTERNS, P as PAT, paramIndex, MIXED, PAINTED, CELLS } from './effects.js';
import { FLOW } from './grain.js';
import { inksOf, toTheme, onSheet, SHEETS, flatInks, labInks, asHex, alike } from '../../core/inkBleed.js';
import { FIELD_HEAD, FIELD_MAIN, modulated, isTimed, slots } from './modulate.js';
import { MASK as PAINT, packMask, openMask, softMask, warpOf, wand, maskEdges } from './place.js';
import { gridOf, newGrid } from './grid.js';
import { carve } from './seams.js';
import { dataKey, DATA_TEXT } from './data.js';
import { blueNoise, spreadError, sortOffsets, swapRamp, toneRamp, hexToRgb, rankShape, analyze, cutBackground, modField } from './dither.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { atlasKeys, buildAtlas, ATLAS_GRID } from '../illusion/atlas.js';
import { formsKey } from '../../core/shapeForm.js';

export { SAMPLES };
// lado maior de referência: "3 px" é 3 px numa peça de 900. Assim o desenho é
// o mesmo na tela, no PNG de 4K e na tela de outra pessoa.
const REF = 900;
const ICON = 256;
export const MAX_TEX = isDesktop ? 8192 : 2400; // lado maior de uma foto na placa
// estas três misturas entram depois dos efeitos
export const isXerox = (b) => b >= 11 && b <= 13;
export const LOOP = 6; // segundos de uma volta, na velocidade normal
const SORT_SIDE = 560;
const PAST = 12; // quadros guardados pros efeitos de tempo
const PAST_SIDE = 480;
const D = Object.fromEntries(FX.dither.p.map((p, i) => [p.k, i]));

const ADJ = ['br', 'co', 'sh', 'hi', 'sa', 'te', 'shp', 'blu', 'ex', 'gm', 'vi', 'fd', 'cla', 'gra', 'vig', 'hue'];

/** A mesma paleta em outra ordem: gira, depois inverte, depois embaralha. Zero é a da pessoa. */
function turned(list, by) {
  const n = list.length;
  if (n < 2) return list;
  const k = Math.abs(by);
  const turn = (l, q) => l.map((_, i) => l[(i + q) % n]);
  if (k < n) return turn(list, k);
  if (k < n * 2) return turn([...list].reverse(), k - n);
  const out = [...list];
  let s = (k * 2654435761) >>> 0;
  for (let i = n - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createPhotoEngine(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('sem WebGL2');
  const maxSide = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), isDesktop ? 16384 : 8192);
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
  const SAMPLERS = { uT: 0, uIcons: 1, uAux: 2, uNoise: 3, uL: 4, uCut: 5, uPush: 6, uMaps: 7, uPaint: 8, uHist: 9, uHide: 10, uSubj: 11, uUnder: 12, uMsk: 13, uJ: 13, uClipT: 14, uFeed: 14, uStay: 15, uPlA: 2, uPlB: 4 };
  // A placa compila em segundo plano: quem só mostra (tela e miniaturas) espera
  // o próximo quadro com o que já está lá; quem salva um arquivo espera na hora.
  const PAR = gl.getExtension('KHR_parallel_shader_compile');
  const DEEP = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const baking = new Map(); // nome → { p, fs }
  let lazy = false;
  let missing = 0;
  let bakeTimer = 0;
  const watch = () => {
    bakeTimer ||= setTimeout(() => {
      bakeTimer = 0;
      if (lost || dead) return;
      let done = false;
      for (const [name, j] of baking) if (gl.getProgramParameter(j.p, PAR.COMPLETION_STATUS_KHR)) (finish(name, j), (done = true));
      if (done) (onBaked?.(), waiting && ((waiting = false), invalidate()));
      if (baking.size) watch();
      else if (!waiting && !dirty) warm();
    }, 12);
  };
  let waiting = false; // a tela está esperando um programa
  let onBaked = null;
  function program(name, frag, vert = null) {
    if (progs.has(name)) return progs.get(name);
    let j = baking.get(name);
    if (!j) {
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const p = gl.createProgram();
      const fs = sh(gl.FRAGMENT_SHADER, frag());
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vert ? vert() : VERT));
      gl.attachShader(p, fs);
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      j = { p, fs };
      baking.set(name, j);
    }
    if (lazy && PAR) {
      missing++;
      watch();
      return null;
    }
    return finish(name, j);
  }
  function finish(name, { p, fs }) {
    baking.delete(name);
    let out = null;
    try {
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
  // sem máscara, mistura nem opacidade, o efeito usa a versão enxuta
  const isPlain = (f) => !f.w && !f.b && (f.m ?? 100) >= 100;
  const glslOf = (f) => (f.id === 'formula' ? formulaGlsl(f.tx) : f.id === 'dither' ? DITHER : FX[f.id].glsl);
  // efeito com mais de 16 controles pede mais lugares
  const wide = (f, code) => (FX[f.id].p.length > 16 ? code.replace(/\b(uP|gP|uMd)\[16\]|i<16/g, (m, k) => (k ? `${k}[${FX[f.id].p.length}]` : `i<${FX[f.id].p.length}`)) : code);
  const nameFx = (f) => (f.id === 'formula' ? 'formula' + (f.tx || []).join('|') : f.id);
  const fxProg = (f, stay = false) => {
    const id = nameFx(f);
    if (f.id === 'formula') dropOldFormulas(id);
    const lite = isPlain(f) && !stay && !progs.get(id);
    const cm = f.id === 'dither' && lite ? Math.round(f.v[D.color]) : -1;
    return program(lite ? `${id}-${cm < 0 ? '' : cm}` : id, () => wide(f, HEAD) + (cm >= 0 ? ditherFor(cm) : glslOf(f)) + (lite ? TAIL_LITE : TAIL));
  };
  // com um controle que muda pela imagem, o efeito lê os valores ponto a ponto
  function dropOldFormulas(now) {
    const old = [...progs.keys()].filter((k) => k.startsWith('formula') && !k.startsWith(now));
    if (old.length < 24) return;
    old.slice(0, 12).forEach((k) => (progs.get(k) && gl.deleteProgram(progs.get(k).p), progs.delete(k)));
  }
  const fieldProg = (f) => program(nameFx(f) + '~', () => wide(f, HEAD + FIELD_HEAD) + glslOf(f).replace(/\buP\b/g, 'gP') + TAIL.replace('/*FIELD*/', wide(f, FIELD_MAIN)));
  const layerProg = (l, first) => {
    const lite = !progs.get('#layer') && (first || !l.blend) && !(l.shape > 0) && !l.shp && !l.blu && !l.cla && !l.sk && !l.sop;
    return program(lite ? '#layer-' : '#layer', () => HEAD + (lite ? LAYER_LITE : LAYER));
  };
  // nuvem de pontos: os pontos vão pra uma textura própria, com quem está na frente cobrindo
  let cloudBox = null;
  function cloudOf(name, w, h) {
    let B = cloudBox?.[name];
    if (B && B.w === w && B.h === h) return B;
    if (B) (gl.deleteTexture(B.tex), gl.deleteFramebuffer(B.fb), gl.deleteRenderbuffer(B.z));
    gl.activeTexture(gl.TEXTURE7);
    B = { w, h, tex: mkTex(gl.LINEAR), fb: gl.createFramebuffer(), z: gl.createRenderbuffer() };
    if (DEEP) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, B.z);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, B.tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, B.z);
    return ((cloudBox ||= {})[name] = B);
  }
  function drawNet(name, from, w, h, f, set) {
    const { lines, verts } = FX[f.id].points3d;
    const pr = program(f.id + ':lines', () => lines[1], () => lines[0]);
    if (!pr) return null;
    const B = cloudOf(name, w, h);
    const cols = Math.max(3, Math.round((f.v[paramIndex(f.id, 'count')] * w) / Math.max(w, h)));
    const rows = Math.max(3, Math.round((cols * h) / w));
    mips(0, from.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    set(pr);
    gl.uniform2i(pr.u.uGn, cols, rows);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, cols * rows * verts);
    gl.disable(gl.BLEND);
    mips(2, B.tex);
    return B;
  }
  function mips(unit, tex) {
    bind(unit, tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  function drawCloud(name, from, w, h, f, set) {
    if (FX[f.id].points3d.lines) return drawNet(name, from, w, h, f, set);
    const [dots, marks] = ['dots', 'marks'].map((k) => (k === 'dots' || f.v[paramIndex(f.id, 'marks')] > 0 ? program(f.id + ':' + k, () => FX[f.id].points3d[k][1], () => FX[f.id].points3d[k][0]) : null));
    if (!dots) return null;
    const val = (k) => f.v[paramIndex(f.id, k)] ?? 0;
    const B = cloudOf(name, w, h);
    // miniatura não precisa de um milhão
    const N = Math.min(val('count') * 1000, w * h * 0.9);
    const cols = Math.max(4, Math.round(Math.sqrt((N * w) / h)));
    const rows = Math.max(4, Math.round(N / cols));
    mips(0, from.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = (pr) => (set(pr), gl.uniform2i(pr.u.uGn, cols, rows));
    use(dots);
    const add = val('add') > 0;
    gl.blendFunc(gl.ONE, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    for (let k = val('trail'); k >= 0; k--) {
      const solid = !add && !k;
      gl[solid ? 'enable' : 'disable'](gl.DEPTH_TEST);
      gl[solid ? 'disable' : 'enable'](gl.BLEND);
      gl.uniform1f(dots.u.uAgo, k);
      gl.drawArrays(gl.POINTS, 0, cols * rows);
    }
    gl.disable(gl.DEPTH_TEST);
    if (marks) {
      use(marks);
      gl.uniform1f(marks.u.uAgo, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, val('marks') * 18);
    }
    gl.disable(gl.BLEND);
    mips(2, B.tex);
    return B;
  }
  const onlyProg = () => program('#only', () => HEAD + ONLY);
  const byMapProg = () => program('#bymap', () => HEAD + BYMAP);
  const packProg = () => program('#pack', () => HEAD + PACK);
  const sheetProg = () => program('#sheet', () => HEAD + SHEET);
  const reduceProg = () => program('#reduce', () => HEAD + REDUCE);
  const downProg = () => program('#down', () => HEAD + DOWN);
  const flowProg = () => program('#flow', () => HEAD + FLOW);
  const evenProg = () => program('#even', () => HEAD + EVEN);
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
  function pool(name, w, h, deep = false) {
    let P = pools[name];
    if (P && P.w === w && P.h === h) return P;
    P?.t.forEach((x) => (gl.deleteTexture(x.tex), gl.deleteFramebuffer(x.fb)));
    P = { w, h, i: 0, t: [] };
    for (let i = 0; i < 2; i++) {
      gl.activeTexture(gl.TEXTURE7);
      // espelhado: distorção que sai do quadro continua a imagem em vez de borrar a borda
      const tex = mkTex(gl.LINEAR, gl.MIRRORED_REPEAT);
      if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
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
  // ---- o que a mão deformou: empurrões, malha e rastro viram um campo só ----
  const pushMap = newField();
  const pushTex = mkTex();
  let pushed = false;
  let stay = null; // o que está congelado, no tamanho do campo
  let fieldAt = '';
  let fieldNew = true;
  const live = []; // rastro do mouse agora: { x, y, dx, dy, at }
  function uploadField(o, phase) {
    const T = o.trail;
    let pts = [];
    if (T) {
      const now = performance.now();
      const long = Math.max(0.05, (T.fade / 100) * loopSec()) * 1000;
      while (live.length && now - live[0].at > long) live.shift();
      if (T.rec.length > 3) pts = recordedTrail(T.rec, phase / (Math.PI * 2), T.fade / 100);
      if (!o.still) for (const p of live) pts.push({ ...p, life: 1 - (now - p.at) / long });
    }
    const asp = canvas.width / Math.max(1, canvas.height);
    const key = pts.length ? 'x' : JSON.stringify([o.mesh || 0, asp.toFixed(3)]);
    if (!fieldNew && key === fieldAt && key !== 'x') return;
    fieldAt = key;
    fieldNew = false;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, pushTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, FIELD, FIELD, 0, gl.RG, gl.FLOAT, wholeField(pushMap, o.mesh, T, pts, stay, asp));
  }
  const trailAt = (x, y, dx, dy) => (live.push({ x, y, dx, dy, at: performance.now() }), live.length > 90 && live.shift(), invalidate());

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
  function strokeOn(map, x0, y0, x1, y1, r, on) {
    const asp = canvas.width / canvas.height;
    const dx = (x1 - x0) * asp;
    const dy = y1 - y0;
    const L = dx * dx + dy * dy || 1;
    // só a caixa em volta do traço
    const lim = (v) => Math.min(PAINT - 1, Math.max(0, Math.floor(v * PAINT)));
    const pad = r + 2 / PAINT;
    const [i0, i1] = [lim(Math.min(x0, x1) - pad / asp - 0.01), lim(Math.max(x0, x1) + pad / asp + 0.01)];
    const [j0, j1] = [lim(Math.min(y0, y1) - pad), lim(Math.max(y0, y1) + pad)];
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const u = ((i + 0.5) / PAINT - x0) * asp;
        const v = (j + 0.5) / PAINT - y0;
        const k = Math.min(1, Math.max(0, (u * dx + v * dy) / L));
        // borda de um ponto do mapa, pra não sair em escada
        const a = Math.min(1, Math.max(0, (r - Math.hypot(u - dx * k, v - dy * k)) * PAINT * 0.7 + 0.5)) * 255;
        const o = j * PAINT + i;
        map[o] = on ? Math.max(map[o], a) : Math.min(map[o], 255 - a);
      }
  }
  function paintAt(...a) {
    strokeOn(paintMap, ...a);
    painted = paintMap.some((v) => v > 127);
    uploadPaint();
    invalidate();
  }
  const mapTex = (tex, map) => {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, PAINT, PAINT, 0, gl.RED, gl.UNSIGNED_BYTE, map);
  };
  // congelado: não sai do lugar, nem com o pincel nem com efeito que distorce
  const stayPaint = new Uint8Array(PAINT * PAINT);
  const stayTex = mkTex();
  function stayChanged() {
    stay = stayMap(stayPaint, PAINT);
    mapTex(stayTex, stayPaint);
    fieldNew = true;
    invalidate();
  }
  const stayAt = (...a) => (strokeOn(stayPaint, ...a), stayChanged());
  const getStay = () => (stay ? packMask(stayPaint) : '');
  function setStay(text) {
    stayPaint.fill(0);
    if (text) stayPaint.set(openMask(text));
    stayChanged();
  }
  // pincel de efeito: a máscara que está sendo pintada agora ('live' no efeito)
  const brushMap = new Uint8Array(PAINT * PAINT);
  const brushTex = mkTex();
  function brushStart(text) {
    brushMap.fill(0);
    if (text) brushMap.set(openMask(text));
    mapTex(brushTex, brushMap);
  }
  const brushAt = (...a) => (strokeOn(brushMap, ...a), mapTex(brushTex, brushMap), invalidate());
  const brushEnd = () => (brushMap.some((v) => v > 127) ? packMask(brushMap) : '');
  // guardada como liga/desliga: 8 KB por peça
  const getPaint = () => (painted ? packMask(paintMap) : '');
  function setMap(map) {
    if (map !== paintMap) paintMap.set(map);
    painted = paintMap.some((v) => v > 127);
    uploadPaint();
    invalidate();
  }
  const setPaint = (text) => setMap(openMask(text, paintMap));
  // junta uma área nova: 'new' troca, 'add' soma, 'sub' tira
  function markArea(map, how = 'new') {
    setMap(paintMap.map((v, i) => (how === 'add' ? Math.max(v, map[i]) : how === 'sub' ? Math.min(v, 255 - map[i]) : map[i])));
  }
  // pontos em fração do quadro, y pra baixo
  function markShape(kind, pts, how) {
    const c = document.createElement('canvas');
    c.width = c.height = PAINT;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(PAINT, PAINT);
    x.beginPath();
    const [a, b] = [pts[0], pts.at(-1)];
    if (kind === 'rect') x.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    else if (kind === 'oval') x.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7);
    else pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
    x.fill();
    const d = x.getImageData(0, 0, PAINT, PAINT).data;
    const map = new Uint8Array(PAINT * PAINT);
    for (let j = 0; j < PAINT; j++) for (let i = 0; i < PAINT; i++) map[(PAINT - 1 - j) * PAINT + i] = d[(j * PAINT + i) * 4 + 3];
    markArea(map, how);
  }
  // a varinha olha as camadas antes dos efeitos: pontilhado não atrapalha
  function markLike([x, y], tol, near, how) {
    const img = mini(PAINT, PAINT, { stack: [] });
    if (img) markArea(wand(img.data, x, y, tol, near), how);
  }
  const markFlip = () => setMap(paintMap.map((v) => 255 - v));
  // a cor da peça num ponto (y pra baixo)
  function colorAt([x, y]) {
    const w = canvas.width;
    const h = canvas.height;
    const P = compose('main', w, h, opts, phaseAt(time()));
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
    const px = new Uint8Array(4);
    gl.readPixels(Math.min(w - 1, Math.max(0, Math.floor(x * w))), Math.min(h - 1, Math.max(0, Math.floor((1 - y) * h))), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    invalidate();
    return '#' + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  // máscara de cada camada: vira textura quando aparece
  const masks = new Map();
  function maskTex(text) {
    if (masks.has(text)) return masks.get(text);
    if (masks.size > 40) masks.forEach((t, k) => (gl.deleteTexture(t), masks.delete(k)));
    gl.activeTexture(gl.TEXTURE7);
    const tex = mkTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, PAINT, PAINT, 0, gl.RED, gl.UNSIGNED_BYTE, softMask(openMask(text)));
    masks.set(text, tex);
    return tex;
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
    const dn = downProg();
    if (!dn) return;
    common(dn, Math.max(0, Math.log2(w / gw)));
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
    past.at = clock;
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
    const key = keys.join('|') + formsKey();
    if (key === icons.key) return;
    icons.key = key;
    const req = ++iconReq;
    buildAtlas(keys, defs || SHAPES, ICON)
      .then((cv) => {
        if (req !== iconReq || dead) return;
        icons.sheet = cv;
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
  let person = null; // o recorte de pessoa, só baixado quando alguém liga
  let calling = false;
  function callPerson() {
    if (calling) return;
    calling = true;
    import('./person-live.js')
      .then(async (p) => (await p.readyPerson(), (person = p), invalidate()))
      .catch((err) => console.warn('Recorte de pessoa', err));
  }
  // el: imagem, canvas ou <video>. live: lê um quadro novo a cada desenho
  function setMedia(key, el, live = false) {
    dropMedia(key);
    const w = el.videoWidth || el.naturalWidth || el.width;
    const h = el.videoHeight || el.naturalHeight || el.height;
    if (!w || !h) return null;
    const m = newMedia(w, h);
    let src = el;
    // no programa toda foto passa pelo canvas: abrir direto travava a janela 1 s
    if (!live && (isDesktop || Math.max(w, h) > MAX_TEX)) {
      const k = Math.min(1, MAX_TEX / Math.max(w, h));
      src = document.createElement('canvas');
      src.width = Math.round(w * k);
      src.height = Math.round(h * k);
      const x = src.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(el, 0, 0, src.width, src.height);
    }
    upload(m, src);
    if (!live) [m.tw, m.th] = [src.naturalWidth || src.width || w, src.naturalHeight || src.height || h];
    measure(m, (x, a, b) => x.drawImage(src, 0, 0, a, b));
    m.live = live;
    m.el = live ? el : null;
    m.src = live ? null : src; // o original, pra ligar e desligar o recorte de pessoa
    media.set(key, m);
    invalidate();
    return m;
  }
  // exemplo pronto: baixa só quando é usado, e a tela espera por ele
  const pics = new Map();
  function picture(id) {
    if (!pics.has(id))
      pics.set(id, new Promise((done) => {
        const img = new Image();
        img.onload = () => {
          if (!dead && !lost) (setMedia('sample:' + id, img), onReady?.());
          done(true);
        };
        img.onerror = () => (pics.delete(id), done(false));
        img.src = `/src/modules/studio/samples/${id}-1.webp`;
      }));
    return pics.get(id);
  }
  const sampleReady = async (id) => (PICTURES.includes(id) && !media.has('sample:' + id) ? picture(id) : !!sample(id));
  // foto de exemplo: desenhada uma vez pela placa
  function sample(id) {
    const key = 'sample:' + id;
    if (media.has(key)) return media.get(key);
    if (PICTURES.includes(id)) return void picture(id);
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
  // a foto inteira de volta, pra retocar
  // direto da textura, com o transparente (a cor lá dentro já vem multiplicada)
  function readFull(key) {
    const m = media.get(key);
    if (!m) return null;
    const [w, h] = [m.tw || m.w, m.th || m.h];
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0);
    const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    const px = fine ? readBack(w, h) : null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    if (!px) return toCanvas(readMedia(m, Math.max(m.w, m.h)));
    const out = new ImageData(w, h);
    const d = out.data;
    for (let y = 0; y < h; y++) d.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < d.length; i += 4) {
      const a = d[i];
      if (a && a < 255) for (let j = i - 3; j < i; j++) d[j] = Math.round((d[j] * 255) / a);
    }
    return toCanvas(out);
  }
  function retouch(key, el) {
    const m = media.get(key);
    if (!m) return;
    upload(m, el);
    invalidate();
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
  let fontTick = 0;

  // ---- estado ----
  let opts = { layers: [], stack: [], palette: null, shapes: null, shapeDefs: null, motion: false, speed: 1, amount: 60, drift: 0, center: [0, 0], letters: 'KATA' };
  let playing = false;
  let raf = 0;
  let t0 = performance.now();
  let tPaused = 0;
  let rec = null;
  let onReady = null;
  const time = () => (playing ? (performance.now() - t0) / 1000 : tPaused);
  const loopSec = () => opts.secs || LOOP / (opts.speed || 1);

  let pal = { bg: [0, 0, 0], colors: [], ramp: ['#000000', '#ffffff'], hex: [] };
  function readPalette(p) {
    const hex = (p?.colors || []).slice(0, 8);
    const bg = p?.bg || '#0a0a0a';
    return { bg: hexToRgb(bg), colors: hex.map(hexToRgb), hex, bgHex: bg, ramp: toneRamp(hex, bg) };
  }
  // as cores que um Pontilhar usa, na ordem dele
  function rampFor(mode, order, P = pal) {
    if (mode === 1) return swapRamp(P.ramp, P.ramp.length < 3 ? order + 1 : order);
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

  // com a peça na tela, os outros efeitos vão ficando prontos um de cada vez,
  // em segundo plano: abrir a lista ou somar um efeito não espera nada
  let toWarm = null;
  function warm() {
    if (!PAR || (toWarm && !toWarm.length) || baking.size || !matchMedia('(pointer: fine)').matches) return;
    toWarm ||= EFFECTS.filter((e) => e.id !== 'dither').map((e) => makeFx(e.id)).concat([0, 1, 2, 3, 4].map((c) => makeFx('dither', { color: c })));
    lazy = true;
    try {
      while (toWarm.length && !baking.size) fxProg(toWarm.shift());
    } finally {
      lazy = false;
    }
  }

  // ---- um quadro ----
  // target: 'main' (canvas) ou 'mini'. Devolve o par de texturas; a imagem
  // pronta está em P.t[P.i]
  const blit = (from, to, w, h) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };
  // lados em potência de 2: a cadeia de reduções não perde fileira pelo caminho
  function evenOut(from, w, h) {
    const pr = evenProg();
    if (!pr) return false;
    const two = (v) => 2 ** Math.max(5, Math.min(10, Math.round(Math.log2(v))));
    const [ew, eh] = [two(512 * Math.sqrt(w / h)), two(512 * Math.sqrt(h / w))];
    const to = pool('even', ew, eh).t[0];
    gl.useProgram(pr.p);
    gl.uniform2f(pr.u.uRes, w, h);
    gl.uniform2f(pr.u.uC, ew, eh);
    bind(0, from.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
    gl.viewport(0, 0, ew, eh);
    tri();
    bind(2, to.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return true;
  }
  // ---- tinta vazando: uma chapa por cor ----
  const PALM = 64;
  const palm = { fb: null, px: new Uint8Array(PALM * PALM * 4) };
  const inkSeen = new WeakMap(); // efeito → a última leitura das cores da imagem
  /** As cores que o efeito está usando: [cor na imagem, cor impressa], o papel primeiro. */
  function inksFor(f, raw, from, w, h, palette) {
    const val = (k) => f.v[paramIndex(f.id, k)];
    const count = val('count');
    const mine = val('src') === 2 && raw.ik?.length > 1 ? raw.ik.slice(0, count + 1) : null;
    let src;
    if (mine?.length === count + 1) src = mine.map((x) => x[0]);
    else {
      if (!palm.fb) palm.fb = pool('#palm', PALM, PALM).t[0].fb;
      // ponto por ponto, sem média: duas cores vizinhas não viram uma terceira
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, palm.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, PALM, PALM, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, palm.fb);
      gl.readPixels(0, 0, PALM, PALM, gl.RGBA, gl.UNSIGNED_BYTE, palm.px);
      const key = count + '/' + val('bg');
      const old = inkSeen.get(raw);
      let gap = 0;
      if (old) for (let i = 0; i < palm.px.length; i += 12) gap += Math.abs(palm.px[i] - old.px[i]);
      // vídeo: as cores só mudam quando a cena muda de verdade
      if (!old || old.key !== key || gap / (palm.px.length / 12) > 7) inkSeen.set(raw, { key, px: palm.px.slice(), src: inksOf(palm.px, PALM, count, val('bg')), out: null });
      src = inkSeen.get(raw).src;
      // pediu mais tintas do que já tinha escolhido: as novas vêm da imagem
      if (mine) for (const c of src) if (mine.length <= count && !mine.some((x) => alike(x[0], c))) mine.push([c, c]);
      if (mine) src = mine.map((x) => x[0]);
    }
    let out = mine ? mine.map((x) => x[1]) : val('src') === 1 ? toTheme(src, palette.colors.map(asHex), asHex(palette.bg), val('order') - 1) : src;
    out = onSheet(out, SHEETS[val('sheet')]);
    inkNow.set(raw, src.map((c, i) => [c, out[i]]));
    return { src, out };
  }
  const inkNow = new WeakMap();
  function plates(from, w, h, f, raw, palette, set) {
    const { src, out } = inksFor(f, raw, from, w, h, palette);
    const pr = program('#plates', () => wide(f, HEAD) + FX[f.id].plateGlsl);
    if (!pr) return null;
    const give = (u) => (gl.uniform3fv(u['uInkS[0]'], flatInks(src)), gl.uniform3fv(u['uInkO[0]'], flatInks(out)), gl.uniform3fv(u['uInkL[0]'], labInks(src)), gl.uniform1i(u.uInkN, src.length - 1));
    const sets = src.length > 5 ? 2 : 1;
    const to = pool('#plates', w, h, DEEP && w * h <= 9e6);
    bind(0, from.tex);
    for (let k = 0; k < sets; k++) {
      gl.useProgram(pr.p);
      set(pr);
      give(pr.u);
      gl.uniform1i(pr.u.uInkSet, k);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.t[k].fb);
      gl.viewport(0, 0, w, h);
      tri();
    }
    for (let k = 0; k < 2; k++) mips(k ? 4 : 2, to.t[k < sets ? k : 0].tex);
    return give;
  }
  // o caminho desenhado, como distância e direção
  const pathTexs = new Map();
  function pathTex(flat, asp) {
    const key = flat.join() + asp.toFixed(3);
    let t = pathTexs.get(key);
    if (t) return t;
    if (pathTexs.size > 12) pathTexs.forEach((x, k) => (gl.deleteTexture(x), pathTexs.delete(k)));
    const { data, side } = pathTexture(flat, asp);
    gl.activeTexture(gl.TEXTURE7);
    t = mkTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, side, side, 0, gl.RGBA, gl.FLOAT, data);
    pathTexs.set(key, t);
    return t;
  }
  // o quadro de antes, já quebrado: o próximo nasce dele
  const feeds = new Map(); // efeito → nome do par de texturas e estado
  function feedOf(f, name, phase, w, h, clean) {
    if (name !== 'main') return null;
    let s = feeds.get(f);
    if (!s) {
      if (feeds.size > 6) feeds.clear();
      feeds.set(f, (s = { n: 0, at: 0, ph: 0, ready: false, dt: 1, src: '' }));
    }
    const F = pool('feed' + opts.stack.indexOf(f), sizing && s.w ? s.w : w, sizing && s.h ? s.h : h);
    const now = performance.now();
    const src = opts.layers.map((l) => l.src).join();
    const again = (clean && playing && phase < s.ph - 1) || s.t !== F.t || s.src !== src;
    if (sizing) return Object.assign(s, { t: F.t });
    Object.assign(s, { t: F.t, w, h, src, n: s.n + 1, dt: Math.min(3, Math.max(0.2, ((now - s.at) / 1000) * 30)), at: now, ph: phase });
    if (again) s.ready = false;
    return s;
  }
  function compose(name, w, h, o, phase) {
    let P = pool(name, w, h);
    P.i = 0;
    const U = o.unit ?? Math.max(w, h) / REF;
    const mv = o.motion ? o.amount / 100 : 0;
    const C = [0.5 + o.center[0] / 200, 0.5 - o.center[1] / 200];
    const palette = o.pal || pal;
    const G = gridOf(o.grid || newGrid(), w / h);
    gl.viewport(0, 0, w, h);
    const common = (pr, dot = 0) => {
      const { u } = pr;
      gl.useProgram(pr.p);
      gl.uniform2f(u.uRes, w, h);
      gl.uniform2f(u.uC, C[0], C[1]);
      gl.uniform1f(u.uU, U);
      gl.uniform1f(u.uPh, phase); gl.uniform1f(u.uSec, loopSec());
      gl.uniform1f(u.uMv, mv);
      gl.uniform1f(u.uDot, dot);
      gl.uniform3fv(u.uBg, palette.bg);
      gl.uniform3fv(u.uPal, flat3(palette.colors));
      gl.uniform1i(u.uPn, palette.colors.length);
      gl.uniform4f(u.uGr, G.cols, G.rows, G.M, G.G);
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
    uploadField(o, phase);
    bind(6, pushTex);
    bind(15, stayTex);
    const pos = phase / (Math.PI * 2);
    const loops = o.loops !== false;
    o = { ...o, layers: o.layers.map((l) => layerAt(l, pos, loops)) };
    if (lazy) for (const l of o.layers) if (l.on !== false && !media.has(l.src) && pics.has(l.src.slice(7))) missing++;
    const shown = o.layers.filter((l) => l.on !== false && media.has(l.src));
    if (!shown.length) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[0].fb);
      gl.clearColor(...palette.bg, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    // o xerox entra por cima de tudo, sem pontilhar
    // e o que a pessoa pôs por cima dos efeitos também
    const late = (l) => l.top || (l !== shown[0] && isXerox(l.blend));
    const base = shown.find((l) => !late(l));
    if (shown.length && !base) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[0].fb);
      gl.clearColor(...palette.bg, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    // só a pessoa: a cor que entra no lugar do que está atrás
    const backOf = (l) => {
      // foto de exemplo não tem ninguém: o recorte deixaria só a cor
      if (l.pe === '' || l.pe == null || l.src.startsWith('sample:')) return '';
      if (!person) callPerson();
      const c = typeof l.pe === 'string' && l.pe[0] === '#' ? hexToRgb(l.pe) : l.pe ? palette.colors?.[(l.pe - 1) % Math.max(1, palette.colors.length)] || palette.bg : palette.bg;
      return `rgb(${c.slice(0, 3).map((v) => Math.round(v * 255)).join()})`;
    };
    const drawLayer = (l, mask, subject) => {
      // presa na de baixo: só aparece onde a de baixo aparece
      let clipT = null;
      if (l.clip && !mask && !o.alone) {
        const under = shown.slice(0, shown.indexOf(l)).findLast((o) => !o.clip);
        if (under) {
          const M = pool(name + ':clip', w, h);
          drawLayer(under, M.t[0]);
          clipT = M.t[0].tex;
        }
      }
      const i = shown.indexOf(l);
      const lp = layerProg(l, l === base || (!!o.alone && !isXerox(l.blend)));
      if (!lp) return;
      const m = media.get(l.src);
      const only = backOf(l);
      const lift = !!only && o.stack.some((f) => f.on);
      if (m.live) {
        if (m.el.readyState >= 2 && !o.still) upload(m, (only && person?.onlyPerson(m.el, only, !!rec, lift)) || m.el);
      } else if (m.src && (m.only || '') !== only + (lift ? '+' : '') && (!only || person)) {
        upload(m, (only && person.onlyPerson(m.src, only, false, lift)) || m.src);
        m.only = only + (lift ? '+' : '');
      }
      common(lp);
      const { u } = lp;
      useIcons(u, icons);
      bind(4, m.tex);
      bind(5, l.cut > 0 || subject ? cutOf(m, l.cut || 35) : white);
      gl.uniform1i(u.uMaskOut, mask ? 1 : 0);
      gl.uniform1i(u.uFirst, l === base && !mask && !o.alone ? 1 : 0);
      gl.uniform1i(u.uHole, l.hole ? 1 : 0);
      if (l.hole) gl.uniform3fv(u.uHoleC, hexToRgb(l.hole));
      gl.uniform1f(u.uLA, m.aspect);
      const dr = (mv > 0 && !l.top ? o.drift / 100 : 0) * 0.09;
      // passeando, a foto que enche o quadro cresce o que anda: a borda dela não aparece
      const full = l === base && l.zoom >= 100 && !l.shape && !l.rot;
      gl.uniform1f(u.uZoom, full ? Math.max(l.zoom / 100, 1 + 2 * dr) : l.zoom / 100);
      gl.uniform1f(u.uRot, (-l.rot * Math.PI) / 180);
      gl.uniform1f(u.uOp, o.alone ? 1 : l.op / 100);
      gl.uniform1f(u.uKey, subject ? 35 : l.cut);
      gl.uniform2f(u.uKt, l.kc ? 0.01 + (l.kt ?? 30) * 0.004 : 0, 0.005 + (l.ks ?? 25) * 0.003);
      if (l.kc) gl.uniform3fv(u.uKc, hexToRgb(l.kc));
      gl.uniform2f(u.uFlip, l.flip ? -1 : 1, l.flipV ? -1 : 1);
      gl.uniform2f(u.uStr, (l.sx ?? 100) / 100, (l.sy ?? 100) / 100);
      gl.uniform4f(u.uCrop, (l.cl || 0) / 100, (l.cb || 0) / 100, (l.cr || 0) / 100, (l.ct || 0) / 100);
      gl.uniform1fv(u['uAdj[0]'] ?? u.uAdj, ADJ.map((k) => (l[k] || 0) / 100));
      const warp = warpOf(l);
      gl.uniform4f(u.uWarp, ...warp.slice(0, 4));
      gl.uniform1f(u.uBend, warp[4]);
      gl.uniform1i(u.uCvOn, l.cv ? 1 : 0);
      if (l.cv) gl.uniform1fv(u['uCv[0]'] ?? u.uCv, l.cv.map((v) => v / 100));
      gl.uniform1i(u.uMk, l.mk ? 1 : 0);
      if (l.mk) bind(13, maskTex(l.mk));
      gl.uniform1i(u.uClip, clipT && !mask ? 1 : 0);
      if (clipT && !mask) bind(14, clipT);
      gl.uniform1f(u.uSk, mask ? 0 : (l.sk || 0) / 1000);
      const sa = ((l.sang ?? 45) * Math.PI) / 180;
      const sd = (l.sdist || 0) / 400;
      gl.uniform4f(u.uSh, (Math.cos(sa) * sd * h) / w, -Math.sin(sa) * sd, 0.002 + (l.sblu || 0) / 500, mask ? 0 : (l.sop || 0) / 100);
      gl.uniform3fv(u.uSkC, hexToRgb(l.skh || '#f1eec0'));
      gl.uniform3fv(u.uShC, hexToRgb(l.sch || '#0a0a0a'));
      gl.uniform1f(u.uNeg, l.neg ? 1 : 0);
      const a = phase + i * 2.2;
      gl.uniform2f(u.uPos, l.x / 100 + Math.cos(a) * dr, -l.y / 100 + Math.sin(a) * dr);
      gl.uniform3f(u.uLv, ...(l.auto ? [m.info.lo, m.info.hi, m.info.gamma] : [0, 1, 1]));
      const ink = palette.colors[(l.tint - 1) % Math.max(1, palette.colors.length)] || [1, 1, 1];
      gl.uniform1i(u.uTint, l.tint > 0 ? 1 : 0);
      gl.uniform3fv(u.uInk, ink);
      gl.uniform1i(u.uBlend, l === base || (o.alone && !isXerox(l.blend)) ? 0 : l.blend);
      gl.uniform1i(u.uShape, l.shape > 0 && icons.n ? (l.shape - 1) % icons.n : -1);
      gl.uniform3fv(u.uDark, hexToRgb(palette.ramp[0]));
      gl.uniform3fv(u.uLight, hexToRgb(palette.ramp.at(-1)));
      if (!mask) return pass(false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mask.fb);
      tri();
    };
    const alive = o.stack.filter((f) => f.on);
    // efeito preso numa camada que ainda existe: roda logo depois dela
    const tied = alive.filter((f) => f.l && o.layers.some((l) => l.id === f.l));
    const on = alive.filter((f) => !tied.includes(f));
    const beat = name === 'main' && o.sound ? o.sound() : null;
    const pastOn = name === 'main' && past.n > 0 ? 1 : 0;
    const layerWithFx = (l) => {
      const mine = l.id ? tied.filter((f) => f.l === l.id) : [];
      if (!mine.length) return drawLayer(l);
      const B = pool(name + ':before', w, h);
      blit(P.t[P.i], B.t[0], w, h);
      drawLayer(l);
      const M = pool(name + ':shape', w, h);
      M.i = 0;
      drawLayer(l, M.t[0]);
      for (const f of mine) {
        runFx(f, null, false);
        // a silhueta entorta junto com a camada
        if (isWarp(f) && ![1, 2, 15, 18, 19].includes(f.w) && !f.b) {
          const keep = P;
          P = M;
          runFx(f, null, false);
          P = keep;
        }
      }
      const pr = onlyProg();
      if (!pr) return;
      common(pr);
      bind(12, B.t[0].tex);
      bind(15, M.t[M.i].tex);
      gl.viewport(0, 0, w, h);
      pass(false);
      bind(15, stayTex);
    };
    // uma camada só, sobre uma cor lisa: é daí que sai a transparência do PSD
    if (o.alone) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
      gl.clearColor(...o.alone.on, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const l = shown.find((x) => x.at === o.alone.at);
      if (!l) return P;
      drawLayer(l);
      for (const f of tied) if (f.l === l.id && (o.alone.all || isWarp(f) || (o.alone.geo && movesOnly(f)))) runFx(f, null, false);
      return P;
    }
    shown.filter((l) => !late(l)).forEach(layerWithFx);
    // assunto: a foto de baixo sem o fundo
    if (on.some((f) => f.w === 11 || f.w === 12)) {
      const M = pool(name + ':subj', w, h);
      if (base) drawLayer(base, M.t[0], true);
      bind(11, M.t[0].tex);
    }
    const wantPast = on.some((f) => FX[f.id].hist);
    const moving = (mv > 0 && playing) || shown.some((l) => media.get(l.src).live && !media.get(l.src).el.paused);
    if (name === 'main' && wantPast && moving && !sizing && Math.abs(clock - past.at) >= 90) {
      keepFrame(P, w, h, common);
      if (on.some((f) => FX[f.id].flow)) measureFlow(w, h, common);
    }
    // efeitos
    bind(8, paintTex);
    const mixed = on.some((f) => f.w >= MIXED && FX[f.id].points);
    let clean = null; // a foto de antes do primeiro pontilhado
    // hoisted: também serve pros efeitos presos numa camada
    function runFx(f, C0, main, map = null, maps = null) {
      const def = FX[f.id];
      const raw = f;
      // os controles que se mexem ou mudam pela imagem
      let field = null;
      let soft = false;
      if (maps || (f.q && Object.keys(f.q).length) || (f.a && Object.keys(f.a).length)) {
        const r = modulated(f, def.p, phase, beat, o.mouse, loops, maps?.at);
        field = r.field;
        soft = r.soft;
        f = { ...f, v: r.v };
      }
      const stayOn = !!stay && isWarp(f);
      const pr = field ? fieldProg(f) : fxProg(f, stayOn);
      if (!pr) return;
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
      if (main && mixed && def.points && !clean) {
        clean = pool(name + ':clean', w, h).t[0];
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.t[P.i].fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, clean.fb);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      const from = main && clean && def.points && f.w >= MIXED ? clean : null;
      let dot = 0;
      if (f.id === 'dither') {
        dot = Math.max(1, Math.round(f.v[D.dot] * U));
        const ramp = rampFor(f.v[D.color], f.v[D.order], palette);
        if (isSpread(f.v[D.pat])) spread(from || P.t[P.i], w, h, dot, f, ramp, common, { phase: mv > 0 ? phase : 0, center: C, unit: U });
        common(pr, dot);
        useRamp(u, ramp);
        useIcons(u, f.v[D.pat] === PAT.letters ? letters : icons);
        bind(2, auxTex);
        if (f.v[D.pat] === PAT.own) gl.uniform1fv(u['uOwn[0]'] ?? u.uOwn, Float32Array.from(cleanDots(o.dots), Number));
      } else {
        if (def.cpu) sorted(P.t[P.i], w, h, f, common);
        if (def.cloud && !drawCloud(name, P.t[P.i], w, h, f, (q) => {
          common(q);
          useIcons(q.u, icons);
          useRamp(q.u, swapRamp(palette.ramp, f.v[paramIndex(f.id, def.ramp)] ?? 1));
          gl.uniform1fv(q.u.uP, Float32Array.from({ length: def.p.length }, (_, i) => f.v[i] ?? 0));
          if (f.c) gl.uniform2f(q.u.uC, 0.5 + f.c[0] / 200, 0.5 - f.c[1] / 200);
        })) return;
        if (def.even && !evenOut(from || P.t[P.i], w, h)) return;
        const inked = def.plates ? plates(from || P.t[P.i], w, h, f, raw, palette, (q) => {
          common(q);
          useIcons(q.u, icons);
          gl.uniform1fv(q.u.uP, Float32Array.from({ length: slots(f.v) }, (_, i) => f.v[i] ?? 0));
        }) : null;
        if (def.plates && !inked) return;
        common(pr);
        inked?.(u);
        if (def.icons) useIcons(u, icons);
        if (def.ramp) useRamp(u, swapRamp(palette.ramp, f.v[paramIndex(f.id, def.ramp)] ?? 1));
        // efeito que pega a cor pela posição na paleta: a troca mexe na posição
        const at = def.swaps ? paramIndex(f.id, def.ramp) : -1;
        if (at >= 0) {
          const by = Math.round((f.v[at] ?? def.p[at].def) - def.p[at].def);
          if (by) gl.uniform3fv(u.uPal, flat3(turned(palette.colors, by)));
        }
        if (def.cpu) bind(2, sortTex);
        if (def.even) bind(2, pools.even.t[0].tex);
      }
      const vals = Float32Array.from({ length: slots(f.v) }, (_, i) => f.v[i] ?? 0);
      // o ponto só tem tamanho inteiro: o desenho do padrão compensa o arredondado e
      // sai igual na tela, na miniatura e no arquivo
      if (dot) vals[D.size] = Math.max(2, (f.v[D.size] * f.v[D.dot] * U) / dot);
      gl.uniform1fv(u.uP, vals);
      if (field) gl.uniform4fv(u['uMd[0]'], field);
      const K = f.k || [0, 50, 90, 0, '#ea4530'];
      gl.uniform4f(u.uWk, K[0] / 100, f.w === 17 || f.w === 18 || f.w >= CELLS ? K[1] / 100 : (K[1] - 50) / 100, (K[2] * Math.PI) / 180, K[3] ? 1 : 0);
      gl.uniform3fv(u.uWc, hexToRgb(K[4]));
      gl.uniform1i(u.uW, f.w || 0);
      // cada efeito com o próprio centro e a própria área pintada
      if (f.c) gl.uniform2f(u.uC, 0.5 + f.c[0] / 200, 0.5 - f.c[1] / 200);
      bind(8, f.mk === 'live' ? brushTex : f.mk ? maskTex(f.mk) : paintTex);
      gl.uniform1i(u.uStayOn, stayOn ? 1 : 0);
      if (def.lut || def.data || def.pic) {
        const m = f.lu ? media.get(f.lu) : def.data && media.get(dataKey(f.dt || DATA_TEXT));
        bind(4, m ? m.tex : white);
        gl.uniform1i(u.uLutOn, m ? 1 : 0);
      }
      if (def.path) bind(2, pathTex(f.pt || PATH_DEFAULT, w / h));
      const feed = def.feed ? feedOf(raw, name, phase, w, h, val('clean')) : null;
      if (def.feed) {
        bind(14, feed ? feed.t[0].tex : white);
        gl.uniform1i(u.uFeedOn, feed?.ready ? 1 : 0);
        gl.uniform1f(u.uFr, feed ? feed.n % 997 : 0);
        gl.uniform1f(u.uDt, feed ? feed.dt : 1);
      }
      if (maps) bind(7, maps.tex);
      bind(13, map ? map.tex : white);
      if (map && def.second) (gl.generateMipmap(gl.TEXTURE_2D), gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR));
      gl.uniform1i(u.uJOn, map ? 1 : 0);
      gl.uniform1f(u.uFm, (f.m ?? 100) / 100);
      gl.uniform1i(u.uFb, f.b || 0);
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
      pass(def.mip || soft || f.w === 15, from);
      if (feed && !sizing) (blit(P.t[P.i], feed.t[0], w, h), (feed.ready = true));
    }
    // os mapas dos controles viram uma imagem só, cada um num canal
    function packMaps(m, kept) {
      const ids = [...new Set(Object.entries(m).filter(([k]) => k).map(([, id]) => id))].slice(0, 4);
      const pr = ids.length ? packProg() : null;
      if (!pr) return null;
      const to = pool(name + ':maps', w, h).t[0];
      gl.useProgram(pr.p);
      gl.viewport(0, 0, w, h);
      ids.forEach((id, c) => {
        bind(13, kept.get(id).tex);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
        gl.colorMask(c === 0, c === 1, c === 2, c === 3);
        tri();
      });
      gl.colorMask(true, true, true, true);
      return { tex: to.tex, at: Object.fromEntries(Object.entries(m).filter(([k, id]) => k && ids.includes(id)).map(([k, id]) => [k, ids.indexOf(id)])) };
    }
    // Nós: guarda só o que alguém ainda vai usar, e devolve o lugar depois
    function runWired(steps) {
      // entre um nó e outro a conta tem casas a mais: com 256 tons, um mapa de
      // coordenadas viraria degrau. Imagem enorme só gasta isso se precisar.
      const deep = DEEP && (w * h <= 9e6 || steps.some((s) => s.f.id === 'lookup'));
      const flat = P;
      if (deep) {
        P = pool(name + ':deep', w, h, true);
        P.i = 0;
        blit(flat.t[flat.i], P.t[0], w, h);
      }
      const slots = [];
      const kept = new Map();
      const last = new Map();
      steps.forEach((s, k) => {
        if (s.b !== null) last.set(s.b, k);
        for (const id of Object.values(s.m)) last.set(id, k);
        if (s.m[''] !== undefined || s.a !== (k ? steps[k - 1].i : -1)) last.set(s.a, k);
      });
      let cur = -1;
      const keep = (id) => {
        if (!last.has(id)) return;
        let k = slots.indexOf(null);
        if (k < 0) k = slots.length;
        slots[k] = id;
        const to = pool(name + (deep ? ':d' : ':n') + (k >> 1), w, h, deep).t[k & 1];
        blit(P.t[P.i], to, w, h);
        kept.set(id, to);
      };
      keep(-1);
      steps.forEach((s, k) => {
        if (cur !== s.a) blit(kept.get(s.a), P.t[P.i], w, h);
        const map = s.b === null ? null : kept.get(s.b);
        const only = s.m[''] === undefined ? null : kept.get(s.m['']);
        const maps = packMaps(s.m, kept);
        gl.viewport(0, 0, w, h);
        runFx(s.f, null, false, map, maps);
        const pr = only && byMapProg();
        if (pr) {
          common(pr);
          bind(12, kept.get(s.a).tex);
          bind(13, only.tex);
          gl.viewport(0, 0, w, h);
          pass(false);
        }
        cur = s.i;
        for (const [id, end] of last) if (end === k && kept.has(id)) (kept.delete(id), (slots[slots.indexOf(id)] = null));
        keep(s.i);
      });
      if (deep) (blit(P.t[P.i], flat.t[flat.i], w, h), (P = flat));
    }
    const wires = planOf(o.stack.filter((f) => !tied.includes(f)));
    if (wires.plain) for (const f of on) runFx(f, null, true);
    else runWired(wires.steps);
    shown.filter(late).forEach(layerWithFx);
    const sp = name === 'main' && o.plan ? sheetProg() : null;
    if (sp) {
      ensurePlan(o.plan, w, h);
      common(sp);
      bind(4, planTex);
      pass(false);
    }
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
    const rp = reduceProg();
    if (!rp) return;
    const px = shrink(from, gw, gh, () => common(rp, dot));
    const kind = f.v[D.mod] || 0;
    const shift = modField(px, gw, gh, { kind, amt: f.v[D.modAmt] / 100, size: kind === 4 ? f.v[D.modSize] : (f.v[D.modSize] * unit) / dot, phase, center, hide: hideAt });
    const out = spreadError(px, gw, gh, { kernel: PATTERNS[f.v[D.pat]][0], ramp: ramp.map(hexToRgb), mode: f.v[D.color], flat: f.v[D.flat] / 100, hard: f.v[D.hard] / 100, shift });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, auxTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  }
  function sorted(from, w, h, f, common) {
    const seams = FX[f.id].cpu === 'seams';
    const k = (seams ? 220 : SORT_SIDE) / Math.max(w, h);
    const gw = Math.max(4, Math.round(w * k));
    const gh = Math.max(4, Math.round(h * k));
    const cp = copyProg();
    if (!cp) return;
    const px = shrink(from, gw, gh, () => common(cp));
    const [dir, lo, hi, len, rev, gap = 0, , wide = 1] = f.v;
    const out = seams ? carve(px, gw, gh, { mode: f.v[0], tall: f.v[1] === 1, cut: f.v[2] / 100 }) : sortOffsets(px, gw, gh, { vertical: dir === 1, lo: Math.min(lo, hi) / 100, hi: Math.max(lo, hi) / 100, len: len / 100, reverse: rev === 1, gap: gap / 100, wide });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sortTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, gw, gh, 0, gl.RED, gl.FLOAT, out);
  }

  const phaseAt = (t) => ((t % loopSec()) / loopSec()) * Math.PI * 2;
  // a memória dos efeitos de tempo anda no relógio do vídeo quando grava
  let clock = 0;
  // e já chega cheia no primeiro quadro: passa o fim da volta antes de começar
  function rehearse(from) {
    if (!playing || !opts.stack.some((f) => f.on && FX[f.id]?.hist)) return;
    const back = Math.min(3, loopSec());
    for (let i = Math.round(back * 30); i > 0; i--) draw(from + loopSec() - i / 30);
  }
  function draw(t, now = false) {
    if (lost || dead || !canvas.width) return;
    clock = rec ? t * 1000 : performance.now();
    const w = canvas.width;
    const h = canvas.height;
    // na tela, falta programa: fica o quadro de antes até a placa terminar
    lazy = !rec && !sizing && !now;
    missing = 0;
    let P;
    let pr;
    try {
      P = compose('main', w, h, opts, phaseAt(t));
      pr = copyProg();
    } finally {
      lazy = false;
    }
    if (missing) return void (waiting = true);
    warm();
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
    lazy = !!over.lazy;
    missing = 0;
    let P;
    try {
      P = compose('mini', w, h, o, 0);
    } finally {
      lazy = false;
    }
    if (missing) return undefined;
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
    return flip(readBack(w, h), w, h);
  }

  let dirty = true;
  let lastDraw = 0;
  // A placa ainda está no quadro de antes? Então este espera. Sem isso a fila
  // cresce e o navegador inteiro (até o mouse) fica lento junto.
  let fence = null;
  let cost = 0; // quanto o processador gasta num quadro, em ms
  const gpuBusy = () => {
    if (!fence) return false;
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - lastDraw < 400) return true;
    gl.deleteSync(fence);
    fence = null;
    return false;
  };
  let drawn = 0;
  const drawLive = (now) => {
    lastDraw = now;
    drawn++;
    draw(time());
    cost = cost * 0.7 + (performance.now() - now) * 0.3;
    if (fence) gl.deleteSync(fence);
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  };
  const hasLive = () => live.length > 0 ||  opts.layers.some((l) => l.on !== false && media.get(l.src)?.live && !media.get(l.src).el.paused);
  function loop() {
    raf = 0;
    if (lost || dead) return;
    const now = performance.now();
    if (rec) rec.recorder && recFrame();
    else if (dirty || ((playing || hasLive() || opts.sound) && document.visibilityState !== 'hidden' && now - lastDraw >= Math.max(31, cost * 2.5))) {
      if (gpuBusy()) return kick();
      dirty = false;
      drawLive(now);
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
    if (next.palette) pal = readPalette(next.palette);
    if ('shapes' in next) ensureIcons(opts.shapes, opts.shapeDefs);
    if (opts.stack.some((f) => f.on && f.id === 'dither' && f.v[D.pat] === PAT.letters)) ensureLetters(opts.letters);
    const run = !opts.held && (opts.motion || opts.stack.some((f) => isTimed(f) || selfMoving(f)) || opts.trail?.rec.length > 3 || opts.layers.some((l) => l.on !== false && animated(l.a)));
    if (run && !playing) {
      t0 = performance.now() - tPaused * 1000;
      playing = true;
    } else if (!run && playing) {
      tPaused = time();
      playing = false;
    }
    invalidate();
  }
  // a linha do tempo leva a volta pra um ponto (0 a 1)
  function seek(pos) {
    tPaused = Math.min(0.9999, Math.max(0, pos)) * loopSec();
    if (playing) t0 = performance.now() - tPaused * 1000;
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

  // ---- empurrar, girar, inchar e murchar com o mouse ----
  // x, y de 0 a 1 (y pra cima); dx, dy o quanto a mão andou; r em fração da altura
  function handAt(kind, x, y, dx, dy, r, amt) {
    liquify(pushMap, { kind, x, y, dx, dy, r, amt }, canvas.width / canvas.height, stay);
    pushed = true;
    fieldNew = true;
    invalidate();
  }
  const getPush = () => (pushed ? packField(pushMap) : '');
  function setPush(text) {
    openField(text, pushMap);
    pushed = pushMap.some((v) => v);
    fieldNew = true;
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
      return fn(drawWhole(gl, canvas, () => draw(time())));
    } finally {
      canvas.width = w;
      canvas.height = h;
      draw(time());
      sizing = false;
    }
  }
  function exportPNG(W, H) {
    if (rec) return Promise.resolve(null);
    return atSize(W, H, (whole) => new Promise((r) => whole.toBlob(r, 'image/png')));
  }

  /** Uma volta inteira em PNGs, quadro a quadro. put(i, blob) recebe cada um. */
  async function exportFrames(W, H, n, put) {
    if (rec) return;
    const home = [canvas.width, canvas.height];
    const fit = Math.min(1, maxSide / Math.max(W, H));
    rec = { recorder: null }; // a tela não desenha no meio
    try {
      canvas.width = Math.round(W * fit);
      canvas.height = Math.round(H * fit);
      rehearse(0);
      for (let i = 0; i < n && !dead; i++) {
        draw((i / n) * loopSec());
        await put(i, await new Promise((r) => canvas.toBlob(r, 'image/png')));
      }
    } finally {
      rec = null;
      if (!dead) {
        [canvas.width, canvas.height] = home;
        draw(time());
        invalidate();
      }
    }
  }

  /**
   * n quadros na mão, sem relógio nenhum. at(i) prepara o quadro (ex.: leva o
   * vídeo até ele) e devolve o instante da volta; put(i, canvas) recebe cada um.
   */
  async function exportSteps(W, H, n, at, put, setup) {
    if (rec) return;
    const home = [canvas.width, canvas.height];
    const fit = Math.min(1, maxSide / Math.max(W, H));
    rec = { recorder: null };
    try {
      setup?.();
      canvas.width = Math.round(W * fit);
      canvas.height = Math.round(H * fit);
      rehearse(0);
      for (let i = 0; i < n && !dead; i++) {
        draw(await at(i));
        if ((await put(i, canvas)) === false) break;
      }
    } finally {
      rec = null;
      if (!dead) {
        [canvas.width, canvas.height] = home;
        draw(time());
        invalidate();
      }
    }
  }

  /**
   * As camadas uma por uma, de baixo pra cima, pro PSD. put recebe cada uma
   * assim que fica pronta, e a última chamada traz a arte inteira em flat.
   */
  // o que sobra da camada com sombra quando se tira a própria camada
  function outside(all, own) {
    for (let i = 0; i < all.length; i += 4) {
      const a = all[i + 3] - own[i + 3];
      if (a <= 0) {
        all[i + 3] = 0;
        continue;
      }
      for (let k = 0; k < 3; k++) all[i + k] = (all[i + k] * all[i + 3] - own[i + k] * own[i + 3]) / a;
      all[i + 3] = a;
    }
    return all;
  }
  // só muda de lugar o que já está ali: a transparência vai junto com a cor
  const movesOnly = (f) => isWarp(f) || ['bend', 'glass', 'repeat'].includes(FX[f.id].g);
  async function exportLayers(W, H, put) {
    if (rec) return;
    const ph = phaseAt(time());
    const shot = (more) => {
      const P = compose('main', canvas.width, canvas.height, { ...opts, ...more }, ph);
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
      return flip(readBack(canvas.width, canvas.height), canvas.width, canvas.height).data;
    };
    const list = opts.layers.map((l, at) => ({ ...l, at }));
    const shown = list.filter((l) => l.on !== false && media.has(l.src));
    const late = (l) => l.top || (l !== shown[0] && isXerox(l.blend));
    const own = opts.stack.filter((f) => f.on && f.l && list.some((l) => l.id === f.l));
    const all = opts.stack.filter((f) => f.on && !own.includes(f));
    const steps = [];
    const one = (l) => {
      // sombra de camada com mistura vai separada: junto, o outro programa a
      // misturaria também
      const apart = l.sop > 0 && l.blend && l !== shown[0];
      const bare = apart ? list.map((x) => (x === l ? { ...x, sop: 0 } : x)) : list;
      const cut = (layers) => unmatte(shot({ layers, alone: { at: l.at, on: [0, 0, 0] } }), shot({ layers, alone: { at: l.at, on: [1, 1, 1] } }));
      if (apart) steps.push(() => ({ layer: opts.layers[l.at], shadow: true, data: outside(cut(list), cut(bare)) }));
      steps.push(() => {
        const list = bare;
        // vidro só aparece dentro da camada: o contorno dela corta o que ele empurrou pra fora
        const geo = own.some((f) => f.l === l.id && !isWarp(f) && movesOnly(f));
        const inside = geo && cut(list);
        const alone = { at: l.at, on: [0, 0, 0], geo };
        const black = shot({ layers: list, alone });
        const white = shot({ layers: list, alone: { ...alone, on: [1, 1, 1] } });
        const mine = own.some((f) => f.l === l.id && !movesOnly(f));
        const color = mine ? shot({ layers: list, alone: { ...alone, on: pal.bg, all: true } }) : null;
        const data = unmatte(black, white, color);
        if (inside) for (let i = 3; i < data.length; i += 4) data[i] = Math.min(data[i], inside[i]);
        return { layer: opts.layers[l.at], data };
      });
    };
    const under = shown.filter((l) => !late(l));
    under.forEach(one);
    const base = list.filter((l) => !shown.includes(l) || !late(l));
    // efeito preso a uma camada que vem depois não entra nas de baixo: sem a dona, ele pegava a imagem toda
    const lows = own.filter((f) => base.some((l) => l.id === f.l));
    // mistura que só existe no Kata não abre em outro programa: vai o resultado dela
    if (under.some((l) => l.blend >= 7 && l.blend <= 10)) steps.push(() => ({ mix: true, data: shot({ layers: base, stack: lows, plan: null }) }));
    // com fios não existe "o quadro depois de cada efeito": vai o resultado
    if (!planOf(rowOf(opts.stack, list)).plain) steps.push(() => ({ mix: true, data: shot({ layers: base, plan: null }) }));
    else all.forEach((f, i) => steps.push(() => ({ fx: f, data: shot({ layers: base, stack: [...lows, ...all.slice(0, i + 1)], plan: null }) })));
    shown.filter(late).forEach(one);
    if (opts.plan) steps.push(() => ({ mix: true, data: shot({}) }));
    let size;
    for (const [i, step] of [...steps, () => ({ flat: true, data: shot({}) })].entries()) {
      const got = atSize(W, H, () => ((size = [canvas.width, canvas.height]), step()));
      put(got, size, i, steps.length);
      await new Promise((r) => setTimeout(r));
    }
    invalidate();
  }

  /**
   * O PNG por cor. 'clear' tira a cor do fundo; 'inks' devolve um PNG preto
   * por cor, pra serigrafia ou riso. Cada ponto vai pra cor mais próxima.
   */
  function exportParts(W, H, kind, extra = [], gone = null) {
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
    const away = list.map((c, j) => (gone ? gone.includes(c) : j === 0));
    if (kind === 'clear') return png((i) => (away[idx[i]] ? 0 : src[i]));
    const used = list.map((c, j) => [c, j]).filter(([, j]) => idx.includes(j));
    return Promise.all(used.map(async ([color, j]) => ({ color, blob: await png((i) => (idx[i] === j ? 0xff000000 : 0)) })));
  }

  /**
   * SVG: só quando o último efeito é um Pontilhar de ponto igual. Cada cor vira
   * um caminho; pontos vizinhos da mesma cor viram um retângulo só.
   */
  // a pilha até a entrada deste passo, com os mesmos fios
  const before = ({ f, a }) => (a < 0 ? opts.stack.filter((x) => x.l) : opts.stack.filter((x) => x !== f).map((x) => ({ ...x, o: x === rowOf(opts.stack, opts.layers)[a] })));
  function exportSVG() {
    const { steps, plain } = planOf(rowOf(opts.stack, opts.layers));
    const end = steps.at(-1);
    const last = end?.f;
    if (end && (end.b !== null || Object.keys(end.m).length)) return { why: 'where' };
    if (last && LINE_FX.includes(last.id)) {
      if (last.w || last.b || (last.m ?? 100) < 100) return { why: 'where' };
      const [w, h] = [canvas.width, canvas.height];
      const ph = phaseAt(time());
      const P = compose('main', w, h, { ...opts, stack: plain ? opts.stack.filter((f) => f !== last) : before(end), layers: opts.layers.filter((l) => !l.top) }, ph);
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.t[P.i].fb);
      const img = flip(readBack(w, h), w, h);
      invalidate();
      const { v } = modulated(last, FX[last.id].p, ph, null, opts.mouse, opts.loops !== false);
      const ramp = swapRamp(pal.ramp, v[paramIndex(last.id, FX[last.id].ramp)] ?? 1);
      const r = linesSvg(last.id, v, img.data, w, h, { unit: Math.max(w, h) / REF, ramp, bg: pal.bgHex });
      if (r.svg.length > 4e7) return { why: 'many' };
      return { blob: new Blob([r.svg], { type: 'image/svg+xml' }), rects: r.count };
    }
    if (!last || last.id !== 'dither') return { why: 'last' };
    if (last.w || last.b || (last.m ?? 100) < 100 || opts.stack.some((f) => f.on && f.w >= MIXED && FX[f.id].points)) return { why: 'where' };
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
    if (rec.recorder.busy) return;
    const wall = (recNow(rec.recorder) - rec.start) / 1000;
    const at = rec.file ? (rec.file.now ? rec.file.now() : rec.file.el.currentTime) : wall;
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
      if (!file) rehearse(time());
      const film = steadyRecorder(canvas, { bits: 20e6, pull: !!file || !!sound, sound });
      const stream = film?.stream || canvas.captureStream(0);
      if (sound && !film) stream.addTrack(sound);
      const mimeType = pickMime(!!sound);
      const recorder = film || new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 20e6, ...(sound ? { audioBitsPerSecond: 192e3 } : {}) } : undefined);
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
      rec = { recorder, track: stream.getVideoTracks()[0], start: recNow(recorder), dur, from: time(), file, span: playing ? Math.max(1, Math.round(dur / turn)) * turn : 0 };
      recorder.start();
      if (file) file.roll ? file.roll(recorder) : file.el.play().catch(() => {});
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
    inksNow: (f) => inkNow.get(f) || null,
    iconSheet: () => (icons.sheet ? { cv: icons.sheet, n: icons.n } : null),
    setOptions, setSize, setMedia, dropMedia, sample, sampleReady, mediaThumb, mini, toCanvas, invalidate,
    media: (key) => media.get(key),
    hasMedia: (key) => media.has(key),
    frames: () => drawn, // quantos quadros já saíram: a Câmera mede a velocidade
    renderNow: () => draw(time(), true),
    onBaked: (fn) => (onBaked = fn),
    baking: () => baking.size,
    handAt, getPush, setPush, hasPush: () => pushed,
    trailAt, stayAt, getStay, setStay, hasStay: () => !!stay, stayMap: () => stayPaint, brushStart, brushAt, brushEnd,
    pos: () => (time() % loopSec()) / loopSec(),
    seek,
    secs: loopSec,
    readFull, retouch,
    paintAt, getPaint, setPaint, hasPaint: () => painted, markArea, markShape, markLike, markFlip, colorAt,
    paintMap: () => paintMap, paintEdges: () => maskEdges(paintMap), moves: () => playing,
    exportPNG, exportFrames, exportSteps, exportParts, exportLayers, exportSVG, recordLoop, isRecording: () => !!rec,
    iconCount: () => icons.n,
    onContextLost: (fn) => (onLost = fn),
    onReady: (fn) => (onReady = fn),
    // a fonte terminou de carregar: redesenha letras e texto
    fontsChanged: () => ((letters.key = ''), fontTick++),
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
