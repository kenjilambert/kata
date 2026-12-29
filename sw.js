// Service worker do Kata — offline + cache agressivo do que é imutável.
//
// Sem bibliotecas. Só 3 comportamentos, e tudo o que não cai neles passa
// reto pro navegador (não interceptamos POST, nem outra origem, nem URLs
// sem versão):
//   1. URLs com `?v=` (todo /src, ver tools/build-assets.py) e /fonts/*:
//      CACHE-FIRST. O conteúdo dessas URLs nunca muda (mudou o arquivo,
//      muda o hash, muda a URL), então nem vale consultar a rede.
//   2. Navegação (abrir o site): NETWORK-FIRST, cai pro cache se estiver
//      offline. O index.html é o único arquivo que "aponta" pras versões
//      certas de tudo, então ele precisa vir fresco sempre que der.
//   3. Pré-cache na instalação: a casca mínima pra abrir offline (/, o
//      style.css versionado, as fontes, o manifest). O JS NÃO entra no
//      pré-cache: ele cai no cache pelo comportamento 1 na primeira visita
//      normal, sem baixar duas vezes.
//
// ASSET_VERSION é injetado por tools/build-assets.py (hash agregado de tudo
// sob /src + fontes + manifest). Qualquer asset mudou -> sw.js muda byte a
// byte -> o navegador instala esta versão nova -> `activate` apaga os caches
// de versões anteriores. Um cache só por versão (pré-cache e runtime juntos):
// simples de limpar, e o custo é só rebaixar de novo os arquivos que não
// mudaram na próxima visita depois de um deploy.

const ASSET_VERSION = '11ff4d099b70';
// "v2": mudou a regra de guardar (confere o hash) — nome novo descarta os
// caches antigos, que podem ter arquivo velho com versão nova.
const CACHE_NAME = `kata-v2-${ASSET_VERSION}`;

const PRECACHE = [
  // assets:precache:start
  '/',
  '/manifest.json',
  '/fonts/space-grotesk-latin.woff2',
  '/fonts/space-grotesk-latin-ext.woff2',
  '/src/style.css?v=1f763864',
  // assets:precache:end
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // cache: 'reload' pula o cache HTTP do navegador — garante que o
      // pré-cache da versão nova não seja preenchido com resposta velha que o
      // navegador ainda tinha guardada.
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      // não espera as abas antigas fecharem pra assumir — as URLs versionadas
      // que a página aberta ainda usa continuam existindo no servidor, então
      // trocar o SW debaixo dela não quebra nada.
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isImmutable(url) {
  return url.searchParams.has('v') || url.pathname.startsWith('/fonts/');
}

// página HTML no lugar de um .js/.css: é a página inicial que o servidor
// devolve quando não acha o arquivo (com 200). Nunca pode ir pro cache.
function isWrongHtml(url, response) {
  return !url.pathname.endsWith('.html') && (response.headers.get('content-type') || '').includes('text/html');
}

// o ?v= é o começo do sha256 do arquivo (tools/build-assets.py). Confere
// antes de guardar: durante um deploy o servidor às vezes ainda entrega o
// arquivo antigo pra URL nova, e aí a versão velha ficava guardada como
// "imutável" pra sempre (foi o que quebrou a Ilusão num navegador).
async function matchesVersion(url, response) {
  const v = url.searchParams.get('v');
  if (!v || !/^[0-9a-f]{8}$/.test(v)) return true;
  try {
    const buf = await response.clone().arrayBuffer();
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))]
      .slice(0, 4)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return hex === v;
  } catch {
    return true;
  }
}

async function fetchVerified(request, url) {
  let response = await fetch(request);
  if (isWrongHtml(url, response) || (response.ok && !(await matchesVersion(url, response)))) {
    // pula o cache do navegador
    response = await fetch(new Request(request, { cache: 'reload' }));
  }
  if (response.ok && !isWrongHtml(url, response) && !(await matchesVersion(url, response))) {
    // ainda velho (cache do servidor): pede com um endereço que ninguém guardou
    const fresh = new URL(url);
    fresh.searchParams.set('r', Date.now().toString(36));
    const again = await fetch(fresh, { cache: 'no-store' });
    if (again.ok && (await matchesVersion(url, again))) response = again;
  }
  return response;
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const url = new URL(request.url);
  const cached = await cache.match(request);
  if (cached && !isWrongHtml(url, cached)) return cached;
  if (cached) await cache.delete(request);
  const response = await fetchVerified(request, url);
  // só guarda resposta boa, de verdade e da versão certa: um 404, erro de
  // rede, página no lugar do arquivo ou arquivo antigo virariam "imutáveis".
  if (response.ok && !isWrongHtml(url, response) && (await matchesVersion(url, response))) {
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    // resposta redirecionada não pode ser reaproveitada pra navegação (o
    // navegador recusa por segurança), então só guardamos a final e direta.
    if (response.ok && !response.redirected) cache.put(request, response.clone());
    return response;
  } catch (err) {
    // offline: qualquer rota do site é a mesma página (single page) — serve
    // a que temos, tentando primeiro a URL pedida e depois a raiz.
    const cached = (await cache.match(request)) || (await cache.match('/'));
    if (cached) return cached;
    throw err;
  }
}

// Os arquivos que rodam fora da página (workers) não levam ?v=. O domínio manda
// o navegador guardar por 4 horas, e aí, logo depois de uma atualização, a
// página nova conversava com um worker velho. Aqui confere sempre com o
// servidor (se não mudou, ele só responde "é o mesmo"); sem internet, usa o guardado.
async function alwaysCheck(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
    if (response.ok && !isWrongHtml(new URL(request.url), response)) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // conta e galeria: sempre da rede

  if (isImmutable(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (url.pathname.startsWith('/src/') && url.pathname.endsWith('.js')) {
    event.respondWith(alwaysCheck(request));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
  }
  // qualquer outra coisa (manifest, sw.js, ícones) segue direto pro navegador/rede, sem SW no meio.
});
