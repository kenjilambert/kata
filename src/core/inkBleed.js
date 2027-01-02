// Tinta vazando: cada cor da imagem é uma chapa separada, e cada uma entra no papel
// do seu jeito. Primeiro a separação (SPLIT: quanto de cada tinta cabe no ponto),
// depois a impressão (PRINT: a tinta se espalha, desfia, escurece na borda e soma
// com a de baixo). $nome é um controle; quem usa troca pelo lugar dele.
import { kMeansPalette } from './imagePalette.js';

export const MAX_INKS = 8;

const COMMON = `
#define IU (max(uRes.x,uRes.y)/1000.)
uniform vec3 uInkS[9],uInkO[9],uInkL[9]; uniform int uInkN,uInkSet; uniform sampler2D uPlA,uPlB;
float ivn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y)*2.-1.; }
const mat2 IR=mat2(.8,.6,-.6,.8);
float ifb(vec2 p,int n){ float s=0.,a=.5,t=0.; for(int i=0;i<6;i++){ if(i>=n) break; s+=a*ivn(p); t+=a; p=IR*p*2.03+17.7; a*=.56; } return s/t; }
float ifw(vec2 p){ float s=0.,a=.5,t=0.; for(int i=0;i<6;i++){ s+=a*ivn(p); t+=a; p=IR*p*1.93+11.3; a*=.72; } return s/t*1.25; }
float ibeat(float n){ return uMv>0.?floor(uPh/6.2831853*n):0.; }
`;

// uma chapa por canal. O canal já sai com a retícula escolhida
export const SPLIT = COMMON + `
vec3 ilab(vec3 c){ c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); vec3 l=pow(max(vec3(0.),mat3(.4122,.2119,.0883,.5363,.6807,.2817,.0515,.1074,.63)*c),vec3(.33333)); return mat3(.2105,1.978,.026,.7936,-2.4286,.7828,-.0041,.4506,-.8087)*l*vec3(1.,1.,1.); }
float inear(vec2 u,out int A,out int B,out float f){ vec3 L=ilab(textureLod(uT,clamp(u,.0005,.9995),0.).rgb); float a=9.,b=9.; A=0; B=0; for(int k=0;k<9;k++){ if(k>uInkN) break; float d=distance(L,uInkL[k]); if(d<a){ b=a; B=A; a=d; A=k; } else if(d<b){ b=d; B=k; } } f=b/max(1e-5,a+b); return a; }
float ishare(int i,vec2 u){ int A,B; float f, a=inear(u,A,B,f); if(a>.03){ vec2 e=max(1.5,1.7*IU)/uRes; for(int k=0;k<8;k++){ int A2,B2; float f2, q=float(k)*.7854; if(k>3&&a<.02) break; float a2=inear(u+e*(k<4?1.:2.)*vec2(cos(q*2.+.3),sin(q*2.+.3)),A2,B2,f2); if(a2<.03&&a2<a){ a=a2; A=A2; B=B2; f=f2; } } } return i==A?f:i==B?1.-f:0.; }
float iscreen(float f,vec2 uv,int i){ int K=int($screen+.5); if(K==0) return smoothstep(.44,.56,f); f=clamp((f-.07)/.86,0.,1.)*$tone*.01; if(f<=0.) return 0.; if(f>=1.&&K!=4) return 1.;
  float z=max(1.5,$cell*IU), e=1.2/z; vec2 P=uv*uRes/z; float sd=float(i)*13.7+$seed;
  if(K==1){ float t=hash(floor(P*1.)+sd)*.55+(ivn(P*.62+sd)*.5+.5)*.45; t=clamp((t-.5)*1.25+.5,0.,1.); return step(t,f); }
  P=rot(radians($sang+float(i)*(i==4?37.:29.)))*P; vec2 q=fract(P);
  float t=K==2?.5-.25*(cos(q.x*6.28318)+cos(q.y*6.28318)):K==3?abs(q.y*2.-1.):0.;
  if(K==4){ int I=int(mod($shape-1.+.5,float(max(1,uIn)))); float c=min(.8,uCov[I]); f*=1.6; f=f<=1.?f*c:mix(c,1.,min(1.,(f-1.)/.6)); t=icon(q,I); }
  return smoothstep(t-e,t+e,f); }
float iplate(int i,vec2 uv){ if(i>uInkN) return 0.; float a=float(i)*2.39996+$seed; vec2 o=vec2(cos(a),sin(a))*$off*(.55+.45*hash(vec2(float(i),$seed)))*IU/uRes; return iscreen(ishare(i,uv-o),uv-o,i); }
void main(){ int s=uInkSet*4; outC=vec4(iplate(s+1,vUv),iplate(s+2,vUv),iplate(s+3,vUv),iplate(s+4,vUv)); }`;

