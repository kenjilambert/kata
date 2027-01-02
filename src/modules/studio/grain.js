// Pontos que seguem a foto, e os efeitos de tempo. Aqui o ponto não cobre a
// imagem: o lugar, o tamanho ou a direção dele saem dela. Tudo em medida de
// ponto (g) ou de casa (4 pontos), nunca em pixel, pra o PNG grande sair igual
// à tela. O tempo só entra como ângulo (uPh), então o vídeo emenda.

// somar uma onda, linhas, um vórtice, o contorno ou um texto escondido à conta
// de qualquer pontilhado. Devolve de -1 a 1. O mesmo cálculo existe em
// modField (dither.js), pros padrões que rodam no processador.
export const MOD_GLSL = `
uniform sampler2D uHide; uniform int uM; uniform float uMa,uMs;
float modAt(vec2 px){
  if(uM==0) return 0.; vec2 p=vec2(px.x,uRes.y-px.y)/(uU*uMs); float ph=uMv>0.?uPh:0.;
  if(uM==1) return sin(p.y*6.2831853+1.6*sin(p.x*2.1)+ph);
  if(uM==2) return abs(fract((p.x+p.y)*.7071+ph/6.2831853)*2.-1.)*2.-1.;
  if(uM==3){ vec2 q=(px-uC*uRes)/(uU*uMs); return sin(length(q)*6.2831853-atan(q.y,q.x+1e-6)*3.-ph); }
  if(uM==4) return sin(lum(SL(px/uRes,log2(max(1.,uU*9.))).rgb)*uMs*.9+ph);
  return textureLod(uHide,px/uRes,0.).r*2.-1.;
}
`;

export const GRAIN_GLSL = `
vec3 at(vec2 px,float l){ return SL(px/uRes,l).rgb; }
float tn(vec2 px,float l){ return clamp(lum(at(px,l)),0.,1.); }
float bl(vec2 p){ return texelFetch(uNoise,ivec2(mod(floor(p),64.)),0).r*.996+.002; }
vec2 slope(vec2 px,float r){ float l=log2(max(1.,r)); float c=tn(px,l); return vec2(tn(px+vec2(r,0.),l)-c,tn(px+vec2(0.,r),l)-c); }
// th de 0 a 1 decide entre a cor de baixo e a de cima; perto de uma cor pura fica chapado
vec3 ink(vec3 c,float th,vec2 px){
  th=clamp(th,.002,.998); float n=float(max(1,uRn-1)), x=clamp(clamp(lum(c),0.,1.)*n+modAt(px)*uMa*.55,0.,n-.0001); int k=int(x);
  float f=clamp((x-float(k)-.5)/max(.02,1.-uP[3]*.01)+.5,0.,1.); return uRamp[min(uRn-1,f>th?k+1:k)];
}
#define G max(1.,floor(uP[0]*uU+.5))
#define FORCE (uP[1]*.01)
`;

// os quadros de antes: hist(uv, k) = k passos atrás. Numa foto parada não tem
// antes, então a imagem anda um pouco pro lado e o efeito aparece do mesmo jeito
export const HIST_GLSL = `
precision highp sampler2DArray;
uniform sampler2DArray uHist; uniform int uHead,uHistOn;
vec3 hist(vec2 uv,float k){
  if(uHistOn==0) return SL(uv+vec2(k*.011,k*.003*sin(uv.x*9.)),0.).rgb;
  k=clamp(k,0.,11.); int a=int(k); vec3 x=textureLod(uHist,vec3(uv,float((uHead-a+24)%12)),0.).rgb; int b=min(11,a+1);
  return mix(x,textureLod(uHist,vec3(uv,float((uHead-b+24)%12)),0.).rgb,k-float(a));
}
`;

// pra onde cada pedaço andou entre dois quadros (Lucas-Kanade, do grosso pro
// fino). Onde a conta não explica a mudança (corte, piscada) dá zero, senão o
// quadro inteiro escorreria
export const FLOW = HIST_GLSL + `
float hl(vec2 u,int k,float l){ return lum(textureLod(uHist,vec3(clamp(u,.002,.998),float((uHead-k+24)%12)),l).rgb); }
void main(){
  vec2 v=vec2(0.); float ok=0.; vec2 px=1./vec2(textureSize(uHist,0).xy);
  for(int s=0;s<3;s++){
    float l=float(4-s); vec2 e=px*exp2(l); float a=0.,b=0.,c=0.,p=0.,q=0.,r0=0.,r1=0.;
    for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 u=vUv+vec2(float(i),float(j))*e;
      float gx=(hl(u+vec2(e.x,0.),0,l)-hl(u-vec2(e.x,0.),0,l))*.5, gy=(hl(u+vec2(0.,e.y),0,l)-hl(u-vec2(0.,e.y),0,l))*.5, d=hl(u,0,l)-hl(u-v,2,l);
      a+=gx*gx; b+=gx*gy; c+=gy*gy; p+=gx*d; q+=gy*d; r0+=abs(hl(u,0,l)-hl(u,2,l)); r1+=abs(d); }
    a+=.0008; c+=.0008; float det=a*c-b*b; vec2 st=-vec2(c*p-b*q,a*q-b*p)/det; v+=clamp(st,-2.,2.)*e; ok=r0/25.-.35*r1/25.; }
  v*=smoothstep(.008,.03,ok); outC=vec4(clamp(v/.25,-1.,1.)*.5+.5,0.,1.);
}`;

