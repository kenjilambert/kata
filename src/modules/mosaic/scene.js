import { weldText } from '../../core/vector.js';
// A estampa no tamanho de verdade: tecido, papel de embrulho e parede.
// Nada de foto pronta com a arte colada: a cena inteira é medida em centímetros
// e a luz é calculada ponto a ponto (sombra, dobra e cor que rebate). A imagem
// começa granulada e vai limpando sozinha.
export const SCENES = ['cloth', 'gift', 'wall'];
const SAMPLES = 220; // passadas até parar
const SHADER = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uTile, uPrev; uniform vec2 uSize, uTex, uRes; uniform int uScene, uFrame; uniform vec3 uInk[4];
out vec4 o;
uint sd; float rnd(){ sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u; w=(w>>22u)^w; return float(w)*2.3283064e-10; }
mat2 R(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }
const float PI=3.14159265;
struct Hit { float t; vec3 n; vec3 c; float coat; };
float px; // um pixel, em cm por cm de distância
vec3 tile(vec2 cm,float t,float cs){ vec2 e=uTex/uSize; float l=log2(max(1e-4,t*px*max(e.x,e.y)/sqrt(max(.08,cs))))-.6; vec3 c=textureLod(uTile,cm/uSize,max(0.,l)).rgb; return c; }

// ---- tecido: dobras que correm na diagonal e se juntam ----
const vec2 FD=vec2(.80,.60);
float fold(vec2 p,out float s){ float u=dot(p,FD), v=dot(p,vec2(-FD.y,FD.x)); float a=.55+.75*ns(p*.021+3.), w=u+11.*(ns(p*.017)-.5)+v*.10; float w2=u*.92-v*.16+6.*ns(p*.03+9.);
  float h=a*4.6*sin(w*.205)+(1.5-a*.6)*1.5*sin(w2*.43+1.7)+.35*sin(w*.95+ns(p*.05)*5.)*ns(p*.04+20.); s=a*1.5*sin(w*.41); return h; }
float cloth(vec3 p){ float s; return p.y-fold(p.xz,s); }
float march(vec3 ro,vec3 rd,int n){ const float H=8.5; float t=0.; if(ro.y>H){ if(rd.y>=0.) return -1.; t=(H-ro.y)/rd.y; } float dt=(rd.y<-.05?2.*H/-rd.y:46.)/float(n); t+=dt*rnd()*.5+.02; float was=t;
  for(int i=0;i<n;i++){ vec3 p=ro+rd*t; if(p.y>H+.1&&rd.y>0.) return -1.; if(cloth(p)<0.){ float a=was,b=t; for(int k=0;k<6;k++){ float m=(a+b)*.5; if(cloth(ro+rd*m)<0.) b=m; else a=m; } return a; } was=t; t+=dt; } return -1.; }

// ---- sólidos ----
void box(vec3 ro,vec3 rd,vec3 c,vec3 b,mat2 r,inout Hit h,int id,inout int got,inout vec3 lp,inout vec3 ln){ vec3 o=ro-c, d=rd; o.xz=r*o.xz; d.xz=r*d.xz; vec3 m=1./(d+1e-9), n=m*o, k=abs(m)*b, a=-n-k, z=-n+k; float A=max(max(a.x,a.y),a.z), B=min(min(z.x,z.y),z.z); if(A>B||A<1e-3||A>h.t) return; h.t=A; ln=-sign(d)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz); lp=o+d*A; vec3 w=ln; w.xz=w.xz*r; h.n=w; got=id; }
void ball(vec3 ro,vec3 rd,vec3 c,float r,inout Hit h,int id,inout int got){ vec3 q=ro-c; float b=dot(q,rd), e=b*b-dot(q,q)+r*r; if(e<0.) return; float t=-b-sqrt(e); if(t<1e-3||t>h.t) return; h.t=t; h.n=(q+rd*t)/r; got=id; }
// cilindro de a até a+x*L, com tampa
void tube(vec3 ro,vec3 rd,vec3 a,vec3 x,float L,float r,inout Hit h,int id,inout int got,inout vec3 lp){ vec3 q=ro-a; float dx=dot(rd,x), qx=dot(q,x); vec3 d=rd-x*dx, p=q-x*qx; float A=dot(d,d), B=dot(d,p), C=dot(p,p)-r*r, e=B*B-A*C; if(e<0.) return; float t=(-B-sqrt(e))/A, u=qx+dx*t; if(t>1e-3&&u>0.&&u<L){ if(t<h.t){ h.t=t; h.n=normalize(p+d*t); got=id; lp=vec3(u,0.,0.); } return; }
  float g=dx>0.?0.:L; t=(g-qx)/dx; vec3 w=p+d*t; if(t>1e-3&&t<h.t&&dot(w,w)<r*r){ h.t=t; h.n=dx>0.?-x:x; got=id+50; lp=vec3(length(w),g,atan(w.y,w.z+1e-6)); } }

