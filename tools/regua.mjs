// Régua: mexe em cada slider e em cada chave de uma aba, olha a imagem e reprova
// pelo que a pessoa sente. Precisa do site num servidor local e de um Edge ou
// Chrome aberto com --remote-debugging-port.
//   node tools/regua.mjs --edge 9334 --url http://127.0.0.1:5551/ [--w 1440 --h 900] [--so Cores,Editar] [--controle "Brilho|Borda"] [--parte 0/2] [--antes "js"] aba...
// Cada linha reprovada diz: aba > passo > nome: motivo (e quanto mudou em cada quarto).
import { inflateSync } from 'node:zlib';
import { judge, judgeSwitch, diff, excuse } from './regua-juiz.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv.splice(i, 2)[1]; };
const edge = arg('edge', '9334'), url = arg('url', 'http://127.0.0.1:5551/');
const one = new RegExp(arg('controle', '.'));
const w = +arg('w', 1440), h = +arg('h', 900), only = arg('so', ''), before = arg('antes', ''), part = arg('parte', '0/1').split('/').map(Number);
const all = process.argv.includes('--tudo');
const tabs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const W = (ms) => new Promise((r) => setTimeout(r, ms));

// PNG de 8 bits, RGB ou RGBA, como o navegador manda
function png(buf) {
  let p = 8, wd = 0, ht = 0, ch = 4; const parts = [];
  while (p < buf.length) {
    const n = buf.readUInt32BE(p), t = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { wd = d.readUInt32BE(0); ht = d.readUInt32BE(4); ch = d[9] === 2 ? 3 : 4; }
    if (t === 'IDAT') parts.push(d);
    p += n + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)), row = wd * ch, out = new Uint8Array(row * ht);
  for (let y = 0; y < ht; y++) {
    const f = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= ch ? out[y * row + x - ch] : 0, b = y ? out[(y - 1) * row + x] : 0, c = x >= ch && y ? out[(y - 1) * row + x - ch] : 0;
      const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
      out[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
    }
  }
  return { px: out, ch, key: wd + 'x' + ht };
}

async function open(tab) {
  const base = 'http://127.0.0.1:' + edge;
  const page = await (await fetch(base + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const wait = new Map(), logs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) (wait.get(m.id)?.(m), wait.delete(m.id));
    else if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description?.split('\n')[0]);
  });
  const send = (method, params = {}) => new Promise((r) => (wait.set(++id, r), ws.send(JSON.stringify({ id, method, params }))));
  const ev = async (s) => { const r = (await send('Runtime.evaluate', { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 768 });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try{for(const [k,v] of Object.entries({'kata-cookies':'nao','gpg-lang':'pt','kata-abertura':'1','kata-guia':'1','kata-guia-abas':'off'}))localStorage.setItem(k,v)}catch{}" });
  await send('Page.navigate', { url: url + '?n=' + Math.random() }); await W(2200);
  await ev(`document.getElementById('module-tab-${tab}').click()`); await W(2800);
  await ev(`document.querySelector('.cookie-card')?.remove();document.head.insertAdjacentHTML('beforeend','<style>.ph-start{visibility:hidden!important}</style>')`);
  if (before) { await ev(before); await W(1500); }
  await ev(PAGE);
  const see = async () => {
    const c = await ev('return K.view()');
    // Textura: de longe, trocar uma forma miúda por outra dá a mesma média; olha um pedaço de perto
    if (tab === 'texture') {
      const [cw, ch] = [Math.min(200, c.width), Math.min(200, c.height)];
      return png(Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { x: c.x + (c.width - cw) / 2, y: c.y + (c.height - ch) / 2, width: cw, height: ch, scale: 1 } })).result.data, 'base64'));
    }
    return png(Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { ...c, scale: 200 / c.width } })).result.data, 'base64'));
  };
  // clique de gente: o Kata segura o painel no lugar a partir do aperto
  const press = async (p) => { if (!p) return; for (const [type, ms] of [['mouseMoved', 30], ['mousePressed', 150], ['mouseReleased', 0]]) { await send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await W(ms); } };
  // no celular, ligar a última linha desliza até 44 px de propósito: mostra o que nasceu
  // máquina cheia atrasa o quadro: só vale o que já foi pintado, que é o que a pessoa vê
  const painted = () => ev('await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const flip = async (J) => {
    const p = await ev(`return K.spot(K.sw().find(e=>K.sname(e)===${J}))`); if (!p) return { miss: true };
    // 760: o Kata segura o painel por 700 ms depois do clique, e a régua rola sozinha
    await press(p); await W(760); await painted();
    return ev(`const a=K.at(${J});if(!a)return a;const d=Math.round(a.top-${p[2]}),grew=K.base(K.sw().find(e=>K.sname(e)===${J}))-${p[4]};return{...a,jump:(j=>innerWidth<768&&a.on&&j<0&&j>=-45?0:j)(Math.abs(d+grew)<Math.abs(d)?d+grew:d)}`);
  };
  const poke = async (J) => {
    const p = await ev(`const e=K.find(${J});return K.spot(e,e.querySelector('.rs-track'))`); if (!p) return 0;
    await press(p); await W(760); await painted();
    return ev(`const e=K.find(${J});return e?Math.round(e.getBoundingClientRect().top-K.base(e)-${p[3]}):0`);
  };
  return { ev, see, flip, poke, logs, close: () => (ws.close(), fetch(base + '/json/close/' + page.id)) };
}

