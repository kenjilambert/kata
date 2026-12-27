// Vinte efeitos que saíram da pesquisa de distorção e pontilhado, refeitos com
// as formas e as cores do Kata. O formato é o mesmo de effects.js.

const MIR = `vec4 MR(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); }
`;
// a cor do tema mais perto, e a cor do tema pra um tom
const INK = `int nearR(vec3 c){ int k=0; float b=9.; for(int i=0;i<8;i++){ if(i>=uRn) break; float e=distance(c,uRamp[i]); if(e<b){ b=e; k=i; } } return k; }
vec3 toneR(float t){ return uRamp[int(clamp(t,0.,.999)*float(max(1,uRn)))]; }
`;
import { HIST_GLSL as HISTORY } from './grain.js';
const LIGHT = `vec3 lightP(){ vec3 c=uPal[0]; for(int i=1;i<8;i++){ if(i>=uPn) break; if(lum(uPal[i])>lum(c)) c=uPal[i]; } return c; }
`;
// a célula de Voronoi mais perto: centro, distância até a beirada e o número
const VOR = `vec2 vC; float vE; vec2 vI; void vor(vec2 p,float sd){ vec2 g=floor(p),f=p-g; float b=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 o=vec2(float(i),float(j)); vec2 h=o+.1+.8*vec2(hash(g+o+sd),hash(g+o+sd+41.)); float e=dot(h-f,h-f); if(e<b){ b=e; vC=h; vI=g+o; } }
  vE=9.; for(int j=-2;j<3;j++) for(int i=-2;i<3;i++){ vec2 o=vec2(float(i),float(j)); vec2 h=o+.1+.8*vec2(hash(g+o+sd),hash(g+o+sd+41.)); vec2 w=h-vC; if(dot(w,w)>1e-4) vE=min(vE,dot(.5*(h+vC)-f,normalize(w))); } vC+=g; }
`;

