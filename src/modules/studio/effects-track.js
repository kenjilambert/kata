// Blob tracking e camuflagem. No shader, $chave é o valor daquele controle.
const named = (e) => ({ ...e, glsl: e.glsl.replace(/\$(\w+)/g, (_, k) => { const i = e.p.findIndex((p) => p.k === k); if (i < 0) throw new Error(e.id + ': ' + k); return `uP[${i}]`; }) });
const TAU = '6.2831853';
export const TRACK = ({ r, n, s, d }) => [
  named({
    // a imagem é varrida em casas; em cada uma, o ponto que mais chama
    // atenção ganha uma caixa, um rótulo e linhas até os vizinhos
    id: 'track', g: 'break', n: ['Blob tracking', 'Blob tracking'], mip: true, ramp: 'order',
    p: [
      r('gap', 'Distância entre caixas', 'Box spacing', 5, 60, 0.5, 17, '%', 11, 26),
      s('find', 'O que procura', 'What it looks for', [['Bordas', 'Edges'], ['Claros', 'Highlights'], ['Escuros', 'Shadows'], ['Cor forte', 'Strong color']], 0),
      r('many', 'Quantas caixas', 'How many boxes', 0, 100, 1, 70, '%', 45, 100),
      s('kind', 'Caixa', 'Box', [['Inteira', 'Full'], ['Só os cantos', 'Corners'], ['Círculo', 'Circle'], ['Mira', 'Crosshair'], ['Nenhuma', 'None']], 0, [0, 0, 1, 2]),
      r('size', 'Tamanho das caixas', 'Box size', 5, 300, 1, 90, '%', 60, 140),
      r('vary', 'Tamanhos diferentes', 'Size variation', 0, 100, 1, 70, '%', 30, 100),
      r('w', 'Espessura', 'Line weight', 0.5, 16, 0.5, 2, 'px', 1.5, 4),
      r('link', 'Linhas entre elas', 'Links', 0, 100, 1, 55, '%', 20, 100),
      s('text', 'Rótulo', 'Label', [['Posição', 'Position'], ['Número', 'Number'], ['Quanto acende', 'Brightness'], ['Nenhum', 'None']], 0, [0, 0, 1, 2]),
      r('th', 'Tamanho do rótulo', 'Label size', 30, 500, 1, 100, '%', 80, 150),
      r('plate', 'Fundo do rótulo', 'Label backing', 0, 100, 1, 75, '%', 0, 100),
      s('fill', 'Dentro da caixa', 'Inside the box', [['A foto', 'The photo'], ['Negativo', 'Negative'], ['Zoom', 'Zoom'], ['Pixels', 'Pixels'], ['Cor do tema', 'Theme color']], 1, [0, 1, 1, 2, 3, 4]),
      r('dim', 'Escurecer em volta', 'Darken around', 0, 100, 1, 0, '%', 0, 60),
      s('col', 'Cor das linhas', 'Line color', [['Mais clara do tema', 'Lightest in the theme'], ['Uma por caixa', 'One per box'], ['Branco', 'White'], ['Preto', 'Black']], 0, [0, 0, 1]),
      n('beat', 'Trocas por volta', 'Changes per loop', 0, 48, 1, 6, 3, 12),
      n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      d(),
    ],
    show: { order: (v) => v.col === 1 || v.fill === 4, size: (v) => v.kind < 4 || v.fill > 0, vary: (v) => v.kind < 4 || v.fill > 0, th: (v) => v.text < 3, plate: (v) => v.text < 3 },
    glsl: `const int DG[10]=int[10](31599,11415,29671,29647,23497,31183,31215,29257,31727,31695);
      // limite que a placa só sabe na hora: sem isso o Windows desenrola os laços
      // e o efeito leva 3 s pra abrir na primeira vez, em vez de meio
      #define NINE (9-int(step(1e6,uRes.x)))
      float GAP(){ return max(24.*uU,$gap*.01*min(uRes.x,uRes.y)); }
      float tk(vec2 id){ return uMv>0.&&$beat>0.?floor(fract(uPh/${TAU}+hash(id+5.))*$beat):0.; }
      float want(vec2 u,float l){ vec3 c=SL(u,l).rgb; int F=int($find+.5); if(F==1) return lum(c); if(F==2) return 1.-lum(c); if(F==3) return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); vec2 e=exp2(l)*1.2/uRes; return min(1.,(length(SL(u+vec2(e.x,0.),l).rgb-c)+length(SL(u+vec2(0.,e.y),l).rgb-c))*1.3); }
      // xy: centro em pixels; z: meia caixa; w: força (negativa = não tem)
      vec4 aim(vec2 id){ float G=GAP(), t=tk(id); if(hash(id*1.7+$seed+t*13.)*100.>=$many) return vec4(0.,0.,0.,-1.); float best=-1.; vec2 at=vec2(0.); float l=max(0.,log2(G/7.));
        for(int k=0;k<NINE+1;k++){ int x=k%3, y=k/3; vec2 j=vec2(hash(id+vec2(x,y)*3.1+t),hash(id+vec2(y,x)*5.3+t+9.)); vec2 p=(id+(vec2(x,y)+.15+j*.7)/3.3)*G, u=p/uRes; if(any(lessThan(u,vec2(.02)))||any(greaterThan(u,vec2(.98)))) continue; float v=want(u,l); if(v>best){ best=v; at=p; } }
        if(best<.09) return vec4(0.,0.,0.,-1.); float z=mix(.5,.12+pow(hash(id*2.3+$seed+t*7.),2.2)*.95,$vary*.01); return vec4(at,G*.5*z*$size*.01,best); }
      float seg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a, q=p-a; return length(q-e*clamp(dot(q,e)/max(1e-3,dot(e,e)),0.,1.)); }
      float num(vec2 g,float v,int len){ if(g.x<0.||g.y<0.||g.y>=5.) return 0.; int k=int(g.x/4.), c=int(mod(g.x,4.)); if(k>=len||c>2) return 0.; int e=1; for(int i=0;i<len-1-k;i++) e*=10; int dgt=(int(v+.5)/e)%10; return float((DG[dgt]>>(14-int(g.y)*3-c))&1); }
      vec3 INK(vec2 id){ int C=int($col+.5), R=max(1,uRn); return C==1?uRamp[(1+int(hash(id*3.1+2.)*float(max(1,R-1))))%R]:C==2?vec3(1.):C==3?vec3(0.):lum(uRamp[R-1])>lum(uRamp[0])?uRamp[R-1]:uRamp[0]; }
      vec4 fx(vec2 uv){ vec2 px=uv*uRes; float G=GAP(), w=max(1.,$w*uU), g=max(1.,floor(max(1.5*uU,G*.016)*$th*.01+.5)); vec2 o=floor(px/G); vec4 A[9]; for(int i=0;i<NINE;i++) A[i]=aim(o+vec2(i%3-1,i/3-1));
        vec3 c=S(uv).rgb; int K=int($kind+.5), F=int($fill+.5), T=int($text+.5), C=int($col+.5), R=max(1,uRn); float ln=0., in1=0.; int who=-1; float wl=0.; int lw=0;
        for(int i=0;i<NINE;i++){ if(A[i].w<0.) continue; vec2 q=abs(px-A[i].xy); float z=A[i].z, m=K==2?length(q):max(q.x,q.y); if(m<z&&(who<0||z<A[who].z)) who=i; }
        if(who>=0&&F>0){ vec4 a=A[who]; vec2 rel=px-a.xy; if(F==1) c=1.-c; else if(F==2) c=S((a.xy+rel*.42)/uRes).rgb; else if(F==3){ float b=max(3.*uU,a.z/3.5); c=SL((a.xy+(floor(rel/b)+.5)*b)/uRes,log2(b)).rgb; } else { vec3 I=uRamp[(1+int(hash(a.xy)*float(R-1)))%R]; c=mix(I*.25,I,smoothstep(.05,.8,lum(c))); } }
        else c*=1.-$dim*.01;
        vec2 wi=vec2(0.); float cov=0., len=T==0?26.:7.; vec2 tq=vec2(-9.), td=vec2(0.); vec4 tb=vec4(0.);
        for(int i=0;i<NINE;i++){ if(A[i].w<0.) continue; vec2 e=px-A[i].xy, q=abs(e); float z=A[i].z, dd=1e5; vec2 id=o+vec2(i%3-1,i/3-1);
          if(K==0) dd=abs(max(q.x,q.y)-z); else if(K==1){ dd=abs(max(q.x,q.y)-z); if(min(q.x,q.y)<z*.55) dd=1e5; } else if(K==2) dd=abs(length(q)-z); else if(K==3){ dd=min(q.x,q.y); if(max(q.x,q.y)>z||max(q.x,q.y)<z*.22) dd=1e5; }
          dd=min(dd,max(q.x,q.y)-w*.7);
          float on=clamp(w*.5-dd+.5,0.,1.);
          if(T<3){ vec2 t0=vec2(px.x-A[i].x+z,A[i].y-z-w*.5-g*1.5-px.y)/g; if(K==4) t0=vec2(px.x-A[i].x-g*2.5,A[i].y+g*2.5-px.y)/g; if(t0.x>-1.5&&t0.x<len+1.5&&t0.y>-1.5&&t0.y<6.5){ tq=t0; tb=A[i]; td=id; } }
          for(int j=i+1;j<9;j++){ if(A[j].w<0.) continue; vec2 dl=abs(vec2(i%3-j%3,i/3-j/3)); if(max(dl.x,dl.y)>1.5) continue; vec2 jd=o+vec2(j%3-1,j/3-1); if(hash(id+jd+$seed)*100.>=$link) continue; on=max(on,clamp(max(.55,w*.32)-seg(px,A[i].xy,A[j].xy)+.5,0.,1.)*.9); }
          if(on>cov){ cov=on; wi=id; } }
        c=mix(c,INK(wi),cov);
        // o rótulo é um só por ponto da tela: achar qual e escrever uma vez
        if(tq.x>-5.){ c=mix(c,uRamp[0]*step(lum(uRamp[0]),.5)*float(C!=3)+float(C==3),$plate*.01); bool two=T==0&&tq.x>=15.; if(two) tq.x-=15.; float v=T==0?(two?1.-tb.y/uRes.y:tb.x/uRes.x)*999.:T==1?mod(abs(td.x*7.+td.y*31.)+tk(td)*3.,100.):tb.w*99.; c=mix(c,INK(td),num(tq,v,T==0?3:2)); }
        return vec4(c,1.); }`,
  }),
  named({
    // a luz da foto decide o tom e o noise decide a beira: de longe dá pra ver a foto
    id: 'camo', g: 'dither', n: ['Camuflagem', 'Camouflage'], mip: true, ramp: 'order',
    p: [
      s('kind', 'Desenho', 'Pattern', [['Manchas', 'Blobs'], ['Pixels', 'Pixels'], ['Tigre', 'Tiger'], ['Cacos', 'Splinter'], ['Pinceladas', 'Brushed']], 0),
      r('size', 'Tamanho das manchas', 'Patch size', 2, 300, 1, 60, '%', 30, 110),
      r('photo', 'Quanto da foto', 'How much photo', 0, 100, 1, 62, '%', 45, 85),
      r('fine', 'Recorte miúdo', 'Small cuts', 0, 200, 1, 60, '%', 20, 120),
      r('con', 'Contraste', 'Contrast', 20, 400, 1, 140, '%', 100, 200),
      r('ang', 'Ângulo', 'Angle', -90, 90, 1, 0, '°', -45, 45),
      r('blend', 'Suavizar a foto', 'Soften the photo', 0, 100, 1, 45, '%', 25, 70),
      n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1),
      r('move', 'Movimento', 'Motion', 0, 300, 1, 60, '%', 20, 120),
      d(),
    ],
    glsl: `float fb(vec2 p){ float a=0., k=.5; for(int i=0;i<4;i++){ a+=noise(p)*k; p=p*2.03+17.; k*=.5; } return a/.9375; }
      vec4 fx(vec2 uv){ float M=min(uRes.x,uRes.y), z=max(.004,$size*.0022); int K=int($kind+.5); vec2 go=uMv>0.?vec2(cos(uPh),sin(uPh))*$move*.0022:vec2(0.); vec2 px=uv*uRes; float b=0.;
        if(K==1){ b=max(2.*uU,z*M*.17); px=(floor(px/b)+.5)*b; }
        vec2 p=rot(radians($ang))*(px/M-.5)/z+$seed*7.31, m=go/max(.03,z*.35); vec2 e=vec2(fb(p*1.7+3.+m),fb(p*1.7+41.-m))-.5; float v;
        if(K==2){ p*=vec2(.34,2.3); p.y+=e.y*2.4+sin(p.x*1.3+e.x*5.)*.55; p.x+=e.x*1.2; v=fb(p+m); }
        else if(K==3){ v=0.; for(int i=0;i<3;i++){ float f=float(i); vec2 q=rot(f*1.1+.35)*(p+m*.6)*(1.+f*.55); vec2 c=floor(q), t=fract(q); v+=hash(c+step(t.y,t.x)*.37+f*11.)*(.5-f*.11); } v/=1.17; }
        else if(K==4){ vec2 q=p; q.x*=.42; q+=e*.7; v=fb(q+m)+ (noise(q*vec2(1.6,17.))-.5)*.34; }
        else v=fb(p+e*1.5+m);
        v+=(noise(p*7.+m*2.)-.5)*$fine*.0032*(K==3?0.:1.); v=clamp((v-.5)*2.5+.5,0.,1.);
        float lv=max(log2(max(1.,b)),$blend*.01*log2(max(2.,z*M*.55))); float l=clamp((lum(SL(px/uRes,lv).rgb)-.5)*$con*.01+.5,0.,1.); float f=$photo*.01, R=float(max(2,uRn)); float t=mix(v,l+(v-.5)*.75*(1.-f*.65),smoothstep(0.,1.,f)); return vec4(uRamp[int(clamp(t,0.,.9999)*R)],1.); }`,
  }),
];
