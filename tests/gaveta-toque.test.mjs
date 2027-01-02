import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pullEnds } from '../src/ui/phoneSheet.js';

test('gaveta do celular: toque fecha, peteleco desce, desistir volta', () => {
  assert.equal(pullEnds(4, 0, 280), 'shut');
  assert.equal(pullEnds(50, 0, 280), 'back');
  assert.equal(pullEnds(40, 0.8, 280), 'step');
  assert.equal(pullEnds(120, 0, 280), 'step');
  assert.equal(pullEnds(200, 0, 280), 'shut');
  assert.equal(pullEnds(200, -0.5, 280), 'back');
});

test('hover só vale onde existe mouse: no toque o botão ficaria aceso', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const open = [], loose = [];
  let buf = '';
  for (const c of css) {
    if (c === '{') {
      const sel = buf.trim();
      if (!sel.startsWith('@') && /:hover/.test(sel) && !/scrollbar/.test(sel) && !open.some((x) => /hover: hover/.test(x))) loose.push(sel);
      open.push(sel);
      buf = '';
    } else if (c === '}') (open.pop(), (buf = ''));
    else if (c === ';') buf = '';
    else buf += c;
  }
  assert.deepEqual(loose, []);
});
