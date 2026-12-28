// Os dois efeitos que nasceram com os Nós: um desenha mapas (branco é muito,
// preto é nada) e o outro junta dois caminhos num só.
import { keyed } from './effects-make.js';

const CELL = `
  bool inShape(vec2 g,float h){ int L=int(h*float(max(1,uIn)))%max(1,uIn); vec2 q=rot(floor(h*97.)*1.5707963)*(g-.5); return icon(q+.5,L)<uCov[L]; }
  vec2 px(vec2 u){ return rot(radians($angle))*((u-.5)*uRes/uU-vec2($x,-$y)*10.); }`;
export const NODES = ({ r, n, s, b, d }) =>
  [
    {
      id: 'map', n: ['Mapa', 'Map'], g: 'make', icons: true, born: true,
      p: [
        s('kind', 'Desenho', 'Drawing', [['Nuvens', 'Clouds'], ['Formas do Kata', 'Kata shapes'], ['Gradiente reto', 'Straight gradient'], ['Círculo', 'Circle'], ['Anéis', 'Rings'], ['Listras', 'Stripes'], ['Xadrez', 'Checkers'], ['Células', 'Cells']], 0),
        r('size', 'Tamanho', 'Size', 4, 2000, 1, 260, 'px', 60, 500),
        r('con', 'Contraste', 'Contrast', 0, 1000, 1, 100, '%', 80, 300),
        r('bal', 'Mais claro ou escuro', 'Lighter or darker', -100, 100, 1, 0, '%', -20, 20),
        b('inv', 'Inverter', 'Invert'),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -100, 100, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -100, 100, 1, 0, '%', -20, 20),
        r('warp', 'Ondular', 'Ripple', 0, 400, 1, 0, '%', 0, 120),
        r('run', 'Movimento', 'Motion', 0, 400, 1, 100, '%', 40, 160),
        d(),
      ],
      glsl: `${CELL}
        vec4 fx(vec2 uv){ float t=uMv*$run*.01; vec2 k=vec2(cos(uPh),sin(uPh))*t, p=px(uv)/max(4.,$size); int K=int($kind+.5);
          p+=$warp*.004*(vec2(noise(p*1.7+$seed*3.1+k*.5),noise(p*1.7+$seed*7.7-k*.5))-.5);
          float R=uMv>0.?floor(t+.5)*uPh/6.2831853:0., v; vec2 c=p+.5, i=floor(c), f=fract(c);
          if(K==0){ vec2 q=p*2.2+$seed*11.3+k*.7; v=(noise(q)+.5*noise(q*2.03+5.)+.25*noise(q*4.1+9.)+.12*noise(q*8.2))/1.87; v=(v-.5)*1.7+.5; }
          else if(K==1){ float h=hash(i+$seed*3.7); v=inShape(f,h)?1.:0.; }
          else if(K==2) v=p.x*.5+.5+.25*t*sin(uPh);
          else if(K==3) v=1.1-length(p)*(1.1+.35*t*sin(uPh));
          else if(K==4) v=.5+.5*cos((length(p)*2.-R)*6.2831853);
          else if(K==5) v=.5+.5*cos((p.x-R)*6.2831853);
          else if(K==6) v=mod(i.x+i.y,2.);
          else { float a=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); vec2 o=.5+.4*sin(6.2831853*(vec2(hash(g+$seed),hash(g+$seed+31.))) + (uMv>0.?uPh*max(1.,floor(t+.5)):0.)); a=min(a,length(g+o-c)); } v=1.-a; }
          v=clamp((v-.5)*$con*.01+.5+$bal*.01,0.,1.); return vec4(vec3($inv>.5?1.-v:v),1.); }`,
    },
    {
      id: 'join', n: ['Juntar', 'Join'], g: 'kata', icons: true, second: true, needs: true,
      p: [
        s('how', 'Como junta', 'How it joins', [['Transparência', 'See-through'], ['Formas do Kata', 'Kata shapes'], ['Listras', 'Stripes'], ['Xadrez', 'Checkers'], ['Lado a lado', 'Side by side'], ['Pelos claros', 'By the lights'], ['Manchas', 'Patches']], 1),
        r('mix', 'Quanto da segunda', 'How much of the second', 0, 100, 1, 60, '%', 35, 75),
        r('size', 'Tamanho', 'Size', 4, 2000, 1, 160, 'px', 60, 400),
        r('soft', 'Borda macia', 'Soft edge', 0, 100, 1, 0, '%', 0, 30),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -100, 100, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -100, 100, 1, 0, '%', -20, 20),
        b('swap', 'Trocar as duas', 'Swap the two'),
        r('zoom', 'Zoom da segunda', 'Second image zoom', 10, 800, 1, 100, '%', 80, 180),
        r('bx', 'Segunda pro lado', 'Second image sideways', -100, 100, 1, 0, '%', -15, 15),
        r('by', 'Segunda pra cima', 'Second image upwards', -100, 100, 1, 0, '%', -15, 15),
        r('run', 'Movimento', 'Motion', 0, 400, 1, 100, '%', 40, 160),
        d(),
      ],
      show: { size: (v) => [1, 2, 3, 6].includes(v.how), soft: (v) => ![0, 1].includes(v.how), angle: (v) => ![0, 5].includes(v.how), x: (v) => ![0, 5].includes(v.how), y: (v) => ![0, 5].includes(v.how) },
      glsl: `${CELL}
        vec4 fx(vec2 uv){ float t=uMv*$run*.01, w=$mix*.01, so=max($soft*.005,.0005), m; int K=int($how+.5);
          vec3 A=S(uv).rgb, B=textureLod(uJ,(uv-.5-vec2($bx,$by)*.01)/max(.05,$zoom*.01)+.5,0.).rgb;
          float R=uMv>0.?floor(t+.5)*uPh/6.2831853:0.; vec2 p=px(uv), c=p/max(4.,$size)+.5, i=floor(c), f=fract(c);
          float aa=1./(max(4.,$size)*uU)+so;
          if(K==0) m=w;
          else if(K==1){ float h=hash(i+$seed*3.7), g=hash(i+$seed*9.1+50.); if(uMv>0.) g=.5+.5*sin(6.2831853*g+uPh*max(1.,floor(t+.5))); m=g<w&&inShape(f,h)?1.:0.; }
          else if(K==2){ float x=abs(fract(c.x-R)-.5)*2.; m=1.-smoothstep(w-aa*2.,w+aa*2.,x); m=w>=1.?1.:w<=0.?0.:m; }
          else if(K==3){ float o=max(abs(f.x-.5),abs(f.y-.5)); m=mod(i.x+i.y,2.)*(w>=.5?1.:1.-smoothstep(w-aa,w+aa,o)); if(w>.5) m=max(m,smoothstep(1.-w-aa,1.-w+aa,o)*(mod(i.x+i.y,2.)<.5?1.:0.)*step(.0001,w-.5)); if(w>=1.) m=1.; }
          else if(K==4){ float x=p.x/(uRes.x/uU)+.5+.2*t*sin(uPh); m=1.-smoothstep(w-so,w+so,x); }
          else if(K==5) m=smoothstep(1.-w-so,1.-w+so,lum(A));
          else { vec2 q=c*1.6+$seed*7.+vec2(cos(uPh),sin(uPh))*t*.5; float x=(noise(q)+.5*noise(q*2.1+4.))/1.5; m=1.-smoothstep(w-so-.004,w+so+.004,(x-.5)*1.5+.5); }
          if($swap>.5) m=1.-m; return vec4(mix(A,B,m),1.); }`,
    },
  ].map((e) => ({ ...e, glsl: keyed(e) }));
