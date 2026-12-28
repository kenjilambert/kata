// Lista do que o programa de Windows e Mac precisa ter igual ao site. Ele lê
// /programa.json ao abrir, compara os resumos e baixa só o que mudou.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
/** Versão mais velha do programa que ainda roda este site. */
export const NEEDS = '0.3.0';
const sha = (b) => createHash('sha256').update(b).digest('hex');
export function programa(dir, at = Date.now()) {
  const files = {};
  const walk = (d) => {
    for (const f of fs.readdirSync(path.join(dir, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = `${d}/${f.name}`;
      if (f.isDirectory()) walk(p);
      else files[p] = sha(fs.readFileSync(path.join(dir, p)));
    }
  };
  ['src', 'fonts', 'icons'].forEach(walk);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  return { v: sha(JSON.stringify([html, files])), at, needs: NEEDS, html, files };
}
if (process.argv[1]?.endsWith('programa.mjs')) {
  const dir = process.argv[2];
  const p = programa(dir);
  fs.writeFileSync(path.join(dir, 'programa.json'), JSON.stringify(p));
  console.log('programa.json', p.v.slice(0, 8), Object.keys(p.files).length, 'arquivos');
}