Hit scene(vec3 ro,vec3 rd,bool fine){ Hit h=Hit(1e5,vec3(0),vec3(0),0.); int g=-1; vec3 lp=vec3(0), ln=vec3(0);
  if(uScene==0){ float t=march(ro,rd,fine?90:26); if(t<0.) return h; h.t=t; vec3 p=ro+rd*t; float s,e=.09; float a=fold(p.xz,s), b=fold(p.xz+vec2(e,0),s), c=fold(p.xz+vec2(0,e),s); fold(p.xz,s); h.n=normalize(vec3(a-b,e,a-c)); if(!fine){ h.c=tile(p.xz*1.12,60.,1.); return h; }
    vec2 q=p.xz*1.12+FD*s; h.c=tile(q,t,abs(dot(rd,h.n))); float th=.5+.5*sin(q.x*44.)*sin(q.y*44.); h.c*=.93+.07*th; h.c+=.012*th; h.n=normalize(h.n+.10*vec3(cos(q.x*44.)*.6,0.,cos(q.y*44.)*.6)*(hs(floor(q*7.))*.5+.5)); return h; }
  if(uScene==1){ if(rd.y<0.){ float t=-ro.y/rd.y; if(t>1e-3){ h.t=t; h.n=vec3(0,1,0); g=0; } }
    mat2 A=R(.50), B=R(.86); vec3 a=vec3(17.,6.5,12.), b=vec3(8.,4.2,8.);
    box(ro,rd,vec3(0,6.5,0),a,A,h,1,g,lp,ln); vec3 r1=vec3(1.7,a.y+.06,a.z+.06); box(ro,rd,vec3(0,6.5,0)+vec3(0,0,0),r1,A,h,2,g,lp,ln);
    vec3 cb=vec3(-1.5,13.+b.y+.06,-1.); box(ro,rd,cb,b,B,h,3,g,lp,ln); box(ro,rd,cb,vec3(1.3,b.y+.05,b.z+.05),B,h,4,g,lp,ln); box(ro,rd,cb,vec3(b.x+.05,b.y+.05,1.3),B,h,4,g,lp,ln);
    tube(ro,rd,vec3(-19.,0.,-15.),vec3(0,1,0),31.,3.3,h,5,g,lp); tube(ro,rd,vec3(-11.6,0.,-19.5),vec3(0,1,0),23.5,2.7,h,8,g,lp); ball(ro,rd,vec3(22.,3.6,15.),3.6,h,6,g);
    if(g<0) return h; vec3 p=ro+rd*h.t; float cs=abs(dot(rd,h.n));
    if(g==0) h.c=uInk[0]; else if(g==2) { h.c=uInk[3]; h.coat=.5; } else if(g==3){ h.c=uInk[1]; h.coat=.35; } else if(g==4){ h.c=uInk[3]; h.coat=.5; } else if(g==8){ h.c=uInk[1]; h.coat=.55; } else if(g==6){ h.c=uInk[3]; h.coat=1.; }
    else if(g==5){ float an=atan(p.x+19.,p.z+15.); h.c=tile(vec2(an*3.3,-lp.x),h.t,cs); h.coat=.55; }
    else if(g==55||g==58){ float w=fract(lp.x*3.4+lp.z/6.2832); h.c=lp.x<1.5?vec3(.02):vec3(.82)*(.35+.65*smoothstep(0.,.22,w)); }
    else { h.coat=.55; vec2 q; vec3 e=a-abs(lp); vec3 bev=vec3(0);
      if(abs(ln.y)>.5) q=vec2(lp.x,-lp.z); else if(abs(ln.z)>.5) q=vec2(lp.x,ln.z>0.?-(a.z+a.y-lp.y):a.z+a.y-lp.y);
      else { // a ponta: duas abas de lado, uma de cima e a de baixo por cima de tudo
        float z=lp.z, y=lp.y, dz=a.z-abs(z), dt=a.y-y, db=a.y+y; float low=smoothstep(0.,.05,min(dz,14.)-db+.2), top=step(dt,dz); q=vec2(ln.x*(a.x+a.y-y),-z);
        if(db<dz&&db<7.6){ q=vec2(ln.x*(a.x+a.y+y),-z); bev+=vec3(0.,.10,0.); if(dz-db<.35||7.6-db<.25) bev+=vec3(0.,.5,-sign(z)*.4); }
        else if(top<.5){ q=vec2(ln.x*(a.x+dz),-(sign(z)*a.y+y)); bev+=vec3(0.,0.,sign(z)*.12); } if(abs(dz-dt)<.12&&db>7.6) h.coat=0., bev+=vec3(0.,-.5,-sign(z)*.5); }
      h.c=tile(q,h.t,cs); float rr=.45; if(abs(ln.x)<.5) bev.x+=sign(lp.x)*smoothstep(rr,0.,e.x)*.8; if(abs(ln.y)<.5) bev.y+=sign(lp.y)*smoothstep(rr,0.,e.y)*.8; if(abs(ln.z)<.5) bev.z+=sign(lp.z)*smoothstep(rr,0.,e.z)*.8;
      bev+=(vec3(ns(q*.35),ns(q*.35+7.),ns(q*.35+13.))-.5)*.05; bev.xz=bev.xz*A; h.n=normalize(h.n+bev); }
    return h; }
  // parede
  if(rd.y<0.){ float t=-ro.y/rd.y; if(t>1e-3){ h.t=t; h.n=vec3(0,1,0); g=0; } } if(rd.z<0.){ float t=-ro.z/rd.z; if(t>1e-3&&t<h.t){ h.t=t; h.n=vec3(0,0,1); g=1; } }
  mat2 I=mat2(1); box(ro,rd,vec3(0,4.5,.8),vec3(900,4.5,.8),I,h,2,g,lp,ln); vec3 c=vec3(38,46,24); box(ro,rd,c,vec3(82,15,20),I,h,3,g,lp,ln);
  for(int i=0;i<4;i++) tube(ro,rd,vec3(c.x+(i<2?-70.:70.),0.,c.z+((i&1)==0?-13.:13.)),vec3(0,1,0),31.,2.,h,4,g,lp);
  ball(ro,rd,vec3(84,61.+15.,24),15.,h,5,g); tube(ro,rd,vec3(-14,61,26),vec3(0,1,0),36.,8.5,h,6,g,lp); tube(ro,rd,vec3(14,61,20),vec3(0,1,0),17.,10.,h,7,g,lp);
  if(g<0) return h; vec3 p=ro+rd*h.t; if(g==1) h.c=tile(vec2(p.x,-p.y),h.t,abs(rd.z)); else if(g==0){ h.c=uInk[0]; h.coat=.35; } else if(g==2) h.c=uInk[3]*.95; else if(g==3){ h.c=uInk[1]; h.coat=.3; if(abs(ln.z)>.5&&(abs(lp.x)<.35||abs(abs(lp.y)-15.)<.0)) h.c*=.15; } else if(g==4||g==54) h.c=vec3(.02); else if(g==5){ h.c=uInk[2]; h.coat=.8; } else if(g==6||g==56) h.c=uInk[3]; else h.c=uInk[2]; return h; }

