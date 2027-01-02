// Faixas de luz com o degradê correndo por dentro, e telas que não são tela:
// disco que vira, placa de aeroporto, espelho de motor, hélice de LED,
// lenticular, TV mecânica, laser e drone.
import { keyed } from './effects-make.js';

const COM = (back) => `
  vec2 field(vec2 u){ return (u-.5)*uRes/min(uRes.x,uRes.y); }
  vec2 unfield(vec2 p){ return p*min(uRes.x,uRes.y)/uRes+.5; }
  vec3 pic(vec2 u,float px){ return SL(clamp(u,.001,.999),log2(max(1.,uU*px))).rgb; }
  float shade(vec2 u,float px){ return lum(pic(u,px)); }
  vec3 inkAt(float x){ int n=max(1,uRn); x=clamp(x,0.,1.)*float(n-1); int i=int(x); return mix(uRamp[i],uRamp[min(n-1,i+1)],fract(x)); }
  vec3 ink(float t){ return uRamp[int(clamp(t,0.,.9999)*float(max(1,uRn)))]; }
  vec3 inkLoop(float x){ int n=max(1,uRn); x=fract(x)*float(n); int i=int(x); float f=fract(x); return mix(uRamp[min(i,n-1)],uRamp[(i+1)%n],f*f*(3.-2.*f)); }
  vec3 lite(){ vec3 c=uRamp[0]; for(int i=1;i<8;i++){ if(i>=uRn) break; if(lum(uRamp[i])>lum(c)) c=uRamp[i]; } return c; }
  vec3 deep(){ vec3 c=uBg; for(int i=0;i<8;i++){ if(i>=uRn) break; if(lum(uRamp[i])<lum(c)) c=uRamp[i]; } return c; }
  float shp1(vec2 q,float h){ int L=int(min(.999,max(0.,h))*float(max(1,uIn))); return min(min(q.x,q.y),min(1.-q.x,1.-q.y))<0.?0.:step(icon(q,L),uCov[L]); }
  float turn1(){ return uMv>0.?uPh/6.2831853:0.; }
  ${back ? 'vec3 ground(vec2 u){ return $back>.5?S(u).rgb:uBg; }' : ''}`;
const make = (e) => ({ ...e, mip: true, ramp: 'order', glsl: keyed({ ...e, glsl: COM(e.p.some((p) => p.k === 'back')) + e.glsl }) });

