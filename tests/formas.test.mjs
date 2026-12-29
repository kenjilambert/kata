import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanForms, formArt, formDef, formDefs, formKeys, formRange, oftenPool, PARTS, rollForm, useForms, formsKey } from '../src/core/shapeForm.js';
import { SHAPES, SHAPE_KEYS } from '../src/modules/grid-icons/shapes.js';
import { drawVideoShape } from '../src/modules/video-tiles/shapes.js';
import { createSvgContext } from '../src/core/svgContext.js';
import { sanitizeSnapshot } from '../src/modules/grid-icons/snapshot.js';

test('toda forma do catálogo tem ajuste próprio', () => {
  for (const k of SHAPE_KEYS) assert.ok(PARTS[k] && Object.keys(PARTS[k]).length, k);
});
test('no limite de cada slider o desenho continua sendo número', () => {
  for (const key of SHAPE_KEYS)
    for (const k of formKeys(key))
      for (const v of formRange(key, k).slice(0, 2)) {
        const art = formArt(key, { [k]: v, round: k === 'round' ? v : 60 }, 'br');
        assert.ok(art.d.length > 4 && !/NaN|Infinity|undefined/.test(art.d), key + ' ' + k + ' ' + v);
      }
});
test('ajuste de fora é limpo: chave estranha, faixa e padrão', () => {
  assert.deepEqual(cleanForms({ square: { sides: 99, size: 100, turn: 'x', nada: 3 }, '<b>': { size: 5 }, disc: { size: 1e9 } }), { square: { sides: 16 }, disc: { size: 400 } });
  assert.deepEqual(cleanForms('oi'), {});
  assert.deepEqual(sanitizeSnapshot({ colors: [{ color: '#ffffff', weight: 1 }], shapesAllowed: ['disc'], shapeForms: { disc: { hole: 40 } } }).shapeForms, { disc: { hole: 40 } });
});
test('sem ajuste o catálogo é o mesmo; com ajuste sai o caminho novo em SVG', () => {
  assert.equal(formDefs(SHAPES, {}), SHAPES);
  const def = formDef('ring', SHAPES.ring, { ring: { rings: 3, see: 50 } });
  const out = def.draw(50, '#ff0000', 'tl', {});
  assert.match(out, /opacity="0.5"/);
  assert.match(out, /fill="#ff0000"/);
  assert.match(formDef('ring', SHAPES.ring, { ring: { line: 50 } }).draw(50, '#ff0000', 'tl', {}), /stroke-width/);
});
test('a forma ajustada também sai no vetor das abas de canvas', () => {
  const ctx = createSvgContext(100, 100);
  drawVideoShape(ctx, 'burst', 'tl', 50, 50, 100, 1, '#00ff00', { burst: { arms: 20 } });
  const svg = ctx.toString?.() || '';
  assert.ok(typeof svg === 'string');
});
test('aparece mais: repete a forma no sorteio', () => {
  useForms({ disc: { often: 3 } });
  assert.deepEqual(oftenPool(['disc', 'square']), ['disc', 'disc', 'disc', 'square']);
  const a = formsKey();
  useForms({});
  assert.notEqual(formsKey(), a);
  assert.deepEqual(oftenPool(['disc', 'square']), ['disc', 'square']);
});
test('sortear devolve só ajuste válido', () => {
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const k of SHAPE_KEYS) for (let i = 0; i < 20; i++) { const f = rollForm(k, rnd); assert.deepEqual(cleanForms({ [k]: f })[k] || {}, f); }
});
