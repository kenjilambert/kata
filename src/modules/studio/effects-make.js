// Do zero: desenhos que nascem sem foto nenhuma, com as cores do tema. São
// efeitos como os outros, então animam, ouvem o som, têm máscara e linha do
// tempo. "Segue a foto" faz a imagem de baixo mandar no desenho.
export const INK = (back) => `
  vec3 ink(float t){ return uRamp[int(clamp(t,0.,.9999)*float(max(1,uRn)))]; }
  float shade(vec2 u,float px){ return lum(SL(clamp(u,.001,.999),log2(max(1.,uU*px))).rgb); }
  // a cor de um pedaço: sorteada, ou pelo tom da foto naquele lugar
  vec3 tone(float h,vec2 u){ float k=$pull*.01; return ink(k>0.?max(1.01/float(max(1,uRn)),mix(h,clamp((shade(u,14.)-.5)*1.25+.5+(h-.5)*.3,0.,.999),k)):h); }
  ${back ? 'vec3 ground(vec2 u){ return $back>.5?S(u).rgb:uBg; }' : ''}
  vec2 field(vec2 u){ return (u-.5)*uRes/min(uRes.x,uRes.y); }
  vec2 unfield(vec2 p){ return p*min(uRes.x,uRes.y)/uRes+.5; }`;
export const COMB = `vec2 combed(vec2 p,vec2 q,float sd,int K,float A,float w,int N,float sh){
          p+=w*.05*vec2(noise(q*2.3+sd)-.5,noise(q*2.3+sd+40.)-.5)+w*.016*vec2(noise(q*7.+sd)-.5,noise(q*7.+sd+9.)-.5);
          if(K==1||K==2){ float g=.15*$gap*.01; vec2 m=vec2(cos(radians($ang)),sin(radians($ang))), k=vec2(-m.y,m.x);
            for(int i=5;i>=0;i--){ if(i>=N) continue; float f=float(i), z=g*(i==0?2.:i==1?1.:.5+.13*(f-2.)); vec2 D=(i&1)==1?k:m, X=(i&1)==1?m:k; float s=dot(p,X)/z+f*.37, id=floor(s+.5), e=abs(s-id)*z; float way=K==2||mod(id,2.)<.5?1.:-1.; p-=D*way*A*(i==0?.34:i==1?.16:.1)*z/.15*.7*(1.+.22*sin(uPh+f*2.))*max(0.,z*sh/(e+z*sh)-sh/(sh+.5))*(sh+.5)*2.; }
            if(K==2){ float s=dot(p,k)/g; p+=m*sin(s*3.14159)*g*.5*A+k*sin(dot(p,m)/g*2.2)*g*.32*A; } }
          if(K==3) for(int i=0;i<5;i++){ float f=float(i); vec2 c=vec2(hash(vec2(f,sd+3.))-.5,hash(vec2(f,sd+8.))-.5)*1.15; vec2 e=p-c; float l=length(e); p=c+rot((mod(f,2.)*2.-1.)*A*(3.4+.5*sin(uPh+f))*exp(-l*l*9.))*e; }
          return p; }`;
