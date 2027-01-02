// Pixel construído: tramas de duas cores, circuito de blocos, pastilhas que se
// juntam, vidro em faixas, blocos deitados e o rastro de quem está na frente.
// Tudo nasce da imagem de baixo ou sozinho, só com a paleta.
import { SIGNAL_KIT } from './effects-signal.js';
import { keyed } from './effects-make.js';

const KIT = `${SIGNAL_KIT}
  vec3 pal(float h){ return uPal[int(fract(h)*.9999*float(max(1,uPn)))]; }
  float h2(vec2 p,float k){ return hash(p+vec2(k*17.3,k*5.1)); }
  // folha cortada em retângulos: canto, tamanho e sorte de cada um
  vec4 cutUp(vec2 u,float s,float n,float lean){ vec2 a=vec2(0.), z=vec2(1.); float id=s; for(int i=0;i<12;i++){ if(float(i)>=n) break; float k=hash(vec2(id,float(i)+s)); if(i>4&&k<.14) break; bool v=z.x*uRes.x*lean>z.y*uRes.y; float c=.26+.48*hash(vec2(id+3.7,k*9.)); if(v){ if((u.x-a.x)<z.x*c){ z.x*=c; id=id*1.31+.7; } else { a.x+=z.x*c; z.x*=1.-c; id=id*1.73+2.1; } } else { if((u.y-a.y)<z.y*c){ z.y*=c; id=id*1.19+4.3; } else { a.y+=z.y*c; z.y*=1.-c; id=id*1.57+6.9; } } id=fract(id*.137)*91.7; } return vec4(a+z*.5,id,min(z.x,z.y)); }
  // onde a segunda cor cai: K escolhe o desenho, q é quanto dela
  float weaveAt(vec2 c,float q,int K){ float a=mod(c.x+c.y,2.), x=mod(c.x,2.), y=mod(c.y,2.); if(q<.08) return 0.; if(q>.92) return 1.;
    if(K==0) return q<.3?step(1.5,a+x):q<.7?a:max(a,x); if(K==1) return q<.34?step(2.5,mod(c.x,4.)+.6):q<.68?x:step(.5,mod(c.x,4.)); if(K==2) return q<.34?step(2.5,mod(c.y,4.)+.6):q<.68?y:step(.5,mod(c.y,4.));
    if(K==3) return step(1.5-q,mod(c.x+c.y,3.)*.6); if(K==4) return step(2.,mod(c.x+abs(mod(c.y,8.)-4.),4.)); return step(1.-q,hash(c)); }
  // luz que nasce sozinha: formas grandes, macias
  float field(vec2 u,float s){ vec2 q=(u-.5)*uRes/min(uRes.x,uRes.y); float v=0.; for(int i=0;i<4;i++){ float k=float(i)+s; vec2 o=(vec2(hash(vec2(k,1.)),hash(vec2(k,2.)))-.5)*1.25; if(uMv>0.) o+=.12*vec2(cos(uPh+k*2.),sin(uPh+k*3.)); vec2 e=(q-o)*vec2(.8+1.4*hash(vec2(k,3.)),.8+1.4*hash(vec2(k,4.))); v+=exp(-dot(e,e)*(5.+7.*hash(vec2(k,5.)))); } return clamp(v,0.,1.); }
`;
const make = (e) => ({ mip: true, ramp: 'order', swaps: !/ramp\(/i.test(e.glsl), ...e, glsl: keyed({ ...e, glsl: KIT + e.glsl }) });

export const PIXEL = ({ r, n, s, d }) => {
  const from = (def = 0) => s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Sozinho', 'On its own']], def);
  return [
    {
      id: 'pixweave', g: 'dither', n: ['Trama de pixel', 'Pixel weave'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 20, 400, 1, 120, 90, 180), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Manchas', 'Blobs'], ['Arcos', 'Arcs'], ['Diagonais', 'Diagonals'], ['Nuvens e riscos', 'Clouds and streaks']], 0),
        r('flat', 'Área chapada', 'Flat areas', 0, 100, 1, 20, '%', 0, 70),
        n('cuts', 'Áreas', 'Areas', 0, 12, 1, 6, 4, 9), r('mixed', 'Tramas diferentes', 'Different weaves', 0, 100, 1, 80, '%', 40, 100),
        r('swap', 'Troca de cores entre áreas', 'Color swap between areas', 0, 100, 1, 50, '%', 20, 90), r('rough', 'Borda irregular', 'Rough edge', 0, 200, 1, 60, '%', 20, 120), r('fall', 'Fios soltos', 'Loose threads', 0, 100, 1, 24, '%', 0, 60), r('stray', 'Pixels soltos', 'Stray pixels', 0, 100, 1, 0, '%', 0, 60), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g); vec2 at=iG(c+.5,$count); vec2 jag=vec2(hash(vec2(c.y,$seed)),hash(vec2(c.x,$seed+1.)))-.5; vec4 A=cutUp(at+jag*.012*$rough*.01,$seed+1.7,$cuts,1.); vec2 im=vec2(at.x,1.-at.y);
        float v; if($from<.5) v=lum(pic(im,lod($count))); else if($from<1.5) v=field(at+jag*.01*$rough*.01,$seed)*.9+.12*noise(at*7.+$seed)+.25*(hash(vec2(A.z,3.))-.5); else if($from>3.5){ vec2 q=at*uRes/min(uRes.x,uRes.y); vec2 w=q+vec2(uMv>0.?.08*sin(uPh):0.,0.); float m=noise(w*1.7+$seed*3.1)*.62+noise(w*4.3+$seed)*.26+noise(w*11.+$seed)*.12; v=.02+.6*smoothstep(.34,.7,m); float px=1./($count*uRes.x/max(uRes.x,uRes.y))*uRes.x/min(uRes.x,uRes.y); float a=(q.x+q.y)*.7071, b=(q.x-q.y)*.7071; for(int i=0;i<7;i++){ float k=float(i)+$seed*3.; float o=.1+1.7*hash(vec2(k,21.)); float wob=floor((noise(vec2(b*3.,k))-.5)*4.)*px; float far=abs(a-o+wob); float len=smoothstep(.36,.5,noise(vec2(b*2.1+k,k*3.))); if(far<px*(.8+.7*hash(vec2(k,22.)))&&len>.3) v=max(v,.8+.17*(hash(c+k)-.4)); } float glow=smoothstep(.74,.86,noise(w*2.3+$seed*7.)); v=max(v,glow*(.72+.3*hash(c*.5+3.))); } else { vec2 q=at*uRes/min(uRes.x,uRes.y); vec2 o=vec2(1.15,1.5)+.4*(vec2(hash(vec2($seed,1.)),hash(vec2($seed,2.)))-.5); float a=$from<2.5?length((q-o)*vec2(1.,1.25)):(q.x+q.y)*.72, b=$from<2.5?atan(q.y-o.y,q.x-o.x):(q.x-q.y)*.72; if(uMv>0.) b+=.06*sin(uPh); v=noise(vec2(a*17.+$seed,b*1.3+$seed))*.7+noise(vec2(a*52.,b*5.+$seed))*.5-.12+.16*(noise(q*2.4+$seed*3.)-.5); }
        float th=step(1.-$fall*.004,noise(vec2(c.x*.83+$seed,c.y*.035+floor(A.z))))*$fall*.01; v=v+th*(hash(vec2(c.x,floor(c.y/9.)))>.5?.35:-.35); float sp=hash(c+vec2($seed*3.,41.)); v+=(hash(c+vec2(9.,$seed))-.5)*$stray*.0045; if(sp<$stray*.0022) v=v<.32?.8:.985; v=clamp(v,0.,.9999);
        float N=float(max(2,uPn+1)), z=v*(N-1.); float k=floor(z), q=fract(z); q=clamp((q-.5)/max(.02,1.-$flat*.0098)+.5,0.,1.); float sw=step(1.-$swap*.01,hash(vec2(A.z,7.)))*floor(1.+hash(vec2(A.z,8.))*(N-1.)); int a=int(mod(k+sw,N)), b=int(mod(k+1.+sw,N)); vec3 X=a==0?uBg:uPal[a-1], Y=b==0?uBg:uPal[b-1];
        int K=hash(vec2(A.z,5.))<$mixed*.01?int(hash(vec2(A.z,6.))*4.99):0; return vec4(mix(X,Y,weaveAt(c,q,K)),1.); }`,
    },
    {
      id: 'circuit', g: 'kata', n: ['Circuito de pixel', 'Pixel circuit'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 40, 480, 1, 200, 140, 280), from(1), n('size', 'Tamanho dos blocos', 'Block size', 3, 40, 1, 14, 8, 24),
        r('long', 'Esticar', 'Stretch', -100, 100, 1, 0, '%', -60, 60), r('fill', 'Quanto preenche', 'Coverage', 0, 100, 1, 58, '%', 40, 80), r('mesh', 'Malha colorida', 'Colored mesh', 0, 100, 1, 30, '%', 10, 60),
        r('dots', 'Áreas pontilhadas', 'Dotted areas', 0, 100, 1, 34, '%', 10, 70), r('crumb', 'Migalhas', 'Crumbs', 0, 100, 1, 30, '%', 10, 60), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 c=floor(G(vec2(uv.x,1.-uv.y),$count)); vec2 at=iG(c+.5,$count); float t=$from>.5?noise(at*3.2+$seed)*.65+noise(at*7.+$seed*2.)*.35:lum(pic(vec2(at.x,1.-at.y),lod($count*.4)));
        vec2 st=vec2($long<0.?1.+abs($long)*.05:1.,$long>0.?1.+$long*.05:1.); vec3 o=uBg; float key=0.; int kind=0; float F=$fill*.01; { vec2 z=max(vec2(1.),floor($size*.55*st)); vec2 b=(floor(c/z)+.5)*z; b=iG(b,$count); if($from>.5) t=noise(b*3.2+$seed)*.65+noise(b*7.+$seed*2.)*.35; }
        for(int l=0;l<5;l++){ float f=float(l); float S0=$size*(l==0?1.7:l==1?1.:l==2?.62:l==3?.34:.12); vec2 z=max(vec2(1.),floor(S0*st*(l%2==0?vec2(1.35,.7):vec2(.62,1.4)))); vec2 g=c+floor(vec2(hash(vec2(f,$seed)),hash(vec2(f+4.,$seed)))*z*3.); float k0=l%2==0?floor(g.y/z.y):floor(g.x/z.x); if(l%2==0) g.x+=floor(hash(vec2(k0,f+$seed))*z.x); else g.y+=floor(hash(vec2(k0,f+$seed))*z.y); vec2 b=floor(g/z); float h=h2(b,$seed+f*3.1); if(uMv>0.) h=fract(h+.06*sin(uPh+h*40.));
          float crowd=smoothstep(.38,.62,noise(at*5.+f*3.7+$seed)); float p=l==0?smoothstep(.95-F,1.15-F,t+.22*(h-.5)+.06):l<3?.3*crowd:l==3?.26*crowd:$crumb*.0022*crowd; if((l==0?step(.5,p):step(h,p))>.5){ key=fract(h*91.7+f*.31); o=l==0?uPal[0]:key<.34?uBg:key<.66?uPal[0]:key<.8?pal(.21):pal(key*7.3); kind=h2(b,f+7.)<$dots*.009?1:0; } }
        vec2 mz=max(vec2(5.),floor($size*vec2(1.1,1.3)*st)); vec2 mb=floor((c+vec2(5.,2.))/mz); float mh=h2(mb,$seed+31.); if(mh<$mesh*.0034){ vec2 q=mod(c,vec2(4.,5.)); float on=max(step(q.x,.5),step(q.y,.5)); float a=hash(vec2(mh*77.,3.)); o=on>.5?pal(a+.2*step(.6,h2(floor(c/vec2(4.,5.)),2.))):mod(c.x+c.y,2.)<.5?uBg:pal(a+.4); }
        else if(kind==1&&weaveAt(c,.5,int(key*5.))>.5) o=lum(o)>.3?uBg:pal(key*3.1+.2);
        // da foto: sombra vira fundo, luz vira a cor mais clara, e o circuito mora no meio-tom
        if($from<.5){ vec2 e=iG(c+.5,$count); float T=lum(pic(vec2(e.x,1.-e.y),lod($count))), far=lum(pic(vec2(e.x,1.-e.y),6.)); T=clamp((T-.5)*1.5+.5+(T-far)*1.1,0.,1.); float lo=.36+(.58-$fill*.01)*.7, hi=lo+.3, k=hash(c+$seed); bool night=lum(uBg)<.5; if(T<lo) o=night?(k<.05?o:uBg):uRamp[0]; else if(T>hi&&distance(o,uBg)<.12) o=uRamp[uRn-1]; else if(T>hi&&k<smoothstep(hi,hi+.3,T)*.75) o=uRamp[uRn-1]; }
        return vec4(o,1.); }`,
    },
    {
      id: 'pixloom', g: 'dither', n: ['Tear de pixel', 'Pixel loom'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 40, 480, 1, 260, 160, 340), from(1), s('form', 'Composição', 'Composition', [['Zonas e círculo', 'Zones and circle'], ['Massa na diagonal', 'Diagonal mass'], ['Pastilhas em grupo', 'Clustered dots'], ['Fios na diagonal', 'Diagonal threads']], 0),
        n('cuts', 'Zonas na altura', 'Zones in height', 1, 14, 1, 6, 3, 9), n('knit', 'Tamanho da trama', 'Weave size', 1, 10, 1, 1, 1, 3), r('mix', 'Zonas com trama', 'Woven zones', 0, 100, 1, 80, '%', 50, 100),
        r('loose', 'Fios soltos', 'Loose threads', 0, 100, 1, 42, '%', 20, 70), r('bits', 'Pixels grandes', 'Large pixels', 0, 100, 1, 40, '%', 10, 70), r('open', 'Fundo aparecendo', 'Background showing', 0, 100, 1, 40, '%', 20, 70), d(),
      ],
      show: { bits: (v) => v.form === 1, open: (v) => v.form === 1 || v.form === 2 },
      glsl: `vec3 PC(float i){ return uPal[int(mod(i,float(max(1,uPn))))]; }
        // tramas: lisa, em pé, deitada, zigue-zague, xadrez, onda, tela e gomos
        float knit(vec2 c,int k,float s){ c=floor(c/max(1.,$knit)); if(k==0) return 0.; if(k==1) return step(1.,mod(c.x,2.)); if(k==2) return step(1.,mod(c.y,2.)); if(k==3) return step(mod(c.y+abs(mod(c.x,14.)-7.),4.),1.5); if(k==4) return mod(c.x+c.y,2.); if(k==5) return step(mod(c.y+floor(3.*sin(c.x*.33+s)+2.*sin(c.x*.12+c.y*.06)),3.),.9); if(k==6) return max(step(mod(c.x,3.),.5),step(mod(c.y,3.),.5)); return step(mod(c.x+floor(c.y/5.)*2.,4.),1.5); }
        vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), at=iG(c+.5,$count), q=(at-.5)*uRes/min(uRes.x,uRes.y); float S=$seed, F=$form; vec3 o=uBg; float L0=lum(pic(vec2(at.x,1.-at.y),lod($count)));
          if(F>1.5&&F<2.5){ float N=max(12.,floor($count/4.)); vec2 h=G(vec2(uv.x,1.-uv.y),N), b=floor(h), f=fract(h)-.5; vec2 a=iG(b+.5,N); float col=noise(vec2(b.x*.17,b.y*.12)+S)+.18*(noise(vec2(b.x*.6,b.y*.3)+S*4.)-.5); float v=noise(vec2(b.x*.3+b.y*.05,b.y*.17)+S*2.)*.7+noise(a*7.+S*5.)*.42; float drop=noise(vec2(b.x*.8,b.y*.2+S)); float T=$from<.5?lum(pic(vec2(a.x,1.-a.y),lod(N))):v*.72+drop*.38-.04; float cut=.24+$open*.0062; if(uMv>0.) T+=.05*sin(uPh+b.x*.7+b.y*.2);
            if(T<cut&&$from>.5||(T<cut*.6&&$from<.5)) { float faint=step(.72,hash(b+S)); return vec4(mix(uBg,PC(floor(hash(b)*8.)),faint*.28*step(length(f),.2)),1.); } float w=$from<.5?floor(T*float(uPn)*.999):floor(fract(col*1.7+.12*hash(b+3.))*float(uPn)); vec3 k=PC(w); float R=length(f); float hole=step(.55,hash(b+S+9.)); float sq=step(max(abs(f.x),abs(f.y)),.46)*step(.86,hash(b+S+4.)); float on=max(smoothstep(.47,.42,R),sq); vec3 inner=hash(b+1.)<.12?PC(floor(hash(b+2.)*8.)+1.):uBg; o=mix(uBg,k,on); o=mix(o,inner,hole*smoothstep(.2,.15,R)*(1.-sq)); return vec4(o,1.); }
          float zone=0., t=0.; int K=0; vec3 A,B;
          if(F<.5){ float ja=(hash(vec2(S,1.))-.5)*.14, x1=.38+ja, x2=.8+.5*ja; float col=at.x<x1?0.:at.x<x2?1.:2.; float ry=at.y*$cuts*(col==0.?.5:1.)+hash(vec2(col,S))*.6; float row=floor(ry); zone=col*17.+row; vec2 cc=vec2((x1+x2)*.5+.06,.27)-.5; vec2 e=q-cc*uRes/min(uRes.x,uRes.y); float D=length(e), RR=.27; bool in_=D<RR; if(in_) zone=90.+step(.1,e.x)+floor(e.y*4.+2.)*(e.x<.1?3.:0.);
            float h1=hash(vec2(zone,S+2.)); K=hash(vec2(zone,S+3.))<$mix*.01?1+int(hash(vec2(zone,S+4.))*6.99):0; if(col==0.&&!in_) K=row<.5?3:0; float base=col==0.&&!in_?0.:floor(h1*float(uPn)); A=PC(base); B=PC(base+1.+floor(hash(vec2(zone,S+5.))*float(max(1,uPn-1))));
            t=float(knit(c,K,S+zone)); if(K==0||col==0.){ float th=step(1.-$loose*.007,hash(vec2(c.x,zone+S)))*step(.44,noise(vec2(c.x*.73+S,c.y*.035+zone)))*step(.18,hash(c*.7)); if(K==0) t=th; }
            if(abs(D-RR)<.008) { t=mod(c.x+c.y,2.); A=PC(base+2.); } vec2 up=iG(c+vec2(.5,-.5),$count); float ry2=up.y*$cuts*(col==0.?.5:1.)+hash(vec2(col,S))*.6; if(!in_&&floor(ry2)!=row&&mod(c.x,3.)<2.){ A=B=PC(2.); }
          } else if(F<1.5){ vec2 b2=floor(c/5.); float jag=(hash(vec2(b2.y,S))-.5)*.16+(hash(b2+S)-.5)*.1; float lim=.16+.56*pow(max(0.,1.-at.y*1.35),1.6)+max(0.,at.y-.78)*.9; float band=abs((at.x-.72)+(at.y-.72)*.75)*1.; float hollow=smoothstep(.05,.2,band)*1.; bool on=at.x+jag>lim&&!(at.y>.42&&band<.05+.13*$open*.012&&hash(b2+S+3.)<.93)&&at.y+.6*jag<.95; float big=floor(3.+2.*hash(vec2(floor(c.y/40.),S))); vec2 bb=floor(c/big); float near=smoothstep(.55,1.,at.x)+.5*smoothstep(.12,.0,at.x+jag-lim); if(!on){ float far=step(.985,hash(floor(c/vec2(14.,6.))+S)); return vec4(mix(uBg,PC(hash(floor(c/14.))*8.),far*.6),1.); }
            zone=floor(at.y*7.+at.x*4.)+floor(at.x*3.)*11.; float h1=hash(vec2(zone,S)); K=h1<.55?3:h1<.75?5:h1<.9?1:2; vec2 cs=vec2(c.x,c.y); t=1.-knit(cs,K,S); A=PC(floor(hash(vec2(zone,S+2.))*float(uPn))); A=mix(A,PC(0.),step(.5,hash(vec2(zone,S+6.)))); B=uBg; if(hash(bb+S)<$bits*.012*near){ A=B=PC(floor(hash(bb+S+1.)*float(uPn))); if(hash(bb+S+2.)<.3) A=B=uBg; }
          } else { vec2 z=vec2(floor(at.x*2.),floor(at.y*3.)); zone=z.x+z.y*5.; vec2 r=vec2(q.x*.72-q.y*.7,q.y*.72+q.x*.7); float st=noise(vec2(r.x*2.6,r.y*24.)+S)*.6+noise(vec2(r.x*5.,r.y*62.)+S*2.)*.4; float base=floor(hash(vec2(zone,S+1.))*1.99); A=PC(base); B=PC(base+1.); float k=st+.1*(hash(c)-.5); t=step(.52,k); if(st>.66) { A=B=PC(float(max(0,uPn-2))); } if(st<.2) { A=B=PC(float(uPn-1)); } float lines=step(1.-$loose*.006,hash(vec2(floor(c.y/2.),zone+S)))*step(.4,noise(vec2(c.x*.02+S,floor(c.y/2.)*1.7))); t=mix(t,1.-t,lines); float dark=step(mod(c.y+floor(c.x*.5),3.),.5)*step(.5,noise(at*7.+S)); if(dark>.5&&mod(c.x,2.)<.5){ return vec4(mix(mix(A,B,t),vec3(.08),.72),1.); } }
          o=mix(A,B,t);
          // da foto: a luz escolhe o par de cores e quanto a trama abre
          if($from<.5){ float N=float(max(2,uPn+1)), z=clamp((L0-.5)*1.2+.5,0.,.999)*(N-1.); float k=floor(z), f=fract(z); vec3 X=k<.5?uBg:PC(k-1.), Y=PC(k); int KK=K==0?4:K; float w=knit(c,KK,S+zone); o=f<.2?X:f>.8?Y:mix(X,Y,w); }
          return vec4(o,1.); }`,
    },
    {
      id: 'blockheap', g: 'kata', n: ['Pilha de blocos', 'Block pile'],
      p: [
        n('count', 'Pixels no lado maior', 'Pixels on the long side', 24, 300, 1, 112, 80, 160), from(1), n('many', 'Blocos', 'Blocks', 4, 70, 1, 54, 30, 70), n('size', 'Largura dos blocos', 'Block width', 2, 30, 1, 9, 6, 14),
        r('tall', 'Altura dos blocos', 'Block height', 10, 400, 1, 100, '%', 60, 180), r('band', 'Espalhar na altura', 'Vertical spread', 0, 100, 1, 34, '%', 10, 80), n('icons', 'Selos com desenho', 'Icon tiles', 0, 12, 1, 4, 2, 6), n('tile', 'Tamanho dos selos', 'Tile size', 5, 24, 1, 11, 9, 15),
        r('crumb', 'Pixels soltos', 'Loose pixels', 0, 100, 1, 34, '%', 10, 60), d(),
      ],
      // os blocos usam as primeiras cores; as duas últimas ficam pros selos
      glsl: `float seal(vec2 q,int k){ vec2 a=abs(q); if(k==0){ vec2 h=vec2(a.x,q.y); return step(h.y,.62-.2*step(.55,h.x)-.34*step(h.x,.12))*step(h.x*1.05-h.y,.86)*step(h.x,.8); } if(k==1) return step(.5,fract((q.x+a.y*.8)*1.25+.1)); if(k==2) return step(.5,fract(atan(q.y,q.x+1e-6)/6.2832*8.+.02))*step(length(q),1.); if(k==3) return step(.5,fract(atan(q.y,q.x+1e-6)/6.2832*4.)); if(k==4) return step(abs(length(q)-.62),.2)+step(length(q),.2); return step(min(a.x,a.y),.26)*step(max(a.x,a.y),.8); }
        vec4 fx(vec2 uv){ vec2 c=floor(G(vec2(uv.x,1.-uv.y),$count)), full=floor(G(vec2(1.),$count)); vec3 o=uBg; float B=float(max(1,uPn-2)); float drift=uMv>0.?1.:0.;
          for(int i=0;i<70;i++){ float k=float(i); if(k>=$many) break; vec2 h=vec2(hash(vec2(k,$seed+1.)),hash(vec2(k,$seed+2.))); vec2 z=max(vec2(2.),floor(vec2($size*(.6+1.1*hash(vec2(k,$seed+3.))),$size*$tall*.01*(.7+2.6*pow(hash(vec2(k,$seed+4.)),2.)))));
            vec2 p=vec2((h.x*1.1-.05)*full.x,full.y*(.5+(h.y-.5)*$band*.02)); p.y+=drift*floor(2.5*sin(uPh+k*2.4)); vec2 a=floor(p-z*.5), q=c-a; if(q.x<0.||q.y<0.||q.x>=z.x||q.y>=z.y) continue;
            vec2 e=min(q,z-1.-q); float cut=floor(1.+2.99*hash(vec2(k,$seed+5.))); vec2 side=step(z*.5,q); if(hash(vec2(k+side.x*7.,$seed+6.+side.y))<.6&&e.x+e.y<cut) continue;
            float g=hash(vec2(k,$seed+7.)); if($from<.5){ vec2 m=iG(floor(p)+.5,$count); float T=lum(pic(vec2(clamp(m.x,0.,1.),1.-clamp(m.y,0.,1.)),lod($count*.3))); g=T; } o=uPal[int(min(B-1.,floor(g*B)))]; }
          if($from<.5){ vec2 m=iG(c+.5,$count); float T=lum(pic(vec2(m.x,1.-m.y),lod($count))), far=lum(pic(vec2(m.x,1.-m.y),6.)); float q=clamp((T-far)*1.6+(T-.5)*1.5+.5,0.,.999); vec2 w=floor(c/max(1.,floor($size*.3))); q=clamp(q+.16*(hash(w+$seed)-.5),0.,.999); float N=B+1.; int id=int(floor(q*N)); o=id==0?uPal[max(0,uPn-2)]:id>int(B)-0?uBg:uPal[id-1]; }
          vec3 A=uPal[max(0,uPn-2)], I=uPn>1?uPal[uPn-1]:uBg;
          vec2 b=floor(c/5.); float patchy=step(1.-$crumb*.0035,hash(b+$seed*3.)); float lone=step(1.-$crumb*.0006,hash(c+$seed)); if((patchy>.5&&mod(c.x+c.y,2.)<.5&&hash(c*1.3+$seed)<.8)||lone>.5) o=A;
          for(int i=0;i<12;i++){ float k=float(i); if(k>=$icons) break; float wide=hash(vec2(k,$seed+21.))<.28?2.:1.; vec2 z=vec2($tile*wide,$tile); vec2 p=vec2(((k+.2+.6*hash(vec2(k,$seed+22.)))/$icons),.2+.6*hash(vec2(k,$seed+23.)))*full; vec2 q=c-floor(p-z*.5); if(q.x<0.||q.y<0.||q.x>=z.x||q.y>=z.y) continue; vec2 e=(mod(q,$tile)+.5)/$tile*2.-1.; e.y=-e.y; o=mix(A,I,clamp(seal(e,int(wide>1.5?1.:mod(k+floor($seed),6.))),0.,1.)); }
          return vec4(o,1.); }`,
    },
    {
      id: 'chips', g: 'kata', n: ['Pastilhas que se juntam', 'Merging tiles'],
      p: [
        n('count', 'Pastilhas no lado maior', 'Tiles on the long side', 12, 240, 1, 84, 56, 120), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Riscos', 'Strokes'], ['Flores', 'Flowers']], 0),
        r('join', 'Quanto se juntam', 'How much they merge', 0, 100, 1, 50, '%', 20, 80), r('gap', 'Rejunte', 'Grout', 0, 60, 1, 14, '%', 8, 24), r('soft', 'Canto redondo', 'Round corners', 0, 100, 1, 30, '%', 0, 60),
        s('base', 'Cor do rejunte', 'Grout color', [['Do fundo', 'Background'], ['A mais clara', 'Lightest'], ['A mais escura', 'Darkest']], 0), r('jit', 'Sorteio de cor', 'Random colors', 0, 100, 1, 16, '%', 4, 40), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), f=g-c, z=vec2(1.); vec2 B=floor(c/2.); float h=h2(B,$seed); if(h<$join*.01){ float k=fract(h*57.3); vec2 q=g-B*2.; if(k<.3){ c=B*2.; f=q/2.; z=vec2(2.); } else if(k<.65){ c=vec2(B.x*2.,c.y); f=vec2(q.x/2.,fract(g.y)); z=vec2(2.,1.); } else { c=vec2(c.x,B.y*2.); f=vec2(fract(g.x),q.y/2.); z=vec2(1.,2.); } }
        vec2 at=iG(c+z*.5,$count); float t; int id; if($from<.5){ vec3 P=pic(vec2(at.x,1.-at.y),lod($count)); P=clamp((P-.5)*1.25+.5,0.,1.); float best=9.; id=0; for(int i=0;i<uPn;i++){ vec3 e=P-uPal[i]; float q=dot(e,e*vec3(.8,1.2,.6)); if(q<best){ best=q; id=i; } } t=best; }
        else { vec2 q=at*uRes/min(uRes.x,uRes.y); if($from<1.5){ float reg=noise(q*2.2+$seed), a=floor(reg*5.)*.9+$seed; vec2 e=vec2(cos(a)*q.x+sin(a)*q.y,-sin(a)*q.x+cos(a)*q.y); float st=noise(vec2(e.x*24.,e.y*2.6)+$seed*3.); float k=st*.75+.5*noise(q*3.1+7.)-.12; id=k<.3?-1:int(floor(noise(q*2.7+$seed*1.7)*2.6+step(.62,k)*2.+step(.74,st)*1.))%max(1,uPn); }
          else { vec2 k=q*5.2, ck=floor(k); float m=9.; vec2 w=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 o=ck+vec2(x,y); vec2 e=o+.5+.42*(vec2(hash(o+$seed),hash(o+$seed+9.))*2.-1.)-k; float an=atan(e.y,e.x+1e-6); float L=length(e)*(1.+.16*cos(an*6.+hash(o)*6.)); if(L<m){ m=L; w=o; } } float a=hash(w+3.)+.35*noise(q*1.4+$seed); id=m<.12?int(hash(w+5.)*float(uPn)):m<.4?int(a*2.4)%max(1,uPn):m<.5?-1:int(a*7.+2.)%max(1,uPn); } }
        if(h2(c,$seed+4.)<$jit*.01) id=int(h2(c,$seed+5.)*float(uPn)); vec3 o=id<0?uBg:uPal[id]; o*=1.+.05*(h2(c,2.)-.5); vec2 e=(.5-abs(f-.5))*z; float w=$gap*.005, R=$soft*.0045; vec2 q=max(vec2(0.),R+w-e); float D=length(q)-R; float aa=.7*$count/max(uRes.x,uRes.y); vec3 line=$base<.5?uBg:$base<1.5?uRamp[uRn-1]:uRamp[0]; return vec4(mix(o,line,smoothstep(-aa,aa,D)),1.); }`,
    },
    {
      id: 'bandglass', g: 'glass', n: ['Vidro em faixas', 'Banded glass'],
      p: [
        n('count', 'Faixas', 'Bands', 1, 30, 1, 7, 4, 11), s('dir', 'Direção', 'Direction', [['Deitadas', 'Sideways'], ['Em pé', 'Upright']], 0), from(1), n('ribs', 'Canelas', 'Ribs', 2, 160, 1, 30, 14, 60),
        r('vary', 'Largura varia', 'Width variation', 0, 100, 1, 80, '%', 40, 100), r('edge', 'Corte seco', 'Hard cut', 0, 100, 1, 55, '%', 20, 90), r('flow', 'Degradê ao longo', 'Gradient along', 0, 300, 1, 110, '%', 50, 200), r('sub', 'Listras dentro', 'Inner stripes', 0, 100, 1, 40, '%', 0, 70), r('shine', 'Brilho', 'Shine', 0, 100, 1, 30, '%', 0, 60), r('grain', 'Grão', 'Grain', 0, 200, 1, 20, '%', 0, 60), d(),
      ],
      glsl: `float cutAt(float x,float N,float V,float s,out float lo,out float hi){ float i=min(floor(x*N),N-1.); float a=i<.5?0.:(i+(hash(vec2(i,s))-.5)*V)/N, b=i>N-1.5?1.:(i+1.+(hash(vec2(i+1.,s))-.5)*V)/N; if(x<a){ i-=1.; b=a; a=i<.5?0.:(i+(hash(vec2(i,s))-.5)*V)/N; } else if(x>=b){ i+=1.; a=b; b=i>N-1.5?1.:(i+1.+(hash(vec2(i+1.,s))-.5)*V)/N; } lo=a; hi=b; return i; }
        // a imagem de cada faixa: patamares largos de cor com passagem macia
        vec3 inBand(float x,float B,vec2 at){ if($from<.5){ vec2 p=$dir>.5?vec2(at.y,1.-x):vec2(x,1.-at.y); vec3 k=pic(vec2(p.x,p.y),lod(max(9.,$count*1.8))); return clamp(mix(vec3(lum(k)),k,1.35),0.,1.); } float n=1.+floor($flow*.022*(.6+hash(vec2(B,$seed+6.)))); x=clamp(x+.12*(hash(vec2(B,$seed+8.))-.5)+.03*sin(ph()*TT+B),0.,.9999)*n+.5; float i=floor(x), f=fract(x), w=mix(.5,.1,$edge*.01); return mix(pal(hash(vec2(i,B+$seed))*.999),pal(hash(vec2(i+1.,B+$seed))),smoothstep(.5-w,.5+w,f)); }
        vec4 fx(vec2 uv){ vec2 u=$dir>.5?vec2(1.-uv.y,uv.x):vec2(uv.x,1.-uv.y); float V=$vary*.0095, lo,hi,a,b; float B=cutAt(u.y,$count,V,$seed+1.,lo,hi); float y=(u.y-lo)/max(1e-4,hi-lo), kb=hash(vec2(B,$seed+2.)); float N=max(1.,floor($ribs*(.35+1.3*kb*kb+.2)));
          float x=u.x; float R=cutAt(x,N,V*.7,B*3.+$seed,a,b); float q=clamp((x-a)/max(1e-4,b-a),0.,1.), r=hash(vec2(R,B+$seed)); float wide=(b-a)*(1.4+2.6*hash(vec2(B,$seed+4.))+3.*$sub*.01*r); vec3 o=inBand((a+b)*.5+(q-.5)*wide,B,vec2((a+b)*.5,(lo+hi)*.5));
          float s=$shine*.01; o*=1.-s*.34*pow(q,5.); o+=s*.3*(1.-o)*pow(1.-q,5.); if(fract(r*13.7)<$sub*.004){ vec3 t=inBand(fract(a+.37+r),B+1.,vec2(r,(lo+hi)*.5)); o=mix(o,t,smoothstep(0.,1.,q)*.85); } o+=grit(uv)*$grain*.0022; return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'chunks', g: 'break', n: ['Blocos deitados', 'Lying blocks'],
      p: [
        n('rows', 'Linhas', 'Rows', 10, 240, 1, 90, 60, 130), from(1), n('long', 'Comprimento', 'Length', 1, 40, 1, 8, 4, 14), r('grow', 'Blocos grandes', 'Large blocks', 0, 100, 1, 50, '%', 20, 80), r('see', 'Quanto acende', 'How much lights up', 0, 100, 1, 56, '%', 40, 75), r('rest', 'Traços no vazio', 'Dashes in the empty area', 0, 100, 1, 36, '%', 10, 60), r('gap', 'Espaço', 'Gap', 0, 80, 1, 18, '%', 8, 34), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 u=vec2(uv.x,1.-uv.y); vec3 o=uBg; for(int l=0;l<3;l++){ float f=float(l), N=$rows*pow(.42,f); vec2 g=G(u,N); float r=floor(g.y); float len=max(1.,$long*(.3+1.5*h2(vec2(r,f),$seed))*pow(.6,f)); float x=g.x/len+h2(vec2(r,f),$seed+1.)*9.; if(uMv>0.) x+=sin(uPh+r)*.15; float c=floor(x), q=fract(x); float h=h2(vec2(c,r),$seed+f); vec2 at=iG(vec2((c+.5-h2(vec2(r,f),$seed+1.)*9.)*len,r+.5),N); float v=$from>.5?field(vec2(at.x,at.y),$seed+3.):lum(pic(vec2(at.x,1.-at.y),lod(N*.6)));
          v=smoothstep(.12,.75,v); float big=l==0?1.:smoothstep(.45,1.,v+.5*(noise(at*3.+$seed)-.4))*$grow*.013; float p=l==0?max(v*1.1,$rest*.0016):v*big*.62; p*=$see*.0178; float wide=.25+.75*fract(h*31.); vec2 e=vec2(min(q,wide-q)*len,min(fract(g.y),1.-fract(g.y))*(l==0&&v<.2?.55:1.)); float gg=$gap*.005; float in1=step(gg,e.x)*step(gg*(l==0&&v<.2?2.4:1.),e.y); if(h<p&&in1>.5){ float k=fract(h*77.); if($from<.5){ float T=clamp((lum(pic(vec2(at.x,1.-at.y),lod($rows)))-.5)*1.5+.5,0.,.999); o=k<.8?uRamp[int(max(1.,T*float(uRn)))]:pal(k*7.); } else o=k<.62?uPal[0]*(.45+.55*fract(h*131.)):pal(k*5.7); } } return vec4(o,1.); }`,
    },
    {
      id: 'trail', g: 'break', n: ['Rastro em faixas', 'Banded trail'],
      p: [
        n('rows', 'Faixas', 'Bands', 4, 80, 1, 22, 14, 34), n('steps', 'Degraus até sumir', 'Steps to fade', 2, 30, 1, 7, 4, 12), r('reach', 'Alcance', 'Reach', 5, 200, 1, 80, '%', 40, 140), s('side', 'Lado', 'Side', [['Direita', 'Right'], ['Esquerda', 'Left'], ['Sorteado', 'Random']], 2), n('lines', 'Riscos dentro', 'Lines inside', 0, 12, 1, 4, 0, 8), r('mixed', 'Cores da paleta', 'Palette colors', 0, 100, 1, 70, '%', 20, 100), n('px', 'Pixels da pessoa', 'Pixels on the person', 0, 260, 1, 120, 70, 180), d(), r('tol', 'Quanto da imagem vira rastro', 'How much becomes trail', 0, 100, 1, 13, '%', 8, 40),
      ],
      // o fundo é a cor do tema ou a cor que mais aparece nas bordas da foto
      glsl: `float isBg(vec3 a){ vec3 e=(SL(vec2(.04,.96),5.).rgb+SL(vec2(.96,.96),5.).rgb)*.5; float d=min(distance(a,uBg),distance(a,e)); return 1.-smoothstep(max(0.,$tol*.01-.08),$tol*.01+.0001,d); }
        vec4 fx(vec2 uv){ vec2 u=uv; if($px>3.){ vec2 c=floor(G(uv,$px))+.5; u=iG(c,$px); } vec3 o=pic(u,$px>3.?lod($px):0.); float bg=isBg(SL(u,0.).rgb); if(bg<.5){ if($px>3.){ vec2 c=floor(G(uv,$px)); float h=h2(vec2(floor(c.x/2.),c.y),$seed); if(h<.55) o=mix(o,pal(h*9.+lum(o)),.75); if(h>.9) o=uRamp[0]; } return vec4(o,1.); }
        float r=floor((1.-uv.y)*$rows), h=h2(vec2(r,1.),$seed); if(uMv>0.) h=fract(h+.04*sin(uPh+r)); float sd=$side<.5?1.:$side<1.5?-1.:h>.36?1.:-1.; if(h<.12) return vec4(uBg,1.); float y=1.-(r+.5)/$rows; float hit=-1.; vec3 K=uPal[0]; for(int i=1;i<=40;i++){ float x=uv.x-sd*float(i)/40.*$reach*.01; if(x<0.||x>1.) break; vec3 a=SL(vec2(x,y),2.).rgb; if(isBg(a)<.5){ hit=float(i)/40.; K=a; break; } }
        if(hit<0.) return vec4(uBg,1.); K=mix(K,pal(h*11.3),$mixed*.01); float q=floor(hit*$steps)/$steps; float a=1.-q; a*=.35+.65*step(.3,fract(h*17.)); float L=$lines>.5?step(.5,fract((1.-uv.y)*$rows*$lines)):1.; vec3 dk=mix(K,uRamp[0],.35); return vec4(mix(uBg,mix(dk,K,L),clamp(a,0.,1.)),1.); }`,
    },
    {
      id: 'gradstairs', g: 'light', n: ['Degraus em degradê', 'Gradient stairs'],
      p: [
        n('count', 'Colunas', 'Columns', 1, 80, 1, 7, 5, 14), s('dir', 'Direção', 'Direction', [['Em pé', 'Upright'], ['Deitadas', 'Sideways']], 0), s('from', 'De onde vem', 'Source', [['Da foto', 'From the photo'], ['Da paleta', 'From the palette']], 1),
        r('slip', 'Quanto cada uma desce', 'Offset per column', -200, 200, 1, 46, '%', -90, 90), r('luck', 'Sorteio no degrau', 'Random offset', 0, 200, 1, 30, '%', 0, 80), s('path', 'Caminho', 'Path', [['Escada', 'Stairs'], ['Curva', 'Curve']], 0), r('bend', 'Repetir as cores', 'Color repeats', 10, 600, 1, 100, '%', 60, 200), r('hard', 'Corte seco', 'Hard cut', 0, 100, 1, 0, '%', 0, 100), r('squeeze', 'Cores juntas', 'Compressed colors', 0, 100, 1, 0, '%', 0, 70), r('vary', 'Largura varia', 'Width variation', 0, 100, 1, 20, '%', 0, 80), n('ribs', 'Linhas dentro', 'Inner lines', 0, 40, 1, 0, 0, 14), r('grain', 'Grão', 'Grain', 0, 200, 1, 14, '%', 0, 60), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 u=$dir>.5?vec2(uv.y,uv.x):vec2(uv.x,uv.y); float V=$vary*.0095, x=clamp(u.x,0.,.9999)*$count, i=floor(x); float a=i<.5?0.:i+(hash(vec2(i,$seed))-.5)*V, b=i>$count-1.5?$count:i+1.+(hash(vec2(i+1.,$seed))-.5)*V; if(x<a) i-=1.; else if(x>=b) i+=1.; float mid=(i+.5)/$count, sl=$slip*.01; float at=$path<.5?mid*sl:sl*(.5-.5*cos(mid*TT*.95+$seed*.7))*(.6+mid*.8); at+=(hash(vec2(i,$seed+3.))-.5)*$luck*.01+($from<.5?(uMv>0.?.045*sin(uPh+i*1.1):0.):ph()); float y=u.y+at;
          if($from<.5){ float k=y; k=1.-abs(mod(k+4.,2.)-1.); return vec4(pic($dir>.5?vec2(k,mid):vec2(mid,k),lod(24.)),1.); }
          float p=y*$bend*.01+$seed*.13; float f=fract(p); float Z=$squeeze*.0095; f=clamp((f-Z*.5)/(1.-Z),0.,1.); float N=float(max(2,uPn)); vec3 soft=flow(f), cut; { float q=f*(N-1.); int k=int(min(q,N-2.)); cut=mix(uPal[k],uPal[k+1],smoothstep(0.,1.,q-float(k))); } vec3 o=mix(soft,cut,step(.5,$hard*.01+.0*N)); if($hard>.5&&$hard<50.) o=mix(soft,cut,$hard*.02);
          if($ribs>.5){ float q=fract((x-i)*$ribs); o*=1.-.16*smoothstep(.86,1.,q); o+=.05*(1.-q)*(1.-o); } return vec4(o+grit(uv)*$grain*.0022,1.); }`,
    },
    {
      id: 'plaidlines', g: 'paper', n: ['Xadrez de fios', 'Plaid threads'],
      p: [
        n('count', 'Fios', 'Threads', 20, 500, 1, 190, 120, 280), from(1), n('zones', 'Áreas', 'Areas', 1, 12, 1, 7, 4, 10), r('across', 'Fios deitados', 'Sideways threads', 0, 100, 1, 42, '%', 20, 60), r('gap', 'Vão entre fios', 'Gap between threads', 0, 90, 1, 30, '%', 15, 50), r('knot', 'Pontos no cruzamento', 'Dots at crossings', 0, 100, 1, 50, '%', 20, 80), r('mixed', 'Cores por área', 'Colors per area', 0, 100, 1, 70, '%', 40, 100), r('pale', 'Fio claro', 'Light threads', 0, 100, 1, 20, '%', 0, 40), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 g=G(vec2(uv.x,1.-uv.y),$count), c=floor(g), f=g-c; vec2 at=iG(c+.5,$count); vec4 A=cutUp(at,$seed+2.3,$zones,1.6); float zc=hash(vec2(A.z,1.)); vec2 bnd=vec2(floor(c.x/(3.+floor(hash(vec2(floor(c.x/40.),$seed))*14.))),floor(c.y/(4.+floor(hash(vec2(floor(c.y/30.),$seed))*12.)))); float hx=hash(vec2(c.x,$seed)), hy=hash(vec2(c.y,$seed+5.)); float M=$mixed*.01; float kx=fract(zc*M*3.7+hash(vec2(bnd.x,$seed+7.))*(1.15-M)+.34*step(.72,hx)), ky=fract(zc*M*5.1+.41+hash(vec2(bnd.y,$seed+8.))*(1.15-M)+.29*step(.7,hy)); vec3 X,Y; if($from<.5){ vec3 P=pic(vec2(at.x,1.-at.y),lod($count*.3)); X=P*(.72+.7*hx); Y=mix(P,pal(ky),.45); } else { X=pal(kx); Y=pal(ky); }
          float L=$pale*.01; if(fract(hx*7.7)<L) X=uRamp[uRn-1]; if(fract(hy*9.1)<L) Y=uRamp[uRn-1]; float w=$gap*.01; bool up=f.x>w*(.5+.9*fract(hx*31.)); bool lie=f.y>w; float den=$across*.01*(.35+1.3*hash(vec2(A.z,4.))); bool row=fract(hy*13.3)<den; vec3 o=uBg; if(up) o=X; if(row&&lie&&(mod(c.x+floor(hy*4.),2.)<.5||hash(vec2(bnd.x,hy))<.4)) o=Y; if(row&&hash(c+$seed)<$knot*.0045) o=hash(c+3.)<.5?uBg:pal(hash(c+9.)); return vec4(o,1.); }`,
    },
    {
      id: 'emberland', g: 'light', n: ['Relevo em brasa', 'Ember relief'],
      p: [
        n('count', 'Camadas', 'Layers', 1, 9, 1, 3, 2, 5), r('tall', 'Altura', 'Height', 5, 200, 1, 80, '%', 40, 130), r('rough', 'Serrilhado', 'Jaggedness', 0, 200, 1, 80, '%', 30, 130), r('fall', 'Brasa que escorre', 'Falling glow', 0, 200, 1, 100, '%', 60, 160), r('threads', 'Fios', 'Threads', 0, 100, 1, 40, '%', 15, 70), r('grain', 'Grão', 'Grain', 0, 300, 1, 90, '%', 40, 160), r('step', 'Pixel na borda', 'Pixel edge', 0, 100, 1, 25, '%', 0, 60), n('order', 'Troca de cores', 'Color swap', 0, 24, 1, 0), from(1), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ float PX=mix(900.,70.,$step*.01); float x=floor(uv.x*PX)/PX, y=1.-uv.y; vec3 o=heat(.22+.5*smoothstep(0.,1.,noise(vec2(uv.x*2.+$seed,y*2.4))*.8+.25*y)); if($from<.5) o=mix(vec3(0.),heat(lum(pic(uv,3.))),.9); float glow=0.; for(int l=0;l<9;l++){ if(float(l)>=$count) break; float f=float(l), k=$seed*3.1+f*11.; float h=.18+f*(.74/$count)+.2*$tall*.01*(noise(vec2(x*2.3+ (uMv>0.?.15*sin(uPh+f):0.),k))-.5)*2.; h+=$tall*.0011*(noise(vec2(x*9.,k+3.))-.5)*60.*.012*$rough*.03+$rough*.0009*(noise(vec2(x*48.,k))-.5)+$rough*.0006*(hash(vec2(x*PX,k))-.5); if(y<h) continue; float d=y-h; float th=mix(1.,.55+.9*hash(vec2(floor(uv.x*uRes.x/max(1.,uU*1.4)),k)),$threads*.01); float t=exp(-d*(9.-3.5*$fall*.01)*th*1.15); float base=.16+.3*noise(vec2(uv.x*1.7+k,d*3.)); if($from<.5) base=lum(pic(uv,1.))*.95; o=heat(clamp(mix(base,1.02,$from<.5?t*t:t),0.,1.)); }
          float gr=hash(floor(uv*uRes/max(1.,uU*.9))+$seed)-.5; float m=lum(o); o=mix(o,heat(clamp(m+gr*$grain*.006,0.,1.)),.5*min(1.,$grain*.01)); return vec4(o+grit(uv)*$grain*.0012,1.); }`,
    },
    {
      id: 'patches', g: 'image', n: ['Retalhos de cor', 'Color patches'],
      p: [
        n('count', 'Quadrados no lado maior', 'Squares on the long side', 2, 60, 1, 8, 5, 14), r('amt', 'Quantos mudam', 'How many change', 0, 100, 1, 24, '%', 10, 45), r('near', 'Juntos', 'Clustered', 0, 100, 1, 60, '%', 20, 90), s('how', 'Troca', 'Swap', [['Fundo e desenho', 'Background and drawing'], ['Só o fundo', 'Background only'], ['Só o desenho', 'Drawing only']], 0), r('cut', 'Onde separa claro de escuro', 'Light and dark threshold', 5, 95, 1, 50, '%', 35, 65), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec3 o=SL(uv,0.).rgb; vec2 g=G(vec2(uv.x-.5,.5-uv.y),$count)+$count*.5, c=floor(g); float h=h2(c,$seed); float v=mix(h,1.-smoothstep(.2,.8,noise(c*.42+$seed))*.8-h*.2,$near*.01); if(uMv>0.) v=fract(v+.12*sin(uPh+h*TT)*step(.7,h)); if(v>$amt*.0135) return vec4(o,1.); int N=max(1,uPn); int a=int(h2(c,$seed+3.)*.9999*float(N)), b=int(h2(c,$seed+6.)*.9999*float(N)); if(a==b) b=(a+1)%N; float t=smoothstep($cut*.01-.06,$cut*.01+.06,lum(o)); bool dark=lum(uBg)<.5; vec3 A=$how>1.5?uBg:uPal[a], B=$how>.5&&$how<1.5?uRamp[dark?uRn-1:0]:uPal[b]; return vec4(dark?mix(A,B,t):mix(B,A,t),1.); }`,
    },
    {
      id: 'inkmaps', g: 'kata', n: ['Mapas de pixel', 'Pixel maps'],
      p: [
        n('panels', 'Quadros', 'Panels', 1, 8, 1, 3, 1, 4), n('count', 'Pixels no lado maior', 'Pixels on the long side', 30, 500, 1, 200, 130, 280), r('size', 'Tamanho do desenho', 'Pattern size', 10, 400, 1, 100, '%', 60, 180), r('bend', 'Distorção', 'Distortion', 0, 300, 1, 120, '%', 50, 200), r('fill', 'Quanto preenche', 'Coverage', 5, 95, 1, 50, '%', 38, 62), r('dots', 'Pontilhado', 'Dots', 0, 100, 1, 60, '%', 20, 90), r('gap', 'Espaço entre quadros', 'Gap between panels', 0, 60, 1, 6, '%', 0, 14), from(1), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ vec2 n2=$panels<1.5?vec2(1.):vec2($panels,max(1.,floor($panels*uRes.y/uRes.x+.5))); vec2 g=vec2(uv.x,1.-uv.y)*n2, b=floor(g), f=g-b; float id=b.x+b.y*7.; float w=$gap*.004; if($panels>1.5&&(min(f.x,1.-f.x)<w||min(f.y,1.-f.y)<w*n2.y/n2.x*uRes.x/uRes.y)) return vec4(uBg,1.); vec2 c=floor(G(vec2(uv.x,1.-uv.y),$count)); float k=$panels<1.5?floor($seed*.37):floor(hash(vec2(id,$seed))*97.); int kind=int(mod(id+floor($seed),4.)); vec2 q=c/$count*(9./max(.1,$size*.01))*(.8+.5*hash(vec2(id,2.)))+k; vec2 tm=uMv>0.?.35*vec2(cos(uPh),sin(uPh)):vec2(0.); float B=$bend*.01; q+=B*.9*vec2(noise(q*.7+3.+tm),noise(q*.7+9.-tm)); vec3 A=pal((b.x+b.y*n2.x+floor($seed)+.5)/float(max(1,uPn))), C=mod(b.x+b.y+$seed,2.)<.5?uBg:hash(vec2(id,$seed+4.))<.5?uRamp[uRn-1]:pal((b.x+b.y*n2.x+floor($seed)+2.5)/float(max(1,uPn))); if(distance(A,C)<.12) C=uBg; float v; if($from<.5) v=lum(pic(uv,2.)); else v=kind==1?noise(floor(c/3.)*1.7+k)*.99:kind==3?fract(noise(q*.8)*5.):noise(q)*.65+noise(q*2.1)*.35;
        float F=$fill*.01; float on=step(F,v); if(kind==1){ vec2 m=mod(c,3.); on=step(F,$from<.5?mix(hash(floor(c/3.)+k),lum(pic((floor(uv*uRes.xy/(uRes.x/$count*3.))+.5)*(uRes.x/$count*3.)/uRes.xy,1.)),.72):hash(floor(c/3.)+k)); if(on>.5&&m.x==1.&&m.y==1.&&hash(floor(c/3.)+k+4.)<$dots*.01) on=0.; } else { float e=abs(v-F); if(on<.5&&e<.16*$dots*.012) on=weaveAt(c,.5,0)*step(.5,mod(c.y,2.)); if(kind==2&&on<.5&&(mod(c.x,4.)<1.&&mod(c.y,4.)<1.)&&$dots>5.) on=1.; if(kind==3) on=step(fract($from<.5?v*4.+noise(q*.4)*.4:noise(q*.8)*5.),.5); } return vec4(mix(C,A,on),1.); }`,
    },
    {
      id: 'leadglass', g: 'kata', n: ['Vitral geométrico', 'Leaded glass'],
      p: [
        s('form', 'Desenho', 'Drawing', [['Rosácea', 'Rosette'], ['Portal', 'Archway'], ['Cruzado', 'Crossed'], ['Da foto', 'From the photo']], 0), n('rings', 'Círculos', 'Circles', 1, 8, 1, 5, 3, 7), n('rays', 'Raios', 'Rays', 0, 12, 1, 1, 0, 3), r('wavy', 'Ondas na borda', 'Scalloped edges', 0, 100, 1, 45, '%', 20, 80), n('waves', 'Quantas ondas', 'How many waves', 3, 60, 1, 26, 14, 40), r('frame', 'Moldura', 'Frame', 0, 40, 1, 14, '%', 6, 20), r('size', 'Tamanho', 'Size', 30, 250, 1, 100, '%', 80, 130), r('line', 'Contorno', 'Outline', 0, 100, 1, 18, '%', 10, 40), r('pale', 'Peças claras', 'Pale pieces', 0, 100, 1, 34, '%', 15, 50), d(),
      ],
      glsl: `float lgS(float d, inout float id, inout float ln, float k, float px){ id+=step(d,0.)*k; ln=min(ln,abs(d)/px); return d; }
        vec4 fx(vec2 uv){ float mn=min(uRes.x,uRes.y); vec2 p=(uv-.5)*uRes/mn/($size*.01); float px=1./(mn*$size*.01); vec2 H=uRes/mn*.5/($size*.01); vec2 q=abs(p); float id=0., ln=1e3; float W=$wavy*.00042, sp=uMv>0.?uPh:0.; float fr=$frame*.005; vec2 I=H-fr;
        if(fr>0.&&(q.x>I.x||q.y>I.y)){ float s=max(q.x-I.x,q.y-I.y); float a=q.x-I.x>q.y-I.y?q.y:q.x; float L=max(I.x,I.y); lgS(-(q.x-I.x-(q.y-I.y)),id,ln,1.,px); lgS(s-fr*.42,id,ln,2.,px); float t=a/L*4.; id+=4.*floor(t*.5)+31.; ln=min(ln,abs(fract(t*.5+.5)-.5)/2.*L/px); }
        else { float a=atan(q.y,q.x+1e-6); float k=1.; vec2 c0=$form>.5&&$form<1.5?vec2(0.,.1):vec2(0.);
          for(int i=0;i<8;i++){ if(float(i)>=$rings) break; float f=(float(i)+.7)/$rings; float R=.47*f+.03*sin(f*9.+$seed); bool wv=mod(float(i)+floor($seed),2.)>.5; vec2 z=p-c0; if($form<.5&&i%2==1) z=vec2(p.x,q.y-.2*(1.-f*.4)); if($form>.5&&$form<1.5&&i>0){ z.y=z.y<0.?min(0.,z.y+.30*f):z.y; } if($form>1.5&&$form<2.5){ z=q-vec2(.26,.0)*float(i%2)-vec2(0.,.24)*float((i/2)%2); } float A=atan(z.y,z.x+1e-6); float w=wv?W*(.4+f)*abs(sin(A*$waves*.5+sp*(i%4<2?1.:-1.))):0.; lgS(length(z)-R+w,id,ln,k,px); k*=2.; }
          vec2 e=q-vec2(I.x*.62,I.y*.66); float s1=length(e)-.14, s2=length(e)-.055; lgS(s1,id,ln,257.,px); lgS(s2,id,ln,513.,px);
          float wall=q.x-I.x*.8+W*1.4*sin(q.y*$waves*1.6+sp); lgS(-wall,id,ln,1027.,px); lgS(-(q.x-I.x*.92),id,ln,67.,px); lgS(-(q.y-I.y*.86+W*1.4*sin(q.x*$waves*1.6+1.5)),id,ln,2051.,px);
          if($rays>.5){ float n=$rays*2.; float t=a/(1.570796)*n*.5; vec2 dr=normalize(I); float across=abs(q.x*dr.y-q.y*dr.x); lgS(across-.028,id,ln,4099.,px); id+=floor(t)*131.; float bw=abs(fract(t+.5)-.5)/n*3.14159*length(p); ln=min(ln,bw/px); } id+=p.y>0.?($form>.5&&$form<1.5?9001.:0.):0.; if($form>2.5) id+=floor(lum(pic(uv,3.))*4.)*77.; }
        float h=hash(vec2(id*.137+1.,$seed+id*.011)); vec3 col=hash(vec2(id*.31+4.,$seed+9.))<$pale*.01?uBg:pal(h); if($form>2.5){ float k=lum(pic(uv,2.)), far=lum(pic(uv,6.)); k=clamp((k-.5)*1.4+.5+(k-far)*.8,0.,.999); vec3 T=uRamp[int(k*float(uRn))]; col=h<.16?mix(T,pal(h*6.),.75):T; } // da foto: o claro e escuro manda, o caco só varia a cor
 float w=max(.5,$line*$line*.0000045/px); float A=1.-smoothstep(w-.6,w+.6,ln); if($line>0.) col=mix(col,uRamp[lum(uBg)<.5?uRn-1:0],A); return vec4(col,1.); }`,
    },
    {
      id: 'glints', g: 'light', n: ['Pontos de luz', 'Light cells'],
      p: [
        n('count', 'Colunas', 'Columns', 3, 160, 1, 40, 14, 70), r('tall', 'Comprimento', 'Length', 20, 3000, 5, 100, '%', 60, 700), r('lit', 'Quantos acendem', 'How many light up', 0, 100, 1, 26, '%', 12, 60), r('soft', 'Desfoque', 'Blur', 0, 100, 1, 10, '%', 0, 80), r('bunch', 'Em grupos', 'In clusters', 0, 100, 1, 50, '%', 10, 90), r('vary', 'Variar tamanho', 'Size variation', 0, 100, 1, 60, '%', 20, 100), r('print', 'Falha de impressão', 'Broken print', 0, 100, 1, 0, '%', 0, 60), r('base', 'Mostrar a foto atrás', 'Photo behind', 0, 100, 1, 0, '%', 0, 60), d(),
      ],
      glsl: `vec4 fx(vec2 uv){ bool dark=lum(uBg)<.5; vec3 o=mix(uBg,SL(uv,0.).rgb,$base*.01); float asp=uRes.y/uRes.x; vec2 P=vec2(uv.x,(1.-uv.y)*asp); float so=$soft*.01;
        for(int L=0;L<3;L++){ float fl=float(L); float n=$count*mix(1.,fl<.5?1.:fl<1.5?.5:2.,$vary*.01); float q=max(.2,$tall*.01)*(fl>1.5?1.6:1.); vec2 g=P*vec2(n,n/q); float col=floor(g.x); float sp=.4+1.2*hash(vec2(col,fl+$seed)); g.y+=hash(vec2(col,fl*3.+$seed+1.))*7.; float beat=0.; if(uMv>0.){ if($tall>220.) g.y+=(hash(vec2(col,fl+2.))<.5?1.:-1.)*uPh/TT*6.; beat=1.; }
          for(int k=-1;k<=1;k++) for(int m=-1;m<=1;m++){ vec2 c=vec2(col+float(m),floor(g.y)+float(k)); if(m!=0&&so<.02) continue; vec2 id=c; if(beat>.5&&$tall>220.) id.y=mod(c.y,6.); float grp=noise(id*vec2(.21,.21*q)/(.6+fl*.3)+$seed+fl*5.); float h=hash(id+vec2(fl*17.,$seed)); float lit=$lit*.01*mix(1.,smoothstep(.42,.68,grp)*2.4,$bunch*.01); if(beat>.5&&$tall<=220.) h=fract(h+.18*sin(uPh+TT*hash(id+3.))*.5); if(h>lit) continue; vec2 z=(g-c-.5); if(m!=0||k!=0||so>.02){} vec2 hw=vec2(.5)*mix(1.,.35+.9*hash(id+7.),$vary*.006); vec2 dd=abs(z)-hw; float a=so<.02?step(max(dd.x,dd.y),0.):(1.-smoothstep(-so*.5,so*.6,dd.x))*(1.-smoothstep(-so*.7,so*.9,dd.y)); if($print>0.) a*=step(hash(floor(vec2(P.x*n*2.,P.y*n*9.))+$seed),1.-$print*.008*smoothstep(0.,.5,abs(z.y)+.1)); vec3 C=pal(hash(id+vec2(11.,$seed)))*(dark?.55+.6*hash(id+5.):1.); o=dark?o+C*a*(1.-o*.4):mix(o,C,a*.86); } }
        return vec4(clamp(o,0.,1.),1.); }`,
    },
  ].map(make);
};
