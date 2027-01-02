// Pedaços de shader do Studio que não são efeito da lista: a base comum, a
// composição das fotos, o Pontilhar, o texto e as fotos de exemplo.

export const VERT = `#version 300 es
in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos*.5+.5; gl_Position=vec4(aPos,0.,1.); }`;

// uv conta de baixo pra cima. Nada lê imagem com derivada dentro de laço
// (textureLod sempre): o compilador do Direct3D recusa.
import { MOD_GLSL } from './grain.js';
import { CELL_GLSL } from './grid.js';

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vUv; out vec4 outC;
uniform sampler2D uT,uIcons,uAux,uNoise,uPaint,uJ; uniform int uJOn; uniform float uOwn[64];
uniform vec2 uRes,uC; uniform float uP[16]; uniform float uPh,uMv,uU,uDot; uniform float uCov[16];
uniform vec3 uPal[8],uRamp[8],uBg; uniform int uPn,uRn,uIn,uW;
#define SL(u,l) textureLod(uT,u,l)
// voltas inteiras: o que gira ou corre só emenda no fim se der volta completa
#define TURN (uMv>0.?max(1.,floor(uMv+.5)):0.)
#define S(u) textureLod(uT,u,0.)
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 Q(vec2 u){return (u-uC)*uRes/max(uRes.x,uRes.y);}
vec2 iQ(vec2 p){return p*max(uRes.x,uRes.y)/uRes+uC;}
float hash(vec2 p){ uvec2 q=floatBitsToUint(p+vec2(17.25,31.5)); uint h=q.x*1664525u+q.y*1013904223u; h^=h>>15; h*=2246822519u; h^=h>>13; h*=3266489917u; h^=h>>16; return float(h>>8)/16777216.; }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
// em que tom o ponto p da forma L acende (0 = primeiro)
float icon(vec2 p,int L){ p=clamp(p,.003,.997); return textureLod(uIcons,(vec2(float(L%4),float(L/4))+vec2(p.x,1.-p.y))/4.,0.).r; }
` + MOD_GLSL + CELL_GLSL;

// misturas de camada, as de um editor de foto. 7 a 13 são só das camadas
const BLEND = `
vec3 fitC(vec3 c){ float l=lum(c),n=min(c.r,min(c.g,c.b)),x=max(c.r,max(c.g,c.b)); if(n<0.) c=l+(c-l)*l/max(1e-4,l-n); if(x>1.) c=l+(c-l)*(1.-l)/max(1e-4,x-l); return c; }
vec3 putL(vec3 c,float l){ return fitC(c+(l-lum(c))); }
float satC(vec3 c){ return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); }
vec3 putS(vec3 c,float s){ float n=min(c.r,min(c.g,c.b)); return (c-n)/max(1e-4,satC(c))*s; }
vec3 blendBy(vec3 g,vec3 c,int b){
  if(b==1) return g*c; if(b==2) return 1.-(1.-g)*(1.-c); if(b==3) return max(g,c); if(b==4) return min(g,c); if(b==5) return abs(g-c);
  if(b==6) return mix(2.*g*c,1.-2.*(1.-g)*(1.-c),step(.5,g)); if(b==14) return mix(2.*g*c+g*g*(1.-2.*c),sqrt(max(g,0.))*(2.*c-1.)+2.*g*(1.-c),step(.5,c));
  if(b==15) return mix(2.*g*c,1.-2.*(1.-g)*(1.-c),step(.5,c)); if(b==16) return min(vec3(1.),g/max(vec3(.004),1.-c)); if(b==17) return 1.-min(vec3(1.),(1.-g)/max(vec3(.004),c));
  if(b==18) return g+c-2.*g*c; if(b==19) return max(vec3(0.),g-c); if(b==20) return putL(putS(c,satC(g)),lum(g)); if(b==21) return putL(putS(g,satC(c)),lum(g));
  if(b==22) return putL(c,lum(g)); if(b==23) return putL(g,lum(c)); return c;
}`;

// onde o efeito vale, e a saída
export const TAIL = BLEND + `
uniform sampler2D uUnder,uSubj,uStay; uniform int uStayOn; uniform float uFm; uniform int uFb; uniform vec4 uWk; uniform vec3 uWc;
// a área marcada, com a beirada macia que a pessoa pedir
float marked(){ if(uWk.x<=0.) return step(.5,textureLod(uPaint,vUv,0.).r); float s=0.; vec2 e=uWk.x*.16*max(uRes.x,uRes.y)/uRes; for(int i=0;i<20;i++){ float f=float(i)+.5,a=f*2.39996; s+=textureLod(uPaint,clamp(vUv+vec2(cos(a),sin(a))*sqrt(f/20.)*e,0.,1.),0.).r; } return smoothstep(.02,.98,s/20.); }
void main(){/*FIELD*/
  vec4 a=uW>=9?textureLod(uUnder,vUv,0.):S(vUv); vec4 b=fx(vUv);
  // cada efeito com a própria opacidade e mistura, como uma camada
  if(uFb>0||uFm<1.){ vec3 g=S(vUv).rgb; b.rgb=mix(g,blendBy(g,clamp(b.rgb,0.,1.),uFb),uFm); }
  if(uW>=9){
    float m;
    if(uW<11){ m=marked(); if(uW==10) m=1.-m; }
    else if(uW<13){ m=step(.5,textureLod(uSubj,vUv,0.).r); if(uW==12) m=1.-m; }
    else if(uW>19){
      // nos módulos da grade: uma fatia sorteada, ou um sim e um não
      vec4 c=cellAt(vUv,0.,0.); float t=uMv>0.?mod(floor(uPh/6.2831853*4.+hash(c.xy+9.)),4.):0., h=uW==20?hash(c.xy+vec2(uWk.z*57.3,t*7.3)):mod(c.x+c.y+t,2.)*.98;
      m=c.x<0.?0.:uW==20?step(uWk.x,h)*(1.-step(uWk.x+uWk.y,h)):step(.5,h);
    }
    else if(uW>15){
      float so=max(.002,uWk.x*.5),d; vec2 p=(vUv-.5)*vec2(1.,-1.);
      if(uW==16){ float an=uWk.z; vec2 r=vec2(cos(an),sin(an)); d=.5+dot(p,r)/(abs(r.x)+abs(r.y))+uWk.y; }
      else if(uW==17) d=.5+uWk.y*.9-length((vUv-uC)*uRes)/min(uRes.x,uRes.y);
      else if(uW==18) d=.5+uWk.y*.7-distance(S(vUv).rgb,uWc)*.75;
      else d=lum(S(vUv).rgb)+uWk.y;
      m=smoothstep(.5-so,.5+so,d);
    } else {
      // chega e vai embora numa volta; parado fica na metade, um jeito virando outro
      float o=uW==13?1.-vUv.y:uW==14?length((vUv-uC)*uRes)/(.62*max(uRes.x,uRes.y)):1.-lum(SL(vUv,log2(max(1.,uU*24.))).rgb);
      o=mix(o,hash(floor(vUv*uRes/(uU*12.))),.24); m=step(o,(uMv>0.?.5-.5*cos(uPh):.5)*1.1-.05);
    }
    if(uWk.w>.5) m=1.-m;
    // pontilhado com beirada macia: a passagem também é de pontos
    if(uDot>0.) m=step(texelFetch(uNoise,ivec2(mod(floor(gl_FragCoord.xy/uDot),64.)),0).r*.98+.01,m);
    b=mix(a,b,m);
  } else if(uW>0){
    float l=lum(SL(vUv,0.).rgb),m=1.; vec2 p=(vUv-uC)*uRes/min(uRes.x,uRes.y);
    if(uW==1) m=smoothstep(.45,.58,l); else if(uW==2) m=smoothstep(.55,.42,l);
    else if(uW==3) m=smoothstep(.36,.34,length(p)); else if(uW==4) m=smoothstep(.34,.36,length(p));
    else if(uW==5) m=step(.5,vUv.y); else if(uW==6) m=step(vUv.y,.5); else if(uW==7) m=step(vUv.x,.5); else m=step(.5,vUv.x);
    if(uDot>0.) m=step(.5,m); if(uWk.w>.5) m=1.-m;
    b=mix(a,b,m);
  }
  // o que está congelado não sai do lugar
  if(uStayOn==1) b=mix(b,textureLod(uUnder,vUv,0.),smoothstep(.25,.75,textureLod(uStay,vUv,0.).r));
  outC=vec4(clamp(b.rgb,0.,1.),1.);
}`;

// a saída sem máscara, mistura nem opacidade: compila em um décimo do tempo
export const TAIL_LITE = `
void main(){ outC=vec4(fx(vUv).rgb,1.); }`;

// reduz a imagem a um pixel por ponto, na mesma grade do Pontilhar
export const REDUCE = `
void main(){ vec2 n=ceil(uRes/uDot); vec2 g=floor(gl_FragCoord.xy); vec2 q=vec2(g.x,n.y-1.-g.y); vec2 c=(q+.5)*uDot; outC=vec4(SL(vec2(c.x,uRes.y-c.y)/uRes,log2(max(1.,uDot))).rgb,1.); }`;

export const DOWN = `void main(){ outC=vec4(SL(vUv,uDot).rgb,1.); }`;
// cola o resultado dentro da silhueta de uma camada
export const ONLY = `uniform sampler2D uUnder,uStay; void main(){ outC=vec4(mix(textureLod(uUnder,vUv,0.).rgb,S(vUv).rgb,textureLod(uStay,vUv,0.).r),1.); }`;
// Nós: o mapa diz onde o efeito aparece
export const BYMAP = `uniform sampler2D uUnder; void main(){ outC=vec4(mix(textureLod(uUnder,vUv,0.).rgb,S(vUv).rgb,clamp(lum(textureLod(uJ,vUv,0.).rgb),0.,1.)),1.); }`;
export const PACK = `void main(){ outC=vec4(lum(textureLod(uJ,vUv,0.).rgb)); }`;
// a imagem numa medida fixa: a média de cada área sai igual na prévia, na miniatura e no arquivo
export const EVEN = `void main(){ vec2 z=uC; float l=max(0.,log2(max(uRes.x/z.x,uRes.y/z.y)*.25)); vec4 a=vec4(0.); for(int j=0;j<16;j++) a+=SL(vUv+(vec2(j%4,j/4)-1.5)*.25/z,l); outC=a/16.; }`;
export const COPY = `void main(){ outC=vec4(S(vUv).rgb,1.); }`;

// ordem dos controles em effects.js: pat, dot, size, color, order, flat, hard,
// angle, pick, turn, grow, point
export const DITHER = `
float tri(float x){return abs(fract(x)*2.-1.);}
// espaço em que distância entre números parece distância pro olho
vec3 lab(vec3 s){ vec3 c=mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)); vec3 m=pow(max(vec3(0.),vec3(dot(c,vec3(.4122215,.5363325,.0514460)),dot(c,vec3(.2119035,.6806995,.1073970)),dot(c,vec3(.0883025,.2817188,.6299787)))),vec3(1./3.)); return vec3(dot(m,vec3(.2104543,.7936178,-.0040720)),dot(m,vec3(1.9779985,-2.4285922,.4505937)),dot(m,vec3(.0259040,.7827718,-.8086758))); }
float bayer(vec2 p,int n){ float r=0.,k=1.; for(int i=0;i<n;i++){ vec2 b=mod(floor(p/exp2(float(n-1-i))),2.); r+=k*(b.x==b.y?b.x*1.:2.+b.y)*1.; k*=4.; } return (r+.5)/k; }
// os desenhos novos: um número de 0 a 1 por ponto, cada tom com a sua parte
vec2 cel(vec2 p,float ph){ vec2 i=floor(p); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); vec2 o=vec2(hash(g),hash(g+17.3)); o=.5+.38*sin(6.2831853*(o+ph)); float d=length(g+o-p); if(d<a){b=a;a=d;} else b=min(b,d); } return vec2(a,b); }
float more(int P,vec2 q,vec2 r,float s,vec2 C,float ph){
  if(P==37) return bayer(q,4);
  vec2 k=r/s, z=q/s; vec2 f=fract(k)-.5, g=fract(z)-.5, id=floor(z);
  if(P==38){ float d=abs(f.x)+abs(f.y); return fract(d*.999+0.)*1.; }
  if(P==39){ float w=floor(k.y/.866); vec2 h=vec2(fract(k.x+mod(w,2.)*.5)-.5,k.y-(w+.5)*.866); float d=length(h)/.62; return clamp(d*d*.95,0.,1.); }
  if(P==40){ float d=max(abs(f.x),abs(f.y))*2.; return d*d; }
  if(P==41){ float d=min(abs(f.x),abs(f.y))*2., e=max(abs(f.x),abs(f.y))*2.; return clamp(d*.85+e*e*.3,0.,1.); }
  if(P==42){ vec2 t=vec2(k.x-k.y*.57735,k.y*1.1547); vec2 u=fract(t); if(u.x+u.y>1.) u=1.-u; float m=min(min(u.x,u.y),1.-u.x-u.y)*3.; float up=step(1.,fract(t.x)+fract(t.y)); return up>.5?.5+.5*(1.-m):.5*m; }
  if(P==43){ float w=floor(k.y*2.); vec2 b=vec2(fract(k.x+mod(w,2.)*.5)-.5,fract(k.y*2.)-.5); float d=min((.5-abs(b.x))*2.,.5-abs(b.y))*2.; float h=hash(vec2(floor(k.x+mod(w,2.)*.5),w)); return clamp(d<.16?.02+d:.2+.78*fract(h+d*.35-ph),0.,1.); }
  if(P==44){ vec2 h=vec2(1.,1.7320508); vec2 a=mod(z,h)-h*.5, b=mod(z-h*.5,h)-h*.5; vec2 e=dot(a,a)<dot(b,b)?a:b; e=abs(e); float d=max(dot(e,vec2(.5,.8660254)),e.x)*2.; return fract(d*.999-ph*(uMv>0.?1.:0.)); }
  if(P==45) return tri(k.y+tri(k.x*.5)*1.-ph);
  if(P==46){ float w=floor(k.x); float e=mod(w,2.)<.5?1.:-1.; return tri((k.y+e*(fract(k.x)-.5))*1.5-ph); }
  if(P==47){ float a=mod(id.x+id.y,2.); vec2 i2=floor(z*2.); float b=mod(i2.x+i2.y,2.); vec2 i3=floor(z*4.); float c=mod(i3.x+i3.y,2.); return clamp((a*4.+b*2.+c+bayer(q,1))/8.,0.,1.); }
  if(P==48) return tri(length(g)*2.6-ph+hash(id)*.0);
  if(P==49){ vec2 d=q-C; float n=max(4.,floor(720./s)); return tri(atan(d.y,d.x+1e-6)/6.2831853*n+ph*(uMv>0.?1.:0.)); }
  if(P==50){ if(hash(id+2.3)>.5) g.x=-g.x; float d=min(abs(length(g-.5)-.5),abs(length(g+.5)-.5)); return clamp(d*2.6,0.,1.); }
  if(P==51){ vec2 b=floor(z*.5); vec2 u=mod(b.x+b.y,2.)<.5?z:z.yx; return tri(u.x*1.5-ph)*.72+.28*tri(u.y*.5); }
  if(P==52){ float a=atan(g.y,g.x+1e-6)+hash(id)*6.28*0.; float m=abs(fract(a/6.2831853*4.+.5)-.5)*2.; float d=length(g)*(1.+(1.-m)*0.+m*2.2); return clamp(d*1.05,0.,1.); }
  if(P==53){ float h=hash(vec2(q.x,3.)); float l=s*(1.5+3.*hash(vec2(q.x,9.))); return pow(fract(q.y/l+h-ph*(1.+floor(h*2.99))),.8); }
  if(P==54){ float n=noise(vec2(k.x*.22,k.y*.5))*3.2+noise(vec2(k.x*.7,k.y*1.6)+9.)*.5; return tri(k.y*.8+n-ph); }
  if(P==55){ float d=cel(z,ph).x; return clamp(d*d*1.5,0.,1.); }
  if(P==56){ vec2 d=cel(z,ph); return clamp((d.y-d.x)*1.5,0.,1.); }
  if(P==57){ float h=hash(id+5.1); vec2 a=abs(g); float d=h<.34?a.y:h<.68?a.x:h<.86?min(a.x,a.y):length(g)*1.0; float n=h>.86?abs(length(g)-.26):d; return clamp(n*2.1,0.,1.); }
  if(P==58){ float y=mod(q.y,4.); return (y<1.?.05:y<2.?.55:y<3.?.3:.8)+.18*mod(q.x+floor(q.y*.5),2.); }
  if(P==59){ float y=q.y, l=max(2.,floor(s*.7)); float o=floor(hash(vec2(y,1.))*l); return hash(vec2(floor((q.x+o)/l)+floor(ph*12.)*7.,y)); }
  if(P==60){ vec2 d=q-C; float o=s*(3.+2.*sin(ph*6.2831853)); return clamp(.5+.25*(sin(length(d-vec2(o,0.))/s*6.2831853)+sin(length(d+vec2(o,0.))/s*6.2831853)),0.,1.); }
  if(P==61){ float t=ph*6.2831853; float v=sin(z.x*1.3+t)+sin(z.y*1.1-t)+sin((z.x+z.y)*.8+t)+sin(length(z-C/s)*1.7-t); return clamp(.5+v*.18,0.,1.); }
  return clamp(min(tri(k.x-ph),tri(k.y+ph))*1.7,0.,1.);
}
// o tom da casa inteira (no meio dela): ponto a ponto a forma saía cortada
float cellTone(vec2 id,float s){ vec2 c=(id+.5)*s*uDot; return clamp(lum(SL(vec2(c.x,uRes.y-c.y)/uRes,log2(max(1.,s*uDot*.5))).rgb),0.,1.); }
// das letras escritas, a que cobre tanto quanto a casa pede: vazia no escuro, cheia no claro
int fitLetter(float f){
  int n=max(1,uIn), want=int(clamp(f,0.,.999)*float(n));
  for(int i=0;i<16;i++){ if(i>=n) break; int under=0; for(int j=0;j<16;j++){ if(j>=n) break; if(uCov[j]<uCov[i]||(uCov[j]==uCov[i]&&j<i)) under++; } if(under==want) return i; }
  return 0;
}
float thresh(vec2 q,float s,vec2 C,float tone,vec2 dotC){
  int P=int(uP[0]); float ph=TURN*uPh/6.2831853; float a=radians(uP[7]);
  if(P<2){
    vec2 id=floor(q/s), f=(q+.5)/s-id; int L;
    if(P==1&&uP[15]>.5){ float n=float(max(1,uRn-1)), x=cellTone(id,s)*(uP[3]==4.?2.:n); L=fitLetter(x-min(floor(x),n-1.)); }
    else if(P==1) L=int(mod(id.x+id.y*3.,float(max(1,uIn))));
    else { int m=int(uP[8]); float h=m==1?min(cellTone(id,s),.999):hash(id); L=m==2?int(mod(id.x+id.y,float(max(1,uIn)))):int(h*float(max(1,uIn))); }
    vec2 g=vec2(f.x,1.-f.y)-.5; if(uP[9]>.5) g=rot(floor(hash(id+3.7)*4.)*1.5707963)*g;
    float v=icon(g+.5,L); return uMv>0.?fract(clamp(v,.001,.999)*.999+0.)+uMv*.18*sin(uPh+hash(id)*6.2831):v;
  }
  if(P==2) return tri(length(q-C)/s-ph);
  if(P==3) return tri(length(q-C)/s-ph+atan(q.y-C.y,q.x-C.x)/6.2831853);
  vec2 r=rot(a)*q;
  if(P==4) return tri(r.y/s+.55*sin(r.x/s*1.3)-ph);
  if(P==5){ vec2 id=floor(q/s), f=(q+.5)/s-id; return mod(id.x+id.y,2.)<.5?tri(f.x*3.-ph):tri(f.y*3.-ph); }
  if(P==6){ float best=9.; for(int k=0;k<3;k++){ float row=floor(q.y/(s*.5))-1.+float(k); float o=mod(row,2.)*.5; vec2 c=vec2((floor(q.x/s-o)+.5+o)*s,row*s*.5+s*.5); float d=length(q+.5-c)/(s*.5); if(d<1.){ best=1.-d; } } return best>1.?.5:tri(best*1.5+.5-ph); }
  if(P==7){ vec2 o=uMv>0.?floor(vec2(5.,3.)*floor(ph*24.)*7.):vec2(0.); return texelFetch(uNoise,ivec2(mod(q+o,64.)),0).r*.996+.002; }
  if(P==8) return bayer(q,1); if(P==9) return bayer(q,2); if(P==10) return bayer(q,3);
  if(P==11) return hash(q+floor(ph*24.)*13.);
  if(P==12){ vec2 k=r/s*6.2831853; return .5-.25*(cos(k.x)+cos(k.y)); }
  if(P==13) return tri(r.y/s-ph);
  if(P==23){ ivec2 k=ivec2(mod(q+floor(vec2(ph*8.,0.)),8.)); return (uOwn[k.y*8+k.x]+.5+(bayer(q,1)-.5)*.02)/8.; }
  if(P>36) return more(P,q,r,s,C,ph);
  return min(tri(r.y/s-ph),.45+.55*tri(r.x/s+ph));
}
vec4 fx(vec2 uv){
  vec2 P=vec2(uv.x,1.-uv.y)*uRes; vec2 C=vec2(uC.x,1.-uC.y)*uRes; float D=uDot; int gr=int(uP[10]); int pat=int(uP[0]);
  if(gr>0&&(pat<15||pat==23||pat>36)){ float M=gr<3?16.:8.; vec2 b=(floor(P/(D*M))+.5)*D*M; float k=gr==1?b.x/uRes.x:gr==2?b.y/uRes.y:gr==3?length(b-C)/(.6*max(uRes.x,uRes.y)):lum(SL(vec2(b.x,uRes.y-b.y)/uRes,log2(D*M)).rgb); D*=exp2(floor(clamp(k,0.,.999)*(log2(M)+1.))); }
  vec2 q=floor(P/D), c=(q+.5)*D; float M_=modAt(vec2(c.x,uRes.y-c.y))*uMa; vec2 qm=(pat>1&&pat<7)||pat==13||pat==14?q+vec2(0.,M_*max(2.,uP[2])*1.1)*rot(radians(uP[7])):q; vec3 col=SL(vec2(c.x,uRes.y-c.y)/uRes,log2(max(1.,D))).rgb; float mt=qm==q?M_*.55:0.; if(uP[3]==2.||uP[3]==4.) col+=mt*.45;
  int cm=int(uP[3]); vec3 o=col, under=uBg; int ix=0; int n=max(1,uRn);
  if((pat>=15&&pat<23)||(pat>23&&pat<37)){
    ivec2 sz=textureSize(uAux,0); o=texelFetch(uAux,ivec2(int(q.x),sz.y-1-int(q.y)),0).rgb;
    float bd=9.; for(int i=0;i<8;i++){ if(i>=n) break; float d=distance(o,uRamp[i]); if(d<bd){bd=d;ix=i;} }
  } else {
    float T=clamp(thresh(qm,max(2.,uP[2]),C/D,lum(col),c),.002,.998); T=mix(.5,T,uP[6]*.01);
    if(cm==4){ vec3 x=col*2.; vec3 i=floor(x); o=(i+step(vec3(T),x-i))*.5; ix=int(dot(o,vec3(2.))); }
    else if(cm==2){
      // o par de cores do tema que melhor imita a cor da foto
      vec3 A=uRamp[0],B=uRamp[0]; float bf=0.,bd=9.; int ia=0,ib=0; vec3 K[8]; for(int i=0;i<8;i++) K[i]=lab(uRamp[i]); vec3 lc=lab(col);
      for(int i=0;i<8;i++){ if(i>=n) break; for(int j=0;j<8;j++){ if(j>=n) break; if(j<=i) continue; vec3 d=K[j]-K[i]; float f=clamp(dot(lc-K[i],d)/max(1e-4,dot(d,d)),0.,1.); vec3 e=lc-K[i]-d*f; float w=dot(e*e,vec3(1.,1.6,1.6))+dot(d,d)*.03*f*(1.-f)*4.; if(w<bd){bd=w;bf=f;A=uRamp[i];B=uRamp[j];ia=i;ib=j;} } }
      bool up=bf>T; o=up?B:A; ix=up?ib:ia;
    } else {
      float x=clamp(clamp(lum(col),0.,1.)*float(n-1)+mt,0.,float(n-1)); int k=min(int(x),max(0,n-2)); float f=clamp((x-float(k)-.5)/max(.02,1.-uP[5]*.01)+.5,0.,1.);
      ix=min(n-1,f>T?k+1:k); o=uRamp[ix];
    }
  }
  // cada cor com a sua forma
  if(uP[11]>.5&&pat!=0&&pat!=1&&D>=3.){ if(distance(o,under)<.01) return vec4(o,1.); int L=ix%max(1,uIn); vec2 f=fract(P/D); float v=icon(vec2(f.x,1.-f.y),L); return vec4(mix(under,o,clamp((uCov[L]-v)*D*.8+.5,0.,1.)),1.); }
  return vec4(o,1.);
}`;

// curva de luz: 5 pontos pra tudo e 3 por cor (0 a 1)
export const CURVE = `
float cur5(float x,float a,float b,float c,float d,float e){ x=clamp(x,0.,1.)*4.; float y[7]; y[0]=2.*a-b; y[1]=a; y[2]=b; y[3]=c; y[4]=d; y[5]=e; y[6]=2.*e-d; int i=int(min(x,3.)); float f=x-float(i); float p=y[i],q=y[i+1],r=y[i+2],s=y[i+3]; return clamp(.5*(2.*q+(r-p)*f+(2.*p-5.*q+4.*r-s)*f*f+(3.*q-p-3.*r+s)*f*f*f),0.,1.); }
float cur3(float x,float a,float b,float c){ x=clamp(x,0.,1.); return clamp(a*(1.-x)*(1.-2.*x)+b*4.*x*(1.-x)+c*x*(2.*x-1.),0.,1.); }
#define CURVES(c,v,k) vec3(cur3(cur5(c.r,v[0]*k,v[1]*k,v[2]*k,v[3]*k,v[4]*k),v[5]*k,v[6]*k,v[7]*k),cur3(cur5(c.g,v[0]*k,v[1]*k,v[2]*k,v[3]*k,v[4]*k),v[8]*k,v[9]*k,v[10]*k),cur3(cur5(c.b,v[0]*k,v[1]*k,v[2]*k,v[3]*k,v[4]*k),v[11]*k,v[12]*k,v[13]*k))`;

