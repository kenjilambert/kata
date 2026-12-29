import { weldText } from './vector.js';
import { track } from './usage.js';
// Galeria: o que a pessoa guardou, em qualquer aba, fica neste navegador
// (IndexedDB, que aguenta as miniaturas sem estourar o limite do
// localStorage). Cada item é o mesmo estado que o Histórico da aba usa,
// então reabrir devolve tudo editável, na aba certa.
//
// item = { id, tab, snap, thumb, ratio, createdAt }

const DB_NAME = 'kata-gallery';
const STORE = 'items';
let dbPromise = null;
const listeners = new Set();

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise;
}

function run(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const out = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(out?.result ?? out);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

function changed() {
  listeners.forEach((f) => {
    try {
      f();
    } catch {}
  });
}

export function onGalleryChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function addToGallery({ tab, snap, thumb = '', ratio = 1, createdAt = Date.now() }) {
  const id = await run('readwrite', (s) => s.add({ tab, snap, thumb, ratio, createdAt }));
  track('guardou', tab);
  // pede pro navegador não apagar sozinho quando o disco enche
  navigator.storage?.persist?.().catch(() => {});
  changed();
  return id;
}

export async function listGallery() {
  const items = await run('readonly', (s) => s.getAll());
  return (items || []).sort((a, b) => b.createdAt - a.createdAt);
}

// só os números dos itens (leve: não carrega as miniaturas)
export async function galleryIds() {
  return new Set((await run('readonly', (s) => s.getAllKeys())) || []);
}

/** Avisa quando a pessoa apaga uma peça (a conta apaga também). */
const removed = new Set();
export const onGalleryRemove = (fn) => (removed.add(fn), () => removed.delete(fn));
/** Junta ou tira várias de uma vez, sem contar como peça nova nem apagada. */
export async function mergeGallery({ add = [], drop = [] }) {
  if (!add.length && !drop.length) return;
  await run('readwrite', (s) => (add.forEach((it) => s.add(it)), drop.forEach((id) => s.delete(id)), null));
  changed();
}

const renamed = new Set();
export const onGalleryRename = (fn) => (renamed.add(fn), () => renamed.delete(fn));
export const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
export async function renameInGallery(id, name) {
  const item = await run('readonly', (s) => s.get(id));
  if (!item || (item.name || '') === cleanName(name)) return;
  item.name = cleanName(name);
  await run('readwrite', (s) => s.put(item));
  renamed.forEach((f) => f(item));
  changed();
}

export async function removeFromGallery(id) {
  const item = await run('readonly', (s) => s.get(id));
  await run('readwrite', (s) => s.delete(id));
  if (item) removed.forEach((f) => f(item));
  changed();
}

// fundo das miniaturas onde a arte é transparente (creme da marca)
const THUMB_BG = '#f1eec0';

// miniatura maior que a do Histórico (a galeria mostra em grade)
export function thumbFromCanvas(src, size = 360) {
  if (!src || !src.width || !src.height) return '';
  try {
    const k = size / Math.max(src.width, src.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * k));
    c.height = Math.max(1, Math.round(src.height * k));
    const ctx = c.getContext('2d');
    // JPEG não tem alfa: transparente virava preto e arte escura sumia.
    // Fundo creme da marca por baixo deixa a miniatura legível.
    ctx.fillStyle = THUMB_BG;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } catch {
    return '';
  }
}

export async function thumbFromSvg(svg, size = 360) {
  const svgString = svg && (await weldText(svg));
  return new Promise((resolve) => {
    if (!svgString) return resolve('');
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || size;
      const h = img.naturalHeight || size;
      const c = document.createElement('canvas');
      const k = size / Math.max(w, h);
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      const ctx = c.getContext('2d');
      // mesmo motivo de thumbFromCanvas: JPEG sem alfa pinta o transparente de preto
      ctx.fillStyle = THUMB_BG;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      try {
        resolve(c.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
  });
}

// ---- abrir um item na aba dele ----
// a Galeria deixa o item aqui e troca de aba; a aba, ao montar, pega e aplica
let pending = null;
let openedId = null;
export function setPendingOpen(tab, snap, id = null) {
  pending = { tab, snap, id };
}
export function takePendingOpen(tab) {
  if (!pending || pending.tab !== tab) return null;
  const p = pending;
  pending = null;
  openedId = p.id;
  return p.snap;
}
// o número do item que acabou de ser aberto: ele já nasce "guardado"
export function takeOpenedId() {
  const id = openedId;
  openedId = null;
  return id;
}

// ---- levar uma imagem pra Textura ou pro Studio ----
let pendingImage = null;
export function setPendingImage(blob, tab = 'texture') {
  pendingImage = { blob, tab };
  window.dispatchEvent(new CustomEvent('kata-image', { detail: tab })); // a aba já aberta pega na hora
}
export function takePendingImage(tab = 'texture') {
  if (pendingImage?.tab !== tab) return null;
  const { blob } = pendingImage;
  pendingImage = null;
  return blob;
}

// quem troca de aba (main.js registra o seletor de abas aqui)
let navigate = null;
export function setTabNavigator(fn) {
  navigate = fn;
}
export function openTab(id) {
  navigate?.(id);
}
// de onde a pessoa veio: sair da Câmera volta pra lá
let [nowTab, beforeTab] = ['', ''];
export function noteTab(id) {
  if (id !== nowTab) [beforeTab, nowTab] = [nowTab, id];
}
export const prevTab = () => beforeTab;
