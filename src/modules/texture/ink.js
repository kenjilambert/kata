// Camadas de tinta: a imagem separada em 2 a 4 tintas do tema, cada uma com
// a sua grade de formas num ângulo próprio, como risografia. Duas passadas:
// a separação (quanto de cada tinta em cada ponto, uma por canal) e a
// impressão (as formas de cada tinta e a cor de cada cruzamento).
import { REVEAL_GLSL } from './reveal.js';
import { grainGLSL } from './grit.js';

export const MAX_INKS = 4;

const rgb = (hex) => {
  const h = (hex || '#000000').replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mixc = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// tintas que aparecem no fundo do tema (sem repetir cor)
function usable(palette) {
  const bg = rgb(palette.bg);
  const all = [...new Set(palette.colors.map((c) => c.toLowerCase()))];
  const ok = all.filter((c) => dist(rgb(c), bg) > 0.2);
  return ok.length ? ok : all.slice(0, 1);
}
export const inkCount = (palette) => Math.min(MAX_INKS, usable(palette).length);

/**
 * Quais tintas, em que ordem, e a cor de cada cruzamento.
 * @returns {{ light: boolean, inks: string[], cross: string[] }}
 *   light: fundo claro (a tinta escurece); inks: da que aparece primeiro pra
 *   mais forte; cross[bits]: a cor onde aquelas tintas se cruzam (0 = fundo)
 */
export function inkPlan(palette, want) {
  const bg = rgb(palette.bg);
  const pool = usable(palette);
  const mean = pool.reduce((s, c) => s + lum(rgb(c)), 0) / pool.length;
  const light = lum(bg) > mean;
  const side = (c) => (light ? lum(bg) - lum(rgb(c)) : lum(rgb(c)) - lum(bg));
  const n = Math.max(1, Math.min(want, MAX_INKS, pool.length));
  // a mais forte primeiro; depois sempre a mais diferente das que já entraram
  const left = [...pool].sort((a, b) => side(b) - side(a));
  const inks = [left.shift()];
  while (inks.length < n) {
    let best = 0;
    let score = -1;
    left.forEach((c, i) => {
      const s = Math.min(dist(rgb(c), bg), ...inks.map((k) => dist(rgb(c), rgb(k))));
      if (s > score) [best, score] = [i, s];
    });
    inks.push(left.splice(best, 1)[0]);
  }
  inks.sort((a, b) => side(a) - side(b));
  const C = inks.map(rgb);
  const cross = [];
  for (let bits = 0; bits < 2 ** MAX_INKS; bits++) {
    const on = C.filter((_, i) => bits & (1 << i));
    if (!on.length) cross.push(palette.bg);
    else if (on.length === 1) cross.push(toHex(on[0]));
    else if (light) {
      // cada tinta deixa passar uma parte do papel: a cor pura sai exata
      cross.push(toHex(on.reduce((c, k) => c.map((v, i) => v * Math.min(1, k[i] / Math.max(0.02, bg[i]))), bg)));
    } else {
      // no escuro a soma puxa pra cor mais clara das tintas, nunca pra neon
      const top = C[C.length - 1];
      const add = on.reduce((c, k) => c.map((v, i) => 1 - (1 - v) * (1 - k[i])), [0, 0, 0]);
      cross.push(toHex(on[on.length - 1] === top ? top : mixc(add, top, 0.88)));
    }
  }
  return { light, inks, cross };
}

// ângulo e deslocamento de cada chapa (a mais forte quase não sai do lugar)
const ANGLES = [1, -1, 2, 0]; // × a abertura
const SLIP = [[0.9, 0.45], [-0.75, 0.7], [0.35, -0.95], [-0.3, -0.25]];
export function plates(n, spread, slip, w, h) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const i = k === n - 1 ? 3 : k; // a tinta mais forte fica reta
    const a = ((ANGLES[i] * spread + SLIP[i][0] * slip * 0.03) * Math.PI) / 180;
    const d = (slip / 100) * 0.055 * Math.min(w, h);
    out.push({ a, x: SLIP[i][0] * d, y: SLIP[i][1] * d });
  }
  return out;
}

