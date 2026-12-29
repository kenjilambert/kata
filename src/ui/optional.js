// Um ajuste que se pode desligar: desligado é uma linha só, com a chave na
// frente do nome. Ligado, aparece o controle, e a chave continua ali.
import { switchPill, switchRow } from '../modules/studio/fxRows.js';

const kept = new Map(); // o valor que ele tinha quando foi desligado
/**
 * @param {object} o
 * @param {string} o.id      um por ajuste e por aba
 * @param {any} o.zero       o valor em que ele não faz nada
 * @param {any} o.start      onde ele nasce na primeira vez que liga
 * @param {() => HTMLElement} o.build
 * @param {() => void} o.redo   refaz o painel e a peça
 */
export function optional({ id, label, get, put, zero, start, build, before, redo }) {
  const turn = (on) => {
    before?.();
    if (on) put(kept.get(id) ?? start);
    else (kept.set(id, get()), put(zero));
    redo();
  };
  if (get() === zero) return switchRow(false, label, turn);
  const box = document.createElement('div');
  box.className = 'ph-param has-sw is-solo';
  box.append(build(), switchPill(true, label, turn));
  return box;
}
