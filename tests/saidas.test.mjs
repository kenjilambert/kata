// Dataviz: papel, 3D, tabela e página. O arquivo tem que abrir fora daqui.
import test from 'node:test';
import assert from 'node:assert/strict';
const O = await import('../src/modules/data/outFiles.js');

const volume = ({ pos }) => {
  let v = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => pos.slice(i + k, i + k + 3));
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
};
test('bloco: qualquer contorno fecha e tem o volume certo', () => {
  const L = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
  for (const p of [L, [...L].reverse(), [[0, 0], [3, 0], [3, 1], [0, 1]]]) assert.ok(Math.abs(volume(O.solidOf([{ p, h: 2, rgb: [1, 0, 0] }])) - 6) < 1e-5);
  const ring = [];
  for (let i = 0; i <= 20; i++) ring.push([2 * Math.cos(i * 0.25), 2 * Math.sin(i * 0.25)]);
  for (let i = 20; i >= 0; i--) ring.push([Math.cos(i * 0.25), Math.sin(i * 0.25)]);
  const area = 20 * 0.5 * Math.sin(0.25) * (4 - 1);
  assert.ok(Math.abs(volume(O.solidOf([{ p: ring, h: 1, rgb: [0, 0, 0] }])) - area) < 1e-4);
});
test('GLB e STL: tamanho declarado bate com o arquivo', async () => {
  const s = O.solidOf(O.blocksOf({ list: [{ p: [[0, 0], [10, 0], [10, 10], [0, 10]], z: 1, color: '#e94530' }], W: 100, H: 50, bg: '#0a0a0a' }, { wide: 100, base: 2 }));
  const g = new DataView(await O.glbOf(s).arrayBuffer());
  assert.equal(g.getUint32(8, true), g.byteLength);
  const t = new DataView(await O.stlOf(s).arrayBuffer());
  assert.equal(t.byteLength, 84 + 50 * t.getUint32(80, true));
  assert.ok(Math.abs(Math.max(...s.pos.filter((_, i) => i % 3 === 2)) - 24) < 1e-4);
});
test('CSV: vírgula, aspas e fórmula não quebram nem executam', () => {
  const t = { cols: [{ name: 'a,b' }, { name: 'v' }], rows: [['=1+1', -3.5], ['x "y"', null], ['-2,5', 1]] };
  assert.equal(O.csvOf(t), '\ufeff"a,b",v\r\n\'=1+1,-3.5\r\n"x ""y""",\r\n"-2,5",1');
  assert.equal(JSON.parse(O.jsonOf({ cols: [{ name: 'a' }, { name: 'a' }], rows: [[1, 2]] }))[0]['a 2'], 2);
});
test('PDF: cada objeto está onde a tabela diz', async () => {
  const b = Buffer.from(await O.pdfOf({ jpg: new Uint8Array([1, 2, 3]), w: 30, h: 20, paper: 'a4', rgb: [0, 0.5, 1] }).arrayBuffer()).toString('latin1');
  const at = [...b.matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  at.forEach((p, i) => assert.ok(b.startsWith(`${i + 1} 0 obj`, p)));
  assert.equal(Number(b.match(/startxref\n(\d+)/)[1]), b.lastIndexOf('xref\n0 6'));
  assert.match(b, /MediaBox \[0 0 841\.890 595\.276\]/);
});
test('página: texto de fora não vira código', () => {
  const h = O.pageOf({ title: '<script>x</script>', sub: '', source: '', img: 'data:,', ratio: 1, bg: '#000000', fg: '#ffffff', lang: 'pt', words: { table: 'Ver', more: '' }, map: { cols: 1, rows: 1, tips: [['</script><b>', '', '']], runs: [0, 1] }, table: { cols: [{ name: '<i>' }], rows: [['<img onerror=1>']] } });
  assert.equal(h.match(/<\/script>/g).length, 1);
  assert.ok(!h.includes('<img onerror') && !h.includes('<i>'));
});
