// Superfície de verdade em 1 bit (barro, pedra, casca, vidro, alambrado), uma ou
// duas empilhadas, e a impressão gasta: letra e foto com a tinta falhando.
import { keyed, INK } from './effects-make.js';

const KIT = `
  float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.3; a*=.5; } return s; }
  vec3 cel(vec2 p){ vec2 b=floor(p); float A=9.,B=9.,h=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=b+vec2(float(x),float(y)); float q=length(p-c-vec2(hash(c+.57),hash(c+.83))*.84-.08); if(q<A){ B=A; A=q; h=hash(c+.19); } else if(q<B) B=q; } return vec3(A,B,h); }`;
const make = (e) => ({ ...e, mip: true, ramp: 'order', glsl: keyed({ ...e, glsl: (e.p.some((p) => p.k === 'pull') ? INK(e.p.some((p) => p.k === 'back')) : '') + KIT + e.glsl }) });
const KINDS = [
  ['Barro rachado', 'Cracked mud'], ['Pedra em camadas', 'Layered stone'], ['Galhos', 'Branches'], ['Casca de árvore', 'Tree bark'],
  ['Calçamento', 'Cobblestones'], ['Espuma', 'Foam'], ['Ferrugem', 'Rust'], ['Respingos', 'Splatter'],
  ['Riscos', 'Scratches'], ['Vidro quebrado', 'Broken glass'], ['Alambrado', 'Wire fence'], ['Marca de pneu', 'Tire track'],
  ['Minhocas', 'Worms'], ['Pixels soltos', 'Loose pixels'], ['Chapa furada', 'Perforated sheet'], ['Madeira', 'Wood grain'],
];

