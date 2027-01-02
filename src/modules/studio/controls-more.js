// Mais controle em todo efeito, sempre na mesma ordem: primeiro os do efeito,
// depois os daqui de cima, e por último o Acabamento, igual em todos.
// Todo valor de fábrica é neutro: peça guardada antes disto continua igual.
import { MIX_IDS } from './effects-mix.js';
import { FIELD_IDS } from './effects-field.js';
const MORE = (r, n) => {
  const pc = (k, pt, en, max, def = 0, lo = 0, hi = max * 0.4) => r(k, pt, en, 0, max, 1, def, '%', lo, hi);
  const pm = (k, pt, en, m, hi = m * 0.4) => r(k, pt, en, -m, m, 1, 0, '%', -hi, hi);
  const dg = (k, pt, en, m = 180, hi = 40) => r(k, pt, en, -m, m, 1, 0, '°', -hi, hi);
  return {
    swirl: [[pm('oval', 'Achatado', 'Flattened', 90), pm('curve', 'Concentra no centro', 'Gathers at the center', 100), pm('pull', 'Puxa pra dentro', 'Pulls inward', 100), pc('back', 'Vai e volta', 'Back and forth', 100)], [
      ['length(p)/R', 'length(p*vec2(1.+$oval*.01,1.))/R'], ['p=rot(k*k*uP[0]*.12', 'p*=1.+k*$pull*.012; p=rot(pow(k,2.*exp2($curve*.025))*mix(1.,cos(k*18.),$back*.01)*uP[0]*.12']]],
    lens: [[pm('oval', 'Achatado', 'Flattened', 90), pc('ring', 'Ondas dentro', 'Ripples inside', 200), dg('spin', 'Gira dentro', 'Turns inside'), pc('split', 'RGB split', 'RGB split', 200)], [
      ['length(p)/R', 'length(p*vec2(1.+$oval*.01,1.))/R'], ['-a*1.6,1.);', '-a*1.6,1.)*(1.+sin(l*24.-uPh)*(1.-l)*$ring*.002); if(l<1.){ p=rot(radians($spin)*(1.-l))*p; if($split>0.){ float s=$split*.0006*l*(1.-l)*4.; return vec4(SL(iQ(p*(1.+s)),0.).r,SL(iQ(p),0.).g,SL(iQ(p*(1.-s)),0.).b,1.); } }']]],
    smear: [[dg('turn', 'Girar o rastro', 'Rotate the trail'), pc('wob', 'Ondula o rastro', 'Wavy trail', 200), pc('uneven', 'Variação do comprimento', 'Length variation', 100)], [
      ['float amt=uP[0]*.06;', 'float amt=uP[0]*.06; v=rot(radians($turn))*v; { float w=noise(uv*uRes/(uU*70.)+3.); v=rot((w-.5)*$wob*.03)*v; amt*=1.-$uneven*.01*noise(uv*uRes/(uU*26.)); }']]],
    mirror: [[dg('tilt', 'Inclina o corte', 'Tilts the cut'), pm('off', 'Afasta do corte', 'Away from the cut', 100), n('again', 'Dobra de novo', 'Folds again', 0, 5, 1, 0, 0, 2)], [
      ['vec2 p=Q(uv);', 'vec2 p=rot(radians($tilt))*Q(uv);'], ['return SL(iQ(p),0.);', 'for(int i=0;i<5;i++){ if(float(i)>=$again) break; p=rot(.9)*p; p=abs(p)-.12; } p+=vec2(m==1?0.:1.,m==0?0.:1.)*$off*.004; p=rot(-radians($tilt))*p; return SL(1.-abs(mod(iQ(p),2.)-1.),0.);']]],
    stretch: [[pc('stripe', 'Em faixas', 'In stripes', 100), pc('ragged', 'Borda irregular', 'Rough edge', 200), pc('fade', 'Fade no fim', 'Fade at the end', 100), pm('bend', 'Entorta', 'Bends', 200)], [
      ['float p=uP[1]*.01;', 'float p=uP[1]*.01+(hash(vec2(floor(c*(h?uRes.y:uRes.x)/(uU*7.)),4.))-.5)*$ragged*.004;'], ['float k=a-p;', 'float k=a-p; if($stripe>0.){ float z=mix(200.,8.,$stripe*.01); c=(floor(c*z)+.5)/z; } c+=k*k*$bend*.01; fd=k*$fade*.012;'], ['bool h=m<2;', 'bool h=m<2; float fd=0.;'], ['return SL(h?vec2(a,c):vec2(c,a),0.);', 'return vec4(mix(SL(h?vec2(a,c):vec2(c,a),0.).rgb,uBg,clamp(fd,0.,1.)),1.);']]],
    polar: [[pm('spiral', 'Vira caracol', 'Curls like a snail', 300), n('rep', 'Repete em volta', 'Repeats around', 1, 24, 1, 1, 1, 5), pm('hole', 'Buraco no meio', 'Hole in the middle', 90)], [
      ['if(uP[0]>.5) rr=1.-rr;', 'rr=(rr-$hole*.01)/(1.-$hole*.01); if(uP[0]>.5) rr=1.-rr;'], ['+TURN*uPh/6.2831853);', '+TURN*uPh/6.2831853+rr*$spiral*.01); a=fract(a*$rep);']]],
    split: [[pc('far', 'Só longe do centro', 'Only far from the center', 100), pc('wob', 'Ondula', 'Wavy', 300), pc('soft', 'Blur nas cores', 'Color blur', 100)], [
      ['vec2 p=Q(uv);', 'vec2 p=Q(uv); k*=mix(1.,min(1.5,length(p)*2.4),$far*.01)*(1.+sin(p.y*26.+uPh)*$wob*.01);'], ['SL(iQ(q),0.)', 'SL(iQ(q),abs(f)*$soft*.05)']]],
    corrupt: [[n('tall', 'Altura das faixas', 'Strip height', 1, 30, 1, 3, 1, 8), pc('swap', 'Chance de trocar a cor', 'Chance to swap color', 100, 35, 0, 70), pc('wave', 'Desenho no bloco', 'Pattern in the block', 400, 100, 40, 200), pc('hold', 'Bloco chapado', 'Flat block', 100)], [
      ['id.y/3.', 'id.y/$tall'], ['<.35)', '<$swap*.01)'], ['w*(.12', 'w*$wave*.01*(1.-$hold*.01)*(.12']]],
    grain: [[pc('dark', 'Mais no escuro', 'More in the darks', 100, 40, 10, 90), pm('long', 'Estica o grão', 'Stretches the grain', 100), pc('patch', 'Em manchas', 'In patches', 100)], [
      ['uv*uRes/max(', 'uv*uRes*exp2(vec2(-$long,$long)*.03)/max('], ['(1.-.4*lum(c))', '(1.-$dark*.01*lum(c))*mix(1.,2.*smoothstep(.4,.65,noise(uv*uRes/(uU*60.)+t)),$patch*.01)']]],
    edgeshade: [[pc('soft', 'Feather', 'Feather', 200, 60, 20, 120), pc('box', 'Acompanha o quadro', 'Follows the frame', 100), pc('blur', 'Blur na borda', 'Edge blur', 100), pc('gray', 'Dessatura a borda', 'Desaturates the edge', 100)], [
      ['vec3 c=SL(uv,0.).rgb; float l=length((uv-uC)*uRes/length(uRes))*1.6;', 'vec2 bx=abs(uv-uC)*2.; float l=mix(length((uv-uC)*uRes/length(uRes))*1.6,pow(pow(bx.x,6.)+pow(bx.y,6.),1./6.)*.85,$box*.01);'],
      ['float k=smoothstep(uP[1]*.01,uP[1]*.01+.6,l)*uP[0]*.01;', 'float e=smoothstep(uP[1]*.01,uP[1]*.01+max(.004,$soft*.01),l), k=e*uP[0]*.01; vec3 c=SL(uv,$blur*.07*e).rgb; c=mix(c,vec3(lum(c)),e*$gray*.01);']]],
    blur: [[pc('keep', 'Nítido no centro', 'Sharp in the center', 100), pc('hot', 'Bloom nas luzes', 'Highlight bloom', 300), pc('wob', 'Blur irregular', 'Uneven blur', 100)], [
      ['vec2 p=Q(uv);', 'vec2 p=Q(uv); A*=mix(1.,smoothstep(.05,.6,length(p)*1.4),$keep*.01)*mix(1.,noise(uv*7.)*2.,$wob*.01); float ws=0.;'], ['o+=SL(iQ(q),0.).rgb;', 'vec3 g=SL(iQ(q),0.).rgb; float w=1.+pow(lum(g),4.)*$hot*.12; o+=g*w; ws+=w;'], ['o/32.', 'o/ws']]],
    edges: [[pc('from', 'Ignora traço fraco', 'Ignores weak lines', 100, 75, 20, 60), pc('soft', 'Suavizar traço', 'Soften line', 100, 20, 5, 60), pc('wob', 'Mão tremida', 'Shaky hand', 300)], [
      ['vec2 e=uP[1]', 'uv+=(vec2(noise(uv*uRes/(uU*14.)),noise(uv*uRes/(uU*14.)+7.))-.5)*$wob*.12*uU/uRes; vec2 e=uP[1]'], ['smoothstep(.75,.95,', 'smoothstep($from*.01,$from*.01+max(.01,$soft*.01),']]],
    wave: [[pc('two', 'Segunda onda', 'Second wave', 200), pm('fade', 'Muda com a distância', 'Changes with distance', 100), pc('mess', 'Irregularidade', 'Irregularity', 100), pc('split', 'RGB split', 'RGB split', 200)], [
      ['float ph=TURN*uPh;', 'float ph=TURN*uPh+noise(p*6.+4.)*$mess*.06; A*=max(0.,1.+$fade*.02*(length(p)*2.-(($fade)<0.?0.:1.))); vec2 p0=p;'], ['return SL(iQ(p),0.);', 'p+=vec2(sin(p.y*w*.63+ph),cos(p.x*w*.63+ph))*A*$two*.006; if($split>0.){ vec2 s=(p-p0)*$split*.004; return vec4(SL(iQ(p+s),0.).r,SL(iQ(p),0.).g,SL(iQ(p-s),0.).b,1.); } return SL(iQ(p),0.);']]],
    glass: [[pc('bend', 'Distorção do vidro', 'Glass distortion', 200), pc('mess', 'Variação da largura', 'Width variation', 100), pc('fog', 'Embaça', 'Fogs up', 100), pc('split', 'RGB split', 'RGB split', 200)], [
      ['float f=fract(x/w)-.5;', 'x+=sin(dot(p,vec2(-d.y,d.x))*11.+uPh)*$bend*.0006; x+=sin(x/w*1.7)*w*$mess*.005; float f=fract(x/w)-.5; vec2 p0=p;'], ['vec3 c=SL(iQ(p),0.).rgb;', 'float lo=$fog*.05; vec2 s=(p-p0)*$split*.004; vec3 c=vec3(SL(iQ(p+s),lo).r,SL(iQ(p),lo).g,SL(iQ(p-s),lo).b);']]],
    melt: [[pm('side', 'Escorre de lado', 'Drips sideways', 200), pc('drop', 'Gotas grossas', 'Fat drops', 100), pc('wob', 'Balança', 'Sways', 200), pc('fade', 'Fade no fim', 'Fade at the end', 100)], [
      ['h=pow(h,1.6)', 'h=mix(h,floor(h*5.)/5.+.1,$drop*.01); h=pow(h,1.6)'], ['return SL(vec2(uv.x,min(', 'float dy=h*uP[0]*.008*(1.-uv.y*.55)*k; return mix(SL(vec2(uv.x-dy*$side*.01+sin(uv.y*30.+uPh)*dy*$wob*.001,min('], [',0.); }', ',0.),vec4(uBg,1.),clamp(dy*$fade*.03,0.,1.)); }']]],
    flow: [[dg('dir', 'Gira a corrente', 'Turns the current'), pc('curl', 'Mais redemoinho', 'More swirling', 300), pc('lite', 'Só leva o claro', 'Only carries brights', 100)], [
      ['vec2 mo=', 'float pw=mix(1.,smoothstep(.2,.7,lum(SL(uv,3.).rgb)),$lite*.01); vec2 mo='], ['*9.;', '*(9.+$curl*.08)+radians($dir);'], ['*uP[0]*.00022', '*uP[0]*.00022*pw']]],
    tv: [[pc('snow', 'Chuvisco', 'Snow', 200), pm('roll', 'Vertical roll', 'Vertical roll', 100), pc('dim', 'Vinheta', 'Vignette', 200), pc('split', 'RGB split', 'RGB split', 400, 100, 40, 200)], [
      ['float y=floor(', 'u.y=fract(u.y+$roll*.01+1.); float y=floor('], ['c.r=SL(u+vec2(.002*uP[2]*.02,0.)', 'c.r=SL(u+vec2(.00002*uP[2]*.02*$split,0.)'], ['c.b=SL(u-vec2(.002*uP[2]*.02,0.)', 'c.b=SL(u-vec2(.00002*uP[2]*.02*$split,0.)'], ['step(.55,l);', 'step(.55,l); c+=(hash(floor(uv*uRes/(uU*1.6))+t)-.5)*$snow*.01; c*=1.-min(1.,dot(p,p)*$dim*.004);']]],
    glow: [[pm('side', 'Escorre de lado', 'Leaks sideways', 100), pc('hard', 'Brilho recortado', 'Cut-out glow', 100), pc('breath', 'Brilho irregular', 'Uneven glow', 100)], [
      ['vec3 s=(SL(uv+e,l)', 'vec2 uw=uv; uw.x-=$side*.0025*float(i); vec3 s=(SL(uw+e,l)'], ['g*=uP[0]*.01', 'g=mix(g,g*smoothstep(.12,.2,lum(g))*1.5,$hard*.01); g*=mix(1.,noise(uv*9.+uMv*vec2(cos(uPh),sin(uPh)))*2.,$breath*.01); g*=uP[0]*.01']]],
    displace: [[n('again', 'Repetições', 'Repeats', 1, 8, 1, 1, 1, 4), pc('step', 'Posterizar', 'Posterize', 100), pc('split', 'RGB split', 'RGB split', 200)], [
      ['return vec4(S(iQ(Q(uv)+g*uP[0]*.0024)).rgb,1.);', 'if($step>0.){ float z=mix(40.,3.,$step*.01); g=floor(g*z+.5)/z; } g*=uP[0]*.0024; vec2 p=Q(uv)+g; for(int i=1;i<8;i++){ if(float(i)>=$again) break; vec3 h=SL(iQ(p),l).rgb; p+=rot(float(i)*.7)*g*(.4+lum(h)); } vec2 s=(p-Q(uv))*$split*.004; return $split>0.?vec4(S(iQ(p+s)).r,S(iQ(p)).g,S(iQ(p-s)).b,1.):vec4(S(iQ(p)).rgb,1.);']]],
    ripple: [[pm('oval', 'Achatado', 'Flattened', 90), dg('twist', 'Torce a onda', 'Twists the wave', 360, 90), pc('two', 'Segunda pedra', 'Second stone', 100)], [
      ['float r=length(p);', 'float r=length(p*vec2(1.+$oval*.01,1.));'], ['TURN*uPh*2.;', 'TURN*uPh*2.+atan(p.y,p.x+1e-6)*floor($twist/60.+.5);'], ['vec3 c=S(iQ(p+d*sin(w)*uP[0]*.0004*k)).rgb;', 'vec2 p2=p-vec2(.27,.2); float r2=length(p2); d=d*sin(w)*k+p2/max(r2,1e-3)*sin(r2*uP[1]*12.566-TURN*uPh*2.)*exp(-r2*uP[2]*.06)*$two*.01; vec3 c=S(iQ(p+d*uP[0]*.0004)).rgb;']]],
    brush: [[dg('dir', 'Direção do pincel', 'Brush direction'), pm('long', 'Pincelada comprida', 'Long stroke', 100), pc('rough', 'Cerdas', 'Bristles', 100)], [
      ['SL(uv+d*vec2(float(i%3),float(i/3))*s*1.5/uRes,0.)', 'SL(uv+rot(radians($dir)+(noise(uv*uRes/(uU*40.))-.5)*$long*.05)*(d*vec2(float(i%3),float(i/3))*exp2(vec2($long,-$long)*.02))*s*1.5/uRes,0.)'], ['return vec4(best,1.);', 'float hs=noise(rot(radians($dir))*uv*uRes/uU*vec2(.05,.7)); return vec4(clamp(best+(hs-.5)*$rough*.006,0.,1.),1.);']]],
    detail: [[pc('safe', 'Protege claro e escuro', 'Protects brights and darks', 100), pc('col', 'Realça a cor junto', 'Lifts the color too', 200)], [
      ['return vec4(clamp(c+(lum(c)-lum(m))*uP[0]*.014,0.,1.),1.);', 'float k=(lum(c)-lum(m))*uP[0]*.014*mix(1.,4.*lum(c)*(1.-lum(c)),$safe*.01); return vec4(clamp(c+k+(c-m)*$col*.012,0.,1.),1.);']]],
    slit: [[pc('wave', 'Leitura ondulada', 'Wavy reading', 200), pc('mess', 'Leitura quebrada', 'Broken reading', 100), pm('from', 'Começa de outro ponto', 'Starts elsewhere', 100)], [
      ['float st=uP[2];', 'k+=sin(uv.x*14.+uv.y*5.)*$wave*.0018+(noise(uv*8.)-.5)*$mess*.012; k=1.-abs(mod(k+$from*.01,2.)-1.); float st=uP[2];']]],
    ghosts: [[pc('sens', 'Threshold de movimento', 'Motion threshold', 100, 25, 10, 60), pc('push', 'Empurra a cópia', 'Pushes the copy', 200), pc('split', 'RGB split', 'RGB split', 200)], [
      ['vec3 h=hist(uv,k);', 'vec2 hu=uv+vec2(float(i)*$push*.0004,0.); vec3 h=hist(hu,k); if($split>0.){ float s=float(i)*$split*.0002; h.r=hist(hu+vec2(s,0.),k).r; h.b=hist(hu-vec2(s,0.),k).b; }'], ['smoothstep(.06,.16,d)', 'smoothstep($sens*.0024,$sens*.0064+.002,d)']]],
    contour: [[pc('wob', 'Curvas onduladas', 'Wavy curves', 300), pm('turn', 'Anda com as cores', 'Shifts the colors', 100)], [
      ['float t=T(uv,l),', 'float t=T(uv,l)+(noise(uv*uRes/(uU*36.))-.5)*$wob*.0012+$turn*.01,']]],
    scan: [[pc('drop', 'Falha de leitura', 'Read errors', 100), pc('squash', 'Trava e estica', 'Sticks and stretches', 100)], [
      ['return h?vec2(a,c):vec2(c,a);', 'float s=floor(t*3.); a=mix(a,(s+.5)/(3.*uP[1]),step(1.-$squash*.01,hash(vec2(s,sd)))); c+=(hash(vec2(s,sd+8.))-.5)*step(1.-$drop*.01,hash(vec2(s,sd+5.))); return h?vec2(a,c):vec2(c,a);']]],
    shuffle: [[pc('zoom', 'Zoom dentro', 'Zoom inside', 200), pm('lite', 'Luz de cada peça', 'Light of each piece', 200), pc('gap', 'Espaço entre peças', 'Gap between pieces', 60)], [
      ['float t=floor(', 'vec2 f0=abs(f-.5); vec2 i0=id; float t=floor('], ['return SL(1.-abs(mod((id+f)*s/uRes,2.)-1.),0.);', 'if(max(f0.x,f0.y)>.5-$gap*.005) return vec4(uBg,1.); f=(f-.5)/(1.+$zoom*.01)+.5; vec3 c=SL(1.-abs(mod((id+f)*s/uRes,2.)-1.),0.).rgb; return vec4(clamp(c*(1.+(hash(i0+sd+4.)-.5)*$lite*.01),0.,1.),1.);']]],
    persp: [[pm('bend', 'Curvar', 'Bend', 300), pc('wave', 'Bandeira', 'Flag', 300), pc('dark', 'Escurece ao longe', 'Darkens far away', 200)], [
      ['vec2 u=iQ(q);', 'q.y+=q.x*q.x*$bend*.01; q.y+=sin(q.x*13.+uPh)*$wave*.0006; vec2 u=iQ(q);'], ['return vec4(S(u).rgb,1.);', 'return vec4(S(u).rgb*exp(-max(0.,t-1.3*.7)*$dark*.012),1.);']]],
    spiral: [[pm('oval', 'Achatado', 'Flattened', 90), pc('wob', 'Mão tremida', 'Shaky hand', 200)], [
      ['float x=length(p)*N', 'float x=length(p*vec2(1.+$oval*.01,1.))*N+(noise(p*18.)-.5)*$wob*.02']]],
    rings: [[pc('push', 'Afasta os anéis', 'Pushes the rings', 200), pc('gap', 'Espaço entre anéis', 'Gap between rings', 80), pm('oval', 'Achatado', 'Flattened', 90)], [
      ['float x=length(p)*', 'float x=length(p*vec2(1.+$oval*.01,1.))*'], ['int m=int(uP[2]);', 'if(f<$gap*.01) return vec4(uBg,1.); int m=int(uP[2]);'], ['iQ(rot(a)*p)', 'iQ(rot(a)*p*(1.+(hash(vec2(id,uP[4]+3.))-.5)*$push*.012))']]],
    mosh: [[dg('dir', 'Gira o arrasto', 'Turns the drag'), pc('straight', 'Arrasto reto', 'Straight drag', 100), pc('split', 'RGB split', 'RGB split', 200)], [
      ['*8.6+', '*8.6*(1.-$straight*.01)+radians($dir)+'], ['vec3 c=MR(u,0.).rgb;', 'vec2 s=(u-uv)*$split*.003; vec3 c=$split>0.?vec3(MR(u+s,0.).r,MR(u,0.).g,MR(u-s,0.).b):MR(u,0.).rgb;']]],
    shards: [[pc('zoom', 'Variação do tamanho', 'Size variation', 200), pc('lite', 'Luz em cada caco', 'Light on each shard', 200), pc('split', 'Vidro colorido', 'Colored glass', 200)], [
      ['return MR(iQ(q),0.);', 'q=c+(q-c)*(1.+(hash(vI+3.)-.5)*$zoom*.012); vec2 s=vec2(cos(a),sin(a))*$split*.0001; vec3 o=vec3(MR(iQ(q+s),0.).r,MR(iQ(q),0.).g,MR(iQ(q-s),0.).b); return vec4(clamp(o*(1.+(hash(vI+6.)-.5)*$lite*.012),0.,1.),1.);']]],
    tune: [[pm('temp', 'Temperatura', 'Temperature', 200, 60), pm('tint', 'Tint', 'Tint', 200, 40), pm('vib', 'Vibrance', 'Vibrance', 300, 80), pm('dark', 'Levanta as sombras', 'Lifts the shadows', 200, 50), pm('high', 'Segura as luzes', 'Holds the highlights', 200, 50), pc('fade', 'Fade', 'Fade', 100), pc('keep', 'Volta a foto', 'Brings the photo back', 100)], [
      ['vec3 c=SL(uv,0.).rgb;', 'vec3 c=SL(uv,0.).rgb, c0=c; c*=1.+vec3($temp*.0025+$tint*.001,-$tint*.002,-$temp*.0025+$tint*.001); { float g=lum(c); c+=$dark*.0045*pow(1.-clamp(g,0.,1.),3.)*(c+.12); c-=$high*.004*pow(clamp(g,0.,1.),3.); float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(lum(c)),c,1.+$vib*.01*(1.-clamp(s*1.6,0.,1.))); }'], ['return vec4(clamp(c,0.,1.),1.);', 'c=mix(c,c*.72+.17,$fade*.01); return vec4(clamp(mix(c,c0,$keep*.01),0.,1.),1.);']]],
    grade: [[pm('sat', 'Cor da foto', 'Photo color', 100), pm('con', 'Contraste', 'Contrast', 200), pc('fade', 'Fade', 'Fade', 100), pc('duo', 'Só as três cores', 'Only the three colors', 100), pc('wide', 'Feather', 'Feather', 100)], [
      ['vec3 c=S(uv).rgb;', 'vec3 c=S(uv).rgb; c=mix(vec3(lum(c)),c,1.+$sat*.01); c=(c-.5)*(1.+$con*.01)+.5;'], ['smoothstep(0.,.6,l)', 'smoothstep(-$wide*.004,.6+$wide*.004,l)'], ['smoothstep(.4,1.,l);', 'smoothstep(.4-$wide*.004,1.+$wide*.004,l); vec3 tri=mix(mix(a*.3,m*.85,smoothstep(0.,.5,l)),mix(h,vec3(1.),.45),smoothstep(.5,1.,l)); c=mix(c,tri,$duo*.01); c=mix(c,c*.72+.17,$fade*.01);']]],
    swapc: [[pc('lo', 'Ignora o escuro', 'Ignores the darks', 100), pc('hi', 'Ignora o claro', 'Ignores the brights', 100), pc('rest', 'Resto em preto e branco', 'The rest in black and white', 100), pc('see', 'Mostrar máscara', 'Show mask', 100)], [
      ['vec3 o=turnH(', 'float lz=lum(c); if($lo>0.) m*=smoothstep($lo*.01-.08,$lo*.01+.04,lz); if($hi>0.) m*=1.-smoothstep(1.-$hi*.01-.04,1.-$hi*.01+.08,lz); vec3 o=turnH('], ['return vec4(mix(c,clamp(o,0.,1.),m),1.);', 'c=mix(c,vec3(lz),$rest*.01); return vec4(mix(mix(c,clamp(o,0.,1.),m),vec3(m),$see*.01),1.);']]],
    lut: [[pm('temp', 'Temperatura', 'Temperature', 200, 40), pm('con', 'Contraste', 'Contrast', 200, 40), pm('sat', 'Cor', 'Color', 300, 60), pm('lite', 'Brilho', 'Brightness', 100, 20), pc('dark', 'Protege as sombras', 'Protects the shadows', 100), pc('fade', 'Fade', 'Fade', 100)], [
      ['if(uLutOn==0) return vec4(c,1.); vec3 q=', 'vec3 q='], ['return vec4(clamp(mix(c,o,uP[0]*.01),0.,1.),1.);', 'if(uLutOn==0) o=c; float k=uP[0]*.01*mix(1.,smoothstep(.05,.5,lum(c)),$dark*.01); o=mix(c,o,k); o*=1.+vec3($temp*.0025,0.,-$temp*.0025); o=mix(vec3(lum(o)),o,1.+$sat*.01); o=(o-.5)*(1.+$con*.01)+.5+$lite*.006; o=mix(o,o*.72+.17,$fade*.01); return vec4(clamp(o,0.,1.),1.);']]],
    levels: [[pm('con', 'Contraste antes', 'Contrast before', 100), pm('lite', 'Brilho antes', 'Brightness before', 100), pm('sat', 'Cor antes', 'Color before', 100), pc('wob', 'Níveis irregulares', 'Uneven levels', 200), pc('keep', 'Volta a foto', 'Brings the photo back', 100)], [
      ['vec3 c=SL(uv,0.).rgb;', 'vec3 c=SL(uv,0.).rgb, c0=c; c=mix(vec3(lum(c)),c,1.+$sat*.02); c=(c-.5)*(1.+$con*.01)+.5+$lite*.005+(noise(uv*uRes/(uU*12.))-.5)*$wob*.003; c=clamp(c,0.,1.);'], ['return vec4((i+smoothstep(vec3(.5-s),vec3(.5+s),f))/n,1.);', 'return vec4(mix((i+smoothstep(vec3(.5-s),vec3(.5+s),f))/n,c0,$keep*.01),1.);']]],
    negative: [[pc('amt', 'Intensidade', 'Amount', 100, 100, 60, 100), pc('from', 'Threshold', 'Threshold', 100), pc('soft', 'Feather', 'Feather', 100, 10, 0, 40), dg('hue', 'Hue', 'Hue', 180, 60), pm('con', 'Contraste', 'Contrast', 100)], [
      ['vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb;', 'vec4 neg(vec3 c){'], ['return vec4(1.-abs(c*2.-1.),1.); }', 'return vec4(1.-abs(c*2.-1.),1.); }\n vec4 fx(vec2 uv){ vec3 c=SL(uv,0.).rgb; vec3 o=neg(c).rgb; float a=radians($hue), s=sin(a), k=cos(a); vec3 w=vec3(.57735); if($hue!=0.) o=o*k+cross(w,o)*s+w*dot(w,o)*(1.-k); o=(o-.5)*(1.+$con*.01)+.5; float g=$from<=0.?1.:smoothstep($from*.01-$soft*.005-.002,$from*.01+$soft*.005+.002,lum(c)); return vec4(clamp(mix(c,o,g*$amt*.01),0.,1.),1.); }']]],
    wash: [[pm('con', 'Contraste', 'Contrast', 200), pm('lite', 'Clareia', 'Lightens', 100), pc('step', 'Posterizar', 'Posterize', 100), pc('wob', 'Aguada irregular', 'Uneven wash', 200)], [
      ['float x=clamp(lum(c)+uMv*.15*sin(uPh),0.,1.)', 'float x=clamp((lum(c)-.5)*(1.+$con*.01)+.5+$lite*.005+(noise(uv*uRes/(uU*40.))-.5)*$wob*.004+uMv*.15*sin(uPh),0.,1.)'], ['smoothstep(0.,1.,x-float(i))', 'smoothstep($step*.005,1.-$step*.00499,x-float(i))']]],
    limit: [[pc('grit', 'Manchas grandes', 'Large blotches', 200), pm('slope', 'Mais luz de um lado', 'More light on one side', 100), dg('ang', 'Que lado', 'Which side', 180, 90), pc('line', 'Só o contorno', 'Outline only', 100)], [
      ['k=smoothstep(t-s,t+s,lum(c));', 'l0=lum(c)+(noise(uv*uRes/(uU*60.)+5.)-.5)*$grit*.008+dot(uv-.5,vec2(cos(radians($ang)),sin(radians($ang))))*$slope*.012, k=smoothstep(t-s,t+s,l0); k=mix(k,1.-smoothstep(.02,.05,abs(l0-t)),$line*.01);']]],
    weave: [[pc('curve', 'Fita arredondada', 'Rounded ribbon', 200), pc('mess', 'Fitas tortas', 'Crooked ribbons', 200)], [
      ['g=p*uP[0]', 'g=p*uP[0]+vec2(sin(p.y*9.),sin(p.x*9.+2.))*$mess*.004'], ['(1.-s*uP[3]*.01)', '(1.-s*uP[3]*.01)*(1.-$curve*.01*pow(abs(ac)*2.,3.)*.7)']]],
  };
};

