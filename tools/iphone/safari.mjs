// Usa o Kata no Safari do iPhone simulado: abre cada aba, toca, sorteia, mede
// quadros por segundo, baixa cada tipo de arquivo e tira fotos da tela.
import fs from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
const URL_ = process.env.KATA || 'https://kata.kenjilambert.com/';
const OUT = 'saida';
fs.mkdirSync(OUT, { recursive: true });
const rep = [];
const say = (...a) => { const l = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); console.log(l); rep.push(l); fs.writeFileSync(OUT + '/relatorio.txt', rep.join('\n')); };
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const drv = spawn('safaridriver', ['-p', '4445'], { stdio: 'inherit' });
await W(2500);
const B = 'http://127.0.0.1:4445';
const call = async (m, p, b) => { const r = await (await fetch(B + p, { method: m, body: b ? JSON.stringify(b) : undefined, headers: { 'content-type': 'application/json' } })).json(); if (r.value?.error) throw new Error(r.value.error + ': ' + String(r.value.message).slice(0, 300)); return r.value; };
let s;
for (let i = 0; i < 4 && !s; i++) try { s = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': process.env.UDID } } }); } catch (e) { say('sessão', e.message); await W(8000); }
if (!s) process.exit(1);
say('aparelho', s.capabilities);
const S = '/session/' + s.sessionId;
await call('POST', S + '/timeouts', { script: 60000, pageLoad: 90000 });
// corpo de função async; "return" devolve
const ev = async (js) => call('POST', S + '/execute/async', { script: `const done=arguments[arguments.length-1];(async()=>{${js}})().then(v=>done(v===undefined?null:v),e=>done('EXC '+(e&&e.stack||e)))`, args: [] });
const shot = async (n) => { try { execFileSync('xcrun', ['simctl', 'io', process.env.UDID, 'screenshot', '--type=jpeg', `${OUT}/${n}.jpg`], { stdio: 'ignore' }); } catch (e) { say('foto', n, e.message); } };
const SPY = `if(!window.__e){window.__e=[];addEventListener('error',e=>__e.push('ERRO '+(e.message||e.target?.src||e.target?.href)+' '+(e.filename||'')+':'+(e.lineno||'')),true);addEventListener('unhandledrejection',e=>__e.push('PROMESSA '+(e.reason?.stack||e.reason)));const c=console.error;console.error=(...a)=>{__e.push('CONSOLE '+a.join(' ').slice(0,300));c(...a)}}`;
const errs = async () => { const e = await ev('return window.__e||[]'); return Array.isArray(e) ? e : [e]; };
// toque de dedo, pela posição na tela da página
const tapAt = async (x, y) => { await call('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 90 }, { type: 'pointerUp', button: 0 }] }] }); await W(350); };
const swipe = async (x0, y0, x1, y1) => { const st = []; for (let i = 1; i <= 8; i++) st.push({ type: 'pointerMove', duration: 40, x: Math.round(x0 + ((x1 - x0) * i) / 8), y: Math.round(y0 + ((y1 - y0) * i) / 8) }); await call('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x0), y: Math.round(y0) }, { type: 'pointerDown', button: 0 }, ...st, { type: 'pointerUp', button: 0 }] }] }); await W(400); };
const spot = (q) => ev(`const b=${q};if(!b||!b.getClientRects().length)return null;b.scrollIntoView({block:'center',inline:'center'});await new Promise(r=>setTimeout(r,250));const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button,a,label,[role]')===b.closest('button,a,label,[role]')]`);
const tap = async (q, nome) => { const p = await spot(q); if (!Array.isArray(p)) { say('  sem botão', nome || q); return false; } if (!p[2]) say('  coberto?', nome || q); await tapAt(p[0], p[1]); return true; };
const btn = (re) => `[...document.querySelectorAll('button,a,label')].find(b=>b.getClientRects().length&&${re}.test(b.textContent.trim()))`;
const go = async (hash = '') => { await call('POST', S + '/url', { url: URL_ + '?n=' + Date.now() + hash }); await ev(SPY); };
const step = async (n, f) => { const t = Date.now(); try { const r = await f(); say(n, Date.now() - t + ' ms', r ?? ''); } catch (e) { say(n, 'FALHOU', e.message); await shot('falha_' + n.replace(/\W+/g, '_')); } };

await step('abertura', async () => { await go(); await W(4000); await shot('00_abertura'); return errs(); });
await ev(`try{localStorage.setItem('kata-abertura','1');localStorage.setItem('kata-guia','1');localStorage.setItem('kata-guia-abas','off')}catch{}`);
await step('placa de vídeo', () => ev(`const g=document.createElement('canvas').getContext('webgl2');const i=g?.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!g,placa:g&&g.getParameter(i?i.UNMASKED_RENDERER_WEBGL:g.RENDERER),textura:g?.getParameter(g.MAX_TEXTURE_SIZE),tela:[innerWidth,innerHeight,devicePixelRatio],webcodecs:typeof VideoEncoder,share:!!navigator.canShare,gravador:typeof MediaRecorder,mp4:typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported('video/mp4'),offscreen:typeof OffscreenCanvas}`));
await go(); await W(2500);
await step('recusa cookies', () => tap(btn('/^(Recusar|Decline|Reject)$/'), 'recusar cookies'));

const TABS = ['grid-icons', 'mosaic', 'texture', 'object', 'gradient', 'illusion', 'type', 'sound', 'video', 'studio'];
const LUCKY = `[...document.querySelectorAll('.dk-star,.dk-lucky')].find(b=>b.getClientRects().length)`;
for (const [i, t] of TABS.entries()) await step('aba ' + t, async () => {
  await ev(`document.getElementById('module-tab-${t}').click()`); await W(3500);
  await shot(`${String(i + 1).padStart(2, '0')}_${t}`);
  for (let k = 0; k < 3; k++) { await tap(LUCKY, 'sorte'); await W(500); }
  await W(700); await shot(`${String(i + 1).padStart(2, '0')}_${t}_sorte`);
  const r = await ev(`let f=0;await new Promise(d=>{const a=performance.now();const g=()=>{f++;performance.now()-a<1500?requestAnimationFrame(g):d()};requestAnimationFrame(g)});const v=[...document.querySelectorAll('canvas')].filter(c=>c.getClientRects().length&&c.getBoundingClientRect().width>150)[0];return {fps:Math.round(f/1.5),sobra:document.documentElement.scrollWidth-innerWidth,tela:v?[v.width,v.height]:0}`);
  return { ...r, erros: (await errs()).slice(-5) };
});

// baixar: no iPhone o Kata abre a folha de compartilhar; aqui ela é trocada por
// uma que só anota o arquivo, e o link de baixar também
const CATCH = `window.__f=[];const note=async(b,n)=>{const o={n,t:b.type,k:Math.round(b.size/1024)};try{if(/image/.test(b.type)&&!/svg|photoshop/.test(b.type)){const m=await createImageBitmap(b);o.px=[m.width,m.height];const c=new OffscreenCanvas(32,32).getContext('2d');c.drawImage(m,0,0,32,32);const d=c.getImageData(0,0,32,32).data;o.cores=new Set(Array.from({length:1024},(_,i)=>d[i*4]+','+d[i*4+1]+','+d[i*4+2])).size}if(/video/.test(b.type)){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=URL.createObjectURL(b);await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=()=>j(new Error('vídeo não abre'));setTimeout(()=>j(new Error('vídeo demorou')),9000)});o.px=[v.videoWidth,v.videoHeight];o.s=v.duration}}catch(e){o.ruim=String(e)}__f.push(o)};
navigator.canShare=()=>true;navigator.share=async(d)=>{for(const f of d.files||[])await note(f,f.name)};
const U=URL.createObjectURL,M=new Map();URL.createObjectURL=(b)=>{const u=U.call(URL,b);M.set(u,b);return u};
const C=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download!==''||this.hasAttribute('download')){const b=M.get(this.href);if(b){note(b,this.download);return}}return C.call(this)}`;
const got = async (n, ms = 40000) => { for (let t = 0; t < ms; t += 500) { const f = await ev('return window.__f.splice(0)'); if (f?.length) return f; await W(500); } return 'NADA CHEGOU: ' + (await ev("return [...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / ')")); };
await go(); await W(2500);
await ev(`document.getElementById('module-tab-studio').click()`); await W(4000); await ev(CATCH);
await step('studio: abre o Baixar', async () => { await tap("document.querySelector('.pp-out')", 'baixar'); await W(900); await shot('20_baixar'); return ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(x=>/baix|download|salvar|photoshop|vetor|estampa|png|gif|vídeo|video/i.test(x))`); });
for (const [n, re] of [['imagem', '/^(Baixar|Salvar) (PNG|JPG|WebP|imagem|a imagem|foto)/i'], ['psd', '/Photoshop com|Photoshop with/'], ['vetor', '/Baixar em vetor|Download as vector/'], ['estampa', '/Baixar a estampa|Download the pattern|Download pattern/'], ['gif', '/^Baixar GIF|^GIF$|em GIF/i'], ['vídeo', '/^(Baixar|Gravar)( o)? (vídeo|MP4)/i']]) await step('baixa ' + n, async () => { if (!(await tap(btn(re), n))) return; return { arq: await got(n), erros: (await errs()).slice(-3) }; });
await shot('21_depois');

for (const t of ['grid-icons', 'gradient', 'object']) await step('baixa em ' + t, async () => {
  await go(); await W(2000); await ev(`document.getElementById('module-tab-${t}').click()`); await W(3000); await ev(CATCH);
  if (!(await tap("document.querySelector('.pp-out')", 'baixar'))) return; await W(900); await shot('22_baixar_' + t);
  const l = await ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(Boolean).slice(0,60)`);
  await tap(btn('/^(Baixar|Salvar)/'), 'baixar'); return { arq: await got(t, 25000), l, erros: await errs() };
});

// gestos: arrastar a foto com o dedo muda a arte e a página não rola junto
await step('arrastar no Studio', async () => {
  await go(); await W(2000); await ev(`document.getElementById('module-tab-studio').click()`); await W(4000);
  const r = await ev(`const r=document.querySelector('.ph-stage canvas, canvas').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,innerHeight]`);
  const st = () => ev(`return JSON.stringify([window.__kataStudio?.state.layers.map(l=>[l.x,l.y,l.zoom]),scrollY])`);
  const a = await st(); await swipe(r[0], r[1], r[0] + 70, r[1] + 50); const b = await st(); await shot('30_arrastar');
  return { mudou: a !== b, a, b, erros: await errs() };
});
await step('de lado', async () => { execFileSync('true'); return ev(`return {folga:getComputedStyle(document.documentElement).getPropertyValue('--safe-b')||'',alto:[innerHeight,visualViewport.height,screen.height]}`); });
await step('página Sobre', async () => { await call('POST', S + '/url', { url: URL_ + 'sobre/' }); await ev(SPY); await W(3500); await shot('40_sobre'); return ev('return {sobra:document.documentElement.scrollWidth-innerWidth,t:document.title,e:window.__e}'); });
say('fim');
await call('DELETE', S).catch(() => {});
drv.kill();
process.exit(0);
