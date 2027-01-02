// Fundos e peças: luz arrastada no scanner, matéria orgânica já em dither (que
// repete sem emenda), símbolos numa grade de pixel e a foto em peças de montar.
import { keyed, INK } from './effects-make.js';

const KIT = `
  vec3 inkAt(float x){ int n=max(1,uRn); x=clamp(x,0.,1.)*float(n-1); int i=int(x); return mix(uRamp[i],uRamp[min(n-1,i+1)],fract(x)); }
  float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.3; a*=.5; } return s; }
  float blue(vec2 c){ return texelFetch(uNoise,ivec2(mod(c,64.)),0).r*.98+.01; }`;
const make = (e) => ({ ...e, mip: true, ramp: 'order', glsl: keyed({ ...e, glsl: (e.p.some((p) => p.k === 'pull') ? INK(e.p.some((p) => p.k === 'back')) : '') + KIT + e.glsl }) });

export const GROUND = ({ r, n, s, b, d }) => {
  const swap = () => n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1);
  const pull = (min = 0) => r('pull', 'Segue a foto', 'Follows the photo', min, 100, 1, 0, '%', 0, 80);
  return [
    {
      id: 'sheen', g: 'make', n: ['Luz arrastada', 'Dragged light'],
      p: [
        s('kind', 'Que luz', 'Which light', [['Arrasto', 'Drag'], ['Clarão', 'Flare'], ['Fios', 'Strands'], ['Trancos', 'Jolts']], 0),
        r('ang', 'Ângulo', 'Angle', 0, 180, 1, 0, '°'),
        r('size', 'Tamanho', 'Size', 10, 600, 1, 100, '%', 55, 200),
        r('len', 'Comprimento do arrasto', 'Drag length', 10, 1000, 1, 100, '%', 40, 260),
        r('warp', 'Dobra', 'Bend', 0, 500, 1, 100, '%', 20, 220),
        r('cut', 'Leitura pulando', 'Skipping read', 0, 400, 1, 40, '%', 0, 160),
        r('lit', 'Quanto de luz', 'How much light', 0, 100, 1, 46, '%', 30, 66),
        r('hard', 'Dureza da luz', 'Light hardness', 10, 600, 1, 100, '%', 60, 220),
        r('aber', 'Aberração cromática', 'Chromatic aberration', 0, 800, 1, 100, '%', 40, 240),
        r('dust', 'Grão e sujeira', 'Grain and dust', 0, 400, 1, 70, '%', 20, 160),
        r('tint', 'Cores do tema', 'Theme colors', 0, 100, 1, 0, '%', 0, 100),
        pull(), swap(), d(),
      ],
      // a mesma leitura três vezes, cada cor um pouco adiante: é o que o sensor faz
      glsl: `float beam(vec2 p,float o,float sd){ int K=int($kind+.5); vec2 lp=vec2(cos(uPh),sin(uPh))*.22*step(1e-4,uMv); p.x+=o; float st=K==1?1.6:K==2?7.:5.; st*=$len*.01;
          float W=$warp*.01*(K==1?1.5:K==2?.5:.6); vec2 w=vec2(fb(p*vec2(.55,.8)+sd+lp),fb(p*vec2(.55,.8)+sd+31.-lp))-.48; p+=w*W*vec2(1.6,1.);
          float lines=K==3?9.:22.; float y=p.y*lines+noise(vec2(p.y*5.,sd))*3.; float id=floor(y), j=hash(vec2(id,sd+2.)); p.x+=(j-.5)*$cut*.01*(K==3?4.:1.1)*step(.35,hash(vec2(id,sd+5.))); if(K==3) p.y=mix(p.y,(id+.5)/lines,min(1.,$cut*.008));
          float a=fb(vec2(p.x/st*1.7,p.y*(K==1?1.9:3.4))+sd), m=noise(vec2(p.x/st*2.4+9.,p.y*8.)+sd), f=noise(vec2(p.x/st*4.4+3.,p.y*27.)+sd), h=noise(vec2(p.x/st*8.+1.,p.y*74.)+sd), v;
          if(K==1) v=(a-.48)*1.75+.5+(m-.5)*.16+(f-.5)*.12*smoothstep(.3,.7,m); else if(K==2){ float q1=noise(vec2(p.x/st*1.6,p.y*11.)+sd+60.), z1=noise(vec2(p.x/st*2.4,p.y*29.)+sd+80.), y1=noise(vec2(p.x/st*3.,p.y*63.)+sd+95.); v=(a-.48)*.7+.27+pow(1.-abs(2.*q1-1.),6.)*.38+pow(1.-abs(2.*z1-1.),7.)*.3+pow(1.-abs(2.*y1-1.),6.)*.18; } else v=(a-.48)*1.5+.48+(m-.5)*.52+(f-.5)*.34+(h-.5)*.16;
          return v; }
        vec4 fx(vec2 uv){ float sd=$seed*6.7, z=2.4/($size*.01); vec2 q=rot(radians($ang))*field(uv)*z; float k=$pull*.01, ph=k>0.?(shade(uv,10.)-.45)*.7*k:0.;
          float th=mix(.92,.18,$lit*.01), h=.2/($hard*.01), A=$aber*.00011*z*(.4+3.2*noise(q*1.3+sd)); vec3 c; vec2 off=vec2(.35,1.)*A*.5;
          for(int i=0;i<3;i++){ float o=float(i)-1.; float v=beam(q+off*o,A*o*2.4,sd)+ph; float hi=smoothstep(th-h*.3,th+h,v); float mid=smoothstep(th-.42,th+.04,v); c[i]=.03+.27*mid*mid+hi*sqrt(hi)*.74; }
          float D=$dust*.01; vec2 g=floor(uv*uRes/max(1.,uU*.9)); vec2 tk=vec2(floor(TURN*uPh/6.2831853*12.)*7.,3.); vec3 gr=vec3(hash(g+tk),hash(g+tk+41.),hash(g+tk+83.))-.5; float l=lum(c); c+=mix(vec3(gr.x),gr,.45)*D*.17*(.35+.9*(1.-abs(2.*l-1.)));
          vec2 sp=floor(q*vec2(26.,190.)/z*2.4+sd); float s1=hash(sp); if(s1<.0016*D){ float w=hash(sp+7.); c+=(w<.33?vec3(.9,.1,.15):w<.66?vec3(.1,.8,.3):vec3(.15,.3,1.))*.55; }
          if($tint>0.){ float t=clamp(lum(c),0.,1.); vec3 T=inkAt(pow(t,.8)); T+=(c-t)*.55; c=mix(c,T,$tint*.01); }
          return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'matter', g: 'make', n: ['Matéria em dither', 'Dithered matter'],
      p: [
        s('kind', 'Matéria', 'Matter', [['Tinta na água', 'Ink in water'], ['Raízes', 'Roots'], ['Bolhas', 'Bubbles'], ['Pelagem', 'Fur'], ['Escorrido', 'Drips'], ['Líquen', 'Lichen'], ['Tecido xadrez', 'Plaid'], ['Rasgado', 'Torn'], ['Labirinto', 'Maze']], 0),
        r('size', 'Tamanho do desenho', 'Pattern size', 15, 500, 1, 100, '%', 60, 180),
        r('long', 'Esticado', 'Stretched', 0, 100, 1, 0, '%', 0, 70),
        s('dir', 'Pra que lado', 'Which way', [['Deitado', 'Sideways'], ['Em pé', 'Upright'], ['Diagonal', 'Diagonal']], 0),
        r('warp', 'Quanto derrete', 'How melted', 0, 400, 1, 100, '%', 30, 200),
        r('con', 'Contraste', 'Contrast', 20, 400, 1, 100, '%', 80, 190),
        n('laps', 'Camadas repetidas', 'Repeated layers', 1, 12, 1, 1, 1, 4),
        n('inks', 'Quantas cores', 'How many colors', 2, 8, 1, 6, 4, 8),
        r('rim', 'Linha entre as cores', 'Line between colors', 0, 100, 1, 0, '%', 0, 45),
        s('pat', 'Dither', 'Dither', [['Areia', 'Sand'], ['Grade', 'Grid'], ['Riscos', 'Scratches'], ['Pontos', 'Dots'], ['Sem', 'None']], 0),
        n('dot', 'Tamanho do ponto', 'Dot size', 1, 40, 1, 3, 2, 5),
        r('mix', 'Mistura no dither', 'Dither blend', 0, 300, 1, 100, '%', 50, 170),
        n('rep', 'Repete na tela', 'Repeats on screen', 1, 12, 1, 1, 1, 1),
        pull(), swap(), d(),
      ],
      show: { mix: (v) => v.pat !== 4, dir: (v) => v.long > 0 },
      // tudo mora numa grade que volta ao começo: a borda direita encosta na esquerda
      glsl: `float ph(vec2 i,vec2 per){ return hash(mod(i,per)+$seed*3.1); }
        float pn(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ph(i,per),ph(i+vec2(1.,0.),per),f.x),mix(ph(i+vec2(0.,1.),per),ph(i+1.,per),f.x),f.y); }
        float pf(vec2 p,vec2 per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*pn(p+float(i)*5.,per); p*=2.; per*=2.; a*=.5; } return s; }
        vec3 wor(vec2 p,vec2 per){ vec2 b=floor(p); float A=9.,B=9.,h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=b+vec2(float(x),float(y)); float t=ph(c+.31,per)*6.2832+uPh; vec2 s=c+vec2(ph(c+.57,per),ph(c+.83,per))*.86+.07+vec2(cos(t),sin(t))*.07*step(1e-4,uMv); float q=length(p-s); if(q<A){ B=A; A=q; h=ph(c+.19,per); } else if(q<B) B=q; } return vec3(A,B,h); }
        float mass(vec2 q){ int K=int($kind+.5); float z=3.4/($size*.01), L=1.+$long*.05; int R=int($dir+.5); vec2 as=uRes/min(uRes.x,uRes.y); if(K==6||K==8) z*=.8; if(K==3){ L=1.+(L+.8)*1.2; } if(K==4){ L=1.+L*1.6; R=1; } if(K==7) L=2.+L*2.; if(K==1||K==2) z*=1.5;
          vec2 F=max(vec2(1.),floor(z*as*(R==1?vec2(L,1.):vec2(1.,L))/sqrt(L)*1.2+.5)); vec2 p=R==2?vec2((q.x+q.y)*F.x,(q.x-q.y)*F.y):q*F; vec2 per=F; float W=$warp*.01; vec2 lp=vec2(cos(uPh),sin(uPh))*.16*step(1e-4,uMv);
          vec2 w=vec2(pf(p+lp,per),pf(p+7.7-lp,per))-.48; float t;
          if(K==0){ vec2 k=p+w*W*2.6; vec2 w2=vec2(pf(k+3.,per),pf(k+11.,per))-.48; t=pf(k+w2*W*1.6,per)*1.25-.1+w2.x*.5; }
          else if(K==1){ vec3 v=wor(p+w*W*1.1,per), v2=wor(p*2.+w*W*1.6+3.,per*2.); float g=pn(p+2.,per), e=v.y-v.x, e2=v2.y-v2.x, wd=.03+.13*g*g, w2=.02+.05*g; float a=smoothstep(wd*1.5,wd*.5,e), c=smoothstep(w2*2.4,w2*.7,e2)*step(.38,pn(p*2.+9.,per*2.)); t=.4*smoothstep(.62,.0,e)+(pf(p*2.,per*2.)-.46)*.75; t=max(t,c*.72); t=mix(t,.98,a); }
          else if(K==2){ vec3 v=wor(p+w*W*.5,per); float g=.24+.3*v.z, dd=v.x/g; t=dd<1.?mix(.62,.2,dd*dd)+(pf(p*4.,per*4.)-.5)*.5:mix(.12,.95,smoothstep(1.,1.32,dd)); }
          else if(K==3){ float a=pn(p+w*W*1.9,per)*.62+pn(p*2.+w*W*1.4+4.,per*2.)*.3; t=.5+.62*sin(a*17.); }
          else if(K==4){ float c=pn(vec2(p.x*2.,0.),vec2(per.x*2.,1.))*.6+pn(vec2(p.x*6.,3.),vec2(per.x*6.,9.))*.4; t=.5-.5*cos(6.2832*(q.y+(c-.5)*.3*W+(w.x)*.12*W)); t=t*.86+(pn(p*vec2(6.,2.),per*vec2(6.,2.))-.5)*.4; }
          else if(K==5){ float a=pf(p*2.+w*W,per*2.), c=pn(p*7.,per*7.), e=pn(p*17.,per*17.); t=.5+(a-.48)*1.7+(c-.5)*.75+(e-.5)*.4; }
          else if(K==6){ vec2 g=p+w*W*.04; float a=pn(vec2(g.x*2.,1.),vec2(per.x*2.,5.)), c=pn(vec2(g.y*2.,2.),vec2(per.y*2.,5.)), a2=pn(vec2(g.x*7.,3.),vec2(per.x*7.,5.)), c2=pn(vec2(g.y*7.,4.),vec2(per.y*7.,5.)); vec2 th=floor(q*F*24.); float tw=mod(th.x+th.y,4.)<2.?1.:0.; t=mix(a*.65+a2*.35,c*.65+c2*.35,tw); t=(t-.5)*1.7+.5; }
          else if(K==7){ float row=floor(q.y*F.y*9.), j=ph(vec2(row,2.),vec2(F.y*9.,7.))-.5, j2=pn(vec2(q.y*F.y*3.,4.),vec2(F.y*3.,9.))-.5; vec2 k=p+vec2((j*.9+j2*2.)*W,0.); t=pf(k,per)*1.5-.24+(pn(k*vec2(2.,4.),per*vec2(2.,4.))-.5)*.5; }
          else { float a=pn(p+w*W*.9,per)-.5, c=pn(p*2.+5.+w*W,per*2.)-.5; t=.5+.6*sin((a+c*.5)*31.); }
          return t; }
        vec4 fx(vec2 uv){ float rp=max(1.,floor($rep+.5)), px=max(1.,floor($dot*uU+.5)); vec2 nd=max(vec2(8.),floor(uRes/rp/px/8.+.5)*8.); vec2 u=uv*rp, tile=floor(u), cell=floor((u-tile)*nd), q=(cell+.5)/nd; int P=int($pat+.5); if(P==4) q=u-tile;
          float t=(mass(q)-.5)*$con*.013+.5; if($pull>0.) t=mix(t,shade((tile+q)/rp,4.)+(t-.5)*.3,$pull*.01); float lp=floor($laps+.5); if(lp>1.) t=1.-abs(2.*fract(t*lp*.5)-1.);
          int N=int(min(float(max(2,uRn)),max(2.,floor($inks+.5)))); float x=clamp(t,0.,1.)*float(N-1), th=.5;
          if(P==0) th=blue(cell); else if(P==1){ ivec2 c=ivec2(mod(cell,8.)); int v=0; for(int i=0;i<3;i++){ int X=(c.x>>i)&1,Y=(c.y>>i)&1; v|=((X^Y)|(Y<<1))<<(4-2*i); } th=(float(v)+.5)/64.; } else if(P==2){ float c=blue(vec2(cell.x,floor(cell.y/6.)+floor(cell.x*5.)))*.7+.3*blue(cell+9.); th=c; } else if(P==3){ vec2 c=mod(cell,8.)-3.5; vec2 e=mod(cell+4.,8.)-3.5; th=clamp(min(length(c),length(e)+.01)/4.2,.02,.98); if(length(e)<length(c)) th=1.-th; }
          float M=P==4?0.:$mix*.01, R=$rim*.006; bool edge=R>0.&&abs(fract(x)-.5)<R&&x>.2&&x<float(N-1)-.2; int i=int(clamp(floor(x+.5+(th-.5)*M),0.,float(N-1))); if(edge) i=0; int id=N==max(2,uRn)?i:int(floor(float(i)*float(uRn-1)/float(N-1)+.5));
          return vec4(uRamp[clamp(id,0,max(0,uRn-1))],1.); }`,
    },
    {
      id: 'glyphs', g: 'make', n: ['Símbolos em pixel', 'Pixel symbols'], icons: true,
      p: [
        n('count', 'Quantos na largura', 'How many across', 6, 220, 1, 46, 26, 80),
        s('form', 'Desenho', 'Drawing', [['Solto', 'Loose'], ['Bola', 'Ball'], ['Anel', 'Ring'], ['Moldura', 'Frame'], ['Estrela', 'Star'], ['Galhos', 'Branches'], ['Faixa', 'Band'], ['Mapa', 'Map']], 5),
        s('what', 'Símbolos', 'Symbols', [['Todos', 'All'], ['Quadrados', 'Squares'], ['Pontos', 'Dots'], ['Linhas', 'Lines'], ['Formas do Kata', 'Kata shapes']], 0),
        r('size', 'Tamanho do desenho', 'Drawing size', 20, 300, 1, 100, '%', 80, 130),
        r('fill', 'Quanto preenche', 'How filled', 0, 100, 1, 58, '%', 40, 78),
        r('holes', 'Falhas', 'Gaps', 0, 100, 1, 22, '%', 5, 50),
        r('mess', 'Desordem', 'Disorder', 0, 300, 1, 100, '%', 50, 180),
        r('clump', 'Tamanho dos grupos', 'Group size', 20, 500, 1, 100, '%', 60, 220),
        n('deep', 'Camadas', 'Layers', 1, 5, 1, 3, 2, 4),
        r('mark', 'Tamanho do símbolo', 'Symbol size', 10, 100, 1, 88, '%', 70, 100),
        s('sym', 'Espelho', 'Mirror', [['Sem', 'None'], ['Dos lados', 'Sides'], ['Dos 4 lados', 'All 4 sides']], 1),
        s('back', 'Atrás', 'Behind', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0),
        pull(-100), swap(), d(),
      ],
      glsl: `float sil(vec2 p,float f,float sd){ int F=int(f+.5); p/=max(.05,$size*.01); float a=atan(p.y,p.x+1e-6), l=length(p), nz=(noise(p*3.+sd)-.5)*.34*$mess*.01; float asp=max(uRes.x,uRes.y)/min(uRes.x,uRes.y)*.5; vec2 hs=uRes/min(uRes.x,uRes.y)*.5;
          if(F==0) return .18+nz*2.4; if(F==1) return .36-l+nz*.5; if(F==2) return .085-abs(l-.33-.03*sin(a*6.+sd))+nz*.34; if(F==3){ vec2 q=abs(p)-hs+.13; return .075-abs(max(q.x,q.y))+nz*.4; }
          if(F==4){ float k=.62832, e=abs(mod(a-1.5708+k,2.*k)-k); vec2 q=l*vec2(cos(e),sin(e)), A=vec2(.47,0.), B=.2*vec2(cos(k),sin(k)); vec2 t=normalize(B-A); return ((q.x-A.x)*t.y-(q.y-A.y)*t.x)*-1.+nz*.2; }
          if(F==5){ float m=-1.; for(int i=0;i<7;i++){ float t=float(i), an=(t+.5)/7.*3.1416*(sd<0.?1.:2.)+hash(vec2(t,sd))*1.; vec2 q=rot(an)*p; float s=q.x, w=.05*(1.-s*1.6)+.012; float y=q.y+sin(s*9.+hash(vec2(t,sd+3.))*6.3)*.07*$mess*.01; float d=s>-.02&&s<.5?w-abs(y):-1.; d=max(d,.052*(.6+hash(vec2(t,sd+8.)))-length(vec2(s-.4,y))); m=max(m,d); } return m*1.6+nz*.18; }
          if(F==6) return .13-abs(p.y+(noise(vec2(p.x*3.,sd))-.5)*.3*$mess*.01)+nz*.6; return (noise(p*2.2+sd)*.6+noise(p*5.+sd)*.4-.5)*.9; }
        vec4 fx(vec2 uv){ float sd=$seed*4.9; vec3 col=ground(uv); float mn=min(uRes.x,uRes.y); vec2 lp=vec2(cos(uPh),sin(uPh))*.55*step(1e-4,uMv); int L=int($deep+.5);
          for(int l=0;l<5;l++){ if(l>=L) break; float fl=float(l), N=floor($count+.5); N=l==1?N*2.:l==3?max(3.,floor(N*.5)):N; float cs=uRes.x/N; vec2 g=(uv-.5)*uRes/cs; if(mod(N,2.)>.5) g+=.5; vec2 id=floor(g), f=fract(g); vec2 ce=(id+.5-(mod(N,2.)>.5?.5:0.))*cs/mn; vec2 m=ce; if($sym>.5){ if(m.x<0.) f.x=1.-f.x; m.x=abs(m.x); } if($sym>1.5){ if(m.y<0.) f.y=1.-f.y; m.y=abs(m.y); }
            vec2 key=floor(m*mn/cs*2.+.5); float v=sil(m,$form,sd), k=$pull*.01; if(k!=0.) v=mix(v,(k>0.?.62-shade(unfield(ce),cs/uU):shade(unfield(ce),cs/uU)-.42)*.8,abs(k));
            float ls=sd+fl*17.; float cl=6.5/($clump*.01); float grp=noise(m*cl+ls+lp), pick=noise(m*cl*1.35+ls+50.), h=hash(key+ls);
            v+=(grp-.5)*.24*$mess*.01+($fill-50.)*.004-(l==0?0.:l==1?.02:.05); if(v<0.) continue; if(h<$holes*.01*(1.1-smoothstep(0.,.16,v)*.7)) continue; if(l>0&&grp<.42+.05*fl) continue;
            float w=$what, S=$mark*.01; vec2 c=f-.5; float aa=1.2/cs, a=0.; int T=int(floor(fract(pick*3.1+hash(vec2(fl,sd+4.)))*8.)); if(w>.5&&w<1.5) T=T<4?0:T<6?1:3; else if(w>1.5&&w<2.5) T=T<4?2:T<6?6:8; else if(w>2.5&&w<3.5) T=T<3?5:T<6?7:3;
            float bx=max(abs(c.x),abs(c.y)); if(w>3.5){ int I=int(floor(pick*3.*float(max(1,uIn))))%max(1,uIn); vec2 q=c/S+.5; a=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?0.:step(icon(q,I),uCov[I]); }
            else if(T==0) a=clamp((.5*mix(S,1.,step(.86,S))-bx)/aa+.5,0.,1.); else if(T==1) a=clamp((.34*S-bx)/aa+.5,0.,1.); else if(T==2) a=clamp((.46*S-length(c))/aa+.5,0.,1.); else if(T==3) a=clamp((.46*S-bx)/aa+.5,0.,1.)*clamp((bx-.3*S)/aa+.5,0.,1.);
            else if(T==4){ float e=c.y+.44*S; float t=min(e,(S*.88-e)*.5-abs(c.x)); a=clamp(t/aa+.5,0.,1.); } else if(T==5) a=clamp((.17-abs(fract(f.y*2.)-.5))/aa/2.+.5,0.,1.); else if(T==6){ vec2 q=fract(f*3.)-.5; a=clamp((.33*S-length(q))/aa/3.+.5,0.,1.); } else if(T==7) a=clamp((.17-abs(fract(f.x*2.)-.5))/aa/2.+.5,0.,1.); else a=clamp((.46*S-length(c))/aa+.5,0.,1.)*clamp((length(c)-.3*S)/aa+.5,0.,1.);
            float hc=fract(noise(m*cl*.8+ls+90.)*2.3+hash(vec2(fl,sd+12.))+(h>.9?.37:0.)); vec3 C=ink(1.01/float(max(1,uRn))+hc*(1.-1.02/float(max(1,uRn)))); if(k>0.&&hash(key+3.)<k*.35) C=SL(unfield(ce),log2(max(1.,cs))).rgb; col=mix(col,C,a); }
          return vec4(col,1.); }`,
    },
    {
      id: 'toy', g: 'kata', n: ['Peças de montar', 'Building blocks'], icons: true,
      p: [
        n('count', 'Quantas na largura', 'How many across', 4, 240, 1, 44, 24, 80),
        s('kind', 'Tamanho das peças', 'Block size', [['De um', 'Single'], ['Misturadas', 'Mixed'], ['De quatro', 'Four'], ['Compridas', 'Long']], 1),
        s('stud', 'Pino', 'Stud', [['Redondo', 'Round'], ['Quadrado', 'Square'], ['Furado', 'Hollow'], ['Forma do Kata', 'Kata shape']], 0),
        r('big', 'Tamanho do pino', 'Stud size', 0, 96, 1, 62, '%', 50, 78),
        r('high', 'Altura do pino', 'Stud height', 0, 400, 1, 100, '%', 50, 200),
        r('gap', 'Vão entre as peças', 'Gap between blocks', 0, 100, 1, 26, '%', 10, 50),
        r('deep', 'Claro fica mais alto', 'Lights sit higher', 0, 400, 1, 60, '%', 0, 200),
        r('ang', 'De onde vem a luz', 'Light direction', 0, 360, 1, 130, '°'),
        r('shine', 'Brilho do plástico', 'Plastic shine', 0, 400, 1, 90, '%', 30, 180),
        r('vary', 'Tom de cada peça', 'Tone of each block', 0, 300, 1, 40, '%', 10, 110),
        s('col', 'Cores', 'Colors', [['Da foto', 'From the photo'], ['Poucas cores', 'Few colors'], ['Do tema', 'From the theme']], 1),
        n('few', 'Tons por cor', 'Tones per color', 2, 24, 1, 6, 4, 9),
        r('lost', 'Peças que faltam', 'Missing blocks', 0, 100, 1, 0, '%', 0, 16),
        swap(), d(),
      ],
      show: { few: (v) => v.col === 1, high: (v) => v.big > 0 },
      glsl: `vec3 pieceTone(vec2 u,float cs,float h){ vec3 c=SL(clamp(u,.001,.999),log2(max(1.,cs))).rgb; if($col>.5&&$col<1.5){ float n=max(2.,$few)-1.; float l=lum(c); vec3 k=c-l; k*=1.18; c=floor((l+k)*n+.5)/n; } else if($col>1.5){ float l=clamp((lum(c)-.5)*1.2+.5,0.,.999), n=float(max(2,uRn)); c=uRamp[int(clamp(floor(l*(n-1.)+.5+(h-.5)*.7),0.,n-1.))]; } return c*(1.+(h-.5)*$vary*.005); }
        // a peça onde a casa cai: canto e tamanho, em casas
        vec4 pieceAt(vec2 id,float cs){ int K=int($kind+.5); float sd=$seed*3.7; if(K==0) return vec4(id,1.,1.); if(K==2){ vec2 o=floor(id/2.)*2.; return vec4(o,2.,2.); }
          float M=4.; if(K==3){ float r=floor(id.y/2.); float x=id.x+mod(r,2.)*2.; vec2 o=vec2(floor(x/M)*M-mod(r,2.)*2.,r*2.); return vec4(o,M,2.); }
          float sh=floor(hash(vec2(id.y,sd))*4.), x=id.x+sh, b=floor(x/M)*M, i=x-b, h=hash(vec2(b,id.y+sd)); vec2 q=h<.22?vec2(0.,4.):h<.5?(i<2.?vec2(0.,2.):vec2(2.,2.)):h<.66?(i<1.?vec2(0.,1.):vec2(1.,3.)):h<.8?(i<3.?vec2(0.,3.):vec2(3.,1.)):h<.9?(i<2.?vec2(0.,2.):vec2(i,1.)):vec2(i,1.);
          vec2 o=vec2(b-sh+q.x,id.y); if(q.y>1.){ vec3 A=SL((o+.5)*cs/uRes,log2(cs)).rgb, B=SL((o+vec2(q.y-.5,.5))*cs/uRes,log2(cs)).rgb, C=SL((o+vec2(q.y*.5,.5))*cs/uRes,log2(cs)).rgb; if(length(A-B)+length(A-C)>.2) return vec4(id,1.,1.); } return vec4(o,q.y,1.); }
        float rise(vec4 q,float cs){ return lum(SL((q.xy+q.zw*.5)*cs/uRes,log2(cs)).rgb)*$deep*.01; }
        float pin(vec2 c,float R,int I){ int T=int($stud+.5); if(T==1){ vec2 q=abs(c)-R*.62; return length(max(q,0.))+min(max(q.x,q.y),0.)-R*.24; } return length(c)-R; }
        vec4 fx(vec2 uv){ float cs=uRes.x/floor($count+.5); vec2 g=uv*uRes/cs, id=floor(g), f=g-id; vec4 q=pieceAt(id,cs); vec2 mid=(q.xy+q.zw*.5)*cs/uRes; float h=hash(q.xy+$seed*2.3); vec3 base=pieceTone(mid,cs,h); float a=radians($ang), px=1./cs; vec2 Ld=vec2(cos(a),sin(a)); if(uMv>0.) Ld=rot(sin(uPh)*.5)*Ld; vec3 c=base; float me=rise(q,cs);
          bool gone=hash(q.xy+$seed*5.+9.)<$lost*.01; if(gone){ c=uBg; c*=.9; }
          // o vizinho mais alto do lado da luz faz sombra nesta
          float sh=0.; for(int i=1;i<=4;i++){ vec2 w=g+Ld*float(i)*.17; vec4 o=pieceAt(floor(w),cs); if(o.xy!=q.xy){ bool og=hash(o.xy+$seed*5.+9.)<$lost*.01; float up=(og?-.6:rise(o,cs))-(gone?-.6:me)-float(i)*.11; sh=max(sh,smoothstep(0.,.18,up)*(1.-float(i)*.14)); } } 
          vec2 pc=g-q.xy, hs=q.zw*.5, e=hs-abs(pc-hs); float E=min(e.x,e.y); vec2 nr=e.x<e.y?vec2(sign(pc.x-hs.x),0.):vec2(0.,sign(pc.y-hs.y)); float G=$gap*.0011;
          float lit=dot(nr,Ld); c*=1.+lit*.3*smoothstep(.085,.03,E); c*=1.-.42*sh; c*=1.-.85*smoothstep(G+px,G-px*.5,E)*step(.5,$gap);
          if($big>0.){ vec2 k=f-.5; float R=$big*.005, H=$high*.01; int T=int($stud+.5); 
            float drop=smoothstep(.1*H+.02,-.02,pin(k+Ld*.085*H,R,0)); c*=1.-.4*min(1.,H)*drop;
            if(T==3&&uIn>0){ int I=int(h*float(uIn))%uIn; vec2 z=k/(R*2.)+.5; float on=(z.x<0.||z.y<0.||z.x>1.||z.y>1.)?0.:step(icon(z,I),uCov[I]); vec2 z2=z-Ld*.09*H; float on2=(z2.x<0.||z2.y<0.||z2.x>1.||z2.y>1.)?0.:step(icon(z2,I),uCov[I]); vec3 top=base*(1.07+.16*H*(on-on2)); c=mix(c,gone?c:top+on*(1.-on2)*.16*min(1.5,H),on); }
            else { float D=pin(k,R,0); float in_=smoothstep(px*.7,-px*.7,D); vec2 nn=normalize(k+1e-5); float side=dot(nn,Ld), rim=smoothstep(-.075*max(.5,H),-.004,D); vec3 top=base*1.06; top*=1.+side*rim*.5*min(1.6,H); top+=pow(max(0.,side),5.)*rim*$shine*.0036; top+=smoothstep(.13,0.,length(k-Ld*R*.38))*$shine*.0011; if(T==2){ float D2=length(k)-R*.52; top*=1.-.5*smoothstep(px,-px,D2)*(.6-.5*dot(nn,Ld)); } c=mix(c,gone?c*.96:top,in_); } }
          c+=pow(max(0.,1.-length((pc/q.zw-.5)-Ld*.28)*2.2),2.)*$shine*.0007*(gone?0.:1.);
          return vec4(clamp(c,0.,1.),1.); }`,
    },
  ].map(make);
};
