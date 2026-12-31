// Degradê e luz construídos: faixas em degrau, fronteira em pixel, placas que soltam
// raio e azulejo de vidro. Nascem sozinhos, só com a paleta.
import { SIGNAL_KIT } from './effects-signal.js';
import { keyed } from './effects-make.js';

const KIT = `${SIGNAL_KIT}
  vec3 pk(int i){ return uPal[i%max(1,uPn)]; }
  vec3 pal(float h){ return uPal[int(fract(h)*.9999*float(max(1,uPn)))]; }
  float sq(float x){ return x*x; }
  float h1(float a,float b){ return hash(vec2(a*1.731+.37,b*2.417+.91)); }
  vec3 along(float t){ float x=clamp(t,0.,.9999)*float(max(1,uPn-1)); int a=int(x); return mix(pk(a),pk(min(a+1,max(0,uPn-1))),smoothstep(0.,1.,fract(x))); }
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: KIT + e.glsl }) });

export const PRISM = ({ r, n, s, d }) => [
  {
    id: 'noisebands', g: 'break', n: ['Ruído e faixas', 'Noise and bands'],
    p: [
      n('rows', 'Faixas', 'Bands', 4, 60, 1, 20, 14, 28), n('steps', 'Degraus até sumir', 'Steps to fade', 2, 30, 1, 11, 7, 16), r('reach', 'Alcance das faixas', 'Band reach', 0, 200, 1, 100, '%', 60, 140), n('lines', 'Riscos por faixa', 'Lines per band', 0, 16, 1, 6, 4, 9), n('px', 'Pixels de ruído', 'Noise pixels', 20, 400, 1, 150, 110, 220), r('mass', 'Largura do ruído', 'Noise width', 0, 100, 1, 15, '%', 9, 28), r('rough', 'Contorno torto', 'Rough outline', 0, 200, 1, 100, '%', 60, 150), r('marks', 'Marcas de código', 'Code marks', 0, 100, 1, 60, '%', 30, 90), r('blocks', 'Blocos embaixo', 'Blocks below', 0, 100, 1, 50, '%', 0, 80), r('at', 'Posição', 'Position', 0, 100, 1, 50, '%', 30, 70), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float hb(vec2 a,float s){ return hash(a*1.713+s*2.31+.37); }
      float edge(float y,float s){ return $mass*.01*(.55+$rough*.012*(noise(vec2(y*5.+s*7.,$seed))-.35)+$rough*.005*(noise(vec2(y*31.+s*3.,$seed+4.))-.5)); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float A=uRes.x/uRes.y; float P=$px; vec2 cell=vec2(floor(u.x*P),floor(u.y*P/A*1.6)); vec2 c=vec2((cell.x+.5)/P,(cell.y+.5)*A/(P*1.6)); vec3 o=uBg; float r=floor(u.y*$rows), h=hb(vec2(r,1.),$seed), h3=hb(vec2(r,5.),$seed), fy=fract(u.y*$rows); float mid=$at*.01; float x=u.x-mid; float e0=edge(c.y,x<0.?0.:1.); float side=h3<.26?-1.:1.; float mv=uMv>0.?.12*sin(uPh+r*1.7):0.; float both=step(.86,h3);
        if(h>.16&&(x*side>0.||both>.5)){ float len=(.34+.85*hb(vec2(r,9.),$seed)+mv)*$reach*.01*(side<0.?1.1:1.); float t=abs(x)/max(.01,len); float q=floor(t*$steps)/$steps; vec3 K=pal(h*7.7+.13*floor(t*3.)*step(.6,h)); float ln=$lines>.5?step(.5,fract(fy*$lines)):0.; vec3 dk=mix(K,vec3(0.),.62), lt=mix(K,uBg,.12); float near=1.-smoothstep(.0,.55,q); K=mix(lt,mix(K,dk,near),ln); K=mix(K,pal(hb(vec2(r,floor(fy*$lines)),3.)),.22*ln); float a=clamp(1.15-q*1.15,0.,1.); if(t<1.) o=mix(uBg,K,a); }
        float mk=$marks*.01; vec2 g=vec2(u.x*P*.5,u.y*P/A*.5); for(int i=0;i<6;i++){ float fi=float(i); float gx=mid+(fi-2.5)*.075*(1.+.4*hb(vec2(fi,2.),$seed)); float d=g.x-floor(gx*P*.5); float ry=floor(g.y/3.4); if(d>=0.&&d<2.&&hb(vec2(fi,ry),$seed)<mk){ float b=hb(vec2(floor(d*2.)+fi*7.,floor(g.y*2.)),$seed+ry); if(fract(g.y/3.4)<.5&&b>.45) o=hb(vec2(fi,8.),$seed)<.2&&hb(vec2(floor(ry/6.),fi),2.)<.3?pal(.99):mix(uRamp[0],vec3(0.),.5); } }
        float bl=$blocks*.01; if(bl>0.){ float by=c.y; float bw=.2; if(abs(x)<bw){ float cx=floor((x+bw)*26.); if(by>.94-.0&&by<.99) o=mix(pal(.05),vec3(0.),.45*step(.5,hb(cell,7.))); else if(by>.94-.16*bl-.02*hb(vec2(floor((x+bw)*P*.5),1.),2.)&&hb(vec2(cx,floor(by*13.)),$seed)<.55) o=mix(pal(.05),uBg,.55); } }
        if(abs(c.x-mid+.02*(noise(vec2(c.y*4.,9.))-.5))<e0&&c.y>.05&&c.y<.97){ float k=hb(vec2(floor(cell.x/(1.+floor(3.*hb(vec2(cell.y,3.),$seed)))),cell.y),$seed+(uMv>0.?floor(uPh*1.9):0.)); float big=noise(c*vec2(9.,7.)+$seed); vec3 base=uPal[0]; o=k<.42+.2*big?base:k<.62?mix(base,vec3(0.),.55):k<.74?vec3(.03):k<.9?pal(k*37.):mix(base,vec3(1.),.6); }
        return vec4(o,1.); }`,
  },
  {
    id: 'rampsteps', g: 'glass', n: ['Degradê em degraus', 'Stepped gradient'],
    p: [
      n('rows', 'Faixas', 'Bands', 1, 80, 1, 7, 4, 16), r('wide', 'Comprimento da primeira', 'First band length', 5, 400, 1, 128, '%', 60, 220), r('tight', 'Comprimento da última', 'Last band length', 5, 400, 1, 26, '%', 12, 90),
      r('jit', 'Fora de ordem', 'Out of order', 0, 200, 1, 12, '%', 0, 60), r('bend', 'Aceleração', 'Acceleration', -100, 100, 1, 20, '%', -50, 60), r('vary', 'Cor muda por faixa', 'Color shift per band', 0, 100, 1, 24, '%', 0, 60), r('dir', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -90, 90),
      r('hard', 'Emenda seca', 'Hard seam', 0, 100, 1, 100, '%', 60, 100), r('grain', 'Grão', 'Grain', 0, 200, 1, 0, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec3 band(float i,vec2 u){ float N=max(1.,$rows-1.), k=clamp(i/N,0.,1.); k=pow(k,exp(-$bend*.012)); float w=mix($wide,$tight,k)*.01*(1.+(h1(i,$seed)-.5)*$jit*.01); if(uMv>0.) w*=1.+.12*sin(uPh+i*.6); float t=u.x/max(.02,w); float m=1.-abs(2.*clamp(t,0.,1.)-1.); t+=m*(h1(i,$seed+3.)-.5)*$vary*.009; return along(t); }
      vec4 fx(vec2 uv){ float a=$dir*.0174533; vec2 p=(vec2(uv.x,1.-uv.y)-.5); p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; vec2 u=p+.5; float y=u.y*$rows, i=floor(y), f=fract(y); vec3 o=band(i,u); float z=(1.-$hard*.01)*.5+.0001; o=mix(o,band(i+1.,u),smoothstep(1.-z,1.+z,f)); o=mix(band(i-1.,u),o,smoothstep(-z,z,f)); return vec4(o+(hash(floor(uv*uRes/max(1.,uU))+$seed)-.5)*$grain*.004,1.); }`,
  },
  {
    id: 'pixfront', g: 'glass', n: ['Fronteira em pixel', 'Pixel frontier'],
    p: [
      n('cells', 'Quadrados na largura', 'Squares across', 4, 160, 1, 32, 18, 60), r('pos', 'Altura da fronteira', 'Frontier height', -20, 120, 1, 38, '%', 20, 70), r('wave', 'Curva da fronteira', 'Frontier curve', 0, 200, 1, 100, '%', 40, 150), r('tilt', 'Inclinação', 'Tilt', -100, 100, 1, 26, '%', -50, 60),
      r('stair', 'Borda em degrau', 'Stepped edge', 0, 100, 1, 100, '%', 50, 100), r('cell', 'Cor por quadrado', 'Color per square', 0, 100, 1, 30, '%', 0, 80), r('depth', 'Profundidade do degradê', 'Gradient depth', 5, 300, 1, 74, '%', 40, 140), r('warm', 'Mancha quente', 'Warm spot', 0, 200, 1, 100, '%', 40, 140),
      r('halo', 'Brilho na borda', 'Edge glow', 0, 200, 1, 80, '%', 30, 140), r('grain', 'Grão', 'Grain', 0, 300, 1, 110, '%', 50, 180), r('lines', 'Linhas da grade', 'Grid lines', 0, 100, 1, 34, '%', 15, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float edge(float x){ float w=$wave*.01, q=x*1.5+$seed*3.7+(uMv>0.?.25*sin(uPh):0.); return $pos*.01+(noise(vec2(q*1.7,1.))-.5)*.62*w+(noise(vec2(q*4.6,5.))-.5)*.16*w+(x-.5)*$tilt*.012*(1.-1.3*smoothstep(.5,1.,x)); }
      vec4 fx(vec2 uv){ float A=uRes.x/uRes.y; vec2 u=vec2(uv.x,1.-uv.y), G=vec2($cells,max(1.,floor($cells/A+.5))), c=floor(u*G), ctr=(c+.5)/G; vec2 px=floor(uv*uRes/max(1.,uU*.7)); float g=hash(px+$seed), g2=hash(px*1.3+$seed+7.), K=$grain*.01;
        vec2 e=mix(u,ctr,$stair*.01); float dd=e.y-edge(e.x); vec2 v=mix(u,ctr,h1(c.x*3.+c.y*91.,$seed)<$cell*.01?1.:0.); float n1=float(max(1,uPn)); vec3 top=pk(0), warm=pk(uPn-1);
        float t=(v.y-edge(v.x))/max(.05,$depth*.01)+(g-.5)*.2*K; float x=clamp(t,0.,.9999)*max(1.,n1-3.); int a=int(x); vec3 low=mix(pk(1+a),pk(min(1+a+1,max(1,uPn-2))),smoothstep(0.,1.,fract(x)));
        vec2 w=(v-vec2(.02+.12*h1($seed,3.),.52+.14*h1($seed,4.)))*vec2(2.7,3.4); float W=exp(-dot(w,w)*1.6)*$warm*.01; vec2 w2=(v-vec2(.02+.6*h1($seed,8.),1.05))*vec2(1.8,3.4); W+=.3*exp(-dot(w2,w2)*1.7)*$warm*.01; low=mix(low,warm,clamp(W*1.15+(g2-.5)*.5*K*W,0.,1.)); low*=1.-.16*(g-.5)*K;
        vec3 hi=top*(1.+(g-.5)*.12*K)+.06*(noise(v*5.+$seed)-.5); float near=exp(-max(0.,-(v.y-edge(v.x)))*mix(26.,9.,noise(vec2(v.x*3.+$seed,8.)))); hi=mix(hi,pk(1),step(g2,near*.62*$halo*.01*smoothstep(.3,.7,noise(vec2(v.x*4.+$seed*2.,3.)))));
        vec2 z=(u-vec2(1.02,-.02))*vec2(2.6,3.6); hi=mix(hi,pk(1)*.9,smoothstep(.75,.15,length(z)+(g-.5)*.2*K)*min(1.,$halo*.012));
        vec3 o=dd<0.?hi:low; vec2 f=fract(u*G)*uRes/G; float l=step(min(f.x,f.y),max(1.,uU*.45)); o=mix(o,o*.62,l*$lines*.01); return vec4(o,1.); }`,
  },
  {
    id: 'prismrays', g: 'light', n: ['Placas de luz', 'Light plates'],
    p: [
      n('cols', 'Placas na largura', 'Plates across', 1, 30, 1, 8, 4, 12), n('rows', 'Placas na altura', 'Plates down', 1, 30, 1, 6, 3, 10), r('high', 'Altura da placa', 'Plate height', 10, 100, 1, 66, '%', 45, 85), r('thin', 'Largura da placa', 'Plate width', 2, 100, 1, 52, '%', 25, 75),
      r('trail', 'Comprimento do raio', 'Ray length', 0, 400, 1, 130, '%', 60, 220), r('fade', 'Raio apaga', 'Ray fade', 0, 100, 1, 52, '%', 25, 75), r('light', 'Força da luz', 'Light strength', 10, 400, 1, 125, '%', 80, 200), r('edge', 'Fio aceso na borda', 'Lit edge', 0, 200, 1, 80, '%', 30, 140),
      r('cx', 'Centro na largura', 'Center across', 0, 100, 1, 50, '%', 30, 70), r('cy', 'Centro na altura', 'Center down', 0, 100, 1, 50, '%', 30, 70), r('open', 'Cores por placa', 'Colors per plate', 0, 300, 1, 100, '%', 40, 180), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec3 lit(vec2 p){ vec2 g=(p*.475+.5)*vec2($cols,$rows); vec2 c=floor(g), f=fract(g); if(c.x<0.||c.y<0.||c.x>=$cols||c.y>=$rows) return vec3(0.); float sx=(c.x+.5)/$cols*2.-1.; float w=$thin*.01*(.1+.9*pow(abs(sx),.7)); float x=sx<0.?f.x:1.-f.x; float hh=$high*.01; float y=(f.y-.5)/hh+.5; float skew=(y-.5)*0.; if(x+skew>w||y<0.||y>1.) return vec3(0.);
        float t=step(0.,sx)*.45+c.x/$cols*.12+h1(c.y,$seed)*.9+c.y/$rows*.5+(y*.26+x*.2)*$open*.01+(uMv>0.?uPh/6.28318:0.); float q=fract(t)*float(max(1,uPn)); int a=int(q); vec3 k=mix(pk(a),pk(a+1),smoothstep(.15,.85,fract(q))); return k*(.35+.65*smoothstep(0.,.5,1.-abs(2.*y-1.)))*(1.-.55*x/max(.01,w)); }
      vec4 fx(vec2 uv){ vec2 C=vec2($cx,$cy)*.01, p=(vec2(uv.x,1.-uv.y)-C)*2.; vec3 sum=vec3(0.); float W=0., L=$trail*.01, j=hash(uv*uRes+$seed); for(int i=0;i<56;i++){ float s=(float(i)+j)/56.; float k=pow(1.-s,.4+$fade*.05); sum+=lit(p*(1.+s*L))*k; W+=k; }
        vec3 o=sum/W*3.1*$light*.01; vec3 a=lit(p); vec2 e=vec2(2.6/uRes.x*2.,0.); vec3 b=lit(p+vec2(p.x<0.?-e.x:e.x,0.)); o+=a*.42*$light*.01; o+=max(vec3(0.),a-b*1.)*step(lum(b),.0001)*1.6*$edge*.01; float dark=smoothstep(0.,.1,abs(p.x)+abs(p.y)*.06)*.8+.2; o*=dark; o=o/(1.+max(0.,lum(o)-.62)*.7); return vec4(mix(uBg,vec3(1.),0.)*(1.-clamp(lum(o),0.,1.))+o,1.); }`,
  },
  {
    id: 'colcuts', g: 'glass', n: ['Colunas de degradê', 'Gradient columns'],
    p: [
      n('cols', 'Colunas', 'Columns', 1, 80, 1, 7, 4, 16), r('vary', 'Larguras diferentes', 'Uneven widths', 0, 100, 1, 0, '%', 0, 80), n('cuts', 'Cortes por coluna', 'Cuts per column', 0, 8, 1, 2, 1, 4), r('soft', 'Corte macio', 'Soft cut', 0, 100, 1, 0, '%', 0, 60), r('grad', 'Degradê no trecho', 'Gradient in the stretch', 0, 100, 1, 100, '%', 50, 100),
      r('fine', 'Colunas finas dentro', 'Thin columns inside', 0, 100, 1, 0, '%', 0, 80), r('steps', 'Degraus na altura', 'Steps down', 0, 120, 1, 0, '', 0, 40), r('walk', 'Desenho que desce', 'Pattern steps down', 0, 100, 1, 0, '%', 0, 100), r('shade', 'Luz nas colunas', 'Column light', 0, 100, 1, 0, '%', 0, 40), r('dir', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -90, 90), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec3 seg(float c,float y){ float N=$cuts+1.; float q=(uMv>0.?.06*sin(uPh+c*1.3):0.); y=clamp(y+q,0.,.9999); float a=0.,b=1.; float id=0.; for(int i=1;i<9;i++){ if(float(i)>=N) break; float e=(float(i)+(h1(c+float(i)*7.,$seed)-.5)*1.15)/N; if(y>=e){ a=e; id=float(i); } else { b=min(b,e); } }
        float t=(y-a)/max(.001,b-a); float n1=float(max(1,uPn)); float p0=floor(h1(c*3.+id,$seed+2.)*n1), p1=mod(p0+1.+floor(h1(c*5.+id,$seed+3.)*(n1-1.)),n1), p2=mod(p1+1.+floor(h1(c*7.+id,$seed+4.)*(n1-1.)),n1); vec3 A=pk(int(p0)),B=pk(int(p1)),C=pk(int(p2)); float md=.35+.4*h1(c+id,$seed+5.); vec3 g=t<md?mix(A,B,smoothstep(0.,1.,t/md)):mix(B,C,smoothstep(0.,1.,(t-md)/(1.-md))*step(.4,h1(c+id,$seed+6.))); vec3 o=mix(A,g,$grad*.01);
        float S=$soft*.0016; if(S>0.){ float d0=y-a; if(a>0.&&d0<S*(.3+h1(c,id)*2.)){ float w=.5+.5*d0/(S*(.3+h1(c,id)*2.)); vec3 u=pk(int(mod(p0+1.,n1))); o=mix(u,o,smoothstep(0.,1.,w)); } } return o; }
      vec3 walk(float c,float y){ float w=(noise(vec2(c*.8+$seed,2.))-.5)*.16+c*.026; float v=y-w+(uMv>0.?uPh/6.28318:0.); float n1=float(max(2,uPn)); float t=fract(v*1.02); vec3 o=mix(mix(pk(1),pk(0),.55),pk(0)*vec3(1.02,.72,1.02),smoothstep(.0,.05,t)*smoothstep(.17,.09,t)); o=mix(o,mix(pk(1),pk(0),.45),smoothstep(.12,.17,t)*smoothstep(.25,.19,t)); o=mix(o,pk(0),0.); float b1=.33+.03*h1(c,$seed), b2=.56+.05*h1(c,$seed+1.); for(int i=0;i<2;i++){ float b=i==0?b1:b2; float e=t-b; o=mix(o,pk(3),smoothstep(-.06,-.035,e)*step(e,.0)); o=mix(o,pk(2),smoothstep(-.03,-.012,e)*step(e,.05)); o=e>=.05&&e<.2?mix(i==0?pk(int(n1)-1):pk(3),i==0?pk(0):mix(pk(1),pk(0),.35),smoothstep(i==0?.05:.075,i==0?.085:.11,e)):o; } o=mix(o,pk(int(n1)-1),smoothstep(.72,.9,t)*.85); o=mix(o,mix(pk(1),pk(2),.45),smoothstep(.93,1.,t)); return o*(.93+.14*h1(c,floor(y*$steps*2.))); }
      vec4 fx(vec2 uv){ float a=$dir*.0174533; vec2 p=(vec2(uv.x,1.-uv.y)-.5); p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; vec2 u=p+.5; float x=u.x*$cols, c=floor(x), f=fract(x); if($vary>0.){ float e0=(h1(c,$seed+20.)-.5)*$vary*.009, e1=(h1(c+1.,$seed+20.)-.5)*$vary*.009; if(f<e0) { c-=1.; f=1.; } else if(f>1.+e1) { c+=1.; f=0.; } } float y=u.y; if($steps>.5){ float K=$steps; y=(floor(y*K)+.5)/K; }
        vec3 o=$walk>.5?mix(seg(c,y),walk(c,y),$walk*.01):seg(c,y); if($fine>0.&&h1(c,$seed+30.)<$fine*.01){ float k=floor(f*(3.+floor(h1(c,8.)*7.))); float y2=y+(h1(k,c)-.5)*.16; o=seg(c,y2); o=mix(o,vec3(1.),step(.72,h1(k,c+3.))*.22); } o*=1.+($shade*.01)*(.5-f)*.5; return vec4(o,1.); }`,
  },
  {
    id: 'glasstile', g: 'glass', n: ['Azulejo de vidro', 'Glass tile'],
    p: [
      n('across', 'Azulejos na largura', 'Tiles across', 1, 16, 1, 3, 2, 5), n('cells', 'Casas por azulejo', 'Cells per tile', 2, 8, 1, 3, 3, 4), r('gap', 'Espaço entre eles', 'Space between', 0, 80, 1, 26, '%', 16, 36), n('parts', 'Peças por azulejo', 'Pieces per tile', 1, 24, 1, 7, 5, 14),
      r('round', 'Canto redondo', 'Round corners', 0, 100, 1, 100, '%', 50, 100), r('sharp', 'Peças retas', 'Square pieces', 0, 100, 1, 0, '%', 0, 60), r('join', 'Peças que se fundem', 'Merging pieces', 0, 100, 1, 60, '%', 20, 90), r('clear', 'Transparência', 'Transparency', 0, 100, 1, 34, '%', 15, 55), r('fade', 'Degradê na peça', 'Gradient in the piece', 0, 200, 1, 80, '%', 30, 130),
      r('rim', 'Fio de luz na borda', 'Light rim', 0, 200, 1, 80, '%', 0, 130), r('shade', 'Sombra', 'Shadow', 0, 200, 1, 100, '%', 0, 140), r('hues', 'Cores por azulejo', 'Colors per tile', 1, 8, 1, 3, '', 2, 5), r('full', 'Preenchimento', 'Fill', 10, 100, 1, 84, '%', 60, 100), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float bx(vec2 p,vec2 b,float r){ r=min(r,min(b.x,b.y)); vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float sm(float a,float b,float k){ if(k<.001) return min(a,b); float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
      float piece(vec2 q,float T,float i,out vec2 mid,out float vert){ float N=$cells, S=T*13.1+$seed*2.3; float a=h1(i,S), b=h1(i+3.,S+1.), c=h1(i+5.,S+2.), k=h1(i+9.,S+3.); vert=step(.5,h1(i+2.,S+6.)); vec2 z=vec2(1.); if(i>$parts*.4&&N>3.5){ float L=1.+step(.45,c); z=vert>.5?vec2(1.,L):vec2(L,1.); } else if(k<.62){ float L=1.+floor(c*(N-.01)); z=vert>.5?vec2(1.,L):vec2(L,1.); } else if(k<.8) z=vec2(2.); z=min(z,vec2(N)); vec2 o=floor(vec2(a,b)*(N-z+1.)*.9999); mid=o+z*.5; float r=h1(i+4.,S+4.)<$sharp*.01?0.:.5*$round*.01; return bx(q-mid,z*.5,r); }
      vec4 fx(vec2 uv){ float A=uRes.x/uRes.y; vec2 u=vec2(uv.x,1.-uv.y); float X=$across, Y=max(1.,floor(X/A+.35)); float sz=max(X/A,Y); vec2 g=(u-.5)*vec2(A,1.)*sz+vec2(X,Y)*.5; vec2 c=floor(g); vec3 o=uBg; float N=$cells, pad=$gap*.005, one=1.3*sz/uRes.y*N/(1.-2.*pad); if(c.x<0.||c.x>=X||c.y<0.||c.y>=Y) return vec4(uBg,1.);
        vec2 q=((g-c)-pad)/(1.-2.*pad)*N; float T=c.x+c.y*17., P=$parts, K=$join*.008, all=1e3, lift=1e3; float cl0=$clear*.01, cl=cl0; vec2 so=vec2(-.22,-.34); float drop=0.;
        for(int i=0;i<24;i++){ if(float(i)>=P) break; float fi=float(i); vec2 m; float v; if(h1(fi,T+40.)>$full*.01+.12&&i>1) continue; float dd=piece(q+so,T,fi,m,v); lift=sm(lift,dd,.4); }
        drop=smoothstep(.95,-.5,lift)*.5*$shade*.01; vec3 sc=mix(vec3(.5),pal(h1(1.,T+$seed)),.4); o=mix(o,o*sc,drop*.4);
        for(int i=0;i<24;i++){ if(float(i)>=P) break; float fi=float(i); if(h1(fi,T+40.)>$full*.01+.12&&i>1) continue; vec2 m,m2; float v,v2; float dd=piece(q,T,fi,m,v); if(h1(fi,T+50.)<$join*.01){ float d2=piece(q,T,fi+31.,m2,v2); dd=sm(dd,d2,K); }
          cl=h1(fi,T+90.)<.3+cl0?cl0:0.; float hue=floor(h1(fi,T+60.)*$hues); vec3 k=pal(h1(hue,T*3.+$seed+7.)), k2=pal(h1(hue+1.,T*3.+$seed+7.)); float t=dot(q-m,h1(fi,T+70.)<.5?vec2(0.,1.):vec2(1.,0.))*(h1(fi,T+80.)<.5?-1.:1.)*.6+.5+(uMv>0.?.25*sin(uPh+fi):0.); k=mix(k,k2,clamp(t,0.,1.)*.62*$fade*.01); float in1=smoothstep(one,-one,dd); vec3 mul=mix(k,o*k*1.25+k*.12,cl+.2*step(.02,cl)); if(lum(o)>.93) mul=mix(k,vec3(1.),cl*.35); o=mix(o,mul,in1*(1.-cl*.25)); float rm=smoothstep(one*3.4,0.,abs(dd+one*1.6)); o=mix(o,mix(k,vec3(.75,.9,1.),.55),rm*in1*.55*$rim*.01); o+=in1*.09*$rim*.01*smoothstep(.45,0.,-dd)*(.5-.5*(q.y-m.y)); all=min(all,dd); }
        return vec4(o,1.); }`,
  },
  {
    id: 'mirrorslats', g: 'glass', n: ['Faixas espelhadas', 'Mirrored slats'],
    p: [
      n('rows', 'Faixas', 'Bands', 1, 24, 1, 7, 5, 10), r('uneven', 'Altura varia', 'Height variation', 0, 100, 1, 70, '%', 40, 90), n('ribs', 'Lâminas', 'Slats', 4, 300, 1, 64, 40, 110), r('fine', 'Lâminas mais finas na borda', 'Finer slats at the ends', 0, 100, 1, 70, '%', 30, 90),
      r('core', 'Largura da cor do meio', 'Middle color width', 0, 100, 1, 52, '%', 35, 70), r('soft', 'Passagem', 'Transition', 1, 100, 1, 34, '%', 15, 60), r('jump', 'Lâminas fora de ordem', 'Slats out of order', 0, 200, 1, 60, '%', 20, 110), r('glow', 'Cor de passagem', 'Passing color', 0, 100, 1, 60, '%', 30, 90),
      r('shade', 'Volume da lâmina', 'Slat volume', 0, 100, 1, 34, '%', 10, 60), r('line', 'Fio escuro', 'Dark thread', 0, 100, 1, 40, '%', 0, 70), r('skew', 'Meio fora do centro', 'Off center', -50, 50, 1, 0, '%', -12, 12), r('grain', 'Grão', 'Grain', 0, 200, 1, 12, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec4 fx(vec2 uv){ float y=1.-uv.y, tot=0., acc=0., lo=0., hi=1., R=0.; for(int i=0;i<24;i++){ if(float(i)>=$rows) break; tot+=mix(1.,.25+1.6*h1(float(i),$seed+1.),$uneven*.01); } for(int i=0;i<24;i++){ if(float(i)>=$rows) break; float a=mix(1.,.25+1.6*h1(float(i),$seed+1.),$uneven*.01)/tot; if(y<acc+a||float(i)>$rows-1.5){ lo=acc; hi=acc+a; R=float(i); break; } acc+=a; }
        float ends=(R<.5||R>$rows-1.5)?1.+2.6*$fine*.01:1.; float dens=ends*mix(1.,.35+1.1*h1(R,$seed+2.),.8); float x=uv.x-.5-$skew*.01*(.4+.6*h1(R,$seed+3.)); float N=$ribs*dens;
        // lâminas largas no meio e cada vez mais finas pros lados
        float ax=abs(x)*2.; float w=x*(1.+$fine*.012*ax)+.35/N*sin(x*N*1.7+R*2.); float sx=w*N, s=floor(sx), f=sx-s; float at=abs((s+.5)/N)*2./(1.+$fine*.012*ax);
        float mid=$core*.01*(.8+.4*h1(R,$seed+4.)), sf=max(.01,$soft*.012); float j=(h1(s,R*7.+$seed)-.5)*$jump*.006*smoothstep(mid-sf*1.6,mid+sf*.3,at)*(1.+(uMv>0.?.5*sin(uPh+s):0.)); float k=smoothstep(mid-sf*.5,mid+sf*.5,at+j);
        int q=int(R)*2+int(R)/4*2; vec3 A=pk(q), B=pk(q+1), C=pk(int(h1(R,$seed+5.)*7.99)); float k2=smoothstep(mid-sf*.5,mid+sf*.5,at+j+.7*sf*(f-.5)); k=mix(k,k2,.75); vec3 o=mix(A,B,k); o=mix(o,C,$glow*.01*pow(max(0.,1.-abs(k-.5)*2.),.7)*(.55+.45*h1(s,R+$seed)));
        float yy=(y-lo)/max(1e-4,hi-lo); o=mix(o,mix(C,A,.35),$glow*.007*smoothstep(.22,.0,yy)*step(.5,h1(R,$seed+8.))*(1.-k));
        float v=$shade*.01; o*=1.-v*.5*pow(f,4.); o+=v*.26*(1.-o)*pow(1.-f,3.); float px=N/max(uRes.x,1.); o*=1.-$line*.01*.62*step(.5,h1(s,R*3.+$seed+9.))*(1.-smoothstep(px*.8,px*1.9+.02,f)); float ed=min(yy,1.-yy)*(hi-lo)*uRes.y; o*=1.-$line*.01*.45*(1.-smoothstep(.5,2.*max(1.,uU*.5),ed))*step(.4,h1(R,$seed+11.)); o+=grit(uv)*$grain*.0022; return vec4(clamp(o,0.,1.),1.); }`,
  },
  {
    id: 'pegmap', g: 'dither', n: ['Placa de pinos', 'Pegboard'],
    p: [
      n('count', 'Pinos no lado maior', 'Pegs on the long side', 20, 400, 1, 150, 90, 220), r('area', 'Tamanho das manchas', 'Patch size', 10, 400, 1, 100, '%', 60, 180), r('long', 'Manchas deitadas', 'Stretched patches', 0, 100, 1, 60, '%', 30, 80), r('diag', 'Trechos na diagonal', 'Diagonal stretches', 0, 100, 1, 45, '%', 20, 70),
      r('join', 'Pinos grandes', 'Large pegs', 0, 100, 1, 32, '%', 15, 50), n('big', 'Tamanho do pino grande', 'Large peg size', 2, 6, 1, 3, 2, 3), r('hole', 'Vazios', 'Gaps', 0, 100, 1, 26, '%', 12, 40), r('rare', 'Cores raras', 'Rare colors', 0, 100, 1, 24, '%', 12, 40),
      r('gap', 'Espaço entre pinos', 'Space between pegs', 0, 60, 1, 24, '%', 14, 34), r('lit', 'Luz no pino', 'Peg light', 0, 100, 1, 40, '%', 15, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float fb(vec2 p){ return noise(p)*.62+noise(p*2.1+7.3)*.26+noise(p*4.3+3.1)*.12; }
      vec3 tone(vec2 c,float big,out float on){ float A=$area*.01*$count/150.; vec2 z=c/A; float dg=step(1.-$diag*.01,fb(z*.022+$seed*3.1)*1.5-.25); vec2 q=dg>.5?vec2(z.x-z.y,z.x+z.y)*.7071:z; float st=1.+$long*.05; q=q*vec2(.085/st*1.6,.085*st*.62)+$seed*7.7+(uMv>0.?vec2(uPh/TT*2.,0.):vec2(0.)); float a=fb(q), b=fb(q*vec2(1.6,2.3)+31.); on=step($hole*.0052+.14,b+.06*(hash(c+$seed)-.5)); float rr=fb(q*vec2(2.2,1.9)+77.); int n1=max(1,uPn); vec3 o=a<.5?pk(0):pk(1); if(rr>1.-$rare*.0125-.05*big&&n1>2){ o=pk(2+int(hash(floor(q*1.7)+$seed*2.)*float(n1-2)*.999)); on=1.; } return o; }
      vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count); float M=$big; vec2 row=floor(g/vec2(1.,M)); vec2 bc=vec2(floor(g.x/(M-1.)),floor(g.y/M)); float grp=noise(vec2(bc.x*.16,bc.y*.9)+$seed*4.3); float isB=step(1.-$join*.01,grp*.75+.25*hash(bc+$seed)); vec2 c=isB>.5?bc*vec2(M-1.,M)+M*.5:floor(g)+.5; vec2 sz=isB>.5?vec2(M-1.,M):vec2(1.); vec2 f=isB>.5?(g-bc*vec2(M-1.,M))/sz:fract(g); float on; vec3 o=tone(floor(c),isB,on); vec2 e=min(f,1.-f)*sz; float w=$gap*.005*(isB>.5?1.3:1.), aa=$count/max(uRes.x,uRes.y)*.7; float m=smoothstep(w-aa,w+aa,min(e.x,e.y)); float l=$lit*.01; o*=(isB>.5?1.+.3*l:.86)+l*.3*(.5-f.y)+l*.22*(hash(floor(c)+$seed*1.3)-.5); o=mix(uBg+.035*o,o,m*on); return vec4(clamp(o,0.,1.),1.); }`,
  },
].map(make);
