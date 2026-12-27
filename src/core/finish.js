// Acabamento: passa por cima do desenho pronto, igual em Textura, Fontes e
// Ilusão. Vale na tela, no PNG, no GIF e no vídeo. Tudo zero = nada muda.
// [chave, pt, en, mín, máx, unidade, faixa da Sorte]
export const FINISH = [
  ['fZoom', 'Aproxima tudo', 'Zooms everything', -80, 400, '%'],
  ['fTurn', 'Gira tudo', 'Turns everything', -180, 180, '°'],
  ['fFold', 'Dobra em espelho', 'Folds in mirrors', 0, 24, '', [3, 8]],
  ['fFrom', 'Por onde dobra', 'Where it folds', -180, 180, '°'],
  ['fWave', 'Ondula tudo', 'Ripples everything', 0, 1000, '%', [30, 160]],
  ['fShake', 'Treme as linhas', 'Shakes the lines', 0, 1000, '%', [20, 140]],
  ['fPix', 'Quadradinhos', 'Little squares', 0, 60, '', [3, 9]],
  ['fSplit', 'Separa as cores', 'Splits the colors', 0, 1000, '%', [40, 220]],
  ['fBlur', 'Desfoca a beirada', 'Blurs the edges', 0, 200, '%', [20, 80]],
  ['fGlow', 'Brilho em volta', 'Glow around', 0, 400, '%', [20, 70]],
  ['fGrain', 'Grão', 'Grain', 0, 300, '%', [15, 70]],
  ['fEdge', 'Cantos escuros', 'Dark corners', 0, 200, '%', [20, 80]],
  ['fLite', 'Brilho final', 'Final brightness', -100, 100, '%'],
  ['fCon', 'Contraste final', 'Final contrast', -80, 200, '%'],
  ['fSat', 'Cor final', 'Final color', -100, 300, '%'],
  ['fHue', 'Matiz final', 'Final hue', -180, 180, '°'],
];
// o acabamento em movimento: tudo que está ligado sobe e desce junto
export const FINISH_LIVE = [
  ['fPulse', 'Vai e volta', 'Comes and goes', 0, 100, '%'],
  ['fTimes', 'Quantas vezes', 'How many times', 1, 24, ''],
  ['fKick', 'Em pancadas', 'In beats', 0, 100, '%'],
  ['fHear', 'Bate com a música', 'Hits with the music', 0, 100, '%'],
];
export const FINISH_ZERO = { ...Object.fromEntries([...FINISH, ...FINISH_LIVE].map(([k]) => [k, 0])), fTimes: 1 };
export const FINISH_RANGES = Object.fromEntries([...FINISH, ...FINISH_LIVE].map(([k, , , min, max]) => [k, [min, max, 1]]));
// quanto do acabamento aparece agora (0 a 1, e um pouco mais numa pancada forte
// da música). phase conta voltas inteiras: o loop emenda. hear: 0..1 ou nada
export function finishPulse(o, phase, hear = null) {
  let g = 1;
  if (o.fPulse > 0) {
    const n = Math.max(1, Math.round(o.fTimes || 1));
    const f = (((phase * n) % 1) + 1) % 1;
    const smooth = 0.5 - 0.5 * Math.cos(f * Math.PI * 2);
    const beat = Math.min(1, f / 0.04) * Math.exp(-5 * f);
    const k = (o.fKick || 0) / 100;
    g = 1 - (o.fPulse / 100) * (1 - (smooth + (beat - smooth) * k));
  }
  if (o.fHear > 0 && hear != null) g *= 1 + (o.fHear / 100) * (Math.min(1.3, hear) - 1);
  return g;
}
// só existem com o vizinho ligado
export const FINISH_NEEDS = { fFrom: 'fFold', fTimes: 'fPulse', fKick: 'fPulse' };
export const finishOn = (o) => !!o && FINISH.some(([k]) => o[k] && (!FINISH_NEEDS[k] || o[FINISH_NEEDS[k]]));
// desenhando com o dedo, a imagem não sai do lugar: o traço cai onde se toca
const PLACE = ['fZoom', 'fTurn', 'fFold', 'fWave', 'fShake', 'fPix'];

// a Sorte põe um ou dois de vez em quando, sempre com a peça ainda legível
export function rollFinish(S, chance = 0.3, rnd = Math.random) {
  Object.assign(S, FINISH_ZERO);
  if (rnd() > chance) return;
  const pool = FINISH.filter((f) => f[6]);
  for (let n = rnd() < 0.35 ? 2 : 1; n > 0; n--) {
    const [k, , , , , , [lo, hi]] = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    S[k] = Math.round(lo + rnd() * (hi - lo));
  }
  // às vezes respira junto com a arte
  if (rnd() < 0.35) Object.assign(S, { fPulse: Math.round(40 + rnd() * 60), fTimes: 1 + Math.floor(rnd() * 4), fKick: rnd() < 0.4 ? 100 : 0 });
}

