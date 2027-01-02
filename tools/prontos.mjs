// Fotografa cada pronto do Kata e guarda a miniatura em /prontos/<aba>/<id>.webp.
// Rodar quando um pronto nascer ou mudar, com o site local e um Edge de teste abertos:
//   node tools/prontos.mjs --edge 9334 --url http://127.0.0.1:5551/ texture
//   node tools/prontos.mjs --so "grit,halftone" texture     só esses ids
//   node tools/prontos.mjs --perto 0.16 --so "lixa" texture  grão miúdo: foto de perto
//   node tools/prontos.mjs --parte 0/2 texture              divide em duas páginas
//   node tools/prontos.mjs --galeria                        os exemplos da Galeria vazia (src/ui/examples.js)
//   node tools/prontos.mjs --lista                          só refaz src/ui/presetPics.js
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SIDE = 176;
// pasta: [aba, quanto do meio entra na foto, espera]
const TABS = {
  tile: ['grid-icons', 1, 350], mosaic: ['mosaic', 1, 350], texture: ['texture', 0.5, 550], gradient: ['gradient', 1, 700], sound: ['sound', 1, 900],
  video: ['video', 1, 900], object: ['object', 0.86, 900], illusion: ['illusion', 1, 600], type: ['type', 1, 800],
};
const args = process.argv.slice(2);
const gallery = args.includes('--galeria') && args.splice(args.indexOf('--galeria'), 1);
const opt = (k, d) => {
  const i = args.indexOf('--' + k);
  return i < 0 ? d : args.splice(i, 2)[1];
};
const edge = opt('edge', '9334');
const url = opt('url', 'http://127.0.0.1:5551/');
const near = Number(opt('perto', 0)); // quanto do meio entra na foto, no lugar do padrão da aba
const only = opt('so', '').split(',').filter(Boolean);
const [part, parts] = opt('parte', '0/1').split('/').map(Number);

// uma página do navegador de teste, no tamanho do computador
async function page(scale = 1) {
  const base = 'http://127.0.0.1:' + edge;
  const tab = await (await fetch(base + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let n = 0;
  const wantedBy = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) (wantedBy.get(m.id)?.(m), wantedBy.delete(m.id));
  });
  const send = (method, params = {}) => new Promise((r) => (wantedBy.set(++n, r), ws.send(JSON.stringify({ id: n, method, params }))));
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const ev = async (x) => (await send('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true })).result.result?.value;
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: scale, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('kata-cookies','nao');localStorage.setItem('kata-abertura','1');localStorage.setItem('kata-guia','1');localStorage.setItem('kata-guia-abas','off');localStorage.setItem('gpg-lang','pt')}catch{}" });
  await send('Page.navigate', { url });
  await W(2200);
  return { send, ev, W, close: async () => (await fetch(base + '/json/close/' + tab.id), ws.close()) };
}
// o maior quadrado da peça na tela
const BOX = (crop) => `const big=[...document.querySelectorAll('canvas,svg,img')].filter(e=>e.checkVisibility()&&!e.closest('.gi-controls,.mo-controls,.ps-panel,header,footer,.repeat-preview')).map(e=>e.getBoundingClientRect()).filter(r=>r.width>200&&r.height>200&&r.left>=0).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
      if(!big)return null;const s=Math.min(big.width,big.height)*${crop};return {x:big.left+(big.width-s)/2,y:big.top+(big.height-s)/2,width:s,height:s}`;
const BARE = `[...document.querySelectorAll('.frame-picker-tile')].find(b=>b.textContent.trim()==='1:1')?.click();
    const s=document.createElement('style');s.textContent='.gi-stage-toolbar-rail,.custom-cursor,.toast-region,.vt-source-hint,.da-pill,.sc-start,.opening{visibility:hidden!important}';document.head.append(s)`;