export const GRAIN_FX = {
  dust: `vec4 fx(vec2 uv){ vec2 px=uv*uRes; float g=G, s=g*20., lim=mix(.3,.04,FORCE), sd=uP[7]*3.7;
    for(int i=0;i<6;i++){ vec2 id=floor(px/s), c=(id+.5)*s; float a=tn(c,0.), lo=a, hi=a;
      for(int j=0;j<4;j++){ float b=tn(c+(vec2(float(j&1),float(j>>1))-.5)*s*.95,0.); lo=min(lo,b); hi=max(hi,b); }
      if(hi-lo<lim&&hash(id+float(i)*57.+sd)>.2) return vec4(ink(at(c,log2(max(1.,s*.25))),bl(id+float(i)*13.+floor(sd)),c),1.);
      if(s*.5<g*2.) break; s*=.5; }
    return vec4(ink(at((floor(px/g)+.5)*g,log2(g)),bl(px/g),px),1.); }`,
  hair: `vec4 fx(vec2 uv){ float g=G, len=g*4.*mix(3.,14.,FORCE), r=max(2.,g*4.8); vec2 px=(floor(uv*uRes/g)+.5)*g, tip=px; float acc=bl(px/g), n=1., sd=uP[7]*1.3; vec2 rest=vec2(cos(sd),sin(sd))*.012;
    for(int k=0;k<2;k++){ vec2 p=px, last=vec2(0.);
      for(int i=0;i<14;i++){ vec2 e=slope(p,r); vec2 d=normalize(vec2(-e.y,e.x)+rest); if(k==1) d=-d; if(i>0&&dot(d,last)<0.) d=-d; last=d; p+=d*len/14.; acc+=bl(p/g); n+=1.; }
      if(k==0) tip=p; }
    float th=clamp(.5+(acc/n-.5)*5.5+uMv*.12*sin(uPh+px.x/r*.2),.004,.996); return vec4(ink(at(mix(px,tip,(th-.5)*.5),log2(g)),th,px),1.); }`,
  cuts: `vec4 fx(vec2 uv){ vec2 px=vec2(uv.x,1.-uv.y)*uRes, a=vec2(0.), b=vec2(24.), q=px/uRes*24.; float h=1., sd=uP[7]*2.3; int cuts=int(mix(3.,9.,FORCE));
    for(int i=0;i<9;i++){ if(i>=cuts) break; vec2 s=b-a, real=s*uRes; if(i>2&&hash(vec2(h,7.+sd))<.16) break;
      bool x=hash(vec2(h,3.+sd))<(real.x>real.y?.8:.2); float k=mix(.25,.75,hash(vec2(h,1.+sd)));
      if(x){ float m=floor(a.x+s.x*k+.5); if(m<=a.x||m>=b.x) break; if(q.x<m){ b.x=m; h*=2.; } else { a.x=m; h=h*2.+1.; } }
      else { float m=floor(a.y+s.y*k+.5); if(m<=a.y||m>=b.y) break; if(q.y<m){ b.y=m; h*=2.; } else { a.y=m; h=h*2.+1.; } } }
    vec2 mid=(a+b)/48.*uRes; float z=hash(vec2(h,11.+sd)); z=z<.5?1.:z<.72?.5:z<.88?1.8:.3; vec2 jump=floor((vec2(hash(vec2(h,13.+sd)),hash(vec2(h,17.+sd)))-.5)*vec2(9.,4.))/24.;
    float gk=hash(vec2(h,19.+sd)), g=G*(gk<.45?1.:gk<.7?2.:gk<.88?4.:8.); vec2 id=floor(px/g);
    vec2 t=(((id+.5)*g-mid)*z+mid)/uRes+jump*step(.35,hash(vec2(h,23.+sd))); t=abs(mod(t+1.,2.)-1.); t.y=1.-t.y;
    float old=hash(vec2(h,29.+sd)); vec3 c=old<uP[8]*.01?hist(t,1.+floor(hash(vec2(h,31.))*11.)):SL(t,log2(max(1.,g*z))).rgb;
    return vec4(ink(c,bl(id+h*7.),vec2(px.x,uRes.y-px.y)),1.); }`,
  pull: `vec4 fx(vec2 uv){ int dr=int(uP[8]); bool vert=dr==1; vec2 px=uv*uRes, p=vert?px.yx:px, R=vert?uRes.yx:uRes; float g=G, bw=g*20., sd=uP[7]*2.9, band=floor(p.y/bw), wide=floor(band/3.); if(hash(vec2(wide,5.+sd))<.4) band=wide+500.;
    float h=hash(vec2(band,43.+sd)), beat=.75+.25*sin(uPh*step(.001,uMv)+hash(vec2(band,47.+sd))*6.2831853), k=1., x=(floor(p.x/g)+.5)*g/R.x;
    if(hash(vec2(band,53.+sd))<.45+FORCE*.5){ float sg=h<.5?-1.:1., piv=mix(.15,.85,hash(vec2(band,59.+sd))), past=(x-piv)*sg;
      if(past>0.){ float hold=FORCE*beat*mix(.6,1.,h), w=past/.16; x=piv+sg*.16*mix(w,w/(1.+w),hold); k=1.+floor(min(5.,w*hold*2.)); }
      x+=(h-.5)*.28*FORCE*beat; }
    vec2 t=vec2(clamp(x,.001,.999)*R.x,(floor(p.y/g)+.5)*g); return vec4(ink(at(vert?t.yx:t,log2(g)),bl(vec2(p.x/(g*k),p.y/g)),px),1.); }`,
  pore: `vec2 rel(vec2 px,float c,float r){ return px/c+slope(px,r)*FORCE*14.; }
  vec4 fx(vec2 uv){ vec2 px=uv*uRes; float c=G*4., r=c*3.; vec2 o=rel(px,c,r), ex=rel(px+vec2(c,0.),c,r)-o, ey=rel(px+vec2(0.,c),c,r)-o;
    // quanto o relevo estica aqui: a grade dobra ou se parte pra compensar
    float grow=clamp(max(length(ex),length(ey)),.25,4.), L=-log2(grow), lv=floor(L), fr=fract(L); vec2 q=o*exp2(lv+1.);
    float n=float(max(1,uRn-1)), x=clamp(clamp(lum(at(px,1.)),0.,1.)*n+modAt(px)*uMa*.55,0.,n-.0001); int k=int(x); float f=clamp((x-float(k)-.5)/max(.02,1.-uP[3]*.01)+.5,0.,1.); f=smoothstep(.03,.97,f);
    bool inv=f>.5; float cov=inv?1.-f:f, rr=sqrt(cov/(3.14159*(1.+3.*fr*fr)*.25))*(1.+.18*uMv*sin(uPh+x*5.)), on=0.; vec2 b=floor(q+.5);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 e=b+vec2(float(i),float(j)), ev=mod(e,2.); float R=rr*(ev.x+ev.y<.5?1.:fr); if(R<.02) continue;
      if(uP[8]>.5){ int s=int(hash(e+uP[7])*float(max(1,uIn))); vec2 t=(q-e)/(R*2.1)+.5; if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) on=max(on,step(icon(t,s),uCov[s])); }
      else on=max(on,step(length(q-e),R)); }
    if(inv) on=1.-on; return vec4(uRamp[min(uRn-1,on>.5?k+1:k)],1.); }`,
  // cada linha, coluna ou anel num instante diferente
  slit: `vec4 fx(vec2 uv){ int m=int(uP[0]); float k=m==0?1.-uv.y:m==1?uv.x:m==2?clamp(length((uv-uC)*uRes)/(.6*max(uRes.x,uRes.y)),0.,1.):1.-lum(SL(uv,3.).rgb); float st=uP[2]; if(st>0.) k=floor(k*(26.-st))/(26.-st); return vec4(hist(uv,k*11.*uP[1]*.01),1.); }`,
  // a pessoa aparece em vários momentos: fica o que mais mudou
  ghosts: `vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; float l=lum(c); int n=int(uP[0]); for(int i=1;i<12;i++){ if(i>n) break; float k=float(i)*11./float(n); vec3 h=hist(uv,k); float d=abs(lum(h)-l); float keep=smoothstep(.06,.16,d); bool take=uP[2]<.5?true:uP[2]<1.5?lum(h)>l:lum(h)<l; if(take) c=mix(c,h,keep*(1.-uP[1]*.01*float(i)/float(n))); } return vec4(c,1.); }`,
  // só quem se mexe borra
  smear: `vec4 fx(vec2 uv){ vec2 v=uHistOn==0?vec2(.05,.008)*smoothstep(.2,.7,lum(SL(uv,4.).rgb)):(textureLod(uAux,uv,2.).rg*2.-1.-.0039)*.25; float amt=uP[0]*.06; vec3 c=vec3(0.); float hold=uP[1]; vec3 b=SL(uv,0.).rgb; float len=length(v*uRes); if(len<uU*1.2) return vec4(b,1.);
    if(hold>.5){ float s=dot(uv*uRes,normalize(v)); float w=uU*34.; float f=fract(s/w); return SL(uv-v*amt*f*1.6,0.); }
    for(int i=0;i<20;i++) c+=SL(uv-v*amt*(float(i)/19.+hash(uv*uRes)*.05),1.).rgb; return vec4(c/20.,1.); }`,
};
