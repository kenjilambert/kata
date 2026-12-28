// Os nós de juntar e fazer conta: os que todo editor de nós tem. Funcionam
// também na lista, onde a segunda imagem é a foto original.
import { keyed } from './effects-make.js';

export const MIXES = [
  ['Normal', 'Normal'],
  ['Escurecer', 'Darken'], ['Multiplicar', 'Multiply'], ['Queimar', 'Color burn'], ['Queimar reto', 'Linear burn'],
  ['Clarear', 'Lighten'], ['Tela', 'Screen'], ['Estourar', 'Color dodge'], ['Somar', 'Add'],
  ['Sobrepor', 'Overlay'], ['Luz suave', 'Soft light'], ['Luz forte', 'Hard light'], ['Luz viva', 'Vivid light'], ['Luz reta', 'Linear light'], ['Ponto de luz', 'Pin light'], ['Tudo ou nada', 'Hard mix'],
  ['Diferença', 'Difference'], ['Exclusão', 'Exclusion'], ['Subtrair', 'Subtract'], ['Dividir', 'Divide'],
  ['Matiz', 'Hue'], ['Saturação', 'Saturation'], ['Cor', 'Color'], ['Luz', 'Luminosity'],
];
export const SUMS = [
  ['Multiplicar', 'Multiply'], ['Somar', 'Add'], ['Subtrair', 'Subtract'], ['Dividir', 'Divide'], ['Média', 'Average'],
  ['O menor', 'Minimum'], ['O maior', 'Maximum'], ['Diferença', 'Difference'], ['Potência', 'Power'],
  ['Maior que', 'Greater than'], ['Menor que', 'Less than'], ['Perto de', 'Close to'],
  ['Resto', 'Modulo'], ['Vai e volta', 'Ping-pong'], ['Degraus', 'Snap'], ['Seno', 'Sine'], ['Cosseno', 'Cosine'],
  ['Raiz', 'Square root'], ['Longe do meio', 'Absolute'], ['Inverter', 'Invert'],
];
const FROM = [
  ['Vermelho', 'Red'], ['Verde', 'Green'], ['Azul', 'Blue'], ['Luz', 'Light'], ['Matiz', 'Hue'], ['Saturação', 'Saturation'],
];
const PARTS = [...FROM, ...FROM.map(([a, b]) => [`${a} da segunda`, `${b} of the second`]), ['Preto', 'Black'], ['Branco', 'White']];
const TONES = Array.from({ length: 8 }, (_, i) => [`Cor ${i + 1}`, `Color ${i + 1}`]);

const COLOR = `
  vec3 nFit(vec3 c){ float l=lum(c),n=min(c.r,min(c.g,c.b)),x=max(c.r,max(c.g,c.b)); if(n<0.) c=l+(c-l)*l/max(1e-4,l-n); if(x>1.) c=l+(c-l)*(1.-l)/max(1e-4,x-l); return c; }
  vec3 nLum(vec3 c,float l){ return nFit(c+(l-lum(c))); }
  float nSat(vec3 c){ return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); }
  vec3 nPut(vec3 c,float s){ float n=min(c.r,min(c.g,c.b)); return (c-n)/max(1e-4,nSat(c))*s; }`;
const TONE = 'vec3 tone(float k){ return uRamp[int(mod(k+.5,float(max(1,uRn))))]; }';