export const NEW = ({ r, n, s, b, d }) => {
  const swap = n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1);
  const px = (k, a, e, min, max, def, lo, hi) => r(k, a, e, min, max, 1, def, 'px', lo, hi);
  return [
    // ---- distorcer ----
    {
      id: 'rings', g: 'bend', n: ['Discos girados', 'Turned discs'],
      p: [n('n', 'Discos', 'Discs', 2, 80, 1, 9, 4, 18), r('amt', 'Giro', 'Turn', 0, 400, 1, 45, '%', 15, 100), s('kind', 'Jeito', 'Style', [['Sorteado', 'Random'], ['Um pra cada lado', 'Alternating'], ['Escada', 'Staircase']], 0), r('shade', 'Sombra', 'Shade', 0, 100, 5, 35, '%', 0, 60), d()],
      glsl: `${MIR} vec4 fx(vec2 uv){ vec2 p=Q(uv); float x=length(p)*uP[0]*1.5, id=floor(x), f=fract(x); int m=int(uP[2]); float h=m==0?hash(vec2(id,uP[4]))*2.-1.:m==1?mod(id,2.)*2.-1.:id/uP[0]*1.4;
        float a=h*uP[1]*.0157+uMv*sin(uPh+id*.7)*.5; vec3 c=MR(iQ(rot(a)*p),0.).rgb; return vec4(c*(1.-uP[3]*.01*pow(1.-f,5.)),1.); }`,
    },
    {
      id: 'fold', g: 'bend', n: ['Dobradura', 'Paper folds'],
      p: [n('n', 'Dobras', 'Folds', 1, 12, 1, 4, 2, 7), r('open', 'Distância do centro', 'Distance from center', 0, 100, 1, 25, '%', 5, 50), r('shade', 'Sombra', 'Shade', 0, 100, 5, 45, '%', 20, 70), d()],
      glsl: `${MIR} vec4 fx(vec2 uv){ vec2 p=Q(uv); float k=1.; for(int i=0;i<12;i++){ if(float(i)>=uP[0]) break; float j=float(i); float a=hash(vec2(j*3.1,uP[3]))*6.2831853+uMv*sin(uPh+j)*.35; vec2 e=vec2(cos(a),sin(a)); float o=(hash(vec2(j*7.7,uP[3]+3.))*.9+.1)*uP[1]*.006; float t=dot(p,e)-o;
        if(t>0.){ p-=2.*t*e; k*=1.-uP[2]*.01*(.18+.45*exp(-t*26.)); } else k*=1.+uP[2]*.0016*exp(t*40.); } return vec4(clamp(MR(iQ(p),0.).rgb*k,0.,1.),1.); }`,
    },
    {
      id: 'droste', g: 'bend', n: ['Foto dentro da foto', 'Photo inside photo'], mip: true,
      p: [r('size', 'Cada cópia encolhe', 'Each copy shrinks', 15, 95, 1, 62, '%', 40, 80), n('arms', 'Voltas da espiral', 'Spiral arms', -6, 6, 1, 1, -2, 2), r('turn', 'Giro', 'Turn', 0, 360, 1, 0, '°'), r('zoom', 'Entrar na foto', 'Go into the photo', 0, 100, 1, 0, '%')],
      glsl: `vec4 fx(vec2 uv){ vec2 p=rot(radians(uP[2]))*Q(uv); float L=-log(1.-uP[0]*.01); float x=log(length(p)+1e-6), a=atan(p.y,p.x), k=uP[1]*L/6.2831853; vec2 w=vec2(x+k*a,a-k*x); w.x-=(uP[3]*.01+TURN*uPh/6.2831853)*L;
        vec2 q=exp(w.x)*vec2(cos(w.y),sin(w.y)); vec2 h=.5*uRes/max(uRes.x,uRes.y); float m=max(abs(q.x)/h.x,abs(q.y)/h.y); float c=floor(log(m)/L)+1.; q*=exp(-c*L); float lod=max(0.,log2(length(q)*sqrt(1.+k*k)/max(1e-4,length(p)))); return SL(q/h*.5+.5,lod); }`,
    },
    {
      id: 'crumple', g: 'bend', n: ['Papel amassado', 'Crumpled paper'],
      p: [r('amt', 'Força', 'Strength', 0, 400, 1, 60, '%', 25, 140), r('size', 'Tamanho', 'Size', 3, 100, 1, 26, '%', 12, 50), r('shade', 'Sombra', 'Shade', 0, 200, 5, 70, '%', 30, 120), d()],
      glsl: `${MIR}${VOR} vec4 fx(vec2 uv){ vec2 p=Q(uv), o=vec2(0.); float sh=0., z=100./uP[1]; for(int k=0;k<3;k++){ float w=k==0?1.:k==1?.5:.25; vor(p*z+noise(p*z*1.7)*.35,uP[3]*7.+float(k)*13.); float a=hash(vI+uP[3])*6.2831853+uMv*sin(uPh+hash(vI)*6.28)*.8; vec2 e=vec2(cos(a),sin(a)); float t=dot(p*z-vC,e); o+=e*(w*.6+t*w)/z; sh+=w*(dot(e,vec2(-.6,.8))*.55-.5*exp(-vE*22.)); z*=2.1; }
        vec3 c=MR(iQ(p+o*uP[0]*.0045),0.).rgb; return vec4(clamp(c*(1.+sh*uP[2]*.0065),0.,1.),1.); }`,
    },
    // ---- quebrar ----
    {
      id: 'mosh', g: 'break', n: ['Vídeo derretendo', 'Melting video'], mip: true,
      p: [r('amt', 'Força', 'Strength', 0, 500, 1, 70, '%', 30, 160), px('size', 'Bloco', 'Block', 2, 120, 18, 8, 40), r('bad', 'Blocos perdidos', 'Lost blocks', 0, 100, 1, 25, '%', 5, 50), r('res', 'A foto volta', 'Photo comes back', 0, 200, 5, 50, '%', 0, 100), d()],
      glsl: `${MIR} vec4 fx(vec2 uv){ float B=max(2.,uP[1]*uU), T=uP[4]*3.7; vec2 u=uv; for(int i=0;i<20;i++){ vec2 id=floor(u*uRes/B); vec2 c=(id+.5)*B/uRes; if(hash(id+T)<uP[2]*.004) id+=floor((hash(id+T+5.)-.5)*9.); vec2 q=Q(c)*3.2+T; float a=(noise(q)+.45*noise(q*2.7+9.))*8.6+uMv*sin(uPh)*.6; float g=smoothstep(.22,.6,noise(q*.8+31.)+.25*(lum(SL(c,log2(B)).rgb)-.4));
          vec2 v=floor(vec2(cos(a),sin(a))*4.+.5)/4.; u-=v*g*uP[0]*.00026*max(uRes.x,uRes.y)/uRes; }
        vec3 c=MR(u,0.).rgb; float hi=lum(S(uv).rgb)-lum(SL(uv,log2(B)).rgb); hi=floor(hi*7.+.5)/7.; return vec4(clamp(c+hi*uP[3]*.01,0.,1.),1.); }`,
    },
    {
      id: 'tear', g: 'break', n: ['Papel rasgado', 'Torn paper'],
      p: [n('n', 'Tiras', 'Strips', 2, 60, 1, 6, 3, 12), r('amt', 'Desencontro', 'Offset', 0, 300, 1, 40, '%', 15, 100), r('edge', 'Beirada de papel', 'Paper edge', 0, 100, 1, 30, '%', 10, 60), r('rough', 'Rasgo torto', 'Rough tear', 0, 200, 1, 60, '%', 20, 120), r('angle', 'Ângulo', 'Angle', 0, 180, 1, 8, '°'), d()],
      glsl: `${MIR}${LIGHT} float ln(float i,float x){ float s=uP[5]*3.1+i*17.; return i+(noise(vec2(x*4.,s))-.5)*uP[3]*.011+(noise(vec2(x*26.,s+5.))-.5)*uP[3]*.0022; }
        vec4 fx(vec2 uv){ vec2 p=rot(radians(-uP[4]))*Q(uv); float y=(p.y+.75)*uP[0]*.8, i=floor(y); if(y<ln(i,p.x)) i-=1.; else if(y>ln(i+1.,p.x)) i+=1.; float t=y-ln(i,p.x);
        float o=(hash(vec2(i,uP[5]))*2.-1.)*uP[1]*.006*(1.+uMv*.7*sin(uPh+i*2.1)); float w=uP[2]*.004*(.35+1.3*noise(vec2(p.x*34.,i*9.+uP[5]))); vec2 e=vec2(cos(radians(uP[4])),sin(radians(uP[4]))); vec3 c=MR(uv+e*o*max(uRes.x,uRes.y)/uRes,0.).rgb;
        float up=ln(i+1.,p.x)-y; c*=1.-.45*exp(-up*16.)*step(.5,uP[1]); if(t<w) c=lightP()*(.86+.14*noise(p*220.)); return vec4(c,1.); }`,
    },
    {
      id: 'shards', g: 'break', n: ['Estilhaço', 'Shards'],
      p: [r('size', 'Tamanho dos cacos', 'Shard size', 3, 100, 1, 24, '%', 10, 45), r('amt', 'Desencontro', 'Offset', 0, 400, 1, 50, '%', 20, 130), r('turn', 'Giro dos cacos', 'Shard turn', 0, 100, 1, 15, '%', 0, 50), r('gap', 'Vão', 'Gap', 0, 100, 1, 6, '%', 0, 20), d()],
      glsl: `${MIR}${VOR} vec4 fx(vec2 uv){ vec2 p=Q(uv); float z=100./uP[0]; vor(p*z,uP[4]*5.3); if(vE<uP[3]*.004) return vec4(uBg,1.); vec2 c=vC/z; float a=hash(vI+uP[4])*6.2831853, k=1.+uMv*.7*sin(uPh+a); vec2 q=c+rot((hash(vI+9.)-.5)*uP[2]*.0628*k)*(p-c)+vec2(cos(a),sin(a))*uP[1]*.0022*k; return MR(iQ(q),0.); }`,
    },
    {
      id: 'bits', g: 'break', n: ['Bits trocados', 'Swapped bits'],
      p: [s('kind', 'Conta', 'Math', [['Um ou outro', 'One or the other'], ['Os dois juntos', 'Both together'], ['Qualquer um', 'Either one'], ['Vira do avesso', 'Bits reversed']], 3), n('bits', 'Bits que entram', 'Bits used', 1, 8, 1, 3, 1, 5), r('dist', 'Distância', 'Distance', 0, 300, 1, 18, '%', 4, 60), r('angle', 'Direção', 'Direction', 0, 360, 1, 90, '°'), b('gray', 'Mantém as cores', 'Keep the colors', 0)],
      show: { dist: (v) => v.kind < 3, angle: (v) => v.kind < 3 },
      glsl: `${MIR} ivec3 I(vec3 c){ return ivec3(clamp(c,0.,1.)*255.+.5); } vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; float a=radians(uP[3])+TURN*uPh; vec2 o=vec2(cos(a),sin(a))*uP[2]*.005; vec3 e=MR(iQ(Q(uv)+o),0.).rgb; if(uP[4]>.5){ c=vec3(lum(c)); e=vec3(lum(e)); } int N=int(uP[1]), K=((1<<N)-1)<<(8-N); ivec3 A=I(c),B=I(e),R; int m=int(uP[0]);
        if(m==0) R=A^(B&K); else if(m==1) R=(A&~K)|((A&B)&K); else if(m==2) R=A|(B&K); else { R=ivec3(0); for(int i=0;i<8;i++){ int j=i<N?N-1-i:i; R|=((A>>(7-i))&1)<<(7-j); } }
        vec3 r=vec3(R)/255.; if(uP[4]>.5){ vec3 q=S(uv).rgb; float l=max(.02,lum(q)); r=q*r.r/l; r=mix(vec3(lum(r)),r,.9); } return vec4(clamp(r,0.,1.),1.); }`,
    },
    {
      id: 'weave', g: 'break', n: ['Trançado', 'Woven strips'],
      p: [n('n', 'Tiras', 'Strips', 2, 80, 1, 12, 5, 24), r('off', 'Foto fora do lugar', 'Photo out of place', 0, 300, 1, 35, '%', 10, 90), r('gap', 'Vão', 'Gap', 0, 80, 1, 8, '%', 0, 25), r('shade', 'Sombra', 'Shade', 0, 100, 5, 55, '%', 30, 80), r('angle', 'Ângulo', 'Angle', 0, 90, 1, 45, '°')],
      glsl: `${MIR} vec4 fx(vec2 uv){ mat2 R=rot(radians(uP[4])); vec2 p=R*Q(uv), g=p*uP[0], id=floor(g), f=fract(g)-.5; bool h=mod(id.x+id.y,2.)<.5; float G=.5-uP[2]*.005; bool ih=abs(f.y)<G, iv=abs(f.x)<G; if(!ih&&!iv) return vec4(uBg,1.); if(h&&!ih) h=false; else if(!h&&!iv) h=true; float o=uP[1]*.003*(1.+uMv*.8*sin(uPh));
        float lane=h?id.y:id.x; float k=(mod(lane,2.)*2.-1.)*o; vec2 q=p+(h?vec2(k,0.):vec2(0.,k)); float al=h?f.x:f.y, ac=h?f.y:f.x; bool top=mod(id.x+id.y,2.)<.5?h:!h; float s=top?.12*smoothstep(.2,.5,abs(ac)):.8; s+=top?.25*smoothstep(.3,.5,abs(al)):0.; return vec4(MR(iQ(q*R),0.).rgb*(1.-s*uP[3]*.01),1.); }`,
    },
    // ---- do Kata ----
    {
      id: 'echoicon', g: 'kata', n: ['Ícone em eco', 'Echoing icon'], icons: true, ramp: 'order', mip: true,
      p: [n('pick', 'Qual ícone', 'Which icon', 1, 16, 1, 1), n('n', 'Repetições', 'Repeats', 1, 16, 1, 6, 3, 10), r('size', 'Tamanho', 'Size', 10, 400, 1, 125, '%', 80, 190), r('step', 'Cada um encolhe', 'Each one shrinks', 2, 60, 1, 20, '%', 10, 32), r('turn', 'Cada um gira', 'Each one turns', -90, 90, 1, 0, '°', -20, 20), s('fill', 'Dentro', 'Inside', [['Foto e cor', 'Photo and color'], ['Foto com zoom', 'Zoomed photo'], ['Foto e negativo', 'Photo and negative'], ['Só cor', 'Color only']], 2), swap],
      glsl: `${MIR}${INK} vec4 fx(vec2 uv){ vec2 p=Q(uv); int L=int(mod(uP[0]-1.,float(max(1,uIn)))), k=0; float z=uP[2]*.0075, e=1.5/max(uRes.x,uRes.y); for(int i=0;i<16;i++){ if(float(i)>=uP[1]) break; vec2 g=rot(radians(uP[4])*float(i)+uMv*sin(uPh+float(i)*.5)*.25)*p/z; if(all(lessThan(abs(g),vec2(.5)))&&icon(g+.5,L)<uCov[L]) k=i+1; z*=1.-uP[3]*.01; }
        int m=int(uP[5]); vec3 c=S(uv).rgb; bool odd=(k&1)==1; if(m==1) return MR(iQ(p*pow(1.-uP[3]*.01,float(k))),0.); vec3 q=uRamp[int(mod(float(k),float(max(1,uRn))))]; if(m==3) return vec4(q,1.); if(!odd) return vec4(c,1.); return vec4(m==2?1.-c:q,1.); }`,
    },
    {
      id: 'photos', g: 'kata', n: ['Foto feita de fotos', 'Photo made of photos'], mip: true,
      p: [n('n', 'Fotos na largura', 'Photos across', 2, 80, 1, 5, 4, 14), r('mix', 'Aparece a foto grande', 'Big photo shows', 0, 100, 1, 55, '%', 40, 80), r('con', 'Contraste das pequenas', 'Small photo contrast', 0, 300, 5, 70, '%', 45, 120), s('turn', 'Vizinhas', 'Neighbors', [['Iguais', 'Same'], ['Espelhadas', 'Mirrored'], ['Giradas', 'Turned']], 1)],
      glsl: `vec4 fx(vec2 uv){ vec2 N=vec2(uP[0],max(1.,floor(uP[0]*uRes.y/uRes.x+.5))); vec2 g=uv*N,id=floor(g),f=fract(g); vec3 A=vec3(0.); float al=max(0.,log2(uRes.x/uP[0])-2.); for(int i=0;i<16;i++) A+=SL((id+(vec2(float(i%4),float(i/4))+.5)*.25)/N,al).rgb; A/=16.; int m=int(uP[3]); if(m==1) f=mix(f,1.-f,mod(id,2.)); if(m==2) f=rot(1.5707963*floor(mod(id.x+id.y*2.+floor(TURN*uPh/6.2831853*4.),4.)+.5))*(f-.5)+.5;
        vec3 c=SL(clamp(f,.002,.998),max(0.,log2(uP[0])-1.2)).rgb; float M=lum(SL(vec2(.5),20.).rgb); vec3 o=A*(1.+(lum(c)-M)*uP[2]*.022)+(lum(c)-M)*uP[2]*.0016; return vec4(clamp(mix(c,o,uP[1]*.01),0.,1.),1.); }`,
    },
    {
      id: 'stitch', g: 'kata', n: ['Bordado', 'Cross stitch'], mip: true, ramp: 'order',
      p: [px('size', 'Tamanho do ponto', 'Stitch size', 3, 80, 13, 8, 24), r('thick', 'Grossura do fio', 'Thread thickness', 10, 100, 1, 62, '%', 45, 80), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo']], 0), r('light', 'Relevo do fio', 'Thread relief', 0, 100, 5, 60, '%', 30, 85), swap],
      show: { order: (v) => v.color === 0 },
      glsl: `${INK} vec4 fx(vec2 uv){ float s=max(3.,uP[0]*uU); vec2 px=uv*uRes, id=floor(px/s), f=fract(px/s)-.5; vec3 c=SL((id+.5)*s/uRes,log2(s)).rgb; c+=(hash(id)-.5)*.1; vec3 k=uP[2]<.5?uRamp[nearR(c)]:c; float a=(f.x+f.y)*.7071, e=(f.x-f.y)*.7071, w=uP[1]*.0025; float t=abs(e)<w?e/w:abs(a)<w?a/w:9.; bool top=abs(e)<w; float al=top?a:e;
        if(t>2.||abs(al)>.68) return vec4(mix(uBg,k,.22),1.); float sh=1.-uP[3]*.01*(.55*t*t+(top?0.:.35*exp(-(abs(e)-w)*14.))); sh*=1.-uP[3]*.0016*step(.5,fract(al*9.+t*.7)); sh+=uMv*.18*sin(uPh+(id.x+id.y)*.35); return vec4(clamp(k*sh,0.,1.),1.); }`,
    },
    {
      id: 'ridge', g: 'kata', n: ['Serra', 'Ridges'], mip: true, ramp: 'order',
      p: [n('n', 'Linhas', 'Lines', 6, 160, 1, 54, 30, 90), r('amt', 'Altura', 'Height', 0, 300, 1, 90, '%', 40, 160), r('thick', 'Grossura', 'Thickness', 5, 100, 1, 26, '%', 14, 45), r('soft', 'Suavizar', 'Smoothing', 0, 100, 1, 35, '%', 15, 60), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Uma cor', 'One color']], 0), swap],
      glsl: `${INK} float H(float x,float y){ return lum(SL(vec2(x,y),1.+uP[3]*.06).rgb); }
        vec4 fx(vec2 uv){ float N=uP[0], A=uP[1]*.0011, st=ceil((uv.y-A)*N-.5), e=2./uRes.x; for(int i=0;i<64;i++){ float j=st+float(i), y=(j+.5)/N; if(y>uv.y+.5/N) break; float x=uv.x, w=uMv*.012*sin(uPh+x*14.+j*.4); float h=H(x,y), g=y-.5/N+h*A+w; if(g<uv.y) continue; float sl=(H(x+e*2.,y)-H(x-e*2.,y))*A*uRes.y/(4.*e*uRes.x); float t=uP[2]*.01/N*sqrt(1.+min(sl*sl,30.)); if(g-uv.y>t) return vec4(uRamp[0],1.); vec3 c=SL(vec2(x,y),2.).rgb; int m=int(uP[4]); return vec4(m==1?c:m==2?uRamp[max(0,uRn-1)]:uRn<2?uRamp[0]:uRamp[1+int(clamp(h*1.15,0.,.999)*float(uRn-1))],1.); } return vec4(uRamp[0],1.); }`,
    },
    {
      id: 'paths', g: 'kata', n: ['Caminhos', 'Paths'], mip: true, ramp: 'order',
      p: [n('n', 'Curvas na largura', 'Curves across', 3, 120, 1, 26, 12, 48), r('min', 'Mais fino', 'Thinnest', 0, 100, 1, 8, '%', 0, 25), r('max', 'Mais grosso', 'Thickest', 0, 100, 1, 88, '%', 60, 100), s('shape', 'Desenho', 'Drawing', [['Curvas', 'Curves'], ['Retas', 'Straight lines']], 0), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Uma cor', 'One color']], 0), swap, d()],
      glsl: `${INK} vec4 fx(vec2 uv){ float s=uRes.x/uP[0]; vec2 px=uv*uRes,id=floor(px/s),f=fract(px/s); float t=lum(SL(uv,max(0.,log2(s*.6))).rgb); float h=hash(id+uP[6]*3.3+mod(floor(TURN*uPh/6.2831853*4.+hash(id)),4.)*5.); if(h<.5) f.x=1.-f.x; float e; if(uP[3]<.5) e=min(abs(length(f)-.5),abs(length(f-1.)-.5)); else e=min(abs(f.x+f.y-.5),abs(f.x+f.y-1.5))*.7071; float w=mix(uP[1],uP[2],smoothstep(.04,.9,t))*.0035; float m=smoothstep(w+.75/s,w-.75/s,e);
        vec3 c=SL(uv,max(0.,log2(s))).rgb; int k=int(uP[4]); vec3 q=k==1?c:k==2?uRamp[max(0,uRn-1)]:uRn<2?uRamp[0]:uRamp[1+int(clamp(t*1.2,0.,.999)*float(uRn-1))]; return vec4(mix(uRamp[0],q,m),1.); }`,
    },
    // ---- pontilhar ----
    {
      id: 'finger', g: 'dither', n: ['Impressão digital', 'Fingerprint'], mip: true, ramp: 'order',
      p: [px('size', 'Tamanho das linhas', 'Line size', 3, 90, 11, 7, 24), r('follow', 'Segue a foto', 'Follows the photo', 0, 100, 1, 80, '%', 50, 100), r('tone', 'Contraste', 'Contrast', 0, 200, 1, 100, '%', 70, 140), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Duas cores', 'Two colors']], 0), swap, d()],
      glsl: `${INK} float dirAt(vec2 u){ vec2 e=vec2(uP[0]*uU*2.2)/uRes; float l=log2(uP[0]*uU*2.); vec2 g=vec2(lum(SL(u+vec2(e.x,0.),l).rgb)-lum(SL(u-vec2(e.x,0.),l).rgb),lum(SL(u+vec2(0.,e.y),l).rgb)-lum(SL(u-vec2(0.,e.y),l).rgb)); float a=noise(u*uRes/(uP[0]*uU*26.)+uP[5])*6.2831853; vec2 q=vec2(cos(a),sin(a))*.05; float k=uP[1]*.01; g=g*k*1.4+q*(1.02-k); return atan(g.y,g.x); }
        vec4 fx(vec2 uv){ float s=uP[0]*uU*1.7; vec2 p=uv*uRes/s, g=floor(p); float v=0.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++) for(int k=0;k<2;k++){ vec2 c=g+vec2(float(i),float(j)); c+=vec2(hash(c+float(k)*19.+uP[5]),hash(c+float(k)*19.+53.+uP[5])); vec2 q=p-c; float w=exp(-dot(q,q)*2.6); if(w<.02) continue; float a=dirAt(c*s/uRes); v+=w*cos(dot(q,vec2(cos(a),sin(a)))*10.7+hash(c+3.)*2.2+TURN*uPh); }
        float t=lum(SL(uv,2.).rgb); float x=v*.62+(t-.46)*uP[2]*.032; float m=smoothstep(-.09,.09,x); int k=int(uP[3]); vec3 c=k==1?SL(uv,3.).rgb*1.15:k==2?uRamp[max(0,uRn-1)]:uRn<2?uRamp[0]:uRamp[1+int(clamp(t*1.15,0.,.999)*float(uRn-1))]; return vec4(clamp(mix(uRamp[0],c,m),0.,1.),1.); }`,
    },
    {
      id: 'stipple', g: 'dither', n: ['Pontos soltos', 'Loose dots'], mip: true, ramp: 'order',
      p: [px('size', 'Distância dos pontos', 'Dot spacing', 3, 80, 9, 5, 20), r('jit', 'Fora do lugar', 'Out of place', 0, 100, 1, 85, '%', 40, 100), r('grow', 'Tamanho do ponto', 'Dot size', 10, 250, 1, 105, '%', 80, 140), b('inv', 'Ponto nos escuros', 'Dots in the darks', 0), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Duas cores', 'Two colors']], 0), swap, d()],
      glsl: `${INK} vec4 fx(vec2 uv){ float s=max(2.,uP[0]*uU); vec2 p=uv*uRes/s,g=floor(p); bool inv=uP[3]>.5; int R=max(0,uRn-1); vec3 o=inv?uRamp[R]:uRamp[0]; float bw=-1.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 id=g+vec2(float(i),float(j)); vec2 c=id+.5+(vec2(hash(id+uP[6]),hash(id+uP[6]+71.))-.5)*uP[1]*.0095; if(uMv>0.) c+=uMv*.16*vec2(cos(uPh+hash(id)*6.28),sin(uPh+hash(id)*6.28)); vec3 q=SL(c*s/uRes,log2(s)).rgb; float t=lum(q); float r=sqrt(clamp(inv?1.-t*1.08:t*1.08-.03,0.,1.))*.62*uP[2]*.01; float m=smoothstep(r+.6/s,r-.6/s,length(p-c)); float w=m*(r+.01); if(m>.01&&w>bw){ int k=int(uP[4]); vec3 x=k==1?q:k==2?(inv?uRamp[0]:uRamp[R]):uRn<2?uRamp[0]:inv?uRamp[int(clamp(t*1.2,0.,.999)*float(R))]:uRamp[1+int(clamp(t*1.15,0.,.999)*float(R))]; o=mix(inv?uRamp[R]:uRamp[0],x,m); bw=w; } } return vec4(o,1.); }`,
    },
    {
      id: 'squig', g: 'dither', n: ['Linha que treme', 'Shaky lines'], mip: true, ramp: 'order',
      p: [n('n', 'Linhas', 'Lines', 6, 200, 1, 58, 30, 90), r('amt', 'Tremor', 'Shake', 0, 300, 1, 100, '%', 60, 160), r('freq', 'Aperto', 'Tightness', 5, 300, 1, 90, '%', 50, 160), r('thick', 'Grossura', 'Thickness', 5, 100, 1, 24, '%', 14, 40), r('angle', 'Ângulo', 'Angle', 0, 180, 1, 0, '°'), s('color', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Duas cores', 'Two colors']], 0), swap],
      glsl: `${INK} vec4 fx(vec2 uv){ mat2 R=rot(radians(uP[4])); vec2 p=R*Q(uv); float N=uP[0], y=p.y*N, best=9., bt=0.; float W=uP[2]*.01*N*2.4; for(int i=-1;i<2;i++){ float j=floor(y)+float(i); vec2 c=iQ(vec2(p.x,(j+.5)/N)*R); float t=lum(SL(c,max(0.,log2(max(uRes.x,uRes.y)/N*.7))).rgb); float A=smoothstep(.05,.95,t)*uP[1]*.0062, x=p.x*W+hash(vec2(j,3.))*6.28+TURN*uPh; float e=abs(y-(j+.5)-sin(x)*A)/sqrt(1.+pow(cos(x)*A*W/N,2.)); if(e<best){ best=e; bt=t; } }
        float w=uP[3]*.005*(.45+.9*bt), a=N/max(uRes.x,uRes.y)*.8; float m=smoothstep(w+a,w-a,best); int k=int(uP[5]); vec3 c=k==1?SL(uv,3.).rgb*1.2:k==2?uRamp[max(0,uRn-1)]:uRn<2?uRamp[0]:uRamp[1+int(clamp(bt*1.2,0.,.999)*float(uRn-1))]; return vec4(clamp(mix(uRamp[0],c,m),0.,1.),1.); }`,
    },
    {
      id: 'led', g: 'dither', n: ['Letreiro de led', 'LED sign'], mip: true, icons: true, ramp: 'order',
      p: [px('size', 'Tamanho da luz', 'Light size', 4, 120, 16, 9, 34), s('shape', 'Forma da luz', 'Light shape', [['Redonda', 'Round'], ['Ícones', 'Icons'], ['Três cores', 'Three colors']], 0), n('steps', 'Degraus de luz', 'Light steps', 2, 24, 1, 6, 3, 10), r('glow', 'Brilho em volta', 'Glow around', 0, 200, 5, 60, '%', 20, 110), r('off', 'Luz apagada', 'Unlit light', 0, 100, 5, 14, '%', 5, 30), s('color', 'Cores', 'Colors', [['Da foto', 'Photo'], ['Do tema', 'Theme']], 0), swap],
      show: { order: (v) => v.color === 1 },
      glsl: `${INK} vec4 fx(vec2 uv){ float s=max(4.,uP[0]*uU); vec2 px=uv*uRes,id=floor(px/s),f=fract(px/s)-.5; vec3 c=SL((id+.5)*s/uRes,log2(s)).rgb; float t=lum(c); c=uP[5]>.5?toneR(t):floor(c*1.12*uP[2]+.5)/uP[2]; c*=1.+uMv*.35*sin(uPh+hash(id)*6.28); int m=int(uP[1]); vec3 k; if(m==1){ int L=int(hash(id)*float(max(1,uIn))); vec2 g=f*1.2; k=vec3(any(greaterThan(abs(g),vec2(.5)))?0.:smoothstep(uCov[L]+.05,uCov[L]-.05,icon(g+.5,L))); } else if(m==2){ float x=(f.x+.5)*3.; int j=int(x); vec2 g=vec2(fract(x)-.5,f.y*1.12); float v=smoothstep(.5,.38,max(abs(g.x)*1.25,abs(g.y))); k=vec3(j==0,j==1,j==2)*v*2.2; } else k=vec3(smoothstep(.43,.36,length(f)));
        vec3 h=vec3(0.); for(int i=1;i<5;i++) h+=SL(uv,log2(s)+float(i)*.7).rgb; h*=.25; h*=h*uP[3]*.009; vec3 o=k*max(c,vec3(uP[4]*.0045))+h; return vec4(clamp(o+k*c*c*.25,0.,1.),1.); }`,
    },
    // ---- brilho e papel ----
    {
      id: 'xerox', g: 'light', n: ['Xerox de xerox', 'Copy of a copy'], mip: true, ramp: 'order',
      p: [n('n', 'Quantas cópias', 'How many copies', 1, 12, 1, 4, 2, 8), r('tone', 'Claro ou escuro', 'Lighter or darker', -100, 100, 1, 0, '%', -25, 25), r('hollow', 'Miolo falhado', 'Faded middles', 0, 200, 5, 60, '%', 20, 120), r('dirt', 'Sujeira', 'Dirt', 0, 200, 5, 50, '%', 20, 100), r('drag', 'Papel puxado', 'Paper pulled', 0, 200, 1, 15, '%', 0, 60), b('keep', 'Claros com a foto', 'Photo in the lights', 0), swap, d()],
      glsl: `${MIR} vec4 fx(vec2 uv){ float T=uP[7]*3.3, G=uP[0]; float t=uMv>0.?floor(uPh/6.2831853*8.)*3.:0.; vec2 u=uv; float q=noise(vec2(u.y*3.+T,T)); u.x+=(noise(vec2(u.y*7.,T+4.))-.5)*uP[4]*.004*smoothstep(.35,.7,q); u.y+=(q-.5)*uP[4]*.003; float l=lum(MR(u,min(4.,G*.22)).rgb), B=lum(MR(u,4.5+log2(max(1.,uU))).rgb); l+=(l-B)*(.4+G*.12); float dk=smoothstep(.45,.1,B); vec2 g=floor(uv*uRes/max(1.,uU)); float fine=hash(g+T+t)-.5, big=noise(uv*uRes/(uU*26.)+T)-.5;
        l+=dk*uP[2]*.0026*(.8+big*2.2+fine*.9); l+=fine*(.16+G*.035)+uP[1]*.004; float st=noise(vec2(uv.x*90.,T+7.)); l-=uP[3]*.0016*smoothstep(.72,.95,st)*(1.+fine); float sp=hash(floor(g/2.)+T*2.+t); l-=step(1.-uP[3]*.00012*G,sp)*1.2; float k=smoothstep(.5-.28/G,.5+.28/G,l+.06); return vec4(mix(uRamp[0],uP[5]>.5?S(uv).rgb:uRamp[max(0,uRn-1)],k),1.); }`,
    },
    {
      id: 'foil', g: 'light', n: ['Holográfico', 'Holographic foil'], mip: true, ramp: 'order',
      p: [r('amt', 'Força', 'Strength', 0, 100, 1, 75, '%', 45, 95), r('n', 'Faixas de cor', 'Color bands', 5, 600, 1, 90, '%', 40, 200), r('rel', 'Segue o relevo da foto', 'Follows the photo relief', 0, 400, 5, 130, '%', 60, 240), r('angle', 'Ângulo', 'Angle', 0, 360, 1, 35, '°'), r('spark', 'Purpurina', 'Glitter', 0, 100, 5, 30, '%', 0, 60), swap],
      glsl: `vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; vec2 e=vec2(5.*uU)/uRes; vec2 g=vec2(lum(SL(uv+vec2(e.x,0.),2.5).rgb)-lum(SL(uv-vec2(e.x,0.),2.5).rgb),lum(SL(uv+vec2(0.,e.y),2.5).rgb)-lum(SL(uv-vec2(0.,e.y),2.5).rgb)); float l=lum(SL(uv,3.).rgb),a=radians(uP[3]); vec2 p=Q(uv); float w=dot(p,vec2(cos(a),sin(a)))*uP[1]*.03+(l*1.5+dot(g,vec2(cos(a),sin(a)))*2.5)*uP[2]*.01+noise(p*5.)*.35+TURN*uPh/6.2831853; vec2 q=floor(uv*uRes/(2.*uU)); float h=hash(q); w+=(h-.5)*uP[4]*.004;
        float R=float(max(1,uRn)), x=fract(w)*R; int i=int(x), j=int(mod(float(i)+1.,R)); vec3 k=mix(uRamp[i],uRamp[j],smoothstep(.15,.85,fract(x))); float sp=pow(.5+.5*sin(w*12.566+g.x*9.),6.); vec3 o=k*(.35+lum(c)*1.05)+sp*.22+step(1.-uP[4]*.0006,h)*.5; return vec4(clamp(mix(c,o,uP[0]*.01),0.,1.),1.); }`,
    },
  ];
};

// ---- os que pedem uma ferramenta: caminho desenhado, fórmula e vídeo quebrado ----
export const HANDMADE = ({ r, n, s, b }) => [
  {
    id: 'follow', g: 'bend', n: ['Seguir o caminho', 'Follow a path'], path: true,
    p: [s('kind', 'Jeito', 'Style', [['Puxa', 'Pulls'], ['Onda', 'Wave'], ['Fita', 'Ribbon'], ['Abre', 'Opens'], ['Enrola', 'Curls']], 0), r('amt', 'Força', 'Strength', -400, 400, 1, 190, '%', 40, 220), r('size', 'Largura', 'Width', 1, 120, 1, 42, '%', 12, 60), n('n', 'Repetições', 'Repeats', 1, 60, 1, 8, 3, 16)],
    show: { n: (v) => v.kind === 1 || v.kind === 2 || v.kind === 4, amt: (v) => v.kind !== 2 },
    glsl: `vec4 fx(vec2 uv){ vec4 k=textureLod(uAux,uv,0.); vec2 asp=vec2(uRes.x/uRes.y,1.); float W=uP[2]*.01, d=k.y, g=max(0.,1.-abs(d)/W); g=g*g*(3.-2.*g); vec2 T=k.zw, N=vec2(-T.y,T.x); g*=smoothstep(-.06,.02,k.x)*smoothstep(1.06,.98,k.x); float A=uP[1]*.01, ph=TURN*uPh; int m=int(uP[0]);
      if(m==0) return S(uv-T*g*A*.24*(1.+.35*uMv*sin(uPh))/asp);
      if(m==1) return S(uv+N*g*A*.1*sin(k.x*uP[3]*6.2831853-ph)/asp);
      if(m==2){ if(abs(d)>W*.5||k.x<0.||k.x>1.) return S(uv); float x=k.x*uP[3]-ph/6.2831853; return S(vec2(1.-abs(mod(x,2.)-1.),clamp(d/W+.5,0.,1.))); }
      if(m==3) return S(uv-N*sign(d)*smoothstep(0.,W*.12,abs(d))*g*A*.2*(1.+.35*uMv*sin(uPh))/asp);
      float a=g*A*2.6*sin(k.x*uP[3]*3.1415927-ph); vec2 q=N*d; return S(uv+(rot(a)*q-q)/asp); }`,
  },
  {
    id: 'formula', g: 'bend', n: ['Sua fórmula', 'Your formula'], formula: true,
    p: [r('a', 'A', 'A', -300, 300, 1, 70, '%', 20, 120), r('b', 'B', 'B', -300, 300, 1, 50, '%', 10, 100)],
    glsl: `vec4 fx(vec2 uv){ return S(uv); }`,
  },
  {
    id: 'melt2', g: 'time', n: ['Vídeo que quebra', 'Breaking video'], mip: true, hist: true, flow: true, feed: true,
    p: [r('amt', 'Força', 'Strength', 0, 500, 1, 140, '%', 80, 260), r('size', 'Bloco', 'Block', 1, 160, 1, 18, 'px', 8, 40), r('back', 'A imagem volta', 'Image comes back', 0, 100, 1, 4, '%', 1, 12), r('self', 'Escorre sozinho', 'Drips on its own', 0, 300, 1, 60, '%', 20, 120), r('dir', 'Pra que lado', 'Which way', 0, 360, 1, 270, '°'), b('clean', 'Recomeça a cada volta', 'Starts over each loop', 1)],
    glsl: `${HISTORY}uniform sampler2D uFeed; uniform int uFeedOn; uniform float uFr,uDt;
      vec2 own(vec2 c,float B){ float l=lum(SL(c,log2(B)).rgb), n=noise(c*uRes/(uU*110.)+3.); float a=radians(uP[4])+(n-.5)*1.5; return vec2(cos(a),sin(a))*smoothstep(.3,.75,n*.6+l*.55)*uP[3]*.012*uU; }
      vec4 fx(vec2 uv){ float B=max(1.,uP[1]*uU); vec2 id=floor(uv*uRes/B), c=(id+.5)*B/uRes;
        if(uFeedOn==0){ vec2 u=uv; for(int i=0;i<18;i++){ vec2 k=(floor(u*uRes/B)+.5)*B/uRes; u-=floor(own(k,B)*(1.+uP[0]*.012)+.5)/uRes; } return S(u); }
        vec2 v=uHistOn==1?(textureLod(uAux,c,1.).rg*2.-1.-.0039)*.045*uP[0]*.01*uDt:vec2(0.); vec2 mv=v*uRes+own(c,B)*uDt;
        // anda em pixel inteiro: a sobra vira sorte, e a imagem não embaça
        mv=floor(mv+vec2(hash(id+uFr),hash(id+uFr+37.))); vec2 u=uv-mv/uRes; vec3 o=textureLod(uFeed,u,0.).rgb;
        float back=hash(id*1.7+uFr*3.1); if(back<uP[2]*uP[2]*.0009*uDt) return S(uv);
        return vec4(o,1.); }`,
  },
];