export const PRINT = COMMON + `
struct Plates{ vec4 a,b; };
Plates iget(vec2 u,float l){ Plates p; p.a=textureLod(uPlA,u,l); p.b=uInkN>4?textureLod(uPlB,u,l):vec4(0.); return p; }
// desfoque redondo: os toques caem como numa curva de sino, e dá de graça pra que lado a borda olha
void iblur(vec2 uv,float s,int n,out Plates m,out Plates gx,out Plates gy){ m.a=m.b=gx.a=gx.b=gy.a=gy.b=vec4(0.); float l=max(0.,log2(s*.62)); vec2 e=s/uRes; for(int i=0;i<24;i++){ if(i>=n) break; float k=(float(i)+.5)/float(n), a=float(i)*2.39996, r=sqrt(-2.*log(1.-k*.985)); vec2 d=vec2(cos(a),sin(a))*r; Plates t=iget(uv+d*e,l); m.a+=t.a; m.b+=t.b; gx.a+=t.a*d.x; gx.b+=t.b*d.x; gy.a+=t.a*d.y; gy.b+=t.b*d.y; } float q=1./float(n); m.a*=q; m.b*=q; }
// de quanto tem de tinta em volta pra distância até a borda, em pixels: positivo é dentro
vec4 idist(vec4 m,float s){ vec4 e=clamp(m,.004,.996); return log(e/(1.-e))*s*.6+(smoothstep(.985,1.,m)-1.+smoothstep(0.,.012,m))*max(60.,s*6.); }
// risquinhos soltos: devolve pra cada tinta quanto do risco pega neste ponto
vec4 ihair(vec2 P,vec4 E,float L,float amt,float sd,float w){ vec4 o=vec4(0.); float z=L*.85; vec2 c=floor(P/z); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) for(int k=0;k<2;k++){ vec2 g=c+vec2(x,y); vec2 s=g+float(k)*51.3+sd; float h=hash(s+3.1); if(h>amt) continue; vec2 m=(g+vec2(hash(s),hash(s+9.7)))*z; float a=hash(s+5.3)*3.14159, H=L*(.18+.5*hash(s+7.9)); vec2 d=vec2(cos(a),sin(a)), q=P-m; float t=clamp(dot(q,d),-H,H); q-=d*t; q+=vec2(-d.y,d.x)*sin(t/H*1.7+h*9.)*H*.06; float v=clamp(w*(1.15-.55*abs(t)/H)+.5-length(q),0.,1.); o=max(o,v*smoothstep(-L*(.25+.75*hash(s+2.2)),-L*.1*hash(s+4.4),E)); } return o; }
float icrease(vec2 p,float a,float sd){ p=rot(a+.5*ivn(p*.021+sd))*p; p+=vec2(ivn(p*.11+sd),ivn(p*.09+sd+5.))*3.; float n=1.-abs(ivn(p*vec2(.055,.33)+sd)); return pow(n,10.)*smoothstep(-.25,.45,ivn(p*vec2(.04,.09)+sd+31.)); }
vec4 ilash(vec2 P,vec4 E,vec4 nx,vec4 ny,float L,float amt,float sd,float w){ vec4 o=vec4(0.), ng=sqrt(nx*nx+ny*ny); nx/=ng+1e-5; ny/=ng+1e-5; float z=L*.5; vec2 c=floor(P/z); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=c+vec2(x,y), s=g+sd; if(hash(s+3.1)>amt) continue; vec2 m=(g+vec2(hash(s),hash(s+9.7)))*z, q=P-m; float lean=(hash(s+5.3)-.5)*1.1, len=L*(.25+.75*hash(s+6.1)*hash(s+2.2)), cl=cos(lean), sl=sin(lean);
  vec4 dx=-(nx*cl-ny*sl), dy=-(ny*cl+nx*sl); vec4 al=q.x*dx+q.y*dy, ac=q.x*dy-q.y*dx; ac+=E*E/L*(hash(s+8.8)-.5)*.7; vec4 t=clamp(-E/len,0.,1.);
  o=max(o,(1.-smoothstep(vec4(w*.4),vec4(w+.6),abs(ac)))*step(-len,E)*smoothstep(1.3*L,.8*L,abs(al))*(1.-t*.8)); } return o*(1.-smoothstep(vec4(-.5),vec4(1.),E))*smoothstep(.012,.05,ng); }
float iheight(vec2 p){ if($tooth>2.5) return ifb(vec2(p.x*.045+.5*ivn(p*.05),p.y*.34),4)*.95+ivn(p*1.2)*.12;
  if($tooth>1.5) return ifb(p*.5,2)*.22;
  if($tooth>.5){ vec2 q=p*.17+.45*vec2(ivn(p*.1),ivn(p*.1+9.)); return ivn(q*1.15)*.62+ivn(rot(.6)*q*2.3+3.)*.42+ivn(rot(1.3)*q*4.7+8.)*.2+ivn(p*1.5)*.07; }
  float y=ifb(p*.13,4)*.75+ivn(p*.55)*.16+ivn(p*1.3)*.09; y+=(icrease(p,.3,3.)+icrease(p,1.25,17.)+icrease(p,2.2,41.)+icrease(p*1.7,2.8,67.)*.7+icrease(p*1.9,.8,89.)*.7)*.3; return y; }
// papel molhado não é molhado por igual: umas partes puxam mais tinta que outras
float idamp(vec2 P,float u){ return $damp<=0.?0.:$damp*.01*smoothstep(-.35,.55,ifb(P/(150.*u)+$seed*5.1,3)); }
vec4 ilayer(vec4 D,vec4 Df,vec4 Dh,vec4 hx,vec4 hy,vec4 gx,vec4 gy,vec4 mh,vec4 far,vec4 mm,vec4 R,vec4 J,vec4 A,vec2 P,float sd,float u,out vec4 E){
  // o papel não chupa igual em todo lugar
  float lo=ifb(P/(9.*$grain*u+40.*u)+sd,3); vec4 sx=vec4(0.,31.,67.,113.)+sd;
  vec2 wp=P/($grain*u); vec4 w=vec4(ifw(wp+sx.x),ifw(wp+sx.y),ifw(wp+sx.z),ifw(wp+sx.w));
  vec4 G=sqrt(gx*gx+gy*gy)+1e-4; vec4 wl=vec4(ifb(P/($grain*u*7.)+sx.x+5.,3),ifb(P/($grain*u*7.)+sx.y+5.,3),ifb(P/($grain*u*7.)+sx.z+5.,3),ifb(P/($grain*u*7.)+sx.w+5.,3));
  vec2 sl=vec2(cos(radians($sdir)),-sin(radians($sdir))); vec4 face=clamp(-(gx*sl.x+gy*sl.y)/G,0.,1.)*smoothstep(0.,.25,G);
  float S=$slur*u; vec4 Re=R*clamp(1.+wl*$uneven*.012,-.5,2.4)+face*S*.55*(1.+wl*.9);
  vec4 rag=J*$rag*.01*((1.1*u+R*.62)*($screen>.5?min(1.,$cell*.05):1.))*(.25+1.35*smoothstep(-.2,.55,wl))+face*S*1.25; vec4 N=w*rag*1.5; float fl=2.2*(.75+$round*u+.5*u); E=max(D+Re+N,Df+min(Re,vec4(1.2*u))+clamp(N,vec4(-fl),vec4(fl))); float s=.55+$soft*u; { float dq=idamp(P,u); s+=(dq*2.4+dq*dq*7.)*u; } vec4 a=smoothstep(vec4(-s),vec4(s),E)*smoothstep(.004,.05,mm);
  // tinta no corpo: poça, mancha, borda que seca mais escura
  float rw=max(.6,$rimw*u); vec4 X=E/rw; vec4 d=vec4(1.);
  d*=1.+$rim*.011*clamp(1.5-$drink*.01,0.,1.5)*exp(-X*X*step(0.,X))*step(-.5,X)*smoothstep(0.,.2,G);
  d*=1.-$center*.0055*smoothstep(.62,1.,mh);
  float po=ifb(P/($poolw*u)+sd+3.,4), fine=ifb(rot(.35)*P/(vec2(9.,3.4)*u)+sd+8.,4), cot=ivn(P/(1.5*u)+sd);
  d*=exp($pool*.0115*(po+.5*ifb(P/($poolw*u*.28)+sd+21.,3))+$mot*.0095*(fine*.5+cot*.28+.35*ifb(P/(17.*u)+sd,3))+$press*.0105*ifb(P/(230.*u)+sd+70.,2));
  // onde faltou tinta
  float st=ifb(P/(2.6*u)+sd+44.,4)*.62+ifb(P/(46.*u)+sd+33.,3)*.75; d*=1.-.94*min(1.,$starve*.12)*smoothstep(.0,.16,st-(.62-.0062*$starve));
  a*=d*A;
  // luz de cor em volta
  a=max(a,$halo*.0052*A*pow(clamp(mh*1.25,0.,1.),vec4(1.15))*(1.+.25*fine));
  if($ghost>0.){ vec4 q=(E-N*.45+$ghostd*u)/max(.7,rw*.7); a=max(a,$ghost*.014*A*exp(-q*q)*(.65+.5*fine)); }
  if($hair>0.){ float L=$hairl*u; a=max(a,ilash(P,E,hx,hy,L,min(1.,$hair*.0034),sd,max(.32,.3*u))*A*J*min(1.,.5+$hair*.002)); }
  if($spat>0.) for(int k=0;k<2;k++){ float z=(k==0?15.:38.)*$spatw*.01*u; vec2 c=floor(P/z), f=P/z-c; for(int i=0;i<4;i++){ vec2 s2=c+vec2(float(i)*17.3+float(k)*91.,sd); float h=hash(s2), r=(.04+.26*pow(hash(s2+4.),3.)); vec2 o=vec2(r)+(1.-2.*r)*vec2(hash(s2+7.),hash(s2+8.)); float e=(r-length(f-o)+.03*ivn(f*9.+h*40.))*z; float q=clamp(e+.5,0.,1.)*step(h,min(.9,$spat*.006*pow(clamp(far[i]*2.2,0.,1.),.8)))*(1.-.35*smoothstep(0.,z*r,e)); a[i]=max(a[i],q*A[i]*1.05); } }
  return a; }
vec4 fx(vec2 uv){ float u=IU, sd=$seed*3.17+ibeat($redraw)*7.9; vec2 P=uv*uRes; float go=$grow*.01*step(1e-4,uMv), life=mix(1.,.5-.5*cos(uPh),go);
  vec4 Sa=vec4($s1,$s2,$s3,$s4)*.01, Sb=vec4($s5,$s6,$s7,$s8)*.01, Ja=vec4($h1,$h2,$h3,$h4)*.01, Jb=vec4($h5,$h6,$h7,$h8)*.01, Aa=vec4($a1,$a2,$a3,$a4)*$ink*.0001, Ab=vec4($a5,$a6,$a7,$a8)*$ink*.0001;
  float R=$spread*u*life; if($screen>.5) R=min(R,$cell*u*.12+max(0.,R-$cell*u*.12)*.1); float dm=idamp(P,u); vec4 Ra=R*Sa*(1.+dm*1.3), Rb=R*Sb*(1.+dm*1.3); float mx=R*(1.+dm*1.3)*max(max(max(Sa.x,Sa.y),max(Sa.z,Sa.w)),uInkN>4?max(max(Sb.x,Sb.y),max(Sb.z,Sb.w)):0.);
  float sh0=max(1.5,$hairl*u*.5), sf=max(.75,$round*u+.5*u), sw=max(sf,mx*.62+.28*$slur*u); Plates m,gx,gy,f,t1,t2,h,w,wx,wy; w.a=w.b=wx.a=wx.b=wy.a=wy.b=vec4(0.); if($hair>0.) iblur(uv,sh0,16,w,wx,wy); iblur(uv,sf,10,f,t1,t2); iblur(uv,sw,22,m,gx,gy); iblur(uv,max(2.,$reach*u*life+1.),22,h,t1,t2); Plates fa=iget(uv,log2(70.*u)), C0;
  vec4 wa=clamp(Ra/max(mx,.001),0.,1.), wb=clamp(Rb/max(mx,.001),0.,1.);
  vec4 fda=idist(f.a,sf), fdb=idist(f.b,sf), Ea,Eb;
  // ponto menor que o desfoque continua ponto: textura miúda e letra fina não somem
  Plates r0=iget(uv,0.); float keep=1.-smoothstep(1.5,5.,$round); fda=max(fda,mix(vec4(-60.),(r0.a*2.-1.)*1.3*u,keep*step(.5,r0.a))); fdb=max(fdb,mix(vec4(-60.),(r0.b*2.-1.)*1.3*u,keep*step(.5,r0.b)));
  vec4 a=ilayer(mix(fda,idist(m.a,sw),wa),fda,idist(w.a,sh0),wx.a,wy.a,gx.a,gy.a,h.a,fa.a,m.a,Ra,Ja,Aa,P,sd,u,Ea), b=vec4(0.); if(uInkN>4) b=ilayer(mix(fdb,idist(m.b,sw),wb),fdb,idist(w.b,sh0),wx.b,wy.b,gx.b,gy.b,h.b,fa.b,m.b,Rb,Jb,Ab,P,sd+211.,u,Eb);
  float gr=ivn(P/(.95*u)+sd)*.9+ivn(P/(2.3*u)+sd+9.)*.45;
  if($dust>0.){ iblur(uv,max(1.,$dustw*.55*u),16,C0,t1,t2); float n=clamp(.5+gr*.62,0.,1.), k=min(1.,$dust*.01); vec4 pa=smoothstep(vec4(n-.16),vec4(n+.16),C0.a*1.12*(1.+max(0.,$dust-100.)*.004)), pb=smoothstep(vec4(n-.16),vec4(n+.16),C0.b*1.12*(1.+max(0.,$dust-100.)*.004)); pa*=smoothstep(.01,.16,C0.a); pb*=smoothstep(.01,.16,C0.b); a=mix(a,max(a*C0.a,pa*(.5+.5*C0.a)*Aa),k); b=mix(b,max(b*C0.b,pb*(.5+.5*C0.b)*Ab),k); }
  if($haze>0.){ iblur(uv,max(2.,$hazew*.6*u),20,C0,t1,t2); float pt=.35+1.1*smoothstep(-.3,.5,ifb(P/($hazew*1.1*u)+sd+60.,4)), n=.55+.75*clamp(.5+gr*.75,0.,1.); a=max(a,min(vec4(.95),pow(C0.a,vec4(.85))*$haze*.0055*pt*n)*min(Aa,vec4(1.))); b=max(b,min(vec4(.95),pow(C0.b,vec4(.85))*$haze*.0055*pt*n)*min(Ab,vec4(1.))); }
  if($tide>0.){ // a água andou até aqui, secou e largou a tinta na beirada
    float tw=$tidew*u; iblur(uv,tw*.45,14,C0,t1,t2); float near=dot(C0.a,vec4(1.))+dot(C0.b,vec4(1.)); vec2 tp=P/tw+$seed*3.3; for(int i=0;i<2;i++){ float fi=float(i); float q=ifb(tp*(1.+fi*.6)+fi*17.,5)+.05*ifw(P/(9.*u)+fi*31.); float dd=(q+near*.55-.3-fi*.12)*tw*.55; float ln=exp(-dd*dd/(1.1*u*u))+.45*exp(-max(0.,dd)/(5.*u))*step(0.,dd), ws=step(0.,dd)*exp(-dd/(tw*.16)); float am=$tide*.01*smoothstep(.015,.16,near)*(.35+.65*smoothstep(-.3,.3,ivn(P/(tw*.35)+fi*7.))); float un=near+1e-4; a+=C0.a/un*am*(.3*ln+.2*ws)*Aa; b+=C0.b/un*am*(.3*ln+.2*ws)*Ab; float dry=1.-min(.6,am*.5)*step(0.,-dd)*exp(dd/(tw*.22)); a*=dry; b*=dry; } }
  // papel
  vec3 pc=uInkO[0]; float ps=$paperw*.01*u; vec2 pp=P/ps+$seed*19.; float y=iheight(pp); vec2 li=vec2(cos(radians($lamp)),-sin(radians($lamp))); float sh=(y-iheight(pp+li*1.1))*$relief*.0021;
  // o papel bebe a tinta: ela desce pros vales da fibra. E onde molhou ele estufa e escurece
  float wide=clamp(dot(fa.a,vec4(1.))+dot(fa.b,vec4(1.)),0.,1.); if($drink>0.){ float e=exp(-clamp(y,-1.2,1.2)*$drink*.0042); a*=e; b*=e; }
  if($gran>0.){ float e=exp(clamp(-y*1.25-.05+gr*.32,-1.3,1.)*$gran*.0072); a*=e; b*=e; }
  if($buck>0.){ vec2 q=P/(34.*u)+$seed*7.; sh+=(ifb(q,3)-ifb(q+li*.16,3))*$buck*.0042*smoothstep(.02,.45,wide); }
  vec3 pap=pc*(1.+ifb(P/(120.*u)+$seed,4)*$stain*.0011)*(1.-dm*.1*smoothstep(0.,.5,wide)); 
  if($fleck>0.){ float q=ihair(P+900.,vec4(0.),16.*u,min(1.,$fleck*.0018),$seed+5.,.4*u).x; vec2 c=floor(P/(13.*u)); vec2 o=fract(P/(13.*u))-.15-.7*vec2(hash(c+1.),hash(c+2.)); float k=hash(c+$seed); q=max(q*.5,step(k,$fleck*.00035)*smoothstep(.09,.05,length(o))); pap=mix(pap,pap*.42+(dot(pc,vec3(.33))<.3?.16:0.),q*.8); }
  if($grime>0.){ float z=ifb(P/(210.*u)+$seed*2.3+80.,4), q=ifb(rot(.4)*P/vec2(2.1*u,3.6*u)+$seed+5.,3)*.75+.6*ifb(rot(-.3)*P/vec2(9.*u,19.*u)+$seed+50.,4)+.25*ivn(P/(1.2*u)); float g=smoothstep(.3-.0009*$grime,.95,q*.8+z*.95)*min(1.,$grime*.011); float dk=step(dot(pap,vec3(.33)),.3), zs=min(1.,$grime*.01)*smoothstep(0.,.6,z); pap=mix(pap*(1.-.8*g)*(1.-.1*zs),pap+.34*g+.035*zs,dk); }
  // fibras que a tinta não pegou, só dentro dela
  if($fib>0.){ float q=ihair(P+300.,vec4(0.),4.6*u,min(1.,$fib*.00055),sd+9.,.3*u).x*.55; a*=1.-q; b*=1.-q; }
  // tinta transparente multiplica; em papel escuro ela cobre
  // molhada na molhada: onde duas tintas se encostam, cada uma entra na outra e as duas dividem o lugar
  float mixed=0.; if($wet>0.){
    float far2=$wetd*u*life*(1.+dm); vec2 wq=P/(max(9.,$wetd*1.15)*u)+sd; vec2 veer=(vec2(ifb(wq,2),ifb(wq+41.,2))+.3*vec2(ivn(wq*3.1+7.),ivn(wq*3.1+19.)))*far2*$wetf*.0085; veer/=1.+length(veer)/(far2*.9); veer+=vec2(ifw(P/($grain*.8*u)+sd+3.),ifw(P/($grain*.8*u)+sd+57.))*min(far2*.45,$grain*u)*min(1.6,$rag*.009); float sg=max(1.,far2*.5), lv=max(0.,log2(sg*.5)), lo=log2(max(1.,R*.8+1.)); vec4 ca=vec4(0.), cb=vec4(0.);
    // tinta não pula papel seco: cada gota só conta se o caminho até ela está molhado
    for(int i=0;i<26;i++){ float q=(float(i)+.5)/26., an=float(i)*2.39996; vec2 d=(vec2(cos(an),sin(an))*sqrt(-2.*log(1.-q*.985))*sg+veer)/uRes; float open=1.; for(int j=1;j<4;j++){ Plates p=iget(uv+d*float(j)*.25,lo); open*=smoothstep(.1,.42,dot(p.a,vec4(1.))+dot(p.b,vec4(1.))); } Plates p=iget(uv+d,lv); ca+=p.a*open; cb+=p.b*open; }
    ca=(ca/26.+m.a*.1)*Aa*(.25+.75*Sa); cb=(cb/26.+m.b*.1)*Ab*(.25+.75*Sb); float all2=dot(ca,vec4(1.))+dot(cb,vec4(1.));
    if(all2>.0005){ float tot=dot(a,vec4(1.))+dot(b,vec4(1.)), k=$wet*.01; vec4 qa=ca/all2, qb=cb/all2; float two=1.-max(max(max(qa.x,qa.y),max(qa.z,qa.w)),max(max(qb.x,qb.y),max(qb.z,qb.w)));
      // quem entra soma, não dilui: no encontro tem tinta das duas
      tot=min(max(tot,min(tot,1.3)*(1.+1.5*smoothstep(0.,.5,two))),max(tot,2.3)); a=mix(a,ca/all2*tot,k); b=mix(b,cb/all2*tot,k);
      float top=max(max(max(a.x,a.y),max(a.z,a.w)),max(max(b.x,b.y),max(b.z,b.w))); mixed=tot>.02?smoothstep(0.,.38,1.-top/max(1e-3,dot(a,vec4(1.))+dot(b,vec4(1.)))):0.; } }
  float dk=dot(pc,vec3(.3,.59,.11)), tr=$trans*.01*smoothstep(.12,.42,dk); vec3 T=pap, O=pap, av=vec3(0.); float all=0., sum=0.; vec3 lg=vec3(0.);
  for(int i=1;i<9;i++){ if(i>uInkN) break; float q=i<5?a[i-1]:b[i-5]; if(q<=.0005) continue; vec3 c=uInkO[i]; if($fringe>0.){ vec3 fc=clamp(abs(mod($frh/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); fc=mix(vec3(1.),fc,.78)*.62; c=mix(c,fc,min(1.,$fringe*.01)*(1.-smoothstep(.16,.5,i<5?m.a[i-1]:m.b[i-5]))*smoothstep(0.,.06,q)); } av+=c*min(q,1.); lg+=log(max(c,vec3(.012)))*min(q,1.); sum+=min(q,1.); vec3 k=clamp(c/max(pc,vec3(.02)),.012,1.); T*=pow(k,vec3(q*(1.+.12*max(0.,q-1.)))); float v=1.-exp(-q*3.2); v=min(1.,v/.959); O=mix(O,mix(c*min(1.,1.12-.12*q),max(c,O),.35),v); all=max(all,min(1.,q)); }
  T=mix(T,av/max(sum,.001)*.72,.62*smoothstep(1.,1.9,sum)*(1.-smoothstep(.12,.55,max(T.r,max(T.g,T.b))))); 
  // a cor da mistura é de pigmento (amarelo com azul dá verde); o ajuste clareia e aviva sem mudar o tom
  if(mixed>0.){ vec3 lw=vec3(.3,.59,.11), pg=exp(lg/max(sum,.001)); float want=dot(av,lw)/max(sum,.001), vv=$vivid*.01; O=mix(O,mix(pap,pg,min(1.,(1.-exp(-sum*3.2))/.959)),min(1.,mixed*3.)); vec3 f=vec3(0.); for(int i=0;i<2;i++){ vec3 x=i<1?T:O; float l=dot(x,lw); x*=mix(1.,clamp(want*.62/max(l,.01),1.,4.),min(1.,vv*.5)*mixed*min(1.,all)); l=dot(x,lw); x=max(vec3(0.),l+(x-l)*(1.+.12*vv*mixed)); if(i<1) T=x; else O=x; } }
  vec3 o=mix(O,T,tr); o*=1.+sh*mix(1.,min(1.15,.5+$drink*.0044),all); o+=max(0.,sh)*.05*all; if($noise>0.){ float g=ivn(P/(.85*u)+71.)+.5*(hash(floor(P/max(1.,.8*u)))-.5); o+=g*$noise*.0024*(.55+.45*all)*(dot(o,vec3(.33))>.5?1.:.8); } return vec4(clamp(o,0.,1.),1.); }`;

