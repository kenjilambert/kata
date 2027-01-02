// Desenho de régua e compasso: vitral em camadas, azulejo espelhado com remendo de
// cor e emblemas numa grade. Nascem sozinhos, só com a paleta.
import { SIGNAL_KIT } from './effects-signal.js';
import { keyed } from './effects-make.js';

const KIT = `${SIGNAL_KIT}
  vec3 pk(int i){ return uPal[i%max(1,uPn)]; }
  vec3 pal(float h){ return uPal[int(fract(h)*.9999*float(max(1,uPn)))]; }
  float sq(float x){ return x*x; }
  float h1(float a,float b){ return hash(vec2(a*1.731+.37,b*2.417+.91)); }
  float gAlt=0.;
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: KIT + e.glsl }) });

export const DECO = ({ r, n, s, d }) => [
  {
    id: 'layerglass', g: 'kata', n: ['Vitral em camadas', 'Layered stained glass'],
    p: [
      n('rings', 'Círculos no eixo', 'Circles on the axis', 1, 8, 1, 6, 4, 8), n('sides', 'Arcos que cruzam', 'Crossing arcs', 0, 6, 1, 4, 2, 5), n('corner', 'Arcos no canto', 'Corner arcs', 0, 5, 1, 3, 2, 4), n('bands', 'Faixas retas', 'Straight bands', 0, 5, 1, 3, 2, 4),
      r('wavy', 'Borda ondulada', 'Scalloped edge', 0, 200, 1, 80, '%', 40, 130), n('waves', 'Quantas ondas', 'How many waves', 4, 90, 1, 34, 22, 50), r('rim', 'Moldura', 'Frame', 0, 30, 1, 5, '%', 3, 9), r('size', 'Tamanho', 'Size', 30, 250, 1, 100, '%', 85, 120),
      r('line', 'Contorno', 'Outline', 0, 100, 1, 16, '%', 10, 30), r('pale', 'Peças da cor do fundo', 'Background-colored pieces', 0, 100, 1, 18, '%', 8, 34), r('two', 'Metades com cor trocada', 'Swapped color halves', 0, 100, 1, 0, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `void cut(float dd,inout float id,inout float ln,inout float k){ if(dd<0.) id+=k; k=mod(k*1.93+3.1,97.); ln=min(ln,abs(dd)); }
      vec4 fx(vec2 uv){ float mn=min(uRes.x,uRes.y); vec2 p=(vec2(uv.x,1.-uv.y)-.5)*uRes/mn/($size*.01); vec2 H=.5*uRes/mn/($size*.01); vec2 q=abs(p); float id=1., ln=1e3, k=1.37, W=$wavy*.00009, sp=uMv>0.?uPh:0.; float fr=$rim*.01; vec2 I=vec2(max(H.x,H.y)); I=min(H,I);
        float jx=(h1($seed,1.)-.5), jy=(h1($seed,2.)-.5);
        for(int i=0;i<8;i++){ if(float(i)>=$rings) break; float f=float(i); float oy=i==0?0.:i==1?.13:i==2?.0:i==3?.0:i==4?.0:i==5?.215:i==6?.0:.33; float R=i==0?.024:i==1?.235:i==2?.19:i==3?.365:i==4?.425:i==5?.13:i==6?.29:.12; if(i>0){ R*=1.+jx*.1*sin(f*2.3+$seed); oy*=1.+jy*.3*cos(f*1.7+$seed); } vec2 z=vec2(p.x,q.y-oy); float A=atan(z.y,z.x+1e-6); float wv=i==2||i==4?W*(.5+R*2.)*1.25*sin(A*$waves+sp*(i==4?-1.:1.))*smoothstep(.1,.5,abs(sin(A*(i==2?.5:1.)))):0.; float dd=length(z)-R+wv; if(oy>0.){ float d2=length(vec2(p.x,q.y+oy))-R; if(d2<0.) id+=k*1.31; ln=min(ln,abs(d2)); } cut(dd,id,ln,k); if(i==2||i==3){ cut(length(z)-R*(i==2?.87:.92),id,ln,k); } }
        for(int i=0;i<6;i++){ if(float(i)>=$sides) break; float f=float(i); vec2 c=i==0?vec2(0.,.66):i==1?vec2(.7,0.):i==2?vec2(0.,.66):i==3?vec2(.7,0.):i==4?vec2(0.,.9):vec2(.92,0.); float R=i==0?.44:i==1?.5:i==2?.475:i==3?.535:i==4?.55:.58; c*=1.+jx*.18; cut(length(q-c)-R,id,ln,k); }
        for(int i=0;i<5;i++){ if(float(i)>=$corner) break; float R=i==0?.17:i==1?.31:i==2?.045:i==3?.34:.1; vec2 c=i==2?vec2(.385):vec2(.5+.06*jy,.5); cut(length(q-c)-R,id,ln,k); }
        for(int i=0;i<5;i++){ if(float(i)>=$bands) break; float dd=i==0?abs(q.x-q.y-.0)-.02:i==1?abs(q.x-.285-.05*jx)-.011:i==2?abs(q.y-.462)-.014:i==3?abs(q.x-.45)-.012:abs(q.x+q.y-.52)-.02; if(i==0&&max(q.x,q.y)<.22) dd=.05; if(i==0){ dd=abs(q.x-(q.y-.17)*1.05)-.017; if(q.y<.17) dd=.05; } cut(dd,id,ln,k); }
        ln=min(ln,p.y*p.y<1e9?abs(p.x)+step(.2,fract(id*.37))*9.:9.); if($two>0.){ if(p.x*p.y<0.&&fract(id*.713)<$two*.01) id+=7.7; ln=min(ln,min(q.x,q.y)); }
        vec2 F=I-q; float e=min(F.x,F.y); if(fr>0.&&e<fr){ ln=9.; float s1=F.x<F.y?q.y:q.x; id=200.+floor(e/fr*2.99); id+=step(.5,fract(s1*2.3+.2))*11.; ln=min(ln,min(abs(e-fr),fr*abs(fract(e/fr*3.)-.5)/3.)); ln=e>fr*.98?0.:ln; float cc=max(F.x,F.y); if(cc<fr) id=240.+floor(cc/fr*2.); }
        float hh=hash(vec2(id*.917,$seed*.31+id*.113)); vec3 o=hh<$pale*.01?uBg:pal((hh-$pale*.01)/max(.01,1.-$pale*.01)); float px=1./(mn*$size*.01); float lw=max(.6,$line*.05*uU)*px; o=mix(o,uPal[0]*.7,(1.-smoothstep(lw*.6,lw*.6+px*1.2,ln))*step(.5,$line)); return vec4(o,1.); }`,
  },
  {
    id: 'decorose', g: 'kata', n: ['Azulejo espelhado', 'Mirrored tile'],
    p: [
      n('cells', 'Azulejos na largura', 'Tiles across', 1, 48, 1, 6, 4, 14), n('rep', 'Repetições', 'Repeats', 1, 8, 1, 1, 1, 3), s('kit', 'Peças', 'Pieces', [['Arcos', 'Arcs'], ['Arcos e estrelas', 'Arcs and stars'], ['Xadrez e onda', 'Checks and waves'], ['Bolhas ligadas', 'Linked dots'], ['Todas', 'All'], ['Círculos cortados', 'Cut circles']], 1),
      r('fat', 'Grossura do arco', 'Arc thickness', 5, 100, 1, 44, '%', 34, 58), r('gap', 'Espaço entre peças', 'Space between pieces', 0, 60, 1, 0, '%', 0, 22), r('face', 'Arcos virados', 'Turned arcs', 0, 100, 1, 0, '%', 0, 60), n('check', 'Quadrados do xadrez', 'Checker squares', 2, 16, 2, 6, 4, 8),
      r('margin', 'Margem', 'Margin', 0, 40, 1, 6, '%', 0, 12), n('patches', 'Remendos de cor', 'Color patches', 0, 60, 1, 9, 5, 22), n('big', 'Tamanho do remendo', 'Patch size', 1, 6, 1, 2, 1, 3), r('half', 'Remendo em meia peça', 'Half-tile patches', 0, 100, 1, 40, '%', 10, 70), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float star4(vec2 p){ p=abs(p); return pow(p.x,.5)+pow(p.y,.5)-.985; }
      float mot(vec2 c,vec2 f,float N,out bool on){ vec2 m=min(c,N-1.-c); float a=max(m.x,m.y)*13.+min(m.x,m.y)+gAlt*57.; float h=h1(a,$seed), kind=0.; on=true; vec2 dir=vec2(c.x<N*.5?1.:0.,c.y<N*.5?1.:0.); vec2 g=(f-.5)/(1.-$gap*.01)+.5; float ed=min(m.x,m.y);
        if($kit<.5) kind=0.; else if($kit<1.5){ float s=m.x+m.y; kind=(m.x<.5||m.y<.5)&&abs(m.x-m.y)>.5&&abs(m.x-m.y)<1.5?1.:ed>1.5?3.:h<.35?2.:ed>.5&&h>.6?3.:0.; if(ed>.5&&h>.35&&h<=.6) kind=4.; } else if($kit<2.5) kind=h<.4?2.:h<.8?3.:4.; else if($kit<3.5) kind=ed<.5&&h>.3?(h<.5?2.:9.):h<.5?4.:h<.62?5.:h<.72?3.:h<.86?4.:0.; else kind=floor(h*6.99);
        if($kit>4.5){ float w=$fat*.0066; for(int i=0;i<9;i++){ vec2 e=vec2(i%3,i/3)-1.; vec2 k=c+e; if(any(lessThan(k,vec2(0.)))||any(greaterThan(k,vec2(N-1.)))) continue; vec2 z=(f-.5-e)/(1.-$gap*.01); float mid=(N-1.)*.5; if((k.x<mid-.4&&z.x>0.)||(k.x>mid+.4&&z.x<0.)||(k.y<mid-.4&&z.y>0.)||(k.y>mid+.4&&z.y<0.)) continue; float l=length(z); if(l<.66&&l>.66-w) return 1.; } return 0.; }
        if(any(lessThan(g,vec2(0.)))||any(greaterThan(g,vec2(1.)))) return 0.;
        vec2 u=vec2(dir.x>.5?1.-g.x:g.x,dir.y>.5?1.-g.y:g.y); if(h1(a,$seed+5.)<$face*.01) u=1.-u; if(h1(a,$seed+6.)<$face*.005) u.x=1.-u.x; float w=$fat*.01;
        if(kind<.5){ float l=length(u); return step(1.-w,l)*step(l,1.); }
        if(kind<1.5) return step(star4((g-.5)*2.),0.);
        if(kind<2.5){ vec2 b=floor(g*$check); return mod(b.x+b.y+(dir.x+dir.y),2.); }
        if(kind<3.5){ vec2 v=u*$check*.34; v+=.42*vec2(sin(v.y*3.14159),sin(v.x*3.14159))+.25; vec2 b=floor(v*1.); return mod(b.x+b.y,2.); }
        if(kind<4.5){ float l=min(length(u),length(1.-u)); float t=step(abs(l-.5),w*.46); float dots=min(length(u-vec2(1.,0.)),length(u-vec2(0.,1.))); return max(t,step(dots,.36)); }
        if(kind<5.5){ float l=length(g-.5); return step(l,.5)*step(.5-w*.5,l); }
        if(kind>8.5) return 0.;
        vec2 v=abs(g-.5); return step(max(v.x,v.y),.5)*step(min(v.x,v.y),.17); }
      vec4 fx(vec2 uv){ float mn=min(uRes.x,uRes.y); vec2 p=(vec2(uv.x,1.-uv.y)-.5)*uRes/mn; float N=$cells; float M=1.+$margin*.02; vec2 G=(p*M+.5)*N*$rep; if($rep<1.5&&$margin>0.&&(any(lessThan(G,vec2(-.2*step(4.5,$kit))))||any(greaterThan(G,vec2(N+.2*step(4.5,$kit)))))) return vec4(uBg,1.); vec2 cell=floor(G); vec3 bg=uBg, fg=uPal[0]; float n1=float(max(2,uPn)); vec2 W=$rep<1.5?vec2(N):vec2(N*$rep)*uRes/mn;
        for(int i=0;i<60;i++){ if(float(i)>=$patches) break; float q=float(i)+$seed*3.1; float sub=h1(q,9.)<$half*.01?.5:1.; float grp=floor(float(i)/4.); vec2 base=floor(vec2(h1(grp+$seed,3.),h1(grp+$seed,4.))*N*$rep); vec2 a=floor((base+(vec2(h1(q,5.),h1(q,6.))-.5)*3.4)/sub)*sub; vec2 z=vec2(1.+floor(h1(q,7.)*$big),1.)*sub; if(h1(q,8.)<.35) z=z.yx; if(uMv>0.) a.x+=floor(sin(uPh+q)*1.4)*sub; a=clamp(a,vec2(0.),vec2(N*$rep)-z); if($kit>4.5) a+=.5; if(all(greaterThanEqual(G,a))&&all(lessThan(G,a+z))){ float c1=1.+floor(h1(q,10.)*(n1-1.)*.9999), c2=1.+floor(h1(q,11.)*(n1-1.)*.9999); if(c2==c1) c2=1.+mod(c1,n1-1.); bg=pk(int(c1)); fg=pk(int(c2)); } }
        vec3 o=vec3(0.); for(int j=0;j<4;j++){ vec2 e=(vec2(j%2,j/2)-.5)*.5*N*$rep*M/mn; vec2 g=G+e; bool on; vec2 rr=floor(g/N); gAlt=mod(rr.x+rr.y,2.); vec2 c=mod(floor(g),N); o+=mix(bg,fg,mot(c,fract(g),N,on))*.25; } return vec4(o,1.); }`,
  },
  {
    id: 'emblemgrid', g: 'kata', n: ['Emblemas na grade', 'Grid emblems'],
    p: [
      n('cols', 'Emblemas na largura', 'Emblems across', 1, 12, 1, 3, 2, 5), n('rows', 'Emblemas na altura', 'Emblems down', 1, 16, 1, 4, 2, 6), r('gap', 'Espaço entre eles', 'Space between', 0, 30, 1, 0, '%', 0, 6), n('first', 'Primeiro desenho', 'First drawing', 0, 11, 1, 0, 0, 11), r('mix', 'Ordem misturada', 'Shuffled order', 0, 100, 1, 0, '%', 0, 100),
      r('flip', 'Cor trocada nos cruzamentos', 'Color swap at crossings', 0, 100, 1, 100, '%', 60, 100), r('tex', 'Textura fina', 'Fine texture', 0, 100, 1, 60, '%', 30, 90), n('grid', 'Linhas da grade', 'Grid lines', 0, 30, 1, 9, 6, 14), r('line', 'Contorno', 'Outline', 0, 100, 1, 26, '%', 12, 45), r('size', 'Tamanho do desenho', 'Drawing size', 40, 160, 1, 100, '%', 88, 112), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `float em(vec2 u,out float tex,out vec2 L){ vec2 G=vec2($cols,$rows), c=floor(u*G), f=fract(u*G); float g=$gap*.005; tex=0.; L=vec2(0.); f=(f-.5)/(1.-2.*g)+.5; if(any(lessThan(f,vec2(0.)))||any(greaterThan(f,vec2(1.)))) return -1.; vec2 p=(f-.5)*2.; L=p; float K=c.x+c.y*G.x; float m=mod($first+(h1(K,$seed)<$mix*.01?floor(h1(K,$seed+1.)*12.):K),12.); m=m>.5&&m<1.5?3.:m>2.5&&m<3.5?1.:m; vec2 q=p/($size*.01); float a=atan(q.y,q.x+1e-6), R=length(q), sp=uMv>0.?uPh:0.; float X=$flip*.01>.5?1.:0.; float qd=X*(step(0.,q.x)+2.*step(0.,q.y)); float hx=X*step(0.,q.x), dg=X*(step(abs(q.x),abs(q.y)));
        float bg=step(abs(p.x),abs(p.y))*2.+step(0.,p.y+p.x)*1.;
        if(m<.5){ float w=floor((a+sp)/6.28318*9.+.35+.3*sin(a*2.)); if(R<.46) return 1.+qd+step(q.x*.9,q.y)*4.; if(R<.66) return 9.+mod(floor(a/6.28318*4.+.5),3.); tex=mod(w,3.)==0.?1.:0.; return 20.+w; }
        if(m<1.5){ float y=(q.y+.62)/.25; for(int i=0;i<6;i++){ float yy=-.6+float(i)*.235; vec2 z=vec2(q.x/.66,(q.y-yy)/.25); if(i==0&&dot(z,z)<1.) return 2.; float top=dot(z,z); vec2 z2=vec2(q.x/.66,(q.y-yy-.135)/.25); if(abs(q.x)<.66&&(q.y>yy)&&(dot(z2,z2)<1.||q.y<yy+.135)) return i==5?3.:40.+float(i)*2.+step(-.2+.5*sin(float(i)*2.7),q.x)*3.; } if(abs(p.x)>abs(p.y)*1.02&&abs(p.x)>.5) return 60.+step(0.,p.x); tex=1.; return 50.+floor((p.x+1.)*3.)+step(0.,p.y)*2.; }
        if(m<2.5){ vec2 z=abs(q); float cr=length(z-.68); if(cr<.2) return 70.+step(z.x,z.y)*2.; float dm=abs(q.x)+abs(q.y); float v=abs(q.y)-q.x; if(v>-.36&&v<-.18) return 2.; if(v>-.62&&v<-.48) return 4.; if(R<.5) return q.x+abs(q.y)<.0?73.+step(0.,q.y):75.; if(max(z.x,z.y)<.68) return v<0.?78.:76.; tex=0.; return 80.+mod(floor((p.x+1.)*4.),4.); }
        if(m<3.5){ if(R>.98) { tex=1.; return 90.+bg; } float w=floor((a+sp+R*1.7)/6.28318*8.); tex=mod(w,2.)==0.?2.:0.; return 95.+mod(w,8.); }
        if(m<4.5){ float d1=length(q-vec2(0.,-.36)), d2=length(q-vec2(0.,.38)); float s=step(0.,q.x)*X; if(d2<.6&&(q.y>.02||d1>.6||d2<.34)&&!(d1<.34)) return 110.+floor(d2/.17)+(d2<.18?step(0.,q.y)*3.:0.); if(d1<.62) return 120.+floor(d1/.165)+(d1<.16?step(.0,q.y+.36+.05*sin(q.x*14.))*3.:0.); tex=1.; return 130.+step(0.,p.x)*2.+step(0.,p.y); }
        if(m<5.5){ vec2 z=abs(q); float o8=max(max(z.x,z.y),(z.x+z.y)*.72); float dt=abs(q.x)+abs(q.y-.36), du=abs(q.x)+abs(q.y+.36); if(length(q-vec2(0.,-.02))<.32&&dt>.42) return 5.; if(dt<.46){ tex=3.; return 2.; } if(du<.46) return 2.+0.; if(o8<.72){ tex=4.; return 140.+step(.58,o8)*2.; } tex=1.; return 145.+step(abs(p.x)*1.1,p.y)*2.; }
        if(m<6.5){ if(R>.98){ return 150.+floor(a/6.28318*8.+.25); } float w=floor((a+sp*.5)/6.28318*22.), rr=floor(R*5.2); float wedge=step(.62,sin(a*4.+.4)); if(wedge>.5) return 160.+floor(a/6.28318*8.); return 170.+mod(w+rr*2.,5.)+step(4.,rr)*mod(w,2.)*2.; }
        if(m<7.5){ float yy=clamp(abs(q.y)/.98,0.,1.); float wd=.92*pow(max(0.,1.-pow(yy,1.35)),.62); if(abs(q.y)<.98&&abs(q.x)<wd){ float v=q.x/max(.05,wd); float b=floor((q.y*.95+.34*asin(clamp(v,-1.,1.))*.64+sp/6.28318*.25)*5.2); tex=mod(b,3.)==0.?3.:0.; return 180.+mod(b+hx*3.,8.); } return 190.+mod(floor(((p.x<0.?p.x:p.y)+1.)*5.)+step(0.,p.x)*2.,4.); }
        if(m<8.5){ float s8=6.28318/8.; float aa=mod(a+s8*.5,s8)-s8*.5; vec2 z=vec2(cos(aa),sin(aa))*R; if(length(z-vec2(.78,0.))<.15) return 200.+step(0.,sin(a*4.+.01))*2.; tex=mod(floor(R*6.),2.)==0.?3.:5.; if(R<.12) return 2.; return 205.+floor(R*6.4)+dg*3.; }
        if(m<9.5){ if(R<.2){ tex=6.; return 2.; } if(R<.62) return 220.+floor(R/.155); vec2 z=abs(p)-vec2(.92,.52); if(length(z)<.36) { tex=5.; return 228.; } float cc=length(abs(p)-1.); if(cc<.2) return 229.+floor(cc/.1); tex=5.; return 231.; }
        if(m<10.5){ float up=q.y<.0?abs(q.x):length(q); float dn=q.y>.32?abs(q.x):length(q-vec2(0.,.32)); float v=q.y-.05; if(up<.18&&q.y<.3) return 240.; if(up<.34&&up>=.18&&q.y<.34) return 241.; if(dn<.8&&dn>.6) return 2.; if(dn<=.6&&dn>.42) return 243.; if(length(q-vec2(0.,.38))<.42) return 244.+floor(length(q-vec2(0.,.38))/.14)+(q.y>.38?3.:0.); return 250.+mod(floor((abs(p.x)+.02)*5.5),4.); }
        { vec2 o=vec2(-1.,1.); for(int i=0;i<6;i++){ float r0=1.-float(i)*.165; vec2 z=q-vec2(-(1.-r0)*.72,(1.-r0)*.72); if(length(z)<r0&&(i==5||length(q-vec2(-(1.-r0+.165)*.72,(1.-r0+.165)*.72))>r0-.165)){ tex=i%2==0?7.:0.; return 260.+float(i); } } return 268.+step(0.,p.x+p.y); } }
      vec3 co(float id){ if(id<0.) return uBg; if(id>1.5&&id<2.5) return pk(1); return pal(hash(vec2(id*.731+.2,$seed*.17+floor(id/10.)*.031))); }
      vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); float t,t2; vec2 L,L2; float id=em(u,t,L); vec3 o=co(id); if(id<0.) return vec4(o,1.); vec2 e=max(1.,$line*.045*uU)/uRes; float i1=em(u+vec2(e.x,0.),t2,L2), i2=em(u+vec2(0.,e.y),t2,L2), i3=em(u-vec2(e.x,0.),t2,L2); vec3 ink=uPal[0]*.35; float ed=(abs(i1-id)>.01||abs(i2-id)>.01||abs(i3-id)>.01)?1.:0.;
        float cellpx=uRes.x/$cols, T=$tex*.01, lw=1.1*max(1.,uU*.4)/cellpx*2.; float ga=0.; if(t>.5&&t<1.5&&$grid>0.){ vec2 g=abs(fract((L+1.)*.5*$grid)-.5)/$grid*2.; ga=step(.5/$grid*2.-lw*.55,g.x)*step(0.,L.y*L.x+.3)+step(.5/$grid*2.-lw*.55,g.y); }
        float R=length(L), a=atan(L.y,L.x+1e-6); if(t>1.5&&t<2.5){ ga=step(abs(fract(R*7.)-.5),lw*3.4)*step(.2,R); } if(t>2.5&&t<3.5){ vec2 g=fract(L*22.)-.5; float dt=step(length(g),.2); o=mix(o,uBg,dt*T); } if(t>3.5&&t<4.5){ vec2 z=abs(L); float o8=max(max(z.x,z.y),(z.x+z.y)*.72); ga=step(abs(fract(o8*30.)-.5),lw*15.); } if(t>4.5&&t<5.5){ vec2 g=L*16.; vec2 gi=floor(g); vec2 gf=fract(g)-.5; float an=hash(gi)*3.14; gf=mat2(cos(an),-sin(an),sin(an),cos(an))*gf; ga=step(abs(gf.x),.07)*step(abs(gf.y),.3); } if(t>5.5&&t<6.5){ vec2 g=fract(L*9.)-.5; float an=atan(g.y,g.x+1e-6); o=mix(o,pk(0),step(length(g),.3*(.72+.28*cos(an*5.)))); } if(t>6.5){ ga=step(abs(fract((a+R*.7)*2.4)-.5),lw*1.2); }
        o=mix(o,ink,clamp(ga,0.,1.)*T*.85); o=mix(o,ink,ed*step(.5,$line)); return vec4(o,1.); }`,
  },
  {
    id: 'archglass', g: 'kata', n: ['Vitral de arco', 'Arched stained glass'],
    p: [
      n('arch', 'Arcos em volta', 'Arches around', 0, 6, 1, 3, 2, 4), r('big', 'Roda de baixo', 'Lower wheel', 20, 180, 1, 100, '%', 80, 120), r('top', 'Roda de cima', 'Upper wheel', 0, 180, 1, 100, '%', 80, 120), r('sep', 'Distância entre as rodas', 'Distance between wheels', 0, 200, 1, 100, '%', 80, 125),
      n('waves', 'Ondas da borda', 'Scallops', 4, 80, 1, 26, 18, 40), r('wavy', 'Altura da onda', 'Scallop height', 0, 300, 1, 100, '%', 60, 160), r('ray', 'Raios no pé', 'Rays at the base', 0, 200, 1, 100, '%', 60, 130), n('stairs', 'Degraus', 'Steps', 0, 12, 1, 5, 3, 7), n('clouds', 'Nuvens', 'Clouds', 0, 8, 1, 4, 2, 6), r('side', 'Faixas do lado', 'Side bands', 0, 200, 1, 100, '%', 70, 130),
      r('line', 'Contorno', 'Outline', 0, 100, 1, 14, '%', 8, 30), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), d(),
    ],
    glsl: `vec3 O; float PX; vec3 IK; vec3 cc(int i){ return i<0?uBg:pk(i); }
      void T(float dd,vec3 c){ O=mix(O,c,1.-smoothstep(-PX*.5,PX*.5,dd)); if($line>.5){ float w=$line*.00005+PX*.1; O=mix(O,IK,(1.-smoothstep(w,w+PX,abs(dd)))*.85); } }
      void T2(float dd,vec3 a,vec3 b,float s){ T(dd,s<0.?a:b); if($line>.5&&dd<0.){ float w=$line*.00009+PX*.35; O=mix(O,IK,1.-smoothstep(w,w+PX,abs(s))); } }
      float bx(vec2 q,vec2 c,vec2 h){ vec2 e=abs(q-c)-h; return max(e.x,e.y); }
      float ar(vec2 q,float w,float y0,float y1){ float x=abs(q.x); float a=q.y<y0+w?length(vec2(x,q.y-y0-w))-w:x-w; return max(a,q.y-y1); }
      vec4 fx(vec2 uv){ float A=uRes.y/uRes.x; float H=1.136; vec2 p=vec2(uv.x-.5,(1.-uv.y)*H); PX=1./uRes.x; IK=mix(pk(2),vec3(0.),.35); O=uBg; float x=abs(p.x), sg=p.x, sp=uMv>0.?uPh:0.; vec2 q=vec2(x,p.y); float S=$side*.01; float jit=h1($seed,3.)-.5;
        // faixas do lado e do alto
        for(int i=0;i<4;i++){ float w=.036*S; float a=.5-w*float(i); T(max(a-w-x,x-a),i==0?cc(-1):i==1?cc(0):i==2?cc(3):cc(-1)); } T(max(.5-.036*S*2.-x,.5-.036*S-x<0.?.01:-.01),cc(0));
        T(max(.41-x,x-.445),cc(1)); T(bx(q,vec2(0.,.028),vec2(.5,.012)),cc(4)); T(max(q.y-.016,-1.),cc(0));
        // arcos: o de fora fecha no pé
        for(int i=0;i<6;i++){ if(float(i)>=$arch) break; float f=float(i); float w=i==0?.425:i==1?.362:i==2?.316:.3-(f-3.)*.03; int c=i==0?4:i==1?2:i==2?1:i==3?0:i==4?3:4; float yb=i==0?1.05:i==1?.9:.875-.02*(f-2.); T(ar(p,w,.05+f*.038,yb),cc(c)); T(ar(p,w-(i==0?.062:i==1?.045:.024),.05+f*.038+(i==1?.03:.024),yb-(i>1?.02:.0)),cc(-1)); }
        if($arch>.5) T(bx(p,vec2(0.,.985),vec2(.34,.08)),cc(2));
        // meio-sol verde no alto e arcos nas bordas
        T(length(p-vec2(0.,.0))-.18,cc(3)); T(max(ar(vec2(x-.5,p.y),.155,.36,1.03),x-.5),cc(1)); T(max(ar(vec2(x-.5,p.y),.108,.43,1.03),x-.5),cc(3)); T(max(ar(vec2(x-.5,p.y),.06,.5,1.03),x-.5),cc(2));
        // rodas
        float ys=.57, yt=ys-.262*$sep*.01; vec2 z=p-vec2(0.,ys); float R=length(z), an=atan(z.x,z.y+1e-6), b=$big*.01, W=$wavy*.00012*b; float gear=R-b*.262-W*sin(an*$waves+sp)*1.; vec2 v=p-vec2(0.,yt); float r2=length(v), a2=atan(v.x,v.y+1e-6), tb=$top*.01;
        // raios até o canto
        float ry=$ray*.01; T(max(abs(x-(p.y-ys-.09)*.86)-.022*ry,ys+.09-p.y),cc(3)); T(max(abs(x-(p.y-ys-.15)*.86)-.02*ry,ys+.15-p.y),cc(1)); T(max(abs(x-(p.y-ys-.21)*.86)-.017*ry,ys+.21-p.y),cc(0));
        T(gear,p.y>ys+.16*b?cc(0):cc(3)); T2(R-b*.246,cc(1),cc(1),1.); T(R-b*.222,cc(0)); T(R-b*.166,cc(4)); T(max(R-b*.166,R-1.),cc(4));
        // roda de cima, por trás e por dentro da de baixo
        float up=r2-tb*.178; T(max(up,-(R-b*.246)),cc(0)); T(max(r2-tb*.15,-(R-b*.262)),cc(3)); T(max(max(r2-tb*.178,length(p-vec2(0.,.0))-.18),-1.),cc(2)); T(max(max(r2-tb*.15,(v.y+tb*.055)),-(length(v-vec2(0.,-tb*.24))-tb*.165)),cc(3)); T(max(length(v-vec2(0.,-tb*.17))-tb*.12,r2-tb*.15),cc(2));
        float wl=v.y-tb*.0-.016*sin(v.x*$waves*3.6+sp); T(max(max(r2-tb*.15,-wl),-(R-b*.262)*0.-1e3*0.),cc(1)); T(max(max(r2-tb*.15,R-b*.246),-1.),cc(4)); T(max(max(r2-tb*.178,R-b*.222),-1.),uBg); T(max(max(r2-tb*.178,R-b*.166),-1.),cc(3)); T(max(max(r2-tb*.12,R-b*.2),-1.),uBg);
        float hd=length(p-vec2(0.,ys-b*.166))-.027; T2(hd,cc(2),cc(1),p.y-(ys-b*.166));
        // miolo
        vec2 cn=p-vec2(0.,ys+.08*b); T(max(x-cn.y*.86,R-b*.166),uBg); float g3=R-b*.068-W*.28*sin(an*$waves+sp*-1.); T(g3,cc(1)); T(R-b*.021,cc(3));
        T(length(p-vec2(0.,yt-tb*.12))-.012,uBg); T(length(p-vec2(0.,yt-tb*.2))-.009,cc(0)); T2(length(p-vec2(0.,.885))-.021,uBg,cc(1),p.y-.885);
        // escada e sol no pé
        for(int i=0;i<12;i++){ if(float(i)>=$stairs) break; float f=float(i); float h=.15/$stairs; T(bx(p,vec2(0.,.925+h*(f+.5)),vec2(.155+.1*f/max(1.,$stairs-1.)*(i%2==0?.7:1.05),h*.5)),i%2==0?cc(3):cc(0)); } float sun=length(p-vec2(0.,H+.005))-.2; T(sun,cc(1)); for(int i=0;i<12;i++){ if(float(i)>=$stairs) break; float h=.15/$stairs; if(i%2==1) T(max(sun,bx(p,vec2(0.,.925+h*(float(i)+.5)),vec2(.3,h*.5))),uBg); else T(max(sun,bx(p,vec2(0.,.925+h*(float(i)+.5)),vec2(.3,h*.5))),cc(1)); } T(bx(p,vec2(0.,1.092),vec2(.38,.013)),cc(0));
        // cantos em xadrez e moldura fina
        vec2 k=vec2(.5-x,min(p.y,H-p.y)); if(max(k.x,k.y)<.09*S){ vec2 g=floor(k/(.0451*S)); T(-1.,mod(g.x+g.y,2.)<.5?(g.x<.5?cc(1):cc(2)):uBg); } T(abs(k.x-k.y)-.012+step(.09*S,max(k.x,k.y)),cc(3));
        // nuvens: fileira de meias-luas
        for(int i=0;i<8;i++){ if(float(i)>=$clouds) break; float f=float(i); float s1=mod(f,2.)<.5?1.:-1.; float y0=(i==0?.102:i==1?.446:i==2?.698:i==3?.945:.2+.09*f); float cx=s1*(i==0?.27:.325)+(uMv>0.?.03*sin(uPh+f):0.)+jit*.02; float n5=5.; float lx=(p.x-cx)/.155; float u=clamp((lx*.5+.5)*n5,0.,n5-.001); float bi=floor(u); float ch=(p.x-(cx+((bi+.5)/n5*2.-1.)*.155)); float rr=.155/n5; float hh=.86+.18*sin(bi*1.9+f*2.+1.); float dc=length(vec2(ch,(p.y-y0)/hh))-rr*1.02; T(max(dc,p.y-y0),i%3==0?cc(4):uBg); }
        float ed=min(.5-x,min(p.y,H-p.y)); T(ed-.004,IK); return vec4(O,1.); }`,
  },
].map(make);