const PAGE = `window.K={
 q:s=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()),
 // no celular as etapas são os botões de baixo, e tocar na que já está aberta fecha
 steps(){const t=K.q('.st-tab');return t.length?t:[...document.querySelectorAll('.pp-tab')].filter(e=>!/^Presets|Modelo/.test(e.textContent.trim()))},
 go(n){const b=K.steps().find(e=>e.textContent.trim()===n);if(b&&b.getAttribute('aria-expanded')!=='true')b.click()},
 // o palco inteiro, sempre o mesmo recorte: à direita do painel, entre o topo e o rodapé
 view(){if(innerWidth<768)return{x:5,y:62,width:innerWidth-10,height:Math.round(innerHeight*.4)};const wide=innerWidth>768&&K.q('.ph-side').length&&K.q('canvas').sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]?.getBoundingClientRect();
  // no Studio há painel dos dois lados: só o papel
  if(wide)return{x:wide.x,y:wide.y,width:wide.width,height:wide.height};const p=K.q('.gi-controls,.mo-controls,.ph-side')[0]?.getBoundingClientRect();const x=Math.round((p?.right??370)+20);return{x,y:96,width:innerWidth-x-20,height:innerHeight-126}},
 name:e=>(e.getAttribute('aria-label')||e.querySelector('.rs-name,.control-label')?.textContent||'').trim(),
 where(e){const s=e.closest('.control-section');return (s?.querySelector('.control-section-title')?.textContent||'').trim()},
 list(seen){const o=[];for(const e of K.q('.control.rs')){const k=K.where(e)+'/'+K.name(e);if(seen.includes(k)||o.some(x=>x.k===k))continue;o.push({k})}return o.map(x=>x.k)},
 // a chave desligada de um slider vira uma linha (.fx-line) com o mesmo nome
 sw:()=>K.q('.toggle-switch,.fx-sw,.fx-line').filter(e=>!e.disabled),
 sname:e=>K.where(e)+'/'+(e.matches('.fx-line')&&(e.querySelector('span')?.textContent||e.textContent)||e.getAttribute('aria-label')||e.labels?.[0]?.textContent||e.closest('.control')?.querySelector('.control-label,.rs-name')?.textContent||'?').replace(/[(].*/,'').trim(),
 switches(){return [...new Set(K.sw().map(K.sname))].filter(n=>!/(^|[/])(Movimento|Textura viva)$/.test(n))},
 at(k){const e=K.sw().find(e=>K.sname(e)===k);return e&&{top:K.mid(e),on:e.classList.contains('on')||e.classList.contains('is-on')}},
 // a altura que conta é a da chavinha: é pra ela que a pessoa olha
 mid(e){const r=(e.querySelector('.fx-pill,.toggle-switch-knob')||e).getBoundingClientRect();return Math.round(r.top+r.height/2-K.base(e))},
 // no celular a folha cresce pra cima de propósito: vale o lugar dentro dela
 base:e=>innerWidth<768?Math.round(e.closest('.ps-sheet')?.getBoundingClientRect().top||0):0,
 // embaixo de um título preso no topo: rola e tenta de novo antes de reclamar
 // a roda do mouse vem antes: é ela que solta o painel que o Kata segura depois do clique
 spot(e,t){e?.dispatchEvent(new WheelEvent('wheel',{deltaY:60,bubbles:true}));return K.aim(e,t)||(e&&(e.scrollIntoView({block:'center',behavior:'instant'}),K.aim(e,t)))},
 aim(e,t=e){if(!e)return null;const b=e.getBoundingClientRect();if(innerWidth<768||b.top<190||b.bottom>600)e.scrollIntoView({block:'center',behavior:'instant'});const r=t.getBoundingClientRect(),x=r.x+r.width*.46,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return h&&(e.contains(h)||h.contains(e)||h.closest('label')?.contains(e))?[x,y,K.mid(e),e.getBoundingClientRect().top-K.base(e),K.base(e)]:null},
 find(k){return K.q('.control.rs').find(e=>K.where(e)+'/'+K.name(e)===k)},
 async set(k,t){const e=K.find(k);if(!e)return null;const a=e.getBoundingClientRect().top,t0=performance.now();e.dispatchEvent(new CustomEvent('kata-set',{detail:t}));const ms=performance.now()-t0;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const n=K.find(k);return{ms,gone:!n,note:n?.closest('.da-fold')?.querySelector('.da-fold-now:not([data-count])')?.textContent.trim(),jump:n?Math.round(n.getBoundingClientRect().top-a):0,txt:n?.getAttribute('aria-valuetext'),now:+n?.getAttribute('aria-valuenow'),p:+n?.style.getPropertyValue('--p')}},
 info(k){const e=K.find(k);e.scrollIntoView({block:'center',behavior:'instant'});return{p:+e.style.getPropertyValue('--p'),def:+(e.style.getPropertyValue('--d')||1),now:+e.getAttribute('aria-valuenow'),min:+e.getAttribute('aria-valuemin'),max:+e.getAttribute('aria-valuemax'),txt:e.getAttribute('aria-valuetext'),blocks:e.classList.contains('rs-blocks'),dial:e.classList.contains('rs-dial')}}
};`;

