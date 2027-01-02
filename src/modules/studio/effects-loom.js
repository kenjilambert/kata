// Tear e faixa: canelado em blocos, listras tecidas, faixas com degradê, escada de
// trama, curva em fatias, sol entre faixas, manchas em pixel, malha e estilhaço.
// Tudo nasce sozinho ou da imagem de baixo, só com a paleta.
import { SIGNAL_KIT } from './effects-signal.js';
import { keyed } from './effects-make.js';

const KIT = `${SIGNAL_KIT}
  vec3 pk(int i){ return uPal[i%max(1,uPn)]; }
  vec3 pal(float h){ return uPal[int(fract(h)*.9999*float(max(1,uPn)))]; }
  float sq(float x){ return x*x; }
  float h1(float a,float b){ return hash(vec2(a*1.731+.37,b*2.417+.91)); }
  float ph0(vec2 at,float n){ return lum(pic(vec2(at.x,1.-at.y),lod(n))); }
  vec3 along(float t){ float x=clamp(t,0.,.9999)*float(max(1,uPn-1)); int a=int(x); return mix(pk(a),pk(min(a+1,max(0,uPn-1))),smoothstep(0.,1.,fract(x))); }
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: KIT + e.glsl }) });

export const LOOM = ({ r, n, s, d }) => [
  {
    id: 'ribblocks', g: 'glass', n: ['Mosaico canelado', 'Ribbed mosaic'],
    p: [
      n('cols', 'Colunas', 'Columns', 1, 40, 1, 7, 4, 12), n('rows', 'Linhas', 'Rows', 1, 60, 1, 9, 5, 16), n('ribs', 'Canelas', 'Ribs', 4, 300, 1, 44, 30, 80),
      s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Coluna de luz', 'Column of light'], ['Sorteio', 'Random']], 1),
      r('pos', 'Lugar da luz', 'Light position', -20, 120, 1, 46, '%', 25, 75), r('wide', 'Largura da luz', 'Light width', 1, 150, 1, 26, '%', 14, 50), r('wander', 'Desvio da coluna', 'Column drift', 0, 200, 1, 50, '%', 0, 120),
      r('jit', 'Blocos fora do tom', 'Off-tone blocks', 0, 100, 1, 34, '%', 10, 60), r('split', 'Canelas coloridas na borda', 'Colored ribs at the edge', 0, 5, 1, 1, '', 1, 2), r('dark', 'Sombra entre as canelas', 'Shadow between ribs', 0, 100, 1, 60, '%', 30, 85),
      r('hatch', 'Tracinhos na borda', 'Edge ticks', 0, 100, 1, 100, '%', 40, 100), r('grain', 'Grão', 'Grain', 0, 200, 1, 80, '%', 40, 130), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float lv(vec2 c){ vec2 at=(c+.5)/vec2($cols,$rows); float v; if($from<.5) v=ph0(at,$cols*1.4); else if($from>1.5) v=hash(c+$seed); else { float x0=$pos*.01+(noise(vec2(at.y*2.6+$seed,3.))-.5)*$wander*.01; float w=max(.01,$wide*.01*(.55+.9*h1(c.y,$seed))); v=exp(-sq(sq((at.x-x0)/w))*.8)*1.05; float s2=step(.5,h1($seed,2.)); vec2 e=(at-vec2(s2,0.))*vec2(2.4,4.); v=max(v,exp(-dot(e,e))); if(uMv>0.) v+=.12*sin(uPh+at.y*6.); }
      return clamp(v+(hash(c+$seed*3.1)-.5)*$jit*.011,0.,.9999); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float x=u.x*$ribs, i=floor(x), f=fract(x), ry=floor(u.y*$rows); vec2 px=floor(u*uRes/max(1.,uU*.62)); float tick=step(1.,mod(px.y,4.))*step(.5,$hatch*.01+hash(vec2(i,ry))*.5); float S=$split; vec3 o; for(int k=0;k<3;k++){ float sh=k==0?-S:k==2?S:0.; float q=(i+.5+sh+(k==1&&$hatch>0.?(tick>.5?0.:-1.):0.))/$ribs; o[k]=step1(lv(vec2(floor(clamp(q,0.,.9999)*$cols),ry)))[k]; }
        float L=lum(o), D=$dark*.01, g=(hash(px+$seed)-.5)*$grain*.01, g2=(hash(px*1.7+$seed+9.)-.5)*$grain*.01; float lean=(h1(i,$seed+2.)-.5)*.12; float w=.5-.5*cos(6.28318*clamp(f+lean*f*(1.-f)*4.,0.,1.)); w=mix(w,pow(w,.6),L); float sh=clamp(.14+L*1.75+(w-.62)*(1.55-.55*L)*D*1.6+g*(.5+.7*(1.-abs(2.*L-1.)))*mix(1.,.55,step(.72,L)*step(.25,w)),0.,1.); float ln=smoothstep(.34,.03,w+g2*.16)*D*1.45; float mid=1.-abs(2.*L-1.); sh*=1.-clamp(ln,0.,.94); o=o*(.17+.87*sh); o=mix(o,o*vec3(.86,.66,.5),clamp(ln*1.3,0.,1.)*L*.55); o=mix(o,vec3(lum(o))*.4+.6,max(0.,w-.8)*2.2*mid*D*.5*(.7+g2)); o*=1.-.1*L*D*(1.-w); o+=g*.09*(1.-L*.8); return vec4(max(o,0.),1.); }`,
  },
  {
    id: 'stripeloom', g: 'kata', n: ['Tear de listras', 'Stripe loom'],
    p: [
      n('stripes', 'Listras na largura', 'Stripes across', 10, 500, 1, 150, 90, 220), n('zones', 'Panos por cima', 'Cloths on top', 0, 10, 1, 4, 2, 7), n('bands', 'Faixas embaixo', 'Bands at the bottom', 0, 8, 1, 4, 2, 6),
      r('low', 'Altura das faixas', 'Band height', 0, 100, 1, 34, '%', 20, 50), r('thin', 'Listra fina', 'Thin stripes', 5, 95, 1, 40, '%', 25, 60), r('rag', 'Ponta desfiada', 'Frayed ends', 0, 300, 1, 100, '%', 40, 180),
      n('threads', 'Fios atravessados', 'Cross threads', 0, 40, 1, 14, 6, 24), r('fine', 'Espessura do fio', 'Thread thickness', 1, 40, 1, 6, '', 4, 10), r('edge', 'Contorno das listras', 'Stripe outline', 0, 100, 1, 46, '%', 20, 70), r('dash', 'Fileiras de quadrados', 'Rows of squares', 0, 100, 1, 50, '%', 20, 80), r('mix', 'Cores misturadas', 'Mixed colors', 0, 100, 1, 42, '%', 20, 70), d(),
    ],
    glsl: `vec3 st(float i,float id,float k,float y){ float n1=float(max(1,uPn)); float a=id<12.?.5/n1:id<22.?1.5/n1:h1(id,$seed), b=id<12.?(1.5+floor(h1(3.,$seed)*(n1-2.)))/n1:h1(id+7.,$seed+1.), h=h1(i,id+3.); float T=$mix*.01; if(k<.5) return h1(i,id+5.)<T*.3?pal(b+.31):pal(a); float seg=h1(i,id+6.)<T?floor(y*(2.+3.*h1(i,id))+h1(i,id+8.)):0.; if(seg>0.) h=h1(i+seg*17.,id+3.); return h<T?pal(h*7.+b):pal(b==a?b+.4:b); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float x=u.x*$stripes, i=floor(x), f=fract(x), tw=$thin*.01, k=step(1.-tw,f); float one=1.25/uRes.x*$stripes, oy=1.4/uRes.y; float L=1.-($bands>.5?$low*.01:0.); vec3 o; float id=11., yy=u.y; float ed=0.;
        if(u.y<L){ float y=u.y/L; yy=y; o=st(i,id,k,y); for(int z=0;z<10;z++){ if(float(z)>=$zones) break; float q=float(z)+$seed*1.3; float w=z==0?.68:.05+.26*h1(q,1.), x0=z==0?.05+.1*h1(q,2.):h1(q,2.)*(1.-w), y0=z==0?.1+.05*h1(q,3.):.05+.6*h1(q,3.), hh=z==0?1.:.12+.8*h1(q,4.); float r0=(h1(i,q+5.)-.5)*.05*$rag*.01*(h1(i,q)>.7?3.:.6); x0=floor(x0*$stripes)/$stripes; if(u.x>=x0&&u.x<x0+w&&y>y0+r0&&y<y0+hh+r0&&h1(i,q+9.)<(z==0?.98:.76)){ if(z==0||k>.5||h1(i,q+2.)<.6){ id=z==0?20.:24.+q; o=st(i,id,k,y); if(y<y0+r0+oy*1.6/L) ed=1.; } } }
        } else { float y=(u.y-L)/(1.-L)*$bands, b=floor(y), fy=fract(y); id=60.+b; float cut=floor(h1(b,$seed+4.)*3.)*.16+.6; if(u.x>cut) id+=30.; if(u.x<.06) id+=70.; k=step(1.-clamp(tw+.12,0.,.95),f); o=st(i,id,k,fy); float e=.09+.1*h1(id,5.); float r2=floor(fy/e); if(r2<3.) { float hh=h1(id,20.+r2); o=k>.5?mix(o,pal(h1(id,8.+r2)),step(.4,hh)):pal(h1(id,12.+r2)); if(fract(fy/e)<.1) ed=1.; } if(k>.5&&h1(i,id+1.)<.16*$rag*.01&&fy>h1(i,id+2.)) o=pal(h1(i,id)*5.); if(fy<oy*$bands/(1.-L)*1.4) ed=1.; }
        float nr=floor(u.y*46.); if(h1(nr,$seed+13.)<$dash*.0034&&u.y<L){ float fy=fract(u.y*46.); if(k<.5||h1(nr,2.)<.3){ if(fy>.16&&fy<.84) o=h1(floor(i/6.),nr)<.8?pal(h1(nr,$seed+14.)):o; } else if(h1(nr,4.)<.5&&(fy<.1||fy>.9)) ed=1.; }
        if(min(abs(f-(1.-tw)),min(f,1.-f))<one*.55) ed=max(ed,step(h1(i,id+15.),.75)); o=mix(o,h1(id,16.)<.5?o*.45:mix(pal(h1(id,17.)),vec3(1.),.15),ed*$edge*.01);
        for(int j=0;j<40;j++){ if(float(j)>=$threads) break; float q=float(j)+$seed*2.7, g=floor(float(j)/4.), y=h1(g,$seed+6.)*.96+(float(j)-g*4.)*.0105+(uMv>0.?.004*sin(uPh+q):0.); float th=$fine*.0005*(.6+h1(q,7.)); if(abs(u.y-y)<th+oy){ float w=mod(i+float(j),2.); float a=h1(g,3.)*.5, z=a+.35+.65*h1(g,4.); if(u.x>a&&u.x<z&&(k<.5||w<.5&&h1(i,q)<.5)) o=abs(u.y-y)<th?pal(h1(q,5.)):mix(o,o*.5,$edge*.01); } }
        return vec4(o+grit(uv)*.03,1.); }`,
  },
  {
    id: 'ribbands', g: 'glass', n: ['Faixas caneladas', 'Ribbed bands'],
    p: [
      n('rows', 'Faixas', 'Bands', 1, 40, 1, 7, 4, 12), r('uneven', 'Alturas diferentes', 'Uneven heights', 0, 100, 1, 85, '%', 40, 100), n('ribs', 'Canelas', 'Ribs', 2, 200, 1, 26, 14, 48), r('vary', 'Canela muda por faixa', 'Ribs change per band', 0, 100, 1, 70, '%', 30, 100),
      r('deep', 'Força da canela', 'Rib strength', 0, 200, 1, 100, '%', 50, 150), r('thick', 'Largura da canela', 'Rib width', 3, 90, 1, 24, '%', 14, 40), r('hard', 'Faixas de corte seco', 'Hard-cut bands', 0, 100, 1, 34, '%', 10, 60), r('plain', 'Trechos lisos', 'Smooth stretches', 0, 100, 1, 30, '%', 10, 50), r('mute', 'Cor suave', 'Muted color', 0, 100, 1, 25, '%', 0, 50),
      r('room', 'Margem dos lados', 'Side margin', 0, 80, 1, 0, '%', 0, 30), r('head', 'Margem em cima e embaixo', 'Top and bottom margin', 0, 80, 1, 0, '%', 0, 30), r('grain', 'Grão', 'Grain', 0, 200, 1, 40, '%', 10, 80), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Sozinho', 'On its own']], 1), d(),
    ],
    glsl: `vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); vec2 m=vec2($room,$head)*.005; if(any(lessThan(u,m))||any(greaterThan(u,1.-m))) return vec4(uBg,1.); u=(u-m)/(1.-2.*m); float T=0., y=0., b=0., h0=0.; for(int i=0;i<40;i++){ if(float(i)>=$rows) break; T+=mix(1.,.16+1.7*pow(h1(float(i),$seed),1.7),$uneven*.01); } float Y=u.y*T; for(int i=0;i<40;i++){ h0=mix(1.,.16+1.7*pow(h1(float(i),$seed),1.7),$uneven*.01); if(Y<y+h0||float(i)>=$rows-1.) break; y+=h0; b+=1.; }
      float cut=.3+.45*h1(b,$seed+2.), sd=u.x>cut?1.:0., q=b*2.+sd; float N=max(2.,floor($ribs*mix(1.,.5+1.2*h1(b,$seed+5.),$vary*.01))); float x=u.x*N+(uMv>0.?TURN*uPh/6.2831853:0.), f=fract(x), c=(floor(x)+.5)/N; float t=u.x;
      vec3 A,B,C,E; if($from<.5){ float yy=1.-(y+h0*.5)/T; A=pic(vec2(c,yy),lod(N)); B=pic(vec2(min(1.,c+.08),yy),lod(N)); C=pic(vec2(c-.12,yy+.05),lod(N)); E=pic(vec2(c+.2,yy),lod(N)); } else { A=pal(h1(b,$seed+7.)); B=pal(h1(b,$seed+8.)); C=pal(h1(b,$seed+9.)); E=pal(h1(b,$seed+10.)); if(A==C) C=pal(h1(b,$seed+7.)+1.51/float(max(2,uPn))); }
      bool flat1=h1(q,$seed+11.)<$plain*.01, hard=h0/T<.09&&h1(b,$seed+3.)<$hard*.02||h1(b,$seed+3.)<$hard*.004; vec3 base=mix(A,mix(A,B,.8),smoothstep(0.,1.,t)); vec3 rib=mix(C,mix(C,E,.6),smoothstep(.1,1.,t)); vec3 o; float W=$thick*.01, K=$deep*.01;
      if(flat1){ float v=noise(vec2(t*3.+b*7.,b)); o=mix(mix(A,C,smoothstep(.2,.8,v)),B,.45*smoothstep(.3,.9,noise(vec2(t*4.5+b*3.,9.)))); o*=1.-.07*K*step(.86,f); o+=.05*K*step(f,.1); }
      else if(hard){ o=f<W?rib*(.8+.5*t):mix(base,base*1.12,step(.5,h1(floor(x),b))); o=mix(o,E,step(f,W)*step(.72,h1(floor(x),b+4.))); }
      else { float s1=smoothstep(-.02,.05,f)*(1.-smoothstep(W*.8,W*1.35,f))*1.35; float s2=smoothstep(W*.7,W*1.15,f)*(1.-smoothstep(W*1.15,W*2.1,f)); o=base*(1.08-.24*f*K); o=mix(o,rib*(1.02+.12*t),clamp(s1*K*(.55+.6*t),0.,1.)); o=mix(o,mix(E,vec3(1.),.28),clamp(s2*K*smoothstep(.12,.95,t)*.8,0.,1.)); }
      float g=lum(o); o=mix(o,mix(vec3(g),o,.45)*.8+.1,$mute*.01); return vec4(o+grit(uv)*$grain*.0019,1.); }`,
  },
  {
    id: 'stairweave', g: 'dither', n: ['Escada de trama', 'Weave staircase'],
    p: [
      n('count', 'Pontos no lado maior', 'Dots on the long side', 40, 900, 1, 356, 240, 480), n('rows', 'Degraus', 'Steps', 2, 80, 1, 26, 14, 40), r('lean', 'Inclinação da escada', 'Staircase slant', -100, 100, 1, 34, '%', -60, 60), n('parts', 'Colunas de cor', 'Color columns', 2, 16, 1, 8, 5, 12),
      r('dots', 'Área pontilhada', 'Dotted area', 0, 100, 1, 34, '%', 15, 55), r('bars', 'Área deitada', 'Horizontal area', 0, 100, 1, 34, '%', 15, 55), n('fat', 'Listra', 'Stripe', 1, 24, 1, 5, 3, 8), r('round', 'Ponto redondo', 'Round dots', 0, 100, 1, 70, '%', 0, 100), r('jag', 'Degrau irregular', 'Uneven steps', 0, 300, 1, 100, '%', 50, 200),
      r('bits', 'Blocos soltos', 'Loose blocks', 0, 100, 1, 34, '%', 15, 60), d(),
    ],
    glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), e=g-c-.5; vec2 Z=G(vec2(1.),$count); float H=max(2.,floor(Z.y/$rows)), b=floor(c.y/H), t=b*H/Z.y; float x=c.x/Z.x; float id=0., near=1e4; for(int i=1;i<16;i++){ if(float(i)>=$parts) break; float k=float(i)/$parts; float X=k-$lean*.01*(t-.5)*(1.15-k)+(h1(b,float(i)+$seed)-.5)*.055*$jag*.01+(uMv>0.?.02*sin(uPh+b*.5):0.); if(x>X){ id=float(i); near=(x-X)*Z.x; } }
      float P=max(1.,$parts-1.), k=id/P, q=id+$seed*1.9, F=$fat; float sh=b*floor(1.+h1($seed,6.)*2.); float wv=k<$dots*.01?0.:k<1.-$bars*.01?1.:2.; float S; if(id<1.5) S=0.; else if(wv<.5) S=mod(floor((c.x+sh)/F),2.); else if(wv<1.5) S=floor(mod((c.x+sh)/max(1.,F-1.),3.)); else S=mod(floor((c.y+floor(h1(b,9.)*3.))/max(1.,floor(F*.45))),3.)+3.*floor(h1(b,id)*2.);
      vec3 A=pal(h1(q,1.+S*3.)), B=pal(h1(q,2.+S*5.)), D=mix(uBg,pal(h1(q,3.+S)),.06); float ck=mod(c.x+c.y,2.), fill=wv<.5?0.:wv<1.5?(h1(q,20.+S)<.45?1.:0.):(h1(q,30.+S)<.8?1.:0.); float rr=length(e), pt=mix(1.,1.-smoothstep(.42,.62,rr),$round*.01);
      vec3 o; if(fill>.5) o=(wv>1.5?mod(S,3.)<.5:S>.5&&S<1.5)?mix(uBg,A,.08):A; else { float two=mod(floor(c.x*.5)+floor(c.y*.5),2.); o=mix(D,ck<.5?(two<.5?A:B):D,ck<.5?pt:1.); if(id<1.5) o=mix(uBg,ck<.5?mix(A,B,mod(floor(c.y*.5)+floor(b*.34),2.)*.85):mix(uBg,B,.22+.2*step(.5,h1(b,3.))),ck<.5?pt:1.); else if(h1(q,40.+S)<.4) o=ck<.5?mix(A,mix(A,vec3(1.),.4),1.-pt):mix(A,B,.7); }
      float wb=floor(H*.72); if(near<wb&&h1(b,id+31.)<$bits*.01){ vec3 K=pal(h1(b,id+2.)); o=k<.62?(ck<.5?mix(K,vec3(1.),.5*pt):K):K; } return vec4(o,1.); }`,
  },
  {
    id: 'sweep', g: 'kata', n: ['Curva em fatias', 'Sliced curve'],
    p: [
      n('rows', 'Fatias', 'Slices', 2, 400, 1, 26, 14, 60), r('pos', 'Lugar da curva', 'Curve position', -50, 150, 1, 36, '%', 25, 60), r('high', 'Altura da dobra', 'Bend height', 5, 95, 1, 38, '%', 25, 70), r('top', 'Abre em cima', 'Opens at the top', -200, 200, 1, 55, '%', -80, 80), r('low', 'Abre embaixo', 'Opens at the bottom', -200, 200, 1, 26, '%', -80, 80),
      r('tight', 'Cores apertadas', 'Tight colors', 1, 100, 1, 55, '%', 30, 80), r('span', 'Largura das cores', 'Color width', 5, 300, 1, 100, '%', 60, 180), r('fade', 'Muda de cor na altura', 'Color shift in height', 0, 100, 1, 80, '%', 30, 100), r('jag', 'Fatia fora do lugar', 'Slice offset', 0, 100, 1, 0, '%', 0, 30), d(),
    ],
    show: { seed: (v) => v.jag > 0 },
    glsl: `vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float b=floor(u.y*$rows), y=(b+.5)/$rows, K=$high*.01; float a=max(0.,K-y)/K, z=max(0.,y-K)/(1.-K); float cx=$pos*.01+$top*.01*pow(a,1.9)+$low*.01*pow(z,1.5)+(h1(b,$seed)-.5)*$jag*.003+(uMv>0.?.05*sin(uPh+y*4.):0.); float d1=(u.x-cx)*uRes.x/max(uRes.x,uRes.y)/($span*.01); d1*=1.+.9*a; d1/=1.+.5*z; float S=.5+$tight*.4; float off=.5714; float t=off+(d1<0.?off:1.-off)*sign(d1)*log(1.+abs(d1)*S)/log(1.+.62*S);
      vec3 o=along(clamp(t,0.,1.)); int N=max(1,uPn); float F=$fade*.01; vec3 L=mix(pk(0),pk(1),y), R=y<.5?mix(pk(N-2>0?N-2:0),pk(N-1),y*2.):mix(pk(N-1),pk(1),y*2.-1.); o=mix(o,L,F*smoothstep(.2,.02,t)); o=mix(o,R,F*smoothstep(.86,.97,t)); return vec4(o,1.); }`,
  },
  {
    id: 'sunbands', g: 'kata', n: ['Sol entre faixas', 'Sun between bands'],
    p: [
      n('bands', 'Faixas', 'Bands', 1, 14, 1, 6, 3, 8), r('uneven', 'Alturas diferentes', 'Uneven heights', 0, 100, 1, 70, '%', 30, 100), r('size', 'Tamanho do sol', 'Sun size', 5, 300, 1, 84, '%', 60, 130), r('soft', 'Borda do sol', 'Sun edge blur', 0, 200, 1, 40, '%', 15, 90), r('pos', 'Lugar do sol', 'Sun position', 0, 100, 1, 50, '%', 30, 70),
      n('teeth', 'Dentes', 'Teeth', 2, 300, 1, 70, 40, 120), r('bite', 'Tamanho do dente', 'Tooth size', 0, 200, 1, 60, '%', 25, 120), r('flow', 'Curva da faixa', 'Band curve', 0, 200, 1, 100, '%', 50, 160), r('grain', 'Grão', 'Grain', 0, 200, 1, 18, '%', 0, 60), d(),
    ],
    glsl: `vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float T=0.,y=0.,b=0.,h=1.; for(int i=0;i<14;i++){ if(float(i)>=$bands) break; bool sn=i%3==1; T+=mix(1.,sn?(i==1?2.2:1.15):.45+.9*h1(float(i),$seed),$uneven*.01); } float Y=u.y*T; for(int i=0;i<14;i++){ bool sn=i%3==1; h=mix(1.,sn?(i==1?2.2:1.15):.45+.9*h1(float(i),$seed),$uneven*.01); if(Y<y+h||float(i)>=$bands-1.) break; y+=h; b+=1.; } float v=(Y-y)/h; int B=int(b); vec3 o; float asp=uRes.x/uRes.y, bh=h/T;
      if(B%3==1){ bool up=B%6==1; vec2 p=vec2((u.x-$pos*.01)*asp,(up?v:v-1.)*bh); float R=$size*.0045*asp; if(!up) p.y-=R*.55; else p.y+=R*.05; float e=max(.002,$soft*.0035*asp); float s1=1.-smoothstep(R-e,R+e*.4,length(p)); vec3 S=mix(pk(0),pk(1),smoothstep(.0,.75,up?p.y/R:1.+p.y/R*.2)); o=mix(uBg,S,s1); }
      else { float X=u.x*$teeth, tz=fract(X), i=floor(X); float t2=(1.-tz)*$bite*.0025*(.5+u.x); int set=(B%3==0)?0:1; float W=$flow*.01; vec3 a,c,e,g; if(set==0){ a=pk(0); c=pk(2); e=pk(3); g=mix(pk(0),pk(2),.75)*.35; } else { a=vec3(.05); c=pk(4); e=pk(5); g=mix(pk(4),vec3(0.),.7); }
        float vv=v+t2; if(set==0){ float d1=vv-(.1+.75*W*pow(u.x,.9)+.05*sin(u.x*4.+$seed)), d2=vv-(.93-.12*W*u.x*(1.-u.x)*2.+.02*sin(u.x*9.)); o=mix(mix(g,a,smoothstep(-.65*u.x-.1,-.05,d1)),e,exp(-sq(d1/(d1>0.?.018+.02*(1.-u.x):.07+.1*(1.-u.x))))); vec3 lo=mix(c,e,exp(-sq(d2/.045))); lo=mix(lo,a,smoothstep(.01,.08,d2)); o=mix(o,lo,smoothstep(0.,.07,d1)); o=mix(o,a,smoothstep(.75,1.,u.x)*.75); }
        else { float m=.5+.12*sin(u.x*3.+$seed); float w=.05+.34*W*smoothstep(.12,.6,u.x)*(1.-smoothstep(.62,1.,u.x)); float q=(vv-m)/max(.02,w); o=mix(a,c,exp(-sq(max(0.,abs(q)-.55)*2.2))*smoothstep(.1,.4,u.x)); o=mix(o,g,smoothstep(.8,.3,abs(q))*smoothstep(.34,.56,u.x)); o=mix(o,a,smoothstep(.8,1.,u.x)*.8); float gl=exp(-sq((u.x-.28)*3.4))*smoothstep(.45,1.,vv); o=mix(o,e,gl*.95); } }
      return vec4(o+grit(uv)*$grain*.0022,1.); }`,
  },
  {
    id: 'pixstrata', g: 'dither', n: ['Manchas em pixel', 'Pixel strata'],
    p: [
      n('count', 'Pixels no lado maior', 'Pixels on the long side', 10, 400, 1, 104, 70, 150), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Manchas', 'Streaks'], ['Arcos', 'Arcs']], 1), r('size', 'Tamanho do desenho', 'Drawing size', 10, 400, 1, 100, '%', 70, 160), r('long', 'Esticado', 'Stretched', 0, 100, 1, 60, '%', 30, 85),
      r('ang', 'Ângulo', 'Angle', 0, 360, 1, 28, '°'), r('rough', 'Borda irregular', 'Rough edge', 0, 300, 1, 100, '%', 40, 170), r('line', 'Linha entre pixels', 'Line between pixels', 0, 60, 1, 10, '%', 0, 20), r('motif', 'Mini desenho no pixel', 'Tiny drawing in the pixel', 0, 100, 1, 0, '%', 0, 100), r('tint', 'Variação leve de cor', 'Slight color variation', 0, 100, 1, 18, '%', 5, 35),
      r('con', 'Contraste', 'Contrast', 20, 400, 1, 150, '%', 100, 220), s('ink', 'Cor da linha', 'Line color', [['Fundo', 'Background'], ['Clara', 'Light']], 1), d(),
    ],
    glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), f=g-c; vec2 at=iG(c+.5,$count); float A=-$ang*.0174533; vec2 p=(at-.5)*uRes/min(uRes.x,uRes.y); if(uMv>0.) p+=.05*vec2(cos(uPh),sin(uPh)); float N=float(max(1,uPn)); float v; int lv;
      float R=(hash(c+$seed)-.5)*$rough*.01;
      if($from>1.5){ vec2 o=vec2(1.05,1.25)+.3*(vec2(h1($seed,1.),h1($seed,2.))-.5); vec2 q=(p+.5*uRes/min(uRes.x,uRes.y))-o*uRes/min(uRes.x,uRes.y); float r0=length(q*vec2(.62,1.)), an=atan(q.y,q.x+1e-6); float z=r0*mix(9.,52.,$long*.01)/($size*.01)+3.4*(noise(vec2(an*2.2+$seed,r0*2.))-.5)*2.+R*.55+(noise(vec2(an*9.,r0*120.))-.5)*$rough*.022; float k=floor(z); float r1=r0*1./($size*.01); lv=r1>1.32||r1<.52?0:int(h1(k,$seed+3.)*.9999*N); if(r1<=1.32&&r1>=.52&&h1(k,$seed+8.)<.25) lv=int(mod(float(lv)+1.,N)); }
      else { if($from<.5) v=ph0(at,$count); else { vec2 q=mat2(cos(A),-sin(A),sin(A),cos(A))*p/($size*.01); float L=$long*.01; vec2 e=vec2(mix(1.6,.62,L),mix(1.6,2.5,L)); v=noise(q*e+$seed*1.37)*.8+noise(q*e*2.7+$seed)*.2; v+=(noise(q*e*vec2(6.,9.)+$seed)-.5)*.16*$rough*.01; } v=clamp((v-.5)*$con*.01*($from<.5?1.:1.35)+.5+R*.13,0.,.9999); lv=int(v*N); }
      vec3 o=pk(lv); o*=1.+(hash(c+5.)-.5)*$tint*.004; o=mix(o,pk(lv+1),noise(at*5.+$seed)*$tint*.0022); if($motif>0.){ vec2 e=f-.5, a=abs(e); int m=int(mod(float(lv),6.)); float aa=fwidth(g.x)*.7, q=9.; vec2 d=(e+e.yx*vec2(1.,-1.))*.7071; if(m==0) q=max(length(e*vec2(1.25,.9))-.2,e.x-.02); else if(m==1) q=min(min(abs(a.x-.24),abs(a.y-.24))-.055,length(a-.24)-.12), q=max(q,max(a.x,a.y)-.4); else if(m==2) q=min(max(abs(e.x-e.y)*.7-.06,length(e)-.3),length(a-.17)-.0+step(0.,-(e.x*e.y))*.5-.085); else if(m==3) q=min(max(abs(e.y+e.x*.35)-.06,a.x-.26),max(abs(e.x+e.y*.35)-.06,a.y-.26)), q=min(q,min(length(e-vec2(.19,-.12))-.07,length(e+vec2(.19,-.12))-.07)); else if(m==4){ vec2 w=e-vec2(.12,.12); q=max(abs(length(w)-.24)-.055,max(w.x-.06,w.y-.1)); q=max(q,-(w.x+w.y)-.42); } else q=length(e)-.17; o=mix(o,uBg*.45,(1.-smoothstep(-aa,aa,q))*$motif*.01); }
      float w=$line*.005; if(w>0.){ vec2 e=min(f,1.-f); float aa=fwidth(g.x)*.5; o=mix($ink>.5?mix(o,vec3(1.),.62):uBg,o,smoothstep(w-aa,w+aa,min(e.x,e.y))); } return vec4(o,1.); }`,
  },
  {
    id: 'meshpix', g: 'dither', n: ['Pixel com malha', 'Meshed pixels'],
    p: [
      n('count', 'Pixels no lado maior', 'Pixels on the long side', 10, 400, 1, 78, 56, 120), r('con', 'Contraste', 'Contrast', 20, 400, 1, 170, '%', 110, 240), r('mesh', 'Áreas com malha', 'Meshed areas', 0, 100, 1, 72, '%', 25, 75), n('area', 'Tamanho da área', 'Area size', 1, 40, 1, 7, 4, 12), r('fine', 'Mini desenhos', 'Tiny drawings', 0, 100, 1, 60, '%', 30, 90),
      r('line', 'Espessura da malha', 'Mesh line', 2, 45, 1, 11, '%', 7, 16), r('swap', 'Pixels trocados', 'Swapped pixels', 0, 100, 1, 24, '%', 8, 40), r('join', 'Pixels unidos', 'Joined pixels', 0, 100, 1, 36, '%', 15, 60), d(),
    ],
    glsl: `int nr(vec3 a,int skip){ float m=1e9; int k=0; for(int i=0;i<=uPn;i++){ if(i==skip) continue; vec3 z=(i==uPn?uBg:uPal[i])-a; float q=dot(z,z*vec3(.9,1.3,.8)); if(q<m){ m=q; k=i; } } return k; } vec3 kc(int i){ return i>=uPn?uBg:uPal[i]; }
      int ck(vec2 c){ vec2 big=floor(c/2.)*2.; if(hash(big+$seed)<$join*.01) c=mix(c,big+.5,step(.5,hash(big+5.))); vec2 at=iG(c+.5,$count); vec3 a=pic(vec2(at.x,1.-at.y),lod($count)); a=clamp((a-.5)*$con*.01+.5+(hash(c+$seed)-.5)*.22,0.,1.); int k=nr(a,-1); if(hash(c+$seed*2.+7.)<$swap*.006) k=nr(a,k); return k; }
      vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), f=g-c; int k=ck(c); vec3 o=kc(k); float dark=lum(o); vec2 z=floor((c+floor(noise(c*.13+$seed)*9.))/$area); float h=hash(z+$seed*1.7); float w=$line*.005, aa=fwidth(g.x)*.6; int j=int(mod(float(k)+1.+floor(hash(z+float(k)*3.)*float(uPn)),float(uPn+1))); vec3 J=dark<.8&&dark>.12&&hash(z+float(k))<.75?vec3(1.)*max(lum(kc(0)),.9):kc(j);
        if(h<$mesh*.01){ float lx=1.-smoothstep(w-aa,w+aa,min(f.x,1.-f.x)), ly=1.-smoothstep(w-aa,w+aa,min(f.y,1.-f.y)); vec2 vx=vec2(f.x<.5?c.x:c.x+1.,floor(g.y*2.)), vy=vec2(floor(g.x*2.),f.y<.5?c.y:c.y+1.); float on=max(lx*step(hash(vx+3.),.8),ly*step(hash(vy*1.3+8.),.8)); o=mix(o,J,on); }
        float r1=hash(c+$seed+21.); if(r1<$fine*.0062){ vec2 e=f-.5; float q=9., t=hash(c+$seed+31.); if(t<.5) q=max(abs(e.x-e.y)*.707-w*.8,length(e)-.17); else if(t<.68){ vec2 b=abs(e-vec2(.16,.1)); float m=max(b.x,b.y); q=abs(m-.11)-w*.7; } else if(t<.86){ vec2 b=f-vec2(hash(c+1.)<.5?0.:1.,1.); q=abs(length(b)-.5)-w*.8; } else q=min(max(abs(e.x)-w*.7,abs(e.y)-.3),max(abs(e.y)-w*.7,abs(e.x)-.3)); vec3 I=kc(int(mod(float(k)+1.+floor(hash(c+41.)*float(uPn)),float(uPn+1)))); o=mix(o,I,1.-smoothstep(-aa,aa,q)); } return vec4(o,1.); }`,
  },
  {
    id: 'splinter', g: 'kata', n: ['Lascas', 'Splinters'],
    p: [
      n('count', 'Detalhe', 'Detail', 60, 1600, 1, 520, 320, 760), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Nuvem', 'Cloud']], 1), r('fill', 'Quanto preenche', 'Coverage', 0, 200, 1, 100, '%', 60, 140), r('size', 'Maior peça', 'Largest piece', 1, 100, 1, 34, '', 18, 56), r('corner', 'Cresce pro canto', 'Grows to the corner', 0, 100, 1, 80, '%', 20, 100), r('long', 'Deitadas', 'Horizontal', 0, 100, 1, 50, '%', 20, 80),
      r('accent', 'Cor de destaque', 'Accent color', 0, 100, 1, 9, '%', 3, 20), r('shade', 'Sombra entre peças', 'Shade between pieces', 0, 100, 1, 60, '%', 30, 80), r('dots', 'Pontos no fundo', 'Background dots', 0, 100, 1, 50, '%', 0, 80), r('dust', 'Poeira de pixel', 'Pixel dust', 0, 200, 1, 100, '%', 50, 150), r('streak', 'Riscos', 'Streaks', 0, 100, 1, 45, '%', 15, 70), d(),
    ],
    glsl: `float den(vec2 a){ if($from<.5) return smoothstep(.12,.8,ph0(a,60.)); vec2 q=a*uRes/min(uRes.x,uRes.y), o=uRes/min(uRes.x,uRes.y); vec2 e=(q-o*vec2(.43,.5))*vec2(2.7,2.1); float v=exp(-dot(e,e)*1.5)*.85;  v*=.55+.9*noise(a*7.+$seed); return clamp(v*1.25-.2,0.,1.); }
      vec3 tone(float h,float k){ float A=$accent*.01; int N=max(1,uPn); if(h<A) return pk(N-1); vec3 b=N>1?pk(int(fract(h*17.3)*float(max(1,N-1)))):pk(0); return b*mix(1.,.35+.75*k,$shade*.01); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); vec2 c=floor(G(u,$count)); vec2 at=iG(c+.5,$count); vec3 o=uBg; float S=$size*$count/520.; vec2 dg=mod(c,vec2(max(4.,floor(12.*$count/520.)))); if(max(dg.x,dg.y)<1.5&&hash(floor(c/12.)+$seed)<$dots*.012) o=mix(uBg,pk(1),.55); float D0=den(at); { float n1=hash(c+$seed*1.3); if(n1<D0*D0*.0055*$dust) o=mix(uBg,mix(pk(1),pk(3),step(.86,hash(c+77.))*.7),.25+.75*hash(c+55.)); } float gr=mix(1.,smoothstep(.5,1.05,(at.x+at.y)*.62),$corner*.01);
        for(int l=6;l>=2;l--){ float L=float(l), sz=max(1.,S*pow(.6,L)); bool lay=hash(vec2(L,$seed+2.))<$long*.01; vec2 z=max(vec2(1.),floor(sz*(lay?vec2(1.7,.7):vec2(1.05,.95)))); vec2 g=c+floor(vec2(h1(L,$seed),h1(L+9.,$seed))*z); g.x+=floor(h1(floor(g.y/z.y),L)*z.x*(l<2?.35:1.)); vec2 id=floor(g/z), f=g-id*z; vec2 m=iG((id+.5)*z-floor(vec2(h1(L,$seed),h1(L+9.,$seed))*z),$count); float D=den(m)*$fill*.01; if(l<3) D*=mix(1.,.4+.6*gr,.6); float h=hash(id+L*13.+$seed); float p=l==2?D*D*.34:l<5?D*(.34+.8*D)+.003:D*.42+.004; if(h<p){ float w=max(1.,floor(z.x*(l<3?.74+.2*hash(id+4.):.55+.45*hash(id+4.)))), hh=max(1.,floor(z.y*(l<3?.72+.18*hash(id+6.):.6+.4*hash(id+6.)))); if(f.x<w&&f.y<hh) { vec3 T=tone(hash(id+L+2.),hash(id+L+8.)); T*=1.+.12*(.5-f.x/w)+(hash(floor(c/2.)+L)-.5)*.08;  o=T; } } }
        if($corner>0.){ vec2 q=at*uRes/min(uRes.x,uRes.y), O=uRes/min(uRes.x,uRes.y); float Rh=max(3.,floor(S*.62)), rw=floor(c.y/Rh), fy=mod(c.y,Rh); float wx=c.x+h1(rw,$seed)*S*3., W=S*.72; float cl=floor(wx/W), fx=wx-cl*W; float sp=h1(cl,rw+7.); if(sp<.3){ W*=.5; cl=cl*2.+floor(fx/W); fx=mod(fx,W); cl+=.5; } vec2 mid=iG(vec2((floor(wx/(S*.72))+.5)*S*.72-h1(rw,$seed)*S*3.,(rw+.5)*Rh),$count)*uRes/min(uRes.x,uRes.y); float far=length((mid-O)*vec2(1.2,.92))+(h1(rw,3.)-.5)*.13+(h1(cl,rw+2.)-.5)*.1; float edge=.78*$corner*.01, hh=h1(cl,rw+4.); if(far<edge){ bool on=hh<mix(.97,.5,smoothstep(edge*.55,edge,far)); if(on&&fx<floor(W*.86)&&fy<floor(Rh*(.7+.18*h1(cl,rw+5.)))) o=tone(h1(cl,rw+6.),h1(cl,rw+8.))*(1.+.14*(.5-fx/W)); else o=uBg*.8; } }
        float ly=floor(c.y/2.); float sx=floor(c.x/(26.*$count/520.)+h1(ly,3.)*9.); float hs=hash(vec2(sx,ly)+$seed); if(hs<$streak*.01*(.05+.3*den(at))&&mod(c.y,2.)<1.) o=tone(hash(vec2(sx,ly)+2.),.8); return vec4(o,1.); }`,
  },
].map(make);
