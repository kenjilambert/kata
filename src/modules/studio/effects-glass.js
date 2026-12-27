// Vidro com luz: a pessoa olha a foto através de um vidro com relevo, e o mouse
// muda o ponto de vista. O raio dobra em cada gominho e anda até o fundo: o que
// encosta no vidro fica nítido e parado, o que está longe borra e desloca. O
// brilho é o reflexo de uma lâmpada, por isso corre pro lado contrário.
// `light` diz ao Studio quais controles seguem o mouse; ficam na receita.
export const GLASS = ({ r, n, s, b }) => [
  {
    id: 'litglass', g: 'light', n: ['Vidro com luz', 'Lit glass'], icons: true, mip: true, light: ['ex', 'ey', 'follow'],
    p: [
      s('kind', 'Relevo', 'Relief', [['Martelado', 'Hammered'], ['Canelado', 'Fluted'], ['Bloquinhos', 'Blocks'], ['Chuva', 'Rain'], ['Formas do Kata', 'Kata shapes']], 0),
      r('size', 'Tamanho do relevo', 'Relief size', 1, 400, 1, 14, '', 7, 60),
      r('amt', 'Fundura do relevo', 'Relief depth', 0, 400, 1, 100, '%', 50, 180),
      r('blur', 'Embaçado', 'Frost', 0, 300, 1, 60, '%', 15, 90),
      r('deep', 'Distância do fundo', 'Background distance', 0, 300, 1, 100, '%', 50, 160),
      s('near', 'Encosta no vidro', 'Touches the glass', [['Automático', 'Automatic'], ['Embaixo', 'Bottom'], ['O centro', 'Center'], ['Os claros', 'Lights'], ['Os escuros', 'Darks'], ['Nada', 'Nothing']], 0),
      b('follow', 'O mouse muda o olhar', 'Mouse changes the view', 1),
      r('ex', 'Olhar, de lado', 'View, sideways', 0, 100, 0.1, 64, '%', 15, 85),
      r('ey', 'Olhar, de pé', 'View, up and down', 0, 100, 0.1, 62, '%', 15, 85),
      s('how', 'A luz anda', 'The light moves', [['Como reflexo', 'As a reflection'], ['Com o mouse', 'With the mouse']], 0),
      r('glow', 'Força da luz', 'Light strength', 0, 400, 1, 100, '%', 60, 160),
      r('spread', 'Tamanho da luz', 'Light size', 5, 300, 1, 55, '%', 35, 100),
      r('hard', 'Brilho duro', 'Hard shine', 0, 100, 1, 45, '%', 15, 90),
      r('dim', 'Escurecer longe da luz', 'Darken away from light', 0, 100, 1, 25, '%', 0, 60),
      r('wire', 'Tela de arame', 'Wire mesh', 0, 100, 1, 0, '%', 0, 60),
      s('tint', 'Cor da luz', 'Light color', [['Branca', 'White'], ['Clara do tema', 'Theme light'], ['Meio do tema', 'Theme middle']], 0),
    ],
    show: { ex: (v) => !v.follow, ey: (v) => !v.follow },
    glsl: `
float hgt(vec2 q){ int k=int(uP[0]);
  if(k==0) return noise(q)*.62+noise(q*2.3+7.)*.3+noise(q*.45+3.)*.35;
  if(k==1) return .5+.5*cos(q.x*3.14159);
  if(k==2){ vec2 f=abs(fract(q*.5)-.5)*2.; vec2 a=smoothstep(0.,.55,1.-f); return a.x*a.y; }
  if(k==3){ float o=0.; for(int i=0;i<2;i++){ vec2 z=q*(i==0?.42:.95)+float(i)*13.7, c=floor(z), f=fract(z); float R=.12+.3*hash(c+3.); if(hash(c+9.)<.25) continue; vec2 m=R+(1.-2.*R)*vec2(hash(c),hash(c+5.)); vec2 d=(f-m)*vec2(1.,.82); o=max(o,sqrt(max(0.,1.-dot(d,d)/(R*R)))*R*(i==0?2.4:1.1)); } return o; }
  vec2 z=q*.25, c=floor(z); int L=int(hash(c)*float(max(1,uIn))); return smoothstep(uCov[L]+.16,uCov[L]-.16,icon(rot(floor(hash(c+4.)*4.)*1.5707963)*(fract(z)-.5)*1.16+.5,L))*1.6; }
// de 0 (encosta no vidro) a 1 (lá no fundo). No automático, o que tem cor
// diferente do resto da foto, e o que está embaixo, conta como perto
float farOf(vec2 u,vec2 A){ int w=int(uP[5]); if(w==5) return 1.; if(w==1) return smoothstep(.02,.75,u.y); if(w==2) return smoothstep(.08,.55,length((u-.5)*A));
  vec3 a=SL(u,5.5).rgb; float l=lum(a); if(w==3) return smoothstep(.75,.3,l); if(w==4) return smoothstep(.25,.7,l);
  return 1.-clamp(smoothstep(.06,.5,distance(a,SL(vec2(.5),12.).rgb))*.65+(1.-smoothstep(0.,.6,u.y))*.45,0.,1.); }
vec4 fx(vec2 uv){
  float M=max(uRes.x,uRes.y); vec2 A=uRes/M, p=uv*A; float s=uP[1]*.0009, k=uP[2]*.01;
  vec2 q=p/s; float e=max(.09,1./(s*M)); vec2 g=vec2(hgt(q+vec2(e,0.))-hgt(q-vec2(e,0.)),hgt(q+vec2(0.,e))-hgt(q-vec2(0.,e)))/(2.*e);
  vec2 eye=vec2(uP[7]*.01-.5,.5-uP[8]*.01)+uMv*.3*vec2(cos(uPh),sin(uPh));
  vec3 N=normalize(vec3(-g*k*.5,1.)), V=normalize(vec3((eye+.5)*A-p+eye*.5,1.15)); float nv=max(.12,dot(N,V));
  // o raio entra no vidro, dobra e anda até o fundo
  vec3 T=refract(-V,N,.68); vec2 way=T.xy/max(.2,-T.z); vec3 T0=refract(vec3(0.,0.,-1.),N,.68); vec2 bump=T0.xy/max(.2,-T0.z);
  float D=uP[4]*.0018, f0=farOf(uv,A); vec2 u0=clamp((p-eye*D*f0)/A,0.,1.); float far=mix(f0,farOf(u0,A),.6);
  vec2 at=(p-eye*D*far*1.1+bump*(min(s,.05)*.9+D*far*.35)+(way-bump)*D*far*.12)/A; at=mix(vec2(.5),at,1.-D*.35);
  float R=uP[3]*.00045*(.1+.9*far)*(.55+.45/nv), a0=hash(floor(uv*uRes))*6.28, lod=R<.0004?0.:max(0.,log2(R*M*.42)); vec3 c=vec3(0.), sum=vec3(0.); vec2 bow=bump*.0035*k*(.3+far);
  for(int i=0;i<21;i++){ float f=float(i)+.5,a=f*2.39996+a0,t=float(i%3)-1.; vec3 m=vec3(max(0.,t)+.25,1.25-abs(t),max(0.,-t)+.25); c+=m*SL(at+(vec2(cos(a),sin(a))*sqrt(f/21.)*R+bow*t)/A,lod).rgb; sum+=m; } c/=sum;
  float l0=lum(SL(uv,5.).rgb), z=uP[11]*.01; vec2 lp=(uP[9]<.5?vec2(.5)-eye*1.25+vec2(0.,.12):vec2(.5)+eye)*A, d=lp-p; float r=length(d);
  vec3 L=normalize(vec3(d,.12+.25*z)), H=normalize(L+vec3(0.,0.,1.)); float near=exp(-r*r/(z*z*.32)), sp=pow(max(dot(N,H),0.),mix(5.,110.,pow(uP[12]*.01,1.5))), df=max(dot(N,L),0.), fr=.04+.96*pow(1.-nv,5.);
  if(uP[14]>0.){ vec2 y=abs(fract(p*34.)-.5); float m=max(smoothstep(.435,.465,y.x),smoothstep(.435,.465,y.y)); c=mix(c,mix(vec3(.09),vec3(.82),clamp(near*1.2+.25*l0,0.,1.)),m*uP[14]*.0075); }
  c*=1.+dot(g,normalize(d+1e-4))*k*.07; c*=1.-uP[13]*.0085*(1.-near);
  int w=int(uP[15]); vec3 lc=w==0?vec3(1.,.985,.95):uRamp[w==1?max(0,uRn-1):max(0,uRn-1)/2+min(1,uRn/3)]*1.05; float o=(sp*(.95*near+.05)+df*near*.2+fr*near*1.4)*uP[10]*.01;
  return vec4(clamp(c+(1.-c*.75)*lc*o,0.,1.),1.); }`,
  },
];
