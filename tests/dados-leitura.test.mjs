// O gráfico tem que ler a tabela: o número muda, o desenho muda. E a imagem diz quem é o maior, quem é o menor e a escala.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARTS, layout } from '../src/modules/data/layouts.js';
import { sampleTable } from '../src/modules/data/samples.js';
import { funOf } from '../src/modules/data/oddities.js';
import { HOW, HOW_NAMES } from '../src/modules/data/reads.js';

const FUN = funOf(CHARTS);
const measure = (t, s) => String(t).length * s * 0.55;
const IDS = Object.keys(CHARTS).filter((c) => !/^map/.test(c)); // mapa precisa do contorno, que só chega no navegador
const draw = (chart, table, more = {}, q = {}) => layout({ table, chart, opts: { cover: 'foot', ...more }, map: {}, W: 390, H: 610, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], palette: ['#f4efe4', '#d8301c', '#2546d8'], ground: '#0a0a0a', lang: 'pt', measure, title: 'T', sub: 's', source: 'x', ...q });
const paint = (fill) => { const d = new Uint8ClampedArray(90 * 90 * 4); fill(d, 90, 90); return [...d].filter((_, i) => i % 7 === 0); };
const shape = (r) => JSON.stringify(r.marks.filter((m) => !m.head && !m.key && m.k !== 'text' && m.role !== 'pin' && !m.ghost).map((m) => (typeof m.fill === 'function' ? { ...m, at: paint(m.fill) } : typeof m.at === 'function' ? { ...m, at: Array.from({ length: 144 }, (_, i) => { const v = m.at(((i % 12) + 0.5) / 12, (Math.floor(i / 12) + 0.5) / 12); return Array.isArray(v) ? v : +(v || 0).toFixed(3); }) } : m)), (k, v) => (k === 'tip' || k === 'tips' || k === 't' ? undefined : ArrayBuffer.isView(v) ? [...v].map((x) => Math.round(x * 1e3)) : typeof v === 'number' ? Math.round(v * 100) / 100 : v));
/** A mesma tabela, com a distância entre os números mudada e a fila virada. */
function bent(t) {
  const on = t.cols.map((c, i) => (c.type === 'num' && !/^(lat|lon)/i.test(c.name) ? i : -1)).filter((i) => i >= 0);
  const top = Object.fromEntries(on.map((i) => [i, Math.max(...t.rows.map((r) => +r[i] || 0))]));
  const N = t.rows.length;
  return [{ ...t, rows: t.rows.map((r) => r.map((v, i) => (on.includes(i) && v != null ? +((v / (top[i] || 1)) ** 2.4 * top[i]).toPrecision(6) : v))) }, { ...t, rows: t.rows.map((r, y) => r.map((v, i) => (on.includes(i) ? t.rows[N - 1 - y][i] : v))) }];
}
// estes não medem tamanho: um junta conjuntos, o outro põe em ordem, e os outros escrevem o próprio número
const WRITTEN = new Set(['venn', 'sorted', 'hudList', 'hudKeys', 'hudNumber', 'hudScheme']);

for (let part = 0; part < 4; part++) test(`o número muda e o desenho muda, ${part + 1} de 4`, () => {
  const dead = IDS.filter((c, i) => i % 4 === part && !WRITTEN.has(c)).filter((c) => { const t = sampleTable(FUN[c], 'pt'); const a = shape(draw(c, t)); return bent(t).every((z) => shape(draw(c, z)) === a); });
  assert.deepEqual(dead, []);
});

test('a etiqueta do maior é do maior, a do menor é do menor, e as duas desligam', () => {
  const bad = [];
  for (const c of IDS) {
    const t = sampleTable(FUN[c], 'pt');
    const pins = draw(c, t, { pinsTop: 3, pinsLow: 1 }).marks.filter((m) => m.role === 'pin');
    for (const m of pins) for (const k of ['x', 'y']) if (m[k] != null && !Number.isFinite(m[k])) bad.push(`${c} ${k}`);
    if (draw(c, t, { pins: false }).marks.some((m) => m.role === 'pin')) bad.push(`${c} não desliga`);
  }
  assert.deepEqual(bad, []);
  const table = { cols: [{ name: 'Nome', type: 'text' }, { name: 'Peso', type: 'num' }], rows: [['Ana', 5], ['Beto', 90], ['Caio', 40], ['Duda', 2]] };
  for (const c of ['prisma', 'pulses', 'heatline', 'phasewave', 'plates']) {
    const said = draw(c, table, { pinsTop: 1, pinsLow: 1 }).marks.filter((m) => m.k === 'text' && !m.head).map((m) => m.t).join(' ');
    assert.ok(/90/.test(said) && /Beto/.test(said), `${c}: falta o maior em "${said}"`);
    assert.ok(/Duda/.test(said), `${c}: falta o menor em "${said}"`);
  }
});

test('a escala diz o que o gráfico usa, nas três línguas', () => {
  for (const [c, how] of Object.entries(HOW)) {
    assert.ok(CHARTS[c], `${c} não existe`);
    assert.equal(HOW_NAMES[how]?.length, 3, how);
  }
  const t = sampleTable('giants', 'pt');
  const key = (r) => r.marks.some((m) => m.key && m.role === 'legend' && m.k !== 'text');
  assert.ok(key(draw('prisma', t)));
  assert.ok(!key(draw('prisma', t, { scaleKey: false })));
});

test('casa que junta várias linhas mostra a média delas, e coluna de outra medida não entra na soma', () => {
  const many = { cols: [{ name: 'Hora', type: 'text' }, { name: 'Visitas', type: 'num' }], rows: Array.from({ length: 400 }, (_, i) => [`h${i}`, i % 2 ? 100 : 0]) };
  for (const c of ['heatline', 'pulses']) for (const m of draw(c, many).marks) if (m.tip) assert.ok(+String(m.tip[2]).replace(',', '.') <= 100, c);
  const t = { cols: [{ name: 'Cidade', type: 'text' }, { name: 'Pessoas', type: 'num' }, { name: 'Galinhas', type: 'num', side: true }], rows: [['A', 10, 9000], ['B', 30, 5000], ['C', 20, 7000]] };
  const said = draw('prisma', t, { pinsTop: 1 }).marks.filter((m) => m.k === 'text').map((m) => m.t).join(' ');
  assert.ok(!/9\.?000|9\.?010/.test(said), said);
});
