// Fita VHS. Não é filtro por cima: a foto vira sinal. A luz e a cor são
// gravadas separadas; a luz perde o fino e ganha halo, a cor sai borrada,
// atrasada e desce. Cada linha treme sozinha, o cabeçote troca no rodapé, o
// tracking corre a imagem e a fita gasta solta riscos brancos.
const GLYPHS = `const int HI[11]=int[11](708142,135556,198190,198190,600258,64031,999950,133183,476718,509486,4224); const int LO[11]=int[11](14905,14468,32264,14881,2143,14881,14897,8456,14897,14369,132);`;
export const TAPE = ({ r, n, s, d }) => [
  {
    id: 'vhs', g: 'break', n: ['Fita VHS', 'VHS tape'], mip: true,
    p: [
      r('wear', 'Fita gasta', 'Worn tape', 0, 200, 1, 65, '%', 35, 120),
      r('bleed', 'Cor que escorre', 'Color bleed', 0, 300, 1, 100, '%', 60, 180),
      r('sharp', 'Halo nas beiradas', 'Edge halo', 0, 300, 1, 100, '%', 50, 170),
      r('jit', 'Linhas tremendo', 'Line jitter', 0, 300, 1, 70, '%', 30, 150),
      r('track', 'Tracking', 'Tracking', 0, 200, 1, 55, '%', 0, 120),
      r('drop', 'Riscos brancos', 'White dropouts', 0, 300, 1, 70, '%', 20, 160),
      r('foot', 'Rodapé rasgado', 'Torn bottom', 0, 300, 1, 100, '%', 60, 150),
      r('fade', 'Cor desbotada', 'Faded color', 0, 100, 1, 30, '%', 5, 60),
      r('lines', 'Linhas da fita', 'Tape lines', 80, 600, 5, 270, '', 220, 380),
      s('osd', 'Marca na tela', 'On-screen mark', [['Nada', 'None'], ['Tocando', 'Playing'], ['Gravando', 'Recording']], 0, [0, 0, 1, 2]),
      d(),
    ],
    glsl: `uniform float uSec; ${GLYPHS}
      vec3 toY(vec3 c){ return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312))); }
      vec3 toC(vec3 y){ return vec3(y.x+.956*y.y+.621*y.z,y.x-.272*y.y-.647*y.z,y.x-1.106*y.y+1.703*y.z); }
      // quanto a linha y sai do lugar (em alturas de linha) e quanto o sinal estragou ali
      float slip(float y,float N,float tk,out float bad){ float v=y/N, sd=uP[10]*3.1, j=uP[3]*.01, k=hash(vec2(y,tk+sd));
        float s=((noise(vec2(y*.04,tk*.71+sd))-.5)*1.5+(noise(vec2(y*.45,tk*5.3+sd))-.5)*.55+(k-.5)*.22)*j;
        s+=exp(-v*30.)*(2.5+5.*noise(vec2(tk*.23,sd)))*j; bad=0.;
        float c=fract(.66+hash(vec2(sd,4.))*.25-TURN*uPh/6.2831853), dd=abs(fract(v-c+.5)-.5), b=smoothstep(.055,.0,dd)*min(1.4,uP[4]*.012), edge=smoothstep(.012,.0,abs(dd-.045))*uP[4]*.004;
        s+=b*((noise(vec2(y*.22,tk*1.9))-.42)*34.+(k-.5)*9.)+edge*(k-.5)*6.; bad=b*.8+edge*.4;
        float e=N-y, H=max(.001,uP[6]*.01*N*.034); if(e<H){ float q=1.-e/H; s+=(7.+q*q*52.)*min(1.5,uP[6]*.01)+(k-.5)*(3.+13.*q); bad=max(bad,.35+.6*q); }
        return s; }
      vec4 fx(vec2 uv){ float N=uP[8], h=uRes.y/N, sd=uP[10]*3.1, wear=uP[0]*.01, tk=floor(TURN*uPh/6.2831853*floor(uSec*15.+.5)+.001);
        vec2 px=vec2(uv.x,1.-uv.y)*uRes; px.y+=h*(hash(vec2(tk,2.+sd))-.5)*.5*min(1.,uP[3]*.01); float yf=px.y/h, y=floor(yf), bad; float sl=slip(y,N,tk,bad); float x=px.x-sl*h; float cy=mix(y+.5,yf,.45)*h;
        // luz: passa-baixa curto, e o realce do aparelho estoura do lado direito da beirada
        float a=0.,wa=0.,b=0.,wb=0.,ll=max(0.,log2(h*.55)); for(int i=-7;i<=5;i++){ float o=float(i)*.42; float l=lum(SL(clamp(vec2(x+o*h,uRes.y-cy)/uRes,.001,.999),ll).rgb); float g=exp(-o*o/.55), w=exp(-(o+.75)*(o+.75)/2.3); a+=l*g; wa+=g; b+=l*w; wb+=w; } a/=wa; b/=wb; float ed=a-b; float Y=a+ed*uP[2]*.0085;
        // cor: pouca banda, atrasada pra direita e um pouco pra baixo
        float B=uP[1]*.01, cj=(hash(vec2(y,tk*1.7+sd))-.5)*1.3*min(1.5,uP[3]*.01+bad*6.); vec2 q=vec2(0.); float wq=0., sp=.25+1.15*B, lc=max(0.,log2(h*(.6+sp*.8))); for(int i=-6;i<=6;i++){ float o=float(i)*sp-(1.9*B+cj); float w=exp(-float(i*i)*.075); q+=toY(SL(clamp(vec2(x+o*h,uRes.y-cy+1.4*B*h)/uRes,.001,.999),lc).rgb).yz*w; wq+=w; } q/=wq;
        // o fino da luz vaza pra cor: arco-íris miúdo nas beiradas
        float cp=x/h*2.05+y*3.14159+tk*2.1; q+=vec2(sin(cp),cos(cp))*min(.16,abs(ed))*.55;
        // chiado: na luz é risquinho deitado, na cor é mancha comprida
        float r1=hash(vec2(y,tk+sd))*911., r2=hash(vec2(y+.5,tk+sd))*577.; float gr=(noise(vec2(x/(h*.85)+r1,y))-.5)*.62+(noise(vec2(x/(h*3.6)+r2,y))-.5)*.5; Y+=gr*wear*(.2-.09*Y);
        float yb=floor(y*.5); q+=vec2(noise(vec2(x/(h*13.)+hash(vec2(yb,tk))*301.,yb))-.5,noise(vec2(x/(h*17.)+hash(vec2(yb,tk+3.))*407.,yb+90.))-.5)*wear*.17;
        q*=1.+.12*(noise(vec2(y*.09,tk*.9))-.5)*wear;
        // onde o sinal estragou: some a cor e entram traços
        float st=noise(vec2(x/(h*5.5)+r2,y*3.)), st2=noise(vec2(x/(h*1.1)+r1,y*5.)); Y=mix(Y,Y*.75+.1+(st2-.5)*.6,min(1.,bad)*.75); Y+=min(1.,bad)*smoothstep(.72,.8,st)*(.45+.4*st2); q*=1.-min(1.,bad)*.8;
        // riscos: a cabeça perde a fita, começa de uma vez e some em cauda
        for(int i=0;i<2;i++){ float f=float(i); float yy=i==0?y:floor(y*.5); float p=hash(vec2(yy+f*51.,tk*1.3+sd+f)); if(p<uP[5]*.00011*(1.+wear)*(1.+bad*14.)){ float x0=hash(vec2(yy,tk+7.+f))*uRes.x, ln=h*(5.+42.*pow(hash(vec2(yy,tk+11.+f)),2.)), t=(x-x0)/ln; if(t>0.&&t<1.){ float v=pow(1.-t,1.4)*(.65+.35*step(.35,st2)); Y=mix(Y,p*9e3-floor(p*9e3)<.82?1.05:.02,v); q*=1.-v; } } }
        // tom: preto levantado, branco macio, vermelho que segura
        float F=uP[7]*.01; Y=.045+F*.07+Y*(.9-F*.14); Y=Y>.82?.82+(1.-exp(-(Y-.82)*4.))*.16:Y; q*=1.14-F*.62; q+=vec2(.012,.016)*F; q.x+=max(0.,q.x)*.12;
        vec3 c=toC(vec3(Y,q)); if(x<0.||x>uRes.x) c=vec3(.03+max(0.,gr)*.25*(.3+bad));
        c*=1.-.085*(.5-.5*cos(yf*6.2831853));
        int O=int(uP[9]); if(O>0){ float g=max(uRes.x*.0065,h*.7); vec2 m=vec2(px.x-min(uRes.x,uRes.y)*.075-(hash(vec2(tk,8.))-.5)*h*.3,px.y-min(uRes.x,uRes.y)*.075)/g; float on=0., sh=0.; for(int k=0;k<2;k++){ vec2 z=floor(m-(k==0?vec2(0.):vec2(1.))); float v=0.;
            if(z.y>=0.&&z.y<7.){ if(z.x>=0.&&z.x<7.) v=O==1?step(z.x,6.-abs(z.y-3.)*2.):step(length(z-3.),3.3)*step(.5,fract(tk/16.+.25)+.0+step(uMv,0.)); float gx=z.x-10.; if(gx>=0.&&gx<42.){ int gi=int(gx/6.), cx=int(mod(gx,6.)); int sc=int(floor(fract(uPh/6.2831853+1e-4)*uSec)); int dg=gi==0?0:gi==1||gi==4?10:gi==2?(sc/600)%6:gi==3?(sc/60)%10:gi==5?(sc%60)/10:sc%10; if(cx<5){ int ry=int(z.y); int bits=ry<4?HI[dg]>>(5*ry):LO[dg]>>(5*(ry-4)); v=float((bits>>(4-cx))&1); } } }
            if(k==0) on=v; else sh=v; }
          bool dot=O==2&&m.x<8.; c=mix(c,vec3(.03),sh*.75); c=mix(c,dot?vec3(.92,.16,.12):vec3(.93,.95,.9)+(gr*.12),on*.95); }
        return vec4(clamp(c,0.,1.),1.); }`,
  },
];