// ---- uma foto por cima do que já tem ----
export const LAYER = CURVE + BLEND + `
uniform sampler2D uL,uCut,uPush,uMsk,uClipT; uniform float uLA,uZoom,uRot,uOp,uKey,uNeg,uBend,uAdj[16],uCv[14]; uniform vec2 uPos,uStr,uFlip; uniform vec4 uCrop,uWarp,uSh; uniform vec3 uLv,uInk; uniform int uBlend,uTint,uShape,uFirst,uMaskOut,uCvOn,uMk,uClip; uniform vec3 uDark,uLight,uHoleC,uShC,uSkC; uniform int uHole; uniform float uSk; uniform vec3 uKc; uniform vec2 uKt;
// tela verde: mede só a cor, sem a luz, pra pegar o pano claro e o pano na sombra
vec2 cbr(vec3 c){ float y=lum(c); return vec2(c.b-y,c.r-y)/max(.25,y+.35); }
float keyed(vec3 c){ return uKt.x>0.?smoothstep(uKt.x,uKt.x+uKt.y,distance(cbr(c),cbr(uKc))):1.; }
// ajustes: 0 luz, 1 contraste, 2 sombras, 3 claros, 4 saturação, 5 calor, 6 nitidez, 7 desfoque,
// 8 exposição, 9 verde-magenta, 10 vibração, 11 desbotar, 12 textura, 13 grão, 14 vinheta, 15 girar cores
vec3 lev(vec3 c){ c=pow(clamp((c-uLv.x)/max(.05,uLv.y-uLv.x),0.,1.),vec3(uLv.z)); c*=exp2(uAdj[8]*3.);
  c=(c-.5)*(uAdj[1]>0.?1.+uAdj[1]*1.6:1.+uAdj[1]*.85)+.5+uAdj[0]*.45; c*=vec3(1.+uAdj[5]*.28+uAdj[9]*.12,1.+uAdj[5]*.02-uAdj[9]*.24,1.-uAdj[5]*.28+uAdj[9]*.12);
  float l=clamp(lum(c),0.,1.); c+=uAdj[2]*.55*l*(1.-l)*(1.-smoothstep(.1,.7,l))*3.+uAdj[2]*.12*(1.-smoothstep(0.,.4,l)); c+=uAdj[3]*.55*l*(1.-l)*smoothstep(.3,.9,l)*3.+uAdj[3]*.12*smoothstep(.6,1.,l);
  c=clamp(mix(vec3(lum(c)),c,1.+uAdj[4]),0.,1.);
  if(uAdj[10]!=0.) c=clamp(mix(vec3(lum(c)),c,1.+uAdj[10]*1.6*(1.-satC(c))),0.,1.);
  if(uAdj[15]!=0.){ float a=uAdj[15]*3.14159265; vec3 k=vec3(.57735); c=clamp(c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)),0.,1.); }
  if(uCvOn==1) c=CURVES(c,uCv,1.); if(uAdj[11]>0.) c=mix(c,vec3(.22)+c*.62,uAdj[11]);
  return uNeg>.5?1.-c:c; }
float hgt(){ return max(uRes.x/uRes.y/uLA,1.)*uZoom; }
// do quadro pra dentro da camada (a mesma conta de place.js), ainda sem espelhar
vec2 inL(vec2 u){ vec2 p=rot(-uRot)*((u-.5-uPos)*vec2(uRes.x/uRes.y,1.)); vec2 q=p/(hgt()*vec2(uLA,1.)*uStr); q.x-=uWarp.x*q.y*uStr.y/(uLA*uStr.x); q.y-=uWarp.y*q.x; q/=max(.05,1.+dot(uWarp.zw,q)); q.y-=uBend*(1.-4.*q.x*q.x); return q; }
// o quanto a camada cobre o ponto u
float cover(vec2 u,float lod){ vec2 q=inL(u); vec2 k=step(uCrop.xy,q+.5)*step(q+.5,1.-uCrop.zw); q=q*uFlip+.5; vec2 e=step(vec2(0.),q)*step(q,vec2(1.)); float a=textureLod(uL,q,lod).a*e.x*e.y*k.x*k.y;
  if(uKey>0.) a*=textureLod(uCut,q,0.).r; if(uKt.x>0.) a*=keyed(textureLod(uL,q,lod).rgb); if(uMk==1) a*=smoothstep(.3,.7,textureLod(uMsk,q,0.).r);
  if(uShape>=0){ vec2 g=(u-.5-uPos)*vec2(uRes.x/uRes.y,1.)/(min(uRes.x/uRes.y,1.)*min(1.,uZoom)*.94); a*=any(greaterThan(abs(g),vec2(.5)))?0.:smoothstep(uCov[uShape]+.004,uCov[uShape]-.004,icon(g+.5,uShape)); } return a; }
void main(){
  vec3 base=uFirst==1?uBg:S(vUv).rgb; float asp=uRes.x/uRes.y; vec2 u=vUv+textureLod(uPush,vUv,0.).rg;
  float h=hgt(); vec2 q=inL(u); vec2 cq=step(uCrop.xy,q+.5)*step(q+.5,1.-uCrop.zw); vec2 mid=q; q=q*uFlip+.5;
  float th=float(textureSize(uL,0).y), px=th/(uRes.y*h*min(uStr.x,uStr.y)); float lo=max(0.,log2(max(px,1e-3))); vec4 t=textureLod(uL,q,lo);
  // desfoque e nitidez: a média em volta, em medida da foto
  if(uAdj[6]!=0.||uAdj[7]>0.){ float R=uAdj[7]>0.?uAdj[7]*uAdj[7]*.07+.001:.004; vec2 rr=vec2(R/uLA,R); float bl=max(lo,log2(max(1.,R*th*.45))); vec4 m=vec4(0.); for(int i=0;i<16;i++){ float f=float(i)+.5, r=sqrt(f/16.), an=f*2.39996; m+=textureLod(uL,q+vec2(cos(an),sin(an))*r*rr,bl); } m/=16.; if(uAdj[7]>0.) t=m; if(uAdj[6]>0.) t.rgb=clamp(t.rgb+(t.rgb-(uAdj[7]>0.?textureLod(uL,q,bl+2.):m).rgb)*uAdj[6]*2.2,0.,1.); }
  // textura: o contraste entre o ponto e a região em volta
  if(uAdj[12]!=0.){ float bl=max(lo,log2(max(1.,th*.03))); vec2 e2=vec2(.022/uLA,.022); vec3 m=(textureLod(uL,q+e2,bl).rgb+textureLod(uL,q-e2,bl).rgb+textureLod(uL,q+vec2(e2.x,-e2.y),bl).rgb+textureLod(uL,q+vec2(-e2.x,e2.y),bl).rgb)*.25; float g=lum(t.rgb); t.rgb=clamp(t.rgb+(g-lum(m))*uAdj[12]*1.5*(1.-abs(2.*g-1.)*.6),0.,1.); }
  // na beirada da folha, a conta quebrada deixava um fio de fundo aparecer
  vec2 rim=any(lessThan(min(vUv,1.-vUv)*uRes,vec2(1.6)))?1.5/(uRes.y*h*vec2(uLA,1.)*uStr):vec2(0.);
  vec2 e=step(-rim,q)*step(q,1.+rim); float a=t.a*e.x*e.y*cq.x*cq.y; vec3 c=t.a>0.?t.rgb/max(t.a,.004):t.rgb;
  if(uKey>0.) a*=textureLod(uCut,q,0.).r;
  // o reflexo do pano na beirada: baixa o canal que manda na cor tirada
  if(uKt.x>0.){ a*=keyed(c); if(uKc.g>=max(uKc.r,uKc.b)) c.g=min(c.g,max(c.r,c.b)); else if(uKc.b>=max(uKc.r,uKc.g)) c.b=min(c.b,max(c.r,c.g)); }
  if(uMk==1) a*=smoothstep(.3,.7,textureLod(uMsk,q,0.).r);
  if(uHole==1){ a=1.-a; c=uHoleC; }
  if(uMaskOut==1&&uShape<0){ outC=vec4(vec3(a),1.); return; }
  c=lev(c); if(uAdj[14]!=0.){ float v=smoothstep(.25,.78,length(mid)); c=uAdj[14]>0.?c*(1.-v*uAdj[14]):mix(c,vec3(1.),-v*uAdj[14]); }
  if(uAdj[13]>0.){ vec2 g=floor(vUv*uRes/max(1.,uU*1.3)); float n=hash(g)+hash(g+71.)-1.; float l=lum(c); c=clamp(c+n*uAdj[13]*.42*(.35+2.6*l*(1.-l)),0.,1.); }
  if(uShape>=0){ vec2 g=(vUv-.5-uPos)*vec2(asp,1.)/(min(asp,1.)*min(1.,uZoom)*.94); float v=icon(g+.5,uShape); a*=smoothstep(uCov[uShape]+.004,uCov[uShape]-.004,v); if(any(greaterThan(abs(g),vec2(.5)))) a=0.; }
  if(uMaskOut==1){ outC=vec4(vec3(a),1.); return; }
  float inside=uClip==1?textureLod(uClipT,vUv,0.).r:1.;
  // sombra ou brilho por baixo, e contorno em volta do que a camada mostra
  if(uSh.w>0.){ float s=0.; vec2 rr=vec2(uSh.z/asp,uSh.z); float bl=max(lo,log2(max(1.,uSh.z/h*th*.35))); for(int i=0;i<24;i++){ float f=float(i)+.5,an=f*2.39996; s+=cover(vUv-uSh.xy+vec2(cos(an),sin(an))*sqrt(f/24.)*rr,bl); } s=min(1.,s/24.)*uSh.w; base=mix(base,uShC,s*uOp*inside*(1.-a*step(.999,uOp))); }
  if(uSk>0.){ float s=0.; for(int i=0;i<32;i++){ float an=float(i)*.19635, r=(i&1)==0?1.:.55; s=max(s,cover(vUv+vec2(cos(an)/asp,sin(an))*uSk*r,lo)); } c=mix(uSkC,c,a); a=max(a,s); }
  a*=inside;
  // xerox: só o traço da foto (o que é mais escuro que a volta), com a sujeira da máquina
  if(uBlend>=11&&uBlend<=13){
    vec2 g=vUv*uRes/uU; float m=lum(lev(textureLod(uL,q,max(0.,log2(float(textureSize(uL,0).y)/28.))).rgb)), l=lum(c)+(noise(g*.7)-.5)*.13;
    float ink=smoothstep(.0,.05,m*.9-l-.02)*a; ink*=1.-smoothstep(.70,.78,noise(g*.035+3.))*step(.35,noise(g*.55)); ink=max(ink,step(.9985,hash(floor(g/1.4)))*a);
    if(uBlend==13){ vec2 w=abs(vUv-vec2(.5,.53))-vec2(.37,.235); base=max(w.x,w.y)<0.?base:mix(uLight,mix(uLight,uDark,.16),step(.86,noise(g*.8))*.6); if(max(w.x,w.y)<0.) ink=0.; }
    outC=vec4(mix(base,uBlend==12?uLight:uDark,ink*uOp),1.); return;
  }
  bool dark=uBlend==1||uBlend==4; if(uTint==1){ float l=lum(c); c=dark?mix(uInk,vec3(1.),l):uBlend==0?mix(uInk*.08,uInk,l):uInk*l; }
  vec3 o=uBlend<7||uBlend>13?blendBy(base,c,uBlend):c;
  float k=uOp;
  // cruzar com a de baixo em vez de só cobrir
  if(uBlend==7){ float e=1./60., lv=log2(float(textureSize(uL,0).y)/60.); vec2 g=vec2(lum(textureLod(uL,q+vec2(e,0.),lv).rgb)-lum(textureLod(uL,q-vec2(e,0.),lv).rgb),lum(textureLod(uL,q+vec2(0.,e),lv).rgb)-lum(textureLod(uL,q-vec2(0.,e),lv).rgb)); o=S(vUv-(g*.55+(lum(textureLod(uL,q,lv).rgb)-.5)*.16)*uOp).rgb; k=1.; }
  else if(uBlend==8) k*=smoothstep(.56,.4,lum(base)); else if(uBlend==9) k*=smoothstep(.44,.6,lum(base));
  else if(uBlend==10){ float s=min(uRes.x,uRes.y)/5.; vec2 px=vUv*uRes, id=floor(px/s); int L=int(hash(id+3.)*float(max(1,uIn))); vec2 f=rot(floor(hash(id*1.9)*4.)*1.5707963)*(fract(px/s)-.5); float v=icon(f+.5,L); float m=clamp((uCov[L]-v)*s*.9+.5,0.,1.); k*=mod(id.x+id.y,2.)<.5?m:1.-m; }
  outC=vec4(mix(base,o,a*k),1.);
}`;

