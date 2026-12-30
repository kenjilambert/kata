// A foto vira nuvem: cada pedaço dela é um ponto solto no espaço. A placa
// desenha os pontos de verdade (até um milhão) numa textura, e o efeito junta
// com o fundo, o glow e as marcas.
import { keyed } from './effects-make.js';

export const HEAD_V = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uT; uniform vec2 uRes,uC; uniform float uP[32]; uniform float uPh,uMv,uU,uAgo,uPart; uniform vec3 uRamp[8]; uniform int uRn; uniform ivec2 uGn;
const float TAU=6.2831853;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
vec3 tx(vec2 u,float l){ return textureLod(uT,u,l).rgb; }
float rim(vec2 u){ float M=max(uRes.x,uRes.y), l=max(0.,log2(M/420.)); vec2 e=vec2(2.4*M/420.)/uRes; vec3 a=tx(u+vec2(e.x,0.),l)-tx(u-vec2(e.x,0.),l), b=tx(u+vec2(0.,e.y),l)-tx(u-vec2(0.,e.y),l); return clamp(length(a)+length(b),0.,1.6); }
float high(vec2 u){ float l=max(0.,log2(max(uRes.x,uRes.y)/900.))+$smooth*.07; vec3 c=tx(u,l); int k=int($from+.5); if(k==1) return clamp(rim(u)*1.4,0.,1.); if(k==2){ float a=max(c.r,max(c.g,c.b)),b=min(c.r,min(c.g,c.b)); return a>b+.02?fract((a==c.r?(c.g-c.b)/(a-b):a==c.g?2.+(c.b-c.r)/(a-b):4.+(c.r-c.g)/(a-b))/6.+1.):0.; } if(k==3) return clamp(1.-length((u-.5)*uRes/max(uRes.x,uRes.y))*2.2,0.,1.); if(k==4) return noise(u*5.+$seed)*.65+noise(u*13.+$seed)*.35; return lum(c); }
vec3 ball(vec2 id){ float a=hash(id+3.1)*TAU, z=hash(id+7.7)*2.-1., r=pow(hash(id+1.3),.45); return vec3(cos(a)*sqrt(1.-z*z),z,sin(a)*sqrt(1.-z*z))*r; }
// onde o ponto está, já visto pela câmera: xy na tela, z pra frente, w a escala da perspectiva
vec4 spot(vec2 u, vec2 id, float ph){ float sd=$seed*3.7; vec2 as=uRes/max(uRes.x,uRes.y); float h=high(u), dz=(h-.5)*$deep*.006; vec3 p=vec3((u-.5)*as,dz), q=p; float lo=(u.x-.5)*TAU, la=(u.y-.5)*3.14159; int k=int($form+.5);
  if(k==1){ float r=.36+dz*.55; q=vec3(cos(la)*sin(lo),sin(la),cos(la)*cos(lo))*r; } else if(k==2){ float r=.3+dz*.5; q=vec3(sin(lo)*r,(u.y-.5)*as.y*1.05,cos(lo)*r); }
  else if(k==3){ q.z+=.2*sin(u.x*9.+u.y*3.+ph)+.1*sin(u.y*13.-ph); q.y+=.03*sin(u.x*11.+ph); } else if(k==4){ float r=.46-dz*.5; q=vec3(sin(lo)*r,cos(lo)*r,.55-(1.-u.y)*2.1); }
  else if(k==5){ float r=.13+dz*.4, w=u.y*TAU; q=vec3(sin(lo)*(.33+r*cos(w)),r*sin(w)*1.1,cos(lo)*(.33+r*cos(w))); } else if(k==6){ float w=lo*1.5+(u.y-.5)*1.2; float r=.1+abs(u.y-.5)*.62; q=vec3(sin(w)*r,(u.x-.5)*as.x*.95,cos(w)*r)*(1.+dz); }
  p=mix(p,q,$morph*.01);
  // solta: por área, como poeira, não ponto por ponto igual
  float s=$scatter*.01; if(s>0.){ vec3 j=ball(id+sd); float w=noise(u*as*4.+sd); p+=j*s*s*.34*(.25+1.5*w*w); p+=(vec3(noise(u*3.+sd),noise(u*3.+sd+9.),noise(u*3.+sd+19.))-.5)*s*.22; }
  float m=$melt*.01; if(m>0.){ float c=noise(vec2(floor(u.x*90.)*.37,sd)); c=c*c; float go=uMv>0.?.7+.3*sin(ph+c*9.):1.; p.y-=m*c*go*.55*smoothstep(1.,.1,h)*(.3+.7*hash(vec2(id.x,sd+hash(id)))); }
  if($air>0.){ float a=$air*.0011; p+=a*vec3(sin(ph+u.y*17.+sd),cos(ph+u.x*15.),sin(ph*2.+(u.x+u.y)*12.)); }
  // desmonta e volta: na metade da volta está tudo solto
  float b=$build*.01*step(.001,uMv); if(b>0.){ float t=.5-.5*cos(ph), d=noise(u*as*3.+sd)*.7+hash(id+5.)*.3, e=smoothstep(d*.45,d*.45+.55,t)*b; vec3 o=ball(id+sd+11.)*vec3(.62,.5,.6); float an=e*2.6*(1.-length(o.xz)); o.xz=mat2(cos(an),sin(an),-sin(an),cos(an))*o.xz; p=mix(p,o,e); }
  float sw=$orbit*.01*uMv, a=radians($spin)+.5*sw*sin(ph), t=radians($tilt)+.16*sw*cos(ph); if($full>.5&&uMv>0.) a=radians($spin)+ph; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p.yz=mat2(cos(t),-sin(t),sin(t),cos(t))*p.yz;
  float d=1./max(.14,1.-$lens*.011*p.z); return vec4(p.xy*d*$zoom*.01,p.z,d); }
