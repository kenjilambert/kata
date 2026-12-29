// Efeitos de imagem do Objeto, feitos em cima do render 3D (valem pra
// qualquer forma, quebra-cabeça ou modelo):
//   Contorno  — linha grossa em volta da silhueta, numa cor do tema (ou duas)
//   Eco       — cópias do objeto de instantes antes, cada uma numa cor do
//               tema, deslocadas como impressão fora de registro
//   Retícula  — o objeto refeito com formas do Kata bem pequenas, por cor ou
//               por luz (sem meio-tom inventado: só cores do tema)
//   Reflexo   — o objeto espelhado embaixo, sumindo (liso ou em listras)
// e engrossa as linhas do Raio X (o WebGL só desenha linha de 1px).
//   Chapado   — o objeto pintado só com as cores do tema, em áreas lisas e
//               com uma linha escura onde uma cor encontra a outra
import { drawWhole } from '../../core/bigCanvas.js';
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';
import { atlasKeys, buildAtlas } from '../illusion/atlas.js';

// ---- Retícula e Chapado na placa de vídeo: um quadro em ~1 ms, em vez de
// milhares de desenhos de forma no 2D. A imagem do objeto entra como
// textura com mipmaps: cada casa lê a média da sua área num nível só.
const GL_VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
const GL_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform sampler2D uAtlas;
uniform vec2 uRes;
uniform int uOp;        // 0 retícula por cor, 1 retícula por luz, 2 chapado por cor, 3 chapado por luz
uniform float uCell;    // tamanho da casa em px
uniform int uShapeN;
uniform int uMix;
uniform vec3 uCols[9];  // tinta + cores do tema
uniform int uColN;
uniform vec3 uRamp[9];  // as mesmas, da mais escura pra mais clara
uniform float uLine;    // chapado: espessura da linha (px)
out vec4 outColor;

