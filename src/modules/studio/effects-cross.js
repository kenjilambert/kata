// Cruzamentos: técnica conhecida de estragar imagem somada com o que só o Kata
// tem (as formas do Azulejo, as cores do tema, o pontilhado).
import { HIST_GLSL } from './grain.js';
import { COMB, keyed } from './effects-make.js';

const MIR = 'vec4 MR(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); }';
// a forma dentro da casa: devolve se o ponto está nela
const SHAPE = `bool inShape(vec2 g,float h,float turn){ int L=int(h*float(max(1,uIn)))%max(1,uIn); vec2 q=g-.5; if(turn>.5) q=rot(floor(h*97.)*1.5707963)*q; return icon(q+.5,L)<uCov[L]; }`;
export const CROSS = ({ r, n, s, b, d }) =>
  [
    {
      id: 'data', n: ['Arquivo vira distorção', 'File into distortion'], data: true, mip: true, icons: true, ramp: 'order',
      p: [
        s('kind', 'O que os dados fazem', 'What the data does', [['Empurram as linhas', 'Push the rows'], ['Empurram os blocos', 'Push the blocks'], ['Ondulam', 'Ripple'], ['Espectro em relevo', 'Spectrum relief'], ['Viram peças do Kata', 'Become Kata tiles']], 0),
        s('read', 'O que lê do arquivo', 'What it reads', [['Onda', 'Wave'], ['Bytes', 'Bytes'], ['Volume', 'Loudness']], 0),
        r('amt', 'Força', 'Strength', 0, 500, 1, 100, '%', 50, 220),
        r('size', 'Tamanho do pedaço', 'Piece size', 1, 240, 1, 14, 'px', 5, 60),
        r('span', 'Quanto do arquivo aparece', 'How much of the file shows', 1, 400, 1, 100, '%', 40, 200),
        r('from', 'De onde começa', 'Where it starts', 0, 100, 1, 0, '%'),
        r('split', 'Separa as cores', 'Splits the colors', 0, 100, 1, 0, '%', 0, 60),
        r('photo', 'Cores da foto', 'Photo colors', 0, 100, 1, 0, '%', 0, 60),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
        r('run', 'Anda no arquivo', 'Moves through the file', 0, 300, 1, 100, '%', 40, 200),
      ],
      show: { read: (v) => v.kind < 3, size: (v) => v.kind !== 3 && v.kind !== 2, amt: (v) => v.kind < 4, split: (v) => v.kind < 4, photo: (v) => v.kind === 4, order: (v) => v.kind === 4 },
      glsl: `uniform sampler2D uL; uniform int uLutOn; ${MIR}
        vec3 at(float i){ int k=int(mod(floor(i),65536.)); if(uLutOn==0) return vec3(hash(vec2(float(k),1.)),noise(vec2(float(k)*.07,2.)),noise(vec2(float(k)*.005,3.))); return texelFetch(uL,ivec2(k&255,511-(k>>8)),0).rgb; }
        float pick(vec3 v){ int m=int($read+.5); return m==0?v.g:m==1?v.r:v.b; }
        // anda e emenda: o fim da volta se mistura com o começo
        float walk(float i,bool soft){ float t=uMv>0.?uPh/6.2831853:0., L=$run*.01*uMv*(soft?700.:60.); i+=$from*655.; vec2 k=vec2(i+t*L,i+(t-1.)*L); vec2 v; for(int j=0;j<2;j++){ float a=pick(at(k[j])); v[j]=soft?mix(a,pick(at(k[j]+1.)),fract(k[j])):a; } return t>0.?mix(v.x,v.y,smoothstep(.0,1.,t)):v.x; }
        float spec(vec2 u){ u=vec2(fract(u.x),clamp(u.y,.01,.99)); if(uLutOn==0) return noise(u*vec2(40.,6.)); return textureLod(uL,vec2(u.x,u.y*.496+.002),0.).r; }
        vec2 push(vec2 uv){ float A=$amt*.01, z=max(1.,$size*uU), k=$span*.01; vec2 P=vec2(uv.x,1.-uv.y)*uRes; int K=int($kind+.5);
          if(K==0) return vec2((walk(floor(P.y/z)*max(1.,floor(k*7.)),false)-.5)*A*.55,0.);
          if(K==1){ vec2 id=floor(P/z); float i=(id.x+id.y*ceil(uRes.x/z))*max(1.,floor(k*3.)); vec2 v=vec2(walk(i,false),walk(i+4099.,false))-.5; return v*A*.24*step(.18,abs(v.x)+abs(v.y)); }
          if(K==2) return vec2(walk(P.y/uRes.y*620.*k,true)-.5,walk(P.x/uRes.x*620.*k+9000.,true)-.5)*A*vec2(.22,.16);
          float t=uMv>0.?uPh/6.2831853*floor(max(1.,$run*.01)+.5):0.; vec2 q=vec2(uv.x*k+$from*.01+t,uv.y), e=vec2(.006,.008); return vec2(spec(q+vec2(e.x,0.))-spec(q-vec2(e.x,0.)),spec(q+vec2(0.,e.y))-spec(q-vec2(0.,e.y)))*A*.16; }
        vec4 fx(vec2 uv){ if(int($kind+.5)<4){ vec2 v=push(uv); float c=$split*.01; if(c<=0.) return vec4(MR(uv+v,0.).rgb,1.); return vec4(MR(uv+v*(1.+c),0.).r,MR(uv+v,0.).g,MR(uv+v*(1.-c),0.).b,1.); }
          float z=max(6.,$size*uU*2.6), k=max(1.,floor($span*.03)); vec2 P=vec2(uv.x,1.-uv.y)*uRes/z, id=floor(P), g=fract(P); g.y=1.-g.y; float i=(id.x+id.y*ceil(uRes.x/z))*k+$from*655.; if(uMv>0.) i+=floor(uPh/6.2831853*floor($run*.04+1.))*ceil(uRes.x/z)*k;
          vec3 a=at(i), c=at(i+2048.); float h=a.r*255., w=c.r*255.; int L=int(mod(h,float(max(1,uIn)))); vec2 q=rot(floor(mod(w,4.))*1.5707963)*(g-.5); int R=max(2,uRn); int A=int(mod(floor(h/16.)+w,float(R))), B=int(mod(float(A)+1.+floor(mod(w/4.,float(R-1))),float(R)));
          vec2 m=(id+.5)*z/uRes; vec3 ph=SL(vec2(m.x,1.-m.y),log2(z)).rgb; vec3 F=mix(uRamp[A],ph,$photo*.01), G=mix(uRamp[B],ph*.35,$photo*.01); float e=clamp((uCov[L]-icon(q+.5,L))*z*.9+.5,0.,1.); return vec4(mix(G,F,e),1.); }`,
    },
    {
      id: 'formmosh', n: ['Vídeo que quebra em formas', 'Video that breaks into shapes'], mip: true, hist: true, flow: true, feed: true, icons: true, points: true,
      p: [
        r('amt', 'Força do movimento', 'Motion strength', 0, 500, 1, 150, '%', 80, 280), r('size', 'Tamanho da forma', 'Shape size', 6, 300, 1, 64, 'px', 28, 120), r('back', 'A imagem volta', 'Image comes back', 0, 100, 1, 8, '%', 3, 18),
        r('self', 'Escorre sozinho', 'Drips on its own', 0, 300, 1, 70, '%', 20, 140), r('dir', 'Pra que lado', 'Which way', 0, 360, 1, 270, '°'), r('part', 'A forma foge do bloco', 'Shape leaves its block', 0, 200, 1, 90, '%', 40, 150), b('turn', 'Girar formas', 'Turn shapes', 1), b('clean', 'Recomeça a cada volta', 'Starts over each loop', 1), d(),
      ],
      glsl: `${HIST_GLSL}${SHAPE} uniform sampler2D uFeed; uniform int uFeedOn; uniform float uFr,uDt;
        vec2 own(vec2 id,float m,float B){ vec2 c=(id+.5)*B/uRes; float l=lum(SL(c,log2(B)).rgb), h=hash(id*1.3+m*17.+$seed); float a=radians($dir)+(h-.5)*(1.2+$part*.02)+m*$part*.012; return vec2(cos(a),sin(a))*(.25+.75*h)*smoothstep(.0,.6,l*.7+h*.5)*$self*.014*uU; }
        vec4 fx(vec2 uv){ float B=max(4.,$size*uU); vec2 id=floor(uv*uRes/B), g=fract(uv*uRes/B); float m=inShape(g,hash(id+$seed*3.1),$turn)?1.:0.;
          if(uFeedOn==0){ vec2 u=uv; for(int i=0;i<14;i++){ vec2 k=floor(u*uRes/B); float w=inShape(fract(u*uRes/B),hash(k+$seed*3.1),$turn)?1.:0.; u-=own(k,w,B)*(2.+$amt*.014)/uRes; } return S(u); }
          vec2 c=(id+.5)*B/uRes; vec2 v=uHistOn==1?(textureLod(uAux,c,1.).rg*2.-1.-.0039)*.045*$amt*.01*uDt:vec2(0.); vec2 mv=v*uRes*mix(1.,m>.5?1.6:.35,min(1.,$part*.01))+own(id,m,B)*uDt;
          mv=floor(mv+vec2(hash(id+m*5.+uFr),hash(id+m*5.+uFr+37.))); if(hash(id*1.7+m*9.+uFr*3.1)<$back*$back*.0006*uDt) return S(uv); return vec4(textureLod(uFeed,uv-mv/uRes,0.).rgb,1.); }`,
    },
    {
      id: 'swapmosh', n: ['Uma foto derrete na outra', 'One photo melts into another'], pic: true, mip: true, icons: true, points: true,
      p: [
        r('at', 'Quanto já derreteu', 'How far it melted', 0, 100, 1, 60, '%', 30, 80), r('amt', 'Força do movimento', 'Motion strength', 0, 500, 1, 120, '%', 60, 260), r('size', 'Bloco', 'Block', 2, 200, 1, 18, 'px', 8, 60),
        r('ink', 'Fica com as cores da primeira', 'Keeps the first colors', 0, 100, 1, 85, '%', 60, 100), r('edge', 'Contorno da outra', 'Edges of the other', 0, 400, 1, 130, '%', 60, 240), r('turn', 'Redemoinho', 'Swirling', 0, 200, 1, 60, '%', 0, 140), r('dir', 'Pra que lado escorre', 'Which way it drips', 0, 360, 1, 270, '°'), r('drip', 'Escorre', 'Drips', 0, 300, 1, 60, '%', 0, 160),
        s('how', 'Por onde começa', 'Where it starts', [['Espalhado', 'Scattered'], ['Do centro', 'From center'], ['De cima', 'From the top'], ['No escuro', 'In the darks']], 0), b('form', 'Blocos com formas do Kata', 'Blocks with Kata shapes', 0), d(),
      ],
      // o quadro inteiro da segunda se perde: sobra o movimento dela em cima das cores da primeira
      glsl: `uniform sampler2D uL; uniform int uLutOn; ${MIR}${SHAPE}
        vec3 two(vec2 u,float l){ u=1.-abs(mod(u,2.)-1.); if(uLutOn==0) return SL(vec2(1.-u.x,1.-u.y),l).rgb; vec2 z=vec2(textureSize(uL,0)); float a=z.x/z.y, b=uRes.x/uRes.y; vec2 k=a>b?vec2(b/a,1.):vec2(1.,a/b); return textureLod(uL,(u-.5)*k+.5,l+log2(max(1.,z.y*k.y/uRes.y))).rgb; }
        float tl(vec2 u,float l){ return lum(two(u,l)); }
        vec4 fx(vec2 uv){ float B=max(2.,$size*uU), sd=$seed*2.7; float at=$at*.01; if(uMv>0.) at=clamp(.5-.62*cos(uPh),0.,1.); vec2 u=uv; vec2 id=floor(uv*uRes/B); float w=0.; if($form>.5) w=inShape(fract(uv*uRes/B),hash(id+sd),1.)?1.:0.; vec2 c=(id+.5)*B/uRes; int H=int($how+.5); float n=hash(id+w*7.+sd)*.35+noise(c*uRes/max(uRes.x,uRes.y)*4.+sd)*.65; float g=H==0?n:H==1?min(1.,length(Q(c))*1.5)*.75+n*.25:H==2?(1.-c.y)*.75+n*.25:lum(SL(c,log2(B)).rgb)*.7+n*.3; float k=smoothstep(g-.12,g+.12,at*1.24-.12); if(k<=0.) return S(uv);
          float lv=log2(B)+.5; for(int i=0;i<12;i++){ vec2 q=(floor(u*uRes/B)+.5)*B/uRes; vec2 e=B*1.2/uRes; vec2 gr=vec2(tl(q+vec2(e.x,0.),lv)-tl(q-vec2(e.x,0.),lv),tl(q+vec2(0.,e.y),lv)-tl(q-vec2(0.,e.y),lv)); float a=radians($dir); vec2 v=gr*26.+vec2(-gr.y,gr.x)*$turn*.5+vec2(cos(a),sin(a))*$drip*.05*(.3+tl(q,lv))+w*(hash(q+sd)-.5)*6.; u-=v*$amt*.01*k*uU/uRes; }
          vec3 A=MR(u,0.).rgb, D=two(uv,0.), L=two(uv,3.+log2(max(1.,uU))); vec3 o=A+(D-L)*$edge*.01*k; o=mix(D,o,mix(1.,$ink*.01,k)); return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'formtime', n: ['Um instante por forma', 'One moment per shape'], ramp: 'order', hist: true, icons: true, points: true,
      p: [n('count', 'Formas na largura', 'Shapes across', 1, 40, 1, 7, 4, 14), r('amt', 'Quanto volta no tempo', 'How far back', 0, 100, 1, 80, '%', 50, 100), s('how', 'Quem volta mais', 'Who goes back more', [['Sorteado', 'Random'], ['Da esquerda pra direita', 'Left to right'], ['Do centro pra fora', 'Center out'], ['No escuro', 'In the darks']], 0), r('zoom', 'Aproxima dentro', 'Zoom inside', 0, 200, 1, 25, '%', 0, 80), r('spin', 'Gira a imagem dentro', 'Turns the image inside', -180, 180, 1, 0, '°', -40, 40), r('slide', 'Empurra a imagem dentro', 'Pushes the image inside', 0, 200, 1, 0, '%', 0, 80), r('tint', 'Banho de cor do tema', 'Theme color wash', 0, 100, 1, 0, '%', 0, 50), r('line', 'Linha em volta', 'Outline', 0, 100, 1, 0, '%', 0, 30), b('turn', 'Girar formas', 'Turn shapes', 1), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d()],
      show: { order: (v) => v.tint > 0 || v.line > 0 },
      glsl: `${HIST_GLSL}${SHAPE} vec4 fx(vec2 uv){ float z=uRes.x/$count; vec2 P=uv*uRes/z, id=floor(P), g=fract(P), c=(id+.5)*z/uRes; float h=hash(id+$seed*2.3); bool m=inShape(g,hash(id*1.9+$seed),$turn); int H=int($how+.5); float k=H==0?h:H==1?c.x:H==2?min(1.,length(Q(c))*1.6):1.-lum(S(c).rgb); k=clamp(k,0.,1.)*11.*$amt*.01; if(m) k=11.*$amt*.01-k; vec2 l=(uv-c)*uRes, u=uv; if(m){ l=rot(radians($spin)*(h>.5?1.:-1.))*l/(1.+$zoom*.01); float a=h*6.2831853; l+=vec2(cos(a),sin(a))*z*$slide*.01; u=c+l/uRes; } vec3 o=k<.05?S(u).rgb:hist(clamp(u,.001,.999),k); int R=max(2,uRn); vec3 I=uRamp[1+int(h*37.)%(R-1)]; if(m&&$tint>0.) o=mix(o,I*(.25+1.1*lum(o)),$tint*.01);
          if($line>0.){ int L=int(hash(id*1.9+$seed)*float(max(1,uIn)))%max(1,uIn); vec2 q=g-.5; if($turn>.5) q=rot(floor(hash(id*1.9+$seed)*97.)*1.5707963)*q; float e=(uCov[L]-icon(q+.5,L))*z, w=$line*.06*uU+.5; o=mix(o,uRamp[R-1],clamp(w-abs(e)+.5,0.,1.)); } return vec4(o,1.); }`,
    },
    {
      id: 'eachway', n: ['Cada cor pra um lado', 'Each color its own way'], mip: true, ramp: 'order',
      p: [r('amt', 'Distância', 'Distance', 0, 300, 1, 60, '%', 25, 140), r('trail', 'Rastro', 'Trail', 0, 100, 1, 70, '%', 0, 100), r('ang', 'Primeira direção', 'First direction', 0, 360, 1, 20, '°'), r('fan', 'Abre o leque', 'Fan out', 0, 360, 1, 300, '°', 90, 360), r('spin', 'Gira junto', 'Turns too', -180, 180, 1, 0, '°', -40, 40), r('grow', 'Cresce junto', 'Grows too', -80, 300, 1, 0, '%', -20, 60), r('wave', 'Ondula no caminho', 'Ripples on the way', 0, 300, 1, 0, '%', 0, 100), r('uneven', 'Distâncias diferentes', 'Uneven distances', 0, 100, 1, 45, '%', 20, 80), r('soft', 'Pedaços maiores', 'Bigger chunks', 0, 100, 1, 25, '%', 0, 60), s('hole', 'Onde a cor saiu', 'Where color left', [['A foto fica', 'Photo stays'], ['Cor do fundo', 'Background color']], 0), s('ink', 'Que cor anda', 'Color that moves', [['Da foto', 'From the photo'], ['Do tema', 'From the theme']], 0), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
      glsl: `int near(vec3 c){ int k=0; float b=9.; for(int i=0;i<8;i++){ if(i>=uRn) break; vec3 e=c-uRamp[i]; float q=dot(e,e); if(q<b){ b=q; k=i; } } return k; }
        vec4 fx(vec2 uv){ float l=$soft*.07, A=$amt*.0032*(uMv>0.?1.-.6*cos(uPh)*min(1.,uMv):1.); vec2 k2=max(uRes.x,uRes.y)/uRes; float jit=hash(floor(uv*uRes)); int me=near(SL(uv,l).rgb), hit=-1; vec2 best=uv; float far=9.;
          for(int k=0;k<8;k++){ if(k>=uRn) break; float a=radians($ang+$fan*float(k)/float(max(1,uRn))); vec2 v=vec2(cos(a),sin(a))*A*(1.-$uneven*.01*hash(vec2(float(k),3.)))*k2; float tw=radians($spin)*(k%2==0?1.:-1.), gr=1.+$grow*.01; int N=$trail>0.?10:1; for(int i=0;i<10;i++){ if(i>=N) break; float t=N==1?1.:1.-(float(i)+jit)/10.*$trail*.01; vec2 q=uv-v*t; if($spin!=0.||$grow!=0.){ vec2 o=(q-uC)*uRes; q=uC+rot(tw*t)*o/mix(1.,gr,t)/uRes; } if($wave>0.) q+=vec2(-v.y,v.x)*sin(t*9.+float(k)*2.+uPh)*$wave*.004; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; if(near(SL(q,l).rgb)==k){ float w=1.-t+hash(vec2(float(k),7.))*.6; if(w<far){ far=w; best=q; hit=k; } break; } } }
          if(hit<0) return $hole>.5?vec4(uBg,1.):S(uv); return $ink>.5?vec4(uRamp[hit],1.):vec4(S(best).rgb,1.); }`,
    },
    {
      id: 'dotpush', n: ['Distorção pontilhada', 'Dithered distortion'], mip: true, icons: true, points: true,
      p: [r('amt', 'Força', 'Strength', 0, 400, 1, 100, '%', 40, 220), n('steps', 'Degraus', 'Steps', 1, 24, 1, 4, 2, 9), r('dot', 'Tamanho do ponto', 'Dot size', 1, 40, 1, 3, 'px', 1, 9), s('pat', 'Pontilhado', 'Dither', [['Grade', 'Grid'], ['Grão', 'Grain'], ['Riscos', 'Lines'], ['Formas do Kata', 'Kata shapes']], 0), s('way', 'Pra onde', 'Direction', [['Uma direção', 'One way'], ['Do centro', 'From center'], ['Em volta', 'Around'], ['Pela inclinação', 'By slope']], 0), r('ang', 'Ângulo', 'Angle', 0, 360, 1, 0, '°'), r('rest', 'Tom que fica parado', 'Tone that stays still', 0, 100, 1, 45, '%', 20, 80), r('con', 'Contraste do mapa', 'Map contrast', 0, 300, 1, 100, '%', 60, 200), r('blur', 'Mapa mais liso', 'Smoother map', 0, 100, 1, 30, '%', 0, 80), r('form', 'Tamanho das formas', 'Shape size', 2, 30, 1, 5, 'x', 3, 14), r('mixn', 'Ponto por ponto', 'Dot by dot', 0, 100, 1, 100, '%', 50, 100), r('split', 'Separa as cores', 'Splits the colors', 0, 100, 1, 0, '%', 0, 50)],
      show: { ang: (v) => v.way === 0, form: (v) => v.pat === 3 },
      glsl: `${MIR} float th(vec2 p){ int k=int($pat+.5); if(k==0){ ivec2 q=ivec2(mod(p,8.)); int v=0; for(int i=0;i<3;i++){ int x=(q.x>>i)&1,y=(q.y>>i)&1; v|=((x^y)|(y<<1))<<(4-2*i); } return (float(v)+.5)/64.; } if(k==1) return texelFetch(uNoise,ivec2(mod(p,64.)),0).r*.98+.01; return fract((p.x+p.y)/6.); }
        vec2 way(vec2 uv,float l){ int k=int($way+.5); vec2 q=Q(uv); if(k==0){ float a=radians($ang); return vec2(cos(a),sin(a)); } if(k==1) return normalize(q+1e-4)*min(1.,length(q)*3.); if(k==2) return vec2(-q.y,q.x)*2.4; vec2 e=6.*uU/uRes; vec2 g=vec2(lum(SL(uv+vec2(e.x,0.),3.).rgb)-lum(SL(uv-vec2(e.x,0.),3.).rgb),lum(SL(uv+vec2(0.,e.y),3.).rgb)-lum(SL(uv-vec2(0.,e.y),3.).rgb)); return clamp(g*6.,-1.,1.); }
        vec4 fx(vec2 uv){ float D=max(1.,floor($dot*uU+.5)); vec2 p=floor(uv*uRes/D), c=(p+.5)*D/uRes; float N=$steps, l=lum(SL(c,log2(D)+$blur*.07).rgb), t=th(p); if($pat>2.5){ float z=D*$form; vec2 P=uv*uRes/z, id=floor(P); int L=int(hash(id)*float(max(1,uIn)))%max(1,uIn); t=icon(fract(P),L); c=(id+.5)*z/uRes; l=lum(SL(c,log2(z)).rgb); } t=mix(.5,t,$mixn*.01); l=(l-.5)*$con*.01+.5; l+=uMv*.18*sin(uPh+c.x*5.+c.y*3.); float k=floor(clamp(l,0.,1.)*N+t)/N; vec2 v=way(uv,l)*(k-$rest*.01)*$amt*.0022*max(uRes.x,uRes.y)/uRes; float s=$split*.01; if(s<=0.) return vec4(MR(uv+v,0.).rgb,1.); return vec4(MR(uv+v*(1.+s),0.).r,MR(uv+v,0.).g,MR(uv+v*(1.-s),0.).b,1.); }`,
    },
    {
      id: 'comb', n: ['Foto penteada', 'Combed photo'], mip: true,
      p: [s('kind', 'Puxada com', 'Pulled with', [['Pente', 'Comb'], ['Pavão', 'Peacock'], ['Redemoinho', 'Whirl']], 0), r('amt', 'Força', 'Strength', 0, 400, 1, 100, '%', 45, 220), r('gap', 'Espaço dos dentes', 'Tooth spacing', 20, 400, 1, 110, '%', 60, 220), r('ang', 'Direção', 'Direction', 0, 180, 1, 90, '°'), n('pass', 'Passadas do pente', 'Comb passes', 1, 6, 1, 3, 1, 5), r('tooth', 'Largura do puxão', 'Pull width', 10, 500, 1, 100, '%', 50, 250), r('wob', 'Mão tremida', 'Shaky hand', 0, 200, 1, 30, '%', 0, 100), r('only', 'Só em volta do centro', 'Only around the center', 0, 100, 1, 0, '%', 0, 40), r('split', 'Separa as cores', 'Splits the colors', 0, 100, 1, 0, '%', 0, 30), d()],
      show: { gap: (v) => v.kind < 2, ang: (v) => v.kind < 2, pass: (v) => v.kind < 2, tooth: (v) => v.kind < 2 },
      glsl: `${MIR}${COMB} vec4 fx(vec2 uv){ float m=min(uRes.x,uRes.y), sd=$seed*7.3; vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 p=(uv+(vec2(float(i&1),float(i>>1))-.5)*.5/uRes-.5)*uRes/m; vec2 o=p; float g=$only>0.?smoothstep(1.3-$only*.012,.2-$only*.002,length(Q(uv))*1.6):1.; p=mix(o,combed(p,p,sd,int($kind+1.5),$amt*.01,$wob*.01,int($pass+.5),$tooth*.0016),g); vec2 v=(p-o)*$split*.004; vec2 a=p*m/uRes+.5, k=v*m/uRes; c+=$split>0.?vec3(MR(a+k,0.).r,MR(a,0.).g,MR(a-k,0.).b):MR(a,0.).rgb; } return vec4(c*.25,1.); }`,
    },
    {
      id: 'seams', n: ['Encolher sem cortar', 'Shrink without cropping'], cpu: 'seams', ramp: 'order',
      p: [s('kind', 'O que some', 'What goes away', [['O vazio some', 'Empty parts go'], ['O vazio engorda', 'Empty parts grow'], ['O detalhe derrete', 'Details melt']], 0), s('dir', 'Direção', 'Direction', [['Na largura', 'Width'], ['Na altura', 'Height']], 0), r('cut', 'Quanto some', 'How much goes', 0, 90, 1, 45, '%', 25, 55), r('pull', 'Exagero', 'Exaggerate', 0, 300, 1, 100, '%', 70, 170), n('again', 'Vezes', 'Times', 1, 6, 1, 1, 1, 2), r('lines', 'Mostra os cortes', 'Show the cuts', 0, 100, 1, 0, '%', 0, 60), r('split', 'Separa as cores', 'Splits the colors', 0, 100, 1, 0, '%', 0, 40), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1)],
      show: { order: (v) => v.lines > 0 },
      glsl: `${MIR} float off(ivec2 p,ivec2 z){ return texelFetch(uAux,clamp(p,ivec2(0),z-1),0).r; } float bil(vec2 uv,ivec2 z){ vec2 q=uv*vec2(z)-.5; ivec2 i=ivec2(floor(q)); vec2 f=fract(q); float o=mix(mix(off(i,z),off(i+ivec2(1,0),z),f.x),mix(off(i+ivec2(0,1),z),off(i+ivec2(1,1),z),f.x),f.y); return o; }
        vec4 fx(vec2 uv){ ivec2 z=textureSize(uAux,0); bool T=$dir>.5; float A=$pull*.01*(uMv>0.?1.-.5*min(1.,uMv)*(1.+cos(uPh))*.5:1.); vec2 ax=T?vec2(0.,1./float(z.y)):vec2(1./float(z.x),0.); vec2 u=uv; for(int i=0;i<6;i++){ if(float(i)>=$again) break; u=clamp(u+ax*bil(u,z)*A,0.,1.); }
          float s=$split*.004; vec2 v=(u-uv)*s; vec3 c=s>0.?vec3(S(u+v).r,S(u).g,S(u-v).b):S(u).rgb; if($lines>0.){ float j=bil(uv+ax*.5,z)-bil(uv-ax*.5,z); float w=smoothstep(.9,1.9,abs(j)); float t=fract(floor(bil(uv,z)*.35)*.37); c=mix(c,uRamp[1+int(t*float(max(1,uRn-1)))%max(1,uRn-1)],w*$lines*.01); } return vec4(c,1.); }`,
    },
  ].map((e) => ({ ...e, g: 'cross', glsl: keyed(e) }));
