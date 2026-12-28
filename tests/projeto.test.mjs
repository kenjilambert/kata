import test from 'node:test';
import assert from 'node:assert/strict';
import { readProject, fontsIn } from '../src/core/projectFile.js';

const id = '0123456789abcdef0123';
const base = (o = {}) => JSON.stringify({ kind: 'kata-project', version: 1, tab: 'studio', piece: { state: { layers: [{ src: 'photo:' + id }] } }, work: [], photos: { [id]: 'data:image/png;base64,iVBORw0KGgo=' }, ...o });

test('projeto: vai e volta com foto e fonte', () => {
  const p = readProject(base({ fonts: { 'Minha Fonte': 'data:font/ttf;base64,AAEAAA==' } }));
  assert.equal(p.pieces[0].tab, 'studio');
  assert.equal(p.photos.length, 1);
  assert.equal(p.fonts[0][0], 'Minha Fonte');
  assert.deepEqual([...fontsIn({ a: 'own:Minha Fonte', b: 'kata' })], ['Minha Fonte']);
});
test('projeto do programa: várias abas, a aberta primeiro', () => {
  const p = readProject(JSON.stringify({ kind: 'kata-project', tab: 'mosaic', photos: {}, work: [
    { tab: 'grid-icons', index: 0, list: [{ snapshot: { seed: 1 }, motion: { on: true } }] },
    { tab: 'mosaic', index: 1, list: [{ snap: '{"a":1}' }, { snap: '{"a":2}' }] },
  ] }));
  assert.deepEqual(p.pieces.map((x) => x.tab), ['mosaic', 'grid-icons']);
  assert.equal(p.pieces[0].snap.a, 2);
  assert.equal(p.pieces[1].snap.motion.on, true);
});
test('projeto de fora: nada que rode código entra', () => {
  assert.equal(readProject('oi'), null);
  assert.equal(readProject('{"kind":"outra"}'), null);
  assert.equal(readProject(base({ piece: { svg: '<svg><script>1</script></svg>' } })), null);
  assert.equal(readProject(base({ piece: { svg: '<svg onload="x()">' } })), null);
  assert.equal(readProject(base({ tab: 'gallery' })), null);
  const p = readProject(base({ photos: { [id]: 'data:text/html;base64,PGI+', '../x': 'data:image/png;base64,AA==' }, fonts: { 'a"b': 'data:font/ttf;base64,AA==' } }));
  assert.equal(p.photos.length + p.fonts.length, 0);
});
