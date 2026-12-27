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
const shot = async (n) => { try { fs.writeFileSync(`${OUT}/${n}.png`, Buffer.from(await call('GET', S + '/screenshot'), 'base64')); } catch (e) { say('foto', n, e.message); } };
const device = async (n) => { try { execFileSync('xcrun', ['simctl', 'io', process.env.UDID, 'screenshot', '--type=jpeg', `${OUT}/${n}.jpg`], { stdio: 'ignore' }); } catch (e) { say('foto', n, e.message); } };
const SPY = `if(!window.__e){window.__e=[];addEventListener('error',e=>__e.push('ERRO '+(e.message||e.target?.src||e.target?.href)+' '+(e.filename||'')+':'+(e.lineno||'')),true);addEventListener('unhandledrejection',e=>__e.push('PROMESSA '+(e.reason?.stack||e.reason)));const c=console.error;console.error=(...a)=>{__e.push('CONSOLE '+a.join(' ').slice(0,300));c(...a)}}`;
const errs = async () => { const e = await ev('return window.__e||[]'); return Array.isArray(e) ? e : [e]; };
// toque de dedo, pela posição na tela da página
const tapAt = async (x, y) => { await call('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pause', duration: 90 }, { type: 'pointerUp', button: 0 }] }] }); await W(350); };
const swipe = async (x0, y0, x1, y1) => { const st = []; for (let i = 1; i <= 8; i++) st.push({ type: 'pointerMove', duration: 40, x: Math.round(x0 + ((x1 - x0) * i) / 8), y: Math.round(y0 + ((y1 - y0) * i) / 8) }); await call('POST', S + '/actions', { actions: [{ type: 'pointer', id: 'dedo', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x0), y: Math.round(y0) }, { type: 'pointerDown', button: 0 }, ...st, { type: 'pointerUp', button: 0 }] }] }); await W(400); };
const spot = (q) => ev(`const b=${q};if(!b||!b.getClientRects().length)return null;b.scrollIntoView({block:'center',inline:'center'});await new Promise(r=>setTimeout(r,250));const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button,a,label,[role]')===b.closest('button,a,label,[role]')]`);
const tap = async (q, nome) => { const p = await spot(q); if (!Array.isArray(p)) { say('  sem botão', nome || q); return false; } if (!p[2]) say('  coberto?', nome || q); await ev(`window.__hit=0;const b=${q};b.addEventListener('click',()=>window.__hit=1,{once:true,capture:true})`); await tapAt(p[0], p[1]); if (!(await ev('return window.__hit'))) { say('  toque não virou clique', nome || q); const el = await call('POST', S + '/element', { using: 'css selector', value: 'body' }).catch(() => 0); const id = await call('POST', S + '/execute/sync', { script: `return ${q}`, args: [] }).catch(() => 0); if (id) await call('POST', S + '/element/' + Object.values(id)[0] + '/click', {}).catch((e) => say('  clique', e.message)); await W(300); if (!(await ev('return window.__hit'))) { await ev(`(${q})?.click()`); say('  nem o clique do driver'); } } return true; };
const btn = (re) => `[...document.querySelectorAll('button,a,label')].find(b=>b.getClientRects().length&&${re}.test(b.textContent.trim()))`;
const go = async (hash = '') => { await call('POST', S + '/url', { url: URL_ + '?n=' + Date.now() + hash }); await ev(SPY); };
const step = async (n, f) => { const t = Date.now(); try { const r = await f(); say(n, Date.now() - t + ' ms', r ?? ''); } catch (e) { say(n, 'FALHOU', e.message); await shot('falha_' + n.replace(/\W+/g, '_')); } };

await step('abertura', async () => { await go(); await W(4000); await shot('00_abertura'); await device('00_aparelho'); return errs(); });
// o Safari novo abre com um balão de dica por cima, que engole os toques
await step('dispensa o balão', async () => { await ev(`window.__t=[];for(const k of ['touchstart','pointerdown','pointercancel','click'])addEventListener(k,e=>__t.push(k),true)`); for (let i = 0; i < 4; i++) { await tapAt(200, 330); } await W(800); await device('00_aparelho_depois'); return ev('return window.__t.splice(0)'); });
await ev(`try{localStorage.setItem('kata-abertura','1');localStorage.setItem('kata-guia','1');localStorage.setItem('kata-guia-abas','off')}catch{}`);
await step('placa de vídeo', () => ev(`const g=document.createElement('canvas').getContext('webgl2');const i=g?.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!g,placa:g&&g.getParameter(i?i.UNMASKED_RENDERER_WEBGL:g.RENDERER),textura:g?.getParameter(g.MAX_TEXTURE_SIZE),tela:[innerWidth,innerHeight,devicePixelRatio],webcodecs:typeof VideoEncoder,share:!!navigator.canShare,gravador:typeof MediaRecorder,mp4:typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported('video/mp4'),offscreen:typeof OffscreenCanvas}`));
await go(); await W(7000);
await step('recusa cookies', () => tap(btn('/^(Recusar|Decline|Reject)$/'), 'recusar cookies'));


