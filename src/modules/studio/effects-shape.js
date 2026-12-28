// Efeitos que refazem a foto com geometria: quadros que se dividem onde há
// detalhe, vitral, triângulos, xadrez que incha com a luz e metal líquido. As
// cores vêm do tema ou da foto; o movimento fecha o loop (uPh dá uma volta).
const TONE = `vec3 toneR(float t){ return uRamp[int(clamp(t,0.,.999)*float(max(1,uRn)))]; }
`;
const COLORS = ['Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo']]];

export const SHAPE = ({ r, n, s, d }) => [
  {
    id: 'quads', g: 'kata', n: ['Quadros que se dividem', 'Splitting squares'], icons: true, mip: true, ramp: 'order',
    p: [n('n', 'Quadros grandes', 'Big squares', 1, 24, 1, 4, 2, 7), n('lv', 'Subdivisões', 'Subdivisions', 0, 6, 1, 4, 3, 5), r('thr', 'Quanto detalhe divide', 'Detail needed to split', 1, 100, 1, 14, '%', 8, 26),
      s('kind', 'Dentro de cada um', 'Inside each one', [['Formas do Kata', 'Kata shapes'], ['Quadrado', 'Square'], ['Bola', 'Dot'], ['Cor cheia', 'Solid color']], 0), r('gap', 'Espaço', 'Gap', 0, 80, 1, 6, '%', 0, 16), s('col', ...COLORS, 0), d()],
    glsl: `${TONE} vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), z=uP[0]; vec2 q=Q(uv)+.5; float th=uP[2]*.006*(1.+uMv*.55*sin(uPh)); vec3 c=vec3(0.);
        for(int i=0;i<7;i++){ vec2 id=floor(q*z); float l=max(0.,log2(M/z)-1.); vec2 o=(id+.5)/z-.5; c=SL(iQ(o),l).rgb; if(i>=int(uP[1])) break; float e=.27/z, k=max(0.,l-1.);
          float v=max(max(distance(c,SL(iQ(o+vec2(e,e)),k).rgb),distance(c,SL(iQ(o+vec2(-e,e)),k).rgb)),max(distance(c,SL(iQ(o+vec2(e,-e)),k).rgb),distance(c,SL(iQ(o-e),k).rgb))); if(v<th+hash(id+z)*th*.5) break; z*=2.; }
        vec2 id=floor(q*z), f=q*z-id; float h=hash(id*1.31+z+uP[6]), h2=hash(id*2.17+z*3.+uP[6]), aa=z/M*1.2; int K=int(uP[3]); vec2 g=(f-.5)/max(.05,1.-uP[4]*.01), b=abs(g);
        float in1=smoothstep(.5+aa,.5-aa,max(b.x,b.y)); float l=lum(c); bool own=int(uP[5])==1; vec3 pa=own?mix(uBg,c,.5):toneR(l*.85+(h-.5)*.3-.12), ink=own?min(vec3(1.),c*1.15+.04):toneR(l*.85+(h2-.5)*.3+.22);
        if(K==3) return vec4(mix(uBg,own?c:toneR(l*.96+(h-.5)*.12),in1),1.); float m; if(K==1) m=smoothstep(.29+aa,.29-aa,max(b.x,b.y)); else if(K==2) m=smoothstep(.42+aa,.42-aa,length(g));
        else { int L=int(h*float(max(1,uIn))); m=smoothstep(uCov[L]+.05,uCov[L]-.05,icon(rot(floor(h2*4.)*1.5707963)*g+.5,L)); }
        return vec4(mix(uBg,mix(pa,ink,m),in1),1.); }`,
  },
  {
    id: 'vitral', g: 'kata', n: ['Vitral', 'Stained glass'], mip: true, ramp: 'order',
    p: [n('n', 'Pedaços', 'Pieces', 2, 90, 1, 16, 9, 30), r('jit', 'Irregularidade', 'Irregularity', 0, 100, 1, 85, '%', 55, 100), r('lead', 'Chumbo', 'Lead lines', 0, 100, 1, 18, '%', 8, 34), r('con', 'Contraste', 'Contrast', 20, 400, 5, 130, '%', 100, 190),
      r('lit', 'Luz atravessando', 'Light through', 0, 200, 1, 70, '%', 30, 120), s('col', ...COLORS, 0), d()],
    glsl: `${TONE} vec2 pt(vec2 i){ vec2 h=vec2(hash(i+uP[6]),hash(i*1.7+uP[6]+5.)); float a=TURN*(uPh+h.x*6.2831853); return .5+(h-.5)*uP[1]*.0092+uMv*.13*vec2(cos(a),sin(a)); }
      vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), z=uP[0]; vec2 q=Q(uv)*z, i0=floor(q), f=q-i0, best=vec2(0.), bo=vec2(0.); float dm=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), v=o+pt(i0+o)-f; float e=dot(v,v); if(e<dm){ dm=e; best=v; bo=o; } }
        float ed=9.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 o=bo+vec2(x,y), v=o+pt(i0+o)-f; if(dot(v-best,v-best)>1e-5) ed=min(ed,dot(.5*(best+v),normalize(v-best))); }
        vec2 id=i0+bo; vec3 c=SL(iQ((q+best)/z),max(0.,log2(M/z)-1.)).rgb; float l=clamp((lum(c)-.5)*uP[3]*.01+.5,0.,1.), h=hash(id*1.3+uP[6]+2.); vec3 g=int(uP[5])==1?clamp((c-.5)*uP[3]*.01+.5,0.,1.):toneR(mix(1./float(max(2,uRn)),1.,clamp(l*1.02+(h-.5)*.3,0.,1.))+.01);
        float w=uP[2]*.0032, aa=z/M*1.3, glow=(1.-smoothstep(0.,.62,sqrt(dm)))*.55+noise(q*3.+h*40.)*.25-.32; g*=1.+glow*uP[4]*.008; return vec4(mix(uBg*.7,clamp(g,0.,1.),smoothstep(w-aa,w+aa,ed)*step(.0001,uP[2])+step(uP[2],.0001)),1.); }`,
  },
  {
    id: 'facets', g: 'break', n: ['Triângulos', 'Triangles'], mip: true, ramp: 'order',
    p: [n('n', 'Triângulos', 'Triangles', 2, 90, 1, 14, 8, 26), r('jit', 'Irregularidade', 'Irregularity', 0, 100, 1, 70, '%', 35, 100), r('fold', 'Dobra', 'Fold', 0, 200, 1, 80, '%', 35, 140), r('line', 'Linha', 'Line', 0, 100, 1, 0, '%', 0, 20), s('col', ...COLORS, 1), d()],
    glsl: `${TONE} vec3 vt(vec2 i){ vec3 h=vec3(hash(i+uP[5]),hash(i*1.7+uP[5]+5.),hash(i*2.3+uP[5]+9.)); float a=uPh+h.z*6.2831853; return vec3(i+(h.xy-.5)*uP[1]*.0082+uMv*.12*vec2(cos(a),sin(a)),h.z+uMv*.3*sin(a)); }
      float side(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return (d.x*(p.y-a.y)-d.y*(p.x-a.x))/max(1e-4,length(d)); }
      vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), z=uP[0]; vec2 q=Q(uv)*z, i0=floor(q); vec3 A=vec3(i0,0.),B=vec3(i0+vec2(1.,0.),0.),C=vec3(i0+1.,0.); float ed=-9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 i=i0+vec2(x,y); vec3 a=vt(i),b=vt(i+vec2(1.,0.)),c=vt(i+1.),e=vt(i+vec2(0.,1.)); bool sw=hash(i+uP[5]+21.)<.5; vec3 t[6]; if(sw){ t[0]=a;t[1]=b;t[2]=c;t[3]=a;t[4]=c;t[5]=e; } else { t[0]=a;t[1]=b;t[2]=e;t[3]=b;t[4]=c;t[5]=e; }
          for(int k=0;k<2;k++){ vec3 u=t[k*3],v=t[k*3+1],w=t[k*3+2]; float m=min(side(q,u.xy,v.xy),min(side(q,v.xy,w.xy),side(q,w.xy,u.xy))); if(m>ed){ ed=m; A=u; B=v; C=w; } } }
        vec2 g=(A.xy+B.xy+C.xy)/3.; vec3 c=SL(iQ(g/z),max(0.,log2(M/z)-1.3)).rgb; vec3 nn=normalize(cross(vec3(B.xy-A.xy,(B.z-A.z)*.9),vec3(C.xy-A.xy,(C.z-A.z)*.9))); float sh=dot(nn,normalize(vec3(-.5,.7,.9)))-.72;
        if(int(uP[4])==0) c=toneR(lum(c)*.92+sh*uP[2]*.006+.04); c=clamp(c*(1.+sh*uP[2]*.011),0.,1.); float w=uP[3]*.0018, aa=z/M; return vec4(uP[3]>0.?mix(uBg,c,smoothstep(w-aa,w+aa,ed)):c,1.); }`,
  },
  {
    id: 'swell', g: 'bend', n: ['Xadrez que incha', 'Swelling checkerboard'], mip: true, ramp: 'order',
    p: [n('n', 'Quadrados', 'Squares', 4, 160, 1, 30, 18, 50), r('amt', 'Inchaço', 'Swell', -400, 400, 1, 95, '%', 55, 170), r('soft', 'Suavidade do volume', 'Volume softness', 0, 100, 1, 60, '%', 48, 80), s('kind', 'Desenho', 'Drawing', [['Xadrez', 'Checks'], ['Bolas', 'Dots'], ['Losangos', 'Diamonds'], ['Linhas', 'Lines']], 0),
      r('shade', 'Volume', 'Shading', 0, 200, 1, 60, '%', 20, 110), s('col', 'Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo'], ['Duas do tema', 'Two theme colors']], 0)],
    glsl: `${TONE} float ht(vec2 u,float l){ return lum(SL(clamp(u,.002,.998),l).rgb)*.6+lum(SL(clamp(u,.002,.998),l+1.2).rgb)*.4; }
      vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), z=uP[0], l=1.5+uP[2]*.055+log2(M/1000.); vec2 e=vec2(exp2(l)*1.1)/uRes; float H=ht(uv,l); vec2 g=vec2(ht(uv+vec2(e.x,0.),l)-ht(uv-vec2(e.x,0.),l),ht(uv+vec2(0.,e.y),l)-ht(uv-vec2(0.,e.y),l))/(2.*exp2(l)*1.1/M);
        float A=uP[1]*.0011*(1.+uMv*.45*sin(uPh)); vec2 dq=g*A; dq/=1.+length(dq)*3.; vec2 q=(Q(uv)*(1.-(H-.5)*uP[1]*.0011)+dq)*z; int K=int(uP[3]); vec2 w=fwidth(q)*.75+1e-4; vec2 id=floor(q), f=q-id-.5; float par=mod(id.x+id.y,2.), m;
        if(K==0){ vec2 b=(.5-abs(f))/w; float c=clamp(min(b.x,b.y),0.,.5)+.5; m=par>.5?c:1.-c; m=mix(m,.5,clamp(max(w.x,w.y)*1.3-.6,0.,1.)); } else { float a=max(w.x,w.y); if(K==1) m=smoothstep(.38+a,.38-a,length(f)); else if(K==2) m=smoothstep(.46+a,.46-a,abs(f.x)+abs(f.y)); else m=smoothstep(.25+w.y,.25-w.y,abs(f.y)); m=mix(m,.45,clamp(a*1.3-.6,0.,1.)); }
        vec3 ph=S(uv).rgb; int C=int(uP[5]); vec3 hi=C==1?min(vec3(1.),ph*1.2+.06):C==2?toneR(.99):toneR(.42+H*.56), lo=C==1?ph*.18:C==2?uBg:mix(uBg,toneR(H*.4),step(.45,H)); vec3 nn=normalize(vec3(-g*.35,1.)); float sh=dot(nn,normalize(vec3(-.45,.6,.8)))-.75; return vec4(clamp(mix(lo,hi,m)*(1.+sh*uP[4]*.012),0.,1.),1.); }`,
  },
  {
    id: 'chrome', g: 'light', n: ['Metal líquido', 'Liquid metal'], mip: true, ramp: 'order',
    p: [r('soft', 'Derretido', 'Melted', 0, 100, 1, 60, '%', 45, 80), r('amt', 'Relevo', 'Relief', 0, 400, 1, 120, '%', 70, 220), r('band', 'Reflexos', 'Reflections', 10, 600, 5, 160, '%', 90, 280), r('sharp', 'Dureza', 'Hardness', 0, 100, 1, 55, '%', 30, 85), s('col', 'Metal', 'Metal', [['Prata', 'Silver'], ['Do tema', 'Theme'], ['Da foto', 'Photo']], 0), r('keep', 'Mostrar a foto', 'Show the photo', 0, 100, 1, 0, '%', 0, 35)],
    glsl: `float ht(vec2 u,float l){ return lum(SL(clamp(u,.002,.998),l).rgb)*.55+lum(SL(clamp(u,.002,.998),l+1.).rgb)*.45; }
      vec3 smR(float t){ float N=float(max(1,uRn)), x=clamp(t,0.,1.)*(N-1.); int i=int(floor(x)); return mix(uRamp[i],uRamp[min(i+1,int(N)-1)],smoothstep(0.,1.,x-float(i))); }
      vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), l=1.+uP[0]*.062+log2(M/1000.), k=exp2(l); vec2 e=vec2(k)/uRes, px=vec2(k/M); float H=ht(uv,l); vec2 g=vec2(ht(uv+vec2(e.x,0.),l)-ht(uv-vec2(e.x,0.),l),ht(uv+vec2(0.,e.y),l)-ht(uv-vec2(0.,e.y),l))/(2.*px.x);
        vec2 w=vec2(noise(uv*uRes/M*3.+4.),noise(uv*uRes/M*3.+19.))-.5; vec3 N=normalize(vec3(-g*uP[1]*.0032-w*.35,1.)), R=reflect(vec3(0.,0.,-1.),N); float v=(R.y*.8+R.x*.45+H*.55+uv.y*.35)*uP[2]*.01; float t=.5+.5*sin(v*6.2831853+TURN*uPh), h=mix(1.,7.,uP[3]*.01);
        t=mix(t,clamp((t-.5)*h+.5,0.,1.),.75); float t2=.5+.5*sin(v*12.5663706+1.7+TURN*uPh*2.); t=clamp(t*.82+t2*.18,0.,1.); vec3 ph=S(uv).rgb; int C=int(uP[4]); vec3 c=C==0?mix(vec3(.035,.04,.055),vec3(.97,.97,.95),t)*mix(vec3(1.),vec3(.86,.93,1.04),1.-t):C==1?smR(t):ph/max(.3,max(ph.r,max(ph.g,ph.b)))*mix(.06,1.,t)+pow(t,8.)*.5;
        float sp=pow(max(0.,dot(N,normalize(vec3(-.35,.55,1.)))),mix(20.,160.,uP[3]*.01)); c+=sp*.55*(1.-c); return vec4(mix(clamp(c,0.,1.),ph,uP[5]*.01),1.); }`,
  },
];