export const WORN = ({ r, n, s, b, d }) => {
  const swap = () => n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1);
  return [
    {
      id: 'surface', g: 'make', n: ['Superfície em bitmap', 'Bitmap surface'],
      p: [
        s('kind', 'Textura', 'Texture', KINDS, 0),
        r('cover', 'Quanto cobre', 'How much it covers', 0, 100, 1, 50, '%', 34, 66),
        r('size', 'Tamanho', 'Size', 15, 600, 1, 100, '%', 55, 200),
        r('ang', 'Ângulo', 'Angle', 0, 360, 1, 0, '°'),
        s('over', 'Segunda textura', 'Second texture', [['Nenhuma', 'None'], ...KINDS], 0),
        r('cover2', 'Quanto a segunda cobre', 'How much the second covers', 0, 100, 1, 50, '%', 30, 62),
        r('size2', 'Tamanho da segunda', 'Second size', 15, 600, 1, 100, '%', 55, 220),
        r('ang2', 'Ângulo da segunda', 'Second angle', 0, 360, 1, 0, '°'),
        s('cross', 'Onde as duas cruzam', 'Where they cross', [['A segunda por cima', 'Second on top'], ['As tintas misturam', 'Inks mix'], ['Vira fundo', 'Turns to background']], 0),
        r('warp', 'Torto', 'Crooked', 0, 400, 1, 100, '%', 40, 200),
        r('grit', 'Grão na borda', 'Grain on the edges', 0, 300, 1, 100, '%', 40, 180),
        r('wear', 'Falhas', 'Worn patches', 0, 200, 1, 8, '%', 0, 110),
        n('dot', 'Tamanho do pixel', 'Pixel size', 1, 40, 1, 2, 1, 5),
        r('boil', 'Treme no loop', 'Jitters in the loop', 0, 100, 1, 40, '%', 20, 100),
        s('back', 'Atrás', 'Behind', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0),
        r('pull', 'Segue a foto', 'Follows the photo', -100, 100, 1, 0, '%', 0, 80),
        swap(), d(),
      ],
      show: { cover2: (v) => v.over > 0, size2: (v) => v.over > 0, ang2: (v) => v.over > 0, cross: (v) => v.over > 0 },
      glsl: `float sg(vec2 p,vec2 a,vec2 c){ vec2 q=p-a,e=c-a; return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); }
        float tex(int K,vec2 p,float sd){ float W=$warp*.01; vec2 o=vec2(sd*7.3,sd*3.1), w=(vec2(fb(p*2.6+o),fb(p*2.6+o+31.))-.48)*W, P=p+o;
          if(K==0){ vec2 q=P*7.+w*1.3; vec3 v=cel(q), v2=cel(q*2.4+9.); float m=noise(P*4.); return .5+max((.05+.17*m*m-(v.y-v.x))*3.4,(.02+.11*noise(P*9.)-(v2.y-v2.x)-step(m,.36))*3.); }
          if(K==1){ float a=fb(vec2(P.x*1.1,P.y*1.9)+w*1.6), z=(P.y*1.3+a*4.6)*(1.+.5*noise(P*1.3)); return .5+.42*sin(z*13.)*(.55+.9*noise(P*2.7))+(noise(P*vec2(9.,22.))-.5)*.55+(fb(P*5.)-.48)*.5; }
          if(K==2){ float t=-1.; for(int i=0;i<3;i++){ float f=float(i), z=1.6+f*1.9; vec2 q=vec2(P.x*z+w.x*(1.5+f*1.4)+f*9.,P.y*(.5+f*.5)+w.y); float x=noise(q)*.72+noise(q*vec2(1.9,1.6)+4.)*.28; float e=.012, x2=noise(q+vec2(e*z,0.))*.72+noise((q+vec2(e*z,0.))*vec2(1.9,1.6)+4.)*.28, y2=noise(q+vec2(0.,e))*.72+noise((q+vec2(0.,e))*vec2(1.9,1.6)+4.)*.28; float D=abs(x-.5)/max(length(vec2(x2-x,y2-x))/e,.9); float th=(.002+.034*pow(noise(P*vec2(2.6,1.7)+f*7.),1.8))/(1.+f*.55); t=max(t,(th-D)*(34.+f*10.)); } return .5+clamp(t,-1.,1.)*1.3+(noise(P*17.)-.5)*.35; }
          if(K==3){ vec2 q=P*vec2(9.,2.3)+w*vec2(3.2,1.6); vec3 v=cel(q); float e=v.y-v.x; return .5+(e-.13-.26*noise(P*5.))*2.6+(noise(P*vec2(60.,9.))-.5)*.8; }
          if(K==4){ vec2 q=P*8.+w*1.1; vec3 v=cel(q); return .5+(v.y-v.x-.1-.16*noise(P*4.))*3.6+(fb(P*24.)-.5)*(.3+v.z*.8); }
          if(K==5){ float t=9.; for(int i=0;i<3;i++){ float f=float(i); vec3 v=cel(P*(4.2+f*4.3)+w+f*13.); t=min(t,(v.x-(.2+.27*v.z))/(1.+f*.2)); } return .5+t*4.2; }
          if(K==6){ float a=fb(P*3.4+w*1.4), c=noise(P*13.+w*3.); return .5+(a-.49)*3.9+(c-.5)*1.1; }
          if(K==7){ float t=-1.; float gr=smoothstep(.34,.72,fb(P*1.5)); for(int i=0;i<4;i++){ float f=float(i), z=2.6*pow(2.1,f); vec2 q=P*z+w*.6, g=floor(q); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=g+vec2(float(x),float(y)); float h=hash(c+f*5.); if(h>.2+gr*.75) continue; vec2 ce=c+.2+.6*vec2(hash(c+1.3),hash(c+2.7)); float R=(.05+.34*pow(hash(c+8.1),2.6))*(.35+gr); vec2 e=q-ce; float an=atan(e.y,e.x+1e-6); R*=1.+.34*(noise(vec2(an*2.6+h*40.,h*9.))-.5)*2.; t=max(t,(R-length(e))/z*26.); } } return .5+max(t,-.85); }
          if(K==8){ float t=-1.; for(int i=0;i<72;i++){ float f=float(i); vec2 a=vec2(hash(vec2(f,sd+1.)),hash(vec2(f,sd+2.)))*2.2-1.1; float an=(hash(vec2(f,sd+3.))<.6?.35:1.9)+(hash(vec2(f,sd+4.))-.5)*1.5, l=.05+.8*pow(hash(vec2(f,sd+5.)),2.4); vec2 c=a+vec2(cos(an),sin(an))*l; float x=sg(p+w*.05,a,c); t=max(t,(.0008+.0075*pow(hash(vec2(f,sd+6.)),2.)*(.3+noise(p*26.+f))-x)*190.); } return .5+max(t,-.9)+(noise(P*70.)-.5)*.5; }
          if(K==9){ vec2 c=(vec2(hash(vec2(sd,1.)),hash(vec2(sd,2.)))-.5)*.5, q=p-c+w*.035; float l=length(q)+1e-4, N=27., a=(atan(q.y,q.x+1e-6)/6.2831853+.5)*N, i=floor(a), t=-1.; for(int k=-1;k<=1;k++){ float j=mod(i+float(k)+N,N), at=i+float(k)+.5+(hash(vec2(j,sd))-.5)*.86+(noise(vec2(l*7.,j))-.5)*.22; float x=abs(a-at)*6.2831853/N*l, L=.12+1.2*hash(vec2(j,sd+3.)); t=max(t,((.0055*smoothstep(L,0.,l)+.0008)-x-step(L,l))*130.); } float wd=floor(l*6.5+hash(vec2(i,sd+7.))*.9), rr=(wd+.5+(hash(vec2(i,wd+sd))-.5)*.7)/6.5, ch=l*cos((fract(a)-.5)*6.2831853/N); if(hash(vec2(i*1.7,wd+sd+2.))<.42) t=max(t,(.0026-abs(ch-rr))*130.); t=max(t,(.028*(.6+noise(vec2(a*1.3,sd)))-l)*60.); return .5+t; }
          if(K==10){ vec2 q=rot(.7854)*(P+w*.16)*vec2(8.); vec2 f=abs(fract(q)-.5); float th=.045+.03*noise(P*5.), kn=.13-length(fract(q+.5)-.5); return .5+max(max(th-f.x,th-f.y),kn)*9.; }
          if(K==11){ vec2 q=P*vec2(3.4,8.5)+w*vec2(.5,1.2); float c=floor(q.x), f=q.x-c-.5, y=q.y+abs(f)*3.6*(mod(c,2.)<1.?1.:-1.)+c*.37; float t=min((.27-abs(fract(y)-.5))*2.,(.44-abs(f))*3.); t=min(t,(abs(f)-.045)*5.); return .5+t+(fb(P*6.)-.56)*1.5; }
          if(K==12){ float a=noise(P*4.4+w*2.)+noise(P*8.6+w*3.+7.)*.5; return .5+.62*sin(a*25.); }
          if(K==13){ vec2 q=P*30., g=floor(q), f=fract(q)-.5; float h=hash(g), m=fb(g*.06+3.); vec2 g2=floor(q/2.); if(hash(g2+5.)<.16*m*2.){ f=(fract(q/2.)-.5)*2.; h=0.; } return .5+min((m*1.15-.12-h)*3.,(.4-max(abs(f.x),abs(f.y)))*4.); }
          if(K==14){ vec2 q=(P+w*.1)*15.; q.x+=mod(floor(q.y),2.)*.5; vec2 f=fract(q)-.5; return .5+(length(f)-.2-.2*fb(P*2.6))*5.; }
          float a=fb(vec2(P.x*.8,P.y*2.4)+w*.8), y=P.y*22.+a*17.+w.y*5.; vec3 kn=cel(P*vec2(.9,1.6)); y+=9.*exp(-kn.x*kn.x*26.); return .5+.5*sin(y*1.6)*(.5+noise(P*vec2(3.,30.)))+(noise(P*vec2(7.,90.))-.5)*.6; }
        float lay(int K,vec2 uv,float C,float z,float an,float sd,vec2 cell){ vec2 p=field(uv); if($pull!=0.) C=mix(C,($pull>0.?1.-shade(uv,5.):shade(uv,5.))*100.,abs($pull)*.01); float J=uMv>0.?floor(uPh/6.2831853*8.):0.; p+=(vec2(hash(vec2(J,sd)),hash(vec2(J,sd+5.)))-.5)*.05*$boil*.01*step(1e-4,uMv); p=rot(-radians(an))*p*100./z; float t=tex(K,p,sd);
          float G=$grit*.01; t+=(C-50.)*.021+(hash(cell+sd+J*step(50.,$boil))-.5)*.5*G+(noise(cell*.31+sd)-.5)*.5*G; t-=smoothstep(.62-.2*min(1.,$wear*.01),.8,fb(field(uv)*3.1+sd+40.)+.16*hash(cell+3.))*$wear*.022; return C<.5?0.:C>99.5?1.:step(.5,t); }
        vec4 fx(vec2 uv){ float px=max(1.,floor($dot*uU+.5)); vec2 cell=floor(uv*uRes/px), u=(cell+.5)*px/uRes; float sd=fract($seed*.137)*19.; int R=max(1,uRn); vec3 bg=ground($back>.5?uv:u), A=uRamp[R-1], B=uRamp[R>2?1:0]; float a=lay(int($kind+.5),u,$cover,$size,$ang,sd,cell); vec3 c=mix(bg,A,a); int O=int($over+.5)-1;
          if(O>=0){ float e=lay(O,u,$cover2,$size2,$ang2,sd+8.7,cell+90.); vec3 X=$cross<.5?B:$cross<1.5?A*B*(.55+.45*(1.-A))+.02:bg; c=mix(c,a>.5?X:B,e); } return vec4(c,1.); }`,
    },
    {
      id: 'press', g: 'make', n: ['Impressão gasta', 'Worn print'],
      p: [
        s('look', 'Tinta', 'Ink', [['Cheia', 'Solid'], ['Só o contorno', 'Outline only'], ['Cheia com contorno', 'Solid with outline']], 0),
        r('cut', 'O que vira tinta', 'What turns to ink', 0, 100, 1, 50, '%', 36, 64),
        b('flip', 'Troca tinta e papel', 'Swap ink and paper', 0),
        r('wob', 'Borda torta', 'Crooked edges', 0, 400, 1, 100, '%', 40, 220),
        r('wsize', 'Tamanho do tremido', 'Wobble size', 20, 500, 1, 100, '%', 60, 200),
        r('soft', 'Cantos moles', 'Soft corners', 0, 300, 1, 100, '%', 40, 180),
        r('fat', 'Tinta engorda', 'Ink spread', -100, 100, 1, 15, '%', -20, 45),
        r('line', 'Espessura do contorno', 'Outline thickness', 10, 600, 1, 100, '%', 60, 220),
        r('hole', 'Falhas na tinta', 'Gaps in the ink', 0, 300, 1, 80, '%', 20, 180),
        r('dirt', 'Sujeira no papel', 'Dirt on the paper', 0, 300, 1, 80, '%', 20, 180),
        r('twice', 'Segunda tinta fora do lugar', 'Second ink out of place', 0, 400, 1, 0, '%', 0, 160),
        r('dir', 'Pra que lado', 'Which way', 0, 360, 1, 35, '°'),
        r('boil', 'Treme no loop', 'Jitters in the loop', 0, 100, 1, 50, '%', 20, 100),
        s('back', 'Papel', 'Paper', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0),
        swap(), d(),
      ],
      show: { line: (v) => v.look > 0, dir: (v) => v.twice > 0 },
      glsl: `vec3 ground(vec2 u){ return $back>.5?S(u).rgb:uBg; } vec2 field(vec2 u){ return (u-.5)*uRes/min(uRes.x,uRes.y); }
        float L(vec2 u,float k){ return lum(SL(clamp(u,.001,.999),k).rgb); }
        // distância até a borda da tinta, em pixels: positivo é dentro
        float dst(vec2 u,float sd){ float mn=min(uRes.x,uRes.y); vec2 p=field(u)*100./$wsize; float J=uMv>0.?floor(uPh/6.2831853*6.)*$boil*.01*step(1.,$boil):0.; float s=sd+J*3.7, k=log2(max(1.,uU*(1.+3.4*$soft*.01))); vec2 w=(vec2(noise(p*24.+s),noise(p*24.+s+40.))-.5)*.0085+(vec2(noise(p*70.+s),noise(p*70.+s+9.))-.5)*.0042+(vec2(noise(p*190.+s),noise(p*190.+s+5.))-.5)*.0016; u+=w*$wob*.01*mn/uRes; float e=max(1.,exp2(k)*.9); vec2 x=vec2(e,0.)/uRes,y=vec2(0.,e)/uRes; float l=L(u,k); vec2 g=vec2(L(u+x,k)-L(u-x,k),L(u+y,k)-L(u-y,k))/(2.*e); float v=($cut*.01-l)*($flip>.5?-1.:1.); return clamp(v/max(length(g),.0035/uU),-90.*uU,90.*uU)+$fat*.05*uU+(noise(p*46.+s+70.)-.5)*$wob*.012*uU; }
        float inkAt(vec2 uv,float sd){ float D=dst(uv,sd), T=$line*.022*uU*(.65+.7*noise(field(uv)*30.+sd)), a=$look>.5&&$look<1.5?T-abs(D):D; if($look>1.5){ float gap=T*1.1; a=D>gap*0.?D:max(D,T*.55-abs(D+T*2.1)); }
          float J=uMv>0.?floor(uPh/6.2831853*6.)*step(1.,$boil):0.; vec2 c=floor(uv*uRes/max(1.,uU*1.2)); float H=$hole*.01, m=fb(field(uv)*5.+sd), f=noise(c*.36+sd+J), h=hash(c+sd+J*3.); a-=step(1.-.13*H*smoothstep(.42,.72,m)-.006*H,f*.55+h*.45)*30.*uU; vec3 sp=cel(field(uv)*17.+sd+J); if(sp.z<.1*H) a=min(a,(sp.x-.03-.06*hash(vec2(sp.z,2.)))*min(uRes.x,uRes.y)/17.); return a; }
        vec4 fx(vec2 uv){ float sd=fract($seed*.137)*23.; int R=max(1,uRn); vec3 c=ground(uv), A=uRamp[$flip>.5?R-1:(lum(uBg)<.35?R-1:0)], B=uRamp[R>2?1:0]; if($twice>0.){ float a=radians($dir); vec2 o=vec2(cos(a),sin(a))*$twice*.00011*min(uRes.x,uRes.y)/uRes; c=mix(c,B,clamp(inkAt(uv-o*vec2(1.),sd+11.)+.5,0.,1.)); }
          float k=clamp(inkAt(uv,sd)+.5,0.,1.); float J=uMv>0.?floor(uPh/6.2831853*6.)*step(1.,$boil):0.; vec3 q=cel(field(uv)*21.+sd+50.+J); float Q=$dirt*.01; if(q.z<.16*Q){ vec2 z=field(uv)*90.+sd; k=max(k,clamp((.012+.07*pow(hash(vec2(q.z,7.)),3.)-q.x+(noise(z)-.5)*.05)*min(uRes.x,uRes.y)/21.+.5,0.,1.)); } float h=hash(floor(uv*uRes/max(1.,uU*1.4))+sd+J); k=max(k,step(1.-.0022*Q,h)); return vec4(mix(c,A,k),1.); }`,
    },
  ].map(make);
};
