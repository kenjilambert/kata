// O trabalho em andamento de cada aba, guardado neste navegador: as últimas
// versões do Histórico. Recarregou a página, volta de onde parou; visita nova
// abre do jeito de sempre e o Voltar traz o que ficou da outra vez.
import { photoIdsIn } from './photos.js';
const DB = 'kata-work';
const STORE = 'work';
export const KEEP = 15;
const MAX = 12e6; // letras por aba: máscara pintada pesa
let dbp = null;

function open() {
  dbp ||= new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('no indexedDB'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'tab' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    dbp = null;
    throw err;
  });
  return dbp;
}
const run = (mode, fn) =>
  open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      })
  );

/** As versões que cabem, com a de agora sempre dentro. */
export function trimWork(list, index, size = (e) => (e.snap?.length || 0) + (e.thumb?.length || 0)) {
  if (!list.length) return { list: [], index: -1 };
  const at = Math.min(Math.max(index, 0), list.length - 1);
  let a = at;
  let b = at + 1;
  let sum = size(list[at]);
  // primeiro o caminho pra trás, depois o que foi desfeito
  while (a > 0 && b - a < KEEP && sum + size(list[a - 1]) <= MAX) sum += size(list[--a]);
  while (b < list.length && b - a < KEEP && sum + size(list[b]) <= MAX) sum += size(list[b++]);
  return { list: list.slice(a, b), index: at - a };
}

/**
 * O que ficou da outra vez, sem as aberturas que ninguém tocou no fim da lista.
 * `at` é a versão pra onde voltar; -1 quando ela era só uma abertura.
 * @param {{ list?: object[], index?: number } | null} w
 * @param {(snap: any) => string} [sample] nome da abertura intocada, ou ''
 */
export function lastWork(w, sample) {
  const list = (w?.list || []).filter((e) => typeof e.snap === 'string');
  const isSample = (e) => {
    try {
      return !!(e && sample?.(JSON.parse(e.snap)));
    } catch {
      return false;
    }
  };
  let at = list.length ? Math.min(list.length - 1, Math.max(0, w.index | 0)) : -1;
  if (at < 0 || !isSample(list[at])) return { list, at };
  if (at === list.length - 1) while (list.length && isSample(list.at(-1))) list.pop();
  return { list, at: -1 };
}

let held = false; // outro projeto já tomou o lugar: a aba que sai não grava por cima
export const saveWork = (tab, value) => held ? Promise.resolve() : run('readwrite', (s) => s.put({ tab, at: Date.now(), ...value })).catch(() => {});
export const loadWork = (tab) => run('readonly', (s) => s.get(tab)).catch(() => null);
/** O trabalho de todas as abas de uma vez: é o que um projeto do programa leva. */
export const allWork = async () => (await run('readonly', (s) => s.getAll())) || [];
export const swapWork = (list) => ((held = true), run('readwrite', (s) => (s.clear(), list.forEach((w) => s.put(w)), null)));
/** Fotos citadas no trabalho guardado: não podem ser apagadas. */
export const workPhotos = async () => {
  const ids = new Set();
  for (const w of (await run('readonly', (s) => s.getAll()).catch(() => [])) || [])
    for (const e of w.list || []) {
      let snap = e.snap;
      if (typeof snap === 'string') snap = JSON.parse(snap);
      photoIdsIn(snap).forEach((id) => ids.add(id));
    }
  return ids;
};

const TAB = 'kata-tab';
// lido uma vez, antes de esta visita escrever nele
const been = (() => {
  try {
    return !!sessionStorage.getItem(TAB);
  } catch {
    return false;
  }
})();
/** true quando a pessoa continua de onde estava: recarregou, ou foi a outra
 *  página do site e voltou na mesma aba do navegador. */
export const wasReloaded = () => {
  if (been) return true;
  const how = globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.type;
  return how === 'reload' || how === 'back_forward' || !!globalThis.document?.wasDiscarded;
};
const LEFT = 'kata-last-tab';
export const rememberTab = (id) => {
  try {
    sessionStorage.setItem(TAB, id);
    localStorage.setItem(LEFT, id);
  } catch {}
};
/** A última aba usada, mesmo de outro dia (Configurações: abrir onde eu parei). */
export const leftAt = () => {
  try {
    return localStorage.getItem(LEFT);
  } catch {
    return null;
  }
};
export const lastTab = () => {
  try {
    return wasReloaded() ? sessionStorage.getItem(TAB) : null;
  } catch {
    return null;
  }
};