/** Troca cada $nome pelo que o dono do efeito disser. */
export const fill = (glsl, at) => glsl.replace(/\$(\w+)/g, (_, k) => at(k));

const PAPER = '#f7f3e8';
const hex = (r, g, b) => '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => { const [r, g, b] = rgb(h); return 0.299 * r + 0.587 * g + 0.114 * b; };
const far = (a, b) => { const [x, y] = [rgb(a), rgb(b)]; return Math.hypot((x[0] - y[0]) * 0.55, (x[1] - y[1]) * 0.77, (x[2] - y[2]) * 0.33) * 1.7; };
const hueOf = (h) => { const [r, g, b] = rgb(h); return Math.atan2(1.732 * (g - b), 2 * r - g - b); };

/**
 * As cores de uma imagem pequena (RGBA, lado × lado): a primeira é o papel.
 * from: 0 o fundo, 1 a mais clara, 2 a mais escura.
 */
export function inksOf(px, side, count, from = 0) {
  let found = kMeansPalette(px, count + 2, { seedDistance: 16, dedupeDistance: 11 }).map((c) => c.color);
  if (!found.length) return [PAPER, '#0a0a0a'];
  // cor lisa volta exata: a média do grupo vira a cor que mais aparece nele
  const many = new Map();
  const share = new Map();
  const edge = new Map();
  let n = 0;
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      const h = hex(px[i], px[i + 1], px[i + 2]);
      many.set(h, (many.get(h) || 0) + 1);
    }
  found = [...new Set(found.map((c) => [...many].filter(([h, k]) => k > side && far(h, c) < 14).sort((p, q) => q[1] - p[1])[0]?.[0] || c))];
  const nearest = (h) => found.reduce((p, q) => (far(h, q) < far(h, p) ? q : p));
  for (const [h, k] of many) share.set(nearest(h), (share.get(nearest(h)) || 0) + k);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      if (x > 1 && y > 1 && x < side - 2 && y < side - 2) continue;
      const i = (y * side + x) * 4;
      const h = hex(px[i], px[i + 1], px[i + 2]);
      edge.set(h, (edge.get(h) || 0) + 1);
      n++;
    }
  // pouquinha cor no meio do caminho entre duas é só a borda lisa delas
  const all = side * side;
  const between = (c) => found.some((p) => found.some((q) => p !== c && q !== c && p !== q && far(p, c) + far(c, q) < far(p, q) * 1.12));
  // desenho pequeno num fundo grande: o que conta é a parte dele, não a folha toda
  const drawn = 1 - Math.max(...found.map((c) => share.get(c) || 0)) / all;
  found = found.filter((c) => (share.get(c) || 0) > all * (between(c) ? Math.min(0.03, drawn * 0.1) : 0.002));
  const byLight = [...found].sort((p, q) => lum(q) - lum(p));
  let paper = from === 2 ? byLight.at(-1) : byLight[0];
  if (from === 0) {
    // fundo de verdade é liso na beirada. Foto não tem: ela inteira vira tinta em papel cru
    const [top, k] = [...edge].sort((p, q) => q[1] - p[1])[0];
    const flat = [...edge].reduce((t, [h, m]) => t + (far(h, top) < 9 ? m : 0), 0);
    // desenho de cores chapadas: o fundo dele é o papel mesmo quando as formas encostam na beirada
    const solid = [...many.values()].sort((p, q) => q - p).slice(0, 8).reduce((t, m) => t + m, 0) > side * side * 0.72;
    paper = k && (solid || flat > n * 0.42) ? nearest(top) : PAPER;
  }
  const inks = found.filter((c) => c !== paper && (paper !== PAPER || far(c, PAPER) > 26)).sort((p, q) => (share.get(q) || 0) - (share.get(p) || 0)).slice(0, count);
  if (!inks.length) inks.push(lum(paper) > 120 ? '#0a0a0a' : '#f1eec0');
  // ordem que não depende de quanto cada cor aparece: a tinta 2 continua sendo a 2
  return [paper, ...inks.sort((p, q) => hueOf(p) - hueOf(q) || lum(p) - lum(q))];
}

