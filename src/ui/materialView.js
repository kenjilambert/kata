// A prévia do material: uma bola, um cubo ou uma parede, com luz de verdade.
// Um triângulo só, tudo calculado no ponto; desenha só quando algo muda.
const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; out vec4 O;
uniform vec2 uR,uL,uT; uniform float uA,uN; uniform int uF,uS;
uniform sampler2D tC,tN,tM,tH;
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
// estúdio: duas janelas de luz e um chão escuro, pro metal ter o que refletir
vec3 room(vec3 d,float r){ float k=.04+r*.6; float up=smoothstep(-.5-k,.6+k,d.y); vec3 c=mix(vec3(.03),vec3(.42,.43,.4),up); float a=smoothstep(.12+k,-k,abs(d.x-.55)-.16)*smoothstep(.1+k,-k,abs(d.y-.35)-.5); float b=smoothstep(.1+k,-k,abs(d.x+.75)-.07)*smoothstep(.1+k,-k,abs(d.y-.1)-.7); return c+(a*2.4+b*1.3)*mix(1.,.35,r); }
vec3 shade(vec2 uv,vec3 n,vec3 t,vec3 b,vec3 v,vec2 gx,vec2 gy){
  vec3 c=lin(textureGrad(tC,uv,gx,gy).rgb), m=textureGrad(tM,uv,gx,gy).rgb, q=textureGrad(tN,uv,gx,gy).rgb*2.-1.;
  vec3 N=normalize(t*q.x+b*q.y+n*q.z); float r=max(.05,m.g), a=r*r, M=m.b;
  vec3 l=normalize(vec3(uL*1.7,1.05)), h=normalize(l+v); float nl=max(dot(N,l),0.), nv=max(dot(N,v),.02), nh=max(dot(N,h),0.), vh=max(dot(v,h),0.);
  vec3 F0=mix(vec3(.04),c,M), F=F0+(1.-F0)*pow(1.-vh,5.); float d=nh*nh*(a*a-1.)+1., D=a*a/(3.1416*d*d), k=(r+1.)*(r+1.)/8., G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
  vec3 o=(c*(1.-M)*(1.-F)/3.1416+F*D*G)*nl*3.4*step(-.2,dot(n,l));
  vec3 E=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);
  o+=(c*(1.-M)*room(N,1.)*.75+E*room(reflect(-v,N),r))*m.r; return o; }
