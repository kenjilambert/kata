// Fotos que a pessoa enviou, guardadas neste navegador (IndexedDB próprio, à
// parte da Galeria). As peças guardam só o número da foto ("photo:ab12…"),
// então o histórico e a Galeria reabrem com ela sem repetir o arquivo.
const DB = 'kata-photos';
const STORE = 'photos';
import { isDesktop } from './desktop.js';

// no programa de computador a memória é outra: a foto entra quase inteira
export const PHOTO_SIDE = isDesktop ? 8192 : 2400;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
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
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );

export const PHOTO_ID = /^[0-9a-f]{20}$/;

async function idOf(blob) {
  const buf = await blob.arrayBuffer();
  // o mesmo arquivo dá sempre o mesmo número: não guarda duas vezes
  if (globalThis.crypto?.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    return [...h.slice(0, 10)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

// reduz pro tamanho que a aba usa: uma foto de celular tem 10 MB, isto dá ~1 MB
export async function shrinkPhoto(blob) {
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null);
  if (!img) return blob;
  const k = Math.min(1, PHOTO_SIDE / Math.max(img.width, img.height));
  if (k === 1 && blob.size < (isDesktop ? 6e7 : 1.5e6) && /^image\/(png|jpeg|webp)$/.test(blob.type)) return img.close(), blob;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return (await new Promise((r) => c.toBlob(r, 'image/webp', 0.92))) || blob;
}

export async function savePhoto(blob) {
  const id = await idOf(blob);
  await run('readwrite', (s) => s.put({ id, blob, at: Date.now() }));
  return id;
}
/** A foto que veio da conta entra com o número que ela já tinha. */
export const keepPhoto = (id, blob) => run('readwrite', (s) => s.put({ id, blob, at: Date.now() }));
export const dropPhotos = (ids) => run('readwrite', (s) => (ids.forEach((id) => s.delete(id)), null));
export async function loadPhoto(id) {
  return (await run('readonly', (s) => s.get(id)))?.blob || null;
}

/** Números das fotos citadas em qualquer estado guardado. */
export function photoIdsIn(value) {
  return new Set([...JSON.stringify(value ?? null).matchAll(/"photo:([0-9a-f]{20})"/g)].map((m) => m[1]));
}

// apaga foto que nenhuma peça usa mais. Só as com mais de um dia: outra aba do
// navegador pode estar com ela aberta agora
export async function dropUnusedPhotos(keep) {
  const all = (await run('readonly', (s) => s.getAll())) || [];
  const old = all.filter((p) => !keep.has(p.id) && Date.now() - p.at > 864e5);
  if (old.length) await run('readwrite', (s) => old.forEach((p) => s.delete(p.id)));
  return old.length;
}
