// Os acabamentos que o Dataviz e as outras abas usam por cima do desenho
// (core/finish.js), um efeito pra cada, com mais ajustes. No Studio eles entram na
// pilha como qualquer outro: máscara, mistura, animação e som.
import { keyed } from './effects-make.js';

const LIB = `
#define UN (max(uRes.x,uRes.y)/1000.)
float fb(vec2 p){ return noise(p)*.5+noise(p*2.13+7.)*.3+noise(p*4.31+3.)*.2; }
vec4 M1(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); }
// quatro toques giram em volta do ponto: o desfoque sai liso, sem quadrados
vec4 MB(vec2 u,float l){ if(l<=.01) return M1(u,0.); vec2 e=exp2(l)*.6/uRes; return (M1(u+e*vec2(.4,1.),l)+M1(u+e*vec2(-1.,.4),l)+M1(u+e*vec2(-.4,-1.),l)+M1(u+e*vec2(1.,-.4),l))*.25; }
vec2 PX(vec2 uv){ return uv*uRes/UN; }
vec2 mid(vec2 uv){ return (uv-.5)*uRes/max(uRes.x,uRes.y); }
vec2 unmid(vec2 p){ return p*max(uRes.x,uRes.y)/uRes+.5; }
float beatOf(float n){ return uMv>0.?floor(uPh/6.2831853*n):0.; }
vec3 tint(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
vec3 sheet(int k){ return k==1?vec3(1.):k==2?vec3(.02):k==3?SL(vec2(.012,.988),3.).rgb:uBg; }
float by2(vec2 a){ a=floor(a); return fract(a.x*.5+a.y*a.y*.75); }
float bay(vec2 a){ return by2(.25*a)*.0625+by2(.5*a)*.25+by2(a); }
`;