vec4 seat(vec4 s){ return vec4(s.xy*max(uRes.x,uRes.y)/uRes*2.+(uC-.5)*2.,clamp(-s.z*.45,-.98,.98),1.); }
vec3 tint(float x){ int n=max(1,uRn-1); x=clamp(x,0.,1.)*float(n-1); int i=int(x); return mix(uRamp[min(uRn-1,1+i)],uRamp[min(uRn-1,2+i)],fract(x)); }
`;
const POINT_V = `flat out vec4 vC; flat out vec4 vK;
void main(){ int id=gl_VertexID; vec2 c=vec2(id%uGn.x,id/uGn.x); vec2 j=vec2(hash(c+$seed),hash(c+$seed+41.))-.5; vec2 u=(c+.5+j*$loose*.01)/vec2(uGn); vec4 s=spot(u,c,uPh-uAgo*(.1+$tail*.004)); vec3 col=tx(u,max(0.,log2(uRes.x/float(uGn.x))-.5)); float l=lum(col), h=high(u);
  gl_Position=seat(s); float keep=step($dark*.01,l+.0001)*step(hash(c+77.),1.-$lost*.01); if(uAgo>0.) keep*=step(hash(c+13.),.45);
  int m=int($color+.5); if(m==1) col=1.-col; else if(m==2) col=tint(l); else if(m==3) col=tint(h); else if(m==4) col=tint(.5+s.z*1.3)*(.35+l); else if(m==5) col=vec3(smoothstep(.0,1.,l)*1.1);
  float M=max(uRes.x,uRes.y), px=M/float(uGn.x)*(uRes.x/M)*1.12*$size*.01*s.w*max($zoom*.01,.2); px*=mix(1.,.3+1.4*l,$vary*.01);
  float r=rim(u)*$edge*.01; col+=r*(.35+.65*(m==0?col:vec3(1.)))*.9; px*=1.+min(.8,r*.35);
  if($scan>0.){ float t=uMv>0.?fract(uPh/TAU)*1.4-.2:$scanat*.01, x=($scanway>.5?1.-u.y:u.x)-t, w=exp(-x*x*260.)*$scan*.01; col+=w*mix(vec3(1.),tint(1.),.6)*1.2; px*=1.+w*.7; col*=1.-.55*min(1.,$scan*.01)*smoothstep(0.,.5,x); }
  float f=$blur*.01, far=abs(s.z-($focus-50.)*.012); float big=px+f*max(0.,far-.04)*M*.12; float a=min(1.,pow(px/big,1.4)*1.15); if(uAgo>0.) a*=pow(.62,uAgo);
  vC=vec4(col,a); vK=vec4(px,big,l,hash(c+29.)); gl_PointSize=clamp(big,1.,700.)*keep; if(keep<.5) gl_Position=vec4(9.,9.,9.,1.); }`;
const POINT_F = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform float uP[32]; uniform sampler2D uIcons; uniform float uCov[16]; uniform int uIn; uniform float uAgo; flat in vec4 vC; flat in vec4 vK; out vec4 o;
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
void main(){ vec2 g=gl_PointCoord*2.-1.; float r=length(g), aa=2./max(1.,vK.y), soft=1.-vK.x/vK.y, a=1.; int k=int($dot+.5);
  a=.785; if(vK.y>1.6){ float disc=smoothstep(1.+aa*.5,1.-aa*.5-soft,r); a=disc; if(soft<.35&&vK.y>3.){ vec2 b=abs(g); if(k==1) a=1.; else if(k==2) a=smoothstep(aa,0.,abs(r-.7)-.24); else if(k==3) a=step(min(b.x,b.y),.3); else if(k==4) a=step(b.y,.3); else if(k==5) a=step(b.x+b.y,1.); else if(k==6){ int n=max(1,uIn), L=int(clamp(vK.z*.98+(vK.w-.5)*.12,0.,.999)*float(n)); vec2 p=clamp(gl_PointCoord,.003,.997); a=step(textureLod(uIcons,(vec2(float(L%4),float(L/4))+p)/4.,0.).r,uCov[L]); } } }
  a*=vC.a; if(a<.004) discard;
  // sólido: quem está na frente cobre, e o que é macio vira grão
  if($add<.5&&uAgo<.5){ if(a<hash(gl_FragCoord.xy+vK.w*91.)) discard; o=vec4(vC.rgb,1.); } else o=vec4(vC.rgb*a,a); }`;