const walks = async (k) => { const a = await k.see(); await W(160); return diff(a, await k.see()) > 0.3; };
const AT = [0, 0.25, 0.5, 0.75, 1];
for (const tab of tabs) {
  const k = await open(tab); const seen = []; let n = 0, bad = 0, i = 0, still = 0;
  // peça parada: só o slider muda a imagem. A chave é a do próprio Kata
  await k.ev(`K.go('Animar');await new Promise(r=>setTimeout(r,350));for(const e of K.q('.toggle-switch.on'))if(/^(Movimento|Textura viva)$/.test(e.getAttribute('aria-label')||e.labels?.[0]?.textContent||''))e.click();await new Promise(r=>setTimeout(r,500))`);
  const found = await k.ev(`return K.steps().map(e=>e.textContent.trim())`), steps = found.length ? [...found].sort((a, b) => (a === 'Animar') - (b === 'Animar')) : [''];
  for (const step of steps) {
    if (only && !only.split(',').includes(step)) continue;
    await k.ev(`K.go(${JSON.stringify(step)});await new Promise(r=>setTimeout(r,350));for(const f of K.q('[aria-expanded=false]').filter(e=>/section-toggle|fold-head/.test(e.className)))f.click();await new Promise(r=>setTimeout(r,350))`);
    const moving = /^(Animar|Movimento)$/.test(step);
    const sliders = async (via = '') => {
      for (const key of await k.ev(`return K.list(${JSON.stringify(seen)})`)) {
        if (!via && !one.test(key)) continue;
        seen.push(key);
        if (i++ % part[1] !== part[0]) continue;
        if (!(await k.ev(`return !!K.find(${JSON.stringify(key)})`))) continue;
        const J = JSON.stringify(key), info = await k.ev(`return K.info(${J})`);
        const rest = await k.see(); await W(110); const noise = diff(rest, await k.see());
        const jump = await k.poke(J), pics = [], says = [];
        for (const t of AT) {
          const r = await k.ev(`return K.set(${J},${t})`); says.push(r || { gone: true });
          await W(130); let pic = await k.see();
          // pesado ou com espera: dá mais um tempo antes de dizer que não mudou
          if (pics.length && diff(pics.at(-1), pic) <= noise + 0.02) { await W(330); pic = await k.see(); }
          pics.push(pic);
        }
        await k.ev(`return K.set(${J},${info.p})`); await W(200);
        let back = diff(rest, await k.see()); if (back > noise + 0.3) { await W(500); back = diff(rest, await k.see()); }
        const moves = pics.slice(1).map((p, j) => diff(pics[j], p));
        // ligar alguma coisa pôs a peça pra andar: a foto não serve mais de prova
        const live = moving || (await walks(k));
        const verdict = excuse(key, judge({ name: key.split('/').pop(), info, noise, moves, moving: live, whole: Math.max(diff(pics[0], pics[4]), ...moves), back, jump, says }));
        n++; if (verdict.length) bad++; if (verdict.includes('NÃO MUDA A IMAGEM')) still++;
        if (verdict.length || all) console.log(`${tab} > ${step} > ${via}${key}: ${verdict.join('; ') || 'ok'} [${moves.map((m) => m.toFixed(1)).join(' ')}]`);
      }
    };
    const round = async () => {
    await sliders();
    // cada chave: liga, confere, mexe no que apareceu e desliga
    for (const key of await k.ev('return K.switches()')) {
      const J = JSON.stringify(key);
      if (!one.test(key) || seen.includes('chave ' + key) || i++ % part[1] !== part[0]) continue;
      seen.push('chave ' + key);
      const a = await k.ev(`return K.at(${J})`); if (!a) continue;
      const rest = await k.see(); await W(110); const noise = diff(rest, await k.see());
      const b = await k.flip(J); let on = await k.see();
      if (diff(rest, on) <= noise + 0.02) { await W(600); on = await k.see(); }
      if (!a.on) await sliders(key.split('/').pop() + ' ligada > ');
      const c = await k.flip(J); await W(150);
      let back = diff(rest, await k.see()); if (back > noise + 0.3) { await W(1200); back = diff(rest, await k.see()); }
      const live = moving || (await walks(k));
      const verdict = excuse(key, judgeSwitch({ noise, moving: live, change: diff(rest, on), back, before: a, after: b, end: c }));
      n++; if (verdict.length) bad++;
      if (verdict.length || all) console.log(`${tab} > ${step} > chave ${key}: ${verdict.join('; ') || 'ok'}`);
    }
    };
    await round();
    // gaveta que fecha quando outra abre (Efeitos): passa por uma de cada vez
    for (const name of await k.ev(`return K.q('.da-fold-head[aria-expanded=false]').map(e=>e.textContent.trim().replace(/\\d+$/,''))`)) {
      await k.ev(`K.q('.da-fold-head[aria-expanded=false]').find(e=>e.textContent.trim().replace(/\\d+$/,'')===${JSON.stringify(name)})?.click();await new Promise(r=>setTimeout(r,450))`);
      await round();
    }
  }
  console.log(`## ${tab}: ${n} controles, ${bad} reprovados${k.logs.length ? ', erros: ' + [...new Set(k.logs)].slice(0, 3).join(' / ') : ''}`);
  // silêncio não é aprovação
  if (!n) { console.log(`!! ${tab}: não achei nenhum controle, então nada foi testado`); process.exitCode = 1; }
  if (n > 3 && still > n * 0.7) console.log(`!! ${tab}: quase nada mudou a imagem. Desconfie do teste antes do site (algo na frente da peça?)`);
  await k.close();
}
