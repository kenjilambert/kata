// Projeto .kata: a peça aberta inteira (camadas, efeitos, cores, fotos e
// fontes) num arquivo só, pra guardar no computador ou abrir em outro. É o
// mesmo formato do programa de computador: salva num, abre no outro.
import { getPiece } from './desktop.js';
import { loadWork } from './work.js';
import { loadPhoto, savePhoto, photoIdsIn, PHOTO_ID } from './photos.js';
import { addToGallery, setPendingOpen, openTab } from './gallery.js';
import { fontFile, addFont, OWN_FONT } from './fonts.js';

export const PROJECT_EXT = '.kata';
const KIND = 'kata-project';
export const PROJECT_TABS = ['grid-icons', 'mosaic', 'texture', 'object', 'gradient', 'illusion', 'data', 'type', 'sound', 'video', 'studio'];
const IMAGE = /^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;
const FONT = /^data:[\w./+-]*;base64,[A-Za-z0-9+/=]+$/;
// o arquivo vem de fora: nada nele pode rodar
const UNSAFE = /<\s*(script|foreignobject|iframe|object|embed)|\bon\w+\s*=\s*\\*["']|javascript:|\\u003c/i;
const MAX = 400e6;

const toDataUrl = (blob) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
function toBlob(url) {
  const at = url.indexOf(',');
  const bin = atob(url.slice(at + 1));
  return new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: url.slice(5, url.indexOf(';')) });
}
/** Fontes da pessoa citadas na peça ("own:Nome"). */
export const fontsIn = (value) => new Set([...JSON.stringify(value ?? null).matchAll(/"own:([^"\\]{1,60})"/g)].map((m) => m[1]).filter((n) => OWN_FONT.test('own:' + n)));

/** A peça da tela num arquivo. missing: o vídeo ou a foto que não coube. */
export async function saveProject() {
  const now = getPiece();
  if (!now) throw new Error('sem peça');
  await now.keep?.();
  const piece = now.capture();
  const kept = await loadWork(now.tab);
  const last = kept?.list?.[kept.index] || kept?.list?.at(-1) || { snap: JSON.stringify(piece) };
  const photos = {};
  let missing = /"src":"(video|camera)"/.test(JSON.stringify(piece));
  for (const id of photoIdsIn(piece)) {
    const b = await loadPhoto(id).catch(() => null);
    if (b) photos[id] = await toDataUrl(b);
    else missing = true;
  }
  const fonts = {};
  for (const name of fontsIn(piece)) {
    const buf = await fontFile(name).catch(() => null);
    if (buf) fonts[name] = await toDataUrl(new Blob([buf], { type: 'font/ttf' }));
  }
  const data = { kind: KIND, version: 1, tab: now.tab, piece, work: [{ tab: now.tab, at: Date.now(), list: [last], index: 0 }], photos, fonts, clip: '' };
  return { blob: new Blob([JSON.stringify(data)], { type: 'application/json' }), tab: now.tab, missing };
}

/**
 * O mesmo projeto em JSON de ler: aberto linha por linha, com o desenho já
 * resolvido quando a aba sabe contar (describe). Volta pro Kata em Abrir projeto.
 */
export async function projectJson() {
  const now = getPiece();
  const { blob, tab, missing } = await saveProject();
  const d = JSON.parse(await blob.text());
  const drawing = now.describe?.();
  const data = { kind: d.kind, version: d.version, tab, ...(drawing ? { drawing } : {}), piece: d.piece, photos: d.photos, fonts: d.fonts, work: [] };
  return { blob: new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), tab, missing };
}

/** Confere o arquivo. Devolve null quando não é um projeto do Kata. */
export function readProject(text) {
  let d = null;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (d?.kind !== KIND || !Array.isArray(d.work)) return null;
  const pieces = [];
  const add = (tab, snap, thumb) => {
    if (!PROJECT_TABS.includes(tab) || !snap || typeof snap !== 'object' || UNSAFE.test(JSON.stringify(snap)) || pieces.some((p) => p.tab === tab)) return;
    pieces.push({ tab, snap, thumb: typeof thumb === 'string' && IMAGE.test(thumb) ? thumb : '' });
  };
  if (d.piece) add(d.tab, d.piece);
  for (const w of d.work) {
    const e = Array.isArray(w?.list) ? w.list[w.index] || w.list.at(-1) : null;
    let snap = null;
    try {
      snap = typeof e?.snap === 'string' ? JSON.parse(e.snap) : e?.snapshot ? { ...e.snapshot, ...(e.motion ? { motion: e.motion } : {}) } : null;
    } catch {}
    add(w?.tab, snap, e?.thumb);
  }
  if (!pieces.length) return null;
  const only = (o, name, url) => Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => name(k) && typeof v === 'string' && url.test(v));
  return {
    // a aba que estava aberta vem primeiro
    pieces: pieces.sort((a, b) => (b.tab === d.tab) - (a.tab === d.tab)),
    photos: only(d.photos, (id) => PHOTO_ID.test(id), IMAGE),
    fonts: only(d.fonts, (n) => OWN_FONT.test('own:' + n), FONT),
  };
}

/** Abre na aba dela. Projeto com mais peças: as outras vão pra Galeria. */
export async function openProject(file) {
  const data = file.size < MAX ? readProject(await file.text()) : null;
  if (!data) return null;
  const ids = new Map();
  for (const [id, url] of data.photos) ids.set(id, await savePhoto(toBlob(url)));
  for (const [name, url] of data.fonts) await addFont(new File([toBlob(url)], name), name).catch((err) => console.warn('Fonte do projeto', err));
  const fix = (snap) => {
    let s = JSON.stringify(snap);
    ids.forEach((now, was) => now !== was && (s = s.replaceAll(was, now)));
    return JSON.parse(s);
  };
  const [first, ...rest] = data.pieces;
  for (const p of rest) await addToGallery({ tab: p.tab, snap: fix(p.snap), thumb: p.thumb });
  const here = getPiece();
  // na mesma aba entra como uma versão nova: o Voltar traz o que estava antes
  if (here?.tab === first.tab && here.open && document.querySelector(`#module-tab-${first.tab}:is([aria-selected="true"], [aria-pressed="true"])`)) here.open(fix(first.snap));
  else {
    setPendingOpen(first.tab, fix(first.snap));
    openTab(first.tab);
  }
  return { tab: first.tab, more: rest.length };
}