// marcas: 18 vértices cada. A cantoneira, os três números e a linha até a próxima
const MARK_V = `out vec2 vP; flat out vec4 vM; flat out vec3 vN; flat out vec3 vI;
vec2 pick(float i,out vec2 id){ vec2 best=vec2(.5); float top=-1.; id=vec2(i,$seed); float g=ceil(sqrt($marks)), rw=ceil($marks/g); vec2 ce=vec2(mod(i,g),floor(i/g)); for(int k=0;k<14;k++){ vec2 u=(ce+.12+.76*vec2(hash(vec2(i*7.+float(k),$seed)),hash(vec2(i*7.+float(k),$seed+50.))))/vec2(g,rw)*.92+.04; float v=rim(u)+lum(tx(u,2.))*.6; if(lum(tx(u,2.))<$dark*.01) v=-.5; if(v>top) (top=v),(best=u),(id=floor(u*vec2(uGn))); } return best; }
void main(){ int m=gl_VertexID/18, v=gl_VertexID%18, part=v/6, c=v%6; vec2 e=vec2(c==1||c==2||c==4,c==2||c==4||c==5); float i=float(m), U=max(1.,floor(uU*2.4*$marksize*.01+.5)); vec2 id,id2; vec2 u=pick(i,id); vec4 s=seat(spot(u,id,uPh)); vec4 w=spot(u,id,uPh); vec2 at=(s.xy*.5+.5)*uRes; float S=floor((8.+10.*hash(vec2(i,4.)))*U); vP=vec2(0.); vN=vec3(w.xy,w.z); vM=vec4(float(part),S,U,i); vI=tint(hash(vec2(i,9.)));
  vec2 p; if(part==0){ vP=(e*2.-1.)*(S+U*2.); p=at+vP; } else if(part==1){ vec2 z=vec2(19.,20.)*U; vP=e*z; p=floor(at+vec2(S+4.*U,-S))+vP; if($nums<.5) p=vec2(-99.); }
  else { float n=mod(i+1.+floor(hash(vec2(i,2.))*2.),$marks); vec2 u2=pick(n,id2); vec2 b=(seat(spot(u2,id2,uPh)).xy*.5+.5)*uRes, d=normalize(b-at+.001), q=vec2(-d.y,d.x); float L=length(b-at); vP=vec2(e.x*L,(e.y-.5)*2.); vM.y=L; p=at+d*vP.x+q*vP.y*U*.6; if($links<.5||L<S*2.) p=vec2(-99.); }
  gl_Position=vec4(p/uRes*2.-1.,0.,1.); }`;