/**
 * A grade girada de uma tinta, em linhas [a, b, c, d]: to leva do quadro pra
 * grade, from traz de volta. Repetindo, o giro entorta um fio pra largura e
 * altura darem um número inteiro de casas: é o que fecha a emenda.
 */
export function lattice(a, w, h, cs, tile) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  if (!tile) return { to: [c, s, -s, c], from: [c, -s, s, c] };
  const n = (v) => Math.round(v / cs);
  let m = [(n(w * c) * cs) / w, (n(h * s) * cs) / h, (-n(w * s) * cs) / w, (n(h * c) * cs) / h];
  let d = m[0] * m[3] - m[1] * m[2];
  if (!(Math.abs(d) > 0.2)) (m = [(Math.max(1, n(w)) * cs) / w, 0, 0, (Math.max(1, n(h)) * cs) / h]), (d = m[0] * m[3]);
  return { to: m, from: [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d] };
}

export const SEP_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSepRes;
uniform sampler2D uPre;
uniform sampler2D uPaint;
uniform sampler2D uMask;
uniform int uPaintOp;
uniform int uMaskOn;
uniform float uContrast;
uniform float uBright;
uniform int uInvert;
uniform int uLevels;
uniform int uInkN;
uniform int uInkLight;    // 1 = papel claro
uniform int uBySrc;       // 1 = separa pela cor da imagem
uniform vec3 uBg;
uniform vec3 uInk[4];
out vec4 outColor;
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
vec3 adj(vec3 c) {
  c = clamp((c - 0.5) * uContrast + 0.5 + uBright, 0.0, 1.0);
  return uInvert == 1 ? 1.0 - c : c;
}
// parecido com quê: brilho pesa mais que matiz
float dotW(vec3 a, vec3 b) { return 0.4 * dot(a, b) + 2.0 * dot(a, LUM) * dot(b, LUM); }
void main() {
  vec2 uv = gl_FragCoord.xy / uSepRes;
  vec3 src = textureLod(uPre, uv, 0.0).rgb;
  float pa = textureLod(uPaint, uv, 0.0).r;
  float ma = textureLod(uMask, uv, 0.0).r;
  int op = uPaintOp > 0 && pa > 0.5 ? uPaintOp : 0;
  float t = clamp((dot(src, LUM) - 0.5) * uContrast + 0.5 + uBright, 0.0, 1.0);
  if (uInvert == 1) t = 1.0 - t;
  vec3 c = adj(src);
  if (op == 1) { t = 1.0 - t; c = 1.0 - c; }
  vec4 a = vec4(0.0);
  float n = float(uInkN);
  if (uBySrc == 1) {
    // quanto de cada tinta, somadas, chega mais perto da cor da imagem
    vec3 rest = c - uBg;
    for (int it = 0; it < 6; it++) {
      // a mais forte primeiro: preto sai com uma tinta só, não com a soma
      for (int j = 0; j < 4; j++) {
        int k = uInkN - 1 - j;
        if (k < 0) break;
        vec3 e = uInk[k] - uBg;
        float v = clamp(a[k] + dotW(e, rest) / max(0.001, dotW(e, e)), 0.0, 1.0);
        rest -= e * (v - a[k]);
        a[k] = v;
      }
    }
  } else {
    // pelo tom: a primeira tinta pega cedo, a mais forte só no fundo
    float d = uInkLight == 1 ? 1.0 - t : t;
    for (int k = 0; k < 4; k++) {
      if (k >= uInkN) break;
      float f = float(k) / max(1.0, n);
      float s = 0.07 + f * 0.78;
      float v = smoothstep(s, s + (k == uInkN - 1 ? 0.33 : 0.42), d);
      // e sai de cena quando a seguinte toma conta, pra cor dela aparecer pura
      if (k < uInkN - 1) v *= 1.0 - (uInkLight == 1 ? 0.5 : 0.9) * smoothstep(s + 0.36, s + 0.7, d);
      a[k] = v;
    }
  }
  if (uLevels > 1) {
    float L = float(uLevels - 1);
    a = floor(a * L + 0.5) / L;
  }
  if (op == 2) a = uInkN == 2 ? a.yxzw : uInkN == 3 ? a.zxyw : uInkN == 4 ? a.wxyz : 1.0 - a;
  if (op == 3 || (uMaskOn > 0 && (ma > 0.5) != (uMaskOn == 1))) a = vec4(0.0);
  outColor = a;
}`;

export const INK_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uCell;
uniform sampler2D uSep;
uniform float uSepK;      // pixels da separação por pixel do quadro
precision mediump sampler2DArray;
uniform sampler2DArray uAtlas; // uma camada por forma
uniform sampler2D uPaint;
uniform int uWhere;       // 0 tudo, 1 só fora da pintura, 2 só dentro
uniform int uShapeN;
uniform float uFill[16];  // quanto cada forma enche a casa
uniform float uShape[4];  // a forma de cada tinta
uniform vec2 uSlip[4];    // deslocamento de cada tinta
uniform mat2 uTo[4];      // do quadro pra grade da tinta
uniform mat2 uFrom[4];    // e de volta
uniform int uTile;        // 1 = o lado direito continua no esquerdo
uniform vec3 uCross[16];  // a cor de cada cruzamento
uniform int uInkN;
uniform int uMix;
uniform int uTurn;
uniform float uSeed;
uniform int uData;        // 1 + tinta = passada de dados pro SVG
uniform vec3 uBg;
out vec4 outColor;
${grainGLSL('uCross', '(1 << uInkN)')}
float hash(vec2 p) { p = mod(p, 1009.0); return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 13.7) * 43758.5453); }
${REVEAL_GLSL}
float shapeMask(vec2 c, float k, float rq, float f) {
  if (rq == 1.0) c = vec2(-c.y, c.x);
  else if (rq == 2.0) c = -c;
  else if (rq == 3.0) c = vec2(c.y, -c.x);
  if (max(abs(c.x), abs(c.y)) > 0.5) return 0.0;
  if (uShapeN < 1) return step(length(c), 0.45);
  c = clamp(c + 0.5, 0.012, 0.988);
  float m = textureGrad(uAtlas, vec3(c, k), vec2(f, 0.0), vec2(0.0, f)).a;
  // forma maior que o desenho guardado: a borda continua dura
  return clamp((m - 0.5) * max(1.0, 0.012 / f) + 0.5, 0.0, 1.0);
}
float coreHalf(float cov) { return cov > 0.95 ? 0.5 : 0.5 * smoothstep(0.5, 0.97, cov); }
// a casa de uma chapa: forma, giro, tamanho (2 ou mais = cheia)
vec3 plateCell(int k, vec2 id, float cs, out vec2 uv, out float cov) {
  vec2 q = (id + 0.5) * cs;
  uv = (uFrom[k] * q + uRes * 0.5) / uRes;
  vec4 s = textureLod(uSep, uv, max(0.0, log2(cs * uSepK * 0.8)));
  cov = k == 0 ? s.x : k == 1 ? s.y : k == 2 ? s.z : s.w;
  vec2 key = id * cs / uCell + float(k) * 37.0;
  // repetindo, a mesma casa do outro lado tem que sortear igual
  if (uTile == 1) key = floor(fract(uv + 0.5) * uRes / uCell * 2.0 + 0.37) + float(k) * 37.0;
  float shp = uMix == 1 ? floor(hash(key + 3.0) * float(max(uShapeN, 1))) : uShape[k];
  float rot = uTurn == 1 ? floor(hash(key + 17.0) * 4.0) : 0.0;
  float full = max(0.3, uFill[int(shp)]);
  float size = cov < 0.03 ? 0.0 : cov > 0.95 ? 2.0 : min(1.5, sqrt(cov / full) * (1.0 + 0.3 * smoothstep(0.65, 0.95, cov)));
  return vec3(shp, rot, size);
}
float plate(int k, vec2 px) {
  vec2 p = uTo[k] * (px - uRes * 0.5 - uSlip[k]);
  float cs = uCell;
  vec2 uv;
  float cov;
  float grow = 1.0;
  if (uRev > 0) {
    // uma tinta entra depois da outra, como na impressão
    float late = float(k) / float(max(1, uInkN)) * 0.35;
    cs = uCell * exp2(float(uRevLv));
    float lane = floor(p.y / cs) + float(k) * 19.0;
    float g = 1.0;
    for (int i = 0; i < 6; i++) {
      vec2 id = floor(p / cs);
      vec2 q = (id + 0.5) * cs;
      vec2 u = (uFrom[k] * q + uRes * 0.5) / uRes;
      if (uRev != 3) g = revEnv(revOrder(u, id + float(k) * 7.0, lane) * 0.65 + late, revW());
      if (i >= uRevLv) break;
      float first = uRev == 4 ? 0.0 : 0.3;
      if (g < first + (1.0 - first) * float(i + 1) / float(uRevLv + 1)) break;
      cs *= 0.5;
    }
    grow = uRev == 4 ? 1.0 : revPop(g / 0.3);
  }
  vec2 id = floor(p / cs);
  vec3 C = plateCell(k, id, cs, uv, cov);
  if (uRev == 3) grow = revPop(revEnv((1.0 - cov) * 0.65 + float(k) / float(max(1, uInkN)) * 0.35, revW()));
  if (C.z * grow < 0.02) return 0.0;
  vec2 l = fract(p / cs) - 0.5;
  // um miolo quadrado enche os vãos até a casa fechar, sem degrau no fim
  float core = coreHalf(cov) * grow;
  float side = max(abs(l.x), abs(l.y));
  float solid = core <= 0.0 ? 0.0 : core >= 0.5 ? 1.0 : clamp((core - side) * cs + 0.5, 0.0, 1.0);
  if (C.z >= 2.0) return solid;
  float z = C.z * grow;
  return max(solid, shapeMask(l / z, C.x, C.y, 1.0 / (cs * z)));
}
void main() {
  vec2 px = gl_FragCoord.xy;
  if (uData > 0) {
    vec2 uv;
    float cov;
    vec3 C = plateCell(uData - 1, floor(px) - 256.0, uCell, uv, cov);
    outColor = vec4(C.x / 64.0, C.y / 4.0, C.z / 2.0, coreHalf(cov));
    return;
  }
  float pa = textureLod(uPaint, px / uRes, 0.0).r;
  if (uWhere == 1 && pa > 0.5) discard;
  if (uWhere == 2 && pa <= 0.5) discard;
  vec4 m = vec4(0.0);
  m.x = plate(0, px);
  if (uInkN > 1) m.y = plate(1, px);
  if (uInkN > 2) m.z = plate(2, px);
  if (uInkN > 3) m.w = plate(3, px);
  vec3 a0 = mix(uCross[0], uCross[1], m.x), a1 = mix(uCross[2], uCross[3], m.x);
  vec3 a2 = mix(uCross[4], uCross[5], m.x), a3 = mix(uCross[6], uCross[7], m.x);
  vec3 a4 = mix(uCross[8], uCross[9], m.x), a5 = mix(uCross[10], uCross[11], m.x);
  vec3 a6 = mix(uCross[12], uCross[13], m.x), a7 = mix(uCross[14], uCross[15], m.x);
  vec3 lo = mix(mix(a0, a1, m.y), mix(a2, a3, m.y), m.z);
  vec3 hi = mix(mix(a4, a5, m.y), mix(a6, a7, m.y), m.z);
  outColor = cut(worn(mix(lo, hi, m.w), px / uRes));
}`;
export const hexRgb = rgb;