async function shoot(id) {
  const [tab, all1, wait] = TABS[id];
  const crop = near || all1;
  const { send, ev, W, close } = await page(near && near < 0.5 ? 3 : 1);
  await ev(`document.getElementById('module-tab-${tab}').click()`);
  await W(2500);
  // quadrado, e sem nada por cima da peça
  await ev(BARE);
  await W(700);
  const all = await ev(`const out=[];const chips=()=>[...document.querySelectorAll('.pk-chip')];const take=()=>{document.querySelector('.pk-more[aria-expanded="false"]')?.click();out.push(...[...document.querySelectorAll('.pk-tile')].map(b=>b.dataset.value))};
    if(!chips().length)take();else for(let i=0;i<chips().length;i++){chips()[i].click();take()}return out`);
  const list = (all || []).filter((v) => !/^[ms]:/.test(v) && (!only.length || only.includes(v.replace(/^[rb]:/, '')))).filter((_, i) => i % parts === part);
  fs.mkdirSync(`${ROOT}prontos/${id}`, { recursive: true });
  for (const v of list) {
    await ev(`const v=${JSON.stringify(v)};const go=()=>{document.querySelector('.pk-more[aria-expanded="false"]')?.click();const b=document.querySelector('.pk-tile[data-value="'+CSS.escape(v)+'"]');b?.click();return !!b};
      if(!go())for(let i=0;i<document.querySelectorAll('.pk-chip').length;i++){document.querySelectorAll('.pk-chip')[i].click();if(go())break}`);
    await W(wait);
    const box = await ev(BOX(crop));
    if (!box) {
      console.log('sem peça na tela:', id, v);
      continue;
    }
    const r = await send('Page.captureScreenshot', { format: 'webp', quality: 74, clip: { ...box, scale: SIDE / box.width } });
    fs.writeFileSync(`${ROOT}prontos/${id}/${v.replace(/^[rb]:/, '')}.webp`, Buffer.from(r.result.data, 'base64'));
  }
  console.log(id, list.length);
  await close();
}

async function shootGallery() {
  const { EXAMPLES } = await import('../src/ui/examples.js');
  const { send, ev, W, close } = await page();
  fs.mkdirSync(`${ROOT}prontos/galeria`, { recursive: true });
  const list = EXAMPLES.filter(([, , key]) => !only.length || only.includes(key));
  for (const [tab, id, key] of list) {
    await ev(`document.getElementById('module-tab-gallery')?.click();(await import('/src/ui/examples.js')).askPreset('${id}','${key}');const b=document.getElementById('module-tab-${tab}');b.click()`);
    await W(2600);
    await ev(BARE);
    await W(id === 'data' ? 3200 : 1500);
    const box = await ev(BOX(1));
    if (!box) {
      console.log('sem peça na tela:', id, key);
      continue;
    }
    const r = await send('Page.captureScreenshot', { format: 'webp', quality: 80, clip: { ...box, scale: 360 / box.width } });
    fs.writeFileSync(`${ROOT}prontos/galeria/${id}-${key}.webp`, Buffer.from(r.result.data, 'base64'));
  }
  console.log('galeria', list.length);
  await close();
}

export function writeList() {
  const h = createHash('sha1');
  // a Galeria usa o mesmo ?v=
  const g = `${ROOT}prontos/galeria/`;
  if (fs.existsSync(g)) for (const f of fs.readdirSync(g).sort()) h.update(f).update(fs.readFileSync(g + f));
  const rows = Object.keys(TABS).map((id) => {
    const dir = `${ROOT}prontos/${id}/`;
    const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.webp')).sort() : [];
    for (const f of names) h.update(f).update(fs.readFileSync(dir + f));
    return `  ${id}: '${names.map((f) => f.slice(0, -5)).join(' ')}',`;
  });
  fs.writeFileSync(`${ROOT}src/ui/presetPics.js`, `// Gerado por tools/prontos.mjs: quais prontos têm miniatura em /prontos.\nexport const V = '${h.digest('hex').slice(0, 8)}';\nexport const PICS = {\n${rows.join('\n')}\n};\n`);
}

if (gallery) await shootGallery();
if (!args.includes('--lista')) for (const id of args) await shoot(id);
writeList();
