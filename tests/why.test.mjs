import test from 'node:test';
import assert from 'node:assert/strict';
import { whyFailed, withWhy } from '../src/core/whyFailed.js';
test('o motivo do erro sai em palavras de gente, na língua da tela', () => {
  assert.equal(whyFailed(new Error('este computador está sem placa de vídeo'), 'en'), 'this device has no graphics card available');
  assert.equal(whyFailed(new Error('a placa de vídeo reiniciou'), 'pt'), 'a placa de vídeo reiniciou');
  assert.equal(whyFailed(Object.assign(new Error('x'), { name: 'NotAllowedError' }), 'pt'), 'faltou permissão');
  assert.equal(whyFailed(new Error('Error invoking remote method: ENOSPC'), 'en'), 'the disk is full');
});
test('motivo interno que não ajuda não aparece', () => {
  assert.equal(withWhy('Oi.', new Error('PNG vazio'), 'en'), 'Oi.');
  assert.equal(withWhy('Oi', null, 'pt'), 'Oi');
  assert.equal(withWhy('Não salvou.', new Error('EBUSY'), 'pt'), 'Não salvou (o arquivo está aberto em outro programa).');
});