// ---- Acabamento: igual em todo efeito que mexe na imagem ----
const NAMES = ['Ajuste geral', 'Overall adjust'];
const finish = (r, n) => [
  r('zZoom', 'Zoom geral', 'Overall zoom', -80, 400, 1, 0, '%', 0, 0),
  r('zTurn', 'Rotação geral', 'Overall rotation', -180, 180, 1, 0, '°', 0, 0),
  r('zWave', 'Onda geral', 'Overall ripple', 0, 1000, 1, 0, '%', 0, 0),
  r('zJit', 'Jitter geral', 'Overall jitter', 0, 1000, 1, 0, '%', 0, 0),
  n('zPix', 'Pixelar', 'Pixelate', 0, 60, 1, 0, 0, 0),
  r('zLite', 'Brilho final', 'Final brightness', -100, 100, 1, 0, '%', 0, 0),
  r('zCon', 'Contraste final', 'Final contrast', -100, 200, 1, 0, '%', 0, 0),
  r('zSat', 'Saturação final', 'Final saturation', -100, 300, 1, 0, '%', 0, 0),
  r('zHue', 'Hue final', 'Final hue', -180, 180, 1, 0, '°', 0, 0),
].map((p) => ({ ...p, fin: 1 }));
export const FINISH_GLSL = `
vec4 fx(vec2 uv){ vec2 u=uv;
  if($zPix>0.){ float B=max(1.,floor(($zPix+1.)*uU+.5)); u=(floor(u*uRes/B)+.5)*B/uRes; }
  if($zZoom!=0.||$zTurn!=0.||$zWave>0.||$zJit>0.){ vec2 p=rot(radians($zTurn))*Q(u)/(1.+$zZoom*.01); p+=vec2(sin(p.y*19.+uPh),cos(p.x*15.+uPh))*$zWave*.0003;
    p.x+=(hash(vec2(floor(u.y*uRes.y/(uU*5.)),floor(TURN*uPh/6.2831853*12.)))-.5)*$zJit*.0009; u=1.-abs(mod(iQ(p),2.)-1.); }
  vec4 c=fxOwn(u);
  if($zHue!=0.){ float a=radians($zHue), s=sin(a), k=cos(a); vec3 w=vec3(.57735); c.rgb=c.rgb*k+cross(w,c.rgb)*s+w*dot(w,c.rgb)*(1.-k); }
  if($zSat!=0.) c.rgb=mix(vec3(lum(c.rgb)),c.rgb,1.+$zSat*.01);
  if($zCon!=0.) c.rgb=(c.rgb-.5)*(1.+$zCon*.01)+.5;
  if($zLite!=0.) c.rgb+=$zLite*.008;
  return vec4(clamp(c.rgb,0.,1.),c.a); }`;
