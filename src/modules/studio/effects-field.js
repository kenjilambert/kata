// Mapas e medidas: o que quem trabalha com nós procura logo depois do misturar
// e da conta. Uns desenham (ruído, sorteio, coordenadas, tempo), outros medem a
// imagem que chega (distância, normal, contraste) ou usam uma pra mexer na outra.
import { keyed } from './effects-make.js';

const OUT = [['Espelha', 'Mirrors'], ['Repete', 'Repeats'], ['Estica a borda', 'Stretches the edge']];
const EDGE = 'vec2 kept(vec2 q,int O){ if(O==1) return fract(q); if(O==2) return clamp(q,.5/uRes,1.-.5/uRes); return q; }';
const POINT = 'vec2 px(vec2 u){ return rot(radians($angle))*((u-.5)*uRes/uU-vec2($x,-$y)*10.); }';
const LAPS = 'float laps(float n){ return uMv>0.?floor(n+.5)*uPh/6.2831853:0.; }';

export const FIELD_NODES = ({ r, n, s, b, d }) =>
  [
    {
      id: 'noise', n: ['Ruído', 'Noise'], g: 'field', born: true,
      p: [
        s('kind', 'Tipo', 'Type', [['Nuvem', 'Cloud'], ['Crista', 'Ridged'], ['Bolhas', 'Billow'], ['Fumaça', 'Smoke'], ['Células: distância', 'Cells: distance'], ['Células: borda', 'Cells: edges'], ['Células: tom de cada uma', 'Cells: one tone each'], ['Células macias', 'Smooth cells'], ['Chiado', 'Static']], 0),
        r('size', 'Tamanho', 'Size', 2, 4000, 1, 260, 'px', 80, 500),
        n('det', 'Detalhe', 'Detail', 1, 10, 1, 4, 2, 7),
        r('rough', 'Aspereza', 'Roughness', 0, 100, 1, 50, '%', 30, 70),
        r('lac', 'Salto entre detalhes', 'Lacunarity', 110, 600, 1, 200, '%', 170, 260),
        r('warp', 'Distorcer', 'Distort', 0, 1000, 1, 0, '%', 0, 200),
        r('jit', 'Desordem', 'Randomness', 0, 100, 1, 100, '%', 40, 100),
        s('met', 'Jeito de medir', 'Distance type', [['Redondo', 'Round'], ['Quadrado', 'Square'], ['Losango', 'Diamond']], 0),
        r('con', 'Contraste', 'Contrast', 0, 1000, 1, 100, '%', 80, 300),
        r('bal', 'Mais claro ou escuro', 'Lighter or darker', -100, 100, 1, 0, '%', -20, 20),
        r('sx', 'Esticar', 'Stretch', -100, 100, 1, 0, '%', -40, 40),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -400, 400, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -400, 400, 1, 0, '%', -20, 20),
        b('rgb', 'Um desenho por cor', 'One drawing per color'),
        b('inv', 'Inverter', 'Invert'),
        r('run', 'Movimento', 'Motion', 0, 400, 1, 100, '%', 40, 160),
        d(),
      ],
      show: {
        det: (v) => v.kind < 4, rough: (v) => v.kind < 4, lac: (v) => v.kind < 4, jit: (v) => v.kind > 3 && v.kind < 8, met: (v) => [4, 5, 6].includes(v.kind), warp: (v) => v.kind !== 8,
      },
      glsl: `${POINT}
        float many(vec2 p,int K,float sd){ float a=1.,f=0.,w=0.; vec2 k=vec2(cos(uPh),sin(uPh))*uMv*$run*.007; for(int i=0;i<10;i++){ if(float(i)>=$det) break;
          float x=noise(p+sd*7.3+float(i)*19.1+k); if(K==1){ x=1.-abs(x*2.-1.); x*=x; } else if(K==2) x=abs(x*2.-1.); f+=x*a; w+=a; a*=$rough*.01; p=rot(.6)*p*$lac*.01; } return f/w; }
        float far(vec2 v){ int M=int($met+.5); v=abs(v); return M==0?length(v):M==1?max(v.x,v.y):v.x+v.y; }
        vec3 cellsOf(vec2 p,float sd,bool soft){ vec2 i=floor(p); float a=9.,b2=9.,h=0.,z=0.,sw=0.; float t=uMv>0.?max(1.,floor(uMv*$run*.01+.5))*uPh*step(.5,$run):0.;
          for(int y=-2;y<3;y++) for(int x=-2;x<3;x++){ vec2 g=i+vec2(x,y); vec2 o=.5+.5*$jit*.01*sin(6.2831853*vec2(hash(g+sd),hash(g+sd+31.))+t); float q=far(g+o-p); if(soft){ float w=exp(-9.*q); sw+=w; } if(q<a){ b2=a; a=q; h=hash(g+sd+77.); } else if(q<b2) b2=q; }
          return soft?vec3(-log(max(sw,1e-6))/9.,0.,0.):vec3(a,b2,h); }
        float one(vec2 p,int K,float sd){ if(K==8) return hash(floor(p*8.)+sd+(uMv>0.?floor(uPh*3.8197*max(1.,$run*.01)+.01)*13.:0.)*step(.5,$run));
          vec2 q=p*(K<4?2.2:1.); if($warp>0.) q+=$warp*.012*(vec2(noise(p*1.9+sd*3.1),noise(p*1.9+sd*5.7+40.))-.5);
          if(K==3){ vec2 w=vec2(many(q+3.1,0,sd),many(q+17.7,0,sd)); return (many(q+w*3.2,0,sd)-.5)*1.9+.5; }
          if(K<4){ float v=many(q,K,sd); return K==0?(v-.5)*1.7+.5:v; }
          vec3 c=cellsOf(q,sd,K==7); return K==4?c.x:K==5?clamp((c.y-c.x)*1.6,0.,1.):K==6?c.z:clamp(c.x+.25,0.,1.); }
        vec4 fx(vec2 uv){ vec2 p=px(uv)/max(2.,$size); p*=vec2(exp2(-$sx*.03),exp2($sx*.03)); int K=int($kind+.5); vec3 v=vec3(one(p,K,$seed)); if($rgb>.5) v.gb=vec2(one(p,K,$seed+101.),one(p,K,$seed+211.));
          v=clamp((v-.5)*$con*.01+.5+$bal*.01,0.,1.); return vec4($inv>.5?1.-v:v,1.); }`,
    },
    {
      id: 'rand', n: ['Sorteio por célula', 'Random per cell'], g: 'field', born: true, ramp: 'order',
      p: [
        s('kind', 'Cada célula tem', 'Each cell has', [['Um tom sorteado', 'A random tone'], ['Uma cor do tema', 'A theme color'], ['Degradê de lado', 'Gradient across'], ['Degradê pra cima', 'Gradient upwards'], ['Do meio pra fora', 'From the center out'], ['O lugar dela na imagem', 'Its place in the image'], ['Sim e não', 'On and off']], 0),
        r('size', 'Largura', 'Width', 2, 4000, 1, 160, 'px', 60, 300),
        r('tall', 'Altura da célula', 'Cell height', 5, 1000, 1, 100, '%', 40, 160),
        r('slip', 'Tijolo', 'Brick offset', 0, 100, 1, 0, '%', 0, 50),
        r('gap', 'Vão', 'Gap', 0, 400, 1, 0, 'px', 0, 20),
        r('round', 'Canto redondo', 'Round corners', 0, 100, 1, 0, '%', 0, 60),
        r('less', 'Apagar algumas', 'Leave some out', 0, 100, 1, 0, '%', 0, 40),
        n('steps', 'Quantos tons', 'How many tones', 0, 16, 1, 0, 0, 5),
        r('lo', 'Tom mais escuro', 'Darkest tone', 0, 100, 1, 0, '%', 0, 30),
        r('up', 'Tom mais claro', 'Lightest tone', 0, 100, 1, 100, '%', 70, 100),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -400, 400, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -400, 400, 1, 0, '%', -20, 20),
        b('inv', 'Inverter', 'Invert'),
        n('run', 'Sorteios em movimento', 'Draws in motion', 0, 32, 1, 4, 2, 8),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
        d(),
      ],
      show: { steps: (v) => v.kind !== 1 && v.kind !== 6, order: (v) => v.kind === 1, lo: (v) => v.kind !== 1, up: (v) => v.kind !== 1, inv: (v) => v.kind !== 1 },
      glsl: `${POINT}
        vec4 fx(vec2 uv){ vec2 z=vec2(max(2.,$size),max(1.,$size*$tall*.01)), p=px(uv)/z+.5; float ro=floor(p.y); p.x+=mod(ro,2.)*$slip*.01; vec2 i=floor(p), f=fract(p); int K=int($kind+.5);
          float t=uMv>0.&&$run>.5?mod(floor(uPh/6.2831853*floor($run+.5)+.001),floor($run+.5)):0.; float h=hash(i+$seed*3.7+t*17.), v;
          vec2 a=(abs(f-.5)-.5)*z+$gap*.5; float R=$round*.005*max(0.,min(z.x,z.y)-$gap); vec2 q=max(a+R,0.); float e=length(q)+min(0.,max(a.x,a.y)+R)-R; float on=$gap>0.||R>0.?clamp(.5-e*uU,0.,1.):1.; if(hash(i+$seed*9.1+t*5.+60.)<$less*.01) on=0.;
          if(K==1) return vec4(uRamp[int(h*float(max(1,uRn)))%max(1,uRn)]*on,1.);
          if(K==0) v=h; else if(K==2) v=f.x; else if(K==3) v=f.y; else if(K==4) v=1.-clamp(length(f-.5)*2.,0.,1.); else if(K==5){ vec2 c=transpose(rot(radians($angle)))*((i-vec2(mod(ro,2.)*$slip*.01,0.))*z)+vec2($x,-$y)*10.; v=clamp(c.x/(uRes.x/uU)+.5,0.,1.); } else v=mod(i.x+i.y+t,2.);
          if($steps>1.5&&K!=6){ float N=floor($steps+.5); v=min(floor(v*N),N-1.)/(N-1.); } if($inv>.5) v=1.-v; return vec4(vec3(mix($lo,$up,v)*.01*on),1.); }`,
    },
    {
      id: 'coords', n: ['Coordenadas', 'Coordinates'], g: 'field', born: true,
      p: [
        s('kind', 'O que mede', 'What it measures', [['De lado a lado', 'Across'], ['De baixo pra cima', 'Bottom to top'], ['Distância do centro', 'Distance from center'], ['Ângulo em volta', 'Angle around'], ['Lado e altura juntos', 'Across and up together'], ['Distância quadrada', 'Square distance'], ['Distância em losango', 'Diamond distance']], 0),
        r('zoom', 'Tamanho', 'Size', 1, 1600, 1, 100, '%', 50, 160),
        r('rep', 'Repetir', 'Repeat', 100, 6000, 1, 100, '%', 100, 500),
        b('back', 'Vai e volta', 'Back and forth'),
        r('mid', 'Curva', 'Curve', -100, 100, 1, 0, '%', -40, 40),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -200, 200, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -200, 200, 1, 0, '%', -20, 20),
        n('run', 'Voltas em movimento', 'Laps in motion', -16, 16, 1, 0, 0, 2),
        b('inv', 'Inverter', 'Invert'),
      ],
      glsl: `${LAPS}
        vec4 fx(vec2 uv){ int K=int($kind+.5); vec2 a=(uv-.5-vec2($x,-$y)*.01), p=rot(radians($angle))*(a*uRes); float m=min(uRes.x,uRes.y)*.5, z=max(.01,$zoom*.01); vec3 v; vec2 q=p/uRes/z+.5;
          if(K==0) v=vec3(q.x); else if(K==1) v=vec3(q.y); else if(K==2) v=vec3(length(p)/m/z); else if(K==3) v=vec3(fract(atan(p.x,p.y)/6.2831853+1.)); else if(K==4) v=vec3(q,0.); else if(K==5) v=vec3(max(abs(p.x),abs(p.y))/m/z); else v=vec3((abs(p.x)+abs(p.y))/m/z);
          float R=floor($rep)*.01, L=laps($run); if(R>1.001||L!=0.||floor(abs($run)+.5)>0.){ v=v*R-L; v=$back>.5?1.-abs(mod(v,2.)-1.):fract(v); } else { v=clamp(v,0.,1.); if($back>.5) v=1.-abs(v*2.-1.); }
          v=pow(max(v,0.),vec3(exp2(-$mid*.03))); if($inv>.5) v=1.-v; if(K==4) v.b=0.; return vec4(v,1.); }`,
    },
    {
      id: 'clock', n: ['Tempo', 'Time'], g: 'field', born: true,
      p: [
        s('kind', 'Como anda', 'How it moves', [['Vai e volta macio', 'Smooth back and forth'], ['Vai e volta reto', 'Straight back and forth'], ['Sobe e recomeça', 'Rises and restarts'], ['Liga e desliga', 'On and off'], ['Sorteio', 'Random steps'], ['Batida', 'Beat']], 0),
        n('laps', 'Vezes por volta', 'Times per loop', 1, 64, 1, 1, 1, 4),
        r('at', 'Começa em', 'Starts at', 0, 100, 1, 25, '%', 0, 100),
        r('lo', 'Valor mais baixo', 'Lowest value', 0, 100, 1, 0, '%', 0, 30),
        r('up', 'Valor mais alto', 'Highest value', 0, 100, 1, 100, '%', 70, 100),
        r('wide', 'Tempo ligado', 'Time on', 1, 99, 1, 50, '%', 20, 80),
        r('late', 'Atraso pela imagem', 'Delay across the image', -1600, 1600, 1, 0, '%', 0, 200),
        r('angle', 'Direção do atraso', 'Delay direction', -180, 180, 1, 0, '°', -90, 90),
        b('ring', 'Atraso do centro pra fora', 'Delay from the center out'),
        d(),
      ],
      show: { wide: (v) => v.kind === 3 || v.kind === 5, angle: (v) => !v.ring, seed: (v) => v.kind === 4 },
      glsl: `${LAPS}
        vec4 fx(vec2 uv){ int K=int($kind+.5); vec2 p=(uv-.5)*uRes/max(uRes.x,uRes.y); float D=$ring>.5?length(p)*1.4:dot(p,vec2(cos(radians($angle)),sin(radians($angle))));
          float N=max(1.,floor($laps+.5)), x=laps(N)+$at*.01-D*$late*.01, f=fract(x), v; float w=clamp($wide*.01,.01,.99);
          if(K==0) v=.5-.5*cos(f*6.2831853); else if(K==1) v=1.-abs(f*2.-1.); else if(K==2) v=f; else if(K==3) v=step(f,w); else if(K==4) v=hash(vec2(mod(floor(x),uMv>0.?N:4096.),$seed)); else v=f<.04?f/.04:exp(-(f-.04)*4./w);
          return vec4(vec3(mix($lo,$up,v)*.01),1.); }`,
    },
    {
      id: 'dist', n: ['Distância até a forma', 'Distance to the shape'], g: 'field', mip: true,
      p: [
        r('cut', 'Forma é o que passa de', 'Shape is what goes above', 0, 100, 1, 50, '%', 30, 70),
        s('side', 'Mede', 'Measures', [['Por fora', 'Outside'], ['Por dentro', 'Inside'], ['Os dois lados', 'Both sides']], 0),
        r('reach', 'Até onde', 'How far', 1, 100, 1, 24, '%', 8, 40),
        n('rep', 'Anéis', 'Rings', 0, 60, 1, 0, 0, 10),
        r('mid', 'Curva', 'Curve', -100, 100, 1, 0, '%', -40, 40),
        r('line', 'Só uma linha', 'Only a line', 0, 100, 1, 0, '%', 0, 30),
        r('blur', 'Junta pedacinhos', 'Joins small bits', 0, 100, 1, 0, '%', 0, 20),
        n('run', 'Voltas em movimento', 'Laps in motion', -16, 16, 1, 0, 0, 2),
        b('flip', 'A forma é o escuro', 'The shape is the dark part'),
        b('inv', 'Inverter', 'Invert'),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      glsl: `${LAPS}
        float has(vec2 u,float l){ float v=lum(SL(u,l).rgb)-$cut*.01; return $flip>.5?-v:v; }
        float away(vec2 uv,float want,float R){ float lo=$blur*.06; if(has(uv,lo)*want>0.) return 0.; float M=max(uRes.x,uRes.y), st=R/36.; for(int i=1;i<=36;i++){ float q=st*float(i), l=max(lo,log2(max(1.,max(st*.45,q*.11)*M))), best=0.; for(int k=0;k<40;k++){ float a=float(k)*.1570796; float v=has(uv+vec2(cos(a),sin(a))*q*M/uRes,l)*want; best=max(best,v); } if(best>0.) return max(0.,q-st*clamp(best*2.5,0.,1.)); } return R; }
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb; int D=int($side+.5); float R=max(.01,$reach*.01), a=0.,c=0.; if(D!=1) a=away(uv,1.,R); if(D!=0) c=away(uv,-1.,R); float x=(D==0?a:D==1?c:max(a,c))/R, v=pow(clamp(1.-x,0.,1.),exp2(-$mid*.03));
          if($rep>.5) v=v<=0.?0.:.5+.5*cos((x*floor($rep+.5)-laps($run))*6.2831853); if($line>0.){ float w=$line*.01; v=(1.-smoothstep(w,w+.02,x))*(D==2?1.:step(.0001,x)); }
          if($inv>.5) v=1.-v; return vec4(mix(o,vec3(v),$mix*.01),1.); }`,
    },
    {
      id: 'normal', n: ['Relevo em cores', 'Normal map'], g: 'field', mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 2000, 1, 200, '%', 80, 500),
        r('size', 'Tamanho do detalhe', 'Detail size', 1, 80, 1, 2, 'px', 1, 8),
        b('inv', 'O claro afunda', 'Lights sink'),
        b('dx', 'Verde invertido (DirectX)', 'Flipped green (DirectX)'),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      glsl: `
        vec4 fx(vec2 uv){ float z=max(1.,$size*uU), l=max(0.,log2(z)-.5); vec2 e=z/uRes; vec2 g=vec2(lum(SL(uv+vec2(e.x,0.),l).rgb)-lum(SL(uv-vec2(e.x,0.),l).rgb),lum(SL(uv+vec2(0.,e.y),l).rgb)-lum(SL(uv-vec2(0.,e.y),l).rgb))*$amt*.02;
          if($inv>.5) g=-g; if($dx>.5) g.y=-g.y; return vec4(mix(S(uv).rgb,normalize(vec3(-g,1.))*.5+.5,$mix*.01),1.); }`,
    },
    {
      id: 'shade', n: ['Luz no relevo', 'Light the relief'], g: 'field', second: true, mip: true,
      p: [
        r('amt', 'Altura do relevo', 'Relief height', -2000, 2000, 1, 300, '%', 100, 600),
        r('size', 'Tamanho do detalhe', 'Detail size', 1, 80, 1, 3, 'px', 1, 10),
        r('angle', 'De onde vem a luz', 'Light direction', -180, 180, 1, 135, '°', 90, 160),
        r('high', 'Altura da luz', 'Light height', 1, 90, 1, 40, '°', 20, 60),
        r('amb', 'Luz de fundo', 'Ambient light', 0, 200, 1, 30, '%', 15, 50),
        r('lit', 'Força da luz', 'Light strength', 0, 600, 1, 120, '%', 80, 180),
        r('spec', 'Brilho', 'Shine', 0, 600, 1, 40, '%', 0, 120),
        r('tight', 'Brilho concentrado', 'Tight shine', 1, 100, 1, 50, '%', 30, 80),
        r('dark', 'Sombra projetada', 'Cast shadow', 0, 100, 1, 0, '%', 0, 60),
        r('far', 'Tamanho da sombra', 'Shadow length', 1, 100, 1, 20, '%', 10, 40),
        n('run', 'Voltas da luz', 'Light laps', -8, 8, 1, 0, 0, 1),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      show: { far: (v) => v.dark > 0 },
      glsl: `${LAPS}
        float tall(vec2 u,float l){ return lum((uJOn==1?textureLod(uJ,u,l):SL(u,l)).rgb); }
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb; float z=max(1.,$size*uU), l=max(0.,log2(z)-.5), H=$amt*.02; vec2 e=z/uRes; vec3 N=normalize(vec3(-vec2(tall(uv+vec2(e.x,0.),l)-tall(uv-vec2(e.x,0.),l),tall(uv+vec2(0.,e.y),l)-tall(uv-vec2(0.,e.y),l))*H,1.));
          float a=radians($angle)+laps($run)*6.2831853, h=radians($high); vec3 L=vec3(vec2(cos(a),sin(a))*cos(h),sin(h)); float df=max(0.,dot(N,L)), sp=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),exp2(1.+$tight*.08))*$spec*.01, sh=1.;
          if($dark>0.){ float T=tall(uv,l), D=$far*.004*max(uRes.x,uRes.y); for(int i=1;i<=24;i++){ float k=float(i)/24.; float up=tall(uv+L.xy/max(.05,length(L.xy))*k*D/uRes,l); sh=min(sh,1.-smoothstep(.0,.12,(up-T)*sign($amt)-k*$far*.01*tan(min(h,1.5)))*$dark*.01); } }
          vec3 c=o*($amb*.01+df*sh*$lit*.01)+sp*sh; return vec4(mix(o,clamp(c,0.,1.),$mix*.01),1.); }`,
    },
    {
      id: 'auto', n: ['Contraste sozinho', 'Normalize'], g: 'field', mip: true,
      p: [
        r('fine', 'Atenção ao detalhe', 'Attention to detail', 0, 100, 1, 50, '%', 30, 80),
        r('lo', 'Preto vira', 'Black becomes', 0, 100, 1, 0, '%', 0, 20),
        r('up', 'Branco vira', 'White becomes', 0, 100, 1, 100, '%', 80, 100),
        b('each', 'Cada cor por si', 'Each color on its own'),
        b('gray', 'Só a luz', 'Only the light'),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      glsl: `
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb,a=vec3(1.),z=vec3(0.); float l=max(0.,log2(max(uRes.x,uRes.y)/12.)*(1.-$fine*.009)); for(int y=0;y<12;y++) for(int x=0;x<12;x++){ vec3 c=SL((vec2(x,y)+.5)/12.,l).rgb; a=min(a,c); z=max(z,c); }
          if($each<.5||$gray>.5){ a=vec3(min(a.r,min(a.g,a.b))); z=vec3(max(z.r,max(z.g,z.b))); } vec3 c=$gray>.5?vec3(lum(o)):o; c=clamp((c-a)/max(vec3(.004),z-a),0.,1.); return vec4(mix(o,mix(vec3($lo),vec3($up),c)*.01,$mix*.01),1.); }`,
    },
    {
      id: 'morph', n: ['Engordar ou afinar', 'Grow or shrink'], g: 'node', mip: true,
      p: [
        r('amt', 'Quanto', 'Amount', -400, 400, 1, 40, 'px', -60, 60),
        s('kind', 'Feitio', 'Shape', [['Redondo', 'Round'], ['Quadrado', 'Square'], ['Losango', 'Diamond'], ['De lado', 'Sideways'], ['Em pé', 'Upright']], 0),
        s('out', 'Mostra', 'Shows', [['O resultado', 'The result'], ['Só o contorno', 'Only the outline']], 0),
        b('gray', 'Só a luz', 'Only the light'),
        r('mix', 'Mistura', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      glsl: `
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb,c; int K=int($kind+.5); float R=abs($amt)*uU, w=$amt>=0.?1.:-1.; if($gray>.5) o=vec3(lum(o)); c=o; float l=max(0.,log2(max(1.,R*(K>2?.02:.16)))); if(R>.2) for(int i=0;i<100;i++){ float f=float(i)+.5; vec2 q; if(K>2){ float t=f/50.-1.; q=K==3?vec2(t,0.):vec2(0.,t); } else { float a=f*2.39996, m=i<36?1.:sqrt((f-36.)/64.); if(i<36) a=f*.1745329; q=vec2(cos(a),sin(a)); if(K==1) q/=max(abs(q.x),abs(q.y)); else if(K==2) q/=abs(q.x)+abs(q.y); q*=m; }
            vec3 x=SL(uv+q*R/uRes,l).rgb; if($gray>.5) x=vec3(lum(x)); c=w>0.?max(c,x):min(c,x); }
          if($out>.5) c=abs(c-o); return vec4(mix(S(uv).rgb,c,$mix*.01),1.); }`,
    },
    {
      id: 'lookup', n: ['Buscar pela segunda', 'Look up by the second'], g: 'node', second: true, needs: true, mip: true,
      p: [
        s('how', 'A segunda diz', 'The second one says', [['Pra onde empurrar', 'Where to push'], ['De que ponto pegar', 'Which point to take'], ['Quanto girar', 'How much to turn'], ['Quanto aproximar', 'How much to zoom']], 0),
        r('amt', 'Força', 'Strength', -1000, 1000, 1, 60, '%', 20, 200),
        r('angle', 'Direção', 'Direction', -180, 180, 1, 0, '°', -90, 90),
        b('gray', 'Usa só a luz', 'Uses only the light'),
        r('zero', 'Tom que não mexe', 'Tone that stays still', 0, 100, 1, 50, '%', 0, 50),
        r('blur', 'Amaciar a segunda', 'Soften the second', 0, 100, 1, 0, '%', 0, 30),
        r('split', 'Separar cores', 'Split colors', 0, 400, 1, 0, '%', 0, 60),
        r('rep', 'Repetir a imagem', 'Repeat the image', 10, 2000, 1, 100, '%', 80, 300),
        s('out', 'Fora da imagem', 'Outside the image', OUT, 0),
        r('mix', 'Mistura', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      show: { angle: (v) => v.how === 0, gray: (v) => v.how === 0, zero: (v) => v.how !== 1 },
      glsl: `${EDGE}
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb, m=textureLod(uJ,uv,$blur*.07).rgb, c; int K=int($how+.5); float z=$zero*.01, L=lum(m)-z, base=$amt*.01; for(int i=0;i<3;i++){ float k=base*(1.+(float(i)-1.)*$split*.0025); vec2 q;
            if(K==0){ vec2 v=$gray>.5?vec2(L,0.):m.rg-z; q=uv+rot(-radians($angle))*v*k*.5*max(uRes.x,uRes.y)/uRes; }
            else if(K==1) q=mix(uv,m.rg,k/.6);
            else if(K==2) q=(rot(L*k*6.2831853)*((uv-.5)*uRes))/uRes+.5;
            else q=(uv-.5)*exp2(-L*k*4.)+.5;
            q=(q-.5)*$rep*.01+.5; c[i]=SL(kept(q,int($out+.5)),0.)[i]; if($split<=0.){ c=SL(kept(q,int($out+.5)),0.).rgb; break; } }
          return vec4(mix(o,c,$mix*.01),1.); }`,
    },
    {
      id: 'half', n: ['Metade de cada', 'Half of each'], g: 'node', second: true, needs: true,
      p: [
        r('at', 'Onde divide', 'Where it splits', 0, 100, 1, 50, '%', 30, 70),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('soft', 'Borda macia', 'Soft edge', 0, 100, 1, 0, '%', 0, 30),
        r('line', 'Linha', 'Line', 0, 200, 1, 0, 'px', 0, 10),
        b('swap', 'Trocar as duas', 'Swap the two'),
        r('run', 'Vai e vem', 'Back and forth', 0, 100, 1, 0, '%', 0, 50),
      ],
      glsl: `
        vec4 fx(vec2 uv){ float a=radians($angle); vec2 d=vec2(cos(a),sin(a)); float W=abs(d.x)*uRes.x+abs(d.y)*uRes.y, x=dot((uv-.5)*uRes,d)-($at*.01-.5+(uMv>0.?$run*.005*sin(uPh):0.))*W, so=max(.5,$soft*.005*W), m=smoothstep(-so,so,x); if($swap>.5) m=1.-m;
          vec3 c=mix(S(uv).rgb,textureLod(uJ,uv,0.).rgb,m); return vec4($line>0.?mix(uBg,c,clamp(abs(x)-$line*uU*.5+.5,0.,1.)):c,1.); }`,
    },
    // só passa o fio adiante: serve pra desviar e arrumar o desenho
    { id: 'pass', n: ['Ponto de passagem', 'Reroute'], g: 'node', pass: true, p: [], glsl: 'vec4 fx(vec2 uv){ return S(uv); }' },
  ].map((e) => ({ ...e, glsl: keyed(e) }));
export const FIELD_IDS = ['noise', 'rand', 'coords', 'clock', 'dist', 'normal', 'shade', 'auto', 'morph', 'lookup', 'half', 'pass'];
