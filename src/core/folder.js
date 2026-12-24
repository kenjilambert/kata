// Pasta do computador: a Galeria inteira num arquivo que se atualiza sozinho a
// cada peça guardada. Só onde o navegador deixa escolher uma pasta (Chrome e
// Edge no computador); nos outros fica a cópia baixada à mão.
import { exportGallery } from './galleryBackup.js';
import { onGalleryChange, listGallery } from './gallery.js';

const DB = 'kata-folder';
const STORE = 'keep';
const FILE = 'kata-galeria.json';
const OLD = 'kata-galeria-anterior.json';
const COPIED = 'kata-copia';
const RW = { mode: 'readwrite' };
export const canFolder = () => 'showDirectoryPicker' in window && 'indexedDB' in window;

const db = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
async function keep(mode, fn) {
  const d = await db();
  try {
    return await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    d.close();
  }
}
let dir = null;
const listeners = new Set();
export const onFolderChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const tell = () => listeners.forEach((f) => f());

/** 'none' sem pasta, 'ask' o navegador quer confirmar de novo, 'on' guardando. */
export async function folderState() {
  if (!canFolder()) return { state: 'none' };
  dir ||= (await keep('readonly', (s) => s.get('dir')).catch(() => null)) || null;
  if (!dir) return { state: 'none' };
  const ok = (await dir.queryPermission(RW).catch(() => 'denied')) === 'granted';
  return { state: ok ? 'on' : 'ask', name: dir.name };
}

async function readText(name) {
  try {
    return await (await (await dir.getFileHandle(name)).getFile()).text();
  } catch (err) {
    if (err.name === 'NotFoundError') return '';
    throw err;
  }
}
async function write(name, data) {
  const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await w.write(data);
  await w.close();
}

/** Escolhe a pasta. Se já tem uma galeria nela, `bring` recebe o texto antes de escrever por cima. */
export async function pickFolder(bring) {
  const got = await window.showDirectoryPicker({ id: 'kata', ...RW });
  dir = got;
  const old = await readText(FILE);
  if (old) await bring(old);
  await keep('readwrite', (s) => s.put(got, 'dir'));
  await saveNow(true);
  tell();
  return got.name;
}
export async function allowFolder() {
  const ok = dir && (await dir.requestPermission(RW)) === 'granted';
  if (ok) await saveNow(true);
  tell();
  return ok;
}
export async function dropFolder() {
  await keep('readwrite', (s) => s.delete('dir'));
  dir = null;
  tell();
}

export const markCopied = () => {
  try {
    localStorage.setItem(COPIED, String(Date.now()));
  } catch {}
};
/** Quantas peças entraram depois da última cópia. */
export async function uncopied() {
  let at = 0;
  try {
    at = +localStorage.getItem(COPIED) || 0;
  } catch {}
  return (await listGallery()).filter((i) => i.createdAt > at).length;
}

let queue = Promise.resolve();
export function saveNow(must = false) {
  queue = queue
    .catch(() => {})
    .then(async () => {
      if ((await folderState()).state !== 'on') return;
      const { blob, count } = await exportGallery();
      const before = await readText(FILE);
      // peça apagada aqui ainda fica no arquivo anterior
      if (before) {
        let had = 0;
        try {
          had = JSON.parse(before).items.length;
        } catch {}
        if (had > count) await write(OLD, before);
      }
      await write(FILE, blob);
      markCopied();
      tell();
    });
  if (!must) queue.catch((err) => console.warn('Pasta: não deu pra guardar', err));
  return queue;
}

let timer = 0;
/** Liga uma vez, na abertura do site. */
export function watchGallery() {
  if (!canFolder()) return;
  onGalleryChange(() => {
    // o clique de guardar ainda vale como permissão: pede na hora, se faltar
    folderState().then(({ state }) => {
      if (state === 'none') return;
      if (state === 'ask') return navigator.userActivation?.isActive && allowFolder().catch(() => {});
      clearTimeout(timer);
      timer = setTimeout(() => saveNow(), 1200);
    });
  });
}
