// Laboratório: óptica, geometria e ilusão feitas com a foto e as cores do tema.
import { keyed } from './effects-make.js';

const MIR = 'vec4 MR(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); }';
// cor do tema numa posição de 0 a 1, com ou sem passagem
const RAMP = 'vec3 rampAt(float x){ int R=max(2,uRn); x=clamp(x,0.,1.)*float(R-1); int i=min(int(x),R-2); return mix(uRamp[i],uRamp[i+1],smoothstep(0.,1.,x-float(i))); }';

export const LAB = ({ r, n, s, b, d }) =>
  [
    {
      id: 'hole', g: 'bend', n: ['Buraco negro', 'Black hole'], ramp: 'order',
      p: [
        r('size', 'Tamanho', 'Size', 1, 200, 1, 34, '%', 18, 60), r('pull', 'Puxa a imagem', 'Pulls the image', 0, 600, 1, 130, '%', 70, 260), r('spin', 'Torce em volta', 'Twists around', -600, 600, 1, 60, '%', -160, 160),
        r('ring', 'Anel de luz', 'Ring of light', 0, 300, 1, 100, '%', 60, 180), r('wide', 'Largura do anel', 'Ring width', 10, 400, 1, 100, '%', 60, 190), r('flat', 'Anel de lado', 'Ring tilt', 0, 98, 1, 78, '%', 45, 90), r('ang', 'Inclinação', 'Angle', -180, 180, 1, -18, '°', -50, 50),
        r('streak', 'Riscos no anel', 'Streaks in the ring', 0, 200, 1, 80, '%', 30, 140), r('halo', 'Contorno brilhante', 'Bright rim', 0, 400, 1, 100, '%', 40, 200), r('side', 'Um lado mais claro', 'Brighter on one side', 0, 100, 1, 45, '%', 10, 80), r('dark', 'Escurece em volta', 'Darkens around', 0, 200, 1, 40, '%', 0, 90), r('split', 'RGB split', 'RGB split', 0, 400, 1, 20, '%', 0, 80),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), n('laps', 'Voltas do anel', 'Ring turns', 1, 6, 1, 1), d(),
      ],
      show: { wide: (v) => v.ring > 0, flat: (v) => v.ring > 0, ang: (v) => v.ring > 0, streak: (v) => v.ring > 0, side: (v) => v.ring > 0, laps: (v) => v.ring > 0 },
      glsl: `${MIR}${RAMP}
        vec4 fx(vec2 uv){ vec2 p=Q(uv); float R=$size*.0028, l=max(length(p),1e-4), sd=$seed*3.7; float E=R*R*$pull*.012;
          vec2 q=rot($spin*.01*R*R/(l*l+R*R*.35)*1.6)*p; q*=1.-E/(l*l); float k=$split*.0015*R/l; vec3 c=vec3(MR(iQ(q*(1.+k)),0.).r,MR(iQ(q),0.).g,MR(iQ(q*(1.-k)),0.).b);
          c*=1.-min(1.,$dark*.01*exp(-max(0.,l-R)*3.2/max(R,.02))); float px=1./max(uRes.x,uRes.y); float inside=smoothstep(R+px*1.5,R-px*1.5,l); c=mix(c,uRamp[0]*.25,inside);
          c+=rampAt(1.)*$halo*.01*exp(-abs(l-R*1.04)/(R*.05+px))*.9;
          if($ring>0.){ vec2 e=rot(radians(-$ang))*p; float F=max(.03,1.-$flat*.01), W=$wide*.01; for(int i=0;i<2;i++){ vec2 m=i==0?vec2(e.x,e.y/F):e*vec2(1.,1.)/1.0; float d=length(m)/R; float in0=i==0?1.35:1.08, out0=i==0?1.35+1.9*W:1.08+.34*W; float x=(d-in0)/(out0-in0); if(x<0.||x>1.) continue; if(i==0&&e.y>0.&&l<R) continue; if(i==1&&$flat<30.) continue;
              float a=atan(m.y,m.x+1e-6)-uPh*TURN*$laps; float g=noise(vec2(cos(a),sin(a))*2.2+vec2(x*17.+sd,sd))*.6+noise(vec2(cos(a*2.),sin(a*2.))*1.4+vec2(x*46.,sd+5.))*.4; float I=smoothstep(0.,.12,x)*pow(1.-x,1.3)*mix(1.,g*2.,$streak*.01)*(1.-$side*.0085*(.5+.5*sin(atan(e.y,e.x+1e-6)+2.6)))*$ring*.016*(i==0?1.:.7);
              vec3 T=rampAt(1.-x*.75); c=mix(c,T*(1.+.5*I),clamp(I*1.25,0.,1.)); } }
          return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'hyper', g: 'repeat', n: ['Disco infinito', 'Infinite disc'], mip: true, ramp: 'order',
      p: [
        s('form', 'Formato', 'Form', [['Disco', 'Disc'], ['Faixa', 'Band'], ['Por dentro e por fora', 'Inside and out']], 0), n('sides', 'Lados da peça', 'Sides of the piece', 3, 12, 1, 6, 3, 8), n('meet', 'Peças por canto', 'Pieces per corner', 4, 16, 2, 4, 4, 8), r('size', 'Tamanho', 'Size', 10, 400, 1, 100, '%', 80, 150), r('zoom', 'Zoom da foto', 'Photo zoom', 10, 800, 1, 100, '%', 60, 260),
        r('mx', 'Offset X', 'Offset X', -95, 95, 1, 0, '%', -60, 60), r('my', 'Offset Y', 'Offset Y', -95, 95, 1, 0, '%', -60, 60), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°'), r('inner', 'Rotação da foto', 'Photo rotation', -180, 180, 1, 0, '°'),
        r('alt', 'Peças alternadas', 'Alternating pieces', 0, 100, 1, 35, '%', 0, 100), r('line', 'Linha', 'Line', 0, 400, 1, 40, '%', 0, 120), r('dark', 'Escurece na borda', 'Darkens the edge', 0, 200, 1, 30, '%', 0, 90), s('out', 'Em volta', 'Around it', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
        b('turn', 'Gira no movimento', 'Turns in motion', 1),
      ],
      show: { out: (v) => v.form < 2 },
      glsl: `${MIR} vec2 cm(vec2 a,vec2 b){ return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); } vec2 cd(vec2 a,vec2 b){ return vec2(dot(a,b),a.y*b.x-a.x*b.y)/max(1e-9,dot(b,b)); }
        vec4 fx(vec2 uv){ int F=int($form+.5); vec2 p=rot(radians($ang)+(($turn>.5&&F!=1)?uPh*TURN:0.))*Q(uv)*uRes.x/uRes.x; float mn=min(uRes.x,uRes.y)/max(uRes.x,uRes.y); vec2 z=p/(mn*.0049*$size); float px=1./(max(uRes.x,uRes.y)*mn*.0049*$size);
          if(F==1){ vec2 t=z*.7854*1.0; if(abs(t.y)>=.785) return vec4($out>.5?S(uv).rgb:uBg,1.); t.x+=0.; float c2=cosh(2.*t.x)+cos(2.*t.y); z=vec2(sinh(2.*t.x),sin(2.*t.y))/c2; }
          float l2=dot(z,z); if(l2>=1.){ if(F==2) z/=l2; else if(F==0) return vec4($out>.5?S(uv).rgb:uBg,1.); l2=min(.99999,dot(z,z)); }
          float rim=1.-l2; vec2 A=vec2($mx,$my)*.01; if(uMv>0.&&($turn<.5||F==1)) A+=vec2(cos(uPh),sin(uPh))*.35; float al=length(A); if(al>.95) A*=.95/al; z=cd(z+A,vec2(1.,0.)+cm(vec2(A.x,-A.y),z));
          float P=$sides, G=$meet; for(int i=0;i<4;i++){ if(1./P+1./G<.4999) break; G+=2.; } float cq=cos(3.14159265/G), sp=sin(3.14159265/P), h=sqrt(max(1e-5,cq*cq-sp*sp)), D=cq/h, R=sp/h, w=6.2831853/P; float par=0., J=1.;
          for(int i=0;i<40;i++){ float a=atan(z.y,z.x+1e-6), m=floor(a/w+.5); vec2 O=vec2(cos(m*w),sin(m*w))*D, e=z-O; float q=dot(e,e); if(q>=R*R) break; float k=R*R/q; z=O+e*k; J*=k; par+=1.; }
          float ea=floor(atan(z.y,z.x+1e-6)/w+.5)*w; float e=(length(z-vec2(cos(ea),sin(ea))*D)-R)/J; float s2=(D-R); vec2 t=rot(radians($inner))*z/s2*.42*100./$zoom; vec2 u=iQ(t); float lod=clamp(log2(max(1.,J*(1.-0.)*100./$zoom*.45)),0.,7.); vec3 c=MR(u,lod).rgb; float odd=mod(par,2.);
          int Rn=max(2,uRn); int id=1+int(mod(par,float(Rn-1))); vec3 T=uRamp[id]*(.25+1.*lum(c)); c=mix(c,T,odd*$alt*.01);
          if($line>0.) c=mix(uRamp[0],c,smoothstep(0.,1.,e/(px*uU*max(.6,$line*.06)*(.25+rim))-.2)); c*=1.-min(1.,$dark*.01*pow(1.-rim,6.)); return vec4(c,1.); }`,
    },
    {
      id: 'julia', g: 'repeat', n: ['Fractal da foto', 'Photo fractal'], mip: true, ramp: 'order',
      p: [
        r('form', 'Desenho', 'Design', 0, 360, 1, 118, '°'), r('open', 'Abre', 'Opens', 0, 200, 1, 78, '%', 60, 100), n('pow', 'Pontas', 'Points', 2, 8, 1, 2, 2, 5), n('deep', 'Detalhe', 'Detail', 1, 48, 1, 18, 8, 32), r('zoom', 'Zoom', 'Zoom', 10, 2000, 1, 100, '%', 70, 260), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°'),
        r('photo', 'Tamanho da foto', 'Photo size', 5, 400, 1, 80, '%', 40, 140), r('px', 'Foto: posição X', 'Photo X', -200, 200, 1, 0, '%', -60, 60), r('py', 'Foto: posição Y', 'Photo Y', -200, 200, 1, 0, '%', -60, 60), r('spin', 'Gira a cada volta', 'Turns each time', -180, 180, 1, 0, '°', -60, 60),
        s('gap', 'No vazio', 'In the gaps', [['Gradiente do tema', 'Theme gradient'], ['Faixas do tema', 'Theme bands'], ['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0), r('bands', 'Quantas faixas', 'How many bands', 1, 40, 1, 6, '', 2, 14), r('fade', 'Foto some no fundo', 'Photo fades with depth', 0, 100, 1, 20, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      show: { bands: (v) => v.gap < 2 },
      glsl: `${RAMP} vec4 fx(vec2 uv){ vec2 z=rot(radians($ang))*Q(uv)*300./$zoom; float f=radians($form)+uPh*TURN, o=$open*.01, N=$pow; vec2 K=vec2(cos(f),sin(f))*o; if(N<2.5) K=vec2(cos(f)*.5-cos(2.*f)*.25,sin(f)*.5-sin(2.*f)*.25)*(.75+.35*o)*1.05;
          vec3 c=vec3(0.); float left=1., it=0., got=0.; vec2 S0=vec2(uRes)/max(uRes.x,uRes.y)*$photo*.0075; vec2 off=vec2($px,$py)*.01; float lz=1.;
          for(int i=0;i<48;i++){ if(float(i)>=$deep) break; vec2 q=rot(radians($spin)*float(i))*(z-off)/S0; if(max(abs(q.x),abs(q.y))<.5&&i>0){ c=SL(q+.5,clamp(log2(lz*max(.02,1./$photo*60.)),0.,6.)).rgb; got=1.; it=float(i); break; }
            float l=dot(z,z); if(l>64.){ it=float(i)+1.-log2(max(1.,log(l)/4.1589))/log2(N); break; } lz*=N*pow(max(l,1e-6),(N-1.)*.5); float a=atan(z.y,z.x+1e-6)*N, m=pow(l,N*.5); z=m*vec2(cos(a),sin(a))+K; it=float(i)+1.; }
          int G=int($gap+.5); float x=it/$deep; vec3 g=G==0?rampAt(1.-abs(fract(it*$bands*.02)*2.-1.)):G==1?uRamp[int(mod(floor(it*$bands*.12),float(max(1,uRn))))]:G==2?uBg:S(uv).rgb; if(got<.5) return vec4(g,1.); return vec4(mix(c,g,min(1.,$fade*.02*x)),1.); }`,
    },
    {
      id: 'magic', g: 'kata', n: ['Olho mágico', 'Autostereogram'], mip: true, icons: true, ramp: 'order',
      p: [
        r('sep', 'Largura da repetição', 'Repeat width', 4, 40, 1, 12, '%', 9, 18), r('deep', 'Profundidade', 'Depth', 0, 200, 1, 55, '%', 35, 85), r('soft', 'Suavizar relevo', 'Smooth relief', 0, 100, 1, 50, '%', 35, 70), r('cut', 'Separa do fundo', 'Splits from background', 0, 100, 1, 0, '%', 0, 70), b('inv', 'Escuro vem pra frente', 'Darks come forward', 0), n('steps', 'Camadas de relevo', 'Relief layers', 0, 24, 1, 0, 0, 6),
        n('cols', 'Formas por repetição', 'Shapes per repeat', 1, 24, 1, 6, 4, 12), r('part', 'Espaços vazios', 'Empty spots', 0, 100, 1, 10, '%', 0, 40), r('fit', 'Tamanho da forma', 'Shape size', 10, 200, 1, 100, '%', 75, 110), b('turn', 'Girar formas', 'Rotate shapes', 1), r('photo', 'Mostra a foto', 'Shows the photo', 0, 100, 1, 0, '%', 0, 30), b('guide', 'Pontos pra ajudar o olho', 'Dots to guide the eye', 1),
        r('run', 'Desenho anda', 'Pattern drifts', 0, 10, 1, 1, '', 0, 3), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      glsl: `float dep(float x,float y){ if(x<0.||x>1.) return 0.; float l=lum(SL(vec2(x,y),1.+$soft*.07).rgb); if($inv>.5) l=1.-l; float k=$cut*.0049; l=smoothstep(k,1.-k,l); if($steps>0.) l=floor(l*$steps+.5)/$steps; return l; }
        vec4 fx(vec2 uv){ float W=$sep*.01, mu=min(.6,$deep*.0032), sd=$seed*5.3; float x=uv.x, top=.045*uRes.x/uRes.y;
          // volta de repetição em repetição até a primeira tira: o recuo é o relevo
          for(int i=0;i<64;i++){ if(x<W) break; x-=W*(1.-mu*dep(x-W*.5,uv.y)); } x=(x<0.?x+W:x)/W;
          float N=$cols, cell=W*uRes.x/N, ny=uv.y*uRes.y/cell+(uMv>0.?uPh/6.2831853*floor($run+.5)*8.:0.); vec2 id=vec2(floor(x*N),mod(floor(ny),8.*max(1.,floor($run+.5))*16.)), g=vec2(fract(x*N),fract(ny))-.5; if(uMv>0.) id.y=mod(id.y,8.*max(1.,floor($run+.5)));
          float h=hash(id+sd), j=hash(id+sd+31.), k=hash(id+sd+67.); int R=max(2,uRn), A=int(h*float(R)), B=int(mod(float(A)+1.+floor(j*float(R-1)),float(R))), L=int(k*float(max(1,uIn))); if($turn>.5) g=rot(floor(j*4.)*1.5707963)*g; g*=100./$fit; vec3 c=uRamp[B];
          float e=max(abs(g.x),abs(g.y))>.5||hash(id+sd+91.)<$part*.01?0.:clamp((uCov[L]-icon(g+.5,L))*cell*.9+.5,0.,1.); c=mix(c,uRamp[A],e); c=mix(c,S(uv).rgb,$photo*.01);
          if($guide>.5){ vec2 q=(uv-vec2(.5,1.-top*.6))*vec2(uRes.x/uRes.y,1.); float r0=.011; float a=min(length(q-vec2(W*.5*uRes.x/uRes.y,0.)),length(q+vec2(W*.5*uRes.x/uRes.y,0.))); c=mix(c,uRamp[0],step(a,r0*1.7)); c=mix(c,uRamp[R-1],step(a,r0)); }
          return vec4(c,1.); }`,
    },
    {
      id: 'moire', g: 'dither', n: ['Moiré de linhas', 'Line moiré'], mip: true, ramp: 'order',
      p: [
        s('kind', 'Desenho', 'Design', [['Linhas', 'Lines'], ['Círculos', 'Circles'], ['Raios', 'Rays'], ['Pontos', 'Dots'], ['Quadrados', 'Squares']], 1), n('n', 'Quantas', 'How many', 2, 240, 1, 46, 24, 90), r('thick', 'Espessura', 'Thickness', 2, 98, 1, 50, '%', 35, 62), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°', -45, 45),
        r('turn', 'Segunda: rotação', 'Second rotation', -180, 180, 1, 6, '°', -14, 14), r('grow', 'Segunda: escala', 'Second scale', -80, 300, 1, 5, '%', -12, 16), r('ox', 'Segunda: posição X', 'Second X', -300, 300, 1, 24, '%', -60, 60), r('oy', 'Segunda: posição Y', 'Second Y', -300, 300, 1, 0, '%', -60, 60),
        r('push', 'A foto empurra', 'Photo pushes', -600, 600, 1, 120, '%', 40, 260), r('fat', 'A foto engrossa', 'Photo thickens', 0, 200, 1, 40, '%', 0, 110), r('soft', 'Blur na foto', 'Photo blur', 0, 100, 1, 30, '%', 10, 60), r('wave', 'Ondula', 'Wavy', 0, 600, 1, 0, '%', 0, 90),
        s('mix', 'Onde se cruzam', 'Where they cross', [['Inverte', 'Inverts'], ['Terceira cor', 'Third color'], ['Soma', 'Adds'], ['Só onde cruza', 'Only crossings']], 0), r('photo', 'Cores da foto', 'Photo colors', 0, 100, 1, 0, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      glsl: `float lay(vec2 p,float N,float th){ int k=int($kind+.5); float v,g; if(k==0){ v=p.y*N; g=N; } else if(k==1){ v=length(p)*N; g=N; } else if(k==2){ float R=max(3.,floor(N)); v=atan(p.y,p.x+1e-6)/6.2831853*R; g=R/(6.2831853*max(length(p),.004)); } else if(k==4){ v=max(abs(p.x),abs(p.y))*N; g=N; } else { vec2 q=fract(p*N)-.5; float d=length(q)-sqrt(th)*.56; return clamp(.5-d*max(uRes.x,uRes.y)/N,0.,1.); }
          float d=abs(fract(v)-.5)-th*.5; float w=max(uRes.x,uRes.y)/g; return mix(clamp(.5-d*w,0.,1.),th,smoothstep(2.,1.1,w)); }
        vec4 fx(vec2 uv){ vec3 ph=SL(uv,1.+$soft*.06).rgb; float l=lum(ph), N=$n; vec2 p=rot(radians($ang))*Q(uv); p+=vec2(sin(p.y*11.+uPh),cos(p.x*9.+uPh))*$wave*.0001; float th=clamp($thick*.01+(.5-l)*$fat*.008,.03,.97);
          float a=lay(p,N,th); vec2 q=rot(radians($turn)+uMv*sin(uPh)*.12)*p*(100./(100.+$grow)); q+=vec2($ox,$oy)*.001; vec2 dir=int($kind+.5)==0?vec2(0.,1.):normalize(q+1e-4); q+=dir*(l-.5)*$push*.01/N*2.; if(int($kind+.5)==2) q=rot((l-.5)*$push*.063/N)*q; float e=lay(q,N,th);
          int R=max(2,uRn); vec3 X=uRamp[0], A=uRamp[R-1], B=uRamp[R>2?1:R-1], C=uRamp[R>3?2:0]; vec3 F=S(uv).rgb; X=mix(X,F*.22,$photo*.01); A=mix(A,min(vec3(1.),F*1.25),$photo*.01); B=mix(B,F,$photo*.01); int M=int($mix+.5);
          float both=a*e, one=a+e-2.*both; vec3 c; if(M==0) c=mix(X,A,one); else if(M==1) c=mix(mix(mix(X,A,a*(1.-e)),B,e*(1.-a)),C,both); else if(M==2) c=clamp(X+(A-X)*a*.62+(B-X)*e*.62,0.,1.); else c=mix(X,A,both); return vec4(c,1.); }`,
    },
    {
      id: 'rays', g: 'light', n: ['Raios de luz', 'Light rays'], mip: true, ramp: 'order',
      p: [
        r('amt', 'Força', 'Strength', 0, 600, 1, 90, '%', 55, 170), r('len', 'Comprimento', 'Length', 1, 300, 1, 80, '%', 40, 140), r('from', 'Só do claro', 'Only from brights', 0, 100, 1, 48, '%', 25, 70), r('soft', 'Feather', 'Feather', 1, 100, 1, 30, '%', 10, 60), r('fade', 'Some no caminho', 'Fades along the way', 0, 100, 1, 40, '%', 15, 75),
        r('comb', 'Raios separados', 'Separate rays', 0, 200, 1, 60, '%', 0, 130), n('n', 'Quantos raios', 'How many rays', 3, 160, 1, 36, 14, 70), r('ang', 'Entorta', 'Bends', -180, 180, 1, 0, '°', -30, 30), s('ink', 'Cor da luz', 'Light color', [['Da foto', 'From the photo'], ['Do tema', 'From the theme'], ['Branca', 'White']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), r('split', 'RGB split', 'RGB split', 0, 400, 1, 0, '%', 0, 90),
        r('dark', 'Escurece a foto', 'Darkens the photo', 0, 100, 1, 25, '%', 0, 60), r('dust', 'Poeira na luz', 'Dust in the light', 0, 300, 1, 0, '%', 0, 110), d(),
      ],
      show: { order: (v) => v.ink === 1, n: (v) => v.comb > 0 },
      glsl: `${RAMP} vec4 fx(vec2 uv){ vec2 p=Q(uv); float L=$len*.01, sd=$seed*4.1, jit=hash(floor(uv*uRes)+.5)*.9; vec3 o=vec3(0.); float w=0.; float f0=$from*.01, f1=f0+$soft*.006+.004;
          for(int i=0;i<48;i++){ float t=(float(i)+jit)/48., k=1.-t*min(.985,L*.72); vec2 q=rot(radians($ang)*t)*p; float g=exp(-t*$fade*.045); float s=$split*.0009*t; vec3 a=$split>0.?vec3(SL(iQ(q*(k+s)),2.).r,SL(iQ(q*k),2.).g,SL(iQ(q*(k-s)),2.).b):SL(iQ(q*k),2.).rgb; vec2 u=iQ(q*k); float in1=step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y))); o+=a*smoothstep(f0,f1,lum(a))*g*in1; w+=g; }
          o/=w*.42; float a=atan(p.y,p.x+1e-6); float c1=noise(vec2(cos(a),sin(a))*$n*.32+vec2(sd,uMv*sin(uPh)*.8)); o*=mix(1.,smoothstep(.25,.8,c1)*1.9,min(1.,$comb*.01))*(1.+max(0.,$comb-100.)*.004*c1); int I=int($ink+.5); float l=lum(o); if(I==1) o=rampAt(.35+.65*min(1.,l))*l*1.5; else if(I==2) o=vec3(l*1.15);
          if($dust>0.){ vec2 g=uv*uRes/(uU*9.)+uMv*vec2(sin(uPh),cos(uPh))*2.; vec2 id=floor(g); float h=hash(id+sd); vec2 e=fract(g)-.5-(vec2(hash(id+3.),hash(id+7.))-.5)*.7; o+=o*step(.82,h)*smoothstep(.16,.02,length(e))*$dust*.06; }
          vec3 c=S(uv).rgb*(1.-$dark*.0095); o*=$amt*.01; return vec4(1.-(1.-clamp(c,0.,1.))*exp(-max(o,0.)*1.1),1.); }`,
    },
    {
      id: 'pool', g: 'bend', n: ['Fundo de piscina', 'Pool floor'], mip: true, ramp: 'order',
      p: [
        r('size', 'Tamanho das ondas', 'Wave size', 5, 500, 1, 100, '%', 55, 190), r('push', 'Entorta a foto', 'Bends the photo', 0, 800, 1, 110, '%', 50, 260), r('light', 'Luz da água', 'Water light', 0, 500, 1, 100, '%', 50, 200), r('thin', 'Linha fina', 'Thin lines', 0, 100, 1, 50, '%', 25, 80), r('split', 'Arco-íris na luz', 'Rainbow in the light', 0, 400, 1, 60, '%', 0, 160),
        r('tint', 'Cor da água', 'Water color', 0, 100, 1, 30, '%', 0, 65), r('deep', 'Mais fundo embaixo', 'Deeper below', -100, 100, 1, 20, '%', -40, 70), r('blur', 'Água turva', 'Murky water', 0, 200, 1, 0, '%', 0, 40), r('long', 'Estica as ondas', 'Stretches the waves', -100, 100, 1, 0, '%', -50, 50), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°'), r('tile', 'Azulejo no fundo', 'Tiles on the floor', 0, 100, 1, 0, '%', 0, 70), n('n', 'Azulejos', 'Tiles across', 2, 60, 1, 12, 6, 22),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      show: { n: (v) => v.tile > 0 },
      glsl: `${MIR} float web(vec2 q,float sd){ q+=vec2(sin(q.y*1.3+uPh)+.5*sin(q.y*2.9-uPh+sd),cos(q.x*1.1-uPh)+.5*cos(q.x*2.7+uPh+sd))*.22; vec2 id=floor(q),f=fract(q); float a=9.,e=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); float h=hash(id+o+sd)*6.2831853; vec2 c=o+.5+.36*vec2(cos(h+uPh),sin(h*1.7+uPh))-f; float l=length(c); if(l<a){ e=a; a=l; } else e=min(e,l); } return e-a; }
        float water(vec2 q){ float k=mix(3.,16.,$thin*.01), a=web(q*.62,$seed*3.1), b=web(q*.97+3.7,$seed*3.1+9.); float m=exp(-a*k)+.65*exp(-b*k); return m+.35*exp(-(a+b)*2.6); }
        vec4 fx(vec2 uv){ vec2 p=Q(uv); vec2 q=rot(radians($ang))*p*exp2(vec2(-$long,$long)*.015)*100./$size*7.; vec2 q0=rot(radians($ang))*p*exp2(vec2(-$long,$long)*.015)*100./$size*7.; float ph=uPh; vec2 w=vec2(sin(q0.x*.9+q0.y*.5+ph)+.6*sin(q0.y*2.1-q0.x*.7+ph*1.+$seed)+.35*sin(q0.x*3.7+q0.y*2.9-ph),cos(q0.y*1.1-q0.x*.4+ph+$seed)+.6*cos(q0.x*1.9+q0.y*.8-ph)+.35*cos(q0.y*4.1-q0.x*2.3+ph));
          vec2 P=p+w*$push*.00008*pow($size*.01,.6); vec2 u=iQ(P); vec3 c=MR(u,$blur*.03).rgb; if($tile>0.){ vec2 g=abs(fract(P*$n)-.5); float e=smoothstep(.5-.022,.5-.022-$n*1.6/max(uRes.x,uRes.y),max(g.x,g.y)); float h=hash(floor(P*$n)+$seed); c=mix(c,c*(.82+.3*h)*mix(.45,1.,e),$tile*.01); }
          float dz=clamp((.5-uv.y)*$deep*.012+$tint*.01,0.,1.); int R=max(2,uRn); vec3 W=uRamp[R>2?R/2:1]; c=mix(c,c*W*1.35+W*.14,dz);
          float s=$split*.0005; vec3 L=$split>0.?vec3(water(q+s*2.4),water(q),water(q-s*2.4)):vec3(water(q)); c=c*(1.-.16*min(1.,$light*.01))+L*$light*.0068*(.3+c); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'lic', g: 'focus', n: ['Traço que segue a forma', 'Strokes that follow'], mip: true,
      p: [
        r('len', 'Comprimento', 'Length', 0, 400, 1, 90, '%', 45, 180), r('thick', 'Espessura', 'Thickness', 1, 60, 1, 5, 'px', 3, 12), r('hair', 'Marca do traço', 'Stroke marks', 0, 400, 1, 110, '%', 50, 220), r('scale', 'Tamanho do desenho', 'Shape scale', 0, 100, 1, 45, '%', 25, 75), r('turn', 'Rotação dos traços', 'Stroke rotation', -90, 90, 1, 0, '°', -30, 30), r('curl', 'Redemoinhos no vazio', 'Swirls in flat areas', 0, 300, 1, 80, '%', 30, 180), r('curls', 'Tamanho do redemoinho', 'Swirl size', 5, 400, 1, 100, '%', 50, 200),
        r('relief', 'Tinta em relevo', 'Raised paint', 0, 400, 1, 60, '%', 0, 180), r('light', 'De onde vem a luz', 'Light angle', 0, 360, 1, 135, '°'), n('tones', 'Poucas cores', 'Fewer colors', 0, 24, 1, 0, 0, 10), r('vivid', 'Cor viva', 'Vivid color', -100, 400, 1, 30, '%', 0, 110), r('keep', 'Segura o contorno', 'Keeps the outline', 0, 200, 1, 40, '%', 0, 110), d(),
      ],
      glsl: `vec2 way(vec2 u){ float l=1.+$scale*.055; vec2 e=exp2(l)*.8/uRes; float x=lum(SL(u+vec2(e.x,0.),l).rgb)-lum(SL(u-vec2(e.x,0.),l).rgb), y=lum(SL(u+vec2(0.,e.y),l).rgb)-lum(SL(u-vec2(0.,e.y),l).rgb); vec2 t=vec2(-y,x); float m=length(t); vec2 q=u*uRes/max(uRes.x,uRes.y)*7.*100./$curls+$seed*3.; float a=(noise(q)+.5*noise(q*2.1+7.))*8.4+uMv*sin(uPh)*.5; vec2 c=vec2(cos(a),sin(a)); if(dot(c,t)<0.) c=-c; t=t+c*$curl*.0006; return rot(radians($turn))*normalize(t+1e-6); }
        float grit(vec2 P){ P/=max(max(1.,$thick*uU*.5),$len*.012*uU*2.2); return noise(P+$seed*9.)*.65+noise(P*2.3+4.)*.35; }
        vec4 fx(vec2 uv){ float st=max(.75,$len*.012*uU*3.); vec3 o=S(uv).rgb; float g=grit(uv*uRes), w=1.; for(int s=0;s<2;s++){ vec2 u=uv, v=way(uv)*(s==0?1.:-1.); for(int i=0;i<14;i++){ u+=v*st/uRes; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; vec2 k=way(u); v=dot(k,v)<0.?-k:k; float f=1.-float(i)/15.; o+=SL(u,.6).rgb*f; g+=grit(u*uRes)*f; w+=f; } }
          o/=w; g=(g/w-.5)*2.4; vec3 c0=S(uv).rgb; float ed=smoothstep(.02,.2,abs(lum(c0)-lum(SL(uv,2.5).rgb))); o=mix(o,c0,min(1.,ed*$keep*.01)); if($tones>0.) o=floor(o*$tones+.5)/$tones; o=mix(vec3(lum(o)),o,1.+$vivid*.01); vec2 t=way(uv); float a=radians($light); float side=dot(vec2(-t.y,t.x),vec2(cos(a),sin(a))); o*=1.+g*$hair*.0045; o+=g*side*$relief*.0016+max(0.,g-.25)*$relief*.0009; return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'prism', g: 'light', n: ['Prisma', 'Prism'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 800, 1, 70, '%', 35, 150), s('kind', 'Pra onde abre', 'Which way it opens', [['Pra um lado', 'One way'], ['Do centro', 'From center'], ['Pelos contornos', 'Along edges'], ['Em pedaços de vidro', 'In glass pieces']], 1), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°'), r('size', 'Tamanho do pedaço', 'Piece size', 2, 300, 1, 60, '%', 30, 130), r('band', 'Arco-íris cheio', 'Full rainbow', 0, 100, 1, 100, '%', 60, 100), r('lite', 'Luz', 'Light', 20, 400, 1, 110, '%', 90, 170), r('from', 'Só no claro', 'Only in brights', 0, 100, 1, 0, '%', 0, 60),
        r('ghost', 'Reflexos', 'Reflections', 0, 200, 1, 30, '%', 0, 100), n('n', 'Quantos reflexos', 'How many reflections', 1, 8, 1, 3, 1, 5), r('gap', 'Distância do reflexo', 'Reflection distance', -300, 300, 1, 60, '%', -140, 140), r('edge', 'Fio de luz no vidro', 'Light on the glass edge', 0, 300, 1, 60, '%', 0, 150), r('soft', 'Blur', 'Blur', 0, 200, 1, 0, '%', 0, 60), d(),
      ],
      show: { size: (v) => v.kind === 3, seed: (v) => v.kind === 3, edge: (v) => v.kind === 3, n: (v) => v.ghost > 0, gap: (v) => v.ghost > 0 },
      glsl: `${MIR} vec3 spec(float t){ vec3 k=clamp(1.5-abs(4.*t-vec3(1.,2.,3.)),0.,1.); return k; }
        vec4 fx(vec2 uv){ vec2 p=Q(uv); int K=int($kind+.5); float a=radians($ang)+uMv*sin(uPh)*.5, sd=$seed*2.3, rim=0.; vec2 D=vec2(cos(a),sin(a))*.05; vec2 base=vec2(0.); if(K==1) D=rot(a)*p*.22; else if(K==2){ vec2 e=6./uRes; float l=2.6; D=rot(a)*vec2(lum(SL(uv+vec2(e.x,0.),l).rgb)-lum(SL(uv-vec2(e.x,0.),l).rgb),lum(SL(uv+vec2(0.,e.y),l).rgb)-lum(SL(uv-vec2(0.,e.y),l).rgb))*.13; }
          else if(K==3){ vec2 g=p/($size*.0032), id=floor(g), f=fract(g); float m1=9.,m2=9.; vec2 mi=id, dv=vec2(0.); for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)), c=o+vec2(hash(id+o+sd),hash(id+o+sd+19.))-f; float q=max(abs(c.x)*.866+c.y*.5,-c.y)+.12*length(c); if(q<m1){ m2=m1; m1=q; mi=id+o; dv=c; } else m2=min(m2,q); } float h=hash(mi+sd+5.)*6.2831853+a; D=vec2(cos(h),sin(h))*.06*(.35+hash(mi+sd+8.)); base=D*.8+dv*$size*.0032*.18; rim=smoothstep(.05,.0,m2-m1); }
          float A=$amt*.01; if($from>0.) A*=smoothstep($from*.01-.1,$from*.01+.15,lum(SL(uv,2.).rgb)); base*=min(3.,A); vec3 o=vec3(0.),w=vec3(0.); float j=hash(floor(uv*uRes)+.5); for(int i=0;i<22;i++){ float t=(float(i)+j)/22.; vec3 k=mix(vec3(1.),spec(t)*2.,$band*.01); o+=MR(iQ(p+base+D*A*(t-.5)*2.),$soft*.03).rgb*k; w+=k; } o/=w;
          if($ghost>0.) for(int i=1;i<9;i++){ if(float(i)>$n) break; float f=float(i), z=$gap*.01*f*.42; vec2 q=K==1?p*(1.-z)-base:p+base-normalize(D+1e-5)*z*.45; vec3 g=vec3(SL(iQ(q*(1.02)),1.5).r,SL(iQ(q),1.5).g,SL(iQ(q*.98),1.5).b); vec2 u=iQ(q); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) continue; o=1.-(1.-clamp(o,0.,1.))*(1.-clamp(g*smoothstep(.35,.95,lum(g))*$ghost*.008/f,0.,1.)); }
          o+=rim*$edge*.006*(.3+spec(fract(p.x*2.+p.y*1.4+sd))); return vec4(clamp(o*$lite*.01,0.,1.),1.); }`,
    },
    {
      id: 'glasses', g: 'light', n: ['Óculos 3D', '3D glasses'], mip: true, ramp: 'order',
      p: [
        r('amt', 'Distância entre os olhos', 'Eye distance', -600, 600, 1, 100, '%', 50, 220), s('by', 'O que vem pra frente', 'What comes forward', [['O claro', 'Brights'], ['O escuro', 'Darks'], ['O centro', 'The center'], ['O de baixo', 'The bottom'], ['Tudo igual', 'All the same']], 0), r('soft', 'Suavizar relevo', 'Smooth relief', 0, 100, 1, 45, '%', 25, 70), r('zero', 'Onde fica a tela', 'Where the screen sits', 0, 100, 1, 50, '%', 20, 80), n('steps', 'Camadas de relevo', 'Relief layers', 0, 16, 1, 0, 0, 5), r('ang', 'Ângulo', 'Angle', -90, 90, 1, 0, '°', 0, 0),
        s('pair', 'Cores dos óculos', 'Glasses colors', [['Vermelho e ciano', 'Red and cyan'], ['Verde e rosa', 'Green and magenta'], ['Amarelo e azul', 'Yellow and blue'], ['Do tema', 'From the theme']], 0), r('gray', 'Tira a cor da foto', 'Drains the photo color', 0, 100, 1, 0, '%', 0, 100), r('fix', 'Reduz ghosting', 'Reduces ghosting', 0, 100, 1, 0, '%', 0, 60), r('sway', 'Balança a cabeça', 'Head sway', 0, 400, 1, 40, '%', 0, 120), r('dots', 'Halftone', 'Halftone', 0, 100, 1, 0, '%', 0, 70), r('dot', 'Tamanho do ponto', 'Dot size', 2, 60, 1, 6, 'px', 4, 12),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      show: { dot: (v) => v.dots > 0, order: (v) => v.pair === 3, soft: (v) => v.by < 2 },
      glsl: `${MIR} float dz(vec2 u){ int B=int($by+.5); float l=lum(SL(1.-abs(mod(u,2.)-1.),2.+$soft*.05).rgb), z=B==0?l:B==1?1.-l:B==2?1.-smoothstep(0.,.62,length(Q(u))):B==3?1.-u.y:1.; if($steps>0.) z=floor(z*$steps+.5)/$steps; return z-(B==4?0.:$zero*.01); }
        vec3 dt(vec3 c,vec2 u,float a){ if($dots<=0.) return c; vec2 g=rot(a)*(u*uRes)/max(2.,$dot*uU), f=fract(g)-.5; float l=lum(c), r=sqrt(max(0.,1.-l))*.72; float m=clamp((length(f)-r)*max(2.,$dot*uU)+.5,0.,1.); return mix(c,vec3(m),$dots*.01); }
        vec4 fx(vec2 uv){ float a=radians($ang), A=$amt*.00034*(1.+uMv*sin(uPh)*$sway*.01); vec2 d=vec2(cos(a),sin(a))*max(uRes.x,uRes.y)/uRes; vec2 L=uv,R=uv; for(int i=0;i<5;i++){ L=uv+d*A*dz(L); R=uv-d*A*dz(R); } vec3 l=dt(MR(L,0.).rgb,uv,.26), r=dt(MR(R,0.).rgb,uv,1.31); l=mix(l,vec3(lum(l)),$gray*.01); r=mix(r,vec3(lum(r)),$gray*.01); float k=$fix*.003; l=l*(1.-k)+k; r=r*(1.-k)+k; int P=int($pair+.5); 
          if(P==0) return vec4(mix(l.r,dot(l,vec3(.3,.6,.1)),$fix*.007),r.gb,1.); if(P==1) return vec4(r.r,l.g,r.b,1.); if(P==2) return vec4(l.rg,mix(r.b,lum(r),.6),1.); int N=max(2,uRn); vec3 X=uRamp[N>2?1:0], Y=uRamp[N>3?2:N-1]; float gl=lum(l), gr=lum(r); return vec4(clamp(1.-(1.-gl)*(1.-X)*1.05-(1.-gr)*(1.-Y)*1.05,0.,1.)*mix(vec3(1.),uRamp[N-1],.35),1.); }`,
    },
    {
      id: 'penrose', g: 'kata', n: ['Penrose', 'Penrose'], mip: true, icons: true, ramp: 'order',
      p: [
        n('deep', 'Quantas divisões', 'How many splits', 1, 9, 1, 6, 4, 8), r('zoom', 'Zoom', 'Zoom', 20, 1000, 1, 100, '%', 80, 220), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 0, '°'), s('fill', 'Dentro da peça', 'Inside the piece', [['Cor da foto', 'Photo color'], ['Pedaço da foto', 'Piece of the photo'], ['Cores do tema', 'Theme colors'], ['Formas do Kata', 'Kata shapes']], 0), r('bump', 'Parece cubo', 'Looks like cubes', 0, 200, 1, 70, '%', 20, 130), r('sun', 'De onde vem a luz', 'Light angle', 0, 360, 1, 120, '°'),
        r('mess', 'Peças desencontradas', 'Mismatched pieces', 0, 400, 1, 0, '%', 0, 120), r('uneven', 'Variação do tom', 'Tone variation', 0, 200, 1, 15, '%', 0, 60), r('line', 'Linha', 'Line', 0, 100, 1, 6, '%', 0, 16), r('gap', 'Peças pela metade', 'Half pieces', 0, 100, 1, 0, '%', 0, 100), r('lost', 'Peças que faltam', 'Missing pieces', 0, 100, 1, 0, '%', 0, 30), r('mix', 'Mistura com a foto', 'Blends with the photo', 0, 100, 1, 0, '%', 0, 50), r('star', 'Brilho da estrela', 'Star shine', 0, 200, 1, 0, '%', 0, 90),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      glsl: `${MIR} float cr(vec2 a,vec2 b){ return a.x*b.y-a.y*b.x; } bool tri(vec2 p,vec2 a,vec2 b,vec2 c){ float x=cr(b-a,p-a),y=cr(c-b,p-b),z=cr(a-c,p-c); return (x>=0.&&y>=0.&&z>=0.)||(x<=0.&&y<=0.&&z<=0.); } float sg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,q=p-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); }
        vec4 fx(vec2 uv){ float a0=radians($ang), sc=100./$zoom, sd=$seed*1.7; vec2 p=rot(a0)*Q(uv)*sc; float w=.62831853; float big=sc>1.7?4.:0., R0=1.35*pow(1.61803399,big); float an=atan(p.y,p.x+1e-6); float i0=floor(an/w); vec2 B=vec2(cos(i0*w),sin(i0*w))*R0, C=vec2(cos((i0+1.)*w),sin((i0+1.)*w))*R0, A=vec2(0.); if(mod(i0+20.,2.)<.5){ vec2 t=B; B=C; C=t; } int ty=0; const float g=.61803399;
          // desce pelos triângulos de ouro até a peça onde o ponto está. De longe,
          // começa numa roda quatro divisões maior, pra cobrir a tela toda
          for(int i=0;i<13;i++){ if(float(i)>=$deep+big) break; if(ty==0){ vec2 P=A+(B-A)*g; if(tri(p,C,P,B)){ vec2 x=C,y=P,z=B; A=x;B=y;C=z; ty=0; } else { vec2 x=P,y=C,z=A; A=x;B=y;C=z; ty=1; } } else { vec2 q=B+(A-B)*g, R=B+(C-B)*g; if(tri(p,R,C,A)){ vec2 x=R,y=C,z=A; A=x;B=y;C=z; } else if(tri(p,q,R,B)){ vec2 x=q,y=R,z=B; A=x;B=y;C=z; } else { vec2 x=R,y=q,z=A; A=x;B=y;C=z; ty=0; } } }
          vec2 M=(B+C)*.5, key=floor(M*4096.+.5); float h=hash(key*.37+sd), j=hash(key*.37+sd+41.), side=length(B-A); vec2 ax=normalize(A-M); vec2 Mu=iQ(rot(-a0)*(M/sc)); float px=max(uRes.x,uRes.y)/sc;
          int F=int($fill+.5), N=max(2,uRn); float lod=clamp(log2(side*px*.6),0.,8.); vec3 av=MR(Mu,lod).rgb, c=av; int I=ty==0?1+int(h*float(N-1)):int(mod(1.+h*float(N-1)+1.,float(N))); if(F==1){ vec2 q=(rot(-a0)*(p-M)/sc)*(1.-.0*h)+rot(-a0)*(M/sc); q+=(vec2(h,j)-.5)*$mess*.0012; c=MR(iQ(q),0.).rgb; } else if(F==2) c=uRamp[I]*mix(1.,.35+lum(av)*1.1,.75); else if(F==3){ vec2 q=vec2(dot(p-M,ax),dot(p-M,vec2(-ax.y,ax.x))); float z=side*(ty==0?.58:.92); q/=z; int L=int(j*float(max(1,uIn))); float e=max(abs(q.x),abs(q.y))>.5?0.:clamp((uCov[L]-icon(q+.5,L))*z*px*.9+.5,0.,1.); vec3 bg=uRamp[int(mod(float(I)+1.+floor(j*float(N-1)),float(N)))]; c=mix(bg,uRamp[I],e)*mix(1.,.4+lum(av),.5); } else c=MR(Mu+(vec2(h,j)-.5)*$mess*.0012,lod).rgb;
          float th=atan(ax.y,ax.x+1e-6)-a0; c*=1.+cos(2.*th-radians($sun)*1.+uMv*sin(uPh)*1.2+(ty==0?0.:1.6))*$bump*.0045; c*=1.+(h-.5)*$uneven*.012; if($gap>0.){ float s2=step(0.,cr(C-B,p-B)); if(s2*step(h,$gap*.01)>.5) c*=.55; } if(j<$lost*.01) c=uBg;
          float e=min(sg(p,A,B),sg(p,A,C)); float lw=$line*.01*side*.5; c=mix(c,uRamp[0],clamp((lw-e)*px+.5,0.,1.)*step(.001,$line)); c+=$star*.008*exp(-length(p-A)/side*4.)*uRamp[N-1]; c=mix(c,S(uv).rgb,$mix*.01); return vec4(clamp(c,0.,1.),1.); }`,
    },
  ].map((e) => ({ ...e, glsl: keyed(e) }));
