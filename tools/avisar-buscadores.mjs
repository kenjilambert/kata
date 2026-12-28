// Avisa o Bing e os outros buscadores do IndexNow que as páginas mudaram.
// Rodar depois de publicar: node tools/avisar-buscadores.mjs
// A chave é pública por natureza: é o arquivo .txt na raiz do site que prova
// que o aviso veio do dono. O Google não usa isto; ele relê o sitemap sozinho.
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const file = fs.readdirSync(root).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
const key = file.slice(0, 32);
const urlList = [...fs.readFileSync(new URL('sitemap.xml', root), 'utf8').matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
const host = new URL(urlList[0]).host;
const keyLocation = `https://${host}/${file}`;
const live = await (await fetch(keyLocation)).text();
if (live.trim() !== key) throw new Error('a chave ainda não está no ar: ' + keyLocation);
const r = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation, urlList }),
});
console.log(r.status, r.ok ? 'recebido' : await r.text(), urlList.length, 'páginas');
