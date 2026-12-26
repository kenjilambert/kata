// Cópia de segurança da Galeria: um arquivo só, com todas as peças e as fotos
// que elas usam. Serve pra não perder nada ao limpar o navegador e pra levar a
// Galeria pra outro computador.
import { listGallery, addToGallery, cleanName } from './gallery.js';
import { loadPhoto, savePhoto, photoIdsIn, PHOTO_ID } from './photos.js';

const KIND = 'kata-gallery';
const IMAGE = /^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]*$/;
// nada que rode código entra: as peças do Azulejo podem ter SVG dentro
const UNSAFE = /<\s*(script|foreignobject|iframe|object|embed)|\bon\w+\s*=|javascript:|\\u003c/i;

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

export async function exportGallery() {
  const items = await listGallery();
  const photos = {};
  for (const id of photoIdsIn(items.map((i) => i.snap))) {
    const blob = await loadPhoto(id).catch(() => null);
    if (blob) photos[id] = await toDataUrl(blob);
  }
  const data = { kind: KIND, version: 1, items: items.map(({ tab, snap, thumb, ratio, createdAt, name }) => ({ tab, snap, thumb, ratio, createdAt, ...(name ? { name } : {}) })), photos };
  return { blob: new Blob([JSON.stringify(data)], { type: 'application/json' }), count: items.length };
}

/** Confere o arquivo. Devolve null quando não é uma cópia da Galeria. */
export function readBackup(text, tabs) {
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (data?.kind !== KIND || !Array.isArray(data.items)) return null;
  const items = cleanItems(data.items, tabs);
  const photos = Object.entries(data.photos || {}).filter(([id, url]) => PHOTO_ID.test(id) && typeof url === 'string' && IMAGE.test(url));
  return { items, photos, skipped: data.items.length - items.length };
}

/** Só peça de aba conhecida, sem nada que rode código. */
export function cleanItems(list, tabs) {
  return list
    .filter((i) => i && tabs.includes(i.tab) && i.snap && typeof i.snap === 'object' && !UNSAFE.test(JSON.stringify(i.snap)))
    .map((i) => ({
      tab: i.tab,
      snap: i.snap,
      thumb: typeof i.thumb === 'string' && IMAGE.test(i.thumb) ? i.thumb : '',
      ratio: Number.isFinite(i.ratio) && i.ratio > 0.05 && i.ratio < 20 ? i.ratio : 1,
      createdAt: Number.isFinite(i.createdAt) ? Math.min(i.createdAt, Date.now()) : Date.now(),
      ...(cleanName(i.name) ? { name: cleanName(i.name) } : {}),
    }));
}

function toBlob(url) {
  const [head, body] = url.split(',');
  const bin = atob(body);
  return new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

/** Junta com o que já existe: peça igual não entra duas vezes. */
export async function importGallery(text, tabs) {
  const data = readBackup(text, tabs);
  if (!data) return null;
  const ids = new Map();
  for (const [id, url] of data.photos) ids.set(id, await savePhoto(toBlob(url)));
  const have = new Set((await listGallery()).map((i) => `${i.tab}|${i.createdAt}`));
  let added = 0;
  for (const it of data.items) {
    if (have.has(`${it.tab}|${it.createdAt}`)) continue;
    let snap = JSON.stringify(it.snap);
    ids.forEach((now, was) => now !== was && (snap = snap.replaceAll(was, now)));
    await addToGallery({ ...it, snap: JSON.parse(snap) });
    added++;
  }
  return { added, same: data.items.length - added, skipped: data.skipped };
}
