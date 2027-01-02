// Quatro efeitos que nasceram da abertura do Kata: quadrados grandes, formas
// simples e as cores do tema. O formato é o mesmo de effects.js.
const MIR = `vec4 MR(vec2 u,float l){ return SL(1.-abs(mod(u,2.)-1.),l); }
`;
const TONE = `vec3 toneR(float t){ return uRamp[int(clamp(t,0.,.999)*float(max(1,uRn)))]; }
`;
const COLORS = ['Cores', 'Colors', [['Do tema', 'Theme'], ['Da foto', 'Photo']], 0];

export const MURAL = ({ r, n, s, d }) => [
  {
    id: 'mural', g: 'kata', n: ['Mural', 'Mural'], mip: true, ramp: 'order',
    p: [n('n', 'Quadrados', 'Squares', 2, 60, 1, 9, 5, 16), n('k', 'Linhas em cada um', 'Lines in each', 1, 24, 1, 6, 4, 9), r('con', 'Contraste', 'Contrast', 20, 400, 5, 150, '%', 100, 220), s('col', ...COLORS), d()],
    glsl: `${TONE} float pat(int m,vec2 f,float k){ vec2 q=abs(f-.5), h=abs(fract(f*k)-.5);
        if(m==0) return abs(fract((f.x+f.y)*k*.5)*2.-1.); if(m==1) return abs(fract(length(q)*k)*2.-1.); if(m==2) return length(h)*1.38;
        if(m==3) return abs(fract(max(q.x,q.y)*k)*2.-1.); if(m==4) return abs(fract(f.y*k*.6+sin(f.x*6.2831853)*.32)*2.-1.); if(m==5) return h.x+h.y; return abs(fract(length(f)*k*.6)*2.-1.); }
      vec4 fx(vec2 uv){ float M=max(uRes.x,uRes.y), z=uP[0]; vec2 g=Q(uv)*z, id=floor(g), f=g-id; float t=uMv>0.?mod(floor(uPh/6.2831853*4.+hash(id+3.)),4.):0.; float h=hash(id*1.3+uP[4]+t*7.);
        vec3 a=SL(iQ((id+.5)/z),log2(M/z)).rgb; float A=lum(a), l=lum(SL(uv,max(0.,log2(M/z/uP[1])-1.)).rgb); l=clamp((l-.5)*uP[2]*.01+.5,.03,.97);
        if(h<.5) f.x=1.-f.x; float T=pat(int(fract(h*13.7)*7.),f,uP[1]); float e=uP[1]*z/M*1.5; float w=smoothstep(-e,e,l-T); float j=fract(h*5.3);
        vec3 lo=int(uP[3])==1?a*.4:toneR(A*.3+j*.3), hi=int(uP[3])==1?mix(a,vec3(1.),.3)*1.1:toneR(.62+A*.2+j*.3-.1); return vec4(clamp(mix(lo,hi,w),0.,1.),1.); }`,
  },
  {
    id: 'plates', g: 'kata', n: ['Placas que viram', 'Flipping plates'], ramp: 'order',
    p: [n('n', 'Placas', 'Plates', 2, 80, 1, 10, 5, 20), r('amt', 'Quantas viram', 'How many flip', 0, 100, 1, 55, '%', 25, 80), r('open', 'Flip', 'Flip', 0, 200, 1, 100, '%', 50, 170), s('dir', 'Direção', 'Direction', [['Horizontal', 'Horizontal'], ['Vertical', 'Vertical'], ['As duas', 'Both']], 0), r('shade', 'Sombra', 'Shade', 0, 100, 5, 40, '%', 10, 70), d()],
    glsl: `${TONE} vec4 fx(vec2 uv){ float z=uP[0]; vec2 g=Q(uv)*z, id=floor(g), f=g-id-.5; float h=hash(id+uP[5]), h2=hash(id*1.7+uP[5]+9.); if(h>uP[1]*.01) return S(uv);
        float a=h2*uP[2]*.0314159+TURN*(uPh+(id.x+id.y)*.35); float c=cos(a), k=max(.001,abs(c)); int D=int(uP[3]); bool up=D==1||(D==2&&h2>.5); vec2 q=f; if(up) q.y/=k; else q.x/=k; if(max(abs(q.x),abs(q.y))>.5) return vec4(uBg,1.);
        float sh=1.-uP[4]*.01*(1.-k)*.9; if(c>=0.) return vec4(S(iQ((id+.5+q)/z)).rgb*sh,1.);
        float R=float(max(1,uRn)), i=floor(fract(h*17.3)*R), o=mod(i+1.+floor(fract(h*31.7)*max(1.,R-1.)),R); int m=int(fract(h*7.9)*4.); vec2 b=abs(q); bool ink=m==0?length(q)<.5:m==1?b.x+b.y<.5:m==2?length(q+.5)<1.:q.x>q.y; return vec4(uRamp[int(ink?i:o)]*sh,1.); }`,
  },
  {
    id: 'spiral', g: 'dither', n: ['Espiral', 'Spiral'], mip: true, ramp: 'order',
    p: [n('n', 'Voltas', 'Turns', 5, 200, 1, 48, 28, 80), r('w', 'Espessura', 'Weight', 10, 200, 1, 100, '%', 70, 130), r('con', 'Contraste', 'Contrast', 20, 400, 5, 140, '%', 100, 220), n('arms', 'Linhas', 'Lines', 1, 12, 1, 1, 1, 4), s('col', ...COLORS)],
    glsl: `${TONE} vec4 fx(vec2 uv){ vec2 p=Q(uv); float M=max(uRes.x,uRes.y), N=uP[0]*1.4142; float x=length(p)*N-atan(p.y,p.x+1e-6)/6.2831853*uP[3]-TURN*uPh/6.2831853; vec3 c=SL(uv,max(0.,log2(M/N)-.6)).rgb; float l=clamp((lum(c)-.5)*uP[2]*.01+.5,0.,1.); bool pale=lum(uBg)>.5; if(pale) l=1.-l;
        float f=abs(fract(x)-.5)*2., e=N/M*2.; float k=smoothstep(-e,e,(.06+l*.9)*uP[1]*.01-(1.-f)); vec3 ink=int(uP[4])==1?c/max(.25,max(c.r,max(c.g,c.b))):toneR(pale?.66-l*.66:.34+l*.64); return vec4(mix(uBg,ink,k),1.); }`,
  },
  {
    id: 'fan', g: 'break', n: ['Leque', 'Fan'],
    p: [n('n', 'Fatias', 'Slices', 2, 120, 1, 14, 6, 28), r('amt', 'Offset', 'Offset', 0, 400, 1, 60, '%', 20, 140), r('turn', 'Rotação das fatias', 'Slice rotation', 0, 200, 1, 20, '%', 0, 80), s('kind', 'Modo', 'Mode', [['Sorteado', 'Random'], ['Um sim, um não', 'Every other']], 0), r('shade', 'Sombra', 'Shade', 0, 100, 5, 40, '%', 0, 60), d()],
    glsl: `${MIR} vec4 fx(vec2 uv){ vec2 p=Q(uv); float w=6.2831853/uP[0], a=atan(p.y,p.x+1e-6)+3.1415927, id=min(floor(a/w),uP[0]-1.), f=a/w-id; float h=int(uP[3])==1?mod(id,2.)*2.-1.:hash(vec2(id,uP[5]))*2.-1.; h*=1.+uMv*.8*sin(uPh+id*.9);
        float m=(id+.5)*w-3.1415927; vec2 q=rot(h*uP[2]*.01)*p+vec2(cos(m),sin(m))*h*uP[1]*.0032; float ed=f*w*length(p); return vec4(MR(iQ(q),0.).rgb*(1.-uP[4]*.01*exp(-ed*34.)),1.); }`,
  },
];
