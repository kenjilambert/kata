// Sinal e pixel: blocos de luz canelada, faixas em degrau, barras pelo tom, tubos
// em perspectiva, contorno que cresce e as grades de pixel.
import { keyed } from './effects-make.js';

export const SIGNAL_KIT = `
  const float TT=6.2831853;
  float ph(){ return uMv>0.?TURN*uPh/TT:0.; }
  // a paleta em degradê, dando a volta
  vec3 flow(float t){ float N=float(max(1,uPn)), x=fract(t)*N; int a=int(x); return mix(uPal[a%max(1,uPn)],uPal[(a+1)%max(1,uPn)],smoothstep(0.,1.,fract(x))); }
  // do tom mais escuro ao mais claro
  vec3 heat(float t){ float x=clamp(t,0.,.9999)*float(max(1,uRn-1)); int a=int(x); return mix(uRamp[a],uRamp[min(a+1,uRn-1)],fract(x)); }
  vec3 step1(float t){ return uRamp[int(clamp(t,0.,.9999)*float(max(1,uRn)))]; }
  // quadrado na proporção da folha: n peças no lado maior
  vec2 G(vec2 u,float n){ return u*uRes/max(uRes.x,uRes.y)*n; }
  vec2 iG(vec2 g,float n){ return g/n*max(uRes.x,uRes.y)/uRes; }
  float lod(float n){ return max(0.,log2(max(uRes.x,uRes.y)/n)-.4); }
  vec3 pic(vec2 u,float l){ return SL(clamp(u,.002,.998),l).rgb; }
  float grit(vec2 u){ return hash(floor(u*uRes/max(1.,uU*.6))+(uMv>0.?floor(uPh*8.):0.))-.5; }
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: SIGNAL_KIT + e.glsl }) });

export const SIGNAL = ({ r, n, s, b, d }) => {
  const ink = (def = 0) => s('ink', 'Cores', 'Colors', [['Da foto', 'From the photo'], ['Da paleta', 'From the palette']], def);
  return [
    {
      id: 'lightribs', g: 'glass', n: ['Blocos de luz', 'Light blocks'],
      p: [
        n('ribs', 'Canelas', 'Ribs', 4, 300, 1, 64, 36, 100),
        n('block', 'Blocos no lado maior', 'Blocks on the long side', 1, 80, 1, 12, 6, 22),
        r('tall', 'Altura do bloco', 'Block height', 20, 600, 5, 120, '%', 70, 260),
        r('soft', 'Bloco desfocado', 'Blurred blocks', 0, 100, 1, 18, '%', 0, 60),
        r('split', 'Arco-íris na borda', 'Rainbow edges', 0, 400, 1, 100, '%', 40, 200),
        r('dark', 'Sombra entre as canelas', 'Shadow between ribs', 0, 100, 1, 62, '%', 35, 85),
        r('step', 'Desencontro', 'Stagger', 0, 100, 1, 0, '%', 0, 30),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 140, '%', 100, 220),
        r('mix', 'Força das cores', 'Color strength', 0, 300, 1, 110, '%', 70, 160),
        r('ang', 'Ângulo', 'Angle', 0, 360, 1, 0, '°'),
        r('grain', 'Grão', 'Grain', 0, 200, 1, 30, '%', 0, 80),
        ink(1), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 1),
        s('form', 'Desenho da luz', 'Light shape', [['Da foto', 'From the photo'], ['Mancha', 'Blob'], ['Parede', 'Wall'], ['Colina', 'Hill'], ['Vazios', 'Hollows'], ['Mosaico', 'Mosaic']], 0), d(),
      ],
      glsl: `float lit(vec2 p){ float s=$seed*1.37; if(uMv>0.) p+=.05*vec2(sin(uPh),cos(uPh*1.)); if($form<1.5){ float v=0.; for(int i=0;i<3;i++){ vec2 o=(vec2(hash(vec2(float(i),s)),hash(vec2(float(i)+5.,s)))-.5)*vec2(.62,.9); vec2 q=(p-o)*vec2(1.+hash(vec2(float(i),s+2.)),1.+hash(vec2(float(i),s+3.))); v+=exp(-dot(q,q)*13.); } return clamp(v*1.25,0.,1.); } if($form<2.5){ float e=-.06+.2*(noise(vec2(p.y*3.+s,1.))-.5)-.16*smoothstep(-.1,.5,-p.y); return clamp(1.-smoothstep(-.02,.42,p.x-e),0.,1.)*(p.x<e?1.:.72); } if($form<3.5){ float h=-.18+.42*noise(vec2(p.x*2.6+s,2.))+.2*p.x; return p.y<h?1.-.35*smoothstep(0.,.5,h-p.y):.45*exp(-(p.y-h)*6.); } if($form<4.5){ float v=noise(p*3.3+s)*.75+noise(p*6.+s)*.25; return smoothstep(.28,.72,v); } return hash(floor(p*7.)+s)<.4?.06:.35+.65*hash(floor(p*7.)+s+3.); }
        vec3 blk(vec2 p){ vec2 z=vec2(1.,$tall*.01)/$block, g=p/z+.5, c=floor(g), f=g-c; float w=max(.002,$soft*.01); vec2 e=clamp((f-1.+w*.5)/w+.0,0.,1.)*.5, k=clamp((w*.5-f)/w,0.,1.)*.5; vec3 o=vec3(0.); vec2 n2=vec2(e.x>0.?1.:-1.,e.y>0.?1.:-1.), m=e+k; for(int i=0;i<4;i++){ vec2 q=vec2(i%2,i/2); float ww=(q.x>.5?m.x:1.-m.x)*(q.y>.5?m.y:1.-m.y); if(ww<=0.) continue; vec2 id=c+q*n2; vec3 A; float t; if($form>.5){ t=lit(id*z); float j=hash(id+$seed); t=clamp(t+(j-.5)*.34*smoothstep(.04,.3,t)*(1.-smoothstep(.82,1.,t)),0.,1.); t=clamp((t-.5)*$con*.0072+.5,0.,1.); A=vec3(t); } else { A=pic(iQ(rot(-$ang*TT/360.)*(id*z)),lod($block*1.3)); t=clamp((lum(A)-.5)*$con*.01+.5+(hash(id+$seed)-.5)*.16,0.,1.); } o+=ww*($ink<.5?clamp((A-.5)*$con*.01+.5,0.,1.):heat(t)); } return o; }
        vec4 fx(vec2 uv){ vec2 p=rot($ang*TT/360.)*Q(uv); float w=1./$ribs, x=p.x/w+.5*mod($ribs,2.), c=floor(x), f=x-c; vec2 q=vec2((c+.5-.5*mod($ribs,2.))*w,p.y+(hash(vec2(c,$seed+3.))-.5)*$step*.01*$tall*.01/$block); if(uMv>0.) q.x+=sin(uPh+q.y*3.)*.5/$block; vec3 o; float sp=$split*.01/$block*.11;
          for(int i=0;i<3;i++) o[i]=blk(q+vec2((float(i)-1.)*sp+(f-.5)*w*1.6,0.))[i]; float s=sin(3.14159*f), D=$dark*.01; o*=mix(1.,pow(s,.8),D)*(1.+.35*D); o+=o*pow(s,8.)*.35*D; float m=lum(o); o=max(vec3(0.),mix(vec3(m),o,$mix*.01)); return vec4(o+grit(uv)*$grain*.0022,1.); }`,
    },
    {
      id: 'stepcols', g: 'repeat', n: ['Faixas em degrau', 'Stepped bands'],
      p: [
        n('count', 'Faixas', 'Bands', 2, 160, 1, 14, 6, 40),
        s('dir', 'Direção', 'Direction', [['Na vertical', 'Vertical'], ['Na horizontal', 'Horizontal']], 0),
        r('shift', 'Desencontro', 'Stagger', 0, 300, 1, 60, '%', 20, 140),
        r('blur', 'Mistura ao longo da faixa', 'Blend along the band', 0, 100, 1, 55, '%', 20, 90),
        r('side', 'Sombra na lateral', 'Side shading', 0, 100, 1, 30, '%', 0, 80),
        r('gap', 'Espaço', 'Gap', 0, 90, 1, 0, '%', 0, 20),
        s('order', 'Desenho do desencontro', 'Stagger pattern', [['Sorteado', 'Random'], ['Escada', 'Stairs'], ['Onda', 'Wave']], 0),
        r('grain', 'Grão', 'Grain', 0, 200, 1, 30, '%', 0, 80), ink(0), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ bool h=$dir>.5; vec2 u=h?uv.yx:uv; float x=u.x*$count, c=floor(x), f=x-c; float o=$order<.5?hash(vec2(c,$seed))-.5:$order<1.5?(mod(c,6.)/6.-.5):.5*sin(c*.7+$seed); o*=$shift*.01; float y=u.y+o*(uMv>0.?cos(uPh+c*.4):1.); y=1.-abs(mod(y,2.)-1.);
        vec3 a=vec3(0.); for(int i=0;i<9;i++){ float yy=1.-abs(mod(y+(float(i)-4.)*.032*$blur*.01+2.,2.)-1.); vec2 q=vec2((c+.5)/$count,yy); a+=pic(h?q.yx:q,lod($count*mix(4.,1.2,$blur*.01))); } a/=9.; if($ink>.5) a=heat(lum(a));
        a*=1.-$side*.01*(.75*f); float g=$gap*.005; a=mix(uBg,a,step(g,f)*step(f,1.-g)); return vec4(a+grit(uv)*$grain*.0022,1.); }`,
    },
    {
      id: 'barrow', g: 'dither', n: ['Barras pelo tom', 'Tone bars'],
      p: [
        n('rows', 'Linhas', 'Rows', 3, 200, 1, 26, 14, 60),
        n('fine', 'Barras em cada quadro', 'Bars per block', 1, 16, 1, 3, 1, 6),
        r('low', 'Mais fina', 'Thinnest', 0, 100, 1, 6, '%', 0, 20),
        r('high', 'Mais grossa', 'Thickest', 0, 100, 1, 96, '%', 80, 100),
        r('vary', 'Grossura sorteada', 'Random thickness', 0, 100, 1, 0, '%', 0, 0),
        r('gap', 'Espaço entre linhas', 'Gap between rows', 0, 80, 1, 8, '%', 0, 24),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 130, '%', 90, 220),
        r('lean', 'Inclinação', 'Slant', -200, 200, 1, 0, '%', -80, 80),
        s('dir', 'Direção', 'Direction', [['Em pé', 'Upright'], ['Deitadas', 'Sideways']], 0),
        s('cut', 'Ponta', 'Ends', [['Reta', 'Flat'], ['Redonda', 'Round'], ['Bico', 'Pointed']], 0),
        s('ink', 'Cores', 'Colors', [['Da foto', 'From the photo'], ['Da paleta', 'From the palette'], ['Sorteadas', 'Random']], 1), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('neg', 'Inverter', 'Invert'),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 u=$dir>.5?uv.yx:uv, R=$dir>.5?uRes.yx:uRes; float M=max(R.x,R.y), K=$rows; vec2 g=u*R/M*K; float r=floor(g.y), fy=g.y-r; g.x+=(fy-.5)*$lean*.01+(uMv>0.?ph()/$fine*(mod(r,2.)<.5?1.:-1.):0.); float x=g.x*$fine, c=floor(x), fx1=abs(x-c-.5);
        vec2 at=vec2((c+.5)/$fine-(uMv>0.?ph()/$fine*(mod(r,2.)<.5?1.:-1.):0.),r+.5)/K*M/R; if($dir>.5) at=at.yx; vec3 A=pic(at,lod(K*$fine)); float t=clamp((lum(A)-.5)*$con*.01+.5,0.,1.); if($neg>.5) t=1.-t; float w=mix($low,$high,t)*.005*(1.-$vary*.01*pow(hash(vec2(c*1.7+3.,r)),.7)); float e=(1.-$gap*.01)*.5-abs(fy-.5), aa=K*$fine/M*.7; float W=w; 
        if($cut>.5&&$cut<1.5){ float q=w/$fine; W=e<q?w*sqrt(max(0.,1.-pow(1.-e/max(q,1e-4),2.))):w; } if($cut>1.5) W=w*clamp(e/max(.0001,w/$fine),0.,1.); float m=smoothstep(aa,-aa,fx1-W)*step(0.,e)*step(.001,w);
        vec3 k=$ink<.5?A:$ink<1.5?step1(t*.9999):uPal[int(hash(vec2(c,r))*float(max(1,uPn))*.999)]; return vec4(mix(uBg,k,m),1.); }`,
    },
    {
      id: 'runs', g: 'break', n: ['Blocos sobre pontos', 'Blocks over dots'],
      p: [
        n('rows', 'Linhas', 'Rows', 6, 240, 1, 60, 30, 110),
        n('long', 'Comprimento dos blocos', 'Block length', 1, 60, 1, 12, 5, 26),
        r('vary', 'Variação', 'Variation', 0, 100, 1, 80, '%', 40, 100),
        r('see', 'Quanto vira bloco', 'How much turns to blocks', 0, 100, 1, 60, '%', 35, 80),
        r('dot', 'Tamanho dos pontos', 'Dot size', 0, 100, 1, 42, '%', 20, 80),
        r('gap', 'Espaço', 'Gap', 0, 80, 1, 14, '%', 0, 30),
        r('slip', 'Escorrega', 'Slide', 0, 400, 1, 40, '%', 0, 160),
        ink(0), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$rows); float r=floor(g.y), fy=g.y-r; float sp=ph()*$long*(hash(vec2(r,7.))<.5?1.:-1.)*step(.6,hash(vec2(r,$seed+8.))); float x=g.x+sp+(hash(vec2(r,$seed))-.5)*$slip*.01*$long; float L=$long*mix(1.,.35+1.5*hash(vec2(r,$seed+1.)),$vary*.01), c=floor(x/L), cut=(hash(vec2(c,r+$seed))-.5)*$vary*.008, a=(c+(cut<0.?0.:0.))*L, w=L*(1.-abs(cut)*1.4);
        vec2 at=iG(vec2(a+L*.5-sp,r+.5),$rows); at.y=1.-at.y; vec3 A=pic(at,lod($rows/min(L,6.))); float t=lum(A), z=(1.-$gap*.01)*.5; bool on=t+(hash(vec2(c+9.,r+$seed))-.5)*.35>1.-$see*.01; vec3 k=$ink<.5?A:step1(t);
        vec3 o=uBg; float lx=x-a; if(on){ if(abs(fy-.5)<z&&lx>.5-z&&lx<w-.5+z) o=k; } else { vec2 q=vec2(fract(g.x)-.5,fy-.5); vec2 a2=iG(vec2(floor(g.x)+.5,r+.5),$rows); a2.y=1.-a2.y; vec3 B=pic(a2,lod($rows)); float tt=lum(B); float R=$dot*.005*(.35+.9*tt); o=mix(o,$ink<.5?B:step1(tt),smoothstep(.06,-.06,length(q)-R)); } return vec4(o,1.); }`,
    },
    {
      id: 'pixwall', g: 'kata', n: ['Parede de pixel', 'Pixel wall'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 4, 300, 1, 44, 24, 90),
        s('lay', 'Encaixe', 'Layout', [['Alinhado', 'Aligned'], ['Tijolo', 'Brick'], ['Sorteado', 'Random']], 0),
        n('wide', 'Largura do pixel', 'Pixel width', 1, 12, 1, 1, 1, 3),
        r('line', 'Linha entre os pixels', 'Line between pixels', 0, 60, 1, 5, '%', 0, 14),
        r('in', 'Degradê dentro do pixel', 'Gradient inside the pixel', 0, 200, 1, 40, '%', 0, 120),
        r('jit', 'Cor varia', 'Color variation', 0, 200, 1, 20, '%', 0, 70),
        r('grain', 'Grão', 'Grain', 0, 300, 1, 60, '%', 0, 120),
        s('sign', 'Sinal em cada pixel', 'Sign on each pixel', [['Nenhum', 'None'], ['Pelo tom', 'By tone'], ['Mais', 'Plus'], ['Ponto', 'Dot'], ['Risco', 'Dash']], 0),
        r('size', 'Tamanho do sinal', 'Sign size', 5, 100, 1, 46, '%', 30, 70),
        ink(0), r('spot', 'Última cor só na borda', 'Last color on edges only', 0, 100, 1, 0, '%', 0, 0), d(),
      ],
      show: { size: (v) => v.sign > 0 },
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count); g.x/=$wide; float r=floor(g.y); if($lay>.5) g.x+=$lay<1.5?mod(r,2.)*.5:hash(vec2(r,$seed)); vec2 c=floor(g), f=g-c; vec2 m=c+.5; if($lay>.5) m.x-=$lay<1.5?mod(r,2.)*.5:hash(vec2(r,$seed)); m.x*=$wide; vec2 at=iG(m,$count); at.y=1.-at.y; vec3 A=pic(at,lod($count)); float h=hash(c+$seed+(uMv>0.?floor(ph()*6.)*step(.86,hash(c+4.)):0.))-.5; float t=clamp(lum(A)+h*$jit*.006,0.,1.); vec3 k=$ink<.5?A*(1.+h*$jit*.008):step1(t); if($spot>0.){ float N=float(max(2,uPn)); int i=int(t*N*.9999); if($ink>.5) k=i<1?uBg:uPal[i-1]; vec2 e1=iG(m+vec2($wide,0.),$count), e2=iG(m+vec2(0.,1.),$count); float d1=abs(lum(pic(vec2(e1.x,1.-e1.y),lod($count)))-lum(A)), d2=abs(lum(pic(vec2(e2.x,1.-e2.y),lod($count)))-lum(A)); if(max(d1,d2)>.16&&hash(c+$seed+7.)<$spot*.01) k=uPal[max(0,uPn-1)]; }
        k*=1.+($in*.01)*(.5-f.y)*.55; k+=grit(uv)*$grain*.0024; float w=$line*.01; vec2 e=min(f,1.-f)*vec2($wide,1.); vec3 o=mix(k,uBg,step(min(e.x,e.y),w*.5));
        if($sign>.5){ vec2 q=(f-.5)*vec2($wide,1.); float z=$size*.005, a=z*.3; int K=$sign<1.5?int(t*4.999):$sign<2.5?3:$sign<3.5?1:2; vec2 y=abs(q); float D=1.; if(K==1) D=length(q)-z*.6; if(K==2) D=max(y.x-z,y.y-a); if(K==3) D=min(max(y.x-z,y.y-a),max(y.y-z,y.x-a)); if(K==4) D=max(y.x,y.y)-z*.8; vec3 on=lum(k)>.5?k*.3:mix(k,vec3(1.),.72); o=mix(o,on,smoothstep(.03,-.03,D)); } return vec4(o,1.); }`,
    },
    {
      id: 'outgrow', g: 'kata', n: ['Contorno que cresce', 'Growing outline'],
      p: [
        r('cut', 'Onde começa a forma', 'Where the shape starts', 0, 100, 1, 50, '%', 35, 65),
        n('rings', 'Quantos contornos', 'How many outlines', 1, 20, 1, 7, 3, 10),
        n('px', 'Pixels no lado maior', 'Pixels on the long side', 20, 260, 1, 90, 50, 150),
        n('gap', 'Distância', 'Distance', 1, 8, 1, 2, 1, 3),
        n('line', 'Grossura', 'Thickness', 1, 6, 1, 1, 1, 2),
        s('fill', 'Dentro da forma', 'Inside the shape', [['Cor da paleta', 'Palette color'], ['A foto', 'The photo'], ['Vazio', 'Empty']], 0),
        s('way', 'Cresce', 'Grows', [['Pra fora', 'Outward'], ['Pra dentro', 'Inward']], 0),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('neg', 'Inverter', 'Invert'),
      ],
      glsl: `float on(vec2 c){ vec2 a=iG(c+.5,$px); if(a.x<0.||a.y<0.||a.x>1.||a.y>1.) return 0.; float t=lum(SL(a,lod($px)+.6).rgb); bool z=t>$cut*.01; if($neg>.5) z=!z; if($way>.5) z=!z; return z?1.:0.; }
        vec4 fx(vec2 uv){ vec2 c=floor(G(uv,$px)); float me=on(c), D=99., far=$rings*$gap+1.; if(me<.5) for(int i=1;i<=40;i++){ float R=float(i); if(R>far) break; int m=int(min(32.,8.+R*4.)); for(int j=0;j<32;j++){ if(j>=m) break; float a=float(j)/float(m)*TT; if(on(c+floor(vec2(cos(a),sin(a))*R+.5))>.5){ D=R; break; } } if(D<99.) break; }
        bool in1=$way>.5?me<.5:me>.5; vec3 o=uBg, base=$fill<.5?uRamp[max(0,uRn-1)]:$fill<1.5?S(uv).rgb:uBg; if(in1) o=base; if(me<.5&&D<99.){ float k=D-1.-ph()*$gap, z=mod(k,$gap), q=floor((D-1.)/$gap); if(D<=$rings*$gap&&(z<min($line,$gap)&&(z>=0.))&&$gap>1.) o=uPal[int(mod(q,float(max(1,uPn))))]; if($gap<1.5&&D<=$rings) o=uPal[int(mod(q,float(max(1,uPn))))]; } return vec4(o,1.); }`,
    },
    {
      id: 'thermal', g: 'light', n: ['Calor', 'Heat glow'],
      p: [
        r('glow', 'Brilho em volta', 'Glow around', 0, 300, 1, 110, '%', 50, 200),
        r('soft', 'Macio', 'Softness', 0, 100, 1, 45, '%', 15, 80),
        r('rep', 'Repetir as cores', 'Color repeats', 50, 800, 5, 100, '%', 100, 220),
        r('lift', 'Luz', 'Light', -100, 100, 1, 0, '%', -25, 25),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 125, '%', 90, 190),
        r('edge', 'Borda acesa', 'Lit edge', 0, 300, 1, 60, '%', 0, 140),
        r('run', 'A cor anda', 'Colors move', 0, 100, 1, 0, '%'),
        r('grain', 'Grão', 'Grain', 0, 300, 1, 70, '%', 20, 130),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('neg', 'Inverter', 'Invert'),
      ],
      glsl: `vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), L0=log2(M/1000.*(1.+$soft*.5)); float a=0.,w=0.; vec2 px=1./uRes; for(int i=0;i<16;i++){ float f=float(i)+.5, r=sqrt(f/16.)*M*.0009*$soft, an=f*2.39996; float k=1.; a+=k*lum(pic(uv+vec2(cos(an),sin(an))*r*px,max(0.,L0+.5))); w+=k; } a/=w; float g=0.; for(int i=0;i<16;i++){ float f=float(i)+.5, r=sqrt(f/16.)*M*.14, an=f*2.39996+.7; g+=lum(pic(uv+vec2(cos(an),sin(an))*r*px,log2(M*.05))); } g/=16.;
        if($neg>.5){ a=1.-a; g=1.-g; } float e=abs(a-g); a=clamp((a-.5)*$con*.01+.5+$lift*.005,0.,1.); float t=a+(g-.25)*$glow*.0045*(1.-a)+e*$edge*.003; t=t*$rep*.01; if($rep>101.||$run>0.){ t+=ph()*2.*step(.5,$run); t=1.-abs(mod(t,2.)-1.); } vec3 o=heat(clamp(t,0.,1.)); return vec4(o+grit(uv)*$grain*.0026,1.); }`,
    },
    {
      id: 'strata', g: 'break', n: ['Fatias desencontradas', 'Offset slices'],
      p: [
        n('count', 'Fatias', 'Slices', 2, 300, 1, 40, 14, 90),
        s('dir', 'Direção', 'Direction', [['Em pé', 'Upright'], ['Deitadas', 'Sideways']], 0),
        r('amt', 'Quanto sai do lugar', 'How far it moves', 0, 300, 1, 60, '%', 20, 140),
        s('way', 'Movimento', 'Movement', [['Sorteado', 'Random'], ['Pelo tom', 'By tone'], ['Onda', 'Wave']], 0),
        r('split', 'Arco-íris na borda', 'Rainbow edges', 0, 400, 1, 100, '%', 30, 200),
        r('vary', 'Largura varia', 'Width variation', 0, 100, 1, 60, '%', 0, 100),
        n('grid', 'Grid por cima', 'Grid on top', 0, 120, 1, 0, 0, 40),
        r('line', 'Linha do grid', 'Grid line', 1, 100, 1, 20, '%', 10, 40),
        d(),
      ],
      show: { line: (v) => v.grid > 0 },
      glsl: `vec4 fx(vec2 uv){ bool h=$dir>.5; vec2 u=h?uv.yx:uv; float x=u.x*$count; x+=(noise(vec2(floor(x)*.0+u.x*$count*.37,$seed))-.5)*$vary*.03; float c=floor(x); vec3 o=vec3(0.); float t=lum(pic(h?vec2(.5,(c+.5)/$count):vec2((c+.5)/$count,.5),lod(4.)));
        float a=$way<.5?(hash(vec2(c,$seed))-.5)*step(.25,hash(vec2(c,$seed+2.))):$way<1.5?t-.5:.5*sin(c/$count*TT*2.+$seed); if(uMv>0.) a*=cos(uPh+($way<.5?hash(vec2(c,5.))*TT:c*.12)); a*=$amt*.0045; for(int i=0;i<3;i++){ float y=u.y+a+(float(i)-1.)*$split*.00016*(1.+6.*abs(a)*8.); y=1.-abs(mod(y+2.,2.)-1.); vec2 q=vec2(u.x,y); o[i]=S(clamp(h?q.yx:q,.001,.999))[i]; }
        if($grid>.5){ vec2 g=abs(fract(G(uv,$grid))-.5); float aa=$grid/max(uRes.x,uRes.y); float w=$line*.0025+aa*.5; o=mix(o,uBg,smoothstep(w,w-aa,.5-max(g.x,g.y))); } return vec4(o,1.); }`,
    },
    {
      id: 'tubes', g: 'make', n: ['Tubos e placas', 'Tubes and plates'],
      p: [
        n('count', 'Quantos no lado maior', 'How many on the long side', 1, 60, 1, 9, 4, 16),
        s('kind', 'Forma', 'Shape', [['Tubo', 'Tube'], ['Placa', 'Plate'], ['Caixa', 'Box'], ['Disco cheio', 'Solid disc']], 0),
        r('deep', 'Profundidade', 'Depth', 0, 96, 1, 55, '%', 30, 80),
        r('size', 'Tamanho', 'Size', 10, 100, 1, 78, '%', 60, 96),
        r('hole', 'Buraco', 'Hole', 0, 98, 1, 72, '%', 50, 88),
        r('cycle', 'Cores ao longo do tubo', 'Colors along the tube', 0, 400, 1, 80, '%', 20, 180),
        r('tone', 'Tamanho pelo tom', 'Size by tone', 0, 100, 1, 50, '%', 0, 80),
        r('fade', 'Escurece no fundo', 'Darker at the back', 0, 100, 1, 60, '%', 20, 90),
        r('cx', 'Centro na horizontal', 'Horizontal center', 0, 100, 1, 50),
        r('cy', 'Centro na vertical', 'Vertical center', 0, 100, 1, 50),
        ink(1), d(),
      ],
      show: { hole: (v) => v.kind === 0 || v.kind === 2 },
      glsl: `vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y); vec2 V=vec2($cx,100.-$cy)*.01; if(uMv>0.) V+=vec2(cos(uPh),sin(uPh))*.09; vec2 o=.5*(uRes/M*$count-floor(uRes/M*$count+.5)); vec3 col=uBg; const int N=64;
        for(int i=0;i<N;i++){ float z=float(i)/float(N), s=1.-z*$deep*.01; vec2 p=(uv-V)/s+V; if(p.x<-.6||p.y<-.6||p.x>1.6||p.y>1.6) continue; vec2 g=p*uRes/M*$count-o, c=floor(g), f=g-c-.5; vec2 at=((c+.5+o)/$count)*M/uRes; if(at.x<-.02||at.y<-.02||at.x>1.02||at.y>1.02) continue; vec3 A=pic(at,lod($count)); float t=lum(A); float R=$size*.005*mix(1.,.25+.85*t,$tone*.01), d=length(f), q=max(abs(f.x),abs(f.y)), H=$hole*.01; bool in1=$kind<.5?d<R&&d>R*H:$kind<1.5?abs(f.x)<R&&abs(f.y)<R*.24:$kind<2.5?q<R&&q>R*H:d<R; if(!in1) continue;
          vec3 k=$ink<.5?A*(1.+.6*sin(z*$cycle*.06)):flow(hash(c+$seed)+t*.3+z*$cycle*.01+ph()*.0+(uMv>0.?uPh/TT:0.)); k*=1.-z*$fade*.01; if(i==0) k=mix(k,vec3(1.),.14); col=k; break; } return vec4(col,1.); }`,
    },
    {
      id: 'recolor', g: 'break', n: ['Células recoloridas', 'Recolored cells'],
      p: [
        n('count', 'Células no lado maior', 'Cells on the long side', 2, 160, 1, 22, 10, 50),
        r('amt', 'Quantas mudam', 'How many change', 0, 100, 1, 34, '%', 15, 60),
        r('group', 'Andam em grupo', 'Clumped', 0, 100, 1, 60, '%', 20, 100),
        s('how', 'O que muda', 'What changes', [['Troca a cor', 'Swap color'], ['Negativo', 'Negative'], ['Tons da paleta', 'Palette tones'], ['Um de cada', 'Mixed']], 3),
        r('zoom', 'Desloca o pedaço', 'Shift the piece', 0, 300, 1, 30, '%', 0, 120),
        r('wide', 'Estica na horizontal', 'Stretch sideways', 100, 1200, 10, 100, '%', 100, 400),
        r('line', 'Contorno', 'Outline', 0, 60, 1, 0, '%', 0, 10), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count); g.x/=$wide*.01; vec2 c=floor(g), f=g-c; float T=uMv>0.?floor(ph()*6.):0.; float h=hash(c+$seed+T*step(.7,hash(c+3.))*7.), z=mix(h,clamp((noise(c*.27+$seed*3.)-.5)*1.7+.5+(h-.5)*.35,0.,1.),$group*.01); vec3 A=S(uv).rgb; if(z>$amt*.01) return vec4(A,1.); float k=hash(c+$seed+40.);
        vec2 q=uv+(vec2(hash(c+7.),hash(c+8.))-.5)*$zoom*.01/$count*2.; A=S(clamp(q,.001,.999)).rgb; int m=$how>2.5?int(k*2.999):int($how+.5); vec3 o; if(m==0){ int b=0; float D=9.; for(int i=0;i<8;i++){ if(i>=uPn) break; float e=distance(uPal[i],A); if(e<D){ D=e; b=i; } } if(distance(uBg,A)<D) o=uPal[int(k*97.)%max(1,uPn)]; else { o=uPal[(b+1+int(hash(c+21.)*float(max(1,uPn-1))))%max(1,uPn)]; o*=clamp(.55+lum(A)*.8,.6,1.2); } } else if(m==1) o=1.-A; else o=step1(lum(A)); float w=$line*.005; if(min(min(f.x,1.-f.x),min(f.y,1.-f.y))<w) o=uBg; return vec4(o,1.); }`,
    },
    {
      id: 'etch', g: 'paper', n: ['Anéis gravados', 'Engraved rings'],
      p: [
        n('rings', 'Anéis', 'Rings', 6, 300, 1, 70, 40, 130),
        r('dash', 'Comprimento do traço', 'Dash length', 5, 800, 5, 100, '%', 40, 260),
        r('thin', 'Linha mais fina', 'Thinnest line', 0, 60, 1, 6, '%', 0, 18),
        r('thick', 'Linha mais grossa', 'Thickest line', 10, 100, 1, 88, '%', 65, 100),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 135, '%', 90, 220),
        r('cx', 'Centro na horizontal', 'Horizontal center', 0, 100, 1, 50),
        r('cy', 'Centro na vertical', 'Vertical center', 0, 100, 1, 50),
        r('wob', 'Tremido', 'Wobble', 0, 300, 1, 20, '%', 0, 100),
        s('cut', 'Traço', 'Stroke', [['Contínuo', 'Continuous'], ['Cortado', 'Dashed'], ['Tijolo', 'Brick']], 1),
        ink(1), b('neg', 'Inverter', 'Invert'), d(),
      ],
      show: { dash: (v) => v.cut > 0 },
      glsl: `vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y); vec2 C=vec2($cx,100.-$cy)*.01, p=(uv-C)*uRes/M; p+=(vec2(noise(p*9.+$seed),noise(p*9.+$seed+30.))-.5)*$wob*.0004; float R=length(p)*$rings, r=floor(R), f=R-r; float a=atan(p.y,p.x+1e-6)/TT+.5+(uMv>0.?(mod(r,2.)<.5?1.:-1.)*uPh/TT*floor(1.+3.*hash(vec2(r,2.)))/max(1.,floor((r+.5)*TT/max(.2,$dash*.03))):0.); float n=max(3.,floor((r+.5)*TT/max(.2,$dash*.03))), x=a*n+($cut>1.5?mod(r,2.)*.5:hash(vec2(r,$seed))*9.), c=floor(x), fx1=x-c;
        vec2 q=(r+.5)/$rings*normalize(p+1e-5); if($cut>.5){ float A2=((c+.5)-($cut>1.5?mod(r,2.)*.5:hash(vec2(r,$seed))*9.))/n; if(uMv>0.) A2-=(mod(r,2.)<.5?1.:-1.)*uPh/TT*floor(1.+3.*hash(vec2(r,2.)))/n; A2=(A2-.5)*TT; q=vec2(cos(A2),sin(A2))*(r+.5)/$rings; } vec3 A=pic(q*M/uRes+C,lod($rings)); float t=clamp((lum(A)-.5)*$con*.01+.5,0.,1.); if($neg>.5) t=1.-t; float w=mix($thin,$thick,t)*.005, aa=$rings/M*.7; float m=smoothstep(aa,-aa,abs(f-.5)-w); if($cut>.5){ float len=TT*(r+.5)/n; float e=min(fx1,1.-fx1)*len; m*=smoothstep(.04,.04+aa*2.,e-.06); if($cut<1.5) m*=step(hash(vec2(c,r+$seed)),t*1.5+.15); } return vec4(mix(uBg,$ink<.5?A:step1(t),m),1.); }`,
    },
    {
      id: 'softpix', g: 'dither', n: ['Pixel arredondado', 'Rounded pixel'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 8, 260, 1, 64, 34, 110),
        n('tones', 'Quantas cores', 'How many colors', 2, 8, 1, 4, 2, 6),
        r('round', 'Canto redondo', 'Round corners', 0, 100, 1, 100, '%', 50, 100),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 130, '%', 90, 200),
        r('mid', 'Clareia ou escurece', 'Lighter or darker', -100, 100, 1, 0, '%', -30, 30),
        r('dith', 'Mistura os tons', 'Mix the tones', 0, 200, 1, 20, '%', 0, 80),
        s('low', 'Tom mais escuro', 'Darkest tone', [['Vira fundo', 'Turns to background'], ['Tem cor', 'Has color']], 0),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('neg', 'Inverter', 'Invert'), d(),
      ],
      glsl: `float lv(vec2 c){ float t=lum(pic(iG(c+.5,$count),lod($count))); if($neg>.5) t=1.-t; t=(t-.5)*$con*.01+.5+$mid*.006+(hash(c+$seed+(uMv>0.?floor(ph()*4.):0.))-.5)*$dith*.004; return floor(clamp(t,0.,.9999)*$tones); }
        vec3 paint(float l){ if(l<.5&&$low<.5) return uBg; float z=$low<.5?l-1.:l, k=max(1.,$tones-($low<.5?1.:0.)); return uRamp[int(mod(floor(z*float(uRn)/k+.001),float(max(1,uRn))))]; }
        vec4 fx(vec2 uv){ vec2 g=G(uv,$count), c=floor(g), f=g-c-.5, s=sign(f+1e-6); float me=lv(c), a=lv(c+vec2(s.x,0.)), b=lv(c+vec2(0.,s.y)), e=lv(c+s); vec2 q=abs(f); float r=.5*$round*.01, aa=$count/max(uRes.x,uRes.y)*.7; float o=length(max(q-(.5-r),0.))-r, m=smoothstep(-aa,aa,o); float to=me;
          // canto pra fora some no vizinho; canto pra dentro é preenchido
          if(a<me&&b<me) to=max(max(a,b),min(e,me)); else if(a>me&&b>me) to=min(a,b); else m=0.; return vec4(mix(paint(me),paint(to),m),1.); }`,
    },
  ].map(make);
};