// onde, no desenho de antes, está o ponto que se vê (0..1, y pra cima): a
// lente do mouse cai embaixo do mouse mesmo com tudo girado ou dobrado
export function finishPoint(o, x, y, ratio = 1) {
  if (!o.fZoom && !o.fTurn && !o.fFold) return [x, y];
  const [w, h] = ratio >= 1 ? [1, 1 / ratio] : [ratio, 1];
  let px = (x - 0.5) * w;
  let py = (y - 0.5) * h;
  const a = ((o.fTurn || 0) * Math.PI) / 180;
  const z = 1 + (o.fZoom || 0) / 100;
  [px, py] = [(px * Math.cos(a) - py * Math.sin(a)) / z, (px * Math.sin(a) + py * Math.cos(a)) / z];
  if (o.fFold > 0) {
    const k = Math.PI / o.fFold;
    const m = (((Math.atan2(py, px) + k) % (2 * k)) + 2 * k) % (2 * k);
    const t = Math.abs(m - k) + 0.6 + ((o.fFrom || 0) * Math.PI) / 180;
    const l = Math.hypot(px, py);
    [px, py] = [l * Math.cos(t), l * Math.sin(t)];
  }
  const back = (v) => 1 - Math.abs((((v % 2) + 2) % 2) - 1);
  return [back(px / w + 0.5), back(py / h + 0.5)];
}