const RAW = (w, h, mode, cap) => `const c=document.createElement('canvas');c.width=${w};c.height=${h};const x=c.getContext('2d');const out=[];let err='',q=0;const t0=performance.now();
const e=new VideoEncoder({output:(k)=>out.push([Math.round(performance.now()-t0),k.timestamp]),error:(v)=>err=String(v)});
const cfg={codec:'avc1.640034',width:${w},height:${h},bitrate:16e6,framerate:60,avc:{format:'avc'}${mode ? `,latencyMode:'${mode}'` : ''}};const sup=(await VideoEncoder.isConfigSupported(cfg).catch(v=>({supported:String(v)}))).supported;
e.configure(cfg);let sent=0,espera=0;while(sent<60&&performance.now()-t0<20000){if(e.state!=='configured')break;if(e.encodeQueueSize>${cap}){espera++;await new Promise(r=>setTimeout(r,30));continue}x.fillStyle='hsl('+sent*6+' 80% 50%)';x.fillRect(0,0,${w},${h});const f=new VideoFrame(c,{timestamp:Math.round(sent*1e6/60),duration:16667});e.encode(f,{keyFrame:sent%60===0});f.close();sent++;q=Math.max(q,e.encodeQueueSize);await new Promise(r=>setTimeout(r,0))}
const antes=out.length,ms=Math.round(performance.now()-t0),fila=e.encodeQueueSize;const fl=await Promise.race([e.state==='configured'?e.flush().then(()=>'ok',v=>String(v)):'fechado',new Promise(r=>setTimeout(()=>r('EMPACOU'),12000))]);
return {sup,sent,ms,antes,fila,q,espera,flush:fl,total:out.length,fim:Math.round(performance.now()-t0),primeiro:out[0],fora:out.some((o,i)=>i&&o[1]<out[i-1][1]),err}`;
for (const [w, h, m, cap] of [[640, 480, '', 12], [1080, 1652, '', 12], [1080, 1652, 'realtime', 12], [1080, 1652, '', 60], [1080, 1920, 'realtime', 60]]) await step(`cru ${w}x${h} ${m || 'quality'} fila ${cap}`, () => ev(RAW(w, h, m, cap)));
await step('gravador do navegador', () => ev(`const c=document.createElement('canvas');c.width=1080;c.height=1652;const x=c.getContext('2d');const s=c.captureStream(60);const r=new MediaRecorder(s,{mimeType:'video/mp4',videoBitsPerSecond:12e6});const d=[];let err='';r.ondataavailable=e=>d.push(e.data.size);r.onerror=e=>err=String(e.error||e);const end=new Promise(z=>r.onstop=z);let n=0,go=1;const p=()=>{x.fillStyle='hsl('+n*6+' 80% 50%)';x.fillRect(0,0,1080,1652);n++;go&&requestAnimationFrame(p)};p();r.start();await new Promise(z=>setTimeout(z,4000));r.stop();const f=await Promise.race([end.then(()=>'ok'),new Promise(z=>setTimeout(()=>z('EMPACOU'),12000))]);go=0;return {f,d,n,err}`));
const CATCH = `window.__f=[];const U=URL.createObjectURL,M=new Map();URL.createObjectURL=(b)=>{const u=U.call(URL,b);M.set(u,b);return u};const note=async(b,n)=>{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=U.call(URL,b);await new Promise(r=>{v.onloadeddata=v.onerror=r;v.load();setTimeout(r,6000)});window.__f.push({n,t:b.type,k:Math.round(b.size/1024),dur:v.duration,px:[v.videoWidth,v.videoHeight],erro:v.error?.message})};navigator.canShare=()=>true;navigator.share=async(d)=>{for(const f of d.files||[])await note(f,f.name)};const C=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){const b=M.get(this.href);if(b&&this.hasAttribute('download'))return void note(b,this.download);return C.call(this)}`;
for (const t of ['studio', 'type', 'object', 'illusion']) await step('vídeo em ' + t, async () => {
  await go(); await W(2500); await ev(`document.getElementById('module-tab-${t}').click()`); await W(5000); await ev(CATCH);
  await ev(`document.querySelector('.pp-out').click()`); await W(1200);
  const V = `[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length&&/^V[ií]deo$/.test(b.textContent.trim())).at(-1)`;
  const ok = await ev(`const b=${V};b?.click();return !!b`); if (!ok) return 'sem botão';
  const t0 = Date.now(); let parou = 0;
  for (let i = 0; i < 75; i++) { const f = await ev('return window.__f.splice(0)'); if (f.length) return { ms: Date.now() - t0, f, erros: await errs() };
    if (Date.now() - t0 > 12000 && !parou) { parou = 1; await ev(`[...document.querySelectorAll('button')].find(b=>b.getClientRects().length&&/^(Parar|Stop)/.test(b.textContent.trim()))?.click()`); }
    await W(700); }
  await shot('v_' + t); return { nada: true, botoes: await ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(Boolean).slice(0,12)`), erros: await errs() };
});
say('fim');
await call('DELETE', S).catch(() => {});
drv.kill();
process.exit(0);
