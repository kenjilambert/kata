import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUi, UI_DEF, UI_RANGES } from '../src/core/uiPrefs.js';
import { macKeys } from '../src/core/keys.js';
import { readFileSync } from 'node:fs';

test('configurações: vazio, lixo e fora do limite voltam pro certo', () => {
  assert.deepEqual(cleanUi(null), UI_DEF);
  assert.deepEqual(cleanUi({ clear: 'x', blur: NaN, cursor: 1, moves: null, first: '<b>' }), UI_DEF);
  const far = cleanUi({ clear: 999, blur: -5, cursor: false, moves: false, first: 'studio' });
  assert.deepEqual(far, { clear: UI_RANGES.clear[1], blur: 0, cursor: false, moves: false, first: 'studio' });
});
test('item de menu sem atalho não quebra no Mac', () => {
  assert.equal(macKeys(undefined, true), undefined);
  assert.equal(macKeys('Ctrl', true), 'Cmd');
});
test('toda página do menu de configurações existe na janela', () => {
  const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const ids = [...read('ui/settings.js').match(/SETTINGS_PAGES = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.equal(ids[0], 'kata');
  const panel = read('modules/studio/prefsPanel.js');
  for (const id of ids) assert.match(panel, new RegExp(`\\n    ${id}: \\(\\) =>`));
});
