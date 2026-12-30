// Feltro: a imagem vira peças de lã recortadas na tesoura, cada faixa com a sua trama.
import { keyed } from './effects-make.js';

export const FELT = ({ r, n, s, b, d }) => {
  const e = {
    id: 'felt', g: 'kata', n: ['Feltro', 'Felt'], icons: true, mip: true, ramp: 'order',
    p: [
      n('count', 'Peças no lado maior', 'Pieces on the long side', 8, 400, 1, 84, 48, 120),
      s('kind', 'Desenho da trama', 'Weave pattern', [['Uma por faixa', 'One per band'], ['Xadrez', 'Checkers'], ['Listras', 'Stripes'], ['Zigue-zague', 'Zigzag'], ['Tijolo', 'Bricks'], ['Franja', 'Fringe'], ['Pontos', 'Dots'], ['Cheia', 'Solid']], 0, [0, 0, 0, 1, 2, 3, 4, 6]),
      s('way', 'Direção das faixas', 'Band direction', [['Na horizontal', 'Horizontal'], ['Na vertical', 'Vertical'], ['Blocos', 'Blocks'], ['Degraus', 'Steps'], ['Quadrados', 'Squares'], ['Uma só', 'Just one']], 0),
      n('band', 'Peças por faixa', 'Pieces per band', 1, 80, 1, 7, 4, 12),
      s('piece', 'Forma da peça', 'Piece shape', [['Quadrada', 'Square'], ['Redonda', 'Round'], ['Losango', 'Diamond'], ['Formas do Kata', 'Kata shapes']], 0, [0, 0, 0, 1, 2, 3]),
      r('size', 'Tamanho da peça', 'Piece size', 10, 200, 1, 100, '%', 80, 115),
      r('fill', 'Onde entra a segunda cor', 'Where the second color starts', 0, 100, 1, 50, '%', 35, 70),
      r('rough', 'Recorte torto', 'Rough cut', 0, 400, 1, 100, '%', 60, 170),
      r('fiber', 'Fibra', 'Fibers', 0, 400, 1, 100, '%', 70, 160),
      r('thick', 'Espessura da lã', 'Wool thickness', 0, 300, 1, 100, '%', 60, 160),
      r('nap', 'Fundo felpudo', 'Fuzzy ground', 0, 300, 1, 100, '%', 40, 160),
      s('color', 'Cores', 'Colors', [['Por faixa', 'By band'], ['Pelo tom', 'By tone'], ['Da foto', 'From the photo']], 0, [0, 0, 1, 2]),
      n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      d(),
      // a cor escolhida numa camada vence a do tema; cinza puro segue sendo só tom
      b('own', 'Cor escolhida na camada', 'Color picked on the layer'),
    ],
    show: { band: (v) => v.way !== 5, order: (v) => v.color < 2, own: (v) => v.color < 2 },
    glsl: `float K; vec2 org;
      vec2 cell(vec2 uv){ return vec2(uv.x,1.-uv.y)*uRes/max(uRes.x,uRes.y)*K-org; }
      vec2 back(vec2 c){ vec2 u=(c+org)/K*max(uRes.x,uRes.y)/uRes; return vec2(u.x,1.-u.y); }
      vec3 ground(){ return uBg; }
      // só as cores que aparecem no fundo
      vec3 ink(float i){ int m=0; for(int j=0;j<8;j++){ if(j>=uRn) break; if(distance(uRamp[j],uBg)>.09) m++; } if(m==0) return uRamp[0]; int k=int(mod(i,float(m))); for(int j=0;j<8;j++){ if(j>=uRn) break; if(distance(uRamp[j],uBg)>.09){ if(k==0) return uRamp[j]; k--; } } return uRamp[0]; }
      float even(float a){ return 1.-step(.5,mod(a,2.)); }
      // faixa, andar dentro dela e lugar ao longo dela
      vec3 place(vec2 id){ float B=max(1.,$band); int w=int($way+.5); if(w==0) return vec3(floor(id.y/B),mod(id.y,B),id.x); if(w==1) return vec3(floor(id.x/B),mod(id.x,B),id.y); if(w==2){ vec2 g=floor(id/B), l=mod(id,B); float h=floor(hash(g+$seed)*96.); return mod(g.x+g.y,2.)<.5?vec3(h,l.y,l.x):vec3(h,l.x,l.y); }
        if(w==3){ float y=id.y+floor(id.x/B)*ceil(B*.5); return vec3(floor(y/B),mod(y,B),id.x); } if(w==4){ vec2 o=floor(vec2(uC.x,1.-uC.y)*uRes/max(uRes.x,uRes.y)*K-org), q=abs(id-o); float m=max(q.x,q.y); return vec3(floor(m/B),mod(m,B),q.x>q.y?id.y-o.y:id.x-o.x); } return vec3(0.,mod(id.y,B),id.x); }
      float knot(vec3 a){ int k=int($kind+.5); if(k==0) k=1+int(mod(a.x+$seed-1.,6.)); float B=max(1.,$way>4.5?7.:$band), z=a.y, p=a.z+1200.+(uMv>0.?(mod(a.x,2.)<.5?1.:-1.)*floor(uPh/6.2831853*(k==3?2.*B:12.)):0.);
        if(k==1) return even(p+z); if(k==2) return even(p); if(k==3) return step(mod(p+(mod(floor(p/B),2.)<.5?z:B-1.-z),B),max(1.,B*.5)-.5); if(k==4) return step(mod(p+(mod(z,2.)<.5?0.:2.),4.),2.5); if(k==5) return z<B*.5?1.:step(mod(p,4.),1.5); if(k==6) return step(abs(mod(p,3.)-1.),.5)*even(z); return 1.; }
      float hair(vec2 p,float a){ float v=0.; for(int i=0;i<4;i++){ float t=a+float(i)*.83+(noise(p*.31+float(i)*9.)-.5)*1.6; v+=noise(rot(t)*p*vec2(1.5,15.)+float(i)*31.)-.5; } return v*.5; }
      vec4 fx(vec2 uv){ K=$count; vec2 L=uRes/max(uRes.x,uRes.y)*K; org=(L-floor(L+.5))*.5; vec2 P=cell(uv), i0=floor(P); float aa=K/max(uRes.x,uRes.y)*1.1, lod=max(0.,log2(max(uRes.x,uRes.y)/K)-.6); float R=$rough*.01;
        float fz=hair(P+$seed*7.,.6), fine=hash(floor(uv*uRes/max(1.,uU*.55))+$seed);
        // o recorte: onda larga, dente miúdo e fiapo
        vec2 wob=(vec2(noise(P*2.1+3.),noise(P*2.1+47.))-.5)*.2+(vec2(noise(P*6.3+11.),noise(P*6.3+77.))-.5)*.15; float saw=(noise(P*13.+5.)-.5)*.075+fz*.09;
        vec3 cU=vec3(0.),cO=vec3(0.); float dU=9.,dO=9.,rU=0.,rO=0.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=i0+vec2(x,y); vec2 at=back(id+.5); if(at.x<-.0001||at.y<-.0001||at.x>1.0001||at.y>1.0001) continue; vec3 c=SL(at,lod).rgb; float t=lum(c), hi=max(c.r,max(c.g,c.b)), me=$own>.5&&$color<1.5?smoothstep(.004,.03,hi-min(c.r,min(c.g,c.b))):0.; if(mix(t,hi,me)<.045) continue; float q=mix(clamp((t-.045)*1.06,0.,1.),smoothstep(0.,.42,hi),me); vec3 a=place(id); bool on=knot(a)>.5, full=q>$fill*.01; if(!on&&!full) continue;
          float z=(on?clamp(.3+q*.86,.3,1.):1.)*$size*.01; float j=hash(id+$seed); vec2 g=P-id-.5-(vec2(j,hash(id+$seed+5.))-.5)*.1*R*(1.-smoothstep(.8,1.,z)); g+=(wob+(vec2(hash(id+9.),hash(id+19.))-.5)*.05)*R*mix(1.,.62,smoothstep(.55,1.05,z)); float h=.5*z+.075*smoothstep(.82,1.,z)*max(1.,R*.7), D; int pc=int($piece+.5); vec2 b=abs(g);
          if(pc==0) D=max(b.x,b.y)-h; else if(pc==1) D=length(g)-h; else if(pc==2) D=(b.x+b.y)*.7071-h*.78; else { int ic=int(hash(vec2(a.x,3.+$seed))*float(max(1,uIn))); vec2 u=g/(2.*h)+.5; vec2 o=max(vec2(0.),abs(u-.5)-.5); D=(icon(vec2(u.x,1.-u.y),ic)-uCov[ic])*.35*h+length(o)*2.*h; }
          D+=saw*R; vec3 k=$color<.5?ink(a.x+(on?0.:1.)):$color<1.5?ink(floor(q*float(max(1,uRn-1))*.999)+(on?0.:1.)):(on?c:c*.55); if(me>0.) k=mix(k,on?c:mix(c,uBg,.4),me); if(on){ if(D<dO){ dO=D; cO=k; rO=a.x; } } else if(D<dU){ dU=D; cU=k; rU=a.x; } }
        float nap=(fine-.5)*.09+(noise(P*7.)-.5)*.035; vec3 col=uBg+nap*$nap*.01*(lum(uBg)>.5?1.:.95); col+=max(0.,fz-.1)*.05*$nap*.01; float T=$thick*.01;
        // duas camadas: a de baixo, a sombra da de cima, a de cima
        for(int i=0;i<2;i++){ float D=i==0?dU:dO; if(D>1.) continue; vec3 k=i==0?cU:cO; float rr=i==0?rU:rO; float f=hair(P*1.05+rr*5.,rr*1.9+.4); float F=$fiber*.01; vec3 w=k*(1.+F*(f*.62+(fine-.5)*.17+(noise(P*3.3+rr)-.5)*.1)); w+=F*max(0.,f-.13)*.32*(.35+k); w*=1.-T*.42*smoothstep(-.1,.02,D); w*=1.+T*.12*smoothstep(-.2,-.08,D)*smoothstep(-.02,-.1,D); col*=1.-min(.85,T*.6)*smoothstep(.1,-.01,D); col=mix(col,w,smoothstep(aa,-aa,D)); }
        return vec4(clamp(col,0.,1.),1.); }`,
  };
  e.glsl = keyed(e);
  return [e];
};