export const keyed = (e) => e.glsl.replace(/\$(\w+)/g, (_, k) => {
  const i = e.p.findIndex((p) => p.k === k);
  if (i < 0) throw new Error(`${e.id}: ${k}`);
  return `uP[${i}]`;
});
const named = (e) => ({ ...e, g: 'make', mip: true, ramp: 'order', glsl: keyed({ ...e, glsl: INK(e.p.some((p) => p.k === 'back')) + e.glsl }) });
export const MAKE = ({ r, n, s, d }) => {
  const last = (back = true) => [
    ...(back ? [s('back', 'No vazio', 'In the gaps', [['Cor do fundo', 'Background color'], ['A foto', 'The photo']], 0, [0, 0, 0, 1])] : []),
    r('pull', 'Segue a foto', 'Follows the photo', 0, 100, 1, 0, '%', 0, 80),
    n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
    d(),
  ];
  return [
    {
      id: 'marble', n: ['Mármore', 'Marbling'],
      p: [
        s('kind', 'Feito com', 'Made with', [['Gotas', 'Drops'], ['Pente', 'Comb'], ['Pavão', 'Peacock'], ['Redemoinho', 'Whirl']], 1),
        n('drops', 'Quantas gotas', 'How many drops', 3, 56, 1, 40, 24, 56),
        r('size', 'Tamanho das gotas', 'Drop size', 20, 300, 1, 100, '%', 70, 150),
        r('amt', 'Força do puxão', 'Pull strength', 0, 300, 1, 100, '%', 50, 170),
        r('gap', 'Espaço dos dentes', 'Tooth spacing', 20, 400, 1, 100, '%', 55, 180),
        r('ang', 'Direção do pente', 'Comb direction', 0, 180, 1, 90, '°'),
        n('pass', 'Passadas do pente', 'Comb passes', 1, 6, 1, 3, 2, 5),
        r('tooth', 'Largura do puxão', 'Pull width', 10, 500, 1, 100, '%', 50, 220),
        r('wob', 'Mão tremida', 'Shaky hand', 0, 200, 1, 40, '%', 10, 100),
        r('vein', 'Veio entre as cores', 'Vein between colors', 0, 100, 1, 0, '%', 0, 40),
        ...last(false),
      ],
      show: { pass: (v) => v.kind === 1 || v.kind === 2, tooth: (v) => v.kind === 1 || v.kind === 2, gap: (v) => v.kind === 1 || v.kind === 2, ang: (v) => v.kind === 1 || v.kind === 2, amt: (v) => v.kind > 0 },
      // de trás pra frente: desfaz os pentes, depois cada gota que empurrou as outras
      glsl: `${COMB} vec3 bath(vec2 u,float sd){ vec2 p=field(u), q=p; float A=$amt*.01, w=$wob*.01; int K=int($kind+.5);
          p=combed(p,q,sd,K,A,w,int($pass+.5),$tooth*.0016);
          float n=floor($drops+.5), R=.19*$size*.01; float h=-1., edge=9.;
          for(int i=0;i<56;i++){ if(float(i)>=n) break; float f=n-1.-float(i); vec2 c=vec2(hash(vec2(f,sd))-.5,hash(vec2(f,sd+5.))-.5)*1.5*max(vec2(1.),uRes/min(uRes.x,uRes.y)*.8); c+=.014*vec2(sin(uPh+f*2.4),cos(uPh+f*1.7))*step(1e-4,uMv); float r=R*(.45+hash(vec2(f,sd+2.)));
            vec2 e=p-c; float L=dot(e,e), rr=r*r; if(L<rr){ h=fract(f*.61803+hash(vec2(f,sd+4.))*.2); edge=min(edge,1.-sqrt(L)/r); break; } p=c+e*sqrt(1.-rr/L); edge=min(edge,sqrt(L)/r-1.); }
          h=max(h,.02); if($pull>0.) h=mix(h,clamp((shade(u,18.)-.5)*1.15+.5+(h-.5)*.75,0.,.999),$pull*.01); vec3 c=ink(h); float v=$vein*.01; return v>0.?mix(c,uBg,smoothstep(v*.14,v*.05,edge)):c; }
        vec4 fx(vec2 uv){ float sd=$seed*7.3; vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=bath(uv+(vec2(float(i&1),float(i>>1))-.5)*.5/uRes,sd); return vec4(c*.25,1.); }`,
    },
    {
      id: 'coral', n: ['Coral', 'Coral'],
      p: [
        r('size', 'Escala do padrão', 'Pattern scale', 20, 500, 1, 100, '%', 50, 180),
        r('fill', 'Espessura', 'Thickness', 0, 100, 1, 50, '%', 32, 68),
        r('dir', 'Penteado', 'Combed', 0, 100, 1, 0, '%', 0, 60),
        r('ang', 'Pra que lado', 'Which way', 0, 180, 1, 45, '°'),
        n('rings', 'Contornos', 'Outlines', 1, 8, 1, 2, 1, 5),
        r('vol', 'Volume', 'Shading', 0, 100, 1, 35, '%', 0, 80),
        ...last(),
      ],
      show: { ang: (v) => v.dir > 0 },
      // soma de ondinhas soltas, cada uma num rumo: dá o mesmo labirinto da reação química de Turing
      glsl: `vec3 wav(vec2 p,float sd){ vec2 b=floor(p); float v=0.; vec2 g=vec2(0.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 c=b+vec2(float(x),float(y)); vec2 e=p-c-vec2(hash(c+sd),hash(c+sd+31.)); float a=mix(hash(c+sd+7.)*6.2832,radians($ang)+1.5708+(hash(c+sd+7.)-.5)*.5,$dir*.01); vec2 k=vec2(cos(a),sin(a))*4.6; float w=exp(-dot(e,e)*1.15), t=dot(e,k)+hash(c+sd+13.)*6.2832+uPh*(hash(c+sd+17.)<.5?1.:-1.)*step(1e-4,uMv); v+=w*cos(t); g+=w*(-sin(t)*k-2.3*e*cos(t)); } return vec3(v,g); }
        vec4 fx(vec2 uv){ float sd=$seed*3.7, z=11./($size*.01), k=$pull*.01; vec2 p=field(uv)*z; vec3 w=wav(p,sd); float th=($fill*.01-.5)*2.6; if(k>0.) th+=(shade(uv,10.)-.5)*3.6*k;
          float f=w.x+th, G=max(length(w.yz),.35), px=z/min(uRes.x,uRes.y), dd=f/G; float n=floor($rings+.5); vec3 c=ground(uv);
          // de fora pra dentro, uma cor por contorno
          for(int i=0;i<8;i++){ if(float(i)>=n) break; float q=dd-float(i)*.42/n; vec3 C=ink(fract((float(i)+1.)/float(max(2,uRn))+.001)); c=mix(c,C,clamp(q/px+.5,0.,1.)); }
          float v=$vol*.01; if(v>0.&&f>0.){ vec2 N=w.yz/G; float o=smoothstep(.5,0.,dd); c*=1.-v*.55*o*(.5-.5*dot(N,normalize(vec2(-.6,.8)))); c+=v*.3*smoothstep(.34,.12,abs(dd-.2))*max(0.,-dot(N,normalize(vec2(-.6,.8)))); }
          return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'threads', n: ['Fios', 'Threads'],
      p: [
        n('count', 'Quantos fios', 'How many threads', 4, 96, 1, 56, 24, 90),
        r('thick', 'Espessura do fio', 'Thread thickness', 5, 400, 1, 100, '%', 50, 190),
        r('spread', 'Abertura', 'Spread', 0, 200, 1, 90, '%', 40, 140),
        r('amt', 'Quanto ondula', 'How wavy', 0, 400, 1, 110, '%', 50, 230),
        r('wave', 'Comprimento da onda', 'Wave length', 20, 500, 1, 120, '%', 60, 260),
        r('mix', 'Emaranhado', 'Tangle', 0, 100, 1, 22, '%', 5, 60),
        r('knot', 'Aperta no meio', 'Pinch in the middle', 0, 100, 1, 0, '%', 0, 90),
        r('ang', 'Ângulo', 'Angle', 0, 180, 1, 0, '°'),
        r('vol', 'Volume', 'Shading', 0, 100, 1, 55, '%', 0, 90),
        ...last(),
      ],
      glsl: `vec4 fx(vec2 uv){ float sd=$seed*5.1, k=$pull*.01, W=max(1.,length(uRes)/min(uRes.x,uRes.y)*.72); mat2 M=rot(radians($ang)); vec2 p=M*field(uv); float n=floor($count+.5), px=1.2/min(uRes.x,uRes.y), th=.011*$thick*.01*sqrt(56./n); vec3 c=ground(uv); float x=p.x, f=2.4/($wave*.01), e=mix(1.,.05+.95*smoothstep(0.,.75,abs(x)/W*1.5),$knot*.01), A=$amt*.0018;
          vec2 lp=vec2(cos(uPh),sin(uPh))*.35*step(1e-4,uMv); float mx=$mix*.01;
          for(int i=0;i<96;i++){ if(float(i)>=n) break; float t=(float(i)+.5)/n, id=float(i), y0=(.5-t)*$spread*.01*W*1.05*e; float o=noise(vec2(x*f+20.,t*1.6+sd)+lp)-.5, u=noise(vec2(x*f*1.7+60.,id*.83+sd)-lp)-.5; float y=y0+(o*2.+u*2.6*mx)*A*e+(noise(vec2(x*f*.6+3.,sd+t*.5)+lp)-.5)*A*1.2;
            if(k>0.){ vec2 q=unfield(vec2(x,y0)*M); y+=(shade(q,8.)-.35)*.16*k; }
            float g=(p.y-y)/th; if(abs(g)>1.8) continue; float a=clamp((th-abs(p.y-y))/px+.5,0.,1.); vec3 C=ink(fract((floor(hash(vec2(id,sd+3.))*float(max(1,uRn-1)))+1.)/float(max(1,uRn))+.001)); float v=$vol*.01; C*=1.-v*.6*g*g*(g<0.?1.:.35); C+=v*.22*smoothstep(.3,0.,abs(g-.4)); c*=1.-v*.45*smoothstep(1.8,1.,abs(g))*(1.-a); c=mix(c,C,a); }
          return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'tissue', n: ['Células', 'Cells'],
      p: [
        r('size', 'Tamanho da célula', 'Cell size', 20, 500, 1, 100, '%', 55, 200),
        r('gap', 'Espaço entre elas', 'Gap between them', 0, 100, 1, 24, '%', 8, 34),
        r('round', 'Cantos redondos', 'Round corners', 0, 100, 1, 65, '%', 20, 95),
        r('mess', 'Irregularidade', 'Irregularity', 0, 100, 1, 85, '%', 50, 100),
        r('wall', 'Parede', 'Wall', 0, 100, 1, 22, '%', 0, 50),
        r('core', 'Tamanho do núcleo', 'Nucleus size', 0, 100, 1, 42, '%', 0, 70),
        r('vol', 'Volume', 'Shading', 0, 100, 1, 30, '%', 0, 80),
        ...last(),
      ],
      glsl: `vec2 seat(vec2 c,float sd){ float a=hash(c+sd+11.)*6.2832; return c+.5+(vec2(hash(c+sd),hash(c+sd+23.))-.5)*$mess*.0088+vec2(cos(a+uPh),sin(a+uPh))*.09*step(1e-4,uMv); }
        vec4 fx(vec2 uv){ float sd=$seed*4.3, z=6./($size*.01), px=z/min(uRes.x,uRes.y); vec2 p=field(uv)*z, b=floor(p), id=b, me=vec2(0.); float m=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=b+vec2(float(x),float(y)), s=seat(c,sd); float q=dot(p-s,p-s); if(q<m){ m=q; id=c; me=s; } }
          // distância certa até a divisa, com os cantos arredondados
          float R=.01+$round*.0032, e=0., mn=9.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ if(x==0&&y==0) continue; vec2 s=seat(id+vec2(float(x),float(y)),sd), v=s-me; float q=dot((s+me)*.5-p,normalize(v)); mn=min(mn,q); e+=exp(-q/R*4.); } float D=min(mn,-log(e)*R*.25)-$gap*.0042;
          vec2 at=unfield(me/z); float h=hash(id+sd+3.), L=$pull>0.?shade(at,20.):.5; vec3 c=ground(uv), A=tone(.15+h*.85,at), B=tone(fract(h*3.7+.31),at), W=tone(fract(h*7.1+.6),at); float a=clamp(D/px+.5,0.,1.), wl=$wall*.0042; vec3 C=mix(W,A,clamp((D-wl)/px+.5,0.,1.)*step(1e-4,wl)+step(wl,1e-4));
          float r=$core*.0062*mix(1.,.35+1.3*(1.-L),$pull*.01)*(.75+.5*h), g=length((p-me)*rot(h*6.28)*vec2(1.,1.22))-r; if($core>0.) C=mix(C,B,clamp(-g/px+.5,0.,1.)*step(0.,D-wl));
          float v=$vol*.01; vec2 l=normalize(vec2(-.6,.8)); C*=1.-v*.6*smoothstep(.22,0.,D)*(.5-.5*dot(normalize(p-me+1e-4),l)); C+=v*.35*smoothstep(.09,.0,length(p-me-l*.24)-.03);
          return vec4(clamp(mix(c,C,a),0.,1.),1.); }`,
    },
    {
      id: 'land', n: ['Paisagem', 'Landscape'],
      parts: [['Morros', 'Hills', ['hills', 'high', 'wide', 'rough', 'line', 'skin', 'fine', 'laps']], ['Céu', 'Sky', ['sun', 'sunx', 'suny', 'sky', 'back']], ['Água e cor', 'Water and color', ['sea', 'pull', 'order', 'seed']]],
      p: [
        n('hills', 'Quantos morros', 'How many hills', 1, 10, 1, 6, 3, 9),
        r('high', 'Altura dos morros', 'Hill height', 0, 300, 1, 100, '%', 50, 180),
        r('wide', 'Largura dos morros', 'Hill width', 20, 400, 1, 100, '%', 50, 220),
        r('rough', 'Recorte', 'Ruggedness', 0, 100, 1, 35, '%', 0, 90),
        r('line', 'Horizonte', 'Horizon', 0, 100, 1, 58, '%', 42, 74),
        s('skin', 'Desenho do morro', 'Hill pattern', [['Liso', 'Plain'], ['Curvas', 'Contours'], ['Riscos', 'Hatching'], ['Pontos', 'Dots'], ['Escamas', 'Scales']], 1),
        r('fine', 'Tamanho do risco', 'Pattern size', 20, 500, 1, 100, '%', 60, 200),
        r('sun', 'Tamanho do sol', 'Sun size', 0, 200, 1, 70, '%', 30, 130),
        r('sunx', 'Lado do sol', 'Sun position', 0, 100, 1, 66, '%', 20, 80),
        r('suny', 'Altura do sol', 'Sun height', 0, 100, 1, 72, '%', 58, 86),
        n('sky', 'Anéis no céu', 'Rings in the sky', 0, 12, 1, 3, 0, 8),
        r('sea', 'Água embaixo', 'Water below', 0, 80, 1, 0, '%', 0, 40),
        n('laps', 'Voltas do passeio', 'Travel loops', -4, 4, 1, 1, 1, 2),
        ...last(),
      ],
      show: { fine: (v) => v.skin > 0, sunx: (v) => v.sun > 0 || v.sky > 0, suny: (v) => v.sun > 0 || v.sky > 0 },
      // o recorte se repete na largura do passeio: a volta emenda
      glsl: `float ring(float x,float N,float s){ float i=floor(x), f=x-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(hash(vec2(mod(i,N),s)),hash(vec2(mod(i+1.,N),s)),f); }
        float ridge(float x,float N,float s,float g){ float v=ring(x,N,s)*.62+ring(x*2.,N*2.,s+3.)*.26, a=.13; v+=(ring(x*5.,N*5.,s+7.)-.5)*g*.34+(abs(ring(x*11.,N*11.,s+9.)-.5)-.25)*g*.2+(ring(x*23.,N*23.,s+13.)-.5)*g*.07; return v-.44; }
        vec4 fx(vec2 uv){ float sd=$seed*2.9, w=$sea*.01, asp=uRes.x/uRes.y, m=min(uRes.x,uRes.y); vec2 u=uv; float wet=0.; if(u.y<w){ float d=(w-u.y)/max(.001,w); wet=1.; u.x+=sin(u.y*uRes.y/m*150./(1.+d*2.)+uPh*2.)*(.003+.014*d)+(noise(vec2(floor(u.y*uRes.y/m*90.),sd))-.5)*.02*d; u.y=w+(w-u.y)*1.25; }
          vec2 q=u*uRes/m, sc=vec2($sunx,$suny)*.01*uRes/m; float px=1./m, sd2=length(q-sc), sr=$sun*.0021; float rn=float(max(2,uRn)); vec3 c=ground(uv);
          float K=floor($sky+.5); if(K>0.&&$back<.5){ float t=(sd2-sr)/(1.45-sr)*(K+.001); float i=clamp(floor(t)+smoothstep(.5-px*K,.5+px*K,fract(t))*0.,0.,K); c=mix(uBg,ink(fract((1.+hash(vec2(sd,2.))*(rn-1.))/rn)),pow(1.-min(i/K,1.),1.4)*.62); }
          if(sr>0.) c=mix(c,ink(.999),clamp((sr-sd2)/px+.5,0.,1.));
          float n=floor($hills+.5), g=$rough*.01, N=6., H=$line*.01; for(int i=0;i<10;i++){ if(float(i)>=n) break; float f=float(i), t=(f+1.)/n; float x=u.x*asp*(1.2+.9*(1.-t))/($wide*.01)+TURN*uPh/6.2831853*floor($laps+.5)*N*(i>int(n)-3?2.:1.); float hh=mix(H,w-.02,pow(t-1./n,1.15))+ridge(x+f*2.7,N,sd+f*19.,g)*.34*$high*.01*(.75+.4*t); if($pull>0.) hh+=(shade(vec2(u.x,clamp(hh,0.,1.)),16.)-.5)*.3*$pull*.01;
            float d=(hh-u.y)*uRes.y/m; if(d<-px) continue; float hs=mod(f+floor(hash(vec2(sd,6.))*rn),rn-1.)+1.; vec3 A=ink((hs+.01)/rn), B=ink((mod(hs+1.,rn)+.01)/rn), C=A; int k=int($skin+.5); float z=.021*$fine*.01*(.6+.7*t), e=px/z;
            if(k==1){ float s=abs(fract(d/z)-.5); C=mix(B,A,smoothstep(.24-e,.24+e,s)); } else if(k==2){ float s=abs(fract((q.x*.7+q.y+f*.3)/z)-.5), y=.42*exp(-d*4.5); C=mix(A,B,smoothstep(-e,e,y-s)); } else if(k==3){ vec2 v=q/z; v.x+=.5*mod(floor(v.y),2.); C=mix(A,B,clamp((.46*exp(-d*2.6)-length(fract(v)-.5))/e+.5,0.,1.)); } else if(k==4){ vec2 v=vec2(q.x,q.y)/z/1.7; vec3 S3=A; float row=floor(v.y*2.); C=A; for(int j=1;j>=0;j--){ float rw=row-float(j); vec2 o=vec2(fract(v.x+.5*mod(rw,2.))-.5,v.y-rw*.5); float l=length(o); if(o.y>=0.&&l<.5) C=mix(A,B,smoothstep(.12-e,.12+e,abs(fract(l*4.)-.5))); } }
            c=mix(c,C,clamp(d/px+.5,0.,1.)); }
          if(wet>.5) c=mix(c,uBg,.28); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'twigs', n: ['Galhos', 'Branches'],
      p: [
        s('kind', 'Cresce como', 'Grows as', [['Árvore', 'Tree'], ['Coroa', 'Crown'], ['Parede', 'Wall']], 0),
        n('count', 'Quantas', 'How many', 1, 16, 1, 6, 4, 11),
        n('deep', 'Vezes que divide', 'Times it splits', 1, 11, 1, 8, 5, 10),
        r('open', 'Abertura do galho', 'Branch angle', 0, 90, 1, 27, '°', 14, 48),
        r('keep', 'Tamanho do próximo', 'Next branch length', 50, 88, 1, 74, '%', 64, 81),
        r('thick', 'Espessura', 'Thickness', 5, 400, 1, 100, '%', 50, 200),
        r('bend', 'Torto', 'Crooked', -100, 100, 1, 18, '%', -45, 45),
        r('leaf', 'Folhas', 'Leaves', 0, 300, 1, 90, '%', 0, 180),
        r('wind', 'Vento', 'Wind', 0, 300, 1, 100, '%', 40, 180),
        ...last(),
      ],
      show: { count: (v) => v.kind > 0 },
      glsl: `vec4 fx(vec2 uv){ float sd=$seed*3.3, m=min(uRes.x,uRes.y); vec2 p=field(uv), at=uv; int K=int($kind+.5); float n=floor($count+.5), id=0., s=1., row=0.;
          float pw=1.; if(K==0){ p.y+=.5*uRes.y/m; s=1.; } else if(K==1){ float a=atan(p.y,p.x+1e-6)-1.5708, w=6.2831853/n; id=floor(a/w+.5); a=a-id*w; float l=length(p); id=mod(id,n); p=vec2(-sin(a),cos(a))*l; p.y-=.045; s=.56; } else { float w=uRes.x/m/n, H=uRes.y/m; s=min(1.,w*1.55); float R=max(1.,floor(H/(.92*s)+.4)), rh=H/R; s=min(s,rh/.93); p.y+=.5*H; row=floor(p.y/rh); p.y-=row*rh; float x=p.x/w+.5*n+.5*mod(row,2.); id=floor(x)+row*17.; p.x=(fract(x)-.5)*w; }
          p/=s; float L=.27, T=.03*$thick*.01, d=9., k=1., lf=9., hue=0.; vec2 q=p; float D=floor($deep+.5); float side=0.;
          for(int i=0;i<11;i++){ float f=float(i); if(f>=D) break; float sw=$wind*.00035*sin(uPh+f*.9+id*1.7)*(1.+f*.6)*step(1e-4,uMv)+$bend*.0022*(hash(vec2(id+f*3.,sd))*.9+.35); q=rot(sw*(1.+.2*f))*q; float h=clamp(q.y/L,0.,1.); float r=T*mix(1.,.74,h); float e=(length(q-vec2(0.,h*L))-r)*k; if(e<d){ d=e; hue=f; }
            q.y-=L; side+=q.x>0.?exp2(f):0.; q.x=abs(q.x); q=rot(radians($open)*(1.+.25*(hash(vec2(f,sd+id))-.5)))*q; float z=$keep*.01; q/=z; k*=z; }
          float px=1./(m*s); if($leaf>0.){ float r=.0125*$leaf*.01/k*mix(1.,.6,D/11.); vec2 v=q-vec2(0.,r*1.05); float l=length(vec2(abs(v.x)+r*.62,v.y))-r*1.18; lf=l*k; }
          float rn=float(max(2,uRn)); vec3 c=ground(uv); vec3 A=tone((1.01+mod(row+floor(hash(vec2(sd,1.))*9.),rn-1.))/rn,uv), B=tone((1.01+mod(row+floor(hash(vec2(sd,1.))*9.)+1.+mod(floor(hash(vec2(side,sd))*7.),max(1.,rn-2.)),rn-1.))/rn,uv);
          c=mix(c,A,clamp(-d/px+.5,0.,1.)); c=mix(c,B,clamp(-lf/px+.5,0.,1.)); return vec4(c,1.); }`,
    },
  ].map(named);
};