// a prancha do blueprint: uma imagem pronta por cima de tudo
export const SHEET = `
uniform sampler2D uL;
void main(){ vec4 o=textureLod(uL,vUv,0.); outC=vec4(S(vUv).rgb*(1.-o.a)+o.rgb,1.); }`;
// A camada sem o que ela não usa (desfoque, sombra, contorno, mistura, forma):
// a mesma conta, com os controles parados em zero. O compilador joga o resto fora
const FLAT = [[/uAdj\[(6|7|12)\]/g, '0.'], [/uSh\.w/g, '0.'], [/uSk\b/g, '0.'], [/uBlend\b/g, '0'], [/uShape(?=[<>])/g, '(-1)'], [/uShape\b/g, '0']];
export const LAYER_LITE = LAYER.split('\n').map((l) => (l.startsWith('uniform ') ? l : FLAT.reduce((s, [a, b]) => s.replace(a, b), l))).join('\n');
// o Pontilhar num jeito de cor só: a busca pelo melhor par só entra onde é usada
export const ditherFor = (cm) => DITHER.replace(/uP\[3\]/g, cm + '.');

// ---- fotos de exemplo: desenhadas na hora, sem arquivo e sem foto de ninguém ----
// uma bola de vidro preto: brilho duro, reflexo de janela e a luz que vaza na borda
const BALL = `vec3 ball(vec2 q,vec3 rimA,vec3 rimB){ float r=length(q); vec3 N=vec3(q,sqrt(max(0.,1.-r*r))); vec3 c=vec3(.012,.012,.02);
    float f=pow(1.-N.z,2.6); c+=f*mix(rimA,rimB,smoothstep(-.5,.6,N.y*.8-N.x*.6))*1.15;
    c+=vec3(.07,.05,.1)*smoothstep(.05,0.,abs(r-.56))*smoothstep(.2,-.9,N.y-N.x*.4)*.9; c+=vec3(.02,.045,.075)*smoothstep(.34,.3,r);
    vec2 h=mat2(.8,.6,-.6,.8)*(q-vec2(-.27,.3)); c=mix(c,vec3(1.,.98,.9),smoothstep(1.06,.94,length(h/vec2(.105,.19))));
    vec2 g=mat2(.8,.6,-.6,.8)*(q-vec2(.34,-.42)); c+=vec3(.5,.55,.6)*smoothstep(1.2,.5,length(g/vec2(.05,.1)))*.8;
    float w=length(q-vec2(-.1,.12)); c+=vec3(.7,.75,.8)*.5*smoothstep(.86,.8,length(q))*smoothstep(.70,.76,length(q))*smoothstep(.55,.95,dot(normalize(q),vec2(-.75,.66))); return c; }`;
