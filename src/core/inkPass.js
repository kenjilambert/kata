// Tinta vazando como acabamento: a mesma impressão do Studio (core/inkBleed.js) rodando
// antes dos outros efeitos, em qualquer aba. Recebe a textura da imagem pronta e
// devolve outra, já impressa.
import { PRINT, SPLIT, fill, inksOf, flatInks, labInks, alike } from './inkBleed.js';

const SIDE = 64;
// os controles que só o Studio mostra ficam no valor de sempre
const KEYS = ['dust', 'dustw', 'haze', 'hazew', 'tide', 'tidew', 'fringe', 'frh', 'gran', 'tooth', 'grime', 'noise', 'wet', 'wetd', 'wetf', 'vivid', 'drink', 'damp', 'buck', 'spread', 'rag', 'grain', 'uneven', 'round', 'soft', 'slur', 'sdir', 'hair', 'hairl', 'halo', 'reach', 'rim', 'rimw', 'center', 'ghost', 'ghostd', 'ink', 'pool', 'poolw', 'mot', 'starve', 'fib', 'spat', 'spatw', 'press', 'off', 'trans', 'screen', 'cell', 'tone', 'sang', 'shape', 'relief', 'paperw', 'lamp', 'stain', 'fleck', 'grow', 'redraw', 'seed', 'mix', 'clear'];
const BASE = { dustw: 14, hazew: 90, tidew: 220, frh: 24, gran: 20, wet: 80, wetd: 12, wetf: 70, vivid: 15, drink: 50, damp: 20, buck: 40, rag: 100, grain: 12, uneven: 60, round: 1, soft: 1.5, sdir: 90, hairl: 12, reach: 11, rimw: 2.5, center: 8, ghostd: 7, poolw: 90, fib: 40, spatw: 100, press: 22, trans: 100, tone: 66, sang: 15, shape: 1, paperw: 100, lamp: 225, stain: 30, fleck: 5, seed: 3 };
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vUv; out vec4 outC; uniform sampler2D uT; uniform vec2 uRes; uniform float uMv,uPh; uniform float uK[${KEYS.length}];
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
const int uIn=1; const float uCov[1]=float[1](.5); float icon(vec2 q,int i){ return .5; }
`;
const VERT = `#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FLAT = `#version 300 es
precision highp float; in vec2 vUv; out vec4 outC; uniform sampler2D uT; uniform vec3 uP; void main(){ vec4 c=texture(uT,vUv); outC=vec4(c.rgb+uP*(1.-c.a),1.); }`;
// fundo transparente: sai só a tinta, sem o papel por baixo
const PRINTED = HEAD + PRINT + `
void main(){ vec4 c=fx(vUv); vec4 s=textureLod(uT,vUv,0.);
  if($clear>.5){ float a=0.; vec3 d=abs(c.rgb-uInkO[0]); a=clamp(max(max(d.r/max(.05,max(uInkO[0].r,1.-uInkO[0].r)),d.g/max(.05,max(uInkO[0].g,1.-uInkO[0].g))),d.b/max(.05,max(uInkO[0].b,1.-uInkO[0].b)))*1.25-.06,0.,1.); outC=vec4(clamp(c.rgb-uInkO[0]*(1.-a),0.,a),a); }
  else outC=mix(s,c,$mix); }`;

export function createInkPass(gl) {
  const U = {};
  let dead = false;
  const at = (k) => (k === 'cell' || KEYS.includes(k) ? `uK[${KEYS.indexOf(k)}]` : /^[sha][1-8]$/.test(k) ? '100.' : '0.');
  function program(id, src) {
    if (U[id]) return U[id];
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, src]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error('tinta', gl.getProgramInfoLog(p));
      dead = true;
      return null;
    }
    const u = {};
    for (const n of ['uT', 'uRes', 'uMv', 'uPh', 'uK[0]', 'uInkS[0]', 'uInkO[0]', 'uInkL[0]', 'uInkN', 'uInkSet', 'uPlA', 'uPlB', 'uP']) u[n] = gl.getUniformLocation(p, n);
    return (U[id] = { p, u });
  }
  const made = {};
  function target(id, w, h, mips) {
    const o = (made[id] ||= { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 });
    gl.bindTexture(gl.TEXTURE_2D, o.tex);
    if (o.w !== w || o.h !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
      Object.assign(o, { w, h });
    }
    return o;
  }
  const px = new Uint8Array(SIDE * SIDE * 4);
  let seen = null;
  /** As tintas desta imagem. Animação: só troca quando a imagem muda de verdade. */
  function read(tex, w, h, count) {
    const from = (made.from ||= { fb: gl.createFramebuffer() });
    const small = target('small', SIDE, SIDE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, from.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.fb);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, SIDE, SIDE, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
    gl.readPixels(0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let gap = 0;
    if (seen) for (let i = 0; i < px.length; i += 16) gap += Math.abs(px[i] - seen.px[i]);
    if (seen && seen.count === count && gap / (px.length / 16) < 5) return seen;
    let holes = 0;
    let light = 0;
    let solid = 0;
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const i = (y * SIDE + x) * 4;
        if (!x || !y || x === SIDE - 1 || y === SIDE - 1) holes += px[i + 3] < 128;
        if (px[i + 3] > 200) ((light += 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]), solid++);
      }
    const clear = holes > SIDE * 2;
    const under = clear ? (light / Math.max(1, solid) > 190 ? 10 : 255) : 0;
    const flat = px.slice();
    if (clear) for (let i = 0; i < flat.length; i += 4) for (let k = 0; k < 3; k++) flat[i + k] = Math.min(255, flat[i + k] + under * (1 - flat[i + 3] / 255));
    let inks = inksOf(flat, SIDE, count, 0);
    // desenho liso ocupa a folha toda: a cor do fundo dele é o papel, e as tintas ficam na mesma ordem
    if (seen && seen.count === count && seen.inks.length === inks.length && inks.every((c, i) => alike(c, seen.inks[i]))) inks = seen.inks;
    return (seen = { px: px.slice(), count, clear, under: under / 255, inks });
  }
  return function ink(tex, w, h, o, phase, moving) {
    if (dead) return tex;
    const got = read(tex, w, h, o.count);
    const v = { ...BASE, ...o, clear: +got.clear };
    const K = Float32Array.from(KEYS, (k) => v[k] ?? 0);
    const unit = (i, t) => (gl.activeTexture(gl.TEXTURE0 + i), gl.bindTexture(gl.TEXTURE_2D, t));
    const was = gl.getParameter(gl.ACTIVE_TEXTURE);
    const draw = (pr, to) => (gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb), gl.viewport(0, 0, to.w, to.h), gl.drawArrays(gl.TRIANGLES, 0, 3));
    unit(12, null);
    let src = tex;
    if (got.clear) {
      const pr = program('flat', FLAT);
      if (!pr) return tex;
      const to = target('flat', w, h);
      unit(12, tex);
      gl.useProgram(pr.p);
      gl.uniform1i(pr.u.uT, 12);
      gl.uniform3f(pr.u.uP, got.under, got.under, got.under);
      draw(pr, to);
      src = to.tex;
    }
    const give = ({ p, u }) => {
      gl.useProgram(p);
      gl.uniform1i(u.uT, 12);
      gl.uniform2f(u.uRes, w, h);
      gl.uniform1fv(u['uK[0]'], K);
      gl.uniform1f(u.uMv, moving ? 1 : 0);
      gl.uniform1f(u.uPh, (((phase % 1) + 1) % 1) * Math.PI * 2);
      gl.uniform3fv(u['uInkS[0]'], flatInks(got.inks));
      gl.uniform3fv(u['uInkO[0]'], flatInks(got.inks));
      gl.uniform3fv(u['uInkL[0]'], labInks(got.inks));
      gl.uniform1i(u.uInkN, got.inks.length - 1);
    };
    const split = program('split', fill(HEAD + SPLIT, at));
    const print = program('print', fill(PRINTED, at));
    let out = tex;
    if (split && print) {
      const plates = [];
      for (let k = 0; k < (got.inks.length > 5 ? 2 : 1); k++) {
        unit(13, null);
        const to = target('plate' + k, w, h, true);
        unit(12, src);
        give(split);
        gl.uniform1i(split.u.uInkSet, k);
        draw(split, to);
        unit(13 + k, to.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        plates.push(to);
      }
      unit(11, null);
      const to = target('print', w, h, true);
      unit(12, src);
      unit(13, plates[0].tex);
      unit(14, (plates[1] || plates[0]).tex);
      give(print);
      gl.uniform1i(print.u.uPlA, 13);
      gl.uniform1i(print.u.uPlB, 14);
      draw(print, to);
      out = to.tex;
    }
    for (const i of [11, 12, 13, 14]) unit(i, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(was);
    return out;
  };
}
