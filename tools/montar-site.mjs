// Monta a pasta dist/ com o que vai pro ar. Usado pelo publicar.cmd e pelo
// GitHub Actions, pra lista de páginas ficar num lugar só: toda página do
// sitemap.xml entra sozinha. Rodar com `node tools/montar-site.mjs`.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { programa } from './programa.mjs';
const root = new URL('../', import.meta.url);
export const PAGES = [...new Set([...fs.readFileSync(new URL('sitemap.xml', root), 'utf8').matchAll(/<loc>https:\/\/[^/]+\/([^/<]+)/g)].map((m) => m[1]))];
export const FILES = ['index.html', '404.html', '_headers', '_redirects', 'sw.js', 'manifest.json', 'robots.txt', 'sitemap.xml', 'llms.txt', ...fs.readdirSync(root).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f)), 'fonts', 'icons', 'embed', 'figma', 'src', 'sobre', 'prontos', ...PAGES.filter((p) => p !== 'sobre')];
if (process.argv[1]?.endsWith('montar-site.mjs')) {
  const dist = new URL('dist/', root);
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist);
  for (const f of FILES) fs.cpSync(new URL(f, root), new URL(f, dist), { recursive: true });
  fs.writeFileSync(new URL('programa.json', dist), JSON.stringify(programa(fileURLToPath(dist))));
  console.log('dist/ pronta:', FILES.length, 'itens');
}
