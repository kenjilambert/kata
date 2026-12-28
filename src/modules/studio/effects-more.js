// Ajustes e efeitos que todo editor tem, e mais alguns do Kata. O formato é o
// mesmo de effects.js; quem chama entrega os construtores de controle.
import { CURVE } from './shaders.js';

const HUE = `
vec3 toH(vec3 c){ float x=max(c.r,max(c.g,c.b)),n=min(c.r,min(c.g,c.b)),d=x-n; float h=d<1e-4?0.:x==c.r?mod((c.g-c.b)/d,6.):x==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; return vec3(h/6.,d,x); }
vec3 turnH(vec3 c,float a){ vec3 k=vec3(.57735); return c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)); }
`;
export const CURVE_FLAT = [0, 25, 50, 75, 100, 0, 50, 100, 0, 50, 100, 0, 50, 100];

export const MORE = ({ r, n, s, b, d }) => {
  const pt = (k, name, en, def) => r(k, name, en, 0, 100, 1, def, '%', Math.max(0, def - 12), Math.min(100, def + 12));
  const hue = (k, a, e) => [r(k + 'h', `${a}: cor`, `${e}: hue`, -180, 180, 1, 0, '°', -40, 40), r(k + 's', `${a}: saturação`, `${e}: saturation`, -100, 200, 1, 0, '%', -30, 60), r(k + 'l', `${a}: luz`, `${e}: light`, -100, 100, 1, 0, '%', -20, 20)];
  const tone = (k, a, e) => [r(k + 'h', `${a}: cor`, `${e}: hue`, 0, 360, 1, k === 'a' ? 210 : k === 'm' ? 0 : 40, '°'), r(k + 's', `${a}: quanto`, `${e}: amount`, 0, 100, 1, k === 'm' ? 0 : 35, '%', 0, 60)];
  return [
    {
      id: 'cells', g: 'kata', n: ['Módulos da grade', 'Grid modules'], icons: true, ramp: 'order',
      p: [s('fill', 'Dentro do módulo', 'Inside the module', [['Misturado', 'Mixed'], ['Formas', 'Shapes'], ['Pedaços da foto', 'Photo pieces'], ['Cores', 'Colors']], 0), r('amt', 'Quantos módulos', 'How many modules', 0, 100, 1, 45, '%', 20, 75), r('zoom', 'Zoom do pedaço', 'Piece zoom', 20, 800, 1, 160, '%', 80, 320), r('size', 'Tamanho da forma', 'Shape size', 10, 200, 1, 100, '%', 70, 100), r('un', 'Módulos desiguais', 'Uneven modules', 0, 100, 1, 0, '%', 0, 80), b('out', 'Fundo entre os módulos', 'Background between modules'), b('turn', 'Girar formas', 'Turn shapes', 1), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d()],
      show: { zoom: (v) => v.fill === 0 || v.fill === 2, size: (v) => v.fill < 2, turn: (v) => v.fill < 2, order: (v) => v.fill !== 2 },
      glsl: `vec4 fx(vec2 uv){ vec4 c=cellAt(uv,uP[8],uP[4]*.01); if(c.x<0.) return vec4(uP[5]>.5?uBg:S(uv).rgb,1.);
        float t=uMv>0.?mod(floor(uPh/6.2831853*4.+hash(c.xy+9.)),4.):0.; vec2 id=c.xy+vec2(uP[8]*1.7,t*7.3); if(hash(id)*100.>=uP[1]) return vec4(S(uv).rgb,1.);
        int w=int(uP[0]); if(w==0) w=1+int(hash(id+5.)*2.999); vec2 z=cellSize();
        if(w==2){ vec2 o=floor(vec2(hash(id+11.),hash(id+17.))*uGr.xy); vec2 p=(uGr.z+o*(z+uGr.w)+z*.5+(c.zw-.5)*z*100./uP[2])/vec2(uRes.x/uRes.y,1.); return vec4(S(vec2(p.x,1.-p.y)).rgb,1.); }
        int n=max(1,uRn), a=int(hash(id+23.)*float(n)), e=int(mod(float(a)+1.+floor(hash(id+29.)*float(max(1,n-1))),float(n))); if(w==3) return vec4(uRamp[a],1.);
        int L=int(hash(id+31.)*float(max(1,uIn))); vec2 g=(c.zw-.5)*z/min(z.x,z.y)*100./uP[3]; g.y=-g.y; if(uP[6]>.5) g=rot(floor(hash(id+37.)*4.)*1.5707963)*g;
        float m=any(greaterThan(abs(g),vec2(.5)))?0.:smoothstep(uCov[L]+.004,uCov[L]-.004,icon(g+.5,L)); return vec4(mix(uRamp[a],uRamp[e],m),1.); }`,
    },
    {
      id: 'curve', g: 'image', n: ['Curvas', 'Curves'], ui: 'curve',
      p: [
        pt('p0', 'Preto', 'Black', 0), pt('p1', 'Sombras', 'Shadows', 20), pt('p2', 'Meio', 'Middle', 50), pt('p3', 'Claros', 'Highlights', 81), pt('p4', 'Branco', 'White', 100),
        ...[['r', 'Vermelho', 'Red'], ['g', 'Verde', 'Green'], ['b', 'Azul', 'Blue']].flatMap(([k, a, e]) => [pt(k + '0', `${a}: escuros`, `${e}: darks`, 0), pt(k + '1', `${a}: meio`, `${e}: middle`, 50), pt(k + '2', `${a}: claros`, `${e}: lights`, 100)]),
      ],
      glsl: `${CURVE}\n vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; return vec4(CURVES(c,uP,.01),1.); }`,
    },
    {
      id: 'hsl', g: 'image', n: ['Uma cor de cada vez', 'One color at a time'], pages: { n: 3, names: [['Verm.', 'Red'], ['Amar.', 'Yellow'], ['Verde', 'Green'], ['Azul', 'Blue'], ['Roxo', 'Purple']] },
      p: [...hue('r', 'Vermelhos', 'Reds'), ...hue('y', 'Amarelos', 'Yellows'), ...hue('g', 'Verdes', 'Greens'), ...hue('b', 'Azuis', 'Blues'), ...hue('m', 'Roxos', 'Purples')],
      glsl: `${HUE} vec4 fx(vec2 uv){ vec3 c=S(uv).rgb, h=toH(c); float k=smoothstep(.03,.2,h.y); vec3 a=vec3(0.); float at[5]; at[0]=0.; at[1]=.15; at[2]=.36; at[3]=.6; at[4]=.83; float w=0.; for(int i=0;i<5;i++){ float e=abs(fract(h.x-at[i]+.5)-.5); float m=smoothstep(.17,.03,e); w+=m; a+=m*vec3(uP[i*3],uP[i*3+1],uP[i*3+2]); }
        a/=max(1.,w); a*=k; c=turnH(c,radians(a.x)); float l=lum(c); c=mix(vec3(l),c,1.+a.y*.01); c=a.z>0.?mix(c,vec3(1.),a.z*.007):c*(1.+a.z*.0085); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'grade', g: 'image', n: ['Cor nas sombras e luzes', 'Color in shadows and lights'],
      p: [...tone('a', 'Sombras', 'Shadows'), ...tone('m', 'Meios-tons', 'Midtones'), ...tone('c', 'Luzes', 'Highlights'), r('bal', 'Onde muda', 'Balance', -100, 100, 1, 0, '%', -40, 40)],
      glsl: `vec3 hc(float h){ return clamp(abs(mod(h/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); } vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; float l=clamp(lum(c)-uP[6]*.003,0.,1.); vec3 a=hc(uP[0]),m=hc(uP[2]),h=hc(uP[4]); c+=(a-lum(a))*uP[1]*.0075*(1.-smoothstep(0.,.6,l)); c+=(m-lum(m))*uP[3]*.0075*(1.-abs(2.*l-1.)); c+=(h-lum(h))*uP[5]*.0075*smoothstep(.4,1.,l); return vec4(clamp(c,0.,1.),1.); }`,
    },
    {
      id: 'lut', g: 'image', n: ['Filtro de cor (.cube)', 'Color filter (.cube)'], lut: true,
      p: [r('amt', 'Força', 'Strength', 0, 200, 1, 100, '%', 60, 100)],
      // a tira tem 32 quadrados de 32 por 32: vermelho em x, verde em y, azul no número do quadrado
      glsl: `uniform sampler2D uL; uniform int uLutOn; vec3 lut(vec3 q,float z){ return textureLod(uL,vec2((q.r+.5+z*32.)/1024.,1.-(q.g+.5)/32.),0.).rgb; } vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; if(uLutOn==0) return vec4(c,1.); vec3 q=clamp(c,0.,1.)*31.; float z=floor(q.b); vec3 o=mix(lut(q,z),lut(q,min(31.,z+1.)),q.b-z); return vec4(clamp(mix(c,o,uP[0]*.01),0.,1.),1.); }`,
    },
    {
      id: 'mixer', g: 'image', n: ['Misturar canais', 'Mix channels'], pages: { n: 3, names: [['Verm.', 'Red'], ['Verde', 'Green'], ['Azul', 'Blue']] },
      p: [['r', 'Vermelho', 'Red'], ['g', 'Verde', 'Green'], ['b', 'Azul', 'Blue']].flatMap(([k, a, e]) => [['r', 'vermelho', 'red'], ['g', 'verde', 'green'], ['b', 'azul', 'blue']].map(([j, c, f]) => r(k + j, `${a} recebe ${c}`, `${e} gets ${f}`, -200, 200, 1, k === j ? 100 : 0, '%', k === j ? 40 : -40, k === j ? 120 : 80))).concat(b('mono', 'Preto e branco', 'Black and white')),
      glsl: `vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; vec3 o=vec3(dot(c,vec3(uP[0],uP[1],uP[2])),dot(c,vec3(uP[3],uP[4],uP[5])),dot(c,vec3(uP[6],uP[7],uP[8])))*.01; if(uP[9]>.5) o=vec3(o.r); return vec4(clamp(o,0.,1.),1.); }`,
    },
    {
      id: 'swapc', g: 'image', n: ['Trocar uma cor', 'Replace a color'],
      p: [r('from', 'Cor de saída', 'From hue', 0, 360, 1, 5, '°'), r('to', 'Vira', 'Becomes', 0, 360, 1, 205, '°'), r('tol', 'Alcance', 'Range', 1, 180, 1, 40, '°', 20, 70), r('soft', 'Maciez', 'Softness', 0, 100, 1, 40, '%', 20, 70), r('sat', 'Saturação', 'Saturation', -100, 200, 1, 0, '%', -20, 60), r('light', 'Luz', 'Light', -100, 100, 1, 0, '%', -20, 20)],
      glsl: `${HUE} vec4 fx(vec2 uv){ vec3 c=S(uv).rgb,h=toH(c); float e=abs(fract(h.x-uP[0]/360.+.5)-.5)*360.; float m=(1.-smoothstep(uP[2]*(1.-uP[3]*.0099),uP[2]+.5,e))*smoothstep(.04,.16,h.y); vec3 o=turnH(c,radians(uP[1]-uP[0])+TURN*uPh); float l=lum(o); o=mix(vec3(l),o,1.+uP[4]*.01); o=uP[5]>0.?mix(o,vec3(1.),uP[5]*.007):o*(1.+uP[5]*.0085); return vec4(mix(c,clamp(o,0.,1.),m),1.); }`,
    },
    {
      id: 'limit', g: 'image', n: ['Só duas cores', 'Threshold'], ramp: 'order',
      p: [r('at', 'Corte', 'Cut', 0, 100, 1, 50, '%', 35, 65), r('soft', 'Maciez', 'Softness', 0, 100, 1, 3, '%', 0, 15), r('edge', 'Beirada tremida', 'Rough edge', 0, 100, 1, 0, '%', 0, 50), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), b('photo', 'Claro com a foto', 'Photo in the lights')],
      glsl: `vec4 fx(vec2 uv){ vec3 c=S(uv).rgb; float t=uP[0]*.01+(noise(uv*uRes/(uU*9.)+uMv*vec2(cos(uPh),sin(uPh))*2.)-.5)*uP[2]*.006; float s=.004+uP[1]*.004, k=smoothstep(t-s,t+s,lum(c)); return vec4(mix(uRamp[0],uP[4]>.5?c:uRamp[max(0,uRn-1)],k),1.); }`,
    },
    {
      id: 'bokeh', g: 'focus', n: ['Desfoque de lente', 'Lens blur'], mip: true,
      p: [r('amt', 'Força', 'Strength', 0, 100, 1, 40, '%', 20, 80), s('kind', 'Onde fica nítido', 'What stays sharp', [['Nada', 'Nothing'], ['No centro', 'Center'], ['Numa faixa', 'A band']], 1), r('size', 'Tamanho do foco', 'Focus size', 0, 100, 1, 25, '%', 10, 50), r('soft', 'Passagem', 'Falloff', 1, 100, 1, 40, '%', 20, 80), r('angle', 'Ângulo da faixa', 'Band angle', 0, 180, 1, 0, '°'), r('light', 'Pontos de luz', 'Light spots', 0, 100, 1, 40, '%', 10, 80), n('side', 'Lados da abertura', 'Aperture sides', 3, 9, 1, 6)],
      show: { size: (v) => v.kind > 0, soft: (v) => v.kind > 0, angle: (v) => v.kind === 2 },
      glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); int k=int(uP[1]); float d=k==0?1.:smoothstep(uP[2]*.005,uP[2]*.005+uP[3]*.006,k==1?length(p):abs((rot(radians(uP[4]))*p).y)); float R=uP[0]*.0011*d*(1.+.4*uMv*sin(uPh)); if(R<.0004) return vec4(S(uv).rgb,1.);
        float lod=max(0.,log2(R*max(uRes.x,uRes.y)*.16)); vec3 o=vec3(0.); float w=0., seg=6.2831853/max(3.,uP[6]); for(int i=0;i<72;i++){ float f=float(i)+.5,a=f*2.39996,r=sqrt(f/72.); float edge=cos(seg*.5)/cos(mod(a,seg)-seg*.5); vec3 c=SL(iQ(p+vec2(cos(a),sin(a))*r*edge*R),lod).rgb; float g=1.+pow(clamp(lum(c),0.,1.),6.)*uP[5]*.35; o+=c*g; w+=g; } return vec4(o/w,1.); }`,
    },
    {
      id: 'emboss', g: 'focus', n: ['Alto-relevo', 'Emboss'],
      p: [r('amt', 'Força', 'Strength', 0, 300, 1, 100, '%', 150, 300), r('size', 'Grossura', 'Thickness', 1, 24, 1, 3, 'px', 2, 7), r('angle', 'De onde vem a luz', 'Light angle', 0, 360, 1, 135, '°'), r('color', 'Cor da foto', 'Photo color', 0, 100, 1, 60, '%')],
      glsl: `vec4 fx(vec2 uv){ float a=radians(uP[2])+TURN*uPh; vec2 e=vec2(cos(a),sin(a))*uP[1]*uU*.5/uRes; float k=(lum(S(uv-e).rgb)-lum(S(uv+e).rgb))*uP[0]*.012; vec3 c=S(uv).rgb; return vec4(clamp(mix(vec3(.5),c,uP[3]*.01)+k,0.,1.),1.); }`,
    },
    {
      id: 'displace', g: 'bend', n: ['A foto empurra a foto', 'Photo pushes itself'], mip: true, second: true,
      p: [r('amt', 'Força', 'Strength', -400, 400, 1, 60, '%', 25, 140), r('size', 'Tamanho das ondas', 'Wave size', 1, 100, 1, 30, '%', 12, 60), r('angle', 'Direção', 'Direction', 0, 360, 1, 0, '°'), s('by', 'Pelo quê', 'Driven by', [['Claro e escuro', 'Light and dark'], ['Relevo', 'Slopes'], ['Cor', 'Color']], 1)],
      glsl: `vec3 PU(vec2 u,float l){ return uJOn>0?textureLod(uJ,u,l).rgb:SL(u,l).rgb; } vec4 fx(vec2 uv){ float l=log2(max(1.,uP[1]*uU*1.4)); vec2 e=exp2(l)*.7/uRes; vec3 c=PU(uv,l).rgb; int k=int(uP[3]); vec2 g; float a=radians(uP[2])+uMv*sin(uPh)*1.2; if(k==0) g=vec2(cos(a),sin(a))*(lum(c)-.5); else if(k==1) g=rot(a)*vec2(lum(PU(uv+vec2(e.x,0.),l))-lum(PU(uv-vec2(e.x,0.),l)),lum(PU(uv+vec2(0.,e.y),l))-lum(PU(uv-vec2(0.,e.y),l)))*2.; else g=rot(a)*(c.rg-c.b); return vec4(S(iQ(Q(uv)+g*uP[0]*.0024)).rgb,1.); }`,
    },
    {
      id: 'ripple', g: 'bend', n: ['Pedra na água', 'Ripples'],
      p: [r('amt', 'Força', 'Strength', 0, 400, 1, 50, '%', 20, 110), n('n', 'Quantas ondas', 'How many waves', 1, 60, 1, 9, 4, 18), r('fade', 'Some pra fora', 'Fades outward', 0, 100, 1, 40, '%'), r('shine', 'Brilho', 'Shine', 0, 100, 1, 30, '%', 0, 60)],
      glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float r=length(p); float w=r*uP[1]*12.566-TURN*uPh*2.; float k=exp(-r*uP[2]*.06); vec2 d=p/max(r,1e-3); vec3 c=S(iQ(p+d*sin(w)*uP[0]*.0004*k)).rgb; return vec4(clamp(c+cos(w)*k*uP[3]*.003,0.,1.),1.); }`,
    },
    {
      id: 'persp', g: 'bend', n: ['Virar em 3D', 'Tilt in 3D'],
      p: [r('x', 'Deitar', 'Tilt', -85, 85, 1, 35, '°', -50, 50), r('y', 'Virar', 'Turn', -85, 85, 1, -20, '°', -50, 50), r('z', 'Girar', 'Roll', -180, 180, 1, 0, '°', -25, 25), r('zoom', 'Zoom', 'Zoom', 10, 500, 1, 110, '%', 80, 170), s('out', 'Fora da folha', 'Outside', [['Repete', 'Repeats'], ['Cor de fundo', 'Background']], 0)],
      glsl: `vec4 fx(vec2 uv){ vec2 p=Q(uv); float a=radians(uP[0])+uMv*.35*sin(uPh),b=radians(uP[1])+uMv*.35*cos(uPh); vec3 d=normalize(vec3(p,1.3)); vec3 X=vec3(cos(b),0.,-sin(b)), Y=vec3(sin(a)*sin(b),cos(a),sin(a)*cos(b)), N=cross(X,Y); float t=N.z*1.3/dot(N,d); if(t<=0.) return vec4(uBg,1.); vec3 h=d*t-vec3(0.,0.,1.3); vec2 q=rot(radians(uP[2]))*vec2(dot(h,X),dot(h,Y))*100./uP[3]; vec2 u=iQ(q); if(uP[4]>.5&&any(greaterThan(abs(u-.5),vec2(.5)))) return vec4(uBg,1.); return vec4(S(u).rgb,1.); }`,
    },
    {
      id: 'leak', g: 'light', n: ['Luz que vaza', 'Light leak'], ramp: 'order',
      p: [r('amt', 'Força', 'Strength', 0, 200, 1, 70, '%', 40, 120), r('size', 'Tamanho', 'Size', 5, 200, 1, 60, '%', 30, 110), r('angle', 'Ângulo', 'Angle', 0, 360, 1, 30, '°'), n('order', 'Troca de cores', 'Color swap', 1, 24, 1, 1), d()],
      glsl: `vec4 fx(vec2 uv){ vec2 p=rot(radians(uP[2]))*Q(uv); float s=uP[4]*3.1, z=uP[1]*.01; vec2 m=uMv*vec2(cos(uPh),sin(uPh))*.35; vec3 o=vec3(0.); for(int i=0;i<3;i++){ float f=float(i); vec2 q=p-(vec2(hash(vec2(s,f)),hash(vec2(f,s+5.)))-.5)*1.2; float n=noise(q*vec2(1.4,4.)/z+m+f*9.); float k=smoothstep(.75*z,0.,abs(q.x+n*.28-.1))*(.45+.55*n); o=1.-(1.-o)*(1.-uRamp[int(mod(f+1.,float(max(1,uRn))))]*k); } vec3 c=S(uv).rgb; return vec4(1.-(1.-c)*(1.-clamp(o*uP[0]*.01,0.,1.)),1.); }`,
    },
  ];
};