mat3 turn(vec2 a){ float c=cos(a.x),s=sin(a.x),d=cos(a.y),e=sin(a.y); return mat3(1,0,0,0,d,e,0,-e,d)*mat3(c,0,-s,0,1,0,s,0,c); }
void main(){
  vec2 p=(gl_FragCoord.xy*2.-uR)/min(uR.x,uR.y); vec3 bg=vec3(.039), col=bg; float cov=0.; vec2 one=vec2(uN)/vec2(min(uA,1.),min(1./uA,1.));
  if(uS>0){ vec2 q=p/.9*vec2(max(1.,1./uA),max(1.,uA)); vec2 uv=(q*vec2(.5,-.5)+.5); vec2 e=fwidth(uv); cov=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.); vec4 m=texture(tM,uv);
    col=uS==1?texture(tC,uv).rgb:uS==2?texture(tN,uv).rgb:uS==3?texture(tH,uv).rrr:uS==4?m.ggg:uS==5?m.bbb:m.rrr; O=vec4(mix(bg,col,cov),1.); return; }
  vec3 v=vec3(0,0,1);
  if(uF==0){ float R=.88, r2=dot(p,p)/(R*R); cov=smoothstep(1.,1.-6./min(uR.x,uR.y),sqrt(r2)); if(r2<1.){ vec3 n=vec3(p/R,sqrt(1.-r2)); mat3 W=turn(uT); vec3 o=n*W;
      float lon=atan(o.x,o.z+1e-6), lat=asin(clamp(o.y,-1.,1.)); float nx=max(1.,floor(2.*uN/uA+.5)); vec2 uv=vec2(lon/6.2831853*nx+.5,.5-lat/3.1415927*uN);
      vec2 gx=dFdx(uv), gy=dFdy(uv); if(abs(gx.x)>nx*.4) gx.x-=sign(gx.x)*nx; if(abs(gy.x)>nx*.4) gy.x-=sign(gy.x)*nx;
      vec3 t=W*normalize(vec3(cos(lon),0.,-sin(lon))); vec3 b=cross(n,t); col=shade(uv,n,t,b,v,gx,gy); } }
  else if(uF==1){ mat3 W=turn(uT*vec2(1.,1.)+vec2(.35,.36)); float zc=5.2; vec3 ro=vec3(0,0,zc)*W, rd=normalize(vec3(p*.27,-1.))*W; vec3 iv=1./rd, a=(-.78-ro)*iv, c=(.78-ro)*iv, lo=min(a,c), hi=max(a,c); float t0=max(max(lo.x,lo.y),lo.z), t1=min(min(hi.x,hi.y),hi.z);
      cov=smoothstep(0.,.02,t1-t0); if(t1>t0){ vec3 q=(ro+rd*t0)/.78, s=step(vec3(t0-1e-4),lo)*-sign(rd), n, t, b; vec2 f; if(abs(s.x)>.5){ n=vec3(s.x,0,0); t=vec3(0,0,-s.x); b=vec3(0,1,0); f=vec2(dot(q,t),q.y); } else if(abs(s.y)>.5){ n=vec3(0,s.y,0); t=vec3(1,0,0); b=vec3(0,0,-s.y); f=vec2(q.x,dot(q,b)); } else { n=vec3(0,0,s.z); t=vec3(s.z,0,0); b=vec3(0,1,0); f=vec2(dot(q,t),q.y); }
        vec2 uv=(f*vec2(.5,-.5)+.5)*one*.5*2.; float g=uN*1.7/min(uR.x,uR.y); col=shade(uv,W*n,W*t,W*b,normalize(-(W*rd)),vec2(g,0),vec2(0,g)); } }
  else { vec2 uv=(p*vec2(.5,-.5)*.5+.5)*one; cov=1.; vec2 gx=dFdx(uv),gy=dFdy(uv); col=shade(uv,v,vec3(1,0,0),vec3(0,1,0),normalize(vec3(-p*.25,1.)),gx,gy); }
  col=col/(col*.35+.8); col=pow(max(col,0.),vec3(1./2.2)); O=vec4(mix(bg,col,cov),1.); }`;

/** null quando não há placa de vídeo. */
export function materialView(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error('Material:', gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(p);
  const u = (n) => gl.getUniformLocation(p, n);
  const U = Object.fromEntries(['uR', 'uL', 'uT', 'uA', 'uN', 'uF', 'uS'].map((n) => [n, u(n)]));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = ['tC', 'tN', 'tM', 'tH'].map((n, i) => {
    gl.uniform1i(u(n), i);
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  });
  let ready = false;
  let ask = 0;
  const S = { form: 'ball', see: 'all', repeat: 1, a: 1, light: [-0.45, 0.6], turn: [0.35, 0.12] };
  const draw = () => {
    ask = 0;
    if (!ready || gl.isContextLost()) return;
    const k = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(canvas.clientWidth * k), Math.round(canvas.clientHeight * k)];
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uR, w, h);
    gl.uniform2f(U.uL, ...S.light);
    gl.uniform2f(U.uT, ...S.turn);
    gl.uniform1f(U.uA, S.a);
    gl.uniform1f(U.uN, S.repeat);
    gl.uniform1i(U.uF, ['ball', 'cube', 'wall'].indexOf(S.form));
    gl.uniform1i(U.uS, ['all', 'color', 'normal', 'height', 'rough', 'metal', 'ao'].indexOf(S.see));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const paint = () => (ask ||= requestAnimationFrame(draw));
  const seen = new ResizeObserver(paint);
  seen.observe(canvas);
  let held = null;
  canvas.addEventListener('pointerdown', (e) => ((held = [e.clientX, e.clientY]), canvas.setPointerCapture(e.pointerId)));
  canvas.addEventListener('pointerup', () => (held = null));
  canvas.addEventListener('pointercancel', () => (held = null));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (held) {
      S.turn[0] += (e.clientX - held[0]) * 0.008;
      S.turn[1] = Math.max(-1.3, Math.min(1.3, S.turn[1] + (e.clientY - held[1]) * 0.008));
      held = [e.clientX, e.clientY];
    }
    if (!held || e.pointerType !== 'mouse') S.light = [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
    paint();
  });
  return {
    maps(img, m) {
      S.a = img.w / img.h;
      const g = new Uint8Array(m.height.length);
      for (let i = 0; i < g.length; i++) g[i] = m.height[i] * 255;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      [img.data, m.normal, m.orm, g].forEach((d, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex[i]);
        const one = i === 3;
        gl.texImage2D(gl.TEXTURE_2D, 0, one ? gl.R8 : gl.RGBA8, img.w, img.h, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, one ? d : new Uint8Array(d.buffer, d.byteOffset, d.length));
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      ready = true;
      paint();
    },
    look(o) {
      Object.assign(S, o);
      paint();
    },
    destroy() {
      cancelAnimationFrame(ask);
      seen.disconnect();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