const MARK_F = `#version 300 es
precision highp float; precision highp int;
uniform float uP[32]; uniform float uPh; in vec2 vP; flat in vec4 vM; flat in vec3 vN; flat in vec3 vI; out vec4 o;
int glyph(int d){ return d==0?31599:d==1?11415:d==2?29671:d==3?29647:d==4?23497:d==5?31183:d==6?31215:d==7?29257:d==8?31727:d==9?31695:d==10?2:d==11?448:1488; }
float cellOf(int d,ivec2 q){ return q.x<0||q.x>2||q.y<0||q.y>4?0.:float((glyph(d)>>(14-(q.y*3+q.x)))&1); }
void main(){ float a=0., U=vM.z; vec3 c=vI; if(vM.x<.5){ vec2 b=abs(vP); float m=max(b.x,b.y); a=step(m,vM.y)*step(vM.y-U,m)*step(vM.y*.45,min(b.x,b.y)); a=max(a,step(m,U*1.2)); }
  else if(vM.x<1.5){ ivec2 q=ivec2(floor(vP/U)); q.y=19-q.y; int row=q.y/7; if(row>2) discard; float v=clamp(row==0?vN.x*2.:row==1?vN.y*2.:vN.z*2.,-9.99,9.99); int k=q.x/4; ivec2 g=ivec2(q.x%4,q.y%7); int n=int(abs(v)*100.+.5); int d=k==0?(v<0.?11:12):k==1?n/100:k==2?10:k==3?(n/10)%10:n%10; a=cellOf(d,g); c=vec3(1.); }
  else a=step(.5,fract(vP.x/(U*6.)-uPh*.955))*.75;
  if(a<.02) discard; o=vec4(c*a,a); }`;