/**
 * As cores da imagem trocadas pelas do tema, cada uma pela mais parecida que sobrou.
 * Papel claro continua claro e papel escuro continua escuro: o fundo do tema entra
 * como tinta quando sobra, e o desenho não vira negativo.
 */
export function toTheme(src, theme, bg, turn = 0) {
  const all = [bg, ...theme.filter((c) => far(c, bg) > 12)];
  if (all.length < 2) all.push(lum(bg) > 120 ? '#0a0a0a' : '#f1eec0');
  const light = lum(src[0]) > 128;
  const paper = light === lum(bg) > 128 ? bg : all.reduce((p, q) => ((light ? lum(q) > lum(p) : lum(q) < lum(p)) ? q : p));
  const pool = all.filter((c) => c !== paper);
  // o par mais parecido de todos escolhe primeiro: preto fica preto, vermelho fica vermelho
  const out = [];
  const free = new Set(src.slice(1).keys());
  while (free.size) {
    const left = [...pool];
    while (free.size && left.length) {
      let best = null;
      for (const i of free) for (const q of left) {
        const d = far(src[i + 1], q);
        if (!best || d < best[0]) best = [d, i, q];
      }
      out[best[1]] = best[2];
      free.delete(best[1]);
      left.splice(left.indexOf(best[2]), 1);
    }
  }
  const n = pool.length;
  return [paper, ...out.map((c) => pool[(pool.indexOf(c) + (((turn % n) + n) % n)) % n])];
}

