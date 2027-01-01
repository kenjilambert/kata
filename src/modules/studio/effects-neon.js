// Foto lida como som, e as falhas de máquina: implante, rastro e memória.
import { HIST_GLSL } from './grain.js';
import { keyed } from './effects-make.js';

export const NEON = ({ r, n, s, b, d }) =>
  [
    {
      id: 'rawsound', n: ['Databending com som', 'Sound databending'],
      p: [
        r('echo', 'Eco', 'Echo', 0, 100, 1, 34, '%', 0, 80), r('late', 'Atraso do eco', 'Echo delay', 0, 400, 1, 60, '%', 10, 200), n('reps', 'Repetições', 'Repeats', 1, 8, 1, 3, 1, 6),
        r('skip', 'Pedaços pulados', 'Skipped chunks', 0, 100, 1, 30, '%', 10, 70), r('slip', 'Bytes trocados', 'Swapped bytes', 0, 100, 1, 14, '%', 0, 70), r('loud', 'Clipping', 'Clipping', 0, 400, 1, 0, '%', 0, 160),
        r('bits', 'Bitcrush', 'Bitcrush', 0, 100, 1, 0, '%', 0, 60), r('wah', 'Vai e vem', 'Wobble', 0, 300, 1, 20, '%', 0, 120), r('back', 'Reverse', 'Reverse', 0, 100, 1, 10, '%', 0, 40), r('grain', 'Tamanho do pedaço', 'Chunk size', 1, 400, 1, 100, '%', 40, 220), r('hold', 'Segura as cores da foto', 'Holds the photo colors', 0, 100, 1, 55, '%', 35, 90), r('drop', 'Chiado', 'Hiss', 0, 400, 1, 0, '%', 0, 60), r('down', 'Desce a fita', 'Slides the tape down', 0, 300, 1, 0, '%', 0, 60), d(),
      ],
      show: { late: (v) => v.echo > 0, reps: (v) => v.echo > 0 },
      // a imagem vira uma fita só, linha depois de linha: mexer na fita anda pela linha e desce
      glsl: `vec3 tape(float x,float y){ float k=floor(x); x-=k; y-=k*2.*uU/uRes.y; return texture(uT,vec2(x,1.-abs(mod(y,2.)-1.))).rgb; }
        vec4 fx(vec2 uv){ float sd=$seed*3.1, line=max(1.,2.*uU), y=floor((1.-uv.y)*uRes.y/line), g=$grain*.01; vec2 P=vec2(uv.x,uv.y);
          float run=y+uv.x, slot=floor(run/(17.*g)+noise(vec2(y*.06/g,sd))*1.6), h=hash(vec2(slot,sd)), t=uMv>0.?floor(uPh/6.2831853*8.):0.; h=fract(h+hash(vec2(slot,t+sd))*step(.5,h)*min(1.,uMv)); float x=uv.x;
          float bend=0.; if(h<$skip*.01) bend+=(hash(vec2(slot,sd+3.))-.5)*1.3; bend+=sin(y*line/uRes.y*46./g+uPh+sin(y*line/uRes.y*9.)*2.)*$wah*.0009*(.4+noise(vec2(y*.03/g,sd+8.)));
          if(hash(vec2(slot,sd+11.))<$back*.01) x=1.-x; x+=bend; float yy=uv.y;
          // três bytes por ponto: um byte a menos e as cores trocam de lugar
          if($down>0.) yy=1.-abs(mod(yy+(hash(vec2(slot,sd+41.))-.5)*$down*.004,2.)-1.); vec3 c=tape(x,yy), c0=c; float q=hash(vec2(slot,sd+21.)); if(q<$slip*.01){ float o=.33/uRes.x*8.; int k=int(hash(vec2(slot,sd+5.))*3.); c=k==0?vec3(c.g,c.b,tape(x+o,yy).r):k==1?vec3(c.b,tape(x+o,yy).r,tape(x+o,yy).g):vec3(c.r,tape(x+.25,yy).g,tape(x-.25,yy).b); }
          if($echo>0.){ float a=1.; vec3 e=c; for(int i=1;i<=8;i++){ if(float(i)>$reps) break; a*=$echo*.0085; e+=(tape(x-float(i)*$late*.0031*(1.+.3*h),yy)-.45)*a; } c=e; }
          float v=$loud*.01; if(v>0.){ vec3 w=(c-.5)*(1.+v*1.4)+.5; c=mix(w,1.-abs(mod(w,2.)-1.),step(.25,noise(vec2(y*.05/g,sd+31.)))); }
          if($bits>0.){ float N=exp2(mix(6.,1.,$bits*.01)); c=floor(c*N+.5)/N; } c=mix(c,lum(c)+c0-lum(c0),$hold*.01); if($drop>0.) c+=(hash(vec2(floor(uv.x*uRes.x/line),y)+t)-.5)*$drop*.008; return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      // cada fatia guarda um pedaço do claro ao escuro; juntas no lugar, a foto volta inteira
      id: 'lightcut', n: ['Fatias de luz', 'Light slices'], mip: true,
      p: [
        n('count', 'Fatias', 'Slices', 2, 32, 1, 16, 5, 28), r('amt', 'Distância', 'Distance', 0, 1000, 1, 160, '%', 50, 320), r('angle', 'Direção', 'Direction', -180, 180, 1, -16, '°', -60, 60), r('spin', 'Giro por fatia', 'Turn per slice', -300, 300, 1, 0, '%', -40, 40), r('zoom', 'Tamanho por fatia', 'Scale per slice', -300, 300, 1, 0, '%', -50, 50),
        r('bend', 'Curva do caminho', 'Path curve', -200, 200, 1, 0, '%', -80, 80), s('mode', 'Cor', 'Color', [['Da foto', 'From the photo'], ['Luz separada', 'Split light'], ['Do tema', 'From the theme']], 0), r('blur', 'Blur nas pontas', 'Blur at the ends', 0, 300, 1, 0, '%', 0, 80), r('loose', 'Fora de ordem', 'Out of order', 0, 100, 1, 0, '%', 0, 50), r('gain', 'Luz', 'Light', 20, 400, 1, 100, '%', 90, 150), d(),
      ], ramp: 'order', show: { seed: (v) => v.loose > 0 },
      glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float N=$count, sd=$seed*3.1, a=radians($angle), A=$amt*.0013*(1.+.4*uMv*sin(uPh)); vec2 dr=vec2(cos(a),sin(a)), nn=vec2(-dr.y,dr.x); vec3 z=vec3(0.); int R=max(2,uRn);
        for(int i=0;i<32;i++){ float k=float(i); if(k>=N) break; float t=k/(N-1.)-.5; t=mix(t,hash(vec2(k,sd))-.5,$loose*.01); vec2 e=rot(t*$spin*.006)*(p+dr*t*A+nn*(t*t-.08)*A*$bend*.02)*(1.+t*$zoom*.005);
          vec3 c=SL(iQ(e),log2(1.+abs(t)*$blur*.16*uU)).rgb; vec3 v=clamp(c*N-k,0.,1.); float x=k/(N-1.);
          if($mode==1.) v*=clamp(1.5-abs(4.*x-vec3(3.,2.,1.)),0.,1.)*2.67; else if($mode==2.) v=vec3(clamp(lum(c)*N-k,0.,1.))*mix(uRamp[int(x*float(R-1))],uRamp[min(R-1,int(x*float(R-1))+1)],fract(x*float(R-1)))*1.5;
          z+=v; }
        return vec4(clamp(z/N*$gain*.01,0.,1.),1.); }`,
    },
    {
      id: 'implant', n: ['Falha no implante', 'Implant failure'], icons: true, ramp: 'order', points: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 300, 1, 100, '%', 60, 180), r('size', 'Tamanho dos blocos', 'Block size', 20, 400, 1, 100, '%', 50, 180), r('split', 'RGB split', 'RGB split', 0, 300, 1, 100, '%', 40, 180),
        r('tear', 'Linhas cortadas', 'Torn lines', 0, 100, 1, 45, '%', 15, 80), r('bars', 'Placas de cor', 'Color plates', 0, 100, 1, 30, '%', 0, 60), r('sign', 'Sinais do Kata', 'Kata signs', 0, 100, 1, 35, '%', 0, 70),
        r('scan', 'Scanlines', 'Scanlines', 0, 100, 1, 35, '%', 0, 60), r('calm', 'Tempo sem falha', 'Calm time', 0, 100, 1, 35, '%', 10, 60), n('beat', 'Falhas por volta', 'Glitches per loop', 1, 12, 1, 4, 2, 8), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      glsl: `vec4 T(vec2 u){ return S(1.-abs(mod(u,2.)-1.)); }
        vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), A=$amt*.01, sd=$seed*5.7, ph=uMv>0.?fract(uPh/6.2831853):.1, st=floor(ph*$beat), in1=fract(ph*$beat), T0=st*13.+floor(in1*7.)*3.+sd; float on=uMv>0.?step($calm*.01,in1)*(.45+.55*hash(vec2(T0,1.))):1.; vec2 px=vec2(uv.x,1.-uv.y)*uRes/M, k=M/uRes; float z=$size*.01; vec2 u=uv; float near=0., plate=-1., sgn=-1.; vec2 sg=vec2(0.);
          // blocos de três tamanhos, largos e baixos, como pedaços de memória fora do lugar
          for(int i=0;i<3;i++){ float f=float(i); vec2 c=vec2(.34,.075)*z/exp2(f*.8); c.x*=1.+floor(hash(vec2(f,T0))*2.); vec2 q=px+vec2(hash(vec2(f,T0+2.)),hash(vec2(f,T0+3.)))*c, id=floor(q/c); float h=hash(id+T0*.37+f*31.); float gate=smoothstep(.5,.8,noise(vec2(id.y*c.y*4.+T0,f*3.))); if(h<(.03+.3*gate)*min(1.6,A)*on){ u.x+=(hash(id+T0+7.)-.5)*.34*A*k.x; u.y+=(hash(id+T0+9.)-.5)*.05*A*k.y*step(.6,hash(id+3.)); near=1.; float w=hash(id+T0+21.+f); if(w<$bars*.0042) plate=hash(id+T0+5.); else if(w>1.-$sign*.006){ sgn=hash(id+T0+15.); sg=fract(vec2(fract(q.x/c.x)*c.x/c.y,1.-fract(q.y/c.y))); } } }
          float ln=floor(px.y/.0035), lh=hash(vec2(ln,T0)), band=smoothstep(.55,.8,noise(vec2(px.y*9.,T0))); if(lh<$tear*.009*on*(.02+band)) u.x+=(hash(vec2(ln,T0+4.))-.5)*.22*A*k.x;
          float s=$split*.00007*(6.+64.*on*(near+band*.6))*k.x; vec4 a=T(u+vec2(s,0.)), m=T(u), e=T(u-vec2(s,0.)); vec3 c=vec3(a.r,m.g,e.b); int R=max(2,uRn);
          if(plate>=0.){ vec3 I=uRamp[1+int(plate*float(R-1))%(R-1)]; c=mix(I,I*(.35+lum(c)*1.3),step(.45,plate)); }
          if(sgn>=0.){ int L=int(sgn*float(max(1,uIn)))%max(1,uIn); vec3 I=uRamp[1+int(sgn*37.)%(R-1)]; c=icon(sg,L)<uCov[L]?I:c*.25; }
          c*=1.-$scan*.006*step(.5,fract(px.y/.0056)); c+=on*near*.05; return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'speed', n: ['Rastro de velocidade', 'Speed trail'], hist: true, ramp: 'order', mip: true,
      p: [n('reps', 'Quantos rastros', 'How many trails', 1, 11, 1, 8, 5, 11), r('shift', 'Distância', 'Distance', 0, 300, 1, 70, '%', 30, 150), r('ang', 'Pra que lado', 'Which way', 0, 360, 1, 180, '°'), s('ink', 'Cor do rastro', 'Trail color', [['Cores do tema', 'Theme colors'], ['Arco-íris', 'Rainbow'], ['Da foto', 'From the photo']], 0), r('amt', 'Força', 'Strength', 0, 100, 1, 90, '%', 60, 100), r('grow', 'Cresce a cada um', 'Grows each time', -50, 100, 1, 0, '%', -10, 25), r('spin', 'Gira a cada um', 'Turns each time', -180, 180, 1, 0, '°', -40, 40), r('fade', 'Fade no fim', 'Fade at the end', 0, 100, 1, 55, '%', 30, 90), r('soft', 'Blur', 'Blur', 0, 100, 1, 0, '%', 0, 50), r('sens', 'O que deixa rastro', 'What leaves a trail', 0, 100, 1, 50, '%', 35, 70), r('thin', 'Só o contorno', 'Outline only', 0, 100, 1, 0, '%', 0, 60), r('keep', 'Segura o assunto', 'Keeps the subject', 0, 100, 1, 60, '%', 30, 90), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
      show: { order: (v) => v.ink === 0 },
      glsl: `${HIST_GLSL} vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
        vec3 past(vec2 u,float k){ return uHistOn==1?hist(u,k):SL(u,1.5).rgb; }
        vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), a=radians($ang), N=$reps; vec2 v=vec2(cos(a),sin(a))*$shift*.0011*M/uRes; vec3 now=S(uv).rgb, c=now; 
          for(int i=11;i>=1;i--){ float f=float(i); if(f>N) continue; vec2 u=uv-v*f; if($grow!=0.||$spin!=0.){ vec2 o=(u-uC)*uRes; u=uC+rot(radians($spin)*f/11.)*o/max(.1,1.+$grow*.004*f)/uRes; } if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; vec3 g=$soft>0.?mix(past(u,f),SL(u,1.+$soft*.05).rgb,min(1.,$soft*.02)):past(u,f); float l=lum(g); vec2 e=3.*uU/uRes; float ed=clamp((abs(lum(past(u+vec2(e.x,0.),f))-l)+abs(lum(past(u+vec2(0.,e.y),f))-l))*7.,0.,1.);
            // o que se destaca do fundo deixa rastro: diferença pro quadro de agora e pra média
            float df=distance(g,SL(u,6.).rgb), w=smoothstep(.24-$sens*.0024,.76-$sens*.0076,df+.6*distance(g,past(u,0.))); w=mix(w,ed,$thin*.01); vec2 rim=min(u,1.-u); w*=smoothstep(0.,.09,min(rim.x,rim.y)); int R=max(2,uRn); float t=(f-1.)/max(1.,N-1.); vec3 I=$ink<.5?uRamp[1+(i-1)%(R-1)]:$ink<1.5?hue(t*.83):g*1.15; vec3 q=$ink>1.5?I:I*(.35+.95*smoothstep(.05,.85,l)); c=mix(c,q,w*$amt*.01*(1.-$fade*.01*t)); }
          float me=smoothstep(.1,.4,distance(now,SL(uv,6.).rgb)); return vec4(clamp(mix(c,now,me*$keep*.01),0.,1.),1.); }`,
    },
    {
      id: 'memory', n: ['Memória escaneada', 'Scanned memory'], mip: true, ramp: 'order',
      p: [r('dot', 'Tamanho do ponto', 'Dot size', 2, 40, 1, 6, 'px', 4, 12), r('lift', 'Relevo', 'Relief', 0, 300, 1, 110, '%', 50, 200), r('fill', 'Ponto cheio', 'Dot fill', 5, 100, 1, 62, '%', 40, 85), r('wave', 'Balança', 'Sways', 0, 200, 1, 0, '%', 0, 80), r('tall', 'Ponto comprido', 'Tall dot', 0, 300, 1, 0, '%', 0, 80), r('lite', 'Brilho', 'Brightness', 20, 300, 1, 100, '%', 80, 160), r('lost', 'Pontos perdidos', 'Missing dots', 0, 100, 1, 30, '%', 5, 60), r('sweep', 'Faixa que escaneia', 'Scanning band', 0, 100, 1, 45, '%', 20, 70), r('at', 'Onde ela está', 'Where it is', 0, 100, 1, 50, '%'), s('ink', 'Cor dos pontos', 'Dot color', [['Do tema', 'From the theme'], ['Da foto', 'From the photo']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), n('laps', 'Voltas da faixa', 'Band loops', 1, 6, 1, 1), d()],
      show: { at: (v) => v.sweep > 0, laps: (v) => v.sweep > 0 },
      glsl: `vec4 fx(vec2 uv){ float D=max(2.,$dot*uU), H=$lift*.0011*min(uRes.x,uRes.y), sd=$seed*2.9; vec2 P=uv*uRes; vec3 c=uBg; float pos=$at*.01; if(uMv>0.) pos=.5-.5*cos(uPh*$laps); float W=$sweep*.0032, dx=uv.x-pos, in1=smoothstep(W,W*.72,abs(dx))*step(.001,W);
          // cada ponto sobe pela luz: procura de baixo pra cima quem parou aqui
          float cx=floor(P.x/D), row=floor((P.y-H*1.05)/D), best=-1.; int N=int(min(64.,H*1.6/D+3.)); for(int i=0;i<64;i++){ if(i>=N) break; float ry=row+float(i); vec2 b=(vec2(cx,ry)+.5)*D/uRes; if(b.y<0.||b.y>1.) continue; vec3 g=SL(b,log2(D)).rgb; float l=lum(g), h=hash(vec2(cx,ry)+sd); float near=smoothstep(.3,0.,abs(b.x-pos)); if(h<$lost*.01*(1.1-l)*(1.-.6*near)) continue; float y=(ry+.5)*D+sin(b.x*14.+b.y*9.+uPh)*$wave*.05*uU+(l-.35)*H+(h-.5)*H*.22*$lost*.01; vec2 q=vec2(P.x-(cx+.5)*D,P.y-y); float r=D*.5*$fill*.01*(.55+.7*l); float a=clamp(r-length(vec2(q.x,q.y-clamp(q.y,-r*$tall*.02,0.)))+.5,0.,1.); if(a>0.){ int R=max(2,uRn); vec3 I=$ink<.5?uRamp[min(R-1,1+int(clamp(l*1.15,0.,.999)*float(R-1)))]*(.55+.6*l):g*1.25; c=mix(c,min(vec3(1.),I*$lite*.01),a); break; } }
          vec3 raw=S(uv).rgb; c=mix(c,raw,in1); float line=smoothstep(2.2*uU/uRes.x,.6*uU/uRes.x,abs(abs(dx)-W*.86))*step(.001,W); c=mix(c,uRamp[max(0,uRn-1)],line*.9); return vec4(clamp(c,0.,1.),1.); }`,
    },
  ].map((e) => ({ ...e, g: 'cross', glsl: keyed(e) }));