vec3 sunDir(){ return uScene==0?normalize(vec3(-.86,.62,-.35)):uScene==1?normalize(vec3(-.62,.78,.42)):normalize(vec3(-.60,.52,.72)); }
vec3 sky(vec3 d){ float k=uScene==0?.62:uScene==1?.50:.56; return vec3(k)*mix(.45,1.,smoothstep(-.2,.9,d.y))*(uScene==2?vec3(1.,.985,.96):vec3(1.)); }
vec3 cosine(vec3 n){ float a=rnd()*2.*PI, z=rnd()*2.-1., r=sqrt(max(0.,1.-z*z)); return normalize(n+.999*vec3(r*cos(a),r*sin(a),z)); }
float lit(vec3 p,vec3 n,vec3 l){ if(dot(n,l)<=0.) return 0.; float m=1.; if(uScene==2){ // a luz entra pela janela, com o caixilho no meio
      vec3 q=p+l*((230.-p.z)/l.z); vec2 w=q.xy-vec2(-205.,265.); if(abs(w.x)>78.||abs(w.y)>98.) return 0.; if(abs(w.x)<3.5||abs(w.y-20.)<3.5) return 0.; }
    return scene(p,l,false).t>9e4?m:0.; }
void main(){ ivec2 I=ivec2(gl_FragCoord.xy); sd=uint(I.x)*1973u+uint(I.y)*9277u+uint(uFrame)*26699u+1u; rnd(); rnd();
  vec2 j=vec2(rnd(),rnd()), s=(gl_FragCoord.xy-.5+j-.5*uRes)/uRes.y; vec3 ro,ta; float f,ap;
  if(uScene==0){ ro=vec3(-4,64,46); ta=vec3(0,0,3); f=1.55; ap=.5; } else if(uScene==1){ ro=vec3(20,43,78); ta=vec3(-1,13.,0); f=1.55; ap=.45; } else { ro=vec3(18,118,420); ta=vec3(18,112,0); f=1.62; ap=0.; }
  px=1./(f*uRes.y); vec3 w=normalize(ta-ro), u=normalize(cross(w,vec3(0,1,0))), v=cross(u,w), rd=normalize(s.x*u+s.y*v+f*w); float fd=length(ta-ro)*(uScene==0?.97:.90); vec3 fp=ro+rd*fd/dot(rd,w); float an=rnd()*6.2832, rr=sqrt(rnd())*ap; ro+=(u*cos(an)+v*sin(an))*rr; rd=normalize(fp-ro);
  vec3 col=vec3(0), th=vec3(1); float sunK=uScene==0?1.35:uScene==1?.80:1.35;
  for(int b=0;b<4;b++){ Hit h=scene(ro,rd,b==0); if(h.t>9e4){ col+=th*(b==0?uInk[0]*.7:sky(rd)); break; } vec3 n=h.n; if(dot(n,rd)>0.) n=normalize(n-rd*dot(n,rd)*1.02); vec3 p=ro+rd*h.t+n*.02;
    float F=h.coat*(.035+.6*pow(1.-max(0.,-dot(rd,n)),5.)); if(b<2&&rnd()<F){ rd=normalize(reflect(rd,n)+.16*(vec3(rnd(),rnd(),rnd())-.5)); ro=p; continue; }
    th*=h.c; float ca=rnd()*6.2832, cr=sqrt(rnd())*(uScene==2?.035:.11); vec3 L=sunDir(), t1=normalize(cross(L,vec3(0,1,0))), l=normalize(L+(t1*cos(ca)+cross(t1,L)*sin(ca))*cr); col+=th*sunK*max(0.,dot(n,l))*lit(p,n,l)*vec3(1.,.97,.92);
    ro=p; rd=cosine(n); if(b>0&&max(th.x,max(th.y,th.z))<.05) break; }
  col=min(col,vec3(6.)); vec3 was=texelFetch(uPrev,I,0).rgb; o=vec4(uFrame==0?col:mix(was,col,1./float(uFrame+1)),1.); }`;
const SHOW = `#version 300 es
precision highp float; uniform sampler2D uPrev; out vec4 o;
void main(){ vec3 c=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0).rgb*1.02; float m=max(c.r,max(c.g,c.b)); if(m>.7) c*=(.7+.3*(1.-exp(-(m-.7)/.3)))/m; o=vec4(pow(c,vec3(1./2.2)),1.); }`;

const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

/** { el, ok, show(id), art(svg, ratio, inks), size(cm), stop(), destroy() } */
export function createScene() {
  const el = document.createElement('canvas');
  el.className = 'mo-scene';
  let gl = null;
  let live = null; // programas, texturas e molduras
  let [scene, svg, ratio, inks, cm] = ['cloth', '', 1, [], 20];
  let raf = 0;
  let n = 0;
  let seen = true;
  let artTick = 0;

  function build() {
    gl = el.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return (gl = null);
    const make = (frag) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      return { p, u: new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(p, k)) }) };
    };
    live = { trace: make(SHADER), show: make(SHOW), tile: gl.createTexture(), buf: [], w: 0, h: 0, ready: false };
    return gl;
  }
  function room() {
    const long = Math.min(1200, Math.round((el.clientWidth || 640) * Math.min(1.5, window.devicePixelRatio || 1)));
    const [w, h] = [long, Math.round(long * 0.75)];
    if (live.w === w) return;
    for (const b of live.buf) (gl.deleteTexture(b.t), gl.deleteFramebuffer(b.f));
    Object.assign(el, { width: w, height: h });
    Object.assign(live, { w, h });
    n = 0; // moldura nova está preta: somar a luz a partir do zero, senão fica escuro
    live.buf = [0, 1].map(() => {
      const [t, f] = [gl.createTexture(), gl.createFramebuffer()];
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    });
  }
  function frame() {
    raf = 0;
    if (!live?.ready || !seen || !el.isConnected || gl.isContextLost()) return;
    room();
    const [from, to] = [live.buf[n & 1], live.buf[(n + 1) & 1]];
    gl.viewport(0, 0, live.w, live.h);
    const { p, u } = live.trace;
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, live.tile);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, from.t);
    gl.uniform1i(u.uTile, 0);
    gl.uniform1i(u.uPrev, 1);
    gl.uniform2f(u.uSize, cm, cm / ratio);
    gl.uniform2f(u.uTex, ...live.texels);
    gl.uniform2f(u.uRes, live.w, live.h);
    gl.uniform1i(u.uScene, SCENES.indexOf(scene));
    gl.uniform1i(u.uFrame, n);
    gl.uniform3fv(u['uInk[0]'], inks.flatMap(linear));
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(live.show.p);
    gl.bindTexture(gl.TEXTURE_2D, to.t);
    gl.uniform1i(live.show.u.uPrev, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    n++;
    el.dataset.n = n;
    if (n < SAMPLES) raf = requestAnimationFrame(frame);
  }
  function again() {
    n = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  async function paper() {
    const mine = ++artTick;
    const url = URL.createObjectURL(new Blob([await weldText(svg)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (mine !== artTick || !live) return;
      const k = 2048 / Math.max(ratio, 1);
      const cv = Object.assign(document.createElement('canvas'), { width: Math.round(k * ratio), height: Math.round(k) });
      const g = cv.getContext('2d');
      // papel e tecido não são transparentes: por baixo vem a cor clara
      g.fillStyle = inks[3];
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, live.tile);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      live.texels = [cv.width, cv.height];
      live.ready = true;
      again();
    } catch (err) {
      console.error('Kata: a cena não abriu a estampa', err);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !raf && n < SAMPLES) raf = requestAnimationFrame(frame);
  });
  watch.observe(el);
  el.addEventListener('webglcontextlost', (e) => e.preventDefault());
  el.addEventListener('webglcontextrestored', () => ((live = null), build() && paper()));

  return {
    el,
    show(id) {
      scene = id;
      if (!gl && !build()) return false;
      if (svg && !live.ready) paper();
      again();
      return true;
    },
    art(next, r, colors) {
      [svg, ratio, inks] = [next, r, colors];
      if (gl) paper();
    },
    size(v) {
      cm = v;
      if (gl) again();
    },
    destroy() {
      artTick++;
      cancelAnimationFrame(raf);
      watch.disconnect();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      gl = live = null;
    },
  };
}