export const MIX = ({ r, n, s, b, d }) =>
  [
    {
      id: 'blend', n: ['Misturar', 'Mix'], g: 'node', second: true, needs: true,
      p: [
        s('how', 'Como mistura', 'Blend mode', MIXES, 0),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 50, '%', 30, 100),
        b('swap', 'Trocar as duas', 'Swap the two'),
        r('gain', 'Força da segunda', 'Second image strength', 0, 400, 1, 100, '%', 80, 160),
        b('gray', 'Só a luz da segunda', 'Only the light of the second'),
        r('zoom', 'Zoom da segunda', 'Second image zoom', 10, 1600, 1, 100, '%', 80, 180),
        r('bx', 'Segunda pro lado', 'Second image sideways', -100, 100, 1, 0, '%', -15, 15),
        r('by', 'Segunda pra cima', 'Second image upwards', -100, 100, 1, 0, '%', -15, 15),
        r('turn', 'Girar a segunda', 'Turn the second image', -180, 180, 1, 0, '°', -20, 20),
      ],
      glsl: `${COLOR}
        vec3 by(vec3 g,vec3 c,int k){
          if(k==1) return min(g,c); if(k==2) return g*c; if(k==3) return 1.-min(vec3(1.),(1.-g)/max(vec3(.004),c)); if(k==4) return max(vec3(0.),g+c-1.);
          if(k==5) return max(g,c); if(k==6) return 1.-(1.-g)*(1.-c); if(k==7) return min(vec3(1.),g/max(vec3(.004),1.-c)); if(k==8) return min(vec3(1.),g+c);
          if(k==9) return mix(2.*g*c,1.-2.*(1.-g)*(1.-c),step(.5,g)); if(k==10) return mix(2.*g*c+g*g*(1.-2.*c),sqrt(max(g,0.))*(2.*c-1.)+2.*g*(1.-c),step(.5,c));
          if(k==11) return mix(2.*g*c,1.-2.*(1.-g)*(1.-c),step(.5,c)); if(k==12) return mix(1.-min(vec3(1.),(1.-g)/max(vec3(.004),2.*c)),min(vec3(1.),g/max(vec3(.004),2.-2.*c)),step(.5,c));
          if(k==13) return clamp(g+2.*c-1.,0.,1.); if(k==14) return mix(min(g,2.*c),max(g,2.*c-1.),step(.5,c)); if(k==15) return step(1.,g+c);
          if(k==16) return abs(g-c); if(k==17) return g+c-2.*g*c; if(k==18) return max(vec3(0.),g-c); if(k==19) return min(vec3(1.),g/max(vec3(.004),c));
          if(k==20) return nLum(nPut(c,nSat(g)),lum(g)); if(k==21) return nLum(nPut(g,nSat(c)),lum(g)); if(k==22) return nLum(c,lum(g)); if(k==23) return nLum(g,lum(c)); return c; }
        vec4 fx(vec2 uv){ vec3 A=S(uv).rgb; vec2 q=rot(radians($turn))*((uv-.5)*uRes-vec2($bx,$by)*.01*uRes)/max(.05,$zoom*.01)/uRes+.5;
          vec3 B=clamp(textureLod(uJ,q,0.).rgb*$gain*.01,0.,1.); if($gray>.5) B=vec3(lum(B)); if($swap>.5){ vec3 t=A; A=B; B=t; }
          return vec4(mix(A,clamp(by(A,B,int($how+.5)),0.,1.),$mix*.01),1.); }`,
    },
    {
      id: 'math', n: ['Conta', 'Math'], g: 'node', second: true,
      p: [
        s('how', 'Conta', 'Operation', SUMS, 0),
        r('val', 'Valor, ou força da segunda', 'Value, or second image strength', -400, 400, 1, 100, '%', 40, 160),
        r('soft', 'Passagem macia', 'Soft passage', 0, 100, 1, 0, '%', 0, 40),
        b('gray', 'Só a luz', 'Only the light'),
        b('swap', 'Trocar as duas', 'Swap the two'),
        r('mul', 'Multiplica o resultado', 'Multiplies the result', 0, 1000, 1, 100, '%', 60, 200),
        r('add', 'Soma no resultado', 'Adds to the result', -100, 100, 1, 0, '%', -20, 20),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 60, 100),
      ],
      show: { soft: (v) => [5, 6, 9, 10, 11, 14].includes(v.how), swap: (v) => v.how < 17 },
      glsl: `
        vec3 calc(vec3 a,vec3 b,int k,float so){
          if(k==0) return a*b; if(k==1) return a+b; if(k==2) return a-b; if(k==3) return a/max(abs(b),vec3(.004))*mix(vec3(-1.),vec3(1.),step(0.,b)); if(k==4) return (a+b)*.5;
          if(k==5||k==6){ float e=k==5?1.:-1.; vec3 h=max(vec3(so*.5)-abs(a-b),0.); return (k==5?min(a,b):max(a,b))-e*h*h/max(.002,so*2.); }
          if(k==7) return abs(a-b); if(k==8) return pow(max(a,vec3(0.)),max(b*2.,vec3(0.)));
          if(k==9) return smoothstep(b*.5-so*.5-.001,b*.5+so*.5+.001,a); if(k==10) return 1.-smoothstep(b*.5-so*.5-.001,b*.5+so*.5+.001,a); if(k==11) return 1.-smoothstep(vec3(.04),vec3(.05+so*.5),abs(a-b*.5));
          vec3 z=max(abs(b)*.25,vec3(.004)); if(k==12) return mod(a,z)/z; if(k==13) return 1.-abs(mod(a/z,2.)-1.);
          if(k==14){ vec3 q=a/z,f=fract(q); return (floor(q)+smoothstep(vec3(.5-so*.5-.001),vec3(.5+so*.5+.001),f))*z; }
          if(k==15) return .5+.5*sin(a*b*25.13274); if(k==16) return .5+.5*cos(a*b*25.13274);
          if(k==17) return sqrt(max(a,vec3(0.))); if(k==18) return abs(a*2.-1.); return 1.-a; }
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb, A=o, B=(uJOn==1?textureLod(uJ,uv,0.).rgb:vec3(1.)); if($gray>.5){ A=vec3(lum(A)); B=vec3(lum(B)); }
          B*=$val*.01; if($swap>.5){ vec3 t=A; A=B; B=t; }
          vec3 c=calc(A,B,int($how+.5),$soft*.01)*$mul*.01+$add*.01; return vec4(mix(o,clamp(c,0.,1.),$mix*.01),1.); }`,
    },
    {
      id: 'ramp', n: ['Rampa de cores', 'Color ramp'], g: 'node', ramp: 'order', stops: true,
      p: [
        n('n', 'Cores', 'Colors', 2, 6, 1, 4, 3, 6),
        s('how', 'Passagem', 'Passage', [['Macia', 'Smooth'], ['Reta', 'Linear'], ['Seca', 'Hard']], 0),
        ...[0, 33, 66, 100, 100, 100].flatMap((at, i) => [r('p' + (i + 1), `Lugar da cor ${i + 1}`, `Color ${i + 1} position`, 0, 100, 1, at, '%', Math.max(0, at - 12), Math.min(100, at + 12)), s('c' + (i + 1), `Cor ${i + 1}`, `Color ${i + 1}`, TONES, i)]),
        r('rep', 'Repetir', 'Repeat', 100, 4000, 1, 100, '%', 100, 300),
        r('slide', 'Deslizar', 'Slide', -100, 100, 1, 0, '%', -20, 20),
        b('flip', 'Inverter', 'Flip'),
        n('run', 'Voltas em movimento', 'Laps in motion', 0, 8, 1, 0, 0, 2),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      show: Object.fromEntries([3, 4, 5, 6].flatMap((i) => [['p' + i, (v) => v.n >= i], ['c' + i, (v) => v.n >= i]])),
      glsl: `${TONE}
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb; float x=lum(o); if($flip>.5) x=1.-x; x=x*$rep*.01+$slide*.01+(uMv>0.?floor($run+.5)*uPh/6.2831853:0.);
          if($rep>100.5||$slide!=0.||$run>.5) x=(x>=0.&&x<=1.&&$rep<=100.5&&$run<.5)?x:1.-abs(mod(x,2.)-1.);
          float P[6]; P[0]=$p1; P[1]=$p2; P[2]=$p3; P[3]=$p4; P[4]=$p5; P[5]=$p6; float C[6]; C[0]=$c1; C[1]=$c2; C[2]=$c3; C[3]=$c4; C[4]=$c5; C[5]=$c6;
          int N=int($n+.5), H=int($how+.5); vec3 c=tone(C[0]); float at=P[0]*.01;
          for(int i=1;i<6;i++){ if(i>=N) break; float to=max(at,P[i]*.01), k=to-at<.0005?step(to,x):clamp((x-at)/(to-at),0.,1.);
            if(H==0) k=k*k*(3.-2.*k); else if(H==2) k=step(to,x+.0005); c=mix(c,tone(C[i]),k); at=to; }
          return vec4(mix(o,c,$mix*.01),1.); }`,
    },
    {
      id: 'mask', n: ['Máscara', 'Mask'], g: 'node', icons: true, ramp: 'order',
      p: [
        s('kind', 'Separa por', 'Splits by', [['Luz', 'Light'], ['Uma cor', 'One color'], ['Cor viva', 'Vivid color'], ['Contorno', 'Outline'], ['Círculo', 'Circle'], ['Retângulo', 'Rectangle'], ['Faixa', 'Band'], ['Degradê', 'Gradient'], ['Forma do Kata', 'Kata shape']], 0),
        r('from', 'A partir de', 'From', 0, 100, 1, 50, '%', 20, 70),
        r('to', 'Até', 'Up to', 0, 100, 1, 100, '%', 80, 100),
        s('tone', 'Qual cor', 'Which color', TONES, 2),
        r('near', 'Quanto parecida', 'How close', 0, 200, 1, 40, '%', 20, 70),
        n('icon', 'Qual forma', 'Which shape', 1, 16, 1, 1),
        r('size', 'Tamanho', 'Size', 1, 1000, 1, 60, '%', 30, 100),
        r('flat', 'Achatado', 'Flattened', -100, 100, 1, 0, '%', -40, 40),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('x', 'Lado', 'Side', -100, 100, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -100, 100, 1, 0, '%', -20, 20),
        r('soft', 'Borda macia', 'Soft edge', 0, 100, 1, 4, '%', 0, 30),
        r('blur', 'Junta pedacinhos', 'Joins small bits', 0, 100, 1, 0, '%', 0, 20),
        b('inv', 'Inverter', 'Invert'),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      mip: true,
      show: {
        from: (v) => [0, 2, 3].includes(v.kind), to: (v) => v.kind === 0, tone: (v) => v.kind === 1, near: (v) => v.kind === 1, order: (v) => v.kind === 1, icon: (v) => v.kind === 8,
        size: (v) => v.kind > 3, flat: (v) => [4, 5, 8].includes(v.kind), angle: (v) => v.kind > 3, x: (v) => v.kind > 3, y: (v) => v.kind > 3, blur: (v) => v.kind < 4, soft: (v) => v.kind !== 7,
      },
      glsl: `${TONE}
        vec4 fx(vec2 uv){ int K=int($kind+.5); float so=max(.001,$soft*.005), m, l=$blur*.07; vec3 c=SL(uv,l).rgb;
          vec2 p=rot(radians($angle))*((uv-.5)*uRes/min(uRes.x,uRes.y)-vec2($x,-$y)*.01); vec2 q=p*vec2(1.+max(0.,-$flat)*.04,1.+max(0.,$flat)*.04)/max(.005,$size*.005);
          if(K==0){ float v=lum(c), a=$from*.01, b=$to*.01; m=(a<=0.?1.:smoothstep(a-so,a+so,v))*(b>=1.?1.:1.-smoothstep(b-so,b+so,v)); }
          else if(K==1) m=1.-smoothstep($near*.01-so,$near*.01+so,distance(c,tone($tone)));
          else if(K==2){ float v=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); m=smoothstep($from*.01-so,$from*.01+so,v); }
          else if(K==3){ vec2 e=vec2(max(1.,uU*1.5))/uRes*(1.+l); float gx=lum(SL(uv+vec2(e.x,0.),l).rgb)-lum(SL(uv-vec2(e.x,0.),l).rgb), gy=lum(SL(uv+vec2(0.,e.y),l).rgb)-lum(SL(uv-vec2(0.,e.y),l).rgb); m=smoothstep($from*.006-so,$from*.006+so,length(vec2(gx,gy))); }
          else if(K==4) m=1.-smoothstep(1.-so*2.,1.+so*2.,length(q));
          else if(K==5) m=1.-smoothstep(1.-so*2.,1.+so*2.,max(abs(q.x),abs(q.y)));
          else if(K==6) m=1.-smoothstep(1.-so*2.,1.+so*2.,abs(q.x));
          else if(K==7) m=clamp(.5+q.x*.5,0.,1.);
          else { int L=int($icon-.5)%max(1,uIn); vec2 g=q*.5+.5; m=(g.x>0.&&g.y>0.&&g.x<1.&&g.y<1.&&icon(g,L)<uCov[L])?1.:0.; }
          if($inv>.5) m=1.-m; return vec4(vec3(m),1.); }`,
    },
    {
      id: 'range', n: ['Ajustar faixa', 'Map range'], g: 'node',
      p: [
        r('a', 'Preto vem de', 'Black comes from', 0, 100, 1, 0, '%', 0, 30),
        r('b', 'Branco vem de', 'White comes from', 0, 100, 1, 100, '%', 70, 100),
        r('mid', 'Meio', 'Middle', -100, 100, 1, 0, '%', -40, 40),
        r('c', 'Preto vira', 'Black becomes', 0, 100, 1, 0, '%', 0, 20),
        r('d', 'Branco vira', 'White becomes', 0, 100, 1, 100, '%', 80, 100),
        n('steps', 'Degraus', 'Steps', 0, 32, 1, 0, 0, 8),
        b('gray', 'Só a luz', 'Only the light'),
        b('inv', 'Inverter', 'Invert'),
        r('blur', 'Desfocar', 'Blur', 0, 100, 1, 0, '%', 0, 20),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      mip: true,
      glsl: `
        vec4 fx(vec2 uv){ vec3 o=S(uv).rgb, x=o; if($blur>0.){ x=vec3(0.); float R=$blur*.0016; for(int i=0;i<24;i++){ float f=float(i)+.5,g=f*2.39996; x+=SL(uv+vec2(cos(g),sin(g))*sqrt(f/24.)*R*max(uRes.x,uRes.y)/uRes,$blur*.055).rgb; } x/=24.; }
          if($gray>.5) x=vec3(lum(x)); float a=$a*.01, w=$b*.01-a; if(abs(w)<.001) w=.001; x=clamp((x-a)/w,0.,1.); x=pow(x,vec3(exp2(-$mid*.03)));
          if($steps>1.5){ float N=floor($steps+.5); x=min(floor(x*N),vec3(N-1.))/(N-1.); } if($inv>.5) x=1.-x; x=mix(vec3($c),vec3($d),x)*.01; return vec4(mix(o,x,$mix*.01),1.); }`,
    },
    {
      id: 'canais', n: ['Canais', 'Channels'], g: 'node', second: true,
      p: [
        s('r', 'O vermelho recebe', 'Red receives', PARTS, 0), s('g', 'O verde recebe', 'Green receives', PARTS, 1), s('b', 'O azul recebe', 'Blue receives', PARTS, 2),
        r('kr', 'Quanto vermelho', 'How much red', -200, 400, 1, 100, '%', 60, 140), r('kg', 'Quanto verde', 'How much green', -200, 400, 1, 100, '%', 60, 140), r('kb', 'Quanto azul', 'How much blue', -200, 400, 1, 100, '%', 60, 140),
        b('hsv', 'Ler como matiz, saturação e luz', 'Read as hue, saturation and light'),
        r('mix', 'Quanto', 'Factor', 0, 100, 1, 100, '%', 70, 100),
      ],
      glsl: `
        vec3 toHsv(vec3 c){ float x=max(c.r,max(c.g,c.b)), d=x-min(c.r,min(c.g,c.b)), h=0.; if(d>1e-4){ if(x==c.r) h=(c.g-c.b)/d; else if(x==c.g) h=2.+(c.b-c.r)/d; else h=4.+(c.r-c.g)/d; } return vec3(fract(h/6.+1.),x>0.?d/x:0.,x); }
        vec3 toRgb(vec3 c){ return c.z*mix(vec3(1.),clamp(abs(mod(c.x*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.),c.y); }
        float part(vec3 a,vec3 b,int k){ if(k>11) return k==12?0.:1.; if(k>5){ a=b; k-=6; } if(k<3) return k==0?a.r:k==1?a.g:a.b; if(k==3) return lum(a); vec3 h=toHsv(a); return k==4?h.x:h.y; }
        vec4 fx(vec2 uv){ vec3 A=S(uv).rgb, B=uJOn==1?textureLod(uJ,uv,0.).rgb:A; vec3 c=clamp(vec3(part(A,B,int($r+.5))*$kr,part(A,B,int($g+.5))*$kg,part(A,B,int($b+.5))*$kb)*.01,0.,1.);
          if($hsv>.5) c=toRgb(c); return vec4(mix(A,c,$mix*.01),1.); }`,
    },
    {
      id: 'place', n: ['Mover e repetir', 'Move and repeat'], g: 'node', mip: true,
      p: [
        r('x', 'Lado', 'Side', -200, 200, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -200, 200, 1, 0, '%', -20, 20),
        r('zoom', 'Tamanho', 'Size', 2, 1600, 1, 100, '%', 30, 160),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('sx', 'Largura', 'Width', 5, 800, 1, 100, '%', 60, 160),
        r('sy', 'Comprimento', 'Length', 5, 800, 1, 100, '%', 60, 160),
        r('skew', 'Entortar', 'Skew', -200, 200, 1, 0, '%', -30, 30),
        s('out', 'Fora da imagem', 'Outside the image', [['Espelha', 'Mirrors'], ['Repete', 'Repeats'], ['Estica a borda', 'Stretches the edge'], ['Preto', 'Black'], ['Fica a de antes', 'Keeps the original']], 0),
        b('fx', 'Virar de lado', 'Flip sideways'),
        b('fy', 'Virar de ponta-cabeça', 'Flip upside down'),
        n('spin', 'Voltas em movimento', 'Laps in motion', -8, 8, 1, 0, 0, 1),
      ],
      glsl: `
        vec4 fx(vec2 uv){ vec2 p=(uv-.5)*uRes-vec2($x,-$y)*.01*uRes; p=rot(radians($angle)+(uMv>0.?floor($spin+.5)*uPh:0.))*p; p.x+=p.y*$skew*.01;
          vec2 q=p/(max(.02,$zoom*.01)*max(vec2(.05),vec2($sx,$sy)*.01))/uRes; if($fx>.5) q.x=-q.x; if($fy>.5) q.y=-q.y; q+=.5; int O=int($out+.5);
          bool away=q.x<0.||q.y<0.||q.x>1.||q.y>1.; if(away&&O==3) return vec4(0.,0.,0.,1.); if(away&&O==4) return S(uv);
          if(O==1) q=fract(q); else if(O==2) q=clamp(q,.5/uRes,1.-.5/uRes);
          float k=max(0.,log2(100./max(2.,$zoom*min($sx,$sy)*.01))-.5); return SL(q,k); }`,
    },
    {
      id: 'value', n: ['Valor ou cor', 'Value or color'], g: 'node', born: true, ramp: 'order',
      p: [
        s('kind', 'O que é', 'What it is', [['Cinza', 'Gray'], ['Cor do tema', 'Theme color']], 0),
        r('v', 'Valor', 'Value', 0, 100, 1, 50, '%', 20, 80),
        s('c', 'Qual cor', 'Which color', TONES, 2),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      show: { v: (v) => v.kind === 0, c: (v) => v.kind === 1, order: (v) => v.kind === 1 },
      glsl: `${TONE} vec4 fx(vec2 uv){ return vec4($kind>.5?tone($c):vec3($v*.01),1.); }`,
    },
    {
      id: 'photo', n: ['Outra foto', 'Another photo'], g: 'node', born: true, pic: true, mip: true,
      p: [
        s('fit', 'Encaixe', 'Fit', [['Cobre tudo', 'Covers all'], ['Cabe inteira', 'Fits whole']], 0),
        r('zoom', 'Tamanho', 'Size', 5, 1600, 1, 100, '%', 80, 180),
        r('x', 'Lado', 'Side', -200, 200, 1, 0, '%', -20, 20),
        r('y', 'Altura', 'Height', -200, 200, 1, 0, '%', -20, 20),
        r('angle', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -30, 30),
        s('out', 'Fora da foto', 'Outside the photo', [['Preto', 'Black'], ['Espelha', 'Mirrors'], ['Repete', 'Repeats']], 0),
        b('fx', 'Virar de lado', 'Flip sideways'),
      ],
      glsl: `uniform sampler2D uL; uniform int uLutOn;
        vec4 fx(vec2 uv){ if(uLutOn==0) return S(uv); vec2 z=vec2(textureSize(uL,0)); float k=$fit<.5?max(uRes.x/z.x,uRes.y/z.y):min(uRes.x/z.x,uRes.y/z.y);
          vec2 p=rot(radians($angle))*((uv-.5)*uRes-vec2($x,-$y)*.01*uRes)/(k*max(.02,$zoom*.01))/z; if($fx>.5) p.x=-p.x; p+=.5; int O=int($out+.5);
          if(O==0&&(p.x<0.||p.y<0.||p.x>1.||p.y>1.)) return vec4(0.,0.,0.,1.); if(O==1) p=1.-abs(mod(p,2.)-1.); else if(O==2) p=fract(p);
          return vec4(textureLod(uL,clamp(p,.5/z,1.-.5/z),0.).rgb,1.); }`,
    },
  ].map((e) => ({ ...e, glsl: keyed(e) }));
/** Os que não levam o Acabamento: são conta, não aparência. */
export const MIX_IDS = ['blend', 'math', 'ramp', 'mask', 'range', 'canais', 'place', 'value', 'photo'];
