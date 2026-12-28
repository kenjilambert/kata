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
// o Safari do simulador às vezes não acorda: abre antes e reinicia entre tentativas
const sim = (...x) => { try { execFileSync('xcrun', ['simctl', ...x], { stdio: 'ignore', timeout: 90000 }); } catch (e) { say('simctl', x[0], e.message.slice(0, 120)); } };
sim('openurl', process.env.UDID, 'http://127.0.0.1:5561/sobre/'); await W(15000);
for (let i = 0; i < 6 && !s; i++) try {
  if (i) { sim('terminate', process.env.UDID, 'com.apple.mobilesafari'); if (i === 3) { sim('shutdown', process.env.UDID); sim('boot', process.env.UDID); sim('bootstatus', process.env.UDID, '-b'); } await W(4000); sim('launch', process.env.UDID, 'com.apple.mobilesafari'); await W(12000); }
  s = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': process.env.UDID } } }); } catch (e) { say('sessão', e.message); await W(8000); }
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
const spot = (q) => ev(`const b=${q};if(!b||!b.getClientRects().length)return null;let r;for(let i=0;i<6;i++){b.scrollIntoView({block:'center',inline:'center'});await new Promise(r=>setTimeout(r,250));r=b.getBoundingClientRect();const y=r.y+r.height/2,x=r.x+r.width/2;if(y>0&&y<innerHeight&&x>0&&x<innerWidth)break}return [r.x+r.width/2,r.y+r.height/2,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button,a,label,[role]')===b.closest('button,a,label,[role]')]`);
const tap = async (q, nome) => { const p = await spot(q); if (!Array.isArray(p)) { say('  sem botão', nome || q); return false; } if (!p[2]) say('  coberto?', nome || q); await ev(`window.__hit=0;const b=${q};b.addEventListener('click',()=>window.__hit=1,{once:true,capture:true})`); await tapAt(p[0], p[1]); if (!(await ev('return window.__hit'))) { say('  toque não virou clique', nome || q); const el = await call('POST', S + '/element', { using: 'css selector', value: 'body' }).catch(() => 0); const id = await call('POST', S + '/execute/sync', { script: `return ${q}`, args: [] }).catch(() => 0); if (id) await call('POST', S + '/element/' + Object.values(id)[0] + '/click', {}).catch((e) => say('  clique', e.message)); await W(300); if (!(await ev('return window.__hit'))) { await ev(`(${q})?.click()`); say('  nem o clique do driver'); } } return true; };
const btn = (re) => `[...document.querySelectorAll('button,a,label')].find(b=>b.getClientRects().length&&${re}.test(b.textContent.trim()))`;
const go = async (hash = '') => { await call('POST', S + '/url', { url: URL_ + '?n=' + Date.now() + hash }); await ev(SPY); };
// SO: roda só os passos com esse nome (teste curto)
const step = async (n, f) => { if (process.env.SO && !new RegExp(process.env.SO).test(n)) return; const t = Date.now(); try { const r = await f(); say(n, Date.now() - t + ' ms', r ?? ''); } catch (e) { say(n, 'FALHOU', e.message); await shot('falha_' + n.replace(/\W+/g, '_')); } };

await step('abertura', async () => { await go(); await W(4000); await shot('00_abertura'); await device('00_aparelho'); return errs(); });
// o Safari novo abre com um balão de dica por cima, que engole os toques
await step('dispensa o balão', async () => { await ev(`window.__t=[];for(const k of ['touchstart','pointerdown','pointercancel','click'])addEventListener(k,e=>__t.push(k),true)`); for (let i = 0; i < 4; i++) { await tapAt(200, 330); } await W(800); await device('00_aparelho_depois'); return ev('return window.__t.splice(0)'); });
await ev(`try{localStorage.setItem('kata-abertura','1');localStorage.setItem('kata-guia','1');localStorage.setItem('kata-guia-abas','off')}catch{}`);
await step('placa de vídeo', () => ev(`const g=document.createElement('canvas').getContext('webgl2');const i=g?.getExtension('WEBGL_debug_renderer_info');return {webgl2:!!g,placa:g&&g.getParameter(i?i.UNMASKED_RENDERER_WEBGL:g.RENDERER),textura:g?.getParameter(g.MAX_TEXTURE_SIZE),tela:[innerWidth,innerHeight,devicePixelRatio],webcodecs:typeof VideoEncoder,share:!!navigator.canShare,gravador:typeof MediaRecorder,mp4:typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported('video/mp4'),offscreen:typeof OffscreenCanvas}`));
await go(); await W(7000);
await step('recusa cookies', () => tap(btn('/^(Recusar|Decline|Reject)$/'), 'recusar cookies'));


await step('menus da gaveta', async () => {
  let n = 0; const ruins = [];
  for (const t of ['type', 'grid-icons', 'texture', 'video']) {
    await ev(`document.getElementById('module-tab-${t}').click()`); await W(3000);
    const pgs = await ev("return [...document.querySelectorAll('.pp-tabs .pp-tab,.ps-bar .pp-tab')].map(b=>b.dataset.tab).filter((v,i,a)=>v&&v!=='add'&&v!=='cam'&&a.indexOf(v)===i)");
    for (const pg of pgs) {
      await ev(`const b=document.querySelector('[data-tab="${pg}"]');if(b.getAttribute('aria-expanded')!=='true')b.click()`); await W(800);
      const V = "[...document.querySelectorAll('.ps-sheet .control-select-trigger,.ps-sheet .icon-select-trigger')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden')";
      const c = await ev(`return ${V}.length`);
      for (let i = 0; i < c; i++) {
        await W(900); await tap(`${V}[${i}]`, 'menu'); await W(700);
        const r = await ev(`const P=[...document.querySelectorAll('.control-select.open .control-select-panel,.icon-select-panel:not(.motion-ghost)')].find(q=>q.getClientRects().length);if(!P)return 'nao abriu';const b=P.getBoundingClientRect();const os=[...P.querySelectorAll('button')].filter(o=>{const r=o.getBoundingClientRect(),y=r.y+r.height/2;return y>b.top&&y<b.bottom});return {top:Math.round(b.top),h:Math.round(b.height),op:os.length,cobertas:os.filter(o=>{const r=o.getBoundingClientRect();return !o.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).length,cima:P.matches(':popover-open')}`);
        n++; await device('m_' + t + '_' + pg + '_' + i); if (typeof r === 'string' || r.cobertas || r.top < 0) ruins.push([t, pg, i, r]); else say('  ok', t, pg, i, r);
        await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
      }
    }
  }
  return { n, ruins, erros: await errs() };
});
const TABS = ['grid-icons', 'mosaic', 'texture', 'object', 'gradient', 'illusion', 'type', 'sound', 'video', 'studio'];
const LUCKY = `[...document.querySelectorAll('.pp-star,.dk-star')].find(b=>b.getClientRects().length)`;
if (process.env.SO) { await call('DELETE', S); drv.kill(); process.exit(0); }
for (const [i, t] of TABS.entries()) await step('aba ' + t, async () => {
  await ev(`document.getElementById('module-tab-${t}').click()`); await W(3500);
  await shot(`${String(i + 1).padStart(2, '0')}_${t}`);
  for (let k = 0; k < 3; k++) { await tap(LUCKY, 'sorte'); await W(500); }
  await W(700); await shot(`${String(i + 1).padStart(2, '0')}_${t}_sorte`);
  const r = await ev(`let f=0;await new Promise(d=>{const a=performance.now();const g=()=>{f++;performance.now()-a<1500?requestAnimationFrame(g):d()};requestAnimationFrame(g)});const v=[...document.querySelectorAll('canvas')].filter(c=>c.getClientRects().length&&c.getBoundingClientRect().width>150)[0];return {fps:Math.round(f/1.5),sobra:document.documentElement.scrollWidth-innerWidth,tela:v?[v.width,v.height]:0}`);
  return { ...r, aviso: await ev(`return document.querySelector('.gl-fail')?.textContent||''`), erros: await ev('return window.__e.splice(0)') };
});

await step('acabamento e peças soltas', async () => { const o = [];
  for (const [t, id, ns] of [['grid-icons', 'loose', [2, 4]], ['mosaic', 'loose', [2, 4]], ['object', 'finish', [4, 7]], ['gradient', 'finish', [4, 7, 9]], ['sound', 'finish', [4, 7, 9]], ['video', 'finish', [4, 7, 9]]]) {
    await ev(`document.getElementById('module-tab-${t}').click()`); await W(3500);
    const n = await ev(`const q=()=>[...document.querySelectorAll('[data-section-id=${id}] [role=slider]')];for(const n of ${JSON.stringify(ns)})for(let i=0;i<8;i++)q()[n]?.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',shiftKey:true,bubbles:true}));return q().filter(r=>+r.getAttribute('aria-valuenow')).length`);
    await W(1500); await shot('15_novo_' + t);
    o.push([t, n, await ev(`let f=0;await new Promise(d=>{const a=performance.now();const g=()=>{f++;performance.now()-a<1500?requestAnimationFrame(g):d()};requestAnimationFrame(g)});return Math.round(f/1.5)`), await ev('return window.__e.splice(0)')]);
  } return o; });

await step('efeitos no Safari', async () => { await ev(`document.getElementById('module-tab-studio').click()`); await W(3500); await ev('window.__e.splice(0)');
  const r = []; for (let a = 0; a < 200; a += 8) r.push(await ev(`const m=await import([...performance.getEntriesByType('resource')].map(r=>r.name).find(n=>/studio\\/effects\\.js/.test(n)));const k=window.__kataStudio;const out=[];for(const e of m.EFFECTS.slice(${a},${a + 8})){const x=k.engine.mini(90,112,{stack:[m.makeFx(e.id)]});let y=1;if(['vhs','crt','bands'].includes(e.id)){const f=m.makeFx(e.id),q=e.p.filter(q=>q.t==='r').pop();f.q={[q.k]:[10,70,1]};y=k.engine.mini(90,112,{stack:[f]})}if(!x||!y)out.push(e.id)}return out`));
  return { sem: r.flat(), erros: await ev('return window.__e.splice(0)'), limite: await ev(`return document.createElement('canvas').getContext('webgl2').getParameter(36349)`) }; });
await step('recarregar guarda o trabalho', async () => { const h = `return [...document.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')||'').find(x=>/^Hist.rico \\d/.test(x))`; const o = []; for (const t of ['grid-icons', 'texture', 'studio']) { await ev(`document.getElementById('module-tab-${t}').click()`); await W(3500); await tap(LUCKY, 'sorte'); await W(2500); const a = await ev(h); await call('POST', S + '/refresh', {}); await ev(SPY); await W(6000); o.push([t, a, await ev(h), await ev(`return document.querySelector('[id^=module-tab-][aria-selected=true],[id^=module-tab-].active')?.id||''`)]); } return o; });
await step('fita VHS no painel', async () => { await ev(`const m=await import([...performance.getEntriesByType('resource')].map(r=>r.name).find(n=>/studio\\/effects\\.js/.test(n)));const k=window.__kataStudio;k.state.stack=[m.makeFx('vhs')];k.update();k.buildSidebar();`); await W(1500); await shot('60_vhs'); await tap(btn('/^(Tracking)$/'), 'parte Tracking'); await W(700); await shot('61_vhs_tracking');
  return ev(`let n=0;const t=performance.now();await new Promise(d=>{const g=()=>{n++;window.__kataStudio.update();performance.now()-t<2000?requestAnimationFrame(g):d()};g()});return {fps:Math.round(n/2),erros:window.__e.splice(0)}`); });

// baixar: no iPhone o Kata abre a folha de compartilhar; aqui ela é trocada por
// uma que só anota o arquivo, e o link de baixar também
const CATCH = `window.__f=[];const note=async(b,n)=>{const o={n,t:b.type,k:Math.round(b.size/1024)};try{if(/image/.test(b.type)&&!/svg|photoshop/.test(b.type)){const m=await createImageBitmap(b);o.px=[m.width,m.height];const c=new OffscreenCanvas(32,32).getContext('2d');c.drawImage(m,0,0,32,32);const d=c.getImageData(0,0,32,32).data;o.cores=new Set(Array.from({length:1024},(_,i)=>d[i*4]+','+d[i*4+1]+','+d[i*4+2])).size}if(/video/.test(b.type)){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=URL.createObjectURL(b);(window.__v=window.__v||[]).push(b);v.style.cssText='position:fixed;top:0;width:90px';document.body.append(v);v.play().catch(e=>{o.play=String(e)});await new Promise((r,j)=>{v.ontimeupdate=()=>v.currentTime>.3&&r();v.onerror=()=>j(new Error('vídeo não abre'));setTimeout(()=>j(new Error('vídeo demorou')),9000)});o.px=[v.videoWidth,v.videoHeight];o.s=v.duration;o.tocou=v.currentTime;v.remove()}}catch(e){o.ruim=String(e)}__f.push(o)};
navigator.canShare=()=>true;navigator.share=async(d)=>{for(const f of d.files||[])await note(f,f.name)};
const U=URL.createObjectURL,M=new Map();URL.createObjectURL=(b)=>{const u=U.call(URL,b);M.set(u,b);return u};
const C=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download!==''||this.hasAttribute('download')){const b=M.get(this.href);if(b){note(b,this.download);return}}return C.call(this)}`;
const dock = (f) => `[...document.querySelectorAll('.ob-dock button')].find(b=>b.getClientRects().length&&b.textContent.trim()==='${f}')`;
const got = async (n, ms = 40000) => { for (let t = 0; t < ms; t += 500) { const f = await ev('return window.__f.splice(0)'); if (f?.length) return f; await W(500); } return 'NADA CHEGOU: ' + (await ev("return [...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' / ')")); };
await go(); await W(2500);
await ev(`document.getElementById('module-tab-studio').click()`); await W(4000); await ev(CATCH);
await step('studio: abre o Baixar', async () => { await tap("document.querySelector('.pp-out')", 'baixar'); await W(900); await shot('20_baixar'); return ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(x=>/baix|download|salvar|photoshop|vetor|estampa|png|gif|vídeo|video/i.test(x))`); });
await step('studio: botões', () => ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(Boolean)`));
for (const [n, re] of [['PNG', '/^(PNG|Baixar PNG|Imagem|Baixar imagem|Baixar a imagem)$/'], ['SVG', '/^SVG$/'], ['GIF', '/^GIF$/'], ['Vídeo', '/^V[ií]deo$/'], ['PSD', '/Photoshop com/'], ['vetor', '/Baixar em vetor/'], ['estampa', '/Baixar a estampa/']]) await step('studio baixa ' + n, async () => { if (!(await tap(btn(re), n))) return; return { arq: await got(n, 60000), erros: (await errs()).slice(-3) }; });
await shot('21_depois');

for (const t of ['grid-icons', 'mosaic', 'texture', 'gradient', 'object', 'type']) await step('baixa em ' + t, async () => {
  await go(); await W(2000); await ev(`document.getElementById('module-tab-${t}').click()`); await W(3000); await ev(CATCH);
  if (!(await tap("document.querySelector('.pp-out')", 'baixar'))) return; await W(900); await shot('22_baixar_' + t);
  const l = await ev(`return [...document.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.textContent.trim()).filter(Boolean).slice(0,60)`);
  const out = {}; for (const f of ['PNG', 'SVG', 'GIF', 'Vídeo']) { if (!(await ev(`return !!${dock(f)}`))) continue; await tap(dock(f), f); out[f] = await got(t, 45000); } return { out, l: l.slice(-25), erros: await errs() };
});

// gestos: arrastar a foto com o dedo muda a arte e a página não rola junto
await step('testa com vídeo e guarda', async () => { const o = []; for (const tab of (process.env.ABAS || 'texture type sound video object illusion gradient').split(' ')) {
  await go(); await W(2500); await ev(`document.getElementById('module-tab-${tab}').click()`); await W(4500); await ev(CATCH);
  await ev(`window.__b=[...document.querySelectorAll('.ob-dock button')].find(b=>/^V.deo$/.test(b.textContent.trim()));__b.click()`);
  await W(4500); await ev(`const b=__b.isConnected?__b:[...document.querySelectorAll('.ob-dock button')].find(b=>/^Parar/.test(b.textContent.trim()));if(/^Parar/.test(b?.textContent.trim()||'')&&/sound|video|object/.test('${tab}'))b.click()`);
  const f = await got(1, 60000); o.push([tab, f]);
  const n = await ev(`const b=(window.__v||[]).at(-1);if(!b)return 0;window.__h=new Uint8Array(await b.arrayBuffer());return __h.length`);
  if (n) { const parts = []; for (let i = 0; i < n; i += 1.5e6) parts.push(Buffer.from(await ev(`const s=__h.subarray(${i},${i}+1500000);let t='';for(let k=0;k<s.length;k+=8192)t+=String.fromCharCode(...s.subarray(k,k+8192));return btoa(t)`), 'base64')); fs.writeFileSync(OUT + '/video_' + tab + '.mp4', Buffer.concat(parts)); }
} return o; });
await step('arrastar no Studio', async () => {
  await go(); await W(2000); await ev(`document.getElementById('module-tab-studio').click()`); await W(4000);
  const r = await ev(`const r=document.querySelector('.ph-stage canvas, canvas').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,innerHeight]`);
  const st = () => ev(`return JSON.stringify([window.__kataStudio?.state.layers.map(l=>[l.x,l.y,l.zoom]),scrollY])`);
  const a = await st(); await swipe(r[0], r[1], r[0] + 70, r[1] + 50); const b = await st(); await shot('30_arrastar');
  return { mudou: a !== b, a, b, erros: await errs() };
});
await step('vidro com luz', async () => {
  await ev(`const E=await import([...document.querySelectorAll('script[type=importmap]')].length?'/src/modules/studio/effects.js':'/src/modules/studio/effects.js');const k=window.__kataStudio;k.state.stack=[E.makeFx('litglass',{wire:30})];k.update();k.buildSidebar()`); await W(2500); await shot('31_vidro');
  const r = await ev(`const r=document.querySelector('.ph-stage canvas, canvas').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]`); const v = () => ev('return window.__kataStudio.state.stack[0].v.slice(7,9)'); const a = await v();
  await swipe(r[0] + 60, r[1] + 60, r[0] - 90, r[1] - 80); await W(1200); await shot('32_vidro_dedo');
  return { a, b: await v(), fps: await ev(`let f=0;await new Promise(d=>{const a=performance.now();const g=()=>{f++;window.__kataStudio.engine.invalidate();performance.now()-a<1500?requestAnimationFrame(g):d()};g()});return Math.round(f/1.5)`), erros: await errs() };
});
await step('de lado', async () => { execFileSync('true'); return ev(`return {folga:getComputedStyle(document.documentElement).getPropertyValue('--safe-b')||'',alto:[innerHeight,visualViewport.height,screen.height]}`); });
await step('página Sobre', async () => { await call('POST', S + '/url', { url: URL_ + 'sobre/' }); await ev(SPY); await W(3500); await shot('40_sobre'); return ev('return {sobra:document.documentElement.scrollWidth-innerWidth,t:document.title,e:window.__e}'); });
say('fim');
await call('DELETE', S).catch(() => {});
drv.kill();
process.exit(0);