const VERT = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); v=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v; out vec4 o; uniform sampler2D T; uniform vec2 R; uniform float F[${FINISH.length}]; uniform float ph,mv;
${FINISH.map(([k], i) => `#define ${k} F[${i}]`).join('\n')}
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec4 S1(vec2 u,float l){ return textureLod(T,1.-abs(mod(u,2.)-1.),l); }
// quatro toques giram em volta do ponto: o desfoque sai liso, sem quadrados
vec4 S(vec2 u,float l){ if(l<=.01) return S1(u,0.); vec2 e=exp2(l)*.6/R; return (S1(u+e*vec2(.4,1.),l)+S1(u+e*vec2(-1.,.4),l)+S1(u+e*vec2(-.4,-1.),l)+S1(u+e*vec2(1.,-.4),l))*.25; }
void main(){ float M=max(R.x,R.y), U=M/1000.; vec2 u=v, p=(v-.5)*R/M; float beat=mv>0.?floor(ph/6.2831853*12.):0.;
  if(fPix>0.){ float B=max(1.,(fPix+1.)*U*1.4); p=(floor(p*M/B)+.5)*B/M; }
  p=rot(radians(fTurn))*p/(1.+fZoom*.01);
  if(fFold>0.){ float w=3.14159265/max(1.,fFold), a=atan(p.y,p.x)+mv*sin(ph)*.12; a=abs(mod(a+w,2.*w)-w); a+=.6+radians(fFrom); p=length(p)*vec2(cos(a),sin(a)); }
  p+=vec2(sin(p.y*19.+ph*mv),cos(p.x*15.+ph*mv))*fWave*.0003;
  p.x+=(hash(vec2(floor(v.y*R.y/(U*7.)),beat))-.5)*fShake*.0009;
  u=p*M/R+.5; vec2 q=v-.5; float d=length(q*vec2(R.x/R.y,1.)/max(1.,R.x/R.y))*1.42, l=log2(1.+(exp2(fBlur*.042*smoothstep(.25,1.,d))-1.)*U), gl=log2(max(U,.25));
  vec4 c; if(fSplit>0.){ vec2 s=q*fSplit*.00028+vec2(fSplit*.00001,0.); vec4 a=S(u+s,l), b=S(u-s,l), g=S(u,l); c=vec4(a.r,g.g,b.b,max(g.a,max(a.a,b.a))); } else c=S(u,l);
  if(fGlow>0.){ vec4 g=(S(u,2.+gl)+S(u,3.5+gl)*1.2+S(u,5.+gl)*1.4+S(u,6.5+gl)*1.2)/4.8; vec4 k=g*g*fGlow*.018; c=1.-(1.-c)*(1.-clamp(k,0.,1.)); }
  // cores sem a transparência misturada, senão o contraste comeria a beirada
  float A=c.a; vec3 x=A>.001?c.rgb/A:c.rgb;
  if(fHue!=0.){ float a=radians(fHue),s=sin(a),k=cos(a); vec3 w=vec3(.57735); x=x*k+cross(w,x)*s+w*dot(w,x)*(1.-k); }
  if(fSat!=0.) x=mix(vec3(dot(x,vec3(.299,.587,.114))),x,1.+fSat*.01);
  x=(x-.5)*(1.+fCon*.01)+.5+fLite*.0065;
  if(fGrain>0.) x+=(hash(floor(v*R/max(1.,U*1.1))+beat*13.)-.5)*fGrain*.0045;
  x*=1.-min(1.,fEdge*.01*smoothstep(.35,1.15,d));
  o=vec4(clamp(x,0.,1.)*A,A); }`;

export function createFinish(gl) {
  let P = null;
  let tex = null;
  let failed = false;
  const make = () => {
    P = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(P, s);
    }
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.error('acabamento', gl.getProgramInfoLog(P));
      failed = true;
      return;
    }
    P.u = Object.fromEntries(['T', 'R', 'F', 'ph', 'mv'].map((n) => [n, gl.getUniformLocation(P, n)]));
    tex = gl.createTexture();
  };
  // from: de onde vem a imagem (um canvas), ou nada = o que acabou de ser desenhado aqui
  return function apply(opts, phase = 0, moving = false, from = null, hear = null) {
    if (failed || !finishOn(opts)) return false;
    const live = moving ? finishPulse(opts, phase, hear) : 1;
    // foldAt: de que lado sai a fatia que se dobra (onde há desenho)
    const val = (k) => (k === 'fFrom' ? (opts.fFrom || 0) + (opts.foldAt || 0) : (opts[k] || 0) * (k === 'fFold' ? 1 : live));
    if (!P) make();
    if (failed) return false;
    const c = gl.canvas;
    const held = opts.paintOn || opts.editLetters || opts.handOn || opts.push;
    const was = gl.getParameter(gl.CURRENT_PROGRAM);
    gl.activeTexture(gl.TEXTURE0 + 15);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (from) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, c.width, c.height, 0);
    }
    const soft = opts.fBlur > 0 || opts.fGlow > 0;
    if (soft) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, soft ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.useProgram(P);
    gl.viewport(0, 0, c.width, c.height);
    gl.uniform1i(P.u.T, 15);
    gl.uniform2f(P.u.R, c.width, c.height);
    gl.uniform1fv(P.u.F, FINISH.map(([k]) => (held && PLACE.includes(k) ? 0 : val(k))));
    gl.uniform1f(P.u.ph, (((phase % 1) + 1) % 1) * Math.PI * 2);
    gl.uniform1f(P.u.mv, moving ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0);
    if (was) gl.useProgram(was);
    return true;
  };
}

// pra quem desenha em 2D: a placa trata a imagem num canvas à parte e devolve
const newCanvas = (w, h) => (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
export function createFinish2D() {
  let cv = null;
  let apply = null;
  let lost = false;
  return {
    run(target, opts, phase, moving, hear) {
      if (lost || !finishOn(opts)) return;
      if (!cv) {
        cv = newCanvas(target.width, target.height);
        const gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
        if (!gl) return void (lost = true);
        cv.addEventListener('webglcontextlost', () => (lost = true));
        apply = createFinish(gl);
      }
      if (cv.width !== target.width) cv.width = target.width;
      if (cv.height !== target.height) cv.height = target.height;
      if (!apply(opts, phase, moving, target, hear)) return;
      const g = target.getContext('2d');
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'copy';
      g.drawImage(cv, 0, 0);
      g.restore();
    },
    dispose() {
      cv?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      cv = apply = null;
      lost = true;
    },
  };
}

// pra quem pinta por cima do quadro anterior (rastro): com o acabamento ligado,
// o desenho cru fica num canvas escondido e a tela recebe a cópia tratada
export function createFinishLayer(ctx) {
  const finish = createFinish2D();
  const canvas = ctx.canvas;
  let raw = null;
  let on = false;
  let last = [0, false];
  const copy = (to, from) => {
    to.save();
    to.setTransform(1, 0, 0, 1, 0, 0);
    to.globalAlpha = 1;
    to.globalCompositeOperation = 'copy';
    to.drawImage(from, 0, 0);
    to.restore();
  };
  return {
    // onde pintar este quadro
    begin(opts) {
      const now = finishOn(opts);
      if (now) {
        const fresh = !raw || raw.canvas.width !== canvas.width || raw.canvas.height !== canvas.height;
        if (fresh) raw = newCanvas(canvas.width, canvas.height).getContext('2d');
        if (fresh || !on) copy(raw, canvas);
      } else if (on && raw && raw.canvas.width === canvas.width && raw.canvas.height === canvas.height) copy(ctx, raw.canvas);
      on = now;
      if (!on) raw = null;
      return on ? raw : ctx;
    },
    end(opts, phase, moving, hear) {
      last = [phase, moving, hear];
      if (!on) return;
      copy(ctx, raw.canvas);
      finish.run(canvas, opts, phase, moving, hear);
    },
    // a imagem parada, noutro tamanho, igual à da tela
    still: (target, opts) => finish.run(target, opts, ...last),
    dispose() {
      finish.dispose();
      raw = null;
    },
  };
}