// ajuste de cor já é acabamento, e estes têm conta própria
const PLAIN = ['dither', 'curve', 'lut', 'hsl', 'tune', 'grade', 'mixer', 'swapc', 'formula', ...MIX_IDS, ...FIELD_IDS];

// até onde cada um muda o desenho de verdade: medido, o resto da barra era parado
const ENDS = {
  edgeshade: { soft: 400 }, glint: { amt: 200 }, vhs: { foot: 220 }, mask: { size: 400, near: 175 }, matter: { rim: 84, size: 300 },
  rand: { size: 1000 }, rays: { len: 150 }, coords: { zoom: 1200 },
};
// ajuste que só faz efeito com outro ligado: aparece junto com ele
const NEEDS_ON = {
  negative: { soft: (v) => v.from > 0 }, // sem Threshold não há borda pra suavizar
  blades: { order: (v) => v.col === 0 }, crystal: { order: (v) => v.color === 1 }, disc: { order: (v) => v.col === 0 }, ferro: { order: (v) => v.color === 1 },
  fire: { order: (v) => v.color === 1 }, flap: { order: (v) => v.col === 0 }, flatink: { order: (v) => v.by === 1 }, glint: { order: (v) => v.color === 1 },
  snow: { order: (v) => v.color === 1 }, tilt: { order: (v) => v.mat === 2 }, toy: { order: (v) => v.col === 2 }, sheen: { order: (v) => v.tint > 0 },
  echoicon: { order: (v) => v.fill === 3 }, clock: { angle: (v) => !v.ring && v.late > 0 }, grade: { mh: (v) => v.ms > 0 || v.duo > 0 },
  limit: { ang: (v) => v.slope > 0 }, shimmer: { ang: (v) => [1, 3, 5, 6].includes(v.kind) }, coords: { y: (v) => v.kind > 0 },
  cloud: { order: (v) => (v.color > 1 && v.color < 5) || v.scan > 0 },
};