export const CLOUD = ({ r, n, s, b, d }) => {
  const e = {
    id: 'cloud', g: 'cross', n: ['Nuvem de pontos', 'Point cloud'], icons: true, ramp: 'order', mip: true, cloud: true,
    p: [
      n('count', 'Mil pontos', 'Thousand points', 1, 1000, 1, 160, 40, 420), r('size', 'Tamanho do ponto', 'Point size', 5, 1200, 1, 74, '%', 40, 130), r('vary', 'Claro fica maior', 'Lights get bigger', 0, 200, 1, 40, '%', 0, 120), s('dot', 'Ponto', 'Point', [['Redondo', 'Round'], ['Quadrado', 'Square'], ['Anel', 'Ring'], ['Cruz', 'Cross'], ['Traço', 'Dash'], ['Losango', 'Diamond'], ['Formas do Kata', 'Kata shapes']], 0),
      r('deep', 'Profundidade', 'Depth', -600, 600, 1, 70, '%', 30, 150), s('from', 'Profundidade vem', 'Depth comes from', [['Da luz', 'Light'], ['Do contorno', 'Edges'], ['Da cor', 'Color'], ['Do centro', 'The center'], ['De um noise', 'Noise']], 0), r('smooth', 'Alisa a profundidade', 'Smooths the depth', 0, 100, 1, 30, '%', 0, 70),
      s('form', 'Vira', 'Turns into', [['Relevo', 'Relief'], ['Esfera', 'Sphere'], ['Cilindro', 'Cylinder'], ['Onda', 'Wave'], ['Túnel', 'Tunnel'], ['Rosca', 'Donut'], ['Fita torcida', 'Twisted ribbon']], 0), r('morph', 'O quanto vira', 'How far it turns', 0, 100, 1, 100, '%', 60, 100),
      r('spin', 'Rotação', 'Rotation', -180, 180, 1, -26, '°', -50, 50), r('tilt', 'Inclinação', 'Tilt', -90, 90, 1, 12, '°', -30, 40), r('zoom', 'Zoom', 'Zoom', 10, 600, 1, 84, '%', 70, 120), r('lens', 'Perspectiva', 'Perspective', 0, 200, 1, 80, '%', 30, 140),
      r('scatter', 'Espalha', 'Scatter', 0, 400, 1, 22, '%', 0, 90), r('melt', 'Escorre', 'Drips', 0, 400, 1, 0, '%', 0, 90), r('loose', 'Fora da grade', 'Off the grid', 0, 400, 1, 100, '%', 0, 200), r('lost', 'Pontos perdidos', 'Missing points', 0, 99, 1, 0, '%', 0, 60), r('dark', 'Some com o escuro', 'Hides the darks', 0, 100, 1, 7, '%', 0, 30),
      s('color', 'Cor', 'Color', [['Da foto', 'From the photo'], ['Negativo', 'Negative'], ['Do tema, pela luz', 'Theme, by light'], ['Do tema, pela altura', 'Theme, by height'], ['Do tema, pela distância', 'Theme, by distance'], ['Branco', 'White']], 0), b('add', 'Soma a luz', 'Adds the light', 0), r('edge', 'Luz no contorno', 'Edge light', 0, 400, 1, 60, '%', 0, 180), r('glow', 'Glow', 'Glow', 0, 400, 1, 45, '%', 0, 140), r('blur', 'Blur de lente', 'Lens blur', 0, 400, 1, 0, '%', 0, 90), r('focus', 'Foco', 'Focus', 0, 100, 1, 50, '%', 30, 70),
      r('scan', 'Scan', 'Scan', 0, 200, 1, 0, '%', 0, 100), s('scanway', 'Scan passa', 'Scan runs', [['De lado', 'Sideways'], ['De cima pra baixo', 'Top to bottom']], 0), r('scanat', 'Onde o scan para', 'Where the scan stops', 0, 100, 1, 40), 
      r('orbit', 'Balança', 'Sway', 0, 400, 1, 50, '%', 20, 120), b('full', 'Volta inteira', 'Full turn', 0), r('air', 'Flutua', 'Float', 0, 400, 1, 20, '%', 0, 80), r('build', 'Desmonta e volta', 'Falls apart and back', 0, 100, 1, 0, '%', 0, 100), n('trail', 'Rastro', 'Trail', 0, 8, 1, 0, 0, 5), r('tail', 'Rastro comprido', 'Trail length', 0, 100, 1, 30),
      n('marks', 'Marcas de tracking', 'Tracking marks', 0, 24, 1, 0, 0, 10), r('marksize', 'Tamanho da marca', 'Mark size', 40, 400, 1, 100, '%', 70, 160), b('nums', 'Coordenadas', 'Coordinates', 1), b('links', 'Linhas entre as marcas', 'Lines between marks', 1),
      s('back', 'No fundo', 'Behind', [['Cor do fundo', 'Background color'], ['Preto', 'Black'], ['A foto escura', 'The photo, darkened']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
    ],
    parts: [
      ['Pontos', 'Points', ['count', 'size', 'vary', 'dot', 'loose', 'lost', 'dark', 'seed']],
      ['Profundidade', 'Depth', ['deep', 'from', 'smooth', 'form', 'morph']],
      ['Câmera', 'Camera', ['spin', 'tilt', 'zoom', 'lens', 'blur', 'focus']],
      ['Desmanchar', 'Break apart', ['scatter', 'melt', 'air', 'build', 'trail', 'tail']],
      ['Cor e luz', 'Color and light', ['color', 'add', 'edge', 'glow', 'back', 'order']],
      ['Scan', 'Scan', ['scan', 'scanway', 'scanat']],
      ['Tracking', 'Tracking', ['marks', 'marksize', 'nums', 'links']],
      ['Movimento', 'Motion', ['orbit', 'full']],
    ],
    starts: [
      ['Relevo de luz', 'Light relief', {}],
      ['Tracking', 'Tracking', { count: 300, deep: 120, marks: 9, scan: 70, scanat: 60, spin: -18, scatter: 14 }],
      ['Enxame', 'Swarm', { count: 260, scatter: 90, build: 100, trail: 4, orbit: 120, air: 80, glow: 80 }],
      ['Planeta', 'Planet', { form: 1, deep: 50, count: 320, scatter: 8, size: 82, spin: -20, tilt: 14, zoom: 104, edge: 90, dark: 0 }],
      ['Túnel', 'Tunnel', { form: 4, deep: 60, count: 420, lens: 120, spin: 6, tilt: 4, zoom: 120, size: 90, dark: 0, orbit: 40 }],
      ['Só o contorno', 'Outline only', { from: 1, deep: 160, color: 5, edge: 400, dark: 22, size: 46, count: 480, glow: 90, scatter: 6 }],
      ['Derretendo', 'Melting', { melt: 120, scatter: 10, count: 420, size: 60, deep: 90, glow: 60, loose: 40 }],
      ['Névoa', 'Haze', { add: 1, blur: 160, deep: 240, count: 90, size: 60, glow: 120, scatter: 40, focus: 56 }],
      ['Negativo', 'Negative', { color: 1, count: 340, deep: 110, marks: 6, trail: 3, dark: 0 }],
      ['Formas do Kata', 'Kata shapes', { dot: 6, count: 7, size: 92, vary: 90, loose: 0, scatter: 0, deep: 60, color: 0, glow: 0, edge: 0, spin: -24 }],
      ['Rosca', 'Donut', { form: 5, deep: 40, count: 300, scatter: 4, tilt: 42, zoom: 112, size: 88, dark: 0 }],
      ['Profundidade do tema', 'Theme depth', { color: 4, deep: 200, count: 360, scatter: 12, spin: -34, size: 62 }],
    ],
    show: { morph: (v) => v.form > 0, scanway: (v) => v.scan > 0, scanat: (v) => v.scan > 0, focus: (v) => v.blur > 0, tail: (v) => v.trail > 0, marksize: (v) => v.marks > 0, nums: (v) => v.marks > 0, links: (v) => v.marks > 1 },
    glsl: `vec3 cl(vec2 u,float l){ return textureLod(uAux,u,l).rgb; }
      vec4 fx(vec2 uv){ vec4 c=textureLod(uAux,uv,0.); int k=int($back+.5); vec3 bg=k==0?uBg:k==1?vec3(0.):SL(uv,3.).rgb*.16; vec3 col=bg*(1.-min(1.,c.a))+c.rgb;
        if($glow>0.){ vec3 g=vec3(0.); float M=log2(max(uRes.x,uRes.y)/1080.); for(int i=0;i<4;i++){ float l=max(0.,2.4+float(i)*1.15+M); vec2 e=exp2(l)*.6/uRes; g+=(cl(uv+e*vec2(.9,.4),l)+cl(uv+e*vec2(-.4,.9),l)+cl(uv+e*vec2(-.9,-.4),l)+cl(uv+e*vec2(.4,-.9),l))*.0625; } col=1.-(1.-min(col,1.))*exp(-g*$glow*.011); }
        return vec4(col,1.); }`,
  };
  const P = e.p.length;
  const put = (code) => keyed({ ...e, glsl: code.replace('uP[32]', `uP[${P}]`) });
  return [{ ...e, glsl: keyed(e), points3d: { dots: [put(HEAD_V + POINT_V), put(POINT_F)], marks: [put(HEAD_V + MARK_V), put(MARK_F)] } }];
};
