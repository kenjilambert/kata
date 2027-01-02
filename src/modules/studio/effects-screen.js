// Tela de tubo, forma por tom, gravura, cintilado, chuva de formas, papel
// recortado e pétalas. TURN dá voltas inteiras, então tudo emenda no fim.
const TONE = `vec3 toneR(float t){ return uRamp[int(clamp(t,0.,.999)*float(max(1,uRn)))]; }
`;
const TAU = '6.2831853';
const COLORS = ['Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo']]];

export const SCREEN = ({ r, n, s, b, d }) => [
  {
    // cada ponto da tela é um fósforo de uma cor só, em colunas desencontradas.
    // Ponto forte cresce e gruda no vizinho; o brilho vaza riscado no escuro
    id: 'crt', g: 'dither', n: ['Tela CRT', 'CRT screen'], mip: true,
    p: [
      r('size', 'Tamanho do fósforo', 'Phosphor size', 2, 60, 0.5, 9, 'px', 6, 16),
      s('kind', 'Fósforo', 'Phosphor', [['Bolinhas', 'Dots'], ['Barrinhas', 'Slots'], ['Listras', 'Stripes']], 0),
      r('disp', 'RGB split', 'RGB split', 0, 400, 1, 60, '%', 0, 160),
      r('gain', 'Luz', 'Light', 20, 400, 1, 135, '%', 100, 210),
      r('glow', 'Glow', 'Glow', 0, 400, 1, 100, '%', 60, 180),
      r('reach', 'Raio do glow', 'Glow radius', 5, 300, 1, 70, '%', 40, 130),
      r('streak', 'Glow riscado', 'Glow streaks', 0, 100, 1, 45, '%', 15, 80),
      r('curve', 'Vidro curvo', 'Curved glass', 0, 100, 1, 0, '%', 0, 35),
      r('roll', 'Faixa que passa', 'Rolling band', 0, 100, 1, 20, '%', 0, 45),
      r('con', 'Contraste', 'Contrast', 20, 400, 5, 125, '%', 100, 190),
    ],
    glsl: `vec3 lit(vec2 u,float l){ if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return vec3(0.); vec3 c=SL(u,l).rgb; c=clamp((c-.5)*uP[9]*.01+.5,0.,1.); return c*c; }
      vec4 fx(vec2 uv){ vec2 b=uv*2.-1.; b*=1.+dot(b.yx,b.yx)*uP[7]*.0026; vec2 u=b*.5+.5; float gl=smoothstep(0.,.006,min(min(u.x,1.-u.x),min(u.y,1.-u.y))); if(uP[7]<=0.) gl=1.; if(gl<=0.) return vec4(0.,0.,0.,1.);
        float w=max(1.6,uP[0]*uU*.5), h=w*2.3; int K=int(uP[1]); vec2 px=u*uRes; float X=px.x/w, c0=floor(X); vec3 o=vec3(0.); float ld=max(0.,log2(w)-1.), D=uP[2]*.012*w;
        for(int i=-2;i<=2;i++){ float c=c0+float(i); int ch=int(mod(c,3.)); float off=mod(c,2.)*.5, y=px.y/h-off, r0=floor(y); float dx=(X-c-.5);
          if(K==2){ vec2 q=vec2((c+.5)*w+(float(ch)-1.)*D,px.y)/uRes; float v=lit(q,ld)[ch]*uP[3]*.01; float a=exp(-dx*dx*4.2/(.45+v*.8)); o[ch]+=v*a*(.72+.28*cos(px.y/w*3.14159)); continue; }
          for(int j=-1;j<=1;j++){ float ry=r0+float(j), dy=(y-ry-.5)*2.3; vec2 q=vec2((c+.5)*w+(float(ch)-1.)*D,(ry+.5+off)*h)/uRes; float v=lit(q,ld)[ch]*uP[3]*.01; float s=.16+.3*v, k; if(K==0) k=exp(-(dx*dx+dy*dy)/s); else { dy=max(0.,abs(dy)-.62); k=exp(-(dx*dx*1.15+dy*dy)/s); } o[ch]+=v*k*1.25; } }
        o=o/(1.+max(vec3(0.),o-1.)*.35);
        vec3 gw=vec3(0.); float R=uP[5]*.00065*max(uRes.x,uRes.y), sum=0.; for(int i=0;i<22;i++){ float f=float(i)+.5, a=f*2.39996, q=sqrt(f/22.); float d=q*q, e=exp(-d*3.4); gw+=lit((px+vec2(cos(a),sin(a))*(d*.85+.04)*R)/uRes,max(0.,log2(R*(.05+d*.16))))*e; sum+=e; } gw/=sum;
        float st=uP[6]*.01; gw*=1.-st*.62*(hash(vec2(floor(X/3.),3.))*.6+hash(vec2(7.,floor(px.y/w)))*.4); float on=max(max(o.r,o.g),o.b); o+=gw*uP[4]*.0042*(1.-min(1.,on)*.75);
        float ph=fract(u.y+TURN*uPh/${TAU}); o*=1.-uP[8]*.0075*smoothstep(.0,.42,ph)*smoothstep(1.,.5,ph)*(uMv>0.?1.:.6); return vec4(clamp(sqrt(max(vec3(0.),o))*gl,0.,1.),1.); }`,
  },
  {
    // a pessoa escolhe a forma e o tamanho de cada faixa de luz
    id: 'bands', g: 'dither', n: ['Forma por tom', 'Shape by tone'], icons: true, mip: true, ramp: 'order',
    p: [r('cell', 'Tamanho do ponto', 'Dot size', 4, 200, 1, 26, 'px', 14, 40),
      n('a', 'Forma: pretos', 'Shape: blacks', 1, 16, 1, 1), r('as', 'Pretos: tamanho', 'Blacks: size', 0, 200, 1, 22, '%', 0, 45), n('b', 'Forma: escuros', 'Shape: darks', 1, 16, 1, 2), r('bs', 'Escuros: tamanho', 'Darks: size', 0, 200, 1, 52, '%', 35, 70),
      n('c', 'Forma: médios', 'Shape: midtones', 1, 16, 1, 3), r('cs', 'Médios: tamanho', 'Midtones: size', 0, 200, 1, 78, '%', 60, 100), n('e', 'Forma: claros', 'Shape: lights', 1, 16, 1, 4), r('es', 'Claros: tamanho', 'Lights: size', 0, 200, 1, 100, '%', 85, 120), n('w', 'Forma: brancos', 'Shape: whites', 1, 16, 1, 5), r('ws', 'Brancos: tamanho', 'Whites: size', 0, 200, 1, 118, '%', 95, 145),
      s('turn', 'Rotação', 'Rotation', [['Parado', 'None'], ['Sorteado', 'Random'], ['Pelo tom', 'By tone']], 1), r('con', 'Contraste', 'Contrast', 20, 400, 5, 130, '%', 100, 190), s('col', ...COLORS, 0), d()],
    // onde uma faixa acaba e a outra começa: entram depois do Acabamento,
    // porque a posição de cada controle fica guardada nas peças
    late: [r('t1', 'Pretos vão até', 'Blacks end at', 0, 100, 1, 20, '%', 12, 30), r('t2', 'Escuros vão até', 'Darks end at', 0, 100, 1, 40, '%', 32, 50), r('t3', 'Médios vão até', 'Midtones end at', 0, 100, 1, 60, '%', 52, 70), r('t4', 'Claros vão até', 'Lights end at', 0, 100, 1, 80, '%', 72, 92)],
    glsl: `${TONE} vec4 fx(vec2 uv){ float w=max(3.,uP[0]*uU); vec2 g=uv*uRes/w, id=floor(g), f=g-id; vec3 c=SL((id+.5)*w/uRes,max(0.,log2(w)-.5)).rgb; float l=clamp((lum(c)-.5)*uP[12]*.01+.5,0.,.999); float t1=$t1*.01, t2=max(t1,$t2*.01), t3=max(t2,$t3*.01), t4=max(t3,$t4*.01); int B=l<t1?0:l<t2?1:l<t3?2:l<t4?3:4; float h=hash(id+uP[14]); float z=uP[2+B*2]*.01*(1.+uMv*.35*sin(uPh+h*${TAU}));
        int L=int(mod(uP[1+B*2]-1.,float(max(1,uIn)))), T=int(uP[11]); float a=T==1?floor(h*4.)*1.5707963:T==2?l*3.14159:0.; vec2 q=rot(a)*(f-.5)/max(.02,z); float m=max(abs(q.x),abs(q.y))<.5?smoothstep(uCov[L]+.07,uCov[L]-.07,icon(q+.5,L)):0.; vec3 ink=int(uP[13])==1?min(vec3(1.),c*1.25+.06):toneR(.3+l*.72); return vec4(mix(uBg,ink,m),1.); }`,
  },
  {
    // goiva na madeira: a linha segue a forma e engrossa no escuro
    id: 'gouge', g: 'dither', n: ['Xilogravura', 'Woodcut'], mip: true, ramp: 'order',
    p: [r('gap', 'Distância das linhas', 'Line spacing', 3, 80, 0.5, 9, 'px', 6, 15), s('kind', 'Corte', 'Cut', [['Segue a forma', 'Follows the shape'], ['Paralelo', 'Parallel'], ['Cruzado', 'Crossed'], ['Em volta', 'Around'], ['Bloco', 'Block'], ['Só contorno', 'Outline only']], 0), r('con', 'Contraste', 'Contrast', 20, 400, 5, 150, '%', 110, 220), r('ang', 'Ângulo', 'Angle', -90, 90, 1, 35, '°'),
      r('hand', 'Mão tremida', 'Shaky hand', 0, 200, 1, 55, '%', 20, 110), r('edge', 'Contorno', 'Outline', 0, 300, 1, 90, '%', 40, 170), s('col', 'Cores', 'Colors', [['Duas cores', 'Two colors'], ['Do tema', 'Theme'], ['Da foto', 'Photo']], 0), d()],
    glsl: `${TONE} float hg(vec2 u,float l){ return lum(SL(clamp(u,.002,.998),l).rgb); }
      float cut(vec2 p,float a,float w,float l){ vec2 q=rot(a)*p; float wob=(noise(q*vec2(.012,.05)/uU+uP[7])-.5)*uP[4]*.05*w+(noise(q*vec2(.05,.11)/uU+uP[7]+9.)-.5)*uP[4]*.012*w; float f=abs(fract((q.y+wob)/w+TURN*uPh/${TAU})-.5)*2.; f+=(noise(q*vec2(.09,.4)/uU)-.5)*.16*uP[4]*.01; float e=1.6/w; return smoothstep(-e,e,l*1.12-f-.04); }
      vec4 fx(vec2 uv){ bool pale=lum(uBg)>.5; float M=max(uRes.x,uRes.y), w=max(2.5,uP[0]*uU), l=clamp((lum(SL(uv,max(0.,log2(w)-1.2)).rgb)-.5)*uP[2]*.01+.5,0.,1.); if(pale) l=1.-l; vec2 p=uv*uRes; int K=int(uP[1]); float a=radians(uP[3]), k; float lv=log2(M*.012), e=M*.012;
        if(K==0){ float s=0.; k=0.; vec2 wp=p/M, cell=wp*20.+(vec2(noise(wp*31.+3.),noise(wp*31.+41.))-.5)*1.5+(vec2(noise(wp*90.+7.),noise(wp*90.+23.))-.5)*.5, i0=floor(cell), f=cell-i0; f=smoothstep(.3,.7,f); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 ii=i0+vec2(x,y), u=ii*M*.05/uRes; vec2 g=vec2(hg(u+vec2(e,0.)/uRes,lv+1.)-hg(u-vec2(e,0.)/uRes,lv+1.),hg(u+vec2(0.,e)/uRes,lv+1.)-hg(u-vec2(0.,e)/uRes,lv+1.)); float st=length(g), an=st>.012?floor(atan(g.y,g.x+1e-6)/3.14159*8.+.5)*3.14159/8.-1.5707963:-a; float ww=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); if(ww>.004) k+=ww*cut(p,-an,w,l); } k=smoothstep(.3,.7,k); }
        else if(K==1) k=cut(p,a,w,l); else if(K==2) k=min(cut(p,a,w,clamp(l*1.35,0.,1.)),cut(p,a+1.35,w,clamp(l*1.9+.08,0.,1.))); else if(K==4){ // massa chapada: a goiva só aparece na beira da sombra
          float m=clamp((l-.5)*6.+.5,0.,1.); k=mix(step(.5,m),cut(p,a,w,m),smoothstep(0.,.12,m)*smoothstep(1.,.88,m)); } else if(K==5) k=0.; else { vec2 q=(uv-uC)*uRes; float wob=(noise(q*.012/uU+uP[7])-.5)*uP[4]*.05*w, f=abs(fract((length(q)+wob)/w-TURN*uPh/${TAU})-.5)*2., ee=1.6/w; k=smoothstep(-ee,ee,l*1.12-f-.04); }
        float t=1.4*uU; vec2 gg=vec2(hg(uv+vec2(t,0.)/uRes,1.)-hg(uv-vec2(t,0.)/uRes,1.),hg(uv+vec2(0.,t)/uRes,1.)-hg(uv-vec2(0.,t)/uRes,1.)); float rim=smoothstep(.1,.26,length(gg)*uP[5]*.01*1.3); if(K==5) k=smoothstep(.05,.2,length(gg)*max(.1,uP[5]*.01)*1.5); else k=pale?max(k,rim):k*(1.-rim); int C=int(uP[6]); vec3 two=toneR(pale?0.:.99); vec3 ink=C==0?two:C==1?toneR(pale?.7-l*.7:.3+l*.72):min(vec3(1.),SL(uv,1.).rgb*1.25+.08); return vec4(mix(uBg,ink,k),1.); }`,
  },
  {
    // luz que passa pela foto antes de pontilhar: parado, o desenho ganha vida
    id: 'shimmer', g: 'time', n: ['Cintilar', 'Shimmer'], mip: true,
    p: [r('amt', 'Força', 'Strength', 0, 300, 1, 70, '%', 100, 260), s('kind', 'Modo', 'Mode', [['Noise fino', 'Fine noise'], ['Varredura', 'Sweep'], ['Anéis', 'Rings'], ['Ondas', 'Waves'], ['Blocos', 'Blocks'], ['Chuva', 'Rain'], ['Faixas', 'Bands'], ['Pulso', 'Pulse']], 0), r('size', 'Tamanho', 'Size', 1, 300, 1, 40, '%', 15, 90), r('ang', 'Ângulo', 'Angle', -180, 180, 1, 25, '°'),
      s('on', 'Acende', 'Lights up', [['Tudo', 'Everything'], ['Os claros', 'Lights'], ['Os escuros', 'Darks']], 0), s('how', 'O que faz', 'What it does', [['Clareia e escurece', 'Lightens and darkens'], ['Só clareia', 'Only lightens']], 0), d()],
    glsl: `vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; float l=lum(c), t=TURN*uPh/${TAU}, z=uP[2]*.01, v=0.; vec2 p=Q(uv), dr=vec2(cos(radians(uP[3])),sin(radians(uP[3]))); int K=int(uP[1]);
        if(K==0){ float s=max(1.,uU*(1.+z*4.)); vec2 g=floor(uv*uRes/s), o=floor(vec2(hash(vec2(floor(t*24.+.01),uP[6])),hash(vec2(floor(t*24.+.01),uP[6]+7.)))*64.); v=texelFetch(uNoise,ivec2(mod(g+o,64.)),0).r*2.-1.; }
        else if(K==1){ float x=fract(dot(p,dr)*.7+.5-t); v=exp(-pow(min(x,1.-x)/(.02+z*.16),2.))*2.; } else if(K==2) v=sin(length(p)*${TAU}/(.03+z*.3)-t*${TAU}); else if(K==3) v=sin(dot(p,dr)*${TAU}/(.03+z*.3)+sin(dot(p,dr.yx*vec2(-1.,1.))*9.+t*${TAU})*1.3-t*${TAU});
        else if(K==4){ vec2 g=floor(p/(.01+z*.12)); float h=hash(g+uP[6]); v=sin((t+h)*${TAU})*step(.35,hash(g*1.7+uP[6]+3.)); } else if(K==5){ vec2 q=rot(radians(uP[3]))*p; float w=.004+z*.03, x=floor(q.x/w), h=hash(vec2(x,uP[6])), y=fract(q.y*(.6+h)+h*7.+t*(1.+floor(h*2.99))); v=pow(y,7.)*2.4*step(.45,hash(vec2(x,uP[6]+5.))); }
        else if(K==6) v=step(.5,fract(dot(p,dr)/(.03+z*.3)-t))*2.-1.; else v=sin(t*${TAU}+l*4.*z*2.);
        if(int(uP[5])==1) v=max(0.,v); float m=int(uP[4])==1?smoothstep(.3,.65,l):int(uP[4])==2?smoothstep(.6,.25,l):1.; v*=m*uP[0]*.0032; return vec4(clamp(c+v*(.25+c*.75+(int(uP[4])==2?.4:0.)),0.,1.),1.); }`,
  },
  {
    // a neve do Kata: caem formas, em três distâncias
    id: 'fall', g: 'light', n: ['Chuva de formas', 'Falling shapes'], icons: true, mip: true, ramp: 'order',
    p: [r('amt', 'Quantas', 'How many', 0, 100, 1, 45, '%', 25, 75), r('size', 'Tamanho', 'Size', 5, 400, 1, 90, '%', 50, 170), r('wind', 'Vento', 'Wind', -200, 200, 1, 35, '%', -90, 90), s('dir', 'Vai pra', 'Goes', [['Baixo', 'Down'], ['Cima', 'Up']], 0), s('seen', 'Aparece', 'Shows', [['Em tudo', 'Everywhere'], ['Nos claros da foto', 'On photo lights'], ['Nos escuros da foto', 'On photo darks']], 0),
      s('fill', 'Cor', 'Color', [['Do tema', 'Theme'], ['Clara', 'Light'], ['Negativo', 'Negative']], 0), r('op', 'Opacidade', 'Opacity', 0, 100, 1, 100, '%', 70, 100), d()],
    glsl: `${TONE} vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; float M=max(uRes.x,uRes.y), t=(uMv>0.?TURN*uPh/${TAU}:.37)*(int(uP[3])==1?-1.:1.); float l=lum(SL(uv,log2(M/40.)).rgb), see=int(uP[4])==1?smoothstep(.35,.6,l):int(uP[4])==2?smoothstep(.55,.3,l):1.; vec3 neg=1.-c;
        for(int k=0;k<3;k++){ float K=float(k), n=floor(max(2.,(15.-K*4.)/(.35+uP[1]*.0065))+.5); vec2 p=(uv-.5)*uRes/M*n; p.x+=p.y*uP[2]*.006; float cx=floor(p.x), hx=hash(vec2(cx,K*7.+uP[7])); float per=floor(n*1.6)+1.; p.y+=t*per*(1.+floor(hx*1.99))+hx*17.; vec2 id=vec2(cx,mod(floor(p.y),per)), f=vec2(p.x-cx,fract(p.y)); float h=hash(id+K*31.+uP[7]), h2=hash(id*1.9+K*13.+uP[7]); if(h>uP[0]*.01) continue;
          float z=.34+.4*h2; vec2 o=(vec2(hash(id+5.),hash(id+8.))-.5)*(1.-z)*.9; float a=h2*${TAU}+(uMv>0.?uPh*(h>.2?1.:-1.):0.); vec2 q=rot(a)*(f-.5-o)/z*1.42; int L=int(h2*7.3*float(max(1,uIn)))%max(1,uIn); if(max(abs(q.x),abs(q.y))>.5) continue; float m=smoothstep(uCov[L]+.08,uCov[L]-.08,icon(q+.5,L)); int F=int(uP[5]); vec3 ink=F==0?toneR(.34+fract(h*37.)*.66):F==1?toneR(.99):neg; c=mix(c,ink,m*see*uP[6]*.01*(.62+.19*K)); }
        return vec4(c,1.); }`,
  },
  {
    // folhas de papel empilhadas pelo tom, cada uma com a sombra da de cima
    id: 'papers', g: 'kata', n: ['Papel recortado', 'Cut paper'], mip: true, ramp: 'order',
    p: [n('n', 'Folhas', 'Sheets', 2, 16, 1, 6, 4, 9), r('soft', 'Recorte simples', 'Simple cut', 0, 100, 1, 52, '%', 35, 72), r('sh', 'Sombra', 'Shadow', 0, 200, 1, 90, '%', 50, 140), r('dist', 'Altura', 'Height', 0, 300, 1, 70, '%', 35, 130), r('ang', 'De onde vem a luz', 'Light angle', -180, 180, 1, 135, '°'), r('wave', 'Ondulado', 'Wavy', 0, 300, 1, 45, '%', 0, 130), r('grain', 'Fibra', 'Fiber', 0, 100, 1, 22, '%', 5, 45), s('col', ...COLORS, 0), d()],
    glsl: `${TONE} float hp(vec2 u){ float M=max(uRes.x,uRes.y), l=1.2+uP[1]*.058+log2(M/1000.); vec2 p=Q(u)*3.2; float w=(noise(p+uP[8])-.5)+(noise(p*2.3+uP[8]+4.)-.5)*.5; vec2 q=clamp(u,.003,.997); return lum(SL(q,l).rgb)*.62+lum(SL(q,l+1.1).rgb)*.38+w*uP[5]*.0032+uMv*.05*sin(uPh+w*5.); }
      vec4 fx(vec2 uv){ float N=uP[0], M=max(uRes.x,uRes.y), H=clamp(hp(uv),0.,.999), k=floor(H*N); vec2 L=vec2(cos(radians(uP[4])),sin(radians(uP[4]))); float s=0., R=uP[3]*.00022*M; for(int i=1;i<=9;i++){ float f=float(i)/9.; float a=(hash(uv*uRes+float(i))-.5)*.7; float o=floor(clamp(hp(uv+rot(a)*L*R*f*1.6/uRes),0.,.999)*N); s+=step(k+.5,o)*(1.-f*.75); } s=min(1.,s/3.6);
        float t=(k+.5)/N; vec3 c=int(uP[7])==1?SL(uv,log2(M/22.)).rgb*(.55+t*.9):mix(toneR(t),toneR(t+.5/N),.0); float R0=float(max(1,uRn)); if(int(uP[7])==0){ c=uRamp[int(min(R0-1.,floor(t*R0)))]; c=mix(c,c*(.8+.4*fract(t*R0)),step(R0,N-.5)); } c*=1.-s*uP[2]*.0062; float e=hp(uv-L*1.6*uU/uRes); c+=step(floor(clamp(e,0.,.999)*N),k-.5)*.09*0.; vec2 g=uv*uRes/uU; c*=1.+(noise(g*vec2(.9,.22))+noise(g*vec2(.2,.8)+40.)-1.)*uP[6]*.0045; return vec4(clamp(c,0.,1.),1.); }`,
  },
  {
    // anéis de pétalas em volta do assunto, cada uma com a cor do seu lugar
    id: 'petals', g: 'kata', n: ['Pétalas', 'Petals'], mip: true, ramp: 'order',
    p: [n('n', 'Pétalas por volta', 'Petals per ring', 3, 80, 1, 26, 14, 40), n('k', 'Voltas', 'Rings', 1, 40, 1, 14, 8, 20), r('fat', 'Largura', 'Width', 20, 200, 1, 105, '%', 75, 135), s('kind', 'Ponta', 'Tip', [['Redonda', 'Round'], ['Pontuda', 'Pointed'], ['Reta', 'Flat']], 0), r('turn', 'Torção', 'Twist', -200, 200, 1, 25, '%', -70, 70), r('sh', 'Volume', 'Shading', 0, 200, 1, 75, '%', 35, 125), s('col', ...COLORS, 0), d()],
    glsl: `${TONE} vec4 fx(vec2 uv){ vec2 p=Q(uv); float N=uP[0], K=uP[1], rr=length(p), M=max(uRes.x,uRes.y); float R=.78/K; vec3 o=uBg; float i0=floor(rr/R);
        // de fora pra dentro: a volta de dentro cobre a de fora
        for(int j=1;j>=-2;j--){ float i=i0+float(j); if(i<0.) continue; float tw=i*.5+uP[4]*.004*i+TURN*uPh/${TAU}*(mod(i,2.)<.5?1.:-1.)*(uMv>0.?1.:0.); float a=atan(p.y,p.x+1e-6)/${TAU}*N+tw, c=floor(a), f=a-c-.5; float ra=i*R, len=R*2.05, y=(rr-ra+R*.55)/len; if(y<0.||y>1.) continue; float wide=max(.0001,(ra+R*.6)*${TAU}/N*.5*uP[2]*.0125), x=f*${TAU}/N*max(rr,R*.2)/wide; int T=int(uP[3]); float prof=T==0?sqrt(max(0.,1.-pow(max(0.,y-.55)/.45,2.)))*smoothstep(0.,.35,y+.12):T==1?smoothstep(0.,.5,y+.1)*(1.-smoothstep(.45,1.,y)):smoothstep(0.,.4,y+.12)*step(y,.93); float e=2.2/(M*wide); float m=smoothstep(prof+e,prof-e,abs(x)); if(prof<=.001) m=0.;
          float an=(c+.5-tw)/N*${TAU}; vec2 q=vec2(cos(an),sin(an))*(ra+R*.45); vec2 u=iQ(q); vec3 s=SL(clamp(u,.004,.996),max(0.,log2(M*R*.5))).rgb; float gd=mod(i,2.)<.5?1.:-1., gu=uMv>0.?TURN*uPh/6.2831853:0., gk=floor(gu+1e-4); float h=mix(hash(vec2(mod(c-gd*gk,N),i)+uP[7]),hash(vec2(mod(c-gd*(gk+1.),N),i)+uP[7]),max(0.,gu-gk)), l=clamp((lum(s)-.5)*1.35+.5,0.,1.); vec3 col=int(uP[6])==1?s:toneR(1./float(max(2,uRn))+(l*.95+(h-.5)*.22)*(1.-1./float(max(2,uRn)))); float v=uP[5]*.01; col*=1.-v*(.42*(1.-smoothstep(0.,.65,y))+.3*pow(min(1.,abs(x)/max(.05,prof)),3.)); col+=v*.1*smoothstep(.35,0.,abs(x))*smoothstep(.3,.8,y); o=mix(o,col,m); }
        return vec4(clamp(o,0.,1.),1.); }`,
  },
];
