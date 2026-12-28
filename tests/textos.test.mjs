// Os textos do Kata são escritos como se fala. Este teste barra o que soa a manual ou a texto de máquina.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EFFECTS } from '../src/modules/studio/effects.js';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (/vendor|generated/.test(e.name) ? [] : walk(`${d}/${e.name}`)) : /\.js$/.test(e.name) ? [`${d}/${e.name}`] : []));
const plain = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{,(])\/\/.*$/gm, '$1');
const strings = (s) => [...plain(s).matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1] ?? m[2]).filter((x) => / /.test(x) && /[a-zà-ú]{3}/i.test(x));
const pages = ['index.html', 'sobre/index.html', 'en/index.html', 'privacidade/index.html', 'en/privacy/index.html', 'llms.txt', 'README.md'].filter((f) => fs.existsSync(f)).map((f) => [f, fs.readFileSync(f, 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')]);
const BAD = [
  /—/, /[→←↑↓↗↘↙↖]/, / · /,
  /\b(jornada|mergulhe|desbloqueie|revolucion\w+|incrível|sem esforço|dê vida|ganha vida|eleve|potencialize|descubra o poder|à vida)\b/i,
  /\b(unleash|effortless\w*|elevate|journey|supercharge|seamlessly|stunning|delve|game.changer|bring\w* .{0,20}to life|breathe\w*)\b/i,
  /\b(não foi possível|desativad[oa]s?|could not)\b/i,
];

test('textos sem travessão, seta nem frase de máquina', () => {
  const hit = [];
  for (const f of walk('src')) for (const s of strings(fs.readFileSync(f, 'utf8'))) for (const b of BAD) if (b.test(s)) hit.push(`${f}: ${s.slice(0, 110)}`);
  for (const [f, s] of pages) for (const b of BAD) { const m = b.exec(s); if (m) hit.push(`${f}: ${s.slice(Math.max(0, m.index - 40), m.index + 50)}`); }
  assert.deepEqual(hit, []);
});

test('nenhum efeito tem dois controles com o mesmo nome', () => {
  const hit = [];
  for (const e of EFFECTS) for (const l of [0, 1]) { const seen = new Set(); for (const p of e.p || []) { const n = p.n[l]; if (seen.has(n)) hit.push(`${e.id}: ${n}`); seen.add(n); } }
  assert.deepEqual(hit, []);
});
