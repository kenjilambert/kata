// Papel cortado: colcha de rosáceas, painéis de recorte e totem listrado. Nascem
// sozinhos, só com a paleta; a tesoura é torta de verdade, a grade não.
import { SIGNAL_KIT } from './effects-signal.js';
import { keyed } from './effects-make.js';

const KIT = `${SIGNAL_KIT}
  vec3 pk(int i){ return uPal[i%max(1,uPn)]; }
  vec3 pal(float h){ return uPal[int(fract(h)*.9999*float(max(1,uPn)))]; }
  float sq(float x){ return x*x; }
  float h1(float a,float b){ return hash(vec2(a*1.731+.37,b*2.417+.91)); }
  float fall(float x,float w){ return smoothstep(w,-w,x); }
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: KIT + e.glsl }) });

export const CUT = ({ r, n, s, d }) => [
  {
    id: 'rosequilt', g: 'kata', n: ['Colcha de rosáceas', 'Rosette quilt'],
    p: [
      n('cols', 'Quadros na largura', 'Squares across', 4, 40, 1, 14, 10, 20), n('blades', 'Pétalas da rosácea', 'Rosette blades', 4, 60, 1, 18, 12, 28), n('lines', 'Listras por quadro', 'Stripes per square', 1, 16, 1, 5, 3, 7), n('check', 'Xadrez por quadro', 'Checks per square', 1, 10, 1, 3, 2, 5),
      r('big', 'Rosáceas grandes', 'Large rosettes', 0, 100, 1, 60, '%', 30, 85), s('mid', 'Centro', 'Center', [['Pirâmide', 'Pyramid'], ['Painel', 'Panel'], ['Sem centro', 'None']], 0), r('room', 'Tamanho do centro', 'Center size', 10, 90, 1, 46, '%', 34, 58), n('gems', 'Losangos no centro', 'Diamonds in the center', 0, 12, 1, 6, 3, 8),
      r('margin', 'Margem', 'Margin', 0, 20, 1, 4, '%', 0, 8), r('paper', 'Peças claras', 'Pale pieces', 0, 100, 1, 34, '%', 18, 50), r('mirror', 'Espelhado', 'Mirrored', 0, 1, 1, 1), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec3 ro(vec2 q,float T,vec3 A,vec3 B){ float a=atan(q.y,q.x+1e-6)+(uMv>0.?uPh/$blades:0.), l=length(q); if(l>.94) return B*0.-1.; float w=step(.5,fract(a/6.28318*$blades)); return l<.1?B:mix(A,B,w); }
      vec3 cellc(vec2 c,vec2 f,vec2 G){ vec2 m=$mirror>.5?min(c,G-1.-c):c; vec2 g=f; if($mirror>.5){ if(c.x>=G.x*.5) g.x=1.-g.x; if(c.y>=G.y*.5) g.y=1.-g.y; }
        vec2 b=floor(m*.5); float hb=h1(b.x+b.y*23.,$seed); vec3 paper=uBg; float ph=$paper*.01;
        vec3 A=pal(h1(b.x*3.+b.y*31.,$seed+1.)), B=paper; float bigOk=step(hb,$big*.01)*step(mod(b.x+b.y+floor(h1($seed,4.)*2.),2.),.5);
        if(bigOk>.5){ vec2 q=(m-b*2.+g-1.); vec3 o=ro(q,hb,A,B); if(o.x<0.){ vec2 z=abs(q); float t=step(1.62,z.x+z.y); return t>.5?pal(h1(b.x+7.,b.y+$seed)):mix(B,A,step(.5,hb*7.-floor(hb*7.))*.0); } return o; }
        float K=m.x+m.y*41., h=h1(K,$seed+2.); A=pal(h1(K,$seed+3.)); B=h1(K,$seed+4.)<ph*1.6?paper:pal(h1(K,$seed+5.)); if(distance(A,B)<.12) B=paper;
        if(h<.22){ vec2 q=(g-.5)*2.; vec3 o=ro(q*1.1,h,A,B); return o.x<0.?pal(h1(K,$seed+6.)):o; }
        if(h<.4) return mix(A,B,step(.5,fract(g.y*$lines+.25))); if(h<.55) return mix(A,B,step(.5,fract(g.x*$lines+.25)));
        if(h<.74){ vec2 e=floor(g*$check); return mix(A,B,mod(e.x+e.y,2.)); }
        if(h<.83){ vec2 q=abs(g-.5); float st=max(q.x,q.y)+.0; float s8=min(max(q.x*2.4+q.y*.8,q.y*2.4+q.x*.8),(q.x+q.y)*1.5); return mix(A,B,step(s8,.5)*step(.0,.5-st)); }
        if(h<.93) return g.x+g.y<1.?A:B; return h<.965?A:mix(A,B,step(abs(g.x-.5)+abs(g.y-.5),.32)); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float A=uRes.x/uRes.y; float mg=$margin*.01; vec2 p=(u-.5)*vec2(A,1.); vec2 S=vec2(A,1.)-2.*mg; float cs=S.x/$cols; vec2 G=vec2($cols,max(4.,2.*floor(S.y/cs*.5+.25))); vec2 q=p/cs+G*.5; if(any(lessThan(q,vec2(0.)))||any(greaterThanEqual(q,G))) return vec4(uBg,1.);
        vec2 z=(q/G-.5)*2.; float rm=$room*.01; vec3 o; vec2 half2=vec2(floor(G.x*rm*.5+.5),floor(G.y*rm*.5+.5)); vec2 t=q-G*.5;
        if($mid<1.5&&abs(t.x)<half2.x&&abs(t.y)<half2.y){ vec2 v=t/half2; o=uBg; float ne=uU*0.; if($mid<.5){ float st=floor((v.y+1.)*4.); vec3 base=v.y>.1?pk(0):uBg; o=base; float wd=.36+.16*floor((v.y+.55)*5.); float row=floor((v.y+.55)*5.); float fx1=fract(t.x*1.)-.5, fy1=fract((v.y+.55)*5.); if(v.y>-.55&&v.y<.1&&abs(v.x)<wd){ float ds=abs(fx1)*2.+abs(fy1-.5)*2.; o=ds<.96?pk(1+int(mod(row,2.))):mix(uBg,pk(2),step(.5,mod(floor(t.x)+row,2.))*.0+step(1.4,ds)*.9); }
            if(v.y>.1){ o=pk(0); float zz=abs(fract(t.x*.5)-.5)*2.; if(v.y>.62) o=zz>(v.y-.62)*2.6?pk(1):uBg; }
            vec2 g=vec2(t.x/half2.x*($gems*.5+.6),(v.y-.34)*half2.y*.95); float gi=floor(g.x); if($gems>.5&&abs(gi+.5)<$gems*.5&&abs(fract(g.x)-.5)+abs(g.y)*.62<.42) o=uBg; vec2 g3=vec2(t.x,(v.y+.76)*half2.y); if(abs(g3.x)+abs(g3.y)<.62) o=pk(3); }
          else { o=pal(h1($seed,9.)); vec2 e=abs(v); if(e.x+e.y*.8>1.35) o=pk(0); vec2 g=vec2(t.x*.8,t.y*.8); vec2 gi=floor(g+.5); vec2 gf=abs(g-gi); if(abs(v.x)<.74&&abs(v.y)<.62&&mod(gi.x+gi.y,2.)<.5){ float dd=gf.x+gf.y; if(dd<.62) o=uBg; if(dd<.34) o=pal(h1(gi.x,gi.y+$seed)); } }
        } else o=cellc(floor(q),fract(q),G);
        return vec4(o*(.985+.03*hash(floor(uv*uRes))),1.); }`,
  },
  {
    id: 'cutquilt', g: 'kata', n: ['Painéis de recorte', 'Cutout panels'],
    p: [
      n('cols', 'Módulos na largura', 'Modules across', 2, 16, 1, 6, 4, 9), r('merge', 'Painéis grandes', 'Large panels', 0, 100, 1, 70, '%', 40, 90), r('rough', 'Corte torto', 'Rough cut', 0, 200, 1, 100, '%', 50, 150), r('knit', 'Figuras de tricô', 'Knitted figures', 0, 100, 1, 26, '%', 10, 45), n('stitch', 'Pontos do tricô', 'Knit stitches', 8, 80, 1, 34, 24, 48),
      r('check', 'Painéis de xadrez', 'Checker panels', 0, 100, 1, 20, '%', 8, 34), n('squares', 'Quadrados do xadrez', 'Checker squares', 2, 14, 1, 5, 4, 8), r('size', 'Tamanho do recorte', 'Cutout size', 40, 160, 1, 104, '%', 88, 118), r('paper', 'Grão do papel', 'Paper grain', 0, 200, 1, 60, '%', 30, 110), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float leaf(vec2 p,float T,float w){ float an=(h1(T,1.)-.5)*2.4; p=mat2(cos(an),-sin(an),sin(an),cos(an))*p; float y=clamp(p.y*.5+.5,0.,1.); float body=.62*sin(3.14159*pow(y,.8)); float sidex=p.x<0.?0.:1.; float k=5.+floor(h1(T,2.)*3.); float yy=y*k-abs(p.x)*1.1+sidex*.4; float i=floor(yy), f=fract(yy); float cutd=(.62+.3*h1(i+sidex*9.,T))*body; float notch=step(f,.36+.12*h1(i,T+3.)*w)*step(body-cutd,abs(p.x))*step(.09,abs(p.x)); return (abs(p.x)<body&&p.y>-1.&&p.y<1.&&notch<.5)?1.:0.; }
      float claw(vec2 p,float T,float w){ float o=0.; float wr=.34+.05*sin(p.y*9.)*w; if(abs(p.x+.05)<wr&&p.y>-.05&&p.y<.92) o=1.; for(int i=0;i<4;i++){ float f=float(i); float a=(f-1.5)*.36+(h1(T,f)-.5)*.3*w; vec2 c=vec2((f-1.5)*.2,.05); vec2 q=p-c; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; float len=.75+.3*h1(T,f+5.); float t=-q.y/len; if(t>-.2&&t<1.&&abs(q.x)<.17*(1.-t*t*.8)+.012*sin(t*21.+f)*w) o=1.; } vec2 q=p-vec2(.34,.45); q=mat2(.6,-.8,.8,.6)*q; if(abs(q.x)<.13&&q.y>-.6&&q.y<.1) o=1.; return o; }
      float splat(vec2 p,float T,float w){ float a=atan(p.y,p.x+1e-6), k=5.+floor(h1(T,4.)*4.); float R=.5+.3*cos(a*k+T)*(.75+.35*sin(a*2.+T*3.)*w)+.05*sin(a*k*2.+T)*w; float l=length(p); return l<R&&l>.1?1.:0.; }
      float beast(vec2 g,float T,out float edge){ float x=abs(g.x), y=g.y; float X=abs(x-abs(y)*.62-.06), arm=.12+.06*sin(y*7.); float o=step(X,arm)*step(abs(y),.86); float rib=step(.5,fract((y+x*.55)*9.))*step(x,abs(y)*.62+.52)*step(abs(y)*.45+.05,x)*step(abs(y),.8)*step(.22,abs(y)); o=max(o,rib*step(.3,h1(floor(y*20.),T))); o=max(o,step(length(vec2(x,y)),.16)); edge=0.; return o; }
      float face(vec2 g){ float x=abs(g.x), y=g.y; float o=step(x,.72)*step(abs(y),.62); if(x>.2&&x<.44&&y>-.34&&y<-.08) o=0.; if(x<.4&&y>.12&&y<.42&&!(x<.09)) o=0.; if(x>.5&&y<-.42) o=0.; if(x>.6&&y>.3) o=0.; if(abs(y+.72)<.1&&x>.2&&x<.4) o=1.; return o; }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float A=uRes.x/uRes.y; float N=$cols; vec2 q=u*vec2(N,N/A); vec2 M=vec2(3.,2.); vec2 blk=floor(q/M), w=q-blk*M; float hb=h1(blk.x+blk.y*17.,$seed); vec2 o0=vec2(0.), z=vec2(1.); float id=0.;
        if(hb<$merge*.01){ float v=h1(blk.x,blk.y+$seed+1.); if(v<.36){ if(w.x<2.){ z=vec2(2.); } else { o0=vec2(2.,floor(w.y)); id=1.+floor(w.y); } } else if(v<.7){ if(w.x>=1.){ o0=vec2(1.,0.); z=vec2(2.); } else { o0=vec2(0.,floor(w.y)); id=1.+floor(w.y); } } else { float k=floor(w.x/1.5); o0=vec2(k*1.5,0.); z=vec2(1.5,2.); id=k; } } else { o0=floor(w); id=o0.x+o0.y*3.; }
        vec2 f=(w-o0)/z; float T=id+blk.x*7.3+blk.y*31.7+$seed*3.1; float n1=float(max(2,uPn)); float c0=floor(h1(T,11.)*(n1+1.)), c1=mod(c0+1.+floor(h1(T,12.)*n1),n1+1.); vec3 bg=c0>=n1?uBg:pk(int(c0)), fg=c1>=n1?uBg:pk(int(c1));
        vec2 p=(f-.5)*2.; p.x*=z.x/z.y; p/=$size*.01; float wob=(noise(p*3.+T)-.5)*.1*$rough*.01; vec2 pw=p+wob; float wg=$rough*.01; float mk=0.; float k=h1(T,13.), kn=$knit*.01, ck=$check*.01; if(uMv>0.){ float an=.09*sin(uPh+T); pw=mat2(cos(an),-sin(an),sin(an),cos(an))*pw; }
        if(k<ck){ vec2 e=floor(f*z*$squares*.75); mk=mod(e.x+e.y,2.); if(h1(T,14.)<.3&&mk>.5) fg=pal(h1(e.x+e.y*13.,T)); }
        else if(k<ck+kn){ float s=$stitch*.5; vec2 g=(floor(p*s)+.5)/s; vec2 ff=fract(p*s); float e; mk=h1(T,15.)<.65?beast(g,T,e):face(g); float vv=abs(ff.x-.5)*.9; float yy=fract(ff.y+vv); if(mk>.5&&yy<.16) fg*=.72; }
        else { float t=h1(T,16.); if(t<.42) mk=leaf(pw*vec2(1.,.98),T,wg); else if(t<.7) mk=claw(pw*1.02,T,wg); else mk=splat(pw*.92,T,wg); if(t>=.7&&length(pw)<.13) mk=0.; }
        vec3 o=mix(bg,fg,mk); float gr=hash(floor(uv*uRes/max(1.,uU*.7))+3.); o+=(gr-.5)*$paper*.0012; return vec4(o,1.); }`,
  },
  {
    id: 'totem', g: 'kata', n: ['Totem listrado', 'Striped totem'],
    p: [
      n('count', 'Totens', 'Totems', 1, 12, 1, 3, 1, 5), n('stripes', 'Listras do fundo', 'Background stripes', 0, 60, 1, 13, 8, 20), n('lines', 'Listras de dentro', 'Inner stripes', 2, 60, 1, 17, 12, 24), r('waist', 'Cintura', 'Waist', 2, 90, 1, 24, '%', 14, 40), n('points', 'Pontas', 'Points', 0, 16, 1, 5, 3, 8), r('spike', 'Tamanho das pontas', 'Point length', 0, 200, 1, 100, '%', 50, 150),
      r('rim', 'Contorno aceso', 'Bright outline', 0, 100, 1, 34, '%', 18, 55), r('fill', 'Listra grossa', 'Stripe weight', 5, 95, 1, 46, '%', 34, 60), r('band', 'Faixa de cores', 'Color band', 0, 100, 1, 34, '%', 10, 60), r('gap', 'Espaço entre eles', 'Space between', 0, 60, 1, 14, '%', 4, 24), r('margin', 'Margem', 'Margin', 0, 30, 1, 4, '%', 0, 10), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float prof(float y,float T){ float w=$waist*.01; float a=abs(y); float up=y<0.?1.:0.; float b=mix(w,1.,smoothstep(.02,.62,a+.0)); if(up>.5) b=mix(w,1.04-.16*sq(max(0.,(a-.62)/.38)),smoothstep(.0,.6,a)); float sp=0.; if($points>.5&&y>-.18){ float yy=(y+.18)/1.18*$points; float f=fract(yy+h1(T,1.)*.3), i=floor(yy); sp=(f<.3?f/.3:(1.-f)/.7); sp=pow(sp,.85)*.44*$spike*.01*(.6+.6*h1(i,T+2.)); b=max(b*.72,w)+sp; } return b*.86; }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float M=$margin*.01; vec2 q=(u-M)/(1.-2.*M); if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))) return vec4(uBg,1.); float x=q.x*$count, T=floor(x); float g=$gap*.005; float f=(fract(x)-g)/(1.-2.*g); if(f<0.||f>1.) return vec4(uBg,1.); T+=$seed*5.; vec2 p=vec2((f-.5)*2.,(q.y-.5)*2.); float n1=float(max(3,uPn)); float ax=abs(p.x); vec3 lime=pk(int(mod(floor(x)*2.,n1-1.))), dark=uPal[int(n1)-1], gold=pk(int(mod(floor(x)*2.+1.,n1-1.)));
        vec3 o=mix(lime,gold,step(.5,fract(ax*$stripes*.5+.25)));
        float w=prof(p.y,T), e=.012; float sl=(prof(p.y+e,T)-w)/e; float dd=(ax-w)/sqrt(1.+sl*sl*.22); float rm=$rim*.0032; if(dd<rm) o=lime*1.; if(dd<rm*.38) o=mix(lime,vec3(1.,1.,.6),.35);
        if(dd<0.){ float L=$lines; float v; if(p.y<-.05){ float t=ax/max(.04,w); v=t*L*.5+.25; if(p.y<-.93+.12*sq(p.x)) v=.99; } else { float t=(p.x+.05*sin(p.y*5.+(uMv>0.?uPh:0.)))/.2; v=t*2.2+p.y*L*.55; if(p.y>.78){ vec2 z=vec2(p.x,(p.y-1.05)*1.3); v=atan(z.x,-z.y+1e-6)*L*.4; } }
          float st=step(fract(v),$fill*.01); float core=p.y<-.05?1.:step(abs(p.x+.03*sin(p.y*5.)),.11+.05*smoothstep(.2,.7,p.y)+.5*smoothstep(.68,.86,p.y)*step(p.y,.95)); o=mix(dark,gold,st*core); }
        float bh=.028; float by=.34; if(abs(p.y-by)<bh&&h1(T,7.)<=1.&&$band>.5){ float b=floor((p.x+1.)*4.); float outside=step(w*1.02,ax); if(outside>.5||ax<$band*.002) o=pal(h1(b,T+8.)); }
        return vec4(o,1.); }`,
  },
].map(make);
