import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSequence, driftRoles } from '../src/modules/illusion/sequence.js';

const kata = { bg: '#0a0a0a', ink: '#0a0a0a', colors: ['#f1eec0', '#ea4530', '#3aa1d8'], ramp: ['#f1eec0', '#3aa1d8', '#ea4530'] };

test('Duas cores: a mais clara e a tinta', () => {
  assert.deepEqual(buildSequence(kata, 'two'), ['#f1eec0', '#0a0a0a']);
});

test('Com preto: cada cor do tema alternada com a tinta', () => {
  assert.deepEqual(buildSequence(kata, 'ink'), ['#f1eec0', '#0a0a0a', '#ea4530', '#0a0a0a', '#3aa1d8', '#0a0a0a']);
});

test('Só cores: sem a tinta, e nunca uma cor só', () => {
  assert.deepEqual(buildSequence(kata, 'colors'), ['#f1eec0', '#ea4530', '#3aa1d8']);
  const mono = { bg: '#ffffff', ink: '#111111', colors: ['#111111', '#ea4530'], ramp: ['#ea4530', '#111111'] };
  assert.equal(buildSequence(mono, 'colors').length, 2);
});

test('Deriva: fundo e forma em cores diferentes, bordas clara e escura', () => {
  const r = driftRoles(kata);
  assert.notEqual(r.bg, r.body);
  assert.equal(r.light, '#f1eec0');
  assert.equal(r.ink, '#0a0a0a');
});