vec4 src(vec2 uv, float lod) {
  vec4 c = textureLod(uSrc, uv, lod);
  return c.a > 0.001 ? vec4(c.rgb / c.a, c.a) : vec4(0.0);
}
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
int nearest(vec3 c) {
  int bi = 0;
  float bd = 1e9;
  for (int i = 0; i < 9; i++) {
    if (i >= uColN) break;
    vec3 d = uCols[i] - c;
    float e = dot(d, d);
    if (e < bd) { bd = e; bi = i; }
  }
  return bi;
}
// por luz: 4 degraus da rampa (a sombra vira a cor mais escura, nunca cinza)
int rampIdx(float l) { return int(clamp(floor(l * float(uColN)), 0.0, float(uColN - 1))); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float shapeMask(vec2 l, float k, float rq, float px) {
  vec2 c = l - 0.5;
  if (rq == 1.0) c = vec2(-c.y, c.x);
  else if (rq == 2.0) c = -c;
  else if (rq == 3.0) c = vec2(c.y, -c.x);
  if (max(abs(c.x), abs(c.y)) > 0.5) return 0.0;
  c = clamp(c + 0.5, 0.004, 0.996);
  vec2 cell = vec2(mod(k, 4.0), floor(k / 4.0));
  float lod = max(0.0, log2(128.0 / max(px, 1.0)));
  return textureLod(uAtlas, (cell + c) * 0.25, lod).a;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); // de cima pra baixo, como o canvas
  vec2 uv = px / uRes;
  if (uOp >= 2) {
    vec4 s0 = src(uv, 0.0);
    if (s0.a < 0.5) { outColor = vec4(0.0); return; }
    int k0 = uOp == 2 ? nearest(s0.rgb) : rampIdx(lum(s0.rgb));
    // linha grossa na borda do objeto e fina onde uma cor encontra a outra
    // (fina por dentro: os adesivos têm desenho miúdo e ficaria tudo preto)
    float edge = 0.0;
    vec2 e = vec2(uLine) / uRes;
    vec2 ei = vec2(max(1.0, uLine * 0.3)) / uRes;
    vec2 dirs[8] = vec2[8](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0), vec2(0.7, 0.7), vec2(-0.7, 0.7), vec2(0.7, -0.7), vec2(-0.7, -0.7));
    for (int i = 0; i < 8; i++) {
      if (src(uv + dirs[i] * e, 0.0).a < 0.5) edge = 1.0;
      if (i < 4) {
        vec4 sn = src(uv + dirs[i] * ei, 0.0);
        int kn = sn.a < 0.5 ? -1 : (uOp == 2 ? nearest(sn.rgb) : rampIdx(lum(sn.rgb)));
        if (kn != k0) edge = 1.0;
      }
    }
    vec3 c = uOp == 2 ? uCols[k0] : uRamp[k0];
    if (uLine > 0.0 && edge > 0.5) c = uCols[0];
    outColor = vec4(c, 1.0);
    return;
  }
  vec2 id = floor(px / uCell);
  vec2 l = fract(px / uCell);
  vec2 cuv = (id + 0.5) * uCell / uRes;
  float lod = log2(max(uCell, 1.0));
  vec4 s = src(cuv, lod);
  float kShape = uMix == 1 ? floor(hash(id + 3.0) * float(max(uShapeN, 1))) : 0.0;
  float rq = uMix == 1 ? mod(id.x + 2.0 * id.y, 4.0) : 0.0;
  if (uOp == 0) {
    if (s.a < 0.24) { outColor = vec4(0.0); return; }
    int k = nearest(s.rgb);
    vec3 c = uCols[0];
    if (k != 0) {
      float m = shapeMask((l - 0.5) / 0.96 + 0.5, kShape, rq, uCell * 0.96);
      c = mix(c, uCols[k], m);
    }
    outColor = vec4(c, 1.0);
    return;
  }
  // por luz: chapa escura na silhueta (nítida, no tamanho real) e formas por
  // cima em degraus de tamanho e de cor, lendo a luz já alisada (sem chiado)
  vec4 s0 = src(uv, 0.0);
  vec4 ls = src(cuv, lod + 1.0);
  float lv = floor(clamp(lum(ls.rgb) * 1.25, 0.0, 0.999) * 4.0); // 0..3
  vec3 c = uCols[0];
  float a = s0.a;
  if (s.a > 0.5 && lv > 0.0) {
    float size = 0.35 + lv * 0.22;
    float m = shapeMask((l - 0.5) / size + 0.5, kShape, rq, uCell * size);
    vec3 fc = lv >= 3.0 ? uRamp[uColN - 1] : lv >= 2.0 ? uRamp[max(uColN - 2, 1)] : uRamp[max(uColN - 3, 1)];
    c = mix(c, fc, m);
    a = max(a, m);
  }
  outColor = vec4(c * a, a);
}`;

function createGlPost({ onReady } = {}) {
  let gl = null;
  let failed = false;
  let disposed = false;
  const canvas = document.createElement('canvas');
  // placa reiniciou (TDR no Windows, muitas abas com WebGL): avisa que quer
  // o contexto de volta e, quando voltar, monta tudo de novo
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    if (disposed) return;
    gl = null;
    failed = false;
    atlasKey = '';
    atlasReady = false;
    job++;
    onReady?.();
  });
  let prog, U, srcTex, atlasTex;
  let atlasKey = '';
  let atlasReady = false;
  let shapeN = 0;
  let job = 0;
  function init() {
    if (gl || failed) return !!gl;
    try {
      gl = canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
      if (!gl) throw new Error('webgl2');
      const sh = (t, src) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, src);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
        return o;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, GL_VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, GL_FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = {};
      for (const n of ['uSrc', 'uAtlas', 'uRes', 'uOp', 'uCell', 'uShapeN', 'uMix', 'uCols', 'uColN', 'uRamp', 'uLine']) U[n] = gl.getUniformLocation(prog, n);
      const mk = () => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
      };
      srcTex = mk();
      atlasTex = mk();
      gl.uniform1i(U.uSrc, 0);
      gl.uniform1i(U.uAtlas, 1);
      return true;
    } catch (err) {
      console.error('Objeto: efeito na placa de vídeo', err);
      failed = true;
      gl = null;
      return false;
    }
  }
  function ensureAtlas(pool) {
    const keys = atlasKeys(pool);
    const key = keys.join(',');
    if (key === atlasKey) return;
    atlasKey = key;
    atlasReady = false;
    const my = ++job;
    buildAtlas(keys)
      .then((img) => {
        if (my !== job || !gl) return;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        shapeN = keys.length;
        atlasReady = true;
        // a prévia parada mostrava a retícula da CPU até outro clique
        onReady?.();
      })
      .catch((err) => console.error('Objeto: formas da retícula', err));
  }
  const rgb = (h) => hexRgb(h).map((v) => v / 255);
  const lumH = (h) => { const [r, g, b] = hexRgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  // op: 0/1 retícula, 2/3 chapado. Devolve o canvas, ou null se ainda não deu
  function run(src, w, h, op, { cell = 8, mix = false, pool = [], colors = [], ink = '#0a0a0a', line = 0 } = {}) {
    if (!init()) return null;
    // contexto perdido: devolve null e quem chama usa o caminho sem placa
    if (gl.isContextLost()) return null;
    if (op < 2) {
      ensureAtlas(pool);
      if (!atlasReady) return null;
    }
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlasTex);
    const list = [ink, ...colors].slice(0, 9);
    const ramp = [...list].sort((a, b) => lumH(a) - lumH(b));
    const fc = new Float32Array(27);
    const fr = new Float32Array(27);
    list.forEach((c, i) => fc.set(rgb(c), i * 3));
    ramp.forEach((c, i) => fr.set(rgb(c), i * 3));
    gl.uniform3fv(U.uCols, fc);
    gl.uniform3fv(U.uRamp, fr);
    gl.uniform1i(U.uColN, list.length);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1i(U.uOp, op);
    gl.uniform1f(U.uCell, cell);
    gl.uniform1i(U.uShapeN, shapeN);
    gl.uniform1i(U.uMix, mix ? 1 : 0);
    gl.uniform1f(U.uLine, line);
    return drawWhole(gl, canvas, () => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }
  // solta o contexto na hora (o navegador só aguenta uns 16 abertos)
  function dispose() {
    disposed = true;
    if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
    gl = null;
    failed = true;
  }
  return { run, dispose };
}

const ORI = ['tl', 'tr', 'br', 'bl'];

function hexRgb(h) {
  const n = parseInt(h.replace('#', '').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createPost({ onReady } = {}) {
  const pool = [];
  const glp = createGlPost({ onReady });
  function cv(i, w, h) {
    if (!pool[i]) pool[i] = document.createElement('canvas');
    const c = pool[i];
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    return c;
  }
  // silhueta numa cor só
  function tint(src, w, h, color, slot) {
    const c = cv(slot, w, h);
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'copy';
    x.drawImage(src, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  // desenha a mesma imagem em volta de um círculo de raio r (engrossa)
  function ring(ctx, src, w, h, r, steps = 16) {
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(src, Math.cos(a) * r, Math.sin(a) * r, w, h);
    }
  }

  // ---- Raio X: linhas mais grossas, proporcionais ao tamanho da imagem ----
  function thicken(src, w, h) {
    const r = Math.max(0.6, w / 900);
    const c = cv(10, w, h);
    const x = c.getContext('2d');
    x.clearRect(0, 0, w, h);
    ring(x, src, w, h, r, 8);
    x.drawImage(src, 0, 0, w, h);
    return c;
  }

  // ---- Retícula ----
  const sprites = new Map();
  let spriteCell = 0;
  function sprite(shape, ori, color, px) {
    if (px !== spriteCell) {
      sprites.clear();
      spriteCell = px;
    }
    const k = `${shape}|${ori}|${color}`;
    let s = sprites.get(k);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = px;
      drawVideoShape(s.getContext('2d'), shape, ori, px / 2, px / 2, px, 1, color, null);
      sprites.set(k, s);
    }
    return s;
  }
  function halftone(src, w, h, p, colors, ink) {
    // mesmo teto do caminho na placa, pra prévia e exportação baterem
    const N = Math.max(20, Math.min(220, Math.round(p.dotCells || 48)));
    const cell = w / N;
    const rows = Math.ceil(h / cell);
    const sm = cv(11, N, rows);
    const sx = sm.getContext('2d', { willReadFrequently: true });
    sx.clearRect(0, 0, N, rows);
    sx.imageSmoothingQuality = 'high';
    sx.drawImage(src, 0, 0, N, h / cell);
    const data = sx.getImageData(0, 0, N, rows).data;
    const choices = [ink, ...colors].map((hx) => ({ hx, rgb: hexRgb(hx) }));
    // a cor mais clara do tema (as formas claras da retícula por luz)
    const lumOf = (c) => { const [r, g, b] = hexRgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const light = colors.length ? colors.reduce((a, c) => (lumOf(c) > lumOf(a) ? c : a)) : '#f1eec0';
    const pool = (p.iconPool || []).filter((k) => VIDEO_SHAPES.includes(k));
    const shapes = pool.length ? pool : ['disc', 'quarterCircle', 'diamond', 'triangle'];
    const px = Math.max(4, Math.ceil(cell * 2)); // sprite em dobro: fica nítido
    const out = cv(12, w, h);
    const ox = out.getContext('2d');
    ox.clearRect(0, 0, w, h);
    const bySize = p.dotMode !== 'color';
    // por luz: uma chapa escura na silhueta e as formas claras por cima,
    // como impressão; por cor: cada casa é um ladrilho (fundo escuro + forma)
    if (bySize) ox.drawImage(tint(src, w, h, ink, 19), 0, 0, w, h);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < N; i++) {
        const o = (j * N + i) * 4;
        const a = data[o + 3];
        if (a < 60) continue;
        const r = data[o] * (255 / a);
        const g = data[o + 1] * (255 / a);
        const b = data[o + 2] * (255 / a);
        let best = choices[0];
        let bd = Infinity;
        for (const ch of choices) {
          const d = (ch.rgb[0] - r) ** 2 + (ch.rgb[1] - g) ** 2 + (ch.rgb[2] - b) ** 2;
          if (d < bd) (bd = d), (best = ch);
        }
        const k = p.dotMix ? (i * 7 + j * 13 + ((i * j) % 5)) % shapes.length : 0;
        const shape = shapes[k];
        const ori = ORI[p.dotMix ? (i + 2 * j) % 4 : 0];
        let size = cell;
        let color = best.hx;
        if (bySize) {
          // por luz: forma clara, maior onde a imagem é clara
          const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          size = cell * Math.min(1.08, 0.18 + lum * 1.05);
          color = light;
          if (size < cell * 0.22) continue;
        }
        if (!bySize) {
          ox.fillStyle = ink;
          ox.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
          if (best.hx === ink) continue;
          size = cell * 0.96;
        }
        const x0 = i * cell + (cell - size) / 2;
        const y0 = j * cell + (cell - size) / 2;
        ox.drawImage(sprite(shape, ori, color, px), x0, y0, size, size);
      }
    }
    return out;
  }

  // ---- Eco: guarda silhuetas dos quadros anteriores ----
  const hist = [];
  let histW = 0;
  let lastT = null;
  function capture(src, w, h, t, keep) {
    const hw = Math.max(2, Math.round(w / 2));
    const hh = Math.max(2, Math.round(h / 2));
    if (hw !== histW) {
      hist.length = 0;
      histW = hw;
    }
    if (t === lastT && hist.length) return;
    lastT = t;
    let c = hist.length >= keep ? hist.pop() : document.createElement('canvas');
    if (c.width !== hw) c.width = hw;
    if (c.height !== hh) c.height = hh;
    const x = c.getContext('2d');
    x.clearRect(0, 0, hw, hh);
    x.drawImage(src, 0, 0, hw, hh);
    hist.unshift(c);
    // menos cópias/atraso: solta as que sobraram
    while (hist.length > keep) hist.pop().width = 0;
  }
  function clearHist() {
    hist.forEach((c) => (c.width = 0));
    hist.length = 0;
    lastT = null;
  }

  // fundo/legenda ficam com quem chama; aqui só o objeto e os efeitos
  function draw(ctx, src, w, h, p, t, { live = true } = {}) {
    const colors = (p.palette?.colors || []).filter(Boolean);
    const ink = p.palette?.ink || '#0a0a0a';
    const pick = (key) => (key === 'ink' ? ink : colors[Number(String(key).replace('c', '')) % Math.max(1, colors.length)] || ink);
    let obj = src;
    const shapesPool = (p.iconPool || []).length ? p.iconPool : [];
    // chapado: o objeto em áreas lisas de cor do tema, com linha onde muda
    if (p.flatOn) obj = glp.run(src, w, h, p.flatMode === 'light' ? 3 : 2, { colors, ink, line: p.flatLine ? Math.max(1, (p.flatLineW ?? 3) * (w / 700)) : 0 }) || obj;
    if (p.dotOn) {
      const N = Math.max(20, Math.min(220, Math.round(p.dotCells || 48)));
      obj = glp.run(obj, w, h, p.dotMode === 'color' ? 0 : 1, { cell: w / N, mix: p.dotMix, pool: shapesPool, colors, ink }) || halftone(obj, w, h, p, colors, ink);
    }

    // reflexo: embaixo do ponto mais baixo do objeto
    if (p.reflectOn) {
      const sw = 90;
      const sh = Math.max(2, Math.round((sw * h) / w));
      const s = cv(13, sw, sh);
      const sx = s.getContext('2d', { willReadFrequently: true });
      sx.clearRect(0, 0, sw, sh);
      sx.drawImage(obj, 0, 0, sw, sh);
      const d = sx.getImageData(0, 0, sw, sh).data;
      let bottom = -1;
      for (let y = sh - 1; y >= 0 && bottom < 0; y--)
        for (let x = 0; x < sw; x++)
          if (d[(y * sw + x) * 4 + 3] > 40) {
            bottom = y;
            break;
          }
      if (bottom >= 0) {
        const by = ((bottom + 1) / sh) * h;
        const amt = Math.max(0.05, Math.min(1, p.reflectAmt ?? 0.5));
        const r = cv(14, w, h);
        const rx = r.getContext('2d');
        rx.clearRect(0, 0, w, h);
        rx.save();
        rx.translate(0, 2 * by + h * 0.01);
        rx.scale(1, -1);
        rx.drawImage(p.reflectTint === 'color' ? tint(obj, w, h, pick('c1'), 15) : obj, 0, 0, w, h);
        rx.restore();
        rx.globalCompositeOperation = 'destination-in';
        const g = rx.createLinearGradient(0, by, 0, by + h * (0.15 + amt * 0.35));
        g.addColorStop(0, `rgba(0,0,0,${0.35 + amt * 0.55})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        rx.fillStyle = g;
        rx.fillRect(0, by, w, h - by);
        if (p.reflectStripes) {
          // listras que afinam com a distância
          rx.fillStyle = '#000';
          rx.globalCompositeOperation = 'destination-out';
          const step = Math.max(3, w / 90);
          for (let y = by, k = 0; y < h; k++) {
            const gap = step * (0.25 + Math.min(0.7, (k * 0.06)));
            rx.fillRect(0, y + step - gap, w, gap);
            y += step;
          }
        }
        rx.globalCompositeOperation = 'source-over';
        ctx.drawImage(r, 0, 0, w, h);
      }
    }

    // eco desligado: solta a memória dos quadros guardados
    if (!p.echoOn && hist.length) clearHist();
    // eco: cópias anteriores, mais velha embaixo, cada uma numa cor
    if (p.echoOn) {
      const n = Math.max(2, Math.min(6, Math.round(p.echoN || 3)));
      const lag = p.echoLag === 'long' ? 7 : 3;
      if (live) capture(obj, w, h, t, n * lag + 1);
      const shift = (p.echoShift ?? 0.3) * w * 0.06;
      const ang = (-35 * Math.PI) / 180;
      const cols = colors.length ? colors : [ink];
      for (let k = n; k >= 1; k--) {
        const src2 = hist[Math.min(hist.length - 1, k * lag)] || obj;
        const c = tint(src2, w, h, cols[(k - 1) % cols.length], 16);
        ctx.drawImage(c, Math.cos(ang) * shift * k, -Math.sin(ang) * shift * k, w, h);
      }
    }

    // contorno: anel(éis) da silhueta atrás do objeto
    if (p.outlineOn) {
      const r = Math.max(1, (p.outlineW ?? 8) * (w / 700));
      if (p.outlineDouble) {
        const c2 = tint(src, w, h, pick(p.outlineColor === 'c1' ? 'c2' : 'c1'), 17);
        ring(ctx, c2, w, h, r * 2.2, 24);
      }
      // pela silhueta do render (não da retícula: os pontinhos virariam mancha)
      const c1 = tint(src, w, h, pick(p.outlineColor || 'ink'), 18);
      ring(ctx, c1, w, h, r, r > 6 ? 24 : 16);
    }
    ctx.drawImage(obj, 0, 0, w, h);
  }

  return { draw, thicken, reset: clearHist, dispose: () => glp.dispose() };
}
