// O que só existia nas outras abas: Revelar (Textura), Reflexo e Chapado (Objeto)
// e os desenhos de ilusão (Labirinto). Aqui valem pra qualquer foto ou camada.
import { keyed } from './effects-make.js';

export const TABS = ({ r, n, s, b, d }) => {
  const all = [
    {
      id: 'reveal', g: 'kata', n: ['Revelar em formas', 'Reveal in shapes'], icons: true, ramp: 'order',
      p: [
        n('count', 'Formas no lado maior', 'Shapes on the long side', 3, 160, 1, 26, 12, 60),
        r('show', 'Quanto aparece', 'How much shows', 0, 100, 1, 58, '%', 35, 80),
        r('low', 'Mínimo em movimento', 'Least shown in motion', 0, 100, 1, 0, '%', 0, 40),
        s('kind', 'Ordem', 'Order', [['Do centro', 'From center'], ['Varredura', 'Sweep'], ['Pelo tom', 'By tone'], ['Sorteada', 'Random']], 0),
        r('ang', 'Direção', 'Direction', 0, 360, 1, 30, '°', 0, 360),
        r('soft', 'Faixa de transição', 'Transition width', 1, 200, 1, 70, '%', 30, 120),
        r('mess', 'Ordem bagunçada', 'Scrambled order', 0, 200, 1, 30, '%', 0, 90),
        b('one', 'Uma forma só', 'One shape only', 0),
        s('back', 'No vazio', 'In the gaps', [['Cor do fundo', 'Background color'], ['A foto escura', 'Dark photo'], ['Outra cor do tema', 'Another theme color']], 0),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      show: { ang: (v) => v.kind === 1, order: (v) => v.back === 2 },
      glsl: `vec4 fx(vec2 uv){ float K=$count, M=max(uRes.x,uRes.y); vec2 L=uRes/M*K, off=(L-floor(L+.5))*.5, P=uv*L-off, id=floor(P), f=P-id; vec2 at=(id+.5+off)/L; vec3 c=S(uv).rgb; int k=int($kind+.5); float o; vec2 q=(at-uC)*uRes/M;
        if(k==0) o=length(q)*1.5; else if(k==1){ vec2 e=vec2(cos(radians($ang)),sin(radians($ang))); o=dot(at-.5,e)/(abs(e.x)+abs(e.y))+.5; } else if(k==2) o=1.-lum(SL(clamp(at,0.,1.),log2(max(1.,M/K))).rgb); else o=hash(id+$seed);
        o=clamp(mix(o,hash(id+$seed+3.),min(1.,$mess*.005)),0.,1.); float w=max(.01,$soft*.01), pr=uMv>0.?mix($low*.01,1.04,smoothstep(0.,1.,.5-.5*cos(uPh))):$show*.01; float g=clamp((pr*(1.+w)-o)/w,0.,1.);
        vec3 back=$back<.5?uBg:$back<1.5?c*.16:uRamp[min(1,max(0,uRn-1))]; if(g>=.999) return vec4(c,1.); if(g<=.001) return vec4(back,1.);
        int ic=$one>.5?int(mod($seed,float(max(1,uIn)))):int(hash(id+$seed+9.)*float(max(1,uIn))); vec2 z=(f-.5)/max(.02,g*1.02)+.5; float D=max(abs(z.x-.5),abs(z.y-.5))-.5; float m=smoothstep(.02,-.02,icon(vec2(z.x,1.-z.y),ic)-mix(uCov[ic],1.02,smoothstep(.72,1.,g)))*step(D,0.); return vec4(mix(back,c,m),1.); }`,
    },
    {
      id: 'reflect', g: 'repeat', n: ['Reflexo no chão', 'Floor reflection'],
      p: [
        r('line', 'Altura do chão', 'Floor height', 0, 100, 1, 34, '%', 22, 48),
        r('amt', 'Força', 'Strength', 0, 100, 1, 80, '%', 50, 100),
        r('fade', 'Onde some', 'Fades out at', 5, 200, 1, 100, '%', 50, 150),
        n('cut', 'Listras', 'Stripes', 0, 80, 1, 0, 0, 30),
        r('wave', 'Água mexendo', 'Moving water', 0, 1000, 1, 40, '%', 0, 200),
        r('blur', 'Blur', 'Blur', 0, 300, 1, 30, '%', 0, 120),
        r('gap', 'Vão até o chão', 'Gap to the floor', 0, 100, 1, 0, '%', 0, 12),
        s('floor', 'Cor do chão', 'Floor color', [['Fundo do tema', 'Theme background'], ['Preto', 'Black'], ['Branco', 'White'], ['Da imagem', 'From image']], 0),
      ],
      glsl: `vec4 fx(vec2 uv){ float H=$line*.01; if(uv.y>=H) return vec4(S(uv).rgb,1.); float t=(H-uv.y)/max(.001,H), y=H-uv.y; vec3 fl=$floor<.5?uBg:$floor<1.5?vec3(.012):$floor<2.5?vec3(1.):SL(vec2(uv.x,.02),5.).rgb;
        float y2=y*(1.+.0*t)+$gap*.003; float w=$wave*.00008*(.3+t)*(sin(y*190.*(1.-t*.4)+uPh)+.6*sin(y*87.+uv.x*9.-TURN*uPh)); vec2 u=vec2(uv.x+w,H+y2+w*.6); u=1.-abs(mod(u,2.)-1.); vec3 c=SL(u,log2(1.+$blur*.09*(.25+t)*uU)).rgb; if($blur>0.){ vec2 e=vec2($blur*.00003*(.25+t),0.); c=(c+SL(u+e*3.,log2(1.+$blur*.09*(.25+t)*uU)).rgb+SL(u-e*3.,log2(1.+$blur*.09*(.25+t)*uU)).rgb)/3.; }
        float a=$amt*.01*(1.-smoothstep(0.,$fade*.01,t)); if($cut>0.){ float s=t*$cut; a=$amt*.01*step(fract(s),1.-clamp(t/($fade*.01),0.,1.)); } if(y<$gap*.0006) a=0.; return vec4(mix(fl,c,a),1.); }`,
    },
    {
      id: 'flatink', g: 'kata', n: ['Chapado com contorno', 'Flat color with outline'], mip: true, ramp: 'order',
      p: [
        s('by', 'Escolhe a cor', 'Picks the color', [['Mais parecida', 'Closest one'], ['Pelo tom', 'By tone']], 0),
        r('calm', 'Áreas lisas', 'Smooth areas', 0, 400, 1, 90, '%', 40, 220),
        r('line', 'Linha', 'Line', 0, 400, 1, 100, '%', 0, 220),
        s('ink', 'Cor da linha', 'Line color', [['Fundo do tema', 'Theme background'], ['Preto', 'Black'], ['Branco', 'White']], 0),
        r('con', 'Contraste antes', 'Contrast before', -50, 200, 1, 20, '%', 0, 80),
        r('photo', 'Sombra da foto', 'Photo shading', 0, 100, 1, 0, '%', 0, 40),
        b('bg', 'Usa a cor do fundo', 'Use the background color', 1),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      glsl: `vec3 look(vec2 u){ float l=log2(1.+$calm*.07*uU); vec2 e=exp2(l)*.7/uRes; vec3 c=(SL(u+e*vec2(.4,1.),l).rgb+SL(u+e*vec2(-1.,.4),l).rgb+SL(u+e*vec2(-.4,-1.),l).rgb+SL(u+e*vec2(1.,-.4),l).rgb)*.25; return clamp((c-.5)*(1.+$con*.01)+.5,0.,1.); }
        int idx(vec2 u){ vec3 c=look(u); int N=max(1,uRn); if($by>.5){ int T=N+($bg>.5?1:0); int k=int(clamp(lum(c)*(1.+.12*uMv*sin(uPh)),0.,.999)*float(T)); return $bg>.5?k-1:k; } int k=0; float m=9.; if($bg>.5){ m=distance(c,uBg); k=-1; } for(int i=0;i<8;i++){ if(i>=N) break; float q=distance(c,uRamp[i]); if(q<m){ m=q; k=i; } } return k; }
        vec4 fx(vec2 uv){ int k=idx(uv); vec3 o=k<0?uBg:uRamp[k]; o*=mix(1.,.35+1.1*lum(S(uv).rgb),$photo*.01); if($line>0.){ float R=$line*.022*uU, h=0.; for(int i=0;i<10;i++){ float a=float(i)*.6283; h+=idx(uv+vec2(cos(a),sin(a))*R/uRes)!=k?1.:0.; } o=mix(o,$ink<.5?uBg:$ink<1.5?vec3(.02):vec3(1.),smoothstep(.2,2.2,h)); } return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'optic', g: 'make', n: ['Ilusão de ótica', 'Optical illusion'], mip: true, ramp: 'order',
      p: [
        s('kind', 'Desenho', 'Pattern', [['Linhas tortas', 'Crooked lines'], ['Espiral falsa', 'False spiral'], ['Chão sem fim', 'Endless floor'], ['Poço no grid', 'Grid well'], ['Explosão de barras', 'Burst of bars'], ['Leques de linha', 'Line fans'], ['Cubos', 'Cubes'], ['Trama amassada', 'Crumpled weave']], 0),
        n('count', 'Quantidade', 'Quantity', 2, 120, 1, 14, 8, 30),
        r('amt', 'Força da ilusão', 'Illusion strength', 0, 300, 1, 100, '%', 60, 180),
        r('duty', 'Claro e escuro', 'Light and dark', 5, 95, 1, 50, '%', 35, 65),
        r('pull', 'Segue a foto', 'Follows the photo', 0, 200, 1, 70, '%', 0, 130),
        r('turn', 'Rotação', 'Rotation', -180, 180, 1, 0, '°', -45, 45),
        s('col', 'Cores', 'Colors', [['Duas cores do tema', 'Two theme colors'], ['Todas do tema', 'All theme colors'], ['Da foto', 'From the photo']], 1, [0, 1, 1, 2]),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d(),
      ],
      show: { seed: (v) => v.kind >= 4 },
      glsl: `// só as cores que aparecem no fundo
        int seen(){ int m=0; for(int j=0;j<8;j++){ if(j>=uRn) break; if(distance(uRamp[j],uBg)>.12) m++; } return max(1,m); }
        vec3 inkAt(int q){ int k=q; for(int j=0;j<8;j++){ if(j>=uRn) break; if(distance(uRamp[j],uBg)>.12){ if(k==0) return uRamp[j]; k--; } } return uRamp[0]; }
        float sq(float x,float w){ float f=fract(x), e=max(.0008,fwidth(x)); e=min(e,.5); return smoothstep(0.,e,f)-smoothstep(w,w+e,f); }
        vec4 fx(vec2 uv){ vec2 p=rot(radians($turn))*Q(uv); float N=$count, A=$amt*.01, T=TURN*uPh/6.2831853, l=lum(SL(uv,log2(max(1.,max(uRes.x,uRes.y)/N*.22))).rgb), w=clamp($duty*.01+(l-.5)*$pull*.009,.03,.97), v=0., c=0., sh=1.; int k=int($kind+.5), M=seen(); float go=T*float(M)*2.;
          if(k==0){ float y=p.y*N, r0=floor(y); float o=(mod(r0,4.)<1.5?mod(r0,4.):4.-mod(r0,4.))*.25*A+(mod(r0,2.)*2.-1.)*T; v=sq(p.x*N*.5+o,w); c=r0; float m=.5-abs(fract(y)-.5); sh=smoothstep(.02,.06,m)*.5+.5; }
          else if(k==1){ float a=atan(p.y,p.x+1e-6)/6.2831853, R=log(max(.002,length(p)))*N*.42, r0=floor(R); float s=floor(N*1.8+.5); v=sq(a*s+T*3.+(fract(R)-.5)*1.1*A+mod(r0,2.)*.5,w); c=r0; float m=.5-abs(fract(R)-.5); sh=mix(.45,1.,smoothstep(.0,.09,m)); }
          else if(k==2){ float h=p.y+.0001; float z=.32/max(.004,abs(h)); vec2 q=vec2(p.x*z*N*.22*A,z*N*.09-go); float e=min(1.,fwidth(q.y)); v=abs(step(.5,1.-sq(q.x*.5,w))-step(.5,1.-sq(q.y*.5,.5))); v=mix(v,.5,smoothstep(.35,1.,e)); c=floor(q.y)+(h<0.?0.:3.); sh=smoothstep(.0,.16,abs(h))*.8+.2; }
          else if(k==3){ float d0=length(p); vec2 q=p*(1.+A*.055/(.02+d0*d0)); q=rot(A*.09/(.12+d0))*q; q*=N; q+=vec2(0.,go*.5); float t=.5*w*.5; vec2 e=fwidth(q); vec2 g=abs(fract(q)-.5); v=max(smoothstep(.5-t-e.x,.5-t,g.x),smoothstep(.5-t-e.y,.5-t,g.y)); v=mix(v,t*3.,smoothstep(.5,1.4,max(e.x,e.y))); c=floor(q.x)+floor(q.y); sh=smoothstep(.0,.3,d0)*.75+.25; }
          else if(k==4){ float a=atan(p.y,p.x+1e-6)/6.2831853, R=length(p)*N*.7, r0=floor(R); float s=floor(N*1.4+.5)*1.; v=sq(a*s+(hash(vec2(r0,$seed))-.5)*A*1.4+(mod(r0,2.)*2.-1.)*T,w); c=r0; }
          else if(k==5){ vec2 q=p*N*.36, id=floor(q), f=q-id; float h=floor(hash(id+$seed)*4.); if(h==1.) f=vec2(1.-f.x,f.y); else if(h==2.) f=vec2(f.x,1.-f.y); else if(h==3.) f=1.-f; float a=atan(f.y,f.x+1e-6)/1.5707963; v=sq(a*floor(3.+5.*A)+T,w)*step(.02,length(f)); c=h+id.x; }
          else if(k==6){ vec2 q=p*N*.55; float s3=1.7320508; vec2 r1=vec2(1.,s3), h=r1*.5, a=mod(q,r1)-h, b=mod(q-h,r1)-h, g=dot(a,a)<dot(b,b)?a:b; vec2 id=q-g; float an=atan(g.x,g.y+1e-6)/6.2831853+.5+1./6.; float side=floor(fract(an+T/1.)*3.); v=1.; float t=side<.5?1.:side<1.5?.62:.3; sh=mix(1.,t,min(1.,A)); sh*=.55+.9*mix(.5,l,min(1.,$pull*.01)); c=floor(hash(floor(id*2.+.5)+$seed)*8.); }
          else { vec2 z=p*3.; vec2 d2=vec2(noise(z+$seed*3.)-.5,noise(z+40.+$seed*3.)-.5)*.16*A; d2+=vec2(sin(uPh),cos(uPh))*.004*uMv; vec2 q=(p+d2)*N*.5, id=floor(q); float o=mod(id.x+id.y,2.); v=sq((o<.5?q.x:q.y)*4.,w); c=id.x+id.y*3.; vec2 f=fract(q); float m=o<.5?f.x:f.y; sh=.55+.45*sqrt(max(0.,1.-pow(abs(m-.5)*2.,3.))); }
          vec3 ink=$col<.5?inkAt(0):$col<1.5?inkAt(int(mod(c+840.,float(M)))):S(uv).rgb*1.12; return vec4(clamp(mix(uBg,ink*sh,clamp(v,0.,1.)),0.,1.),1.); }`,
    },
  ];
  for (const e of all) e.glsl = keyed(e);
  return all;
};
