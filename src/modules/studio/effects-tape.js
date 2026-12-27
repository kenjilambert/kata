// Fita VHS. Não é filtro por cima: a foto vira sinal. A luz e a cor são
// gravadas separadas; a luz perde o fino e ganha halo, a cor sai borrada,
// atrasada e desce. Cada linha treme sozinha, o cabeçote troca no rodapé, o
// tracking corre a imagem e a fita gasta solta riscos brancos.
// Cada defeito tem o próprio controle; "Fita gasta" e "Cópia da cópia" pesam
// em vários de uma vez. No shader, $chave é o valor daquele controle.
const GLYPHS = `const int HI[11]=int[11](708142,135556,198190,198190,600258,64031,999950,133183,476718,509486,4224); const int LO[11]=int[11](14905,14468,32264,14881,2143,14881,14897,8456,14897,14369,132);`;
const named = (e) => ({ ...e, glsl: e.glsl.replace(/\$(\w+)/g, (_, k) => { const i = e.p.findIndex((p) => p.k === k); if (i < 0) throw new Error('vhs: ' + k); return `uP[${i}]`; }) });
export const TAPE = ({ r, n, s, d }) => [
  named({
    id: 'vhs', g: 'break', n: ['Fita VHS', 'VHS tape'], mip: true,
    // a ordem daqui não muda nunca: as receitas guardam o lugar de cada um
    p: [
      r('wear', 'Fita gasta', 'Worn tape', 0, 300, 1, 65, '%', 35, 120),
      r('bleed', 'Largura do borrão', 'Smear width', 0, 400, 1, 100, '%', 60, 180),
      r('sharp', 'Halo nas beiradas', 'Edge halo', 0, 500, 1, 100, '%', 50, 170),
      r('jit', 'Linhas tremendo', 'Line jitter', 0, 500, 1, 70, '%', 30, 150),
      r('track', 'Força da faixa', 'Band strength', 0, 300, 1, 55, '%', 0, 120),
      r('drop', 'Quantos riscos', 'How many streaks', 0, 1000, 1, 70, '%', 20, 160),
      r('foot', 'Força do rasgo', 'Tear strength', 0, 300, 1, 100, '%', 60, 150),
      r('fade', 'Cor desbotada', 'Faded color', 0, 100, 1, 30, '%', 5, 60),
      r('lines', 'Linhas da imagem', 'Picture lines', 60, 800, 5, 270, '', 220, 380),
      s('osd', 'Marca do aparelho', 'Machine display', [['Nada', 'None'], ['Tocando', 'Playing'], ['Gravando', 'Recording']], 0, [0, 0, 1, 2]),
      d(),
      s('speed', 'Velocidade da fita', 'Tape speed', [['SP', 'SP'], ['LP', 'LP'], ['EP', 'EP']], 1, [0, 1, 1, 2]),
      n('gen', 'Cópia da cópia', 'Copy of a copy', 1, 8, 1, 1, 1, 3),
      n('rate', 'Trocas por segundo', 'Changes per second', 1, 60, 1, 15, 12, 24),
      s('play', 'O aparelho está', 'The deck is', [['Tocando', 'Playing'], ['Pausado', 'Paused'], ['Avançando', 'Fast forward'], ['Voltando', 'Rewinding']], 0, [0]),
      r('soft', 'Desfoque', 'Softness', 0, 500, 1, 100, '%', 70, 140),
      r('halow', 'Largura do halo', 'Halo width', 20, 400, 1, 100, '%', 70, 150),
      r('ring', 'Ecos na beirada', 'Edge ringing', 0, 400, 1, 0, '%', 0, 60),
      r('ghost', 'Fantasma da antena', 'Antenna ghost', 0, 100, 1, 0, '%', 0, 0),
      r('ghostx', 'Distância do fantasma', 'Ghost distance', -50, 50, 0.5, 6, '%', 3, 10),
      r('tail', 'Rastro dos claros', 'Highlight trail', 0, 300, 1, 0, '%', 0, 0),
      r('black', 'Preto levantado', 'Lifted blacks', 0, 400, 1, 100, '%', 60, 160),
      r('white', 'Branco estourado', 'Blown whites', 0, 400, 1, 100, '%', 80, 160),
      r('con', 'Contraste da fita', 'Tape contrast', 0, 300, 1, 100, '%', 85, 120),
      r('late', 'Cor atrasada', 'Color delay', -500, 500, 1, 100, '%', 40, 180),
      r('down', 'Cor escorrida', 'Color sinking', -500, 500, 1, 100, '%', 40, 180),
      r('sat', 'Força da cor', 'Color strength', 0, 400, 1, 100, '%', 80, 140),
      r('hue', 'Matiz torto', 'Hue error', -180, 180, 1, 0, '°', -12, 12),
      r('warm', 'Fria ou quente', 'Cool or warm', -100, 100, 1, 0, '%', -20, 25),
      r('phase', 'Matiz por linha', 'Hue per line', 0, 300, 1, 0, '%', 0, 30),
      r('loss', 'Linhas sem cor', 'Colorless lines', 0, 100, 1, 0, '%', 0, 6),
      r('rain', 'Arco-íris no fino', 'Rainbow on detail', 0, 500, 1, 100, '%', 50, 180),
      r('crawl', 'Pontinhos andando', 'Dot crawl', 0, 400, 1, 0, '%', 0, 60),
      r('grain', 'Chiado da luz', 'Brightness noise', 0, 500, 1, 100, '%', 60, 160),
      r('grainw', 'Comprimento do chiado', 'Noise length', 10, 800, 1, 100, '%', 70, 180),
      r('stain', 'Manchas de cor', 'Color blotches', 0, 500, 1, 100, '%', 60, 180),
      r('stainw', 'Tamanho das manchas', 'Blotch size', 10, 500, 1, 100, '%', 60, 180),
      r('snow', 'Neve', 'Snow', 0, 100, 0.2, 0, '%', 0, 3),
      r('wave', 'Ondulação', 'Waviness', 0, 1000, 1, 100, '%', 50, 200),
      r('wavew', 'Tamanho da onda', 'Wave size', 10, 600, 1, 100, '%', 60, 180),
      r('top', 'Topo entortado', 'Bent top', -1000, 1000, 1, 100, '%', 40, 220),
      r('bob', 'Quadro pulando', 'Frame bounce', 0, 2000, 1, 100, '%', 50, 200),
      r('comb', 'Entrelaçado', 'Interlacing', 0, 300, 1, 0, '%', 0, 20),
      r('fall', 'Imagem caída', 'Fallen picture', 0, 100, 0.5, 0, '%', 0, 0),
      n('roll', 'Imagem rolando', 'Rolling picture', 0, 12, 1, 0, 0, 0),
      r('bandy', 'Altura da faixa', 'Band position', 0, 100, 0.5, 78, '%', 10, 92),
      r('bandh', 'Grossura da faixa', 'Band thickness', 10, 800, 1, 100, '%', 60, 180),
      n('bandn', 'Quantas faixas', 'How many bands', 1, 8, 1, 1, 1, 2),
      n('bandv', 'Voltas da faixa', 'Band laps', -8, 8, 1, 1, 1, 2),
      r('bandw', 'Puxão da faixa', 'Band pull', 0, 500, 1, 100, '%', 50, 180),
      r('bands', 'Chuvisco na faixa', 'Band static', 0, 300, 1, 100, '%', 60, 160),
      r('dropw', 'Comprimento do risco', 'Streak length', 5, 800, 1, 100, '%', 50, 180),
      n('droph', 'Grossura do risco', 'Streak thickness', 1, 12, 1, 2, 1, 3),
      r('dropd', 'Riscos pretos', 'Black streaks', 0, 100, 1, 18, '%', 5, 35),
      r('footh', 'Altura do rasgo', 'Tear height', 10, 1500, 1, 100, '%', 70, 160),
      r('footx', 'Lado do rasgo', 'Tear direction', -300, 300, 1, 100, '%', 60, 160),
      r('foots', 'Chuvisco no rasgo', 'Tear static', 0, 300, 1, 100, '%', 60, 160),
      r('scan', 'Linhas escuras', 'Dark lines', 0, 800, 1, 100, '%', 60, 220),
      r('edge', 'Borda preta', 'Black border', 0, 100, 1, 0, '%', 0, 0),
      s('osdat', 'Canto da marca', 'Display corner', [['Em cima, à esquerda', 'Top left'], ['Em cima, à direita', 'Top right'], ['Embaixo, à esquerda', 'Bottom left'], ['Embaixo, à direita', 'Bottom right']], 0, [0, 0, 1, 2, 3]),
      r('osdh', 'Tamanho da marca', 'Display size', 30, 400, 1, 100, '%', 90, 130),
    ],
    // como os controles se juntam no painel
    parts: [
      ['Fita', 'Tape', ['wear', 'gen', 'speed', 'play', 'lines', 'rate', 'seed']],
      ['Luz', 'Brightness', ['soft', 'sharp', 'halow', 'ring', 'tail', 'ghost', 'ghostx', 'black', 'white', 'con']],
      ['Cor', 'Color', ['bleed', 'late', 'down', 'sat', 'fade', 'hue', 'warm', 'phase', 'loss', 'rain', 'crawl']],
      ['Chiado', 'Noise', ['grain', 'grainw', 'stain', 'stainw', 'snow']],
      ['Tremor', 'Shake', ['jit', 'wave', 'wavew', 'top', 'bob', 'comb', 'fall', 'roll']],
      ['Tracking', 'Tracking', ['track', 'bandy', 'bandh', 'bandn', 'bandv', 'bandw', 'bands']],
      ['Riscos', 'Streaks', ['drop', 'dropw', 'droph', 'dropd']],
      ['Rodapé', 'Bottom', ['foot', 'footh', 'footx', 'foots']],
      ['Tela', 'Screen', ['scan', 'edge', 'osd', 'osdat', 'osdh']],
    ],
    show: {
      ghostx: (v) => v.ghost > 0, halow: (v) => v.sharp > 0, wavew: (v) => v.wave > 0, osdat: (v) => v.osd > 0, osdh: (v) => v.osd > 0,
      ...Object.fromEntries(['bandy', 'bandh', 'bandn', 'bandv', 'bandw', 'bands'].map((k) => [k, (v) => v.track > 0 || v.play > 0])),
      ...Object.fromEntries(['dropw', 'droph', 'dropd'].map((k) => [k, (v) => v.drop > 0])),
      ...Object.fromEntries(['footh', 'footx', 'foots'].map((k) => [k, (v) => v.foot > 0])),
    },
    // fitas prontas: mexem em tudo de uma vez
    starts: [
      ['Fita alugada', 'Rental tape', {}],
      ['Fita nova', 'Fresh tape', { wear: 18, wave: 30, top: 35, bob: 30, grain: 60, stain: 60, speed: 0, soft: 80, bleed: 65, late: 45, down: 40, jit: 22, track: 0, drop: 8, foot: 45, fade: 8, sharp: 80, black: 60 }],
      ['Gravada da TV', 'Taped off TV', { wear: 75, speed: 2, ghost: 22, ghostx: 4.5, ring: 70, crawl: 90, rain: 190, snow: 0.6, track: 25, sat: 125, hue: -7 }],
      ['Cópia da cópia', 'Copy of a copy', { gen: 4, wear: 60, speed: 2, sharp: 150, ring: 60, con: 112, white: 118, sat: 86, phase: 18, late: 150, down: 170, stain: 45, jit: 80, drop: 60 }],
      ['Mofada', 'Moldy', { wear: 150, drop: 520, dropw: 170, droph: 4, dropd: 35, loss: 22, stain: 230, stainw: 190, track: 95, bandh: 180, fade: 62, jit: 120, foot: 150 }],
      ['Pausada', 'Paused', { play: 1, wear: 85, bandy: 24, bandh: 90, track: 60, jit: 95, bob: 420, comb: 45, osd: 1 }],
      ['Avançando', 'Fast forward', { play: 2, wear: 80, bandn: 5, bandh: 60, track: 90, bandw: 60, jit: 120, osd: 1 }],
      ['Filmadora', 'Camcorder', { osd: 2, wear: 42, speed: 0, track: 0, foot: 40, fade: 10, sharp: 170, tail: 90, white: 150, warm: 14, drop: 15, jit: 30, wave: 45, top: 45, bob: 45 }],
      ['Sem sinal', 'No signal', { wear: 210, snow: 46, jit: 260, wave: 900, wavew: 60, top: 1000, track: 180, bandh: 260, bandn: 2, loss: 45, fall: 22, roll: 2, drop: 400, foot: 220 }],
    ],
    glsl: `uniform float uSec; ${GLYPHS}
      vec3 toY(vec3 c){ return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312))); }
      vec3 toC(vec3 y){ return vec3(y.x+.956*y.y+.621*y.z,y.x-.272*y.y-.647*y.z,y.x-1.106*y.y+1.703*y.z); }
      // quanto a linha y sai do lugar (em alturas de linha) e quanto o sinal estragou ali
      float slip(float y,float N,float tk,out float bad){ float v=y/N, sd=$seed*3.1, j=$jit*.01, k=hash(vec2(y,tk+sd)), wv=$wave*.01, ws=100./$wavew; int pl=int($play+.5);
        float s=((noise(vec2(y*.04*ws,tk*.71+sd))-.5)*1.5*wv+(noise(vec2(y*.45*ws,tk*5.3+sd))-.5)*.55*min(wv,2.))*.7+(k-.5)*.22*j;
        s+=exp(-v*30.)*(2.5+5.*noise(vec2(tk*.23,sd)))*.7*$top*.01; bad=0.;
        s+=(mod(y,2.)-.5)*$comb*.03*(.6+.8*noise(vec2(tk*.6,sd+7.)));
        float force=$track+(pl>0?55.:0.);
        if(force>0.){ float n=floor($bandn+.5), z=$bandh*.01, go=pl==1?0.:floor($bandv+.5)+(pl==2?2.:pl==3?-2.:0.);
          float c=$bandy*.01-TURN*uPh/6.2831853*go, dd=abs(fract((v-c)*n+.5)-.5)/n, b=smoothstep(.055*z,.0,dd)*min(2.,force*.012), edge=smoothstep(.012*z,.0,abs(dd-.045*z))*force*.004;
          s+=(b*((noise(vec2(y*.22,tk*1.9))-.42)*34.+(k-.5)*9.)+edge*(k-.5)*6.)*$bandw*.01; bad=(b*.8+edge*.4)*$bands*.01; }
        float e=N-y, H=max(.001,min(1.6,$foot*.01)*N*.034*$footh*.01); if(e<H&&$foot>0.){ float q=1.-e/H, f=min(1.8,$foot*.01); s+=((7.+q*q*52.)*f+(k-.5)*(3.+13.*q))*$footx*.01; bad=max(bad,(.35+.6*q)*$foots*.01); }
        return s; }
      vec4 fx(vec2 uv){ float N=$lines, h=uRes.y/N, sd=$seed*3.1, G=floor($gen+.5)-1., wear=$wear*.01*(1.+.3*G), nz=(.15+$wear*.0077)*(1.+.3*G), tk=floor(TURN*uPh/6.2831853*max(1.,floor(uSec*floor($rate+.5)+.5))+.001); int sp0=int($speed+.5);
        float band=(sp0==0?.78:sp0==1?1.:1.36)*(1.+.22*G);
        vec2 px=vec2(uv.x,1.-uv.y)*uRes; float pause=int($play+.5)==1?1.6:1.; float yf=(px.y+h*(hash(vec2(tk,2.+sd))-.5)*.35*$bob*.01*pause)/h, y=floor(yf), bad; float sl=slip(y,N,tk,bad); float x=px.x-sl*h; float cy=mix(y+.5,yf,.45)*h;
        // a imagem que perde o sincronismo cai, com a tarja preta entre um quadro e outro
        float gone=0., off=$fall*.01+TURN*uPh/6.2831853*floor($roll+.5); if(off>0.){ float t=fract((cy/uRes.y)/1.07+off)*1.07; gone=smoothstep(1.,1.004,t); cy=min(t,1.)*uRes.y; }
        #define AT(X,D,L) SL(clamp(vec2(X,uRes.y-cy+(D))/uRes,.001,.999),L).rgb
        // luz: passa-baixa curto, e o realce do aparelho estoura do lado direito da beirada
        float Lw=max(.02,band*$soft*.01), Hw=max(Lw*.6,$halow*.01), a=0.,wa=0.,b=0.,wb=0.,ll=max(0.,log2(h*.55*Lw)),lh=max(0.,log2(h*.7*Hw));
        for(int i=-4;i<=4;i++){ float o=float(i)*.42, g=exp(-o*o/.55); a+=lum(AT(x+o*Lw*h,0.,ll))*g; wa+=g; } a/=wa; float ed=0.;
        if($sharp>0.||$rain>0.){ for(int i=-5;i<=3;i++){ float o=float(i)*.7, w=exp(-(o+.75)*(o+.75)/2.3); b+=lum(AT(x+o*Hw*h,0.,lh))*w; wb+=w; } ed=a-b/wb; }
        float Y=a+ed*$sharp*.0085*(1.+.15*G);
        if($ring>0.){ float e=0.; for(int i=1;i<=7;i++){ float o=float(i)*.62; e+=(lum(AT(x-o*band*h,0.,ll))-a)*sin(o*3.3)*exp(-o*.42); } Y+=e*$ring*.0045; }
        if($tail>0.){ float e=0.; for(int i=1;i<=8;i++){ float o=float(i)*float(i)*.55; e+=max(0.,lum(AT(x-o*h,0.,log2(max(1.,h*float(i)*.6))))-.72)*exp(-float(i)*.22); } Y+=e*$tail*.0065; }
        if($ghost>0.) Y=mix(Y,Y*.82+(lum(AT(x-$ghostx*.01*uRes.x,0.,ll+.6))-.22)*.75,$ghost*.01);
        // cor: pouca banda, atrasada pra direita e um pouco pra baixo
        float B=$bleed*.01, cj=(hash(vec2(y,tk*1.7+sd))-.5)*1.3*min(1.5,$jit*.01+bad*6.); vec2 q=vec2(0.); float wq=0., sp=(.25+1.15*B)*mix(1.,band,.6), lc=max(0.,log2(h*(.6+sp*.8)))*min(1.,B*4.+.2), dn=1.4*$down*.01*(1.+.5*G)*h;
        for(int i=-6;i<=6;i++){ float o=float(i)*sp-(1.9*$late*.01+cj), w=exp(-float(i*i)*.075); q+=toY(AT(x+o*h,dn,lc)).yz*w; wq+=w; } q/=wq;
        // o fino da luz vaza pra cor (arco-íris), e a cor vaza pra luz (pontinhos)
        float cp=x/h*2.05+y*3.14159+tk*2.1; q+=vec2(sin(cp),cos(cp))*min(.3,abs(ed)*.55*$rain*.01);
        Y+=sin(x/h*3.9+y*3.14159+tk*1.57)*length(q)*$crawl*.0022;
        // chiado: na luz é risquinho deitado, na cor é mancha comprida
        float gw=$grainw*.01, sw=$stainw*.01, r1=hash(vec2(y,tk+sd))*911., r2=hash(vec2(y+.5,tk+sd))*577.; float gr=(noise(vec2(x/(h*.85*gw)+r1,y))-.5)*.62+(noise(vec2(x/(h*3.6*gw)+r2,y))-.5)*.5; Y+=gr*nz*(.2-.09*Y)*$grain*.01;
        float yb=floor(y/max(1.,2.*sw)); q+=vec2(noise(vec2(x/(h*13.*sw)+hash(vec2(yb,tk))*301.,yb))-.5,noise(vec2(x/(h*17.*sw)+hash(vec2(yb,tk+3.))*407.,yb+90.))-.5)*nz*.17*$stain*.01;
        q*=1.+.12*(noise(vec2(y*.09,tk*.9))-.5)*wear;
        if($loss>0.) q*=step($loss*.01,hash(vec2(floor(y*.5),tk*1.1+sd+5.)));
        float hu=radians($hue)+(hash(vec2(y,tk+sd+21.))-.5)*$phase*.022; if(hu!=0.) q=rot(hu)*q;
        if($snow>0.){ float w=hash(vec2(floor(x/(h*1.3*gw)+r1),y+tk*.37)); float m=step(1.-$snow*.0075,w); Y=mix(Y,hash(vec2(w*977.,y))*1.1,m*.9); q*=1.-m; }
        // onde o sinal estragou: some a cor e entram traços
        float st=noise(vec2(x/(h*5.5)+r2,y*3.)), st2=noise(vec2(x/(h*1.1)+r1,y*5.)); Y=mix(Y,Y*.75+.1+(st2-.5)*.6,min(1.,bad)*.75); Y+=min(1.6,bad)*smoothstep(.72,.8,st)*(.45+.4*st2); q*=1.-min(1.,bad)*.8;
        // riscos: a cabeça perde a fita, começa de uma vez e some em cauda
        if($drop>0.) for(int i=0;i<2;i++){ float f=float(i); float yy=i==0?y:floor(y/max(1.,floor($droph+.5))); float p=hash(vec2(yy+f*51.,tk*1.3+sd+f)), lim=$drop*.00011*(1.+wear)*(1.+bad*14.); if(p<lim){ float x0=hash(vec2(yy,tk+7.+f))*uRes.x, ln=h*(5.+42.*pow(hash(vec2(yy,tk+11.+f)),2.))*$dropw*.01, t=(x-x0)/ln; if(t>0.&&t<1.){ float v=pow(1.-t,1.4)*(.65+.35*step(.35,st2)); Y=mix(Y,hash(vec2(yy+f,tk+17.))<$dropd*.01?.02:1.05,v); q*=1.-v; } } }
        // tom: preto levantado, branco macio, vermelho que segura
        Y=mix(Y,.0,gone); q*=1.-gone; Y=(Y-.45)*$con*.01*(1.+.05*G)+.45; Y*=1.+($white*.01-1.)*.22;
        float F=$fade*.01; Y=(.045+F*.07)*$black*.01+Y*(.9-F*.14); Y=Y>.82?.82+(1.-exp(-(Y-.82)*4.))*.16:Y; q*=(1.14-F*.62)*$sat*.01; q+=vec2(.012,.016)*F; q.x+=max(0.,q.x)*.12; q.x+=$warm*.0011*(.25+max(0.,Y)); 
        vec3 c=toC(vec3(Y,q)); float bd=$edge*.0025*uRes.x; if(x<bd||x>uRes.x-bd) c=vec3(.03+max(0.,gr)*.25*(.3+bad));
        c*=1.-min(.92,.085*$scan*.01)*(.5-.5*cos(yf*6.2831853));
        int O=int($osd+.5), pl=int($play+.5); if(O>0){ float g=max(uRes.x*.0065,h*.7)*$osdh*.01, mg=min(uRes.x,uRes.y)*.075; int at=int($osdat+.5); vec2 m=px-vec2(at==1||at==3?uRes.x-mg-g*52.:mg,at>1?uRes.y-mg-g*8.:mg); m.x-=(hash(vec2(tk,8.))-.5)*h*.3; m/=g; float on=0., sh=0.; for(int k=0;k<2;k++){ vec2 z=floor(m-(k==0?vec2(0.):vec2(1.))); float v=0.;
            if(z.y>=0.&&z.y<7.){ if(z.x>=0.&&z.x<8.){ float A=abs(z.y-3.); v=O==2?step(length(z-3.),3.3)*step(.5,fract(tk/16.+.25)+step(uMv,0.)):pl==0?step(z.x,6.-A*2.):pl==1?step(z.x,5.)*step(1.,abs(z.x-2.5)):pl==2?step(mod(z.x,4.),3.-A):step(3.-mod(z.x,4.),3.-A); } float gx=z.x-10.; if(gx>=0.&&gx<42.){ int gi=int(gx/6.), cx=int(mod(gx,6.)); int sc=int(floor(fract(uPh/6.2831853+1e-4)*uSec)); int dg=gi==0?0:gi==1||gi==4?10:gi==2?(sc/600)%6:gi==3?(sc/60)%10:gi==5?(sc%60)/10:sc%10; if(cx<5){ int ry=int(z.y); int bits=ry<4?HI[dg]>>(5*ry):LO[dg]>>(5*(ry-4)); v=float((bits>>(4-cx))&1); } } }
            if(k==0) on=v; else sh=v; }
          bool dot=O==2&&m.x<8.; c=mix(c,vec3(.03),sh*.75); c=mix(c,dot?vec3(.92,.16,.12):vec3(.93,.95,.9)+(gr*.12),on*.95); }
        return vec4(clamp(c,0.,1.),1.); }`,
  }),
];