export function enrich(EFFECTS, { r, n }) {
  const more = MORE(r, n);
  for (const e of EFFECTS) {
    const keys = (glsl) => glsl.replace(/\$(\w+)/g, (_, k) => {
      const i = e.p.findIndex((p) => p.k === k);
      if (i < 0) throw new Error(`${e.id}: ${k}`);
      return `uP[${i}]`;
    });
    if (more[e.id]) {
      const [ps, subs] = more[e.id];
      // o que não é fração vai longe: o começo do slider é fino, o fim é exagero
      e.p.push(...ps.map((p) => ({ ...p, was: p.def, ...(p.unit === '%' && p.max >= 200 ? { max: 1000, min: p.min < 0 ? -1000 : 0 } : {}) })));
      for (const [a, b] of subs) {
        if (e.glsl.split(a).length !== 2) throw new Error(`${e.id}: trecho "${a}" aparece ${e.glsl.split(a).length - 1} vezes`);
        e.glsl = keys(e.glsl.replace(a, () => b));
      }
    }
    // o borrado destes lê a versão reduzida da imagem
    if (['glass', 'split', 'edgeshade'].includes(e.id)) e.mip = true;
    // o rumo do pincel só aparece com pincelada comprida ou cerdas
    if (e.id === 'brush') e.show = { ...e.show, dir: (v) => v.long !== 0 || v.rough > 0 };
    if (NEEDS_ON[e.id]) e.show = { ...e.show, ...NEEDS_ON[e.id] };
    for (const [k, max] of Object.entries(ENDS[e.id] || {})) {
      const i = e.p.findIndex((p) => p.k === k);
      if (i < 0) throw new Error(`${e.id}: ${k}`);
      e.p[i] = { ...e.p[i], max, ...(e.p[i].hi > max && { hi: max }) };
    }
    if (PLAIN.includes(e.id)) continue;
    if (e.glsl.split('vec4 fx(vec2 uv)').length !== 2) throw new Error(`${e.id}: sem entrada`);
    const fin = finish(r, n);
    e.p.push(...fin, ...(e.late || []));
    if (e.parts) e.parts.push([...NAMES, fin.map((p) => p.k)]);
    e.glsl = keys(e.glsl.replace('vec4 fx(vec2 uv)', 'vec4 fxOwn(vec2 uv)') + FINISH_GLSL);
  }
}
export const FINISH_NAME = NAMES;