export const FINISHES = ({ r, n, s, d }) => {
  const again = () => n('redraw', 'Redesenha por volta', 'Redraws per loop', 0, 48, 1, 12, 6, 24);
  const paper = (def = 0) => s('sheet', 'Cor do papel', 'Paper color', [['Fundo do tema', 'Theme background'], ['Branco', 'White'], ['Preto', 'Black'], ['Da imagem', 'From image']], def);
  const all = [
    {
      id: 'bloom', g: 'light', n: ['Bloom', 'Bloom'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 400, 1, 120, '%', 60, 200),
        r('reach', 'Alcance', 'Reach', 0, 100, 1, 60, '%', 35, 90),
        r('pop', 'Cor da luz', 'Light color', 0, 200, 1, 90, '%', 40, 150),
        r('from', 'A partir de que brilho', 'From which brightness', 0, 100, 1, 20, '%', 5, 50),
        r('split', 'Borda fria e quente', 'Cool and warm edge', 0, 200, 1, 60, '%', 0, 120),
      ],
      glsl: `vec4 fx(vec2 uv){ vec4 c=S(uv); vec3 g=vec3(0.); float n=0., e=$from*.01, w=$split*.01; for(int i=0;i<7;i++){ float k=float(i)/6., a=exp(-k*1.05); vec3 s=MB(uv,1.4+k*(2.6+$reach*.048)).rgb; float m=max(s.r,max(s.g,s.b)); s*=smoothstep(e-.12,e+.22,m); g+=s*mix(vec3(1.),mix(vec3(.72,.95,1.25),vec3(1.3,.98,.72),k),w)*a; n+=a; } g/=n;
        float m=max(g.r,max(g.g,g.b)); g=m*pow(g/max(m,.001),vec3(1.+$pop*.014)); vec3 av=MB(vec2(.5),9.).rgb; float hot=smoothstep(.3,.85,dot(av,vec3(.3,.6,.1))); vec3 o=c.rgb+g*$amt*.011*(1.-clamp(c.rgb,0.,1.)*.72)*(1.-.86*hot); return vec4(clamp(o,0.,1.),c.a); }`,
    },
    // ---- tecido ----
    {
      id: 'loom', g: 'kata', n: ['Fio de tear', 'Woven threads'],
      p: [
        n('count', 'Quantos fios', 'Thread count', 20, 600, 1, 140, 90, 240),
        r('amt', 'Relevo do fio', 'Thread relief', 0, 200, 1, 100, '%', 60, 140),
        r('comb', 'Pente torto', 'Uneven comb', 0, 300, 1, 100, '%', 40, 180),
        r('shift', 'Cor que escapa', 'Color drift', 0, 400, 1, 100, '%', 30, 220),
        n('skip', 'Salto da trama', 'Weave skip', 2, 12, 1, 4, 2, 6),
        r('fuzz', 'Fibra', 'Fibers', 0, 300, 1, 100, '%', 50, 180),
        d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float N=$count, k=$comb*.01, w=min(2.,.3+k*.4), sd=$seed*9.1, dr=$shift*.01; vec2 p=mid(uv), g=p*N;
        g.x+=(noise(vec2(g.x*.62,3.+sd))-.5)*1.25*w*k+(noise(vec2(g.x*.09,9.+sd))-.5)*3.*w*k; g.y+=(noise(vec2(g.y*.5,17.+sd))-.5)*1.1*w*k+(noise(vec2(g.y*.07,g.x*.013+sd))-.5)*2.6*w*k;
        vec2 id=floor(g), f=g-id-.5; float up=step(.5,mod(id.x*2.+id.y+floor(hash(vec2(id.x,5.+sd))*1.4),$skip)); float th=up>.5?id.x:id.y+500., ac=up>.5?f.x:f.y, al=up>.5?g.y:g.x;
        float go=uMv*sin(uPh+th*.7)*.6; p=up>.5?vec2(p.x-f.x/N,p.y+((hash(vec2(th,1.+sd))-.5)*5.5+(noise(vec2(th*3.7,al*.12))-.5)*3.+go)*dr/N):vec2(p.x+((hash(vec2(th,2.+sd))-.5)*2.5+go)*dr/N,p.y-f.y/N);
        float sh=(1.16-2.5*ac*ac)*(.8+.4*hash(vec2(th,7.)))*(1.+(noise(vec2(ac*7.+th*9.,al*1.7))-.5)*.34*$fuzz*.01)*(up>.5?1.:.62);
        return vec4(clamp(MB(unmid(p),max(0.,log2(max(uRes.x,uRes.y)/N)-1.5)).rgb*mix(1.,sh,$amt*.01),0.,1.),1.); }`,
    },
    {
      id: 'knit', g: 'kata', n: ['Tricô', 'Knit'],
      p: [
        n('count', 'Pontos no lado maior', 'Stitches on the long side', 12, 400, 1, 84, 50, 150),
        r('tall', 'Altura do ponto', 'Stitch height', 40, 250, 1, 82, '%', 65, 120),
        r('lean', 'Inclinação do ponto', 'Stitch slant', 0, 200, 1, 72, '%', 50, 110),
        r('amt', 'Relevo do fio', 'Thread relief', 0, 200, 1, 100, '%', 70, 140),
        r('fuzz', 'Fibra', 'Fibers', 0, 300, 1, 100, '%', 50, 200),
        r('warp', 'Ponto frouxo', 'Loose stitch', 0, 400, 1, 40, '%', 0, 140),
        d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float sd=$seed*5.3, A=$amt*.01; vec2 z=vec2(1.,$tall*.01)*max(uRes.x,uRes.y)/$count, g=uv*uRes/z; g+=(vec2(noise(g*.31+sd),noise(g*.31+sd+40.))-.5)*$warp*.012+uMv*.12*vec2(sin(uPh+g.y*.4),cos(uPh+g.x*.4))*$warp*.01;
        float l=fract(g.x*2.), h=floor(g.x*2.), side=mod(h,2.)<.5?1.:-1., y=g.y+side*(l-.5)*$lean*.01; vec2 c=(vec2(floor(g.x)+.5,floor(y)+.5)*z)/uRes; float a=abs(l-.5)*2., b=abs(fract(y)-.5)*2.;
        float k=(1.06-.5*a*a*a*A)*(1.-.55*b*b*b*b*A)*(1.+(noise(vec2(l*9.+h*3.,y*7.))-.5)*.22*$fuzz*.01)*(1.+(noise(vec2(l*26.+h*7.,y*3.+l*4.))-.5)*.2*$fuzz*.01);
        return vec4(clamp(M1(c,max(0.,log2(z.x)-.8)).rgb*k,0.,1.),1.); }`,
    },
    // ---- impresso e desenhado à mão ----
    {
      id: 'misreg', g: 'paper', n: ['Cores fora do registro', 'Misregistration'],
      p: [
        r('amt', 'Distância', 'Distance', 0, 2000, 1, 260, '%', 90, 600),
        r('ang', 'Direção', 'Direction', -180, 180, 1, -24, '°', -180, 180),
        r('warm', 'Tinta quente', 'Warm ink', 0, 200, 1, 100, '%', 60, 140),
        r('cool', 'Tinta fria', 'Cool ink', 0, 200, 1, 100, '%', 60, 140),
        r('jump', 'Salto entre cópias', 'Jump between copies', 0, 400, 1, 100, '%', 30, 200),
        again(), paper(1),
      ],
      glsl: `vec4 fx(vec2 uv){ float beat=beatOf($redraw), m=$amt*.00006; vec2 R=max(uRes.x,uRes.y)/uRes, v=vec2(cos(radians($ang)),sin(radians($ang)))*m, a=(vec2(hash(vec2(beat,1.)),hash(vec2(beat,2.)))-.5)*m*.7*$jump*.01; vec3 q3=sheet(int($sheet+.5)), c=S(uv).rgb, A=M1(uv+(v+a)*R,0.).rgb, B=M1(uv-(v*.94+a)*R,0.).rgb;
        float wa=smoothstep(.07,.2,A.r-A.b)*$warm*.01, wb=smoothstep(.07,.2,B.b-B.r)*$cool*.01, wn=1.-smoothstep(.07,.2,abs(c.r-c.b)); vec3 k=max(q3,.02); wa=min(wa,1.); wb=min(wb,1.);
        vec3 mu=q3*clamp(mix(vec3(1.),c/k,wn),0.,1.2)*clamp(mix(vec3(1.),A/k,wa),0.,1.2)*clamp(mix(vec3(1.),B/k,wb),0.,1.2), li=max(q3,max(c*wn,1.-(1.-A*wa)*(1.-B*wb)));
        return vec4(clamp(mix(li,mu,smoothstep(.35,.55,lum(q3))),0.,1.),1.); }`,
    },
    {
      id: 'patchy', g: 'paper', n: ['Falha de tinta', 'Patchy ink'],
      p: [
        r('amt', 'Quanto falha', 'How patchy', 0, 100, 1, 42, '%', 25, 62),
        r('size', 'Tamanho da falha', 'Patch size', 10, 1000, 1, 100, '%', 50, 260),
        r('fine', 'Grão da falha', 'Patch grain', 0, 100, 1, 45, '%', 20, 75),
        r('hard', 'Dureza da borda', 'Edge hardness', 0, 100, 1, 55, '%', 20, 90),
        again(), paper(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 P=PX(uv)/($size*.01); float beat=beatOf($redraw), sd=$seed*7.7, k=$fine*.01, w=mix(.16,.01,$hard*.01); float v=fb(P*.035+beat*4.+sd)*(1.-k)+noise(PX(uv)*.95+beat*11.+sd)*k; float t=1.12-$amt*.0085;
        return vec4(mix(S(uv).rgb,sheet(int($sheet+.5)),smoothstep(t-w,t+w,v+.22)),1.); }`,
    },
    {
      id: 'crayon', g: 'paper', n: ['Giz de cera', 'Crayon'],
      p: [
        r('amt', 'Papel aparecendo', 'Paper showing', 0, 100, 1, 46, '%', 28, 66),
        r('ang', 'Direção do risco', 'Stroke direction', -90, 90, 1, 35, '°', -80, 80),
        r('size', 'Tamanho do risco', 'Stroke size', 20, 600, 1, 110, '%', 60, 220),
        r('edge', 'Borda áspera', 'Rough edges', 0, 600, 1, 120, '%', 40, 240),
        r('wax', 'Cera acumulada', 'Wax build-up', 0, 200, 1, 60, '%', 20, 120),
        again(), paper(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float beat=beatOf($redraw), sd=$seed*4.9; vec2 P=PX(uv), g=rot(radians($ang))*P/($size*.01), e=(vec2(noise(P*.5+beat*3.7),noise(P*.5+90.+beat*2.3))-.5)*$edge*.00007+(vec2(fb(P*.017+beat*7.3+sd),fb(P*.017+40.+beat*5.1))-.5)*$edge*.00012; vec3 c=M1(uv+e*max(uRes.x,uRes.y)/uRes,0.).rgb;
        float v=noise(g*vec2(.05,.62)+beat*9.+sd)*.5+noise(P*.75/($size*.01)+beat*5.)*.34+noise(g*vec2(.012,.16)+sd)*.16, t=1.-$amt*.0078; c*=1.+(noise(g*vec2(.03,1.1)+sd+7.)-.5)*.5*$wax*.01;
        return vec4(clamp(mix(c,sheet(int($sheet+.5)),smoothstep(t-.1,t+.05,v+.12)*.95),0.,1.),1.); }`,
    },
    {
      id: 'aqua', g: 'paper', n: ['Aquarela', 'Watercolor'], mip: true,
      p: [
        r('amt', 'Água', 'Water', 0, 300, 1, 110, '%', 60, 190),
        r('spread', 'Tinta que corre', 'Ink spread', 0, 1000, 1, 120, '%', 40, 320),
        r('pool', 'Borda da poça', 'Pool edge', 0, 300, 1, 100, '%', 50, 200),
        r('wash', 'Manchas claras', 'Pale patches', 0, 200, 1, 50, '%', 40, 150),
        r('size', 'Tamanho da mancha', 'Stain size', 20, 600, 1, 100, '%', 60, 240),
        r('grain', 'Grão do papel', 'Paper grain', 0, 300, 1, 100, '%', 40, 180),
        again(), paper(1), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float beat=beatOf($redraw), sd=$seed*6.1, w=$amt*.01, Z=$size*.01; vec2 P=PX(uv), Rr=max(uRes.x,uRes.y)/uRes; vec2 e=(vec2(fb(P*.05/Z+beat*2.+sd),fb(P*.05/Z+60.+beat*3.+sd))-.5)*.0165+(vec2(fb(P*.017/Z+sd),fb(P*.017/Z+40.+beat*.7))-.5)*.032; vec2 u=uv+e*$spread*.01*Rr; float gl=log2(max(UN,.25));
        vec3 c=MB(u,log2(1.+w*(.6+2.*fb(P*.012/Z+sd))*UN)).rgb, b=MB(u,2.6+gl).rgb, pp=sheet(int($sheet+.5)); float k=length(b-c); float dark=step(.4,lum(pp)); vec3 x=mix(c*(1.+min(.8,k*.8*w*$pool*.01)),c*(1.-min(.6,k*.95*w*$pool*.01)),dark);
        x=mix(x,pp,clamp((fb(P*.022/Z+9.+sd)-.38)*.85*w*$wash*.01,0.,.75)); x+=((noise(P*.9)-.5)*.07+(fb(P*.33)-.5)*.1)*$grain*.01; return vec4(clamp(x,0.,1.),1.); }`,
    },
    {
      id: 'roughen', g: 'paper', n: ['Borda áspera', 'Rough edges'],
      p: [
        r('amt', 'Força', 'Strength', 0, 1000, 1, 110, '%', 50, 260),
        r('size', 'Tamanho do dente', 'Tooth size', 20, 1000, 1, 100, '%', 50, 300),
        r('bite', 'Mordida', 'Bite', 0, 100, 1, 25, '%', 0, 60),
        again(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 P=PX(uv)/($size*.01); float b=beatOf($redraw), sd=$seed*8.3; vec2 e=vec2(noise(P*.5+b*3.7+sd),noise(P*.5+90.+b*2.3+sd))-.5; float h=noise(P*.21+b*1.9+sd+30.); e*=1.+smoothstep(.62,.8,h)*$bite*.09; return vec4(M1(uv+e*$amt*.00009*max(uRes.x,uRes.y)/uRes,0.).rgb,1.); }`,
    },
    {
      id: 'wobble', g: 'paper', n: ['Contorno tremido', 'Wobbly lines'],
      p: [
        r('amt', 'Força', 'Strength', 0, 1000, 1, 120, '%', 50, 320),
        r('size', 'Tamanho do tremido', 'Wobble size', 10, 1000, 1, 100, '%', 40, 320),
        r('fine', 'Tremido miúdo', 'Fine wobble', 0, 300, 1, 40, '%', 0, 160),
        again(), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 P=PX(uv)/($size*.01); float b=beatOf($redraw), sd=$seed*3.7; vec2 e=vec2(fb(P*.017+b*7.3+sd),fb(P*.017+40.+b*5.1+sd))-.5; e+=(vec2(noise(P*.13+b*2.1+sd),noise(P*.13+70.+b*3.3+sd))-.5)*.28*$fine*.01; return vec4(M1(uv+e*$amt*.0003*max(uRes.x,uRes.y)/uRes,0.).rgb,1.); }`,
    },
    {
      id: 'bleed', g: 'paper', n: ['Cor vazando', 'Bleeding color'], mip: true,
      p: [
        r('amt', 'Quanto vaza', 'How far it bleeds', 0, 400, 1, 90, '%', 40, 220),
        r('size', 'Tamanho das poças', 'Puddle size', 20, 1000, 1, 100, '%', 50, 320),
        r('uneven', 'Só em alguns lugares', 'Only in some places', 0, 100, 1, 60, '%', 20, 95),
        r('sat', 'Cor viva', 'Vivid color', 0, 200, 1, 40, '%', 0, 110),
        n('redraw', 'Redesenha por volta', 'Redraws per loop', 0, 48, 1, 0, 0, 12), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 P=PX(uv)/($size*.01); float b=beatOf($redraw), sd=$seed*2.9, f=fb(P*.012+b*1.3+sd+uMv*.12*vec2(sin(uPh),cos(uPh))); float k=mix(1.,smoothstep(.36,.66,f)*1.5,$uneven*.01); float l=log2(1.+$amt*.4*k*UN); vec3 c=vec3(0.); vec2 e=exp2(l)*1.1/uRes; for(int i=0;i<20;i++){ float a=float(i)*2.39996, q=sqrt((float(i)+.5)/20.); c+=M1(uv+vec2(cos(a),sin(a))*q*e,max(0.,l-1.2)).rgb; } c/=20.; c=mix(vec3(lum(c)),c,1.+$sat*.01); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'cmyk', g: 'dither', n: ['Halftone colorido', 'Color halftone'], mip: true,
      p: [
        r('size', 'Tamanho do ponto', 'Dot size', 1, 80, 1, 10, 'px', 5, 18),
        r('gain', 'Ganho de ponto', 'Dot gain', 20, 250, 1, 100, '%', 80, 130),
        r('turn', 'Ângulo da retícula', 'Screen angle', -90, 90, 1, 0, '°', -45, 45),
        r('soft', 'Borda do ponto', 'Dot edge', 0, 300, 1, 40, '%', 0, 120),
        r('off', 'Fora do registro', 'Out of register', 0, 1000, 1, 0, '%', 0, 160),
        r('ink', 'Tinta preta', 'Black ink', 0, 150, 1, 100, '%', 40, 120),
        s('sheet', 'Cor do papel', 'Paper color', [['Branco', 'White'], ['Fundo do tema', 'Theme background']], 0),
      ],
      glsl: `vec4 fx(vec2 uv){ float z=max(1.5,$size*UN*1.15), sf=.06+$soft*.004; vec4 k=vec4(0.); float an[4]=float[4](.26,1.31,0.,.785); vec2 V=uv*uRes; for(int i=0;i<4;i++){ mat2 m=rot(an[i]+radians($turn)); float a=float(i)*2.1+uMv*uPh; vec2 sh=vec2(cos(a),sin(a))*$off*.02*UN; vec2 g=m*(V+sh)/z, e=(floor(g)+.5)*z; vec3 c=M1((e*m-sh)/uRes,log2(max(1.,z*.5))).rgb, i3=1.-c; float K=min(i3.r,min(i3.g,i3.b))*$ink*.01; float h=i==3?K:(i==0?i3.r:i==1?i3.g:i3.b)-min(K,min(i3.r,min(i3.g,i3.b)))*.9; float r=sqrt(clamp(h,0.,1.))*.76*$gain*.01; k[i]=1.-smoothstep(r-sf,r+sf,length(fract(g)-.5)+sf*step(r,.001)); }
        vec3 pr=($sheet>.5?uBg:vec3(1.))*(1.-k.x*vec3(1.,.28,.06))*(1.-k.y*vec3(.08,.95,.42))*(1.-k.z*vec3(0.,.1,.95))*(1.-k.w*.93); return vec4(pr,1.); }`,
    },
    // ---- luz de lente e de filme ----
    {
      id: 'haze', g: 'light', n: ['Névoa de luz', 'Light haze'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 200, 1, 60, '%', 25, 110),
        r('size', 'Tamanho', 'Size', 0, 100, 1, 50, '%', 20, 85),
        r('lift', 'Luz que soma', 'Added light', 0, 300, 1, 100, '%', 50, 180),
        r('low', 'Preto lavado', 'Lifted blacks', 0, 100, 1, 0, '%', 0, 35),
      ],
      glsl: `vec4 fx(vec2 uv){ float gl=log2(max(UN,.25)), o=($size-50.)*.05; vec3 c=S(uv).rgb, g=(MB(uv,max(0.,3.+gl+o)).rgb+MB(uv,max(0.,4.5+gl+o)).rgb+MB(uv,max(0.,6.+gl+o)).rgb)/3.; float a=$amt*.01*(1.+.2*uMv*sin(uPh)); vec3 x=mix(c,max(g,c*mix(vec3(1.),g*1.7,min(1.,$lift*.01))+c*g*max(0.,$lift*.01-1.)),min(1.,a)); x+=g*max(0.,a-1.)*.6; x=mix(x,vec3(1.)-(1.-x)*(1.-g*.6-.06),$low*.01); return vec4(clamp(x,0.,1.),1.); }`,
    },
    {
      id: 'halation', g: 'light', n: ['Halation', 'Halation'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 600, 1, 220, '%', 100, 380),
        r('hue', 'Cor do halation', 'Halation color', -180, 180, 1, 0, '°', -40, 40),
        r('size', 'Tamanho', 'Size', 0, 100, 1, 50, '%', 25, 85),
        r('from', 'Threshold mínimo', 'Min threshold', 0, 100, 1, 30, '%', 15, 60),
      ],
      glsl: `vec4 fx(vec2 uv){ float gl=log2(max(UN,.25)), o=($size-50.)*.05, th=$from*.01; vec3 c=S(uv).rgb, g=(MB(uv,max(0.,3.2+gl+o)).rgb*.9+MB(uv,max(0.,4.6+gl+o)).rgb+MB(uv,max(0.,6.+gl+o)).rgb*.8)/2.7; float h=smoothstep(th*.35,th*.35+.55,lum(g)-lum(SL(vec2(.5),12.).rgb)*.7); vec3 t=mix(tint(fract((14.+$hue)/360.+1.)),vec3(1.),.06); return vec4(1.-(1.-c)*(1.-clamp(t*h*(1.-.55*lum(c))*$amt*.0062*(1.+.25*uMv*sin(uPh)),0.,1.)),1.); }`,
    },
    {
      id: 'streak', g: 'light', n: ['Clarão na horizontal', 'Light streaks'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 600, 1, 80, '%', 40, 200),
        r('len', 'Comprimento', 'Length', 10, 400, 1, 100, '%', 60, 220),
        r('ang', 'Ângulo', 'Angle', -90, 90, 1, 0, '°', 0, 0),
        r('from', 'Threshold mínimo', 'Min threshold', 0, 100, 1, 66, '%', 40, 85),
        r('cold', 'Tom frio', 'Cool tint', 0, 200, 1, 100, '%', 0, 160),
      ],
      glsl: `vec4 fx(vec2 uv){ float gl=log2(max(UN,.25)), th=$from*.01; vec2 dr=vec2(cos(radians($ang)),sin(radians($ang)))*max(uRes.x,uRes.y)/uRes; vec3 c=S(uv).rgb, z=vec3(0.); float n=0.; for(int i=1;i<19;i++){ float k=float(i)*.667, a=exp(-k*.21), e=.0019*k*k*.62*$len*.01; float l=1.2+k*.34+gl; vec3 q=(M1(uv+dr*e,l).rgb+M1(uv-dr*e,l).rgb)*.5; z+=q*smoothstep(th,min(1.02,th+.28),lum(q))*a; n+=a; } z/=n; z=z*.7+lum(z)*vec3(.22,.34,.62)*$cold*.01; return vec4(1.-(1.-c)*(1.-clamp(z*$amt*.022*(1.+.3*uMv*sin(uPh)),0.,1.)),1.); }`,
    },
    {
      id: 'aberr', g: 'light', n: ['Aberração cromática', 'Chromatic aberration'],
      p: [
        r('amt', 'Força', 'Strength', 0, 2000, 1, 260, '%', 90, 700),
        r('from', 'Começa longe do centro', 'Starts away from center', 0, 100, 1, 0, '%', 0, 45),
        r('spin', 'Torção', 'Twist', -100, 100, 1, 0, '%', -50, 50),
        n('steps', 'Quantas cores', 'How many colors', 3, 24, 1, 14, 6, 20),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 q=Q(uv); float d=length(q)*2., F=$from*.01; float k=(.35+d)*smoothstep(F,F+.35,d+.35*step(F,.001))*$amt*.00022*(1.+.3*uMv*sin(uPh)); vec3 n=vec3(0.), t=vec3(0.); float N=max(3.,$steps); for(int i=0;i<24;i++){ float f=float(i); if(f>=N) break; f/=N-1.; vec3 w=clamp(1.5-abs(4.*f-vec3(3.,2.,1.)),0.,1.); vec2 p=rot($spin*.02*k*(f-.5)*2.)*q*(1.+k*(f-.5)*2.); n+=w*M1(iQ(p),0.).rgb; t+=w; } return vec4(n/t,1.); }`,
    },
    {
      id: 'edgeecho', g: 'light', n: ['Eco de cor na borda', 'Color echo on edges'],
      p: [
        r('amt', 'Força', 'Strength', 0, 400, 1, 110, '%', 60, 220),
        r('wide', 'Largura do eco', 'Echo width', 1, 200, 1, 18, '', 8, 50),
        n('count', 'Cópias', 'Copies', 1, 8, 1, 3, 2, 6),
        r('ang', 'Direção', 'Direction', -180, 180, 1, 0, '°', -90, 90),
        s('col', 'Cores', 'Colors', [['Espectro', 'Spectrum'], ['Do tema', 'From theme']], 0, [0, 1]),
        n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 w=vec2(cos(radians($ang)),sin(radians($ang)))*$wide*.00042*(1.+.35*uMv*sin(uPh))*max(uRes.x,uRes.y)/uRes; vec3 z=S(uv).rgb, n=vec3(0.); float N=$count; for(int i=1;i<9;i++){ float k=float(i); if(k>N) break; vec3 a=M1(uv-w*k,0.).rgb-z, b=M1(uv+w*k,0.).rgb-z; float f=(k-1.)/max(1.,N-1.); vec3 A=mix(vec3(1.,.75,.1),vec3(.85,0.,.45),f), B=mix(vec3(.1,.95,.6),vec3(.3,0.,1.),f); if($col>.5){ A=uRamp[int(mod(k*2.,float(max(1,uRn))))]; B=uRamp[int(mod(k*2.+1.,float(max(1,uRn))))]; } n+=(max(a,0.)*A+max(b,0.)*B+min(a,0.)*A*.6+min(b,0.)*B*.6)*(1.-f*.35); } return vec4(clamp(z+n*$amt*.0042*3./sqrt(max(3.,N*3.)),0.,1.),1.); }`,
      show: { order: (v) => v.col === 1 },
    },
    {
      id: 'groove', g: 'glass', n: ['Ranhura', 'Grooves'],
      p: [
        n('count', 'Número de ranhuras', 'Number of grooves', 4, 600, 1, 110, 50, 220),
        r('amt', 'Profundidade', 'Depth', 0, 100, 1, 65, '%', 35, 90),
        r('ang', 'Direção da ranhura', 'Groove direction', 0, 180, 1, 0, '°', 0, 180),
        r('bend', 'Curva', 'Bend', 0, 400, 1, 0, '%', 0, 160),
        r('gap', 'Largura do vão', 'Gap width', 0, 100, 1, 34, '%', 15, 70),
        r('shine', 'Brilho no topo', 'Shine on top', 0, 300, 1, 100, '%', 40, 200),
        r('glass', 'Imagem quebrada pela ranhura', 'Image split by grooves', 0, 1000, 1, 0, '%', 0, 240),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 p=mid(uv), rd=vec2(cos(radians($ang)),sin(radians($ang))); float t=dot(p,rd)*$count+sin(dot(p,vec2(-rd.y,rd.x))*7.+uPh*min(1.,uMv))*$bend*.01*$count*.05+TURN*uPh/6.2831853, f=fract(t)-.5; p+=rd*(f+f*f*f*1.6)/$count*$glass*.014; vec3 c=M1(unmid(p),0.).rgb; float e=smoothstep(.02,.02+max(.02,$gap*.0095),.5-abs(f)); return vec4(clamp(c*mix(1.,.1+e,$amt*.01)*(1.+$amt*.0024*$shine*.01*(1.+.6*(1.-abs(f)*2.))),0.,1.),1.); }`,
    },
    // ---- distorção ----
    {
      id: 'elastic', g: 'bend', n: ['Grid elástico', 'Elastic grid'],
      p: [
        r('amt', 'Força', 'Strength', 0, 400, 1, 130, '%', 70, 240),
        n('cols', 'Colunas', 'Columns', 1, 40, 1, 7, 3, 14),
        n('rows', 'Linhas', 'Rows', 1, 40, 1, 5, 2, 12),
        r('hold', 'Anda e para', 'Move and hold', 0, 100, 1, 60, '%', 0, 100),
        r('line', 'Linha do grid', 'Grid line', 0, 100, 1, 0, '%', 0, 25),
        d(),
      ],
      glsl: `float pose(float i,float q,float sd){ return sin(6.2831853*(q+hash(vec2(i,sd))))*.75+sin(6.2831853*(2.*q+hash(vec2(i,sd+7.))))*.45+(hash(vec2(i,sd+3.))-.5)*.9; }
        vec2 cut(float e,float n,float q,float sd){ float A=$amt*.01,t=0.; for(int i=0;i<40;i++){ if(float(i)>=n) break; t+=exp(A*pose(float(i),q,sd)); } float x=0.,lo=.12/n; for(int i=0;i<40;i++){ if(float(i)>=n) break; float w=lo+exp(A*pose(float(i),q,sd))/t*.88; if(e<x+w||float(i)>=n-1.) return vec2((float(i)+clamp((e-x)/w,0.,1.))/n,min(e-x,x+w-e)); x+=w; } return vec2(e,1.); }
        vec4 fx(vec2 uv){ float q=uMv>0.?TURN*uPh/6.2831853:.13, z=q*4.; q=mix(q,(floor(z)+smoothstep(.3,1.,fract(z)))/4.,$hold*.01); vec2 a=cut(uv.x,max(1.,$cols),q,$seed), b=cut(uv.y,max(1.,$rows),q,$seed+31.); vec3 c=S(vec2(a.x,b.x)).rgb; float l=min(a.y*uRes.x,b.y*uRes.y); return vec4(mix(c,uBg,(1.-smoothstep(-.6,.6,l-$line*.1*UN))*step(.5,$line)),1.); }`,
    },
    {
      id: 'liquid', g: 'bend', n: ['Líquido', 'Liquid'],
      p: [
        r('amt', 'Força', 'Strength', 0, 1500, 1, 230, '%', 90, 480),
        r('size', 'Tamanho das dobras', 'Fold size', 10, 600, 1, 120, '%', 60, 280),
        r('fold', 'Dobra sobre dobra', 'Fold on fold', 0, 300, 1, 100, '%', 40, 180),
        r('shine', 'Luz nas dobras', 'Light on folds', 0, 300, 1, 0, '%', 0, 120),
        d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 p=mid(uv); float z=260./max(10.,$size), F=$fold*.034; vec2 a=p*z+vec2(sin(uPh),cos(uPh))*.22*uMv+3.7+$seed*11.3; vec2 w=vec2(fb(a),fb(a+5.2))-.5; w=vec2(fb(a+w*F+1.7),fb(a+w*F+9.2))-.5; vec2 e=vec2(.03,0.); vec3 c=M1(unmid(p+w*$amt*.0034/sqrt(z)),0.).rgb; if($shine>0.){ float h=w.x+w.y; float g=dFdx(h)+dFdy(h); c*=1.+clamp(g*max(uRes.x,uRes.y)*.09/z,-1.,1.)*$shine*.01; } return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'dissolve', g: 'bend', n: ['Desmanchar em dither', 'Dither dissolve'], mip: true,
      p: [
        r('amt', 'Força', 'Strength', 0, 1500, 1, 230, '%', 90, 520),
        n('dot', 'Tamanho do ponto', 'Dot size', 1, 40, 1, 3, 2, 8),
        r('size', 'Tamanho das áreas', 'Area size', 20, 600, 1, 100, '%', 60, 260),
        r('cover', 'Quanto desmancha', 'How much dissolves', 0, 100, 1, 50, '%', 30, 80),
        r('run', 'Rumo', 'Heading', 0, 360, 1, 0, '°', 0, 360),
        r('whirl', 'Rumos misturados', 'Mixed headings', 0, 100, 1, 100, '%', 40, 100),
        d(),
      ],
      show: { run: (v) => v.whirl < 100 },
      glsl: `vec4 fx(vec2 uv){ float B=max(1.,floor($dot*UN*.9+.5)); vec2 g=floor(uv*uRes/B), p=mid(uv); vec2 a=p*3.1/($size*.01)+vec2(cos(uPh),sin(uPh))*.14*uMv+11.+$seed*7.7; float o=.51-($cover-50.)*.0095, k=smoothstep(o-.15,o+.15,fb(a)), t=mix(radians($run),fb(a*.6+4.)*12.,$whirl*.01); p+=vec2(cos(t),sin(t))*bay(g+512.)*k*$amt*.00075; return vec4(M1(unmid(p),k*.6).rgb,1.); }`,
    },
    // ---- cor ----
    {
      id: 'faded', g: 'image', n: ['Filme desbotado', 'Faded film'],
      p: [
        r('amt', 'Força', 'Strength', 0, 200, 1, 80, '%', 40, 130),
        r('warm', 'Tom', 'Tone', -100, 100, 1, 60, '%', -70, 100),
        r('black', 'Preto lavado', 'Lifted blacks', 0, 100, 1, 25, '%', 10, 50),
        r('stain', 'Desbotado irregular', 'Uneven fading', 0, 200, 1, 80, '%', 20, 140),
        r('burn', 'Borda queimada', 'Burnt edge', 0, 200, 1, 0, '%', 0, 90),
        d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec3 x=S(uv).rgb; vec2 P=PX(uv); float k=$amt*.01*mix(1.,.45+1.1*fb(P*.005+4.+$seed*3.),$stain*.01), w=$warm*.01; vec3 g=pow(max(x,0.),1.+vec3(-.16,.0,.16)*w)*(vec3(.86)+vec3(.08,-.01,-.2)*w)+$black*.0032*(vec3(1.)+vec3(.5,-.1,-.3)*w); g=mix(vec3(lum(g)),g,.82); x=mix(x,g,k); vec2 e=min(uv,1.-uv)*uRes/max(uRes.x,uRes.y); float b=exp(-min(e.x,e.y)*(16.+9.*noise(P*.012+$seed)))*$burn*.01; x=1.-(1.-x)*(1.-clamp(vec3(1.,.42,.12)*b*(.6+.8*fb(P*.008+$seed*5.)),0.,1.)); return vec4(clamp(x,0.,1.),1.); }`,
    },
  ];
  // o que nenhum efeito tinha: a biblioteca comum entra em todos
  for (const e of all) {
    e.mip = true;
    e.glsl = LIB + keyed(e);
  }
  all.find((e) => e.id === 'edgeecho').ramp = 'order';
  return all;
};