export const DEVICES = ({ r, n, s, b, d }) => {
  const swap = () => n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1);
  const back = () => s('back', 'Atrás', 'Behind', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0);
  const paint = (def, ...own) => s('col', 'Cor', 'Color', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ...own], def);
  return [
    {
      id: 'rails', g: 'light', n: ['Faixas de luz', 'Light rails'],
      p: [
        s('form', 'Desenho', 'Drawing', [['Leque', 'Fan'], ['Ampulheta', 'Hourglass'], ['Cortina', 'Curtain'], ['Pétalas', 'Petals'], ['Turbilhão', 'Whirl'], ['Fita solta', 'Loose ribbon'], ['Flor', 'Flower'], ['Feixes', 'Beams'], ['Arcos', 'Arcs'], ['Ímã', 'Magnet']], 0),
        n('count', 'Quantas faixas', 'How many rails', 1, 80, 1, 11, 5, 26),
        r('open', 'Abertura', 'Spread', 0, 300, 1, 100, '%', 55, 170),
        r('curve', 'Curva', 'Curve', 20, 400, 1, 130, '%', 80, 240),
        r('neck', 'Largura da ponta', 'Tip width', 0, 100, 1, 10, '%', 3, 30),
        n('arms', 'Braços', 'Arms', 1, 16, 1, 8, 4, 11),
        r('twist', 'Torção', 'Twist', -300, 300, 1, 0, '%', -120, 120),
        r('sway', 'Ondula', 'Sways', 0, 300, 1, 0, '%', 0, 110),
        r('wavy', 'Tamanho da onda', 'Wave length', 20, 400, 1, 100, '%', 60, 220),
        r('ang', 'Ângulo', 'Angle', 0, 360, 1, 0, '°'),
        r('x', 'Lado', 'Across', -100, 100, 1, 0, '%', -30, 30),
        r('y', 'Altura', 'Up and down', -100, 100, 1, 0, '%', -30, 30),
        r('fat', 'Espessura', 'Thickness', 1, 100, 1, 92, '%', 40, 100),
        r('hollow', 'Só o contorno', 'Outline only', 0, 100, 1, 0, '%', 0, 70),
        r('soft', 'Borda macia', 'Soft edges', 0, 100, 1, 12, '%', 0, 60),
        r('core', 'Luz no miolo', 'Light at the core', 0, 200, 1, 40, '%', 0, 120),
        r('glow', 'Glow', 'Glow', 0, 300, 1, 60, '%', 0, 170),
        n('run', 'Voltas do degradê', 'Gradient laps', 0, 8, 1, 1, 1, 3),
        r('long', 'Comprimento do degradê', 'Gradient length', 10, 600, 1, 100, '%', 50, 260),
        r('mix', 'Uma diferente da outra', 'Each one different', 0, 100, 1, 70, '%', 20, 100),
        r('trail', 'Passa e some', 'Runs and fades', 0, 100, 1, 0, '%', 0, 80),
        r('pull', 'Segue a foto', 'Follows the photo', 0, 200, 1, 0, '%', 0, 110),
        r('grit', 'Grão', 'Grain', 0, 200, 1, 25, '%', 0, 80),
        back(), swap(), d(),
      ],
      parts: [
        ['Desenho', 'Drawing', ['form', 'count', 'arms', 'open', 'curve', 'neck', 'twist', 'sway', 'wavy']],
        ['Lugar', 'Place', ['ang', 'x', 'y']],
        ['Faixa', 'Rail', ['fat', 'hollow', 'soft', 'core', 'glow', 'grit']],
        ['Degradê', 'Gradient', ['order', 'run', 'long', 'mix', 'trail']],
        ['Fundo e foto', 'Background, photo', ['back', 'pull', 'seed']],
      ],
      show: { arms: (v) => [3, 4, 6].includes(v.form), wavy: (v) => v.sway > 0 || v.form === 5, neck: (v) => [0, 1, 3, 5].includes(v.form) },
      glsl: `float C_(){ return $curve*.01; }
        // devolve: através da faixa, ao longo dela, e a beira (1 = acabou)
        vec3 lay(vec2 p){ int K=int($form+.5); float O=$open*.01, C=$curve*.01, N=$neck*.004, sd=$seed*3.17, t2=turn1();
          p.x+=sin(p.y*7./($wavy*.01)+sd+6.2831853*t2)*$sway*.0016; float r=length(p)+1e-5, a=atan(p.y,p.x+1e-6);
          if(K!=4){ a+=log(r+.12)*$twist*.012; p=vec2(cos(a),sin(a))*r; }
          if(K==0){ float t=.5-p.y; float w=N+O*.62*pow(max(t,0.),C); return vec3(p.x/w,t,abs(p.x/w)); }
          if(K==1){ float t=abs(p.y); float w=N+O*1.25*pow(t,C); return vec3(p.x/w,p.y,abs(p.x/w)); }
          if(K==2){ float t=abs(p.y)+.004; float x=p.x*pow(t*2.,C*.5)*1.9/max(.05,O); return vec3(x,p.y+abs(p.x)*.6,0.); }
          if(K==3){ float M=$arms, q=a/6.2831853*M; float l=(fract(q+.5)-.5)*6.2831853/M; float w=N*.12+O*.15*pow(r*1.6,C)*8./M; return vec3(sin(l)*r/w,r,abs(sin(l)*r/w)+step(.5,abs(l)/1.6)); }
          if(K==4){ float q=a/6.2831853+log(r+.004)*(.42*C+$twist*.004); float M=$arms; float f=fract(q*M)*2.-1.; return vec3(f*1./clamp(O*.75,.02,4.),r*1.3,abs(f)/clamp(O*.75,.02,4.)); }
          if(K==5){ vec2 q=rot(.72)*p; float W=1./($wavy*.01); float c=(sin(q.y*3.7*W+sd+sin(6.2831853*t2)*.3)*.55+sin(q.y*6.1*W+sd*2.3-cos(6.2831853*t2)*.25)*.3)*.42*C; float w=N+O*(.2+.17*sin(q.y*2.9*W+sd*1.7+1.)); return vec3((q.x-c)/w,q.y*1.2,abs((q.x-c)/w)); }
          if(K==6){ float k=.26+.74*pow(abs(cos(a*$arms*.5)),max(.15,C*.7)); float x=r/(k*O*.5+1e-4); return vec3(x*2.-1.,abs(a)/3.14159265*1.6,x); }
          if(K==7){ return vec3(a/3.14159265,r,0.); }
          if(K==8){ float R=length(p*vec2(1.,max(.1,2.-C))-vec2(0.,-.5))/max(.05,O); return vec3(R*2.-1.,abs(atan(p.x,p.y+.5))*.7,0.); }
          float R=length(p)+.003; float psi=abs(p.x)*abs(p.x)/(R*R*R)*.12*O; return vec3(sign(p.x)*log(psi+.02)*.62*C,atan(p.y,abs(p.x))*.5,0.); }
        vec4 fx(vec2 uv){ vec2 p=rot(radians($ang))*(field(uv)-vec2($x,$y)*.01); float ph=$pull>0.?(shade(uv,11.)-.45)*$pull*.01:0.; p+=vec2(.1,.03)*ph; vec3 L=lay(p); int K=int($form+.5);
          float N=max(1.,$count); if(K==7) N=max(2.,N)*2.; if(K==4) N=max(1.,floor(N*.3+.5)); float v=(L.x*.5+.5)*N; float px=min(fwidth(v),.7); if(K==7) px=min(px,N/(6.2831853*length(p)*min(uRes.x,uRes.y))); float id=floor(v), f=fract(v)-.5; if(K==7) id=mod(id,N); if(K==4) px=min(px,N*$arms*sqrt(.0254+pow(.42*C_()+$twist*.004,2.))/(length(p)+.004)/(clamp($open*.0075,.02,4.)*min(uRes.x,uRes.y)));
          float h=hash(vec2(id+7.,$seed)), h2=hash(vec2(id+3.,$seed+9.)), M=$mix*.01; float run=floor($run+.5)*turn1();
          float t=L.y*.7*100./$long+h*M*1.3+id*.137*M+run+ph*.5; vec3 c=inkLoop(t); float far=smoothstep(.3,.68,px); c=mix(c,inkLoop(L.y*.7*100./$long+run),far);
          float half_=.5*$fat*.01*clamp(1.+ph*1.1,.04,1.6)*(K==7?mix(1.,.35+.65*h2,M):1.); half_=min(half_,.5); float sf=$soft*.006+px; float D=half_-abs(f); float full=$fat>98.5&&ph==0.?1.:0.;
          float a=smoothstep(-sf*.5,sf*.5+1e-4,D+px*.25); if(full>0.) a=1.; float ho=$hollow*.01; if(ho>0.){ float th=max(px*1.4,half_*mix(.55,.05,ho)); a*=mix(1.,1.-smoothstep(th*.6,th+px,D),min(1.,ho*1.6)); }
          // luz no miolo e luz que passa de um lado pro outro da faixa
          float q=f/max(.02,half_); float ce=exp(-q*q*5.)*$core*.01; c=mix(c,lite()*1.03,clamp(ce*.75,0.,.92)); c*=mix(1.,.72+.42*smoothstep(1.,-1.,q),.55); c+=c*ce*.35;
          if($trail>0.){ float z=fract(L.y*.8+h*1.7-turn1()*(1.+floor(h2*2.))); a*=mix(1.,pow(z,2.2)*1.35*smoothstep(1.,.985,z),$trail*.01); }
          float e=L.z>0.?1.-smoothstep(1.-$soft*.0045-.004,1.+fwidth(L.z)*.8,L.z):1.; float len=1.; if(K==7) len=smoothstep(mix(2.,.35+h*.6,M),0.,L.y)+.12; if(K==0) e*=step(0.,L.y); a=mix(a,min(1.,$fat*.01)*(1.-$hollow*.007),far); a*=e*len;
          vec3 bg=ground(uv); vec3 o=mix(bg,c,clamp(a,0.,1.)); float G=$glow*.01; if(G>0.){ float g=L.z>0.?exp(-max(0.,L.z-1.)*7.)*(1.-e):exp(-max(0.,-D)*8.)*(1.-a)*.6; vec3 gc=inkLoop(L.y*.7*100./$long+run+.2); o+=gc*g*G*.42*(lum(bg)<.5?1.:-.35); o+=c*a*G*.12; }
          o+=(hash(floor(uv*uRes)+floor(turn1()*48.)*7.)-.5)*$grit*.0016*(.4+a); return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'flip', g: 'device', icons: true, n: ['Discos que viram', 'Flip dots'],
      p: [
        n('cell', 'Tamanho do disco', 'Disc size', 4, 90, 1, 15, 8, 30),
        r('fill', 'Quanto o disco enche', 'How much the disc fills', 30, 100, 1, 90, '%', 70, 98),
        s('face', 'Disco', 'Disc', [['Redondo', 'Round'], ['Quadrado', 'Square'], ['Formas do Kata', 'Kata shapes']], 0),
        r('cut', 'O que acende', 'What lights up', 0, 100, 1, 50, '%', 34, 66),
        r('dith', 'Dither', 'Dither', 0, 100, 1, 55, '%', 0, 100),
        r('grey', 'Tons pelo giro', 'Tones by tilt', 0, 100, 1, 0, '%', 0, 90),
        n('laps', 'Viradas no loop', 'Flips per loop', 0, 6, 1, 1, 1, 3),
        s('way', 'Como a virada passa', 'How the flip travels', [['Onda na diagonal', 'Diagonal wave'], ['Do centro', 'From the center'], ['Sorteada', 'Random'], ['Linha por linha', 'Row by row']], 0),
        r('stuck', 'Discos no meio do giro', 'Discs caught turning', 0, 100, 1, 6, '%', 0, 30),
        r('lit', 'Luz nos discos', 'Light on the discs', 0, 200, 1, 100, '%', 40, 160),
        r('ang', 'De onde vem a luz', 'Light direction', 0, 360, 1, 135, '°'),
        paint(0, ['Amarelo de ônibus', 'Bus sign yellow']),
        swap(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float z=max(3.,$cell*uU); vec2 g=(uv-.5)*uRes/z, id=floor(g), f=fract(g)-.5; vec2 at=((id+.5)*z)/uRes+.5; vec3 P=pic(at,$cell*.6); float T=clamp((lum(P)-.5)*1.25+.5,0.,1.), h=hash(id+$seed);
          float w=$way<.5?(at.x+1.-at.y)*.42:$way<1.5?length(at-.5)*1.1:$way<2.5?hash(id+$seed+4.)*.8:(1.-at.y)*.7+at.x*.12; float k=turn1()*max(1.,floor($laps+.5))*step(.5,$laps); float t=fract(k-w-h*.03); float sp=uMv>0.&&$laps>.5?smoothstep(0.,.2,t):1.;
          float lim=mix(.5,texelFetch(uNoise,ivec2(mod(id,64.)),0).r*.9+.05,$dith*.01)+(.5-$cut*.01); float on=step(lim,T); float th=(1.-on)*3.14159265+sp*6.2831853; if($grey>0.) th=mix(th,(1.-T)*3.14159265+sp*6.2831853,$grey*.01); if(hash(id+$seed+9.)<$stuck*.01) th+=(hash(id+31.)-.5)*2.6;
          float cs=cos(th), sn=sin(th); float A=radians(45.); vec2 q=rot(A)*f; q.y/=max(.05,abs(cs)); q=rot(-A)*q; float R=.5*$fill*.01, px=1.4/z, m; vec2 qq=cs<0.?-q:q;
          if($face<.5){ m=smoothstep(px,-px,length(q)-R); m*=1.-smoothstep(px,-px,length(q-rot(-A)*vec2(R*.98,0.))-R*.17); } else if($face<1.5) m=smoothstep(px,-px,max(abs(q.x),abs(q.y))-R); else m=shp1(q/(2.*R)+.5,hash(id*1.7+$seed));
          vec3 A1,B1; if($col<.5){ float nI=float(max(1,uRn)); A1=ink(clamp(mix(1.01/nI,.999,smoothstep(.3,.92,T+(h-.5)*.22*$dith*.01)),0.,.999)); B1=deep()*.75+.045; } else if($col<1.5){ A1=min(vec3(1.),P*1.15/max(.25,mix(1.,lum(P)+.35,.6))); B1=P*.12+.03; } else { A1=vec3(.93,.95,.1); B1=vec3(.055); }
          vec3 c=cs>0.?A1:B1; vec2 ld=vec2(cos(radians($ang)),sin(radians($ang))); float li=$lit*.01; float tilt=sn*sign(cs)*dot(ld,vec2(-.707,.707)); c*=1.+li*(tilt*.75+dot(q,ld)*.42); c+=li*.05*smoothstep(.0,R,dot(q,ld))*A1; float rim=smoothstep(px*2.2,0.,abs(length(q)-R+px))*step($face,.5); c+=rim*li*.13*(dot(normalize(q+1e-4),ld)+.25);
          vec3 bg=B1*.5; float sh=$face<.5?smoothstep(R*1.25,R*.7,length(q-ld*-.07)):0.; bg*=1.-.55*sh*li; bg+=.022*step(.46,max(abs(f.x),abs(f.y))); return vec4(clamp(mix(bg,c,m),0.,1.),1.); }`,
    },
    {
      id: 'flap', g: 'device', icons: true, n: ['Placa de aeroporto', 'Split flap'],
      p: [
        n('cell', 'Tamanho da placa', 'Flap size', 8, 160, 1, 38, 20, 70),
        r('tall', 'Altura da placa', 'Flap height', 60, 260, 1, 135, '%', 100, 180),
        s('what', 'O que tem na placa', 'What is on the flap', [['A foto', 'The photo'], ['Cor chapada', 'Flat color'], ['Formas do Kata', 'Kata shapes'], ['Números', 'Numbers']], 0),
        n('laps', 'Trocas no loop', 'Changes per loop', 0, 8, 1, 3, 2, 6),
        s('way', 'Como a troca passa', 'How it travels', [['Sorteada', 'Random'], ['Linha por linha', 'Row by row'], ['Da esquerda', 'From the left'], ['Do centro', 'From the center']], 0),
        r('wrong', 'Placas erradas', 'Wrong flaps', 0, 100, 1, 8, '%', 0, 40),
        r('mid', 'Placas caindo', 'Flaps falling', 0, 100, 1, 14, '%', 0, 50),
        r('gap', 'Espaço entre placas', 'Gap between flaps', 0, 40, 1, 7, '%', 3, 14),
        r('lit', 'Sombra da placa', 'Flap shadow', 0, 200, 1, 100, '%', 40, 160),
        r('round', 'Canto redondo', 'Rounded corners', 0, 100, 1, 20, '%', 0, 60),
        paint(1, ['Preto e branco', 'Black and white']),
        swap(), d(),
      ],
      glsl: `float seg(vec2 p,int N){ int B[10]=int[10](119,18,93,91,58,107,111,82,127,123); int m=B[N%10]; float d=9.; p*=vec2(1.,1.); for(int i=0;i<7;i++){ if(((m>>(6-i))&1)==0) continue; vec2 c=i==0?vec2(0.,.72):i==1?vec2(-.36,.36):i==2?vec2(.36,.36):i==3?vec2(0.):i==4?vec2(-.36,-.36):i==5?vec2(.36,-.36):vec2(0.,-.72); bool hz=i==0||i==3||i==6; vec2 q=abs(p-c); vec2 e=hz?vec2(.36,0.):vec2(0.,.36); d=min(d,length(q-min(q,e))); } return d-.115; }
        vec3 card(vec2 id,vec2 f,vec2 cs,float st,vec2 uv){ float H=hash(id+$seed+st*3.71); vec2 src=st>.5?floor(vec2(H,hash(id*1.3+st+8.))*uRes/cs)*cs/uRes:id*cs/uRes+.5; if(st>.5) src=fract(src); vec2 at=src+(f+.5)*cs/uRes; vec2 mid=src+.5*cs/uRes; vec3 P=$what<.5?SL(clamp(at,.001,.999),0.).rgb:pic(mid,$cell*.5); float T=lum(pic(mid,$cell*.5)); vec3 A,B;
          if($col<.5){ float nI=float(max(1,uRn)), ix=floor(clamp(T+(H-.5)*.22,0.,.999)*nI); B=ink((ix+.5)/nI); A=ink((mod(ix+1.+floor(H*max(1.,nI-2.)),nI)+.5)/nI); if($what<.5){ return inkAt(clamp((lum(P)-.5)*1.15+.5,0.,1.)); } } else if($col<1.5){ B=P; A=T>.5?P*.22:mix(P,vec3(1.),.8); } else { B=vec3(.075); A=vec3(.94); if($what<.5) return vec3(clamp((lum(P)-.5)*1.3+.5,0.,1.))*.9+.05; if($what<1.5) return T>.5?A:B; }
          if($what<1.5) return B; float m; if($what<2.5) m=shp1(vec2(f.x,f.y*cs.y/cs.x)/.74+.5,clamp(T+(H-.5)*.3,0.,.999)); else m=smoothstep(.03,-.03,seg(f*vec2(2.05,2.35),int(clamp(T*9.99+(st>.5?H*7.:0.),0.,19.)))); return mix(B,A,m); }
        vec4 fx(vec2 uv){ vec2 cs=vec2(max(6.,$cell*uU)); cs.y*=$tall*.01; vec2 g=(uv-.5)*uRes/cs, id=floor(g), f=fract(g)-.5; vec2 at=(id+.5)*cs/uRes+.5; float h=hash(id+$seed+2.);
          float w=$way<.5?h*.72:$way<1.5?(1.-at.y)*.66+at.x*.08:$way<2.5?at.x*.7:length(at-.5)*.9; float N=floor($laps+.5), t=1., st=0., nx=0.; if(uMv>0.&&N>.5){ float q=fract(turn1()-w)/.28; if(q<1.){ float k=q*N; st=N-floor(k); nx=st-1.; t=fract(k); if(floor(k)<.5) st=0.; } }
          if(hash(id*1.9+$seed+5.)<$wrong*.01&&st<.5&&t>=1.) nx=11.; if(t>=1.&&hash(id*2.3+$seed+6.)<$mid*.01){ t=.12+.76*hash(id+77.); st=13.; }
          float G=$gap*.01; vec2 e=abs(f)*cs/cs.x; vec2 half_=.5*cs/cs.x-G*.5; float rr=$round*.0018*2.; vec2 qd=e-half_+rr; float D=length(max(qd,0.))+min(max(qd.x,qd.y),0.)-rr; float px=1.2/cs.x; float in_=smoothstep(px,-px,D); vec2 F=f*cs/(cs-G*cs.x);
          vec3 c; float li=$lit*.01; float y=F.y*2.; if(y>0.){ c=card(id,F,cs,nx,uv); if(t<.5){ float k=cos(t*3.14159265); float yy=y/max(.03,k); if(yy<1.){ c=card(id,vec2(F.x,yy*.5),cs,st,uv)*(1.-.5*li*t*2.*(.4+.6*yy)); } else c*=1.-.45*li*(1.-t*2.); } }
          else { c=card(id,F,cs,t<1.?st:nx,uv); if(t>=.5&&t<1.){ float k=-cos(t*3.14159265); float yy=y/max(.03,k); if(yy>-1.) c=card(id,vec2(F.x,yy*.5),cs,nx,uv)*(1.+.22*li*(1.-k)); else c*=1.-.5*li*(1.-k*.5)*smoothstep(-1.,-k,y); } else if(t<.5) c*=1.-.25*li*t*2.*smoothstep(-1.,0.,y); }
          float hin=abs(f.y)*cs.y/uU; c*=mix(1.,.16,smoothstep(1.3,.5,hin)); c+=.09*li*smoothstep(1.,0.,abs(hin-1.9))*step(f.y,0.); c*=1.-.16*li*smoothstep(.25,0.,F.y)*step(0.,F.y); if(abs(F.x)>.47&&hin<cs.y*.05/uU+1.5) c*=.35; vec3 bg=$col<.5?deep()*.55:vec3(.025); return vec4(clamp(mix(bg,c,in_),0.,1.),1.); }`,
    },
    {
      id: 'tilt', g: 'device', n: ['Espelho de motor', 'Mechanical mirror'],
      p: [
        n('cell', 'Tamanho da peça', 'Tile size', 5, 120, 1, 22, 12, 42),
        s('face', 'Peça', 'Tile', [['Quadrada', 'Square'], ['Redonda', 'Round'], ['Hexágono', 'Hexagon'], ['Carretel de linha', 'Thread spool']], 0),
        s('mat', 'Material', 'Material', [['Madeira', 'Wood'], ['Metal escovado', 'Brushed metal'], ['Cor do tema', 'Theme color'], ['Cor da foto', 'Photo color']], 0),
        r('tilt', 'Quanto inclina', 'How far it tilts', 0, 200, 1, 100, '%', 50, 160),
        r('gap', 'Espaço', 'Gap', 0, 50, 1, 9, '%', 4, 18),
        r('deep', 'Sombra', 'Shadow', 0, 250, 1, 100, '%', 40, 190),
        r('ang', 'De onde vem a luz', 'Light direction', 0, 360, 1, 90, '°'),
        r('wave', 'Onda passando', 'Passing wave', 0, 200, 1, 45, '%', 0, 120),
        r('loose', 'Peça desregulada', 'Loose tiles', 0, 200, 1, 40, '%', 0, 120),
        r('sharp', 'Contraste', 'Contrast', 20, 300, 1, 125, '%', 90, 200),
        swap(), d(),
      ],
      glsl: `float shp(vec2 f){ if($face<.5) return max(abs(f.x),abs(f.y)); if($face>1.5&&$face<2.5){ vec2 a=abs(f); return max(a.y*.8660254+a.x*.5,a.x)*.98; } if($face>2.5) return max(abs(f.x),abs(f.y)*1.02); return length(f); }
        vec4 fx(vec2 uv){ float z=max(4.,$cell*uU); vec2 g=(uv-.5)*uRes/z; vec2 id,f; if($face>1.5&&$face<2.5){ vec2 s=vec2(1.,1.7320508); vec2 a=mod(g,s)-s*.5, b2=mod(g-s*.5,s)-s*.5; f=dot(a,a)<dot(b2,b2)?a:b2; id=g-f; } else { if($face>.5&&$face<1.5){ g.x+=mod(floor(g.y),2.)*.5; } id=floor(g); f=fract(g)-.5; id+=.5; if($face>.5&&$face<1.5) id.x-=mod(floor(g.y),2.)*.5; }
          vec2 at=id*z/uRes+.5; vec3 P=pic(at,$cell*.55); float h=hash(floor(id*2.)+$seed), h2=hash(floor(id*2.)+$seed+7.); float T=clamp((lum(P)-.5)*$sharp*.01+.5,0.,1.); T+=sin(dot(at-.5,vec2(5.,3.))*2.-uPh)*$wave*.0016*step(1e-4,uMv)+(h-.5)*$loose*.0028; T=clamp(T,0.,1.);
          float an=(T-.5)*1.5*$tilt*.01; float R=.5-$gap*.005; vec2 ld=vec2(cos(radians($ang)),sin(radians($ang))); vec2 q=vec2(dot(f,ld),dot(f,vec2(-ld.y,ld.x))); float k=cos(an*.9); vec2 qf=ld*(q.x/max(.35,k))+vec2(-ld.y,ld.x)*q.y; float d1=shp(qf)-R, px=1.3/z; float m=smoothstep(px,-px,d1); float sl=.13*$deep*.01*(1.15-T); float sh=smoothstep(.09,-.05,shp(f+ld*sl)-R)*min(1.,$deep*.008);
          vec3 base; vec2 gr=rot(floor(h*4.)*1.5707963)*qf; if($mat<.5){ float ring=noise(vec2(gr.x*3.+h*40.,gr.y*21.+h2*30.)+noise(gr*4.+h*9.)*2.2); base=mix(vec3(.63,.4,.2),vec3(.86,.64,.39),ring*.75+h*.3); base*=.92+.12*noise(gr*vec2(9.,80.)+h*7.); } else if($mat<1.5){ float br=noise(vec2(gr.x*2.+h*9.,gr.y*70.)); base=vec3(.66,.69,.72)*(.86+.28*br); } else if($mat<2.5) base=ink(.02+.96*floor(h*float(max(1,uRn)))/float(max(1,uRn))); else base=P/max(.3,lum(P)+.25)*.78;
          float L=.5+.5*sin(an+.05)*1.; float li=mix(.1,1.24,smoothstep(0.,1.,L*.5+T*.5)); li*=1.+dot(qf,ld)*.55; if($face>2.5){ li*=.72+.4*sqrt(max(0.,1.-4.*qf.x*qf.x)); li*=.86+.2*step(.5,fract(qf.y*15.)); if(abs(qf.y)>R-.07) li*=.55; } if($mat>.5&&$mat<1.5) li+=pow(max(0.,1.-abs(q.x*2.2-(T-.62)*3.)),4.)*.75*T; vec3 c=base*li; float ed=smoothstep(-.045,0.,d1)*smoothstep(-.1,.4,dot(normalize(qf+1e-4),ld)); c+=ed*.24*T; c*=1.-.45*smoothstep(-.05,0.,d1)*smoothstep(.1,-.5,dot(normalize(qf+1e-4),ld));
          vec3 bg=($mat<.5?vec3(.085,.055,.035):$mat<1.5?vec3(.05,.055,.06):deep()*.5)*(1.-.85*sh); return vec4(clamp(mix(bg,c,m),0.,1.),1.); }`,
    },
    {
      id: 'blades', g: 'device', n: ['Hélice de LED', 'LED fan'],
      p: [
        n('fans', 'Hélices na largura', 'Fans across', 1, 8, 1, 1, 1, 3),
        n('arms', 'Pás', 'Blades', 1, 8, 1, 2, 2, 5),
        n('leds', 'LEDs por pá', 'LEDs per blade', 8, 160, 1, 56, 34, 90),
        n('slots', 'Fatias por volta', 'Slices per turn', 24, 720, 2, 230, 120, 420),
        r('fade', 'Rastro some', 'Trail fades', 0, 100, 1, 42, '%', 15, 80),
        r('blade', 'Pá aparecendo', 'Blade showing', 0, 100, 1, 55, '%', 0, 90),
        r('glow', 'Glow', 'Glow', 0, 300, 1, 100, '%', 40, 200),
        r('cut', 'Preto some', 'Blacks vanish', 0, 100, 1, 16, '%', 4, 34),
        r('slip', 'Fora de sincronia', 'Out of sync', 0, 100, 1, 6, '%', 0, 34),
        n('laps', 'Voltas no loop', 'Turns per loop', 0, 12, 1, 2, 1, 4),
        r('ang', 'Posição da pá', 'Blade position', 0, 360, 1, 35, '°'),
        paint(1), swap(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float N=max(1.,$fans); vec2 p=(uv-.5)*uRes/uRes.x*N; float rows=max(1.,floor(uRes.y/uRes.x*N*1.04+.02)); if(N<1.5) p=field(uv); vec2 id=N<1.5?vec2(0.):vec2(floor(p.x+N*.5),clamp(floor(p.y+rows*.5),0.,rows-1.)); vec2 o=N<1.5?vec2(0.):vec2(id.x-N*.5+.5,id.y-rows*.5+.5); vec2 q=p-o; float R=N<1.5?.49:.5, r=length(q)/R, a=atan(q.y,q.x+1e-6)/6.2831853; vec3 bg=deep()*.35; if(uRn<1) bg=vec3(.01);
          float h=hash(id+$seed); float A0=$ang/360.+floor($laps+.5)*turn1()*(mod(id.x+id.y,2.)<.5?1.:-1.)+h*step(1.5,N); float dir=mod(id.x+id.y,2.)<.5?1.:-1.; float M=max(1.,$arms), S_=floor($slots), L=floor($leds);
          float ri=(floor(r*L)+.5)/L, ai=(floor(a*S_)+.5)/S_; float jit=(hash(vec2(floor(ai*M*3.),h+$seed))-.5)*$slip*.0016; vec2 at=o+vec2(cos((ai+jit)*6.2831853),sin((ai+jit)*6.2831853))*ri*R; vec2 u=N<1.5?unfield(at):at*uRes.x/uRes/N+.5; float off=step(0.,min(min(u.x,u.y),min(1.-u.x,1.-u.y))); vec3 P=pic(u,max(1.,min(uRes.x,uRes.y)/uU*R/N/L*.7)); float T=smoothstep($cut*.01,$cut*.01+.3,lum(P)); vec3 c=$col<.5?inkAt(clamp(lum(P)*1.15,0.,1.)):P; c=pow(max(c,0.),vec3(1.12))*T*off;
          float age=fract((A0-a)*dir*M); float al=mix(1.,exp(-age*3.6),$fade*.01); float fx_=(fract(r*L)-.5), ax=(fract(a*S_)-.5)*6.2831853*r*L/S_; float dot_=smoothstep(.62,.12,length(vec2(fx_,ax*min(1.,1.4))))*1.35; float big=min(uRes.x,uRes.y)*R/N/L; dot_=mix(.92,dot_,smoothstep(1.5,4.,big)); float in_=step(r,1.)*step(.045,r);
          float G=$glow*.01; vec3 o_=bg+c*al*dot_*in_*(1.+.35*G)+pic(u,18.)*T*al*in_*G*.13; float w=abs((fract((a-A0)*M+.5)-.5)/M*6.2831853*r); float bl=smoothstep(.03,.022,w)*step(r,1.); float B=$blade*.01; o_=mix(o_,vec3(.045,.05,.055)+.05*smoothstep(.02,.0,abs(w-.018)),bl*B); vec3 hot=c*1.5+.25*lite(); o_+=bl*B*smoothstep(.36,.1,length(vec2(fx_,w*L)))*hot*G; float hub=smoothstep(.062,.056,r); o_=mix(o_,vec3(.09)+.1*smoothstep(.02,.06,r),hub*max(B,.4)); o_+=exp(-max(0.,r-1.)*16.)*step(1.,r)*G*.05*c; return vec4(clamp(o_,0.,1.),1.); }`,
    },
    {
      id: 'lenti', g: 'device', n: ['Lenticular', 'Lenticular'],
      p: [
        n('cell', 'Largura da lente', 'Lens width', 2, 80, 1, 11, 6, 24),
        s('other', 'A segunda imagem', 'The second image', [['Negativo', 'Negative'], ['Cores do tema', 'Theme colors'], ['Espelhada', 'Mirrored'], ['Zoom no meio', 'Zoomed in'], ['Só o relevo', 'Depth only']], 1),
        r('view', 'De onde você olha', 'Where you look from', -100, 100, 1, 0, '%', -60, 60),
        r('go', 'Balança no loop', 'Rocks in the loop', 0, 200, 1, 80, '%', 30, 130),
        r('bend', 'Força da lente', 'Lens strength', 0, 200, 1, 100, '%', 50, 160),
        r('deep', 'Profundidade', 'Depth', 0, 300, 1, 100, '%', 30, 200),
        r('hard', 'Troca seca', 'Hard switch', 0, 100, 1, 55, '%', 20, 95),
        r('gloss', 'Brilho do plástico', 'Plastic shine', 0, 200, 1, 80, '%', 30, 150),
        r('aber', 'Aberração cromática', 'Chromatic aberration', 0, 300, 1, 70, '%', 0, 200),
        r('ang', 'Ângulo', 'Angle', 0, 180, 1, 0, '°', 0, 180), swap(), d(),
      ],
      glsl: `vec3 two(vec2 u,float side){ if($other<.5) return 1.-SL(u,0.).rgb; if($other<1.5) return inkAt(clamp((lum(SL(u,0.).rgb)-.5)*1.25+.5,0.,1.)); if($other<2.5) return SL(vec2(1.-u.x,u.y),0.).rgb.gbr; if($other<3.5) return SL((u-.5)*.42+.5,0.).rgb; return SL(u,0.).rgb; }
        vec4 fx(vec2 uv){ float A=radians($ang); float z=max(2.,$cell*uU); vec2 p=rot(A)*((uv-.5)*uRes); float g=p.x/z+hash(vec2($seed,1.)), l=fract(g)-.5; float v=$view*.01+(uMv>0.?sin(uPh)*$go*.01:0.); float dv=l*2.*$bend*.01; float V=v+dv*.75+(dot(uv-.5,vec2(cos(A),-sin(A))))*.55; vec2 ax=(rot(-A)*vec2(1.,0.))*min(uRes.x,uRes.y)/uRes; vec3 c; float H=shade(uv,9.)-.45;
          for(int i=0;i<3;i++){ float W=V+(float(i)-1.)*$aber*.0011; vec2 o=ax*W*H*$deep*.00042-ax*l*z*.6/min(uRes.x,uRes.y); vec2 u=clamp(uv+o,.001,.999); float m=smoothstep(-.5+.49*$hard*.01,.5-.49*$hard*.01,W); c[i]=mix(SL(u,0.).rgb[i],two(u,W)[i],m); }
          float sm=smoothstep(3.,7.,z); float G=$gloss*.01; c*=1.-.42*G*sm*pow(abs(l*2.),3.); c+=G*sm*.32*exp(-pow((l-.2+v*.16)*9.,2.))*(.35+lum(c)); c+=G*.07*exp(-pow((V)*3.,2.)); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'disc', g: 'device', n: ['TV mecânica', 'Mechanical TV'],
      p: [
        n('lines', 'Linhas', 'Lines', 8, 160, 1, 32, 22, 70),
        r('bow', 'Curva das linhas', 'Line curve', -200, 200, 1, 100, '%', 40, 160),
        r('lit', 'Força da lâmpada', 'Lamp strength', 20, 300, 1, 120, '%', 80, 190),
        r('fat', 'Luz engorda a linha', 'Light fattens the line', 0, 200, 1, 100, '%', 40, 170),
        r('slip', 'Imagem escorrega', 'Picture slips', 0, 200, 1, 50, '%', 0, 130),
        r('bar', 'Faixa passando', 'Passing band', 0, 200, 1, 70, '%', 20, 140),
        r('dust', 'Chiado', 'Noise', 0, 200, 1, 60, '%', 20, 140),
        b('frame', 'Janela do aparelho', 'Set window', 1),
        r('ang', 'Ângulo', 'Angle', 0, 360, 1, 0, '°'),
        paint(2, ['Neon laranja', 'Orange neon']), swap(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 p=rot(radians($ang))*field(uv); float k=$bow*.0042; vec2 q=p; q.x+=k*(p.y*p.y-.08)*(1.+p.x*.5); float N=$lines; float v=(q.x+.5)*N, id=floor(v), f=fract(v)-.5; float t1=turn1(); float sl=(noise(vec2(id*.35,floor(t1*24.)+$seed))-.5)*$slip*.0009+sin(id*.21+uPh)*$slip*.00025; vec2 at=vec2((id+.5)/N-.5,p.y+sl); at.x-=k*(at.y*at.y-.08); vec2 u=unfield(rot(-radians($ang))*at); float T=shade(u,900./N*.42); T=clamp((T-.42)*1.45+.5,0.,1.2); vec3 P=pic(u,900./N*.4);
          float w=mix(.44,.1+.42*T,min(1.,$fat*.01)); w*=1.+max(0.,$fat*.01-1.)*T*.4; float a=smoothstep(w+.09,w-.09,abs(f)); float y=p.y*uRes.y/uU*.5; float nz=(hash(vec2(id+$seed,floor(y)+floor(t1*24.)*13.))-.5)*$dust*.006; float I=pow(max(0.,T+nz),1.35)*$lit*.01*a; float br=fract(p.y*.5+.5-t1); I*=1.-$bar*.006*exp(-pow((br-.5)*7.,2.)); I*=.86+.14*hash(vec2(id,floor(t1*24.)));
          vec3 A,B; if($col<.5){ B=deep()*.4; vec3 z=inkAt(clamp(I*.95,0.,1.)); vec3 c=B+(z-B)*clamp(I*1.5,0.,1.); A=c; } else if($col<1.5){ B=vec3(.01); A=B+P/max(.2,lum(P))*I*.8; } else { B=vec3(.03,.008,.004); A=B+vec3(1.,.31,.07)*I*1.1+vec3(1.,.75,.4)*pow(max(0.,I-.55),1.6); }
          if($frame>.5){ vec2 e=abs(p)-vec2(.44,.44); float D=length(max(e+.05,0.))-.05+min(max(e.x+.05,e.y+.05),0.); A=mix(A*(1.-.5*smoothstep(-.12,0.,D)),B*.6+.012*smoothstep(.02,0.,abs(D-.012)),smoothstep(-.002,.002,D)); A+=exp(-max(0.,D)*18.)*step(0.,D)*($col>1.5?vec3(1.,.31,.07):lite())*.05; } return vec4(clamp(A,0.,1.),1.); }`,
    },
    {
      id: 'laser', g: 'device', n: ['Show de laser', 'Laser show'],
      p: [
        s('how', 'O laser desenha', 'The laser draws', [['O contorno', 'The outline'], ['Curvas de nível', 'Contour lines'], ['Os dois', 'Both']], 2),
        n('levels', 'Quantas curvas', 'How many contours', 1, 24, 1, 5, 3, 10),
        r('size', 'Detalhe', 'Detail', 10, 500, 1, 100, '%', 55, 220),
        r('fat', 'Espessura', 'Thickness', 10, 500, 1, 100, '%', 60, 220),
        r('glow', 'Glow', 'Glow', 0, 400, 1, 120, '%', 60, 240),
        r('beam', 'Feixes na fumaça', 'Beams in the smoke', 0, 300, 1, 100, '%', 0, 170),
        r('x', 'Lado do projetor', 'Projector across', -100, 100, 1, 0, '%', -60, 60),
        r('y', 'Altura do projetor', 'Projector height', -150, 150, 1, -80, '%', -110, 110),
        r('smoke', 'Fumaça', 'Smoke', 0, 200, 1, 100, '%', 30, 160),
        r('scan', 'Espelho varrendo', 'Sweeping mirror', 0, 200, 1, 60, '%', 0, 140),
        r('shake', 'Linha tremendo', 'Shaky line', 0, 300, 1, 40, '%', 0, 160),
        paint(0), back(), swap(), d(),
      ],
      glsl: `float ton(vec2 u){ return shade(u,5.*$size*.01); }
        // força da linha num ponto, e de que nível ela é
        vec2 line(vec2 u,float W){ vec2 e=vec2(W)/uRes; float a=ton(u), dx=ton(u+vec2(e.x,0.))-ton(u-vec2(e.x,0.)), dy=ton(u+vec2(0.,e.y))-ton(u-vec2(0.,e.y)); float g=length(vec2(dx,dy))/(2.*W)+1e-6; float o=0.,lv=a; float w=.75*uU*$fat*.01;
          if($how>.5){ float N=$levels; float v=a*N; float d=abs(fract(v)-.5)/(g*N); o=max(o,exp(-d*d/(w*w*1.6))*smoothstep(.0009,.0032,g*uU)); lv=(floor(v)+.5)/N; }
          if($how<.5||$how>1.5){ vec2 n=vec2(dx,dy)/(length(vec2(dx,dy))+1e-6); float s=W*1.6; vec2 k=n*s/uRes; float gp=abs(ton(u+k*2.)-ton(u)), gm=abs(ton(u)-ton(u-k*2.)); float pk=smoothstep(.035,.11,(gp+gm)*.5)*pow(clamp(1.-abs(gp-gm)/(gp+gm+1e-5),0.,1.),5./max(.3,$fat*.01)); o=max(o,pk); } return vec2(o,lv); }
        vec4 fx(vec2 uv){ vec2 q=uv; if($shake>0.){ float k=floor(turn1()*24.); q+=(vec2(noise(uv*31.+k*3.1),noise(uv*31.+40.+k*2.3))-.5)*$shake*.00006*uU*10./min(uRes.x,uRes.y)*60.; } float W=max(1.5,2.2*uU*sqrt($size*.01)); vec2 l=line(q,W); vec2 src=vec2($x,$y)*.005+.5; vec2 dir=uv-src; float an=atan(dir.y*uRes.y,dir.x*uRes.x)/6.2831853; float sw=1.-$scan*.005*(.5+.5*cos(6.2831853*(an*9.+hash(vec2(floor(l.y*20.),$seed))-turn1()*2.))); vec3 cl=$col<.5?inkAt(fract(l.y*1.3+.15)):pic(uv,6.)/max(.22,lum(pic(uv,6.)))*.8; cl=mix(cl,cl/max(.3,max(cl.r,max(cl.g,cl.b))),.75);
          vec3 bg=ground(uv)*($back>.5?.45:1.); vec3 o=bg+cl*l.x*sw*1.25+l.x*l.x*sw*.6; float G=$glow*.01; if(G>0.){ float g=0.; for(int i=0;i<10;i++){ float f=float(i), a=f*2.39996, r=(2.5+f*2.1)*uU*1.5; vec2 u=uv+vec2(cos(a),sin(a))*r/uRes; g+=line(u,W).x/(1.+f*.55); } o+=cl*g*.17*G*sw; }
          float B=$beam*.01; if(B>0.){ float acc=0.; vec3 tn=vec3(0.); float j=hash(floor(uv*uRes)); for(int i=0;i<14;i++){ float t=1.+(float(i)+j)*.17; vec2 u=src+dir*t; if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))<0.) break; float v=line(u,W*2.6).x; acc+=v; } vec2 sm=field(uv)*3.; float lp=uPh; float fg=.35+1.3*fb2(sm+vec2(cos(lp),sin(lp))*.35*step(1e-4,uMv)); o+=cl*acc/14.*B*2.6*mix(1.,fg,min(1.,$smoke*.01))*sw*exp(-length(dir)*.8); } float F=$smoke*.01; o+=(lite()*.6+cl*.4)*fb2(field(uv)*2.2+3.)*exp(-length(dir*vec2(1.,.8))*2.1)*.13*F*min(1.,B+.2); return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'drones', g: 'device', n: ['Show de drones', 'Drone show'],
      p: [
        n('cell', 'Distância entre drones', 'Drone spacing', 5, 80, 1, 12, 9, 24),
        s('pick', 'Onde eles param', 'Where they hold', [['No claro', 'On the lights'], ['No contorno', 'On the outline'], ['No escuro', 'On the darks']], 1),
        r('cut', 'Quantos drones', 'How many drones', 0, 100, 1, 55, '%', 30, 80),
        r('size', 'Tamanho da luz', 'Light size', 10, 400, 1, 100, '%', 60, 190),
        r('glow', 'Glow', 'Glow', 0, 300, 1, 100, '%', 40, 200),
        r('drift', 'Balança no ar', 'Drifts in the air', 0, 300, 1, 70, '%', 20, 150),
        r('blink', 'Pisca', 'Blinks', 0, 100, 1, 25, '%', 0, 70),
        r('deep', 'Uns mais longe', 'Some farther away', 0, 100, 1, 45, '%', 10, 90),
        r('water', 'Reflexo na água', 'Reflection on water', 0, 60, 1, 0, '%', 0, 34),
        r('sky', 'Céu', 'Sky', 0, 200, 1, 80, '%', 20, 150),
        paint(1), swap(), d(),
      ],
      glsl: `vec3 fleet(vec2 uv){ float z=max(3.,$cell*uU); vec2 g=(uv-.5)*uRes/z, b=floor(g); vec3 o=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=b+vec2(float(x),float(y)); float h=hash(id+$seed), h2=hash(id+$seed+5.); vec2 at=(id+.5)*z/uRes+.5; if(min(min(at.x,at.y),min(1.-at.x,1.-at.y))<0.) continue; vec3 P=pic(at,$cell*.6); float T=lum(P); if($pick>.5&&$pick<1.5){ vec2 e=z*.8/uRes; T=clamp(length(vec2(shade(at+vec2(e.x,0.),$cell*.5)-shade(at-vec2(e.x,0.),$cell*.5),shade(at+vec2(0.,e.y),$cell*.5)-shade(at-vec2(0.,e.y),$cell*.5)))*4.2,0.,1.); } else if($pick>1.5) T=1.-T; if(T<1.02-$cut*.01+(h2-.5)*.16) continue;
            vec2 c=id+.5+(vec2(h,h2)-.5)*.34*min(1.,$drift*.02)+vec2(sin(uPh+h*6.283),cos(uPh+h2*6.283))*$drift*.0016*step(1e-4,uMv); float dp=mix(1.,.35+.65*hash(id+$seed+11.),$deep*.01); float d1=length(g-c)*z/uU; float s=1.75*$size*.01*dp*sqrt($cell/13.); float bl=1.-$blink*.01*step(.72,fract(h*7.+turn1()*3.))*.85; vec3 cl=$col<.5?inkAt(.15+.85*fract(h*.35+T*.7)):P; cl/=max(.35,max(cl.r,max(cl.g,cl.b))); o+=bl*dp*(mix(cl,vec3(1.),.55)*smoothstep(s*1.35,s*.4,d1)+cl*$glow*.01*(.75*exp(-d1*d1/(s*s*5.))+.2*exp(-d1/(s*2.6)))); } return o; }
        vec4 fx(vec2 uv){ float wl=$water*.01; vec3 sk=mix(uBg*.5+deep()*.3,mix(uBg,inkAt(.5),.2),pow(1.-uv.y,2.4)*.9)*$sky*.01; vec2 u=uv; float inW=0.; if(wl>0.){ if(uv.y<wl){ inW=(wl-uv.y)/wl; u.y=wl+(wl-uv.y)*1.; u.x+=(noise(vec2(uv.x*7.,uv.y*uRes.y/uU*.16+cos(uPh)))-.5)*.035*inW+(noise(vec2(uv.x*40.,uv.y*uRes.y/uU*.4+sin(uPh)*2.))-.5)*.02*inW; } } vec3 o=fleet(u); if(inW>0.){ o=(o+fleet(u+vec2(0.,.008))+fleet(u-vec2(0.,.008)))*.26*(1.-inW*.6); sk*=.55; } o+=sk; if(wl>0.) o+=lite()*.05*exp(-abs(uv.y-wl)*uRes.y/uU*.5); return vec4(clamp(o,0.,1.),1.); }`,
    },
  ].map((e) => (e.id === 'laser' ? { ...e, glsl: 'float fb2(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.3; a*=.5; } return s; }\n' + e.glsl } : e)).map(make);
};