const SCENE = {
  lens: `${BALL}
  vec3 scene(vec2 p){
    p=mat2(.955,-.296,.296,.955)*p*1.34; vec2 q=p-vec2(-.02,-.06);
    vec3 body=mix(vec3(.1,.42,.66),vec3(.36,.76,.96),smoothstep(-1.1,1.1,p.y*.7-p.x*.5));
    float e=length(q/vec2(.84,.66)); float side=dot(normalize(q+1e-4),vec2(.62,-.78));
    vec3 c=body; c*=1.-.5*exp(-max(0.,e-1.)*7.)*smoothstep(-.5,.9,side); c+=.22*exp(-max(0.,e-1.)*16.)*smoothstep(.1,1.,-side);
    // a cava em volta da lente: vermelha, acesa do lado que pega luz
    if(e<1.){ float d=smoothstep(.45,1.,e); vec3 red=mix(vec3(.2,.02,.03),vec3(.95,.24,.15),smoothstep(-.7,.8,side)*.75+.3*d); c=red*(.28+.85*d); c=mix(c,vec3(1.,.93,.78),smoothstep(.9,1.,e)*smoothstep(.35,.95,side)); c*=1.-.75*smoothstep(1.,.86,e)*smoothstep(.93,1.,e)*smoothstep(.2,-.6,side); }
    vec2 b=(q-vec2(.03,.02))/.47; float r=length(b); c*=1.-.85*exp(-max(0.,r-1.)*6.)*smoothstep(-.9,.7,dot(normalize(b+1e-4),vec2(.5,-.86))+.4);
    if(r<1.) c=ball(b,vec3(.95,.28,.16),vec3(.2,.55,.8));
    // a janelinha do flash
    vec2 k=mat2(.9,.43,-.43,.9)*(p-vec2(.44,.93)); float m=length(k/vec2(.42,.17)); vec3 fl=mix(vec3(.75,.12,.09),vec3(1.,.4,.24),smoothstep(-.3,.3,k.x+k.y)); fl=mix(fl,vec3(1.,.95,.8),smoothstep(.62,.55,length((k-vec2(.24,0.))/vec2(.17,.14)))); c*=1.-.4*exp(-max(0.,m-1.)*5.)*smoothstep(.2,-.3,k.y); c=mix(c,fl,smoothstep(1.02,.98,m));
    // a quina da caixa
    float l=p.y+1.06+.12*p.x; c=mix(c,vec3(.93,.25,.16)*(.55+.5*smoothstep(-.4,0.,l)),smoothstep(.008,-.008,l)); c*=1.-.6*exp(-abs(l)*40.);
    return clamp(c,0.,1.); }`,
  wheel: `${BALL}
  vec3 scene(vec2 p){
    p-=vec2(.02,.03); float r=length(p),a=atan(p.y,p.x+1e-6); vec3 K=vec3(.035),R=vec3(.93,.26,.17),B=vec3(.2,.62,.88),W=vec3(.96,.94,.78);
    if(r<.40) return ball(p/.40,vec3(.93,.3,.2),vec3(.25,.6,.85));
    // roda de peças do Azulejo: a casa cresce junto com o raio e continua quadrada
    float n=20.; float u=log(r/.40)*n/6.2831853; float ring=floor(u); float v=(a+ring*.157)*n/6.2831853; vec2 f=vec2(fract(u),fract(v)); float id=floor(v); float o=mod(id,2.);
    float k=mod(ring,4.); float s; vec3 A,C;
    if(k<1.){ s=step(f.y,f.x); A=W; C=K; } else if(k<2.){ s=step(length(f-vec2(0.,o)),1.); A=R; C=K; } else if(k<3.){ s=step(abs(f.x-.5)+abs(f.y-.5),.5); A=B; C=K; } else { s=step(f.x,o>.5?f.y:1.-f.y); A=R; C=B; }
    vec3 c=mix(C,A,s); float g=.62+.5*smoothstep(-1.,1.,dot(p/max(r,.01),vec2(-.6,.8))*.7+.2*r); c*=g; c*=1.-.8*exp(-(r-.40)*9.); return clamp(c,0.,1.); }`,
  eye: `vec3 scene(vec2 p){
    p.x*=.92; p.y+=.02; float x=p.x; float top=.44*pow(max(0.,1.-pow(abs(x+.06)/.98,2.2)),.8), bot=-.33*pow(max(0.,1.-pow(abs(x-.05)/.98,2.)),.9);
    float n=fb(p*9.), n2=fb(p*30.); vec3 skin=mix(vec3(.45,.24,.17),vec3(.93,.68,.53),smoothstep(-1.,.9,p.y*.5+p.x*.45+n*.5)); skin*=.86+.2*n2;
    float fold=abs(p.y-(top*1.16+.17)); skin*=1.-.6*exp(-fold*22.)*smoothstep(1.05,.5,abs(x)); skin*=1.-.45*exp(-abs(p.y-top)*9.)*step(top,p.y); skin*=1.-.3*exp(-abs(p.y-bot)*14.)*step(p.y,bot);
    // sobrancelha
    float by=.86-.24*x*x+.08*x; float bw=.085*smoothstep(-1.05,-.6,x)*smoothstep(1.1,.2,x); float hair=ns(vec2(x*55.+p.y*26.,p.y*7.)); skin=mix(skin,vec3(.09,.05,.04),smoothstep(bw,bw*.25,abs(p.y-by))*(.55+.45*hair));
    vec3 c=skin;
    if(p.y<top&&p.y>bot&&abs(x)<.98){ vec2 e=p-vec2(-.02,.05); float r=length(e); c=vec3(.93,.9,.87)*(1.-.45*smoothstep(.35,1.,abs(x)))*(1.-.18*fb(p*vec2(5.,22.)));
      if(r<.385){ float a=atan(e.y,e.x+1e-6); float f=ns(vec2(a*14.,r*5.))*.6+ns(vec2(a*34.,r*9.))*.4; vec3 ir=mix(vec3(.05,.2,.42),vec3(.35,.78,.86),f*smoothstep(.39,.2,r)+.1); ir=mix(ir,vec3(.95,.62,.2),smoothstep(.24,.14,r)*.7); ir*=smoothstep(.39,.33,r)*.9+.1; c=ir; c=mix(c,vec3(.015),smoothstep(.16,.145,r)); }
      c*=smoothstep(0.,.2,top-p.y)*.75+.25; c+=smoothstep(.075,.05,length(e-vec2(-.13,.13)))+.5*smoothstep(.04,.02,length(e-vec2(.12,-.12))); }
    // cílios
    float k=x*24.; for(int i=-1;i<2;i++){ float id=floor(k)+float(i); float h=fract(sin(id*12.9)*4375.5); float bx=(id+.5+h*.5)/24.; float ty=.44*pow(max(0.,1.-pow(abs(bx+.06)/.98,2.2)),.8); float l=.2+.13*h; float s=(p.y-ty)/l; if(s>0.&&s<1.&&abs(bx)<.96){ float cx=bx+(bx*.42+.03)*s*s*l*3.2; c=mix(c,vec3(.03,.02,.02),smoothstep(.013*(1.-s)+.004,0.,abs(x-cx))); } }
    c*=1.-.95*exp(-abs(p.y-top)*46.)*step(abs(x),.97); return c; }`,
  flower: `vec3 scene(vec2 p){
    vec3 c=mix(vec3(.02,.07,.07),vec3(.1,.27,.2),fb(p*2.+3.)); p-=vec2(.03,.02); float r=length(p),a=atan(p.y,p.x+1e-6);
    for(int i=0;i<7;i++){ float f=float(i); float R=1.02-f*.135; float N=9.-f*.6; float t=a+f*1.13+.12*sin(a*3.+f); float w=fract(t*floor(N)/6.2831853+.5)-.5; float id=floor(t*floor(N)/6.2831853+.5); float edge=R*(1.-1.15*w*w*2.2)*(.95+.07*sin(id*7.1+f)); 
      float d=edge-r; if(d>0.){ float s=r/edge; float curl=smoothstep(.62,1.,s); vec3 pet=mix(vec3(.5,.03,.08),vec3(.98,.36,.24),pow(s,1.4)); pet=mix(pet,vec3(1.,.82,.68),curl*.75*(1.-abs(w)*1.5)); pet*=.72+.28*cos(w*5.)+.12*sin(w*70.)*(1.-s); pet*=.55+.6*smoothstep(-.9,.9,cos(a-2.2)*s); c=pet*smoothstep(0.,.02,d); } else c*=1.-.55*exp(d*16.); }
    if(r<.17){ float g=ns(p*70.); c=mix(vec3(.55,.28,.03),vec3(1.,.87,.32),g)*(1.1-r*3.); } return c; }`,
  marbles: `vec3 scene(vec2 p){
    vec3 ro=vec3(0.,1.15,-4.2), rd=normalize(vec3(p.x*.72,p.y*.72-.24,1.7)); vec3 L=normalize(vec3(-.65,.95,-.6)); vec3 c=mix(vec3(.96,.8,.62),vec3(.24,.42,.62),smoothstep(-.3,.5,rd.y)); float tb=1e9; int hit=-1; vec3 N,P;
    vec4 s[6]; s[0]=vec4(-.78,.02,.5,.92); s[1]=vec4(.88,-.22,-.1,.68); s[2]=vec4(.12,-.52,-1.05,.38); s[3]=vec4(.62,.95,1.2,.62); s[4]=vec4(-1.3,-.6,-.8,.3); s[5]=vec4(-.28,1.32,.7,.36);
    for(int i=0;i<6;i++){ vec3 o=ro-s[i].xyz; float b=dot(o,rd),d=b*b-dot(o,o)+s[i].w*s[i].w; if(d>0.){ float t=-b-sqrt(d); if(t>0.&&t<tb){tb=t;hit=i;} } }
    float tf=(-.9-ro.y)/rd.y; bool fl=tf>0.&&tf<tb; if(fl){ P=ro+rd*tf; N=vec3(0.,1.,0.); c=mix(vec3(.9,.86,.78),vec3(.72,.3,.2),step(.5,fract((floor(P.x*1.2)+floor(P.z*1.2))*.5))); }
    if(!fl&&hit>=0){ P=ro+rd*tb; for(int i=0;i<6;i++) if(i==hit) N=normalize(P-s[i].xyz); c=hit==0?vec3(.86,.2,.14):hit==1?vec3(.12,.42,.75):hit==2?vec3(.96,.9,.72):hit==3?vec3(.95,.63,.12):hit==4?vec3(.08):vec3(.92,.93,.95); if(hit==1||hit==5) c*=.6+.4*step(0.,sin(N.y*16.+N.x*5.)); }
    if(fl||hit>=0){ float sh=1.,ao=1.; for(int i=0;i<6;i++){ if(!fl&&i==hit) continue; vec3 o=P+N*.01-s[i].xyz; float b=dot(o,L),d=b*b-dot(o,o)+s[i].w*s[i].w; if(d>0.&&-b+sqrt(d)>0.) sh=min(sh,1.-smoothstep(0.,.1,d)); float l=length(o); ao*=1.-.8*max(0.,dot(N,-o/l))*pow(s[i].w/l,2.); }
      float df=max(0.,dot(N,L))*sh; vec3 h=normalize(L-rd); c*=(.2+.12*N.y)*ao+df*.95; if(!fl) c+=pow(max(0.,dot(N,h)),70.)*sh+.22*pow(1.-max(0.,dot(N,-rd)),3.)*vec3(.7,.85,1.); if(fl) c=mix(c,vec3(.9,.77,.62),smoothstep(5.,14.,tf)); }
    return pow(clamp(c,0.,1.),vec3(.88)); }`,
  dunes: `vec3 scene(vec2 p){
    vec3 c=mix(vec3(.98,.72,.42),vec3(.16,.3,.5),smoothstep(-.1,1.1,p.y)); float sd=length(p-vec2(.36,.44)); c=mix(c,vec3(1.,.95,.8),smoothstep(.285,.275,sd)); c+=vec3(.4,.2,.08)*exp(-sd*2.6);
    for(int i=0;i<6;i++){ float f=float(i); float s=1.-f*.09; float x=p.x*(1.5-f*.16)+f*2.7; float h=.22-f*.21+.24*sin(x*1.4+f*1.9)+.1*sin(x*3.1+f)+.02*fb(vec2(x*5.,f)); float sl=.336*cos(x*1.4+f*1.9)+.31*cos(x*3.1+f); 
      if(p.y<h){ float d=h-p.y; float ridge=smoothstep(-.12,.16,sl+.42*sin(d*4.+x*1.3)*exp(-d*1.6)); vec3 lit=mix(vec3(.98,.62,.3),vec3(.93,.4,.2),f/6.), dk=mix(vec3(.42,.2,.26),vec3(.1,.05,.12),f/6.); c=mix(dk,lit,ridge); c*=.9+.16*sin((d*70.+sin(x*7.)*3.)*s)*exp(-d*2.)+.08*ns(p*180.); c=mix(c,vec3(.98,.7,.45),(1.-f/6.)*.35); } }
    return clamp(c,0.,1.); }`,
  cloth: `vec3 scene(vec2 p){
    vec2 e=vec2(.004,0.); 
    #define H(q) fold(q)
    float h=H(p),hx=H(p+e.xy)-h,hy=H(p+e.yx)-h; vec3 N=normalize(vec3(-hx,-hy,e.x*1.5)); vec3 L=normalize(vec3(-.5,.75,.55)); float d=max(0.,dot(N,L)); float s=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),26.); vec3 c=mix(vec3(.05,.07,.24),vec3(.2,.5,.95),d); c=mix(c,vec3(.95,.3,.25),smoothstep(.35,.75,fb(p*1.1+7.))*.85*(.35+d)); return clamp(c*(.35+.9*d)+s*vec3(.95,.9,.8)*.85,0.,1.); }`,
};
// o olho fica por último: é a mais antiga, e links guardados ainda usam
// as cenas do Kata são imagens prontas (samples/); lente, bolas e dunas são
// desenhadas na hora. Roda, olho, flor e tecido saíram da lista, mas continuam
// aqui: peça antiga da Galeria ou de um link abre igual
export const PICTURES = ['blocks', 'mural', 'maze', 'cube', 'waves'];
export const SAMPLES = [...PICTURES, 'lens', 'marbles', 'dunes'];
export const sampleFrag = (id) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 outC;
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y); }
float fb(vec2 p){ float r=0.,a=.5; for(int i=0;i<4;i++){ r+=a*ns(p); p=p*2.03+7.1; a*=.5; } return r; }
float fold(vec2 q){ q=mat2(.8,.6,-.6,.8)*q; float w=ns(q*1.3)*2.2; return .16*sin(q.x*7.+w*3.+q.y*1.5)+.07*sin(q.x*15.-w*4.+q.y*3.)+.1*ns(q*2.4+w); }
${SCENE[id]}
void main(){ vec2 p=vUv*2.-1.; vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=scene(p+(vec2(float(i&1),float(i>>1))-.5)*.0011); outC=vec4(c*.25,1.); }`;