export const SHEETS = [null, '#ffffff', '#f3eddd', '#c9a877', '#141312'];
/** Papel de outra cor: a tinta que sumiria nele fica com a cor do papel antigo. */
export function onSheet(out, paper) {
  if (!paper) return out;
  return [paper, ...out.slice(1).map((c) => (far(c, paper) < 24 ? out[0] : c))];
}
/** As mesmas cores medidas do jeito que o olho separa (Oklab), pra separação comparar. */
export const labInks = (list) => {
  const at = (h) => {
    const [r, g, b] = rgb(h).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map((v) => Math.max(0, v) ** 0.33333);
    return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.026 * l + 0.7828 * m - 0.8087 * s];
  };
  return Float32Array.from({ length: 27 }, (_, i) => at(list[Math.min((i / 3) | 0, list.length - 1)])[i % 3]);
};
/** Lista de cores pronta pro shader: nove lugares. */
/** Cor da placa (três números de 0 a 1) em hex. */
export const asHex = (c) => (typeof c === 'string' ? c : hex(...c.map((v) => Math.round(v * 255))));
/** Duas cores que o olho lê como a mesma tinta. */
export const alike = (a, b) => far(a, b) < 20;
export const flatInks = (list) => Float32Array.from({ length: 27 }, (_, i) => rgb(list[Math.min((i / 3) | 0, list.length - 1)])[i % 3] / 255);
/** O que veio de fora: pares [cor na imagem, cor impressa], o papel primeiro. */
export function cleanInks(list) {
  const ok = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  return Array.isArray(list) && list.length > 1 && list.length <= MAX_INKS + 1 && list.every((x) => Array.isArray(x) && ok(x[0]) && ok(x[1])) ? list.map((x) => [x[0], x[1]]) : null;
}
