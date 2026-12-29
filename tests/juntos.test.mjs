import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { EFFECTS, FX, GROUPS } = await import('../src/modules/studio/effects.js');
const { STYLES, STYLE_GROUPS } = await import('../src/modules/studio/styles.js');
const { together } = await import('../src/modules/studio/together.js');
const { bundle } = await import('../src/ui/phone.js');

test('sombra do papel recortado mora numa aba só', () => {
  const home = together('papers');
  const shade = ['Sombra', 'Altura', 'De onde vem a luz'].map((n) => home.get(n) || home.get(FX.papers.p.find((p) => p.n[0] === n).n[1]));
  assert.equal(new Set(shade).size, 1);
  assert.ok(shade[0]);
});

test('nenhum assunto fica com um ajuste só, e todo nome juntado existe', () => {
  for (const e of EFFECTS) {
    const count = {};
    for (const v of together(e.id).values()) count[v] = (count[v] || 0) + 1;
    for (const [k, n] of Object.entries(count)) assert.ok(n > 1 || /^(Cor|Color) \d$/.test(k), `${e.id}: ${k}`);
  }
});

test('bundle guarda a ordem e não mexe em quem está sozinho', () => {
  const el = (w) => ({ dataset: w ? { with: w } : {} });
  globalThis.document = { createElement: () => ({ className: '', kids: [], append(...k) { this.kids.push(...k); } }) };
  const items = [{ name: 'a', el: el() }, { name: 'b', el: el('x') }, { name: 'c', el: el() }, { name: 'd', el: el('x') }, { name: 'e', el: el('y') }];
  const out = bundle(items);
  delete globalThis.document;
  assert.deepEqual(out.map((x) => x.name), ['a', 'x', 'c', 'e']);
});

test('todo preset do Studio mora em uma categoria, e só uma', () => {
  const home = STYLE_GROUPS.flatMap((g) => g[3].split(' '));
  assert.equal(new Set(home).size, home.length);
  assert.deepEqual([...home].sort(), STYLES.map((s) => s.id).sort());
});

test('todo efeito tem grupo com nome', () => {
  const g = new Set(GROUPS.map((x) => x[0]));
  for (const e of EFFECTS) assert.ok(g.has(e.g), e.id);
});

test('nenhuma aba do Dataviz repete ícone no celular', () => {
  const src = fs.readFileSync(new URL('../src/ui/phoneSheet.js', import.meta.url), 'utf8');
  const map = src.slice(src.indexOf('const ICONS'), src.indexOf('};', src.indexOf('const ICONS')));
  const icon = Object.fromEntries([...map.matchAll(/'(da-[\w-]+|data:source)': ([\w.]+)/g)].map((m) => [m[1], m[2]]));
  assert.ok(Object.keys(icon).length > 10);
  assert.equal(new Set(Object.values(icon)).size, Object.keys(icon).length);
});
