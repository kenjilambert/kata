// Relatório de uso no terminal: node tools/uso.mjs [dias] [etiqueta]
import { execSync } from 'node:child_process';
const ask = (sql) => {
  const out = execSync(`npx -y wrangler@latest d1 execute kata-uso --remote --json --command "${sql}"`, { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'inherit'] });
  return JSON.parse(out.slice(out.indexOf('[')))[0].results;
};
// node tools/uso.mjs mensagens: o que chegou pelo formulário de contato
if (process.argv[2] === 'mensagens') {
  for (const m of ask('SELECT * FROM mensagens ORDER BY id DESC LIMIT 100')) console.log(`${m.quando}  ${m.nome || 'sem nome'}  ${m.email || 'sem email'}\n  ${m.mensagem}\n`);
  process.exit();
}
const days = Math.max(1, parseInt(process.argv[2], 10) || 7);
const via = (process.argv[3] || '').replace(/[^\w-]/g, '');
const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 19);
const sql = `SELECT * FROM uso WHERE quando >= '${since}'${via ? ` AND via = '${via}'` : ''} ORDER BY id`;
const rows = ask(sql);
const visits = new Map();
for (const r of rows) {
  const v = visits.get(r.visita) || { ...r, e: [] };
  v.e.push(...JSON.parse(r.eventos));
  visits.set(r.visita, v);
}
const all = [...visits.values()];
const show = (title, keys) => {
  const c = new Map();
  for (const k of keys) if (k) c.set(k, (c.get(k) || 0) + 1);
  if (c.size) console.log(`\n${title}\n` + [...c].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, n]) => `  ${String(n).padStart(5)}  ${k}`).join('\n'));
};
const of = (kind) => all.flatMap((v) => v.e.filter((e) => e[0] === kind).map((e) => e[1]));
const did = (kind) => all.filter((v) => v.e.some((e) => e[0] === kind)).length;
const secs = (v) => v.e.filter((e) => e[0] === 'tempo').reduce((s, e) => s + +e[1].split(':')[1], 0);
const mid = all.map(secs).sort((a, b) => a - b)[all.length >> 1] || 0;
console.log(`${all.length} visitas em ${days} dia(s). Tempo do meio: ${Math.floor(mid / 60)}min${mid % 60}s`);
console.log(`Baixaram algo: ${did('baixou')}. Guardaram: ${did('guardou')}. Abriram foto no Studio: ${did('foto')}. Tiveram erro: ${did('erro')}`);
show('Etiqueta do link', all.map((v) => v.via || 'sem etiqueta'));
show('De onde vieram', all.map((v) => v.origem || 'direto'));
show('Aparelho', all.map((v) => v.aparelho));
show('País', all.map((v) => v.pais));
show('Visitas que abriram cada aba', all.flatMap((v) => [...new Set(v.e.filter((e) => e[0] === 'aba').map((e) => e[1]))]));
show('Última aba antes de sair', all.map((v) => v.e.findLast((e) => e[0] === 'aba')?.[1]));
show('Efeitos do Studio', of('efeito'));
show('Baixados', of('baixou'));
show('Tutorial', of('guia'));
show('Erros', of('erro'));
