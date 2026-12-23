// "Meus": pilhas de efeitos guardadas com nome, neste navegador.
import { cleanStack } from './effects.js';
const KEY = 'kata-studio-efeitos';
export function listMine() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '[]');
    return (Array.isArray(all) ? all : [])
      .filter((x) => x && typeof x.name === 'string' && Array.isArray(x.stack))
      .slice(0, 60)
      .map((x) => ({ id: String(x.id).slice(0, 20), name: x.name.slice(0, 40), stack: cleanStack(x.stack) }))
      .filter((x) => x.stack.length);
  } catch {
    return [];
  }
}
const write = (all) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
};
export function saveMine(name, stack) {
  // presa numa camada desta peça, em outra não faria sentido
  const own = cleanStack(structuredClone(stack)).map((f) => (delete f.l, { ...f, lock: false }));
  return write([{ id: Date.now().toString(36), name: name.trim().slice(0, 40), stack: own }, ...listMine()].slice(0, 60));
}
export const dropMine = (id) => write(listMine().filter((x) => x.id !== id));
